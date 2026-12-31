// 手机竖屏（390×844）：大厅、地下室、原有 001–109 档案全量 + 新增档案抽样（每 25 份抽 1 份 + 首尾）
// 新增 1392 份的 390 宽全量检查在 new1–new7 批量冒烟里逐份执行
const path = require('path');
const fs = require('fs');
const { open, BASE, ROOT, sleep, done } = require('../cdp');
const { makeChk } = require('../lib');

const chk = makeChk();
const archive = JSON.parse(fs.readFileSync(path.join(ROOT, 'archive.json'), 'utf8'));
const doneGames = archive.games.filter((g) => g.status === 'done');
const legacy = doneGames.filter((g) => Number(g.no) < 110);
const fresh = doneGames.filter((g) => Number(g.no) >= 110);
const freshSample = fresh.filter((g, i) => i === 0 || i === fresh.length - 1 || i % 25 === 0);

(async () => {
  const pages = [['大厅', 'index.html'], ['地下室', 'basement/index.html']]
    .concat(legacy.map((g) => [g.no + ' ' + g.title, g.path]))
    .concat(freshSample.map((g) => [g.no + ' ' + g.title + '（抽样）', g.path]));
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
