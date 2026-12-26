// 100 弹窗清除：假按钮点了没用、只能点 ×；关掉 8 个 → 第 9 个「奖励就是它自己」→ 点关闭 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/100-popup-clear/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var close = document.querySelector('#popLayer .popup .close');
    // 等弹窗出场动画结束（scale .68 → 1）再量尺寸
    var t0 = Date.now();
    while (close && close.getBoundingClientRect().width < 36 && Date.now() - t0 < 1500) await wait(30);
    var pop = document.querySelector('#popLayer .popup');
    var r = close ? close.getBoundingClientRect() : { width: 0, height: 0 };
    return {
      pops: document.querySelectorAll('#popLayer .popup').length,
      n: pop ? pop.dataset.n : '',
      title: pop ? pop.querySelector('.ptitle').textContent : '',
      text: pop ? pop.querySelector('.ptext').textContent : '',
      hasClose: !!close,
      closeW: Math.round(r.width), closeH: Math.round(r.height),
      cleared: document.getElementById('cleared').textContent,
      status: document.getElementById('status').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.pops === 1 && init.n === '1', '开局已弹出第 1 个弹窗', JSON.stringify({ pops: init.pops, n: init.n }));
  chk(init.title.indexOf('中奖') >= 0 && init.text.indexOf('iPhone') >= 0, '第 1 个弹窗是假中奖通知', init.title + ' / ' + init.text);
  chk(init.hasClose && init.closeW >= 36 && init.closeH >= 36, '弹窗有右上角 ×，可点区域 ≥ 36px', init.closeW + 'x' + init.closeH);
  chk(init.cleared === '0' && init.status === '等你关掉它' && init.over === false, '初始已清除 0/8，无结局', JSON.stringify({ cleared: init.cleared, status: init.status }));
  await p.shot('100-start');

  // 点弹窗里的「领取」假按钮：不该消除弹窗
  const fake = await p.evaluate(`(function () {
    var pop = document.getElementById('popup-1');
    pop.querySelector('.act').click();
    return {
      pops: document.querySelectorAll('#popLayer .popup').length,
      cleared: document.getElementById('cleared').textContent,
      text: pop.querySelector('.ptext').textContent,
      actDisabled: pop.querySelector('.act').disabled,
      say: document.getElementById('say').textContent
    };
  })()`);
  chk(fake.pops === 1 && fake.cleared === '0' && fake.text.indexOf('活动已结束') >= 0 && fake.actDisabled, '点「领取」只得到「活动已结束」，弹窗还在、计数不变', JSON.stringify(fake));
  await p.shot('100-fake');

  // 压缩计时器，连续关掉 8 个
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
    var closedN = [], titles = [], mid = [];
    for (var i = 0; i < 8; i++) {
      var ok = await waitFor(function () {
        var live = document.querySelectorAll('#popLayer .popup:not(.gone)');
        return live.length === 1 && live[0].dataset.n === String(i + 1);
      }, 2000);
      if (!ok) break;
      var pop = document.querySelector('#popLayer .popup:not(.gone)');
      titles.push(pop.querySelector('.ptitle').textContent);
      pop.querySelector('.close').click();
      closedN.push(document.getElementById('cleared').textContent);
      if (i === 2 || i === 5) mid.push(document.getElementById('cleared').textContent);
      await wait(20);
    }
    var finalShown = await waitFor(function () { return !!document.getElementById('popup-final'); }, 3000);
    var fin = document.getElementById('popup-final');
    var fr = fin ? fin.getBoundingClientRect() : null;
    var desk = document.getElementById('desk').getBoundingClientRect();
    return {
      closedN: closedN, titles: titles, mid: mid, finalShown: finalShown,
      cleared: document.getElementById('cleared').textContent,
      status: document.getElementById('status').textContent,
      finalText: fin ? fin.querySelector('.ptext').textContent : '',
      finalClass: fin ? fin.className : '',
      finalN: fin ? fin.dataset.n : '',
      finalInDesk: fr ? (fr.left >= desk.left - 1 && fr.right <= desk.right + 1 && fr.top >= desk.top - 1 && fr.bottom <= desk.bottom + 1) : false,
      finalCentered: fr ? (Math.abs((fr.left + fr.right) / 2 - (desk.left + desk.right) / 2) < 3 && Math.abs((fr.top + fr.bottom) / 2 - (desk.top + desk.bottom) / 2) < 3) : false,
      liveCount: document.querySelectorAll('#popLayer .popup').length,
      overBefore: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(res.closedN.join(',') === '1,2,3,4,5,6,7,8', '每关掉一个弹窗，已清除计数 +1（1→8）', JSON.stringify(res.closedN));
  chk(res.titles.length === 8 && res.titles.join('|').indexOf('中奖') >= 0 && res.titles.join('|').indexOf('直播') >= 0, '依次关掉 8 个不同类型的弹窗', JSON.stringify(res.titles));
  chk(res.finalShown === true && res.finalN === '9' && res.finalClass.indexOf('final') >= 0, '第 8 个关掉后出现「最后一个弹窗」', JSON.stringify({ finalShown: res.finalShown, finalN: res.finalN, finalClass: res.finalClass }));
  chk(res.finalText.indexOf('你已清除 8 个弹窗') >= 0 && res.finalText.indexOf('获得奖励：最后一个弹窗') >= 0, '最后一个弹窗文案：「你已清除 8 个弹窗，获得奖励：最后一个弹窗。」', res.finalText);
  chk(res.finalInDesk && res.finalCentered, '最后一个弹窗居中显示在桌面内', JSON.stringify({ inDesk: res.finalInDesk, centered: res.finalCentered }));
  chk(res.cleared === '8' && res.liveCount === 1 && res.overBefore === false, '此时计数停在 8、只有一个弹窗、尚未到结局', JSON.stringify({ cleared: res.cleared, live: res.liveCount, over: res.overBefore }));
  await sleep(420);
  await p.shot('100-final');

  // 点最后一个弹窗的 × → 结局
  await p.evaluate(`document.querySelector('#popup-final .close').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    cleared: document.getElementById('cleared').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over === true, '点最后一个弹窗的关闭 → 出现结局 overlay', String(end.over));
  chk(end.title.indexOf('弹窗') >= 0, '结局标题与最后一个弹窗有关', end.title);
  chk(end.cleared === '8', '结局后计数仍是 8（它没有算进你的战果）', end.cleared);
  chk(String(end.stored).includes('FRAG-100'), '结局写入 FRAG-100', String(end.stored));
  await p.shot('100-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 100');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
