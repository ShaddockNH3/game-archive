// 手机竖屏（390×844）：大厅、地下室与 18 份档案全部无横向溢出、无控制台报错
const path = require('path');
const fs = require('fs');
const { open, BASE, ROOT, sleep, done } = require('../cdp');
const { makeChk } = require('../lib');

const chk = makeChk();
const archive = JSON.parse(fs.readFileSync(path.join(ROOT, 'archive.json'), 'utf8'));

(async () => {
  const pages = [['大厅', 'index.html'], ['地下室', 'basement/index.html']].concat(
    archive.games.filter((g) => g.status === 'done').map((g) => [g.no + ' ' + g.title, g.path])
  );
  for (const [label, rel] of pages) {
    const p = await open(BASE + rel, 390, 844);
    await sleep(550);
    const info = await p.evaluate(`({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, bw: document.body.scrollWidth})`);
    chk(info.sw <= info.cw + 1 && info.bw <= info.cw + 1, '手机 390 宽无横向溢出：' + label, 'scrollWidth=' + info.sw + ' clientWidth=' + info.cw + ' scrollHeight=' + info.sh);
    chk(p.errors.length === 0, '无控制台报错：' + label, p.errors.join(' | '));
    if (rel === 'index.html' || rel === 'basement/index.html') await p.shot('mobile-' + (rel === 'index.html' ? 'hall' : 'basement'));
    await p.close();
  }
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' mobile');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
