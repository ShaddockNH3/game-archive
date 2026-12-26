// 028 搭桥过河：选木板 → 放河面格子 → 过桥 3 关 → 第 3 关对岸路牌写「欢迎来到起点」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
// 每关的固定搭法：[先选的木板 id, 放在第几格]
const SOLVE = [
  { W: 4, tray: 2, steps: [[0, 0], [1, 2]] },
  { W: 5, tray: 3, steps: [[0, 0], [1, 3]] },
  { W: 7, tray: 4, steps: [[0, 0], [1, 4]] }
];

async function waitEval(p, expr, timeout) {
  const t0 = Date.now();
  for (;;) {
    const v = await p.evaluate(expr);
    if (v) return v;
    if (Date.now() - t0 > (timeout || 3000)) return v;
    await sleep(30);
  }
}

(async () => {
  const p = await open(BASE + 'games/028-bridge-builder/index.html', 1100, 920);
  await sleep(300);
  await p.evaluate(`(function(){ var st = window.setTimeout; window.setTimeout = function(f, d){ return st(f, Math.min(d || 0, 12)); }; })()`);

  const init = await p.evaluate(`({
    lv: document.getElementById('lv').textContent,
    cells: document.querySelectorAll('#river .cell').length,
    tray: document.querySelectorAll('#tray .tbtn').length,
    covered: document.getElementById('covered').textContent,
    need: document.getElementById('need').textContent,
    crossDisabled: document.getElementById('cross').disabled,
    walkerLeft: document.getElementById('walker').style.left,
    nextHidden: document.getElementById('next').hidden,
    signHidden: document.getElementById('signPost').hidden,
    labelL: document.getElementById('labelL').textContent
  })`);
  chk(init.lv === '1' && init.cells === 4 && init.tray === 2 && init.need === '4' && init.covered === '0', '第 1 关：河面 4 格、木板堆 2 块、桥面 0/4', JSON.stringify(init));
  chk(init.crossDisabled && init.nextHidden && init.signHidden && init.walkerLeft === '4.5%', '初始「过桥」不可点、小人在左岸、路牌未出现', JSON.stringify({ crossDisabled: init.crossDisabled, walkerLeft: init.walkerLeft }));
  chk(init.labelL === '起点', '左岸一开始就写着「起点」', init.labelL);
  await p.shot('028-start');

  // 没选木板点格子 → 提示
  await p.evaluate(`document.getElementById('cell-0').click()`);
  await sleep(40);
  chk((await p.evaluate(`document.getElementById('msg').textContent`)).indexOf('先在下面的木板堆里点一块') >= 0, '没选木板点格子会被提示', '');

  // 选 2 格木板放到第 4 格 → 放不下
  await p.evaluate(`document.getElementById('tray-0').click()`);
  await sleep(30);
  chk(await p.evaluate(`document.getElementById('tray-0').classList.contains('sel')`) === true, '点木板会选中它', '');
  await p.evaluate(`document.getElementById('cell-3').click()`);
  await sleep(40);
  const bad = await p.evaluate(`({ msg: document.getElementById('msg').textContent, planks: document.querySelectorAll('#river .plank').length, covered: document.getElementById('covered').textContent })`);
  chk(bad.msg.indexOf('放不下') >= 0 && bad.planks === 0 && bad.covered === '0', '木板超出河面时放不下', JSON.stringify(bad));

  // 放到第 1 格 → 铺满 2 格；再点它拆回来
  await p.evaluate(`document.getElementById('cell-0').click()`);
  await sleep(40);
  const placed = await p.evaluate(`({ planks: document.querySelectorAll('#river .plank').length, covered: document.getElementById('covered').textContent, crossDisabled: document.getElementById('cross').disabled, msg: document.getElementById('msg').textContent })`);
  chk(placed.planks === 1 && placed.covered === '2' && placed.crossDisabled, '放下一块 2 格木板：桥面 2/4，仍不可过桥', JSON.stringify(placed));
  await p.evaluate(`document.getElementById('plank-0').click()`);
  await sleep(40);
  const removed = await p.evaluate(`({ planks: document.querySelectorAll('#river .plank').length, covered: document.getElementById('covered').textContent, trayUsed: document.getElementById('tray-0').classList.contains('used') })`);
  chk(removed.planks === 0 && removed.covered === '0' && !removed.trayUsed, '点已放的木板可以拆回木板堆', JSON.stringify(removed));

  // 三关
  for (let i = 0; i < 3; i++) {
    const S = SOLVE[i];
    const st = await p.evaluate(`({ lv: document.getElementById('lv').textContent, cells: document.querySelectorAll('#river .cell').length, tray: document.querySelectorAll('#tray .tbtn').length, need: document.getElementById('need').textContent })`);
    chk(st.lv === String(i + 1) && st.cells === S.W && st.tray === S.tray && st.need === String(S.W), '进入第 ' + (i + 1) + ' 关：河面 ' + S.W + ' 格、木板 ' + S.tray + ' 块', JSON.stringify(st));
    for (const [id, cell] of S.steps) {
      await p.evaluate(`document.getElementById('tray-${id}').click()`);
      await sleep(25);
      await p.evaluate(`document.getElementById('cell-${cell}').click()`);
      await sleep(25);
    }
    const ready = await p.evaluate(`({ covered: document.getElementById('covered').textContent, need: document.getElementById('need').textContent, crossDisabled: document.getElementById('cross').disabled, planks: document.querySelectorAll('#river .plank').length, msg: document.getElementById('msg').textContent })`);
    chk(ready.covered === ready.need && ready.planks === S.steps.length && !ready.crossDisabled, '第 ' + (i + 1) + ' 关：桥面铺满 ' + ready.covered + '/' + ready.need + '，「过桥」可点', JSON.stringify(ready));
    if (i === 0) await p.shot('028-bridge');
    const walking = await p.evaluate(`(function(){ document.getElementById('cross').click(); return { status: document.getElementById('status').textContent, crossDisabled: document.getElementById('cross').disabled, undoDisabled: document.getElementById('undoAll').disabled }; })()`);
    chk(walking.crossDisabled && walking.undoDisabled && walking.status.indexOf('过桥') >= 0, '第 ' + (i + 1) + ' 关：点过桥，小人开始走（按钮锁住）', JSON.stringify(walking));
    if (i < 2) {
      await waitEval(p, `!document.getElementById('next').hidden`, 3000);
      const arrived = await p.evaluate(`({ left: document.getElementById('walker').style.left, status: document.getElementById('status').textContent, msg: document.getElementById('msg').textContent, next: document.getElementById('next').textContent, signHidden: document.getElementById('signPost').hidden })`);
      chk(arrived.left === '95.5%' && arrived.status.indexOf('到对岸') >= 0 && arrived.signHidden, '第 ' + (i + 1) + ' 关：小人走到对岸（' + arrived.left + '）', JSON.stringify(arrived));
      await p.evaluate(`document.getElementById('next').click()`);
      await sleep(40);
    } else {
      const done3 = await waitEval(p, `!document.getElementById('signPost').hidden`, 3000);
      const arrived = await p.evaluate(`({ left: document.getElementById('walker').style.left, signHidden: document.getElementById('signPost').hidden, signText: document.getElementById('signPost').textContent, labelR: document.getElementById('labelR').textContent, msg: document.getElementById('msg').textContent, readHidden: document.getElementById('readSign').hidden, nextHidden: document.getElementById('next').hidden, over: document.getElementById('overlay').classList.contains('on') })`);
      chk(!!done3 && arrived.left === '95.5%' && !arrived.signHidden, '第 3 关：走到对岸，岸边路牌出现', JSON.stringify({ left: arrived.left, signText: arrived.signText }));
      chk(arrived.signText.indexOf('欢迎来到') >= 0 && arrived.signText.indexOf('起点') >= 0 && arrived.labelR === '起点', '路牌写着「欢迎来到 起点」，对岸标签也变成「起点」', arrived.signText);
      chk(!arrived.over && arrived.nextHidden, '看路牌之前还没进结局', JSON.stringify({ over: arrived.over, nextHidden: arrived.nextHidden }));
      await p.shot('028-sign');
    }
  }

  // 点「看看路牌」→ 结局
  await p.evaluate(`document.getElementById('readSign').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    card: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.indexOf('欢迎来到起点') >= 0, '点路牌 → 结局「欢迎来到起点。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(String(end.stored).indexOf('FRAG-28') >= 0 && end.card.indexOf('FRAG-28') >= 0, '结局写入并显示 FRAG-28', String(end.stored));
  await p.shot('028-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 028');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
