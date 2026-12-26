// 018 土味页游 · 挂机变强：不断点强化，战力超过 1 亿击败终极 Boss
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/018-retro-idle/index.html', 1100, 900);
  await sleep(500);
  await p.evaluate(`document.getElementById('startBtn').click()`);
  const t0 = Date.now();
  let result = null, lastBoss = '';
  while (Date.now() - t0 < 120000) {
    const s = await p.evaluate(`({
      end: document.getElementById('endOv').classList.contains('on'),
      boss: document.getElementById('bossNameTxt').textContent,
      power: document.getElementById('powerTxt').textContent,
      yb: document.getElementById('ybTxt').textContent,
      vip: document.getElementById('vipTxt').textContent,
      title: document.getElementById('endTitle').textContent,
      time: document.getElementById('timeTxt').textContent
    })`);
    if (s.boss !== lastBoss && !s.end) {
      lastBoss = s.boss;
      console.log('  Boss 切换 →', s.boss, '| 战力', s.power, '|', s.vip, '|', s.time);
    }
    if (s.end) { result = s; break; }
    await p.evaluate(`(() => { document.getElementById('buyInc').click(); document.getElementById('buyAtk').click(); })()`);
    await sleep(110);
  }
  const frag = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  await p.shot('018-end');
  chk(!!result, '挂机到终极 Boss 结算', result ? result.title + ' · ' + result.time + ' · 战力 ' + result.power : 'TIMEOUT');
  chk(!!result && result.title.includes('终极 Boss'), '击败终极 Boss', result ? result.title : '');
  chk(String(frag).includes('FRAG-18'), '写入 FRAG-18', String(frag));
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 018');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
