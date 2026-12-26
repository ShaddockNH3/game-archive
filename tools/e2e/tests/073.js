// 073 一笔画 · 别抬笔：从偶点出发会卡住 → 重来 → 从 D 按欧拉路径点完 6 条边 → 线自己多绕一圈 → 点那一圈 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
// 已验证：D(3)→A(0)→B(1)→C(2)→D(3)→E(4)→C(2) 依次用完 A-B,B-C,C-D,D-A,D-E,E-C 六条边
const PATH = [3, 0, 1, 2, 3, 4, 2];

(async () => {
  const p = await open(BASE + 'games/073-one-stroke/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`(function(){
    var v = document.querySelector('#verts .v[data-v="0"] .hit').getBoundingClientRect();
    return {
      verts: document.querySelectorAll('#verts .v').length,
      edges: document.querySelectorAll('#edges .edge').length,
      used: document.querySelectorAll('#edges .edge.used').length,
      done: document.getElementById('done').textContent,
      cur: document.getElementById('cur').textContent,
      loopOn: document.getElementById('loop').classList.contains('on'),
      hitOn: document.getElementById('loopHit').classList.contains('on'),
      hitSize: v.width,
      state: document.getElementById('state').textContent
    };
  })()`);
  chk(init.verts === 5 && init.edges === 6 && init.used === 0 && init.done === '0' && init.cur === '—', '初始：5 点 6 线，0 条已画，笔尖未落', JSON.stringify(init));
  chk(!init.loopOn && !init.hitOn && init.hitSize >= 36, '初始没有多余的圈，顶点命中区 ≥ 36px', JSON.stringify({ loopOn: init.loopOn, hitOn: init.hitOn, hitSize: init.hitSize }));
  await p.shot('073-start');

  // 从偶点 A 出发：先撞一次「没有线」、一次「已经画过」，然后必然走不动
  const wrongStart = await p.evaluate(`(function(){
    const V = (i) => document.querySelector('#verts .v[data-v="' + i + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const used = () => document.querySelectorAll('#edges .edge.used').length;
    const say = () => document.getElementById('say').textContent;
    V(0);
    const start = { cur: document.getElementById('cur').textContent, say: say() };
    V(2);
    const noEdge = { say: say(), used: used(), cur: document.getElementById('cur').textContent };
    V(1);
    const e1 = { used: used(), cur: document.getElementById('cur').textContent };
    V(0);
    const repeat = { say: say(), used: used(), cur: document.getElementById('cur').textContent };
    V(2); V(3); V(0);
    return {
      start: start, noEdge: noEdge, e1: e1, repeat: repeat,
      stuck: { used: used(), cur: document.getElementById('cur').textContent, state: document.getElementById('state').textContent, say: say() }
    };
  })()`);
  chk(wrongStart.start.cur === 'A' && wrongStart.start.say.includes('连着 2 条线'), '从 A 落笔，提示它连着 2 条线', wrongStart.start.say);
  chk(wrongStart.noEdge.say.includes('没有线') && wrongStart.noEdge.used === 0 && wrongStart.noEdge.cur === 'A', 'A 与 C 之间没有线，不消耗已画数', wrongStart.noEdge.say);
  chk(wrongStart.e1.used === 1 && wrongStart.e1.cur === 'B', 'A → B 画上第 1 条线', JSON.stringify(wrongStart.e1));
  chk(wrongStart.repeat.say.includes('已经画过') && wrongStart.repeat.used === 1 && wrongStart.repeat.cur === 'B', '重复走 A-B 被拒，笔尖仍停在 B', wrongStart.repeat.say);
  chk(wrongStart.stuck.used === 4 && wrongStart.stuck.state === '笔尖没路了' && wrongStart.stuck.say.includes('走不动'), '从偶点出发走 4 条后卡死，提示换个起点', JSON.stringify({ used: wrongStart.stuck.used, state: wrongStart.stuck.state }));
  await p.shot('073-stuck');

  // 重来
  const reset = await p.evaluate(`(function(){
    document.getElementById('reset').click();
    return { used: document.querySelectorAll('#edges .edge.used').length, cur: document.getElementById('cur').textContent, done: document.getElementById('done').textContent, state: document.getElementById('state').textContent };
  })()`);
  chk(reset.used === 0 && reset.cur === '—' && reset.done === '0' && reset.state === '选一个点落笔', '「重来」清空所有已画线，回到落笔前', JSON.stringify(reset));

  // 正解：从奇点 D 出发，按欧拉路径一次画完 6 条边
  const run = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const V = (i) => document.querySelector('#verts .v[data-v="' + i + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const path = ${JSON.stringify(PATH)};
    const steps = [];
    for (let k = 0; k < path.length; k++) {
      V(path[k]);
      steps.push({
        v: path[k],
        used: document.querySelectorAll('#edges .edge.used').length,
        cur: document.getElementById('cur').textContent,
        state: document.getElementById('state').textContent
      });
    }
    const justAfter = {
      say: document.getElementById('say').textContent,
      state: document.getElementById('state').textContent,
      loopOn: document.getElementById('loop').classList.contains('on'),
      hitOn: document.getElementById('loopHit').classList.contains('on'),
      noEdge: document.querySelector('#edges .edge:not(.used)') === null
    };
    await wait(160);
    const after = {
      say: document.getElementById('say').textContent,
      state: document.getElementById('state').textContent,
      loopOn: document.getElementById('loop').classList.contains('on'),
      loopOpacity: getComputedStyle(document.getElementById('loop')).opacity,
      hitOn: document.getElementById('loopHit').classList.contains('on'),
      hitPE: getComputedStyle(document.getElementById('loopHit')).pointerEvents,
      used: document.querySelectorAll('#edges .edge.used').length,
      locked: document.querySelectorAll('#verts .v.locked').length
    };
    // 画完之后再点顶点，不应再有任何变化
    V(0); V(4);
    after.usedAfterExtraClicks = document.querySelectorAll('#edges .edge.used').length;
    return { steps: steps, justAfter: justAfter, after: after };
  })()`);

  chk(run.steps[0].used === 0 && run.steps[0].cur === 'D' && run.steps[0].state === '选一个点落笔', '第 1 下点 D 只是落笔，不画线', JSON.stringify(run.steps[0]));
  chk(run.steps.slice(1).every(function (s, i) { return s.used === i + 1; }), '之后每点一个相邻顶点就画上一条新线（1→6）', JSON.stringify(run.steps.map(function (s) { return s.used; })));
  chk(run.steps[6].cur === 'C' && run.justAfter.state === '六条线连完了' && run.justAfter.noEdge, '第 6 条线画完，6 条边全部用上，终点停在 C', JSON.stringify({ cur: run.steps[6].cur, state: run.justAfter.state }));
  chk(run.justAfter.say.includes('没有停') && !run.justAfter.hitOn, '刚画完：提示「线没有停」，多余的圈还没出现', run.justAfter.say);
  chk(run.after.loopOn && run.after.hitOn && run.after.hitPE === 'stroke', '随后线自己多画一圈，那一圈可点', JSON.stringify({ loopOn: run.after.loopOn, hitOn: run.after.hitOn, hitPE: run.after.hitPE }));
  chk(run.after.say.includes('点一下多出来的那一圈') && run.after.usedAfterExtraClicks === 6 && run.after.locked === 5, '提示点那一圈；顶点全部锁住，再点顶点无效', run.after.say);
  await p.shot('073-loop');

  // 点多出来的那一圈
  await p.evaluate(`document.getElementById('loopHit').dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('线自己又画了一圈'), '点那一圈 → 结局「线自己又画了一圈。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('圈住了握着笔的你'), '结局文案收尾', '');
  chk(String(end.stored).includes('FRAG-73'), '结局写入 FRAG-73', String(end.stored));
  await p.shot('073-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 073');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
