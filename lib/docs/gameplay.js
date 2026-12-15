import {
  DOC_DEFINITIONS, bulletList, escapeCell, evidenceAppendix, evidenceProfileTable,
  evidenceTable, generatedLine, labels, matched, docTitle,
} from './common.js'

export function generateGameplay(ctx) {
  const type = ctx.gameType
  const selectedProfiles = Array.isArray(ctx.gameTypes) && ctx.gameTypes.length ? ctx.gameTypes : [type]
  const a = ctx.analysis
  const skill = DOC_DEFINITIONS.gameplay.skill
  const hits = matched(ctx, 'modes')
  const systems = matched(ctx, 'systems')
  const modeTable = [
    '| 玩法模式 | 核心目标与流程 | 主要回报 | 证据口径 |',
    '| --- | --- | --- | --- |',
    ...type.modes.map((mode, index) => {
      const reward = index === 0 ? '推进进度与基础资源' : index === 1 ? '角色 / 装备 / 收藏成长' : index === 2 ? '挑战评价与稀有奖励' : '排行、社交或外观回报'
      return `| **${escapeCell(mode.name)}** | ${escapeCell(mode.desc)} | ${escapeCell(reward)} | 类型基线 |`
    }),
  ].join('\n')

  const extended = (a.features?.modes ?? []).map(item => `| ${escapeCell(item.label)} | ${item.matched ? '已命中' : '未命中'} | ${escapeCell(item.evidence.slice(0, 2).join('、') || '—')} |`).join('\n')

  const loop = type.loop.map((step, index) => `${index + 1}. ${step}`).join('\n')

  const coreAxes = [
    `**目标**：${type.core}`,
    `**每轮动作**：${type.loop.slice(0, 4).join(' → ')}。`,
    `**关键取舍**：${type.systems.join('；')}。`,
    `**反馈**：${type.thrills.map(item => item.name).join('、')}。`,
  ].join('\n\n')

  const systemTable = [
    '| 成长系统 | 玩家在做什么 | 为什么重要 |',
    '| --- | --- | --- |',
    ...type.systems.map((name, index) => `| ${escapeCell(name)} | ${escapeCell(['提升等级、解锁能力或提高基础属性，让同一套操作打出更高效率。', '通过收集、选择与强化形成自己的配置，应对不同关卡或对手。', '把日常游玩积累的资源变成新的可用内容，维持长期目标。'][index] ?? '积累资源并解锁新内容。')} | ${escapeCell(['决定能否进入更高难度内容。', '决定流派差异与策略深度。', '提供持续回访和长线成长目标。'][index] ?? '连接短期行动与长期目标。')} |`),
    ...(systems.length ? [`| **包内检测**：${escapeCell(labels(systems, 8))} | 对应系统在可读配置或文本中出现。 | 说明该方向有配置线索，具体规则仍需游戏内核对。 |`] : []),
  ].join('\n')

  const starterChecklist = [
    '先用 10–15 分钟完成引导，确认胜负条件、资源名称与界面入口。',
    `围绕“${type.loop[0]}”建立第一批目标，不要一开始就分散升级多个系统。`,
    `每个阶段只重点推进一个成长轴：${type.systems[0]}；遇到卡点再回到 ${type.systems[1] ?? '装备或阵容'} 找提升。`,
    '若存在每日任务、活动或签到页，确认哪些奖励是限时的；没有就按一款无需每日登录的游戏来体验。',
    '至少体验一次该类型的特色模式：' + type.modes[1]?.name + '，再决定是否长期投入。',
  ].map(item => `- ${item}`).join('\n')

  const social = type.social || '社交系统会根据具体游戏而不同。'
  const world = a.engineSignals?.length ? a.engineSignals.map(item => `${item.name}（${item.evidence}）`).join('；') : '未能从包内路径确认具体引擎，按通用资源容器处理。'

  return [
    docTitle(ctx, '玩法说明', 'Gameplay guide'),
    generatedLine(ctx, skill),
    '',
    '## 1. 一句话看懂',
    '',
    `**${type.label}** · ${type.tagline}。${type.core}`,
    '',
    '本说明采用“**类型基线 + 包内证据**”的双层写法：类型基线给出该类型常见的候选玩法版图，包内证据告诉你哪些线索在这个游戏包里真实出现。类型只是分析视角，不代表本作必然拥有其中任何一项；两者不会被混为同一条事实。',
    ...(selectedProfiles.length > 1
      ? [`本次选择了 ${selectedProfiles.length} 个类型（${selectedProfiles.map(profile => profile.label).join('、')}）。下面的核心循环、阶段与新手清单以首个「${selectedProfiles[0].label}」为主，其余所选类型已合并到模式、系统、爽点与受众基线中。`]
      : []),
    '',
    '## 2. 游戏名片',
    '',
    evidenceProfileTable(ctx).trimEnd(),
    '',
    '## 3. 核心玩法循环',
    '',
    loop,
    '',
    `这套循环的关键不是单个步骤，而是 **“${type.loop[2]} → ${type.loop[3] ?? type.loop[type.loop.length - 1]}”** 之间形成的正反馈：付出的时间会变成可见的战斗力、收集进度或名次，然后再打开下一层内容。`,
    '',
    '### 核心玩法四要素',
    '',
    coreAxes,
    '',
    '## 4. 玩法模式候选清单（类型通用基线）',
    '',
    modeTable,
    '',
    '> “类型基线”表示这是该游戏类型常见的核心模式，不代表本包已经被验证提供。请结合下一节的包内线索与游戏内实际入口核对。',
    '',
    '### 扩展玩法雷达（包内文本与路径命中）',
    '',
    '| 扩展玩法 | 本包线索 | 代表文件 |',
    '| --- | --- | --- |',
    extended || '| 未检索到可读文本 | 未命中 | — |',
    '',
    '**包内直接命中**：' + (labels(hits, 20) || '暂未发现明确的玩法名称命中') + '。',
    '',
    '### 包内玩法证据摘录',
    '',
    evidenceTable(ctx, 'modes', 12).trimEnd(),
    '',
    '## 5. 成长与系统',
    '',
    systemTable,
    '',
    `**社交与协作**：${social}`,
    '',
    `**技术侧观察**：${world}。这些只是包结构线索，不能据此断言具体玩法内容。`,
    '',
    '## 6. 一局 / 一个阶段怎么走',
    '',
    '| 阶段 | 玩家动作 | 典型心理目标 |',
    '| --- | --- | --- |',
    `| 进入 | 领取目标、确认当前关卡或对手 | “我这次要完成什么？” |`,
    `| 准备 | ${escapeCell(type.loop[1] ?? '选择角色、装备或策略')} | 把资源变成一套可执行的方案。 |`,
    `| 执行 | ${escapeCell(type.loop[2] ?? '完成挑战')} | 专注操作、观察反馈并调整。 |`,
    `| 结算 | ${escapeCell(type.loop[3] ?? '获取奖励并升级')} | 看到投入转化为战力、收藏或排名。 |`,
    `| 再出发 | ${escapeCell(type.loop[4] ?? '解锁新的内容')} | 带着新目标回到循环。 |`,
    '',
    '## 7. 新手开局清单',
    '',
    starterChecklist,
    '',
    '## 8. 中后期内容与长期目标',
    '',
    `- **纵向目标**：更高难度、更深关卡、更高段位，检验成长与操作上限。`,
    `- **横向目标**：更多角色 / 装备 / 地图 / 模式，让玩家换一种打法继续体验。`,
    `- **收集目标**：图鉴、成就、外观、剧情档案，把“玩过”变成“拥有”。`,
    `- **社交目标**：${social}`,
    `- **周期性目标**：若游戏有每日任务、赛季、限时活动或内容更新，它们会提供固定节奏的回归目标；没有也属正常。`,
    '',
    '## 9. 可能影响体验的边界',
    '',
    '- 若游戏包含体力、抽卡、广告激励或限时活动，请先确认每日时间与预算，再决定投入节奏。',
    '- 以上模式与系统按所选类型完整列出；未能从包内解析出的名称、数值、开放条件与版本差异，请以游戏内公告为准。',
    '- 如果实际体验与类型明显不符，建议回到「游戏REA」重新选择更贴近的游戏类型再生成一次。',
    '',
    evidenceAppendix(ctx, skill),
  ].join('\n')
}
