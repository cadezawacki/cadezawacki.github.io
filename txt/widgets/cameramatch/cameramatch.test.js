/* Camera Match without a page — run with: node txt/widgets/cameramatch/cameramatch.test.js
 * Fitting made-up pictures (known shift, turn and size, other light, other sizes), the live meter's advice,
 * transforms, the common crop, a new reference, two devices meeting, broken kept data, dates and EXIF, the GIF encoder. */
'use strict';
process.env.TZ = 'America/New_York';
const assert = require('assert');
const M = require('./cameramatch.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const near = (a, b, e, what) => assert(Math.abs(a - b) <= e, (what || '') + ' ' + a + ' vs ' + b);

// a made-up scene in reference units (u across the width, centered): soft-edged shapes on a slope of light
function scene(u, v) {
  const sm = d => 1 / (1 + Math.exp(-d * 180));
  let val = 90 + 60 * u;
  val += 80 * sm(0.12 - Math.max(Math.abs(u + 0.18), Math.abs(v - 0.05)));
  val -= 60 * sm(0.09 - Math.hypot(u - 0.22, v + 0.12));
  val += 50 * sm(0.03 - Math.abs(v - 0.2 - 0.15 * u)) * sm(0.35 - Math.abs(u));
  val += 40 * (Math.floor((u + 1) * 14) % 2) * sm(0.06 - Math.abs(v + 0.25));
  val -= 45 * sm(0.05 - Math.hypot(u + 0.32, v + 0.2));
  return val;
}
// the scene as a camera with transform x sees it, w × h, with other light: [gain, offset, slope across]
function shot(w, h, x, light) {
  const g = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const u = (i - (w - 1) / 2) / w, v = (y - (h - 1) / 2) / w, r = M.back(x, [u, v]); let val = scene(r[0], r[1]); if (light) val = val * light[0] + light[1] + light[2] * u * 255; g[y * w + i] = val; }
  return { g, w, h };
}
const ref = shot(320, 240, M.ID_X);
const px = (a, x, W) => Math.hypot(a.dx - x.dx, a.dy - x.dy) * W;

test('fitting finds a known shift, turn and size within a pixel, also in other light', () => {
  const cases = [[{ dx: 0.03, dy: -0.02, r: 0.05, k: 1.06 }, [0.6, 30, 0.2]], [{ dx: -0.08, dy: 0.05, r: -0.12, k: 0.9 }, [1.3, -25, 0]], [{ dx: 0.12, dy: 0.06, r: 0.15, k: 1.15 }, [0.8, 10, -0.15]], [M.ID_X, null]];
  for (const [x, light] of cases) {
    const a = M.align(ref, shot(320, 240, x, light));
    assert(px(a, x, 320) < 1, 'shift off by ' + px(a, x, 320).toFixed(2) + ' px'); near(a.r, x.r, 0.4 * Math.PI / 180, 'turn'); near(a.k, x.k, 0.006, 'size'); assert(a.score > 0.7, 'sure');
  }
});
test('a visit of another size and shape: the transform is still in units of the width', () => {
  const x = { dx: -0.04, dy: 0.03, r: -0.06, k: 0.95 }, a = M.align(ref, shot(400, 300, x, [0.9, 5, 0]));
  assert(px(a, x, 320) < 1, px(a, x, 320)); near(a.r, x.r, 0.007); near(a.k, x.k, 0.006);
});
test('starting from a guess (by hand first, then automatic) gets there too', () => {
  const x = { dx: 0.05, dy: 0.01, r: 0.08, k: 1.04 }, a = M.align(ref, shot(320, 240, x), { from: { dx: 0.04, dy: 0.0, r: 0.06, k: 1.02 } });
  assert(px(a, x, 320) < 1); near(a.r, x.r, 0.007);
});
test('a picture of something else scores low', () => {
  const other = { g: new Float32Array(320 * 240).map((v, i) => 128 + 60 * Math.sin(i * 0.37) * Math.cos(i * 0.011)), w: 320, h: 240 };
  assert(M.align(ref, other).score < 0.35);
});

test('the live meter: which way to move, and when it fits', () => {
  const T = M.tracker(ref, 112), say = x => { let m; for (let i = 0; i < 2; i++) m = M.track(T, shot(480, 360, x, [1.2, -10, 0])); return M.advise(m, 'normal'); };
  let a = say(M.ID_X); assert(a.ok && a.fit > 90, JSON.stringify(a)); assert.equal(a.words, 'Hold it there');
  a = say({ dx: 0.08, dy: 0, r: 0, k: 1 }); assert(!a.ok && /right/i.test(a.words) && a.dir[0] > 0, a.words);
  a = say({ dx: 0, dy: -0.06, r: 0, k: 1 }); assert(/up/i.test(a.words), a.words);
  a = say({ dx: 0, dy: 0, r: 0, k: 0.88 }); assert(/closer/i.test(a.words) && a.zoom === 1, a.words);
  a = say({ dx: 0, dy: 0, r: 0, k: 1.12 }); assert(/back/i.test(a.words), a.words);
  a = say({ dx: 0, dy: 0, r: 0.07, k: 1 }); assert(/clockwise/.test(a.words) && !/counter/.test(a.words), a.words);
  a = say({ dx: 0.005, dy: 0.004, r: 0.004, k: 1.008 }); assert(a.ok, 'close enough: ' + a.words);
  assert.equal(M.advise({ x: { dx: 0.01, dy: 0, r: 0, k: 1 }, score: 0.9 }, 'exact').ok, false); assert.equal(M.advise({ x: { dx: 0.01, dy: 0, r: 0, k: 1 }, score: 0.9 }, 'relaxed').ok, true);
  assert.equal(M.advise(null).sure, false);
});

test('transforms: forward and back, composed, inverted', () => {
  const x = { dx: 0.1, dy: -0.05, r: 0.3, k: 1.2 }, y = { dx: -0.02, dy: 0.04, r: -0.1, k: 0.9 }, u = [0.21, -0.13];
  const b = M.back(x, M.fwd(x, u)); near(b[0], u[0], 1e-12); near(b[1], u[1], 1e-12);
  const c = M.compose(x, y), p = M.fwd(c, u), q = M.fwd(x, M.fwd(y, u)); near(p[0], q[0], 1e-12); near(p[1], q[1], 1e-12);
  const i = M.compose(x, M.invert(x)); near(i.dx, 0, 1e-12); near(i.dy, 0, 1e-12); near(i.r, 0, 1e-12); near(i.k, 1, 1e-12);
});
test('drawing a visit: its pixels land where the transform says', () => {
  const x = { dx: 0.07, dy: 0.02, r: -0.2, k: 1.1 }, vw = 800, vh = 600, cx = 200, cy = 150, D = 380, m = M.place(x, vw, vh, cx, cy, D);
  for (const [px1, py] of [[0, 0], [800, 0], [400, 300], [123, 456]]) {
    const sx = m[0] * px1 + m[2] * py + m[4], sy = m[1] * px1 + m[3] * py + m[5], u = M.back(x, [(px1 - vw / 2) / vw, (py - vh / 2) / vw]);
    near(sx, cx + u[0] * D, 1e-9); near(sy, cy + u[1] * D, 1e-9);
  }
});
test('two pairs of points, and two fingers', () => {
  const x = { dx: 0.03, dy: -0.04, r: 0.25, k: 0.85 }, r1 = [-0.2, 0.1], r2 = [0.3, -0.05], f = M.fromPoints(r1, r2, M.fwd(x, r1), M.fwd(x, r2));
  ['dx', 'dy', 'r', 'k'].forEach(k => near(f[k], x[k], 1e-9, k));
  assert.equal(M.fromPoints(r1, r1, [0, 0], [0.1, 0]), null);
  // the visit's points under the fingers stay under them
  const a0 = [100, 120], b0 = [260, 140], a1 = [130, 100], b1 = [300, 180], y = M.pinch(x, a0, b0, a1, b1, 200, 150, 400);
  const under = (t, p) => M.fwd(t, [(p[0] - 200) / 400, (p[1] - 150) / 400]);
  [[a0, a1], [b0, b1]].forEach(([p0, p1]) => { const v0 = under(x, p0), v1 = under(y, p1); near(v0[0], v1[0], 1e-9); near(v0[1], v1[1], 1e-9); });
});
test('the common crop: inside every picture, the reference\'s shape, as big as the overlap allows', () => {
  const hr = 0.75;
  let c = M.crop(hr, [{ x: M.ID_X, hv: 0.75 }]); near(c.x1 - c.x0, 1, 0.01); near((c.y1 - c.y0) / (c.x1 - c.x0), hr, 1e-6);
  c = M.crop(hr, [{ x: { dx: 0.1, dy: 0, r: 0, k: 1 }, hv: 0.75 }]); near(c.x1 - c.x0, 0.9, 0.01, 'a shift of a tenth leaves nine tenths');
  const R = require('../../core/widget-kit.js').rng('crop');
  for (let t = 0; t < 40; t++) {
    const list = []; for (let i = 0; i < 1 + (t % 5); i++) list.push({ x: { dx: (R() - 0.5) * 0.15, dy: (R() - 0.5) * 0.12, r: (R() - 0.5) * 0.2, k: 0.9 + R() * 0.2 }, hv: R() < 0.3 ? 1.33 : 0.75 });
    c = M.crop(hr, list); assert(c, 'a crop'); near((c.y1 - c.y0) / (c.x1 - c.x0), hr, 1e-6);
    const pts = [[c.x0, c.y0], [c.x1, c.y0], [c.x1, c.y1], [c.x0, c.y1]];
    for (const v of list) { const fp = M.footprint(v.x, v.hv); pts.forEach(p => assert(M.inPoly(fp, p), 'corner outside a visit')); }
    pts.forEach(p => assert(Math.abs(p[0]) <= 0.5 + 1e-9 && Math.abs(p[1]) <= hr / 2 + 1e-9, 'outside the reference'));
    const grow = 1.02, cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2, big = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => [cx + sx * (c.x1 - c.x0) / 2 * grow, cy + sy * (c.y1 - c.y0) / 2 * grow]);
    assert(!list.every(v => big.every(p => M.inPoly(M.footprint(v.x, v.hv), p))) || big.some(p => Math.abs(p[0]) > 0.5 || Math.abs(p[1]) > hr / 2), 'could have been bigger');
  }
  assert.equal(M.crop(hr, [{ x: { dx: 1.5, dy: 0, r: 0, k: 1 }, hv: 0.75 }]), null);
});

const K = require('../../core/widget-kit.js');
const ser = (id, o) => Object.assign({ id, u: 1, o: 1, name: id, at: 1, every: 0, ref: '', note: '' }, o);
const vis = (id, s, t, o) => Object.assign({ id, u: 1, o: 1, s, t, dev: 'd', w: 400, h: 300, note: '', fit: '', bytes: 10 }, o);
test('a new reference: every visit keeps where it lies', () => {
  const st = M.clean({ series: [ser('A')], visits: [vis('1', 'A', 1), vis('2', 'A', 2, { x: { dx: 0.05, dy: -0.02, r: 0.1, k: 1.1 }, fit: 'auto' }), vis('3', 'A', 3, { x: { dx: -0.03, dy: 0.04, r: -0.05, k: 0.95 }, fit: 'hand' })] });
  const before = st.visits.map(v => M.xOf(v, M.refOf(st, 'A'))), u = [0.12, -0.08];
  // where a point of the old reference lies in each visit, before and after
  const there = list => list.map(x => M.fwd(x, u));
  const was = there(before);
  assert(M.reRef(st, 'A', '2', 100)); assert.equal(M.refOf(st, 'A').id, '2');
  const ref = M.refOf(st, 'A'), now = st.visits.map(v => M.xOf(v, ref));
  // the old reference's point u, in new reference units, then into each visit
  const inNew = M.back(M.xOf(st.visits[0], ref), u);
  now.forEach((x, i) => { const p = M.fwd(x, inNew); near(p[0], was[i][0], 1e-9); near(p[1], was[i][1], 1e-9); });
  assert.equal(st.visits[1].x, undefined, 'the new reference needs none');
});
test('two devices: the newer edit wins, deleted stays deleted, the same whoever is first', () => {
  const a = M.clean({ series: [ser('A', { name: 'Balcony', u: 5 }), ser('B')], visits: [vis('1', 'A', 1), vis('2', 'A', 2, { note: 'old', u: 3 }), vis('3', 'B', 3)], gone: {} });
  const b = M.clean({ series: [ser('A', { name: 'Balcony west', u: 9 })], visits: [vis('1', 'A', 1), vis('2', 'A', 2, { note: 'new', u: 4, x: { dx: 0.01, dy: 0, r: 0, k: 1 }, fit: 'hand' }), vis('4', 'A', 4, { u: 2 })], gone: { B: 8, 3: 8 } });
  const ab = M.merge(a, b), ba = M.merge(b, a), norm = s => JSON.stringify({ s: s.series.map(x => x.id + x.name).sort(), v: s.visits.map(x => x.id + x.note + x.fit).sort(), g: Object.keys(s.gone).sort() });
  assert.equal(norm(ab), norm(ba));
  assert.deepEqual(ab.series.map(s => s.name), ['Balcony west']); assert.deepEqual(ab.visits.map(v => v.id).sort(), ['1', '2', '4']);
  assert.equal(ab.visits.find(v => v.id === '2').note, 'new'); assert.equal(ab.visits.find(v => v.id === '2').fit, 'hand');
  assert.equal(M.clean(ab).visits.length, 3, 'clean keeps what merge made');
});
test('broken or older kept data gives a sound state', () => {
  for (const raw of [{}, null, 5, 'x', { series: 'no', visits: {} }, { series: [null, 1, { id: 'A', name: 7, every: 'x', u: 'NaN' }], visits: [{ id: 'v', s: 'A', x: { dx: 'a' }, thumb: 'javascript:1', tilt: [1], t: 'y', w: -3 }, { id: 'w', s: 'nope' }], gone: { a: 'x', b: 5 } }]) {
    const s = M.clean(raw); assert(Array.isArray(s.series) && Array.isArray(s.visits) && typeof s.gone === 'object');
    s.visits.forEach(v => { assert(!v.thumb || v.thumb.startsWith('data:image/')); assert(v.w >= 0); assert(!v.x || isFinite(v.x.k)); });
  }
  const s = M.clean({ series: [{ id: 'A', name: '  ', every: 30 }], visits: [{ id: 'v', s: 'A', x: { dx: 0.1, dy: 0, r: 0, k: 9 } }] });
  assert.equal(s.series[0].name, 'Series'); assert.equal(s.series[0].every, 30); assert.equal(s.visits[0].x, undefined, 'a transform that makes no sense is dropped');
  assert.equal(M.refOf(s, 'A').id, 'v'); assert.equal(M.refOf(s, 'none'), null);
});
test('the thumbs that travel stay within the budget; the first and the last of each series keep theirs', () => {
  const th = 'data:image/jpeg;base64,' + 'A'.repeat(2400), st = { series: [ser('A'), ser('B')], visits: [], gone: { old: 1, recent: Date.now() } };
  for (let i = 0; i < 70; i++) st.visits.push(vis('a' + i, 'A', i, { thumb: th }));
  for (let i = 0; i < 20; i++) st.visits.push(vis('b' + i, 'B', i, { thumb: th }));
  const dropped = M.trim(st, 120000); assert(dropped > 0 && JSON.stringify(st).length <= 120000, JSON.stringify(st).length);
  ['a0', 'a69', 'b0', 'b19'].forEach(id => assert(st.visits.find(v => v.id === id).thumb, id));
  assert(!st.gone.old && st.gone.recent, 'old deletions forgotten');
});

test('dates: spans, months of other lengths, the next visit, summer time', () => {
  const d = (y, m, dd, h) => new Date(y, m - 1, dd, h || 12).getTime();
  assert.equal(M.spanText(d(2026, 3, 1), d(2026, 3, 1, 20)), 'same day'); assert.equal(M.spanText(d(2026, 3, 1), d(2026, 3, 4)), '3 days');
  assert.equal(M.spanText(d(2026, 3, 1), d(2026, 3, 22)), '3 weeks'); assert.equal(M.spanText(d(2026, 1, 31), d(2026, 7, 30)), '5 months');
  assert.equal(M.spanText(d(2025, 2, 10), d(2026, 6, 12)), '1 year, 4 months'); assert.equal(M.spanText(d(2026, 6, 12), d(2025, 2, 10)), '1 year, 4 months');
  assert.equal(new Date(M.addMonths(d(2026, 1, 31), 1)).getDate(), 28); assert.equal(new Date(M.addMonths(d(2028, 1, 31), 1)).getDate(), 29); assert.equal(new Date(M.addMonths(d(2026, 11, 30), 3)).getMonth(), 1);
  // a week over the start of summer time (March 8, 2026 in New York) is still 7 calendar days, due at 9 in the morning
  const due = new Date(M.nextDue(d(2026, 3, 5, 18), 7)); assert.equal(due.getDate(), 12); assert.equal(due.getHours(), 9);
  assert.equal(M.days(d(2026, 3, 7, 23), d(2026, 3, 9, 1)), 2); assert.equal(M.days(d(2026, 11, 1, 0), d(2026, 11, 2, 0)), 1);
  assert.equal(new Date(M.nextDue(d(2026, 1, 31), 30)).getDate(), 28); assert.equal(M.nextDue(d(2026, 1, 31), 0), null);
  assert.equal(M.dueText(d(2026, 3, 9, 9), d(2026, 3, 9, 20)), 'due today'); assert.equal(M.dueText(d(2026, 3, 10, 9), d(2026, 3, 9, 20)), 'due tomorrow'); assert.equal(M.dueText(d(2026, 3, 5, 9), d(2026, 3, 9)), 'due 4 days ago');
  assert.equal(M.dateText(d(2025, 7, 4), true), 'Jul 4, 2025');
});
test('EXIF: the date a photo was taken and its orientation, in both byte orders', () => {
  const jpeg = le => {
    const b = [], u16 = v => (le ? b.push(v & 255, v >> 8) : b.push(v >> 8, v & 255)), u32 = v => (le ? b.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, v >>> 24) : b.push(v >>> 24, (v >> 16) & 255, (v >> 8) & 255, v & 255));
    const date = '2024:05:17 08:41:09\0';
    b.push(...(le ? [0x49, 0x49] : [0x4d, 0x4d])); u16(42); u32(8);
    u16(2); u16(0x0112); u16(3); u32(1); u16(6); u16(0); u16(0x8769); u16(4); u32(1); u32(38); u32(0);
    u16(1); u16(0x9003); u16(2); u32(date.length); u32(56); u32(0);
    for (const ch of date) b.push(ch.charCodeAt(0));
    const app = [0x45, 0x78, 0x69, 0x66, 0, 0].concat(b), len = app.length + 2;
    return Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xe1, len >> 8, len & 255].concat(app, [0xff, 0xda, 0, 2]));
  };
  for (const le of [true, false]) { const e = M.exif(jpeg(le)); assert.equal(e.orient, 6); const t = new Date(e.date); assert.deepEqual([t.getFullYear(), t.getMonth(), t.getDate(), t.getHours(), t.getMinutes()], [2024, 4, 17, 8, 41]); }
  assert.deepEqual(M.exif(new Uint8Array([1, 2, 3])), { date: null, orient: null }); assert.equal(M.exif(Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0, 8, 1, 2, 3, 4, 5, 6])).date, null);
});

// a small GIF reader: enough to check what the encoder wrote
function readGif(b) {
  assert.equal(String.fromCharCode(...b.slice(0, 6)), 'GIF89a');
  const w = b[6] | b[7] << 8, h = b[8] | b[9] << 8, N = 2 << (b[10] & 7); let i = 13 + N * 3; const frames = [];
  while (b[i] !== 0x3b) {
    if (b[i] === 0x21) { i += 2; while (b[i]) i += b[i] + 1; i++; continue; }
    assert.equal(b[i], 0x2c); i += 10; const min = b[i++], data = []; while (b[i]) { for (let j = 1; j <= b[i]; j++) data.push(b[i + j]); i += b[i] + 1; } i++;
    const clear = 1 << min, out = []; let size = min + 1, dict = [], next = clear + 2, prev = null, acc = 0, bits = 0, p = 0;
    for (;;) {
      while (bits < size) { acc |= (data[p++] || 0) << bits; bits += 8; }
      const c = acc & ((1 << size) - 1); acc >>>= size; bits -= size;
      if (c === clear) { size = min + 1; dict = []; for (let k = 0; k < clear; k++) dict[k] = [k]; next = clear + 2; prev = null; continue; }
      if (c === clear + 1) break;
      let e = dict[c]; if (!e) e = prev.concat(prev[0]);
      out.push(...e); if (prev) { dict[next++] = prev.concat(e[0]); if (next === 1 << size && size < 12) size++; } prev = e;
    }
    frames.push(out);
  }
  return { w, h, N, frames };
}
test('GIF: our encoder writes what a reader reads back, frame by frame', () => {
  const w = 37, h = 23, mk = s => { const d = new Uint8ClampedArray(w * h * 4), r = K.rng(s); for (let i = 0; i < d.length; i += 4) { const c = r.int(5) * 60; d[i] = c; d[i + 1] = 255 - c; d[i + 2] = (i / 4) % w < 10 ? 255 : 0; d[i + 3] = 255; } return d; };
  const fr = [{ rgba: mk('a'), delay: 400 }, { rgba: mk('b'), delay: 400 }], pal = M.palette(fr.map(f => f.rgba)), g = readGif(M.gif(fr, w, h, pal)), ix = M.indexer(pal);
  assert.equal(g.w, w); assert.equal(g.h, h); assert.equal(g.frames.length, 2);
  fr.forEach((f, k) => { assert.equal(g.frames[k].length, w * h); for (let i = 0; i < w * h; i++) assert.equal(g.frames[k][i], ix(f.rgba[i * 4], f.rgba[i * 4 + 1], f.rgba[i * 4 + 2])); });
  // a long run of noise fills the table up and clears it
  const big = new Uint8Array(60000).map((v, i) => (i * 7919 + (i >> 5)) % 251), back = readGif(Uint8Array.from([71, 73, 70, 56, 57, 97, 1, 0, 1, 0, 0xf7, 0, 0].concat(new Array(768).fill(0), [0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 8], (d => { const o = []; for (let i = 0; i < d.length; i += 255) { o.push(Math.min(255, d.length - i)); o.push(...d.slice(i, i + 255)); } return o; })(M.lzw(big, 8)), [0, 0x3b])));
  assert.deepEqual(back.frames[0], Array.from(big));
});
test('outlines: a hard edge gives a thin line, a flat picture none', () => {
  const w = 40, h = 30, d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const x = i % w, c = x < 20 ? 30 : 220; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = c; d[i * 4 + 3] = 255; }
  const o = M.outline(d, w, h, [0, 255, 0]); let on = 0, wide = new Set(); for (let i = 0; i < w * h; i++) if (o[i * 4 + 3]) { on++; wide.add(i % w); }
  assert(on > 20 && wide.size <= 2, on + ' ' + [...wide]);
  const flat = new Uint8ClampedArray(w * h * 4).fill(128); assert.equal(M.outline(flat, w, h, [0, 255, 0]).some((v, i) => i % 4 === 3 && v), false);
});
test('even light: a dark frame is brought to the mean and contrast of the others', () => {
  const d = new Uint8ClampedArray(400).map((v, i) => (i % 4 === 3 ? 255 : 40 + ((i * 13) % 50))), s = M.stats(d), to = { m: 120, sd: s.sd * 1.4 };
  M.even(d, s, to); const t = M.stats(d); near(t.m, 120, 1.5); near(t.sd, to.sd, 1.5);
  assert.deepEqual(M.targets([{ m: 100, sd: 20 }, { m: 140, sd: 40 }]), { m: 120, sd: 30 });
});
console.log(n + ' right');
