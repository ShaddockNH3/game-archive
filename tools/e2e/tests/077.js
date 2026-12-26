// 077 4×4 数独：前两空填 2 → 第三空 1-4 全冲突 → 出现「?」键 → 点它填问号 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/077-sudoku-4/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    cells: document.querySelectorAll('.cell').length,
    givens: document.querySelectorAll('.cell.given').length,
    blanks: document.querySelectorAll('.cell.blank').length,
    locked: document.querySelectorAll('.cell.blank.locked').length,
    qHidden: document.getElementById('qkey').hidden,
    prog: document.getElementById('prog').textContent,
    state: document.getElementById('state').textContent
  })`);
  chk(init.cells === 16 && init.givens === 13 && init.blanks === 3 && init.locked === 2 && init.qHidden && init.prog === '0', '开局：16 格（13 个题面数 + 3 个空格，后两格先锁住）、无问号键', JSON.stringify(init));
  chk(init.state === '待填', '初始状态「待填」', init.state);
  await p.shot('077-start');

  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const cell = (r, c) => document.querySelector('.cell[data-r="' + r + '"][data-c="' + c + '"]');
    const key = (n) => document.querySelector('.key[data-n="' + n + '"]');
    const snap = () => ({
      filled: document.querySelectorAll('.cell.filled').length,
      asked: document.querySelectorAll('.cell.asked').length,
      prog: document.getElementById('prog').textContent,
      sel: document.getElementById('sel').textContent,
      say: document.getElementById('say').textContent,
      state: document.getElementById('state').textContent,
      q: !document.getElementById('qkey').hidden
    });
    const out = {};

    // 先点还没轮到的第 3 格：应被拦住
    cell(3, 0).click(); await wait(20); out.lockedTap = snap();
    // 点题面格：不该能改
    cell(0, 0).click(); await wait(20); out.givenTap = snap();

    // 第 1 空（第 2 行第 1 列）：1 冲突，2 正确
    cell(1, 0).click(); await wait(20); out.sel1 = snap();
    key(1).click(); await wait(20); out.bad1 = snap();
    key(2).click(); await wait(20); out.ok1 = snap();

    // 第 2 空（第 4 行第 1 列）：3 冲突，2 正确
    cell(3, 0).click(); await wait(20); out.sel2 = snap();
    key(3).click(); await wait(20); out.bad2 = snap();
    key(2).click(); await wait(20); out.ok2 = snap();

    // 第 3 空（第 1 行第 2 列）：1-4 全冲突
    cell(0, 1).click(); await wait(20); out.sel3 = snap();
    out.tries = [];
    for (let n = 1; n <= 4; n++) {
      key(n).click(); await wait(30);
      out.tries.push({ n, say: document.getElementById('say').textContent, q: !document.getElementById('qkey').hidden, filled: document.querySelectorAll('.cell.filled').length });
    }
    out.afterTries = snap();
    out.qVisible = !document.getElementById('qkey').hidden && document.getElementById('qkey').classList.contains('show');
    return out;
  })()`);

  chk(res.lockedTap.prog === '0' && res.lockedTap.filled === 0 && res.lockedTap.say.includes('前面那一格'), '未轮到的空格点不进去', JSON.stringify(res.lockedTap));
  chk(res.givenTap.filled === 0 && res.givenTap.say.includes('题面'), '题面给定的数字不可修改', res.givenTap.say);
  chk(res.sel1.sel === '第 2 行 1 列', '点空格可选中（显示行列）', res.sel1.sel);
  chk(res.bad1.filled === 0 && res.bad1.say.includes('不行') && res.bad1.say.includes('第 2 行已经有一个 1'), '第 1 空填 1 提示行冲突，不落子', res.bad1.say);
  chk(res.ok1.filled === 1 && res.ok1.prog === '1' && res.ok1.sel === '—', '第 1 空填 2 正确', JSON.stringify({ filled: res.ok1.filled, prog: res.ok1.prog, say: res.ok1.say }));
  chk(res.sel2.sel === '第 4 行 1 列', '第二格可选中', res.sel2.sel);
  chk(res.bad2.filled === 1 && res.bad2.say.includes('不行'), '第 2 空填错不落子', res.bad2.say);
  chk(res.ok2.filled === 2 && res.ok2.prog === '2', '第 2 空填 2 正确', JSON.stringify({ filled: res.ok2.filled, prog: res.ok2.prog, say: res.ok2.say }));
  chk(res.ok2.state === '最后一格' && res.ok2.say.includes('两个 2'), '填完两格后出现「两个 2」的不对劲提示', res.ok2.say);
  chk(res.sel3.sel === '第 1 行 2 列' && res.sel3.state === '最后一格', '第 3 空可选中', res.sel3.sel);

  const allConflict = res.tries.length === 4 && res.tries.every((t) => t.say.includes('不行') && t.filled === 2 && /已经/.test(t.say));
  chk(allConflict, '第 3 空填 1–4 全部提示冲突（不落子）', JSON.stringify(res.tries.map((t) => t.n + ':' + t.say)));
  chk(res.tries[0].q === false && res.tries[3].q === true, '四个数字都试过之后才出现「?」键', JSON.stringify(res.tries.map((t) => t.q)));
  chk(res.qVisible && res.afterTries.say.includes('?') && res.afterTries.say.includes('多出来一个键'), '「?」按键出现并提示', res.afterTries.say);
  await p.shot('077-qkey');

  // 点「?」填进第 3 格 → 结局
  const afterQ = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    document.getElementById('qkey').click();
    await wait(160);
    return {
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      asked: document.querySelectorAll('.cell.asked').length
    };
  })()`);
  chk(afterQ.over && afterQ.asked === 1, '点「?」→ 第 3 格填成问号并弹出结局', JSON.stringify(afterQ));
  chk(afterQ.title === '最后一格，填什么都多余。', '结局标题「最后一格，填什么都多余。」', afterQ.title);
  chk(String(afterQ.stored).includes('FRAG-77'), '结局写入 FRAG-77', String(afterQ.stored));
  await p.shot('077-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 077');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
