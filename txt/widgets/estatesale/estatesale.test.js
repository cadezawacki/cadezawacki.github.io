/* Estate Sale without a page — run with: node txt/widgets/estatesale/estatesale.test.js
 * Money goes round and never appears or vanishes; robots play hundreds of sales of every format and kind; no seat is
 * favored; sharper minds beat duller ones; every campaign goal can be reached; every person, thing and scene the story
 * names exists; a sale survives being saved in the middle; broken kept data gives a sound state. */
'use strict';
const assert = require('assert');
const G = require('./estatesale.js');
const I = require('./estatesale-items.js');
const ST = require('./estatesale-story.js');
const ART = require('./estatesale-art.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const seat = (who, str, human) => ({ who, str, human: !!human, robot: human ? 1 : null });
const WHO = ST.BIDDERS;

test('the things: 200 and more, ids unique, every one with a line and a drawing', () => {
  const regular = I.items.filter(it => !it.story);
  assert(regular.length >= 200, regular.length + ' things');
  assert.equal(new Set(I.items.map(it => it.id)).size, I.items.length);
  I.items.forEach(it => { assert(it.n && it.l && it.l.length > 8, it.id + ' has a line'); assert(it.q >= 1 && it.q <= 3, it.id + ' grade'); assert(ART.kinds.includes(it.k), it.id + ' kind ' + it.k + ' is drawn'); });
});

test('every collection can be filled from the things there are', () => {
  G.THEMES.forEach(t => { const k = I.items.filter(it => !it.story && t.test(it)).length; assert(k >= 5, t.id + ': ' + k); });
});

test('points: grades, and every next thing of a collection one more', () => {
  const th = 'blue', blues = I.items.filter(it => it.c === 'blue' && !it.story).slice(0, 3).map(it => it.id);
  const q = blues.reduce((a, id) => a + G.item(id).q, 0);
  assert.equal(G.points(th, blues).pts, q + 6);
  assert.equal(G.points(th, []).pts, 0);
  const red = I.items.find(it => it.c === 'red' && !it.story).id;
  assert.equal(G.points(th, blues.concat(red)).pts, q + 6, 'a red thing is worth nothing to blue');
});

test('the price is split among the losers, the odd dollars to the first after the winner', () => {
  const S = G.makeSale({ seed: 1, seats: [seat('gosk', 1), seat('toby', 1), seat('tamblyn', 1), seat('ines', 1)], lots: 4 });
  G.startLot(S); S.lot.high = 1; S.lot.price = 14; S.lot.f = 'open';
  const before = S.cash.slice(); const ev = G.settle(S), e = ev.find(x => x.e === 'sold');
  assert.deepEqual(e.shares, [4, 0, 5, 5]);
  assert.deepEqual(S.cash, [before[0] + 4, before[1] - 14, before[2] + 5, before[3] + 5]);
});

test('robots play 600 sales of every format and kind; money is kept, every lot ends', () => {
  let sales = 0, lots = 0, sold = 0;
  const F = G.FORMATS, Kd = G.KINDS, seen = {};
  for (let i = 0; i < 600; i++) {
    const nseat = 3 + (i % 3), who = WHO.slice(i % 9, i % 9 + nseat);
    const S = G.makeSale({ seed: 'm' + i, seats: who.map((w, k) => seat(w, (i + k) % 3)), lots: 6 + (i % 5), formats: [F[i % 5], F[(i + 2) % 5]], kinds: ['single', Kd[1 + (i % 4)], Kd[1 + ((i + 1) % 4)]], house: i % 7 });
    const m0 = G.total(S);
    G.playOut(S);
    assert(S.over, 'sale ' + i + ' ends');
    assert.equal(G.total(S), m0, 'money kept in sale ' + i);
    assert(S.cash.every(c => c >= 0), 'nobody below zero');
    S.log.forEach(l => { seen[l.f + '/' + l.kind] = 1; lots++; if (l.k >= 0) sold++; });
    sales++;
  }
  F.forEach(f => assert(seen[f + '/single'], f + ' played'));
  ['mystery', 'three', 'reserve', 'notebook'].forEach(k => assert(Object.keys(seen).some(x => x.endsWith('/' + k)), k + ' played'));
  assert(sold / lots > 0.7, 'most lots sell: ' + sold + ' of ' + lots);
  console.log('     ' + sales + ' sales, ' + lots + ' lots, ' + sold + ' sold');
});

test('no seat is favored: the same people, turned round, win as often from every place', () => {
  const wins = [0, 0, 0, 0], N = 4, R = 220;
  for (let i = 0; i < R; i++) {
    const who = WHO.filter(w => w !== 'agnes' && w !== 'toby').slice(i % 8, i % 8 + 4);
    for (let r = 0; r < N; r++) {
      const order = who.map((w, k) => who[(k + r) % N]);
      const S = G.makeSale({ seed: 'f' + i, seats: order.map(w => seat(w, 1)), lots: 8, formats: ['open', 'sealed', 'dutch', 'once'], kinds: ['single', 'mystery', 'three'] });
      G.playOut(S); wins[G.ranking(S)[0].k]++;
    }
  }
  const avg = wins.reduce((a, b) => a + b, 0) / N;
  wins.forEach((w, k) => assert(Math.abs(w - avg) < avg * 0.18, 'seat ' + k + ' won ' + w + ' (average ' + avg + ')'));
  console.log('     wins by seat ' + wins.join(' '));
});

test('sharper minds beat duller ones, at every table size', () => {
  const won = [0, 0, 0], seats = [0, 0, 0];
  for (let i = 0; i < 300; i++) {
    const nseat = 3 + (i % 3), who = WHO.filter(w => w !== 'agnes').slice(i % 10, i % 10 + nseat);
    const strs = who.map((w, k) => (k + i) % 3);
    const S = G.makeSale({ seed: 's' + i, seats: who.map((w, k) => seat(w, strs[k])), lots: 9, formats: ['open', 'sealed', 'dutch', 'once', 'candle'], kinds: ['single', 'mystery', 'three', 'notebook'] });
    G.playOut(S); const top = G.ranking(S)[0].k;
    strs.forEach(s => seats[s]++); won[strs[top]]++;
  }
  const rate = won.map((w, k) => w / seats[k]);
  assert(rate[2] > rate[1] && rate[1] > rate[0], 'win rates ' + rate.map(r => r.toFixed(2)).join(' '));
  console.log('     win rate by strength ' + rate.map(r => r.toFixed(2)).join(' '));
});

test('a person plays by the rules: bids, passes, seals, stops the clock, reads a notebook, guesses', () => {
  for (const f of ['open', 'sealed', 'dutch', 'once', 'candle']) {
    const S = G.makeSale({ seed: 'p' + f, seats: [{ who: 'you', human: true }, seat('gosk', 1), seat('penny', 1)], lots: 3, formats: [f], kinds: ['single'] });
    const m0 = G.total(S); G.startLot(S);
    let guard = 4000;
    while (!S.over && guard--) {
      const L = S.lot;
      if (L.done) { if (S.peekWait === 0) G.act(S, 0, { a: 'look', j: 1 }); G.next(S); continue; }
      if (f === 'sealed' && L.bids[0] == null) { G.act(S, 0, { a: 'seal', amount: 7 }); continue; }
      if (f === 'dutch' && L.price <= 6) { G.act(S, 0, { a: 'stop' }); continue; }
      if (f === 'once' && L.order[L.turn] === 0) { G.act(S, 0, L.high < 0 ? { a: 'bid', by: 2 } : { a: 'pass' }); continue; }
      if ((f === 'open' || f === 'candle') && L.high !== 0 && L.price < 5 && !L.out.includes(0)) { G.act(S, 0, { a: 'bid', by: 1 }); continue; }
      if ((f === 'open') && L.high !== 0 && L.price >= 5 && !L.out.includes(0)) { G.act(S, 0, { a: 'pass' }); continue; }
      G.tick(S);
    }
    assert(S.over, f + ' ends');
    assert.equal(G.total(S), m0, f + ': money kept');
    assert(S.log.length === 3);
  }
  const S = G.makeSale({ seed: 'g', seats: [{ who: 'you', human: true }, seat('gosk', 1)], lots: 2 });
  const c = S.cands.find(x => x !== S.seats[0].theme);
  G.act(S, 0, { a: 'guess', j: 1, th: c }); assert.equal(S.guess[0][1], c);
  G.act(S, 0, { a: 'guess', j: 1, th: 'not-a-collection' }); assert.equal(S.guess[0][1], c, 'only real candidates');
  assert.equal(G.act(S, 0, { a: 'bid', by: 1 }).length, 0, 'no bidding before the lot');
});

test('a sale saved in the middle as JSON plays on exactly the same', () => {
  const a = G.makeSale({ seed: 'j', seats: ['gosk', 'clyde', 'kenji', 'penny'].map(w => seat(w, 2)), lots: 9, formats: ['open', 'sealed', 'dutch', 'once', 'candle'], kinds: ['single', 'mystery', 'three', 'reserve', 'notebook'] });
  G.startLot(a); for (let i = 0; i < 40 && !a.over; i++) { if (a.lot.done) { if (a.peekWait != null) G.look(a, a.peekWait, (a.peekWait + 1) % 4); G.next(a); } else G.tick(a); }
  const b = JSON.parse(JSON.stringify(a));
  G.playOut(a); G.playOut(b);
  assert.deepEqual(G.score(a), G.score(b));
});

test('the story: six houses of six sales, everybody and everything it names exists', () => {
  assert.equal(ST.HOUSES.length, 6);
  const ids = new Set(), items = new Set();
  ST.HOUSES.forEach(h => {
    assert.equal(h.sales.length, 6, h.name);
    h.intro.concat(h.outro).forEach(l => assert(l[0] === '' || ST.PEOPLE[l[0]], h.name + ': who is ' + l[0]));
    h.sales.forEach(s => {
      assert(!ids.has(s.id)); ids.add(s.id);
      const it = G.item(s.item); assert(it && it.story, s.id + ': ' + s.item); items.add(s.item);
      assert(G.fits(s.you, s.item), s.id + ': the story thing fits the collection');
      assert(G.TH[s.you], s.id + ' collection');
      s.rivals.forEach(w => assert(G.WAYS[w] && ST.PEOPLE[w] && ST.PEOPLE[w].look, s.id + ': ' + w));
      s.formats.forEach(f => assert(G.FORMATS.includes(f))); s.kinds.forEach(k => assert(G.KINDS.includes(k)));
      s.pre.concat(s.miss, s.got.after || []).forEach(l => assert(l[0] === '' || ST.PEOPLE[l[0]], s.id + ': who is ' + l[0]));
      assert(s.got.title && s.got.text, s.id + ' finds something');
      assert(s.goal.own, s.id + ' goal');
    });
  });
  assert.equal(items.size, 36, 'every story thing is sold once');
  I.items.filter(it => it.story).forEach(it => assert(items.has(it.id), it.id + ' is in a sale'));
  Object.keys(ST.POSTCARDS).forEach(id => assert(ids.has(id), 'postcard after ' + id));
  ST.VISITS.forEach(v => { v.lines.forEach(l => assert(l[0] === '' || ST.PEOPLE[l[0]])); v.choices.forEach(c => assert(v.reply[c[1]], 'a reply to ' + c[1])); });
  ST.PARTS.concat(ST.TRUTH).forEach(id => assert(items.has(id), id));
  Object.keys(ST.ENDINGS).forEach(k => ST.ENDINGS[k].lines.forEach(l => assert(l[0] === '' || ST.PEOPLE[l[0]], k + ': ' + l[0])));
  WHO.forEach(w => { const p = ST.PEOPLE[w]; assert(p.name && p.tell && p.about && p.lines.hi && p.lines.bid && p.lines.win && p.lines.lose, w); });
  assert(WHO.length >= 14);
});

test('the story is short at a time, in American English, with no stock names', () => {
  const all = [];
  const add = l => all.push(l[1]);
  ST.HOUSES.forEach(h => { h.intro.forEach(add); h.outro.forEach(add); h.sales.forEach(s => { s.pre.forEach(add); s.miss.forEach(add); all.push(s.got.text); (s.got.after || []).forEach(add); }); });
  ST.VISITS.forEach(v => { v.lines.forEach(add); Object.values(v.reply).forEach(r => r.forEach(add)); });
  Object.values(ST.POSTCARDS).forEach(t => all.push(t));
  Object.values(ST.ENDINGS).forEach(e => e.lines.forEach(add));
  const words = all.join(' ').split(/\s+/).length;
  all.forEach(t => assert(t.split(/\s+/).length <= 90, 'long: ' + t.slice(0, 40)));
  const bad = /\b(Elara|Thorne|Blackwood|Raven|Evergreen|Whispering|colour|grey|centre|favourite|honour|theatre)\b/;
  all.concat(I.items.map(it => it.l + ' ' + it.n)).forEach(t => assert(!bad.test(t), t.slice(0, 50)));
  const voices = WHO.map(w => { const p = ST.PEOPLE[w]; return [p.about, p.tell].concat(...Object.values(p.lines)).join(' '); }).join(' ').split(/\s+/).length;
  const lines = I.items.map(it => it.l).join(' ').split(/\s+/).length;
  assert(words > 5000, words + ' words');
  console.log('     ' + words + ' words of scenes, ' + voices + ' of people, ' + lines + ' on the things');
});

test('five endings, each reachable by what is found and chosen', () => {
  const all = {}; ['s1a', 's1b', 's3a', 's5a', 's3b', 's4b', 's6a', 's1c', 's1d', 's1e', 's1f', 's2a', 's2b'].forEach(id => { all[id] = 1; });
  const got = new Set([
    ST.ending(all, { wind: 'yes', paper: 'tell' }), ST.ending(all, { wind: 'yes', paper: 'keep' }), ST.ending(all, { wind: 'no', paper: 'tell' }),
    ST.ending(all, { wind: 'no', paper: 'keep' }), ST.ending({ s1a: 1 }, {}), ST.ending(all, { tamblyn: true, wind: 'yes', paper: 'keep' })]);
  assert.deepEqual([...got].sort(), Object.keys(ST.ENDINGS).sort());
});

test('every campaign goal can be reached by a good player (a sharp robot that wants the story thing)', () => {
  const rates = [];
  G.sales().forEach(s => {
    let hit = 0;
    for (let t = 0; t < 16; t++) { const S = G.campaignSale(s.id, { robot: 1, wantAdd: 14, tries: t, str: 1 }); const m0 = G.total(S); G.playOut(S); assert.equal(G.total(S), m0); if (G.goalMet(S, s.id, 0)) hit++; }
    assert(hit > 0, s.id + ' (' + G.goalText(s.id) + ') was never reached');
    rates.push(s.id + ':' + hit);
  });
  console.log('     reached of 16 deals, rivals Fair: ' + rates.join(' '));
});

test('the daily is the same for everybody on a day, and differs the next', () => {
  const a = G.dailySale('2026-12-29'), b = G.dailySale('2026-12-29'), c = G.dailySale('2026-12-30');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.lots, c.lots);
  const S = G.dailySale('2027-01-01', { robot: 1 }); S.seats[0].robot = 1; const m0 = G.total(S); G.playOut(S); assert.equal(G.total(S), m0);
});

test('pass and play: only turns, robots fill the table, the sale ends', () => {
  for (let p = 2; p <= 4; p++) for (let b = 0; b <= Math.min(2, 5 - p); b++) {
    const S = G.handSale({ people: p, bots: b, seed: 'h' + p + b, robot: 1 });
    assert.equal(S.seats.length, p + b);
    assert(S.lots.every(l => l.f === 'sealed' || l.f === 'once'));
    const m0 = G.total(S); G.playOut(S); assert(S.over); assert.equal(G.total(S), m0);
  }
});

test('a free sale with every choice', () => {
  for (const formats of ['open', 'mixed', 'all']) for (const kinds of ['plain', 'mixed']) for (const rivals of [2, 3, 4]) {
    const S = G.freeSale({ seed: formats + kinds + rivals, rivals, lots: 6 + rivals, formats, kinds, robot: 1 });
    assert.equal(S.seats.length, rivals + 1);
    const m0 = G.total(S); G.playOut(S); assert(S.over); assert.equal(G.total(S), m0);
  }
});

test('kept data: anything broken gives a sound state; two devices merge the same both ways', () => {
  [null, undefined, 7, 'x', [], { sales: 5 }, { sales: { '1-1': null, 'zz': { done: 1 } } }, { shop: [1, null, 's1a', 's1a', '<b>'] }, { d: { 'bad': 1, '2026-12-29': { pts: 'x', place: 99 } } }, { free: { played: -4, won: 'a' } }, { flags: { 'a b': 1, ok: 1 } }, { choice: { v1: 5, v2: 'toby_paid' } }]
    .forEach(raw => { const c = G.clean(raw); assert(c.sales && c.flags && Array.isArray(c.shop) && c.read && c.ends && c.d && c.free && c.choice); JSON.stringify(c); });
  const c = G.clean({ shop: ['s1a', 's1a', '<b>'], d: { '2026-12-29': { pts: 'x', place: 99 } }, choice: { v1: 5, v2: 'toby_paid' } });
  assert.deepEqual(c.shop, ['s1a']); assert.deepEqual(c.d['2026-12-29'], { pts: 0, place: 5 }); assert.deepEqual(c.choice, { v2: 'toby_paid' });
  const a = { sales: { '1-1': { done: 1, goal: 0, tries: 2, best: 0, place: 3 } }, shop: ['s1f', 'lampA'], read: { i1: 1 }, d: { '2026-12-29': { pts: 30, place: 2 } }, free: { played: 3, won: 1, best: 40 } };
  const b = { sales: { '1-1': { done: 1, goal: 1, tries: 1, best: 2, place: 1 }, '1-2': { done: 1, goal: 1, tries: 1, best: 1, place: 2 } }, shop: ['s1d'], read: { p11: 1 }, d: { '2026-12-29': { pts: 34, place: 1 } }, free: { played: 5, won: 0, best: 20 } };
  assert.deepEqual(G.merge(a, b), G.merge(b, a));
  const m = G.merge(a, b);
  assert.deepEqual(m.sales['1-1'], { done: 1, goal: 1, tries: 2, best: 2, place: 1 });
  assert.equal(m.d['2026-12-29'].pts, 34); assert.equal(m.free.played, 5);
  const big = G.clean({ shop: I.items.map(it => it.id), sales: Object.fromEntries(G.sales().map(s => [s.id, { done: 1, goal: 1, tries: 99, best: 3, place: 1 }])) });
  assert(JSON.stringify(big).length < 190000, 'fits the sync limit');
});

test('broken sales and lots do not crash the rules', () => {
  const S = G.makeSale({ seed: 'b', seats: [seat('gosk', 1), seat('toby', 1), seat('kenji', 1)], lots: 3 });
  assert.deepEqual(G.tick(S), [], 'no lot yet');
  assert.deepEqual(G.act(S, 0, null), []); assert.deepEqual(G.act(S, 0, { a: 'nonsense' }), []);
  G.startLot(S); assert.deepEqual(G.act(S, 5, { a: 'look', j: 9 }), []);
  G.playOut(S); assert.deepEqual(G.tick(S), []); assert.deepEqual(G.next(S), [{ e: 'end' }].slice(0, 0).concat(G.next(S)));
  assert(G.makeSale({ seed: 'p', seats: [seat('gosk', 1), seat('toby', 1)], pool: ['nope', 'lampA'], lots: 2 }));
  assert.equal(G.campaignSale('9-9'), null); assert.equal(G.goalMet(S, '9-9', 0), false);
});

console.log(n + ' right');
