// node txt/widgets/kiln/kiln.test.js: the rules of the clay and the fire, and every order of the story
// can be met: an ideal pot for it, through the real shrink and sag of the kiln, is accepted.
'use strict';
const R = require('./kiln.js'), S = require('./kiln-story.js');
let n = 0;
const test = (name, fn) => { try { fn(); n++; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n     ' + (e && e.stack || e).split('\n').slice(0, 3).join('\n     ')); process.exitCode = 1; } };
const ok = (v, msg) => { if (!v) throw new Error(msg || 'not true'); };
const near = (a, b, d, msg) => ok(Math.abs(a - b) <= d, (msg || '') + ' ' + a + ' vs ' + b);
const copy = p => JSON.parse(JSON.stringify(p));

// ---- what the page does too: what is open by an order, and a search for a firing that works
const BASE = { tools: ['open', 'pull', 'shape', 'wire'], clays: ['buff'], glazes: ['bare', 'clear'], kilns: ['electric'] };
function availAt(idx) { const a = {}; Object.keys(BASE).forEach(k => { a[k] = new Set(BASE[k]); }); S.orders.slice(0, idx + 1).forEach(o => { const u = o.adds || {}; Object.keys(u).forEach(k => (u[k] || []).forEach(x => a[k] && a[k].add(x))); }); return a; }
function setups(o, av) {
  const q = o.need || {}, clay = R.CLAYS[o.clay || 'buff'], out = [];
  const gl = q.bare ? ['bare'] : q.glaze ? q.glaze.filter(g => av.glazes.has(g)) : ['clear', 'bare'];
  for (const kn of [...av.kilns].filter(k => !o.kiln || k === o.kiln)) {
    const K = R.KILNS[kn];
    for (const atm of K.atm) for (const cone of K.cones) for (const g of gl) {
      const G = R.GLAZES[g], fits = e => e >= clay.lo - 0.05 && e <= clay.hi && (g === 'bare' || (e >= G.lo - 0.1 && e <= G.hi + 0.1));
      const spots = K.spots.map((s, i) => [i, s]).filter(x => fits(cone + x[1][1])).sort((a, b) => (q.ash ? b[1][2] - a[1][2] : Math.abs(cone + a[1][1] - clay.mat) - Math.abs(cone + b[1][1] - clay.mat))).slice(0, 3).map(x => x[0]);
      for (const th of q.run || q.crawl ? [2, 1] : [1, 0, 2]) for (const soak of q.run ? [15, 30, 0] : [0, 15]) for (const cool of q.crackle ? ['fast'] : ['slow', 'fast']) for (const spot of spots)
        out.push({ kiln: kn, atm, cone, glaze: g, th, soak, cool, start: 'slow', spot, diff: 1, mix: o.wood ? '#a0703a' : null, score: (atm === 'ox' && q.tag && q.tag !== 'straw' ? 2 : 0) + Math.abs(cone + K.spots[spot][1] - clay.mat) + (soak ? 0.3 : 0) + (cool === 'fast' ? 0.2 : 0) + Math.abs(th - 1) * 0.1 });
    }
  }
  return out.sort((a, b) => a.score - b.score);
}
function solve(o, idx) {
  let best = null;
  for (const c of setups(o, availAt(idx)).slice(0, 80)) {
    const res = R.partsOf(o).map(p => { const pot = R.ideal(p.t, o.clay || 'buff', c); return Object.assign(R.firePot(pot, c), { wet: pot }); });
    const j = R.judge(o, res, { diff: 1, step: o.join ? 0 : null });
    if (!best || (j.ok && !best.j.ok) || (j.ok === best.j.ok && j.score > best.j.score)) best = { j, c, res };
    if (j.ok && j.stars >= 2) break;
  }
  return best;
}
// the two halves of a jar thrown in two parts, cut from the whole
function halves(p, j) {
  const a = copy(p); R.needle(a, p.H * j);
  const b = copy(p), N = R.N, y0 = p.H * j, H = p.H - y0;
  for (let i = 0; i < N; i++) { const y = y0 + (i + 0.5) / N * H; b.ro[i] = R.outerAt(p, y); b.ri[i] = R.innerAt(p, y); b.rd[i] = 0; b.st[i] = 0; }
  b.H = H; b.fl = 0;
  return [a, b];
}
const spin = (p, secs) => { let w = 0; for (let k = 0; k < secs * 60 && !p.fall; k++) w = Math.max(w, R.wheelSag(p, 1 / 60, 1)); return w; };
const words = t => String(t).trim().split(/\s+/).length;

// ---- the clay on the wheel
test('a lump of 900 g weighs 900 g', () => near(R.grams(R.lump(900, 'buff')), 900, 1));
test('opening keeps the clay', () => {
  const p = R.lump(900, 'buff'), m0 = R.mass(p);
  for (let i = 0; i < 60; i++) R.open(p, p.H * 0.2, 0, 1 / 60, 1);
  for (let i = 0; i < 60; i++) R.open(p, 8, 30, 1 / 60, 1);
  ok(R.opened(p), 'it is open'); near(p.fl, 8, 1.5, 'floor'); near(R.mass(p), m0, m0 * 0.01, 'mass');
  ok(R.measure(p).rimIn > 40, 'the hollow is wide: ' + R.measure(p).rimIn);
});
test('the finger on the wheel head is felt', () => { const p = R.lump(900, 'buff'); R.open(p, p.H / 2, 0, 0.1, 1); let hit = false; for (let i = 0; i < 80; i++) hit = R.open(p, 1, 0, 1 / 60, 1) || hit; ok(hit); });
test('pulling makes it taller and thinner, with the same clay', () => {
  const p = R.lump(900, 'buff'); for (let i = 0; i < 60; i++) R.open(p, p.H * 0.2, 0, 1 / 60, 1); for (let i = 0; i < 60; i++) R.open(p, 8, 28, 1 / 60, 1);
  const h0 = p.H, w0 = R.measure(p).wmax, m0 = R.mass(p);
  for (let pass = 0; pass < 3; pass++) { const c = (p.ro[30] + p.ri[30]) / 2; for (let y = p.fl + 3; y < p.H + 4; y += 1.2) R.pull(p, y, c, 1.2, 1 / 60, 1); }
  ok(p.H > h0 * 1.4, 'taller ' + h0 + ' → ' + p.H); ok(R.measure(p).wmax < w0, 'thinner'); near(R.mass(p), m0, m0 * 0.01, 'mass');
});
test('shaping follows the finger and keeps the clay', () => {
  const p = R.build(120, () => 45, 8, 8, 'buff'), m0 = R.mass(p);
  for (let i = 0; i < 90; i++) R.shape(p, 90, 58, 1 / 60, 1);
  ok(R.outerAt(p, 90) > 52, 'went out: ' + R.outerAt(p, 90)); near(R.mass(p), m0, m0 * 0.01, 'mass');
});
test('the needle cuts the rim level', () => { const p = R.build(120, () => 45, 6, 8, 'buff'), m0 = R.mass(p); ok(R.needle(p, 100)); near(p.H, 100, 0.01); ok(R.mass(p) < m0); });
test('the sponge wets the hands and empties the floor', () => { const p = R.build(100, () => 40, 6, 8, 'buff'); p.w = 0.2; p.pool = 0.8; ok(R.sponge(p, 60, 50, 0.5) === 'wet' && p.w > 0.5); ok(R.sponge(p, 10, 5, 0.5) === 'pool' && p.pool < 0.3); });
test('a thick cylinder stands on the wheel', () => { const p = R.build(110, () => 42, 7, 8, 'buff'); ok(spin(p, 30) < 0.3 && !p.fall); });
test('a wide thin bowl wobbles and falls', () => { const p = R.build(90, u => 40 + 120 * u * u, 2.2, 8, 'buff'); p.w = 0.9; spin(p, 30); ok(p.fall, 'it fell'); });
test('wet clay sags sooner than dry', () => { const a = R.build(160, u => 40 + 40 * u, 4, 8, 'buff'), b = copy(a); a.w = 0.95; b.w = 0.1; ok(R.yieldWet(a, 1) < R.yieldWet(b, 1)); });

// ---- the fire
test('a mature body shrinks by its own share', () => Object.keys(R.CLAYS).forEach(c => { const cl = R.CLAYS[c], kn = c === 'porc' || c === 'grog' ? 'gas' : 'electric', cone = R.KILNS[kn].cones.reduce((a, b) => (Math.abs(b - cl.mat) < Math.abs(a - cl.mat) ? b : a)); const f = R.firePot(R.build(100, () => 40, 6, 8, c), { kiln: kn, cone, spot: 3, start: 'slow', cool: 'slow', soak: 0, atm: 'ox', glaze: 'bare' }); ok(f.s > cl.s * 0.85 && f.s < cl.s * 1.1, c + ' ' + f.s); }));
test('steam in a thick pot and a fast start: it blows', () => { const p = R.build(90, () => 45, 14, 14, 'buff'), o = { kiln: 'electric', cone: 5, spot: 2, cool: 'slow', soak: 0, atm: 'ox', glaze: 'bare' }; ok(R.firePot(p, Object.assign({ start: 'fast' }, o)).ev.some(e => e[0] === 'blow')); ok(!R.firePot(p, Object.assign({ start: 'slow' }, o)).ev.some(e => e[0] === 'blow')); });
test('copper is red only in reduction', () => { const p = R.build(100, () => 40, 6, 8, 'buff'), o = { kiln: 'gas', cone: 6, spot: 3, start: 'slow', cool: 'slow', soak: 0, glaze: 'copper' }; ok(R.firePot(p, Object.assign({ atm: 'red' }, o)).look.tag === 'red'); ok(R.firePot(p, Object.assign({ atm: 'ox' }, o)).look.tag !== 'red'); });
test('a soak and a hot place make the fire sag more', () => { const p = R.build(80, u => 40 + 60 * u, 5, 8, 'buff'), o = { kiln: 'electric', cone: 5, start: 'slow', cool: 'slow', atm: 'ox', glaze: 'bare' }; const a = R.firePot(p, Object.assign({ spot: 4, soak: 0 }, o)).drop, b = R.firePot(p, Object.assign({ spot: 0, soak: 30 }, o)).drop; ok(b > a * 1.5, a + ' → ' + b); });
test('a thick runny coat with a soak runs onto the shelf', () => { const p = R.build(60, () => 40, 6, 8, 'buff'); const f = R.firePot(p, { kiln: 'electric', cone: 5, spot: 0, start: 'slow', cool: 'slow', soak: 30, atm: 'ox', glaze: 'blue', th: 2 }); ok(f.ev.some(e => e[0] === 'shelf'), JSON.stringify(f.look.run)); });
test('the judge words what went wrong', () => { const o = { t: { h: 100, r: [40, 40, 40, 40], wall: [4, 7], floor: [5, 10] } }; const p = R.build(95, () => 40, 6, 8, 'buff'), f = R.firePot(p, { kiln: 'electric', cone: 5, spot: 2, start: 'slow', cool: 'slow', soak: 0, atm: 'ox', glaze: 'clear' }); const j = R.judge(o, [f], {}); ok(!j.ok); ok(j.notes.some(x => /short/.test(x) && /shrank/.test(x)), j.notes.join(' | ')); });
test('a lid that sits too tight is told', () => { const o = S.orders.find(x => x.lid), c = { kiln: 'electric', cone: 5, spot: 2, start: 'slow', cool: 'slow', soak: 0, atm: 'ox', glaze: 'clear' }; const jar = R.firePot(R.ideal(o.t, o.clay || 'buff', c), c); const lt = R.lidOf(o), lid = R.firePot(R.ideal(Object.assign({}, lt, { r: lt.r.map(r => r - 3) }), o.clay || 'buff', c), c); const j = R.judge(o, [jar, lid], {}); ok(j.notes.some(x => /lid/i.test(x)), j.notes.join(' | ')); });

// ---- the orders
const O = S.orders;
test('70 orders or more in 7 seasons', () => { ok(O.length >= 70, O.length); for (let s = 1; s <= 7; s++) ok(O.filter(o => o.s === s).length >= 10, 'season ' + s); });
test('every kind the owner asked for is there', () => {
  ok(O.some(o => o.lid), 'lids'); ok(O.some(o => o.n === 4), 'sets of four'); ok(O.some(o => o.need && o.need.cap && o.need.cap[0] === 1200), 'a 1.2 l jug');
  ok(O.some(o => o.need && o.need.niche), 'the crooked wall'); ok(O.some(o => /teapot/i.test(o.name)), 'a teapot body'); ok(O.some(o => o.need && o.need.inner), 'around a lamp');
  ok(O.some(o => o.t && o.t.shards), 'from its shards'); ok(O.some(o => o.join), 'in two parts'); ok(O.some(o => /cup|mug/i.test(o.name)) && O.some(o => /bowl/i.test(o.name)) && O.some(o => /bottle/i.test(o.name)), 'cups, bowls, bottles');
});
test('every name in the story is known', () => {
  const ids = new Set();
  O.forEach(o => {
    ok(!ids.has(o.id), 'twice: ' + o.id); ids.add(o.id);
    ok(o.who === 'you' || S.people[o.who], o.id + ' who'); ok(R.CLAYS[o.clay], o.id + ' clay'); ok(!o.kiln || R.KILNS[o.kiln], o.id + ' kiln');
    ((o.need || {}).glaze || []).forEach(g => ok(R.GLAZES[g], o.id + ' glaze ' + g)); ok(!o.mark || S.marks[o.mark], o.id + ' mark');
    [].concat(o.wood || []).forEach(w => ok(R.WOODS[w], o.id + ' wood ' + w));
    Object.keys(o.adds || {}).forEach(k => ok(['tools', 'clays', 'glazes', 'kilns'].includes(k), o.id + ' adds ' + k));
    [].concat(o.intro || [], o.after || []).forEach(l => ok(l[0] === 'you' || l[0] === 'gran' || S.people[l[0]], o.id + ' line by ' + l[0]));
  });
  ok(ids.has(S.recipe.seen) && ids.has(S.recipe.found), 'the recipe card');
});
test('everything an order needs is open by then', () => O.forEach((o, i) => { const a = availAt(i); ok(a.clays.has(o.clay), o.id + ' clay ' + o.clay); ((o.need || {}).glaze || []).forEach(g => ok(a.glazes.has(g), o.id + ' ' + g)); ok(!o.kiln || a.kilns.has(o.kiln), o.id + ' kiln'); }));
test('the story is told in short pieces, in its own names', () => {
  const all = []; O.forEach(o => { [].concat(o.intro || [], o.after || []).forEach(l => all.push(l[1])); [o.good, o.ok, o.no].forEach(x => x && all.push(x)); });
  Object.values(S.seasons).forEach(s => s.intro.forEach(l => all.push(l[1])));
  all.forEach(t => ok(words(t) <= 60, 'too long: ' + t));
  const txt = JSON.stringify(S); ['Elara', 'Thorne', 'Blackwood', 'Raven', 'Evergreen', 'Whispering', 'colour', 'grey'].forEach(w => ok(!txt.includes(w), w));
  ok(all.join(' ').split(/\s+/).length > 3000, 'words: ' + all.join(' ').split(/\s+/).length);
});
const solved = [];
O.forEach((o, i) => test('order ' + (i + 1) + ' “' + o.name + '” can be met', () => {
  const b = solve(o, i); solved[i] = b;
  ok(b.j.ok, b.j.notes.join(' | ') + ' ' + JSON.stringify(b.j.s));
}));
test('every ideal pot can be thrown: none falls in 30 s on the wheel', () => O.forEach((o, i) => {
  const b = solved[i]; if (!b) return;
  let pots = b.res.map(r => copy(r.wet)); if (o.join) pots = halves(pots[0], o.join);
  pots.forEach(p => { spin(p, 30); ok(!p.fall, o.id + ' fell'); });
}));
test('the wheel is given enough clay for every ideal pot', () => O.forEach((o, i) => { const b = solved[i]; if (!b) return; R.pieces(o).forEach((pc, k) => { const need = o.join ? R.grams(halves(b.res[0].wet, o.join)[k]) : R.grams(b.res[k].wet); ok(R.lumpOf(pc.t, o.clay) >= need * 1.05, o.id + ' ' + R.lumpOf(pc.t, o.clay) + ' g for ' + Math.round(need)); }); }));
test('a jar in two parts joins without a step', () => { const o = O.find(x => x.join), b = solved[O.indexOf(o)], h = halves(b.res[0].wet, o.join), J = R.join(h[0], h[1]); ok(J.step < 1, J.step); near(J.pot.H, b.res[0].wet.H, 1); });

// ---- what is kept
test('a pot packs into a few characters and back', () => { const p = R.build(140, u => 40 + 20 * Math.sin(u * 3), 6, 8, 'river'), s = R.pack(p), q = R.unpack(s, 'river'); ok(s.length < 260, s.length); near(q.H, p.H, 0.2); near(R.outerAt(q, 70), R.outerAt(p, 70), 0.6); });
test('clean() takes anything and keeps what is sound', () => {
  [null, 7, 'x', [], { at: -3, done: { 'a b': 2, ok1: 9 }, gal: [{ p: 'zz' }, 5], nb: { clay: { mud: {}, buff: { n: 'x' } } } }].forEach(x => { const c = R.clean(x); ok(c.at >= 0 && Array.isArray(c.gal) && c.nb && c.nb.clay); });
  const c = R.clean({ done: { ok1: 9 }, nb: { clay: { buff: { n: 3, s: 0.3 } } } }); ok(c.done.ok1 === 3 && c.nb.clay.buff.n === 3);
});
test('merge() is the same either way and keeps the most', () => {
  const p = R.pack(R.build(100, () => 40, 6, 8, 'buff')), a = { at: 5, done: { thaw1: 2 }, gal: [{ id: 'a', p, c: 'buff', t: 1, u: 1, name: 'one' }] }, b = { at: 3, done: { thaw1: 3, thaw2: 1 }, gal: [{ id: 'a', p, c: 'buff', t: 1, u: 5, name: 'two' }, { id: 'b', p, c: 'buff', t: 2, u: 2 }] };
  const x = R.merge(a, b), y = R.merge(b, a); ok(JSON.stringify(x) === JSON.stringify(y)); ok(x.at === 5 && x.done.thaw1 === 3 && x.gal.length === 2 && x.gal[0].name === 'two');
});
test('a full workshop stays under 190 KB', () => {
  const st = R.clean({}), rnd = (i) => R.pack(R.build(100 + i % 150, u => 30 + (i % 40) + 20 * Math.sin(u * (2 + i % 5)), 5, 8, 'buff'));
  O.forEach(o => { st.done[o.id] = 3; st.seen[o.id] = 1; }); for (let i = 0; i < 400; i++) st.d['2026-' + String(1 + i % 12).padStart(2, '0') + '-' + String(1 + i % 28).padStart(2, '0')] = 2;
  for (let i = 0; i < 200; i++) st.gal.push({ id: 'g' + i, p: rnd(i), c: 'buff', gl: 'celadon', th: 1, col: '#aac7b0', col2: '#7ea791', brk: '#cfe0d2', b: '#ad9e8b', gloss: 0.88, run: 3.5, crawl: 0, crackle: 0.25, oil: 0, ash: 0, crack: 0, name: 'A rather long name for a pot no. ' + i, o: 'summ10', st: 3, t: 1700000000000 + i, u: 1700000000000 + i });
  Object.keys(R.GLAZES).forEach(g => { st.nb.glz[g] = Array.from({ length: 8 }, () => ({ c: '#aabbcc', th: 1, cone: 5, a: 'ox', cool: 'slow', w: 'even, cone 6, clean air, slow cool, ran 3 mm, crackled' })); });
  const s = JSON.stringify(R.clean(st)); ok(s.length < 190000, s.length + ' bytes');
});
console.log(n + ' right');
