// 20 Questions Genie, the rules without a page: node txt/widgets/genie/genie.test.js
'use strict';
const assert = require('assert');
const K = require('../../core/widget-kit.js'), M = require('./genie-mind.js'), G = require('./genie.js'), A = require('./genie-art.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const t0 = Date.now();

const parts = G.PARTS.map(p => { try { return require('./genie-' + p + '.js'); } catch (e) { return null; } });
const KB = M.build(parts.filter(Boolean), null);
// what an honest player taps for a thing: 0 yes, 1 sort of, 2 don't know, 4 no
const honest = (e, q) => { const v = KB.val(e, q); return v === M.YES ? 0 : v === M.PART ? 1 : v === M.OPEN ? 2 : 4; };
// plays one round of "Genie guesses"; slip: how often an answer is turned round
function round(e, o) {
  o = o || {}; const rnd = K.rng('slip:' + e + ':' + (o.seed || '')), g = G.startGame(KB, { topic: o.topic || 'all', limit: o.limit || 20 }, K.rng('round:' + e + (o.seed || '')));
  for (let i = 0; i < 60; i++) {
    const r = M.run(g.thinking()); if (!r || r.lost) return { won: false, g };
    if (r.guess != null) { if (r.guess === e) { g.right(e); return { won: true, g, qs: g.asked }; } g.wrong(r.guess); continue; }
    let a = honest(e, r.ask); if (o.slip && rnd() < o.slip) a = a === 0 ? 4 : a === 4 ? 0 : a; if (o.dunno && rnd() < o.dunno) a = 2;
    g.answer(r.ask, a);
  }
  return { won: false, g };
}
const known = KB.ents.map((e, i) => i).filter(i => KB.ents[i].pop >= 5).filter((e, k) => k % 17 === 0).slice(0, 18);

test('all eleven parts load and make one mind (' + KB.N + ' things, ' + KB.qs.length + ' questions)', () => {
  assert.strictEqual(parts.filter(Boolean).length, 11);
  assert.ok(KB.N > 3000 && KB.qs.length > 800);
  G.FIRST.forEach(q => assert.ok(KB.at(q.tag) != null && M.say(KB.qs[KB.at(q.tag)], 0) === q.text, 'a first question, shown before the mind is read, is a real one: ' + q.text));
  ['living', 'brand'].forEach(t => assert.ok(KB.at(t) != null, 'tag ' + t));
});

test('it finds well-known things from honest answers, within twenty', () => {
  let won = 0, qs = 0; known.forEach(e => { const r = round(e); if (r.won) { won++; qs += r.qs; } });
  console.log('     ' + won + ' of ' + known.length + ', ' + (qs / won).toFixed(1) + ' questions on average');
  assert.ok(won >= known.length * 0.92, won + ' of ' + known.length);
});

test('it copes with slips and with "don\u2019t know"', () => {
  let a = 0, b = 0; const few = known.slice(0, 12); few.forEach(e => { if (round(e, { slip: 1 / 25, seed: 's' }).won) a++; if (round(e, { dunno: 0.15, seed: 'd' }).won) b++; });
  console.log('     one slip in 25: ' + a + ' of ' + few.length + '; one "don\u2019t know" in 7: ' + b + ' of ' + few.length);
  assert.ok(a >= few.length * 0.7 && b >= few.length * 0.75, a + ' / ' + b);
});

test('topics narrow what it thinks of; three guesses, then it gives up', () => {
  const e = KB.of('penguin'); assert.ok(e != null);
  const r = round(e, { topic: 'animal' }); assert.ok(r.won);
  const g = G.startGame(KB, { topic: 'animal' }, K.rng('t')); assert.ok(g.top(50).every(x => KB.ents[x.e].kind === 'animal'));
  // it never finds a thing that answers nothing like anything it knows
  const lost = G.startGame(KB, { topic: 'all', limit: 20 }, K.rng('x')); let end = null, guesses = 0;
  for (let i = 0; i < 80 && !end; i++) { const x = M.run(lost.thinking()); if (x.lost) end = x; else if (x.guess != null) { guesses++; lost.wrong(x.guess); } else lost.answer(x.ask, i % 2 ? 0 : 4); }
  assert.ok(end && end.lost); assert.ok(guesses <= 3, guesses + ' guesses');
});

test('undo takes back answers and guesses exactly', () => {
  const g = G.startGame(KB, { topic: 'all' }, K.rng('u')), e = KB.of('penguin');
  const r1 = M.run(g.thinking()); g.answer(r1.ask, honest(e, r1.ask)); const top1 = g.top(5).map(x => x.e).join();
  const r2 = M.run(g.thinking()); g.answer(r2.ask, honest(e, r2.ask)); g.undo();
  assert.strictEqual(g.top(5).map(x => x.e).join(), top1); g.undo(); assert.strictEqual(g.left, 20);
});

test('You guess: the number falls with every question and never leaves the thing out', () => {
  let won = 0, used = 0, worst = 0;
  for (let s = 0; s < 20; s++) {
    const e = G.freeThing(KB, 'n' + s), H = G.hunt(KB, e, { limit: 20 }), seen = [H.cand.length];
    while (!H.over && H.left > 0) {
      const six = M.run(G.choosing(KB, H, K.rng('c' + s + ':' + H.used)));
      assert.ok(six.length >= (H.cand.length > 40 ? 6 : 0) && new Set(six).size === six.length, 'six different questions (fewer only when few things are left)');
      if (H.cand.length <= 3) { H.guess(G.likely(KB, H, 1)[0]); if (!H.won) assert.ok(H.cand.includes(e)); continue; }
      H.ask(six[0]); seen.push(H.cand.length);
      assert.ok(H.cand.includes(e), 'the thing is still possible');
      assert.ok(seen[seen.length - 1] <= seen[seen.length - 2], 'it only falls');
    }
    if (H.won) { won++; used += H.used; } worst = Math.max(worst, H.used);
  }
  console.log('     taking the first of the six each time: ' + won + ' of 20, ' + (used / won).toFixed(1) + ' questions on average');
  assert.ok(won >= 16, won);
});

test('You guess: the six are good ones (four that split, daring ones too), all from different groups', () => {
  const H = G.hunt(KB, KB.of('penguin'));
  const six = M.run(G.choosing(KB, H, K.rng('g'))), w = G.weights(KB, H.cand);
  assert.strictEqual(six.length, 6); assert.strictEqual(new Set(six.map(q => KB.qs[q].group)).size, 6);
  const sp = six.map(q => G.split(KB, q, H.cand, w));
  assert.ok(sp.filter(s => s.py > 0.25 && s.py < 0.75).length >= 3, 'some halve'); assert.ok(sp.some(s => s.py < 0.25), 'some dare');
});

test('You guess: a wrong guess costs one question; a right one wins; stars', () => {
  const e = KB.of('penguin'), H = G.hunt(KB, e, { limit: 20 }), other = KB.of('lighthouse');
  assert.strictEqual(H.guess(other), 'wrong'); assert.strictEqual(H.left, 19); assert.ok(!H.cand.includes(other));
  assert.strictEqual(H.guess(e), 'right'); assert.ok(H.won && H.over);
  const S = G.hunt(KB, e, { limit: 15 }); for (let i = 0; i < 15; i++) S.guess(other); assert.ok(S.over && !S.won);
  assert.deepStrictEqual([10, 12, 13, 16, 19].map(G.stars), [3, 3, 2, 2, 1]);
  // a careless player (guessing at random among well-known things) loses
  let lucky = 0; for (let s = 0; s < 20; s++) { const x = G.freeThing(KB, 'r' + s), C = G.hunt(KB, x), rnd = K.rng('rand' + s); while (!C.over) C.guess(G.freeThing(KB, 'q' + rnd())); if (C.won) lucky++; } assert.ok(lucky <= 1, lucky + ' lucky');
});

test('a round comes back the same from what is kept', () => {
  const e = G.freeThing(KB, 'keep'), H = G.hunt(KB, e); M.run(G.choosing(KB, H, K.rng('k'))).slice(0, 4).forEach(q => H.ask(q)); H.guess(KB.of('lighthouse') === e ? KB.of('penguin') : KB.of('lighthouse'));
  const B = G.hunt(KB, e, { replay: G.replayOf(KB, H) }); assert.strictEqual(B.cand.length, H.cand.length); assert.strictEqual(B.used, H.used); assert.strictEqual(B.left, 15);
});

test('the daily is the same for everybody on a day, and well known; the marks to share', () => {
  const a = G.dailyThing(KB, '2026-12-29'); assert.strictEqual(a, G.dailyThing(KB, '2026-12-29')); assert.ok(KB.ents[a].pop >= 4);
  const H = G.hunt(KB, a); M.run(G.playing(KB, H)); const m = G.marks(H);
  assert.ok(m.length === H.used + (H.won ? 1 : 0) && /^[\u25CF\u25CB\u25D0\u2715\u2605]+$/.test(m), m);
});

test('teaching: a new thing and a telling question are learned, kept, found again, and forgotten', () => {
  const own = G.clean({}).own, seal = KB.of('seal');
  const e0 = KB.of('penguin'), g = G.startGame(KB, {}, K.rng('teach')), answers = [];
  for (let i = 0; i < 6; i++) { const r = M.run(g.thinking()); if (r.ask == null) break; const a = honest(e0, r.ask); g.answer(r.ask, a); answers.push([KB.qs[r.ask].tag, a]); }
  G.teach(own, KB, { name: 'my cousin\u2019s penguin', kind: 'animal', answers, ask: { text: 'Does it wear a bow tie', mine: true, other: seal != null ? KB.ents[seal].id : 'seal', theirs: false } });
  assert.strictEqual(own.things.length, 1); assert.strictEqual(own.asks[0].text, 'Does it wear a bow tie?');
  const K2 = M.build(parts.filter(Boolean), G.ownFor(own)), e = K2.of(M.slug('my cousin\u2019s penguin')), q = K2.qs.findIndex(x => x.own);
  assert.ok(e != null && q >= 0); assert.strictEqual(K2.val(e, q), M.YES);
  // it lost to a thing it knows: answers against it, twice, make a maybe
  G.fix(own, 'penguin', 'fly', true); G.fix(own, 'penguin', 'fly', true);
  const K3 = M.build(parts.filter(Boolean), G.ownFor(own)); if (K3.at('fly') != null) assert.ok(K3.val(K3.of('penguin'), K3.at('fly')) >= M.PART);
  const kept = G.clean(JSON.parse(JSON.stringify({ own }))); assert.strictEqual(kept.own.things[0].name, 'my cousin\u2019s penguin');
  G.forget(kept.own); assert.strictEqual(kept.own.things.length + kept.own.asks.length, 0);
  assert.strictEqual(G.merge(G.clean({ own }), kept).own.things.length, 0, 'forgotten stays forgotten on the other device');
});

test('kept data survives anything: broken, missing, of the wrong kind, and the old version\u2019s', () => {
  const junk = [null, undefined, 7, 'x', [], {}, { own: [] }, { own: { things: 'x', asks: [1, null, { id: '!!', text: 3 }], fixes: { a: 'b', b: { fly: 'x', swim: 99 } } } },
    { tally: { genie: -3, you: 'x', streak: 5, best: 2 }, hunt: { n: 2, won: 9 }, days: { 'not-a-day': { q: 1 }, '2026-12-28': { q: 9, won: 1, marks: 5 } } },
    // the old version: cabinet, shelf, stats
    { shelf: { cat: { name: 'a cat' } }, cab: { st: { 1: 3 }, at: 12 }, stats: { won: 7, lost: 2, qs: 80 }, known: { cat: 3 }, days: { '2026-12-27': { q: 11, won: true } } }];
  junk.forEach(j => {
    const c = G.clean(j);
    assert.ok(c.own && Array.isArray(c.own.things) && c.tally.genie >= 0 && c.hunt.won <= c.hunt.n);
    assert.deepStrictEqual(G.clean(JSON.parse(JSON.stringify(c))), c, 'clean is stable');
    assert.doesNotThrow(() => M.build(parts.filter(Boolean).slice(0, 2), G.ownFor(c.own)));
  });
  assert.strictEqual(G.clean(junk[7]).own.fixes.b.swim, 6);
  const old = G.clean(junk[9]); assert.strictEqual(old.tally.genie, 7); assert.strictEqual(old.tally.you, 2); assert.strictEqual(old.known.cat, 3); assert.ok(old.days['2026-12-27'].won); assert.ok(!('cab' in old) && !('shelf' in old));
  const t = G.clean(junk[8]); assert.strictEqual(t.tally.best, 5); assert.deepStrictEqual(Object.keys(t.days), ['2026-12-28']);
});

test('two devices merge the same either way', () => {
  const a = G.clean({ tally: { genie: 4, you: 1, streak: 2, best: 3 }, hunt: { n: 5, won: 4, qs: 40, best: 8 }, known: { cat: 2 }, days: { '2026-12-28': { q: 9, won: true } } });
  const b = G.clean({ tally: { genie: 2, you: 3, streak: 0, best: 5 }, hunt: { n: 3, won: 3, qs: 30, best: 7 }, known: { cat: 1, dog: 1 }, days: { '2026-12-28': { q: 12, won: true }, '2026-12-29': { q: 3, won: false } } });
  assert.deepStrictEqual(G.merge(a, b), G.merge(b, a));
  const m = G.merge(a, b); assert.strictEqual(m.tally.genie, 4); assert.strictEqual(m.hunt.best, 7); assert.strictEqual(m.days['2026-12-28'].q, 9); assert.strictEqual(m.known.dog, 1);
});

test('a drawing for the things people think of most', () => {
  const top = KB.ents.filter(e => e.pop >= 5), drawn = top.filter(e => A.has(e.id)).length;
  console.log('     ' + drawn + ' of ' + top.length + ' of the best-known have their own drawing; the rest a drawing of their kind');
  ['animal', 'plant', 'food', 'thing', 'place', 'person', 'character', 'idea', 'work', 'body'].forEach(k => assert.ok(A.kinds.includes(k), k));
});

console.log((Date.now() - t0) + ' ms');
console.log(n + ' right');
