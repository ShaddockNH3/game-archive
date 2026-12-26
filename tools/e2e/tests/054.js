// 054 打砖块 · 最后一块砖：点「自动托管」→ 真实 rAF 清完 24 块砖 → 露出「没有下一关了」→ 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/054-breakout-last/index.html', 1100, 920);
  await sleep(250);
  const init = await p.evaluate(`({
    left: document.getElementById('left').textContent,
    spd: document.getElementById('spd').textContent,
    autoState: document.getElementById('autoState').textContent,
    autoOn: document.getElementById('auto').classList.contains('on'),
    lastOn: document.getElementById('lastWord').classList.contains('on'),
    over: document.getElementById('overlay').classList.contains('on'),
    cw: document.getElementById('cv').width, ch: document.getElementById('cv').height,
    phase: document.getElementById('cv').dataset.phase
  })`);
  chk(init.left === '24' && init.spd === '1160', '开局 24 块砖、球速 1160', JSON.stringify({ left: init.left, spd: init.spd }));
  chk(init.autoState === '关' && !init.autoOn && !init.lastOn && !init.over, '初始未托管、无结局', JSON.stringify(init));
  chk(init.cw === 360 && init.ch === 420 && init.phase === 'play', 'canvas 360×420 且处于游戏中', JSON.stringify({ cw: init.cw, ch: init.ch, phase: init.phase }));
  await p.shot('054-start');

  // 点自动托管
  await p.evaluate(`document.getElementById('auto').click()`);
  await sleep(120);
  const a1 = await p.evaluate(`({
    autoState: document.getElementById('autoState').textContent,
    autoOn: document.getElementById('auto').classList.contains('on'),
    say: document.getElementById('say').textContent,
    px: document.getElementById('cv').dataset.px,
    bx: document.getElementById('cv').dataset.bx,
    left: document.getElementById('left').textContent
  })`);
  chk(a1.autoState === '开' && a1.autoOn, '点「自动托管」→ 托管开启', JSON.stringify({ autoState: a1.autoState, autoOn: a1.autoOn, say: a1.say.slice(0, 24) }));

  // 真实 rAF 跑：拍子自己动、砖块减少
  await sleep(900);
  const mid = await p.evaluate(`({
    px: document.getElementById('cv').dataset.px,
    bx: document.getElementById('cv').dataset.bx,
    left: document.getElementById('left').textContent,
    spd: document.getElementById('spd').textContent,
    phase: document.getElementById('cv').dataset.phase,
    lastOn: document.getElementById('lastWord').classList.contains('on')
  })`);
  const moved = Math.abs(parseFloat(mid.px) - parseFloat(a1.px)) > 3 || Math.abs(parseFloat(mid.px) - parseFloat(a1.bx)) < 80;
  chk(Number(mid.left) < 24 && Number(mid.left) > 0, '托管约 1 秒后已打掉若干砖块', JSON.stringify({ left: mid.left, px: mid.px, bx: mid.bx }));
  chk(moved && mid.phase === 'play' && !mid.lastOn, '球还在飞、拍子跟着球动、字块尚未出现', JSON.stringify({ px: mid.px, bx: mid.bx, phase: mid.phase, p0: a1.px }));
  await p.shot('054-mid');

  // 等清屏（真实时间，最多 30 秒）
  let state = null, waited = 900;
  for (let i = 0; i < 150; i++) {
    await sleep(200);
    waited += 200;
    state = await p.evaluate(`({
      left: document.getElementById('left').textContent,
      lastOn: document.getElementById('lastWord').classList.contains('on'),
      lastText: document.getElementById('lastWord').textContent,
      phase: document.getElementById('cv').dataset.phase,
      autoState: document.getElementById('autoState').textContent,
      say: document.getElementById('say').textContent,
      miss: document.getElementById('miss').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    })`);
    if (state.left === '0' && state.lastOn) break;
    if (state.left === '0' && i > 20) break;
  }
  console.log('  清屏用时约 ' + (waited / 1000).toFixed(1) + 's, 漏球 ' + (state && state.miss));
  chk(state && state.left === '0' && state.phase === 'end', '24 块砖全部清空，游戏停住', JSON.stringify({ left: state && state.left, phase: state && state.phase, waited }));
  chk(state && state.lastOn && state.lastText.includes('没有下一关了'), '清屏后露出「没有下一关了」', JSON.stringify({ lastOn: state && state.lastOn, lastText: state && state.lastText.replace(/\s+/g, ' ') }));
  chk(state && state.say.includes('没有下一关了') && !state.over, '提示文案出现，但还没点字块（未结局）', state && state.say.replace(/\s+/g, ' ').slice(0, 40));
  chk(waited < 30000, '全程在 30 秒内完成', (waited / 1000).toFixed(1) + 's');
  await p.shot('054-clear');

  await p.evaluate(`document.getElementById('lastWord').click()`);
  await sleep(260);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title === '没有下一关了。', '点字块 → 结局「没有下一关了。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(String(end.stored).includes('FRAG-54'), '结局写入 FRAG-54', String(end.stored));
  await p.shot('054-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 054');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
