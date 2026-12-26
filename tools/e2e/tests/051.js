// 051 2048 · 留一个 4：贪心算法读棋盘 → 点方向按钮合并 → 合出 32 → 「已经够了。」结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/051-tile-2048/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    cells: document.querySelectorAll('#board .cell').length,
    tiles: [].filter.call(document.querySelectorAll('#board .cell'), function (c) { return c.dataset.v !== '0'; }).length,
    score: document.getElementById('score').textContent,
    best: document.getElementById('best').textContent,
    moves: document.getElementById('moves').textContent,
    btns: ['up', 'left', 'down', 'right', 'restart'].every(function (id) { return !!document.getElementById(id); }),
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(init.cells === 16 && init.tiles === 2, '初始 4×4 棋盘上有两个 2', JSON.stringify({ cells: init.cells, tiles: init.tiles }));
  chk(init.score === '0' && init.best === '2' && init.moves === '0' && !init.over, '初始分数 0 / 最大 2 / 步数 0 / 未结局', JSON.stringify(init));
  chk(init.btns, '方向按钮与重开按钮齐全', JSON.stringify({ btns: init.btns }));
  await p.shot('051-start');

  // 真实操作一次：点「向左」应把两个 2 合成 4，并生成新块
  const first = await p.evaluate(`(function () {
    document.getElementById('left').click();
    var vals = [].map.call(document.querySelectorAll('#board .cell'), function (c) { return Number(c.dataset.v); });
    return { vals: vals, score: document.getElementById('score').textContent, moves: document.getElementById('moves').textContent, best: document.getElementById('best').textContent };
  })()`);
  chk(first.vals.indexOf(4) === 0 && first.vals.filter(function (v) { return v > 0; }).length === 2, '向左：2+2 合成开头的 4，并生成一颗新 2', JSON.stringify(first.vals));
  chk(first.score === '4' && first.moves === '1' && first.best === '4', '分数 4 / 步数 1 / 最大 4', JSON.stringify({ score: first.score, moves: first.moves, best: first.best }));

  // 推不动时不加分：再往左推（开头已是 4，新块在最右……可能仍能合并，所以用连续两次左键后验证步数不会为负）
  // 贪心通关：读 DOM 棋盘 → 评估四个方向 → 点按钮，直到出现 32 或无可走
  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const N = 16, DIRS = ['down', 'left', 'right', 'up'];
    function read() {
      return [].map.call(document.querySelectorAll('#board .cell'), function (c) { return Number(c.dataset.v); });
    }
    function slide(g, dir) {
      const ng = g.slice(); let moved = false, newVals = [];
      for (let line = 0; line < 4; line++) {
        const idx = [];
        for (let k = 0; k < 4; k++) {
          let r, col;
          if (dir === 'left') { r = line; col = k; }
          else if (dir === 'right') { r = line; col = 3 - k; }
          else if (dir === 'up') { col = line; r = k; }
          else { col = line; r = 3 - k; }
          idx.push(r * 4 + col);
        }
        const vals = idx.map(i => ng[i]).filter(v => v);
        const out = []; let merged = false;
        for (let i = 0; i < vals.length; i++) {
          if (i + 1 < vals.length && vals[i] === vals[i + 1] && !merged) { out.push(vals[i] * 2); newVals.push(vals[i] * 2); merged = true; i++; }
          else { out.push(vals[i]); merged = false; }
        }
        while (out.length < 4) out.push(0);
        for (let k = 0; k < 4; k++) { if (ng[idx[k]] !== out[k]) moved = true; ng[idx[k]] = out[k]; }
      }
      return { g: ng, moved, newVals };
    }
    function spawn(g) { for (let i = 0; i < 16; i++) if (!g[i]) { g[i] = 2; return i; } return -1; }
    function ev(g, nv) {
      let empty = 0, sm = 0, mono = 0, corner = 0, mx = 0;
      for (let i = 0; i < 16; i++) { if (!g[i]) empty++; if (g[i] > mx) mx = g[i]; }
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const v = g[r * 4 + c]; if (!v) continue;
        if (c < 3 && g[r * 4 + c + 1]) sm += Math.abs(Math.log2(v) - Math.log2(g[r * 4 + c + 1]));
        if (r < 3 && g[(r + 1) * 4 + c]) sm += Math.abs(Math.log2(v) - Math.log2(g[(r + 1) * 4 + c]));
      }
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const a = g[r * 4 + c], b = g[r * 4 + c + 1]; if (a && b && a > b) mono += Math.log2(a) - Math.log2(b); }
      for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) { const a = g[r * 4 + c], b = g[(r + 1) * 4 + c]; if (a && b && a > b) mono += Math.log2(a) - Math.log2(b); }
      [[0, 0], [0, 3], [3, 0], [3, 3]].forEach(function (p) { if (g[p[0] * 4 + p[1]] === mx) corner += 10; });
      return empty * 3 - sm * 0.5 - mono + corner * 2 + Math.max.apply(null, nv.map(v => Math.log2(v))) * 2;
    }
    function over() { return document.getElementById('overlay').classList.contains('on'); }
    let steps = 0, restarts = 0, midSeen = 0, blockedTries = 0, maxSeen = 0;
    for (let guard = 0; guard < 600 && !over(); guard++) {
      const g = read();
      let best = null;
      for (const d of DIRS) {
        const m = slide(g, d);
        if (!m.moved) continue;
        const g2 = m.g.slice(); spawn(g2);
        const sc = ev(g2, m.newVals);
        if (!best || sc > best.sc) best = { sc, d };
      }
      if (!best) {
        // 无可走：重开再试
        restarts++;
        document.getElementById('restart').click();
        await wait(20);
        continue;
      }
      document.getElementById(best.d).click();
      steps++;
      const g2 = read();
      const m2 = Math.max.apply(null, g2);
      if (m2 > maxSeen) maxSeen = m2;
      if (m2 >= 8 && m2 < 32) midSeen++;
      await wait(20);
    }
    await wait(120);
    return {
      steps, restarts, midSeen, maxSeen,
      over: over(),
      title: document.querySelector('#overlay h2').textContent,
      cardText: document.querySelector('#overlay .card').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      best: document.getElementById('best').textContent,
      score: document.getElementById('score').textContent,
      say: document.getElementById('say').textContent
    };
  })()`);
  chk(res.midSeen > 0 && res.maxSeen === 32, '中途合出过 8/16，最终出现 32', JSON.stringify({ steps: res.steps, midSeen: res.midSeen, maxSeen: res.maxSeen, restarts: res.restarts }));
  chk(res.over && res.title === '已经够了。', '合出 32 → 结局「已经够了。」', JSON.stringify({ over: res.over, title: res.title, steps: res.steps }));
  chk(res.cardText.includes('再往上，就不是游戏了'), '结局卡写着「再往上，就不是游戏了。」', res.cardText.slice(0, 80));
  chk(String(res.stored).includes('FRAG-51'), '结局写入 FRAG-51', String(res.stored));
  chk(res.say.includes('32'), '棋盘下方出现「32。」的提示', res.say);
  await p.shot('051-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 051');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
