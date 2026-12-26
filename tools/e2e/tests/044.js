// 044 夜班守则：按守则接待 5 位客人（选错会红字提示、可重选）→ 老板出现翻到守则背面 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/044-store-rules/index.html', 1100, 920);
  await sleep(300);
  await p.shot('044-start');

  const init = await p.evaluate(`({
    rules: document.querySelectorAll('#rules .rule[data-r]').length,
    caseNo: document.getElementById('caseNo').textContent,
    opts: document.querySelectorAll('#opts .opt').length,
    shift: document.getElementById('shiftTxt').textContent,
    hl: document.querySelectorAll('#rules .rule.hl').length
  })`);
  chk(init.rules === 4 && init.caseNo === '客人 1 / 5' && init.opts === 2 && init.shift === '夜班 · 客人 0 / 5', '初始：4 条守则、客人 1 / 5、2 个选项', JSON.stringify(init));
  chk(init.hl === 1, '当前客人对应守则高亮 1 条', String(init.hl));

  // 压缩页面计时器
  await p.evaluate(`(function(){
    var st = window.setTimeout, si = window.setInterval;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 10)); };
    window.setInterval = function (f, d) { return si(f, Math.min(d || 0, 12)); };
  })()`);

  // 第 1 位：先故意选错 → 红字提示、可重选
  const wrong = await p.evaluate(`(function(){
    document.querySelector('#opts .opt[data-i="0"]').click();
    return {
      fbCls: document.getElementById('fb').className,
      fb: document.getElementById('fb').textContent,
      caseNo: document.getElementById('caseNo').textContent,
      disabled: document.querySelector('#opts .opt[data-i="1"]').disabled,
      dots: document.querySelectorAll('#dots i.done').length
    };
  })()`);
  chk(wrong.fbCls.indexOf('err') >= 0 && wrong.fb.indexOf('守则一') >= 0, '选错：红字提示引用守则一', wrong.fb.slice(0, 30));
  chk(wrong.caseNo === '客人 1 / 5' && !wrong.disabled && wrong.dots === 0, '选错不判死：客人不变、选项仍可重选', JSON.stringify({ caseNo: wrong.caseNo, disabled: wrong.disabled, dots: wrong.dots }));

  const CORRECT = [1, 1, 1, 1, 1];
  const flow = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var correct = ${JSON.stringify(CORRECT)};
    var log = [];
    for (var i = 0; i < 5; i++) {
      for (var k = 0; k < 400 && document.getElementById('caseNo').textContent.indexOf('客人 ' + (i + 1) + ' / 5') < 0; k++) await wait(6);
      var before = document.getElementById('caseNo').textContent;
      var btn = document.querySelector('#opts .opt[data-i="' + correct[i] + '"]');
      if (!btn) { log.push('第 ' + (i + 1) + ' 位没有可点的正确选项'); break; }
      btn.click();
      log.push({
        i: i + 1,
        before: before,
        fbOk: document.getElementById('fb').className.indexOf('ok') >= 0,
        fb: document.getElementById('fb').textContent.slice(0, 18),
        dots: document.querySelectorAll('#dots i.done').length
      });
      await wait(16);
    }
    // 等老板出现
    for (var k2 = 0; k2 < 500 && !document.querySelector('#opts .opt[data-k="boss"]'); k2++) await wait(6);
    return {
      log: log,
      caseNo: document.getElementById('caseNo').textContent,
      shift: document.getElementById('shiftTxt').textContent,
      boss: !!document.querySelector('#opts .opt[data-k="boss"]'),
      bossText: document.getElementById('caseText').textContent,
      dots: document.querySelectorAll('#dots i.done').length,
      rule5: !!document.getElementById('rule5')
    };
  })()`);
  chk(flow.log.length === 5 && flow.log.every((r) => r.fbOk), '5 位客人都按守则答对（每次都有绿色反馈）', JSON.stringify(flow.log.map((r) => r.dots)));
  chk(flow.caseNo === '交接' && flow.boss && flow.bossText.indexOf('守则') >= 0, '5 位客人处理完 → 老板出现，递来守则背面', JSON.stringify({ caseNo: flow.caseNo, boss: flow.boss }));
  chk(flow.dots === 5 && !flow.rule5, '进度 5 / 5，第五条守则尚未翻开', JSON.stringify({ dots: flow.dots, rule5: flow.rule5 }));
  await sleep(200);
  await p.shot('044-boss');

  await p.evaluate(`document.querySelector('#opts .opt[data-k="boss"]').click()`);
  const end = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    for (var k = 0; k < 400 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(6);
    var r5 = document.getElementById('rule5');
    return {
      on: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      desc: document.getElementById('endDesc').textContent,
      rule5: r5 ? r5.textContent : '',
      frag: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(end.rule5.indexOf('下一任夜班店员') >= 0, '守则翻到背面：出现第五条「看完的人成为下一任夜班店员」', end.rule5);
  chk(end.on && end.title === '夜班交接完成。', '出现结局「夜班交接完成。」', end.title);
  chk(end.desc.indexOf('下一任夜班店员') >= 0, '结局文案点明守则最后一条', end.desc.slice(0, 34));
  chk(String(end.frag).includes('FRAG-44'), '写入 FRAG-44', String(end.frag));
  await p.shot('044-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 044');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
