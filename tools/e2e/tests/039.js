// 039 请更新到最新版：「稍后再说」立刻再弹 → 点「立即更新」跑假进度条 → 7 次后弹「你已是最新版本 1.0.0」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/039-update-hell/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function(){
    const u = document.getElementById('update'), l = document.getElementById('later'), f = document.getElementById('fin');
    return {
      title: document.getElementById('mTitle').textContent,
      sub: document.getElementById('mSub').textContent,
      chg: document.getElementById('chg').textContent,
      ups: document.getElementById('ups').textContent, cur: document.getElementById('cur').textContent, laters: document.getElementById('laters').textContent,
      updDisabled: u.disabled, latDisabled: l.disabled, finHidden: f.hidden, progHidden: document.getElementById('prog').hidden,
      uH: Math.round(u.getBoundingClientRect().height), lH: Math.round(l.getBoundingClientRect().height),
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.title === '发现新版本 1.0.1' && init.sub.includes('当前版本 1.0.0') && init.sub.includes('新版本 1.0.1') && init.ups === '0' && init.cur === '1.0.0', '初始：弹窗「发现新版本 1.0.1」，当前 1.0.0', JSON.stringify({ title: init.title, sub: init.sub }));
  chk(!init.updDisabled && !init.latDisabled && init.finHidden && init.progHidden && init.uH >= 36 && init.lH >= 36, '两个按钮可点、≥36px，进度条与结局按钮隐藏', JSON.stringify(init));
  await p.shot('039-start');

  // 点「稍后再说」两次：马上再弹、语气越来越委屈/强硬
  const later = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const snap = () => ({
      laters: document.getElementById('laters').textContent,
      note: document.getElementById('note').textContent,
      warn: document.getElementById('note').classList.contains('warn'),
      title: document.getElementById('mTitle').textContent,
      updDisabled: document.getElementById('update').disabled,
      latOn: document.getElementById('later').hidden === false
    });
    const a = document.getElementById('later'); a.click(); const s1 = snap();
    await wait(90); const s1b = snap();
    a.click(); await wait(60); const s2 = snap();
    return { s1, s1b, s2 };
  })()`);
  chk(later.s1.laters === '1' && later.s1.note.includes('稍后') && later.s1.title === '发现新版本 1.0.1' && later.s1.warn && !later.s1.updDisabled, '点「稍后再说」：弹窗还在，文案立刻变委屈', JSON.stringify(later.s1));
  chk(later.s2.laters === '2' && later.s2.note !== later.s1.note && later.s2.note.length > 4, '再点一次：嘲讽文案换新', later.s2.note);
  await p.shot('039-later');

  // 压缩定时器：点「立即更新」→ 假进度条 → 反复 7 次 → 最终弹窗 → 点结局按钮 → overlay
  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise((r) => st(r, ms));
    let clicks = 0, finClicked = false, maxFill = 0, sawProgress = false, sawDisabled = false;
    const titles = [], notes = [];
    const fillPct = () => parseFloat(document.getElementById('pfill').style.width) || 0;
    document.getElementById('update').click();
    clicks++;
    await wait(30);
    if (!document.getElementById('prog').hidden && fillPct() > 0) sawProgress = true;
    if (document.getElementById('update').disabled && document.getElementById('later').disabled) sawDisabled = true;
    for (let i = 0; i < 600; i++) {
      if (document.getElementById('overlay').classList.contains('on')) break;
      const t = document.getElementById('mTitle').textContent;
      if (titles[titles.length - 1] !== t) { titles.push(t); notes.push(document.getElementById('note').textContent); }
      maxFill = Math.max(maxFill, fillPct());
      const fin = document.getElementById('fin'), up = document.getElementById('update');
      if (!fin.hidden && !fin.disabled) { finClicked = true; fin.click(); await wait(30); continue; }
      if (!up.hidden && !up.disabled) { up.click(); clicks++; await wait(20); continue; }
      await wait(12);
    }
    return {
      clicks, finClicked, maxFill, sawProgress, sawDisabled, titles,
      ups: document.getElementById('ups').textContent,
      cur: document.getElementById('cur').textContent,
      laters: document.getElementById('laters').textContent,
      finalTitle: document.getElementById('mTitle').textContent,
      finalSub: document.getElementById('mSub').textContent,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(res.sawDisabled && res.sawProgress && res.maxFill >= 100, '更新中：按钮禁用、假进度条真实走到 100%', JSON.stringify({ sawDisabled: res.sawDisabled, sawProgress: res.sawProgress, maxFill: res.maxFill }));
  chk(res.clicks === 7 && res.ups === '7', '一共点了 7 次「立即更新」', JSON.stringify({ clicks: res.clicks, ups: res.ups }));
  chk(['1.0.1', '1.0.2', '1.0.3', '1.0.4', '1.0.5', '1.0.6', '1.0.7'].every((v) => res.titles.includes('发现新版本 ' + v)), '版本号从 1.0.1 一路弹到 1.0.7', JSON.stringify(res.titles));
  chk(res.finClicked && res.finalTitle === '你已是最新版本 1.0.0' && res.finalSub.includes('谁在更新谁') && res.cur === '1.0.0' && res.laters === '2', '第 7 次更新后弹出「你已是最新版本 1.0.0 / 到底是谁在更新谁」，版本回到 1.0.0', JSON.stringify({ finalTitle: res.finalTitle, finalSub: res.finalSub, cur: res.cur }));
  chk(res.over, '点结局按钮后出现结局遮罩', JSON.stringify({ over: res.over }));
  chk(res.title.includes('谁在更新谁'), '结局标题：到底是谁在更新谁。', res.title);
  chk(String(res.stored).includes('FRAG-39'), '结局写入 FRAG-39', String(res.stored));
  await p.shot('039-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 039');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
