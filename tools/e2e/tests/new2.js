// 新增档案批量冒烟分片 2：334–556
require('./_newbulk').run(334, 556, 'new2').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
