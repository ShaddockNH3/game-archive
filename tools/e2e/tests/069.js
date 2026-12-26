// 069 算 24 点 · 永远差一点：前三题各选一个选项 →「不是 24」→ 下一题；第 4 题四张「你」→ 点「放弃」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/069-twenty-four/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`({
    qno: document.getElementById('qno').textContent,
    cards: Array.prototype.map.call(document.querySelectorAll('#cards .pcard'), function (c) { return c.textContent; }),
    opts: document.querySelectorAll('#opts .opt').length,
    nextHidden: document.getElementById('nextQ').hidden,
    giveHidden: document.getElementById('giveUp').hidden
  })`);
  chk(init.qno === '1' && init.cards.join(',') === '3,3,7,7' && init.opts === 4, '初始：第 1 题，牌面 3/3/7/7，4 个选项', JSON.stringify(init));
  chk(init.nextHidden && init.giveHidden, '初始：没有「下一题」也没有「放弃」', JSON.stringify({ nextHidden: init.nextHidden, giveHidden: init.giveHidden }));
  await p.shot('069-start');

  // 三题：每题点一个选项 → 显示「不是 24」→ 出现「下一题」→ 点进下一题
  const res = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const picks = [3, 3, 2];
    const expect = ['= 20，不是 24', '= 16，不是 24', '= 25，不是 24'];
    const steps = [];
    for (let q = 0; q < 3; q++) {
      const opts = document.querySelectorAll('#opts .opt');
      const before = { qno: document.getElementById('qno').textContent, cards: Array.prototype.map.call(document.querySelectorAll('#cards .pcard'), c => c.textContent).join(' ') };
      opts[picks[q]].click();
      const afterPick = {
        res: opts[picks[q]].querySelector('.res') ? opts[picks[q]].querySelector('.res').textContent : '',
        picked: opts[picks[q]].classList.contains('picked'),
        othersDisabled: [0, 1, 2, 3].filter(i => i !== picks[q]).every(i => opts[i].disabled),
        lockedPickStillSame: (opts[0].click(), opts[0].querySelector('.res') === null),
        nextShown: !document.getElementById('nextQ').hidden,
        giveHidden: document.getElementById('giveUp').hidden,
        say: document.getElementById('say').textContent
      };
      steps.push({ before, afterPick, expect: expect[q] });
      document.getElementById('nextQ').click();
      await wait(30);
      steps[steps.length - 1].nextQno = document.getElementById('qno').textContent;
    }
    return {
      steps,
      cardsNow: Array.prototype.map.call(document.querySelectorAll('#cards .pcard'), c => c.textContent),
      youCards: document.querySelectorAll('#cards .pcard.you').length,
      giveHidden: document.getElementById('giveUp').hidden,
      nextHidden: document.getElementById('nextQ').hidden,
      say: document.getElementById('say').textContent
    };
  })()`);

  res.steps.forEach((s, q) => {
    chk(s.before.qno === String(q + 1), '第 ' + (q + 1) + ' 题开场', JSON.stringify(s.before));
    chk(s.afterPick.res === s.expect && s.afterPick.picked, '第 ' + (q + 1) + ' 题选项结果：' + s.expect, JSON.stringify(s.afterPick.res));
    chk(s.afterPick.othersDisabled && s.afterPick.lockedPickStillSame, '第 ' + (q + 1) + ' 题选定后其余选项锁住，重复点无效', JSON.stringify({ othersDisabled: s.afterPick.othersDisabled, locked: s.afterPick.lockedPickStillSame }));
    chk(s.afterPick.nextShown && s.afterPick.giveHidden, '第 ' + (q + 1) + ' 题出现「下一题」，且没有「放弃」', JSON.stringify({ nextShown: s.afterPick.nextShown, giveHidden: s.afterPick.giveHidden }));
    chk(s.nextQno === String(q + 2), '点「下一题」进入第 ' + (q + 2) + ' 题', s.nextQno);
  });
  chk(res.youCards === 4 && res.cardsNow.join('') === '你你你你', '第 4 题四张牌全是「你」', JSON.stringify(res.cardsNow));
  chk(!res.giveHidden && res.nextHidden, '第 4 题只有「放弃」，没有下一题', JSON.stringify({ giveHidden: res.giveHidden, nextHidden: res.nextHidden }));
  await p.shot('069-q4');

  // 第 4 题先点一个选项看看：也算不出 24
  const q4 = await p.evaluate(`(function(){
    var o = document.querySelectorAll('#opts .opt')[0];
    o.click();
    return {
      res: o.querySelector('.res') ? o.querySelector('.res').textContent : '',
      giveHidden: document.getElementById('giveUp').hidden,
      say: document.getElementById('say').textContent
    };
  })()`);
  chk(q4.res === '= 你，不是 24' && q4.giveHidden === false, '第 4 题选项结果「= 你，不是 24」，「放弃」仍在', JSON.stringify(q4));

  // 点「放弃」
  await p.evaluate(`document.getElementById('giveUp').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('放弃'), '点「放弃」→ 结局「第四题，答案是「放弃」。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('铁律：先拿去和别的东西算'), '结局点题：铁律：先拿去和别的东西算', '');
  chk(String(end.stored).includes('FRAG-69'), '结局写入 FRAG-69', String(end.stored));
  await p.shot('069-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 069');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
