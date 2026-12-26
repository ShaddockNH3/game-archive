// 108 许愿蜡烛 · 让我走：许愿 3 轮（吃不完的蛋糕 / 永远开心 / 再长高一点，依次吹灭 3 根）→ 第 4 次只接「让我走」→ 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/108-cake-wish/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    candles: document.querySelectorAll('.candle').length,
    lit: document.getElementById('lit').textContent,
    wishes: document.getElementById('wishes').textContent,
    wish: document.getElementById('wish').textContent,
    popOn: document.getElementById('wishPop').classList.contains('on'),
    goHidden: document.getElementById('wish-go').hidden,
    out: document.querySelectorAll('.candle.out').length
  })`);
  chk(init.candles === 4 && init.lit === '4' && init.wishes === '0' && init.out === 0, '初始：4 根蜡烛全亮，已许愿 0', JSON.stringify(init));
  chk(!init.popOn && init.goHidden && init.wish === '许 愿', '初始：许愿弹窗未打开，「让我走」未出现', JSON.stringify({ popOn: init.popOn, goHidden: init.goHidden }));
  await p.shot('108-start');

  // 第 1 个愿望：吃不完的蛋糕
  await p.evaluate(`document.getElementById('wish').click()`);
  await sleep(150);
  const pop1 = await p.evaluate(`({
    on: document.getElementById('wishPop').classList.contains('on'),
    no: document.getElementById('popNo').textContent,
    enabled: document.querySelectorAll('#opts .opt:not([hidden]):not(:disabled)').length,
    goHidden: document.getElementById('wish-go').hidden,
    labels: Array.from(document.querySelectorAll('#opts .opt:not([hidden]) b')).map(b => b.textContent).join('|')
  })`);
  chk(pop1.on && pop1.no === '第 1 个愿望' && pop1.enabled === 3 && pop1.goHidden, '点「许愿」弹出第 1 个愿望，3 个普通选项，「让我走」未出现', JSON.stringify(pop1));
  chk(pop1.labels === '吃不完的蛋糕|永远开心|再长高一点', '三个愿望选项齐全', pop1.labels);
  await p.shot('108-pop');

  await p.evaluate(`document.querySelector('.opt[data-id="cake"]').click()`);
  await sleep(200);
  const w1 = await p.evaluate(`({
    on: document.getElementById('wishPop').classList.contains('on'),
    wishes: document.getElementById('wishes').textContent,
    lit: document.getElementById('lit').textContent,
    out: document.querySelectorAll('.candle.out').length,
    outIdxs: Array.from(document.querySelectorAll('.candle')).map((c, i) => c.classList.contains('out') ? i : -1).filter(i => i >= 0),
    say: document.getElementById('say').textContent,
    chips: Array.from(document.querySelectorAll('#fx .chip')).map(c => c.textContent).join('|'),
    cake: document.getElementById('stage').classList.contains('cake1'),
    wish: document.getElementById('wish').textContent,
    over: document.getElementById('overlay').classList.contains('on')
  })`);
  chk(!w1.on && w1.wishes === '1' && w1.lit === '3' && w1.out === 1 && w1.outIdxs.join(',') === '0', '许完第 1 个愿：弹窗关闭，第 1 根蜡烛灭，剩 3 根亮着', JSON.stringify({ wishes: w1.wishes, lit: w1.lit, outIdxs: w1.outIdxs }));
  chk(w1.say.includes('吃不完的蛋糕') && w1.say.includes('自己长回来') && w1.chips.includes('吃不完的蛋糕') && w1.cake, '「吃不完的蛋糕」被完美实现（文案 + 蛋糕变大 + 效果标签）', w1.say);
  chk(w1.wish === '再许一个愿' && !w1.over, '主按钮变为「再许一个愿」，未提前结局', w1.wish);

  // 第 2、3 个愿望：永远开心、再长高一点（压缩计时器让烟与收尾动画快点走）
  const next2 = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const out = [];
    for (const id of ['happy', 'tall']) {
      document.getElementById('wish').click();
      await wait(15);
      const pop = {
        no: document.getElementById('popNo').textContent,
        goHidden: document.getElementById('wish-go').hidden,
        enabled: document.querySelectorAll('#opts .opt:not([hidden]):not(:disabled)').length
      };
      document.querySelector('.opt[data-id="' + id + '"]').click();
      await wait(30);
      out.push({
        pop,
        wishes: document.getElementById('wishes').textContent,
        lit: document.getElementById('lit').textContent,
        out: document.querySelectorAll('.candle.out').length,
        say: document.getElementById('say').textContent,
        chips: Array.from(document.querySelectorAll('#fx .chip')).map(c => c.textContent).join('|'),
        wish: document.getElementById('wish').textContent,
        fx: document.getElementById('stage').className,
        hammer: document.getElementById('stage').classList.contains('tall' + document.querySelectorAll('#fx .chip').length)
      });
    }
    return out;
  })()`);
  chk(next2[0].pop.no === '第 2 个愿望' && next2[0].pop.goHidden && next2[0].wishes === '2' && next2[0].lit === '2' && next2[0].out === 2, '第 2 个愿（永远开心）：吹灭第 2 根，剩 2 根', JSON.stringify({ wishes: next2[0].wishes, lit: next2[0].lit }));
  chk(next2[0].say.includes('永远开心') && next2[0].chips.includes('永远开心'), '「永远开心」被完美实现', next2[0].say);
  chk(next2[1].pop.no === '第 3 个愿望' && next2[1].wishes === '3' && next2[1].lit === '1' && next2[1].out === 3, '第 3 个愿（再长高一点）：吹灭第 3 根，只剩 1 根', JSON.stringify({ wishes: next2[1].wishes, lit: next2[1].lit }));
  chk(next2[1].say.includes('再长高一点') && next2[1].wish === '许最后一个愿' && next2[1].fx.includes('tall'), '「再长高一点」实现，蜡烛变高，按钮变「许最后一个愿」', next2[1].say);
  await p.shot('108-mid');

  // 第 4 次：普通愿望全部锁死，只出现「让我走」
  const fourth = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    document.getElementById('wish').click();
    await wait(20);
    const opts = Array.from(document.querySelectorAll('#opts .opt:not([hidden])'));
    return {
      on: document.getElementById('wishPop').classList.contains('on'),
      no: document.getElementById('popNo').textContent,
      title: document.getElementById('popTitle').textContent,
      opts: opts.map(o => (o.dataset.id || o.id) + ':' + (o.disabled ? 'off' : 'on')).join(' '),
      goHidden: document.getElementById('wish-go').hidden,
      goDisabled: document.getElementById('wish-go').disabled,
      goText: document.getElementById('wish-go').innerText.replace(/\\s+/g, ' ').trim()
    };
  })()`);
  chk(fourth.on && fourth.no === '第 4 个愿望' && fourth.title.includes('最后一根'), '第 4 次许愿：只剩最后一根蜡烛', JSON.stringify({ no: fourth.no, title: fourth.title }));
  chk(fourth.opts === 'cake:off happy:off tall:off go:on' && !fourth.goHidden && !fourth.goDisabled, '前三个愿望已失效，只有「让我走」可选', fourth.opts);
  chk(fourth.goText.includes('让我走'), '出现「让我走」按钮', fourth.goText);
  await sleep(320);
  await p.shot('108-fourth');

  // 选「让我走」→ 第四根蜡烛灭 → 结局
  const end = await p.evaluate(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    document.getElementById('wish-go').click();
    const mid = {
      popOn: document.getElementById('wishPop').classList.contains('on'),
      over: document.getElementById('overlay').classList.contains('on'),
      say: document.getElementById('say').textContent
    };
    for (let k = 0; k < 80 && !document.getElementById('overlay').classList.contains('on'); k++) await wait(15);
    return {
      mid,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      body: document.querySelector('#overlay .card').textContent,
      frag: document.querySelector('#overlay .frag').textContent,
      stored: localStorage.getItem('gameArchiveFrag'),
      out: document.querySelectorAll('.candle.out').length,
      lit: document.getElementById('lit').textContent
    };
  })()`);
  chk(!end.mid.popOn && !end.mid.over && end.mid.say.includes('让我走'), '选「让我走」后先灭蜡烛、后结局', end.mid.say);
  chk(end.over && end.title.includes('第四根蜡烛') && end.body.includes('「好。」'), '结局「第四根蜡烛灭了。愿望说：『好。』」', end.title);
  chk(end.body.includes('让我走') && end.out === 4 && end.lit === '0', '四根蜡烛全灭，结局点明「让我走」', JSON.stringify({ out: end.out, lit: end.lit }));
  chk(end.frag.includes('FRAG-108') && String(end.stored).includes('FRAG-108'), '结局写入 FRAG-108', end.frag + ' | ' + end.stored);
  await p.shot('108-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 108');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
