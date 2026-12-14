/**
 * Regression test for archives with names that collide only by case (plus a
 * directory-spelling collision). It uses only a tiny synthetic APK fixture.
 *
 * Run with Electron-as-Node or a compatible Node 24:
 *   ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/collision-smoke.mjs
 */
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { EngineManager } from '../lib/engine.js'
import { TaskStore } from '../lib/store.js'
import { TaskManager } from '../lib/tasks.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const fixture = path.join(root, 'test', 'fixtures', 'case-collision.apk')
const dataRoot = process.env.GAMES_REA_DATA_DIR || '/tmp/games-rea-collision-smoke-data'
const outRoot = process.env.GAMES_REA_COLLISION_OUT || '/tmp/games-rea-collision-smoke-out'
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
const started = await tasks.start({
  source: { kind: 'upload', uploadId: upload.uploadId },
  gameTypeId: 'rpg',
  docs: ['gameplay', 'audience', 'benefits', 'thrills'],
  saveDir: outRoot,
})
let task
for (let i = 0; i < 300; i++) {
  task = store.get(started.taskId)
  if (task.status !== 'queued' && task.status !== 'running') break
  await new Promise(resolve => setTimeout(resolve, 200))
}
if (task.status !== 'success') {
  console.error(task.status, task.error)
  console.error(task.logs?.slice(-30).map(line => `${line.level}: ${line.text}`).join('\n'))
  process.exit(1)
}
const sha = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const out = task.outputPath
const report = JSON.parse(await fsp.readFile(path.join(out, 'REA报告.json'), 'utf8'))
const map = JSON.parse(await fsp.readFile(path.join(out, 'REA证据', 'case-collision-map.json'), 'utf8'))
const extraction = report.rea.evidence.extract
if (extraction.mode !== 'collision-safe' || extraction.coverage !== 'complete') throw new Error('not collision-safe complete')
if (extraction.containmentVerified !== true) throw new Error('containment not verified')
if (extraction.artifactsWritten !== 9) throw new Error(`expected 9 artifacts, got ${extraction.artifactsWritten}`)
if (extraction.batches.length < 3) throw new Error('expected split batches')
if (map.mapping.length !== 6) throw new Error(`expected 6 collision entries, got ${map.mapping.length}`)
for (const entry of map.mapping) {
  const saved = path.join(out, 'unpacked', ...entry.savedPath.split('/'))
  if (sha(saved) !== entry.sha256) throw new Error(`hash mismatch for ${entry.originalPath}`)
  if (entry.originalPath === 'res/UO.xml' && !fs.readFileSync(saved, 'utf8').includes('UPPER')) throw new Error('lost upper UO content')
  if (entry.originalPath === 'res/uo.xml' && !fs.readFileSync(saved, 'utf8').includes('lower')) throw new Error('lost lower uo content')
  const original = path.join(out, 'unpacked', ...entry.originalPath.split('/'))
  if (fs.existsSync(original) && entry.savedPath !== entry.originalPath) {
    // On a case-sensitive runner this can exist only if something was written twice; in this fixture it should not.
    throw new Error(`collision output leaked to original path ${entry.originalPath}`)
  }
}
const allEntries = await fsp.readdir(path.join(out, 'unpacked'), { recursive: true, withFileTypes: true })
let count = 0
for (const entry of allEntries) if (entry.isFile()) count++
if (count !== 9) throw new Error(`expected 9 files, got ${count}`)
for (const doc of ['玩法说明.md', '适配人群.md', '游戏福利.md', '游戏爽点.md']) {
  if (!fs.existsSync(path.join(out, doc))) throw new Error(`missing ${doc}`)
}
if (!fs.readFileSync(path.join(out, 'README.md'), 'utf8').includes('大小写冲突处理')) throw new Error('README lacks collision note')
console.log('[ok]', task.status, 'artifacts=9', 'collisionFiles=6', 'batches=' + extraction.batches.length)
console.log('[mapping]', map.mapping.map(entry => `${entry.originalPath} -> ${entry.savedPath}`).join('\n'))
console.log('[folder]', out)
tasks.dispose()
