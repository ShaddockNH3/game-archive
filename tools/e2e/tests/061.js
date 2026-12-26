// 061 小鸟穿门：rAF 真实物理；先故意不飞看它落地重来（tries=1），再用定时点飞 bot 穿过 3 根管 → 第 4 根门收窄 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/061-flappy-door/index.html', 1100, 920);
  await sleep(250);
  const init = await p.evaluate(`({
    passed: document.getElementById('passed').textContent,
    tries: document.getElementById('tries').textContent,
    pipes: document.querySelectorAll('.pipe').length,
    doors: document.querySelectorAll('.pipe.door').length,
    sign: (document.querySelector('.door .sign') || {}).textContent || '',
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(init.passed === '0/3' && init.tries === '0' && init.over === false, '初始：0/3、0 次重来、无结局', JSON.stringify(init));
  chk(init.pipes === 4 && init.doors === 1 && init.sign === '你的名字', '场上有 3 根管子 + 1 根写着「你的名字」的门', JSON.stringify({ pipes: init.pipes, doors: init.doors, sign: init.sign }));
  await p.shot('061-start');

  // 故意只飞一下然后不管 → 落地 → 本关重来
  const fall = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const flap = document.getElementById('flap');
    const t0 = performance.now();
    flap.click();
    let tries = 0;
    for (let i = 0; i < 300; i++) {
      tries = Number(document.getElementById('tries').textContent);
      if (tries >= 1) break;
      await wait(25);
    }
    return { tries, ms: Math.round(performance.now() - t0), msg: document.getElementById('msg').textContent };
  })()`);
  chk(fall.tries === 1 && fall.ms < 4000, '不点飞就落地：撞管重来计数 +1', JSON.stringify(fall));
  chk(/落地|撞/.test(fall.msg), '落地后给出「重新来过」的提示', fall.msg);
  await p.shot('061-fall');

  // 等它复位后，机器人接管：每 35ms 看一次高度，低于目标线就点「飞 !」
  const bot = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const bird = document.getElementById('bird');
    const flap = document.getElementById('flap');
    const stage = document.getElementById('stage');
    const H = stage.clientHeight;
    const target = 0.46 * H;
    const t0 = performance.now();
    let clicks = 0, sawSign = false, maxPassed = 0, passedAt = 0;
    let minGap = 999, doorX = 9999;
    while (performance.now() - t0 < 20000) {
      if (document.getElementById('overlay').classList.contains('on')) break;
      const c = parseFloat(bird.style.top) + 18;
      if (c > target) { flap.click(); clicks++; }
      const sign = document.querySelector('.door .sign');
      if (sign && sign.textContent.indexOf('你的名字') >= 0) sawSign = true;
      const door = document.querySelector('.door');
      const g = Number(door.dataset.gap || 0);
      if (g > 0) minGap = Math.min(minGap, g);
      doorX = Number(door.dataset.x || 9999);
      const ps = Number(document.getElementById('passed').textContent.split('/')[0]);
      if (ps > maxPassed) { maxPassed = ps; passedAt = Math.round(performance.now() - t0); }
      await wait(35);
    }
    return {
      ms: Math.round(performance.now() - t0), clicks, sawSign, minGap, doorX,
      maxPassed, passedAt,
      passed: document.getElementById('passed').textContent,
      tries: document.getElementById('tries').textContent,
      over: document.getElementById('overlay').classList.contains('on'),
      doorGap: Number(document.querySelector('.door').dataset.gap),
      msg: document.getElementById('msg').textContent
    };
  })()`);
  chk(bot.maxPassed === 3 && bot.passed === '3/3', '机器人穿过 3 根管子（3/3）', JSON.stringify({ maxPassed: bot.maxPassed, passedAt: bot.passedAt, ms: bot.ms }));
  chk(bot.tries === '1', '除了那次故意落地，机器人飞行期间没有撞管', 'tries=' + bot.tries);
  chk(bot.sawSign, '第 4 根门上一直刻着「你的名字」', String(bot.sawSign));
  chk(bot.ms >= 4000 && bot.ms < 19000, '真实时间飞行在 4–19 秒内到达第 4 根门', bot.ms + 'ms');
  chk(bot.over === true, '第 4 根门收窄到小鸟大小时触发结局', JSON.stringify({ over: bot.over, doorGap: bot.doorGap, minGap: bot.minGap }));

  const end = await p.evaluate(`({
    title: document.querySelector('#overlay h2').textContent,
    ovTries: document.getElementById('ovTries').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.title.includes('你的名字'), '结局标题「第四根门，写着你的名字。」', end.title);
  chk(end.ovTries === '1 次', '结局账单：撞管重来 1 次', end.ovTries);
  chk(String(end.stored).includes('FRAG-61') && end.frag.includes('FRAG-61'), '结局写入 FRAG-61', String(end.stored));
  await p.shot('061-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 061');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
