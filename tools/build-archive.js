#!/usr/bin/env node
// 由 archive.json 生成 archive.js（离线双击 file:// 无法 fetch，故用 script 注入数据）
// 用法: node tools/build-archive.js
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'archive.json'), 'utf8'));

// 校验与补全
const seenNo = new Set();
const seenSlug = new Set();
for (const g of data.games) {
  if (!g.no || !g.slug || !g.title || !g.path) throw new Error('档案条目缺字段: ' + JSON.stringify(g));
  if (seenNo.has(g.no)) throw new Error('编号重复: ' + g.no);
  if (seenSlug.has(g.slug)) throw new Error('slug 重复: ' + g.slug);
  if (!g.path.endsWith('/' + g.no + '-' + g.slug + '/index.html')) throw new Error('path 与 编号/slug 不匹配: ' + g.path);
  seenNo.add(g.no);
  seenSlug.add(g.slug);
  const file = path.join(root, g.path);
  if (g.status === 'done' && !fs.existsSync(file)) throw new Error('标记 done 但文件不存在: ' + g.path);
}

const out = '/* 自动生成，请勿手改；改完 archive.json 后运行 node tools/build-archive.js */\n' +
  'window.GAME_ARCHIVE = ' + JSON.stringify(data, null, 2) + ';\n';
fs.writeFileSync(path.join(root, 'archive.js'), out);
console.log('archive.js 已生成：' + data.games.length + ' 份档案，已完成 ' +
  data.games.filter((g) => g.status === 'done').length + ' 份');
