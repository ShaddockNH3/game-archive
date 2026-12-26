// 047 深夜电台：在 88–108 之间调频，找出 5 个隐藏频点（99.5–99.9）听完 5 段广播 → 主播问「你叫什么？」→ 回答/拔电源 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/047-radio-night/index.html', 1100, 920);
  await sleep(300);
  await p.shot('047-start');

  const init = await p.evaluate(`({
    freq: document.getElementById('freqTxt').textContent,
    range: document.getElementById('tune').value,
    found: document.getElementById('foundTxt').textContent,
    say: document.getElementById('say').textContent,
    opts: document.getElementById('opts').classList.contains('on'),
    dots: document.querySelectorAll('#dots i.done').length
  })`);
  chk(init.freq === '88.0' && init.range === '88' && init.found === '今晚收到 0 / 5 段' && init.say.indexOf('沙') >= 0 && !init.opts, '初始：88.0 MHz、0 / 5 段、只有沙沙声', JSON.stringify(init));

  // ◀ ▶ 按钮微调 0.1
  const step = await p.evaluate(`(function () {
    document.getElementById('nextBtn').click();
    document.getElementById('nextBtn').click();
    document.getElementById('prevBtn').click();
    return { freq: document.getElementById('freqTxt').textContent, range: document.getElementById('tune').value };
  })()`);
  chk(step.freq === '88.1' && step.range === '88.1', '▶ ▶ ◀ 微调：88.0 → 88.1', JSON.stringify(step));

  // 普通频点 92.3：只有沙沙声，不计数
  const plain = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var r = document.getElementById('tune');
    r.value = '92.3';
    r.dispatchEvent(new Event('input', { bubbles: true }));
    for (var k = 0; k < 100 && document.getElementById('say').getAttribute('data-freq') !== '92.3'; k++) await wait(20);
    return {
      freq: document.getElementById('freqTxt').textContent,
      say: document.getElementById('say').textContent,
      cls: document.getElementById('say').className,
      found: document.getElementById('foundTxt').textContent
    };
  })()`);
  chk(plain.freq === '92.3' && plain.cls.indexOf('static') >= 0 && plain.found === '今晚收到 0 / 5 段', '调到 92.3：只有沙沙声，不计数', JSON.stringify({ say: plain.say, found: plain.found }));

  // 依次调到 5 个隐藏频点
  const tune = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var r = document.getElementById('tune');
    var freqs = ['99.5', '99.6', '99.7', '99.8', '99.9'];
    var log = [];
    for (var i = 0; i < freqs.length; i++) {
      r.value = freqs[i];
      r.dispatchEvent(new Event('input', { bubbles: true }));
      for (var k = 0; k < 100 && document.getElementById('say').getAttribute('data-freq') !== freqs[i]; k++) await wait(20);
      log.push({
        f: freqs[i],
        got: document.getElementById('say').getAttribute('data-freq'),
        text: document.getElementById('say').textContent.slice(0, 26),
        found: document.getElementById('foundTxt').textContent,
        dots: document.querySelectorAll('#dots i.done').length,
        sayCls: document.getElementById('say').className
      });
    }
    // 等主播发问
    for (var k2 = 0; k2 < 200 && !document.getElementById('opts').classList.contains('on'); k2++) await wait(25);
    return {
      log: log,
      opts: document.getElementById('opts').classList.contains('on'),
      say: document.getElementById('say').textContent,
      sayCls: document.getElementById('say').className,
      chips: document.getElementById('chips').textContent,
      disabled: document.getElementById('tune').disabled,
      overlay: document.getElementById('overlay').classList.contains('on'),
      logTxt: document.getElementById('log').textContent
    };
  })()`);
  chk(tune.log.length === 5 && tune.log.every((x, i) => x.got === x.f && x.dots === i + 1 && x.sayCls.indexOf('station') >= 0), '5 个隐藏频点各触发一段广播并逐一计数', JSON.stringify(tune.log.map((x) => x.f + '→' + x.dots)));
  chk(tune.log[0].text.indexOf('深夜交通') >= 0 && tune.log[4].text.indexOf('广告时间') >= 0, '广播内容各不相同（99.5 深夜交通 … 99.9 广告时间）', tune.log[0].text);
  chk(!tune.overlay && tune.opts, '第 5 段播完后主播发问，出现两个回答选项', JSON.stringify({ opts: tune.opts, overlay: tune.overlay }));
  chk(tune.say.indexOf('你一直在听') >= 0 && tune.say.indexOf('你叫什么') >= 0 && tune.sayCls.indexOf('host') >= 0, '主播台词：「你一直在听。那我也该问一句：你叫什么？」', tune.say);
  chk(tune.disabled && tune.chips.indexOf('全部 5 段') >= 0, '频点锁定（调谐禁用），状态显示已收齐 5 段', tune.chips);
  await p.shot('047-prompt');

  // 回答「我叫……」
  await p.evaluate(`document.getElementById('ansName').click()`);
  const end = await p.evaluate(`(async function () {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    for (var k = 0; k < 200 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(30);
    return {
      on: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      desc: document.getElementById('endDesc').textContent,
      frag: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(end.on && end.title === '你叫什么？', '回答后出现结局「你叫什么？」', end.title);
  chk(end.desc.indexOf('自己的名字') >= 0 && end.desc.indexOf('频率表') >= 0 && end.desc.indexOf('00:40') >= 0, '结局文案：报上名字后频率表多出一个频点', end.desc.slice(0, 30));
  chk(String(end.frag).includes('FRAG-47'), '写入 FRAG-47', String(end.frag));
  await p.shot('047-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 047');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
