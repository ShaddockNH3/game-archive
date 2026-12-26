// 025 井字棋 · 它只差一格：它只堵不赢 → 三局平局 → 第 4 局棋盘外多一格 → 点它结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/025-tic-tac-toe/index.html', 1000, 940);
  await sleep(300);
  const init = await p.evaluate(`({
    cells: document.querySelectorAll('.cell').length,
    empty: document.querySelectorAll('.cell:not(:disabled)').length,
    extraHidden: document.getElementById('extra').hidden,
    round: document.getElementById('round').textContent,
    ties: document.getElementById('ties').textContent,
    turn: document.getElementById('turn').textContent
  })`);
  chk(init.cells === 9 && init.empty === 9 && init.extraHidden && init.round === '1' && init.ties === '0', '9 个格子、第 1 局、无额外格', JSON.stringify(init));
  chk(init.turn === '轮到你了', '初始提示轮到玩家', init.turn);
  await p.shot('025-start');

  // 先走一步：玩家 X，电脑 O（压缩它的思考延时）
  const first = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    document.querySelector('.cell[data-i="0"]').click();
    const mid = { myX: document.querySelectorAll('.cell.x').length, disabledAfterClick: document.querySelectorAll('.cell:not(:disabled)').length };
    await wait(80);
    return {
      mid,
      x: document.querySelectorAll('.cell.x').length,
      o: document.querySelectorAll('.cell.o').length,
      turn: document.getElementById('turn').textContent,
      say: document.getElementById('say').textContent
    };
  })()`);
  chk(first.mid.myX === 1 && first.mid.disabledAfterClick === 0, '落子后先显示 X，思考期间棋盘锁住', JSON.stringify(first.mid));
  chk(first.x === 1 && first.o === 1 && first.turn === '轮到你了', '电脑立刻回敬一个 O，轮回到玩家', JSON.stringify({ x: first.x, o: first.o, turn: first.turn }));

  // 连玩三局平局，再点第 4 局外面多出的那一格
  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const sleep = (ms) => new Promise(r => st(r, Math.min(ms, 30)));
    let blockedSeen = 0, steps = 0, roundsSeen = [];
    for (let guard = 0; guard < 900; guard++) {
      if (document.getElementById('overlay').classList.contains('on')) break;
      const extra = document.getElementById('extra');
      const next = document.getElementById('next');
      if (!extra.hidden) break;
      if (next.hidden === false) {
        roundsSeen.push(document.getElementById('ties').textContent + ':' + next.textContent);
        next.click();
        await sleep(40);
        continue;
      }
      const c = document.querySelector('.cell:not(:disabled)');
      if (c) { c.click(); steps++; }
      await sleep(30);
      blockedSeen = Math.max(blockedSeen, document.querySelectorAll('.cell.blocked').length);
    }
    return {
      blockedSeen, steps, roundsSeen,
      extraShown: !document.getElementById('extra').hidden,
      round: document.getElementById('round').textContent,
      ties: document.getElementById('ties').textContent,
      say: document.getElementById('say').textContent
    };
  })()`);
  chk(res.ties === '3' && res.round === '4', '连平 3 局后进入第 4 局', JSON.stringify({ ties: res.ties, round: res.round, roundsSeen: res.roundsSeen }));
  chk(res.extraShown && res.say.includes('多出来一格'), '第 4 局棋盘外出现额外的一格', JSON.stringify({ extraShown: res.extraShown, say: res.say }));
  await p.shot('025-extra');

  await p.evaluate(`document.getElementById('extra').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('第 10 格'), '点棋盘外那一格 → 结局「第 10 格」', JSON.stringify(end));
  chk(String(end.stored).includes('FRAG-25'), '结局写入 FRAG-25', String(end.stored));
  await p.shot('025-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 025');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
