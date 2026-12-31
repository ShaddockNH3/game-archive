// 新增档案批量冒烟分片 11：1952–2101
require('./_newbulk').run(1952, 2101, 'new11').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
