// 新增档案批量冒烟分片 7：1302–1501
require('./_newbulk').run(1302, 1501, 'new7').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
