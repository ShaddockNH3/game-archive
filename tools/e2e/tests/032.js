// 032 挪车出库：5 关固定解法（点车选中 → 方向键逐格挪）→ 红车从右侧出口开出去 → 第 5 关后红车绕回起点 → 下车看看 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
// 每关：车辆数、红车初始 (x,y)、解法 [车, 方向]（BFS 最短解 + 最后一步「开到出口外」）
const SOLVE = [
  { cars: 4, red: [1, 2], moves: [['A', 'up'], ['R', 'right'], ['R', 'right'], ['R', 'right'], ['R', 'right']] },
  { cars: 5, red: [0, 2], moves: [['R', 'right'], ['A', 'down'], ['A', 'down'], ['R', 'right'], ['C', 'down'], ['R', 'right'], ['R', 'right'], ['R', 'right']] },
  { cars: 5, red: [0, 2], moves: [['A', 'down'], ['A', 'down'], ['R', 'right'], ['R', 'right'], ['C', 'down'], ['R', 'right'], ['R', 'right'], ['R', 'right']] },
  { cars: 6, red: [1, 2], moves: [['B', 'left'], ['A', 'down'], ['R', 'right'], ['R', 'right'], ['C', 'up'], ['R', 'right'], ['R', 'right']] },
  { cars: 7, red: [0, 2], moves: [['A', 'up'], ['B', 'left'], ['D', 'left'], ['D', 'left'], ['C', 'down'], ['C', 'down'], ['C', 'down'], ['D', 'left'], ['D', 'left'], ['A', 'down'], ['A', 'down'], ['A', 'down'], ['R', 'right'], ['R', 'right'], ['R', 'right'], ['R', 'right'], ['R', 'right']] }
];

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
  const p = await open(BASE + 'games/032-parking-lot/index.html', 1100, 920);
  await sleep(350);

  const init = await p.evaluate(`({
    lv: document.getElementById('lv').textContent,
    cars: document.querySelectorAll('#board .car').length,
    red: !!document.getElementById('car-R'),
    rx: document.getElementById('car-R').dataset.x,
    ry: document.getElementById('car-R').dataset.y,
    moves: document.getElementById('moves').textContent,
    sel: document.getElementById('selName').textContent,
    pad: ['up','down','left','right'].map(function(d){ return document.getElementById(d).disabled; }),
    nextHidden: document.getElementById('next').hidden,
    peekHidden: document.getElementById('peek').hidden
  })`);
  chk(init.lv === '1' && init.cars === 4 && init.red && init.rx === '1' && init.ry === '2' && init.moves === '0', '第 1 关：6×6 停车场 4 辆车，红车在 (1,2)，步数 0', JSON.stringify(init));
  chk(init.sel === '无' && init.pad.every(Boolean) && init.nextHidden && init.peekHidden, '初始未选中车辆、方向键全禁用、无下一关/结局按钮', JSON.stringify({ sel: init.sel, pad: init.pad }));
  chk(await p.evaluate(`document.getElementById('board').getBoundingClientRect().width > 300`) === true, '棋盘可见（宽度 > 300）', '');
  await p.shot('032-start');

  for (let k = 0; k < 5; k++) {
    const S = SOLVE[k];
    const st = await p.evaluate(`({
      lv: document.getElementById('lv').textContent,
      cars: document.querySelectorAll('#board .car').length,
      rx: document.getElementById('car-R').dataset.x,
      ry: document.getElementById('car-R').dataset.y,
      moves: document.getElementById('moves').textContent
    })`);
    chk(st.lv === String(k + 1) && st.cars === S.cars && +st.rx === S.red[0] && +st.ry === S.red[1] && st.moves === '0',
      '进入第 ' + (k + 1) + ' 关：' + S.cars + ' 辆车，红车 (' + S.red.join(',') + ')，步数归零', JSON.stringify(st));

    // 先选中红车：横车只能左右挪
    await p.evaluate(`document.getElementById('car-R').click()`);
    const pad = await p.evaluate(`({ up: document.getElementById('up').disabled, down: document.getElementById('down').disabled, left: document.getElementById('left').disabled, right: document.getElementById('right').disabled, sel: document.getElementById('selName').textContent, mid: document.getElementById('padSel').textContent })`);
    chk(!pad.left && !pad.right && pad.up && pad.down && pad.sel === '红车', '选中红车：只能左右挪（◀ ▶ 可用，▲ ▼ 禁用）', JSON.stringify(pad));
    await p.evaluate(`document.getElementById('car-R').click()`);
    chk(await p.evaluate(`document.getElementById('selName').textContent`) === '无', '再点一次取消选中', '');
    if (k === 0) await p.shot('032-pad');

    // 按固定解法一步步挪
    for (let m = 0; m < S.moves.length; m++) {
      const [car, dir] = S.moves[m];
      const isSel = await p.evaluate(`document.getElementById('car-${car}').classList.contains('sel')`);
      if (!isSel) {
        await p.evaluate(`document.getElementById('car-${car}').click()`);
        await sleep(15);
      }
      const before = await p.evaluate(`({ x: +document.getElementById('car-${car}').dataset.x, y: +document.getElementById('car-${car}').dataset.y, disabled: document.getElementById('${dir}').disabled })`);
      await p.evaluate(`document.getElementById('${dir}').click()`);
      await sleep(30);
      const after = await p.evaluate(`({ x: +document.getElementById('car-${car}').dataset.x, y: +document.getElementById('car-${car}').dataset.y })`);
      const dx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0, dy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
      const moved = (after.x === before.x + dx && after.y === before.y + dy) || (car === 'R' && dir === 'right' && after.x === 6);
      if (!moved) chk(false, '第 ' + (k + 1) + ' 关第 ' + (m + 1) + ' 步挪动失败：' + car + ' ' + dir, JSON.stringify({ before, after }));
    }
    // 撞墙测试：第 1 关先验证一下方向键被禁用的情况（A 是竖车）
    const doneMoves = await p.evaluate(`({ moves: document.getElementById('moves').textContent, rx: document.getElementById('car-R') ? document.getElementById('car-R').dataset.x : null })`);
    if (k < 4) {
      const ok = await waitEval(p, `!document.getElementById('next').hidden`, 3000);
      const cleared = await p.evaluate(`({ moves: document.getElementById('moves').textContent, msg: document.getElementById('msg').textContent, status: document.getElementById('status').textContent, sel: document.getElementById('selName').textContent, rx: document.getElementById('car-R').dataset.x, peekHidden: document.getElementById('peek').hidden })`);
      chk(!!ok && +cleared.moves === S.moves.length && cleared.rx === '6' && cleared.status === '到出口了' && cleared.msg.indexOf('通了') >= 0, '第 ' + (k + 1) + ' 关：红车从出口开出去（' + cleared.moves + ' 步，x 到 6）', JSON.stringify(cleared));
      if (k === 0) await p.shot('032-exit');
      await p.evaluate(`document.getElementById('next').click()`);
      await sleep(60);
    } else {
      chk(+doneMoves.moves === S.moves.length, '第 5 关共挪 ' + S.moves.length + ' 步', JSON.stringify(doneMoves));
    }
  }

  // 第 5 关后：红车绕回起点
  const peekOk = await waitEval(p, `!document.getElementById('peek').hidden`, 8000);
  const back = await p.evaluate(`({
    lv: document.getElementById('lv').textContent,
    rx: document.getElementById('car-R').dataset.x,
    ry: document.getElementById('car-R').dataset.y,
    rxLeft: document.getElementById('car-R').style.left,
    opacity: document.getElementById('car-R').style.opacity,
    msg: document.getElementById('msg').textContent,
    status: document.getElementById('status').textContent,
    moves: document.getElementById('moves').textContent,
    nextHidden: document.getElementById('next').hidden,
    peekHidden: document.getElementById('peek').hidden,
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(!!peekOk && back.rx === '0' && back.ry === '2' && back.opacity === '1' && back.moves === '0', '第 5 关后红车从左边开了回来，停回起点 (0,2)', JSON.stringify({ rx: back.rx, ry: back.ry, opacity: back.opacity, rxLeft: back.rxLeft }));
  chk(back.msg.indexOf('还是这个停车场') >= 0 && !back.over && back.nextHidden, '文案：出口后面还是这个停车场；尚未进结局', back.msg);
  await sleep(1200);
  await p.shot('032-loop');

  await p.evaluate(`document.getElementById('peek').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    card: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.indexOf('还是这个停车场') >= 0, '点「下车看看」→ 结局「出口后面，还是这个停车场。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(String(end.stored).indexOf('FRAG-32') >= 0 && end.card.indexOf('FRAG-32') >= 0, '结局写入并显示 FRAG-32', String(end.stored));
  await p.shot('032-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 032');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
