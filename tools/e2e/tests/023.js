// 023 打地鼠 · 它们下班了：打满 12 只 → 九只地鼠举牌 → 继续打/听它说 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/023-mole-offline/index.html', 1000, 920);
  await sleep(300);
  const init = await p.evaluate(`({ moles: document.querySelectorAll('.mole').length, score: document.getElementById('score').textContent })`);
  chk(init.moles === 9 && init.score === '0', '9 个洞、9 只地鼠，初始 0 分', JSON.stringify(init));
  await p.shot('023-start');

  // 点一只冒头的地鼠
  const firstHit = await p.evaluate(`(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 80; i++) {
      const m = document.querySelector('.mole.up');
      if (m) { m.click(); return { hit: true, score: document.getElementById('score').textContent }; }
      await sleep(40);
    }
    return { hit: false };
  })()`);
  chk(firstHit.hit && firstHit.score === '1', '点中冒头的地鼠 +1', JSON.stringify(firstHit));

  // 打满 12 只，触发举牌
  const meet = await p.evaluate(`(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    let guard = 0;
    while (guard++ < 600) {
      if (document.querySelector('.mole.meet')) break;
      document.querySelectorAll('.mole.up:not(.meet)').forEach(m => m.click());
      await sleep(40);
    }
    await sleep(1000);
    return {
      score: document.getElementById('score').textContent,
      met: document.querySelectorAll('.mole.meet').length,
      signs: Array.from(document.querySelectorAll('.mole.meet .sign')).map(s => s.textContent).join(''),
      bubble: document.getElementById('bubbleText').textContent,
      actionsShown: !document.getElementById('actions').hidden
    };
  })()`);
  chk(meet.score === '12' && meet.met === 9, '打满 12 只：9 只地鼠同时举牌', JSON.stringify({ score: meet.score, met: meet.met }));
  chk(meet.signs === '咱都是打工的何必呢', '九块牌子拼成「咱都是打工的何必呢」', meet.signs);
  chk(meet.actionsShown && meet.bubble.includes('牌子'), '出现「听它说 / 继续打」选项', meet.bubble);
  await p.shot('023-meet');

  // 先选「继续打」→ 它们缩回去不再出来 → 只能改听它说
  await p.evaluate(`document.getElementById('keepHit').click()`);
  await sleep(1150);
  const gone = await p.evaluate(`({
    up: document.querySelectorAll('.mole.up').length,
    bubble: document.getElementById('bubbleText').textContent,
    keepHidden: document.getElementById('keepHit').hidden,
    listenText: document.getElementById('listen').textContent
  })`);
  chk(gone.up === 0 && gone.keepHidden && gone.listenText.includes('听它说'), '选「继续打」：地鼠集体缩回，只剩「听它说」', JSON.stringify(gone));
  await p.shot('023-gone');

  await p.evaluate(`document.getElementById('listen').click()`);
  await sleep(200);
  const talk1 = await p.evaluate(`({ on: document.getElementById('talk').classList.contains('on'), line: document.getElementById('talkLine').textContent })`);
  chk(talk1.on && talk1.line.includes('实习生'), '点「听它说」：出现地鼠代表的第一句话', JSON.stringify(talk1));

  // 推进三句对话 → 结局
  const fin = await p.evaluate(`(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 6; i++) {
      if (document.getElementById('overlay').classList.contains('on')) break;
      document.getElementById('talkNext').click();
      await sleep(160);
    }
    return {
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(fin.over && fin.title.includes('下班'), '三句话后进入结局「它们打卡下班了」', JSON.stringify(fin));
  chk(String(fin.stored).includes('FRAG-23'), '结局写入 FRAG-23', String(fin.stored));
  await p.shot('023-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 023');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
