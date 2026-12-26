// 040 新手教程：跟着箭头点 8 步（每步换位置/文案）→ 庆祝「教程完成」→ 进阶教程第 1 步 → 结局（第 108 位）
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/040-tutorial-hell/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function(){
    const b = document.querySelector('.tut-btn');
    const r = b.getBoundingClientRect(), sr = document.getElementById('stage').getBoundingClientRect();
    return {
      btns: document.querySelectorAll('.tut-btn').length,
      label: b.textContent,
      tip: document.getElementById('tip').textContent,
      tipno: document.getElementById('tipno').textContent,
      step: document.getElementById('step').textContent,
      stageName: document.getElementById('stageName').textContent,
      w: Math.round(r.width), h: Math.round(r.height),
      inside: r.left >= sr.left - 1 && r.right <= sr.right + 1 && r.top >= sr.top - 1 && r.bottom <= sr.bottom + 1,
      arrowShown: getComputedStyle(document.getElementById('arrow')).display !== 'none',
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.btns === 1 && init.label === '点这里' && init.tip.includes('第 1 步') && init.step === '1' && init.stageName === '新手教程', '初始：只有一个「点这里」按钮，新手指引第 1 步', JSON.stringify(init));
  chk(init.inside && init.w >= 36 && init.h >= 36 && init.arrowShown && !init.over, '按钮被箭头指着、完整在舞台内且 ≥36px', JSON.stringify({ w: init.w, h: init.h, inside: init.inside, arrowShown: init.arrowShown }));
  await p.shot('040-start');

  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise((r) => st(r, ms));
    const stage = document.getElementById('stage');
    const labels = [], tips = [], poses = [], tipnos = [], bad = [];
    let clicks = 0, partySeen = false, advancedSeen = false;
    for (let i = 0; i < 120; i++) {
      if (document.getElementById('overlay').classList.contains('on')) break;
      if (stage.classList.contains('advanced')) advancedSeen = true;
      if (stage.classList.contains('party')) partySeen = true;
      const b = document.getElementById('tut');
      const r = b.getBoundingClientRect(), sr = stage.getBoundingClientRect();
      if (r.width > 0 && !b.disabled) {
        if (!(r.left >= sr.left - 1 && r.right <= sr.right + 1 && r.top >= sr.top - 1 && r.bottom <= sr.bottom + 1)) bad.push('out@' + clicks);
        if (r.width < 36 || r.height < 36) bad.push('small@' + clicks);
        labels.push(b.textContent);
        tips.push(document.getElementById('tip').textContent);
        poses.push(b.dataset.pos);
        tipnos.push(document.getElementById('tipno').textContent);
        b.click();
        clicks++;
        if (stage.classList.contains('party')) partySeen = true;
        await wait(35);
      } else {
        await wait(20);
      }
    }
    if (stage.classList.contains('advanced')) advancedSeen = true;
    return {
      clicks, labels, tips, poses, tipnos, bad, partySeen, advancedSeen,
      step: document.getElementById('step').textContent,
      stageName: document.getElementById('stageName').textContent,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(res.clicks === 9 && res.bad.length === 0, '共 9 次点击（新手 8 步 + 进阶 1 步），按钮始终在舞台内且 ≥36px', JSON.stringify({ clicks: res.clicks, bad: res.bad }));
  chk(res.labels.slice(0, 8).join('|') === '点这里|这里|再点这里|继续|点我|就是这里|就差一步|最后一步', '新手 8 步按钮文案逐步推进', JSON.stringify(res.labels.slice(0, 8)));
  chk(new Set(res.tips.slice(0, 8)).size === 8 && res.tips[0].includes('第 1 步') && res.tips[7].includes('第 8 步'), '每步提示文案不同（第 1 步 … 第 8 步）', JSON.stringify(res.tips.slice(0, 8)));
  chk(new Set(res.poses).size === 9, '每步按钮都换位置（9 个不同落点）', String(new Set(res.poses).size));
  chk(res.tipnos[0].includes('1 / 8') && res.partySeen && res.advancedSeen && res.tipnos[8].includes('1 / 99') && res.tips[8].includes('进阶教程'), '8 步后庆祝「教程完成」，随即弹出「进阶教程：第 1 步，点这里」', JSON.stringify({ party: res.partySeen, adv: res.advancedSeen, advTip: res.tips[8], advNo: res.tipnos[8] }));
  chk(res.labels[8] === '点这里' && res.stageName === '进阶教程', '进阶第 1 步按钮仍是「点这里」，阶段变为进阶教程', JSON.stringify({ l8: res.labels[8], stageName: res.stageName }));
  chk(res.over, '点下进阶第 1 步后出现结局', JSON.stringify({ over: res.over }));
  chk(res.title.includes('108'), '结局标题：你已经是第 108 位完成教程的人', res.title);
  chk(String(res.stored).includes('FRAG-40'), '结局写入 FRAG-40', String(res.stored));
  await p.shot('040-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 040');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
