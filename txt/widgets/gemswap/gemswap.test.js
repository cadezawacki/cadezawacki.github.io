/* Gem Swap without a page — run with: node txt/widgets/gemswap/gemswap.test.js
 * Lines and the specials they make, what specials and pairs of specials take, random play against
 * what must always hold (no line left, no gap, always a move, nothing lost), shuffles, levels from
 * their number, the computer player winning about half of them, and what two devices keep. */
'use strict';
const assert = require('assert');
const G = require('./gemswap.js');
const { EMPTY, CRATE, PRISMC, ROW, COL, BOMB, PRISM } = G;
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 800 ? ' (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)' : '')); };

// a board from rows of letters: 0-5 colors, . empty, # hole, C crate, P prism; specials from a second picture
function make(rows, specials) {
  const g = G.start('relax', 0, 'test'), w = rows[0].length, h = rows.length;
  Object.assign(g, { w, h, colors: 6, c: [], s: [], ice: Array(w * h).fill(0), hole: [], score: 0, moves: 0, got: {} });
  rows.join('').split('').forEach((ch, i) => { g.hole[i] = ch === '#' ? 1 : 0; g.c[i] = ch === '#' || ch === '.' ? EMPTY : ch === 'C' ? CRATE : ch === 'P' ? PRISMC : +ch; g.s[i] = ch === 'P' ? PRISM : 0; });
  if (specials) specials.map(r => r.padEnd(w, '.')).join('').split('').forEach((ch, i) => { const k = { r: ROW, c: COL, b: BOMB }[ch]; if (k) g.s[i] = k; });
  return g;
}
const live = g => g.c.filter((c, i) => !g.hole[i]);
function sound(g, label) {
  assert.equal(G.runs(g).length, 0, label + ': a line was left');
  g.c.forEach((c, i) => { if (g.hole[i]) assert.equal(c, EMPTY, label + ': something in a hole'); else assert(c !== EMPTY && c >= 0 && c <= PRISMC, label + ': a gap at ' + i); });
  g.ice.forEach(x => assert(x >= 0 && x <= 2));
  g.s.forEach((s, i) => { if (s === PRISM) assert.equal(g.c[i], PRISMC); if (g.c[i] === PRISMC) assert.equal(s, PRISM); if (g.c[i] === CRATE) assert.equal(s, 0); });
  assert(G.findMove(g), label + ': no move left');
}

test('lines of three, four, five, and an L', () => {
  let g = make(['012345', '112045', '230145', '345012', '450123', '501234']);
  assert.deepEqual(G.runs(g).map(r => r.cells.length).sort(), [3, 3]);                 // column 5 and column 4
  const four = G.shapes(g, G.runs(make(['111123', '234501'])), null);
  assert.equal(four.length, 1); assert.equal(four[0].s, COL);                         // made by itself: across the line
  const swiped = G.shapes(make(['111123', '234501']), G.runs(make(['111123', '234501'])), Object.assign([1, 9], { dir: 'h' }));
  assert.equal(swiped[0].s, ROW); assert.equal(swiped[0].at, 1);                        // made by a swipe: the way of the swipe, where the gem went
  const five = G.shapes(g, G.runs(make(['11111', '23452'])), null);
  assert.equal(five[0].s, PRISM); assert.equal(five[0].c, PRISMC);
  const ell = make(['1112', '1345', '1023']), sh = G.shapes(ell, G.runs(ell), null);
  assert.equal(sh.length, 1); assert.equal(sh[0].s, BOMB); assert.equal(sh[0].at, 0); assert.equal(sh[0].cells.length, 5);
  const tee = make(['0222', '3424', '0525']), st = G.shapes(tee, G.runs(tee), null);
  assert.equal(st[0].s, BOMB); assert.equal(st[0].at, 2);
});

test('a swap: one that makes a line, one that glides back, one that is not allowed', () => {
  const g = make(['0102', '2010', '4523', '5234']), was = JSON.stringify(g.c);
  assert.equal(G.swap(g, 0, 5), null); assert.equal(G.swap(g, 3, 4), null);           // not neighbors (3 → 4 wraps around)
  assert.deepEqual(G.swap(g, 10, 11), { ok: false }); assert.equal(JSON.stringify(g.c), was); assert.equal(g.moves, 0);
  const r = G.swap(g, 1, 5, 'v');
  assert(r.ok); assert.equal(g.moves, 1); assert(r.phases[0].clear.length >= 3); assert(g.score >= 30);
  sound(g, 'after the swap');
});

test('what the specials take: a row, a column, three by three; crates and holes stay', () => {
  const g = make(['012345', '123450', '23C501', '34501#', '450123', '501234']);
  assert.deepEqual(G.blast(g, 14, ROW), [12, 13, 14, 15, 16, 17]);
  assert.deepEqual(G.blast(g, 14, COL), [2, 8, 14, 20, 26, 32]);
  assert.deepEqual(G.blast(g, 0, BOMB).sort((a, b) => a - b), [0, 1, 6, 7]);
  const h = make(['013450', '12C501', '232013', '345012', '450123', '501234'], ['', '.b', '', '', '', '']);
  const r = G.swap(h, 7, 13, 'v');                                                     // the bomb swapped into a line goes off; the crate in its reach stays
  assert(r.ok); assert(r.phases[0].fired.some(f => f[1] === BOMB && f[0] === 13));
  [6, 12, 14, 18, 19, 20].forEach(i => assert(r.phases[0].clear.some(x => x.i === i), 'the bomb takes ' + i));
  assert(h.c.includes(CRATE));
});

test('two specials swapped, and the prism', () => {
  const cross = make(['012345', '123450', '234501', '345012', '450123', '501234'], ['', '', '..rc..', '', '', '']);
  let r = G.swap(cross, 14, 15);
  assert(r.ok); const c1 = r.phases[0].clear.map(x => x.i);
  [12, 13, 14, 16, 17, 3, 9, 21, 27, 33].forEach(i => assert(c1.includes(i), 'cross takes ' + i));
  assert.equal(r.phases[0].fired[0][1], 8);
  const big = make(['0123450', '1234501', '2345012', '3450123', '4501234', '5012345', '0123450'], ['', '', '', '...bb..', '', '', '']);
  r = G.swap(big, 24, 25);
  assert(r.ok); assert(r.phases[0].clear.length >= 25);                                // five by five
  const pc = make(['012345', '1234P0', '234501', '345012', '450123', '501234']), fours = pc.c.filter(c => c === 4).length;
  r = G.swap(pc, 10, 11);                                                               // the prism with a 0 → every 0 goes
  assert(r.ok); assert.equal(r.phases[0].clear.filter(x => x.c === 0).length, 6); assert(fours > 0);
  const pl = make(['012345', '1234P0', '234501', '345012', '450123', '501234'], ['', '.....r', '', '', '', '']);
  r = G.swap(pl, 10, 11);                                                               // with a line gem: every 0 becomes one and goes off
  assert(r.ok); assert(r.phases[0].fired.filter(f => f[1] === ROW || f[1] === COL).length >= 6);
  const pp = make(['0P1234', '0P1234'.replace('0P', '2P').replace('P', 'P'), '234501', '345012', '450123', '501234']);
  pp.c[7] = PRISMC; pp.s[7] = PRISM; pp.c[1] = PRISMC; pp.s[1] = PRISM;
  r = G.swap(pp, 1, 7);
  assert(r.ok); assert.equal(r.phases[0].clear.length, 36);                            // two prisms: everything
});

test('random play on 120 levels: never a line left, a gap or a board without a move; nothing gets lost', () => {
  let swaps = 0, chains = 0, specials = 0, shuffles = 0;
  for (let lv = 1; lv <= 120; lv++) {
    const g = G.start('level', lv, 'rand:' + lv), crates = g.crates + g.c.filter(c => c === CRATE).length;
    sound(g, 'level ' + lv + ' at the start');
    let score = 0;
    for (let k = 0; k < 25 && !g.over; k++) {
      const all = G.moves(g); assert(all.length > 0);
      const m = all[(k * 7 + lv) % all.length], r = G.swap(g, m[0], m[1], m[1] - m[0] === 1 ? 'h' : 'v');
      assert(r && r.ok, 'a move that works works'); swaps++;
      if (r.phases.length > 1) chains++; if (r.shuffle) shuffles++;
      specials += r.phases.reduce((s, p) => s + p.made.length, 0);
      r.phases.forEach(p => { p.fall.forEach(f => assert(f.t > f.f && f.t % g.w === f.f % g.w, 'falls straight down')); p.add.forEach(a => assert(a.y < 0 || a.y < (a.t / g.w | 0))); });
      sound(g, 'level ' + lv + ' after ' + (k + 1));
      assert(g.score >= score); score = g.score;
      assert.equal(g.crates + g.c.filter(c => c === CRATE).length + (g.got.crate || 0), crates, 'crates are neither made nor lost');
    }
  }
  console.log('     ' + swaps + ' swaps, ' + chains + ' chains, ' + specials + ' specials made, ' + shuffles + ' shuffles');
  assert(chains > swaps * 0.15 && specials > 50);
});

test('no move left: a shuffle with the same gems, and then there is one', () => {
  const g = make(['012012', '120120', '201201', '012012', '120120', '201201']);
  assert.equal(G.findMove(g), null);
  const was = live(g).slice().sort().join(), perm = G.shuffle(g);
  assert(perm.length === 36); assert.equal(live(g).slice().sort().join(), was);
  assert(G.findMove(g)); assert.equal(G.runs(g).length, 0);
});

test('the same seed and the same swaps make the same game', () => {
  const a = G.start('level', 33, 'x'), b = G.start('level', 33, 'x'), c = G.start('level', 33, 'y');
  assert.deepEqual(a, b); assert.notDeepEqual(a.c, c.c);
  for (let k = 0; k < 12; k++) { const m = G.findMove(a); G.swap(a, m[0], m[1], 'h'); G.swap(b, m[0], m[1], 'h'); }
  assert.deepEqual(a, b);
});

test('levels 1 to 300: sound, the same each time, new things one at a time', () => {
  const first = {};
  for (let i = 1; i <= 300; i++) {
    const L = G.level(i);
    assert(L.moves >= 8 && L.moves <= 60, 'moves of level ' + i + ': ' + L.moves); assert(L.colors === 5 || L.colors === 6);
    assert(L.ice.every((x, k) => !x || !L.hole[k]));
    if (L.goal.t === 'ice') assert.equal(L.goal.n, L.ice.reduce((s, x) => s + x, 0)); else assert(L.ice.every(x => !x));
    if (L.goal.t === 'crates') assert.equal(L.crates, L.goal.n);
    const what = [L.goal.t, L.hole.some(Boolean) ? 'holes' : '', L.w === 7 ? 'narrow' : '', L.ice.some(x => x === 2) ? 'thick ice' : ''];
    what.forEach(x => { if (x && !first[x]) first[x] = i; });
    if (i % 50 === 0) assert.deepEqual(G.level(i), L);
  }
  assert.deepEqual([first.score, first.collect, first.ice, first.holes, first.crates], [1, 4, 7, 10, 11]);
  assert(first['thick ice'] >= 15 && first.narrow > 10);
  assert(G.level(7).easy && !G.level(8).easy && G.level(9).easy);
});

test('the computer player makes about half of the levels, more of the easy ones', () => {
  let won = 0, all = 0; const easy = [0, 0], hard = [0, 0];
  for (let lv = 1; lv <= 120; lv++) for (const seed of ['a', 'b']) {
    const g = G.start('level', lv, seed + lv);
    for (let k = 0; k < 80 && !g.over; k++) { const m = G.best(g); G.swap(g, m[0], m[1], m[1] - m[0] === 1 ? 'h' : 'v'); }
    assert(g.over, 'level ' + lv + ' ends');
    const x = G.level(lv).easy ? easy : hard; x[1]++; all++;
    if (g.over === 1) { won++; x[0]++; assert(G.stars(g) >= 1 && G.stars(g) <= 3); }
  }
  console.log('     won ' + won + ' of ' + all + ': easy ' + Math.round(easy[0] / easy[1] * 100) + '%, hard ' + Math.round(hard[0] / hard[1] * 100) + '%');
  assert(won / all > 0.4 && won / all < 0.72); assert(easy[0] / easy[1] > hard[0] / hard[1] + 0.15);
});

test('goals and stars', () => {
  const g = G.start('level', 4, 'goal');
  assert.equal(g.goal.t, 'collect'); assert(!G.reached(g));
  g.goal.c.forEach(([c, k]) => { g.got[c] = k; }); assert(G.reached(g));
  g.left = 20; g.moves = 15; assert.equal(G.stars(g), 3); g.moves = 17; assert.equal(G.stars(g), 2); g.moves = 19; assert.equal(G.stars(g), 1);
  const i = G.start('level', 7, 'ice'); assert.equal(G.needs(i)[0].k, 'ice'); i.ice = i.ice.map(() => 0); assert(G.reached(i));
});

test('two devices: the best of both, whoever is first; nonsense is thrown out', () => {
  const a = G.clean({ at: 6, st: { 1: 3, 2: 1, x: 9 }, pt: { 1: 4000, 2: 900 }, rush: 5000 }), b = G.clean({ at: 4, st: { 2: 2, 3: 7 }, pt: { 2: 1500 }, rush: 7000 });
  const m = G.merge(a, b);
  assert.deepEqual(m, G.merge(b, a)); assert.deepEqual(m, G.merge(m, a));
  assert.deepEqual(m, { at: 6, st: { 1: 3, 2: 2, 3: 3 }, pt: { 1: 4000, 2: 1500 }, rush: 7000 });
  assert.deepEqual(G.clean({}), { at: 1, st: {}, pt: {}, rush: 0 });
  assert.deepEqual(G.clean({ at: 'x', st: [], pt: 'no', rush: -4 }), { at: 1, st: {}, pt: {}, rush: 0 });
});

test('a kept game comes back; a broken one does not', () => {
  const g = G.start('level', 12, 'keep'); G.swap(g, ...G.findMove(g), 'h');
  const back = G.revive(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(back.c, g.c); assert.equal(back.score, g.score); assert.equal(back.moves, g.moves); assert.deepEqual(back.goal, g.goal);
  [null, {}, { mode: 'level', w: 8, h: 8, c: [1, 2] }, Object.assign({}, g, { c: g.c.map(() => 'x') }), Object.assign({}, g, { mode: 'nope' }), Object.assign({}, g, { c: g.c.map(() => EMPTY) })].forEach(x => assert.equal(G.revive(x), null));
  // a Rush keeps its clock; a damaged goal does not come back (the level's own is used)
  const r = G.start('rush', 0, 'keep'); r.t = 41500; r.go = 1;
  const rb = G.revive(JSON.parse(JSON.stringify(r))); assert.equal(rb.t, 41500); assert.equal(rb.go, 1);
  assert.equal(G.revive(Object.assign({}, JSON.parse(JSON.stringify(r)), { t: 'x' })).t, 90000);
  assert.deepEqual(G.revive(Object.assign(JSON.parse(JSON.stringify(g)), { goal: { t: 'collect' } })).goal, g.goal);
});

console.log(n + ' right');
