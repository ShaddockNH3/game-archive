// 084 黄金矿工：放钩 4 次得 450 金币 → 第 5 钩钩上保险箱 📦 → 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/084-gold-miner/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    hauls: document.getElementById('hauls').textContent,
    coins: document.getElementById('coins').textContent,
    safeHidden: document.getElementById('safe').hidden,
    dropDisabled: document.getElementById('drop').disabled,
    swing: document.getElementById('rig').classList.contains('swing'),
    state: document.getElementById('state').textContent,
    nuggets: document.querySelectorAll('.nug').length
  })`);
  chk(init.hauls === '0' && init.coins === '0' && init.safeHidden && !init.dropDisabled && init.swing && init.state === '开矿',
    '开局：0 钩 0 金币、钩子在摆、无保险箱', JSON.stringify(init));
  chk(init.nuggets === 7, '场景里有 7 块金矿装饰', String(init.nuggets));
  await p.shot('084-start');

  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.__realST = st;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const drop = document.getElementById('drop');
    const snap = () => ({
      hauls: document.getElementById('hauls').textContent,
      coins: document.getElementById('coins').textContent,
      say: document.getElementById('say').textContent,
      dropDisabled: drop.disabled,
      safeHidden: document.getElementById('safe').hidden,
      state: document.getElementById('state').textContent,
      swing: document.getElementById('rig').classList.contains('swing'),
      heldShown: document.getElementById('held').classList.contains('show'),
      held: document.getElementById('held').textContent
    });
    const out = {};

    drop.click(); await wait(20);
    out.busy = snap();
    await wait(120);
    out.one = snap();

    drop.click(); await wait(130);
    out.two = snap();

    drop.click(); await wait(130);
    out.three = snap();
    return out;
  })()`);

  chk(res.busy.dropDisabled && res.busy.swing === false, '放钩期间按钮禁用、摆动暂停', JSON.stringify({ dropDisabled: res.busy.dropDisabled, swing: res.busy.swing }));
  chk(res.one.hauls === '1' && res.one.coins === '50' && res.one.dropDisabled === false && res.one.swing && res.one.say.includes('50'),
    '第 1 钩：+50 金币，钩子恢复摆动', JSON.stringify({ hauls: res.one.hauls, coins: res.one.coins, say: res.one.say }));
  chk(res.two.hauls === '2' && res.two.coins === '170' && res.two.say.includes('120'), '第 2 钩：钻石 +120 → 170 金币', JSON.stringify({ coins: res.two.coins, say: res.two.say }));
  chk(res.three.hauls === '3' && res.three.coins === '250' && res.three.say.includes('80'), '第 3 钩：+80 → 250 金币', JSON.stringify({ coins: res.three.coins, say: res.three.say }));
  await p.shot('084-mid');

  const res2 = await p.evaluate(`(async () => {
    const st = window.__realST;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const drop = document.getElementById('drop');
    const snap = () => ({
      hauls: document.getElementById('hauls').textContent,
      coins: document.getElementById('coins').textContent,
      say: document.getElementById('say').textContent,
      dropDisabled: drop.disabled,
      safeHidden: document.getElementById('safe').hidden,
      state: document.getElementById('state').textContent,
      swing: document.getElementById('rig').classList.contains('swing')
    });
    const out = {};
    drop.click(); await wait(130);
    out.four = snap();
    drop.click();
    await wait(20);
    out.fifthHeld = { held: document.getElementById('held').textContent, shown: document.getElementById('held').classList.contains('show') };
    await wait(160);
    out.five = snap();
    out.safeText = document.getElementById('safe').textContent;
    return out;
  })()`);

  chk(res2.four.hauls === '4' && res2.four.coins === '450' && res2.four.safeHidden && res2.four.dropDisabled === false,
    '第 4 钩：+200 → 450 金币，保险箱还没出现', JSON.stringify({ hauls: res2.four.hauls, coins: res2.four.coins, safeHidden: res2.four.safeHidden }));
  chk(res2.fifthHeld.held === '📦' && res2.fifthHeld.shown, '第 5 钩钩上来的是 📦（不是金子）', JSON.stringify(res2.fifthHeld));
  chk(res2.five.hauls === '5' && res2.five.coins === '450' && res2.five.safeHidden === false && res2.five.dropDisabled && res2.five.state === '有东西上来了',
    '第 5 钩收完：保险箱出现、按钮禁用、状态「有东西上来了」', JSON.stringify({ hauls: res2.five.hauls, coins: res2.five.coins, safeHidden: res2.five.safeHidden, state: res2.five.state }));
  chk(res2.five.say.includes('保险箱') && res2.safeText.includes('这是什么'), '提示「一个保险箱」，保险箱按钮可点', res2.five.say + ' / ' + res2.safeText);
  await sleep(150);
  await p.shot('084-safe');

  await p.evaluate(`document.getElementById('safe').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title === '保险箱里不是金子，是一张编号 FRAG-84。', '点保险箱 → 结局「保险箱里不是金子，是一张编号 FRAG-84。」', JSON.stringify(end));
  chk(String(end.stored).includes('FRAG-84'), '结局写入 FRAG-84', String(end.stored));
  await p.shot('084-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 084');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
