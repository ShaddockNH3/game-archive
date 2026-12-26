// 001 骷髅打金服 · 圣诞广告模拟器：假加载 → 6 类弹窗 → 假加载 → 套娃到 ∞ 层 → 再进一层
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/001-kulu-ad/index.html', 1100, 820);
  // 等假加载结束
  let waited = 0, gone = false;
  for (let i = 0; i < 60; i++) {
    await sleep(250); waited += 250;
    gone = await p.evaluate(`(() => { const l = document.getElementById('loading'); return !l || l.classList.contains('hide'); })()`);
    if (gone) break;
  }
  chk(gone, '开场假加载结束', 'waited ' + waited + 'ms');
  chk(await p.evaluate(`document.querySelectorAll('#skellies .skel-wrap').length`) >= 3, '三只骷髅在场');
  await p.shot('001-main');

  // 彩蛋：连点骷髅 5 次
  const toast5 = await p.evaluate(`(() => { const s = document.getElementById('skellies'); for (let i = 0; i < 5; i++) s.click(); return document.getElementById('toastRoot').textContent; })()`);
  chk(/2027|跨年/.test(toast5), '骷髅连点 5 次彩蛋', toast5.slice(-60));

  // 点开始游戏
  await p.evaluate(`document.getElementById('startBtn').click()`);
  await sleep(700);

  // 逐个弹窗处理
  const seen = [];
  for (let round = 0; round < 40; round++) {
    const st = await p.evaluate(`(() => {
      const p = [...document.querySelectorAll('#popupRoot .popup:not(.out)')].pop();
      if (!p) return null;
      const q = (s) => p.querySelector(s);
      return {
        title: (q('.p-title') || {}).textContent || '',
        cap: !!q('.cap-grid'), claim: !!q('[data-a="claim"]'), cancel: !!q('[data-a="cancel"]'),
        next: !!q('[data-a="next"]:not([disabled])'), go: !!q('[data-a="go"]'), pay: !!q('[data-a="pay"]'),
        later: !!q('[data-a="later"]'), giveup: !!q('[data-a="giveup"]'), x: !!q('.p-x')
      };
    })()`);
    if (!st) { await sleep(150); continue; }
    const prev = seen[seen.length - 1];
    if (!prev || prev !== st.title) seen.push(st.title);
    if (st.cap) {
      await p.evaluate(`(() => { const p = [...document.querySelectorAll('#popupRoot .popup:not(.out)')].pop(); [1,3,6,8].forEach(i => p.querySelectorAll('.cap-tile')[i].click()); p.querySelector('[data-a="ok"]').click(); })()`);
      await sleep(1250);
    } else if (st.claim) {
      await p.evaluate(`(() => { const p = [...document.querySelectorAll('#popupRoot .popup:not(.out)')].pop(); p.querySelector('[data-a="claim"]').click(); p.querySelector('[data-a="claim"]').click(); setTimeout(() => { const g = p.querySelector('[data-a="giveup"]'); if (g && !g.hidden) g.click(); }, 60); })()`);
      await sleep(500);
    } else if (st.cancel) {
      await p.evaluate(`(() => { const p = [...document.querySelectorAll('#popupRoot .popup:not(.out)')].pop(); p.querySelector('[data-a="cancel"]').click(); p.querySelector('[data-a="cancel"]').click(); })()`);
      await sleep(1300);
    } else if (st.next) {
      await p.evaluate(`[...document.querySelectorAll('#popupRoot .popup:not(.out)')].pop().querySelector('[data-a="next"]:not([disabled])').click()`);
      await sleep(350);
    } else if (st.go) {
      await p.evaluate(`[...document.querySelectorAll('#popupRoot .popup:not(.out)')].pop().querySelector('[data-a="go"]:not([disabled])').click()`);
      await sleep(400);
      break;
    } else if (st.later) {
      await p.evaluate(`[...document.querySelectorAll('#popupRoot .popup:not(.out)')].pop().querySelector('[data-a="later"]').click()`);
      await sleep(500);
    } else if (st.x) {
      await p.evaluate(`[...document.querySelectorAll('#popupRoot .popup:not(.out)')].pop().querySelector('.p-x').click()`);
      await sleep(500);
    } else { await sleep(200); }
  }
  console.log('  经过的弹窗：' + seen.length + ' 个 -> ' + seen.map((t) => t.slice(0, 14).replace(/\s+/g, '')).join(' / '));
  chk(seen.length >= 6, '至少 6 类弹窗出现', seen.length + ' 个');

  // 假加载：等进入结局
  let ending = false;
  for (let i = 0; i < 40; i++) {
    await sleep(300);
    ending = await p.evaluate(`document.getElementById('ending').classList.contains('show') && document.getElementById('endMain').classList.contains('show')`);
    if (ending) break;
    const fl = await p.evaluate(`document.getElementById('fakeLoad').classList.contains('show')`);
    if (fl) await p.shot('001-fakeload');
  }
  chk(ending, '假加载后进入“下一层广告”结局');

  // 逐层点击“关闭这一层广告”
  const labels = [];
  for (let i = 0; i < 20; i++) {
    const lab = await p.evaluate(`document.getElementById('layerLabel').textContent`);
    if (!labels.includes(lab)) labels.push(lab);
    const fin = await p.evaluate(`document.getElementById('endFinal').classList.contains('show')`);
    if (fin) break;
    await p.evaluate(`document.getElementById('endNext').click()`);
    await sleep(120);
  }
  console.log('  套娃层：' + labels.join(' → '));
  chk(labels.includes('第 ∞ 层'), '可以点到第 ∞ 层');
  chk(await p.evaluate(`document.getElementById('endFinal').classList.contains('show')`), '∞ 层出现最终卡片');
  const stored = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  chk(String(stored).includes('FRAG-01'), '结局写入 FRAG-01', String(stored));
  await p.shot('001-end');

  // 点“再进一层”
  const before = await p.evaluate(`document.getElementById('layerLabel').textContent`);
  await p.evaluate(`document.getElementById('endAgain').click()`);
  await sleep(300);
  const after = await p.evaluate(`({lab: document.getElementById('layerLabel').textContent, copy: document.getElementById('endCopy').textContent})`);
  chk(after.lab.indexOf('∞+1') >= 0, '“再进一层”变成 ∞+1', before + ' → ' + after.lab + ' | ' + after.copy);

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 001');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
