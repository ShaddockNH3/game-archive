#!/usr/bin/env node
// 档案库体检：node tools/check.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const cp = require('child_process');

const root = path.resolve(__dirname, '..');
const problems = [];
const notes = [];

function walk(dir, acc = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules' || name === '.workbuddy') continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}

// 1. archive.json 与 archive.js 是否同步
const data = JSON.parse(fs.readFileSync(path.join(root, 'archive.json'), 'utf8'));
const expectedJs = '/* 自动生成，请勿手改；改完 archive.json 后运行 node tools/build-archive.js */\n' +
  'window.GAME_ARCHIVE = ' + JSON.stringify(data, null, 2) + ';\n';
const archiveJsPath = path.join(root, 'archive.js');
if (!fs.existsSync(archiveJsPath)) problems.push('缺少 archive.js，先跑 node tools/build-archive.js');
else if (fs.readFileSync(archiveJsPath, 'utf8') !== expectedJs) problems.push('archive.js 与 archive.json 不同步，先跑 node tools/build-archive.js');

// 1.5 主题批次：每条必须有 batch/theme；同批次主题名一致、编号连续，合起来覆盖 001–max（019 除外）
(function checkThemes() {
  const group = new Map();
  for (const g of data.games) {
    if (!g.batch || !g.theme) { problems.push(g.no + ' 缺少 batch/theme 字段'); continue; }
    if (!group.has(g.batch)) group.set(g.batch, { theme: g.theme, nos: [] });
    const it = group.get(g.batch);
    if (it.theme !== g.theme) problems.push('批次 ' + g.batch + ' 主题名不一致：「' + it.theme + '」 vs 「' + g.theme + '」(' + g.no + ')');
    it.nos.push(Number(g.no));
  }
  const allNos = new Set();
  for (const [b, it] of group) {
    const nums = it.nos.slice().sort((x, y) => x - y);
    if (new Set(nums).size !== nums.length) problems.push('批次 ' + b + ' 内有重复编号');
    for (let i = 1; i < nums.length; i++) {
      if (nums[i] !== nums[i - 1] + 1) { problems.push('批次 ' + b + ' 编号不连续: ' + nums[i - 1] + ' → ' + nums[i]); break; }
    }
    nums.forEach((n) => allNos.add(n));
  }
  const maxNo = data.games.reduce((m, g) => Math.max(m, Number(g.no) || 0), 0);
  for (let n = 1; n <= maxNo; n++) {
    if (n === 19) continue;
    if (!allNos.has(n)) problems.push('编号 ' + String(n).padStart(3, '0') + ' 不属于任何主题批次');
  }
  for (const n of allNos) if (n === 19 || n > maxNo) problems.push('主题批次含越界编号: ' + n);
  const numeric = [...group.keys()].filter((b) => b !== 'main' && b !== 'early').sort();
  numeric.forEach((b, i) => {
    const want = String(i + 1).padStart(2, '0');
    if (b !== want) problems.push('主题批次编号应从 01 连续递增：期望 ' + want + '，实际 ' + b);
  });
})();

// 2. 每个条目
for (const g of data.games) {
  const file = path.join(root, g.path);
  if (!fs.existsSync(file)) {
    if (g.status === 'done') problems.push('done 但缺文件: ' + g.path);
    continue;
  }
  const html = fs.readFileSync(file, 'utf8');
  if (!/<\/html>\s*$/i.test(html)) problems.push(g.path + ' 结尾不完整（缺 </html>）');
  if (/(?:src|href)\s*=\s*["']https?:\/\//i.test(html) && !html.includes('workbuddy-analytics')) {
    problems.push(g.path + ' 含外部资源引用，违反离线单文件约定');
  }
  // 内联脚本语法
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  scripts.forEach((m, i) => {
    try {
      new vm.Script(m[1], { filename: g.path + '#script' + i });
    } catch (e) {
      problems.push(g.path + ' 内联脚本语法错误: ' + e.message);
    }
  });
  // 花括号/尖括号配平粗检
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
  let o = 0, c = 0;
  for (const ch of css) { if (ch === '{') o++; else if (ch === '}') c++; }
  if (o !== c) problems.push(g.path + ' CSS 花括号不配平 {=' + o + ' }=' + c);
  // 乱码（替换符 / 控制字符）
  const bad = [...html].filter((ch) => ch === '\uFFFD' || (ch.charCodeAt(0) < 32 && !'\n\t\r'.includes(ch)));
  if (bad.length) problems.push(g.path + ' 含乱码或控制字符 ' + bad.length + ' 个');
  // 测试钩子不得挂在内联事件或点击/按键监听上（防止玩家一键通关；钩子供自动化测试直接调用）
  if (/\bon[a-z]+\s*=\s*["'][^"']*__GA_FINISH/i.test(html)) problems.push(g.path + ' 把 __GA_FINISH 绑在了内联事件上');
  if (/addEventListener\s*\(\s*["'](?:click|pointerdown|mousedown|touchstart|keydown)["']\s*,\s*(?:function\s*\([^)]*\)\s*\{\s*)?(?:window\.)?__GA_FINISH\b/.test(html)) {
    problems.push(g.path + ' 把 __GA_FINISH 直接绑成了点击/按键监听');
  }
  notes.push('  ok  ' + g.no + '  ' + g.slug + '  ' + Math.round(html.length / 1024) + ' KB');
}

// 3. 根页面与地下室等非编号页面
for (const rel of ['index.html', 'basement/index.html']) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) {
    if (rel === 'index.html') notes.push('  --  根 index.html 尚未建立');
    continue;
  }
  const html = fs.readFileSync(file, 'utf8');
  if (!/<\/html>\s*$/i.test(html)) problems.push(rel + ' 结尾不完整（缺 </html>）');
  if (/(?:src|href)\s*=\s*["']https?:\/\//i.test(html) && !html.includes('workbuddy-analytics')) problems.push(rel + ' 含外部资源引用，违反离线单文件约定');
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  scripts.forEach((m, i) => {
    try { new vm.Script(m[1], { filename: rel + '#script' + i }); }
    catch (e) { problems.push(rel + ' 内联脚本语法错误: ' + e.message); }
  });
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
  let o = 0, c = 0;
  for (const ch of css) { if (ch === '{') o++; else if (ch === '}') c++; }
  if (o !== c) problems.push(rel + ' CSS 花括号不配平 {=' + o + ' }=' + c);
  notes.push('  ok  ' + rel + '  ' + Math.round(html.length / 1024) + ' KB');
}

// 4. 目录内所有 html/js 的替换符
for (const f of walk(root)) {
  if (!/\.(html|js|json|md)$/.test(f)) continue;
  const s = fs.readFileSync(f, 'utf8');
  if (s.includes('\uFFFD')) problems.push('乱码字符(U+FFFD): ' + path.relative(root, f));
}

console.log('文件体检：');
notes.forEach((n) => console.log(n));
console.log(problems.length ? '\n问题 ' + problems.length + ' 个：\n- ' + problems.join('\n- ') : '\n全部通过。');
process.exit(problems.length ? 1 : 0);
