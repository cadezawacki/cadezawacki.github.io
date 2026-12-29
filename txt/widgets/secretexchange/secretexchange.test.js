/* Secret Exchange without a page — run with: node txt/widgets/secretexchange/secretexchange.test.js
 * Thousands of random groups: every draw keeps every rule, "impossible" only when an exact search agrees,
 * all allowed draws equally likely, the sealed boxes unreadable without their link, the links round trip,
 * repairs change as few links as possible, kept data of any shape gives a sound state. */
'use strict';
const assert = require('assert');
const M = require('./secretexchange.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const t0 = Date.now();
const test = async (name, fn) => { await fn(); n++; console.log('ok   ' + name); };

// a random group: n people, some households, some rules, maybe earlier years, options
function randomGroup(r, size, o) {
  o = o || {};
  const people = Array.from({ length: size }, (x, i) => ({ id: 'p' + i, name: 'P' + i, house: r() < 0.45 ? 'h' + r.int(Math.max(1, size >> 1)) : '' }));
  const excl = []; for (let i = r.int(size); i > 0; i--) { const a = r.int(size), b = r.int(size); if (a !== b) excl.push({ a: 'p' + a, b: 'p' + b, both: r() < 0.5 ? 1 : 0 }); }
  const g = M.cleanGroup({ id: 'g', line: 'L', name: 'G 2026', year: 2026, people, excl, opt: { back: o.back != null ? o.back : r() < 0.6 ? 1 : 0, circle: o.circle != null ? o.circle : r() < 0.2 ? 1 : 0, k: o.k || 1, years: 1 } });
  if (r() < 0.4) { const h = []; for (let i = 0; i < size; i++) h.push(M.pairHash('L', 'p' + i, 'p' + r.int(size))); g.past.push({ y: 2025, h }); }
  return g;
}
// every draw, by brute force (k = 1)
function allDraws(R) {
  const out = [], to = new Array(R.n), used = new Array(R.n).fill(false);
  (function go(i) { if (i === R.n) { const e = to.map((b, a) => [a, b]); if (M.valid(R, e)) out.push(to.join()); return; } for (let b = 0; b < R.n; b++) if (!used[b] && R.ok(i, b)) { used[b] = true; to[i] = b; go(i + 1); used[b] = false; } })(0);
  return out;
}
// is there any draw with k gifts each (brute force with pruning)?
function anyDrawK(R) {
  const n = R.n, k = R.k, inn = new Array(n).fill(0), edges = [];
  const has = (a, b) => edges.some(e => e[0] === a && e[1] === b);
  return (function go(a, start, c) {
    if (a === n) return M.valid(R, edges);
    if (c === k) return go(a + 1, 0, 0);
    for (let b = start; b < n; b++) {
      if (!R.ok(a, b) || inn[b] >= k || (!R.back && has(b, a))) continue;
      inn[b]++; edges.push([a, b]); if (go(a, b + 1, c + 1)) return true; edges.pop(); inn[b]--;
    }
    return false;
  })(0, 0, 0);
}
const edgesOf = (R, to) => { const e = []; Object.keys(to).forEach(a => to[a].forEach(b => e.push([R.ids.indexOf(a), R.ids.indexOf(b)]))); return e; };

(async () => {
  await test('the table of rules: self, household, one-way and two-way rules, earlier years', () => {
    const g = M.cleanGroup({ id: 'g', line: 'L', year: 2026, people: [{ id: 'a', name: 'A', house: 'h' }, { id: 'b', name: 'B', house: 'h' }, { id: 'c', name: 'C' }, { id: 'd', name: 'D' }], excl: [{ a: 'c', b: 'd', both: 0 }, { a: 'a', b: 'c', both: 1 }], past: [{ y: 2025, h: [M.pairHash('L', 'd', 'a')] }, { y: 2023, h: [M.pairHash('L', 'b', 'c')] }] });
    const R = M.build(g), w = (x, y) => R.why[R.ids.indexOf(x) * R.n + R.ids.indexOf(y)];
    assert.equal(w('a', 'a'), M.SELF); assert.equal(w('a', 'b'), M.HOUSE); assert.equal(w('c', 'd'), M.RULE); assert.equal(w('d', 'c'), 0);
    assert.equal(w('a', 'c'), M.RULE); assert.equal(w('c', 'a'), M.RULE); assert.equal(w('d', 'a'), M.PAST); assert.equal(w('b', 'c'), 0, 'three years ago does not count with one year');
    g.opt.years = 3; assert.equal(M.build(g).why[1 * 4 + 2], M.PAST); g.opt.years = 0; assert.equal(M.build(g).why[3 * 4 + 0], 0);
  });

  const r = K.rng('groups');
  await test('3000 random groups of 2 to 8 (k = 1): every draw keeps every rule; impossible exactly when brute force finds none', () => {
    let drawn = 0, none = 0;
    for (let i = 0; i < 3000; i++) {
      const g = randomGroup(r, 2 + r.int(7)), R = M.build(g), s = M.solve(R, K.rng('s' + i)), all = allDraws(R);
      if (s.ok) { assert(M.valid(R, s.edges), 'draw breaks a rule'); assert(all.length > 0); drawn++; if (s.ways != null) assert.equal(s.ways, all.length, 'the count of ways'); }
      else { assert.equal(all.length, 0, 'said impossible, but ' + all.length + ' draws exist'); none++; }
    }
    assert(drawn > 1500 && none > 100, drawn + ' drawn, ' + none + ' impossible');
  });
  await test('400 random groups with 2 or 3 gifts each: draws keep the rules, impossible only when brute force agrees', () => {
    let drawn = 0;
    for (let i = 0; i < 400; i++) {
      const k = 2 + (i % 5 === 0 ? 1 : 0), g = randomGroup(r, k + 1 + r.int(4), { k, circle: 0 }), R = M.build(g), s = M.solve(R, K.rng('k' + i));
      if (s.ok) { assert(M.valid(R, s.edges)); drawn++; } else assert(!anyDrawK(R), 'a draw with ' + k + ' gifts exists');
    }
    assert(drawn > 100, drawn + ' drawn');
  });
  await test('groups of 9 to 15: the exact count, the no-back-and-forth search and the circle agree with the rules', () => {
    for (let i = 0; i < 160; i++) {
      const g = randomGroup(r, 9 + r.int(7)), R = M.build(g), s = M.solve(R, K.rng('m' + i));
      if (s.ok) assert(M.valid(R, s.edges)); else if (g.people.length <= 10) assert.equal(allDraws(R).length, 0);
    }
  });
  await test('large groups (40 to 150 people, households of 4, k = 1 and 2, circles): valid draws, quickly', () => {
    for (const [size, k, circle, back] of [[40, 1, 0, 0], [80, 1, 1, 1], [150, 1, 0, 1], [60, 2, 0, 0], [100, 3, 0, 1], [45, 1, 1, 0]]) {
      const g = M.cleanGroup({ id: 'g', people: Array.from({ length: size }, (x, i) => ({ id: 'q' + i, name: 'Q' + i, house: 'h' + (i >> 2) })), opt: { k, circle, back } });
      const R = M.build(g), t = Date.now(), s = M.solve(R, K.rng('big' + size));
      assert(s.ok && M.valid(R, s.edges), size + ' people'); assert(Date.now() - t < 1500, (Date.now() - t) + ' ms');
    }
  });

  // chi-square of the counts of each possible draw against an even spread
  function even(g, runs, label) {
    const R = M.build(g), all = allDraws(R), seen = new Map(all.map(x => [x, 0])), rr = K.rng('even:' + label);
    for (let i = 0; i < runs; i++) { const s = M.solve(R, rr), to = new Array(R.n); s.edges.forEach(([a, b]) => { to[a] = b; }); const key = to.join(); assert(seen.has(key)); seen.set(key, seen.get(key) + 1); }
    const exp = runs / all.length; let chi = 0; seen.forEach(v => { chi += (v - exp) * (v - exp) / exp; });
    const df = all.length - 1, z = (chi - df) / Math.sqrt(2 * df);
    assert(z < 4.5, label + ': chi² ' + chi.toFixed(1) + ' for ' + df + ' degrees of freedom');
    assert(Math.min(...seen.values()) > 0, label + ': some draw never came');
    return all.length;
  }
  await test('every allowed draw equally likely: plain, households, no back-and-forth, one circle', () => {
    const people = 'ABCDEF'.split('').map((x, i) => ({ id: x, name: x, house: i < 2 ? 'h' : '' }));
    even(M.cleanGroup({ id: 'g', people: people.slice(0, 5).map(p => Object.assign({}, p, { house: '' })) }), 8800, 'five, no rules');
    even(M.cleanGroup({ id: 'g', people, excl: [{ a: 'C', b: 'D', both: 0 }] }), 16000, 'six, a household and a rule');
    even(M.cleanGroup({ id: 'g', people, opt: { back: 0 } }), 16000, 'six, no back-and-forth');
    even(M.cleanGroup({ id: 'g', people, opt: { circle: 1 } }), 8000, 'six in one circle');
  });
  await test('how many ways: exact for small groups, an estimate (negative) where it can only be estimated', () => {
    const g = M.cleanGroup({ id: 'g', people: Array.from({ length: 7 }, (x, i) => ({ id: 'p' + i, name: 'P' + i, house: i < 2 ? 'h' : '' })) });
    assert.equal(M.ways(M.build(g)), allDraws(M.build(g)).length);
    const g2 = M.cleanGroup({ id: 'g', people: Array.from({ length: 10 }, (x, i) => ({ id: 'p' + i, name: 'P' + i })), opt: { back: 0 } }), est = -M.ways(M.build(g2)), real = allDraws(M.build(g2)).length;
    assert(est > 0 && Math.abs(est - real) / real < 0.08, est + ' vs ' + real);
  });

  await test('what is in the way, and the fixes offered really make a draw possible', () => {
    const cases = [
      { people: ['A', 'B', 'C', 'D', 'E', 'F'].map((x, i) => ({ id: x, name: x, house: i < 4 ? 'h' : '' })), re: /household has 4 of the 6/ },
      { people: ['A', 'B', 'C'].map(x => ({ id: x, name: x })), excl: [{ a: 'A', b: 'B', both: 1 }], re: /can only give to/ },
      { people: ['A', 'B'].map(x => ({ id: x, name: x })), opt: { back: 0 }, re: /two people|give to each other/i },
      { people: ['A', 'B', 'C', 'D'].map(x => ({ id: x, name: x })), excl: [{ a: 'A', b: 'B', both: 0 }, { a: 'A', b: 'C', both: 0 }, { a: 'A', b: 'D', both: 0 }], re: /Nobody is left for A/ }
    ];
    for (const c of cases) {
      const g = M.cleanGroup(Object.assign({ id: 'g' }, c)), d = M.diagnose(g);
      assert(!M.possible(M.build(g))); assert(c.re.test(d.why), d.why); assert(d.fixes.length, 'a fix for: ' + d.why);
      d.fixes.forEach(f => { const x = M.cleanGroup(JSON.parse(JSON.stringify(g))); f.set(x); assert(M.possible(M.build(M.cleanGroup(x))), f.label + ' does not help'); });
    }
    // last year's pairs are the trouble: the first fix is to let them count again
    const ppl = ['A', 'B', 'C'].map(x => ({ id: x, name: x })), g = M.cleanGroup({ id: 'g', line: 'L', year: 2026, people: ppl, past: [{ y: 2025, h: [M.pairHash('L', 'A', 'B'), M.pairHash('L', 'B', 'C'), M.pairHash('L', 'C', 'A')] }], opt: { back: 0 } });
    assert(/earlier years|each other/.test(M.diagnose(g).why)); assert.equal(M.diagnose(g).fixes[0].label, 'Let earlier matches count again');
    let impossible = 0;
    for (let i = 0; i < 600; i++) { const x = randomGroup(r, 2 + r.int(7)); if (M.possible(M.build(x))) continue; impossible++; const d = M.diagnose(x); assert(d.why.length > 10); d.fixes.forEach(f => { const y = M.cleanGroup(JSON.parse(JSON.stringify(x))); f.set(y); assert(M.possible(M.build(M.cleanGroup(y))), f.label); }); }
    assert(impossible > 20);
  });

  await test('repairs: somebody leaves or joins — the fewest links change (the same as the best of all draws), every rule still kept', () => {
    let tries = 0, ones = 0;
    for (let i = 0; i < 700; i++) {
      const g = randomGroup(r, 4 + r.int(5), { back: 1, circle: 0 }), R = M.build(g), s = M.solve(R, K.rng('r' + i)); if (!s.ok) continue;
      const old = {}; s.edges.forEach(([a, b]) => { (old[R.ids[a]] = old[R.ids[a]] || []).push(R.ids[b]); });
      const leave = i % 2 === 0, x = M.cleanGroup(JSON.parse(JSON.stringify(g)));
      if (leave) x.people.splice(r.int(x.people.length), 1); else x.people.push({ id: 'new', name: 'New', house: '', wish: '', msg: '' });
      const R2 = M.build(x), all = allDraws(R2); if (!all.length) continue;
      const fix = M.repair(R2, old, K.rng('f' + i)); assert(fix.ok); assert(M.valid(R2, edgesOf(R2, fix.to)), 'repair breaks a rule');
      // the best possible: the fewest givers whose receiver differs (new people always count)
      const best = all.reduce((m, key) => Math.min(m, key.split(",").filter((b, a) => !old[R2.ids[a]] || old[R2.ids[a]][0] !== R2.ids[+b]).length), 1e9);
      assert.equal(fix.changed.length, best, (leave ? 'leave' : 'join') + ': ' + fix.changed.length + ' changed, ' + best + ' possible');
      tries++; if (fix.changed.length <= (leave ? 1 : 2)) ones++;
    }
    assert(tries > 300 && ones / tries > 0.7, tries + ' repairs, ' + ones + ' with one or two new links');
  });
  await test('repairs with a circle, without back-and-forth, with two gifts each, after a new rule', () => {
    for (let i = 0; i < 200; i++) {
      const opt = [{ circle: 1, back: 1 }, { back: 0, circle: 0 }, { k: 2, circle: 0, back: 1 }][i % 3], g = randomGroup(r, 6 + r.int(5), opt), R = M.build(g), s = M.solve(R, K.rng('c' + i)); if (!s.ok) continue;
      const old = {}; s.edges.forEach(([a, b]) => { (old[R.ids[a]] = old[R.ids[a]] || []).push(R.ids[b]); });
      const x = M.cleanGroup(JSON.parse(JSON.stringify(g)));
      if (i % 2) x.people.splice(r.int(x.people.length), 1); else { const [a, b] = s.edges[0]; x.excl.push({ a: R.ids[a], b: R.ids[b], both: 0 }); }
      const R2 = M.build(x); if (!M.possible(R2)) continue;
      const fix = M.repair(R2, old, K.rng('cf' + i)); assert(fix.ok); assert(M.valid(R2, edgesOf(R2, fix.to)));
      if (opt.circle && i % 2 && !fix.fresh) assert(fix.changed.length <= x.people.length);
    }
  });

  await test('sealed: a box opens with its own key only; a changed box or another key gives nothing', async () => {
    const k = M.newKey(), box = await M.seal({ hello: 'Mia', n: 'ü✦' }, k);
    assert.deepEqual(await M.unseal(k, box.i, box.c), { hello: 'Mia', n: 'ü✦' });
    assert.equal(await M.unseal(M.newKey(), box.i, box.c), null);
    const bad = box.c.slice(0, 10) + (box.c[10] === 'A' ? 'B' : 'A') + box.c.slice(11);
    assert.equal(await M.unseal(k, box.i, bad), null); assert.equal(await M.unseal('short', box.i, box.c), null); assert.equal(await M.unseal(k, 'x', box.c), null);
    assert(!/Mia/.test(JSON.stringify(box)), 'no name in the box');
    for (let i = 0; i < 300; i++) { const u = new Uint8Array(i % 40); for (let j = 0; j < u.length; j++) u[j] = (i * 31 + j * 7) & 255; assert.deepEqual(Array.from(M.unb64(M.b64(u))), Array.from(u)); }
  });
  await test('a whole draw sealed: the group keeps only boxes; each link opens its own, with names, wishes and inbox keys', async () => {
    const g = M.cleanGroup({ id: 'g', name: 'Family 2026', year: 2026, pat: 'eggs', budget: '$30', date: '2026-12-24', place: 'Rae’s', note: 'Bring cocoa', people: [{ id: 'a', name: 'Mia', wish: 'Socks' }, { id: 'b', name: 'Ben', msg: 'You’re the best' }, { id: 'c', name: 'Lou' }] });
    const R = M.build(g), s = M.solve(R), to = {}; R.ids.forEach(id => { to[id] = []; }); s.edges.forEach(([a, b]) => to[R.ids[a]].push(R.ids[b]));
    const keys = {}, inbox = {}, boxes = {};
    R.ids.forEach(id => { keys[id] = M.newKey(); inbox[id] = { t: 'tag' + id + 'xyz', k: M.newKey() }; });
    for (const id of R.ids) boxes[id] = await M.seal(M.payload(g, 'd1', 1, id, to[id], inbox), keys[id]);
    const kept = JSON.stringify(boxes);
    ['Mia', 'Ben', 'Lou', 'Socks', 'cocoa'].forEach(w => assert(!kept.includes(w), w + ' readable in the kept boxes'));
    for (const id of R.ids) {
      const url = 'https://x.test/txt.html?widget=secretexchange#sx=' + M.linkCode('1', keys[id], boxes[id]), L = M.readLink(url);
      assert.equal(L.kind, '1'); const p = M.cleanPay(await M.unseal(L.a, L.b, L.c));
      assert.equal(p.i, id); assert.equal(p.t[0].n, g.people.find(x => x.id === to[id][0]).name); assert.equal(p.t[0].x, inbox[to[id][0]].t); assert.equal(p.me[0], inbox[id].t);
      assert.equal(p.b, '$30'); assert.equal(p.dt, '2026-12-24'); assert.equal(p.p, 'eggs'); if (to[id][0] === 'a') assert.equal(p.t[0].w, 'Socks'); if (id === 'b') assert.equal(p.pm, 'You’re the best');
      assert(url.length < 1200, 'link of ' + url.length);
      // the anonymous question: sealed with the receiver's inbox key, opened by them only
      const q = await M.seal({ q: 'Size?', rt: 'replytag1', rk: M.newKey() }, p.t[0].k);
      const QL = M.readLink('look: #sx=' + M.linkCode('q', p.t[0].x, q));
      assert.equal(QL.kind, 'q'); assert.equal((await M.unseal(inbox[to[id][0]].k, QL.b, QL.c)).q, 'Size?'); assert.equal(await M.unseal(inbox[id].k, QL.b, QL.c), null);
    }
    assert.equal(M.readLink('#sx=1.bad'), null); assert.equal(M.readLink('nothing'), null); assert.equal(M.cleanPay({ t: [] }), null); assert.equal(M.cleanPay('x'), null);
    const p = M.cleanPay({ t: [{ n: '<b>' + 'x'.repeat(200), w: 5 }], p: 'nope', dt: 'tomorrow', me: 3 }); assert.equal(p.t[0].n.length, 60); assert.equal(p.p, 'plain'); assert.equal(p.dt, ''); assert.deepEqual(p.me, ['', '']);
  });

  await test('kept data: nonsense gives a sound state; two devices meet the same way round', () => {
    assert.deepEqual(M.clean({}), { groups: [], gone: {} });
    const c = M.clean({ groups: [null, 5, { id: 'g', people: [{ id: 'a', name: ' A ' }, { id: 'a', name: 'twice' }, { id: 'b' }, { name: 'no id' }], excl: [{ a: 'a', b: 'zz' }, { a: 'a', b: 'a' }], opt: { k: 9, years: -2 }, past: [{ y: 'x', h: ['ok123', '!!'] }, { h: 'no' }], draw: { id: 'd', boxes: { a: { i: 'short', c: 'x' } } }, pat: 'neon', date: 'soon' }] });
    const g = c.groups[0]; assert.equal(g.people.length, 1); assert.equal(g.people[0].name, 'A'); assert.equal(g.excl.length, 0); assert.equal(g.opt.k, 3); assert.equal(g.opt.years, 0); assert.deepEqual(g.past[0].h, ['ok123']); assert.deepEqual(g.draw.boxes, {}); assert.equal(g.pat, 'winter'); assert.equal(g.date, '');
    const a = M.clean({ groups: [{ id: 'x', u: 5, name: 'New name' }, { id: 'y', u: 1 }], gone: {} }), b = M.clean({ groups: [{ id: 'x', u: 2, name: 'Old' }, { id: 'z', u: 1 }], gone: { y: 3 } });
    const m = M.merge(a, b); assert.deepEqual(m, M.merge(b, a)); assert.deepEqual(m.groups.map(x => x.name), ['New name', 'Gift exchange']);
    const k1 = M.cleanKeys({ d: { d1: { at: 1, p: { a: { v: 1, k: 'A'.repeat(22), t: 'tagtag', ik: 'B'.repeat(22) } } } } }), k2 = M.cleanKeys({ d: { d1: { at: 2, p: { a: { v: 2, k: 'C'.repeat(22) }, b: { v: 1, k: 'bad' } } } } });
    const km = M.mergeKeys(k1, k2); assert.deepEqual(km, M.mergeKeys(k2, k1)); assert.equal(km.d.d1.p.a.k, 'C'.repeat(22)); assert(!km.d.d1.p.b);
    assert.deepEqual(M.cleanKeys(null), { d: {} }); assert.deepEqual(M.cleanMine({}), { got: [], asks: [], gone: {} });
    const mm = M.cleanMine({ got: [{ id: 'x', p: { t: [{ n: 'Mia' }] } }, { id: 'y', p: null }], asks: [{ id: 'tagtag', k: 'k'.repeat(22), q: 'Size?' }, { id: '!', k: 'x' }] }); assert.equal(mm.got.length, 1); assert.equal(mm.asks.length, 1);
  });
  await test('details changed: a wish or the date, yes; someone joining or leaving, no', () => {
    const g = M.cleanGroup({ id: 'g', date: '2026-12-24', people: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }] }), sig = M.detailsSig(g);
    assert(M.detailsSame(sig, g)); const x = JSON.parse(JSON.stringify(g)); x.people.pop(); x.people.push({ id: 'd', name: 'D' }); assert(M.detailsSame(sig, x));
    x.people[0].wish = 'Socks'; assert(!M.detailsSame(sig, x)); const y = JSON.parse(JSON.stringify(g)); y.date = '2026-12-25'; assert(!M.detailsSame(sig, y)); assert(!M.detailsSame('', g));
  });
  await test('names typed or pasted, next year\'s name, the invitation', () => {
    assert.deepEqual(M.parseNames('- Mia\n2. Ben\nmia\n\n  Grandpa   Lou  , Ana; Jun\tSam', ['Ana']), ['Mia', 'Ben', 'Grandpa Lou', 'Jun', 'Sam']);
    assert.equal(M.nextName('Family 2026', 2027), 'Family 2027'); assert.equal(M.nextName('Office', 2027), 'Office 2027');
    const g = M.cleanGroup({ id: 'g', budget: '$25', date: '2026-12-24', place: 'Rae’s', opt: { k: 2 } }), t = M.invitation(g);
    assert(/2 gifts/.test(t) && /\$25/.test(t) && /Thursday, December 24/.test(t) && /Rae’s/.test(t), t);
  });

  console.log(n + ' right (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
})().catch(e => { console.error('WRONG', e && e.stack || e); process.exit(1); });
