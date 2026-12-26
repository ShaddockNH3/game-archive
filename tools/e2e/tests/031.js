// 031 切绳喂怪兽：每关按正确顺序剪绳（锚点平均值）→ 糖落进嘴里 → 5 关后怪兽闭嘴打嗝 → 点按钮 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
// 每关：锚点（与页面一致）、正确剪绳顺序、正确的最终落点、嘴的位置
const LV = [
  { ropes: [50], order: [0], xs: [50], mouth: '50' },
  { ropes: [20, 80], order: [1, 0], xs: [65, 65], mouth: '65' },
  { ropes: [15, 50, 85], order: [1, 2, 0], xs: [50, 67.5, 67.5], mouth: '67.5' },
  { ropes: [10, 40, 75], order: [1, 0, 2], xs: [45, 27.5, 27.5], mouth: '27.5' },
  { ropes: [20, 60, 90], order: [1, 2, 0], xs: [55, 72.5, 72.5], mouth: '72.5' }
];

async function waitEval(p, expr, timeout) {
  const t0 = Date.now();
  for (;;) {
    const v = await p.evaluate(expr);
    if (v) return v;
    if (Date.now() - t0 > (timeout || 3000)) return v;
    await sleep(40);
  }
}

async function cutRope(p, i) {
  await p.evaluate(`(function(){ var el = document.getElementById('rope-${i}'); el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); })()`);
}

const PHASE = `document.body.dataset.phase`;

(async () => {
  const p = await open(BASE + 'games/031-cut-rope/index.html', 1100, 920);
  await sleep(350);

  const init = await p.evaluate(`({
    lv: document.getElementById('lv').textContent,
    ropes: document.querySelectorAll('#ropes line.hit').length,
    candyX: document.getElementById('candyX').textContent,
    mouthX: document.getElementById('mouthX').textContent,
    gap: document.getElementById('rulerGap').textContent,
    phase: ${PHASE},
    askHidden: document.getElementById('ask').hidden,
    burpHidden: document.getElementById('burp').hidden,
    monster: !!document.getElementById('monster')
  })`);
  chk(init.lv === '1' && init.ropes === 1 && init.candyX === '50' && init.mouthX === '50' && init.gap === '0' && init.monster, '第 1 关：1 根绳、糖 50、嘴 50、怪兽在场', JSON.stringify(init));
  chk(init.phase === 'ready' && init.askHidden && init.burpHidden, '初始可剪绳，没有打嗝气泡和按钮', JSON.stringify({ phase: init.phase, askHidden: init.askHidden }));
  await p.shot('031-start');

  for (let k = 0; k < 5; k++) {
    const L = LV[k];
    const st = await p.evaluate(`({
      lv: document.getElementById('lv').textContent,
      ropes: document.querySelectorAll('#ropes line.hit').length,
      candyX: document.getElementById('candyX').textContent,
      mouthX: document.getElementById('mouthX').textContent,
      phase: ${PHASE}
    })`);
    chk(st.lv === String(k + 1) && st.ropes === L.ropes.length && st.candyX === '50' && st.mouthX === L.mouth && st.phase === 'ready',
      '进入第 ' + (k + 1) + ' 关：' + L.ropes.length + ' 根绳，嘴在 ' + L.mouth, JSON.stringify(st));

    // 第 2 关先故意剪错一次，验证「等了个空」→ 自动重来
    if (k === 1) {
      await cutRope(p, 0);
      await waitEval(p, `${PHASE} === 'ready'`, 3000);
      const swung = await p.evaluate(`({ candyX: document.getElementById('candyX').textContent, ropes: document.querySelectorAll('#ropes line.hit').length, msg: document.getElementById('msg').textContent })`);
      chk(swung.candyX === '35' && swung.ropes === 1, '剪错的第一根：糖荡到 35，只剩 1 根绳', JSON.stringify(swung));
      await cutRope(p, 1);
      const failOk = await waitEval(p, `${PHASE} === 'fail'`, 3000);
      const failed = await p.evaluate(`({ msg: document.getElementById('msg').textContent, status: document.getElementById('status').textContent, gap: document.getElementById('rulerGap').textContent })`);
      chk(!!failOk && failed.msg.indexOf('等了个空') >= 0 && failed.gap === '30', '顺序错了：糖落在 35，离嘴差 30 格，「等了个空」', JSON.stringify(failed));
      await p.shot('031-fail');
      await waitEval(p, `${PHASE} === 'ready' && document.querySelectorAll('#ropes line.hit').length === 2`, 4000);
      const again = await p.evaluate(`({ candyX: document.getElementById('candyX').textContent, ropes: document.querySelectorAll('#ropes line.hit').length, lv: document.getElementById('lv').textContent })`);
      chk(again.candyX === '50' && again.ropes === 2 && again.lv === '2', '掉偏后本关自动重置（糖回 50、绳子复原）', JSON.stringify(again));
    }

    // 按正确顺序剪
    for (let s = 0; s < L.order.length; s++) {
      const idx = L.order[s];
      const isLast = s === L.order.length - 1;
      await cutRope(p, idx);
      if (!isLast) {
        await waitEval(p, `${PHASE} === 'ready'`, 3000);
        const after = await p.evaluate(`({ candyX: document.getElementById('candyX').textContent, ropes: document.querySelectorAll('#ropes line.hit').length, msg: document.getElementById('msg').textContent })`);
        chk(after.candyX === String(L.xs[s]) && after.ropes === L.ropes.length - s - 1,
          '第 ' + (k + 1) + ' 关第 ' + (s + 1) + ' 剪：糖荡到 ' + L.xs[s] + '，剩 ' + (L.ropes.length - s - 1) + ' 根绳', JSON.stringify(after));
      } else {
        const eaten = await waitEval(p, `${PHASE} === 'eat'`, 3000);
        const eat = await p.evaluate(`({ msg: document.getElementById('msg').textContent, status: document.getElementById('status').textContent, chomp: document.getElementById('monster').classList.contains('chomp'), candyX: document.getElementById('candyX').textContent })`);
        chk(!!eaten && eat.chomp && eat.candyX === String(L.xs[s]) && eat.msg.indexOf('颗') >= 0,
          '第 ' + (k + 1) + ' 关：糖从 ' + L.xs[s] + ' 落进嘴里，怪兽合上嘴', JSON.stringify(eat));
        if (k === 0) await p.shot('031-eat');
      }
    }

    if (k < 4) {
      const nxt = await waitEval(p, `${PHASE} === 'ready' && document.getElementById('lv').textContent === '${k + 2}'`, 4000);
      chk(!!nxt, '第 ' + (k + 1) + ' 关吃完后自动进入第 ' + (k + 2) + ' 关', '');
    }
  }

  // 第 5 关之后：怪兽闭嘴打嗝
  const burpOk = await waitEval(p, `${PHASE} === 'burp' && !document.getElementById('burp').hidden`, 5000);
  await waitEval(p, `!document.getElementById('ask').hidden`, 3000);
  const burp = await p.evaluate(`({
    phase: ${PHASE},
    burpText: document.getElementById('burp').textContent,
    msg: document.getElementById('msg').textContent,
    status: document.getElementById('status').textContent,
    shut: document.getElementById('monster').classList.contains('shut'),
    chomp: document.getElementById('monster').classList.contains('chomp'),
    eyesClosed: getComputedStyle(document.querySelector('.eyesClosed')).display,
    eyesOpen: getComputedStyle(document.querySelector('.eyesOpen')).display,
    askHidden: document.getElementById('ask').hidden,
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(!!burpOk && burp.burpText.indexOf('嗝') >= 0 && burp.burpText.indexOf('就是嘴大') >= 0 && burp.burpText.indexOf('吃饱了') >= 0, '第 5 关后怪兽闭嘴打嗝：气泡「嗝——吃饱了。我也不是真饿，就是嘴大。」', burp.burpText);
  chk(burp.shut && burp.chomp && burp.eyesClosed !== 'none' && burp.eyesOpen === 'none' && burp.msg.indexOf('嘴大') >= 0, '怪兽闭眼闭嘴，文案写着「就是嘴大」', JSON.stringify({ shut: burp.shut, eyesClosed: burp.eyesClosed, eyesOpen: burp.eyesOpen }));
  chk(!burp.askHidden && !burp.over, '出现「问问它嘴有多大」，结局尚未打开', JSON.stringify({ askHidden: burp.askHidden, over: burp.over }));
  await p.shot('031-burp');

  await p.evaluate(`document.getElementById('ask').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    card: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.indexOf('就是嘴大') >= 0, '点按钮 → 结局「我也不是真饿，就是嘴大。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(String(end.stored).indexOf('FRAG-31') >= 0 && end.card.indexOf('FRAG-31') >= 0, '结局写入并显示 FRAG-31', String(end.stored));
  await p.shot('031-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 031');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
