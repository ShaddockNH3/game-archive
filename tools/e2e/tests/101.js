// 101 养电子宠物：喂/陪玩改变饱食、亲密与表情 → 第 6 次后它问「你会走吗？」→ 留下/关掉窗口 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/101-pet-care/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function () {
    var feed = document.getElementById('feed'), play = document.getElementById('play');
    var fr = feed.getBoundingClientRect(), pr = play.getBoundingClientRect();
    return {
      fullness: document.getElementById('fullness').textContent,
      bond: document.getElementById('bond').textContent,
      mood: document.getElementById('pet').dataset.mood,
      bubble: document.getElementById('bubble').textContent,
      actsHidden: document.getElementById('acts').hidden,
      choiceHidden: document.getElementById('choice').hidden,
      feedSize: Math.round(fr.width) + 'x' + Math.round(fr.height),
      playSize: Math.round(pr.width) + 'x' + Math.round(pr.height),
      feedOk: fr.width >= 36 && fr.height >= 36,
      playOk: pr.width >= 36 && pr.height >= 36,
      peekOn: document.getElementById('peek').classList.contains('on'),
      over: document.getElementById('overlay').classList.contains('on'),
      fullW: document.getElementById('fullBar').style.width,
      bondW: document.getElementById('bondBar').style.width
    };
  })()`);
  chk(init.fullness === '60' && init.bond === '20', '初始：饱食 60、亲密 20', JSON.stringify({ fullness: init.fullness, bond: init.bond }));
  chk(init.fullW === '60%' && init.bondW === '20%', '两条数值条与初始数值一致', init.fullW + ' / ' + init.bondW);
  chk(init.mood === 'neutral' && init.actsHidden === false && init.choiceHidden === true, '初始表情 neutral，只有喂/陪玩两个按钮', JSON.stringify({ mood: init.mood, actsHidden: init.actsHidden, choiceHidden: init.choiceHidden }));
  chk(init.feedOk && init.playOk && init.peekOn === false && init.over === false, '喂/陪玩按钮 ≥ 36px，尚未结局、无右下角偷看', JSON.stringify({ feed: init.feedSize, play: init.playSize }));
  await p.shot('101-start');

  const res = await p.evaluate(`(function () {
    function snap() {
      return {
        fullness: document.getElementById('fullness').textContent,
        bond: document.getElementById('bond').textContent,
        mood: document.getElementById('pet').dataset.mood,
        bubble: document.getElementById('bubble').textContent,
        status: document.getElementById('status').textContent,
        say: document.getElementById('say').textContent,
        actsHidden: document.getElementById('acts').hidden,
        choiceHidden: document.getElementById('choice').hidden,
        fx: document.querySelectorAll('#fx i').length,
        fullW: document.getElementById('fullBar').style.width,
        bondW: document.getElementById('bondBar').style.width
      };
    }
    var log = { init: snap() };
    var feed = document.getElementById('feed'), play = document.getElementById('play');

    feed.click(); log.feed1 = snap();
    play.click(); log.play1 = snap();
    play.click(); log.play2 = snap();
    play.click(); log.play3 = snap();
    play.click(); log.play4 = snap();
    feed.click(); log.feed2 = snap();
    log.overAfterAsk = document.getElementById('overlay').classList.contains('on');
    return log;
  })()`);

  chk(res.feed1.fullness === '76' && res.feed1.bond === '26' && res.feed1.mood === 'happy', '喂：饱食 +16、亲密 +6，表情变开心（happy）', JSON.stringify({ f: res.feed1.fullness, b: res.feed1.bond, mood: res.feed1.mood }));
  chk(res.feed1.fx >= 1 && res.feed1.bubble !== res.init.bubble && res.feed1.fullW === '76%', '喂之后飘出特效、气泡文案变化、数值条同步', JSON.stringify({ fx: res.feed1.fx, bubble: res.feed1.bubble, fullW: res.feed1.fullW }));
  chk(res.play1.fullness === '64' && res.play1.bond === '40' && res.play1.mood === 'play', '陪玩：饱食 -12、亲密 +14，表情变玩耍（play）', JSON.stringify({ f: res.play1.fullness, b: res.play1.bond, mood: res.play1.mood }));
  chk(res.play2.fullness === '52' && res.play2.bond === '54' && res.play2.mood === 'play', '连续陪玩：饱食继续下降、亲密继续上升', JSON.stringify({ f: res.play2.fullness, b: res.play2.bond }));
  chk(res.play3.fullness === '40' && res.play3.bond === '68' && res.play3.mood === 'play', '第 3 次陪玩：饱食 40，还不算饿', JSON.stringify({ f: res.play3.fullness, b: res.play3.bond, mood: res.play3.mood }));
  chk(res.play4.fullness === '28' && res.play4.mood === 'hungry' && res.play4.status === '它有点饿了', '第 4 次陪玩后饱食 28 < 35：表情变饿（hungry）', JSON.stringify({ f: res.play4.fullness, mood: res.play4.mood, status: res.play4.status }));
  chk(res.feed2.fullness === '44' && res.feed2.mood === 'asked', '第 6 次操作（喂）后它不笑了，表情变 asked', JSON.stringify({ f: res.feed2.fullness, mood: res.feed2.mood }));
  chk(res.feed2.bubble === '你会走吗？' && res.feed2.status === '它在等你回答', '它问「你会走吗？」并等你回答', JSON.stringify({ bubble: res.feed2.bubble, status: res.feed2.status }));
  chk(res.feed2.actsHidden === true && res.feed2.choiceHidden === false, '喂/陪玩收起，出现「留下 / 关掉窗口」两个按钮', JSON.stringify({ actsHidden: res.feed2.actsHidden, choiceHidden: res.feed2.choiceHidden }));
  chk(res.overAfterAsk === false, '它发问时还没有结局', String(res.overAfterAsk));
  await p.shot('101-ask');

  // 两个按钮都在且可点，点「关掉窗口」→ 结局
  const btns = await p.evaluate(`(function () {
    var s = document.getElementById('stay'), c = document.getElementById('closeWin');
    var sr = s.getBoundingClientRect(), cr = c.getBoundingClientRect();
    return {
      stay: s.textContent, close: c.textContent,
      stayOk: sr.width >= 36 && sr.height >= 36 && !s.disabled,
      closeOk: cr.width >= 36 && cr.height >= 36 && !c.disabled
    };
  })()`);
  chk(btns.stay === '留下' && btns.close === '关掉窗口' && btns.stayOk && btns.closeOk, '「留下」「关掉窗口」两个按钮可见可点（≥ 36px）', JSON.stringify(btns));

  await p.evaluate(`document.getElementById('closeWin').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    line: document.getElementById('ovLine').textContent,
    peekOn: document.getElementById('peek').classList.contains('on'),
    peekVisible: getComputedStyle(document.getElementById('peek')).display !== 'none',
    peekPE: getComputedStyle(document.getElementById('peek')).pointerEvents,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over === true, '点「关掉窗口」→ 出现结局 overlay', String(end.over));
  chk(end.title.indexOf('关掉窗口的时候') >= 0 && end.title.indexOf('右下角看着你') >= 0, '结局标题「关掉窗口的时候，它还在屏幕右下角看着你。」', end.title);
  chk(end.line.indexOf('关掉窗口') >= 0, '结局正文记录了你的选择', end.line);
  chk(end.peekVisible === true && end.peekPE === 'none', '结局时右下角真的多了一只偷看的宠物（不挡按钮）', JSON.stringify({ visible: end.peekVisible, pe: end.peekPE }));
  chk(String(end.stored).includes('FRAG-101'), '结局写入 FRAG-101', String(end.stored));
  await p.shot('101-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 101');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
