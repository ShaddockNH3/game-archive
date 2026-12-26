// 099 赶地铁：冲刺 + 门缝合拢（慢了会关门重来）→ 冲过 5 段进入空车厢 → 点「日期：明天」的报纸 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/099-rush-subway/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    leg: document.getElementById('leg').textContent,
    need: document.getElementById('need').textContent,
    prog: document.getElementById('prog').textContent,
    runnerLeft: document.getElementById('runner').style.left,
    doorPct: document.getElementById('doorPct').textContent,
    platformHidden: document.getElementById('platform').hidden,
    carriageHidden: document.getElementById('carriage').hidden,
    dashHidden: document.getElementById('dash').hidden,
    dashDisabled: document.getElementById('dash').disabled,
    status: document.getElementById('status').textContent,
    legName: document.getElementById('legName').textContent
  })`);
  chk(init.leg === '1' && init.need === '6' && init.prog === '0', '初始：第 1 段，需冲刺 6 步，进度 0', JSON.stringify({ leg: init.leg, need: init.need, prog: init.prog }));
  chk(init.runnerLeft === '6%' && init.doorPct === '100%', '初始：跑者在起点、门缝 100%', JSON.stringify({ runnerLeft: init.runnerLeft, doorPct: init.doorPct }));
  chk(init.platformHidden === false && init.carriageHidden === true && init.dashHidden === false && init.dashDisabled === false, '初始在站台，车厢未出现，可冲刺', JSON.stringify({ platform: init.platformHidden, carriage: init.carriageHidden, dash: init.dashHidden }));
  chk(init.status === '点 冲 刺' && init.legName.indexOf('出小区') >= 0, '初始提示与路段名正确', init.status + ' / ' + init.legName);
  await p.shot('099-start');

  const res = await p.evaluate(`(async function () {
    var st = window.setTimeout, si = window.setInterval;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    window.setInterval = function (f, d) { return si(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    async function waitFor(cond, ms) {
      var t0 = Date.now();
      while (!cond()) { if (Date.now() - t0 > ms) return false; await wait(8); }
      return true;
    }
    var dashBtn = document.getElementById('dash');
    async function dashUntil(cond, maxClicks) {
      var n = 0;
      while (!cond() && n < maxClicks) {
        if (!dashBtn.disabled) { dashBtn.click(); n++; }
        await wait(4);
      }
      return cond();
    }
    function snap() {
      return {
        leg: document.getElementById('leg').textContent,
        prog: document.getElementById('prog').textContent,
        need: document.getElementById('need').textContent,
        left: document.getElementById('runner').style.left,
        doorPct: document.getElementById('doorPct').textContent,
        fillW: document.getElementById('doorFill').style.width,
        status: document.getElementById('status').textContent,
        say: document.getElementById('say').textContent
      };
    }
    var log = {};

    // 冲 2 步：进度前进、跑者移动；门缝在随后开始合拢
    dashBtn.click();
    dashBtn.click();
    log.two = snap();
    await wait(80);
    log.drained = snap();

    // 不再点击，等门合上 → 进度清零
    var closed = await waitFor(function () { return document.getElementById('say').textContent.indexOf('合上了') >= 0; }, 4000);
    log.closed = snap(); log.closed.closed = closed;
    var reopened = await waitFor(function () { return document.getElementById('doorPct').textContent === '100%'; }, 3000);
    log.reopened = snap(); log.reopened.reopened = reopened;

    // 第 1 段：重新冲过终点
    var ok1 = await dashUntil(function () { return document.getElementById('leg').textContent === '2' && document.getElementById('status').textContent === '点 冲 刺'; }, 60);
    log.legs = [ok1];

    // 第 2–4 段
    for (var target = 2; target <= 4; target++) {
      var ok = await dashUntil(function () { return document.getElementById('leg').textContent === String(target + 1) && document.getElementById('status').textContent === '点 冲 刺'; }, 80);
      log.legs.push(ok);
    }

    // 第 5 段：冲进末班车
    var ok5 = await dashUntil(function () { return !document.getElementById('carriage').hidden; }, 120);
    log.legs.push(ok5);
    var paper = document.getElementById('paper');
    var r = paper.getBoundingClientRect();
    log.train = {
      leg: document.getElementById('leg').textContent,
      carriageHidden: document.getElementById('carriage').hidden,
      platformHidden: document.getElementById('platform').hidden,
      dashHidden: document.getElementById('dash').hidden,
      status: document.getElementById('status').textContent,
      say: document.getElementById('say').textContent,
      paperW: Math.round(r.width), paperH: Math.round(r.height),
      paperHead: paper.querySelector('.ph').textContent,
      paperDate: paper.querySelector('.pd').textContent,
      clock: document.getElementById('clock').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    };
    return log;
  })()`);

  chk(res.two.prog === '2' && res.two.left !== '6%' && res.two.leg === '1', '点 2 次冲刺：进度到 2/6，跑者前移', JSON.stringify(res.two));
  chk(res.drained.doorPct !== '100%' && parseInt(res.drained.doorPct, 10) < 100 && res.drained.fillW !== '100%', '开始冲刺后门缝随时间合拢', JSON.stringify({ pct: res.drained.doorPct, fillW: res.drained.fillW }));
  chk(res.closed.closed === true && res.closed.prog === '0' && res.closed.status === '门关了' && res.closed.doorPct === '0%', '门合上：进度清零、提示门关了', JSON.stringify(res.closed));
  chk(res.reopened.reopened === true && res.reopened.doorPct === '100%' && res.reopened.status === '点 冲 刺', '门重新打开，可以再冲', JSON.stringify(res.reopened));
  chk(res.legs.length === 5 && res.legs.every(Boolean), '5 段全部冲过', JSON.stringify(res.legs));
  chk(res.train.carriageHidden === false && res.train.platformHidden === true && res.train.dashHidden === true, '第 5 段后进入车厢（站台与冲刺按钮收起）', JSON.stringify({ carriage: res.train.carriageHidden, platform: res.train.platformHidden, dash: res.train.dashHidden }));
  chk(res.train.status === '空车厢' && res.train.clock === '22:47', '车厢状态「空车厢」、时钟走到 22:47', JSON.stringify({ status: res.train.status, clock: res.train.clock }));
  chk(res.train.paperHead.indexOf('明') >= 0 && res.train.paperDate.indexOf('明天') >= 0, '座位上的报纸日期写着「明天」', JSON.stringify({ head: res.train.paperHead, date: res.train.paperDate }));
  chk(res.train.paperW >= 44 && res.train.paperH >= 44, '报纸可点区域 ≥ 44px', res.train.paperW + 'x' + res.train.paperH);
  chk(res.train.over === false, '点报纸之前还没有结局', String(res.train.over));
  await p.shot('099-train');

  // 点报纸 → 结局
  await p.evaluate(`document.getElementById('paper').click()`);
  await sleep(200);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over === true, '点报纸后出现结局 overlay', String(end.over));
  chk(end.title.indexOf('末班车') >= 0 && end.title.indexOf('没有别人') >= 0, '结局标题「末班车上，没有别人。」', end.title);
  chk(String(end.stored).includes('FRAG-99'), '结局写入 FRAG-99', String(end.stored));
  await p.shot('099-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 099');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
