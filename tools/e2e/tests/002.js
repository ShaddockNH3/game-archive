// 002 神秘扭蛋机：连抽 49 次 → 第 50 次吐出白球 → 点开白球到结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/002-mystery-gacha/index.html', 1000, 900);
  await sleep(350);
  await p.shot('002-start');
  const pulled = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = (f, d, ...a) => st(f, Math.min(d || 0, 4), ...a);
    for (let i = 0; i < 49; i++) { document.getElementById('pull').click(); await new Promise(r => st(r, 22)); }
    return document.getElementById('spent').textContent;
  })()`);
  chk(pulled === '¥294', '前 49 抽花掉 ¥294', pulled);

  // 第 50 抽
  await p.evaluate(`document.getElementById('pull').click()`);
  await sleep(300);
  const chute = await p.evaluate(`!!document.querySelector('.out-ball.white')`);
  chk(chute, '第 50 抽掉出白球');
  await p.shot('002-50');

  await p.evaluate(`document.querySelector('.out-ball.white').click()`);
  await sleep(250);
  chk(await p.evaluate(`document.getElementById('overlay').classList.contains('on')`), '白球点开后出现结局');
  const stored = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  chk(String(stored).includes('FRAG-02'), '结局写入 FRAG-02', String(stored));
  await p.shot('002-end');
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 002');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
