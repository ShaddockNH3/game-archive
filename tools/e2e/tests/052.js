// 052 贪吃蛇 · 别吃自己：BFS 追固定果子 → 按方向按钮吃满 8 颗 → 回头看尾巴 → 「第 8 颗，是我的尾巴尖。」结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/052-snake-self/index.html', 1100, 920);
  await sleep(280);
  const init = await p.evaluate(`(function () {
    var head = document.querySelector('.seg.head');
    var food = document.querySelector('.food');
    return {
      cells: document.querySelectorAll('#field .g').length,
      segs: document.querySelectorAll('.seg').length,
      head: head ? [Number(head.dataset.r), Number(head.dataset.c)] : null,
      food: food ? [Number(food.dataset.r), Number(food.dataset.c)] : null,
      eaten: document.getElementById('eaten').textContent,
      dir: document.getElementById('field').dataset.dir,
      phase: document.getElementById('field').dataset.phase,
      lookOn: document.getElementById('look').classList.contains('on'),
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.cells === 144 && init.segs === 3 && init.eaten === '0', '12×12 棋盘、初始蛇长 3、已吃 0', JSON.stringify({ cells: init.cells, segs: init.segs, eaten: init.eaten }));
  chk(init.head && init.head[0] === 2 && init.head[1] === 9 && init.dir === 'right', '蛇头在 (2,9)，朝右', JSON.stringify(init.head));
  chk(init.food && init.food[0] === 2 && init.food[1] === 10, '第一颗果子在蛇头右前方 (2,10)', JSON.stringify(init.food));
  chk(init.phase === 'play' && init.dir === 'right' && !init.lookOn && !init.over, '初始可玩、无结局、无回头按钮', JSON.stringify({ phase: init.phase, dir: init.dir, lookOn: init.lookOn, over: init.over }));
  await p.shot('052-start');

  // 按「右」开始，再按反方向的「左」：不掉头撞自己
  const rev = await p.evaluate(`(async () => {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var before = document.getElementById('eaten').textContent;
    document.getElementById('right').click();
    await wait(40);
    document.getElementById('left').click();
    await wait(60);
    var f = document.getElementById('field');
    return { before: before, dir: f.dataset.dir, phase: f.dataset.phase, eaten: document.getElementById('eaten').textContent, segs: document.querySelectorAll('.seg').length };
  })()`);
  chk(rev.before === '0' && rev.dir === 'right' && rev.phase === 'play' && rev.eaten === '1', '按「右」起步吃掉第 1 颗；朝右时按「左」被忽略', JSON.stringify(rev));

  // 用 BFS 追每一颗果子：读 DOM → 算下一步 → 点方向按钮；吃满 8 颗进入「回头看」
  const drive = await p.evaluate(`(async () => {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var COLS = 12, ROWS = 12;
    var DIRS = [['up', -1, 0], ['down', 1, 0], ['left', 0, -1], ['right', 0, 1]];
    var BTN = { up: 'up', down: 'down', left: 'left', right: 'right' };
    function readState() {
      var field = document.getElementById('field');
      var segEls = [].slice.call(document.querySelectorAll('.seg'));
      var head = document.querySelector('.seg.head');
      var food = document.querySelector('.food');
      return {
        phase: field.dataset.phase, dir: field.dataset.dir,
        head: head ? [Number(head.dataset.r), Number(head.dataset.c)] : null,
        segs: segEls.map(function (e) { return [Number(e.dataset.r), Number(e.dataset.c)]; }),
        food: food ? [Number(food.dataset.r), Number(food.dataset.c)] : null
      };
    }
    function bfs(head, food, blocked, allowTail) {
      var key = function (r, c) { return r * COLS + c; };
      var prev = {}, q = [head];
      prev[key(head[0], head[1])] = null;
      var headKey = key(head[0], head[1]);
      while (q.length) {
        var cur = q.shift();
        if (cur[0] === food[0] && cur[1] === food[1]) break;
        for (var i = 0; i < DIRS.length; i++) {
          var nr = cur[0] + DIRS[i][1], nc = cur[1] + DIRS[i][2];
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
          var k = key(nr, nc);
          if (k in prev) continue;
          if (blocked[k] && !(allowTail && k === allowTail)) continue;
          prev[k] = cur;
          q.push([nr, nc]);
        }
      }
      var fk = key(food[0], food[1]);
      if (!(fk in prev)) return null;
      var path = [], cur = food;
      while (!(cur[0] === head[0] && cur[1] === head[1])) {
        path.unshift(cur);
        cur = prev[key(cur[0], cur[1])];
        if (!cur) return null;
      }
      return path; // 不含起点，path[0] 是下一步
    }
    var clicks = 0, dirsUsed = {}, eatenAt = {}, steps = 0, guard = 0;
    var lastEaten = 0;
    for (guard = 0; guard < 2600; guard++) {
      var s = readState();
      if (s.phase !== 'play') break;
      if (!s.head || !s.food) break;
      var blocked = {};
      for (var i = 1; i < s.segs.length; i++) blocked[s.segs[i][0] * COLS + s.segs[i][1]] = 1;
      var tail = s.segs[s.segs.length - 1];
      var path = bfs(s.head, s.food, blocked, 0) || bfs(s.head, s.food, blocked, tail[0] * COLS + tail[1]);
      if (!path) { return { fail: 'no-path', eaten: document.getElementById('eaten').textContent, head: s.head, food: s.food }; }
      var nxt = path[0], want = null;
      for (var d = 0; d < DIRS.length; d++) {
        if (s.head[0] + DIRS[d][1] === nxt[0] && s.head[1] + DIRS[d][2] === nxt[1]) want = DIRS[d][0];
      }
      if (want && want !== s.dir) {
        document.getElementById(BTN[want]).click();
        clicks++; dirsUsed[want] = (dirsUsed[want] || 0) + 1;
      }
      steps++;
      await wait(8);
      var eatenNow = Number(document.getElementById('eaten').textContent);
      if (eatenNow !== lastEaten) {
        eatenAt[eatenNow] = { len: document.querySelectorAll('.seg').length, head: readState().head };
        lastEaten = eatenNow;
      }
    }
    var f = document.getElementById('field');
    return {
      phase: f.dataset.phase, eaten: document.getElementById('eaten').textContent,
      len: document.querySelectorAll('.seg').length,
      tip: document.querySelectorAll('.tip').length,
      foodLeft: document.querySelectorAll('.food').length,
      headLook: !!document.querySelector('.seg.head.look'),
      lookOn: document.getElementById('look').classList.contains('on'),
      say: document.getElementById('say').textContent,
      clicks: clicks, dirsUsed: dirsUsed, steps: steps, eatenAt: eatenAt
    };
  })()`);
  chk(!drive.fail, 'BFS 始终能找到下一颗果子的路', JSON.stringify(drive.fail || null));
  chk(drive.dirsUsed && drive.dirsUsed.left > 0 && drive.dirsUsed.down > 0 && drive.dirsUsed.right > 0, '过程中用到了右 / 下 / 左 三个方向按钮', JSON.stringify(drive.dirsUsed));
  chk(drive.eatenAt && drive.eatenAt['1'] && drive.eatenAt['1'].len === 4, '吃到第 1 颗后蛇长 4', JSON.stringify(drive.eatenAt && drive.eatenAt['1']));
  chk(drive.eaten === '8' && drive.eatenAt['8'] && drive.len + drive.tip === 11, '吃满 8 颗，蛇身 11 格（其中尾尖 1 格）', JSON.stringify({ eaten: drive.eaten, segs: drive.len, tip: drive.tip }));
  chk(drive.phase === 'end' && drive.lookOn && drive.headLook, '第 8 颗后蛇停住、蛇头回头、出现「回头看尾巴」按钮', JSON.stringify({ phase: drive.phase, lookOn: drive.lookOn, headLook: drive.headLook }));
  chk(drive.say.includes('尾巴尖') && drive.tip === 1, '提示里写着「第 8 颗，是我的尾巴尖。」且尾巴尖亮起', drive.say);
  await p.shot('052-end');

  await p.evaluate(`document.getElementById('look').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('尾巴尖'), '点「回头看尾巴」→ 结局「第 8 颗，是我的尾巴尖。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('难怪一直吃不完'), '结局卡写着「难怪一直吃不完。」', end.body.slice(0, 60).replace(/\\s+/g, ' '));
  chk(String(end.stored).includes('FRAG-52'), '结局写入 FRAG-52', String(end.stored));
  await p.shot('052-over');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 052');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
