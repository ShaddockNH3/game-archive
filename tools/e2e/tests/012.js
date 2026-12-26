// 012 老板来了 · 摸鱼模拟器：先故意摸鱼验证三振出局，再按正常策略撑到 18:00
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/012-boss-is-coming/index.html', 1100, 900);
  await sleep(400);
  await p.evaluate(`document.getElementById('startBtn').click()`);

  // 第一轮：故意一直摸鱼，验证三振出局
  let failOk = false;
  const tf = Date.now();
  while (Date.now() - tf < 45000) {
    const s = await p.evaluate(`({end: document.getElementById('endOv').classList.contains('on'), no: document.getElementById('endNo').textContent, title: document.getElementById('endTitle').textContent, frag: document.getElementById('endFrag').style.display, slack: document.body.classList.contains('slack')})`);
    if (s.end) {
      failOk = s.title.includes('被约谈') && s.frag === 'none';
      console.log('  故意摸鱼被抓:', JSON.stringify(s));
      break;
    }
    if (!s.slack) await p.evaluate(`document.getElementById('toggleBtn').click()`);
    await sleep(110);
  }
  chk(failOk, '故意一直摸鱼会被老板约谈（不写编号）');
  await p.shot('012-fail');

  // 重新开始，用正常策略
  await p.evaluate(`document.getElementById('againBtn').click()`);
  await sleep(300);
  const t0 = Date.now();
  let won = false;
  while (Date.now() - t0 < 60000) {
    const s = await p.evaluate(`({
      phase: document.body.getAttribute('data-phase'),
      slack: document.body.classList.contains('slack'),
      end: document.getElementById('endOv').classList.contains('on'),
      no: document.getElementById('endNo').textContent,
      title: document.getElementById('endTitle').textContent,
      prog: document.getElementById('progTxt').textContent,
      clock: document.getElementById('clockTxt').textContent
    })`);
    if (s.end) {
      won = s.no.includes('异常已确认');
      console.log('  正常摸鱼结果:', JSON.stringify(s), '| 用时', ((Date.now() - t0) / 1000).toFixed(1) + 's');
      break;
    }
    if (s.phase === 'watch') {
      if (s.slack) await p.evaluate(`document.getElementById('toggleBtn').click()`);
    } else if (!s.slack) {
      await p.evaluate(`document.getElementById('toggleBtn').click()`);
    }
    await sleep(80);
  }
  const frag = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  await p.shot('012-end');
  chk(won, '正常摸鱼能撑到 18:00 下班', String(won));
  chk(String(frag).includes('FRAG-12'), '写入 FRAG-12', String(frag));
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 012');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
