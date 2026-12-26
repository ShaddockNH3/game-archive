window.__gaBot004 = function () {
  var cv = document.getElementById('cv');
  var ctx = cv.getContext('2d');
  var W = 460, H = 620, PY = 520;
  var GATES = [
    [['+15', '×2'], ['+20', '÷2'], ['×2', '+10'], ['+30', '-10'], ['×2', '×3']],
    [['×2', '+30'], ['÷2', '×2'], ['+60', '-20'], ['×3', '+20'], ['+50', '÷2'], ['×2', '×2']],
    [['×3', '÷2'], ['+80', '×2'], ['÷2', '-40'], ['×2', '×3'], ['+100', '÷2'], ['×3', '-50']]
  ];
  var log = [];
  window.__botLog = log;

  function parseOp(s) {
    var m = s.match(/^([+\-×÷])(\d+)$/);
    return { kind: m[1], v: parseInt(m[2], 10) };
  }
  var PO = {};
  GATES.forEach(function (st) { st.forEach(function (p) { p.forEach(function (s) { if (!PO[s]) PO[s] = parseOp(s); }); }); });
  function apply(c, op) {
    if (op.kind === '+') return Math.min(9999, c + op.v);
    if (op.kind === '-') return Math.max(0, c - op.v);
    if (op.kind === '×') return Math.min(9999, c * op.v);
    return Math.floor(c / op.v);
  }
  function score(v) { return Math.abs(v - 300) + (v > 600 ? (v - 600) * 1.5 : 0); }
  function choose(c, l, r) {
    var a = apply(c, l), b = apply(c, r);
    if (score(a) <= score(b)) return { side: 0, val: a };
    return { side: 1, val: b };
  }
  function isLeft(r, g, b) { return (r === 39 && g === 66 && b === 107) || (r === 61 && g === 90 && b === 134); }
  function isRight(r, g, b) { return (r === 28 && g === 74 && b === 88) || (r === 43 && g === 107 && b === 122); }

  // 扫描画面里的门：整行几乎全是门的两半颜色才算；返回按 y 从大到小（旧 → 新）
  function scan() {
    var img = ctx.getImageData(0, 0, W, H).data;
    var res = [];
    var inBand = false, gy = -1;
    for (var y = 0; y < H; y++) {
      var lc = 0, rc = 0;
      for (var x = 0; x < W; x++) {
        var i = (y * W + x) * 4;
        if (isLeft(img[i], img[i + 1], img[i + 2])) lc++;
        else if (isRight(img[i], img[i + 1], img[i + 2])) rc++;
      }
      var solid = (lc + rc) > 300;
      if (solid && !inBand) { inBand = true; gy = y; }
      if (inBand && y === gy + 6) {
        var leftPx = 0;
        for (var x2 = 0; x2 < W; x2++) {
          var i2 = (y * W + x2) * 4;
          if (isLeft(img[i2], img[i2 + 1], img[i2 + 2])) leftPx++;
        }
        res.push({ gy: gy, split: leftPx });
      }
      if (!solid) inBand = false;
    }
    res.sort(function (a, b) { return b.gy - a.gy; });
    return res;
  }

  function moveTo(x) {
    var r = cv.getBoundingClientRect();
    cv.dispatchEvent(new PointerEvent('pointermove', {
      clientX: r.left + (x / W) * r.width,
      clientY: r.top + (PY / H) * r.height,
      bubbles: true
    }));
  }

  var spawnCount = 0, prevGates = [], lastKey = '', lastMode = '', victory = false;
  function tick() {
    if (victory) return;
    var stageTxt = document.getElementById('stageTxt').textContent;
    var m = stageTxt.match(/第 (\d+) \/ (\d+) 关 · (\S+)/);
    if (!m) return;
    var st = parseInt(m[1], 10) - 1, mode = m[3];
    var key = st + '|' + mode;
    var gates = scan();
    var fresh = 0;
    for (var i = 0; i < gates.length; i++) {
      var matched = false;
      for (var j = 0; j < prevGates.length; j++) {
        var d = gates[i].gy - prevGates[j].gy;
        if (d >= 0 && d < 40) { matched = true; break; }
      }
      if (!matched) fresh++;
    }
    if (key !== lastKey) { spawnCount = fresh; lastKey = key; }
    else { spawnCount += fresh; }
    if (spawnCount > GATES[st].length) spawnCount = GATES[st].length;
    prevGates = gates;

    var count = parseInt(document.getElementById('cnt').textContent, 10) || 0;
    if (mode !== '选门') { moveTo(W / 2); }
    if (mode === '选门') {
      for (var k = 0; k < gates.length; k++) {
        var idx = spawnCount - gates.length + k;
        if (idx < 0 || idx >= GATES[st].length) continue;
        if (gates[k].gy >= 448) continue; // 已过判定线
        var pair = GATES[st][idx];
        var pick = choose(count, PO[pair[0]], PO[pair[1]]);
        var tx = pick.side === 0 ? gates[k].split / 2 : gates[k].split + (W - gates[k].split) / 2;
        moveTo(tx);
        var tag = 'st' + (st + 1) + ' gate' + idx + ' count' + count + ' pick ' + pair[pick.side] + '=' + pick.val + ' split=' + gates[k].split;
        if (log[log.length - 1] !== tag) log.push(tag);
        break;
      }
    }
    var ov = document.getElementById('overlay').classList.contains('on');
    if (ov) {
      victory = true;
      log.push('OVERLAY: ' + document.getElementById('ovTag').textContent + ' | ' + document.getElementById('ovTitle').textContent);
    }
  }
  window.__botTimer = setInterval(tick, 28);
};
