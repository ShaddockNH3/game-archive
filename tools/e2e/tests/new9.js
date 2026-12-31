// 新增档案批量冒烟分片 9：1652–1801
require('./_newbulk').run(1652, 1801, 'new9').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
