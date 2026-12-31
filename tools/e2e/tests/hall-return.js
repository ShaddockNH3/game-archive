// 大厅返回定位：点进某份档案再退回大厅，要回到那一格（滚动到卡片、高亮、提示），而不是回到最前面
const path = require('path');
const fs = require('fs');
const { open, BASE, ROOT, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
const archive = JSON.parse(fs.readFileSync(path.join(ROOT, 'archive.json'), 'utf8'));
const ALL = archive.games;

async function waitFor(p, fn, tries, gap) {
  for (let k = 0; k < tries; k++) {
    try { if (await fn()) return true; } catch (e) {}
    await sleep(gap);
  }
  return false;
}

(async () => {
  const HALL = BASE + 'index.html';
  const p = await open(HALL, 1100, 950);
  await sleep(450);
  await p.evaluate(`localStorage.clear(); sessionStorage.clear();`);
  await p.send('Page.navigate', { url: HALL });
  await sleep(1100);

  // 目标：不在首屏的档案（取第 1000 号之后的第一个）
  const target = ALL.find((g) => Number(g.no) >= 1000) || ALL[Math.floor(ALL.length / 2)];

  // 1) 真实点击卡片进入游戏 → 应记下刚才那一格
  await p.evaluate(`(() => {
    var card = document.querySelector('.card[data-no="${target.no}"]');
    if (!card) return 'no-card';
    card.scrollIntoView({ block: 'center' });
    card.click();
    return 'clicked';
  })()`);
  await waitFor(p, async () => /\/games\/\d+-/.test(await p.evaluate('location.pathname')), 60, 50);
  const onGame = await p.evaluate(`({ path: location.pathname, saved: sessionStorage.getItem('gameArchiveLastOpen'), lastNo: sessionStorage.getItem('gameArchiveLastNo') })`);
  chk(/\/games\/\d+-/.test(onGame.path), '点卡片进入游戏 No.' + target.no, onGame.path);
  chk(!!onGame.saved && onGame.lastNo === target.no, '进游戏时记下了刚才那一格（sessionStorage）', JSON.stringify({ saved: onGame.saved, lastNo: onGame.lastNo }));

  // 2) 从游戏里点「← 游戏档案」返回大厅（完整加载）
  await p.send('Page.navigate', { url: HALL });
  await sleep(1200);
  const after = await p.evaluate(`(() => {
    var card = document.querySelector('.card[data-no="${target.no}"]');
    var rect = card ? card.getBoundingClientRect() : null;
    return {
      scrollY: Math.round(window.scrollY),
      inView: !!rect && rect.top >= -2 && rect.bottom <= window.innerHeight + 2,
      recent: !!card && card.classList.contains('recent'),
      toast: document.getElementById('toast').textContent,
      toastOn: document.getElementById('toast').classList.contains('on')
    };
  })()`);
  chk(after.scrollY > 200, '返回大厅后没有回到最前面（scrollY=' + after.scrollY + '）', JSON.stringify(after));
  chk(after.inView, '返回后目标卡片在视口里（No.' + target.no + '）', JSON.stringify(after));
  chk(after.recent, '返回后目标卡片被高亮（.recent）');
  chk(after.toastOn && after.toast.includes('No.' + target.no), '返回后有「已回到 No.xxx」提示', after.toast);
  await p.shot('hall-return-target');

  // 3) 用 ?from= 参数指定也能定位（不依赖 sessionStorage）
  const other = ALL[Math.floor(ALL.length * 0.4)];
  await p.send('Page.navigate', { url: HALL + '?from=' + other.no });
  await sleep(1200);
  const byParam = await p.evaluate(`(() => {
    var card = document.querySelector('.card[data-no="${other.no}"]');
    var rect = card ? card.getBoundingClientRect() : null;
    return { scrollY: Math.round(window.scrollY), inView: !!rect && rect.top >= -2 && rect.bottom <= window.innerHeight + 2, recent: !!card && card.classList.contains('recent') };
  })()`);
  chk(byParam.inView && byParam.scrollY > 100 && byParam.recent, '?from=' + other.no + ' 也能定位到那一格', JSON.stringify(byParam));

  // 4) 普通打开（无 pending、无参数）仍从最上面开始，不高亮
  await p.send('Page.navigate', { url: HALL });
  await sleep(1000);
  const fresh = await p.evaluate(`({ scrollY: Math.round(window.scrollY), recent: document.querySelectorAll('.card.recent').length, toastOn: document.getElementById('toast').classList.contains('on') })`);
  chk(fresh.scrollY === 0 && fresh.recent === 0 && fresh.toastOn === false, '普通打开大厅仍从最上面开始，不高亮任何卡片', JSON.stringify(fresh));

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' hall-return');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
