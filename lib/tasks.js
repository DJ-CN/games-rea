import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { analyzeExtractedPackage, featuresSummary } from './analyzer.js'
import { COLLISION_ROOT, planCaseCollisionSafeExtraction } from './case-collisions.js'
import { DOC_DEFINITIONS, DOC_KEYS, generateDocument } from './docs/index.js'
import { GAME_TYPE_BY_ID, combineGameTypes, findGameType } from './game-types.js'
import {
  detectZipFlavorFromTail, ensureDir, exists, expandHome, folderNameFromTitle, formatBytes,
  localStamp, measureTree, nowIso, parseDispositionName, readJson, safeFileName, sha256File,
  titleFromFileName, uniqueChild, writeJsonAtomic,
} from './util.js'

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024 * 1024
const MAX_LOG_LINES = 1200
const PHASE_LABELS = ['导入', '检查', '拆包', '生成', '完成']

const STAGE_IMPORT = { phase: 0, stage: 'import', stageLabel: '准备游戏包' }
const STAGE_INSPECT = { phase: 1, stage: 'inspect', stageLabel: 'REA 检查容器' }
const STAGE_EXTRACT = { phase: 2, stage: 'extract', stageLabel: 'REA 完整拆包' }
const STAGE_ANALYZE = { phase: 3, stage: 'analyze', stageLabel: '识别游戏与素材' }
const STAGE_DOCS = { phase: 3, stage: 'docs', stageLabel: '按 Skill 生成说明' }
const STAGE_FINALIZE = { phase: 4, stage: 'finalize', stageLabel: '校验成果' }

export class TaskError extends Error {
  constructor(message, code = 'task_error', statusCode = 400) {
    super(message)
    this.code = code
    this.statusCode = statusCode
  }
}

class TaskCancelledError extends Error {
  constructor() { super('任务已取消'); this.code = 'cancelled' }
}

function makeId(prefix) { return `${prefix}_${randomBytes(9).toString('hex')}` }

function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)) }

function safeErrorText(error) {
  const text = String(error?.message ?? error ?? '').trim()
  return text.slice(0, 4000) || '未知错误'
}

function parseReaError(stdoutText, stderrText, exitCode) {
  const candidates = [stdoutText, stderrText].filter(Boolean)
  for (const raw of candidates) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    try {
      const parsed = JSON.parse(trimmed)
      const message = parsed?.error?.message || parsed?.result?.error?.message || parsed?.message || parsed?.result?.message
      if (typeof message === 'string' && message.trim()) return message.trim().slice(0, 3000)
      if (parsed?.ok === false) return (parsed?.error?.code ? `${parsed.error.code}: ` : '') + JSON.stringify(parsed?.error ?? parsed).slice(0, 1500)
    } catch { /* not JSON */ }
  }
  const stderr = stderrText.trim()
  if (stderr) return stderr.slice(-3000)
  const stdout = stdoutText.trim()
  if (stdout) return stdout.slice(-2000)
  return `REA 进程退出，退出码 ${exitCode}`
}

export class TaskManager {
  constructor({ dataRoot, store, engine, pluginVersion = '1.0.0', onLog = () => {} }) {
    this.dataRoot = dataRoot
    this.store = store
    this.engine = engine
    this.pluginVersion = pluginVersion
    this.onLog = onLog
    this.uploadsDir = path.join(dataRoot, 'uploads')
    this.uploadsFile = path.join(dataRoot, 'uploads.json')
    this.uploads = new Map()
    this.children = new Map()
    this.controllers = new Map()
    this.disposed = false
    this.runningId = null
  }

  async init() {
    await ensureDir(this.uploadsDir)
    await this.store.init()
    await this.loadUploads()
    await this.recoverInterrupted()
    return this
  }

  async loadUploads() {
    const records = await readJson(this.uploadsFile, []).catch(() => [])
    for (const record of Array.isArray(records) ? records : []) {
      if (!record?.id || !record?.path) continue
      if (await exists(record.path)) this.uploads.set(record.id, record)
    }
  }

  async saveUploads() {
    await writeJsonAtomic(this.uploadsFile, [...this.uploads.values()])
  }

  async recoverInterrupted() {
    for (const task of this.store.all()) {
      if (task.status !== 'queued' && task.status !== 'running') continue
      task.status = 'failed'
      task.endedAt = nowIso()
      task.error = { code: 'interrupted', message: '任务在 DSH 重启或插件重新加载前中断，请重新开始。' }
      task.stage = 'failed'
      task.stageLabel = '已中断'
      task.process = null
      task.activeProcess = null
      const ended = Date.parse(task.endedAt)
      task.durationMs = task.startedAt ? Math.max(0, ended - Date.parse(task.startedAt)) : 0
      await this.store.appendLogLine(task.id, 'error', task.error.message).catch(() => {})
      await this.store.save(task)
    }
  }

  dispose() {
    this.disposed = true
    for (const controller of this.controllers.values()) {
      try { controller.abort() } catch { /* already aborted */ }
    }
    for (const child of this.children.values()) {
      try { child.kill('SIGTERM') } catch { /* already gone */ }
    }
  }

  activeTask() {
    if (this.runningId) return this.store.get(this.runningId) ?? this.store.active()
    return this.store.active()
  }

  /** Client-safe task projection. Internal paths and raw analysis are not returned. */
  publicTask(task) {
    if (!task) return null
    return {
      id: task.id,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      startedAt: task.startedAt ?? null,
      endedAt: task.endedAt ?? null,
      status: task.status,
      progress: Math.round(task.progress ?? 0),
      stage: task.stage ?? '',
      stageLabel: task.stageLabel ?? '',
      stageDetail: task.stageDetail ?? '',
      phase: task.phase ?? 0,
      phaseLabel: PHASE_LABELS[task.phase ?? 0] ?? '',
      sourceKind: task.sourceKind,
      sourceName: task.sourceName,
      packageKind: task.packageKind,
      gameType: task.gameType,
      gameTypeLabel: task.gameTypeLabel,
      gameTypeIds: Array.isArray(task.gameTypeIds) && task.gameTypeIds.length ? task.gameTypeIds : task.gameType ? [task.gameType] : [],
      gameTypeLabels: Array.isArray(task.gameTypeLabels) && task.gameTypeLabels.length ? task.gameTypeLabels : task.gameTypeLabel ? [task.gameTypeLabel] : [],
      docs: task.docs,
      saveDir: task.saveDir,
      outputPath: task.outputPath ?? null,
      gameName: task.gameName || titleFromFileName(task.sourceName || '未命名游戏'),
      sha256: task.sha256 ?? null,
      packageName: task.packageName ?? null,
      version: task.version ?? null,
      reaVersion: task.reaVersion ?? null,
      durationMs: task.durationMs ?? null,
      stats: task.stats ?? {},
      warnings: task.warnings ?? [],
      extractionMode: task.extraction?.mode ?? null,
      error: task.error ?? null,
      cancelRequested: Boolean(task.cancelRequested),
      activeProcess: task.activeProcess ?? null,
      lastProcess: task.lastProcess ?? null,
      logs: (task.logs ?? []).slice(-800),
      result: task.result ?? null,
    }
  }

  async _log(task, level, text) {
    const entry = { seq: (task.logs?.at(-1)?.seq ?? 0) + 1, ts: nowIso(), level, text: String(text).slice(0, 5000) }
    if (!Array.isArray(task.logs)) task.logs = []
    task.logs.push(entry)
    if (task.logs.length > MAX_LOG_LINES) task.logs = task.logs.slice(-MAX_LOG_LINES)
    await this.store.appendLogLine(task.id, level, entry.text).catch(() => {})
    await this.store.save(task)
  }

  async _stage(task, base, progress, detail = '') {
    Object.assign(task, base)
    if (progress !== undefined) task.progress = Math.max(0, Math.min(100, progress))
    task.stageDetail = detail
    await this.store.save(task)
  }

  async createUpload({ name, stream, requestSignal, sizeHint }) {
    const safeName = safeFileName(name, 'game-package.apk')
    const ext = path.extname(safeName).toLowerCase()
    if (!['.apk', '.ipa'].includes(ext)) throw new TaskError('只支持上传 .apk 或 .ipa 游戏包。', 'unsupported_file', 415)
    if (Number(sizeHint) > MAX_UPLOAD_BYTES) throw new TaskError(`游戏包超过上限（${formatBytes(MAX_UPLOAD_BYTES)}）。`, 'too_large', 413)
    await ensureDir(this.uploadsDir)
    const id = makeId('up')
    const filePath = path.join(this.uploadsDir, `${id}${ext}`)
    const temp = `${filePath}.part`
    let bytes = 0
    const meter = new Transform({
      transform(chunk, _encoding, callback) {
        bytes += chunk.length
        if (bytes > MAX_UPLOAD_BYTES) callback(new TaskError(`游戏包超过上限（${formatBytes(MAX_UPLOAD_BYTES)}）。`, 'too_large', 413))
        else callback(null, chunk)
      },
    })
    try {
      await pipeline(Readable.fromWeb(stream), meter, createWriteStream(temp))
      await fs.rename(temp, filePath)
    } catch (error) {
      await fs.rm(temp, { force: true }).catch(() => {})
      await fs.rm(filePath, { force: true }).catch(() => {})
      throw error
    }
    const record = {
      id, name: safeName, path: filePath, size: bytes, ext,
      kind: ext.slice(1), createdAt: nowIso(),
    }
    this.uploads.set(id, record)
    await this.saveUploads()
    return { uploadId: id, name: safeName, size: bytes, kind: record.kind, status: 'ready' }
  }

  async deleteUpload(id) {
    const record = this.uploads.get(id)
    if (!record) return { deleted: false }
    this.uploads.delete(id)
    await this.saveUploads().catch(() => {})
    await fs.rm(record.path, { force: true }).catch(() => {})
    return { deleted: true }
  }

  async deleteTask(id) {
    const task = this.store.get(id)
    if (!task) throw new TaskError('任务记录不存在。', 'task_not_found', 404)
    if (
      task.status === 'queued' || task.status === 'running'
      || this.runningId === id || this.controllers.has(id) || this.children.has(id)
    ) {
      throw new TaskError('任务还在运行，请先取消并等待它停止，再删除这条记录。', 'task_active', 409)
    }
    await this.store.delete(id)
    return { id, deleted: true }
  }

  async start(body) {
    if (this.activeTask()) throw new TaskError('已有任务正在运行，请等待它完成或先取消。', 'task_active', 409)
    const docs = Array.isArray(body?.docs) ? body.docs.filter(key => DOC_KEYS.includes(key)) : [...DOC_KEYS]
    if (!docs.length) throw new TaskError('请至少选择一个说明文件。', 'docs_required', 400)
    const uniqueDocs = DOC_KEYS.filter(key => docs.includes(key))
    const requestedTypes = Array.isArray(body?.gameTypeIds)
      ? body.gameTypeIds
      : Array.isArray(body?.gameTypes)
        ? body.gameTypes
        : [body?.gameTypeId ?? body?.gameType]
    const gameTypes = []
    for (const value of requestedTypes) {
      const key = String(value ?? '').trim()
      if (!key) continue
      const profile = GAME_TYPE_BY_ID[key] ?? findGameType(key)
      if (!profile) throw new TaskError(`游戏类型无效：${key}`, 'invalid_game_type', 400)
      if (!gameTypes.some(existing => existing.id === profile.id)) gameTypes.push(profile)
    }
    if (!gameTypes.length) throw new TaskError('请至少选择一个游戏类型。', 'game_types_required', 400)
    const gameType = gameTypes[0]
    const gameTypeIds = gameTypes.map(profile => profile.id)
    const gameTypeLabels = gameTypes.map(profile => profile.label)
    const gameTypeLabel = gameTypeLabels.join(' + ')

    const rawSaveDir = expandHome(body?.saveDir ?? '')
    if (!rawSaveDir) throw new TaskError('请选择保存路径。', 'save_dir_required', 400)
    if (!path.isAbsolute(rawSaveDir)) throw new TaskError('保存路径必须是绝对路径。', 'save_dir_invalid', 400)
    const saveDir = path.resolve(rawSaveDir)
    if (saveDir === path.parse(saveDir).root) throw new TaskError('不能直接保存到磁盘根目录，请选择具体文件夹。', 'save_dir_invalid', 400)
    try {
      const st = await fs.stat(saveDir).catch(() => null)
      if (st && !st.isDirectory()) throw new TaskError('所选保存路径不是文件夹。', 'save_dir_invalid', 400)
      await ensureDir(saveDir)
    } catch (error) {
      if (error instanceof TaskError) throw error
      throw new TaskError(`无法创建保存路径：${error?.message ?? error}`, 'save_dir_unwritable', 400)
    }

    const source = body?.source ?? {}
    let sourceKind, sourceName, sourcePath = null, sourceUrl = null, uploadId = null, packageKind = 'unknown'
    if (source.kind === 'upload') {
      const record = this.uploads.get(source.uploadId)
      if (!record) throw new TaskError('上传的游戏包已不存在，请重新上传。', 'upload_not_found', 404)
      sourceKind = 'upload'; uploadId = record.id; sourceName = record.name; sourcePath = record.path; packageKind = record.kind
    } else if (source.kind === 'url') {
      let url
      try { url = new URL(String(source.url ?? '')) } catch { throw new TaskError('请输入有效的游戏包 URL。', 'url_invalid', 400) }
      if (!['http:', 'https:'].includes(url.protocol)) throw new TaskError('URL 只支持 http:// 或 https://。', 'url_invalid', 400)
      sourceKind = 'url'; sourceUrl = url.toString()
      const base = decodeURIComponent(path.posix.basename(url.pathname || ''))
      sourceName = safeFileName(base || '游戏包', 'game-package')
      const ext = path.extname(sourceName).toLowerCase()
      packageKind = ext === '.apk' ? 'apk' : ext === '.ipa' ? 'ipa' : 'unknown'
    } else {
      throw new TaskError('缺少游戏包来源。', 'source_required', 400)
    }

    const id = makeId('rea')
    const createdAt = nowIso()
    const task = {
      id, createdAt, updatedAt: createdAt, startedAt: null, endedAt: null,
      status: 'queued', progress: 1, stage: 'queued', stageLabel: '排队中', stageDetail: '',
      phase: 0, sourceKind, sourceName, sourceUrl, uploadId, sourcePath, packageKind,
      sha256: null, gameType: gameType.id, gameTypeLabel, gameTypeIds, gameTypeLabels, docs: uniqueDocs,
      saveDir, outputPath: null, unpackedDir: null, gameName: null,
      packageName: null, version: null, reaVersion: null, durationMs: null,
      stats: { entries: 0, declaredBytes: 0, extractedFiles: 0, extractedBytes: 0 },
      warnings: [], error: null, result: null, logs: [], cancelRequested: false,
      activeProcess: null, lastProcess: null, analysis: null,
    }
    await this.store.create(task)
    this._log(task, 'info', `新任务已创建：${sourceName} · ${gameTypeLabel}`).catch(() => {})
    setImmediate(() => { void this.run(task.id) })
    return { taskId: id, task: this.store.summary(task) }
  }

  async cancel(id) {
    const task = this.store.get(id)
    if (!task) throw new TaskError('任务不存在。', 'task_not_found', 404)
    if (!['queued', 'running'].includes(task.status)) throw new TaskError('该任务已经结束，无需取消。', 'task_not_active', 409)
    if (task.cancelRequested) return this.publicTask(task)
    task.cancelRequested = true
    await this._log(task, 'warn', '收到取消请求，正在终止 REA 进程…')
    this.controllers.get(id)?.abort()
    const child = this.children.get(id)
    if (child) {
      try { child.kill('SIGTERM') } catch { /* already exited */ }
      setTimeout(() => { try { if (child.exitCode === null) child.kill('SIGKILL') } catch { /* gone */ } }, 1800).unref?.()
    }
    return this.publicTask(task)
  }

  async run(id) {
    const task = this.store.get(id)
    if (!task || task.status !== 'queued') return
    const requestedTypeIds = Array.isArray(task.gameTypeIds) && task.gameTypeIds.length
      ? task.gameTypeIds
      : task.gameType ? [task.gameType] : []
    const gameTypes = requestedTypeIds.map(typeId => GAME_TYPE_BY_ID[typeId]).filter(Boolean)
    if (!gameTypes.length || gameTypes.length !== requestedTypeIds.length) {
      task.status = 'failed'
      task.error = { code: 'invalid_game_type', message: '任务记录缺少有效的游戏类型，请重新创建任务。' }
      await this.store.save(task)
      return
    }
    const gameType = combineGameTypes(gameTypes)
    const controller = new AbortController()
    this.controllers.set(id, controller)
    this.runningId = id
    task.status = 'running'
    task.startedAt = nowIso()
    task.error = null
    await this.store.save(task)
    try {
      this.ensureNotCancelled(task)
      await ensureDir(task.saveDir)
      const folder = await uniqueChild(task.saveDir, `${folderNameFromTitle(titleFromFileName(task.sourceName))}-${localStamp()}`)
      await fs.mkdir(folder, { recursive: false })
      const evidenceDir = path.join(folder, 'REA证据')
      await ensureDir(evidenceDir)
      const unpackedDir = path.join(folder, 'unpacked')
      task.outputPath = folder
      task.unpackedDir = unpackedDir
      task.result = { folder, unpackedDir, evidenceDir, docs: [], reportPath: null, readmePath: null, logPath: null }
      task.gameName = titleFromFileName(task.sourceName)
      await this._log(task, 'info', `成果目录：${folder}`)
      await this._stage(task, STAGE_IMPORT, 2, task.sourceKind === 'url' ? '等待下载游戏包' : '整理已上传的游戏包')

      if (task.sourceKind === 'url') await this.prepareUrlSource(task, controller.signal)
      else await this.prepareUploadSource(task)
      this.ensureNotCancelled(task)

      await this._stage(task, STAGE_IMPORT, 10, '计算游戏包 SHA-256')
      task.sha256 = await sha256File(task.sourcePath)
      await this._log(task, 'ok', `游戏包已就绪 · ${formatBytes(task.sourceSize ?? 0)} · SHA-256 ${task.sha256.slice(0, 16)}…`)

      const engine = await this.engine.ensureReady()
      task.reaVersion = engine.version
      await this._log(task, 'info', `REA 内核 v${engine.version} 已就绪，开始读取容器。`)

      // 1. REA inventory evidence — the real manifest of what will be extracted.
      const inspectPath = path.join(evidenceDir, 'inspect.json')
      await this._stage(task, STAGE_INSPECT, 16, '启动 rea inspect-artifact')
      await this.runReaCommand(task, {
        scriptPath: engine.scriptPath, label: 'REA 检查容器',
        args: ['inspect-artifact', task.sourcePath, '--detail', 'complete', '--json'], stdoutPath: inspectPath,
      })
      const inspectDoc = await readJson(inspectPath)
      const inventorySubstep = inspectDoc?.normalized_result?.substeps?.find(step => step.operation === 'inventory_artifact')
      const inventory = inventorySubstep?.evidence?.normalized_result ?? null
      if (!inventory || !Array.isArray(inventory.occurrences)) throw new Error('REA 检查未返回可用的文件清单。')
      const nodesById = new Map((inventory.nodes ?? []).map(node => [node.artifact_id, node]))
      const fileOccurrences = inventory.occurrences
        .filter(item => item.parent_occurrence_id && item.entry_kind === 'file')
        .map(item => ({ ...item, sha256: nodesById.get(item.artifact_id)?.sha256 ?? null }))
      const declaredBytes = fileOccurrences.reduce((sum, item) => sum + (Number(item.declared_size) || 0), 0)
      task.inspectEvidenceId = inspectDoc.evidence_id ?? null
      task.stats.entries = fileOccurrences.length
      task.stats.declaredBytes = declaredBytes
      const rootFormat = inventory.manifest?.root_format ?? inspectDoc?.subject?.identity?.format ?? 'unknown'
      if (rootFormat === 'apk') task.packageKind = 'apk'
      else if (task.packageKind === 'unknown' && inventory.manifest) task.packageKind = path.extname(task.sourcePath).slice(1) || 'unknown'
      await this._log(task, 'ok', `REA 清点完成：${fileOccurrences.length} 个常规文件，声明大小 ${formatBytes(declaredBytes)}。`)
      task.progress = 28
      task.stageDetail = `清点完成：${fileOccurrences.length} 个常规文件`
      await this.store.save(task)

      // 2. REA extract-artifact — all regular archive entries, verified against the inventory.
      const extractPath = path.join(evidenceDir, 'extract.json')
      await this._stage(task, STAGE_EXTRACT, 29, '启动 rea extract-artifact')
      const extraction = await this.runExtractWithProgress(task, {
        scriptPath: engine.scriptPath, evidenceDir, extractPath, unpackedDir,
        files: fileOccurrences, inventory, expectedBytes: declaredBytes,
      })
      const actualStats = await measureTree(unpackedDir)
      if (actualStats.files !== fileOccurrences.length || actualStats.files !== extraction.artifactsWritten) {
        throw new Error(`拆包结果文件数 ${actualStats.files} 与清单 ${fileOccurrences.length} 不一致，已停止任务。`)
      }
      task.stats.extractedFiles = actualStats.files
      task.stats.extractedBytes = actualStats.bytes
      task.extractEvidenceId = extraction.evidenceId ?? null
      task.extractEvidenceIds = extraction.evidenceIds
      task.extraction = {
        mode: extraction.mode, coverage: extraction.coverage, containmentVerified: extraction.containmentVerified,
        artifactsWritten: extraction.artifactsWritten, batches: extraction.batches, collision: extraction.collision,
      }
      await this._log(task, 'ok', extraction.mode === 'direct'
        ? `REA 拆包完成：${actualStats.files} 个文件，${formatBytes(actualStats.bytes)} · containment verified。`
        : `REA 冲突安全拆包完成：${actualStats.files} 个文件，${formatBytes(actualStats.bytes)} · 共 ${extraction.batches.length} 批，全部 containment verified。`)

      // 3. Identify the game. IPA plist metadata is parsed by REA; APK metadata is read from the decoded manifest when available.
      await this._stage(task, STAGE_ANALYZE, 76, '读取包内元数据并扫描可读文本')
      let plistDoc = null
      const plistEntry = fileOccurrences.find(item => /(^|\/)Info\.plist$/i.test(item.logical_path) && /\.app\//i.test(item.logical_path)) ?? fileOccurrences.find(item => /(^|\/)Info\.plist$/i.test(item.logical_path))
      if (plistEntry) {
        const plistRelative = extraction.savedPathByOccurrence.get(plistEntry.occurrence_id) ?? plistEntry.logical_path
        const plistAbs = path.join(unpackedDir, ...plistRelative.split('/'))
        const plistOut = path.join(evidenceDir, 'plist.json')
        try {
          await this.runReaCommand(task, {
            scriptPath: engine.scriptPath, label: 'REA 读取 Info.plist',
            args: ['inspect-plist', plistAbs, '--json'], stdoutPath: plistOut,
          })
          plistDoc = await readJson(plistOut)
        } catch (error) {
          if (task.cancelRequested) throw error
          await this._log(task, 'warn', `Info.plist 解析未完成，继续使用通用分析：${safeErrorText(error)}`)
        }
      }
      const analysis = await analyzeExtractedPackage({
        extractedDir: unpackedDir,
        inventory,
        plist: plistDoc,
        sourceName: task.sourceName,
        gameType: gameType,
        gameTypes,
        extractedStats: actualStats,
        savedPathByOccurrence: extraction.savedPathByOccurrence,
      })
      task.analysis = analysis
      task.gameName = analysis.gameName
      task.packageName = analysis.packageName
      task.version = analysis.version
      task.stats.files = actualStats.files
      task.stats.bytes = actualStats.bytes
      task.stats.textFiles = analysis.evidenceCoverage.textFiles
      await this._log(task, 'ok', `识别游戏：${analysis.gameName} · ${gameType.label} · ${analysis.platform}${analysis.engineSignals?.length ? ' · ' + analysis.engineSignals.map(item => item.name).join('/') : ''}`)
      await this._log(task, 'info', `分析线索：玩法 ${analysis.features.modes.filter(x => x.matched).length} 项、系统 ${analysis.features.systems.filter(x => x.matched).length} 项、福利 ${analysis.features.welfare.filter(x => x.matched).length} 项、爽点 ${analysis.features.thrills.filter(x => x.matched).length} 项。`)

      // 4. Generate the selected documents, each through its named skill.
      await this._stage(task, STAGE_DOCS, 84, '准备生成说明文件')
      const context = {
        generatedAt: nowIso(), gameName: task.gameName, gameType, gameTypes, analysis, docs: task.docs,
        sourceName: task.sourceName, pluginVersion: this.pluginVersion, reaVersion: task.reaVersion, taskId: task.id,
      }
      const docResults = []
      for (let i = 0; i < task.docs.length; i++) {
        this.ensureNotCancelled(task)
        const key = task.docs[i]
        const def = DOC_DEFINITIONS[key]
        task.stageDetail = `生成《${def.title}》 (${i + 1}/${task.docs.length})`
        task.progress = 84 + Math.round((i / task.docs.length) * 10)
        await this.store.save(task)
        await this._log(task, 'info', `按照 Skill ${def.skill} 生成 ${def.filename}`)
        const markdown = generateDocument(key, context)
        const filePath = path.join(folder, def.filename)
        await fs.writeFile(filePath, markdown, 'utf8')
        const bytes = Buffer.byteLength(markdown)
        const chars = markdown.replace(/\s/g, '').length
        const sha256 = await sha256File(filePath)
        const docResult = { key, title: def.title, filename: def.filename, skill: def.skill, bytes, chars, sha256 }
        docResults.push(docResult)
        task.result.docs = [...docResults]
        task.progress = 84 + Math.round(((i + 1) / task.docs.length) * 10)
        await this._log(task, 'ok', `${def.filename} 已生成 · ${chars.toLocaleString('en-US')} 字 · ${formatBytes(bytes)}`)
      }

      // 5. Publish a human index, a machine-readable report and the full log inside the result folder.
      await this._stage(task, STAGE_FINALIZE, 96, '写入报告并校验输出')
      const readmePath = path.join(folder, 'README.md')
      const reportPath = path.join(folder, 'REA报告.json')
      task.result.reportPath = reportPath
      task.result.readmePath = readmePath
      task.result.logPath = path.join(folder, 'REA任务日志.log')
      task.endedAt = nowIso()
      task.durationMs = Math.max(0, Date.parse(task.endedAt) - Date.parse(task.startedAt))
      task.status = 'success'
      task.progress = 100
      task.phase = 4
      task.stage = 'complete'
      task.stageLabel = '任务完成'
      task.stageDetail = `已拆出 ${actualStats.files} 个文件，生成 ${docResults.length} 份说明`
      task.lastProcess = task.lastProcess ?? null
      task.activeProcess = null
      task.result.completed = true

      const report = this.buildReport(task, { gameType, gameTypes, analysis, actualStats, fileOccurrences, inspectDoc, extraction, docResults })
      await writeJsonAtomic(reportPath, report)
      await fs.writeFile(readmePath, this.buildReadme(task, { gameType, analysis, actualStats, docResults }), 'utf8')
      await this._log(task, 'ok', `任务完成 · 用时 ${Math.round(task.durationMs / 1000)} 秒 · 成果目录 ${folder}`)
      await fs.copyFile(this.store.logPath(task.id), task.result.logPath).catch(() => {})

      // Attach the final validated report path to the stored log record and finish.
      task.stats.docs = docResults.length
      task.stats.docCount = docResults.length
      await this.store.save(task)
    } catch (error) {
      if (this.disposed || task.cancelRequested || error instanceof TaskCancelledError) {
        task.status = 'cancelled'
        task.stage = 'cancelled'
        task.stageLabel = '已取消'
        task.stageDetail = '任务已停止，已写入的中间文件仍保留在成果目录'
        task.error = null
        await this.store.appendLogLine(task.id, 'warn', '任务已取消。').catch(() => {})
        task.logs.push({ seq: (task.logs.at(-1)?.seq ?? 0) + 1, ts: nowIso(), level: 'warn', text: '任务已取消。' })
      } else {
        task.status = 'failed'
        task.stage = 'failed'
        task.stageLabel = '任务失败'
        task.error = { code: error?.code ?? 'task_failed', message: safeErrorText(error) }
        task.logs.push({ seq: (task.logs.at(-1)?.seq ?? 0) + 1, ts: nowIso(), level: 'error', text: `任务失败：${safeErrorText(error)}` })
        await this.store.appendLogLine(task.id, 'error', `任务失败：${safeErrorText(error)}`).catch(() => {})
      }
      task.activeProcess = null
      task.endedAt = nowIso()
      task.durationMs = task.startedAt ? Math.max(0, Date.parse(task.endedAt) - Date.parse(task.startedAt)) : 0
      await this.store.save(task).catch(() => {})
    } finally {
      this.controllers.delete(id)
      this.children.delete(id)
      if (this.runningId === id) this.runningId = null
      if (this.store.get(id)) this.store.get(id).activeProcess = null
    }
  }

  ensureNotCancelled(task) {
    if (this.disposed || task.cancelRequested) throw new TaskCancelledError()
  }

  async prepareUploadSource(task) {
    const record = this.uploads.get(task.uploadId)
    if (!record) throw new Error('上传的游戏包已不存在，请重新上传。')
    task.sourcePath = record.path
    task.sourceName = record.name
    task.packageKind = record.kind
    task.sourceSize = record.size
    if (!(await exists(record.path))) throw new Error('上传的游戏包文件已丢失，请重新上传。')
    await this._stage(task, STAGE_IMPORT, 4, '已上传游戏包，准备进入 REA 检查')
  }

  async prepareUrlSource(task, signal) {
    await this._stage(task, STAGE_IMPORT, 2, '连接下载地址')
    await this._log(task, 'info', `正在下载游戏包：${safeUrlForLog(task.sourceUrl)}`)
    const response = await fetch(task.sourceUrl, {
      redirect: 'follow', signal,
      headers: { 'user-agent': 'GamesREA/1.0 (+DeepSeek Harness plugin)' },
    })
    if (!response.ok) throw new Error(`下载失败：HTTP ${response.status}`)
    if (!response.body) throw new Error('下载响应没有内容。')
    const contentLength = Number(response.headers.get('content-length') || 0)
    if (Number.isFinite(contentLength) && contentLength > MAX_UPLOAD_BYTES) throw new Error(`游戏包超过上限（${formatBytes(MAX_UPLOAD_BYTES)}）。`)
    const disposition = response.headers.get('content-disposition') || ''
    const fromHeader = parseDispositionName(disposition)
    let name = fromHeader || decodeURIComponent(path.posix.basename(new URL(response.url || task.sourceUrl).pathname || '')) || task.sourceName
    name = safeFileName(name, 'game-package')
    const urlExt = path.extname(new URL(task.sourceUrl).pathname).toLowerCase()
    const knownExt = ['.apk', '.ipa'].includes(urlExt) ? urlExt : (['.apk', '.ipa'].includes(path.extname(name).toLowerCase()) ? path.extname(name).toLowerCase() : '')
    const temp = path.join(this.uploadsDir, `${task.id}.pending`)
    const target = path.join(this.uploadsDir, `${task.id}${knownExt || '.pending-result'}`)
    await ensureDir(this.uploadsDir)
    let bytes = 0
    let lastTick = 0
    const meter = new Transform({
      transform: (chunk, _encoding, callback) => {
        bytes += chunk.length
        if (bytes > MAX_UPLOAD_BYTES) { callback(new Error(`游戏包超过上限（${formatBytes(MAX_UPLOAD_BYTES)}）。`)); return }
        const now = Date.now()
        if (now - lastTick > 600) {
          lastTick = now
          if (contentLength > 0) {
            task.progress = Math.max(task.progress, 2 + (bytes / contentLength) * 9)
            task.stageDetail = `下载中 ${formatBytes(bytes)} / ${formatBytes(contentLength)}`
          } else {
            task.stageDetail = `已下载 ${formatBytes(bytes)}`
          }
        }
        callback(null, chunk)
      },
    })
    await pipeline(Readable.fromWeb(response.body), meter, createWriteStream(temp))
    await this._log(task, 'ok', `下载完成：${formatBytes(bytes)}${contentLength ? '' : '（服务器未提供总长度）'}`)
    let flavor = knownExt ? knownExt.slice(1) : 'unknown'
    if (flavor === 'unknown') {
      const tail = await readTail(temp, 256 * 1024)
      flavor = detectZipFlavorFromTail(tail)
    }
    if (!['apk', 'ipa'].includes(flavor)) {
      await fs.rm(temp, { force: true }).catch(() => {})
      throw new Error('下载内容无法识别为 APK 或 IPA 游戏包。请确认 URL 指向的是游戏安装包。')
    }
    const finalPath = path.join(this.uploadsDir, `${task.id}.${flavor}`)
    await fs.rename(temp, finalPath).catch(async () => { await fs.copyFile(temp, finalPath); await fs.rm(temp, { force: true }) })
    const base = name.replace(/\.(download|bin|zip|pkg)$/i, '')
    task.sourceName = `${safeFileName(base, 'game-package')}${base.toLowerCase().endsWith(`.${flavor}`) ? '' : `.${flavor}`}`
    task.sourcePath = finalPath
    task.packageKind = flavor
    task.sourceSize = bytes
    task.gameName = titleFromFileName(task.sourceName)
    await this._stage(task, STAGE_IMPORT, 12, '下载完成，游戏包已就绪')
  }

  async runReaCommand(task, { scriptPath, args, stdoutPath, label, onTick, displayOverride }) {
    this.ensureNotCancelled(task)
    const display = displayOverride ?? `rea ${args.map(part => /[\s"'\\]/.test(part) ? JSON.stringify(part) : part).join(' ')}`
    await this._log(task, 'cmd', `$ ${display}`)
    const startedAt = Date.now()
    const child = spawn(this.engine.nodeExecutable, [scriptPath, ...args], {
      env: this.engine.nodeEnv(), stdio: ['ignore', 'pipe', 'pipe'],
    })
    this.children.set(task.id, child)
    task.activeProcess = { label, pid: child.pid ?? null, display, startedAt: nowIso() }
    await this._log(task, 'info', `${label} 进程已启动 · PID ${child.pid ?? '未知'}`)
    await this.store.save(task)

    let stderr = ''
    let stdoutBytes = 0
    const outStream = createWriteStream(stdoutPath)
    const outDone = new Promise((resolve, reject) => {
      outStream.on('finish', resolve)
      outStream.on('error', reject)
    })
    outDone.catch(() => {})
    let closed = false
    const killOnAbort = () => {
      try { child.kill('SIGTERM') } catch { /* already gone */ }
      setTimeout(() => { try { if (child.exitCode === null) child.kill('SIGKILL') } catch { /* gone */ } }, 1600).unref?.()
    }
    const signal = this.controllers.get(task.id)?.signal
    if (signal?.aborted) killOnAbort()
    signal?.addEventListener('abort', killOnAbort, { once: true })
    child.stdout.on('data', chunk => { stdoutBytes += chunk.length })
    child.stdout.pipe(outStream)
    child.stderr.on('data', chunk => { if (stderr.length < 16000) stderr += chunk.toString() })

    let timer = null
    let polling = false
    if (onTick) {
      const tick = async () => {
        if (closed || polling) return
        polling = true
        try { await onTick() } catch { /* progress polling must not break the process */ } finally { polling = false }
      }
      timer = setInterval(() => { void tick() }, 650)
      void tick()
    }

    const exit = await new Promise((resolve, reject) => {
      child.on('error', reject)
      child.on('close', (code, closeSignal) => resolve({ code, signal: closeSignal }))
    }).catch(async (error) => {
      outStream.destroy()
      await outDone.catch(() => {})
      closed = true
      if (timer) clearInterval(timer)
      signal?.removeEventListener('abort', killOnAbort)
      throw error
    })
    closed = true
    if (timer) clearInterval(timer)
    signal?.removeEventListener('abort', killOnAbort)
    await outDone.catch(() => {})
    this.children.delete(task.id)
    task.lastProcess = { label, display, startedAt: new Date(startedAt).toISOString(), durationMs: Date.now() - startedAt, exitCode: exit.code, signal: exit.signal }
    task.activeProcess = null
    if (task.cancelRequested) throw new TaskCancelledError()

    if (exit.code !== 0) {
      const output = await fs.readFile(stdoutPath, 'utf8').catch(() => '')
      throw new Error(parseReaError(output, stderr, exit.code))
    }
    if (stderr.trim()) {
      const lines = stderr.trim().split(/\r?\n/).filter(Boolean).slice(-30).join('\n')
      await this._log(task, 'warn', `stderr · ${lines}`.slice(0, 4000))
    }
    await this._log(task, 'info', `${label} 完成 · ${((Date.now() - startedAt) / 1000).toFixed(1)} 秒 · stdout ${formatBytes(stdoutBytes)}`)
  }

  verifyExtractionBatch(doc, files, nodes, label) {
    const result = doc?.normalized_result
    if (!result || !Array.isArray(result.artifacts)) throw new Error(`${label} 未返回可用的拆包回执。`)
    if (result.coverage?.status !== 'complete') {
      throw new Error(`${label} 的覆盖状态不完整（${result.coverage?.status ?? '未知'}）。`)
    }
    if (result.containment_verified !== true) throw new Error(`${label} 未通过输出目录隔离校验。`)
    if (result.artifacts.length !== files.length) {
      throw new Error(`${label} 回执文件数 ${result.artifacts.length} 与预期 ${files.length} 不一致。`)
    }
    const byPath = new Map(result.artifacts.map(item => [item.relative_path, item]))
    for (const file of files) {
      const artifact = byPath.get(file.logical_path)
      if (!artifact) throw new Error(`${label} 缺少条目：${file.logical_path}`)
      const node = nodes.get(file.artifact_id)
      if (node?.sha256 && artifact.sha256 !== node.sha256) {
        throw new Error(`${label} 的 ${file.logical_path} 摘要与清单不一致。`)
      }
    }
    return result
  }

  /**
   * REA's direct extractor refuses a destination that cannot hold two names
   * differing only by case (e.g. res/UO.xml and res/uo.xml on macOS/Windows).
   * Detect that situation first, so no partial output is mistaken for success:
   * unaffected files keep their original paths, while colliding files are
   * extracted with REA in colour-coded case-safe batches and mapped explicitly.
   */
  async runExtractWithProgress(task, { scriptPath, evidenceDir, extractPath, unpackedDir, files, inventory, expectedBytes }) {
    const total = files.length
    const nodes = new Map((inventory?.nodes ?? []).map(node => [node.artifact_id, node]))
    const plan = planCaseCollisionSafeExtraction(files)

    if (plan.collisionFiles.length === 0) {
      const onTick = async () => {
        try {
          const latest = await measureTree(unpackedDir)
          const countRatio = total > 0 ? latest.files / total : 0
          const byteRatio = expectedBytes > 0 ? latest.bytes / expectedBytes : 0
          const ratio = Math.max(countRatio, byteRatio)
          task.progress = Math.max(task.progress, 29 + Math.max(0, Math.min(1, ratio)) * 43)
          task.stageDetail = `已写入 ${latest.files} / ${total || '?'} 个条目 · ${formatBytes(latest.bytes)}${expectedBytes ? ` / ${formatBytes(expectedBytes)}` : ''}`
          task.stats.extractedFiles = latest.files
          task.stats.extractedBytes = latest.bytes
          await this.store.save(task)
        } catch { /* keep extraction authoritative */ }
      }
      await this.runReaCommand(task, {
        scriptPath, label: 'REA 完整拆包', stdoutPath: extractPath,
        args: ['extract-artifact', task.sourcePath, '--output-root', unpackedDir, '--detail', 'complete', '--json'],
        onTick,
      })
      const doc = await readJson(extractPath)
      const result = this.verifyExtractionBatch(doc, files, nodes, 'REA 拆包')
      const final = await measureTree(unpackedDir)
      task.progress = 74
      task.stageDetail = `已写入 ${final.files} / ${total || '?'} 个条目 · ${formatBytes(final.bytes)}`
      task.stats.extractedFiles = final.files
      task.stats.extractedBytes = final.bytes
      await this.store.save(task)
      return {
        mode: 'direct', coverage: 'complete', containmentVerified: true, artifactsWritten: total,
        evidenceId: doc.evidence_id ?? null, evidenceIds: doc.evidence_id ? [doc.evidence_id] : [],
        batches: [{ kind: 'main', index: 1, file: 'REA证据/extract.json', evidenceId: doc.evidence_id ?? null, files: total, bytes: final.bytes, coverage: result.coverage.status, containmentVerified: result.containment_verified }],
        warnings: [], collision: null, savedPathByOccurrence: new Map(),
      }
    }

    for (const warning of plan.warnings) {
      if (!task.warnings.includes(warning)) task.warnings.push(warning)
      await this._log(task, 'warn', warning)
    }
    await this._log(
      task, 'info',
      `检测到 ${plan.collisionFiles.length} 个大小写冲突文件，启用冲突安全拆包：${plan.mainFiles.length} 个文件保持原路径，${plan.collisionFiles.length} 个文件安全归入 ${COLLISION_ROOT}/batch-1..${plan.batches.length}。`,
    )

    const partsDir = path.join(evidenceDir, 'extract-parts')
    const workDir = path.join(task.outputPath, '.rea-extract-tmp')
    await ensureDir(partsDir)
    await ensureDir(workDir)
    const baseArgs = outputRoot => ['extract-artifact', task.sourcePath, '--output-root', outputRoot, '--detail', 'complete', '--json']
    const maxArgsChars = process.platform === 'win32' ? 20000 : 110000
    const baseChars = baseArgs(path.join(workDir, 'main-00')).join(' ').length + 200

    const chunks = []
    let current = []
    let currentChars = 0
    for (const file of plan.mainFiles) {
      const added = file.occurrence_id.length + 16
      if (current.length && (current.length >= 1000 || baseChars + currentChars + added > maxArgsChars)) {
        chunks.push(current)
        current = []
        currentChars = 0
      }
      current.push(file)
      currentChars += added
    }
    if (current.length) chunks.push(current)

    const receipts = []
    const evidenceIds = []
    let completedFiles = 0
    let completedBytes = 0

    const progressFrom = async (root, doneBefore, chunkLength, label) => {
      try {
        const observed = await measureTree(root)
        const done = doneBefore + Math.min(chunkLength, observed.files)
        task.progress = Math.max(task.progress, 29 + 45 * Math.min(1, done / Math.max(1, total)))
        task.stageDetail = `${label}：已写入 ${done} / ${total} 个条目`
        task.stats.extractedFiles = done
        task.stats.extractedBytes = completedBytes + observed.bytes
        await this.store.save(task)
      } catch { /* progress is advisory; the batch receipt remains authoritative */ }
    }

    try {
      for (let index = 0; index < chunks.length; index++) {
        this.ensureNotCancelled(task)
        const chunk = chunks[index]
        const padded = String(index + 1).padStart(2, '0')
        const outputRoot = path.join(workDir, `main-${padded}`)
        const partPath = path.join(partsDir, `main-${padded}.json`)
        const label = `REA 安全拆包 · 主批次 ${index + 1}/${chunks.length}`
        const args = [...baseArgs(outputRoot)]
        for (const file of chunk) args.push('--occurrence-id', file.occurrence_id)
        const display = `rea extract-artifact ${JSON.stringify(task.sourcePath)} --output-root ${JSON.stringify(outputRoot)} --detail complete --json --occurrence-id <${chunk.length} selected from REA inventory>`
        await this.runReaCommand(task, {
          scriptPath, label, args, stdoutPath: partPath, displayOverride: display,
          onTick: () => progressFrom(outputRoot, completedFiles, chunk.length, label),
        })
        const doc = await readJson(partPath)
        const result = this.verifyExtractionBatch(doc, chunk, nodes, label)
        for (const artifact of result.artifacts) {
          const source = path.join(outputRoot, ...artifact.relative_path.split('/'))
          const target = path.join(unpackedDir, ...artifact.relative_path.split('/'))
          await ensureDir(path.dirname(target))
          await fs.rename(source, target)
        }
        const batchBytes = result.artifacts.reduce((sum, artifact) => sum + (Number(artifact.bytes_written) || 0), 0)
        completedFiles += chunk.length
        completedBytes += batchBytes
        evidenceIds.push(doc.evidence_id ?? null)
        receipts.push({
          kind: 'main', index: index + 1, file: `REA证据/extract-parts/main-${padded}.json`,
          evidenceId: doc.evidence_id ?? null, files: chunk.length, bytes: batchBytes,
          coverage: result.coverage.status, containmentVerified: result.containment_verified,
        })
        task.progress = 29 + 45 * (completedFiles / Math.max(1, total))
        task.stageDetail = `${label} 完成：${completedFiles} / ${total} 个条目`
        task.stats.extractedFiles = completedFiles
        task.stats.extractedBytes = completedBytes
        await this.store.save(task)
        await this._log(task, 'ok', `主批次 ${index + 1}/${chunks.length} 完成：${chunk.length} 个文件保持原路径。`)
        await fs.rm(outputRoot, { recursive: true, force: true }).catch(() => {})
      }

      await ensureDir(path.join(unpackedDir, COLLISION_ROOT))
      for (let index = 0; index < plan.batches.length; index++) {
        this.ensureNotCancelled(task)
        const chunk = plan.batches[index]
        const padded = String(index + 1).padStart(2, '0')
        const outputRoot = path.join(unpackedDir, COLLISION_ROOT, `batch-${index + 1}`)
        const partPath = path.join(partsDir, `collision-${padded}.json`)
        const label = `REA 安全拆包 · 冲突批次 ${index + 1}/${plan.batches.length}`
        const args = [...baseArgs(outputRoot)]
        for (const file of chunk) args.push('--occurrence-id', file.occurrence_id)
        const display = `rea extract-artifact ${JSON.stringify(task.sourcePath)} --output-root ${JSON.stringify(outputRoot)} --detail complete --json --occurrence-id <${chunk.length} case-collision files>`
        await this.runReaCommand(task, {
          scriptPath, label, args, stdoutPath: partPath, displayOverride: display,
          onTick: () => progressFrom(outputRoot, completedFiles, chunk.length, label),
        })
        const doc = await readJson(partPath)
        const result = this.verifyExtractionBatch(doc, chunk, nodes, label)
        const batchBytes = result.artifacts.reduce((sum, artifact) => sum + (Number(artifact.bytes_written) || 0), 0)
        completedFiles += chunk.length
        completedBytes += batchBytes
        evidenceIds.push(doc.evidence_id ?? null)
        receipts.push({
          kind: 'collision', index: index + 1, file: `REA证据/extract-parts/collision-${padded}.json`,
          evidenceId: doc.evidence_id ?? null, files: chunk.length, bytes: batchBytes,
          savedRoot: `unpacked/${COLLISION_ROOT}/batch-${index + 1}`,
          coverage: result.coverage.status, containmentVerified: result.containment_verified,
        })
        task.progress = 29 + 45 * (completedFiles / Math.max(1, total))
        task.stageDetail = `${label} 完成：${completedFiles} / ${total} 个条目`
        task.stats.extractedFiles = completedFiles
        task.stats.extractedBytes = completedBytes
        await this.store.save(task)
        await this._log(task, 'ok', `冲突批次 ${index + 1}/${plan.batches.length} 完成：${chunk.length} 个文件已写入 ${COLLISION_ROOT}/batch-${index + 1}。`)
      }
    } finally {
      await fs.rm(workDir, { recursive: true, force: true }).catch(() => {})
    }

    const final = await measureTree(unpackedDir)
    if (final.files !== total) throw new Error(`碰撞安全拆包结果有 ${final.files} 个文件，清单预期 ${total} 个。`)
    const generatedAt = nowIso()
    const mapFile = path.join(evidenceDir, 'case-collision-map.json')
    await writeJsonAtomic(mapFile, {
      schema: 'games-rea.case-collision-map.v1',
      generatedAt,
      reason: 'Some archive names collide on case-insensitive filesystems. They are stored under unpacked/__case_collisions__/batch-N/ to keep every byte.',
      root: 'unpacked',
      mapping: plan.mapping,
    })
    const summaryFile = path.join(evidenceDir, 'extract-summary.json')
    await writeJsonAtomic(summaryFile, {
      schema: 'games-rea.extract-summary.v1',
      generatedAt,
      mode: 'collision-safe',
      coverage: { status: 'complete', extractedFiles: final.files, expectedFiles: total },
      containmentVerified: true,
      collisionCount: plan.collisionFiles.length,
      collisionBatchCount: plan.batches.length,
      mappingFile: 'REA证据/case-collision-map.json',
      batches: receipts,
      warnings: plan.warnings,
      limitation: 'A collision-safe extraction splits selection across several REA extract-artifact calls so the destination never receives two case-colliding paths in one tree. Every byte is verified against the REA inventory; colliding files live under __case_collisions__/batch-N rather than their original paths.',
    })
    const summaryPath = 'REA证据/extract-summary.json'
    task.progress = 74
    task.stageDetail = `冲突安全拆包完成：${final.files} / ${total} 个条目 · ${formatBytes(final.bytes)}`
    task.stats.extractedFiles = final.files
    task.stats.extractedBytes = final.bytes
    await this.store.save(task)
    return {
      mode: 'collision-safe', coverage: 'complete', containmentVerified: true, artifactsWritten: total,
      evidenceId: null, evidenceIds: evidenceIds.filter(Boolean), batches: receipts, warnings: plan.warnings,
      collision: {
        collisionCount: plan.collisionFiles.length, collisionBatchCount: plan.batches.length,
        mappingFile: 'REA证据/case-collision-map.json', summaryFile: summaryPath,
      },
      savedPathByOccurrence: plan.savedPathByOccurrence,
    }
  }

  buildReport(task, { gameType, gameTypes = [gameType], analysis, actualStats, fileOccurrences, inspectDoc, extraction, docResults }) {
    return {
      schema: 'games-rea.report.v1',
      generatedAt: nowIso(),
      plugin: { id: 'games-rea', name: '游戏REA', version: this.pluginVersion },
      task: {
        id: task.id, createdAt: task.createdAt, startedAt: task.startedAt, endedAt: task.endedAt, durationMs: task.durationMs,
        source: { kind: task.sourceKind, name: task.sourceName, sha256: task.sha256, bytes: task.sourceSize ?? null },
        gameName: task.gameName, gameType: { id: gameType.id, label: gameType.label },
        gameTypes: gameTypes.map(profile => ({ id: profile.id, label: profile.label })),
        selectedDocuments: task.docs,
      },
      rea: {
        engine: 'rea-agents (https://github.com/morluto/rea)', version: task.reaVersion,
        commands: [
          `rea inspect-artifact <package> --detail complete --json`,
          extraction.mode === 'direct'
            ? `rea extract-artifact <package> --output-root <result>/unpacked --detail complete --json`
            : `rea extract-artifact <package> --detail complete --json --occurrence-id <selected> (${extraction.batches.length} batches, collision-safe)`,
          ...(task.analysis?.platform === 'iOS' ? ['rea inspect-plist <unpacked>/Payload/*.app/Info.plist --json'] : []),
        ],
        evidence: {
          inspect: { evidenceId: task.inspectEvidenceId ?? null, entries: fileOccurrences.length, declaredBytes: task.stats.declaredBytes ?? 0 },
          extract: {
            mode: extraction.mode,
            evidenceId: extraction.evidenceId ?? null,
            evidenceIds: extraction.evidenceIds,
            coverage: extraction.coverage,
            containmentVerified: extraction.containmentVerified,
            artifactsWritten: extraction.artifactsWritten,
            batches: extraction.batches,
            collision: extraction.collision,
          },
        },
      },
      package: {
        platform: analysis.platform, bundleId: analysis.packageName, version: analysis.version, build: analysis.build,
        engineSignals: analysis.engineSignals, fileStats: { ...analysis.fileStats, extractedFiles: actualStats.files, extractedBytes: actualStats.bytes },
        topFiles: analysis.topFiles, extensions: analysis.extensions, metadata: analysis.metadata,
      },
      analysis: {
        featureHits: featuresSummary(analysis.features), features: analysis.features,
        evidenceCoverage: analysis.evidenceCoverage, limits: analysis.limits,
      },
      documents: docResults.map(doc => ({ ...doc, path: doc.filename })),
      output: {
        folder: task.outputPath, unpackedDir: task.unpackedDir, reportPath: task.result.reportPath,
        readmePath: task.result.readmePath, logPath: task.result.logPath,
        files: { extracted: actualStats.files, extractedBytes: actualStats.bytes, docs: docResults.length },
      },
      warnings: task.warnings ?? [],
      status: task.status,
    }
  }

  buildReadme(task, { gameType, analysis, actualStats, docResults }) {
    const lines = [
      `# 《${task.gameName}》 · 游戏REA 成果`,
      '',
      `> 由 游戏REA v${this.pluginVersion} 使用开源 REA 内核 v${task.reaVersion} 生成 · ${new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}`,
      '',
      '## 交付物',
      '',
      '| 路径 | 内容 |',
      '| --- | --- |',
      `| \`unpacked/\` | REA 安全拆包结果：${actualStats.files} 个常规文件，${formatBytes(actualStats.bytes)} |`,
      ...docResults.map(doc => `| \`${doc.filename}\` | ${doc.title}（Skill \`${doc.skill}\`，${doc.chars.toLocaleString('en-US')} 字） |`),
      '| `REA报告.json` | 机器可读的任务、证据、线索、文档和文件统计 |',
      '| `REA证据/` | REA 的 inspect、extract（以及 iOS 的 plist）证据 JSON |',
      '| `REA任务日志.log` | 真实执行日志（REA 命令、PID、阶段与错误） |',
      '',
      '## 结果速览',
      '',
      `- 游戏：${task.gameName}（${gameType.label}）`,
      `- 平台：${analysis.platform}${analysis.packageName ? ` · 包标识 ${analysis.packageName}` : ''}${analysis.version ? ` · v${analysis.version}` : ''}`,
      `- 引擎指纹：${analysis.engineSignals?.length ? analysis.engineSignals.map(item => item.name).join('、') : '未识别'}`,
      `- 原始游戏包 SHA-256：\`${task.sha256}\``,
      `- 仅生成所选说明文件：${docResults.map(doc => doc.title).join('、') || '无'}`,
      '',
      ...(task.extraction?.mode === 'collision-safe' ? [
        '## 大小写冲突处理',
        '',
        `检测到 ${task.extraction?.collision?.collisionCount ?? '若干'} 个仅在大小写规则下相等的归档路径。为了在大小写不敏感的文件系统上保留全部字节，`
          + `其中冲突文件保存在 \`unpacked/__case_collisions__/batch-N/\` 下，其余文件保持原路径。`,
        '',
        '- 原路径与保存路径的完整对应：`REA证据/case-collision-map.json`',
        '- 分批提取的 REA Evidence：`REA证据/extract-parts/`',
        '- 冲突安全拆包汇总：`REA证据/extract-summary.json`',
        '',
      ] : []),
      '## 如何阅读',
      '',
      '说明文件采用“**类型基线 + 包内证据**”双层写法。“类型基线”是所选游戏类型的完整玩法/人群/福利/爽点版图；“已命中”表示包内可读文本或路径出现相关关键词，不代表该功能已被运行验证。数值、概率、活动时间与官方命名请以游戏内为准。',
      '',
      '## 边界',
      '',
      '- 拆包使用 REA 的 `inspect-artifact` / `extract-artifact`，保留 APK/IPA 容器内的常规文件原字节。',
      '- 不运行游戏、不绕过加密、不破解受保护资源、不保证推测性结论。',
      '- 本目录的说明文件由四个具名 Skill 生成：`games-rea-gameplay`、`games-rea-audience`、`games-rea-benefits`、`games-rea-thrills`。',
      '',
    ]
    return lines.join('\n')
  }
}

function safeUrlForLog(value) {
  try {
    const url = new URL(value)
    return `${url.protocol}//${url.host}${url.pathname}`
  } catch { return '[invalid url]' }
}

async function readTail(file, length) {
  const handle = await fs.open(file, 'r')
  try {
    const stat = await handle.stat()
    const start = Math.max(0, stat.size - length)
    const buffer = Buffer.alloc(Math.min(length, stat.size - start))
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, start)
    return buffer.subarray(0, bytesRead)
  } finally { await handle.close().catch(() => {}) }
}
