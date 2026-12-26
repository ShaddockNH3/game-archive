// 050 醒醒：4 层梦境（2 层钟倒走 / 3 层窗外没有街 / 4 层和第 1 层一模一样且标着第 1 层）→ 第 4 次睁眼后出现「再睡回去 / 这次真的醒」→ 结局「你睁开眼。」
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/050-wake-up/index.html', 1100, 920);
  await sleep(300);
  await p.shot('050-start');

  const init = await p.evaluate(`({
    layer: document.getElementById('layerTxt').textContent,
    clock: document.getElementById('clockTxt').textContent,
    room: document.getElementById('room').className,
    wakeTxt: document.getElementById('wakeTxt').textContent,
    btn: document.getElementById('wakeBtn').textContent,
    line: document.getElementById('stageLine').textContent,
    final: document.getElementById('final').classList.contains('on'),
    mainHidden: document.getElementById('main').classList.contains('hide')
  })`);
  chk(init.layer === '第 1 层' && init.clock === '07:00' && init.room === 'room l1' && init.wakeTxt === '已醒 0 次' && init.btn === '睁 眼' && !init.final && !init.mainHidden, '初始：第 1 层、07:00、已醒 0 次、主按钮「睁眼」', JSON.stringify({ layer: init.layer, clock: init.clock, wakeTxt: init.wakeTxt }));
  const line1 = init.line;

  // 第 1 次睁眼 → 第 2 层：钟倒走
  const l2 = await p.evaluate(`(function () {
    document.getElementById('wakeBtn').click();
    var hh = getComputedStyle(document.querySelector('.clock .hh')).animationName;
    return {
      layer: document.getElementById('layerTxt').textContent,
      clock: document.getElementById('clockTxt').textContent,
      room: document.getElementById('room').className,
      wakeTxt: document.getElementById('wakeTxt').textContent,
      line: document.getElementById('stageLine').textContent,
      handAnim: hh
    };
  })()`);
  chk(l2.layer === '第 2 层' && l2.room === 'room l2' && l2.wakeTxt === '已醒 1 次', '第 1 次睁眼 → 第 2 层', JSON.stringify({ layer: l2.layer, room: l2.room }));
  chk(l2.clock === '06:58' && l2.handAnim.indexOf('backH') >= 0 && l2.line.indexOf('往回走') >= 0, '第 2 层：钟面上的指针倒着走（06:58，动画 backH）', JSON.stringify({ clock: l2.clock, anim: l2.handAnim }));
  await sleep(200);
  await p.shot('050-l2');

  // 第 2 次睁眼 → 第 3 层：窗外没有街
  const l3 = await p.evaluate(`(function () {
    document.getElementById('wakeBtn').click();
    var sky = document.getElementById('room').querySelector('.sky');
    var bld = sky.querySelector('.bld');
    var bldDisp = getComputedStyle(bld).display;
    return {
      layer: document.getElementById('layerTxt').textContent,
      clock: document.getElementById('clockTxt').textContent,
      room: document.getElementById('room').className,
      wakeTxt: document.getElementById('wakeTxt').textContent,
      btn: document.getElementById('wakeBtn').textContent,
      line: document.getElementById('stageLine').textContent,
      bldDisp: bldDisp,
      skyBg: getComputedStyle(sky).backgroundImage
    };
  })()`);
  chk(l3.layer === '第 3 层' && l3.room === 'room l3' && l3.btn === '醒 醒' && l3.wakeTxt === '已醒 2 次', '第 2 次睁眼 → 第 3 层，主按钮变成「醒醒」', JSON.stringify({ layer: l3.layer, btn: l3.btn }));
  chk(l3.bldDisp === 'none' && l3.clock === '--:--' && l3.line.indexOf('没有街') >= 0 && l3.skyBg.indexOf('gradient') >= 0, '第 3 层：窗外没有街（楼群隐藏）、钟面成「— —」', JSON.stringify({ bld: l3.bldDisp, clock: l3.clock }));
  await sleep(200);
  await p.shot('050-l3');

  // 第 3 次睁眼 → 第 4 层：跟第 1 层一模一样，标着第 1 层
  const l4 = await p.evaluate(`(function () {
    document.getElementById('wakeBtn').click();
    return {
      layer: document.getElementById('layerTxt').textContent,
      clock: document.getElementById('clockTxt').textContent,
      room: document.getElementById('room').className,
      wakeTxt: document.getElementById('wakeTxt').textContent,
      btn: document.getElementById('wakeBtn').textContent,
      line: document.getElementById('stageLine').textContent,
      final: document.getElementById('final').classList.contains('on'),
      mainHidden: document.getElementById('main').classList.contains('hide'),
      log: document.getElementById('log').textContent
    };
  })()`);
  chk(l4.layer === '第 1 层' && l4.room === 'room l4' && l4.clock === '07:00' && l4.wakeTxt === '已醒 3 次', '第 3 次睁眼 → 第 4 层，却标着「第 1 层」、07:00', JSON.stringify({ layer: l4.layer, clock: l4.clock, wakeTxt: l4.wakeTxt }));
  chk(l4.line === line1 && l4.btn === init.btn, '第 4 层文案和按钮与第 1 层一模一样', l4.line);
  chk(!l4.final && !l4.mainHidden, '到第 4 层时终点按钮尚未出现', JSON.stringify({ final: l4.final }));
  await sleep(200);
  await p.shot('050-l4');

  // 第 4 次睁眼 → 出现「再睡回去 / 这次真的醒」
  const fourth = await p.evaluate(`(function () {
    document.getElementById('wakeBtn').click();
    return {
      wakeTxt: document.getElementById('wakeTxt').textContent,
      final: document.getElementById('final').classList.contains('on'),
      mainHidden: document.getElementById('main').classList.contains('hide'),
      again: document.getElementById('sleepBtn').textContent,
      real: document.getElementById('wakeRealBtn').textContent,
      line: document.getElementById('stageLine').textContent,
      overlay: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(fourth.final && fourth.mainHidden && fourth.wakeTxt === '已醒 4 次' && fourth.real === '这次真的醒' && fourth.again === '再睡回去' && !fourth.overlay, '第 4 次后出现「再睡回去 / 这次真的醒」两个按钮', JSON.stringify({ final: fourth.final, again: fourth.again, real: fourth.real }));
  chk(fourth.line.indexOf('第 4 次') >= 0 && fourth.line.indexOf('第 1 层') >= 0, '第 4 次提示：一切和第 1 层一模一样', fourth.line);
  await p.shot('050-final');

  // 选「这次真的醒」
  await p.evaluate(`document.getElementById('wakeRealBtn').click()`);
  await sleep(150);
  const end = await p.evaluate(`({
    on: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    desc: document.getElementById('endDesc').textContent,
    frag: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.on && end.title === '你睁开眼。', '选择后出现结局「你睁开眼。」', end.title);
  chk(end.desc.indexOf('天花板有点眼熟') >= 0, '结局文案：天花板有点眼熟', end.desc.slice(0, 24));
  chk(String(end.frag).includes('FRAG-50'), '写入 FRAG-50', String(end.frag));
  await p.shot('050-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 050');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
