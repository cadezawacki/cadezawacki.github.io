/* Headless checks for the December Puzzle Decoder's photo reader. Not loaded by
 * the app (not in the manifest). Run: node txt/widgets/decpuzzle/decpuzzle-scan.test.js
 *
 * The "photos" here are drawn by the test: a paper strip, tilted, on a busy
 * floor, with symbols stamped on it from the reader's own reference shapes. */
'use strict';
var assert = require('assert');
var SC = require('./decpuzzle-scan.js');
var E = require('./decpuzzle.js');

var passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}

var N = 26, GRID = SC.GRID;
function rng(seed) { return function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }
// a reference shape of a class to stamp (the last listed: a clean one)
function shapeOf(cls) {
  var mine = SC._.refs().filter(function (t) { return t.cls === cls; });
  if (!mine.length) throw new Error('no reference for ' + cls);
  var t = mine[mine.length - 1];
  return { v: t.v, aspect: t.aspect };
}
function coverage(v) {
  var mn = Infinity, mx = -Infinity, i, out = new Float64Array(v.length);
  for (i = 0; i < v.length; i++) { if (v[i] < mn) mn = v[i]; if (v[i] > mx) mx = v[i]; }
  for (i = 0; i < v.length; i++) out[i] = (v[i] - mn) / (mx - mn || 1);
  return out;
}
// A W×H photo: a noisy two-tone floor and one strip (centre cx, cy; angle in
// degrees; length, width) carrying `items` (class numbers; ' ' a word gap) in
// one line, read along the strip. upsideDown flips the writing.
function photo(o) {
  var W = o.W || 1000, H = o.H || 700, r = rng(o.seed || 7), d = new Uint8ClampedArray(W * H * 4), x, y;
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
    var q = (y * W + x) * 4, blob = ((x >> 5) + (y >> 5)) % 2 ? 1 : 0, n = (r() - 0.5) * 40;
    d[q] = (blob ? 70 : 120) + n; d[q + 1] = (blob ? 90 : 110) + n; d[q + 2] = (blob ? 80 : 140) + n; d[q + 3] = 255;
  }
  var a = o.angle * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), L = o.L, Wd = o.Wd;
  // lay out the symbols along the strip (u from the start, v across)
  var S = o.size || 34, gap = Math.round(S * 0.25), wgap = Math.round(S * 0.9), u = -L / 2 + S * 0.8, glyphs = [];
  o.items.forEach(function (it) {
    if (it === ' ') { u += wgap - gap; return; }
    var sh = shapeOf(it), gw = sh.aspect >= 1 ? S : S * sh.aspect;
    glyphs.push({ u0: u, u1: u + gw, sh: sh, cov: coverage(sh.v) });
    u += gw + gap;
  });
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
    var dx = x - o.cx, dy = y - o.cy, pu = dx * ux + dy * uy, pv = -dx * uy + dy * ux;
    if (Math.abs(pu) > L / 2 || Math.abs(pv) > Wd / 2) continue;
    var q2 = (y * W + x) * 4, shade = 230 - (pu + L / 2) / L * 25 + (r() - 0.5) * 10;
    var ink = false;
    if (o.upsideDown) { pu = -pu; pv = -pv; }
    for (var k = 0; k < glyphs.length && !ink; k++) {
      var g = glyphs[k];
      if (pu < g.u0 - S || pu > g.u1 + S) continue;
      // the glyph's square cell: S across, centred on its span and the strip's middle
      var cu = (g.u0 + g.u1) / 2, gx = (pu - cu) / S * GRID + GRID / 2 - 0.5, gy = pv / S * GRID + GRID / 2 - 0.5;
      if (gx < 0 || gy < 0 || gx > GRID - 1 || gy > GRID - 1) continue;
      var ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy, c = g.cov;
      var at = function (i, j) { return c[Math.min(GRID - 1, j) * GRID + Math.min(GRID - 1, i)]; };
      var v = (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy;
      if (v > 0.4) ink = true;
    }
    var val = ink ? 35 : shade;
    d[q2] = val; d[q2 + 1] = val - 2; d[q2 + 2] = val - 6;
  }
  return { width: W, height: H, data: d };
}
function symsOf(read) {
  var out = [];
  read.lines.forEach(function (l, li) { if (li) out.push('\n'); l.forEach(function (g) { if (g.gap) out.push(' '); out.push(g.sym); }); });
  return out;
}
var MSG = E.encode('THE CODE IS UNDER THE TREE', 7);   // key H

test('every reference shape unpacks to a full grid and matches itself best', function () {
  var refs = SC._.refs();
  assert.ok(refs.length >= N, 'references: ' + refs.length);
  var classes = {};
  refs.forEach(function (t) {
    assert.strictEqual(t.v.length, GRID * GRID);
    var ss = 0; for (var i = 0; i < t.v.length; i++) ss += t.v[i] * t.v[i];
    assert.ok(Math.abs(ss - 1) < 1e-3, 'unit length');
    classes[t.cls] = 1;
    var best = SC._.classify({ v: t.v, aspect: t.aspect, size: t.size }, true)[0];
    assert.strictEqual(best.c, t.cls, 'class ' + t.cls + ' read as ' + best.c);
  });
  for (var c = 0; c < N; c++) assert.ok(classes[c], 'no reference for symbol ' + c);
  assert.ok(classes[N + 3] && classes[N + 4], 'clue-number digits');
});

test('finds a tilted strip on a busy floor and reads it', function () {
  var img = photo({ W: 1300, H: 700, cx: 650, cy: 340, angle: -9, L: 1160, Wd: 120, items: MSG });
  var strips = SC.findStrips(img);
  assert.strictEqual(strips.length, 1, 'strips: ' + strips.length);
  var st = strips[0];
  assert.ok(Math.abs(Math.abs(st.ux) - Math.cos(9 * Math.PI / 180)) < 0.03, 'axis ' + st.ux.toFixed(3));
  assert.ok(Math.abs(st.L - 1160) < 40 && Math.abs(st.W - 120) < 20, 'size ' + Math.round(st.L) + '×' + Math.round(st.W));
  var res = SC.scan(img);
  assert.strictEqual(res.strips.length, 1);
  assert.deepStrictEqual(symsOf(res.strips[0]), MSG);
  var rk = E.rank(symsOf(res.strips[0]));
  assert.strictEqual(E.ALPHA[rk[0].key], 'H');
  assert.strictEqual(E.readsAs(symsOf(res.strips[0]), rk[0].key), 'THE CODE IS UNDER THE TREE');
});

test('reads a strip photographed upside down, and steeply turned', function () {
  var a = SC.scan(photo({ W: 1300, H: 700, cx: 650, cy: 350, angle: 6, L: 1160, Wd: 120, items: MSG, upsideDown: true, seed: 3 }));
  assert.strictEqual(a.strips.length, 1);
  assert.strictEqual(a.strips[0].orient, 2);
  assert.deepStrictEqual(symsOf(a.strips[0]), MSG);
  var b = SC.scan(photo({ W: 700, H: 1300, cx: 350, cy: 650, angle: 78, L: 1160, Wd: 120, items: MSG, seed: 5 }));
  assert.strictEqual(b.strips.length, 1);
  assert.deepStrictEqual(symsOf(b.strips[0]), MSG);
});

test('a clue number in front becomes the label, not a symbol', function () {
  var items = [N + 3, ' '].concat(MSG.slice(0, 11));
  var res = SC.scan(photo({ cx: 500, cy: 350, angle: -4, L: 800, Wd: 120, items: items, seed: 11 }));
  assert.strictEqual(res.strips.length, 1);
  var r = res.strips[0];
  assert.strictEqual(r.label, '3');
  assert.strictEqual(r.labelGlyphs.length, 1);
  assert.deepStrictEqual(symsOf(r), MSG.slice(0, 11));
});

test('small writing is read enlarged', function () {
  var img = photo({ cx: 500, cy: 350, angle: -9, L: 560, Wd: 60, size: 14, items: MSG.slice(0, 17), seed: 9 });
  var res = SC.scan(img);
  assert.strictEqual(res.strips.length, 1);
  assert.deepStrictEqual(symsOf(res.strips[0]), MSG.slice(0, 17));
});

test('a box drawn round the strip reads just that', function () {
  var img = photo({ W: 1300, H: 700, cx: 650, cy: 350, angle: 0, L: 1160, Wd: 120, items: MSG, seed: 13 });
  var res = SC.scan(img, { box: { x: 40, y: 270, w: 1220, h: 160 } });
  assert.strictEqual(res.strips.length, 1);
  assert.deepStrictEqual(symsOf(res.strips[0]), MSG);
});

test('no paper, no reading', function () {
  var r = rng(1), W = 400, H = 300, d = new Uint8ClampedArray(W * H * 4);
  for (var i = 0; i < W * H; i++) { var v = 60 + r() * 60; d[i * 4] = v; d[i * 4 + 1] = v + 10; d[i * 4 + 2] = v - 10; d[i * 4 + 3] = 255; }
  assert.strictEqual(SC.scan({ width: W, height: H, data: d }).strips.length, 0);
});

test('symbol crops and corners map back onto the photo', function () {
  var img = photo({ W: 1300, H: 700, cx: 650, cy: 340, angle: -9, L: 1160, Wd: 120, items: MSG });
  var r = SC.scan(img).strips[0], g = r.lines[0][0];
  var im = SC.glyphImage(r, g, 2);
  assert.strictEqual(im.width, g.x1 - g.x0 + 5);
  assert.strictEqual(im.data.length, im.width * im.height * 4);
  var dark = 0; for (var i = 0; i < im.data.length; i += 4) if (im.data[i] < 100) dark++;
  assert.ok(dark > 20, 'the crop shows ink');
  var c = SC.glyphCorners(r, g), mx = 0, my = 0;
  c.forEach(function (p) { mx += p[0] / 4; my += p[1] / 4; });
  // the first symbol sits near the start (left end) of the strip
  assert.ok(mx > 60 && mx < 200 && my > 380 && my < 480, 'first symbol at ' + Math.round(mx) + ',' + Math.round(my));
});

test('sense correction swaps an unsure symbol for its runner-up when that reads', function () {
  var truth = E.encode('EVIDENCE SUGGESTS BENSON WAS IN EITHER THE ALCHEMY LAB', 4);
  var items = truth.map(function (t) { return typeof t === 'number' ? { sym: t, alts: [{ c: t, sim: 0.9 }, { c: (t + 5) % N, sim: 0.7 }] } : t; });
  // two symbols misread, the right one a close second
  [1, 12].forEach(function (i) { var t = truth[i]; items[i] = { sym: (t + 3) % N, alts: [{ c: (t + 3) % N, sim: 0.81 }, { c: t, sim: 0.79 }] }; });
  var fix = E.correct(items);
  assert.deepStrictEqual(fix.toks, truth);
  assert.deepStrictEqual(fix.changed.sort(function (a, b) { return a - b; }), [1, 12]);
  assert.strictEqual(E.ALPHA[fix.key], 'E');
  // a sure reading is left alone, and gibberish isn't "fixed" into words
  assert.deepStrictEqual(E.correct(truth.map(function (t) { return typeof t === 'number' ? { sym: t, alts: [{ c: t, sim: 0.9 }, { c: (t + 1) % N, sim: 0.5 }] } : t; })).changed, []);
  var short = E.correct([{ sym: 1, alts: [{ c: 1, sim: 0.8 }, { c: 2, sim: 0.79 }] }]);
  assert.deepStrictEqual(short.changed, []);
});

test('reading a phone-sized photo stays quick', function () {
  var img = photo({ W: 2000, H: 1200, cx: 1000, cy: 600, angle: -9, L: 1800, Wd: 190, size: 52, items: MSG, seed: 21 });
  var t0 = Date.now(), res = SC.scan(img), ms = Date.now() - t0;
  assert.deepStrictEqual(symsOf(res.strips[0]), MSG);
  assert.ok(ms < 4000, 'took ' + ms + 'ms');
});

console.log(passed + ' passed' + (process.exitCode ? '' : ', all good'));
