/* Cipher Lab — known-answer tests for the fictional scripts, part A
 * (cl-scripts-a.js): Aurebesh, Daedric, Dovahzul runes, Hylian, Sheikah and
 * the Fez alphabet. Token vectors are worked out by hand from each script's
 * letter list (which letters, digits and marks it has, and what it folds:
 * Dovahzul writes C as K, Zu has no Q or V). Drawing checks make sure every
 * key draws, nothing unknown does, and no two glyphs in a set are the same.
 * Run: node txt/widgets/cipherlab/cl-scripts-a.test.js */
'use strict';
var path = require('path');
require(path.join(__dirname, 'cl-core.js'));
require(path.join(__dirname, 'cl-scripts-a.js'));
var CL = globalThis.CipherLab;

var passed = 0, failed = 0;
function eq(label, got, want) {
  var g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { passed++; return; }
  failed++;
  console.error('FAIL ' + label + '\n  want ' + w + '\n  got  ' + g);
}
function ok(label, cond) { eq(label, !!cond, true); }
function toks(id, text) { return CL.get(id).encode(text).tokens; }
function enc(id, text, want) { eq(id + ' encode ' + JSON.stringify(text), toks(id, text), want); }
function dec(id, tokens, want) { eq(id + ' decode ' + JSON.stringify(tokens), CL.get(id).decode(tokens), want); }
function both(id, text, tokens, back) { enc(id, text, tokens); dec(id, tokens, back); }
function trip(id, text, want) {
  var c = CL.get(id);
  eq(id + ' round trip ' + JSON.stringify(text), c.decode(c.encode(text).tokens), want);
  eq(id + ' norm ' + JSON.stringify(text), c.norm(text), want);
}
var AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

// ----------------------------------------------------------------- registry
var IDS = { aurebesh: 'Aurebesh', daedric: 'Daedric', dovahzul: 'Dovahzul runes', hylian: 'Hylian', sheikah: 'Sheikah', fez: 'Fez alphabet' };
Object.keys(IDS).forEach(function (id) {
  var c = CL.get(id);
  ok(id + ' registered', c);
  if (!c) return;
  eq(id + ' name', c.name, IDS[id]);
  eq(id + ' cat', c.cat, 'scripts');
  eq(id + ' glyph set', c.glyphs, id);
  ok(id + ' blurb length', c.blurb.length <= 110);
});
ok('hylian how names Twilight Princess', /Twilight Princess/.test(CL.get('hylian').how));

// ----------------------------------------------------------------- Aurebesh
// 26 letters, the 8 digraph letters (keyboard only) and 10 punctuation marks.
both('aurebesh', 'Hi, Jedi!', ['H', 'I', ',', ' ', 'J', 'E', 'D', 'I', '!'], 'HI, JEDI!');
both('aurebesh', 'Order (66)?', ['O', 'R', 'D', 'E', 'R', ' ', '(', '6', '6', ')', '?'], 'ORDER (66)?');
enc('aurebesh', 'Ten-4 "go"; R2/D2', ['T', 'E', 'N', '-', '4', ' ', '"', 'G', 'O', '"', ';', ' ', 'R', '2', '/', 'D', '2']);
// English is spelled letter by letter: TH is T then H, never the Thesh glyph.
enc('aurebesh', 'the', ['T', 'H', 'E']);
dec('aurebesh', ['TH', 'E', ' ', 'SH', 'I', 'P'], 'THE SHIP');
dec('aurebesh', ['th', 'e', '  ', 'ng'], 'THE NG');
dec('aurebesh', 'may the force', 'MAY THE FORCE');
trip('aurebesh', '  Use   the\tForce, Luke ', 'USE THE FORCE, LUKE');
var aur = CL.glyphs('aurebesh');
eq('aurebesh keys', aur.keys.length, 44);
eq('aurebesh digraph keys', aur.keys.slice(26, 34), ['CH', 'AE', 'EO', 'KH', 'NG', 'OO', 'SH', 'TH']);
eq('aurebesh labels', ['A', 'CH', 'NG', '?'].map(aur.label), ['A', 'Ch', 'Ng', '?']);
eq('aurebesh paint', aur.paint, 'fill');

// ------------------------------------------------------------------ Daedric
// 26 letters, nothing else.
both('daedric', 'Fus Ro Dah', ['F', 'U', 'S', ' ', 'R', 'O', ' ', 'D', 'A', 'H'], 'FUS RO DAH');
enc('daedric', 'Azura 3:16', ['A', 'Z', 'U', 'R', 'A', ' ', '3', ':', '1', '6']);
enc('daedric', 'Mehrunes,\nDagon', ['M', 'E', 'H', 'R', 'U', 'N', 'E', 'S', ',', '\n', 'D', 'A', 'G', 'O', 'N']);
dec('daedric', ['s', 'k', 'y', ' ', 'r', 'i', 'm'], 'SKY RIM');
trip('daedric', 'Oblivion Gate #7', 'OBLIVION GATE #7');
eq('daedric keys', CL.glyphs('daedric').keys, AZ);

// ----------------------------------------------------------------- Dovahzul
// The dragon alphabet has no C (written K), its own letters for AA, AH, EI,
// EY, II, IR, OO, UR and UU (keyboard only), and , . ! ? marks.
both('dovahzul', 'Cat', ['K', 'A', 'T'], 'KAT');
both('dovahzul', 'Fus Ro Dah!', ['F', 'U', 'S', ' ', 'R', 'O', ' ', 'D', 'A', 'H', '!'], 'FUS RO DAH!');
enc('dovahzul', 'Dovah, 2?', ['D', 'O', 'V', 'A', 'H', ',', ' ', '2', '?']);
enc('dovahzul', 'Yol. Toor; Shul', ['Y', 'O', 'L', '.', ' ', 'T', 'O', 'O', 'R', ';', ' ', 'S', 'H', 'U', 'L']);
dec('dovahzul', ['D', 'O', 'V', 'AH', 'K', 'II', 'N'], 'DOVAHKIIN');
dec('dovahzul', ['ey', 'r', ' ', 'uu'], 'EYR UU');
trip('dovahzul', 'Alduin, the World-Eater', 'ALDUIN, THE WORLD-EATER');
trip('dovahzul', 'Paarthurnax cries', 'PAARTHURNAX KRIES');
var dz = CL.glyphs('dovahzul');
eq('dovahzul keys', dz.keys.length, 38);
eq('dovahzul has no C', [dz.has('C'), dz.svg('C')], [false, '']);
eq('dovahzul labels', ['A', 'AA', 'UR', '!'].map(dz.label), ['A', 'Aa', 'Ur', '!']);

// ------------------------------------------------------------------- Hylian
// Twilight Princess Hylian: 26 letters, no digits or punctuation.
both('hylian', "It's Zelda", ['I', 'T', "'", 'S', ' ', 'Z', 'E', 'L', 'D', 'A'], "IT'S ZELDA");
enc('hylian', 'Link 64', ['L', 'I', 'N', 'K', ' ', '6', '4']);
enc('hylian', 'Hey, listen!', ['H', 'E', 'Y', ',', ' ', 'L', 'I', 'S', 'T', 'E', 'N', '!']);
dec('hylian', 'midna', 'MIDNA');
trip('hylian', "  It's dangerous\nto go alone ", "IT'S DANGEROUS\nTO GO ALONE");
eq('hylian keys', CL.glyphs('hylian').keys, AZ);

// ------------------------------------------------------------------ Sheikah
// Sheikah letters, digits 0–9 and the marks - ! . ? (no comma).
both('sheikah', 'Hi 5!', ['H', 'I', ' ', '5', '!'], 'HI 5!');
enc('sheikah', 'Botw, 2017.', ['B', 'O', 'T', 'W', ',', ' ', '2', '0', '1', '7', '.']);
enc('sheikah', 'a-b?', ['A', '-', 'B', '?']);
dec('sheikah', ['i', 'm', 'p', 'a', ' ', '9', '9'], 'IMPA 99');
trip('sheikah', 'Kakariko Village: 120 Sheikah', 'KAKARIKO VILLAGE: 120 SHEIKAH');
eq('sheikah keys', CL.glyphs('sheikah').keys, AZ.concat('0123456789-!.?'.split('')));

// ---------------------------------------------------------------------- Fez
// Zu letters (no Q: written K; one letter for U and V) and digits 0–9.
both('fez', 'Quiet', ['K', 'U', 'I', 'E', 'T'], 'KUIET');
both('fez', 'Village 42', ['U', 'I', 'L', 'L', 'A', 'G', 'E', ' ', '4', '2'], 'UILLAGE 42');
enc('fez', 'Gomez, hi!', ['G', 'O', 'M', 'E', 'Z', ',', ' ', 'H', 'I', '!']);
dec('fez', ['f', 'e', 'z'], 'FEZ');
trip('fez', 'Quick cube 32 / Vex', 'KUICK CUBE 32 / UEX');
var fz = CL.glyphs('fez');
eq('fez keys', fz.keys.join(''), 'ABCDEFGHIJKLMNOPRSTUWXYZ0123456789');
eq('fez labels', ['K', 'U', 'A'].map(fz.label), ['K/Q', 'U/V', 'A']);
eq('fez has no Q or V', [fz.has('Q'), fz.has('V')], [false, false]);

// -------------------------------------------------------------- robustness
Object.keys(IDS).forEach(function (id) {
  var c = CL.get(id);
  [null, undefined, '', 42, '\u{1F600} ok', 'a\r\nb'].forEach(function (x) {
    try { c.encode(x); passed++; } catch (e) { failed++; console.error('FAIL ' + id + ' encode threw on ' + String(x)); }
  });
  [null, undefined, '', [null, 'A', 7], { length: 2 }, ['\n', ' ', ' ']].forEach(function (x) {
    try { var s = c.decode(x); ok(id + ' decode gives a string for ' + JSON.stringify(x), typeof s === 'string'); } catch (e) { failed++; console.error('FAIL ' + id + ' decode threw on ' + JSON.stringify(x)); }
  });
  eq(id + ' encode empty', c.encode('').tokens, []);
  eq(id + ' decode empty', c.decode([]), '');
});

// ------------------------------------------------------------------ drawing
Object.keys(IDS).forEach(function (id) {
  var set = CL.glyphs(id), seen = {}, dup = [];
  eq(id + ' paint', set.paint, 'fill');
  set.keys.forEach(function (k) {
    var m = set.svg(k);
    ok(id + ' ' + k + ' draws', /<path [^>]*d="M[^"]+"/.test(m));
    ok(id + ' ' + k + ' inert', !/<script|on\w+=|foreignObject|href/i.test(m));
    ok(id + ' ' + k + ' has no NaN', !/NaN|undefined/.test(m));
    if (seen[m]) dup.push(seen[m] + '=' + k); else seen[m] = k;
  });
  eq(id + ' glyphs all different', dup, []);
  eq(id + ' unknown key draws nothing', [set.svg('#'), set.svg('ab'), set.svg('constructor')], ['', '', '']);
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exitCode = 1;
