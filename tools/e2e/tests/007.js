// 007 离谱象棋：6×6 棋盘自动对弈，走子直到结束（输掉就重开，最多 5 次）
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

const botFn = `
  (function () {
    const N = 6;
    const cells = [...document.querySelectorAll('#board .cell')];
    const bd = [];
    for (let y = 0; y < N; y++) { bd.push([]); for (let x = 0; x < N; x++) bd[y].push(null); }
    cells.forEach((c) => {
      const x = +c.getAttribute('data-x'), y = +c.getAttribute('data-y');
      const pc = c.querySelector('.pc');
      if (!pc) return;
      const g = pc.textContent;
      const map = {'车':'R','马':'N','炮':'C','兵':'P','卒':'P','将':'G'};
      bd[y][x] = { t: map[g], side: pc.classList.contains('r') ? 'r' : 'b' };
    });
    function inB(x, y) { return x >= 0 && x < N && y >= 0 && y < N; }
    function moves(b, x, y) {
      const p = b[y][x], out = [];
      if (!p) return out;
      const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
      if (p.t === 'R') {
        for (const [dx,dy] of dirs) { let tx=x+dx, ty=y+dy; while (inB(tx,ty)) { const q=b[ty][tx]; if(!q) out.push([tx,ty]); else { if(q.side!==p.side) out.push([tx,ty]); break; } tx+=dx; ty+=dy; } }
      } else if (p.t === 'C') {
        for (const [dx,dy] of dirs) { let tx=x+dx, ty=y+dy, jumped=false; while (inB(tx,ty)) { const q=b[ty][tx]; if(!jumped){ if(!q) out.push([tx,ty]); else jumped=true; } else if(q){ if(q.side!==p.side) out.push([tx,ty]); break; } tx+=dx; ty+=dy; } }
      } else if (p.t === 'N') {
        [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].forEach(([dx,dy]) => { if (inB(x+dx,y+dy)) { const q=b[y+dy][x+dx]; if(!q||q.side!==p.side) out.push([x+dx,y+dy]); } });
      } else if (p.t === 'P') {
        const fy = p.side === 'r' ? -1 : 1;
        if (inB(x,y+fy)) { const q=b[y+fy][x]; if(!q||q.side!==p.side) out.push([x,y+fy]); }
        const crossed = p.side === 'r' ? y <= 2 : y >= 3;
        if (crossed) for (const dx of [-1,1]) if (inB(x+dx,y)) { const q=b[y][x+dx]; if(!q||q.side!==p.side) out.push([x+dx,y]); }
      } else if (p.t === 'G') {
        for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++) { if(!dx&&!dy) continue; if(inB(x+dx,y+dy)) { const q=b[y+dy][x+dx]; if(!q||q.side!==p.side) out.push([x+dx,y+dy]); } }
      }
      return out;
    }
    const reds = [];
    for (let y=0;y<N;y++) for (let x=0;x<N;x++) if (bd[y][x] && bd[y][x].side==='r') reds.push([x,y]);
    const all = [];
    reds.forEach(([x,y]) => moves(bd,x,y).forEach(([tx,ty]) => {
      const cap = bd[ty][tx];
      const sim = bd.map(r => r.map(c => c ? {...c} : null));
      sim[ty][tx] = sim[y][x]; sim[y][x] = null;
      let risk = 0;
      for (let yy=0; yy<N; yy++) for (let xx=0; xx<N; xx++) {
        const q = sim[yy][xx]; if (!q || q.side !== 'b') continue;
        if (moves(sim, xx, yy).some(([ax,ay]) => ax===tx && ay===ty)) risk++;
      }
      all.push({fx:x, fy:y, tx, ty, cap: cap ? cap.t : null, risk});
    }));
    const gx = (() => { for (let y=0;y<N;y++) for (let x=0;x<N;x++) if (bd[y][x] && bd[y][x].t==='G' && bd[y][x].side==='b') return [x,y]; return [0,0]; })();
    function score(m) {
      let s = 0;
      if (m.cap === 'G') s += 10000;
      else if (m.cap) s += 600 + (m.cap === 'C' ? 40 : m.cap === 'R' ? 50 : 20);
      s -= m.risk * 120;
      const distBefore = Math.abs(m.fx-gx[0]) + Math.abs(m.fy-gx[1]);
      const distAfter = Math.abs(m.tx-gx[0]) + Math.abs(m.ty-gx[1]);
      s += (distBefore - distAfter) * 18;
      if (m.cap === 'G') s += 100000;
      return s + Math.random() * 3;
    }
    all.sort((a,b) => score(b) - score(a));
    return all[0] || null;
  })();`;

(async () => {
  const p = await open(BASE + 'games/007-absurd-chess/index.html', 1100, 900);
  await sleep(500);
  await p.evaluate(`document.getElementById('startBtn').click()`);
  await sleep(300);

  let attempts = 0, won = false, info = '';
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    const st = await p.evaluate(`({
      end: document.getElementById('endOv').classList.contains('on'),
      endNo: document.getElementById('endNo').textContent,
      endTitle: document.getElementById('endTitle').textContent,
      turn: document.getElementById('turn').textContent,
      ai: document.getElementById('turn').classList.contains('ai'),
      log: document.getElementById('log').innerText
    })`);
    if (st.end) {
      if (st.endNo.includes('异常已确认')) { won = true; info = st.endTitle + ' / ' + st.log.split('\n').slice(-1)[0]; break; }
      attempts++;
      console.log('  输了一局（' + st.endTitle + '），重开第 ' + (attempts + 1) + ' 次');
      if (attempts >= 5) { info = st.endTitle; break; }
      await p.evaluate(`document.getElementById('againBtn').click()`);
      await sleep(400);
      continue;
    }
    if (st.turn === '轮到你' && !st.ai) {
      const mv = await p.evaluate(botFn);
      if (mv) {
        const src = mv.fy * 6 + mv.fx, dst = mv.ty * 6 + mv.tx;
        await p.evaluate(`document.querySelectorAll('#board .cell')[${src}].click()`);
        await sleep(70);
        await p.evaluate(`document.querySelectorAll('#board .cell')[${dst}].click()`);
      }
      await sleep(950);
    } else {
      await sleep(160);
    }
  }
  const frag = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  await p.shot('007-end');
  chk(won, '自动对弈吃到将', info + ' | 重开 ' + attempts + ' 次');
  chk(String(frag).includes('FRAG-07'), '写入 FRAG-07', String(frag));
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 007');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
