// 新增档案批量冒烟分片 3：557–779
require('./_newbulk').run(557, 779, 'new3').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
