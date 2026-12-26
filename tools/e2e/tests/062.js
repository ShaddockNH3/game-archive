// 062 翻牌记忆：先故意记错一次（两张翻开再翻回去），再按牌面把 6 对全部配对 → 12 张牌一起翻成同一张脸 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/062-memory-face/index.html', 1100, 920);
  await sleep(250);
  const init = await p.evaluate(`(function () {
    var cards = [].slice.call(document.querySelectorAll('.card'));
    var faces = cards.map(function (c) { return c.dataset.face; });
    var count = {};
    faces.forEach(function (f) { count[f] = (count[f] || 0) + 1; });
    return {
      n: cards.length,
      distinct: Object.keys(count).length,
      eachTwo: Object.keys(count).every(function (k) { return count[k] === 2; }),
      open: document.querySelectorAll('.card.open').length,
      matched: document.querySelectorAll('.card.matched').length,
      pairs: document.getElementById('pairs').textContent,
      flips: document.getElementById('flips').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.n === 12 && init.distinct === 6 && init.eachTwo, '12 张牌、6 种脸、每种 2 张', JSON.stringify(init));
  chk(init.open === 0 && init.matched === 0 && init.pairs === '0/6' && init.over === false, '初始：全部背面朝上、0/6、无结局', JSON.stringify(init));
  await p.shot('062-start');

  // 故意翻两张不一样的：应亮出牌面，再一起翻回去
  const miss = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const cards = [].slice.call(document.querySelectorAll('.card'));
    const a = cards[0];
    const b = cards.filter(c => c.dataset.face !== a.dataset.face)[0];
    a.click();
    await wait(60);
    const firstOpen = a.classList.contains('open');
    const mug = a.querySelector('.mug').textContent;
    b.click();
    await wait(60);
    const mid = { aOpen: a.classList.contains('open'), bOpen: b.classList.contains('open'), pairs: document.getElementById('pairs').textContent };
    for (let i = 0; i < 80 && (a.classList.contains('open') || b.classList.contains('open')); i++) await wait(40);
    return {
      firstOpen, mug, face: a.dataset.face, mid,
      aClosed: !a.classList.contains('open') && !a.classList.contains('matched'),
      bClosed: !b.classList.contains('open') && !b.classList.contains('matched'),
      flips: document.getElementById('flips').textContent,
      misses: document.getElementById('misses').textContent,
      pairs: document.getElementById('pairs').textContent,
      msg: document.getElementById('msg').textContent
    };
  })()`);
  chk(miss.firstOpen && miss.mug === miss.face, '点牌翻开，露出牌面（' + miss.face + '）', JSON.stringify({ mug: miss.mug, face: miss.face }));
  chk(miss.mid.aOpen && miss.mid.bOpen && miss.mid.pairs === '0/6', '翻开第二张不同的牌：两张都朝上、未配对', JSON.stringify(miss.mid));
  chk(miss.aClosed && miss.bClosed && miss.misses === '1' && miss.pairs === '0/6' && miss.flips === '2', '记错后两张自动翻回背面，记错 +1', JSON.stringify({ misses: miss.misses, flips: miss.flips, msg: miss.msg }));
  await p.shot('062-miss');

  // 压缩计时器，按牌面逐对配对
  const play = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const cards = [].slice.call(document.querySelectorAll('.card'));
    const groups = {};
    cards.forEach(function (c, i) { (groups[c.dataset.face] = groups[c.dataset.face] || []).push(i); });
    const order = Object.keys(groups);
    const progress = [];
    for (const f of order) {
      const g = groups[f];
      cards[g[0]].click();
      await wait(25);
      cards[g[1]].click();
      for (let k = 0; k < 120; k++) {
        if (cards[g[0]].classList.contains('matched') && cards[g[1]].classList.contains('matched')) break;
        await wait(15);
      }
      progress.push(document.getElementById('pairs').textContent);
    }
    // 恢复真实计时器，让最后的「变脸」动画真实播放（方便截图）
    window.setTimeout = st;
    return {
      groups: order.length,
      progress,
      pairs: document.getElementById('pairs').textContent,
      flips: document.getElementById('flips').textContent,
      matched: document.querySelectorAll('.card.matched').length,
      msg: document.getElementById('msg').textContent,
      overYet: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(play.groups === 6 && play.progress.join(',') === '1/6,2/6,3/6,4/6,5/6,6/6', '按牌面逐对翻开：配对进度 1/6 → 6/6', play.progress.join(','));
  chk(play.matched === 12 && play.pairs === '6/6' && play.flips === '14' && play.overYet === false, '6 对全部配对完成（12 张 matched，共翻 14 次），结局尚未弹出', JSON.stringify({ matched: play.matched, flips: play.flips, overYet: play.overYet }));
  chk(play.msg.includes('自己在动'), '第 6 对配好后，牌开始「自己动」', play.msg);
  await p.shot('062-paired');

  // 等 12 张牌全部翻成同一张脸
  let twist = null;
  for (let i = 0; i < 120; i++) {
    twist = await p.evaluate(`(function () {
      var cards = [].slice.call(document.querySelectorAll('.card'));
      var mugs = cards.map(function (c) { return c.querySelector('.mug').textContent; });
      var uniq = mugs.filter(function (m, i) { return mugs.indexOf(m) === i; });
      return {
        same: document.querySelectorAll('.card.same').length,
        open: document.querySelectorAll('.card.open').length,
        uniq: uniq,
        caption: document.getElementById('caption').classList.contains('on') ? document.getElementById('caption').textContent : '',
        over: document.getElementById('overlay').classList.contains('on')
      };
    })()`);
    if (twist.same === 12 && twist.open === 12 && twist.caption) break;
    await sleep(100);
  }
  chk(twist.same === 12 && twist.open === 12 && twist.uniq.length === 1, '12 张牌全部翻过来，只剩 1 种脸', JSON.stringify({ same: twist.same, open: twist.open, uniq: twist.uniq }));
  chk(twist.caption === '6 对 · 1 张脸' && twist.over === false, '牌面下方出现「6 对 · 1 张脸」，此时尚未弹出结局', twist.caption);
  await p.shot('062-twist');

  // 等结局
  let over = false;
  for (let i = 0; i < 100 && !over; i++) {
    over = await p.evaluate(`document.getElementById('overlay').classList.contains('on')`);
    if (!over) await sleep(100);
  }
  chk(over === true, '同一张脸停留片刻后，自动弹出结局 overlay', String(over));
  const end = await p.evaluate(`({
    title: document.querySelector('#overlay h2').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    ovPairs: document.getElementById('ovPairs').textContent,
    ovFlips: document.getElementById('ovFlips').textContent,
    ovMiss: document.getElementById('ovMiss').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.title.includes('同一张脸'), '结局标题「其实一直是同一张脸。」', end.title);
  chk(end.ovPairs === '6 对' && end.ovFlips === '14 次' && end.ovMiss === '1 次', '结局账单：6 对 / 14 次 / 记错 1 次', [end.ovPairs, end.ovFlips, end.ovMiss].join(' / '));
  chk(String(end.stored).includes('FRAG-62') && end.frag.includes('FRAG-62'), '结局写入 FRAG-62', String(end.stored));
  await p.shot('062-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 062');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
