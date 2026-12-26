// 057 扫雷 · 十雷一旗：验证旗模式与唯一的旗 → 踩雷会被盖回去 → 依次点开 26 个安全格 → 10 颗雷翻开拼成「？」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

const MINES = [1, 2, 3, 6, 10, 16, 21, 26, 31, 32];
const SAFE = [];
for (let i = 0; i < 36; i++) if (!MINES.includes(i)) SAFE.push(i);

(async () => {
  const p = await open(BASE + 'games/057-minesweeper-flag/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    cells: document.querySelectorAll('#grid .cell').length,
    open: document.querySelectorAll('#grid .cell.open').length,
    flagged: document.querySelectorAll('#grid .cell.flag').length,
    minesShown: document.querySelectorAll('#grid .cell.mine.shown').length,
    opened: document.getElementById('opened').textContent,
    flags: document.getElementById('flags').textContent,
    hits: document.getElementById('hits').textContent,
    flagMode: document.getElementById('grid').dataset.flagMode,
    btnOn: document.getElementById('flagMode').classList.contains('on'),
    phase: document.getElementById('grid').dataset.phase,
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(init.cells === 36 && init.open === 0 && init.minesShown === 0 && init.flagged === 0, '6×6 共 36 格，开局全盖着、雷看不见', JSON.stringify(init));
  chk(init.opened === '0' && init.flags === '1' && init.hits === '0', '已开 0 / 旗 1 面 / 踩雷 0', JSON.stringify({ opened: init.opened, flags: init.flags, hits: init.hits }));
  chk(init.flagMode === '0' && !init.btnOn && init.phase === 'play' && !init.over, '初始非插旗模式、可玩、无结局', JSON.stringify({ flagMode: init.flagMode, btnOn: init.btnOn, phase: init.phase }));
  await p.shot('057-start');

  // 旗模式：插上唯一的旗 → 再点一下拔回来 → 再插到另一颗雷上
  const flagFlow = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var grid = document.getElementById('grid');
    var at = function (i) { return grid.querySelector('.cell[data-i="' + i + '"]'); };
    var out = {};
    document.getElementById('flagMode').click();
    out.modeOn = grid.dataset.flagMode;
    out.btnOn = document.getElementById('flagMode').classList.contains('on');
    out.sayOn = document.getElementById('say').textContent;
    at(21).click();
    await wait(10);
    out.afterPlace = {
      flagged: document.querySelectorAll('#grid .cell.flag').length,
      at21: at(21).classList.contains('flag'),
      flags: document.getElementById('flags').textContent,
      mode: grid.dataset.flagMode,
      opened: document.getElementById('opened').textContent
    };
    // 旗已经用掉，再点旗按钮应被拒绝
    document.getElementById('flagMode').click();
    out.blockedMode = grid.dataset.flagMode;
    out.sayBlocked = document.getElementById('say').textContent;
    // 直接点带旗的格子：拔回来
    at(21).click();
    await wait(10);
    out.afterPick = {
      flagged: document.querySelectorAll('#grid .cell.flag').length,
      flags: document.getElementById('flags').textContent,
      say: document.getElementById('say').textContent
    };
    // 再插到 (0,1) 那颗雷上，留着不动
    document.getElementById('flagMode').click();
    at(1).click();
    await wait(10);
    out.afterPlace2 = { at1: at(1).classList.contains('flag'), flags: document.getElementById('flags').textContent, mode: grid.dataset.flagMode };
    return out;
  })()`);
  chk(flagFlow.modeOn === '1' && flagFlow.btnOn && flagFlow.sayOn.indexOf('插旗模式') >= 0, '点「插旗模式」进入插旗状态', JSON.stringify({ modeOn: flagFlow.modeOn, say: flagFlow.sayOn }));
  chk(flagFlow.afterPlace.flagged === 1 && flagFlow.afterPlace.at21 && flagFlow.afterPlace.flags === '0' && flagFlow.afterPlace.mode === '0' && flagFlow.afterPlace.opened === '0', '在 (3,3) 插下唯一的旗：旗 0 面、自动退出插旗模式、格子没被翻开', JSON.stringify(flagFlow.afterPlace));
  chk(flagFlow.blockedMode === '0' && flagFlow.sayBlocked.indexOf('拔回来') >= 0, '旗用完后不能再进插旗模式（提示先拔回来）', flagFlow.sayBlocked);
  chk(flagFlow.afterPick.flagged === 0 && flagFlow.afterPick.flags === '1', '点带旗的格子把旗拔回来，旗恢复 1 面', JSON.stringify(flagFlow.afterPick));
  chk(flagFlow.afterPlace2.at1 && flagFlow.afterPlace2.flags === '0' && flagFlow.afterPlace2.mode === '0', '再插到 (0,1)，旗又用掉了', JSON.stringify(flagFlow.afterPlace2));
  await p.shot('057-flag');

  // 踩雷：点另一颗没插旗的雷 (0,2)，闪红后会被它盖回去
  const boom = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var c = document.querySelector('#grid .cell[data-i="2"]');
    c.click();
    await wait(30);
    var mid = {
      hits: document.getElementById('hits').textContent,
      boom: c.classList.contains('boom'),
      open: c.classList.contains('open'),
      opened: document.getElementById('opened').textContent,
      say: document.getElementById('say').textContent
    };
    await wait(800);
    var after = {
      boom: c.classList.contains('boom'),
      open: c.classList.contains('open'),
      hits: document.getElementById('hits').textContent,
      opened: document.getElementById('opened').textContent
    };
    return { mid: mid, after: after };
  })()`);
  chk(boom.mid.hits === '1' && boom.mid.boom && !boom.mid.open && boom.mid.opened === '0', '踩雷：踩雷数 +1、格子闪红但没被翻开', JSON.stringify(boom.mid));
  chk(boom.mid.say.indexOf('踩雷') >= 0 && boom.mid.say.indexOf('盖了回去') >= 0, '提示「踩雷了……它把这块盖了回去」', boom.mid.say);
  chk(!boom.after.boom && !boom.after.open && boom.after.hits === '1' && boom.after.opened === '0', '踩雷后恢复原样，不会失败也不会重开', JSON.stringify(boom.after));

  // 依次点开所有 26 个安全格（压缩计时器，让胜利后的结局快速弹出）
  const run = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const SAFE = ${JSON.stringify(SAFE)};
    const grid = document.getElementById('grid');
    const cellAt = (i) => grid.querySelector('.cell[data-i="' + i + '"]');
    const openedOf = () => Number(document.getElementById('opened').textContent);
    let clicks = 0, viaClick = 0, viaFlood = 0, guard = 0;
    for (const i of SAFE) {
      cellAt(i).click(); clicks++;
      await wait(3);
      if (grid.dataset.phase !== 'play') break;
      if (document.getElementById('overlay').classList.contains('on')) break;
    }
    for (let k = 0; k < 60 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(8);
    await wait(30);
    const openedCells = [].slice.call(grid.querySelectorAll('.cell.open'));
    let numbersOk = true;
    const spot = {};
    for (const i of [0, 4, 5, 11, 15, 20, 35]) {
      const el = cellAt(i);
      spot[i] = el.textContent;
    }
    return {
      clicks, opened: document.getElementById('opened').textContent,
      openCells: openedCells.length,
      mineShown: grid.querySelectorAll('.cell.mine.shown').length,
      flagged: grid.querySelectorAll('.cell.flag').length,
      won: grid.classList.contains('won'),
      phase: grid.dataset.phase,
      hits: document.getElementById('hits').textContent,
      say: document.getElementById('say').textContent,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      body: document.querySelector('#overlay .card').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      spot: spot
    };
  })()`);
  chk(run.opened === '26' && run.openCells === 36 && run.phase === 'won' && run.won, '26 个安全格全部点开（其中 0 格自动展开），进入胜利状态', JSON.stringify({ opened: run.opened, openCells: run.openCells, phase: run.phase, won: run.won, clicks: run.clicks }));
  chk(run.mineShown === 10, '胜利后 10 颗雷全部翻开（拼成一个问号）', JSON.stringify({ mineShown: run.mineShown }));
  chk(run.spot['0'] === '2' && run.spot['4'] === '2' && run.spot['5'] === '1' && run.spot['35'] === '', '数字正确：(0,0) 身边两颗雷显示 2、(0,4) 显示 2、(0,5) 显示 1、(5,5) 周边无雷显示空', JSON.stringify(run.spot));
  chk(run.flagged === 1 && run.hits === '1', '唯一的旗仍在 (0,1)，踩雷记录保持 1', JSON.stringify({ flagged: run.flagged, hits: run.hits }));
  chk(run.say.indexOf('问号') >= 0 || run.say.indexOf('？') >= 0, '胜利提示：雷排成了「？」', run.say);
  chk(run.over && run.title.indexOf('问号') >= 0, '结局「它们拼成了一个问号。」', JSON.stringify({ over: run.over, title: run.title }));
  chk(run.body.indexOf('只给一面旗') >= 0 && String(run.stored).includes('FRAG-57'), '结局卡写到「只给一面旗」，写入 FRAG-57', String(run.stored));
  await p.shot('057-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 057');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
