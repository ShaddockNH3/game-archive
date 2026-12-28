// 新增档案批量冒烟分片 1：110–333
require('./_newbulk').run(110, 333, 'new1').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
