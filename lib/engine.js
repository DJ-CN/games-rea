import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { ensureDir, exists, formatBytes, nowIso, readJson, writeJsonAtomic } from './util.js'

const PLUGIN_ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const BUNDLED_REA_VERSION = '7.1.0'
const REGISTRY_LATEST = 'https://registry.npmjs.org/rea-agents/latest'
const UPDATE_CACHE_MS = 10 * 60 * 1000

export function compareVersions(a, b) {
  const parse = value => {
    const [core, pre = ''] = String(value ?? '0.0.0').split('-')
    const parts = core.split('.').map(n => Number.parseInt(n, 10) || 0)
    return { parts: [parts[0] || 0, parts[1] || 0, parts[2] || 0], pre }
  }
  const left = parse(a)
  const right = parse(b)
  for (let i = 0; i < 3; i++) {
    if (left.parts[i] !== right.parts[i]) return left.parts[i] > right.parts[i] ? 1 : -1
  }
  if (!left.pre && right.pre) return 1
  if (left.pre && !right.pre) return -1
  return left.pre === right.pre ? 0 : left.pre > right.pre ? 1 : -1
}

function runExecutable(command, args, { env = {}, timeoutMs = 60000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      child.kill('SIGKILL')
      reject(new Error(`命令超时：${path.basename(command)}`))
    }, timeoutMs)
    child.stdout.on('data', chunk => { if (stdout.length < 8 * 1024 * 1024) stdout += chunk.toString() })
    child.stderr.on('data', chunk => { if (stderr.length < 2 * 1024 * 1024) stderr += chunk.toString() })
    child.on('error', error => {
      if (settled) return
      settled = true; clearTimeout(timer); reject(error)
    })
    child.on('close', (code, signal) => {
      if (settled) return
      settled = true; clearTimeout(timer)
      if (code === 0) resolve({ stdout, stderr })
      else reject(new Error(`进程退出（${signal || code}）：${(stderr || stdout).trim().slice(-2000)}`))
    })
  })
}

export class EngineManager {
  constructor({ dataRoot, nodeExecutable = process.env.DSH_NODE_EXECUTABLE || process.execPath, logger = () => {} }) {
    this.dataRoot = dataRoot
    this.pluginRoot = PLUGIN_ROOT
    this.nodeExecutable = nodeExecutable
    this.logger = logger
    this.engineDir = path.join(dataRoot, 'engine')
    this.versionsDir = path.join(this.engineDir, 'versions')
    this.downloadsDir = path.join(this.engineDir, 'downloads')
    this.currentFile = path.join(this.engineDir, 'current.json')
    this.ready = null
    this.latestCache = null
    this.lastUpdate = null
    this.pluginVersion = null
  }

  async init() {
    await ensureDir(this.versionsDir)
    await ensureDir(this.downloadsDir)
    try { this.pluginVersion = (await readJson(path.join(this.pluginRoot, 'package.json')))?.version ?? '1.0.0' } catch { this.pluginVersion = '1.0.0' }
    const current = await readJson(this.currentFile, null).catch(() => null)
    this.lastUpdate = current?.lastUpdate ?? null
    return this
  }

  nodeEnv(extra = {}) {
    return { ...process.env, ...extra, ELECTRON_RUN_AS_NODE: '1', NO_COLOR: '1' }
  }

  async verifyInstall(version) {
    const dir = path.join(this.versionsDir, version)
    try {
      const pkg = JSON.parse(await fs.readFile(path.join(dir, 'package.json'), 'utf8'))
      const script = path.join(dir, 'scripts', 'rea.mjs')
      if (pkg.name !== 'rea-agents') return null
      if (pkg.version !== version) return null
      await fs.access(script)
      return { version, packageDir: dir, scriptPath: script }
    } catch { return null }
  }

  async installedVersions() {
    const result = []
    const names = await fs.readdir(this.versionsDir).catch(() => [])
    for (const name of names) {
      if (!/^\d+\.\d+\.\d+(?:[-+].*)?$/.test(name)) continue
      const install = await this.verifyInstall(name)
      if (install) result.push(install)
    }
    return result.sort((a, b) => compareVersions(b.version, a.version))
  }

  async readCurrent() {
    const pointer = await readJson(this.currentFile, null).catch(() => null)
    if (pointer?.version) {
      const install = await this.verifyInstall(pointer.version)
      if (install) return { ...install, installedAt: pointer.installedAt ?? null }
    }
    return null
  }

  /** Bootstrap the vendored MIT npm package on first use, then return the active REA install. */
  async ensureReady() {
    if (this.ready) return this.ready
    this.ready = (async () => {
      await ensureDir(this.versionsDir)
      let current = await this.readCurrent()
      if (current) return current
      const installed = await this.installedVersions()
      if (installed.length) {
        await this.activate(installed[0].version)
        current = await this.readCurrent()
        return current
      }
      this.logger(`尚未安装 REA 内核，正在解包随插件附带的 REA ${BUNDLED_REA_VERSION}。`)
      const tarPath = path.join(this.pluginRoot, 'vendor', `rea-agents-${BUNDLED_REA_VERSION}.tgz`)
      const result = await this.installFromTar(tarPath, BUNDLED_REA_VERSION, 'bundled')
      await this.activate(result.version)
      return await this.readCurrent()
    })()
    try { return await this.ready } catch (error) { this.ready = null; throw error }
  }

  async reinitializeEngine() {
    this.ready = null
    return this.ensureReady()
  }

  async installFromTar(tarPath, expectedVersion, source = 'npm') {
    await ensureDir(this.versionsDir)
    const already = await this.verifyInstall(expectedVersion)
    if (already) return already
    const staging = path.join(this.engineDir, `.staging-${expectedVersion}-${process.pid}-${Date.now()}`)
    await ensureDir(staging)
    try {
      await runExecutable('/usr/bin/tar', ['-xzf', tarPath, '-C', staging, '--strip-components=1'], { timeoutMs: 5 * 60 * 1000 })
      const pkg = JSON.parse(await fs.readFile(path.join(staging, 'package.json'), 'utf8'))
      if (pkg.name !== 'rea-agents') throw new Error('下载的归档不是 rea-agents 包。')
      if (pkg.version !== expectedVersion) throw new Error(`REA 版本不匹配：期望 ${expectedVersion}，实际 ${pkg.version}。`)
      await fs.access(path.join(staging, 'scripts', 'rea.mjs'))
      const probe = await runExecutable(this.nodeExecutable, [path.join(staging, 'scripts', 'rea.mjs'), '--version', '--json'], {
        env: { ELECTRON_RUN_AS_NODE: '1', NO_COLOR: '1' }, timeoutMs: 60000,
      })
      const versionInfo = JSON.parse(probe.stdout.trim().split('\n').pop())
      if (versionInfo.version !== expectedVersion) throw new Error(`REA 自检版本不一致：${versionInfo.version}`)
      if (versionInfo.supported_runtime?.satisfied === false) throw new Error(`当前 Node 运行时不受 REA ${expectedVersion} 支持。`)
      const target = path.join(this.versionsDir, expectedVersion)
      if (await exists(target)) {
        await fs.rm(staging, { recursive: true, force: true })
      } else {
        await fs.rename(staging, target)
      }
      return await this.verifyInstall(expectedVersion)
    } catch (error) {
      await fs.rm(staging, { recursive: true, force: true }).catch(() => {})
      throw error
    }
  }

  async activate(version) {
    const install = await this.verifyInstall(version)
    if (!install) throw new Error(`REA ${version} 尚未安装。`)
    const previous = await this.readCurrent().catch(() => null)
    await writeJsonAtomic(this.currentFile, {
      version,
      installedAt: nowIso(),
      lastUpdate: this.lastUpdate ?? { from: previous?.version ?? null, to: version, at: nowIso(), source: 'local' },
    })
    this.ready = Promise.resolve(install)
    return install
  }

  async info() {
    const current = await this.ensureReady()
    return {
      version: current.version,
      bundledVersion: BUNDLED_REA_VERSION,
      ready: true,
      latestVersion: this.latestCache?.version ?? null,
      lastUpdate: this.lastUpdate,
      updateCheckedAt: this.latestCache?.checkedAt ?? null,
    }
  }

  /** Check npm's latest tag. Network failure is reported instead of silently claiming "latest". */
  async checkUpdate({ force = false } = {}) {
    const current = await this.ensureReady()
    if (!force && this.latestCache && Date.now() - Date.parse(this.latestCache.checkedAt) < UPDATE_CACHE_MS) {
      const latest = this.latestCache
      return {
        currentVersion: current.version,
        latestVersion: latest.version,
        hasUpdate: compareVersions(latest.version, current.version) > 0,
        checkedAt: latest.checkedAt,
        releaseUrl: latest.releaseUrl ?? 'https://www.npmjs.com/package/rea-agents',
        fromCache: true,
      }
    }
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 20000)
    try {
      const response = await fetch(REGISTRY_LATEST, {
        headers: { accept: 'application/json', 'user-agent': 'GamesREA/1.0 (+DeepSeek Harness plugin)' },
        signal: controller.signal,
      })
      if (!response.ok) throw new Error(`npm 返回 HTTP ${response.status}`)
      const meta = await response.json()
      if (!meta?.version || !meta?.dist?.tarball || !meta?.dist?.integrity) throw new Error('npm 元数据缺少版本或完整性信息。')
      this.latestCache = {
        version: meta.version,
        tarball: meta.dist.tarball,
        integrity: meta.dist.integrity,
        checkedAt: nowIso(),
        releaseUrl: meta.homepage || 'https://www.npmjs.com/package/rea-agents',
      }
      return {
        currentVersion: current.version,
        latestVersion: meta.version,
        hasUpdate: compareVersions(meta.version, current.version) > 0,
        checkedAt: this.latestCache.checkedAt,
        releaseUrl: this.latestCache.releaseUrl,
        fromCache: false,
      }
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error('检查 REA 更新超时，请检查网络后重试。')
      throw new Error(`检查 REA 更新失败：${error?.message ?? error}`)
    } finally { clearTimeout(timeout) }
  }

  async installLatestUpdate({ onProgress = () => {} } = {}) {
    const current = await this.ensureReady()
    const checked = await this.checkUpdate({ force: true })
    if (!checked.hasUpdate) return { updated: false, currentVersion: current.version, latestVersion: checked.latestVersion }
    const latest = this.latestCache
    const expected = latest.integrity
    if (!expected.startsWith('sha512-')) throw new Error('上游没有提供受支持的 SHA-512 完整性摘要，已拒绝安装。')
    onProgress(`正在下载 REA ${latest.version}…`)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10 * 60 * 1000)
    const tarPath = path.join(this.downloadsDir, `rea-agents-${latest.version}.tgz`)
    const partial = `${tarPath}.part`
    let total = 0
    try {
      const response = await fetch(latest.tarball, {
        headers: { 'user-agent': 'GamesREA/1.0 (+DeepSeek Harness plugin)' },
        signal: controller.signal,
      })
      if (!response.ok || !response.body) throw new Error(`下载 REA 更新失败：HTTP ${response.status}`)
      const meter = new Transform({
        transform(chunk, _encoding, callback) { total += chunk.length; callback(null, chunk) },
      })
      await pipeline(Readable.fromWeb(response.body), meter, createWriteStream(partial))
      onProgress(`已下载 ${formatBytes(total)}，正在校验 SHA-512…`)
      const digest = createHash('sha512')
      const source = createReadStream(partial)
      for await (const chunk of source) digest.update(chunk)
      const actual = `sha512-${digest.digest('base64')}`
      if (actual !== expected) throw new Error('REA 更新包完整性校验失败，已保留当前版本。')
      await fs.rename(partial, tarPath)
      onProgress(`校验通过，正在安装 REA ${latest.version}…`)
      const installed = await this.installFromTar(tarPath, latest.version, 'npm')
      this.lastUpdate = { from: current.version, to: latest.version, at: nowIso(), source: 'npm' }
      await writeJsonAtomic(this.currentFile, { version: latest.version, installedAt: nowIso(), lastUpdate: this.lastUpdate })
      this.ready = Promise.resolve(installed)
      onProgress(`REA ${latest.version} 已安装并启用。`)
      return { updated: true, previousVersion: current.version, currentVersion: latest.version, latestVersion: latest.version }
    } catch (error) {
      await fs.rm(partial, { force: true }).catch(() => {})
      if (error?.name === 'AbortError') throw new Error('下载 REA 更新超时，已保留当前版本。')
      throw error
    } finally { clearTimeout(timer) }
  }
}
