// 074 藏宝图 · 此地无银：按图志挖 B2、C3、B4（空坑）→ D1 挖出木牌「此地无银」→ 翻牌 → 地图右边多出「隔壁」→ 挖出 NO. 074 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/074-treasure-x/index.html', 1100, 920);
  await sleep(300);

  const init = await p.evaluate(`({
    cells: document.querySelectorAll('#grid .cell:not(.neighbor)').length,
    clueN: document.getElementById('clueN').textContent,
    clue: document.getElementById('clueText').textContent,
    signHidden: document.getElementById('sign').hidden,
    nbHidden: document.getElementById('neighbor').hidden,
    open: document.getElementById('grid').classList.contains('open'),
    dug: document.getElementById('dugN').textContent,
    size: document.querySelector('#grid .cell').getBoundingClientRect().width
  })`);
  chk(init.cells === 16 && init.clueN === '1' && init.clue.includes('第二行，第二列'), '初始：4×4 地图、图志第 1 行指向第二行第二列', JSON.stringify(init));
  chk(init.signHidden && init.nbHidden && !init.open && init.dug === '0' && init.size >= 36, '初始无木牌、无「隔壁」、0 铲、格子 ≥ 36px', JSON.stringify({ signHidden: init.signHidden, nbHidden: init.nbHidden, size: init.size }));
  await p.shot('074-start');

  const click = async (rc) => p.evaluate(`(function(){ document.querySelector('#grid .cell[data-rc="${rc}"]').click(); return {
    clueN: document.getElementById('clueN').textContent, clue: document.getElementById('clueText').textContent,
    say: document.getElementById('say').textContent, dug: document.getElementById('dugN').textContent,
    state: document.getElementById('state').textContent,
    signHidden: document.getElementById('sign').hidden, signClass: document.getElementById('sign').className,
    cellClass: document.querySelector('#grid .cell[data-rc="${rc}"]').className,
    cellText: document.querySelector('#grid .cell[data-rc="${rc}"]').textContent }; })()`);

  // 乱挖一格：只多一个空坑，图志不前进
  const wrong = await click('A1');
  chk(wrong.clueN === '1' && wrong.dug === '1' && wrong.say.includes('空坑一个') && wrong.cellClass.includes('pit'), '乱挖 A1：空坑一个，图志仍停在第 1 行', JSON.stringify({ clueN: wrong.clueN, dug: wrong.dug, say: wrong.say }));

  // 按图志依次挖 B2、C3、B4：三个空坑，图志逐行前进
  const b2 = await click('B2');
  chk(b2.say.includes('空的') && b2.clueN === '2' && b2.clue.includes('右一格') && b2.dug === '2', '挖 B2：空的 → 图志翻到第 2 行（往右一格、往下一格）', JSON.stringify({ clueN: b2.clueN, say: b2.say }));
  const b2again = await click('B2');
  chk(b2again.say.includes('已经挖过') && b2again.dug === '2', '重复挖 B2 不增加铲数', b2again.say);

  const c3 = await click('C3');
  chk(c3.say.includes('空的') && c3.clueN === '3' && c3.clue.includes('往左一格') && c3.dug === '3', '挖 C3：空的 → 图志翻到第 3 行（往左一格、往下一格）', JSON.stringify({ clueN: c3.clueN, say: c3.say }));
  const b4 = await click('B4');
  chk(b4.say.includes('空的') && b4.clueN === '4' && b4.clue.includes('往上数三格') && b4.dug === '4' && b4.signHidden, '挖 B4：空的 → 图志翻到第 4 行（上三格、右两格），尚无木牌', JSON.stringify({ clueN: b4.clueN, say: b4.say, signHidden: b4.signHidden }));

  // 第 4 次按图志挖 D1：挖出木牌「此地无银」
  const d1 = await click('D1');
  chk(!d1.signHidden && d1.signClass === 'sign' && d1.cellText === '牌' && d1.dug === '5', '挖 D1：挖出木牌（格子里写着「牌」），背面朝上', JSON.stringify({ signHidden: d1.signHidden, cellText: d1.cellText, dug: d1.dug }));
  chk(d1.say.includes('木牌') && d1.state === '挖到一块木牌' && d1.clueN === '?', '提示挖到木牌、状态变为「挖到一块木牌」', JSON.stringify({ say: d1.say, state: d1.state }));
  const signFront = await p.evaluate(`({ text: document.getElementById('sign').textContent.replace(/\\s+/g, ''), hidden: document.getElementById('sign').hidden, size: document.getElementById('sign').getBoundingClientRect().height })`);
  chk(signFront.text.includes('此地无银') && signFront.size >= 36, '牌子正面写着「此地无银」', JSON.stringify(signFront));
  await p.shot('074-sign');

  // 翻牌 → 背面「三百两」，地图右边多出「隔壁」格
  const flip = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    document.getElementById('sign').click();
    await wait(80);
    const nb = document.getElementById('neighbor');
    return {
      flipped: document.getElementById('sign').classList.contains('flipped'),
      backHidden: document.getElementById('signBack').hidden,
      back: document.getElementById('signBack').textContent.replace(/\\s+/g, ''),
      nbHidden: nb.hidden,
      nbRect: nb.getBoundingClientRect().width,
      open: document.getElementById('grid').classList.contains('open'),
      say: document.getElementById('say').textContent,
      state: document.getElementById('state').textContent,
      clue: document.getElementById('clueText').textContent,
      stored: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(flip.flipped && !flip.backHidden && flip.back.includes('三百两') && flip.back.includes('隔壁'), '翻牌：背面露出「三百两」与下半句「隔壁王二不曾偷」', JSON.stringify({ flipped: flip.flipped, back: flip.back }));
  chk(!flip.nbHidden && flip.open && flip.nbRect >= 36, '地图右边多出一格「?」（≥36px），网格展开第 5 列', JSON.stringify({ nbHidden: flip.nbHidden, open: flip.open, nbRect: flip.nbRect }));
  chk(flip.say.includes('隔壁') && flip.state === '地图外还有一格' && flip.stored === null, '提示「多出来一格」；此时还没到结局', JSON.stringify({ state: flip.state, stored: flip.stored }));
  await sleep(120);
  await p.shot('074-neighbor');

  // 挖「隔壁」→ 挖出编号纸条 NO. 074 → 结局
  const found = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    document.getElementById('neighbor').click();
    const mid = { text: document.getElementById('neighbor').textContent, say: document.getElementById('say').textContent,
                  state: document.getElementById('state').textContent, over: document.getElementById('overlay').classList.contains('on') };
    await wait(120);
    return { mid: mid, over: document.getElementById('overlay').classList.contains('on') };
  })()`);
  chk(found.mid.say.includes('NO. 074') && found.mid.state === '挖到了' && !found.mid.over, '挖「隔壁」：挖出纸条 NO. 074（当时还没弹结局）', JSON.stringify(found.mid));
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('此地无银'), '挖出编号纸条 → 结局「此地无银，隔壁有号。」', JSON.stringify({ over: end.over, title: end.title }));
  chk(end.body.includes('NO. 074') && end.body.includes('隔壁'), '结局文案点题：编号 NO. 074', '');
  chk(String(end.stored).includes('FRAG-74'), '结局写入 FRAG-74', String(end.stored));
  await p.shot('074-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 074');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
