// 034 刮刮乐：真鼠标拖过两格刮开 → 点完剩下的格子（前 8 格全是「谢」，第 9 格是「编号 FRAG-34」）→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

async function waitEval(p, expr, timeout) {
  const t0 = Date.now();
  for (;;) {
    const v = await p.evaluate(expr);
    if (v) return v;
    if (Date.now() - t0 > (timeout || 3000)) return v;
    await sleep(40);
  }
}

(async () => {
  const p = await open(BASE + 'games/034-scratch-lottery/index.html', 1100, 920);
  await sleep(350);

  const init = await p.evaluate(`({
    cells: document.querySelectorAll('.cell').length,
    grid1: document.querySelectorAll('#grid1 .cell').length,
    grid2: document.querySelectorAll('#grid2 .cell').length,
    special: document.querySelectorAll('.cell.special').length,
    open: document.querySelectorAll('.cell.open').length,
    opened: document.getElementById('opened').textContent,
    prize: document.getElementById('prize').textContent,
    status: document.getElementById('status').textContent,
    over: document.getElementById('overlay').classList.contains('on'),
    coats: document.querySelectorAll('.coat').length
  })`);
  chk(init.cells === 9 && init.grid1 === 4 && init.grid2 === 5 && init.special === 1 && init.coats === 9, '初始：两张刮刮乐共 9 格（4 + 5，含 1 个特别号），每格都有涂层', JSON.stringify(init));
  chk(init.open === 0 && init.opened === '0' && init.prize === '¥0' && init.status === '还没刮' && !init.over, '初始 0/9 已刮、中奖 ¥0、未进结局', JSON.stringify({ opened: init.opened, status: init.status }));
  await p.shot('034-start');

  // 按住从第 2 格拖到第 4 格（同一列），两格一起刮开
  const rc = await p.evaluate(`(function(){
    var a = document.getElementById('cell-1').getBoundingClientRect(), b = document.getElementById('cell-3').getBoundingClientRect();
    return { ax: a.left + a.width / 2, ay: a.top + a.height / 2, bx: b.left + b.width / 2, by: b.top + b.height / 2 };
  })()`);
  await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rc.ax, y: rc.ay, button: 'none', buttons: 0 });
  await p.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rc.ax, y: rc.ay, button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 8; i++) {
    await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rc.ax + (rc.bx - rc.ax) * i / 8, y: rc.ay + (rc.by - rc.ay) * i / 8, button: 'left', buttons: 1 });
    await sleep(12);
  }
  await p.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rc.bx, y: rc.by, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(120);
  const drag = await p.evaluate(`({
    c1: document.getElementById('cell-1').classList.contains('open'),
    c3: document.getElementById('cell-3').classList.contains('open'),
    open: document.querySelectorAll('.cell.open').length,
    opened: document.getElementById('opened').textContent,
    coat1: getComputedStyle(document.querySelector('#cell-1 .coat')).opacity
  })`);
  chk(drag.c1 && drag.c3 && drag.opened === '2', '按住拖过两格：第 2、4 格一起被刮开（已刮 2/9）', JSON.stringify(drag));
  await p.shot('034-drag');

  // 依次点掉剩下的格子
  const seq = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const got = [];
    for (let k = 0; k < 20; k++) {
      const el = document.querySelector('.cell:not(.open)');
      if (!el) break;
      el.click();
      got.push({ i: +el.dataset.i, t: el.querySelector('.prize').textContent, opened: document.getElementById('opened').textContent, msg: document.getElementById('msg').textContent });
      await wait(45);
    }
    return {
      got,
      open: document.querySelectorAll('.cell.open').length,
      opened: document.getElementById('opened').textContent,
      specialOpen: document.getElementById('cell-8').classList.contains('open'),
      specialText: document.querySelector('#cell-8 .prize').textContent,
      status: document.getElementById('status').textContent,
      msg: document.getElementById('msg').textContent,
      overNow: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  const normals = seq.got.filter((g) => g.i !== 8);
  chk(seq.got.length === 7 && seq.open === 9 && seq.opened === '9', '剩余 7 格逐一点开，9 格全开', JSON.stringify({ clicks: seq.got.map((g) => g.i).join(','), opened: seq.opened }));
  chk(normals.length === 6 && normals.every((g) => g.t === '谢' || g.t === '谢谢参与'), '前 8 格全是「谢 / 谢谢参与」，没有一分奖金', normals.map((g) => g.t).join(','));
  chk(seq.got[6].i === 8 && seq.specialText === '编号 FRAG-34', '最后一格（特别号）写着「' + seq.specialText + '」', JSON.stringify(seq.got[6]));
  chk(seq.msg.indexOf('编号 FRAG-34') >= 0 && seq.status === '全刮开了', '全部刮开后提示编号 FRAG-34', seq.msg);
  chk(seq.overNow === false, '刚刮完时结局还没弹出来（留了一点时间）', String(seq.overNow));
  await p.shot('034-all');

  // 自动进入结局
  const opened = await waitEval(p, `document.getElementById('overlay').classList.contains('on')`, 4000);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    card: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(!!opened && end.over && end.title.indexOf('最后一行不是奖') >= 0, '刮完后出现结局「最后一行不是奖。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(String(end.stored).indexOf('FRAG-34') >= 0 && end.card.indexOf('FRAG-34') >= 0, '结局写入并显示 FRAG-34', String(end.stored));
  await p.shot('034-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 034');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
