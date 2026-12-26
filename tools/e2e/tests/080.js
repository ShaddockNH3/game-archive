// 080 指针几点：前 4 题选对时间（校验指针角度）→ 第 5 题指针倒着走 → 点「它不走了」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/080-clock-read/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    qno: document.getElementById('qno').textContent,
    score: document.getElementById('score').textContent,
    hour: document.getElementById('hourHand').getAttribute('transform'),
    minute: document.getElementById('minuteHand').getAttribute('transform'),
    opts: Array.from(document.querySelectorAll('.opt')).map(b => b.textContent),
    stopHidden: document.getElementById('stop').hidden,
    state: document.getElementById('state').textContent
  })`);
  chk(init.qno === '1' && init.score === '0' && init.hour === 'rotate(90.00 100 100)' && init.minute === 'rotate(0.00 100 100)' && init.stopHidden && init.opts.length === 4,
    '开局：第 1 题，指针指着 3:00（时针 90°、分针 0°），无「它不走了」按钮', JSON.stringify(init));
  chk(init.state === '读表中', '初始状态「读表中」', init.state);
  await p.shot('080-start');

  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout, si = window.setInterval;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    window.setInterval = function (f, d) { return si(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const opt = (v) => document.querySelector('.opt[data-v="' + v + '"]');
    const hands = () => ({
      hour: document.getElementById('hourHand').getAttribute('transform'),
      minute: document.getElementById('minuteHand').getAttribute('transform')
    });
    const snap = () => ({
      qno: document.getElementById('qno').textContent,
      score: document.getElementById('score').textContent,
      say: document.getElementById('say').textContent,
      state: document.getElementById('state').textContent,
      stopHidden: document.getElementById('stop').hidden,
      opts: Array.from(document.querySelectorAll('.opt')).map(b => b.textContent),
      hour: hands().hour, minute: hands().minute
    });
    const out = {};

    // 第 1 题：先选错 3:30，再选 3:00
    opt('3:30').click(); await wait(40); out.q1wrong = snap();
    opt('3:00').click(); await wait(90); out.q2 = snap();

    // 第 2 题 6:30
    opt('6:30').click(); await wait(90); out.q3 = snap();
    // 第 3 题 9:15
    opt('9:15').click(); await wait(90); out.q4 = snap();
    // 第 4 题 11:45
    opt('11:45').click(); await wait(90); out.q5a = snap();
    // 第 5 题：等一会，指针应往回走（分针角度变化）
    await wait(170); out.q5b = snap();
    await wait(170); out.q5c = snap();
    // 第 5 题点选项：不该过关
    opt('8:20').click(); await wait(40); out.q5pick = snap();
    return out;
  })()`);

  chk(res.q1wrong.qno === '1' && res.q1wrong.score === '0' && res.q1wrong.say.includes('分针'), '第 1 题选错不前进，提示看分针', res.q1wrong.say);
  chk(res.q2.qno === '2' && res.q2.score === '1' && res.q2.hour === 'rotate(195.00 100 100)' && res.q2.minute === 'rotate(180.00 100 100)',
    '第 1 题答对 → 第 2 题 6:30（时针 195°、分针 180°）', JSON.stringify(res.q2));
  chk(res.q3.qno === '3' && res.q3.score === '2' && res.q3.hour === 'rotate(277.50 100 100)' && res.q3.minute === 'rotate(90.00 100 100)',
    '第 2 题答对 → 第 3 题 9:15（时针 277.5°、分针 90°）', JSON.stringify({ hour: res.q3.hour, minute: res.q3.minute }));
  chk(res.q4.qno === '4' && res.q4.score === '3' && res.q4.hour === 'rotate(352.50 100 100)' && res.q4.minute === 'rotate(270.00 100 100)',
    '第 3 题答对 → 第 4 题 11:45（时针 352.5°、分针 270°）', JSON.stringify({ hour: res.q4.hour, minute: res.q4.minute }));
  chk(res.q5a.qno === '5' && res.q5a.score === '4' && res.q5a.state === '倒着走' && res.q5a.stopHidden === false,
    '第 4 题答对 → 第 5 题，状态变「倒着走」，「它不走了」按钮出现', JSON.stringify({ qno: res.q5a.qno, score: res.q5a.score, state: res.q5a.state, stopHidden: res.q5a.stopHidden }));
  await p.shot('080-q5');

  chk(res.q5a.minute !== res.q5b.minute && res.q5b.minute !== res.q5c.minute, '第 5 题指针确实在动（分针角度连续变化）', JSON.stringify([res.q5a.minute, res.q5b.minute, res.q5c.minute]));
  chk(res.q5pick.qno === '5' && res.q5pick.score === '4' && res.q5pick.say.includes('往回走'), '第 5 题点任何时间都不算对，提示指针在往回走', res.q5pick.say);

  // 点「它不走了」→ 指针停住 → 结局
  const fin = await p.evaluate(`(async () => {
    const st = window.setTimeout, si = window.setInterval;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    window.setInterval = function (f, d) { return si(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    document.getElementById('stop').click();
    await wait(30);
    const h1 = document.getElementById('minuteHand').getAttribute('transform');
    await wait(120);
    const h2 = document.getElementById('minuteHand').getAttribute('transform');
    return {
      h1, h2,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      state: document.getElementById('state').textContent,
      frozen: document.getElementById('clock').classList.contains('frozen')
    };
  })()`);
  chk(fin.h1 === fin.h2, '点「它不走了」后指针定住不再动', fin.h1 + ' / ' + fin.h2);
  chk(fin.frozen && fin.state === '已停', '表盘冻结、状态「已停」', JSON.stringify({ frozen: fin.frozen, state: fin.state }));
  chk(fin.over && fin.title === '钟停了。时间没有。', '点「它不走了」→ 结局「钟停了。时间没有。」', JSON.stringify({ over: fin.over, title: fin.title }));
  chk(String(fin.stored).includes('FRAG-80'), '结局写入 FRAG-80', String(fin.stored));
  await sleep(120);
  await p.shot('080-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 080');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
