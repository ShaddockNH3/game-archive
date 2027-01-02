// 大厅索引：主题批次筛选、通关进度筛选、排序、返回定位清筛选、随机一份优先未通关
const path = require('path');
const fs = require('fs');
const { open, BASE, ROOT, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
const ALL = JSON.parse(fs.readFileSync(path.join(ROOT, 'archive.json'), 'utf8')).games;
const HALL = BASE + 'index.html';

(async () => {
  const p = await open(HALL, 1100, 950);
  await sleep(450);
  await p.evaluate(`localStorage.clear(); sessionStorage.clear();`);
  await p.send('Page.navigate', { url: HALL });
  await sleep(900);

  // 1) 主题下拉：全部 + 每个批次，顺序与 archive.json 一致
  const optInfo = await p.evaluate(`(() => {
    var s = document.getElementById('themeSel');
    return {
      n: s.options.length,
      first: s.options[0].textContent,
      vals: Array.prototype.map.call(s.options, function (o) { return o.value; })
    };
  })()`);
  const batches = [];
  ALL.forEach(function (g) { if (batches.indexOf(g.batch) < 0) batches.push(g.batch); });
  chk(optInfo.n === batches.length + 1 && batches.length === 59, '主题下拉 = 全部 + ' + batches.length + ' 个批次', String(optInfo.n));
  chk(optInfo.vals[0] === 'all' && optInfo.first.indexOf(String(ALL.length)) >= 0, '默认选项是全部主题（' + ALL.length + ' 份）', optInfo.first);
  chk(['all'].concat(batches).every(function (v, i) { return optInfo.vals[i] === v; }), '主题选项顺序与 archive.json 批次顺序一致');

  async function choose(id, value) {
    return p.evaluate(`(() => {
      var s = document.getElementById(${JSON.stringify(id)});
      s.value = ${JSON.stringify(value)};
      s.dispatchEvent(new Event('change', { bubbles: true }));
      var vis = [];
      document.querySelectorAll('.card').forEach(function (c) { if (!c.hidden) vis.push(c.getAttribute('data-no')); });
      return { n: vis.length, nos: vis, info: document.getElementById('filterInfo').textContent, infoHidden: document.getElementById('filterInfo').hidden };
    })()`);
  }

  // 2) 主题筛选：26 海洋与渔港 67 / 主线 18 / 40 时间与终章 62
  for (const [key, theme] of [['26', '海洋与渔港'], ['main', '主线'], ['40', '时间与终章']]) {
    const exp = ALL.filter((g) => g.batch === key).map((g) => g.no);
    const r = await choose('themeSel', key);
    const same = r.n === exp.length && exp.every((no) => r.nos.indexOf(no) >= 0);
    chk(same, '主题 ' + key + '（' + theme + '）筛出 ' + exp.length + ' 份', r.n + ' 份');
    chk(r.info.indexOf(theme) >= 0 && r.info.indexOf(String(exp.length) + ' / ' + ALL.length) >= 0, '筛选行写着主题名与份数', r.info);
  }

  // 主题 + 类别叠加，再全部恢复
  const t26puzzle = ALL.filter((g) => g.batch === '26' && g.category === 'puzzle').map((g) => g.no);
  const combo = await p.evaluate(`(() => {
    var ts = document.getElementById('themeSel');
    ts.value = '26'; ts.dispatchEvent(new Event('change', { bubbles: true }));
    var chip = document.querySelector('.chip[data-cat="puzzle"]'); chip.click();
    var vis = [];
    document.querySelectorAll('.card').forEach(function (c) { if (!c.hidden) vis.push(c.getAttribute('data-no')); });
    var info = document.getElementById('filterInfo').textContent;
    document.querySelector('.chip[data-cat="all"]').click();
    ts.value = 'all'; ts.dispatchEvent(new Event('change', { bubbles: true }));
    return { vis: vis, info: info, cleared: document.getElementById('filterInfo').textContent, clearedHidden: document.getElementById('filterInfo').hidden };
  })()`);
  chk(combo.vis.length === t26puzzle.length && t26puzzle.every((no) => combo.vis.indexOf(no) >= 0), '主题 26 + 解谜 叠加筛出 ' + t26puzzle.length + ' 份', String(combo.vis.length));
  chk(combo.info.indexOf('海洋与渔港') >= 0 && combo.info.indexOf('解谜') >= 0, '叠加筛选行同时写主题与类别', combo.info);
  chk(combo.cleared === '' && combo.clearedHidden, '清空主题与类别后筛选行恢复为空并隐藏', JSON.stringify(combo.cleared));

  // 3) 进度筛选：先在主题 26 里标 10 份已通关
  const t26 = ALL.filter((g) => g.batch === '26');
  const donePart = t26.slice(0, 10);
  const doneFrags = donePart.map((g) => g.fragment);
  await p.evaluate(`localStorage.setItem('gameArchiveFrag', ${JSON.stringify(JSON.stringify(doneFrags))});`);
  await p.send('Page.navigate', { url: HALL });
  await sleep(900);
  await choose('themeSel', '26');
  const doneR = await choose('progSel', 'done');
  chk(doneR.n === 10 && donePart.every((g) => doneR.nos.indexOf(g.no) >= 0), '主题 26 + 已通关：正好 10 份', JSON.stringify(doneR.nos));
  chk(doneR.info.indexOf('已通关') >= 0, '筛选行写着已通关', doneR.info);
  const todoR = await choose('progSel', 'todo');
  chk(todoR.n === 57 && todoR.info.indexOf('未通关') >= 0, '主题 26 + 未通关：57 份', todoR.n + ' / ' + todoR.info);
  const allTodo = await choose('themeSel', 'all');
  chk(allTodo.n === ALL.length - 10 && allTodo.info.indexOf('未通关') >= 0, '未通关：全库 ' + (ALL.length - 10) + ' 份', String(allTodo.n));
  const allDone = await choose('progSel', 'done');
  chk(allDone.n === 10, '已通关：全库 10 份', String(allDone.n));
  const reset = await choose('progSel', 'all');
  chk(reset.n === ALL.length && reset.info === '' && reset.infoHidden, '进度切回全部后恢复 ' + ALL.length + ' 份且筛选行为空', JSON.stringify({ n: reset.n, info: reset.info }));

  // 4) 排序：编号 / 标题 / 分类
  const sortedNo = await p.evaluate(`(() => {
    var s = document.getElementById('sortSel'); s.value = 'no'; s.dispatchEvent(new Event('change', { bubbles: true }));
    var dom = Array.prototype.map.call(document.querySelectorAll('.card'), function (c) { return c.getAttribute('data-no'); });
    var exp = window.GAME_ARCHIVE.games.map(function (g) { return g.no; });
    return dom.length === exp.length && dom.every(function (no, i) { return no === exp[i]; });
  })()`);
  chk(sortedNo, '排序「编号」：DOM 顺序与 archive.json 一致（001 开头）');
  const byTitle = await p.evaluate(`(() => {
    var s = document.getElementById('sortSel'); s.value = 'title'; s.dispatchEvent(new Event('change', { bubbles: true }));
    var dom = Array.prototype.map.call(document.querySelectorAll('.card'), function (c) { return c.getAttribute('data-no'); });
    var exp = window.GAME_ARCHIVE.games.slice().sort(function (a, b) { return a.title.localeCompare(b.title, 'zh-Hans-CN') || (Number(a.no) - Number(b.no)); }).map(function (g) { return g.no; });
    return { ok: dom.length === exp.length && dom.every(function (no, i) { return no === exp[i]; }), first: dom[0], firstTitle: document.querySelector('.card h2').textContent };
  })()`);
  chk(byTitle.ok && byTitle.first !== '001', '排序「标题」：按中文标题升序（首张 ' + byTitle.first + '《' + byTitle.firstTitle + '》）');
  const byCat = await p.evaluate(`(() => {
    var s = document.getElementById('sortSel'); s.value = 'cat'; s.dispatchEvent(new Event('change', { bubbles: true }));
    var dom = Array.prototype.map.call(document.querySelectorAll('.card'), function (c) { return c.getAttribute('data-no'); });
    var rank = { ad: 0, puzzle: 1, mystery: 2, meta: 3, classic: 4 };
    var exp = window.GAME_ARCHIVE.games.slice().sort(function (a, b) { return (rank[a.category] - rank[b.category]) || (Number(a.no) - Number(b.no)); }).map(function (g) { return g.no; });
    var firstCat = document.querySelector('.card .cat').textContent;
    return { ok: dom.length === exp.length && dom.every(function (no, i) { return no === exp[i]; }), firstCat: firstCat };
  })()`);
  chk(byCat.ok && byCat.firstCat.indexOf('广告复刻') === 0, '排序「分类」：广告复刻在最前，组内按编号', byCat.firstCat);
  const backNo = await choose('sortSel', 'no');
  chk(backNo.nos[0] === '001', '排序切回编号：首张回到 001', backNo.nos[0]);

  // 5) 返回定位（彩蛋清单点一项）会把主题 / 进度筛选一起清掉
  await p.evaluate(`(() => {
    var ts = document.getElementById('themeSel'); ts.value = '26'; ts.dispatchEvent(new Event('change', { bubbles: true }));
    var ps = document.getElementById('progSel'); ps.value = 'todo'; ps.dispatchEvent(new Event('change', { bubbles: true }));
    var seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    seq.forEach(function (k) { document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
  })()`);
  await sleep(150);
  await p.evaluate(`document.querySelector('#eggGrid button').click()`);
  await sleep(500);
  const after = await p.evaluate(`(() => {
    var card = document.querySelector('.card[data-no="1507"]');
    return {
      theme: document.getElementById('themeSel').value,
      prog: document.getElementById('progSel').value,
      info: document.getElementById('filterInfo').textContent,
      hidden: card ? card.hidden : null,
      recent: card ? card.classList.contains('recent') : false
    };
  })()`);
  chk(after.theme === 'all' && after.prog === 'all' && after.info === '' && after.hidden === false && after.recent, '点彩蛋清单项：主题/进度筛选清空并定位到 1507', JSON.stringify(after));
  chkErrors(chk, p);

  // 6) 随便一份优先未通关：全库除 1568 外都已通关，主题 26 里只剩 1568 没通
  const leftGame = t26[t26.length - 1];
  const fragsAll = ALL.filter((g) => g.no !== leftGame.no).map((g) => g.fragment);
  await p.evaluate(`localStorage.setItem('gameArchiveFrag', ${JSON.stringify(JSON.stringify(fragsAll))});`);
  await p.send('Page.navigate', { url: HALL });
  await sleep(900);
  await choose('themeSel', '26');
  await p.evaluate(`document.getElementById('rand').click()`);
  await sleep(700);
  const loc1 = await p.evaluate(`location.pathname`);
  chk(loc1.endsWith(leftGame.path), '随机一份优先落在未通关的 No.' + leftGame.no + '《' + leftGame.title + '》', loc1);

  // 7) 当前筛选里全都通关时，随机仍退回可见池（不会卡住）
  await p.send('Page.navigate', { url: HALL });
  await sleep(900);
  await choose('themeSel', 'main');
  await p.evaluate(`document.getElementById('rand').click()`);
  await sleep(700);
  const loc2 = await p.evaluate(`location.pathname`);
  const mainPaths = ALL.filter((g) => g.batch === 'main').map((g) => g.path);
  chk(mainPaths.some((x) => loc2.endsWith(x)), '筛选内全部已通关时，随机仍从该筛选池里抽', loc2);

  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' hall-index');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
