// 真通关抽检：不调用 window.__GA_FINISH，只靠真实点击 / 键盘把游戏打到结局
// 覆盖 8 个批次位置：110（批次 01 数字与算术）、1001（批次 15 音乐与声音 + 终章）、
// 1458（批次 25 历史与民俗）、1502（批次 26 海洋与渔港）、2408（批次 39 铁路与车站）、
// 2489 / 2501（批次 40 时间与终章）、3502（批次 56 读者加页）。
// 每份进入后先把 __GA_FINISH 换成只记录调用的空壳，确保结局来自游戏自己的胜负逻辑。
const path = require('path');
const fs = require('fs');
const { open, BASE, ROOT, sleep, done } = require('../cdp');
const { makeChk } = require('../lib');

const chk = makeChk();
let p;

async function goto(rel) {
  p.errors.length = 0;
  await p.send('Page.navigate', { url: BASE + rel });
  const deadline = Date.now() + 4000;
  let ready = false;
  while (Date.now() < deadline) {
    try {
      const r = await p.evaluate(`({ ok: document.readyState === 'complete' && location.pathname.endsWith(${JSON.stringify(rel)}) })`);
      if (r && r.ok) { ready = true; break; }
    } catch (e) {}
    await sleep(30);
  }
  if (!ready) throw new Error('页面未就绪: ' + rel);
  await sleep(90);
  // 把测试钩子换成只记录调用的空壳：游戏自己若偷偷调它，cheat 会被记为 true
  await p.evaluate(`window.__CHEAT_CALLED = false; window.__GA_FINISH = function () { window.__CHEAT_CALLED = true; };`);
}

async function result(frag) {
  return p.evaluate(`(() => {
    var ov = document.getElementById('overlay');
    var stored = [];
    try { stored = JSON.parse(localStorage.getItem('gameArchiveFrag') || '[]'); } catch (e) {}
    return {
      overlay: !!(ov && ov.classList.contains('on')),
      fragText: (document.querySelector('.frag') || {}).textContent || '',
      stored: stored.indexOf(${JSON.stringify(frag)}) >= 0,
      cheat: !!window.__CHEAT_CALLED,
      title: (document.getElementById('ctitle') || {}).textContent || ''
    };
  })()`);
}

// ---------- 110 罗马数字黑市：读罗马数字，点对应的阿拉伯数字，8 单 ----------
async function play110() {
  const RV = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  const toInt = (s) => {
    let n = 0;
    for (let i = 0; i < s.length; i++) {
      const v = RV[s[i]], w = RV[s[i + 1]] || 0;
      n += v < w ? -v : v;
    }
    return n;
  };
  for (let r = 0; r < 8; r++) {
    const st = await p.evaluate(`(() => ({
      ro: document.getElementById('roman').textContent.trim(),
      opts: Array.prototype.map.call(document.querySelectorAll('#opts .opt'), function (b) { return b.textContent.trim(); })
    }))()`);
    const want = String(toInt(st.ro));
    const idx = st.opts.indexOf(want);
    if (idx < 0) throw new Error('第 ' + (r + 1) + ' 单找不到 ' + st.ro + ' → ' + want + '（选项 ' + st.opts.join('/') + '）');
    await p.evaluate(`document.querySelectorAll('#opts .opt')[${idx}].click()`);
    await sleep(640);
  }
  await sleep(350);
}

// ---------- 1001 第一千份档案：掀开十卷 → 补 019 盖地下室章 → 总账改 1000 落笔 ----------
async function play1001() {
  await p.evaluate(`document.querySelectorAll('#volgrid .vol').forEach(function (b) { b.click(); })`);
  await sleep(140);
  const tallyOn = await p.evaluate(`document.getElementById('tally').className`);
  if (tallyOn.indexOf('on') < 0) throw new Error('十卷点完没有出清点结果');
  await p.evaluate(`(function () {
    document.querySelector('#numPicks .pick[data-n="19"]').click();
    document.querySelector('#stampPicks .stamp[data-s="basement"]').click();
    document.getElementById('fixBtn').click();
  })()`);
  await sleep(140);
  await p.evaluate(`document.querySelector('#steppers button[data-d="-1"]').click()`);
  await sleep(60);
  await p.evaluate(`document.getElementById('signBtn').click()`);
  await sleep(1200);
}

// ---------- 1458 殿试五关：从页面源码解析题库，五题都点正确选项，才不折朱笔 ----------
let EXAM_BANK = null;
function loadExamBank() {
  const src = fs.readFileSync(path.join(ROOT, 'games/1458-palace-exam-ladder/index.html'), 'utf8');
  const m = src.match(/var BANK = (\[[\s\S]*?\n  \]);/);
  if (!m) throw new Error('1458 题库解析失败');
  EXAM_BANK = new Function('return ' + m[1])();
}
async function play1458() {
  for (let r = 0; r < 5; r++) {
    const q = await p.evaluate(`document.getElementById('qtext').textContent.trim()`);
    const item = EXAM_BANK.find((b) => b.q === q);
    if (!item) throw new Error('题库里找不到题目: ' + q);
    const right = item.o[item.a];
    const clicked = await p.evaluate(`(() => {
      var want = ${JSON.stringify(right)};
      var opts = Array.prototype.slice.call(document.querySelectorAll('#opts .opt'));
      var hit = opts.filter(function (b) { return b.textContent.replace(/^[A-D]/, '').trim() === want; })[0];
      if (!hit) return false;
      hit.click();
      return true;
    })()`);
    if (!clicked) throw new Error('第 ' + (r + 1) + ' 题找不到选项「' + right + '」');
    await sleep(r === 4 ? 1000 : 1250);
  }
  await sleep(900);
}

// ---------- 1502 潮汐刻度盘：读通告目标/误差，用 ±0.1 微调键把水面推进窄缝，六次都按定潮 ----------
async function play1502() {
  for (let r = 0; r < 6; r++) {
    const st = await p.evaluate(`({
      cur: parseFloat(document.getElementById('cur').textContent),
      tgt: parseFloat(document.getElementById('tgt').textContent),
      tol: parseFloat(document.getElementById('tolTxt').textContent)
    })`);
    const steps = Math.round((st.tgt - st.cur) / 0.1);
    if (steps !== 0) {
      const btn = steps > 0 ? 'up' : 'dn';
      await p.evaluate(`(function () { var b = document.getElementById('${btn}'); for (var i = 0; i < ${Math.abs(steps)}; i++) b.click(); })()`);
    }
    const chk2 = await p.evaluate(`({ cur: parseFloat(document.getElementById('cur').textContent), tgt: parseFloat(document.getElementById('tgt').textContent), tol: parseFloat(document.getElementById('tolTxt').textContent) })`);
    if (Math.abs(chk2.cur - chk2.tgt) > chk2.tol) throw new Error('第 ' + (r + 1) + ' 潮没停进窄缝: ' + chk2.cur + ' vs ' + chk2.tgt + ' ±' + chk2.tol);
    await p.evaluate(`document.getElementById('lock').click()`);
    await sleep(1000);
  }
  await sleep(350);
}

// ---------- 2408 道岔扳手：六把相邻联动的灯，从当前局面 BFS 到全「直」 ----------
function solveLightsOut(start, n) {
  const eff = [];
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let d = -1; d <= 1; d++) { const c = i + d; if (c >= 0 && c < n) m |= 1 << c; }
    eff.push(m);
  }
  const size = 1 << n;
  const dist = new Array(size).fill(-1), prev = new Array(size).fill(-1), via = new Array(size).fill(-1);
  dist[start] = 0;
  const q = [start];
  while (q.length) {
    const cur = q.shift();
    if (cur === 0) break;
    for (let i = 0; i < n; i++) {
      const nx = cur ^ eff[i];
      if (dist[nx] < 0) { dist[nx] = dist[cur] + 1; prev[nx] = cur; via[nx] = i; q.push(nx); }
    }
  }
  if (dist[0] < 0) return null;
  const seq = [];
  let c = 0;
  while (c !== start) { seq.push(via[c]); c = prev[c]; }
  return seq.reverse();
}
async function play2408() {
  const bits = await p.evaluate(`(() => {
    var s = 0;
    Array.prototype.forEach.call(document.querySelectorAll('#rack .sw'), function (b, i) { if (b.className.indexOf('on') >= 0) s |= (1 << i); });
    return s;
  })()`);
  const seq = solveLightsOut(bits, 6);
  if (!seq) throw new Error('2408 当前局面无解: ' + bits);
  for (const i of seq) {
    await p.evaluate(`document.querySelectorAll('#rack .sw')[${i}].click()`);
    await sleep(30);
  }
  await sleep(950);
}

// ---------- 2489 沙漏迷宫：三层推箱子，从 DOM 读图 BFS，用方向键走 ----------
function solveSokoban(W, H, walls, targets, boxes, player) {
  const tset = new Set(targets);
  const key = (px, py, bs) => px + ',' + py + '|' + bs.slice().sort().join(';');
  const startBoxes = boxes.slice().sort();
  const startK = key(player[0], player[1], startBoxes);
  const dirs = [[0, -1, 'ArrowUp'], [0, 1, 'ArrowDown'], [-1, 0, 'ArrowLeft'], [1, 0, 'ArrowRight']];
  const prev = new Map([[startK, null]]);
  const q = [{ px: player[0], py: player[1], boxes: startBoxes, k: startK }];
  let goal = null;
  while (q.length && !goal) {
    const cur = q.shift();
    if (cur.boxes.every((b) => tset.has(b))) { goal = cur; break; }
    for (const [dx, dy, name] of dirs) {
      const nx = cur.px + dx, ny = cur.py + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || walls[ny][nx]) continue;
      const nk = nx + ',' + ny;
      const bi = cur.boxes.indexOf(nk);
      let boxes = cur.boxes;
      if (bi >= 0) {
        const bx = nx + dx, by = ny + dy;
        if (bx < 0 || by < 0 || bx >= W || by >= H || walls[by][bx]) continue;
        const bk = bx + ',' + by;
        if (cur.boxes.indexOf(bk) >= 0) continue;
        boxes = cur.boxes.slice();
        boxes[bi] = bk;
        boxes.sort();
      }
      const k = key(nx, ny, boxes);
      if (prev.has(k)) continue;
      prev.set(k, { from: cur.k, move: name });
      const node = { px: nx, py: ny, boxes: boxes, k: k };
      if (boxes.every((b) => tset.has(b))) { goal = node; break; }
      q.push(node);
    }
  }
  if (!goal) return null;
  const moves = [];
  let k = goal.k;
  while (prev.get(k)) { const e = prev.get(k); moves.push(e.move); k = e.from; }
  return moves.reverse();
}
async function play2489() {
  for (let lv = 0; lv < 3; lv++) {
    const st = await p.evaluate(`(() => {
      var board = document.getElementById('board');
      var cells = board.querySelectorAll('.cell');
      var cols = (board.style.gridTemplateColumns || '').match(/repeat\\((\\d+)/);
      return {
        W: cols ? Number(cols[1]) : 0,
        cells: Array.prototype.map.call(cells, function (c) {
          return {
            wall: c.className.indexOf('wall') >= 0,
            target: c.className.indexOf('target') >= 0,
            box: !!c.querySelector('.bag'),
            me: !!c.querySelector('.me')
          };
        })
      };
    })()`);
    if (!st.W || st.cells.length % st.W !== 0) throw new Error('第 ' + (lv + 1) + ' 间读格子失败: W=' + st.W + ' n=' + st.cells.length);
    const H = st.cells.length / st.W;
    const walls = [], targets = [], boxes = [];
    let player = null;
    st.cells.forEach((c, idx) => {
      const x = idx % st.W, y = Math.floor(idx / st.W);
      if (!walls[y]) walls[y] = [];
      if (c.wall) { walls[y][x] = true; return; }
      walls[y][x] = false;
      if (c.target) targets.push(x + ',' + y);
      if (c.box) boxes.push(x + ',' + y);
      if (c.me) player = [x, y];
    });
    if (!player) throw new Error('第 ' + (lv + 1) + ' 间没找到小人');
    const moves = solveSokoban(st.W, H, walls, targets, boxes, player);
    if (!moves) throw new Error('第 ' + (lv + 1) + ' 间无解');
    for (const mv of moves) {
      await p.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(mv)}, bubbles: true, cancelable: true }))`);
      await sleep(22);
    }
    await sleep(lv < 2 ? 1250 : 1150);
  }
  await sleep(350);
}

// ---------- 2501 终章档案：三段份数调成 18 / 982 / 1500 → 指出 019 → 关五盏灯 → 落款 019 ----------
async function play2501() {
  const wants = [18, 982, 1500];
  for (let i = 0; i < 3; i++) {
    let left = wants[i];
    for (const d of [100, 10, 1]) {
      const times = Math.floor(left / d);
      left %= d;
      if (times) {
        await p.evaluate(`(function () { var b = document.querySelector('#rows button[data-i="${i}"][data-d="${d}"]'); for (var k = 0; k < ${times}; k++) b.click(); })()`);
      }
    }
  }
  const sum = await p.evaluate(`document.getElementById('sumTxt').textContent`);
  if (sum !== '2500') throw new Error('第一章合计不是 2500: ' + sum);
  await p.evaluate(`document.getElementById('ch1Go').click()`);
  await sleep(120);
  await p.evaluate(`document.querySelector('#strip button[data-v="019"]').click()`);
  await sleep(100);
  await p.evaluate(`document.querySelectorAll('#lamps .lamp').forEach(function (b) { b.click(); })`);
  await sleep(100);
  await p.evaluate(`(function () {
    var input = document.getElementById('sigInput');
    input.value = '019';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('sigBtn').click();
  })()`);
  await sleep(400);
}

// ---------- 3502 多出来的一页：填目录卡 → 两段清样点出假话 → 最后一帖排 3501/3502/白页/白页 → 折起来 → 归档 ----------
async function play3502() {
  // 第一章：先点字块、再按进对应格（编号 3502 / 标题 多出来的一页 / 分类 meta / 片段 FRAG-3502）
  async function place(tokText, slotLabel) {
    const r = await p.evaluate(`(function () {
      function pick(list, ok) { for (var i = 0; i < list.length; i++) { if (ok(list[i])) return list[i]; } return null; }
      var t = pick(document.querySelectorAll('#tokens .tok'), function (b) {
        return b.textContent.trim() === ${JSON.stringify(tokText)} && !b.classList.contains('gone') && !b.classList.contains('idle');
      });
      if (!t) return 'NO_TOKEN:' + ${JSON.stringify(tokText)};
      t.click();
      var sl = pick(document.querySelectorAll('#slots .slot'), function (b) {
        var lb = b.querySelector('.lb'); return lb && lb.textContent.trim() === ${JSON.stringify(slotLabel)};
      });
      if (!sl) return 'NO_SLOT:' + ${JSON.stringify(slotLabel)};
      sl.click();
      return 'ok';
    })()`);
    if (r !== 'ok') throw new Error('第一章放字失败 ' + r);
    await sleep(80);
  }
  await place('3502', '编号');
  await place('多出来的一页', '标题');
  await place('meta', '分类');
  await place('FRAG-3502', '片段');
  await sleep(200);

  // 第二章：两段清样各点第 3 行（唯一假话），答对后约 1.1s 自动翻段
  for (let round = 0; round < 2; round++) {
    const msg = await p.evaluate(`(function () {
      var lns = document.querySelectorAll('#proof .ln');
      if (lns.length !== 3) return 'LINES:' + lns.length;
      lns[2].click();
      return 'ok';
    })()`);
    if (msg !== 'ok') throw new Error('第二章点假话失败 ' + msg);
    await sleep(1350);
  }
  await sleep(300);

  // 第三章：四格按 3501 / 3502 / 白页 / 白页
  async function tile(tokText, idx) {
    const r = await p.evaluate(`(function () {
      var list = document.querySelectorAll('#tiles .tok'), t = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i].textContent.trim() === ${JSON.stringify(tokText)} && !list[i].classList.contains('gone')) { t = list[i]; break; }
      }
      if (!t) return 'NO_TILE:' + ${JSON.stringify(tokText)};
      t.click();
      var pk = document.querySelectorAll('#sheet4 .pocket')[${idx}];
      if (!pk) return 'NO_POCKET';
      pk.click();
      return 'ok';
    })()`);
    if (r !== 'ok') throw new Error('第三章排页失败 ' + r);
    await sleep(80);
  }
  await tile('3501', 0);
  await tile('3502', 1);
  await tile('白页', 2);
  await tile('白页', 3);
  await p.evaluate(`document.getElementById('bindGo').click()`);
  await sleep(250);
  await p.evaluate(`document.getElementById('fileBtn').click()`);
  await sleep(450);
}

(async () => {
  loadExamBank();
  p = await open(BASE + 'games/110-roman-market/index.html', 1100, 950);
  await sleep(300);
  await p.evaluate(`localStorage.clear(); sessionStorage.clear();`);

  const cases = [
    ['games/110-roman-market/index.html', 'FRAG-110', '110 罗马数字黑市（批次 01）', play110],
    ['games/1001-the-thousandth-file/index.html', 'FRAG-1001', '1001 第一千份档案（批次 15）', play1001],
    ['games/1458-palace-exam-ladder/index.html', 'FRAG-1458', '1458 殿试五关（批次 25）', play1458],
    ['games/1502-tide-gauge-dial/index.html', 'FRAG-1502', '1502 潮汐刻度盘（批次 26）', play1502],
    ['games/2408-switch-lever/index.html', 'FRAG-2408', '2408 道岔扳手（批次 39）', play2408],
    ['games/2489-hourglass-maze/index.html', 'FRAG-2489', '2489 沙漏迷宫（批次 40）', play2489],
    ['games/2501-finale-archive/index.html', 'FRAG-2501', '2501 终章档案（批次 40）', play2501],
    ['games/3502-extra-page/index.html', 'FRAG-3502', '3502 多出来的一页（批次 56 读者加页）', play3502],
  ];

  for (const [rel, frag, label, play] of cases) {
    try {
      await goto(rel);
      await play();
      const r = await result(frag);
      chk(r.overlay && r.fragText.indexOf('已收入') >= 0 && r.stored && !r.cheat,
        label + '：真实点按通关并收入 ' + frag,
        JSON.stringify(r));
      chk(p.errors.length === 0, label + '：无控制台报错', p.errors.slice(0, 2).join(' | '));
      if (rel.indexOf('2501') >= 0) chk(r.title.indexOf('019') >= 0, '2501：落款 019 触发隐藏结局', r.title);
    } catch (e) {
      chk(false, label + '：真实操作通关', '出错: ' + (e && e.message));
    }
  }

  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' realplay');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
