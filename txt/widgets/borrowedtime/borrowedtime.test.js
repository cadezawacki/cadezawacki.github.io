/* Borrowed Time without a page — run with: node txt/widgets/borrowedtime/borrowedtime.test.js
 * Relics and their turns, the sites, prices, the order on the track, cracks, the track's things, what a player can know,
 * every dig won by a player who knows where things lie, a careless player losing the later ones, robots that always
 * finish, saved games played back, and old or broken kept data made sound. */
'use strict';
const assert = require('assert');
const G = require('./borrowedtime.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 1500 ? ' (' + ((Date.now() - t) / 1000).toFixed(1) + 's)' : '')); };
const play = (S, you, guard) => { guard = guard || 400; while (!S.over && guard-- > 0) { const pi = G.current(S), m = S.P[pi].hum ? you(S, pi) : G.think(S, pi); assert(G.act(S, m[0], m[1]), 'a legal dig'); } assert(S.over, 'the dig ends'); return S; };
const careless = (S, pi) => { let b = -1, bc = 99; for (let i = 0; i < S.n; i++) { if (!G.diggable(S, i)) continue; const c = G.price(S, pi, i, 0); if (c < bc) { bc = c; b = i; } } return [b, 0]; };
const smart = (S, pi) => G.think(S, pi, { ch: '', lvl: 2 });
// a small site with its relic where the test wants it
function tiny(kind, rot, x, y, o, li) {
  const S = G.build(G.LEVELS[li || 0], 'tiny', o);
  S.water.fill(0); S.D = G.paths(S); S.tk = [];
  S.R = []; S.pc.fill(null);
  const cells = G.lay(kind, rot, x, y, S.w); S.R.push({ kind, rot, x, y, cells, junk: false }); cells.forEach((c, k) => { S.pc[c] = { r: 0, k }; });
  S.soil.fill(1);
  for (let i = 0; i < S.n; i++) { let d = 9; cells.forEach(c => { d = Math.min(d, G.cheb(S, i, c)); }); S.sh[i] = S.pc[i] ? 0 : d <= 3 ? 4 - d : 0; }
  return S;
}

test('every relic turns four ways and keeps its pieces', () => {
  for (const k of Object.keys(G.RELICS)) {
    const cells = G.cellsOf(k);
    for (let r = 0; r < 4; r++) {
      const sz = G.sizeOf(k, r), seen = new Set();
      cells.forEach(c => { const t = G.turnCell(k, r, c[0], c[1]); assert(t[0] >= 0 && t[1] >= 0 && t[0] < sz[0] && t[1] < sz[1], k + ' ' + r); seen.add(t.join()); });
      assert.equal(seen.size, cells.length);
    }
  }
});

test('every dig, daily and run dig builds the same from the same seed, nothing overlaps, nothing under water', () => {
  const specs = G.LEVELS.map((s, i) => [s, 'L' + (i + 1)]).concat([0, 2, 5, 9, 14].map(k => [G.freeSpec('t', k), 'f' + k]), [[G.dailySpec('2026-12-29'), 'd']]);
  for (const [spec, id] of specs) for (let a = 0; a < 8; a++) {
    const S = G.build(spec, id + ':' + a), T = G.build(spec, id + ':' + a);
    assert.deepEqual(S, T);
    const used = new Set();
    S.R.forEach(q => q.cells.forEach(c => { assert(!used.has(c), 'overlap in ' + id); used.add(c); assert(!S.water[c], 'under water in ' + id); }));
    assert.equal(S.R.filter(q => !q.junk).length, spec.rel.length, id);
    assert.equal(S.R.filter(q => q.junk).length, (spec.junk || []).length, id);
    for (let i = 0; i < S.n; i++) if (!S.water[i]) assert(S.D[S.n][i] > 0, 'every tile can be reached in ' + id);
    if (spec.river) assert(S.water.some(w => w === 2), 'a bridge');
  }
});

test('the price: the walk, the ground, care, rain, the mule, the lamp, relaxed rivals', () => {
  const S = tiny('shield', 0, 0, 0), you = S.P[0];
  const bottom = (S.h - 1) * S.w + (S.w >> 1), top = S.w >> 1;
  assert.equal(G.price(S, 0, bottom, false), 1, 'next to the camp: the ground alone');
  assert.equal(G.price(S, 0, top, false), 1 + ((S.h - 1) >> 1), 'far: half an hour a step after the first');
  assert.equal(G.price(S, 0, top, true), 2 + ((S.h - 1) >> 1), 'care: one more');
  S.soil[top] = 3; assert.equal(G.price(S, 0, top, false), 3 + ((S.h - 1) >> 1), 'rock: three');
  you.tok = { mule: 1 }; assert.equal(G.price(S, 0, top, false), 3, 'a mule: no walk');
  you.tok = { rain: 1 }; assert.equal(G.price(S, 0, bottom, false), 3, 'rain: two more');
  you.tok = { lamp: 1 }; assert.equal(G.price(S, 0, bottom, true), 1, 'a lamp: care for free');
  you.tok = {};
  S.lvl = 0; assert.equal(G.price(S, 1, bottom, false), 2, 'a relaxed rival dawdles'); S.lvl = 1; assert.equal(G.price(S, 1, bottom, false), 1);
  S.dug[bottom] = 1; assert.equal(G.price(S, 0, bottom, false), -1, 'a lifted tile is no dig');
});

test('whoever has spent the fewest hours goes; a tie: whoever got there last', () => {
  const S = tiny('shield', 0, 0, 0);
  assert.equal(G.current(S), 0, 'you go first');
  const bottom = (S.h - 1) * S.w + (S.w >> 1);
  G.act(S, bottom, false); assert.equal(S.P[0].t, 1);
  assert.equal(G.current(S), 1, 'then Meg');
  G.act(S, bottom - 1, false); assert.equal(S.P[1].t, 1);
  assert.equal(G.current(S), 1, 'a tie: the last to arrive goes again');
  assert.equal(G.nextAfter(S, 1, 0), 1); assert.equal(G.nextAfter(S, 1, 3), 0);
});

test('a quick dig cracks a piece (1 point), a careful one keeps it whole (3); the relic out ends the dig', () => {
  const S = tiny('sword', 0, 0, 0); S.P[1].t = 50;    // Meg far behind: you dig alone
  G.act(S, 0, false); assert.equal(S.P[0].pts, 1); assert.equal(S.cr[0], 1);
  G.act(S, 1, true); assert.equal(S.P[0].pts, 4); assert.equal(S.cr[1], 0); assert.equal(S.P[0].whole, 1);
  G.act(S, 2, true); assert(!S.over);
  G.act(S, 3, false); assert(S.over); assert.equal(S.P[0].pts, 8);
  assert.equal(G.stars(S, 0), 3, 'all the points');
  S.P[1].pts = 3; assert.equal(G.stars(S, 0), 2, 'three quarters of two players needs 75%: 8 of 11 is less');
  S.P[1].pts = 5; assert.equal(G.stars(S, 0), 1, 'the most'); S.P[1].pts = 9; assert.equal(G.stars(S, 0), 0, 'Meg has more');
});

test('the end of the day: whoever reaches it is done; the dig ends when everybody has', () => {
  const S = G.build(G.LEVELS[3], 'L4:0');
  assert.equal(S.end, 18);
  S.P[0].t = 18; assert.equal(G.current(S), 1, 'you are done, Dobbs goes');
  S.P[1].t = 17; const pi = G.current(S); assert.equal(pi, 1);
  const i = S.dug.findIndex((d, j) => G.diggable(S, j)); G.act(S, i, false);
  assert(S.over, 'everybody reached the end');
});

test('what lies on the track goes to the first who passes it; a telegram tells of a piece', () => {
  const S = tiny('sword', 0, 0, 0);
  S.tk = [{ h: 1, k: 'mule', by: -1 }, { h: 2, k: 'tele', by: -1 }, { h: 3, k: 'rain', by: -1 }];
  const bottom = (S.h - 1) * S.w + (S.w >> 1);
  const e = G.act(S, bottom, true);   // 2 hours: passes 1 and 2
  assert.deepEqual(e.took, ['mule', 'tele']); assert.equal(S.P[0].tok.mule, 1); assert(e.tele >= 0 && S.pc[e.tele]); assert.deepEqual(S.P[0].know, [e.tele]);
  assert.equal(S.tk[0].by, 0); assert.equal(S.tk[2].by, -1);
  const B = G.beliefs(S, 0); assert.equal(B[e.tele], 1, 'what a telegram tells is certain');
});

test('a lifted piece shows where the rest lies; shards rule out what is too near or too far', () => {
  const S = tiny('amphora', 0, 0, 0, {}, 10);
  const B0 = G.beliefs(S, 0); assert(B0.every(v => v >= 0 && v <= 1));
  // a hole with no shards at the far corner: nothing within three of it
  const far = S.n - 1; assert.equal(S.sh[far], 0); S.dug[far] = 2;
  const B1 = G.beliefs(S, 0); for (let i = 0; i < S.n; i++) if (G.cheb(S, i, far) <= 3 && !S.dug[i]) assert.equal(B1[i], 0, 'no shards: no piece near ' + i);
  S.dug[S.R[0].cells[0]] = 2;
  const B2 = G.beliefs(S, 0); S.R[0].cells.slice(1).forEach(c => assert.equal(B2[c], 1));
  assert.equal(B2.filter(v => v === 1).length, 5);
});

test('fog: one reads only the shards of one’s own holes', () => {
  const S = tiny('shield', 0, 0, 0); S.fog = 1;
  const far = S.n - 1; S.dug[far] = 2;    // Meg's hole
  const mine = G.beliefs(S, 0), hers = G.beliefs(S, 1);
  assert(hers.some((v, i) => v !== mine[i]), 'Meg knows more than you');
});

// a search for a winning line through the real rules: at each turn of yours, the pieces (careful or quick) and the cheapest tile
const clone = S => Object.assign({}, S, { P: S.P.map(p => Object.assign({}, p, { tok: Object.assign({}, p.tok), know: p.know.slice() })), tk: S.tk.map(k => Object.assign({}, k)), dug: S.dug.slice(), cr: S.cr.slice(), log: S.log.slice() });
function solve(S0, limit) {
  let nodes = 0;
  const run = S => { while (!S.over && !S.P[G.current(S)].hum) { const pi = G.current(S), m = G.think(S, pi); G.act(S, m[0], m[1]); } return S; };
  function dfs(S) {
    if (S.over) return G.stars(S, 0) ? S : null;
    if (++nodes > limit) return null;
    const opts = [];
    for (let i = 0; i < S.n; i++) if (G.diggable(S, i) && S.pc[i] && !S.R[S.pc[i].r].junk) { opts.push([i, 1, 3 / G.price(S, 0, i, 1)]); opts.push([i, 0, 1 / G.price(S, 0, i, 0)]); }
    opts.sort((a, b) => b[2] - a[2]);
    const list = opts.slice(0, 4); list.push(careless(S, 0).concat([0]));
    for (const m of list) { const T = clone(S); G.act(T, m[0], !!m[1]); const r = dfs(run(T)); if (r) return r; }
    return null;
  }
  return dfs(run(clone(S0)));
}

test('every dig can be won: a winning line is found through the real rules, at its first try and its next ones', () => {
  G.LEVELS.forEach((spec, li) => {
    for (let a = 0; a < 3; a++) {
      const S = G.build(spec, 'L' + (li + 1) + ':' + a), W = solve(S, 4000);
      assert(W, 'dig ' + (li + 1) + ', try ' + a + ': no winning line');
      const R = G.replay(spec, 'L' + (li + 1) + ':' + a, {}, W.log); assert(R.over && G.stars(R, 0), 'the line plays back');
    }
  });
});

test('a careless player (always the cheapest tile, never careful) loses the later digs', () => {
  let won = 0, games = 0;
  for (let li = 9; li < G.LEVELS.length; li++) for (let a = 0; a < 4; a++) { const S = play(G.build(G.LEVELS[li], 'L' + (li + 1) + ':' + a), careless); games++; if (G.stars(S, 0)) won++; }
  assert(won / games < 0.1, 'careless won ' + won + ' of ' + games);
  let sw = 0; for (let li = 9; li < G.LEVELS.length; li++) for (let a = 0; a < 4; a++) { const S = play(G.build(G.LEVELS[li], 'L' + (li + 1) + ':' + a), smart); if (G.stars(S, 0)) sw++; }
  assert(sw > won * 3, 'thinking wins more: ' + sw + ' against ' + won);
});

test('difficulty bites: relaxed rivals are beaten more often than sharp ones', () => {
  const rate = lvl => { let w = 0; for (let li = 3; li < 20; li++) for (let a = 0; a < 3; a++) if (G.stars(play(G.build(G.LEVELS[li], 'L' + (li + 1) + ':' + a, { lvl }), smart), 0)) w++; return w; };
  const r0 = rate(0), r2 = rate(2); assert(r0 > r2 + 8, 'relaxed ' + r0 + ', sharp ' + r2);
});

test('300 robot digs of the run and the daily always end, the first dig of a level within a minute of play', () => {
  for (let k = 0; k < 300; k++) {
    const spec = k % 10 === 0 ? G.dailySpec('2026-01-' + K2(1 + k % 28)) : G.freeSpec('r' + k, k % 12), S = G.build(spec, 'r' + k, { lvl: k % 3 });
    play(S, (S2, pi) => G.think(S2, pi), 600);
    assert(S.P.every(p => p.t < 200));
  }
  const S = G.build(G.LEVELS[0], 'L1:0'); play(S, smart); assert(S.P[0].digs <= 8, 'dig 1 is short');
  function K2(v) { return v < 10 ? '0' + v : '' + v; }
});

test('two at one device: two people, no rivals, they take turns by the track', () => {
  const S = G.build(G.freeSpec('x', 1), 'two', { two: 1 });
  assert.equal(S.P.length, 2); assert(S.P.every(p => p.hum));
  assert.equal(G.rivals(S).length, 0);
});

test('a saved dig plays back the same; a wrong move is refused', () => {
  const spec = G.LEVELS[11], S = play(G.build(spec, 'L12:3'), smart);
  const R = G.replay(spec, 'L12:3', {}, S.log);
  assert.deepEqual(R.P, S.P); assert.deepEqual(R.dug, S.dug);
  assert.throws(() => G.replay(spec, 'L12:3', {}, [[1, 0, 0]]));
  assert.throws(() => G.replay(spec, 'L12:3', {}, [[0, 9999, 0]]));
});

test('kept data: the old version, broken values and nothing at all become a sound state; two devices meet', () => {
  const old = { ex: { q1: 3, q2: 2, b7: 1 }, best: { q1: 22 }, cab: { 'r-q1': 1, 'f-quarry-pot': 2, mask: 2 }, kit: ['brush'], pick: ['brush'], end: { a: 1 }, seen: { q1: 1 }, d: { '2026-12-28': 14, bad: 3 }, st: { games: 9, wins: 4, brush: 3, dig: 40 } };
  const c = G.clean(old);
  assert.deepEqual(c.ex, {}, 'the old expeditions are gone'); assert.deepEqual(c.cab, { mask: 2 }); assert.deepEqual(c.d, { '2026-12-28': 14 });
  assert.deepEqual(c.st, { games: 9, wins: 4 }); assert.equal(c.run, 0);
  [null, undefined, 7, 'x', [], { ex: 'no', best: [1], cab: null, d: { '2026-01-01': 'NaN' }, st: { games: -4 }, run: 'lots' }, { ex: { l1: 9, l2: -1, l31: 3, l0: 2 } }].forEach(x => {
    const s = G.clean(x); assert.deepEqual(Object.keys(s).sort(), ['best', 'cab', 'd', 'ex', 'run', 'st']); assert(s.st.games >= 0);
  });
  assert.deepEqual(G.clean({ ex: { l1: 9, l2: -1, l31: 3 } }).ex, { l1: 3 });
  const a = G.clean({ ex: { l1: 2, l2: 1 }, best: { l1: 8 }, run: 3, d: { '2026-12-01': 5 } }), b = G.clean({ ex: { l1: 3 }, best: { l1: 6, l3: 2 }, run: 1, st: { games: 4, wins: 1 } });
  assert.deepEqual(G.merge(a, b), G.merge(b, a)); assert.equal(G.merge(a, b).ex.l1, 3); assert.equal(G.merge(a, b).run, 3);
  assert.equal(G.reach(G.clean({})), 1); assert.equal(G.reach(G.clean({ ex: { l1: 1, l2: 1 } })), 3); assert.equal(G.reach(G.clean({ ex: { l30: 1 } })), 30);
});

console.log(n + ' right');
