/* Flashcards without a page — run with: node txt/widgets/flashcards/flashcards.test.js
 * The schedule (new cards, known, half known, forgotten, late ones), what a sitting is made of,
 * cards from all kinds of text, and what two devices keep when they meet. */
'use strict';
const assert = require('assert');
const M = require('./flashcards.js');
const { AGAIN, HARD, GOOD, EASY } = M;
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const T = 20000;

test('a new card: twice right today, then tomorrow', () => {
  const a = M.grade(null, GOOD, T, 'x'); assert(a.soon > 0); assert.equal(a.s[0], T); assert.equal(a.s[5], T);
  const b = M.grade(a.s, GOOD, T, 'x'); assert.equal(b.soon, 0); assert.deepEqual(b.s.slice(0, 2), [T + 1, 1]);
  assert.deepEqual(M.grade(null, EASY, T, 'x').s.slice(0, 2), [T + 4, 4]);
  assert(M.grade(null, AGAIN, T, 'x').soon < M.grade(null, HARD, T, 'x').soon);
});

test('known cards wait longer and longer, never less than a day more, never more than three years', () => {
  let s = [T, 1, 2.5, 2, 0, T - 1], was = 1;
  for (let i = 0; i < 20; i++) { const r = M.grade(s, GOOD, s[0], 'c'); assert(r.s[1] === 1095 || r.s[1] > was); assert.equal(r.s[0], s[0] + r.s[1]); assert.equal(r.soon, 0); was = r.s[1]; s = r.s; }
  assert.equal(was, 1095);
});

test('hard < good < easy, whatever the card', () => {
  for (let iv = 1; iv < 400; iv += 7) for (const ez of [1.3, 2, 2.5, 3.2]) {
    const s = [T, iv, ez, 3, 0, T - 9], [h, g, e] = [HARD, GOOD, EASY].map(x => M.grade(s, x, T, 'k').s[1]);
    assert(h > iv && h <= g && g <= e, [iv, ez, h, g, e].join());
  }
});

test('forgotten: asked again today, then from the start with a lower ease', () => {
  const r = M.grade([T, 60, 2.5, 6, 0, T - 90], AGAIN, T, 'x');
  assert(r.soon > 0); assert.deepEqual(r.s, [T, 0, 2.3, 0, 1, T - 90]);
  const again = M.grade(M.grade(r.s, GOOD, T, 'x').s, GOOD, T, 'x'); assert.equal(again.s[1], 1); assert.equal(again.s[4], 1);
  let s = r.s; for (let i = 0; i < 40; i++) s = M.grade(s, AGAIN, T, 'x').s; assert.equal(s[2], 1.3);
});

test('late and still known: the time it waited counts', () => {
  const s = [T, 10, 2.5, 4, 0, T - 40]; assert(M.grade(s, GOOD, T + 20, 'x').s[1] > M.grade(s, GOOD, T, 'x').s[1]);
});

const deck = (id, o) => Object.assign({ id, u: 1, o: 1, name: id, new: 2, both: 0, voice: '' }, o);
const card = (id, d, s, r) => { const c = { id, u: 1, o: 1, d, f: 'f' + id, b: 'b' + id }; if (s) c.s = s; if (r) c.r = r; return c; };
test('a sitting: due cards, then new ones up to the number a day', () => {
  const st = { decks: [deck('a'), deck('b', { new: 0 })], cards: [card('1', 'a', [T - 3, 5, 2.5, 2, 0, T - 9]), card('2', 'a', [T + 1, 5, 2.5, 2, 0, T - 9]), card('3', 'a'), card('4', 'a'), card('5', 'a'), card('6', 'b'), card('7', 'b', [T, 5, 2.5, 2, 0, T - 9])] };
  let q = M.queue(st, '', T); assert.deepEqual(q.due.map(x => x.c.id), ['1', '7']); assert.deepEqual(q.fresh.map(x => x.c.id), ['3', '4']);
  st.cards[2].s = [T + 1, 1, 2.5, 2, 0, T]; q = M.queue(st, 'a', T); assert.deepEqual(q.fresh.map(x => x.c.id), ['4']);      // one of the two was learned today
  assert.deepEqual(M.queue(st, 'a', T + 1).fresh.map(x => x.c.id), ['4', '5']);
  assert.deepEqual(M.ahead(st, T, 4), [2, 2, 0, 0]);
});
test('both ways: back → front comes once front → back is known', () => {
  const st = { decks: [deck('a', { both: 1, new: 9 })], cards: [card('1', 'a'), card('2', 'a', [T + 3, 3, 2.5, 2, 0, T - 3]), card('3', 'a', [T + 3, 3, 2.5, 2, 0, T - 3], [T, 2, 2.5, 2, 0, T - 2])] };
  const q = M.queue(st, 'a', T); assert.deepEqual(q.due.map(x => x.c.id + x.r), ['31']); assert.deepEqual(q.fresh.map(x => x.c.id + x.r), ['10', '21']);
});

const pairs = (t, strict) => M.parse(t, strict).map(x => x.f + '>' + x.b);
test('cards from text', () => {
  assert.deepEqual(pairs('- Hund :: dog\n- Katze :: cat'), ['Hund>dog', 'Katze>cat']);
  assert.deepEqual(pairs('Hund\tdog\textra\nKatze\tcat'), ['Hund>dog', 'Katze>cat']);
  assert.deepEqual(pairs('| Word | Meaning |\n|---|:-:|\n| Hund | dog |\n| Katze | cat |'), ['Hund>dog', 'Katze>cat']);
  assert.deepEqual(pairs('Hund – dog\nKatze - cat\nwell-known – famous'), ['Hund>dog', 'Katze>cat', 'well-known>famous']);
  assert.deepEqual(pairs('1. Hund = dog\n2. Katze = cat'), ['Hund>dog', 'Katze>cat']);
  assert.deepEqual(pairs('Hund: dog\nKatze: cat'), ['Hund>dog', 'Katze>cat']);
  assert.deepEqual(pairs('"Hello, you",Hallo\n"say ""hi""",sagen'), ['Hello, you>Hallo', 'say "hi">sagen']);
  assert.deepEqual(pairs('Q: What is it?\nA: A cat\nwith a hat\n\n**Q:** And?\n**A:** Yes'), ['What is it?>A cat\nwith a hat', 'And?>Yes']);
  assert.deepEqual(pairs(''), []); assert.deepEqual(pairs('just a line\nand another one'), []);
});
test('CSV and TSV as spreadsheets write them: quoted fields with commas, tabs, quotes and line breaks', () => {
  const csv = '\ufeffHund,dog\n"Katze, die","cat\nfeline"\n"say ""hi""","sag ""hallo"""\r\nMaus,mouse\n';
  assert.deepEqual(M.parse(csv), [{ f: 'Hund', b: 'dog' }, { f: 'Katze, die', b: 'cat\nfeline' }, { f: 'say "hi"', b: 'sag "hallo"' }, { f: 'Maus', b: 'mouse' }]);
  assert.deepEqual(M.parse('Hund\tdog\n"Katze\tdie"\t"cat\nfeline"\n"quoted"\tx\n5" screen\tBildschirm'), [{ f: 'Hund', b: 'dog' }, { f: 'Katze\tdie', b: 'cat\nfeline' }, { f: 'quoted', b: 'x' }, { f: '5" screen', b: 'Bildschirm' }]);
  assert.equal(M.parse('"Hello :: Hallo\nCat :: Katze\nDog :: Hund').length, 3, 'a quote that never ends changes nothing');
});
test('a whole note: only what is certainly a card', () => {
  const note = '# Spanish\nSome words - with a dash\n\nperro :: dog\ntodo: buy milk\ngato :: cat\n';
  assert.deepEqual(pairs(note, true), ['perro>dog', 'gato>cat']); assert.deepEqual(pairs('a, b\nc - d\nx: y', true), []);
});

test('two devices: the newer edit wins, deleted stays deleted, the same whoever is first', () => {
  const a = M.clean({ decks: [deck('a', { u: 5, name: 'new name' })], cards: [card('1', 'a'), Object.assign(card('2', 'a', [T, 1, 2.5, 1, 0, T]), { u: 9 })], gone: {}, log: { '2026-12-28': [5, 4] } });
  const b = M.clean({ decks: [deck('a', { u: 2 }), deck('b')], cards: [card('2', 'a'), card('3', 'b')], gone: { 1: 7 }, log: { '2026-12-28': [7, 3], '2026-12-29': [1, 1] } });
  const m = M.merge(a, b);
  assert.deepEqual(m, M.merge(b, a)); assert.deepEqual(M.clean(M.merge(m, a)), M.clean(m));
  assert.equal(m.decks[0].name, 'new name'); assert.deepEqual(m.cards.map(c => c.id).sort(), ['2', '3']); assert.equal(m.cards.find(c => c.id === '2').s[1], 1);
  assert.deepEqual(m.log, { '2026-12-28': [7, 4], '2026-12-29': [1, 1] }); assert.equal(m.gone['1'], 7);
});
test('nonsense is thrown out', () => {
  assert.deepEqual(M.clean({}), { decks: [], cards: [], gone: {}, log: {} });
  const c = M.clean({ decks: [{ id: 'a', new: 'x' }, null, 5], cards: [{ id: '1', d: 'a', f: 'q', b: 2, s: [1, 2] }, { id: '2', d: 'zz' }], log: { x: 1 } });
  assert.equal(c.decks.length, 1); assert.equal(c.cards.length, 1); assert.equal(c.cards[0].b, '2'); assert(!('s' in c.cards[0]));
});

console.log(n + ' right');
