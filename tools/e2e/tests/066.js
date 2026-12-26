// 066 戳泡泡：12 个泡泡逐个戳破（已破的再点无效）→ 第 12 个破后出现戳不破的大泡泡 #mirror（里面是一张脸）→ 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/066-bubble-pop/index.html', 1100, 920);
  await sleep(250);
  const init = await p.evaluate(`(function () {
    var all = [].slice.call(document.querySelectorAll('.bubble'));
    return {
      n: all.length,
      unpopped: document.querySelectorAll('.bubble:not(.popped)').length,
      refls: all.map(function (b) { return b.dataset.refl; }),
      popped: document.getElementById('popped').textContent,
      left: document.getElementById('left').textContent,
      last: document.getElementById('last').textContent,
      mirror: !!document.getElementById('mirror'),
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.n === 12 && init.unpopped === 12 && init.popped === '0/12' && init.left === '12', '初始：12 个泡泡、0/12、还剩 12', JSON.stringify({ n: init.n, popped: init.popped, left: init.left }));
  chk(new Set(init.refls).size === 12 && init.refls.indexOf('台灯') >= 0 && init.refls.indexOf('窗外的夜色') >= 0, '12 个泡泡各映着一样不同的东西（月亮/台灯/窗外的夜色…）', init.refls.join('、'));
  chk(init.mirror === false && init.last === '—' && init.over === false, '初始没有第 13 个泡泡，无结局', JSON.stringify({ mirror: init.mirror, last: init.last }));
  await p.shot('066-start');

  // 压缩计时器，逐个戳破：点 `.bubble:not(.popped)` 直到只剩最后一个
  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    let clicks = 0, at11 = null, mirrorBefore12 = null;
    for (let i = 0; i < 40; i++) {
      if (clicks >= 12) break;
      const list = document.querySelectorAll('.bubble.refl:not(.popped)');
      if (list.length === 0) break;
      if (clicks === 11) {
        at11 = {
          popped: document.getElementById('popped').textContent,
          left: document.getElementById('left').textContent,
          mirror: !!document.getElementById('mirror')
        };
        // 已破的泡泡再点一次，计数不应变化
        document.querySelector('.bubble.popped').click();
        await wait(20);
        at11.afterDeadClick = document.getElementById('popped').textContent;
      }
      list[0].click();
      clicks++;
      if (clicks === 12) {
        await wait(30);
        mirrorBefore12 = { mirror: !!document.getElementById('mirror'), popped: document.getElementById('popped').textContent };
      }
      await wait(14);
    }
    // 等第 13 个（戳不破的）出现
    let mirror = null;
    for (let i = 0; i < 100; i++) { mirror = document.getElementById('mirror'); if (mirror) break; await wait(20); }
    await wait(30);
    return {
      clicks, at11, mirrorBefore12,
      popped: document.getElementById('popped').textContent,
      left: document.getElementById('left').textContent,
      last: document.getElementById('last').textContent,
      poppedCount: document.querySelectorAll('.bubble.popped').length,
      unpopped: document.querySelectorAll('.bubble:not(.popped)').length,
      ghostCount: document.querySelectorAll('.bubble.refl').length,
      mirror: mirror ? {
        cls: mirror.className,
        face: mirror.querySelector('.face').textContent,
        isPopped: mirror.classList.contains('popped'),
        w: mirror.offsetWidth,
        clickable: getComputedStyle(mirror).pointerEvents
      } : null,
      msg: document.getElementById('msg').textContent,
      overYet: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(res.at11 && res.at11.popped === '11/12' && res.at11.left === '1' && res.at11.mirror === false, '戳破 11 个：11/12、还剩 1 个、还没有第 13 个', JSON.stringify(res.at11));
  chk(res.at11 && res.at11.afterDeadClick === '11/12', '已破的泡泡再点不会重复计数', res.at11 && res.at11.afterDeadClick);
  chk(res.clicks === 12 && res.popped === '12/12' && res.poppedCount === 12 && res.ghostCount === 12, '12 个泡泡全部戳破（12 个 .popped，无重复点击）', JSON.stringify({ clicks: res.clicks, popped: res.popped, poppedCount: res.poppedCount }));
  chk(res.mirror && res.mirror.cls === 'bubble mirror' && res.mirror.isPopped === false && res.unpopped === 1, '全破后出现第 13 个泡泡 #mirror（不破、唯一未破）', JSON.stringify(res.mirror));
  chk(res.mirror && res.mirror.face === '🙂' && res.mirror.w >= 120, '最后一个泡泡更大（124px），里面映着一张脸', res.mirror && (res.mirror.face + ' / ' + res.mirror.w + 'px'));
  chk(res.left === '1' && res.last === '戳不破' && res.msg.indexOf('戳不破') >= 0 && res.overYet === false, 'HUD 显示还剩 1 个「戳不破」，提示点它，结局尚未弹出', JSON.stringify({ left: res.left, last: res.last, msg: res.msg }));
  await p.shot('066-mirror');

  // 点最后一个泡泡 → 结局
  await p.evaluate(`document.getElementById('mirror').click()`);
  await sleep(220);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    ovPopped: document.getElementById('ovPopped').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over, '点 #mirror → 结局 overlay 弹出', JSON.stringify(end));
  chk(end.title.includes('最后一个泡泡里，是你'), '结局标题「最后一个泡泡里，是你。」', end.title);
  chk(end.ovPopped === '12 个', '结局账单：戳破 12 个泡泡', end.ovPopped);
  chk(String(end.stored).includes('FRAG-66') && end.frag.includes('FRAG-66'), '结局写入 FRAG-66', String(end.stored));
  await p.shot('066-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 066');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
