# game-archive

收录 3500 份「不太对劲」离线小游戏的单文件档案库，基于原生 HTML/CSS/JS 构建，面向喜欢双击即玩与微游戏拆解的读者。第一季正卷 001–2501（2500 份，只缺一个 019，在地下室），续卷 2502–3501（1000 份）；从 001 数到 3501 正好三千五百份。

**[在线体验](https://game-archive-42247.app.workbuddy.host/?sharecode=2QD7VDQ5QZ)**

## 结构

```text
game-archive/
├── index.html          # 大厅入口（卡片、搜索/类别/主题筛选、进度筛选、排序、随便一份、返回定位、彩蛋）
├── archive.json        # 唯一事实来源（3500 条目录、分类、主题批次、异常编号）
├── archive.js          # 由 build-archive.js 生成（file:// 下注入数据）
├── games/001..3501-*/  # 3500 份单文件游戏（零外链，各含 index.html；019 留给隐藏档案）
├── basement/           # 隐藏页面（不列入 archive.json，Web Audio 合成音效）
└── tools/
    ├── build-archive.js
    ├── check.js
    ├── check-new.js    # 新增档案（110–3501）专用体检 + 无头 Chrome 冒烟
    └── e2e/            # CDP 无头 Chrome 端到端测试（137 个用例）
```

## 快速开始

双击根 `index.html` 打开大厅：可按标题 / 编号 / slug / 主题名搜索，按类别（5 类）或主题批次（57 组：主线、初批追加、正卷 40 个主题批次与续卷 15 个主题批次）筛选，按编号 / 标题 / 分类排序，或点「随便一份」随机开一局（优先挑当前筛选里还没通关的）；每份档案通关会写入 `FRAG-NN`，进度筛选可切「未通关 / 已通关」。
从任意一份档案退回大厅时，会回到刚才那一格（滚动定位 + 高亮 + 「已回到 No.xxx」提示），不会被扔回最前面；也认 `?from=编号` / `#from-编号`。
集齐主线 18 个编号（001–018）后大厅底部出现暗门通往 `basement/index.html`（019 号柜可选「把我归档 / 再等等」，`♪ 音效` 可关）；
020–3501 是追加档案（共 3482 份），也计入编号统计，但不影响暗门。共 3500 份，编号到 3501（中间空着的 019 是地下室那位）：001–2501 为第一季正卷（2500 份），2502–3501 为续卷（1000 份，主题批次 41–55，承接 2501 隐藏结局那句「2502 号，请下一位来写」）。
大厅还藏着一批彩蛋：搜索框里输 `019`、`彩蛋`、`后门`、`鲸鱼` 试试；键盘敲一遍 ↑↑↓↓←→←→BA；连点标题 5 下；把页脚那句「单文件 · 零依赖…」连点 3 下；「随便一份」快速连点 3 次；滚到页面最底。`彩蛋` 会打开「彩蛋档案」清单，列出 60 份把彩蛋做成核心体验的档案（每个扩充批次 4 份）。

修改 `archive.json` 或跑校验脚本需安装 Node.js：

```bash
node tools/build-archive.js          # 修改 archive.json 后重新生成 archive.js
node tools/check.js                  # 全库静态体检
node tools/check-new.js 110 3501     # 新增档案专项体检（加 --smoke 跑无头 Chrome 冒烟）
node tools/e2e/run.js all            # 运行全部端到端测试
```

## 用法与档案清单

新增档案：把单文件放入 `games/<编号>-<kebab-slug>/index.html`（110–999 用三位编号，1000 及以上用四位），
在 `archive.json` 追加条目，再执行 `node tools/build-archive.js`。编号不复用（019 已留给隐藏档案，追加档案从 020 起）。

新增档案的硬性约定（`tools/check-new.js` 会逐条校验）：

- 单文件、零外链、`file://` 可玩；包含 <meta name="viewport"> 与三个档案 meta：`ga:title`、`ga:tagline`、`ga:category`（`ad` / `puzzle` / `mystery` / `meta` / `classic`）。
- `archive.json` 条目另带 `batch` 与 `theme`：`batch` 为 `main`（001–018 主线）、`early`（020–109 初批追加）或 `01`–`55`（主题批次号；`01`–`40` 属第一季正卷，`41`–`55` 属续卷），`theme` 为该批主题名；`tools/check.js` 校验同批次主题名一致、编号连续，且合起来覆盖 001–3501（019 除外）。
- 左上返回 `../../index.html`，右上编号牌 `No.NNN / SLUG`。
- 结局层 `#overlay`（显示时加 `.on`）内有 `.frag` 徽标；通关函数写 `FRAG-NNN` 进 `localStorage.gameArchiveFrag`，并暴露 `window.__GA_FINISH`（自动化测试在初始状态直接调用它也必须能弹出结局层并入库）。`__GA_FINISH` 只许给测试调用，不得绑在内联事件或点击/按键监听上（`tools/check.js` 会拦）。
- 390px 手机宽与 1100px 桌面宽都不横向溢出；页面初始加载与结局阶段无控制台报错。

### 原 108 份（001–109，含隐藏编号 019 与旧终章 109）

| No. | 目录 | 名称 | 类别 | 异常编号 |
| --- | --- | --- | --- | --- |
| 001 | `games/001-kulu-ad/` | 骷髅打金服 · 圣诞广告模拟器 | `ad` | `FRAG-01` |
| 002 | `games/002-mystery-gacha/` | 神秘扭蛋机 | `mystery` | `FRAG-02` |
| 003 | `games/003-number-tower/` | 数字爬塔 · 雪人阶梯 | `ad` | `FRAG-03` |
| 004 | `games/004-reindeer-gate/` | 蓝色大门 · 驯鹿军团 | `ad` | `FRAG-04` |
| 005 | `games/005-skull-blade/` | 骷髅转刀 | `ad` | `FRAG-05` |
| 006 | `games/006-pin-pull/` | 拔插销 · 礼物坠落 | `puzzle` | `FRAG-06` |
| 007 | `games/007-absurd-chess/` | 离谱象棋 | `puzzle` | `FRAG-07` |
| 008 | `games/008-do-not-press/` | 不要按的按钮 | `mystery` | `FRAG-08` |
| 009 | `games/009-midnight-vending/` | 深夜自动售货机 | `mystery` | `FRAG-09` |
| 010 | `games/010-room-404/` | 404 号房间 | `mystery` | `FRAG-10` |
| 011 | `games/011-anti-captcha/` | 反人类验证码 | `meta` | `FRAG-11` |
| 012 | `games/012-boss-is-coming/` | 老板来了 · 摸鱼模拟器 | `meta` | `FRAG-12` |
| 013 | `games/013-color-pour/` | 彩灯装瓶 · 倒水排序 | `puzzle` | `FRAG-13` |
| 014 | `games/014-double-gate/` | 加减乘除 · 倍增之门 | `ad` | `FRAG-14` |
| 015 | `games/015-sword-taoist/` | 道士御剑 · 一刀 999 | `ad` | `FRAG-15` |
| 016 | `games/016-sheep-stack/` | 羊了个羊 · 圣诞雪堆 | `classic` | `FRAG-16` |
| 017 | `games/017-snowball-merge/` | 合成大雪球 | `classic` | `FRAG-17` |
| 018 | `games/018-retro-idle/` | 土味页游 · 挂机变强 | `classic` | `FRAG-18` |
| 020 | `games/020-price-slash/` | 拼一刀 · 砍价永动机 | `ad` | `FRAG-20` |
| 021 | `games/021-screw-plate/` | 拆铁板 · 拧不完的螺丝 | `ad` | `FRAG-21` |
| 022 | `games/022-spot-difference/` | 找不同 · 只差一处 | `meta` | `FRAG-22` |
| 023 | `games/023-mole-offline/` | 打地鼠 · 它们下班了 | `classic` | `FRAG-23` |
| 024 | `games/024-claw-machine/` | 抓娃娃机 · 就差一点 | `mystery` | `FRAG-24` |
| 025 | `games/025-tic-tac-toe/` | 井字棋 · 它只差一格 | `puzzle` | `FRAG-25` |
| 026 | `games/026-pin-pull-hero/` | 拔针救公主 | `ad` | `FRAG-26` |
| 027 | `games/027-draw-line-dog/` | 画线救狗狗 | `ad` | `FRAG-27` |
| 028 | `games/028-bridge-builder/` | 搭桥过河 | `ad` | `FRAG-28` |
| 029 | `games/029-mini-monopoly/` | 我的大富翁 | `ad` | `FRAG-29` |
| 030 | `games/030-pop-star/` | 消灭星星 | `classic` | `FRAG-30` |
| 031 | `games/031-cut-rope/` | 切绳喂怪兽 | `ad` | `FRAG-31` |
| 032 | `games/032-parking-lot/` | 挪车出库 | `puzzle` | `FRAG-32` |
| 033 | `games/033-squeeze-acne/` | 挤痘痘 | `ad` | `FRAG-33` |
| 034 | `games/034-scratch-lottery/` | 刮刮乐 | `ad` | `FRAG-34` |
| 035 | `games/035-skip-ad/` | 跳过广告 | `meta` | `FRAG-35` |
| 036 | `games/036-load-99/` | 加载到 99% | `meta` | `FRAG-36` |
| 037 | `games/037-agree-eula/` | 我已阅读并同意 | `meta` | `FRAG-37` |
| 038 | `games/038-confirm-loop/` | 你确定吗？ | `meta` | `FRAG-38` |
| 039 | `games/039-update-hell/` | 请更新到最新版 | `meta` | `FRAG-39` |
| 040 | `games/040-tutorial-hell/` | 新手教程 | `meta` | `FRAG-40` |
| 041 | `games/041-privacy-all/` | 隐私保护 | `meta` | `FRAG-41` |
| 042 | `games/042-autocorrect/` | 智能纠错 | `meta` | `FRAG-42` |
| 043 | `games/043-elevator-19/` | 深夜电梯 | `mystery` | `FRAG-43` |
| 044 | `games/044-store-rules/` | 夜班守则 | `mystery` | `FRAG-44` |
| 045 | `games/045-mirror-lag/` | 镜子慢半拍 | `mystery` | `FRAG-45` |
| 046 | `games/046-month-13/` | 第十三个月 | `mystery` | `FRAG-46` |
| 047 | `games/047-radio-night/` | 深夜电台 | `mystery` | `FRAG-47` |
| 048 | `games/048-lost-found/` | 失物招领处 | `mystery` | `FRAG-48` |
| 049 | `games/049-stair-light/` | 楼道声控灯 | `mystery` | `FRAG-49` |
| 050 | `games/050-wake-up/` | 醒醒 | `mystery` | `FRAG-50` |
| 051 | `games/051-tile-2048/` | 2048：留一个 4 | `classic` | `FRAG-51` |
| 052 | `games/052-snake-self/` | 贪吃蛇：别吃自己 | `classic` | `FRAG-52` |
| 053 | `games/053-tetris-s/` | 俄罗斯方块：永远是 S | `classic` | `FRAG-53` |
| 054 | `games/054-breakout-last/` | 打砖块：最后一块砖 | `classic` | `FRAG-54` |
| 055 | `games/055-pac-mirror/` | 吃豆人：镜中豆 | `classic` | `FRAG-55` |
| 056 | `games/056-white-tiles/` | 别踩白块 | `classic` | `FRAG-56` |
| 057 | `games/057-minesweeper-flag/` | 扫雷：十雷一旗 | `puzzle` | `FRAG-57` |
| 058 | `games/058-simon-says/` | 记忆大师 | `classic` | `FRAG-58` |
| 059 | `games/059-rps-lag/` | 猜拳：慢你半拍 | `classic` | `FRAG-59` |
| 060 | `games/060-fruit-slash/` | 切水果：别切手机 | `classic` | `FRAG-60` |
| 061 | `games/061-flappy-door/` | 小鸟穿门 | `classic` | `FRAG-61` |
| 062 | `games/062-memory-face/` | 翻牌记忆 | `classic` | `FRAG-62` |
| 063 | `games/063-break-wall/` | 拆墙手 | `classic` | `FRAG-63` |
| 064 | `games/064-jump-jump/` | 跳一跳 | `classic` | `FRAG-64` |
| 065 | `games/065-count-sheep/` | 数羊 | `classic` | `FRAG-65` |
| 066 | `games/066-bubble-pop/` | 戳泡泡 | `classic` | `FRAG-66` |
| 067 | `games/067-stack-tower/` | 叠高楼 | `classic` | `FRAG-67` |
| 068 | `games/068-guess-number/` | 猜数字 | `puzzle` | `FRAG-68` |
| 069 | `games/069-twenty-four/` | 算 24 点 | `puzzle` | `FRAG-69` |
| 070 | `games/070-lights-out/` | 关灯谜题 | `puzzle` | `FRAG-70` |
| 071 | `games/071-pipe-flow/` | 接水管 | `puzzle` | `FRAG-71` |
| 072 | `games/072-slide-15/` | 数字华容道 | `puzzle` | `FRAG-72` |
| 073 | `games/073-one-stroke/` | 一笔画 | `puzzle` | `FRAG-73` |
| 074 | `games/074-treasure-x/` | 藏宝图 | `puzzle` | `FRAG-74` |
| 075 | `games/075-hanoi/` | 汉诺塔 | `puzzle` | `FRAG-75` |
| 076 | `games/076-maze-back/` | 迷宫出口在你身后 | `puzzle` | `FRAG-76` |
| 077 | `games/077-sudoku-4/` | 4×4 数独 | `puzzle` | `FRAG-77` |
| 078 | `games/078-balance-scale/` | 天平称重 | `puzzle` | `FRAG-78` |
| 079 | `games/079-prime-hunt/` | 质数猎人 | `puzzle` | `FRAG-79` |
| 080 | `games/080-clock-read/` | 指针几点 | `puzzle` | `FRAG-80` |
| 081 | `games/081-bridge-torch/` | 过桥问题 | `puzzle` | `FRAG-81` |
| 082 | `games/082-code-box/` | 密码箱 | `puzzle` | `FRAG-82` |
| 083 | `games/083-tug-of-war/` | 拔河：对面没人 | `ad` | `FRAG-83` |
| 084 | `games/084-gold-miner/` | 黄金矿工 | `ad` | `FRAG-84` |
| 085 | `games/085-wheel-luck/` | 大转盘抽奖 | `ad` | `FRAG-85` |
| 086 | `games/086-link-match/` | 连连看 | `classic` | `FRAG-86` |
| 087 | `games/087-slingshot-bird/` | 弹弓小鸟 | `ad` | `FRAG-87` |
| 088 | `games/088-bowling/` | 保龄球 | `classic` | `FRAG-88` |
| 089 | `games/089-burger-maker/` | 汉堡狂热 | `ad` | `FRAG-89` |
| 090 | `games/090-elevator-dispatch/` | 电梯调度 | `ad` | `FRAG-90` |
| 091 | `games/091-color-odd/` | 找出不同色 | `ad` | `FRAG-91` |
| 092 | `games/092-fake-call/` | 来电显示 | `meta` | `FRAG-92` |
| 093 | `games/093-bubble-shooter/` | 泡泡龙 | `classic` | `FRAG-93` |
| 094 | `games/094-dice-roll/` | 摇骰子 | `puzzle` | `FRAG-94` |
| 095 | `games/095-idiom-emoji/` | 看图猜成语 | `puzzle` | `FRAG-95` |
| 096 | `games/096-light-memory/` | 亮灯记忆 | `classic` | `FRAG-96` |
| 097 | `games/097-cup-stack/` | 叠杯子 | `classic` | `FRAG-97` |
| 098 | `games/098-trash-sort/` | 垃圾分类 | `meta` | `FRAG-98` |
| 099 | `games/099-rush-subway/` | 赶地铁 | `ad` | `FRAG-99` |
| 100 | `games/100-popup-clear/` | 弹窗清除 | `meta` | `FRAG-100` |
| 101 | `games/101-pet-care/` | 养电子宠物 | `meta` | `FRAG-101` |
| 102 | `games/102-balloon-pop/` | 打气球 | `classic` | `FRAG-102` |
| 103 | `games/103-pixel-color/` | 像素上色 | `classic` | `FRAG-103` |
| 104 | `games/104-rhythm-tap/` | 节奏点按 | `classic` | `FRAG-104` |
| 105 | `games/105-pomodoro/` | 番茄钟：休息一下 | `meta` | `FRAG-105` |
| 106 | `games/106-jigsaw-swap/` | 拼图交换 | `puzzle` | `FRAG-106` |
| 107 | `games/107-coin-flip/` | 抛硬币 | `meta` | `FRAG-107` |
| 108 | `games/108-cake-wish/` | 许愿蜡烛 | `meta` | `FRAG-108` |
| 109 | `games/109-ending-credits/` | 制作人员名单 | `meta` | `FRAG-109` |

### 扩充 2392 份（110–2501，40 个主题批次）

完整 3500 条清单（目录 / 标题 / 标语 / 分类 / 主题批次 / FRAG）以 `archive.json` 为准，大厅直接从 `archive.js` 渲染并可按 `batch`/`theme` 筛选；下表只列批次主题，不把 README 写成电话簿。

| 批次 | 编号 | 主题 | 份数 | 代表档案 |
| --- | --- | --- | --- | --- |
| 01 | 110–169 | 数字与算术 | 60 | 《罗马数字黑市》 《乘法表质检员》 《校验位》 《收银台找零》 |
| 02 | 170–229 | 文字与语言 | 60 | 《偏旁拼装台》 《摩斯灯》 《形近字找异》 《古今异义》 |
| 03 | 230–289 | 几何与空间 | 60 | 《补墙的碎块》 《影子的长度》 《平移拼合》 《最大的正三角形》 |
| 04 | 290–349 | 物理与机关 | 60 | 《投石机校准员》 《免费打气铺》 《斜面摩擦》 《蹦极选绳》 |
| 05 | 350–409 | 反应与手速 | 60 | 《刻度失准》 《左右脚》 《两只手一起》 《唯一不闪的》 |
| 06 | 410–469 | 记忆与观察 | 60 | 《灯下蛾群》 《方阵里缺的数》 《被遮住的号码》 《冲线顺序》 |
| 07 | 470–529 | 迷宫与路径 | 60 | 《移动墙迷宫》 《蜂巢迷宫》 《堵路大师》 《路灯规划》 |
| 08 | 530–588 | 棋牌与策略 | 59 | 《五行连珠》 《黑桃小丑》 《骰子分栏》 《环形赛马》 |
| 09 | 589–647 | 模拟经营 | 59 | 《四畦轮作》 《天气表》 《书报摊找零》 《二手车估价》 |
| 10 | 648–706 | 平台动作 | 59 | 《单键跳跃》 《潜艇》 《冰面滑行》 《冲浪》 |
| 11 | 707–765 | 消除与合成 | 59 | 《同色撞球》 《冰序敲击》 《裂变清空》 《翻倍引爆》 |
| 12 | 766–824 | 怪谈叙事 | 59 | 《还书车上的第七本》 《请按住零不要松开》 《房卡是二零四》 《数清楚它敲了几下》 |
| 13 | 825–883 | 软件界面梗 | 59 | 《满格》 《这条不能发》 《强度刚好》 《⌘ 还是 Ctrl》 |
| 14 | 884–942 | 桌面玩具 | 59 | 《多米诺：最后一块别倒》 《万花筒：把碎片转合拢》 《火柴算式：只许挪一根》 《弹珠：把四颗都请出圈》 |
| 15 | 943–1001 | 音乐与声音 + 终章 | 59 | 《哪边高》 《走调急救》 《音阶爬梯》 《剪接师》 |
| 16 | 1002–1051 | 自然与生物 | 50 | 《候鸟的罗盘》 《织巢鸟的结》 《珊瑚清洁站》 《叶背上的那只》 |
| 17 | 1052–1101 | 天文与气象 | 50 | 《八颗行星排队》 《北极星不动》 《月相排队》 《云住几楼》 |
| 18 | 1102–1151 | 食物与厨房 | 50 | 《择菜：黄叶先出列》 《七成热》 《五味刻度盘》 《坛沿水别干》 |
| 19 | 1152–1201 | 身体与感官 | 50 | 《盲点里少了一颗》 《噪音缝里的那一声》 《一点还是两点》 《镜里描线》 |
| 20 | 1202–1251 | 化学与材料 | 50 | 《一层一层装电子》 《配平这行字》 《熔化曲线拼图》 《导电排位赛》 |
| 21 | 1252–1301 | 体育与竞技 | 50 | 《枪响之后》 《传球路线 · 只许四脚》 《三划一换气》 《旗门中间那条缝》 |
| 22 | 1302–1351 | 交通与出行 | 50 | 《三座站台，七趟车》 《登机口只认这一组》 《箱位 040482》 《环岛让行》 |
| 23 | 1352–1401 | 建筑与城市 | 50 | 《弯矩不能过红线》 《两米挑出去》 《客厅落位》 《十五分钟生活圈》 |
| 24 | 1402–1451 | 手工与工艺 | 50 | 《纸浆刮匀》 《七步折一只鹤》 《顺着墨线锯》 《四眼线装》 |
| 25 | 1452–1501 | 历史与民俗 | 50 | 《十二朝列队》 《地层学第一课》 《节气环缺了五格》 《山海经 · 异兽问签》 |
| 26 | 1502–1568 | 海洋与渔港 | 67 | 《第七档灯语》 《沉没的档案室》 《海底借书卡》 《末班渡轮》 |
| 27 | 1569–1635 | 岛屿与远航 | 67 | 《雾中引航》 《无人岛第七次潮》 《岛屿档案员》 《制图师的手抖》 |
| 28 | 1636–1702 | 森林与草木 | 67 | 《苔藓电报》 《树洞邮局》 《树影测时》 《第四棵树》 |
| 29 | 1703–1769 | 农场与动物 | 67 | 《第七圈牧羊》 《兽医的第二抽屉》 《田埂尽头的数》 《从未数过的那只》 |
| 30 | 1770–1836 | 机械与修理 | 67 | 《第七个抽屉》 《会眨眼的蓝图》 《第十三号工位》 《档案室的最后一颗螺丝》 |
| 31 | 1837–1903 | 电波与线路 | 67 | 《零点之后的频率》 《第二根天线》 《无名中继站》 《信号尽头》 |
| 32 | 1904–1970 | 旧书与档案馆 | 67 | 《目录里的第零章》 《页边批注》 《第七阅览室》 《最后一页》 |
| 33 | 1971–2037 | 街边小吃与夜宵摊 | 67 | 《第二份，半价》 《打烊之后》 《老板不在》 《第2037号摊位》 |
| 34 | 2038–2104 | 游戏厅与街机 | 67 | 《投币口》 《第十三格》 《结业录像》 《档案室是台街机》 |
| 35 | 2105–2171 | 夜市与灯会 | 67 | 《走马灯第九面》 《灯会走失登记处》 《灯谜底下的底》 《灯笼编号》 |
| 36 | 2172–2238 | 睡眠与梦境 | 67 | 《梦的第七层》 《梦游第三间》 《镜中卧室》 《别点那只羊》 |
| 37 | 2239–2305 | 旧照片与录像带 | 67 | 《底片上的第十三个人》 《暗房后门》 《第13卷无人认领》 《最后一排的放映员》 |
| 38 | 2306–2372 | 桌游与棋牌室 | 67 | 《第十三个座位》 《多出来的一张》 《夜班登记簿》 《最后一个座位》 |
| 39 | 2373–2439 | 铁路与车站 | 67 | 《零号站台》 《站长室的第四把钥匙》 《倒数第二站》 《末班车之后》 |
| 40 | 2440–2501 | 时间与终章 | 62 | 《闰日之外》 《沙漏倒着放》 《零点不交班》 《终章档案》 |

### 续卷 1000 份（2502–3501，15 个主题批次 41–55）

| 批次 | 编号 | 主题 | 份数 | 代表档案 |
| --- | --- | --- | --- | --- |
| 41 | 2502–2568 | 地图与测绘 | 67 | 《等高线贴脚走》 《罗盘停在北》 《折页定位》 |
| 42 | 2569–2635 | 药房与诊室 | 67 | 《数到第九粒》 《毫克毫升换算盘》 《七步洗手法》 |
| 43 | 2636–2702 | 邮局与投递 | 67 | 《六位邮编》 《无人领取》 《死信室》 |
| 44 | 2703–2769 | 花园与温室 | 67 | 《先剪哪一枝》 《两只水壶》 《夜里少一盆》 |
| 45 | 2770–2836 | 图书馆与书脊 | 67 | 《归架次序》 《还书车》 《最后一本》 |
| 46 | 2837–2903 | 剧场与幕后 | 67 | 《追光台》 《提线木偶》 《空场》 |
| 47 | 2904–2970 | 修补与翻新 | 67 | 《金缮裂纹》 《补书页》 《修钟齿轮》 |
| 48 | 2971–3037 | 露营与山野 | 67 | 《柴垛不塌》 《五升与三升》 《守夜登记簿》 |
| 49 | 3038–3104 | 字谜与灯谜 | 67 | 《灯下散字》 《偏旁推车》 《棚尾那盏灯》 |
| 50 | 3105–3171 | 面包与烘焙 | 67 | 《面团分份》 《可颂合层》 《四段排班表》 |
| 51 | 3172–3238 | 糖果与零食柜 | 67 | 《糖罐分色》 《夹糖机》 《最后一格清单》 |
| 52 | 3239–3305 | 宠物与兽医 | 67 | 《喂食排班表》 《三扇诊室门》 《夜班巡房》 |
| 53 | 3306–3372 | 冰雪与寒带 | 67 | 《碎冰渡口》 《冰屋砌砖》 《守最后一盏灯》 |
| 54 | 3373–3439 | 沙漠与驼队 | 67 | 《定量水囊》 《驼铃回声》 《骰子滚到井边》 |
| 55 | 3440–3501 | 杂货与旧货铺 | 62 | 《找零箱里的差一枚》 《旧货橱窗估价单》 《打烊铃》 |

续卷沿用与正卷相同的单文件约定（`window.__GA_FINISH`、`FRAG-2502`–`FRAG-3501`），未另设「彩蛋核心档案」；大厅按 57 个主题批次筛选。

类别统计：`ad` 385 份、`puzzle` 1338 份、`mystery` 491 份、`meta` 276 份、`classic` 1010 份，合计 3500 份。
当前 3500 份状态均为 `done`。001–018 为主线（对应地下室 18 个柜子）；020–109 为第一批追加（90 份）；110–1001 为扩充批次（892 份），其中 1001 号《第一千份档案》是千份时期的收尾；1002–1501 为第二轮扩充（500 份，10 个主题批次），末篇是 1501 号《千杵成墨》；1502–2501 为第三轮扩充（1000 份，15 个主题批次，每批 4 份「彩蛋核心档案」共 60 份），末篇是 2501 号《终章档案》——第一季第 2500 份，落款要写那个空着的编号 019；2502–3501 为续卷（1000 份，15 个主题批次），2502 号《等高线贴脚走》开卷、3501 号《打烊铃》收卷。

## 配置

| 键 / 变量 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `CHROME_PATH` / `GA_CHROME` | 环境变量 | 自动探测本机浏览器 | Chrome/Chromium/Edge 路径 |
| `GA_E2E_SHOTS` | 环境变量 | `<os.tmpdir()>/game-archive-e2e` | E2E 截图输出目录 |
| `GA_CDP_PORT` | 环境变量 | `9333`（单测直跑未设时自启） | 复用外部调试端口（`run.js` 会忽略） |
| `gameArchiveFrag` | `localStorage` | `[]` | 已收集异常编号数组（`FRAG-01`–`FRAG-18`、`FRAG-20`–`FRAG-3501`；019 不在目录里） |
| `gameArchiveBasement` | `localStorage` | `[]` | 地下室已开柜子编号数组（最多 18 项） |
| `gameArchiveSelf` | `localStorage` | 未设置 | `'1'` 表示已完成 019 号归档（计数 +1） |
| `gameArchiveLastOpen` | `sessionStorage` | 未设置 | 点进某份档案时写入 `{no,t}`，返回大厅时定位到那一格并清除 |
| `gameArchiveLastNo` | `sessionStorage` | 未设置 | 最后一次点开的档案编号（bfcache 返回时高亮用） |
| `gameArchiveBackdoor` / `gameArchiveEggTitle` | `localStorage` | 未设置 | 触发过后门 / 标题彩蛋的标记 |

## 测试命令

```bash
node tools/check.js                    # 全库：archive.js 同步、主题批次连续覆盖、测试钩子不可绑定、内联脚本、CSS 配平、外链与乱码
node tools/check-new.js 110 3501 --smoke   # 新增 3392 份（110–3501）：结构约定 + 相似度 + 无头 Chrome 冒烟（约 13 分钟；续卷 1000 份约 4 分钟）
node tools/e2e/run.js all              # 全量 E2E（137 个用例）
node tools/e2e/run.js 005 017 new1     # 仅运行指定编号 / 分片
node tools/e2e/run.js hall hallfilter hallindex hallreturn hallegs realplay basement mobile
```

E2E 用例 = 原 108 份逐份单测 + `hall` + `hallfilter`（搜索 / 类别 / 随机一份）+ `hallindex`（主题批次 / 通关进度筛选 / 排序 / 返回定位清筛选 / 随机优先未通关）+ `hallreturn`（从档案返回后回到刚才那一格）+ `hallegs`（搜索暗号 / 彩蛋档案清单 / Konami / 连点）+ `realplay`（7 份不调 `__GA_FINISH`、用真实点击/键盘打通的抽检）+ `basement` + `mobile`（390px：原有档案全量 + 新增档案每 25 份抽 1 份）
+ `new1`–`new14`（110–2501 共 2392 份分 14 片批量冒烟：单页复用的无头 Chrome 逐份加载，检查无报错、390 宽无溢出、`__GA_FINISH`、结局层显示与 `FRAG-NN` 入库）+ `new15`–`new21`（续卷 2502–3501 共 1000 份分 7 片批量冒烟，同一套检查）。
每个 E2E 用例独立启动无头 Chrome 并隔离 `localStorage`；原有 108 份单测自动走到结局并断言 `FRAG-NN` 写入，部分关卡含自动化策略
（BFS/DFS 找解、像素读门、对弈、按 `data-seq` 复现记忆序列、压缩 `setTimeout` 跑界面动画等；
022 找不同点热区、023 打满 12 只、024 抓 9 次、025 连平三局、061 真实物理定时点击、054 开自动托管清屏）。

## 已知问题

- `file://` 协议无法 `fetch`，修改 `archive.json` 后须重新生成 `archive.js`。
- 根 `index.html` 含异步统计外链（`workbuddy-analytics`），`tools/check.js` 已放行。
- 端到端测试不内置浏览器，找不到 Chrome / Chromium 时需设置 `CHROME_PATH`。
- 大厅现在一次渲染 3500 张卡片（DOM 稍重，但搜索/筛选为纯前端隐藏切换）；手机端 `mobile` 用例对新增档案只做抽样，新增档案的 390 宽全量校验在 `new1`–`new21` 里。
- 返回定位依赖同标签页的 `sessionStorage`（浏览器关闭标签即失效）；跨标签或手动输入地址进大厅时不会自动定位，可用 `?from=编号` 兜底。
- 新增 3392 份的 E2E 为批量冒烟（加载 / 钩子结局 / 手机宽 / 无报错），不代表每份都经过真人完整通关试玩；通关手感与难度参数仍可能有主观偏差。
- 真通关抽检 `realplay` 目前只覆盖 7 份（110、1001、1458、1502、2408、2489、2501）；它上线时抓到 2489《沙漏迷宫》第一关右侧目标在墙后、沙袋推不到，已把该关目标从 (5,4) 改到 (4,4) 修好。其余 3385 份（含续卷 1000 份）仍只过了批量冒烟。
- 旧副本 `../kulu-xmas-ad/` 是否删除待确认。

## 致谢

本项目无第三方运行时依赖；页面与测试工具均基于原生 Web API、Node.js 内置模块与 Chrome DevTools Protocol。

## License

当前仓库尚未包含 `LICENSE` 文件，暂未指定开源许可证。
