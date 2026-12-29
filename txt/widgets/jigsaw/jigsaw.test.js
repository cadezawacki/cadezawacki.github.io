/* Jigsaw without a page — run with: node txt/widgets/jigsaw/jigsaw.test.js
 * Cutting (each outline fits its neighbors exactly, every pixel of the picture belongs to exactly one
 * piece, knobs stay inside the margin), snapping (neighbors, groups, turned pieces, the board), and
 * what is kept (games from anything, progress across devices in either order). */
'use strict';
const assert = require('assert');
const J = require('./jigsaw.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + ' (' + (Date.now() - t) + ' ms)'); };
const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;

test('every inner edge is the same curve on both sides, backwards', () => {
  for (const nn of J.COUNTS) for (const wide of [false, true]) {
    const [cols, rows] = J.grid(nn, wide), C = J.cut(cols, rows, 1200 / Math.max(cols, rows), 1200 / Math.max(cols, rows), 'e' + nn);
    assert.equal(C.pieces.length, nn);
    C.pieces.forEach(p => {
      if (p.cx < cols - 1) { const q = C.pieces[p.i + 1], a = p.sides[1], b = q.sides[3]; assert.equal(a.length, 10); a.forEach((pt, k) => assert(same(pt, b[9 - k]), 'right fits left')); }
      if (p.cy < rows - 1) { const q = C.pieces[p.i + cols], a = p.sides[2], b = q.sides[0]; a.forEach((pt, k) => assert(same(pt, b[9 - k]), 'bottom fits top')); }
      // the outline is closed: each side starts where the last ended
      for (let k = 0; k < 4; k++) assert(same(p.sides[k][p.sides[k].length - 1], p.sides[(k + 1) % 4][0]));
      // knobs stay inside the margin of the piece's own canvas
      J.outline(p, 8).forEach(pt => assert(pt[0] >= p.x0 - C.pad && pt[0] <= p.x0 + C.cw + C.pad && pt[1] >= p.y0 - C.pad && pt[1] <= p.y0 + C.ch + C.pad));
      assert.equal(p.edge, p.cx === 0 || p.cy === 0 || p.cx === cols - 1 || p.cy === rows - 1);
    });
  }
});

test('every pixel of the picture is in exactly one piece', () => {
  for (const [cols, rows, cw, ch] of [[3, 4, 40, 40], [6, 4, 31, 37], [4, 6, 45, 30]]) {
    const C = J.cut(cols, rows, cw, ch, 'px' + cols), polys = C.pieces.map(p => { const o = J.outline(p, 24); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; o.forEach(q => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }); return { o, x0, y0, x1, y1 }; });
    let knobs = 0;
    for (let y = 0.5; y < rows * ch; y += 1) for (let x = 0.5; x < cols * cw; x += 1) {
      let hits = 0, own = -1;
      polys.forEach((p, i) => { if (x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1 && J.inside(p.o, x, y)) { hits++; own = i; } });
      assert.equal(hits, 1, cols + 'x' + rows + ': pixel ' + x + ',' + y + ' in ' + hits + ' pieces');
      if (own !== Math.floor(y / ch) * cols + Math.floor(x / cw)) knobs++;
    }
    assert(knobs > cols * rows * 10, 'the knobs really reach into the neighbors');
  }
});

test('the same seed cuts the same; another seed differently; knobs vary', () => {
  const a = J.cut(4, 6, 50, 50, 's'), b = J.cut(4, 6, 50, 50, 's'), c = J.cut(4, 6, 50, 50, 't');
  assert.deepEqual(a, b); assert.notDeepEqual(a, c);
  const tops = a.pieces.filter(p => p.cy > 0).map(p => p.sides[0][4][1] - p.y0);
  assert(tops.some(v => v > 5) && tops.some(v => v < -5), 'knobs go both ways');
});

const fresh = (o) => J.deal(Object.assign({ seed: 'g', pic: 'lake', n: 24, w: 400, h: 600 }, o));
const put = (G, i, x, y) => { G.P[i].at = 1; G.P[i].x = x; G.P[i].y = y; };
test('a piece put near its neighbor joins it; the group moves as one and joins more', () => {
  const G = fresh(), w = 100, h = 100;           // 4 × 6 cells of 100
  assert.equal(G.cols, 4); assert.equal(G.rows, 6);
  put(G, 0, 1000, 1000); put(G, 1, 1000 + w + 9, 1000 - 7);
  let r = J.snap(G, 1); assert.equal(r.joined, 1); assert.equal(G.P[1].g, 0); assert.equal(G.P[1].x, 1000 + w); assert.equal(G.P[1].y, 1000);
  J.moveGroup(G, 0, 50, 20); assert.equal(G.P[1].x, 1150); assert.equal(G.P[0].y, 1020);
  put(G, 5, 1150 + 12, 1120 - 10); r = J.snap(G, 5); assert(r.joined >= 1); assert.equal(G.P[5].g, 0);
  assert.deepEqual(J.members(G, 0), [0, 1, 5]);
  // too far: nothing
  put(G, 2, 1250 + 40, 1020); r = J.snap(G, 2); assert.equal(r.joined, 0); assert.equal(G.P[2].g, 2);
  // a piece that is not a neighbor does not join, however close
  put(G, 10, 1250, 1020); r = J.snap(G, 10); assert.equal(G.P[10].g, 10);
  assert(!G.done);
});

test('turned pieces join only when turned alike, the right way round', () => {
  const G = fresh({ rot: true }); G.P.forEach(p => { p.r = 0; });
  put(G, 0, 500, 500); put(G, 1, 500 + 100, 500);
  G.P[1].r = 1; assert.equal(J.snap(G, 1).joined, 0, 'turned differently');
  // turn piece 0 a quarter too: its right neighbor belongs below it now
  G.P[0].r = 1; put(G, 1, 500, 500 + 100 + 6); G.P[1].r = 1;
  assert.equal(J.snap(G, 1).joined, 1); assert.equal(G.P[1].y, 600);
  // turning the group four times brings everything back
  const before = JSON.stringify(G.P.slice(0, 2));
  for (let k = 0; k < 4; k++) J.rotate(G, 0, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(G.P.slice(0, 2))).map(p => [Math.round(p.x), Math.round(p.y), p.r]), JSON.parse(before).map(p => [p.x, p.y, p.r]));
  // a turned group does not go into the board
  J.moveGroup(G, 0, -G.P[0].x, -G.P[0].y); assert(!J.snap(G, 0).placed);
});

test('the board: near its place and upright it goes in, and so does everything that joins it; all in: done', () => {
  const G = fresh();
  put(G, 6, 200 + 10, 100 - 12); let r = J.snap(G, 6); assert(r.placed); assert.equal(G.P[6].at, 2); assert.equal(G.P[6].x, 200);
  put(G, 7, 300 + 8, 100); r = J.snap(G, 7); assert.equal(G.P[7].at, 2, 'joined a piece in place');
  // every piece, each dropped near its place in a random order
  const rr = K.rng('all');
  rr.shuffle(G.P.map((p, i) => i)).forEach(i => { if (G.P[i].at === 2) return; put(G, i, (i % 4) * 100 + rr() * 16 - 8, Math.floor(i / 4) * 100 + rr() * 16 - 8); J.snap(G, G.P[i].g); });
  assert(G.done); assert.equal(J.progress(G), 24);
});

test('random play keeps groups whole: members always where their neighbors say', () => {
  const G = fresh({ rot: true, n: 48, w: 600, h: 800 }), r = K.rng('play'), w = G.w / G.cols, h = G.h / G.rows;
  G.P.forEach((p, i) => { p.at = 1; p.x = r() * 1600 - 400; p.y = r() * 1600 - 400; });
  for (let s = 0; s < 4000; s++) {
    const i = r.int(G.n), g = G.P[i].g;
    if (G.P[i].at === 2) continue;
    if (r() < 0.15 && G.rot) J.rotate(G, g, i);
    // often near a true neighbor, so that groups form
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]][r.int(4)], j = i + nb[0] + nb[1] * G.cols;
    if (r() < 0.6 && j >= 0 && j < G.n && G.P[j].at === 1 && G.P[j].g !== g) {
      const c = J.center(G, j), d = J.turn(-nb[0] * w, -nb[1] * h, G.P[j].r), tx = c[0] + d[0] + r() * 10 - 5, ty = c[1] + d[1] + r() * 10 - 5, ci = J.center(G, i);
      while (G.P[i].r !== G.P[j].r) J.rotate(G, g, i);
      const ci2 = J.center(G, i); J.moveGroup(G, g, tx - ci2[0], ty - ci2[1]); void ci;
    } else J.moveGroup(G, g, r() * 200 - 100, r() * 200 - 100);
    J.snap(G, G.P[i].g);
    if (s % 200 === 0) {
      const groups = {}; G.P.forEach((p, k) => { (groups[p.g] = groups[p.g] || []).push(k); });
      Object.values(groups).forEach(m => { const a = m[0], pa = G.P[a]; assert.equal(Math.min(...m), G.P[a].g); m.forEach(k => { const p = G.P[k]; assert.equal(p.r, pa.r); assert.equal(p.at, pa.at); const d = J.turn((k % G.cols - a % G.cols) * w, (Math.floor(k / G.cols) - Math.floor(a / G.cols)) * h, pa.r); assert(Math.abs(p.x - pa.x - d[0]) < 1e-6 && Math.abs(p.y - pa.y - d[1]) < 1e-6, 'group whole'); }); });
    }
  }
  assert(Object.keys(G.P.reduce((o, p) => (o[p.g] = 1, o), {})).length < 30, 'groups formed');
  // and kept: the same game comes back the same
  const back = J.cleanGame(JSON.parse(JSON.stringify(G)));
  assert.deepEqual(back.P, G.P);
});

test('kept games from anything; groups that do not hold together part', () => {
  assert.equal(J.cleanGame(null), null); assert.equal(J.cleanGame({ P: 'x' }), null); assert.equal(J.cleanGame({ cols: 3, rows: 4, w: 300, h: 400, P: [1, 2] }), null);
  const G = fresh(); put(G, 0, 10, 10); put(G, 1, 110, 10); J.snap(G, 1);
  const raw = JSON.parse(JSON.stringify(G));
  raw.P[1].x = 400;                       // moved apart by some mistake
  raw.P[2] = { x: 'q', y: null, r: 7, g: 99, at: 5 };
  raw.P[3].at = 2;                         // "in place", but it is not
  raw.tray = [5, 5, 'a', -1];
  const c = J.cleanGame(raw);
  assert.equal(c.P[1].g, 1); assert.equal(c.P[0].g, 0);
  assert.deepEqual(c.P[2], { x: 0, y: 0, r: 0, g: 2, at: 0 });
  assert.notEqual(c.P[3].at, 2);
  assert.equal(new Set(c.tray).size, c.tray.length); assert(c.tray.every(i => c.P[i].at === 0)); assert.equal(c.tray.length, c.P.filter(p => p.at === 0).length);
  assert.equal(J.cleanGame(Object.assign({}, raw, { w: 1e9 })), null);
});

test('progress across devices: either order, nonsense thrown out', () => {
  const a = J.clean({ done: { 12: 3, 24: 'x', 7: 9 }, best: { 12: 50000, 48: 900000 } }), b = J.clean({ done: { 12: 1, 150: 2 }, best: { 12: 40000, 150: -3 } });
  assert.deepEqual(J.merge(a, b), J.merge(b, a));
  assert.deepEqual(J.merge(a, b), { done: { 12: 3, 150: 2 }, best: { 12: 40000, 48: 900000 } });
  assert.deepEqual(J.clean({}), { done: {}, best: {} });
});

console.log(n + ' right');
