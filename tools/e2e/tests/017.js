// 017 合成大雪球：
//   A. 正常随机掉落：确认同级能合并且堆过红线判负、可重置；
//   B. 临时副本把掉落池全换成最大级：两颗直接合出雪人王，验证通关与 FRAG-17。
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { open, BASE, ROOT, SHOTS, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

async function dropAt(p, rect, x, cy) {
  await p.evaluate(`(() => {
    const cv = document.getElementById('cv');
    cv.dispatchEvent(new PointerEvent('pointermove', {clientX: ${x}, clientY: ${cy}, bubbles: true}));
    cv.dispatchEvent(new PointerEvent('pointerdown', {clientX: ${x}, clientY: ${cy}, bubbles: true}));
  })()`);
}

(async () => {
  /* ---------- A. 真实掉落：合成 + 过线判负 + 重置 ---------- */
  {
    const p = await open(BASE + 'games/017-snowball-merge/index.html', 900, 1000);
    await sleep(500);
    await p.evaluate(`document.getElementById('startBtn').click()`);
    await sleep(300);
    const rect = await p.evaluate(`(() => { const r = document.getElementById('cv').getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height}; })()`);
    const cx = rect.x + rect.w * 0.5, cy = rect.y + rect.h * 0.5;
    for (let i = 0; i < 8; i++) { await dropAt(p, rect, cx, cy); await sleep(480); }
    await sleep(1500);
    const readMid = () => p.evaluate(`({ score: +document.getElementById('scoreTxt').textContent, high: document.getElementById('highTxt').textContent, balls: +document.getElementById('ballTxt').textContent.split(' ')[0], end: document.getElementById('endOv').classList.contains('on') })`);
    let mid = await readMid();
    // 掉落池随机，偶发 8 颗恰好没凑成同级相邻——继续丢几颗直到出现一次合成（最多补 6 颗）
    for (let i = 0; i < 6 && mid.high === 'Lv.1' && mid.score === 0 && !mid.end; i++) {
      await dropAt(p, rect, cx, cy);
      await sleep(560);
      mid = await readMid();
    }
    console.log('  8 颗后:', JSON.stringify(mid));
    chk(mid.high !== 'Lv.1' || mid.score > 0, '同级雪球会合成（等级或得分上升）', 'high=' + mid.high + ' score=' + mid.score);
    await p.shot('017-mid');

    const t0 = Date.now();
    let endInfo = null;
    while (Date.now() - t0 < 40000) {
      const s = await p.evaluate(`({end: document.getElementById('endOv').classList.contains('on'), no: document.getElementById('endNo').textContent, title: document.getElementById('endTitle').textContent, frag: document.getElementById('endFrag').style.display, score: document.getElementById('scoreTxt').textContent, high: document.getElementById('highTxt').textContent})`);
      if (s.end) { endInfo = s; break; }
      await dropAt(p, rect, cx, cy);
      await sleep(180);
    }
    chk(!!endInfo, '一直往中间丢会堆出结局', endInfo ? endInfo.no + ' / ' + endInfo.title : 'TIMEOUT');
    await p.shot('017-end');
    if (endInfo) {
      const losing = endInfo.no.includes('堆过线了');
      if (losing) chk(endInfo.frag === 'none', '堆过线结局不发放 FRAG-17');
      else chk(endInfo.no.includes('异常已确认'), '若直接合到顶则按通关结局处理', endInfo.no);
      await p.evaluate(`document.getElementById('againBtn').click()`);
      await sleep(450);
      const rs = await p.evaluate(`({overlay: document.getElementById('endOv').classList.contains('on'), balls: document.getElementById('ballTxt').textContent, score: document.getElementById('scoreTxt').textContent})`);
      chk(!rs.overlay && rs.balls === '0 个雪球' && rs.score === '0', '「再堆一次」会重置', JSON.stringify(rs));
    }
    chkErrors(chk, p);
    await p.close();
  }

  /* ---------- B. 通关路径：临时副本掉落池全是最大级 ---------- */
  {
    fs.mkdirSync(SHOTS, { recursive: true });
    const src = fs.readFileSync(path.join(ROOT, 'games/017-snowball-merge/index.html'), 'utf8');
    const from = 'var DROP_POOL = [0, 0, 0, 0, 1, 1, 1, 2, 2];';
    if (!src.includes(from)) {
      chk(false, '找不到 017 的 DROP_POOL 定义（游戏被改动后需同步更新测试）');
    } else {
      const tmp = path.join(SHOTS, '017-win.html');
      fs.writeFileSync(tmp, src.replace(from, 'var DROP_POOL = [9, 9, 9, 9];'));
      const p = await open(pathToFileURL(tmp).href, 900, 1000);
      try {
        await sleep(500);
        await p.evaluate(`document.getElementById('startBtn').click()`);
        await sleep(250);
        const rect = await p.evaluate(`(() => { const r = document.getElementById('cv').getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height}; })()`);
        const x = rect.x + rect.w * 0.5, cy = rect.y + rect.h * 0.5;
        for (let i = 0; i < 2; i++) { await dropAt(p, rect, x, cy); await sleep(1200); }
        await sleep(1300);
        const s = await p.evaluate(`({end: document.getElementById('endOv').classList.contains('on'), no: document.getElementById('endNo').textContent, title: document.getElementById('endTitle').textContent, frag: document.getElementById('endFrag').style.display, stored: localStorage.getItem('gameArchiveFrag')})`);
        console.log('  通关副本:', JSON.stringify(s));
        chk(s.end && s.no.includes('异常已确认'), '两颗最大雪球合出雪人王', s.no + ' / ' + s.title);
        chk(s.frag !== 'none' && String(s.stored).includes('FRAG-17'), '通关发放 FRAG-17', String(s.stored));
        await p.shot('017-win');
        chkErrors(chk, p);
      } finally {
        await p.close();
        try { fs.unlinkSync(tmp); } catch (e) {}
      }
    }
  }

  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 017');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
