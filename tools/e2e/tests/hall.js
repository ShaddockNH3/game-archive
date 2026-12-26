// 大厅：24 张已归档卡片、编号统计、集齐主线 18 个编号才出现的暗门（追加档案不挡门）、019 档案标记
const path = require('path');
const fs = require('fs');
const { open, BASE, ROOT, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
const archive = JSON.parse(fs.readFileSync(path.join(ROOT, 'archive.json'), 'utf8'));
const ALL = archive.games;
const MAIN = ALL.filter((g) => g.no <= '018');
const ALL_FRAGS = ALL.map((g) => g.fragment);
const MAIN_FRAGS = MAIN.map((g) => g.fragment);
const pad = (n) => String(n).padStart(2, '0');

async function reloadAt(p, url) {
  await p.send('Page.navigate', { url });
  await sleep(650);
}

(async () => {
  const HALL = BASE + 'index.html';
  const p = await open(HALL, 1100, 950);
  await sleep(400);

  // 0. 清空存储，看最干净的状态
  await p.evaluate(`localStorage.clear()`);
  await reloadAt(p, HALL);
  const fresh = await p.evaluate(`({
    cards: document.querySelectorAll('.card').length,
    done: document.querySelectorAll('.card.done').length,
    locked: document.querySelectorAll('.card.locked').length,
    doneCount: document.getElementById('doneCount').textContent,
    fragCount: document.getElementById('fragCount').textContent,
    doorHidden: document.getElementById('basementDoor').hidden,
    hint: document.getElementById('doorHint').textContent,
    selfHidden: document.getElementById('selfStat').hidden
  })`);
  chk(fresh.cards === ALL.length && fresh.done === ALL.length && fresh.locked === 0, ALL.length + ' 张卡片全部已归档', JSON.stringify({ cards: fresh.cards, done: fresh.done, locked: fresh.locked }));
  chk(fresh.doneCount === pad(ALL.length) && fresh.fragCount === '00', '统计：已归档 ' + ALL.length + ' / 异常编号 00', fresh.doneCount + ' / ' + fresh.fragCount);
  chk(fresh.doorHidden === true, '未集齐主线时地下室门不显示');
  chk(fresh.hint.includes('主线 0 / ' + MAIN.length), '提示主线进度 0 / ' + MAIN.length, fresh.hint.trim());
  chk(fresh.selfHidden === true, '未归档 019 时不显示 019 标记');
  await p.shot('hall-fresh');

  // 0.5 只集齐追加档案（020–025），主线一份没有：门仍然锁着
  const EXTRA_FRAGS = ALL_FRAGS.filter((f) => MAIN_FRAGS.indexOf(f) < 0);
  await p.evaluate(`localStorage.setItem('gameArchiveFrag', ${JSON.stringify(JSON.stringify(EXTRA_FRAGS))})`);
  await reloadAt(p, HALL);
  const sExtra = await p.evaluate(`({fragCount: document.getElementById('fragCount').textContent, doorHidden: document.getElementById('basementDoor').hidden, hint: document.getElementById('doorHint').textContent})`);
  chk(sExtra.doorHidden === true && sExtra.fragCount === pad(EXTRA_FRAGS.length), '只集齐追加档案：异常编号 ' + EXTRA_FRAGS.length + ' 个，暗门不出现', JSON.stringify(sExtra));

  // 1. 17 个主线编号：门还锁着
  await p.evaluate(`localStorage.setItem('gameArchiveFrag', ${JSON.stringify(JSON.stringify(MAIN_FRAGS.slice(0, 17)))})`);
  await reloadAt(p, HALL);
  const s17 = await p.evaluate(`({fragCount: document.getElementById('fragCount').textContent, doorHidden: document.getElementById('basementDoor').hidden, hint: document.getElementById('doorHint').textContent})`);
  chk(s17.fragCount === '17' && s17.doorHidden === true, '17 个主线编号：门仍不出现', JSON.stringify(s17));

  // 2. 集齐主线 18 个：暗门出现
  await p.evaluate(`localStorage.setItem('gameArchiveFrag', ${JSON.stringify(JSON.stringify(MAIN_FRAGS))})`);
  await reloadAt(p, HALL);
  const s18 = await p.evaluate(`({fragCount: document.getElementById('fragCount').textContent, doorHidden: document.getElementById('basementDoor').hidden, href: document.getElementById('basementDoor').getAttribute('href'), hint: document.getElementById('doorHint').textContent, text: document.getElementById('basementDoor').innerText.replace(/\\s+/g, ' ')})`);
  chk(s18.fragCount === '18' && s18.doorHidden === false, '集齐主线 18 个编号：地下室暗门出现', JSON.stringify({ fragCount: s18.fragCount, hint: s18.hint.trim() }));
  chk(s18.href === 'basement/index.html', '暗门指向 basement/index.html', s18.href);
  await p.evaluate(`document.getElementById('basementDoor').scrollIntoView({block:'center'})`);
  await sleep(250);
  await p.shot('hall-door');

  // 2.5 集齐全部（主线 + 追加）：门照样在
  await p.evaluate(`localStorage.setItem('gameArchiveFrag', ${JSON.stringify(JSON.stringify(ALL_FRAGS))})`);
  await reloadAt(p, HALL);
  const sAll = await p.evaluate(`({fragCount: document.getElementById('fragCount').textContent, doorHidden: document.getElementById('basementDoor').hidden, hint: document.getElementById('doorHint').textContent})`);
  chk(sAll.doorHidden === false && sAll.fragCount === pad(ALL.length) && sAll.hint.includes('一扇门'), '集齐全部 ' + ALL.length + ' 个编号：暗门仍在', JSON.stringify(sAll));

  // 3. 已归档 019：大厅出现 019 标记
  await p.evaluate(`localStorage.setItem('gameArchiveSelf', '1')`);
  await reloadAt(p, HALL);
  const sSelf = await p.evaluate(`({hidden: document.getElementById('selfStat').hidden, text: document.getElementById('selfStat').innerText.replace(/\\s+/g, ' ')})`);
  chk(sSelf.hidden === false && sSelf.text.includes('019'), '归档 019 后大厅显示「019 档案 · 你」', sSelf.text);
  await p.shot('hall-self');

  // 4. 点暗门能进地下室
  await p.evaluate(`document.getElementById('basementDoor').click()`);
  await sleep(700);
  const loc = await p.evaluate(`({path: location.pathname, title: document.title, h1: document.querySelector('h1') ? document.querySelector('h1').textContent : ''})`);
  chk(/basement\/index\.html$/.test(loc.path) && loc.title.includes('地下室') && loc.h1.includes('地下室'), '点暗门跳转到地下室页面', JSON.stringify(loc));

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' hall');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
