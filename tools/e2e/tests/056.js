// 056 别踩白块 · 够了：踩错白块只闪红不加分 → 连踩 20 个最下方的黑块 → 白块浮出「够了」→ 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/056-white-tiles/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    rows: document.querySelectorAll('#board .row').length,
    tiles: document.querySelectorAll('#board .tile').length,
    black: document.querySelectorAll('#board .tile.b').length,
    blackInBottom: document.querySelectorAll('#board .row:last-child .tile.b').length,
    score: document.getElementById('score').textContent,
    miss: document.getElementById('miss').textContent,
    left: document.getElementById('left').textContent,
    busy: document.getElementById('board').dataset.busy,
    phase: document.getElementById('board').dataset.phase,
    enoughOn: document.getElementById('enough').classList.contains('on'),
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(init.rows === 4 && init.tiles === 16 && init.black === 4 && init.blackInBottom === 1, '4×4：每排 1 个黑块 3 个白块，最下面一排 1 个黑块', JSON.stringify(init));
  chk(init.score === '0' && init.miss === '0' && init.left === '20' && init.busy === '0' && init.phase === 'play', '初始 0 分 / 0 踩空 / 还差 20 / 可点', JSON.stringify({ score: init.score, miss: init.miss, left: init.left, busy: init.busy }));
  chk(!init.enoughOn && !init.over, '初始无「够了」字样、无结局', JSON.stringify({ enoughOn: init.enoughOn, over: init.over }));
  await p.shot('056-start');

  // 踩错 1：点最下面一排的白块 → 不加分（但闪红、记踩空）
  const ww = await p.evaluate(`(function () {
    var t = document.querySelector('#board .row:last-child .tile.w');
    t.click();
    return {
      score: document.getElementById('score').textContent,
      miss: document.getElementById('miss').textContent,
      redOnWhite: t.classList.contains('bad'),
      badCount: document.querySelectorAll('#board .tile.bad').length,
      say: document.getElementById('say').textContent
    };
  })()`);
  chk(ww.score === '0' && ww.miss === '1' && ww.redOnWhite && ww.badCount === 1, '点白块：不加分，白块闪红，踩空 +1', JSON.stringify(ww));
  chk(ww.say.indexOf('白块') >= 0, '提示「踩到白块了。不加分，也不扣命」', ww.say);

  // 踩错 2：点上一排的黑块 → 也不算
  const wrongRow = await p.evaluate(`(function () {
    document.querySelector('#board .row:first-child .tile.b').click();
    return {
      score: document.getElementById('score').textContent,
      miss: document.getElementById('miss').textContent,
      bad: document.querySelectorAll('#board .tile.b.bad').length,
      say: document.getElementById('say').textContent
    };
  })()`);
  chk(wrongRow.score === '0' && wrongRow.miss === '2' && wrongRow.bad === 1, '点不是最下面一排的黑块：同样不加分', JSON.stringify(wrongRow));
  chk(wrongRow.say.indexOf('轮不到') >= 0, '提示「那一排还轮不到你」', wrongRow.say);

  // 连踩 20 个最下方黑块（压缩 setTimeout，实时只花不到 1 秒）
  const run = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const board = document.getElementById('board');
    const bottom = () => board.querySelector('.row:last-child .tile.b');
    const scoreOf = () => Number(document.getElementById('score').textContent);
    const seenCols = [];
    let clicks = 0, busyWaits = 0, tenthSay = '', nineteenthSay = '', twentiethSay = '';
    for (let i = 0; i < 20; i++) {
      for (let k = 0; k < 60 && board.dataset.busy !== '0'; k++) { busyWaits++; await wait(6); }
      const t = bottom();
      if (!t) break;
      seenCols.push(Number(t.dataset.c));
      const before = scoreOf();
      t.click();
      clicks++;
      for (let k = 0; k < 60 && board.dataset.busy !== '0'; k++) { busyWaits++; await wait(6); }
      if (scoreOf() !== before + 1) break;
      if (i === 9) tenthSay = document.getElementById('say').textContent;
      if (i === 18) nineteenthSay = document.getElementById('say').textContent;
      if (i === 19) twentiethSay = document.getElementById('say').textContent;
    }
    for (let k = 0; k < 80 && board.dataset.busy !== '0'; k++) { busyWaits++; await wait(6); }
    await wait(30);
    // 多等一会儿确保「足够了」按钮的延时结束
    for (let k = 0; k < 20 && !document.getElementById('enough').classList.contains('on'); k++) await wait(15);
    return {
      clicks, busyWaits, seenCols, tenthSay, nineteenthSay, twentiethSay,
      score: document.getElementById('score').textContent,
      miss: document.getElementById('miss').textContent,
      left: document.getElementById('left').textContent,
      busy: board.dataset.busy, phase: board.dataset.phase,
      rows: board.querySelectorAll('.row').length,
      tiles: board.querySelectorAll('.tile').length,
      enoughOn: document.getElementById('enough').classList.contains('on'),
      enoughText: document.getElementById('enough').textContent,
      say: document.getElementById('say').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(run.score === '20' && run.left === '0' && run.rows === 4 && run.tiles === 16, '连踩 20 块：已踩 20、还差 0，棋盘仍是 4×4', JSON.stringify({ score: run.score, left: run.left, clicks: run.clicks, rows: run.rows }));
  chk(run.miss === '2', '两次踩错没有让分数倒退（踩空仍是 2）', String(run.miss));
  chk(new Set(run.seenCols).size >= 3, '黑块在上方各列间轮换出现', JSON.stringify(run.seenCols));
  chk(run.tenthSay.indexOf('第 10 块') >= 0 && run.nineteenthSay.indexOf('第 19 块') >= 0, '过程文案推进（第 10 块 / 第 19 块）', run.tenthSay + ' | ' + run.nineteenthSay);
  chk(run.phase === 'done' && run.enoughOn && run.enoughText.indexOf('够了') >= 0, '踩满 20 块：白块浮出「够了」', JSON.stringify({ phase: run.phase, enoughOn: run.enoughOn, enoughText: run.enoughText.replace(/\s+/g, ' ') }));
  chk(run.over === false && run.say.indexOf('白块') >= 0, '字出现但尚未进入结局', JSON.stringify({ over: run.over, say: run.say }));
  await p.shot('056-enough');

  await p.evaluate(`document.getElementById('enough').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title === '够了。', '点「够了」→ 结局「够了。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(String(end.stored).includes('FRAG-56'), '结局写入 FRAG-56', String(end.stored));
  await p.shot('056-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 056');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
