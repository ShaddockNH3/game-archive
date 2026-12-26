// 049 楼道声控灯：灯灭不判死 → 跺脚/上楼 逐层爬到 8 层（灯亮时间越来越短）→ 8 层跺脚灯不亮、脚步声在头顶 → 「继续往上走」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/049-stair-light/index.html', 1100, 920);
  await sleep(300);
  await p.shot('049-start');

  const init = await p.evaluate(`({
    floor: document.getElementById('floorBig').textContent,
    lamp: document.getElementById('lampTxt').textContent,
    dur: document.getElementById('durTxt').textContent,
    prog: document.getElementById('progTxt').textContent,
    lit: document.getElementById('well').classList.contains('lit'),
    up: document.getElementById('upBtn').textContent.trim()
  })`);
  chk(init.floor === '1F' && init.lamp === '灯：灭' && !init.lit && init.dur === '照明 6.0 秒' && init.prog === '1 层 / 共 8 层', '初始：1 层、灯灭、照明 6.0 秒', JSON.stringify(init));

  // 不跺脚直接上楼：只有提示
  const dark = await p.evaluate(`(function () {
    document.getElementById('upBtn').click();
    return { floor: document.getElementById('floorBig').textContent, log: document.getElementById('log').textContent };
  })()`);
  chk(dark.floor === '1F' && dark.log.indexOf('先跺一下脚') >= 0, '灯灭着时上楼：只提示「先跺一下脚」，不判死', dark.log.slice(-22));

  // 压缩页面计时器：验证灯会自己灭，但人还在 1 层、可重新跺脚
  await p.evaluate(`(function(){
    var st = window.setTimeout, si = window.setInterval;
    window.__ost = st; window.__osi = si;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 24)); };
  })()`);
  const timeout = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    document.getElementById('stompBtn').click();
    var on = { lit: document.getElementById('well').classList.contains('lit'), lamp: document.getElementById('lampTxt').textContent };
    await wait(90);
    var off = {
      lit: document.getElementById('well').classList.contains('lit'),
      lamp: document.getElementById('lampTxt').textContent,
      floor: document.getElementById('floorBig').textContent,
      overlay: document.getElementById('overlay').classList.contains('on'),
      log: document.getElementById('log').textContent
    };
    document.getElementById('stompBtn').click();
    var again = { lit: document.getElementById('well').classList.contains('lit'), lamp: document.getElementById('lampTxt').textContent };
    // 立刻上楼，免得再次超时
    document.getElementById('upBtn').click();
    return { on: on, off: off, again: again, afterUp: document.getElementById('floorBig').textContent };
  })()`);
  chk(timeout.on.lit && timeout.on.lamp === '灯：亮', '跺脚：灯亮', JSON.stringify(timeout.on));
  chk(!timeout.off.lit && timeout.off.lamp === '灯：灭' && timeout.off.floor === '1F' && !timeout.off.overlay, '灯灭后：只是变暗，人仍在 1 层、不判死', JSON.stringify({ lamp: timeout.off.lamp, floor: timeout.off.floor, overlay: timeout.off.overlay }));
  chk(timeout.again.lit && timeout.afterUp === '2F', '灭了可以再跺脚亮灯，并趁亮上了 2 层', JSON.stringify({ again: timeout.again.lit, afterUp: timeout.afterUp }));

  // 继续从 2 层爬到 7 层：记录每层照明时长，应越来越短
  const climb = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    window.setTimeout = window.__ost;
    var rows = [];
    for (var f = 2; f <= 7; f++) {
      var durBefore = document.getElementById('durTxt').textContent;
      document.getElementById('stompBtn').click();
      var litNow = document.getElementById('well').classList.contains('lit');
      document.getElementById('upBtn').click();
      var after = document.getElementById('floorBig').textContent;
      rows.push({ f: f, dur: durBefore, litNow: litNow, after: after, litAfterUp: document.getElementById('well').classList.contains('lit') });
      await wait(3);
    }
    // 到 8 层：先试不跺脚上楼
    document.getElementById('upBtn').click();
    var blind = { floor: document.getElementById('floorBig').textContent, log: document.getElementById('log').textContent };
    // 8 层跺脚：灯不亮，头顶传来脚步声
    document.getElementById('stompBtn').click();
    var litAtTop = document.getElementById('well').classList.contains('lit');
    var lampAtTop = document.getElementById('lampTxt').textContent;
    for (var k = 0; k < 100 && document.getElementById('upBtn').textContent.indexOf('继续往上走') < 0; k++) await wait(20);
    return {
      rows: rows, blind: blind,
      floor: document.getElementById('floorBig').textContent,
      litAtTop: litAtTop, lampAtTop: lampAtTop,
      topCls: document.getElementById('well').classList.contains('top'),
      upTxt: document.getElementById('upBtn').textContent.trim(),
      upTopCls: document.getElementById('upBtn').classList.contains('top'),
      hint: document.getElementById('hint').textContent,
      log: document.getElementById('log').textContent,
      overlay: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  const durs = climb.rows.map((r) => r.dur);
  chk(climb.rows.every((r, i) => r.litNow && r.after === (i + 3) + 'F' && !r.litAfterUp), '2→7 层：每层跺脚灯亮，趁亮上楼后灯灭', JSON.stringify(climb.rows.map((r) => r.f + '→' + r.after)));
  chk(climb.rows[0].dur === '照明 4.8 秒' && climb.rows[5].dur === '照明 0.9 秒' && climb.rows.every((r, i) => i === 0 || parseFloat(r.dur.match(/[0-9.]+/)[0]) < parseFloat(climb.rows[i - 1].dur.match(/[0-9.]+/)[0])), '每层照明时间越来越短（4.8 → 0.9 秒）', durs.join(' '));
  chk(climb.floor === '8F' && climb.blind.floor === '8F' && climb.blind.log.slice(-40).indexOf('先跺一下脚') >= 0, '8 层：不跺脚仍上不去', climb.blind.log.slice(-18));
  chk(!climb.litAtTop && climb.lampAtTop === '灯：灭' && climb.topCls, '8 层跺脚：灯不亮，进入「头顶有脚步声」状态', JSON.stringify({ lit: climb.litAtTop, lamp: climb.lampAtTop, top: climb.topCls }));
  chk(climb.upTxt === '继续往上走' && climb.upTopCls && !climb.overlay && climb.log.indexOf('嗒') >= 0, '出现「继续往上走」按钮，头顶传来「嗒」的脚步声', JSON.stringify({ up: climb.upTxt, top: climb.upTopCls }));
  chk(climb.hint.indexOf('头顶') >= 0, '提示脚步声还在头顶', climb.hint);
  await p.shot('049-top');

  // 继续往上走 → 结局
  await p.evaluate(`window.setTimeout = window.__ost; document.getElementById('upBtn').click()`);
  await sleep(1200);
  const end = await p.evaluate(`({
    on: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    desc: document.getElementById('endDesc').textContent,
    frag: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.on && end.title === '灯不会再亮了。', '继续往上走 → 结局「灯不会再亮了。」', end.title);
  chk(end.desc.indexOf('脚步声还在你前面') >= 0 && end.desc.indexOf('八层') >= 0, '结局文案：脚步声还在你前面，楼只有八层', end.desc.slice(0, 26));
  chk(String(end.frag).includes('FRAG-49'), '写入 FRAG-49', String(end.frag));
  await p.shot('049-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 049');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
