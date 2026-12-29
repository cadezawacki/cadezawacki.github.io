/* Mahjong Solitaire without a page — run with: node txt/widgets/mahjong/mahjong.test.js
 * Layouts (no two tiles in one place, nothing floats, an even number), the free rule, deals of every
 * layout won by playing the way they were made, shuffles that can always be finished, the solver's
 * ways played to the end, the daily, kept games (broken ones too) and what two devices keep. */
'use strict';
const assert = require('assert');
const G = require('./mahjong.js');
let n = 0;
const test = (name, fn) => { const t = Date.now(); fn(); n++; console.log('ok   ' + name + (Date.now() - t > 500 ? '  (' + (Date.now() - t) + ' ms)' : '')); };
const none = L => Array(L.n).fill(0);
// play pairs on a board, each checked against the rules
function play(L, gone, faces, way) {
  way.forEach(([a, b], k) => {
    assert(a !== b && G.free(L, gone, a) && G.free(L, gone, b), 'free at move ' + k);
    assert(G.match(faces[a], faces[b]), 'a pair at move ' + k);
    gone[a] = gone[b] = 1;
  });
  return gone;
}

test('the free rule', () => {
  // three in a row, one on the middle: only the ends are free, and only once the top is gone
  const L = { n: 4, pos: [{ on: [], l: [], r: [1] }, { on: [3], l: [0], r: [2] }, { on: [], l: [1], r: [] }, { on: [], l: [], r: [] }] };
  assert.deepEqual(G.frees(L, [0, 0, 0, 0]), [0, 2, 3]);
  assert.deepEqual(G.frees(L, [0, 0, 0, 1]), [0, 2]);
  assert.deepEqual(G.frees(L, [1, 0, 0, 1]), [1, 2]);
  assert(!G.free(L, [1, 0, 0, 0], 0), 'gone is not free');
});

test('faces: 42, pairs by kind, flowers with flowers, seasons with seasons', () => {
  assert(G.match(4, 4) && !G.match(4, 5) && G.match(34, 37) && G.match(38, 41) && !G.match(37, 38) && !G.match(-1, -1));
  assert.equal(G.faceName(0), '1 dots'); assert.equal(G.faceName(26), '9 characters'); assert.equal(G.faceName(33), 'White dragon'); assert.equal(G.faceName(41), 'Winter');
});

test('layouts: 72 to 144 tiles, even, nothing floats or overlaps, upright ones fit a phone', () => {
  assert(G.ids.length >= 10 && G.ids.filter(id => !G.layout(id).wide).length >= 8);
  G.ids.forEach(id => {
    const L = G.layout(id);
    assert(L.n >= 72 && L.n <= 144 && L.n % 2 === 0, id + ': ' + L.n);
    L.pos.forEach((p, i) => {
      if (p.z) assert(p.under.length, id + ': tile ' + i + ' floats');
      L.pos.forEach((q, j) => { if (i < j && p.z === q.z) assert(Math.abs(p.x - q.x) >= 2 || Math.abs(p.y - q.y) >= 2, id + ': overlap'); });
    });
    if (!L.wide) assert(L.w <= 18 && L.h <= 24 && L.top >= 3, id + ' is ' + L.w / 2 + ' × ' + L.h / 2);
  });
  assert.equal(G.layout('turtle').n, 144);
});

test('layouts: what lies on a tile lies right on it (no tile above it with an empty layer between)', () => {
  G.ids.forEach(id => {
    const L = G.layout(id), over = (p, q) => Math.abs(p.x - q.x) < 2 && Math.abs(p.y - q.y) < 2;
    L.pos.forEach((p, i) => L.pos.forEach((q, j) => {
      if (q.z < p.z + 2 || !over(p, q)) return;
      assert(L.pos.some(m => m.z === p.z + 1 && over(p, m) && over(m, q)), id + ': tile ' + j + ' (layer ' + q.z + ') hangs over tile ' + i + ' (layer ' + p.z + '), which would count as free');
    }));
  });
});

test('every deal of every layout is won by playing the way it was made (40 each)', () => {
  G.ids.forEach(id => {
    const L = G.layout(id);
    for (let s = 0; s < 40; s++) {
      const d = G.deal(id, s), cnt = {};
      assert.equal(d.faces.length, L.n); assert.equal(d.way.length, L.n / 2);
      d.faces.forEach(f => { assert(f >= 0 && f < 42); cnt[G.kind(f)] = (cnt[G.kind(f)] || 0) + 1; });
      assert(Object.values(cnt).every(c => c % 2 === 0), 'pairs only');
      if (L.n === 144) assert(Object.values(cnt).every(c => c === 4) && Object.keys(cnt).length === 36, 'a full set');
      assert.equal(G.left(play(L, none(L), d.faces, d.way)), 0);
    }
    assert.deepEqual(G.deal(id, 7), G.deal(id, 7));
    assert.notDeepEqual(G.deal(id, 7).faces, G.deal(id, 8).faces);
  });
});

test('the solver finds a way from the start and from the middle, and it is played to the end', () => {
  G.ids.forEach(id => {
    const L = G.layout(id);
    for (let s = 0; s < 6; s++) {
      const d = G.deal(id, 'x' + s), a = G.solve(L, none(L), d.faces);
      assert(a.way, id + ' deal ' + s); assert.equal(G.left(play(L, none(L), d.faces, a.way)), 0);
      const half = play(L, none(L), d.faces, d.way.slice(0, 20)), b = G.solve(L, half, d.faces);
      assert(b.way); assert.equal(G.left(play(L, half, d.faces, b.way)), 0);
    }
  });
  const L = G.layout('pyramid'), g = Array(L.n).fill(1); assert.deepEqual(G.solve(L, g, G.deal('pyramid', 1).faces), { way: [], sure: true });
});

test('random play until stuck, then a shuffle, again and again: always to the end', () => {
  let shuffles = 0, stuck = 0;
  G.ids.forEach((id, li) => {
    const L = G.layout(id);
    for (let s = 0; s < 8; s++) {
      let { faces } = G.deal(id, 'r' + s), gone = none(L), k = 0;
      const r = require('../../core/widget-kit.js').rng(id + s);
      while (G.left(gone)) {
        const ps = G.pairs(L, gone, faces);
        if (ps.length) { const p = r.pick(ps); play(L, gone, faces, [p]); continue; }
        stuck++;
        const sh = G.shuffle(L, gone, faces, id + s + ':' + k++);
        if (!sh) { assert(G.order(L, gone, r, 400) === null, 'no shuffle, and no way at all'); break; }
        shuffles++;
        // the same tiles, only moved around
        const was = faces.filter((f, i) => !gone[i]).map(G.kind).sort(), now = sh.faces.filter((f, i) => !gone[i]).map(G.kind).sort();
        assert.deepEqual(now, was);
        faces.forEach((f, i) => { if (gone[i]) assert.equal(sh.faces[i], f); });
        assert.equal(G.left(play(L, gone.slice(), sh.faces, sh.way)), 0, 'the shuffle can be finished');
        faces = sh.faces;
      }
      void li;
    }
  });
  assert(shuffles > 20, shuffles + ' shuffles'); console.log('     ' + stuck + ' times stuck, ' + shuffles + ' shuffles');
});

test('the daily: the same for everybody, an upright layout', () => {
  const a = G.dailyOf('2026-12-29'); assert.deepEqual(a, G.dailyOf('2026-12-29'));
  const seen = new Set(); for (let d = 1; d <= 28; d++) { const x = G.dailyOf('2027-02-' + String(d).padStart(2, '0')); assert(!G.layout(x.id).wide); seen.add(x.id); }
  assert(seen.size >= 5);
});

test('a kept game: played back move by move; what is broken is cut off there', () => {
  const L = G.layout('lantern'), d = G.deal('lantern', 3), sh = G.shuffle(L, play(L, none(L), d.faces, d.way.slice(0, 10)), d.faces, 's');
  const h = d.way.slice(0, 10).concat([sh.faces]).concat(sh.way.slice(0, 5));
  const g = G.cleanGame({ id: 'lantern', seed: 3, f0: d.faces, h, t: 61000 });
  assert.equal(g.h.length, 16); assert.equal(g.t, 61000);
  const at = G.replay(g); assert.equal(G.left(at.gone), L.n - 30); assert.deepEqual(at.faces, sh.faces);
  // a move that isn't allowed ends it there
  const bad = G.cleanGame({ id: 'lantern', seed: 3, f0: d.faces, h: d.way.slice(0, 4).concat([[d.way[0][0], d.way[9][1]]], d.way.slice(4)) });
  assert.equal(bad.h.length, 4);
  assert.equal(G.cleanGame({ id: 'nope', f0: [] }), null); assert.equal(G.cleanGame({ id: 'lantern', f0: [1, 2] }), null); assert.equal(G.cleanGame(null), null); assert.equal(G.cleanGame('x'), null);
  const odd = G.cleanGame({ id: 'lantern', f0: d.faces, h: 'nope', t: -5, day: 'x' }); assert.deepEqual([odd.h, odd.t, odd.day], [[], 0, '']);
});

test('two devices: the best of both, whoever is first; nonsense is thrown out', () => {
  const a = G.clean({ L: { pyramid: { p: 5, w: 2, b: 300000 }, castle: { p: 1, w: 0, b: 0 }, nope: { p: 3 } }, d: { '2026-12-28': 200000, bad: 4 } });
  const b = G.clean({ L: { pyramid: { p: 4, w: 3, b: 250000 }, turtle: { p: 2, w: 1, b: 400000 } }, d: { '2026-12-28': 260000, '2026-12-29': 1000 } });
  const m = G.merge(a, b);
  assert.deepEqual(m, G.merge(b, a)); assert.deepEqual(m, G.merge(m, a));
  assert.deepEqual(m, { L: { pyramid: { p: 5, w: 3, b: 250000 }, castle: { p: 1, w: 0, b: 0 }, turtle: { p: 2, w: 1, b: 400000 } }, d: { '2026-12-28': 200000, '2026-12-29': 1000 } });
  assert.deepEqual(G.clean({}), { L: {}, d: {} });
  assert.deepEqual(G.clean({ L: { pyramid: { p: 'x', b: -1 } }, d: { '2026-01-01': 'y' } }), { L: { pyramid: { p: 0, w: 0, b: 0 } }, d: {} });
});

console.log(n + ' right');
