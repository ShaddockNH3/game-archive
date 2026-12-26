// 036 加载到 99%：进度条闪一下又回落、文案轮换 → 加速 15 次后认了「别等了，是我卡了」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/036-load-99/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    pct: document.getElementById('pct').textContent,
    fill: document.getElementById('fill').style.width,
    hits: document.getElementById('hits').textContent,
    boosts: document.getElementById('boosts').textContent,
    boostDisabled: document.getElementById('boost').disabled,
    waitDisabled: document.getElementById('wait').disabled,
    over: document.getElementById('overlay').classList.contains('on'),
    say: document.getElementById('say').textContent
  })`);
  chk(init.pct === '99%' && init.fill === '99%' && init.hits === '0' && init.boosts === '0', '初始：进度 99%、0 次点击', JSON.stringify(init));
  chk(!init.boostDisabled && !init.waitDisabled && !init.over, '两个按钮都可点，未结局', JSON.stringify({ boostDisabled: init.boostDisabled, waitDisabled: init.waitDisabled }));
  await p.shot('036-start');

  // 点一次「继续等」：进度先掉下去，再悄悄回到 99%，文案换一条
  const wait1 = await p.evaluate(`(async () => {
    const hit = () => ({
      pct: document.getElementById('pct').textContent,
      fill: document.getElementById('fill').style.width,
      say: document.getElementById('say').textContent,
      hits: document.getElementById('hits').textContent
    });
    document.getElementById('wait').click();
    const now = hit();
    await new Promise((r) => setTimeout(r, 520));
    return { now, later: hit(), initSay: ${JSON.stringify(init.say)} };
  })()`);
  chk(wait1.now.pct !== '99%' && wait1.now.say !== wait1.initSay && wait1.now.hits === '1', '点「继续等」：进度条闪一下、文案立刻换新的', JSON.stringify(wait1.now));
  chk(wait1.later.pct === '99%' && wait1.later.fill === '99%', '闪完之后进度回落到 99%', JSON.stringify(wait1.later));
  await p.shot('036-wait');

  // 压缩定时器，循环点「加速」直到结局
  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise((r) => st(r, ms));
    const says = [], pcts = [], after = [];
    let clicks = 0;
    for (let i = 0; i < 80; i++) {
      if (document.getElementById('overlay').classList.contains('on')) break;
      const b = document.getElementById('boost');
      if (b.disabled) { await wait(20); continue; }
      b.click(); clicks++;
      pcts.push(document.getElementById('pct').textContent);
      await wait(30);
      says.push(document.getElementById('say').textContent);
      after.push(document.getElementById('pct').textContent);
      if (clicks === 3) window.__mid = { hits: document.getElementById('hits').textContent, boosts: document.getElementById('boosts').textContent, say: document.getElementById('say').textContent };
    }
    return {
      clicks, says, pcts, after, mid: window.__mid,
      hits: document.getElementById('hits').textContent,
      boosts: document.getElementById('boosts').textContent,
      pctText: document.getElementById('pct').textContent,
      say: document.getElementById('say').textContent,
      boostDisabled: document.getElementById('boost').disabled,
      waitDisabled: document.getElementById('wait').disabled,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(res.mid.hits === '4' && res.mid.boosts === '3', '中途 HUD 实时计数（继续等 1 + 加速 3 = 4）', JSON.stringify(res.mid));
  chk(new Set(res.says.slice(0, 14)).size >= 12, '每次加速的嘲讽文案都不一样', String(new Set(res.says.slice(0, 14)).size));
  chk(res.pcts.every((t) => t !== '99%') && res.after.slice(0, 14).every((t) => t === '99%'), '每次加速进度先闪到 99.x% 再落回 99%', JSON.stringify({ flash: res.pcts.slice(0, 4), after: res.after.slice(0, 4) }));
  chk(res.clicks === 15 && res.boosts === '15' && res.hits === '16', '加速满 15 次触发结局', JSON.stringify({ clicks: res.clicks, boosts: res.boosts, hits: res.hits, e2eClicks: res.clicks + 1 }));
  chk(res.pctText.includes('是我卡了') && res.boostDisabled && res.waitDisabled, '进度条认了：「别等了，是我卡了。」按钮全部禁用', JSON.stringify({ pctText: res.pctText, boostDisabled: res.boostDisabled }));
  chk(res.over, '出现结局遮罩', JSON.stringify({ over: res.over }));
  chk(res.title.includes('别等了') && res.title.includes('卡了'), '结局标题：别等了，是我卡了。', res.title);
  chk(String(res.stored).includes('FRAG-36'), '结局写入 FRAG-36', String(res.stored));
  await p.shot('036-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 036');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
