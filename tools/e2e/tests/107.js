// 107 抛硬币 · 第七次它没倒：猜 6 次全错（运气 0/6）→ 第 7 次硬币立在桌上 → 点立着的硬币 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/107-coin-flip/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    round: document.getElementById('round').textContent,
    luck: document.getElementById('luck').textContent,
    headsDisabled: document.getElementById('heads').disabled,
    tailsDisabled: document.getElementById('tails').disabled,
    standing: document.getElementById('lift').classList.contains('standing'),
    hint: document.getElementById('hint').textContent,
    say: document.getElementById('say').textContent
  })`);
  chk(init.round === '1' && init.luck === '0' && !init.headsDisabled && !init.tailsDisabled, '初始：第 1 次、运气 0，正反两个按钮可点', JSON.stringify(init));
  chk(!init.standing, '初始硬币平放在桌上，没有立着', String(init.standing));
  await p.shot('107-start');

  // 压缩计时器：连猜 6 次「正」，每次都翻到反面（运气始终 0），翻硬币期间按钮锁住
  const six = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const saw = [];
    let lockedSeen = 0;
    for (let i = 0; i < 6; i++) {
      document.getElementById('heads').click();
      if (document.getElementById('heads').disabled) lockedSeen++;
      for (let k = 0; k < 120 && document.getElementById('heads').disabled; k++) await wait(4);
      await wait(10);
      saw.push({
        round: document.getElementById('round').textContent,
        luck: document.getElementById('luck').textContent,
        hint: document.getElementById('hint').textContent,
        say: document.getElementById('say').textContent
      });
    }
    return {
      saw, lockedSeen,
      round: document.getElementById('round').textContent,
      luck: document.getElementById('luck').textContent,
      standing: document.getElementById('lift').classList.contains('standing'),
      headsDisabled: document.getElementById('heads').disabled,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(six.lockedSeen === 6, '每次翻币期间按钮被锁住', String(six.lockedSeen));
  chk(six.saw.every((s, i) => s.round === String(i + 2) && s.luck === '0'), '6 次猜完：轮次 2→7，运气始终 0 / 6', six.saw.map((s) => s.round + ':' + s.luck).join(' '));
  chk(six.saw[5].hint === '第 6 次：反' && six.saw[5].say.includes('全错'), '第 6 次仍落在反面，提示「六次全错」', six.saw[5].say);
  chk(six.round === '7' && six.luck === '0' && !six.standing && !six.over, '六次之后进入第 7 次，硬币尚未立住、未结局', JSON.stringify({ round: six.round, luck: six.luck }));
  await p.shot('107-six');

  // 第 7 次：猜正面 → 硬币没有倒，立在桌上
  const seventh = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    const wait = (ms) => new Promise(r => st(r, ms));
    document.getElementById('heads').click();
    for (let k = 0; k < 200 && !document.getElementById('lift').classList.contains('standing'); k++) await wait(4);
    await wait(20);
    const lift = document.getElementById('lift');
    return {
      standing: lift.classList.contains('standing'),
      mode: document.getElementById('stage').classList.contains('standing-mode'),
      hint: document.getElementById('hint').textContent,
      say: document.getElementById('say').textContent,
      round: document.getElementById('round').textContent,
      luck: document.getElementById('luck').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(seventh.standing && seventh.mode, '第 7 次抛完：硬币没有倒，立在桌上', JSON.stringify({ standing: seventh.standing, mode: seventh.mode }));
  chk(seventh.say.includes('没有落在正面') && seventh.say.includes('立'), '文案：没落在正反面，它立在桌沿上', seventh.say);
  chk(seventh.hint.includes('点它'), '提示玩家点那枚立着的硬币', seventh.hint);
  chk(!seventh.over, '硬币立住后不自动结局，等玩家点它', String(seventh.over));
  await sleep(700);
  await p.shot('107-standing');

  await p.evaluate(`document.getElementById('coin').click()`);
  await sleep(220);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('不跟你玩了'), '点立着的硬币 → 结局', end.title);
  chk(end.body.includes('猜了六次，输了六次') && end.body.includes('不跟你玩了'), '结局写明「猜了六次，输了六次。第七次它立在那儿——不跟你玩了。」', 'ok');
  chk(end.frag.includes('FRAG-107') && String(end.stored).includes('FRAG-107'), '结局写入 FRAG-107', end.frag + ' | ' + end.stored);
  await p.shot('107-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 107');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
