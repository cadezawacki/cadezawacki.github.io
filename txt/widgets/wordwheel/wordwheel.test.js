/* Word Wheel — node tests for the DOM-free Model.  Run: node txt/widgets/wordwheel/wordwheel.test.js */
'use strict';
var fs = require('fs');
var path = require('path');
var M = require('./wordwheel.js');

var checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL:', msg); } }
function eq(a, b, msg) { var A = JSON.stringify(a), B = JSON.stringify(b); ok(A === B, msg + ' — got ' + A + ', want ' + B); }

var DATA_TEXT = fs.readFileSync(path.join(__dirname, 'wordwheel-words.txt'), 'utf8');
var LT_TEXT = fs.readFileSync(path.join(__dirname, '..', 'lettertiles', 'lettertiles-words.js'), 'utf8');
var D = M.parseData(DATA_TEXT);
var P = M.parseLetterTiles(LT_TEXT);
var WIDE = new Set();
P.forEach(function (s) { M.decodeFront(s, function (w) { WIDE.add(w); }); });
function brute(list, wheel) {
  return list.filter(function (w) { return w.length >= 4 && w.length <= 9 && w.indexOf(wheel.center) >= 0 && M.fits(w, wheel.cnt); }).sort();
}

// ---- blocklist -------------------------------------------------------------------------
(function () {
  ok(M.blocked(M.rot13('encr')), 'blocklist has a crude word');
  ok(M.blocked(M.rot13('shpxvat')), 'blocklist has an inflected form');
  ok(!M.blocked('garden'), 'ordinary word not blocked');
  eq(M.rot13(M.rot13('wheel')), 'wheel', 'rot13 round trip');
})();

// ---- day keys ----------------------------------------------------------------------------
(function () {
  eq(M.dayIndex(M.EPOCH), 0, 'epoch is day 0');
  eq(M.addDays('2026-12-31', 1), '2027-01-01', 'year rollover');
  eq(M.addDays('2028-02-28', 1), '2028-02-29', 'leap day');
  eq(M.addDays('2026-03-08', 1), '2026-03-09', 'DST spring day is one day');
  eq(M.addDays('2026-11-01', -1), '2026-10-31', 'back one day');
  eq(M.fromNum(M.dayNum('2026-07-04')), '2026-07-04', 'dayNum/fromNum round trip');
  eq(M.dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05', 'local day key');
  ok(M.isKey('2026-12-08') && !M.isKey('2026-12-8') && !M.isKey(null), 'isKey');
})();

// ---- front coding ------------------------------------------------------------------------
(function () {
  var r = M.rng(7), words = [];
  for (var i = 0; i < 400; i++) {
    var n = 2 + Math.floor(r() * 13), w = '';
    for (var j = 0; j < n; j++) w += 'abcde'.charAt(Math.floor(r() * 5));
    words.push(w);
  }
  words = Array.from(new Set(words)).sort();
  var enc = M.encodeFront(words), back = [];
  M.decodeFront(enc, function (w) { back.push(w); });
  eq(back, words, 'front coding round trip (long shared prefixes capped at 9)');
  var shared = M.encodeFront(['abcdefghijkl', 'abcdefghijkm']);
  eq(shared, '0abcdefghijkl9jkm', 'shared prefix capped at 9');
})();

// ---- the Letter Tiles list ------------------------------------------------------------------
(function () {
  ok(P && P.length === 26, 'letter tiles: 26 parts');
  var n = +/n: (\d+)/.exec(LT_TEXT)[1];
  eq(WIDE.size, n, 'letter tiles: decodes every word (' + n + ')');
  ok(WIDE.has('aardvark') && WIDE.has('zebra') && WIDE.has('wheel'), 'letter tiles: known words decode');
  var bad = 0;
  WIDE.forEach(function (w) { if (!/^[a-z]{2,15}$/.test(w)) bad++; });
  eq(bad, 0, 'letter tiles: only a-z words');
  eq(M.parseLetterTiles('nonsense'), null, 'letter tiles: junk → null');
  eq(M.parseLetterTiles('x({ n: 1, p: ["a"] })'), null, 'letter tiles: wrong part count → null');
})();

// ---- the Word Wheel data ---------------------------------------------------------------------
(function () {
  ok(D.answers.length > 20000, 'answers: a big common list (' + D.answers.length + ')');
  var sorted = true, shape = true, inWide = true, blk = 0;
  for (var i = 0; i < D.answers.length; i++) {
    var w = D.answers[i];
    if (i && D.answers[i - 1] >= w) sorted = false;
    if (!/^[a-z]{4,9}$/.test(w)) shape = false;
    if (!WIDE.has(w)) inWide = false;
    if (M.blocked(w)) blk++;
    if (D.masks[i] !== M.mask(w)) shape = false;
  }
  ok(sorted, 'answers: sorted and unique');
  ok(shape, 'answers: 4-9 letters with matching masks');
  ok(inWide, 'answers: every one is in the wide list');
  eq(blk, 0, 'answers: no blocked word');
  ok(D.set.garden && D.set.wheel && !D.set.zzzz, 'answer set lookups');
  ok(!D.set.aardwolf, 'answers: obscure words are not required');
  ok(D.wheels.length > 3000 && D.daily.length > 2000, 'wheels: thousands of seeds (' + D.wheels.length + ', ' + D.daily.length + ' daily)');
  // Every stored count is what the generator computes (all daily centers, a sample of the rest).
  var r = M.rng(11), mism = 0, n = 0, badSeed = 0;
  D.wheels.forEach(function (e) {
    if (!D.set[e.seed] || e.seed.length !== 9) badSeed++;
    Object.keys(e.centers).forEach(function (c) {
      var dly = e.daily && M.dailyCenters(e).indexOf(c) >= 0;
      if (!dly && r() > 0.08) return;
      n++;
      if (M.answersFor(D, M.makeWheel(e.seed, c)).length !== e.centers[c]) mism++;
      if (M.RARE_CENTER.indexOf(c) >= 0) mism++;
    });
  });
  eq(badSeed, 0, 'wheels: every seed is a nine-letter answer');
  eq(mism, 0, 'wheels: stored answer counts match (' + n + ' checked)');
  var tiny = M.parseData('# c\n@A\n0able2c\n0bake\n@W\nabcdefghi da20b3\nbadline xx\n');
  eq(tiny.answers, ['able', 'bake'], 'parseData: drops words outside 4-9 letters');
  eq(tiny.wheels.length, 1, 'parseData: skips malformed wheel lines');
  eq(tiny.daily, [0], 'parseData: daily list holds seeds with a daily center');
})();

// ---- wheels and the daily generator ------------------------------------------------------------
(function () {
  var w = M.makeWheel('emigrated', 'g');
  eq([w.seed, w.center, w.outer, w.key], ['emigrated', 'g', 'emiratedx'.slice(0, 0) + 'emirated', 'emigrated:g'], 'makeWheel: outer is the seed minus the center');
  eq(M.makeWheel('emigrated', 'g', 'detarime').outer, 'detarime', 'makeWheel: keeps a valid outer order');
  eq(M.makeWheel('emigrated', 'g', 'zzzzzzzz').outer, 'emirated', 'makeWheel: rejects a wrong outer order');
  eq(M.makeWheel('emigrated', 'z'), null, 'makeWheel: center must be in the seed');
  eq(M.makeWheel('short', 's'), null, 'makeWheel: seed must have nine letters');

  var a = M.daily(D, '2026-12-08'), b = M.daily(M.parseData(DATA_TEXT), '2026-12-08');
  eq([a.seed, a.center, a.outer], [b.seed, b.center, b.outer], 'daily: same date → same wheel (fresh parse too)');
  eq(a.day, '2026-12-08', 'daily: carries its day');
  eq(M.daily(D, 'not a day'), null, 'daily: bad key → null');
  var seen = {}, repeats = 0, problems = [], nineless = 0, minN = 99, maxN = 0, lastSeed = {};
  for (var i = 0; i < 1100; i++) {
    var k = M.addDays(M.EPOCH, i), wh = M.daily(D, k), ans = M.answersFor(D, wh);
    var entry = D.wheels[D.bySeed[wh.seed]];
    if (!entry || !entry.daily) problems.push(k + ' not a daily seed');
    if (M.RARE_CENTER.indexOf(wh.center) >= 0) problems.push(k + ' rare center ' + wh.center);
    if ((wh.outer + wh.center).split('').sort().join('') !== wh.seed.split('').sort().join('')) problems.push(k + ' letters');
    if (ans.length < M.DAILY_MIN || ans.length > M.DAILY_MAX) problems.push(k + ' count ' + ans.length);
    if (!ans.some(function (x) { return x.length === 9; })) nineless++;
    if (ans.some(function (x) { return x.length < 4 || x.indexOf(wh.center) < 0 || !M.fits(x, wh.cnt); })) problems.push(k + ' bad answer');
    if (lastSeed[wh.seed] !== undefined && i - lastSeed[wh.seed] < 1000) repeats++;
    lastSeed[wh.seed] = i;
    seen[wh.key] = 1;
    minN = Math.min(minN, ans.length); maxN = Math.max(maxN, ans.length);
  }
  eq(problems.slice(0, 5), [], 'daily: 1100 days meet every constraint');
  eq(nineless, 0, 'daily: every wheel has a nine-letter word');
  eq(repeats, 0, 'daily: no seed repeats within 1000 days');
  ok(minN >= 20 && maxN <= 60 && maxN - minN > 20, 'daily: answer counts spread over 20-60 (' + minN + '-' + maxN + ')');
  var x1 = M.daily(D, '2026-12-09');
  ok(x1.seed !== a.seed, 'daily: the next day is a different wheel');
  // Answers equal a brute-force filter of the answer list.
  [a, x1, M.daily(D, '2027-03-01')].forEach(function (wh) {
    eq(M.answersFor(D, wh), brute(D.answers, wh), 'answersFor = brute force for ' + wh.key);
  });
  ok(M.daily(D, M.addDays(M.EPOCH, -5)) !== null, 'daily: dates before the epoch still work');
  var far = M.daily(D, M.addDays(M.EPOCH, D.daily.length + 3));
  ok(far && far.seed.length === 9, 'daily: wraps into a second cycle');
})();

// ---- endless ------------------------------------------------------------------------------------
(function () {
  M.DIFFS.forEach(function (d) {
    var r = M.rng(99), bad = 0, keys = {};
    for (var i = 0; i < 40; i++) {
      var w = M.randomWheel(D, d.id, r), n = M.answersFor(D, w).length;
      if (n < d.lo || n > d.hi || M.RARE_CENTER.indexOf(w.center) >= 0) bad++;
      keys[w.key] = 1;
    }
    eq(bad, 0, 'endless ' + d.id + ': answer counts in ' + d.lo + '-' + d.hi);
    ok(Object.keys(keys).length > 30, 'endless ' + d.id + ': varied wheels');
  });
  var w1 = M.randomWheel(D, 'classic', M.rng(5)), w2 = M.randomWheel(D, 'classic', M.rng(5));
  eq(w1.key + w1.outer, w2.key + w2.outer, 'endless: same rng → same wheel');
  var r = M.rng(3);
  for (var i = 0; i < 30; i++) ok(M.randomWheel(D, 'light', r, 'emigrated').seed !== 'emigrated', 'endless: avoids the given seed');
  eq(M.diffOf('nope').id, 'classic', 'diffOf: unknown → classic');
})();

// ---- bonus words ---------------------------------------------------------------------------------
(function () {
  var all = Array.from(WIDE);
  ['2026-12-08', '2026-11-20', '2027-01-15'].forEach(function (k) {
    var w = M.daily(D, k);
    var want = brute(all, w).filter(function (x) { return !D.set[x] && !M.blocked(x); });
    eq(M.bonusFor(P, w, D.set), want, 'bonusFor = brute force for ' + k);
  });
  var w = M.makeWheel('emigrated', 'g');
  var b = M.bonusFor(P, w, D.set);
  ok(b.indexOf('emigrate') < 0 && b.indexOf('triage') >= 0, 'bonus: excludes answers, includes wider words');
})();

// ---- checking guesses ---------------------------------------------------------------------------
(function () {
  var w = M.makeWheel('emigrated', 'g');
  var bonus = { triage: 1 };
  eq(M.check('rag', w, [], D.set, bonus), { ok: false, err: 'short' }, 'check: too short');
  eq(M.check('emigrated', w, [], D.set, bonus), { ok: true, kind: 'answer' }, 'check: nine-letter answer');
  eq(M.check('GRADE', w, [], D.set, bonus), { ok: true, kind: 'answer' }, 'check: case-insensitive');
  eq(M.check('grades', w, [], D.set, bonus), { ok: false, err: 'letters' }, 'check: letter not in wheel');
  eq(M.check('egged', w, [], D.set, bonus), { ok: false, err: 'letters' }, 'check: letter used too often');
  eq(M.check('emigratedx', w, [], D.set, bonus), { ok: false, err: 'letters' }, 'check: too long');
  eq(M.check('tide', w, [], D.set, bonus), { ok: false, err: 'center' }, 'check: missing center');
  eq(M.check('grade', w, ['grade'], D.set, bonus), { ok: false, err: 'found' }, 'check: already found');
  eq(M.check('triage', w, [], D.set, bonus), { ok: true, kind: 'bonus' }, 'check: bonus word');
  eq(M.check('triage', w, ['triage'], D.set, bonus), { ok: false, err: 'found' }, 'check: bonus already found');
  eq(M.check('gaemr', w, [], D.set, bonus), { ok: false, err: 'word' }, 'check: not a word');
  eq(M.check('triage', w, [], D.set, null), { ok: false, err: 'pending' }, 'check: wide list not loaded yet');
  eq(M.check('grade', w, [], D.set, null), { ok: true, kind: 'answer' }, 'check: answers work before the wide list');
})();

// ---- scoring and ranks ------------------------------------------------------------------------------
(function () {
  eq(['abcd', 'abcde', 'abcdef', 'abcdefg', 'abcdefgh', 'abcdefghi'].map(M.points), [1, 2, 3, 5, 8, 23], 'points by length (+10 for nine)');
  eq(M.points('abc'), 0, 'points: short words score nothing');
  eq(M.maxScore(['abcd', 'abcdefghi']), 24, 'maxScore');
  eq(M.hintCost({ grade: 0, emigrate: 3 }), 1 + 1 + 6, 'hintCost: 1 per word, 2 per letter');
  eq(M.score({ w: ['grade', 'emigrated'], h: { tiger: 1 } }), { pts: 25, cost: 3, score: 22 }, 'score with hints');
  eq(M.score({ w: [], h: { tiger: 2 } }).score, 0, 'score never below zero');
  var max = 100;
  eq(M.rankOf(0, max).name, 'Beginner', 'rank: zero');
  eq(M.rankOf(4, max).name, 'Beginner', 'rank: just below Speller');
  eq(M.rankOf(5, max).name, 'Speller', 'rank: exactly Speller');
  eq(M.rankOf(69, max).name, 'Virtuoso', 'rank: just below the top');
  var top = M.rankOf(70, max);
  ok(top.top && top.name === 'Wordsmith' && top.next === -1 && top.need === 0 && top.pct === 1, 'rank: 70% is Wordsmith');
  eq(M.rankOf(150, max).name, 'Wordsmith', 'rank: bonus words can push past the max');
  var r = M.rankOf(30, max);
  eq([r.name, r.nextName, r.need], ['Wordwise', 'Scholar', 12], 'rank: points to the next rank');
  eq(M.rankOf(0, 0).name, 'Beginner', 'rank: an empty wheel');
  eq(M.rankNeed(M.TOP, 57), 40, 'rank: thresholds round up');
  eq(M.RANKS.map(function (x) { return x.name; }).join(','), 'Beginner,Speller,Puzzler,Lettered,Wordwise,Scholar,Virtuoso,Wordsmith', 'rank names');
  var w = M.makeWheel('emigrated', 'g'), ans = M.answersFor(D, w), set = {};
  ans.forEach(function (x) { set[x] = 1; });
  var s = M.summary({ w: ['grade', 'triage', 'emigrated'], h: {} }, ans, set);
  eq([s.n, s.N, s.b, s.sc, s.mx], [2, ans.length, 1, 2 + 3 + 23, M.maxScore(ans)], 'summary counts answers and bonus');
  var full = M.summary({ w: ans.slice(), h: {} }, ans, set);
  ok(full.top && full.all && full.rk === M.TOP, 'summary: all words → top rank and all found');
  var z = M.summary({ w: [], h: {}, z: [10, 40, 3, 25] }, ans, set);
  eq([z.n, z.N, z.rk, z.sc, z.z], [10, 40, 3, 25, true], 'summary of a compacted day');
})();

// ---- hints ------------------------------------------------------------------------------------------
(function () {
  var ans = ['able', 'bale', 'blame', 'gable'];
  var day = { w: ['able'], h: {} };
  var r = M.rng(1), got = {};
  for (var i = 0; i < 3; i++) { var w = M.addHint(day, ans, r); got[w] = 1; }
  eq(Object.keys(got).sort(), ['bale', 'blame', 'gable'], 'addHint: each unfound word once');
  eq(M.addHint(day, ans, r), null, 'addHint: none left');
  ok(M.hintLetter(day, 'blame') && day.h.blame === 1, 'hintLetter: one more letter');
  day.h.blame = 4;
  ok(!M.hintLetter(day, 'blame'), 'hintLetter: never the whole word');
  ok(!M.hintLetter(day, 'able'), 'hintLetter: not on an unhinted word');
  day.w.push('bale');
  ok(!M.hintLetter(day, 'bale'), 'hintLetter: not on a found word');
  eq(M.hintPattern('blame', 2), 'bl···', 'hint pattern');
  eq(M.hintPattern('blame', 0), '·····', 'hint pattern: length only');
  eq(M.unfound({ w: ['able'] }, ans), ['bale', 'blame', 'gable'], 'unfound');
})();

// ---- hint grid -------------------------------------------------------------------------------------
(function () {
  var g = M.grid(['able', 'acre', 'acres', 'bale', 'blame', 'gable'], ['acre', 'blame']);
  eq(g.lens, [4, 5], 'grid: lengths');
  eq(g.letters, ['a', 'b', 'g'], 'grid: starting letters');
  eq([g.rows.a.all[4], g.rows.a.left[4], g.rows.a.all[5], g.rows.a.left[5], g.rows.a.sumLeft], [2, 1, 1, 1, 2], 'grid: row a');
  eq([g.tot[4], g.left[4], g.tot[5], g.left[5]], [3, 2, 3, 2], 'grid: column totals');
  eq(g.rows.b.left[5] || 0, 0, 'grid: found words leave the count');
})();

// ---- stored progress: normalize, serialize, merge, compact ----------------------------------------------
(function () {
  var raw = { v: 1, d: {
    '2026-12-01': { w: 'grade TIGER grade bad! xy', h: { tiger: 9, 'x y': 1 }, rv: 1, p: '2026-12-01' },
    'junk': { w: 'able' },
    '2026-12-02': { w: [], h: {} },
    '2026-12-03': { z: [3, 30, 2, 9], p: 'nope' }
  } };
  var s = M.normalize(raw);
  eq(Object.keys(s.d).sort(), ['2026-12-01', '2026-12-02', '2026-12-03'], 'normalize: keeps valid day keys');
  eq(s.d['2026-12-01'].w, ['grade', 'tiger'], 'normalize: words lowercased, deduped, sorted, junk dropped');
  eq(s.d['2026-12-01'].h, { tiger: 4 }, 'normalize: hint letters clamped to length - 1');
  eq(s.d['2026-12-03'].p, '', 'normalize: bad play date dropped');
  var ser = M.serialize(s);
  ok(!ser.d['2026-12-02'], 'serialize: empty days dropped');
  eq(ser.d['2026-12-01'].w, 'grade tiger', 'serialize: words as one string');
  ok(M.same(M.normalize(ser), s), 'serialize → normalize round trip');
  eq(M.normalize(null), M.emptyState(), 'normalize(null) → empty');
  eq(M.normalize({ d: [1, 2] }), M.emptyState(), 'normalize: array days → empty');

  var A = M.normalize({ d: { '2026-12-01': { w: 'able bale', h: { gable: 1 }, p: '2026-12-01' }, '2026-12-02': { w: 'cable' } } });
  var B = M.normalize({ d: { '2026-12-01': { w: 'bale blame', h: { gable: 2, table: 0 }, rv: 1, p: '2026-12-03' }, '2026-12-04': { w: 'ruble' } } });
  var AB = M.merge(A, B), BA = M.merge(B, A);
  eq(AB.d['2026-12-01'].w, ['able', 'bale', 'blame'], 'merge: union of found words');
  eq(AB.d['2026-12-01'].h, { gable: 2, table: 0 }, 'merge: most-revealed hint per word');
  eq([AB.d['2026-12-01'].rv, AB.d['2026-12-01'].p], [1, '2026-12-01'], 'merge: revealed if either, earliest play date');
  eq(Object.keys(AB.d).sort(), ['2026-12-01', '2026-12-02', '2026-12-04'], 'merge: days from both sides');
  ok(M.same(AB, BA), 'merge: commutative');
  ok(M.same(M.merge(AB, A), AB) && M.same(M.merge(AB, AB), AB), 'merge: idempotent');
  // Random states: associativity and "nothing is ever lost".
  var r = M.rng(42), words = ['able', 'bale', 'blame', 'gable', 'table', 'cable', 'sable', 'fable'];
  function rnd() {
    var d = {};
    for (var i = 0; i < 4; i++) {
      if (r() < 0.4) continue;
      var k = M.addDays('2026-12-01', i), o = { w: words.filter(function () { return r() < 0.3; }).join(' '), h: {} };
      if (r() < 0.5) o.h[words[Math.floor(r() * 8)]] = Math.floor(r() * 4);
      if (r() < 0.2) o.rv = 1;
      if (r() < 0.5) o.p = M.addDays(k, Math.floor(r() * 3));
      d[k] = o;
    }
    return M.normalize({ d: d });
  }
  var assoc = true, lost = 0;
  for (var t = 0; t < 200; t++) {
    var x = rnd(), y = rnd(), z = rnd();
    if (!M.same(M.merge(M.merge(x, y), z), M.merge(x, M.merge(y, z)))) assoc = false;
    var m = M.merge(x, y);
    [x, y].forEach(function (src) {
      Object.keys(src.d).forEach(function (k) {
        src.d[k].w.forEach(function (w) { if (m.d[k].w.indexOf(w) < 0) lost++; });
      });
    });
  }
  ok(assoc, 'merge: associative over random states');
  eq(lost, 0, 'merge: never loses a found word');

  // addWord
  var day = M.normDay({});
  ok(M.addWord(day, 'grade', '2026-12-08') && day.p === '2026-12-08', 'addWord: first word sets the play date');
  ok(M.addWord(day, 'aged', '2026-12-09') && day.p === '2026-12-08' && day.w.join() === 'aged,grade', 'addWord: keeps the first date, sorted');
  ok(!M.addWord(day, 'aged', '2026-12-09'), 'addWord: no duplicates');

  // compact: oldest word lists become summaries until the JSON fits
  var big = M.emptyState();
  for (var i = 0; i < 60; i++) {
    var k = M.addDays('2026-11-01', i);
    big.d[k] = M.normDay({ w: words.join(' ') + ' ' + words.map(function (w) { return w + 's'; }).join(' '), p: k, h: { able: 1 } });
  }
  var before = JSON.stringify(M.serialize(big)).length, limit = Math.floor(before * 0.6);
  var n = M.compact(big, function (key, d) { return { n: d.w.length, N: 50, rk: 3, sc: 12 }; }, limit);
  ok(n > 0 && JSON.stringify(M.serialize(big)).length <= limit, 'compact: fits under the limit (' + n + ' days)');
  ok(!big.d['2026-11-01'].w.length && big.d['2026-11-01'].z[0] === 16 && big.d['2026-11-01'].p === '2026-11-01', 'compact: the oldest day keeps a summary and its play date');
  ok(big.d[M.addDays('2026-11-01', 59)].w.length === 16, 'compact: recent days keep their words');
  eq(M.compact(big, function () { return null; }, 1e9), 0, 'compact: nothing to do under the limit');
  var mergedBack = M.mergeDay(big.d['2026-11-01'], M.normDay({ w: 'able' }));
  ok(mergedBack.w.join() === 'able' && mergedBack.z[0] === 16, 'compact: a compacted day still merges');
  ok(M.same(M.normalize(M.serialize(big)), big), 'compact: survives a round trip');
})();

// ---- stats ----------------------------------------------------------------------------------------
(function () {
  function sm(n, rk, p, extra) { var o = { n: n, N: 40, b: 0, rk: rk, top: rk === M.TOP, all: false, p: p }; for (var k in extra) o[k] = extra[k]; return o; }
  var days = {
    '2026-12-01': sm(10, 3, '2026-12-01'),
    '2026-12-02': sm(20, 7, '2026-12-02'),
    '2026-12-03': sm(5, 2, '2026-12-03'),
    '2026-12-05': sm(8, 3, '2026-12-05'),
    '2026-12-06': sm(9, 4, '2026-12-08'),   // played later from the archive: no streak
    '2026-12-07': sm(40, 7, '2026-12-07', { all: true }),
    '2026-12-08': sm(0, 0, '')
  };
  var s = M.stats(days, '2026-12-08');
  eq([s.played, s.top, s.all, s.best, s.words, s.onDay], [6, 2, 1, 7, 92, 5], 'stats: totals');
  eq([s.max, s.cur], [3, 1], 'stats: longest run 1-3, current streak alive from yesterday');
  eq(M.stats(days, '2026-12-10').cur, 0, 'stats: streak broken after a missed day');
  days['2026-12-08'] = sm(3, 1, '2026-12-08');
  eq(M.stats(days, '2026-12-08').cur, 2, 'stats: today extends the streak');
  eq(M.stats({}, '2026-12-08'), { played: 0, top: 0, all: 0, best: -1, words: 0, cur: 0, max: 0, onDay: 0 }, 'stats: nothing played');
})();

// ---- the Daily Hub log -----------------------------------------------------------------------------
(function () {
  function s(n, N, rk, extra) { var o = { n: n, N: N, b: 0, rk: rk, top: rk === M.TOP, rv: false }; for (var k in extra) o[k] = extra[k]; return o; }
  eq(M.logRecord(s(0, 40, 0), '2026-12-07', '2026-12-08'), null, 'log: nothing found → nothing logged');
  eq(M.logRecord(s(12, 40, 3), '2026-12-08', '2026-12-08'), null, 'log: today, not yet at the top');
  eq(M.logRecord(s(30, 40, 7), '2026-12-08', '2026-12-08'), { r: 'Wordsmith 30/40' }, 'log: top rank today');
  eq(M.logRecord(s(12, 40, 3), '2026-12-07', '2026-12-08'), { r: 'Lettered 12/40' }, 'log: the day ended with a rank');
  eq(M.logRecord(s(12, 40, 3, { rv: true }), '2026-12-07', '2026-12-08'), { r: 'Lettered 12/40', f: 1 }, 'log: revealed → failed');
  eq(M.logRecord(s(0, 40, 0, { b: 2 }), '2026-12-07', '2026-12-08'), { r: 'Beginner 0/40' }, 'log: bonus words alone count as played');

  var mem = { 'cade-daily-log': JSON.stringify({ wordle: { '2026-12-08': { r: '3/6' } } }) };
  var store = { get: function (k) { return mem[k] == null ? null : mem[k]; }, set: function (k, v) { mem[k] = v; } };
  ok(M.writeLog(store, 'wordwheel', '2026-12-08', { r: 'Wordsmith 42/48' }), 'writeLog: writes');
  var L = JSON.parse(mem['cade-daily-log']);
  eq(L, { wordle: { '2026-12-08': { r: '3/6' } }, wordwheel: { '2026-12-08': { r: 'Wordsmith 42/48' } } }, 'writeLog: merges with other dailies');
  ok(!M.writeLog(store, 'wordwheel', '2026-12-08', { r: 'Wordsmith 42/48' }), 'writeLog: skips an identical entry');
  ok(M.writeLog(store, 'wordwheel', '2026-12-08', { r: 'Wordsmith 44/48' }), 'writeLog: updates a better result');
  ok(M.writeLog(store, 'wordwheel', '2026-12-07', { r: 'Scholar 20/40', f: 1 }) && JSON.parse(mem['cade-daily-log']).wordwheel['2026-12-07'].f === 1, 'writeLog: failed flag');
  ok(!M.writeLog(store, 'wordwheel', '2026-12-07', null), 'writeLog: null record → no write');
  mem['cade-daily-log'] = '{broken';
  ok(!M.writeLog(store, 'wordwheel', '2026-12-08', { r: 'x' }), 'writeLog: corrupt log is left alone');
  mem['cade-daily-log'] = '[1,2]';
  ok(M.writeLog(store, 'wordwheel', '2026-12-08', { r: 'x' }) && JSON.parse(mem['cade-daily-log']).wordwheel, 'writeLog: a non-object log starts fresh');
  var throwing = { get: function () { throw new Error('no'); }, set: function () {} };
  ok(!M.writeLog(throwing, 'wordwheel', '2026-12-08', { r: 'x' }), 'writeLog: a failing store is caught');
})();

console.log('wordwheel: ' + (fails ? fails + ' FAILED of ' : 'ok — ') + checks + ' checks');
process.exit(fails ? 1 : 0);
