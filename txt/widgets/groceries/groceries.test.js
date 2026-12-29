/* Grocery List without a page — run with: node txt/widgets/groceries/groceries.test.js
 * What is typed, amounts and their sums, aisles (and the ones moved by hand), the cart and
 * "Done shopping", suggestions, notes and recipes, comparing prices, and what two phones keep
 * when they meet (random play: the same whoever is first, nothing lost, nothing twice). */
'use strict';
const assert = require('assert');
const K = require('../../core/widget-kit.js');
const G = require('./groceries.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const fresh = () => G.clean({});
const names = (s, l) => s.items.filter(i => i.l === (l || 'main')).map(G.label);

test('what is typed: amounts before or after, units, pieces, checklists', () => {
  const p = t => { const x = G.parse(t); return x && [x.n, x.q, x.un]; };
  assert.deepEqual(p('2 kg potatoes'), ['potatoes', 2, 'kg']);
  assert.deepEqual(p('milk x2'), ['milk', 2, null]);
  assert.deepEqual(p('2 x milk'), ['milk', 2, null]);
  assert.deepEqual(p('3 cans tomatoes'), ['tomatoes', 3, 'can']);
  assert.deepEqual(p('- [ ] eggs (12)'), ['eggs', 12, null]);
  assert.deepEqual(p('1,5 kg apples'), ['apples', 1.5, 'kg']);
  assert.deepEqual(p('½ lb ham'), ['ham', 0.5, 'lb']);
  assert.deepEqual(p('a dozen eggs'), ['eggs', 1, 'dozen']);
  assert.deepEqual(p('1 onion'), ['onion', null, null]);
  assert.deepEqual(p('  Bread  '), ['Bread', null, null]);
  assert.equal(G.parse('   '), null); assert.equal(G.parse('- [ ]'), null);
  assert.deepEqual(G.split('eggs, 2 milk; bread\n1,5 kg apples,,  ,'), ['eggs', '2 milk', 'bread', '1,5 kg apples']);
});

test('amounts: shown, stepped with + and −, summed', () => {
  assert.equal(G.fmtQty(1.5, 'kg'), '1.5 kg'); assert.equal(G.fmtQty(2, 'can'), '2 cans'); assert.equal(G.fmtQty(1, 'loaf'), '1 loaf'); assert.equal(G.fmtQty(3, 'loaf'), '3 loaves'); assert.equal(G.fmtQty(3), '3');
  assert.equal(G.step(null, null, 1), 2); assert.equal(G.step(2, null, -1), null); assert.equal(G.step(null, null, -1), null);
  assert.equal(G.step(500, 'g', -1), 400); assert.equal(G.step(100, 'g', -1), 50); assert.equal(G.step(50, 'g', -1), 50); assert.equal(G.step(1, 'kg', 1), 1.5); assert.equal(G.step(1, 'lb', -1), 0.5);
  for (const un of [null, 'g', 'kg', 'lb', 'oz', 'ml', 'l', 'can', 'dozen']) { let q = null; for (let i = 0; i < 40; i++) { q = G.step(q, un, 1); assert(q > 0); } for (let i = 0; i < 80; i++) { const v = G.step(q, un, -1); assert(v == null || v > 0); q = v == null ? q : v; if (v == null) break; } }
  assert.deepEqual(G.sum({ q: 2, un: 'kg' }, { q: 500, un: 'g' }), { q: 2.5, un: 'kg' });
  assert.deepEqual(G.sum({ q: 700, un: 'g' }, { q: 0.5, un: 'kg' }), { q: 1.2, un: 'kg' });
  assert.deepEqual(G.sum({ q: 1, un: 'lb' }, { q: 8, un: 'oz' }), { q: 1.5, un: 'lb' });
  assert.deepEqual(G.sum({ q: null }, { q: 2 }), { q: 3, un: null });
  assert.equal(G.sum({ q: 2, un: 'kg' }, { q: 3, un: null }), null); assert.equal(G.sum({ q: 1, un: 'l' }, { q: 1, un: 'kg' }), null);
  assert.deepEqual(G.amt('2 kg', 'potatoes'), { q: 2, un: 'kg' }); assert.deepEqual(G.amt('×3', 'milk'), { q: 3, un: null }); assert.deepEqual(G.amt('', 'milk'), { q: null, un: null }); assert.equal(G.amt('nonsense', 'milk'), undefined);
});

test('adding: the same thing is summed, one in the cart comes back, others stay apart', () => {
  const s = fresh();
  G.add(s, 'main', '2 kg potatoes, milk x2, bread', 1000); G.add(s, 'main', '500 g potatoes, Milk, 3 potatoes', 2000);
  assert.deepEqual(names(s), ['2.5 kg potatoes', 'milk', 'bread', 'potatoes']);
  assert.equal(s.items.find(i => i.n === 'milk').q, 3);
  const bread = s.items.find(i => i.n === 'bread'); G.check(s, bread.id, true, 3000); G.add(s, 'main', 'breads', 4000);
  assert(!bread.k && s.items.filter(i => /bread/.test(i.n)).length === 1, 'back from the cart');
  const r = G.add(s, 'main', [], 5000); assert.deepEqual(r, { added: [], merged: [] });
  assert(s.items.every(i => JSON.stringify(i).length < 110), 'rows stay small');
});

test('aisles: from the Kitchen Pack, a moved thing stays moved, each list has its order', () => {
  const s = fresh(); G.add(s, 'main', 'bananas, 2 cans tomatoes, milk, paper towels, frozen peas, zzqx');
  assert.deepEqual(G.view(s, 'main').groups.map(g => g[0]), ['Produce', 'Dairy & Eggs', 'Pantry', 'Frozen', 'Household', 'Other']);
  G.move(s, s.items.find(i => i.n === 'milk'), 'Beverages', 10);
  assert.deepEqual(G.view(s, 'main').groups.find(g => g[0] === 'Beverages')[1].map(i => i.n), ['milk']);
  s.lists.push({ id: 'b', u: 1, o: 1, name: 'Costco', ao: ['Household'].concat(G.AISLES.filter(a => a !== 'Household')) });
  G.add(s, 'b', 'Milk, paper towels, apples');
  assert.deepEqual(G.view(s, 'b').groups.map(g => g[0]), ['Household', 'Produce', 'Beverages']);
  assert.deepEqual(G.view(s, 'main').groups.map(g => g[0])[0], 'Produce');
});

test('the cart, the sum, Done shopping and what is remembered', () => {
  const s = fresh(); G.add(s, 'main', ['milk x2', '1 kg apples', 'bread']);
  const [milk, apples] = s.items; milk.p = 1.25; apples.p = 3.4;
  assert.equal(G.cost(milk), 2.5); assert.equal(G.cost(apples), 3.4);
  G.check(s, milk.id, true, 5000);
  let v = G.view(s, 'main'); assert.equal(v.left, 2); assert.deepEqual(v.cart.map(i => i.n), ['milk']); assert.equal(v.total, 5.9); assert.equal(v.inCart, 2.5);
  const r = G.finish(s, 'main', 6000);
  assert.equal(r.items.length, 1); assert.deepEqual(s.trips[0].n, ['milk']); assert.equal(s.trips[0].s, 2.5); assert.deepEqual(s.hist.milk, ['milk', 1, 6000]); assert(s.gone[milk.id]);
  assert.equal(G.finish(s, 'main', 7000), null, 'nothing in the cart: nothing done');
  G.add(s, 'main', 'milk'); G.check(s, s.items.find(i => i.n === 'milk').id, true); G.finish(s, 'main', 8000); assert.equal(s.hist.milk[1], 2);
});

test('suggestions: bought before first (most often first), then known groceries, never what is on the list', () => {
  const s = fresh(); s.hist = { 'oat milk': ['oat milk', 5, 1], milk: ['milk', 9, 2], mint: ['mint', 1, 3] };
  assert.deepEqual(G.suggest(s, 'main', 'mi').slice(0, 3).map(x => x.name), ['milk', 'oat milk', 'mint'], 'a word inside counts too');
  assert.deepEqual(G.suggest(s, 'main', '').map(x => x.name).slice(0, 3), ['milk', 'oat milk', 'mint']);
  G.add(s, 'main', 'milk'); assert(!G.suggest(s, 'main', 'mi').some(x => x.name === 'milk'));
  const k = G.suggest(s, 'main', 'pota').map(x => x.name); assert(k.includes('potatoes') || k.includes('potato'), k.join());
  assert(G.suggest(s, 'main', 'm', 3).length <= 3);
});

test('from a note: open boxes of a checklist, a recipe’s ingredients, bullets', () => {
  const pick = t => G.fromNote(t).map(x => G.label(x) + (x.q != null && !x.un ? ' x' + x.q : '') + (x.m ? ' (' + x.m + ')' : ''));
  assert.deepEqual(pick('# Week\n- [ ] milk\n- [x] eggs\n- [ ] 2 kg potatoes\nsome text'), ['milk', '2 kg potatoes']);
  assert.deepEqual(pick('# Shakshuka\n## Ingredients\n- 2 tbsp olive oil\n- 1 onion, chopped\n- 800 g canned tomatoes\n* 4 eggs\nSalt to taste\n## Method\n1. Fry'), ['olive oil (2 tbsp)', 'onion', '800 g canned tomatoes', 'eggs x4']);
  assert.deepEqual(pick('**Ingredients**\n2 cups flour, sifted\n1 1/2 tsp baking powder\n3 large eggs\n\n**Directions**\nMix.'), ['flour (2 cups)', 'baking powder (1 1/2 tsp)', 'large eggs x3']);
  assert.deepEqual(pick('* apples\n* pears\n\nNot a list'), ['apples', 'pears']);
  assert.deepEqual(pick(''), []); assert.deepEqual(pick('Just some words.\nNothing to buy.'), []);
  const s = fresh(); G.add(s, 'main', ['2 kg potatoes', 'milk x3']); G.check(s, s.items[1].id, true);
  assert.equal(G.toText(s, 'main', true), '- [ ] 2 kg potatoes\n- [x] milk x3');
});

test('compare prices: per kg, per lb, per each, and what can’t be compared', () => {
  assert.deepEqual(G.amount('3 × 150 g'), { f: 'w', base: 450, us: false }); assert.deepEqual(G.amount('6'), { f: 'n', base: 6, us: false }); assert.equal(G.amount('1 dozen').base, 12);
  assert.equal(G.amount('1,5 l').base, 1500); assert(Math.abs(G.amount('12 fl oz').base - 354.882) < 0.01); assert.equal(G.amount('lots'), null); assert.equal(G.amount(''), null);
  let r = G.compare([{ p: '2.49', a: '3 x 150 g' }, { p: '3,99', a: '500 g' }]);
  assert.equal(r.best, 0); assert.equal(r.unit, 'kg'); assert.equal(r.pct, 31); assert(Math.abs(r.diff - 2.4467) < 0.001);
  r = G.compare([{ p: 2.49, a: '12 oz' }, { p: 3.99, a: '1 lb' }, { p: 9, a: '3 lb' }]); assert.equal(r.unit, 'lb'); assert.equal(r.best, 2); assert.equal(r.worse, 0);
  r = G.compare([{ p: 4, a: '6' }, { p: 8, a: '12 each' }]); assert.equal(r.best, -1); assert.equal(r.unit, 'each');
  assert.equal(G.compare([{ p: 1, a: '1 kg' }, { p: 1, a: '1 l' }]).error, 'kinds');
  assert.equal(G.compare([{ p: '', a: '1 kg' }, { p: 'x', a: '1 kg' }]).error, 'two');
});

test('nonsense is thrown out, an empty state is sound', () => {
  assert.deepEqual(G.clean({}), { lists: [{ id: 'main', u: 0, o: 0, name: 'Groceries' }], items: [], learn: {}, hist: {}, trips: [], gone: {} });
  const c = G.clean({ lists: [null, 5, { id: 'main', name: 42, ao: ['Frozen', 'Moon', 'Frozen'] }], items: [{ id: 'a', l: 'main', n: 'ok', q: 'x', k: 'y', p: -3, un: 'kg' }, { id: 'b', l: 'nope', n: 'gone' }, 'z', { id: 'c', l: 'main' }], learn: { milk: ['Moon', 1], eggs: ['Deli', 'x'] }, hist: [1, 2], trips: 'no', gone: null });
  assert.equal(c.lists[0].name, '42'); assert.equal(c.lists[0].ao[0], 'Frozen'); assert.equal(c.lists[0].ao.length, G.AISLES.length);
  assert.deepEqual(c.items, [{ id: 'a', u: 0, o: 0, l: 'main', n: 'ok' }]); assert.deepEqual(c.learn, { eggs: ['Deli', 0] }); assert.deepEqual(c.hist, {}); assert.deepEqual(c.trips, []);
  assert.deepEqual(G.clean(G.clean(c)), c, 'cleaning twice changes nothing');
});

// Two phones play at random; whatever arrives in whatever order, both end up the same.
test('two phones at random: the same whoever is first, deleted stays deleted, a check shows on the other', () => {
  const r = K.rng('groceries-two'), words = ['milk', 'eggs', '2 kg potatoes', 'bread', 'apples', '500 g beef', 'rice', 'tea', 'soap', 'limes'];
  for (let round = 0; round < 60; round++) {
    let a = fresh(), b = fresh(), t = 1000;
    for (let i = 0; i < 40; i++) {
      const s = r() < 0.5 ? a : b, mine = s.items; t += 1 + r.int(3);
      const x = r();
      if (x < 0.35) G.add(s, 'main', r.pick(words), t);
      else if (x < 0.6 && mine.length) G.check(s, r.pick(mine).id, r() < 0.7, t);
      else if (x < 0.7 && mine.length) G.remove(s, [r.pick(mine).id], t);
      else if (x < 0.78) G.finish(s, 'main', t);
      else if (x < 0.85 && mine.length) G.move(s, r.pick(mine), r.pick(G.AISLES), t);
      else if (x < 0.9) { const m = G.merge(a, b); a = G.clean(m); b = G.clean(JSON.parse(JSON.stringify(m))); }
    }
    const ab = G.clean(G.merge(a, b)), ba = G.clean(G.merge(b, a));
    assert.deepEqual(ab, ba);
    assert.deepEqual(G.clean(G.merge(ab, a)), ab, 'merging again changes nothing');
    const ids = ab.items.map(i => i.id); assert.equal(new Set(ids).size, ids.length, 'nothing twice');
    ab.items.forEach(i => assert(!(ab.gone[i.id] >= i.u), 'nothing deleted comes back'));
    [a, b].forEach(s => s.items.forEach(i => { const m = ab.items.find(x => x.id === i.id); if (m) assert(m.u >= i.u, 'the newer one is kept'); }));
  }
  const a = fresh(); G.add(a, 'main', 'milk', 10); const b = G.clean(JSON.parse(JSON.stringify(a)));
  G.check(b, b.items[0].id, true, 20); assert(G.clean(G.merge(a, b)).items[0].k > 0, 'a check on one shows on the other');
});

test('Cook Mode’s ingredients become things to buy', () => {
  const lines = ['2 cups flour, sifted', '3 large eggs', '400 g (14 oz) canned chickpeas', '1 tbsp olive oil', 'Salt and pepper to taste', '2 onions, finely chopped'];
  assert.deepEqual(lines.map(G.ingredient).map(x => x && G.label(x) + (x.q != null && !x.un ? ' x' + x.q : '') + (x.m ? ' (' + x.m + ')' : '')), ['flour (2 cups)', 'large eggs x3', '400 g canned chickpeas', 'olive oil (1 tbsp)', null, 'onions x2']);
});

test('compare prices: the same price per unit is the same, not "cheaper by 0.00"; a typed currency sign is fine', () => {
  let wrong = 0;
  for (let p = 1; p < 300; p++) for (const k of [2, 3, 4, 6, 7, 12]) { const r = G.compare([{ p: (p / 100).toFixed(2), a: '100 g' }, { p: (p * k / 100).toFixed(2), a: 100 * k + ' g' }]); if (r.best >= 0 || r.diff || r.pct) wrong++; }
  assert.equal(wrong, 0, 'one was called cheaper');                  // 413 of 1794 before
  const r = G.compare([{ p: '1.10', a: '1 l' }, { p: '3.30', a: '3 l' }]); assert.equal(r.best, -1);
  const tea = G.compare([{ p: '3.99', a: '200' }, { p: '0.99', a: '40' }]); assert.equal(tea.best, 0, 'half a cent apart, but a fifth of the price'); assert.equal(tea.pct, 19);
  const three = G.compare([{ p: '1', a: '1 kg' }, { p: '5', a: '1 kg' }, { p: '2', a: '2 kg' }]); assert.equal(three.best, -1); assert.deepEqual(three.ties, [0, 2]);
  const d = G.compare([{ p: '$2.49', a: '500 g' }, { p: '€3.99', a: '1 kg' }]); assert.equal(d.best, 1); assert(Math.abs(d.rows[0].per - 4.98) < 1e-9);
});

console.log(n + ' right');
