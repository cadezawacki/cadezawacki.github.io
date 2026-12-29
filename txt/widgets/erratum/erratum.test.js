/* The Erratum: rules tests. node txt/widgets/erratum/erratum.test.js */
'use strict';
const assert = require('assert');
const R = require('./erratum.js');
const B = require('./erratum-book.js');

let n = 0;
function test(name, fn) {
  try { fn(); n++; console.log('ok   ' + name); }
  catch (e) { console.log('FAIL ' + name + '\n     ' + (e && e.message)); process.exitCode = 1; }
}
const CASES = R.flat(B);
const words = s => String(s || '').split(/\s+/).filter(Boolean).length;

test('the book has at least sixty cases in six chapters', () => {
  assert.strictEqual(B.chapters.length, 6);
  assert.ok(CASES.length >= 60, CASES.length + ' cases');
  B.chapters.forEach((ch, i) => assert.ok(ch.cases.length >= 10, 'chapter ' + (i + 1)));
});

test('every ordinance parses, and every word in it is known', () => {
  Object.keys(B.ords).forEach(id => {
    const t = R.tokens(B.ords[id].text);
    R.parse(t);
    t.forEach(x => assert.ok(x.L || /^[.,]$/.test(x.s) || /^(a|an|the|may|must|be|is|than|feet|foot|tons|ton|that|it|not|unless|carrying|pulled|by|from|in|group|of|every|anything|anyone|any|carry|have|crossing|entering|leaving)$/i.test(x.s), id + ': ' + x.s));
  });
});

test('every reference exists: cast, tricks, wardens, places, drawer words', () => {
  Object.keys(B.cast).forEach(id => (B.cast[id].tricks || []).forEach(t => assert.ok(B.tricks[t], id + ' trick ' + t)));
  CASES.forEach(c => {
    c.ords.forEach(id => assert.ok(B.ords[id], c.n + ' ord ' + id));
    c.at.forEach(a => { assert.ok(B.wardens[a[1]], c.n + ' warden ' + a[1]); assert.ok(R.LEX[a[0]] && R.LEX[a[0]].pos === 'PLACE', c.n + ' place ' + a[0]); });
    c.who.forEach(w => { assert.ok(B.cast[w[0]], c.n + ' cast ' + w[0]); assert.ok(['', 'go', 'no', 'calm'].indexOf(w[1]) >= 0, c.n + ' goal ' + w[1]); ((w[2] && w[2].tricks) || []).forEach(t => assert.ok(B.tricks[t], c.n + ' trick ' + t)); });
    (c.star || []).forEach(s => assert.ok(c.who.some(w => w[0] === s[0]), c.n + ' star ' + s[0]));
    c.drawer.forEach(w => assert.ok(R.LEX[w], c.n + ' drawer ' + w));
    assert.ok(c.title, c.n + ' has a title');
  });
});

test('the story: every case has its dispatch, headline and news; no dispatch over sixty words', () => {
  CASES.forEach(c => {
    assert.ok(c.intro && c.head && c.news, 'case ' + c.n);
    assert.ok(words(c.intro) <= 60, 'case ' + c.n + ' intro has ' + words(c.intro) + ' words');
    assert.ok(words(c.news) <= 70, 'case ' + c.n + ' news has ' + words(c.news) + ' words');
    if (c.star && c.star.length) assert.ok(c.starLine && c.missLine, 'case ' + c.n + ' star lines');
  });
  B.chapters.forEach((ch, i) => assert.ok(ch.open && words(ch.open) <= 120, 'chapter ' + (i + 1)));
  const last = CASES[CASES.length - 1];
  Object.keys(last.endings).forEach(k => assert.ok(B.endings[last.endings[k]], 'ending ' + last.endings[k]));
});

// every case, for every way the earlier cases could have been solved: the text as it stands fails, at least one
// erratum in the drawer wins, never more than three do, a star that is offered can be earned, and the extra
// words of Hard solve nothing
let states = 0, checked = 0;
test('every case can be won, in every version of the book the earlier errata make', () => {
  const later = {};                           // ordinance → the last case that reads it
  CASES.forEach(c => c.ords.forEach(id => { later[id] = c.n; }));
  let open = [{}];
  CASES.forEach(c => {
    const next = {};
    open.forEach(hist => {
      const b = R.build(B, c, hist, false);
      checked++;
      assert.ok(!R.day(b.texts, b.at, b.who, b.star).win, 'case ' + c.n + ' wins as it stands ' + JSON.stringify(hist));
      const all = R.tries(b.texts, b.at, b.who, b.star, b.drawer, b.lock), wins = all.filter(x => x.win);
      assert.ok(wins.length >= 1, 'case ' + c.n + ' cannot be won ' + JSON.stringify(hist));
      assert.ok(wins.length <= 3, 'case ' + c.n + ' has ' + wins.length + ' answers');
      if (b.star.length) assert.ok(wins.some(x => x.star), 'case ' + c.n + ': its star cannot be earned');
      const extra = R.decoys(b.texts, b.at, b.who, b.star, b.drawer, 'erratum:' + c.n, b.lock);
      if (extra.length) assert.ok(!R.tries(b.texts, b.at, b.who, b.star, extra, b.lock).some(x => x.win), 'case ' + c.n + ': a Hard word wins');
      wins.forEach(x => {
        const id = c.ords[x.o], h = Object.assign({}, hist);
        if (later[id] > c.n) h[c.n] = [id, x.i, x.w];
        next[JSON.stringify(h)] = h;
      });
    });
    open = Object.keys(next).map(k => next[k]);
    states = Math.max(states, open.length);
  });
});

test('the endings: the last case has an answer for each ending', () => {
  const c = CASES[CASES.length - 1], b = R.build(B, c, {}, false);
  const wins = R.tries(b.texts, b.at, b.who, b.star, b.drawer, b.lock).filter(x => x.win);
  const got = {}; wins.forEach(x => { got[c.endings[x.o]] = 1; });
  assert.strictEqual(Object.keys(got).length, Object.keys(c.endings).length);
  assert.ok(R.build(B, CASES[19], {}, false).lock.some(Boolean), 'case 20 keeps No. 1 sealed');
});

test('the warden who cannot read numbers above twelve', () => {
  const w = { lots: 12 }, law = R.makeLaw([R.parse(R.tokens('No vehicle heavier than fifteen tons may cross the bridge.'))], 'bridge', w);
  const e = R.entity({ is: ['vehicle'], m: { weight: 40 } });
  assert.strictEqual(R.judge(e, law).v, true);
});

test('the slow clock and the automatic warden', () => {
  const t = R.tokens('No cart may enter the market before morning.'), e = R.entity({ is: ['vehicle', 'cart'], time: 9.5 });
  assert.strictEqual(R.judge(e, R.makeLaw([R.parse(t)], 'market', {})).v, true);
  assert.strictEqual(R.judge(e, R.makeLaw([R.parse(t)], 'market', { slow: 1 })).v, false);
  const d = [R.parse(R.tokens('A goat is any animal with a bell.')), R.parse(R.tokens('No goat may cross the bridge.'))];
  const g = R.entity({ is: ['animal', 'goat'], n: { leg: 4 } });
  assert.strictEqual(R.judge(g, R.makeLaw(d, 'bridge', {})).v, true);
  assert.strictEqual(R.judge(g, R.makeLaw(d, 'bridge', { noDefs: true })).v, false);
});

test('a resident who is stopped tries a trick the wording allows', () => {
  const c = CASES[1], b = R.build(B, c, {}, false), t = b.texts.slice(), i = t[0].findIndex(x => x.L === 'two');
  t[0] = R.swap(t[0], i, 'five');
  const r = R.day(t, b.at, b.who, b.star), timber = r.who.find(w => w.id === 'timber');
  assert.strictEqual(timber.out, 'trick');
  assert.ok(timber.ev.some(x => x.k === 'trick' && x.id === 'wheeloff'));
});

test('words agree: a and an, one wheel, two wheels', () => {
  assert.ok(/^An elephant is any vehicle/.test(R.render(R.swap(R.tokens('A cart is any vehicle with fewer than three wheels.'), 1, 'elephant'))));
  const u = R.tokens('A barrow is anything with one wheel.');
  assert.ok(/with two wheels/.test(R.render(R.swap(u, 5, 'two'))));
  assert.ok(/No horse/.test(R.render(R.swap(R.tokens('No cart may cross the bridge.'), 1, 'horse'))));
});

test('kept data is cleaned: junk, wrong types and old shapes', () => {
  [undefined, null, 5, 'x', [], { at: 'many' }, { at: -4, res: 'no' }, { res: { 1: 'x', 2: { w: ['n214', 1, 'goat'], s: 7 }, 999999: { w: [] } } }, { seen: [1, 2], ends: 'all', d: { '2026-12-01': 9 } }].forEach(raw => {
    const s = R.clean(raw);
    assert.ok(s.at >= 1 && s.at <= 999);
    assert.ok(s.res && typeof s.res === 'object' && s.seen && s.ends && s.d && s.as);
    Object.keys(s.res).forEach(k => { assert.ok(Array.isArray(s.res[k].w) && s.res[k].w.length === 3); assert.ok(s.res[k].s === 0 || s.res[k].s === 1); });
    Object.keys(s.d).forEach(k => assert.ok(s.d[k] === 1 || s.d[k] === 2));
    JSON.stringify(s);
  });
  const ok = R.clean({ at: 5, res: { 1: { w: ['n214', 1, 'goat'], s: 1 } } });
  assert.strictEqual(ok.at, 5); assert.strictEqual(ok.res[1].s, 1);
});

test('two devices merge: the furthest case, every star, every trick seen', () => {
  const a = R.clean({ at: 7, res: { 1: { w: ['n214', 1, 'goat'], s: 0 } }, seen: { hat: 1 }, d: { '2026-12-01': 1 } });
  const b = R.clean({ at: 3, res: { 1: { w: ['n214', 1, 'goat'], s: 1 }, 2: { w: ['n215', 6, 'four'], s: 0 } }, seen: { split: 1 }, d: { '2026-12-01': 2 } });
  const m = R.merge(a, b), m2 = R.merge(b, a);
  assert.strictEqual(m.at, 7); assert.strictEqual(m.res[1].s, 1); assert.ok(m.res[2]); assert.ok(m.seen.hat && m.seen.split); assert.strictEqual(m.d['2026-12-01'], 2);
  assert.deepStrictEqual(m, m2);
});

test('the daily docket and the archive make winnable cases, the same each time', () => {
  ['daily:2026-12-29', 'daily:2027-01-01', 'arc:1', 'arc:7', 'arc:20'].forEach((seed, k) => {
    const g = R.gen(B, seed, 1 + (k % 4)), g2 = R.gen(B, seed, 1 + (k % 4));
    assert.deepStrictEqual(g.drawer, g2.drawer);
    assert.ok(!R.day(g.texts, g.at, g.who, g.star).win, seed + ' wins as it stands');
    const wins = R.tries(g.texts, g.at, g.who, g.star, g.drawer).filter(x => x.win);
    assert.ok(wins.length >= 1 && wins.length <= 2, seed + ': ' + wins.length);
    assert.ok(words(g.c.intro) <= 60);
  });
});

test('broken book data does not crash the rules', () => {
  const bad = { wardens: {}, tricks: {}, cast: { x: { name: 'x', is: ['person'], tricks: ['nope'] } }, ords: { o: { no: 1, text: 'No person may cross the bridge.' } }, chapters: [{ title: 't', cases: [{ title: 't', ords: ['o'], at: [['bridge', 'missing']], drawer: ['cart', 'zzz'], who: [['x', 'no'], ['ghost', 'go']] }] }] };
  const c = R.flat(bad)[0], b = R.build(bad, c, { 99: ['o', 1, 'zzz'], x: 'junk' }, false);
  R.tries(b.texts, b.at, b.who, b.star, b.drawer, b.lock);
  assert.ok(R.textOf(bad, 'o', 5, { 1: ['o', 1, 'not-a-word'], 2: null }).length > 3);
});

console.log(n + ' right' + (states ? '  (' + checked + ' case versions checked)' : ''));
