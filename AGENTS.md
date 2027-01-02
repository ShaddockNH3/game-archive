# AGENTS.md — game-archive 代理协作手册

给接手这个仓库的人 / Agent 看的操作手册。用户向说明见 [README.md](README.md)，两份冲突时以本文件为准并回头修正 README。

一句话：这是一个**收录 3511 份「不太对劲」的离线单文件小游戏**的档案库（第一季正卷 001–2501 共 2500 份 + 续卷第一波 2502–3501 共 1000 份 + 读者投稿加页 3502 共 1 份 + 读者弱智加页 3503–3507 共 5 份 + 读者神人加页 3508–3512 共 5 份），纯原生 HTML/CSS/JS，零运行时依赖，双击 `index.html` 就能玩。

---

## 1. 红线（不可违反）

1. **扩充走「续卷」这套规矩。** 2027-01-01 主人拍板开第二季续卷：**001–2501 封卷为第一季正卷**（2500 份，只缺 019），**2502 起接续卷**（2501 隐藏结局那句「2502 号，请下一位来写」就是接口）。续卷按波次滚动，终局目标 12,501（续卷共 10,000 份），每波约 1000 份 = 15 个主题批次（每批 62–67 份），批次号接在 `40` 后面顺延（续卷第一波是 `41`–`55`；`56` 是读者投稿加页《多出来的一页》3502，只此 1 份；`57` 是读者「弱智加页」3503–3507，共 5 份；`58` 是读者「神人加页」3508–3512，共 5 份；下一波从 `59` 起、编号从 3513 起）。每加一波必须同步：`archive.json` 的 `batch`/`theme`、首页 lead 的「三千五百一十一份」与「001–3512 只少 019」、README 主题表与类别统计、`hallindex` 测试的批次数（当前 60）、E2E 冒烟分片（当前 `new15`–`new24`）、以及全库标题 / slug / 标语的唯一性。`check.js` 的批次覆盖校验已按最大编号动态计算，不用手改上限。
2. **`archive.json` 是唯一事实来源。** 改完必须执行 `node tools/build-archive.js` 重新生成 `archive.js`（`file://` 下不能 `fetch`，大厅靠 `<script src="./archive.js">` 注入数据）。`tools/check.js` 会查两者是否同步。
3. **单文件、零外链、`file://` 可玩。** 每份游戏只有一个 `index.html`，目录里**不许多余文件**；不许引 CDN、字体、图片、`fetch`/`XHR`/`importScripts`。唯一例外是根 `index.html` 里的 `workbuddy-analytics` 异步统计脚本（`check.js` 已放行，别照抄进游戏）。
4. **没有占位。** 游戏里不许出现 TODO / FIXME / 占位符 / lorem ipsum；`check-new.js` 会拦。
5. **改完必须实跑验证。** 至少 `node tools/check.js` + 受影响的 E2E 分片；不许只凭读代码宣布完成。难度/关卡改动要写/跑解算器或真通关测试（见 §10 的 2489 教训）。
6. **提交规范。** Conventional Commits + 中文简述（`feat:` / `fix:` / `docs:` / `refactor:` / `chore:`），**必须带 SSH 签名**，不许 `--no-gpg-sign` 绕过。详见 §11。
7. **不删 `.workbuddy` 等工具目录，不改与任务无关的文件，不顺手格式化。**
8. **线上发布要当轮明确同意。** `workbuddy_sites_deploy` 重发托管副本前先得到用户同意（见 §11）。

---

## 2. 目录与职责

```text
game-archive/
├── index.html            大厅：卡片墙、搜索、类别/主题/进度筛选、排序、随机一份、返回定位、彩蛋
├── archive.json          唯一事实来源：3511 条目录（no/slug/path/title/tagline/category/batch/theme/status/fragment）
├── archive.js            由 archive.json 自动生成，勿手改
├── games/<no>-<slug>/index.html   3511 份游戏（<no> 为 3 位补零，1000 起为 4 位）
├── basement/index.html   隐藏页「地下室」：18 个柜子 + 019 号柜，不列入 archive.json
├── README.md             用户向文档：玩法、档案清单、主题批次表、配置、测试命令、已知问题
├── AGENTS.md             本文件
└── tools/
    ├── build-archive.js  archive.json → archive.js（同时校验编号/slug/path 一致性）
    ├── check.js          全库静态体检（毫秒级~秒级，每次改完必跑）
    ├── check-new.js      新增档案（110–3512）专项体检 + 可选无头 Chrome 冒烟（续卷 1000 份约 4 分钟，全量 110–3512 约 13 分钟）
    └── e2e/
        ├── cdp.js        极简 CDP 封装：open(url,w,h) / evaluate / shot / close / done
        ├── lib.js        makeChk() 断言器 + chkErrors()
        ├── run.js        总入口：140 个用例，每个用例独立起无头 Chrome
        └── tests/*.js    108 个单测（001–109）+ new1–new14 批量冒烟 + 大厅/地下室/手机/真通关
```

规模参考：`games/` 共约 30.6 MB，单文件中位 12.8 KB（最小 6.1 KB、最大 67.6 KB）；`archive.js` 约 1.05 MB。

---

## 3. 数据模型：archive.json

顶层 `{ "games": [ ... ] }`，按 `no` 升序排列。每条字段固定顺序：

| 字段 | 说明 |
| --- | --- |
| `no` | 编号字符串。001–999 三位补零；1000–3502 四位不补零。**019 不存在** |
| `slug` | kebab-case 唯一英文短名，如 `hourglass-maze` |
| `path` | `games/<no>-<slug>/index.html`，必须与目录名一致 |
| `title` | 中文标题，全库唯一 |
| `tagline` | 一句话标语（均长约 37 字），全库搜索索引包含它 |
| `category` | 5 选 1：`ad`(387) / `puzzle`(1340) / `mystery`(493) / `meta`(279) / `classic`(1012) |
| `batch` | 主题批次键：`main` / `early` / `"01"`…`"40"` |
| `theme` | 该批主题名（中文） |
| `status` | 当前全部为 `"done"`；未完成条目用其它值且大厅显示为锁定卡 |
| `fragment` | 异常编号，见下 |

### 3.1 60 个主题批次（`batch` 与 `theme`）

```text
main  001–018  主线             (18)
early 020–109  初批追加         (90)
01    110–169  数字与算术       (60)      02  170–229  文字与语言     (60)
03    230–289  几何与空间       (60)      04  290–349  物理与机关     (60)
05    350–409  反应与手速       (60)      06  410–469  记忆与观察     (60)
07    470–529  迷宫与路径       (60)      08  530–588  棋牌与策略     (59)
09    589–647  模拟经营         (59)      10  648–706  平台动作       (59)
11    707–765  消除与合成       (59)      12  766–824  怪谈叙事       (59)
13    825–883  软件界面梗       (59)      14  884–942  桌面玩具       (59)
15    943–1001 音乐与声音 + 终章 (59)     16  1002–1051 自然与生物    (50)
17    1052–1101 天文与气象      (50)      18  1102–1151 食物与厨房    (50)
19    1152–1201 身体与感官      (50)      20  1202–1251 化学与材料    (50)
21    1252–1301 体育与竞技      (50)      22  1302–1351 交通与出行    (50)
23    1352–1401 建筑与城市      (50)      24  1402–1451 手工与工艺    (50)
25    1452–1501 历史与民俗      (50)      26  1502–1568 海洋与渔港    (67)
27    1569–1635 岛屿与远航      (67)      28  1636–1702 森林与草木    (67)
29    1703–1769 农场与动物      (67)      30  1770–1836 机械与修理    (67)
31    1837–1903 电波与线路      (67)      32  1904–1970 旧书与档案馆  (67)
33    1971–2037 街边小吃与夜宵摊 (67)     34  2038–2104 游戏厅与街机  (67)
35    2105–2171 夜市与灯会      (67)      36  2172–2238 睡眠与梦境    (67)
37    2239–2305 旧照片与录像带  (67)      38  2306–2372 桌游与棋牌室  (67)
39    2373–2439 铁路与车站      (67)      40  2440–2501 时间与终章    (62)
41    2502–2568 地图与测绘      (67)      42  2569–2635 药房与诊室    (67)
43    2636–2702 邮局与投递      (67)      44  2703–2769 花园与温室    (67)
45    2770–2836 图书馆与书脊    (67)      46  2837–2903 剧场与幕后    (67)
47    2904–2970 修补与翻新      (67)      48  2971–3037 露营与山野    (67)
49    3038–3104 字谜与灯谜      (67)      50  3105–3171 面包与烘焙    (67)
51    3172–3238 糖果与零食柜    (67)      52  3239–3305 宠物与兽医    (67)
53    3306–3372 冰雪与寒带      (67)      54  3373–3439 沙漠与驼队    (67)
55    3440–3501 杂货与旧货铺    (62)
56    3502–3502 续卷 · 加页      (1)       ← 读者投稿（PR #1），改号自 2502
57    3503–3507 续卷 · 弱智加页   (5)       ← 读者投稿（PR #2），五份弱智小游戏
58    3508–3512 续卷 · 神人加页   (5)       ← 读者投稿（PR #3），五份神人小游戏
```

（`41`–`55` 是续卷第一波；`56` 是读者投稿加页，只 3502 一份；`57` 是读者「弱智加页」，3503–3507 共 5 份；`58` 是读者「神人加页」，3508–3512 共 5 份；下一波从 `59` 起继续接。）

**不变量**：同 `batch` 的 `theme` 必须一致且唯一；每批编号连续；合起来覆盖 001–3512（019 除外）；数字批次必须 `01`…`58` 无缺号（`check.js` 按数据里的最大编号动态检查，加波次后自动延伸）。以上全部由 `tools/check.js` 的 `checkThemes()` 校验，新增/改号后跑一遍就知道有没有漏。

### 3.2 FRAG（异常编号）规则

`'FRAG-' + String(Number(no)).padStart(2, '0')`，即去掉前导零、最少两位：

- 001–018 → `FRAG-01`…`FRAG-18`（两位）
- 020–099 → `FRAG-20`…`FRAG-99`（两位，不补第三位）
- 100–999 → `FRAG-100`…`FRAG-999`（三位）
- 1000–3512 → `FRAG-1000`…`FRAG-3512`（四位）

019 没有 FRAG（它不在目录里，对应地下室 `gameArchiveSelf`）。查重时别拿 `'FRAG-' + no` 硬拼。

---

## 4. 单份游戏的技术约定

一份游戏 = 一个 `games/<no>-<slug>/index.html`，内联 CSS + JS（原生，ES5 风格 IIFE `'use strict'` 居多，无构建）。

必有：

- `<meta charset="UTF-8">`、`<meta name="viewport" content="width=device-width, initial-scale=1">`
- 三个档案 meta：`ga:title`、`ga:tagline`、`ga:category`（与 archive.json 三项一致，`check-new.js` 会核对）
- 左上返回链接 `<a href="../../index.html">`；右上编号牌 `No.NNN / SLUG`
- 结局层 `id="overlay"`（显示时加 class `on`），内含 `.frag` 徽标（文案 `FRAG-NNN · 已收入`）；结局层里的 `#again` 等可重开
- 通关写 `localStorage.gameArchiveFrag` 数组（push 前查重），用 `try/catch` 包裹
- 110–3512（3403 份）还必须暴露 `window.__GA_FINISH = function(){...}`：**初始状态直接调用也必须能弹结局层并入库**（批量冒烟靠它）。001–109 原 108 份没有这个钩子，由各自单测驱动 UI 通关。
- **`__GA_FINISH` 只能给测试调用**：不得绑到 `onclick`/内联事件、`addEventListener('click'...)` 或键盘监听上（`check.js` 会拦）。正常结局走游戏自己的 `finish()`/`fill()` 逻辑。
- 体积 2800 B–60000 B；CSS 花括号配平；无乱码控制字符；`</html>` 结尾
- 视口 390px 宽与 1100px 宽都不得横向溢出（`overflow-x:hidden` 不是万能药，测试量 `documentElement.scrollWidth`）
- 初始加载与结局阶段无控制台报错

风格基线（照此写不会跑偏）：

- 暗色/暖色纸感底色 + 宋体标题（`"Songti SC", serif`）+ 等宽小字标签（`ui-monospace, Menlo`），内容区 `max-width` 约 410–470px
- 操作区按钮 `min-height:44px` 以上，`-webkit-tap-highlight-color: transparent`
- 音效用 WebAudio 合成（`AudioContext`/`webkitAudioContext`），必须 `try/catch`，无音频环境静默
- 状态存 `localStorage` 时要容错解析（损坏就当空数组）
- 主题可写「异常 / 档案室 / 019」的轻度元叙事，但别冒充别的编号；一个游戏只讲自己那一格的事

---

## 5. 大厅 `index.html` 结构

单文件，内联 CSS + 一个 IIFE 脚本。渲染 3511 张卡（约 3.1 万 DOM 节点），搜索/筛选是纯前端切 `hidden`；`archive.js` 约 1.5 MB。到 12,500 张卡时必须先做分批渲染/虚拟滚动（见 §10 后续）。

### 5.1 测试依赖的 DOM 钥匙（改名会炸测试，先 grep `tools/e2e/tests`）

| 选择器 / id | 用途 |
| --- | --- |
| `#q` | 搜索框（标题 / 编号 / slug / 标语 / 类别名 / 类别键 / 主题名 / batch / FRAG） |
| `.chip[data-cat]` | 类别按钮，**固定 6 个**：`all` `ad` `puzzle` `mystery` `meta` `classic`；测试断言 `.chip` 数量 = 6 |
| `#themeSel` | 主题批次下拉：`all` + 60 组；选项顺序 = archive.json 中首次出现顺序 |
| `#progSel` | 进度下拉：`all` / `todo`（未通关）/ `done`（已通关，看 `FRAG` 是否已收集） |
| `#sortSel` | 排序：`no`（默认，编号升序）/ `title`（`localeCompare('zh-Hans-CN')`）/ `cat`（ad→puzzle→mystery→meta→classic） |
| `#rand` | 随机一份；当前筛选内**优先未通关**，全通了才回退到全部；无结果时 `disabled` |
| `.card[data-no]` | 卡片；`hidden` 表示被筛掉；`done`/`locked` 状态；`recent` 返回定位高亮 |
| `#filterInfo` | 筛选行。默认 `hidden` 且 `textContent === ''`；有任一筛选/搜索时为 `筛选中：N / 3511 份 · …` |
| `#empty` / `#toast` / `#grid` / `#chips` | 空提示 / 提示条 / 卡片网格 / 类别按钮组 |
| `#secretModal` `#eggGrid` `#secretTitle` `#secretClose` | 彩蛋「后门」面板 |
| `#doneCount` `#fragCount` `#selfStat` `#doorHint` `#basementDoor` `#footInfo` `#footTip` `#footEgg` | 统计、暗门与页脚彩蛋 |

### 5.2 脚本内关键状态 / 函数（改之前先读全文，约 550 行）

- `cards[i] = { g, node, hay, done, has }`：`has` 会在 `syncFrags()` 里随 `localStorage` 更新
- `activeCat` / `activeTheme` / `activeProg` / `sortBy` 四个筛选状态
- `applyFilter()`：计算可见性、`visibleDone` / `visibleUndone`、筛选文案、`rand.disabled`、特殊暗号；`term === '彩蛋' || '后门'` 时开后门
- `applySort()`：取 `cards.slice()` 排序后把**已有的 `c.node`** 重新 `appendChild` 进 `#grid`（不要 `innerHTML` 重建，会丢状态/事件）
- `syncFrags()`：在 `focus` 与 `pageshow.persisted` 时对比 localStorage，更新 `c.has` 与 `.frag.got`，重绘统计；有进度筛选时重跑 `applyFilter()`
- `focusCard(no, fromCache)`：返回定位。目标被隐藏时会把搜索、类别、主题、进度**全部重置**、`applyFilter()`，然后 `scrollIntoView` + `.recent` 4.2s + toast「已回到 No.xxx」。靠 `?from=编号` / `#from-编号` / `sessionStorage.gameArchiveLastOpen` 触发
- `grid` 的 capture 点击监听写 `gameArchiveLastNo` 与 `gameArchiveLastOpen`（`{no,t}`）
- `paintCounts()`：统计、全库集齐页脚彩蛋、主线 18 份暗门判定（只看 `no <= 18`）、019 标记

**大厅初始状态不变量**（测试会断）：3511 张 `.card` 全部显示、6 个 `.chip`、`#filterInfo` 为空且 `hidden`、`#basementDoor` 隐藏（无主线进度时）、`localStorage` 为空时 `fragCount = "00"`。

### 5.3 彩蛋与隐藏内容

- 搜索暗号 `SPECIAL`：`019`（动态文案，看暗门开没开）、`鲸鱼`、`你自己`、`谁在看我`、`彩蛋`、`后门`。只有**完整词**命中，清空后 `filterInfo` 必须为空（测试会断）
- `彩蛋` / `后门`、Konami 码 `↑↑↓↓←→←→BA`、或「随便一份」900ms 内连点 3 次 → `#secretModal`，列出 60 个彩蛋档案（每批 4 份，`EGG_NOS` 常量，与 `hall-eggs.js` 中的 `EGG_NOS` **必须手工保持一致**）
- 标题连点 5 次 → 「有人在看」；页脚那句连点 3 次 → 追加一句；滚到最底 → 追加一句；全库 3511 个 FRAG 集齐 → 页脚改文案
- `localStorage`: `gameArchiveFrag`（数组）、`gameArchiveBasement`（数组，≤18）、`gameArchiveSelf`（`'1'` 表示 019 已归档）、`gameArchiveBackdoor`、`gameArchiveEggTitle`；`sessionStorage`: `gameArchiveLastOpen`、`gameArchiveLastNo`

### 5.4 地下室 `basement/index.html`

- 不在 archive.json、不参与搜索与统计；18 个柜子对应 001–018，打开一个记一个到 `gameArchiveBasement`
- 底部多一格 019 号柜：可「把我归档 / 再等等」，归档写 `gameArchiveSelf = '1'`，大厅顶部多出 `019 档案 · 你`
- 只有主线 001–018 全部集齐，大厅才出现暗门；020–3512 不参与暗门判定

---

## 6. 校验与测试体系

### 6.1 命令速查

```bash
node tools/build-archive.js            # 改完 archive.json 必跑
node tools/check.js                    # 全库静态体检（秒级）
node tools/check-new.js 110 3512       # 新增档案静态专项（含批次内相似度，较慢）
node tools/check-new.js 2489 2489      # 只看一份
node tools/check-new.js 2502 3512 --smoke   # 续卷 1000 份 + 加页 1 份 + 弱智加页 5 份 + 神人加页 5 份冒烟，约 4 分钟（--verbose 列明细）；全量 110–3512 约 13 分钟
node tools/e2e/run.js all              # 全量 140 用例，二十到三十分钟
node tools/e2e/run.js 005 017 new1     # 指定单测 / 分片
node tools/e2e/run.js hall hallfilter hallindex hallreturn hallegs realplay basement mobile
```

环境变量：`CHROME_PATH` / `GA_CHROME`（找 Chrome/Chromium）、`GA_E2E_SHOTS`（截图目录，默认系统临时目录 `game-archive-e2e`）、`GA_CDP_PORT`（仅单测直跑用，`run.js` 会忽略）。

### 6.2 `tools/check.js` 检查项

- `archive.js` 与 `archive.json` 同步
- 主题批次：`batch`/`theme` 必填、同批同名、批内编号连续、覆盖 001–max（除 019）、数字批次 01–max 连续
- 每份游戏：文件存在、`</html>` 结尾、无外链（放行 analytics）、内联脚本语法、CSS 花括号配平、无乱码、**`__GA_FINISH` 未被绑到内联事件/点击/键盘监听**
- `index.html` 与 `basement/index.html` 同样查结尾/外链/语法/配平
- 全目录 html/js/json/md 无 U+FFFD

### 6.3 `tools/check-new.js` 检查项与局限

- 目录命名 `NNN-slug`、目录内只有 `index.html`、体积 2800–60000 B、meta 三项齐全且与 archive 一致、`ga:category` 合法、无外链、无 `fetch`/`XHR`/`importScripts`、无乱码、无 TODO/占位
- 结局约定：`window.__GA_FINISH`、写 `gameArchiveFrag`、出现 `FRAG-<no>`、`id="overlay"`、`.frag`、返回链接 `../../index.html`
- 内联脚本语法、CSS 配平、`<body>`
- 批次内脚本相似度：14 字符 shingle 的 Jaccard ≥ 0.42 报「疑似换皮」（**只在传入的 from–to 范围内两两比，不跨批**；全库跨批近重复也没发现过）
- `--smoke`：在同一个无头 Chrome 标签里逐份打开（390 宽）→ 检查加载/无报错/无横向溢出/有钩子 → **直接调用 `__GA_FINISH()`** → 断言结局层出现、`FRAG-<no>` 入库、有返回链接
- **局限**：冒烟只能证明结局层与入库正常，**证明不了谜题有解、胜负可达**。真可玩性靠 `realplay` 抽检与人工/解算器。

### 6.4 E2E 用例清单（`tools/e2e/run.js` 的 `CASES`，共 140）

- `001`–`109`（108 个）：原 108 份逐份单测，全流程自动通关（BFS/DFS 找解、像素读门、按 `data-seq` 复现序列、压缩 `setTimeout` 等），断言 `FRAG` 入库。缺 019（隐藏）
- `new1`–`new14`（14 个）：110–2501 共 2392 份分 14 片批量冒烟（每片 100–233 份，复用同一个页面逐份 `Page.navigate`；分片边界写在各自 `newN.js` 的 `run(from, to, tag)` 调用里，`new14` 是 2402–2501，`_newbulk.js` 是公共逻辑，每片单跑 240s 上限）
- `new15`–`new21`（7 个）：续卷 2502–3501 共 1000 份分 7 片（6 片各 150 份 + `new21` 3402–3501 共 100 份），同一套冒烟逻辑
- `new22`（1 个）：3502 读者加页单份冒烟，同一套逻辑
- `new23`（1 个）：3503–3507 读者弱智加页 5 份冒烟，同一套逻辑
- `new24`（1 个）：3508–3512 读者神人加页 5 份冒烟，同一套逻辑
- `hall`：卡片数 3511 / 全部 done / 统计 / 暗门逻辑（主线 18 份才开）/ 019 标记 / 页脚
- `hallfilter`：搜索、6 类别按钮、空结果、随机跳转
- `hallindex`：主题下拉（`all` + 60 批，其中断言批次数 60）、主题计数、主题+类别叠加、进度筛选、排序三种、定位清筛选、随机优先未通关
- `hallreturn`：从档案退回定位、`?from=`/`#from-`、bfcache
- `hallegs`：搜索暗号、彩蛋清单 60 项、Konami、连点标题/页脚、清空后 `filterInfo` 为空
- `realplay`：**不调 `__GA_FINISH`**、纯点击/键盘真通关抽检 8 份（110、1001、1458、1502、2408、2489、2501、3502），进入页面后把 `window.__GA_FINISH` 换成只记 `__CHEAT_CALLED` 的空壳
- `basement`：18 柜 → 019 号柜 → 归档结局
- `mobile`：390×844，大厅 + 地下室 + 001–109 全量 + 新增每 25 份抽 1 份（约 2 分钟）

用例写法：`tests/xxx.js` 里 `const { open, BASE, ROOT, sleep, done } = require('../cdp'); const { makeChk, chkErrors } = require('../lib');`，`chk(cond, 名称, 细节)`，最后 `console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' xxx'); done(chk.ok() ? 0 : 1);`。页面报错用 `chkErrors(chk, p)`。

---

## 7. 常见任务流程（Recipes）

### A. 修改/新增一份游戏

1. 新建 `games/<no>-<slug>/index.html`（或改已有文件），对照 §4 自检
2. 在 `archive.json` 对应位置插入条目，**必须带正确的 `batch` 与 `theme`**（对照 §3.1 范围；编号必须落在该批连续区间里，否则 `check.js` 会报不连续）
3. `node tools/build-archive.js && node tools/check.js`
4. `node tools/check-new.js <no> <no>`（静态）；`node tools/check-new.js <no> <no> --smoke`（冒烟，一份也就几秒）
5. 如果动了难度/关卡：写解算器或至少手工验一遍；在 `tools/e2e/tests/realplay.js` 给它补一条真通关（非必须但推荐）
6. 如涉及新批次/主题，同步 README 的主题表与份数统计，以及 `hallindex.js` 里的批次数断言与 `index.html` 首页 lead 的份数文字。**续卷加波次时先读红线 1**（批次号顺延、首页文案、E2E 分片、全库唯一性都要一起改）

### B. 改大厅

- 只加功能：新控件先确认不破坏 `.chip` 数量、默认 `filterInfo` 为空且 hidden、点击卡片仍写 `sessionStorage`
- 新筛选状态必须：① `applyFilter()` 里参与判定；② `focusCard()` 的重置里清掉；③ `syncFrags()` 若受影响要重跑 `applyFilter()`；④ 清空后 `filterInfo.hidden === true && textContent === ''`
- 排序不要 `innerHTML` 重建，重挂已有节点
- 改完跑 `node tools/e2e/run.js hall hallfilter hallindex hallreturn hallegs mobile`，并 `node tools/check.js`（语法/配平）

### C. 修游戏 bug

1. 先定位是否属于「冒烟测不到」的类型（关卡无解、胜负判定写反、死循环）
2. 最小修改，不要重写整份；保持 meta、FRAG、钩子、返回链接不变
3. 复跑 `check.js` + `check-new.js <no> <no> --smoke` + 若有真通关用例跑 `realplay`；修改若触动批次内相似度（几乎不可能）留意 `check-new` 的相似度报错

### D. 新增 E2E 用例

1. 在 `tools/e2e/tests/` 建文件，照 §6.4 模板；每个用例自己 `open()` 起独立 Chrome，自己清 storage
2. 在 `run.js` 的 `CASES` 数组注册 `['key', 'file.js', '中文说明']`（顺序影响 `all` 的耗时分布）
3. 预算是 240s/用例；页面多时共享一个标签 `Page.navigate`（参考 `_newbulk.js`）

---

## 8. 已知坑与历史教训

- **`file://` 不能 `fetch`**：任何数据注入走 `<script>`；`archive.js` 是生成物
- **冒烟不等于可玩**：`realplay` 上线第一天就抓到 **2489《沙漏迷宫》第一关无解**（右侧目标在墙后、沙袋永远推不到；因为冒烟只调 `__GA_FINISH` 所以一直绿）。修复：`'#T.#.T#'` → `'#T.#T.#'`（目标 (5,4)→(4,4)）。**写推箱/迷宫/点灯类关卡务必用 BFS 验证可解**；改完重算三关
- **`check-new` 相似度只比批次内**（传入的 from–to），跨批换皮检测不到（2027-01-01 全库 minhash 抽查结果为 0，但脚本本身不查）
- **用例易 flaky 的两类**：① 页面用 `rAF` 加 class 的断言要按帧轮询，不能固定 `wait(60)`；② 随机掉落的断言要容错补步（见原 024 / 017 的处理）
- **`_newbulk` 超时会吞掉卡点**：若某分片 240s 超时，对那一段用 `check-new --smoke` 分段定位（历史坑：某游戏 `for(...k--...)` 在 minimal 长度不变时原地死循环）
- **`.card` 事件**：卡片点击靠 `#grid` 捕获阶段委托（读 `data-no`），别在卡片上 `stopPropagation`
- **大厅一次渲染 3511 卡**（已知、可接受）；想优化时别破坏「所有卡一开始就在 DOM 里」的测试假设（`document.querySelectorAll('.card').length === ALL.length`）。续卷继续加到 12,500 之前必须先上分批/虚拟渲染并同步改测试
- **`total + 1`**：集齐彩蛋文案用了 `total + 1`；首页 lead 的「三千五百一十一份」「001–3512 只少一个 019」是硬编码文字，增删编号要一起改
- **读者 PR #1（2502《多出来的一页》）**：原稿按 2500 份时的 main 写成 2502 号，合入时 2502 已被续卷第一波占用 → 改号 3502、单列批次 56，并把三章数目题（目录卡、两段清样、最后一帖页码）全部改写为 3501 份口径。合并用 `git merge -s ours pr-1` 只登记合并关系，内容整合放在紧随其后的 feat 提交里；PR 的 fork 是旧版，别再直接拿它的 archive.json / README / index.html。
- **读者 PR #2（弱智加页 3503–3507，批次 57）**：五份「弱智小游戏」（`ad` 落手无悔 / `classic` 它说数到十 / `puzzle` 找规律，出题人说了算 / `meta` 它把「不」字吃了 / `mystery` 小智没有听错），由 5 个 subagent 在独立 worktree 并行写成。五个种子全都与旧档撞过概念（059 猜拳、3030 熊回头、037 我已阅读与同意、855 请描述您的问题、113 等找规律），作者各自把规则反过来或换了机关才落地；合并时全库标题/slug/标语唯一性扫描通过。每份另带一份真实点击通关脚本（57/116/118/128/55 条断言），但没并进 `realplay`。
- **读者 PR #3（神人加页 3508–3512，批次 58）**：五份「神人小游戏」（`ad` 甲方说再改改 / `classic` 阿姨今天手不抖 / `puzzle` 六人群里五个复读机 / `mystery` 楼上那个神人 / `meta` 神人收容档案），同样由 5 个 subagent 在独立 worktree 并行写成。口味从「弱智规则」换成「神人人物」：神人甲方、手不抖的食堂阿姨、偷改字的群友、半夜弄出怪声的楼上邻居、网上各种奇葩；各份的 `verify-sr.js` 真实通关断言为 125 / 92 / 549 / 280 / 213。查重时 3510 原建议 slug `sr-repeat-parrot` 与 3291 撞义改 `sr-group-repeat`；3509 的时序判定（勺子摆到盘心 ±26–36px 窗口）留给 `verify-sr.js` 靠 CDP 轮询，没并进 `realplay`。
- **标题 / slug / 标语要全库唯一**：续卷每波 1000 份靠 15 个 subagent 并行写，撞名是常态（第一波抓到 `3136 传送带分拣` 撞 342、`3334 翻牌配对` 撞 3148，以及多起新老标题重复），合并进 archive 前必须跑全局唯一性扫描并改名；slug 按批次前缀（如 `map-`、`rx-`…）分段避免串车
- **彩蛋列表 `EGG_NOS` 仍是 60 份**（只在 1502–2501 的批次里挑的，每批 4 份）；续卷批次没有彩蛋核心档案，`hall-eggs` 测试照旧只认这 60 个
- **FRAG 去零规则**别写错（§3.2），历史查重脚本踩过 `'FRAG-'+no` 的坑
- **`EGG_NOS` 双份**：`index.html` 与 `hall-eggs.js` 各存一份 60 个编号，改一边必须改另一边
- **环境**：默认 macOS + zsh；无头 Chrome 自动探测，找不到用 `CHROME_PATH`
- **`GA_CDP_PORT`** 只给单测直跑用，`run.js` 会清掉它
- **`index.html` 的 analytics 外链**（`workbuddy-analytics`）是 `check.js` 唯一放行的外链；离线环境若控制台出现它的加载失败，属于外链的网络报错。测试若出现 `LOG:`/`CONSOLE:` 报错先确认来源，不是它再查代码；别把这个外链抄进任何游戏页

---

## 9. 提交、Git 与发布

- 远端：`https://github.com/ShaddockNH3/game-archive.git`（`main`）
- 签名配置：`commit.gpgsign=true`、`gpg.format=ssh`、key `~/.ssh/id_ed25519`、仓库本地 `gpg.ssh.allowedSignersFile=~/.ssh/allowed_signers`。**新 clone 必须补这一行**，否则 git 静默不签；验签 `git log -1 --format="%G?"` 应为 `G`。钥匙不在 agent：`ssh-add --apple-use-keychain ~/.ssh/id_ed25519`
- 提交：`git add <明确文件>` → `git commit -S -m "feat: 中文简述" -m "要点…"`；不要 `git add -A` 把 `.workbuddy` 之类带进去
- 推送：`GIT_TERMINAL_PROMPT=0 git push`；改写已推历史用 `--force-with-lease`
- **线上**：WorkBuddy 托管 `https://game-archive-42247.app.workbuddy.host/?sharecode=2QD7VDQ5QZ`。更新方式：**从 `game-archive/` 目录跑 `workbuddy_sites_deploy` 重发**（同目录复用原 app，链接不变，内容覆盖）。`git push` 不会更新线上。重发需当轮用户明确同意。验证：`archive.js?sharecode=…` 200 且条数正确；游戏页必须带 `?sharecode=` 才 200（不带 403 是托管访问控制）。`game-archive/` 自身没有 `.genie` 标记，标记在上级 `shenmi/` 根目录（`.wbapp_KRDRPvtwuHqNGahIPPxij6.genie`）
- README 的「在线体验」「测试命令」「已知问题」随改动同步更新；改动 E2E 数量时 README 里的「140 个用例」也要改

---

## 10. 当前状态快照（2027-01-02，含续卷第一波 + 读者四加页）

- 总数 **3511 份**：第一季正卷 001–2501（2500 份）+ 续卷第一波 2502–3501（1000 份，主题批次 41–55）+ 读者投稿加页 3502（1 份，批次 56「续卷 · 加页」）+ 读者「弱智加页」3503–3507（5 份，批次 57「续卷 · 弱智加页」）+ 读者「神人加页」3508–3512（5 份，批次 58「续卷 · 神人加页」）；全部 `done`；`archive.js` 约 1.5 MB，`games/` 约 52 MB
- 校验状态（2027-01-02 傍晚）：`check.js` 全过；`check-new.js 3508 3512 --smoke` 静态 + 冒烟全过（5 份，1.3s）；神人加页五份的真实点击通关脚本（`work/a1`–`a5/verify-sr.js`，未入库）分别 125 / 92 / 549 / 280 / 213 条断言全过；`new24` + `hall` + `hallfilter` + `hallindex` + `hallreturn` + `hallegs` + `basement` + `realplay`（8 份）+ `mobile` 9/9 过（mobile 154.3s，390 宽含大厅 3511 卡）。大厅 3511 卡：主题下拉 60 组
- 「神人加页」五份由 5 个 subagent 在独立 worktree 并行写成（每份约 5–10 分钟），主代理合并 `games/` 与 `archive.json`、重建 `archive.js`、同步大厅导语 / README / AGENTS / `hall-index` 批次数（59→60）、新增 `new24`；全库标题 / slug / 标语 / path 唯一性扫描无冲突（3510 原建议 slug 与 3291 撞义，改为 `sr-group-repeat`）
- 「弱智加页」五份（3503–3507，批次 57）由 5 个 subagent 并行写成（每份约 8–14 分钟）；各份 `verify.js` 真实点击通关断言 57 / 116 / 118 / 128 / 55 全过；新增 `new23`，`hall-index` 批次数 58→59
- 2027-01-01 傍晚：合入读者 PR #1（`chore: 合并 PR #1 投稿` + `feat: 收入读者投稿 3502《多出来的一页》`），改号 2502→3502、新增批次 56、新增 `new22` 与 realplay 3502，E2E 共 138；同日 push 并重发线上
- 续卷第一波由 15 个 subagent 并行写（每人一批 62–67 份），各自跑 `check-new` 静态 + `--smoke` 后，由主代理扫描文件 meta 生成 archive 条目；合并时抓到并改掉 2 处标题撞名（3136 原「传送带分拣」撞 342 → 改《面包带上的次序》；3334 原「翻牌配对」撞 3148 → 改《企鹅翻牌》）
- 前一轮优化（审查结论落地）：archive 补 `batch`/`theme`，大厅加主题 / 进度 / 排序 / 随机优先未通关，`check.js` 加主题连续覆盖与钩子绑定检查，新增 `hallindex` 与 `realplay`，修 2489 第一关无解
- 审查遗留（未动）：1502–2501 的 canvas 占比仅 3.4%、格子点选解谜占 665/692；`realplay` 仍只覆盖 8 份，续卷 1000 份与两批加页（弱智 5 + 神人 5）只有批量冒烟

### 后续可做（按性价比）

1. 续卷继续按波次滚到 12,501：下一波从 3513 起、批次号 59 起，流程照本手册 §7。**在超过约 5000 份前**给大厅上分批渲染 / 虚拟列表，并同步改 `hall*` 里「所有卡一开始就在 DOM 里」的断言
2. `realplay` 注册表继续加游戏（先补 2502 起每批 1 份；两批加页已有各自 verify 脚本，可择机并入）；有些关卡可用通用解算器（推箱 BFS、点灯线性代数、数值逼近）
3. 给续卷 1000 份补「真通关 / 可解性」抽检（只靠源码没法自动证明，需要按玩法家族写策略）
4. 续卷每批立玩法配额（canvas / 拖拽 / 键盘 / 格子点选各自占比），避免再出现整批 69% 纯点击

---

## 11. 给 Agent 的行为约定

- 动手前先看：`README.md` 的「已知问题」、本文件 §1 红线、`git status`（工作区要干净）
- 改动范围要小且可解释；不要重写整个 `index.html` 或某份游戏来「顺手优化」
- 每完成一块就跑对应校验，把输出如实汇报；失败就查原因，不假装通过
- 遇到用户要一上来把续卷 10,000 份一轮写完之类的超量需求，先讲清 subagent 上下文与时限、给出波次方案（每波约 1000 份），再按用户拍板的节奏执行
- 完成后在 `.workbuddy/memory/YYYY-MM-DD.md` 追加一条简短记录（改了什么、跑了什么、遗留什么）
- 用户偏好中文沟通；回复直接给结论与改动文件清单，不铺陈过程
