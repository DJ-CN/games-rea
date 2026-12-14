import fs from 'node:fs/promises'
import path from 'node:path'
import { formatBytes, titleFromFileName } from './util.js'

const FEATURE_DEFINITIONS = {
  modes: [
    { id: 'story', label: '主线 / 剧情', tokens: ['主线', '剧情', 'story', 'campaign', 'chapter', 'chapters', 'questline'] },
    { id: 'boss', label: 'Boss 挑战', tokens: ['boss', '首领', '魔王', 'raid boss', 'boss fight'] },
    { id: 'pvp', label: 'PVP / 竞技', tokens: ['pvp', 'arena', 'ranked', '排位', '竞技场', '天梯', 'duel', '1v1'] },
    { id: 'coop', label: '合作 / 多人', tokens: ['co-op', 'coop', 'co-operative', '合作', '联机', 'multiplayer', '组队', 'team battle', 'guild battle'] },
    { id: 'roguelike', label: '随机挑战 / Roguelike', tokens: ['roguelike', 'rogue-like', 'roguelite', '随机地图', '随机关卡', 'random map', 'run-based'] },
    { id: 'endless', label: '无尽 / 高分', tokens: ['endless', 'infinite', '无尽', 'survival mode', 'high score', '最高分'] },
    { id: 'events', label: '限时活动 / 赛季', tokens: ['event', 'seasonal', '活动', 'season', '赛季', 'festival'] },
    { id: 'build', label: '建造 / 制作', tokens: ['sandbox', '沙盒', 'building', '建造', 'crafting', '制作', 'blueprint', '蓝图'] },
    { id: 'exploration', label: '探索 / 世界', tokens: ['exploration', '探索', 'open world', '开放世界', 'world map'] },
    { id: 'puzzle', label: '解谜 / 谜题', tokens: ['puzzle', 'riddle', '解谜', '谜题', 'brain teaser'] },
    { id: 'stages', label: '关卡 / 副本', tokens: ['stage', 'dungeon', '副本', '关卡', 'mission', '波次', 'wave'] },
    { id: 'collection', label: '收集 / 图鉴', tokens: ['collection', 'collectibles', '图鉴', '收集', 'bestiary', 'album'] },
  ],
  systems: [
    { id: 'progression', label: '角色 / 等级成长', tokens: ['level up', 'upgrade', '升级', '突破', '等级', 'ascension', '天赋', 'talent', 'skill upgrade'] },
    { id: 'equipment', label: '装备 / 武器', tokens: ['equipment', 'weapon', 'armor', '装备', '武器', 'gear', 'artifact', '遗物', '套装'] },
    { id: 'gacha', label: '抽取 / 召唤', tokens: ['gacha', 'summon', 'pull', 'wish', '抽卡', '抽取', '招募', '十连', 'pity', '保底'] },
    { id: 'energy', label: '体力 / 次数', tokens: ['stamina', 'energy', '体力', '活力', 'ticket', '门票', 'attempts'] },
    { id: 'pass', label: '通行证 / 赛季', tokens: ['battle pass', 'battlepass', 'season pass', '通行证', '战令'] },
    { id: 'shop', label: '商城 / 内购', tokens: ['shop', 'store', 'bundle', '商城', '商店', '礼包', 'purchase', 'iap', 'in-app'] },
    { id: 'social', label: '公会 / 好友', tokens: ['guild', 'clan', 'friend', 'party', '公会', '好友', '战队', '联盟', '聊天', 'chat'] },
    { id: 'ranking', label: '排行 / 段位', tokens: ['leaderboard', 'ranking', 'ranked', '排行榜', '排名', '天梯', '段位'] },
    { id: 'daily', label: '日常 / 签到', tokens: ['daily', 'sign in', 'sign-in', 'check in', '每日', '签到', '日常', 'weekly'] },
    { id: 'achievements', label: '成就 / 勋章', tokens: ['achievement', 'trophy', '成就', '勋章'] },
    { id: 'trade', label: '交易 / 市场', tokens: ['trade', 'market', 'auction', '交易', '拍卖', 'marketplace'] },
    { id: 'offline', label: '离线 / 放置', tokens: ['offline', 'idle', 'afk', '离线', '放置', '挂机'] },
  ],
  welfare: [
    { id: 'starter', label: '新手 / 启程支持', tokens: ['newbie', 'beginner', 'starter', 'welcome gift', '新手', '启程', '新手礼包', 'first login', '七天'] },
    { id: 'daily', label: '签到 / 登录奖励', tokens: ['sign-in', 'sign in', 'check-in', 'daily', '每日签到', '签到', '登录奖励', 'login reward', '连续登录'] },
    { id: 'events', label: '限时活动 / 版本更新 / 赛季', tokens: ['event', 'festival', 'season', '活动', '节日', '赛季', '限时'] },
    { id: 'quest', label: '任务 / 成就奖励', tokens: ['quest', 'mission', 'achievement', 'task', '任务', '成就', '章节奖励', 'milestone'] },
    { id: 'pass', label: '通行证 / 订阅', tokens: ['battle pass', 'season pass', '通行证', '战令'] },
    { id: 'gacha', label: '随机抽取 / 保底', tokens: ['pity', 'guarantee', '保底', '十连', '免费抽', 'free pull', 'summon ticket', '抽卡券', 'gacha ticket'] },
    { id: 'mail', label: '邮件 / 补偿', tokens: ['mailbox', 'compensation', 'maintenance', '邮件', '补偿', '维护'] },
    { id: 'invite', label: '邀请 / 回归', tokens: ['invite', 'referral', 'friend gift', '邀请', '好友', '助力', '召回', '回归'] },
    { id: 'subscription', label: '月卡 / 订阅', tokens: ['monthly card', 'subscription', 'vip', '月卡', '订阅', '尊享'] },
    { id: 'shop', label: '礼包 / 首充', tokens: ['first purchase', 'starter pack', 'bundle', '礼包', '首充', 'store'] },
    { id: 'ad', label: '广告 / 时间换资源', tokens: ['rewarded ad', 'watch ad', '广告', 'rewarded video'] },
    { id: 'exchange', label: '兑换码 / 礼包码', tokens: ['redeem code', 'gift code', 'cdkey', '兑换码', '礼包码'] },
    { id: 'challenge', label: '挑战 / 排行奖励', tokens: ['leaderboard', 'ranking', 'challenge', '排行榜', '排名', '挑战奖励'] },
    { id: 'content', label: '内容扩展 / 试玩', tokens: ['dlc', 'expansion', 'trial', 'demo', '免费更新', '扩展包', '试玩'] },
  ],
  thrills: [
    { id: 'combo', label: '连击 / 连段', tokens: ['combo', 'combo streak', '连击', '连段', '连招'] },
    { id: 'crit', label: '暴击 / 大数字', tokens: ['critical', 'crit damage', '暴击', '暴伤'] },
    { id: 'hit-feedback', label: '打击反馈 / 震屏', tokens: ['hit stop', 'hitstop', 'hit-stop', 'screen shake', 'camera shake', '震屏', '顿帧', '受击反馈'] },
    { id: 'slowmo', label: '慢动作 / 子弹时间', tokens: ['slow motion', 'slow-mo', 'bullet time', '慢动作', '子弹时间'] },
    { id: 'vfx', label: '技能特效 / 粒子', tokens: ['particle', 'vfx', 'visual effect', '特效', '粒子', '光效', 'bloom', 'shader'] },
    { id: 'ultimate', label: '大招 / 终极技能', tokens: ['ultimate', 'ult skill', '大招', '终极技能', '觉醒技'] },
    { id: 'boss', label: 'Boss 战演出', tokens: ['boss', 'final boss', '首领', 'boss fight'] },
    { id: 'loot', label: '稀有掉落', tokens: ['loot', 'drop rate', 'legendary', 'rare drop', '掉落', '传说', '橙色', '稀有'] },
    { id: 'victory', label: '胜利结算', tokens: ['victory', 'you win', '胜利', '通关', 'clear', 'stage clear', '通关结算'] },
    { id: 'growth', label: '变强 / 数值成长', tokens: ['level up', 'power up', 'upgrade', '战力', '升级', '变强', '觉醒', '突破'] },
    { id: 'collection', label: '角色 / 皮肤收集', tokens: ['collection', 'gallery', '图鉴', '收集', 'skin', '皮肤', 'character unlock'] },
    { id: 'gacha-reveal', label: '抽卡 / 稀有揭示', tokens: ['gacha', 'summon', 'rarity', 'ssr', '抽卡', '召唤', '十连', '出货'] },
    { id: 'world', label: '场景奇观 / 探索', tokens: ['open world', 'scenic', 'panorama', 'explore', '探索', '风景', '奇观', 'world'] },
    { id: 'story', label: '剧情高光 / 演出', tokens: ['cutscene', 'cinematic', 'story', '剧情', '过场', 'cg', 'voice', '配音'] },
    { id: 'music', label: '音乐 / 音效', tokens: ['soundtrack', 'ost', 'music', 'bgm', '音乐', '配乐'] },
    { id: 'competition', label: '竞技高光 / 团战', tokens: ['pvp', 'ranked', 'leaderboard', 'clash', '竞技', '排位', '排行榜', '团战', '冠军'] },
    { id: 'insight', label: '解谜 / 顿悟', tokens: ['puzzle', 'riddle', 'solve', '解谜', '谜题', '顿悟', 'sudoku'] },
    { id: 'mastery', label: '策略 / 布局奏效', tokens: ['strategy', 'tactic', 'tactics', 'formation', '阵型', '阵容', '策略', '布局'] },
    { id: 'creation', label: '建造 / 经营成果', tokens: ['build', 'craft', 'sandbox', '建造', '制作', '创作', '经营'] },
    { id: 'social', label: '合作 / 共同完成', tokens: ['co-op', 'coop', 'cooperative', 'team up', '合作', '组队', '公会', '协力'] },
  ],
}

const TEXT_EXTENSIONS = new Set(['.json', '.xml', '.txt', '.csv', '.md', '.properties', '.ini', '.cfg', '.yaml', '.yml', '.lua', '.js', '.strings', '.plist'])
const CODE_EXTENSIONS = new Set(['.dex', '.smali', '.jar', '.class', '.so', '.dll', '.dylib', '.exe', '.js', '.lua', '.wasm', '.jsbundle', '.bytecode'])
const MEDIA_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tga', '.psd', '.svg', '.mp3', '.ogg', '.wav', '.m4a', '.aac', '.flac', '.mp4', '.webm', '.mov', '.ttf', '.otf', '.woff', '.woff2'])
const DATA_EXTENSIONS = new Set(['.json', '.xml', '.csv', '.yaml', '.yml', '.txt', '.plist', '.db', '.sqlite', '.proto', '.bin', '.dat', '.asset', '.bundle', '.pak'])

function extOf(file) { return path.extname(file).toLowerCase() }

function categoryOf(file) {
  const ext = extOf(file)
  if (CODE_EXTENSIONS.has(ext)) return 'code'
  if (MEDIA_EXTENSIONS.has(ext)) return 'media'
  if (DATA_EXTENSIONS.has(ext)) return 'data'
  if (['.zip', '.apk', '.ipa', '.7z', '.rar', '.gz', '.tar'].includes(ext)) return 'archive'
  return 'other'
}

function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }

function needsWordBoundary(token) { return /^[a-z0-9][a-z0-9 ._+-]*$/i.test(token) }

function tokenRegex(token) {
  const body = escapeRegex(token.toLowerCase()).replace(/\s+/g, '[\\s_-]+')
  return needsWordBoundary(token)
    ? new RegExp(`(?:^|[^a-z0-9_])${body}(?:$|[^a-z0-9_])`, 'i')
    : new RegExp(escapeRegex(token.toLowerCase()), 'i')
}

function buildMatchers(defs) {
  const out = []
  for (const [group, items] of Object.entries(defs)) {
    out.push([group, items.map(item => ({
      ...item,
      regexes: item.tokens.map(token => ({ token, regex: tokenRegex(token) })),
    }))])
  }
  return out
}

const MATCHERS = Object.fromEntries(buildMatchers(FEATURE_DEFINITIONS))

function pathPriority(file) {
  const lower = file.toLowerCase()
  let score = 0
  if (/(^|\/)(assets?|resources?|data|config|content|www|app)\//.test(lower)) score += 4
  if (/(manifest|plist|strings?|locale|language|settings|config|game|quest|mission|shop|gacha|reward|story|level|mode|character|skill|item)/.test(lower)) score += 3
  if ((lower.match(/\//g) || []).length <= 4) score += 1
  return score
}

function readHead(file, maxBytes) {
  return new Promise(async (resolve) => {
    let handle
    try {
      handle = await fs.open(file, 'r')
      const buffer = Buffer.alloc(maxBytes)
      const { bytesRead } = await handle.read(buffer, 0, maxBytes, 0)
      resolve(buffer.subarray(0, bytesRead).toString('utf8'))
    } catch { resolve('') } finally { await handle?.close().catch(() => {}) }
  })
}

function decodeXml(value) {
  return String(value ?? '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)))
}

function parsePossibleJsonText(text) {
  const candidates = [
    /"(?:gameName|game_name|displayName|title)"\s*:\s*"((?:[^"\\]|\\.){2,90})"/i,
  ]
  for (const regex of candidates) {
    const match = regex.exec(text)
    if (!match) continue
    try {
      const value = JSON.parse(`"${match[1]}"`)
      if (
        value
        && value.length <= 90
        && !/^(game|games|untitled|test|demo|internal|main|resources?|default|project|app|application|index|bundle|start|start-scene|loading|scene|config|common|base|engine|root)$/i.test(value.trim())
      ) return value.trim()
    } catch { /* not a JSON string */ }
  }
  return ''
}

function extractNameFromText(text) {
  const xml = /<string[^>]*name=["']app_name["'][^>]*>([^<]{1,100})<\/string>/i.exec(text)
  if (xml) return decodeXml(xml[1]).trim()
  const label = /android:label=["']([^"']{1,100})["']/i.exec(text)
  if (label) return decodeXml(label[1]).trim()
  return parsePossibleJsonText(text)
}

function extractPackageFacts(extractedDir, textByName) {
  let manifestText = textByName.get('androidmanifest.xml') ?? ''
  if (!manifestText) manifestText = textByName.get('androidmanifest.xml') ?? ''
  const manifest = [...textByName.entries()].find(([name]) => name.toLowerCase().endsWith('androidmanifest.xml'))?.[1] ?? ''
  const xml = manifest
  const packageName = /package=["']([^"']+)["']/i.exec(xml)?.[1] ?? null
  const versionName = /android:versionName=["']([^"']+)["']/i.exec(xml)?.[1] ?? null
  const versionCode = /android:versionCode=["']([^"']+)["']/i.exec(xml)?.[1] ?? null
  const minSdk = /android:minSdkVersion=["']([^"']+)["']/i.exec(xml)?.[1] ?? null
  const targetSdk = /android:targetSdkVersion=["']([^"']+)["']/i.exec(xml)?.[1] ?? null
  return { manifest, packageName, versionName, versionCode, minSdk, targetSdk }
}

export function featuresSummary(features) {
  return Object.fromEntries(Object.entries(features).map(([group, items]) => [group, items.filter(item => item.matched).map(item => item.label)]))
}

/**
 * Turn REA's artifact inventory plus the safely extracted tree into structured
 * evidence for the four skill-backed documents.
 */
export async function analyzeExtractedPackage({
  extractedDir,
  inventory,
  plist = null,
  sourceName = '',
  gameType = null,
  extractedStats = { files: 0, bytes: 0 },
  savedPathByOccurrence = null,
}) {
  const occurrences = inventory?.occurrences ?? []
  const nodes = new Map((inventory?.nodes ?? []).map(node => [node.artifact_id, node]))
  const files = occurrences
    .filter(item => item.parent_occurrence_id && item.entry_kind === 'file' && typeof item.logical_path === 'string')
    .map(item => ({
      occurrenceId: item.occurrence_id,
      path: item.logical_path,
      savedPath: savedPathByOccurrence?.get(item.occurrence_id) ?? item.logical_path,
      size: Number(item.declared_size) || 0,
      format: nodes.get(item.artifact_id)?.format ?? 'file',
      executable: Boolean(item.executable),
      encrypted: Boolean(item.encrypted),
    }))
    .sort((a, b) => a.path.localeCompare(b.path))

  const categoryBytes = { code: 0, media: 0, data: 0, archive: 0, other: 0 }
  const categoryFiles = { code: 0, media: 0, data: 0, archive: 0, other: 0 }
  const extensionBytes = new Map()
  for (const file of files) {
    const category = categoryOf(file.path)
    categoryBytes[category] += file.size
    categoryFiles[category]++
    const ext = extOf(file.path) || '(无扩展名)'
    extensionBytes.set(ext, (extensionBytes.get(ext) ?? 0) + file.size)
  }

  const topFiles = [...files].sort((a, b) => b.size - a.size).slice(0, 10)
  const extensions = [...extensionBytes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([ext, bytes]) => ({ ext, bytes }))

  // Build an engine fingerprint from paths, never from guesses.
  const engineSignals = []
  const hasPath = regex => files.some(file => regex.test(file.path))
  if (hasPath(/(^|\/)(assets\/bin\/data|managed)\//i) || hasPath(/(^|\/)(libunity\.so|globalgamemanagers|unity default resources)$/i)) {
    engineSignals.push({ id: 'unity', name: 'Unity', evidence: 'libunity.so / Managed / globalgamemanagers 路径' })
  }
  if (hasPath(/(^|\/)lib(unreal|ue4|ue5)[^/]*\.so$/i) || hasPath(/(^|\/)content\/paks\/[^/]+\.pak$/i)) {
    engineSignals.push({ id: 'unreal', name: 'Unreal Engine', evidence: 'libUnreal/libUE*.so 或 Content/Paks/*.pak' })
  }
  if (hasPath(/(^|\/)(libgodot[^/]*\.so|project\.godot)$/i) || hasPath(/\.pck$/i)) {
    engineSignals.push({ id: 'godot', name: 'Godot', evidence: 'project.godot / *.pck / libgodot' })
  }
  if (hasPath(/(^|\/)(libflutter\.so|libapp\.so)$/i)) {
    engineSignals.push({ id: 'flutter', name: 'Flutter', evidence: 'libflutter.so / libapp.so' })
  }
  if (hasPath(/(^|\/)(cocos2d|src\/cocos|project\.json$)/i) && hasPath(/assets\/src\//i)) {
    engineSignals.push({ id: 'cocos', name: 'Cocos', evidence: 'assets/src 与 Cocos 项目文件' })
  }
  if (hasPath(/(^|\/)(www|web|html)\/.*index\.html$/i) || hasPath(/^index\.html$/i)) {
    engineSignals.push({ id: 'web', name: 'HTML5 / WebView', evidence: 'index.html 与前端资源' })
  }
  const nativeCount = files.filter(file => /\.(so|dll|dylib)$/i.test(file.path)).length
  if (nativeCount && !engineSignals.some(item => ['unity', 'unreal', 'godot', 'flutter'].includes(item.id))) {
    engineSignals.push({ id: 'native', name: '原生引擎（未能进一步识别）', evidence: `${nativeCount} 个原生库文件` })
  }

  // Read a bounded, representative slice of textual assets.
  const textCandidates = files
    .filter(file => TEXT_EXTENSIONS.has(extOf(file.path)) && file.size > 0 && file.size <= 2 * 1024 * 1024)
    .sort((a, b) => pathPriority(b.path) - pathPriority(a.path) || b.size - a.size)
    .slice(0, 180)
  const textByName = new Map()
  const evidence = []
  let textBytes = 0
  for (const file of textCandidates) {
    if (textBytes >= 8 * 1024 * 1024) break
    const fullPath = path.join(extractedDir, ...file.savedPath.split('/'))
    const text = await readHead(fullPath, 72 * 1024)
    if (!text) continue
    textBytes += Buffer.byteLength(text)
    textByName.set(file.path.toLowerCase(), text)
    evidence.push({ path: file.path, text: text.toLowerCase() })
  }

  // A second pass covers a manifest whose filename is not in the sampled slice.
  let manifestText = ''
  for (const file of files) {
    if (!/androidmanifest\.xml$/i.test(file.path)) continue
    const fullPath = path.join(extractedDir, ...file.savedPath.split('/'))
    manifestText = await readHead(fullPath, 512 * 1024)
    textByName.set(file.path.toLowerCase(), manifestText)
    break
  }

  const features = {}
  for (const [group, items] of Object.entries(MATCHERS)) {
    features[group] = []
    for (const item of items) {
      const hits = new Set()
      const tokensMatched = new Set()
      for (const file of files) {
        const lowerPath = file.path.toLowerCase()
        for (const { token, regex } of item.regexes) {
          if (regex.test(lowerPath)) { hits.add(file.path); tokensMatched.add(token) }
        }
      }
      for (const entry of evidence) {
        if (hits.size >= 8 && tokensMatched.size >= 3) break
        for (const { token, regex } of item.regexes) {
          if (regex.test(entry.text)) {
            hits.add(entry.path)
            tokensMatched.add(token)
          }
        }
      }
      features[group].push({
        id: item.id,
        label: item.label,
        matched: hits.size > 0,
        tokensMatched: [...tokensMatched].slice(0, 5),
        evidence: [...hits].slice(0, 5),
      })
    }
  }

  const plistValue = plist?.normalized_result?.value ?? plist?.value ?? {}
  const bundle = plist?.normalized_result?.bundle ?? {}
  const plistName = plistValue.CFBundleDisplayName || plistValue.CFBundleName || bundle.name || ''
  let discoveredName = plistName.trim()
  let packageName = bundle.identifier || null
  let version = bundle.short_version || plistValue.CFBundleShortVersionString || null
  let build = bundle.version || plistValue.CFBundleVersion || null
  let minOs = plistValue.MinimumOSVersion || null

  const manifest = extractPackageFacts(extractedDir, textByName)
  if (!discoveredName) {
    for (const [name, text] of textByName) {
      if (/(manifest|config|strings|locale|game|settings|info)/.test(name)) {
        const candidate = extractNameFromText(text)
        if (candidate) { discoveredName = candidate; break }
      }
    }
  }
  if (!discoveredName) {
    for (const file of files.slice(0, 80)) {
      if (!TEXT_EXTENSIONS.has(extOf(file.path))) continue
      const text = textByName.get(file.path.toLowerCase()) ?? ''
      const candidate = extractNameFromText(text)
      if (candidate) { discoveredName = candidate; break }
    }
  }
  if (!packageName) packageName = plistValue.CFBundleIdentifier || manifest.packageName || null
  if (!version) version = plistValue.CFBundleShortVersionString || manifest.versionName || null
  if (!build) build = plistValue.CFBundleVersion || manifest.versionCode || null

  const gameName = (discoveredName || titleFromFileName(sourceName || '未命名游戏')).trim().slice(0, 100)
  const platform = plistValue && Object.keys(plistValue).length ? 'iOS' : (manifest.manifest || /android/i.test(sourceName) ? 'Android' : '未知')
  const orientation = Array.isArray(plistValue.UISupportedInterfaceOrientations)
    ? plistValue.UISupportedInterfaceOrientations.map(item => item.includes('Landscape') ? '横屏' : '竖屏').filter((value, index, all) => all.indexOf(value) === index).join(' / ')
    : ''

  return {
    gameName,
    packageName,
    version,
    build,
    platform,
    engineSignals,
    fileStats: {
      artifactEntries: files.length,
      artifactBytes: files.reduce((sum, file) => sum + file.size, 0),
      extractedFiles: extractedStats.files,
      extractedBytes: extractedStats.bytes,
      categoryBytes,
      categoryFiles,
    },
    extensions,
    topFiles,
    features,
    evidenceCoverage: { textFiles: evidence.length, textBytes },
    metadata: {
      minOs: minOs || manifest.minSdk || null,
      targetSdk: manifest.targetSdk || null,
      orientation,
      bundleId: packageName,
      sourceVersion: version,
      sourceBuild: build,
    },
    limits: [
      '包内关键词用于发现线索，不等同于完整语义分析；标注为“类型基线”的内容需要以实际游戏版本为准。',
      '拆包保留容器中的所有常规文件；受保护、加密或专有压缩的嵌套资源不会被猜测解密。',
    ],
  }
}

export { FEATURE_DEFINITIONS, formatBytes }
