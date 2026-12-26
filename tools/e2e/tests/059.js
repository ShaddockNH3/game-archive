// 059 猜拳 · 慢你半拍：连出 4 次石头，它每次慢 460ms 后翻出布 → 出现第 4 个按钮「不出」→ 点它 → 它翻出「你」→ 「它慢你半拍。」
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/059-rps-lag/index.html', 1100, 920);
  await sleep(280);
  const init = await p.evaluate(`({
    phase: document.getElementById('stage').dataset.phase,
    round: document.getElementById('round').textContent,
    wins: document.getElementById('wins').textContent,
    losses: document.getElementById('losses').textContent,
    you: document.getElementById('you').textContent,
    cpu: document.getElementById('cpu').textContent,
    hands: ['rock', 'scissors', 'paper'].map(function (id) { return document.getElementById(id).textContent; }),
    noneOn: document.getElementById('none').classList.contains('on'),
    noneDisplay: getComputedStyle(document.getElementById('none')).display,
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(init.hands.join(',') === '石头,剪刀,布' && init.noneDisplay === 'none', '三个出拳按钮（石头/剪刀/布），「不出」尚未出现', JSON.stringify(init.hands) + ' display=' + init.noneDisplay);
  chk(init.phase === 'idle' && init.round === '0' && init.wins === '0' && init.losses === '0' && !init.over, '第 0 局、0 胜 0 负、无结局', JSON.stringify({ phase: init.phase, round: init.round, wins: init.wins, losses: init.losses }));
  chk(init.you === '—' && init.cpu === '—', '两侧牌面都还没翻', JSON.stringify({ you: init.you, cpu: init.cpu }));
  await p.shot('059-start');

  // 第 1 局（真实等待，验证「慢半拍」）：点石头后它先愣着，约 0.46 秒才翻出布
  const r1 = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const t0 = Date.now();
    document.getElementById('rock').click();
    await wait(30);
    const pending = {
      phase: document.getElementById('stage').dataset.phase,
      you: document.getElementById('you').textContent,
      cpu: document.getElementById('cpu').textContent,
      rockDisabled: document.getElementById('rock').disabled,
      verdict: document.getElementById('verdict').textContent
    };
    await wait(130);
    const stillPending = document.getElementById('stage').dataset.phase;
    while (document.getElementById('stage').dataset.phase !== 'idle' && Date.now() - t0 < 3000) await wait(15);
    const elapsed = Date.now() - t0;
    return {
      pending: pending, stillPending: stillPending, elapsed: elapsed,
      phase: document.getElementById('stage').dataset.phase,
      cpu: document.getElementById('cpu').textContent,
      you: document.getElementById('you').textContent,
      round: document.getElementById('round').textContent,
      losses: document.getElementById('losses').textContent,
      wins: document.getElementById('wins').textContent,
      verdict: document.getElementById('verdict').textContent,
      say: document.getElementById('say').textContent,
      rockDisabled: document.getElementById('rock').disabled
    };
  })()`);
  chk(r1.pending.phase === 'wait' && r1.pending.you === '石头' && r1.pending.cpu === '…' && r1.pending.rockDisabled, '点「石头」：你亮出石头，它还在「…」，按钮锁住', JSON.stringify(r1.pending));
  chk(r1.stillPending === 'wait' && r1.elapsed >= 380, '它真的慢了半拍（160ms 后仍未出，实际约 ' + r1.elapsed + 'ms）', JSON.stringify({ stillPending: r1.stillPending, elapsed: r1.elapsed }));
  chk(r1.cpu === '布' && r1.losses === '1' && r1.wins === '0' && r1.round === '1' && !r1.rockDisabled, '它翻出「布」，1 局 1 负，按钮解锁', JSON.stringify({ cpu: r1.cpu, losses: r1.losses, round: r1.round }));
  chk(r1.verdict.indexOf('布') >= 0 && r1.verdict.indexOf('慢半拍') >= 0, '结算文案轻描淡写：「它慢半拍，可它刚好赢半手」', r1.verdict);
  await p.shot('059-round1');

  // 压缩它「慢半拍」的延时，再连出 3 次石头：4 局全输 → 出现「不出」
  const r4 = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 15)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const phase = () => document.getElementById('stage').dataset.phase;
    const cpus = [], says = [], verdicts = [];
    let guard = 0;
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < 200 && phase() !== 'idle'; k++) await wait(5);
      document.getElementById('rock').click();
      for (let k = 0; k < 200 && phase() !== 'idle'; k++) { guard++; await wait(5); }
      cpus.push(document.getElementById('cpu').textContent);
      says.push(document.getElementById('say').textContent);
      verdicts.push(document.getElementById('verdict').textContent);
    }
    return {
      cpus: cpus, says: says, verdicts: verdicts, guard: guard,
      round: document.getElementById('round').textContent,
      losses: document.getElementById('losses').textContent,
      wins: document.getElementById('wins').textContent,
      ties: document.getElementById('ties').textContent,
      noneOn: document.getElementById('none').classList.contains('on'),
      noneDisplay: getComputedStyle(document.getElementById('none')).display,
      noneText: document.getElementById('none').textContent
    };
  })()`);
  chk(r4.cpus.join(',') === '布,布,布', '第 2–4 局它都翻出「布」（永远是克制你的那个）', JSON.stringify(r4.cpus));
  chk(r4.round === '4' && r4.losses === '4' && r4.wins === '0' && r4.ties === '0', '连输 4 局，一局没赢', JSON.stringify({ round: r4.round, losses: r4.losses, wins: r4.wins }));
  chk(r4.says[2].indexOf('语气还是那么轻') >= 0 && r4.says[2].indexOf('不出') >= 0 && r4.verdicts[2].indexOf('空白') >= 0, '第 4 局文案仍然很轻：「连赢四局，语气还是那么轻」+ 递来一张空白牌「你也可以不出」', r4.says[2] + ' / ' + r4.verdicts[2]);
  chk(r4.noneOn && r4.noneDisplay !== 'none' && r4.noneText === '不出', '连输 4 局后出现第 4 个按钮「不出」', JSON.stringify({ noneOn: r4.noneOn, display: r4.noneDisplay }));
  await p.shot('059-none');

  // 点「不出」→ 它也慢半拍 → 翻出一个「你」→ 结局
  const noneRes = await p.evaluate(`(async () => {
    const phase = () => document.getElementById('stage').dataset.phase;
    document.getElementById('none').click();
    const mid = {
      phase: phase(), you: document.getElementById('you').textContent,
      cpu: document.getElementById('cpu').textContent,
      verdict: document.getElementById('verdict').textContent
    };
    for (let k = 0; k < 200 && phase() !== 'end'; k++) await new Promise(r => setTimeout(r, 8));
    const atEnd = {
      phase: phase(), cpu: document.getElementById('cpu').textContent,
      cpuClass: document.getElementById('cpu').className,
      verdict: document.getElementById('verdict').textContent,
      say: document.getElementById('say').textContent,
      over: document.getElementById('overlay').classList.contains('on')
    };
    for (let k = 0; k < 200 && !document.getElementById('overlay').classList.contains('on'); k++) await new Promise(r => setTimeout(r, 10));
    return {
      mid: mid, atEnd: atEnd,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      body: document.querySelector('#overlay .card2').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      round: document.getElementById('round').textContent
    };
  })()`);
  chk(noneRes.mid.phase === 'wait' && noneRes.mid.you === '不出' && noneRes.mid.cpu === '…', '点「不出」：你收起手，它又慢半拍', JSON.stringify(noneRes.mid));
  chk(noneRes.atEnd.phase === 'end' && noneRes.atEnd.cpu === '你' && noneRes.atEnd.cpuClass.indexOf('you') >= 0, '它翻开牌：上面写着一个「你」', JSON.stringify({ cpu: noneRes.atEnd.cpu, cls: noneRes.atEnd.cpuClass }));
  chk(noneRes.atEnd.say.indexOf('我知道你要出什么了') >= 0, '它的台词：「但我知道你要出什么了。」', noneRes.atEnd.say);
  chk(noneRes.over && noneRes.title === '它慢你半拍。', '结局「它慢你半拍。」', JSON.stringify({ over: noneRes.over, title: noneRes.title }));
  chk(noneRes.body.indexOf('上面写着一个') >= 0 && String(noneRes.stored).includes('FRAG-59'), '结局卡写到翻出「你」，并写入 FRAG-59', String(noneRes.stored));
  await p.shot('059-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 059');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
