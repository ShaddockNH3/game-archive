// 新增档案批量冒烟分片 13：2252–2401
require('./_newbulk').run(2252, 2401, 'new13').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
