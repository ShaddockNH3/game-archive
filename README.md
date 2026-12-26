# 游戏档案

GAME ARCHIVE。一个收录不太对劲的小游戏的单页档案馆，每份档案是一个独立游戏：单文件、零依赖、双击即玩、离线可跑。

- 仓库名：`game-archive`
- 中文名：游戏档案
- 默认分支：`main`
- 入口：根 `index.html` 大厅

## 快速开始

双击 `index.html` 打开大厅，点任意档案卡片就能玩。每份档案通关后会把它的异常编号写进 `localStorage`（键 `gameArchiveFrag`），大厅顶部的「异常编号」计数会跟着涨。

集齐 18 个异常编号后，大厅列表最下面会出现一扇**暗门**，通往未列入目录的「地下室」（`basement/index.html`）。地下室里有 18 个柜子（001–018 各留了一件东西），全部打开后出现 019 号柜，可以选择「再等等」或「把我归档」。

## 命名规范

- 游戏目录：`games/<三位编号>-<kebab-slug>/index.html`，编号即档案号，不复用。
- slug 用小写 kebab-case，中文名只写进 `archive.json` 的 `title`。
- `archive.json` 是唯一事实来源，大厅卡片和排序由它生成，新增游戏只加目录加一条记录。
- 共享件放 `shared/`，检查脚本放 `tools/`，都只在真正需要时再建。
- 每份档案藏一个 `fragment`，格式 `FRAG-NN`。
- 不列入目录的隐藏页面放根目录独立文件夹（目前只有 `basement/`）。

## 清单（18）

| No. | 目录 | 名称 | 类别 | 状态 |
|---|---|---|---|---|
| 001 | `games/001-kulu-ad/` | 骷髅打金服 · 圣诞广告模拟器 | ad | done |
| 002 | `games/002-mystery-gacha/` | 神秘扭蛋机 | mystery | done |
| 003 | `games/003-number-tower/` | 数字爬塔 · 雪人阶梯 | ad | done |
| 004 | `games/004-reindeer-gate/` | 蓝色大门 · 驯鹿军团 | ad | done |
| 005 | `games/005-skull-blade/` | 骷髅转刀 | ad | done |
| 006 | `games/006-pin-pull/` | 拔插销 · 礼物坠落 | puzzle | done |
| 007 | `games/007-absurd-chess/` | 离谱象棋 | puzzle | done |
| 008 | `games/008-do-not-press/` | 不要按的按钮 | mystery | done |
| 009 | `games/009-midnight-vending/` | 深夜自动售货机 | mystery | done |
| 010 | `games/010-room-404/` | 404 号房间 | mystery | done |
| 011 | `games/011-anti-captcha/` | 反人类验证码 | meta | done |
| 012 | `games/012-boss-is-coming/` | 老板来了 · 摸鱼模拟器 | meta | done |
| 013 | `games/013-color-pour/` | 彩灯装瓶 · 倒水排序 | puzzle | done |
| 014 | `games/014-double-gate/` | 加减乘除 · 倍增之门 | ad | done |
| 015 | `games/015-sword-taoist/` | 道士御剑 · 一刀 999 | ad | done |
| 016 | `games/016-sheep-stack/` | 羊了个羊 · 圣诞雪堆 | classic | done |
| 017 | `games/017-snowball-merge/` | 合成大雪球 | classic | done |
| 018 | `games/018-retro-idle/` | 土味页游 · 挂机变强 | classic | done |

## 隐藏档案：地下室

| 路径 | 内容 | 解锁条件 |
|---|---|---|
| `basement/index.html` | 18 个柜子 → 019 号柜 → 「把我归档」/「再等等」 | 18 个 `FRAG-01..18` 全部集齐后大厅出现暗门 |

- 地下室自己的进度存 `localStorage.gameArchiveBasement`（已开柜子的编号数组），归档结局存 `localStorage.gameArchiveSelf = '1'`。
- 归档后大厅顶部会多出一格 `019 档案 · 你`；地下室顶部「目录档案」计数从 18 变 19。
- 地下室不写进 `archive.json`，不计入 18 份正式档案，保持“18 份已归档”的口径。
- 页面上的音效由 Web Audio 现场合成（`♪ 音效` 可关），没有任何音频文件。

## 工具与测试

```bash
node tools/build-archive.js    # 改完 archive.json 后生成 archive.js（file:// 下不能 fetch，靠 <script> 注入数据）
node tools/check.js            # 静态体检：清单同步、内联脚本语法、CSS 花括号、外链、乱码、结尾完整性
node tools/e2e/run.js all      # 全量端到端：18 份档案真实通关 + 大厅 + 地下室 + 手机 390 宽
node tools/e2e/run.js 005 017  # 只跑指定档案
node tools/e2e/run.js hall basement mobile
```

- 端到端测试需要本机有 Chrome / Chromium，找不到时用 `CHROME_PATH=/path/to/chrome` 指定。
- 每个测试自己启动一个无头 Chrome、跑完自动关闭，测试之间互不影响，localStorage 也是干净的。
- 通关方式不是走过场：003 数字爬塔用 BFS 求解真实点完每座塔；013 彩灯装瓶用 DFS 求解真实倒水；004 驯鹿军团用逐帧读画布像素识门的机器人（`tools/e2e/bots/004.js`）；007 离谱象棋、015 道士御剑带简单选优机器人；016 跟着游戏内「偷看一眼」提示点；017 除正常判负外，还会在临时副本里把掉落池换掉验证「雪人王」通关；其余按固定点按或走位并核对 `FRAG-xx` 写入。
- 截图写到系统临时目录 `game-archive-e2e/`（可用 `GA_E2E_SHOTS` 覆盖），不会污染仓库。

## 待定

- 旧副本 `../kulu-xmas-ad/` 是否删除，待确认。
