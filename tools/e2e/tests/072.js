// 072 数字华容道 · 多出来的 9：按最短 12 步点数字块 → 拼好 1–8 → 空格里浮出 9 → 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
const INIT = '230168547';
const SOL = [3, 2, 1, 5, 4, 7, 8, 6, 5, 4, 7, 8]; // 已验证：每步合法，第 12 步到达 123456780

(async () => {
  const p = await open(BASE + 'games/072-slide-15/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`(function(){
    var cells = Array.prototype.slice.call(document.querySelectorAll('#board .tile'));
    return {
      count: cells.length,
      state: cells.map(function (c) { return c.dataset.n; }).join(''),
      moves: document.getElementById('moves').textContent,
      movable: document.querySelectorAll('#board .tile.movable').length,
      ghost: document.querySelectorAll('#board .tile.ghost').length,
      size: cells[0].getBoundingClientRect().width
    };
  })()`);
  chk(init.count === 9 && init.state === INIT && init.moves === '0', '初始局面 2 3 _ / 1 6 8 / 5 4 7，0 步', JSON.stringify(init));
  chk(init.movable === 2 && init.ghost === 0 && init.size >= 36, '初始只有空格旁 2 块可滑，无幽灵格，块 ≥ 36px', JSON.stringify({ movable: init.movable, ghost: init.ghost, size: init.size }));
  await p.shot('072-start');

  // 非法点击：空格本身、不挨着空格的块，都不会动
  const illegal = await p.evaluate(`(function(){
    var cells = Array.prototype.slice.call(document.querySelectorAll('#board .tile'));
    cells[2].click(); // 空格
    var s1 = document.getElementById('say').textContent;
    cells[3].click(); // 数字 1，不挨着空格
    var s2 = document.getElementById('say').textContent;
    return { s1: s1, s2: s2, moves: document.getElementById('moves').textContent,
             state: cells.map(function (c) { return c.dataset.n; }).join('') };
  })()`);
  chk(illegal.moves === '0' && illegal.state === INIT && illegal.s1.includes('空格'), '点空格无效、不记步', illegal.s1);
  chk(illegal.s2.includes('挨不着') && illegal.moves === '0', '点不挨着空格的数字无效并提示', illegal.s2);

  // 重来：先随便滑一步再重置
  const reset = await p.evaluate(`(function(){
    var cells = Array.prototype.slice.call(document.querySelectorAll('#board .tile'));
    cells[1].click();
    var afterOne = document.getElementById('moves').textContent;
    document.getElementById('reset').click();
    return { afterOne: afterOne, moves: document.getElementById('moves').textContent,
             state: Array.prototype.map.call(document.querySelectorAll('#board .tile'), function (c) { return c.dataset.n; }).join('') };
  })()`);
  chk(reset.afterOne === '1' && reset.moves === '0' && reset.state === INIT, '滑一步记 1 步；「重来」回到初始局面', JSON.stringify(reset));

  // 按最短解 12 步依次点数字块
  const run = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const sol = ${JSON.stringify(SOL)};
    const movesLog = [];
    let ghostDuring = 0;
    for (let k = 0; k < sol.length; k++) {
      const el = document.querySelector('#board .tile[data-n="' + sol[k] + '"]');
      const wasMovable = el.classList.contains('movable');
      el.click();
      movesLog.push({ tile: sol[k], movable: wasMovable, moves: document.getElementById('moves').textContent, blank: document.querySelector('#board .tile.blank').dataset.i });
      if (document.querySelectorAll('#board .tile.ghost').length) ghostDuring++;
    }
    const justAfter = {
      state: Array.prototype.map.call(document.querySelectorAll('#board .tile'), function (c) { return c.dataset.n; }).join(''),
      stateText: document.getElementById('state').textContent,
      ghost: document.querySelectorAll('#board .tile.ghost').length,
      say: document.getElementById('say').textContent,
      cells: Array.prototype.slice.call(document.querySelectorAll('#board .tile')).map(function (c) { return c.dataset.n; }).join('')
    };
    await wait(140);
    const ghostCell = document.querySelector('#board .tile.ghost');
    return {
      movesLog: movesLog,
      justAfter: justAfter,
      ghostDuring: ghostDuring,
      ghostIndex: ghostCell ? ghostCell.dataset.i : null,
      ghostText: ghostCell ? ghostCell.textContent : null,
      ghostCount: document.querySelectorAll('#board .tile.ghost').length,
      sayAfter: document.getElementById('say').textContent,
      blankEditable: false,
      stateText: document.getElementById('state').textContent,
      otherMovable: document.querySelectorAll('#board .tile.movable').length
    };
  })()`);

  chk(run.movesLog.every(function (m, i) { return m.movable && m.moves === String(i + 1); }), '12 步全部合法，步数逐个递增到 12', JSON.stringify(run.movesLog.map(function (m) { return m.moves; })));
  chk(run.justAfter.state === '123456780' && run.justAfter.stateText === '排好了', '第 12 步排成 123456780，状态「排好了」', JSON.stringify({ state: run.justAfter.state, st: run.justAfter.stateText }));
  chk(run.justAfter.ghost === 0 && run.ghostDuring === 0, '刚排好时还没有 9，过一会儿才浮出来', JSON.stringify({ justAfter: run.justAfter.ghost, during: run.ghostDuring }));
  chk(run.ghostIndex === '8' && run.ghostText === '9' && run.ghostCount === 1 && run.sayAfter.includes('9'), '右下角空格变成幽灵格，浮出「9」并提示点击', JSON.stringify({ idx: run.ghostIndex, text: run.ghostText, count: run.ghostCount }));
  chk(run.otherMovable === 0, '幽灵 9 出现后其余块不再可滑', String(run.otherMovable));
  await p.shot('072-ghost');

  // 点幽灵 9 → 结局
  await p.evaluate(`document.querySelector('#board .tile[data-i="8"]').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('多出来的 9'), '点空格里的 9 → 结局「多出来的 9。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('多出来的 9 没地方去'), '结局文案点题：多出来的 9 没地方去', '');
  chk(String(end.stored).includes('FRAG-72'), '结局写入 FRAG-72', String(end.stored));
  await p.shot('072-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 072');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
