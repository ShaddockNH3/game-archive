// 038 你确定吗？：退出 → 9 层确认（否会被嘲讽退回）→ 第 9 层点「是」→ 界面清空 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/038-confirm-loop/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function(){
    const ex = document.getElementById('exit').getBoundingClientRect();
    return {
      layer: document.getElementById('layer').textContent,
      refuse: document.getElementById('refuse').textContent,
      st: document.getElementById('st').textContent,
      dialogOn: document.getElementById('dialog').classList.contains('on'),
      mainOn: document.getElementById('main').classList.contains('on'),
      exitW: Math.round(ex.width), exitH: Math.round(ex.height),
      dots: document.querySelectorAll('#dots i').length,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.layer === '0' && init.dialogOn === false && init.mainOn && init.exitW >= 36 && init.exitH >= 36 && init.dots === 9, '初始：只有「退出游戏」主按钮，9 个层级点', JSON.stringify(init));
  await p.shot('038-start');

  // 点「退出游戏」→ 第 1 层确认
  const first = await p.evaluate(`(async () => {
    document.getElementById('exit').click();
    await new Promise((r) => setTimeout(r, 90));
    const y = document.getElementById('yes').getBoundingClientRect(), n = document.getElementById('no').getBoundingClientRect();
    return {
      layer: document.getElementById('layer').textContent,
      dialogOn: document.getElementById('dialog').classList.contains('on'),
      mainOn: document.getElementById('main').classList.contains('on'),
      q: document.getElementById('dq').textContent,
      dno: document.getElementById('dno').textContent,
      cur: document.querySelectorAll('#dots i.cur').length,
      yesH: Math.round(y.height), noH: Math.round(n.height),
      st: document.getElementById('st').textContent
    };
  })()`);
  chk(first.dialogOn && !first.mainOn && first.layer === '1' && first.q === '你确定吗？' && first.dno.includes('1 / 9') && first.cur === 1, '点「退出游戏」→ 第 1 层「你确定吗？」', JSON.stringify(first));
  chk(first.yesH >= 36 && first.noH >= 36, '「是」「否」按钮可点区域 ≥36px', JSON.stringify({ yesH: first.yesH, noH: first.noH }));
  await p.shot('038-dialog1');

  // 点「否」→ 被嘲讽并退回主按钮
  const no = await p.evaluate(`(async () => {
    document.getElementById('no').click();
    await new Promise((r) => setTimeout(r, 90));
    return {
      refuse: document.getElementById('refuse').textContent,
      dialogOn: document.getElementById('dialog').classList.contains('on'),
      mainOn: document.getElementById('main').classList.contains('on'),
      say: document.getElementById('say').textContent,
      st: document.getElementById('st').textContent,
      layer: document.getElementById('layer').textContent
    };
  })()`);
  chk(!no.dialogOn && no.mainOn && no.refuse === '1' && no.say.includes('否') && no.st === '已反悔' && no.layer === '1', '点「否」被嘲讽并退回主按钮（层级不重置）', JSON.stringify(no));

  // 再点退出，压缩定时器，一路点「是」直到结局
  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise((r) => st(r, ms));
    document.getElementById('exit').click();
    await wait(40);
    const qs = [], layers = [], dotsSeen = [];
    let yesClicks = 0, goneSeen = false;
    for (let i = 0; i < 80; i++) {
      if (document.getElementById('overlay').classList.contains('on')) break;
      if (document.getElementById('gone').classList.contains('on')) goneSeen = true;
      const dlg = document.getElementById('dialog');
      const yes = document.getElementById('yes');
      if (dlg.classList.contains('on') && !yes.disabled) {
        qs.push(document.getElementById('dq').textContent);
        layers.push(document.getElementById('layer').textContent);
        dotsSeen.push(document.querySelectorAll('#dots i.done, #dots i.cur').length);
        yes.click();
        yesClicks++;
        if (document.getElementById('gone').classList.contains('on')) goneSeen = true;
      }
      await wait(40);
    }
    return {
      qs, layers, dotsSeen, yesClicks, goneSeen,
      layer: document.getElementById('layer').textContent,
      st: document.getElementById('st').textContent,
      emptied: document.getElementById('panel').classList.contains('emptied'),
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(res.yesClicks === 9 && res.layers.join(',') === '1,2,3,4,5,6,7,8,9', '从第 1 层到第 9 层，共点 9 次「是」', JSON.stringify({ yesClicks: res.yesClicks, layers: res.layers }));
  chk(new Set(res.qs).size === 9 && res.qs[0] === '你确定吗？' && res.qs.some((q) => q.includes('手滑')) && res.qs.some((q) => q.includes('让我消失')), '9 层文案逐级升级（……手滑了……让我消失）', JSON.stringify(res.qs));
  chk(res.dotsSeen.join(',') === '1,2,3,4,5,6,7,8,9', '进度点逐层点亮', res.dotsSeen.join(','));
  chk(res.goneSeen && res.emptied && res.layer === '9' && res.st === '已确认', '第 9 层「是」之后界面清空、只剩一句「它说到做到」', JSON.stringify({ goneSeen: res.goneSeen, emptied: res.emptied, st: res.st }));
  chk(res.over, '清空后出现结局', JSON.stringify({ over: res.over }));
  chk(res.title.includes('什么都没有'), '结局标题：现在，这里什么都没有了。', res.title);
  chk(String(res.stored).includes('FRAG-38'), '结局写入 FRAG-38', String(res.stored));
  await p.shot('038-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 038');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
