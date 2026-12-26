// 097 叠杯子：点「叠」/点托盘杯子，一层层叠到 5 层 → 最底下那杯裂出一道缝 → 点裂缝 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/097-cup-stack/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    tray: document.querySelectorAll('#tray .tcup').length,
    used: document.querySelectorAll('#tray .tcup.used').length,
    stacked: document.querySelectorAll('#stack .scup').length,
    layers: document.getElementById('layers').textContent,
    trayCount: document.getElementById('trayCount').textContent,
    btnDisabled: document.getElementById('stackBtn').disabled,
    crack: !!document.getElementById('crack'),
    status: document.getElementById('status').textContent
  })`);
  chk(init.tray === 5 && init.used === 0 && init.stacked === 0, '初始：托盘 5 个杯子、叠了 0 层', JSON.stringify(init));
  chk(init.layers === '0' && init.trayCount === '5' && init.btnDisabled === false, 'HUD 初始 0/5 层、托盘剩 5 个、可叠', JSON.stringify({ layers: init.layers, trayCount: init.trayCount, btnDisabled: init.btnDisabled }));
  chk(init.crack === false, '未叠满时没有裂缝', String(init.crack));
  await p.shot('097-start');

  // 第 1 层：用「叠」按钮（取托盘最左边的 1 号杯）
  const s1 = await p.evaluate(`(function () {
    document.getElementById('stackBtn').click();
    var cups = document.querySelectorAll('#stack .scup');
    return {
      n: cups.length,
      bottom: cups[0].dataset.cup,
      layers: document.getElementById('layers').textContent,
      trayCount: document.getElementById('trayCount').textContent,
      say: document.getElementById('say').textContent,
      used: document.querySelectorAll('#tray .tcup.used').length
    };
  })()`);
  chk(s1.n === 1 && s1.bottom === '0' && s1.layers === '1' && s1.trayCount === '4' && s1.used === 1, '点「叠」叠上第 1 层（1 号杯在最底下）', JSON.stringify(s1));
  chk(s1.say.indexOf('第 1 层') >= 0, '第 1 层有文案反馈', s1.say);

  // 第 2 层：直接点托盘里的 4 号杯（data-cup=3）
  const s2 = await p.evaluate(`(function () {
    document.querySelector('#tray .tcup[data-cup="3"]').click();
    var cups = document.querySelectorAll('#stack .scup');
    return {
      n: cups.length,
      bottom: cups[0].dataset.cup,
      top: cups[cups.length - 1].dataset.cup,
      layers: document.getElementById('layers').textContent,
      trayCount: document.getElementById('trayCount').textContent,
      btnDisabled: document.getElementById('stackBtn').disabled
    };
  })()`);
  chk(s2.n === 2 && s2.bottom === '0' && s2.top === '3' && s2.layers === '2' && s2.trayCount === '3', '点托盘里的杯子也能叠，新杯子叠在上层', JSON.stringify(s2));

  // 点已经用掉的杯子应无效
  const s2b = await p.evaluate(`(function () {
    document.querySelector('#tray .tcup[data-cup="3"]').click();
    return { n: document.querySelectorAll('#stack .scup').length, layers: document.getElementById('layers').textContent };
  })()`);
  chk(s2b.n === 2 && s2b.layers === '2', '已叠过的杯子再点无效', JSON.stringify(s2b));

  // 把剩下 3 个叠完：用「叠」按钮 2 次 + 点最后一个
  const s5 = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    document.getElementById('stackBtn').click();
    await wait(10);
    document.getElementById('stackBtn').click();
    await wait(10);
    var left = document.querySelectorAll('#tray .tcup:not(.used)');
    left[0].click();
    var immediate = {
      n: document.querySelectorAll('#stack .scup').length,
      layers: document.getElementById('layers').textContent,
      trayCount: document.getElementById('trayCount').textContent,
      used: document.querySelectorAll('#tray .tcup.used').length,
      btnDisabled: document.getElementById('stackBtn').disabled,
      status: document.getElementById('status').textContent,
      say: document.getElementById('say').textContent,
      crackNow: !!document.getElementById('crack'),
      order: Array.prototype.map.call(document.querySelectorAll('#stack .scup'), function (c) { return c.dataset.cup; }).join(',')
    };
    // 等裂缝长出来
    var t0 = Date.now();
    while (!document.getElementById('crack') && Date.now() - t0 < 2000) await wait(10);
    var cr = document.getElementById('crack');
    var cupEls = document.querySelectorAll('#stack .scup');
    var host = cr ? cr.parentNode : null;
    var after = {
      crack: !!cr,
      crackInBottom: !!cr && host === cupEls[0],
      crackIsButton: !!cr && cr.tagName === 'BUTTON',
      pathLen: cr ? cr.querySelectorAll('svg path').length : 0,
      bottomCup: cupEls[0].dataset.cup,
      status: document.getElementById('status').textContent,
      say: document.getElementById('say').textContent
    };
    return { immediate: immediate, after: after };
  })()`);
  chk(s5.immediate.n === 5 && s5.immediate.layers === '5' && s5.immediate.trayCount === '0' && s5.immediate.used === 5, '叠满 5 层、托盘清空', JSON.stringify(s5.immediate));
  chk(s5.immediate.btnDisabled === true, '叠满后「叠」按钮禁用', String(s5.immediate.btnDisabled));
  chk(s5.immediate.status === '叠好了', '状态变为「叠好了」', s5.immediate.status);
  chk(s5.immediate.order.split(',')[0] === '0', '1 号杯始终在最底下', s5.immediate.order);
  chk(s5.after.crack && s5.after.crackInBottom && s5.after.crackIsButton && s5.after.pathLen === 2, '最底下那杯裂出一道缝（可点的 SVG 裂缝）', JSON.stringify(s5.after));
  chk(s5.after.say.indexOf('像在笑') >= 0, '文案提示裂缝像在笑', s5.after.say);
  await p.shot('097-crack');

  // 点裂缝 → 结局
  await p.evaluate(`document.getElementById('crack').click()`);
  await sleep(200);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over === true, '点裂缝后出现结局 overlay', String(end.over));
  chk(end.title.indexOf('最底下那杯') >= 0 && end.title.indexOf('裂了一道缝') >= 0 && end.title.indexOf('像笑') >= 0, '结局标题「叠好了。最底下那杯，裂了一道缝，像笑。」', end.title);
  chk(String(end.stored).includes('FRAG-97'), '结局写入 FRAG-97', String(end.stored));
  await p.shot('097-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 097');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
