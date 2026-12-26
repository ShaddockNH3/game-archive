// 048 失物招领处：8 件失物全部写着「失主：你 · 丢失时间：明天」→ 逐件认领 → 货架底下滑出第 9 个纸盒（FRAG-48）→ 点开 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/048-lost-found/index.html', 1100, 920);
  await sleep(300);
  await p.shot('048-start');

  const init = await p.evaluate(`({
    items: document.querySelectorAll('#shelf .item').length,
    claimed: document.querySelectorAll('#shelf .item.claimed').length,
    cnt: document.getElementById('cntTxt').textContent,
    open: document.getElementById('detail').classList.contains('open'),
    box: !!document.getElementById('box9')
  })`);
  chk(init.items === 8 && init.claimed === 0 && init.cnt === '已认领 0 / 8' && !init.open && !init.box, '初始：货架 8 件失物、已认领 0 / 8、无第 9 个盒子', JSON.stringify(init));

  // 点开第一件，看失主/时间，再「放回去」
  const peek = await p.evaluate(`(function () {
    document.querySelector('#shelf .item[data-i="0"]').click();
    var out = {
      open: document.getElementById('detail').classList.contains('open'),
      name: document.getElementById('dName').textContent,
      meta: document.getElementById('dMeta').textContent,
      note: document.getElementById('dNote').textContent,
      claimed: document.querySelectorAll('#shelf .item.claimed').length
    };
    document.getElementById('putBtn').click();
    out.closedAfterPut = !document.getElementById('detail').classList.contains('open');
    return out;
  })()`);
  chk(peek.open && peek.name === '黑伞' && peek.note.length > 8, '点开失物：显示名称与备注', JSON.stringify({ name: peek.name, note: peek.note }));
  chk(peek.meta.indexOf('失主：你') >= 0 && peek.meta.indexOf('丢失时间：明天') >= 0, '失物详情写着「失主：你 · 丢失时间：明天」', peek.meta);
  chk(peek.claimed === 0 && peek.closedAfterPut, '「放回去」不认领、收起详情', JSON.stringify({ claimed: peek.claimed, closed: peek.closedAfterPut }));
  await p.shot('048-detail');

  // 压缩页面计时器（第 8 件后的滑出动画）
  await p.evaluate(`(function(){
    var st = window.setTimeout, si = window.setInterval;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    window.setInterval = function (f, d) { return si(f, Math.min(d || 0, 14)); };
  })()`);

  // 循环认领 8 件
  const loop = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var seen = [], okMeta = true;
    for (var i = 0; i < 8; i++) {
      var el = document.querySelector('#shelf .item:not(.claimed)');
      if (!el) break;
      el.click();
      var meta = document.getElementById('dMeta').textContent;
      if (meta.indexOf('失主：你') < 0 || meta.indexOf('明天') < 0) okMeta = false;
      var nm = document.getElementById('dName').textContent;
      document.getElementById('claimBtn').click();
      await wait(8);
      seen.push({ name: nm, cnt: document.getElementById('cntTxt').textContent, stamp: !!el.querySelector('.stamp') });
      if (i === 3) window.__midShot = { cnt: document.getElementById('cntTxt').textContent, done: document.querySelectorAll('#shelf .item.claimed').length };
    }
    for (var k = 0; k < 300 && !document.getElementById('box9'); k++) await wait(8);
    return {
      seen: seen, okMeta: okMeta,
      mid: window.__midShot,
      cnt: document.getElementById('cntTxt').textContent,
      claimed: document.querySelectorAll('#shelf .item.claimed').length,
      box: !!document.getElementById('box9'),
      boxTxt: document.getElementById('box9') ? document.getElementById('box9').textContent : '',
      foot: document.getElementById('footTxt').textContent,
      overlay: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(loop.okMeta && loop.seen.length === 8 && loop.seen[7].cnt === '已认领 8 / 8', '8 件失物逐一登记失主与时间并认领', JSON.stringify(loop.seen.map((x) => x.cnt)));
  chk(loop.claimed === 8 && loop.seen.every((x) => x.stamp), '8 件都盖上「已认领」', String(loop.claimed));
  chk(loop.box && !loop.overlay, '认领满 8 件后，货架滑出第 9 个纸盒（尚未结局）', loop.boxTxt);
  chk(loop.boxTxt.indexOf('第 9 件') >= 0 && loop.boxTxt.indexOf('FRAG-48') >= 0, '第 9 个盒子没写名字，标签编号 FRAG-48', loop.boxTxt);
  await sleep(600);
  await p.shot('048-box');

  // 点第 9 个盒子 → 结局
  await p.evaluate(`document.getElementById('box9').click()`);
  const end = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    for (var k = 0; k < 300 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(6);
    return {
      on: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      desc: document.getElementById('endDesc').textContent,
      frag: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(end.on && end.title === '失物已归还。', '点第 9 个盒子 → 结局「失物已归还。」', end.title);
  chk(end.desc.indexOf('认领') >= 0 && end.desc.indexOf('明天') >= 0, '结局文案：认领表上已签好你的名字，日期写着明天', end.desc.slice(0, 34));
  chk(String(end.frag).includes('FRAG-48'), '写入 FRAG-48', String(end.frag));
  await sleep(200);
  await p.shot('048-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 048');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
