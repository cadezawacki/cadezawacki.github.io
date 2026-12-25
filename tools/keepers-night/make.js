/* The bank of the Night Desk's cases, found once and kept in txt/widgets/keepers/keepers-night-bank.js.
 *
 *   node tools/keepers-night/make.js <level 0|1|2> <how many> [seed] [seconds]   prints them, one to a line
 *   node tools/keepers-night/make.js bank dusk.txt midnight.txt small.txt        writes the bank from such lists
 *
 * A case here has no names yet: people, hours and places are numbers, and the date gives them faces
 * (keepers-night.js). One line: the evening (who by who, hour by hour, the place), the one who took it,
 * the hour, then what was said: <speaker or -><code>, see SAY in keepers-night.js.
 *   a<t><p> at        n<t><p> not at      o<t><p> alone there   l<t> alone          h<p> there all evening
 *   v<p> never there  s<t><t> stayed      r always moving       w<o><t> with        W<o><t><t> with, twice
 *   x<o><t> not with  m<o> never met      b<p><p> first, later  e<p><t> nobody      c<p><t><n> so many there
 * Every case has one solution, needs all that is said, and at level 2 one of them lies about everything.
 */
'use strict';
var LV = [{ n: 3, p: 3, min: 5, max: 7 }, { n: 4, p: 4, min: 7, max: 9 }, { n: 4, p: 3, min: 7, max: 9, liar: true }];
var T = 3;
function rng(a) { return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// a code → { on: the squares it speaks of, f(g) → 1 holds, -1 broken, 0 open }; g[who * 3 + hour] is a place or -1
function rule(me, code, n) {
  var k = code[0], a = +code[1], b = +code[2], c = +code[3], sq = function (w, t) { return w * T + t; }, all = function (w) { return [0, 1, 2].map(function (t) { return sq(w, t); }); };
  var hour = function (t) { var o = []; for (var w = 0; w < n; w++) o.push(sq(w, t)); return o; };
  var is = function (i, p) { return function (g) { return g[i] < 0 ? 0 : g[i] === p ? 1 : -1; }; };
  var eq = function (i, j) { return function (g) { return g[i] < 0 || g[j] < 0 ? 0 : g[i] === g[j] ? 1 : -1; }; };
  var no = function (f) { return function (g) { return -f(g); }; };
  var and = function (fs) { return function (g) { var r = 1; for (var i = 0; i < fs.length; i++) { var v = fs[i](g); if (v < 0) return -1; if (!v) r = 0; } return r; }; };
  var others = []; for (var w = 0; w < n; w++) if (w !== me) others.push(w);
  if (k === 'a') return { on: [sq(me, a)], f: is(sq(me, a), b) };
  if (k === 'n') return { on: [sq(me, a)], f: no(is(sq(me, a), b)) };
  if (k === 'l') return { on: hour(a), f: and(others.map(function (o) { return no(eq(sq(me, a), sq(o, a))); })) };
  if (k === 'o') return { on: hour(a), f: and([is(sq(me, a), b)].concat(others.map(function (o) { return no(is(sq(o, a), b)); }))) };
  if (k === 'h') return { on: all(me), f: and(all(me).map(function (i) { return is(i, a); })) };
  if (k === 'v') return { on: all(me), f: and(all(me).map(function (i) { return no(is(i, a)); })) };
  if (k === 's') return { on: [sq(me, a), sq(me, b)], f: eq(sq(me, a), sq(me, b)) };
  if (k === 'r') return { on: all(me), f: and([no(eq(sq(me, 0), sq(me, 1))), no(eq(sq(me, 1), sq(me, 2)))]) };
  if (k === 'w') return { on: [sq(me, b), sq(a, b)], f: eq(sq(me, b), sq(a, b)) };
  if (k === 'W') return { on: [sq(me, b), sq(a, b), sq(me, c), sq(a, c)], f: and([eq(sq(me, b), sq(a, b)), eq(sq(me, c), sq(a, c))]) };
  if (k === 'x') return { on: [sq(me, b), sq(a, b)], f: no(eq(sq(me, b), sq(a, b))) };
  if (k === 'm') return { on: all(me).concat(all(a)), f: and([0, 1, 2].map(function (t) { return no(eq(sq(me, t), sq(a, t))); })) };
  if (k === 'b') return { on: all(me), f: function (g) { var x = g[sq(me, 0)], y = g[sq(me, 1)], z = g[sq(me, 2)]; if (x < 0 || y < 0 || z < 0) return 0; return (x === a && (y === b || z === b)) || (y === a && z === b) ? 1 : -1; } };
  if (k === 'e' || k === 'c') {
    var h = hour(b), want = k === 'e' ? 0 : c;
    return { on: h, f: function (g) { var in_ = 0, open = 0; for (var i = 0; i < h.length; i++) { if (g[h[i]] < 0) open++; else if (g[h[i]] === a) in_++; } return in_ > want || in_ + open < want ? -1 : open ? 0 : 1; } };
  }
  throw new Error('code ' + code);
}
function parse(line) {   // → { g, thief, hour, say: [{ who (-1: nobody), code }] }
  var x = line.trim().split(' ');
  return { g: x[0].split('').map(Number), thief: +x[1][0], hour: +x[1][1], say: x.slice(2).map(function (s) { return { who: s[0] === '-' ? -1 : +s[0], code: s.slice(1) }; }) };
}
// how many evenings all of it fits (stops at most), with rules [{ on, f }]
function count(rs, n, p, most, out) {
  var N = n * T, g = new Array(N).fill(-1), by = [], deg = [], i;
  for (i = 0; i < N; i++) { by.push([]); deg.push(0); }
  rs.forEach(function (r) { r.on.forEach(function (s) { by[s].push(r); deg[s] += 1 / r.on.length; }); });
  var order = []; for (i = 0; i < N; i++) order.push(i); order.sort(function (a, b) { return deg[b] - deg[a]; });
  var found = 0;
  (function go(k) {
    if (k === N) { found++; if (out) out.push(g.slice()); return; }
    var s = order[k], R = by[s];
    for (var v = 0; v < p && found < most; v++) {
      g[s] = v; var ok = true;
      for (var q = 0; q < R.length; q++) if (R[q].f(g) < 0) { ok = false; break; }
      if (ok) go(k + 1);
    }
    g[s] = -1;
  })(0);
  return found;
}
function solve(say, L, most, out) {
  if (!L.liar) return count(say.map(function (x) { return rule(x.who, x.code, L.n); }), L.n, L.p, most, out);
  var tot = 0;
  for (var w = 0; w < L.n && tot < most; w++) {
    if (!say.some(function (x) { return x.who === w; })) continue;
    tot += count(say.map(function (x) { var r = rule(x.who, x.code, L.n); return x.who === w ? { on: r.on, f: function (g) { return -r.f(g); } } : r; }), L.n, L.p, most - tot, out);
  }
  return tot;
}
function holds(say, w, L) { return count(say.filter(function (x) { return x.who === w; }).map(function (x) { return rule(w, x.code, L.n); }), L.n, L.p, 1) > 0; }
function codes(me, L) {
  var o = [], t, p, q, w, L2;
  if (me < 0) { for (p = 0; p < L.p; p++) for (t = 0; t < T; t++) { o.push('e' + p + t); for (q = 2; q <= L.n; q++) o.push('c' + p + t + q); } return o; }
  for (t = 0; t < T; t++) { o.push('l' + t); for (p = 0; p < L.p; p++) o.push('a' + t + p, 'n' + t + p, 'o' + t + p); }
  o.push('s01', 's12', 's02', 'r');
  for (p = 0; p < L.p; p++) { o.push('h' + p, 'v' + p); for (q = 0; q < L.p; q++) if (q !== p) o.push('b' + p + q); }
  for (w = 0; w < L.n; w++) if (w !== me) { o.push('m' + w, 'W' + w + '01', 'W' + w + '12', 'W' + w + '02'); for (t = 0; t < T; t++) o.push('w' + w + t, 'x' + w + t); }
  return o;
}
// how much each says outright: the plain ones are rationed, the telling ones are tried first
var PLAIN = { a: 1, o: 1, h: 1 }, LIKE = { W: 1, w: 1.2, m: 1.3, v: 1.3, s: 1.2, b: 1.1, l: 1.2, r: .8, e: 1.1, c: 1.2, x: .5, n: .4, a: 1, o: .9, h: .5 };
function attempt(L, r) {
  var pick = function (n) { return Math.floor(r() * n); }, g = [], w, t;
  for (w = 0; w < L.n; w++) for (t = 0; t < T; t++) g.push(t && r() < 0.3 ? g[w * T + t - 1] : pick(L.p));
  var thief = pick(L.n), hour = pick(T), here = g[thief * T + hour];
  for (w = 0; w < L.n; w++) if (w !== thief && g[w * T + hour] === here) return null;
  var truth = function (me, c) { return rule(me, c, L.n).f(g) > 0; }, pool = [];
  for (w = -1; w < L.n; w++) codes(w, L).forEach(function (c) {
    var lie = L.liar && w === thief;
    if (truth(w, c) === !!lie) return;
    // nobody gives it away in one breath
    if (!lie && w === thief && (c === 'o' + hour + here || c === 'a' + hour + here || c === 'l' + hour || c === 'h' + here)) return;
    if (lie && 'nxr'.indexOf(c[0]) >= 0) return;
    if (w < 0 && c[0] === 'c' && +c[1] === here && +c[2] === hour) return;
    pool.push({ who: w, code: c, s: r() * LIKE[c[0]] });
  });
  pool.sort(function (a, b) { return b.s - a.s; });
  // take what tells the most, until there is only one evening left
  var say = [], plain = 0, trace = 0, kinds = {}, per = {}, cap = Math.ceil(L.max / L.n) + (L.liar ? 0 : 1);
  var fits = function (x) {
    var k = x.code[0];
    if (PLAIN[k] && x.who >= 0 && !(L.liar && x.who === thief) && plain >= (L.n === 3 ? 1 : 2)) return false;
    if (x.who < 0 && trace >= 2) return false;
    // a liar's story hangs together: one that contradicts itself is no puzzle
    if (L.liar && x.who === thief && !holds(say.concat([x]), thief, L)) return false;
    return (kinds[k] || 0) < 3 && (x.who < 0 || (per[x.who] || 0) < (L.liar && x.who === thief ? 3 : cap)) && !say.some(function (y) { return y.who === x.who && y.code[0] === k && (k === 'b' || k === 's'); });
  };
  var add = function (x) { say.push(x); var k = x.code[0]; kinds[k] = (kinds[k] || 0) + 1; if (PLAIN[k] && x.who >= 0 && !(L.liar && x.who === thief)) plain++; if (x.who < 0) trace++; else per[x.who] = (per[x.who] || 0) + 1; };
  if (L.liar) for (w = 0; w < L.n; w++) for (t = 0; t < 2; t++) { var x0 = pool.filter(function (x) { return x.who === w && say.indexOf(x) < 0 && fits(x); })[0]; if (!x0) return null; add(x0); }
  var MOST = 400, have = solve(say, L, MOST);
  while (have > 1 && say.length < L.max + 3) {
    var best = null, bn = have, cand = pool.filter(function (x) { return say.indexOf(x) < 0 && fits(x); }).slice(0, 14);
    cand.forEach(function (x) { var c = solve(say.concat([x]), L, bn + (have === MOST ? 1 : 0)); if (c >= 1 && (c < bn || (!best && have === MOST))) { best = x; bn = c; } });
    if (!best) return null;
    add(best); have = solve(say, L, MOST);
  }
  if (have !== 1) return null;
  // nothing is said that isn't needed
  say.slice().sort(function () { return r() - 0.5; }).forEach(function (x) {
    var rest = say.filter(function (y) { return y !== x; });
    if (x.who >= 0 && rest.filter(function (y) { return y.who === x.who; }).length < (L.liar ? 2 : 1)) return;
    if (solve(rest, L, 2) === 1) say = rest;
  });
  if (say.length < L.min || say.length > L.max) return null;
  for (w = 0; w < L.n; w++) if (!say.some(function (x) { return x.who === w; })) return null;
  if (Object.keys(say.reduce(function (o, x) { o[x.code[0]] = 1; return o; }, {})).length < 4) return null;
  say.sort(function (a, b) { return (a.who < 0 ? 9 : a.who) - (b.who < 0 ? 9 : b.who); });
  return g.join('') + ' ' + thief + hour + ' ' + say.map(function (x) { return (x.who < 0 ? '-' : x.who) + x.code; }).join(' ');
}
// ---- where one of them lies, every evening there could be is held as a bit (3^12 of them), and each statement as the
// evenings it is true of: what still fits is then one AND away, for each of them as the liar
function bits(L) {
  var N = L.n * T, tot = Math.pow(L.p, N), W = Math.ceil(tot / 32), S = {}, list = [], w;
  for (w = -1; w < L.n; w++) codes(w, L).forEach(function (c) { if (w >= 0 && 'nxr'.indexOf(c[0]) >= 0) return; var x = { who: w, code: c, b: new Uint32Array(W) }; S[w + c] = x; list.push([x, rule(w, c, L.n).f]); });
  var g = new Array(N).fill(0);
  for (var i = 0; i < tot; i++) {
    for (var k = 0; k < list.length; k++) if (list[k][1](g) > 0) list[k][0].b[i >>> 5] |= 1 << (i & 31);
    for (var q = 0; q < N && ++g[q] === L.p; q++) g[q] = 0;
  }
  return { W: W, tot: tot, all: list.map(function (x) { return x[0]; }) };
}
function pop(v) { v = v - ((v >>> 1) & 0x55555555); v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return Math.imul((v + (v >>> 4)) & 0x0F0F0F0F, 0x01010101) >>> 24; }
function quick(L, B, r) {
  var pick = function (n) { return Math.floor(r() * n); }, g = [], w, t, h, i;
  for (w = 0; w < L.n; w++) for (t = 0; t < T; t++) g.push(t && r() < 0.3 ? g[w * T + t - 1] : pick(L.p));
  var thief = pick(L.n), hour = pick(T), here = g[thief * T + hour];
  for (w = 0; w < L.n; w++) if (w !== thief && g[w * T + hour] === here) return null;
  var idx = 0; for (i = g.length - 1; i >= 0; i--) idx = idx * L.p + g[i];
  var pool = B.all.filter(function (x) {
    var yes = !!(x.b[idx >>> 5] & (1 << (idx & 31)));
    if (yes === (x.who === thief)) return false;
    return !(x.who < 0 && x.code[0] === 'c' && +x.code[1] === here && +x.code[2] === hour);
  });
  // open[h]: the evenings that are left if h is the one who lies; tale: those that the liar's own story would fit
  var open = [], tale, say = [];
  function start() { open = []; for (h = 0; h < L.n; h++) open.push(new Uint32Array(B.W).fill(0xFFFFFFFF)); tale = new Uint32Array(B.W).fill(0xFFFFFFFF); if (B.tot % 32) open.concat([tale]).forEach(function (o) { o[B.W - 1] = (1 << (B.tot % 32)) - 1; }); }
  function take(x) { for (h = 0; h < L.n; h++) { var o = open[h], not = x.who === h; for (i = 0; i < B.W; i++) o[i] &= not ? ~x.b[i] : x.b[i]; } if (x.who === thief) for (i = 0; i < B.W; i++) tale[i] &= x.b[i]; }
  function left(x, stop) { var n = 0; for (var q = 0; q < L.n; q++) { var o = open[q], not = x && x.who === q; for (var j = 0; j < B.W; j++) if (o[j]) { var v = x ? o[j] & (not ? ~x.b[j] : x.b[j]) : o[j]; if (v) n += pop(v); } if (n > stop) return n; } return n; }
  function sane(x) { if (x.who !== thief) return true; for (var j = 0; j < B.W; j++) if (tale[j] & x.b[j]) return true; return false; }
  function fits(x) {
    var k = x.code[0], mine = say.filter(function (y) { return y.who === x.who; });
    if (say.indexOf(x) >= 0 || mine.length >= (x.who < 0 ? 2 : 3) || mine.some(function (y) { return y.code[0] === k && x.who >= 0; })) return false;
    if (say.filter(function (y) { return y.code[0] === k; }).length >= 3) return false;
    if (PLAIN[k] && x.who >= 0 && x.who !== thief && say.filter(function (y) { return PLAIN[y.code[0]] && y.who >= 0 && y.who !== thief; }).length >= 2) return false;
    return sane(x);
  }
  start();
  for (w = 0; w < L.n; w++) for (t = 0; t < 2; t++) {
    var c0 = pool.filter(function (x) { return x.who === w && fits(x); }), best0 = null, s0 = -1;
    c0.forEach(function (x) { var s = r() * LIKE[x.code[0]]; if (s > s0) { s0 = s; best0 = x; } });
    if (!best0) return null; say.push(best0); take(best0);
  }
  var have = left(null, 1e9);
  while (have > 1) {
    if (say.length >= L.max + 2) return null;
    var best = null, bn = have;
    pool.forEach(function (x) { if (!fits(x)) return; var c = left(x, bn); if (c >= 1 && c < bn) { bn = c; best = x; } });
    if (!best) return null; say.push(best); take(best); have = bn;
  }
  // nothing is said that isn't needed
  say.slice().sort(function () { return r() - 0.5; }).forEach(function (x) {
    var rest = say.filter(function (y) { return y !== x; });
    if (x.who >= 0 && rest.filter(function (y) { return y.who === x.who; }).length < 2) return;
    start(); rest.forEach(take); if (left(null, 1) === 1) say = rest;
  });
  if (say.length < L.min || say.length > L.max || Object.keys(say.reduce(function (o, x) { o[x.code[0]] = 1; return o; }, {})).length < 4) return null;
  say.sort(function (a, b) { return (a.who < 0 ? 9 : a.who) - (b.who < 0 ? 9 : b.who); });
  return g.join('') + ' ' + thief + hour + ' ' + say.map(function (x) { return (x.who < 0 ? '-' : x.who) + x.code; }).join(' ');
}
module.exports = { LV: LV, parse: parse, solve: solve, rule: rule, holds: holds };
if (require.main === module && process.argv[2] === 'bank') {
  // node tools/keepers-night/make.js bank dusk.txt midnight.txt small.txt → keepers-night-bank.js
  var fs = require('fs'), path = require('path'), lists = process.argv.slice(3, 6).map(function (f, i) {
    var seen = {};
    return fs.readFileSync(f, 'utf8').split('\n').map(function (l) { return l.trim(); }).filter(function (l) {
      if (!l || seen[l.split(' ')[0]]) return false; seen[l.split(' ')[0]] = 1;
      var c = parse(l); return !LV[i].liar || holds(c.say, c.thief, LV[i]);
    });
  });
  var out = '/* The Night Desk\'s cases, by level: dusk, midnight, the small hours (found and written by tools/keepers-night/make.js,\n * which says how a line reads; keepers-night.js gives them people, places and hours). */\n(function (root) {\n  \'use strict\';\n  var B = [\n' +
    lists.map(function (l) { var rows = []; for (var i = 0; i < l.length; i += 3) rows.push(l.slice(i, i + 3).join('|')); return "    ('" + rows.join("|' +\n     '") + "').split('|')"; }).join(',\n') +
    '\n  ];\n  root.__KeepersNightBank = B;\n  if (typeof module !== \'undefined\' && module.exports) module.exports = B;\n})(typeof window !== \'undefined\' ? window : globalThis);\n';
  fs.writeFileSync(path.join(__dirname, '../../txt/widgets/keepers/keepers-night-bank.js'), out);
  console.log(lists.map(function (l) { return l.length; }).join(' + ') + ' cases');
} else if (require.main === module) {
  var lv = +process.argv[2], want = +process.argv[3] || 10, r = rng((+process.argv[4] || 1) * 7919 + lv), seen = {}, got = 0, tries = 0, t0 = Date.now(), secs = +process.argv[5] || 50;
  var B = LV[lv].liar ? bits(LV[lv]) : null; if (B) console.error('ready after ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  while (got < want && Date.now() - t0 < secs * 1000) { tries++; var c = B ? quick(LV[lv], B, r) : attempt(LV[lv], r); if (c && !seen[c.split(' ')[0]]) { seen[c.split(' ')[0]] = 1; got++; console.log(c); } }
  console.error('level ' + lv + ': ' + got + ' in ' + tries + ' tries, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}
