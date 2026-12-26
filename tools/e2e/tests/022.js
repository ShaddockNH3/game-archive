// 022 找不同 · 只差一处：4 处真实差异分布在两张图上 → 第 5 处是题目里的「5」
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/022-spot-difference/index.html', 1100, 980);
  await sleep(300);
  await p.shot('022-start');

  const init = await p.evaluate(`({
    svgs: document.querySelectorAll('.frame svg').length,
    spots: document.querySelectorAll('[data-spot]').length,
    fifth: document.getElementById('fifth').textContent
  })`);
  chk(init.svgs === 2 && init.spots === 8 && init.fifth === '5', '两幅图、4 处 × 2 的热区、题目写着 5', JSON.stringify(init));

  // 没找齐时点「5」无效
  await p.evaluate(`(function(){ const b = document.getElementById('fifth'); b.dispatchEvent(new MouseEvent('click', {bubbles:true})); })()`);
  await sleep(120);
  const early = await p.evaluate(`({over: document.getElementById('overlay').classList.contains('on'), hint: document.getElementById('hint').textContent})`);
  chk(!early.over && early.hint.includes('画里'), '未找齐 4 处时点「5」不触发结局，只给提示', JSON.stringify(early));

  // 在 A 图点 3 处、B 图点 1 处（跨图共用进度）
  const prog = await p.evaluate(`(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const fire = (root, id) => {
      const el = document.querySelector('#' + root + ' [data-spot="' + id + '"]');
      el.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    };
    fire('frameA', 'smoke'); await sleep(40);
    fire('frameA', 'window'); await sleep(40);
    fire('frameA', 'star'); await sleep(40);
    const three = document.getElementById('foundN').textContent;
    fire('frameB', 'scarf'); await sleep(120);
    return {
      three,
      four: document.getElementById('foundN').textContent,
      marks: document.querySelectorAll('.mark').length,
      hint: document.getElementById('hint').textContent,
      pulse: document.getElementById('fifth').classList.contains('pulse'),
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(prog.three === '3' && prog.four === '4', '两幅图共享进度：找到 4 处', JSON.stringify({ three: prog.three, four: prog.four }));
  chk(prog.marks === 8, '每处差异会在两张图各画一个标记圈（4×2）', String(prog.marks));
  chk(prog.pulse && !prog.over && prog.hint.includes('第 5 处'), '找齐 4 处后题目里的「5」开始闪，结局还未触发', JSON.stringify({ pulse: prog.pulse, hint: prog.hint }));
  await p.shot('022-found4');

  // 重复点同一处不重复计数
  const dup = await p.evaluate(`(function(){ const el = document.querySelector('#frameB [data-spot="scarf"]'); el.dispatchEvent(new MouseEvent('click', {bubbles:true})); return document.getElementById('foundN').textContent; })()`);
  chk(dup === '4', '重复点已找到的位置不重复计数', dup);

  // 点题目里的「5」→ 第 5 处 → 结局
  await p.evaluate(`(function(){ document.getElementById('fifth').dispatchEvent(new MouseEvent('click', {bubbles:true})); })()`);
  await sleep(350);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    fifthTxt: document.getElementById('fifth').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('题目'), '点「5」后结局揭晓：第 5 处在题目里', JSON.stringify(end));
  chk(String(end.stored).includes('FRAG-22'), '结局写入 FRAG-22', String(end.stored));
  await p.shot('022-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 022');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
