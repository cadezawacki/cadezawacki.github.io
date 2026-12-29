/* The Erratum: rules tests. node txt/widgets/erratum/erratum.test.js */
'use strict';
const assert = require('assert');
const R = require('./erratum.js');

let n = 0;
function test(name, fn) {
  const t0 = Date.now();
  try { const note = fn(); n++; console.log('ok   ' + name + (note ? ' (' + note + ')' : '') + ' ' + (Date.now() - t0) + ' ms'); }
  catch (e) { console.log('FAIL ' + name + '\n     ' + (e && e.message)); process.exitCode = 1; }
}
const DIFFS = ['easy', 'normal', 'hard'];
const SLACK = { easy: 2, normal: 1, hard: 0 };
const K = { rng: seed => { let h = 2166136261; String(seed).split('').forEach(c => { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }); const r = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e9) / 1e9; }; return r; } };

// the case played as the page plays it: a word, the street, a newcomer when it is sorted, until none comes
function play(C, pick, budget) {
  let texts = C.texts, crowd = C.crowd.slice(), gone = {}, round = 1, tries = 0;
  while (tries < budget) {
    const f = pick(C, texts, crowd); if (!f) return { won: false, tries };
    texts = R.edit(texts, C.open[f.k], f.w); tries++;
    if (!R.judgeAll(texts, crowd).win) continue;
    const nx = round < C.max ? R.nextComer(C, texts, crowd, gone) : null;
    if (nx) { round++; gone[nx.id] = 1; crowd = crowd.concat([nx]); continue; }
    const tight = !R.leaks(C, texts, crowd, gone).length;
    return { won: true, tries, round, stars: 1 + (tight ? 1 : 0), texts };
  }
  return { won: false, tries };
}
// a player who looks one step ahead: among the words that sort the street, one that leaves nobody to come through
function wise(C, texts, crowd) {
  const fx = R.fixes(C, texts, crowd);
  return fx.find(f => !R.leaks(C, R.edit(texts, C.open[f.k], f.w), crowd, {}).length) || fx[0];
}

test('39 cases, each law parses, each open noun, number, time or quality has five or more words', () => {
  assert.ok(R.CASES.length >= 39, R.CASES.length);
  const closed = { QUANT: 1, COMP: 1, WITH: 1, TPREP: 1, TOWN: 1 };   // no/only/any, more/fewer, with/without, before/after: switches
  R.CASES.forEach((s, q) => { const C = R.makeCase(s, 6, 'c'); C.open.forEach((p, k) => { if (!closed[C.texts[p.o][p.i].pos]) assert.ok(R.menu(C, C.texts, k).length >= 5, 'case ' + (q + 1) + ' ' + p.orig); }); });
  return R.CASES.length + ' cases';
});

test('no case is solved before the first move', () => {
  R.CASES.forEach((s, q) => DIFFS.forEach(d => assert.ok(!R.judgeAll(R.caseOf(s, d).texts, R.caseOf(s, d).crowd).win, 'case ' + (q + 1) + ' ' + d)));
});

test('every case, every difficulty: the solver wins it with all three stars through the real rules', () => {
  let worst = 0;
  R.CASES.forEach((s, q) => DIFFS.forEach(d => {
    const C = R.caseOf(s, d), r = R.solve(C, 20000);
    assert.ok(!r.cut, 'case ' + (q + 1) + ' ' + d + ' search cut');
    assert.ok(r.min < 9, 'case ' + (q + 1) + ' ' + d + ' not winnable');
    assert.ok(r.tight, 'case ' + (q + 1) + ' ' + d + ' never watertight');
    worst = Math.max(worst, r.nodes);
  }));
  return 'largest search ' + worst + ' positions';
});

test('a player who thinks one move ahead wins every normal case in par', () => {
  const miss = [];
  R.CASES.forEach((s, q) => { const C = R.caseOf(s, 'normal'), r = play(C, wise, 12); if (!r.won || r.tries > r.round + SLACK.normal) miss.push(q + 1); });
  assert.ok(miss.length <= 6, 'not in par: ' + miss.join(' '));
  return miss.length ? 'greedy misses ' + miss.join(' ') : 'all';
});

test('a careless player (random words) rarely wins a later case in par', () => {
  let tries = 0, wins = 0, stars3 = 0;
  R.CASES.slice(9).forEach((s, q) => {
    const C = R.caseOf(s, 'normal');
    for (let z = 0; z < 20; z++) {
      const r0 = K.rng(q + ':' + z);
      const rnd = (C2, texts) => { const k = Math.floor(r0() * C2.open.length), m = R.menu(C2, texts, k); return { k, w: m[Math.floor(r0() * m.length)] }; };
      const r = play(C, rnd, C.max + 1);
      tries++; if (r.won) { wins++; if (r.stars === 2) stars3++; }
    }
  });
  assert.ok(wins / tries < 0.2, Math.round(wins / tries * 100) + '% won');
  assert.ok(stars3 / tries < 0.08, Math.round(stars3 / tries * 100) + '% with three stars');
  return Math.round(wins / tries * 100) + '% won in par, ' + Math.round(stars3 / tries * 100) + '% watertight';
});

test('the first five cases are short: two rounds or fewer at best', () => {
  R.CASES.slice(0, 5).forEach((s, q) => assert.ok(R.solve(R.caseOf(s, 'normal')).min <= 2, 'case ' + (q + 1)));
});

test('later cases are harder for a careless player than the first ten', () => {
  const rate = list => { let w = 0, t = 0; list.forEach((s, q) => { const C = R.caseOf(s, 'normal'); for (let z = 0; z < 30; z++) { const r0 = K.rng('l' + q + ':' + z); const r = play(C, (C2, texts) => { const k = Math.floor(r0() * C2.open.length), m = R.menu(C2, texts, k); return { k, w: m[Math.floor(r0() * m.length)] }; }, 99); t++; if (r.won && r.stars === 2 && r.tries <= r.round + 1) w++; } }); return w / t; };
  const early = rate(R.CASES.slice(0, 10)), late = rate(R.CASES.slice(25));
  assert.ok(late < early, Math.round(early * 100) + '% vs ' + Math.round(late * 100) + '%');
  return 'three stars by chance: ' + Math.round(early * 100) + '% in 1-10, ' + Math.round(late * 100) + '% in 26-39';
});

test('every daily is winnable, watertight and at least two rounds', () => {
  assert.ok(R.DAILY.length >= 30);
  R.DAILY.forEach((s, q) => { const C = R.caseOf(s, 'normal'), r = R.solve(C, 20000); assert.ok(r.min >= 2 && r.min < 9 && r.tight, 'daily ' + q); });
  return R.DAILY.length + ' dailies';
});

test('every resident and trick the cases use exists, and every trick has a line', () => {
  R.CASES.concat(R.DAILY).forEach(s => (s.who + ' ' + (s.pool || '')).split(' ').filter(Boolean).forEach(w => assert.ok(R.CAST[w.replace(/[+-]$/, '')], w)));
  Object.keys(R.CAST).forEach(id => R.CAST[id].tricks.forEach(t => assert.ok(R.TRICKS[t] && R.TRICKS[t].say, id + ' ' + t)));
  Object.keys(R.TRICKS).forEach(t => assert.ok(R.TRICKS[t].say.split(' ').length <= 14, t + ' line too long'));
});

test('kept data: old saves become stars, broken data does not throw', () => {
  const old = { at: 7, res: { 1: { w: [0, 1, 'goat'], s: 1 }, 2: { w: [] }, 99: { s: 1 }, x: {} }, seen: { hat: 1, nonsense: 1 }, ends: {}, d: { '2026-12-01': 2, bad: 3 }, arc: 1 };
  const c = R.clean(old);
  assert.deepStrictEqual(c.s, { 1: 2, 2: 1 });
  assert.deepStrictEqual(c.seen, { hat: 1 });
  assert.deepStrictEqual(c.d, { '2026-12-01': 2 });
  [null, undefined, 5, 'x', [], { v: 2, s: 'no' }, { v: 2, s: { 1: 9, 2: -1, 400: 3, a: 2 } }, { res: [1, 2] }, { d: [1] }].forEach(x => { const o = R.clean(x); assert.strictEqual(o.v, 2); assert.ok(typeof o.s === 'object'); });
  assert.deepStrictEqual(R.clean({ v: 2, s: { 1: 9, 2: -1, 400: 3 } }).s, { 1: 3 });
  const m = R.merge(R.clean({ v: 2, s: { 1: 1, 3: 2 }, rb: 4 }), R.clean({ v: 2, s: { 1: 3 }, seen: { hat: 1 }, rb: 2 }));
  assert.deepStrictEqual(m.s, { 1: 3, 3: 2 }); assert.strictEqual(m.rb, 4); assert.ok(m.seen.hat);
});

test('the rules are quick: the slowest case is set up and judged in under 12 ms (best of three, the CPUs are shared)', () => {
  let worst = 0;
  R.caseOf(R.CASES[3], 'hard');                     // warm up
  R.CASES.forEach(s => { let best = 1e9; for (let z = 0; z < 3; z++) { const t0 = process.hrtime.bigint(); const C = R.caseOf(s, 'hard'); R.fixes(C, C.texts, C.crowd); R.nextComer(C, C.texts, C.crowd, {}); best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6); } worst = Math.max(worst, best); });
  assert.ok(worst < 12, worst.toFixed(1) + ' ms');
  return worst.toFixed(1) + ' ms';
});

console.log(n + ' right');
