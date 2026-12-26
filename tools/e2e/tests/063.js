// 063 拆墙手：10×10 砖块；先验证「加厚砖要敲两下 / 普通砖一下就掉」，再循环点到 100 块全拆 → 露出字条 #note → 点字条 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/063-break-wall/index.html', 1100, 920);
  await sleep(250);
  const init = await p.evaluate(`({
    bricks: document.querySelectorAll('.brick').length,
    hard: document.querySelectorAll('.brick.hard').length,
    gone: document.querySelectorAll('.brick.gone').length,
    removed: document.getElementById('removed').textContent,
    hardHud: document.getElementById('hard').textContent,
    noteShown: document.getElementById('note').classList.contains('show'),
    noteText: document.getElementById('note').textContent.replace(/\\s+/g, ' ').trim(),
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(init.bricks === 100 && init.hard > 0 && init.hard < 100 && init.hardHud === '0/' + init.hard, '10×10 共 100 块砖，其中 ' + init.hard + ' 块加厚砖', JSON.stringify({ bricks: init.bricks, hard: init.hard, hardHud: init.hardHud }));
  chk(init.gone === 0 && init.removed === '0/100' && init.noteShown === false && init.over === false, '初始：一块没拆、字条未露出、无结局', JSON.stringify({ gone: init.gone, removed: init.removed }));
  chk(init.noteText.indexOf('后面没有墙，只有隔壁') >= 0, '字条内容「后面没有墙，只有隔壁」', init.noteText);
  await p.shot('063-start');

  // 字条未露出时点它无效
  const early = await p.evaluate(`(function () {
    document.getElementById('note').click();
    return { over: document.getElementById('overlay').classList.contains('on') };
  })()`);
  chk(early.over === false, '墙还没拆完时，字条点不动', JSON.stringify(early));

  // 普通砖一下 / 加厚砖两下
  const mech = await p.evaluate(`(function () {
    const soft = document.querySelector('.brick:not(.hard)');
    soft.click();
    const softGone = soft.classList.contains('gone');
    const hard = document.querySelector('.brick.hard');
    hard.click();
    const c1 = { gone: hard.classList.contains('gone'), cracked: hard.classList.contains('cracked'), hp: hard.dataset.hp, score: document.getElementById('score').textContent };
    hard.click();
    const c2 = { gone: hard.classList.contains('gone'), cracked: hard.classList.contains('cracked') };
    return {
      softGone, c1, c2,
      removed: document.getElementById('removed').textContent,
      score: document.getElementById('score').textContent,
      hardHud: document.getElementById('hard').textContent,
      msg: document.getElementById('msg').textContent
    };
  })()`);
  chk(mech.softGone && mech.removed === '2/100', '普通砖点一下即拆掉', JSON.stringify({ softGone: mech.softGone, removed: mech.removed }));
  chk(mech.c1.gone === false && mech.c1.cracked === true && mech.c1.hp === '1', '加厚砖第一下只敲裂（出现裂字、hp 2→1），不消失', JSON.stringify(mech.c1));
  chk(mech.c2.gone === true && mech.hardHud === '1/' + init.hard && mech.score === '40', '加厚砖第二下拆掉：重砖 1 块、两砖共 10+5+25=40 分', JSON.stringify({ c2: mech.c2, hardHud: mech.hardHud, score: mech.score }));
  await p.shot('063-mid');

  // 压缩 setTimeout，一直点剩下的砖直到字条露出
  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    let clicks = 0, sawNoteEarly = false;
    for (let i = 0; i < 600; i++) {
      const note = document.getElementById('note');
      if (note.classList.contains('show')) break;
      const b = document.querySelector('.brick:not(.gone)');
      if (!b) break;
      b.click();
      clicks++;
      await wait(4);
    }
    await wait(30);
    return {
      clicks,
      removed: document.getElementById('removed').textContent,
      gone: document.querySelectorAll('.brick.gone').length,
      left: document.querySelectorAll('.brick:not(.gone)').length,
      hardHud: document.getElementById('hard').textContent,
      score: document.getElementById('score').textContent,
      noteShown: document.getElementById('note').classList.contains('show'),
      noteVisible: getComputedStyle(document.getElementById('note')).pointerEvents,
      msg: document.getElementById('msg').textContent,
      overYet: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(res.removed === '100/100' && res.gone === 100 && res.left === 0, '100 块砖全部拆完', JSON.stringify({ removed: res.removed, gone: res.gone, left: res.left }));
  chk(res.clicks === 100 + init.hard - 3, '共需点击 100 + 加厚砖数 = ' + (100 + init.hard) + ' 次（前面机制验证已点 3 次）', 'clicks=' + res.clicks);
  const expectScore = (100 - init.hard) * 10 + init.hard * 30;
  chk(res.hardHud === init.hard + '/' + init.hard && res.score === String(expectScore), '加厚砖全部拆完，得分 = 普通砖×10 + 加厚砖×30 = ' + expectScore, res.score + ' / ' + res.hardHud);
  chk(res.noteShown && res.noteVisible === 'auto' && res.overYet === false, '拆完后字条露出且可点击（结局尚未弹出）', JSON.stringify({ noteShown: res.noteShown, pe: res.noteVisible }));
  chk(res.msg.includes('字条'), '提示玩家点字条', res.msg);
  await p.shot('063-note');

  // 点字条 → 结局
  await p.evaluate(`document.getElementById('note').click()`);
  await sleep(220);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    ovHard: document.getElementById('ovHard').textContent,
    ovScore: document.getElementById('ovScore').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over, '点字条 → 结局 overlay 弹出', JSON.stringify(end));
  chk(end.title.includes('只有隔壁'), '结局标题「后面没有墙，只有隔壁。」', end.title);
  chk(end.ovHard === init.hard + ' 块' && end.ovScore === String(expectScore), '结局账单：加厚砖 / 得分', end.ovHard + ' / ' + end.ovScore);
  chk(String(end.stored).includes('FRAG-63') && end.frag.includes('FRAG-63'), '结局写入 FRAG-63', String(end.stored));
  await p.shot('063-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 063');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
