// 098 垃圾分类：投错桶有提示、投对 5 袋 → 第 6 袋贴着「你的名字」标签、四个桶都不收 → 自己留着/带回家 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/098-trash-sort/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function () {
    var bins = Array.prototype.slice.call(document.querySelectorAll('#bins .bin'));
    return {
      bins: bins.length,
      binNames: bins.map(function (b) { return b.querySelector('.nm').textContent; }),
      sorted: document.getElementById('sorted').textContent,
      name: document.getElementById('itemName').textContent,
      emoji: document.getElementById('itemEmoji').textContent,
      kind: document.getElementById('item').dataset.kind,
      tagHidden: document.getElementById('itemTag').hidden,
      choicesHidden: document.getElementById('choices').hidden
    };
  })()`);
  chk(init.bins === 4, '4 个垃圾桶', JSON.stringify(init.binNames));
  chk(init.binNames.join(',') === '可回收物,有害垃圾,厨余垃圾,其他垃圾', '桶名依次为可回收物/有害垃圾/厨余垃圾/其他垃圾', JSON.stringify(init.binNames));
  chk(init.sorted === '0' && init.name === '废旧电池' && init.kind === 'trash', '初始：已分类 0 袋，第 1 袋是废旧电池', JSON.stringify({ sorted: init.sorted, name: init.name }));
  chk(init.tagHidden === true && init.choicesHidden === true, '初始没有标签、没有选择按钮', JSON.stringify({ tagHidden: init.tagHidden, choicesHidden: init.choicesHidden }));
  await p.shot('098-start');

  const res = await p.evaluate(`(async function () {
    var st = window.setTimeout, si = window.setInterval;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    window.setInterval = function (f, d) { return si(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    async function waitFor(cond, ms) {
      var t0 = Date.now();
      while (!cond()) { if (Date.now() - t0 > ms) return false; await wait(10); }
      return true;
    }
    function bin(k) { return document.getElementById('bin-' + k); }
    function snap() {
      return {
        sorted: document.getElementById('sorted').textContent,
        name: document.getElementById('itemName').textContent,
        emoji: document.getElementById('itemEmoji').textContent,
        kind: document.getElementById('item').dataset.kind,
        tagHidden: document.getElementById('itemTag').hidden,
        tag: document.getElementById('itemTag').textContent,
        say: document.getElementById('say').textContent,
        status: document.getElementById('status').textContent,
        choicesHidden: document.getElementById('choices').hidden
      };
    }
    var log = {};

    // 第 1 袋（废旧电池）先投错两桶
    bin('kitchen').click();
    log.wrong1 = snap();
    bin('kitchen').click();
    log.wrong2 = snap();
    bin('other').click();
    log.wrong3 = snap();

    // 第 1 袋投对：有害垃圾
    bin('harmful').click();
    log.afterClick1 = snap();
    var ok1 = await waitFor(function () { return document.getElementById('itemName').textContent === '苹果核'; }, 2000);
    log.step1 = snap(); log.step1.ok = ok1;

    // 第 2 袋：苹果核 → 厨余
    bin('kitchen').click();
    var ok2 = await waitFor(function () { return document.getElementById('itemName').textContent === '塑料瓶'; }, 2000);
    log.step2 = snap(); log.step2.ok = ok2;

    // 第 3 袋：塑料瓶 → 可回收
    bin('recycle').click();
    var ok3 = await waitFor(function () { return document.getElementById('itemName').textContent === '快递纸箱'; }, 2000);
    log.step3 = snap(); log.step3.ok = ok3;

    // 第 4 袋：快递纸箱 → 可回收
    bin('recycle').click();
    var ok4 = await waitFor(function () { return document.getElementById('itemName').textContent === '过期药片'; }, 2000);
    log.step4 = snap(); log.step4.ok = ok4;

    // 第 5 袋：过期药片 → 有害
    bin('harmful').click();
    var ok5 = await waitFor(function () { return document.getElementById('item').dataset.kind === 'bag'; }, 2000);
    log.step5 = snap(); log.step5.ok = ok5;

    // 第 6 袋：四个桶都不收
    bin('recycle').click();
    log.refuse1 = snap();
    bin('kitchen').click();
    log.refuse2 = snap();
    var choicesShown = await waitFor(function () { return !document.getElementById('choices').hidden; }, 2000);
    log.choices = {
      shown: choicesShown,
      keep: !!document.getElementById('keep'),
      takeHome: !!document.getElementById('takeHome'),
      keepText: document.getElementById('keep').textContent,
      takeText: document.getElementById('takeHome').textContent,
      sorted: document.getElementById('sorted').textContent,
      say: document.getElementById('say').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    };
    return log;
  })()`);

  chk(res.wrong1.sorted === '0' && res.wrong1.say.indexOf('不归我') >= 0, '投错桶：桶不接收、计数不变', JSON.stringify(res.wrong1));
  chk(res.wrong2.say.indexOf('有害垃圾') >= 0 && res.wrong2.sorted === '0', '同一袋连投错两次会提示正确桶名', res.wrong2.say);
  chk(res.wrong3.sorted === '0' && res.wrong3.name === '废旧电池', '投错不判死，垃圾袋还在原地', JSON.stringify({ sorted: res.wrong3.sorted, name: res.wrong3.name }));
  chk(res.afterClick1.sorted === '1' && res.afterClick1.status === '分对了', '投对桶后计数 +1', JSON.stringify(res.afterClick1));
  chk(res.step1.ok && res.step1.name === '苹果核' && res.step1.sorted === '1', '第 1 袋（电池→有害）完成，轮到苹果核', JSON.stringify(res.step1));
  chk(res.step2.ok && res.step2.name === '塑料瓶' && res.step2.sorted === '2', '第 2 袋（苹果核→厨余）完成', JSON.stringify(res.step2));
  chk(res.step3.ok && res.step3.name === '快递纸箱' && res.step3.sorted === '3', '第 3 袋（塑料瓶→可回收）完成', JSON.stringify(res.step3));
  chk(res.step4.ok && res.step4.name === '过期药片' && res.step4.sorted === '4', '第 4 袋（快递纸箱→可回收）完成', JSON.stringify(res.step4));
  chk(res.step5.ok && res.step5.name === '一袋垃圾' && res.step5.sorted === '5' && res.step5.kind === 'bag', '第 5 袋（过期药片→有害）完成，出现第 6 袋', JSON.stringify(res.step5));
  chk(res.step5.tagHidden === false && res.step5.tag.indexOf('你的名字') >= 0, '第 6 袋贴着「你的名字」的标签', JSON.stringify({ tagHidden: res.step5.tagHidden, tag: res.step5.tag }));
  chk(res.step5.say.indexOf('你的名字') >= 0, '文案点明标签上是你的名字', res.step5.say);
  chk(res.refuse1.say.indexOf('回收不了') >= 0 && res.refuse1.sorted === '5', '第 6 袋投可回收：桶拒绝，计数仍为 5', res.refuse1.say);
  chk(res.refuse2.say.indexOf('别什么都往我这儿塞') >= 0, '第 6 袋投厨余：也被拒绝', res.refuse2.say);
  chk(res.choices.shown && res.choices.keep && res.choices.takeHome, '出现「自己留着 / 带回家」两个按钮', JSON.stringify(res.choices));
  chk(res.choices.keepText.indexOf('自己留着') >= 0 && res.choices.takeText.indexOf('带回家') >= 0, '按钮文案正确', res.choices.keepText + ' / ' + res.choices.takeText);
  chk(res.choices.over === false, '选择之前还没有结局', String(res.choices.over));
  await p.shot('098-bag');

  // 点「自己留着」→ 结局
  await p.evaluate(`document.getElementById('keep').click()`);
  await sleep(200);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over === true, '点「自己留着」后出现结局 overlay', String(end.over));
  chk(end.title.indexOf('四个桶') >= 0 && end.title.indexOf('不收') >= 0, '结局标题与「四个桶都不收」呼应', end.title);
  chk(String(end.stored).includes('FRAG-98'), '结局写入 FRAG-98', String(end.stored));
  await p.shot('098-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 098');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
