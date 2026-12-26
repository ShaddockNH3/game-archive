// 104 节奏点按 · 它都记下了：开始演奏 → 音符下落，进判定区就点中 10 个 → 音符排成一行字 → 点它 → 结局
const { open, BASE, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();

(async () => {
  const p = await open(BASE + 'games/104-rhythm-tap/index.html', 1100, 920);
  await sleep(300);
  const init = await p.evaluate(`({
    lanes: document.querySelectorAll('.lane').length,
    keys: document.querySelectorAll('.key').length,
    hits: document.getElementById('hits').textContent,
    combo: document.getElementById('combo').textContent,
    miss: document.getElementById('miss').textContent,
    startShown: !document.getElementById('start').hidden,
    lyricHidden: document.getElementById('lyric').hidden,
    notes: document.querySelectorAll('.note').length
  })`);
  chk(init.lanes === 4 && init.keys === 4 && init.hits === '0' && init.combo === '0' && init.miss === '0', '初始：4 轨 4 键，命中/连击/失误都是 0', JSON.stringify(init));
  chk(init.startShown && init.lyricHidden && init.notes === 0, '初始：有「开始演奏」，没有音符，歌词未出现', JSON.stringify(init));
  await p.shot('104-start');

  // 还没开始时按键：不产生命中，只提示
  const early = await p.evaluate(`(() => {
    document.querySelector('.key[data-lane="0"]').click();
    return { hits: document.getElementById('hits').textContent, say: document.getElementById('say').textContent };
  })()`);
  chk(early.hits === '0' && early.say.includes('开始演奏'), '未开始时按键不进谱，只提示先开始', early.say);

  // 压缩计时器 → 点「开始演奏」→ 反复点落进判定区的音符，直到命中 10 个
  const play = await p.evaluate(`(async () => {
    const st = window.setTimeout;
    window.setTimeout = function (f, d) { return st(f, Math.min(d || 0, 12)); };
    const wait = (ms) => new Promise(r => st(r, ms));
    document.getElementById('start').click();
    let clicked = 0, sawReady = 0, sawNote = 0, guards = 0;
    for (let g = 0; g < 3000; g++) {
      guards++;
      const hits = parseInt(document.getElementById('hits').textContent, 10);
      if (hits >= 10) break;
      if (document.querySelectorAll('.note').length > 0) sawNote = 1;
      const ready = document.querySelector('.note.ready');
      if (ready) { sawReady++; ready.click(); clicked++; }
      await wait(3);
    }
    for (let k = 0; k < 200 && document.getElementById('lyric').hidden; k++) await wait(8);
    const ly = document.getElementById('lyric');
    return {
      guards, clicked, sawReady, sawNote,
      hits: document.getElementById('hits').textContent,
      combo: document.getElementById('combo').textContent,
      miss: document.getElementById('miss').textContent,
      startHidden: document.getElementById('start').hidden,
      lyricHidden: ly.hidden,
      lyricText: ly.textContent,
      chips: ly.querySelectorAll('.ch').length,
      say: document.getElementById('say').textContent,
      overlayOn: document.getElementById('overlay').classList.contains('on')
    };
  })()`);
  chk(play.sawNote === 1 && play.clicked === 10 && play.hits === '10', '开始后音符下落，判定区内点中 10 个', JSON.stringify({ clicked: play.clicked, hits: play.hits, guards: play.guards }));
  chk(play.combo === '10' && play.miss === '0', '十连击、零失误', JSON.stringify({ combo: play.combo, miss: play.miss }));
  chk(play.startHidden && !play.lyricHidden && play.chips === 10, '命中 10 个后开始按钮收起，音符排成 10 个字的歌词', JSON.stringify({ chips: play.chips }));
  chk(play.lyricText === '你按得挺准。它看着你', '拼出的一行字是「你按得挺准。它看着你」', play.lyricText);
  chk(!play.overlayOn, '拼出字后尚未直接结局，等玩家点它', String(play.overlayOn));
  await p.shot('104-lyric');

  await p.evaluate(`document.getElementById('lyric').click()`);
  await sleep(220);
  const end = await p.evaluate(`({
    over: document.getElementById('overlay').classList.contains('on'),
    title: document.querySelector('#overlay h2').textContent,
    body: document.querySelector('#overlay .card').textContent,
    frag: document.querySelector('#overlay .frag').textContent,
    stored: localStorage.getItem('gameArchiveFrag')
  })`);
  chk(end.over && end.title.includes('记下') && end.title.includes('挺准'), '点歌词 → 结局「你按得挺准。它都记下了。」', end.title);
  chk(end.frag.includes('FRAG-104') && String(end.stored).includes('FRAG-104'), '结局写入 FRAG-104', end.frag + ' | ' + end.stored);
  await p.shot('104-end');

  chkErrors(chk, p);
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' 104');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
