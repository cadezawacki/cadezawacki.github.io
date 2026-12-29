/* Sheepdog without a page — run with: node txt/widgets/sheepdog/sheepdog.test.js
 * Every field of the year is played to the end by the robot dog through the real rules, on Relaxed;
 * dailies and gather rounds too. The story's references all exist, kept data that is broken or strange
 * does not crash, and what two devices keep when they meet is the same either way round. */
'use strict';
const assert = require('assert');
const G = require('./sheepdog.js');
const FIELDS = require('./sheepdog-fields.js');
const STORY = require('./sheepdog-story.js');
let n = 0;
const test = (name, fn) => { const t0 = Date.now(); fn(); n++; console.log('ok   ' + name + '  (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)'); };
// the robot is a dog, not a solver: when a run goes wrong it gets another morning (another seed for the flock)
const SEEDS = ['p', 'a', 'b', 'c'];
function win(def, diff, seeds) {
  for (const s of seeds || SEEDS) { const r = G.botRun(G.compile(def), diff || 'relaxed', 900, s); if (r.won) return Object.assign(r, { seed: s }); }
  return null;
}
const words = t => t.split(/\s+/).filter(Boolean).length;

test('75 fields in 7 parts, each with its own key and id, all of them made into a field', () => {
  assert.equal(FIELDS.parts.length, 7);
  assert(FIELDS.list.length >= 75, FIELDS.list.length + ' fields');
  const ids = new Set(), keys = new Set();
  FIELDS.list.forEach((f, i) => {
    assert(!ids.has(f.id) && !keys.has(f.key), 'twice: ' + f.key); ids.add(f.id); keys.add(f.key);
    assert(/^\d\d$/.test(f.id) && Number(f.id) === i + 1, f.key);
    assert(f.part >= 1 && f.part <= 7 && f.name, f.key);
    const L = G.compile(f);
    assert(L.w > 10 && L.h > 10 && L.pens.length && G.create(L, { diff: 'relaxed', seed: 't' }).sheep.length > 0, f.key);
    (f.coach || []).forEach(c => assert(Array.isArray(c) && typeof c[1] === 'string' && c[1].length < 90, f.key + ' coach'));
  });
  FIELDS.parts.forEach((p, i) => assert(FIELDS.list.filter(f => f.part === i + 1).length >= 9, p.name));
  assert.equal(FIELDS.list.filter(f => f.finale).length, 2);
  assert.equal(FIELDS.list.filter(f => f.course).length >= 4, true);
});

test('every field can be won on Relaxed, played to the end by the robot dog', () => {
  const late = [];
  FIELDS.list.forEach(f => { const r = win(f); assert(r, 'field ' + f.id + ' ' + f.key + ' not won'); if (r.seed !== 'p') late.push(f.key); });
  if (late.length) console.log('     won on a second morning: ' + late.join(', '));
});

test('dailies for a month and ten gather rounds can be won, and are the same every time', () => {
  const day0 = Date.UTC(2027, 0, 1);
  for (let i = 0; i < 30; i += 2) {
    const day = new Date(day0 + i * 864e5).toISOString().slice(0, 10), def = G.dailyDef(day);
    assert.deepEqual(G.dailyDef(day), def);
    assert(win(def, 'relaxed', ['x', 'a', 'b', 'c']), 'daily ' + day);
  }
  for (let r = 1; r <= 10; r++) assert(win(G.gatherDef(r, 'test'), 'relaxed', ['g' + r, 'a', 'b']), 'gather ' + r);
  assert.notDeepEqual(G.dailyDef('2027-01-01'), G.dailyDef('2027-01-02'));
});

test('the free meadow runs a long while and nothing goes astray', () => {
  ['spring', 'summer', 'autumn', 'winter'].forEach(s => {
    const W = G.create(G.compile(G.meadowDef(s)), { diff: 'normal', seed: 'm' }), M = {};
    for (let i = 0; i < 2400; i++) G.step(W, G.robot(W, M));
    W.sheep.forEach(a => assert(isFinite(a.x) && isFinite(a.y) && a.x >= -1 && a.y >= -1 && a.x <= W.L.w + 1 && a.y <= W.L.h + 1, s));
    assert(isFinite(W.dog.x) && isFinite(W.dog.y));
  });
});

test('strange input to the dog does not break the field', () => {
  const W = G.create(G.compile(FIELDS.list[4]), { diff: 'hard', seed: 'z' });
  const junk = [null, {}, { go: { x: NaN, y: 3 } }, { go: { x: 1e9, y: -1e9 } }, { stick: { x: Infinity, y: 0 } }, { lie: 1, bark: 1, whistle: 'nope' }, { go: 'x' }];
  for (let i = 0; i < 900; i++) G.step(W, junk[i % junk.length]);
  assert(isFinite(W.dog.x) && isFinite(W.dog.y) && W.sheep.every(a => isFinite(a.x) && isFinite(a.y)));
});

test('difficulty changes the sheep, the clock and the wolf', () => {
  const D = G.DIFF; assert(D.relaxed.nerve < D.normal.nerve && D.normal.nerve < D.hard.nerve);
  assert(D.relaxed.time > D.hard.time && D.relaxed.calm > D.hard.calm && D.relaxed.wolf < D.hard.wolf);
  const f = FIELDS.list.find(x => x.key === 'trial1'), a = G.create(G.compile(f), { diff: 'relaxed', seed: 'q' }), b = G.create(G.compile(f), { diff: 'hard', seed: 'q' });
  assert.notEqual(a.D, b.D);
  // the robot on Normal wins a few early fields too, but more slowly than on Relaxed
  ['yard', 'slow', 'lie'].forEach(k => assert(win(FIELDS.list.find(x => x.key === k), 'normal'), k + ' on Normal'));
});

test('the story: every scene is reachable, every field it names exists, beats are short', () => {
  const keys = new Set(FIELDS.list.map(f => f.key)), ids = new Set();
  STORY.all.forEach(sc => {
    assert(!ids.has(sc.id), 'scene twice: ' + sc.id); ids.add(sc.id);
    assert(/^[a-z0-9-]{1,24}$/.test(sc.id) && sc.title && sc.beats.length >= 1 && sc.pic, sc.id);
    sc.beats.forEach(b => { assert(words(b) <= 60, sc.id + ': ' + words(b) + ' words'); assert.equal((b.match(/\*/g) || []).length % 2, 0, sc.id + ' stars'); assert.equal((b.match(/_/g) || []).length % 2, 0, sc.id + ' tone'); });
    assert(/^(farm|city|show|kiln|gate|snow):(winter|spring|summer|autumn|snow):(day|dusk|night|fog)$/.test(sc.pic), sc.id + ' pic ' + sc.pic);
  });
  Object.keys(STORY.before).concat(Object.keys(STORY.after)).forEach(k => assert(keys.has(k), 'no field ' + k));
  const placed = new Set();
  [STORY.before, STORY.after].forEach(o => Object.values(o).forEach(l => l.forEach(sc => placed.add(sc.id))));
  Object.values(STORY.endings).forEach(l => l.forEach(sc => placed.add(sc.id)));
  placed.add(STORY.choice.id);
  STORY.all.forEach(sc => assert(placed.has(sc.id), 'never shown: ' + sc.id));
  // the choice leads to the two finales, the finales to endings that have names
  const fin = FIELDS.list.filter(f => f.finale).map(f => f.finale).sort();
  assert.deepEqual(STORY.choice.options.map(o => o.go).sort(), fin);
  assert(FIELDS.list.find(f => f.choiceAfter), 'a field before the choice');
  ['champion', 'second', 'home', 'home-calm'].forEach(k => assert(STORY.endings[k] && STORY.endings[k].length && STORY.endingNames[k], k));
  const total = STORY.all.reduce((a, sc) => a + sc.beats.reduce((b, t) => b + words(t), 0), 0);
  assert(total > 4000, total + ' words');
  console.log('     ' + STORY.all.length + ' scenes, ' + total + ' words');
});

test('American spelling and no stand-in text in what the player reads', () => {
  const text = STORY.all.map(sc => sc.title + ' ' + sc.beats.join(' ')).join(' ') + ' ' + FIELDS.list.map(f => f.name + ' ' + (f.coach || []).map(c => c[1]).join(' ')).join(' ');
  ['colour', 'favour', 'neighbour', 'grey', 'lorry', 'tyre', 'realise', 'centre', 'mum ', 'whilst', 'TODO', 'lorem', '???'].forEach(w => assert(!text.toLowerCase().includes(w.toLowerCase()), w));
});

test('kept data that is broken, empty or strange is cleaned and never crashes', () => {
  const bad = [{}, { f: null }, { f: 'x', read: 3, end: [], d: 'y' }, { at: 'DROP TABLE', f: { '01': { m: 99, t: -5, p: 1e9 }, '<b>': { m: 1 } } },
    { f: { '01': null, '02': 'won' }, read: { 'p-shelter': true, 'bad id!': 1 }, d: { 'not-a-day': { t: 3 }, '2027-01-01': { t: 'fast' } }, gather: 'lots', choice: 'moon' },
    JSON.parse('{"__proto__":{"x":1},"f":{"constructor":{"m":1}}}')];
  bad.forEach(b => {
    const o = G.clean(b);
    assert(o && typeof o.f === 'object' && typeof o.read === 'object' && typeof o.d === 'object' && Number.isFinite(o.gather));
    Object.values(o.f).forEach(x => assert(x.m >= 0 && x.m <= 7 && x.t >= 0 && x.t < 36000 && x.p >= 0 && x.p <= 100));
    assert(o.choice === '' || o.choice === 'home' || o.choice === 'national');
  });
  assert.equal(G.clean({ at: 'DROP TABLE' }).at, '');
});

test('two devices meeting keep the best of both, either way round', () => {
  const a = G.clean({ at: '12', f: { '01': { m: 1, t: 40, p: 0 }, '05': { m: 2, t: 90 } }, read: { 'p-shelter': 1 }, end: {}, d: { '2027-01-01': { t: 50, m: 1 } }, gather: 4 });
  const b = G.clean({ at: '20', f: { '01': { m: 4, t: 33 }, '07': { m: 7, t: 70 } }, read: { 'a-yard': 1 }, end: { home: 1 }, d: { '2027-01-01': { t: 60, m: 2 } }, gather: 2, choice: 'home' });
  const ab = G.merge(a, b), ba = G.merge(b, a);
  assert.deepEqual(ab, ba);
  assert.equal(ab.at, '20'); assert.equal(ab.f['01'].m, 5); assert.equal(ab.f['01'].t, 33); assert(ab.f['05'] && ab.f['07']);
  assert.equal(ab.d['2027-01-01'].t, 50); assert.equal(ab.gather, 4); assert(ab.read['p-shelter'] && ab.read['a-yard'] && ab.end.home);
  assert.deepEqual(G.merge(ab, ab), ab);
});

test('a whole year of play stays well under the space it may keep', () => {
  const f = {}, read = {}, d = {};
  FIELDS.list.forEach(x => { f[x.id] = { m: 7, t: 123.4, p: 100 }; });
  STORY.all.forEach(sc => { read[sc.id] = 1; });
  for (let i = 0; i < 3 * 365; i++) d[new Date(Date.UTC(2027, 0, 1) + i * 864e5).toISOString().slice(0, 10)] = { t: 321.5, m: 7 };
  const size = JSON.stringify(G.clean({ at: '75', f, read, end: { champion: 1, second: 1, home: 1, 'home-calm': 1 }, d, gather: 99, choice: 'home' })).length;
  assert(size < 190000, size + ' bytes');
  console.log('     three years of dailies and everything else: ' + Math.round(size / 1024) + ' KB');
});

test('medals: calm, quick and quiet are each earned on their own', () => {
  assert.equal(G.bits({ calm: true }), 1); assert.equal(G.bits({ quick: true, quiet: true }), 6);
  assert.equal(G.count(7), 3); assert.equal(G.count(0), 0); assert.equal(G.count(5), 2);
});

console.log(n + ' right');
