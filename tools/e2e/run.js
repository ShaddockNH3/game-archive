#!/usr/bin/env node
// 游戏档案 · 端到端测试入口
// 用法:
//   node tools/e2e/run.js              跑全部（24 份档案 + 大厅 + 地下室 + 手机宽度）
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
  ['hall', 'hall.js', '大厅：卡片、编号统计、地下室入口与 019 标记'],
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
