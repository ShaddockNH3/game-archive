// 020 拼一刀 · 砍价永动机：19 刀砍到「还差 ¥0.00000001」→ 第 20 次点击进入结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/020-price-slash/index.html', 1100, 920);
  await sleep(300);
  await p.shot('020-start');

  // 邀请好友：动态列表会增加一条
  const feedBefore = await p.evaluate(`document.querySelectorAll('#feed .row').length`);
  await p.evaluate(`document.getElementById('invite').click()`);
  await sleep(80);
  const feedAfter = await p.evaluate(`document.querySelectorAll('#feed .row').length`);
  chk(feedAfter === feedBefore + 1, '邀请好友会新增一条助力动态', feedBefore + ' → ' + feedAfter);

  // 砍到中途：第 6 刀后应只剩 ¥0.01，并弹出「砍价成功」假结算
  const mid = await p.evaluate(`(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 6; i++) {
      const pop = document.getElementById('popup');
      if (pop.classList.contains('on')) { document.getElementById('popupOk').click(); await sleep(40); }
      document.getElementById('chop').click();
      await sleep(230);
      if (i === 5) {
        return {
          opened: pop.classList.contains('on'),
          title: document.getElementById('popTitle').textContent,
          left: document.getElementById('left').textContent
        };
      }
    }
    return { opened: false, left: document.getElementById('left').textContent };
  })()`);
  chk(mid.opened && mid.title.includes('砍价成功') && mid.left.includes('¥0.01'), '第 6 刀砍到 ¥298.99：弹出「砍价成功」但还差 ¥0.01', JSON.stringify(mid));
  await p.shot('020-popup');

  // 关掉弹窗，一直砍到结局
  const res = await p.evaluate(`(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    let clicks = 0, pops = 0;
    for (let i = 0; i < 400; i++) {
      if (document.getElementById('overlay').classList.contains('on')) break;
      if (document.getElementById('popup').classList.contains('on')) {
        pops++;
        document.getElementById('popupOk').click();
      } else {
        document.getElementById('chop').click();
        clicks++;
      }
      await sleep(45);
    }
    return {
      clicks, pops,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(res.over, '砍到尽头后出现结局', JSON.stringify(res));
  chk(res.title.includes('砍价成功'), '结局标题是「砍价成功。」', res.title);
  chk(String(res.stored).includes('FRAG-20'), '结局写入 FRAG-20', String(res.stored));
  chk(res.clicks + 6 === 19, '需要砍满 19 刀才进入结账', String(res.clicks + 6));
  await p.shot('020-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 020');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
