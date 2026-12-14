import {
  DOC_DEFINITIONS, escapeCell, evidenceAppendix, evidenceProfileTable, evidenceTable,
  generatedLine, labels, matched, docTitle,
} from './common.js'

const WELFARE_LIBRARY = [
  { id: 'starter', name: '新手 / 启程福利', form: '首次登录、完成新手引导或新手任务', value: '起步角色、基础装备与养成资源，降低学习成本。', price: '通常免费' },
  { id: 'daily', name: '签到 / 登录奖励', form: '每日/连续登录签到、累计在线', value: '稳定补给，建立登录习惯与回访节奏。', price: '通常免费' },
  { id: 'events', name: '限时活动 / 赛季福利', form: '节日活动、版本更新、赛季任务', value: '限时角色、资源、外观与兑换物，制造新鲜感。', price: '免费 + 可选付费' },
  { id: 'quest', name: '任务 / 成就奖励', form: '主线、支线、每日任务、成就里程碑', value: '引导玩家探索系统，将游玩行为转成长期成长。', price: '通常免费' },
  { id: 'pass', name: '通行证 / 战令', form: '免费路线升级 / 付费解锁额外路线', value: '分层目标与长线回访，分段发放资源、表情或外观。', price: '混合' },
  { id: 'gacha', name: '抽卡券 / 保底', form: '活动赠送、任务兑换、抽取保底', value: '提高稀有角色/道具的获得机会与期待感。', price: '免费 + 付费' },
  { id: 'mail', name: '邮件 / 补偿', form: '版本维护、异常补偿、活动邮件', value: '直接到账的补给，也用于维护信任与体验修复。', price: '通常免费' },
  { id: 'invite', name: '邀请 / 回归福利', form: '邀请新玩家、好友助力、老玩家回归任务', value: '拉新与召回，通常附带资源、专属标识或外观。', price: '通常免费' },
  { id: 'subscription', name: '月卡 / 订阅', form: '购买后按天领取返利、附加权益', value: '长期稳定返利与便利，通常需要持续登录才回本。', price: '付费' },
  { id: 'shop', name: '礼包 / 首充', form: '商城限购礼包、首充双倍、版本礼包', value: '一次性资源或稀有道具，可能附带高价值角色/外观。', price: '付费' },
  { id: 'ad', name: '广告激励', form: '自愿观看激励视频后领取', value: '用时间换少量资源、复活次数或加速机会。', price: '时间成本' },
  { id: 'exchange', name: '兑换码 / 礼包码', form: '官方公告、直播、联动活动发放', value: '一次性资源或装饰；有效期、渠道与地区限制需核对。', price: '通常免费' },
  { id: 'challenge', name: '挑战 / 排行奖励', form: '高难副本、竞技场、排行榜、赛季结算', value: '荣誉标识、外观或高阶资源，体现能力与投入。', price: '通常免费' },
]

function activityGuide() {
  return [
    ['重置前', '领取每日签到、任务、邮件、免费体力 / 次数', '最容易被错过的往往是“已有但未领取”的奖励。'],
    ['每周', '周常任务、公会 / 好友奖励、周本 / 排行结算', '确认结算时间和领取邮件，避免过期。'],
    ['版本更新后', '新手指引、版本活动、兑换码、补偿邮件', '先看官方公告与公告栏；不购买来历不明的兑换码。'],
    ['赛季末', '通行证经验、赛季代币、段位 / 排行奖励', '结算前完成可完成的目标，不必为凑进度超预算。'],
    ['回归时', '回归任务、召回奖励、补签 / 追赶机制', '确认是否有限时条件与账号资格。'],
  ]
}

export function generateBenefits(ctx) {
  const type = ctx.gameType
  const skill = DOC_DEFINITIONS.benefits.skill
  const a = ctx.analysis
  const hitById = new Map((a.features?.welfare ?? []).map(item => [item.id, item]))
  const rows = WELFARE_LIBRARY.map(item => {
    const hit = hitById.get(item.id)
    return `| **${escapeCell(item.name)}** | ${escapeCell(item.form)} | ${escapeCell(item.value)} | ${escapeCell(item.price)} | ${hit?.matched ? '已命中' : '未命中'} |`
  }).join('\n')

  const freeRows = WELFARE_LIBRARY.filter(item => item.price.includes('免费')).map(item => `- **${item.name}**：${item.form}；${item.value}`).join('\n')
  const paidRows = WELFARE_LIBRARY.filter(item => item.price.includes('付费')).map(item => `- **${item.name}**：${item.form}；${item.value}`).join('\n')
  const hits = matched(ctx, 'welfare')

  const sevenDay = [
    ['第 1 天', '完成新手引导，领取首次登录奖励', '先认识界面、核心循环与每日入口。'],
    ['第 2 天', '领取新手任务奖励，确定主力角色 / 阵容 / 装备', '把资源集中到一个方向，而不是平均分配。'],
    ['第 3 天', '完成基础养成目标，加入公会 / 好友（若有）', '拿到成长型或社交型福利，建立长期目标。'],
    ['第 4 天', '完成一次核心模式（剧情、排位、关卡或活动）', '验证自己是否真的喜欢这套核心体验。'],
    ['第 5 天', '检查通行证 / 活动页，只领免费与已完成的部分', '不因“限时”而冲动付费。'],
    ['第 6 天', '补齐签到、邮件与兑换码，整理资源', '避免福利过期，同时开始规划下一阶段。'],
    ['第 7 天', '复盘 7 天的体验，决定继续、休闲玩或停止', '确认时间投入与消费符合自己的预期。'],
  ]

  return [
    docTitle(ctx, '游戏福利', 'Rewards & welfare'),
    generatedLine(ctx, skill),
    '',
    '## 1. 福利速览',
    '',
    `这份文件按“**13 类常见福利**”完整盘点该类型游戏可能出现的福利，并用包内线索标记哪些类别在这个游戏包里被观察到。**“未命中”不等于游戏一定没有**，它只说明本次静态扫描没有找到可读关键词；**“已命中”也不等于奖励已经核实**，具体数量、概率与期限以游戏内为准。`,
    '',
    `**本次包内命中的福利线索**：${labels(hits, 15) || '暂未发现明确的福利名称；以下内容以类型基线为主。'}`,
    '',
    evidenceProfileTable(ctx).trimEnd(),
    '',
    '## 2. 完整福利盘点（13 类）',
    '',
    '| 福利类别 | 常见获得方式 | 玩家得到什么 | 成本属性 | 包内线索 |',
    '| --- | --- | --- | --- | --- |',
    rows,
    '',
    '> 成本属性为类型通行判断：**付费**不代表所有游戏都会售卖，**时间成本**也不等于免费。请以游戏内价格、概率与活动规则为准。',
    '',
    '## 3. 免费福利从哪里来',
    '',
    freeRows || '—',
    '',
    '### 付费 / 混合福利的理性看待',
    '',
    paidRows || '—',
    '',
    '**先判断三件事再付费**：① 这是否是限时或随机获取；② 免费路线能拿到什么；③ 如果本期没有获得目标奖励，我是否仍能接受。',
    '',
    '## 4. 新手 7 天福利路线（参考执行表）',
    '',
    '这条路线不依赖具体数值，目的是帮助新玩家把限时福利与长期成长对齐。若游戏没有对应系统，直接跳过该项即可。',
    '',
    '| 时间 | 建议动作 | 目的 |',
    '| --- | --- | --- |',
    ...sevenDay.map(([day, action, purpose]) => `| ${day} | ${escapeCell(action)} | ${escapeCell(purpose)} |`),
    '',
    '## 5. 福利领取节奏与防漏清单',
    '',
    '| 周期 | 要检查的内容 | 提醒 |',
    '| --- | --- | --- |',
    ...activityGuide().map(([when, what, note]) => `| ${when} | ${escapeCell(what)} | ${escapeCell(note)} |`),
    '',
    '## 6. 包内福利证据摘录',
    '',
    evidenceTable(ctx, 'welfare', 13).trimEnd(),
    '',
    '**包内系统线索**：' + (labels(matched(ctx, 'systems'), 14) || '未命中') + '。这些词只能提示游戏可能包含相关系统，不能当作已核实的福利清单。',
    '',
    '## 7. 哪些福利真正值得投入时间',
    '',
    '- **优先领取**：不设门槛或只需登录/完成主线的奖励；能直接改善新手体验的成长资源；官方公开渠道发放的兑换码。',
    '- **按需领取**：需要额外观看广告、组队或重复刷取的奖励；先估算时间成本是否值得。',
    '- **谨慎对待**：需要先充值才能解锁的“免费福利”；限定时间内必须大量完成任务才能拿满的奖励；概率不透明或标注“随机”的高价礼包。',
    '',
    '## 8. 消费与福利健康提醒',
    '',
    '- 抽卡、随机礼包与保底规则请查看游戏内概率公示；不要把“下一次一定出”当作消费理由。',
    '- 月卡 / 订阅类福利通常需要连续登录才能达到宣传中的总价值，先确认自己能否稳定游玩。',
    '- 设置每月娱乐预算与游戏时间上限；未成年人应遵循实名、防沉迷、消费限额与家长监护要求。',
    '- 如奖励描述与游戏内不符，以游戏内规则与官方客服的解释为准，并保留相关页面证据。',
    '',
    '## 9. 还没确认的三件事',
    '',
    '1. 具体福利的**数量、概率、领取条件与截止时间**。',
    '2. 包内命中的系统是否已经在当前版本开放，还是只存在测试配置。',
    '3. 不同平台、地区、账号类型是否享有相同福利。',
    '',
    evidenceAppendix(ctx, skill),
  ].join('\n')
}
