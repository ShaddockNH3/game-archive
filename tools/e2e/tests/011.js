// 011 反人类验证码：8 轮图选全答对，通过结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
const answers = [[0, 1, 2, 7], [0, 1, 2, 4, 5, 6, 8], [1, 3, 5, 7], [0, 2, 4, 7], [0, 1, 2, 3, 6], [2], [0, 2, 3, 5, 6, 8], [0, 1]];

(async () => {
  const p = await open(BASE + 'games/011-anti-captcha/index.html', 1000, 900);
  await sleep(300);
  await p.shot('011-start');
  for (let r = 0; r < answers.length; r++) {
    const okRound = await p.evaluate(`(() => {
      const cells = document.querySelectorAll('#grid .cell');
      ${JSON.stringify(answers[r])}.forEach(i => cells[i].click());
      document.getElementById('verify').click();
      return document.getElementById('msg').textContent;
    })()`);
    await sleep(700);
    const st = await p.evaluate(`({no: document.getElementById('qNo') ? document.getElementById('qNo').textContent : '', msg: document.getElementById('msg').textContent, end: document.getElementById('overlay').classList.contains('on')})`);
    console.log('  第 ' + (r + 1) + ' 轮:', okRound || st.msg || st.no);
    if (r === 3) await p.shot('011-mid');
    if (r < answers.length - 1 && st.end) { chk(false, '第 ' + (r + 1) + ' 轮不应提前通关'); break; }
  }
  chk(await p.evaluate(`document.getElementById('overlay').classList.contains('on')`), '8 轮全答对后通关');
  const stored = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  chk(String(stored).includes('FRAG-11'), '写入 FRAG-11', String(stored));
  await p.shot('011-end');
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 011');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
