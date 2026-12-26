// 071 接水管 · 水漫出来：旋转 16 格管道 → 水从左上角通到右下角 → 溢出成字 → 点「顺着水迹看」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
// 已验算：初始局面按下面次数旋转后，第 20 次（最后一格 15 号转完）才首次到达出水口，水路共 11 格
const CLICKS = [[0, 2], [1, 1], [2, 2], [6, 1], [7, 3], [9, 1], [10, 3], [11, 2], [13, 2], [14, 2], [15, 1]];
const WET_FINAL = [0, 1, 2, 6, 7, 9, 10, 11, 13, 14, 15];

(async () => {
  const p = await open(BASE + 'games/071-pipe-flow/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`(function(){
    var cells = Array.prototype.slice.call(document.querySelectorAll('#board .cell'));
    var wet = cells.map(function (c, i) { return c.classList.contains('wet') ? i : -1; }).filter(function (i) { return i >= 0; });
    return {
      cells: cells.length,
      wet: wet,
      wetN: document.getElementById('wetN').textContent,
      turns: document.getElementById('turns').textContent,
      outFull: document.getElementById('ioOut').classList.contains('full'),
      seepHidden: document.getElementById('seep').hidden,
      size: cells[0].getBoundingClientRect().width
    };
  })()`);
  chk(init.cells === 16 && init.wet.join(',') === '0' && init.wetN === '1', '初始 16 格管道，水只到第 1 格（0 号）', JSON.stringify(init));
  chk(init.turns === '0' && !init.outFull && init.seepHidden && init.size >= 36, '初始未连通、无溢出文字、格子 ≥ 36px', JSON.stringify({ turns: init.turns, outFull: init.outFull, size: init.size }));
  await p.shot('071-start');

  // 核心机制：点 1 号格转 90°，直管由竖变横，水前进；再转 3 次回到原样
  const mech = await p.evaluate(`(function(){
    var cells = Array.prototype.slice.call(document.querySelectorAll('#board .cell'));
    function wetIdx() { return cells.map(function (c, i) { return c.classList.contains('wet') ? i : -1; }).filter(function (i) { return i >= 0; }).join(','); }
    var svgBefore = cells[1].querySelector('path').getAttribute('d');
    cells[1].click();
    var once = { wet: wetIdx(), wetN: document.getElementById('wetN').textContent, turns: document.getElementById('turns').textContent };
    cells[1].click(); cells[1].click(); cells[1].click();
    var four = { wet: wetIdx(), same: cells[1].querySelector('path').getAttribute('d') === svgBefore, turns: document.getElementById('turns').textContent };
    return { once: once, four: four };
  })()`);
  chk(mech.once.wet === '0,1' && mech.once.wetN === '2' && mech.once.turns === '1', '1 号格转一次（竖管变横管），水走到 0,1 两格', JSON.stringify(mech.once));
  chk(mech.four.wet === '0' && mech.four.same && mech.four.turns === '4', '同一格再转 3 次（共 360°）回到原样', JSON.stringify(mech.four));

  // 重来 → 回到初始
  const reset = await p.evaluate(`(function(){
    document.getElementById('reset').click();
    return { turns: document.getElementById('turns').textContent, wet: document.getElementById('wetN').textContent };
  })()`);
  chk(reset.turns === '0' && reset.wet === '1', '「重来」复位：0 次旋转、水回到第 1 格', JSON.stringify(reset));

  // 按设计好的旋转次数点完全部 20 次：只有最后一格转完才通
  const run = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const clicks = ${JSON.stringify(CLICKS)};
    const cells = Array.prototype.slice.call(document.querySelectorAll('#board .cell'));
    let earlyFull = false, steps = 0, lastBefore = null;
    for (let k = 0; k < clicks.length; k++) {
      const idx = clicks[k][0], n = clicks[k][1];
      for (let j = 0; j < n; j++) {
        cells[idx].click(); steps++;
        if (j === n - 1 && k === clicks.length - 2) lastBefore = document.getElementById('ioOut').classList.contains('full');
        if (steps < 20 && document.getElementById('ioOut').classList.contains('full')) earlyFull = true;
      }
    }
    const mid = {
      steps: steps,
      turns: document.getElementById('turns').textContent,
      wet: cells.map(function (c, i) { return c.classList.contains('wet') ? i : -1; }).filter(function (i) { return i >= 0; }),
      wetN: document.getElementById('wetN').textContent,
      outFull: document.getElementById('ioOut').classList.contains('full'),
      state: document.getElementById('state').textContent,
      say: document.getElementById('say').textContent,
      disabled: cells.every(function (c) { return c.disabled; }),
      seepHiddenBefore: document.getElementById('seep').hidden
    };
    await wait(180);
    mid.seepHiddenAfter = document.getElementById('seep').hidden;
    mid.seepText = document.getElementById('seepText').textContent.replace(/\\s+/g, '');
    mid.spillOn = document.getElementById('spill').classList.contains('on');
    mid.sayAfter = document.getElementById('say').textContent;
    return { mid: mid, earlyFull: earlyFull, lastBefore: lastBefore };
  })()`);
  chk(run.lastBefore === false && run.earlyFull === false, '前 19 次旋转都还没通水，第 20 次才接通', JSON.stringify({ lastBefore: run.lastBefore, earlyFull: run.earlyFull }));
  chk(run.mid.steps === 20 && run.mid.turns === '20', '共旋转 20 次', JSON.stringify({ steps: run.mid.steps, turns: run.mid.turns }));
  chk(run.mid.wet.join(',') === WET_FINAL.join(',') && run.mid.wetN === '11', '水路 11 格全部过水（0,1,2,6,7,9,10,11,13,14,15）', JSON.stringify(run.mid.wet));
  chk(run.mid.outFull && run.mid.state === '通了' && run.mid.disabled && run.mid.say.includes('没有停'), '出水口亮起、状态「通了」、提示水没有停', JSON.stringify({ outFull: run.mid.outFull, state: run.mid.state, say: run.mid.say }));
  chk(run.mid.spillOn && run.mid.seepHiddenAfter === false && run.mid.seepText === '水从屏幕里流出来了', '溢出动画出现，水迹渗成字「水从屏幕里流出来了」', JSON.stringify({ spillOn: run.mid.spillOn, text: run.mid.seepText }));
  await sleep(200);
  await p.shot('071-seep');

  // 点「顺着水迹看」→ 结局
  await p.evaluate(`document.getElementById('seepBtn').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('水从屏幕里流出来了'), '点「顺着水迹看」→ 结局「水从屏幕里流出来了。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('水从屏幕里流出来了'), '结局文案点题', '');
  chk(String(end.stored).includes('FRAG-71'), '结局写入 FRAG-71', String(end.stored));
  await p.shot('071-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 071');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
