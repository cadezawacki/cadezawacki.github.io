/* Piano & Synth — a playable keyboard instrument for Cade.txt.
 *
 * Every sound is synthesized live with the Web Audio API (no samples): a
 * grand-ish piano (additive partials, two detuned strings, hammer noise and a
 * brightness that decays), an FM electric piano, a drawbar organ (nine
 * drawbars folded into one periodic wave), strings, a warm pad, a lead, a bass,
 * FM bells, mallets and a Karplus–Strong plucked string. Shared effects: a
 * stereo chorus, a convolution reverb whose impulse is generated here, and a
 * soft clipper on the master.
 *
 * Input: mouse, multi-touch (slide across keys for a glissando; how far down a
 * key you press sets the velocity), the computer keyboard (two rows laid out
 * like a piano: Z S X D C … and Q 2 W 3 E …) and Web MIDI (note on / off,
 * velocity, sustain pedal). Learning helpers: note names, a highlighted scale,
 * chord mode (one key plays a chord), the name of the chord you hold, and a
 * metronome.
 *
 * Record a phrase (looper style: recording during loop playback overdubs),
 * quantize it, loop it, save it into the note as a ```melody block, load or play
 * any block in the open note, and export the phrase as WAV (OfflineAudioContext)
 * or as a standard MIDI file.
 *
 * Timing: everything is scheduled on the audio clock — live notes at
 * currentTime, phrase playback and the metronome through a 25 ms lookahead
 * timer. Envelopes are analytic (Core.envAt), so a release that interrupts an
 * attack or a decay starts from the exact current level: no clicks. The
 * AudioContext is created on the first sound-making gesture, suspended after a
 * minute of silence, and faded out and closed when the panel closes.
 *
 * The ```melody text format (all of it optional except the notes):
 *
 *   ```melody
 *   title: Evening sketch
 *   tempo: 92 · voice: epiano · time: 4/4
 *   1: mf E4/8 D4 C4 D4 E4 E4 E4/4 | D4/8 D4 D4/4 E4/8 G4 G4/4 |
 *   2: p [C3 G3]/1 | [G2 D3]/1 |
 *   ```
 *
 *   Notes are scientific pitch names (C4 = middle C; # or b accidentals).
 *   A duration follows a slash as a note value — 1 whole, 2 half, 4 quarter,
 *   8, 16, 32, 64 — with an optional dot (or two) and `t` for a triplet; `~`
 *   ties values (`C4/2~8`). A duration sticks until the next one is written.
 *   `r` is a rest, `[C4 E4 G4]` a chord, `|` an optional bar line, ppp … fff
 *   set the loudness of the notes after them, and `//` starts a comment.
 *   `N:` puts a line in lane N; lanes play together from the start, and a line
 *   without a label continues the last lane.
 *
 * Core (below) is DOM-free and unit-tested: node txt/widgets/piano/piano.test.js
 */
(function () {
  'use strict';

  // =========================================================================
  // Core — pure model + math. No DOM, no Web Audio, no Cade.
  // =========================================================================
  var Core = (function () {
    var PPQ = 96, WHOLE = PPQ * 4;            // ticks per quarter note / whole note
    var MAX_NOTES = 5000, MAX_LANES = 16, MAX_TICKS = 1e7;
    var LO_MIDI = 21, HI_MIDI = 108;          // A0 … C8, the 88 keys
    var SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    var FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
    var MIXED = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    var BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
    var hasOwn = Object.prototype.hasOwnProperty;

    function own(o, k) { return hasOwn.call(o, k); }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function num(v, d) { v = typeof v === 'string' && v.trim() === '' ? NaN : +v; return isFinite(v) ? v : d; }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function pc(m) { return ((m % 12) + 12) % 12; }
    function isBlack(m) { return BLACK[pc(m)] === 1; }
    function octaveOf(m) { return Math.floor(m / 12) - 1; }
    function spellTable(spell) { return spell === 'flat' ? FLAT : spell === 'sharp' ? SHARP : MIXED; }
    function pcName(p, spell) { return spellTable(spell)[pc(p)]; }
    function noteName(m, spell) { return pcName(m, spell) + octaveOf(m); }

    // ---- pitch ----------------------------------------------------------------
    var LETTER = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
    var ACC = { '': 0, '#': 1, '♯': 1, '##': 2, 'x': 2, 'b': -1, '♭': -1, 'bb': -2 };
    var NOTE_RE = /^([A-Ga-g])(##|bb|#|b|♯|♭|x)?(-?\d)$/;
    // 'C#4' → 61 (C4 = 60). NaN when it isn't a note in 0…127.
    function parseNote(s) {
      var m = NOTE_RE.exec(String(s == null ? '' : s).trim());
      if (!m) return NaN;
      var midi = (+m[3] + 1) * 12 + LETTER[m[1].toLowerCase()] + ACC[m[2] || ''];
      return midi >= 0 && midi <= 127 ? midi : NaN;
    }
    function freq(m, a4) { return (a4 || 440) * Math.pow(2, (m - 69) / 12); }
    function midiOf(f, a4) { return 69 + 12 * Math.log(f / (a4 || 440)) / Math.LN2; }

    // ---- computer keyboard: two rows laid out like a piano (KeyboardEvent.code) --
    var LOWER_ROW = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM', 'Comma', 'KeyL', 'Period', 'Semicolon', 'Slash'];
    var UPPER_ROW = ['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP', 'BracketLeft', 'Equal', 'BracketRight'];
    var KEYMAP = {}, LOWER_AT = {}, UPPER_AT = {};
    LOWER_ROW.forEach(function (c, i) { KEYMAP[c] = i; LOWER_AT[i] = c; });
    UPPER_ROW.forEach(function (c, i) { KEYMAP[c] = 12 + i; UPPER_AT[12 + i] = c; });
    var CODE_LABEL = { Comma: ',', Period: '.', Semicolon: ';', Slash: '/', BracketLeft: '[', BracketRight: ']', Equal: '=' };
    function codeOffset(code) { return own(KEYMAP, code) ? KEYMAP[code] : -1; }
    function codeLabel(code) {
      if (!code) return '';
      if (own(CODE_LABEL, code)) return CODE_LABEL[code];
      var m = /^(?:Key|Digit)(.)$/.exec(code);
      return m ? m[1] : '';
    }
    // The code that plays semitone offset `off` above the base. In two-row mode the
    // bottom row takes the Z row (its last C is ','), the top row the Q row.
    function codeFor(off, rows, row) {
      if (rows === 2 && row === 0) return LOWER_AT[off] || UPPER_AT[off] || '';
      return off >= 12 ? (UPPER_AT[off] || LOWER_AT[off] || '') : (LOWER_AT[off] || UPPER_AT[off] || '');
    }

    // ---- keyboard layout -----------------------------------------------------------
    // Black keys sit on the boundary between two white keys, nudged like a real
    // keyboard (C# and F# lean left, D# and A# right). Fractions of a white key.
    var BLACK_NUDGE = { 1: -0.1, 3: 0.1, 6: -0.12, 8: 0, 10: 0.12 };
    var BLACK_W = 0.6, BLACK_H = 0.62;
    function rowsFor(octaves, rows) {
      rows = rows === 2 ? 2 : 1;
      var per = rows === 2 ? Math.max(1, Math.ceil(octaves / 2)) : Math.max(1, octaves);
      return { rows: rows, per: per };
    }
    // o: { lo (a C), octaves, rows (1|2), width, height, gap }. Row 0 is the lowest
    // range and sits at the bottom. Every row runs C … C (so the shared C shows twice).
    function layout(o) {
      var rf = rowsFor(Math.max(1, o.octaves | 0), o.rows), rows = rf.rows, per = rf.per;
      var W = Math.max(1, +o.width || 1), H = Math.max(1, +o.height || 1), gap = rows === 2 ? Math.max(0, +o.gap || 0) : 0;
      var rowH = (H - gap * (rows - 1)) / rows, keys = [], ww = 0;
      for (var r = 0; r < rows; r++) {
        var lo = o.lo + r * 12 * per, hi = lo + 12 * per, y = (rows - 1 - r) * (rowH + gap);
        var whites = [], m;
        for (m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
        ww = W / whites.length;
        whites.forEach(function (wm, i) { keys.push({ m: wm, row: r, black: false, x: i * ww, y: y, w: ww, h: rowH }); });
        for (m = lo; m <= hi; m++) {
          if (!isBlack(m)) continue;
          var left = whites.indexOf(m - 1), cx = (left + 1 + BLACK_NUDGE[pc(m)]) * ww, bw = ww * BLACK_W;
          keys.push({ m: m, row: r, black: true, x: cx - bw / 2, y: y, w: bw, h: rowH * BLACK_H });
        }
      }
      return { keys: keys, rows: rows, per: per, lo: o.lo, hi: o.lo + 12 * per * rows, whiteW: ww, width: W, height: H, rowH: rowH };
    }
    function keyAt(lay, x, y) {
      var i, k;
      for (i = 0; i < lay.keys.length; i++) { k = lay.keys[i]; if (k.black && x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) return k; }
      for (i = 0; i < lay.keys.length; i++) { k = lay.keys[i]; if (!k.black && x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) return k; }
      return null;
    }
    // Pressing further down a key plays it louder (like the leverage of a real key).
    function velAt(k, y) { return clamp(0.28 + 0.72 * (y - k.y) / (k.h || 1), 0.08, 1); }
    // How many octaves fit (single row), from the panel width and a minimum white key.
    function autoOctaves(width, minWhite) {
      return clamp(Math.floor((width / (minWhite || 24) - 1) / 7), 2, 4);
    }
    // White-key index on the 88-key board (A0 = 0 … C8 = 51) — the overview strip.
    function whiteIndex(m) {
      var n = 0;
      for (var k = LO_MIDI; k < m; k++) if (!isBlack(k)) n++;
      return n;
    }

    // ---- scales & chords -------------------------------------------------------------
    // rel: the scale root's distance above its relative major (spelling: flats or sharps).
    var SCALES = [
      { id: 'major', name: 'Major', steps: [0, 2, 4, 5, 7, 9, 11], rel: 0 },
      { id: 'minor', name: 'Natural minor', steps: [0, 2, 3, 5, 7, 8, 10], rel: 9 },
      { id: 'harmonic', name: 'Harmonic minor', steps: [0, 2, 3, 5, 7, 8, 11], rel: 9 },
      { id: 'melodic', name: 'Melodic minor', steps: [0, 2, 3, 5, 7, 9, 11], rel: 9 },
      { id: 'dorian', name: 'Dorian', steps: [0, 2, 3, 5, 7, 9, 10], rel: 2 },
      { id: 'phrygian', name: 'Phrygian', steps: [0, 1, 3, 5, 7, 8, 10], rel: 4 },
      { id: 'lydian', name: 'Lydian', steps: [0, 2, 4, 6, 7, 9, 11], rel: 5 },
      { id: 'mixolydian', name: 'Mixolydian', steps: [0, 2, 4, 5, 7, 9, 10], rel: 7 },
      { id: 'locrian', name: 'Locrian', steps: [0, 1, 3, 5, 6, 8, 10], rel: 11 },
      { id: 'pentmaj', name: 'Major pentatonic', steps: [0, 2, 4, 7, 9], rel: 0 },
      { id: 'pentmin', name: 'Minor pentatonic', steps: [0, 3, 5, 7, 10], rel: 9 },
      { id: 'blues', name: 'Blues', steps: [0, 3, 5, 6, 7, 10], rel: 9 },
      { id: 'whole', name: 'Whole tone', steps: [0, 2, 4, 6, 8, 10], rel: -1 },
      { id: 'chromatic', name: 'Chromatic', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], rel: -1 }
    ];
    var SCALE_BY = {};
    SCALES.forEach(function (s) { SCALE_BY[s.id] = s; });
    function scaleSet(root, id) {
      var s = SCALE_BY[id], out = [];
      for (var i = 0; i < 12; i++) out.push(false);
      if (!s) return out;
      s.steps.forEach(function (st) { out[pc(root + st)] = true; });
      return out;
    }
    // 'flat' for the flat keys (F, Bb, Eb, Ab, Db majors and their modes), else 'sharp'
    // ('mixed' — the everyday C# Eb F# Ab Bb — when there's no scale).
    function spelling(root, id) {
      var s = SCALE_BY[id];
      if (!s) return 'mixed';
      if (s.rel < 0) return 'sharp';
      var maj = pc(root - s.rel);
      return [5, 10, 3, 8, 1].indexOf(maj) >= 0 ? 'flat' : maj === 0 ? 'mixed' : 'sharp';
    }

    var CHORDS = [
      { id: 'maj', name: 'Major', sym: '', steps: [0, 4, 7] },
      { id: 'min', name: 'Minor', sym: 'm', steps: [0, 3, 7] },
      { id: 'dim', name: 'Diminished', sym: 'dim', steps: [0, 3, 6] },
      { id: 'aug', name: 'Augmented', sym: 'aug', steps: [0, 4, 8] },
      { id: 'sus2', name: 'Suspended 2nd', sym: 'sus2', steps: [0, 2, 7] },
      { id: 'sus4', name: 'Suspended 4th', sym: 'sus4', steps: [0, 5, 7] },
      { id: '5', name: 'Power chord (5th)', sym: '5', steps: [0, 7] },
      { id: '6', name: 'Major 6th', sym: '6', steps: [0, 4, 7, 9] },
      { id: 'm6', name: 'Minor 6th', sym: 'm6', steps: [0, 3, 7, 9] },
      { id: '7', name: 'Dominant 7th', sym: '7', steps: [0, 4, 7, 10] },
      { id: 'maj7', name: 'Major 7th', sym: 'maj7', steps: [0, 4, 7, 11] },
      { id: 'm7', name: 'Minor 7th', sym: 'm7', steps: [0, 3, 7, 10] },
      { id: 'mmaj7', name: 'Minor-major 7th', sym: 'm(maj7)', steps: [0, 3, 7, 11] },
      { id: 'm7b5', name: 'Half-diminished 7th', sym: 'm7♭5', steps: [0, 3, 6, 10] },
      { id: 'dim7', name: 'Diminished 7th', sym: 'dim7', steps: [0, 3, 6, 9] },
      { id: '7sus4', name: 'Dominant 7th sus4', sym: '7sus4', steps: [0, 5, 7, 10] },
      { id: 'add9', name: 'Add 9', sym: 'add9', steps: [0, 4, 7, 14] },
      { id: '9', name: 'Dominant 9th', sym: '9', steps: [0, 4, 7, 10, 14] },
      { id: 'maj9', name: 'Major 9th', sym: 'maj9', steps: [0, 4, 7, 11, 14] },
      { id: 'm9', name: 'Minor 9th', sym: 'm9', steps: [0, 3, 7, 10, 14] }
    ];
    var CHORD_BY = {};
    CHORDS.forEach(function (c) { CHORD_BY[c.id] = c; });
    // Chord mode choices (CHORDS plus these).
    var CHORD_MODES = [{ id: 'oct', name: 'Octave', steps: [0, 12] }, { id: 'dia3', name: 'Diatonic triad (scale)' }, { id: 'dia7', name: 'Diatonic 7th (scale)' }];
    function isChordMode(id) { return own(CHORD_BY, id) || id === 'oct' || id === 'dia3' || id === 'dia7'; }
    // Stack thirds inside the scale on `midi` (a single note when it isn't in the scale).
    function diatonic(midi, root, scaleId, size) {
      var s = SCALE_BY[scaleId] || SCALE_BY.major, st = s.steps, len = st.length;
      var idx = st.indexOf(pc(midi - root));
      if (idx < 0) return [midi];
      var out = [];
      for (var k = 0; k < size; k++) {
        var d = idx + 2 * k;
        out.push(midi + st[d % len] + 12 * Math.floor(d / len) - st[idx]);
      }
      return out;
    }
    // The notes chord mode plays for one key: inv moves that many of the lowest notes up an octave.
    function chordNotes(midi, id, inv, root, scaleId) {
      var notes;
      if (id === 'dia3' || id === 'dia7') notes = diatonic(midi, root || 0, scaleId, id === 'dia7' ? 4 : 3);
      else if (id === 'oct') notes = [midi, midi + 12];
      else if (own(CHORD_BY, id)) notes = CHORD_BY[id].steps.map(function (s) { return midi + s; });
      else notes = [midi];
      inv = Math.max(0, inv | 0);
      if (notes.length > 1 && id !== 'oct') {
        inv = Math.min(inv, notes.length - 1);
        for (var i = 0; i < inv; i++) notes[i] += 12;
        notes.sort(function (a, b) { return a - b; });
      }
      return notes.filter(function (n) { return n >= 0 && n <= 127; });
    }
    var INTERVALS = ['Unison', 'Minor 2nd', 'Major 2nd', 'Minor 3rd', 'Major 3rd', 'Perfect 4th', 'Tritone', 'Perfect 5th', 'Minor 6th', 'Major 6th', 'Minor 7th', 'Major 7th'];
    function uniqSorted(ms) {
      var seen = {}, out = [];
      ms.forEach(function (m) { if (!seen[m]) { seen[m] = 1; out.push(m); } });
      return out.sort(function (a, b) { return a - b; });
    }
    // The chord a set of held notes spells: { name, root, id } (slash chord when the
    // bass isn't the root), or null.
    function detectChord(midis, spell) {
      var ms = uniqSorted(midis);
      if (ms.length < 2) return null;
      var bass = pc(ms[0]), pcs = uniqSorted(ms.map(pc));
      if (pcs.length < 2) return null;
      var cands = [bass].concat(pcs.filter(function (p) { return p !== bass; }));
      for (var i = 0; i < cands.length; i++) {
        var r = cands[i], rel = uniqSorted(pcs.map(function (p) { return pc(p - r); })).join(',');
        for (var j = 0; j < CHORDS.length; j++) {
          var c = CHORDS[j], tpl = uniqSorted(c.steps.map(pc)).join(',');
          if (tpl === rel) {
            return { name: pcName(r, spell) + c.sym + (r !== bass ? '/' + pcName(bass, spell) : ''), root: r, id: c.id };
          }
        }
      }
      return null;
    }
    // A readout for held notes: { title, detail }.
    function describe(midis, spell) {
      var ms = uniqSorted(midis);
      if (!ms.length) return { title: '', detail: '' };
      var names = ms.map(function (m) { return noteName(m, spell); }).join(' ');
      if (ms.length === 1) return { title: noteName(ms[0], spell), detail: freq(ms[0]).toFixed(1) + ' Hz' };
      var ch = ms.length > 2 ? detectChord(ms, spell) : null;
      if (ch) return { title: ch.id === '5' ? pcName(ch.root, spell) + ' power chord' : ch.name, detail: names };
      if (ms.length === 2) {
        var iv = ms[1] - ms[0];
        return { title: iv % 12 === 0 ? (iv === 12 ? 'Octave' : (iv / 12) + ' octaves') : INTERVALS[iv % 12] + (iv > 12 ? ' (+' + Math.floor(iv / 12) + ' oct)' : ''), detail: names };
      }
      return { title: '', detail: names };
    }

    // ---- envelope (analytic: what the scheduled automation is at any moment) ----------
    // e: { a, d, s, peak } — a linear attack to peak, then an exponential decay toward
    // s·peak with time constant d/4 (so `d` is roughly the time to get there).
    function envAt(e, dt) {
      if (!(dt > 0)) return 0;
      var a = Math.max(0.001, e.a);
      if (dt < a) return e.peak * dt / a;
      var sl = e.peak * clamp(e.s, 0, 1);
      return sl + (e.peak - sl) * Math.exp(-(dt - a) / Math.max(1e-4, e.d / 4));
    }

    // ---- voice allocation --------------------------------------------------------------
    // States: 'held' (key down), 'sus' (key up, pedal down), 'rel' (releasing until end).
    // Stealing: a releasing voice first (the one released longest ago), then a pedal-held
    // one, then the oldest held voice. Re-striking a key always replaces its old voice.
    function Allocator(max) { this.max = Math.max(1, max | 0); this.v = []; this.seq = 0; }
    Allocator.prototype.find = function (key) {
      for (var i = 0; i < this.v.length; i++) if (this.v[i].key === key) return this.v[i];
      return null;
    };
    Allocator.prototype.byId = function (id) {
      for (var i = 0; i < this.v.length; i++) if (this.v[i].id === id) return this.v[i];
      return null;
    };
    Allocator.prototype.drop = function (id) {
      for (var i = 0; i < this.v.length; i++) if (this.v[i].id === id) { this.v.splice(i, 1); return true; }
      return false;
    };
    Allocator.prototype.victim = function () {
      var best = null, rank = { rel: 0, sus: 1, held: 2 };
      this.v.forEach(function (x) {
        if (!best) { best = x; return; }
        var a = rank[x.st], b = rank[best.st];
        if (a < b || (a === b && (x.st === 'rel' ? x.rt < best.rt : x.t < best.t))) best = x;
      });
      return best;
    };
    // → { id, stolen: [ids to silence now] }
    Allocator.prototype.on = function (key, t) {
      var stolen = [], old;
      while ((old = this.find(key))) { stolen.push(old.id); this.drop(old.id); }
      while (this.v.length >= this.max) { var x = this.victim(); stolen.push(x.id); this.drop(x.id); }
      var id = ++this.seq;
      this.v.push({ id: id, key: key, t: t, st: 'held', rt: Infinity, end: Infinity });
      return { id: id, stolen: stolen };
    };
    // Key up: → the id to release now, or null (nothing sounding, or the pedal holds it).
    Allocator.prototype.off = function (key, t, pedal) {
      var x = this.find(key);
      if (!x || x.st !== 'held') return null;
      if (pedal) { x.st = 'sus'; return null; }
      x.st = 'rel'; x.rt = t;
      return x.id;
    };
    // Pedal up: every voice it was holding starts its release.
    Allocator.prototype.pedalUp = function (t) {
      var out = [];
      this.v.forEach(function (x) { if (x.st === 'sus') { x.st = 'rel'; x.rt = t; out.push(x.id); } });
      return out;
    };
    Allocator.prototype.release = function (id, t) {
      var x = this.byId(id);
      if (x && x.st !== 'rel') { x.st = 'rel'; x.rt = t; }
      return !!x;
    };
    Allocator.prototype.setEnd = function (id, t) { var x = this.byId(id); if (x) x.end = t; };
    // Forget voices that have finished; → their ids.
    Allocator.prototype.reap = function (now) {
      var out = [];
      this.v = this.v.filter(function (x) { if (x.end <= now) { out.push(x.id); return false; } return true; });
      return out;
    };
    Allocator.prototype.ids = function () { return this.v.map(function (x) { return x.id; }); };
    Allocator.prototype.count = function () { return this.v.length; };
    Allocator.prototype.state = function (id) { var x = this.byId(id); return x ? x.st : null; };

    // ---- phrases ---------------------------------------------------------------------
    // { title, bpm, voice, ts: [beats, unit], len (ticks), db (organ drawbars), notes: [{ n, t, d, v }] }
    // t / d in ticks (PPQ per quarter note), v = MIDI velocity 1…127.
    function barTicks(ts) { return Math.round((ts && ts[0] || 4) * WHOLE / (ts && ts[1] || 4)); }
    function beatTicks(ts) { return Math.round(WHOLE / (ts && ts[1] || 4)); }
    function noteCmp(a, b) { return a.t - b.t || a.n - b.n || b.d - a.d; }
    function phraseEnd(p) {
      var e = 0;
      (p.notes || []).forEach(function (x) { if (x.t + x.d > e) e = x.t + x.d; });
      return e;
    }
    function ticksToSec(ticks, bpm) { return ticks * 60 / ((bpm || 96) * PPQ); }
    function phraseSecs(p) { return ticksToSec(p.len, p.bpm); }
    function emptyPhrase() { return { title: '', bpm: 96, voice: 'piano', ts: [4, 4], len: 0, db: '', notes: [] }; }
    function validTs(ts) {
      return Array.isArray(ts) && ts.length === 2 && (ts[0] | 0) === ts[0] && ts[0] >= 1 && ts[0] <= 16 && [2, 4, 8, 16].indexOf(ts[1]) >= 0;
    }
    function normNote(x) {
      if (!isObj(x)) return null;
      var n = Math.round(num(x.n, NaN)), t = Math.round(num(x.t, NaN)), d = Math.round(num(x.d, NaN)), v = Math.round(num(x.v, 80));
      if (!(n >= 0 && n <= 127) || !(t >= 0 && t <= MAX_TICKS) || !(d >= 1 && d <= MAX_TICKS)) return null;
      return { n: n, t: t, d: d, v: clamp(v, 1, 127) };
    }
    // Same pitch twice at once: keep one (the longer, louder); an earlier note that runs
    // into a later one of the same pitch is cut where the later one starts.
    function fixOverlaps(notes) {
      var by = {}, out = [];
      notes.slice().sort(function (a, b) { return a.n - b.n || a.t - b.t || b.d - a.d; }).forEach(function (x) {
        var prev = by[x.n];
        if (prev && prev.t === x.t) { prev.d = Math.max(prev.d, x.d); prev.v = Math.max(prev.v, x.v); return; }
        if (prev && prev.t + prev.d > x.t) prev.d = x.t - prev.t;
        var c = { n: x.n, t: x.t, d: x.d, v: x.v };
        by[x.n] = c; out.push(c);
      });
      return out.filter(function (x) { return x.d >= 1; }).sort(noteCmp);
    }
    function normPhrase(p) {
      var o = emptyPhrase();
      if (!isObj(p)) return o;
      o.title = typeof p.title === 'string' ? p.title.replace(/[\r\n]+/g, ' ').trim().slice(0, 80) : '';
      o.bpm = Math.round(clamp(num(p.bpm, 96), 20, 300));
      o.voice = own(VOICE_BY, p.voice) ? p.voice : 'piano';
      o.ts = validTs(p.ts) ? [p.ts[0], p.ts[1]] : [4, 4];
      o.db = typeof p.db === 'string' && /^[0-8]{9}$/.test(p.db) ? p.db : '';
      var notes = [];
      (Array.isArray(p.notes) ? p.notes : []).forEach(function (x) { var n = normNote(x); if (n && notes.length < MAX_NOTES) notes.push(n); });
      o.notes = fixOverlaps(notes);
      var end = phraseEnd(o), len = Math.round(num(p.len, 0));
      o.len = len >= end && len <= MAX_TICKS ? len : end;
      return o;
    }
    function clonePhrase(p) { return normPhrase(JSON.parse(JSON.stringify(p))); }

    // ---- recording -------------------------------------------------------------------
    // Collects note on / off with times in seconds (the audio clock).
    function Recorder() { this.open = {}; this.done = []; this.first = null; }
    Recorder.prototype.on = function (n, v, t) {
      if (own(this.open, n)) this.off(n, t);
      this.open[n] = { t: t, v: v };
      if (this.first == null || t < this.first) this.first = t;
    };
    Recorder.prototype.off = function (n, t) {
      if (!own(this.open, n)) return;
      var o = this.open[n];
      delete this.open[n];
      this.done.push({ n: +n, s: o.t, e: Math.max(t, o.t), v: o.v });
    };
    Recorder.prototype.isOpen = function (n) { return own(this.open, n); };
    Recorder.prototype.count = function () { return this.done.length + Object.keys(this.open).length; };
    // Close whatever is still held at t; → [{ n, s, e, v }] by start.
    Recorder.prototype.end = function (t) {
      var self = this;
      Object.keys(this.open).forEach(function (k) { self.off(+k, t); });
      return this.done.slice().sort(function (a, b) { return a.s - b.s || a.n - b.n; });
    };
    // Seconds → ticks. o: { bpm, t0 (seconds of tick 0), res (rounding, ticks), barAlign, ts, voice, title }
    function secsToTicks(notes, bpm, t0, res) {
      var tps = bpm / 60 * PPQ, out = [];
      res = Math.max(1, res | 0);
      notes.forEach(function (x) {
        var t = Math.max(0, Math.round((x.s - t0) * tps / res) * res);
        var e = Math.round((x.e - t0) * tps / res) * res;
        if (e - t < res) e = t + res;
        out.push({ n: x.n, t: t, d: e - t, v: clamp(Math.round(x.v), 1, 127) });
      });
      return out;
    }
    function toPhrase(notes, o) {
      var bpm = Math.round(clamp(num(o.bpm, 96), 20, 300)), ts = validTs(o.ts) ? o.ts : [4, 4];
      var p = normPhrase({ title: o.title || '', bpm: bpm, voice: o.voice, ts: ts, db: o.db, notes: secsToTicks(notes, bpm, o.t0 || 0, o.res || 6) });
      var unit = o.barAlign ? barTicks(ts) : PPQ, end = phraseEnd(p);
      p.len = Math.max(unit, Math.ceil(end / unit) * unit);
      return p;
    }
    // Snap starts and ends toward a grid (ticks); strength 0…1.
    function quantize(p, grid, strength) {
      var g = Math.max(1, Math.round(grid)), s = clamp(num(strength, 1), 0, 1), q = clonePhrase(p);
      q.notes = fixOverlaps(q.notes.map(function (x) {
        var t = x.t + Math.round((Math.round(x.t / g) * g - x.t) * s), e0 = x.t + x.d;
        var e = e0 + Math.round((Math.round(e0 / g) * g - e0) * s);
        if (e <= t) e = t + Math.max(1, Math.round(g * s));
        return { n: x.n, t: Math.max(0, t), d: e - Math.max(0, t), v: x.v };
      }));
      var end = phraseEnd(q);
      if (end > q.len) q.len = Math.ceil(end / barTicks(q.ts)) * barTicks(q.ts);
      return q;
    }
    // Merge notes recorded over a looping phrase (ticks from the loop's first pass);
    // each wraps into the loop and is cut at its end.
    function overdub(p, add) {
      var q = clonePhrase(p), L = q.len;
      if (!(L > 0)) return q;
      add.forEach(function (x) {
        var t = ((Math.round(x.t) % L) + L) % L, d = Math.min(Math.round(x.d), L - t);
        if (d >= 1 && q.notes.length < MAX_NOTES) q.notes.push({ n: x.n, t: t, d: d, v: clamp(Math.round(x.v), 1, 127) });
      });
      q.notes = fixOverlaps(q.notes);
      return q;
    }
    // Transpose every note (clamped to MIDI range: notes that would fall off are dropped).
    function transposePhrase(p, semis) {
      var q = clonePhrase(p);
      q.notes = fixOverlaps(q.notes.map(function (x) { return { n: x.n + semis, t: x.t, d: x.d, v: x.v }; }).filter(function (x) { return x.n >= 0 && x.n <= 127; }));
      return q;
    }

    // ---- the ```melody text format ------------------------------------------------------
    var DYN = [['ppp', 16], ['pp', 33], ['p', 49], ['mp', 64], ['mf', 80], ['f', 96], ['ff', 112], ['fff', 127]];
    var DYN_VEL = {};
    DYN.forEach(function (d) { DYN_VEL[d[0]] = d[1]; });
    function dynFor(v) {
      var best = DYN[0];
      DYN.forEach(function (d) { if (Math.abs(d[1] - v) < Math.abs(best[1] - v)) best = d; });
      return best[0];
    }
    // Durations we write, longest first (ticks, token). Reading also takes double dots.
    var DUR_W = [[576, '1.'], [384, '1'], [288, '2.'], [256, '1t'], [192, '2'], [144, '4.'], [128, '2t'], [96, '4'], [72, '8.'], [64, '4t'],
      [48, '8'], [36, '16.'], [32, '8t'], [24, '16'], [18, '32.'], [16, '16t'], [12, '32'], [8, '32t'], [6, '64'], [4, '64t']];
    var DP_MAX = 1536, dpBest = null;
    function buildDp() {
      dpBest = [{ c: 0, tr: 0, v: 0 }];
      for (var n = 1; n <= DP_MAX; n++) {
        var best = null;
        for (var i = 0; i < DUR_W.length; i++) {
          var v = DUR_W[i][0], prev = v <= n ? dpBest[n - v] : null;
          if (!prev) continue;
          var c = prev.c + 1, tr = prev.tr + (/t$/.test(DUR_W[i][1]) ? 1 : 0);
          if (!best || c < best.c || (c === best.c && tr < best.tr)) best = { c: c, tr: tr, v: i };
        }
        dpBest.push(best);
      }
    }
    // Ticks → '2~8' (the fewest tied values; triplets only when needed). Odd ticks round to even, minimum 4.
    function durText(n) {
      if (!dpBest) buildDp();
      n = Math.max(4, Math.round(n / 2) * 2);
      var parts = [];
      while (n > DP_MAX) { parts.push(384); n -= 384; }
      while (n > 0) { var b = dpBest[n]; parts.push(DUR_W[b.v][0]); n -= DUR_W[b.v][0]; }
      parts.sort(function (a, b) { return b - a; });
      return parts.map(function (v) { for (var i = 0; i < DUR_W.length; i++) if (DUR_W[i][0] === v) return DUR_W[i][1]; return '4'; }).join('~');
    }
    // '2.~8' → ticks (NaN when malformed).
    function durTicks(s) {
      var parts = String(s).split('~'), total = 0;
      for (var i = 0; i < parts.length; i++) {
        var m = /^(1|2|4|8|16|32|64)(\.{0,2})(t?)$/.exec(parts[i]);
        if (!m) return NaN;
        var v = WHOLE / +m[1];
        if (m[2] === '.') v *= 1.5; else if (m[2] === '..') v *= 1.75;
        if (m[3]) v = v * 2 / 3;
        total += Math.round(v);
      }
      return total;
    }
    // Make a phrase writable: even ticks, notes at least a 64th triplet long.
    function textSafe(p) {
      var q = clonePhrase(p);
      q.notes = fixOverlaps(q.notes.map(function (x) {
        var t = Math.round(x.t / 2) * 2, e = Math.round((x.t + x.d) / 2) * 2;
        return { n: x.n, t: t, d: Math.max(4, e - t), v: x.v };
      })).filter(function (x) { return x.d >= 4; });
      q.len = Math.max(phraseEnd(q), Math.round(q.len / 2) * 2);
      return q;
    }
    function voiceId(s) {
      var k = String(s || '').trim().toLowerCase();
      if (own(VOICE_BY, k)) return k;
      for (var i = 0; i < VOICES.length; i++) {
        var v = VOICES[i];
        if (v.name.toLowerCase() === k || (v.alias && v.alias.indexOf(k) >= 0)) return v.id;
      }
      return '';
    }
    // Phrase → the text inside the fence.
    function serialize(phrase) {
      var p = textSafe(phrase), lines = [], bar = barTicks(p.ts);
      if (p.title) lines.push('title: ' + p.title);
      lines.push('tempo: ' + p.bpm + ' · voice: ' + p.voice + ' · time: ' + p.ts[0] + '/' + p.ts[1] + (p.voice === 'organ' && p.db ? ' · drawbars: ' + p.db : ''));
      // chords: same start, length and loudness
      var groups = {}, chords = [];
      p.notes.forEach(function (x) {
        var k = x.t + ':' + x.d + ':' + dynFor(x.v);
        if (!groups[k]) { groups[k] = { t: x.t, d: x.d, dyn: dynFor(x.v), ns: [] }; chords.push(groups[k]); }
        groups[k].ns.push(x.n);
      });
      chords.forEach(function (c) { c.ns.sort(function (a, b) { return a - b; }); });
      chords.sort(function (a, b) { return a.t - b.t || b.ns[b.ns.length - 1] - a.ns[a.ns.length - 1] || b.d - a.d; });
      var lanes = [];
      chords.forEach(function (c) {
        for (var i = 0; i < lanes.length; i++) {
          var gap = c.t - lanes[i].end;   // a rest shorter than a 64th triplet can't be written
          if (gap === 0 || gap >= 4) { lanes[i].cs.push(c); lanes[i].end = c.t + c.d; return; }
        }
        if (lanes.length < MAX_LANES) lanes.push({ end: c.t + c.d, cs: [c] });
      });
      if (!lanes.length) lanes.push({ end: 0, cs: [] });
      var multi = lanes.length > 1;
      lanes.forEach(function (lane, li) {
        var toks = [], cur = 0, lastDur = '4', dyn = 'mf';
        var emit = function (head, ticks) {
          var ds = durText(ticks);
          toks.push(head + (ds !== lastDur ? '/' + ds : ''));
          lastDur = ds;
          cur += durTicks(ds);
          if (cur % bar === 0) toks.push('|');
        };
        lane.cs.forEach(function (c) {
          if (c.t > cur) emit('r', c.t - cur);
          if (c.dyn !== dyn) { toks.push(c.dyn); dyn = c.dyn; }
          emit(c.ns.length > 1 ? '[' + c.ns.map(function (n) { return noteName(n); }).join(' ') + ']' : noteName(c.ns[0]), c.d);
        });
        if (li === 0 && cur < p.len) emit('r', p.len - cur);
        if (toks[toks.length - 1] === '|') toks.pop();
        var label = multi ? (li + 1) + ': ' : '', line = '';
        toks.forEach(function (tk, i) {
          line += (line ? ' ' : '') + tk;
          if (tk === '|' && line.length >= 56 && i < toks.length - 1) { lines.push(label + line); line = ''; }
        });
        if (line) lines.push(label + line);
      });
      return lines.join('\n');
    }
    function blockText(phrase) { return '```melody\n' + serialize(phrase) + '\n```'; }
    var HEAD_KEYS = 'title|tempo|bpm|voice|time|meter|drawbars';
    var HEAD_RE = new RegExp('^(' + HEAD_KEYS + ')\\s*:', 'i');
    var HEAD_SPLIT = new RegExp('\\s*[·;]\\s*(?=(?:' + HEAD_KEYS + ')\\s*:)', 'i');
    var TOKEN_RE = /\[[^\]]*\](?:\/[^\s|\]]*)?|\||[^\s|]+/g;
    // Text (with or without the fences) → { phrase, warnings: [string] }.
    function parse(text) {
      var p = emptyPhrase(), warn = [], lanes = {}, laneNo = 1, notes = [], over = false;
      var w = function (m) { if (warn.length < 12) warn.push(m); };
      var lane = function (n) { return lanes[n] || (lanes[n] = { cur: 0, dur: PPQ, vel: 80 }); };
      String(text == null ? '' : text).split(/\r?\n/).forEach(function (raw, li) {
        var line = raw.replace(/\/\/.*$/, '').trim();
        if (!line || /^(`{3,}|~{3,})/.test(line)) return;
        if (HEAD_RE.test(line)) {
          line.split(HEAD_SPLIT).forEach(function (seg) {
            var m = /^(\w+)\s*:\s*(.*)$/.exec(seg.trim());
            if (!m) return;
            var k = m[1].toLowerCase(), v = m[2].trim();
            if (k === 'title') p.title = v.slice(0, 80);
            else if (k === 'tempo' || k === 'bpm') {
              var b = num(v.replace(/\s*bpm$/i, ''), NaN);
              if (b > 0) p.bpm = Math.round(clamp(b, 20, 300)); else w('Line ' + (li + 1) + ': tempo “' + v + '” isn’t a number');
            } else if (k === 'voice') {
              var id = voiceId(v);
              if (id) p.voice = id; else w('Line ' + (li + 1) + ': unknown voice “' + v + '”');
            } else if (k === 'time' || k === 'meter') {
              var tm = /^(\d{1,2})\s*\/\s*(\d{1,2})$/.exec(v), ts = tm ? [+tm[1], +tm[2]] : null;
              if (validTs(ts)) p.ts = ts; else w('Line ' + (li + 1) + ': time “' + v + '” should look like 3/4');
            } else if (k === 'drawbars') {
              if (/^[0-8]{9}$/.test(v)) p.db = v; else w('Line ' + (li + 1) + ': drawbars need nine digits 0–8');
            }
          });
          return;
        }
        var lm = /^(\d{1,2})\s*:\s*/.exec(line);
        if (lm) {
          var ln = +lm[1];
          if (ln >= 1 && ln <= MAX_LANES) laneNo = ln; else w('Line ' + (li + 1) + ': lanes go from 1 to ' + MAX_LANES);
          line = line.slice(lm[0].length);
        }
        var L = lane(laneNo), toks = line.match(TOKEN_RE) || [];
        toks.forEach(function (tk) {
          if (tk === '|') return;
          if (own(DYN_VEL, tk)) { L.vel = DYN_VEL[tk]; return; }
          var body = tk, ds = null, sl = tk.lastIndexOf('/');
          if (sl > 0) { body = tk.slice(0, sl); ds = tk.slice(sl + 1); }
          if (ds != null) {
            var dt = durTicks(ds);
            if (!(dt > 0)) { w('Line ' + (li + 1) + ': “' + tk + '” has a duration I can’t read'); return; }
            L.dur = dt;
          }
          if (/^[rR]$/.test(body)) { L.cur += L.dur; return; }
          var pitches = [];
          if (body.charAt(0) === '[' && body.charAt(body.length - 1) === ']') {
            var bad = false;
            body.slice(1, -1).split(/[\s,]+/).filter(Boolean).forEach(function (s) { var n = parseNote(s); if (isNaN(n)) bad = true; else pitches.push(n); });
            if (bad || !pitches.length) { w('Line ' + (li + 1) + ': can’t read the chord “' + tk + '”'); L.cur += L.dur; return; }
          } else {
            var n = parseNote(body);
            if (isNaN(n)) { w('Line ' + (li + 1) + ': “' + tk + '” isn’t a note (try C4, F#3/8, r/4, [C4 E4 G4]/2)'); return; }
            pitches.push(n);
          }
          pitches.forEach(function (n) {
            if (notes.length < MAX_NOTES) notes.push({ n: n, t: L.cur, d: L.dur, v: L.vel }); else over = true;
          });
          L.cur += L.dur;
        });
      });
      if (over) w('Only the first ' + MAX_NOTES + ' notes were read');
      p.notes = notes;
      var len = 0;
      Object.keys(lanes).forEach(function (k) { if (lanes[k].cur > len) len = lanes[k].cur; });
      p.len = len;
      return { phrase: normPhrase(p), warnings: warn };
    }
    // Every ```melody block in a document (fences inside other fenced blocks don't count).
    // → [{ index, from, to, bodyFrom, bodyTo, line (1-based), info, closed }]
    function findBlocks(doc) {
      var out = [], lines = String(doc == null ? '' : doc).split('\n'), pos = 0, open = null;
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i], end = pos + line.length;
        if (!open) {
          var m = /^ {0,3}(`{3,}|~{3,})[ \t]*([^`]*?)\s*$/.exec(line);
          if (m) {
            var info = m[2], mm = /^melody\b\s*(.*)$/i.exec(info);
            open = { fence: m[1], from: pos, line: i + 1, melody: !!mm, info: mm ? mm[1] : '', bodyFrom: Math.min(end + 1, doc.length) };
          }
        } else {
          var c = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line);
          if (c && c[1].charAt(0) === open.fence.charAt(0) && c[1].length >= open.fence.length) {
            if (open.melody) out.push({ index: out.length, from: open.from, to: end, bodyFrom: open.bodyFrom, bodyTo: Math.max(open.bodyFrom, pos - 1), line: open.line, info: open.info, closed: true });
            open = null;
          }
        }
        pos = end + 1;
      }
      if (open && open.melody) out.push({ index: out.length, from: open.from, to: doc.length, bodyFrom: open.bodyFrom, bodyTo: doc.length, line: open.line, info: open.info, closed: false });
      return out;
    }

    // ---- standard MIDI file (format 0) ---------------------------------------------------
    function vlq(n) {
      n = Math.max(0, Math.floor(n));
      var out = [n & 0x7f];
      while ((n = Math.floor(n / 128)) > 0) out.unshift((n & 0x7f) | 0x80);
      return out;
    }
    function utf8(s) {
      var out = [], str = String(s || '');
      for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        if (c >= 0xd800 && c < 0xdc00 && i + 1 < str.length) { c = 0x10000 + ((c - 0xd800) << 10) + (str.charCodeAt(++i) - 0xdc00); }
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
        else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
        else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
      return out;
    }
    var MIDI_DIV = 480;
    function writeMidi(phrase, opts) {
      var p = normPhrase(phrase), o = opts || {}, k = MIDI_DIV / PPQ, ch = clamp(o.channel | 0, 0, 15), ev = [];
      var name = utf8(p.title || o.name || 'Phrase').slice(0, 120);
      ev.push({ t: 0, o: 0, b: [0xff, 0x03].concat(vlq(name.length), name) });
      var us = Math.round(60000000 / p.bpm);
      ev.push({ t: 0, o: 0, b: [0xff, 0x51, 0x03, (us >> 16) & 255, (us >> 8) & 255, us & 255] });
      ev.push({ t: 0, o: 0, b: [0xff, 0x58, 0x04, p.ts[0], Math.round(Math.log(p.ts[1]) / Math.LN2), 24, 8] });
      var v = VOICE_BY[p.voice];
      if (v) ev.push({ t: 0, o: 0, b: [0xc0 | ch, v.gm] });
      p.notes.forEach(function (x) {
        ev.push({ t: x.t * k, o: 2, b: [0x90 | ch, x.n, x.v] });
        ev.push({ t: (x.t + x.d) * k, o: 1, b: [0x80 | ch, x.n, 64] });
      });
      ev.forEach(function (e, i) { e.i = i; });
      ev.sort(function (a, b) { return a.t - b.t || a.o - b.o || a.i - b.i; });
      var last = ev.length ? ev[ev.length - 1].t : 0, data = [], now = 0;
      ev.push({ t: Math.max(last, p.len * k), b: [0xff, 0x2f, 0x00] });
      ev.forEach(function (e) {
        var d = vlq(e.t - now); now = e.t;
        for (var i = 0; i < d.length; i++) data.push(d[i]);
        for (i = 0; i < e.b.length; i++) data.push(e.b[i]);
      });
      var head = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, (MIDI_DIV >> 8) & 255, MIDI_DIV & 255];
      var L = data.length, trk = [0x4d, 0x54, 0x72, 0x6b, (L >>> 24) & 255, (L >>> 16) & 255, (L >>> 8) & 255, L & 255];
      var out = new Uint8Array(head.length + trk.length + L);
      out.set(head, 0); out.set(trk, head.length); out.set(data, head.length + trk.length);
      return out;
    }

    // ---- WAV (16-bit PCM) ---------------------------------------------------------------
    function encodeWAV(chans, sr) {
      var nc = chans.length, n = nc ? chans[0].length : 0, bytes = n * nc * 2;
      var buf = new ArrayBuffer(44 + bytes), v = new DataView(buf), o = 0;
      var str = function (s) { for (var i = 0; i < s.length; i++) v.setUint8(o++, s.charCodeAt(i)); };
      var u32 = function (x) { v.setUint32(o, x, true); o += 4; };
      var u16 = function (x) { v.setUint16(o, x, true); o += 2; };
      str('RIFF'); u32(36 + bytes); str('WAVE');
      str('fmt '); u32(16); u16(1); u16(nc); u32(sr); u32(sr * nc * 2); u16(nc * 2); u16(16);
      str('data'); u32(bytes);
      for (var i = 0; i < n; i++) {
        for (var c = 0; c < nc; c++) {
          var s = chans[c][i];
          s = s > 1 ? 1 : s < -1 ? -1 : (s || 0);
          v.setInt16(o, Math.round(s < 0 ? s * 0x8000 : s * 0x7fff), true);
          o += 2;
        }
      }
      return buf;
    }

    // ---- DSP helpers (deterministic, so they're testable) --------------------------------
    function rng(seed) {
      var a = seed >>> 0;
      return function () {
        a = (a + 0x6d2b79f5) >>> 0;
        var t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    // A stereo room: a short pre-delay, a few early reflections, then decorrelated noise
    // that decays to −60 dB at `secs` and darkens as it goes (a one-pole low-pass whose
    // coefficient rises over time).
    function makeImpulse(sr, secs, seed) {
      var n = Math.max(16, Math.floor(sr * secs)), pre = Math.floor(sr * 0.012), out = [new Float32Array(n), new Float32Array(n)];
      for (var ch = 0; ch < 2; ch++) {
        var r = rng((seed || 1) + ch * 7919), y = 0, d = out[ch], i;
        for (i = pre; i < n; i++) {
          var f = (i - pre) / (n - pre), a = 0.12 + 0.82 * f;
          y = a * y + (1 - a) * (r() * 2 - 1);
          var fade = Math.min(1, (i - pre) / (sr * 0.004));
          d[i] = y * Math.exp(-6.9 * f) * fade;
        }
        for (var k = 0; k < 9; k++) {
          var at = pre + Math.floor(sr * (0.004 + r() * 0.07));
          if (at < n) d[at] += (r() < 0.5 ? -1 : 1) * 0.55 * (1 - k / 10);
        }
      }
      return out;
    }
    // A plucked string (Karplus–Strong): a burst of filtered noise circulates through a
    // delay line, a two-point average (the string's damping) and a first-order allpass
    // that tunes the fractional part of the period. o: { t60, bright 0…1, seed, secs }.
    function karplus(f, sr, o) {
      o = o || {};
      var P = sr / f, N = Math.floor(P - 0.5), frac = P - 0.5 - N;
      if (frac < 0.1 && N > 2) { N -= 1; frac += 1; }
      N = Math.max(2, N);
      var C = (1 - frac) / (1 + frac), t60 = Math.max(0.05, o.t60 || 2);
      var len = Math.max(1, Math.floor(sr * Math.min(8, o.secs || t60 * 1.05 + 0.05)));
      var out = new Float32Array(len), buf = new Float32Array(N), r = rng(o.seed || 7), lp = 0, i;
      var a = 0.08 + 0.8 * (1 - clamp(o.bright == null ? 0.8 : o.bright, 0, 1)), mean = 0;
      for (i = 0; i < N; i++) { lp = a * lp + (1 - a) * (r() * 2 - 1); buf[i] = lp; mean += lp; }
      mean /= N;
      var peak = 0;
      for (i = 0; i < N; i++) { buf[i] -= mean; peak = Math.max(peak, Math.abs(buf[i])); }
      if (peak > 0) for (i = 0; i < N; i++) buf[i] *= 0.9 / peak;
      var g = Math.pow(10, -3 / (t60 * f)), idx = 0, prevV = 0, apX = 0, apY = 0;
      for (i = 0; i < len; i++) {
        var v = buf[idx];
        var avg = 0.5 * (v + prevV); prevV = v;
        var y = C * avg + apX - C * apY; apX = avg; apY = y;
        y *= g;
        buf[idx] = y;
        out[i] = y;
        idx++; if (idx === N) idx = 0;
      }
      return out;
    }
    // Sine-series coefficients for the piano's partials: richer in the bass, a dip where
    // the hammer strikes (about an eighth of the way along the string).
    function pianoPartials(region) {
      var H = [30, 18, 9][clamp(region | 0, 0, 2)], imag = new Float32Array(H + 1), real = new Float32Array(H + 1);
      for (var n = 1; n <= H; n++) imag[n] = Math.pow(n, -1.15) * (0.3 + 0.7 * Math.abs(Math.sin(Math.PI * n * 0.118)));
      return { real: real, imag: imag };
    }
    // Drawbars (16′ 5⅓′ 8′ 4′ 2⅔′ 2′ 1⅗′ 1⅓′ 1′) as harmonics of the 16′ pitch (half the
    // note's frequency); each drawbar step is 3 dB.
    var DRAWBAR_HARM = [1, 3, 2, 4, 6, 8, 10, 12, 16];
    function drawbarWave(levels) {
      var s = /^[0-8]{9}$/.test(levels) ? levels : '888000000';
      var imag = new Float32Array(17), real = new Float32Array(17);
      for (var i = 0; i < 9; i++) {
        var l = +s.charAt(i);
        if (l > 0) imag[DRAWBAR_HARM[i]] += Math.pow(10, (l - 8) * 3 / 20);
      }
      return { real: real, imag: imag };
    }
    // Slider helpers: a log scale between lo and hi.
    function logMap(x, lo, hi) { return lo * Math.pow(hi / lo, clamp(x, 0, 1)); }
    function logUnmap(v, lo, hi) { return clamp(Math.log(v / lo) / Math.log(hi / lo), 0, 1); }
    function cutHz(x) { return logMap(x, 40, 20000); }
    var CUT_CENTS = 1200 * Math.log(20000 / 40) / Math.LN2;   // the cutoff slider's whole range in cents

    // ---- voices (the engine reads these) -------------------------------------------------
    // a/d/s/r: the default envelope (seconds; s 0…1), cut/res: default filter (0…1),
    // dkt: how much the decay shortens up the keyboard, lvl: loudness trim, gm: MIDI program.
    var VOICES = [
      { id: 'piano', name: 'Grand piano', gm: 0, a: 0.002, d: 4.5, s: 0, r: 0.3, cut: 0.8, res: 0.08, dkt: 0.75, lvl: 1, alias: ['piano', 'grand'] },
      { id: 'epiano', name: 'Electric piano', gm: 4, a: 0.002, d: 3.2, s: 0.1, r: 0.35, cut: 0.85, res: 0.05, dkt: 0.55, lvl: 0.95, alias: ['electric piano', 'ep', 'rhodes'] },
      { id: 'organ', name: 'Drawbar organ', gm: 16, a: 0.005, d: 0.2, s: 1, r: 0.07, cut: 0.9, res: 0.05, dkt: 0, lvl: 0.5, alias: ['organ'] },
      { id: 'strings', name: 'Strings', gm: 48, a: 0.32, d: 1.2, s: 0.85, r: 0.9, cut: 0.7, res: 0.1, dkt: 0, lvl: 0.55, alias: ['string', 'string pad'] },
      { id: 'pad', name: 'Warm pad', gm: 89, a: 0.75, d: 2, s: 0.8, r: 1.6, cut: 0.56, res: 0.22, dkt: 0, lvl: 0.6, alias: ['synth pad', 'warm synth pad'] },
      { id: 'lead', name: 'Lead synth', gm: 81, a: 0.006, d: 0.4, s: 0.7, r: 0.16, cut: 0.6, res: 0.35, dkt: 0, lvl: 0.42, alias: ['lead', 'synth lead'] },
      { id: 'bass', name: 'Synth bass', gm: 38, a: 0.003, d: 0.5, s: 0.5, r: 0.09, cut: 0.42, res: 0.4, dkt: 0, lvl: 0.75, alias: ['bass'] },
      { id: 'bells', name: 'Bells', gm: 14, a: 0.002, d: 5, s: 0, r: 1.2, cut: 0.95, res: 0.05, dkt: 0.6, lvl: 0.6, alias: ['bell', 'chimes'] },
      { id: 'mallets', name: 'Mallets', gm: 12, a: 0.001, d: 1, s: 0, r: 0.25, cut: 0.95, res: 0.05, dkt: 0.8, lvl: 0.9, alias: ['marimba', 'mallet'] },
      { id: 'pluck', name: 'Plucked string', gm: 24, a: 0.001, d: 3, s: 1, r: 0.22, cut: 0.95, res: 0.05, dkt: 0.5, lvl: 1, alias: ['pluck', 'guitar', 'string pluck'] }
    ];
    var VOICE_BY = {};
    VOICES.forEach(function (v) { VOICE_BY[v.id] = v; });
    var ENV_RANGE = { a: [0.001, 4], d: [0.02, 12], r: [0.01, 6] };
    // A voice's settings: its defaults with the user's overrides (validated).
    function voiceSet(id, over) {
      var v = VOICE_BY[id] || VOICE_BY.piano, o = isObj(over) ? over : {};
      var pick = function (k, lo, hi) { var x = num(o[k], NaN); return isFinite(x) ? clamp(x, lo, hi) : v[k]; };
      return {
        a: pick('a', ENV_RANGE.a[0], ENV_RANGE.a[1]), d: pick('d', ENV_RANGE.d[0], ENV_RANGE.d[1]), s: pick('s', 0, 1),
        r: pick('r', ENV_RANGE.r[0], ENV_RANGE.r[1]), cut: pick('cut', 0, 1), res: pick('res', 0, 1)
      };
    }
    // The decay for a note: shorter up the keyboard for struck / plucked voices.
    function decayFor(id, d, midi) {
      var v = VOICE_BY[id] || VOICE_BY.piano;
      return d * Math.pow(2, -(midi - 60) / 12 * (v.dkt || 0));
    }

    // ---- preferences --------------------------------------------------------------------
    var NAMES_MODES = ['off', 'c', 'white', 'all'], POLYS = [8, 16, 24, 32], GRIDS = [96, 48, 32, 24, 16, 12];
    var ORGAN_PRESETS = [['Jazz', '888000000'], ['Mellow', '008530000'], ['Gospel', '886000008'], ['Bright', '868868000'], ['Full', '888888888']];
    function defaultPrefs() {
      return {
        v: 1, voice: 'piano', vol: 0.8, rev: 0.22, cho: 0.12, oct: 3, keys: 0, rows: 0, tr: 0, names: 'c', kl: null,
        sroot: 0, sc: 'off', chord: 'off', inv: 0, bpm: 96, ts: [4, 4], metro: false, vmode: 'pos', poly: 24,
        db: '888000000', perc: true, tab: 'sound', q: 24, qs: 1, loop: true, midi: false, vs: {}
      };
    }
    function normPrefs(o) {
      var d = defaultPrefs();
      if (!isObj(o)) return d;
      var f = function (k, lo, hi) { var x = num(o[k], NaN); if (isFinite(x)) d[k] = clamp(x, lo, hi); };
      var i = function (k, lo, hi) { var x = num(o[k], NaN); if (isFinite(x)) d[k] = Math.round(clamp(x, lo, hi)); };
      if (own(VOICE_BY, o.voice)) d.voice = o.voice;
      f('vol', 0, 1); f('rev', 0, 1); f('cho', 0, 1);
      i('oct', 0, 7); i('tr', -12, 12); i('sroot', 0, 11); i('inv', 0, 3); i('bpm', 20, 300);
      if ([0, 2, 3, 4].indexOf(o.keys) >= 0) d.keys = o.keys;
      if ([0, 1, 2].indexOf(o.rows) >= 0) d.rows = o.rows;
      if (NAMES_MODES.indexOf(o.names) >= 0) d.names = o.names;
      if (o.kl === true || o.kl === false) d.kl = o.kl;
      if (o.sc === 'off' || own(SCALE_BY, o.sc)) d.sc = o.sc;
      if (o.chord === 'off' || isChordMode(o.chord)) d.chord = o.chord;
      if (validTs(o.ts)) d.ts = [o.ts[0], o.ts[1]];
      ['metro', 'perc', 'loop', 'midi'].forEach(function (k) { if (typeof o[k] === 'boolean') d[k] = o[k]; });
      if (o.vmode === 'pos' || o.vmode === 'fixed') d.vmode = o.vmode;
      if (POLYS.indexOf(o.poly) >= 0) d.poly = o.poly;
      if (typeof o.db === 'string' && /^[0-8]{9}$/.test(o.db)) d.db = o.db;
      if (['sound', 'learn', 'phrase', ''].indexOf(o.tab) >= 0) d.tab = o.tab;
      if (GRIDS.indexOf(o.q) >= 0) d.q = o.q;
      if (o.qs === 0.5 || o.qs === 1) d.qs = o.qs;
      if (isObj(o.vs)) {
        Object.keys(o.vs).forEach(function (id) {
          if (!own(VOICE_BY, id) || !isObj(o.vs[id])) return;
          var s = voiceSet(id, o.vs[id]), v = VOICE_BY[id], diff = {}, any = false;
          ['a', 'd', 's', 'r', 'cut', 'res'].forEach(function (k) { if (Math.abs(s[k] - v[k]) > 1e-9) { diff[k] = s[k]; any = true; } });
          if (any) d.vs[id] = diff;
        });
      }
      return d;
    }

    return {
      PPQ: PPQ, WHOLE: WHOLE, LO_MIDI: LO_MIDI, HI_MIDI: HI_MIDI, MAX_NOTES: MAX_NOTES, SHARP: SHARP, FLAT: FLAT, MIXED: MIXED,
      clamp: clamp, pc: pc, isBlack: isBlack, octaveOf: octaveOf, noteName: noteName, pcName: pcName, parseNote: parseNote,
      freq: freq, midiOf: midiOf,
      KEYMAP: KEYMAP, codeOffset: codeOffset, codeLabel: codeLabel, codeFor: codeFor,
      layout: layout, keyAt: keyAt, velAt: velAt, autoOctaves: autoOctaves, rowsFor: rowsFor, whiteIndex: whiteIndex,
      SCALES: SCALES, SCALE_BY: SCALE_BY, scaleSet: scaleSet, spelling: spelling,
      CHORDS: CHORDS, CHORD_BY: CHORD_BY, CHORD_MODES: CHORD_MODES, isChordMode: isChordMode, diatonic: diatonic,
      chordNotes: chordNotes, detectChord: detectChord, describe: describe, INTERVALS: INTERVALS,
      envAt: envAt, Allocator: Allocator,
      barTicks: barTicks, beatTicks: beatTicks, phraseEnd: phraseEnd, ticksToSec: ticksToSec, phraseSecs: phraseSecs,
      emptyPhrase: emptyPhrase, normPhrase: normPhrase, clonePhrase: clonePhrase, fixOverlaps: fixOverlaps,
      Recorder: Recorder, secsToTicks: secsToTicks, toPhrase: toPhrase, quantize: quantize, overdub: overdub, transposePhrase: transposePhrase,
      DYN: DYN, dynFor: dynFor, durText: durText, durTicks: durTicks, textSafe: textSafe, voiceId: voiceId,
      serialize: serialize, blockText: blockText, parse: parse, findBlocks: findBlocks,
      vlq: vlq, utf8: utf8, MIDI_DIV: MIDI_DIV, writeMidi: writeMidi, encodeWAV: encodeWAV,
      rng: rng, makeImpulse: makeImpulse, karplus: karplus, pianoPartials: pianoPartials, drawbarWave: drawbarWave, DRAWBAR_HARM: DRAWBAR_HARM,
      logMap: logMap, logUnmap: logUnmap, cutHz: cutHz, CUT_CENTS: CUT_CENTS,
      VOICES: VOICES, VOICE_BY: VOICE_BY, ENV_RANGE: ENV_RANGE, voiceSet: voiceSet, decayFor: decayFor,
      NAMES_MODES: NAMES_MODES, POLYS: POLYS, GRIDS: GRIDS, ORGAN_PRESETS: ORGAN_PRESETS, defaultPrefs: defaultPrefs, normPrefs: normPrefs
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  /*__UI__*/
})();
