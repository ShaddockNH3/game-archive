// 055 吃豆人 · 镜中豆：固定方向序列走完迷宫 → 吃满 8 颗豆 → 终点镜子里出现另一个你 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/055-pac-mirror/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function () {
    var pac = document.getElementById('pac');
    var cells = document.querySelectorAll('#stage .c');
    var walls = 0, opens = 0, dots = 0;
    for (var i = 0; i < cells.length; i++) {
      if (cells[i].classList.contains('wall')) walls++;
      if (cells[i].classList.contains('open')) opens++;
      if (cells[i].querySelector('.dot')) dots++;
    }
    return {
      cells: cells.length, walls: walls, opens: opens, dots: dots,
      mirror: document.querySelectorAll('#stage .mirror').length,
      at: [Number(pac.dataset.r), Number(pac.dataset.c)],
      eaten: document.getElementById('eaten').textContent,
      left: document.getElementById('dots').textContent,
      steps: document.getElementById('steps').textContent,
      phase: document.getElementById('stage').dataset.phase,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.cells === 81 && init.walls === 47 && init.opens === 34, '9×9 迷宫：47 面墙、34 格走廊', JSON.stringify({ cells: init.cells, walls: init.walls, opens: init.opens }));
  chk(init.dots === 8 && init.mirror === 1, '迷宫里有 8 颗豆和 1 面镜子', JSON.stringify({ dots: init.dots, mirror: init.mirror }));
  chk(init.at[0] === 1 && init.at[1] === 1 && init.eaten === '0' && init.left === '8' && init.steps === '0', '吃豆人停在 (1,1)，0/8 颗，0 步', JSON.stringify(init));
  chk(init.phase === 'play' && !init.over, '初始可玩、无结局', JSON.stringify({ phase: init.phase, over: init.over }));
  await p.shot('055-start');

  // 撞墙：上、左都是墙，位置不变
  const wall = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    document.getElementById('up').click();
    await wait(15);
    document.getElementById('left').click();
    await wait(15);
    var pac = document.getElementById('pac');
    return { at: [Number(pac.dataset.r), Number(pac.dataset.c)], steps: document.getElementById('steps').textContent, say: document.getElementById('say').textContent, eaten: document.getElementById('eaten').textContent };
  })()`);
  chk(wall.at[0] === 1 && wall.at[1] === 1 && wall.steps === '0' && wall.say.indexOf('墙') >= 0, '撞墙时原地不动并提示「那边是墙」', JSON.stringify(wall));

  // 固定方向序列：右×6，下×2，左×6，下×2，右×6，下×2，左×6 —— 走完整条走廊到镜子
  const drive = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var SEQ = [];
    function rep(id, n) { for (var i = 0; i < n; i++) SEQ.push(id); }
    rep('right', 6); rep('down', 2); rep('left', 6); rep('down', 2); rep('right', 6); rep('down', 2); rep('left', 6);
    var marks = {}, pacTrace = [];
    for (var k = 0; k < SEQ.length; k++) {
      document.getElementById(SEQ[k]).click();
      await wait(12);
      var pac = document.getElementById('pac');
      var e = document.getElementById('eaten').textContent;
      if (!marks['eat' + e]) marks['eat' + e] = { step: k + 1, at: [Number(pac.dataset.r), Number(pac.dataset.c)], left: document.getElementById('dots').textContent };
      if (k === SEQ.length - 1) pacTrace.push([Number(pac.dataset.r), Number(pac.dataset.c)]);
    }
    var stage = document.getElementById('stage');
    return {
      marks: marks, steps: SEQ.length,
      eaten: document.getElementById('eaten').textContent,
      left: document.getElementById('dots').textContent,
      moves: document.getElementById('steps').textContent,
      at: [Number(document.getElementById('pac').dataset.r), Number(document.getElementById('pac').dataset.c)],
      phase: stage.dataset.phase,
      mirroring: stage.classList.contains('mirroring'),
      twins: document.querySelectorAll('#stage .twin').length,
      glow: document.querySelectorAll('#stage .mirror.glow').length,
      say: document.getElementById('say').textContent,
      goal: document.getElementById('goal').textContent,
      overNow: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  const m = drive.marks;
  chk(m.eat1 && m.eat1.at[0] === 1 && m.eat1.at[1] === 3, '第 2 步吃到第 1 颗豆 (1,3)', JSON.stringify(m.eat1));
  chk(m.eat4 && m.eat4.step === 11 && m.eat4.left === '4', '第 11 步吃到第 4 颗豆，剩 4 颗', JSON.stringify(m.eat4));
  chk(m.eat8 && m.eat8.at[0] === 6 && m.eat8.at[1] === 7 && m.eat8.left === '0', '第 8 颗豆在 (6,7)，吃完剩 0', JSON.stringify(m.eat8));
  chk(drive.eaten === '8' && drive.left === '0' && drive.moves === '30' && drive.at[0] === 7 && drive.at[1] === 1, '30 步走到镜子 (7,1)，8 颗豆清空', JSON.stringify({ eaten: drive.eaten, left: drive.left, moves: drive.moves, at: drive.at }));
  chk(drive.phase === 'mirror' && drive.mirroring && drive.glow === 1 && drive.twins === 1, '踏进镜子：镜中出现另一个吃豆人（.twin 亮起）', JSON.stringify({ phase: drive.phase, mirroring: drive.mirroring, glow: drive.glow, twins: drive.twins }));
  chk(drive.say.indexOf('镜子里也有一个你') >= 0 && drive.goal === '镜中人', '提示「镜子里也有一个你」', drive.say);
  chk(drive.overNow === false, '镜子动画先出现，尚未弹出结局', String(drive.overNow));
  await p.shot('055-mirror');

  // 照镜子的那一瞬之后，结局自动弹出
  await sleep(1500);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.indexOf('镜子里也有一个你在吃') >= 0, '结局标题「最后那颗豆，镜子里也有一个你在吃。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.indexOf('一共还是 8 颗') >= 0, '结局卡写着「一共还是 8 颗」', end.body.replace(/\s+/g, ' ').slice(0, 60));
  chk(String(end.stored).includes('FRAG-55'), '结局写入 FRAG-55', String(end.stored));
  await p.shot('055-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 055');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
