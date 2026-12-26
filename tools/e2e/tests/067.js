// 067 叠高楼：先故意偏出去让楼削掉一截（q-trim），再故意扔到没边（掉下去、这一层不算），接着等方块晃到正对上一层中心时按「落 !」叠到第 9 层；恢复真实计时器叠第 10 层 → 楼顶出现一个人「下面还有人吗？」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/067-stack-tower/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const m = document.getElementById('mover');
    const x1 = m ? Number(m.dataset.x) : null;
    await wait(140);
    const m2 = document.getElementById('mover');
    const x2 = m2 ? Number(m2.dataset.x) : null;
    return {
      layers: document.getElementById('layers').textContent,
      score: document.getElementById('score').textContent,
      miss: document.getElementById('miss').textContent,
      layerCount: document.querySelectorAll('#tower .layer').length,
      mover: !!m, x1, x2,
      baseCenter: Number(document.getElementById('base').dataset.center),
      stageW: document.getElementById('stage').clientWidth,
      person: !!document.getElementById('person'),
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.layers === '0/10' && init.score === '0' && init.miss === '0' && init.layerCount === 0 && init.person === false && init.over === false, '初始：0/10、0 分、无方块、无结局', JSON.stringify(init));
  chk(init.mover && typeof init.x1 === 'number' && typeof init.x2 === 'number' && init.x1 !== init.x2, '吊着的方块在左右摆动（rAF 改位置）', init.x1 + ' → ' + init.x2);
  chk(init.baseCenter === Math.round(init.stageW / 2), '底座在舞台正中（center = ' + init.baseCenter + '）', 'stageW=' + init.stageW);
  await p.shot('067-start');

  // 压缩落地计时器：削一截 / 掉下去 / 再稳叠 8 层
  const mid = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const dropBtn = document.getElementById('drop');
    const mover = () => document.getElementById('mover');
    const ls = () => document.querySelectorAll('#tower .layer');
    const C = Number(document.getElementById('base').dataset.center);
    const topInfo = () => {
      const a = ls();
      if (!a.length) return { x: Number(document.getElementById('base').dataset.center), w: Number(document.getElementById('base').dataset.w) };
      const t = a[a.length - 1];
      return { x: Number(t.dataset.center), w: Number(t.dataset.w) };
    };
    const mx = () => { const m = mover(); return m ? Number(m.dataset.x) : null; };
    const waitFor = async (cond, n) => { for (let i = 0; i < (n || 400); i++) { if (cond()) return true; await wait(7); } return false; };

    // 1) 故意偏到边上：方块被下面那层削掉一截
    let ok = await waitFor(() => { const x = mx(); return x !== null && Math.abs(x - C) >= 36 && Math.abs(x - C) <= 52; }, 900);
    if (!ok) return { error: 'no trim window' };
    const topMatch = (function () { const m = mover(); return Number(m.dataset.top) === topInfo().x; })();
    const xBeforeTrim = mx();
    dropBtn.click();
    ok = await waitFor(() => ls().length === 1 && !!mover() && ls()[0].classList.contains('q-trim'), 300);
    const l1 = ls()[0];
    const trim = {
      found: ok, q: l1.dataset.q, w: Number(l1.dataset.w), center: Number(l1.dataset.center), xBeforeTrim, C,
      layers: document.getElementById('layers').textContent,
      score: document.getElementById('score').textContent,
      msg: document.getElementById('msg').textContent
    };
    if (!ok) return { error: 'trim failed', trim };

    // 2) 故意扔到没边：整块掉下去，这一层不算
    const ti = topInfo();
    ok = await waitFor(() => { const x = mx(); return x !== null && Math.abs(x - ti.x) >= ti.w - 4; }, 1200);
    if (!ok) return { error: 'no miss window', trim, ti };
    const xBeforeMiss = mx();
    dropBtn.click();
    await wait(40);
    const sawMissEl = !!document.querySelector('#tower .miss');
    ok = await waitFor(() => !!mover() && !document.querySelector('#tower .miss'), 400);
    const miss = {
      found: ok, xBeforeMiss, topX: ti.x,
      misses: document.getElementById('miss').textContent,
      layers: document.getElementById('layers').textContent,
      layerCount: ls().length,
      score: document.getElementById('score').textContent,
      msg: document.getElementById('msg').textContent
    };

    // 3) 等方块晃到正对上一层中心（±7px）时按「落 !」，稳叠到第 9 层
    const drops = [];
    for (let k = 0; k < 8; k++) {
      const t = topInfo();
      let hit = null;
      for (let i = 0; i < 1200; i++) {
        const x = mx();
        if (x !== null && Math.abs(x - t.x) <= 7) { hit = x; break; }
        await wait(6);
      }
      if (hit === null) return { error: 'no center window at ' + k, trim, miss, drops };
      dropBtn.click();
      const want = k + 2;
      ok = await waitFor(() => ls().length === want && !!mover(), 400);
      if (!ok) return { error: 'stuck at ' + k, trim, miss, drops };
      const last = ls()[ls().length - 1];
      drops.push({ k, hit, top: t.x, q: last.dataset.q, w: Number(last.dataset.w), layers: document.getElementById('layers').textContent });
    }
    window.setTimeout = st;
    return {
      topMatch, trim, miss, drops,
      after: {
        layers: document.getElementById('layers').textContent,
        layerCount: ls().length,
        score: document.getElementById('score').textContent,
        misses: document.getElementById('miss').textContent,
        mover: !!mover(),
        person: !!document.getElementById('person'),
        over: document.getElementById('overlay').classList.contains('on')
      }
    };
  })()`);
  chk(!mid.error, '削砖 / 掉落 / 稳叠 8 层流程跑通', mid.error || 'ok');
  if (mid.error) { console.log(JSON.stringify(mid).slice(0, 1200)); chkErrors(chk, p); await p.close(); console.log('\nFAIL 067'); return done(1); }
  chk(mid.topMatch === true, '方块上报的「上一层中心」与楼顶实际一致', String(mid.topMatch));

  chk(mid.trim.found && mid.trim.q === 'trim' && mid.trim.w < 92 && mid.trim.w >= 40, '偏太多：这一层被削掉一截（q-trim，宽度 ' + mid.trim.w + ' < 92）', JSON.stringify({ x: mid.trim.xBeforeTrim, C: mid.trim.C, w: mid.trim.w }));
  chk(mid.trim.layers === '1/10' && mid.trim.score === '20' && mid.trim.msg.includes('削掉'), '削过的层仍算 1 层、+20 分，提示「削掉一截」', mid.trim.layers + ' / ' + mid.trim.score + ' / ' + mid.trim.msg);
  chk(mid.miss.found && mid.miss.misses === '1' && mid.miss.layers === '1/10' && mid.miss.layerCount === 1 && mid.miss.score === '20', '完全没搭上：整块掉下去，层数不变（1/10）、得分不变、失手 +1', JSON.stringify({ misses: mid.miss.misses, layers: mid.miss.layers, score: mid.miss.score }));
  chk(mid.miss.msg.includes('掉') && mid.miss.msg.includes('重来'), '掉落提示「这一层不算，换一块重来」', mid.miss.msg);
  await p.shot('067-mid');

  const dropQs = mid.drops.map((d) => d.q);
  chk(mid.drops.length === 8 && dropQs.every((q) => q === 'perfect' || q === 'ok'), '等方块对准上一层中心再落：8 次全部稳稳叠上（' + dropQs.join(',') + '）', JSON.stringify(mid.drops.map((d) => ({ hit: d.hit, top: d.top, q: d.q }))));
  chk(mid.after.layers === '9/10' && mid.after.layerCount === 9 && mid.after.misses === '1' && mid.after.mover === true && mid.after.person === false && mid.after.over === false, '叠到第 9 层：9/10、无新失手、第 10 块还在晃、楼顶还没有人', JSON.stringify(mid.after));

  // 第 10 层：恢复真实计时器，叠上去后楼顶出现一个人
  const tenth = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const mover = () => document.getElementById('mover');
    const ls = () => document.querySelectorAll('#tower .layer');
    const topEl = ls()[ls().length - 1];
    const tx = Number(topEl.dataset.center);
    let hit = null;
    for (let i = 0; i < 1600; i++) {
      const m = mover();
      if (m && Math.abs(Number(m.dataset.x) - tx) <= 7) { hit = Number(m.dataset.x); break; }
      await wait(6);
    }
    if (hit === null) return { error: 'no window for 10th' };
    document.getElementById('drop').click();
    return { hit, tx };
  })()`);
  chk(!tenth.error, '第 10 次落点窗口命中', JSON.stringify(tenth));

  let person = null;
  for (let i = 0; i < 80; i++) {
    person = await p.evaluate(`(function () {
      var el = document.getElementById('person');
      return {
        exists: !!el,
        say: el ? el.querySelector('.say').textContent : '',
        who: el ? el.querySelector('.who').textContent : '',
        layers: document.getElementById('layers').textContent,
        layerCount: document.querySelectorAll('#tower .layer').length,
        score: document.getElementById('score').textContent,
        msg: document.getElementById('msg').textContent,
        over: document.getElementById('overlay').classList.contains('on')
      };
    })()`);
    if (person.exists) break;
    await sleep(50);
  }
  chk(person && person.exists && person.say === '下面还有人吗？', '第 10 层封顶：楼顶出现一个人，说「下面还有人吗？」', JSON.stringify(person));
  chk(person.layers === '10/10' && person.layerCount === 10 && person.over === false, '楼叠到 10/10，结局还没弹出（人正站在楼顶）', person.layers + ' / over=' + person.over);
  chk(person.msg.includes('下面还有人吗'), '提示楼顶那个人在问「下面还有人吗？」', person.msg);
  await sleep(450);
  await p.shot('067-person');

  // 等结局自动弹出
  let over = false;
  for (let i = 0; i < 80 && !over; i++) {
    over = await p.evaluate(`document.getElementById('overlay').classList.contains('on')`);
    if (!over) await sleep(80);
  }
  chk(over === true, '楼顶那个人问完之后，结局 overlay 自动弹出', String(over));
  const end = await p.evaluate(`({
    title: document.querySelector('#overlay h2').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    ovScore: document.getElementById('ovScore').textContent,
    ovMiss: document.getElementById('ovMiss').textContent,
    score: document.getElementById('score').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.title.includes('下面还有人吗'), '结局标题「下面还有人吗？」', end.title);
  chk(end.ovScore === end.score && end.ovMiss === '1 块', '结局账单：得分与过程一致（' + end.score + '）、掉下去 1 块', end.ovScore + ' / ' + end.ovMiss);
  chk(String(end.stored).includes('FRAG-67') && end.frag.includes('FRAG-67'), '结局写入 FRAG-67', String(end.stored));
  await p.shot('067-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 067');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
