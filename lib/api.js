import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { DOC_DEFINITIONS, DOC_KEYS } from './docs/index.js'
import { GAME_TYPE_GROUPS, GAME_TYPES } from './game-types.js'
import { TaskError } from './tasks.js'
import { isInside, safeFileName } from './util.js'

export const API_PREFIX = '/plugins/games-rea/api'

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

function jsonError(error) {
  const status = Number(error?.statusCode) || 400
  return jsonResponse({ ok: false, error: { code: error?.code || 'request_failed', message: String(error?.message || error) } }, status)
}

async function requestJson(request) {
  const text = await request.text()
  if (text.length > 1024 * 1024) throw new TaskError('请求体过大。', 'body_too_large', 413)
  if (!text.trim()) return {}
  try { return JSON.parse(text) } catch { throw new TaskError('请求不是有效的 JSON。', 'invalid_json', 400) }
}

/**
 * Adapt the Host web carrier's Node request to the Fetch Request used by the
 * handler. The body stays a stream, so an upload occupies constant memory.
 */
function incomingToRequest(req) {
  const method = String(req.method || 'GET').toUpperCase()
  const headers = new Headers()
  for (const [name, value] of Object.entries(req.headers || {})) {
    if (value === undefined) continue
    if (name === 'connection' || name === 'transfer-encoding' || name === 'upgrade') continue
    if (Array.isArray(value)) for (const item of value) headers.append(name, String(item))
    else headers.set(name, String(value))
  }
  const init = { method, headers }
  if (method !== 'GET' && method !== 'HEAD') {
    init.body = Readable.toWeb(req)
    init.duplex = 'half'
  }
  return new Request(new URL(req.url || '/', 'http://localhost'), init)
}

function publicGameType(type) {
  return { id: type.id, label: type.label, group: type.group, tagline: type.tagline }
}

function publicDocDefinition(key) {
  const def = DOC_DEFINITIONS[key]
  return { key, title: def.title, filename: def.filename, skill: def.skill, icon: def.icon, accent: def.accent, hint: def.hint }
}

/**
 * Register the host-backed JSON endpoints used by the browser page. Requests are
 * authenticated by the Host web carrier (`auth: 'required'`): the same-origin
 * DSH page sends its own owner session, while an unauthenticated local request
 * receives 403 before this handler runs.
 */
export function registerGamesReaApi(ctx, { engine, tasks, pluginUpdater = null, pluginVersion, ready = Promise.resolve(), log = () => {} }) {
  const defaultSaveDir = path.join(os.homedir(), 'Documents', 'Games REA')
  let pluginInstallInFlight = false

  async function desktopCanOpen() {
    try {
      const dfs = ctx.get('desktopFiles')
      if (!dfs?.canOpen) return false
      return Boolean(await dfs.canOpen())
    } catch { return false }
  }

  async function state() {
    let engineInfo
    let engineError = null
    try { engineInfo = await engine.info() } catch (error) {
      engineError = String(error?.message ?? error)
      engineInfo = { version: null, bundledVersion: '7.1.0', ready: false, latestVersion: null, lastUpdate: engine.lastUpdate ?? null }
    }
    const active = tasks.activeTask()
    let registeredSkills = []
    try {
      registeredSkills = (await ctx.get('skills')?.list({}) ?? [])
        .filter(skill => skill.provider === 'games-rea').map(skill => skill.name).sort()
    } catch { /* the display remains useful if skill discovery is unavailable */ }
    return {
      ok: true,
      plugin: {
        id: 'games-rea', name: '游戏REA', englishName: 'Games REA', version: pluginVersion,
        source: 'https://github.com/morluto/rea',
      },
      engine: { ...engineInfo, error: engineError },
      gameTypes: GAME_TYPES.map(publicGameType),
      gameTypeGroups: GAME_TYPE_GROUPS,
      docs: DOC_KEYS.map(publicDocDefinition),
      registeredSkills,
      tasks: tasks.store.summaries(),
      activeTaskId: active?.id ?? null,
      defaultSaveDir,
      desktop: { openSupported: await desktopCanOpen() },
      apiPrefix: API_PREFIX,
    }
  }

  async function openTaskTarget(task, body) {
    if (!task) throw new TaskError('任务不存在。', 'task_not_found', 404)
    const folder = task.result?.folder || task.outputPath
    if (!folder) throw new TaskError('这个任务还没有生成成果目录。', 'no_output', 409)
    const requested = typeof body?.file === 'string' ? body.file.trim() : ''
    let target = folder
    if (requested) {
      if (requested.includes('\0')) throw new TaskError('文件路径无效。', 'invalid_target', 400)
      target = path.resolve(folder, requested)
      if (!isInside(folder, target)) throw new TaskError('只能打开本次任务的成果文件。', 'invalid_target', 400)
    }
    if (target !== folder) {
      try { await fs.access(target) } catch { throw new TaskError('要打开的成果文件不存在，可能任务尚未生成它。', 'not_found', 404) }
    } else {
      try { await fs.access(folder) } catch { throw new TaskError('成果目录不存在。', 'not_found', 404) }
    }
    const dfs = ctx.get('desktopFiles')
    if (!dfs?.open) throw new TaskError('当前 DSH 环境不支持在本机打开文件夹。', 'desktop_unavailable', 501)
    if (dfs.canOpen && !(await dfs.canOpen())) throw new TaskError('当前 DSH 环境不能打开本机文件夹。', 'desktop_unavailable', 501)
    const signal = AbortSignal.timeout(20000)
    // Opening a directory uses the OS file manager; opening a file with the OS
    // default application is the least surprising behaviour for document rows.
    await dfs.open({ path: target }, signal)
    return { opened: true, path: target, kind: requested ? 'file' : 'folder' }
  }

  async function handle(request) {
    const url = new URL(request.url)
    let sub = decodeURIComponent(url.pathname.slice(API_PREFIX.length) || '/')
    if (!sub.startsWith('/')) sub = `/${sub}`
    const method = request.method.toUpperCase()

    if (sub === '/state' && method === 'GET') return jsonResponse(await state())

    if (sub === '/uploads' && method === 'POST') {
      if (!request.body) throw new TaskError('没有收到文件内容。', 'empty_upload', 400)
      const name = url.searchParams.get('name') || ''
      const hint = Number(request.headers.get('content-length') || 0)
      const result = await tasks.createUpload({ name, stream: request.body, sizeHint: hint, requestSignal: request.signal })
      await log(`uploaded ${result.name} (${result.size} bytes)`)
      return jsonResponse({ ok: true, ...result }, 201)
    }

    const uploadMatch = /^\/uploads\/([^/]+)$/.exec(sub)
    if (uploadMatch && method === 'DELETE') {
      const result = await tasks.deleteUpload(decodeURIComponent(uploadMatch[1]))
      return jsonResponse({ ok: true, ...result })
    }

    if (sub === '/tasks' && method === 'POST') {
      const body = await requestJson(request)
      const result = await tasks.start(body)
      const task = tasks.store.get(result.taskId)
      return jsonResponse({ ok: true, taskId: result.taskId, task: tasks.publicTask(task) }, 201)
    }

    const taskMatch = /^\/tasks\/([^/]+)$/.exec(sub)
    if (taskMatch && method === 'GET') {
      const task = tasks.store.get(decodeURIComponent(taskMatch[1]))
      if (!task) throw new TaskError('任务不存在。', 'task_not_found', 404)
      return jsonResponse({ ok: true, task: tasks.publicTask(task) })
    }

    if (taskMatch && method === 'DELETE') {
      const id = decodeURIComponent(taskMatch[1])
      const result = await tasks.deleteTask(id)
      await log(`deleted history record ${id} (result files kept)`)
      return jsonResponse({ ok: true, ...result })
    }

    const actionMatch = /^\/tasks\/([^/]+)\/(cancel|open)$/.exec(sub)
    if (actionMatch && method === 'POST') {
      const id = decodeURIComponent(actionMatch[1])
      const task = tasks.store.get(id)
      if (!task) throw new TaskError('任务不存在。', 'task_not_found', 404)
      if (actionMatch[2] === 'cancel') {
        const value = await tasks.cancel(id)
        return jsonResponse({ ok: true, task: value })
      }
      const body = await requestJson(request)
      return jsonResponse({ ok: true, ...(await openTaskTarget(task, body)) })
    }

    if (sub === '/updates/plugin/check' && method === 'POST') {
      if (!pluginUpdater) throw new TaskError('当前安装不支持检查游戏REA 插件更新。', 'plugin_update_unavailable', 501)
      try {
        const result = await pluginUpdater.check()
        await log(`plugin update check: ${result.kind ?? 'unknown'} · ${result.hasUpdate ? 'update available' : 'up to date'}`)
        return jsonResponse({ ok: true, ...result })
      } catch (error) {
        throw new TaskError(error?.message || '检查游戏REA 插件更新失败。', 'plugin_update_check_failed', 502)
      }
    }

    if (sub === '/updates/plugin/install' && method === 'POST') {
      if (!pluginUpdater) throw new TaskError('当前安装不支持更新游戏REA 插件。', 'plugin_update_unavailable', 501)
      if (tasks.activeTask()) throw new TaskError('请先等待当前 REA 任务结束或取消，再更新游戏REA 插件。', 'task_active', 409)
      if (pluginInstallInFlight) throw new TaskError('游戏REA 插件正在更新，请稍候。', 'plugin_update_busy', 409)
      pluginInstallInFlight = true
      try {
        const result = await pluginUpdater.install()
        if (result.updated) await log(`plugin update ${result.kind ?? ''}: ${result.previousVersion ?? '?'} -> ${result.currentVersion ?? '?'}`)
        if (result.needsReload && result.entryId) {
          // Let the HTTP response reach the page, then tell DSH to recompose.
          // The page's client bundle may be replaced by HMR while this runs.
          setTimeout(() => {
            const pm = ctx.get('pluginManager')
            if (!pm?.setPluginEnabled) {
              console.error('[games-rea] plugin files updated but DSH cannot recompose the plugin. Restart DSH.')
              return
            }
            void Promise.resolve(pm.setPluginEnabled(result.entryId, true))
              .catch(error => console.error('[games-rea] plugin recompose failed:', error))
          }, 500).unref?.()
        }
        return jsonResponse({ ok: true, ...result })
      } catch (error) {
        throw new TaskError(error?.message || '更新游戏REA 插件失败。', 'plugin_update_failed', 502)
      } finally {
        pluginInstallInFlight = false
      }
    }

    if (sub === '/updates/check' && method === 'POST') {
      try {
        const result = await engine.checkUpdate({ force: true })
        return jsonResponse({ ok: true, ...result })
      } catch (error) {
        throw new TaskError(error?.message ?? '检查更新失败。', 'update_check_failed', 502)
      }
    }

    if (sub === '/updates/install' && method === 'POST') {
      if (tasks.activeTask()) throw new TaskError('请先等待当前 REA 任务结束，再更新内核。', 'task_active', 409)
      const progress = []
      try {
        const result = await engine.installLatestUpdate({ onProgress: message => { progress.push(message); log(message) } })
        if (result.updated) engine.lastUpdate = { from: result.previousVersion, to: result.currentVersion, at: new Date().toISOString(), source: 'npm' }
        return jsonResponse({ ok: true, ...result, info: await engine.info() })
      } catch (error) {
        throw new TaskError(error?.message ?? '更新 REA 失败。', 'update_failed', 502)
      }
    }

    if (sub === '/updates/status' && method === 'GET') {
      const info = await engine.info()
      return jsonResponse({ ok: true, engine: info })
    }

    throw new TaskError('未找到这个游戏REA API 端点。', 'not_found', 404)
  }

  const route = ctx.webServer.register({
    kind: 'prefix', path: API_PREFIX, auth: 'required',
    handler: async (req, res) => {
      let response
      try {
        await ready
        const request = await incomingToRequest(req)
        response = await handle(request)
      } catch (error) {
        if (!(error instanceof TaskError)) console.warn('[games-rea] API error:', error)
        response = jsonError(error)
      }
      try {
        res.statusCode = response.status
        response.headers.forEach((value, name) => res.setHeader(name, value))
        res.end(Buffer.from(await response.arrayBuffer()))
      } catch (error) {
        console.warn('[games-rea] API response error:', error)
        if (!res.headersSent) res.statusCode = 500
        res.end()
      }
    },
  })
  // A tiny unauthenticated diagnostic for the local host. It exposes only the
  // plugin version and whether the REA engine can start; no task or path data.
  const health = ctx.webServer.register({
    kind: 'exact', path: `${API_PREFIX}/health`, auth: 'anonymous',
    resource: async (request) => {
      if (request.method !== 'GET') return jsonResponse({ ok: false, error: { code: 'method_not_allowed', message: 'Use GET.' } }, 405)
      try {
        await ready
        const info = await engine.info()
        return jsonResponse({ ok: true, plugin: 'games-rea', version: pluginVersion, engine: { ready: Boolean(info.ready), version: info.version } })
      } catch (error) {
        return jsonResponse({ ok: false, plugin: 'games-rea', error: { code: 'engine_unavailable', message: String(error?.message ?? error) } }, 503)
      }
    },
  })
  return () => { route(); health() }
}
