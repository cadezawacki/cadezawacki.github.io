/* Unit tests for Pixel Studio's model (pixel.js) and GIF encoder (pixel-gif.js).
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/pixel/pixel.test.js */
'use strict';
var assert = require('assert');
var M = require('./pixel.js');
var GIF = require('./pixel-gif.js');

var checks = 0, failed = 0;
function test(name, fn) {
  try { fn(); checks++; } catch (e) { failed++; console.error('FAIL ' + name + '\n' + String(e.stack || e).split('\n').slice(0, 14).join('\n')); }
}
var RED = M.px(0xff0000), GREEN = M.px(0x00ff00), BLUE = M.px(0x0000ff), BLACK = M.px(0), WHITE = M.px(0xffffff);
function pts2set(pts) { var s = {}; for (var i = 0; i < pts.length; i += 2) s[pts[i] + ',' + pts[i + 1]] = 1; return s; }
function count(pts) { return Object.keys(pts2set(pts)).length; }
function cel(w, h, rows) { // rows of chars: '.' transparent, 'r','g','b','k','w'
  var c = new Uint32Array(w * h), map = { '.': 0, r: RED, g: GREEN, b: BLUE, k: BLACK, w: WHITE };
  rows.forEach(function (r, y) { for (var x = 0; x < w; x++) c[y * w + x] = map[r[x]]; });
  return c;
}
function rows(c, w, h) {
  var inv = {}; inv[0] = '.'; inv[RED] = 'r'; inv[GREEN] = 'g'; inv[BLUE] = 'b'; inv[BLACK] = 'k'; inv[WHITE] = 'w';
  var out = [];
  for (var y = 0; y < h; y++) { var s = ''; for (var x = 0; x < w; x++) s += inv[c[y * w + x]] || '?'; out.push(s); }
  return out;
}

// ---- colors -------------------------------------------------------------------------------
test('colors: hex parse / format, opaque flag', function () {
  assert.strictEqual(M.parseHex('#ff8000'), 0xff8000);
  assert.strictEqual(M.parseHex('abc'), 0xaabbcc);
  assert.strictEqual(M.parseHex('#12345'), -1);
  assert.strictEqual(M.parseHex('zzzzzz'), -1);
  assert.strictEqual(M.hex(0x0a0b0c), '#0a0b0c');
  assert.ok(M.isOpaque(BLACK) && !M.isOpaque(0));
  assert.strictEqual(M.rgbOf(M.px(0x123456)), 0x123456);
});
test('built-in palettes: sizes 4/8/16/32, valid and distinct', function () {
  var sizes = M.PALETTES.map(function (p) { return p.colors.length; });
  assert.deepStrictEqual(sizes, [4, 8, 16, 32]);
  M.PALETTES.forEach(function (p) {
    var ints = M.paletteInts(p.colors);
    assert.strictEqual(ints.length, p.colors.length, p.name);
    assert.strictEqual(new Set(ints).size, ints.length, p.name + ' has duplicates');
  });
});

// ---- flood fill -----------------------------------------------------------------------------
test('flood fill: contiguous stays inside a closed outline', function () {
  var c = cel(7, 5, ['.......', '.kkkkk.', '.k...k.', '.kkkkk.', '.......']);
  var n = M.floodFill(c, 7, 5, 3, 2, RED, true);
  assert.strictEqual(n, 3);
  assert.deepStrictEqual(rows(c, 7, 5), ['.......', '.kkkkk.', '.krrrk.', '.kkkkk.', '.......']);
  n = M.floodFill(c, 7, 5, 0, 0, BLUE, true);
  assert.strictEqual(n, 7 * 2 + 3 * 2);
  assert.strictEqual(c[2 * 7 + 3], RED);
});
test('flood fill: 4-connected (diagonals do not leak), same color is a no-op', function () {
  var c = cel(4, 4, ['k...', '.k..', '..k.', '...k']);
  var n = M.floodFill(c, 4, 4, 1, 0, RED, true);
  assert.strictEqual(n, 6); // the upper-right triangle only
  assert.deepStrictEqual(rows(c, 4, 4), ['krrr', '.krr', '..kr', '...k']);
  assert.strictEqual(M.floodFill(c, 4, 4, 1, 0, RED, true), 0);
  assert.strictEqual(M.floodFill(c, 4, 4, 9, 9, RED, true), 0);
});
test('flood fill: global replaces every pixel of that color', function () {
  var c = cel(5, 3, ['r.r.r', 'kkkkk', 'r.r.r']);
  var n = M.floodFill(c, 5, 3, 0, 0, GREEN, false);
  assert.strictEqual(n, 6);
  assert.deepStrictEqual(rows(c, 5, 3), ['g.g.g', 'kkkkk', 'g.g.g']);
});
test('flood fill: clipped to a selection rect; spiral and big canvas', function () {
  var c = new Uint32Array(8 * 8);
  var n = M.floodFill(c, 8, 8, 3, 3, RED, true, { x: 2, y: 2, w: 3, h: 2 });
  assert.strictEqual(n, 6);
  assert.strictEqual(c[0], 0);
  // spiral maze: fill follows the corridor
  var s = cel(7, 7, ['kkkkkkk', '......k', 'kkkkk.k', 'k...k.k', 'k.kkk.k', 'k.....k', 'kkkkkkk']);
  n = M.floodFill(s, 7, 7, 0, 1, BLUE, true);
  assert.strictEqual(n, 6 + 1 + 1 + 1 + 5 + 1 + 3);
  var big = new Uint32Array(128 * 128);
  assert.strictEqual(M.floodFill(big, 128, 128, 64, 64, GREEN, true), 128 * 128);
});

// ---- rasterization --------------------------------------------------------------------------
test('line: endpoints, length, 8-connected, symmetric', function () {
  [[0, 0, 7, 3], [5, 5, 0, 0], [0, 4, 4, 0], [2, 2, 2, 9], [0, 0, 9, 0], [3, 3, 3, 3]].forEach(function (L) {
    var p = M.linePoints(L[0], L[1], L[2], L[3]);
    assert.strictEqual(p[0], L[0]); assert.strictEqual(p[1], L[1]);
    assert.strictEqual(p[p.length - 2], L[2]); assert.strictEqual(p[p.length - 1], L[3]);
    assert.strictEqual(p.length / 2, Math.max(Math.abs(L[2] - L[0]), Math.abs(L[3] - L[1])) + 1);
    for (var i = 2; i < p.length; i += 2) {
      assert.ok(Math.abs(p[i] - p[i - 2]) <= 1 && Math.abs(p[i + 1] - p[i - 1]) <= 1, 'gap');
    }
    var q = M.linePoints(L[2], L[3], L[0], L[1]);
    assert.strictEqual(count(q), count(p));
  });
});
test('rect: outline perimeter and filled area', function () {
  assert.strictEqual(count(M.rectPoints(1, 1, 5, 4, false)), 2 * 5 + 2 * 4 - 4);
  assert.strictEqual(count(M.rectPoints(5, 4, 1, 1, true)), 5 * 4);
  assert.strictEqual(count(M.rectPoints(2, 2, 2, 6, false)), 5);
  assert.strictEqual(M.rectPoints(1, 1, 5, 4, false).length / 2, 14); // no duplicates
});
test('ellipse: inside box, touches all four sides, symmetric, closed rows', function () {
  [[0, 0, 7, 7], [0, 0, 8, 8], [0, 0, 15, 5], [3, 2, 12, 20], [0, 0, 31, 31], [0, 0, 4, 3], [10, 10, 2, 4]].forEach(function (b) {
    var x0 = Math.min(b[0], b[2]), x1 = Math.max(b[0], b[2]), y0 = Math.min(b[1], b[3]), y1 = Math.max(b[1], b[3]);
    var p = M.ellipsePoints(b[0], b[1], b[2], b[3], false), s = pts2set(p);
    assert.strictEqual(Object.keys(s).length, p.length / 2, 'duplicates');
    var minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
    for (var i = 0; i < p.length; i += 2) {
      minX = Math.min(minX, p[i]); maxX = Math.max(maxX, p[i]); minY = Math.min(minY, p[i + 1]); maxY = Math.max(maxY, p[i + 1]);
      // mirror symmetry about the box center
      assert.ok(s[(x0 + x1 - p[i]) + ',' + p[i + 1]], 'h-sym ' + b);
      assert.ok(s[p[i] + ',' + (y0 + y1 - p[i + 1])], 'v-sym ' + b);
    }
    assert.deepStrictEqual([minX, maxX, minY, maxY], [x0, x1, y0, y1], 'box ' + b);
    // every row has pixels (closed outline)
    for (var y = y0; y <= y1; y++) assert.ok(p.some(function (v, k) { return k % 2 === 1 && v === y; }), 'row ' + y + ' of ' + b);
  });
});
test('ellipse: filled area ≈ π·a·b/4 and contains the outline', function () {
  [[0, 0, 31, 31], [0, 0, 40, 20], [0, 0, 9, 9]].forEach(function (b) {
    var f = M.ellipsePoints(b[0], b[1], b[2], b[3], true), fs = pts2set(f), o = M.ellipsePoints(b[0], b[1], b[2], b[3], false);
    var area = Math.PI * (b[2] + 1) * (b[3] + 1) / 4;
    assert.ok(Math.abs(f.length / 2 - area) / area < 0.12, 'area ' + f.length / 2 + ' vs ' + area);
    for (var i = 0; i < o.length; i += 2) assert.ok(fs[o[i] + ',' + o[i + 1]]);
  });
  assert.strictEqual(count(M.ellipsePoints(0, 0, 1, 1, false)), 4); // tiny boxes degrade to a block
});
test('constrain: square box and 45° / straight lines', function () {
  assert.deepStrictEqual(M.constrainBox(0, 0, 5, 2), [5, 5]);
  assert.deepStrictEqual(M.constrainBox(4, 4, 1, 3), [1, 1]);
  assert.deepStrictEqual(M.constrainLine(0, 0, 9, 1), [9, 0]);
  assert.deepStrictEqual(M.constrainLine(0, 0, 1, 9), [0, 9]);
  assert.deepStrictEqual(M.constrainLine(0, 0, 6, 5), [6, 6]);
});
test('brush sizes, mirror points and dither patterns', function () {
  assert.strictEqual(M.brushPoints(5, 5, 1).length, 2);
  assert.deepStrictEqual(pts2set(M.brushPoints(5, 5, 2)), pts2set([5, 5, 6, 5, 5, 6, 6, 6]));
  assert.strictEqual(count(M.brushPoints(5, 5, 3)), 9);
  assert.ok(pts2set(M.brushPoints(5, 5, 3))['4,4']);
  var m = M.mirrorPoints([1, 2], 10, 8, true, true);
  assert.deepStrictEqual(pts2set(m), pts2set([1, 2, 8, 2, 1, 5, 8, 5]));
  assert.deepStrictEqual(M.mirrorPoints([1, 2], 10, 8, false, false), [1, 2]);
  var c = new Uint32Array(4 * 4);
  M.plot(c, 4, 4, M.rectPoints(0, 0, 3, 3, true), RED, { dither: { pattern: 50, alt: null } });
  assert.deepStrictEqual(rows(c, 4, 4), ['r.r.', '.r.r', 'r.r.', '.r.r']);
  M.plot(c, 4, 4, M.rectPoints(0, 0, 3, 3, true), BLUE, { dither: { pattern: 25, alt: GREEN } });
  assert.deepStrictEqual(rows(c, 4, 4), ['bgbg', 'gggg', 'bgbg', 'gggg']);
  var n = M.plot(c, 4, 4, [0, 0, -1, 0, 9, 9], BLUE);
  assert.strictEqual(n, 0); // already blue; off-canvas ignored
  assert.strictEqual(M.plot(c, 4, 4, [1, 1, 2, 2], RED, { clip: { x: 2, y: 2, w: 2, h: 2 } }), 1);
});

// ---- selection ------------------------------------------------------------------------------
test('selection: lift, move and stamp; transparent pixels do not overwrite', function () {
  var c = cel(6, 4, ['rr....', 'r.....', '......', '....kk']);
  var r = M.normRect({ x: 0, y: 0, w: 2, h: 2 }, 6, 4);
  var buf = M.lift(c, 6, 4, r);
  assert.deepStrictEqual(rows(c, 6, 4), ['......', '......', '......', '....kk']);
  assert.strictEqual(buf.w, 2); assert.strictEqual(buf.h, 2);
  M.stamp(c, 6, 4, buf, 4, 2); // the transparent corner keeps the black under it
  assert.deepStrictEqual(rows(c, 6, 4), ['......', '......', '....rr', '....rk']);
  M.stamp(c, 6, 4, buf, -1, 0); // partially off-canvas
  assert.strictEqual(c[0], RED);
});
test('selection: rect normalize / clip, from points, extract outside, clear', function () {
  assert.strictEqual(M.normRect({ x: 5, y: 5, w: 3, h: 3 }, 4, 4), null);
  assert.deepStrictEqual(M.normRect({ x: -2, y: 1, w: 4, h: 9 }, 4, 4), { x: 0, y: 1, w: 2, h: 3 });
  assert.deepStrictEqual(M.normRect({ x: 3, y: 3, w: -2, h: -2 }, 8, 8), { x: 1, y: 1, w: 2, h: 2 });
  assert.deepStrictEqual(M.rectFromPoints(4, 1, 2, 3), { x: 2, y: 1, w: 3, h: 3 });
  var c = cel(3, 3, ['rgb', 'kkk', 'www']);
  var e = M.extract(c, 3, 3, { x: 1, y: 1, w: 3, h: 3 });
  assert.deepStrictEqual(Array.from(e.data), [BLACK, BLACK, 0, WHITE, WHITE, 0, 0, 0, 0]);
  assert.strictEqual(M.clearRect(c, 3, 3, { x: 0, y: 0, w: 2, h: 9 }), 6);
});

// ---- transforms -----------------------------------------------------------------------------
test('transforms: flip, rotate (90/180, non-square), shift wraps, resize anchors', function () {
  var c = cel(3, 2, ['rg.', 'b.k']);
  assert.deepStrictEqual(rows(M.flipCel(c, 3, 2, 'h'), 3, 2), ['.gr', 'k.b']);
  assert.deepStrictEqual(rows(M.flipCel(c, 3, 2, 'v'), 3, 2), ['b.k', 'rg.']);
  var r = M.rotateCel(c, 3, 2, 1);
  assert.strictEqual(r.w, 2); assert.strictEqual(r.h, 3);
  assert.deepStrictEqual(rows(r.data, 2, 3), ['br', '.g', 'k.']);
  var back = M.rotateCel(r.data, 2, 3, -1);
  assert.deepStrictEqual(rows(back.data, 3, 2), rows(c, 3, 2));
  assert.deepStrictEqual(rows(M.rotateCel(c, 3, 2, 2).data, 3, 2), ['k.b', '.gr']);
  var four = c;
  var w = 3, h = 2;
  for (var i = 0; i < 4; i++) { var q = M.rotateCel(four, w, h, 1); four = q.data; w = q.w; h = q.h; }
  assert.deepStrictEqual(rows(four, 3, 2), rows(c, 3, 2));
  assert.deepStrictEqual(rows(M.shiftCel(c, 3, 2, 1, 1), 3, 2), ['kb.', '.rg']);
  assert.deepStrictEqual(rows(M.shiftCel(c, 3, 2, -1, 0), 3, 2), ['g.r', '.kb']);
  assert.deepStrictEqual(rows(M.resizeCel(c, 3, 2, 4, 3, 0, 0), 4, 3), ['rg..', 'b.k.', '....']);
  assert.deepStrictEqual(rows(M.resizeCel(c, 3, 2, 2, 2, 1, 0), 2, 2), ['g.', '.k']);
  var sq = cel(4, 4, ['r...', '....', '....', '....']);
  assert.deepStrictEqual(rows(M.rotateInPlace(sq, 4, 4, 1), 4, 4), ['...r', '....', '....', '....']);
  assert.strictEqual(M.rotateInPlace(cel(4, 2, ['rrrr', 'gggg']), 4, 2, 1).length, 8);
});

// ---- layers & frames ------------------------------------------------------------------------
// A project of any size (the model's own constructor keeps to 8–128).
function proj(w, h) {
  var p = M.newProject({ w: 8, h: 8, name: 'T', now: 1000 });
  p.w = w || 8; p.h = h || 8;
  p.frames[0].cels[0] = new Uint32Array(p.w * p.h);
  return p;
}
test('layers: compositing order, visibility, swap, merge down', function () {
  var p = proj(4, 1);
  M.addLayer(p); M.addLayer(p);
  p.frames[0].cels[0].set([RED, RED, RED, 0]);
  p.frames[0].cels[1].set([0, GREEN, GREEN, 0]);
  p.frames[0].cels[2].set([0, 0, BLUE, 0]);
  assert.deepStrictEqual(Array.from(M.composite(p, 0)), [RED, GREEN, BLUE, 0]);
  p.layers[2].hidden = true;
  assert.deepStrictEqual(Array.from(M.composite(p, 0)), [RED, GREEN, GREEN, 0]);
  assert.deepStrictEqual(Array.from(M.composite(p, 0, { all: true })), [RED, GREEN, BLUE, 0]);
  var work = new Uint32Array([0, 0, 0, WHITE]);
  assert.deepStrictEqual(Array.from(M.composite(p, 0, { swap: { index: 0, cel: work } })), [0, GREEN, GREEN, WHITE]);
  p.layers[2].hidden = false;
  var old1 = p.frames[0].cels[1];
  assert.ok(M.mergeDown(p, 2));
  assert.strictEqual(p.layers.length, 2);
  assert.deepStrictEqual(Array.from(p.frames[0].cels[1]), [0, GREEN, BLUE, 0]);
  assert.deepStrictEqual(Array.from(old1), [0, GREEN, GREEN, 0], 'merge makes a new array');
  assert.ok(!M.mergeDown(p, 0));
});
test('layers: max four, move, duplicate, remove keeps one', function () {
  var p = proj(2, 1);
  assert.strictEqual(M.addLayer(p), 1);
  assert.strictEqual(M.addLayer(p, 0), 0);
  assert.strictEqual(M.addLayer(p), 3);
  assert.strictEqual(M.addLayer(p), -1);
  assert.strictEqual(M.duplicateLayer(p, 0), -1);
  var ids = p.layers.map(function (l) { return l.id; });
  p.frames[0].cels[3][0] = RED;
  assert.ok(M.moveLayer(p, 3, 0));
  assert.strictEqual(p.layers[0].id, ids[3]);
  assert.strictEqual(p.frames[0].cels[0][0], RED);
  assert.ok(!M.moveLayer(p, 0, 9));
  while (p.layers.length > 1) assert.ok(M.removeLayer(p, 0));
  assert.ok(!M.removeLayer(p, 0));
  assert.strictEqual(p.frames[0].cels.length, 1);
  assert.strictEqual(M.duplicateLayer(p, 0), 1);
  assert.notStrictEqual(p.frames[0].cels[0], p.frames[0].cels[1]);
});
test('frames: add, duplicate (deep), delete, move, delays and fps', function () {
  var p = proj(2, 2);
  M.addLayer(p);
  p.frames[0].cels[1][0] = RED;
  assert.strictEqual(M.duplicateFrame(p, 0), 1);
  assert.strictEqual(p.frames[1].cels[1][0], RED);
  p.frames[1].cels[1][0] = BLUE;
  assert.strictEqual(p.frames[0].cels[1][0], RED, 'duplicate is deep');
  assert.strictEqual(M.addFrame(p, 0), 0);
  assert.strictEqual(p.frames.length, 3);
  assert.strictEqual(p.frames[0].cels.length, 2);
  var id2 = p.frames[2].id;
  assert.ok(M.moveFrame(p, 2, 0));
  assert.strictEqual(p.frames[0].id, id2);
  assert.ok(M.removeFrame(p, 0));
  assert.strictEqual(p.frames.length, 2);
  M.removeFrame(p, 0);
  assert.ok(!M.removeFrame(p, 0));
  p.fps = 10;
  assert.strictEqual(M.frameDelay(p, 0), 100);
  M.setDelay(p, 0, 5);
  assert.strictEqual(M.frameDelay(p, 0), M.MIN_DELAY);
  M.setDelay(p, 0, 250);
  assert.strictEqual(M.frameDelay(p, 0), 250);
  M.setDelay(p, 0, 0);
  assert.strictEqual(M.frameDelay(p, 0), 100);
  for (var i = 0; i < 70; i++) M.addFrame(p);
  assert.strictEqual(p.frames.length, M.MAX_FRAMES);
  assert.strictEqual(M.totalDuration(p), M.MAX_FRAMES * 100);
});
test('whole sprite: rotate swaps size, resize with anchor, flip and shift every cel', function () {
  var p = M.newProject({ w: 16, h: 8 });
  M.addFrame(p);
  p.frames[1].cels[0][0] = RED;
  M.rotateAll(p, 1);
  assert.strictEqual(p.w, 8); assert.strictEqual(p.h, 16);
  assert.strictEqual(p.frames[1].cels[0][7], RED);
  M.resizeAll(p, 10, 20, 0, 0);
  assert.strictEqual(p.frames[1].cels[0].length, 200);
  assert.strictEqual(p.frames[1].cels[0][7], RED);
  M.flipAll(p, 'h');
  assert.strictEqual(p.frames[1].cels[0][2], RED);
  M.shiftAll(p, 1, 1);
  assert.strictEqual(p.frames[1].cels[0][10 + 3], RED);
  M.resizeAll(p, 500, 1);
  assert.strictEqual(p.w, M.MAX_SIZE); assert.strictEqual(p.h, M.MIN_SIZE);
});

// ---- history --------------------------------------------------------------------------------
test('history: pixel steps and structural steps undo / redo in order', function () {
  var p = proj(4, 4), H = new M.History();
  var c = p.frames[0].cels[0], before = new Uint32Array(c);
  M.plot(c, 4, 4, [0, 0, 1, 1], RED);
  H.push(M.celStep(p, 0, 0, before));
  var snap = M.snapDoc(p);
  M.addFrame(p); M.addLayer(p);
  H.push(M.docStep(snap, p));
  before = new Uint32Array(p.frames[1].cels[1]);
  p.frames[1].cels[1][5] = BLUE;
  H.push(M.celStep(p, 1, 1, before));
  M.undo(p, H);
  assert.strictEqual(p.frames[1].cels[1][5], 0);
  M.undo(p, H);
  assert.strictEqual(p.frames.length, 1); assert.strictEqual(p.layers.length, 1);
  assert.strictEqual(p.frames[0].cels[0][0], RED);
  M.undo(p, H);
  assert.strictEqual(p.frames[0].cels[0][0], 0);
  assert.strictEqual(M.undo(p, H), null);
  M.redo(p, H); M.redo(p, H); var r = M.redo(p, H);
  assert.strictEqual(r.fid, p.frames[1].id);
  assert.strictEqual(p.frames.length, 2);
  assert.strictEqual(p.frames[1].cels[1][5], BLUE);
  assert.strictEqual(p.frames[0].cels[0][5], RED);
  H.push(M.celStep(p, 0, 0, new Uint32Array(16)));
  assert.ok(!H.canRedo());
  var L = new M.History(3);
  for (var i = 0; i < 5; i++) L.push({ t: 'cels', items: [] });
  assert.strictEqual(L.u.length, 3);
});
test('history: undoing a resize restores the old size and pixels', function () {
  var p = proj(8, 8), H = new M.History();
  p.frames[0].cels[0][63] = RED;
  var snap = M.snapDoc(p);
  M.resizeAll(p, 16, 12, 0, 0);
  H.push(M.docStep(snap, p));
  assert.strictEqual(p.w, 16);
  M.undo(p, H);
  assert.strictEqual(p.w, 8); assert.strictEqual(p.h, 8);
  assert.strictEqual(p.frames[0].cels[0].length, 64);
  assert.strictEqual(p.frames[0].cels[0][63], RED);
  M.redo(p, H);
  assert.strictEqual(p.frames[0].cels[0].length, 192);
  assert.strictEqual(p.h, 12);
  assert.strictEqual(p.frames[0].cels[0][7 * 16 + 7], RED);
});

// ---- palettes, quantization, dithering, import ------------------------------------------------
function rgbaOf(list) { // list of [r,g,b,a]
  var a = new Uint8ClampedArray(list.length * 4);
  list.forEach(function (c, i) { a[i * 4] = c[0]; a[i * 4 + 1] = c[1]; a[i * 4 + 2] = c[2]; a[i * 4 + 3] = c[3] == null ? 255 : c[3]; });
  return a;
}
test('nearest color: exact hits and perceptual pick', function () {
  var pal = [0x000000, 0xffffff, 0xff0000, 0x00ff00, 0x0000ff];
  assert.strictEqual(M.nearest(pal, 255, 0, 0), 2);
  assert.strictEqual(M.nearest(pal, 250, 20, 10), 2);
  assert.strictEqual(M.nearest(pal, 40, 40, 40), 0);
  assert.strictEqual(M.nearest(pal, 230, 230, 240), 1);
});
test('extract palette: exact when few colors, median cut otherwise, ignores transparent', function () {
  var img = rgbaOf([[255, 0, 0], [255, 0, 0], [0, 0, 255], [0, 255, 0], [9, 9, 9, 0]]);
  var pal = M.extractPalette(img, 8);
  assert.deepStrictEqual(pal.slice().sort(), [0x0000ff, 0x00ff00, 0xff0000].sort());
  // gradient of 256 grays → 4 well-spread colors
  var g = []; for (var i = 0; i < 256; i++) g.push([i, i, i]);
  var p4 = M.extractPalette(rgbaOf(g), 4);
  assert.strictEqual(p4.length, 4);
  for (i = 1; i < 4; i++) assert.ok(M.luma(p4[i]) - M.luma(p4[i - 1]) > 40, 'spread');
  // two clusters → their averages
  var cl = []; for (i = 0; i < 50; i++) { cl.push([200 + (i % 5), 10, 10]); cl.push([10, 10, 200 + (i % 5)]); }
  var p2 = M.extractPalette(rgbaOf(cl), 2);
  assert.strictEqual(p2.length, 2);
  assert.ok(p2.some(function (c) { return (c >> 16) >= 200 && (c & 255) < 20; }));
  assert.ok(p2.some(function (c) { return (c & 255) >= 200 && (c >> 16) < 20; }));
});
test('quantize: maps to palette; alpha threshold; empty palette keeps colors', function () {
  var img = rgbaOf([[250, 10, 10], [10, 240, 10], [128, 128, 128, 40], [12, 12, 250]]);
  var pal = [0xff0000, 0x00ff00, 0x0000ff];
  var q = M.quantize(img, 4, 1, pal, 'none');
  assert.deepStrictEqual(Array.from(q), [RED, GREEN, 0, BLUE]);
  var raw = M.quantize(img, 4, 1, [], 'none');
  assert.strictEqual(raw[0], M.px(0xfa0a0a));
  assert.strictEqual(raw[2], 0);
});
test('dithering: a 50 % gray becomes a black / white mix; flat colors stay flat', function () {
  var W = 16, H = 16, g = [];
  for (var i = 0; i < W * H; i++) g.push([128, 128, 128]);
  var bw = [0x000000, 0xffffff];
  ['ordered', 'diffusion'].forEach(function (mode) {
    var q = M.quantize(rgbaOf(g), W, H, bw, mode), white = 0;
    for (var k = 0; k < q.length; k++) if (q[k] === WHITE) white++;
    assert.ok(white > W * H * 0.35 && white < W * H * 0.65, mode + ' ratio ' + white);
  });
  var none = M.quantize(rgbaOf(g), W, H, bw, 'none');
  assert.ok(Array.from(none).every(function (v) { return v === none[0]; }));
  var flat = []; for (i = 0; i < 64; i++) flat.push([255, 255, 255]);
  ['ordered', 'diffusion'].forEach(function (mode) {
    var q = M.quantize(rgbaOf(flat), 8, 8, bw, mode);
    assert.ok(Array.from(q).every(function (v) { return v === WHITE; }), mode);
  });
  // a horizontal gradient dithered: mean brightness tracks the source
  var grad = []; for (var y = 0; y < 8; y++) for (var x = 0; x < 32; x++) grad.push([x * 8, x * 8, x * 8]);
  var q2 = M.quantize(rgbaOf(grad), 32, 8, bw, 'diffusion');
  function colMean(x0) { var s = 0; for (var y2 = 0; y2 < 8; y2++) for (var x2 = x0; x2 < x0 + 8; x2++) s += q2[y2 * 32 + x2] === WHITE ? 1 : 0; return s / 64; }
  assert.ok(colMean(0) < colMean(8) && colMean(8) < colMean(16) && colMean(16) < colMean(24));
});
test('resample: area average down, nearest-like up, transparent edges do not darken', function () {
  var img = rgbaOf([[0, 0, 0], [255, 255, 255], [0, 0, 0], [255, 255, 255]]); // 2×2 checker
  var d = M.resample(img, 2, 2, 0, 0, 2, 2, 1, 1);
  assert.ok(Math.abs(d[0] - 128) <= 1 && d[3] === 255);
  var u = M.resample(rgbaOf([[255, 0, 0], [0, 0, 255]]), 2, 1, 0, 0, 2, 1, 4, 1);
  assert.deepStrictEqual(Array.from(u.slice(0, 4)), [255, 0, 0, 255]);
  assert.deepStrictEqual(Array.from(u.slice(12, 16)), [0, 0, 255, 255]);
  var half = M.resample(rgbaOf([[255, 0, 0, 255], [0, 0, 0, 0]]), 2, 1, 0, 0, 2, 1, 1, 1);
  assert.deepStrictEqual(Array.from(half), [255, 0, 0, 128]);
});
test('import: fit letterboxes, fill crops, stretch fills; palette applied', function () {
  // 4×2 image: left half red, right half blue
  var img = rgbaOf([[255, 0, 0], [255, 0, 0], [0, 0, 255], [0, 0, 255], [255, 0, 0], [255, 0, 0], [0, 0, 255], [0, 0, 255]]);
  var pal = [0xff0000, 0x0000ff, 0x00ff00];
  var fit = M.importImage(img, 4, 2, 4, 4, { fit: 'fit', palette: pal });
  assert.deepStrictEqual(rows(fit, 4, 4), ['....', 'rrbb', 'rrbb', '....']);
  var fill = M.importImage(img, 4, 2, 2, 2, { fit: 'fill', palette: pal });
  assert.deepStrictEqual(rows(fill, 2, 2), ['rb', 'rb']);
  var st = M.importImage(img, 4, 2, 2, 4, { fit: 'stretch', palette: pal });
  assert.deepStrictEqual(rows(st, 2, 4), ['rb', 'rb', 'rb', 'rb']);
  var big = new Uint8ClampedArray(300 * 200 * 4).fill(255);
  var c = M.importImage(big, 300, 200, 32, 32, { fit: 'fit', palette: [0xffffff, 0], dither: 'diffusion' });
  assert.strictEqual(c.length, 1024);
  assert.strictEqual(c[16 * 32 + 16], WHITE);
  assert.strictEqual(c[0], 0);
});

// ---- export prep ----------------------------------------------------------------------------
test('scale, max scale and sprite-sheet layout + JSON', function () {
  var s = M.scaleCel(new Uint32Array([RED, BLUE]), 2, 1, 3);
  assert.strictEqual(s.length, 18);
  assert.deepStrictEqual(Array.from(s.slice(0, 6)), [RED, RED, RED, BLUE, BLUE, BLUE]);
  assert.deepStrictEqual(Array.from(s.slice(12, 18)), [RED, RED, RED, BLUE, BLUE, BLUE]);
  assert.strictEqual(M.maxScale(128, 128, 32, 4096), 32);
  assert.strictEqual(M.maxScale(128, 64, 32, 2048), 16);
  assert.strictEqual(M.maxScale(100, 100, 32, 4096, 1000000), 10);
  var L = M.sheetLayout(5, 16, 8, 'strip');
  assert.deepStrictEqual([L.width, L.height, L.cols, L.rows], [80, 8, 5, 1]);
  assert.deepStrictEqual(L.rects[4], { x: 64, y: 0, w: 16, h: 8 });
  var G = M.sheetLayout(5, 16, 8, 'grid');
  assert.deepStrictEqual([G.width, G.height, G.cols, G.rows], [48, 16, 3, 2]);
  assert.deepStrictEqual(G.rects[3], { x: 0, y: 8, w: 16, h: 8 });
  var p = proj(4, 4); M.addFrame(p); M.addFrame(p); p.fps = 5; M.setDelay(p, 1, 300);
  var J = M.sheetJSON(p, M.sheetLayout(3, 8, 8, 'grid'), 2, 'x.png');
  assert.strictEqual(J.frames.length, 3);
  assert.deepStrictEqual(J.frames[1].frame, { x: 8, y: 0, w: 8, h: 8 });
  assert.strictEqual(J.frames[1].duration, 300);
  assert.strictEqual(J.frames[2].duration, 200);
  assert.deepStrictEqual(J.meta.frameSize, { w: 8, h: 8 });
  assert.strictEqual(J.meta.image, 'x.png');
  JSON.parse(JSON.stringify(J));
});

// ---- GIF encoder (decoded by a small decoder here) -------------------------------------------
function decodeGif(b) {
  var pos = 0;
  function u8() { return b[pos++]; }
  function u16() { var v = b[pos] | (b[pos + 1] << 8); pos += 2; return v; }
  var sig = String.fromCharCode.apply(null, Array.from(b.slice(0, 6))); pos = 6;
  assert.strictEqual(sig, 'GIF89a');
  var W = u16(), H = u16(), packed = u8(), bg = u8(); u8();
  var gct = null;
  if (packed & 0x80) { var n = 1 << ((packed & 7) + 1); gct = []; for (var i = 0; i < n; i++) gct.push((u8() << 16) | (u8() << 8) | u8()); }
  var out = { width: W, height: H, bg: bg, gct: gct, frames: [], loop: null }, gce = null;
  var canvas = new Int32Array(W * H).fill(-1); // -1 = transparent
  for (;;) {
    var t = u8();
    if (t === 0x3b) break;
    if (t === 0x21) {
      var label = u8();
      if (label === 0xf9) {
        u8(); var pk = u8(), delay = u16(), tidx = u8(); u8();
        gce = { disposal: (pk >> 2) & 7, transparent: pk & 1 ? tidx : -1, delay: delay };
      } else if (label === 0xff) {
        var len = u8(), id = String.fromCharCode.apply(null, Array.from(b.slice(pos, pos + len))); pos += len;
        for (var sz = u8(); sz; sz = u8()) {
          if (id === 'NETSCAPE2.0' && b[pos] === 1) out.loop = b[pos + 1] | (b[pos + 2] << 8);
          pos += sz;
        }
      } else { for (var s2 = u8(); s2; s2 = u8()) pos += s2; }
      continue;
    }
    assert.strictEqual(t, 0x2c, 'unexpected block 0x' + t.toString(16));
    var fx = u16(), fy = u16(), fw = u16(), fh = u16(), ipk = u8(), table = gct;
    if (ipk & 0x80) { var ln = 1 << ((ipk & 7) + 1); table = []; for (i = 0; i < ln; i++) table.push((u8() << 16) | (u8() << 8) | u8()); }
    var minCode = u8(), data = [];
    for (var bs = u8(); bs; bs = u8()) { for (i = 0; i < bs; i++) data.push(b[pos + i]); pos += bs; }
    var ind = lzwDecode(data, minCode, fw * fh);
    var g = gce || { disposal: 0, transparent: -1, delay: 0 };
    var prev = g.disposal === 3 ? new Int32Array(canvas) : null;
    for (var y = 0; y < fh; y++) for (var x = 0; x < fw; x++) {
      var k = ind[y * fw + x];
      if (k === g.transparent) continue;
      canvas[(fy + y) * W + fx + x] = table[k];
    }
    out.frames.push({ pixels: new Int32Array(canvas), delay: g.delay * 10, indices: ind, transparent: g.transparent, disposal: g.disposal });
    if (g.disposal === 2) for (y = 0; y < fh; y++) for (x = 0; x < fw; x++) canvas[(fy + y) * W + fx + x] = -1;
    else if (g.disposal === 3) canvas = prev;
    gce = null;
  }
  return out;
}
function lzwDecode(data, minCode, n) {
  var clear = 1 << minCode, eoi = clear + 1, size = minCode + 1, next = eoi + 1;
  var dict = [], out = [], bitPos = 0, prev = -1, i;
  function reset() { dict = []; for (i = 0; i < clear; i++) dict[i] = [i]; dict[clear] = []; dict[eoi] = []; size = minCode + 1; next = eoi + 1; prev = -1; }
  function read() {
    var v = 0;
    for (var k = 0; k < size; k++) { var byte = data[(bitPos + k) >> 3]; if (byte === undefined) return -1; if (byte & (1 << ((bitPos + k) & 7))) v |= 1 << k; }
    bitPos += size; return v;
  }
  reset();
  var sawEnd = false;
  for (;;) {
    var code = read();
    if (code < 0) break;
    if (code === clear) { reset(); continue; }
    if (code === eoi) { sawEnd = true; break; }
    var entry;
    if (code < next && dict[code]) entry = dict[code];
    else if (code === next && prev >= 0) entry = dict[prev].concat([dict[prev][0]]);
    else throw new Error('bad LZW code ' + code + ' (next ' + next + ')');
    for (i = 0; i < entry.length; i++) out.push(entry[i]);
    if (prev >= 0 && next < 4096) { dict[next++] = dict[prev].concat([entry[0]]); if (next === (1 << size) && size < 12) size++; }
    prev = code;
  }
  assert.ok(sawEnd, 'missing end code');
  assert.strictEqual(out.length, n, 'pixel count');
  return out;
}
function expectFrames(p, s) { // expected RGB (or -1) per frame from the model's composite
  return p.frames.map(function (_, fi) {
    var c = M.composite(p, fi), sc = M.scaleCel(c, p.w, p.h, s), out = new Int32Array(sc.length);
    for (var i = 0; i < sc.length; i++) out[i] = sc[i] ? sc[i] & 0xffffff : -1;
    return out;
  });
}
test('gif: LZW round-trip of tricky sequences (KwKwK, all same, random, table resets)', function () {
  var seqs = [[0], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [0, 1, 0, 1, 0, 1, 0, 1, 0], [3, 3, 3, 2, 3, 3, 3, 2, 3, 3, 3]];
  var r = 12345; function rnd() { r = (r * 1103515245 + 12345) & 0x7fffffff; return r; }
  var noise = []; for (var i = 0; i < 280 * 250; i++) noise.push(rnd() % 256);
  var four = []; for (i = 0; i < 90 * 100; i++) four.push(rnd() % 4);
  var runs = []; for (i = 0; i < 64 * 64; i++) runs.push(Math.floor(i / 37) % 3);
  var cases = seqs.map(function (s) { return [s, s.length, 1, 2]; }).concat([[noise, 280, 250, 8], [four, 90, 100, 2], [runs, 64, 64, 2]]);
  cases.forEach(function (cs, k) {
    var seq = cs[0], pal = []; for (i = 0; i < (1 << cs[3]); i++) pal.push(i * 0x010101);
    var bytes = GIF.encode({ width: cs[1], height: cs[2], palette: pal, transparentIndex: -1, frames: [{ indices: new Uint8Array(seq), delay: 100 }] });
    var d = decodeGif(bytes);
    assert.deepStrictEqual(d.frames[0].indices, seq, 'sequence ' + k);
  });
  assert.throws(function () { GIF.encode({ width: 0, height: 1, frames: [] }); });
  assert.throws(function () { GIF.encode({ width: 2, height: 2, palette: [0, 1], frames: [{ indices: new Uint8Array(3) }] }); });
});
test('gif: animated sprite with transparency, delays and loop decodes to the same pixels', function () {
  var p = M.newProject({ w: 12, h: 9, palette: ['#000000', '#ffffff', '#ff0000'] });
  M.addLayer(p);
  M.plot(p.frames[0].cels[0], 12, 9, M.rectPoints(1, 1, 10, 7, true), M.px(0x3366cc));
  M.plot(p.frames[0].cels[1], 12, 9, M.ellipsePoints(2, 2, 9, 6, false), RED);
  M.duplicateFrame(p, 0);
  M.plot(p.frames[1].cels[1], 12, 9, M.linePoints(0, 8, 11, 0), GREEN);
  M.addFrame(p); // a fully transparent frame
  M.plot(p.frames[2].cels[0], 12, 9, [5, 5], WHITE);
  p.fps = 10; M.setDelay(p, 1, 250);
  [1, 3].forEach(function (s) {
    var data = M.gifFrames(p, { scale: s });
    assert.strictEqual(data.transparentIndex, 0);
    var bytes = GIF.encode(data), d = decodeGif(bytes);
    assert.strictEqual(d.width, 12 * s); assert.strictEqual(d.height, 9 * s);
    assert.strictEqual(d.loop, 0);
    assert.strictEqual(d.frames.length, 3);
    assert.deepStrictEqual(d.frames.map(function (f) { return f.delay; }), [100, 250, 100]);
    var exp = expectFrames(p, s);
    d.frames.forEach(function (f, i) { assert.deepStrictEqual(Array.from(f.pixels), Array.from(exp[i]), 'frame ' + i + ' at ' + s + '×'); });
    assert.ok(d.frames.every(function (f) { return f.disposal === 2; }));
  });
});
test('gif: opaque sprite has no transparency; >256 colors get reduced', function () {
  var p = M.newProject({ w: 32, h: 32 });
  var c = p.frames[0].cels[0];
  for (var i = 0; i < c.length; i++) c[i] = M.px(((i * 2654435761) >>> 0) & 0xffffff); // 1024 colors
  var data = M.gifFrames(p, { scale: 1 });
  assert.strictEqual(data.transparentIndex, -1);
  assert.ok(data.palette.length <= 256);
  var d = decodeGif(GIF.encode(data));
  assert.strictEqual(d.frames.length, 1);
  assert.strictEqual(d.loop, null, 'single frame needs no loop block');
  assert.ok(Array.from(d.frames[0].pixels).every(function (v) { return v >= 0; }));
  var q = M.newProject({ w: 8, h: 8 });
  q.frames[0].cels[0].fill(RED);
  var d2 = decodeGif(GIF.encode(M.gifFrames(q, { scale: 2 })));
  assert.ok(Array.from(d2.frames[0].pixels).every(function (v) { return v === 0xff0000; }));
  assert.strictEqual(GIF.tableBits(2), 1); assert.strictEqual(GIF.tableBits(3), 2); assert.strictEqual(GIF.tableBits(256), 8);
});
test('gif: large 128×128 × 4 frames at 4× stays decodable (many table resets)', function () {
  var p = M.newProject({ w: 128, h: 128, paletteId: 'atlas32' });
  var r = 7; function rnd() { r = (r * 1103515245 + 12345) & 0x7fffffff; return r; }
  for (var f = 0; f < 3; f++) M.addFrame(p);
  p.frames.forEach(function (fr) { var c = fr.cels[0]; for (var i = 0; i < c.length; i++) c[i] = rnd() % 5 ? M.px(p.palette[rnd() % 32]) : 0; });
  var data = M.gifFrames(p, { scale: 4 }), d = decodeGif(GIF.encode(data)), exp = expectFrames(p, 4);
  d.frames.forEach(function (fr, i) { assert.deepStrictEqual(fr.pixels, exp[i]); });
});

// ---- serialization ----------------------------------------------------------------------------
test('serialize: round-trip keeps size, palette, layers, frames, delays and pixels', function () {
  var p = M.newProject({ w: 20, h: 10, name: '  Hero   walk ', paletteId: 'ember8' });
  M.addLayer(p); M.addFrame(p); M.duplicateFrame(p, 1);
  p.layers[1].hidden = true; p.layers[1].name = 'Outline';
  M.plot(p.frames[0].cels[0], 20, 10, M.ellipsePoints(0, 0, 19, 9, true), M.px(0xc8483b));
  M.plot(p.frames[2].cels[1], 20, 10, M.linePoints(0, 0, 19, 9), BLACK);
  M.setDelay(p, 2, 333); p.fps = 12;
  var ser = M.serialize(p), json = JSON.stringify(ser);
  var q = M.deserialize(json);
  assert.strictEqual(q.name, 'Hero walk');
  assert.deepStrictEqual([q.w, q.h, q.fps, q.frames.length, q.layers.length], [20, 10, 12, 3, 2]);
  assert.deepStrictEqual(q.palette, p.palette);
  assert.strictEqual(q.layers[1].hidden, true); assert.strictEqual(q.layers[1].name, 'Outline');
  assert.strictEqual(q.frames[2].delay, 333);
  assert.strictEqual(q.frames[0].id, p.frames[0].id);
  for (var f = 0; f < 3; f++) for (var l = 0; l < 2; l++) assert.deepStrictEqual(q.frames[f].cels[l], p.frames[f].cels[l]);
  assert.deepStrictEqual(M.serialize(q), ser);
  assert.ok(json.length < 2000, 'compact: ' + json.length);
});
test('serialize: run-length cels of every size and a noisy 128×128', function () {
  var colors = [0x111111, 0x222222, 0x333333], idx = new Map();
  colors.forEach(function (c, i) { idx.set(c, i + 1); });
  [0, 1, 2, 3, 127, 128, 129, 300, 16384].forEach(function (n) {
    var c = new Uint32Array(n);
    for (var i = 0; i < n; i++) c[i] = (i % 7 < 3) ? M.px(colors[i % 3]) : 0;
    assert.deepStrictEqual(M.decodeCel(M.encodeCel(c, idx), n, colors), c, 'n=' + n);
  });
  var p = M.newProject({ w: 128, h: 128 });
  var cc = p.frames[0].cels[0];
  for (var i = 0; i < cc.length; i++) cc[i] = M.px((i * 7919) & 0xffffff);
  var q = M.deserialize(JSON.parse(JSON.stringify(M.serialize(p))));
  assert.deepStrictEqual(q.frames[0].cels[0], cc);
  var bytes = []; for (i = 0; i < 256; i++) bytes.push(i);
  assert.deepStrictEqual(M.b64dec(M.b64enc(bytes)), bytes);
  assert.deepStrictEqual(M.b64dec(M.b64enc([1])), [1]);
  assert.deepStrictEqual(M.b64dec(M.b64enc([1, 2])), [1, 2]);
  assert.strictEqual(M.b64enc([102, 111, 111, 98]), Buffer.from('foob').toString('base64'));
});
test('deserialize: rejects junk, clamps sizes, repairs short / bad cels and limits', function () {
  assert.strictEqual(M.deserialize(null), null);
  assert.strictEqual(M.deserialize('{bad json'), null);
  assert.strictEqual(M.deserialize({ frames: [] }), null);
  var q = M.deserialize({ w: 999, h: 2, frames: [{ cels: ['!!!', 5] }, {}], layers: [{}, {}, {}, {}, {}, {}], colors: ['#zzz', '#ff0000'], fps: 900 });
  assert.deepStrictEqual([q.w, q.h, q.fps, q.layers.length, q.frames.length], [M.MAX_SIZE, M.MIN_SIZE, M.MAX_FPS, M.MAX_LAYERS, 2]);
  assert.ok(q.frames.every(function (f) { return f.cels.length === 4 && f.cels.every(function (c) { return c.length === M.MAX_SIZE * M.MIN_SIZE; }); }));
  // run past the end and an out-of-range color index
  var bytes = [200, 1, 1, 9]; // run 200 of color 1; run 1 of color 9 (unknown → transparent)
  var c = M.decodeCel(M.b64enc(bytes), 64, [0xff0000]);
  assert.ok(Array.from(c).every(function (v) { return v === RED; }));
  var clone = M.cloneProject(M.newProject({ w: 8, h: 8, name: 'A' }), 'newid', 'B');
  assert.strictEqual(clone.id, 'newid'); assert.strictEqual(clone.name, 'B');
  assert.strictEqual(M.newProject({ name: '\u0001  ' }).name, 'Untitled');
});

// ---- custom palettes merge --------------------------------------------------------------------
test('custom palettes: normalize, newest edit wins, tombstones, idempotent merge', function () {
  var a = { v: 1, pals: [{ id: 'p1', name: 'Warm', colors: ['#ff0000', 'nope', '#00ff00'], u: 10 }, { id: 'p2', name: 'Old', colors: ['#000'], u: 5 }], gone: {} };
  var b = { v: 1, pals: [{ id: 'p1', name: 'Warm 2', colors: ['#ff0000'], u: 20 }, { id: 'p3', name: 'New', colors: ['#123456'], u: 7 }], gone: { p2: 6 } };
  var n = M.normPalettes(a);
  assert.deepStrictEqual(n.pals[0].colors, ['#ff0000', '#00ff00']);
  var m = M.mergePalettes(a, b);
  assert.deepStrictEqual(m.pals.map(function (p) { return p.id + ':' + p.name; }), ['p1:Warm 2', 'p3:New']);
  assert.strictEqual(m.gone.p2, 6);
  assert.ok(M.samePalettes(M.mergePalettes(m, a), m));
  assert.ok(M.samePalettes(M.mergePalettes(b, a), m) || M.mergePalettes(b, a).pals.length === 2);
  // re-created after deletion (newer edit) survives
  var c = M.mergePalettes(m, { pals: [{ id: 'p2', name: 'Back', colors: ['#fff'], u: 9 }] });
  assert.ok(c.pals.some(function (p) { return p.id === 'p2'; }));
  assert.deepStrictEqual(M.normPalettes(null), { v: 1, pals: [], gone: {} });
  assert.strictEqual(M.normPalettes({ pals: [{ id: 'x y', colors: ['#fff'] }, { id: 'e', colors: [] }] }).pals.length, 0);
});

if (failed) { console.error('pixel: FAILED — ' + failed + ' failed, ' + checks + ' passed'); process.exit(1); }
console.log('pixel: ok — ' + checks + ' checks');
