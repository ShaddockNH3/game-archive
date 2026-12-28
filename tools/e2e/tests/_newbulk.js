// 新增档案（110–1001）批量冒烟：同一个无头 Chrome 页面里逐份跳转
// 校验：加载完成、无控制台报错、390 宽无横向溢出、__GA_FINISH 可用、调用后结局层出现、FRAG 写入、有返回大厅链接
const path = require('path');
const fs = require('fs');
const { open, BASE, ROOT, sleep, done } = require('../cdp');
const { makeChk } = require('../lib');

const sleepMs = sleep;

async function run(from, to, tag) {
  const chk = makeChk();
  const archive = JSON.parse(fs.readFileSync(path.join(ROOT, 'archive.json'), 'utf8'));
  const games = archive.games.filter((g) => Number(g.no) >= from && Number(g.no) <= to);
  const expect = to - from + 1;
  chk(games.length === expect, tag + '：archive.json 含 ' + expect + ' 份（' + from + '–' + to + '）', String(games.length));

  if (!games.length) {
    console.log('\nFAIL ' + tag + ' 没有可测档案');
    done(1);
    return;
  }

  const p = await open(BASE + games[0].path, 390, 844);
  const fails = [];
  const t0 = Date.now();

  const evalReady = async (rel, no) => {
    // 导航期间执行上下文可能被销毁，轮询直到新页面就绪
    const deadline = Date.now() + 3000;
    let lastErr = '';
    while (Date.now() < deadline) {
      try {
        const r = await p.evaluate(`(() => {
          var pathOk = location.pathname.endsWith(${JSON.stringify(rel)});
          if (!pathOk) return { ok: false, path: location.pathname };
          return {
            ok: document.readyState === 'complete',
            ready: document.readyState,
            hook: typeof window.__GA_FINISH,
            sw: Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0),
            cw: document.documentElement.clientWidth,
            back: !!document.querySelector('a[href*="index.html"]'),
            title: document.title
          };
        })()`);
        if (r && r.ok) return r;
      } catch (e) { lastErr = e.message; }
      await sleepMs(20);
    }
    throw new Error('页面加载超时/未就绪 ' + rel + (lastErr ? ' (' + lastErr + ')' : ''));
  };

  for (let i = 0; i < games.length; i++) {
    const g = games[i];
    const label = g.no + ' ' + g.slug;
    p.errors.length = 0;
    let loaded = null;
    try {
      await p.send('Page.navigate', { url: BASE + g.path });
      await sleepMs(15);
      loaded = await evalReady(g.path, g.no);
      // 新页面脚本执行完后再等一小会儿，让首帧定时器/动画跑起来
      await sleepMs(40);
      if (p.errors.length) fails.push(label + ' · 加载/初始化报错: ' + p.errors.slice(0, 2).join(' | ').slice(0, 240));
      if (loaded.hook !== 'function') fails.push(label + ' · window.__GA_FINISH 不是函数（' + loaded.hook + '）');
      if (loaded.sw > loaded.cw + 1) fails.push(label + ' · 390 宽横向溢出 scrollWidth=' + loaded.sw + ' clientWidth=' + loaded.cw);
      if (!loaded.back) fails.push(label + ' · 缺少返回大厅链接');
      if (loaded.hook === 'function') {
        const call = await p.evaluate(`(() => { try { window.__GA_FINISH(); return 'ok'; } catch (e) { return 'ERR: ' + (e && e.message); } })()`);
        if (call !== 'ok') fails.push(label + ' · __GA_FINISH() 抛错: ' + call);
        else {
          let end = null;
          for (let k = 0; k < 12; k++) {
            await sleepMs(25);
            end = await p.evaluate(`(() => {
              var o = document.getElementById('overlay');
              var cs = o ? getComputedStyle(o) : null;
              var f = o ? o.querySelector('.frag') : null;
              var arr = [];
              try { arr = JSON.parse(localStorage.getItem('gameArchiveFrag') || '[]'); } catch (e) {}
              return {
                on: !!o && (o.classList.contains('on') || (cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0')),
                vis: cs ? cs.display : 'none',
                fragText: f ? f.textContent : '',
                stored: Array.isArray(arr) && arr.indexOf('FRAG-${g.no}') >= 0
              };
            })()`);
            if (end && end.on && end.stored) break;
          }
          if (!end || !end.on) fails.push(label + ' · 调用 __GA_FINISH 后结局层未显示（#overlay display=' + (end ? end.vis : '?') + '）');
          if (!end || !end.stored) fails.push(label + ' · localStorage.gameArchiveFrag 缺少 FRAG-' + g.no);
          if (!end || String(end.fragText).indexOf('FRAG-' + g.no) < 0) fails.push(label + ' · 结局层 .frag 未显示 FRAG-' + g.no + '（实际 ' + JSON.stringify(end ? end.fragText : '').slice(0, 60) + '）');
          await sleepMs(20);
          if (p.errors.length) fails.push(label + ' · 结局阶段报错: ' + p.errors.slice(0, 2).join(' | ').slice(0, 240));
        }
      }
    } catch (e) {
      fails.push(label + ' · 异常: ' + ((e && e.message) || e).slice(0, 240));
    }
    if ((i + 1) % 50 === 0) console.log('  …' + tag + ' 已测 ' + (i + 1) + ' / ' + games.length + '（失败 ' + fails.length + '）');
  }

  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(tag + '：' + games.length + ' 份，' + secs + 's，失败断言 ' + fails.length);
  if (fails.length) {
    for (const f of fails.slice(0, 80)) console.log('  FAIL ' + f);
    if (fails.length > 80) console.log('  …还有 ' + (fails.length - 80) + ' 条失败');
  }
  chk(fails.length === 0, tag + '：' + from + '–' + to + ' 批量冒烟全部通过', fails.length ? fails.slice(0, 10).join(' ; ') : '');
  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' ' + tag);
  done(chk.ok() ? 0 : 1);
}

module.exports = { run };
