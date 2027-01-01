// 续卷档案批量冒烟分片 21：3402–3501
require('./_newbulk').run(3402, 3501, 'new21').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
