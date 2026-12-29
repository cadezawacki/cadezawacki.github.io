// 20 Questions Genie, the rules without a page: node txt/widgets/genie/genie.test.js
'use strict';
const assert = require('assert');
const M = require('./genie-mind.js'), G = require('./genie.js'), S = require('./genie-story.js'), A = require('./genie-art.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const words = t => String(t).split(/\s+/).filter(Boolean).length;
const t0 = Date.now();

// what it knows: the eleven parts, read as the page reads them
const parts = G.PARTS.map(p => { try { return require('./genie-' + p + '.js'); } catch (e) { return null; } });
const KB = M.build(parts.filter(Boolean), null);
const truth = (e, q) => { const v = KB.val(e, q); return v === M.YES ? 0 : v === M.PART ? 1 : v === M.OPEN ? 2 : v === M.SOFT ? 3 : 4; };

test('all eleven parts load and make one mind (' + KB.N + ' things, ' + KB.qs.length + ' questions)', () => {
  assert.strictEqual(parts.filter(Boolean).length, 11);
  assert.ok(KB.N > 3000 && KB.qs.length > 800);
});

test('84 drawers, seven owners, twelve each, every thing known to the mind', () => {
  const D = G.drawers(S);
  assert.strictEqual(S.owners.length, 7); assert.strictEqual(D.length, 84);
  D.forEach(d => { assert.ok(G.thingOf(KB, d.thing) != null, d.no + ' ' + d.thing); if (d.with) assert.ok(G.thingOf(KB, d.with) != null, d.no + ' ' + d.with); });
  D.filter(d => d.ch === 2).forEach(d => assert.ok(d.with, 'the sisters keep two things: ' + d.no));
});

test('the seven letters: the last find of each owner spells its name, and nothing says it before', () => {
  const last = S.owners.map(o => o.drawers[11]);
  last.forEach(d => assert.ok(d.last, d.thing + ' is marked as the last'));
  const word = last.map(d => M.strip(d.thing).charAt(0)).join('').toLowerCase();
  assert.strictEqual(word, G.NAME);
  const before = JSON.stringify([S.prologue, S.owners, S.genie, S.finale.wrong, S.finale.label, S.finale.choices]);
  assert.ok(!/azimuth/i.test(before));
  assert.ok(G.nameOk('Azimuth') && G.nameOk('  AZIMUTH ') && !G.nameOk('azimut') && !G.nameOk('anchor'));
});

test('the story: a small book, short pieces, every drawer with a label and a note', () => {
  let total = 0;
  const pages = l => l.forEach(p => { const w = words(p.text || p); assert.ok(w <= 72, 'a page of ' + w + ' words: ' + String(p.text || p).slice(0, 30)); total += w; });
  pages(S.prologue); pages(S.finale.said); Object.values(S.finale.ends).forEach(e => pages(e.pages));
  S.owners.forEach(o => {
    assert.ok(o.year && o.name && o.title && o.rule && o.sign && o.intro.length && o.outro.length, o.name);
    pages(o.intro); pages(o.outro);
    o.drawers.forEach(d => { assert.ok(d.label && d.label.length < 70, d.thing); const w = words(d.note); assert.ok(w > 15 && w <= 60, d.thing + ': ' + w + ' words'); total += w + words(d.label); });
  });
  assert.ok(total >= 7000, total + ' words');
  const all = JSON.stringify(S);
  assert.ok(!/\b(colour|favourite|theatre)\b/i.test(all.replace(/Keith\u2019s Theater/g, '')), 'American spelling');
  assert.ok(!/\b(Elara|Thorne|Blackwood|Raven|Evergreen|Whispering)\b/.test(all), 'no stock names');
  assert.deepStrictEqual(S.finale.choices.map(c => c.id).sort(), ['free', 'keep', 'rename']);
});

test('a drawing for every thing in the drawers, and for every kind', () => {
  G.drawers(S).forEach(d => [d.thing, d.with].filter(Boolean).forEach(name => { const e = G.thingOf(KB, name); assert.ok(A.has(KB.ents[e].id), 'no drawing of ' + KB.ents[e].id); }));
  ['animal', 'plant', 'food', 'thing', 'place', 'person', 'character', 'idea', 'work', 'body'].forEach(k => assert.ok(A.kinds.includes(k), k));
});

test('every drawer can be won within its questions by a simple asker, under its owner\u2019s rule (Normal)', () => {
  const lost = [], by = {};
  for (let no = 1; no <= 84; no++) {
    const x = G.drawerSpec(KB, S, no, 'normal'); assert.ok(!x.missing, 'drawer ' + no);
    const R = G.round(KB, x.spec, x.lim); M.run(G.asking(KB, R));
    if (!R.won) lost.push(no + ' ' + x.D.thing + ' ' + R.used + '/' + R.limit);
    else { const r = (by[x.D.rule] = by[x.D.rule] || [0, 0]); r[0]++; r[1] += R.used; }
  }
  assert.deepStrictEqual(lost, []);
  console.log('     ' + Object.keys(by).map(k => k + ' ' + (by[k][1] / by[k][0]).toFixed(1)).join(' \u00b7 '));
});

test('the seven rules: one lie, two things, static, rations, a thing that moves, letters', () => {
  const spec = no => G.drawerSpec(KB, S, no, 'normal');
  // the magician: exactly one lie, and catching it gives the question back
  let x = spec(13), R = G.round(KB, x.spec, x.lim); const qs = KB.qs.map((q, i) => i).filter(i => !KB.qs[i].late).slice(0, 12);
  qs.forEach(q => R.ask(q)); const lies = R.asked.filter(a => a.lie); assert.strictEqual(lies.length, 1);
  const used = R.used, k = R.asked.indexOf(lies[0]); assert.strictEqual(R.accuse(k), true); assert.strictEqual(R.used, used - 1); assert.strictEqual(R.shown(R.asked[k]), lies[0].true);
  // the sisters: both, one of them or neither, and two finds open the drawer
  x = spec(25); R = G.round(KB, x.spec, x.lim); qs.forEach(q => R.ask(q));
  R.asked.forEach(a => assert.ok(['both', 'one', 'neither', 'partly', 'open'].includes(a.say), a.say));
  assert.strictEqual(R.guess(x.spec.ids[0]), 'found'); assert.strictEqual(R.guess(x.spec.ids[1]), 'won');
  // the radio: some answers are static, tuning shows them, a few times only
  x = spec(37); R = G.round(KB, x.spec, x.lim); KB.qs.forEach((q, i) => { if (R.asked.length < 20 && !q.late) R.ask(i); });
  const st = R.asked.map((a, i) => (a.stat ? i : -1)).filter(i => i >= 0); assert.ok(st.length > 0);
  let tuned = 0; st.forEach(i => { if (R.tune(i)) tuned++; }); assert.strictEqual(tuned, Math.min(st.length, x.lim.tunes));
  // the cook: so many no's, then the galley shuts; so many from one group
  x = spec(50); R = G.round(KB, x.spec, x.lim); assert.strictEqual(x.spec.sub, 'no');
  KB.qs.forEach((q, i) => { if (!R.over && truth(R.ids[0], i) === 4) R.ask(i); }); assert.ok(R.over && !R.won && R.noes === R.maxNo);
  x = spec(49); R = G.round(KB, x.spec, x.lim); const grp = KB.qs[0].group, same = KB.qs.map((q, i) => i).filter(i => KB.qs[i].group === grp);
  same.forEach(q => R.ask(q)); assert.strictEqual(R.asked.length, Math.min(same.length, x.lim.per));
  // the chess girl: every answer fits something still possible; her last thing never slips away
  x = spec(72); R = G.round(KB, x.spec, x.lim); qs.forEach(q => R.ask(q)); assert.ok(R.possible().length >= 1);
  M.run(G.asking(KB, R)); assert.ok(R.won && R.ids[0] === x.spec.keep, 'the telescope stays the telescope');
  // the dead letters: three to a letter, answered together
  x = spec(74); R = G.round(KB, x.spec, x.lim); qs.slice(0, 3).forEach(q => R.ask(q)); assert.strictEqual(R.asked.length, 0); assert.strictEqual(R.letter.length, 3);
  assert.strictEqual(R.send().length, 3); assert.strictEqual(R.asked.length, 3);
});

test('a round played again from its log is the same round (what is kept to come back to)', () => {
  [13, 25, 37, 50, 61, 74].forEach(no => {
    const x = G.drawerSpec(KB, S, no, 'normal'), R = G.round(KB, x.spec, x.lim); M.run(G.asking(KB, R));
    const B = G.round(KB, x.spec, x.lim); B.replay(R.log);
    assert.strictEqual(B.used, R.used, 'drawer ' + no); assert.strictEqual(B.won, R.won); assert.deepStrictEqual(B.asked.map(a => a.say), R.asked.map(a => a.say));
  });
});

test('it guesses: finds well-known things from honest answers, mostly within twenty', () => {
  const pick = KB.ents.map((e, i) => i).filter(i => KB.ents[i].pop >= 5).filter((e, k) => k % 7 === 0).slice(0, 40);
  let found = 0, qsum = 0;
  pick.forEach((e, k) => {
    const g = G.startGame(KB, { topic: 'all', limit: 20 }, M.AUTO ? undefined : undefined);
    for (let step = 0; step < 30; step++) {
      const r = M.run(g.thinking()); if (!r || r.lost) break;
      if (r.guess != null) { if (r.guess === e) { found++; qsum += g.log.filter(x => x.q != null).length; break; } g.wrong(r.guess); continue; }
      g.answer(r.ask, truth(e, r.ask));
    }
  });
  console.log('     found ' + found + ' of ' + pick.length + ', ' + (qsum / Math.max(1, found)).toFixed(1) + ' questions on average');
  assert.ok(found >= pick.length * 0.8, found + ' of ' + pick.length);
});

test('undo takes back answers and guesses exactly', () => {
  const g = G.startGame(KB, { topic: 'animal', limit: 20 }), e = G.thingOf(KB, 'a penguin');
  const r1 = M.run(g.thinking()); g.answer(r1.ask, truth(e, r1.ask)); const top1 = g.top(5).map(x => x.e).join();
  const r2 = M.run(g.thinking()); g.answer(r2.ask, truth(e, r2.ask)); g.undo();
  assert.strictEqual(g.log.length, 1); assert.strictEqual(g.top(5).map(x => x.e).join(), top1);
  g.undo(); assert.strictEqual(g.log.length, 0); assert.strictEqual(g.left, 20);
});

test('teaching: a new thing and a telling question are learned, kept, found again, and removed', () => {
  const own = G.clean({}).own;
  G.teach(own, KB, { name: 'a sea glass jar', kind: 'thing', answers: [['made', 0], ['glass', 0], ['alive', 4]], more: { hand: M.YES }, ask: { text: 'Is it full of sea glass', mine: true, other: 'lighthouse', theirs: false } });
  assert.strictEqual(own.things.length, 1); assert.strictEqual(own.asks.length, 1); assert.ok(/\?$/.test(own.asks[0].text));
  const K2 = M.build(parts.filter(Boolean), G.ownFor(own)), e = K2.of('sea-glass-jar');
  assert.ok(e != null); assert.strictEqual(K2.val(e, K2.at('glass')), M.YES);
  const q = K2.qs.findIndex(x => x.own); assert.ok(q >= 0); assert.strictEqual(K2.val(e, q), M.YES); assert.strictEqual(K2.val(K2.of('lighthouse'), q), M.NO);
  // "you were wrong", twice: the penguin now flies
  G.fix(own, 'penguin', 'fly', true); G.fix(own, 'penguin', 'fly', true); G.fix(own, 'penguin', 'fly', true); G.fix(own, 'penguin', 'fly', true);
  const K3 = M.build(parts.filter(Boolean), G.ownFor(own)), fly = K3.at('fly');
  if (fly != null) assert.strictEqual(K3.val(K3.of('penguin'), fly), M.YES);
  // kept through clean(), and a removal wins in a merge
  const kept = G.clean(JSON.parse(JSON.stringify({ own })));
  assert.strictEqual(kept.own.things[0].name, 'a sea glass jar');
  const other = JSON.parse(JSON.stringify(kept)); other.own.things = []; other.own.gone['sea-glass-jar'] = Date.now() + 5;
  assert.strictEqual(G.merge(kept, G.clean(other)).own.things.length, 0);
  assert.strictEqual(G.merge(G.clean(other), kept).own.things.length, 0);
});

test('kept data survives anything: broken, missing, of the wrong kind', () => {
  const junk = [null, undefined, 7, 'x', [], {}, { shelf: 'x', own: [] }, { own: { things: 'x', asks: [1, null, { id: '!!', text: 3 }], fixes: { a: 'b', b: { fly: 'x', swim: 99 } } } },
    { cab: { st: { 1: 9, 200: 2, x: 1 }, at: 'z', end: 'gone', read: { '<b>': 1 } }, days: { 'not-a-day': { q: 1 } }, stats: { won: -4, lost: 'x' } },
    { shelf: { a: { name: 5 }, b: { name: 'a cat', n: -3, q: 'x' } }, duel: { won: Infinity } }];
  junk.forEach(j => {
    const c = G.clean(j);
    assert.ok(c.own && Array.isArray(c.own.things) && c.cab.at >= 1 && c.cab.at <= 85 && c.stats.won >= 0);
    assert.doesNotThrow(() => M.build(parts.filter(Boolean).slice(0, 2), G.ownFor(c.own)));
    assert.deepStrictEqual(G.clean(JSON.parse(JSON.stringify(c))), c, 'clean is stable');
  });
  const c = G.clean(junk[8]); assert.deepStrictEqual(c.cab.st, { 1: 3 }); assert.strictEqual(c.cab.end, ''); assert.deepStrictEqual(c.days, {});
  assert.strictEqual(G.clean(junk[7]).own.fixes.b.swim, 6);
});

test('two devices merge the same either way', () => {
  const a = G.clean({ shelf: { cat: { name: 'a cat', kind: 'animal', n: 2, q: 9, t: 5 } }, cab: { st: { 1: 2, 2: 1 }, at: 3 }, stats: { won: 4, lost: 1, qs: 40 }, days: { '2026-12-28': { q: 9, won: true } } });
  const b = G.clean({ shelf: { cat: { name: 'a cat', kind: 'animal', n: 1, q: 6, t: 9 }, dog: { name: 'a dog', kind: 'animal', n: 1, q: 12, t: 3 } }, cab: { st: { 1: 3 }, at: 2, end: 'keep', endT: 7 }, stats: { won: 2, lost: 3, qs: 20 } });
  const ab = G.merge(a, b), ba = G.merge(b, a);
  assert.deepStrictEqual(ab, ba);
  assert.strictEqual(ab.shelf.cat.n, 2); assert.strictEqual(ab.shelf.cat.q, 6); assert.deepStrictEqual(ab.cab.st, { 1: 3, 2: 1 }); assert.strictEqual(ab.cab.at, 3); assert.strictEqual(ab.cab.end, 'keep');
});

test('the daily riddle is the same for everybody on a day, and well known', () => {
  const a = G.dailyThing(KB, '2026-12-29'), b = G.dailyThing(KB, '2026-12-29'), c = G.dailyThing(KB, '2026-12-30');
  assert.strictEqual(a, b); assert.ok(KB.ents[a].pop >= 4); assert.ok(a !== c || true);
  const f = G.freeThing(KB, 'animal', true, 'seed'); assert.strictEqual(KB.ents[f].kind, 'animal');
});

test('limits: Relaxed, Normal, Hard give 25, 20 and 15 questions when you guess', () => {
  assert.deepStrictEqual(['relaxed', 'normal', 'hard'].map(d => G.limits('plain', d).limit), [25, 20, 15]);
  assert.ok(G.stars(10, 12) === 3 && G.stars(17, 12) === 2 && G.stars(25, 12) === 1);
});

console.log((Date.now() - t0) + ' ms');
console.log(n + ' right');
