// 075 汉诺塔 · 第 4 根柱子：先验非法与重来 → 7 步最优解搬完 → 第 4 根空柱出现 → 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
// 已验证的 7 步最优解（每步是「起点柱→目标柱」）
const MOVES = [[0, 2], [0, 1], [2, 1], [0, 2], [1, 0], [1, 2], [0, 2]];

(async () => {
  const p = await open(BASE + 'games/075-hanoi/index.html', 1100, 920);
  await sleep(300);

  const snap = () => p.evaluate(`({
    discs: [0, 1, 2, 3].map(i => Array.prototype.map.call(document.querySelectorAll('.peg[data-peg="' + i + '"] .disc'), d => d.textContent).join('')),
    visible: Array.prototype.filter.call(document.querySelectorAll('.peg'), el => !el.hidden).length,
    hidden4: document.querySelector('.peg[data-peg="3"]').hidden,
    sel: Array.prototype.map.call(document.querySelectorAll('.peg'), (el, i) => el.classList.contains('sel') ? i : -1).filter(i => i >= 0),
    moves: document.getElementById('moves').textContent,
    state: document.getElementById('state').textContent,
    say: document.getElementById('say').textContent
  })`);

  const init = await snap();
  const initSize = await p.evaluate(`({ w: document.querySelector('.peg[data-peg="0"]').getBoundingClientRect().width, h: document.querySelector('.peg[data-peg="0"]').getBoundingClientRect().height })`);
  chk(init.discs.join('|') === '321|||' && init.visible === 3 && init.hidden4 && init.moves === '0', '初始：A 柱 3-2-1 三个盘，只有 3 根柱子可见，0 步', JSON.stringify(init));
  chk(initSize.w >= 36 && initSize.h >= 36, '柱子可点区域 ≥ 36px', JSON.stringify(initSize));
  await p.shot('075-start');

  // 空柱 / 选中 / 取消
  const basic = await p.evaluate(`(function(){
    const P = (i) => document.querySelector('.peg[data-peg="' + i + '"]').click();
    const sel = () => Array.prototype.map.call(document.querySelectorAll('.peg'), (el, i) => el.classList.contains('sel') ? i : -1).filter(i => i >= 0).join(',');
    P(1); const empty = document.getElementById('say').textContent;
    P(0); const picked = { sel: sel(), say: document.getElementById('say').textContent };
    P(0); const putBack = { sel: sel(), say: document.getElementById('say').textContent };
    return { empty: empty, picked: picked, putBack: putBack };
  })()`);
  chk(basic.empty.includes('空的') && basic.picked.sel === '0' && basic.picked.say.includes('拿起了 1 号盘'), '点空柱提示「空的」；点 A 柱拿起 1 号盘', JSON.stringify({ empty: basic.empty, picked: basic.picked }));
  chk(basic.putBack.sel === '' && basic.putBack.say.includes('放回'), '再点同一根柱子 → 放回、取消选中', JSON.stringify(basic.putBack));

  // 合法一步：A → B；非法一步：2 号盘压 1 号盘，放回原柱
  await p.evaluate(`(function(){ const P = (i) => document.querySelector('.peg[data-peg="' + i + '"]').click(); P(0); P(1); })()`);
  const after1 = await snap();
  chk(after1.discs.join('|') === '32|1||' && after1.moves === '1' && after1.sel.length === 0, 'A → B：1 号盘移到 B 柱，记 1 步', JSON.stringify({ discs: after1.discs, moves: after1.moves }));

  await p.evaluate(`(function(){ const P = (i) => document.querySelector('.peg[data-peg="' + i + '"]').click(); P(0); P(1); })()`);
  const illegal = await snap();
  chk(illegal.discs.join('|') === '32|1||' && illegal.moves === '1' && illegal.sel.length === 0 && illegal.say.includes('大盘不能压小盘') && illegal.say.includes('放回 A 柱'), '非法：2 号盘不能压 1 号盘，提示并放回 A 柱，不计步', JSON.stringify({ discs: illegal.discs, moves: illegal.moves, say: illegal.say }));
  await p.shot('075-illegal');

  // 重来
  await p.evaluate(`document.getElementById('reset').click()`);
  const afterReset = await snap();
  chk(afterReset.discs.join('|') === '321|||' && afterReset.moves === '0' && afterReset.state === '轮到你了' && afterReset.hidden4, '「重来」回到初始：三个盘都在 A 柱、0 步', JSON.stringify({ discs: afterReset.discs, moves: afterReset.moves }));

  // 7 步最优解（压缩 setTimeout）
  const run = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const P = (i) => document.querySelector('.peg[data-peg="' + i + '"]').click();
    const moves = ${JSON.stringify(MOVES)};
    const log = [];
    for (let k = 0; k < moves.length; k++) {
      P(moves[k][0]); P(moves[k][1]);
      log.push({
        k: k + 1,
        n: document.getElementById('moves').textContent,
        discs: [0, 1, 2].map(i => Array.prototype.map.call(document.querySelectorAll('.peg[data-peg="' + i + '"] .disc'), d => d.textContent).join(''))
      });
    }
    const justAfter = {
      state: document.getElementById('state').textContent,
      say: document.getElementById('say').textContent,
      hidden4: document.querySelector('.peg[data-peg="3"]').hidden,
      moves: document.getElementById('moves').textContent
    };
    await wait(140);
    const p4 = document.querySelector('.peg[data-peg="3"]');
    const after = {
      hidden4: p4.hidden,
      rect: p4.getBoundingClientRect().width,
      say: document.getElementById('say').textContent,
      state: document.getElementById('state').textContent,
      cDiscs: Array.prototype.map.call(document.querySelectorAll('.peg[data-peg="2"] .disc'), d => d.textContent).join(''),
      resetDisabled: document.getElementById('reset').disabled,
      over: document.getElementById('overlay').classList.contains('on')
    };
    return { log: log, justAfter: justAfter, after: after };
  })()`);

  chk(run.log.every(function (s, i) { return s.n === String(i + 1); }), '7 步逐次计入（1→7）', JSON.stringify(run.log.map(function (s) { return s.n; })));
  chk(run.log[6].discs.join('|') === '||321', '第 7 步后三个盘全在 C 柱（3-2-1）', JSON.stringify(run.log[6].discs));
  chk(run.justAfter.state === '搬完了' && run.justAfter.hidden4 && run.justAfter.say.includes('转了半圈') && run.justAfter.moves === '7', '刚搬完：状态「搬完了」，第 4 根柱子还没现身', JSON.stringify(run.justAfter));
  chk(run.after.hidden4 === false && run.after.rect >= 36 && run.after.say.includes('还有第 4 根柱子，你没看到吗'), '停顿后第 4 根空柱出现（≥36px），台词「还有第 4 根柱子，你没看到吗？」', JSON.stringify({ hidden4: run.after.hidden4, rect: run.after.rect, say: run.after.say }));
  chk(run.after.state === '还有一根柱子' && run.after.cDiscs === '321' && run.after.resetDisabled && !run.after.over, '第 4 根柱子出现时还没结局，C 柱保持 3-2-1', JSON.stringify({ state: run.after.state, c: run.after.cDiscs, over: run.after.over }));
  await p.shot('075-fourth');

  // 点第 4 根柱子：最小的盘自己跳过去 → 结局
  const hop = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    document.querySelector('.peg[data-peg="3"]').click();
    const mid = {
      d: Array.prototype.map.call(document.querySelectorAll('.peg[data-peg="3"] .disc'), d => d.textContent).join(''),
      c: Array.prototype.map.call(document.querySelectorAll('.peg[data-peg="2"] .disc'), d => d.textContent).join(''),
      say: document.getElementById('say').textContent,
      label: document.getElementById('label4').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    };
    await wait(140);
    return { mid: mid, over: document.getElementById('overlay').classList.contains('on') };
  })()`);
  chk(hop.mid.d === '1' && hop.mid.c === '32' && hop.mid.say.includes('自己从 C 柱跳了过去') && !hop.mid.over, '点第 4 根柱：最小的盘自己从 C 跳到第 4 根柱上', JSON.stringify(hop.mid));
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('还有第 4 根柱子'), '点第 4 根柱子 → 结局「还有第 4 根柱子。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('还有第 4 根柱子，你没看到吗'), '结局文案点题', '');
  chk(String(end.stored).includes('FRAG-75'), '结局写入 FRAG-75', String(end.stored));
  await p.shot('075-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 075');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
