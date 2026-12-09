/* Cipher Lab — known-answer vectors for the wordplay / look-alike script family
 * (cl-words.js). Not loaded by the app.
 * Run: node txt/widgets/cipherlab/cl-words.test.js */
'use strict';
var path = require('path');
var assert = require('assert');
require(path.join(__dirname, 'cl-core.js'));
require(path.join(__dirname, 'cl-words.js'));
var CL = globalThis.CipherLab;

var passed = 0, failed = 0;
function check(name, fn) {
  try { fn(); passed++; } catch (e) { failed++; console.error('FAIL ' + name + '\n  ' + (e && e.message || e)); }
}
function enc(id, input, want) {
  check(id + ' encode ' + JSON.stringify(input), function () { assert.strictEqual(CL.get(id).encode(input), want); });
}
function dec(id, input, want) {
  check(id + ' decode ' + JSON.stringify(input), function () { assert.strictEqual(CL.get(id).decode(input), want); });
}
function both(id, plain, coded, back) {
  enc(id, plain, coded);
  dec(id, coded, back == null ? plain : back);
}
function cp() { return String.fromCodePoint.apply(String, arguments); }

// ---- Pig Latin
both('pig-latin', 'Hello, World!', 'Ellohay, Orldway!');
both('pig-latin', 'string', 'ingstray');
both('pig-latin', 'apple', 'appleway');
both('pig-latin', 'quick', 'ickquay');
both('pig-latin', 'rhythm', 'ythmrhay');
both('pig-latin', 'HELLO there', 'ELLOHAY erethay');
both('pig-latin', 'yellow', 'ellowyay');
both('pig-latin', 'my', 'ymay');
enc('pig-latin', "don't", "on'tday");
dec('pig-latin', 'eatway allway Ethay', 'eat all The');

// ---- Leetspeak
enc('leetspeak', 'leet speak', 'l337 5p34k');
enc('leetspeak', 'Hello, World!', 'H3ll0, W0rld!');
enc('leetspeak', 'The Big Zoo', '7h3 816 200');
dec('leetspeak', 'H3ll0, W0rld!', 'Hello, World!');
dec('leetspeak', '7H3 H4CK3R5 0wn3d 1337 50% $0 c00l!', 'THE HACKERS owned 1337 50% so cool!');

// ---- Reverse text / each word
both('reverse', 'Hello World', 'dlroW olleH');
both('reverse', 'ab👍🏽c', 'c👍🏽ba');
both('reverse', '🇺🇸🇫🇷', '🇫🇷🇺🇸');
both('reverse', 'éx', 'xé');
both('reverse', '👨‍👩‍👧!', '!👨‍👩‍👧');
both('reverse-words', 'Hello, World!', 'olleH, dlroW!');
both('reverse-words', "don't stop", "t'nod pots");
both('reverse-words', 'café au lait 42', 'éfac ua tial 24');

// ---- Dvorak ⇄ QWERTY (typing by QWERTY labels on a Dvorak layout)
both('dvorak', 'hello', 'd.nnr');
both('dvorak', 'Hello, World!', 'D.nnrw <rpne!');
both('dvorak', 'qwerty asdf zxcv', "',.pyf aoeu ;qjk");
both('dvorak', '[]-=', '/=[]');
both('dvorak', 'Ünï 日本', 'Übï 日本');

// ---- Keyboard shift (one key right, wrapping within the row)
both('keyboard-shift', 'Hello', 'Jr;;p');
both('keyboard-shift', 'p]\\', '[\\q');
both('keyboard-shift', "=;'/", "`'az");
both('keyboard-shift', 'P{|', '{}Q');
both('keyboard-shift', '1 2 0', '2 3 -');

// ---- Zalgo
var Z = CL.get('zalgo');
enc('zalgo', 'Hi!', 'H̴̫̐͛ȉ̹!͔̙͙̿ͪ̾');
dec('zalgo', 'Z̤̈a̍l͗g̈o҉', 'Zalgo');
check('zalgo is repeatable and keeps its start as text grows', function () {
  assert.strictEqual(Z.encode('Hello world'), Z.encode('Hello world'));
  assert.strictEqual(Z.encode('Hello world').indexOf(Z.encode('Hello')), 0);
});
check('zalgo marks every letter with 2–7 marks and leaves spaces bare', function () {
  var out = Z.encode('abc def');
  var parts = out.match(/[^̀-ͯ][̀-ͯ]*/g);
  assert.strictEqual(parts.length, 7);
  parts.forEach(function (p) {
    if (p[0] === ' ') assert.strictEqual(p.length, 1);
    else assert.ok(p.length >= 3 && p.length <= 8, JSON.stringify(p));
  });
});
check('zalgo norm strips combining marks already in the text', function () {
  assert.strictEqual(Z.norm('café café'), 'cafe café');
  assert.strictEqual(Z.decode(Z.encode('café')), 'cafe');
});

// ---- Emoji letters
both('emoji', 'Hi 2', '🏠🍦 🕑', 'hi 2');
both('emoji', 'abc xyz 0', '🍎🍌🐱 ❌🧶🦓 🕛');
enc('emoji', 'Café!', '🐱🍎🐸🥚!');
dec('emoji', '🍎️🍌 🐱!', 'ab c!');
check('emoji letters are 36 distinct single code points without selectors', function () {
  var seen = {};
  'abcdefghijklmnopqrstuvwxyz0123456789'.split('').forEach(function (c) {
    var e = CL.get('emoji').encode(c);
    assert.strictEqual(Array.from(e).length, 1, c + ' → ' + e);
    assert.ok(!seen[e], 'duplicate ' + e);
    seen[e] = 1;
  });
});

// ---- Kenny code
both('kenny', 'abc', 'mmmmmpmmf');
both('kenny', 'z', 'ffp');
both('kenny', 'Hi', 'Mfpmff');
both('kenny', 'Kenny!', 'Pmpmppppppppffm!');
dec('kenny', 'MFP MFF, mmm', 'H I, a');

// ---- Al Bhed
both('al-bhed', 'Hello, World!', 'Rammu, Funmt!');
both('al-bhed', 'Thank you', 'Dryhg oui');
enc('al-bhed', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'YPLTAVKREZGMSHUBXNCDIJFQOW');

// ---- Alienese AL2
both('alienese-al2', 'HELLO', 'HLWHV');
both('alienese-al2', 'Hello, World!', 'Hlwhv, Rfwhk!');
both('alienese-al2', 'AAAA', 'AAAA');
both('alienese-al2', 'BBBB', 'BCDE');
both('alienese-al2', 'HI YOU', 'HP NBV');

// ---- Parseltongue hiss
both('parseltongue', 'abc', 'shsh~sa');
both('parseltongue', 'Hello', 'Sha~shhsaa~saa~ssa');
both('parseltongue', 'xyz', 'ssaa~ssshsssh~');
both('parseltongue', 'a~b', 'shsh~', 'ab');
dec('parseltongue', 'SHA~ SHH ~ hiss', 'H E  hiss');

// ---- Banner letters
both('banner', 'HI', '█   █ ███\n█   █  █\n█████  █\n█   █  █\n█   █ ███');
both('banner', 'a b', ' ███      ████\n█   █     █   █\n█████     ████\n█   █     █   █\n█   █     ████', 'A B');
check('banner decodes a messy paste (indent, # ink, CRLF, blank lines)', function () {
  var b = CL.get('banner'), e = b.encode('Hi there\nok?');
  var messy = '\n' + e.split('\n').map(function (l) { return '  ' + l.replace(/█/g, '#') + '   '; }).join('\r\n') + '\n\n';
  assert.strictEqual(b.decode(messy), 'HI THERE\nOK?');
});
check('banner norm', function () {
  var b = CL.get('banner');
  assert.strictEqual(b.norm('  Hi   there!  \nÜ ✓\n\n'), 'HI THERE!\nU ?');
  assert.strictEqual(b.norm('"ok"'), "''OK''");
  assert.strictEqual(b.decode(b.encode('-\n.')), '-\n.');
});
check('banner glyphs: 5 rows, no empty columns, all distinct', function () {
  var b = CL.get('banner'), seen = {};
  var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?\'-:;()[]/\\+=_*<>#';
  chars.split('').forEach(function (c) {
    var rows = b.encode(c).split('\n');
    while (rows.length < 5) rows.push('');
    assert.strictEqual(rows.length, 5, c);
    var w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    for (var x = 0; x < w; x++) assert.ok(rows.some(function (r) { return r[x] === '█'; }), c + ' has an empty column ' + x);
    var key = rows.map(function (r) { return (r + '     ').slice(0, w); }).join('|');
    assert.ok(!seen[key], c + ' looks like ' + seen[key]);
    seen[key] = c;
    assert.strictEqual(b.decode(b.encode(c)), c);
  });
});

// ---- Standard Galactic Alphabet
both('sga', 'hello', '⍑ᒷꖎꖎ𝙹');
both('sga', 'pxyzt', '!¡ ̇/||⨅ℸ ̣');
both('sga', 'Hello, World!', '⍑ᒷꖎꖎ𝙹, ∴𝙹∷ꖎ↸!', 'hello, world!');
dec('sga', 'ᔑʖᓵ↸ᒷ⎓⊣⍑╎⋮ꖌꖎᒲリ𝙹!¡ᑑ∷ᓭℸ ̣⚍⍊∴ ̇/||⨅', 'abcdefghijklmnopqrstuvwxyz');
// The space before x's dot is part of the letter, so a word gap before x is two spaces.
dec('sga', 'ℸ̣⍑ᒷ  ̇/ ℸ ̇/', 'the x tx');
check('sga norm folds pipe runs the way decode reads them', function () {
  var d = CL.get('sga');
  assert.strictEqual(d.norm('|y'), 'y|');
  assert.strictEqual(d.decode(d.encode('|y')), 'y|');
});

// ---- Wingdings (Unicode equivalents, Wikipedia "Wingdings" table)
both('wingdings', 'A', '✌');
both('wingdings', 'a', '♋');
both('wingdings', 'Hi!', '🖗♓🖉');
both('wingdings', '0 ~', '🗀 🙷');
both('wingdings', 'Zz', '☪⌘');
dec('wingdings', '✌️ ♋', 'A a');
check('wingdings covers all of printable ASCII with distinct symbols', function () {
  var w = CL.get('wingdings'), seen = {};
  for (var c = 0x21; c < 0x7f; c++) {
    var s = w.encode(String.fromCharCode(c));
    assert.ok(s !== String.fromCharCode(c) && !seen[s]);
    seen[s] = 1;
  }
});

// ---- Elder Futhark runes
both('runes', 'the king', 'ᚦᛖ ᚲᛁᛜ');
both('runes', 'quick fox', 'ᚲᚹᛁᚲ ᚠᛟᚲᛊ', 'kwik foks');
both('runes', 'yes city', 'ᛃᛖᛊ ᛊᛁᛏᛁ', 'jes siti');
both('runes', 'Phone', 'ᚠᛟᚾᛖ', 'fone');
dec('runes', 'ᚠᚢᚦᚨᚱᚲ', 'futhark');
dec('runes', 'ᚺᛖᛚᛚᛟ᛫ᚹᛟᚱᛚᛞ', 'hello world');

// ---- Egyptian hieroglyphs
both('hieroglyphs', 'abc', cp(0x1313F, 0x130C0, 0x1337F));
both('hieroglyphs', 'Cleopatra', '𓍿𓃭𓇋𓍯𓊪𓄿𓏏𓂋𓄿', 'cleopatra');
check('hieroglyphs: 26 distinct signs from the U+13000 block', function () {
  var h = CL.get('hieroglyphs'), seen = {};
  CL.util.ALPHA.split('').forEach(function (c) {
    var s = h.encode(c), n = s.codePointAt(0);
    assert.ok(Array.from(s).length === 1 && n >= 0x13000 && n <= 0x1342F, c);
    assert.ok(!seen[s]); seen[s] = 1;
  });
});

// ---- Linear B
both('linear-b', 'Hello World', '𐀁𐀫 𐀺𐀫𐀈', 'e-ro wo-ro-do');
both('linear-b', 'hat', cp(0x10040, 0x10032), 'ha-ta');
both('linear-b', 'queen', cp(0x10024, 0x10001, 0x1001A), 'qe-e-ne');
both('linear-b', 'yes', cp(0x1000B, 0x1002E), 'je-se');
both('linear-b', 'brown', cp(0x10021, 0x1002B, 0x1003A, 0x1001C), 'po-ro-wo-no');
both('linear-b', 'rhythm zip', cp(0x1002A, 0x10034, 0x10016) + ' ' + cp(0x1002F, 0x10020), 'ri-ti-mi si-pi');
both('linear-b', 'Knossos', cp(0x10012, 0x1001C, 0x10030, 0x10030), 'ko-no-so-so');
dec('linear-b', '𐀒-𐀜 𐀰' + cp(0x10100) + '𐀀𐀀 abc', 'ko-no so a-a abc');
dec('linear-b', cp(0x1003F, 0x1004D, 0x10046), 'zo-two-phu');

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exitCode = 1;
