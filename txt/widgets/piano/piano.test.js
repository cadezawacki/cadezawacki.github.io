/* Unit tests for the Piano & Synth widget's pure core: note / frequency / key mapping,
 * keyboard layout + hit testing, scales and chords, envelopes, voice allocation and
 * stealing, the recorder and quantizer, the ```melody text format (parse / serialize
 * round trips, blocks in a note), the MIDI file writer (parsed back here), the WAV
 * header, the generated reverb impulse and the Karplus–Strong string.
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/piano/piano.test.js */
'use strict';
var assert = require('assert');
var C = require('./piano.js');

var passed = 0, checks = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
function eq(a, b, m) { checks++; assert.strictEqual(a, b, m); }
function deq(a, b, m) { checks++; assert.deepStrictEqual(a, b, m); }
function ok(v, m) { checks++; assert.ok(v, m); }
function near(a, b, tol, m) { checks++; assert.ok(Math.abs(a - b) <= tol, (m || '') + ' expected ' + b + ' ± ' + tol + ', got ' + a); }
function N(n, t, d, v) { return { n: n, t: t, d: d, v: v == null ? 80 : v }; }
function phrase(notes, extra) {
  var p = { title: '', bpm: 96, voice: 'piano', ts: [4, 4], notes: notes };
  for (var k in extra || {}) p[k] = extra[k];
  return C.normPhrase(p);
}
function notesKey(p) { return p.notes.map(function (x) { return [x.n, x.t, x.d, x.v].join(':'); }).join(' '); }
function roundTrip(p) { return C.parse(C.serialize(p)).phrase; }

// ---- pitch ------------------------------------------------------------------------------
test('note names ↔ MIDI numbers', function () {
  eq(C.parseNote('C4'), 60); eq(C.parseNote('A4'), 69); eq(C.parseNote('A0'), 21); eq(C.parseNote('C8'), 108);
  eq(C.parseNote('C-1'), 0); eq(C.parseNote('G9'), 127); ok(isNaN(C.parseNote('G#9')), 'above 127');
  eq(C.parseNote('C#4'), 61); eq(C.parseNote('Db4'), 61); eq(C.parseNote('c#4'), 61); eq(C.parseNote('db4'), 61);
  eq(C.parseNote('Bb3'), 58); eq(C.parseNote('bb3'), 58); eq(C.parseNote('b3'), 59); eq(C.parseNote('Cb4'), 59);
  eq(C.parseNote('B#3'), 60); eq(C.parseNote('E♭4'), 63); eq(C.parseNote('F♯2'), 42); eq(C.parseNote('F##4'), 67); eq(C.parseNote('Ebb4'), 62);
  ['', 'H4', 'C', 'C44', '4C', 'C#', null, undefined, 'r'].forEach(function (s) { ok(isNaN(C.parseNote(s)), String(s)); });
  eq(C.noteName(60), 'C4'); eq(C.noteName(61), 'C#4'); eq(C.noteName(63), 'Eb4'); eq(C.noteName(70), 'Bb4'); eq(C.noteName(21), 'A0');
  eq(C.noteName(61, 'flat'), 'Db4'); eq(C.noteName(63, 'sharp'), 'D#4'); eq(C.noteName(0), 'C-1'); eq(C.noteName(127), 'G9');
  for (var m = 0; m <= 127; m++) { eq(C.parseNote(C.noteName(m)), m); eq(C.parseNote(C.noteName(m, 'flat')), m); eq(C.parseNote(C.noteName(m, 'sharp')), m); }
  eq(C.isBlack(61), true); eq(C.isBlack(60), false); eq(C.isBlack(70), true); eq(C.isBlack(71), false); eq(C.octaveOf(59), 3);
});
test('frequencies (A4 = 440 Hz, equal temperament)', function () {
  near(C.freq(69), 440, 1e-9); near(C.freq(81), 880, 1e-9); near(C.freq(57), 220, 1e-9);
  near(C.freq(60), 261.6256, 1e-4); near(C.freq(21), 27.5, 1e-9); near(C.freq(108), 4186.009, 1e-3);
  near(C.freq(69, 432), 432, 1e-9);
  for (var m = 0; m < 128; m += 7) near(C.midiOf(C.freq(m)), m, 1e-9, 'midiOf ' + m);
  near(C.freq(61) / C.freq(60), Math.pow(2, 1 / 12), 1e-12);
});

// ---- computer keyboard -----------------------------------------------------------------
test('computer keys map two piano rows', function () {
  eq(C.codeOffset('KeyZ'), 0); eq(C.codeOffset('KeyS'), 1); eq(C.codeOffset('KeyX'), 2); eq(C.codeOffset('KeyC'), 4);
  eq(C.codeOffset('KeyV'), 5); eq(C.codeOffset('KeyM'), 11); eq(C.codeOffset('Comma'), 12); eq(C.codeOffset('Slash'), 16);
  eq(C.codeOffset('KeyQ'), 12); eq(C.codeOffset('Digit2'), 13); eq(C.codeOffset('KeyE'), 16); eq(C.codeOffset('KeyR'), 17);
  eq(C.codeOffset('KeyU'), 23); eq(C.codeOffset('KeyI'), 24); eq(C.codeOffset('BracketRight'), 31);
  eq(C.codeOffset('KeyA'), -1); eq(C.codeOffset('Digit1'), -1); eq(C.codeOffset('Digit4'), -1); eq(C.codeOffset('Space'), -1); eq(C.codeOffset('toString'), -1);
  // black keys sit on the number / home row, white keys on the letter rows
  Object.keys(C.KEYMAP).forEach(function (code) {
    var off = C.KEYMAP[code], black = C.isBlack(60 + off);
    ok(black === /^(KeyS|KeyD|KeyG|KeyH|KeyJ|KeyL|Semicolon|Digit\d|Equal)$/.test(code), code);
  });
  eq(C.codeLabel('KeyZ'), 'Z'); eq(C.codeLabel('Digit2'), '2'); eq(C.codeLabel('Comma'), ','); eq(C.codeLabel('BracketLeft'), '['); eq(C.codeLabel('Nope'), '');
  eq(C.codeFor(0, 1, 0), 'KeyZ'); eq(C.codeFor(12, 1, 0), 'KeyQ'); eq(C.codeFor(14, 1, 0), 'KeyW'); eq(C.codeFor(13, 1, 0), 'Digit2');
  eq(C.codeFor(12, 2, 0), 'Comma'); eq(C.codeFor(12, 2, 1), 'KeyQ'); eq(C.codeFor(24, 2, 1), 'KeyI'); eq(C.codeFor(40, 1, 0), '');
  // every mapped offset gets a label on some row
  for (var o = 0; o <= 31; o++) ok(C.codeFor(o, 1, 0), 'offset ' + o);
});

// ---- keyboard layout --------------------------------------------------------------------
test('layout: one row, white / black keys, hit testing', function () {
  var lay = C.layout({ lo: 48, octaves: 2, rows: 1, width: 750, height: 200 });
  var whites = lay.keys.filter(function (k) { return !k.black; }), blacks = lay.keys.filter(function (k) { return k.black; });
  eq(whites.length, 15); eq(blacks.length, 10); eq(lay.keys.length, 25); eq(lay.hi, 72); near(lay.whiteW, 50, 1e-9);
  eq(whites[0].m, 48); eq(whites[14].m, 72); near(whites[14].x + whites[14].w, 750, 1e-9);
  blacks.forEach(function (k) { ok(k.x > 0 && k.x + k.w < 750, 'inside'); near(k.h, 124, 1e-9); near(k.w, 30, 1e-9); });
  var cs = blacks.filter(function (k) { return k.m === 49; })[0];
  ok(cs.x < 50 && cs.x + cs.w > 50, 'C# straddles the C|D boundary');
  ok(cs.x + cs.w / 2 < 50, 'C# leans left');
  var ds = blacks.filter(function (k) { return k.m === 51; })[0];
  ok(ds.x + ds.w / 2 > 100, 'D# leans right');
  // black keys win where they overlap white keys; below them it's white
  eq(C.keyAt(lay, 48, 50).m, 49); eq(C.keyAt(lay, 48, 150).m, 48); eq(C.keyAt(lay, 10, 10).m, 48);
  eq(C.keyAt(lay, 749, 199).m, 72); eq(C.keyAt(lay, 760, 50), null); eq(C.keyAt(lay, 10, 210), null); eq(C.keyAt(lay, -1, 10), null);
  // every key's centre hits itself
  lay.keys.forEach(function (k) { eq(C.keyAt(lay, k.x + k.w / 2, k.y + Math.min(k.h, lay.rowH * 0.6) / 2).m, k.m); });
  // velocity grows toward the front of the key
  var w0 = whites[0];
  ok(C.velAt(w0, 0) < C.velAt(w0, 100) && C.velAt(w0, 100) < C.velAt(w0, 199), 'velocity rises');
  near(C.velAt(w0, 200), 1, 1e-9); ok(C.velAt(w0, -50) >= 0.08);
});
test('layout: two rows (lower range at the bottom), octave fitting', function () {
  var lay = C.layout({ lo: 48, octaves: 2, rows: 2, width: 400, height: 300, gap: 10 });
  eq(lay.rows, 2); eq(lay.per, 1); eq(lay.hi, 72); near(lay.rowH, 145, 1e-9);
  var r0 = lay.keys.filter(function (k) { return k.row === 0; }), r1 = lay.keys.filter(function (k) { return k.row === 1; });
  eq(r0.length, 13); eq(r1.length, 13);
  eq(r0[0].m, 48); eq(r1[0].m, 60);
  ok(r0[0].y > r1[0].y, 'row 0 below row 1'); near(r0[0].y, 155, 1e-9); near(r1[0].y, 0, 1e-9);
  eq(C.keyAt(lay, 5, 290).m, 48); eq(C.keyAt(lay, 5, 140).m, 60); eq(C.keyAt(lay, 5, 150), null, 'the gap');
  // C4 appears on both rows
  eq(lay.keys.filter(function (k) { return k.m === 60; }).length, 2);
  deq(C.rowsFor(3, 2), { rows: 2, per: 2 }); deq(C.rowsFor(4, 1), { rows: 1, per: 4 }); deq(C.rowsFor(2, 0), { rows: 1, per: 2 });
  eq(C.autoOctaves(375, 24), 2); eq(C.autoOctaves(700, 24), 4); eq(C.autoOctaves(560, 24), 3); eq(C.autoOctaves(100, 24), 2); eq(C.autoOctaves(5000, 24), 4);
  eq(C.whiteIndex(21), 0); eq(C.whiteIndex(23), 1); eq(C.whiteIndex(24), 2); eq(C.whiteIndex(108), 51); eq(C.whiteIndex(60), 23);
});

// ---- scales & chords ---------------------------------------------------------------------
test('scales', function () {
  function pcs(root, id) { var s = C.scaleSet(root, id), out = []; s.forEach(function (b, i) { if (b) out.push(i); }); return out; }
  deq(pcs(0, 'major'), [0, 2, 4, 5, 7, 9, 11]);
  deq(pcs(9, 'minor'), [0, 2, 4, 5, 7, 9, 11], 'A minor = C major notes');
  deq(pcs(2, 'dorian'), [0, 2, 4, 5, 7, 9, 11]);
  deq(pcs(7, 'major'), [0, 2, 4, 6, 7, 9, 11]);
  deq(pcs(9, 'harmonic'), [0, 2, 4, 5, 7, 8, 9, 11].filter(function (p) { return p !== 7; }));
  deq(pcs(0, 'pentmaj'), [0, 2, 4, 7, 9]); deq(pcs(9, 'pentmin'), [0, 2, 4, 7, 9]);
  deq(pcs(0, 'blues'), [0, 3, 5, 6, 7, 10]); eq(pcs(5, 'chromatic').length, 12); deq(pcs(1, 'whole'), [1, 3, 5, 7, 9, 11]);
  deq(pcs(0, 'nope'), []);
  C.SCALES.forEach(function (s) { eq(s.steps[0], 0); ok(s.steps.every(function (x, i) { return i === 0 || x > s.steps[i - 1]; }), s.id); });
  eq(C.spelling(5, 'major'), 'flat'); eq(C.spelling(10, 'major'), 'flat'); eq(C.spelling(2, 'minor'), 'flat', 'D minor ~ F major');
  eq(C.spelling(7, 'major'), 'sharp'); eq(C.spelling(4, 'minor'), 'sharp'); eq(C.spelling(0, 'major'), 'mixed'); eq(C.spelling(9, 'minor'), 'mixed');
  eq(C.spelling(0, 'whole'), 'sharp'); eq(C.spelling(0, 'off'), 'mixed');
});
test('chord mode: chord types, inversions, diatonic chords', function () {
  deq(C.chordNotes(60, 'maj', 0), [60, 64, 67]); deq(C.chordNotes(60, 'min', 0), [60, 63, 67]);
  deq(C.chordNotes(60, 'maj7', 0), [60, 64, 67, 71]); deq(C.chordNotes(62, 'm7', 0), [62, 65, 69, 72]);
  deq(C.chordNotes(60, 'maj', 1), [64, 67, 72]); deq(C.chordNotes(60, 'maj', 2), [67, 72, 76]);
  deq(C.chordNotes(60, 'maj', 5), [67, 72, 76], 'inversion clamps'); deq(C.chordNotes(60, '7', 3), [70, 72, 76, 79]);
  deq(C.chordNotes(60, 'oct', 0), [60, 72]); deq(C.chordNotes(60, 'oct', 2), [60, 72]); deq(C.chordNotes(60, 'off', 0), [60]);
  deq(C.chordNotes(60, '9', 0), [60, 64, 67, 70, 74]); deq(C.chordNotes(122, 'maj', 0), [122, 126], 'above 127 dropped');
  // diatonic triads in C major: I ii iii IV V vi vii°
  var names = [60, 62, 64, 65, 67, 69, 71].map(function (m) { return C.detectChord(C.chordNotes(m, 'dia3', 0, 0, 'major')).name; });
  deq(names, ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
  var sev = [60, 62, 67, 71].map(function (m) { return C.detectChord(C.chordNotes(m, 'dia7', 0, 0, 'major')).name; });
  deq(sev, ['Cmaj7', 'Dm7', 'G7', 'Bm7♭5']);
  deq(C.chordNotes(61, 'dia3', 0, 0, 'major'), [61], 'not in the scale → one note');
  deq(C.chordNotes(69, 'dia3', 0, 9, 'minor'), [69, 72, 76], 'A minor i');
  deq(C.chordNotes(76, 'dia3', 0, 9, 'harmonic'), [76, 80, 83], 'harmonic minor V is major');
  deq(C.diatonic(71, 0, 'major', 3), [71, 74, 77]);
  ok(C.isChordMode('maj7') && C.isChordMode('dia3') && C.isChordMode('oct') && !C.isChordMode('off') && !C.isChordMode('xyz'));
});
test('chord detection and the held-notes readout', function () {
  function name(ms) { var c = C.detectChord(ms); return c ? c.name : null; }
  eq(name([60, 64, 67]), 'C'); eq(name([64, 67, 72]), 'C/E'); eq(name([67, 72, 76]), 'C/G');
  eq(name([57, 60, 64]), 'Am'); eq(name([60, 64, 67, 71]), 'Cmaj7'); eq(name([67, 71, 74, 77]), 'G7');
  eq(name([62, 65, 69, 72]), 'Dm7'); eq(name([59, 62, 65, 69]), 'Bm7♭5'); eq(name([60, 63, 66, 69]), 'Cdim7');
  eq(name([60, 64, 68]), 'Caug'); eq(name([60, 62, 67]), 'Csus2'); eq(name([60, 65, 67]), 'Csus4');
  eq(name([48, 60, 64, 67, 76]), 'C', 'doublings'); eq(name([60, 64, 67, 74]), 'Cadd9'); eq(name([60, 64, 67, 70, 74]), 'C9');
  eq(name([61, 65, 68]), 'C#'); eq(C.detectChord([61, 65, 68], 'flat').name, 'Db'); eq(name([70, 74, 77]), 'Bb');
  eq(name([60]), null); eq(name([60, 72]), null); eq(name([60, 61, 62]), null); eq(name([]), null);
  var d = C.describe([60]); eq(d.title, 'C4'); eq(d.detail, '261.6 Hz');
  d = C.describe([60, 67]); eq(d.title, 'Perfect 5th'); eq(d.detail, 'C4 G4');
  eq(C.describe([60, 63]).title, 'Minor 3rd'); eq(C.describe([60, 72]).title, 'Octave'); eq(C.describe([60, 84]).title, '2 octaves');
  eq(C.describe([60, 76]).title, 'Major 3rd (+1 oct)'); eq(C.describe([60, 66]).title, 'Tritone');
  eq(C.describe([67, 64, 60]).title, 'C'); eq(C.describe([60, 64, 67]).detail, 'C4 E4 G4');
  eq(C.describe([48, 55, 60]).title, 'C power chord'); eq(C.describe([]).title, '');
  eq(C.describe([60, 61, 62]).title, ''); eq(C.describe([60, 61, 62]).detail, 'C4 C#4 D4');
});

// ---- envelope ----------------------------------------------------------------------------
test('analytic envelope', function () {
  var e = { a: 0.01, d: 0.4, s: 0.5, peak: 0.8 };
  eq(C.envAt(e, 0), 0); eq(C.envAt(e, -1), 0); near(C.envAt(e, 0.005), 0.4, 1e-12); near(C.envAt(e, 0.01), 0.8, 1e-12);
  near(C.envAt(e, 0.01 + 0.1), 0.4 + 0.4 * Math.exp(-1), 1e-12, 'one time constant (d/4)');
  near(C.envAt(e, 50), 0.4, 1e-9); ok(C.envAt(e, 0.2) > C.envAt(e, 0.3));
  var p = { a: 0.002, d: 3, s: 0, peak: 1 };
  ok(C.envAt(p, 3) < 0.02 && C.envAt(p, 3) > 0, 'struck voices fade toward 0');
  near(C.envAt({ a: 0, d: 1, s: 1, peak: 1 }, 0.0005), 0.5, 1e-12, 'attack never shorter than 1 ms');
});

// ---- voice allocation ----------------------------------------------------------------------
test('allocator: polyphony, retrigger, stealing order', function () {
  var A = new C.Allocator(3);
  var a = A.on('u60', 0), b = A.on('u64', 0.1), c = A.on('u67', 0.2);
  deq([a.stolen, b.stolen, c.stolen], [[], [], []]); eq(A.count(), 3);
  var d = A.on('u72', 0.3);
  deq(d.stolen, [a.id], 'full: oldest held voice goes'); eq(A.count(), 3); eq(A.state(a.id), null);
  eq(A.off('u64', 0.4, false), b.id); eq(A.state(b.id), 'rel');
  var e = A.on('u76', 0.5);
  deq(e.stolen, [b.id], 'a releasing voice goes before held ones');
  // two releasing voices: the one released first goes
  A.off('u67', 0.6, false); A.off('u72', 0.55, false);
  var f = A.on('u79', 0.7);
  deq(f.stolen, [d.id]);
  // re-striking a key replaces its voice even with room to spare
  var B = new C.Allocator(8), x = B.on('u60', 0), y = B.on('u60', 0.1);
  deq(y.stolen, [x.id]); eq(B.count(), 1); ok(y.id > x.id);
  B.off('u60', 0.2, false); var z = B.on('u60', 0.3);
  deq(z.stolen, [y.id], 'a releasing voice of the same key too');
  eq(B.off('nope', 0, false), null); eq(B.off('u60', 0.4, false), z.id); eq(B.off('u60', 0.5, false), null, 'second key-up is a no-op');
  eq(new C.Allocator(0).max, 1);
});
test('allocator: sustain pedal, end times, reaping', function () {
  var A = new C.Allocator(4);
  var a = A.on('u60', 0), b = A.on('u64', 0);
  eq(A.off('u60', 1, true), null, 'the pedal holds it'); eq(A.state(a.id), 'sus');
  var c = A.on('u67', 1.5), d = A.on('u69', 1.6);
  var e = A.on('u71', 1.7);
  deq(e.stolen, [a.id], 'pedal-held before key-held');
  A.off('u64', 2, true);
  deq(A.pedalUp(3), [b.id]); eq(A.state(b.id), 'rel'); deq(A.pedalUp(4), []);
  A.setEnd(b.id, 3.4); A.setEnd(c.id, 10);
  deq(A.reap(3.39), []); deq(A.reap(3.4), [b.id]); eq(A.count(), 3);
  ok(A.release(c.id, 5)); eq(A.state(c.id), 'rel'); eq(A.release(999, 5), false);
  deq(A.reap(20), [c.id]); deq(A.ids(), [d.id, e.id]);
  // a held voice whose sound has died away (struck voices) is reaped too; key-up then is a no-op
  var B = new C.Allocator(2), p = B.on('u40', 0);
  B.setEnd(p.id, 2); deq(B.reap(2), [p.id]); eq(B.off('u40', 3, false), null);
});

// ---- recorder, phrases, quantize -------------------------------------------------------------
test('recorder → phrase', function () {
  var R = new C.Recorder();
  R.on(60, 100, 10.0); R.on(64, 90, 10.5); R.off(60, 10.625); R.off(64, 11.0);
  R.on(67, 80, 11.25); R.on(67, 70, 11.5); // re-strike closes the first one
  eq(R.count(), 4); ok(R.isOpen(67));
  var notes = R.end(12);
  deq(notes.map(function (x) { return [x.n, x.s, x.e, x.v]; }), [[60, 10, 10.625, 100], [64, 10.5, 11, 90], [67, 11.25, 11.5, 70 + 10], [67, 11.5, 12, 70]]);
  eq(R.first, 10);
  // 120 bpm: a beat is 0.5 s = 96 ticks
  var p = C.toPhrase(notes, { bpm: 120, t0: 10, voice: 'epiano', ts: [4, 4], res: 6 });
  eq(p.voice, 'epiano'); eq(p.bpm, 120);
  deq(p.notes.map(function (x) { return [x.n, x.t, x.d]; }), [[60, 0, 120], [64, 96, 96], [67, 240, 48], [67, 288, 96]]);
  eq(p.len, 384, 'rounded up to the next beat'); eq(C.phraseSecs(p), 2);
  var q = C.toPhrase(notes, { bpm: 120, t0: 10, barAlign: true, ts: [3, 4] });
  eq(q.len, 576, 'rounded up to whole bars of 3/4');
  // early first note clamps to 0; very short notes get the minimum length
  var r = C.toPhrase([{ n: 60, s: 9.99, e: 9.995, v: 64 }], { bpm: 120, t0: 10 });
  deq(r.notes, [N(60, 0, 6, 64)]); eq(r.len, 96);
  var s = C.toPhrase([], { bpm: 96, t0: 0 }); eq(s.notes.length, 0); eq(s.len, 96);
});
test('phrase normalizing: junk, overlaps, limits', function () {
  var p = C.normPhrase({ bpm: 1000, voice: 'kazoo', ts: [4, 3], title: 'A\ntitle  ', notes: [N(60, 0, 96), N(60, 0, 48, 120), N(60, 48, 96), { n: 200, t: 0, d: 1 }, { n: 60, t: -5, d: 1 }, 'x', null, { n: 61, t: 0, d: 0 }], len: 10 });
  eq(p.bpm, 300); eq(p.voice, 'piano'); deq(p.ts, [4, 4]); eq(p.title, 'A title');
  deq(p.notes, [N(60, 0, 48, 120), N(60, 48, 96)], 'same start merged, overlap cut');
  eq(p.len, 144, 'len grows to cover the notes');
  deq(C.normPhrase(null), C.emptyPhrase()); deq(C.normPhrase({ notes: 'x' }).notes, []);
  eq(C.normPhrase({ db: '888000000', voice: 'organ' }).db, '888000000'); eq(C.normPhrase({ db: '999' }).db, '');
  var many = []; for (var i = 0; i < 6000; i++) many.push(N(60 + (i % 12), i * 10, 5));
  eq(C.normPhrase({ notes: many }).notes.length, C.MAX_NOTES);
  eq(C.barTicks([4, 4]), 384); eq(C.barTicks([3, 4]), 288); eq(C.barTicks([6, 8]), 288); eq(C.beatTicks([6, 8]), 48); eq(C.beatTicks([2, 2]), 192);
});
test('quantizer', function () {
  var p = phrase([N(60, 5, 40), N(62, 47, 50), N(64, 100, 3), N(65, 190, 100)]);
  var q = C.quantize(p, 24, 1);
  deq(q.notes.map(function (x) { return [x.n, x.t, x.d]; }), [[60, 0, 48], [62, 48, 48], [64, 96, 24], [65, 192, 96]]);
  q.notes.forEach(function (x) { eq(x.t % 24, 0); eq(x.d % 24, 0); });
  var h = C.quantize(p, 24, 0.5);
  deq(h.notes.map(function (x) { return x.t; }), [3, 48, 98, 191], 'half strength moves halfway');
  deq(C.quantize(p, 24, 0).notes, p.notes, 'zero strength changes nothing');
  // collisions after snapping: same pitch, same slot → one note
  var c = C.quantize(phrase([N(60, 0, 20), N(60, 10, 20)]), 48, 1);
  deq(c.notes, [N(60, 0, 48)]);
  // triplet grid
  var t = C.quantize(phrase([N(60, 30, 30), N(60, 66, 30)]), 32, 1);
  deq(t.notes.map(function (x) { return x.t; }), [32, 64]);
  // the input is untouched; len grows to whole bars when needed
  eq(p.notes[0].t, 5);
  var g = C.quantize(phrase([N(60, 370, 20)], { len: 384 }), 48, 1); eq(g.len, 768);
});
test('overdub wraps into the loop', function () {
  var p = phrase([N(60, 0, 96)], { len: 384 });
  var q = C.overdub(p, [N(64, 96, 96, 90), N(67, 384 + 48, 48, 70), N(72, 360, 96, 100), N(60, 768, 48, 60)]);
  deq(q.notes, [N(60, 0, 96, 80), N(67, 48, 48, 70), N(64, 96, 96, 90), N(72, 360, 24, 100)], 'the wrapped C4 lands on the old one: merged');
  eq(q.len, 384);
  deq(C.overdub(phrase([]), [N(60, 0, 10)]).notes, [], 'no loop length, nothing to wrap into');
  deq(C.transposePhrase(p, 12).notes, [N(72, 0, 96)]); deq(C.transposePhrase(p, 80).notes, []);
});

// ---- the ```melody format --------------------------------------------------------------------
test('durations: text ↔ ticks', function () {
  eq(C.durTicks('4'), 96); eq(C.durTicks('1'), 384); eq(C.durTicks('8'), 48); eq(C.durTicks('64'), 6); eq(C.durTicks('2.'), 288);
  eq(C.durTicks('4..'), 168); eq(C.durTicks('8t'), 32); eq(C.durTicks('4t'), 64); eq(C.durTicks('2~8'), 240); eq(C.durTicks('1~1~4'), 864);
  ['', '3', '4x', '~', '4~', '.4', 't', '128', '4...', '4tt'].forEach(function (s) { ok(isNaN(C.durTicks(s)), s); });
  eq(C.durText(96), '4'); eq(C.durText(144), '4.'); eq(C.durText(240), '2~8'); eq(C.durText(32), '8t'); eq(C.durText(60), '8~32');
  eq(C.durText(384 * 5), '1.~1.~1~1'); eq(C.durText(576), '1.'); eq(C.durText(2), '64t', 'minimum'); eq(C.durText(95), '4', 'odd rounds to even');
  for (var n = 4; n <= 2400; n += 2) eq(C.durTicks(C.durText(n)), n, 'ticks ' + n);
  // the fewest tokens, and no triplets when straight values do it
  eq(C.durText(18), '32.'); eq(C.durText(42), '16.~64'); eq(C.durText(108), '4~32');
});
test('melody: serialize a simple tune', function () {
  var p = phrase([N(64, 0, 48), N(62, 48, 48), N(60, 96, 48), N(62, 144, 48), N(64, 192, 96), N(64, 288, 96), N(62, 384, 192), N(67, 576, 192)], { title: 'Little tune', bpm: 100 });
  var txt = C.serialize(p);
  eq(txt, 'title: Little tune\ntempo: 100 · voice: piano · time: 4/4\nE4/8 D4 C4 D4 E4/4 E4 | D4/2 G4');
  eq(C.blockText(p), '```melody\n' + txt + '\n```');
  deq(roundTrip(p), p);
});
test('melody: chords, lanes, rests, dynamics, ties, triplets round-trip', function () {
  var cases = [
    phrase([N(60, 0, 384, 96), N(64, 0, 384, 96), N(67, 0, 384, 96), N(72, 0, 96, 64), N(76, 96, 96, 64), N(79, 192, 192, 112)]),
    phrase([N(60, 0, 32), N(62, 32, 32), N(64, 64, 32), N(65, 96, 288)], { ts: [3, 4], voice: 'mallets', bpm: 140 }),
    phrase([N(48, 0, 240), N(55, 240, 144), N(60, 96, 6), N(61, 102, 18)], { len: 768 }),
    phrase([N(60, 0, 96, 16), N(62, 96, 96, 33), N(64, 192, 96, 49), N(65, 288, 96, 64), N(67, 384, 96, 80), N(69, 480, 96, 96), N(71, 576, 96, 112), N(72, 672, 96, 127)]),
    phrase([N(36, 0, 1536), N(60, 0, 96), N(64, 0, 192), N(67, 0, 288), N(72, 1200, 336)], { voice: 'organ', db: '886000008', title: 'Long · held' }),
    phrase([], { len: 384 }),
    phrase([N(21, 0, 96), N(108, 96, 96), N(0, 192, 4), N(127, 196, 8)], { ts: [6, 8], voice: 'pluck' })
  ];
  cases.forEach(function (p, i) {
    var back = roundTrip(p);
    eq(notesKey(back), notesKey(p), 'notes, case ' + i);
    eq(back.len, p.len, 'len, case ' + i); eq(back.bpm, p.bpm); eq(back.voice, p.voice); deq(back.ts, p.ts); eq(back.title, p.title); eq(back.db, p.db);
    eq(C.serialize(back), C.serialize(p), 'stable text, case ' + i);
  });
  var t0 = C.serialize(cases[0]);
  ok(/\[C4 E4 G4\]\/1/.test(t0), 'a chord token: ' + t0);
  ok(/^1: /m.test(t0) && /^2: /m.test(t0), 'two lanes');
  ok(/\bmp\b/.test(t0) && /\bf\b/.test(t0) && /\bff\b/.test(t0), 'dynamics');
  ok(/8t/.test(C.serialize(cases[1])), 'triplets'); ok(/time: 3\/4/.test(C.serialize(cases[1])));
  ok(/~/.test(C.serialize(cases[2])), 'ties'); ok(/drawbars: 886000008/.test(C.serialize(cases[4])));
  eq(C.serialize(cases[5]), 'tempo: 96 · voice: piano · time: 4/4\nr/1');
  eq(C.serialize(phrase([])), 'tempo: 96 · voice: piano · time: 4/4');
});
test('melody: long phrases wrap at bar lines and keep lane labels', function () {
  var notes = [];
  for (var i = 0; i < 64; i++) notes.push(N(60 + (i % 8), i * 24, 24));
  for (i = 0; i < 4; i++) notes.push(N(36, i * 384, 384));
  var p = phrase(notes), txt = C.serialize(p), lines = txt.split('\n');
  ok(lines.length > 4, 'wrapped');
  lines.slice(1).forEach(function (l) { ok(/^[12]: /.test(l), 'label on every line: ' + l); ok(l.length < 140); });
  deq(roundTrip(p), p);
});
test('melody: reading what people type', function () {
  var r = C.parse('```melody\ntitle: Ode\ntempo: 120 bpm; voice: Electric piano · time: 3/4\n// a comment\nE4 E4 F4 | G4 G4 F4 | E4/2. |\nmf c4/8 d4 e4/4.~8 r/4\n```');
  deq(r.warnings, []);
  var p = r.phrase;
  eq(p.title, 'Ode'); eq(p.bpm, 120); eq(p.voice, 'epiano'); deq(p.ts, [3, 4]);
  deq(p.notes.map(function (x) { return [x.n, x.t, x.d]; }), [[64, 0, 96], [64, 96, 96], [65, 192, 96], [67, 288, 96], [67, 384, 96], [65, 480, 96], [64, 576, 288], [60, 864, 48], [62, 912, 48], [64, 960, 192]]);
  eq(p.len, 1248);
  // lanes: a label switches, an unlabeled line continues the last lane
  var q = C.parse('1: C4/2 D4\n2: C3/1\nE3/1\n1: E4/1').phrase;
  deq(q.notes.map(function (x) { return [x.n, x.t]; }), [[48, 0], [60, 0], [62, 192], [52, 384], [64, 384]]);
  eq(q.len, 768);
  // chords with commas, unicode accidentals, unknown bits are skipped with a warning
  var s = C.parse('[C4, E♭4 G4]/4 X9 Q [C4 H4]/2 F♯4/zz pp G4');
  deq(s.phrase.notes.map(function (x) { return [x.n, x.t, x.v]; }), [[60, 0, 80], [63, 0, 80], [67, 0, 80], [67, 288, 33]]);
  eq(s.warnings.length, 4);
  ok(/X9/.test(s.warnings[0]) && /Q/.test(s.warnings[1]) && /chord/.test(s.warnings[2]) && /duration/.test(s.warnings[3]), s.warnings.join(' | '));
  var bad = C.parse('tempo: fast\nvoice: kazoo\ntime: 4/5\ndrawbars: 12\n0: C4\n99: C4');
  eq(bad.warnings.length, 6); eq(bad.phrase.bpm, 96); eq(bad.phrase.voice, 'piano');
  eq(C.parse('voice: GUITAR').phrase.voice, 'pluck'); eq(C.parse('bpm: 300000').phrase.bpm, 300);
  deq(C.parse('').phrase, C.emptyPhrase()); deq(C.parse(null).phrase.notes, []);
  eq(C.voiceId('Warm pad'), 'pad'); eq(C.voiceId('rhodes'), 'epiano'); eq(C.voiceId('xyz'), '');
});
test('melody blocks in a note', function () {
  var doc = 'Intro\n```melody\ntempo: 90\nC4 D4\n```\ntext\n```js\n```melody inside code\n```\n~~~melody My riff\nE4/8\n~~~\n```melody\n```\n```melody\nG4';
  var bs = C.findBlocks(doc);
  eq(bs.length, 4);
  eq(bs[0].line, 2); eq(doc.slice(bs[0].from, bs[0].to), '```melody\ntempo: 90\nC4 D4\n```'); eq(doc.slice(bs[0].bodyFrom, bs[0].bodyTo), 'tempo: 90\nC4 D4');
  eq(C.parse(doc.slice(bs[0].bodyFrom, bs[0].bodyTo)).phrase.notes.length, 2);
  eq(bs[1].info, 'My riff'); eq(doc.slice(bs[1].bodyFrom, bs[1].bodyTo), 'E4/8'); eq(bs[1].line, 10);
  eq(doc.slice(bs[2].bodyFrom, bs[2].bodyTo), '', 'empty block'); ok(bs[2].closed);
  eq(bs[3].closed, false); eq(doc.slice(bs[3].bodyFrom, bs[3].bodyTo), 'G4'); eq(bs[3].to, doc.length);
  bs.forEach(function (b, i) { eq(b.index, i); });
  eq(C.findBlocks('no blocks').length, 0); eq(C.findBlocks('').length, 0);
  eq(C.findBlocks('````melody\nC4\n```\n````').length, 1, 'a shorter fence does not close');
  eq(C.findBlocks('```melodyx\nC4\n```').length, 0);
  var one = C.findBlocks('```Melody\nC4\n```')[0]; eq(one.closed, true);
});

// ---- MIDI file ----------------------------------------------------------------------------
function readVlq(b, o) { var v = 0, c; do { c = b[o.i++]; v = v * 128 + (c & 0x7f); } while (c & 0x80); return v; }
function readMidi(b) {
  var o = { i: 0 }, str = function (n) { var s = ''; for (var k = 0; k < n; k++) s += String.fromCharCode(b[o.i++]); return s; };
  var u32 = function () { var v = (b[o.i] << 24 >>> 0) + (b[o.i + 1] << 16) + (b[o.i + 2] << 8) + b[o.i + 3]; o.i += 4; return v; };
  var u16 = function () { var v = (b[o.i] << 8) + b[o.i + 1]; o.i += 2; return v; };
  var out = { tracks: [] };
  assert.strictEqual(str(4), 'MThd'); assert.strictEqual(u32(), 6);
  out.format = u16(); out.ntrks = u16(); out.division = u16();
  for (var t = 0; t < out.ntrks; t++) {
    assert.strictEqual(str(4), 'MTrk');
    var len = u32(), end = o.i + len, now = 0, evs = [], status = 0;
    while (o.i < end) {
      now += readVlq(b, o);
      var s = b[o.i];
      if (s & 0x80) { o.i++; status = s; } else s = status;
      if (s === 0xff) {
        var type = b[o.i++], l = readVlq(b, o), data = Array.prototype.slice.call(b, o.i, o.i + l); o.i += l;
        evs.push({ t: now, meta: type, data: data });
      } else {
        var hi = s & 0xf0, ch = s & 15, d1 = b[o.i++], d2 = (hi === 0xc0 || hi === 0xd0) ? null : b[o.i++];
        evs.push({ t: now, type: hi, ch: ch, d1: d1, d2: d2 });
      }
    }
    assert.strictEqual(o.i, end, 'track length matches');
    out.tracks.push(evs);
  }
  assert.strictEqual(o.i, b.length, 'nothing after the last track');
  return out;
}
test('MIDI: variable-length quantities', function () {
  deq(C.vlq(0), [0]); deq(C.vlq(127), [0x7f]); deq(C.vlq(128), [0x81, 0x00]); deq(C.vlq(8192), [0xc0, 0x00]);
  deq(C.vlq(0x3fff), [0xff, 0x7f]); deq(C.vlq(0x4000), [0x81, 0x80, 0x00]); deq(C.vlq(0x0fffffff), [0xff, 0xff, 0xff, 0x7f]);
  [0, 1, 100, 127, 128, 255, 1000, 16383, 16384, 2097151, 2097152, 99999999].forEach(function (n) { eq(readVlq(C.vlq(n), { i: 0 }), n); });
  deq(C.utf8('Aé€😀'), [0x41, 0xc3, 0xa9, 0xe2, 0x82, 0xac, 0xf0, 0x9f, 0x98, 0x80]);
});
test('MIDI: the writer, read back', function () {
  var p = phrase([N(60, 0, 96, 100), N(64, 96, 96, 90), N(64, 192, 48, 70), N(67, 192, 192, 127)], { title: 'Täst', bpm: 120, voice: 'epiano', ts: [3, 4], len: 576 });
  var f = readMidi(C.writeMidi(p));
  eq(f.format, 0); eq(f.ntrks, 1); eq(f.division, 480);
  var ev = f.tracks[0], metas = ev.filter(function (e) { return e.meta != null; });
  eq(Buffer.from(metas[0].data).toString('utf8'), 'Täst'); eq(metas[0].meta, 3);
  eq(metas[1].meta, 0x51); var us = (metas[1].data[0] << 16) + (metas[1].data[1] << 8) + metas[1].data[2]; eq(us, 500000);
  eq(metas[2].meta, 0x58); deq(metas[2].data, [3, 2, 24, 8]);
  var last = ev[ev.length - 1]; eq(last.meta, 0x2f); eq(last.t, 576 * 5); deq(last.data, []);
  var prog = ev.filter(function (e) { return e.type === 0xc0; }); eq(prog.length, 1); eq(prog[0].d1, 4);
  // rebuild notes from on / off pairs
  var open = {}, notes = [];
  ev.forEach(function (e) {
    if (e.type === 0x90 && e.d2 > 0) { ok(!(e.d1 in open), 'no double note-on'); open[e.d1] = e; }
    else if (e.type === 0x80 || (e.type === 0x90 && e.d2 === 0)) { var o = open[e.d1]; delete open[e.d1]; notes.push(N(e.d1, o.t / 5, (e.t - o.t) / 5, o.d2)); }
  });
  deq(Object.keys(open), []);
  notes.sort(function (a, b) { return a.t - b.t || a.n - b.n; });
  deq(notes, p.notes);
  // at the same tick, note-offs come before note-ons (E4 re-struck at 192)
  var at = ev.filter(function (e) { return e.t === 192 * 5 && e.type; }).map(function (e) { return e.type; });
  eq(at[0], 0x80);
  ev.forEach(function (e, i) { if (i) ok(e.t >= ev[i - 1].t, 'time never goes back'); });
  // empty phrase: header + meta events only, and the channel option
  var g = readMidi(C.writeMidi(phrase([], { len: 0 })));
  eq(g.tracks[0].filter(function (e) { return e.type === 0x90; }).length, 0);
  var h = readMidi(C.writeMidi(phrase([N(60, 0, 96)]), { channel: 3 }));
  ok(h.tracks[0].filter(function (e) { return e.type === 0x90; })[0].ch === 3);
  // a long phrase with big deltas
  var big = readMidi(C.writeMidi(phrase([N(60, 0, 10), N(61, 900000, 10)])));
  eq(big.tracks[0].filter(function (e) { return e.type === 0x90; })[1].t, 900000 * 5);
});

// ---- WAV ---------------------------------------------------------------------------------
test('WAV header and samples', function () {
  var L = new Float32Array([0, 0.5, -0.5, 1, -1, 2, -3, NaN]), R = new Float32Array([0.25, 0, 0, 0, 0, 0, 0, 0]);
  var buf = C.encodeWAV([L, R], 44100), v = new DataView(buf), s = function (o, n) { return String.fromCharCode.apply(null, new Uint8Array(buf, o, n)); };
  eq(buf.byteLength, 44 + 8 * 2 * 2);
  eq(s(0, 4), 'RIFF'); eq(v.getUint32(4, true), 36 + 32); eq(s(8, 4), 'WAVE'); eq(s(12, 4), 'fmt '); eq(v.getUint32(16, true), 16);
  eq(v.getUint16(20, true), 1, 'PCM'); eq(v.getUint16(22, true), 2, 'channels'); eq(v.getUint32(24, true), 44100);
  eq(v.getUint32(28, true), 44100 * 4, 'byte rate'); eq(v.getUint16(32, true), 4, 'block align'); eq(v.getUint16(34, true), 16, 'bits');
  eq(s(36, 4), 'data'); eq(v.getUint32(40, true), 32);
  var smp = function (i, c) { return v.getInt16(44 + (i * 2 + c) * 2, true); };
  eq(smp(0, 0), 0); eq(smp(0, 1), Math.round(0.25 * 32767)); eq(smp(1, 0), 16384); eq(smp(2, 0), -16384);
  eq(smp(3, 0), 32767); eq(smp(4, 0), -32768); eq(smp(5, 0), 32767, 'clipped'); eq(smp(6, 0), -32768); eq(smp(7, 0), 0, 'NaN → silence');
  var mono = C.encodeWAV([new Float32Array(10)], 22050), mv = new DataView(mono);
  eq(mono.byteLength, 64); eq(mv.getUint16(22, true), 1); eq(mv.getUint32(28, true), 44100); eq(mv.getUint16(32, true), 2);
  eq(C.encodeWAV([], 8000).byteLength, 44);
});

// ---- DSP --------------------------------------------------------------------------------
function rms(a, from, to) { var s = 0; for (var i = from; i < to; i++) s += a[i] * a[i]; return Math.sqrt(s / Math.max(1, to - from)); }
function pitchOf(x, sr, fmin, fmax) {
  // autocorrelation peak between the given frequency bounds, refined by parabolic interpolation
  var n = 4096, start = Math.floor(sr * 0.05), lo = Math.floor(sr / fmax), hi = Math.ceil(sr / fmin), best = 0, bl = lo, r = [];
  for (var lag = lo - 1; lag <= hi + 1; lag++) {
    var s = 0;
    for (var i = start; i < start + n; i++) s += x[i] * x[i + lag];
    r[lag] = s;
    if (lag >= lo && lag <= hi && s > best) { best = s; bl = lag; }
  }
  var a = r[bl - 1], b = r[bl], c = r[bl + 1], off = (a - c) / (2 * (a - 2 * b + c)) || 0;
  return sr / (bl + off);
}
test('reverb impulse: deterministic, stereo, decaying', function () {
  var a = C.makeImpulse(48000, 2, 3), b = C.makeImpulse(48000, 2, 3), c = C.makeImpulse(48000, 2, 4);
  eq(a.length, 2); eq(a[0].length, 96000);
  deq(Array.prototype.slice.call(a[0], 1000, 1010), Array.prototype.slice.call(b[0], 1000, 1010));
  ok(a[0][5000] !== c[0][5000], 'another seed, another room');
  ok(a[0].some(function (x, i) { return x !== a[1][i]; }), 'left and right differ');
  for (var i = 0; i < 48000 * 0.012 - 1; i++) eq(a[0][i], 0, 'pre-delay');
  var early = rms(a[0], 1000, 10000), late = rms(a[0], 86000, 96000);
  ok(late < early / 300, 'decays (' + early + ' → ' + late + ')');
  ok(a[0].every(function (x) { return isFinite(x) && Math.abs(x) < 2; }));
  eq(C.makeImpulse(100, 0, 1)[0].length, 16);
  var r1 = C.rng(42), r2 = C.rng(42), xs = [];
  for (i = 0; i < 1000; i++) { var x = r1(); eq(x, r2()); ok(x >= 0 && x < 1); xs.push(x); }
  near(xs.reduce(function (s, y) { return s + y; }, 0) / 1000, 0.5, 0.05);
});
test('Karplus–Strong string: in tune, decaying, bounded', function () {
  [[82.41, 'E2'], [110, 'A2'], [220, 'A3'], [440, 'A4'], [659.26, 'E5'], [1318.5, 'E6']].forEach(function (fx) {
    var f = fx[0], sr = 48000, x = C.karplus(f, sr, { t60: 3, bright: 0.8, seed: 5 });
    var est = pitchOf(x, sr, f * 0.8, f * 1.25);
    near(1200 * Math.log(est / f) / Math.LN2, 0, 6, fx[1] + ' within 6 cents (got ' + est.toFixed(2) + ' Hz)');
    ok(x.every(function (y) { return isFinite(y) && Math.abs(y) <= 1; }), 'bounded');
    ok(rms(x, x.length - 4800, x.length) < rms(x, 0, 4800) / 20, fx[1] + ' decays');
  });
  var short = C.karplus(440, 44100, { t60: 0.5 }), long = C.karplus(440, 44100, { t60: 4 });
  ok(short.length < long.length);
  ok(rms(short, 22000, 22050) < rms(long, 22000, 22050), 'shorter t60 dies sooner');
  eq(C.karplus(440, 44100, { t60: 1, secs: 0.25 }).length, 11025);
  var dark = C.karplus(220, 44100, { bright: 0, seed: 1 }), bright = C.karplus(220, 44100, { bright: 1, seed: 1 });
  var diff = function (a) { var s = 0; for (var i = 1; i < 2000; i++) s += Math.abs(a[i] - a[i - 1]); return s; };
  ok(diff(bright) > diff(dark), 'brightness = more high end');
});
test('waveforms: piano partials, drawbars', function () {
  var w = C.pianoPartials(0), m = C.pianoPartials(1), h = C.pianoPartials(2);
  ok(w.imag.length > m.imag.length && m.imag.length > h.imag.length, 'fewer partials up high');
  eq(w.imag[0], 0); ok(w.imag[1] > w.imag[2] && w.imag[1] > 0.5, 'fundamental strongest');
  ok(w.real.every(function (x) { return x === 0; }));
  var d = C.drawbarWave('008000000');
  eq(d.imag.length, 17); near(d.imag[2], 1, 1e-12, "8' is the 2nd harmonic of the 16' pitch"); eq(d.imag[1], 0);
  var full = C.drawbarWave('888888888');
  C.DRAWBAR_HARM.forEach(function (hh) { near(full.imag[hh], 1, 1e-12); });
  near(C.drawbarWave('007000000').imag[2], Math.pow(10, -3 / 20), 1e-6, 'one step = 3 dB');
  deq(Array.from(C.drawbarWave('bad').imag), Array.from(C.drawbarWave('888000000').imag));
});
test('slider maps, voices, preferences', function () {
  near(C.logMap(0, 0.001, 4), 0.001, 1e-12); near(C.logMap(1, 0.001, 4), 4, 1e-12); near(C.logMap(0.5, 1, 100), 10, 1e-9);
  near(C.logUnmap(C.logMap(0.37, 0.02, 12), 0.02, 12), 0.37, 1e-12); eq(C.logUnmap(1000, 1, 10), 1);
  near(C.cutHz(0), 40, 1e-9); near(C.cutHz(1), 20000, 1e-6); near(C.CUT_CENTS, 1200 * Math.log2(500), 1e-9);
  eq(C.VOICES.length, 10);
  var ids = {};
  C.VOICES.forEach(function (v) {
    ok(!ids[v.id], 'unique ' + v.id); ids[v.id] = 1;
    ok(v.gm >= 0 && v.gm <= 127 && v.lvl > 0 && v.a > 0 && v.r > 0 && v.s >= 0 && v.s <= 1 && v.cut >= 0 && v.cut <= 1, v.id);
    eq(C.voiceId(v.name), v.id);
  });
  deq(C.voiceSet('lead', null), { a: 0.006, d: 0.4, s: 0.7, r: 0.16, cut: 0.6, res: 0.35 });
  deq(C.voiceSet('lead', { a: 10, s: -1, cut: '0.3', res: 'x' }), { a: 4, d: 0.4, s: 0, r: 0.16, cut: 0.3, res: 0.35 });
  eq(C.voiceSet('nope', {}).d, 4.5, 'falls back to the piano');
  near(C.decayFor('piano', 4, 72), 4 * Math.pow(2, -0.75), 1e-12); eq(C.decayFor('organ', 4, 90), 4); near(C.decayFor('piano', 4, 48), 4 * Math.pow(2, 0.75), 1e-12);
  var d = C.defaultPrefs();
  deq(C.normPrefs(null), d); deq(C.normPrefs(JSON.parse(JSON.stringify(d))), d);
  var o = C.normPrefs({ voice: 'bass', vol: 3, oct: 99, tr: -20, keys: 5, rows: 2, names: 'all', kl: false, sc: 'dorian', sroot: 14, chord: 'dia7',
    inv: 2.6, bpm: 10, ts: [7, 8], metro: true, vmode: 'fixed', poly: 12, db: '123456780', tab: 'learn', q: 32, qs: 0.5, loop: false, midi: 'yes',
    vs: { bass: { a: 0.5, d: 0.5, cut: 2 }, lead: { a: 0.006 }, nope: { a: 1 }, piano: 'x' } });
  eq(o.voice, 'bass'); eq(o.vol, 1); eq(o.oct, 7); eq(o.tr, -12); eq(o.keys, 0); eq(o.rows, 2); eq(o.names, 'all'); eq(o.kl, false);
  eq(o.sc, 'dorian'); eq(o.sroot, 11); eq(o.chord, 'dia7'); eq(o.inv, 3); eq(o.bpm, 20); deq(o.ts, [7, 8]); eq(o.metro, true);
  eq(o.vmode, 'fixed'); eq(o.poly, 24); eq(o.db, '123456780'); eq(o.tab, 'learn'); eq(o.q, 32); eq(o.qs, 0.5); eq(o.loop, false); eq(o.midi, false);
  deq(o.vs, { bass: { a: 0.5, cut: 1 } }, 'only real differences are kept');
  eq(C.normPrefs({ sc: 'xyz', chord: 'xyz', voice: 'xyz' }).sc, 'off');
  eq(C.normPrefs({ sc: 'c-maj7' }).sc, 'c-maj7', 'a chord to highlight'); eq(C.normPrefs({ sc: 'c-nope' }).sc, 'off'); eq(C.normPrefs({ sc: 'c-' }).sc, 'off');
});

console.log((process.exitCode ? 'piano: FAILED — ' : 'piano: ok — ') + checks + ' checks in ' + passed + ' tests');
