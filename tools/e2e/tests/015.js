// 015 道士御剑 · 一刀 999：自动选升级，斩掉妖王 / 年兽
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/015-sword-taoist/index.html', 1100, 900);
  await sleep(500);
  await p.evaluate(`document.getElementById('startBtn').click()`);
  const t0 = Date.now();
  let ups = 0, result = null;
  while (Date.now() - t0 < 120000) {
    const s = await p.evaluate(`({
      up: document.getElementById('upOv').classList.contains('on'),
      end: document.getElementById('endOv').classList.contains('on'),
      no: document.getElementById('endNo').textContent,
      title: document.getElementById('endTitle').textContent,
      kills: document.getElementById('killTxt').textContent,
      dmg: document.getElementById('dmgTxt').textContent
    })`);
    if (s.up) {
      ups++;
      const pick = await p.evaluate(`(() => {
        const list = [...document.querySelectorAll('#upList .up')];
        const m = /×(\\d+)/.exec(document.getElementById('hearts').textContent);
        const hp = m ? +m[1] : 6;
        const pref = (t) => {
          if (t.includes('开光')) return 100;
          if (t.includes('多一口飞剑')) return 95;
          if (t.includes('疾飞')) return 90;
          if (t.includes('剑意')) return 85;
          if (t.includes('天眼')) return 62;
          if (t.includes('剑气穿透')) return 48;
          if (t.includes('回气')) return hp <= 2 ? 130 : 25;
          return 0;
        };
        let best = 0, bestS = -1;
        list.forEach((el, i) => { const sc = pref(el.innerText.replace(/\\s+/g, ' ')); if (sc > bestS) { bestS = sc; best = i; } });
        const name = list[best].innerText.replace(/\\s+/g, ' ').trim();
        list[best].click();
        return name;
      })()`);
      if (ups <= 5) console.log('  升级选择:', pick);
      await sleep(120);
      continue;
    }
    if (s.end) { result = s; break; }
    await sleep(160);
  }
  const frag = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  await p.shot('015-end');
  console.log('  result:', result ? JSON.stringify(result) : 'TIMEOUT', '| 升级', ups, '次 | 用时', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  chk(!!result && result.no.includes('异常已确认'), '斩掉 Boss 出现结局', result ? result.title : 'TIMEOUT');
  chk(String(frag).includes('FRAG-15'), '写入 FRAG-15', String(frag));
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 015');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
