// 新增档案批量冒烟分片 4：780–1001
require('./_newbulk').run(780, 1001, 'new4').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
