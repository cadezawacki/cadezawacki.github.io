// node txt/widgets/kiln/kiln.test.js: the clay, the fire, the match, every order can be won, and kept data is made sound.
'use strict';
const R = require('./kiln.js');
let n = 0;
const test = (name, fn) => { try { fn(); n++; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n     ' + String(e && e.stack || e).split('\n').slice(0, 3).join('\n     ')); process.exitCode = 1; } };
const ok = (v, msg) => { if (!v) throw new Error(msg || 'not true'); };
const near = (a, b, d, msg) => ok(Math.abs(a - b) <= d, (msg || '') + ' ' + a + ' vs ' + b);
const H = p => R.tops(p)[R.N];
// a finger held for some frames: { x, y } in mm, moving dy mm a frame
const hold = (p, f, frames) => { let r = 0; for (let i = 0; i < frames; i++) r = R.work(p, Object.assign({ dy: 0 }, f), 1 / 60); return r; };
function opened(V) {
  const p = R.lump(V || 140000, 'red', R.lumpR(V || 140000)); let y = H(p) + 3;
  const side = R.sideOf(p, 1, y); ok(side === 'open', 'a touch on the middle of the top opens: ' + side);
  for (let i = 0; i < 40; i++) { const ny = y + (9 - y) * 0.1; R.work(p, { x: 1, y: ny, dy: ny - y, side, fresh: true }, 1 / 60); y = ny; }
  hold(p, { x: 1, y: 9, side, fresh: true }, 30); R.resample(p);
  return p;
}
function pullUp(p) { let y = 3; for (let k = 0; k < 60; k++) { const h = H(p), ny = y + (h + 5) / 60, i = Math.min(R.N - 1, Math.floor(ny / h * R.N)); R.work(p, { x: p.ro[i] + 1, y: ny, dy: ny - y, side: 'out' }, 1 / 60); y = ny; } R.resample(p); }

// ---- the clay
test('pressing into the middle opens the lump, and the walls rise', () => { const p = R.lump(140000, 'red', 34), h0 = H(p), q = opened(); ok(R.floorAt(q) < R.N, 'open'); ok(H(q) > h0 * 1.15, 'taller: ' + H(q)); ok(q.ri[30] > 10, 'a real hollow: ' + q.ri[30]); });
test('no clay is lost or made, whatever the finger does', () => {
  const p = opened(), V = R.volume(p), r = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let k = 0; k < 600; k++) { const h = H(p); R.work(p, { x: r() * 60, y: r() * h * 1.1, dy: (r() - 0.45) * 4, side: ['out', 'in', 'top', 'open'][k % 4], fresh: false }, 1 / 60); }
  R.resample(p); near(R.volume(p), V, V * 1e-6, 'volume');
  ok(p.ro.every((x, i) => isFinite(x) && x > 0 && p.ri[i] >= 0 && p.ri[i] < x), 'a sound pot');
});
test('pulling up along the wall makes it thinner and taller', () => { const p = opened(), h = H(p), t = p.ro[20] - p.ri[20]; pullUp(p); ok(H(p) > h * 1.1, 'taller ' + h + ' → ' + H(p)); ok(p.ro[20] - p.ri[20] < t * 0.9, 'thinner'); });
test('pressing down on the rim makes it shorter', () => { const p = opened(); pullUp(p); const h = H(p); let y = h + 2; for (let i = 0; i < 40; i++) { R.work(p, { x: p.ro[39], y: y - 1, dy: -1, side: 'top' }, 1 / 60); y -= 1; } ok(H(p) < h * 0.97, h + ' → ' + H(p)); });
test('pushing in from outside narrows it there and it grows taller', () => { const p = opened(); pullUp(p); const h = H(p), r = p.ro[34]; hold(p, { x: r - 10, y: h * 0.85, side: 'out' }, 60); ok(p.ro[34] < r - 5, 'narrower ' + r + ' → ' + p.ro[34]); ok(H(p) > h, 'taller'); });
test('pushing out from inside widens it there and it grows shorter', () => { const p = opened(); pullUp(p); const h = H(p), r = p.ro[30]; ok(R.sideOf(p, p.ri[30] - 2, h * 0.75) === 'in', 'inside'); hold(p, { x: p.ro[30] + 8, y: h * 0.75, side: 'in' }, 60); ok(p.ro[30] > r + 4, 'wider ' + r + ' → ' + p.ro[30]); ok(H(p) < h, 'shorter'); });
test('a narrow neck keeps the hand out of the belly', () => { const p = R.build(y => (y < 60 ? 36 : 16), 130, 6, 8, 'buff'), r = p.ro[10]; ok(!R.reach(p, 40), 'no reach'); ok(R.work(p, { x: 45, y: 40, side: 'in' }, 1 / 60) === -1, 'blocked'); near(p.ro[10], r, 1e-9); ok(R.reach(R.build(y => 36, 130, 6, 8, 'buff'), 40), 'a wide one lets it in'); });
test('thin walls pushed far out fall on the wheel; a sound pot does not', () => { ok(R.strain(R.build(y => 30 + 70 * y / 50, 50, 3, 8, 'buff')).s >= 1, 'falls'); ok(R.strain(R.build(y => 40, 90, 7, 8, 'buff')).s < 0.5, 'stands'); });
test('a wobbling wheel calms under a steady finger', () => { const p = opened(); p.wob = 7; for (let i = 0; i < 180; i++) R.work(p, { x: p.ro[20] + 1, y: H(p) / 2, side: 'out', ph: i * 0.2 }, 1 / 60); ok(p.wob < 2, 'wob ' + p.wob); });

// ---- the fire
test('the fire shrinks a pot by its clay', () => { for (const c of ['red', 'buff', 'white']) { const p = R.build(y => 40, 100, 8, 8, c), f = R.fire(p); near(f.H, 100 * (1 - R.CLAYS[c].s), 3, c); near(f.ro[20], 40 * (1 - R.CLAYS[c].s), 0.5, c); } });
test('wide thin bowls droop more than thick ones, and black clay most', () => {
  const b = (t, c) => R.fire(R.build(y => 30 + 45 * Math.pow(y / 55, 1.3), 55, t, 8, c)).H;
  ok(b(4, 'buff') < b(8, 'buff') - 5, 'thin droops ' + b(4, 'buff') + ' ' + b(8, 'buff')); ok(b(8, 'black') < b(8, 'buff') - 3, 'black droops');
});
test('a tall thin pot leans; a thick one stands straighter', () => { const s = t => R.fire(R.build(y => 30, 200, t, 8, 'buff')).sw[R.N]; ok(s(4) > 3, 'leans ' + s(4)); ok(s(9) < s(4), 'thicker leans less'); });
test('the match is 100 for the drawing itself and falls with a wrong size', () => {
  const o = { h: 80, p: [[0, 35], [1, 36]] }, T = R.profile(o), sh = R.shapeOf(R.build(y => T.r(Math.min(y, 79.99)), 80, 7, 8, 'red'));
  near(R.match(sh, T), 100, 0.5); const sm = R.shapeOf(R.build(y => T.r(y / 0.9) * 0.9, 72, 7, 8, 'red')); ok(R.match(sm, T) < 85 && R.match(sm, T) > 75, 'smaller ' + R.match(sm, T));
});

// ---- every order
test('there are 36 orders, each with an idea of its own', () => { ok(R.LEVELS.length === 36); ok(new Set(R.LEVELS.map(o => o.id)).size === 36, 'ids'); });
const results = R.LEVELS.map(o => { R.prep(o); const p = R.ideal(o), f = R.fire(p), j = R.judge(o, f, o.g || 'none'); return { o, p, f, j }; });
test('every order can be won with three stars on Normal: its good pot, through the real fire', () => { const bad = results.filter(r => R.starsOf(r.j.pct, 1) < 3).map(r => r.o.id + ' ' + r.j.pct); ok(!bad.length, bad.join(', ')); });
test('and on Hard all but the slumping black vase', () => { const bad = results.filter(r => R.starsOf(r.j.pct, 2) < 3).map(r => r.o.id); ok(bad.length <= 1, bad.join(', ')); });
test('the good pots stand on the wheel', () => { const bad = results.filter(r => R.strain(r.p).s >= 0.75).map(r => r.o.id); ok(!bad.length, bad.join(', ')); });
test('the lump an order gives is just enough for its good pot', () => results.forEach(r => near(R.volume(R.lump(r.o.V, r.o.c, R.lumpR(r.o.V))), R.volume(r.p), 1, r.o.id)));
test('a careless potter who throws the drawing as it is gets no third star from order 6 on, and no second for the clays that shrink', () => {
  results.slice(5).forEach(({ o }) => {
    const naive = R.build(y => o.T.r(Math.min(y, o.h - 0.01)), o.h, o.t, 8, o.c), j = R.judge(o, R.fire(naive), o.g || 'none');
    ok(R.starsOf(j.pct, 1) < 3, o.id + ' ' + j.pct); if (R.CLAYS[o.c].s >= 0.1) ok(R.starsOf(j.pct, 1) < 2, o.id + ' ' + j.pct);
  });
});
test('the first order is won by opening the lump, nothing more', () => { const o = R.LEVELS[0]; const p = opened(o.V); const j = R.judge(o, R.fire(p), 'none'); ok(R.starsOf(j.pct, 1) >= 1, 'pct ' + j.pct); });
test('a lid that is too small, or water that does not fit, costs', () => {
  const lid = results.find(r => r.o.x === 'lid'), wat = results.find(r => r.o.x === 'water');
  const small = R.fire(R.build(y => lid.o.T.r(Math.min(y, lid.o.h - 0.01)) / (1 - R.CLAYS[lid.o.c].s) * 0.9, lid.o.h, 7, 8, lid.o.c));
  ok(R.judge(lid.o, small, lid.o.g).pct < lid.j.pct - 10, 'lid'); ok(Math.abs(wat.j.cap - wat.o.cap) < 1, 'water held');
});
test('a wished glaze counts; an unopened lump is no pot', () => { const r = results.find(x => x.o.g); ok(R.judge(r.o, r.f, 'none').pct === r.j.pct - 8, 'glaze'); const o = R.LEVELS[0]; ok(R.judge(o, R.fire(R.lump(o.V, 'red', 33)), 'none').pct <= 20, 'lump'); });
test('the daily is the same all day and can be won', () => { const a = R.daily('2026-12-29'), b = R.daily('2026-12-29'); ok(JSON.stringify(a) === JSON.stringify(b)); for (const d of ['2026-12-29', '2027-01-01', '2027-03-15', '2027-07-04']) { const o = R.prep(R.daily(d)), j = R.judge(o, R.fire(R.ideal(o)), o.g || 'none'); ok(R.starsOf(j.pct, 1) >= 2, d + ' ' + j.pct); } });

// ---- kept data
test('a fired pot packs and unpacks', () => { const s = results[7].f, u = R.unpack(R.pack(s)); near(u.H, s.H, 0.1); near(u.ro[20], s.ro[20], 0.06); ok(u.open); });
test('anything kept becomes a sound state', () => {
  for (const raw of [undefined, null, 5, 'x', [], {}, { done: 'x', d: [1], shelf: {} }, { done: { cup: 'a', zz: 3 }, best: { cup: 900 }, shelf: [1, { s: 'bad' }, { s: R.pack(results[0].f), m: 400, g: 'gold' }] }]) {
    const c = R.clean(raw); ok(c.v === 2 && typeof c.done === 'object' && Array.isArray(c.shelf), JSON.stringify(raw));
    ok(Object.values(c.best).every(v => v >= 0 && v <= 100), 'best in range'); ok(c.shelf.every(q => R.unpack(q.s) && R.GLAZES[q.g]), 'shelf sound');
  }
});
test('the old version\'s data: the dailies stay, orders that are gone fall away, nothing breaks', () => {
  const old = { at: 33, done: { thaw1: 3, mud2: 2, cup: 2 }, seen: { thaw1: 1 }, marks: { m1: 1 }, pick: {}, d: { '2026-12-28': 2 }, nb: { clay: { buff: { n: 3, s: 0.3 } }, glz: {}, spot: {} }, gal: [{ id: 'p1', p: 'zz', c: 'buff' }], free: 1 };
  const c = R.clean(old); ok(c.d['2026-12-28'] === 2, 'daily'); ok(!c.done.thaw1 && c.done.cup === 2, 'orders'); ok(!c.gal && !c.nb, 'the rest goes'); ok(R.openUpTo(c) === 1, 'open up to the second');
});
test('two devices merge the same either way, the better wins', () => {
  const a = R.clean({ done: { cup: 1, bowl: 3 }, best: { cup: 70 }, d: { '2026-12-01': 1 }, mk: 300, shelf: [{ id: 'a', s: R.pack(results[0].f), t: 1 }] });
  const b = R.clean({ done: { cup: 3 }, best: { cup: 95 }, d: { '2026-12-01': 2 }, mk: 100, shelf: [{ id: 'b', s: R.pack(results[1].f), t: 2 }] });
  const x = R.merge(a, b), y = R.merge(b, a); ok(JSON.stringify(x) === JSON.stringify(y), 'symmetric'); ok(x.done.cup === 3 && x.done.bowl === 3 && x.best.cup === 95 && x.mk === 300 && x.shelf.length === 2 && x.d['2026-12-01'] === 2);
});
console.log(n + ' right');
