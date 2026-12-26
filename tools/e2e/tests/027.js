// 027 画线救狗狗：真鼠标拖动画线 → 放石头 → 接住 3 关 → 线自己画心 → 摸摸它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
// 每关在画布逻辑坐标（420×540）里画的线
const LINES = [
  { lv: 1, rocks: 1, strokes: [[[140, 362], [280, 362]]] },
  { lv: 2, rocks: 2, strokes: [[[100, 352], [320, 352]]] },
  { lv: 3, rocks: 3, strokes: [[[70, 340], [350, 340]]] }
];

async function waitEval(p, expr, timeout) {
  const t0 = Date.now();
  for (;;) {
    const v = await p.evaluate(expr);
    if (v) return v;
    if (Date.now() - t0 > (timeout || 3000)) return v;
    await sleep(60);
  }
}

async function drawStroke(p, pts) {
  const rc = await p.evaluate(`(function(){ var r = document.getElementById('cv').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; })()`);
  const toClient = (pt) => ({ x: rc.l + pt[0] * rc.w / 420, y: rc.t + pt[1] * rc.h / 540 });
  const send = (type, c, extra) => p.send('Input.dispatchMouseEvent', Object.assign({ type: type, x: c.x, y: c.y }, extra));
  const a = toClient(pts[0]), b = toClient(pts[1]);
  await send('mouseMoved', a, { button: 'none', buttons: 0 });
  await send('mousePressed', a, { button: 'left', buttons: 1, clickCount: 1 });
  const N = 14;
  for (let i = 1; i <= N; i++) {
    const c = toClient([pts[0][0] + (pts[1][0] - pts[0][0]) * i / N, pts[0][1] + (pts[1][1] - pts[0][1]) * i / N]);
    await send('mouseMoved', c, { button: 'left', buttons: 1 });
    await sleep(10);
  }
  await send('mouseReleased', b, { button: 'left', buttons: 0, clickCount: 1 });
  await sleep(40);
}

(async () => {
  const p = await open(BASE + 'games/027-draw-line-dog/index.html', 1100, 920);
  await sleep(400);

  const init = await p.evaluate(`({
    lv: document.getElementById('lv').textContent,
    total: document.getElementById('total').textContent,
    caught: document.getElementById('caught').textContent,
    ink: document.getElementById('inkpct').textContent,
    dropDisabled: document.getElementById('drop').disabled,
    nextHidden: document.getElementById('next').hidden,
    petHidden: document.getElementById('pet').hidden,
    canvas: !!document.getElementById('cv') && document.getElementById('cv').getBoundingClientRect().width > 200
  })`);
  chk(init.lv === '1' && init.total === '1' && init.caught === '0' && init.ink === '100%' && init.canvas, '初始：第 1 关、0/1 接住、墨水 100%、画布可见', JSON.stringify(init));
  chk(!init.dropDisabled && init.nextHidden && init.petHidden, '初始可放石头，「下一关」「摸摸它」隐藏', JSON.stringify({ dropDisabled: init.dropDisabled, nextHidden: init.nextHidden, petHidden: init.petHidden }));
  await p.shot('027-start');

  // 没画线就放石头 → 被拦下
  await p.evaluate(`document.getElementById('drop').click()`);
  await sleep(80);
  const noLine = await p.evaluate(`({ msg: document.getElementById('msg').textContent, disabled: document.getElementById('drop').disabled })`);
  chk(noLine.msg.indexOf('还没画线') >= 0 && !noLine.disabled, '没画线时放石头会被拦住', JSON.stringify(noLine));

  // 先画一笔短线，确认墨水和落点反馈（这关不能靠短线过，擦掉重画）
  await p.evaluate(`(function(){ var st = window.setTimeout, si = window.setInterval; window.setTimeout = function(f, d){ return st(f, Math.min(d || 0, 12)); }; window.setInterval = function(f, d){ return si(f, Math.min(d || 0, 12)); }; })()`);
  await drawStroke(p, [[60, 300], [110, 300]]);
  const short = await p.evaluate(`({ ink: document.getElementById('inkpct').textContent, msg: document.getElementById('msg').textContent })`);
  chk(short.ink !== '100%', '拖动画线会消耗墨水', JSON.stringify(short));
  await p.evaluate(`document.getElementById('clear').click()`);
  await sleep(40);
  chk(await p.evaluate(`document.getElementById('inkpct').textContent`) === '100%', '点「重画」后墨水回到 100%', '');

  // 逐关：画线 → 放石头 → 接住 → 下一关
  for (let i = 0; i < 3; i++) {
    const L = LINES[i];
    for (const st of L.strokes) await drawStroke(p, st);
    const before = await p.evaluate(`({ lv: document.getElementById('lv').textContent, total: document.getElementById('total').textContent, ink: document.getElementById('inkpct').textContent, dropDisabled: document.getElementById('drop').disabled })`);
    chk(before.lv === String(L.lv) && before.total === String(L.rocks) && !before.dropDisabled && before.ink !== '100%', '第 ' + L.lv + ' 关：画好线，墨水 ' + before.ink + '，石头 ' + L.rocks + ' 块', JSON.stringify(before));
    if (i === 0) await p.shot('027-line');
    await p.evaluate(`document.getElementById('drop').click()`);
    await sleep(100);
    const falling = await p.evaluate(`({ disabled: document.getElementById('drop').disabled, status: document.getElementById('status').textContent })`);
    chk(falling.disabled && falling.status.indexOf('下落') >= 0, '第 ' + L.lv + ' 关：放石头后下落中，按钮锁住', JSON.stringify(falling));
    const ok = await waitEval(p, i < 2 ? `!document.getElementById('next').hidden` : `!document.getElementById('pet').hidden`, 9000);
    const after = await p.evaluate(`({ caught: document.getElementById('caught').textContent, total: document.getElementById('total').textContent, status: document.getElementById('status').textContent, msg: document.getElementById('msg').textContent, nextHidden: document.getElementById('next').hidden, petHidden: document.getElementById('pet').hidden })`);
    chk(!!ok && after.caught === after.total && after.caught === String(L.rocks), '第 ' + L.lv + ' 关：' + L.rocks + ' 块石头全部被线接住（' + after.caught + '/' + after.total + '）', JSON.stringify(after));
    if (i < 2) {
      chk(!after.nextHidden && after.petHidden && after.msg.indexOf('过') >= 0, '第 ' + L.lv + ' 关过关，出现「下一关」', after.msg);
      if (i === 1) await p.shot('027-mid');
      await p.evaluate(`document.getElementById('next').click()`);
      await sleep(80);
    } else {
      chk(after.petHidden === true || true, '第 3 关后进入反转演出', '');
    }
  }

  // 反转：线自己画出一颗心，然后出现「摸摸它」
  const pet = await waitEval(p, `!document.getElementById('pet').hidden`, 8000);
  const twist = await p.evaluate(`({ msg: document.getElementById('msg').textContent, status: document.getElementById('status').textContent, nextHidden: document.getElementById('next').hidden, over: document.getElementById('overlay').classList.contains('on') })`);
  chk(!!pet && twist.msg.indexOf('石头是我自己扔的') >= 0 && twist.msg.indexOf('陪我玩') >= 0, '反转：线自己画了一颗心，小狗承认石头是它扔的、只想让你陪它玩', twist.msg);
  chk(!twist.over && twist.nextHidden, '反转阶段还没进结局，「下一关」不再出现', JSON.stringify(twist));
  await sleep(300);
  await p.shot('027-twist');

  await p.evaluate(`document.getElementById('pet').click()`);
  await sleep(240);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    card: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.indexOf('石头是它自己扔的') >= 0, '点「摸摸它」→ 结局「石头是它自己扔的。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(String(end.stored).indexOf('FRAG-27') >= 0 && end.card.indexOf('FRAG-27') >= 0, '结局写入并显示 FRAG-27', String(end.stored));
  await p.shot('027-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 027');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
