// 014 加减乘除 · 倍增之门：读取每排三扇门，自动选最优车道，5 关全通
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/014-double-gate/index.html', 1100, 900);
  await sleep(500);
  await p.evaluate(`document.getElementById('startBtn').click()`);
  const t0 = Date.now();
  let endInfo = null, lastLv = 0;
  while (Date.now() - t0 < 90000) {
    const st = await p.evaluate(`(() => {
      const end = document.getElementById('endOv').classList.contains('on');
      if (end) return { end: true, no: document.querySelector('#endOv .cno').textContent, title: document.getElementById('endTitle').textContent, lv: document.getElementById('lvTxt').textContent };
      const track = document.getElementById('track');
      const H = track.clientHeight, playerY = H - 118;
      const rows = [...document.querySelectorAll('#rows .row')].filter(r => r.dataset.applied !== '1').map(r => ({ y: +r.dataset.y, vals: r.dataset.vals.split('|') }));
      const cur = +document.getElementById('cntTxt').textContent.replace('×','');
      const lane = +document.getElementById('squad').getAttribute('data-lane');
      const lv = +document.getElementById('lvTxt').textContent;
      return { end: false, cur, lane, lv, playerY, rows };
    })()`);
    if (st.end) { endInfo = st; break; }
    if (st.lv !== lastLv) { lastLv = st.lv; console.log('  进入第 ' + st.lv + ' 关'); }
    const cand = st.rows.filter((r) => r.y > st.playerY - 190 && r.y + 21 < st.playerY).sort((a, b) => b.y - a.y)[0];
    if (cand) {
      const apply = (n, v) => {
        const op = v[0], x = parseInt(v.slice(1), 10);
        if (op === '+') return n + x;
        if (op === '-') return n - x;
        if (op === '×') return n * x;
        return Math.floor(n / x);
      };
      let best = 0, bestVal = -1;
      cand.vals.forEach((v, i) => { const r = apply(st.cur, v); if (r > bestVal) { bestVal = r; best = i; } });
      if (best !== st.lane) {
        const key = best > st.lane ? 'ArrowRight' : 'ArrowLeft';
        const times = Math.abs(best - st.lane);
        for (let k = 0; k < times; k++) {
          await p.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}' }))`);
          await sleep(35);
        }
      }
    }
    await sleep(45);
  }
  const frag = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  await p.shot('014-end');
  chk(!!endInfo, '5 关跑到结局', endInfo ? endInfo.title + ' · 用时 ' + ((Date.now() - t0) / 1000).toFixed(1) + 's' : 'TIMEOUT');
  chk(!!endInfo && endInfo.no.includes('异常已确认'), '结局标记为异常已确认', endInfo ? endInfo.no : '');
  chk(String(frag).includes('FRAG-14'), '写入 FRAG-14', String(frag));
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 014');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
