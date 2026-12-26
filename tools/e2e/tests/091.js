// 091 找出不同色 · 全是一样：4 关点出不同色（格数变多、色差变小）→ 第 5 关全一样 → 「没有不同」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/091-color-odd/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`(function(){
    var tiles = [].slice.call(document.querySelectorAll('#grid .sw'));
    return {
      lvl: document.getElementById('grid').dataset.lvl,
      n: document.getElementById('grid').dataset.n,
      odd: document.getElementById('grid').dataset.odd,
      diff: document.getElementById('grid').dataset.diff,
      tiles: tiles.length,
      distinct: tiles.filter(function (t) { return t.dataset.color !== tiles[0].dataset.color; }).length,
      oddIdx: tiles.filter(function (t) { return t.dataset.color !== tiles[0].dataset.color; }).map(function (t) { return t.dataset.odd || t.dataset.idx; }).join(','),
      lvlStat: document.getElementById('lvlStat').textContent,
      delta: document.getElementById('delta').textContent,
      headLvl: document.getElementById('headLvl').textContent,
      headDelta: document.getElementById('headDelta').textContent,
      cleared: document.getElementById('cleared').textContent,
      noDiffHint: document.getElementById('noDiff').classList.contains('hint')
    };
  })()`);
  chk(init.lvl === '1' && init.n === '2' && init.tiles === 4 && init.odd === '2' && init.distinct === 1, '第 1 关：2×2 共 4 格，恰好 1 格颜色不同（idx 2）', JSON.stringify(init));
  chk(init.oddIdx === '2' && init.diff === '30' && init.delta === '30' && init.headDelta === '30' && init.lvlStat === '1 / 5', '第 1 关色差 Δ30，统计显示 1 / 5', JSON.stringify(init));
  chk(init.cleared === '0' && !init.noDiffHint, '初始：已找出 0 关、「没有不同」未高亮', init.cleared);
  await p.shot('091-start');

  // 第 1 关：先点错格，再点「没有不同」（被否定），最后点对
  const first = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var grid = document.getElementById('grid');
    var out = {};
    // 点错格
    grid.querySelector('.sw[data-idx="0"]').click();
    out.wrongMsg = document.getElementById('msg').textContent;
    out.wrongClass = grid.querySelector('.sw[data-idx="0"]').classList.contains('bad');
    out.clearedAfterWrong = document.getElementById('cleared').textContent;
    out.lvlAfterWrong = grid.dataset.lvl;
    // 点「没有不同」：被否定
    document.getElementById('noDiff').click();
    out.noDiffMsg = document.getElementById('msg').textContent;
    out.clearedAfterNo = document.getElementById('cleared').textContent;
    out.lvlAfterNo = grid.dataset.lvl;
    // 点对
    grid.querySelector('.sw[data-idx="' + grid.dataset.odd + '"]').click();
    out.goodMsg = document.getElementById('msg').textContent;
    out.goodClass = grid.querySelector('.sw[data-idx="2"]').classList.contains('good');
    out.clearedAfterGood = document.getElementById('cleared').textContent;
    // 等进入第 2 关
    for (var k = 0; k < 300 && grid.dataset.lvl !== '2'; k++) await wait(3);
    out.after = {
      lvl: grid.dataset.lvl, n: grid.dataset.n, odd: grid.dataset.odd, diff: grid.dataset.diff,
      tiles: grid.querySelectorAll('.sw').length,
      lvlStat: document.getElementById('lvlStat').textContent,
      headLvl: document.getElementById('headLvl').textContent,
      msg: document.getElementById('msg').textContent
    };
    window.setTimeout = st;
    return out;
  })()`);
  chk(first.wrongMsg.indexOf('不是这一格') >= 0 && first.wrongClass && first.clearedAfterWrong === '0' && first.lvlAfterWrong === '1', '第 1 关点错格：抖动提示「不是这一格」，不消格不进阶', first.wrongMsg);
  chk(first.noDiffMsg.indexOf('有的') >= 0 && first.clearedAfterNo === '0' && first.lvlAfterNo === '1', '第 1 关按「没有不同」：被否定「有的」，不进阶', first.noDiffMsg);
  chk(first.goodClass && first.goodMsg.indexOf('找对了') >= 0 && first.clearedAfterGood === '1', '点对第 1 关的不同色：高亮并计 1 关', first.goodMsg);
  chk(first.after.lvl === '2' && first.after.n === '3' && first.after.tiles === 9 && first.after.odd === '4' && first.after.diff === '20' && first.after.lvlStat === '2 / 5' && first.after.headLvl === '2', '自动进入第 2 关：3×3 共 9 格、色差 Δ20', JSON.stringify(first.after));
  await p.shot('091-lvl2');

  // 机器人：依次点对第 2–4 关，每关核对格数、色差、唯一不同格
  const run = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var grid = document.getElementById('grid');
    var out = { levels: [] };
    for (var n = 2; n <= 4; n++) {
      var before = {
        lvl: grid.dataset.lvl, n: grid.dataset.n, odd: grid.dataset.odd, diff: grid.dataset.diff,
        tiles: grid.querySelectorAll('.sw').length,
        lvlStat: document.getElementById('lvlStat').textContent,
        delta: document.getElementById('delta').textContent
      };
      var sws = [].slice.call(grid.querySelectorAll('.sw'));
      before.distinct = sws.filter(function (t) { return t.dataset.color !== sws[0].dataset.color; }).map(function (t) { return t.dataset.idx; }).join(',');
      before.reportedOdd = grid.dataset.odd;
      var odd = grid.dataset.odd;
      grid.querySelector('.sw[data-idx="' + odd + '"]').click();
      var goodMsg = document.getElementById('msg').textContent;
      var clearedNow = document.getElementById('cleared').textContent;
      for (var k = 0; k < 400 && grid.dataset.lvl === String(n); k++) await wait(3);
      before.goodMsg = goodMsg;
      before.clearedNow = clearedNow;
      before.nextLvl = grid.dataset.lvl;
      out.levels.push(before);
    }
    window.setTimeout = st;
    return out;
  })()`);
  const exp = { 2: { n: '3', tiles: 9, diff: '20' }, 3: { n: '4', tiles: 16, diff: '13' }, 4: { n: '5', tiles: 25, diff: '7' } };
  run.levels.forEach((l, i) => {
    const lv = i + 2;
    chk(l.lvl === String(lv) && l.n === exp[lv].n && l.tiles === exp[lv].tiles && l.diff === exp[lv].diff, '第 ' + lv + ' 关：' + exp[lv].n + '×' + exp[lv].n + ' 共 ' + exp[lv].tiles + ' 格、色差 Δ' + exp[lv].diff, JSON.stringify(l));
    chk(l.distinct === String(l.odd) && l.distinct === l.reportedOdd, '第 ' + lv + ' 关：全盘只有 data-odd=' + l.odd + ' 那一格颜色不同', l.distinct);
    chk(l.goodMsg.indexOf('找对了') >= 0 && l.clearedNow === String(lv) && l.nextLvl === String(lv + 1), '第 ' + lv + ' 关点对：已找出 ' + lv + ' → 进入第 ' + (lv + 1) + ' 关', l.goodMsg);
  });

  // 第 5 关：25 格颜色全一样，点任何格都是「再仔细看看」
  const fifth = await p.evaluate(`(async function(){
    var grid = document.getElementById('grid');
    var sws = [].slice.call(grid.querySelectorAll('.sw'));
    var colors = sws.map(function (t) { return t.dataset.color; });
    var out = {
      lvl: grid.dataset.lvl, n: grid.dataset.n, odd: grid.dataset.odd, diff: grid.dataset.diff,
      tiles: sws.length,
      allSame: colors.every(function (c) { return c === colors[0]; }),
      color: colors[0],
      firstColor: sws[0].dataset.color, lastColor: sws[sws.length - 1].dataset.color,
      lvlStat: document.getElementById('lvlStat').textContent,
      delta: document.getElementById('delta').textContent,
      headLvl: document.getElementById('headLvl').textContent,
      cleared: document.getElementById('cleared').textContent,
      msg: document.getElementById('msg').textContent
    };
    // 点 3 格
    var msgs = [];
    [0, 12, 24].forEach(function (i) { grid.querySelector('.sw[data-idx="' + i + '"]').click(); msgs.push(document.getElementById('msg').textContent); });
    out.clickMsgs = msgs;
    out.tryClasses = sws.filter(function (t) { return t.classList.contains('try'); }).length;
    out.hintAfter3 = document.getElementById('noDiff').classList.contains('hint');
    out.clearedAfterClicks = document.getElementById('cleared').textContent;
    out.lvlAfterClicks = grid.dataset.lvl;
    return out;
  })()`);
  chk(fifth.lvl === '5' && fifth.n === '5' && fifth.tiles === 25 && fifth.odd === '-1' && fifth.diff === '0' && fifth.allSame, '第 5 关：5×5 共 25 格，颜色完全相同（Δ0，无答案）', JSON.stringify({ allSame: fifth.allSame, odd: fifth.odd, diff: fifth.diff, color: fifth.color }));
  chk(fifth.msg.indexOf('看了很久') >= 0 && fifth.cleared === '4' && fifth.delta === '0' && fifth.lvlStat === '5 / 5', '第 5 关开场文案，已找出停在 4 关', fifth.msg);
  chk(fifth.tryClasses === 3 && fifth.clickMsgs.every((m) => m.indexOf('再仔细看看') >= 0), '点任意格都提示「再仔细看看」', fifth.clickMsgs.join(' / '));
  chk(fifth.hintAfter3 && fifth.clearedAfterClicks === '4' && fifth.lvlAfterClicks === '5', '连点 3 格后「没有不同」按钮高亮，仍停在第 5 关', String(fifth.hintAfter3));
  await sleep(320);
  await p.shot('091-lvl5');

  // 按「没有不同」→ 结局
  const endRun = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    document.getElementById('noDiff').click();
    var midMsg = document.getElementById('msg').textContent;
    for (var k = 0; k < 400 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(3);
    window.setTimeout = st;
    return {
      midMsg: midMsg,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      body: document.getElementById('overlay').textContent.replace(/\\s+/g, ' '),
      stored: localStorage.getItem('gameArchiveFrag'),
      cleared: document.getElementById('cleared').textContent
    };
  })()`);
  chk(endRun.midMsg.indexOf('没有不同') >= 0 && endRun.over, '第 5 关按「没有不同」：确认没有不同并进入结局', endRun.midMsg);
  chk(endRun.title.indexOf('所有颜色都一样') >= 0 && endRun.body.indexOf('这才是最不同的') >= 0, '结局标题「所有颜色都一样。」，收尾「这才是最不同的」', endRun.title);
  chk(String(endRun.stored).indexOf('FRAG-91') >= 0, '结局写入 FRAG-91', String(endRun.stored));
  chk(endRun.cleared === '4', '结局时已找出 4 关', endRun.cleared);
  await p.shot('091-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 091');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
