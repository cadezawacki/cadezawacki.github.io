/* Last Edition without a page — run with: node txt/widgets/lastedition/lastedition.test.js
 * Words are wrapped the same everywhere; a stroke strikes what it should; every story can be printed with three stars
 * through the real rules; every trap fires and says something; careless and random editors do badly later on;
 * Deadline sentences can be set; old and broken kept data becomes a sound state. */
'use strict';
const assert = require('assert');
const G = require('./lastedition.js');
const K = require('../../core/widget-kit.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 1500 ? '  (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)' : '')); };
const ids = L => L.order;

test('type: words wrap by the width table, the same on every device', () => {
  assert(G.wordWidth('mmm') > G.wordWidth('iii'));
  const L = G.build({ id: 'z1', h: 'x', t: 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen', over: 1 });
  const a = G.layout(L, new Set()), b = G.layout(L, new Set());
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert(a.lines >= 2 && L.room === a.lines - 1);
  a.words.forEach(w => assert(w.x + w.w <= G.MEASURE + 1e-9, 'a word runs past the column: ' + w.t));
});

test('a strike takes a phrase and what is in it; the pencil may write a shorter version', () => {
  const L = G.build({ id: 'z2', h: 'x', t: 'The man{q| allegedly} took {c|a red }bike. {o|He said {i|very }little.} It {a|was stolen~went}.', x: [['q', '', 'He did it!', 'bike']], over: 0 });
  const text = cut => G.layout(L, new Set(cut)).words.map(w => w.t).join(' ');
  assert.equal(text([]), 'The man allegedly took a red bike. He said very little. It was stolen.');
  assert.equal(text(['q', 'c']), 'The man took bike. He said very little. It was stolen.');
  assert.equal(text(['o']), 'The man allegedly took a red bike. It was stolen.');
  assert.equal(text(['i']), 'The man allegedly took a red bike. He said little. It was stolen.');
  assert.equal(text(['a']), 'The man allegedly took a red bike. He said very little. It went.');
  const alt = G.layout(L, new Set(['a'])).words.find(w => w.t === 'went.');
  assert(alt.alt && alt.ph === 'a', 'the written word brings the phrase back');
  assert.deepEqual(G.judge(L, ['q']).fired, [0]);
  assert.deepEqual(G.judge(L, ['c']).fired, []);
  // a struck phrase leaves one mark where it was
  const m = G.layout(L, new Set(['o', 'i'])).marks;
  assert.deepEqual(m.map(x => x.id), ['o']);
  assert.deepEqual(G.canon(L, ['o', 'i']), ['o']);
});

test('a rule fires only when what it needs is still in the paper', () => {
  const L = G.build({ id: 'z3', h: 'x', t: '{g|"I did it," said Sal.}{t| He was joking.} {b|Pad.}', x: [['t', 'g', 'He did it!', 'radio']], over: 0 });
  assert.deepEqual(G.judge(L, ['t']).fired, [0]);
  assert.deepEqual(G.judge(L, ['t', 'g']).fired, []);
  assert.equal(G.judge(L, ['t', 'g']).gem, false);
});

const STORIES = G.STORIES;
test(STORIES.length + ' stories: each is built, short, and its phrases leave clean text', () => {
  const seen = new Set();
  STORIES.forEach(s => {
    assert(!seen.has(s.id), 'twice: ' + s.id); seen.add(s.id);
    const L = G.build(s);
    assert(L.full >= 5 && L.full <= 9, s.id + ': ' + L.full + ' lines');
    assert(L.room >= 3 && L.room < L.full, s.id + ': room ' + L.room);
    assert(L.gem, s.id + ': no best line');
    assert(!/colour|grey|centre|cancelled/i.test(s.t), s.id + ': British spelling');
    ids(L).forEach(id => {
      const t = G.layout(L, new Set([id])).words.map(w => w.t).join(' ');
      assert(!/ [,.;:]|,,|\.\.| {2}|^[a-z]/.test(t), s.id + ': striking ' + id + ' leaves "' + t + '"');
    });
    L.rules.forEach(r => { assert(r.says.length > 6 && r.says.length < 44, s.id + ': ' + r.says); assert(r.pic, s.id + ': no picture'); });
  });
});

test('every story can be printed with three stars, through the real rules, also on Hard', () => {
  STORIES.forEach(s => {
    const L = G.build(s), S = G.solve(L);
    assert(S.three.length, s.id + ': no three-star cut');
    const j = G.judge(L, S.best.cut);
    assert(j.fits && j.honest && j.gem && j.stars === 3, s.id);
    const hr = G.hardRoom(L);
    assert(G.solve(L, hr).three.length, s.id + ': hard');
  });
});

test('every trap can fire on a page that fits, and the reader then believes it', () => {
  STORIES.forEach(s => {
    const L = G.build(s), S = G.solve(L);
    L.rules.forEach(r => assert(S.fit.some(o => o.j.fired.includes(r.i)), s.id + ': rule ' + r.i + ' never fires on a fitting page'));
    if (L.rules.length) assert(S.fit.some(o => !o.j.honest), s.id);
  });
});

test('nothing is free: a page never fits as it comes, and later stories punish carelessness', () => {
  let carelessThree = 0, late = 0, randThree = 0, tries = 0;
  STORIES.forEach((s, i) => {
    const L = G.build(s);
    assert(!G.judge(L, []).fits, s.id + ' fits untouched');
    if (i < 8) return;
    late++;
    if (G.careless(L).stars === 3) carelessThree++;
    const r = K.rng('careless' + s.id);
    for (let k = 0; k < 40; k++) {
      const cut = new Set();
      for (let m = 0; m < 12 && !G.judge(L, cut).fits; m++) { const free = L.order.filter(id => !G.goneFn(L, cut)(id)); cut.add(r.pick(free)); }
      tries++; if (G.judge(L, cut).stars === 3) randThree++;
    }
  });
  assert(carelessThree / late < 0.25, 'longest-first gets three stars in ' + carelessThree + ' of ' + late);
  assert(randThree / tries < 0.4, 'random strokes get three stars in ' + Math.round(randThree / tries * 100) + '%');
  assert(STORIES.slice(2).every(s => (s.x || []).length), 'every story from the third on has a trap');
});

test('the first stories are quick: one or two strokes', () => {
  STORIES.slice(0, 5).forEach(s => { const S = G.solve(G.build(s)); assert(S.best.cut.length <= 2, s.id); });
});

test('Deadline: sentences stand alone, can be set honestly, and some have traps', () => {
  const P = G.sentences();
  assert(P.length >= 25, P.length + ' sentences');
  assert(P.filter(x => x.traps).length >= 10);
  P.forEach(it => {
    const L = G.build({ id: it.id, h: '', t: it.t, x: it.x, over: 0 });
    const len = cut => { const lay = G.layout(L, new Set(cut), 999); const w = lay.words[lay.words.length - 1]; return w.x + w.w; };
    const full = len([]);
    const ok = G.solve(L, 99).honest.some(o => full - len(o.cut) >= it.need - 1e-9);
    assert(ok, it.id + ' cannot be set honestly');
  });
});

test('kept data: broken, empty and old data become a sound state', () => {
  const c = G.clean;
  [null, 7, 'x', [], {}, { st: 5 }, { st: { c01: 'x', zz: 3 } }, { daily: { nope: 1 } }].forEach(x => { const o = c(x); assert.equal(o.v, 2); assert.equal(typeof o.st, 'object'); });
  const old = c({ s: 1, at: 7, arc: { m01: { st: 3, cut: ['a'] }, m04: { st: 2 }, a01: { st: 1 } }, ends: { front: 1 }, daily: { '2026-12-01': 2, bad: 3 } });
  assert.deepEqual(old.st, { m01: 3 }, 'stars of the stories that stay are kept; the others fall away');
  assert.deepEqual(old.daily, { '2026-12-01': 2 });
  assert.equal(c({ st: { c01: 9 } }).st.c01, 3);
  const m = G.merge({ st: { c01: 2, c02: 3 }, dl: 4, daily: { '2026-12-28': 3 } }, { st: { c01: 3 }, dl: 9, daily: { '2026-12-28': 1, '2026-12-29': 5 } });
  assert.deepEqual(m.st, { c01: 3, c02: 3 }); assert.equal(m.dl, 9); assert.deepEqual(m.daily, { '2026-12-28': 3, '2026-12-29': 5 });
  assert.deepEqual(G.merge(m, {}), G.merge({}, m));
  const op = G.unlocked({});
  assert(op.c01 && op.c02 && !op[STORIES[2].id], 'at first two stories are open');
  assert(G.unlocked({ c01: 2 })[STORIES[2].id], 'a clean print opens one more');
});

console.log(n + ' right');
