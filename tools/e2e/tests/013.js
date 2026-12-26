// 013 彩灯装瓶 · 倒水排序：DFS 求解，实际倒水走完 2 局 × 10 关
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

function solvePour(tubes) {
  const CAP = 4;
  const key = (t) => t.map((x) => x.join(',')).sort().join('|');
  const top = (t) => (t.length ? t[t.length - 1] : null);
  const solved = (t) => t.every((x) => x.length === 0 || (x.length === CAP && x.every((c) => c === x[0])));
  const seen = new Set();
  let nodes = 0;
  const LIMIT = 250000;
  const path = [];
  function dfs(t, depth) {
    if (solved(t)) return true;
    if (++nodes > LIMIT || depth > 260) return false;
    const k = key(t);
    if (seen.has(k)) return false;
    seen.add(k);
    const moves = [];
    for (let i = 0; i < t.length; i++) {
      if (!t[i].length) continue;
      const c = top(t[i]);
      let run = 0;
      for (let p = t[i].length - 1; p >= 0 && t[i][p] === c; p--) run++;
      if (run === CAP) continue; // 已装满同色
      for (let j = 0; j < t.length; j++) {
        if (i === j || t[j].length === CAP) continue;
        if (t[j].length && top(t[j]) !== c) continue;
        if (!t[j].length && run === t[i].length) continue; // 整瓶搬到空瓶，等价状态
        const amt = Math.min(run, CAP - t[j].length);
        moves.push([i, j, amt, t[j].length ? 1 : 0]);
      }
    }
    moves.sort((a, b) => b[3] - a[3] || b[2] - a[2]);
    for (const mv of moves) {
      const nx = t.map((x) => x.slice());
      for (let q = 0; q < mv[2]; q++) nx[mv[0]].pop();
      for (let q = 0; q < mv[2]; q++) nx[mv[1]].push(top(t[mv[0]]));
      path.push([mv[0], mv[1]]);
      if (dfs(nx, depth + 1)) return true;
      path.pop();
      if (nodes > LIMIT) return false;
    }
    return false;
  }
  return dfs(tubes.map((x) => x.slice()), 0) ? path : null;
}

const pourSolved = (t) => t.every((x) => x.length === 0 || (x.length === 4 && x.every((c) => c === x[0])));

async function readTubes(p) {
  const raw = await p.evaluate(`(() => ({
    tubes: [...document.querySelectorAll('#tubes .tube')].map(t => [...t.children].map(u => u.style.background)),
    lv: document.getElementById('lv').textContent,
    ov: document.getElementById('overlay').classList.contains('on'),
    msg: document.getElementById('msg').textContent
  }))()`);
  const map = new Map();
  raw.tubes = raw.tubes.map((t) => t.map((g) => {
    if (!map.has(g)) map.set(g, map.size);
    return map.get(g);
  }));
  return raw;
}

(async () => {
  for (let game = 0; game < 2; game++) {
    const p = await open(BASE + 'games/013-color-pour/index.html', 1000, 900);
    await sleep(500);
    let guard = 0, totalMoves = 0, stuck = false;
    while (guard++ < 60) {
      const st = await readTubes(p);
      if (st.ov) break;
      if (pourSolved(st.tubes)) { await sleep(720); continue; }
      const sol = solvePour(st.tubes);
      if (!sol || !sol.length) {
        stuck = true;
        chk(false, '装瓶 #' + (game + 1) + ' 第 ' + st.lv + ' 关有解', JSON.stringify(st.tubes));
        break;
      }
      for (const [a, b] of sol) {
        const msg = await p.evaluate(`(() => {
          const q = () => [...document.querySelectorAll('#tubes .tube')];
          q()[${a}].click();
          q()[${b}].click();
          return document.getElementById('msg').textContent;
        })()`);
        totalMoves++;
        await sleep(18);
        if (/满了|不一样|倒不动|已经装好/.test(msg)) {
          stuck = true;
          chk(false, '装瓶 #' + (game + 1) + ' 第 ' + st.lv + ' 关倒水合法', '[' + a + '→' + b + '] ' + msg);
          break;
        }
      }
      if (stuck) break;
      await sleep(60);
      const after = await readTubes(p);
      if (!pourSolved(after.tubes) && !after.ov) {
        chk(false, '装瓶 #' + (game + 1) + ' 第 ' + st.lv + ' 关走完解后应完成', JSON.stringify(after.tubes));
        stuck = true;
        break;
      }
      await sleep(720);
    }
    const fin = await p.evaluate(`({ov: document.getElementById('overlay').classList.contains('on'), tag: document.getElementById('ovTag').textContent, title: document.getElementById('ovTitle').textContent, lv: document.getElementById('lv').textContent, frag: document.getElementById('ovFrag').style.display, stored: localStorage.getItem('gameArchiveFrag')})`);
    chk(!stuck && fin.ov && fin.tag.includes('异常已确认') && fin.frag !== 'none', '装瓶 #' + (game + 1) + ' 10 关全通到结局', '共倒水 ' + totalMoves + ' 次 · ' + fin.tag + ' / ' + fin.title);
    chk(String(fin.stored).includes('FRAG-13'), '装瓶 #' + (game + 1) + ' 写入 FRAG-13', String(fin.stored));
    await p.shot('013-end-' + (game + 1));
    chkErrors(chk, p);
    await p.close();
  }
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 013');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
