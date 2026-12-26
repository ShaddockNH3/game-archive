// 087 弹弓小鸟 · 它只是个气球：两发打飞两只猪，第 3 发猪举白旗自称气球 → 戳破 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/087-slingshot-bird/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`({
    level: document.getElementById('scene').dataset.level,
    phase: document.getElementById('scene').dataset.phase,
    face: document.getElementById('pigFace').textContent,
    act: document.getElementById('shoot').dataset.act,
    btnText: document.getElementById('shoot').textContent,
    disabled: document.getElementById('shoot').disabled,
    lvl: document.getElementById('lvl').textContent,
    hits: document.getElementById('hits').textContent,
    shots: document.getElementById('shots').textContent,
    bubble: document.getElementById('bubble').textContent,
    pigClass: document.getElementById('pig').className
  })`);
  chk(init.level === '1' && init.phase === 'aim' && init.face === '🐷' && init.lvl === '1 / 3', '初始：第 1 关、普通猪、阶段的 aim', JSON.stringify(init));
  chk(!init.disabled && init.act === 'shoot' && init.btnText.indexOf('发') >= 0 && init.bubble === '', '初始：发射按钮可用、无对白气泡', JSON.stringify(init));
  await p.shot('087-start');

  // 加速计时器，打完三发
  const run = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var btn = document.getElementById('shoot'), pig = document.getElementById('pig');
    var scene = document.getElementById('scene');
    async function waitFor(fn, max) { for (var k = 0; k < (max || 400); k++) { if (fn()) return true; await wait(5); } return false; }
    var out = { shots: [] };

    // 第 1 发
    btn.click();
    out.shots.push({ flyingDisabled: btn.disabled, phase: scene.dataset.phase });
    out.l1 = await waitFor(function () { return scene.dataset.level === '2' && !btn.disabled; });
    out.after1 = {
      hits: document.getElementById('hits').textContent,
      shots: document.getElementById('shots').textContent,
      face: document.getElementById('pigFace').textContent,
      msg: document.getElementById('msg').textContent,
      log: document.querySelectorAll('#log .row').length,
      logText: [].slice.call(document.querySelectorAll('#log .row .what')).map(function (e) { return e.textContent; }).join(' | ')
    };

    // 第 2 发
    btn.click();
    out.l2 = await waitFor(function () { return scene.dataset.level === '3' && !btn.disabled; });
    out.after2 = {
      hits: document.getElementById('hits').textContent,
      face: document.getElementById('pigFace').textContent,
      msg: document.getElementById('msg').textContent,
      log: document.querySelectorAll('#log .row').length,
      logText: [].slice.call(document.querySelectorAll('#log .row .what')).map(function (e) { return e.textContent; }).join(' | ')
    };

    // 第 3 发
    btn.click();
    out.l3 = await waitFor(function () { return scene.dataset.phase === 'flag' && !btn.disabled; });
    out.after3 = {
      hits: document.getElementById('hits').textContent,
      shots: document.getElementById('shots').textContent,
      phase: scene.dataset.phase,
      pigClass: pig.className,
      flagShown: getComputedStyle(pig.querySelector('.flag')).display,
      bubble: document.getElementById('bubble').textContent,
      bubbleShown: getComputedStyle(document.getElementById('bubble')).display,
      btnText: btn.textContent,
      btnAct: btn.dataset.act,
      msg: document.getElementById('msg').textContent,
      log: document.querySelectorAll('#log .row').length
    };
    window.setTimeout = st;
    return out;
  })()`);
  chk(run.shots[0].flyingDisabled && run.shots[0].phase === 'flying', '点「发射」后进入飞行阶段并锁定按钮', JSON.stringify(run.shots[0]));
  chk(run.l1 && run.after1.hits === '1' && run.after1.shots === '1' && run.after1.face === '🐗', '第 1 发命中第 1 只猪，自动进入第 2 关（🐗）', JSON.stringify(run.after1));
  chk(run.after1.logText === '第 1 关 · 命中' && run.after1.logText.indexOf('命中') >= 0 && run.after1.log === 1, '第 1 关命中写入日志', run.after1.logText);
  chk(run.l2 && run.after2.hits === '2' && run.after2.log === 2 && run.after2.logText.indexOf('第 2 关 · 命中') >= 0 && run.after2.msg.indexOf('第 3 关') >= 0, '第 2 发命中第 2 只猪，进入第 3 关', JSON.stringify(run.after2));
  chk(run.l3 && run.after3.phase === 'flag' && run.after3.hits === '2' && run.after3.shots === '3', '第 3 发未命中：第 3 只猪进入白旗阶段，命中数停在 2', JSON.stringify(run.after3));
  chk(/flag/.test(run.after3.pigClass) && run.after3.flagShown !== 'none' && run.after3.bubbleShown !== 'none', '白旗与对白气泡真实显示', JSON.stringify(run.after3));
  chk(run.after3.bubble === '别打了，我只是个气球。', '第 3 只猪说「别打了，我只是个气球。」', run.after3.bubble);
  chk(run.after3.btnAct === 'poke' && run.after3.btnText.indexOf('戳破') >= 0, '按钮变为「戳破气球」', run.after3.btnText);
  await p.shot('087-flag');

  // 戳破白旗猪（点猪本身）→ 结局
  const endRun = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    document.getElementById('pig').click();
    var mid = {
      popping: document.getElementById('scene').dataset.phase,
      popClass: document.getElementById('pig').classList.contains('pop'),
      msg: document.getElementById('msg').textContent
    };
    for (var k = 0; k < 400 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(5);
    window.setTimeout = st;
    return {
      mid: mid,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      phase: document.getElementById('scene').dataset.phase,
      hits: document.getElementById('hits').textContent
    };
  })()`);
  chk(endRun.mid.popping && endRun.mid.popClass && endRun.mid.msg.indexOf('橡胶皮') >= 0, '点白旗猪：气球被戳破', JSON.stringify(endRun.mid));
  chk(endRun.over && endRun.title.indexOf('气球') >= 0, '结局出现：标题「它只是个气球。」', JSON.stringify(endRun));
  chk(String(endRun.stored).indexOf('FRAG-87') >= 0, '结局写入 FRAG-87', String(endRun.stored));
  await p.shot('087-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 087');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
