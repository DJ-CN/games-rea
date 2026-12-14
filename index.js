/**
 * 游戏REA (Games REA) — Host half.
 *
 * Wires the durable task store, the vendored/updateable REA engine, the
 * authenticated local API used by the browser page, and the four skill bodies
 * into the running DeepSeek Harness profile.
 */
import { readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { registerGamesReaApi } from './lib/api.js'
import { EngineManager } from './lib/engine.js'
import { PluginUpdater } from './lib/plugin-update.js'
import { registerGameReaSkills } from './lib/skills.js'
import { TaskStore } from './lib/store.js'
import { TaskManager } from './lib/tasks.js'

const PLUGIN_ROOT = path.dirname(fileURLToPath(import.meta.url))
const PLUGIN_ID = 'games-rea'

export const name = 'games-rea'
export const inject = ['webServer', 'skills']

function resolveDataRoot() {
  if (process.env.GAMES_REA_DATA_DIR) return path.resolve(process.env.GAMES_REA_DATA_DIR)
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(home, 'plugin-data', 'games-rea')
}

function readPluginVersion() {
  try { return JSON.parse(readFileSync(path.join(PLUGIN_ROOT, 'package.json'), 'utf8')).version ?? '1.0.0' } catch { return '1.0.0' }
}

export function apply(ctx) {
  const pluginVersion = readPluginVersion()
  const dataRoot = resolveDataRoot()
  const log = (...args) => console.log('[games-rea]', ...args)
  const engine = new EngineManager({ dataRoot, logger: message => log(message) })
  const store = new TaskStore(dataRoot)
  const tasks = new TaskManager({ dataRoot, store, engine, pluginVersion, onLog: log })
  const pluginUpdater = new PluginUpdater({
    pluginRoot: PLUGIN_ROOT,
    pluginVersion,
    getPluginManager: () => ctx.get('pluginManager'),
    logger: message => log(message),
  })
  const lifecycle = { disposed: false }

  // The four documents are produced by these four published skills. Register
  // their bodies in the Host skill layer so an agent loads the same procedure.
  ctx.effect(() => registerGameReaSkills(ctx, PLUGIN_ROOT))

  const ready = (async () => {
    await engine.init()
    await tasks.init()
    if (lifecycle.disposed) tasks.dispose()
    log(`ready · data=${dataRoot} · REA=${engine.ready?.version ?? 'pending'}`)
    return { engine, tasks }
  })()
  ready.catch(error => console.error('[games-rea] initialization failed:', error))

  ctx.effect(() => () => {
    lifecycle.disposed = true
    tasks.dispose()
  })

  ctx.effect(() => registerGamesReaApi(ctx, { engine, tasks, pluginUpdater, pluginVersion, ready, log }))
}
