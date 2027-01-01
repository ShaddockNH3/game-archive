// 续卷档案批量冒烟分片 18：2952–3101
require('./_newbulk').run(2952, 3101, 'new18').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
