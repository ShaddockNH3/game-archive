// 地下室：18 个柜子逐个打开 → 019 号柜出现 → 「再等等」→「把我归档」→ 刷新后状态保持
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

async function reloadAt(p, url) {
  await p.send('Page.navigate', { url });
  await sleep(650);
}

(async () => {
  const URL = BASE + 'basement/index.html';
  const p = await open(URL, 1100, 950);
  await sleep(400);
  await p.evaluate(`localStorage.removeItem('gameArchiveBasement'); localStorage.removeItem('gameArchiveSelf')`);
  await reloadAt(p, URL);

  const start = await p.evaluate(`({
    lockers: document.querySelectorAll('.locker').length,
    opened: document.querySelectorAll('.locker.opened').length,
    openCount: document.getElementById('openCount').textContent,
    archCount: document.getElementById('archCount').textContent,
    specialHidden: document.getElementById('special').hidden,
    hint: document.getElementById('hint').textContent
  })`);
  chk(start.lockers === 18 && start.opened === 0, '渲染 18 个未开启的柜子', JSON.stringify({ lockers: start.lockers, opened: start.opened }));
  chk(start.openCount === '00' && start.archCount === '18', '初始计数 00 / 目录 18', start.openCount + ' / ' + start.archCount);
  chk(start.specialHidden === true, '未开完 18 个柜子时 019 不出现');
  await p.shot('basement-start');

  // 逐个点开
  const nos = Array.from({ length: 18 }, (_, i) => String(i + 1).padStart(3, '0'));
  let allNamed = true, allOpened = true;
  for (const no of nos) {
    const info = await p.evaluate(`(() => {
      document.querySelector('.locker[data-no="${no}"]').click();
      const dr = document.getElementById('drawer');
      return { on: dr.classList.contains('on'), name: document.getElementById('drName').textContent, text: document.getElementById('drText').textContent, face: document.getElementById('drFace').textContent };
    })()`);
    if (!info.on || info.name === '柜子里的东西' || info.name.length < 2 || info.text.length < 8 || info.face === '🔒') allNamed = false;
    await sleep(40);
    const closed = await p.evaluate(`(() => { document.getElementById('drClose').click(); return !document.getElementById('drawer').classList.contains('on'); })()`);
    if (!closed) allOpened = false;
    await sleep(25);
  }
  chk(allNamed, '每个柜子打开都有一件属于它的遗留物与描述');
  chk(allOpened, '点「放回柜子」能关上抽屉');
  const afterOpen = await p.evaluate(`({
    opened: document.querySelectorAll('.locker.opened').length,
    openCount: document.getElementById('openCount').textContent,
    specialHidden: document.getElementById('special').hidden,
    hint: document.getElementById('hint').textContent,
    stored: JSON.parse(localStorage.getItem('gameArchiveBasement') || '[]').length
  })`);
  chk(afterOpen.opened === 18 && afterOpen.openCount === '18' && afterOpen.stored === 18, '18 个柜子全部打开并记录进度', JSON.stringify({ opened: afterOpen.opened, stored: afterOpen.stored }));
  chk(afterOpen.specialHidden === false, '开满 18 个后出现 019 号柜', afterOpen.hint.trim());
  await p.shot('basement-18');

  // 019：先「再等等」
  await p.evaluate(`document.getElementById('special').click()`);
  await sleep(250);
  const dos = await p.evaluate(`({on: document.getElementById('dossier').classList.contains('on'), text: document.getElementById('dossier').innerText.replace(/\\s+/g, ' ').slice(0, 160)})`);
  chk(dos.on && dos.text.includes('FRAG-19') && dos.text.includes('No.019'), '019 号档案弹出 FRAG-19 档案页', dos.text.slice(0, 80));
  await p.shot('basement-dossier');
  await p.evaluate(`document.getElementById('waitBtn').click()`);
  await sleep(200);
  const wait = await p.evaluate(`({on: document.getElementById('dossier').classList.contains('on'), hint: document.getElementById('hint').textContent, self: localStorage.getItem('gameArchiveSelf')})`);
  chk(!wait.on && wait.hint.includes('暂存') && wait.self !== '1', '「再等等」：关闭档案，暂不归档', wait.hint);

  // 再打开 → 归档
  await p.evaluate(`document.getElementById('special').click()`);
  await sleep(200);
  await p.evaluate(`document.getElementById('archiveBtn').click()`);
  await sleep(1000);
  const fin = await p.evaluate(`({
    end: document.getElementById('endOv').classList.contains('on'),
    text: document.getElementById('endOv').innerText.replace(/\\s+/g, ' '),
    self: localStorage.getItem('gameArchiveSelf'),
    archCount: document.getElementById('archCount').textContent
  })`);
  chk(fin.end && fin.text.includes('第 19 份档案') && fin.text.includes('FRAG-19'), '「把我归档」→ 第 19 份档案结局卡片', fin.text.slice(0, 90));
  chk(fin.self === '1' && fin.archCount === '19', '归档状态写入 localStorage 且目录计数变 19', 'self=' + fin.self + ' archCount=' + fin.archCount);
  await p.shot('basement-end');

  // 关掉结局卡片，刷新后保持
  await p.evaluate(`document.getElementById('endClose').click()`);
  await sleep(150);
  await reloadAt(p, URL);
  const reload = await p.evaluate(`({
    opened: document.querySelectorAll('.locker.opened').length,
    openCount: document.getElementById('openCount').textContent,
    archCount: document.getElementById('archCount').textContent,
    specialHidden: document.getElementById('special').hidden,
    specialText: document.getElementById('special').innerText.replace(/\\s+/g, ' '),
    hint: document.getElementById('hint').textContent
  })`);
  chk(reload.opened === 18 && reload.openCount === '18' && reload.archCount === '19', '刷新后：18 个柜子保持开启、目录计数 19', JSON.stringify({ opened: reload.opened, openCount: reload.openCount, archCount: reload.archCount }));
  chk(reload.specialHidden === false && reload.specialText.includes('已归档'), '刷新后 019 显示已归档', reload.specialText + ' | ' + reload.hint.trim());
  await p.evaluate(`document.getElementById('special').click()`);
  await sleep(200);
  const again = await p.evaluate(`({on: document.getElementById('dossier').classList.contains('on'), hasArchiveBtn: !!document.getElementById('archiveBtn'), state: document.getElementById('dosState').textContent, text: document.getElementById('dossier').innerText.replace(/\\s+/g, ' ')})`);
  chk(again.on && again.hasArchiveBtn === false && again.state.includes('已归档'), '已归档后 019 档案页不再提供归档按钮', again.state);

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' basement');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
