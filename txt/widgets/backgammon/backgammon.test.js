/* Backgammon without a page — run with: node txt/widgets/backgammon/backgammon.test.js
 * Legal plays against a slow, plain second generator on thousands of random positions (the bar, bearing
 * off, both dice, the larger die, doubles), known cases, whole random games, gammons and backgammons,
 * the look-ahead, the computer (only legal plays, the levels in quick matches) and what is kept. */
'use strict';
const assert = require('assert');
const G = require('./backgammon.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 1500 ? '  (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)' : '')); };

// ---- the plain generator: one board of 26 places seen from white, + for white, - for black;
// white moves from 24 down to 1 and off at 0, its bar is place 25; black's bar is held apart
function plainEnds(a, b, d1, d2) {
  // board[i] for i = 1…24 from a's side: a's checkers positive, b's negative
  const board = Array(25).fill(0);
  for (let i = 1; i <= 24; i++) { if (a[i]) board[i] = a[i]; if (b[25 - i]) board[i] = -b[25 - i]; }
  const st = { board, bar: a[25], off: a[0], hisBar: b[25], hisOff: b[0] };
  const allHome = s => s.bar === 0 && s.board.slice(7).every(v => v <= 0);
  const can = (s, from, d) => {
    if (from === 25) { if (!s.bar) return null; const to = 25 - d; return s.board[to] < -1 ? null : to; }
    if (s.bar || s.board[from] <= 0) return null;
    const to = from - d;
    if (to > 0) return s.board[to] < -1 ? null : to;
    if (!allHome(s)) return null;
    if (to === 0) return 0;
    for (let k = from + 1; k <= 6; k++) if (s.board[k] > 0) return null;
    return 0;
  };
  const go = (s, from, to) => {
    const t = { board: s.board.slice(), bar: s.bar, off: s.off, hisBar: s.hisBar, hisOff: s.hisOff };
    if (from === 25) t.bar--; else t.board[from]--;
    if (to === 0) t.off++;
    else { if (t.board[to] === -1) { t.board[to] = 0; t.hisBar++; } t.board[to]++; }
    return t;
  };
  const code = s => s.board.join(',') + '/' + s.bar + '/' + s.off + '/' + s.hisBar;
  const orders = d1 === d2 ? [[d1, d1, d1, d1]] : [[d1, d2], [d2, d1]];
  const ends = [];                // [code, dice used, first die]
  for (const order of orders) {
    const walk = (s, i, first) => {
      let any = false;
      if (i < order.length) for (const from of [25].concat(Array.from({ length: 24 }, (x, k) => 24 - k))) { const to = can(s, from, order[i]); if (to === null) continue; any = true; walk(go(s, from, to), i + 1, i ? first : order[i]); }
      if (!any) ends.push([code(s), i, first]);
    };
    walk(st, 0, 0);
  }
  const most = Math.max(...ends.map(e => e[1]));
  let ok = ends.filter(e => e[1] === most);
  if (most === 1 && d1 !== d2 && ok.some(e => e[2] === Math.max(d1, d2))) ok = ok.filter(e => e[2] === Math.max(d1, d2));
  return { most, set: new Set(most ? ok.map(e => e[0]) : []) };
}
const codeOf = (a, b) => { const board = Array(25).fill(0); for (let i = 1; i <= 24; i++) { if (a[i]) board[i] = a[i]; if (b[25 - i]) board[i] = -b[25 - i]; } return board.join(',') + '/' + a[25] + '/' + a[0] + '/' + b[25]; };
// a random sound position: 15 each, somewhere on the board, the bar or off
function randomPos(r, homey) {
  const a = Array(26).fill(0), b = Array(26).fill(0);
  for (let k = 0; k < 15; k++) { let i; do { i = homey && r() < 0.97 ? r.int(7) : r.int(26); } while (i >= 1 && i <= 24 && b[25 - i]); a[i]++; }
  for (let k = 0; k < 15; k++) { let i; do { i = r() < 0.15 ? 0 : r.int(26); } while (i >= 1 && i <= 24 && a[25 - i]); b[i]++; }
  return [a, b];
}
function randomGame(r, turns) {
  const p = [G.START.slice(), G.START.slice()]; let t = 0;
  for (let i = 0; i < turns; i++) { const l = G.distinct(p[t], p[1 - t], 1 + r.int(6), 1 + r.int(6)); if (l.length) { const x = r.pick(l); p[t] = x.a; p[1 - t] = x.b; } if (p[t][0] === 15) break; t = 1 - t; }
  return p;
}

test('known cases: the start, the bar, a blocked bar, the larger die, bearing off with a larger die', () => {
  const S = G.START;
  assert.equal(G.distinct(S, S, 3, 1).length, 16); assert(G.distinct(S, S, 3, 1).some(x => x.a[5] === 2 && x.a[8] === 2 && x.a[6] === 4));   // making the 5 point
  // on the bar against a closed board: nothing at all
  const a = Array(26).fill(0), b = Array(26).fill(0); a[25] = 1; a[6] = 14; for (let i = 1; i <= 6; i++) b[i] = 2; b[13] = 3;
  assert.deepEqual(G.plays(a, b, 6, 3), []);
  // one point open (b's 4 = a's 21): only that die comes in, then the other die may be played by any checker
  b[4] = 0; b[13] = 5;
  const p = G.plays(a, b, 4, 2); assert(p.length && p.every(q => q[0][0] === 25 && q[0][1] === 21 && q.length === 2));
  // nothing, one die, the only order that uses both
  const f = Array(26).fill(0), g = Array(26).fill(0); f[13] = 1; f[0] = 14; g[25 - 7] = 2; g[25 - 12] = 2; g[0] = 11;    // 13−6 = 7 and 13−1 = 12 both blocked
  assert.deepEqual(G.plays(f, g, 6, 1), []);
  const h = Array(26).fill(0), m = Array(26).fill(0); h[10] = 1; h[0] = 14; m[25 - 9] = 2; m[25 - 4] = 2; m[0] = 11;      // 10−1 = 9 and 10−6 = 4 both blocked
  assert.deepEqual(G.plays(h, m, 6, 1), []);
  const x = Array(26).fill(0), y = Array(26).fill(0); x[9] = 1; x[0] = 14; y[25 - 3] = 2; y[25 - 4] = 2; y[0] = 11;      // 9−6 = 3 blocked, 9−5 = 4 blocked: 5–6 can't move; 9−1 = 8 then 8−6 = 2 ok
  assert.deepEqual(G.plays(x, y, 6, 1).map(q => q.map(s => s.slice(0, 2))), [[[9, 8], [8, 2]]]);
  const u = Array(26).fill(0), v = Array(26).fill(0); u[20] = 1; u[0] = 14; v[25 - 14] = 2; v[25 - 18] = 2; v[25 - 15] = 2; v[0] = 9;   // 20−6 = 14 and 20−2 = 18 both blocked
  assert.deepEqual(G.plays(u, v, 6, 2), []);
  const w = Array(26).fill(0), z = Array(26).fill(0); w[20] = 1; w[0] = 14; z[25 - 18] = 2; z[25 - 9] = 2; z[0] = 11;    // 6: 20→14, then 2: 14→12 ok; 2: 20→18 blocked
  assert.deepEqual(G.plays(w, z, 6, 2).map(q => q.map(s => s.slice(0, 2))), [[[20, 14], [14, 12]]]);
  const k1 = Array(26).fill(0), k2 = Array(26).fill(0); k1[20] = 1; k1[0] = 14; k2[25 - 12] = 2; k2[25 - 14] = 2; k2[0] = 11;  // 20→14 blocked, 20→18 then 18→12 blocked: only the 2 can be played
  assert.deepEqual(G.plays(k1, k2, 6, 2).map(q => q.map(s => s.slice(0, 2))), [[[20, 18]]]);
  const j1 = Array(26).fill(0), j2 = Array(26).fill(0); j1[20] = 1; j1[0] = 14; j2[25 - 12] = 2; j2[25 - 17] = 2; j2[0] = 11;  // either die alone, never both: the larger one
  assert.deepEqual(G.plays(j1, j2, 3, 5).map(q => q.map(s => s.slice(0, 3))), [[[20, 15, 5]]]);
  // bearing off: a 6 from the 4 point when nothing is higher; not from the 2 while the 4 is taken
  const o = Array(26).fill(0), ob = Array(26).fill(0); o[4] = 1; o[2] = 1; o[0] = 13; ob[0] = 15;
  assert(G.plays(o, ob, 6, 5).some(q => q[0][0] === 4 && q[0][1] === 0));
  assert(!G.plays(o, ob, 6, 5).some(q => q[0][0] === 2 && q[0][1] === 0));
  assert.equal(G.target(o, ob, 2, 6), -1); assert.equal(G.target(o, ob, 4, 6), 0);
  // not before all are home
  const hh = G.START.slice(); assert.equal(G.target(hh, G.START, 6, 6), -1);
});

test('legal plays: the same end positions as a plain generator, 2000 random positions and rolls', () => {
  const r = K.rng('legal');
  let none = 0, single = 0, bar = 0, off = 0;
  for (let k = 0; k < 2000; k++) {
    const [a, b] = k % 2 === 0 ? randomPos(r, k % 4 === 0) : (() => { const p = randomGame(r, r.int(70)); const t = r.int(2); return [p[t], p[1 - t]]; })();
    if (a[0] === 15 || b[0] === 15) continue;
    const d1 = 1 + r.int(6), d2 = 1 + r.int(6), want = plainEnds(a, b, d1, d2), got = G.plays(a, b, d1, d2);
    const ends = new Set(got.map(q => { const [x, y] = G.after(a, b, q); return codeOf(x, y); }));
    assert.deepEqual([...ends].sort(), [...want.set].sort(), 'position ' + k + ' ' + a + ' | ' + b + ' roll ' + d1 + d2);
    assert(got.every(q => q.length === want.most));
    // each play, step by step, is made of single legal steps
    for (const q of got.slice(0, 20)) { const x = a.slice(), y = b.slice(); for (const s of q) { assert.equal(G.target(x, y, s[0], s[2]), s[1]); G.step(x, y, s[0], s[1]); } assert.equal(x.reduce((s, v) => s + v, 0), 15); assert.equal(y.reduce((s, v) => s + v, 0), 15); }
    if (!got.length) none++; if (want.most === 1 && d1 !== d2) single++; if (a[25]) bar++; if (G.home(a)) off++;
  }
  console.log('     with no play ' + none + ', one die only ' + single + ', from the bar ' + bar + ', bearing off ' + off);
  assert(none > 20 && single > 20 && bar > 200 && off > 150);
});

test('150 random games: 15 checkers each always, never two colors on a point, pips only go down for the mover, an end', () => {
  for (let g = 0; g < 150; g++) {
    const r = K.rng('game' + g), p = [G.START.slice(), G.START.slice()]; let t = 0, turns = 0;
    for (;;) {
      const d1 = 1 + r.int(6), d2 = 1 + r.int(6), l = G.distinct(p[t], p[1 - t], d1, d2), before = G.pips(p[t]);
      if (l.length) { const x = r.pick(l); p[t] = x.a; p[1 - t] = x.b; }
      for (const s of p) { assert.equal(s.reduce((x, v) => x + v, 0), 15); assert(s.every(v => v >= 0)); }
      for (let i = 1; i <= 24; i++) assert(!(p[0][i] && p[1][25 - i]));
      assert(G.pips(p[t]) <= before);
      if (l.length) { const used = d1 === d2 ? l[0].play.length * d1 : l[0].play.reduce((s, q) => s + q[2], 0); assert(before - G.pips(p[t]) <= used); }
      if (p[t][0] === 15) { assert(G.worth(p[t], p[1 - t]) >= 1); break; }
      t = 1 - t; assert(++turns < 3000);
    }
  }
});

test('a single game, a gammon, a backgammon', () => {
  const a = Array(26).fill(0); a[0] = 15;
  const b = Array(26).fill(0); b[0] = 3; b[10] = 12; assert.equal(G.worth(a, b), 1);
  const c = Array(26).fill(0); c[10] = 15; assert.equal(G.worth(a, c), 2);
  const d = Array(26).fill(0); d[10] = 14; d[20] = 1; assert.equal(G.worth(a, d), 3);      // in the winner's home
  const e = Array(26).fill(0); e[10] = 14; e[25] = 1; assert.equal(G.worth(a, e), 3);      // on the bar
  const f = Array(26).fill(0); f[0] = 14; f[1] = 1; assert.equal(G.worth(f, c), 0);
});

test('the look-ahead finds the same best answer as listing every play, 500 positions', () => {
  const r = K.rng('best');
  for (let k = 0; k < 500; k++) {
    const p = randomGame(r, r.int(60)), t = r.int(2), a = p[t], b = p[1 - t];
    if (a[0] === 15 || b[0] === 15) continue;
    const d1 = 1 + r.int(6), d2 = 1 + r.int(6), l = G.distinct(a, b, d1, d2), want = l.length ? Math.max(...l.map(x => G.evaluate(x.a, x.b))) : null;
    assert.equal(G.bestOf(a, b, d1, d2), want);
  }
});

test('hit chances: direct, combined, blocked, from the bar', () => {
  const a = Array(26).fill(0), b = Array(26).fill(0);
  a[10] = 1; a[6] = 14; b[25 - 4] = 1; b[0] = 14;        // b's checker on a's 4: six away from the blot
  assert.equal(G.shots(a, b).n, 16);                     // any 6 (11), 5–1, 4–2, 3–3 (2+2+1); 2–2 would land on the 6 point
  a[6] = 2; a[5] = 2; a[7] = 2; a[8] = 2; a[9] = 2; a[0] = 4;   // everything in between taken: only the direct 6s
  assert.equal(G.shots(a, b).n, 11);
  const c = Array(26).fill(0), d = Array(26).fill(0); c[3] = 1; c[0] = 14; d[25] = 1; d[0] = 14;   // from the bar: any 3, 2–1, 1–1
  assert.equal(G.shots(c, d).n, 11 + 2 + 1);
});

// quick matches: each level against the one below; every dice stream twice with the sides swapped
function match(hi, lo, games) {
  let ph = 0, pl = 0, wh = 0;
  for (let g = 0; g < games; g++) {
    const dice = K.rng('dice' + (g >> 1)), r = K.rng('ai' + g), p = [G.START.slice(), G.START.slice()], lv = g % 2 ? [hi, lo] : [lo, hi];
    for (let t = 0, i = 0; i < 4000; i++, t = 1 - t) {
      const [a, b] = G.after(p[t], p[1 - t], G.choose(p[t], p[1 - t], 1 + dice.int(6), 1 + dice.int(6), lv[t], r)); p[t] = a; p[1 - t] = b;
      if (a[0] === 15) { const w = G.worth(a, b); if (lv[t] === hi) { ph += w; wh++; } else pl += w; break; }
    }
  }
  console.log('     level ' + hi + ' against ' + lo + ': ' + wh + ' of ' + games + ' games, ' + ph + ' points to ' + pl);
  return { ph, pl, wh };
}
test('the computer plays only legal plays at every level', () => {
  const r = K.rng('cpu');
  for (let k = 0; k < 120; k++) {
    const p = randomGame(r, r.int(50)), a = p[0], b = p[1]; if (a[0] === 15 || b[0] === 15) continue;
    const d1 = 1 + r.int(6), d2 = 1 + r.int(6), ends = new Set(G.distinct(a, b, d1, d2).map(x => G.key(x.a, x.b)));
    for (let l = 1; l <= 4; l++) { const q = G.choose(a, b, d1, d2, l, r); if (!ends.size) assert.deepEqual(q, []); else { const [x, y] = G.after(a, b, q); assert(ends.has(G.key(x, y)), 'level ' + l); } }
    const h = G.handle({ id: 3, a, b, dice: [d1, d2], level: 4 }); assert.equal(h.id, 3); assert(!ends.size || ends.has(G.key(...G.after(a, b, h.play))));
  }
  assert.equal(G.handle({ id: 1, a: [1, 2], b: G.START, dice: [1, 2] }).error, 'bad position');
});
test('each level beats the one below', () => {
  let m = match(2, 1, 60); assert(m.ph >= m.pl * 3);
  m = match(3, 2, 200); assert(m.ph >= m.pl * 1.4);
  m = match(4, 3, 80); assert(m.ph >= m.pl * 1.2);          // one roll ahead: a smaller step, in points (gammons) more than in games
});

test('the game at hand is read back soundly, nonsense gives nothing or a sound game', () => {
  const S = G.START;
  assert.equal(G.cleanGame(null), null); assert.equal(G.cleanGame({ p: [S, S] }), null);
  assert.equal(G.cleanGame({ p: [S, S.map(x => x + 1)], at: [S, S] }), null);
  const bad = S.slice(); bad[1] = 1; bad[6] = 4;                       // a checker of each on one point
  assert.equal(G.cleanGame({ p: [bad, S], at: [bad, S] }), null);
  const g = G.cleanGame({ p: [S, S], at: [S, S], turn: 0, phase: 'move', dice: [3, 1], steps: [[8, 5, 3], [6, 5, 1], [6, 5, 1]], score: [1, -4], to: 9, level: 7 });
  assert.deepEqual(g.steps, [[8, 5, 3, 0], [6, 5, 1, 0]]); assert.equal(g.p[0][5], 2); assert.deepEqual(g.score, [1, 0]); assert.equal(g.to, 3); assert.equal(g.level, 4);
  const h = G.cleanGame({ p: [S, S], at: [S, S], turn: 0, phase: 'move', dice: [3, 1], steps: [[24, 1, 3]] });
  assert.deepEqual(h.steps, []); assert.deepEqual(h.p[0], S);
  // the computer's turn left half-way: back to its start, for the computer works out a whole roll
  const c = G.cleanGame({ p: [S, S], at: [S, S], turn: 1, phase: 'move', dice: [6, 5], steps: [[24, 18, 6]], mode: 'cpu' });
  assert.deepEqual(c.steps, []); assert.deepEqual(c.p, [S, S]);
  const t = G.cleanGame({ p: [S, S], at: [S, S], turn: 1, phase: 'move', dice: [6, 5], steps: [[24, 18, 6]], mode: 'two' });
  assert.deepEqual(t.steps, [[24, 18, 6, 0]]); assert.equal(t.p[1][18], 1);
  assert.equal(G.cleanGame({ p: [S, S], at: [S, S], phase: 'move' }), null);
  assert.equal(G.cleanGame({ p: [S, S], at: [S, S], phase: 'zz' }).phase, 'roll');
});

test('two devices: games add up, whoever is first; nonsense is thrown out', () => {
  const a = G.clean({ n: { phone: { 1: [1, 0, 3, 1, 1, 0], 4: [0, 2, 1, 6, 0, 0], 7: [1] }, 'x y': { 1: [5] } } });
  const b = G.clean({ n: { phone: { 1: [2, 0, 3, 1, 1, 0] }, desk: { 4: [1, 1, 4, 2, 1, 1] } } });
  const m = G.merge(a, b);
  assert.deepEqual(m, G.merge(b, a)); assert.deepEqual(m, G.merge(m, b));
  assert.deepEqual(m, { n: { phone: { 1: [2, 0, 3, 1, 1, 0], 4: [0, 2, 1, 6, 0, 0] }, desk: { 4: [1, 1, 4, 2, 1, 1] } } });
  assert.deepEqual(G.totals(m)[4], [1, 3, 5, 8, 1, 1]);
  assert.deepEqual(G.clean({}), { n: {} }); assert.deepEqual(G.clean({ n: { d: { 2: ['a', -1, 1e9] } } }), { n: { d: { 2: [0, 0, 1e6, 0, 0, 0] } } });
});

console.log(n + ' right');
