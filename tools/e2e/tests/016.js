// 016 羊了个羊 · 圣诞雪堆：跟着「偷看一眼」提示点，清空 3 堆牌
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/016-sheep-stack/index.html', 1100, 900);
  await sleep(500);
  const t0 = Date.now();
  let levelsSeen = [], won = false, info = '', clicks = 0, fails = 0;
  while (Date.now() - t0 < 90000) {
    const st = await p.evaluate(`({
      end: document.getElementById('endOv').classList.contains('on'),
      no: document.getElementById('endNo').textContent,
      title: document.getElementById('endTitle').textContent,
      lv: +document.getElementById('lvTxt').textContent,
      left: +document.getElementById('leftTxt').textContent,
      tray: document.querySelectorAll('#tray .full').length
    })`);
    if (levelsSeen[levelsSeen.length - 1] !== st.lv) levelsSeen.push(st.lv);
    if (st.end) {
      info = st.no + ' / ' + st.title;
      if (st.no.includes('异常已确认')) won = true;
      else {
        fails++;
        console.log('  槽位满了（第 ' + fails + ' 次失败），点重来');
        await p.evaluate(`document.getElementById('againBtn').click()`);
        await sleep(250);
        continue;
      }
      break;
    }
    const clicked = await p.evaluate(`(() => {
      document.getElementById('hintBtn').click();
      const h = document.querySelector('#board .tile.hint');
      if (h) { h.click(); return true; }
      return false;
    })()`);
    if (clicked) clicks++;
    await sleep(45);
  }
  const frag = await p.evaluate(`localStorage.getItem('gameArchiveFrag')`);
  await p.shot('016-end');
  console.log('  经过关卡:', levelsSeen.join('→'), '| 点击', clicks, '次 | 失败', fails, '次 | 用时', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  chk(won, '3 堆全部清空到结局', info);
  chk(String(frag).includes('FRAG-16'), '写入 FRAG-16', String(frag));
  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 016');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
