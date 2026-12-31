// 大厅彩蛋：搜索暗号（019 / 彩蛋 / 后门）、彩蛋档案清单、Konami 码、连点标题、页脚连点
const path = require('path');
const fs = require('fs');
const { open, BASE, ROOT, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
const archive = JSON.parse(fs.readFileSync(path.join(ROOT, 'archive.json'), 'utf8'));
const ALL = archive.games;
// 与 index.html 里的 EGG_NOS 保持一致：15 个批次 × 4 份
const EGG_NOS = [
  '1507', '1521', '1542', '1568', '1574', '1588', '1609', '1635', '1641', '1655', '1676', '1702',
  '1708', '1722', '1743', '1769', '1775', '1789', '1810', '1836', '1842', '1856', '1877', '1903',
  '1909', '1923', '1944', '1970', '1976', '1990', '2011', '2037', '2043', '2057', '2078', '2104',
  '2110', '2124', '2145', '2171', '2177', '2191', '2212', '2238', '2244', '2258', '2279', '2305',
  '2311', '2325', '2346', '2372', '2378', '2392', '2413', '2439', '2445', '2459', '2478', '2501',
];

(async () => {
  const HALL = BASE + 'index.html';
  const p = await open(HALL, 1100, 950);
  await sleep(450);
  await p.evaluate(`localStorage.clear(); sessionStorage.clear();`);
  await p.send('Page.navigate', { url: HALL });
  await sleep(1000);

  async function setQ(term) {
    return p.evaluate(`(() => {
      var q = document.getElementById('q');
      q.value = ${JSON.stringify(term)};
      q.dispatchEvent(new Event('input', { bubbles: true }));
      return {
        info: document.getElementById('filterInfo').textContent,
        modalOn: document.getElementById('secretModal').classList.contains('on'),
        eggBtns: document.querySelectorAll('#eggGrid button').length,
        title: document.getElementById('secretTitle').textContent
      };
    })()`);
  }

  // 1) 搜索暗号
  const s019 = await setQ('019');
  chk(s019.info.includes('019 号不在目录里'), '搜索「019」出现暗号提示', s019.info);
  const sBack = await setQ('彩蛋');
  chk(sBack.modalOn && sBack.eggBtns === EGG_NOS.length, '搜索「彩蛋」打开彩蛋档案清单（' + EGG_NOS.length + ' 份）', JSON.stringify({ on: sBack.modalOn, btns: sBack.eggBtns }));
  chk(sBack.info.includes('彩蛋档案'), '搜索「彩蛋」时筛选行有特殊提示', sBack.info);
  await p.shot('hall-eggs-modal');

  // 2) 清单只列彩蛋编号，点一项会关面板并定位到那张卡片，筛选清空
  const listed = await p.evaluate(`Array.prototype.map.call(document.querySelectorAll('#eggGrid button b'), function (b) { return b.textContent.replace('No.', ''); })`);
  chk(listed.length === EGG_NOS.length && EGG_NOS.every((n) => listed.indexOf(n) >= 0), '清单正好是 ' + EGG_NOS.length + ' 个彩蛋档案编号', String(listed.length));
  chk(EGG_NOS.every((n) => ALL.some((g) => g.no === n)), '彩蛋编号全部真实存在于 archive.json', EGG_NOS.filter((n) => !ALL.some((g) => g.no === n)).join(',') || 'ok');
  await p.evaluate(`document.querySelector('#eggGrid button').click()`);
  await sleep(500);
  const afterEgg = await p.evaluate(`(() => {
    var card = document.querySelector('.card[data-no="${EGG_NOS[0]}"]');
    var rect = card ? card.getBoundingClientRect() : null;
    return {
      modalOn: document.getElementById('secretModal').classList.contains('on'),
      inView: !!rect && rect.top >= -2 && rect.bottom <= window.innerHeight + 2,
      recent: !!card && card.classList.contains('recent'),
      q: document.getElementById('q').value,
      info: document.getElementById('filterInfo').textContent
    };
  })()`);
  chk(!afterEgg.modalOn && afterEgg.inView && afterEgg.recent, '点彩蛋清单的一项：关面板并定位到 No.' + EGG_NOS[0], JSON.stringify(afterEgg));
  chk(afterEgg.q === '' && afterEgg.info === '', '定位后筛选已清空，筛选行恢复为空', JSON.stringify({ q: afterEgg.q, info: afterEgg.info }));
  await p.evaluate(`document.getElementById('secretClose').click()`);

  // 3) Konami 码（页面空白处，非输入框）
  await p.send('Page.navigate', { url: HALL });
  await sleep(1000);
  await p.evaluate(`(() => {
    var seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    seq.forEach(function (k) { document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
  })()`);
  await sleep(150);
  const konami = await p.evaluate(`({ on: document.getElementById('secretModal').classList.contains('on'), title: document.getElementById('secretTitle').textContent, btns: document.querySelectorAll('#eggGrid button').length })`);
  chk(konami.on && konami.title.includes('老') && konami.btns === EGG_NOS.length, 'Konami 码（↑↑↓↓←→←→BA）打开后门并列出彩蛋档案', JSON.stringify(konami));
  await p.evaluate(`document.getElementById('secretClose').click()`);

  // 4) 连点标题 5 次 → 「有人在看」
  await p.evaluate(`(() => { var h = document.querySelector('.brand h1'); for (var i = 0; i < 5; i++) h.click(); })()`);
  await sleep(150);
  const title = await p.evaluate(`({ text: document.querySelector('.brand h1').textContent, toast: document.getElementById('toast').textContent })`);
  chk(title.text === '有人在看' && title.toast.includes('眼睛'), '连点标题 5 次触发「有人在看」彩蛋', JSON.stringify(title));
  await sleep(2000);
  const titleBack = await p.evaluate(`document.querySelector('.brand h1').textContent`);
  chk(titleBack === '游戏档案', '标题随后恢复为「游戏档案」', titleBack);

  // 5) 页脚连点 3 次 → 隐藏句子
  await p.evaluate(`(() => { var f = document.getElementById('footTip'); for (var i = 0; i < 3; i++) f.click(); })()`);
  await sleep(120);
  const foot = await p.evaluate(`({ hidden: document.getElementById('footEgg').hidden, text: document.getElementById('footEgg').textContent })`);
  chk(!foot.hidden && foot.text.includes('零依赖'), '连点页脚 3 次出现隐藏句子', JSON.stringify(foot));

  // 6) 空筛选恢复后 filterInfo 仍为空（不污染普通搜索）
  const clean = await setQ('');
  chk(clean.info === '' && !clean.modalOn, '清空搜索后筛选行恢复为空，面板不会误开', JSON.stringify({ info: clean.info, modalOn: clean.modalOn }));

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' hall-eggs');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
