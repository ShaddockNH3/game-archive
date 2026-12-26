// 024 抓娃娃机 · 就差一点：前 8 次必掉，第 9 次抓出纸盒 → 点出物口的盒子 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/024-claw-machine/index.html', 1100, 940);
  await sleep(300);
  const init = await p.evaluate(`({
    left: document.getElementById('grabber').style.left,
    count: document.getElementById('count').textContent,
    spent: document.getElementById('spent').textContent,
    prizeHidden: document.getElementById('prize').hidden
  })`);
  chk(init.left === '48%' && init.count === '0' && init.spent === '¥0' && init.prizeHidden, '初始：爪子居中、0 次、¥0、无奖', JSON.stringify(init));
  await p.shot('024-start');

  // 左右移动
  const moved = await p.evaluate(`(function(){
    document.getElementById('left').click(); document.getElementById('left').click();
    document.getElementById('right').click();
    return document.getElementById('grabber').style.left;
  })()`);
  chk(moved === '32%', '爪子可左右移动（16% → 32%）', moved);

  // 加速计时器跑 8 次失败
  const fail8 = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 10)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    let msgs = [], logs = 0;
    for (let i = 0; i < 8; i++) {
      document.getElementById('grab').click();
      for (let k = 0; k < 80 && document.getElementById('grab').disabled; k++) await wait(5);
      msgs.push(document.getElementById('msg').textContent);
      logs = document.querySelectorAll('#log .row').length;
    }
    return {
      count: document.getElementById('count').textContent,
      spent: document.getElementById('spent').textContent,
      logs,
      lastMsg: msgs[7],
      prizeHidden: document.getElementById('prize').hidden,
      carry: document.getElementById('grabber').classList.contains('holding')
    };
  })()`);
  chk(fail8.count === '8' && fail8.spent === '¥16' && fail8.logs === 8, '前 8 次全部失败，花费 ¥16', JSON.stringify(fail8));
  chk(fail8.prizeHidden && !fail8.carry && fail8.lastMsg.includes('用力过猛'), '第 8 次的理由：本次爪子用力过猛', fail8.lastMsg);
  await p.shot('024-fail8');

  // 第 9 次：抓到纸盒
  const win = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    document.getElementById('grab').click();
    for (let k = 0; k < 120 && document.getElementById('grab').disabled; k++) await wait(5);
    // 纸盒的 .show 是在 requestAnimationFrame 里加的；计时器被压缩后 wait 不可靠，等几帧
    const pr = document.getElementById('prize');
    let prizeShown = false;
    for (let k = 0; k < 90; k++) {
      if (!pr.hidden && pr.classList.contains('show')) { prizeShown = true; break; }
      await new Promise((r) => requestAnimationFrame(() => r()));
    }
    return {
      count: document.getElementById('count').textContent,
      spent: document.getElementById('spent').textContent,
      prizeShown,
      msg: document.getElementById('msg').textContent,
      lastLog: document.querySelector('#log .row:last-child .what').textContent
    };
  })()`);
  chk(win.count === '9' && win.spent === '¥18', '第 9 次成功，累计 ¥18', JSON.stringify(win));
  chk(win.prizeShown && win.msg.includes('出物口'), '出物口出现纸盒，提示点击', win.msg);
  chk(win.lastLog === '抓到一个纸盒', '记录里写着抓到一个纸盒', win.lastLog);
  await p.shot('024-prize');

  // 点纸盒
  await p.evaluate(`document.getElementById('prize').click()`);
  await sleep(200);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('就差一点'), '点击纸盒 → 结局「就差一点。」', JSON.stringify(end));
  chk(String(end.stored).includes('FRAG-24'), '结局写入 FRAG-24', String(end.stored));
  await p.shot('024-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 024');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
