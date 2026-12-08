/* Unit tests for the Ear Trainer's pure model: note spelling, intervals,
 * chords (inversions, enharmonic sounds), scales, keys and numerals,
 * progression / melody generation, questions and answer checking, timing math,
 * the adaptive scheduler, per-device counters and their merge, and the YIN
 * pitch detector on synthesized signals.
 * Not loaded by the app. Run: node txt/widgets/eartrainer/eartrainer.test.js */
'use strict';
var assert = require('assert');
var M = require('./eartrainer.js');

var passed = 0, checks = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
function eq(a, b, msg) { checks++; assert.deepStrictEqual(a, b, msg); }
function ok(v, msg) { checks++; assert.ok(v, msg); }
function N(s) { return M.parse(s); }
function names(ns) { return ns.map(function (n) { return M.pname(n); }).join(' '); }
function nnames(ns) { return ns.map(function (n) { return M.nname(n); }).join(' '); }

// ---- notes --------------------------------------------------------------------------
test('notes: parse, MIDI, names', function () {
  eq(M.midi(N('C4')), 60); eq(M.midi(N('A4')), 69); eq(M.midi(N('B#3')), 60); eq(M.midi(N('Cb4')), 59);
  eq(M.midi(N('Fbb4')), 63); eq(M.midi(N('E##2')), 42); eq(M.midi(N('C-1')), 0);
  eq(M.nname(N('Eb4')), 'Eb4'); eq(M.nname(N('Eb4'), true), 'E♭4'); eq(M.nname(N('F♯3'), true), 'F♯3');
  eq(M.parse('H4'), null); eq(M.parse(''), null); eq(M.parse('C'), M.note(0, 0, 4));
  eq(Math.round(M.freq(69) * 1000) / 1000, 440); eq(Math.round(M.freq(60) * 100) / 100, 261.63);
  ok(Math.abs(M.midiOfHz(261.6256) - 60) < 1e-4);
  eq(M.spellings(1).map(function (s) { return M.pname(M.note(s.l, s.a, 4)); }).sort(), ['C#', 'Db']);
  eq(M.spellings(0).map(function (s) { return M.pname(M.note(s.l, s.a, 4)); }).sort(), ['B#', 'C']);
  eq(M.nname(M.atMidi({ l: 6, a: 1 }, 60)), 'B#3');
  eq(M.nname(M.atMidi({ l: 0, a: -1 }, 59)), 'Cb4');
});

// ---- intervals ----------------------------------------------------------------------
test('intervals: transposing every interval from every spelled root names it back', function () {
  var roots = ['C4', 'Db4', 'D4', 'Eb3', 'E4', 'F4', 'F#4', 'Gb3', 'G4', 'Ab4', 'A3', 'Bb4', 'B3', 'C#4', 'G#3'];
  roots.forEach(function (r) {
    M.IVS.forEach(function (iv) {
      var lo = N(r), hi = M.transpose(lo, iv.g, iv.s), b = M.between(lo, hi);
      eq(M.midi(hi) - M.midi(lo), iv.s, r + ' ' + iv.id);
      eq(b.g, iv.g, r + ' ' + iv.id + ' generic');
      eq(b.s, iv.s);
      var down = M.transposeDown(hi, iv.g, iv.s);
      eq(M.nname(down), M.nname(lo), 'down ' + r + ' ' + iv.id);
    });
  });
});
test('intervals: enharmonic spelling and naming', function () {
  eq(M.between(N('C4'), N('F#4')).id, 'A4'); eq(M.between(N('C4'), N('Gb4')).id, 'd5');
  eq(M.between(N('C4'), N('Gb4')).name, 'Diminished 5th'); eq(M.between(N('C4'), N('F#4')).name, 'Augmented 4th');
  eq(M.between(N('E4'), N('G#4')).id, 'M3'); eq(M.between(N('E4'), N('Ab4')).id, 'd4');
  eq(M.between(N('C4'), N('B#4')).id, 'A7'); eq(M.between(N('C4'), N('C5')).name, 'Perfect octave');
  eq(M.between(N('C4'), N('D#4')).id, 'A2'); eq(M.between(N('C4'), N('Eb4')).id, 'm3');
  eq(M.between(N('C4'), N('Eb5')).id, 'm10'); eq(M.between(N('C4'), N('F#5')).id, 'A11'); eq(M.between(N('C4'), N('C6')).id, 'P15');
  eq(M.between(N('B3'), N('Cb4')).id, 'd2'); eq(M.between(N('C4'), N('C#4')).id, 'A1');
  eq(M.between(N('E4'), N('C4')), null);
  eq(M.nname(M.transpose(N('F#4'), 3, 4)), 'A#4'); eq(M.nname(M.transpose(N('Bb3'), 6, 9)), 'G4');
  eq(M.nname(M.transpose(N('G#4'), 5, 8)), 'D##5');
  eq(M.ordinal(1) + M.ordinal(2) + M.ordinal(3) + M.ordinal(11) + M.ordinal(12) + M.ordinal(13) + M.ordinal(22), '1st2nd3rd11th12th13th22nd');
  eq(M.IVS.length, 25); eq(M.IVS[6].id, 'TT'); eq(M.IVS[18].id, 'A11');
});

// ---- chords -------------------------------------------------------------------------
test('chords: tones, inversions, symbols, figures', function () {
  eq(names(M.chordTones(N('C4'), 'maj')), 'C E G');
  eq(names(M.chordTones(N('Bb3'), 'dom7')), 'Bb D F Ab');
  eq(names(M.chordTones(N('C4'), 'dim7')), 'C Eb Gb Bbb');
  eq(names(M.chordTones(N('F#4'), 'hdim7')), 'F# A C E');
  eq(names(M.chordTones(N('Eb4'), 'aug')), 'Eb G B');
  eq(names(M.chordTones(N('D4'), 'sus4')), 'D G A');
  eq(names(M.chordTones(N('A3'), 'mmaj7')), 'A C E G#');
  eq(nnames(M.invert(M.chordTones(N('C4'), 'maj'), 1)), 'E4 G4 C5');
  eq(nnames(M.invert(M.chordTones(N('C4'), 'min7'), 3)), 'Bb4 C5 Eb5 G5');
  eq(M.chordSymbol(N('C4'), 'maj', 1), 'C/E'); eq(M.chordSymbol(N('C4'), 'min7', 3, true), 'Cm7/B♭');
  eq(M.chordSymbol(N('F#4'), 'hdim7', 0, true), 'F♯ø7'); eq(M.chordSymbol(N('Ab3'), 'dim', 2, true), 'A♭°/E♭♭');
  eq(M.figure('maj', 1), '6'); eq(M.figure('maj', 2), '6/4'); eq(M.figure('dom7', 1), '6/5'); eq(M.figure('dom7', 2), '4/3'); eq(M.figure('dom7', 3), '4/2');
  eq(M.spread([60, 64, 67, 71], 'open'), [60, 67, 71, 76]);
  eq(M.spread([64, 67, 72], 'open'), [64, 72, 79]);
  eq(M.spread([60, 64, 67], 'wide'), [48, 64, 67]);
  eq(M.spread([64, 60, 67], 'close'), [60, 64, 67]);
});
test('chords: what sounds the same is the same (inversions of symmetric chords, sus2 / sus4)', function () {
  ok(M.sameSound('sus2', 2, 'sus4', 0), 'Csus2/G = Gsus4');
  ok(M.sameSound('sus4', 1, 'sus2', 0), 'Csus4/F = Fsus2');
  [1, 2, 3].forEach(function (i) { ok(M.sameSound('dim7', i, 'dim7', 0)); });
  [1, 2].forEach(function (i) { ok(M.sameSound('aug', i, 'aug', 0)); });
  ok(!M.sameSound('maj', 1, 'maj', 0)); ok(!M.sameSound('min7', 0, 'hdim7', 0)); ok(!M.sameSound('maj7', 0, 'mmaj7', 0));
  ok(!M.sameSound('dom7', 1, 'dom7', 2));
});
test('chords: identify every type and inversion', function () {
  M.CHORDS.forEach(function (c) {
    for (var inv = 0; inv < c.rel.length; inv++) {
      var root = N('D4'), ms = M.invert(M.chordTones(root, c.id), inv).map(M.midi), id = M.identify(ms);
      ok(id, c.id + ' ' + inv);
      ok(M.sameSound(id.id, id.inv, c.id, inv), c.id + ' ' + inv + ' → ' + id.id + ' ' + id.inv);
      if (['aug', 'dim7', 'sus2', 'sus4'].indexOf(c.id) < 0) { eq(id.id, c.id); eq(id.inv, inv); eq(id.root, 2); }
    }
  });
  eq(M.identify([67, 72, 74]), { root: 7, id: 'sus4', inv: 0 });     // G C D: Gsus4 (bass as root)
  eq(M.identify([60, 62]), null);
});
test('chords: spelling roots avoids double accidentals when it can', function () {
  for (var m = 48; m < 60; m++) {
    ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4', 'maj7', 'dom7', 'min7', 'hdim7', 'mmaj7'].forEach(function (id) {
      var r = M.bestSpelling(m, function (n) { return M.chordTones(n, id); });
      eq(M.midi(r), m);
      M.chordTones(r, id).forEach(function (n) { ok(Math.abs(n.a) < 2, id + ' on ' + M.nname(r) + ': ' + names(M.chordTones(r, id))); });
    });
  }
  eq(M.pname(M.bestSpelling(59, function (n) { return M.chordTones(n, 'aug'); })), 'Cb');     // Cb Eb G beats B D# F##
  eq(M.pname(M.bestSpelling(61, function (n) { return M.chordTones(n, 'maj'); })), 'Db');
  eq(M.pname(M.bestSpelling(63, function (n) { return M.chordTones(n, 'dim7'); })), 'D#');   // D# F# A C beats Eb Gb Bbb Dbb
});

// ---- scales -------------------------------------------------------------------------
test('scales: spelling of every scale', function () {
  var want = {
    major: 'C D E F G A B C', lydian: 'C D E F# G A B C', mixo: 'C D E F G A Bb C', minor: 'C D Eb F G Ab Bb C',
    dorian: 'C D Eb F G A Bb C', phryg: 'C Db Eb F G Ab Bb C', harm: 'C D Eb F G Ab B C', mel: 'C D Eb F G A B C',
    locr: 'C Db Eb F Gb Ab Bb C', majpent: 'C D E G A C', minpent: 'C Eb F G Bb C', blues: 'C Eb F Gb G Bb C', whole: 'C D E F# G# Bb C'
  };
  M.SCALES.forEach(function (s) { eq(names(M.scaleTones(N('C4'), s.id)), want[s.id], s.id); });
  eq(names(M.scaleTones(N('F#4'), 'major')), 'F# G# A# B C# D# E# F#');
  eq(names(M.scaleTones(N('D4'), 'dorian')), 'D E F G A B C D');
  eq(M.scaleRun([1, 2, 3], 'down'), [3, 2, 1]); eq(M.scaleRun([1, 2, 3], 'updown'), [1, 2, 3, 2, 1]); eq(M.scaleRun([1, 2, 3], 'up'), [1, 2, 3]);
  // every heptatonic scale uses each letter once
  for (var m = 55; m < 67; m++) M.SCALES.filter(function (s) { return s.iv.length === 7; }).forEach(function (s) {
    var t = M.bestSpelling(m, function (n) { return M.scaleTones(n, s.id); }), ls = M.scaleTones(t, s.id).slice(0, 7).map(function (n) { return n.l; }).sort();
    eq(ls, [0, 1, 2, 3, 4, 5, 6], s.id + ' ' + m);
  });
  // the seven modes are rotations of the major scale
  var maj = M.SCALE.major.rel, modes = ['major', 'dorian', 'phryg', 'lydian', 'mixo', 'minor', 'locr'];
  modes.forEach(function (id, k) { eq(M.SCALE[id].rel, maj.map(function (x, i) { return M.pc(maj[(i + k) % 7] - maj[k]); }), id); });
});

// ---- keys and harmony ---------------------------------------------------------------
test('keys: tonic spelling, degrees, numerals', function () {
  eq(M.pname(M.keyTonic(61, 'major')), 'Db'); eq(M.pname(M.keyTonic(61, 'minor')), 'C#'); eq(M.pname(M.keyTonic(63, 'minor')), 'Eb');
  eq(M.pname(M.keyTonic(68, 'minor')), 'G#'); eq(M.pname(M.keyTonic(66, 'major')), 'F#'); eq(M.midi(M.keyTonic(61, 'major')), 61);
  var C = { tonic: N('C4'), mode: 'major' }, a = { tonic: N('A3'), mode: 'minor' };
  eq(M.keyName(C), 'C major');
  var ch = function (k, n) { var c = M.numChord(k, n); return M.chordSymbol(c.root, c.id, 0); };
  eq(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°', 'V7'].map(function (n) { return ch(C, n); }), ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°', 'G7']);
  eq(['i', 'ii°', 'III', 'iv', 'v', 'V', 'VI', 'VII', 'vii°', 'V7'].map(function (n) { return ch(a, n); }), ['Am', 'B°', 'C', 'Dm', 'Em', 'E', 'F', 'G', 'G#°', 'E7']);
  eq(names(M.chordTones(M.numChord(a, 'V').root, 'maj')), 'E G# B');
  eq(M.numChord(C, 'X'), null);
  eq(M.pname(M.degNote(N('Eb4'), 3)), 'Gb'); eq(M.pname(M.degNote(N('Eb4'), 6)), 'A'); eq(M.nname(M.degNote(N('D4'), -5)), 'A3');
  eq(M.nname(M.degNote(N('D4'), 14)), 'E5'); eq(M.DEG[10], '♭7'); eq(M.SOLF[8], 'le');
});
test('progressions: generated ones start and end on the tonic and move by allowed steps', function () {
  var r = M.rng(7);
  ['major', 'minor'].forEach(function (mode) {
    var all = M.NUMS[mode].map(function (x) { return x[0]; });
    [all, mode === 'major' ? ['I', 'IV', 'V'] : ['i', 'iv', 'V'], mode === 'major' ? ['I', 'ii', 'V', 'vi'] : ['i', 'VI', 'VII', 'III']].forEach(function (allowed) {
      for (var len = 3; len <= 7; len++) for (var k = 0; k < 20; k++) {
        var focus = M.pick(allowed, r), p = M.genProgression(mode, allowed, len, r, focus);
        ok(p, mode + ' ' + allowed + ' ' + len);
        eq(p.length, len); eq(p[0], M.tonicNum(mode)); eq(p[len - 1], M.tonicNum(mode));
        p.forEach(function (n, i) { ok(allowed.indexOf(n) >= 0 || n === M.tonicNum(mode)); if (i) ok(M.NEXT[mode][p[i - 1]].indexOf(n) >= 0, p.join(' ')); });
      }
    });
  });
  // the focus numeral shows up most of the time
  var hits = 0;
  for (var i = 0; i < 200; i++) if (M.genProgression('major', ['I', 'ii', 'iii', 'IV', 'V', 'vi'], 4, r, 'iii').indexOf('iii') >= 0) hits++;
  ok(hits > 150, 'focus included ' + hits);
  eq(M.genProgression('major', ['I'], 3, r), null);         // I can't move anywhere with nothing else
  // templates only use known numerals and valid motion
  ['major', 'minor'].forEach(function (mode) { M.TPL[mode].forEach(function (t) { t.forEach(function (n) { ok(M.NUM[mode][n], n); }); }); });
});
test('progressions: voice leading keeps the bass on the root and upper voices close', function () {
  var key = { tonic: N('G4'), mode: 'major' }, v = M.voiceNumerals(key, ['I', 'vi', 'ii', 'V7', 'I']);
  eq(v.length, 5);
  v.forEach(function (c, i) {
    eq(M.pc(c.bass), M.pc(M.midi(c.root)));
    ok(c.bass >= 40 && c.bass < 52);
    ok(c.upper[0] >= 55 && c.upper[0] < 67, 'upper ' + c.upper);
    eq(c.upper.map(M.pc).slice().sort(function (a, b) { return a - b; }), M.CHORD[c.id].rel.map(function (x) { return M.pc(M.midi(c.root) + x); }).sort(function (a, b) { return a - b; }));
    for (var j = 1; j < c.upper.length; j++) ok(c.upper[j] > c.upper[j - 1] && c.upper[j] - c.upper[j - 1] <= 5);
    if (i && v[i - 1].upper.length === c.upper.length) {
      var mv = 0;
      c.upper.forEach(function (m, j) { mv += Math.abs(m - v[i - 1].upper[j]); });
      ok(mv <= 8, 'smooth ' + mv);
    }
  });
  eq(M.cadenceNums('minor'), ['i', 'iv', 'V', 'i']);
});
test('melody: stays in range and pool, leaps no more than allowed, starts on the tonic when asked', function () {
  var r = M.rng(3);
  M.LEVELS.md.forEach(function (L) {
    var c = L[1];
    for (var k = 0; k < 60; k++) {
      var n = 3 + (k % 6), mel = M.genMelody({ pool: c.pool, lo: c.lo, hi: c.hi, leap: c.leap, len: n, first: c.first }, r, M.pick(c.pool, r));
      eq(mel.length, n);
      if (c.first) eq(mel[0], 0);
      mel.forEach(function (x, i) {
        ok(x >= c.lo && x <= c.hi); ok(c.pool.indexOf(M.pc(x)) >= 0);
        if (i) { ok(x !== mel[i - 1]); ok(Math.abs(x - mel[i - 1]) <= c.leap, L[0] + ' ' + mel); }
      });
    }
  });
});

// ---- levels and setups ----------------------------------------------------------------
test('setups: every level is valid, normCfg repairs junk', function () {
  M.SKILLS.forEach(function (s) {
    var L = M.LEVELS[s.id];
    ok(L && L.length >= 4, s.id);
    L.forEach(function (lv, i) {
      var c = M.levelCfg(s.id, i + 1);
      eq(M.normCfg(s.id, c), c, s.id + ' level ' + (i + 1) + ' normalizes to itself');
      ok(M.itemsFor(s.id, c).length >= 2);
      ok(M.cfgSummary(s.id, c).length > 3);
    });
  });
  eq(M.normCfg('iv', null), M.levelCfg('iv', 1));
  eq(M.normCfg('iv', { ivs: [4], dirs: ['up'], root: 'x' }), M.levelCfg('iv', 1));
  eq(M.normCfg('iv', { ivs: [12, 4, 4, 99], dirs: ['harm', 'asc'], root: 'random' }), { ivs: [4, 12], dirs: ['asc', 'harm'], root: 'random' });
  eq(M.normCfg('ch', { types: ['maj', 'min'], invs: [0], ask: true, style: ['arp'], spread: ['wide'] }).ask, false);
  eq(M.normCfg('pr', { modes: ['minor'], maj: ['V', 'IV'], min: ['iv', 'V'], len: [3, 9] }).min, ['i', 'iv', 'V']);
  eq(M.normCfg('pr', { len: [3, 9] }).len, M.levelCfg('pr', 1).len);
  eq(M.normCfg('md', { pool: [4, 7], lo: -40, hi: 99 }).pool, [0, 4, 7]);
  eq(M.normCfg('md', { lo: -40, hi: 99 }).lo, -12);
  eq(M.normCfg('pm', { tol: 7 }).tol, 30);
  eq(M.levelCfg('iv', 99), M.levelCfg('iv', 8));
  eq(M.itemsFor('pr', M.levelCfg('pr', 6)).length, 14);
  eq(M.itemLabel('iv:4'), 'M3'); eq(M.itemLabel('ch:hdim7'), 'm7♭5'); eq(M.itemLabel('dg:3'), '♭3'); eq(M.itemLabel('dg:3', true), 'me'); eq(M.itemLabel('pm:1'), 'C♯');
  eq(M.itemName('sc:minor'), 'Natural minor (Aeolian)'); eq(M.itemName('iv:18'), 'Octave + tritone');
  eq(M.skillItems('iv').length, 24); eq(M.skillItems('ch').length, 12);
});

// ---- questions, checking, describing ---------------------------------------------------
function rightAnswer(q) {
  switch (q.skill) {
    case 'iv': return q.semis;
    case 'ch': return { id: q.id, inv: q.ask ? q.inv : null };
    case 'sc': return q.id;
    case 'pr': return q.nums.slice(q.given);
    case 'md': return q.offs.slice(q.given).map(M.pc);
    case 'dg': return q.deg;
  }
}
test('questions: every level makes valid questions that check, describe and render', function () {
  var r = M.rng(11);
  M.SKILLS.forEach(function (s) {
    if (s.id === 'pm') return;
    M.LEVELS[s.id].forEach(function (L, li) {
      var c = M.levelCfg(s.id, li + 1), items = M.itemsFor(s.id, c);
      for (var k = 0; k < 40; k++) {
        var focus = items[k % items.length], q = M.makeQuestion(s.id, c, r, focus), tag = s.id + ' L' + (li + 1) + ' #' + k;
        ok(q && q.item, tag);
        if (s.id === 'iv' || s.id === 'ch' || s.id === 'sc' || s.id === 'dg') eq(q.item, focus, tag + ' asks the focus item');
        var res = M.check(q, rightAnswer(q));
        ok(res.ok, tag + ' right answer is right');
        ok(res.items.length >= 1 && res.items.every(function (x) { return x.ok; }));
        eq(res.conf, []);
        var d = M.describe(q);
        ok(d.title && d.detail, tag);
        var R = M.render(q, { bpm: 100 });
        ok(R.ev.length >= 2 && R.len > 0, tag);
        R.ev.forEach(function (e, i) {
          ok(e.t >= 0 && e.d > 0 && e.m >= 21 && e.m <= 96 && e.v > 0 && e.v <= 1, tag + ' ' + JSON.stringify(e));
          if (i) ok(e.t >= R.ev[i - 1].t);
          ok(e.t + e.d <= R.len + 1e-9);
        });
        var ref = M.renderRef(q, { bpm: 100 });
        ok(ref.ev.length >= 1 && ref.len > 0);
        if (s.id === 'iv') {
          ok(M.midi(q.lo) >= 48 && M.midi(q.hi) <= 76 + (c.root === 'fixed' ? 24 : 0));
          if (c.root === 'fixed') eq(M.nname(q.lo), 'C4');
          eq(M.between(q.lo, q.hi).s, q.semis);
          ok(c.dirs.indexOf(q.dir) >= 0);
        }
        if (s.id === 'ch') {
          ok(c.invs.indexOf(q.inv) >= 0 || q.inv === 0);
          var id = M.identify(q.ms);
          ok(id && M.sameSound(id.id, id.inv, q.id, q.inv), tag + ' plays what it asks');
        }
        if (s.id === 'pr') { eq(q.given, c.first ? 1 : 0); ok(q.nums.length >= c.len[0] && q.nums.length <= Math.max(c.len[1], 5)); }
        if (s.id === 'md') { ok(q.offs.length >= c.len[0] && q.offs.length <= c.len[1]); }
      }
    });
  });
});
test('checking: wrong answers, confusions, partial credit', function () {
  var r = M.rng(5), q = M.makeQuestion('iv', M.levelCfg('iv', 4), r, 'iv:4');
  var res = M.check(q, 5);
  eq(res.ok, false); eq(res.items, [{ k: 'iv:4', ok: false }]); eq(res.conf, [['iv:4', 'iv:5']]);
  // chords: quality right, inversion wrong
  var cq = { skill: 'ch', id: 'maj', inv: 1, ask: true, item: 'ch:maj' };
  res = M.check(cq, { id: 'maj', inv: 2 });
  eq(res.ok, false); eq(res.parts, [true, false]); eq(res.conf, []);
  res = M.check(cq, { id: 'min', inv: 1 });
  eq(res.parts, [false, true]); eq(res.conf, [['ch:maj', 'ch:min']]);
  // a sus2 in 2nd inversion IS a sus4 in root position: both answers are right
  var sq = { skill: 'ch', id: 'sus2', inv: 2, ask: true, item: 'ch:sus2' };
  ok(M.check(sq, { id: 'sus4', inv: 0 }).ok); ok(M.check(sq, { id: 'sus2', inv: 2 }).ok); ok(!M.check(sq, { id: 'sus2', inv: 0 }).ok);
  ok(M.check({ skill: 'ch', id: 'sus2', inv: 2, ask: false, item: 'ch:sus2' }, { id: 'sus4' }).ok);
  ok(M.check({ skill: 'ch', id: 'dim7', inv: 3, ask: true, item: 'ch:dim7' }, { id: 'dim7', inv: 0 }).ok);
  ok(!M.check({ skill: 'ch', id: 'maj7', inv: 0, ask: false, item: 'ch:maj7' }, { id: 'nope' }).ok);
  // progressions: per chord; the given first chord is not scored
  var pq = { skill: 'pr', key: { tonic: N('C4'), mode: 'major' }, nums: ['I', 'IV', 'V', 'I'], given: 1, item: 'pr:IV' };
  res = M.check(pq, ['IV', 'ii', 'I']);
  eq(res.ok, false); eq(res.parts, [true, true, false, true]);
  eq(res.items.map(function (x) { return x.k + (x.ok ? '+' : '-'); }), ['pr:IV+', 'pr:V-', 'pr:I+']);
  eq(res.conf, [['pr:V', 'pr:ii']]);
  ok(!M.check(pq, ['IV']).ok);
  // melody: octave doesn't matter
  var mq = { skill: 'md', key: { tonic: N('D4'), mode: 'major' }, offs: [0, 4, -5, 7], given: 1, item: 'md:4' };
  ok(M.check(mq, [16, 7, 7]).ok);
  res = M.check(mq, [4, 9, 7]);
  eq(res.conf, [['md:7', 'md:9']]);
  // degrees
  var dq = { skill: 'dg', key: { tonic: N('E4'), mode: 'major' }, deg: 7, off: 7, item: 'dg:7' };
  ok(M.check(dq, 7).ok); ok(M.check(dq, 19).ok); eq(M.check(dq, 5).conf, [['dg:7', 'dg:5']]);
  // scales
  var scq = { skill: 'sc', id: 'dorian', item: 'sc:dorian' };
  ok(M.check(scq, 'dorian').ok); eq(M.check(scq, 'minor').conf, [['sc:dorian', 'sc:minor']]);
});
test('variants: the learner\'s answer in the same setting', function () {
  var q = { skill: 'iv', semis: 4, dir: 'asc', lo: N('Eb4'), hi: N('G4'), item: 'iv:4' };
  var v = M.variant(q, 5);
  eq(M.nname(v.hi), 'Ab4'); eq(M.nname(v.lo), 'Eb4'); eq(q.semis, 4, 'original untouched');
  var cq = { skill: 'ch', root: N('C4'), id: 'maj7', inv: 3, spread: 'close', tones: [], ms: [], item: 'ch:maj7' };
  var cv = M.variant(cq, { id: 'min' });
  eq(cv.inv, 2); eq(cv.ms, [67, 72, 75]);
  eq(M.variant({ skill: 'dg', key: {}, deg: 7, off: -5 }, 4).off, -8);
  eq(M.variant({ skill: 'pr', nums: ['I', 'V'] }, ['I', 'IV']).nums, ['I', 'IV']);
  eq(names(M.variant({ skill: 'sc', tonic: N('D4'), id: 'major' }, 'dorian').tones), 'D E F G A B C D');
});
test('describe: spelled reveals', function () {
  eq(M.describe({ skill: 'iv', semis: 6, dir: 'asc', lo: N('C4'), hi: N('F#4') }).detail, 'C4 → F♯4 (A4)');
  eq(M.describe({ skill: 'iv', semis: 7, dir: 'harm', lo: N('C4'), hi: N('G4') }).detail, 'C4 + G4');
  eq(M.describe({ skill: 'iv', semis: 4, dir: 'desc', lo: N('Bb3'), hi: N('D4') }).detail, 'B♭3 ↓ from D4');
  var cq = { skill: 'ch', root: N('A3'), id: 'min7', inv: 1, tones: M.invert(M.chordTones(N('A3'), 'min7'), 1) };
  eq(M.describe(cq).title, 'Minor 7th, 1st inversion'); eq(M.describe(cq).detail, 'Am7/C · C E G A');
  eq(M.describe({ skill: 'pr', key: { tonic: N('Bb3'), mode: 'major' }, nums: ['I', 'vi', 'IV', 'V'] }).detail, 'B♭ major: B♭ – Gm – E♭ – F');
  eq(M.describe({ skill: 'dg', key: { tonic: N('C4'), mode: 'minor' }, deg: 8 }).detail, 'A♭ in C minor');
  eq(M.describe({ skill: 'md', key: { tonic: N('F4'), mode: 'major' }, offs: [0, 2, 4, -1] }).title, '1 2 3 7');
});

// ---- timing math ----------------------------------------------------------------------
test('timing: intervals, chords and scales on the beat', function () {
  var q = { skill: 'iv', semis: 7, dir: 'asc', lo: N('C4'), hi: N('G4') };
  var R = M.render(q, { bpm: 60 });
  eq(R.ev.map(function (e) { return [e.t, e.d, e.m, e.g]; }), [[0, 1, 60, 0], [1, 1.6, 67, 1]]);
  eq(R.len, 2.6); eq(R.marks, [{ t: 0, g: 0 }, { t: 1, g: 1 }]);
  R = M.render({ skill: 'iv', semis: 7, dir: 'desc', lo: N('C4'), hi: N('G4') }, { bpm: 120 });
  eq(R.ev.map(function (e) { return [e.t, e.m]; }), [[0, 67], [0.5, 60]]);
  R = M.render({ skill: 'iv', semis: 7, dir: 'harm', lo: N('C4'), hi: N('G4') }, { bpm: 60 });
  eq(R.ev.map(function (e) { return e.t; }), [0, 0]); eq(R.len, 2.2);
  // a block chord rolls 12 ms per note from the bass and every note ends together
  R = M.render({ skill: 'ch', ms: [60, 64, 67, 71], style: 'block' }, { bpm: 60 });
  eq(R.ev.map(function (e) { return e.t; }), [0, 0.012, 0.024, 0.036]);
  R.ev.forEach(function (e) { ok(Math.abs(e.t + e.d - 2.6) < 1e-6); });
  ok(R.ev[0].v > R.ev[1].v, 'bass a touch louder');
  var sum = R.ev.reduce(function (s, e) { return s + e.v; }, 0);
  ok(sum < 2.5 && sum < 4 * 0.74, 'chords are scaled down: ' + sum);
  R = M.render({ skill: 'ch', ms: [60, 64, 67], style: 'arp' }, { bpm: 60 });
  eq(R.ev.map(function (e) { return e.t; }), [0, 0.5, 1]);
  R.ev.forEach(function (e) { ok(Math.abs(e.t + e.d - 3.1) < 1e-6, 'arpeggio held to the end'); });
  R = M.render({ skill: 'sc', tones: M.scaleTones(N('C4'), 'majpent'), dir: 'updown' }, { bpm: 120 });
  eq(R.ev.length, 11); eq(R.ev[10].t, 2.5); eq(R.ev[5].m, 72); eq(R.ev[10].m, 60);
  eq(R.marks.length, 11);
  eq(M.render(q, { bpm: 10 }).ev[1].t, 1.5, 'bpm clamps to 40');
});
test('timing: a cadence first, a beat of rest, then the question', function () {
  var key = { tonic: N('C4'), mode: 'major' };
  var R = M.render({ skill: 'pr', key: key, nums: ['I', 'IV', 'V', 'I'], cad: true }, { bpm: 120 });
  var cad = R.ev.filter(function (e) { return e.g === -1; }), prog = R.ev.filter(function (e) { return e.g >= 0; });
  eq(cad.length, 16);                                  // 4 chords × (bass + 3)
  eq(Math.min.apply(null, prog.map(function (e) { return e.t; })), 2);       // 4 × 0.375 s + 0.5 s rest
  eq(R.marks.map(function (m) { return m.t; }), [0, 2, 2.75, 3.5, 4.25]);
  eq(M.activePart(R.marks, 1, R.len), -1); eq(M.activePart(R.marks, 2.1, R.len), 0); eq(M.activePart(R.marks, 4.3, R.len), 3);
  eq(M.activePart(R.marks, -1, R.len), null); eq(M.activePart(R.marks, R.len + 1, R.len), null);
  var Rn = M.render({ skill: 'pr', key: key, nums: ['I', 'V'], cad: false }, { bpm: 120 });
  eq(Rn.ev[0].t, 0);
  var D = M.render({ skill: 'dg', key: key, deg: 4, off: 4 }, { bpm: 60 });
  var last = D.ev[D.ev.length - 1];
  eq([last.t, last.d, last.m, last.g], [4, 2, 64, 0]);
  var Md = M.render({ skill: 'md', key: key, offs: [0, 2, 4], ctx: 'tonic' }, { bpm: 60 });
  eq(Md.ev.filter(function (e) { return e.g >= 0; }).map(function (e) { return [e.t, e.m]; }), [[2, 60], [3, 62], [4, 64]]);
  var ref = M.renderRef({ skill: 'md', key: key, offs: [0] }, { bpm: 60 });
  eq(ref.ev[ref.ev.length - 1].m, 60);
});
test('timing: chained comparisons, release tails, the piano envelope', function () {
  var a = { ev: [{ t: 0, d: 1, m: 60, v: 0.5, g: 0 }], len: 1 }, b = { ev: [{ t: 0, d: 2, m: 64, v: 0.5, g: 0 }], len: 2 };
  var C = M.chain([a, b], 0.5);
  eq(C.ev.map(function (e) { return [e.t, e.k]; }), [[0, 0], [1.5, 1]]); eq(C.len, 3.5); eq(C.marks, [{ t: 0, g: 0 }, { t: 1.5, g: 1 }]);
  eq(M.activePart(C.marks, 1.6, C.len), 1);
  ok(Math.abs(M.noteStop('piano', 1) - (1 + 0.09 * 7)) < 1e-9);
  ok(Math.abs(M.takeEnd(C, 'organ') - (1.5 + 2 + 0.42)) < 1e-9);
  // envelope: zero before the start, continuous through the attack, decaying after
  eq(M.pianoEnv(60, 0), 0); eq(M.pianoEnv(60, -1), 0);
  ok(Math.abs(M.pianoEnv(60, 0.003 - 1e-7) - M.pianoEnv(60, 0.003 + 1e-7)) < 1e-3, 'no jump at the attack');
  ok(M.pianoEnv(60, 0.5) > M.pianoEnv(60, 1) && M.pianoEnv(60, 1) > M.pianoEnv(60, 3));
  ok(M.pianoEnv(36, 2) > M.pianoEnv(84, 2), 'the bass rings longer');
  var tu = M.pianoTaus(60); ok(tu[0] < tu[1]);
});

// ---- the adaptive scheduler --------------------------------------------------------------
test('scheduler: weights favor weak, new, slow, due and confused items', function () {
  var now = 1000000;
  var strong = { n: 40, c: 39, t: 40 * 15, last: now - 5, run: 6 }, weak = { n: 40, c: 20, t: 40 * 15, last: now - 5, run: 2 };
  ok(M.itemWeight(weak, now) > M.itemWeight(strong, now) + 1);
  ok(M.itemWeight(undefined, now) > M.itemWeight(strong, now), 'new items come up');
  var slow = { n: 40, c: 39, t: 40 * 90, last: now - 5, run: 6 };
  ok(M.itemWeight(slow, now) > M.itemWeight(strong, now), 'slow answers come up');
  var due = { n: 40, c: 39, t: 40 * 15, last: now - 3 * 20160, run: 6 };
  ok(M.itemWeight(due, now) > M.itemWeight(strong, now) + 1, 'overdue items come up');
  var justMissed = { n: 40, c: 39, t: 40 * 15, last: now - 1, run: 0 };
  ok(M.itemWeight(justMissed, now) > M.itemWeight(strong, now));
  ok(M.itemWeight(strong, now, 10) > M.itemWeight(strong, now) + 1, 'confusions weigh');
  eq(M.confusionByItem({ iv: { '4>5': 3, '5>4': 1, '3>4': 2 } }), { 'iv:4': 6, 'iv:5': 4, 'iv:3': 2 });
});
test('scheduler: the picker spreads questions, avoids repeats and brings misses back', function () {
  var keys = ['iv:3', 'iv:4', 'iv:5', 'iv:7'], now = 1000000, T = { i: {}, x: {} };
  keys.forEach(function (k) { T.i[k] = { n: 30, c: 29, t: 300, last: now - 1, run: 5 }; });
  T.i['iv:4'] = { n: 30, c: 12, t: 300, last: now - 1, run: 0 };
  var P = new M.Picker(keys, M.rng(9)), count = {}, repeats = 0, prev = null;
  for (var i = 0; i < 2000; i++) {
    var k = P.next(T, now);
    ok(keys.indexOf(k) >= 0);
    count[k] = (count[k] || 0) + 1;
    if (k === prev) repeats++;
    prev = k;
  }
  ok(count['iv:4'] > count['iv:3'] * 1.5, 'the weak item comes up more: ' + JSON.stringify(count));
  ok(keys.every(function (k) { return count[k] > 100; }), 'every item still comes up');
  ok(repeats < 2000 * 0.12, 'few back-to-back repeats: ' + repeats);
  // a miss returns two questions later (and what it was mistaken for, four later)
  var P2 = new M.Picker(keys, M.rng(1)), T2 = { i: {}, x: {} };
  P2.next(T2, now);
  P2.missed('iv:7', 'iv:5');
  var w0 = P2.weights(T2, now);
  P2.next(T2, now);
  P2.next(T2, now);
  var w2 = P2.weights(T2, now);
  ok(w2[3] > w0[3] * 2 || P2.hist[P2.hist.length - 1] === 'iv:7', 'due for review');
  var P3 = new M.Picker(['a:1', 'a:2'], M.rng(2));
  P3.missed('zz:9', 'a:1');
  eq(P3.rev.length, 1, 'only items in the session');
});

// ---- progress: per-device counters ----------------------------------------------------------
var DAY = '2026-12-08', NOW = 1796000000;
function rec(items, conf, run, day, now) { return { items: items, conf: conf || [], run: run || 0, day: day || DAY, now: now || NOW }; }
test('progress: record, totals, sessions, passes, unlocks', function () {
  var d = M.emptyData();
  M.record(d, 'deva', rec([{ k: 'iv:4', ok: true, ms: 1500 }], [], 1));
  M.record(d, 'deva', rec([{ k: 'iv:4', ok: false, ms: 99999 }], [['iv:4', 'iv:5']], 0));
  M.record(d, 'deva', rec([{ k: 'iv:4', ok: true, ms: 2500 }, { k: 'bad key', ok: true }], [['iv:4', 'ch:maj']], 1));
  eq(d.dev.deva.i['iv:4'], [3, 2, 15 + 600 + 25, Math.floor(NOW / 60), 1]);
  eq(d.dev.deva.x, { iv: { '4>5': 1 } });
  eq(d.dev.deva.d[DAY], 3);
  var T = M.totals(d);
  eq(T.i['iv:4'], { n: 3, c: 2, t: 640, last: Math.floor(NOW / 60), run: 1 });
  eq(M.skillTotals(T, 'iv'), { n: 3, c: 2, t: 640 });
  eq(M.unlocked(T, 'iv'), 1);
  ok(!M.recordSession(d, 'deva', 'iv', 1, 7, 7, NOW), 'too short to pass');
  ok(!M.recordSession(d, 'deva', 'iv', 1, 7, 10, NOW), '70% does not pass');
  ok(M.recordSession(d, 'deva', 'iv', 1, 8, 10, NOW), '80% passes');
  ok(!M.recordSession(d, 'deva', 'iv', null, 10, 10, NOW), 'custom setups do not unlock');
  T = M.totals(d);
  eq(T.s, 4); eq(T.p, { iv: { 1: 1 } }); eq(M.unlocked(T, 'iv'), 2); eq(M.unlocked(T, 'ch'), 1);
  d.dev.deva.p.iv[8] = 1;
  eq(M.unlocked(M.totals(d), 'iv'), 8, 'capped at the last level');
  ok(M.passes(8, 10) && !M.passes(79, 100) && M.passes(4 * 2, 10));
});
test('progress: the merge takes the max per device, so nothing counts twice', function () {
  var A = M.emptyData(), i;
  for (i = 0; i < 5; i++) M.record(A, 'deva', rec([{ k: 'iv:4', ok: true, ms: 1000 }], [], i + 1));
  var B = M.normData(JSON.parse(JSON.stringify(A)));      // device B syncs A's copy …
  for (i = 0; i < 3; i++) M.record(B, 'devb', rec([{ k: 'iv:4', ok: i !== 1, ms: 2000 }], i === 1 ? [['iv:4', 'iv:3']] : [], 1));
  for (i = 0; i < 2; i++) M.record(A, 'deva', rec([{ k: 'iv:4', ok: false, ms: 1000 }], [['iv:4', 'iv:3']], 0, '2026-12-09', NOW + 86400));   // … while A keeps going
  var m1 = M.merge(A, B), m2 = M.merge(B, A);
  ok(M.same(m1, m2), 'merge is commutative');
  ok(M.same(M.merge(m1, m1), m1), 'idempotent');
  ok(M.same(M.merge(M.merge(m1, A), B), m1), 'associative with stale copies');
  var T = M.totals(m1);
  eq(T.i['iv:4'].n, 7 + 3); eq(T.i['iv:4'].c, 5 + 2);
  eq(T.x.iv['4>3'], 2 + 1);
  eq(T.d, { '2026-12-08': 5 + 3, '2026-12-09': 2 });
  eq(T.i['iv:4'].run, 0, 'the run comes from the most recent answer (A, a miss)');
  eq(m1.dev.deva.i['iv:4'][0], 7, 'the newer copy of A wins');
  eq(T.b, 5);
  // a stale copy never lowers anything
  var stale = M.normData(JSON.parse(JSON.stringify(B)));
  ok(M.same(M.merge(m1, stale), m1));
});
test('progress: reset drops older entries everywhere', function () {
  var A = M.emptyData();
  M.record(A, 'deva', rec([{ k: 'ch:maj', ok: true, ms: 800 }]));
  var B = M.normData(JSON.parse(JSON.stringify(A)));
  M.record(B, 'devb', rec([{ k: 'ch:min', ok: true, ms: 800 }]));
  var R = M.reset(A, NOW + 100);
  eq(R.r, NOW + 100); eq(R.dev, {});
  var m = M.merge(R, B);
  eq(m.dev, {}, 'pre-reset entries are gone');
  M.record(m, 'devb', rec([{ k: 'ch:min', ok: false, ms: 800 }], [], 0, DAY, NOW + 200));
  eq(m.dev.devb.e, NOW + 100);
  var m2 = M.merge(m, B);
  eq(M.totals(m2).i['ch:min'].n, 1, 'an old copy cannot bring counts back');
  ok(!m2.dev.deva);
});
test('progress: normalize junk, cap devices, trim old days', function () {
  eq(M.normData(null), M.emptyData()); eq(M.normData('x'), M.emptyData());
  var j = M.normData({ r: -5, dev: { 'BAD ID': {}, okdev: { e: 0, i: { 'iv:4': [3, 9, -1, 'x', 7], 'zz': [1, 1, 1, 1, 1], 'iv:5': [0, 0, 0, 0, 0] }, x: { iv: { '4>5': 2, bad: 3 }, LONG: {} }, d: { '2026-12-01': 2, nope: 1 }, p: { iv: { 1: 1, x: 2 } }, b: 'q', s: 2.7 } } });
  eq(j.r, 0);
  eq(Object.keys(j.dev), ['okdev']);
  eq(j.dev.okdev.i, { 'iv:4': [3, 3, 0, 0, 3] });
  eq(j.dev.okdev.x, { iv: { '4>5': 2 } }); eq(j.dev.okdev.d, { '2026-12-01': 2 }); eq(j.dev.okdev.p, { iv: { 1: 1 } });
  eq(j.dev.okdev.b, 0); eq(j.dev.okdev.s, 2);
  var many = { r: 0, dev: {} };
  for (var i = 0; i < 30; i++) many.dev['dev' + (100 + i)] = { e: 0, i: { 'iv:4': [1, 1, 1, 1, 1] }, u: i };
  var c = M.normData(many);
  eq(Object.keys(c.dev).length, 24); ok(c.dev.dev129 && !c.dev.dev100, 'keeps the most recently updated');
  var d = M.emptyData();
  M.record(d, 'deva', rec([{ k: 'iv:4', ok: true }], [], 1, '2025-01-01'));
  M.record(d, 'deva', rec([{ k: 'iv:4', ok: true }], [], 1, DAY));
  eq(Object.keys(d.dev.deva.d), [DAY], 'days older than ~13 months are trimmed');
  // round trip through JSON
  ok(M.same(M.normData(JSON.parse(JSON.stringify(d))), d));
});
test('progress: streaks, day series, confusion matrix', function () {
  var days = { '2026-12-08': 4, '2026-12-07': 10, '2026-12-06': 1, '2026-12-04': 3, '2026-11-01': 2, '2026-11-02': 2, '2026-11-03': 2, '2026-11-04': 2 };
  eq(M.streak(days, '2026-12-08'), { cur: 3, best: 4, today: 4 });
  eq(M.streak(days, '2026-12-09').cur, 3, 'today pending does not break it');
  eq(M.streak(days, '2026-12-10').cur, 0);
  eq(M.streak({}, DAY), { cur: 0, best: 0, today: 0 });
  var s = M.daySeries(days, '2026-12-08', 5);
  eq(s.map(function (x) { return x.n; }), [3, 0, 1, 10, 4]); eq(s[0].k, '2026-12-04');
  eq(M.addDays('2026-12-31', 1), '2027-01-01'); eq(M.addDays('2028-03-01', -1), '2028-02-29');
  eq(M.dayKey(new Date(2026, 0, 5)), '2026-01-05');
  var T = { i: { 'iv:4': { n: 10, c: 7 }, 'iv:5': { n: 5, c: 5 } }, x: { iv: { '4>5': 2, '4>3': 1 } } };
  var cm = M.confusionMatrix(T, 'iv');
  eq(cm.keys, ['iv:3', 'iv:4', 'iv:5']); eq(cm.m['iv:4'], { 'iv:4': 7, 'iv:5': 2, 'iv:3': 1 }); eq(cm.max, 7);
  eq(M.topConfusions(T, 'iv', 1), [{ a: 'iv:4', b: 'iv:5', n: 2 }]);
});

// ---- pitch detection --------------------------------------------------------------------------
function synth(hz, sr, n, opts) {
  opts = opts || {};
  var b = new Float32Array(n), r = M.rng(opts.seed || 1), ph = opts.phase || 0.3;
  for (var i = 0; i < n; i++) {
    var t = i / sr, x = 0;
    if (opts.saw) { for (var h = 1; h <= 12 && h * hz < sr / 2; h++) x += Math.sin(2 * Math.PI * h * hz * t + ph * h) / h; x *= 0.4; }
    else if (opts.weakFund) x = 0.15 * Math.sin(2 * Math.PI * hz * t) + 0.6 * Math.sin(2 * Math.PI * 2 * hz * t + 1) + 0.4 * Math.sin(2 * Math.PI * 3 * hz * t + 2);
    else x = 0.5 * Math.sin(2 * Math.PI * hz * t + ph);
    if (opts.noise) x += (r() * 2 - 1) * opts.noise;
    b[i] = x * (opts.amp || 1);
  }
  return b;
}
function cents(a, b) { return 1200 * Math.log(a / b) / Math.LN2; }
test('pitch: YIN finds sine pitches within a couple of cents', function () {
  [44100, 48000].forEach(function (sr) {
    [65.41, 82.41, 110, 146.83, 196, 220, 261.63, 329.63, 440, 523.25, 659.26, 880, 1046.5].forEach(function (hz) {
      var r = M.yin(synth(hz, sr, 2048), sr, { minHz: 60, maxHz: 1200 });
      ok(r, sr + ' ' + hz);
      ok(Math.abs(cents(r.hz, hz)) < 2.5, sr + ' ' + hz + ' → ' + r.hz.toFixed(3) + ' (' + cents(r.hz, hz).toFixed(2) + '¢)');
      ok(r.p > 0.9);
    });
  });
});
test('pitch: rich, noisy and weak-fundamental tones; off-pitch detection; silence', function () {
  var sr = 48000;
  [98, 155.56, 233.08, 392, 587.33].forEach(function (hz) {
    var r = M.yin(synth(hz, sr, 2048, { saw: true }), sr);
    ok(r && Math.abs(cents(r.hz, hz)) < 3, 'saw ' + hz + ' → ' + (r && r.hz));
    for (var sd = 1; sd <= 6; sd++) {
      r = M.yin(synth(hz, sr, 2048, { noise: 0.03, seed: sd * 13 + (hz | 0) }), sr);          // ~26 dB SNR
      ok(r && Math.abs(cents(r.hz, hz)) < 4, 'noisy ' + hz + ' → ' + (r && r.hz));
      r = M.yin(synth(hz, sr, 4096, { noise: 0.08, seed: sd * 7 + (hz | 0) }), sr);           // ~18 dB SNR, a longer frame
      ok(r && Math.abs(cents(r.hz, hz)) < 10, 'very noisy ' + hz + ' → ' + (r && r.hz));
    }
    r = M.yin(synth(hz, sr, 2048, { weakFund: true }), sr);
    ok(r && Math.abs(cents(r.hz, hz)) < 3, 'weak fundamental ' + hz + ' → ' + (r && r.hz) + ' (no octave error)');
  });
  // a sung A3 that is 30 cents sharp reads as A3 +30
  var hz = 220 * Math.pow(2, 30 / 1200), r = M.yin(synth(hz, sr, 2048), sr), info = M.pitchInfo(r.hz);
  eq(info.midi, 57); eq(info.name, 'A3'); ok(Math.abs(info.cents - 30) < 2, info.cents);
  ok(Math.abs(M.centsBetween(r.hz, 57) - 30) < 2);
  eq(M.pitchInfo(440 * Math.pow(2, -45 / 1200)).cents, -45);
  eq(M.yin(new Float32Array(2048), sr), null, 'silence');
  eq(M.yin(synth(220, sr, 2048, { amp: 0.004 }), sr), null, 'too quiet');
  var noise = new Float32Array(2048), rr = M.rng(4);
  for (var i = 0; i < noise.length; i++) noise[i] = rr() * 2 - 1;
  eq(M.yin(noise, sr), null, 'white noise is unpitched');
});

console.log('eartrainer: ' + (process.exitCode ? 'FAILED' : 'ok') + ' — ' + passed + ' tests, ' + checks + ' checks');
