/**
 * Headless end-to-end smoke test for the games-rea Host core.
 * Usage: ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/smoke.mjs <package> <gameTypeId> <outputDir>
 */
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { EngineManager } from '../lib/engine.js'
import { TaskStore } from '../lib/store.js'
import { TaskManager } from '../lib/tasks.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const input = process.argv[2]
const typeId = process.argv[3] || 'rpg'
const outRoot = process.argv[4] || '/tmp/games-rea-smoke-output'
const dataRoot = process.env.GAMES_REA_DATA_DIR || '/tmp/games-rea-smoke-data'
if (!input) throw new Error('usage: test/smoke.mjs <package> [gameTypeId] [outputDir]')
await fsp.rm(outRoot, { recursive: true, force: true })
await fsp.mkdir(outRoot, { recursive: true })

const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const engine = new EngineManager({ dataRoot, logger: message => console.log('[engine]', message) })
const store = new TaskStore(dataRoot)
const tasks = new TaskManager({ dataRoot, store, engine, pluginVersion: packageJson.version })
await engine.init()
await tasks.init()
console.log('[engine-info]', await engine.info())
const stat = await fsp.stat(input)
const upload = await tasks.createUpload({
  name: path.basename(input), sizeHint: stat.size,
  stream: Readable.toWeb(fs.createReadStream(input)),
})
console.log('[upload]', upload)
const started = await tasks.start({
  source: { kind: 'upload', uploadId: upload.uploadId },
  gameTypeId: typeId, docs: ['gameplay', 'audience', 'benefits', 'thrills'], saveDir: outRoot,
})
console.log('[task]', started.taskId)
let task
for (let i = 0; i < 1200; i++) {
  task = store.get(started.taskId)
  if (!['queued', 'running'].includes(task.status)) break
  await new Promise(resolve => setTimeout(resolve, 250))
}
console.log('[status]', task.status, 'progress', task.progress, 'error', task.error)
console.log('[folder]', task.outputPath)
if (task.status !== 'success') {
  console.error(task.logs?.slice(-25).map(line => `${line.level}: ${line.text}`).join('\n'))
  process.exitCode = 1
} else {
  const files = await fsp.readdir(task.outputPath)
  console.log('[files]', files.join(', '))
  const docs = task.result.docs
  for (const doc of docs) {
    const text = await fsp.readFile(path.join(task.outputPath, doc.filename), 'utf8')
    console.log('[doc]', doc.filename, doc.chars, 'chars', text.split('\n').length, 'lines', '/ sections:', (text.match(/^## /gm) || []).length)
    if (!text.includes(doc.skill)) throw new Error(`skill not referenced in ${doc.filename}`)
  }
  console.log('[readme?]', files.includes('README.md'), '[report?]', files.includes('REA报告.json'))
  console.log('[unpacked files]', (await fsp.readdir(path.join(task.outputPath, 'unpacked'))).length)
}
tasks.dispose()
