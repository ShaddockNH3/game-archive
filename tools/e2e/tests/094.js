// 094 摇骰子：三颗骰子摇 6 次最多 17 点 → 目标改为 17 → 再摇仍「还差一点」→ 查看骰子 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/094-dice-roll/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function () {
    var dice = Array.prototype.slice.call(document.querySelectorAll('#dice .die'));
    return {
      dice: dice.length,
      target: document.getElementById('target').textContent,
      rolls: document.getElementById('rolls').textContent,
      sum: document.getElementById('sum').textContent,
      verdict: document.getElementById('verdict').textContent,
      rollDisabled: document.getElementById('roll').disabled,
      inspectHidden: document.getElementById('inspect').hidden
    };
  })()`);
  chk(init.dice === 3, '场上 3 颗骰子', JSON.stringify(init));
  chk(init.target === '18' && init.rolls === '0' && init.sum === '—', '初始：目标 18 点、已摇 0 次、尚无点数', JSON.stringify({ target: init.target, rolls: init.rolls, sum: init.sum }));
  chk(init.verdict.indexOf('还差 18 点') >= 0 && !init.rollDisabled && init.inspectHidden, '初始可摇、无查看按钮', JSON.stringify({ verdict: init.verdict, rollDisabled: init.rollDisabled, inspectHidden: init.inspectHidden }));
  await p.shot('094-start');

  const res = await p.evaluate(`(async function () {
    var st = window.setTimeout, si = window.setInterval;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    window.setInterval = function (f, d) { return si(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    async function waitFor(cond, ms) {
      var t0 = Date.now();
      while (!cond()) { if (Date.now() - t0 > ms) return false; await wait(10); }
      return true;
    }
    var sums = [], snaps = [];

    // 第 1 次：等摇骰结束（按钮恢复可用），检查 15 点
    document.getElementById('roll').click();
    var busyMid = document.getElementById('roll').disabled;
    var ok1 = await waitFor(function () { return !document.getElementById('roll').disabled; }, 3000);
    sums.push(document.getElementById('sum').textContent);
    snaps.push({
      target: document.getElementById('target').textContent,
      verdict: document.getElementById('verdict').textContent,
      pips: Array.prototype.map.call(document.querySelectorAll('#dice .die'), function (d) { return d.dataset.v; }).join('')
    });

    // 第 2–5 次
    for (var i = 0; i < 4; i++) {
      document.getElementById('roll').click();
      await waitFor(function () { return !document.getElementById('roll').disabled; }, 3000);
      sums.push(document.getElementById('sum').textContent);
    }

    // 第 6 次：摇完 17 点，系统先核对，随后目标改为 17
    document.getElementById('roll').click();
    var waited6 = await waitFor(function () { return document.getElementById('rolls').textContent === '6'; }, 3000);
    var beforeAdjust = { target: document.getElementById('target').textContent, verdict: document.getElementById('verdict').textContent, sum: document.getElementById('sum').textContent, rolls: document.getElementById('rolls').textContent };
    sums.push(beforeAdjust.sum);
    snaps.push({ target: beforeAdjust.target, verdict: beforeAdjust.verdict, rolls: beforeAdjust.rolls });
    var adjusted = await waitFor(function () { return document.getElementById('target').textContent === '17' && !document.getElementById('roll').disabled; }, 3000);
    var afterAdjust = { target: document.getElementById('target').textContent, tnote: document.getElementById('tnote').textContent, verdict: document.getElementById('verdict').textContent, say: document.getElementById('say').textContent };

    // 第 7 次：目标 17，摇出 17，仍判「还差一点」
    document.getElementById('roll').click();
    var inspectShown = await waitFor(function () { return !document.getElementById('inspect').hidden; }, 3000);
    var final = {
      sum: document.getElementById('sum').textContent,
      rolls: document.getElementById('rolls').textContent,
      target: document.getElementById('target').textContent,
      verdict: document.getElementById('verdict').textContent,
      status: document.getElementById('status').textContent,
      pips: Array.prototype.map.call(document.querySelectorAll('#dice .die'), function (d) { return d.dataset.v; }).join(''),
      rollDisabled: document.getElementById('roll').disabled,
      rollHidden: document.getElementById('roll').hidden
    };
    return { busyMid: busyMid, ok1: ok1, drove: waited6 && adjusted, sums: sums, snaps: snaps, beforeAdjust: beforeAdjust, adjusted: adjusted, afterAdjust: afterAdjust, inspectShown: inspectShown, final: final };
  })()`);
  chk(res.busyMid === true && res.ok1 === true, '点「摇」后骰子进入滚动状态，随后自动结算', JSON.stringify({ busyMid: res.busyMid, ok1: res.ok1 }));
  chk(res.snaps[0].pips === '555' && res.sums[0] === '15', '第 1 次摇出 5+5+5=15 点（骰面 555）', JSON.stringify(res.snaps[0]));
  chk(res.snaps[0].verdict.indexOf('还差 3 点') >= 0, '第 1 次提示还差 3 点', res.snaps[0].verdict);
  chk(res.sums.join(',') === '15,16,17,15,16,17', '前 6 次总和依次为 15,16,17,15,16,17（永远到不了 18）', JSON.stringify(res.sums));
  chk(res.snaps[1].rolls === '6' && res.snaps[1].target === '18', '第 6 次结束时目标仍是 18', JSON.stringify(res.snaps[1]));
  chk(res.beforeAdjust.sum === '17' && res.beforeAdjust.target === '18', '第 6 次摇出 17 点，当时目标还是 18', JSON.stringify(res.beforeAdjust));
  chk(res.adjusted && res.afterAdjust.target === '17' && res.afterAdjust.tnote.indexOf('已调整') >= 0, '随后系统把目标自动改为 17 点', JSON.stringify(res.afterAdjust));
  await p.shot('094-target17');
  chk(res.inspectShown && res.final.sum === '17' && res.final.target === '17', '第 7 次：目标 17，摇出 17', JSON.stringify(res.final));
  chk(res.final.pips === '665' && res.final.verdict.indexOf('还差一点') >= 0, '骰面 6+6+5，系统仍判「还差一点」', JSON.stringify({ pips: res.final.pips, verdict: res.final.verdict }));
  chk(res.final.rollDisabled === true && res.final.rollHidden === true, '「还差一点」后收起摇骰按钮，出现查看按钮', JSON.stringify({ rollDisabled: res.final.rollDisabled, rollHidden: res.final.rollHidden }));
  await p.shot('094-diff-one');

  // 点「凑近看看」→ 结局
  await p.evaluate(`document.getElementById('inspect').click()`);
  await sleep(200);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over, '点查看按钮后出现结局 overlay', String(end.over));
  chk(end.title.indexOf('磨平') >= 0 && end.title.indexOf('6 点') >= 0, '结局标题「有颗骰子的 6 点那面，被磨平了。」', end.title);
  chk(String(end.stored).includes('FRAG-94'), '结局写入 FRAG-94', String(end.stored));
  await p.shot('094-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 094');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
