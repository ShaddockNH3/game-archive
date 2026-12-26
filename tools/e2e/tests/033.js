// 033 挤痘痘：14 颗痘（大痘要留到最后）→ 循环点掉 13 颗小痘 → 大痘挤出「广告还剩 5 秒」纸条 → 点纸条 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/033-squeeze-acne/index.html', 1100, 920);
  await sleep(350);

  const init = await p.evaluate(`({
    pimples: document.querySelectorAll('.pimple').length,
    big: document.querySelectorAll('.pimple.big').length,
    bigId: document.querySelectorAll('.pimple')[13] ? document.querySelectorAll('.pimple')[13].id : '',
    gone: document.querySelectorAll('.pimple.gone').length,
    count: document.getElementById('count').textContent,
    total: document.getElementById('total').textContent,
    pct: document.getElementById('pct').textContent,
    prog: document.getElementById('prog').style.width,
    slipHidden: document.getElementById('adSlip').hidden,
    phase: document.body.dataset.phase || 'play',
    face: !!document.querySelector('.facesvg')
  })`);
  chk(init.pimples === 14 && init.big === 1 && init.bigId === 'bigPimple' && init.gone === 0 && init.face, '初始：脸上 14 颗痘（1 颗大痘排最后），0 颗被挤', JSON.stringify(init));
  chk(init.count === '0' && init.total === '14' && init.pct === '0%' && init.slipHidden, '初始 0/14、进度 0%、纸条未出现', JSON.stringify({ count: init.count, pct: init.pct, slipHidden: init.slipHidden }));
  await p.shot('033-start');

  // 先点大痘：被拦住
  await p.evaluate(`document.getElementById('bigPimple').click()`);
  await sleep(80);
  const blocked = await p.evaluate(`({ gone: document.getElementById('bigPimple').classList.contains('gone'), count: document.getElementById('count').textContent, msg: document.getElementById('msg').textContent })`);
  chk(!blocked.gone && blocked.count === '0' && blocked.msg.indexOf('先把旁边') >= 0, '大痘留到最后：还没挤完小痘时按不动，并给出提示', JSON.stringify(blocked));

  // 循环点 .pimple:not(.gone)，直到全部挤完
  const seq = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const counts = [];
    for (let k = 0; k < 40; k++) {
      const el = document.querySelector('.pimple:not(.gone)');
      if (!el) break;
      el.click();
      counts.push(document.getElementById('count').textContent);
      await wait(25);
    }
    return {
      counts,
      gone: document.querySelectorAll('.pimple.gone').length,
      remaining: document.querySelectorAll('.pimple:not(.gone)').length,
      count: document.getElementById('count').textContent,
      pct: document.getElementById('pct').textContent,
      prog: document.getElementById('prog').style.width,
      status: document.getElementById('status').textContent,
      slipHidden: document.getElementById('adSlip').hidden,
      slipText: document.getElementById('adSlip').textContent,
      adNum: document.getElementById('adNum').textContent,
      msg: document.getElementById('msg').textContent
    };
  })()`);
  chk(seq.gone === 14 && seq.remaining === 0 && seq.count === '14', '点满 14 颗：全部消失，计数 14/14', JSON.stringify({ gone: seq.gone, counts: seq.counts.join(',') }));
  chk(seq.counts.length === 14 && seq.counts[0] === '1' && seq.counts[12] === '13' && seq.counts[13] === '14', '每点一颗计数 +1（第 13 颗后还剩大痘，第 14 颗是大痘）', seq.counts.join(','));
  chk(seq.pct === '100%' && seq.prog === '100%' && seq.status === '100%', '进度 100%，状态显示 100%', JSON.stringify({ pct: seq.pct, prog: seq.prog }));
  chk(!seq.slipHidden && seq.slipText.indexOf('广告还剩') >= 0 && seq.slipText.indexOf('5') >= 0 && seq.adNum === '5', '大痘挤出纸条：「广告还剩 5 秒」', seq.slipText.replace(/\s+/g, ' '));
  chk(seq.msg.indexOf('纸条') >= 0 && seq.msg.indexOf('广告') >= 0, '提示写着最后的大痘吐出一张纸条', seq.msg);
  await p.shot('033-slip');

  // 倒计时自己走：5 → 4
  await sleep(1150);
  const tick = await p.evaluate(`document.getElementById('adNum').textContent`);
  chk(tick !== '5' && /^[1-5]$/.test(tick), '纸条上的倒计时自己走：5 → ' + tick, tick);

  // 点纸条 → 结局
  chk(await p.evaluate(`document.getElementById('overlay').classList.contains('on')`) === false, '点纸条前结局未打开', '');
  await p.evaluate(`document.getElementById('adSlip').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    card: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.indexOf('广告还剩 5 秒') >= 0, '点纸条 → 结局「广告还剩 5 秒。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(String(end.stored).indexOf('FRAG-33') >= 0 && end.card.indexOf('FRAG-33') >= 0, '结局写入并显示 FRAG-33', String(end.stored));
  await p.shot('033-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 033');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
