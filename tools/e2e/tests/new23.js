// 读者弱智加页 3503–3507 冒烟（同一套批量冒烟逻辑，5 份）
require('./_newbulk').run(3503, 3507, 'new23').catch((e) => { console.error('RUNNER ERROR', e); process.exit(1); });
