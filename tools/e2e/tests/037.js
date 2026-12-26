// 037 我已阅读并同意：未滚到底按钮禁用 → 滚到底启用 → 点同意后刷新出第 3.7 条 → 再点「同意」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/037-agree-eula/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function(){
    const d = document.getElementById('doc'), a = document.getElementById('agree');
    return {
      scrollable: d.scrollHeight > d.clientHeight + 100,
      pct: document.getElementById('pct').textContent,
      disabled: a.disabled, label: a.textContent,
      state: document.getElementById('state').textContent,
      clauses: document.querySelectorAll('#doc .clause').length,
      has37: !!document.getElementById('c37'),
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.scrollable && init.clauses >= 20 && !init.has37, '长协议可滚动、条款齐全且初始没有第 3.7 条', JSON.stringify({ scrollable: init.scrollable, clauses: init.clauses }));
  chk(init.disabled && init.label.includes('滚动到底部') && init.pct === '0' && init.state === '未读完' && !init.over, '未滚动时「同意」按钮禁用', JSON.stringify(init));
  await p.shot('037-start');

  // 滚到一半：仍禁用
  const half = await p.evaluate(`(async () => {
    const d = document.getElementById('doc');
    d.scrollTop = Math.round((d.scrollHeight - d.clientHeight) / 2);
    d.dispatchEvent(new Event('scroll'));
    await new Promise((r) => setTimeout(r, 80));
    return { pct: document.getElementById('pct').textContent, disabled: document.getElementById('agree').disabled };
  })()`);
  chk(Number(half.pct) > 20 && Number(half.pct) < 90 && half.disabled, '滚到一半：进度更新但按钮仍禁用', JSON.stringify(half));
  await p.shot('037-half');

  // 滚到底：启用
  const bottom = await p.evaluate(`(async () => {
    const d = document.getElementById('doc'), a = document.getElementById('agree');
    d.scrollTop = d.scrollHeight;
    d.dispatchEvent(new Event('scroll'));
    await new Promise((r) => setTimeout(r, 80));
    return {
      pct: document.getElementById('pct').textContent, disabled: a.disabled, label: a.textContent,
      state: document.getElementById('state').textContent, has37: !!document.getElementById('c37')
    };
  })()`);
  chk(bottom.pct === '100' && !bottom.disabled && bottom.label === '我已阅读并同意', '滚到底后按钮启用为「我已阅读并同意」', JSON.stringify(bottom));
  chk(!bottom.has37 && bottom.state.includes('已读完'), '此刻协议里还没有第 3.7 条', JSON.stringify({ state: bottom.state, has37: bottom.has37 }));
  await p.shot('037-bottom');

  // 点同意 → 协议刷新出 3.7
  const updated = await p.evaluate(`(async () => {
    const d = document.getElementById('doc'), a = document.getElementById('agree');
    a.click();
    await new Promise((r) => setTimeout(r, 100));
    const c37 = document.getElementById('c37');
    let visible = false;
    if (c37) {
      const r = c37.getBoundingClientRect(), dr = d.getBoundingClientRect();
      visible = r.top >= dr.top - 1 && r.bottom <= dr.bottom + 1;
    }
    return {
      has37: !!c37, cls: c37 ? c37.className : '', text: c37 ? c37.textContent : '',
      upd: !!document.getElementById('upd'),
      ver: document.getElementById('ver').textContent,
      state: document.getElementById('state').textContent,
      label: a.textContent, disabled: a.disabled, enabled: !a.disabled,
      atBottom: visible, scrollTop: Math.round(d.scrollTop),
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(updated.has37 && updated.cls.includes('new') && updated.text.includes('3.7') && updated.text.includes('编号'), '点同意后刷新出第 3.7 条「把编号让给我们」', JSON.stringify({ text: updated.text.slice(0, 60), cls: updated.cls, upd: updated.upd }));
  chk(updated.ver === 'v108.1' && updated.label === '同意' && updated.enabled && updated.atBottom && !updated.over, '按钮变成「同意」、版本 v108.1、自动滚到新条款、尚未结局', JSON.stringify(updated));
  await p.shot('037-updated');

  // 再点「同意」→ 结局
  await p.evaluate(`document.getElementById('agree').click()`);
  await sleep(280);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('3.7'), '再点一次「同意」→ 结局「第 3.7 条 · 生效」', JSON.stringify(end));
  chk(String(end.stored).includes('FRAG-37'), '结局写入 FRAG-37', String(end.stored));
  await p.shot('037-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 037');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
