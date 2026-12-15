import fs from 'node:fs/promises'
import path from 'node:path'
import { ensureDir, readJson, writeJsonAtomic } from './util.js'

/**
 * Durable task records. The task objects held in memory are the live working
 * copies; every save publishes an immutable JSON snapshot to disk atomically.
 */
export class TaskStore {
  constructor(dataRoot) {
    this.dataRoot = dataRoot
    this.dir = path.join(dataRoot, 'tasks')
    this.logDir = path.join(dataRoot, 'logs')
    this.tasks = new Map()
    this.writeChain = Promise.resolve()
  }

  async init() {
    await ensureDir(this.dir)
    await ensureDir(this.logDir)
    let entries = []
    try { entries = await fs.readdir(this.dir) } catch (error) {
      if (error?.code !== 'ENOENT') throw error
    }
    for (const name of entries) {
      if (!name.endsWith('.json')) continue
      try {
        const task = await readJson(path.join(this.dir, name))
        if (task?.id) this.tasks.set(task.id, task)
      } catch (error) {
        console.warn(`[games-rea] ignore unreadable task record ${name}:`, error?.message ?? error)
      }
    }
  }

  get(id) { return this.tasks.get(id) }

  all() { return [...this.tasks.values()] }

  create(task) {
    this.tasks.set(task.id, task)
    return this.save(task)
  }

  save(task) {
    task.updatedAt = new Date().toISOString()
    const snapshot = JSON.parse(JSON.stringify(task))
    const target = path.join(this.dir, `${task.id}.json`)
    const write = async () => { await writeJsonAtomic(target, snapshot) }
    this.writeChain = this.writeChain.catch(() => {}).then(write)
    return this.writeChain
  }

  /**
   * Delete only the persisted task record and its log. Result folders and
   * uploads are user data and deliberately remain on disk.
   */
  async delete(id) {
    const task = this.tasks.get(id)
    if (!task) return false
    const recordFile = path.join(this.dir, `${task.id}.json`)
    const remove = async () => {
      await fs.rm(recordFile, { force: true })
      await fs.rm(this.logPath(task.id), { force: true })
    }
    // Keep the write chain ordered: a queued snapshot must land before this
    // deletion, otherwise a late save could resurrect the history record.
    this.writeChain = this.writeChain.catch(() => {}).then(remove)
    await this.writeChain
    this.tasks.delete(id)
    return true
  }

  summary(task) {
    const gameTypeIds = Array.isArray(task.gameTypeIds) && task.gameTypeIds.length
      ? task.gameTypeIds
      : task.gameType ? [task.gameType] : []
    const gameTypeLabels = Array.isArray(task.gameTypeLabels) && task.gameTypeLabels.length
      ? task.gameTypeLabels
      : task.gameTypeLabel ? [task.gameTypeLabel] : []
    return {
      id: task.id,
      createdAt: task.createdAt,
      startedAt: task.startedAt ?? null,
      endedAt: task.endedAt ?? null,
      status: task.status,
      progress: task.progress ?? 0,
      stage: task.stage ?? '',
      stageLabel: task.stageLabel ?? '',
      phase: task.phase ?? 0,
      gameName: task.gameName || task.sourceName || '未命名游戏',
      sourceName: task.sourceName ?? '',
      sourceKind: task.sourceKind ?? '',
      packageKind: task.packageKind ?? 'unknown',
      gameType: task.gameType ?? '',
      gameTypeLabel: task.gameTypeLabel ?? '',
      gameTypeIds,
      gameTypeLabels,
      docs: task.docs ?? [],
      saveDir: task.saveDir ?? '',
      outputPath: task.outputPath ?? null,
      reaVersion: task.reaVersion ?? null,
      durationMs: task.durationMs ?? null,
      hasError: Boolean(task.error),
      errorMessage: task.error?.message ?? null,
      fileCount: task.stats?.extractedFiles ?? task.stats?.files ?? null,
      docCount: task.stats?.docs ?? null,
    }
  }

  summaries() {
    return this.all().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).map(task => this.summary(task))
  }

  active() {
    return this.all().find(task => task.status === 'queued' || task.status === 'running') ?? null
  }

  logPath(id) { return path.join(this.logDir, `${id}.log`) }

  async appendLogLine(id, level, text) {
    const line = `[${new Date().toISOString()}] [${level}] ${String(text).replace(/\r?\n/g, '\n  ')}\n`
    await fs.appendFile(this.logPath(id), line, 'utf8').catch(() => {})
  }
}
