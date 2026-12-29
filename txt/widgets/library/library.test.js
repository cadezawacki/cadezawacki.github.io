/* Widget Library without a page — run with: node txt/widgets/library/library.test.js
 * What is listed and where, what a search finds, favorites (starred, sorted, two devices that meet),
 * and that every widget of the manifest has a shelf. */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const L = require('./library.js'), K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const row = (id, name, o) => Object.assign({ kind: 'widget', id, name, description: '', icon: '', tags: '', category: 'home' }, o);
const LIST = [
  row('chess', 'Chess', { category: 'board', tags: 'chess,board,game', description: 'Classic chess against the computer' }),
  row('chessclock', 'Chess Clock', { category: 'party', tags: 'clock,chess,timer', description: 'Two players, two clocks' }),
  row('timer', 'Timer', { category: 'plan', tags: 'pomodoro,countdown,stopwatch', description: 'Pomodoro, countdown, stopwatch' }),
  row('keepers', 'The Keepers of Forgotten Things', { category: 'story', tags: 'mystery,story,game' }),
  row('split', 'Split the Bill', { category: 'money', tags: 'tip,restaurant,money', description: 'Who pays what' }),
  row('colorpour', 'Color Pour', { category: 'puzzle', tags: 'tubes,water,puzzle,game', since: '2026-12-29' }),
  row('', 'Zen Mode', { category: 'write', tags: 'focus' }), row('', 'Next Bookmark', { category: 'command' }),
  row('library', 'Widget Library', { category: 'app' }), { kind: 'script', name: 'Sort lines' }, row('odd', 'Odd Game', { category: 'nonsense', tags: 'odd,game' }), row('plain', 'Plain', { category: '' })
];
const rows = L.rowsOf(LIST), names = list => list.map(r => r.name), day = K.dayNo('2026-12-30');

test('what is listed: widgets, without itself and without commands', () => {
  assert.deepEqual(names(rows), ['Chess', 'Chess Clock', 'Color Pour', 'The Keepers of Forgotten Things', 'Odd Game', 'Plain', 'Split the Bill', 'Timer', 'Zen Mode']);
  assert.equal(rows.find(r => r.name === 'Zen Mode').key, '~zen mode');
  assert.equal(rows.find(r => r.id === 'odd').cat, 'action'); assert.equal(rows.find(r => r.id === 'plain').cat, 'home');
});

test('the shelves: favorites, recent, new, then the categories', () => {
  const st = L.clean({ fav: [{ id: 'timer', u: 1, o: 2 }, { id: 'chess', u: 1, o: 1 }, { id: 'no longer there', u: 1, o: 0 }] });
  const s = L.shelves(rows, st, { timer: 90, split: 50, '~zen mode': 70, gone: 99 }, day), by = {}; s.forEach(x => { by[x.id] = names(x.rows); });
  assert.deepEqual(s.map(x => x.id), ['fav', 'recent', 'new', 'write', 'plan', 'home', 'money', 'puzzle', 'board', 'action', 'story', 'party']);
  assert.deepEqual(by.fav, ['Chess', 'Timer']);
  assert.deepEqual(by.recent, ['Zen Mode', 'Split the Bill']);                  // not again what is a favorite
  assert.deepEqual(by.new, ['Color Pour']); assert.deepEqual(by.plan, ['Timer']);
  const later = L.rowsOf([row('b', 'Beta', { since: '2026-12-30' }), row('z', 'Zeta', { since: '2026-12-29' }), row('a', 'Alpha', { since: '2026-12-29' }), row('d', 'Delta', { since: '2026-12-30' }), row('g', 'Gamma', { since: '2026-12-29T18:00' })]);
  assert.deepEqual(names(L.shelves(later, st, {}, day).find(x => x.id === 'new').rows), ['Beta', 'Delta', 'Gamma', 'Alpha', 'Zeta']);        // the latest first
  assert.deepEqual(L.shelves(rows, L.clean({}), {}, day + L.NEW_DAYS).map(x => x.id).slice(0, 2), ['fav', 'write']);         // no longer new
});

test('a search: names before tags before descriptions, every word counts', () => {
  const find = q => names(L.find(rows, q));
  assert.deepEqual(find('chess'), ['Chess', 'Chess Clock']); assert.equal(find('clock')[0], 'Chess Clock');
  assert.deepEqual(find('stopwatch'), ['Timer']); assert.deepEqual(find('pays'), ['Split the Bill']);
  assert.deepEqual(find('chess computer'), ['Chess']); assert.deepEqual(find('board'), ['Chess']);
  assert.equal(find('colorpour')[0], 'Color Pour'); assert.equal(find('KEEPERS')[0], 'The Keepers of Forgotten Things');
  assert.deepEqual(find('qwxyz'), []); assert.deepEqual(find('  '), []);
  assert(L.score('chess', rows[0]) === 1000 && L.score('timer', rows.find(r => r.id === 'chessclock')) === 700);
});

test('favorites: star, sort, unstar', () => {
  const st = L.clean({});
  ['a', 'b', 'c', 'd'].forEach((k, i) => L.star(st, k, true, 100 + i));
  assert.deepEqual(L.favorites(st), ['a', 'b', 'c', 'd']);
  L.star(st, 'a', true, 200); assert.equal(st.fav.length, 4);
  L.move(st, ['d', 'a', 'b', 'c'], 300); assert.deepEqual(L.favorites(st), ['d', 'a', 'b', 'c']);
  L.star(st, 'a', false, 400); assert.deepEqual(L.favorites(st), ['d', 'b', 'c']); assert.equal(st.gone.a, 400);
  L.star(st, 'a', true, 350); assert.deepEqual(L.favorites(st), ['d', 'b', 'c', 'a']); assert(!st.gone.a && st.fav.find(f => f.id === 'a').u > 400);       // a clock that runs behind
  L.star(st, 'x', true, 500); L.move(st, ['c', 'd', 'b', 'a'], 600);            // x isn't there on this device: the others still sort
  assert.deepEqual(L.favorites(st).filter(k => k !== 'x'), ['c', 'd', 'b', 'a']);
});

test('two devices that meet keep what was done last', () => {
  const copy = x => JSON.parse(JSON.stringify(x)), a = L.clean({}); ['a', 'b', 'c'].forEach((k, i) => L.star(a, k, true, 100 + i));
  const b = copy(a);
  L.star(a, 'b', false, 200); L.star(b, 'd', true, 210); L.move(b, ['c', 'a', 'b', 'd'], 220);
  const m = L.merge(copy(a), copy(b)), w = L.merge(copy(b), copy(a));
  assert.deepEqual(m, w); assert.deepEqual(L.merge(copy(m), copy(m)), m);
  assert(L.favorites(m).includes('d') && L.favorites(m)[0] === 'c');
  const p = copy(m), q = copy(m); L.star(p, 'c', false, 300); assert(!L.favorites(L.merge(p, q)).includes('c'));
  L.star(q, 'c', false, 310); L.star(q, 'c', true, 320); assert(L.favorites(L.merge(p, q)).includes('c'));
});

test('odd data does no harm', () => {
  assert.deepEqual(L.clean({ fav: 'x', gone: 5 }), { fav: [], gone: {} });
  assert.deepEqual(L.clean({ fav: [null, {}, { id: 'a' }, { id: 'a' }, { id: 7 }], gone: { b: 'x', c: 5, a: 9 } }), { fav: [{ id: 'a', u: 0, o: 0 }], gone: { c: 5 } });
});

test('a surprise: rather one that was never opened', () => {
  const used = {}; rows.forEach((r, i) => { used[r.key] = 100 + i; }); delete used.split; delete used.odd;
  for (let i = 0; i < 20; i++) assert(['split', 'odd'].includes(L.surprise(rows, used, () => i / 20).id));
  assert.equal(L.surprise(rows, used, () => 0.99, rows.find(r => r.id === 'split')).id, 'odd');
  used.split = 5; used.odd = 6; assert.equal(L.surprise(rows, used, () => 0).id, 'split');
  assert.equal(L.surprise([], {}, () => 0), null);
});

test('every widget of the manifest has a shelf', () => {
  const ids = new Set(L.CATS.map(c => c[0])), all = JSON.parse(fs.readFileSync(path.join(__dirname, '../../manifest.json'), 'utf8')).modules.filter(m => m.type === 'widget');
  assert.equal(ids.size, L.CATS.length);
  assert.deepEqual(all.filter(m => !ids.has(m.category)).map(m => m.id + ': ' + m.category), []);
  assert.deepEqual(all.filter(m => m.since && !/^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/.test(m.since)).map(m => m.id), []);
});

console.log(n + ' passed');
