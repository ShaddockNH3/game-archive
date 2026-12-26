// 106 拼图交换 · 多出来的那一块：固定打乱 3×3 → 选两块交换、拼到 9/9 → 出现多出来的一块 → 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/106-jigsaw-swap/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    tiles: document.querySelectorAll('.tile').length,
    order: Array.from(document.querySelectorAll('.tile')).map(t => t.dataset.tile),
    placed: document.getElementById('placed').textContent,
    moves: document.getElementById('moves').textContent,
    extraHidden: document.getElementById('extra').hidden,
    svgs: document.querySelectorAll('.tile svg').length,
    solved: document.getElementById('wrap').classList.contains('solved')
  })`);
  chk(init.tiles === 9 && init.svgs === 9, '初始：9 块拼图，每块都带 SVG 画面', JSON.stringify({ tiles: init.tiles, svgs: init.svgs }));
  chk(init.order.join(',') === '1,2,0,4,5,3,7,8,6' && init.placed === '0' && init.moves === '0', '固定打乱：三行各错一位，已归位 0 / 9', init.order.join(','));
  chk(init.extraHidden && !init.solved, '初始没有多出来的那一块', JSON.stringify({ extraHidden: init.extraHidden }));
  await p.shot('106-start');

  // 选中 → 取消选中 → 再选两块交换一次
  const sel = await p.evaluate(`(() => {
    const tiles = Array.from(document.querySelectorAll('.tile'));
    tiles[0].click();
    const a = { sel: document.querySelectorAll('.tile.sel').length, say: document.getElementById('say').textContent };
    tiles[0].click();
    const b = { sel: document.querySelectorAll('.tile.sel').length };
    tiles[0].click();
    tiles[2].click();
    return {
      a, b,
      c: {
        sel: document.querySelectorAll('.tile.sel').length,
        placed: document.getElementById('placed').textContent,
        moves: document.getElementById('moves').textContent,
        order: Array.from(document.querySelectorAll('.tile')).map(t => t.dataset.tile).join(','),
        say: document.getElementById('say').textContent
      }
    };
  })()`);
  chk(sel.a.sel === 1 && sel.a.say.includes('选中') && sel.b.sel === 0, '点一块选中，再点同一块取消', JSON.stringify({ a: sel.a, b: sel.b }));
  chk(sel.c.sel === 0 && sel.c.moves === '1' && sel.c.order === '0,2,1,4,5,3,7,8,6' && sel.c.placed === '1', '点两块交换：0 与 2 互换，已归位 1 / 9', JSON.stringify(sel.c));

  // 用一个通用解法把剩下的拼完：每次找第一块不在原位的，和它该在的那格交换
  const solve = await p.evaluate(`(() => {
    let swaps = 0, maxPlaced = 1, guards = 0;
    for (let g = 0; g < 40; g++) {
      guards++;
      const tiles = Array.from(document.querySelectorAll('.tile'));
      if (document.getElementById('placed').textContent === '9') break;
      const i = tiles.findIndex(t => t.dataset.tile !== String(Number(t.dataset.slot)));
      if (i < 0) break;
      const j = tiles.findIndex(t => t.dataset.tile === String(i));
      tiles[i].click();
      tiles[j].click();
      swaps++;
      maxPlaced = Math.max(maxPlaced, Number(document.getElementById('placed').textContent));
    }
    const ex = document.getElementById('extra');
    return {
      swaps, maxPlaced, guards,
      order: Array.from(document.querySelectorAll('.tile')).map(t => t.dataset.tile).join(','),
      placed: document.getElementById('placed').textContent,
      moves: document.getElementById('moves').textContent,
      solved: document.getElementById('wrap').classList.contains('solved'),
      extraHidden: ex.hidden,
      extraDisplay: getComputedStyle(ex).display,
      say: document.getElementById('say').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(solve.order === '0,1,2,3,4,5,6,7,8' && solve.placed === '9', '所有拼图块归位（0–8）', solve.order);
  chk(solve.solved && !solve.extraHidden && solve.extraDisplay !== 'none', '拼好后棋盘下方出现「多出来的一块」', JSON.stringify({ solved: solve.solved, extra: solve.extraDisplay }));
  chk(solve.moves === String(1 + solve.swaps) && solve.swaps === 5, '共 6 次交换拼完', JSON.stringify({ swaps: solve.swaps, moves: solve.moves }));
  chk(solve.say.includes('多出来') && !solve.over, '拼好后先提示「多出来一块」，点它才结局', solve.say);
  await sleep(350);
  await p.shot('106-solved');

  await p.evaluate(`document.getElementById('extra').click()`);
  await sleep(220);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('多出来的那块') && end.title.includes('编号'), '点多出来的一块 → 结局「拼好了。多出来的那块，背面有编号。」', end.title);
  chk(end.body.includes('FRAG-106') && end.frag.includes('FRAG-106') && String(end.stored).includes('FRAG-106'), '结局卡与 localStorage 写入 FRAG-106', end.frag + ' | ' + end.stored);
  await p.shot('106-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 106');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
