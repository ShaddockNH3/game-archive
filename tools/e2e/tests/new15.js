// 续卷档案批量冒烟分片 15：2502–2651
require('./_newbulk').run(2502, 2651, 'new15').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
