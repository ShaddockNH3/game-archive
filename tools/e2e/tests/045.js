// 045 镜子慢半拍：前 6 次动作，镜中影子晚 0.8s 才跟上；第 7 次它先动并回头看你 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/045-mirror-lag/index.html', 1100, 920);
  await sleep(300);
  await p.shot('045-start');

  const init = await p.evaluate(`({
    acts: document.querySelectorAll('#acts .act').length,
    disabled: document.querySelectorAll('#acts .act:disabled').length,
    sync: document.getElementById('syncTxt').textContent,
    lag: document.getElementById('lagTxt').textContent,
    youCls: document.getElementById('youFig').className,
    mirCls: document.getElementById('mirFig').className,
    overlay: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(init.acts === 5 && init.disabled === 0 && init.sync === '同步 0 次' && init.lag === '0.80 s' && init.youCls === 'fig' && init.mirCls === 'fig refl' && !init.overlay, '初始：5 个动作、同步 0 次、延迟 0.80s、两侧静止', JSON.stringify(init));

  // 第 1 次：不压缩计时器，实测「你动 → 镜子还没动 → 约 0.8s 后才跟上」
  const first = await p.evaluate(`(function () {
    document.getElementById('act-raise').click();
    return {
      you: document.getElementById('youFig').classList.contains('raise'),
      mir: document.getElementById('mirFig').classList.contains('raise'),
      mirState: document.getElementById('mirState').textContent,
      disabled: document.querySelectorAll('#acts .act:disabled').length
    };
  })()`);
  chk(first.you && !first.mir && first.disabled === 5, '第 1 次：你举起手，镜子当下还没动（按钮暂锁）', JSON.stringify(first));
  await sleep(450);
  const half = await p.evaluate(`({ mir: document.getElementById('mirFig').classList.contains('raise'), sync: document.getElementById('syncTxt').textContent })`);
  chk(!half.mir && half.sync === '同步 0 次', '0.45s 时镜子里的人仍没动', JSON.stringify(half));
  await sleep(1050);
  const lagged = await p.evaluate(`({
    mir: document.getElementById('mirFig').classList.contains('raise'),
    mirState: document.getElementById('mirState').textContent,
    sync: document.getElementById('syncTxt').textContent,
    disabled: document.querySelectorAll('#acts .act:disabled').length
  })`);
  chk(lagged.mir && lagged.sync === '同步 1 次' && lagged.disabled === 0, '0.8s 后镜子才跟上，记 1 次同步', JSON.stringify(lagged));
  await p.shot('045-lag');

  // 压缩页面计时器，再做 5 次（累计 6 次同步）
  await p.evaluate(`(function(){
    var st = window.setTimeout, si = window.setInterval;
    window.__ost = st; window.__osi = si;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 10)); };
    window.setInterval = function (f, d) { return si(f, Math.min(d || 0, 12)); };
  })()`);
  const six = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var seq = ['nod', 'blink', 'wave', 'back', 'raise'];
    var seen = [];
    for (var i = 0; i < seq.length; i++) {
      for (var k = 0; k < 300 && document.querySelector('#acts .act:disabled'); k++) await wait(5);
      document.getElementById('act-' + seq[i]).click();
      var youNow = document.getElementById('youFig').classList.contains(seq[i]);
      var mirNow = document.getElementById('mirFig').classList.contains(seq[i]);
      seen.push({ a: seq[i], youNow: youNow, mirNow: mirNow });
      await wait(16);
    }
    for (var k2 = 0; k2 < 300 && document.querySelector('#acts .act:disabled'); k2++) await wait(5);
    await wait(10);
    return {
      seen: seen,
      sync: document.getElementById('syncTxt').textContent,
      attempt: document.getElementById('attemptTxt').textContent,
      disabled: document.querySelectorAll('#acts .act:disabled').length,
      overlay: document.getElementById('overlay').classList.contains('on'),
      hint: document.getElementById('hint').textContent
    };
  })()`);
  chk(six.seen.every((s) => s.youNow && !s.mirNow), '第 2–6 次：每次都先你动，镜子当下都没跟上', JSON.stringify(six.seen.map((s) => s.a + ':' + s.mirNow)));
  chk(six.sync === '同步 6 次' && six.disabled === 0 && !six.overlay, '6 次做完：同步 6 次，尚未结局', JSON.stringify({ sync: six.sync, disabled: six.disabled, overlay: six.overlay }));
  chk(six.hint.indexOf('6 次') >= 0, '第 6 次后提示「你已经试了 6 次」', six.hint);
  await p.shot('045-six');

  // 第 7 次：恢复真实计时，镜子里的人先动（0 延迟）并回头看你
  const seventh = await p.evaluate(`(function () {
    window.setTimeout = window.__ost; window.setInterval = window.__osi;
    document.getElementById('act-blink').click();
    return {
      mirBlink: document.getElementById('mirFig').classList.contains('blink'),
      mirLook: document.getElementById('mirFig').classList.contains('look'),
      youBlink: document.getElementById('youFig').classList.contains('blink'),
      mirState: document.getElementById('mirState').textContent,
      lag: document.getElementById('lagTxt').textContent,
      wake: document.getElementById('mirrorPane').classList.contains('wake'),
      attempt: document.getElementById('attemptTxt').textContent
    };
  })()`);
  chk(seventh.mirBlink && seventh.mirLook && !seventh.youBlink, '第 7 次：镜子里的人 0 延迟先动，你没来得及动', JSON.stringify(seventh));
  chk(seventh.mirState === '它先动了' && seventh.lag === '0.00 s' && seventh.wake, '镜面显示「它先动了」、延迟 0.00s（并回头看你）', JSON.stringify({ mirState: seventh.mirState, lag: seventh.lag, wake: seventh.wake }));
  await sleep(550);
  await p.shot('045-seven');
  await sleep(1300);

  const end = await p.evaluate(`({
    on: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    desc: document.getElementById('endDesc').textContent,
    frag: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.on && end.title === '它先动了。', '第 7 次后出现结局「它先动了。」', end.title);
  chk(end.desc.indexOf('转过头') >= 0 && end.desc.indexOf('玻璃') >= 0, '结局文案：镜子里的你转过头看你', end.desc.slice(0, 30));
  chk(String(end.frag).includes('FRAG-45'), '写入 FRAG-45', String(end.frag));
  await p.shot('045-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 045');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
