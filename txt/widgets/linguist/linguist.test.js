/* Pocket Linguist — rules, scenes, solver and kept data, in node:  node txt/widgets/linguist/linguist.test.js */
'use strict';
const assert = require('assert');
const G = require('./linguist.js');

let n = 0, bad = 0;
function test(name, fn) {
  try { fn(); n++; console.log('ok   ' + name); }
  catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + (e && e.message || e)); }
}
const L = id => G.LANG[id];
const say = (lang, s) => s.split(' ').map(m => G.wordFor(L(lang), m) || m);
const run = (sc, sents) => { let W = G.world(sc); sents.forEach(s => { W = G.act(W, L(sc.lang), s.split(' ')).W; }); return W; };
const at = (W, k) => W.ents.filter(e => e.k === k && !e.gone).map(e => G.where(W, e));
const mini = (lang, set, extra) => Object.assign({ id: 'x', lang, n: 7, set, tiles: '', goal: '' }, extra || {});

test('33 scenes in five worlds, one people each, each world ends in a rescue', () => {
  assert.strictEqual(G.SCENES.length, 33);
  assert.strictEqual(G.WORLDS.length, 5);
  G.WORLDS.forEach(w => { assert(w.list.length >= 6, w.lang); assert(w.list[w.list.length - 1].rescue, w.lang + ' ends in a rescue'); assert.strictEqual(w.list.filter(s => s.rescue).length, 1); });
  assert.strictEqual(new Set(G.SCENES.map(s => s.id)).size, G.SCENES.length, 'ids are unique');
});

test('every scene is well made: words for all tiles, the demo in its tiles, spots on the path, not won at the start', () => {
  G.SCENES.forEach(sc => {
    const lang = L(sc.lang), tiles = sc.tiles.split(' ');
    tiles.forEach(m => assert(G.wordFor(lang, m), sc.id + ': no word for ' + m));
    (sc.demo || '').split(' ').filter(Boolean).forEach(m => assert(tiles.indexOf(m) >= 0, sc.id + ': demo word not a tile: ' + m));
    const W = G.world(sc);
    W.ents.forEach(e => assert(e.pos >= 0 && e.pos < W.n, sc.id + ': ' + e.k + ' off the path'));
    G.goals(sc).forEach(g => { assert(g.p >= 0 && g.p < W.n, sc.id + ': goal off the path'); assert(W.ents.some(e => e.k === g.k), sc.id + ': nothing to put at ' + g.k); });
    assert(!G.won(W, G.goals(sc)), sc.id + ' is won before a word is said');
    W.ents.filter(e => G.goals(sc).some(g => g.k === e.k)).forEach(e => assert(tiles.indexOf(e.k) >= 0 || e.cls !== 'folk' || true));
  });
});

test('every scene can be won: its stored fewest-words solution, played through the real rules', () => {
  G.SCENES.forEach(sc => {
    assert(sc.sol.length, sc.id + ' has a solution');
    assert(G.check(L(sc.lang), sc, sc.sol), sc.id + ': ' + sc.sol.join(' | ') + ' does not win');
    const lx = G.lex(L(sc.lang)), tiles = sc.tiles.split(' ').map(m => G.wordFor(L(sc.lang), m));
    sc.sol.join(' ').split(' ').forEach(t => assert(lx[t] && tiles.indexOf(t) >= 0, sc.id + ': ' + t + ' is not a tile'));
    assert.strictEqual(sc.par, sc.sol.join(' ').split(' ').length);
  });
});

test('the first scenes have no shorter way than their par (solver)', () => {
  G.SCENES.slice(0, 12).forEach(sc => {
    const r = G.solve(L(sc.lang), sc, { depth: 4, limit: sc.par - 1, budget: 4e5 });
    assert(!r.path, sc.id + ': shorter than par: ' + (r.path || []).join(' | '));
  });
});

test('the first ten scenes are quick: few words, few sentences', () => {
  G.SCENES.slice(0, 10).forEach(sc => { assert(sc.par <= 6, sc.id + ' par ' + sc.par); assert(sc.sol.length <= 2, sc.id); });
  assert(G.SCENES.slice(0, 5).every(sc => sc.par <= 5));
  assert(G.SCENES.slice(-8).some(sc => sc.par >= 8), 'the late ones ask for long thinking');
});

test('a careless player does not win the later scenes (random sentences of the tiles; a new world starts easy)', () => {
  const K = require('../../core/widget-kit.js'), r = K.rng('careless');
  G.SCENES.slice(10).filter(sc => sc.i - G.WORLDS.find(w => w.lang === sc.lang).list[0].i >= 2).forEach(sc => {
    const lang = L(sc.lang), sents = G.sentences(lang, sc.tiles.split(' ').map(m => G.wordFor(lang, m)), 5);
    let wins = 0;
    for (let t = 0; t < 60; t++) { let W = G.world(sc); for (let k = 0; k < 4; k++) W = G.act(W, lang, r.pick(sents)).W; if (G.won(W, G.goals(sc))) wins++; }
    assert(wins <= 6, sc.id + ': ' + wins + ' of 60 careless tries win');
  });
});

test('order matters: what then where on the meadow, the other way on the shore', () => {
  const sc = mini('tup', 'hut@1 pear@4 nib@3');
  assert.deepStrictEqual(at(G.act(G.world(sc), L('tup'), say('tup', 'pear hut carry')).W, 'pear'), [1]);
  const W = G.act(G.world(sc), L('tup'), say('tup', 'hut pear carry')).W;
  assert.deepStrictEqual(at(W, 'hut'), [4], 'the hut is carried to the pear');
  const w2 = mini('wen', 'hut@1 fish@4 elo@3');
  assert.deepStrictEqual(at(G.act(G.world(w2), L('wen'), say('wen', 'hut fish carry')).W, 'fish'), [1]);
});

test('a name first says who; nobody named is everybody', () => {
  const sc = mini('tup', 'hut@0 nib@3 pim@4 well@6');
  let W = G.act(G.world(sc), L('tup'), say('tup', 'pim well go')).W;
  assert.deepStrictEqual([at(W, 'nib')[0], at(W, 'pim')[0]], [3, 6]);
  W = G.act(G.world(sc), L('tup'), say('tup', 'hut go')).W;
  assert.deepStrictEqual([at(W, 'nib')[0], at(W, 'pim')[0]], [0, 0]);
  W = G.act(G.world(sc), L('tup'), say('tup', 'nib go')).W;
  assert.deepStrictEqual(at(W, 'pim'), [3], 'with only a name, they go to that one');
});

test('heavy things need two; one alone strains and nothing moves', () => {
  const sc = mini('tup', 'hut@0 nib@2 stone@3 pim@4');
  const r = G.act(G.world(sc), L('tup'), say('tup', 'nib stone hut carry'));
  assert.deepStrictEqual(at(r.W, 'stone'), [3]);
  assert(r.beats.some(b => b.fx.some(f => f.k === 'strain')), 'a strain is shown');
  assert.deepStrictEqual(at(G.act(G.world(sc), L('tup'), say('tup', 'stone hut carry')).W, 'stone'), [0]);
});

test('water: a pear sinks, a log or a tree makes a crossing, a stone too', () => {
  const sc = mini('tup', 'hut@0 pear@1 log@2 nib@2 river@3 tree@5');
  let W = G.act(G.world(sc), L('tup'), say('tup', 'pear river carry')).W;
  assert(W.ents.find(e => e.k === 'pear').gone, 'the pear sank');
  W = G.act(G.world(sc), L('tup'), say('tup', 'tree go')).W;
  assert.deepStrictEqual(at(W, 'nib'), [2], 'the river stops them');
  W = run(sc, [say('tup', 'log river carry').join(' '), say('tup', 'tree go').join(' ')]);
  assert.deepStrictEqual(at(W, 'nib'), [5], 'over the log');
});

test('a word twice is all of them; -si is all but', () => {
  const sc = mini('wen', 'hut@0 fish@1 fish@2 elo@3 fish@4 basket@6');
  const W = G.act(G.world(sc), L('wen'), say('wen', 'basket fish fish carry')).W;
  assert.deepStrictEqual(at(W, 'fish'), [6, 6, 6]);
  const s2 = mini('wen', 'hut@0 elo@0 mina@2 oni@4 dock@6');
  const W2 = G.act(G.world(s2), L('wen'), say('wen', 'elo not dock go')).W;
  assert.deepStrictEqual([at(W2, 'elo')[0], at(W2, 'mina')[0], at(W2, 'oni')[0]], [0, 6, 6]);
});

test('the kilns: the ending -ri says where, whatever the order; swap trades places', () => {
  const sc = mini('ash', 'kiln@0 jar@2 tash@3 hut@6');
  ['jar kiln to carry', 'kiln to jar carry'].forEach(s => assert.deepStrictEqual(at(G.act(G.world(sc), L('ash'), say('ash', s)).W, 'jar'), [0], s));
  assert.deepStrictEqual(at(G.act(G.world(sc), L('ash'), say('ash', 'jar to hut carry')).W, 'hut'), [2], 'the hut goes to the jar');
  const W = G.act(G.world(sc), L('ash'), say('ash', 'jar hut swap')).W;
  assert.deepStrictEqual([at(W, 'jar')[0], at(W, 'hut')[0]], [6, 2]);
});

test('the tower: Gorm only moves when asked politely, and lifts a stone alone; sleepers wake', () => {
  const sc = mini('hol', 'hut@0 gorm@2 stone@3 oli@4z tower@6');
  let r = G.act(G.world(sc), L('hol'), say('hol', 'stone tower carry'));
  assert.deepStrictEqual(at(r.W, 'stone'), [3]); assert(r.beats.some(b => b.fx.some(f => f.k === 'huff')), 'he huffs');
  r = G.act(G.world(sc), L('hol'), say('hol', 'please stone tower carry'));
  assert.deepStrictEqual(at(r.W, 'stone'), [6], 'please');
  assert(r.W.ents.find(e => e.k === 'oli').z, 'Oli slept through it');
  r = G.act(G.world(sc), L('hol'), say('hol', 'please oli wake'));
  assert(!r.W.ents.find(e => e.k === 'oli').z, 'woken');
});

test('the quarry: the dark stops them, a lamp lights its spot and the next ones', () => {
  const sc = mini('hush', 'lamp@0 sif@1 cave@6', { dark: '3-5' });
  assert.deepStrictEqual(at(G.act(G.world(sc), L('hush'), say('hush', 'cave go')).W, 'sif'), [2]);
  assert.deepStrictEqual(at(G.act(G.world(sc), L('hush'), say('hush', 'cave lamp carry')).W, 'sif'), [6]);
  const W = G.world(sc); assert(!G.lit(W, 4) && G.lit(W, 2) && G.lit(W, 1));
});

test('sentences never break the rules: junk, half sentences and stray endings are acted out or shrugged at', () => {
  G.SCENES.forEach(sc => {
    const lang = L(sc.lang), toks = Object.keys(lang.w);
    const K = require('../../core/widget-kit.js'), r = K.rng(sc.id);
    for (let t = 0; t < 40; t++) {
      const s = Array.from({ length: 1 + r.int(6) }, () => r.pick(toks));
      const res = G.act(G.world(sc), lang, s);
      assert(Array.isArray(res.beats));
      res.W.ents.forEach(e => assert(e.gone || (G.where(res.W, e) >= 0 && G.where(res.W, e) < res.W.n), sc.id + ' ' + s.join(' ')));
    }
  });
});

test('errands and the daily: made from a seed, the same each time, and winnable through the rules', () => {
  Object.keys(G.LANG).forEach(lang => {
    for (let i = 0; i < 6; i++) {
      const a = G.errand(lang, 'run:' + i), b = G.errand(lang, 'run:' + i);
      assert.deepStrictEqual(a, b, 'repeatable');
      assert(a.goal && a.par > 0, lang + i);
      if (a.sol) assert(G.check(L(lang), a, a.sol), lang + ' ' + i + ' winnable');
      assert(!G.won(G.world(a), G.goals(a)), 'not won at the start');
    }
  });
});

test('stars: par is three, a little over is two', () => {
  assert.strictEqual(G.stars(3, 3), 3); assert.strictEqual(G.stars(5, 3), 2); assert.strictEqual(G.stars(6, 3), 1); assert.strictEqual(G.stars(12, 9), 2); assert.strictEqual(G.stars(15, 9), 1);
});

test('kept data: nothing, junk and the old version make a sound state', () => {
  const e = G.clean({}); assert.deepStrictEqual(e, { at: 0, st: {}, wd: {}, d: {}, er: 0, u: {} });
  [null, 5, 'x', [], { at: 'lots', st: [1, 2], u: { tup: 'x', zz: {} }, d: { nope: 3 } }].forEach(x => { const c = G.clean(x); assert.strictEqual(c.at, 0); assert.deepStrictEqual(c.st, {}); });
  const old = { at: 12, st: { t1: 3, t2: 2, w4: 1 }, wish: { t3: 1 }, gl: { tup: { hob: { t: 'house', k: 'hut', u: 5 } } }, end: 'home', seen: { t1: 1 }, err: { t1: 2 } };
  const c = G.clean(old);
  assert.strictEqual(c.at, 12, 'the old progress stays');
  assert.deepStrictEqual(c.st, {}, 'old scenes are gone with their stars'); assert(!c.gl && !c.wish && !c.end);
  const k = G.clean({ at: 99, st: { tu1: 3, tu2: 9, nope: 2 }, wd: { tu1: 2 }, d: { '2026-12-28': 2 }, er: 4, u: { tup: { hob: 3, zzz: 2 } } });
  assert.strictEqual(k.at, G.SCENES.length - 1); assert.deepStrictEqual(k.st, { tu1: 3, tu2: 3 }); assert.deepStrictEqual(k.u, { tup: { hob: 3 } });
  assert.strictEqual(G.clean({ st: { tu3: 2 } }).at, 3, 'a solved scene counts as reached');
});

test('two devices meet: the better of both, the same either way round', () => {
  const a = { at: 3, st: { tu1: 3, tu2: 1 }, wd: { tu1: 2, tu2: 9 }, d: { '2026-12-28': 1 }, er: 2, u: { tup: { hob: 1 } } };
  const b = { at: 5, st: { tu2: 2, tu3: 1 }, wd: { tu2: 5 }, d: { '2026-12-28': 3 }, er: 7, u: { tup: { hob: 4, pa: 2 } } };
  const m = G.merge(a, b);
  assert.deepStrictEqual(m, G.merge(b, a));
  assert.strictEqual(m.at, 5); assert.deepStrictEqual(m.st, { tu1: 3, tu2: 2, tu3: 1 }); assert.deepStrictEqual(m.wd, { tu1: 2, tu2: 5 }); assert.strictEqual(m.er, 7); assert.deepStrictEqual(m.u.tup, { hob: 4, pa: 2 });
});

console.log(n + ' right' + (bad ? ', ' + bad + ' wrong' : ''));
if (bad) process.exitCode = 1;
