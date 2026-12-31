// 新增档案批量冒烟分片 10：1802–1951
require('./_newbulk').run(1802, 1951, 'new10').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
