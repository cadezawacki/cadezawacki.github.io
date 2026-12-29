/* On Camera without a page — run with: node txt/widgets/oncamera/oncamera.test.js
 * A robot photographer plays every event through the real rules: each of the three wishes can be caught, the main
 * one perfectly; a careless player who never aims does not get the stars; kept data of the first version and
 * broken data are taken. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const G = require('./oncamera.js');
const EV = require('./oncamera-events.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok   ' + name); };

const box = { window: { __OnCameraRules: G }, Math, document: { createElement: () => ({ getContext: () => ({}) }) } };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'oncamera-art.js'), 'utf8'), box);
const ART = box.window.__OnCameraArt;
const LIST = G.eventsOf(EV);
const built = {};
const S0 = E => built[E.id] || (built[E.id] = G.build(E, 0, 1));

test(LIST.length + ' events in play, each once, the story pieces out', () => {
  assert.equal(LIST.length, G.ORDER.length);
  assert.equal(new Set(G.ORDER).size, G.ORDER.length);
  assert(LIST.length >= 44);
  ['hearing', 'press'].forEach(id => assert(!G.ORDER.includes(id), id));
});

test('three wishes in every event, in the order they happen, everything they name exists and can be drawn', () => {
  LIST.forEach(E => {
    const S = S0(E);
    assert.equal(S.wishes.length, 3, E.id);
    assert.deepEqual(S.wishes.map(w => w.key).sort(), ['gag', 'scoop', 'want'], E.id);
    for (let i = 1; i < 3; i++) assert(S.mo[S.wishes[i].m].t >= S.mo[S.wishes[i - 1].m].t, E.id + ' order');
    S.wishes.forEach(w => w.in.forEach(id => assert(S.byId[id], E.id + ': ' + id)));
    S.cast.forEach(A => assert(G.PEOPLE[A.k] || ART.KIND[A.k], E.id + ': no drawing for ' + A.k));
  });
});

test('an event is short: from the first sign to the last moment in under 30 s of its own time', () => {
  LIST.forEach(E => { const S = S0(E), d = S.t1 - S.t0; assert(d > 8 && d < 30, E.id + ' ' + d.toFixed(1)); });
});

test('the robot catches every wish of every event, the main one perfectly (Normal, four runs each)', () => {
  let three = 0, all = 0;
  LIST.forEach(E => [0, 1, 7, 42].forEach(seed => {
    const S = seed ? G.build(E, seed, 1) : S0(E), best = S.wishes.map((w, i) => { const b = G.robot(S, i); return b ? b.q : 0; });
    assert(best.every(q => q >= 1), E.id + ' seed ' + seed + ': ' + best.join(''));
    assert.equal(best[S.wishes.findIndex(w => w.key === 'want')], 3, E.id + ' seed ' + seed + ' want');
    all++; if (G.starsOf(S, best) === 3) three++;
  }));
  assert(three / all > 0.9, 'three stars in ' + three + ' of ' + all);
});

test('on Hard too, every wish can be caught', () => {
  LIST.forEach(E => { const S = G.build(E, 3, 2); S.wishes.forEach((w, i) => assert(G.robot(S, i).q >= 1, E.id + ' ' + w.key)); });
});

test('a careless player who never aims gets no star after the first few events', () => {
  let lucky = [];
  LIST.forEach((E, k) => {
    const S = S0(E), best = S.wishes.map(() => 0);
    for (let t = S.t0 + 0.7; t < S.t1; t += 1.3) {
      const sh = { t, x: S.cam0.x, y: S.cam0.y, z: 1, f: 1 / G.depthAt(S, t, S.cam0.x, S.cam0.y, 15) };
      G.judge(S, sh).ws.forEach((x, i) => { best[i] = Math.max(best[i], x.q); });
    }
    if (G.starsOf(S, best) > 0) lucky.push(k);
  });
  assert(lucky.every(k => k < 6), 'lucky in ' + lucky.join(','));
});

test('a frantic player who shoots everywhere at random gets fewer than one star in ten later events', () => {
  let won = 0, tried = 0;
  LIST.slice(10).forEach((E, k) => {
    const S = S0(E), r = require('../../core/widget-kit.js').rng('frantic' + k), best = S.wishes.map(() => 0);
    for (let t = S.t0; t < S.t1; t += 0.5) {
      const x = 200 + r() * (S.W - 400), y = S.cy[0] + r() * (S.cy[1] - S.cy[0]), z = 1 + r() * 2;
      G.judge(S, { t, x, y, z, f: 1 / G.depthAt(S, t, x, y, 15) }).ws.forEach((q, i) => { best[i] = Math.max(best[i], q.q); });
    }
    tried++; if (G.starsOf(S, best) > 0) won++;
  });
  assert(won / tried < 0.1, won + ' of ' + tried);
});

test('a shot too early, out of focus or beside the subject is told apart', () => {
  const E = LIST[0], S = S0(E), i = S.wishes.findIndex(w => w.key === 'want'), b = G.robot(S, i), m = S.mo[S.wishes[i].m];
  assert.equal(G.judge(S, Object.assign({}, b.sh, { t: m.t - 1.2 })).ws[i].why, 'early');
  assert.equal(G.judge(S, Object.assign({}, b.sh, { t: m.t + 1.2 })).ws[i].why, 'late');
  assert.equal(G.judge(S, Object.assign({}, b.sh, { f: 0.6 })).ws[i].why, 'blur');
  assert.equal(G.judge(S, Object.assign({}, b.sh, { x: b.sh.x + 1200 })).ws[i].q, 0);
});

test('the score: each wish its best grade, a double counts twice, a surprise more', () => {
  assert.equal(G.scoreOf([3, 2, 1], 0, ''), 600);
  assert.equal(G.scoreOf([3, 3, 0], 600, ''), 1200);
  assert.equal(G.scoreOf([0, 0, 0], 0, 'call'), G.SURPRISE);
  assert.equal(G.starsOf(S0(LIST[0]), [0, 3, 3].map((q, i) => (S0(LIST[0]).wishes[i].key === 'want' ? 0 : 3))), 0);
});

test('every picture gets a headline; a caught gag alone gets its own', () => {
  LIST.forEach(E => {
    const S = S0(E);
    S.wishes.forEach((w, i) => { const b = G.robot(S, i), h = G.headline(S, b.j); assert(h.head && h.cap, E.id); });
    const ig = S.wishes.findIndex(w => w.key === 'gag'), j = G.robot(S, ig).j;
    if (!j.tok.front && !j.tok.scoop) { const h = G.headline(S, j); assert(h.head && h.head !== E.title, E.id + ': ' + h.head); }
  });
  const S = S0(LIST[0]), h = G.headline(S, { tok: {} }); assert(h.head);
});

test('kept data of the first version: stars stay, events that are gone fall away, rolls become one shot', () => {
  const old = { at: 9, done: { ribbon: { st: 3, v: 'front', sc: 91, pick: 1, seed: 4, diff: 1, roll: [{ t: 20, x: 900, y: 0, z: 1.4, f: 0.07, s: 4, L: 'kit' }, { t: 22.1, x: 955, y: 10, z: 6.5, f: 0.07, s: 5, L: 'long', iso: 0, fl: 1 }] }, hearing: { st: 2, v: 'front' }, pumpkin: { st: 1 } }, clues: { ribbon: 1 }, letters: { a: 1 }, choice: 'print' };
  const c = G.clean(old);
  assert.equal(c.done.ribbon.st, 3);
  assert.equal(c.done.ribbon.shot.t, 22.1); assert(c.done.ribbon.shot.z <= G.ZMAX);
  assert(!c.done.hearing);
  assert.equal(c.done.pumpkin.st, 1); assert.equal(c.done.pumpkin.shot, null);
  assert.equal(c.clues, undefined); assert.equal(c.letters, undefined);
  assert.equal(G.unlocked(c), Math.min(G.ORDER.length, Math.max(G.ORDER.indexOf('ribbon'), G.ORDER.indexOf('pumpkin')) + 4));
});

test('broken data is taken, and two devices merge the same both ways', () => {
  [null, 7, 'x', [], { done: 5 }, { done: { ribbon: null, wedding: { st: 'a', shot: { t: 'q' } } } }, { daily: { '2026-12-01': 1e99, bad: 3 }, fair: -4 }].forEach(raw => {
    const c = G.clean(raw); assert(c && typeof c.done === 'object' && c.fair >= 0, JSON.stringify(raw));
  });
  const a = G.clean({ done: { balloons: { st: 2, sc: 800, when: 5 } }, fair: 900, daily: { '2026-12-28': 700 } }), b = G.clean({ done: { balloons: { st: 3, sc: 400, when: 3 }, wedding: { st: 1, sc: 100 } }, fair: 1200, daily: { '2026-12-28': 300, '2026-12-29': 500 } });
  const ab = G.merge(a, b), ba = G.merge(b, a);
  assert.deepEqual(ab, ba);
  assert.equal(ab.done.balloons.st, 3); assert.equal(ab.fair, 1200); assert.equal(ab.daily['2026-12-28'], 700);
});

test('the same event with the same seed is the same scene; another seed moves it a little', () => {
  const E = LIST[3], a = G.build(E, 5, 1), b = G.build(E, 5, 1), c = G.build(E, 6, 1);
  assert.equal(JSON.stringify(a.wishes), JSON.stringify(b.wishes));
  assert.equal(a.gag.t, b.gag.t);
  assert(a.mo[a.want.m].t !== c.mo[c.want.m].t || a.gag.host !== c.gag.host || a.gag.kind !== c.gag.kind);
});

console.log(n + ' right');
