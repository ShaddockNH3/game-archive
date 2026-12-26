// 064 跳一跳：不蓄力点跳无效 → 蓄 1 格跳 2 格的缝（掉下去、重来）→ 「放气」再收回力度 → 按刻度逐关蓄力，8 跳后前方只剩虚线 → 点虚线 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/064-jump-jump/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    jumps: document.getElementById('jumps').textContent,
    power: document.getElementById('power').textContent,
    retries: document.getElementById('retries').textContent,
    blocks: document.querySelectorAll('.block').length,
    ticks: document.querySelectorAll('#ruler .tick').length,
    cur: document.querySelectorAll('.block.cur').length,
    voidEl: !!document.getElementById('void'),
    over: document.getElementById('overlay').classList.contains('on'),
    jumpDisabled: document.getElementById('jump').disabled
  })`);
  chk(init.jumps === '0/8' && init.power === '0/6' && init.retries === '0' && init.cur === 1 && init.blocks === 9, '初始：0/8、力度 0、9 块台、第 1 块是高亮当前块', JSON.stringify(init));
  chk(init.ticks === 2 && init.voidEl === false && init.over === false && init.jumpDisabled === false, '第一关缝隙刻度为 2 格，前方还没有虚线空洞，无结局', JSON.stringify({ ticks: init.ticks, voidEl: init.voidEl }));
  await p.shot('064-start');

  // 不蓄力直接跳：无效
  const zero = await p.evaluate(`(function () {
    document.getElementById('jump').click();
    return { jumps: document.getElementById('jumps').textContent, msg: document.getElementById('msg').textContent, power: document.getElementById('power').textContent };
  })()`);
  chk(zero.jumps === '0/8' && zero.power === '0/6' && zero.msg.includes('蓄力'), '不蓄力按「跳」不会跳，提示先蓄力', zero.msg);

  // 蓄 1 格去跳 2 格的缝：必然掉下去 → 本关重来
  const fail = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const charge = document.getElementById('charge'), jump = document.getElementById('jump');
    charge.click();
    const p1 = document.getElementById('power').textContent;
    jump.click();
    const busy = jump.disabled;
    let idle = false, msgs = [], sawFall = false;
    for (let i = 0; i < 120; i++) {
      const m = document.getElementById('msg').textContent;
      if (msgs.indexOf(m) < 0) msgs.push(m);
      if (document.getElementById('piece').classList.contains('fall')) sawFall = true;
      idle = !jump.disabled;
      if (idle) break;
      await wait(30);
    }
    return {
      p1, busy, idle, msgs, sawFall,
      jumps: document.getElementById('jumps').textContent,
      power: document.getElementById('power').textContent,
      retries: document.getElementById('retries').textContent,
      msg: document.getElementById('msg').textContent,
      fallClass: document.getElementById('piece').classList.contains('fall')
    };
  })()`);
  chk(fail.p1 === '1/6' && fail.busy === true, '蓄 1 格 → 1/6，起跳期间按钮锁定', JSON.stringify({ p1: fail.p1, busy: fail.busy }));
  chk(fail.idle && fail.jumps === '0/8' && fail.power === '0/6' && fail.retries === '1' && fail.fallClass === false, '力度不足掉进缝里：不算过关，重来次数 +1、力度归零、回到起跳点', JSON.stringify({ jumps: fail.jumps, power: fail.power, retries: fail.retries }));
  chk(fail.msgs.some((m) => m.includes('重来')), '掉落时提示这一关重来', fail.msgs.join(' | '));
  chk(fail.sawFall === true, '掉落期间棋子播放下坠动画（.fall）', String(fail.sawFall));
  await p.shot('064-fail');

  // 「放气」可以把蓄错的力度收回
  const rel = await p.evaluate(`(function () {
    const charge = document.getElementById('charge'), release = document.getElementById('release');
    charge.click(); charge.click(); charge.click();
    const over = document.getElementById('power').textContent;
    const overMsg = document.getElementById('msg').textContent;
    release.click();
    return { over, overMsg, after: document.getElementById('power').textContent };
  })()`);
  chk(rel.over === '3/6' && rel.overMsg.includes('过头') && rel.after === '0/6', '蓄到 3/6 提示过头，「放气」后回到 0/6', JSON.stringify(rel));

  // 压缩计时器：每一关按刻度格数蓄力 → 跳
  const play = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const charge = document.getElementById('charge'), jump = document.getElementById('jump');
    const gaps = [];
    for (let k = 0; k < 8; k++) {
      const g = document.querySelectorAll('#ruler .tick').length;
      gaps.push(g);
      for (let c = 0; c < g; c++) charge.click();
      const pw = document.getElementById('power').textContent;
      if (pw !== g + '/6') return { error: 'power ' + pw + ' != ' + g + '/6', gaps };
      jump.click();
      let ok = false;
      for (let i = 0; i < 120; i++) {
        if (Number(document.getElementById('jumps').textContent.split('/')[0]) === k + 1 && !jump.disabled) { ok = true; break; }
        await wait(15);
      }
      if (!ok) return { error: 'stuck at jump ' + (k + 1), gaps, jumps: document.getElementById('jumps').textContent };
    }
    await wait(60);
    const voidEl = document.getElementById('void');
    return {
      gaps,
      jumps: document.getElementById('jumps').textContent,
      retries: document.getElementById('retries').textContent,
      power: document.getElementById('power').textContent,
      voidExists: !!voidEl,
      voidText: voidEl ? voidEl.textContent : '',
      voidTag: voidEl ? voidEl.tagName : '',
      msg: document.getElementById('msg').textContent,
      overYet: document.getElementById('overlay').classList.contains('on'),
      ticks: document.querySelectorAll('#ruler .tick').length
    };
  })()`);
  chk(!play.error && play.gaps.join(',') === '2,3,4,3,5,4,2,3', '逐关按刻度蓄力起跳（间隙序列 2,3,4,3,5,4,2,3）', JSON.stringify(play.gaps || play.error));
  chk(play.jumps === '8/8' && play.retries === '1', '8 次全部跳成，只有前面故意失手的那 1 次', JSON.stringify({ jumps: play.jumps, retries: play.retries }));
  chk(play.ticks === 0, '没有下一块，所以也没有下一段刻度', 'ticks=' + play.ticks);
  chk(play.voidExists && play.voidTag === 'BUTTON' && play.voidText.indexOf('空的') >= 0 && play.overYet === false, '第 8 块前方出现可点的虚线空洞 #void（结局尚未弹出）', JSON.stringify({ voidExists: play.voidExists, voidText: play.voidText, overYet: play.overYet }));
  chk(play.msg.includes('没有下一块'), '提示「前面没有下一块了」', play.msg);
  await p.shot('064-gap');

  // 点虚线空洞 → 结局
  await p.evaluate(`document.getElementById('void').click()`);
  await sleep(220);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    ovRetry: document.getElementById('ovRetry').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over, '点虚线空洞 → 结局 overlay 弹出', JSON.stringify(end));
  chk(end.title.includes('没有下一块'), '结局标题「前面没有下一块了。」', end.title);
  chk(end.ovRetry === '1 次', '结局账单：失手重来 1 次', end.ovRetry);
  chk(String(end.stored).includes('FRAG-64') && end.frag.includes('FRAG-64'), '结局写入 FRAG-64', String(end.stored));
  await p.shot('064-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 064');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
