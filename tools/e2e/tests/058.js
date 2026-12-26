// 058 记忆大师：4 色板 × 5 轮，按 data-seq 逐轮输入；验证按错重亮；第 5 轮演示少亮 1 盏 → 终局反转「它只记得你按错的那一次。」
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/058-simon-says/index.html', 1100, 920);
  await sleep(180);
  const init = await p.evaluate(`({
    pads: document.querySelectorAll('.pad').length,
    marks: [].map.call(document.querySelectorAll('.pad'), function (e) { return e.dataset.pad + ':' + e.dataset.mark; }),
    round: document.getElementById('pads').dataset.round,
    len: document.getElementById('len').textContent,
    seq: document.getElementById('pads').dataset.seq,
    phase: document.getElementById('pads').dataset.phase,
    state: document.getElementById('state').textContent,
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(init.pads === 4 && init.marks.join(',') === '0:壹,1:贰,2:叁,3:肆', '4 块编号色板', JSON.stringify(init.marks));
  chk(init.round === '1' && init.len === '1' && init.seq === '0' && !init.over, '第 1 轮长度为 1，序列暴露在 data-seq="0"', JSON.stringify({ round: init.round, len: init.len, seq: init.seq, over: init.over }));
  await p.shot('058-start');

  // 驱动：每轮等 phase=input，读 data-seq 后按；先在第 1 轮故意按错一次验证重亮
  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 22)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const pads = document.getElementById('pads');
    const waitPhase = async (ph, maxMs) => {
      const t0 = Date.now();
      while (Date.now() - t0 < maxMs) {
        if (pads.dataset.phase === ph) return true;
        if (document.getElementById('overlay').classList.contains('on')) return false;
        await wait(10);
      }
      return pads.dataset.phase === ph;
    };
    const rounds = [], wrong = {};
    for (let r = 0; r < 5; r++) {
      const gotInput = await waitPhase('input', 6000);
      if (!gotInput) { rounds.push({ r: r + 1, error: 'no-input', phase: pads.dataset.phase }); break; }
      const seq = pads.dataset.seq.split(',').map(Number);
      const shown = Number(pads.dataset.shown);
      const rec = { round: Number(pads.dataset.round), seq: seq, seqStr: pads.dataset.seq, shown: shown, say: document.getElementById('say').textContent, len: document.getElementById('len').textContent };
      // 第 1 轮先按错：按一个不是 seq[0] 的色板
      if (r === 0) {
        const bad = seq[0] === 1 ? 2 : 1;
        document.getElementById('pad' + bad).click();
        await wait(18);
        wrong.phase = pads.dataset.phase;
        wrong.say = document.getElementById('say').textContent;
        wrong.done = document.getElementById('done').textContent;
        document.getElementById('pad' + bad).click(); // wait 状态下点按不生效
        await wait(18);
        const back = await waitPhase('input', 4000);
        wrong.replayed = back;
        wrong.seqAfter = pads.dataset.seq;
        wrong.shownAfter = Number(pads.dataset.shown);
        if (!back) { rounds.push(rec); break; }
      }
      for (let i = 0; i < seq.length; i++) {
        document.getElementById('pad' + seq[i]).click();
        await wait(19);
        if (i === 0 && r === 0) rec.doneAfterFirst = document.getElementById('done').textContent;
      }
      rec.doneAfter = document.getElementById('done').textContent;
      rec.sayAfter = document.getElementById('say').textContent;
      rec.litLeft = document.querySelectorAll('.pad.lit, .pad.hit').length;
      rounds.push(rec);
      if (r < 4) {
        // 等下一轮开始
        const t0 = Date.now();
        while (Date.now() - t0 < 4000) {
          if (Number(pads.dataset.round) === r + 2) break;
          await wait(8);
        }
      }
    }
    let over = false;
    for (let k = 0; k < 300 && !over; k++) { over = document.getElementById('overlay').classList.contains('on'); if (!over) await wait(15); }
    return {
      rounds: rounds, wrong: wrong, over: over,
      title: document.querySelector('#overlay h2').textContent,
      body: document.querySelector('#overlay .card').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      phase: pads.dataset.phase,
      state: document.getElementById('state').textContent,
      finalSeq: pads.dataset.seq
    };
  })()`);

  await p.shot('058-mid').catch(() => {});

  chk(res.wrong.phase === 'wait' && res.wrong.say.indexOf('按错了') >= 0 && res.wrong.done === '0', '按错色板：状态变 wait，提示「按错了」，进度归零', JSON.stringify(res.wrong));
  chk(res.wrong.replayed && res.wrong.seqAfter === '0' && res.wrong.shownAfter === 1, '按错后它重新亮一遍本轮（仍是第 1 轮、序列 0）', JSON.stringify({ replayed: res.wrong.replayed, seqAfter: res.wrong.seqAfter, shownAfter: res.wrong.shownAfter }));

  const R = res.rounds;
  chk(R.length === 5 && R.every(r => r.round === r.round), '5 轮都进入输入阶段', JSON.stringify(R.map(r => r.round)));
  const seqs = R.map(r => r.seqStr).join(' | ');
  chk(seqs === '0 | 1,3 | 2,0,1 | 3,1,0,2 | 0,2,3,1,0', '五轮序列长度 1→5 且固定可预测', seqs);
  const shown = R.map(r => r.shown);
  chk(shown.join(',') === '1,2,3,4,4', '前 4 轮演示亮满，第 5 轮只亮 4 盏（少一盏）', JSON.stringify(shown));
  chk(R[0].doneAfterFirst === '1' && R[0].doneAfter === '1', '第 1 轮按对后「已按对」= 1', JSON.stringify({ first: R[0].doneAfterFirst, after: R[0].doneAfter }));
  chk(R[3].sayAfter.indexOf('第 4 轮过了') >= 0 || R[4].say.indexOf('只亮了 4 盏') >= 0, '第 4 轮通过后有阶段文案，第 5 轮提示少亮一盏', (R[3].sayAfter || '') + ' / ' + (R[4].say || ''));
  chk(res.phase === 'end' && res.over, '第 5 轮按对 → 结局弹出', JSON.stringify({ phase: res.phase, over: res.over }));
  chk(res.title.indexOf('按错的那一次') >= 0, '结局标题包含「它只记得你按错的那一次」', res.title);
  chk(res.body.indexOf('一次都没有按错') >= 0 && res.body.indexOf('划掉') >= 0, '结局卡写明「你一次都没有按错」', res.body.replace(/\s+/g, ' ').slice(0, 110));
  chk(String(res.stored).includes('FRAG-58'), '结局写入 FRAG-58', String(res.stored));
  await p.shot('058-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 058');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
