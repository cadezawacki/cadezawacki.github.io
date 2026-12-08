/* Chiptune Tracker — core (DOM-free). One file, four homes:
 *   - the page (window.__ChipCore): song model, editing, share codes, storage;
 *   - an AudioWorklet (registers 'chiptune-engine'): realtime playback;
 *   - a Worker (onmessage 'render'): chunked offline WAV export;
 *   - node (module.exports): the unit tests in chiptune.test.js.
 * The same Engine renders realtime and offline, so both give the same samples
 * at the same sample rate.
 *
 * Song model (whole-row patterns: a pattern holds all four channels; the order
 * list plays patterns in sequence and loops back to the loop point):
 *   { name, bpm 32–255, tpr 1–31 (ticks per row), swing 0–50 (%), loop (order index),
 *     order: [pattern index…] (1–128), pats: [{ len 1–64, d: Int16Array }] (≤ 64),
 *     inst: [instrument…] (≤ 32) }
 *   A row is 1/4 beat. Cell fields (F = 5 per cell, d[((ch * 64) + row) * 5 + f]):
 *     note 0 empty · 1 note-off · 12–119 (C-0 … B-8, MIDI numbering, 60 = C-4)
 *     inst 0 none · 1–32
 *     vol −1 none · 0–15
 *     fx 0 none · 1–13 (FX table) and its param 0–255.
 *   Instrument: { name, vol, arp, pit, duty: macros { v: [...], loop: −1 | i },
 *     rel (release ticks), duty0 (start duty / wave), wave: 32 × 0–15, vib { spd, dep, dly }, glide }
 *     vol 0–15 per tick (the last value holds; a loop repeats while the key is held),
 *     arp −12…+24 semitones, pit −32…+32 (1/16 semitone added per tick), duty 0–3.
 *
 * Synthesis: two PolyBLEP pulses (12.5/25/50/75 %), a 32-step wave channel
 * (triangle, the instrument's table, saw or sine), an LFSR noise channel (long
 * or periodic). Per-sample volume smoothing; mix → DC blocker → gentle 2-pole
 * low-pass → soft limiter (never above 1). No allocation on the audio path.
 */
(function () {
  'use strict';
  var G = typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this);

  // ===================================================================================
  // Constants
  // ===================================================================================
  var NCH = 4, NV = 8, F = 5, MAX_ROWS = 64, MAX_PATS = 64, MAX_ORDERS = 128, MAX_INST = 32;
  var MACRO_MAX = 32, WAVE_LEN = 32, MAX_SECONDS = 600;
  var OFF = 1, NOTE_LO = 12, NOTE_HI = 119;
  var KIND = [0, 0, 1, 2];                    // 0 pulse · 1 wave · 2 noise
  var CH_NAMES = ['Pulse 1', 'Pulse 2', 'Wave', 'Noise'];
  var CH_SHORT = ['P1', 'P2', 'WV', 'NZ'];
  var GAIN = [0.19, 0.27, 0.17];              // per kind at full volume
  var DUTY = [0.125, 0.25, 0.5, 0.75];
  var NAMES = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'];
  var MACROS = [
    { k: 'vol', name: 'Volume', min: 0, max: 15, def: 15 },
    { k: 'arp', name: 'Arpeggio', min: -12, max: 24, def: 0 },
    { k: 'pit', name: 'Pitch', min: -32, max: 32, def: 0 },
    { k: 'duty', name: 'Duty / wave', min: 0, max: 3, def: 2 }
  ];

  // Effects: own letters. cat: pitch · vol · time · flow (used for colors).
  var FX = [null,
    { k: 'A', name: 'Arpeggio', cat: 'pitch', p: 'xy', d: 'Cycles the note, +x and +y semitones, one step per tick.', ex: 'A37 minor · A47 major' },
    { k: 'U', name: 'Slide up', cat: 'pitch', p: 'xx', d: 'Raises the pitch by xx/16 semitone on every tick after the first.', ex: 'U10 = 1 semitone a tick' },
    { k: 'D', name: 'Slide down', cat: 'pitch', p: 'xx', d: 'Lowers the pitch by xx/16 semitone on every tick after the first.', ex: 'D08 = ½ semitone a tick' },
    { k: 'G', name: 'Glide to note', cat: 'pitch', p: 'xx', d: 'Slides from the sounding pitch to this row’s note at xx/16 semitone a tick, without restarting it. 00 keeps the last speed.', ex: 'G20' },
    { k: 'V', name: 'Vibrato', cat: 'pitch', p: 'xy', d: 'Wobbles the pitch: x = speed, y = depth in 1/8 semitone. 0 keeps the last value.', ex: 'V64' },
    { k: 'F', name: 'Fade', cat: 'vol', p: 'xy', d: 'Volume slide each tick after the first: x0 up by x/4 level, 0y down by y/4.', ex: 'F02 slow fade out' },
    { k: 'L', name: 'Level', cat: 'vol', p: '0x', d: 'Sets the volume to x (0–F), like the volume column.', ex: 'L08 half' },
    { k: 'W', name: 'Width / wave', cat: 'vol', p: '0x', d: 'Pulse duty 0 12.5 % · 1 25 % · 2 50 % · 3 75 %. Wave: 0 triangle · 1 instrument table · 2 saw · 3 sine. Noise: 0 long · 1 periodic.', ex: 'W01' },
    { k: 'C', name: 'Cut', cat: 'time', p: 'xx', d: 'Silences the note at tick xx of the row.', ex: 'C02 staccato' },
    { k: 'H', name: 'Hold back', cat: 'time', p: 'xx', d: 'Delays this row’s note by xx ticks (a flam or a late hit).', ex: 'H03' },
    { k: 'B', name: 'Break', cat: 'flow', p: 'xx', d: 'After this row, goes on to the next order at row xx.', ex: 'B00' },
    { k: 'J', name: 'Jump', cat: 'flow', p: 'xx', d: 'After this row, jumps to order xx (with B on the same row: to that row).', ex: 'J00 back to the top' },
    { k: 'T', name: 'Tempo', cat: 'flow', p: 'xx', d: '01–1F sets ticks per row; 20–FF sets the BPM.', ex: 'T04 · T96 = 150 BPM' }
  ];
  var FX_INDEX = {};
  for (var fi = 1; fi < FX.length; fi++) FX_INDEX[FX[fi].k] = fi;
  var FXA = 1, FXU = 2, FXD = 3, FXG = 4, FXV = 5, FXF = 6, FXL = 7, FXW = 8, FXC = 9, FXH = 10, FXB = 11, FXJ = 12, FXT = 13;

  // Tables (built once; the engine only reads them).
  var NOTE_FREQ = new Float64Array(128);
  for (var nf = 0; nf < 128; nf++) NOTE_FREQ[nf] = 440 * Math.pow(2, (nf - 69) / 12);
  var SIN64 = new Float64Array(64);
  for (var si = 0; si < 64; si++) SIN64[si] = Math.sin(si * Math.PI * 2 / 64);
  function stepTable(fn) { var t = new Float64Array(WAVE_LEN); for (var i = 0; i < WAVE_LEN; i++) t[i] = fn(i) / 7.5 - 1; return t; }
  var TRI = stepTable(function (i) { return i < 16 ? i : 31 - i; });
  var SAW = stepTable(function (i) { return Math.floor(i / 2); });
  var SINE = stepTable(function (i) { return Math.round(7.5 + 7.5 * Math.sin(i * Math.PI * 2 / 32)); });
  // Noise: the LFSR is clocked at 16 × the note's frequency, from a table so a
  // noise "note" maps to a fixed clock (C-0 … B-8).
  var NOISE_RATE = new Float64Array(128);
  for (var nr = 0; nr < 128; nr++) NOISE_RATE[nr] = NOTE_FREQ[nr] * 16;

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function int(x, a, b, d) { x = Math.round(+x); return isFinite(x) ? clamp(x, a, b) : d; }

  // ===================================================================================
  // Note math
  // ===================================================================================
  function noteFreq(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function noteName(n) {
    if (n === OFF) return 'OFF';
    if (!(n >= NOTE_LO && n <= NOTE_HI)) return '···';
    return NAMES[n % 12] + Math.floor(n / 12 - 1);
  }
  function parseNote(s) {
    var m = /^\s*([A-Ga-g])([-#b]?)(-?\d)\s*$/.exec(String(s || ''));
    if (!m) return /^\s*(off|===|\^\^)\s*$/i.test(String(s || '')) ? OFF : 0;
    var base = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1].toLowerCase()];
    var n = base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
    return n >= NOTE_LO && n <= NOTE_HI ? n : 0;
  }
  // A chip-style period register for a frequency: f = clock / (16 · (p + 1)).
  function periodFor(freq, clock) { return Math.max(0, Math.round(clock / (16 * freq)) - 1); }
  function periodFreq(p, clock) { return clock / (16 * (p + 1)); }

  // ===================================================================================
  // Song model
  // ===================================================================================
  function emptyMacro() { return { v: [], loop: -1 }; }
  function triWave() { var w = []; for (var i = 0; i < WAVE_LEN; i++) w.push(i < 16 ? i : 31 - i); return w; }
  function newInst(name) {
    return { name: name || 'Instrument', vol: emptyMacro(), arp: emptyMacro(), pit: emptyMacro(), duty: emptyMacro(),
      rel: 0, duty0: 2, wave: triWave(), vib: { spd: 0, dep: 0, dly: 0 }, glide: 0 };
  }
  function mk(name, o) {
    var i = newInst(name);
    if (o.vol) i.vol = { v: o.vol.slice(), loop: o.volLoop == null ? -1 : o.volLoop };
    if (o.arp) i.arp = { v: o.arp.slice(), loop: o.arpLoop == null ? -1 : o.arpLoop };
    if (o.pit) i.pit = { v: o.pit.slice(), loop: o.pitLoop == null ? -1 : o.pitLoop };
    if (o.duty) i.duty = { v: o.duty.slice(), loop: o.dutyLoop == null ? -1 : o.dutyLoop };
    if (o.rel != null) i.rel = o.rel;
    if (o.duty0 != null) i.duty0 = o.duty0;
    if (o.wave) i.wave = o.wave.slice();
    if (o.vib) i.vib = { spd: o.vib[0], dep: o.vib[1], dly: o.vib[2] };
    if (o.glide) i.glide = o.glide;
    return normInst(i);
  }
  // Instrument presets (original settings). `ch` = the channel they suit best.
  var PRESETS = [
    { id: 'lead', ch: 0, make: function () { return mk('Lead 25%', { vol: [15, 14, 13, 12, 12, 11], duty0: 1, vib: [6, 3, 10], rel: 5 }); } },
    { id: 'soft', ch: 1, make: function () { return mk('Soft square', { vol: [6, 9, 11, 12, 12, 11, 11, 10], duty0: 2, rel: 8 }); } },
    { id: 'pluck', ch: 0, make: function () { return mk('Pluck 12%', { vol: [15, 12, 10, 8, 6, 5, 4, 3, 2, 2, 1, 1, 0], duty: [1, 0], duty0: 0 }); } },
    { id: 'arpmaj', ch: 1, make: function () { return mk('Arp major', { vol: [12, 11, 10, 10, 9, 9, 8], arp: [0, 4, 7, 12], arpLoop: 0, duty0: 1, rel: 4 }); } },
    { id: 'arpmin', ch: 1, make: function () { return mk('Arp minor', { vol: [12, 11, 10, 10, 9, 9, 8], arp: [0, 3, 7, 12], arpLoop: 0, duty0: 1, rel: 4 }); } },
    { id: 'sweep', ch: 1, make: function () { return mk('Duty sweep', { vol: [5, 7, 9, 10, 11, 11, 10], duty: [0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1], dutyLoop: 0, rel: 12, vib: [4, 2, 16] }); } },
    { id: 'bell', ch: 0, make: function () { return mk('Chime', { vol: [15, 12, 10, 9, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], arp: [12, 0], duty0: 2, duty: [3, 2] }); } },
    { id: 'tribass', ch: 2, make: function () { return mk('Tri bass', { vol: [15], duty0: 0, rel: 2 }); } },
    { id: 'organ', ch: 2, make: function () { return mk('Wave organ', { vol: [15], duty0: 1, rel: 6, wave: [8, 11, 13, 14, 15, 14, 13, 12, 11, 11, 12, 12, 13, 12, 11, 9, 7, 4, 3, 3, 4, 4, 3, 3, 2, 1, 0, 0, 1, 2, 4, 6], vib: [5, 2, 12] }); } },
    { id: 'trikick', ch: 2, make: function () { return mk('Tri kick', { vol: [15, 15, 14, 12, 9, 5, 2, 0], arp: [24, 15, 8, 3, -2, -6, -10, -12], duty0: 0 }); } },
    { id: 'snare', ch: 3, make: function () { return mk('Noise snare', { vol: [15, 13, 11, 9, 7, 5, 4, 3, 2, 1, 0], arp: [4, 0, -2], duty0: 0 }); } },
    { id: 'hat', ch: 3, make: function () { return mk('Closed hat', { vol: [10, 6, 3, 1, 0], duty0: 0 }); } },
    { id: 'ohat', ch: 3, make: function () { return mk('Open hat', { vol: [10, 9, 8, 7, 6, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], duty0: 0, rel: 3 }); } },
    { id: 'tom', ch: 3, make: function () { return mk('Noise tom', { vol: [14, 12, 10, 8, 6, 4, 2, 1, 0], pit: [0, -6, -6, -6, -6, -6], duty0: 1 }); } }
  ];
  function preset(id) { for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i].make(); return newInst(); }
  function defaultInstruments() { return ['lead', 'soft', 'tribass', 'snare', 'hat', 'arpmaj'].map(preset); }

  function emptyPattern(len) {
    var d = new Int16Array(NCH * MAX_ROWS * F);
    for (var k = 2; k < d.length; k += F) d[k] = -1;
    return { len: int(len, 1, MAX_ROWS, 64), d: d };
  }
  function newSong(name) {
    return { name: name || 'Untitled', bpm: 125, tpr: 6, swing: 0, loop: 0, order: [0], pats: [emptyPattern(64)], inst: defaultInstruments() };
  }
  function idx(ch, row, f) { return (ch * MAX_ROWS + row) * F + f; }
  function normMacro(m, lo, hi) {
    var out = { v: [], loop: -1 };
    if (!m || typeof m !== 'object' || !m.v || typeof m.v.length !== 'number') return out;
    for (var i = 0; i < m.v.length && i < MACRO_MAX; i++) out.v.push(int(m.v[i], lo, hi, 0));
    var lp = Math.round(+m.loop);
    out.loop = isFinite(lp) && lp >= 0 && lp < out.v.length ? lp : -1;
    return out;
  }
  function normInst(o) {
    var i = newInst();
    if (!o || typeof o !== 'object') return i;
    i.name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 24) : 'Instrument';
    for (var k = 0; k < MACROS.length; k++) i[MACROS[k].k] = normMacro(o[MACROS[k].k], MACROS[k].min, MACROS[k].max);
    i.rel = int(o.rel, 0, 64, 0);
    i.duty0 = int(o.duty0, 0, 3, 2);
    if (o.wave && o.wave.length === WAVE_LEN) for (var w = 0; w < WAVE_LEN; w++) i.wave[w] = int(o.wave[w], 0, 15, 0);
    var vb = o.vib || {};
    i.vib = { spd: int(vb.spd, 0, 15, 0), dep: int(vb.dep, 0, 15, 0), dly: int(vb.dly, 0, 255, 0) };
    i.glide = int(o.glide, 0, 255, 0);
    return i;
  }
  function normPattern(p) {
    var q = emptyPattern(p && p.len);
    if (p && p.d && p.d.length === q.d.length) {
      for (var ch = 0; ch < NCH; ch++) for (var r = 0; r < MAX_ROWS; r++) {
        var b = idx(ch, r, 0), n = p.d[b] | 0;
        q.d[b] = n === OFF || (n >= NOTE_LO && n <= NOTE_HI) ? n : 0;
        q.d[b + 1] = int(p.d[b + 1], 0, MAX_INST, 0);
        var v = p.d[b + 2] | 0; q.d[b + 2] = v >= 0 && v <= 15 ? v : -1;
        var fx = p.d[b + 3] | 0; q.d[b + 3] = fx > 0 && fx < FX.length ? fx : 0;
        q.d[b + 4] = q.d[b + 3] ? int(p.d[b + 4], 0, 255, 0) : 0;
      }
    }
    return q;
  }
  function normSong(o) {
    var s = newSong();
    if (!o || typeof o !== 'object') return s;
    s.name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 48) : 'Untitled';
    s.bpm = int(o.bpm, 32, 255, 125);
    s.tpr = int(o.tpr, 1, 31, 6);
    s.swing = int(o.swing, 0, 50, 0);
    if (Array.isArray(o.pats) && o.pats.length) s.pats = o.pats.slice(0, MAX_PATS).map(normPattern);
    if (Array.isArray(o.inst)) s.inst = o.inst.slice(0, MAX_INST).map(normInst);
    var ord = Array.isArray(o.order) ? o.order.slice(0, MAX_ORDERS).map(function (x) { return int(x, 0, s.pats.length - 1, 0); }) : [];
    s.order = ord.length ? ord : [0];
    s.loop = int(o.loop, 0, s.order.length - 1, 0);
    return s;
  }
  function clonePattern(p) { return { len: p.len, d: new Int16Array(p.d) }; }
  function cloneInst(i) { return normInst(JSON.parse(JSON.stringify(i))); }
  function cloneSong(s) {
    return { name: s.name, bpm: s.bpm, tpr: s.tpr, swing: s.swing, loop: s.loop, order: s.order.slice(),
      pats: s.pats.map(clonePattern), inst: s.inst.map(cloneInst) };
  }
  function cell(p, ch, row) { var b = idx(ch, row, 0), d = p.d; return [d[b], d[b + 1], d[b + 2], d[b + 3], d[b + 4]]; }
  function setCell(p, ch, row, c) { var b = idx(ch, row, 0); for (var f = 0; f < F; f++) p.d[b + f] = c[f]; }
  function cellEmpty(p, ch, row) { var b = idx(ch, row, 0), d = p.d; return !d[b] && !d[b + 1] && d[b + 2] < 0 && !d[b + 3]; }
  function patternUsed(s, pi) { return s.order.indexOf(pi) >= 0; }
  function patternNotes(p) { var n = 0; for (var ch = 0; ch < NCH; ch++) for (var r = 0; r < p.len; r++) if (!cellEmpty(p, ch, r)) n++; return n; }

  // ===================================================================================
  // Engine
  // ===================================================================================
  function macroAt(m, t) {
    var n = m.v.length;
    if (t < n) return m.v[t];
    if (m.loop >= 0) return m.v[m.loop + (t - m.loop) % (n - m.loop)];
    return m.v[n - 1];
  }
  // Relative macros (pitch) add nothing after their end unless they loop.
  function macroRel(m, t) {
    var n = m.v.length;
    if (t < n) return m.v[t];
    if (m.loop >= 0) return m.v[m.loop + (t - m.loop) % (n - m.loop)];
    return 0;
  }

  function Voice(i) {
    this.i = i; this.kind = KIND[i % NCH];
    this.ph = 0; this.inc = 0; this.amp = 0; this.target = 0; this.duty = this.kind === 0 ? 2 : 0;
    this.lfsr = 1; this.nAcc = 0; this.nInc = 0; this.nOut = 1; this.nMode = 0;
    this.custom = new Float64Array(WAVE_LEN); this.table = TRI;
    this.peak = 0;
    this.clear();
  }
  Voice.prototype.clear = function () {
    this.on = false; this.rel = false; this.inst = -1; this.base = 60; this.vol = 15; this.mv = 15;
    this.ticks = 0; this.pitAcc = 0; this.relLeft = 0; this.relLen = 0; this.relFrom = 0; this.ivPh = 0;
    this.fxArp = false; this.arpX = 0; this.arpY = 0; this.arpOff = 0; this.slide = 0;
    this.glideTo = -1; this.glideSpd = 0; this.glideRow = false; this.glideAuto = 0;
    this.vibOn = false; this.vibSpd = 0; this.vibDep = 0; this.vibPh = 0; this.vibOff = 0;
    this.fade = 0; this.cutAt = -1; this.delayAt = -1; this.pN = 0; this.pI = 0; this.pV = -1; this.pL = -1; this.pG = false;
    this.dutyLock = false; this.freq = 0;
  };

  function Engine(sr) {
    this.sr = sr || 48000;
    this.song = null;
    this.v = [];
    for (var i = 0; i < NV; i++) this.v.push(new Voice(i));
    this.playing = false; this.mode = 0;      // 0 song · 1 loop the current pattern
    this.order = 0; this.row = 0; this.tick = 0; this.tickLeft = 0; this.frame = 0;
    this.bpm = 125; this.tpr = 6; this.swing = 0;
    this.brkRow = -1; this.jumpTo = -1; this.loops = 0; this.stopAfter = 0; this.endPending = false; this.endFrame = -1;
    this.mask = 15; this.master = 0.9; this.dry = false;
    // row events for the UI: ring of (frame, order, row, pattern)
    this.evN = 0; this.evF = new Float64Array(32); this.evO = new Int16Array(32); this.evR = new Int16Array(32); this.evP = new Int16Array(32);
    // scopes: 4 × 256 ring, written only while scopeOn
    this.scopeOn = false; this.scope = new Float32Array(NCH * 256); this.scopeW = 0;
    this.smooth = 1 - Math.exp(-1 / (this.sr * 0.002));
    // master chain state
    this.dcR = 1 - (2 * Math.PI * 12 / this.sr); this.dcX = 0; this.dcY = 0;
    var fc = Math.min(14000, this.sr * 0.3), w0 = 2 * Math.PI * fc / this.sr, q = 0.6, al = Math.sin(w0) / (2 * q), cw = Math.cos(w0), a0 = 1 + al;
    this.b0 = (1 - cw) / 2 / a0; this.b1 = (1 - cw) / a0; this.b2 = this.b0; this.a1 = -2 * cw / a0; this.a2 = (1 - al) / a0;
    this.z1 = 0; this.z2 = 0;
  }
  var EP = Engine.prototype;
  EP.setSong = function (s) {
    this.song = s;
    if (!this.playing) { this.bpm = s.bpm; this.tpr = s.tpr; }
    this.swing = s.swing;
  };
  EP.setPattern = function (i, p) { if (this.song && i >= 0 && i < MAX_PATS) this.song.pats[i] = p; };
  EP.inst = function (v) { var s = this.song; return s && v.inst >= 0 && v.inst < s.inst.length ? s.inst[v.inst] : null; };
  EP.play = function (order, row, mode) {
    var s = this.song;
    if (!s) return;
    this.mode = mode ? 1 : 0;
    this.order = clamp(order | 0, 0, s.order.length - 1);
    var p = s.pats[s.order[this.order]];
    this.row = clamp(row | 0, 0, (p ? p.len : 1) - 1);
    this.tick = 0; this.tickLeft = 0; this.bpm = s.bpm; this.tpr = s.tpr; this.swing = s.swing;
    this.loops = 0; this.endPending = false; this.endFrame = -1; this.brkRow = -1; this.jumpTo = -1;
    for (var i = 0; i < NCH; i++) { var v = this.v[i]; v.clear(); v.duty = v.kind === 0 ? 2 : 0; }
    this.playing = true;
  };
  EP.stop = function () {
    this.playing = false; this.endPending = false;
    for (var i = 0; i < NCH; i++) { this.v[i].on = false; this.v[i].target = 0; }
  };
  EP.anyVoice = function () {
    for (var i = 0; i < NV; i++) if (this.v[i].on || this.v[i].amp > 1e-4) return true;
    return false;
  };
  // Preview a note on voice 4–7 (the same synth as channel 0–3), outside the song.
  EP.noteOn = function (ch, n, inst) {
    var v = this.v[NCH + (ch & 3)];
    v.clear();
    this.trigger(v, n, inst + 1, -1, false);
    this.update(v);
  };
  EP.noteOff = function (ch) { var v = this.v[NCH + (ch & 3)]; if (v.on) this.release(v); };

  EP.start = function (v, keepPitch) {
    var ins = this.inst(v);
    v.on = true; v.rel = false; v.ticks = 0; v.pitAcc = 0; v.ivPh = 0; v.dutyLock = false;
    if (ins) {
      v.duty = ins.duty0;
      if (v.kind === 1) for (var w = 0; w < WAVE_LEN; w++) v.custom[w] = ins.wave[w] / 7.5 - 1;
    }
    if (v.kind === 2) { v.lfsr = 1; v.nAcc = 0; }
    if (!keepPitch) v.vibPh = 0;
  };
  EP.release = function (v) {
    var ins = this.inst(v);
    v.rel = true;
    v.relLen = ins ? ins.rel : 0; v.relLeft = v.relLen; v.relFrom = v.mv;
    if (!v.relLen) v.on = false;
  };
  EP.trigger = function (v, n, i, vol, glide) {
    if (i > 0) v.inst = i - 1;
    if (n === OFF) { if (v.on && !v.rel) this.release(v); }
    else if (n >= NOTE_LO) {
      var ins = this.inst(v);
      if (glide && v.on && !v.rel) { v.glideTo = n; v.glideAuto = 0; }
      else if (ins && ins.glide > 0 && v.on && !v.rel) { v.glideTo = n; v.glideAuto = ins.glide / 16; this.start(v, true); }
      else { v.base = n; v.glideTo = -1; v.glideAuto = 0; this.start(v, false); }
      if (vol < 0 && !glide) v.vol = 15;
    }
    if (vol >= 0) v.vol = vol;
  };

  // Reads the current row (tick 0): global effects first, then each channel.
  EP.doRow = function () {
    var s = this.song, pi = s.order[this.order], p = s.pats[pi], d = p.d, r = this.row, c, b, fx, fp;
    var k = this.evN & 31;
    this.evF[k] = this.frame + this.tickLeft; this.evO[k] = this.order; this.evR[k] = r; this.evP[k] = pi; this.evN++;
    this.brkRow = -1; this.jumpTo = -1;
    for (c = 0; c < NCH; c++) {
      b = idx(c, r, 0); fx = d[b + 3]; fp = d[b + 4];
      if (fx === FXT && fp > 0) { if (fp < 0x20) this.tpr = fp; else this.bpm = fp; }
      else if (fx === FXB) this.brkRow = fp;
      else if (fx === FXJ) this.jumpTo = fp;
    }
    for (c = 0; c < NCH; c++) {
      var v = this.v[c];
      b = idx(c, r, 0);
      var n = d[b], ins = d[b + 1], vol = d[b + 2];
      fx = d[b + 3]; fp = d[b + 4];
      v.fxArp = false; v.arpOff = 0; v.slide = 0; v.fade = 0; v.cutAt = -1; v.delayAt = -1; v.vibOn = false; v.vibOff = 0; v.glideRow = false;
      var lvl = -1;
      switch (fx) {
        case FXA: v.fxArp = fp > 0; v.arpX = fp >> 4; v.arpY = fp & 15; break;
        case FXU: v.slide = fp / 16; break;
        case FXD: v.slide = -fp / 16; break;
        case FXG: v.glideRow = true; if (fp) v.glideSpd = fp / 16; break;
        case FXV: v.vibOn = true; if (fp >> 4) v.vibSpd = fp >> 4; if (fp & 15) v.vibDep = fp & 15; break;
        case FXF: v.fade = (fp >> 4) ? (fp >> 4) / 4 : -(fp & 15) / 4; break;
        case FXL: lvl = Math.min(15, fp); break;
        case FXW: v.duty = fp & 3; v.dutyLock = true; break;
        case FXC: v.cutAt = fp; break;
        case FXH: v.delayAt = fp; break;
      }
      if (n || ins || vol >= 0) {
        if (fx === FXH && fp > 0) { v.pN = n; v.pI = ins; v.pV = vol; v.pL = lvl; v.pG = v.glideRow; lvl = -1; }
        else {
          this.trigger(v, n, ins, vol, v.glideRow);
          if (fx === FXW) { v.duty = fp & 3; v.dutyLock = true; }
        }
      }
      if (lvl >= 0) v.vol = lvl;
    }
  };
  // Per-tick effects of the song channels.
  EP.fxTick = function (t) {
    for (var c = 0; c < NCH; c++) {
      var v = this.v[c];
      if (v.delayAt === t && t > 0) {
        v.delayAt = -1;
        this.trigger(v, v.pN, v.pI, v.pV, v.pG);
        if (v.pL >= 0) v.vol = v.pL;
      }
      if (t > 0) {
        if (v.slide) v.base = clamp(v.base + v.slide, 0, 127);
        var spd = v.glideRow ? v.glideSpd : v.glideAuto;
        if (v.glideTo >= 0 && spd > 0) {
          if (v.base < v.glideTo) { v.base += spd; if (v.base >= v.glideTo) { v.base = v.glideTo; v.glideTo = -1; } }
          else { v.base -= spd; if (v.base <= v.glideTo) { v.base = v.glideTo; v.glideTo = -1; } }
        }
        if (v.fade) v.vol = clamp(v.vol + v.fade, 0, 15);
        if (v.vibOn) v.vibPh = (v.vibPh + v.vibSpd) & 63;
      }
      if (v.cutAt === t) v.vol = 0;
      v.arpOff = v.fxArp ? (t % 3 === 0 ? 0 : t % 3 === 1 ? v.arpX : v.arpY) : 0;
      v.vibOff = v.vibOn ? v.vibDep / 8 * SIN64[v.vibPh] : 0;
    }
  };
  // Instrument macros → the voice's frequency, duty and target amplitude.
  EP.update = function (v) {
    // Silent voices are parked here, at tick boundaries only, so the output never
    // depends on how the audio is cut into blocks.
    if (!v.on) { v.target = 0; if (v.amp < 1e-5) v.amp = 0; return; }
    var ins = this.inst(v), mv = 15, am = 0, iv = 0, t = v.ticks;
    if (v.rel) {
      if (v.relLen > 0) { mv = v.relFrom * v.relLeft / v.relLen; v.relLeft--; if (v.relLeft < 0) { v.on = false; mv = 0; } }
      else { v.on = false; mv = 0; }
    } else if (ins && ins.vol.v.length) mv = macroAt(ins.vol, t);
    if (!v.rel) v.mv = mv;
    if (ins) {
      if (ins.arp.v.length) am = macroAt(ins.arp, t);
      if (ins.pit.v.length) v.pitAcc += macroRel(ins.pit, t) / 16;
      if (!v.dutyLock && ins.duty.v.length) v.duty = macroAt(ins.duty, t) & 3;
      if (ins.vib.dep > 0 && t >= ins.vib.dly) { iv = ins.vib.dep / 8 * SIN64[v.ivPh]; v.ivPh = (v.ivPh + ins.vib.spd) & 63; }
    }
    var p = clamp(v.base + v.arpOff + am + v.pitAcc + v.vibOff + iv, 0, 127);
    v.freq = noteFreq(p);
    if (v.kind === 2) {
      v.nMode = v.duty & 1;
      v.nInc = Math.min(8, v.freq * 16 / this.sr);
    } else {
      v.inc = Math.min(0.45, v.freq / this.sr);
      if (v.kind === 1) v.table = v.duty === 0 ? TRI : v.duty === 1 ? v.custom : v.duty === 2 ? SAW : SINE;
    }
    var audible = v.i >= NCH || (this.mask >> v.i) & 1;
    v.target = audible ? (v.vol / 15) * (mv / 15) * GAIN[v.kind] : 0;
    if (v.target === 0 && v.amp < 1e-5) v.amp = 0;
    v.ticks++;
  };
  // Samples in the current tick: rows alternate long/short with swing.
  EP.tickSamples = function () {
    var pair = 2 * this.sr * 60 / (this.bpm * 4);
    var sw = 0.5 + this.swing / 200;
    var row = this.playing ? ((this.row & 1) ? pair * (1 - sw) : pair * sw) : pair / 2;
    return row / this.tpr;
  };
  EP.advanceRow = function () {
    var s = this.song, o = this.order, r = this.row, no, nr;
    if (this.jumpTo >= 0) { no = this.jumpTo; nr = this.brkRow >= 0 ? this.brkRow : 0; }
    else if (this.brkRow >= 0) { no = o + 1; nr = this.brkRow; }
    else {
      no = o; nr = r + 1;
      if (nr >= s.pats[s.order[o]].len) { nr = 0; no = o + 1; }
    }
    if (this.mode === 1 && no !== o) { no = o; if (this.jumpTo >= 0 && this.brkRow < 0) nr = 0; }
    if (no >= s.order.length) no = s.loop < s.order.length ? s.loop : 0;
    var pl = s.pats[s.order[no]].len;
    if (nr >= pl) nr = 0;
    if (no < o || (no === o && nr <= r)) {
      this.loops++;
      if (this.stopAfter && this.loops >= this.stopAfter) this.endPending = true;
    }
    this.order = no; this.row = nr;
  };
  // One tick: returns its length in samples.
  EP.doTick = function () {
    if (this.endPending) {
      this.endPending = false; this.playing = false;
      for (var e = 0; e < NCH; e++) if (this.v[e].on && !this.v[e].rel) this.release(this.v[e]);
    }
    var len;
    if (this.playing && this.song) {
      if (this.tick === 0) this.doRow();
      this.fxTick(this.tick);
      for (var i = 0; i < NV; i++) this.update(this.v[i]);
      len = this.tickSamples();
      if (++this.tick >= this.tpr) { this.tick = 0; this.advanceRow(); }
    } else {
      for (var j = 0; j < NV; j++) this.update(this.v[j]);
      len = this.tickSamples();
    }
    return len;
  };

  // The voices into out[off … off+n), summed (no master chain yet).
  EP.synth = function (out, off, n) {
    var k = this.smooth, end = off + n, sc = this.scopeOn, scope = this.scope;
    for (var vi = 0; vi < NV; vi++) {
      var v = this.v[vi], a = v.amp, tg = v.target, i, y, pk = v.peak;
      if (a === 0 && tg === 0) continue;
      var sOff = vi < NCH ? vi * 256 : -1, sw = this.scopeW;
      if (v.kind === 0) {
        var ph = v.ph, inc = v.inc, dd = DUTY[v.duty], dc = 2 * dd - 1, t2, x;
        for (i = off; i < end; i++) {
          a += (tg - a) * k;
          y = ph < dd ? 1 : -1;
          if (ph < inc) { x = ph / inc; y += x + x - x * x - 1; } else if (ph > 1 - inc) { x = (ph - 1) / inc; y += x * x + x + x + 1; }
          t2 = ph - dd; if (t2 < 0) t2 += 1;
          if (t2 < inc) { x = t2 / inc; y -= x + x - x * x - 1; } else if (t2 > 1 - inc) { x = (t2 - 1) / inc; y -= x * x + x + x + 1; }
          y = (y - dc) * a;
          out[i] += y;
          if (y > pk) pk = y; else if (-y > pk) pk = -y;
          if (sc && sOff >= 0) scope[sOff + ((sw + i - off) & 255)] = y;
          ph += inc; if (ph >= 1) ph -= 1;
        }
        v.ph = ph;
      } else if (v.kind === 1) {
        var ph1 = v.ph, inc1 = v.inc, tb = v.table;
        for (i = off; i < end; i++) {
          a += (tg - a) * k;
          y = tb[(ph1 * WAVE_LEN) | 0] * a;
          out[i] += y;
          if (y > pk) pk = y; else if (-y > pk) pk = -y;
          if (sc && sOff >= 0) scope[sOff + ((sw + i - off) & 255)] = y;
          ph1 += inc1; if (ph1 >= 1) ph1 -= 1;
        }
        v.ph = ph1;
      } else {
        var acc = v.nAcc, ninc = v.nInc, lf = v.lfsr, tap = v.nMode ? 6 : 1, o = v.nOut, st, sum, q;
        for (i = off; i < end; i++) {
          a += (tg - a) * k;
          acc += ninc; st = acc | 0; acc -= st;
          if (st > 0) {
            sum = 0;
            for (q = 0; q < st; q++) {
              lf = (lf >> 1) | ((((lf ^ (lf >> tap)) & 1)) << 14);
              sum += (lf & 1) ? -1 : 1;
            }
            o = sum / st;
          }
          y = o * a;
          out[i] += y;
          if (y > pk) pk = y; else if (-y > pk) pk = -y;
          if (sc && sOff >= 0) scope[sOff + ((sw + i - off) & 255)] = y;
        }
        v.nAcc = acc; v.lfsr = lf; v.nOut = o;
      }
      v.amp = a; v.peak = pk;
    }
    if (sc) this.scopeW = (this.scopeW + n) & 255;
  };
  // DC blocker → 2-pole low-pass → master gain → soft limiter (|y| ≤ 1).
  EP.masterChain = function (out, off, n) {
    var dcR = this.dcR, dx = this.dcX, dy = this.dcY, b0 = this.b0, b1 = this.b1, b2 = this.b2, a1 = this.a1, a2 = this.a2, z1 = this.z1, z2 = this.z2, g = this.master;
    for (var i = off, end = off + n; i < end; i++) {
      var x = out[i];
      var h = x - dx + dcR * dy; dx = x; dy = h;
      var y = b0 * h + z1; z1 = b1 * h - a1 * y + z2; z2 = b2 * h - a2 * y;
      y *= g;
      if (y !== y) { y = 0; dx = dy = z1 = z2 = 0; }
      out[i] = softLimit(y);
    }
    this.dcX = dx; this.dcY = dy; this.z1 = z1; this.z2 = z2;
  };
  var KNEE = 0.72;
  function softLimit(y) {
    var a = y < 0 ? -y : y;
    if (a <= KNEE) return y;
    var r = KNEE + (1 - KNEE) * Math.tanh((a - KNEE) / (1 - KNEE));
    if (r > 1) r = 1;
    return y < 0 ? -r : r;
  }
  // Renders n samples into out[off…]: the only entry point for audio.
  EP.render = function (out, off, n) {
    var end = off + n, i = off, run;
    if (!this.dry) for (var z = off; z < end; z++) out[z] = 0;
    while (i < end) {
      if (this.tickLeft <= 0) {
        this.tickLeft += this.doTick();
        if (this.endPending && this.endFrame < 0) this.endFrame = Math.round(this.frame + this.tickLeft);
      }
      run = Math.ceil(this.tickLeft);
      if (run > end - i) run = end - i;
      if (run < 1) run = 1;
      if (!this.dry) this.synth(out, i, run);
      i += run; this.tickLeft -= run; this.frame += run;
    }
    if (!this.dry) this.masterChain(out, off, n);
  };

  // ===================================================================================
  // Timing + offline render
  // ===================================================================================
  // Plays the song (dry: no synthesis) until it has looped `loops` times.
  function songTiming(song, loops, sr) {
    sr = sr || 44100;
    var e = new Engine(sr), buf = new Float32Array(4096), cap = sr * MAX_SECONDS;
    e.dry = true; e.setSong(song); e.play(0, 0, 0); e.stopAfter = Math.max(1, loops | 0);
    while (e.endFrame < 0 && e.frame < cap) e.render(buf, 0, buf.length);
    var frames = e.endFrame >= 0 ? e.endFrame : cap;
    return { frames: frames, seconds: frames / sr, capped: e.endFrame < 0, sr: sr };
  }
  function Renderer(song, opts) {
    opts = opts || {};
    this.sr = opts.sr || 44100;
    this.loops = Math.max(1, opts.loops | 0);
    var t = songTiming(song, this.loops, this.sr);
    this.songFrames = t.frames; this.capped = t.capped;
    this.tail = opts.tail == null ? Math.round(this.sr * 0.6) : opts.tail;
    this.total = this.songFrames + this.tail;
    this.fade = Math.min(this.total, Math.round(this.sr * 0.01));
    this.eng = new Engine(this.sr);
    this.eng.setSong(song); this.eng.play(0, 0, 0); this.eng.stopAfter = this.loops;
    if (opts.mask != null) this.eng.mask = opts.mask;
    this.pos = 0;
  }
  // Fills out (from 0) with the next samples; returns how many (0 = done).
  Renderer.prototype.next = function (out) {
    var n = Math.min(out.length, this.total - this.pos);
    if (n <= 0) return 0;
    // Stop the sequencer exactly at the song's end (so the tail is release only).
    var e = this.eng, m = 0;
    while (m < n) {
      var lim = n - m;
      if (e.playing && this.pos + m < this.songFrames) lim = Math.min(lim, this.songFrames - (this.pos + m));
      else if (e.playing) { e.playing = false; for (var c = 0; c < NCH; c++) if (e.v[c].on && !e.v[c].rel) e.release(e.v[c]); }
      e.render(out, m, lim);
      m += lim;
    }
    var f0 = this.total - this.fade;
    for (var i = 0; i < n; i++) { var p = this.pos + i; if (p >= f0) out[i] *= (this.total - p) / this.fade; }
    this.pos += n;
    return n;
  };
  function renderAll(song, opts) {
    var r = new Renderer(song, opts), out = new Float32Array(r.total), buf = new Float32Array(8192), n, at = 0;
    while ((n = r.next(buf)) > 0) { out.set(buf.subarray(0, n), at); at += n; }
    return out;
  }
  function hashSamples(f32) {
    var h = 0x811c9dc5;
    for (var i = 0; i < f32.length; i++) {
      var s = Math.round(clamp(f32[i], -1, 1) * 32767) & 0xffff;
      h ^= s & 255; h = Math.imul(h, 0x01000193);
      h ^= s >> 8; h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16);
  }

  // ===================================================================================
  // WAV (16-bit PCM mono)
  // ===================================================================================
  function wavHeader(view, frames, sr) {
    var bytes = frames * 2;
    function s4(o, s) { for (var i = 0; i < 4; i++) view.setUint8(o + i, s.charCodeAt(i)); }
    s4(0, 'RIFF'); view.setUint32(4, 36 + bytes, true); s4(8, 'WAVE');
    s4(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, sr, true); view.setUint32(28, sr * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    s4(36, 'data'); view.setUint32(40, bytes, true);
  }
  function writePCM(view, at, f32, n) {
    for (var i = 0; i < n; i++) {
      var x = f32[i]; x = x > 1 ? 1 : x < -1 ? -1 : (x === x ? x : 0);
      view.setInt16(44 + (at + i) * 2, x < 0 ? -Math.round(-x * 32767) : Math.round(x * 32767), true);
    }
  }
  function encodeWAV(f32, sr) {
    var buf = new ArrayBuffer(44 + f32.length * 2), view = new DataView(buf);
    wavHeader(view, f32.length, sr); writePCM(view, 0, f32, f32.length);
    return buf;
  }
  function wavInfo(buf) {
    var v = new DataView(buf);
    function s4(o) { return String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3)); }
    if (buf.byteLength < 44 || s4(0) !== 'RIFF' || s4(8) !== 'WAVE' || s4(12) !== 'fmt ' || s4(36) !== 'data') return null;
    return { riffSize: v.getUint32(4, true), fmt: v.getUint16(20, true), channels: v.getUint16(22, true), sr: v.getUint32(24, true),
      byteRate: v.getUint32(28, true), align: v.getUint16(32, true), bits: v.getUint16(34, true), dataBytes: v.getUint32(40, true),
      frames: v.getUint32(40, true) / 2 };
  }

  // ===================================================================================
  // Share codes: binary → LZSS → base64url, with a CRC-32 that import checks.
  //   chip1.<base64url payload>.<crc32 hex>
  // ===================================================================================
  var CRC_T = null;
  function crc32(bytes) {
    if (!CRC_T) { CRC_T = new Int32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC_T[n] = c; } }
    var crc = -1;
    for (var i = 0; i < bytes.length; i++) crc = CRC_T[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
    return (crc ^ -1) >>> 0;
  }
  function utf8(s) {
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) { var d = s.charCodeAt(i + 1); if (d >= 0xdc00 && d < 0xe000) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; } }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return out;
  }
  function fromUtf8(b) {
    var s = '', i = 0;
    while (i < b.length) {
      var c = b[i++];
      if (c >= 0xf0) c = (c & 7) << 18 | (b[i++] & 63) << 12 | (b[i++] & 63) << 6 | (b[i++] & 63);
      else if (c >= 0xe0) c = (c & 15) << 12 | (b[i++] & 63) << 6 | (b[i++] & 63);
      else if (c >= 0xc0) c = (c & 31) << 6 | (b[i++] & 63);
      s += String.fromCodePoint ? String.fromCodePoint(c) : String.fromCharCode(c);
    }
    return s;
  }
  function packSong(s) {
    var b = [], i, k;
    function str(t, max) { var u = utf8(String(t || '')).slice(0, max); b.push(u.length); for (var j = 0; j < u.length; j++) b.push(u[j]); }
    function macro(m) { b.push(m.v.length, m.loop < 0 ? 255 : m.loop); for (var j = 0; j < m.v.length; j++) b.push((m.v[j] + 128) & 255); }
    b.push(1);                                    // format version
    str(s.name, 96);
    b.push(s.bpm, s.tpr, s.swing, s.loop, s.order.length - 1);
    for (i = 0; i < s.order.length; i++) b.push(s.order[i]);
    b.push(s.inst.length);
    for (i = 0; i < s.inst.length; i++) {
      var it = s.inst[i];
      str(it.name, 48);
      b.push(it.rel, it.duty0, it.vib.spd, it.vib.dep, it.vib.dly, it.glide);
      for (k = 0; k < MACROS.length; k++) macro(it[MACROS[k].k]);
      for (k = 0; k < WAVE_LEN; k += 2) b.push(it.wave[k] << 4 | it.wave[k + 1]);
    }
    b.push(s.pats.length);
    for (i = 0; i < s.pats.length; i++) {
      var p = s.pats[i];
      b.push(p.len);
      for (var ch = 0; ch < NCH; ch++) {
        var rows = [];
        for (var r = 0; r < p.len; r++) if (!cellEmpty(p, ch, r)) rows.push(r);
        b.push(rows.length);
        for (k = 0; k < rows.length; k++) {
          var c = cell(p, ch, rows[k]), mask = (c[0] ? 1 : 0) | (c[1] ? 2 : 0) | (c[2] >= 0 ? 4 : 0) | (c[3] ? 8 : 0);
          b.push(rows[k], mask);
          if (mask & 1) b.push(c[0]);
          if (mask & 2) b.push(c[1]);
          if (mask & 4) b.push(c[2]);
          if (mask & 8) b.push(c[3], c[4]);
        }
      }
    }
    return new Uint8Array(b);
  }
  function unpackSong(bytes) {
    var at = 0, i, k;
    function u8() { if (at >= bytes.length) throw new Error('truncated'); return bytes[at++]; }
    function str() { var n = u8(), a = []; for (var j = 0; j < n; j++) a.push(u8()); return fromUtf8(a); }
    function macro() { var n = u8(), lp = u8(), v = []; for (var j = 0; j < n; j++) v.push(u8() - 128); return { v: v, loop: lp === 255 ? -1 : lp }; }
    if (u8() !== 1) throw new Error('version');
    var o = { name: str(), bpm: u8(), tpr: u8(), swing: u8(), loop: u8(), order: [], pats: [], inst: [] };
    var no = u8() + 1;
    for (i = 0; i < no; i++) o.order.push(u8());
    var ni = u8();
    for (i = 0; i < ni; i++) {
      var it = { name: str(), rel: u8(), duty0: u8(), vib: { spd: u8(), dep: u8(), dly: u8() }, glide: u8(), wave: [] };
      for (k = 0; k < MACROS.length; k++) it[MACROS[k].k] = macro();
      for (k = 0; k < WAVE_LEN / 2; k++) { var w = u8(); it.wave.push(w >> 4, w & 15); }
      o.inst.push(it);
    }
    var np = u8();
    for (i = 0; i < np; i++) {
      var p = emptyPattern(u8());
      for (var ch = 0; ch < NCH; ch++) {
        var cnt = u8();
        for (k = 0; k < cnt; k++) {
          var r = u8(), mask = u8(), b0 = idx(ch, r & 63, 0);
          if (mask & 1) p.d[b0] = u8();
          if (mask & 2) p.d[b0 + 1] = u8();
          if (mask & 4) p.d[b0 + 2] = u8();
          if (mask & 8) { p.d[b0 + 3] = u8(); p.d[b0 + 4] = u8(); }
        }
      }
      o.pats.push(p);
    }
    return normSong(o);
  }
  // LZSS: a flag byte per 8 tokens (1 = match); a match is 2 bytes: 12-bit
  // distance − 1 and 4-bit length − 3 (3…18). Starts with the raw length (varint).
  function lzPack(src) {
    var n = src.length, out = [], head = new Int32Array(4096).fill(-1), prev = new Int32Array(n || 1), i = 0;
    var v = n; do { var b7 = v & 127; v = Math.floor(v / 128); out.push(v ? b7 | 128 : b7); } while (v);
    function hash(p) { return ((src[p] << 8) ^ (src[p + 1] << 4) ^ src[p + 2]) & 4095; }
    var flagAt = -1, bit = 8;
    function token(isMatch) { if (bit === 8) { flagAt = out.length; out.push(0); bit = 0; } if (isMatch) out[flagAt] |= 1 << bit; bit++; }
    function insert(p) { if (p + 2 < n) { var h = hash(p); prev[p] = head[h]; head[h] = p; } }
    while (i < n) {
      var best = 0, dist = 0;
      if (i + 2 < n) {
        var cand = head[hash(i)], tries = 48;
        while (cand >= 0 && i - cand <= 4096 && tries-- > 0) {
          var l = 0;
          while (l < 18 && i + l < n && src[cand + l] === src[i + l]) l++;
          if (l > best) { best = l; dist = i - cand; if (l === 18) break; }
          cand = prev[cand];
        }
      }
      if (best >= 3) {
        token(true);
        out.push(((dist - 1) >> 4) & 255, ((dist - 1) & 15) << 4 | (best - 3));
        for (var q = 0; q < best; q++) insert(i + q);
        i += best;
      } else { token(false); out.push(src[i]); insert(i); i++; }
    }
    return new Uint8Array(out);
  }
  function lzUnpack(src) {
    var at = 0, n = 0, mul = 1, b;
    do { if (at >= src.length) throw new Error('truncated'); b = src[at++]; n += (b & 127) * mul; mul *= 128; } while (b & 128);
    if (n > 4e6) throw new Error('too big');
    var out = new Uint8Array(n), o = 0;
    while (o < n) {
      if (at >= src.length) throw new Error('truncated');
      var flags = src[at++];
      for (var bit = 0; bit < 8 && o < n; bit++) {
        if (flags & (1 << bit)) {
          if (at + 1 >= src.length) throw new Error('truncated');
          var b1 = src[at++], b2 = src[at++], dist = ((b1 << 4) | (b2 >> 4)) + 1, len = (b2 & 15) + 3;
          if (dist > o) throw new Error('bad reference');
          for (var k = 0; k < len && o < n; k++) { out[o] = out[o - dist]; o++; }
        } else { if (at >= src.length) throw new Error('truncated'); out[o++] = src[at++]; }
      }
    }
    return out;
  }
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function b64url(bytes) {
    var s = '', i;
    for (i = 0; i + 2 < bytes.length; i += 3) {
      var v = bytes[i] << 16 | bytes[i + 1] << 8 | bytes[i + 2];
      s += B64[v >> 18 & 63] + B64[v >> 12 & 63] + B64[v >> 6 & 63] + B64[v & 63];
    }
    var r = bytes.length - i;
    if (r === 1) { var a = bytes[i] << 16; s += B64[a >> 18 & 63] + B64[a >> 12 & 63]; }
    else if (r === 2) { var c = bytes[i] << 16 | bytes[i + 1] << 8; s += B64[c >> 18 & 63] + B64[c >> 12 & 63] + B64[c >> 6 & 63]; }
    return s;
  }
  function fromB64url(s) {
    var out = [], acc = 0, bits = 0;
    for (var i = 0; i < s.length; i++) {
      var v = B64.indexOf(s[i]);
      if (v < 0) throw new Error('bad character');
      acc = (acc << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); }
    }
    return new Uint8Array(out);
  }
  function hex8(n) { return ('0000000' + n.toString(16)).slice(-8); }
  function toCode(song) {
    var z = lzPack(packSong(song));
    return 'chip1.' + b64url(z) + '.' + hex8(crc32(z));
  }
  // → { song } or { error: 'format' | 'checksum' | 'damaged' }
  function fromCode(text) {
    var t = String(text || '').replace(/```[a-z]*|title:[^\n]*/gi, '').replace(/\s+/g, '');
    var m = /chip1\.([A-Za-z0-9_-]+)\.([0-9a-fA-F]{8})/.exec(t);
    if (!m) return { error: 'format' };
    var z;
    try { z = fromB64url(m[1]); } catch (e) { return { error: 'format' }; }
    if (hex8(crc32(z)) !== m[2].toLowerCase()) return { error: 'checksum' };
    try { return { song: unpackSong(lzUnpack(z)) }; } catch (e2) { return { error: 'damaged' }; }
  }
  // A ```chiptune block for the note, the code wrapped at 64 characters.
  function codeBlock(song, code) {
    code = code || toCode(song);
    var lines = [];
    for (var i = 0; i < code.length; i += 64) lines.push(code.slice(i, i + 64));
    return '```chiptune\ntitle: ' + String(song.name).replace(/[\r\n`]/g, ' ') + '\n' + lines.join('\n') + '\n```';
  }
  // Every ```chiptune block in a text → [{ from, to, title, code }]
  function findBlocks(text) {
    var out = [], re = /^```chiptune[^\n]*\n([\s\S]*?)^```[ \t]*$/gm, m;
    while ((m = re.exec(text))) {
      var body = m[1], tm = /^title:\s*(.*)$/m.exec(body);
      out.push({ from: m.index, to: m.index + m[0].length, title: tm ? tm[1].trim() : '', code: body.replace(/^title:.*$/m, '').replace(/\s+/g, '') });
    }
    return out;
  }

  // ===================================================================================
  // Editing: selections, clipboard, transpose, interpolate, fill, rows; undo / redo
  // ===================================================================================
  // sel = { c0, c1, r0, r1 } inclusive, any order
  function normSel(sel, p) {
    var c0 = Math.min(sel.c0, sel.c1), c1 = Math.max(sel.c0, sel.c1), r0 = Math.min(sel.r0, sel.r1), r1 = Math.max(sel.r0, sel.r1);
    return { c0: clamp(c0, 0, NCH - 1), c1: clamp(c1, 0, NCH - 1), r0: clamp(r0, 0, p.len - 1), r1: clamp(r1, 0, p.len - 1) };
  }
  function copyRange(p, sel) {
    var s = normSel(sel, p), w = s.c1 - s.c0 + 1, h = s.r1 - s.r0 + 1, d = new Int16Array(w * h * F);
    for (var c = 0; c < w; c++) for (var r = 0; r < h; r++) for (var f = 0; f < F; f++) d[(c * h + r) * F + f] = p.d[idx(s.c0 + c, s.r0 + r, f)];
    return { w: w, h: h, d: d };
  }
  function clearCell(p, ch, row) { var b = idx(ch, row, 0); p.d[b] = 0; p.d[b + 1] = 0; p.d[b + 2] = -1; p.d[b + 3] = 0; p.d[b + 4] = 0; }
  function clearRange(p, sel) {
    var s = normSel(sel, p);
    for (var c = s.c0; c <= s.c1; c++) for (var r = s.r0; r <= s.r1; r++) clearCell(p, c, r);
  }
  // Pastes clip with its top-left at (ch, row); clipped to the pattern. mix: only into empty cells.
  function pasteClip(p, ch, row, clip, mix) {
    var n = 0;
    for (var c = 0; c < clip.w; c++) for (var r = 0; r < clip.h; r++) {
      var tc = ch + c, tr = row + r;
      if (tc >= NCH || tr >= p.len) continue;
      if (mix && !cellEmpty(p, tc, tr)) continue;
      for (var f = 0; f < F; f++) p.d[idx(tc, tr, f)] = clip.d[(c * clip.h + r) * F + f];
      n++;
    }
    return n;
  }
  function transpose(p, sel, semis) {
    var s = normSel(sel, p), n = 0;
    for (var c = s.c0; c <= s.c1; c++) for (var r = s.r0; r <= s.r1; r++) {
      var b = idx(c, r, 0), v = p.d[b];
      if (v >= NOTE_LO) { var t = clamp(v + semis, NOTE_LO, NOTE_HI); if (t !== v) { p.d[b] = t; n++; } }
    }
    return n;
  }
  // Volumes from the first row's to the last row's, every row between (per channel).
  function interpolateVol(p, sel) {
    var s = normSel(sel, p), n = 0;
    if (s.r1 - s.r0 < 2) return 0;
    for (var c = s.c0; c <= s.c1; c++) {
      var a = p.d[idx(c, s.r0, 2)], z = p.d[idx(c, s.r1, 2)];
      if (a < 0 && z < 0) continue;
      if (a < 0) a = 15; if (z < 0) z = 15;
      for (var r = s.r0 + 1; r < s.r1; r++) {
        var v = Math.round(a + (z - a) * (r - s.r0) / (s.r1 - s.r0));
        if (p.d[idx(c, r, 2)] !== v) { p.d[idx(c, r, 2)] = v; n++; }
      }
    }
    return n;
  }
  // Tiles the clip over the selection (rows and channels repeat).
  function fillClip(p, sel, clip) {
    var s = normSel(sel, p), n = 0;
    if (!clip || !clip.w || !clip.h) return 0;
    for (var c = s.c0; c <= s.c1; c++) for (var r = s.r0; r <= s.r1; r++) {
      var cc = (c - s.c0) % clip.w, rr = (r - s.r0) % clip.h;
      for (var f = 0; f < F; f++) p.d[idx(c, r, f)] = clip.d[(cc * clip.h + rr) * F + f];
      n++;
    }
    return n;
  }
  // Insert: rows from `row` move down one (the last falls off). Pull: rows below move up.
  function insertRow(p, c0, c1, row) {
    for (var c = c0; c <= c1; c++) {
      for (var r = p.len - 1; r > row; r--) for (var f = 0; f < F; f++) p.d[idx(c, r, f)] = p.d[idx(c, r - 1, f)];
      clearCell(p, c, row);
    }
  }
  function pullRow(p, c0, c1, row) {
    for (var c = c0; c <= c1; c++) {
      for (var r = row; r < p.len - 1; r++) for (var f = 0; f < F; f++) p.d[idx(c, r, f)] = p.d[idx(c, r + 1, f)];
      clearCell(p, c, p.len - 1);
    }
  }

  // Undo history of snapshots: { k: 'pat', i, b, a } (a pattern) · { k: 'inst', i, b, a } ·
  // { k: 'song', b, a } (the whole song, packed). `meta` rides along (cursor, view).
  function History(limit) { this.u = []; this.r = []; this.limit = limit || 200; }
  History.prototype.push = function (e) { this.u.push(e); if (this.u.length > this.limit) this.u.shift(); this.r.length = 0; };
  History.prototype.canUndo = function () { return this.u.length > 0; };
  History.prototype.canRedo = function () { return this.r.length > 0; };
  History.prototype.clear = function () { this.u.length = 0; this.r.length = 0; };
  function applySnap(song, e, which) {
    var x = e[which];
    if (e.k === 'pat') song.pats[e.i] = clonePattern(x);
    else if (e.k === 'inst') song.inst[e.i] = cloneInst(x);
    else if (e.k === 'song') { var s = unpackSong(x); for (var key in s) if (Object.prototype.hasOwnProperty.call(s, key)) song[key] = s[key]; }
  }
  History.prototype.undo = function (song) { var e = this.u.pop(); if (!e) return null; applySnap(song, e, 'b'); this.r.push(e); return e; };
  History.prototype.redo = function (song) { var e = this.r.pop(); if (!e) return null; applySnap(song, e, 'a'); this.u.push(e); return e; };
  function snap(song, k, i) {
    if (k === 'pat') return clonePattern(song.pats[i]);
    if (k === 'inst') return cloneInst(song.inst[i]);
    return packSong(song);
  }
  function snapEqual(k, x, y) {
    if (k === 'inst') return JSON.stringify(x) === JSON.stringify(y);
    var a = k === 'pat' ? x.d : x, b = k === 'pat' ? y.d : y;
    if (k === 'pat' && x.len !== y.len) return false;
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  // ===================================================================================
  // Sync: { v: 1, s: { id: { n, m, z, c } }, g: { id: ms } } — newest edit wins per song,
  // deletions leave a tombstone; codes above `max` characters stay on their device (c: '').
  // ===================================================================================
  function syncMerge(a, b) {
    var out = { v: 1, s: {}, g: {} }, id, k;
    [a, b].forEach(function (x) {
      if (!x || typeof x !== 'object') return;
      var g = x.g && typeof x.g === 'object' ? x.g : {};
      for (k in g) if (Object.prototype.hasOwnProperty.call(g, k) && +g[k] > (out.g[k] || 0)) out.g[k] = +g[k];
    });
    [a, b].forEach(function (x) {
      if (!x || !x.s || typeof x.s !== 'object') return;
      for (id in x.s) {
        if (!Object.prototype.hasOwnProperty.call(x.s, id)) continue;
        var e = x.s[id];
        if (!e || typeof e !== 'object' || !(+e.m > 0)) continue;
        var cur = out.s[id];
        if (!cur || +e.m > cur.m || (+e.m === cur.m && (e.c || '').length > (cur.c || '').length)) {
          out.s[id] = { n: String(e.n || 'Untitled').slice(0, 48), m: +e.m, z: +e.z || 0, c: typeof e.c === 'string' ? e.c : '' };
        }
      }
    });
    for (id in out.g) if (out.s[id] && out.s[id].m <= out.g[id]) delete out.s[id];
    for (id in out.s) delete out.g[id];
    return out;
  }

  // Messages from the page to an engine (the worklet's port, or the fallback in the page).
  function engineMsg(e, m) {
    var s = e.song;
    switch (m && m.t) {
      case 'song': e.setSong(m.song); break;
      case 'pat': e.setPattern(m.i, m.p); break;
      case 'inst': if (s) s.inst[m.i] = m.inst; break;
      case 'insts': if (s) s.inst = m.inst; break;
      case 'meta':
        if (s) { s.bpm = m.bpm; s.tpr = m.tpr; s.swing = m.swing; s.loop = m.loop; s.order = m.order; e.swing = m.swing; if (!e.playing) { e.bpm = m.bpm; e.tpr = m.tpr; } }
        if (e.playing && s && e.order >= s.order.length) { e.order = 0; e.row = 0; e.tick = 0; }
        break;
      case 'play': e.play(m.o, m.r, m.mode); break;
      case 'stop': e.stop(); break;
      case 'on': e.noteOn(m.ch, m.n, m.i); break;
      case 'off': e.noteOff(m.ch); break;
      case 'mask': e.mask = m.mask; break;
      case 'scope': e.scopeOn = !!m.on; break;
    }
    // A pattern may have shrunk under the playhead.
    if (e.playing && s) { var p = s.pats[s.order[e.order]]; if (!p) { e.order = 0; e.row = 0; } else if (e.row >= p.len) { e.row = 0; e.tick = 0; } }
  }

  // ===================================================================================
  // Exports
  // ===================================================================================
  var Core = {
    NCH: NCH, NV: NV, F: F, MAX_ROWS: MAX_ROWS, MAX_PATS: MAX_PATS, MAX_ORDERS: MAX_ORDERS, MAX_INST: MAX_INST,
    MACRO_MAX: MACRO_MAX, WAVE_LEN: WAVE_LEN, OFF: OFF, NOTE_LO: NOTE_LO, NOTE_HI: NOTE_HI, KIND: KIND,
    CH_NAMES: CH_NAMES, CH_SHORT: CH_SHORT, DUTY: DUTY, FX: FX, FX_INDEX: FX_INDEX, MACROS: MACROS, PRESETS: PRESETS,
    NOTE_FREQ: NOTE_FREQ, NOISE_RATE: NOISE_RATE, TRI: TRI, SAW: SAW, SINE: SINE, MAX_SECONDS: MAX_SECONDS,
    clamp: clamp, noteFreq: noteFreq, noteName: noteName, parseNote: parseNote, periodFor: periodFor, periodFreq: periodFreq,
    newInst: newInst, preset: preset, defaultInstruments: defaultInstruments, emptyPattern: emptyPattern, newSong: newSong,
    normSong: normSong, normInst: normInst, normPattern: normPattern, cloneSong: cloneSong, clonePattern: clonePattern, cloneInst: cloneInst,
    idx: idx, cell: cell, setCell: setCell, cellEmpty: cellEmpty, clearCell: clearCell, patternUsed: patternUsed, patternNotes: patternNotes,
    macroAt: macroAt, macroRel: macroRel, Engine: Engine, songTiming: songTiming, Renderer: Renderer, renderAll: renderAll,
    hashSamples: hashSamples, softLimit: softLimit, wavHeader: wavHeader, writePCM: writePCM, encodeWAV: encodeWAV, wavInfo: wavInfo,
    crc32: crc32, packSong: packSong, unpackSong: unpackSong, lzPack: lzPack, lzUnpack: lzUnpack, b64url: b64url, fromB64url: fromB64url,
    toCode: toCode, fromCode: fromCode, codeBlock: codeBlock, findBlocks: findBlocks,
    normSel: normSel, copyRange: copyRange, clearRange: clearRange, pasteClip: pasteClip, transpose: transpose,
    interpolateVol: interpolateVol, fillClip: fillClip, insertRow: insertRow, pullRow: pullRow,
    History: History, snap: snap, snapEqual: snapEqual, syncMerge: syncMerge, engineMsg: engineMsg
  };

  // ---- home 1: node ----
  if (typeof module !== 'undefined' && module.exports) { module.exports = Core; return; }

  // ---- home 2: AudioWorklet ----
  if (typeof registerProcessor === 'function' && typeof AudioWorkletProcessor === 'function') {
    var ChipProcessor = class extends AudioWorkletProcessor {
      constructor() {
        super();
        this.eng = new Engine(G.sampleRate);
        this.alive = true; this.blocks = 0; this.sent = 0; this.posted = false;
        var self = this;
        this.port.onmessage = function (e) { self.msg(e.data); };
      }
      msg(m) {
        if (m && m.t === 'bye') { this.alive = false; return; }
        if (m && m.t === 'play') this.sent = this.eng.evN;
        engineMsg(this.eng, m);
      }
      process(inputs, outputs) {
        var out = outputs[0], L = out[0];
        if (!L) return this.alive;
        var e = this.eng, base = G.currentFrame - e.frame;
        e.render(L, 0, L.length);
        for (var c = 1; c < out.length; c++) out[c].set(L);
        while (this.sent < e.evN) {
          var k = this.sent & 31;
          this.port.postMessage({ t: 'row', f: base + e.evF[k], o: e.evO[k], r: e.evR[k], p: e.evP[k] });
          this.sent++;
        }
        if (++this.blocks >= 12 && (e.playing || e.anyVoice())) {
          this.blocks = 0;
          var lv = [e.v[0].peak, e.v[1].peak, e.v[2].peak, e.v[3].peak];
          for (var i = 0; i < NV; i++) e.v[i].peak = 0;
          this.port.postMessage({ t: 'lv', f: G.currentFrame, lv: lv, sc: e.scopeOn ? e.scope.slice() : null, w: e.scopeW, playing: e.playing });
          this.posted = true;
        } else if (!e.playing && this.posted && !e.anyVoice()) {
          this.posted = false;
          this.port.postMessage({ t: 'idle' });
        }
        return this.alive;
      }
    };
    registerProcessor('chiptune-engine', ChipProcessor);
    return;
  }

  // ---- home 3: Worker (export) ----
  if (typeof window === 'undefined' && typeof importScripts === 'function' && typeof postMessage === 'function') {
    var job = null;
    G.onmessage = function (ev) {
      var m = ev.data || {};
      if (m.t !== 'render') return;
      try {
        var r = new Renderer(m.song, { sr: m.sr, loops: m.loops, mask: m.mask }), total = r.total;
        var buf = new ArrayBuffer(44 + total * 2), view = new DataView(buf), chunk = new Float32Array(Math.round(r.sr / 2)), at = 0, n;
        wavHeader(view, total, r.sr);
        job = m.id;
        postMessage({ t: 'start', id: m.id, total: total, capped: r.capped });
        while ((n = r.next(chunk)) > 0) {
          writePCM(view, at, chunk, n); at += n;
          postMessage({ t: 'progress', id: m.id, done: at, total: total });
        }
        postMessage({ t: 'done', id: m.id, buf: buf, frames: total, sr: r.sr }, [buf]);
      } catch (err) { postMessage({ t: 'error', id: m.id, msg: String(err && err.message || err) }); }
      job = null;
    };
    return;
  }

  // ---- home 4: the page ----
  if (typeof window !== 'undefined') window.__ChipCore = Core;
})();
