// 041 隐私保护：8 项权限逐项索要（允许/仅本次都推进，拒绝被嘲讽）→ 核对 → 第 9 项「清单外」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/041-privacy-all/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function(){
    const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; };
    return {
      granted: document.getElementById('granted').textContent,
      denied: document.getElementById('denied').textContent,
      st: document.getElementById('st').textContent,
      mcount: document.getElementById('mcount').textContent,
      mapp: document.getElementById('mapp').textContent,
      allowLabel: document.getElementById('allow').textContent,
      onceLabel: document.getElementById('once').textContent,
      allowBox: r('allow'), onceBox: r('once'), denyBox: r('deny'),
      chips: document.querySelectorAll('#chips .chip').length,
      chipsOn: document.querySelectorAll('#chips .chip.on').length,
      mtagHidden: document.getElementById('mtag').hidden,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.granted === '0' && init.denied === '0' && init.chips === 8 && init.chipsOn === 0 && init.mcount.includes('1 / 8') && init.mapp.includes('相册'), '初始：8 项清单、0 项授权、请求第 1 项「相册」', JSON.stringify(init));
  chk(init.allowBox[1] >= 36 && init.onceBox[1] >= 36 && init.denyBox[1] >= 36 && init.allowBox[0] >= 36 && init.mtagHidden && !init.over, '三个按钮都 ≥36px、无「清单外」标记、未结局', JSON.stringify({ allow: init.allowBox, once: init.onceBox, deny: init.denyBox }));
  await p.shot('041-start');

  // 第 1 项点「允许」
  const step1 = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    document.getElementById('allow').click();
    await wait(60);
    return {
      granted: document.getElementById('granted').textContent,
      chip0: document.getElementById('chip0').classList.contains('on'),
      mcount: document.getElementById('mcount').textContent,
      mapp: document.getElementById('mapp').textContent,
      allowLabel: document.getElementById('allow').textContent,
      onceLabel: document.getElementById('once').textContent,
      note: document.getElementById('mnote').textContent
    };
  })()`);
  chk(step1.granted === '1' && step1.chip0 && step1.mcount.includes('2 / 8') && step1.mapp.includes('位置'), '第 1 项点「允许」→ 相册勾上，推进到第 2 项「位置」', JSON.stringify(step1));
  chk(step1.note.includes('相册') && step1.onceLabel !== step1.allowLabel, '提示里记录已授权项，选项文案各有梗', JSON.stringify({ note: step1.note, once: step1.onceLabel }));

  // 第 2 项：拒绝两次被嘲讽、不推进；再点「仅本次」推进
  const step2 = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const d = document.getElementById('deny');
    d.click(); await wait(40);
    const a1 = { denied: document.getElementById('denied').textContent, granted: document.getElementById('granted').textContent, note: document.getElementById('mnote').textContent, mcount: document.getElementById('mcount').textContent };
    d.click(); await wait(40);
    const a2 = { denied: document.getElementById('denied').textContent, granted: document.getElementById('granted').textContent, note: document.getElementById('mnote').textContent };
    document.getElementById('once').click(); await wait(60);
    const a3 = { denied: document.getElementById('denied').textContent, granted: document.getElementById('granted').textContent, mcount: document.getElementById('mcount').textContent, mapp: document.getElementById('mapp').textContent, note: document.getElementById('mnote').textContent, chip1: document.getElementById('chip1').classList.contains('on') };
    return { a1, a2, a3 };
  })()`);
  chk(step2.a1.denied === '1' && step2.a1.granted === '1' && step2.a1.mcount.includes('2 / 8') && step2.a1.note.includes('不允许'), '点「不允许」：被记录并被嘲讽，不推进', JSON.stringify(step2.a1));
  chk(step2.a2.denied === '2' && step2.a2.note !== step2.a1.note && step2.a2.granted === '1', '再点「不允许」：换一句嘲讽', step2.a2.note);
  chk(step2.a3.granted === '2' && step2.a3.chip1 && step2.a3.mcount.includes('3 / 8') && step2.a3.mapp.includes('麦克风'), '点「仅本次允许」同样推进到第 3 项「麦克风」', JSON.stringify(step2.a3));
  await p.shot('041-mid');

  // 压缩定时器，一路点 #allow 直到结局（中途会经过「核对」状态）
  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise((r) => st(r, ms));
    const mapps = [], counts = [], allowLabels = [], checkCounts = [];
    let clicks = 0, sawChecking = false, sawOdd = false;
    for (let i = 0; i < 300; i++) {
      if (document.getElementById('overlay').classList.contains('on')) break;
      const a = document.getElementById('allow');
      if (!document.getElementById('mtag').hidden) sawOdd = true;
      if (a.hidden) { sawChecking = true; await wait(15); continue; }
      mapps.push(document.getElementById('mapp').textContent);
      counts.push(document.getElementById('mcount').textContent);
      allowLabels.push(a.textContent);
      a.click();
      clicks++;
      if (a.hidden) { sawChecking = true; checkCounts.push(document.getElementById('mcount').textContent); }
      await wait(30);
    }
    return {
      clicks, mapps, counts, allowLabels, checkCounts, sawChecking, sawOdd,
      granted: document.getElementById('granted').textContent,
      denied: document.getElementById('denied').textContent,
      st: document.getElementById('st').textContent,
      chips: document.querySelectorAll('#chips .chip').length,
      chipsOn: document.querySelectorAll('#chips .chip.on').length,
      oddChip: document.getElementById('chip8') ? document.getElementById('chip8').textContent : '',
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  const names = ['麦克风', '相机', '通讯录', '剪贴板', '日历', '蓝牙'];
  chk(res.clicks === 7 && names.every((n, i) => res.mapps[i].includes(n)), '依次索要：麦克风→相机→通讯录→剪贴板→日历→蓝牙（共补点 7 次）', JSON.stringify(res.mapps));
  chk(res.sawChecking && res.checkCounts.some((c) => c.includes('全部授权')), '8 项交齐后进入「核对」状态（核对期间按钮隐藏）', JSON.stringify({ sawChecking: res.sawChecking, checkCounts: res.checkCounts }));
  chk(res.sawOdd && res.mapps[res.mapps.length - 1].includes('梦见的第 3 句话'), '核对之后弹出清单外的第 9 项：读取你昨晚梦见的第 3 句话', JSON.stringify({ sawOdd: res.sawOdd, last: res.mapps[res.mapps.length - 1], lastCount: res.counts[res.counts.length - 1] }));
  chk(res.granted === '8' && res.denied === '2' && res.chips === 9 && res.chipsOn === 9 && res.oddChip.includes('梦话'), '8 项 + 清单外 1 项全部勾上', JSON.stringify({ granted: res.granted, denied: res.denied, chips: res.chips, chipsOn: res.chipsOn, oddChip: res.oddChip }));
  chk(res.over && res.title.includes('没想到'), '点下第 9 项后进入结局「权限已交齐，包括你没想到的那一项」', JSON.stringify({ over: res.over, title: res.title }));
  chk(String(res.stored).includes('FRAG-41'), '结局写入 FRAG-41', String(res.stored));
  await p.shot('041-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 041');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
