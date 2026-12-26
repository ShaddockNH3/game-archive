// 088 保龄球 · 第四球：瞄准 → 前三球全中（X X X）→ 球道滚回一颗球（#back-ball）→ 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/088-bowling/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`(function(){
    return {
      phase: document.getElementById('scene').dataset.phase,
      ball: document.getElementById('scene').dataset.ball,
      pins: document.querySelectorAll('#pins .pin').length,
      down: document.querySelectorAll('#pins .pin.down').length,
      ballLeft: document.getElementById('ball').style.left,
      guideLeft: document.getElementById('guide').style.left,
      frames: ['f1','f2','f3','f4'].map(function (id) { return document.getElementById(id).textContent; }).join(','),
      strikes: document.getElementById('strikes').textContent,
      score: document.getElementById('score').textContent,
      cur: document.getElementById('cur').textContent,
      rollDisabled: document.getElementById('roll').disabled,
      backHidden: document.getElementById('backWrap').hidden
    };
  })()`);
  chk(init.phase === 'aim' && init.ball === '1' && init.pins === 10 && init.down === 0, '初始：第 1 球、10 个球瓶立着', JSON.stringify(init));
  chk(init.ballLeft === '50%' && init.guideLeft === '50%' && init.frames === '–,–,–,–' && init.strikes === '0' && init.score === '0', '初始：瞄准居中、记分板全空、0 分', JSON.stringify(init));
  chk(!init.rollDisabled && init.backHidden && init.cur === '1 / 3', '初始：投球可用、无返回球', JSON.stringify(init));
  await p.shot('088-start');

  // 瞄准：左、左、右 → 50% → 40%
  const aimed = await p.evaluate(`(function(){
    document.getElementById('left').click();
    document.getElementById('left').click();
    var a = document.getElementById('ball').style.left;
    document.getElementById('right').click();
    return {
      afterTwoLeft: a,
      now: document.getElementById('ball').style.left,
      guide: document.getElementById('guide').style.left
    };
  })()`);
  chk(aimed.afterTwoLeft === '30%' && aimed.now === '40%' && aimed.guide === '40%', '◀ ▶ 可调整瞄准位置（50% → 30% → 40%），指示线跟随', JSON.stringify(aimed));
  await p.shot('088-aim');

  // 三球全中 → 返回球登场并到位
  const run = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var roll = document.getElementById('roll');
    var scene = document.getElementById('scene');
    async function waitFor(fn, max) { for (var k = 0; k < (max || 600); k++) { if (fn()) return true; await wait(4); } return false; }
    var out = { balls: [] };

    for (var i = 1; i <= 3; i++) {
      roll.click();
      var snap = {
        locked: roll.disabled && document.getElementById('left').disabled && document.getElementById('right').disabled,
        phase: scene.dataset.phase
      };
      if (i < 3) {
        await waitFor(function () { return scene.dataset.phase === 'aim' && scene.dataset.ball === String(i + 1); });
        snap.after = {
          ball: scene.dataset.ball,
          phase: scene.dataset.phase,
          frames: ['f1','f2','f3','f4'].map(function (id) { return document.getElementById(id).textContent; }).join(','),
          strikes: document.getElementById('strikes').textContent,
          score: document.getElementById('score').textContent,
          down: document.querySelectorAll('#pins .pin.down').length,
          rollEnabled: !roll.disabled,
          msg: document.getElementById('msg').textContent,
          cur: document.getElementById('cur').textContent
        };
      } else {
        await waitFor(function () { return !document.getElementById('backWrap').hidden; });
        snap.hit = {
          strikes: document.getElementById('strikes').textContent,
          score: document.getElementById('score').textContent,
          frames: ['f1','f2','f3','f4'].map(function (id) { return document.getElementById(id).textContent; }).join(','),
          down: document.querySelectorAll('#pins .pin.down').length,
          rollLocked: roll.disabled,
          ballHidden: document.getElementById('ball').classList.contains('hide'),
          backHiddenBefore: document.getElementById('backWrap').hidden,
          msg: document.getElementById('msg').textContent
        };
        await waitFor(function () { return document.getElementById('back-ball').classList.contains('arrived'); });
        await wait(320); // 等「点它」标签淡入（真实 CSS transition）
        snap.back = {
          hidden: document.getElementById('backWrap').hidden,
          arrived: document.getElementById('back-ball').classList.contains('arrived'),
          wrapArrived: document.getElementById('backWrap').classList.contains('arrived'),
          tagOpacity: getComputedStyle(document.querySelector('.btag')).opacity,
          tagText: document.querySelector('.btag').textContent,
          phase: scene.dataset.phase,
          f4: document.getElementById('f4').textContent,
          f4Class: document.getElementById('f4').className,
          cur: document.getElementById('cur').textContent,
          msg: document.getElementById('msg').textContent,
          log: [].slice.call(document.querySelectorAll('#log .row .what')).map(function (e) { return e.textContent; }).join(' | '),
          rect: (function () { var r = document.getElementById('back-ball').getBoundingClientRect(); var sc = scene.getBoundingClientRect(); return { bottomInScene: Math.round(r.bottom - sc.top), sceneH: Math.round(sc.height) }; })()
        };
      }
      out.balls.push(snap);
    }
    window.setTimeout = st;
    return out;
  })()`);

  const b1 = run.balls[0], b2 = run.balls[1], b3 = run.balls[2];
  chk(b1.locked && b1.phase === 'rolling', '第 1 球：点「投球」后进入滚动、方向键与投球锁定', JSON.stringify(b1));
  chk(b1.after.ball === '2' && b1.after.frames === 'X,–,–,–' && b1.after.strikes === '1' && b1.after.score === '10' && b1.after.down === 0 && b1.after.rollEnabled && b1.after.cur === '2 / 3', '第 1 球全中：记分板 X、10 分，球瓶重置进入第 2 球', JSON.stringify(b1.after));
  chk(b2.after.ball === '3' && b2.after.frames === 'X,X,–,–' && b2.after.strikes === '2' && b2.after.score === '20' && b2.after.rollEnabled, '第 2 球全中：X X、20 分，进入第 3 球', JSON.stringify(b2.after));
  chk(b3.hit.strikes === '3' && b3.hit.score === '30' && b3.hit.frames === 'X,X,X,–' && b3.hit.down === 10 && b3.hit.rollLocked && b3.hit.ballHidden, '第 3 球全中：X X X、30 分、球瓶不重置、投球锁定', JSON.stringify(b3.hit));
  chk(b3.hit.msg.indexOf('滚回来') >= 0 && b3.back.hidden === false, '第 3 球后提示「有颗球正慢慢滚回来」', b3.hit.msg);
  chk(b3.back.arrived && b3.back.wrapArrived && b3.back.tagOpacity === '1' && b3.back.tagText === '点它', '返回球 #back-ball 滚到位并亮起「点它」', JSON.stringify(b3.back));
  chk(b3.back.phase === 'returned' && b3.back.f4 === '你' && b3.back.f4Class.indexOf('you') >= 0 && b3.back.cur === '4 / 3', '记分板第 4 格变成「你」', JSON.stringify({ phase: b3.back.phase, f4: b3.back.f4, cls: b3.back.f4Class, cur: b3.back.cur }));
  chk(b3.back.msg.indexOf('点一下它') >= 0 && b3.back.log.indexOf('第 4 球回来') >= 0, '提示点击脚边的球，日志记录「第 4 球回来」', b3.back.msg);
  chk(b3.back.rect.bottomInScene > b3.back.rect.sceneH * 0.75, '返回球停在球道靠近玩家的下端', JSON.stringify(b3.back.rect));
  await p.shot('088-backball');

  // 点返回球 → 结局
  const endRun = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    document.getElementById('back-ball').click();
    var mid = {
      phase: document.getElementById('scene').dataset.phase,
      msg: document.getElementById('msg').textContent,
      lastLog: (function () { var rows = document.querySelectorAll('#log .row'); return rows[rows.length - 1].querySelector('.what').textContent; })()
    };
    for (var k = 0; k < 600 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(4);
    window.setTimeout = st;
    return {
      mid: mid,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      strikes: document.getElementById('strikes').textContent,
      score: document.getElementById('score').textContent
    };
  })()`);
  chk(endRun.mid.phase === 'grabbed' && endRun.mid.msg.indexOf('捡了起来') >= 0 && endRun.mid.lastLog.indexOf('捡起来了') >= 0, '点返回球：把它捡起来（指孔正好扣住）', JSON.stringify(endRun.mid));
  chk(endRun.over && endRun.title.indexOf('第四球') >= 0, '结局出现：标题「第四球滚回来的是你自己。」', endRun.title);
  chk(String(endRun.stored).indexOf('FRAG-88') >= 0, '结局写入 FRAG-88', String(endRun.stored));
  chk(endRun.strikes === '3' && endRun.score === '30', '结局时记分 3 全中 / 30 分', endRun.strikes + ' / ' + endRun.score);
  await p.shot('088-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 088');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
