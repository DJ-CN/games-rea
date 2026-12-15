import {
  DOC_DEFINITIONS, escapeCell, evidenceAppendix, evidenceProfileTable, generatedLine,
  labels, matched, docTitle,
} from './common.js'

const SHORT_SESSION = new Set(['casual', 'puzzle', 'racing', 'sports', 'rhythm', 'card', 'board', 'tower-defense', 'idle', 'shooter', 'moba', 'fighting', 'action-adventure'])
const DEEP_SESSION = new Set(['rpg', 'anime', 'adventure', 'interactive-story', 'mmo', 'simulation', 'strategy', 'war-strategy', 'survival', 'sandbox', 'horror'])

const CHANNEL_HINTS = {
  '角色与叙事': '用角色立绘、剧情名场面、世界观关键词和“选择会如何改变结局”的短片吸引用户；长图适合讲清角色关系与养成路线。',
  '对战与策略': '用极限翻盘、连胜、阵容克制和战术复盘制造讨论点；排行榜、赛事和主播对局适合做二次传播。',
  '经营与生存': '用“从 0 到成型”的前后对比、资源规划和危机时刻拉停留；建造图、效率表和创意作品适合社区扩散。',
  '休闲与社交': '用十几秒内能看懂的规则、即时反馈和好友排行降低点击门槛；短视频与分享型素材更有效。',
}

const MOTIVES = [
  { key: '成就', feature: 'systems', text: '升级、通关、排名与收集带来可见的进展。' },
  { key: '沉浸', feature: 'modes', text: '世界、故事、角色与场景把玩家带入另一段生活。' },
  { key: '竞争', feature: 'modes', text: 'PVP、排行与团队胜负验证技术和策略。' },
  { key: '社交', feature: 'systems', text: '公会、好友、组队和共同目标建立归属。' },
  { key: '放松', feature: 'modes', text: '低压力操作、短周期奖励与熟悉的规则降低负担。' },
  { key: '掌控', feature: 'systems', text: '配装、布局、卡组与决策让玩家感到局面在自己手中。' },
]

const MOTIVE_LABELS = {
  '成就': '成长与成就',
  '沉浸': '故事与沉浸',
  '竞争': '竞技与好胜',
  '社交': '陪伴与社交',
  '放松': '放松与碎片时间',
  '掌控': '掌控与创造',
}

function sessionHint(typeIds) {
  const ids = Array.isArray(typeIds) ? typeIds : [typeIds]
  if (ids.includes('idle')) return '每次 3–10 分钟即可完成领取、升级和离线收益结算；适合一天多次短时回访。'
  if (ids.some(id => SHORT_SESSION.has(id))) return '单次 5–20 分钟能完成一局或一个明确目标；适合通勤、午休和碎片时间。'
  return '单次通常需要 30 分钟以上才能获得完整推进感；更适合固定时段、愿意长期经营的玩家。'
}

export function generateAudience(ctx) {
  const type = ctx.gameType
  const selectedIds = type.typeIds ?? [type.id]
  const skill = DOC_DEFINITIONS.audience.skill
  const a = ctx.analysis
  const features = a.features
  const featureHits = ['systems', 'modes', 'welfare', 'thrills'].flatMap(group => matched(ctx, group).map(item => `${item.label}（${group === 'welfare' ? '福利' : group === 'thrills' ? '爽点' : group === 'modes' ? '玩法' : '系统'}）`))

  const audienceCards = type.audience.map((entry, index) => [
    `### ${index === 0 ? '首选' : index === 1 ? '次选' : index === 2 ? '延展' : '补充'}：${entry.who}`,
    '',
    `- **为什么匹配**：${entry.why}`,
    `- **可能的阻力**：${entry.caution}`,
    `- **建议先问自己**：我是否愿意接受“${type.tagline}”这条体验主线，并为其投入相应时间？`,
    '',
  ].join('\n')).join('\n')

  const motiveRows = MOTIVES.map(motive => {
    const signalHit = features[motive.feature]?.some(item => item.matched)
    const strongMap = {
      '成就': ['rpg', 'anime', 'idle', 'strategy', 'tower-defense', 'card', 'fighting', 'mmo', 'simulation', 'sandbox'],
      '沉浸': ['rpg', 'action-adventure', 'adventure', 'interactive-story', 'horror', 'anime', 'mmo', 'sandbox'],
      '竞争': ['moba', 'shooter', 'fighting', 'card', 'board', 'strategy', 'war-strategy', 'sports', 'racing', 'tower-defense'],
      '社交': ['mmo', 'moba', 'war-strategy', 'shooter', 'sports', 'casual', 'sandbox', 'survival'],
      '放松': ['casual', 'puzzle', 'idle', 'simulation', 'rhythm', 'board', 'racing', 'sports'],
      '掌控': ['strategy', 'tower-defense', 'card', 'simulation', 'sandbox', 'survival', 'mmo', 'rpg'],
    }[motive.key]
    const strength = strongMap.some(id => selectedIds.includes(id)) ? '强' : signalHit ? '中' : '一般'
    return `| ${escapeCell(MOTIVE_LABELS[motive.key])} | ${strength} | ${escapeCell(motive.text)} | ${signalHit ? '有包内线索' : '类型基线'} |`
  }).join('\n')

  const unfits = [
    ...type.audience.map(entry => `不能接受“${entry.caution.replace(/。$/, '')}”的玩家`),
    ...(selectedIds.includes('horror') ? ['对惊悚、突发音效或压抑氛围敏感的人；未成年人与易受惊吓者应谨慎。'] : []),
    ...(['moba', 'shooter', 'fighting', 'card', 'strategy', 'war-strategy', 'sports', 'racing'].some(id => selectedIds.includes(id)) ? ['非常排斥真人对抗、排名比较或失败反馈的人。'] : []),
    ...(['anime', 'mmo', 'casual', 'idle'].some(id => selectedIds.includes(id)) ? ['对抽卡、体力、广告激励或内购敏感，且无法控制预算与时间的人。'] : []),
    ...(selectedIds.some(id => DEEP_SESSION.has(id)) ? ['只想在两三分钟内获得完整刺激、不愿意阅读规则或做长期规划的玩家。'] : []),
    '对随机奖励、版本更新、活动限时或需要等待敏感的人（仅当本作确实存在这些设定时适用）。',
  ].filter((item, index, all) => item && all.indexOf(item) === index)

  const starterQuestions = [
    '你愿意在第一次打开时花多少分钟理解规则？',
    `你能接受的核心情绪是“${type.tagline}”吗？`,
    '你更享受个人成长、与人较劲、和朋友协作，还是单纯放松？',
    `如果存在每日任务/体力/抽卡，你能否设定明确的游玩时间与消费上限？`,
    '你的设备、屏幕方向和可用时段是否适合这类游戏？',
  ]

  return [
    docTitle(ctx, '适配人群', 'Audience fit'),
    generatedLine(ctx, skill),
    '',
    '## 1. 结论速览',
    '',
    `**最适合**：${type.audience[0]?.who}。**值得尝试**：${type.audience[1]?.who}。**谨慎选择**：${type.audience[2]?.who}。`,
    '',
    '| 优先级 | 人群 | 一句话理由 |',
    '| --- | --- | --- |',
    ...type.audience.map((entry, index) => `| ${['★★★ 首选', '★★☆ 次选', '★☆☆ 延展'][index] ?? '★★☆ 次选'} | ${escapeCell(entry.who)} | ${escapeCell(entry.why)} |`),
    '',
    '## 2. 这款游戏的“适配底色”',
    '',
    evidenceProfileTable(ctx).trimEnd(),
    '',
    `**核心体验承诺**：${type.core}`,
    '',
    `**游戏节奏**：${sessionHint(selectedIds)}`,
    '',
    `**社交半径**：${type.social || '以单人体验为主，具体取决于游戏内开放的系统。'}`,
    '',
    '## 3. 受众候选画像（按所选类型基线）',
    '',
    audienceCards,
    '## 4. 玩家动机匹配度',
    '',
    '玩家留下来的原因，往往不是“玩法很多”，而是某种动机被持续满足。下表把通用的六种动机、所选类型的基线与本包能观察到的线索放在一起。',
    '',
    '| 动机 | 匹配强度 | 玩家想要的体验 | 证据 |',
    '| --- | --- | --- | --- |',
    motiveRows,
    '',
    '> 匹配强度是基于所选类型与包内关键词的编辑判断，不是问卷或行为数据。上线前建议用真实玩家测试验证。',
    '',
    '## 5. 包内信号如何支持判断',
    '',
    '以下线索来自可读文件名、配置或文本内容，主要用来确认“这个包装备了哪些可选体验”，而不是给人贴标签。',
    '',
    `- **已命中线索**：${featureHits.join('、') || '本次未发现明确的功能关键词；判断主要依赖所选类型与包结构。'}`,
    '',
    '| 包内相关信号 | 对适配判断的意义 |',
    '| --- | --- |',
    '| 玩法：' + escapeCell(labels(matched(ctx, 'modes'), 8) || '未命中') + ' | 决定玩家是否能找到自己喜欢的核心循环。 |',
    '| 系统：' + escapeCell(labels(matched(ctx, 'systems'), 8) || '未命中') + ' | 提示成长、社交、收集或竞技的潜在深度。 |',
    '| 福利：' + escapeCell(labels(matched(ctx, 'welfare'), 8) || '未命中') + ' | 反映回访机制与可能的时间/消费压力。 |',
    '| 爽点：' + escapeCell(labels(matched(ctx, 'thrills'), 8) || '未命中') + ' | 提示情绪反馈来自操作、成长、收集还是社交。 |',
    '',
    '## 6. 时段与游玩场景',
    '',
    sessionHint(selectedIds),
    '',
    '| 场景 | 是否适合 | 建议 |',
    '| --- | --- | --- |',
    `| 通勤 / 排队 5–15 分钟 | ${selectedIds.some(id => SHORT_SESSION.has(id) || id === 'idle') ? '适合' : '一般'} | ${selectedIds.some(id => SHORT_SESSION.has(id) || id === 'idle') ? '做每日任务、完成一局或领取福利即可。' : '先确认是否有可保存的短任务，否则容易意犹未尽。'} |`,
    `| 晚间 1–2 小时 | ${selectedIds.some(id => DEEP_SESSION.has(id)) ? '很适合' : '适合'} | 推进主线、挑战高难内容或与朋友组队。 |`,
    `| 周末长时段 | 适合 | 集中参与${type.modes[2]?.name ?? '挑战'}、赛季目标或大型活动。 |`,
    '| 需要绝对安静 / 不受打扰 | 视游戏而定 | 联机、语音或直播型玩法可能不适合。 |',
    '',
    '## 7. 不建议或需要谨慎的人群',
    '',
    ...unfits.map(item => `- ${item}`),
    '',
    '## 8. 设备、操作与门槛',
    '',
    `- **平台**：${a.platform || '未知'}；**方向**：${a.metadata?.orientation || '包内未解析到'}。`,
    `- **包体与安装**：拆包后约 ${(a.fileStats.extractedBytes / (1024 * 1024)).toFixed(1)} MB 内容（仅供参考，实际安装包大小以原包为准）。`,
    '- **操作门槛**：' + (['action-adventure', 'fighting', 'shooter', 'moba', 'rhythm', 'racing'].some(id => selectedIds.includes(id)) ? '偏高，需要手眼协调、反应速度或长期练习。' : ['rpg', 'anime', 'simulation', 'strategy', 'war-strategy', 'tower-defense', 'card', 'board', 'survival', 'sandbox'].some(id => selectedIds.includes(id)) ? '中等，需要读规则与做计划，但通常不依赖手速。' : '偏低，规则直观，适合快速上手。'),
    '- **消费提示**：' + (['anime', 'rpg', 'mmo', 'idle', 'casual'].some(id => selectedIds.includes(id)) ? '类型中常见抽卡、月卡、体力或礼包；请提前设定预算，并留意随机奖励。' : '以买断、外观或扩展内容为主，也可能包含内购；以游戏内实际说明为准。'),
    '',
    '## 9. 触达与沟通建议',
    '',
    CHANNEL_HINTS[type.group] ?? '以玩法高光、真实试玩与清晰的新手引导为素材核心。',
    '',
    '- **一句话卖点**：' + type.tagline + '。',
    '- **内容素材优先级**：玩法首屏 / 核心反馈 → 成长或收集 → 福利与活动 → 社交证明。',
    '- **应避免的误导**：不要只展示高稀有度奖励而不说明获取概率；不要把类型基线写成已经验证的独占玩法。',
    '',
    '## 10. 上线前验证清单',
    '',
    ...starterQuestions.map((question, index) => `${index + 1}. ${question}`),
    '',
    '## 11. 未成年人与合规提醒',
    '',
    '- 请核对游戏适龄提示、实名认证、防沉迷、广告与个人信息处理规则，并遵守所在地区法律与平台政策。',
    '- 对含抽卡、体力、广告激励、战令或限时礼包的游戏，应明确展示规则与概率，提供消费限额与家长控制路径。',
    '- 本文件是根据拆包证据与类型模型形成的适配判断，不构成对任何个人的心理、医疗或投资建议。',
    '',
    evidenceAppendix(ctx, skill),
  ].join('\n')
}
