#!/usr/bin/env node
// 新增档案体检（110–1501）：node tools/check-new.js [起始] [结束] [--smoke] [--verbose]
// 静态检查：目录/命名/meta/单文件约定/内联脚本语法/CSS 配平/结局钩子/批次内相似度
// --smoke：启动一次无头 Chrome，逐份以 390 宽打开 → 调 window.__GA_FINISH() → 校验结局层、FRAG 入库、无报错、无横向溢出
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const gamesDir = path.join(root, 'games');
const rawArgs = process.argv.slice(2);
const smoke = rawArgs.includes('--smoke');
const verbose = rawArgs.includes('--verbose');
const nums = rawArgs.filter((a) => /^\d+$/.test(a)).map(Number);
const from = nums[0] || 110;
const to = nums[1] || nums[0] || 1501;
const CATS = ['ad', 'puzzle', 'mystery', 'meta', 'classic'];

const numStr = (n) => String(n).padStart(3, '0');

function parseAttrs(tag) {
  const out = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(tag))) out[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3];
  return out;
}

function shingles(str) {
  const s = String(str).replace(/[\s'"`]/g, '').replace(/\d+/g, '0');
  const set = new Set();
  const K = 14;
  for (let i = 0; i + K <= s.length; i += 3) set.add(s.slice(i, i + K));
  return set;
}
function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  const small = a.size < b.size ? a : b;
  const big = a.size < b.size ? b : a;
  for (const x of small) if (big.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

function findDirs(no) {
  const prefix = numStr(no) + '-';
  return fs.readdirSync(gamesDir).filter((n) => {
    if (!n.startsWith(prefix)) return false;
    const full = path.join(gamesDir, n);
    return fs.statSync(full).isDirectory() && /^\d+-\d/.test(n) === false && new RegExp('^' + numStr(no) + '-[a-z0-9-]+$').test(n);
  });
}
function findLoose(no) {
  const prefix = numStr(no) + '-';
  return fs.readdirSync(gamesDir).filter((n) => n.startsWith(prefix) && !findDirs(no).includes(n));
}

function checkOne(no) {
  const probs = [];
  const dirs = findDirs(no);
  const loose = findLoose(no);
  if (loose.length) probs.push('目录名不合规: ' + loose.join(', '));
  if (dirs.length === 0) { probs.push('缺目录 games/' + numStr(no) + '-<slug>/'); return { probs }; }
  if (dirs.length > 1) { probs.push('同一编号有多个目录: ' + dirs.join(', ')); return { probs }; }
  const dir = dirs[0];
  const rel = 'games/' + dir + '/index.html';
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) { probs.push(rel + ' 不存在'); return { probs, rel }; }
  const extra = fs.readdirSync(path.join(root, 'games', dir)).filter((f) => f !== 'index.html');
  if (extra.length) probs.push(rel + ' 目录下有多余文件: ' + extra.join(', '));
  const html = fs.readFileSync(full, 'utf8');
  const bytes = Buffer.byteLength(html, 'utf8');
  if (bytes < 2800) probs.push(rel + ' 太小（' + bytes + 'B < 2800B），不像完整游戏');
  if (bytes > 60000) probs.push(rel + ' 太大（' + Math.round(bytes / 1024) + 'KB > 60KB）');
  if (!/<\/html>\s*$/i.test(html)) probs.push(rel + ' 结尾不完整（缺 </html>）');
  if (/(?:src|href)\s*=\s*["'](?:https?:)?\/\//i.test(html)) probs.push(rel + ' 含外链，违反离线单文件约定');
  if (/\b(fetch|XMLHttpRequest|importScripts)\s*\(/.test(html)) probs.push(rel + ' 使用了网络请求 API');
  if (/\uFFFD/.test(html) || [...html].some((ch) => ch.charCodeAt(0) < 32 && !'\n\t\r'.includes(ch))) probs.push(rel + ' 含乱码或控制字符');

  // meta
  const metas = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = parseAttrs(m[0]);
    if (a.name && a.name.toLowerCase().startsWith('ga:')) metas[a.name.toLowerCase().slice(3)] = a.content || '';
  }
  for (const k of ['title', 'tagline', 'category']) {
    if (!metas[k] || !metas[k].trim()) probs.push(rel + ' 缺少 <meta name="ga:' + k + '" content="...">');
  }
  if (metas.category && !CATS.includes(metas.category.trim())) probs.push(rel + ' ga:category 只能是 ' + CATS.join('/') + '，现在是 "' + metas.category + '"');
  if (metas.title && !metas.tagline) probs.push(rel + ' 缺 tagline');
  if (metas.tagline && (metas.tagline.length < 6 || metas.tagline.length > 70)) probs.push(rel + ' ga:tagline 长度 ' + metas.tagline.length + '，应在 6–70 字');
  if (metas.title && (metas.title.length < 2 || metas.title.length > 26)) probs.push(rel + ' ga:title 长度 ' + metas.title.length + '，应在 2–26 字');
  if (!/<title>[^<]+<\/title>/i.test(html)) probs.push(rel + ' 缺少 <title>');
  if (!/name=["']viewport["']/i.test(html)) probs.push(rel + ' 缺少 viewport meta');

  // 结局约定
  const frag = 'FRAG-' + no;
  if (!/window\.__GA_FINISH\s*=/.test(html)) probs.push(rel + ' 未暴露 window.__GA_FINISH');
  if (!html.includes('gameArchiveFrag')) probs.push(rel + ' 未写入 localStorage.gameArchiveFrag');
  if (!html.includes(frag)) probs.push(rel + ' 未出现 ' + frag);
  if (!/id=["']overlay["']/.test(html)) probs.push(rel + ' 缺少 id="overlay" 结局层');
  if (!/class=["'][^"']*\bfrag\b/.test(html)) probs.push(rel + ' 结局层缺少 .frag 徽标');
  if (!/href=["']\.\.\/\.\.\/index\.html["']/.test(html)) probs.push(rel + ' 缺少返回大厅链接 ../../index.html');
  if (/TODO|FIXME|占位|占位符|lorem ipsum/i.test(html)) probs.push(rel + ' 含 TODO/占位 字样');

  // 内联脚本语法
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n');
  if (!scripts.trim()) probs.push(rel + ' 没有内联脚本');
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { new vm.Script(m[1], { filename: rel + '#script' }); }
    catch (e) { probs.push(rel + ' 内联脚本语法错误: ' + e.message); }
  }
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
  let o = 0, c = 0;
  for (const ch of css) { if (ch === '{') o++; else if (ch === '}') c++; }
  if (o !== c) probs.push(rel + ' CSS 花括号不配平 {=' + o + ' }=' + c);
  if (!/<body[\s>]/i.test(html)) probs.push(rel + ' 缺少 <body>');

  const slug = dir.slice(String(no).length + 1);
  return { probs, rel, slug, no, title: metas.title || '', tagline: metas.tagline || '', signals: shingles(scripts) };
}

const items = [];
const allProbs = [];
for (let no = from; no <= to; no++) {
  const r = checkOne(no);
  if (r.probs.length) allProbs.push(...r.probs.map((p) => '[' + numStr(no) + '] ' + p));
  if (r.rel) items.push(r);
}

// 批次内重复检查：slug / 标题 / 脚本相似度
const slugMap = new Map();
const titleMap = new Map();
for (const it of items) {
  if (it.slug) {
    if (slugMap.has(it.slug)) allProbs.push('[' + numStr(it.no) + '] slug 与 ' + slugMap.get(it.slug) + ' 重复: ' + it.slug);
    else slugMap.set(it.slug, numStr(it.no));
  }
  if (it.title) {
    if (titleMap.has(it.title)) allProbs.push('[' + numStr(it.no) + '] 标题与 ' + titleMap.get(it.title) + ' 重复: ' + it.title);
    else titleMap.set(it.title, numStr(it.no));
  }
}
let simCount = 0;
for (let i = 0; i < items.length; i++) {
  for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (!a.signals || !b.signals) continue;
    const s = jaccard(a.signals, b.signals);
    if (s >= 0.42) {
      simCount++;
      allProbs.push('[' + numStr(a.no) + '] 与 [' + numStr(b.no) + '] 脚本相似度 ' + s.toFixed(2) + '（疑似换皮，必须重写其中一份）');
    }
  }
}

console.log('体检范围: ' + numStr(from) + '–' + numStr(to) + '（' + (to - from + 1) + ' 个编号，找到 ' + items.length + ' 份文件）');
if (verbose) for (const it of items) if (it.rel) console.log('  ok  ' + numStr(it.no) + '  ' + it.slug + '  ' + Math.round(fs.statSync(path.join(root, it.rel)).size / 1024) + ' KB  ' + it.title);
if (allProbs.length) {
  console.log('\n静态问题 ' + allProbs.length + ' 个：');
  for (const p of allProbs.slice(0, 200)) console.log(' - ' + p);
  if (allProbs.length > 200) console.log('  …还有 ' + (allProbs.length - 200) + ' 条');
} else {
  console.log('静态体检全部通过' + (simCount ? '' : '，批次内无高相似脚本'));
}

if (!smoke) process.exit(allProbs.length ? 1 : 0);

(async () => {
  const cdp = require('./e2e/cdp');
  const smokeFails = [];
  const smokeStart = Date.now();
  const targets = items.filter((it) => it.rel);
  console.log('\n开始冒烟测试：' + targets.length + ' 份，390×844 无头 Chrome');
  for (const it of targets) {
    const label = numStr(it.no) + ' ' + it.slug;
    let p = null;
    try {
      p = await cdp.open(cdp.BASE + it.rel, 390, 844);
      let ready = false;
      for (let k = 0; k < 80; k++) {
        await cdp.sleep(20);
        try { if (await p.evaluate('document.readyState') === 'complete') { ready = true; break; } } catch (e) {}
      }
      if (!ready) throw new Error('页面未在 1.6s 内加载完成');
      await cdp.sleep(40);
      const init = await p.evaluate(`(() => ({
        sw: Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0),
        cw: document.documentElement.clientWidth,
        hook: typeof window.__GA_FINISH,
        frag: 'FRAG-${numStr(it.no)}'
      }))()`);
      if (init.hook !== 'function') smokeFails.push(label + ' · window.__GA_FINISH 不是函数（' + init.hook + '）');
      if (init.sw > init.cw + 1) smokeFails.push(label + ' · 390 宽横向溢出 scrollWidth=' + init.sw + ' clientWidth=' + init.cw);
      if (p.errors.length) smokeFails.push(label + ' · 初始化控制台报错: ' + p.errors.join(' | ').slice(0, 300));
      if (init.hook === 'function') {
        const call = await p.evaluate(`(() => { try { window.__GA_FINISH(); return 'ok'; } catch (e) { return 'ERR: ' + e.message; } })()`);
        if (call !== 'ok') smokeFails.push(label + ' · 调用 __GA_FINISH 抛错: ' + call);
        else {
          await cdp.sleep(60);
          const end = await p.evaluate(`(() => {
            var o = document.getElementById('overlay');
            var cs = o ? getComputedStyle(o) : null;
            var f = o ? o.querySelector('.frag') : null;
            var arr = [];
            try { arr = JSON.parse(localStorage.getItem('gameArchiveFrag') || '[]'); } catch (e) {}
            return {
              on: !!o && (o.classList.contains('on') || (cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0')),
              fragText: f ? f.textContent : '',
              stored: Array.isArray(arr) && arr.indexOf('FRAG-${numStr(it.no)}') >= 0
            };
          })()`);
          if (!end.on) smokeFails.push(label + ' · 调用 __GA_FINISH 后结局层未显示（#overlay 没有 .on / 仍不可见）');
          if (!end.stored) smokeFails.push(label + ' · 调用 __GA_FINISH 后 localStorage.gameArchiveFrag 没有 FRAG-' + numStr(it.no));
          if (!String(end.fragText).includes('FRAG-' + numStr(it.no))) smokeFails.push(label + ' · 结局层 .frag 未显示 FRAG-' + numStr(it.no) + '（实际: ' + JSON.stringify(end.fragText).slice(0, 80) + '）');
        }
      }
      if (p.errors.length) smokeFails.push(label + ' · 运行期报错: ' + p.errors.join(' | ').slice(0, 300));
    } catch (e) {
      smokeFails.push(label + ' · 冒烟异常: ' + ((e && e.message) || e).slice(0, 300));
    }
    try { if (p) await p.close(); } catch (e) {}
    if (targets.length > 40 && (targets.indexOf(it) + 1) % 20 === 0) console.log('  …已测 ' + (targets.indexOf(it) + 1) + ' / ' + targets.length);
  }
  const secs = ((Date.now() - smokeStart) / 1000).toFixed(1);
  if (smokeFails.length) {
    console.log('\n冒烟失败 ' + smokeFails.length + ' 条（' + secs + 's）：');
    for (const f of smokeFails) console.log(' - ' + f);
  } else {
    console.log('冒烟全部通过（' + targets.length + ' 份，' + secs + 's）');
  }
  const failed = allProbs.length || smokeFails.length;
  cdp.done(failed ? 1 : 0);
})().catch((e) => {
  console.error('冒烟运行器出错:', (e && e.stack) || e);
  process.exit(1);
});
