/**
 * Regression test for multi-select game types. Uses the tiny synthetic APK
 * fixture and verifies both the stored task/report fields and merged document
 * baselines for two selected types.
 *
 * Run: ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/multi-type-smoke.mjs
 */
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { EngineManager } from '../lib/engine.js'
import { TaskStore } from '../lib/store.js'
import { TaskManager } from '../lib/tasks.js'
import { GAME_TYPE_BY_ID, combineGameTypes } from '../lib/game-types.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const fixture = path.join(root, 'test', 'fixtures', 'case-collision.apk')
const dataRoot = process.env.GAMES_REA_DATA_DIR || '/tmp/games-rea-multi-type-smoke-data'
const outRoot = process.env.GAMES_REA_MULTI_TYPE_OUT || '/tmp/games-rea-multi-type-smoke-out'
await fsp.rm(outRoot, { recursive: true, force: true })
await fsp.mkdir(outRoot, { recursive: true })

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const engine = new EngineManager({ dataRoot, logger: message => console.log('[engine]', message) })
const store = new TaskStore(dataRoot)
const tasks = new TaskManager({ dataRoot, store, engine, pluginVersion: pkg.version })
await engine.init()
await tasks.init()
const stat = await fsp.stat(fixture)
const upload = await tasks.createUpload({
  name: path.basename(fixture), sizeHint: stat.size,
  stream: Readable.toWeb(fs.createReadStream(fixture)),
})

let missingTypeError = null
try {
  await tasks.start({
    source: { kind: 'upload', uploadId: upload.uploadId },
    docs: ['gameplay'], saveDir: outRoot,
  })
} catch (error) { missingTypeError = error }
if (missingTypeError?.code !== 'game_types_required') throw new Error(`expected game_types_required, got ${missingTypeError?.code}`)

const started = await tasks.start({
  source: { kind: 'upload', uploadId: upload.uploadId },
  // Duplicate ids should be deduplicated while preserving first-selection order.
  gameTypeIds: ['rpg', 'idle', 'rpg'],
  docs: ['gameplay', 'audience', 'benefits', 'thrills'], saveDir: outRoot,
})
let task
for (let i = 0; i < 400; i++) {
  task = store.get(started.taskId)
  if (task.status !== 'queued' && task.status !== 'running') break
  await new Promise(resolve => setTimeout(resolve, 200))
}
if (task.status !== 'success') {
  console.error(task.status, task.error)
  console.error(task.logs?.slice(-30).map(line => `${line.level}: ${line.text}`).join('\n'))
  process.exit(1)
}
if (JSON.stringify(task.gameTypeIds) !== JSON.stringify(['rpg', 'idle'])) throw new Error(`bad gameTypeIds: ${JSON.stringify(task.gameTypeIds)}`)
if (task.gameType !== 'rpg' || task.gameTypeLabel !== '角色扮演 + 放置挂机') throw new Error('bad primary/combined task type fields')

const out = task.outputPath
const report = JSON.parse(await fsp.readFile(path.join(out, 'REA报告.json'), 'utf8'))
if (JSON.stringify(report.task.gameTypes?.map(type => type.id)) !== JSON.stringify(['rpg', 'idle'])) throw new Error('report gameTypes missing')
for (const doc of ['玩法说明.md', '适配人群.md', '游戏福利.md', '游戏爽点.md']) {
  const text = await fsp.readFile(path.join(out, doc), 'utf8')
  if (!text.includes('角色扮演 + 放置挂机')) throw new Error(`${doc} lacks the combined type label`)
}
const gameplay = await fsp.readFile(path.join(out, '玩法说明.md'), 'utf8')
if (!gameplay.includes('本次选择了 2 个类型') || !gameplay.includes('以首个「角色扮演」为主')) throw new Error('gameplay lacks multi-type note')
const audience = await fsp.readFile(path.join(out, '适配人群.md'), 'utf8')
if (!audience.includes('受众候选画像（按所选类型基线）')) throw new Error('audience still claims exactly three audiences')

const combined = combineGameTypes([GAME_TYPE_BY_ID.rpg, GAME_TYPE_BY_ID.idle])
if (combined.modes.length <= GAME_TYPE_BY_ID.rpg.modes.length) throw new Error('combined modes were not unioned')
console.log('[ok] multi-select game types: rpg + idle -> 4 documents, report and task fields verified')
console.log('[folder]', out)
tasks.dispose()
