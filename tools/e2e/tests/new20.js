// 续卷档案批量冒烟分片 20：3252–3401
require('./_newbulk').run(3252, 3401, 'new20').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
