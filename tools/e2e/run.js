#!/usr/bin/env node
// 游戏档案 · 端到端测试入口
// 用法:
//   node tools/e2e/run.js              跑全部（108 份单测 + 3403 份新增批量冒烟 + 大厅 + 地下室 + 手机宽度）
//   node tools/e2e/run.js 005 017      只跑指定编号
//   node tools/e2e/run.js hall basement mobile
//   node tools/e2e/run.js all
// 每个测试自己起一个无头 Chrome、跑完自动关闭，互不影响（localStorage 也是干净的）。
// 截图默认存到系统临时目录 game-archive-e2e/，可用环境变量 GA_E2E_SHOTS 指定。
// 需要本机有 Chrome / Chromium（或用 CHROME_PATH 指定）。
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const cdp = require('./cdp');

const TESTS_DIR = path.join(__dirname, 'tests');
const CASES = [
  ['001', '001.js', '骷髅打金服 · 圣诞广告模拟器'],
  ['002', '002.js', '神秘扭蛋机'],
  ['003', '003.js', '数字爬塔 · 雪人阶梯'],
  ['004', '004.js', '蓝色大门 · 驯鹿军团'],
  ['005', '005.js', '骷髅转刀'],
  ['006', '006.js', '拔插销 · 礼物坠落'],
  ['007', '007.js', '离谱象棋'],
  ['008', '008.js', '不要按的按钮'],
  ['009', '009.js', '深夜自动售货机'],
  ['010', '010.js', '404 号房间'],
  ['011', '011.js', '反人类验证码'],
  ['012', '012.js', '老板来了 · 摸鱼模拟器'],
  ['013', '013.js', '彩灯装瓶 · 倒水排序'],
  ['014', '014.js', '加减乘除 · 倍增之门'],
  ['015', '015.js', '道士御剑 · 一刀 999'],
  ['016', '016.js', '羊了个羊 · 圣诞雪堆'],
  ['017', '017.js', '合成大雪球'],
  ['018', '018.js', '土味页游 · 挂机变强'],
  ['020', '020.js', '拼一刀 · 砍价永动机'],
  ['021', '021.js', '拆铁板 · 拧不完的螺丝'],
  ['022', '022.js', '找不同 · 只差一处'],
  ['023', '023.js', '打地鼠 · 它们下班了'],
  ['024', '024.js', '抓娃娃机 · 就差一点'],
  ['025', '025.js', '井字棋 · 它只差一格'],
  ['026', '026.js', '拔针救公主'],
  ['027', '027.js', '画线救狗狗'],
  ['028', '028.js', '搭桥过河'],
  ['029', '029.js', '我的大富翁'],
  ['030', '030.js', '消灭星星'],
  ['031', '031.js', '切绳喂怪兽'],
  ['032', '032.js', '挪车出库'],
  ['033', '033.js', '挤痘痘'],
  ['034', '034.js', '刮刮乐'],
  ['035', '035.js', '跳过广告'],
  ['036', '036.js', '加载到 99%'],
  ['037', '037.js', '我已阅读并同意'],
  ['038', '038.js', '你确定吗？'],
  ['039', '039.js', '请更新到最新版'],
  ['040', '040.js', '新手教程'],
  ['041', '041.js', '隐私保护'],
  ['042', '042.js', '智能纠错'],
  ['043', '043.js', '深夜电梯'],
  ['044', '044.js', '夜班守则'],
  ['045', '045.js', '镜子慢半拍'],
  ['046', '046.js', '第十三个月'],
  ['047', '047.js', '深夜电台'],
  ['048', '048.js', '失物招领处'],
  ['049', '049.js', '楼道声控灯'],
  ['050', '050.js', '醒醒'],
  ['051', '051.js', '2048：留一个 4'],
  ['052', '052.js', '贪吃蛇：别吃自己'],
  ['053', '053.js', '俄罗斯方块：永远是 S'],
  ['054', '054.js', '打砖块：最后一块砖'],
  ['055', '055.js', '吃豆人：镜中豆'],
  ['056', '056.js', '别踩白块'],
  ['057', '057.js', '扫雷：十雷一旗'],
  ['058', '058.js', '记忆大师'],
  ['059', '059.js', '猜拳：慢你半拍'],
  ['060', '060.js', '切水果：别切手机'],
  ['061', '061.js', '小鸟穿门'],
  ['062', '062.js', '翻牌记忆'],
  ['063', '063.js', '拆墙手'],
  ['064', '064.js', '跳一跳'],
  ['065', '065.js', '数羊'],
  ['066', '066.js', '戳泡泡'],
  ['067', '067.js', '叠高楼'],
  ['068', '068.js', '猜数字'],
  ['069', '069.js', '算 24 点'],
  ['070', '070.js', '关灯谜题'],
  ['071', '071.js', '接水管'],
  ['072', '072.js', '数字华容道'],
  ['073', '073.js', '一笔画'],
  ['074', '074.js', '藏宝图'],
  ['075', '075.js', '汉诺塔'],
  ['076', '076.js', '迷宫出口在你身后'],
  ['077', '077.js', '4×4 数独'],
  ['078', '078.js', '天平称重'],
  ['079', '079.js', '质数猎人'],
  ['080', '080.js', '指针几点'],
  ['081', '081.js', '过桥问题'],
  ['082', '082.js', '密码箱'],
  ['083', '083.js', '拔河：对面没人'],
  ['084', '084.js', '黄金矿工'],
  ['085', '085.js', '大转盘抽奖'],
  ['086', '086.js', '连连看'],
  ['087', '087.js', '弹弓小鸟'],
  ['088', '088.js', '保龄球'],
  ['089', '089.js', '汉堡狂热'],
  ['090', '090.js', '电梯调度'],
  ['091', '091.js', '找出不同色'],
  ['092', '092.js', '来电显示'],
  ['093', '093.js', '泡泡龙'],
  ['094', '094.js', '摇骰子'],
  ['095', '095.js', '看图猜成语'],
  ['096', '096.js', '亮灯记忆'],
  ['097', '097.js', '叠杯子'],
  ['098', '098.js', '垃圾分类'],
  ['099', '099.js', '赶地铁'],
  ['100', '100.js', '弹窗清除'],
  ['101', '101.js', '养电子宠物'],
  ['102', '102.js', '打气球'],
  ['103', '103.js', '像素上色'],
  ['104', '104.js', '节奏点按'],
  ['105', '105.js', '番茄钟：休息一下'],
  ['106', '106.js', '拼图交换'],
  ['107', '107.js', '抛硬币'],
  ['108', '108.js', '许愿蜡烛'],
  ['109', '109.js', '制作人员名单'],
  ['new1', 'new1.js', '新增档案 110–333（批量冒烟 + 结局 + 390 宽）'],
  ['new2', 'new2.js', '新增档案 334–556（批量冒烟 + 结局 + 390 宽）'],
  ['new3', 'new3.js', '新增档案 557–779（批量冒烟 + 结局 + 390 宽）'],
  ['new4', 'new4.js', '新增档案 780–1001（批量冒烟 + 结局 + 390 宽）'],
  ['new5', 'new5.js', '新增档案 1002–1101（批量冒烟 + 结局 + 390 宽）'],
  ['new6', 'new6.js', '新增档案 1102–1301（批量冒烟 + 结局 + 390 宽）'],
  ['new7', 'new7.js', '新增档案 1302–1501（批量冒烟 + 结局 + 390 宽）'],
  ['new8', 'new8.js', '新增档案 1502–1651（批量冒烟 + 结局 + 390 宽）'],
  ['new9', 'new9.js', '新增档案 1652–1801（批量冒烟 + 结局 + 390 宽）'],
  ['new10', 'new10.js', '新增档案 1802–1951（批量冒烟 + 结局 + 390 宽）'],
  ['new11', 'new11.js', '新增档案 1952–2101（批量冒烟 + 结局 + 390 宽）'],
  ['new12', 'new12.js', '新增档案 2102–2251（批量冒烟 + 结局 + 390 宽）'],
  ['new13', 'new13.js', '新增档案 2252–2401（批量冒烟 + 结局 + 390 宽）'],
  ['new14', 'new14.js', '新增档案 2402–2501（批量冒烟 + 结局 + 390 宽）'],
  ['new15', 'new15.js', '续卷档案 2502–2651（批量冒烟 + 结局 + 390 宽）'],
  ['new16', 'new16.js', '续卷档案 2652–2801（批量冒烟 + 结局 + 390 宽）'],
  ['new17', 'new17.js', '续卷档案 2802–2951（批量冒烟 + 结局 + 390 宽）'],
  ['new18', 'new18.js', '续卷档案 2952–3101（批量冒烟 + 结局 + 390 宽）'],
  ['new19', 'new19.js', '续卷档案 3102–3251（批量冒烟 + 结局 + 390 宽）'],
  ['new20', 'new20.js', '续卷档案 3252–3401（批量冒烟 + 结局 + 390 宽）'],
  ['new21', 'new21.js', '续卷档案 3402–3501（批量冒烟 + 结局 + 390 宽）'],
  ['new22', 'new22.js', '读者加页 3502 多出来的一页（批量冒烟 + 结局 + 390 宽）'],
  ['new23', 'new23.js', '弱智加页 3503–3507（批量冒烟 + 结局 + 390 宽）'],
  ['new24', 'new24.js', '神人加页 3508–3512（批量冒烟 + 结局 + 390 宽）'],
  ['hall', 'hall.js', '大厅：卡片、编号统计、地下室入口与 019 标记'],
  ['hallfilter', 'hall-filter.js', '大厅工具栏：搜索、类别筛选、空结果与随便一份'],
  ['hallindex', 'hall-index.js', '大厅索引：主题批次、通关进度、排序与随机优先未通关'],
  ['hallreturn', 'hall-return.js', '大厅返回定位：从档案退回时回到刚才那一格'],
  ['hallegs', 'hall-eggs.js', '大厅彩蛋：搜索暗号、彩蛋档案清单、Konami、连点'],
  ['realplay', 'realplay.js', '真通关抽检：8 份不调钩子、真实点按/按键打到结局'],
  ['basement', 'basement.js', '地下室：18 个柜子 → 019 号柜 → 归档结局'],
  ['mobile', 'mobile.js', '手机 390 宽：全部页面无横向溢出'],
];
const PER_TEST_TIMEOUT = 240000;

function usage() {
  console.log('用法: node tools/e2e/run.js [编号...|hall|basement|mobile|all]');
  console.log('可用: ' + CASES.map((c) => c[0]).join(' '));
}

function pick(args) {
  if (!args.length || args.includes('all')) return CASES.slice();
  const out = [];
  for (const a of args) {
    const hit = CASES.filter((c) => c[0] === a || c[2].includes(a));
    if (!hit.length) {
      console.error('未知测试: ' + a);
      usage();
      process.exit(2);
    }
    for (const c of hit) if (!out.includes(c)) out.push(c);
  }
  return out;
}

const args = process.argv.slice(2).filter((a) => a !== '--');
const picked = pick(args);

(async () => {
  fs.mkdirSync(cdp.SHOTS, { recursive: true });
  try { cdp.chromePath(); } catch (e) { console.error(e.message); process.exit(1); }
  console.log('Chrome: ' + cdp.chromePath());
  console.log('截图目录: ' + cdp.SHOTS + '\n');

  const env = { ...process.env };
  delete env.GA_CDP_PORT; // 每个测试自起 Chrome，不共用外部端口
  const results = [];
  for (const [key, file, label] of picked) {
    const full = path.join(TESTS_DIR, file);
    console.log('===== ' + key + ' · ' + label + ' =====');
    const t0 = Date.now();
    if (!fs.existsSync(full)) {
      console.log('FAIL 缺少测试文件 ' + file);
      results.push({ key, label, pass: false, ms: 0 });
      continue;
    }
    const r = cp.spawnSync(process.execPath, [full], { env, timeout: PER_TEST_TIMEOUT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    if (r.stdout) process.stdout.write(r.stdout);
    if (r.stderr) process.stderr.write(r.stderr);
    const ms = Date.now() - t0;
    const pass = r.status === 0;
    if (r.error && r.error.code === 'ETIMEDOUT') console.log('FAIL 超时（' + PER_TEST_TIMEOUT / 1000 + 's）');
    else if (r.status === null) console.log('FAIL 被信号终止: ' + r.signal);
    results.push({ key, label, pass, ms });
    console.log('');
  }

  console.log('===== 汇总 =====');
  for (const r of results) {
    console.log((r.pass ? 'PASS' : 'FAIL') + '  ' + r.key.padEnd(8) + (r.ms / 1000).toFixed(1).padStart(6) + 's  ' + r.label);
  }
  const fails = results.filter((r) => !r.pass);
  console.log('\n通过 ' + (results.length - fails.length) + ' / ' + results.length + (fails.length ? '，失败: ' + fails.map((f) => f.key).join(', ') : ''));
  process.exit(fails.length ? 1 : 0);
})().catch((e) => {
  console.error('运行器出错:', (e && e.message) || e);
  process.exit(1);
});
