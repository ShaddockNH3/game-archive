// 068 猜数字 · 大 1：填 50 猜 7 次，它只会回「小了，小 1 / 大了，大 1」→ 出现「我认输」→ 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/068-guess-number/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`({
    rows: document.querySelectorAll('#history li').length,
    empty: !!document.querySelector('#history .empty'),
    count: document.getElementById('count').textContent,
    giveHidden: document.getElementById('giveUp').hidden,
    disabled: document.getElementById('guessBtn').disabled
  })`);
  chk(init.rows === 1 && init.empty && init.count === '0' && init.giveHidden && !init.disabled, '初始：0 次、空记录、没有认输按钮', JSON.stringify(init));
  await p.shot('068-start');

  // 空输入 / 越界不计数
  const bad = await p.evaluate(`(function(){
    var i = document.getElementById('guessInput'), b = document.getElementById('guessBtn');
    i.value = ''; b.click();
    var emptySay = document.getElementById('say').textContent;
    i.value = '150'; b.click();
    var bigSay = document.getElementById('say').textContent;
    return { count: document.getElementById('count').textContent, emptySay: emptySay, bigSay: bigSay, rows: document.querySelectorAll('#history li').length };
  })()`);
  chk(bad.count === '0' && bad.rows === 1 && bad.emptySay.includes('先填一个数'), '空输入被挡下，不消耗次数', JSON.stringify(bad));
  chk(bad.bigSay.includes('1 到 100'), '越界数字被挡下', bad.bigSay);

  // 交替猜 50 / 51 共 7 次：50 → 小了，小 1；51 → 大了，大 1
  const mid = await p.evaluate(`(function(){
    var i = document.getElementById('guessInput'), b = document.getElementById('guessBtn');
    var answers = [], rowsAfter = [];
    var seq = [50, 51, 50, 51, 50, 51, 50];
    for (var k = 0; k < seq.length; k++) {
      i.value = String(seq[k]);
      b.click();
      var last = document.querySelector('#history li:last-child');
      answers.push(last ? last.querySelector('.ans').textContent : '');
      rowsAfter.push(document.querySelectorAll('#history li').length);
      if (k === 2) window.__mid = { count: document.getElementById('count').textContent, giveHidden: document.getElementById('giveUp').hidden, disabled: b.disabled };
    }
    return {
      midInfo: window.__mid,
      answers: answers,
      rowsAfter: rowsAfter,
      count: document.getElementById('count').textContent,
      giveHidden: document.getElementById('giveUp').hidden,
      giveText: document.getElementById('giveUp').textContent.replace(/\\s+/g, ''),
      inputDisabled: i.disabled,
      btnDisabled: b.disabled,
      say: document.getElementById('say').textContent
    };
  })()`);
  chk(mid.midInfo.count === '3' && mid.midInfo.giveHidden && !mid.midInfo.disabled, '猜 3 次后仍可继续，认输按钮未出现', JSON.stringify(mid.midInfo));
  chk(mid.count === '7' && mid.rowsAfter[6] === 7, '猜满 7 次，记录 7 行', JSON.stringify({ count: mid.count, rows: mid.rowsAfter }));
  chk(mid.answers[0].includes('小了，小 1') && mid.answers[1].includes('大了，大 1') && mid.answers[6].includes('小了，小 1'), '50 回「小了，小 1」，51 回「大了，大 1」，交替矛盾', JSON.stringify(mid.answers));
  chk(!mid.giveHidden && mid.giveText === '我认输' && mid.inputDisabled && mid.btnDisabled, '第 7 次后出现「我认输」并锁住输入', JSON.stringify({ giveHidden: mid.giveHidden, giveText: mid.giveText, inputDisabled: mid.inputDisabled }));
  await p.shot('068-seven');

  // 点「我认输」
  await p.evaluate(`document.getElementById('giveUp').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('一直有一个答案'), '点「我认输」→ 结局「它一直有一个答案。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('是你没猜的那个数'), '结局文案点题：是你没猜的那个数', '');
  chk(String(end.stored).includes('FRAG-68'), '结局写入 FRAG-68', String(end.stored));
  await p.shot('068-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 068');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
