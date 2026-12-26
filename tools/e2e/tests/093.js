// 093 泡泡龙：点落单泡泡无效 → BFS 连消 5 团同色 → 发射器出现无色泡泡 → 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/093-bubble-shooter/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function () {
    var bubs = Array.prototype.slice.call(document.querySelectorAll('#grid .bub'));
    var cols = {};
    bubs.forEach(function (b) { cols[b.dataset.color] = 1; });
    return {
      n: bubs.length,
      colors: Object.keys(cols).length,
      cleared: document.getElementById('cleared').textContent,
      left: document.getElementById('left').textContent,
      ghostHidden: document.getElementById('ghost').hidden,
      status: document.getElementById('status').textContent
    };
  })()`);
  chk(init.n === 24, '初始 24 颗泡泡（6×4）', JSON.stringify(init));
  chk(init.colors === 4, '共 4 种颜色', String(init.colors));
  chk(init.cleared === '0' && init.left === '24', '已消除 0 团、剩余 24 颗', JSON.stringify({ cleared: init.cleared, left: init.left }));
  chk(init.ghostHidden === true, '发射器初始待命，没有无色泡泡', String(init.ghostHidden));
  await p.shot('093-start');

  // 点一颗落单的泡泡（idx 5，只有 1 颗同色邻居）→ 不应消除，给出提示
  const single = await p.evaluate(`(function () {
    document.querySelector('#grid .bub[data-i="5"]').click();
    return {
      cleared: document.getElementById('cleared').textContent,
      left: document.getElementById('left').textContent,
      say: document.getElementById('say').textContent,
      gone: document.querySelectorAll('#grid .bub.gone').length
    };
  })()`);
  chk(single.cleared === '0' && single.left === '24' && single.gone === 0, '点落单泡泡不消除', JSON.stringify(single));
  chk(single.say.indexOf('凑不够三颗') >= 0, '落单泡泡提示不足三颗', single.say);

  // 再点一对只有 2 颗的同色团（idx 3，C 色 2 颗）也不应消除
  const pair = await p.evaluate(`(function () {
    document.querySelector('#grid .bub[data-i="3"]').click();
    return { cleared: document.getElementById('cleared').textContent, say: document.getElementById('say').textContent };
  })()`);
  chk(pair.cleared === '0' && pair.say.indexOf('只有 2 颗') >= 0, '两颗的同色团也不消除', JSON.stringify(pair));

  // 压缩 setTimeout，按 BFS 连消 5 团
  const res = await p.evaluate(`(async function () {
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var cells = Array.prototype.slice.call(document.querySelectorAll('#grid .bub'));
    function byI(i) { return cells.filter(function (c) { return c.dataset.i === String(i); })[0]; }
    function alive(el) { return !el.classList.contains('gone') && !el.classList.contains('pop'); }
    function findGroup() {
      var seen = {};
      for (var i = 0; i < 24; i++) {
        var el = byI(i);
        if (!alive(el) || seen[i]) continue;
        var col = el.dataset.color, stack = [i], out = [];
        seen[i] = true;
        while (stack.length) {
          var k = stack.pop(); out.push(k);
          var r = Math.floor(k / 6), c = k % 6;
          var ns = [];
          if (r > 0) ns.push(k - 6);
          if (r < 3) ns.push(k + 6);
          if (c > 0) ns.push(k - 1);
          if (c < 5) ns.push(k + 1);
          ns.forEach(function (n) {
            if (seen[n]) return;
            var ne = byI(n);
            if (!alive(ne) || ne.dataset.color !== col) return;
            seen[n] = true; stack.push(n);
          });
        }
        if (out.length >= 3) return out;
      }
      return null;
    }
    var popped = [], mids = [];
    for (var k = 0; k < 6; k++) {
      var g = findGroup();
      if (!g) break;
      popped.push(g.length);
      byI(g[0]).click();
      mids.push(document.getElementById('cleared').textContent);
      await wait(45);
    }
    await wait(40);
    return {
      popped: popped,
      mids: mids,
      cleared: document.getElementById('cleared').textContent,
      left: document.getElementById('left').textContent,
      ghostShown: !document.getElementById('ghost').hidden,
      slotReady: document.getElementById('slot').classList.contains('ready'),
      nextLbl: document.getElementById('nextLbl').textContent,
      say: document.getElementById('say').textContent,
      gone: document.querySelectorAll('#grid .bub.gone').length
    };
  })()`);
  chk(res.popped.length === 5 && res.popped.join(',') === '3,4,4,3,4', '恰好消掉 5 团（3/4/4/3/4 颗）', JSON.stringify(res.popped));
  chk(res.mids.join(',') === '1,2,3,4,5', '每消一团计数 +1', JSON.stringify(res.mids));
  chk(res.cleared === '5' && res.left === '6' && res.gone === 18, '消完 5 团后剩余 6 颗、18 颗已消失', JSON.stringify({ cleared: res.cleared, left: res.left, gone: res.gone }));
  chk(res.ghostShown && res.slotReady && res.nextLbl.indexOf('无颜色') >= 0, '发射器出现一颗没有颜色的泡泡', JSON.stringify({ ghostShown: res.ghostShown, slotReady: res.slotReady, nextLbl: res.nextLbl }));
  chk(res.say.indexOf('没有颜色') >= 0, '文案提示这颗泡泡没有颜色', res.say);
  await p.shot('093-ghost');

  // 点无色泡泡 → 结局
  await p.evaluate(`document.getElementById('ghost').click()`);
  await sleep(200);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over, '点无色泡泡后出现结局 overlay', JSON.stringify(end.over));
  chk(end.title.indexOf('没有颜色') >= 0 && end.title.indexOf('没人接它') >= 0, '结局标题「最后一颗没有颜色，也没人接它。」', end.title);
  chk(String(end.stored).includes('FRAG-93'), '结局写入 localStorage 的 FRAG-93', String(end.stored));
  await p.shot('093-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 093');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
