// 096 亮灯记忆：前 4 轮按亮灯顺序通关 → 第 5 轮应亮 5 盏只亮 4 盏 → 点没亮的那一格 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/096-light-memory/index.html', 1100, 920);
  await sleep(250);
  const init = await p.evaluate(`(function () {
    var b = document.getElementById('board');
    return {
      lamps: document.querySelectorAll('#board .lamp').length,
      phase: b.dataset.phase,
      round: b.dataset.round,
      plans: JSON.parse(b.dataset.plans),
      count: document.getElementById('count').textContent,
      roundTxt: document.getElementById('round').textContent,
      status: document.getElementById('status').textContent,
      overlay: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.lamps === 9, '3×3 共 9 盏灯', String(init.lamps));
  chk(init.plans.length === 5 && init.plans[0].length === 2 && init.plans[4].length === 5, '5 轮亮灯计划：2/3/4/5/5 盏', JSON.stringify(init.plans.map((x) => x.length)));
  chk(init.phase === 'show' && init.round === '1' && init.roundTxt === '1' && init.count === '2' && init.status === '看好了', '初始：第 1 轮演示中（应亮 2 盏）', JSON.stringify({ phase: init.phase, round: init.round, count: init.count, status: init.status }));
  chk(init.overlay === false, '开局无结局 overlay', String(init.overlay));
  await p.shot('096-start');

  const res = await p.evaluate(`(async function () {
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    async function waitFor(cond, ms) {
      var t0 = Date.now();
      while (!cond()) { if (Date.now() - t0 > ms) return false; await wait(10); }
      return true;
    }
    var board = document.getElementById('board');
    var plans = JSON.parse(board.dataset.plans);
    function lamp(i) { return document.querySelector('#board .lamp[data-i="' + i + '"]'); }
    var log = { phases: [], wrong: null, ghostFlash: null, clickCount: 0 };

    // 第 1 轮：进入输入阶段后先故意点错一盏
    var ok1 = await waitFor(function () { return board.dataset.phase === 'input'; }, 3000);
    log.phases.push('r1-input:' + ok1);
    var wrongIdx = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(function (k) { return plans[0].indexOf(k) < 0; })[0];
    lamp(wrongIdx).click();
    log.wrong = { phase: board.dataset.phase, say: document.getElementById('say').textContent, status: document.getElementById('status').textContent };

    // 第 1 轮重来后按顺序点对
    var reInput = await waitFor(function () { return board.dataset.phase === 'input' && board.dataset.round === '1'; }, 3000);
    log.phases.push('r1-again:' + reInput);

    for (var r = 1; r <= 4; r++) {
      var ready = await waitFor(function () { return board.dataset.phase === 'input' && board.dataset.round === String(r); }, 4000);
      log.phases.push('r' + r + '-input:' + ready);
      if (!ready) break;
      var plan = plans[r - 1];
      for (var k = 0; k < plan.length - 1; k++) {
        lamp(plan[k]).click();
        log.clickCount++;
        await wait(12);
      }
      lamp(plan[plan.length - 1]).click();
      log.clickCount++;
      var doneTxt = { phase: board.dataset.phase, status: document.getElementById('status').textContent, say: document.getElementById('say').textContent };
      log['r' + r + '-done'] = doneTxt;
      var nextReady = await waitFor(function () { return board.dataset.round === String(r + 1) && board.dataset.phase === 'input'; }, 4000);
      log.phases.push('r' + (r + 1) + '-input:' + nextReady);
    }

    // 第 5 轮：应亮 5 盏，实际只亮 4 盏
    log.ghostFlash = JSON.parse(board.dataset.flash);
    var plan5 = plans[4];
    for (var j = 0; j < plan5.length - 1; j++) {
      lamp(plan5[j]).click();
      log.clickCount++;
      await wait(12);
    }
    var ghostPhase = board.dataset.phase;
    var ghostPos = plan5[plan5.length - 1];
    log.ghost = {
      phase: ghostPhase,
      status: document.getElementById('status').textContent,
      say: document.getElementById('say').textContent,
      ghostIdx: Array.prototype.filter.call(document.querySelectorAll('#board .lamp'), function (el) { return el.classList.contains('ghost'); }).map(function (el) { return el.dataset.i; }),
      litNow: document.querySelectorAll('#board .lamp.on').length
    };
    // 先点错一格：不应触发结局
    var otherIdx = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(function (k) { return k !== ghostPos; })[0];
    lamp(otherIdx).click();
    log.ghost.afterWrongSay = document.getElementById('say').textContent;
    log.ghost.overlayAfterWrong = document.getElementById('overlay').classList.contains('on');
    log.ghostPos = ghostPos;
    log.overlayNow = document.getElementById('overlay').classList.contains('on');
    return log;
  })()`);

  chk(res.wrong && res.wrong.phase === 'wait' && res.wrong.say.indexOf('顺序不对') >= 0, '第 1 轮点错顺序：提示重来并重新演示', JSON.stringify(res.wrong));
  chk(res['r1-done'] && res['r1-done'].phase === 'done' && res['r1-done'].status === '这一轮过了', '第 1 轮按顺序点对后通过', JSON.stringify(res['r1-done']));
  chk(res.phases.filter((x) => /input:true/.test(x)).length >= 6, '前 5 轮都进入了「轮到你」阶段', JSON.stringify(res.phases));
  chk(res['r4-done'] && res['r4-done'].phase === 'done', '第 4 轮正常通过', JSON.stringify(res['r4-done']));
  chk(Array.isArray(res.ghostFlash) && res.ghostFlash.length === 4 && res.ghostFlash.indexOf(res.ghostPos) < 0, '第 5 轮只亮了 4 盏，最后一盏没亮', JSON.stringify(res.ghostFlash));
  chk(res.ghost.phase === 'ghost' && res.ghost.ghostIdx.join(',') === String(res.ghostPos), '点完前 4 盏后进入「还差一盏」阶段，没亮的那一格留下残影', JSON.stringify(res.ghost));
  chk(res.ghost.litNow === 0, '残影格当前并没有亮灯（.on 数量为 0）', String(res.ghost.litNow));
  chk(res.ghost.afterWrongSay.indexOf('不是那儿') >= 0 && res.ghost.overlayAfterWrong === false, '残影阶段点错格不会直接通关', JSON.stringify({ say: res.ghost.afterWrongSay, over: res.ghost.overlayAfterWrong }));
  await p.shot('096-ghost');

  // 点那一格本该亮的位置 → 结局
  await p.evaluate(`document.querySelector('#board .lamp[data-i="${res.ghostPos}"]').click()`);
  await sleep(200);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over === true, '点没亮的那一格 → 结局 overlay', String(end.over));
  chk(end.title.indexOf('它没亮') >= 0 && end.title.indexOf('你知道它在哪儿') >= 0, '结局标题「它没亮。但你知道它在哪儿。」', end.title);
  chk(String(end.stored).includes('FRAG-96'), '结局写入 FRAG-96', String(end.stored));
  await p.shot('096-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 096');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
