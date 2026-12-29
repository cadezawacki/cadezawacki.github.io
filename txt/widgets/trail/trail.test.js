/* Trail without a page — run with: node txt/widgets/trail/trail.test.js
 * Made-up walks, runs, rides and drives with GPS noise (white and slowly drifting), outliers, bad fixes and a
 * locked phone: the distance must be within 2 %, standing still must add almost nothing, climbs only beyond
 * the hysteresis. Then GPX out and in, the line to follow, units, and kept data that is broken. */
'use strict';
const assert = require('assert');
const T = require('./trail.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };

// ---- a made-up trip: legs of [meters, heading in degrees, m/s], 1 fix a second
const LAT0 = 40.7128, LON0 = -74.006, F = T.frame(LAT0, LON0);
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function trip(legs, o) {
  o = Object.assign({ seed: 'a', white: 2.5, drift: 3, tau: 60, acc: 5, out: 0, bad: 0, alt: null, spd: false, lock: null, t0: 1.7e12 }, o);
  const r = require('../../core/widget-kit.js').rng(o.seed), fixes = [];
  let x = 0, y = 0, t = 0, true_ = 0, ex = 0, ey = 0, h = 0;
  const kd = Math.exp(-1 / o.tau), ks = o.drift * Math.sqrt(1 - kd * kd);
  const emit = (v, speedNow) => {
    ex = ex * kd + ks * gauss(r); ey = ey * kd + ks * gauss(r);
    let nx = x + ex + o.white * gauss(r), ny = y + ey + o.white * gauss(r), acc = o.acc * (0.8 + r() * 0.4);
    if (o.out && r() < o.out) { nx += (r() - 0.5) * 600; ny += (r() - 0.5) * 600; }            // a wild one
    if (o.bad && r() < o.bad) { nx += (r() - 0.5) * 120; ny += (r() - 0.5) * 120; acc = 60 + r() * 60; }   // one that says it is bad
    const a = o.alt ? o.alt(true_) + gauss(r) * 3 : null;
    fixes.push({ t: o.t0 + t * 1000, lat: F.lat(ny), lon: F.lon(nx), alt: a, acc, spd: o.spd ? Math.max(0, speedNow + gauss(r) * 0.15) : null, k: 0 });
  };
  emit(0, 0);
  legs.forEach(([m, hd, v]) => {
    const steps = v ? Math.round(m / v) : m;                 // v 0: m seconds standing still
    for (let i = 0; i < steps; i++) {
      t++;
      if (v) { h = hd * Math.PI / 180; x += Math.sin(h) * v; y += Math.cos(h) * v; true_ += v; }
      if (o.lock && t > o.lock[0] && t < o.lock[0] + o.lock[1]) continue;           // the phone was locked
      emit(v, v);
    }
  });
  return { fixes, true: true_, secs: t };
}
const run = (fixes, mode) => { const P = T.Proc(mode || 'walk'); fixes.forEach(f => P.add(f)); return P; };
const near = (got, want, pct, what) => assert(Math.abs(got - want) <= want * pct / 100, what + ': ' + got.toFixed(1) + ' for ' + want.toFixed(1) + ' (' + ((got / want - 1) * 100).toFixed(2) + ' %)');
// a walk around blocks: straight streets, turns, a bend of small steps
const BLOCKS = [[400, 0, 1.4], [250, 90, 1.4], [300, 180, 1.4], [80, 135, 1.3], [80, 90, 1.3], [80, 45, 1.3], [500, 0, 1.5], [350, 270, 1.4]].concat(Array.from({ length: 12 }, (x, i) => [30, 270 + i * 15, 1.4]));

test('walks with noise: the distance within 2 %, whatever the noise', () => {
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
    const w = trip(BLOCKS, { seed }), P = run(w.fixes);
    near(P.total, w.true, 2, 'walk ' + seed);
    assert(P.moving > w.secs * 0.9 && P.moving <= w.secs * 1.02, 'moving time ' + P.moving + ' of ' + w.secs);
  }
  const poor = trip(BLOCKS, { seed: 'p', white: 5, drift: 6, acc: 12 }), P = run(poor.fixes); near(P.dist, poor.true, 3, 'a poor signal');
});
test('runs, rides and drives', () => {
  const R = BLOCKS.map(l => [l[0] * 2, l[1], l[2] * 2.3]);
  near(run(trip(R, { seed: 'r' }).fixes, 'run').dist, trip(R, { seed: 'r' }).true, 2, 'run');
  const B = BLOCKS.map(l => [l[0] * 4, l[1], 6.5]), b = trip(B, { seed: 'b', acc: 6 }); near(run(b.fixes, 'ride').dist, b.true, 2, 'ride');
  const D = [[3000, 0, 25], [1500, 90, 15], [4000, 30, 30], [800, 120, 12]], d = trip(D, { seed: 'd', acc: 8 }); near(run(d.fixes, 'drive').dist, d.true, 2, 'drive');
});
test('standing still for 10 minutes adds less than 10 m', () => {
  for (const seed of ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']) {
    const P = run(trip([[600, 0, 0]], { seed, white: 3, drift: 4 }).fixes);
    assert(P.dist < 10, 'still ' + seed + ': ' + P.dist.toFixed(1) + ' m'); assert(P.moving < 30, 'moving ' + P.moving);
  }
  const P = run(trip([[600, 0, 0]], { seed: 'sp', spd: true, white: 4, drift: 6 }).fixes); assert(P.dist < 10 && P.v === 0, 'with the phone’s speed: ' + P.dist);
  const poor = run(trip([[600, 0, 0]], { seed: 'sq', white: 6, drift: 8, acc: 15 }).fixes); assert(poor.dist < 10, 'a poor signal: ' + poor.dist.toFixed(1));
});
test('a walk with a stop in the middle: the stop counts as time, not distance', () => {
  const legs = [[500, 0, 1.4], [300, 0, 0], [500, 90, 1.4]], w = trip(legs, { seed: 'stop' }), P = run(w.fixes);
  near(P.dist, 1000, 2, 'with a stop'); assert(Math.abs(P.moving - 714) < 40, 'moving time ' + P.moving);
  assert(Math.abs(T.elapsed(P) / 1000 - w.secs) < 2, 'elapsed');
});
test('outliers and fixes that say they are bad are dropped', () => {
  const w = trip(BLOCKS, { seed: 'o', out: 0.02, bad: 0.05 }), P = run(w.fixes);
  near(P.dist, w.true, 2, 'with outliers'); assert(P.rejected > 20, 'rejected ' + P.rejected);
  assert(P.add({ t: 2e12, lat: 999, lon: 0, acc: 3 }) === 'bad' && P.add({ t: 1, lat: LAT0, lon: LON0, acc: 3 }) === 'time');
});
test('a wrong start is put right: three fixes that agree win over the one before', () => {
  const w = trip([[300, 0, 1.4]], { seed: 'w' }); w.fixes[0] = Object.assign({}, w.fixes[0], { lat: LAT0 + 0.02 });    // 2 km off at the start
  const P = run(w.fixes); assert(P.dist < 330, 'distance ' + P.dist); assert(P.pts.length > w.fixes.length - 6);
});
test('the phone locked for 3 minutes: a gap, counted as the straight line', () => {
  const legs = [[400, 0, 1.4], [600, 0, 1.4], [300, 90, 1.4]], w = trip(legs, { seed: 'g', lock: [400, 180] }), P = run(w.fixes);
  near(P.dist, w.true, 2.5, 'with a gap'); assert(P.pts.filter(p => p.k === 1).length === 1, 'one gap');
  assert(P.moving > w.secs * 0.9, 'the gap was walked: it is moving time');
});
test('a pause: no distance across it, a new piece of line', () => {
  const a = trip([[300, 0, 1.4]], { seed: 'p1' }), b = trip([[300, 90, 1.4]], { seed: 'p2', t0: 1.7e12 + 3600e3 });
  b.fixes.forEach(f => { f.lon += 0.01; }); b.fixes[0].k = 2;
  const P = run(a.fixes.concat(b.fixes)); near(P.dist, 600, 3, 'two pieces'); assert(P.pts.filter(p => p.k === 2).length === 1);
  assert(Math.abs(T.elapsed(P) / 1000 - a.secs - b.secs) < 3, 'the pause is not counted');
});
test('climb with hysteresis: noise adds nothing, a hill is counted', () => {
  const flat = run(trip([[1500, 0, 1.4]], { seed: 'h', alt: () => 100 }).fixes); assert(flat.climb < 6 && flat.descent < 6, 'flat: ' + flat.climb.toFixed(1) + ' / ' + flat.descent.toFixed(1));
  const hill = run(trip([[2000, 0, 1.4]], { seed: 'h2', alt: d => 100 + 60 * Math.sin(Math.PI * d / 2000) }).fixes);
  assert(Math.abs(hill.climb - 60) < 9 && Math.abs(hill.descent - 60) < 9, 'hill: ' + hill.climb.toFixed(1) + ' up, ' + hill.descent.toFixed(1) + ' down');
});
test('speed: the phone’s when it has one, else from the way; 0 when still', () => {
  const w = trip([[300, 0, 1.4]], { seed: 'v', spd: true }), P = run(w.fixes); assert(Math.abs(P.v - 1.4) < 0.25, 'phone speed ' + P.v);
  const Q = run(trip([[600, 0, 3]], { seed: 'v2' }).fixes, 'run'); assert(Math.abs(Q.v - 3) < 0.6, 'from the way ' + Q.v.toFixed(2)); assert(Q.maxV < 4.5, 'max ' + Q.maxV.toFixed(2));
  const S = run(trip([[300, 0, 1.4], [60, 0, 0]], { seed: 'v3' }).fixes); assert(S.v === 0, 'standing: ' + S.v);
});
test('random trips: never less than nothing, the counted way never much longer than the true one', () => {
  const r = require('../../core/widget-kit.js').rng('random');
  for (let i = 0; i < 25; i++) {
    const legs = Array.from({ length: 4 + r.int(8) }, () => (r() < 0.25 ? [30 + r.int(200), 0, 0] : [50 + r.int(800), r.int(360), 0.8 + r() * 2]));
    const w = trip(legs, { seed: 'x' + i, white: 1 + r() * 4, drift: r() * 6, out: r() * 0.03, bad: r() * 0.05 }), P = run(w.fixes);
    assert(P.dist >= 0 && P.moving >= 0 && P.climb >= 0); assert(P.dist <= w.true * 1.04 + 15 && P.dist >= w.true * 0.95 - 15, 'trip ' + i + ': ' + P.dist.toFixed(0) + ' for ' + w.true.toFixed(0));
    for (let k = 1; k < P.pts.length; k++) assert(P.pts[k].d >= P.pts[k - 1].d && P.pts[k].t > P.pts[k - 1].t);
  }
});

test('kept and computed again: the same numbers', () => {
  const w = trip(BLOCKS, { seed: 'k', alt: d => 50 + d / 100 }), start = w.fixes[0].t, rec = T.cleanRec({ id: 'x', start, mode: 'walk', fixes: w.fixes.map(f => T.pack(start, f)) });
  const P = run(rec.fixes.map(a => T.unpack(rec, a))), Q = T.replay(rec);         // the live one takes each fix as it is kept
  assert(Q.total === P.total && Q.climb === P.climb && Q.moving === P.moving, Q.total + ' ' + P.total);
  near(Q.total, run(w.fixes).total, 1, 'kept with less precision');
  const s = T.summary(rec); assert.equal(s.dist, Math.round(Q.total)); assert(s.thumb.split(' ').length <= 48 && s.thumb.split(' ').length > 5, s.thumb);
  assert(s.thumb.split(' ').every(p => p.split(',').every(v => +v >= 0 && +v <= 100)));
});
test('a line with fewer points keeps its shape', () => {
  const pts = Array.from({ length: 200 }, (x, i) => ({ x: i, y: i < 100 ? 0 : i - 100 }));
  const s = T.simplify(pts, 0.5); assert.equal(s.length, 3); assert.deepEqual(s[1], { x: 100, y: 0 });
});
test('off the route: how far, and how much is left', () => {
  const line = [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 1000 }];
  let r = T.offRoute(line, 500, 30); assert(Math.abs(r.off - 30) < 1e-6 && Math.abs(r.left - 1500) < 1e-6);
  r = T.offRoute(line, 1100, 900); assert(Math.abs(r.off - 100) < 1e-6 && Math.abs(r.left - 100) < 1e-6);
  assert.equal(T.offRoute([line[0]], 0, 0), null);
});

test('GPX out and in: the same points, pauses as pieces', () => {
  const a = trip([[200, 0, 1.4]], { seed: 'x1', alt: () => 12.3 }).fixes, b = trip([[200, 90, 1.4]], { seed: 'x2', t0: 1.7e12 + 999e3 }).fixes; b[0].k = 2;
  const start = a[0].t, rec = T.cleanRec({ id: 'g', start, mode: 'run', fixes: a.concat(b).map(f => T.pack(start, f)) });
  const x = T.toGPX(rec, 'Morning <run> & more'), g = T.fromGPX(x);
  assert(/<name>Morning &lt;run&gt; &amp; more<\/name>/.test(x)); assert.equal(g.name, 'Morning <run> & more'); assert.equal(g.segs.length, 2); assert(g.timed);
  assert.equal(g.segs[0].length + g.segs[1].length, rec.fixes.length);
  const r2 = T.fromImport(g, 0); assert.equal(r2.fixes.length, rec.fixes.length); assert.equal(r2.start, start);
  assert.equal(r2.imp, 2); assert.equal(r2.mode, 'run'); const P = T.replay(rec), Q = T.replay(r2); assert(Math.abs(Q.total - P.total) / P.total < 0.02, 'import: ' + Q.total.toFixed(0) + ' vs ' + P.total.toFixed(0));
});
test('GPX from elsewhere: routes, waypoints, no times, CDATA, junk', () => {
  const rte = `<?xml version="1.0"?><gpx creator="x"><rte><name><![CDATA[Ridge loop]]></name><rtept lat="47.1" lon="8.5"><ele>500</ele></rtept><rtept lon='8.51' lat='47.1'/><rtept lat="47.11" lon="8.51"></rtept></rte></gpx>`;
  const g = T.fromGPX(rte); assert.equal(g.name, 'Ridge loop'); assert.equal(g.segs[0].length, 3); assert(!g.timed); assert.equal(g.segs[0][0].alt, 500);
  const r = T.fromImport(g, 5e12); assert.equal(r.start, 5e12); assert.equal(r.imp, 1); assert(T.replay(r).dist > 1800 && T.replay(r).dist < 2000);
  assert.equal(T.fromGPX('hello'), null); assert.equal(T.fromGPX('<gpx></gpx>'), null); assert.equal(T.fromGPX('<gpx><trk><trkseg><trkpt lat="x" lon="1"/></trkseg></trk></gpx>'), null);
});
test('units from the region, and how numbers look', () => {
  assert.equal(T.unitsFor('en-US'), 'mi'); assert.equal(T.unitsFor('en-GB'), 'mi'); assert.equal(T.unitsFor('de-DE'), 'km'); assert.equal(T.unitsFor('fr'), 'km'); assert.equal(T.unitsFor(''), 'km');
  const mi = T.U('mi'), km = T.U('km');
  assert.equal(mi.dist(1609.344), '1.00'); assert.equal(km.dist(12345), '12.3'); assert.equal(mi.pace(1609.344 / 600), '10:00'); assert.equal(km.pace(0), '–');
  assert.equal(mi.speed(10).toFixed(1), '22.4'); assert.equal(km.height(100), '100'); assert.equal(mi.height(100), '328');
  assert.equal(mi.short(100), '328 ft'); assert.equal(km.short(1500), '1.50 km');
  const b = km.bar(2, 100); assert.equal(b.label, '200 m'); assert.equal(b.px, 100); assert.equal(mi.bar(10, 100).label, '0.5 mi'); assert.equal(mi.bar(1, 100).label, '200 ft');
});
test('broken kept data gives something sound', () => {
  assert.equal(T.cleanRec(null), null); assert.equal(T.cleanRec({ fixes: 'x' }), null);
  const r = T.cleanRec({ start: 'a', mode: 'fly', fixes: [[0, 1, 2, null, 5], [0, 1, 2, null, 5], 'x', [5, 'a', 2], [9, 3e8, 2, 1, 1], [10, 4, 5, 'z', 4, 'q', 9]], marks: [5, 'x', 2] });
  assert.equal(r.mode, 'walk'); assert.equal(r.fixes.length, 2); assert.deepEqual(r.fixes[1], [10, 4, 5, null, 4, null, 0]); assert.deepEqual(r.marks, [2, 5]);
  assert.deepEqual(T.cleanIndex({}), { list: [], gone: {} });
  const i = T.cleanIndex({ list: [{ id: 'a', start: 1, dist: -5 }, { id: 'a' }, null, { id: 5 }, { id: 'b', start: 9, mode: 'ride', thumb: 7 }] });
  assert.deepEqual(i.list.map(x => x.id), ['b', 'a']); assert.equal(i.list[1].dist, 0); assert.equal(i.list[0].thumb, '');
  const P = T.replay(r); assert(P.pts.length >= 1);
});

// ---- found in review
test('standing still with the height wandering (GPS heights: noise and drift) climbs nothing', () => {
  const r = require('../../core/widget-kit.js').rng('alt'), F2 = T.frame(47, 8), fx = []; let ea = 0;
  for (let t = 0; t < 3600; t++) { ea = ea * 0.98 + gauss(r) * 1.5; fx.push({ t: 1.7e12 + t * 1000, lat: F2.lat(gauss(r) * 3), lon: F2.lon(gauss(r) * 3), alt: 500 + ea + gauss(r) * 6, acc: 6, spd: null }); }
  const P = run(fx); assert(P.climb < 10 && P.descent < 10, 'an hour standing: ' + P.climb.toFixed(0) + ' m up');      // it was 790 m
});
test('a way across 180° of longitude is one line of its true length, live and imported', () => {
  const lat = -16.8, step = 1.4 / (111320 * Math.cos(lat * Math.PI / 180)), fx = [];
  for (let t = 0, lon = 179.99; t < 1200; t++, lon += step) fx.push({ t: 1.7e12 + t * 1000, lat, lon: lon > 180 ? lon - 360 : lon, alt: null, acc: 5, spd: null });
  const P = run(fx); near(P.total, 1.4 * 1199, 2, 'live'); assert.equal(P.pts.filter(p => p.k).length, 0, 'no break');
  assert(P.pts.every(p => p.lon >= -180 && p.lon <= 180));
  const raw = T.Proc('walk', { raw: true }); fx.forEach(f => raw.add(f)); near(raw.total, 1.4 * 1199, 2, 'imported without times');
  const start = fx[0].t, s = T.summary(T.cleanRec({ id: 'x', start, mode: 'walk', fixes: fx.map(f => T.pack(start, f)) })); assert(s.thumb.split(' ').length >= 2 && s.dist < 1700, s.dist);
});
test('GPX: tags with a namespace prefix; a time twice where segments meet keeps the times and the break', () => {
  const g = T.fromGPX('<?xml version="1.0"?><gpx:gpx xmlns:gpx="http://www.topografix.com/GPX/1/1"><gpx:trk><gpx:name>N</gpx:name><gpx:trkseg><gpx:trkpt lat="47" lon="8"><gpx:ele>5</gpx:ele><gpx:time>2026-01-01T00:00:00Z</gpx:time></gpx:trkpt><gpx:trkpt lat="47.0001" lon="8"><gpx:time>2026-01-01T00:00:10Z</gpx:time></gpx:trkpt></gpx:trkseg></gpx:trk></gpx:gpx>');
  assert(g && g.name === 'N' && g.segs[0].length === 2 && g.timed && g.segs[0][0].alt === 5);
  const pt = (i, s) => `<trkpt lat="${47 + i * 1e-5}" lon="8"><time>${new Date(1.7e12 + s * 1000).toISOString()}</time></trkpt>`;
  const two = T.fromGPX('<gpx><trk><trkseg>' + Array.from({ length: 30 }, (x, i) => pt(i, i)).join('') + '</trkseg><trkseg>' + Array.from({ length: 30 }, (x, i) => pt(29 + i, 29 + i)).join('') + '</trkseg></trk></gpx>');
  assert(two.timed, 'still timed'); const r = T.fromImport(two, Date.now()); assert.equal(r.imp, 2); assert.equal(r.fixes.filter(a => a[6] === T.PAUSE).length, 1, 'the break stays');
});
test('two tabs: the list of tracks merges the same either way (a rename used to bounce between them for ever), deleted stays deleted', () => {
  const row = (id, name, u) => ({ id, name, u, start: 5, mode: 'walk', dist: 1 });
  const A = T.cleanIndex({ list: [row('a', 'Renamed', 20), row('b', 'B', 1)] }), B = T.cleanIndex({ list: [row('a', 'Old', 10), row('b', 'B', 1), row('c', 'C', 3)], gone: {} });
  A.gone.c = 30;
  const ab = T.mergeIndex(A, B), ba = T.mergeIndex(B, A);
  assert.deepEqual(ab, ba); assert.equal(ab.list.find(x => x.id === 'a').name, 'Renamed'); assert(!ab.list.some(x => x.id === 'c'));
  assert.deepEqual(T.mergeIndex(ab, B), ab, 'settles');
});

console.log(n + ' right');
