// 009 深夜自动售货机：买 3 件 → 冒出 E-00 隐藏货道 → 投下今晚
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/009-midnight-vending/index.html', 1100, 900);
  await sleep(500);
  for (const i of [0, 1, 2]) {
    await p.evaluate(`document.querySelector('.slot[data-i="${i}"]').click()`);
    await sleep(320);
  }
  const mid = await p.evaluate(`({
    coins: document.getElementById('coinTxt').textContent,
    bought: document.querySelectorAll('.slot.sold').length,
    secret: document.getElementById('secretSlot').classList.contains('show')
  })`);
  console.log('  买 3 件后:', JSON.stringify(mid));
  await sleep(700);
  const sec = await p.evaluate(`document.getElementById('secretSlot').classList.contains('show')`);
  chk(mid.bought === 3, '买下 3 件商品', String(mid.bought));
  chk(sec, 'E-00 隐藏货道出现');
  await p.evaluate(`document.getElementById('secretSlot').click()`);
  await sleep(350);
  const take = await p.evaluate(`document.getElementById('takeBtn').classList.contains('on')`);
  chk(take, '出现「投下今晚」按钮');
  await p.shot('009-mid');
  await p.evaluate(`document.getElementById('takeBtn').click()`);
  await sleep(1000);
  const end = await p.evaluate(`({on: document.getElementById('endOv').classList.contains('on'), frag: localStorage.getItem('gameArchiveFrag')})`);
  chk(end.on, '投下今晚后出现结局');
  chk(String(end.frag).includes('FRAG-09'), '写入 FRAG-09', String(end.frag));
  await p.shot('009-end');
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 009');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
