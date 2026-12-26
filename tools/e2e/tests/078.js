// 078 天平称重：前 3 题按数量选（右重/左重/一样重）→ 第 4 题两边各一个「你」→ 选一样重 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/078-balance-scale/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    qno: document.getElementById('qno').textContent,
    score: document.getElementById('score').textContent,
    left: document.querySelectorAll('#itemsL .item').length,
    right: document.querySelectorAll('#itemsR .item').length,
    opts: document.querySelectorAll('.opt').length,
    disabled: document.querySelectorAll('.opt[disabled]').length
  })`);
  chk(init.qno === '1' && init.score === '0' && init.left === 3 && init.right === 5 && init.opts === 3 && init.disabled === 0,
    '开局：第 1 题（左 3 苹果 / 右 5 苹果），三个选项都可点', JSON.stringify(init));
  await p.shot('078-start');

  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const opt = (v) => document.querySelector('.opt[data-v="' + v + '"]');
    const snap = () => ({
      qno: document.getElementById('qno').textContent,
      score: document.getElementById('score').textContent,
      L: document.querySelectorAll('#itemsL .item').length,
      R: document.querySelectorAll('#itemsR .item').length,
      youL: document.querySelectorAll('#itemsL .item.you').length,
      youR: document.querySelectorAll('#itemsR .item.you').length,
      say: document.getElementById('say').textContent,
      qtitle: document.getElementById('qtitle').textContent,
      disabled: document.querySelectorAll('.opt[disabled]').length
    });
    const out = {};

    // 第 1 题：先选错（左重），再选对（右重）
    opt('left').click(); await wait(40);
    out.q1wrong = snap();
    opt('right').click(); await wait(90);
    out.q2 = snap();

    // 第 2 题：左重
    opt('left').click(); await wait(90);
    out.q3 = snap();

    // 第 3 题：一样重
    opt('same').click(); await wait(90);
    out.q4 = snap();
    out.q4htmlSame = document.getElementById('itemsL').innerHTML === document.getElementById('itemsR').innerHTML;

    // 第 4 题：先点「左重」「右重」（不对，两边都是同一个人），仍停在第 4 题
    opt('left').click(); await wait(40);
    out.q4wrong = snap();
    opt('right').click(); await wait(40);
    out.q4wrong2 = snap();
    return out;
  })()`);

  chk(res.q1wrong.qno === '1' && res.q1wrong.score === '0' && res.q1wrong.disabled === 0 && res.q1wrong.say.includes('再数'), '第 1 题选错：不前进、不锁选项，给出提示', res.q1wrong.say);
  chk(res.q2.qno === '2' && res.q2.score === '1' && res.q2.L === 6 && res.q2.R === 4 && res.q2.disabled === 0, '答对第 1 题 → 进入第 2 题（6 柠檬 vs 4 柠檬）', JSON.stringify({ qno: res.q2.qno, L: res.q2.L, R: res.q2.R }));
  chk(res.q3.qno === '3' && res.q3.score === '2' && res.q3.L === 4 && res.q3.R === 4, '答对第 2 题 → 进入第 3 题（4 对 4）', JSON.stringify({ qno: res.q3.qno, L: res.q3.L, R: res.q3.R }));
  chk(res.q4.qno === '4' && res.q4.score === '3' && res.q4.youL === 1 && res.q4.youR === 1 && res.q4htmlSame,
    '答对第 3 题 → 第 4 题两边各站着一个「你」', JSON.stringify({ qno: res.q4.qno, youL: res.q4.youL, youR: res.q4.youR, qtitle: res.q4.qtitle }));
  chk(res.q4.qtitle.includes('谁'), '第 4 题题干换成了「分别站着谁」', res.q4.qtitle);
  await p.shot('078-q4');

  chk(res.q4wrong.qno === '4' && res.q4wrong.score === '3' && res.q4wrong.say.includes('同一个人'), '第 4 题选「左重」不对，提示两边是同一个人', res.q4wrong.say);
  chk(res.q4wrong2.qno === '4' && res.q4wrong2.score === '3', '第 4 题选「右重」也不对，仍停在第 4 题', JSON.stringify({ qno: res.q4wrong2.qno, score: res.q4wrong2.score }));

  await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    document.querySelector('.opt[data-v="same"]').click();
    await wait(140);
  })()`);
  await sleep(120);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag'),
    score: document.getElementById('score').textContent
  })`);

  chk(end.over && end.title === '两边都是你。一样重。', '第 4 题选「一样重」→ 结局「两边都是你。一样重。」', JSON.stringify(end));
  chk(end.score === '4', '四题全部答对', end.score);
  chk(String(end.stored).includes('FRAG-78'), '结局写入 FRAG-78', String(end.stored));
  await p.shot('078-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 078');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
