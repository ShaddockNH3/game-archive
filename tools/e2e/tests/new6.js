// 新增档案批量冒烟分片 6：1102–1301
require('./_newbulk').run(1102, 1301, 'new6').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
