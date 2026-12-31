// 新增档案批量冒烟分片 12：2102–2251
require('./_newbulk').run(2102, 2251, 'new12').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
