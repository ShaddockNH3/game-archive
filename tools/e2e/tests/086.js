// 086 连连看 · 最后两张：16 张牌消掉 7 对 → 剩下两张翻开都是「你」→ 连不上 → 硬连一次 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/086-link-match/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`(function(){
    var ts = [].slice.call(document.querySelectorAll('#grid .tile'));
    var kinds = ts.map(function (t) { return t.dataset.kind; });
    return {
      n: ts.length,
      lost: kinds.filter(function (k) { return k === 'lost'; }).length,
      lostFace: ts.filter(function (t) { return t.dataset.kind === 'lost'; }).map(function (t) { return t.textContent; }).join(''),
      groups: ['a','b','c','d','e','f','g'].map(function (k) { return kinds.filter(function (x) { return x === k; }).length; }).join(','),
      left: document.getElementById('left').textContent,
      pairs: document.getElementById('pairs').textContent,
      endHidden: document.getElementById('endBtn').hidden,
      phase: document.getElementById('grid').dataset.phase
    };
  })()`);
  chk(init.n === 16 && init.groups === '2,2,2,2,2,2,2' && init.lost === 2, '4×4 共 16 张：7 对图案 + 2 张「？」盖牌', JSON.stringify(init));
  chk(init.lostFace === '？？', '两张盖牌初始都是「？」', init.lostFace);
  chk(init.left === '16' && init.pairs === '0' && init.endHidden && init.phase === 'play', '初始：剩 16 张、消 0 对、结局按钮隐藏', JSON.stringify(init));
  await p.shot('086-start');

  // 提示 + 错误配对：点不同图案不会消
  const wrong = await p.evaluate(`(async function(){
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    document.getElementById('hint').click();
    await wait(30);
    var hinted = document.querySelectorAll('#grid .tile.hint').length;
    var ts = document.querySelectorAll('#grid .tile');
    ts[0].click();   // a
    ts[1].click();   // b
    await wait(30);
    return {
      hinted: hinted,
      msg: document.getElementById('msg').textContent,
      left: document.getElementById('left').textContent,
      kindA: ts[0].dataset.kind, kindB: ts[1].dataset.kind
    };
  })()`);
  chk(wrong.hinted === 2, '点「提示」会高亮一对可连的牌', JSON.stringify(wrong));
  chk(wrong.msg.indexOf('连不上') >= 0 && wrong.left === '16', '点两张不同图案：提示连不上，牌不消', wrong.msg);
  await p.shot('086-wrong');

  // 机器人：按固定牌面把 7 对逐个消掉 → 触发最后两张翻开
  const clear = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var clickIdx = function (i) { document.querySelector('#grid .tile[data-idx="' + i + '"]').click(); };
    var steps = [], rounds = 0;
    function clickable() {
      return [].slice.call(document.querySelectorAll('#grid .tile')).filter(function (t) {
        return !t.classList.contains('gone') && t.dataset.kind !== 'lost' && t.dataset.kind !== 'you';
      });
    }
    while (rounds < 10) {
      var list = clickable();
      var byK = {};
      list.forEach(function (t) { (byK[t.dataset.kind] = byK[t.dataset.kind] || []).push(t); });
      var pair = null;
      Object.keys(byK).some(function (k) { if (byK[k].length === 2) { pair = byK[k]; return true; } return false; });
      if (!pair) break;
      clickIdx(pair[0].dataset.idx);
      clickIdx(pair[1].dataset.idx);
      await wait(20);
      rounds++;
      steps.push(document.getElementById('left').textContent);
    }
    // 等 reveal（被压缩）
    for (var k = 0; k < 60 && document.getElementById('grid').dataset.phase !== 'final'; k++) await wait(5);
    await wait(20);
    var rest = [].slice.call(document.querySelectorAll('#grid .tile')).filter(function (t) { return !t.classList.contains('gone'); });
    var out = {
      rounds: rounds,
      leftSeq: steps,
      left: document.getElementById('left').textContent,
      pairs: document.getElementById('pairs').textContent,
      phase: document.getElementById('grid').dataset.phase,
      restN: rest.length,
      restFaces: rest.map(function (t) { return t.textContent; }).join(''),
      restKinds: rest.map(function (t) { return t.dataset.kind; }).join(','),
      revealed: rest.every(function (t) { return t.classList.contains('reveal'); }),
      msg: document.getElementById('msg').textContent,
      endHidden: document.getElementById('endBtn').hidden,
      gone: document.querySelectorAll('#grid .tile.gone').length
    };
    window.setTimeout = st;
    return out;
  })()`);
  chk(clear.rounds === 7 && clear.gone === 14 && clear.left === '2' && clear.pairs === '7', '7 对图案全部消掉，只剩 2 张', JSON.stringify(clear));
  chk(clear.phase === 'final' && clear.restN === 2 && clear.restFaces === '你你' && clear.restKinds === 'you,you', '最后两张翻开：都是「你」', JSON.stringify(clear));
  chk(clear.revealed && clear.msg.indexOf('你') >= 0 && !clear.endHidden, '翻牌后提示「都是你」，出现「硬连一次」按钮', clear.msg);
  chk(clear.leftSeq.join(',') === '14,12,10,8,6,4,2', '剩余牌数逐对递减 14→2', clear.leftSeq.join(','));
  await p.shot('086-final2');

  // 点两张「你」：连不上，不消除
  const tryYou = await p.evaluate(`(async function(){
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var rest = [].slice.call(document.querySelectorAll('#grid .tile')).filter(function (t) { return !t.classList.contains('gone'); });
    rest[0].click();
    await wait(20);
    rest[1].click();
    await wait(40);
    return {
      msg: document.getElementById('msg').textContent,
      left: document.getElementById('left').textContent,
      still: document.querySelectorAll('#grid .tile:not(.gone)').length,
      endHidden: document.getElementById('endBtn').hidden
    };
  })()`);
  chk(tryYou.msg.indexOf('连不上') >= 0 && tryYou.still === 2 && tryYou.left === '2', '两张「你」互相点：提示连不上，牌还在', JSON.stringify(tryYou));
  chk(!tryYou.endHidden, '「硬连一次」按钮可见', JSON.stringify(tryYou));
  await p.shot('086-tryyou');

  // 硬连一次 → 结局
  await p.evaluate(`document.getElementById('endBtn').click()`);
  await sleep(650);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag'),
    phase: document.getElementById('grid').dataset.phase
  })`);
  chk(end.over && end.title.indexOf('最后两张') >= 0, '点「硬连一次」→ 结局「最后两张，是一样的。」', JSON.stringify(end));
  chk(String(end.stored).indexOf('FRAG-86') >= 0, '结局写入 FRAG-86', String(end.stored));
  await p.shot('086-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 086');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
