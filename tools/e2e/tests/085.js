// 085 大转盘抽奖 · 再来十次：前 9 次停「谢谢参与」，第 10 次停「再来 10 次」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/085-wheel-luck/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`(function(){
    var labs = document.querySelectorAll('#wheel .lab span');
    var names = [];
    for (var i = 0; i < labs.length; i++) names.push(labs[i].textContent);
    return {
      labels: names.length,
      hotIndex: names.indexOf('再来 10 次'),
      thanks: names.filter(function (t) { return t === '谢谢参与'; }).length,
      redpack: names.indexOf('1 元红包'),
      count: document.getElementById('count').textContent,
      landed: document.getElementById('wheel').dataset.landed,
      disabled: document.getElementById('spin').disabled
    };
  })()`);
  chk(init.labels === 8 && init.thanks === 6 && init.hotIndex === 6 && init.redpack === 2, '转盘 8 格：6 个「谢谢参与」+ 1 个「1 元红包」+ 1 个「再来 10 次」', JSON.stringify(init));
  chk(init.count === '0' && init.landed === '' && !init.disabled, '初始：0 次、未停格、按钮可点', JSON.stringify(init));
  await p.shot('085-start');

  // 第 1 次：转发一下，确认指针停在「谢谢参与」
  const first = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var btn = document.getElementById('spin');
    btn.click();
    var busySeen = btn.disabled;
    for (var k = 0; k < 200 && btn.disabled; k++) await wait(5);
    var out = {
      busySeen: busySeen,
      count: document.getElementById('count').textContent,
      landed: document.getElementById('wheel').dataset.landed,
      sector: document.getElementById('wheel').dataset.sector,
      msg: document.getElementById('msg').textContent,
      rows: document.querySelectorAll('#log .row').length,
      left: document.getElementById('left').textContent
    };
    window.setTimeout = st;
    return out;
  })()`);
  chk(first.busySeen && first.count === '1', '点「抽奖」后按钮进入旋转锁定，次数 +1', JSON.stringify(first));
  chk(first.landed === '谢谢参与' && first.sector === '0' && first.msg.indexOf('谢谢参与') >= 0, '第 1 次停在「谢谢参与」', first.msg);
  chk(first.rows === 1 && first.left === '9', '记录新增一条，剩余次数 9', JSON.stringify(first));
  await p.shot('085-first');

  // 第 2–10 次：压缩计时器一路抽到底
  const rest = await p.evaluate(`(async function(){
    var st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    var wait = function (ms) { return new Promise(function (r) { st(r, ms); }); };
    var btn = document.getElementById('spin');
    var res = [];
    for (var i = 0; i < 9; i++) {
      btn.click();
      for (var k = 0; k < 300 && btn.disabled; k++) await wait(5);
      res.push({
        count: document.getElementById('count').textContent,
        landed: document.getElementById('wheel').dataset.landed,
        msg: document.getElementById('msg').textContent
      });
    }
    for (var j = 0; j < 200 && !document.getElementById('overlay').classList.contains('on'); j++) await wait(10);
    var out = {
      res: res,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      won: document.getElementById('won').textContent,
      rows: document.querySelectorAll('#log .row').length,
      left: document.getElementById('left').textContent
    };
    window.setTimeout = st;
    return out;
  })()`);
  const nine = rest.res.slice(0, 8);
  chk(nine.every((r) => r.landed === '谢谢参与' && r.msg.indexOf('谢谢参与') >= 0), '第 2–9 次全部停在「谢谢参与」', JSON.stringify(nine.map((r) => r.landed)));
  chk(nine.every((r, i) => r.count === String(i + 2)), '次数依次累加到 9', JSON.stringify(nine.map((r) => r.count)));
  const tenth = rest.res[8];
  chk(tenth.count === '10' && tenth.landed === '再来 10 次', '第 10 次停在「再来 10 次」', JSON.stringify(tenth));
  chk(tenth.msg === '恭喜！您抽中了：再来十次。', '提示「恭喜！您抽中了：再来十次。」', tenth.msg);
  chk(rest.rows === 10, '记录共 10 条', String(rest.rows));
  chk(rest.won.indexOf('再来') >= 0 && rest.left === '10', '奖品显示「再来 10 次」，剩余次数又变回 10', rest.won + ' / ' + rest.left);
  chk(rest.over && rest.title.indexOf('再来十次') >= 0, '结局出现：标题「再来十次。」', rest.title);
  chk(String(rest.stored).indexOf('FRAG-85') >= 0, '结局写入 FRAG-85', String(rest.stored));
  await p.shot('085-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 085');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
