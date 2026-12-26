// 092 来电显示 · 你什么时候回来：5 通电话 接听 → 继续… → 挂断；第 5 通来电人是「你」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/092-fake-call/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`(function(){
    var phone = document.getElementById('phone'), mb = document.getElementById('mainBtn'), ig = document.getElementById('ignore');
    return {
      phase: phone.dataset.phase, call: phone.dataset.call, line: phone.dataset.line,
      cname: document.getElementById('cname').textContent,
      csub: document.getElementById('csub').textContent,
      avatar: document.getElementById('avatar').textContent,
      btnText: mb.textContent, btnAct: mb.dataset.act, btnDisabled: mb.disabled,
      ignoreDisabled: ig.disabled,
      waveShown: getComputedStyle(document.getElementById('wave') || document.querySelector('.wave')).display,
      talkShown: getComputedStyle(document.getElementById('talk')).display,
      endedShown: getComputedStyle(document.getElementById('ended')).display,
      callStat: document.getElementById('callStat').textContent,
      answered: document.getElementById('answered').textContent,
      hung: document.getElementById('hung').textContent,
      rows: document.querySelectorAll('#callLog .crow').length,
      emptyNote: !!document.getElementById('logEmpty'),
      msg: document.getElementById('msg').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.phase === 'ring' && init.call === '1' && init.cname === '妈妈' && init.csub.indexOf('138') >= 0 && init.avatar === '妈', '初始来电：第 1 通，来电显示「妈妈」', JSON.stringify(init));
  chk(init.btnText === '接 听' && init.btnAct === 'answer' && !init.btnDisabled && !init.ignoreDisabled, '初始：主按钮「接听」可点，「忽略」可点', JSON.stringify(init));
  chk(init.waveShown === 'flex' && init.talkShown === 'none' && init.endedShown === 'none', '来电中：铃音波形显示，对话区与结束区隐藏', JSON.stringify(init));
  chk(init.callStat === '1 / 5' && init.answered === '0' && init.hung === '0' && init.rows === 0 && init.emptyNote && !init.over, '初始：1 / 5、已接听 0、已挂断 0、无通话记录、无结局', JSON.stringify(init));
  await p.shot('092-start');

  // 「忽略」按不掉：来电还是同一通
  const ig = await p.evaluate(`(function(){
    var mb = document.getElementById('mainBtn');
    document.getElementById('ignore').click();
    var phone = document.getElementById('phone');
    var shaking = phone.classList.contains('shake');
    var msg1 = document.getElementById('msg').textContent;
    document.getElementById('ignore').click();
    var msg2 = document.getElementById('msg').textContent;
    return {
      shaking: shaking, msg1: msg1, msg2: msg2,
      phase: phone.dataset.phase, call: phone.dataset.call,
      cname: document.getElementById('cname').textContent,
      act: mb.dataset.act, rows: document.querySelectorAll('#callLog .crow').length
    };
  })()`);
  chk(ig.shaking && ig.msg1.indexOf('忽略') >= 0 && ig.phase === 'ring' && ig.call === '1' && ig.cname === '妈妈' && ig.rows === 0, '按「忽略」：手机抖动提示，但同一通来电仍在响', JSON.stringify(ig));
  chk(ig.msg2.indexOf('第 2 次') >= 0, '连续按「忽略」会累加提示', ig.msg2);
  await sleep(500);

  // 第 1 通：接听 → 继续 → …
  const talk1 = await p.evaluate(`(function(){
    var mb = document.getElementById('mainBtn'), phone = document.getElementById('phone');
    var out = {};
    mb.click();
    out.afterAnswer = {
      phase: phone.dataset.phase, line: phone.dataset.line,
      line0: document.getElementById('tline').textContent,
      dots: document.getElementById('lineDots').textContent,
      btnText: mb.textContent, act: mb.dataset.act,
      ignoreDisabled: document.getElementById('ignore').disabled,
      answered: document.getElementById('answered').textContent,
      talkShown: getComputedStyle(document.getElementById('talk')).display,
      waveShown: getComputedStyle(document.querySelector('.wave')).display
    };
    mb.click(); // 继续
    out.afterNext = {
      line: phone.dataset.line,
      line1: document.getElementById('tline').textContent,
      dots: document.getElementById('lineDots').textContent,
      btnText: mb.textContent, act: mb.dataset.act
    };
    return out;
  })()`);
  const c1 = { msgs: ['您好，这里是安心理财，恭喜您获得一张免年费信用卡——', '您妈妈在我们这儿办了一张，留的紧急联系人是您。'] };
  chk(talk1.afterAnswer.phase === 'talk' && talk1.afterAnswer.line0.indexOf('安心理财') >= 0 && talk1.afterAnswer.act === 'next' && talk1.afterAnswer.btnText === '继 续', '第 1 通接听：进入通话，显示第 1 句，按钮变「继续」', JSON.stringify(talk1.afterAnswer));
  chk(talk1.afterAnswer.dots === '● ○ ○' && talk1.afterAnswer.answered === '1' && talk1.afterAnswer.ignoreDisabled, '通话中：圆点进度 ● ○ ○、已接听 1、「忽略」禁用', JSON.stringify(talk1.afterAnswer));
  chk(talk1.afterAnswer.talkShown === 'flex' && talk1.afterAnswer.waveShown === 'none', '通话中：对话区显示、铃音波形隐藏', JSON.stringify(talk1.afterAnswer));
  chk(talk1.afterNext.line === '1' && talk1.afterNext.line1 === c1.msgs[1] && talk1.afterNext.dots === '○ ● ○' && talk1.afterNext.act === 'next', '点「继续」推进到第 2 句，圆点进度 ○ ● ○', JSON.stringify(talk1.afterNext));
  await sleep(320); // 等台词淡入完成再截图
  await p.shot('092-talk');

  // 第 1 通：继续 → 最后一句「挂断」→ 自动进入第 2 通
  const hang1 = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var mb = document.getElementById('mainBtn'), phone = document.getElementById('phone');
    mb.click(); // 继续到第 3 句
    var last = {
      line: phone.dataset.line,
      line2: document.getElementById('tline').textContent,
      dots: document.getElementById('lineDots').textContent,
      btnText: mb.textContent, act: mb.dataset.act
    };
    mb.click(); // 挂断
    var ended = {
      phase: phone.dataset.phase, btnDisabled: mb.disabled, act: mb.dataset.act,
      hung: document.getElementById('hung').textContent,
      endedNote: document.getElementById('endedNote').textContent,
      endedShown: getComputedStyle(document.getElementById('ended')).display,
      talkShown: getComputedStyle(document.getElementById('talk')).display,
      lastRow: (function () { var rs = document.querySelectorAll('#callLog .crow'); var r = rs[rs.length - 1]; return r ? r.textContent : ''; })(),
      rows: document.querySelectorAll('#callLog .crow').length,
      msg: document.getElementById('msg').textContent
    };
    var got2 = false;
    for (var k = 0; k < 600; k++) {
      if (phone.dataset.call === '2' && phone.dataset.phase === 'ring' && !mb.disabled) { got2 = true; break; }
      await wait(3);
    }
    window.setTimeout = st;
    return { last: last, ended: ended, got2: got2, call2: { name: document.getElementById('cname').textContent, avatar: document.getElementById('avatar').textContent, btnText: mb.textContent, act: mb.dataset.act, callStat: document.getElementById('callStat').textContent } };
  })()`);
  chk(hang1.last.line === '2' && hang1.last.line2 === '她说，让您也办一张。' && hang1.last.dots === '○ ○ ●' && hang1.last.btnText === '挂 断' && hang1.last.act === 'hang', '最后一句「她说，让您也办一张。」时按钮变「挂断」', JSON.stringify(hang1.last));
  chk(hang1.ended.phase === 'ended' && hang1.ended.btnDisabled && hang1.ended.hung === '1' && hang1.ended.endedNote.indexOf('推销') >= 0 && hang1.ended.endedShown === 'flex' && hang1.ended.talkShown === 'none', '挂断第 1 通：显示通话结束与「推销 · 通讯录」，主按钮禁用', JSON.stringify(hang1.ended));
  chk(hang1.ended.rows === 1 && hang1.ended.lastRow.indexOf('妈妈') >= 0 && hang1.ended.lastRow.indexOf('推销') >= 0, '通话记录新增「妈妈 · 推销」一行', hang1.ended.lastRow);
  chk(hang1.got2 && hang1.call2.name === '前同事 · 老王' && hang1.call2.act === 'answer' && hang1.call2.btnText === '接 听' && hang1.call2.callStat === '2 / 5', '两秒后自动进入第 2 通：前同事 · 老王', JSON.stringify(hang1.call2));
  await p.shot('092-call2');

  // 第 2–5 通：接听 → 继续… → 挂断；第 5 通「你」之后出结局
  const run = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var mb = document.getElementById('mainBtn'), phone = document.getElementById('phone');
    async function waitFor(fn, max) { for (var k = 0; k < (max || 800); k++) { if (fn()) return true; await wait(3); } return false; }
    var out = { calls: [] };
    for (var c = 2; c <= 5; c++) {
      var rec = {};
      rec.ring = {
        call: phone.dataset.call, phase: phone.dataset.phase,
        name: document.getElementById('cname').textContent,
        sub: document.getElementById('csub').textContent,
        avatar: document.getElementById('avatar').textContent,
        btnText: mb.textContent, act: mb.dataset.act,
        callStat: document.getElementById('callStat').textContent,
        msg: document.getElementById('msg').textContent,
        rows: document.querySelectorAll('#callLog .crow').length
      };
      mb.click(); // 接听
      rec.answered = document.getElementById('answered').textContent;
      var lines = [document.getElementById('tline').textContent];
      var guard = 0;
      while (mb.dataset.act === 'next' && guard < 12) {
        mb.click();
        lines.push(document.getElementById('tline').textContent);
        guard++;
      }
      rec.lines = lines;
      rec.beforeHang = { phase: phone.dataset.phase, act: mb.dataset.act, btnText: mb.textContent, dots: document.getElementById('lineDots').textContent, who: document.getElementById('talkWho').textContent };
      mb.click(); // 挂断
      rec.hungState = {
        phase: phone.dataset.phase, btnDisabled: mb.disabled,
        hung: document.getElementById('hung').textContent,
        endedNote: document.getElementById('endedNote').textContent,
        rows: document.querySelectorAll('#callLog .crow').length,
        lastRow: (function () { var rs = document.querySelectorAll('#callLog .crow'); var r = rs[rs.length - 1]; return r ? r.textContent : ''; })(),
        logLastClass: (function () { var rs = document.querySelectorAll('#callLog .crow'); var r = rs[rs.length - 1]; return r ? r.className : ''; })()
      };
      if (c < 5) {
        rec.next = await waitFor(function () { return phone.dataset.call === String(c + 1) && phone.dataset.phase === 'ring' && !mb.disabled; });
      } else {
        rec.next = await waitFor(function () { return document.getElementById('overlay').classList.contains('on'); });
        rec.over = document.getElementById('overlay').classList.contains('on');
        rec.title = document.querySelector('#overlay h2').textContent;
        rec.stored = localStorage.getItem('gameArchiveFrag');
        rec.phaseAfter = phone.dataset.phase;
        rec.msgAfter = document.getElementById('msg').textContent;
      }
      out.calls.push(rec);
    }
    window.setTimeout = st;
    return out;
  })()`);

  const expNames = ['前同事 · 老王', '邻居 · 302', '客服 10086', '你'];
  const expAvatars = ['王', '邻', '客', '你'];
  const expCounts = [3, 4, 4, 3];
  const expKinds = ['AI 语音', '空号', '循环录音', '本机号码'];
  run.calls.forEach((r, i) => {
    const n = i + 2;
    chk(r.ring.phase === 'ring' && r.ring.call === String(n) && r.ring.name === expNames[i] && r.ring.avatar === expAvatars[i], '第 ' + n + ' 通来电：' + expNames[i] + '（来电显示正确）', JSON.stringify(r.ring));
    chk(r.ring.btnText === '接 听' && r.ring.act === 'answer' && r.ring.callStat === n + ' / 5' && r.answered === String(n), '第 ' + n + ' 通：主按钮回到「接听」，统计 ' + n + ' / 5', r.ring.callStat + ' / answered ' + r.answered);
    chk(r.lines.length === expCounts[i] && r.beforeHang.act === 'hang' && r.beforeHang.btnText === '挂 断' && r.beforeHang.dots.split(' ').length === expCounts[i], '第 ' + n + ' 通共 ' + expCounts[i] + ' 句：逐句点「继续」，最后变「挂断」', JSON.stringify(r.beforeHang) + ' lines=' + r.lines.length);
    chk(r.hungState.phase === 'ended' && r.hungState.btnDisabled && r.hungState.hung === String(n) && r.hungState.endedNote.indexOf(expKinds[i]) >= 0, '第 ' + n + ' 通挂断：结束标注「' + expKinds[i] + '」、已挂断 ' + n, JSON.stringify(r.hungState));
    chk(r.hungState.rows === n && r.hungState.lastRow.indexOf(expNames[i]) >= 0 && r.hungState.lastRow.indexOf(expKinds[i]) >= 0 && r.hungState.logLastClass.indexOf('last') >= 0, '第 ' + n + ' 通写入通话记录（' + expNames[i] + ' · ' + expKinds[i] + '）', r.hungState.lastRow);
    if (n < 5) chk(r.next, '第 ' + (n + 1) + ' 通自动打了进来', String(r.next));
  });
  const co = run.calls[0], nb = run.calls[1], cs = run.calls[2], me = run.calls[3];
  chk(co.lines[0].indexOf('AI 语音助手') >= 0 && co.lines[1].indexOf('老王已授权') >= 0 && co.lines[1].indexOf('饭局') >= 0 && co.lines[2].indexOf('有空吗') >= 0, '第 3 通内容：前同事的 AI 语音代接饭局', co.lines.join(' / '));
  chk(nb.lines[0].indexOf('空号') >= 0 && nb.lines[3].indexOf('也显示空号') >= 0, '第 4 通内容：邻居号码提示空号', nb.lines.join(' / '));
  chk(cs.lines.length === 4 && cs.lines[2] === '人工服务请挂断后重新拨打。' && cs.lines[3] === '业务办理请按 1。', '第 5 通之前的那通客服是循环录音（最后一句又回到「按 1」）', cs.lines.join(' / '));
  chk(me.ring.name === '你' && me.ring.avatar === '你' && me.ring.sub.indexOf('本机号码') >= 0 && me.ring.msg.indexOf('你') >= 0, '第 5 通来电显示：「你」，号码是本机号码', JSON.stringify(me.ring));
  chk(me.lines[0] === '喂？' && me.lines[1].indexOf('你终于接了') >= 0 && me.lines[2].indexOf('你问：你什么时候回来？') >= 0, '第 5 通对话：喂？→ 你终于接了 → 你问：你什么时候回来？', me.lines.join(' / '));
  chk(me.over && me.title.indexOf('你什么时候回来') >= 0 && me.phaseAfter === 'done', '第 5 通挂断后出现结局「你问：你什么时候回来？」', JSON.stringify({ over: me.over, title: me.title, phase: me.phaseAfter }));
  chk(String(me.stored).indexOf('FRAG-92') >= 0, '结局写入 FRAG-92', String(me.stored));
  chk(me.hungState.rows === 5 && me.hungState.hung === '5' && me.hungState.lastRow.indexOf('本机号码') >= 0, '通话记录共 5 行，最后一行为本机号码', me.hungState.lastRow);
  await p.shot('092-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 092');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
