// 095 看图猜成语：前 4 题选正确选项 → 第 5 题四个选项相同、选谁都判错 → 「看看差在哪个字」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/095-idiom-emoji/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function () {
    var opts = Array.prototype.slice.call(document.querySelectorAll('#opts .opt'));
    return {
      opts: opts.length,
      texts: opts.map(function (o) { return o.querySelector('.t').textContent; }),
      enabled: opts.filter(function (o) { return !o.disabled; }).length,
      qno: document.getElementById('qno').textContent,
      right: document.getElementById('right').textContent,
      emoji: document.getElementById('emoji').textContent,
      nextHidden: document.getElementById('next').hidden,
      verdict: document.getElementById('verdict').textContent
    };
  })()`);
  chk(init.opts === 4 && init.enabled === 4, '第 1 题 4 个可选选项', JSON.stringify({ opts: init.opts, enabled: init.enabled }));
  chk(init.texts.join('|') === '缘木求鱼|守株待兔|刻舟求剑|掩耳盗铃', '第 1 题选项正确渲染', init.texts.join('|'));
  chk(init.qno === '1' && init.right === '0' && init.emoji.indexOf('🐇') >= 0, '初始：第 1 题、答对 0、Emoji 题面已显示', JSON.stringify({ qno: init.qno, right: init.right, emoji: init.emoji }));
  chk(init.nextHidden === true, '作答前没有「下一题」按钮', String(init.nextHidden));
  await p.shot('095-start');

  // 第 1 题先点错：缘木求鱼（data-k=0），应判错且不推进
  const wrong = await p.evaluate(`(function () {
    document.querySelector('#opts .opt[data-k="0"]').click();
    var opts = Array.prototype.slice.call(document.querySelectorAll('#opts .opt'));
    return {
      qno: document.getElementById('qno').textContent,
      right: document.getElementById('right').textContent,
      verdict: document.getElementById('verdict').textContent,
      badK: opts.filter(function (o) { return o.classList.contains('bad'); }).map(function (o) { return o.dataset.k; }).join(','),
      nextHidden: document.getElementById('next').hidden,
      stillEnabled: opts.filter(function (o) { return !o.disabled; }).length
    };
  })()`);
  chk(wrong.badK === '0' && wrong.verdict.indexOf('不对') >= 0, '点错选项：标红并提示不对', JSON.stringify(wrong));
  chk(wrong.right === '0' && wrong.qno === '1' && wrong.nextHidden === true && wrong.stillEnabled === 3, '答错不推进、答对数不变、可重选', JSON.stringify({ right: wrong.right, qno: wrong.qno, stillEnabled: wrong.stillEnabled }));

  // 第 1 题改选正确：守株待兔（data-k=1）
  const q1 = await p.evaluate(`(function () {
    document.querySelector('#opts .opt[data-k="1"]').click();
    var opts = Array.prototype.slice.call(document.querySelectorAll('#opts .opt'));
    return {
      right: document.getElementById('right').textContent,
      verdict: document.getElementById('verdict').textContent,
      good: opts.filter(function (o) { return o.classList.contains('good'); }).length,
      openCount: opts.filter(function (o) { return !o.disabled; }).length,
      nextHidden: document.getElementById('next').hidden,
      nextText: document.getElementById('next').textContent
    };
  })()`);
  chk(q1.right === '1' && q1.good === 1 && q1.openCount === 1, '第 1 题答对：守株待兔，答对数 +1 并锁定其余选项', JSON.stringify(q1));
  chk(q1.verdict.indexOf('守株待兔') >= 0 && q1.nextHidden === false, '给出正确答案并出现「下一题」', JSON.stringify({ verdict: q1.verdict, nextHidden: q1.nextHidden }));

  // 第 2–4 题：选正确选项 → 下一题
  const flow = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var answers = [2, 2, 0];
    var seen = [];
    for (var i = 0; i < 3; i++) {
      document.getElementById('next').click();
      await wait(30);
      seen.push({
        qno: document.getElementById('qno').textContent,
        emoji: document.getElementById('emoji').textContent,
        opts: Array.prototype.map.call(document.querySelectorAll('#opts .opt .t'), function (t) { return t.textContent; }).join('|')
      });
      document.querySelector('#opts .opt[data-k="' + answers[i] + '"]').click();
      await wait(20);
      seen[seen.length - 1].verdict = document.getElementById('verdict').textContent;
      seen[seen.length - 1].right = document.getElementById('right').textContent;
    }
    return {
      seen: seen,
      qno: document.getElementById('qno').textContent,
      right: document.getElementById('right').textContent,
      nextText: document.getElementById('next').textContent
    };
  })()`);
  chk(flow.seen[0].qno === '2' && flow.seen[0].verdict.indexOf('画蛇添足') >= 0 && flow.seen[0].right === '2', '第 2 题：画蛇添足正确', JSON.stringify(flow.seen[0]));
  chk(flow.seen[1].qno === '3' && flow.seen[1].verdict.indexOf('一箭双雕') >= 0 && flow.seen[1].right === '3', '第 3 题：一箭双雕正确', JSON.stringify(flow.seen[1]));
  chk(flow.seen[2].qno === '4' && flow.seen[2].verdict.indexOf('对牛弹琴') >= 0 && flow.seen[2].right === '4', '第 4 题：对牛弹琴正确', JSON.stringify(flow.seen[2]));
  chk(flow.nextText.replace(/\s+/g, '').indexOf('最后一题') >= 0, '第 4 题答对后按钮变为「最后一题」', flow.nextText);

  // 进入第 5 题：四个选项必须一模一样
  const q5 = await p.evaluate(`(function () {
    document.getElementById('next').click();
    var texts = Array.prototype.map.call(document.querySelectorAll('#opts .opt .t'), function (t) { return t.textContent; });
    return {
      qno: document.getElementById('qno').textContent,
      right: document.getElementById('right').textContent,
      texts: texts,
      unique: texts.filter(function (v, i, a) { return a.indexOf(v) === i; }).length,
      allEnabled: Array.prototype.every.call(document.querySelectorAll('#opts .opt'), function (o) { return !o.disabled; }),
      emoji: document.getElementById('emoji').textContent,
      nextHidden: document.getElementById('next').hidden
    };
  })()`);
  chk(q5.qno === '5' && q5.right === '4', '进入第 5 题，已答对 4 题', JSON.stringify({ qno: q5.qno, right: q5.right }));
  chk(q5.texts.length === 4 && q5.unique === 1 && q5.texts[0] === '刻舟求剑', '第 5 题四个选项完全相同（刻舟求剑 ×4）', JSON.stringify(q5.texts));
  chk(q5.allEnabled === true && q5.nextHidden === true, '第 5 题四个选项都可点，尚无下一题按钮', JSON.stringify({ allEnabled: q5.allEnabled, nextHidden: q5.nextHidden }));
  await p.shot('095-q5');

  // 点任意选项 → 判错（差一个字）
  const finalPick = await p.evaluate(`(function () {
    document.querySelector('#opts .opt[data-k="2"]').click();
    var opts = Array.prototype.slice.call(document.querySelectorAll('#opts .opt'));
    return {
      verdict: document.getElementById('verdict').textContent,
      bad: opts.filter(function (o) { return o.classList.contains('bad'); }).length,
      right: document.getElementById('right').textContent,
      status: document.getElementById('status').textContent,
      nextHidden: document.getElementById('next').hidden,
      nextText: document.getElementById('next').textContent
    };
  })()`);
  chk(finalPick.verdict.indexOf('回答错误') >= 0 && finalPick.bad === 1, '第 5 题点任一选项都判错', finalPick.verdict);
  chk(finalPick.verdict.indexOf('正确答案：刻舟求剑') >= 0 && finalPick.verdict.indexOf('你选的：刻舟求剑') >= 0, '正确答案与所选答案文字完全相同，仍判错', finalPick.verdict);
  chk(finalPick.right === '4' && finalPick.nextHidden === false && finalPick.nextText.indexOf('差') >= 0, '答对数停在 4，出现「看看差在哪个字」按钮', JSON.stringify({ right: finalPick.right, nextText: finalPick.nextText }));

  // 点按钮 → 结局
  await p.evaluate(`document.getElementById('next').click()`);
  await sleep(200);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over, '点「看看差在哪个字」后出现结局 overlay', String(end.over));
  chk(end.title.indexOf('差一个字') >= 0 && end.title.indexOf('不算对') >= 0, '结局标题「差一个字，它就不算对。」', end.title);
  chk(String(end.stored).includes('FRAG-95'), '结局写入 FRAG-95', String(end.stored));
  await p.shot('095-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 095');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
