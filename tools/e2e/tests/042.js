// 042 智能纠错：发「你好」被逐轮改成 尼嚎→泥嚎→你蚝，任意/空文本也支持 → 第 4 条后它说「算了，你自己打吧」→ 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/042-autocorrect/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`(function(){
    const s = document.getElementById('send').getBoundingClientRect(), i = document.getElementById('msg').getBoundingClientRect();
    return {
      cnt: document.getElementById('cnt').textContent, sent: document.getElementById('sent').textContent,
      st: document.getElementById('st').textContent,
      sys: document.querySelectorAll('#chat .sys').length,
      users: document.querySelectorAll('#chat .msg.user').length, bots: document.querySelectorAll('#chat .msg.bot').length,
      sendW: Math.round(s.width), sendH: Math.round(s.height), inH: Math.round(i.height),
      sendDisabled: document.getElementById('send').disabled, inDisabled: document.getElementById('msg').disabled,
      over: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(init.cnt === '0' && init.sent === '0' && init.st === '在线' && init.users === 0 && init.bots === 0 && init.sys === 1, '初始：在线、0 次纠错、只有一条开场白', JSON.stringify(init));
  chk(init.sendW >= 36 && init.sendH >= 36 && init.inH >= 36 && !init.sendDisabled && !init.inDisabled && !init.over, '输入框与发送按钮可用且 ≥36px', JSON.stringify({ send: [init.sendW, init.sendH], inH: init.inH }));
  await p.shot('042-start');

  const res = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise((r) => st(r, ms));
    const input = document.getElementById('msg'), sendBtn = document.getElementById('send');
    const bots = () => Array.from(document.querySelectorAll('#chat .msg.bot .bubble')).map((e) => e.textContent);
    const users = () => Array.from(document.querySelectorAll('#chat .msg.user .bubble')).map((e) => e.textContent);
    const snap = () => ({
      cnt: document.getElementById('cnt').textContent, sent: document.getElementById('sent').textContent,
      st: document.getElementById('st').textContent, bots: bots(), users: users(),
      val: input.value, sendDisabled: sendBtn.disabled, inDisabled: input.disabled
    });
    const send = async (text) => { input.value = text; sendBtn.click(); await wait(40); return snap(); };

    const m1 = await send('hello');          // 任意文字：没有可纠的，就加个语气词
    const m2 = await send('你好');           // 第 2 轮：尼嚎 → 泥嚎
    const m3 = await send('你好');           // 第 3 轮：泥嚎 → 你蚝
    const m4 = await send('');               // 第 4 条：空输入 → 它摆烂
    let giveup = null, loops = 0;
    for (let i = 0; i < 120 && !document.getElementById('overlay').classList.contains('on'); i++) {
      loops++;
      const g = document.querySelector('#chat .sys.giveup');
      if (g) giveup = g.textContent;
      await wait(20);
    }
    const g = document.querySelector('#chat .sys.giveup');
    if (g) giveup = g.textContent;
    return {
      m1, m2, m3, m4, giveup, loops,
      cnt: document.getElementById('cnt').textContent,
      sent: document.getElementById('sent').textContent,
      st: document.getElementById('st').textContent,
      bots: bots(), users: users(),
      botCount: document.querySelectorAll('#chat .msg.bot').length,
      sendDisabled: sendBtn.disabled, inDisabled: input.disabled,
      over: document.getElementById('overlay').classList.contains('on'),
      title: document.querySelector('#overlay h2').textContent,
      stored: localStorage.getItem('gameArchiveFrag')
    };
  })()`);
  chk(res.m1.bots.length === 1 && res.m1.bots[0] === 'hello叭' && res.m1.cnt === '1' && res.m1.sent === '1' && res.m1.val === '' && res.m1.st === '已纠错', '任意文字（hello）也能发：被「纠」成 hello叭，输入框清空', JSON.stringify(res.m1));
  chk(res.m2.bots[1] === '泥嚎' && res.m2.cnt === '2' && res.m2.users[1] === '你好', '第 2 条「你好」→ 泥嚎', JSON.stringify(res.m2.bots));
  chk(res.m3.bots[2] === '你蚝' && res.m3.cnt === '3' && res.m3.st === '已纠错', '第 3 条「你好」→ 你蚝', JSON.stringify(res.m3.bots));
  chk(new Set(res.bots).size === 3 && res.bots.join('|') === 'hello叭|泥嚎|你蚝', '三条纠错结果各不相同、逐轮漂移', JSON.stringify(res.bots));
  chk(res.m4.sent === '4' && res.m4.users[3] === '……' && res.m4.sendDisabled && res.m4.inDisabled, '第 4 条：空输入按「……」发出，发送/输入被禁用', JSON.stringify({ sent: res.m4.sent, u4: res.m4.users[3], sendDisabled: res.m4.sendDisabled }));
  chk(res.giveup === '算了，你自己打吧。' && res.st === '已放弃' && res.cnt === '3' && res.botCount === 3, '它说「算了，你自己打吧。」且不再纠错（已纠错停在 3 次）', JSON.stringify({ giveup: res.giveup, st: res.st, cnt: res.cnt }));
  chk(res.over, '随后进入结局', JSON.stringify({ over: res.over, loops: res.loops }));
  chk(res.title.includes('算了') && res.title.includes('你自己打吧'), '结局标题：算了，你自己打吧。', res.title);
  chk(String(res.stored).includes('FRAG-42'), '结局写入 FRAG-42', String(res.stored));
  await p.shot('042-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 042');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
