// 046 第十三个月：翻完 12 个月 → 第 13 页出现 32 号 → 点 32 号 → 结局「13 月 32 日，你终于到了今天。」
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/046-month-13/index.html', 1100, 920);
  await sleep(300);
  await p.shot('046-start');

  const init = await p.evaluate(`({
    m: document.getElementById('mName').textContent,
    days: document.querySelectorAll('#grid .day[data-d]').length,
    d32: !!document.querySelector('#grid .day[data-d="32"]'),
    prog: document.getElementById('progTxt').textContent,
    next: document.getElementById('nextBtn').textContent,
    thirteen: document.getElementById('cal').classList.contains('thirteen'),
    note: document.getElementById('note').textContent
  })`);
  chk(init.m === '1 月' && init.days === 31 && !init.d32 && init.prog === '已翻 1 / 12 个月' && !init.thirteen, '初始：1 月、31 天、已翻 1 / 12', JSON.stringify({ m: init.m, days: init.days, prog: init.prog }));

  // 逐月翻页：2 月 28 天；一直翻到 12 月
  const flip = await p.evaluate(`(function () {
    var btn = document.getElementById('nextBtn');
    var out = [];
    for (var i = 2; i <= 12; i++) {
      btn.click();
      var d = document.querySelectorAll('#grid .day[data-d]').length;
      out.push({ m: document.getElementById('mName').textContent, days: d });
    }
    return {
      out: out,
      prog: document.getElementById('progTxt').textContent,
      next: document.getElementById('nextBtn').textContent,
      note: document.getElementById('note').textContent,
      thirteen: document.getElementById('cal').classList.contains('thirteen'),
      d32: !!document.querySelector('#grid .day[data-d="32"]')
    };
  })()`);
  chk(flip.out.length === 11 && flip.out[0].m === '2 月' && flip.out[0].days === 28 && flip.out[10].m === '12 月', '2 月 28 天，逐月翻到 12 月', JSON.stringify(flip.out.map((x) => x.m + ':' + x.days)));
  chk(flip.prog === '已翻 12 / 12 个月' && flip.note.indexOf('往下看') >= 0, '12 月：已翻 12 / 12，页脚提示「忌：往下看」', flip.note);
  chk(!flip.thirteen && !flip.d32, '12 月时还没有 13 月与 32 号', JSON.stringify({ thirteen: flip.thirteen, d32: flip.d32 }));
  await p.shot('046-dec');

  // 再翻一页 → 13 月、32 天
  await p.evaluate(`document.getElementById('nextBtn').click()`);
  await sleep(150);
  const m13 = await p.evaluate(`({
    m: document.getElementById('mName').textContent,
    days: document.querySelectorAll('#grid .day[data-d]').length,
    d32: !!document.querySelector('#grid .day[data-d="32"]'),
    d32today: document.querySelector('#grid .day[data-d="32"]').classList.contains('today'),
    thirteen: document.getElementById('cal').classList.contains('thirteen'),
    prog: document.getElementById('progTxt').textContent,
    flip: document.getElementById('flipTxt').textContent,
    log: document.getElementById('log').textContent
  })`);
  chk(m13.m === '13 月' && m13.days === 32 && m13.d32 && m13.d32today, '再翻一页 → 出现「13 月」，日期排到 32 号（32 号标着今天）', JSON.stringify({ m: m13.m, days: m13.days, today: m13.d32today }));
  chk(m13.thirteen && m13.log.indexOf('32') >= 0, '日历进入 13 月状态，日志提到 32', m13.log.slice(-42));
  await p.shot('046-thirteen');

  // 点普通日期不结束
  const tap = await p.evaluate(`(function () {
    document.querySelector('#grid .day[data-d="15"]').click();
    return { overlay: document.getElementById('overlay').classList.contains('on'), log: document.getElementById('log').textContent };
  })()`);
  chk(!tap.overlay && tap.log.indexOf('13 月 15 日') >= 0, '点 13 月 15 日：只有一句提示，不结束', tap.log.slice(-16));

  // 点 32 号 → 结局
  await p.evaluate(`document.querySelector('#grid .day[data-d="32"]').click()`);
  const end = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    for (var k = 0; k < 300 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(30);
    return {
      on: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      desc: document.getElementById('endDesc').textContent,
      frag: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(end.on && end.title === '13 月 32 日，你终于到了今天。', '点 32 号 → 结局「13 月 32 日，你终于到了今天。」', end.title);
  chk(end.desc.indexOf('13 月 32 日') >= 0 && end.desc.indexOf('今天') >= 0, '结局文案提到 13 月 32 日', end.desc.slice(0, 30));
  chk(String(end.frag).includes('FRAG-46'), '写入 FRAG-46', String(end.frag));
  await p.shot('046-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 046');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
