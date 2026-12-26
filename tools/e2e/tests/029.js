// 029 我的大富翁：固定骰子序列 → 掷骰/买地/收租 → 第 7 回合对手付不出租金破产 → 系统面板揭示「账号」→ 看赢到了什么 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

async function waitEval(p, expr, timeout) {
  const t0 = Date.now();
  for (;;) {
    const v = await p.evaluate(expr);
    if (v) return v;
    if (Date.now() - t0 > (timeout || 3000)) return v;
    await sleep(30);
  }
}

(async () => {
  const p = await open(BASE + 'games/029-mini-monopoly/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`({
    cells: document.querySelectorAll('.bcell').length,
    props: document.querySelectorAll('.bcell i').length,
    start: document.querySelectorAll('.bcell.c0').length,
    pMoney: document.getElementById('pMoney').textContent,
    aMoney: document.getElementById('aMoney').textContent,
    rollDisabled: document.getElementById('roll').disabled,
    round: document.getElementById('round').textContent,
    dealHidden: document.getElementById('deal').hidden,
    peekHidden: document.getElementById('peek').hidden,
    sysOn: document.getElementById('sysbox').classList.contains('on')
  })`);
  chk(init.cells === 12 && init.start === 1 && init.pMoney === '¥1500' && init.aMoney === '¥1000', '初始：12 格环形棋盘、我 ¥1500、对手 ¥1000', JSON.stringify(init));
  chk(!init.rollDisabled && init.round === '1' && init.dealHidden && init.peekHidden && !init.sysOn, '初始：第 1 回合、「掷骰子」可点、无买地弹窗', JSON.stringify({ rollDisabled: init.rollDisabled, round: init.round }));
  await p.shot('029-start');

  // 压缩计时器，按固定骰子序列推进
  await p.evaluate(`(function(){ var st = window.setTimeout; window.setTimeout = function(f, d){ return st(f, Math.min(d || 0, 12)); }; })()`);

  const rounds = [];
  let buys = 0;
  for (let r = 0; r < 12; r++) {
    const before = await p.evaluate(`({ rollDisabled: document.getElementById('roll').disabled, peekHidden: document.getElementById('peek').hidden })`);
    if (before.rollDisabled || !before.peekHidden) break;
    await p.evaluate(`document.getElementById('roll').click()`);
    let sawDeal = false;
    for (let k = 0; k < 160; k++) {
      const st = await p.evaluate(`({ deal: !document.getElementById('deal').hidden, mine: document.getElementById('pMoney').textContent, peek: !document.getElementById('peek').hidden, idle: !document.getElementById('roll').disabled })`);
      if (st.deal) {
        sawDeal = true;
        const dn = await p.evaluate(`({ name: document.getElementById('dealName').textContent, price: document.getElementById('dealPrice').textContent })`);
        chk(dn.price.indexOf('地价 ¥') >= 0 && dn.price.indexOf('租金 ¥') >= 0, '空地弹出买地框：「' + dn.name + '」（' + dn.price + '）', dn.price);
        await p.evaluate(`document.getElementById('buy').click()`);
        buys++;
        await sleep(20);
        continue;
      }
      if (st.peek || st.idle) break;
      await sleep(25);
    }
    const after = await p.evaluate(`({
      round: document.getElementById('round').textContent,
      pMoney: document.getElementById('pMoney').textContent,
      aMoney: document.getElementById('aMoney').textContent,
      pProps: document.getElementById('pProps').textContent,
      aProps: document.getElementById('aProps').textContent,
      ownP: document.querySelectorAll('.bcell.own-p').length,
      ownA: document.querySelectorAll('.bcell.own-a').length,
      rolled: document.getElementById('dice').textContent,
      msg: document.getElementById('msg').textContent,
      sysOn: document.getElementById('sysbox').classList.contains('on'),
      peekHidden: document.getElementById('peek').hidden
    })`);
    rounds.push(after);
    if (r === 0) await p.shot('029-r1');
    if (!after.peekHidden) break;
  }

  chk(rounds.length >= 4, '连续推进了 ' + rounds.length + ' 个回合', JSON.stringify(rounds.map((x) => x.round + ':' + x.pMoney + '/' + x.aMoney)));
  chk(rounds[0].ownP === 1 && rounds[0].ownA === 1 && rounds[0].pMoney === '¥1360' && rounds[0].aMoney === '¥880',
    '第 1 回合：我买下煎饼摊（¥1360），对手买下旧书店（¥880）', JSON.stringify(rounds[0]));
  chk(buys === 4, '整局一共买下 4 块地', String(buys));
  const last = rounds[rounds.length - 1];
  chk(last.ownP === 4 && last.ownA === 1, '结束时我持有 4 块地、对手 1 块', JSON.stringify({ ownP: last.ownP, ownA: last.ownA }));
  const prices = rounds.map((x) => x.pMoney + '|' + x.aMoney);
  chk(prices[1] === '¥1180|¥655' && prices[2] === '¥1300|¥505' && prices[3] === '¥1380|¥405' && prices[4] === '¥1230|¥405',
    '租金与机会卡都按固定剧本结算', prices.join(' → '));
  chk(last.pMoney === '¥870' && last.aMoney === '-¥20', '第 7 回合：对手余额变成 -¥20，我剩 ¥870', JSON.stringify({ p: last.pMoney, a: last.aMoney }));
  const logText = await p.evaluate(`document.getElementById('log').textContent`);
  chk(logText.indexOf('对手 余额 -¥20 · 破产') >= 0, '过程记录里写着：对手余额 -¥20 · 破产', logText.slice(-90));

  // 破产后的系统面板
  await waitEval(p, `document.getElementById('sysbox').classList.contains('on') && !document.getElementById('peek').hidden`, 4000);
  const over = await p.evaluate(`({
    sysOn: document.getElementById('sysbox').classList.contains('on'),
    sysText: document.getElementById('sysbox').textContent,
    msg: document.getElementById('msg').textContent,
    peekHidden: document.getElementById('peek').hidden,
    peekText: document.getElementById('peek').textContent,
    rollDisabled: document.getElementById('roll').disabled,
    over: document.getElementById('overlay').classList.contains('on'),
    aMoney: document.getElementById('aMoney').textContent
  })`);
  chk(over.sysOn && over.sysText.indexOf('陪玩账号') >= 0 && over.sysText.indexOf('-¥20') >= 0, '破产后出现账号面板：系统托管 · 陪玩账号、余额 -¥20', over.sysText);
  chk(over.msg.indexOf('账号') >= 0 && over.msg.indexOf('数据') < 0, '文案揭示：对手是一个账号', over.msg);
  chk(!over.peekHidden && over.peekText.indexOf('看看赢到了什么') >= 0 && over.rollDisabled && !over.over, '出现「看看赢到了什么」，骰子锁住，结局尚未打开', JSON.stringify({ peekText: over.peekText, over: over.over }));
  await p.shot('029-over');

  await p.evaluate(`document.getElementById('peek').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    card: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.indexOf('你赢的是一段数据') >= 0, '点「看看赢到了什么」→ 结局「你赢的是一段数据。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(String(end.stored).indexOf('FRAG-29') >= 0 && end.card.indexOf('FRAG-29') >= 0, '结局写入并显示 FRAG-29', String(end.stored));
  await p.shot('029-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 029');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
