// 076 迷宫出口在你身后：撞墙不动 → 按 24 步固定路线走到 🚪 → 切到门外「入口」牌 → 点「回头看」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
// 已验算：7×7 固定迷宫从 0 到 48 的最短路线 24 步
const DIRS = 'RRRDDDLLLDDRRDRURUURDRDD';
const PATH = [0, 1, 2, 3, 10, 17, 24, 23, 22, 21, 28, 35, 36, 37, 44, 45, 38, 39, 32, 25, 26, 33, 34, 41, 48];
const BTN = { U: 'up', D: 'down', L: 'left', R: 'right' };

(async () => {
  const p = await open(BASE + 'games/076-maze-back/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`(function(){
    const you = document.querySelector('.you');
    const btns = Array.prototype.map.call(document.querySelectorAll('.dir'), b => { const r = b.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); });
    return {
      cells: document.querySelectorAll('#maze .mc').length,
      pos: you && you.parentNode ? you.parentNode.dataset.i : null,
      exitText: document.querySelector('#cell-48 .door') ? document.querySelector('#cell-48 .door').textContent : null,
      steps: document.getElementById('steps').textContent,
      state: document.getElementById('state').textContent,
      outsideHidden: document.getElementById('outside').hidden,
      gameHidden: document.getElementById('game').hidden,
      btns: btns,
      lookHidden: document.getElementById('lookBack').hidden
    };
  })()`);
  chk(init.cells === 49 && init.pos === '0' && init.steps === '0' && init.state === '在入口', '初始：7×7=49 格，人在左上角 0 号格，0 步', JSON.stringify(init));
  chk(init.exitText === '🚪' && !init.gameHidden && init.outsideHidden && init.btns.length === 4, '右下角 48 号格是 🚪，门外画面尚未出现，4 个方向按钮', JSON.stringify({ exit: init.exitText, btns: init.btns }));
  chk(init.btns.every(function (s) { const w = Number(s.split('x')[0]), h = Number(s.split('x')[1]); return w >= 36 && h >= 36; }), '方向按钮均 ≥ 36px', JSON.stringify(init.btns));
  await p.shot('076-start');

  // 撞墙：起点只有右边是通的，上/左/下都不动
  const bump = await p.evaluate(`(function(){
    const you = () => document.querySelector('.you').parentNode.dataset.i;
    const out = [];
    ['up', 'left', 'down'].forEach(function (id) { document.getElementById(id).click(); out.push({ pos: you(), steps: document.getElementById('steps').textContent, say: document.getElementById('say').textContent }); });
    return { out: out, pos: you(), steps: document.getElementById('steps').textContent };
  })()`);
  chk(bump.pos === '0' && bump.steps === '0' && bump.out.every(function (o) { return o.pos === '0' && o.steps === '0' && o.say.includes('撞墙'); }), '上/左/下都是墙：位置和步数都不变，提示撞墙', JSON.stringify(bump.out[0]));

  // 顺便验证键盘方向键也能走一步（→ 到 1 号格），再重来
  const kb = await p.evaluate(`(function(){
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    const r = { pos: document.querySelector('.you').parentNode.dataset.i, steps: document.getElementById('steps').textContent };
    document.getElementById('reset').click();
    return { moved: r, resetPos: document.querySelector('.you').parentNode.dataset.i, resetSteps: document.getElementById('steps').textContent };
  })()`);
  chk(kb.moved.pos === '1' && kb.moved.steps === '1' && kb.resetPos === '0' && kb.resetSteps === '0', '键盘 → 也能走一步；「重来」回到起点 0 步', JSON.stringify(kb));

  // 按固定路线走 24 步
  const run = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const dirs = ${JSON.stringify(DIRS)};
    const btn = ${JSON.stringify(BTN)};
    const log = [];
    for (let k = 0; k < dirs.length; k++) {
      const id = btn[dirs[k]];
      document.getElementById(id).click();
      log.push({
        d: dirs[k],
        pos: document.querySelector('.you').parentNode.dataset.i,
        steps: document.getElementById('steps').textContent,
        state: document.getElementById('state').textContent,
        outsideHidden: document.getElementById('outside').hidden,
        gameHidden: document.getElementById('game').hidden
      });
    }
    const justAfter = {
      state: document.getElementById('state').textContent,
      say: document.getElementById('say').textContent,
      outsideHidden: document.getElementById('outside').hidden,
      gameHidden: document.getElementById('game').hidden,
      over: document.getElementById('overlay').classList.contains('on')
    };
    await wait(120);
    const outside = {
      outsideHidden: document.getElementById('outside').hidden,
      gameHidden: document.getElementById('game').hidden,
      plaque: document.querySelector('#outside .plaque').textContent.replace(/\\s+/g, ''),
      outtext: document.querySelector('#outside .outtext').textContent,
      lookHidden: document.getElementById('lookBack').hidden,
      lookRect: document.getElementById('lookBack').getBoundingClientRect().height,
      say: document.getElementById('say').textContent,
      state: document.getElementById('state').textContent
    };
    // 已经出来了，再按方向键不应改变任何东西
    document.getElementById('up').click();
    outside.stepsAfter = document.getElementById('steps').textContent;
    outside.outsideStill = !document.getElementById('outside').hidden;
    return { log: log, justAfter: justAfter, outside: outside };
  })()`);

  const posOk = run.log.every(function (s, i) { return s.pos === String(PATH[i + 1]) && s.steps === String(i + 1); });
  chk(posOk, '24 步每一步都走到预定格（位置与步数逐一对应）', JSON.stringify(run.log.map(function (s) { return s.pos; }).join(',')));
  chk(run.log[22].outsideHidden && run.log[22].gameHidden === false && run.log[22].state === '在入口', '第 23 步时还在迷宫里、门外画面未出现', JSON.stringify(run.log[22]));
  chk(run.log[23].state === '走到门口了' && run.justAfter.outsideHidden && !run.justAfter.gameHidden && !run.justAfter.over, '第 24 步踏进 🚪：状态「走到门口了」，画面尚未切换，也没直接结局', JSON.stringify(run.justAfter));
  chk(run.outside.gameHidden && !run.outside.outsideHidden && run.outside.plaque === '入口', '随后切到门外：迷宫隐藏，牌子写着「入口」', JSON.stringify({ gameHidden: run.outside.gameHidden, plaque: run.outside.plaque }));
  chk(run.outside.outtext.includes('你走出了迷宫') && run.outside.outtext.includes('入口'), '门外文案：你走出了迷宫。门口的牌子上写着：入口', run.outside.outtext);
  chk(!run.outside.lookHidden && run.outside.lookRect >= 36 && run.outside.stepsAfter === '24' && run.outside.outsideStill, '出现「回头看」按钮（≥36px），出来后再按方向键不再移动', JSON.stringify({ lookHidden: run.outside.lookHidden, h: run.outside.lookRect }));
  await sleep(200);
  await p.shot('076-outside');

  // 点「回头看」→ 结局
  const look = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    document.getElementById('lookBack').click();
    const mid = { state: document.getElementById('state').textContent, say: document.getElementById('say').textContent, over: document.getElementById('overlay').classList.contains('on') };
    await wait(140);
    return { mid: mid, over: document.getElementById('overlay').classList.contains('on') };
  })()`);
  chk(look.mid.state === '回头' && look.mid.say.includes('回过头') && !look.mid.over, '点「回头看」：先回头，再出结局', JSON.stringify(look.mid));
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('出口一直在你身后'), '回头看 → 结局「出口一直在你身后。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('出口一直在你身后'), '结局文案点题', '');
  chk(String(end.stored).includes('FRAG-76'), '结局写入 FRAG-76', String(end.stored));
  await p.shot('076-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 076');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
