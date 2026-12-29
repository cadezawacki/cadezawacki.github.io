/* Shadow Carver: the rules and every level, without a page. node txt/widgets/shadowcarver/shadowcarver.test.js */
'use strict';
const G = require('./shadowcarver.js'), X = require('./shadowcarver-levels.js'), K = require('../../core/widget-kit.js');
let right = 0, wrong = 0;
const ok = (c, what) => { if (c) right++; else wrong++; console.log((c ? 'ok    ' : 'WRONG ') + what); };
const dec = s => (s ? s.split(' ').map(w => ({ d: +w[0], u0: +w[1], v0: +w[2], u1: +w[3], v1: +w[4] })) : []);
const P = (...r) => r.join('/');
const t0 = Date.now();

// ---- the rules on small blocks
{
  const L = G.make({ n: 4, front: P('....', '....', '####', '#..#'), side: P('....', '....', '####', '####'), top: null });
  const st = G.start(L);
  let r = G.strike(st, { d: 4, u0: 0, v0: 1, u1: 3, v1: 1 });
  ok(r.crack === 'hole' && G.count(st) === 64 && st.cracks === 1 && !st.past.length, 'a cut through the seat cracks: nothing changes, it costs a stroke');
  r = G.strike(st, { d: 4, u0: 0, v0: 2, u1: 3, v1: 2 });
  ok(!r.crack && r.take.length === 16 && r.fell.length === 16 && G.count(st) === 32, 'a swipe under the top: 16 cut, the 16 above fall');
  r = G.strike(st, { d: 4, u0: 1, v0: 0, u1: 2, v1: 0 });
  ok(G.judge(st).ok && G.strokes(st) === 3, 'the bench fits after two strokes and one crack');
  G.undo(st);
  ok(!G.judge(st).ok && G.count(st) === 32, 'undo puts the cubes back');
  const s2 = G.start(L); G.strike(s2, { d: 4, u0: 0, v0: 3, u1: 0, v1: 3 });
  const one = []; G.line(s2.t, 4, 4, 0, 3, one);
  ok(one.length === 0, 'a line that is cut is empty');
  const s3 = G.start(L); G.strike(s3, { d: 0, u0: 3, v0: 1, u1: 3, v1: 1 }); const r3 = G.preview(s3, { d: 4, u0: 0, v0: 3, u1: 3, v1: 3 });
  ok(r3.take.length === 4 * 4 - 1 - 3 || r3.take.length < 16, 'the chisel stops where it breaks out into air');
}
{
  const L = G.make({ n: 4, front: P('....', '....', '####', '####'), side: P('....', '....', '####', '.##.'), top: null, layers: '...H' });
  const st = G.start(L);
  const r = G.preview(st, { d: 4, u0: 0, v0: 3, u1: 3, v1: 3 });
  ok(r.take.length === 0 && r.hard, 'iron stops the chisel');
  G.strike(st, { d: 4, u0: 0, v0: 2, u1: 3, v1: 2 });
  ok(G.count(st) === 32, 'iron falls when the stone under it is cut');
}
{
  const L = G.make({ n: 5, front: P('.....', '.....', '#####', '#...#', '#####'), side: P('.....', '.....', '#####', '#####', '#####'), top: null, layers: '...B' });
  const st = G.start(L), r = G.strike(st, { d: 4, u0: 0, v0: 3, u1: 0, v1: 3 });
  ok(r.take.length === 25 && r.fell.length === 25, 'one cut in chalk stone breaks the whole layer, the top falls');
}
{
  const L = G.make({ n: 4, front: P('.##.', '....', '####', '####'), side: P('.##.', '....', '####', '####'), top: null, layers: '..G.' });
  ok(L.F[G.idx(4, 1, 3, 1)] === 1 && L.tgt[1][1 + 4 * 2] === 0, 'glass throws no shadow and holds what is above it');
  const st = G.start(L), r = G.preview(st, { d: 4, u0: 0, v0: 2, u1: 3, v1: 2 });
  ok(r.crack === 'hole', 'cutting the glass drops the hat: crack');
}
{
  const L = G.make({ n: 4, front: P('####', '####', '#..#', '#..#'), side: P('####', '####', '#..#', '#..#'), top: null, cells: { '1,3,1': 'A' } });
  const st = G.start(L), r = G.preview(st, { d: 2, u0: 1, v0: 1, u1: 1, v1: 1 });
  ok(r.crack === 'gold', 'a cut through the gold cracks');
  const H = G.make({ n: 4, hang: 1, front: P('.##.', '####', '....', '....'), side: P('.##.', '####', '....', '....'), top: null });
  const sh = G.start(H); G.strike(sh, { d: 4, u0: 0, v0: 1, u1: 3, v1: 1 });
  ok(H.anchor >= 0 && G.count(sh) === 32, 'a hanging block: what is under the cut falls');
}

// ---- every level: its solution through the real rules, its par and its lightest body
const LV = X.levels;
ok(LV.length >= 55, LV.length + ' levels');
ok(new Set(LV.map(l => l.name)).size === LV.length, 'every name once');
let bad = [];
LV.forEach((lv, k) => {
  const L = G.make(lv);
  if (L.loss || L.lostGold) bad.push(k + 1 + ' draws what cannot be carved');
  const st = G.start(L);
  if (G.judge(st).ok) bad.push(k + 1 + ' fits at the start');
  dec(lv.sol).forEach(s => { const r = G.strike(st, s); if (r.crack || !r.take.length) bad.push(k + 1 + ' stroke does nothing'); });
  if (!G.judge(st).ok || G.strokes(st) !== lv.par) bad.push(k + 1 + ' solution does not fit in par');
  if (G.starsOf(st, lv, 2) & 2 ? 0 : 1) bad.push(k + 1 + ' no stroke star at par');
  const s2 = G.start(L);
  dec(lv.lsol).forEach(s => G.strike(s2, s));
  if (!G.judge(s2).ok || G.count(s2) !== lv.light) bad.push(k + 1 + ' lightest body not reached');
  if (G.starsOf(s2, lv, 1) !== (G.starsOf(s2, lv, 1) | 5)) bad.push(k + 1 + ' no light star');
});
ok(!bad.length, 'every level is won by its stored solution in par, and its lightest body is reached' + (bad.length ? ': ' + bad.slice(0, 5).join('; ') : ''));
ok(LV.slice(0, 5).every(l => l.par <= 4 && l.n === 4), 'levels 1 to 5: small blocks, four strokes at most');
ok(LV.slice(0, 20).every((l, k) => k < 1 || l.n >= LV[k - 1].n - 1), 'the blocks grow, never by a jump back');
ok(LV.slice(-10).every(l => l.par >= 7), 'the last ten want seven strokes or more');

// ---- a careless player: any stroke that cuts, until it fits. It finishes (nothing is lost), but not within the stroke star
{
  const r = K.rng('careless');
  let tried = 0, missed = 0;
  LV.slice(29).forEach((lv, k) => {
    if (k % 3) return;
    const L = G.make(lv), st = G.start(L);
    for (let g = 0; g < 300 && !G.judge(st).ok; g++) { const m = G.moves(st); const s = r.pick(m); G.strike(st, s); }
    tried++; if (!(G.starsOf(st, lv, 1) & 2)) missed++;
  });
  ok(missed >= tried * 0.8, 'a careless player misses the stroke star on later levels (' + missed + ' of ' + tried + ')');
}

// ---- kept data
{
  const n = LV.length;
  const old = { at: 87, st: { 1: 7, 2: 3, 50: 1 }, sk: { 1: 20 }, w: { 1: 'AAAA' }, seen: { c0: 1 }, end: 'signed', d: { '2026-12-28': 5, bad: 3 }, q: 12 };
  const c = G.clean(old, n);
  ok(c.at === Math.min(87, n) && !c.st && !c.w && c.d['2026-12-28'] === 5 && !c.d.bad && c.qb === 0, 'an old save: how far one got and the dailies stay, the old stars of commissions that are gone fall away');
  ok(K.same(G.clean(null, n), { at: 1, s: {}, k: {}, d: {}, qb: 0 }) && K.same(G.clean('x', n), G.clean({}, n)) && G.clean({ at: -5, s: { 999: 7, 3: 'x', 2: 6 }, k: { 2: -1 }, qb: 'z' }, n).s[2] === 7, 'broken data becomes a sound state');
  const a = { at: 4, s: { 1: 3, 2: 1 }, k: { 1: 5 }, d: { '2026-12-29': 1 }, qb: 3 }, b = { at: 6, s: { 1: 4, 5: 1 }, k: { 1: 4 }, d: { '2026-12-29': 2 }, qb: 2 };
  ok(K.same(G.merge(a, b, n), G.merge(b, a, n)) && G.merge(a, b, n).s[1] === 7 && G.merge(a, b, n).k[1] === 4 && G.merge(a, b, n).qb === 3, 'two devices: the better of both, the same either way');
}

// ---- the daily and the quarry: made from the pictures, solved quickly, the same for everybody
{
  const t1 = Date.now(), d1 = G.run(G.dailySpec(X.lib, '2026-12-29')), d2 = G.run(G.dailySpec(X.lib, '2026-12-29'));
  const f = d1;
  ok(d1 && K.same(d1, d2) && f && f.par > 0 && !G.make(d1).loss, 'the daily block: the same every time, carvable, par ' + (f && f.par) + ' (' + (Date.now() - t1) + ' ms)');
  let all = true;
  for (let k = 1; k <= 9; k += 2) { const s = G.run(G.quarrySpec(X.lib, k, 'abc')); const L = s && G.make(s); if (!s || L.loss || L.lostGold || !s.par) all = false; }
  ok(all, 'quarry blocks 1 to 9 can all be carved');
}
console.log(right + ' right' + (wrong ? ', ' + wrong + ' wrong' : '') + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
process.exitCode = wrong ? 1 : 0;
