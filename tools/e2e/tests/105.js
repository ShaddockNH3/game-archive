// 105 番茄钟：休息一下：专注(自然跑完) → 休息 → 快进第 2、3 轮 → 第 3 次专注后它说「你不需要休息了」→ 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/105-pomodoro/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    clock: document.getElementById('clock').textContent,
    phase: document.getElementById('phase').textContent,
    main: document.getElementById('main').textContent,
    mainDisabled: document.getElementById('main').disabled,
    skipDisabled: document.getElementById('skip').disabled,
    norestHidden: document.getElementById('norest').hidden,
    round: document.getElementById('round').textContent,
    fc: document.getElementById('focusCount').textContent,
    bc: document.getElementById('breakCount').textContent,
    offset: document.getElementById('arc').style.strokeDashoffset
  })`);
  chk(init.clock === '25:00' && init.phase === '待机' && init.round === '1' && init.fc === '0' && init.bc === '0', '初始：25:00、待机、第 1 轮、0 专注 0 休息', JSON.stringify(init));
  chk(init.main === '开始专注' && !init.mainDisabled && init.skipDisabled && init.norestHidden, '初始：只有「开始专注」可用，快进禁用，无「不需要休息」', JSON.stringify({ main: init.main, skipDisabled: init.skipDisabled }));
  chk(init.offset === '0', '计时环初始为满', init.offset);
  await p.shot('105-start');

  // 压缩计时器：开始专注 → 让它自然跑完（不给快进）→ 完成提示「该休息 5 分钟了」
  const step1 = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    document.getElementById('main').click();
    const justStarted = {
      phase: document.getElementById('phase').textContent,
      main: document.getElementById('main').textContent,
      mainDisabled: document.getElementById('main').disabled,
      skipDisabled: document.getElementById('skip').disabled
    };
    await wait(60);
    const midClock = document.getElementById('clock').textContent;
    const midOffset = parseFloat(document.getElementById('arc').style.strokeDashoffset);
    for (let k = 0; k < 220 && document.getElementById('main').textContent !== '开始休息'; k++) await wait(20);
    return {
      justStarted, midClock, midOffset,
      clock: document.getElementById('clock').textContent,
      phase: document.getElementById('phase').textContent,
      main: document.getElementById('main').textContent,
      mainDisabled: document.getElementById('main').disabled,
      skipDisabled: document.getElementById('skip').disabled,
      msg: document.getElementById('msg').textContent,
      fc: document.getElementById('focusCount').textContent,
      off: document.getElementById('arc').style.strokeDashoffset
    };
  })()`);
  chk(step1.justStarted.phase === '专注中' && step1.justStarted.mainDisabled && !step1.justStarted.skipDisabled, '开始专注：主按钮锁住、快进可用', JSON.stringify(step1.justStarted));
  chk(step1.midClock !== '25:00' && step1.midOffset > 0, '专注中计时器与进度环在走', step1.midClock + ' / offset=' + step1.midOffset);
  chk(step1.clock === '00:00' && step1.phase === '专注完成' && step1.fc === '1', '第 1 次专注自然跑完：00:00、专注 1 次', JSON.stringify({ clock: step1.clock, phase: step1.phase, fc: step1.fc }));
  chk(step1.main === '开始休息' && !step1.mainDisabled && step1.msg.includes('该休息 5 分钟了'), '完成提示「该休息 5 分钟了」，主按钮变成「开始休息」', step1.msg);
  await p.shot('105-focus1done');

  // 开始休息 → 用「快进」推进：休息 1 → 专注 2 → 休息 2 → 专注 3 → 它说「你不需要休息了」
  const loop = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    const wait = (ms) => new Promise(r => st(r, ms));
    const log = [];
    document.getElementById('main').click();
    log.push('start:' + document.getElementById('phase').textContent);
    let skips = 0, starts = 0, restedShown = 0;
    const msgs = [];
    for (let g = 0; g < 500 && document.getElementById('norest').hidden; g++) {
      if (document.getElementById('overlay').classList.contains('on')) break;
      const skip = document.getElementById('skip'), main = document.getElementById('main');
      const msg = document.getElementById('msg').textContent;
      if (msgs[msgs.length - 1] !== msg) msgs.push(msg);
      if (!skip.disabled) { skips++; skip.click(); }
      else if (!main.disabled) { starts++; log.push(main.textContent); main.click(); }
      if (document.getElementById('breakCount').textContent !== '0') restedShown++;
      await wait(25);
    }
    await wait(30);
    return {
      log, skips, starts, msgs,
      fc: document.getElementById('focusCount').textContent,
      bc: document.getElementById('breakCount').textContent,
      round: document.getElementById('round').textContent,
      norestHidden: document.getElementById('norest').hidden,
      norestText: document.getElementById('norest').textContent,
      phase: document.getElementById('phase').textContent,
      clock: document.getElementById('clock').textContent,
      msg: document.getElementById('msg').textContent,
      mainDisabled: document.getElementById('main').disabled,
      skipDisabled: document.getElementById('skip').disabled,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(loop.fc === '3' && loop.bc === '2' && loop.round === '3', '循环 3 次专注、2 次休息后停在第 3 轮', JSON.stringify({ fc: loop.fc, bc: loop.bc, round: loop.round }));
  chk(loop.skips === 4 && loop.starts === 3, '快进推进 4 个阶段（休1/专2/休2/专3），主按钮启动 3 次（休1/休2/专3）', JSON.stringify({ skips: loop.skips, starts: loop.starts, log: loop.log }));
  chk(loop.msgs.some((m) => m.includes('该休息 5 分钟了')) && loop.msgs.some((m) => m.includes('休息结束')), '过程中反复出现「该休息 5 分钟了」「休息结束」', loop.msgs.join(' | '));
  chk(!loop.norestHidden && loop.norestText === '你不需要休息了。' && loop.msg.includes('你不需要休息了'), '第 3 次专注后不喊休息，改口「你不需要休息了。」', JSON.stringify({ text: loop.norestText, msg: loop.msg }));
  chk(loop.mainDisabled && loop.skipDisabled && !loop.over, '此时没有别的按钮可按，也没有提前结局', JSON.stringify({ mainDisabled: loop.mainDisabled, skipDisabled: loop.skipDisabled }));
  await p.shot('105-norest');

  await p.evaluate(`document.getElementById('norest').click()`);
  await sleep(220);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('屏幕'), '点「你不需要休息了。」→ 结局「你只是那块屏幕。」', end.title);
  chk(end.body.includes('专注和休息都是它定的') && end.body.includes('你只是那块屏幕'), '结局写明「专注和休息都是它定的。你只是那块屏幕。」', 'ok');
  chk(end.frag.includes('FRAG-105') && String(end.stored).includes('FRAG-105'), '结局写入 FRAG-105', end.frag + ' | ' + end.stored);
  await p.shot('105-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 105');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
