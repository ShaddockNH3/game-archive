// 030 消灭星星：固定 8×8 棋盘 → BFS 找最大同色块点击（分数 n²，重力下落）→ 达标 280 → 剩余星星睁眼眨一下 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

const SCAN = `(function(){
  var g = [];
  for (var i = 0; i < 64; i++) { var el = document.querySelector('.star[data-i="' + i + '"]'); g.push(el.dataset.c === '' ? -1 : +el.dataset.c); }
  function grp(s){
    var v = g[s]; if (v < 0) return [];
    var seen = {}, st = [s], out = []; seen[s] = true;
    while (st.length) {
      var k = st.pop(); out.push(k);
      var r = Math.floor(k / 8), c = k % 8, nb = [];
      if (r > 0) nb.push(k - 8); if (r < 7) nb.push(k + 8);
      if (c > 0) nb.push(k - 1); if (c < 7) nb.push(k + 1);
      for (var j = 0; j < nb.length; j++) { var n = nb[j]; if (!seen[n] && g[n] === v) { seen[n] = true; st.push(n); } }
    }
    return out;
  }
  var best = { idx: -1, size: 0 }, single = -1;
  for (var i = 0; i < 64; i++) {
    if (g[i] < 0) continue;
    var s = grp(i).length;
    if (s === 1 && single < 0) single = i;
    if (s > best.size) best = { idx: i, size: s };
  }
  return { best: best, single: single, left: g.filter(function(v){ return v >= 0; }).length };
})()`;

async function waitEval(p, expr, timeout) {
  const t0 = Date.now();
  for (;;) {
    const v = await p.evaluate(expr);
    if (v) return v;
    if (Date.now() - t0 > (timeout || 3000)) return v;
    await sleep(40);
  }
}

(async () => {
  const p = await open(BASE + 'games/030-pop-star/index.html', 1100, 920);
  await sleep(350);

  const init = await p.evaluate(`({
    stars: document.querySelectorAll('.star').length,
    live: document.querySelectorAll('.star:not(.gone)').length,
    colored: [].filter.call(document.querySelectorAll('.star'), function(el){ return el.dataset.c !== ''; }).length,
    score: document.getElementById('score').textContent,
    target: document.getElementById('target').textContent,
    left: document.getElementById('left').textContent,
    eyes: document.getElementById('grid').classList.contains('eyes'),
    phase: document.body.dataset.phase
  })`);
  chk(init.stars === 64 && init.live === 64 && init.colored === 64 && init.left === '64', '初始：8×8 共 64 颗星星，剩余 64', JSON.stringify(init));
  chk(init.score === '0' && init.target === '280' && init.phase === 'play' && !init.eyes, '初始 0 分 / 目标 280，尚未进结局', JSON.stringify({ score: init.score, target: init.target, phase: init.phase }));
  await p.shot('030-start');

  // 单独一颗点不掉
  const first = await p.evaluate(SCAN);
  chk(first.single >= 0, '棋盘上存在孤立的单颗星星（用于验证消不掉）', JSON.stringify(first.best));
  await p.evaluate(`document.querySelector('.star[data-i="${first.single}"]').click()`);
  await sleep(120);
  const single = await p.evaluate(`({ score: document.getElementById('score').textContent, msg: document.getElementById('msg').textContent, left: document.getElementById('left').textContent, phase: document.body.dataset.phase })`);
  chk(single.score === '0' && single.left === '64' && single.msg.indexOf('消不掉') >= 0 && single.phase === 'play', '点单颗星星：不消除，提示「消不掉」', JSON.stringify(single));

  // 逐次点最大同色块，直到达标（不压缩计时器，按真实动画节奏走）
  let expect = 0, clicks = 0, sizes = [], last = null, sawEyes = false, eyesInfo = null;
  for (let round = 0; round < 30; round++) {
    const scan = await p.evaluate(SCAN);
    if (scan.best.size < 2) { last = { noMove: true }; break; }
    clicks++;
    sizes.push(scan.best.size);
    expect += scan.best.size * scan.best.size;
    await p.evaluate(`document.querySelector('.star[data-i="${scan.best.idx}"]').click()`);
    await waitEval(p, `document.body.dataset.phase !== 'clear'`, 3000);
    const st = await p.evaluate(`({ phase: document.body.dataset.phase, score: +document.getElementById('score').textContent, left: +document.getElementById('left').textContent, status: document.getElementById('status').textContent, msg: document.getElementById('msg').textContent, eyes: document.getElementById('grid').classList.contains('eyes') })`);
    last = st;
    if (clicks === 1) {
      chk(st.score === expect && st.left === 64 - scan.best.size, '第 1 次消除 ' + scan.best.size + ' 颗 → 分数 ' + st.score + '（n²），星星下落', JSON.stringify({ score: st.score, left: st.left, msg: st.msg }));
      await p.shot('030-mid');
    }
    if (st.eyes) { sawEyes = true; }
    if (st.phase === 'won' || st.phase === 'ended') {
      if (st.eyes) {
        eyesInfo = await p.evaluate(`(function(){
          var rest = document.querySelectorAll('.star:not(.gone)');
          var shown = 0, dotHidden = 0;
          for (var i = 0; i < rest.length; i++) {
            if (getComputedStyle(rest[i].querySelector('.eyes')).display !== 'none') shown++;
            if (getComputedStyle(rest[i].querySelector('.dot')).display === 'none') dotHidden++;
          }
          return { rest: rest.length, shown: shown, dotHidden: dotHidden, msg: document.getElementById('msg').textContent, left: document.getElementById('left').textContent };
        })()`);
      }
      break;
    }
    if (st.phase === 'stuck') break;
  }

  chk(clicks >= 6, '共点了 ' + clicks + ' 次（每次都是当前最大同色块）', sizes.join(','));
  chk(expect >= 280 && last && last.score === expect, '各次得分累加 = 显示的分数 ' + (last && last.score) + '（' + sizes.map((s) => s * s).join('+') + '）', JSON.stringify(sizes));
  chk(sawEyes && last.phase === 'won', '达标后进入睁眼阶段（phase=won）', JSON.stringify({ phase: last.phase, score: last.score }));
  chk(!!eyesInfo && eyesInfo.rest === +last.left && eyesInfo.shown === eyesInfo.rest && eyesInfo.dotHidden === eyesInfo.rest,
    '达标后剩下的 ' + (eyesInfo && eyesInfo.rest) + ' 颗星星：圆点隐藏、眼睛全部出现', JSON.stringify(eyesInfo));
  chk(!!eyesInfo && eyesInfo.msg.indexOf('睁开') >= 0, '文案提示星星睁开了眼', eyesInfo && eyesInfo.msg);
  await p.shot('030-eyes');

  // 眨眼之后自动进入结局
  await waitEval(p, `document.getElementById('overlay').classList.contains('on')`, 5000);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    endScore: document.getElementById('endScore').textContent,
    endLeft: document.getElementById('endLeft').textContent,
    card: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.indexOf('睁开了眼') >= 0, '眨眼后出现结局「它们都睁开了眼。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.endScore === String(last.score) && end.endLeft === String(last.left), '结局卡片写着真实分数 ' + end.endScore + ' 与剩余 ' + end.endLeft + ' 颗', JSON.stringify({ s: end.endScore, l: end.endLeft }));
  chk(String(end.stored).indexOf('FRAG-30') >= 0 && end.card.indexOf('FRAG-30') >= 0, '结局写入并显示 FRAG-30', String(end.stored));
  await p.shot('030-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 030');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
