// 082 密码箱：线索在铜牌（柜 7）/箱底（层 3）/页脚（位 05）→ 输 7305 → 箱盖打开出现纸条 → 点纸条 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/082-code-box/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    slots: Array.from(document.querySelectorAll('#display .slot')).map(e => e.textContent).join(''),
    noteHidden: document.getElementById('note').hidden,
    open: document.getElementById('chest').classList.contains('open'),
    state: document.getElementById('state').textContent,
    tries: document.getElementById('tries').textContent,
    plaque: document.getElementById('plaque').textContent,
    inscription: document.getElementById('inscription').textContent,
    foot: document.getElementById('foot').textContent,
    keys: document.querySelectorAll('.k').length
  })`);
  chk(init.slots === '····' && init.noteHidden && !init.open && init.state === '锁定' && init.tries === '0' && init.keys === 12,
    '开局：四个空槽、箱盖关着、无纸条、12 个按键', JSON.stringify({ slots: init.slots, noteHidden: init.noteHidden, keys: init.keys }));
  chk(init.plaque.includes('柜 7') && init.inscription.includes('层 3') && init.foot.includes('位 05'),
    '三处线索都在页面上：铜牌「柜 7」、箱底「层 3」、页脚「位 05」', [init.plaque, init.inscription, init.foot].join(' / '));
  await p.shot('082-start');

  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    const key = (k) => document.querySelector('.k[data-k="' + k + '"]');
    const slots = () => Array.from(document.querySelectorAll('#display .slot')).map(e => e.textContent).join('');
    const snap = () => ({
      slots: slots(),
      typed: document.getElementById('typed').textContent,
      tries: document.getElementById('tries').textContent,
      state: document.getElementById('state').textContent,
      say: document.getElementById('say').textContent,
      open: document.getElementById('chest').classList.contains('open'),
      noteHidden: document.getElementById('note').hidden
    });
    const out = {};

    // 0 位就确认
    document.getElementById('ok').click(); await wait(40);
    out.emptyOk = snap();

    // 删空
    document.getElementById('del').click(); await wait(20);
    out.delEmpty = { say: document.getElementById('say').textContent, slots: slots() };

    // 输满后多按一位 → 应该只收四位
    key('1').click(); key('2').click(); key('3').click(); key('4').click(); key('9').click();
    await wait(20);
    out.full = snap();

    // 错误密码 1234
    document.getElementById('ok').click(); await wait(80);
    out.wrong1 = snap();

    // 提示按钮
    document.getElementById('hintbtn').click(); await wait(20);
    out.hint = { on: document.getElementById('hintbox').classList.contains('on'), text: document.getElementById('hintbox').textContent };

    // 只输 3 位就确认
    key('7').click(); key('3').click(); key('0').click(); await wait(20);
    document.getElementById('ok').click(); await wait(40);
    out.short = snap();
    document.getElementById('del').click(); await wait(20);
    out.afterDel = snap();

    // 补齐 7305（删掉的是 0，重新按 0、5）
    key('0').click(); key('5').click(); await wait(20);
    out.typed = snap();
    document.getElementById('ok').click(); await wait(140);
    out.opened = snap();
    return out;
  })()`);

  chk(res.emptyOk.say.includes('还差 4') && res.emptyOk.tries === '0' && res.emptyOk.slots === '····', '空输入就确认：提示还差 4 位', res.emptyOk.say);
  chk(res.delEmpty.say.includes('还没输入'), '空输入时点删除给出提示', res.delEmpty.say);
  chk(res.full.slots === '1234' && res.full.typed === '4', '最多只能输入 4 位（第 5 次按键被忽略）', JSON.stringify({ slots: res.full.slots, typed: res.full.typed }));
  chk(res.wrong1.tries === '1' && res.wrong1.slots === '····' && !res.wrong1.open && res.wrong1.noteHidden && res.wrong1.say.includes('密码不对'),
    '输入 1234 确认：尝试 +1、显示清空、箱盖不开', JSON.stringify({ tries: res.wrong1.tries, slots: res.wrong1.slots, say: res.wrong1.say }));
  chk(res.hint.on && res.hint.text.includes('铜牌') && res.hint.text.includes('箱子底下') && res.hint.text.includes('最下面'),
    '「看不出来？」展开三处线索提示', res.hint.text);
  chk(res.short.typed === '3' && res.short.say.includes('还差 1') && res.short.open === false, '只输 3 位就确认：提示还差 1 位，不开箱', res.short.say);
  chk(res.afterDel.typed === '2' && res.afterDel.slots === '73··', '「删除」删掉最后一位', JSON.stringify({ typed: res.afterDel.typed, slots: res.afterDel.slots }));
  chk(res.typed.slots === '7305' && res.typed.typed === '4', '按线索输入 7305', JSON.stringify({ slots: res.typed.slots }));
  await p.shot('082-typed');

  chk(res.opened.open && res.opened.noteHidden === false && res.opened.state === '已打开' && res.opened.say.includes('纸条'),
    '输入 7305 确认：箱盖打开，里面是空的 + 一张纸条', JSON.stringify({ open: res.opened.open, noteShown: res.opened.noteHidden === false, say: res.opened.say }));
  await p.shot('082-open');

  await p.evaluate(`document.getElementById('note').click()`);
  await sleep(250);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title === '密码没错。箱子里什么都没有——除了这张编号。', '点纸条 → 结局「密码没错。箱子里什么都没有——除了这张编号。」', JSON.stringify(end));
  chk(String(end.stored).includes('FRAG-82'), '结局写入 FRAG-82', String(end.stored));
  await p.shot('082-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 082');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
