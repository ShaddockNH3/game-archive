// 新增档案批量冒烟分片 5：1002–1101
require('./_newbulk').run(1002, 1101, 'new5').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
