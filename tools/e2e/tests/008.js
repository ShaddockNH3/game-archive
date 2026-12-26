// 008 不要按的按钮：按 22 次后按钮躲鼠标，按到 50 次结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/008-do-not-press/index.html', 1000, 900);
  await sleep(250);
  await p.evaluate(`(() => { const b = document.getElementById('btn'); for (let i=0;i<22;i++) b.click(); })()`);
  await sleep(200);
  await p.shot('008-mid');
  const cnt = await p.evaluate(`document.getElementById('count').textContent`);
  chk(cnt === '22', '按 22 次后计数为 22', cnt);
  await p.evaluate(`(() => { const b = document.getElementById('btn'); for (let i=0;i<28;i++) b.click(); })()`);
  await sleep(700);
  chk(await p.evaluate(`document.getElementById('overlay').classList.contains('on')`), '按满 50 次出现结局');
  await p.shot('008-end');
  const stored = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  chk(String(stored).includes('FRAG-08'), '写入 FRAG-08', String(stored));
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 008');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
