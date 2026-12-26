// 070 关灯谜题 · 最后一盏：13 盏亮 → 按解法 2,6,8,12,16,18,22 全灭 → 中央自己亮起 → 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
const INIT_ON = [2, 5, 6, 8, 9, 11, 12, 13, 15, 16, 18, 19, 22];
const SOLUTION = [2, 6, 8, 12, 16, 18, 22];

(async () => {
  const p = await open(BASE + 'games/070-lights-out/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`({
    lamps: document.querySelectorAll('#board .lamp').length,
    on: Array.prototype.map.call(document.querySelectorAll('#board .lamp'), function (l, i) { return l.classList.contains('on') ? i : -1; }).filter(function (i) { return i >= 0; }),
    lit: document.getElementById('lit').textContent,
    presses: document.getElementById('presses').textContent,
    spirit: document.querySelectorAll('#board .lamp.spirit').length,
    resetDisabled: document.getElementById('reset').disabled
  })`);
  chk(init.lamps === 25 && init.lit === '13' && init.on.join(',') === INIT_ON.join(','), '初始 25 盏灯，固定 13 盏亮', JSON.stringify({ lit: init.lit, on: init.on }));
  chk(init.presses === '0' && init.spirit === 0 && !init.resetDisabled, '初始 0 次、无自亮灯、可重来', JSON.stringify({ presses: init.presses, spirit: init.spirit }));
  await p.shot('070-start');

  // 核心机制：点一盏会翻转自己 + 上下左右（点正中间 12 号：影响 7,11,12,13,17）
  const mech = await p.evaluate(`(function(){
    var before = Array.prototype.map.call(document.querySelectorAll('#board .lamp'), function (l) { return l.classList.contains('on') ? 1 : 0; });
    document.querySelector('#board .lamp[data-i="12"]').click();
    var after = Array.prototype.map.call(document.querySelectorAll('#board .lamp'), function (l) { return l.classList.contains('on') ? 1 : 0; });
    var flipped = []; for (var i = 0; i < 25; i++) if (before[i] !== after[i]) flipped.push(i);
    return { flipped: flipped, presses: document.getElementById('presses').textContent, lit: document.getElementById('lit').textContent,
             px: document.querySelector('#board .lamp[data-i="12"]').getBoundingClientRect().width,
             py: document.querySelector('#board .lamp[data-i="0"]').getBoundingClientRect().height };
  })()`);
  chk(mech.flipped.join(',') === '7,11,12,13,17', '点中央翻转自己 + 上下左右五格', JSON.stringify(mech.flipped));
  chk(mech.presses === '1' && mech.lit === '12' && mech.px >= 36 && mech.py >= 36, '按 1 次后亮 12 盏（13+2−3），灯格 ≥ 36px', JSON.stringify({ presses: mech.presses, lit: mech.lit, px: mech.px, py: mech.py }));

  // 重来：回到初始局面
  const afterReset = await p.evaluate(`(function(){
    document.getElementById('reset').click();
    return { lit: document.getElementById('lit').textContent, presses: document.getElementById('presses').textContent,
             same: Array.prototype.map.call(document.querySelectorAll('#board .lamp'), function (l) { return l.classList.contains('on') ? 1 : 0; }).join('') };
  })()`);
  const initStr = Array.from({ length: 25 }, function (_, i) { return INIT_ON.indexOf(i) >= 0 ? 1 : 0; }).join('');
  chk(afterReset.lit === '13' && afterReset.presses === '0' && afterReset.same === initStr, '重来回到初始 13 盏、0 次、灯阵一致', JSON.stringify({ lit: afterReset.lit, presses: afterReset.presses }));

  // 按解法依次点 2,6,8,12,16,18,22：中间一直没灭，最后一步全灭 → 中央自亮
  const solved = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const seq = ${JSON.stringify(SOLUTION)};
    const litAfter = [];
    for (let k = 0; k < seq.length; k++) {
      document.querySelector('#board .lamp[data-i="' + seq[k] + '"]').click();
      litAfter.push(document.getElementById('lit').textContent + '/' + document.getElementById('presses').textContent);
    }
    const rightAfter = document.querySelectorAll('#board .lamp.on').length;
    await wait(120);
    const sp = document.querySelector('#board .lamp.spirit');
    return {
      litAfter: litAfter,
      rightAfter: rightAfter,
      litNow: document.getElementById('lit').textContent,
      presses: document.getElementById('presses').textContent,
      spiritIndex: sp ? sp.dataset.i : null,
      spiritOn: sp ? sp.classList.contains('on') : false,
      spiritDisabled: sp ? sp.disabled : null,
      othersDisabled: Array.prototype.every.call(document.querySelectorAll('#board .lamp'), function (l) { return l === sp || l.disabled; }),
      onNow: Array.prototype.map.call(document.querySelectorAll('#board .lamp'), function (l, i) { return l.classList.contains('on') ? i : -1; }).filter(function (i) { return i >= 0; }),
      say: document.getElementById('say').textContent,
      resetDisabled: document.getElementById('reset').disabled,
      state: document.getElementById('state').textContent
    };
  })()`);
  chk(solved.litAfter.slice(0, 6).every(function (s) { return !s.startsWith('0/'); }), '前 6 步都还没全灭', JSON.stringify(solved.litAfter));
  chk(solved.litAfter[6] === '0/7' && solved.rightAfter === 0, '第 7 步全灭（亮 0 盏 / 共按 7 次）', JSON.stringify(solved.litAfter[6]));
  await p.shot('070-solved');
  chk(solved.spiritIndex === '12' && solved.spiritOn && !solved.spiritDisabled && solved.othersDisabled, '全灭后正中央 12 号自己亮起并闪烁，其余锁住', JSON.stringify({ idx: solved.spiritIndex, on: solved.spiritOn, dis: solved.spiritDisabled }));
  chk(solved.onNow.join(',') === '12' && solved.say.includes('自己亮了'), '全灭后只剩中央那一盏，提示「自己亮了」', JSON.stringify({ on: solved.onNow, say: solved.say }));
  await p.shot('070-spirit');

  // 点中央那一盏
  await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    document.querySelector('#board .lamp[data-i="12"]').click();
    await new Promise(r => st(r, 120));
  })()`);
  await sleep(200);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('按不掉'), '点中央那一盏 → 结局「最后一盏，按不掉。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('不想下班'), '结局文案点题：它不想下班', '');
  chk(String(end.stored).includes('FRAG-70'), '结局写入 FRAG-70', String(end.stored));
  await p.shot('070-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 070');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
