// 新增档案批量冒烟分片 14：2402–2501
require('./_newbulk').run(2402, 2501, 'new14').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
