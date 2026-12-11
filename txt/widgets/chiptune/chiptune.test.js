/* Unit tests for the Chiptune Tracker core (note math, macros, effects per tick,
 * sequencing and timing, deterministic offline render, WAV, share codes, editing,
 * undo / redo, sync merge) and the demo songs.
 * Not loaded by the app. Run: node txt/widgets/chiptune/chiptune.test.js */
'use strict';
var assert = require('assert');
var C = require('./chiptune-core.js');
var D = require('./chiptune-demos.js');

var passed = 0, checks = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}
function ok(v, m) { checks++; assert.ok(v, m); }
function eq(a, b, m) { checks++; assert.strictEqual(a, b, m); }
function near(a, b, eps, m) { checks++; assert.ok(Math.abs(a - b) <= (eps || 1e-9), (m || '') + ' ' + a + ' ≉ ' + b); }

// A song with one pattern; cells: [[ch, row, note, inst, vol, fxLetter, param], …]
function song(cells, o) {
  o = o || {};
  var s = C.newSong('T');
  s.bpm = o.bpm || 120; s.tpr = o.tpr || 6; s.swing = o.swing || 0;
  s.inst = o.inst || [C.normInst({ name: 'flat', vol: { v: [15], loop: -1 } })];
  s.pats = [C.emptyPattern(o.len || 16)];
  (cells || []).forEach(function (c) {
    var b = C.idx(c[0], c[1], 0), p = s.pats[0];
    p.d[b] = typeof c[2] === 'string' ? C.parseNote(c[2]) : c[2] || 0;
    p.d[b + 1] = c[3] || 0;
    p.d[b + 2] = c[4] == null ? -1 : c[4];
    if (c[5]) { p.d[b + 3] = C.FX_INDEX[c[5]]; p.d[b + 4] = c[6] || 0; }
  });
  return s;
}
function engine(s, sr) { var e = new C.Engine(sr || 48000); e.setSong(s); e.play(0, 0, 0); return e; }
function ticks(e, n) { for (var i = 0; i < n; i++) e.doTick(); }
var A4 = 69;

// ---- note math ----------------------------------------------------------------------------
test('note → frequency', function () {
  near(C.noteFreq(69), 440, 1e-9, 'A-4');
  near(C.noteFreq(60), 261.6255653, 1e-6, 'C-4');
  near(C.noteFreq(81) / C.noteFreq(69), 2, 1e-12, 'octave');
  near(C.noteFreq(70) / C.noteFreq(69), Math.pow(2, 1 / 12), 1e-12, 'semitone');
  for (var n = 0; n < 128; n++) near(C.NOTE_FREQ[n], C.noteFreq(n), 1e-9, 'table ' + n);
});
test('note names parse and print', function () {
  eq(C.noteName(60), 'C-4'); eq(C.noteName(61), 'C#4'); eq(C.noteName(69), 'A-4'); eq(C.noteName(12), 'C-0'); eq(C.noteName(119), 'B-8');
  eq(C.noteName(C.OFF), 'OFF'); eq(C.noteName(0), '···');
  eq(C.parseNote('C-4'), 60); eq(C.parseNote('c#4'), 61); eq(C.parseNote('Bb3'), 58); eq(C.parseNote('A4'), 69); eq(C.parseNote('off'), C.OFF);
  eq(C.parseNote('H-4'), 0); eq(C.parseNote('C-9'), 0);
  for (var n = C.NOTE_LO; n <= C.NOTE_HI; n++) eq(C.parseNote(C.noteName(n)), n);
});
test('period tables', function () {
  var clock = 1789773;
  for (var n = 33; n < 100; n++) {
    var f = C.noteFreq(n), p = C.periodFor(f, clock);
    ok(Math.abs(1200 * Math.log2(C.periodFreq(p, clock) / f)) < 30 || p < 8, 'period within 30 cents ' + n);
    if (n > 33) ok(p <= C.periodFor(C.noteFreq(n - 1), clock), 'periods fall as notes rise');
  }
  for (var k = 1; k < 128; k++) ok(C.NOISE_RATE[k] > C.NOISE_RATE[k - 1], 'noise clock rises');
  near(C.NOISE_RATE[69], 440 * 16, 1e-9);
});
test('noise LFSR periods: long 32767, periodic short', function () {
  function period(tap) {
    var lf = 1, seen = 0;
    do { lf = (lf >> 1) | (((lf ^ (lf >> tap)) & 1) << 14); seen++; } while (lf !== 1 && seen < 40000);
    return seen;
  }
  eq(period(1), 32767);
  ok(period(6) < 128, 'periodic mode repeats quickly (' + period(6) + ')');
});

// ---- macros + envelopes ------------------------------------------------------------------
test('macro stepping: hold, loop, relative', function () {
  var m = { v: [5, 6, 7], loop: -1 };
  eq(C.macroAt(m, 0), 5); eq(C.macroAt(m, 2), 7); eq(C.macroAt(m, 9), 7);
  var l = { v: [1, 2, 3, 4], loop: 1 };
  eq([0, 1, 2, 3, 4, 5, 6, 7].map(function (t) { return C.macroAt(l, t); }).join(''), '12342342');
  eq(C.macroRel({ v: [3, 3], loop: -1 }, 5), 0);
  eq(C.macroRel({ v: [1, -1], loop: 0 }, 5), -1);
});
test('volume macro, release fade and note-off', function () {
  var ins = C.normInst({ vol: { v: [15, 10, 5], loop: -1 }, rel: 4 });
  var s = song([[0, 0, 'C-4', 1], [0, 1, C.OFF]], { inst: [ins], tpr: 4 });
  var e = engine(s), v = e.v[0], mv = [];
  for (var t = 0; t < 4; t++) { e.doTick(); mv.push(v.mv); }
  eq(mv.join(','), '15,10,5,5', 'macro then hold');
  e.doTick();                       // row 1: OFF → release from 5 over 4 ticks
  ok(v.rel, 'released');
  var lv = [];
  for (t = 0; t < 4; t++) { lv.push(Math.round(v.target / C.NOTE_FREQ.length * 1e6)); e.doTick(); }
  ok(v.on === false || v.target < 1e-9, 'silent after release');
  var ins0 = C.normInst({ vol: { v: [12], loop: -1 }, rel: 0 });
  var e2 = engine(song([[0, 0, 'C-4', 1], [0, 1, C.OFF]], { inst: [ins0], tpr: 2 }));
  ticks(e2, 3);
  eq(e2.v[0].on, false, 'rel 0: off at once');
});
test('volume macro loop repeats while held', function () {
  var ins = C.normInst({ vol: { v: [15, 8, 12], loop: 1 } });
  var e = engine(song([[0, 0, 'C-4', 1]], { inst: [ins], tpr: 16 })), seq = [];
  for (var t = 0; t < 7; t++) { e.doTick(); seq.push(e.v[0].mv); }
  eq(seq.join(','), '15,8,12,8,12,8,12');
});
test('arp, pitch and duty macros', function () {
  var ins = C.normInst({ vol: { v: [15], loop: -1 }, arp: { v: [0, 4, 7], loop: 0 }, pit: { v: [8, 8], loop: -1 }, duty: { v: [0, 3], loop: -1 } });
  var e = engine(song([[0, 0, 'A-4', 1]], { inst: [ins], tpr: 16 })), v = e.v[0];
  e.doTick(); near(v.freq, C.noteFreq(A4 + 0.5), 1e-9, 'tick0: arp 0, pitch +8/16'); eq(v.duty, 0);
  e.doTick(); near(v.freq, C.noteFreq(A4 + 4 + 1), 1e-9, 'tick1: arp +4, pitch +16/16'); eq(v.duty, 3);
  e.doTick(); near(v.freq, C.noteFreq(A4 + 7 + 1), 1e-9, 'tick2: arp +7, pitch done');
  e.doTick(); near(v.freq, C.noteFreq(A4 + 0 + 1), 1e-9, 'tick3: arp loops');
  eq(v.duty, 3, 'duty holds last');
});
test('instrument vibrato starts after its delay; glide slides between notes', function () {
  var ins = C.normInst({ vol: { v: [15], loop: -1 }, vib: { spd: 8, dep: 8, dly: 2 } });
  var e = engine(song([[0, 0, 'A-4', 1]], { inst: [ins], tpr: 16 })), v = e.v[0], f = [];
  for (var t = 0; t < 8; t++) { e.doTick(); f.push(v.freq); }
  near(f[0], 440, 1e-9); near(f[1], 440, 1e-9); near(f[2], 440, 1e-9, 'first vibrato tick at phase 0');
  near(f[3], C.noteFreq(A4 + Math.SQRT1_2), 1e-9, 'eighth cycle');
  near(f[4], C.noteFreq(A4 + 1), 1e-9, 'quarter cycle = +depth/8 semitone');
  near(f[6], 440, 1e-6, 'half cycle');
  var g = C.normInst({ vol: { v: [15], loop: -1 }, glide: 32 });
  var e2 = engine(song([[0, 0, 'C-4', 1], [0, 1, 'E-4', 1]], { inst: [g], tpr: 4 }));
  ticks(e2, 5);
  near(e2.v[0].base, 60, 1e-9, 'tick 0 of the new row: still at C');
  e2.doTick(); near(e2.v[0].base, 62, 1e-9, '+2 a tick');
  e2.doTick(); near(e2.v[0].base, 64, 1e-9, 'reached');
  e2.doTick(); near(e2.v[0].base, 64, 1e-9, 'stays');
});

// ---- effects per tick ---------------------------------------------------------------------
test('A arpeggio cycles base, +x, +y each tick', function () {
  var e = engine(song([[0, 0, 'C-4', 1, null, 'A', 0x37]], { tpr: 7 })), v = e.v[0], offs = [];
  for (var t = 0; t < 7; t++) { e.doTick(); offs.push(v.arpOff); }
  eq(offs.join(''), '0370370');
  near(v.freq, C.noteFreq(60), 1e-9, 'tick 6 back on the base');
  e.doTick(); eq(v.arpOff, 0, 'stops on the next row');
});
test('U / D slides move by xx/16 semitone a tick, not on tick 0', function () {
  var e = engine(song([[0, 0, 'C-4', 1, null, 'U', 0x10], [0, 1, 0, 0, null, 'D', 0x08]], { tpr: 4 })), v = e.v[0], b = [];
  for (var t = 0; t < 8; t++) { e.doTick(); b.push(v.base); }
  eq(b.join(','), '60,61,62,63,63,62.5,62,61.5');
});
test('G glide reaches its target exactly and does not retrigger', function () {
  var e = engine(song([[0, 0, 'C-4', 1], [0, 1, 'D-4', 0, null, 'G', 0x18]], { tpr: 6 })), v = e.v[0];
  ticks(e, 6);
  var ticksBefore = v.ticks;
  e.doTick();
  eq(v.base, 60, 'tick 0: no move'); ok(v.ticks > ticksBefore, 'no restart (ticks keep counting)');
  e.doTick(); near(v.base, 61.5, 1e-9);
  e.doTick(); near(v.base, 62, 1e-9, 'clamped at the target');
  e.doTick(); near(v.base, 62, 1e-9);
  eq(v.glideTo, -1);
  var e2 = engine(song([[0, 0, 'E-4', 1], [0, 1, 'C-4', 0, null, 'G', 0x30]], { tpr: 4 }));
  ticks(e2, 6); near(e2.v[0].base, 61, 1e-9, 'down: 64 → 61'); e2.doTick(); near(e2.v[0].base, 60, 1e-9);
});
test('V vibrato depth is y/8 semitone, speed x', function () {
  var e = engine(song([[0, 0, 'A-4', 1, null, 'V', 0x48]], { tpr: 32 })), v = e.v[0], mx = 0;
  for (var t = 0; t < 32; t++) { e.doTick(); mx = Math.max(mx, Math.abs(v.vibOff)); }
  near(mx, 1, 1e-9, 'depth 8 → 1 semitone peak');
  eq(v.vibSpd, 4); eq(v.vibDep, 8);
  var e2 = engine(song([[0, 0, 'A-4', 1, null, 'V', 0x48], [0, 1, 0, 0, null, 'V', 0x00]], { tpr: 2 }));
  ticks(e2, 3); eq(e2.v[0].vibDep, 8, 'V00 keeps the last depth'); ok(e2.v[0].vibOn);
});
test('F fade, L level, W width', function () {
  var e = engine(song([[0, 0, 'C-4', 1, 12, 'F', 0x02]], { tpr: 5 })), v = e.v[0], vols = [];
  for (var t = 0; t < 5; t++) { e.doTick(); vols.push(v.vol); }
  eq(vols.join(','), '12,11.5,11,10.5,10');
  var e2 = engine(song([[0, 0, 'C-4', 1, null, 'F', 0x40]], { tpr: 3 }));
  ticks(e2, 3); eq(e2.v[0].vol, 15, 'fade up clamps at 15');
  var e3 = engine(song([[0, 0, 'C-4', 1, null, 'L', 0x07], [0, 1, 0, 0, null, 'L', 0x3f]], { tpr: 2 }));
  e3.doTick(); eq(e3.v[0].vol, 7); ticks(e3, 2); eq(e3.v[0].vol, 15, 'clamped');
  var ins = C.normInst({ vol: { v: [15], loop: -1 }, duty: { v: [2], loop: -1 } });
  var e4 = engine(song([[0, 0, 'C-4', 1, null, 'W', 0x00], [0, 1, 'D-4', 1]], { inst: [ins], tpr: 2 }));
  ticks(e4, 2); eq(e4.v[0].duty, 0, 'W overrides the duty macro');
  e4.doTick(); eq(e4.v[0].duty, 2, 'the next note follows its macro again');
  var e5 = engine(song([[3, 0, 'C-6', 1, null, 'W', 0x01]], { tpr: 2 }));
  e5.doTick(); eq(e5.v[3].nMode, 1, 'noise: periodic');
  var e6 = engine(song([[2, 0, 'C-4', 1, null, 'W', 0x02]], { tpr: 2 }));
  e6.doTick(); eq(e6.v[2].table, C.SAW, 'wave: saw');
});
test('C cut silences at tick xx', function () {
  var e = engine(song([[0, 0, 'C-4', 1, null, 'C', 0x03]], { tpr: 6 })), v = e.v[0], vols = [];
  for (var t = 0; t < 6; t++) { e.doTick(); vols.push(v.vol); }
  eq(vols.join(','), '15,15,15,0,0,0');
  var e2 = engine(song([[0, 0, 'C-4', 1, null, 'C', 0x09]], { tpr: 6 }));
  ticks(e2, 6); eq(e2.v[0].vol, 15, 'beyond the row: no cut');
});
test('H delays the note by xx ticks', function () {
  var e = engine(song([[1, 0, 'E-5', 1, 9, 'H', 0x03]], { tpr: 6 })), v = e.v[1], on = [];
  for (var t = 0; t < 6; t++) { e.doTick(); on.push(v.on ? 1 : 0); }
  eq(on.join(''), '000111');
  eq(v.vol, 9, 'its volume arrives with it'); near(v.base, 76, 1e-9);
  var e2 = engine(song([[1, 0, 'E-5', 1, null, 'H', 0x08]], { tpr: 6 }));
  ticks(e2, 7); eq(e2.v[1].on, false, 'past the row: skipped');
});
test('B break and J jump', function () {
  var s = song([[0, 3, 0, 0, null, 'B', 0x02]], { len: 8, tpr: 1 });
  s.pats.push(C.emptyPattern(8)); s.pats[1].d[C.idx(2, 4, 3)] = C.FX_INDEX.J; s.pats[1].d[C.idx(2, 4, 4)] = 0;
  s.order = [0, 1]; s.loop = 0;
  var e = engine(s), seen = [];
  for (var t = 0; t < 12; t++) { seen.push(e.order + ':' + e.row); e.doTick(); }
  eq(seen.join(' '), '0:0 0:1 0:2 0:3 1:2 1:3 1:4 0:0 0:1 0:2 0:3 1:2');
  // J with B on the same row: that order, that row
  var s2 = song([[0, 1, 0, 0, null, 'J', 0x01], [1, 1, 0, 0, null, 'B', 0x05]], { len: 8, tpr: 1 });
  s2.pats.push(C.emptyPattern(8)); s2.order = [0, 1];
  var e2 = engine(s2); ticks(e2, 2); eq(e2.order + ':' + e2.row, '1:5');
});
test('T sets ticks per row (01–1F) or BPM (20–FF)', function () {
  var e = engine(song([[3, 0, 0, 0, null, 'T', 0x04], [2, 0, 0, 0, null, 'T', 0x96]], { tpr: 6, bpm: 120 }));
  var len = e.doTick();
  eq(e.tpr, 4); eq(e.bpm, 150);
  near(len, 48000 * 60 / (150 * 4) / 4, 1e-9, 'tick length follows at once');
});

// ---- sequencing + timing -------------------------------------------------------------------
test('order list, loop point and timing totals', function () {
  var s = song([], { len: 16, bpm: 120, tpr: 6 });
  s.pats.push(C.emptyPattern(16)); s.order = [0, 1, 0]; s.loop = 1;
  var t1 = C.songTiming(s, 1, 48000), t2 = C.songTiming(s, 2, 48000), t3 = C.songTiming(s, 3, 48000);
  eq(t1.frames, 48 * 6000, '48 rows × 1/8 s');
  near(t1.seconds, 6, 1e-9);
  eq(t2.frames, (48 + 32) * 6000, 'then orders 1–2 again');
  eq(t3.frames, (48 + 64) * 6000);
  var sw = C.cloneSong(s); sw.swing = 30;
  eq(C.songTiming(sw, 1, 48000).frames, t1.frames, 'swing keeps the total for even rows');
  var fast = C.cloneSong(s); fast.bpm = 240; fast.tpr = 3;
  eq(C.songTiming(fast, 1, 48000).frames, 24 * 6000, 'BPM doubles → half; ticks per row do not change row length');
  var e = engine(sw), rows = [];
  var r0 = 0; for (var k = 0; k < 4; k++) { var tot = 0; for (var t = 0; t < 6; t++) tot += e.doTick(); rows.push(Math.round(tot)); }
  eq(rows.join(','), '7800,4200,7800,4200', 'swing 30 %: 65 / 35 split');
  void r0;
});
test('pattern-loop mode stays in its pattern', function () {
  var s = song([], { len: 4, tpr: 1 }); s.pats.push(C.emptyPattern(4)); s.order = [0, 1];
  var e = new C.Engine(48000); e.setSong(s); e.play(1, 2, 1);
  var seen = []; for (var t = 0; t < 6; t++) { seen.push(e.order + ':' + e.row); e.doTick(); }
  eq(seen.join(' '), '1:2 1:3 1:0 1:1 1:2 1:3');
});
test('row events report order, row and pattern', function () {
  var s = song([], { len: 4, tpr: 2 });
  var e = engine(s), buf = new Float32Array(48000);
  e.render(buf, 0, 24000);
  ok(e.evN >= 4, 'rows announced');
  eq(e.evR[0], 0); eq(e.evR[1], 1); eq(e.evP[0], 0);
  near(e.evF[1] - e.evF[0], 6000, 1, 'a row apart in frames');
});

// ---- offline render --------------------------------------------------------------------------
test('deterministic render, limiter bounds, silence', function () {
  var demo = D.list[0].build(C);
  var a = C.renderAll(demo, { sr: 22050, loops: 1 }), b = C.renderAll(C.cloneSong(demo), { sr: 22050, loops: 1 });
  eq(C.hashSamples(a), C.hashSamples(b), 'same song → same hash');
  var mx = 0, bad = 0;
  for (var i = 0; i < a.length; i++) { if (!(a[i] === a[i]) || !isFinite(a[i])) bad++; if (Math.abs(a[i]) > mx) mx = Math.abs(a[i]); }
  eq(bad, 0, 'no NaN'); ok(mx <= 1, 'peak ≤ 1 (' + mx + ')'); ok(mx > 0.1, 'audible');
  var t = C.songTiming(demo, 1, 22050);
  eq(a.length, t.frames + Math.round(22050 * 0.6), 'length = song + tail');
  var silent = C.renderAll(song([], { len: 16 }), { sr: 22050, loops: 1 }), nz = 0;
  for (i = 0; i < silent.length; i++) if (silent[i] !== 0) nz++;
  eq(nz, 0, 'an empty song renders zeros');
  // chunk size doesn't change the result
  var r = new C.Renderer(demo, { sr: 22050, loops: 1 }), out = new Float32Array(r.total), chunk = new Float32Array(777), at = 0, n;
  while ((n = r.next(chunk)) > 0) { out.set(chunk.subarray(0, n), at); at += n; }
  eq(C.hashSamples(out), C.hashSamples(a), 'chunked = whole');
});
test('realtime engine = offline engine (same samples)', function () {
  var demo = D.list[2].build(C);
  var off = C.renderAll(demo, { sr: 16000, loops: 1, tail: 0 });
  var e = new C.Engine(16000); e.setSong(C.cloneSong(demo)); e.play(0, 0, 0);
  var rt = new Float32Array(off.length), blk = new Float32Array(128);
  for (var i = 0; i < off.length; i += 128) { var n = Math.min(128, off.length - i); e.render(blk, 0, n); rt.set(blk.subarray(0, n), i); }
  var diff = 0;
  for (i = 0; i < off.length - 160; i++) diff = Math.max(diff, Math.abs(off[i] - rt[i]));
  ok(diff < 1e-6, 'max diff ' + diff);
});
test('soft limiter never exceeds 1 and is transparent below the knee', function () {
  [0, 0.3, -0.5, 0.71, 0.9, -1.5, 3, 50, -1e9, 1e300].forEach(function (x) { ok(Math.abs(C.softLimit(x)) <= 1, 'bounded ' + x); });
  eq(C.softLimit(0.5), 0.5); eq(C.softLimit(-0.7), -0.7);
  ok(C.softLimit(0.9) < 0.9 && C.softLimit(0.9) > 0.8, 'gentle above the knee');
  var e = new C.Engine(8000), loud = C.newSong();
  loud.inst = [C.normInst({ vol: { v: [15], loop: -1 } })];
  for (var ch = 0; ch < 4; ch++) { loud.pats[0].d[C.idx(ch, 0, 0)] = 36; loud.pats[0].d[C.idx(ch, 0, 1)] = 1; }
  e.setSong(loud); e.master = 4; e.play(0, 0, 0);
  for (var k = 0; k < 4; k++) e.noteOn(k, 40, 0);
  var buf = new Float32Array(8000); e.render(buf, 0, buf.length);
  var mx = 0; for (var i = 0; i < buf.length; i++) mx = Math.max(mx, Math.abs(buf[i]));
  ok(mx <= 1 && mx > 0.9, 'driven hard: limited at ' + mx);
});

// ---- WAV ---------------------------------------------------------------------------------------
test('WAV header', function () {
  var f = new Float32Array([0, 0.5, -0.5, 1, -1, 2, NaN]);
  var buf = C.encodeWAV(f, 44100), info = C.wavInfo(buf), v = new DataView(buf);
  eq(buf.byteLength, 44 + 14);
  eq(info.riffSize, 36 + 14); eq(info.fmt, 1); eq(info.channels, 1); eq(info.sr, 44100); eq(info.byteRate, 88200);
  eq(info.align, 2); eq(info.bits, 16); eq(info.dataBytes, 14); eq(info.frames, 7);
  eq(v.getInt16(44, true), 0); eq(v.getInt16(46, true), 16384); eq(v.getInt16(48, true), -16384);
  eq(v.getInt16(50, true), 32767); eq(v.getInt16(52, true), -32767); eq(v.getInt16(54, true), 32767, 'clipped'); eq(v.getInt16(56, true), 0, 'NaN → 0');
  eq(C.wavInfo(new ArrayBuffer(20)), null);
});

// ---- share codes ---------------------------------------------------------------------------------
test('share code round trip', function () {
  D.list.forEach(function (d) {
    var s = d.build(C), code = C.toCode(s), back = C.fromCode(code);
    ok(back.song, d.id + ' decodes');
    eq(C.toCode(back.song), code, d.id + ' re-encodes identically');
    eq(back.song.name, s.name); eq(back.song.order.join(), s.order.join()); eq(back.song.inst.length, s.inst.length);
    ok(/^chip1\.[A-Za-z0-9_-]+\.[0-9a-f]{8}$/.test(code), 'format');
    eq(C.hashSamples(C.renderAll(back.song, { sr: 8000 })), C.hashSamples(C.renderAll(s, { sr: 8000 })), d.id + ' sounds the same');
  });
  var u = C.newSong('Ünïcode ✓ 🎵'); eq(C.fromCode(C.toCode(u)).song.name, 'Ünïcode ✓ 🎵');
  var blk = C.codeBlock(u), found = C.findBlocks('intro\n' + blk + '\nafter');
  eq(found.length, 1); eq(found[0].title, 'Ünïcode ✓ 🎵');
  eq(C.fromCode(found[0].code).song.name, 'Ünïcode ✓ 🎵', 'from a fenced block');
  eq(C.fromCode('  ' + blk.split('\n').join('\n  ') + '  ').song.name, 'Ünïcode ✓ 🎵', 'whitespace and fences tolerated');
});
test('share code checksum rejection', function () {
  var code = C.toCode(D.list[1].build(C)), parts = code.split('.');
  var mid = parts[1].length >> 1, ch = parts[1][mid] === 'A' ? 'B' : 'A';
  var bad = parts[0] + '.' + parts[1].slice(0, mid) + ch + parts[1].slice(mid + 1) + '.' + parts[2];
  eq(C.fromCode(bad).error, 'checksum');
  eq(C.fromCode(parts[0] + '.' + parts[1].slice(0, -4) + '.' + parts[2]).error, 'checksum', 'truncated');
  eq(C.fromCode('hello').error, 'format');
  eq(C.fromCode('').error, 'format');
  var z = C.lzPack(new Uint8Array([9, 9, 9])), fake = 'chip1.' + C.b64url(z) + '.' + ('0000000' + C.crc32(z).toString(16)).slice(-8);
  eq(C.fromCode(fake).error, 'damaged', 'valid checksum, invalid song');
});
test('LZSS and base64url round trips', function () {
  var seed = 7; function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed; }
  [0, 1, 2, 3, 17, 300, 5000].forEach(function (n) {
    var a = new Uint8Array(n); for (var i = 0; i < n; i++) a[i] = (rnd() >> 8) % (i % 3 ? 4 : 256);
    var back = C.lzUnpack(C.lzPack(a)); eq(back.length, n);
    for (i = 0; i < n; i++) if (back[i] !== a[i]) throw new Error('lz mismatch at ' + i);
    var b = C.fromB64url(C.b64url(a)); eq(b.length, n);
    for (i = 0; i < n; i++) if (b[i] !== a[i]) throw new Error('b64 mismatch');
  });
  var rep = new Uint8Array(4000); for (var k = 0; k < rep.length; k++) rep[k] = k % 7;
  ok(C.lzPack(rep).length < 600, 'repetition compresses');
  eq(C.crc32(new Uint8Array([49, 50, 51, 52, 53, 54, 55, 56, 57])), 0xcbf43926, 'CRC-32 check value');
});
test('normalize repairs damaged songs', function () {
  var s = C.normSong({ name: '', bpm: 9999, tpr: -3, swing: 80, order: [5, 'x', 0], loop: 9, pats: [{ len: 300 }], inst: [{ vol: { v: [99, -4], loop: 7 } }] });
  eq(s.name, 'Untitled'); eq(s.bpm, 255); eq(s.tpr, 1); eq(s.swing, 50); eq(s.order.join(), '0,0,0'); eq(s.loop, 2);
  eq(s.pats[0].len, 64); eq(s.inst[0].vol.v.join(), '15,0'); eq(s.inst[0].vol.loop, -1);
  eq(C.normSong(null).order.length, 1);
});

// ---- editing -----------------------------------------------------------------------------------------
function noteAt(p, ch, r) { return p.d[C.idx(ch, r, 0)]; }
function volAt(p, ch, r) { return p.d[C.idx(ch, r, 2)]; }
test('copy, cut, paste (and mix-paste)', function () {
  var s = song([[0, 0, 'C-4', 1, 9], [1, 1, 'E-4', 2, null, 'A', 0x37], [0, 2, 'G-4', 1]], { len: 16 }), p = s.pats[0];
  var clip = C.copyRange(p, { c0: 1, c1: 0, r0: 2, r1: 0 });
  eq(clip.w, 2); eq(clip.h, 3);
  eq(C.pasteClip(p, 2, 14, clip), 4, 'clipped at the pattern edge (2 ch × 2 rows)');
  eq(noteAt(p, 2, 14), 60); eq(volAt(p, 2, 14), 9); eq(noteAt(p, 3, 15), 64); eq(p.d[C.idx(3, 15, 3)], C.FX_INDEX.A);
  C.clearRange(p, { c0: 0, c1: 1, r0: 0, r1: 2 });
  ok(C.cellEmpty(p, 0, 0) && C.cellEmpty(p, 1, 1) && C.cellEmpty(p, 0, 2), 'cut leaves empty cells');
  p.d[C.idx(0, 1, 0)] = 70;
  C.pasteClip(p, 0, 0, clip, true);
  eq(noteAt(p, 0, 1), 70, 'mix paste keeps existing'); eq(noteAt(p, 0, 0), 60, 'and fills empty');
});
test('transpose ±1 / ±12 notes only, clamped', function () {
  var s = song([[0, 0, 'C-4', 1], [0, 1, C.OFF], [0, 2, 'B-8', 1], [1, 0, 'C-0', 1]]), p = s.pats[0], sel = { c0: 0, c1: 1, r0: 0, r1: 3 };
  eq(C.transpose(p, sel, 1), 2, 'B-8 cannot go up');
  eq(noteAt(p, 0, 0), 61); eq(noteAt(p, 0, 1), C.OFF, 'note-off untouched'); eq(noteAt(p, 0, 2), 119); eq(noteAt(p, 1, 0), 13);
  C.transpose(p, sel, -12); eq(noteAt(p, 0, 0), 49); eq(noteAt(p, 1, 0), 12, 'clamped at C-0');
  C.transpose(p, sel, 12); eq(noteAt(p, 0, 0), 61);
});
test('interpolate volumes and fill', function () {
  var s = song([[0, 0, 'C-4', 1, 0], [0, 6, 0, 0, 12], [1, 0, 'C-4', 1]]), p = s.pats[0];
  eq(C.interpolateVol(p, { c0: 0, c1: 1, r0: 0, r1: 6 }), 5, 'ch0: five rows; ch1 (no end points) skipped');
  eq([0, 1, 2, 3, 4, 5, 6].map(function (r) { return volAt(p, 0, r); }).join(','), '0,2,4,6,8,10,12');
  eq(volAt(p, 1, 3), -1, 'channel with no end points untouched');
  var s2 = song([[0, 0, 'C-4', 1, null], [0, 4, 0, 0, 3]]), p2 = s2.pats[0];
  C.interpolateVol(p2, { c0: 0, c1: 0, r0: 0, r1: 4 });
  eq(volAt(p2, 0, 2), 9, 'an empty end point counts as 15');
  var s3 = song([[0, 0, 'C-4', 1], [0, 1, 'E-4', 1]]), p3 = s3.pats[0], clip = C.copyRange(p3, { c0: 0, c1: 0, r0: 0, r1: 1 });
  eq(C.fillClip(p3, { c0: 0, c1: 1, r0: 0, r1: 7 }, clip), 16);
  eq([0, 1, 2, 3, 6, 7].map(function (r) { return noteAt(p3, 1, r); }).join(','), '60,64,60,64,60,64');
});
test('insert and pull rows', function () {
  var s = song([[0, 0, 'C-4', 1], [0, 1, 'D-4', 1], [0, 15, 'B-4', 1], [1, 1, 'E-4', 1]]), p = s.pats[0];
  C.insertRow(p, 0, 0, 1);
  eq(noteAt(p, 0, 1), 0); eq(noteAt(p, 0, 2), 62, 'pushed down'); eq(noteAt(p, 0, 15), 0, 'last row falls off'); eq(noteAt(p, 1, 1), 64, 'other channels untouched');
  C.pullRow(p, 0, 1, 0);
  eq(noteAt(p, 0, 0), 0); eq(noteAt(p, 0, 1), 62); eq(noteAt(p, 1, 0), 64); ok(C.cellEmpty(p, 1, 15), 'cleared at the bottom');
});
test('undo and redo (pattern, instrument, whole song)', function () {
  var s = song([[0, 0, 'C-4', 1]]), h = new C.History(3);
  ok(!h.canUndo() && !h.canRedo());
  var b = C.snap(s, 'pat', 0); C.transpose(s.pats[0], { c0: 0, c1: 0, r0: 0, r1: 0 }, 5); h.push({ k: 'pat', i: 0, b: b, a: C.snap(s, 'pat', 0) });
  var bi = C.snap(s, 'inst', 0); s.inst[0].name = 'Renamed'; h.push({ k: 'inst', i: 0, b: bi, a: C.snap(s, 'inst', 0) });
  var bs = C.snap(s, 'song'); s.bpm = 200; s.order.push(0); h.push({ k: 'song', b: bs, a: C.snap(s, 'song') });
  eq(noteAt(s.pats[0], 0, 0), 65);
  h.undo(s); eq(s.bpm, 120); eq(s.order.length, 1);
  h.undo(s); eq(s.inst[0].name, 'flat');
  h.undo(s); eq(noteAt(s.pats[0], 0, 0), 60);
  eq(h.undo(s), null, 'nothing left'); ok(h.canRedo());
  h.redo(s); eq(noteAt(s.pats[0], 0, 0), 65);
  h.redo(s); h.redo(s); eq(s.bpm, 200); eq(s.inst[0].name, 'Renamed');
  h.undo(s);
  h.push({ k: 'pat', i: 0, b: C.snap(s, 'pat', 0), a: C.snap(s, 'pat', 0) });
  ok(!h.canRedo(), 'a new edit clears redo');
  for (var i = 0; i < 5; i++) h.push({ k: 'pat', i: 0, b: C.snap(s, 'pat', 0), a: C.snap(s, 'pat', 0) });
  eq(h.u.length, 3, 'limited');
  ok(C.snapEqual('pat', C.snap(s, 'pat', 0), C.snap(s, 'pat', 0)));
  var p2 = C.snap(s, 'pat', 0); p2.d[3] = 9; ok(!C.snapEqual('pat', C.snap(s, 'pat', 0), p2));
});

// ---- sync merge ----------------------------------------------------------------------------------------
test('sync merge: newest wins, tombstones, bad input', function () {
  var a = { v: 1, s: { x: { n: 'A', m: 10, z: 5, c: 'chip1.a.0' }, y: { n: 'Y', m: 5, c: '' } }, g: { z: 50 } };
  var b = { v: 1, s: { x: { n: 'A2', m: 20, z: 6, c: 'chip1.b.0' }, z: { n: 'Z', m: 40, c: 'c' }, w: { n: 'W', m: 99, c: '' } }, g: { y: 7 } };
  var m = C.syncMerge(a, b);
  eq(m.s.x.n, 'A2', 'newer edit wins'); ok(!m.s.y, 'deleted after its edit'); ok(!m.s.z, 'tombstone newer than the song');
  eq(m.s.w.n, 'W'); eq(m.g.z, 50); ok(!m.g.w);
  var again = C.syncMerge(m, a); eq(JSON.stringify(again), JSON.stringify(m), 'idempotent');
  eq(Object.keys(C.syncMerge(null, { s: { q: { m: 'bad' } }, g: 'x' }).s).length, 0);
  var undel = C.syncMerge({ s: { k: { n: 'K', m: 100, c: '' } } }, { g: { k: 50 } });
  ok(undel.s.k && !undel.g.k, 'edited after the delete: kept');
});

// ---- demos -------------------------------------------------------------------------------------------------
test('demo songs are valid, short and loop', function () {
  eq(D.list.length, 4);
  D.list.forEach(function (d) {
    var s = d.build(C), t = C.songTiming(s, 1, 44100);
    ok(!t.capped && t.seconds > 4 && t.seconds < 60, d.id + ' length ' + t.seconds);
    var n = 0; s.pats.forEach(function (p) { n += C.patternNotes(p); }); ok(n > 30, d.id + ' has notes');
    s.order.forEach(function (o) { ok(o < s.pats.length, 'order in range'); });
    eq(JSON.stringify(C.normSong(s).order), JSON.stringify(s.order));
  });
  var fan = D.list[3].build(C);
  ok(Math.abs(C.songTiming(fan, 2).seconds - 2 * C.songTiming(fan, 1).seconds) < 0.05, 'tempo reset at the top keeps every pass the same length');
});

console.log((process.exitCode ? 'chiptune: FAILED — ' : 'chiptune: ok — ') + passed + ' tests, ' + checks + ' checks');
