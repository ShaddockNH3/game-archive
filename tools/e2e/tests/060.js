// 060 切水果：别切手机：连切 9 个水果（压缩计时器）→ 第 10 个是手机 #phone → 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/060-fruit-slash/index.html', 1100, 920);
  await sleep(250);
  const init = await p.evaluate(`({
    cnt: document.getElementById('cnt').textContent,
    score: document.getElementById('score').textContent,
    dots: document.querySelectorAll('#track i.on').length,
    fruits: document.querySelectorAll('.fruit').length,
    phone: !!document.getElementById('phone'),
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(init.cnt === '0/9' && init.score === '0' && init.dots === 0 && init.phone === false && init.over === false, '初始：0/9、0 分、无手机、无结局', JSON.stringify(init));
  await p.shot('060-start');

  // 等第一颗水果出现，确认它是 .fruit 且可点
  const first = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    let f = null;
    for (let i = 0; i < 120 && !f; i++) { f = document.querySelector('.fruit'); if (!f) await wait(20); }
    return f ? { text: f.textContent, idx: f.dataset.idx, left: f.style.left } : null;
  })()`);
  chk(first && first.idx === '1' && first.text.length > 0, '第一颗水果出现在台面上', JSON.stringify(first));
  await p.shot('060-fruit1');

  // 压缩计时器，连切 9 个水果
  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    let clicks = 0, seenBomb = false, scores = [];
    for (let i = 0; i < 400 && clicks < 9; i++) {
      if (document.querySelector('.bomb')) seenBomb = true;
      const f = document.querySelector('.fruit:not(.sliced)');
      if (f) {
        f.click();
        clicks++;
        scores.push(Number(document.getElementById('score').textContent));
      }
      await wait(14);
    }
    let phone = null;
    for (let i = 0; i < 200 && !phone; i++) { phone = document.getElementById('phone'); if (!phone) await wait(12); }
    await wait(40);
    return {
      clicks, seenBomb, scores,
      cnt: document.getElementById('cnt').textContent,
      score: document.getElementById('score').textContent,
      dots: document.querySelectorAll('#track i.on').length,
      fruitsLeft: document.querySelectorAll('.fruit').length,
      phone: phone ? { text: phone.textContent, isFruit: phone.classList.contains('fruit'), top: phone.style.top } : null,
      msg: document.getElementById('msg').textContent,
      overlayYet: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(res.clicks === 9 && res.cnt === '9/9' && res.dots === 9, '连切 9 个水果：进度 9/9、9 格进度条点亮', JSON.stringify({ clicks: res.clicks, cnt: res.cnt, dots: res.dots }));
  chk(res.score === '90' && res.scores.join(',') === '10,20,30,40,50,60,70,80,90', '每个水果 +10 分，累计 90', res.scores.join(','));
  chk(res.seenBomb === true, '中途出现过炸弹（干扰项）', String(res.seenBomb));
  chk(res.fruitsLeft === 0, '台面上不再有水果', String(res.fruitsLeft));
  chk(res.phone && res.phone.text.indexOf('📱') === 0 && res.phone.isFruit === false, '第 10 个出现：#phone 是 📱，不属于水果', JSON.stringify(res.phone));
  chk(res.msg.includes('屏幕') && res.overlayYet === false, '结局前提示「它有一块屏幕」且尚未结束', res.msg);
  await p.shot('060-phone');

  // 点手机 → 结局
  await p.evaluate(`document.getElementById('phone').click()`);
  await sleep(220);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    ovFruit: document.getElementById('ovFruit').textContent,
    ovScore: document.getElementById('ovScore').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over, '点手机 → 结局 overlay 弹出', JSON.stringify(end));
  chk(end.title.includes('切到了自己的手机'), '结局标题「你切到了自己的手机。」', end.title);
  chk(end.ovFruit === '9 个' && end.ovScore === '90', '结局账单：9 个水果 / 90 分', end.ovFruit + ' / ' + end.ovScore);
  chk(String(end.stored).includes('FRAG-60') && end.frag.includes('FRAG-60'), '结局写入 FRAG-60', String(end.stored));
  await p.shot('060-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 060');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
