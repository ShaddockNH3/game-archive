// 035 跳过广告：点「跳过」10 次，按钮瞬移/缩小/改字，点满后广告认输 → 结局（第 108 个）
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/035-skip-ad/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function(){
    const s = document.getElementById('skip'), a = document.getElementById('ad');
    const r = s.getBoundingClientRect(), ar = a.getBoundingClientRect();
    return {
      hits: document.getElementById('hits').textContent,
      label: s.textContent,
      pos: s.dataset.pos,
      w: Math.round(r.width), h: Math.round(r.height),
      inside: r.left >= ar.left && r.right <= ar.right && r.top >= ar.top && r.bottom <= ar.bottom,
      inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#ad .ad-title').textContent
    };
  })()`);
  chk(init.hits === '0' && init.label === '跳过' && !init.over, '初始：0 次、按钮写着「跳过」、未结局', JSON.stringify(init));
  chk(init.inside && init.inView && init.w >= 36 && init.h >= 36, '初始「跳过」按钮完整在广告框内且 ≥36px', JSON.stringify({ w: init.w, h: init.h, inside: init.inside }));
  await p.shot('035-start');

  // 逐次点 10 下：每次都验证按钮可点、在框内、尺寸合规，并记录文案/位置变化
  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise((r) => st(r, ms));
    const s = document.getElementById('skip'), a = document.getElementById('ad');
    const labels = [], poses = [], sizes = [];
    let bad = [], clicks = 0;
    for (let i = 0; i < 10; i++) {
      if (i > 0) await wait(30);
      if (s.disabled || s.style.display === 'none') { bad.push('disabled@' + i); continue; }
      const r = s.getBoundingClientRect(), ar = a.getBoundingClientRect();
      if (!(r.left >= ar.left - 0.5 && r.right <= ar.right + 0.5 && r.top >= ar.top - 0.5 && r.bottom <= ar.bottom + 0.5)) bad.push('out@' + i);
      if (!(r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight)) bad.push('view@' + i);
      if (r.width < 36 || r.height < 36) bad.push('small@' + i);
      sizes.push(Math.round(r.height));
      s.click();
      clicks++;
      if (i < 9) { labels.push(s.textContent); poses.push(s.dataset.pos); }
    }
    for (let k = 0; k < 60 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(20);
    return {
      clicks, bad, labels, poses, sizes,
      hits: document.getElementById('hits').textContent,
      adTitle: document.querySelector('#ad .ad-title').textContent,
      adGaveup: a.classList.contains('gaveup'),
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(res.clicks === 10 && res.bad.length === 0, '10 次点击全部有效，按钮始终在框内、屏内、≥36px', JSON.stringify(res.bad));
  chk(res.labels[0] === '快跑' && res.labels[1] === '跳过去' && res.labels[2] === '求你了', '按钮文案依次变成 快跑 → 跳过去 → 求你了', JSON.stringify(res.labels));
  chk(new Set(res.labels.slice(0, 9)).size >= 7, '按钮文案随点击不断变化', JSON.stringify(res.labels.slice(0, 9)));
  chk(new Set(res.poses).size >= 8 && res.sizes[9] < res.sizes[0], '按钮每次瞬移且逐渐缩小', JSON.stringify({ poses: new Set(res.poses).size, sizes: res.sizes }));
  chk(res.hits === '10' && res.adGaveup && res.adTitle.includes('行行行'), '点满 10 次后广告认输：「行行行，你跳吧」', JSON.stringify({ hits: res.hits, adTitle: res.adTitle }));
  chk(res.over, '广告认输后出现结局', JSON.stringify({ over: res.over }));
  chk(res.title.includes('108'), '结局标题：你是第 108 个跳过它的人', res.title);
  chk(String(res.stored).includes('FRAG-35'), '结局写入 FRAG-35', String(res.stored));
  await p.shot('035-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 035');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
