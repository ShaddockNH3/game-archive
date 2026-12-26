// 021 拆铁板 · 拧不完的螺丝：点 3 下拧出一颗，拧完一层板子掉落，四层拆完 → 捡起铁牌 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/021-screw-plate/index.html', 1100, 920);
  await sleep(300);
  await p.shot('021-start');

  // 第一颗螺丝要转 3 下才出来
  const turn = await p.evaluate(`(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const s = document.querySelector('.layer.active .screw');
    s.click(); await sleep(30);
    const t1 = document.getElementById('removed').textContent;
    const rot1 = s.querySelector('.head').style.transform;
    s.click(); await sleep(30);
    const t2 = document.getElementById('removed').textContent;
    s.click(); await sleep(60);
    return { t1, t2, gone: s.classList.contains('gone'), rot1, removed: document.getElementById('removed').textContent };
  })()`);
  chk(turn.t1 === '0' && turn.t2 === '0' && turn.gone && turn.removed === '1', '螺丝要点 3 下才拧出来', JSON.stringify(turn));
  chk(turn.rot1.includes('rotate(120deg)'), '每点一下螺丝转 120°', turn.rot1);

  // 把四层拆空
  const res = await p.evaluate(`(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    let guard = 0;
    while (guard++ < 700) {
      const plate = document.getElementById('plate');
      if (!plate.hidden && plate.classList.contains('show')) break;
      const s = document.querySelector('.layer.active .screw:not(.gone)');
      if (s) { s.click(); await sleep(6); }
      else await sleep(50);
    }
    const plate = document.getElementById('plate');
    return {
      removed: document.getElementById('removed').textContent,
      floors: document.getElementById('floors').textContent,
      plateShown: !plate.hidden && plate.classList.contains('show'),
      layersLeft: document.querySelectorAll('.layer:not(.fall)').length
    };
  })()`);
  chk(res.removed === '19' && res.floors === '4', '四层 19 颗螺丝全部拆完', JSON.stringify(res));
  chk(res.plateShown && res.layersLeft === 0, '最底层露出铁牌，四层板全部掉落', JSON.stringify({ plateShown: res.plateShown, layersLeft: res.layersLeft }));
  await p.shot('021-plate');

  // 捡起铁牌
  await p.evaluate(`document.getElementById('plate').click()`);
  await sleep(200);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    time: document.getElementById('endTime').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('下面真的没有了'), '点铁牌后进入结局', JSON.stringify(end));
  chk(/^\d+\.\ds$/.test(end.time), '结局显示用时', end.time);
  chk(String(end.stored).includes('FRAG-21'), '结局写入 FRAG-21', String(end.stored));
  await p.shot('021-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 021');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
