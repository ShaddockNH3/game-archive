// 083 拔河：对面没人：AI 回拉 → 狂点「拉！」约 10 次赢 → 幕布拉开露出树 → 点树 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/083-tug-of-war/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    won: document.getElementById('stage').classList.contains('won'),
    treeHidden: document.getElementById('tree').hidden,
    pullDisabled: document.getElementById('pull').disabled,
    state: document.getElementById('state').textContent,
    adv: document.getElementById('adv').textContent,
    knotLeft: parseFloat(document.getElementById('knot').style.left),
    curtain: getComputedStyle(document.getElementById('curtain')).transform,
    adText: document.querySelector('.adv').textContent
  })`);
  chk(!init.won && init.treeHidden && !init.pullDisabled && init.state === '开拉', '开局：尚未获胜、树隐藏、「拉！」可用', JSON.stringify({ won: init.won, treeHidden: init.treeHidden, pullDisabled: init.pullDisabled, state: init.state }));
  chk(init.knotLeft > 30 && init.knotLeft <= 41.5 && init.adv === '0', '开局：绳结在中间附近（约 41%）', String(init.knotLeft));
  await p.shot('083-start');

  const res = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const stage = document.getElementById('stage');
    const left = () => parseFloat(document.getElementById('knot').style.left);
    const out = {};

    // 「跳过广告」是假的
    document.getElementById('skip').click(); await wait(20);
    out.skipSay = document.getElementById('say').textContent;
    out.skipStillOpen = !document.getElementById('overlay').classList.contains('on');

    // 不点就看着：AI 会把绳子往回拉
    const a0 = left();
    await wait(700);
    const a1 = left();
    out.drift = { a0, a1 };

    // 狂点「拉！」直到赢
    let clicks = 0;
    for (let i = 0; i < 80 && !stage.classList.contains('won'); i++) {
      document.getElementById('pull').click();
      clicks++;
      await wait(25);
    }
    out.clicks = clicks;
    out.won = stage.classList.contains('won');
    out.pullDisabled = document.getElementById('pull').disabled;
    out.pullText = document.getElementById('pull').textContent;
    out.treeHidden = document.getElementById('tree').hidden;
    out.state = document.getElementById('state').textContent;
    out.say = document.getElementById('say').textContent;
    out.knotLeft = left();
    out.adv = document.getElementById('adv').textContent;
    out.behindVis = getComputedStyle(document.querySelector('.behind')).visibility;
    return out;
  })()`);

  chk(res.skipSay.includes('不能跳过') && res.skipStillOpen, '「跳过广告」是假的：提示广告不能跳过', res.skipSay);
  chk(res.drift.a1 < res.drift.a0 - 0.5, '不点的时候，AI 对面按固定速度把绳结往回拉', JSON.stringify(res.drift));
  chk(res.won && res.clicks >= 8 && res.clicks <= 22, '狂点「拉！」约 10 次后获胜', 'clicks=' + res.clicks);
  chk(res.pullDisabled && res.pullText.includes('赢') && res.state === '赢了', '获胜后按钮禁用、状态「赢了」', JSON.stringify({ pullDisabled: res.pullDisabled, state: res.state }));
  chk(res.knotLeft >= 61 && res.adv === '100', '绳结被拉到幕布边（≥61%，优势 100%）', JSON.stringify({ knotLeft: res.knotLeft, adv: res.adv }));
  chk(res.treeHidden === false && res.behindVis === 'visible' && res.say.includes('对面一点动静都没有'), '幕布后露出树按钮，提示对面没动静', res.say);

  await sleep(1000);
  await p.shot('083-won');

  // 幕布确实拉开了
  const curtain = await p.evaluate(`({
    transform: getComputedStyle(document.getElementById('curtain')).transform,
    treeText: document.getElementById('tree').textContent,
    nobody: document.querySelector('.nobody').textContent
  })`);
  chk(/matrix\(1, 0, 0, 1, [\d.]+, 0\)/.test(curtain.transform) && parseFloat(curtain.transform.split(',')[4]) > 100, '幕布已滑开（translateX > 100px）', curtain.transform);
  chk(curtain.treeText.includes('看看绳子那头') && curtain.nobody === '对面没有人。', '幕布后写着「对面没有人。」并有可点的树', JSON.stringify(curtain));

  await p.evaluate(`document.getElementById('tree').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title === '你赢了。对面一直绑在树上。', '点树 → 结局「你赢了。对面一直绑在树上。」', JSON.stringify(end));
  chk(String(end.stored).includes('FRAG-83'), '结局写入 FRAG-83', String(end.stored));
  await p.shot('083-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 083');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
