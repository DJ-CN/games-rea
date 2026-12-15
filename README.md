# 游戏REA · Games REA

> 在 DeepSeek Harness 左侧菜单里，把 APK / IPA 游戏包交给开源 **REA** 拆开，并按四个专属 Skill 生成玩法说明、适配人群、游戏福利、游戏爽点。

[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-0.3.0--rc.2-4b61e9)](#安装)
[![REA](https://img.shields.io/badge/REA-7.1.0-16a394)](https://github.com/morluto/rea)
[![License](https://img.shields.io/badge/license-MIT-2ea44f)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.2.2-6b5ce7)](https://github.com/DJ-CN/games-rea)

![游戏REA：把 APK/IPA 游戏包完整拆包，并按四个专属 Skill 生成四份说明文件](docs/preview.svg)

**插件 ID**：`games-rea` · **中文名**：游戏REA · **English name**：Games REA · **当前版本**：v0.2.2 · [GitHub 仓库](https://github.com/DJ-CN/games-rea)

游戏REA 是一个 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 插件：用开源反向工程工具包 [REA](https://github.com/morluto/rea) 清点并完整拆出 APK / IPA 内的常规文件，再根据你选择的游戏类型和包内静态线索，生成四份可直接阅读的 Markdown 说明文件。它不会运行游戏，也不会调用外部大模型来“猜”内容。

> 本项目是社区项目，不是 DeepSeek 或 REA 维护者的官方产品。请只分析你拥有或获授权分析的游戏包。

## 功能

- **上传 APK / IPA 或输入 URL**：拖放、文件选择或 `http(s)` 链接；单个游戏包上限 8 GB。
- **完整拆包**：先执行 `rea inspect-artifact` 清点条目，再执行 `rea extract-artifact` 拆出所有常规文件，并校验 extraction coverage 与输出目录隔离。
- **大小写冲突安全拆包**：遇到 `res/UO.xml` 与 `res/uo.xml` 这类在 macOS / Windows 大小写不敏感文件系统上会冲突的路径时，自动切换为分批 REA 提取；两份内容都保留，并生成明确的路径映射，不再在拆包半途失败。
- **游戏类型多选**：内置 24 个主流类型和 1 个「综合 / 通用」类型，按「角色与叙事 / 对战与策略 / 经营与生存 / 休闲与社交 / 通用」分组，可同时选择多个类型；首个选中的类型为主基线，其余作为补充。类型只是通用分析视角，不代表某款作品必然拥有其中列出的玩法、系统或收费模式。
- **说明文件多选**：玩法说明、适配人群、游戏福利、游戏爽点，默认全选，可按需勾选。
- **保存路径**：输入路径或使用 DSH 文件夹选择器。每次任务在所选目录内创建新的成果文件夹，不覆盖旧结果。
- **真实进度与进程**：进度按下载 / 准备、REA 检查、REA 拆包、分析、生成、校验推进；拆包期间显示实际写入的文件数与字节数。界面同时显示 REA 子进程 PID、命令行、退出码和实时日志，支持取消任务。
- **成果操作**：完成后可以前往成果文件夹、打开拆包目录、打开各份说明、成果索引、REA 报告与完整日志。
- **任务记录**：右上角「任务记录」保留所有历史任务（含失败和取消），可回看进度、日志与成果，也可删除单条记录；删除只移除任务记录和日志，不删除成果文件夹与上传的游戏包。运行中的任务需先取消并等待停止。
- **REA 更新**：检查 npm 上的 `rea-agents@latest`，下载后按完整性摘要做 SHA-512 校验，再安装并启用；旧版本目录保留。
- **游戏REA 插件更新**：「更新与版本」弹窗同时检查插件自身。注册表安装交给 DSH `pluginManager` 更新；本地 Git 链接在确认工作区干净后快进到上游提交并重新加载。运行中的 REA 任务会阻止插件更新。

## 安装

**要求**：DeepSeek Harness `^0.3.0-rc.2`。插件本身是纯 ESM，无构建步骤、无第三方运行时依赖；REA 7.1.0 及其依赖已放在 [`vendor/rea-agents-7.1.0.tgz`](vendor/rea-agents-7.1.0.tgz) 中，无需另外安装 REA。

1. 将本仓库克隆或下载到本地目录，例如：

   ```bash
   git clone https://github.com/DJ-CN/games-rea.git games-rea
   ```

2. 在 DeepSeek Harness 中打开 **插件（Plugins）→ 添加插件（Add plugin）**。
3. 选择本目录（含 `package.json` 的 `games-rea` 目录）安装并启用。
4. 左侧菜单出现 **游戏REA** 后，点击进入。

首次打开时，Host 会把随包的 REA 解包到插件数据目录并完成自检（约 230 MB）：

```text
$DSH_HOME/plugin-data/games-rea/engine/versions/7.1.0/
```

## 使用

1. 点击左侧菜单的 **游戏REA**。
2. **01 游戏包**：上传 `.apk` / `.ipa`，或切换到「输入 URL」粘贴下载地址。
3. **02 游戏类型**：选择一个或多个类型（多选）；首个勾选的类型作为主基线，其余类型作为补充。
4. **03 额外说明文件**：默认全选；按需取消不想生成的文档。
5. **04 保存路径**：输入目录，或点击「选择文件夹…」；默认是 `~/Documents/Games REA`。
6. 点击 **立即开始**。进度、阶段、REA 进程和日志会在页面下方实时显示。
7. 任务完成后点击 **前往文件夹**。右上角 **任务记录** 可回看所有任务，记录右侧的删除按钮可移除单条历史记录；**REA v… · 更新** 打开「更新与版本」弹窗。

## 输出结构

每次任务在所选目录内创建独立文件夹：

```text
<游戏名>-YYYYMMDD-HHmmss/
├── unpacked/                 # REA 拆出的常规文件（原字节）
├── 玩法说明.md               # 选中时生成
├── 适配人群.md               # 选中时生成
├── 游戏福利.md               # 选中时生成
├── 游戏爽点.md               # 选中时生成
├── README.md                 # 本次成果索引
├── REA报告.json              # 机器可读的任务、证据与文件统计
├── REA任务日志.log           # 完整执行日志
└── REA证据/
    ├── inspect.json          # rea inspect-artifact 的完整 Evidence
    ├── extract.json          # 直接拆包时：rea extract-artifact 的完整 Evidence
    ├── extract-summary.json  # 仅在大小写冲突时：分批拆包的汇总与批次索引
    ├── extract-parts/        # 仅在大小写冲突时：每批 rea extract-artifact Evidence
    ├── case-collision-map.json # 仅在大小写冲突时：原路径 → 保存路径
    └── plist.json            # iOS 包的 rea inspect-plist Evidence（如有）
```

`REA证据/` 与 `REA报告.json` 保留了实际使用的命令、清单、覆盖状态和限制，可用于复核生成结果。

### 文件名大小写冲突怎么办

macOS（默认 APFS）和 Windows 文件系统通常不区分大小写，同一个目录不能同时存放 `res/UO.xml` 和 `res/uo.xml`。REA 会安全拒绝这种直接写入，而不是覆盖其中一个文件。

游戏REA 会在调用 REA 前根据 `inspect-artifact` 清单检测这类冲突（同时检测仅大小写不同的目录前缀）。一旦发现：

1. 未受影响的文件继续由 REA 提取并保持原路径；
2. 冲突文件按「同一批不会出现大小写冲突」分组，逐批调用 `rea extract-artifact --occurrence-id`；
3. 冲突文件安全写入 `unpacked/__case_collisions__/batch-N/<原路径>`，内容按 REA 清单里的 SHA-256 校验；
4. `REA证据/case-collision-map.json` 逐项记录 `occurrenceId / originalPath / savedPath / sha256 / bytes / batch`；`REA证据/extract-parts/` 保留每一批的原始 REA Evidence。

实际测试的 6187 个文件全部成功提取（其中 28 个冲突文件分布在 `unpacked/__case_collisions__/batch-1`、`batch-2`，原始路径不冲突的 6159 个文件保持原路径）。界面会在完成时显示提示和「查看冲突路径映射」按钮，成果 `README.md` 也会说明同样的事实。

## 四个 Skill

四份说明文件各有对应 Skill。Skill 正文在 [`skills/`](skills/)；Host 加载插件时也会把它们注册到 DSH 的全局 Skill 注册表，Agent 可以用普通 `skill` 工具加载。文档由任务中的确定性生成器**按 Skill 的步骤和质量门槛**产生。

| Skill | 输出文件 | 覆盖内容 |
| --- | --- | --- |
| `games-rea-gameplay` | `玩法说明.md` | 核心循环、通用玩法框架、成长系统、新手路径与证据边界 |
| `games-rea-audience` | `适配人群.md` | 首选 / 次选 / 延展受众、动机匹配、谨慎人群、场景与触达建议 |
| `games-rea-benefits` | `游戏福利.md` | 通用福利与回访核对、可选的新手路线、消费提醒（按实际商业模式取舍） |
| `games-rea-thrills` | `游戏爽点.md` | 核心爽感、20 维通用爽点雷达、情绪曲线、反馈语言与验证清单 |

文档采用 **「类型基线 + 包内证据」** 双层写法：

- **类型基线**：按所选游戏类型列出该类型常见的模式族、受众、福利类别与爽点维度。
- **包内证据**：从 REA 清单、文件名和可读文本（JSON / XML / TXT / CSV / Lua 等，限额抽样）中提取线索，并标注「已命中 / 未命中」、命中词和代表文件。
- **不编造事实**：不生成具体奖励数量、概率、活动日期、官方名称或伤害数值；不把类型基线写成已核实事实。
- **不绑定单一测试包**：类型档案与四个 Skill 是面向各类游戏的通用方法论，不来自某一款测试 APK。生成时分清「通用基线 / 包内线索 / 未确认 / 不适用」，不预设每款游戏都有战斗、关卡、每日任务、抽卡、排行或付费。
- **边界**：不运行 APK / IPA，不解密或绕过受保护资源。IPA 的 `Info.plist` 由 `rea inspect-plist` 解析；APK 的二进制 AXML / 资源表深度解码取决于本机是否按 REA 文档配置了 JADX / Apktool 等可选依赖。

## 实现说明

```mermaid
flowchart LR
  UI["DSH 左侧菜单 · 游戏REA"] --> API["本地 Host API<br/>auth: required"]
  API --> T["TaskManager"]
  T --> I["rea inspect-artifact"]
  I --> E["rea extract-artifact"]
  E --> P["包内文本与 plist 分析"]
  P --> S["四个 Skill 文档生成器"]
  S --> O["成果目录"]
```

- **Host 插件**（`index.js`、`lib/`）：任务存储、REA 引擎管理、API 路由、子进程执行、文档生成。
- **Client 插件**（`client.js`）：注册 `sidebar.panellist` 的「游戏REA」入口和 `main` 页面，使用 DSH 主题 token 与同源 API。
- **REA 集成**：`rea inspect-artifact` → `rea extract-artifact` →（IPA）`rea inspect-plist`。REA 7.1.0 来自 npm 包 [`rea-agents`](https://www.npmjs.com/package/rea-agents)。
- **任务记录**：任务、日志和上传记录保存在插件数据目录，重载或重新启用插件后仍可读取。删除历史记录只移除任务 JSON 与日志，成果目录与上传缓存仍保留。
- **无外部分析服务**：说明文件由本地确定性生成器产生，不会把游戏包或文档内容发送给模型服务。

## 数据、网络与隐私

| 项目 | 行为 |
| --- | --- |
| 数据目录 | `$DSH_HOME/plugin-data/games-rea`（默认 `~/.dsh/plugin-data/games-rea`） |
| 上传的游戏包 | 仅保存在本机数据目录的 `uploads/`，任务结束后保留供记录回看 |
| 任务、日志、REA 版本 | 保存在本机数据目录；禁用或卸载插件不会自动删除 |
| 删除历史记录 | 只删除任务 JSON 与日志；`unpacked/`、生成的文档和上传缓存不删除，交给你通过系统文件管理器自行清理 |
| 遥测 | 本插件不收集、不上报遥测 |
| 外部请求 | ① 下载你输入的 URL；② 打开「更新与版本」时访问 npm registry 的 `rea-agents`；③ 检查游戏REA 插件更新时查询 DSH 插件管理器的 registry，或对本地 Git 链接执行 `git fetch` |
| API 认证 | `/plugins/games-rea/api/*` 需要 DSH owner 认证；仅 `/plugins/games-rea/api/health` 匿名返回插件版本与 REA 就绪状态 |
| 凭据 | 插件不需要也不保存 API key、token 或账号信息 |

- 设置 `GAMES_REA_DATA_DIR` 可以将插件数据重定向到独立目录（适合测试）。
- 想彻底清除数据，请停止 DSH 后删除上述数据目录。
- 提交 Issue 或 PR 时，请不要附上真实 API key、私有游戏包、含账号信息的截图或本机绝对路径。

安全披露方式见 [SECURITY.md](SECURITY.md)。

## 更新 REA

打开右上角 **REA v… · 更新**：

1. 从 npm registry 读取 `rea-agents@latest`；
2. 下载 tarball 并用 `dist.integrity` 的 SHA-512 摘要校验；
3. 在版本隔离目录内解包、确认 `rea-agents` 名称与版本，再通过 `--version` 自检；
4. 切换 `engine/current.json`，旧版本目录保留不删除。

更新前要求当前没有正在运行的 REA 任务。随插件附带的 `vendor/rea-agents-7.1.0.tgz` 用于首次离线初始化：

- SHA-256：`a5df17c007fd6a85072a368c9b944f57699185909cdeee690d0ba274cbebf439`
- 与 npm registry 的 `sha512-` 完整性摘要核对一致。

## 更新游戏REA 插件

打开右上角「更新与版本」时也会检查游戏REA 插件自身：

1. **DSH 插件管理器安装的注册表版本**：调用 `pluginManager.listVersions('games-rea')`，选择兼容的新版本；点击更新后由 `pluginManager.updateBundle()` 负责替换、校验与回滚。
2. **本地 Git 链接（`link:`）安装**：执行 `git fetch` 比较当前分支和上游；仅当工作区没有未提交修改、本地没有领先提交时，使用 `git merge --ff-only @{u}` 快进，再让 DSH 重新加载插件。
3. 非 Git 的本地目录链接、固定提交的 Git 安装等其它方式会提示改用「打开插件管理」。

更新插件前要求当前没有正在运行的 REA 任务（重新加载会结束任务）。更新不会删除任务记录、上传缓存或已安装的 REA 内核。插件页面上的 **打开插件管理** 仍可直接跳到 DSH 插件管理器。

## 开发与测试

无构建步骤。脚本使用 DeepSeek Harness 自带的 Node 运行时即可：

```bash
# 在 DSH Desktop 的 shell 中
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/smoke.mjs /path/to/your/Game.apk rpg /tmp/games-rea-out
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/api-smoke.mjs /path/to/your/Game.ipa
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/collision-smoke.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/history-delete.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/plugin-update.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" test/multi-type-smoke.mjs
```

- `test/smoke.mjs`：真实 upload → REA `inspect-artifact` → `extract-artifact` → 分析 → 四份 Skill 文档 → README / 报告。
- `test/api-smoke.mjs`：HTTP API 的流式 upload、任务创建与轮询、成果打开、路径穿越拒绝。
- `test/collision-smoke.mjs`：用仓库内 1.4 KB 的合成 APK（包含 `res/UO.xml` / `res/uo.xml`、仅大小写不同的目录前缀等）验证冲突检测、分批 REA 提取、字节哈希与路径映射。
- `test/history-delete.mjs`：不依赖真实游戏包，验证历史记录删除只清任务记录与日志，成果文件和上传包保留，运行中任务拒绝删除，重复删除返回 404。
- `test/plugin-update.mjs`：不联网，用临时 Git 仓库和假的 DSH 插件管理器验证本地链接的快进、脏工作区阻止更新，以及注册表更新交给 `pluginManager` 的流程。
- `test/multi-type-smoke.mjs`：用合成 APK 验证多选游戏类型（`gameTypeIds`）的请求校验、去重、任务字段、报告字段，以及四份文档的多类型合并说明。
- 测试需要一个**你有权分析的 APK 或 IPA**；仓库不附带第三方游戏包。
- 测试默认把临时数据写到 `/tmp/games-rea-*`；可用 `GAMES_REA_DATA_DIR` 指定独立数据目录。
- 也可以直接用 Node 24 执行（REA 7.1.0 的运行时要求见 REA 文档）；`ELECTRON_RUN_AS_NODE=1` 只针对 DSH Desktop 的 Electron Node。

目录速览：

```text
games-rea/
├── index.js              # Host 入口：API / 任务 / 技能注册
├── client.js             # 浏览器页面与样式
├── CHANGELOG.md          # 版本更新说明
├── lib/
│   ├── engine.js         # REA 版本、首次解包、更新与 SHA-512 校验
│   ├── tasks.js          # 任务执行、真实进度、日志、产物与报告
│   ├── analyzer.js       # 包内线索分析与类型/元数据提取
│   ├── api.js            # 本地受认证 API
│   ├── store.js          # 持久化任务记录
│   ├── case-collisions.js # 大小写/Unicode 路径冲突规划
│   ├── plugin-update.js  # 游戏REA 插件自身的更新检查与 DSH 重载
│   ├── game-types.js     # 24 个主流类型 + 综合 / 通用类型与编辑基线
│   └── docs/             # 四份说明文件生成器
├── skills/               # 四个可加载的 SKILL.md
├── vendor/               # 随包的 REA 7.1.0 及上游许可
├── docs/                 # 插件详情预览图
└── test/                 # 无界面冒烟测试
```

## 已知边界

- 拆包是对 APK / IPA 的 ZIP 常规条目的安全提取，不会执行游戏、不会破解加密容器，也不能保证对厂商自定义加壳 / 加密资源的解析。
- 说明文件是「所选类型基线 + 包内可读线索」的编辑性整理，**不是对游戏运行效果的验证**，也不是官方公告或专业投资 / 医疗建议；具体数值、概率、活动时间与名称请以游戏内为准。
- 类型基线中「未命中」的方向是完整的核对清单，不代表游戏实际提供该玩法；「已命中」也只表示静态线索存在。
- REA 的更多 Android 深度分析能力取决于你是否按 REA 文档配置了 JADX（JAR + JDK）或 Apktool。未配置时仍可完成 APK 清单、完整提取与可读文本分析。
- 当前验证环境：macOS、DeepSeek Harness 0.3.0-rc.2、REA 7.1.0；其他平台请以 REA 的支持范围为准。

## 版本记录

### v0.2.2 — 2026-12-15

- 游戏类型由单选改为**多选**：可同时选择多个类型，保留选择顺序；首个类型作为主基线，其余所选类型作为补充。
- 任务接口新增 `gameTypeIds` 数组并继续兼容旧的 `gameTypeId`；任务摘要、进度页、历史记录与 `REA报告.json` 都记录全部所选类型。
- 文档生成器合并多个类型的模式、系统、爽点与受众候选并去重；仍然全部标注为类型基线，不代表本作实测事实。

### v0.2.1 — 2026-12-15

- 游戏类型与四个 Skill 通用化：24 个主流类型 + 新增「综合 / 通用」类型，共 25 个通用视角；类型仅作分析基线，不预设每款游戏有战斗、抽卡、每日任务或付费。
- 福利检查表改为可裁剪的候选框架并补充「内容扩展 / 试玩」；爽点雷达从 16 维扩展为 20 维，加入解谜、策略、建造经营与合作维度。
- 分析器、文档生成器、类型选择处提示与 README 同步更新；25 个类型 × 4 个生成器共 100 份文档通过生成校验。

完整变更说明见 [CHANGELOG.md](CHANGELOG.md)。

### v0.2.0 — 2026-12-15

- 新增游戏REA 插件自身更新：检查更新弹窗同时检查插件版本；注册表安装通过 DSH `pluginManager` 更新，本地 Git 链接在干净工作区快进到上游提交后重新加载，运行中的 REA 任务会阻止插件更新。
- 补充 `package.json` 的仓库地址、问题反馈与主页元数据。
- README 使用真实仓库地址和克隆命令，并补充版本徽章与版本记录。

### v0.1.0 — 2026-12-15

- 首个版本：REA 完整拆包、大小写冲突安全拆包、游戏类型基线、四份 Skill 说明文档、任务历史记录与删除、REA 内核更新。

## 许可与致谢

- 游戏REA 插件代码：[MIT License](LICENSE)。
- [REA / morluto/rea](https://github.com/morluto/rea)：MIT；第三方组件的许可与声明见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)、[`vendor/REA-LICENSE.txt`](vendor/REA-LICENSE.txt) 和 [`vendor/REA-THIRD_PARTY_NOTICES.md`](vendor/REA-THIRD_PARTY_NOTICES.md)。
- 感谢 REA 项目把复杂的逆向分析工具整理成可被 Agent 调用的开源基础设施。

欢迎提 Issue 和 Pull Request；提交前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。
