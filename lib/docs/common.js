import { formatBytes } from '../util.js'

export const DOC_DEFINITIONS = {
  gameplay: { title: '玩法说明', filename: '玩法说明.md', skill: 'games-rea-gameplay', icon: 'play', accent: 'blue', hint: '核心循环、通用玩法框架与成长系统' },
  audience: { title: '适配人群', filename: '适配人群.md', skill: 'games-rea-audience', icon: 'users', accent: 'teal', hint: '谁会喜欢、谁需谨慎、如何触达' },
  benefits: { title: '游戏福利', filename: '游戏福利.md', skill: 'games-rea-benefits', icon: 'gift', accent: 'amber', hint: '通用福利与回访核对、消费提醒' },
  thrills: { title: '游戏爽点', filename: '游戏爽点.md', skill: 'games-rea-thrills', icon: 'spark', accent: 'rose', hint: '核心爽感、特效语言与情绪曲线' },
}

export const DOC_ORDER = ['gameplay', 'audience', 'benefits', 'thrills']

export function escapeCell(value) {
  return String(value ?? '—').replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
}

export function bulletList(items) {
  return items.map(item => `- ${item}`).join('\n')
}

export function formatDate(iso) {
  const d = iso ? new Date(iso) : new Date()
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' }).format(d)
}

export function generatedLine(ctx, skill) {
  return `> 由「游戏REA」按照 Skill \`${skill}\` 生成 · ${formatDate(ctx.generatedAt)} · 游戏类型：${ctx.gameType.label}`
}

export function docTitle(ctx, title, englishEyebrow) {
  return `# 《${ctx.gameName}》${title}\n\n${englishEyebrow ? `<sub>${englishEyebrow.toUpperCase()} · GAMES REA</sub>\n\n` : ''}`
}

export function matched(ctx, group) {
  return (ctx.analysis.features?.[group] ?? []).filter(item => item.matched)
}

export function labels(items, limit = 50) {
  return items.slice(0, limit).map(item => item.label).join('、')
}

export function allEvidenceFiles(ctx, group) {
  const files = new Set()
  for (const item of matched(ctx, group)) for (const file of item.evidence) files.add(file)
  return [...files]
}

export function evidenceTable(ctx, group, limit = 10) {
  const items = matched(ctx, group).slice(0, limit)
  if (!items.length) return '本包内未发现可直接命中的关键词；本文件相应部分采用类型基线，请以实际游戏内容核对。\n'
  return [
    '| 包内线索 | 命中词 | 代表文件 |',
    '| --- | --- | --- |',
    ...items.map(item => `| ${escapeCell(item.label)} | ${escapeCell(item.tokensMatched.join('、') || '—')} | ${escapeCell(item.evidence.slice(0, 2).join('、') || '—')} |`),
  ].join('\n') + '\n'
}

export function evidenceProfileTable(ctx) {
  const a = ctx.analysis
  const engines = a.engineSignals?.length ? a.engineSignals.map(item => item.name).join('、') : '未识别'
  const rows = [
    ['游戏名称', ctx.gameName],
    ['游戏类型（人工选择）', ctx.gameType.label],
    ['来源文件', ctx.sourceName],
    ['平台', a.platform || '未知'],
    ['包标识', a.packageName || '未在包内解析到'],
    ['版本 / 构建', [a.version, a.build].filter(Boolean).join(' / ') || '未在包内解析到'],
    ['引擎指纹', engines],
    ['REA 拆包', `${a.fileStats.extractedFiles} 个文件 · ${formatBytes(a.fileStats.extractedBytes)}`],
    ['说明文件', DOC_ORDER.filter(key => ctx.docs?.includes(key)).map(key => DOC_DEFINITIONS[key].title).join('、') || '—'],
  ]
  return [
    '| 项目 | 内容 |',
    '| --- | --- |',
    ...rows.map(([key, value]) => `| ${escapeCell(key)} | ${escapeCell(value)} |`),
  ].join('\n') + '\n'
}

export function evidenceAppendix(ctx, skill) {
  const a = ctx.analysis
  const groups = [
    ['玩法模式线索', 'modes'],
    ['系统线索', 'systems'],
    ['福利线索', 'welfare'],
    ['爽点线索', 'thrills'],
  ]
  const lines = [
    '## 附录 · 生成档案与边界',
    '',
    `- **采用 Skill**：\`${skill}\``,
    `- **生成时间**：${formatDate(ctx.generatedAt)}`,
    `- **生成器**：游戏REA v${ctx.pluginVersion ?? '1.0.0'} / REA 内核 v${ctx.reaVersion ?? '未知'}`,
    `- **游戏包**：${ctx.sourceName}（SHA-256 摘要见同目录 \`REA报告.json\`）`,
    `- **包内文本抽样**：${a.evidenceCoverage?.textFiles ?? 0} 个文件 / ${formatBytes(a.evidenceCoverage?.textBytes ?? 0)}`,
    '',
    '### 线索命中总览',
    '',
    '| 维度 | 包内命中 |',
    '| --- | --- |',
    ...groups.map(([label, key]) => `| ${label} | ${escapeCell(labels(matched(ctx, key), 12) || '未发现直接命中')} |`),
    '',
    '### 证据与限制',
    '',
    '- 拆包由 REA 的 `inspect-artifact` 与 `extract-artifact` 完成；`unpacked/` 保留容器内全部常规文件的原字节。',
    '- “包内命中”只表示文件名或可读文本中出现相应关键词，不代表游戏一定提供该玩法，也不能替代实际游玩的确认。',
    '- 标记为“类型基线”的内容依据所选游戏类型的常见设计归纳；具体数值、开放时间、活动名称与版权信息请以游戏内公告及官方页面为准。',
    '- 本插件不会运行 APK/IPA，不会绕过加密或受保护资源，也不生成或分发游戏本体。',
    '',
    '> 原始证据：`REA证据/inspect.json`、`REA证据/extract.json`、`REA报告.json`；完整过程见 `REA任务日志.log`。',
    '',
  ]
  return lines.join('\n')
}

export function smallPill(text) { return `\`${text}\`` }
