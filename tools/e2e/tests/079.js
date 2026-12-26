// 079 质数猎人：点 1 被拒、点 25 提示 5×5 → 点齐 10 个质数 → 1 蹦出来「还有我呢？」→ 点 1 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/079-prime-hunt/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    nums: document.querySelectorAll('.num').length,
    found: document.getElementById('found').textContent,
    miss: document.getElementById('miss').textContent,
    oneIsOne: document.querySelector('.num[data-n="1"]').classList.contains('one'),
    alive: document.querySelectorAll('.num.alive').length,
    bubbleText: document.querySelector('.num[data-n="1"] .bubble').textContent,
    bubbleShown: getComputedStyle(document.querySelector('.num[data-n="1"] .bubble')).display !== 'none',
    state: document.getElementById('state').textContent
  })`);
  chk(init.nums === 30 && init.found === '0' && init.miss === '0' && init.oneIsOne && init.alive === 0 && !init.bubbleShown,
    '开局：30 张数字卡、1 缩在角落、没有气泡', JSON.stringify(init));
  chk(init.bubbleText === '还有我呢？' && init.state === '搜捕中', '结局气泡文案已就位、状态「搜捕中」', init.bubbleText + ' / ' + init.state);
  await p.shot('079-start');

  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const card = (n) => document.querySelector('.num[data-n="' + n + '"]');
    const snap = () => ({
      found: document.getElementById('found').textContent,
      miss: document.getElementById('miss').textContent,
      say: document.getElementById('say').textContent,
      alive: document.querySelectorAll('.num.alive').length,
      state: document.getElementById('state').textContent
    });
    const out = {};

    // 先点 1：还没轮到它
    card(1).click(); await wait(30); out.oneEarly = snap();
    // 点 25：不是质数（不判死，只闪红）
    card(25).click(); await wait(30); out.comp1 = snap();
    card(9).click(); await wait(30); out.comp2 = snap();

    // 逐个点质数
    const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29];
    out.steps = [];
    for (let i = 0; i < primes.length; i++) {
      if (i === 9) { out.beforeLast = snap(); }
      card(primes[i]).click(); await wait(30);
      out.steps.push({ n: primes[i], found: document.getElementById('found').textContent, alive: document.querySelectorAll('.num.alive').length });
      if (i === 0) { card(2).click(); await wait(20); out.repeat2 = snap(); }
    }
    out.afterAll = snap();
    out.afterAll.bubbleShown = getComputedStyle(document.querySelector('.num[data-n="1"] .bubble')).display !== 'none';
    out.afterAll.oneAlive = card(1).classList.contains('alive');
    out.afterAll.missed = document.querySelectorAll('.num.found').length;
    return out;
  })()`);

  chk(res.oneEarly.found === '0' && res.oneEarly.alive === 0 && res.oneEarly.say.includes('还没到'), '开局点 1：被拒绝（「还没到我呢」）', res.oneEarly.say);
  chk(res.comp1.found === '0' && res.comp1.miss === '1' && res.comp1.say.includes('25 = 5 × 5'), '点 25：闪红并给出 25 = 5 × 5 的说明', res.comp1.say);
  chk(res.comp2.found === '0' && res.comp2.miss === '2' && res.comp2.say.includes('9 = 3 × 3'), '点 9：提示 9 = 3 × 3，不判死', res.comp2.say);
  chk(res.steps[0].found === '1' && res.repeat2.found === '1', '点质数 2 计数 +1，重复点不重复计数', JSON.stringify({ first: res.steps[0].found, repeat: res.repeat2.found }));
  chk(res.beforeLast.found === '9' && res.beforeLast.alive === 0, '找到 9 个质数时 1 还没动', JSON.stringify({ found: res.beforeLast.found, alive: res.beforeLast.alive }));
  chk(res.afterAll.found === '10' && res.afterAll.missed === 10, '10 个质数全部找到（10 张卡变绿）', JSON.stringify({ found: res.afterAll.found, missed: res.afterAll.missed }));
  chk(res.afterAll.alive === 1 && res.afterAll.oneAlive && res.afterAll.bubbleShown, '找齐后数字 1 蹦出来，显示气泡「还有我呢？」', JSON.stringify({ alive: res.afterAll.alive, bubbleShown: res.afterAll.bubbleShown }));
  chk(res.afterAll.say.includes('还有我呢'), '提示「右下角有个数字忽然蹦了起来」', res.afterAll.say);
  await p.shot('079-ten');

  await p.evaluate(`document.querySelector('.num[data-n="1"]').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag'),
    state: document.getElementById('state').textContent
  })`);
  chk(end.over && end.title === '1 既不是质数也不是合数，它等了很久了。', '点 1 → 结局「1 既不是质数也不是合数，它等了很久了。」', JSON.stringify(end));
  chk(String(end.stored).includes('FRAG-79'), '结局写入 FRAG-79', String(end.stored));
  await p.shot('079-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 079');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
