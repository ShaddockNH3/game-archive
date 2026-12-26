// 043 深夜电梯：坐 3 次电梯 → 面板多出不亮的「19」→ 按下 19 → 门开、门外站着另一个你 → 选「走进去」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/043-elevator-19/index.html', 1100, 920);
  await sleep(300);
  await p.shot('043-start');

  const init = await p.evaluate(`({
    disp: document.getElementById('disp').textContent,
    floors: document.querySelectorAll('#floors .fbtn:not(.f19)').length,
    f19Display: getComputedStyle(document.getElementById('floor19')).display,
    opts: document.getElementById('opts').classList.contains('on'),
    cur: document.querySelectorAll('#floors .fbtn.cur').length
  })`);
  chk(init.disp === '1' && init.floors === 18 && init.f19Display === 'none' && !init.opts, '初始：显示 1 层、18 个楼层按钮、19 不出现、无选项', JSON.stringify(init));

  // 压缩页面内的计时器
  await p.evaluate(`(function(){
    var st = window.setTimeout, si = window.setInterval;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 10)); };
    window.setInterval = function (f, d) { return si(f, Math.min(d || 0, 12)); };
  })()`);

  // 按当前楼层：只有提示，不启动
  const same = await p.evaluate(`(function(){
    document.querySelector('.fbtn[data-n="1"]').click();
    return { log: document.getElementById('log').textContent, disp: document.getElementById('disp').textContent };
  })()`);
  chk(same.disp === '1' && same.log.includes('已经在这层'), '按当前楼层只提示、不运行', same.log.slice(-24));

  // 正常乘梯 3 次：4 → 9 → 15
  const rides = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var pressed = [];
    var ids = [4, 9, 15];
    for (var i = 0; i < ids.length; i++) {
      var n = ids[i];
      for (var k = 0; k < 400 && document.querySelector('.fbtn[data-n="4"]').disabled; k++) await wait(5);
      document.querySelector('.fbtn[data-n="' + n + '"]').click();
      pressed.push(n);
      await wait(15);
      var moving = document.getElementById('stateTxt').textContent;
      if (i === 0 && moving.indexOf('关') < 0 && moving.indexOf('运行') < 0) await wait(15);
    }
    for (var k2 = 0; k2 < 600 && document.querySelector('.fbtn[data-n="4"]').disabled; k2++) await wait(5);
    await wait(30);
    return {
      pressed: pressed,
      disp: document.getElementById('disp').textContent,
      rides: document.getElementById('rideTxt').textContent,
      f19Shown: document.getElementById('floor19').classList.contains('show'),
      f19Disabled: document.getElementById('floor19').disabled,
      log: document.getElementById('log').textContent
    };
  })()`);
  chk(rides.rides === '乘梯 3 次' && rides.disp === '15', '正常乘梯 3 次（4 → 9 → 15 层）', JSON.stringify({ rides: rides.rides, disp: rides.disp }));
  chk(rides.f19Shown && !rides.f19Disabled, '第 3 次乘梯后，面板多出不亮的「19」按钮', JSON.stringify({ shown: rides.f19Shown, disabled: rides.f19Disabled }));
  chk(rides.log.includes('19'), '日志提示多出 19 按钮', rides.log.slice(-40));
  await p.shot('043-19');

  // 按下 19
  await p.evaluate(`document.getElementById('floor19').click()`);
  const at19 = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    for (var k = 0; k < 400 && !document.getElementById('opts').classList.contains('on'); k++) await wait(8);
    await wait(30);
    return {
      opts: document.getElementById('opts').classList.contains('on'),
      disp: document.getElementById('disp').textContent,
      open: document.getElementById('doors').classList.contains('open'),
      nineteen: document.getElementById('doors').classList.contains('nineteen'),
      log: document.getElementById('log').textContent
    };
  })()`);
  chk(at19.opts, '按 19 后出现「走进去 / 关门」两个选项', JSON.stringify({ opts: at19.opts }));
  chk(at19.disp === '19' && at19.open && at19.nineteen, '电梯停在 19 层，门开着，门外站着另一个你', JSON.stringify({ disp: at19.disp, open: at19.open, nineteen: at19.nineteen }));
  chk(at19.log.includes('一模一样'), '文案点明门外的人和你一模一样', at19.log.slice(-30));
  await sleep(750);
  await p.shot('043-mid');

  // 选「走进去」
  await p.evaluate(`document.getElementById('optIn').click()`);
  const end = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    for (var k = 0; k < 300 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(8);
    return {
      on: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      desc: document.getElementById('endDesc').textContent,
      frag: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(end.on && end.title === '19 层到了。', '选择后出现结局「19 层到了。」', end.title);
  chk(end.desc.length > 30 && end.desc.includes('19 层'), '结局文案完整', end.desc.slice(0, 24));
  chk(String(end.frag).includes('FRAG-43'), '写入 FRAG-43', String(end.frag));
  await p.shot('043-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 043');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
