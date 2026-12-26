// 103 像素上色 · 隐藏的编号：按数字涂完 100 格 → 显出「108」→ 点揭示按钮 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/103-pixel-color/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    px: document.querySelectorAll('.px').length,
    done0: document.querySelectorAll('.px.done').length,
    count: document.getElementById('count').textContent,
    revealHidden: document.getElementById('reveal').hidden,
    legend: document.querySelectorAll('.legend span').length,
    v1: document.querySelectorAll('.px[data-v="1"]').length,
    v2: document.querySelectorAll('.px[data-v="2"]').length,
    v3: document.querySelectorAll('.px[data-v="3"]').length,
    v4: document.querySelectorAll('.px[data-v="4"]').length,
    first: document.querySelector('.px').dataset.v
  })`);
  chk(init.px === 100 && init.done0 === 0 && init.count === '0', '初始：10×10 共 100 格，全部未上色', JSON.stringify({ px: init.px, done: init.done0 }));
  chk(init.v1 + init.v2 + init.v3 + init.v4 === 100 && init.v1 > 0 && init.v2 > 0 && init.v3 > 0 && init.v4 > 0, '四种数字色都有分布', JSON.stringify({ v1: init.v1, v2: init.v2, v3: init.v3, v4: init.v4 }));
  chk(init.legend === 4 && init.revealHidden, '图例 4 项，揭示按钮初始隐藏', JSON.stringify({ legend: init.legend }));
  await p.shot('103-start');

  // 点 1 号格自动上色为对应数字色；点 30 格后进度与文案更新
  await p.evaluate(`window.__first = document.querySelector('.px:not(.done)'); window.__first.click();`);
  await sleep(320);
  const one = await p.evaluate(`({
    cls: window.__first.className,
    want: window.__first.dataset.v,
    bg: getComputedStyle(window.__first).backgroundColor
  })`);
  chk(one.cls.includes('done') && one.cls.includes('c' + one.want) && one.bg !== 'rgb(19, 25, 36)', '点 1 号格自动涂成对应颜色', JSON.stringify(one));
  const mid = await p.evaluate(`(() => {
    Array.from(document.querySelectorAll('.px:not(.done)')).slice(0, 29).forEach(e => e.click());
    return {
      count: document.getElementById('count').textContent,
      left: document.getElementById('left').textContent,
      done: document.querySelectorAll('.px.done').length,
      say: document.getElementById('say').textContent
    };
  })()`);
  chk(mid.count === '30' && mid.left === '70' && mid.done === 30, '涂 30 格：已上色 30 / 还剩 70', JSON.stringify({ count: mid.count, left: mid.left, done: mid.done }));
  await p.shot('103-mid');

  // 涂到 50 格时有阶段性文案
  const half = await p.evaluate(`(() => {
    Array.from(document.querySelectorAll('.px:not(.done)')).slice(0, 20).forEach(e => e.click());
    return { count: document.getElementById('count').textContent, say: document.getElementById('say').textContent };
  })()`);
  chk(half.count === '50' && half.say.includes('一半'), '涂到 50 格出现阶段文案', half.say);

  // 涂完全部 → 显出 108 → 点击揭示
  const doneAll = await p.evaluate(`(() => {
    document.querySelectorAll('.px:not(.done)').forEach(e => e.click());
    return {
      count: document.getElementById('count').textContent,
      left: document.getElementById('left').textContent,
      done: document.querySelectorAll('.px.done').length,
      complete: document.getElementById('art').classList.contains('complete'),
      revealHidden: document.getElementById('reveal').hidden,
      revealText: document.getElementById('reveal').textContent,
      say: document.getElementById('say').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(doneAll.count === '100' && doneAll.done === 100 && doneAll.left === '0', '100 格全部涂完', JSON.stringify({ count: doneAll.count, done: doneAll.done }));
  chk(doneAll.complete && !doneAll.revealHidden && doneAll.revealText.includes('108'), '图案完成：显出「108」与揭示按钮', JSON.stringify({ complete: doneAll.complete, text: doneAll.revealText }));
  chk(!doneAll.over, '涂完最后格不会直接跳过揭晓', String(doneAll.over));
  await sleep(400);
  await p.shot('103-revealed');

  await p.evaluate(`document.getElementById('reveal').click()`);
  await sleep(220);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('编号'), '点「这画的是 108？」→ 结局', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('108') && end.frag.includes('FRAG-103') && String(end.stored).includes('FRAG-103'), '结局提到 108，写入 FRAG-103', end.frag + ' | ' + end.stored);
  await p.shot('103-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 103');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
