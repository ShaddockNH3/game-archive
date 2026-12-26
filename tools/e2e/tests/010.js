// 010 404 号房间：6 次刷新逐层找不同，最后一扇门自己开了
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/010-room-404/index.html', 1000, 900);
  await sleep(300);
  await p.shot('010-start');
  const steps = [[1, 'chair'], [2, 'moon2'], [3, 'mirror-door'], [4, 'clock-arrow'], [5, 'bed-dent']];
  for (const [r, id] of steps) {
    await p.evaluate(`document.getElementById('refresh').click()`);
    await sleep(360);
    const has = await p.evaluate(`!!document.querySelector('[data-id="${id}"]')`);
    chk(has, '第 ' + r + ' 次刷新多出 ' + id);
    if (!has) break;
    await p.evaluate(`document.querySelector('[data-id="${id}"]').click()`);
    await sleep(120);
    if (r === 2) await p.shot('010-mid');
  }
  // 第 6 次刷新，门开着
  await p.evaluate(`document.getElementById('refresh').click()`);
  await sleep(360);
  const hasDoor = await p.evaluate(`!!document.querySelector('[data-id="door-open"]')`);
  chk(hasDoor, '第 6 次刷新门自己开了');
  if (hasDoor) {
    await p.evaluate(`document.querySelector('[data-id="door-open"]').click()`);
    await sleep(300);
    chk(await p.evaluate(`document.getElementById('overlay').classList.contains('on')`), '推门后出现结局');
  }
  const stored = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  chk(String(stored).includes('FRAG-10'), '写入 FRAG-10', String(stored));
  await p.shot('010-end');
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 010');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
