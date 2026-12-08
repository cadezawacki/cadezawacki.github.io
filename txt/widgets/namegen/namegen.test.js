/* Node tests for the Name Generator engine and favorites model (not loaded by the app).
 * Run: node txt/widgets/namegen/namegen.test.js   (about 20 s: it draws 100,000 names) */
'use strict';
var fs = require('fs');
var path = require('path');
var M = require('./namegen.js'), E = M.Engine, Favs = M.Favs, History = M.History;

var checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function section(name) { if (process.env.VERBOSE) console.log('· ' + name); }
function rot13(s) { return s.replace(/[a-z]/g, function (c) { return String.fromCharCode((c.charCodeAt(0) - 97 + 13) % 26 + 97); }); }
var DATA_FILE = path.join(__dirname, 'namegen-data.txt');
var D = E.decodeData(fs.readFileSync(DATA_FILE, 'utf8'));
var ALL = [];
E.GENS.forEach(function (g) { g.styles.forEach(function (s) { ALL.push([g.id, s.id]); }); });

// ---------------------------------------------------------------- RNG + seeds
section('rng');
(function () {
  var a = E.Rng('dragon'), b = E.Rng('dragon'), c = E.Rng('dragon2'), same = true, diff = false;
  for (var i = 0; i < 200; i++) { var x = a.next(), y = b.next(), z = c.next(); if (x !== y) same = false; if (x !== z) diff = true; ok(x >= 0 && x < 1, 'rng in [0,1)'); }
  ok(same, 'same seed → same stream');
  ok(diff, 'different seed → different stream');
  var r = E.Rng(42), buckets = new Array(10).fill(0), N = 100000;
  for (var j = 0; j < N; j++) buckets[Math.floor(r.next() * 10)]++;
  ok(buckets.every(function (n) { return Math.abs(n - N / 10) < N / 10 * 0.05; }), 'rng roughly uniform: ' + buckets.join(','));
  var r2 = E.Rng('i'), okInt = true;
  for (var k = 0; k < 1000; k++) { var v = r2.int(7); if (v < 0 || v > 6 || v !== Math.floor(v)) okInt = false; }
  ok(okInt, 'int(n) in 0..n-1');
  eq(E.hash36('abc'), E.hash36('abc'), 'hash36 deterministic');
  ok(E.hash36('abc') !== E.hash36('abd'), 'hash36 differs');
  ok(/^[a-hj-km-np-z2-9]{6}$/.test(E.randomSeed()), 'randomSeed: 6 unambiguous characters');
  var ps = E.parseSeed('dragon/3'); eq(ps.base, 'dragon', 'parseSeed base'); eq(ps.page, 3, 'parseSeed page');
  ps = E.parseSeed('  red fox  '); eq(ps.base, 'red fox', 'parseSeed trims'); eq(ps.page, 1, 'parseSeed default page');
  ps = E.parseSeed('a / 12'); eq(ps.base + '|' + ps.page, 'a|12', 'parseSeed spaced slash');
  ps = E.parseSeed('/5'); eq(ps.base, '/5', 'a bare page is a seed of its own');
  ps = E.parseSeed(null); eq(ps.base, '', 'parseSeed null');
  eq(E.seedStr('x', 1), 'x', 'seedStr page 1'); eq(E.seedStr('x', 4), 'x/4', 'seedStr page n');
  var rt = E.parseSeed(E.seedStr('moon', 7)); eq(rt.base + '/' + rt.page, 'moon/7', 'seedStr ↔ parseSeed');
})();

// ---------------------------------------------------------------- weighted tables
section('tables');
(function () {
  var tb = E.T('a:3 b:1 _:1'), r = E.Rng('t'), n = { a: 0, b: 0, '': 0 };
  eq(tb.v.join(','), 'a,b,', 'T parses values; _ is empty');
  eq(tb.t, 5, 'T total weight');
  for (var i = 0; i < 50000; i++) n[E.pickT(r, tb)]++;
  ok(Math.abs(n.a / 50000 - 0.6) < 0.02 && Math.abs(n.b / 50000 - 0.2) < 0.02 && Math.abs(n[''] / 50000 - 0.2) < 0.02, 'pickT follows weights ' + JSON.stringify(n));
  var one = E.T('only'); eq(E.pickT(r, one), 'only', 'single entry, default weight');
})();

// ---------------------------------------------------------------- Markov
section('markov');
(function () {
  var words = ['lirael', 'lirien', 'thalion', 'elanor', 'saelis', 'meriel', 'aerin', 'faelan', 'nimriel', 'calathel'];
  var mk = new E.Markov(words, 3), pad = '^^^', grams = {};
  words.forEach(function (w) { var s = pad + w + '$'; for (var i = 0; i + 4 <= s.length; i++) grams[s.slice(i, i + 4)] = 1; });
  var r = E.Rng('mk'), outs = 0, allSeen = true, letters = true;
  for (var i = 0; i < 500; i++) {
    var w = mk.gen(r, '', 14, 0);
    if (!w) continue;
    outs++;
    var s = pad + w + '$';
    for (var j = 0; j + 4 <= s.length; j++) if (!grams[s.slice(j, j + 4)]) allSeen = false;
    if (!/^[a-z]+$/.test(w)) letters = false;
  }
  ok(outs > 400, 'markov produces words');
  ok(allSeen, 'order-3 markov without jumps only uses 4-grams from its training words');
  ok(letters, 'markov output uses training letters');
  var pre = mk.gen(E.Rng('p'), 'fa', 14, 0);
  ok(pre && pre.indexOf('fa') === 0, 'markov honors a prefix: ' + pre);
  var a1 = mk.gen(E.Rng('same'), '', 14, 0.2), a2 = mk.gen(E.Rng('same'), '', 14, 0.2);
  eq(a1, a2, 'markov seeded determinism');
  ok(mk.seeds.lirael === 1, 'markov remembers its seed words');
})();

// ---------------------------------------------------------------- grammar, syllables, respelling, phonotactics
section('grammar');
(function () {
  var r = E.Rng('g');
  E.STYLE_IDS.forEach(function (sid) {
    var st = E.ST[sid], good = 0;
    for (var i = 0; i < 300; i++) {
      var w = E.grammarWord(r, st, 2 + (i % 3), ['f', 'm', 'n'][i % 3]);
      if (w && /^[a-z']+$/.test(w)) good++;
    }
    ok(good === 300, sid + ': grammar words are lowercase letters (' + good + ')');
    var inv = 0, sylOk = true;
    for (var k = 0; k < 200; k++) {
      var v = E.invent(r, st, { sylMin: 2, sylMax: 3, engine: 'grammar' });
      if (!v) continue;
      inv++;
      var ns = E.countSyl(v, st);
      if (ns < 2 || ns > 3) sylOk = false;
      ok(E.pronounceable(v.toLowerCase(), st), sid + ': invented word is pronounceable: ' + v);
    }
    ok(inv > 150, sid + ': invent succeeds');
    ok(sylOk, sid + ': invent honors syllable bounds');
  });
  eq(E.countSyl('saelis', E.ST.elvish), 2, 'countSyl saelis');
  eq(E.countSyl('thalandor', E.ST.elvish), 3, 'countSyl thalandor');
  eq(E.syllabify('thalandor', E.ST.elvish).length, 3, 'syllabify thalandor');
  eq(E.respell('Thishael', E.ST.elvish), 'THEE-shayl', 'respell Thishael');
  eq(E.respell('Kaith', E.ST.elvish), 'KYTHE', 'respell closed eye-sound');
  eq(E.respell('Taimar', E.ST.elvish), 'TY-mar', 'respell open eye-sound');
  eq(E.respell('Saelis', E.ST.elvish), 'SAY-lis', 'respell ae');
  ok(/’/.test(E.respell("Qa'ix", E.ST.alien)), 'respell keeps apostrophes (curly)');
  ok(E.pronounceable('lira', E.ST.elvish), 'lira pronounceable');
  ok(!E.pronounceable('xkqzt', E.ST.elvish), 'xkqzt not pronounceable');
  ok(!E.pronounceable('aaaa', E.ST.elvish), 'aaaa not pronounceable');
  ok(!E.pronounceable('thrndil', E.ST.elvish), 'thrndil not pronounceable');
  ok(!E.pronounceable('llira', E.ST.elvish), 'initial double letter not pronounceable');
  var g = E.graft('Ka', 'lirien', E.ST.elvish, E.Rng('gr'));
  ok(!g || g.indexOf('ka') === 0, 'graft forces the prefix: ' + g);
  var sp = E.splice('lirien', 'th', E.ST.elvish, E.Rng('sp'));
  ok(!sp || sp.indexOf('th') >= 0, 'splice forces the letters: ' + sp);
  var mut = 0, rr = E.Rng('mw');
  for (var m = 0; m < 50; m++) { var mw = E.mutateWord(rr, E.ST.elvish, 'thalion'); if (mw && mw !== 'thalion') mut++; }
  ok(mut > 30, 'mutateWord makes changed variants (' + mut + ')');
  eq(E.feelOf('Lira', E.ST.imperial), 'f', 'feelOf -a reads feminine');
  eq(E.feelOf('Crassus', E.ST.imperial), 'm', 'feelOf -us reads masculine');
  eq(E.feelOf('Qa', E.ST.alien), '', 'feelOf: alien has no feel');
})();

// ---------------------------------------------------------------- blocklist + avoid-list
section('blocklist');
(function () {
  var A = E.BLOCK.A, B = E.BLOCK.B, C = E.BLOCK.C;
  ok(A.length > 20 && B.length > 10 && C.length > 5, 'blocklist tiers loaded');
  A.forEach(function (w) {
    ok(E.isBlocked(w, false), 'A blocks ' + rot13(w) + ' (rot13)');
    ok(E.isBlocked('Big ' + w.charAt(0).toUpperCase() + w.slice(1) + 'fox', false), 'A blocks inside a word (' + rot13(w) + ')');
  });
  B.forEach(function (w) {
    ok(E.isBlocked('The ' + w, false), 'B blocks the whole word (' + rot13(w) + ')');
    ok(E.isBlocked(w + 's', false), 'B blocks the plural (' + rot13(w) + ')');
    ok(E.isBlocked(w + 'ar', true), 'B blocks an invented word starting with it (' + rot13(w) + ')');
  });
  C.forEach(function (w) {
    ok(E.isBlocked(w + 'ington', false), 'C blocks a word starting with it (' + rot13(w) + ')');
    ok(E.isBlocked('al' + w + 'en', true), 'C blocks it anywhere in an invented word (' + rot13(w) + ')');
  });
  var leet = rot13('fuvg').replace('i', '1');
  ok(E.isBlocked(leet, false), 'leet folding (1 → i)');
  ok(E.isBlocked('xX' + rot13('fyhg').replace('s', '$') + 'Xx', false), 'leet folding ($ → s)');
  var fw = rot13('snt');
  ok(E.isBlocked('Big' + fw.charAt(0).toUpperCase() + fw.slice(1) + 'Fox', false), 'camelCase tokens are words');
  ok(!E.isBlocked('Big' + fw + 'fox', false), 'without humps it is one harmless word (B is whole-word)');
  ok(!E.isBlocked('Atwater', false), 'SAFE: a real surname that only looks rude passes');
  ok(E.isBlocked('atwater', true), 'SAFE never applies to invented words');
  ok(!E.isBlocked('Charles ' + rot13('Qvpxraf'), false), 'B is whole-word only for real names');
  ok(!E.isBlocked('Glass Cassidy', false), 'ordinary names pass (B tier needs a whole word)');
  ok(E.avoidHit('Legolas', 'fantasy'), 'avoid-list: famous fictional name');
  ok(E.avoidHit('The Prancing Pony', 'tavern'), 'avoid-list: famous inn');
  ok(E.avoidHit('Prancing Pony', 'tavern'), 'avoid-list: phrase without "the"');
  ok(E.avoidHit('Queen', 'band'), 'avoid-list: band name alone');
  ok(!E.avoidHit('Queen of Moths', 'band'), 'one-word bands only match the whole name');
  ok(E.avoidHit('Google Labs', 'company'), 'trademark blocklist (company)');
  ok(E.avoidHit('Spotify', 'company'), 'trademark blocklist (coined)');
  ok(!E.avoidHit('Apple Orchard Inn', 'tavern'), 'trademarks only matter for companies and bands');
  ok(E.avoidHit('Jammy Jellyfish', 'project'), 'avoid-list: real release code names');
})();

// ---------------------------------------------------------------- data decoding
section('data');
(function () {
  ok(D.ok, 'data file decodes');
  eq(D.decades[0], 1880, 'first decade'); eq(D.decades[D.decades.length - 1], 2010, 'last decade');
  ok(D.F.names.length > 4000 && D.M.names.length > 3000, 'given-name counts ' + D.F.names.length + '/' + D.M.names.length);
  ok(D.S.names.length === 9000, 'surname count ' + D.S.names.length);
  eq(D.F.names[0], 'Mary', 'most common female name overall');
  ok(D.M.index.James != null && D.M.index.James < 5, 'James is a top male name');
  eq(D.S.names[0], 'Smith', 'most common surname');
  ok(D.S.names.indexOf('Garcia') >= 0 && D.S.names.indexOf('Garcia') < 12, 'Garcia near the top');
  ok(D.S.names.indexOf('O’Brien') >= 0, 'O’ surnames keep the curly apostrophe');
  ok(D.S.names.indexOf('McDonald') >= 0, 'Mc surnames are title-cased');
  var nd = D.decades.length, mk = D.F.index.Mary;
  ok(D.F.lv[mk * nd] > D.F.lv[mk * nd + nd - 1], 'Mary was bigger in the 1880s than the 2010s');
  var em = D.F.index.Emma, e80 = D.decades.indexOf(1980), e10 = D.decades.indexOf(2010);
  ok(D.F.lv[em * nd + e10] > D.F.lv[em * nd + e80], 'Emma came back in the 2010s');
  ok(E.ppm(2) === 1 && E.ppm(4) === 2 && E.ppm(0) === 0, 'level → per million');
  ok(E.isUnisex(D, 'Jordan', D.decades.indexOf(1990)), 'Jordan is unisex in the 1990s');
  ok(!E.isUnisex(D, 'Mary', -1), 'Mary is not unisex');
  ok(!E.isUnisex(D, 'Zzzz', -1), 'unknown names are not unisex');
  eq(D.decades[E.peakDecade(D, 'F', D.F.index.Jennifer)], 1970, 'Jennifer peaked in the 1970s');
  ['Placeholder', 'Unknown', 'Baby', 'Infant'].forEach(function (n) { ok(D.F.index[n] == null && D.M.index[n] == null, 'no placeholder name ' + n); });
  D.S.names.slice(0, 200).forEach(function (n) { ok(!E.isBlocked(n, false), 'surname passes the blocklist: ' + n); });
  var u = E.givenTable(D, 'U', -1, 15, '');
  ok(u.v.indexOf('Jordan') >= 0 && u.v.indexOf('Taylor') >= 0 && u.v.indexOf('Mary') < 0, 'unisex table');
  var t1880 = E.givenTable(D, 'M', D.decades.indexOf(1880), 15, '');
  ok(t1880.v.indexOf('Jayden') < 0 && t1880.v.indexOf('John') >= 0, '1880s table has John, not Jayden');
  var tF = E.givenTable(D, 'F', -1, 15, '');
  ok(tF.v.indexOf('James') < 0, 'a mostly-male name is not in the female table');
  var tKa = E.givenTable(D, 'F', -1, 15, 'Ka');
  ok(tKa.v.length > 20 && tKa.v.every(function (n) { return n.indexOf('Ka') === 0; }), 'starts-with table');
  // rarity: share of the 50 most common picks falls as rarity rises
  function topShare(rare) {
    var tb = E.givenTable(D, 'F', D.decades.indexOf(1950), rare, ''), r = E.Rng('rare' + rare), top = {}, hit = 0;
    D.F.names.map(function (n, k) { return [n, E.share(D, 'F', k, D.decades.indexOf(1950))]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 50).forEach(function (x) { top[x[0]] = 1; });
    for (var i = 0; i < 5000; i++) if (top[E.pickT(r, tb)]) hit++;
    return hit / 5000;
  }
  var s0 = topShare(0), s50 = topShare(50), s100 = topShare(100);
  ok(s0 > 0.4 && s0 > s50 && s50 > s100 && s100 < 0.03, 'rarity spreads picks: ' + [s0, s50, s100].map(function (x) { return x.toFixed(3); }).join(' > '));
  var st0 = E.surnameTable(D, 0, ''), st100 = E.surnameTable(D, 100, ''), r2 = E.Rng('sur'), c0 = 0, c100 = 0;
  for (var i = 0; i < 4000; i++) { if (D.S.names.indexOf(E.pickT(r2, st0)) < 100) c0++; if (D.S.names.indexOf(E.pickT(r2, st100)) < 100) c100++; }
  ok(c0 > c100 * 5, 'surname rarity: ' + c0 + ' vs ' + c100);
  var bad = E.decodeData('# nothing here\n@D 1880\n');
  ok(!bad.ok, 'empty data is not ok');
  ok(!E.decodeData('').ok, 'blank text is not ok');
  var fb = E.fallbackData(), rf = E.generate({ gen: 'people', style: 'real', seed: 'fb', count: 10 }, fb);
  eq(rf.items.length, 10, 'people works from the built-in fallback list');
  var header = fs.readFileSync(DATA_FILE, 'utf8').split('\n').slice(0, 8).join('\n');
  ok(/Social Security/.test(header) && /Census/.test(header) && /public domain/.test(header), 'data file states its sources and license');
})();

// ---------------------------------------------------------------- generators: every style, defaults
section('generators');
(function () {
  ALL.forEach(function (c) {
    var r = E.generate({ gen: c[0], style: c[1], seed: 'def-' + c.join('-'), count: 20 }, D);
    eq(r.items.length, 20, c.join('/') + ' fills a batch of 20');
    var seen = {}, dup = false;
    r.items.forEach(function (it) {
      var k = E.fold(it.t);
      if (seen[k]) dup = true;
      seen[k] = 1;
      ok(typeof it.t === 'string' && it.t.length > 1 && it.t === it.t.trim() && !/\s{2}/.test(it.t), c.join('/') + ': clean text "' + it.t + '"');
      ok(!/[\u0000-\u001f<>]/.test(it.t), c.join('/') + ': no control characters or markup');
      ok(it.type && it.seq.length >= 1 && E.partsOf(it).length >= 1, c.join('/') + ': type and parts');
      ok(!/'/.test(it.t), c.join('/') + ': curly apostrophes only: ' + it.t);
      ok(!E.isBlocked(it.t, false), c.join('/') + ': passes the blocklist');
      if (it.hint) ok(it.hint !== it.t, c.join('/') + ': hint differs from the name');
    });
    ok(!dup, c.join('/') + ': no repeats in a batch');
    eq(E.typeOf(E.GEN[c[0]], c[1]).indexOf('Companie'), -1, 'type label is singular');
  });
})();

// ---------------------------------------------------------------- style constraints
section('styles');
(function () {
  var NEVER = { elvish: /[bjkpqwxz]/, dwarvish: /[cfjpqwx]/, nordic: /[cpqwxz]/, desert: /[cgwx]/, imperial: /[hjkwyz]/, alien: /[bdfgjpwy]/ };
  Object.keys(NEVER).forEach(function (s) {
    var bad = [], n = 0;
    for (var i = 0; i < 60; i++) {
      E.generate({ gen: 'fantasy', style: s, seed: 'sty' + i, count: 20 }, D).items.forEach(function (it) {
        n++;
        var g = it.leadV.toLowerCase();
        if (NEVER[s].test(g)) bad.push(g);
        if (s === 'alien' && (g.match(/'/g) || []).length > 2) bad.push(g);
      });
    }
    ok(n === 1200 && !bad.length, s + ': letters stay in the style’s inventory (' + bad.slice(0, 5).join(', ') + ')');
  });
  ['f', 'm'].forEach(function (gd) {
    ['elvish', 'dwarvish', 'nordic', 'desert', 'imperial'].forEach(function (s) {
      var r = E.generate({ gen: 'fantasy', style: s, opts: { gender: gd }, seed: 'feel' + s + gd, count: 20 }, D), wrong = r.items.filter(function (it) { return E.feelOf(it.leadV, E.ST[s]) !== gd; });
      ok(r.items.length === 20 && !wrong.length, s + ' ' + gd + ': every name reads ' + gd + ' (' + wrong.map(function (x) { return x.t; }).join(', ') + ')');
    });
  });
  var cy = E.generate({ gen: 'fantasy', style: 'cyber', seed: 'cy', count: 30 }, D).items;
  ok(cy.every(function (it) { return /^[A-Za-z0-9._“” -]+$/.test(it.t); }), 'cyber handles use handle characters');
  var pl = E.generate({ gen: 'place', style: 'planet', opts: { code: true }, seed: 'pl', count: 30 }, D).items;
  ok(pl.every(function (it) { return / · [A-Z]{2,4}-\d{1,4} [b-h]$/.test(it.t); }), 'planets carry a catalog code: ' + pl[0].t);
  var pl2 = E.generate({ gen: 'place', style: 'planet', opts: { code: false }, seed: 'pl', count: 30 }, D).items;
  ok(pl2.every(function (it) { return it.t.indexOf(' · ') < 0; }), 'catalog code can be turned off');
  var ss = E.generate({ gen: 'ship', style: 'starship', opts: { prefix: true }, seed: 'ss', count: 30 }, D).items;
  ok(ss.every(function (it) { return /^[A-Z]{3} /.test(it.t); }), 'starships take a hull prefix');
  var tw = E.generate({ gen: 'place', style: 'town', opts: { flavor: 'english' }, seed: 'tw', count: 40 }, D).items;
  ok(tw.every(function (it) { return /^[A-Z]/.test(it.t) && !/(\w{3,})\1/i.test(it.t.replace(/[^A-Za-z]/g, '')); }), 'towns: capitalized, no doubled root');
  ['kebab', 'snake', 'camel', 'upper'].forEach(function (cs) {
    var re = { kebab: /^[a-z0-9]+(-[a-z0-9]+)+$/, snake: /^[a-z0-9]+(_[a-z0-9]+)+$/, camel: /^[a-z][a-z0-9]*([A-Z0-9][a-z0-9]*)+$/, upper: /^[A-Z0-9 ]+$/ }[cs];
    var it = E.generate({ gen: 'project', style: 'adjanimal', opts: { case: cs }, seed: 'cs' + cs, count: 20 }, D).items;
    ok(it.length === 20 && it.every(function (x) { return re.test(x.t); }), 'code names in ' + cs + ' case: ' + it[0].t);
  });
  var al = E.generate({ gen: 'project', style: 'adjanimal', opts: { allit: true }, seed: 'al', count: 20 }, D).items;
  ok(al.every(function (x) { var w = x.t.split(' '); return w[0].charAt(0) === w[1].charAt(0); }), 'alliteration');
  var hd = E.generate({ gen: 'handle', style: 'gamer', opts: { digits: 'none' }, seed: 'hd', count: 20 }, D).items;
  ok(hd.every(function (x) { return !/\s/.test(x.t) && !/\d/.test(x.t.replace(/xX|Xx/g, '')); }), 'handles: no spaces; no digits when “never”');
  var hs = E.generate({ gen: 'handle', style: 'pro', opts: { sep: '.' }, seed: 'hs', count: 20 }, D).items;
  ok(hs.every(function (x) { return !/[_-]/.test(x.t); }), 'handle separator honored');
  var co = E.generate({ gen: 'company', style: 'startup', opts: { tld: true }, seed: 'co', count: 20 }, D).items;
  ok(co.every(function (x) { return /\.[a-z]{2,4}$/.test(x.t); }), 'startups can carry a domain: ' + co[0].t);
  var pf = E.generate({ gen: 'people', style: 'real', opts: { fmt: 'fil', sex: 'F', era: '1950' }, seed: 'pf', count: 20 }, D).items;
  ok(pf.every(function (x) { return /^\S+ [A-Z]\. \S+$/.test(x.t); }), 'people: First M. Last');
  ok(pf.every(function (x) { return /^Female/.test(x.meta); }), 'people: sex in the meta line');
  var pn = E.generate({ gen: 'people', style: 'real', opts: { fmt: 'f', nick: true, sex: 'M' }, seed: 'pn', count: 30 }, D).items;
  ok(pn.some(function (x) { return /“/.test(x.t); }), 'people: nicknames in curly quotes');
  var pu = E.generate({ gen: 'people', style: 'real', opts: { fmt: 'f', sex: 'U', era: '1990' }, seed: 'pu', count: 20 }, D).items;
  ok(pu.every(function (x) { return E.isUnisex(D, x.t, D.decades.indexOf(1990)); }), 'people: unisex names are unisex in that era');
  var pl0 = E.generate({ gen: 'people', style: 'real', opts: { fmt: 'l' }, seed: 'pl0', count: 20 }, D).items;
  ok(pl0.every(function (x) { return D.S.names.indexOf(x.t) >= 0; }), 'people: last name only');
})();

// ---------------------------------------------------------------- filters on every generator
section('filters');
(function () {
  ALL.forEach(function (c) {
    var g = E.GEN[c[0]];
    var r = E.generate({ gen: c[0], style: c[1], filters: { min: 6, max: 18 }, seed: 'len', count: 10 }, D);
    ok(r.items.every(function (it) { var n = E.letters(it.t).length; return n >= 6 && n <= 18; }), c.join('/') + ': length filter');
    var st = E.generate({ gen: c[0], style: c[1], filters: { starts: 'S' }, seed: 'st', count: 8 }, D);
    ok(st.items.length > 0, c.join('/') + ': starts-with finds names');
    ok(st.items.every(function (it) { return E.fold(it.key).indexOf('s') === 0; }), c.join('/') + ': starts-with applies to the main word: ' + st.items.map(function (x) { return x.key; }).slice(0, 3).join(', '));
    var ct = E.generate({ gen: c[0], style: c[1], filters: { contains: 'r' }, seed: 'ct', count: 8 }, D);
    ok(ct.items.every(function (it) { return E.letters(it.t).indexOf('r') >= 0; }), c.join('/') + ': contains');
    if (g.syl) {
      var sy = E.generate({ gen: c[0], style: c[1], filters: { sylMin: 2, sylMax: 2 }, seed: 'sy', count: 8 }, D), stv = E.ST[c[0] === 'fantasy' ? c[1] : ''] || { silentE: c[0] !== 'fantasy' };
      ok(sy.items.every(function (it) { return E.countSyl(it.leadV, stv) === 2; }), c.join('/') + ': syllable filter');
    }
  });
  var none = E.generate({ gen: 'fantasy', style: 'elvish', filters: { min: 40 }, seed: 'x', count: 10 }, D);
  ok(none.items.length === 0 && none.exhausted, 'impossible filters give an empty, exhausted batch');
  var f = E.cleanFilters({ min: '9', max: '3', starts: 'K<a>1', contains: 'th!!', sylMin: 5, sylMax: 2 });
  eq(f.min + '-' + f.max, '3-9', 'cleanFilters swaps min/max'); eq(f.starts, 'Ka', 'cleanFilters strips starts'); eq(f.contains, 'th', 'cleanFilters strips contains');
  eq(f.sylMin + '-' + f.sylMax, '2-5', 'cleanFilters swaps syllables');
  var o = E.optsFor(E.GEN.people, { rare: 500, sex: 'X', nick: 'true', era: '1950' });
  eq(o.rare, 100, 'optsFor clamps ranges'); eq(o.sex, 'any', 'optsFor rejects unknown choices'); eq(o.nick, true, 'optsFor reads toggles'); eq(o.era, '1950', 'optsFor keeps valid choices');
})();

// ---------------------------------------------------------------- seeds, locks, mutate
section('seeds');
(function () {
  ALL.forEach(function (c) {
    var a = E.generate({ gen: c[0], style: c[1], seed: 'repeat', count: 12 }, D), b = E.generate({ gen: c[0], style: c[1], seed: 'repeat', count: 12 }, D);
    eq(a.items.map(function (x) { return x.t; }).join('|'), b.items.map(function (x) { return x.t; }).join('|'), c.join('/') + ': same seed, same batch');
  });
  var p5 = E.generate({ gen: 'fantasy', style: 'nordic', seed: 'pre', count: 5 }, D).items.map(function (x) { return x.t; });
  var p10 = E.generate({ gen: 'fantasy', style: 'nordic', seed: 'pre', count: 10 }, D).items.map(function (x) { return x.t; });
  eq(p10.slice(0, 5).join('|'), p5.join('|'), 'a bigger batch starts with the smaller one');
  var o1 = E.generate({ gen: 'tavern', style: 'classic', seed: 'one', count: 10 }, D).items.map(function (x) { return x.t; }).join('|');
  var o2 = E.generate({ gen: 'tavern', style: 'classic', seed: 'one/2', count: 10 }, D).items.map(function (x) { return x.t; }).join('|');
  ok(o1 !== o2, 'next page of a seed differs');
  var av = E.generate({ gen: 'tavern', style: 'classic', seed: 'one', count: 10, avoid: o1.split('|').slice(0, 3) }, D).items.map(function (x) { return x.t; });
  ok(o1.split('|').slice(0, 3).every(function (t) { return av.indexOf(t) < 0; }), 'avoid list skips names');
  // locks
  var base = E.generate({ gen: 'people', style: 'real', seed: 'lk', count: 1 }, D).items[0];
  var last = E.partsOf(base).filter(function (p) { return p.k === 'last'; })[0];
  var lk = E.generate({ gen: 'people', style: 'real', locks: { last: last.v }, seed: 'lk2', count: 10 }, D).items;
  ok(lk.length === 10 && lk.every(function (it) { return it.t.slice(-last.v.length) === last.v; }), 'lock keeps the surname: ' + last.v);
  var tv = E.generate({ gen: 'tavern', style: 'classic', seed: 'tl', count: 30 }, D).items.filter(function (x) { return E.partsOf(x).length > 1; })[0];
  var tp = E.partsOf(tv)[0], locks = {}; locks[tp.k] = tp.v;
  var tl = E.generate({ gen: 'tavern', style: 'classic', locks: locks, seed: 'tl2', count: 8 }, D).items;
  ok(tl.length > 0 && tl.every(function (it) { return E.partsOf(it).some(function (p) { return p.k === tp.k && p.v === tp.v; }); }), 'tavern lock keeps a part: ' + tp.k + '=' + tp.v);
  // mutate
  ALL.forEach(function (c) {
    var it = E.generate({ gen: c[0], style: c[1], seed: 'mu', count: 1 }, D).items[0];
    var vs = E.mutate(it, { gen: c[0], style: c[1], seed: 'mu2' }, D, 8);
    ok(vs.length >= 3, c.join('/') + ': more like “' + it.t + '” gives variants (' + vs.length + ')');
    ok(vs.every(function (v) { return v.t !== it.t && v.gen === c[0]; }), c.join('/') + ': variants differ from the original');
    var parts = E.partsOf(it);
    if (parts.length > 1) {
      var share = vs.filter(function (v) { return E.partsOf(v).some(function (p) { return parts.some(function (q) { return q.k === p.k && q.v === p.v; }); }); }).length;
      ok(share >= vs.length / 2, c.join('/') + ': most variants keep a part (' + share + '/' + vs.length + ')');
    }
  });
})();

// ---------------------------------------------------------------- 100,000 names: blocklist + quality
section('100k');
(function () {
  var n = 0, i = 0, badBlock = [], badPron = [], badSpace = [];
  var t0 = Date.now();
  while (n < 100000) {
    var c = ALL[i % ALL.length];
    var r = E.generate({ gen: c[0], style: c[1], seed: 'bulk' + i, count: 40 }, D);
    r.items.forEach(function (it) {
      n++;
      if (E.isBlocked(it.t, false)) badBlock.push(it.t);
      E.partsOf(it).forEach(function (p) {
        if (!p.inv) return;
        if (E.isBlocked(p.v, true)) badBlock.push(p.v);
        if (!E.pronounceable(p.v.toLowerCase(), E.ST[p.src] || E.ST[c[1]] || {})) badPron.push(p.v);
      });
      if (/\s{2}|^\s|\s$/.test(it.t)) badSpace.push(it.t);
    });
    i++;
  }
  ok(n >= 100000, 'drew ' + n + ' names');
  ok(!badBlock.length, 'no blocklisted words in ' + n + ' names: ' + badBlock.slice(0, 5).map(rot13).join(', ') + ' (rot13)');
  ok(!badPron.length, 'every invented part is pronounceable: ' + badPron.slice(0, 5).join(', '));
  ok(!badSpace.length, 'no stray spaces: ' + badSpace.slice(0, 3).join(' | '));
  if (process.env.VERBOSE) console.log('  100k in ' + (Date.now() - t0) + ' ms');
})();

// ---------------------------------------------------------------- favorites model
section('favorites');
(function () {
  var T0 = 1700000000;
  function item(t, g) { return { t: t, type: g || 'Fantasy · Elvish', hint: '' }; }
  var a = Favs.empty();
  eq(a.cols.length, 1, 'empty: one default collection'); eq(a.cols[0].id, 'fav', 'default collection id');
  ok(Favs.toggle(a, item('Lirael'), 'fav', T0), 'toggle on');
  ok(Favs.has(a, 'fav', 'Lirael'), 'has after toggle');
  ok(Favs.has(a, 'fav', 'lirael '), 'ids ignore case and edge spaces');
  ok(!Favs.toggle(a, item('Lirael'), 'fav', T0 + 1), 'toggle off');
  ok(!Favs.has(a, 'fav', 'Lirael'), 'gone after toggle off');
  ok(Object.keys(a.gone).length === 1, 'removal leaves a tombstone');
  ok(Favs.toggle(a, item('Lirael'), 'fav', T0 + 1), 're-star in the same second');
  var back = Favs.normalize(Favs.serialize(a), T0 + 2);
  ok(Favs.has(back, 'fav', 'Lirael'), 'a re-star in the same second survives its own tombstone');
  // collections
  var c = Favs.addCol(a, 'Villains', T0 + 5, 'cvil');
  eq(c.id, 'cvil', 'addCol id'); eq(Favs.addCol(a, 'villains', T0 + 6), c, 'addCol dedupes by name');
  Favs.add(a, item('Morthul', 'Fantasy · Dwarvish'), 'cvil', T0 + 7);
  Favs.add(a, item('Ghost'), 'nope', T0 + 8);
  ok(Favs.has(a, 'fav', 'Ghost'), 'unknown collection falls back to the default');
  var cnt = Favs.counts(a);
  eq(cnt.all + '/' + cnt.fav + '/' + cnt.cvil, '3/2/1', 'counts');
  ok(Favs.setNote(a, Favs.favId('cvil', 'Morthul'), 'The smith’s rival', T0 + 9), 'setNote');
  ok(!Favs.setNote(a, Favs.favId('cvil', 'Morthul'), 'The smith’s rival', T0 + 9), 'setNote no-op when unchanged');
  var mv = Favs.move(a, Favs.favId('cvil', 'Morthul'), 'fav', T0 + 10);
  eq(mv.c, 'fav', 'move to another collection'); eq(mv.n, 'The smith’s rival', 'move keeps the note');
  ok(!Favs.find(a, Favs.favId('cvil', 'Morthul')), 'move removes the old record');
  ok(Favs.renameCol(a, 'cvil', 'Rogues', T0 + 11), 'renameCol');
  eq(Favs.col(a, 'cvil').n, 'Rogues', 'renamed');
  Favs.add(a, item('Vex'), 'cvil', T0 + 12);
  ok(Favs.removeCol(a, 'cvil', T0 + 13), 'removeCol');
  ok(!Favs.removeCol(a, 'fav', T0 + 13), 'the default collection stays');
  ok(!Favs.has(a, 'cvil', 'Vex') && a.gone.cvil === T0 + 13, 'removeCol removes its names and leaves a tombstone');
  // list / table
  var list = [{ t: 'Ashford', g: 'Town', n: 'river crossing' }, { t: 'The | Bar', g: 'Tavern · Seedy', n: 'two\nlines' }, { t: 'Nell', g: '', n: '' }];
  eq(Favs.asList(list), '- Ashford — Town — river crossing\n- The | Bar — Tavern · Seedy — two lines\n- Nell', 'asList');
  eq(Favs.asTable(list), '| Name | Type | Notes |\n| --- | --- | --- |\n| Ashford | Town | river crossing |\n| The \\| Bar | Tavern · Seedy | two lines |\n| Nell |  |  |', 'asTable escapes pipes and newlines');
  var p = Favs.insertPlan('', 10, 10, 'text', 'more', 'BLOCK');
  eq(JSON.stringify(p), JSON.stringify({ from: 10, to: 10, insert: '\nBLOCK\n', cursor: 6 }), 'insertPlan on a blank line between text');
  p = Favs.insertPlan('hello', 0, 5, null, null, 'BLOCK');
  eq(JSON.stringify(p), JSON.stringify({ from: 5, to: 5, insert: '\n\nBLOCK', cursor: 7 }), 'insertPlan after a line of text');
  p = Favs.insertPlan('', 0, 0, null, '', 'B');
  eq(p.insert, 'B', 'insertPlan on a blank line among blanks');
  // normalize hardening
  var junk = Favs.normalize({
    cols: [{ id: 'BAD ID', n: 'x' }, { id: 'ok1', n: '  Ships\u0000  ', o: 2, u: 5 }, { id: 'ok1', n: 'dupe' }, { id: 'ok2', n: '' }, 7, null],
    favs: [{ t: 'A'.repeat(500), c: 'ok1', a: 3, u: 3 }, { t: '' }, { t: 'Lone', c: 'missing', a: 1, u: 1 }, { t: { x: 1 } }, { t: 'Lone', c: 'fav', a: 2, u: 9, n: 'newer' }],
    gone: { 'BAD!': 1, fx: -4, okgone: 10 },
  }, 100);
  eq(junk.cols.map(function (x) { return x.id + ':' + x.n; }).join(','), 'fav:Favorites,ok1:Ships', 'normalize drops bad collections and cleans names');
  eq(junk.favs.length, 2, 'normalize drops empty and non-string favorites; dedupes');
  ok(junk.favs.every(function (f) { return f.t.length <= 120; }), 'normalize caps text');
  eq(Favs.find(junk, Favs.favId('fav', 'Lone')).n, 'newer', 'normalize keeps the newer duplicate');
  eq(JSON.stringify(Object.keys(junk.gone)), JSON.stringify(['okgone']), 'normalize drops bad tombstones');
  eq(Favs.normalize(null).favs.length, 0, 'normalize(null)');
  eq(Favs.normalize('nope').cols.length, 1, 'normalize(string)');
  var big = Favs.empty();
  for (var i = 0; i < Favs.MAX_FAVS + 20; i++) Favs.add(big, item('Name' + i), 'fav', T0 + i);
  eq(big.favs.length, Favs.MAX_FAVS, 'favorites are capped');
  ok(Favs.has(big, 'fav', 'Name' + (Favs.MAX_FAVS + 19)) && !Favs.has(big, 'fav', 'Name0'), 'the cap drops the oldest');
  var longNote = Favs.empty(); Favs.add(longNote, item('X'), 'fav', T0);
  Favs.setNote(longNote, Favs.favId('fav', 'X'), 'n'.repeat(1000), T0 + 1);
  eq(Favs.find(longNote, Favs.favId('fav', 'X')).n.length, Favs.NOTE_MAX, 'notes are capped');
})();

// ---------------------------------------------------------------- merge
section('merge');
(function () {
  var T0 = 1700000000;
  function item(t) { return { t: t, type: 'Town' }; }
  function texts(st) { return st.favs.map(function (f) { return f.c + ':' + f.t; }).sort().join(','); }
  var base = Favs.empty();
  Favs.add(base, item('Ashford'), 'fav', T0);
  Favs.add(base, item('Bramble'), 'fav', T0 + 1);
  var A = Favs.normalize(Favs.serialize(base), T0 + 10), B = Favs.normalize(Favs.serialize(base), T0 + 10);
  // device A: adds Coldwater, removes Ashford; device B: adds Dunmere, notes Bramble
  Favs.add(A, item('Coldwater'), 'fav', T0 + 20);
  Favs.remove(A, Favs.favId('fav', 'Ashford'), T0 + 21);
  Favs.add(B, item('Dunmere'), 'fav', T0 + 22);
  Favs.setNote(B, Favs.favId('fav', 'Bramble'), 'north road', T0 + 23);
  var m1 = Favs.merge(A, B), m2 = Favs.merge(B, A);
  eq(texts(m1), 'fav:Bramble,fav:Coldwater,fav:Dunmere', 'union with a tombstone');
  eq(Favs.find(m1, Favs.favId('fav', 'Bramble')).n, 'north road', 'newest edit wins');
  ok(Favs.same(m1, m2), 'merge is commutative');
  ok(Favs.same(Favs.merge(m1, m1), m1), 'merge is idempotent');
  ok(Favs.same(Favs.merge(m1, A), Favs.merge(A, m1)), 'commutative again after a merge');
  ok(Favs.same(Favs.merge(Favs.merge(A, B), B), m1), 'merging the same copy twice changes nothing');
  // resurrect: B re-adds Ashford after A's tombstone
  var B2 = Favs.normalize(Favs.serialize(B), T0 + 30);
  Favs.setNote(B2, Favs.favId('fav', 'Ashford'), 'by the ford', T0 + 40);
  ok(Favs.has(Favs.merge(A, B2), 'fav', 'Ashford'), 'an edit after a tombstone resurrects');
  var B3 = Favs.normalize(Favs.serialize(A), T0 + 30);
  Favs.add(B3, item('Ashford'), 'fav', T0 + 41);
  ok(Favs.has(Favs.merge(A, B3), 'fav', 'Ashford') && !Favs.merge(A, B3).gone[Favs.favId('fav', 'Ashford')], 'starring again after a removal wins over the tombstone');
  // stale copy: an old copy without the deletion can't bring it back
  var stale = Favs.normalize(Favs.serialize(base), T0 + 10);
  ok(!Favs.has(Favs.merge(A, stale), 'fav', 'Ashford'), 'a stale copy does not resurrect');
  // orphan: A deletes a collection while B adds into it
  var X = Favs.empty(); Favs.addCol(X, 'Ships', T0, 'cship'); Favs.add(X, item('Sea Grace'), 'cship', T0 + 1);
  var XA = Favs.normalize(Favs.serialize(X), T0 + 2), XB = Favs.normalize(Favs.serialize(X), T0 + 2);
  Favs.removeCol(XA, 'cship', T0 + 5);
  Favs.add(XB, item('Bold Venture'), 'cship', T0 + 6);
  var mo = Favs.merge(XA, XB);
  ok(!Favs.col(mo, 'cship'), 'deleted collection stays deleted');
  ok(Favs.has(mo, 'fav', 'Bold Venture'), 'an orphaned favorite moves to the default collection');
  ok(!Favs.has(mo, 'fav', 'Sea Grace'), 'favorites deleted with their collection stay gone');
  ok(Favs.same(mo, Favs.merge(XB, XA)), 'orphan merge is commutative');
  // renamed collection: newer name wins
  var R1 = Favs.normalize(Favs.serialize(X), T0 + 2), R2 = Favs.normalize(Favs.serialize(X), T0 + 2);
  Favs.renameCol(R1, 'cship', 'Fleet', T0 + 8); Favs.renameCol(R2, 'cship', 'Navy', T0 + 9);
  eq(Favs.col(Favs.merge(R1, R2), 'cship').n, 'Navy', 'newest collection name wins');
  // round trip
  var rt = Favs.normalize(JSON.parse(JSON.stringify(Favs.serialize(m1))), T0 + 50);
  ok(Favs.same(rt, m1), 'serialize → JSON → normalize round trip');
  eq(Favs.serialize(m1).v, 1, 'blob version');
  // old tombstones expire, live records stay
  var old = Favs.normalize(Favs.serialize(m1), T0 + 400 * 86400);
  eq(Object.keys(old.gone).length, 0, 'tombstones expire after 180 days');
  eq(old.favs.length, 3, 'expiry keeps live favorites');
})();

// ---------------------------------------------------------------- history
section('history');
(function () {
  var r = E.generate({ gen: 'place', style: 'town', seed: 'hist', count: 6 }, D);
  var batch = { at: 1234, gen: 'place', style: 'town', seed: 'hist', label: '', items: r.items };
  var p = History.pack(batch), u = History.unpack(JSON.parse(JSON.stringify(p)));
  eq(u.items.length, 6, 'history round trip: count');
  eq(u.items.map(function (x) { return x.t; }).join('|'), r.items.map(function (x) { return x.t; }).join('|'), 'history round trip: names');
  eq(JSON.stringify(u.items[0].seq), JSON.stringify(r.items[0].seq.map(function (x) { return typeof x === 'string' ? x : { k: x.k, l: x.l, v: x.v, inv: !!x.inv, src: x.src || '' }; })), 'history round trip: parts');
  eq(u.seed + u.gen + u.style + u.at, 'histplacetown1234', 'history round trip: header');
  var vs = E.mutate(u.items[0], { gen: 'place', style: 'town', seed: 'm' }, D, 5);
  ok(vs.length > 0, 'a restored name still works with “more like this”');
  ok(History.unpack({ g: 'nope', it: [] }) === null, 'unknown generator → null');
  ok(History.unpack(null) === null, 'null → null');
  var list = [];
  for (var i = 0; i < 30; i++) list = History.push(list, batch);
  eq(list.length, History.MAX, 'history is capped');
  eq(History.push(list, { at: 1, gen: 'place', style: 'town', seed: 'x', items: [] }).length, History.MAX, 'empty batches are not kept');
})();

console.log(fails ? 'namegen: FAILED — ' + fails + ' of ' + checks + ' checks' : 'namegen: ok — ' + checks + ' checks');
process.exit(fails ? 1 : 0);
