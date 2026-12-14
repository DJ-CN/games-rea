/**
 * Update support for Games REA itself.
 *
 * DSH owns the update lifecycle for registry (and pinned Git) bundles through
 * the pluginManager service. A local directory link is a development install:
 * for a Git checkout we may fast-forward a clean worktree to its upstream,
 * then ask DSH to recompose so the changed files load.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { compareVersions } from './engine.js'
import { nowIso } from './util.js'

const PLUGIN_NAME = 'games-rea'
const DEFAULT_ENTRY_ID = 'include:games-rea'

function messageOf(error) {
  return String(error?.message ?? error ?? '').trim() || '未知错误'
}

/**
 * Run a Git command without a shell and without a terminal credential prompt.
 * Returns the exit code instead of throwing, so callers can explain failures.
 */
export function runGit(args, { cwd, timeoutMs = 30000 } = {}) {
  return new Promise((resolve, reject) => {
    let child
    try {
      child = spawn('git', args, {
        cwd,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: 'true', LC_ALL: 'C' },
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (error) {
      reject(error)
      return
    }
    let stdout = ''
    let stderr = ''
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try { child.kill('SIGKILL') } catch { /* already gone */ }
      reject(new Error(`git ${args[0] ?? ''} 超时（${Math.round(timeoutMs / 1000)} 秒）`))
    }, timeoutMs)
    child.stdout.on('data', chunk => { if (stdout.length < 4 * 1024 * 1024) stdout += chunk.toString() })
    child.stderr.on('data', chunk => { if (stderr.length < 1024 * 1024) stderr += chunk.toString() })
    child.on('error', error => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (error?.code === 'ENOENT') reject(new Error('找不到 git。自动更新本地 Git 工作区需要本机已安装 Git。'))
      else reject(error)
    })
    child.on('close', (code, signal) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ code: code ?? 1, signal: signal ?? null, stdout, stderr })
    })
  })
}

function failureText(result) {
  return (result.stderr || result.stdout || '').trim().slice(-1500) || `exit ${result.code}`
}

async function gitText(args, options) {
  const result = await runGit(args, options)
  if (result.code !== 0) throw new Error(failureText(result))
  return result.stdout.trim()
}

function sourcePath(source) {
  if (typeof source !== 'string') return null
  const match = /^(?:link|file):(.+)$/.exec(source)
  return match ? path.resolve(match[1]) : null
}

function remoteLabel(url) {
  if (!url) return null
  try {
    const parsed = new URL(url)
    parsed.username = ''
    parsed.password = ''
    return parsed.toString().replace(/\/$/, '')
  } catch {
    return null
  }
}

export class PluginUpdater {
  constructor({
    pluginRoot,
    pluginVersion,
    getPluginManager = null,
    logger = () => {},
  }) {
    this.pluginRoot = pluginRoot
    this.pluginVersion = pluginVersion
    this.getPluginManager = getPluginManager
    this.logger = logger
    this.busy = false
  }

  async manager() {
    try { return await this.getPluginManager?.() ?? null } catch { return null }
  }

  async bundle(pm) {
    if (!pm || typeof pm.listBundles !== 'function') return null
    const list = await pm.listBundles({ names: [PLUGIN_NAME] })
    return Array.isArray(list) ? list.find(item => item?.name === PLUGIN_NAME) ?? null : null
  }

  async checkRegistry(pm, bundle, currentVersion) {
    const listing = await pm.listVersions(PLUGIN_NAME)
    if (listing?.status !== 'listed') {
      return {
        status: 'unavailable', kind: 'registry', currentVersion, latestVersion: null,
        hasUpdate: false, canInstall: false,
        message: listing?.reason ? `暂时无法读取插件版本列表：${listing.reason}` : '暂时无法读取插件版本列表。',
        checkedAt: nowIso(),
      }
    }
    const newer = Array.isArray(listing.versions) ? listing.versions : []
    const compatible = newer.filter(version => version.bundle !== false && !version.incompatible)
    // Prefer a stable, non-deprecated release; if only other forms exist, do
    // not silently auto-install them, but tell the user why no update is offered.
    const candidate = compatible.find(version => !version.prerelease && !version.deprecated) ?? null
    const first = candidate ?? compatible[0] ?? newer[0] ?? null
    return {
      status: 'ready', kind: 'registry', currentVersion,
      latestVersion: first?.version ?? currentVersion,
      hasUpdate: Boolean(candidate && compareVersions(candidate.version, currentVersion) > 0),
      canInstall: Boolean(candidate && compareVersions(candidate.version, currentVersion) > 0),
      registry: listing.registry ?? null,
      message: candidate
        ? `发现新版本 v${candidate.version}（当前 v${currentVersion}）。`
        : newer.length
          ? (compatible.length ? '新版本已弃用或不适合自动安装，请查看 DSH 插件管理器。' : '新版本与当前 DSH 版本不兼容，请在 DSH 插件管理器中查看。')
          : `已是最新版本（v${currentVersion}）。`,
      checkedAt: nowIso(),
    }
  }

  async inspectLink(pm, bundle, currentVersion) {
    const directory = sourcePath(bundle.source)
    if (!directory) {
      return { status: 'unavailable', kind: 'unsupported', currentVersion, hasUpdate: false, canInstall: false, message: '当前安装来源不是可识别的本地链接。', checkedAt: nowIso() }
    }
    const inside = await runGit(['rev-parse', '--is-inside-work-tree'], { cwd: directory })
    if (inside.code !== 0 || inside.stdout.trim() !== 'true') {
      return {
        status: 'unavailable', kind: 'local-link', currentVersion, hasUpdate: false, canInstall: false,
        message: '当前是本地目录链接安装，但不是 Git 工作区；自动更新只支持注册表安装或本地 Git 链接。',
        checkedAt: nowIso(),
      }
    }
    const branch = (await gitText(['symbolic-ref', '--short', '-q', 'HEAD'], { cwd: directory }).catch(() => '')).trim()
    if (!branch) {
      return { status: 'unavailable', kind: 'git-link', currentVersion, hasUpdate: false, canInstall: false, message: '本地 Git 工作区处于分离 HEAD 状态，无法确定要更新的分支。', checkedAt: nowIso() }
    }
    const upstream = (await gitText(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'], { cwd: directory }).catch(() => '')).trim()
    if (!upstream) {
      return { status: 'unavailable', kind: 'git-link', currentVersion, hasUpdate: false, canInstall: false, message: `分支 ${branch} 没有设置上游分支，无法检查更新。`, checkedAt: nowIso() }
    }

    const fetched = await runGit(['fetch', '--quiet', '--prune', '--no-tags'], { cwd: directory, timeoutMs: 60000 })
    if (fetched.code !== 0) throw new Error(`git fetch 失败：${failureText(fetched)}`)

    const head = (await gitText(['rev-parse', 'HEAD'], { cwd: directory })).trim()
    const remoteHead = (await gitText(['rev-parse', upstream], { cwd: directory })).trim()
    const counts = (await gitText(['rev-list', '--left-right', '--count', `HEAD...${upstream}`], { cwd: directory })).trim().split(/\s+/)
    const ahead = Number.parseInt(counts[0] ?? '0', 10) || 0
    const behind = Number.parseInt(counts[1] ?? '0', 10) || 0
    const dirty = Boolean((await gitText(['status', '--porcelain'], { cwd: directory })).trim())
    let remoteVersion = currentVersion
    try {
      const raw = await gitText(['show', `${upstream}:package.json`], { cwd: directory })
      const parsed = JSON.parse(raw)
      if (parsed?.name === PLUGIN_NAME && typeof parsed.version === 'string') remoteVersion = parsed.version
    } catch { /* retain current version if the remote manifest is unavailable */ }
    let remoteUrl = null
    try { remoteUrl = remoteLabel(await gitText(['remote', 'get-url', 'origin'], { cwd: directory })) } catch { /* optional display detail */ }
    const hasUpdate = behind > 0 && ahead === 0
    const canInstall = hasUpdate && !dirty && typeof pm?.setPluginEnabled === 'function'
    let message
    if (hasUpdate) {
      message = dirty
        ? '发现新提交，但本地 Git 工作区有未提交修改。请先提交或暂存后再更新。'
        : `发现新提交 · ${branch}${remoteVersion !== currentVersion ? ` · v${remoteVersion}` : ''}。`
    } else if (ahead > 0 && behind > 0) {
      message = '本地分支与上游已分叉，不能快进更新。'
    } else if (ahead > 0) {
      message = `本地分支比上游多 ${ahead} 个提交，当前已是最新可用状态。`
    } else {
      message = `已是最新版本（v${currentVersion}）。`
    }
    return {
      status: 'ready', kind: 'git-link', currentVersion, latestVersion: remoteVersion,
      hasUpdate, canInstall,
      branch, ahead, behind, dirty,
      latestCommit: remoteHead.slice(0, 12), currentCommit: head.slice(0, 12),
      repositoryUrl: remoteUrl,
      entryId: bundle.rows?.find(row => row?.moduleName === PLUGIN_NAME)?.entryId ?? DEFAULT_ENTRY_ID,
      message, checkedAt: nowIso(),
    }
  }

  async check() {
    const currentVersion = this.pluginVersion
    const pm = await this.manager()
    if (!pm || typeof pm.listBundles !== 'function') {
      return { status: 'unavailable', kind: 'unsupported', currentVersion, hasUpdate: false, canInstall: false, message: '当前 DSH 运行环境没有提供插件管理服务，无法检查游戏REA 插件更新。', checkedAt: nowIso() }
    }
    const bundle = await this.bundle(pm)
    if (!bundle) {
      return { status: 'unavailable', kind: 'unsupported', currentVersion, hasUpdate: false, canInstall: false, message: 'DSH 插件管理器没有列出游戏REA 的安装信息。', checkedAt: nowIso() }
    }
    if (bundle.update === 'registry') return await this.checkRegistry(pm, bundle, currentVersion)
    if (bundle.update === 'git') {
      return { status: 'unavailable', kind: 'git', currentVersion, hasUpdate: false, canInstall: false, message: '固定提交的 Git 安装请通过 DSH 插件管理器更新。', checkedAt: nowIso() }
    }
    return await this.inspectLink(pm, bundle, currentVersion)
  }

  async install() {
    if (this.busy) throw new Error('游戏REA 插件正在更新，请稍候。')
    this.busy = true
    try {
      const checked = await this.check()
      if (!checked.hasUpdate) return { updated: false, currentVersion: checked.currentVersion, latestVersion: checked.latestVersion }
      if (!checked.canInstall) throw new Error(checked.message || '当前无法安装这个更新。')
      if (checked.kind === 'registry') return await this.installRegistry(checked)
      if (checked.kind === 'git-link') return await this.installGitLink(checked)
      throw new Error('当前安装方式不支持在此处自动更新，请打开 DSH 插件管理器。')
    } finally {
      this.busy = false
    }
  }

  async installRegistry(checked) {
    const pm = await this.manager()
    if (!pm || typeof pm.updateBundle !== 'function') throw new Error('当前 DSH 运行环境不支持通过插件管理器更新。')
    let result
    try {
      const options = checked.registry !== null && checked.registry !== undefined ? { registry: checked.registry } : undefined
      result = await pm.updateBundle(PLUGIN_NAME, checked.latestVersion, options)
    } catch (error) {
      throw new Error(`更新游戏REA 插件失败：${messageOf(error)}`)
    }
    const change = result?.result
    const applied = result?.step === 'install' && ['applied', 'restart-required'].includes(change?.application)
    if (!applied) {
      const detail = change?.error?.diagnostic || change?.error?.code || change?.warnings?.join('；') || result?.step || '插件管理器未完成安装'
      throw new Error(`更新游戏REA 插件失败：${detail}`)
    }
    this.logger(`plugin update installed: ${checked.currentVersion} -> ${result.to || checked.latestVersion}`)
    return {
      updated: true, kind: 'registry', previousVersion: checked.currentVersion,
      currentVersion: result.to || checked.latestVersion,
      needsReload: change.application === 'restart-required',
      restartRequired: change.application === 'restart-required',
    }
  }

  async installGitLink(checked) {
    const pm = await this.manager()
    if (!pm || typeof pm.setPluginEnabled !== 'function') throw new Error('当前 DSH 运行环境不能在更新后自动重载插件。')
    const bundle = await this.bundle(pm)
    const directory = sourcePath(bundle?.source)
    if (!directory) throw new Error('本地 Git 工作区路径已改变，请重新打开更新弹窗。')
    if (checked.dirty) throw new Error('本地 Git 工作区有未提交修改，已取消自动更新。请先提交或暂存。')
    if (checked.ahead > 0) throw new Error('本地分支与上游分叉，已取消自动更新。')
    const changed = await runGit(['merge', '--ff-only', '@{u}'], { cwd: directory, timeoutMs: 30000 })
    if (changed.code !== 0) throw new Error(`快进更新失败，未自动覆盖任何文件：${failureText(changed)}`)
    let currentVersion = checked.currentVersion
    try {
      const manifest = JSON.parse(await fs.readFile(path.join(directory, 'package.json'), 'utf8'))
      if (typeof manifest?.version === 'string') currentVersion = manifest.version
    } catch { /* the update already landed; retain the previous display version */ }
    const newHead = (await gitText(['rev-parse', 'HEAD'], { cwd: directory })).slice(0, 12)
    this.logger(`plugin update merged: ${checked.currentVersion} -> ${currentVersion} (${newHead})`)
    return {
      updated: true, kind: 'git-link', previousVersion: checked.currentVersion,
      currentVersion, latestVersion: checked.latestVersion,
      commit: newHead, needsReload: true, entryId: checked.entryId,
    }
  }
}
