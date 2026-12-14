/**
 * Plan a collision-safe extraction for archives whose entry names differ only
 * by case. A filesystem that cannot store both spellings cannot receive all
 * entries in one direct REA extract. We keep every byte reachable by grouping
 * the colliding occurrences into case-safe output folders and recording an
 * explicit original-path → saved-path map. Unaffected files keep their paths.
 */

export const COLLISION_ROOT = '__case_collisions__'

function fold(value) {
  return value.normalize('NFC').toLowerCase()
}

/**
 * Whether two logical file paths cannot both live at their original locations
 * on a case-insensitive, Unicode-normalizing filesystem.
 */
export function pathsCaseConflict(leftPath, rightPath) {
  const left = leftPath.normalize('NFC').split('/')
  const right = rightPath.normalize('NFC').split('/')
  const shared = Math.min(left.length, right.length)
  for (let index = 0; index < shared; index++) {
    const leftFold = fold(left[index])
    const rightFold = fold(right[index])
    if (leftFold !== rightFold) return false
    const leftLeaf = index === left.length - 1
    const rightLeaf = index === right.length - 1
    if (leftLeaf && rightLeaf) return true
    if (leftLeaf !== rightLeaf) return true
    if (left[index] !== right[index]) return true
  }
  return false
}

function collisionReason(file, fullGroups, collidingPrefixFoldKeys) {
  const parts = file.logical_path.split('/')
  if ((fullGroups.get(fold(file.logical_path))?.length ?? 0) > 1) return 'same-path-ignoring-case'
  for (let index = 1; index <= parts.length; index++) {
    if (collidingPrefixFoldKeys.has(fold(parts.slice(0, index).join('/')))) return 'prefix-ignoring-case'
  }
  return null
}

/**
 * @param {Array<{ occurrence_id: string, logical_path: string, declared_size?: number }>} files
 * @returns {{
 *   collisionFiles: Array<object>,
 *   mainFiles: Array<object>,
 *   batches: Array<Array<object>>,
 *   savedPathByOccurrence: Map<string, string>,
 *   mapping: Array<object>,
 *   warnings: string[],
 * }}
 */
export function planCaseCollisionSafeExtraction(files) {
  const fullGroups = new Map()
  const prefixSpellings = new Map()
  for (const file of files) {
    const parts = String(file.logical_path).split('/')
    const fullKey = fold(file.logical_path)
    if (!fullGroups.has(fullKey)) fullGroups.set(fullKey, [])
    fullGroups.get(fullKey).push(file)
    for (let index = 1; index <= parts.length; index++) {
      const prefix = parts.slice(0, index).join('/')
      const key = fold(prefix)
      if (!prefixSpellings.has(key)) prefixSpellings.set(key, new Set())
      prefixSpellings.get(key).add(prefix)
    }
  }
  const collidingPrefixFoldKeys = new Set(
    [...prefixSpellings].filter(([, spellings]) => spellings.size > 1).map(([key]) => key),
  )

  const collisionFiles = []
  const mainFiles = []
  const reasonByOccurrence = new Map()
  for (const file of files) {
    const reason = collisionReason(file, fullGroups, collidingPrefixFoldKeys)
    if (reason) {
      collisionFiles.push(file)
      reasonByOccurrence.set(file.occurrence_id, reason)
    } else {
      mainFiles.push(file)
    }
  }

  const batches = []
  const batchIndexByOccurrence = new Map()
  for (const file of collisionFiles) {
    let batchIndex = batches.findIndex(batch => batch.every(other => !pathsCaseConflict(file.logical_path, other.logical_path)))
    if (batchIndex < 0) {
      batchIndex = batches.length
      batches.push([])
    }
    batches[batchIndex].push(file)
    batchIndexByOccurrence.set(file.occurrence_id, batchIndex)
  }

  const savedPathByOccurrence = new Map()
  const mapping = []
  for (const file of collisionFiles) {
    const batchIndex = batchIndexByOccurrence.get(file.occurrence_id)
    const savedPath = `${COLLISION_ROOT}/batch-${batchIndex + 1}/${file.logical_path}`
    savedPathByOccurrence.set(file.occurrence_id, savedPath)
    mapping.push({
      occurrenceId: file.occurrence_id,
      originalPath: file.logical_path,
      savedPath,
      sha256: file.sha256 ?? null,
      bytes: Number(file.declared_size) || 0,
      batch: batchIndex + 1,
      reason: reasonByOccurrence.get(file.occurrence_id),
    })
  }
  mapping.sort((left, right) => left.originalPath.localeCompare(right.originalPath, 'en'))

  const warnings = []
  if (collisionFiles.length > 0) {
    warnings.push(
      `检测到 ${collisionFiles.length} 个文件名在当前文件系统的大小写规则下会冲突。`
      + `为避免拆包失败，它们已安全保存在 unpacked/${COLLISION_ROOT}/batch-N/ 下；`
      + '原路径与保存路径的完整对应见 REA证据/case-collision-map.json，其余文件保持原路径。',
    )
  }

  return { collisionFiles, mainFiles, batches, savedPathByOccurrence, mapping, warnings }
}
