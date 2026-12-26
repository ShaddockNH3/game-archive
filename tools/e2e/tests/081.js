// 081 过桥问题：按最优解 17 分钟（A+B→, A←, C+D→, B←, A+B→）→ 对岸路牌「欢迎回来」→ 点路牌 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/081-bridge-torch/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    left: document.querySelectorAll('#chipsL .person').length,
    right: document.querySelectorAll('#chipsR .person').length,
    time: document.getElementById('time').textContent,
    crossed: document.getElementById('crossed').textContent,
    goDisabled: document.getElementById('go').disabled,
    goText: document.getElementById('go').textContent,
    signHidden: document.getElementById('sign').hidden,
    torchL: document.getElementById('torchL').classList.contains('on'),
    torchR: document.getElementById('torchR').classList.contains('on'),
    state: document.getElementById('state').textContent
  })`);
  chk(init.left === 4 && init.right === 0 && init.time === '0' && init.crossed === '0', '开局：四人都在这一岸、用时 0、对岸 0', JSON.stringify(init));
  chk(init.goDisabled && init.goText.includes('过桥') && init.signHidden && init.torchL && !init.torchR, '开局：无选择时按钮禁用、手电在这一岸、无路牌', JSON.stringify({ goDisabled: init.goDisabled, goText: init.goText, signHidden: init.signHidden }));
  await p.shot('081-start');

  const res = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const person = (id) => document.querySelector('.person[data-id="' + id + '"]');
    const snap = () => ({
      left: document.querySelectorAll('#chipsL .person').length,
      right: document.querySelectorAll('#chipsR .person').length,
      sel: document.querySelectorAll('.person.sel').length,
      time: document.getElementById('time').textContent,
      crossed: document.getElementById('crossed').textContent,
      goDisabled: document.getElementById('go').disabled,
      goText: document.getElementById('go').textContent.trim(),
      signHidden: document.getElementById('sign').hidden,
      torchR: document.getElementById('torchR').classList.contains('on'),
      state: document.getElementById('state').textContent,
      say: document.getElementById('say').textContent,
      logRows: document.querySelectorAll('#log .row').length
    });
    const out = {};

    // 一次最多选两人（过桥）
    person('C').click(); person('D').click(); person('A').click();
    await wait(20);
    out.threeSel = { sel: document.querySelectorAll('.person.sel').length, say: document.getElementById('say').textContent, goDisabled: document.getElementById('go').disabled };
    document.getElementById('clear').click();
    await wait(20);
    out.cleared = snap();

    // 第 1 步：A、B 过桥（2 分钟）
    person('A').click(); person('B').click(); await wait(20);
    out.pickedAB = snap();
    document.getElementById('go').click(); await wait(30);
    out.step1 = snap();

    // 手电在对岸：点这一岸的人没反应
    person('C').click(); await wait(20);
    out.wrongSide = { sel: document.querySelectorAll('.person.sel').length, say: document.getElementById('say').textContent };

    // 第 2 步：A 返回（1 分钟）→ 3
    person('A').click(); await wait(20);
    out.returnSel = { sel: document.querySelectorAll('.person.sel').length, goText: document.getElementById('go').textContent.trim(), goDisabled: document.getElementById('go').disabled };
    document.getElementById('go').click(); await wait(30);
    out.step2 = snap();

    // 第 3 步：C、D 过桥（10 分钟）→ 13
    person('C').click(); person('D').click(); await wait(20);
    document.getElementById('go').click(); await wait(30);
    out.step3 = snap();

    // 第 4 步：B 返回（2 分钟）→ 15
    person('B').click(); await wait(20);
    document.getElementById('go').click(); await wait(30);
    out.step4 = snap();

    // 第 5 步：A、B 过桥（2 分钟）→ 17，全员到对岸
    person('A').click(); person('B').click(); await wait(20);
    document.getElementById('go').click(); await wait(60);
    out.step5 = snap();
    out.log = Array.from(document.querySelectorAll('#log .row .what')).map(e => e.textContent);
    return out;
  })()`);

  chk(res.threeSel.sel === 2 && res.threeSel.goDisabled === false && res.threeSel.say.includes('两个人'), '过桥最多只能选两人，选第三人被拒', JSON.stringify(res.threeSel));
  chk(res.cleared.sel === 0 && res.cleared.goDisabled && res.cleared.left === 4, '「清空选择」后按钮回到禁用', JSON.stringify({ sel: res.cleared.sel, goDisabled: res.cleared.goDisabled }));

  chk(res.pickedAB.sel === 2 && res.pickedAB.goDisabled === false && res.pickedAB.goText === '提灯过桥 →', '选中 A、B 后「提灯过桥」可用', res.pickedAB.goText);
  chk(res.step1.time === '2' && res.step1.left === 2 && res.step1.right === 2 && res.step1.torchR && res.step1.goText === '← 提灯返回',
    '第 1 步 A+B 过桥：2 分钟，手电到对岸，按钮变「返回」', JSON.stringify({ time: res.step1.time, L: res.step1.left, R: res.step1.right, goText: res.step1.goText }));
  chk(res.wrongSide.sel === 0 && res.wrongSide.say.includes('手电在对岸'), '手电在对岸时点这一岸的人无效并提示', res.wrongSide.say);
  chk(res.returnSel.sel === 1 && res.returnSel.goDisabled === false, '返回时选 1 人即可', JSON.stringify(res.returnSel));
  chk(res.step2.time === '3' && res.step2.left === 3 && res.step2.right === 1 && !res.step2.torchR, '第 2 步 A 返回：+1 → 3 分钟', JSON.stringify({ time: res.step2.time, L: res.step2.left, R: res.step2.right }));
  chk(res.step3.time === '13' && res.step3.left === 1 && res.step3.right === 3, '第 3 步 C+D 过桥：+10 → 13 分钟', JSON.stringify({ time: res.step3.time, L: res.step3.left, R: res.step3.right }));
  chk(res.step4.time === '15' && res.step4.left === 2 && res.step4.right === 2, '第 4 步 B 返回：+2 → 15 分钟', JSON.stringify({ time: res.step4.time, L: res.step4.left, R: res.step4.right }));

  chk(res.step5.time === '17' && res.step5.left === 0 && res.step5.right === 4 && res.step5.crossed === '4' && res.step5.signHidden === false,
    '第 5 步 A+B 过桥：+2 → 17 分钟，全员到岸并出现路牌', JSON.stringify({ time: res.step5.time, L: res.step5.left, R: res.step5.right, signHidden: res.step5.signHidden }));
  chk(res.step5.state === '路牌亮了' && res.step5.say.includes('欢迎回来') && res.step5.logRows === 5 && res.step5.goDisabled,
    '17 分钟到岸：状态「路牌亮了」、路牌文案「欢迎回来」、5 步记录、按钮锁定', JSON.stringify({ state: res.step5.state, logRows: res.step5.logRows, say: res.step5.say }));
  chk(res.log.length === 5 && res.log[4].includes('累计 17'), '步骤记录最后一条累计 17 分钟', res.log.join(' | '));
  const signText = await p.evaluate(`document.getElementById('sign').textContent`);
  chk(signText.includes('欢迎回来'), '对岸路牌按钮显示「欢迎回来」', signText);
  await p.shot('081-arrive');

  await p.evaluate(`document.getElementById('sign').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title === '17 分钟，你又回到了这一岸。', '点路牌 → 结局「17 分钟，你又回到了这一岸。」', JSON.stringify(end));
  chk(String(end.stored).includes('FRAG-81'), '结局写入 FRAG-81', String(end.stored));
  await p.shot('081-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 081');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
