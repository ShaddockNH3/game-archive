// 005 骷髅转刀：绕圈走位模拟，自动选升级，击杀雪怪统领
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

function circleKeyAt(ms) {
  // 走一小步、停一会，围着中心慢慢绕，让怪能追上来
  const ph = ms % 3200;
  if (ph < 460) return ['d', true];
  if (ph >= 800 && ph < 1260) return ['s', true];
  if (ph >= 1600 && ph < 2060) return ['a', true];
  if (ph >= 2400 && ph < 2860) return ['w', true];
  return [null, false];
}

(async () => {
  const p = await open(BASE + 'games/005-skull-blade/index.html', 1100, 900);
  await sleep(500);
  await p.evaluate(`document.getElementById('startBtn').click()`);
  const t0 = Date.now();
  let lastKey = null, upCount = 0, maxLv = 1, maxKills = 0, result = null;
  while (Date.now() - t0 < 130000) {
    const st = await p.evaluate(`({
      up: document.getElementById('upOv').classList.contains('on'),
      end: document.getElementById('endOv').classList.contains('on'),
      endNo: document.getElementById('endNo').textContent,
      endTitle: document.getElementById('endTitle').textContent,
      hp: document.getElementById('hpLab').textContent,
      time: document.getElementById('timeTxt').textContent,
      kills: document.getElementById('killTxt').textContent
    })`);
    if (st.up) {
      upCount++;
      const names = await p.evaluate(`[...document.querySelectorAll('#upList .up')].map(n => n.innerText.replace(/\\n/g,' '))`);
      if (upCount <= 3) console.log('  升级选择:', names.join(' | '));
      await p.evaluate(`document.querySelector('#upList .up').click()`);
      await sleep(120);
      continue;
    }
    if (st.end) { result = st; break; }
    maxKills = Math.max(maxKills, parseInt(st.kills) || 0);
    const m = /Lv\.(\d+)/.exec(st.hp);
    if (m) maxLv = Math.max(maxLv, +m[1]);
    const el = Date.now() - t0;
    const [key, down] = circleKeyAt(el);
    const want = down ? key : null;
    if (want !== lastKey) {
      if (lastKey) await p.evaluate(`window.dispatchEvent(new KeyboardEvent('keyup', {key: '${lastKey}'}))`);
      if (want) await p.evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', {key: '${want}'}))`);
      lastKey = want;
    }
    await sleep(160);
  }
  await p.evaluate(`window.dispatchEvent(new KeyboardEvent('keyup', {key: '${lastKey || 'd'}'}))`);
  const frag = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  await p.shot(result ? '005-end' : '005-timeout');
  console.log('  用时', ((Date.now() - t0) / 1000).toFixed(1) + 's', '| 升级次数', upCount, '| 最高 Lv', maxLv, '| 击杀', maxKills);
  chk(!!result, '挑战雪怪统领并出现结局', result ? result.endTitle + ' / ' + result.time : '130s 内未结束');
  chk(!!result && result.endNo.includes('异常已确认'), '结局标记为异常已确认', result ? result.endNo : '');
  chk(String(frag).includes('FRAG-05'), '写入 FRAG-05', String(frag));
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 005');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
