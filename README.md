# game-archive

收录 108 份「不太对劲」离线小游戏的单文件档案库，基于原生 HTML/CSS/JS 构建，面向喜欢双击即玩与微游戏拆解的读者。一百零八条好汉，少一个都不算齐。

**[在线体验](https://game-archive-42247.app.workbuddy.host/?sharecode=2QD7VDQ5QZ)**

## 结构

```text
game-archive/
├── index.html          # 大厅入口（按 archive.json 渲染卡片与暗门）
├── archive.json        # 唯一事实来源（目录、分类、异常编号）
├── archive.js          # 由 build-archive.js 生成（file:// 下注入数据）
├── games/001..109-*/   # 108 份单文件游戏（零外链，各含 index.html；019 留给隐藏档案）
├── basement/           # 隐藏页面（不列入 archive.json，Web Audio 合成音效）
└── tools/
    ├── build-archive.js
    ├── check.js
    └── e2e/            # CDP 无头 Chrome 端到端测试（111 个用例）
```

## 快速开始

双击根 `index.html` 打开大厅，点任意卡片游玩；每份档案通关会写入 `FRAG-NN`。
集齐主线 18 个编号（001–018）后大厅底部出现暗门通往 `basement/index.html`（019 号柜可选「把我归档 / 再等等」，`♪ 音效` 可关）；
020–109 是追加档案（共 90 份），也计入编号统计，但不影响暗门。共 108 份，编号到 109（中间空着的 019 是地下室那位）。

修改 `archive.json` 或跑校验脚本需安装 Node.js：

```bash
node tools/build-archive.js   # 修改 archive.json 后重新生成 archive.js
node tools/check.js           # 静态体检
node tools/e2e/run.js all     # 运行全部端到端测试
```

## 用法与档案清单

新增档案：把单文件放入 `games/<三位编号>-<kebab-slug>/index.html`，在 `archive.json` 追加条目，
再执行 `node tools/build-archive.js`。编号不复用（019 已留给隐藏档案，追加档案从 020 起）；隐藏页独立放根目录（不入清单），`shared/` 按需建。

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

类别：`ad` 广告复刻、`puzzle` 解谜、`mystery` 怪谈、`meta` 元游戏、`classic` 经典换皮。
当前 108 份状态均为 `done`。001–018 为主线（对应地下室 18 个柜子），020–109 为追加档案（90 份）。

## 配置

| 键 / 变量 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `CHROME_PATH` / `GA_CHROME` | 环境变量 | 自动探测本机浏览器 | Chrome/Chromium/Edge 路径 |
| `GA_E2E_SHOTS` | 环境变量 | `<os.tmpdir()>/game-archive-e2e` | E2E 截图输出目录 |
| `GA_CDP_PORT` | 环境变量 | `9333`（单测直跑未设时自启） | 复用外部调试端口（`run.js` 会忽略） |
| `gameArchiveFrag` | `localStorage` | `[]` | 已收集异常编号数组（`FRAG-01`–`FRAG-18`、`FRAG-20`–`FRAG-109`） |
| `gameArchiveBasement` | `localStorage` | `[]` | 地下室已开柜子编号数组（最多 18 项） |
| `gameArchiveSelf` | `localStorage` | 未设置 | `'1'` 表示已完成 019 号归档（计数 +1） |

## 测试命令

```bash
node tools/check.js              # 校验 archive.js 同步、内联脚本、CSS 配平、外链与乱码
node tools/e2e/run.js            # 全量 E2E（同 all）：108 份档案 + hall + basement + mobile（390px）
node tools/e2e/run.js 005 017    # 仅运行指定编号或标题关键字
node tools/e2e/run.js hall basement mobile
```

每个 E2E 用例独立启动无头 Chrome 并隔离 `localStorage`，自动走到结局并断言 `FRAG-NN` 写入；部分关卡含自动化策略
（BFS/DFS 找解、像素读门、对弈、按 `data-seq` 复现记忆序列、压缩 `setTimeout` 跑界面动画等；
022 找不同点热区、023 打满 12 只、024 抓 9 次、025 连平三局、061 真实物理定时点击、054 开自动托管清屏）。

## 已知问题

- `file://` 协议无法 `fetch`，修改 `archive.json` 后须重新生成 `archive.js`。
- 根 `index.html` 含异步统计外链（`workbuddy-analytics`），`tools/check.js` 已放行。
- 端到端测试不内置浏览器，找不到 Chrome / Chromium 时需设置 `CHROME_PATH`。
- 旧副本 `../kulu-xmas-ad/` 是否删除待确认。

## 致谢

本项目无第三方运行时依赖；页面与测试工具均基于原生 Web API、Node.js 内置模块与 Chrome DevTools Protocol。

## License

当前仓库尚未包含 `LICENSE` 文件，暂未指定开源许可证。
