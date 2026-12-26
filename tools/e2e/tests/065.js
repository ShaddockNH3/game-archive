// 065 数羊：点「数一只」跳羊；第 10 只停在栅栏上回头说「你都数到我了」；点满 20 只 → 羊群一起转身 → 点「继续装睡」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/065-count-sheep/index.html', 1100, 920);
  await sleep(250);
  const init = await p.evaluate(`({
    cnt: document.getElementById('cnt').textContent,
    flock: document.getElementById('flock').textContent,
    sleep: document.getElementById('sleep').textContent,
    sheep: document.querySelectorAll('.sheep').length,
    endHidden: document.getElementById('endBtn').hidden,
    countHidden: document.getElementById('count').hidden,
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(init.cnt === '0/20' && init.flock === '0 只' && init.sleep === '0%' && init.sheep === 0, '初始：0/20、栅栏那边 0 只、睡意 0%、场上没有羊', JSON.stringify(init));
  chk(init.endHidden === true && init.countHidden === false && init.over === false, '初始只显示「数一只」，结局按钮隐藏', JSON.stringify(init));
  await p.shot('065-start');

  // 压缩计时器（第 10 只回头、第 20 只转身都靠 setTimeout）
  const look = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const btn = document.getElementById('count');
    for (let i = 0; i < 9; i++) { btn.click(); await wait(12); }
    const at9 = { cnt: document.getElementById('cnt').textContent, flock: document.getElementById('flock').textContent, sheep: document.querySelectorAll('.sheep').length, turned: document.querySelectorAll('.sheep.turned').length };
    btn.click();
    await wait(80);
    const s10 = document.getElementById('sheep10');
    for (let i = 0; i < 40; i++) {
      const op = parseFloat(getComputedStyle(s10.querySelector('.bubble')).opacity);
      if (op >= 0.99) break;
      await wait(40);
    }
    return {
      at9,
      cnt: document.getElementById('cnt').textContent,
      flock: document.getElementById('flock').textContent,
      sleep: document.getElementById('sleep').textContent,
      sheep: document.querySelectorAll('.sheep').length,
      s10Exists: !!s10,
      s10Turned: s10 ? s10.classList.contains('turned') : false,
      s10Look: s10 ? s10.classList.contains('look') : false,
      bubble: s10 ? s10.querySelector('.bubble').textContent : '',
      bubbleOpacity: s10 ? getComputedStyle(s10.querySelector('.bubble')).opacity : '',
      msg: document.getElementById('msg').textContent,
      overYet: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(look.at9.cnt === '9/20' && look.at9.sheep === 9 && look.at9.turned === 0, '前 9 只都正常跳过栅栏（9 只羊在场、没有回头的）', JSON.stringify(look.at9));
  chk(look.cnt === '10/20' && look.sheep === 10 && look.s10Exists && look.s10Look, '第 10 只羊出现在栅栏上（#sheep10.sheep.look）', JSON.stringify({ cnt: look.cnt, sheep: look.sheep }));
  chk(look.s10Turned && look.bubble === '你都数到我了。' && Number(look.bubbleOpacity) >= 0.99, '第 10 只回头：气泡淡入显示「你都数到我了。」', JSON.stringify({ turned: look.s10Turned, bubble: look.bubble, op: look.bubbleOpacity }));
  chk(look.flock === '9 只' && look.msg.includes('你都数到我了') && look.overYet === false, '栅栏那边只过去 9 只，提示第 10 只回头，尚未结局', JSON.stringify({ flock: look.flock, msg: look.msg }));
  await sleep(900);
  await p.shot('065-look');

  // 第 11 只把第 10 只挤下栅栏，继续数到 19
  const rest = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    const wait = (ms) => new Promise(r => st(r, ms));
    const btn = document.getElementById('count');
    btn.click();
    await wait(40);
    const s10 = document.getElementById('sheep10');
    const after11 = {
      cnt: document.getElementById('cnt').textContent,
      s10Turned: s10.classList.contains('turned'),
      s10Leave: s10.classList.contains('leave'),
      sheep: document.querySelectorAll('.sheep').length
    };
    for (let i = 0; i < 8; i++) { btn.click(); await wait(12); }
    const at19 = {
      cnt: document.getElementById('cnt').textContent,
      sheep: document.querySelectorAll('.sheep').length,
      flock: document.getElementById('flock').textContent,
      endHidden: document.getElementById('endBtn').hidden,
      reversed: document.getElementById('stage').classList.contains('reversed'),
      overYet: document.getElementById('overlay').classList.contains('on')
    };
    return { after11, at19 };
  })()`);
  chk(rest.after11.cnt === '11/20' && rest.after11.s10Turned === false && rest.after11.s10Leave === true && rest.after11.sheep === 11, '第 11 只跳过：第 10 只被挤下栅栏（.leave），场上 11 只', JSON.stringify(rest.after11));
  chk(rest.at19.cnt === '19/20' && rest.at19.sheep === 19 && rest.at19.endHidden === true && rest.at19.reversed === false && rest.at19.overYet === false, '数到 19 只：19 只羊、还没反转、还没结局', JSON.stringify(rest.at19));

  // 第 20 只：不跳，全体转身
  const rev = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    document.getElementById('count').click();
    await wait(120);
    const s20 = document.getElementById('sheep20');
    return {
      cnt: document.getElementById('cnt').textContent,
      sheep: document.querySelectorAll('.sheep').length,
      s20Turned: s20 ? s20.classList.contains('turned') : false,
      bubble: s20 ? s20.querySelector('.bubble').textContent : '',
      reversed: document.getElementById('stage').classList.contains('reversed'),
      revShown: getComputedStyle(document.getElementById('revnote')).display,
      revText: document.getElementById('revnote').textContent.replace(/\\s+/g, ' '),
      stare: document.querySelectorAll('.sheep.stare').length,
      endHidden: document.getElementById('endBtn').hidden,
      countHidden: document.getElementById('count').hidden,
      msg: document.getElementById('msg').textContent,
      overYet: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(rev.cnt === '20/20' && rev.sheep === 20 && rev.s20Turned && rev.bubble.indexOf('数你') >= 0, '第 20 只也没有跳：转身说「……下一个，数你。」', JSON.stringify({ cnt: rev.cnt, turned: rev.s20Turned, bubble: rev.bubble }));
  chk(rev.reversed && rev.revShown !== 'none' && rev.revText.indexOf('换我们数你') >= 0 && rev.stare === 20, '舞台进入「反转」状态：20 只羊全部盯着你，出现「换我们数你」', JSON.stringify({ reversed: rev.reversed, stare: rev.stare, rev: rev.revText }));
  chk(rev.endHidden === false && rev.countHidden === true && rev.overYet === false, '「数一只」换成「继续装睡 →」按钮，此时尚未弹出结局', JSON.stringify({ endHidden: rev.endHidden, countHidden: rev.countHidden }));
  chk(rev.msg.includes('看着你'), '提示羊群全都转过来看着你', rev.msg);
  await sleep(1300);
  await p.shot('065-reverse');

  // 点「继续装睡」→ 结局
  await p.evaluate(`document.getElementById('endBtn').click()`);
  await sleep(220);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    ovCount: document.getElementById('ovCount').textContent,
    ovSleep: document.getElementById('ovSleep').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over, '点「继续装睡」→ 结局 overlay 弹出', JSON.stringify(end));
  chk(end.title.includes('换我们数你'), '结局标题「现在，换我们数你了。」', end.title);
  chk(end.ovCount === '20 只' && end.ovSleep === '100%', '结局账单：20 只 / 睡意 100%', end.ovCount + ' / ' + end.ovSleep);
  chk(String(end.stored).includes('FRAG-65') && end.frag.includes('FRAG-65'), '结局写入 FRAG-65', String(end.stored));
  await p.shot('065-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 065');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
