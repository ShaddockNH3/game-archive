// 大厅工具栏：搜索、类别筛选、空结果提示、随便一份
const path = require('path');
const fs = require('fs');
const { open, BASE, ROOT, sleep, done } = require('../cdp');
const { makeChk, chkErrors } = require('../lib');

const chk = makeChk();
const archive = JSON.parse(fs.readFileSync(path.join(ROOT, 'archive.json'), 'utf8'));
const ALL = archive.games;
const CAT = { ad: '广告复刻', puzzle: '解谜', mystery: '怪谈', meta: '元游戏', classic: '经典换皮' };

(async () => {
  const p = await open(BASE + 'index.html', 1100, 950);
  await sleep(450);
  const total = ALL.length;

  async function runFilter(term, cat) {
    return p.evaluate(`(() => {
      var q = document.getElementById('q');
      q.value = ${JSON.stringify(term)};
      q.dispatchEvent(new Event('input', { bubbles: true }));
      var chip = document.querySelector('.chip[data-cat="${cat}"]');
      if (chip) chip.click();
      var visible = Array.prototype.slice.call(document.querySelectorAll('.card')).filter(function (c) { return !c.hidden; });
      return {
        visible: visible.length,
        titles: visible.slice(0, 3).map(function (c) { return c.querySelector('h2').textContent; }),
        info: document.getElementById('filterInfo').textContent,
        emptyHidden: document.getElementById('empty').hidden,
        randDisabled: document.getElementById('rand').disabled
      };
    })()`);
  }

  const init = await p.evaluate(`({
    visible: Array.prototype.slice.call(document.querySelectorAll('.card')).filter(function (c) { return !c.hidden; }).length,
    chips: document.querySelectorAll('.chip').length,
    q: !!document.getElementById('q')
  })`);
  chk(init.visible === total && init.chips === 6 && init.q, '初始显示全部 ' + total + ' 张卡片，6 个类别按钮', JSON.stringify(init));

  // 类别筛选
  const puzzleCount = ALL.filter((g) => g.category === 'puzzle').length;
  const catOnly = await runFilter('', 'puzzle');
  chk(catOnly.visible === puzzleCount && catOnly.info.includes('解谜') && catOnly.info.includes(String(puzzleCount) + ' / ' + total), '类别筛选「解谜」：' + puzzleCount + ' 份', catOnly.info);
  await p.shot('hall-filter-cat');

  // 关键词搜索（按标题）
  const target = ALL[Math.floor(total * 0.72)];
  const byTitle = await runFilter(target.title, 'all');
  chk(byTitle.visible >= 1 && byTitle.titles.indexOf(target.title) >= 0, '按标题搜索命中「' + target.title + '」', JSON.stringify(byTitle.titles));
  const byNo = await runFilter(target.no, 'all');
  chk(byNo.visible >= 1 && byNo.titles.indexOf(target.title) >= 0, '按编号搜索命中 ' + target.no + '（' + byNo.visible + ' 份）', JSON.stringify(byNo.titles));
  const bySlug = await runFilter(target.slug, 'all');
  chk(bySlug.visible >= 1 && bySlug.info.includes('筛选中'), '按 slug 搜索命中 ' + target.slug, bySlug.info);

  // 空结果
  const none = await runFilter('zzzz-不存在的档案-zzzz', 'all');
  chk(none.visible === 0 && !none.emptyHidden && none.randDisabled, '无结果时显示空提示，随机按钮禁用', JSON.stringify(none));

  // 清空筛选恢复全部
  const back = await runFilter('', 'all');
  chk(back.visible === total && back.emptyHidden && back.info === '' && !back.randDisabled, '清空筛选后恢复全部 ' + total + ' 份', JSON.stringify({ visible: back.visible, info: back.info }));

  chkErrors(chk, p);

  // 随便一份：跳转到某个游戏页
  await p.evaluate(`document.getElementById('rand').click()`);
  await sleep(700);
  const loc = await p.evaluate(`({ path: location.pathname, title: document.title })`);
  chk(/\/games\/\d{3,4}-[a-z0-9-]+\/index\.html$/.test(loc.path), '点「随便一份」跳到某个游戏', loc.path);

  await p.close();
  console.log('\n' + (chk.ok() ? 'PASS' : 'FAIL') + ' hall-filter');
  done(chk.ok() ? 0 : 1);
})().catch((e) => { console.error('RUNNER ERROR', e); done(1); });
