/* Unit tests for the Rhyme & Meter widget's pure model (phoneme coding, data parsing,
 * lookups and the letter-to-sound fallback, rhymes, rhyme schemes and meter).
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/rhyme/rhyme.test.js
 * Sample stanzas are written for these tests, or are short public-domain lines
 * (Shakespeare, Blake, Byron, Milton, Lear, Longfellow, Dickinson). */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var M = require('./rhyme.js');

var checks = 0, failed = 0;
function test(name, fn) {
  try { fn(); } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
function eq(a, b, msg) { checks++; assert.deepStrictEqual(a, b, msg); }
function ok(v, msg) { checks++; assert.ok(v, msg); }

var E = function (s) { return M.encode(s.split(' ')); };
var t0 = Date.now();
var DATA = fs.readFileSync(path.join(__dirname, 'rhyme-data.txt'), 'utf8');
var D = M.parseData(DATA);
var parseMs = Date.now() - t0;
function L(w) { return M.lookup(D, w); }
function syl(w) { var r = L(w); return r.prons.length ? M.syllables(r.prons[0]) : 0; }
function stress(w) { var r = L(w); return r.prons.length ? M.stressOf(r.prons[0]) : ''; }
function scan(text) { return M.scanLines(D, text.split('\n')); }

// ---- phoneme coding -------------------------------------------------------------------------
test('phonemes: encode / decode / ARPAbet, syllables and stress digits', function () {
  var e = E('B Y UW1 T AH0 F AH0 L');
  eq(e.length, 8, 'one char per phoneme');
  eq(M.decode(e), ['B', 'Y', 'UW1', 'T', 'AH0', 'F', 'AH0', 'L']);
  eq(M.arpa(e), 'B Y UW1 T AH0 F AH0 L');
  eq(M.syllables(e), 3);
  eq(M.stressOf(e), '100');
  eq(M.stressOf(E('AH2 N D ER0 S T AE1 N D')), '201');
  eq(M.syllables(E('S T R EH1 NG K TH S')), 1);
  var all = Object.keys(M.ENC);
  eq(all.length, 39 + 15 * 2, '24 consonants + 15 vowels × 3 stresses');
  all.forEach(function (p) { eq(M.DEC[M.ENC[p]], p, p); });
});

test('phonemes: rhyme keys from the last stressed vowel', function () {
  eq(M.rhymeKey(E('K AE1 T')), M.rhymeKey(E('HH AE1 T')));
  eq(M.rhymeKey(E('N EY1 SH AH0 N')), M.rhymeKey(E('S T EY1 SH AH0 N')));
  ok(M.rhymeKey(E('K AE1 T')) !== M.rhymeKey(E('K AA1 T')));
  // unstressed AH / IH reduce to one vowel, so "station" and "patience" share a key ending
  eq(M.keyVowels(M.rhymeKey(E('P EY1 SH AH0 N S'))), M.keyVowels(M.rhymeKey(E('S T EY1 SH IH0 N Z'))));
  eq(M.nearDist(M.rhymeKey(E('T AY1 M')), M.rhymeKey(E('T AY1 M'))), 0);
  ok(M.nearDist(M.rhymeKey(E('T AY1 M')), M.rhymeKey(E('L AY1 N'))) < 0.45, 'm/n swap is close');
  ok(M.nearDist(M.rhymeKey(E('K AE1 T')), M.rhymeKey(E('D AO1 G'))) > 0.7, 'cat / dog is far');
});

// ---- the data file ---------------------------------------------------------------------------
test('data: parse a small synthetic file (header, #P table, sections, front coding, CRLF)', function () {
  var txt = [
    '#RHYME-DATA 1',
    '# test header',
    '#P K=k AE1=A T=t HH=h AA1=Q',
    '@4',
    '0cat kAt',
    '0hat hAt\r',
    '1ats At,Qt',     // "h" + "ats" = "hats"... front-coded on the previous word "hat"
    '@19',
    '0cat kQt',       // the same word again: the pron is merged, the class kept
    '',
    '0zz',            // no space: skipped
  ].join('\n');
  var d = M.parseData(txt);
  eq(d.count, 3);
  eq(d.words, ['cat', 'hat', 'hats']);
  eq(d.header[0], '#RHYME-DATA 1');
  eq(M.arpa(d.prons[d.map.cat][0]), 'K AE1 T');
  eq(d.prons[d.map.cat].length, 2, 'merged second pron');
  eq(M.arpa(d.prons[d.map.cat][1]), 'K AA1 T');
  eq(d.cls[d.map.cat], 4);
  eq(d.prons[d.map.hats].map(M.arpa), ['AE1 T', 'AA1 T']);
  eq(M.emptyDict().count, 0);
  eq(M.lookup(M.emptyDict(), 'cat').src, 'guess', 'an empty dictionary falls back to guessing');
});

test('data: the real file loads, with attribution and frequency classes', function () {
  ok(DATA.length < 1.5 * 1024 * 1024, 'data file ≤ 1.5 MB (' + DATA.length + ')');
  ok(D.count > 100000, 'words: ' + D.count);
  ok(parseMs < 3000, 'parse time ' + parseMs + ' ms');
  var head = DATA.slice(0, 20000);
  ok(/Carnegie Mellon University/.test(head), 'CMU copyright in header');
  ok(/Redistribution and use in source and binary forms/.test(head), 'BSD license text in header');
  ok(/SCOWL/.test(head) && /Kevin Atkinson/.test(head), 'SCOWL notice');
  ok(/Google Books Ngram/.test(head) && /CC BY 3\.0/.test(head), 'Ngram attribution');
  eq(L('the').cls, 0);
  ok(L('love').cls < L('dove').cls, 'common words in lower classes');
  ok(L('dove').cls < L('sciatica').cls || L('sciatica').src !== 'dict');
  ok(L('aaberg').src !== 'dict' || L('aaberg').cls === 19, 'names are in the extras class');
  var js = fs.readFileSync(path.join(__dirname, 'rhyme.js'), 'utf8').slice(0, 6000);
  ok(/Carnegie Mellon/.test(js) && /BSD/.test(js) && /CC BY 3\.0/.test(js), 'attribution in the JS header');
});

// ---- dictionary lookups ------------------------------------------------------------------------
test('lookup: syllable counts', function () {
  var want = {
    cat: 1, the: 1, strengths: 1, fire: 2, orange: 2, poem: 2, rhythm: 2, window: 2, river: 2, banana: 3, beautiful: 3,
    poetry: 3, syllable: 3, understand: 3, yesterday: 3, family: 3, every: 3, comfortable: 4, television: 4, photography: 4,
    university: 5, unbelievable: 5, onomatopoeia: 7, hour: 2, heaven: 2, flower: 2, chocolate: 2, interesting: 3,
  };
  Object.keys(want).forEach(function (w) { eq(syl(w), want[w], w); });
  eq(L('fire').prons.length, 2, 'fire: two readings (fi-er, fire)');
  eq(M.syllables(L('fire').prons[1]), 1);
});

test('lookup: stress patterns', function () {
  var want = {
    banana: '010', beautiful: '100', photograph: '102', photography: '0100', photographic: '2010', understand: '201',
    university: '20100', window: '10', today: '01', remember: '010', hello: '01', moonlight: '12', cat: '1', together: '010',
  };
  Object.keys(want).forEach(function (w) { eq(stress(w), want[w], w); });
  // the noun and the verb
  var rec = L('record').prons.map(M.stressOf).sort();
  eq(rec, ['01', '10']);
});

test('lookup: case, curly apostrophes, accents, possessives and contractions', function () {
  eq(L('CAT').src, 'dict');
  eq(L('Don’t').prons.map(M.arpa)[0], L("don't").prons.map(M.arpa)[0]);
  eq(L('café').src, 'dict');
  eq(L('naïve').src, 'dict');
  var p = L("teacup's");
  eq(p.how, 'possessive'); eq(p.src, 'dict'); eq(M.arpa(p.prons[0]), 'T IY1 K AH2 P S');
  eq(M.arpa(L("dog's").prons[0]).slice(-1), 'Z', 'voiced plural after g');
  ok(/(IH0|AH0) Z$/.test(M.arpa(L("church's").prons[0])), 'extra syllable after a sibilant');
  eq(L("James'").how, 'possessive');
  var c = L("cat'll");
  eq(c.how, 'contraction'); eq(M.arpa(c.prons[0]), 'K AE1 T L');
  eq(M.arpa(L("dog'd").prons[0]), 'D AO1 G D');
  eq(L("'tis").src, 'dict');
});

test('lookup: poetic elisions', function () {
  [["heav'n", 'HH EH1 V N'], ["flow'rs", 'F L AW1 R Z'], ["o'er", 'AO1 R'], ["e'en", 'IY1 N'], ["'neath", 'N IY1 TH'],
    ["wand'ring", 'W AA1 N D R IH0 NG'], ["ev'ry", 'EH1 V R IY0'], ["pow'r", 'P AW1 R']].forEach(function (x) {
    var r = L(x[0]);
    eq(r.how, 'elision', x[0]); eq(M.arpa(r.prons[0]), x[1], x[0]);
  });
  eq(M.arpa(L("heav'n's").prons[0]), 'HH EH1 V N Z', 'possessive of an elision');
  eq(M.arpa(L("pow'r'll").prons[0]), 'P AW1 R L', 'contraction of an elision');
  eq(scan("We'll dance till dawn o'er heav'n's gate").rows[0].syllables, 8);
  var toks = M.tokenize("'Neath the 'old' tree, o'er heav'n's gate", D).filter(function (t) { return !t.gap; }).map(function (t) { return t.text; });
  eq(toks, ["'Neath", 'the', 'old', 'tree', "o'er", "heav'n's", 'gate'], 'quote marks are not part of words');
});

test('lookup: words built from known parts', function () {
  var r = L('sunbright');
  eq(r.src, 'derived'); eq(r.how, 'compound'); eq(r.parts, ['sun', 'bright']); eq(M.stressOf(r.prons[0]), '12');
  r = L('dreamcatchers');
  eq(r.src, 'derived'); eq(M.syllables(r.prons[0]), 3); eq(M.stressOf(r.prons[0])[0], '1');
  r = L('unglimmering');
  eq(r.src, 'derived'); eq(M.syllables(r.prons[0]), 4); eq(M.stressOf(r.prons[0]), '0100');
  r = L('toves');
  eq(r.src, 'derived'); eq(M.arpa(r.prons[0]), 'T OW1 V Z');
});

// ---- letter-to-sound fallback --------------------------------------------------------------------
test('fallback: nonsense words are guessed and marked', function () {
  ['brillig', 'zorbly', 'flarnish', 'frabjous', 'borogoves'].forEach(function (w) { eq(L(w).src, 'guess', w); });
  var g = function (w) { return M.encode(M.g2p(w)); };
  var want = {
    brillig: 2, slithy: 2, wabe: 1, mome: 1, raths: 1, borogoves: 3, frumious: 3, vorpal: 2, bandersnatch: 3, galumphing: 3,
    jabberwock: 3, tulgey: 2, uffish: 2, zorbly: 2, flarnish: 2, glime: 1, strake: 1, trinkle: 2,
    // inflections: -ed adds a syllable after t / d only, -es after a sibilant, -ing always
    flarted: 2, blorted: 2, skrimped: 1, zorbled: 2, blatches: 2, gloshes: 2, flarning: 2, flarnation: 3,
  };
  Object.keys(want).forEach(function (w) { eq(M.syllables(g(w)), want[w], w + ' → ' + M.arpa(g(w))); });
  eq(M.stressOf(g('flarnish')), '10', 'two-syllable words: stress the first');
  eq(M.stressOf(g('flarnation')), '010', '-ation takes the stress');
  ok(/SH AH0 N$/.test(M.arpa(g('flarnation'))), '-tion → shun');
  ok(/EY1 B$/.test(M.arpa(g('wabe'))), 'magic e makes a long vowel');
  ok(/IH0 D$/.test(M.arpa(g('flarted'))) && /P T$/.test(M.arpa(g('skrimped'))), '-ed endings');
  eq(M.g2p(''), []);
});

test('fallback: accuracy against the dictionary on common words', function () {
  var hit = 0, n = 0;
  for (var i = 0; i < D.count && n < 3000; i++) {
    if (D.cls[i] > 6 || !/^[a-z]+$/.test(D.keys[i]) || D.keys[i].length < 4) continue;
    n++;
    var want = D.prons[i].map(M.syllables), got = M.syllables(M.encode(M.g2p(D.keys[i])));
    if (want.indexOf(got) >= 0) hit++;
  }
  ok(n > 1000, 'sample size ' + n);
  ok(hit / n > 0.85, 'syllable count right for ' + Math.round(hit / n * 100) + '% of common words');
});

// ---- text helpers ------------------------------------------------------------------------------
test('helpers: normWord, numberWords, syllabify, tokenize, stanzaRange', function () {
  eq(M.normWord('Don’t!'), "don't");
  eq(M.normWord('Café'), 'cafe');
  eq(M.normWord("'Tis"), "'tis");
  eq(M.numberWords('1999'), ['nineteen', 'ninety', 'nine']);
  eq(M.numberWords('20'), ['twenty']);
  eq(M.numberWords('105'), ['one', 'hundred', 'five']);
  eq(M.numberWords('2000'), ['two', 'thousand']);
  eq(M.numberWords('1905'), ['nineteen', 'oh', 'five']);
  eq(M.syllabify('beautiful', 3), ['beau', 'ti', 'ful']);
  eq(M.syllabify('window', 2), ['win', 'dow']);
  eq(M.syllabify('remember', 3), ['re', 'mem', 'ber']);
  eq(M.syllabify('cat', 1), ['cat']);
  ['butterfly', 'Wandering', 'rhythm', 'strengths', 'idea', 'queue'].forEach(function (w) {
    [1, 2, 3, 4].forEach(function (n) { eq(M.syllabify(w, n).join(''), w, 'syllabify keeps the letters: ' + w + '/' + n); });
  });
  var t = M.tokenize("Don't stop—it's 4 o'clock!", D);
  eq(t.filter(function (x) { return !x.gap; }).map(function (x) { return x.text; }), ["Don't", 'stop', "it's", '4', "o'clock"]);
  eq(t.map(function (x) { return x.text; }).join(''), "Don't stop—it's 4 o'clock!", 'tokens cover the line');
  t.forEach(function (x) { eq("Don't stop—it's 4 o'clock!".substr(x.start, x.text.length), x.text); });
  eq(M.tokenize('- a list item', D)[0].gap, true, 'list markers are skipped');
  eq(M.stanzaRange(['a', 'b', '', 'c', 'd', 'e', '', 'f'], 4), { start: 3, end: 5 });
  eq(M.stanzaRange(['a', 'b', '', 'c'], 2), { start: 0, end: 1 }, 'on a blank line: the stanza above');
  eq(M.stanzaRange(['a', '', '', 'b'], 1), { start: 0, end: 0 });
  eq(M.stanzaRange(['', '', ''], 1), null);
  eq(M.stanzaRange(['a', 'b'], 5), null);
  eq(M.stanzaRange(['a', 'b', 'c', 'd', 'e', 'f'], 3, 3), { start: 1, end: 3 }, 'capped at max lines');
  eq(M.stanzaRange(['a', '```', 'b'], 0), { start: 0, end: 0 }, 'code fences end a stanza');
});

// ---- rhymes between words ------------------------------------------------------------------------
test('rhymes: perfect vs near vs none', function () {
  function rb(a, b) { return M.rhymeBetween(L(a), L(b)); }
  [['cat', 'hat'], ['love', 'dove'], ['night', 'light'], ['fire', 'higher'], ['station', 'nation'], ['moon', 'spoon'],
    ['heart', 'part'], ['sea', 'me'], ['together', 'weather'], ['remember', 'December']].forEach(function (p) { eq(rb(p[0], p[1]), 'perfect', p.join('/')); });
  [['time', 'mine'], ['moon', 'room'], ['heart', 'hard'], ['time', 'line']].forEach(function (p) { eq(rb(p[0], p[1]), 'slant', p.join('/')); });
  [['cat', 'dog'], ['hand', 'hang'], ['day', 'date'], ['orange', 'door'], ['love', 'move']].forEach(function (p) { eq(rb(p[0], p[1]), '', p.join('/')); });
  eq(rb('rose', 'Rose'), 'identical');
  eq(rb('cat', 'zat'), 'perfect', 'a guessed word can rhyme');
});

test('rhymes: the finder', function () {
  var r = M.findRhymes(D, 'cat');
  var perfect = r.perfect.map(function (x) { return x.w; });
  ['hat', 'sat', 'flat', 'that', 'combat', 'acrobat', 'habitat'].forEach(function (w) { ok(perfect.indexOf(w) >= 0, 'cat → ' + w); });
  ok(perfect.indexOf('cat') < 0, 'not the word itself');
  ok(perfect.indexOf('that') < perfect.indexOf('acrobat'), 'common words first');
  r.perfect.forEach(function (x) { ok(x.cls <= 18, 'rare words hidden by default: ' + x.w); });
  var near = r.near.map(function (x) { return x.w; });
  ['bad', 'cap', 'back'].forEach(function (w) { ok(near.indexOf(w) >= 0, 'cat ~ ' + w); });
  near.forEach(function (w) { ok(perfect.indexOf(w) < 0, 'near rhymes exclude perfect ones: ' + w); });
  eq(r.multi.length, 0, 'no multi-syllable rhymes for a one-syllable word');
  var a = r.assonance.map(function (x) { return x.w; });
  ok(a.indexOf('man') >= 0 && a.indexOf('hat') < 0, 'assonance: same vowel, other consonants');
  var c = r.consonance.map(function (x) { return x.w; });
  ok(c.indexOf('cut') >= 0 || c.indexOf('kit') >= 0, 'consonance: same consonants, other vowel');
  var rare = M.findRhymes(D, 'cat', { rare: true });
  ok(rare.perfect.total > r.perfect.total, 'rare words can be included');
  var t = M.findRhymes(D, 'together');
  ok(t.perfect.some(function (x) { return x.w === 'weather'; }), 'together → weather');
  ok(t.multi.some(function (x) { return x.w === 'whenever'; }), 'together ≈ whenever (multi)');
  t.multi.forEach(function (x) { ok(x.syl >= 2, 'multi rhymes have 2+ syllables: ' + x.w); });
  var o = M.findRhymes(D, 'orange');
  eq(o.perfect.length, 0, 'orange: no perfect rhyme in the common list');
  ok(o.near.some(function (x) { return x.w === 'porridge'; }), 'orange ~ porridge');
  var g = M.findRhymes(D, 'flarnish');
  eq(g.info.src, 'guess');
  ok(g.perfect.some(function (x) { return x.w === 'varnish'; }), 'guessed words get rhymes too');
  eq(M.findRhymes(D, '').perfect.length, 0);
  eq(M.findRhymes(M.emptyDict(), 'cat').perfect.length, 0, 'no data: no rhymes, no crash');
});

test('rhymes: grouping by syllables', function () {
  var g = M.groupBySyllables([{ w: 'a', syl: 1 }, { w: 'b', syl: 3 }, { w: 'c', syl: 1 }, { w: 'd', syl: 6 }, { w: 'e', syl: 4 }]);
  eq(g.map(function (x) { return x.syl; }), [1, 3, 4]);
  eq(g[0].items.map(function (x) { return x.w; }), ['a', 'c']);
  eq(g[2].plus, true);
  eq(g[2].items.length, 2);
});

// ---- rhyme schemes --------------------------------------------------------------------------------
test('scheme: letters and named forms', function () {
  function sch(text) { var r = scan(text); return [r.scheme, r.form]; }
  eq(sch('The candle on the table burns\nAnd morning sun is at the door,\nThe weather of the evening turns,\nWe will not see the night before.'), ['ABAB', 'Alternate rhyme']);
  eq(sch('The morning light is soft and gray,\nThe birds are singing far away;\nI hear the river at my door,\nAnd wonder what the day is for.'), ['AABB', 'Couplets']);
  eq(sch('I walked along the river road\nBeneath a sky of blue,\nThe willows bending in the wind\nWere calling after you.'), ['ABCB', 'Ballad stanza']);
  eq(sch('There was an Old Man with a beard,\nWho said, "It is just as I feared!—\nTwo Owls and a Hen,\nFour Larks and a Wren,\nHave all built their nests in my beard!"'), ['AABBA', 'Limerick']);
  eq(sch('Under the bridge a bottle\nfloats past the garden wall\nand nobody is watching\nthe evening streetlights blink'), ['ABCD', 'Unrhymed']);
  eq(sch('I keep a secret in my hand,\nA little light I cannot hold,\nIt slips away when I am old,\nAnd leaves me nothing but the sand.'), ['ABBA', 'Enclosed rhyme']);
  var r = scan('A cat\nA hat\n\nA dog\nA log');
  eq(r.scheme, 'AA BB', 'a blank line splits the letters');
  eq(r.rows[2].rhyme, null);
  var s = scan('The night is long and full of time\nI wait for you and call you mine');
  eq(s.scheme, 'AA'); eq(s.rows[1].rhyme.kind, 'slant'); eq(s.rows[1].rhyme.with, 0);
  var lone = scan('A cat\nA dog\nA hat');
  eq(lone.rows[1].rhyme.alone, true); eq(lone.rows[0].rhyme.alone, false);
  eq(M.schemeForm('ABABCDCDEFEFGG', ''), 'Shakespearean sonnet');
  eq(M.schemeForm('ABBAABBACDECDE', ''), 'Petrarchan sonnet');
  eq(M.schemeForm('ABABCBCDCD', ''), 'Terza rima');
  eq(M.schemeForm('ABABCBCDCDED', ''), 'Terza rima');
  eq(M.schemeForm('ABABBCC', ''), 'Rhyme royal');
  eq(M.schemeForm('AAAA', ''), 'Monorhyme');
  eq(M.schemeForm('ABCDE', 'Iambic pentameter'), 'Blank verse');
  eq(M.schemeForm('AABB', 'Iambic pentameter'), 'Heroic couplets');
});

// ---- meter -------------------------------------------------------------------------------------------
function meterOf(text) { var r = scan(text); return r.meter; }
test('meter: iambic pentameter (own lines and Shakespeare)', function () {
  var m = meterOf('I walk the quiet harbor after rain,\nThe lantern burns beside the open door;\nThe gulls are calling softly down the lane,\nAnd waves are folding gently on the shore.');
  eq(m.name, 'Iambic pentameter'); ok(m.fit > 0.9, 'fit ' + m.fit);
  eq(meterOf("Shall I compare thee to a summer's day?\nThou art more lovely and more temperate:\nRough winds do shake the darling buds of May,\nAnd summer's lease hath all too short a date:").name, 'Iambic pentameter');
  var r = scan('I walk the quiet harbor after rain,');
  eq(r.rows[0].syllables, 10); eq(r.rows[0].feet, 5);
  var beats = r.rows[0].words.map(function (w) { return w.syl.map(function (s) { return s.beat ? '/' : 'x'; }).join(''); }).join(' ');
  eq(beats, 'x / x /x /x /x /');
});

test('meter: blank verse (Milton)', function () {
  var r = scan("Of Man's first disobedience, and the fruit\nOf that forbidden tree whose mortal taste\nBrought death into the world, and all our woe,");
  eq(r.meter.name, 'Blank verse'); eq(r.form, 'Unrhymed');
});

test('meter: trochaic tetrameter, catalectic (Blake and own lines)', function () {
  var m = meterOf('Tyger Tyger, burning bright,\nIn the forests of the night;\nWhat immortal hand or eye,\nCould frame thy fearful symmetry?');
  eq(m.name, 'Trochaic tetrameter'); ok(/catalectic/.test(m.note), m.note);
  var m2 = meterOf('Silver rivers, running slowly,\nCarry leaves across the stone,\nSinging softly, singing lowly,\nWandering the hills alone.');
  eq(m2.name, 'Trochaic tetrameter');
});

test('meter: anapestic tetrameter (own lines and Byron)', function () {
  eq(meterOf('In the light of the moon on the edge of the sea,\nWe were dancing alone in the dark of the town,\nAnd the wind in the willows was calling to me,\nAs the lanterns were slowly beginning to drown.').name, 'Anapestic tetrameter');
  var r = scan('The Assyrian came down like the wolf on the fold,\nAnd his cohorts were gleaming in purple and gold;');
  eq(r.meter.name, 'Anapestic tetrameter'); eq(r.form, 'Couplet');
  eq(r.rows[0].syllables, 12, '"Assyrian" contracts to keep the meter');
});

test('meter: dactylic (own lines and Longfellow)', function () {
  eq(meterOf('Over the meadow and under the hill,\nMerrily wandering, never still,').name, 'Dactylic tetrameter');
  eq(meterOf('This is the forest primeval. The murmuring pines and the hemlocks,\nBearded with moss, and in garments green, indistinct in the twilight,').name, 'Dactylic hexameter');
});

test('meter: common meter and ballad meter (own lines and Dickinson)', function () {
  var m = meterOf('I found a letter in the snow\nBeneath the garden wall;\nThe ink had faded long ago,\nIt had no name at all.');
  eq(m.name, 'Common meter'); ok(/8\.6\.8\.6/.test(m.note));
  eq(meterOf('Because I could not stop for Death –\nHe kindly stopped for me –\nThe Carriage held but just Ourselves –\nAnd Immortality.').name, 'Common meter');
});

test('meter: limerick, tetrameter couplets, mixed lengths', function () {
  var r = scan('There was an Old Man with a beard,\nWho said, "It is just as I feared!—\nTwo Owls and a Hen,\nFour Larks and a Wren,\nHave all built their nests in my beard!"');
  ok(/^Anapestic/.test(r.meter.name), r.meter.name);
  eq(r.rows.map(function (x) { return x.feet; }), [3, 3, 2, 2, 3]);
  eq(meterOf('The morning light is soft and gray,\nThe birds are singing far away;\nI hear the river at my door,\nAnd wonder what the day is for.').name, 'Iambic tetrameter');
});

test('meter: haiku and free verse', function () {
  var h = scan('Morning on the lake\na heron folds its gray wings\nand the water stills');
  eq(h.meter.name, 'Haiku'); eq(h.meter.syllabic, true);
  eq(h.rows.map(function (x) { return x.syllables; }), [5, 7, 5]);
  var f = scan("The parking lot is empty\nexcept for a shopping cart and somebody's umbrella, inside out,\nrefusing to leave.\nI think about calling you but my phone is at four percent\nand the moon is doing that thing again.");
  eq(f.meter.name, 'Free verse'); eq(f.meter.loose, true);
  ok(f.meter.fit < 0.5);
  f.rows.forEach(function (row) { eq(row.feet, 0, 'free verse: no feet'); });
});

test('meter: scanning details', function () {
  var r = scan('');
  eq(r.lines, 0); eq(r.meter.name, '');
  r = scan('Remember 1999');
  eq(r.rows[0].syllables, 8, 'numbers count as spoken: re-mem-ber nine-teen nine-ty nine');
  r = scan("Don't you know it's 4 o'clock?");
  ok(r.rows[0].syllables === 7, 'contractions and numbers: ' + r.rows[0].syllables);
  r = scan('Zorbly flarnish brillig toves');
  r.rows[0].words.forEach(function (w) { ok(w.src === 'guess' || w.src === 'derived', 'unknown words marked: ' + w.word + ' ' + w.src); });
  var f = M.scanLines(M.emptyDict(), ['The cat sat on the mat', 'And saw a rat']);
  eq(f.rows[0].syllables, 6, 'spelling rules alone still count');
  eq(f.scheme, 'AA', 'and still find rhymes');
  var w = M.weightsOf(L('symmetry').prons[0], 'symmetry');
  eq(w, ['S', 'W', 'P'], 'a far unstressed syllable can take a beat');
  eq(M.weightsOf(L('the').prons[0], 'the'), ['w']);
  eq(M.weightsOf(L('cat').prons[0], 'cat'), ['s']);
  eq(M.meterName('iambic', 5), 'Iambic pentameter');
  eq(M.meterName('dactylic', 6), 'Dactylic hexameter');
  var long = [];
  for (var i = 0; i < 40; i++) long.push('The quiet river carries every leaf along');
  var t1 = Date.now(), big = M.scanLines(D, long);
  ok(Date.now() - t1 < 1500, '40 lines scan quickly (' + (Date.now() - t1) + ' ms)');
  eq(big.lines, 40);
});

console.log((process.exitCode ? 'rhyme: FAILED (' + failed + ' tests) — ' : 'rhyme: ok — ') + checks + ' checks');
