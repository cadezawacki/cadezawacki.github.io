/* Unit tests for the Photo Edit widget's pure model: matrices, crop / turn /
 * flip / straighten / resize geometry, the edit stack with undo / redo, color
 * adjustments, pixelate and blur on small pixel arrays, note-token handling
 * and in-place replacement, metadata detection, and the target-size quality
 * search with a fake encoder.
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/photoedit/photoedit.test.js */
'use strict';
var assert = require('assert');
var M = require('./photoedit.js');

var passed = 0, pending = [];
function test(name, fn) {
  try {
    var r = fn();
    if (r && typeof r.then === 'function') {
      pending.push(r.then(function () { passed++; }, function (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }));
    } else passed++;
  } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
function near(a, b, eps, msg) {
  if (Math.abs(a - b) > (eps == null ? 1e-6 : eps)) assert.fail((msg || '') + ' expected ' + b + ' got ' + a);
}
function nearPt(p, q, eps, msg) { near(p[0], q[0], eps, (msg || '') + ' x'); near(p[1], q[1], eps, (msg || '') + ' y'); }
function nearRect(r, q, eps, msg) { ['x', 'y', 'w', 'h'].forEach(function (k) { near(r[k], q[k], eps, (msg || '') + ' ' + k); }); }
function px(w, h, fn) {
  var d = new Uint8ClampedArray(w * h * 4);
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    var c = fn(x, y), i = (y * w + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c.length > 3 ? c[3] : 255;
  }
  return d;
}
function at(d, w, x, y) { var i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; }
// tiny deterministic PRNG
var seed = 12345;
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

// ---------------------------------------------------------------- matrices
test('matrices: multiply, invert, apply, scale', function () {
  var a = M.mMul(M.mT(5, -3), M.mMul(M.mR(0.7), M.mS(2, 3)));
  var inv = M.mInv(a), id = M.mMul(a, inv);
  [1, 0, 0, 1, 0, 0].forEach(function (v, i) { near(id[i], v, 1e-9); });
  nearPt(M.mApply(a, 0, 0), [5, -3]);
  var p = M.mApply(a, 4, -7), back = M.mApply(inv, p[0], p[1]);
  nearPt(back, [4, -7], 1e-9);
  near(M.mScaleOf(a), Math.sqrt(6), 1e-9);
  near(M.mScaleOf(M.mR(1.2)), 1, 1e-12);
  // order: mMul(p, q) applies q first
  nearPt(M.mApply(M.mMul(M.mT(10, 0), M.mS(2)), 1, 1), [12, 2]);
});

// ---------------------------------------------------------------- orientation
test('orientation: quarter turns and mirrors map the corners', function () {
  var W = 4, H = 2;
  function corners(q, fh, fv) { var m = M.orientMatrix(W, H, q, fh, fv); return [[0, 0], [W, 0], [W, H], [0, H]].map(function (p) { return M.mApply(m, p[0], p[1]); }); }
  assert.deepStrictEqual(M.frameSize(W, H, 1), { w: 2, h: 4 });
  assert.deepStrictEqual(M.frameSize(W, H, 2), { w: 4, h: 2 });
  // clockwise: top-left → top-right of the turned frame (2×4)
  var c1 = corners(1);
  nearPt(c1[0], [2, 0]); nearPt(c1[1], [2, 4]); nearPt(c1[2], [0, 4]); nearPt(c1[3], [0, 0]);
  var c2 = corners(2);
  nearPt(c2[0], [4, 2]); nearPt(c2[2], [0, 0]);
  var c3 = corners(3);   // counter-clockwise: top-left → bottom-left
  nearPt(c3[0], [0, 4]); nearPt(c3[1], [0, 0]);
  var f = corners(0, true, false);
  nearPt(f[0], [4, 0]); nearPt(f[1], [0, 0]);
  var v = corners(0, false, true);
  nearPt(v[0], [0, 2]);
  var both = corners(1, true, true);   // a turn plus both mirrors = the opposite turn
  var c3b = corners(3);
  both.forEach(function (p, i) { nearPt(p, c3b[i]); });
});

test('straighten: zoom fills the frame exactly (no empty corners), any aspect', function () {
  near(M.straightenZoom(400, 300, 0), 1);
  near(M.straightenZoom(200, 100, 90), 2, 1e-9);
  [[400, 300], [300, 400], [100, 100], [1000, 200]].forEach(function (fs) {
    [-45, -12.5, -3, 1, 7.5, 30, 45].forEach(function (deg) {
      var fw = fs[0], fh = fs[1], z = M.straightenZoom(fw, fh, deg);
      // frame corners pulled back into the turned picture must land inside it
      var exact = M.mMul(M.mT(fw / 2, fh / 2), M.mMul(M.mR(deg * Math.PI / 180), M.mMul(M.mS(z), M.mT(-fw / 2, -fh / 2))));
      var inv = M.mInv(exact), touch = false;
      [[0, 0], [fw, 0], [fw, fh], [0, fh]].forEach(function (c) {
        var p = M.mApply(inv, c[0], c[1]);
        assert.ok(p[0] >= -1e-6 && p[0] <= fw + 1e-6 && p[1] >= -1e-6 && p[1] <= fh + 1e-6, fs + ' ' + deg + ' corner outside');
        if (Math.abs(p[0]) < 1e-6 || Math.abs(p[0] - fw) < 1e-6 || Math.abs(p[1]) < 1e-6 || Math.abs(p[1] - fh) < 1e-6) touch = true;
      });
      assert.ok(touch, 'zoom is minimal (a corner touches) ' + fs + ' ' + deg);
      // the matrix the app uses adds a hair more, still inside
      var inv2 = M.mInv(M.straightenMatrix(fw, fh, deg));
      [[0, 0], [fw, fh]].forEach(function (c) { var p = M.mApply(inv2, c[0], c[1]); assert.ok(p[0] > 0 && p[0] < fw && p[1] > 0 && p[1] < fh); });
    });
  });
});

// ---------------------------------------------------------------- build matrix
test('buildMatrix: crop corners land on the output corners; resize and scale', function () {
  var W = 400, H = 300, s = M.emptyState();
  var mm = M.buildMatrix(s, W, H);
  assert.strictEqual(mm.w, 400); assert.strictEqual(mm.h, 300);
  nearPt(M.mApply(mm.m, 400, 300), [400, 300]);
  s.crop = { x: 0.25, y: 0.5, w: 0.5, h: 0.25 };   // frame px: x 100, y 150, 200 × 75
  mm = M.buildMatrix(s, W, H);
  assert.strictEqual(mm.w, 200); assert.strictEqual(mm.h, 75);
  nearPt(M.mApply(mm.m, 100, 150), [0, 0]);
  nearPt(M.mApply(mm.m, 300, 225), [200, 75]);
  var full = M.buildMatrix(s, W, H, { full: true });
  assert.strictEqual(full.w, 400);
  nearPt(M.mApply(full.m, 100, 150), [100, 150]);
  s.sx = 0.5; s.sy = 2;
  var r = M.buildMatrix(s, W, H, { resize: true });
  assert.strictEqual(r.w, 100); assert.strictEqual(r.h, 150);
  nearPt(M.mApply(r.m, 300, 225), [100, 150]);
  var p = M.buildMatrix(s, W, H, { scale: 0.5 });
  assert.strictEqual(p.w, 100); assert.strictEqual(p.h, 38);
  var forced = M.buildMatrix(s, W, H, { resize: true, w: 50, h: 75 });
  nearPt(M.mApply(forced.m, 300, 225), [50, 75]);
  var os = M.outputSize(s, W, H);
  near(os.cw, 200); near(os.ch, 75); assert.strictEqual(os.w, 100); assert.strictEqual(os.h, 150);
  // turned: the frame is 300 × 400
  var t = M.emptyState(); t.q = 1;
  var tm = M.buildMatrix(t, W, H);
  assert.strictEqual(tm.w, 300); assert.strictEqual(tm.h, 400);
  nearPt(M.mApply(tm.m, 0, 0), [300, 0]);
});

function randomState() {
  var s = M.emptyState();
  s.q = Math.floor(rnd() * 4); s.fh = rnd() < 0.5; s.fv = rnd() < 0.5;
  s.st = Math.round((rnd() * 60 - 30) * 10) / 10;
  if (rnd() < 0.8) { var x = rnd() * 0.4, y = rnd() * 0.4; s.crop = { x: x, y: y, w: 0.2 + rnd() * (0.6 - x), h: 0.2 + rnd() * (0.6 - y) }; }
  s.sx = 0.5 + rnd(); s.sy = rnd() < 0.5 ? s.sx : 0.5 + rnd();
  return s;
}
test('rotateState: turning the state = turning the output (with crop, mirrors, straighten, resize)', function () {
  var W = 640, H = 480;
  for (var n = 0; n < 80; n++) {
    var s = randomState(), dir = rnd() < 0.5 ? 1 : -1, t = M.rotateState(s, dir);
    var a = M.buildMatrix(s, W, H, { resize: true }), b = M.buildMatrix(t, W, H, { resize: true });
    near(b.w, a.h, 1.01); near(b.h, a.w, 1.01);
    for (var k = 0; k < 5; k++) {
      // in output fractions: clockwise (u, v) → (1 − v, u); counter-clockwise (u, v) → (v, 1 − u)
      var p = [rnd() * W, rnd() * H], o = M.mApply(a.m, p[0], p[1]), o2 = M.mApply(b.m, p[0], p[1]);
      var u = o[0] / a.w, v = o[1] / a.h;
      var exp = dir > 0 ? [1 - v, u] : [v, 1 - u];
      nearPt([o2[0] / b.w, o2[1] / b.h], exp, 1e-9, 'run ' + n);
    }
  }
});
test('rotateState: four turns (or there and back) restore the state', function () {
  for (var n = 0; n < 20; n++) {
    var s = randomState(), r = s;
    for (var i = 0; i < 4; i++) r = M.rotateState(r, 1);
    assert.strictEqual(r.q, s.q); assert.strictEqual(r.fh, s.fh); assert.strictEqual(r.fv, s.fv);
    near(r.sx, s.sx); near(r.sy, s.sy); near(r.st, s.st);
    if (s.crop) nearRect(r.crop, s.crop, 1e-12); else assert.strictEqual(r.crop, null);
    var back = M.rotateState(M.rotateState(s, 1), -1);
    assert.deepStrictEqual(back.crop, s.crop ? back.crop : null);
    if (s.crop) nearRect(back.crop, s.crop, 1e-12);
  }
});
test('flipState: mirroring the state = mirroring the output', function () {
  var W = 500, H = 320;
  for (var n = 0; n < 40; n++) {
    var s = randomState(), axis = rnd() < 0.5 ? 'h' : 'v', t = M.flipState(s, axis);
    var a = M.buildMatrix(s, W, H), b = M.buildMatrix(t, W, H);
    assert.strictEqual(a.w, b.w); assert.strictEqual(a.h, b.h);
    for (var k = 0; k < 5; k++) {
      var p = [rnd() * W, rnd() * H], o = M.mApply(a.m, p[0], p[1]), o2 = M.mApply(b.m, p[0], p[1]);
      if (axis === 'h') nearPt(o2, [a.w - o[0], o[1]], 1e-6, 'h ' + n); else nearPt(o2, [o[0], a.h - o[1]], 1e-6, 'v ' + n);
    }
    var twice = M.flipState(t, axis);
    assert.strictEqual(twice.fh, s.fh); assert.strictEqual(twice.fv, s.fv); near(twice.st, s.st);
  }
  assert.ok(!Object.is(M.flipState(M.emptyState(), 'h').st, -0), 'no negative zero');
});
test('withCrop / withStraighten / withResize / resetGeometry', function () {
  var s = M.emptyState();
  assert.strictEqual(M.withCrop(s, { x: 0, y: 0, w: 400, h: 300 }, 400, 300).crop, null);
  assert.strictEqual(M.withCrop(s, { x: 0.3, y: 0.2, w: 399.5, h: 299.6 }, 400, 300).crop, null);
  nearRect(M.withCrop(s, { x: 40, y: 30, w: 200, h: 150 }, 400, 300).crop, { x: 0.1, y: 0.1, w: 0.5, h: 0.5 });
  assert.strictEqual(M.withStraighten(s, 99).st, 45);
  assert.strictEqual(M.withStraighten(s, 3.14159).st, 3.1);
  var r = M.withResize(s, 0.5, 0.25);
  assert.strictEqual(r.sx, 0.5); assert.strictEqual(s.sx, 1, 'original untouched');
  var g = M.resetGeometry(M.rotateState(M.withStraighten(r, 10), 1));
  assert.strictEqual(g.q, 0); assert.strictEqual(g.st, 0); assert.strictEqual(g.sx, 1); assert.strictEqual(g.crop, null);
  var adj = M.withAdj(s, 'con', 250);
  assert.strictEqual(adj.adj.con, 100); assert.strictEqual(s.adj.con, 0);
  assert.strictEqual(M.withAdj(s, 'sharp', -20).adj.sharp, 0);
  assert.ok(M.isIdentityAdj(M.withAdj(adj, '*').adj));
});

// ---------------------------------------------------------------- crop handles
test('cropDrag: move and free resize clamp to the frame and the minimum', function () {
  var o = { bw: 400, bh: 300, min: 20 }, r = { x: 100, y: 100, w: 100, h: 100 };
  assert.deepStrictEqual(M.cropDrag(r, 'move', 500, -500, o), { x: 300, y: 0, w: 100, h: 100 });
  assert.deepStrictEqual(M.cropDrag(r, 'se', 30, 40, o), { x: 100, y: 100, w: 130, h: 140 });
  assert.deepStrictEqual(M.cropDrag(r, 'nw', -500, -500, o), { x: 0, y: 0, w: 200, h: 200 });
  assert.deepStrictEqual(M.cropDrag(r, 'e', -500, 0, o), { x: 100, y: 100, w: 20, h: 100 });
  assert.deepStrictEqual(M.cropDrag(r, 'n', 0, 300, o), { x: 100, y: 180, w: 100, h: 20 });
  assert.deepStrictEqual(M.cropDrag(r, 's', 0, 1000, o), { x: 100, y: 100, w: 100, h: 200 });
  assert.deepStrictEqual(M.cropDrag(r, 'w', -30, 999, o), { x: 70, y: 100, w: 130, h: 100 });
});
test('cropDrag: aspect-locked corners keep the ratio and the opposite corner', function () {
  var o = { bw: 400, bh: 300, min: 20, aspect: 4 / 3 }, r = { x: 100, y: 75, w: 120, h: 90 };
  var a = M.cropDrag(r, 'se', 40, 5, o);
  near(a.w / a.h, 4 / 3); near(a.x, 100); near(a.y, 75); near(a.w, 160);
  var b = M.cropDrag(r, 'se', 0, 60, o);   // the bigger relative change wins
  near(b.h, 150); near(b.w, 200);
  var c = M.cropDrag(r, 'nw', -1000, -1000, o);   // clamps at the frame, ratio kept
  near(c.w / c.h, 4 / 3); near(c.x + c.w, 220); near(c.y + c.h, 165); assert.ok(c.x >= -1e-9 && c.y >= -1e-9);
  near(c.y, 0);
  var d = M.cropDrag(r, 'ne', -1000, 1000, o);   // shrink to the minimum
  near(d.w / d.h, 4 / 3); near(d.h, 20); near(d.x, 100); near(d.y + d.h, 165);
  var e = M.cropDrag(r, 'sw', -50, 0, o);
  near(e.x + e.w, 220); near(e.y, 75); near(e.w, 170); near(e.h, 127.5);
});
test('cropDrag: aspect-locked edges keep the ratio about the middle and stay inside', function () {
  var o = { bw: 400, bh: 300, aspect: 1, min: 10 }, r = { x: 100, y: 100, w: 100, h: 100 };
  var a = M.cropDrag(r, 'e', 50, 0, o);
  near(a.w, 150); near(a.h, 150); near(a.x, 100); near(a.y + a.h / 2, 150);
  var b = M.cropDrag(r, 'e', 900, 0, o);   // height limit: 2·min(150, 150) = 300 → but width limit 300
  near(b.w, 300); near(b.h, 300); near(b.y, 0);
  var c = M.cropDrag(r, 's', 0, 900, o);   // width limit 2·min(150, 250) = 300 about cx 150 → 0..300, height 200 max
  near(c.h, 200); near(c.w, 200); near(c.y, 100); near(c.x, 50);
  var d = M.cropDrag(r, 'n', 0, 95, o);
  near(d.h, 10); near(d.w, 10); near(d.y + d.h, 200);
});
test('fitAspect / aspectValue', function () {
  nearRect(M.fitAspect(1, 400, 300), { x: 50, y: 0, w: 300, h: 300 });
  nearRect(M.fitAspect(16 / 9, 400, 300), { x: 0, y: 37.5, w: 400, h: 225 });
  nearRect(M.fitAspect(1, 400, 300, 10, 10), { x: 0, y: 0, w: 300, h: 300 });
  near(M.aspectValue('4:3', false), 4 / 3); near(M.aspectValue('4:3', true), 3 / 4);
  near(M.aspectValue('1:1', true), 1); assert.strictEqual(M.aspectValue('free'), 0);
  near(M.aspectValue('orig', false, 300, 400), 0.75);
});

// ---------------------------------------------------------------- resize / export
test('resizeFrom: px and %, locked and free', function () {
  var cur = { sx: 1, sy: 1 };
  var a = M.resizeFrom(400, 300, cur, { w: 200, lock: true });
  near(a.sx, 0.5); near(a.sy, 0.5);
  var b = M.resizeFrom(400, 300, cur, { h: 150, lock: false });
  near(b.sx, 1); near(b.sy, 0.5);
  var c = M.resizeFrom(400, 300, { sx: 0.5, sy: 0.5 }, { pctW: 25, lock: true });
  near(c.sx, 0.25); near(c.sy, 0.25);
  var d = M.resizeFrom(400, 300, cur, { w: 0, lock: true });
  near(d.sx, 1 / 400);
  var e = M.resizeFrom(400, 300, cur, { w: 1e9, lock: true });
  near(e.sx * 400, M.MAX_DIM);
  var f = M.resizeFrom(400, 300, cur, { w: 'junk', lock: true });
  near(f.sx, 1);
});
test('exportDims: longest-side cap and pixel-count cap', function () {
  assert.deepStrictEqual(M.exportDims(4000, 3000, 0, 0), { w: 4000, h: 3000, s: 1 });
  var a = M.exportDims(4000, 3000, 1600, 0);
  assert.strictEqual(a.w, 1600); assert.strictEqual(a.h, 1200);
  var b = M.exportDims(3000, 4000, 800, 0);
  assert.strictEqual(b.h, 800); assert.strictEqual(b.w, 600);
  var c = M.exportDims(8000, 6000, 0, 16777216);
  assert.ok(c.w * c.h <= 16777216 + 8000); near(c.w / c.h, 4 / 3, 0.001);
  var d = M.exportDims(500, 400, 800, 16777216);
  assert.deepStrictEqual(d, { w: 500, h: 400, s: 1 });
  var e = M.fitWithin(6000, 4000, 2048, 3.2e6);
  assert.ok(e.w <= 2048 && e.w * e.h <= 3.2e6 + 3000);
});

// ---------------------------------------------------------------- edit stack
test('History: push, undo, redo, the redo tail drops on a new edit', function () {
  var s0 = M.emptyState(), h = new M.History(s0);
  assert.ok(!h.canUndo() && !h.canRedo()); assert.strictEqual(h.undo(), null);
  var s1 = M.withAdj(s0, 'exp', 10), s2 = M.rotateState(s1, 1), s3 = M.flipState(s2, 'h');
  h.push(s1, 'Exposure'); h.push(s2, 'Rotate'); h.push(s3, 'Flip');
  assert.strictEqual(h.count(), 3); assert.strictEqual(h.undoLabel(), 'Flip');
  assert.strictEqual(h.undo(), s2); assert.strictEqual(h.redoLabel(), 'Flip'); assert.strictEqual(h.undoLabel(), 'Rotate');
  assert.strictEqual(h.undo(), s1); assert.strictEqual(h.undo(), s0); assert.strictEqual(h.undo(), null);
  assert.strictEqual(h.current(), s0, 'the original stays the base');
  assert.strictEqual(h.redo(), s1); assert.strictEqual(h.redo(), s2);
  var s4 = M.withAdj(s2, 'con', 20);
  h.push(s4, 'Contrast');
  assert.ok(!h.canRedo(), 'redo tail dropped'); assert.strictEqual(h.count(), 3);
  assert.strictEqual(h.undo(), s2);
});
test('History: same-key pushes coalesce into one step until sealed / undone', function () {
  var h = new M.History(M.emptyState()), s = h.current();
  h.push(M.withAdj(s, 'con', 5), 'Contrast', 'adj:con');
  h.push(M.withAdj(s, 'con', 15), 'Contrast', 'adj:con');
  h.push(M.withAdj(s, 'con', 25), 'Contrast', 'adj:con');
  assert.strictEqual(h.count(), 1); assert.strictEqual(h.current().adj.con, 25);
  h.push(M.withAdj(h.current(), 'sat', 5), 'Saturation', 'adj:sat');
  h.push(M.withAdj(h.current(), 'con', 30), 'Contrast', 'adj:con');
  assert.strictEqual(h.count(), 3);
  h.seal();
  h.push(M.withAdj(h.current(), 'con', 40), 'Contrast', 'adj:con');
  assert.strictEqual(h.count(), 4, 'sealed → new step');
  h.undo();
  h.push(M.withAdj(h.current(), 'con', 50), 'Contrast', 'adj:con');
  assert.strictEqual(h.count(), 4, 'after undo the next same-key push is its own step (replaces the redo tail)');
  assert.strictEqual(h.current().adj.con, 50);
  assert.strictEqual(h.undo().adj.con, 30);
  // the very first entry (the original) never coalesces
  var g = new M.History(M.emptyState());
  g.list[0].key = 'x';
  g.push(M.withAdj(g.current(), 'exp', 1), 'E', 'x');
  assert.strictEqual(g.count(), 1);
});
test('History: max trims the oldest steps but keeps the original', function () {
  var base = M.emptyState(), h = new M.History(base, 5), s = base;
  for (var i = 1; i <= 12; i++) { s = M.withAdj(s, 'exp', i); h.push(s, 'E' + i); }
  assert.strictEqual(h.list.length, 5); assert.strictEqual(h.current().adj.exp, 12);
  var n = 0; while (h.undo()) n++;
  assert.strictEqual(n, 4); assert.strictEqual(h.current(), base);
});
test('History: JSON round trip through normalizeState', function () {
  var h = new M.History(M.emptyState()), s = h.current();
  s = M.addMark(M.rotateState(s, 1), { id: 'm0', k: 'arrow', pts: [[1, 2], [30, 40]], c: '#E23B3B', w: 4 });
  h.push(s, 'Arrow'); h.push(M.withAdj(s, 'sat', -40), 'Saturation'); h.undo();
  var back = M.History.from(JSON.parse(JSON.stringify(h.toJSON())));
  assert.strictEqual(back.i, 1); assert.strictEqual(back.count(), 2);
  assert.strictEqual(back.current().q, 1); assert.strictEqual(back.current().marks[0].c, '#e23b3b');
  assert.strictEqual(back.redo().adj.sat, -40);
  assert.strictEqual(M.History.from(null), null); assert.strictEqual(M.History.from({ list: [] }), null);
  var odd = M.History.from({ list: [{ s: null }, { s: { q: 7 } }], i: 99 });
  assert.strictEqual(odd.i, 1); assert.strictEqual(odd.current().q, 3);
});
test('normalizeState: junk in, a valid state out', function () {
  var s = M.normalizeState({
    q: -1, fh: 1, st: 300, crop: { x: 0.9, y: -2, w: 5, h: 0.5 }, sx: 'a', sy: 0, adj: { exp: 500, sharp: -9, con: '12.6' },
    marks: [
      { k: 'box', pts: [[0, 0], [1, 0], [1, 1], [0, 1]], c: 'red', id: 'm1' },
      { k: 'box', pts: [[0, 0]] },
      { k: 'text', pts: [[5, 5]], text: '   ', size: 10 },
      { k: 'text', pts: [[5, 5]], text: 'Hi', size: -4, id: 'm1' },
      { k: 'redact', pts: [[0, 0], [1, 0], [1, 1], [0, 1]], mode: 'erase' },
      { k: 'nope', pts: [[0, 0]] },
      { k: 'pen', pts: [[0, 0], ['x', 1], [2, 2]] },
      null
    ]
  });
  assert.strictEqual(s.q, 3); assert.strictEqual(s.fh, true); assert.strictEqual(s.st, 45);
  nearRect(s.crop, { x: 0.9, y: 0, w: 0.1, h: 0.5 }, 1e-9);
  assert.strictEqual(s.sx, 1); assert.strictEqual(s.sy, 1e-4);
  assert.deepStrictEqual(s.adj, { exp: 100, bri: 0, con: 13, sat: 0, warm: 0, sharp: 0 });
  assert.deepStrictEqual(s.marks.map(function (m) { return m.k; }), ['box', 'text', 'redact', 'pen']);
  assert.strictEqual(s.marks[0].c, '#e23b3b'); assert.strictEqual(s.marks[1].size, 1);
  assert.notStrictEqual(s.marks[0].id, s.marks[1].id, 'ids made unique');
  assert.strictEqual(s.marks[2].mode, 'pixel'); assert.strictEqual(s.marks[3].pts.length, 2);
  assert.strictEqual(M.normalizeState({ crop: { x: 0, y: 0, w: 1, h: 1 } }).crop, null);
  assert.deepStrictEqual(M.normalizeState(undefined), M.emptyState());
});

// ---------------------------------------------------------------- marks
test('marks: geometry follows turns; rect marks keep covering their content', function () {
  var W = 400, H = 300, s = M.emptyState();
  var box = { id: 'm0', k: 'box', pts: M.rectCorners(100, 50, 200, 150), c: '#2f7ef0', w: 4 };
  var g = M.markGeom(box, M.buildMatrix(s, W, H).m);
  nearRect(g.r, { x: 100, y: 50, w: 100, h: 100 }); nearRect(g.box, { x: 98, y: 48, w: 104, h: 104 });
  var t = M.rotateState(s, 1), g2 = M.markGeom(box, M.buildMatrix(t, W, H).m);
  nearRect(g2.r, { x: 150, y: 100, w: 100, h: 100 });   // (x, y) → (300 − y, x)
  // a crop moves and scales it with the picture
  var c = M.withCrop(s, { x: 100, y: 50, w: 200, h: 150 }, W, H);
  var g3 = M.markGeom(box, M.buildMatrix(c, W, H, { scale: 0.5 }).m);
  nearRect(g3.r, { x: 0, y: 0, w: 50, h: 50 }); near(g3.lw, 2);
  // straightened: the box's output rect still contains its original content
  var st = M.withStraighten(s, 20), m = M.buildMatrix(st, W, H).m, g4 = M.markGeom(box, m);
  M.rectCorners(100, 50, 200, 150).forEach(function (p) {
    var o = M.mApply(m, p[0], p[1]);
    assert.ok(o[0] >= g4.r.x - 1e-9 && o[0] <= g4.r.x + g4.r.w + 1e-9 && o[1] >= g4.r.y - 1e-9 && o[1] <= g4.r.y + g4.r.h + 1e-9);
  });
});
test('marks: text and step geometry, hit tests pick the topmost match', function () {
  var m = [2, 0, 0, 2, 0, 0];
  var text = { id: 'm0', k: 'text', pts: [[50, 50]], text: 'ab\ncdef', size: 10, c: '#111111', w: 0 };
  var g = M.markGeom(text, m, function (t, px) { return t.length * px * 0.5; });
  near(g.size, 20); nearRect(g.r, { x: 80, y: 75, w: 40, h: 50 });   // centered on (100, 100)
  var step = { id: 'm1', k: 'step', pts: [[10, 10]], r: 5, c: '#e23b3b', w: 0 };
  nearRect(M.markGeom(step, m).r, { x: 10, y: 10, w: 20, h: 20 });
  var pen = { id: 'm2', k: 'pen', pts: [[0, 0], [100, 0]], c: '#e23b3b', w: 2 };
  var box = { id: 'm3', k: 'box', pts: M.rectCorners(0, -10, 40, 10), c: '#e23b3b', w: 2 };
  var marks = [pen, box, text, step];
  assert.strictEqual(M.hitTest(marks, M.mS(1), 30, 0, 4), box, 'topmost wins');
  assert.strictEqual(M.hitTest(marks, M.mS(1), 30, 0, 4, function (k) { return k.k === 'pen'; }), pen);
  assert.strictEqual(M.hitTest(marks, M.mS(1), 80, 3.5, 3), pen, 'near the stroke');
  assert.strictEqual(M.hitTest(marks, M.mS(1), 80, 9, 3), null);
  assert.strictEqual(M.hitTest(marks, M.mS(1), 14, 14, 0), step);
  near(M.polyDist([[0, 0], [10, 0], [10, 10]], 13, 5), 3);
  near(M.polyDist([[3, 4]], 0, 0), 5);
});
test('marks: move, ids, step numbers, add / replace / remove / set', function () {
  var a = { id: 'm0', k: 'arrow', pts: [[0, 0], [10, 10]], c: '#e23b3b', w: 3 };
  var b = M.moveMark(a, 5, -2);
  assert.deepStrictEqual(b.pts, [[5, -2], [15, 8]]); assert.deepStrictEqual(a.pts, [[0, 0], [10, 10]]); assert.strictEqual(b.c, a.c);
  assert.strictEqual(M.nextId([]), 'm0');
  assert.strictEqual(M.nextId([{ id: 'm9' }, { id: 'ma' }, { id: 'zz?' }]), 'mb');
  var marks = [{ id: 'm0', k: 'step' }, { id: 'm1', k: 'box' }, { id: 'm2', k: 'step' }, { id: 'm3', k: 'step' }];
  assert.strictEqual(M.stepNumber(marks, 'm2'), 2); assert.strictEqual(M.stepNumber(marks, 'm3'), 3);
  assert.strictEqual(M.stepNumber(marks, 'new'), 4);
  assert.strictEqual(M.stepNumber(marks.filter(function (x) { return x.id !== 'm0'; }), 'm3'), 2, 'renumbers after a delete');
  var s = M.addMark(M.emptyState(), a);
  var s2 = M.replaceMark(s, b);
  assert.strictEqual(s.marks[0], a); assert.strictEqual(s2.marks[0], b);
  var s3 = M.setMarkProp(s2, 'm0', 'c', '#16a34a');
  assert.strictEqual(s3.marks[0].c, '#16a34a'); assert.strictEqual(s2.marks[0].c, '#e23b3b');
  assert.strictEqual(M.removeMark(s3, 'm0').marks.length, 0); assert.strictEqual(s3.marks.length, 1);
  var pts = [[0, 0], [0.2, 0], [0.4, 0], [3, 0], [3.1, 0], [10, 0]];
  assert.deepStrictEqual(M.simplify(pts, 1), [[0, 0], [3, 0], [10, 0]]);
  assert.ok(M.redactBlock(200, 200) >= 4 && M.redactBlock(10, 10) === 4);
  assert.ok(M.redactRadius(400, 400) > M.redactRadius(40, 40));
});

// ---------------------------------------------------------------- color
test('adjust: identity is a no-op; alpha is never touched', function () {
  var d = px(4, 4, function (x, y) { return [x * 60, y * 60, 100, 77]; }), c = new Uint8ClampedArray(d);
  assert.strictEqual(M.applyAdjust(d, 4, 4, M.emptyAdj()), false);
  assert.deepStrictEqual(d, c);
  M.applyAdjust(d, 4, 4, { exp: 40, bri: 30, con: 50, sat: 60, warm: 70, sharp: 80 });
  for (var i = 3; i < d.length; i += 4) assert.strictEqual(d[i], 77);
});
test('adjust: exposure, brightness, contrast tone curves', function () {
  var up = M.toneLUTs({ exp: 50 }).r, down = M.toneLUTs({ exp: -50 }).r;
  for (var v = 1; v < 255; v++) {
    assert.ok(up[v] >= up[v - 1], 'monotone');
    assert.ok(up[v] >= v && down[v] <= v);
  }
  assert.strictEqual(up[0], 0); assert.strictEqual(down[255] < 255, true);
  near(down[128], 89, 3, 'one stop down ≈ half the light');
  var br = M.toneLUTs({ bri: 60 }).r;
  assert.strictEqual(br[0], 0); assert.strictEqual(br[255], 255); assert.ok(br[100] > 100);
  var co = M.toneLUTs({ con: 60 }).r, cn = M.toneLUTs({ con: -60 }).r;
  assert.ok(co[64] < 64 && co[192] > 192); assert.ok(cn[64] > 64 && cn[192] < 192);
  near(co[128], 128, 1); near(cn[128], 128, 1);
});
test('adjust: saturation −100 is gray; +100 spreads channels; warmth shifts red against blue', function () {
  var d = px(2, 1, function (x) { return x ? [200, 100, 50] : [30, 160, 220]; });
  M.applyAdjust(d, 2, 1, { sat: -100 });
  var a = at(d, 2, 0, 0), b = at(d, 2, 1, 0);
  assert.ok(Math.abs(a[0] - a[1]) <= 1 && Math.abs(a[1] - a[2]) <= 1);
  assert.ok(Math.abs(b[0] - b[2]) <= 1);
  var e = px(1, 1, function () { return [150, 120, 100]; });
  M.applyAdjust(e, 1, 1, { sat: 100 });
  assert.ok(e[0] > 150 && e[2] < 100);
  var w = px(1, 1, function () { return [128, 128, 128]; }), cl = px(1, 1, function () { return [128, 128, 128]; });
  M.applyAdjust(w, 1, 1, { warm: 100 }); M.applyAdjust(cl, 1, 1, { warm: -100 });
  assert.ok(w[0] > 128 && w[2] < 128 && w[1] >= 128); assert.ok(cl[0] < 128 && cl[2] > 128);
});
test('sharpen: flat stays flat, an edge gets steeper, 0 is a no-op', function () {
  var flat = px(5, 5, function () { return [90, 90, 90]; }), copy = new Uint8ClampedArray(flat);
  M.sharpen(flat, 5, 5, 1); assert.deepStrictEqual(flat, copy);
  var edge = px(6, 3, function (x) { return x < 3 ? [60, 60, 60] : [180, 180, 180]; });
  M.sharpen(edge, 6, 3, 0.5);
  assert.ok(at(edge, 6, 2, 1)[0] < 60, 'dark side darker'); assert.ok(at(edge, 6, 3, 1)[0] > 180, 'bright side brighter');
  assert.strictEqual(at(edge, 6, 0, 1)[0], 60, 'away from the edge unchanged');
  var e2 = px(3, 3, function (x) { return [x * 100, 0, 0]; }), c2 = new Uint8ClampedArray(e2);
  M.sharpen(e2, 3, 3, 0); assert.deepStrictEqual(e2, c2);
  var one = px(1, 1, function () { return [10, 20, 30]; });
  M.sharpen(one, 1, 1, 1); assert.deepStrictEqual(Array.from(one), [10, 20, 30, 255]);
});

// ---------------------------------------------------------------- redaction filters
test('pixelate: block averages inside the rect, nothing outside changes', function () {
  var w = 6, h = 4, d = px(w, h, function (x, y) { return [x * 10, y * 10, (x + y) * 5]; }), c = new Uint8ClampedArray(d);
  M.pixelate(d, w, h, 1, 0, 4, 4, 2);
  // block x1..2, y0..1: x 10,20 → avg 15; y 0,10 → 5
  assert.deepStrictEqual(at(d, w, 1, 0), [15, 5, 10, 255]); assert.deepStrictEqual(at(d, w, 2, 1), [15, 5, 10, 255]);
  assert.deepStrictEqual(at(d, w, 3, 2), [35, 25, 30, 255]);
  for (var y = 0; y < h; y++) { assert.deepStrictEqual(at(d, w, 0, y), at(c, w, 0, y)); assert.deepStrictEqual(at(d, w, 5, y), at(c, w, 5, y)); }
  // partial blocks at the edge of the rect, and a rect hanging off the image
  var e = px(5, 1, function (x) { return [x * 10, 0, 0]; });
  M.pixelate(e, 5, 1, 0, 0, 5, 1, 2);
  assert.deepStrictEqual([e[0], e[4], e[8], e[12], e[16]], [5, 5, 25, 25, 40]);
  var f = px(3, 3, function () { return [9, 9, 9]; }), fc = new Uint8ClampedArray(f);
  M.pixelate(f, 3, 3, -10, -10, 50, 50, 4); assert.deepStrictEqual(f, fc);
});
test('boxBlur: flat stays flat, an impulse spreads, outside the rect is untouched', function () {
  var w = 9, h = 9, flat = px(w, h, function () { return [70, 80, 90]; }), fc = new Uint8ClampedArray(flat);
  M.boxBlur(flat, w, h, 0, 0, w, h, 2, 3); assert.deepStrictEqual(flat, fc);
  var d = px(w, h, function (x, y) { return x === 4 && y === 4 ? [255, 255, 255] : [0, 0, 0]; });
  M.boxBlur(d, w, h, 0, 0, w, h, 1, 1);
  assert.strictEqual(at(d, w, 4, 4)[0], 28); assert.strictEqual(at(d, w, 3, 5)[0], 28); assert.strictEqual(at(d, w, 2, 4)[0], 0);
  var e = px(w, h, function (x, y) { return [x * 20, y * 20, 0]; }), ec = new Uint8ClampedArray(e);
  M.boxBlur(e, w, h, 2, 2, 4, 4, 3, 3);
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    if (x >= 2 && x < 6 && y >= 2 && y < 6) continue;
    assert.deepStrictEqual(at(e, w, x, y), at(ec, w, x, y));
  }
  // inside, values stay within the rect's own range (no bleed from outside)
  for (var yy = 2; yy < 6; yy++) for (var xx = 2; xx < 6; xx++) { var v = at(e, w, xx, yy); assert.ok(v[0] >= 40 && v[0] <= 100); }
  var g = px(3, 3, function () { return [1, 2, 3]; }), gc = new Uint8ClampedArray(g);
  M.boxBlur(g, 3, 3, 0, 0, 3, 3, 0, 3); assert.deepStrictEqual(g, gc);
});

// ---------------------------------------------------------------- note tokens
var H1 = '0123456789abcdef0123456789abcdef', H2 = 'fedcba9876543210fedcba9876543210';
var B64 = 'QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo=';
test('findTokens: refs, inline, widths; invalid ones are skipped', function () {
  var text = 'a ![img:w#' + H1 + '] b\n![img:j:' + B64 + '|w320]\n![img:' + B64 + ']\n![img:w#XYZ] ![img:j:abc] ![img:a#' + H2 + '|w64]';
  var t = M.findTokens(text);
  assert.strictEqual(t.length, 4);
  assert.deepStrictEqual([t[0].ref, t[0].code, t[0].data, t[0].from], [true, 'w', H1, 2]);
  assert.strictEqual(text.slice(t[0].from, t[0].to), t[0].tok);
  assert.deepStrictEqual([t[1].ref, t[1].code, t[1].w], [false, 'j', 320]);
  assert.deepStrictEqual([t[2].ref, t[2].code, t[2].data], [false, 'j', B64]);
  assert.deepStrictEqual([t[3].code, t[3].w], ['a', 64]);
  assert.strictEqual(M.findTokens(text, 0, 2).length, 2);
  assert.strictEqual(M.findTokens('no images').length, 0);
  assert.strictEqual(M.findTokens('x', 100).length, 0);
  assert.strictEqual(M.findTokens('![img:w#' + H1 + ']', 50)[0].from, 50);
});
test('tokenAt: the caret line, else the line above a blank line', function () {
  var tok = '![img:w#' + H1 + ']', tok2 = '![img:w#' + H2 + ']';
  var text = 'intro\n' + tok + '\n\nmore ' + tok2 + ' text\nend';
  var p1 = text.indexOf(tok);
  assert.strictEqual(M.tokenAt(text, p1).data, H1);
  assert.strictEqual(M.tokenAt(text, p1 + tok.length).data, H1);
  assert.strictEqual(M.tokenAt(text, p1 + tok.length + 1).data, H1, 'blank line below → the one above');
  assert.strictEqual(M.tokenAt(text, text.indexOf('more')).data, H2);
  assert.strictEqual(M.tokenAt(text, text.indexOf('end')), null);
  assert.strictEqual(M.tokenAt(text, 0), null);
  var two = tok + ' x ' + tok2;
  assert.strictEqual(M.tokenAt(two, two.length).data, H2, 'nearest on the line');
  assert.strictEqual(M.tokenAt(two, 2).data, H1);
  assert.strictEqual(M.tokenAt('', 0), null);
  assert.strictEqual(M.tokensInRange(text, 0, p1 + 3).length, 1);
  assert.strictEqual(M.tokensInRange(text, 0, 5).length, 0);
});
test('findTokenNear: the occurrence nearest the remembered spot', function () {
  var tok = '![img:w#' + H1 + ']', text = tok + '\nabc\n' + tok + '\n' + tok;
  assert.strictEqual(M.findTokenNear(text, tok, 0), 0);
  assert.strictEqual(M.findTokenNear(text, tok, text.lastIndexOf(tok) - 3), text.lastIndexOf(tok));
  assert.strictEqual(M.findTokenNear(text, tok, 50), text.indexOf(tok, 10));
  assert.strictEqual(M.findTokenNear(text, '![img:w#' + H2 + ']', 0), -1);
  assert.strictEqual(M.findTokenNear(text, '', 0), -1);
});
// Mimics the core: insertImageFile inserts "\n" + token + "\n" at the caret
// (the char before is "]", so the newline prefix is always there).
function coreInsert(text, at, tok) { return text.slice(0, at) + '\n' + tok + '\n' + text.slice(at); }
test('planReplace: the new picture takes the old one’s exact spot', function () {
  var old = '![img:w#' + H1 + ']', neu = '![img:a#' + H2 + ']';
  [
    ['a\n' + old + '\nb', 'a\n' + neu + '\nb'],
    [old, neu],
    ['x ' + old + ' y', 'x ' + neu + ' y'],
    ['top\n' + old, 'top\n' + neu],
    [old + '\n\nnext', neu + '\n\nnext']
  ].forEach(function (c) {
    var from = c[0].indexOf(old), after = coreInsert(c[0], from + old.length, neu);
    var plan = M.planReplace(after, from, old);
    assert.ok(plan, c[0]);
    assert.strictEqual(M.applyChanges(after, plan.changes), c[1]);
    assert.strictEqual(plan.newTok, neu);
  });
});
test('planReplace: carries the display width; refuses when nothing landed', function () {
  var old = '![img:w#' + H1 + '|w240]', neu = '![img:w#' + H2 + ']';
  var text = 'p\n' + old + '\nq', from = 2, after = coreInsert(text, from + old.length, neu);
  var plan = M.planReplace(after, from, old);
  assert.strictEqual(M.applyChanges(after, plan.changes), 'p\n![img:w#' + H2 + '|w240]\nq');
  assert.strictEqual(plan.newTok, '![img:w#' + H2 + '|w240]');
  assert.strictEqual(M.planReplace(text, from, old), null, 'no new token');
  assert.strictEqual(M.planReplace(after, from + 1, old), null, 'old token moved');
  var far = text.slice(0, from + old.length) + '\nsome words ' + neu + '\n' + text.slice(from + old.length);
  assert.strictEqual(M.planReplace(far, from, old), null, 'something else is there');
  var inl = '![img:j:' + B64 + ']', t2 = coreInsert('z' + inl, 1 + inl.length, neu);
  assert.strictEqual(M.applyChanges(t2, M.planReplace(t2, 1, inl).changes), 'z' + neu);
  assert.strictEqual(M.applyChanges('abcdef', [{ from: 1, to: 2, insert: 'X' }, { from: 4, to: 4, insert: 'Y' }]), 'aXcdYef');
});

// ---------------------------------------------------------------- metadata
// A minimal TIFF (EXIF) block: IFD0 with Make / Model / DateTime / Orientation
// and pointers to a GPS IFD and an Exif IFD.
function tiff(le, opts) {
  var bytes = [], data = [];
  function u16(v) { return le ? [v & 255, v >> 8 & 255] : [v >> 8 & 255, v & 255]; }
  function u32(v) { return le ? [v & 255, v >> 8 & 255, v >> 16 & 255, v >>> 24 & 255] : [v >>> 24 & 255, v >> 16 & 255, v >> 8 & 255, v & 255]; }
  var e0 = [], gps = opts.gps ? [[2, 5, 3, 0], [4, 5, 3, 0]] : null, ex = opts.dto ? [[0x9003, 2, opts.dto.length + 1, 'dto']] : null;
  if (opts.make) e0.push([0x010F, 2, opts.make.length + 1, 'make']);
  if (opts.model) e0.push([0x0110, 2, opts.model.length + 1, 'model']);
  if (opts.orient) e0.push([0x0112, 3, 1, opts.orient]);
  if (gps) e0.push([0x8825, 4, 1, 'gps']);
  if (ex) e0.push([0x8769, 4, 1, 'exif']);
  var ifd0 = 8, ifd0Len = 2 + e0.length * 12 + 4;
  var gpsOff = ifd0 + ifd0Len, gpsLen = gps ? 2 + gps.length * 12 + 4 : 0;
  var exOff = gpsOff + gpsLen, exLen = ex ? 2 + ex.length * 12 + 4 : 0;
  var dataOff = exOff + exLen;
  function strAt(s) { var o = dataOff + data.length; for (var i = 0; i < s.length; i++) data.push(s.charCodeAt(i)); data.push(0); return o; }
  function entry(e) {
    var out = u16(e[0]).concat(u16(e[1])).concat(u32(e[2])), v = e[3];
    if (v === 'make') return out.concat(u32(strAt(opts.make)));
    if (v === 'model') return out.concat(opts.model.length + 1 <= 4 ? padStr(opts.model) : u32(strAt(opts.model)));
    if (v === 'gps') return out.concat(u32(gpsOff));
    if (v === 'exif') return out.concat(u32(exOff));
    if (v === 'dto') return out.concat(u32(strAt(opts.dto)));
    if (e[1] === 3) return out.concat(u16(v)).concat([0, 0]);
    return out.concat(u32(strAt('\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0')));
  }
  function padStr(s) { var a = []; for (var i = 0; i < 4; i++) a.push(i < s.length ? s.charCodeAt(i) : 0); return a; }
  bytes = bytes.concat(le ? [0x49, 0x49] : [0x4D, 0x4D]).concat(u16(42)).concat(u32(ifd0));
  bytes = bytes.concat(u16(e0.length));
  e0.forEach(function (e) { bytes = bytes.concat(entry(e)); });
  bytes = bytes.concat(u32(0));
  if (gps) { bytes = bytes.concat(u16(gps.length)); gps.forEach(function (e) { bytes = bytes.concat(entry(e)); }); bytes = bytes.concat(u32(0)); }
  if (ex) { bytes = bytes.concat(u16(ex.length)); ex.forEach(function (e) { bytes = bytes.concat(entry(e)); }); bytes = bytes.concat(u32(0)); }
  return bytes.concat(data);
}
function ascii(s) { var a = []; for (var i = 0; i < s.length; i++) a.push(s.charCodeAt(i)); return a; }
function jpeg(segs) {
  var b = [0xFF, 0xD8];
  segs.forEach(function (s) { var len = s.data.length + 2; b = b.concat([0xFF, s.m, len >> 8, len & 255]).concat(s.data); });
  return new Uint8Array(b.concat([0xFF, 0xDA, 0, 4, 1, 2, 0xFF, 0xD9]));
}
function be32(v) { return [v >>> 24 & 255, v >> 16 & 255, v >> 8 & 255, v & 255]; }
function le32(v) { return [v & 255, v >> 8 & 255, v >> 16 & 255, v >>> 24 & 255]; }
test('metaInfo: JPEG EXIF with GPS, camera and date (both byte orders)', function () {
  [true, false].forEach(function (le) {
    var t = tiff(le, { make: 'Acme', model: 'Z1', orient: 6, gps: true, dto: '2026:05:04 10:11:12' });
    var info = M.metaInfo(jpeg([{ m: 0xE0, data: ascii('JFIF\0') }, { m: 0xE1, data: ascii('Exif\0\0').concat(t) }]));
    assert.strictEqual(info.type, 'jpeg'); assert.ok(info.exif, 'exif ' + le);
    assert.ok(info.gps, 'gps ' + le); assert.strictEqual(info.make, 'Acme'); assert.strictEqual(info.model, 'Z1');
    assert.strictEqual(info.orientation, 6); assert.strictEqual(info.date, '2026:05:04 10:11:12');
  });
  var noGps = M.metaInfo(jpeg([{ m: 0xE1, data: ascii('Exif\0\0').concat(tiff(true, { make: 'Acme Optics' })) }, { m: 0xE2, data: ascii('ICC_PROFILE\0') }, { m: 0xFE, data: ascii('hello') }]));
  assert.ok(noGps.exif && !noGps.gps && noGps.icc && noGps.text); assert.strictEqual(noGps.make, 'Acme Optics');
  var xmp = M.metaInfo(jpeg([{ m: 0xE1, data: ascii('http://ns.adobe.com/xap/1.0/\0<x/>') }]));
  assert.ok(xmp.xmp && !xmp.exif);
  var plain = M.metaInfo(jpeg([{ m: 0xE0, data: ascii('JFIF\0') }]));
  assert.ok(!plain.exif && !plain.gps && !plain.text);
});
test('metaInfo: PNG eXIf / text chunks, WebP EXIF / XMP chunks, junk', function () {
  function chunk(type, data) { return be32(data.length).concat(ascii(type)).concat(data).concat([0, 0, 0, 0]); }
  var png = [0x89].concat(ascii('PNG\r\n\x1a\n')).concat(chunk('IHDR', new Array(13).fill(0)))
    .concat(chunk('eXIf', tiff(false, { gps: true }))).concat(chunk('tEXt', ascii('Comment\0hi'))).concat(chunk('IEND', []));
  var p = M.metaInfo(new Uint8Array(png));
  assert.strictEqual(p.type, 'png'); assert.ok(p.exif && p.gps && p.text);
  function wchunk(cc, data) { var d = data.concat(data.length & 1 ? [0] : []); return ascii(cc).concat(le32(data.length)).concat(d); }
  var body = ascii('WEBP').concat(wchunk('VP8X', new Array(10).fill(0))).concat(wchunk('VP8 ', [1, 2, 3])).concat(wchunk('EXIF', tiff(true, { make: 'Acme', gps: true }))).concat(wchunk('XMP ', ascii('<x/>')));
  var w = M.metaInfo(new Uint8Array(ascii('RIFF').concat(le32(body.length)).concat(body)));
  assert.strictEqual(w.type, 'webp'); assert.ok(w.exif && w.gps && w.xmp); assert.strictEqual(w.make, 'Acme');
  var junk = M.metaInfo(new Uint8Array([0xFF, 0xD8, 0xFF, 0xE1, 0, 200, 69, 120, 105, 102, 0, 0, 0x49, 0x49, 42, 0, 255, 255, 255, 255]));
  assert.strictEqual(junk.type, 'jpeg'); assert.ok(!junk.gps);
  assert.strictEqual(M.metaInfo(new Uint8Array(4)).type, '');
  assert.strictEqual(M.metaInfo(null).exif, false);
  for (var n = 0; n < 200; n++) {   // random bytes never throw
    var r = new Uint8Array(64); for (var k = 0; k < 64; k++) r[k] = Math.floor(rnd() * 256);
    if (n % 3 === 0) { r[0] = 0xFF; r[1] = 0xD8; r[2] = 0xFF; r[3] = 0xE1; r[6] = 69; r[7] = 120; r[8] = 105; r[9] = 102; r[10] = 0; r[11] = 0; r[12] = 0x4D; r[13] = 0x4D; r[14] = 0; r[15] = 42; }
    M.metaInfo(r);
  }
});

// ---------------------------------------------------------------- size search
function fakeJpeg(scale, q) { return Math.round(scale * scale * (20000 + 600000 * q * q)); }
test('searchQuality: best quality that fits, with a fake encoder', function () {
  return Promise.all([
    M.searchQuality(function (q) { return fakeJpeg(1, q); }, 2e6).then(function (r) {
      assert.ok(r.fits); assert.strictEqual(r.q, 0.95); assert.strictEqual(r.tries, 1);
    }),
    M.searchQuality(function (q) { return fakeJpeg(1, q); }, 1000).then(function (r) {
      assert.ok(!r.fits); assert.strictEqual(r.q, 0.05); assert.strictEqual(r.tries, 2);
    }),
    M.searchQuality(function (q) { return Promise.resolve(fakeJpeg(1, q)); }, 200000, { steps: 10 }).then(function (r) {
      assert.ok(r.fits); assert.ok(r.size <= 200000);
      var exact = Math.sqrt((200000 - 20000) / 600000);   // ≈ 0.548
      assert.ok(r.q <= exact && r.q > exact - 0.02, 'q ' + r.q);
      assert.ok(r.tries <= 12);
    }),
    // a bumpy (non-monotonic) encoder: whatever comes back must still fit
    M.searchQuality(function (q) { return fakeJpeg(1, q) + (Math.round(q * 1000) % 3) * 9000; }, 150000).then(function (r) {
      assert.ok(r.fits && r.size <= 150000);
    })
  ]);
});
test('searchTarget: lossy shrinks the picture when quality alone can’t reach it', function () {
  return Promise.all([
    M.searchTarget(fakeJpeg, 500000).then(function (r) { assert.ok(r.fits); assert.strictEqual(r.scale, 1); assert.ok(r.q > 0.8); }),
    M.searchTarget(fakeJpeg, 60000).then(function (r) {
      assert.ok(r.fits && r.size <= 60000, JSON.stringify(r));
      assert.ok(r.scale < 1 && r.q >= 0.4, 'kept quality, scaled down ' + JSON.stringify(r));
    }),
    M.searchTarget(fakeJpeg, 5).then(function (r) { assert.ok(!r.fits); assert.ok(r.scale <= 0.03); }),
    M.searchTarget(function (s) { return Math.round(4e6 * s * s); }, 250000, { lossless: true }).then(function (r) {
      assert.ok(r.fits && r.size <= 250000); assert.ok(r.scale > 0.24 && r.scale <= 0.25, 'scale ' + r.scale); assert.strictEqual(r.q, 1);
    }),
    M.searchTarget(function (s) { return 900; }, 1000, { lossless: true }).then(function (r) { assert.ok(r.fits); assert.strictEqual(r.scale, 1); }),
    M.searchTarget(function () { return 1e9; }, 1000, { lossless: true }).then(function (r) { assert.ok(!r.fits); })
  ]);
});
test('formatBytes', function () {
  assert.strictEqual(M.formatBytes(0), '0 B'); assert.strictEqual(M.formatBytes(1023), '1023 B');
  assert.strictEqual(M.formatBytes(1536), '1.5 KB'); assert.strictEqual(M.formatBytes(204800), '200 KB');
  assert.strictEqual(M.formatBytes(1572864), '1.50 MB'); assert.strictEqual(M.formatBytes(31457280), '30.0 MB');
  assert.strictEqual(M.formatBytes('x'), '0 B');
});

Promise.all(pending).then(function () {
  var checks = passed;
  console.log((process.exitCode ? 'photoedit: FAILED — ' : 'photoedit: ok — ') + checks + ' checks');
});
