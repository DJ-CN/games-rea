/**
 * Exercise the host API contract without booting DSH. Covers upload byte
 * streaming, task creation, polling, report access and the desktop open proxy.
 */
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { EngineManager } from '../lib/engine.js'
import { TaskStore } from '../lib/store.js'
import { TaskManager } from '../lib/tasks.js'
import { registerGamesReaApi, API_PREFIX } from '../lib/api.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const input = process.argv[2]
const dataRoot = process.env.GAMES_REA_DATA_DIR || '/tmp/games-rea-api-smoke-data'
const outRoot = '/tmp/games-rea-api-smoke-out'
if (!input) throw new Error('usage: test/api-smoke.mjs <apk-or-ipa>')
await fsp.rm(outRoot, { recursive: true, force: true })
await fsp.mkdir(outRoot, { recursive: true })
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const engine = new EngineManager({ dataRoot })
const store = new TaskStore(dataRoot)
const tasks = new TaskManager({ dataRoot, store, engine, pluginVersion: pkg.version })
await engine.init(); await tasks.init()

const opened = []
const routes = []
const ctx = {
  webServer: { register(value) { routes.push(value); return () => {} } },
  get(name) {
    if (name === 'desktopFiles') return { canOpen: () => true, open: async ({ path: p }) => { opened.push(p); return { opened: true } } }
    return undefined
  },
}
registerGamesReaApi(ctx, { engine, tasks, pluginVersion: pkg.version, ready: Promise.resolve() })
const route = routes.find(value => value.path === API_PREFIX && typeof value.handler === 'function')
if (!route) throw new Error('API handler route not registered')
const server = http.createServer((req, res) => { void route.handler(req, res) })
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}`
const call = async (method, pathName, body) => {
  const init = { method, headers: {} }
  if (body !== undefined) { init.body = body; if (!(body instanceof FormData) && typeof body !== 'string') init.body = JSON.stringify(body); init.headers['content-type'] = 'application/json' }
  const res = await fetch(`${base}${API_PREFIX}${pathName}`, init)
  const data = await res.json()
  return { status: res.status, data }
}
const state = await call('GET', '/state')
console.log('[state]', state.status, state.data.engine.version, state.data.gameTypes.length, state.data.docs.length)
if (state.status !== 200 || state.data.gameTypes.length < 20) throw new Error('state failed')
const invalid = await call('POST', '/tasks', { source: { kind: 'upload', uploadId: 'missing' }, gameTypeId: 'rpg', docs: ['gameplay'], saveDir: outRoot })
console.log('[invalid]', invalid.status, invalid.data.error?.code)
const bytes = await fsp.readFile(input)
const uploadResponse = await fetch(`${base}${API_PREFIX}/uploads?name=${encodeURIComponent(path.basename(input))}`, { method: 'POST', body: bytes, headers: { 'content-length': String(bytes.length) } })
const uploaded = await uploadResponse.json()
console.log('[upload]', uploadResponse.status, uploaded.name, uploaded.size)
if (!uploaded.ok) throw new Error('upload failed')
const started = await call('POST', '/tasks', { source: { kind: 'upload', uploadId: uploaded.uploadId }, gameTypeId: 'rpg', docs: ['gameplay', 'audience', 'benefits', 'thrills'], saveDir: outRoot })
console.log('[start]', started.status, started.data.taskId)
if (started.status !== 201) throw new Error('start failed')
let task
for (let i = 0; i < 1000; i++) {
  const polled = await call('GET', `/tasks/${started.data.taskId}`)
  task = polled.data.task
  if (task.status !== 'running' && task.status !== 'queued') break
  await new Promise(resolve => setTimeout(resolve, 200))
}
console.log('[task]', task.status, task.progress, task.result?.docs?.length, task.error)
if (task.status !== 'success') throw new Error('task failed')
const folder = await call('POST', `/tasks/${task.id}/open`, {})
const unpacked = await call('POST', `/tasks/${task.id}/open`, { file: 'unpacked' })
const traversal = await call('POST', `/tasks/${task.id}/open`, { file: '../escape' })
console.log('[open]', folder.status, unpacked.status, traversal.status, traversal.data.error?.code)
console.log('[opened]', opened)
console.log('[history]', (await call('GET', '/state')).data.tasks.length)
await new Promise(resolve => server.close(resolve))
tasks.dispose()
