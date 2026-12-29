/* Lift Log without a page — run with: node txt/widgets/liftlog/liftlog.test.js
 * Sets packed and back, records (heaviest, Epley 1RM, most reps), last time, summary and volume, the week, plates,
 * warm-ups, search, CSV and text, units that lose nothing, kept data that stays sound, merges both ways, years in 190 KB. */
'use strict';
const assert = require('assert');
const L = require('./liftlog.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const LIB = {}; L.LIB.forEach(e => { LIB[e.id] = e; });
const day = (y, m, d, h) => new Date(y, m - 1, d, h || 18).getTime();

test('about 120 exercises, each sound and once', () => {
  assert(L.LIB.length >= 115 && L.LIB.length <= 135, L.LIB.length);
  const ids = new Set(), names = new Set();
  L.LIB.forEach(e => { assert(/^[a-z]+$/.test(e.id) && !ids.has(e.id), e.id); ids.add(e.id); assert(!names.has(e.n), e.n); names.add(e.n); assert(L.MUSCLES.includes(e.g), e.g); assert(L.EQUIP[e.q], e.q); });
  for (const q of 'bdmcwt') assert(L.LIB.filter(e => e.q === q).length >= 6, q);
});
test('sets packed and back: repeats, warm-ups, decimals', () => {
  const s = [{ w: 135, r: 5, wu: 1 }, { w: 185, r: 8 }, { w: 185, r: 8 }, { w: 185, r: 7 }, { w: 82.5, r: 10 }];
  assert.equal(L.packSets(s), 'w135x5,185x8*2,185x7,82.5x10');
  assert.deepEqual(L.parseSets(L.packSets(s)), s);
  assert.deepEqual(L.parseSets('junk,185x,x8,185x8*3'), [{ w: 185, r: 8 }, { w: 185, r: 8 }, { w: 185, r: 8 }]);
  const x = L.packX([['bp', s], ['sq', []], ['plank', [{ w: 0, r: 60 }]]]); assert.equal(x, 'bp:w135x5,185x8*2,185x7,82.5x10|plank:0x60');
  assert.deepEqual(L.parseX(x).map(e => e[0]), ['bp', 'plank']);
});
test('Epley 1RM and records', () => {
  assert.equal(L.e1rm(100, 1), 100); assert(Math.abs(L.e1rm(100, 10) - 133.33) < 0.01); assert.equal(L.e1rm(100, 0), 0);
  const R = L.records([{ w: 80, r: 8 }, { w: 90, r: 5 }, { w: 80, r: 10 }, { w: 60, r: 15 }]);
  assert.equal(R.heavy, 90); assert(Math.abs(R.e1rm - 106.67) < 0.01); assert.deepEqual(R.reps, [[60, 15], [80, 10], [90, 5]]);
  assert.deepEqual(L.beats(R, 92.5, 1, 'b'), ['heavy']);
  assert.deepEqual(L.beats(R, 80, 11, 'b'), ['e1rm', 'reps']);
  assert.deepEqual(L.beats(R, 70, 11, 'b'), ['reps'], '11 at 70: never that many at 70 or more');
  assert.deepEqual(L.beats(R, 60, 12, 'b'), [], '12 at 60: 15 were done');
  assert.deepEqual(L.beats(R, 85, 6, 'b'), ['reps'], '6 at 85: 5 at 90 was the most at 85 or more');
  assert.deepEqual(L.beats(R, 85, 9, 'b'), ['e1rm', 'reps']);
  assert.deepEqual(L.beats(L.records([]), 100, 5, 'b'), [], 'nothing the first time');
  assert.deepEqual(L.beats(L.records([{ w: 0, r: 12 }]), 0, 13, 'w'), ['reps'], 'body weight: more reps');
});
// a made-up history: bench and squat, lb, three workouts
const H = [
  { id: 'a', u: 1, o: day(2026, 12, 14), e: day(2026, 12, 14) + 3600e3, n: 'Push', x: 'bp:w95x5,185x8*2,185x7|ohp:115x6*3' },
  { id: 'b', u: 1, o: day(2026, 12, 17), e: day(2026, 12, 17) + 3000e3, n: 'Legs', x: 'sq:225x5*5|plank:0x60*2' },
  { id: 'c', u: 1, o: day(2026, 12, 21), e: day(2026, 12, 21) + 3300e3, n: 'Push', x: 'bp:190x6,185x9,185x8|ohp:115x7*2' }
];
test('last time: the sets of the newest workout with it', () => {
  const l = L.lastOf(H, 'bp'); assert.equal(l.o, H[2].o); assert.equal(L.packSets(l.sets), '190x6,185x9,185x8');
  assert.equal(L.lastOf(H, 'bp', 'c').o, H[0].o, 'not the one being corrected'); assert.equal(L.lastOf(H, 'dl'), null);
  assert.deepEqual(L.topSet(l.sets), { w: 190, r: 6 });
});
test('summary: time, sets, volume, the records it set', () => {
  const s = L.summary(H[2], H, 'lb', LIB);
  assert.equal(s.ms, 3300e3); assert.equal(s.sets, 5); assert.equal(s.vol, 190 * 6 + 185 * 9 + 185 * 8 + 115 * 7 * 2);
  const kinds = s.recs.map(r => r.id + ':' + r.b.join('+')); assert.deepEqual(kinds, ['bp:heavy', 'bp:e1rm+reps', 'ohp:e1rm+reps']);
  assert.equal(L.summary(H[0], H, 'lb', LIB).recs.length, 0, 'the first time sets no records');
  assert.equal(L.summary(H[1], H, 'kg', LIB).vol, Math.round(225 * 5 * 5 * L.KG), 'volume in kg; the plank adds none');
});
test('the week: workouts and sets per muscle, Monday to Sunday', () => {
  const w = L.weekOf(H, day(2026, 12, 20, 9), LIB);           // Sunday the 20th: the week of the 14th
  assert.equal(w.n, 2); assert.deepEqual(w.per, [['chest', 3], ['shoulders', 3], ['quads', 5], ['core', 2]]);
  assert.equal(w.per.find(p => p[0] === 'chest')[1], 3); assert.equal(w.sets, 3 + 3 + 5 + 2);
  assert.equal(L.weekOf(H, day(2026, 12, 21, 9), LIB).n, 1, 'Monday the 21st starts a new week');
});
test('series for a chart: e1RM per workout, volume', () => {
  const p = L.series(H, 'bp', 'lb', 'b'); assert.equal(p.length, 2);
  assert(Math.abs(p[1].e - 185 * (1 + 9 / 30)) < 1e-6); assert.equal(Math.round(p[0].v), 185 * 8 * 2 + 185 * 7);
  assert.equal(L.series(H, 'plank', 'lb', 't')[0].e, 60);
});
test('units: kept as entered, shown either way, nothing lost', () => {
  assert.equal(L.fmtW(L.conv(185, 0, true)), '83.9'); assert.equal(L.fmtW(L.conv(L.conv(185, 0, true), 1, false)), '185');
  assert.equal(L.fmtW(102.5), '102.5'); assert.equal(L.fmtW(100.04), '100');
  assert.equal(L.unitFor('en-US'), 'lb'); assert.equal(L.unitFor('en-GB'), 'kg'); assert.equal(L.unitFor('de-DE'), 'kg');
  assert.equal(L.setText({ w: 185, r: 8 }, 'b', 'lb', 0), '185 × 8'); assert.equal(L.setText({ w: 100, r: 5 }, 'b', 'lb', 1), '220.5 × 5');
  assert.equal(L.setText({ w: 0, r: 12 }, 'w', 'lb', 0), 'BW × 12'); assert.equal(L.setText({ w: 25, r: 8 }, 'w', 'lb', 0), 'BW+25 × 8');
  assert.equal(L.setText({ w: 0, r: 75 }, 't', 'kg', 1), '1:15');
  const kgRec = L.records(L.setsOf([{ id: 'k', o: 1, k: 1, x: 'bp:100x5' }, { id: 'l', o: 2, x: 'bp:225x3' }], 'bp')); assert(Math.abs(kgRec.heavy - 225 * L.KG) < 1e-9, 'mixed units compared in kg');
});
test('plates per side', () => {
  assert.deepEqual(L.plates(225, 'lb').per, [45, 45]); assert.deepEqual(L.plates(185, 'lb').per, [45, 25]); assert.deepEqual(L.plates(140, 'lb').per, [45, 2.5]);
  const p = L.plates(137.5, 'lb'); assert.deepEqual([p.per, p.left], [[45], 2.5], 'what could not be made is said');
  assert.deepEqual(L.plates(100, 'kg').per, [25, 15]); assert.deepEqual(L.plates(102.5, 'kg').per, [25, 15, 1.25]);
  assert.deepEqual(L.plates(45, 'lb').per, []); assert.equal(L.plates(46, 'lb').left, 1); assert.deepEqual(L.plates(60, 'kg', 15).per, [20, 2.5]);
});
test('warm-ups: rising, below the work, from the bar', () => {
  assert.deepEqual(L.warmups(185, 'lb', 'b').map(s => s.w + 'x' + s.r), ['45x10', '95x5', '130x3']);
  assert.deepEqual(L.warmups(315, 'lb', 'b').map(s => s.w), [45, 160, 220, 270]);
  assert.deepEqual(L.warmups(60, 'kg', 'd').map(s => s.w), [30, 42.5]); assert.deepEqual(L.warmups(0, 'lb', 'b'), []);
  assert(L.warmups(185, 'lb', 'b').every(s => s.wu));
});
test('search: words anywhere, recent first', () => {
  const r = L.search(L.LIB, 'bench', ['dbbp']); assert.equal(r[0].id, 'dbbp'); assert(r.some(e => e.id === 'bp'));
  assert.deepEqual(L.search(L.LIB, 'curl cable', []).map(e => e.id), ['ccur']);
  assert(L.search(L.LIB, 'dumbbell chest', []).length >= 3); assert.equal(L.search(L.LIB, '', ['sq'])[0].id, 'sq'); assert.equal(L.search(L.LIB, 'bench', [])[0].id, 'bp'); assert.equal(L.search(L.LIB, 'squat', [])[0].id, 'sq');
  assert.deepEqual(L.recentIds(H), ['bp', 'ohp', 'sq', 'plank']);
});
test('CSV: one line per set, quoted where needed', () => {
  const c = L.csv([Object.assign({}, H[0], { n: 'Push, heavy' })], LIB).trim().split('\n');
  assert.equal(c[0], 'Date,Time,Workout,Exercise,Set,Warm-up,Weight,Unit,Reps,Seconds');
  assert.equal(c.length, 1 + 4 + 3); assert(/^2026-12-14,18:00,"Push, heavy",Bench press,W,yes,95,lb,5,$/.test(c[1]), c[1]);
  assert(c[2].endsWith('Bench press,1,,185,lb,8,'));
  const t = L.csv([H[1]], LIB).trim().split('\n'); assert(t[t.length - 1].endsWith('Plank,2,,0,lb,,60'), t[t.length - 1]);
});
test('text for the note', () => {
  const t = L.text(H[0], LIB, 'lb');
  assert.equal(t, '## Push — Mon, Dec 14, 2026\n- Bench press: 185 × 8 (2 sets), 185 × 7 lb\n- Overhead press: 115 × 6 (3 sets) lb\n');
  assert(/Plank: 1:00 \(2 sets\)\n$/.test(L.text(H[1], LIB, 'kg')));
});
test('the workout at hand: kept, made a row, opened again, planned from last time', () => {
  const live = { id: 'z', o: day(2026, 12, 28), n: 'Push', k: 0, m: 'felt good', ex: [{ e: 'bp', m: 'elbows in', s: [{ w: 95, r: 5, wu: 1, d: 5 }, { w: 190, r: 7, d: 6, rec: ['heavy', 'bogus'] }, { w: 190, r: 6 }] }, { e: 'lat', s: [] }], rt: { end: 99, len: 120, e: 'bp' } };
  const c = L.cleanLive(live); assert.deepEqual(c.ex[0].s[1].rec, ['heavy']); assert.equal(c.rt.len, 120); assert.equal(L.cleanLive({ ex: 3 }), null);
  const row = L.toRow(c, 1000); assert.equal(row.x, 'bp:w95x5,190x7'); assert.equal(row.m, 'felt good\nelbows in'); assert.equal(row.n, 'Push');
  assert.equal(L.toRow({ ex: [{ e: 'bp', s: [{ w: 1, r: 1 }] }] }, 1), null, 'nothing done: nothing kept');
  const back = L.fromRow(row); assert.equal(back.edit, 1); assert.equal(L.packX(back.ex.map(x => [x.e, x.s])), row.x); assert(back.ex[0].s.every(s => s.d));
  const p = L.plan([['bp', [{ w: 1, r: 1 }]], ['dl', [{ w: 225, r: 5 }, { w: 225, r: 5 }]]], H, 1, 5);
  assert.deepEqual(p.ex[0].s.map(s => s.w + 'x' + s.r), ['86.18x6', '83.91x9', '83.91x8'], 'last time, in kg now'); assert.deepEqual(p.ex[1].s.map(s => s.w), [225, 225], 'never done: the routine');
  assert.equal(p.k, 1);
});
test('kept data: anything gives something sound', () => {
  const d = L.clean({ w: [{ id: 'a', o: 5, x: 'bp:185x8,zz|junk' }, { id: 'b', o: 0, x: 'bp:1x1' }, { id: 'c', o: 6, x: '' }, null, { o: 9 }], r: [{ id: 'r', n: '', x: 'sq:225x5*5' }], c: [{ id: 'q', n: 'Sled push', g: 'legs', q: 'z' }, { id: 'p', n: '' }], rest: { bp: 120, sq: -5, x: 'a' }, gone: { y: 3, z: 'q' } });
  assert.deepEqual(d.w.map(w => w.id + ' ' + w.x), ['a bp:185x8']); assert.equal(d.r[0].n, 'Routine'); assert.deepEqual(d.c, [{ id: 'q', u: 0, o: 0, n: 'Sled push', g: 'other', q: 'b' }]);
  assert.deepEqual(d.rest, { bp: 120 }); assert.deepEqual(d.gone, { y: 3 });
  assert.deepEqual(L.clean(null), { w: [], r: [], c: [], rest: {}, ru: {}, gone: {} }); assert.deepEqual(L.clean(L.clean(d)), d);
});
test('two devices: merged the same both ways, a delete stays', () => {
  const a = L.clean({ w: [H[0], Object.assign({}, H[1], { u: 5, n: 'Legs day' })], rest: { bp: 90 }, gone: {} });
  const b = L.clean({ w: [H[1], H[2]], rest: { bp: 120, sq: 180 }, gone: { a: 9 } });
  const m1 = L.merge(a, b), m2 = L.merge(b, a);
  assert.deepEqual(m1, m2); assert.deepEqual(m1.w.map(w => w.id), ['b', 'c']); assert.equal(m1.w[0].n, 'Legs day'); assert.deepEqual(m1.rest, { bp: 120, sq: 180 });
});
test('a rest time made shorter on one device stays shorter after a merge', () => {
  const a = L.clean({ rest: { bp: 60, sq: 180 }, ru: { bp: 20 } }), b = L.clean({ rest: { bp: 120, sq: 120 }, ru: { bp: 10 } });
  const m1 = L.merge(a, b), m2 = L.merge(b, a);
  assert.deepEqual(m1, m2); assert.deepEqual(m1.rest, { bp: 60, sq: 180 }, 'bp: the newer (shorter); sq without times: the longer'); assert.equal(m1.ru.bp, 20);
  assert.deepEqual(L.merge(L.clean({ rest: { bp: 0 }, ru: { bp: 30 } }), L.clean({ rest: { bp: 90 }, ru: { bp: 5 } })).rest, { bp: 0 }, 'None stays None');
});
test('lb ↔ kg and back: the same weight again (no 184.99, plates right)', () => {
  let w = 185; w = L.convW(w, 0, true); assert.equal(w, 83.91); w = L.convW(w, 1, false); assert.equal(w, 185); assert.deepEqual(L.plates(w, 'lb').per, [45, 25]);
  [45, 135, 2.5, 102.5, 100, 225, 315, 47.5].forEach(v => { assert.equal(L.convW(L.convW(v, 0, true), 1, false), v, v + ' lb'); assert.equal(L.convW(L.convW(v, 1, false), 0, true), v, v + ' kg'); });
  let x = 185; for (let i = 0; i < 20; i++) x = L.convW(x, i % 2, !(i % 2)); assert.equal(x, 185, 'twenty switches');
});
test('this week across a clock change (New York, a 169 h and a 167 h week)', () => {
  const was = process.env.TZ; process.env.TZ = 'America/New_York';
  try {
    const sunLate = [{ id: 'a', o: new Date(2026, 10, 1, 23, 30).getTime(), x: 'bp:100x5' }];       // Sunday Nov 1, the day the clocks go back
    if (new Date(2026, 10, 2).getTime() - new Date(2026, 9, 26).getTime() === 169 * 3600e3) {     // (time zones known to this node)
      assert.equal(L.weekOf(sunLate, new Date(2026, 9, 29, 12).getTime(), LIB).n, 1, 'Sunday 23:30 in its week');
      const monEarly = [{ id: 'b', o: new Date(2026, 2, 9, 0, 30).getTime(), x: 'bp:100x5' }];     // Monday after the clocks went forward
      assert.equal(L.weekOf(monEarly, new Date(2026, 2, 5, 12).getTime(), LIB).n, 0, 'Monday 0:30 not in the week before');
      assert.equal(L.weekOf(monEarly, new Date(2026, 2, 9, 12).getTime(), LIB).n, 1);
    }
  } finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was; }
});
test('years of workouts fit in 190 KB', () => {
  const r = K.rng('years'), w = [], ex = L.LIB.filter(e => e.q !== 't').map(e => e.id);
  let t = day(2024, 1, 1);
  for (let i = 0; i < 4 * 52 * 3; i++) {
    t += (1 + r.int(3)) * 864e5;
    const list = []; for (let j = 0; j < 6; j++) { const id = r.pick(ex), base = 50 + r.int(40) * 5, sets = []; for (let s = 0; s < 4; s++) sets.push({ w: base, r: 5 + r.int(6) }); if (r() < 0.3) sets.unshift({ w: base / 2, r: 5, wu: 1 }); list.push([id, sets]); }
    w.push({ id: K.uid(), u: t, o: t, e: t + 3600e3, n: r.pick(['Push', 'Pull', 'Legs', '']), x: L.packX(list) });
  }
  const kb = JSON.stringify(L.clean({ w })).length / 1024;
  console.log('     3 years, 4 a week, 6 exercises of 4 to 5 sets: ' + kb.toFixed(0) + ' KB');
  assert(kb < 190, kb);
});
console.log(n + ' right');
