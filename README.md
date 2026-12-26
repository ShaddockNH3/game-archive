# game-archive

收录 24 份「不太对劲」离线小游戏的单文件档案库，基于原生 HTML/CSS/JS 构建，面向喜欢双击即玩与微游戏拆解的读者。

**[在线体验](https://game-archive-42247.app.workbuddy.host/?sharecode=2QD7VDQ5QZ)**

## 结构

```text
game-archive/
├── index.html          # 大厅入口（按 archive.json 渲染卡片与暗门）
├── archive.json        # 唯一事实来源（目录、分类、异常编号）
├── archive.js          # 由 build-archive.js 生成（file:// 下注入数据）
├── games/001..025-*/   # 24 份单文件游戏（零外链，各含 index.html；019 留给隐藏档案）
├── basement/           # 隐藏页面（不列入 archive.json，Web Audio 合成音效）
└── tools/
    ├── build-archive.js
    ├── check.js
    └── e2e/            # CDP 无头 Chrome 端到端测试（27 个用例）
```

## 快速开始

双击根 `index.html` 打开大厅，点任意卡片游玩；每份档案通关会写入 `FRAG-NN`。
集齐主线 18 个编号（001–018）后大厅底部出现暗门通往 `basement/index.html`（019 号柜可选「把我归档 / 再等等」，`♪ 音效` 可关）；
020 起是追加档案，也计入编号统计，但不影响暗门。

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

类别：`ad` 广告复刻、`puzzle` 解谜、`mystery` 怪谈、`meta` 元游戏、`classic` 经典换皮。
当前 24 份状态均为 `done`。001–018 为主线（对应地下室 18 个柜子），020–025 为追加档案。

## 配置

| 键 / 变量 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `CHROME_PATH` / `GA_CHROME` | 环境变量 | 自动探测本机浏览器 | Chrome/Chromium/Edge 路径 |
| `GA_E2E_SHOTS` | 环境变量 | `<os.tmpdir()>/game-archive-e2e` | E2E 截图输出目录 |
| `GA_CDP_PORT` | 环境变量 | `9333`（单测直跑未设时自启） | 复用外部调试端口（`run.js` 会忽略） |
| `gameArchiveFrag` | `localStorage` | `[]` | 已收集异常编号数组（`FRAG-01`–`FRAG-18`、`FRAG-20`–`FRAG-25`） |
| `gameArchiveBasement` | `localStorage` | `[]` | 地下室已开柜子编号数组（最多 18 项） |
| `gameArchiveSelf` | `localStorage` | 未设置 | `'1'` 表示已完成 019 号归档（计数 +1） |

## 测试命令

```bash
node tools/check.js              # 校验 archive.js 同步、内联脚本、CSS 配平、外链与乱码
node tools/e2e/run.js            # 全量 E2E（同 all）：24 份档案 + hall + basement + mobile（390px）
node tools/e2e/run.js 005 017    # 仅运行指定编号或标题关键字
node tools/e2e/run.js hall basement mobile
```

每个 E2E 用例独立启动无头 Chrome 并隔离 `localStorage`；部分关卡含自动化策略
（`003` BFS、`013` DFS、`004` 读像素、`007` 对弈、`015` 自动选升级、`016` 跟提示、`017` 验证雪人王通关；
`020` 循环砍价并关弹窗、`021` 全拆四层、`022` 点热区、`023` 打满 12 只、`024` 压缩动画连抓 9 次、`025` 连平三局点第 10 格）。

## 已知问题

- `file://` 协议无法 `fetch`，修改 `archive.json` 后须重新生成 `archive.js`。
- 根 `index.html` 含异步统计外链（`workbuddy-analytics`），`tools/check.js` 已放行。
- 端到端测试不内置浏览器，找不到 Chrome / Chromium 时需设置 `CHROME_PATH`。
- 旧副本 `../kulu-xmas-ad/` 是否删除待确认。

## 致谢

本项目无第三方运行时依赖；页面与测试工具均基于原生 Web API、Node.js 内置模块与 Chrome DevTools Protocol。

## License

当前仓库尚未包含 `LICENSE` 文件，暂未指定开源许可证。
