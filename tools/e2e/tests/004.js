// 004 蓝色大门 · 驯鹿军团：注入机器人按画面像素识门、按人数选门，自动打通 3 关
const fs = require('fs');
const path = require('path');
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
const botSrc = fs.readFileSync(path.join(__dirname, '../bots/004.js'), 'utf8');

(async () => {
  const p = await open(BASE + 'games/004-reindeer-gate/index.html', 1100, 900);
  await sleep(500);
  await p.evaluate(botSrc);
  await p.evaluate(`window.__gaBot004()`);
  const t0 = Date.now();
  let fin = null;
  for (let i = 0; i < 100; i++) {
    await sleep(1500);
    const st = await p.evaluate(`({stage: document.getElementById('stageTxt').textContent, cnt: document.getElementById('cnt').textContent, ov: document.getElementById('overlay').classList.contains('on')})`);
    if (i % 4 === 0 || st.ov) console.log('  t=' + ((Date.now() - t0) / 1000).toFixed(1) + 's', st.stage, 'cnt=' + st.cnt);
    if (st.ov) {
      fin = await p.evaluate(`({ov: document.getElementById('overlay').classList.contains('on'), tag: document.getElementById('ovTag').textContent, title: document.getElementById('ovTitle').textContent, text: document.getElementById('ovText').textContent, frag: document.getElementById('ovFrag').style.display, stored: localStorage.getItem('gameArchiveFrag')})`);
      break;
    }
  }
  const botLog = await p.evaluate(`window.__botLog || []`);
  console.log('  机器人记录 ' + botLog.length + ' 条，最后: ' + botLog.slice(-2).join(' | '));
  chk(!!fin, '3 关内打到结局', '用时 ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
  if (fin) {
    chk(fin.tag.includes('异常已确认'), '结局标记为异常已确认', fin.tag + ' / ' + fin.title);
    chk(fin.frag !== 'none', '结局展示 FRAG 标签');
  }
  chk(String(await p.evaluate(`localStorage.getItem('gameArchiveFrag')`)).includes('FRAG-04'), '写入 FRAG-04');
  await p.shot('004-end');
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 004');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
