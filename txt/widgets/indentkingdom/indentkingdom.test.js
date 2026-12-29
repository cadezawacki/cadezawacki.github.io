/* Indent Kingdom without a page — run with: node txt/widgets/indentkingdom/indentkingdom.test.js
 * The outline rules (what an edit moves, what can't be written), every law on small trees, all 112 pages (each won by
 * its stored way through the real rules, and proved to have no shorter one; the crown-keeping way too), the story's
 * references, dailies and the endless roll, and what is kept when two devices meet or the data is nonsense. */
'use strict';
const assert = require('assert');
const G = require('./indentkingdom.js');
const LV = require('./indentkingdom-levels.js');
const ST = require('./indentkingdom-story.js');
let n = 0;
const t0 = Date.now();
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const tree = (spec, em) => G.unpack({ rows: spec.join(';'), em: (em || ['crown:eldest']).map(e => e + ':1').join(' '), ink: 4, min: 1 });
const names = (L, h) => h.map(i => (i >= 0 ? L.rows[i].n : '-'));

test('an edit moves a row and everything under it; outdenting adopts the younger siblings', () => {
  const L = tree(['F/m/0/x', 'A/f/1', 'B/m/2', 'C/f/2', 'D/m/1']);
  assert.deepEqual(G.edit(L, L.d, 1, 1), null);                       // the first child has nobody above to go under
  assert.deepEqual(G.edit(L, L.d, 4, 1), [0, 1, 2, 2, 2]);             // D goes under A
  assert.deepEqual(G.edit(L, L.d, 2, -1), [0, 1, 1, 2, 1]);            // B steps out, and C becomes B's child
  assert.deepEqual(G.shape([0, 1, 1, 2, 1]).par, [-1, 0, 0, 2, 0]);
  assert.deepEqual(G.edit(L, L.d, 3, 1), [0, 1, 2, 3, 1]);             // C under B
  assert.deepEqual(G.edit(L, [0, 1, 2, 3, 1], 2, -1), [0, 1, 1, 2, 1]); // B takes C along
  assert.equal(G.edit(L, L.d, 0, 1), null);
  assert(G.sound(L.d) && !G.sound([0, 2]) && !G.sound([0, 1, 0]));
});

test('seals, ties and the kept king', () => {
  const L = tree(['F/m/0/x', 'A/f/1', 'B/m/2/z', 'C/f/1', 'D/m/1']);
  assert.equal(G.edit(L, L.d, 2, -1), null);                           // sealed itself
  assert.equal(G.edit(L, [0, 1, 1, 2, 1], 3, -1) === null, false);
  const L2 = tree(['F/m/0/x', 'A/f/1', 'B/m/1', 'C/f/2', 'D/m/1']); L2.rows[3].z = 1;
  assert.equal(G.edit(L2, L2.d, 2, 1), null);                          // would carry the sealed C along
  const T = tree(['F/m/0/x', 'A/f/1', 'B/m/1', 'C/f/1', 'D/m/1']); T.tie = [[2, 4]];
  assert.deepEqual(G.edit(T, T.d, 2, 1), [0, 1, 2, 1, 2]);             // married: both go in
  assert.deepEqual(G.edit(T, T.d, 4, 1), [0, 1, 2, 1, 2]);
  assert.equal(G.edit(T, T.d, 2, 1, 4), null);                         // but not when the king must stay
});

test('the laws on one small tree', () => {
  const L = tree(['F/m/0/x', 'Ann/f/1/x', 'Abe/m/2', 'Bea/f/3', 'Cal/m/2', 'Dot/f/1', 'Dan/m/2'],
    ['crown:eldest', 'debt:youngest', 'curse:grand', 'ring:deep', 'debt:childless', 'curse:only', 'crown:daughter', 'debt:sibling', 'debt:letter', 'curse:uncle', 'debt:most', 'curse:outside']);
  const h = names(L, G.heirs(L, L.d, -1));
  // eldest child: Ann is dead, so the eldest living child is Dot; youngest: Dot; eldest grandchild: Abe; deepest: Bea
  assert.deepEqual(h.slice(0, 4), ['Dot', 'Dot', 'Abe', 'Bea']);
  // no children: Bea; only child: Bea (Abe has a brother); eldest daughter: Dot (Ann is dead); Dot's sibling: none living → Ann dead → nobody
  assert.deepEqual(h.slice(4, 8), ['Bea', 'Bea', 'Dot', '-']);
  // a parent's letter: Abe, son of Ann (her death doesn't matter); the crown's aunt or uncle: Dot's parent is the founder → nobody; most children: Abe (Ann is dead); outside: Abe
  assert.deepEqual(h.slice(8), ['Abe', '-', 'Abe', 'Abe']);
  // after Dan steps out: youngest is Dan; Dot is childless but Bea is elder; the letter still finds Abe
  const d = G.edit(L, L.d, 6, -1), h2 = names(L, G.heirs(L, d, 6));
  assert.deepEqual([h2[1], h2[4], h2[8]], ['Dan', 'Bea', 'Abe']);
});

test('dog, sword, and those the laws pass over', () => {
  const L = tree(['F/m/0/x', 'A/f/1', 'B/m/2/t', 'C/f/2/t', 'D/m/1/a', 'E/f/1/b', 'Q/m/2/o'], ['crown:eldest', 'dog:dog', 'sword:sword', 'curse:grand']);
  L.dog0 = 5; L.sw0 = 0;
  assert.deepEqual(names(L, G.heirs(L, L.d, -1)), ['A', 'E', 'F', 'B']);
  const d = G.edit(L, L.d, 6, -1);                                     // Q steps out
  assert.deepEqual(names(L, G.heirs(L, d, 6)), ['A', 'Q', 'F', 'B']);
  const L2 = tree(['F/m/0/x', 'A/f/1/x', 'B/m/2/t', 'C/f/2/t', 'D/m/1/a', 'E/f/1/b', 'Q/m/1/o']);
  assert.deepEqual(names(L2, G.heirs(L2, L2.d, -1)), ['Q']);           // dead, twins, abdicated and base-born passed over
});

const levels = LV.levels.map((p, i) => Object.assign(G.unpack(p), { id: p.id, realm: p.r, no: p.no, ix: i }));
test('112 pages in 8 realms, 14 each, numbered in order', () => {
  assert.equal(levels.length, 112);
  G.REALMS.forEach((R, r) => { const ls = levels.filter(L => L.realm === r); assert.equal(ls.length, 14, R.name); ls.forEach((L, i) => { assert.equal(L.no, i + 1); assert.equal(L.id, R.id + (i + 1)); }); });
  assert.equal(new Set(levels.map(L => L.id)).size, 112);
});

test('every page: a sound roll, unique names, heirs that exist, ink 1 to 6, not solved at the start', () => {
  levels.forEach(L => {
    assert(G.sound(L.d), L.id);
    assert.equal(new Set(L.rows.map(r => r.n)).size, L.rows.length, L.id + ' names');
    L.em.forEach(e => { assert(G.KINDS[e.k] && G.LAWS[e.law], L.id); assert(e.to > 0 && e.to < L.rows.length, L.id); });
    assert(L.ink >= 1 && L.ink <= 6 && L.min <= L.ink && L.kmin <= L.ink, L.id + ' ink');
    const h = G.heirs(L, L.d, -1);
    assert(!h.every((x, i) => x === L.em[i].to), L.id + ' already solved');
    (L.tie || []).forEach(t => assert(t[0] > 0 && t[1] > t[0] && t[1] < L.rows.length));
  });
});

test('every page is won by its stored way, played through the real rules (and by the crown-keeping way)', () => {
  levels.forEach(L => {
    const r = G.play(L, L.sol);
    assert(r.ok && r.heirs.every((x, i) => x === L.em[i].to), L.id);
    assert.equal(L.sol.length, L.min, L.id);
    if (L.king > 0) { const k = G.play(L, L.ksol, L.king); assert(k.ok && k.heirs.every((x, i) => x === L.em[i].to) && L.ksol.length === L.kmin, L.id + ' kept'); }
    if (L.alt) { const B = LV.levels[L.ix].solB.map(x => [Math.abs(x), x > 0 ? 1 : -1]), rb = G.play(L, B); assert(rb.ok && rb.heirs.every((x, i) => x === L.alt[1][i]), L.id + ' B'); assert(L.alt[0].every((x, i) => x === L.em[i].to)); }
  });
});

test('no page has a shorter way than its fewest', () => {
  let states = 0;
  levels.forEach(L => {
    if (L.min > 1) assert.equal(G.search(L, { ink: L.min - 1, goals: L.alt || undefined }), null, L.id + ' shorter');
    const X = G.explore(L, L.min, -1); states += X.nodes.size;
    if (L.king > 0 && L.kmin > 1) assert.equal(G.search(L, { ink: L.kmin - 1, king: L.king }), null, L.id + ' kept shorter');
  });
  console.log('     ' + states + ' trees looked at');
});

test('the pages grow: more rows and more ink as the realms go on', () => {
  const avg = r => { const ls = levels.filter(L => L.realm === r); return ls.reduce((a, L) => a + L.rows.length + L.min * 2, 0) / ls.length; };
  for (let r = 1; r < 8; r++) assert(avg(r) >= avg(0), G.REALMS[r].name);
  G.REALMS.forEach((R, r) => { const ls = levels.filter(L => L.realm === r); assert(ls[13].min >= ls[0].min && ls[13].rows.length > ls[0].rows.length, R.name); });
  assert(levels.filter(L => L.min >= 4).length >= 60);
});

test('the story: a request and an entry for every page, every name and placeholder there', () => {
  assert.equal(ST.realms.length, 8);
  let words = 0;
  const count = s => { words += String(s || '').split(/\s+/).filter(Boolean).length; };
  ST.realms.forEach(R => { assert(R.intro && R.intro.split(/\s+/).length <= 62, R.name); count(R.intro); });
  levels.forEach(L => {
    const s = ST.levels[L.id];
    assert(s && s.t && s.who && s.ask && (s.done || (s.doneA && s.doneB)), L.id);
    [s.ask, s.done, s.doneA, s.doneB, s.kept, s.moved, s.coach, s.coach2].forEach(x => {
      if (!x) return;
      count(x);
      (x.match(/\{(\w+)\}/g) || []).forEach(m => { const k = m.slice(1, -1); assert(k === 'king' || k === 'founder' || L.em.some(e => e.k === k), L.id + ' ' + m); if (k === 'king') assert(L.king > 0); });
    });
    assert(s.ask.split(/\s+/).length <= 62 && (s.done || s.doneA).split(/\s+/).length <= 62, L.id + ' too long');
    if (s.coach) assert(s.coach.length <= 80, L.id);
    // a name the request mentions as the one to move is on the page
    if (/Tap (\w+)’s row/.test(s.coach || '')) assert(L.rows.some(r => r.n === RegExp.$1), L.id);
  });
  Object.keys(ST.levels).forEach(id => assert(levels.some(L => L.id === id), 'story for a page that does not exist: ' + id));
  ['write', 'keep'].forEach(k => { assert(ST.endings[k].title && ST.endings[k].text); count(ST.endings[k].text); });
  assert(ST.endings.light && ST.endings.heavy && ST.margin.neat.length && ST.margin.messy.length);
  // the people the story names are where it says
  const has = (id, kind, name) => { const L = levels.find(x => x.id === id); return L.rows[kind === 'king' ? L.king : L.em.find(e => e.k === kind).to].n === name; };
  assert(has('quill1', 'crown', 'Hob') && has('quill4', 'crown', 'Hawise') && has('quill10', 'crown', 'Hob') && has('brine1', 'crown', 'Loveday') && has('brine12', 'crown', 'Jinny'));
  assert(has('quill5', 'king', 'Hawise') && has('brine13', 'king', 'Jinny') && levels.find(x => x.id === 'quill3').rows.some(r => r.n === 'Wat'));
  const last = levels[111]; assert(last.alt && last.rows[last.alt[0][3]].n === 'Pim' && last.rows[last.alt[1][1]].n === 'Pim');
  assert(!/Elara|Thorne|Blackwood|Raven|Evergreen|Whispering/.test(JSON.stringify(ST) + JSON.stringify(LV)));
  console.log('     ' + words + ' words of story');
});

test('dailies and the endless roll: the same for everybody, won within their ink', () => {
  const a = G.run(G.dailyGen('2026-12-29')), b = G.run(G.dailyGen('2026-12-29'));
  assert.deepEqual(G.pack(a), G.pack(b));
  ['2027-01-01', '2027-01-02', '2027-03-15'].forEach(day => { const L = G.run(G.dailyGen(day)); assert(L && L.min >= 3); const r = G.play(L, L.sol); assert(r.ok && r.heirs.every((x, i) => x === L.em[i].to)); assert.equal(G.search(L, { ink: L.min - 1 }), null); });
  for (let k = 1; k <= 6; k++) { const L = G.run(G.rollGen('endless:' + k, k % 8, Math.min(5, 1 + Math.floor(k / 2)))); assert(L, 'endless ' + k); assert(G.play(L, L.sol).ok); }
});

test('what is kept: the best of two devices, whichever comes first; nonsense is thrown out', () => {
  const a = G.clean({ at: 5, s: { quill1: 7, quill2: 1, bad: 3, 'x y': 1 }, b: { quill1: 1, quill2: 4 }, c: { quill1: 'kf' }, d: { '2026-12-28': 5, nope: 1 }, e: 3, end: 'keep' });
  const b = G.clean({ at: 9, s: { quill2: 4, quill3: 9 }, b: { quill2: 2 }, c: { quill2: 'm' }, d: { '2026-12-28': 4 }, e: 1 });
  const m = G.merge(a, b);
  assert.deepEqual(m, G.merge(b, a)); assert.deepEqual(G.merge(m, a), m);
  assert.equal(m.at, 9); assert.equal(m.s.quill2, 5); assert.equal(m.s.quill1, 7); assert(!m.s.quill3); assert.equal(m.b.quill2, 2); assert.equal(m.d['2026-12-28'], 4); assert.equal(m.e, 3); assert.equal(m.end, 'keep');
  [null, undefined, 7, 'x', [], { at: 'many', s: 'no', b: [1], c: 5, d: null }].forEach(x => { const c = G.clean(x); assert.equal(c.at, 1); assert.deepEqual(c.s, {}); });
  assert.equal(G.starsOf(7), 3); assert.equal(G.starsOf(5), 2); assert.equal(G.starsOf(1), 1);
});

test('a page packed and unpacked is the same page', () => {
  levels.slice(0, 30).forEach((L, i) => { const p = G.pack(L), q = G.unpack(p); assert.deepEqual(q.d, L.d); assert.deepEqual(q.em, L.em); assert.deepEqual(G.heirs(q, q.d, -1), G.heirs(L, L.d, -1)); void i; });
});

console.log(n + ' right (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
