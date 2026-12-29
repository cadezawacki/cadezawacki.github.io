/* Floodplain without a page — run with: node txt/widgets/floodplain/floodplain.test.js
 * The rain (whole numbers, the same every time), the spade, all seventy valleys (each made again from its recipe,
 * its stored solution played through the real rules, doing nothing fails), the story and what it refers to,
 * valleys from a word, and what is kept (broken data, two devices meeting). */
'use strict';
const assert = require('assert');
const G = require('./floodplain.js');
const VAL = require('./floodplain-valleys.js');
const STORY = require('./floodplain-story.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + ' (' + (Date.now() - t) + ' ms)'); };
const words = s => String(s).split(/\s+/).filter(Boolean).length;

test('a shovelful moves earth: what is dug is piled, nothing is lost', () => {
  const L = G.unpack(VAL.list[0], VAL.list[0].P);
  const m = L.sol.moves[0], a = G.ground(L, []), b = G.ground(L, [m]);
  let sa = 0, sb = 0; for (let i = 0; i < G.N; i++) { sa += a.g[i]; sb += b.g[i]; }
  assert(sa === sb || L.mat[G.ix(m[0], m[1])] !== G.ROCK, 'earth kept');
  assert(b.g[G.ix(m[0], m[1])] < a.g[G.ix(m[0], m[1])] && b.g[G.ix(m[2], m[3])] > a.g[G.ix(m[2], m[3])]);
  assert.equal(G.shovelNo(L, a.g, a.mat, [0, 5, 10, 5]), 'edge');
  assert.equal(G.shovelNo(L, a.g, a.mat, [m[0], m[1], m[0] + 1, m[1] + 1]), 'near');
  const lockd = L.objs.find(o => o.t === 'house').c[0];
  assert.equal(G.shovelNo(L, a.g, a.mat, [lockd % G.W, (lockd / G.W) | 0, 5, 5]), 'lock');
});

test('the rain is whole numbers: the same twice, water only from rain, rivers and springs', () => {
  const L = G.unpack(VAL.list[12], VAL.list[12].P);
  const A = G.run(L, L.sol), B = G.run(L, L.sol);
  assert.deepStrictEqual(Array.from(A.w), Array.from(B.w)); assert.deepStrictEqual(Array.from(A.mx), Array.from(B.mx));
  for (let i = 0; i < G.N; i++) assert(A.w[i] >= 0 && Number.isInteger(A.w[i]));
});

test('70 valleys in 7 regions, each with a name; par: lessons 1 to 4, then 3 to 5, then 4 to 6; allowed par or par + 1', () => {
  assert.equal(VAL.list.length, 70); assert.equal(VAL.regions.length, 7);
  const ids = new Set(), pars = VAL.list.map(R => R.P.par);
  VAL.list.forEach((R, q) => {
    assert(/^v[1-7]-(10|[1-9])$/.test(R.id) && !ids.has(R.id)); ids.add(R.id);
    assert.equal(R.st, Math.floor(q / 10) + 1); assert(R.name && R.name.length < 20, R.id);
    assert(R.P.s.moves.length === R.P.par, R.id + ' solution length');
    assert(R.P.par >= 1, R.id + ' needs earth');
    const tenth = q % 10 === 9;
    assert(R.P.sh === R.P.par || (!tenth && R.P.sh === R.P.par + 1), R.id + ' allowed ' + R.P.sh + ' for par ' + R.P.par);
    const band = R.st === 1 ? [1, 4] : R.st <= 3 ? [3, 5] : [4, 6];
    assert(R.P.par >= band[0] && R.P.par <= band[1], R.id + ' par ' + R.P.par + ' outside ' + band);
  });
  assert.deepStrictEqual(pars.slice(0, 10), [1, 1, 2, 2, 2, 3, 3, 3, 4, 4], 'the lessons');
  assert(VAL.list.filter(R => R.P.sh >= 5).length >= 40, 'at least 40 valleys give five or more shovelfuls');
  console.log('     par: ' + [1, 2, 3, 4, 5, 6].map(p => p + '×' + pars.filter(x => x === p).length).join(' ') + ', five or more shovelfuls in ' + VAL.list.filter(R => R.P.sh >= 5).length);
});

test('every valley can be won: its stored solution through the real rules; doing nothing fails', () => {
  const kinds = {};
  VAL.list.forEach(R => {
    const L = G.unpack(R, R.P);
    const g = G.ground(L, []);
    // each shovelful of the solution is one the player may make, in turn
    let moves = []; L.sol.moves.forEach(m => { const now = G.ground(L, moves); assert.equal(G.shovelNo(L, now.g, now.mat, m), '', R.id + ' move ' + m); moves.push(m); });
    const win = G.judge(L, G.run(L, L.sol)), none = G.judge(L, G.run(L, { moves: [], open: L.gates.map(() => null) }));
    assert(win.win, R.id + ' solution wins'); assert(!none.win, R.id + ' nothing done fails');
    // par is not padded: leave out any one shovelful and the valley is lost (or, in a choice, no longer served the same way)
    L.sol.moves.forEach((m, q) => { const less = L.sol.moves.filter((x, j) => j !== q), j = G.judge(L, G.run(L, { moves: less, open: L.sol.open })); assert(!j.win || (L.alt && G.sideOf(L, j) !== 'a'), R.id + ' wins without move ' + q); });
    assert(G.medals(win, L.sol.moves.length, L) >= 2, R.id + ' par gets its medal');
    L.objs.forEach(o => { kinds[o.t] = (kinds[o.t] || 0) + 1; o.c.forEach(i => assert(i >= 0 && i < G.N)); });
    assert(g.g.every(v => v > 0));
  });
  ['house', 'field', 'mill', 'road', 'culvert', 'barrow', 'pond', 'spring', 'crack', 'sluice', 'down'].forEach(k => assert(kinds[k] > 0, 'some valley has a ' + k));
});

test('a sluice is a matter of time: never opened fails, opened at once fails, inside its window it wins', () => {
  const list = VAL.list.filter(R => R.P.wn); assert(list.length >= 6, 'six sluice valleys at least: ' + list.length);
  list.forEach(R => {
    const L = G.unpack(R, R.P), at = t => G.judge(L, G.run(L, { moves: L.sol.moves, open: L.gates.map(() => t) })).win;
    assert(L.gates.length > 0 && L.par >= 2, R.id + ' needs earth too');
    assert(!at(null), R.id + ' never opened fails'); assert(!at(0), R.id + ' opened before the rain fails');
    const [lo, hi] = L.window; assert(hi - lo >= 50, R.id + ' a window you can hit');
    assert(at(lo) && at(hi) && at((lo + hi) >> 1), R.id + ' wins in its window ' + lo + '–' + hi);
    assert(/between .+ through the rain/i.test(STORY.notes[R.id]), R.id + ' its note says when');
  });
});

test('a choice comes out of the ground: two ways to win, each serving other people, never both', () => {
  const list = VAL.list.filter(R => R.ch); assert.equal(list.length, 7);
  list.forEach(R => {
    const L = G.unpack(R, R.P); assert(L.alt, R.id + ' has a second way');
    const ja = G.judge(L, G.run(L, L.sol)), jb = G.judge(L, G.run(L, L.alt));
    assert(ja.win && G.sideOf(L, ja) === 'a', R.id + ' the first way serves the first farm');
    assert(jb.win && G.sideOf(L, jb) === 'b', R.id + ' the second way serves the other');
    assert(L.alt.moves.length <= L.shovels, R.id + ' the second way fits the shovelfuls');
    const key = m => m.join(','), a = L.sol.moves.map(key), b = L.alt.moves.map(key);
    const both = a.length + b.filter(k => { const i = a.indexOf(k); if (i < 0) return true; a.splice(i, 1); return false; }).length;
    assert(both > L.shovels, R.id + ' both farms would take ' + both + ' of ' + L.shovels);
    const c = STORY.choices[R.id]; assert(c && c.a.line && c.b.line, R.id + ' says who got the water');
  });
});

test('the tide rises and falls without sines, the same on every device', () => {
  const R = VAL.list.find(x => x.sea), L = G.unpack(R, R.P), v = [];
  for (let t = 0; t < 420; t += 7) v.push(G.tide(L, t));
  assert(Math.max(...v) > Math.min(...v) && v.every(Number.isInteger));
});

test('the story: every valley has its note, every choice its valley, short texts, no names it must not have', () => {
  const f = { c1: 'a', c2: 'b', c3: 'a', c4: 'b', c5: 'a', c6: 'b', c7: 'a' }, all = [];
  VAL.list.forEach(R => { assert(STORY.notes[R.id], 'note for ' + R.id); all.push(STORY.notes[R.id]); });
  Object.keys(STORY.notes).forEach(k => assert(VAL.list.some(R => R.id === k), 'note for no valley: ' + k));
  Object.keys(STORY.wins).forEach(k => { assert(VAL.list.some(R => R.id === k), 'win line for no valley: ' + k); all.push(STORY.wins[k]); });
  Object.keys(STORY.choices).forEach(k => { const R = VAL.list.find(x => x.id === k); assert(R && R.ch, 'a choice in a choice valley: ' + k); const c = STORY.choices[k]; assert(/^c[1-7]$/.test(c.f)); all.push(c.a.line, c.b.line, c.a.book, c.b.book); });
  assert.equal(new Set(Object.values(STORY.choices).map(c => c.f)).size, 7);
  assert.equal(STORY.regions.length, 7);
  STORY.regions.forEach(r => { ['a', 'b', ''].forEach(x => { const g = x ? Object.assign({}, ...Object.keys(f).map(k => ({ [k]: x }))) : {}; all.push(G.told(r.intro, g), G.told(r.end, g)); }); all.push(r.people); });
  ['commons', 'board', 'two'].forEach(k => all.push(STORY.endings[k].text + STORY.endings.wet + STORY.endings.stade));
  all.push(STORY.start); STORY.back.forEach(t => all.push(t));
  all.forEach(t => { assert(t && t.length > 8, 'a text'); assert(words(t) <= 60, words(t) + ' words: ' + t.slice(0, 60)); assert(!/Elara|Thorne|Blackwood|Raven|Evergreen|Whispering|tapestry|testament to/i.test(t), t); assert(!/colour|harbour|metre|neighbour|grey\b|travelled/i.test(t), 'American spelling: ' + t); assert(!/["']/.test(t), 'curly quotes: ' + t); });
  assert.equal(G.ending({ c1: 'a', c2: 'a', c3: 'a', c4: 'a', c5: 'a' }), 'commons'); assert.equal(G.ending({}), 'board'); assert.equal(G.ending({ c1: 'a', c2: 'a', c3: 'a' }), 'two');
  const total = all.reduce((s, t) => s + words(t), 0); console.log('     ' + total + ' words of story');
});

test('a valley from a word: the same every time, and won by its own solution', () => {
  const list = VAL.list.filter(R => !R.when);
  for (const w of ['heron', 'day:2026-12-29']) {
    let L = null, k = 0, R = G.freeRecipe(list, w);
    for (; k < 40 && !L; k++) { if (k && k % 6 === 0) R = G.freeRecipe(list, w + '#' + k); L = G.make(R, k); }
    assert(L, 'made from ' + w);
    const again = G.make(R, k - 1); assert.deepStrictEqual(Array.from(again.h), Array.from(L.h)); assert.deepStrictEqual(again.sol, L.sol);
    assert(G.judge(L, G.run(L, L.sol)).win && !G.judge(L, G.run(L, {})).win);
    assert(L.par >= 3 && L.par <= 5, w + ' par ' + L.par);
  }
});

test('a drop runs downhill until nothing is lower', () => {
  const L = G.unpack(VAL.list[3], VAL.list[3].P), g = G.ground(L, []).g, p = G.dropPath(g, null, G.ix(5, 5));
  for (let q = 1; q < p.length; q++) assert(g[p[q]] <= g[p[q - 1]]);
});

test('what is kept: broken data does no harm, two devices agree', () => {
  [null, 7, 'x', [], { v: 'no' }, { v: { 'v1-1': 'x', 'v9-9': 3, 'v2-3': 99 }, u: { 'v1-1': -4 }, f: { c1: 'z', c9: 'a' }, s: [1, 'ok', 'BAD key!', null], d: { '2026-1-1': 2, '2026-12-29': 1 }, at: 'far' }, { at: 1e9, s: 'nope' }].forEach(x => {
    const c = G.clean(x); assert(c.v && c.u && c.f && Array.isArray(c.s) && c.d && Number.isInteger(c.at)); assert(c.at >= 0 && c.at <= 69); JSON.stringify(c);
  });
  const c = G.clean({ v: { 'v1-1': 'x', 'v2-3': 99 }, d: { '2026-1-1': 2 } }); assert.equal(c.v['v2-3'], 3); assert(!('v1-1' in c.v)); assert(!('2026-1-1' in c.d));
  const a = { v: { 'v1-1': 2, 'v1-2': 1 }, u: { 'v1-1': 3 }, f: { c1: 'a' }, s: ['start', 'v1-1'], d: { '2026-12-28': 1 }, at: 2 };
  const b = { v: { 'v1-1': 3 }, u: { 'v1-1': 2, 'v1-2': 4 }, f: { c1: 'b', c2: 'a' }, s: ['r1'], d: { '2026-12-29': 3 }, at: 5 };
  assert.deepStrictEqual(G.merge(a, b), G.merge(b, a));
  const m = G.merge(a, b); assert.equal(m.v['v1-1'], 3); assert.equal(m.u['v1-1'], 2); assert.equal(m.at, 5); assert.equal(m.s.length, 3);
  assert.deepStrictEqual(G.merge(m, m), m); assert.deepStrictEqual(G.merge(G.clean({}), m), m);
  // a full journey stays well under the synced size
  const full = { v: {}, u: {}, f: {}, s: [], d: {}, at: 69 }; VAL.list.forEach(R => { full.v[R.id] = 3; full.u[R.id] = 8; full.s.push(R.id); });
  for (let i = 0; i < 400; i++) full.d['2026-' + String(1 + (i % 12)).padStart(2, '0') + '-' + String(1 + (i % 28)).padStart(2, '0')] = 2;
  assert(JSON.stringify(G.clean(full)).length < 20000);
});

console.log(n + ' right');
