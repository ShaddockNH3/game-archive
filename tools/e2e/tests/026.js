// 026 拔针救公主：默认针位 → 小人落进尖刺 → 自动归零；每关按固定解法调针 → 开始 → 进城堡；5 关后点公主 → 门其实没锁
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
// 每关每根活动针的点击次数（0左 1直 2右，点一下 +1）
const CLICKS = [[1, 1], [1, 2], [1, 1, 1], [2, 1, 1], [1, 2, 1, 1]];

async function waitEval(p, expr, timeout) {
  const t0 = Date.now();
  for (;;) {
    const v = await p.evaluate(expr);
    if (v) return v;
    if (Date.now() - t0 > (timeout || 3000)) return v;
    await sleep(30);
  }
}

(async () => {
  const p = await open(BASE + 'games/026-pin-pull-hero/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`({
    lv: document.getElementById('lv').textContent,
    togs: document.querySelectorAll('.pin.tog').length,
    fixed: document.querySelectorAll('.pin.fixed').length,
    exits: document.querySelectorAll('.exit').length,
    nextHidden: document.getElementById('next').hidden,
    startDisabled: document.getElementById('start').disabled,
    hero: !!document.getElementById('hero'),
    state0: document.getElementById('pin-0').dataset.s
  })`);
  chk(init.lv === '1' && init.togs === 2 && init.fixed === 2 && init.exits === 5 && init.hero, '第 1 关：2 根活动针 + 2 根固定针 + 5 个落点 + 小人', JSON.stringify(init));
  chk(init.nextHidden && !init.startDisabled, '初始可调针、可开始，「下一关」隐藏', JSON.stringify({ nextHidden: init.nextHidden, startDisabled: init.startDisabled }));
  await p.shot('026-start');

  // 点活动针：方向按 左→直→右 循环
  const tog = await p.evaluate(`(function(){
    var b = document.getElementById('pin-0'), before = b.dataset.s;
    b.click();
    var after = b.dataset.s, cls = b.className;
    b.click(); b.click();   // 再转两下回到原位
    return { before: before, after: after, cls: cls, back: b.dataset.s, msg: document.getElementById('msg').textContent };
  })()`);
  chk(tog.before === '1' && tog.after === '2' && tog.back === '1' && tog.cls.indexOf('s2') >= 0, '点针切换方向（1 直 → 2 右），三下循环回原位', JSON.stringify(tog));

  // 默认针位直接开始 → 落进尖刺陷阱 → 自动归零
  await p.evaluate(`document.getElementById('start').click()`);
  await sleep(1750);
  const failed = await p.evaluate(`({
    bad: !!document.querySelector('.exit.bad'),
    badIdx: (document.querySelector('.exit.bad') || { dataset: {} }).dataset.i,
    msg: document.getElementById('msg').textContent,
    status: document.getElementById('status').textContent,
    won: !!document.querySelector('.exit.win'),
    nextHidden: document.getElementById('next').hidden
  })`);
  chk(failed.bad && failed.badIdx === '0' && failed.msg.indexOf('尖刺') >= 0 && failed.status.indexOf('落偏') >= 0 && !failed.won && failed.nextHidden,
    '默认针位：小人落进尖刺（col 0），没有城堡，没有下一关', JSON.stringify(failed));
  await p.shot('026-fail');

  await sleep(1300);
  const reset = await p.evaluate(`({
    startDisabled: document.getElementById('start').disabled,
    msg: document.getElementById('msg').textContent,
    state0: document.getElementById('pin-0').dataset.s,
    state1: document.getElementById('pin-1').dataset.s,
    status: document.getElementById('status').textContent
  })`);
  chk(!reset.startDisabled && reset.msg.indexOf('归零') >= 0 && reset.state0 === '1' && reset.state1 === '2' && reset.status === '等待调针',
    '失败后自动把针位归零、恢复可开始', JSON.stringify(reset));

  // 压缩 setTimeout，按固定解法连过 5 关
  await p.evaluate(`(function(){ var st = window.setTimeout; window.setTimeout = function(f, d){ return st(f, Math.min(d || 0, 12)); }; })()`);
  const levelsSeen = [];
  for (let i = 0; i < 5; i++) {
    const clicks = CLICKS[i];
    const before = await p.evaluate(`({ lv: document.getElementById('lv').textContent, togs: document.querySelectorAll('.pin.tog').length, states: [].map.call(document.querySelectorAll('.pin.tog'), function(b){ return b.dataset.s; }) })`);
    chk(before.lv === String(i + 1) && before.togs === clicks.length, '进入第 ' + (i + 1) + ' 关（活动针 ' + clicks.length + ' 根）', JSON.stringify(before));
    for (let k = 0; k < clicks.length; k++) {
      await p.evaluate(`(function(){ var b = document.getElementById('pin-${k}'); for (var j = 0; j < ${clicks[k]}; j++) b.click(); })()`);
    }
    const solved = await p.evaluate(`({ states: [].map.call(document.querySelectorAll('.pin.tog'), function(b){ return b.dataset.s; }), adjusted: document.getElementById('tcount').textContent })`);
    await p.evaluate(`document.getElementById('start').click()`);
    await waitEval(p, `!document.getElementById('next').hidden || document.getElementById('overlay').classList.contains('on')`, 2500);
    const won = await p.evaluate(`({
      win: !!document.querySelector('.exit.win'),
      nextHidden: document.getElementById('next').hidden,
      nextText: document.getElementById('next').textContent,
      msg: document.getElementById('msg').textContent,
      status: document.getElementById('status').textContent,
      prog: document.getElementById('prog').style.width,
      princess: document.getElementById('princess') ? !document.getElementById('princess').hidden : null,
      bubble: document.getElementById('bubble') ? document.getElementById('bubble').textContent : null
    })`);
    levelsSeen.push({ lv: i + 1, win: won.win, nextText: won.nextText, msg: won.msg });
    chk(won.win && !won.nextHidden && (i === 4 ? won.princess === true : won.princess === null), '第 ' + (i + 1) + ' 关：小人落进城堡，出现「' + won.nextText + '」', JSON.stringify({ solved: solved.states, win: won.win, next: won.nextText, status: won.status }));
    if (i < 4) {
      chk(won.msg.indexOf('公主') >= 0 && won.princess === null, '第 ' + (i + 1) + ' 关通关文案提到公主（替身/亲戚）', won.msg);
      await p.evaluate(`document.getElementById('next').click()`);
      await sleep(20);
    } else {
      chk(won.princess === true && won.bubble.indexOf('门其实没锁') >= 0, '第 5 关：公主探头「' + won.bubble + '」', JSON.stringify({ princess: won.princess, bubble: won.bubble }));
      chk(won.msg.indexOf('门其实没锁') >= 0 && won.nextText === '听公主说完', '第 5 关通关文案是反转句，按钮变成「听公主说完」', won.msg);
    }
  }
  await p.shot('026-princess');

  // 点公主 → 结局
  chk(await p.evaluate(`document.getElementById('overlay').classList.contains('on')`) === false, '点公主之前结局尚未打开', '');
  await p.evaluate(`document.getElementById('princess').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    card: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.indexOf('门其实没锁') >= 0, '点公主 → 结局「门其实没锁。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(String(end.stored).indexOf('FRAG-26') >= 0, '结局写入 FRAG-26', String(end.stored));
  chk(end.card.indexOf('FRAG-26') >= 0, '结局卡片显示 FRAG-26', '');
  await p.shot('026-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 026');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
