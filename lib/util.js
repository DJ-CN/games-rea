import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'

export function nowIso() { return new Date().toISOString() }

export function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)) }

export function formatBytes(value) {
  const n = Number(value) || 0
  if (n < 1024) return `${n} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let v = n
  let i = -1
  do { v /= 1024; i++ } while (v >= 1024 && i < units.length - 1)
  return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)} ${units[i]}`
}

export async function ensureDir(dir) { await fs.mkdir(dir, { recursive: true }); return dir }

export async function exists(target) {
  try { await fs.access(target); return true } catch { return false }
}

export async function readJson(file, fallback = undefined) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')) } catch (error) {
    if (error?.code === 'ENOENT' && fallback !== undefined) return fallback
    throw error
  }
}

export async function writeJsonAtomic(file, value, mode = 0o600) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`
  await fs.writeFile(temp, JSON.stringify(value, null, 2), { encoding: 'utf8', mode })
  try { await fs.rename(temp, file) } catch (error) {
    // Windows can refuse a replacement rename. Keep the published JSON complete.
    await fs.rm(file, { force: true })
    await fs.rename(temp, file).catch(async (again) => {
      await fs.copyFile(temp, file)
      await fs.rm(temp, { force: true })
      if (error?.code !== 'EEXIST' && error?.code !== 'EPERM') throw again
    })
  }
}

export async function sha256File(file) {
  return await new Promise((resolve, reject) => {
    const hash = createHash('sha256')
    createReadStream(file)
      .on('error', reject)
      .on('data', chunk => hash.update(chunk))
      .on('end', () => resolve(hash.digest('hex')))
  })
}

export function hashBuffer(buffer) { return createHash('sha256').update(buffer).digest('hex') }

/** Recursively measure file count and bytes; missing directories measure as zero. */
export async function measureTree(root) {
  const stack = [root]
  let files = 0
  let bytes = 0
  while (stack.length) {
    const current = stack.pop()
    let entries
    try { entries = await fs.readdir(current, { withFileTypes: true }) } catch (error) {
      if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') continue
      throw error
    }
    for (const entry of entries) {
      const child = path.join(current, entry.name)
      if (entry.isDirectory()) stack.push(child)
      else if (entry.isFile()) {
        files++
        try { bytes += (await fs.stat(child)).size } catch { /* A transient file can disappear. */ }
      }
    }
  }
  return { files, bytes }
}

export function safeFileName(input, fallback = 'game-package') {
  let name = String(input ?? '').replace(/\\/g, '/').split('/').pop() ?? ''
  name = name.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '').replace(/\s+/g, ' ').trim()
  name = name.replace(/^\.+/, '')
  if (!name) name = fallback
  if (name.length > 120) {
    const ext = path.extname(name).slice(0, 20)
    name = name.slice(0, Math.max(1, 120 - ext.length)) + ext
  }
  return name
}

export function titleFromFileName(name) {
  const base = safeFileName(name).replace(/\.(apk|ipa|zip|pkg|bin)$/i, '')
  const cleaned = base.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim()
  return cleaned || '未命名游戏'
}

export function folderNameFromTitle(title) {
  const cleaned = String(title ?? '').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  const clipped = Array.from(cleaned).slice(0, 48).join('')
  return clipped || 'game'
}

export function localStamp(date = new Date()) {
  const pad = n => String(n).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

export function expandHome(input) {
  const value = String(input ?? '').trim()
  if (value === '~') return os.homedir()
  if (value.startsWith('~/') || value.startsWith('~\\')) return path.join(os.homedir(), value.slice(2))
  return value
}

export function isInside(parent, candidate) {
  const rel = path.relative(path.resolve(parent), path.resolve(candidate))
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

/** A destination name that does not collide with an existing sibling. */
export async function uniqueChild(parent, base) {
  let candidate = path.join(parent, base)
  let i = 2
  while (await exists(candidate)) {
    candidate = path.join(parent, `${base}-${i}`)
    i++
  }
  return candidate
}

export async function copyStreamToFile(webStream, file) {
  await ensureDir(path.dirname(file))
  const source = webStream
  const nodeStream = typeof source?.getReader === 'function' ? source : source
  let bytes = 0
  const meter = new Transform({
    transform(chunk, _encoding, callback) {
      bytes += chunk.length
      callback(null, chunk)
    },
  })
  await pipeline(ReadableFromWeb(nodeStream), meter, createWriteStream(file))
  return bytes
}

// Kept in a helper so the module imports cleanly in older Node while still using
// the Fetch-standard ReadableStream produced by the DSH web carrier.
import { Readable } from 'node:stream'
function ReadableFromWeb(web) { return Readable.fromWeb(web) }

export async function downloadToFile(url, file, { headers = {}, maxBytes = Infinity, signal } = {}) {
  const response = await fetch(url, {
    redirect: 'follow',
    headers: { 'user-agent': 'GamesREA/1.0 (+DeepSeek Harness plugin)', ...headers },
    signal,
  })
  if (!response.ok) throw new Error(`下载失败：HTTP ${response.status}`)
  const announced = Number(response.headers.get('content-length') || 0)
  if (Number.isFinite(announced) && announced > maxBytes) throw new Error(`游戏包超过上限（${formatBytes(maxBytes)}）`)
  if (!response.body) throw new Error('下载响应没有内容')
  await ensureDir(path.dirname(file))
  let bytes = 0
  const meter = new Transform({
    transform(chunk, _encoding, callback) {
      bytes += chunk.length
      if (bytes > maxBytes) callback(new Error(`游戏包超过上限（${formatBytes(maxBytes)}）`))
      else callback(null, chunk)
    },
  })
  await pipeline(Readable.fromWeb(response.body), meter, createWriteStream(file))
  return {
    bytes,
    contentType: response.headers.get('content-type') || '',
    finalUrl: response.url || url,
    disposition: response.headers.get('content-disposition') || '',
  }
}

export function parseDispositionName(header) {
  if (!header) return ''
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header)
  if (star) {
    try { return decodeURIComponent(star[1].trim().replace(/^"|"$/g, '')) } catch { /* fall through */ }
  }
  const plain = /filename\s*=\s*"([^"]+)"/i.exec(header) || /filename\s*=\s*([^;]+)/i.exec(header)
  return plain ? plain[1].trim() : ''
}

export function trimLogs(logs, limit = 800) {
  return logs.length > limit ? logs.slice(logs.length - limit) : logs
}

export function detectZipFlavorFromTail(tail) {
  const text = tail.toString('latin1').toLowerCase()
  if (text.includes('androidmanifest.xml') || text.includes('classes.dex') || text.includes('classes2.dex')) return 'apk'
  if (text.includes('payload/') && (text.includes('info.plist') || text.includes('.app/'))) return 'ipa'
  return 'unknown'
}
