// 089 汉堡狂热 · 第 6 单不要你：按订单叠 5 单并出餐 → 第 6 单写着「不要你」→ 出餐 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/089-burger-maker/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`(function(){
    var chips = [].slice.call(document.querySelectorAll('#orderList .chip'));
    return {
      order: document.getElementById('orderList').dataset.order,
      chips: chips.map(function (c) { return c.dataset.kind; }).join(','),
      chipN: chips.length,
      orderNo: document.getElementById('orderNo').textContent,
      orderName: document.getElementById('orderName').textContent,
      orderStat: document.getElementById('orderStat').textContent,
      note: document.getElementById('orderNote').textContent,
      stackN: document.querySelectorAll('#stack .layer').length,
      next: [].slice.call(document.querySelectorAll('.ing.next')).map(function (b) { return b.dataset.kind; }).join(','),
      undoDisabled: document.getElementById('undo').disabled,
      serveDisabled: document.getElementById('serve').disabled,
      done: document.getElementById('done').textContent,
      money: document.getElementById('money').textContent,
      ings: document.querySelectorAll('.ing').length
    };
  })()`);
  chk(init.order === 'bun,meat,bun' && init.chipN === 3 && init.chips === 'bun,meat,bun', '第 1 单订单：面包 → 肉饼 → 面包', JSON.stringify(init));
  chk(init.orderNo === '#1' && init.orderStat === '1 / 6' && init.orderName === '经典小牛堡' && init.note.indexOf('面包 → 肉饼 → 面包') >= 0, '订单卡片显示单号、菜名与配料顺序', JSON.stringify(init));
  chk(init.stackN === 0 && init.next === 'bun' && init.undoDisabled && !init.serveDisabled && init.ings === 6, '初始：空托盘、高亮第一层「面包」、6 种食材、出餐可用', JSON.stringify(init));
  chk(init.done === '0' && init.money === '¥0', '初始：已出餐 0、营业额 ¥0', init.done + ' / ' + init.money);
  await p.shot('089-start');

  // 叠错 → 出餐失败；撤销一层；空盘出餐被拦
  const fail = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var ing = function (k) { document.getElementById('ing-' + k).click(); };
    var out = {};
    ing('bun');
    out.next1 = [].slice.call(document.querySelectorAll('.ing.next')).map(function (b) { return b.dataset.kind; }).join(',');
    out.chipDone1 = document.querySelectorAll('#orderList .chip.done').length;
    ing('onion');
    out.next2 = [].slice.call(document.querySelectorAll('.ing.next')).map(function (b) { return b.dataset.kind; }).join(',');
    out.layers1 = [].slice.call(document.querySelectorAll('#stack .layer')).map(function (l) { return l.dataset.kind; }).join(',');
    document.getElementById('undo').click();
    out.layers2 = [].slice.call(document.querySelectorAll('#stack .layer')).map(function (l) { return l.dataset.kind; }).join(',');
    out.undoDisabledAfter1 = document.getElementById('undo').disabled;
    document.getElementById('serve').click();
    out.servedMsg = document.getElementById('msg').textContent;
    await wait(50);
    out.afterFail = {
      stackN: document.querySelectorAll('#stack .layer').length,
      done: document.getElementById('done').textContent,
      money: document.getElementById('money').textContent,
      order: document.getElementById('orderList').dataset.order
    };
    out.logText = [].slice.call(document.querySelectorAll('#log .row .what')).map(function (e) { return e.textContent; }).join(' | ');
    window.setTimeout = st;
    return out;
  })()`);
  chk(fail.next1 === 'meat' && fail.chipDone1 === 1, '放对第一层后：下一层高亮「肉饼」，订单第一格打勾', JSON.stringify(fail));
  chk(fail.layers1 === 'bun,onion' && fail.next2 === '' && fail.layers2 === 'bun' && fail.undoDisabledAfter1 === false, '可叠任意食材（可叠错）、「撤销一层」去掉最上层', JSON.stringify(fail));
  chk(fail.servedMsg.indexOf('出餐失败') >= 0 && fail.servedMsg.indexOf('订单要「面包 → 肉饼 → 面包」') >= 0 && fail.servedMsg.indexOf('你做成了「面包」') >= 0, '缺料出餐 → 提示出餐失败并对比订单与成品', fail.servedMsg);
  chk(fail.afterFail.stackN === 0 && fail.afterFail.done === '0' && fail.afterFail.money === '¥0' && fail.afterFail.order === 'bun,meat,bun', '出餐失败：托盘清空、不计入完成、订单不变', JSON.stringify(fail.afterFail));
  chk(fail.logText.indexOf('出餐失败') >= 0, '失败记录写入日志', fail.logText);
  await p.shot('089-fail');

  // 机器人：读订单 → 依次点食材 → 出餐，连做 5 单 → 第 6 单「不要你」
  const run = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    async function waitFor(fn, max) { for (var k = 0; k < (max || 800); k++) { if (fn()) return true; await wait(3); } return false; }
    var out = { orders: [] };
    for (var n = 1; n <= 5; n++) {
      var kinds = document.getElementById('orderList').dataset.order.split(',');
      for (var i = 0; i < kinds.length; i++) document.getElementById('ing-' + kinds[i]).click();
      var stacked = [].slice.call(document.querySelectorAll('#stack .layer')).map(function (l) { return l.dataset.kind; }).join(',');
      document.getElementById('serve').click();
      var okMsg = document.getElementById('msg').textContent;
      var advanced = await waitFor(function () {
        return document.getElementById('orderStat').textContent === ((n + 1) + ' / 6') && !document.getElementById('serve').disabled;
      });
      out.orders.push({
        n: n,
        kinds: kinds.join(','),
        stacked: stacked,
        okMsg: okMsg,
        advanced: advanced,
        done: document.getElementById('done').textContent,
        money: document.getElementById('money').textContent,
        orderNo: document.getElementById('orderNo').textContent,
        orderName: document.getElementById('orderName').textContent
      });
    }
    var list = document.getElementById('orderList');
    out.sixth = {
      order: list.dataset.order,
      voidText: (list.querySelector('.void') || {}).textContent || '',
      orderNo: document.getElementById('orderNo').textContent,
      orderName: document.getElementById('orderName').textContent,
      orderStat: document.getElementById('orderStat').textContent,
      note: document.getElementById('orderNote').textContent,
      msg: document.getElementById('msg').textContent,
      chips: list.querySelectorAll('.chip').length,
      stackN: document.querySelectorAll('#stack .layer').length,
      log: [].slice.call(document.querySelectorAll('#log .row .what')).map(function (e) { return e.textContent; }).join(' | ')
    };
    // 第 6 单点食材：放不上去
    document.getElementById('ing-bun').click();
    out.sixth.afterIngMsg = document.getElementById('msg').textContent;
    out.sixth.afterIngStack = document.querySelectorAll('#stack .layer').length;
    out.sixth.afterIngNext = [].slice.call(document.querySelectorAll('.ing.next')).length;
    window.setTimeout = st;
    return out;
  })()`);

  const expectKinds = ['bun,meat,bun', 'bun,meat,cheese,meat,bun', 'bun,lettuce,tomato,lettuce,bun', 'bun,meat,onion,cheese,tomato,bun', 'bun,lettuce,meat,cheese,onion,bun'];
  const expectMoney = ['¥12', '¥30', '¥44', '¥68', '¥94'];
  run.orders.forEach((o, i) => {
    chk(o.kinds === expectKinds[i] && o.stacked === expectKinds[i], '第 ' + (i + 1) + ' 单订单与叠料一致（' + expectKinds[i] + '）', o.stacked);
    chk(o.okMsg.indexOf('出餐成功') >= 0 && o.advanced, '第 ' + (i + 1) + ' 单出餐成功并自动进入下一单', o.okMsg);
    chk(o.done === String(i + 1) && o.money === expectMoney[i], '第 ' + (i + 1) + ' 单结算：已完成 ' + (i + 1) + '、营业额 ' + expectMoney[i], o.done + ' / ' + o.money);
  });
  chk(run.orders[4].orderNo === '#6' && run.orders[4].orderName === '不要你', '第 5 单做完后自动出现第 6 单「不要你」', run.orders[4].orderNo + ' ' + run.orders[4].orderName);
  chk(run.sixth.order === 'none' && run.sixth.voidText === '不要你' && run.sixth.chips === 0 && run.sixth.orderStat === '6 / 6', '第 6 单订单卡：没有配料，只写着「不要你」', JSON.stringify(run.sixth));
  chk(run.sixth.note.indexOf('不要你') >= 0 && run.sixth.msg.indexOf('不要你') >= 0 && run.sixth.stackN === 0, '第 6 单备注与提示都写着「不要你」，托盘为空', run.sixth.note);
  chk(run.sixth.log.indexOf('出餐失败') >= 0 && run.sixth.log.indexOf('不要你') >= 0, '日志含失败记录与第 6 单', run.sixth.log);
  chk(run.sixth.afterIngMsg.indexOf('不要你') >= 0 && run.sixth.afterIngStack === 0 && run.sixth.afterIngNext === 0, '第 6 单点食材：放不上去，滑回托盘外', run.sixth.afterIngMsg);
  await p.shot('089-order6');

  // 第 6 单点出餐 → 结局
  const endRun = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    document.getElementById('serve').click();
    var midMsg = document.getElementById('msg').textContent;
    for (var k = 0; k < 600 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(3);
    window.setTimeout = st;
    return {
      midMsg: midMsg,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      done: document.getElementById('done').textContent,
      money: document.getElementById('money').textContent
    };
  })()`);
  chk(endRun.midMsg.indexOf('空盘') >= 0 && endRun.midMsg.indexOf('不要你') >= 0, '第 6 单出餐：推出一个空盘子', endRun.midMsg);
  chk(endRun.over && endRun.title.indexOf('不要你') >= 0, '结局出现：标题「第 6 单，不要你。」', endRun.title);
  chk(String(endRun.stored).indexOf('FRAG-89') >= 0, '结局写入 FRAG-89', String(endRun.stored));
  chk(endRun.done === '5' && endRun.money === '¥94', '结局时：5 单完成、营业额 ¥94', endRun.done + ' / ' + endRun.money);
  await p.shot('089-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 089');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
