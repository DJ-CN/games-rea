/**
 * Regression test for deleting a history record.
 *
 * It verifies the two important boundaries:
 * - only the persisted task record + log are deleted;
 * - result folders and uploaded game packages remain untouched.
 *
 * Run: ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/history-delete.mjs
 */
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { TaskStore } from '../lib/store.js'
import { TaskManager } from '../lib/tasks.js'
import { registerGamesReaApi, API_PREFIX } from '../lib/api.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataRoot = process.env.GAMES_REA_DATA_DIR || '/tmp/games-rea-history-delete-data'
await fsp.rm(dataRoot, { recursive: true, force: true })
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const store = new TaskStore(dataRoot)
const fakeEngine = { info: async () => ({ version: '7.1.0', bundledVersion: '7.1.0', ready: true }), lastUpdate: null }
const tasks = new TaskManager({ dataRoot, store, engine: fakeEngine, pluginVersion: pkg.version })
await tasks.init()

function makeTask(id, status) {
  const now = new Date().toISOString()
  return {
    id, createdAt: now, updatedAt: now, startedAt: now, endedAt: now,
    status, progress: status === 'success' ? 100 : 1, stage: status, stageLabel: status, stageDetail: '',
    phase: 4, sourceKind: 'upload', sourceName: 'demo.apk', packageKind: 'apk',
    gameType: 'rpg', gameTypeLabel: '角色扮演', docs: ['gameplay'], saveDir: path.join(dataRoot, 'saved'),
    outputPath: null, gameName: '删除测试游戏', reaVersion: '7.1.0', durationMs: 1000,
    stats: {}, warnings: [], error: null, logs: [],
  }
}

const success = makeTask('rea_delete_success', 'success')
const successFile = path.join(dataRoot, 'tasks', `${success.id}.json`)
const successLog = store.logPath(success.id)
const outputDir = path.join(dataRoot, 'saved', '删除测试游戏-output')
const uploadFile = path.join(dataRoot, 'uploads', 'up_keep.apk')
await store.create(success)
await fsp.writeFile(successLog, 'test log line\n', 'utf8')
await fsp.mkdir(outputDir, { recursive: true })
await fsp.writeFile(path.join(outputDir, '玩法说明.md'), '示例成果\n', 'utf8')
await fsp.mkdir(path.dirname(uploadFile), { recursive: true })
await fsp.writeFile(uploadFile, 'not a real apk, but user data', 'utf8')

// Queued jobs cannot be deleted before they reach a terminal state.
const queued = makeTask('rea_delete_queued', 'queued')
await store.create(queued)
let activeError = null
try { await tasks.deleteTask(queued.id) } catch (error) { activeError = error }
if (activeError?.code !== 'task_active') throw new Error(`expected task_active, got ${activeError?.code}`)
if (!store.get(queued.id)) throw new Error('queued task was deleted')
await store.delete(queued.id)

// A queued snapshot must not resurrect the record after deletion.
const pendingSave = store.save(success)
const deleted = await tasks.deleteTask(success.id)
await pendingSave
if (!deleted.deleted) throw new Error('deleteTask did not report deleted')
if (fs.existsSync(successFile)) throw new Error('task record file still exists')
if (fs.existsSync(successLog)) throw new Error('task log still exists')
if (store.get(success.id)) throw new Error('task still exists in memory')
if (!fs.existsSync(path.join(outputDir, '玩法说明.md'))) throw new Error('result file was deleted')
if (!fs.existsSync(uploadFile)) throw new Error('upload file was deleted')

// The HTTP endpoint has the same semantics and reports a clean 404 afterwards.
const routes = []
const ctx = {
  webServer: { register(value) { routes.push(value); return () => {} } },
  get() { return undefined },
}
registerGamesReaApi(ctx, { engine: fakeEngine, tasks, pluginVersion: pkg.version, ready: Promise.resolve() })
const route = routes.find(value => value.path === API_PREFIX && typeof value.handler === 'function')
const server = http.createServer((req, res) => { void route.handler(req, res) })
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}${API_PREFIX}`
const viaHttp = makeTask('rea_delete_http', 'failed')
await store.create(viaHttp)
const response = await fetch(`${base}/tasks/${viaHttp.id}`, { method: 'DELETE' })
const result = await response.json()
if (response.status !== 200 || result.deleted !== true) throw new Error(`DELETE failed: ${response.status} ${JSON.stringify(result)}`)
const again = await fetch(`${base}/tasks/${viaHttp.id}`, { method: 'DELETE' })
if (again.status !== 404) throw new Error(`second DELETE should be 404, got ${again.status}`)
await new Promise(resolve => server.close(resolve))

console.log('[ok] record=deleted log=deleted output=kept upload=kept active=refused twice=404')
tasks.dispose()
