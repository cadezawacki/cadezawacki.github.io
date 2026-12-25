/* Headless checks for the Keepers mini-game module (pure logic only).
 * Not loaded by the app. Run: node txt/widgets/keepers/keepers-mini.test.js */
'use strict';
var assert = require('assert');
var M = require('./keepers-mini.js');
var P = M._pure;

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

test('loads without a DOM and exposes the public API', function () {
  assert.strictEqual(typeof M.open, 'function');
  assert.strictEqual(typeof M.glyphKey, 'function');
  assert.strictEqual(typeof M.glyphText, 'function');
  assert.deepStrictEqual(M.kinds, ['slider', 'dials', 'cipher', 'sequence', 'toggles', 'order', 'jigsaw', 'match', 'clock', 'safe', 'word', 'rotate', 'pick', 'grid', 'anagram', 'tangle', 'scales', 'crossword']);
  assert.ok(M.layouts.pellbox && M.layouts.tin);
  assert.throws(function () { M.open({}, { kind: 'dials' }, {}); }, /DOM/);
});

/* ---------- slider ---------- */
function applyPath(spec, path) {
  var S = P.sliderNorm(spec), pos = P.sliderStart(S);
  path.forEach(function (mv) {
    var i = S.blocks.findIndex(function (b) { return b.id === mv.id; });
    assert.ok(i >= 0, 'unknown block ' + mv.id);
    var b = S.blocks[i], np = b.hz ? mv.x : mv.y;
    assert.ok(b.hz ? mv.y === b.y : mv.x === b.x, 'block left its lane');
    // every cell between old and new position must be free
    var lo = Math.min(pos[i], np), hi = Math.max(pos[i], np) + (b.hz ? b.w : b.h) - 1;
    S.blocks.forEach(function (o, k) {
      if (k === i) return;
      var ox = o.vt ? o.x : o.hz ? pos[k] : o.x, oy = o.vt ? pos[k] : o.y;
      for (var c = lo; c <= hi; c++) {
        var cx = b.hz ? c : b.x, cy = b.hz ? b.y : c;
        assert.ok(!(cx >= ox && cx < ox + o.w && cy >= oy && cy < oy + o.h), 'move of ' + mv.id + ' crosses ' + o.id);
      }
    });
    pos[i] = np;
  });
  return P.sliderAtGoal(S, pos);
}
function validLayout(spec) {
  var S = P.sliderNorm(spec), seen = {};
  S.blocks.forEach(function (b) {
    assert.ok(b.hz || b.vt, 'block ' + b.id + ' must be longer than wide or taller than wide');
    assert.ok(!seen[b.id], 'duplicate id ' + b.id); seen[b.id] = 1;
    for (var y = b.y; y < b.y + b.h; y++) for (var x = b.x; x < b.x + b.w; x++) {
      assert.ok(x >= 0 && y >= 0 && x < S.W && y < S.H, 'block ' + b.id + ' off the board');
      assert.ok(!seen[x + ',' + y], 'overlap at ' + x + ',' + y); seen[x + ',' + y] = 1;
    }
  });
  assert.ok(S.blocks[S.ki].key, 'has a key block');
}

test('slider: pellbox is valid and solvable in 12-18 moves (BFS)', function () {
  validLayout(M.layouts.pellbox);
  var n = P.sliderSolve(M.layouts.pellbox);
  assert.ok(n >= 12 && n <= 18, 'pellbox takes ' + n);
  var path = P.sliderSolvePath(M.layouts.pellbox);
  assert.strictEqual(path.length, n);
  assert.ok(applyPath(M.layouts.pellbox, path), 'path reaches the exit');
  console.log('  pellbox: ' + n + ' moves');
});

test('slider: tin is valid and solvable in 20-30 moves (BFS)', function () {
  validLayout(M.layouts.tin);
  var n = P.sliderSolve(M.layouts.tin);
  assert.ok(n >= 20 && n <= 30, 'tin takes ' + n);
  assert.ok(applyPath(M.layouts.tin, P.sliderSolvePath(M.layouts.tin)));
  console.log('  tin: ' + n + ' moves');
});

test('slider: trivial, blocked and other exits', function () {
  var open = { kind: 'slider', w: 6, h: 6, blocks: [{ id: 'K', x: 0, y: 2, w: 2, h: 1, key: true }], exit: { side: 'right', row: 2 } };
  assert.strictEqual(P.sliderSolve(open), 1);
  var done = { kind: 'slider', w: 6, h: 6, blocks: [{ id: 'K', x: 4, y: 2, w: 2, h: 1, key: true }], exit: { side: 'right', row: 2 } };
  assert.strictEqual(P.sliderSolve(done), 0);
  // a horizontal block in the key's row can never get out of the way
  var stuck = { kind: 'slider', w: 6, h: 6, blocks: [{ id: 'K', x: 0, y: 2, w: 2, h: 1, key: true }, { id: 'a', x: 3, y: 2, w: 2, h: 1 }], exit: { side: 'right', row: 2 } };
  assert.strictEqual(P.sliderSolve(stuck), -1);
  var up = { kind: 'slider', w: 4, h: 5, blocks: [{ id: 'K', x: 1, y: 3, w: 1, h: 2, key: true }, { id: 'a', x: 0, y: 1, w: 2, h: 1 }], exit: { side: 'top', col: 1 } };
  assert.strictEqual(P.sliderSolve(up), 2);
});

/* ---------- rotate ---------- */
var PIPES = {
  kind: 'rotate', w: 5, h: 4, seed: 7, src: { x: 0, y: 1 }, dst: [{ x: 4, y: 2 }], fixed: [5],
  tiles: [
    { t: 'corner', r: 0 }, { t: 'straight', r: 0 }, { t: 'tee', r: 0 }, { t: 'corner', r: 1 }, { t: 'end', r: 2 },
    { t: 'end', r: 1 }, { t: 'straight', r: 1 }, { t: 'corner', r: 2 }, { t: 'tee', r: 1 }, { t: 'corner', r: 2 },
    { t: 'corner', r: 1 }, { t: 'tee', r: 2 }, { t: 'corner', r: 0 }, { t: 'straight', r: 1 }, { t: 'end', r: 3 },
    { t: 'straight', r: 1 }, { t: 'corner', r: 3 }, { t: 'straight', r: 0 }, { t: 'corner', r: 0 }, { t: 'blank', r: 0 }]
};
test('rotate: tile masks rotate clockwise', function () {
  assert.strictEqual(P.tileMask('end', 0), 1);       // N
  assert.strictEqual(P.tileMask('end', 1), 2);       // E
  assert.strictEqual(P.tileMask('straight', 1), 10); // E+W
  assert.strictEqual(P.tileMask('corner', 2), 12);   // S+W
  assert.strictEqual(P.tileMask('tee', 3), 11);      // W+N+E
  assert.strictEqual(P.tileMask('cross', 1), 15);
});
test('rotate: the given rotations solve it, and every scramble starts unsolved', function () {
  var sol = PIPES.tiles.map(function (t) { return t.r; });
  assert.ok(P.rotateSolved(PIPES, sol));
  var on = P.rotatePowered(PIPES, sol);
  assert.ok(on[5] && on[6] && on[7] && on[12] && on[13] && on[14]);
  for (var s = 0; s < 300; s++) {
    var spec = Object.assign({}, PIPES, { seed: s });
    var rots = P.rotateScramble(spec);
    assert.ok(!P.rotateSolved(spec, rots), 'seed ' + s + ' starts solved');
    assert.strictEqual(rots[5], 1, 'fixed tile kept');
    assert.deepStrictEqual(rots, P.rotateScramble(spec), 'deterministic');
  }
  var one = Object.assign({}, PIPES, { seed: 'x' });
  var r1 = P.rotateScramble(one);
  PIPES.tiles.forEach(function (t, i) {
    if (i === 5 || t.t === 'blank' || t.t === 'cross') return;
    assert.notStrictEqual(P.tileMask(t.t, r1[i]), P.tileMask(t.t, t.r), 'tile ' + i + ' left in place');
  });
});

/* ---------- toggles ---------- */
test('toggles: apply flips exactly the linked lamps', function () {
  assert.deepStrictEqual(P.toggleApply([0, 0, 0, 0], [[0, 1], [0, 1, 2], [1, 2, 3], [2, 3]], 1), [1, 1, 1, 0]);
  assert.deepStrictEqual(P.toggleApply([1, 0, 1], [[1], [0], [2]], 0), [1, 1, 1]); // links need not include itself
});
test('toggles: sample specs are solvable and the solution works', function () {
  var ring = { n: 7, links: [[6, 0, 1], [0, 1, 2], [1, 2, 3], [2, 3, 4], [3, 4, 5], [4, 5, 6], [5, 6, 0]], start: [1, 0, 0, 1, 0, 1, 0], goal: [1, 1, 1, 1, 1, 1, 1] };
  var row = { n: 5, links: [[0, 1], [0, 1, 2], [1, 2, 3], [2, 3, 4], [3, 4]], start: [0, 1, 0, 0, 1], goal: [1, 0, 1, 0, 1] };
  [ring, row].forEach(function (spec) {
    var sol = P.toggleSolve(spec);
    assert.ok(sol && sol.length > 0, 'solvable');
    var s = spec.start.slice();
    sol.forEach(function (i) { s = P.toggleApply(s, spec.links, i); });
    assert.deepStrictEqual(s, spec.goal);
  });
  // an unreachable goal: two lamps that always flip together
  assert.strictEqual(P.toggleSolve({ n: 2, links: [[0, 1], [0, 1]], start: [0, 0], goal: [1, 0] }), null);
});
test('toggles: solver agrees with brute force BFS for random specs (n <= 12)', function () {
  var rand = P.rng('toggles');
  for (var t = 0; t < 40; t++) {
    var n = 3 + Math.floor(rand() * 8), links = [], start = [], goal = [];
    for (var i = 0; i < n; i++) {
      var l = [i];
      for (var j = 0; j < n; j++) if (j !== i && rand() < 0.3) l.push(j);
      links.push(l); start.push(rand() < 0.5 ? 1 : 0); goal.push(rand() < 0.5 ? 1 : 0);
    }
    var spec = { n: n, links: links, start: start, goal: goal };
    // BFS over states
    var seen = {}, q = [start.join('')], dist = {}; seen[q[0]] = 1; dist[q[0]] = 0;
    for (var qi = 0; qi < q.length; qi++) {
      var st = q[qi].split('').map(Number);
      for (var k = 0; k < n; k++) {
        var ns = P.toggleApply(st, links, k).join('');
        if (!seen[ns]) { seen[ns] = 1; dist[ns] = dist[q[qi]] + 1; q.push(ns); }
      }
    }
    var sol = P.toggleSolve(spec), g = goal.join('');
    if (seen[g]) { assert.ok(sol, 'reachable but no solution'); assert.strictEqual(sol.length, dist[g], 'minimal'); }
    else assert.strictEqual(sol, null);
  }
});

/* ---------- ciphers ---------- */
test('cipher: caesar, atbash and keyword round-trip', function () {
  var msg = 'Meet me at the Old Mill, 12 sharp!';
  for (var k = 0; k < 26; k++) assert.strictEqual(P.cipherDecode('caesar', P.cipherEncode('caesar', msg, k), k), msg.toUpperCase());
  assert.strictEqual(P.cipherEncode('caesar', 'THE CLOCK', 3), 'WKH FORFN');
  assert.strictEqual(P.caesarShift('WKH FORFN', 'THE CLOCK'), 3);
  assert.strictEqual(P.cipherEncode('atbash', 'THE BELL TOWER'), 'GSV YVOO GLDVI');
  assert.strictEqual(P.cipherDecode('atbash', P.cipherEncode('atbash', msg)), msg.toUpperCase());
  var alpha = P.keywordAlphabet('rain');
  assert.strictEqual(alpha, 'RAINBCDEFGHJKLMOPQSTUVWXYZ');
  assert.strictEqual(alpha.split('').sort().join(''), ABC);
  assert.strictEqual(P.keywordAlphabet('BALLOON').slice(0, 5), 'BALON');
  ['RAIN', 'WILLOW', 'KEEPERS'].forEach(function (kw) {
    assert.strictEqual(P.cipherDecode('keyword', P.cipherEncode('keyword', msg, kw), kw), msg.toUpperCase());
  });
  assert.strictEqual(P.letters(' the-Clock. '), 'THECLOCK');
});

/* ---------- glyphs ---------- */
test('glyphKey covers A-Z for every alphabet, with distinct glyphs', function () {
  P.GLYPH_SETS.forEach(function (set) {
    var html = M.glyphKey(set);
    assert.ok(/^<div class="kpm kpm-key kpm-g-/.test(html), set + ' key is scoped under .kpm');
    var seen = {};
    ABC.split('').forEach(function (c) {
      var m = new RegExp('data-letter="' + c + '"><span class="kpm-kg">(<svg[\\s\\S]*?</svg>)</span><b>' + c + '</b>').exec(html);
      assert.ok(m, set + ' key lacks ' + c);
      var inner = m[1].replace(/<svg[^>]*>/, '');
      assert.ok(!seen[inner], set + ': ' + c + ' looks like ' + seen[inner]);
      seen[inner] = c;
    });
  });
});
test('glyphText renders one glyph per letter', function () {
  P.GLYPH_SETS.forEach(function (set) {
    var html = M.glyphText(set, 'Meet at twelve!');
    assert.ok(/^<span class="kpm kpm-gtext/.test(html));
    var glyphs = (html.match(/class="kpm-gl kpm-gl-(?!bar)/g) || []).length;
    assert.strictEqual(glyphs, 12, set + ' rendered ' + glyphs);
    assert.ok(html.indexOf('!') > 0, 'punctuation kept as text');
  });
  assert.strictEqual(P.MORSE.S, '...');
  assert.strictEqual(P.MORSE.O, '---');
});
test('notes alphabet: A-M quarter notes, N-Z half notes, on 13 pitches', function () {
  assert.strictEqual(P.NOTE_PITCHES.length, 13);
  assert.deepStrictEqual(P.notesForText('A n z'), [{ n: 'C4', d: 0.3 }, { n: 'C4', d: 0.6 }, { n: 'A5', d: 0.6 }]);
  assert.strictEqual(P.staffStep('E4'), 0);
  assert.strictEqual(P.staffStep('F5'), 8);
  assert.strictEqual(P.staffStep('C4'), -2);
});

/* ---------- clock, safe ---------- */
test('clock: parse and format on a 12-hour face', function () {
  assert.strictEqual(P.clockParse('11:40'), 700);
  assert.strictEqual(P.clockParse('12:05'), 5);
  assert.strictEqual(P.clockParse('09:05'), P.clockParse('9:05'));
  assert.strictEqual(P.clockFormat(700), '11:40');
  assert.strictEqual(P.clockFormat(5), '12:05');
  assert.strictEqual(P.clockFormat(-5), '11:55');
  assert.strictEqual(P.clockParse('nope'), null);
});
test('safe: turning right, left, right and entering opens it', function () {
  var st = P.safeNew(40, 0), i;
  for (i = 0; i < 28; i++) P.safeTurn(st, 'R'); // 0 -> 12 going right (reading counts down)
  assert.strictEqual(st.v, 12);
  for (i = 0; i < 18; i++) P.safeTurn(st, 'L'); // 12 -> 30 going left; the reversal records R12
  assert.deepStrictEqual(st.entries, [['R', 12]]);
  for (i = 0; i < 25; i++) P.safeTurn(st, 'R'); // 30 -> 5; records L30
  assert.deepStrictEqual(st.entries, [['R', 12], ['L', 30]]);
  assert.ok(!P.safeMatch(st.entries, [['R', 12], ['L', 30], ['R', 5]]));
  assert.deepStrictEqual(P.safeEnter(st), ['R', 5]);
  assert.strictEqual(P.safeEnter(st), null, 'no double entry');
  assert.ok(P.safeMatch(st.entries, [['R', 12], ['L', 30], ['R', 5]]));
  assert.ok(P.safeMatch([['L', 3]].concat(st.entries), [['R', 12], ['L', 30], ['R', 5]]), 'only the last N count');
});

/* ---------- grid, order, match, anagram ---------- */
var GRID = {
  cats: [{ name: 'Keeper', items: ['Ida', 'Jonas', 'Otto', 'Wren'] }, { name: 'Time', items: ['11:20', '11:40', '12:00', '12:20'] }, { name: 'Place', items: ['Tower', 'Mill', 'Pier', 'Chapel'] }],
  answer: [['Ida', '12:00', 'Tower'], ['Jonas', '11:40', 'Mill'], ['Otto', '11:20', 'Chapel'], ['Wren', '12:20', 'Pier']]
};
test('grid: layout, solution and checking', function () {
  var L = P.gridLayout(GRID.cats);
  assert.deepStrictEqual(L.colCats, [1, 2]);
  assert.deepStrictEqual(L.rowCats, [0, 2]);
  assert.deepStrictEqual(L.colsFor(2), [1]);
  var sol = P.gridSolution(GRID);
  assert.ok(P.gridCheck(GRID, sol));
  // only the main blocks filled with checks is enough
  var main = {};
  Object.keys(sol).forEach(function (k) { if (sol[k] === 2 && k.indexOf('0:') === 0) main[k] = 2; });
  assert.ok(P.gridCheck(GRID, main));
  var missing = Object.assign({}, main); delete missing[P.gridKey(0, 0, 1, 2)];
  assert.ok(!P.gridCheck(GRID, missing));
  var wrong2 = Object.assign({}, main); wrong2[P.gridKey(2, 0, 1, 0)] = 2; // Tower & 11:20 is false
  assert.ok(!P.gridCheck(GRID, wrong2));
  assert.strictEqual(P.gridKey(2, 1, 0, 3), P.gridKey(0, 3, 2, 1));
  var four = { cats: GRID.cats.concat([{ name: 'Thing', items: ['a', 'b', 'c', 'd'] }]), answer: GRID.answer.map(function (r, i) { return r.concat(['abcd'[i]]); }) };
  assert.ok(P.gridCheck(four, P.gridSolution(four)));
  assert.deepStrictEqual(P.gridLayout(four.cats).rowCats, [0, 3, 2]);
});
test('order: shuffle is deterministic and never starts solved', function () {
  var ids = ['a', 'b', 'c', 'd', 'e'];
  for (var s = 0; s < 100; s++) {
    var o = P.orderShuffle(ids, ids, s);
    assert.ok(P.orderScore(o, ids) < ids.length);
    assert.deepStrictEqual(o, P.orderShuffle(ids, ids, s));
    assert.deepStrictEqual(o.slice().sort(), ids);
  }
  assert.ok(P.orderScore(P.orderShuffle(['x', 'y'], ['x', 'y'], 1), ['x', 'y']) === 0);
});
test('order: a dragged row lands where it is seen to, first and last places too', function () {
  var row = function (top, high) { return { top: top, bottom: top + high }; };
  var even = [row(100, 40), row(146, 40), row(192, 40), row(238, 40)], tall = [row(100, 40), row(146, 90), row(242, 40), row(288, 64)];
  [even, tall].forEach(function (rects) {
    var last = rects.length - 1;
    rects.forEach(function (r, from) {
      assert.strictEqual(P.orderDrop(rects, from, 0), from, 'left where it was');
      // the list stops a row at its own edges: as far as it goes up is first, as far as it goes down is last
      assert.strictEqual(P.orderDrop(rects, from, rects[0].top - r.top), 0, 'row ' + from + ' to the top');
      assert.strictEqual(P.orderDrop(rects, from, rects[last].bottom - r.bottom), last, 'row ' + from + ' to the bottom');
      // laid over another row, it takes that row's place
      rects.forEach(function (q, to) { assert.strictEqual(P.orderDrop(rects, from, to < from ? q.top - r.top : q.bottom - r.bottom), to, from + ' over ' + to); });
      // a little nudge isn't a move
      assert.strictEqual(P.orderDrop(rects, from, 6), from); assert.strictEqual(P.orderDrop(rects, from, -6), from);
    });
  });
});
test('match + anagram helpers', function () {
  assert.strictEqual(P.matchScore({ a: '1', b: '3' }, { a: '1', b: '2', c: '3' }), 1);
  assert.ok(P.anagramFits('NWRE', 'WREN'));
  assert.ok(P.anagramFits('LLEBS', 'BELLS'));
  assert.ok(!P.anagramFits('NWR', 'WREN'));
});
test('cooldown: three free tries, then 4s, 8s, 15s, capped at 30s', function () {
  assert.strictEqual(P.coolWait(1), 0);
  assert.strictEqual(P.coolWait(2), 0);
  assert.strictEqual(P.coolWait(3), 4);
  assert.strictEqual(P.coolWait(4), 8);
  assert.strictEqual(P.coolWait(5), 15);
  assert.strictEqual(P.coolWait(6), 30);
  assert.strictEqual(P.coolWait(40), 30);
  var t = 1000000, rec = null, waits = [];
  for (var i = 0; i < 6; i++) { rec = P.coolFail(rec, t); waits.push(rec.wait); t = Math.max(t + 1000, rec.until); }
  assert.deepStrictEqual(waits, [0, 0, 4, 8, 15, 30]);
  assert.strictEqual(rec.until, rec.last + 30000);
  // a long pause forgets the streak
  var later = P.coolFail(rec, rec.last + P.COOL_FORGET + 1);
  assert.strictEqual(later.streak, 1);
  assert.strictEqual(later.wait, 0);
  // stale only once the wait is over and it has been quiet a while
  assert.ok(P.coolStale(null, t));
  assert.ok(!P.coolStale(rec, rec.until - 1));
  assert.ok(!P.coolStale(rec, rec.until + 1));
  assert.ok(P.coolStale(rec, rec.last + P.COOL_FORGET + 1));
});
test('cooldown key: stable per puzzle, distinct between puzzles', function () {
  var a = { kind: 'cipher', title: 'The tin', answer: 'ABC' };
  assert.strictEqual(P.coolKey(a), P.coolKey({ kind: 'cipher', title: 'The tin', answer: 'ABC' }));
  assert.notStrictEqual(P.coolKey(a), P.coolKey({ kind: 'cipher', title: 'The tin', answer: 'ABD' }));
  assert.strictEqual(P.coolKey({ coolKey: 'x', answer: 1 }), P.coolKey({ coolKey: 'x', answer: 2 }));
});
test('sequence entry: separator pads are ignored when checking', function () {
  var pads = [{ id: 'dot' }, { id: 'dash' }, { id: 'gap', sep: true }];
  assert.ok(P.seqEntryMatch(['dot', 'gap', 'dash', 'dash'], ['dot', 'dash', 'dash'], pads));
  assert.ok(P.seqEntryMatch(['dot', 'dash', 'dash'], ['dot', 'dash', 'dash'], pads));
  assert.ok(!P.seqEntryMatch(['dot', 'dash'], ['dot', 'dash', 'dash'], pads));
  assert.ok(!P.seqEntryMatch(['dot', 'dash', 'dash', 'dot'], ['dot', 'dash', 'dash'], pads));
  assert.ok(P.seqEntryMatch([1, 2], ['1', '2'], []));
});
test('seeded rng is deterministic', function () {
  var a = P.rng('x'), b = P.rng('x');
  for (var i = 0; i < 5; i++) assert.strictEqual(a(), b());
  assert.notStrictEqual(P.rng('x')(), P.rng('y')());
});

test('tangle: strings that cross, touch, or only share a pin', function () {
  assert.ok(P.segCross([0, 0], [10, 10], [0, 10], [10, 0]));
  assert.ok(!P.segCross([0, 0], [10, 0], [0, 5], [10, 5]));
  assert.ok(P.segCross([0, 0], [10, 0], [5, 0], [5, 8]), 'a pin lying on a string is a knot');
  assert.ok(P.segCross([0, 0], [10, 0], [4, 0], [14, 0]), 'strings lying along each other are a knot');
  var strings = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]];
  assert.strictEqual(P.tangleCrossings([[0, 0], [10, 0], [10, 10], [0, 10]], strings).length, 0, 'a square and a diagonal: none (they share pins)');
  var x = P.tangleCrossings([[0, 0], [10, 10], [10, 0], [0, 10]], [[0, 1], [2, 3]]);
  assert.strictEqual(x.length, 1);
  assert.ok(Math.abs(x[0][2] - 5) < 1e-6 && Math.abs(x[0][3] - 5) < 1e-6, 'the knot is where they cross');
});
test('tangle: the pins start in knots, the same every time', function () {
  var spec = { kind: 'tangle', title: 'T', pins: [[20, 20], [80, 20], [80, 80], [20, 80], [50, 50], [50, 8]], strings: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [2, 4], [3, 4], [5, 0], [5, 1]] };
  assert.strictEqual(P.tangleCrossings(spec.pins, spec.strings).length, 0, 'the given layout is untangled');
  var a = P.tangleStart(spec), b = P.tangleStart(spec);
  assert.deepStrictEqual(a, b);
  assert.ok(P.tangleCrossings(a, spec.strings).length >= 2, 'the start has knots to undo');
  a.forEach(function (p) { assert.ok(p[0] > 5 && p[0] < 95 && p[1] > 5 && p[1] < 95); });
});
test('tangle: a pin set down on another is eased off it, and kept on the board', function () {
  var pos = [[50, 50], [50, 50], [120, -4]];
  P.tangleSettle(pos, 1);
  var d = Math.hypot(pos[1][0] - pos[0][0], pos[1][1] - pos[0][1]);
  assert.ok(d >= 8.9, 'apart: ' + d);
  P.tangleSettle(pos, 2);
  assert.deepStrictEqual(pos[2], [95, 5]);
});
test('scales: labels, words, the lean of the beam and the weights for a load', function () {
  assert.strictEqual(P.ozLabel(32), '2 lb');
  assert.strictEqual(P.ozLabel(0.25), '¼ oz');
  assert.strictEqual(P.ozLabel(8), '8 oz');
  assert.strictEqual(P.ozWords(22), '1 pound 6 ounces');
  assert.strictEqual(P.ozWords(1), '1 ounce');
  assert.strictEqual(P.ozWords(0.5), '½ ounces');
  assert.strictEqual(P.ozWords(48), '3 pounds');
  assert.ok(P.scaleLean(22, 22).level);
  assert.ok(P.scaleLean(22, 22.1).level, 'within half the least weight');
  assert.ok(P.scaleLean(22, 16).deg > 0, 'the load side goes down');
  assert.ok(P.scaleLean(22, 32).deg < 0, 'the weights side goes down');
  assert.ok(Math.abs(P.scaleLean(1000, 0).deg) <= 16);
  [0.25, 1, 7, 22, 22.3, 37, 63.75].forEach(function (load) {
    var sum = P.scaleMake(load, P.SCALE_WEIGHTS).reduce(function (s, i) { return s + P.SCALE_WEIGHTS[i]; }, 0);
    assert.ok(P.scaleLean(load, sum).level, load + ' balances with ' + sum);
  });
});

test('crossword: numbering, answers, letters given, checking and lengths', function () {
  var rows = ['CAT#', 'A#OX', 'BOX#'];
  var sl = P.xwSlots(rows), keys = sl.map(function (x) { return x.key + ' ' + x.answer; });
  assert.deepStrictEqual(keys, ['1a CAT', '1d CAB', '2d TOX', '3a OX', '4a BOX'], 'numbered along each row, a number for each square that starts one');
  assert.deepStrictEqual(sl[0].cells, [[0, 0], [0, 1], [0, 2]]);
  assert.strictEqual(P.xwSlots(['ab#', 'cd#']).map(function (x) { return x.key; }).join(' '), '1a 1d 2d 3a', 'lower case is read as capitals');
  assert.deepStrictEqual(P.xwGiven({ rows: rows, given: ['C.T#', '.#..', 'b?X#'] }), ['C T#', ' #  ', 'B X#'], 'given letters; anything else is empty');
  assert.deepStrictEqual(P.xwGiven({ rows: rows }), ['   #', ' #  ', '   #'], 'nothing given: all empty');
  var c = P.xwCheck(rows, ['CAT#', 'A#OX', 'B  #']);
  assert.ok(!c.done && c.empty === 2 && c.wrong.length === 0);
  c = P.xwCheck(rows, ['COT#', 'A#OX', 'BOX#']);
  assert.ok(!c.done && c.empty === 0 && c.wrong.length === 1 && c.wrong[0][0] === 0 && c.wrong[0][1] === 1, 'the wrong square is named');
  assert.ok(P.xwCheck(rows, ['cat#', 'a#ox', 'box#']).done, 'done, whatever the case');
  assert.strictEqual(P.xwClue('A winter bug', 3), 'A winter bug (3)');
  assert.strictEqual(P.xwClue('Two words (3,4)', 7), 'Two words (3,4)', 'a length already given is kept');
});

console.log((failed ? 'FAILED ' + failed + ', ' : '') + passed + ' passed');
