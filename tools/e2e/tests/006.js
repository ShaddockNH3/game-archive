// 006 拔插销 · 礼物坠落：按预置解法逐关拔销，5 关全通
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/006-pin-pull/index.html', 1100, 900);
  await sleep(900);
  // 每关要点的插销（世界坐标 900x600）
  const clicks = [
    [[450, 180]],
    [[220, 180], [680, 180]],
    [[359, 292], [541, 292]],
    [[339, 202], [561, 202], [450, 320]],
    [[150, 260], [319, 352], [760, 260], [591, 352], [450, 300]]
  ];
  const rect = await p.evaluate(`(() => { const r = document.getElementById('cv').getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height}; })()`);
  let passedLevels = 0;
  for (let lv = 0; lv < 5; lv++) {
    for (let w = 0; w < 30; w++) {
      const cur = await p.evaluate(`document.getElementById('lvTxt').textContent`);
      if (+cur === lv + 1) break;
      await sleep(100);
    }
    await sleep(600);
    for (const [wx, wy] of clicks[lv]) {
      const cx = rect.x + wx / 900 * rect.w;
      const cy = rect.y + wy / 600 * rect.h;
      await p.evaluate(`(() => {
        const cv = document.getElementById('cv');
        cv.dispatchEvent(new PointerEvent('pointerdown', {clientX: ${cx}, clientY: ${cy}, bubbles: true}));
      })()`);
      await sleep(1100);
    }
    let passed = false;
    for (let w = 0; w < 40; w++) {
      const s = await p.evaluate(`({lv: document.getElementById('lvTxt').textContent, end: document.getElementById('endOv').classList.contains('on'), ok: document.getElementById('okTxt').textContent, all: document.getElementById('allTxt').textContent, msg: document.getElementById('msg').textContent})`);
      if (s.end || +s.lv > lv + 1) { passed = true; console.log('  第 ' + (lv + 1) + ' 关通过'); break; }
      await sleep(150);
    }
    chk(passed, '第 ' + (lv + 1) + ' 关通过');
    if (!passed) {
      const s = await p.evaluate(`({lv: document.getElementById('lvTxt').textContent, ok: document.getElementById('okTxt').textContent, all: document.getElementById('allTxt').textContent, msg: document.getElementById('msg').textContent})`);
      console.log('  卡关状态:', JSON.stringify(s));
      await p.shot('006-fail-l' + (lv + 1));
      break;
    }
    passedLevels++;
    if (lv < 4) await sleep(300);
  }
  const frag = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  const ended = await p.evaluate(`document.getElementById('endOv').classList.contains('on')`);
  await p.shot('006-end');
  chk(passedLevels === 5, '5 关全部通过', passedLevels + ' / 5');
  chk(ended, '出现通关结局');
  chk(String(frag).includes('FRAG-06'), '写入 FRAG-06', String(frag));
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 006');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
