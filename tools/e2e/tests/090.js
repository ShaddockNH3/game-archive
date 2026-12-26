// 090 电梯调度 · 你自己那层：按 ▲▼/开门 送完 5 位乘客 → 第 6 位「按你自己那层」→ 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/090-elevator-dispatch/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`(function(){
    var car = document.getElementById('car');
    var paxBtn = document.getElementById('pax');
    return {
      floor: document.getElementById('bldg').dataset.floor,
      phase: document.getElementById('bldg').dataset.phase,
      carAt: car.parentElement.dataset.f,
      carDest: document.getElementById('carDest').textContent,
      paxAt: paxBtn.closest('.spot').dataset.f,
      paxDest: paxBtn.dataset.dest,
      paxText: paxBtn.textContent,
      floorNow: document.getElementById('floorNow').textContent,
      done: document.getElementById('done').textContent,
      riding: document.getElementById('riding').textContent,
      upDisabled: document.getElementById('up').disabled,
      openDisabled: document.getElementById('open').disabled,
      selfExists: !!document.getElementById('self'),
      rows: document.querySelectorAll('.fl').length
    };
  })()`);
  chk(init.rows === 6 && init.floor === '1' && init.floorNow === '1F' && init.carAt === '1', '6 层楼，电梯初始在 1 楼', JSON.stringify(init));
  chk(init.paxAt === '1' && init.paxDest === '4' && init.paxText.indexOf('→ 4F') >= 0, '第 1 位乘客在 1 楼等，要去 4 楼', init.paxText);
  chk(!init.upDisabled && !init.openDisabled && init.done === '0' && init.riding === '空梯' && !init.selfExists, '初始：按钮可用、空梯、未送达、无第 6 位乘客', JSON.stringify(init));
  await p.shot('090-start');

  // 空层开门 / 上下行移动机制
  const probe = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var bldg = document.getElementById('bldg'), up = document.getElementById('up'), down = document.getElementById('down'), openBtn = document.getElementById('open');
    async function waitIdle(max) { for (var k = 0; k < (max || 500); k++) { if (!up.disabled && !down.disabled && !openBtn.disabled) return true; await wait(3); } return false; }
    var out = {};
    up.click();
    out.moving = { disabled: down.disabled, msg: document.getElementById('msg').textContent };
    await waitIdle();
    out.arrived2 = { floor: bldg.dataset.floor, floorNow: document.getElementById('floorNow').textContent, carAt: document.getElementById('car').parentElement.dataset.f, msg: document.getElementById('msg').textContent };
    openBtn.click();
    out.emptyDoor = { carOpen: document.getElementById('car').classList.contains('open'), msg: document.getElementById('msg').textContent };
    await waitIdle();
    out.afterEmpty = { carOpen: document.getElementById('car').classList.contains('open'), carrying: bldg.dataset.carrying };
    down.click();
    await waitIdle();
    out.back1 = { floor: bldg.dataset.floor };
    window.setTimeout = st;
    return out;
  })()`);
  chk(probe.moving.disabled && probe.moving.msg.indexOf('上行') >= 0, '点「上行」：电梯进入移动、按钮锁定', JSON.stringify(probe.moving));
  chk(probe.arrived2.floor === '2' && probe.arrived2.floorNow === '2F' && probe.arrived2.carAt === '2', '电梯移动到 2 楼（轿厢跟着换楼层）', JSON.stringify(probe.arrived2));
  chk(probe.emptyDoor.carOpen && probe.emptyDoor.msg.indexOf('空荡荡') >= 0 && !probe.afterEmpty.carOpen && probe.afterEmpty.carrying === '', '空层开门：门开一下再合上，提示这一层空荡荡', JSON.stringify(probe.emptyDoor));
  chk(probe.back1.floor === '1', '点「下行」回到 1 楼', JSON.stringify(probe.back1));
  await p.shot('090-move');

  // 机器人：按乘客所在楼层与目的楼层，走完 5 单
  const run = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var bldg = document.getElementById('bldg'), up = document.getElementById('up'), down = document.getElementById('down'), openBtn = document.getElementById('open');
    async function waitFor(fn, max) { for (var k = 0; k < (max || 1500); k++) { if (fn()) return true; await wait(3); } return false; }
    async function waitIdle() { return waitFor(function () { return !up.disabled && !down.disabled && !openBtn.disabled; }); }
    async function goTo(n) {
      for (var t = 0; t < 14; t++) {
        var cur = Number(bldg.dataset.floor);
        if (cur === n) { await waitIdle(); return true; }
        document.getElementById(cur < n ? 'up' : 'down').click();
        await waitIdle();
      }
      return Number(bldg.dataset.floor) === n;
    }
    var out = { trips: [] };
    for (var n = 0; n < 5; n++) {
      var paxBtn = document.getElementById('pax');
      var from = Number(paxBtn.closest('.spot').dataset.f);
      var to = Number(paxBtn.dataset.dest);
      var paxLabel = paxBtn.querySelector('.want').textContent;
      await goTo(from);
      openBtn.click();
      var picked = await waitFor(function () { return bldg.dataset.carrying === String(to) && !openBtn.disabled; });
      var afterPick = {
        picked: picked,
        riding: document.getElementById('riding').textContent,
        carDest: document.getElementById('carDest').textContent,
        rider: document.getElementById('rider').textContent,
        paxLeft: !!document.getElementById('pax'),
        msg: document.getElementById('msg').textContent
      };
      await goTo(to);
      var atDest = { floor: bldg.dataset.floor, msg: document.getElementById('msg').textContent };
      var prevDone = Number(bldg.dataset.done);
      openBtn.click();
      var dropped = await waitFor(function () { return Number(bldg.dataset.done) === prevDone + 1 && !openBtn.disabled; });
      out.trips.push({
        from: from, to: to, want: paxLabel,
        afterPick: afterPick,
        atDest: atDest,
        dropped: dropped,
        done: bldg.dataset.done,
        ridingAfter: document.getElementById('riding').textContent,
        msgAfterDrop: document.getElementById('msg').textContent,
        log: [].slice.call(document.querySelectorAll('#log .row .what')).map(function (e) { return e.textContent; }).join(' | ')
      });
    }
    window.setTimeout = st;
    return out;
  })()`);
  const expectTrips = [[1, 4], [2, 5], [4, 1], [6, 3], [3, 6]];
  run.trips.forEach((t, i) => {
    chk(t.from === expectTrips[i][0] && t.to === expectTrips[i][1], '第 ' + (i + 1) + ' 单乘客：' + expectTrips[i][0] + ' 楼 → ' + expectTrips[i][1] + ' 楼', t.from + '→' + t.to);
    chk(t.afterPick.picked && t.afterPick.riding === '→ ' + t.to + 'F' && t.afterPick.carDest === '→ ' + t.to + 'F' && !t.afterPick.paxLeft, '第 ' + (i + 1) + ' 单：开门接到人，轿厢显示 → ' + t.to + 'F', JSON.stringify(t.afterPick));
    chk(t.dropped && t.done === String(i + 1), '第 ' + (i + 1) + ' 单：送达，已送达数 ' + (i + 1), t.done + ' / ' + t.msgAfterDrop);
  });
  chk(run.trips[0].afterPick.msg.indexOf('按下了 4 楼') >= 0, '接到乘客时提示他的目的楼层', run.trips[0].afterPick.msg);
  chk(run.trips[0].atDest.msg.indexOf('4 楼') >= 0 && run.trips[0].atDest.msg.indexOf('开门') >= 0, '到达目的层时提示按「开门」', run.trips[0].atDest.msg);
  chk(run.trips[4].msgAfterDrop.indexOf('只剩下你') >= 0 && run.trips[4].msgAfterDrop.indexOf('按你自己那层') >= 0, '第 5 单送达后：只剩你，第 6 位乘客说「按你自己那层」', run.trips[4].msgAfterDrop);
  chk(run.trips[4].ridingAfter === '只剩你', '送达 5 单后轿厢显示「只剩你」', run.trips[4].ridingAfter);

  // 第 6 位乘客
  const sixth = await p.evaluate(`(function(){
    var b = document.getElementById('self');
    var openBtn = document.getElementById('open');
    return {
      exists: !!b,
      spotAt: b ? Number(b.closest('.spot').dataset.f) : -1,
      text: b ? b.textContent : '',
      floor: document.getElementById('bldg').dataset.floor,
      phase: document.getElementById('bldg').dataset.phase,
      done: document.getElementById('done').textContent,
      riding: document.getElementById('riding').textContent,
      carDest: document.getElementById('carDest').textContent,
      openSelf: openBtn.classList.contains('self'),
      msg: document.getElementById('msg').textContent,
      log: [].slice.call(document.querySelectorAll('#log .row .what')).map(function (e) { return e.textContent; }).join(' | ')
    };
  })()`);
  chk(sixth.exists && sixth.spotAt === 6 && sixth.floor === '6' && sixth.text.indexOf('按你自己那层') >= 0, '第 6 位乘客（#self）出现在电梯所在的 6 楼，只写「按你自己那层」', JSON.stringify(sixth));
  chk(sixth.phase === 'self' && sixth.done === '5' && sixth.riding === '只剩你' && sixth.carDest === '只剩你' && sixth.openSelf, '送完 5 单：阶段 self、开门键变红、轿厢只剩你', JSON.stringify(sixth));
  chk(sixth.log.indexOf('按你自己那层') >= 0 && sixth.log.indexOf('赶时间的上班族') >= 0, '日志记录 5 位乘客与第 6 位乘客的话', sixth.log);
  await p.shot('090-self');

  // 点第 6 位乘客 → 结局
  const endRun = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    document.getElementById('self').click();
    var mid = {
      phase: document.getElementById('bldg').dataset.phase,
      carOpen: document.getElementById('car').classList.contains('open'),
      msg: document.getElementById('msg').textContent
    };
    for (var k = 0; k < 600 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(3);
    window.setTimeout = st;
    return {
      mid: mid,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      done: document.getElementById('done').textContent
    };
  })()`);
  chk(endRun.mid.phase === 'ending' && endRun.mid.carOpen && endRun.mid.msg.indexOf('指了指你') >= 0, '点第 6 位乘客：门开了，它指了指你脚下的地板', JSON.stringify(endRun.mid));
  chk(endRun.over && endRun.title.indexOf('你要去的层') >= 0 && endRun.title.indexOf('你在的这层') >= 0, '结局出现：「你在的这层，就是你要去的层。」', endRun.title);
  chk(String(endRun.stored).indexOf('FRAG-90') >= 0, '结局写入 FRAG-90', String(endRun.stored));
  await p.shot('090-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 090');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
