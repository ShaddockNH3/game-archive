// 续卷档案批量冒烟分片 16：2652–2801
require('./_newbulk').run(2652, 2801, 'new16').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
