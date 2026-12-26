// 109 制作人员名单 · 最后一行是你：字幕自动滚动 → 快进到「特别鸣谢」出现可点的「玩家 108 号 · 你」→ 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/109-ending-credits/index.html', 1100, 920);
  await sleep(250);
  const init = await p.evaluate(`({
    blocks: document.querySelectorAll('.blk').length,
    stepText: document.getElementById('stepText').textContent,
    state: document.getElementById('state').textContent,
    meDisabled: document.getElementById('me').disabled,
    meText: document.getElementById('me').textContent,
    meShown: document.getElementById('me').classList.contains('show'),
    skipDisabled: document.getElementById('skip').disabled,
    skipText: document.getElementById('skip').textContent,
    autoText: document.getElementById('auto').textContent,
    y: parseFloat((document.getElementById('reel').style.transform.match(/-?[0-9.]+/) || ['0'])[0]) || 0
  })`);
  chk(init.blocks === 6 && init.stepText === '第 1 段 / 共 6 段', '初始：6 段字幕，停在第 1 段', JSON.stringify({ blocks: init.blocks, stepText: init.stepText }));
  chk(init.meDisabled && !init.meShown && init.skipText === '快进' && !init.skipDisabled, '初始：「玩家 108 号 · 你」不可点，快进可用', JSON.stringify({ meDisabled: init.meDisabled, skip: init.skipText }));
  await p.shot('109-start');

  // 压缩计时器：自动滚动会自己往前走
  const autoMove = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const reel = document.getElementById('reel');
    const readY = () => -parseFloat((reel.style.transform.match(/translateY\\((-?[0-9.]+)px\\)/) || [0, 0])[1]);
    const y0 = readY();
    await wait(90);
    const y1 = readY();
    // 暂停 → 不再前进
    document.getElementById('auto').click();
    const pausedText = document.getElementById('auto').textContent;
    const yP = readY();
    await wait(90);
    const yP2 = readY();
    // 继续滚动
    document.getElementById('auto').click();
    const resumedText = document.getElementById('auto').textContent;
    return { y0, y1, yP, yP2, pausedText, resumedText, meDisabled: document.getElementById('me').disabled };
  })()`);
  chk(autoMove.y1 > autoMove.y0, '字幕自动向上滚动', JSON.stringify({ y0: autoMove.y0, y1: autoMove.y1 }));
  chk(autoMove.pausedText === '继续滚动' && Math.abs(autoMove.yP2 - autoMove.yP) < 0.01, '点「暂停滚动」后字幕停住', JSON.stringify({ paused: autoMove.pausedText, yP: autoMove.yP, yP2: autoMove.yP2 }));
  chk(autoMove.resumedText === '暂停滚动' && autoMove.meDisabled === true, '点「继续滚动」恢复，鸣谢行此时仍不可点', JSON.stringify({ resumed: autoMove.resumedText }));

  // 用「快进」一段一段跳到片尾
  const jump = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    const wait = (ms) => new Promise(r => st(r, ms));
    const steps = [];
    for (let i = 0; i < 10 && document.getElementById('me').disabled; i++) {
      if (document.getElementById('skip').disabled) break;
      document.getElementById('skip').click();
      steps.push(document.getElementById('stepText').textContent);
      await wait(8);
    }
    await wait(20);
    const me = document.getElementById('me');
    return {
      steps,
      stepText: document.getElementById('stepText').textContent,
      meDisabled: me.disabled,
      meShown: me.classList.contains('show'),
      meText: me.textContent,
      skipDisabled: document.getElementById('skip').disabled,
      skipText: document.getElementById('skip').textContent,
      autoDisabled: document.getElementById('auto').disabled,
      state: document.getElementById('state').textContent,
      say: document.getElementById('say').textContent,
      overlayOn: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(jump.stepText === '第 6 段 / 共 6 段' && jump.steps.length <= 6, '快进逐段推进到第 6 段「特别鸣谢」', JSON.stringify(jump.steps));
  chk(!jump.meDisabled && jump.meShown && jump.meText === '玩家 108 号 · 你', '片尾出现可点的「玩家 108 号 · 你」', JSON.stringify({ disabled: jump.meDisabled, text: jump.meText }));
  chk(jump.skipDisabled && jump.skipText === '已到片尾' && jump.autoDisabled, '到片尾后快进/自动滚动都停住', JSON.stringify({ skip: jump.skipText, state: jump.state }));
  chk(jump.say.includes('特别鸣谢') && jump.say.includes('点它') && !jump.overlayOn, '提示玩家点「玩家 108 号 · 你」，且未自动结局', jump.say);
  await sleep(700);
  await p.shot('109-me');

  await p.evaluate(`document.getElementById('me').click()`);
  await sleep(220);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('一百零八份档案，齐了'), '点「玩家 108 号 · 你」→ 结局「一百零八份档案，齐了。」', end.title);
  chk(end.body.includes('108 好汉') && end.body.includes('玩家 108 号'), '结局点出 108 好汉与玩家 108 号', 'ok');
  chk(end.frag.includes('FRAG-109') && String(end.stored).includes('FRAG-109'), '结局写入 FRAG-109', end.frag + ' | ' + end.stored);
  await p.shot('109-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 109');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
