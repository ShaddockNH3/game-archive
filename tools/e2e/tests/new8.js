// 新增档案批量冒烟分片 8：1502–1651
require('./_newbulk').run(1502, 1651, 'new8').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
