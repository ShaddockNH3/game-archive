// 003 数字爬塔：用 BFS 求解每座塔并真实点击走完，连跑 2 局 × 3 座塔
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

async function readTower(p) {
  return p.evaluate(`(() => {
    const cells = [...document.querySelectorAll('#board .cell')];
    const COLS = 4, ROWS = 7;
    const g = [];
    let pos = -1;
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < COLS; c++) {
        const el = cells[r * COLS + c];
        if (!el) { row.push('?'); continue; }
        if (el.classList.contains('player')) { pos = r * COLS + c; row.push(0); }
        else if (el.classList.contains('door')) row.push('door');
        else if (el.classList.contains('eaten')) row.push(0);
        else row.push(parseInt(el.textContent.replace(/,/g, ''), 10));
      }
      g.push(row);
    }
    return { g, pos, n: parseInt(document.getElementById('me').textContent.replace(/,/g, ''), 10),
             lv: document.getElementById('tower').textContent,
             overlay: document.getElementById('overlay').classList.contains('on'),
             frag: document.getElementById('ovFrag').style.display !== 'none' };
  })()`);
}

// BFS：state = pos + mask（吃掉哪些格子），n 随吃到的数字增长
function solveTower(st) {
  const COLS = 4, ROWS = 7;
  const flat = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) flat.push(st.g[r][c]);
  const q = [{ pos: st.pos, mask: 0, n: st.n, path: [] }];
  const seen = new Set([st.pos + ':0']);
  let head = 0, guard = 0;
  while (head < q.length && guard++ < 400000) {
    const cur = q[head++];
    const r = Math.floor(cur.pos / COLS), c = cur.pos % COLS;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
      const np = nr * COLS + nc;
      const v = flat[np];
      if (v === 'door') return cur.path.concat([[nr, nc]]);
      if (v === 0 || (cur.mask & (1 << np))) {
        const k = np + ':' + cur.mask;
        if (!seen.has(k)) { seen.add(k); q.push({ pos: np, mask: cur.mask, n: cur.n, path: cur.path.concat([[nr, nc]]) }); }
      } else if (v < cur.n) {
        const nm = cur.mask | (1 << np);
        const k = np + ':' + nm;
        if (!seen.has(k)) { seen.add(k); q.push({ pos: np, mask: nm, n: cur.n + v, path: cur.path.concat([[nr, nc]]) }); }
      }
      // v === n → 死；v > n → 吃不动
    }
  }
  return null;
}

(async () => {
  for (let game = 0; game < 2; game++) {
    const p = await open(BASE + 'games/003-number-tower/index.html', 1000, 900);
    await sleep(350);
    let gameOk = true;
    for (let lv = 0; lv < 3; lv++) {
      let st = await readTower(p);
      if (st.overlay) {
        await p.evaluate(`(() => { const b = document.querySelector('#ovActs .primary'); if (b) b.click(); })()`);
        await sleep(250);
        st = await readTower(p);
      }
      const path = solveTower(st);
      if (!path) {
        gameOk = false;
        chk(false, '塔 #' + (game + 1) + ' 第 ' + (lv + 1) + ' 层有解', 'state=' + JSON.stringify(st.g) + ' pos=' + st.pos);
        break;
      }
      let died = false, reachedDoor = false;
      for (const [r, c] of path) {
        await p.evaluate(`(() => {
          const cells = document.querySelectorAll('#board .cell');
          const el = cells[${r} * 4 + ${c}];
          if (el) el.click();
          return document.getElementById('overlay').classList.contains('on');
        })()`);
        await sleep(35);
        const cur = await readTower(p);
        if (cur.overlay) {
          const txt = await p.evaluate(`document.getElementById('ovTag').textContent + ' | ' + document.getElementById('ovTitle').textContent`);
          if (txt.includes('被吃掉了')) { died = true; console.log('  DIED at lv' + (lv + 1) + ': ' + txt); }
          else reachedDoor = true;
          break;
        }
      }
      if (died || !reachedDoor) {
        gameOk = false;
        chk(false, '塔 #' + (game + 1) + ' 第 ' + (lv + 1) + ' 层走到门', 'died=' + died + ' path=' + JSON.stringify(path));
        break;
      }
      console.log('  塔 #' + (game + 1) + ' 第 ' + (lv + 1) + ' 层：' + path.length + ' 步');
    }
    const fin = await p.evaluate(`({ov: document.getElementById('overlay').classList.contains('on'), tag: document.getElementById('ovTag').textContent, title: document.getElementById('ovTitle').textContent, frag: document.getElementById('ovFrag').style.display, stored: localStorage.getItem('gameArchiveFrag')})`);
    chk(gameOk && fin.ov && fin.tag.includes('异常已确认') && fin.frag !== 'none', '塔 #' + (game + 1) + ' 最终结局', fin.tag + ' / ' + fin.title);
    chk(String(fin.stored).includes('FRAG-03'), '塔 #' + (game + 1) + ' 写入 FRAG-03', String(fin.stored));
    await p.shot('003-end-' + (game + 1));
    chkErrors(chk, p);
    await p.close();
  }
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 003');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
