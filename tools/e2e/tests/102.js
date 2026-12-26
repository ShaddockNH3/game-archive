// 102 打气球 · 第 108 个气球：点破 10 个气球 → 白气球自己升空飞走 → 点「目送它」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/102-balloon-pop/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    balloons: document.querySelectorAll('.balloon').length,
    score: document.getElementById('score').textContent,
    state: document.getElementById('state').textContent,
    whiteHidden: document.getElementById('white').hidden,
    watchHidden: document.getElementById('watch').hidden,
    catchHidden: document.getElementById('catch').hidden,
    firstNum: document.querySelector('.balloon .num').textContent,
    lastNum: document.querySelectorAll('.balloon .num')[9].textContent
  })`);
  chk(init.balloons === 10 && init.score === '0', '初始：墙上有 10 个气球，已击破 0', JSON.stringify(init));
  chk(init.firstNum === '098' && init.lastNum === '107', '气球编号 098–107', init.firstNum + '–' + init.lastNum);
  chk(init.whiteHidden && init.watchHidden && init.catchHidden, '白气球与两个按钮初始都不可见', JSON.stringify(init));
  await p.shot('102-start');

  // 先点破 4 个：计数 +1，气球进入 popped，其余仍可点
  const mid = await p.evaluate(`(() => {
    const bs = document.querySelectorAll('.balloon:not(.popped)');
    for (let i = 0; i < 4; i++) bs[i].click();
    return {
      score: document.getElementById('score').textContent,
      popped: document.querySelectorAll('.balloon.popped').length,
      left: document.querySelectorAll('.balloon:not(.popped)').length,
      say: document.getElementById('say').textContent,
      state: document.getElementById('state').textContent
    };
  })()`);
  chk(mid.score === '4' && mid.popped === 4 && mid.left === 6, '点破 4 个：4 / 10', JSON.stringify(mid));
  chk(mid.say.length > 2 && mid.state === '十个气球', '每次击破有文案反馈，白气球阶段尚未开始', JSON.stringify(mid));
  await p.shot('102-mid');

  // 压缩计时器后点完剩下的 6 个 → 白气球升空 → 飞走后出现「目送它 / 抓住它」
  const white = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    document.querySelectorAll('.balloon:not(.popped)').forEach(b => b.click());
    const afterPop = {
      score: document.getElementById('score').textContent,
      whiteHidden: document.getElementById('white').hidden,
      state: document.getElementById('state').textContent
    };
    for (let k = 0; k < 200 && document.getElementById('watch').hidden; k++) await wait(8);
    return {
      afterPop,
      whiteHiddenNow: getComputedStyle(document.getElementById('white')).display === 'none',
      whiteGone: document.getElementById('white').classList.contains('gone'),
      watchHidden: document.getElementById('watch').hidden,
      catchHidden: document.getElementById('catch').hidden,
      watchText: document.getElementById('watch').textContent,
      catchText: document.getElementById('catch').textContent,
      state: document.getElementById('state').textContent,
      say: document.getElementById('say').textContent
    };
  })()`);
  chk(white.afterPop.score === '10' && white.afterPop.whiteHidden && white.afterPop.state === '等等……', '第 10 个破后进入白气球阶段', JSON.stringify(white.afterPop));
  chk(white.whiteHiddenNow && white.whiteGone && white.state === '它飞走了', '白气球升空后飞走消失', JSON.stringify({ gone: white.whiteGone, state: white.state }));
  chk(!white.watchHidden && !white.catchHidden && white.watchText === '目送它' && white.catchText === '抓住它', '出现「目送它 / 抓住它」两个按钮', JSON.stringify({ watch: white.watchText, catch: white.catchText }));
  chk(white.say.includes('飞走'), '文案提示它自己飞走了', white.say);
  await p.shot('102-white');

  // 「抓住它」只会抓空，不会结束
  await p.evaluate(`document.getElementById('catch').click()`);
  await sleep(80);
  const grab = await p.evaluate(`({ over: document.getElementById('overlay').classList.contains('on'), say: document.getElementById('say').textContent })`);
  chk(!grab.over && grab.say.includes('抓了个空'), '点「抓住它」抓空，不触发结局', grab.say);

  // 「目送它」→ 结局
  await p.evaluate(`document.getElementById('watch').click()`);
  await sleep(200);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over, '点「目送它」弹出结局 overlay', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.title.includes('第 108 个气球'), '结局标题「第 108 个气球。」', end.title);
  chk(end.frag.includes('FRAG-102') && String(end.stored).includes('FRAG-102'), '结局卡与 localStorage 写入 FRAG-102', end.frag + ' | ' + end.stored);
  await p.shot('102-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 102');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
