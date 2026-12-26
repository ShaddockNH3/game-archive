// 053 俄罗斯方块 · 永远是 S：按固定摆法放 6 块 S → 消 3 行 → 下一块变成「换个形状行吗」的方块 → 点它 → 「永远是 S。」结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/053-tetris-s/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    cells: document.querySelectorAll('#board .g').length,
    piece: document.querySelectorAll('#board .piece').length,
    lines: document.getElementById('lines').textContent,
    pieces: document.getElementById('pieces').textContent,
    phase: document.getElementById('board').dataset.phase,
    mini: document.querySelectorAll('#mini i').length,
    next: document.getElementById('nextName').textContent,
    wishOn: document.getElementById('wish').classList.contains('on'),
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(init.cells === 60 && init.piece === 4, '6×10 棋盘，开局落下一块 4 格 S', JSON.stringify({ cells: init.cells, piece: init.piece }));
  chk(init.lines === '0' && init.pieces === '0' && init.phase === 'play' && init.next === 'S', '初始 0 行 / 0 块 / 下一块是 S', JSON.stringify(init));
  chk(init.mini === 6 && !init.wishOn && !init.over, '右侧 NEXT 预览 2×3 格，无结局', JSON.stringify({ mini: init.mini, wishOn: init.wishOn }));
  await p.shot('053-start');

  // 固定摆法（与棋盘规则一一对应）：每块 = 若干左/右/旋转 + 落下
  const PLAN = [
    { pre: ['right'], lines: 0, mini: false },
    { pre: [], lines: 0, mini: false },
    { pre: ['rotate', 'left', 'left'], lines: 1, mini: true },
    { pre: ['left'], lines: 1, mini: false },
    { pre: ['left', 'left'], lines: 1, mini: false },
    { pre: ['rotate', 'right', 'right'], lines: 3, mini: true }
  ];

  // 先验证单个操作：先转再移动、再点落下，看 piece 仍为 4 格且 NEXT 变成竖的
  const seq = await p.evaluate(`(async () => {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var PLAN = ${JSON.stringify(PLAN)};
    var log = [];
    var stepsTaken = 0;
    for (var i = 0; i < PLAN.length; i++) {
      var step = PLAN[i];
      for (var k = 0; k < step.pre.length; k++) { document.getElementById(step.pre[k]).click(); stepsTaken++; await wait(8); }
      var before = {
        piece: document.querySelectorAll('#board .piece').length,
        miniVert: document.getElementById('mini').classList.contains('vert'),
        phase: document.getElementById('board').dataset.phase
      };
      document.getElementById('drop').click();
      for (var t = 0; t < 80; t++) {
        var ph = document.getElementById('board').dataset.phase;
        if (ph !== 'clearing') break;
        await wait(10);
      }
      await wait(20);
      log.push({
        i: i + 1, before: before,
        lines: document.getElementById('lines').textContent,
        pieces: document.getElementById('pieces').textContent,
        phase: document.getElementById('board').dataset.phase,
        pieceAfter: document.querySelectorAll('#board .piece').length,
        filled: document.querySelectorAll('#board .filled').length
      });
    }
    return {
      log: log,
      phase: document.getElementById('board').dataset.phase,
      lines: document.getElementById('lines').textContent,
      pieces: document.getElementById('pieces').textContent,
      wishOn: document.getElementById('wish').classList.contains('on'),
      wishText: document.getElementById('wish').textContent,
      say: document.getElementById('say').textContent,
      next: document.getElementById('nextName').textContent,
      stepsTaken: stepsTaken
    };
  })()`);
  chk(seq.log[0].before.piece === 4 && seq.log[0].phase === 'play' && seq.log[0].pieces === '1', '第 1 块落到最底，计数 +1', JSON.stringify(seq.log[0]));
  chk(seq.log[1].pieces === '2' && seq.log[1].filled === 8 && seq.log[1].lines === '0', '第 2 块叠上，堆了 8 格、还没消行', JSON.stringify(seq.log[1]));
  chk(seq.log[2].before.miniVert && seq.log[2].lines === '1' && seq.log[2].phase === 'play', '第 3 块：旋转成竖 S 后塞到左边，消掉第 1 行', JSON.stringify(seq.log[2]));
  chk(seq.log[3].lines === '1' && seq.log[4].lines === '1', '第 4、5 块只堆不消（仍是 1 行）', JSON.stringify([seq.log[3].lines, seq.log[4].lines]));
  chk(seq.log[5].lines === '3' && seq.log[5].phase === 'wish', '第 6 块消掉 2 行：累计 3 行，进入反转', JSON.stringify(seq.log[5]));
  chk(seq.phase === 'wish' && seq.wishOn && seq.pieces === '6' && seq.lines === '3', '消满 3 行：下一块停住，「换个形状行吗」方块出现', JSON.stringify({ phase: seq.phase, wishOn: seq.wishOn, pieces: seq.pieces }));
  chk(seq.wishText.includes('换个形状行吗') && seq.say.includes('换个形状行吗'), '下一块上的字是「换个形状行吗」', seq.wishText.replace(/\s+/g, ' '));
  await p.shot('053-wish');

  await p.evaluate(`document.getElementById('wish').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title === '永远是 S。', '点字块 → 结局「永远是 S。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('不是不想换') || end.body.includes('每一块，都是 S'), '结局卡写着「每一块，都是 S」', end.body.replace(/\s+/g, ' ').slice(0, 70));
  chk(String(end.stored).includes('FRAG-53'), '结局写入 FRAG-53', String(end.stored));
  await p.shot('053-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 053');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
