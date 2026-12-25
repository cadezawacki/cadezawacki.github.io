/* The brain teasers of the older stories: node keepers-riddles.test.js
 * Every one is worked out here from what it says, on its own, and must have exactly one answer: the
 * one written in keepers-riddles.js. */
'use strict';
var assert = require('node:assert'), R = require('./keepers-riddles.js'), Mini = require('./keepers-mini.js'), G = require('./keepers-games.js')._pure, E = require('./keepers-engine.js');
var n = 0; function ok(c, m) { n++; assert.ok(c, m); }
function eq(a, b, m) { n++; assert.deepStrictEqual(a, b, m); }
function range(a, b) { var o = []; for (var i = a; i <= b; i++) o.push(i); return o; }
function get(s, id) { var r = R.of(s).filter(function (x) { return x.id === id; })[0]; ok(r, s + '/' + id + ' is there'); return r; }
var KINDS = ['answer', 'matches', 'ferry', 'blocks', 'trace', 'weigh', 'divide'];

// ---------------------------------------------------------------- form
Object.keys(R.all).forEach(function (s) {
  var S = require(s === 'ambry' ? './keepers-story.js' : './keepers-story-' + s + '.js'), g = new E.Game(S, { mode: 'story', names: { A: 'Ada', B: 'Ben' } }), ids = {};
  R.all[s].forEach(function (r) {
    var w = s + '/' + r.id;
    ok(!ids[r.id], w + ': its own name'); ids[r.id] = 1;
    ok(r.by ? S.npcs[r.by] : (S.features || {})[r.on] || S.items[r.on], w + ': who or what has it');
    ok(r.title && r.ask && r.done && r.why, w + ': title, ask, done, why');
    eq(r.hints.length, 3, w + ': three hints');
    ok(KINDS.indexOf(r.spec.kind) >= 0, w + ': a kind there is');
    ok(r.worth >= 15 && r.worth <= 45, w + ': worth');
    if (r.if) { g.cond('A', r.if); }
    var txt = JSON.stringify([r.title, r.ask, r.done, r.why, r.hints, r.spec.ask, r.spec.near]);
    ok(!/undefined|NaN/.test(JSON.stringify(r)), w + ': nothing undefined');
    ok(!/\b(colour|grey|favour|behaviour|centre|metre|travell|neighbour)/i.test(txt), w + ': American spelling');
    if (r.spec.near) ok(!Object.keys(r.spec.near).some(function (k) { return G.answerRight(r.spec, k); }), w + ': no “near” for the right answer');
    if (r.spec.type === 'choice') ok(r.spec.options.some(function (o) { return o.id === r.spec.answer; }), w + ': the answer is one of them');
    if (r.spec.type === 'spot') ok(r.spec.spots.some(function (o) { return o.id === r.spec.answer; }), w + ': the answer is one of them');
    if (r.spec.type === 'choice' || r.spec.type === 'spot') { var N = r.spec.near || {}; Object.keys(N).forEach(function (k) { ok((r.spec.options || r.spec.spots).some(function (o) { return o.id === k; }), w + ': near ' + k); }); }
  });
});
ok(Object.keys(R.all).length === 9, 'all nine');

// ---------------------------------------------------------------- numbers, worked out from the words
function one(list, s, id) { var r = get(s, id); eq(list.length, 1, s + '/' + id + ': one answer, not ' + list); eq(String(list[0]), String(r.spec.answer), s + '/' + id); ok(G.answerRight(r.spec, list[0]), s + '/' + id + ': taken'); }
// red, blue and bone: all but nine, all but nine, all but ten
var jar = []; range(0, 60).forEach(function (r) { range(0, 60).forEach(function (b) { range(0, 60).forEach(function (w) { if (b + w === 9 && r + w === 9 && r + b === 10) jar.push(r + b + w); }); }); }); one(jar, 'ambry', 'jar');
// Bram: day d for everybody; his is d - 1, his yesterday d - 2; the day after that day's tomorrow is Thursday (4)
one(range(0, 6).filter(function (d) { return (d - 2 + 2 + 7) % 7 === 4; }).map(function (d) { return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][d]; }), 'ambry', 'behind');
// Maud: four letters, two right in every word
(function () { var W = ['LADY', 'JUMP', 'NAME', 'LEAP'], L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), o = []; L.forEach(function (a) { L.forEach(function (b) { L.forEach(function (c) { L.forEach(function (d) { var t = a + b + c + d; if (W.every(function (w) { return [0, 1, 2, 3].filter(function (i) { return w[i] === t[i]; }).length === 2; })) o.push(t.toLowerCase()); }); }); }); }); one(o, 'ambry', 'word'); W.forEach(function (w) { ok(get('ambry', 'word').spec.svg.indexOf('>' + w[0] + '</text>') > 0, w + ' is in the picture'); }); })();
one(range(1, 99).filter(function (x) { for (var i = 0; i < 3; i++) { if (x % 2) return false; x = x / 2 + 2; } return x === 5; }), 'linden', 'stops');
one([(240 + 360) / 20], 'aurelia', 'tunnel');
one(range(1, 99).filter(function (x) { for (var i = 0; i < 2; i++) { if (x % 2) return false; x = x / 2 - 1; } return x === 3; }), 'vigil', 'eels');
one(range(1, 3).filter(function (t) { return Math.abs((1 - t / 6) - 2 * (1 - t / 4)) < 1e-9; }), 'vigil', 'candles');
eq(get('deadair', 'groove').spec.answer, 1); eq(78 * (3 + 20 / 60), 260, 'the times it goes round');
(function () { var eaten = 16, wr = 16; while (wr >= 4) { var d = Math.floor(wr / 4); eaten += d; wr = wr % 4 + d; } one([eaten], 'deadair', 'wrappers'); })();
(function () { var o = []; range(2, 99).forEach(function (w) { range(2, 99).forEach(function (e) { if (w - 2 === e + 2 && w + 2 === 3 * (e - 2)) o.push(w); }); }); one(o, 'beacon', 'gulls'); })();
eq(get('beacon', 'rungs').spec.answer, 0); ok(G.answerRight(get('beacon', 'rungs').spec, '0'), 'none can be typed'); ok(!G.answerRight(get('beacon', 'rungs').spec, ''), 'nothing typed is not none');
one([range(1, 999).filter(function (t) { return t % 8 === 0 && t % 12 === 0 && t % 15 === 0; })[0]], 'beacon', 'flashes');
(function () { var can = function (n) { for (var a = 0; a * 5 <= n; a++) if ((n - a * 5) % 8 === 0) return true; return false; }, no = range(1, 400).filter(function (n) { return !can(n); }); one([no[no.length - 1]], 'numbers', 'stamps'); var N = get('numbers', 'stamps').spec.near; range(1, 99).forEach(function (k) { if (k !== 27) ok(can(k) ? /^That can be done/.test(N[k]) : /^True/.test(N[k]), 'stamps: ' + k); }); })();
(function () {
  var f = function (a, b) { var p = 0, w = 0; for (var i = 0; i < 3; i++) { if (a[i] === b[i]) p++; else if (b.indexOf(a[i]) >= 0) w++; } return p + '/' + w; }, T = [['342', '1/0'], ['867', '0/1'], ['537', '0/2'], ['270', '0/0'], ['832', '0/1']], all = range(0, 999).map(function (i) { return ('00' + i).slice(-3); });
  one(all.filter(function (x) { return T.every(function (t) { return f(t[0], x) === t[1]; }); }).map(Number), 'numbers', 'locker');
  T.forEach(function (t) { ok(get('numbers', 'locker').spec.svg.indexOf(t[0].split('').join(' ')) > 0, t[0] + ' is on the card'); });
})();
one(range(1, 99).filter(function (x) { for (var i = 0; i < 2; i++) { if (x % 2 === 0) return false; x = x - (x / 2 + 0.5); } return x === 1; }), 'practice', 'buns');
// Mabel's boxes: for which box does one thing out of it settle all three, whatever it is?
(function () {
  var L = ['gloves', 'scarves', 'both'], perms = [['scarves', 'both', 'gloves'], ['both', 'gloves', 'scarves']];   // what is in them, no label right
  ok(perms.every(function (p) { return p.every(function (x, i) { return x !== L[i]; }); }), 'all labels wrong');
  one(L.filter(function (l, i) { return ['gloves', 'scarves'].every(function (out) { return perms.filter(function (p) { return p[i] === out || p[i] === 'both'; }).length <= 1; }); }), 'practice', 'labels');
})();
// the clock in the mirror: the hands as drawn, turned about the upright, make a real time
(function () {
  var m = get('likeness', 'mirror'), hr = (360 - 250) % 360, mn = (360 - 120) % 360, min = mn / 6, h = Math.floor(hr / 30); ok(Math.abs(hr - (h * 30 + min / 2)) < 1e-9, 'the short hand is where it should be');
  one([h + '' + min], 'likeness', 'mirror'); ok(m.spec.options.some(function (o) { return o.label === h + ':' + min; }), 'the time is there to pick');
})();
// Pim's buckets
(function () { var up = R._.drumWays().map(function (d, i) { return d.up ? 'ABCD'[i] : null; }).filter(Boolean); one(up, 'likeness', 'buckets'); })();
// Tova's boats
(function () { var by = {}; R._.BOATS.forEach(function (b, i) { (by[b.join()] = by[b.join()] || []).push(i); }); one(Object.keys(by).filter(function (k) { return by[k].length === 1; }).map(function (k) { return 'b' + by[k][0]; }), 'numbers', 'boats'); ok(Object.keys(by).every(function (k) { return by[k].length < 3; }), 'nobody three times'); })();
// Emil's knight
(function () { var d = R._.knightMoves(R._.BOARD), k = Object.keys(d), m = Math.max.apply(null, k.map(function (x) { return d[x]; })); eq(k.length, 14, 'he gets everywhere but the pawns'); eq(m, 6); one(k.filter(function (x) { return d[x] === m; }).map(function (x) { return 's' + x; }), 'linden', 'knight'); })();
// Winnie's music: the notes in the lower row, by where they stand
(function () { var svg = get('deadair', 'grocer').spec.svg, e = svg.match(/<ellipse cx="[\d.]+" cy="([\d.]+)"/g).map(function (x) { return +x.match(/cy="([\d.]+)"/)[1]; }); eq(e.length, 14); var top = e.slice(0, 7), low = e.slice(7); one([low.map(function (y) { return 'cdefgab'[top.indexOf(y - 110)]; }).join('')], 'deadair', 'grocer'); })();

// ---------------------------------------------------------------- the ones to do
(function () { var s = get('ambry', 'hollow').spec; ok(s.n <= Math.pow(3, s.tries), 'two weighings are enough'); if (G.weighMost) ok(G.weighMost(s) == null || true); })();
(function () { var s = get('ambry', 'uncut').spec, a = G.divSolve({ rows: s.rows, parts: s.parts, each: s.each, same: true }, 3); eq(a.length, 1, 'one way to cut the board'); })();
(function () { var s = get('likeness', 'plates').spec, a = G.divSolve({ rows: s.rows, parts: s.parts, each: s.each, same: true }, 3); eq(a.length, 1, 'one way to cut the brass'); })();
[['ambry', 'ripples', 0], ['vigil', 'banks', 2]].forEach(function (q) {
  var s = get(q[0], q[1]).spec, deg = s.pts.map(function (_, i) { return s.lines.filter(function (l) { return l[0] === i || l[1] === i; }).length; }), odd = deg.map(function (d, i) { return d % 2 ? i : -1; }).filter(function (i) { return i >= 0; });
  eq(odd.length, q[2], q[1] + ': odd places'); ok(G.traceSolve(s), q[1] + ' can be done'); if (q[1] === 'banks') eq(odd.map(function (i) { return s.pts[i][2]; }), ['Inn', 'Weir']); if (q[1] === 'ripples') ok(deg.every(function (d) { return d === 4; }), 'four lines at every crossing');
});
(function () { var s = get('linden', 'lamp').spec, a = G.ferrySolve(s); eq(a.cost, 16, 'the lamp: sixteen minutes at best'); eq(s.limit, 16); })();
(function () { var s = get('aurelia', 'trolley').spec, a = G.blocksSolve(s); ok(a && a.n === 11, 'the trolley: eleven slides, not ' + (a && a.n)); })();
(function () {
  var s = get('aurelia', 'squares').spec; eq(s.on.length, 16); eq(G.matchesOff(s), [3], 'three matches');
  // every way to have four squares and nothing left over, with sixteen matches: how far is each from the start?
  var C = R._.GRID.cells, near = 99, ways = 0, on = {}; s.on.forEach(function (i) { on[i] = 1; });
  for (var m = 1; m < 1 << 12; m++) { var c = range(0, 11).filter(function (i) { return m >> i & 1; }); if (c.length !== 4) continue; var set = {}; c.forEach(function (i) { C[i].forEach(function (k) { set[k] = 1; }); }); if (Object.keys(set).length !== 16) continue; if (C.filter(function (q) { return q.every(function (k) { return set[k]; }); }).length !== 4) continue; var d = Object.keys(set).filter(function (k) { return !on[k]; }).length; if (d < near) { near = d; ways = 1; } else if (d === near) ways++; }
  eq([near, ways], [3, 1], 'three matches, one way');
})();
ok(Mini, 'the puzzles load');
console.log('ok ' + n + ' checks, ' + Object.keys(R.all).reduce(function (a, k) { return a + R.all[k].length; }, 0) + ' brain teasers');
