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
      { id: 'strings', name: 'Strings', gm: 48, a: 0.32, d: 1.2, s: 0.85, r: 0.9, cut: 0.7, res: 0.1, dkt: 0, lvl: 0.85, alias: ['string', 'string pad'] },
      { id: 'pad', name: 'Warm pad', gm: 89, a: 0.75, d: 2, s: 0.8, r: 1.6, cut: 0.56, res: 0.22, dkt: 0, lvl: 0.8, alias: ['synth pad', 'warm synth pad'] },
      { id: 'lead', name: 'Lead synth', gm: 81, a: 0.006, d: 0.4, s: 0.7, r: 0.16, cut: 0.6, res: 0.35, dkt: 0, lvl: 0.62, alias: ['lead', 'synth lead'] },
      { id: 'bass', name: 'Synth bass', gm: 38, a: 0.003, d: 0.5, s: 0.5, r: 0.09, cut: 0.42, res: 0.4, dkt: 0, lvl: 0.75, alias: ['bass'] },
      { id: 'bells', name: 'Bells', gm: 14, a: 0.002, d: 5, s: 0, r: 1.2, cut: 0.95, res: 0.05, dkt: 0.6, lvl: 0.6, alias: ['bell', 'chimes'] },
      { id: 'mallets', name: 'Mallets', gm: 12, a: 0.001, d: 1, s: 0, r: 0.25, cut: 0.95, res: 0.05, dkt: 0.8, lvl: 0.9, alias: ['marimba', 'mallet'] },
      { id: 'pluck', name: 'Plucked string', gm: 24, a: 0.001, d: 3, s: 1, r: 0.22, cut: 0.95, res: 0.05, dkt: 0.5, lvl: 1.5, alias: ['pluck', 'guitar', 'string pluck'] }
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
        db: '888000000', perc: true, tab: '', q: 24, qs: 1, loop: true, midi: false, vs: {}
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
      if (o.sc === 'off' || own(SCALE_BY, o.sc) || (typeof o.sc === 'string' && o.sc.slice(0, 2) === 'c-' && own(CHORD_BY, o.sc.slice(2)))) d.sc = o.sc;   // a scale, or 'c-<chord>'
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

  // =========================================================================
  // Widget (browser only)
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('piano.css');

  var PANEL_ID = 'piano-panel', TITLE = '🎹 Piano & Synth';
  var K_PREFS = 'cade-piano-prefs', K_PHRASE = 'cade-piano-phrase';
  var AC = window.AudioContext || window.webkitAudioContext;
  var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  var NAV = window.navigator || {};
  var IS_IOS = /iP(hone|ad|od)/.test(NAV.userAgent || '') || (NAV.platform === 'MacIntel' && NAV.maxTouchPoints > 1);
  var LOOK = 0.12, LOOK_HIDDEN = 1.2, TICK_MS = 25, IDLE_MS = 60000, IR_SECS = 2.6;
  var VB = Core.VOICE_BY, PPQ = Core.PPQ;
  // Filter key tracking (how the base cutoff follows pitch) and stereo spread per voice.
  var KT = { piano: 0, epiano: 0.5, organ: 0, strings: 0.35, pad: 0.4, lead: 0.5, bass: 0.3, bells: 0, mallets: 0, pluck: 0.2 };
  var PAN = { piano: 0.45, epiano: 0.35, mallets: 0.5, bells: 0.3, pluck: 0.3 };
  var GRID_NAMES = { 96: '1/4', 48: '1/8', 32: '1/8 triplet', 24: '1/16', 16: '1/16 triplet', 12: '1/32' };
  var METERS = ['2/4', '3/4', '4/4', '6/8'];
  var FOOT = ['16′', '5⅓′', '8′', '4′', '2⅔′', '2′', '1⅗′', '1⅓′', '1′'];
  var FOOT_KIND = ['sub', 'sub', 'oct', 'oct', 'mut', 'oct', 'mut', 'mut', 'oct'];
  var ICON = {
    rec: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.5" fill="currentColor"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
    stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/></svg>',
    loop: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2.5l3 3-3 3"/><path d="M4 11.5v-1a5 5 0 0 1 5-5h11"/><path d="M7 21.5l-3-3 3-3"/><path d="M20 12.5v1a5 5 0 0 1-5 5H4"/></svg>',
    metro: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 3h5l4 18h-13z"/><path d="M12 15.5l5.5-9"/><path d="M7.4 16.5h9.2"/></svg>'
  };
  var P = null;   // panel state (only while open)
  var A = null;   // audio: { ac, R, G, alloc, vm (voices by id), cs (live filter offsets per voice) }
  var SILENT_URL = null;

  function noop() {}
  function esc(s) { return Cade.escapeHtml(String(s == null ? '' : s)); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1900); } catch (e) {} }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function q(sel) { return P ? P.el.querySelector(sel) : null; }
  function loadJSON(k) { try { var s = Cade.store.get(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function saveJSON(k, o) { try { Cade.store.set(k, JSON.stringify(o)); } catch (e) {} }
  function mq(s) { return !!(window.matchMedia && window.matchMedia(s).matches); }
  function activeRoom() { try { return Cade.roomsApi && Cade.roomsApi.activeRoom ? Cade.roomsApi.activeRoom() || '' : ''; } catch (e) { return ''; } }
  function fmtSec(s) { return s < 1 ? Math.round(s * 1000) + ' ms' : (s < 10 ? s.toFixed(2) : s.toFixed(1)) + ' s'; }
  function fmtHz(h) { return h < 1000 ? Math.round(h) + ' Hz' : (h / 1000).toFixed(h < 10000 ? 1 : 0) + ' kHz'; }
  function pct(x) { return Math.round(x * 100) + '%'; }
  function clock(s) { s = Math.max(0, s); var m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function curSet(id) { return Core.voiceSet(id, P.prefs.vs[id]); }
  function scaleId() { var s = P.prefs.sc; return Core.SCALE_BY[s] ? s : null; }
  function spell() { var s = P.prefs.sc; return Core.SCALE_BY[s] ? Core.spelling(P.prefs.sroot, s) : /^c-/.test(s) ? Core.spelling(P.prefs.sroot, 'major') : 'mixed'; }
  // The pitch classes to highlight: a scale, or a chord on the chosen root.
  function highlightSet() {
    var pr = P.prefs, s = pr.sc;
    if (Core.SCALE_BY[s]) return Core.scaleSet(pr.sroot, s);
    if (/^c-/.test(s) && Core.CHORD_BY[s.slice(2)]) {
      var out = []; for (var i = 0; i < 12; i++) out.push(false);
      Core.CHORD_BY[s.slice(2)].steps.forEach(function (st) { out[Core.pc(pr.sroot + st)] = true; });
      return out;
    }
    return null;
  }

  // ---- persistence (device-only: Cade.store) ----
  function savePrefs() { if (!P) return; clearTimeout(P.prefT); var pr = P.prefs; P.prefT = setTimeout(function () { saveJSON(K_PREFS, pr); }, 300); }
  function flushPrefs() { if (P) { clearTimeout(P.prefT); saveJSON(K_PREFS, P.prefs); } }
  function savePhrase() {
    if (!P) return;
    clearTimeout(P.phT);
    var ph = P.phrase;
    P.phT = setTimeout(function () { try { if (ph.notes.length || ph.title) Cade.store.set(K_PHRASE, Core.serialize(ph)); else Cade.store.remove(K_PHRASE); } catch (e) {} }, 400);
  }
  function flushPhrase() {
    if (!P) return;
    clearTimeout(P.phT);
    try { if (P.phrase.notes.length || P.phrase.title) Cade.store.set(K_PHRASE, Core.serialize(P.phrase)); else Cade.store.remove(K_PHRASE); } catch (e) {}
  }

  // =========================================================================
  // Audio engine. Voices take (ac, R, G, …) so the same code plays live and
  // renders in an OfflineAudioContext. R = per-context resources (noise, reverb
  // impulse, periodic waves, plucked-string buffers).
  // =========================================================================
  var CLIP = null;
  // Master soft clip: linear up to 0.7, then a smooth knee to 0.99 (the 0.5 pre-gain
  // lets peaks up to +6 dB through before anything clips hard).
  function clipCurve() {
    if (CLIP) return CLIP;
    var n = 2048, c = new Float32Array(n), knee = 0.7, room = 0.29;
    for (var i = 0; i < n; i++) {
      var u = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(u);
      c[i] = (a <= knee ? a : knee + room * Math.tanh((a - knee) / room)) * (u < 0 ? -1 : 1);
    }
    return (CLIP = c);
  }
  function makeRes(ac) {
    var sr = ac.sampleRate, R = { waves: {}, ks: {}, ksN: 0 }, i;
    var nb = ac.createBuffer(1, sr, sr), nd = nb.getChannelData(0), r = Core.rng(11);
    for (i = 0; i < nd.length; i++) nd[i] = r() * 2 - 1;
    R.noise = nb;
    var ir = Core.makeImpulse(sr, IR_SECS, 5), ib = ac.createBuffer(2, ir[0].length, sr);
    ib.getChannelData(0).set(ir[0]); ib.getChannelData(1).set(ir[1]);
    R.ir = ib;
    return R;
  }
  // voices → G.in → chorus (dry + two modulated delays panned apart) → G.mix
  // G.mix → master, and → reverb send → convolver → master; metronome → master
  // master → ½ → soft clip → speakers
  function buildGraph(ac, R) {
    var G = { lfos: [] }, now = ac.currentTime;
    G.in = ac.createGain(); G.dry = ac.createGain(); G.wet = ac.createGain(); G.mix = ac.createGain();
    G.in.connect(G.dry); G.dry.connect(G.mix); G.wet.connect(G.mix);
    [[0.017, 0.33, -0.7], [0.024, 0.5, 0.7]].forEach(function (c, i) {
      var d = ac.createDelay(0.06), lfo = ac.createOscillator(), lg = ac.createGain();
      d.delayTime.value = c[0]; lfo.frequency.value = c[1]; lg.gain.value = 0.0023;
      lfo.connect(lg); lg.connect(d.delayTime); lfo.start(now + i * 0.37);
      G.in.connect(d);
      if (ac.createStereoPanner) { var p = ac.createStereoPanner(); p.pan.value = c[2]; d.connect(p); p.connect(G.wet); } else d.connect(G.wet);
      G.lfos.push(lfo);
    });
    G.master = ac.createGain();
    G.mix.connect(G.master);
    G.send = ac.createGain(); G.conv = ac.createConvolver(); G.conv.buffer = R.ir;
    G.mix.connect(G.send); G.send.connect(G.conv); G.conv.connect(G.master);
    G.click = ac.createGain(); G.click.gain.value = 0.5; G.click.connect(G.master);
    G.pre = ac.createGain(); G.pre.gain.value = 0.5;
    G.shaper = ac.createWaveShaper(); G.shaper.curve = clipCurve();
    G.master.connect(G.pre); G.pre.connect(G.shaper); G.shaper.connect(ac.destination);
    return G;
  }
  function applyFx(G, ac, pr, instant) {
    var L = { master: pr.vol * pr.vol * 1.1, dry: 1 - pr.cho * 0.35, wet: pr.cho * 0.85, send: pr.rev * 0.75 }, t = ac.currentTime;
    ['master', 'dry', 'wet', 'send'].forEach(function (k) {
      var p = G[k].gain;
      try { if (instant) p.setValueAtTime(L[k], t); else p.setTargetAtTime(L[k], t, 0.03); } catch (e) { p.value = L[k]; }
    });
  }
  function waveFor(ac, R, key, make) {
    if (!R.waves[key]) { var c = make(); R.waves[key] = ac.createPeriodicWave(c.real, c.imag); }
    return R.waves[key];
  }
  // Plucked-string buffers are computed once per note, loudness band and decay.
  function ksBuffer(ac, R, midi, vel, t60) {
    var vb = vel < 0.4 ? 0 : vel < 0.75 ? 1 : 2, key = midi + ':' + vb + ':' + Math.round(t60 * 20);
    if (R.ks[key]) return R.ks[key];
    if (R.ksN > 96) { R.ks = {}; R.ksN = 0; }
    var data = Core.karplus(Core.freq(midi), ac.sampleRate, { t60: t60, bright: [0.35, 0.65, 0.95][vb], seed: midi * 31 + vb + 1 });
    var b = ac.createBuffer(1, data.length, ac.sampleRate);
    b.getChannelData(0).set(data);
    R.ks[key] = b; R.ksN++;
    return b;
  }
  function qdb(res) { return -3 + res * 24; }
  function velGain(v) { return 0.05 + 0.95 * Math.pow(Core.clamp(v, 0, 1), 1.6); }
  function osc(ac, type, f) { var o = ac.createOscillator(); if (type) o.type = type; o.frequency.value = f; return o; }
  function amp(ac, v) { var g = ac.createGain(); g.gain.value = v; return g; }
  function noiseBurst(ac, R, V, t0, type, fq, qv, peak, tau) {
    var n = ac.createBufferSource(), bf = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = R.noise; bf.type = type; bf.frequency.value = fq; bf.Q.value = qv;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + 0.001); g.gain.setTargetAtTime(0, t0 + 0.001, tau);
    n.connect(bf); bf.connect(g); g.connect(V.vca);
    n.start(t0, Math.random() * 0.5); n.stop(t0 + 0.002 + tau * 9);
    V.extra.push(n); V.nodes.push(bf, g);
  }
  function vibrato(ac, V, t0, rate, cents, delay, targets) {
    var l = osc(ac, 'sine', rate), lg = ac.createGain();
    lg.gain.setValueAtTime(0, t0); lg.gain.setValueAtTime(0, t0 + delay); lg.gain.linearRampToValueAtTime(cents, t0 + delay + 0.5);
    l.connect(lg);
    targets.forEach(function (o) { lg.connect(o.detune); });
    V.srcs.push(l); V.nodes.push(lg);
  }
  // Each builder adds sound sources into V.filt (long-lived ones to V.srcs, which
  // startVoice starts and stops together; short ones to V.extra, started here).
  var BUILD = {
    // Additive: a periodic wave of piano-like partials on two slightly detuned
    // "strings", a low-pass that closes as the note decays, and a hammer knock.
    piano: function (ac, R, V, f, vel, t0) {
      var reg = V.midi < 48 ? 0 : V.midi < 72 ? 1 : 2, w = waveFor(ac, R, 'piano' + reg, function () { return Core.pianoPartials(reg); });
      var det = 0.6 + (V.midi % 5) * 0.22;
      [-det, det * 0.8].forEach(function (c) {
        var o = osc(ac, null, f), g = amp(ac, 0.5);
        o.setPeriodicWave(w); o.detune.value = c; o.connect(g); g.connect(V.filt);
        V.srcs.push(o); V.nodes.push(g);
      });
      var fr = V.filt.frequency, hi = Math.min(16000, Math.max(f * (5 + 24 * vel), 700 + 4200 * vel)), lo = Math.min(9000, Math.max(f * 3.2, 320));
      fr.setValueAtTime(hi, t0); fr.setTargetAtTime(lo, t0 + 0.004, 0.18 + 0.5 * Math.pow(2, -(V.midi - 60) / 24));
      noiseBurst(ac, R, V, t0, 'bandpass', Math.min(7000, 1600 + f * 1.6), 0.8, 0.16 * vel * vel + 0.02, 0.006);
    },
    // FM: a 1:1 pair for the warm body (its brightness follows velocity and fades),
    // plus a high-ratio "tine" pair for the bell-like attack.
    epiano: function (ac, R, V, f, vel, t0) {
      var c = osc(ac, 'sine', f), m = osc(ac, 'sine', f), mg = ac.createGain(), cg = amp(ac, 0.85);
      mg.gain.setValueAtTime((0.7 + 2.2 * vel) * f, t0); mg.gain.setTargetAtTime(0.25 * f, t0, 0.25 + 0.35 * (1 - vel));
      m.connect(mg); mg.connect(c.frequency); c.connect(cg); cg.connect(V.filt);
      var ratio = f * 14 < 15000 ? 14 : Math.max(2, Math.floor(15000 / f));
      var c2 = osc(ac, 'sine', f), m2 = osc(ac, 'sine', f * ratio), mg2 = ac.createGain(), tg = ac.createGain();
      c2.detune.value = 3;
      mg2.gain.setValueAtTime((0.12 + 0.3 * vel) * f * ratio, t0); mg2.gain.setTargetAtTime(0, t0, 0.02);
      tg.gain.setValueAtTime(0.18 + 0.32 * vel, t0); tg.gain.setTargetAtTime(0, t0, 0.22);
      m2.connect(mg2); mg2.connect(c2.frequency); c2.connect(tg); tg.connect(V.filt);
      V.srcs.push(c, m, c2, m2); V.nodes.push(mg, cg, mg2, tg);
    },
    // Nine drawbars folded into one periodic wave an octave below the note, a
    // percussive 2nd harmonic and a short key click.
    organ: function (ac, R, V, f, vel, t0, o) {
      var db = /^[0-8]{9}$/.test(o.db) ? o.db : '888000000', w = waveFor(ac, R, 'db' + db, function () { return Core.drawbarWave(db); });
      var b = osc(ac, null, f / 2);
      b.setPeriodicWave(w); b.connect(V.filt); V.srcs.push(b); V.dbOsc = b;
      if (o.perc) {
        var p = osc(ac, 'sine', f * 2), pg = ac.createGain();
        pg.gain.setValueAtTime(0.45, t0); pg.gain.setTargetAtTime(0, t0, 0.11);
        p.connect(pg); pg.connect(V.filt); p.start(t0); p.stop(t0 + 1.2);
        V.extra.push(p); V.nodes.push(pg);
      }
      noiseBurst(ac, R, V, t0, 'highpass', 1800, 0.7, 0.05, 0.0015);
    },
    strings: function (ac, R, V, f, vel, t0) {
      var oscs = [-10, -2, 7].map(function (c) {
        var s = osc(ac, 'sawtooth', f), g = amp(ac, 0.3);
        s.detune.value = c; s.connect(g); g.connect(V.filt); V.srcs.push(s); V.nodes.push(g);
        return s;
      });
      vibrato(ac, V, t0, 5.1, 8, 0.35, oscs);
      var fr = V.filt.frequency, base = fr.value;
      fr.setValueAtTime(base * 0.45, t0); fr.setTargetAtTime(base, t0, Math.max(0.03, V.env.a * 0.6));
    },
    pad: function (ac, R, V, f, vel, t0) {
      var a = osc(ac, 'sawtooth', f), b = osc(ac, 'sawtooth', f), s = osc(ac, 'triangle', f / 2);
      var ga = amp(ac, 0.35), gb = amp(ac, 0.35), gs = amp(ac, 0.45);
      a.detune.value = -7; b.detune.value = 7;
      a.connect(ga); b.connect(gb); s.connect(gs); ga.connect(V.filt); gb.connect(V.filt); gs.connect(V.filt);
      V.srcs.push(a, b, s); V.nodes.push(ga, gb, gs);
      vibrato(ac, V, t0, 0.35, 6, 0, [a, b]);
      var fr = V.filt.frequency, base = fr.value;
      fr.setValueAtTime(base * 0.35, t0); fr.setTargetAtTime(base, t0, Math.max(0.05, V.env.a * 0.7));
    },
    lead: function (ac, R, V, f, vel, t0) {
      var a = osc(ac, 'sawtooth', f), b = osc(ac, 'square', f), ga = amp(ac, 0.45), gb = amp(ac, 0.3);
      b.detune.value = 7;
      a.connect(ga); b.connect(gb); ga.connect(V.filt); gb.connect(V.filt);
      V.srcs.push(a, b); V.nodes.push(ga, gb);
      vibrato(ac, V, t0, 5.6, 12, 0.28, [a, b]);
      var fr = V.filt.frequency, base = fr.value;
      fr.setValueAtTime(Math.min(16000, base * Math.pow(2, 0.8 + 2.2 * vel)), t0); fr.setTargetAtTime(base, t0, 0.14);
    },
    bass: function (ac, R, V, f, vel, t0) {
      var a = osc(ac, 'sawtooth', f), s = osc(ac, 'sine', f / 2), ga = amp(ac, 0.55), gs = amp(ac, 0.6);
      a.connect(ga); s.connect(gs); ga.connect(V.filt); gs.connect(V.filt);
      V.srcs.push(a, s); V.nodes.push(ga, gs);
      var fr = V.filt.frequency, base = fr.value;
      fr.setValueAtTime(Math.min(14000, base * Math.pow(2, 1 + 2.6 * vel)), t0); fr.setTargetAtTime(base, t0, 0.09);
    },
    // FM bell (an inharmonic 1 : 1.4 pair whose index decays with the note) plus a
    // quiet partial at 2.76× that fades first.
    bells: function (ac, R, V, f, vel, t0) {
      var c = osc(ac, 'sine', f), m = osc(ac, 'sine', f * 1.4), mg = ac.createGain();
      mg.gain.setValueAtTime((2.5 + 5 * vel) * f * 1.4, t0); mg.gain.setTargetAtTime(0, t0, V.env.d / 4.5);
      m.connect(mg); mg.connect(c.frequency); c.connect(V.filt);
      var c2 = osc(ac, 'sine', f * 2.756), g2 = ac.createGain();
      g2.gain.setValueAtTime(0.25 * vel, t0); g2.gain.setTargetAtTime(0, t0, V.env.d / 10);
      c2.connect(g2); g2.connect(V.filt);
      V.srcs.push(c, m, c2); V.nodes.push(mg, g2);
    },
    // A sine bar with its bright overtones (about 4× and 9×) dying fast, and a knock.
    mallets: function (ac, R, V, f, vel, t0) {
      var a = osc(ac, 'sine', f);
      a.connect(V.filt); V.srcs.push(a);
      [[3.99, 0.32, 0.06], [9.2, 0.12, 0.018]].forEach(function (h) {
        if (f * h[0] > 16000) return;
        var o = osc(ac, 'sine', f * h[0]), g = ac.createGain();
        g.gain.setValueAtTime(h[1] * (0.4 + 0.6 * vel), t0); g.gain.setTargetAtTime(0, t0, h[2]);
        o.connect(g); g.connect(V.filt); o.start(t0); o.stop(t0 + h[2] * 10);
        V.extra.push(o); V.nodes.push(g);
      });
      noiseBurst(ac, R, V, t0, 'bandpass', Math.min(5000, 900 + f), 1.2, 0.18 * vel, 0.004);
    },
    // Karplus–Strong: a precomputed string (Core.karplus) played from a buffer.
    pluck: function (ac, R, V, f, vel, t0) {
      var buf = ksBuffer(ac, R, V.midi, vel, V.env.d), s = ac.createBufferSource();
      s.buffer = buf; s.connect(V.filt); V.srcs.push(s);
      V.nat = Math.min(V.nat, t0 + buf.duration);
    }
  };
  // One voice: sources → low-pass (cutoff / resonance offsets from `cs`, the
  // voice kind's shared ConstantSources, so moving a slider changes ringing notes
  // too) → amplitude envelope → pan → G.in.
  function startVoice(ac, R, G, cs, id, set, midi, vel, t0, opts) {
    var def = VB[id] || VB.piano, f = Core.freq(midi), d = Core.decayFor(def.id, set.d, midi);
    var V = {
      kind: def.id, midi: midi, t0: t0, srcs: [], extra: [], nodes: [], cs: cs, done: false, rel: null, end: Infinity, nat: Infinity,
      env: { a: Math.max(0.001, set.a), d: d, s: set.s, r: set.r, peak: 0.28 * def.lvl * (def.id === 'organ' ? 0.8 : velGain(vel)) }
    };
    var vca = V.vca = ac.createGain(), filt = V.filt = ac.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = Math.min(18000, Core.cutHz(def.cut) * Math.pow(f / 261.63, KT[def.id] || 0));
    if (cs) { filt.detune.value = 0; filt.Q.value = 0; cs.c.connect(filt.detune); cs.q.connect(filt.Q); }
    else { filt.detune.value = (set.cut - def.cut) * Core.CUT_CENTS; filt.Q.value = qdb(set.res); }
    filt.connect(vca);
    var out = vca;
    if (ac.createStereoPanner && PAN[def.id]) {
      var pn = ac.createStereoPanner();
      pn.pan.value = Core.clamp((midi - 64) / 40, -1, 1) * PAN[def.id];
      vca.connect(pn); out = pn; V.nodes.push(pn);
    }
    out.connect(G.in);
    var e = V.env, g = vca.gain;
    g.setValueAtTime(0, t0); g.linearRampToValueAtTime(e.peak, t0 + e.a); g.setTargetAtTime(e.peak * e.s, t0 + e.a, Math.max(1e-4, e.d / 4));
    BUILD[def.id](ac, R, V, f, Core.clamp(vel, 0, 1), t0, opts || {});
    if (e.s < 0.001) V.nat = Math.min(V.nat, t0 + e.a + e.d * 1.75 + 0.05);
    V.srcs.forEach(function (s) { s.start(t0); });
    if (isFinite(V.nat)) stopAll(V, V.nat);
    V.srcs[0].onended = function () { cleanupVoice(V); };
    return V;
  }
  function stopAll(V, t) {
    V.srcs.forEach(function (s) { try { s.stop(t); } catch (e) {} });
    V.end = t;
  }
  function cleanupVoice(V) {
    if (V.done) return;
    V.done = true;
    V.srcs.concat(V.extra, V.nodes, [V.filt, V.vca]).forEach(function (n) { try { n.disconnect(); } catch (e) {} });
    if (V.cs) { try { V.cs.c.disconnect(V.filt.detune); } catch (e) {} try { V.cs.q.disconnect(V.filt.Q); } catch (e) {} }
    if (V.onDone) V.onDone();
  }
  // The envelope level at time t — analytic, so a release can start exactly there.
  function levelAt(V, t) { return V.rel && t >= V.rel.t ? V.rel.v * Math.exp(-(t - V.rel.t) / V.rel.tau) : Core.envAt(V.env, t - V.t0); }
  // Release (or, with a tiny `rel`, silence a stolen voice) from time t. Never lengthens.
  function releaseVoice(V, t, rel) {
    if (V.done) return;
    var tt = Math.max(t, V.t0), r = Math.max(0.004, rel), end = tt + r + 0.02;
    if (end >= V.end) return;
    var g = V.vca.gain, v = levelAt(V, tt);
    try {
      if (tt <= V.t0 + V.env.a + 1e-4) { g.cancelScheduledValues(V.t0 + 1e-5); g.linearRampToValueAtTime(v, tt); }
      else { g.cancelScheduledValues(tt); g.setValueAtTime(v, tt); }
      g.setTargetAtTime(0, tt, r / 6);
    } catch (x) {}
    V.rel = { t: tt, v: v, tau: r / 6 };
    stopAll(V, end);
  }

  // ---- the live context ----
  function liveCs(id) {
    if (!A || !A.ac.createConstantSource) return null;
    var c = A.cs[id];
    if (!c) {
      var s = curSet(id), d = VB[id];
      c = A.cs[id] = { c: A.ac.createConstantSource(), q: A.ac.createConstantSource() };
      c.c.offset.value = (s.cut - d.cut) * Core.CUT_CENTS; c.q.offset.value = qdb(s.res);
      c.c.start(); c.q.start();
    }
    return c;
  }
  function updateCs(id) {
    if (!A || !A.cs[id]) return;
    var s = curSet(id), d = VB[id], t = A.ac.currentTime;
    A.cs[id].c.offset.setTargetAtTime((s.cut - d.cut) * Core.CUT_CENTS, t, 0.02);
    A.cs[id].q.offset.setTargetAtTime(qdb(s.res), t, 0.02);
  }
  function ensureAudio() {
    if (!P) return null;
    if (!AC) { if (!P.noAudioToast) { P.noAudioToast = true; toast('This browser has no Web Audio', 'error', 2600); } return null; }
    if (!A) {
      var ac;
      try { ac = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ac = new AC(); } catch (e2) { toast('Could not start audio', 'error'); return null; } }
      A = { ac: ac, R: makeRes(ac), G: null, alloc: new Core.Allocator(P.prefs.poly), vm: {}, cs: {} };
      A.G = buildGraph(ac, A.R);
      applyFx(A.G, ac, P.prefs, true);
      try { var b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, ac.sampleRate); b.connect(ac.destination); b.start(0); } catch (e) {} // iOS unlock
    }
    if (A.ac.state !== 'running') { try { var pr = A.ac.resume(); if (pr && pr.catch) pr.catch(noop); } catch (e) {} }
    playbackSession(true);
    armIdle();
    return A;
  }
  // Suspend after a minute of silence (battery); the next note resumes it.
  function armIdle() {
    if (!P) return;
    clearTimeout(P.idleT);
    P.idleT = setTimeout(function () {
      if (!P || !A) return;
      A.alloc.reap(A.ac.currentTime);
      if (P.pb || P.prefs.metro || P.rec || A.alloc.count()) { armIdle(); return; }
      try { var pr = A.ac.suspend(); if (pr && pr.catch) pr.catch(noop); } catch (e) {}
      playbackSession(false);
    }, IDLE_MS);
  }
  function closeAudio() {
    if (!A) return;
    var a = A;
    A = null;
    try { var t = a.ac.currentTime; a.G.master.gain.cancelScheduledValues(t); a.G.master.gain.setTargetAtTime(0, t, 0.012); } catch (e) {}
    setTimeout(function () { try { a.ac.close(); } catch (e) {} }, 120);
  }
  // iOS: Web Audio follows the ring / silent switch. The Audio Session API (iOS 17+)
  // or a silent looping <audio> element switches the page to "playback".
  function playbackSession(on) {
    var s = NAV.audioSession;
    if (s) {
      try {
        if (on && s.type !== 'playback') { if (P && P.prevSession == null) P.prevSession = s.type || 'auto'; s.type = 'playback'; }
        if (!on && P && P.prevSession != null) { s.type = P.prevSession; P.prevSession = null; }
      } catch (e) {}
      return;
    }
    if (!IS_IOS || !P) return;
    if (on) {
      if (!P.silent) {
        if (!SILENT_URL) SILENT_URL = URL.createObjectURL(new Blob([Core.encodeWAV([new Float32Array(4000)], 8000)], { type: 'audio/wav' }));
        var el = document.createElement('audio');
        el.setAttribute('x-webkit-airplay', 'deny'); el.setAttribute('playsinline', '');
        el.preload = 'auto'; el.loop = true; el.src = SILENT_URL;
        P.silent = el;
      }
      if (P.silent.paused) { try { var pr = P.silent.play(); if (pr && pr.catch) pr.catch(noop); } catch (e) {} }
    } else if (P.silent) { try { P.silent.pause(); } catch (e) {} }
  }

  // ---- notes through the allocator ----
  function noteOn(key, midi, vel, id, t, ph) {
    var a = A;
    if (!a) return 0;
    var ac = a.ac;
    t = Math.max(t || 0, ac.currentTime);
    a.alloc.reap(ac.currentTime);
    var r = a.alloc.on(key, t), V;
    r.stolen.forEach(function (sid) { var v = a.vm[sid]; if (v) releaseVoice(v, t, 0.012); });
    try {
      V = startVoice(ac, a.R, a.G, liveCs(id), id, curSet(id), midi, vel, t, { db: (ph && ph.db) || P.prefs.db, perc: P.prefs.perc });
    } catch (e) { a.alloc.drop(r.id); return 0; }
    V.onDone = function () { if (a.vm[r.id] === V) delete a.vm[r.id]; };
    if (ph && ph.db) V.fixedDb = true;
    a.vm[r.id] = V;
    a.alloc.setEnd(r.id, V.end);
    return r.id;
  }
  function release(id, t, r) {
    var a = A;
    if (!a || !id) return;
    var V = a.vm[id];
    a.alloc.release(id, t);
    if (!V) return;
    releaseVoice(V, Math.max(t || 0, a.ac.currentTime), r == null ? V.env.r : r);
    a.alloc.setEnd(id, V.end);
  }
  function noteOff(key, t) {
    if (!A) return;
    t = Math.max(t || 0, A.ac.currentTime);
    var id = A.alloc.off(key, t, P.pedal);
    if (id) release(id, t);
  }
  function allSoundOff(fast) {
    if (!A) return;
    var t = A.ac.currentTime;
    A.alloc.ids().forEach(function (id) { release(id, t, fast ? 0.03 : null); });
  }

  // =========================================================================
  // Live input: a press (a pointer, a computer key or a MIDI note) → the notes
  // it sounds (chord mode and transpose applied). Counted per note, so two
  // presses of one note re-strike it and the second release lets it go.
  // =========================================================================
  function liveT() { return A ? A.ac.currentTime + 0.003 : 0; }
  function nowT() { return A ? A.ac.currentTime : 0; }
  function bump(o, k, d) { var v = (o[k] || 0) + d; if (v > 0) o[k] = v; else delete o[k]; }
  function soundingFor(m) {
    var pr = P.prefs, ns = pr.chord !== 'off' ? Core.chordNotes(m, pr.chord, pr.inv, pr.sroot, scaleId() || 'major') : [m], out = [];
    ns.forEach(function (n) { if (out.indexOf(n) < 0) out.push(n); });
    return out;
  }
  function press(src, m, vel) {
    if (!P) return;
    if (P.press[src]) unpress(src);
    ensureAudio();
    var t = liveT(), shown = soundingFor(m), tr = P.prefs.tr, ns = [];
    shown.forEach(function (c) { var n = c + tr; if (n >= 0 && n <= 127) ns.push(n); });
    P.press[src] = { m: m, cs: shown.filter(function (c) { return c !== m; }), ns: ns };
    bump(P.down, m, 1); paintKey(m);
    P.press[src].cs.forEach(function (c) { bump(P.chordDn, c, 1); paintKey(c); });
    ns.forEach(function (n) { hold(n, vel, t); });
    dirty();
  }
  function unpress(src) {
    var p = P && P.press[src];
    if (!p) return;
    delete P.press[src];
    var t = liveT();
    bump(P.down, p.m, -1); paintKey(p.m);
    p.cs.forEach(function (c) { bump(P.chordDn, c, -1); paintKey(c); });
    p.ns.forEach(function (n) { unhold(n, t); });
    dirty();
  }
  function hold(n, vel, t) {
    P.held[n] = (P.held[n] || 0) + 1;
    delete P.susRec[n];
    noteOn('L' + n, n, vel, P.prefs.voice, t);
    recOn(n, vel, t);
  }
  function unhold(n, t) {
    if (!P.held[n]) return;
    if (--P.held[n] > 0) return;
    delete P.held[n];
    noteOff('L' + n, t);
    if (P.pedal) P.susRec[n] = 1; else recOff(n, t);
  }
  function releaseInputs() {
    if (!P) return;
    Object.keys(P.press).forEach(unpress);
    P.ptr = {}; P.keys = {};
    if (P.susKey) { P.susKey = false; pedalSync(); }
  }
  // The sustain pedal: the latch button, Space (while held) or a MIDI pedal.
  function pedalSync() {
    if (!P) return;
    var on = !!(P.susLatch || P.susKey || P.susMidi);
    if (on !== P.pedal) {
      P.pedal = on;
      if (!on) {
        var t = liveT();
        if (A) A.alloc.pedalUp(t).forEach(function (id) { release(id, t); });
        Object.keys(P.susRec).forEach(function (n) { recOff(+n, t); });
        P.susRec = {};
      }
    }
    var b = P.ui.sus;
    b.classList.toggle('on', P.pedal);
    b.setAttribute('aria-pressed', P.susLatch ? 'true' : 'false');
    dirty();
  }
  function panic() {
    releaseInputs();
    P.susLatch = false; P.susMidi = false; pedalSync();
    if (P.pb) stopPlay();
    allSoundOff(true);
    P.held = {}; P.susRec = {};
    Object.keys(P.keyEls).forEach(function (m) { paintKey(+m); });
    dirty();
  }

  // ---- pointer: mouse, pen and multi-touch; sliding across keys is a glissando ----
  function kbPoint(e) { var r = P.kbRect; return { x: e.clientX - r.left - P.kb.clientLeft, y: e.clientY - r.top - P.kb.clientTop }; }
  var VEL_KEY = 80 / 127;   // mf: what a computer key (or a fixed velocity) plays
  function velOf(k, y) { return P.prefs.vmode === 'fixed' ? VEL_KEY : Core.velAt(k, y); }
  function onKbDown(e) {
    if (!P || !P.lay || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    try { P.kb.focus({ preventScroll: true }); } catch (x) {}
    try { P.kb.setPointerCapture(e.pointerId); } catch (x) {}
    P.kbRect = P.kb.getBoundingClientRect();
    var p = kbPoint(e), k = Core.keyAt(P.lay, p.x, p.y);
    P.ptr[e.pointerId] = { m: k ? k.m : null };
    if (k) press('p' + e.pointerId, k.m, velOf(k, p.y));
  }
  function onKbMove(e) {
    var st = P && P.ptr[e.pointerId];
    if (!st) return;
    var p = kbPoint(e), k = Core.keyAt(P.lay, p.x, p.y), m = k ? k.m : null;
    if (m === st.m) return;
    st.m = m;
    if (m == null) unpress('p' + e.pointerId);
    else press('p' + e.pointerId, m, velOf(k, p.y));
  }
  function onKbUp(e) {
    if (!P || !P.ptr[e.pointerId]) return;
    delete P.ptr[e.pointerId];
    unpress('p' + e.pointerId);
  }
  // Sideways scrolling (or Shift + wheel) over the keys shifts the octave.
  function onKbWheel(e) {
    var dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
    if (!dx || !P) return;
    e.preventDefault();
    P.wheel += dx;
    if (Math.abs(P.wheel) >= 60) { setOct(P.prefs.oct + (P.wheel > 0 ? 1 : -1)); P.wheel = 0; }
  }

  // ---- the computer keyboard ----
  function focusOk() {
    var d = P.el.ownerDocument, ae = d.activeElement;
    if (!ae || ae === d.body || ae === d.documentElement) return true;
    if (!P.el.contains(ae)) return false;
    if (ae.isContentEditable || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT') return false;
    if (ae.tagName === 'INPUT' && !/^(range|checkbox|radio|button)$/.test(ae.type)) return false;
    return true;
  }
  function onKeyDown(e) {
    if (!P || isMin()) return;
    var code = e.code, k = e.key, d = P.el.ownerDocument, ae = d.activeElement;
    if (k === 'Escape') {
      if (ae && P.el.contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName) && ae.type !== 'range') { e.preventDefault(); ae.blur(); return; }
      if (focusOk()) { e.preventDefault(); e.stopPropagation(); close(); }
      return;
    }
    if (!focusOk()) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (k === 'z' || k === 'Z') && P.el.contains(ae)) { e.preventDefault(); e.stopPropagation(); undo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var onCtl = ae && ae !== d.body && P.el.contains(ae) && ae !== P.kb;
    if (code === 'Space') {
      if (onCtl && ae.tagName === 'BUTTON') return;          // Space presses the button
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat && !P.susKey) { P.susKey = true; pedalSync(); }
      return;
    }
    if ((code === 'ArrowLeft' || code === 'ArrowRight') && !(onCtl && ae.type === 'range')) {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) setOct(P.prefs.oct + (code === 'ArrowRight' ? 1 : -1));
      return;
    }
    var off = Core.codeOffset(code);
    if (off < 0) return;
    e.preventDefault(); e.stopPropagation();
    if (e.repeat || P.keys[code] || !P.lay) return;
    var m = P.lo + off;
    if (m > 127) return;
    P.keys[code] = 1;
    press('k' + code, m, e.shiftKey && P.prefs.vmode !== 'fixed' ? 112 / 127 : VEL_KEY);
  }
  function onKeyUp(e) {
    if (!P) return;
    if (e.code === 'Space' && P.susKey) { P.susKey = false; pedalSync(); e.preventDefault(); return; }
    if (P.keys[e.code]) { delete P.keys[e.code]; unpress('k' + e.code); e.preventDefault(); }
  }
  // Labels follow the user's layout (AZERTY, Dvorak…) where the browser can tell.
  function loadKeyLayout() {
    var kb = NAV.keyboard;
    if (!kb || !kb.getLayoutMap) return;
    try {
      kb.getLayoutMap().then(function (map) {
        if (!P) return;
        var o = {};
        Object.keys(Core.KEYMAP).forEach(function (c) { var v = map.get(c); if (v) o[c] = v.toUpperCase(); });
        P.kmap = o;
        renderKb();
      }, noop);
    } catch (e) {}
  }
  // Keys follow the panel's window (it may be popped out into its own).
  function bindDoc() {
    var d = P.el.ownerDocument, w = d.defaultView || window;
    if (P.doc === d) return;
    unbindDoc();
    P.doc = d; P.win = w;
    d.addEventListener('keydown', onKeyDown, true);
    d.addEventListener('keyup', onKeyUp, true);
    d.addEventListener('visibilitychange', onVis);
    w.addEventListener('blur', onBlur);
  }
  function unbindDoc() {
    if (!P || !P.doc) return;
    P.doc.removeEventListener('keydown', onKeyDown, true);
    P.doc.removeEventListener('keyup', onKeyUp, true);
    P.doc.removeEventListener('visibilitychange', onVis);
    P.win.removeEventListener('blur', onBlur);
    P.doc = null; P.win = null;
  }
  function onBlur() { releaseInputs(); }
  function onVis() {
    if (!P) return;
    if (P.doc.hidden) { releaseInputs(); P.look = LOOK_HIDDEN; if (P.clk) tick(); }
    else {
      P.look = LOOK;
      if (A && (P.pb || P.prefs.metro) && A.ac.state !== 'running') { try { A.ac.resume().catch(noop); } catch (e) {} }
      startRaf();
    }
  }

  // ---- Web MIDI ----
  function connectMidi(auto) {
    if (!NAV.requestMIDIAccess) { if (!auto) toast('This browser has no Web MIDI — try Chrome or Edge', 'error', 2800); return; }
    if (!auto) ensureAudio();
    P.ui.midiSt.textContent = 'Connecting…';
    NAV.requestMIDIAccess({ sysex: false }).then(function (acc) {
      if (!P) return;
      P.midi = acc;
      acc.onstatechange = function () { if (P && P.midi === acc) attachMidi(); };
      attachMidi();
      if (!P.prefs.midi) { P.prefs.midi = true; savePrefs(); }
      if (!auto) toast(P.midiNames.length ? 'MIDI: ' + P.midiNames.join(', ') : 'MIDI is on — plug in a keyboard', 'success', 2200);
    }, function () {
      if (!P) return;
      if (P.prefs.midi) { P.prefs.midi = false; savePrefs(); }
      renderMidi();
      if (!auto) toast('MIDI access wasn’t allowed', 'error', 2200);
    });
  }
  function attachMidi() {
    var names = [];
    try { P.midi.inputs.forEach(function (inp) { inp.onmidimessage = onMidi; if (inp.state !== 'disconnected') names.push(inp.name || 'MIDI input'); }); } catch (e) {}
    P.midiNames = names;
    renderMidi();
  }
  function detachMidi() {
    if (!P || !P.midi) return;
    try { P.midi.onstatechange = null; P.midi.inputs.forEach(function (inp) { inp.onmidimessage = null; }); } catch (e) {}
    P.midi = null; P.midiNames = [];
  }
  function onMidi(e) {
    if (!P) return;
    var d = e.data || [], st = d[0] & 0xf0;
    if (st === 0x90 && d[2] > 0) {
      // before any tap or key the browser keeps audio off: don't queue up notes
      if (!A && NAV.userActivation && !NAV.userActivation.hasBeenActive) { if (!P.midiHint) { P.midiHint = true; toast('Tap the piano once to turn on sound', 'info', 2400); } return; }
      press('m' + d[1], d[1], Math.max(0.05, d[2] / 127));
      return;
    }
    if (st === 0x80 || (st === 0x90 && !d[2])) { unpress('m' + d[1]); return; }
    if (st === 0xb0) {
      if (d[1] === 64) { var on = d[2] >= 64; if (on !== P.susMidi) { P.susMidi = on; pedalSync(); } }
      else if (d[1] === 120 || d[1] === 123) { Object.keys(P.press).forEach(function (s) { if (s.charAt(0) === 'm') unpress(s); }); if (d[1] === 120) allSoundOff(true); }
    }
  }
  function renderMidi() {
    if (!P) return;
    var on = !!P.midi, n = P.midiNames.length;
    P.ui.midiBtn.textContent = on ? 'Disconnect' : 'Connect';
    P.ui.midiSt.textContent = !NAV.requestMIDIAccess ? 'Not available in this browser' : on ? (n ? P.midiNames.join(', ') : 'No device found — plug one in') : 'Off';
  }

  // =========================================================================
  // Recording (looper style: during loop playback, REC overdubs)
  // =========================================================================
  function recOn(n, vel, t) {
    var R = P.rec;
    if (!R) return;
    if (R.st === 'arm') beginTake(t);
    R.r.on(n, Math.max(1, Math.round(vel * 127)), t);
  }
  function recOff(n, t) { if (P.rec && P.rec.st === 'on') P.rec.r.off(n, t); }
  function toggleRec() {
    if (P.rec) { if (P.rec.st === 'arm') { P.rec = null; syncTransport(); } else endTake(); return; }
    if (!ensureAudio()) return;
    if (P.pb && P.pb.src !== 'cur') stopPlay();
    var R = P.rec = { st: 'arm', r: new Core.Recorder(), bpm: P.prefs.bpm, t0: 0, start: 0, bar: false, dub: false };
    if (P.pb) {
      // overdub: timed against the pass that is playing now
      var pb = P.pb, now = nowT();
      R.dub = true; R.st = 'on'; R.start = now; R.bpm = clkBpm();
      R.t0 = timeAt(timeAt(pb.ps) <= now ? pb.ps : Math.min(pb.vps, pb.ps));   // a pass start already heard (notes wrap into the loop)
    }
    syncTransport();
    startRaf();
  }
  function beginTake(t) {
    var R = P.rec;
    R.st = 'on'; R.start = t; R.bpm = P.prefs.bpm;
    if (P.clk && P.prefs.metro) {
      // with the metronome on, the take starts on the bar line at (or just after) the first note
      var bar = Core.barTicks(P.clk.ts), beat = Core.beatTicks(P.clk.ts), abs = absAt(t);
      R.t0 = timeAt(Math.floor((abs + 0.15 * beat) / bar) * bar);
      R.bar = true; R.bpm = clkBpm();
    } else R.t0 = t;
    syncTransport();
  }
  function endTake() {
    var R = P.rec;
    P.rec = null;
    syncTransport();
    if (!R || R.st !== 'on') return;
    var notes = R.r.end(Math.max(nowT(), R.start));
    if (!notes.length) return;
    pushUndo();
    if (R.dub) {
      P.phrase = Core.overdub(P.phrase, Core.secsToTicks(notes, R.bpm, R.t0, 6));
      toast('Added ' + plural(notes.length, 'note'), 'success', 1500);
    } else {
      P.phrase = Core.toPhrase(notes, { bpm: R.bpm, t0: R.t0, voice: P.prefs.voice, ts: P.prefs.ts, barAlign: R.bar, db: P.prefs.voice === 'organ' ? P.prefs.db : '' });
      P.linked = null;
      toast('Recorded ' + plural(P.phrase.notes.length, 'note') + ' · ' + clock(Core.phraseSecs(P.phrase)), 'success', 1700);
    }
    phraseChanged();
  }

  // =========================================================================
  // Transport: one clock (audio time ↔ ticks) drives playback and the metronome.
  // =========================================================================
  function clkBpm() { return P.clk ? 60 / (P.clk.spt * PPQ) : P.prefs.bpm; }
  function timeAt(abs) { var c = P.clk; return c.t0 + (abs - c.base) * c.spt; }
  function absAt(t) { var c = P.clk; return c.base + (t - c.t0) / c.spt; }
  function setClock(t0, bpm, ts) { P.clk = { t0: t0, base: 0, spt: 60 / (bpm * PPQ), ts: ts }; P.hz = t0; }
  // A tempo change takes over where scheduling has reached (so nothing already queued moves).
  function reanchor(bpm, ts) {
    var c = P.clk;
    if (!c) return;
    var H = Math.max(P.hz || 0, nowT()), b = absAt(H);
    c.t0 = H; c.base = b; c.spt = 60 / (bpm * PPQ);
    if (ts) c.ts = ts;
  }
  function ensureTimer() { if (!P.timer) P.timer = setInterval(tick, TICK_MS); startRaf(); }
  function maybeStopClock() {
    if (P.pb || P.prefs.metro) return;
    P.clk = null;
    clearInterval(P.timer); P.timer = 0;
  }
  function tick() {
    if (!P || !A || !P.clk) return;
    var now = A.ac.currentTime, H = now + P.look, hT = absAt(H), pb = P.pb, g;
    if (pb) {
      for (g = 0; g < 4096; g++) {
        if (pb.idx >= pb.ev.length) {
          var endAbs = pb.ps + pb.len;
          if (endAbs > hT) break;
          if (pb.loop) {
            pb.ps = endAbs;
            if (pb.src === 'cur' && pb.ph !== P.phrase && P.phrase.notes.length) loadPb(pb, P.phrase);   // edits play from the next pass
            else pb.idx = 0;
            P.vq.push({ t: timeAt(pb.ps), k: 'pass', ps: pb.ps, len: pb.len });
            continue;
          }
          if (now >= timeAt(endAbs) + 0.02) { finishPlay(); pb = null; }
          break;
        }
        var e = pb.ev[pb.idx], abs = pb.ps + e.k;
        if (abs >= hT) break;
        var t = Math.max(timeAt(abs), now);
        if (e.on) pbOn(pb, e.n, e.v, t); else pbOff(e.n, t);
        pb.idx++;
      }
    }
    if (P.prefs.metro && P.clk) {
      var ts = P.clk.ts, bt = Core.beatTicks(ts), bar = Core.barTicks(ts);
      if (P.mNext < hT - 4 * bt) P.mNext = Math.ceil(absAt(now) / bt) * bt;   // after a stall, don't burst
      for (g = 0; P.mNext < hT && g < 64; g++) {
        var tt = timeAt(P.mNext);
        if (tt >= now - 0.005) {
          var acc = ((P.mNext % bar) + bar) % bar === 0;
          clickAt(Math.max(tt, now), acc);
          P.vq.push({ t: tt, k: 'beat', acc: acc });
        }
        P.mNext += bt;
      }
    }
    P.hz = H;
  }
  function clickAt(t, acc) {
    var ac = A.ac, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = acc ? 1760 : 1175;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(acc ? 0.55 : 0.34, t + 0.0015); g.gain.setTargetAtTime(0, t + 0.0015, 0.014);
    o.connect(g); g.connect(A.G.click);
    o.start(t); o.stop(t + 0.12);
    o.onended = function () { try { g.disconnect(); } catch (x) {} };
  }
  function loadPb(pb, ph) {
    var ev = [];
    ph.notes.forEach(function (x) { ev.push({ k: x.t, on: 1, n: x.n, v: x.v }); ev.push({ k: x.t + x.d, on: 0, n: x.n }); });
    ev.sort(function (a, b) { return a.k - b.k || a.on - b.on; });
    pb.ph = ph; pb.ev = ev; pb.idx = 0;
    pb.len = Math.max(1, ph.len || Core.phraseEnd(ph));
  }
  function pbVoice(pb) { return pb.src === 'cur' ? P.phrase : pb.ph; }
  function pbOn(pb, n, v, t) {
    var ph = pbVoice(pb);
    noteOn('P' + n, n, v / 127, ph.voice, t, ph);
    P.vq.push({ t: t, k: 'on', n: n });
  }
  function pbOff(n, t) {
    if (A) { var id = A.alloc.off('P' + n, t, false); if (id) release(id, t); }
    P.vq.push({ t: t, k: 'off', n: n });
  }
  function play(ph, src) {
    if (!ph || !ph.notes.length) { toast('Nothing to play yet — press ● and play something', 'info', 2200); return; }
    if (!ensureAudio()) return;
    if (P.pb) stopPlay();
    var cur = src === 'cur';
    setClock(A.ac.currentTime + 0.08, cur ? P.prefs.bpm : ph.bpm, cur ? P.prefs.ts : ph.ts);
    P.mNext = 0;
    var pb = P.pb = { src: src, ph: null, ev: null, len: 1, ps: 0, idx: 0, loop: cur && P.prefs.loop, vps: 0, vlen: 1 };
    loadPb(pb, ph);
    pb.vlen = pb.len;
    ensureTimer();
    tick();
    syncTransport();
    renderBlocks();
  }
  function killVoice(id, V, now) {
    try { V.vca.gain.cancelScheduledValues(0); V.vca.gain.setValueAtTime(0, now); } catch (e) {}
    stopAll(V, now);
    A.alloc.drop(id);
  }
  function stopPlay() {
    if (!P.pb) return;
    P.pb = null;
    if (P.rec && P.rec.dub) endTake();
    if (A) {
      var now = A.ac.currentTime;
      A.alloc.v.slice().forEach(function (x) {
        if (String(x.key).charAt(0) !== 'P') return;
        var V = A.vm[x.id];
        if (V && V.t0 > now + 0.002) killVoice(x.id, V, now); else release(x.id, now, 0.06);
      });
    }
    P.vq = P.vq.filter(function (e) { return e.k === 'beat'; });
    var was = P.pbOn;
    P.pbOn = {};
    Object.keys(was).forEach(function (m) { paintKey(+m); });
    afterPlay();
  }
  function finishPlay() {
    P.pb = null;
    if (P.rec && P.rec.dub) endTake();
    afterPlay();
  }
  function afterPlay() {
    if (P.prefs.metro && P.clk) reanchor(P.prefs.bpm, P.prefs.ts);
    else maybeStopClock();
    syncTransport();
    renderBlocks();
    dirty();
  }
  function togglePlay() {
    if (P.pb || P.rec) { if (P.rec) endTake(); stopPlay(); syncTransport(); return; }
    play(P.phrase, 'cur');
  }
  function toggleMetro() {
    var pr = P.prefs;
    pr.metro = !pr.metro;
    if (pr.metro) {
      if (!ensureAudio()) { pr.metro = false; syncTransport(); return; }
      var now = nowT();
      if (!P.clk) { setClock(now + 0.06, pr.bpm, pr.ts); P.mNext = 0; }
      else { var bt = Core.beatTicks(P.clk.ts); P.mNext = Math.ceil(absAt(now + 0.03) / bt) * bt; }
      ensureTimer();
      tick();
    } else maybeStopClock();
    savePrefs();
    syncTransport();
  }
  function setTempo(v) {
    var b = Math.round(Core.clamp(+v || P.prefs.bpm, 20, 300));
    if (P.rec && P.rec.st === 'on') { syncTransport(); return; }   // fixed while a take runs
    if (b !== P.prefs.bpm) {
      P.prefs.bpm = b; savePrefs();
      if (P.phrase.notes.length && P.phrase.bpm !== b) { P.phrase.bpm = b; savePhrase(); renderPhrase(); }
      if (P.clk && (!P.pb || P.pb.src === 'cur')) reanchor(b);
    }
    syncTransport();
  }
  function setMeter(ts) {
    P.prefs.ts = ts; savePrefs();
    if (P.phrase.notes.length) { P.phrase.ts = [ts[0], ts[1]]; savePhrase(); }
    if (P.clk && (!P.pb || P.pb.src === 'cur')) P.clk.ts = ts;
    renderPhrase();
  }
  function syncTransport() {
    if (!P) return;
    var u = P.ui, pr = P.prefs, R = P.rec, busy = !!(P.pb || R);
    u.play.innerHTML = busy ? ICON.stop : ICON.play;
    u.play.setAttribute('aria-label', busy ? 'Stop' : 'Play the phrase');
    u.play.title = busy ? 'Stop' : 'Play the phrase';
    u.play.classList.toggle('on', !!(P.pb && P.pb.src === 'cur'));
    u.rec.classList.toggle('arm', !!(R && R.st === 'arm'));
    u.rec.classList.toggle('on', !!(R && R.st === 'on'));
    u.rec.setAttribute('aria-pressed', R ? 'true' : 'false');
    u.rec.title = R ? (R.st === 'arm' ? 'Recording starts with your first note — tap to cancel' : 'Stop recording') : (P.pb && P.pb.src === 'cur' ? 'Overdub onto the loop' : 'Record');
    u.loop.classList.toggle('on', pr.loop);
    u.loop.setAttribute('aria-pressed', pr.loop ? 'true' : 'false');
    u.metro.classList.toggle('on', pr.metro);
    u.metro.setAttribute('aria-pressed', pr.metro ? 'true' : 'false');
    var locked = !!(R && R.st === 'on');
    if (P.doc && P.doc.activeElement !== u.bpm) u.bpm.value = pr.bpm;
    u.bpm.disabled = locked; u.bpmDn.disabled = locked; u.bpmUp.disabled = locked;
    status(true);
  }
  // The time readout beside the transport.
  function status(force) {
    var u = P.ui, R = P.rec, pb = P.pb, now = nowT(), s, x = '';
    if (R && R.st === 'on' && !R.dub) { s = clock(now - R.start); x = plural(R.r.count(), 'note'); }
    else if (R && R.st === 'arm') { s = 'Ready'; x = 'starts on your first note'; }
    else if (pb && P.clk) {
      var pos = Core.clamp(absAt(now) - pb.vps, 0, pb.vlen), bpm = clkBpm();
      s = clock(Core.ticksToSec(pos, bpm));
      x = '/ ' + clock(Core.ticksToSec(pb.vlen, bpm)) + (R && R.dub ? ' · overdub' : '');
    } else {
      var ph = P.phrase;
      s = ph.notes.length ? clock(Core.phraseSecs(ph)) : '';
      x = ph.notes.length ? plural(ph.notes.length, 'note') : '';
    }
    if (force || s !== P.stS) { P.stS = s; u.stT.textContent = s; }
    if (force || x !== P.stX) { P.stX = x; u.stX.textContent = x; }
  }

  // ---- the animation loop: visual events from the scheduler, playhead, beat light ----
  function rafWin() { return (P && P.el.ownerDocument.defaultView) || window; }
  function startRaf() { if (!P || P.raf || isMin()) return; P.rafW = rafWin(); P.raf = P.rafW.requestAnimationFrame(frame); }
  function stopRaf() { if (P && P.raf) { try { P.rafW.cancelAnimationFrame(P.raf); } catch (e) {} P.raf = 0; } }
  function dirty() { if (!P) return; P.dirtyF = true; startRaf(); }
  function frame() {
    if (!P) return;
    P.raf = 0;
    if (isMin()) return;
    var now = nowT(), u = P.ui, wall = Date.now();
    if (P.vq.length) {
      var touched = {};
      P.vq = P.vq.filter(function (e) {
        if (e.t > now) return true;
        if (e.k === 'on') { bump(P.pbOn, e.n, 1); touched[e.n] = 1; }
        else if (e.k === 'off') { bump(P.pbOn, e.n, -1); touched[e.n] = 1; }
        else if (e.k === 'pass' && P.pb) { P.pb.vps = e.ps; P.pb.vlen = e.len; }
        else if (e.k === 'beat') { u.beat.classList.toggle('acc', e.acc); u.beat.classList.add('hit'); P.beatT = wall; }
        return false;
      });
      var ks = Object.keys(touched);
      if (ks.length) { ks.forEach(function (m) { paintKey(+m); }); P.dirtyF = true; }
    }
    if (P.beatT && wall - P.beatT > 90) { u.beat.classList.remove('hit'); P.beatT = 0; }
    var pb = P.pb;
    if (pb && pb.src === 'cur' && P.clk) {
      var w = u.roll.clientWidth, pos = Core.clamp(absAt(now) - pb.vps, 0, pb.vlen);
      u.ph.style.transform = 'translateX(' + Math.round(pos / pb.vlen * w) + 'px)';
      if (!P.phShown) { u.ph.hidden = false; P.phShown = true; }
    } else if (P.phShown) { u.ph.hidden = true; P.phShown = false; }
    status(false);
    if (P.dirtyF) { P.dirtyF = false; drawMap(); readout(); }
    if (P.pb || P.prefs.metro || P.vq.length || P.rec || P.beatT) P.raf = (P.rafW = rafWin()).requestAnimationFrame(frame);
  }

  // =========================================================================
  // Keyboard view
  // =========================================================================
  var WHITES = [];
  for (var wm = Core.LO_MIDI; wm <= Core.HI_MIDI; wm++) if (!Core.isBlack(wm)) WHITES.push(wm);
  var ROOTS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  function pretty(s) { return String(s).replace(/([A-G])b/g, '$1♭').replace(/#/g, '♯'); }
  function finePointer() { return mq('(hover: hover) and (pointer: fine)'); }
  function kbConfig(w) {
    var pr = P.prefs, coarse = mq('(pointer: coarse)');
    var rows = pr.rows || (coarse && w < 560 ? 2 : 1), oct;
    if (pr.keys) oct = pr.keys;
    else if (rows === 2) oct = w >= 520 ? 4 : 2;
    else oct = Core.autoOctaves(w, coarse ? 40 : 28);
    var rf = Core.rowsFor(oct, rows);
    return { rows: rf.rows, per: rf.per, span: 12 * rf.per * rf.rows };
  }
  function maxOct() { return Math.max(1, Math.floor((Core.HI_MIDI - P.cfg.span) / 12) - 1); }
  function setOct(o) {
    if (!P || !P.cfg) return;
    o = Core.clamp(Math.round(o), 1, maxOct());
    if (o === P.prefs.oct) return;
    P.prefs.oct = o; savePrefs();
    renderKb();
  }
  function renderKb() {
    if (!P || isMin()) return;
    var kb = P.kb, w = kb.clientWidth;
    if (!w) return;
    var cfg = P.cfg = kbConfig(w), two = cfg.rows === 2;
    P.root.classList.toggle('pn-two', two);
    if (!P.el.classList.contains('cade-sized')) {
      var hh = two ? 2 * Core.clamp(Math.round(w * 0.36), 120, 170) + 8 : Core.clamp(Math.round(w * 0.21), 124, 210);
      if (kb.style.height !== hh + 'px') kb.style.height = hh + 'px';
    } else if (kb.style.height) kb.style.height = '';
    var h = kb.clientHeight || 160;
    P.lo = 12 * (Core.clamp(P.prefs.oct, 1, maxOct()) + 1);
    var lay = P.lay = Core.layout({ lo: P.lo, octaves: cfg.per * cfg.rows, rows: cfg.rows, width: w, height: h, gap: two ? 8 : 0 });
    var pr = P.prefs, hl = highlightSet(), sp = spell(), names = pr.names;
    var labels = pr.kl === true || (pr.kl == null && finePointer()), km = P.kmap || {};
    var html = '';
    lay.keys.forEach(function (k) {
      var p = Core.pc(k.m), cls = 'pn-k ' + (k.black ? 'pn-b' : 'pn-w');
      if (hl) cls += hl[p] ? ' pn-in' + (p === pr.sroot ? ' pn-root' : '') : ' pn-out';
      var showName = names === 'all' || (names === 'white' && !k.black) || (names === 'c' && p === 0);
      var code = labels ? Core.codeFor(k.m - P.lo, cfg.rows, k.row) : '', lab = code ? (km[code] || Core.codeLabel(code)) : '';
      var x = k.black ? k.x : k.x + 0.5, kw = k.black ? k.w : k.w - 1;
      html += '<div class="' + cls + '" data-m="' + k.m + '" style="left:' + x.toFixed(1) + 'px;top:' + k.y.toFixed(1) + 'px;width:' + kw.toFixed(1) + 'px;height:' + k.h.toFixed(1) + 'px">' +
        (lab ? '<span class="pn-kk">' + esc(lab) + '</span>' : '') + '<i class="pn-kd"></i>' +
        (showName ? '<span class="pn-kn">' + esc(pretty(Core.noteName(k.m, sp))) + '</span>' : '') + '</div>';
    });
    kb.innerHTML = html;
    P.keyEls = {};
    var els = kb.children;
    for (var i = 0; i < els.length; i++) { var m = +els[i].getAttribute('data-m'); (P.keyEls[m] || (P.keyEls[m] = [])).push(els[i]); }
    Object.keys(P.keyEls).forEach(function (mm) { paintKey(+mm); });
    P.ui.range.textContent = pretty(Core.noteName(lay.lo, sp)) + '–' + pretty(Core.noteName(lay.hi, sp));
    P.ui.octDn.disabled = P.prefs.oct <= 1;
    P.ui.octUp.disabled = P.prefs.oct >= maxOct();
    P.root.classList.toggle('pn-narrow', P.root.clientWidth < 460);
    dirty();
  }
  function paintKey(m) {
    var els = P && P.keyEls[m];
    if (!els) return;
    var on = !!P.down[m], ch = !on && !!P.chordDn[m], pb = !!P.pbOn[m];
    for (var i = 0; i < els.length; i++) {
      var c = els[i].classList;
      c.toggle('on', on); c.toggle('ch', ch); c.toggle('pb', pb && !on);
    }
  }
  // Colors for the canvases, resolved from the theme variables.
  function rgb(v) {
    var pr = P.ui.probe;
    pr.style.color = '';
    pr.style.color = v;
    var m = (getComputedStyle(pr).color || '').match(/[\d.]+/g);
    return m ? [+m[0], +m[1], +m[2]] : [128, 128, 128];
  }
  function css(c, a) { return a == null ? 'rgb(' + c.map(Math.round).join(',') + ')' : 'rgba(' + c.map(Math.round).join(',') + ',' + a + ')'; }
  function mixc(a, b, t) { return [0, 1, 2].map(function (i) { return a[i] + (b[i] - a[i]) * t; }); }
  function palette() {
    if (P.pal) return P.pal;
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var text = rgb('var(--text)'), surf = rgb('var(--surface)'), bg = rgb('var(--bg)');
    return (P.pal = {
      dark: dark, text: text, surf: surf, s2: rgb('var(--surface-2)'), border: rgb('var(--border)'), faint: rgb('var(--text-faint)'),
      acc: rgb('var(--accent)'), blue: rgb('var(--ws-blue-fg)'),
      w: dark ? mixc(surf, text, 0.86) : surf, b: dark ? bg : text
    });
  }
  function sizeCanvas(cv, w, h) {
    var dpr = Math.min(3, (P.el.ownerDocument.defaultView || window).devicePixelRatio || 1);
    var W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return ctx;
  }
  // The 88-key strip: where the visible keys sit; drag it to move them.
  function drawMap() {
    if (!P || !P.cfg) return;
    var cv = P.ui.map, w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    var c = palette(), ctx = sizeCanvas(cv, w, h), ww = w / WHITES.length, i;
    ctx.fillStyle = css(c.w); ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = css(c.border);
    for (i = 1; i < WHITES.length; i++) ctx.fillRect(Math.round(i * ww), 0, 1, h);
    ctx.fillStyle = css(c.b);
    for (var m = Core.LO_MIDI; m <= Core.HI_MIDI; m++) if (Core.isBlack(m)) { var bx = Core.whiteIndex(m) * ww; ctx.fillRect(bx - ww * 0.3, 0, ww * 0.6, h * 0.58); }
    var x0 = Core.whiteIndex(P.lo) * ww, x1 = (Core.whiteIndex(P.lo + P.cfg.span) + 1) * ww;
    ctx.fillStyle = css(c.dark ? [0, 0, 0] : c.text, c.dark ? 0.5 : 0.28);
    ctx.fillRect(0, 0, x0, h); ctx.fillRect(x1, 0, w - x1, h);
    ctx.strokeStyle = css(c.acc); ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 1, 1, Math.max(2, x1 - x0 - 2), h - 2);
    var dot = function (mm, col) {
      if (mm < Core.LO_MIDI || mm > Core.HI_MIDI) return;
      var blk = Core.isBlack(mm), x = blk ? Core.whiteIndex(mm) * ww : (Core.whiteIndex(mm) + 0.5) * ww;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, blk ? h * 0.3 : h * 0.76, Math.max(1.8, Math.min(3, ww * 0.42)), 0, 6.3); ctx.fill();
    };
    Object.keys(P.pbOn).forEach(function (mm) { dot(+mm, css(c.blue)); });
    Object.keys(P.chordDn).forEach(function (mm) { dot(+mm, css(c.acc, 0.6)); });
    Object.keys(P.down).forEach(function (mm) { dot(+mm, css(c.acc)); });
  }
  function onMapDown(e) {
    if (!P || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    try { P.ui.map.setPointerCapture(e.pointerId); } catch (x) {}
    P.mapPtr = e.pointerId;
    mapSeek(e);
  }
  function onMapMove(e) { if (P && P.mapPtr === e.pointerId) mapSeek(e); }
  function onMapUp(e) { if (P && P.mapPtr === e.pointerId) P.mapPtr = null; }
  function mapSeek(e) {
    var r = P.ui.map.getBoundingClientRect(), x = (e.clientX - r.left) / (r.width || 1);
    var mid = WHITES[Core.clamp(Math.floor(x * WHITES.length), 0, WHITES.length - 1)];
    setOct(Math.round((mid - P.cfg.span / 2) / 12) - 1);
  }
  // The line above the keys: what you're holding (a note and its pitch, an interval
  // or a chord), else the voice and the learning helpers that are on.
  function readout() {
    if (!P) return;
    var ns = Object.keys(P.held).map(Number), d = Core.describe(ns, spell()), t, s;
    if (ns.length) { t = d.title || d.detail; s = d.title ? d.detail : ''; }
    else { t = VB[P.prefs.voice].name; s = idleDetail(); }
    t = pretty(t); s = pretty(s);
    if (t !== P.rdT) { P.rdT = t; P.ui.rt.textContent = t; }
    if (s !== P.rdS) { P.rdS = s; P.ui.rd.textContent = s; }
    P.ui.read.classList.toggle('pn-idle', !ns.length);
  }
  function hlName() {
    var pr = P.prefs, s = pr.sc;
    if (Core.SCALE_BY[s]) return ROOTS[pr.sroot] + ' ' + Core.SCALE_BY[s].name.toLowerCase();
    if (/^c-/.test(s) && Core.CHORD_BY[s.slice(2)]) return ROOTS[pr.sroot] + Core.CHORD_BY[s.slice(2)].sym + ' chord';
    return '';
  }
  function chordModeName(id) {
    if (Core.CHORD_BY[id]) return Core.CHORD_BY[id].name.toLowerCase();
    for (var i = 0; i < Core.CHORD_MODES.length; i++) if (Core.CHORD_MODES[i].id === id) return Core.CHORD_MODES[i].name.toLowerCase();
    return id;
  }
  function idleDetail() {
    var pr = P.prefs, bits = [], h = hlName();
    if (h) bits.push(h);
    if (pr.chord !== 'off') bits.push('chord mode: ' + chordModeName(pr.chord));
    if (pr.tr) bits.push('transpose ' + (pr.tr > 0 ? '+' : '−') + Math.abs(pr.tr));
    if (P.pedal) bits.push('sustain');
    if (bits.length) return bits.join(' · ');
    return finePointer() ? 'Click the keys, or type Z S X D C … and Q 2 W 3 E …' : 'Tap the keys, or slide across them';
  }

  // =========================================================================
  // Phrase: undo, editing, the roll, saving into the note, export
  // =========================================================================
  function pushUndo() {
    P.undo.push(Core.clonePhrase(P.phrase));
    if (P.undo.length > 30) P.undo.shift();
  }
  function undo() {
    if (!P.undo.length) { toast('Nothing to undo', 'info', 1200); return; }
    if (P.rec) endTake();
    P.phrase = P.undo.pop();
    syncPhraseTempo();
    phraseChanged();
    toast('Undone', 'info', 1000);
  }
  function syncPhraseTempo() {
    if (!P.phrase.notes.length) return;
    P.prefs.bpm = P.phrase.bpm; P.prefs.ts = [P.phrase.ts[0], P.phrase.ts[1]]; savePrefs();
    if (P.clk && (!P.pb || P.pb.src === 'cur')) reanchor(P.prefs.bpm, P.prefs.ts);
  }
  function phraseChanged() {
    savePhrase();
    if (P.pb && P.pb.src === 'cur' && !P.phrase.notes.length) stopPlay();
    renderPhrase();
    syncTransport();
  }
  function phraseSummary(ph) {
    var bars = ph.len / Core.barTicks(ph.ts);
    return { notes: ph.notes.length, bars: Math.abs(bars - Math.round(bars)) < 0.01 ? String(Math.round(bars)) : bars.toFixed(1), secs: clock(Core.phraseSecs(ph)) };
  }
  function renderPhrase() {
    if (!P) return;
    var u = P.ui, ph = P.phrase, has = ph.notes.length > 0, s = phraseSummary(ph);
    u.sNotes.textContent = s.notes; u.sBars.textContent = has ? s.bars : '–'; u.sTime.textContent = has ? s.secs : '–'; u.sTempo.textContent = ph.bpm;
    if (P.doc && P.doc.activeElement !== u.title) u.title.value = ph.title;
    u.pvoice.value = ph.voice;
    setSeg('meter', P.prefs.ts.join('/'));
    u.undo.disabled = !P.undo.length;
    ['save', 'wav', 'mid', 'copy', 'qa', 'tdn', 'tup', 'clear'].forEach(function (k) { u[k].disabled = !has; });
    var lk = linkedBlock();
    u.upd.hidden = !lk;
    if (lk) u.upd.textContent = 'Update block ' + (lk.index + 1);
    u.save.textContent = lk ? 'Save as new' : 'Save to note';
    u.save.classList.toggle('pri', !lk);
    u.upd.classList.toggle('pri', !!lk);
    u.rollEmpty.hidden = has;
    drawRoll();
    status(true);
  }
  function drawRoll() {
    if (!P || !P.paneOpen('phrase')) return;
    var cv = P.ui.roll, w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    var c = palette(), ctx = sizeCanvas(cv, w, h), ph = P.phrase;
    ctx.fillStyle = css(c.s2); ctx.fillRect(0, 0, w, h);
    if (!ph.notes.length) return;
    var lo = 127, hi = 0;
    ph.notes.forEach(function (x) { if (x.n < lo) lo = x.n; if (x.n > hi) hi = x.n; });
    lo -= 2; hi += 2;
    var rows = hi - lo + 1, rh = h / rows, L = Math.max(1, ph.len), bar = Core.barTicks(ph.ts), beat = Core.beatTicks(ph.ts), t;
    for (t = beat; t < L; t += beat) {
      ctx.fillStyle = css(c.border, t % bar === 0 ? 1 : 0.45);
      ctx.fillRect(Math.round(t / L * w), 0, 1, h);
    }
    ph.notes.forEach(function (x) {
      var x0 = x.t / L * w, ww = Math.max(2, x.d / L * w - 1), y = (hi - x.n) * rh;
      ctx.fillStyle = css(c.acc, 0.35 + 0.65 * x.v / 127);
      ctx.fillRect(x0, y + 0.5, ww, Math.max(1.5, rh - 1));
    });
  }
  // Where in the note the loaded / saved block is (tracked through edits).
  function linkedBlock() {
    if (!P.linked) return null;
    for (var i = 0; i < P.blocks.length; i++) if (P.blocks[i].b.from === P.linked.from) return P.blocks[i].b;
    return null;
  }
  function editor() {
    var ed = Cade.editor;
    if (!ed || !ed.state) { toast('Open a note first', 'error'); return null; }
    if (ed.state.readOnly) { toast('This note is read-only', 'error'); return null; }
    return ed;
  }
  function saveToNote() {
    var ph = P.phrase;
    if (!ph.notes.length) return;
    var ed = editor();
    if (!ed) return;
    var st = ed.state, doc = st.doc, line = doc.lineAt(st.selection.main.head), text = Core.blockText(ph), at, ins;
    // never inside another fenced block: after it
    var full = doc.toString(), fence = fenceAround(full, line.from);
    if (fence != null) line = doc.lineAt(fence);
    if (!line.text.trim()) { at = line.from; ins = (line.number > 1 && doc.line(line.number - 1).text.trim() ? '\n' : '') + text + '\n'; }
    else { at = line.to; ins = '\n\n' + text + (line.to < doc.length ? '\n' : '\n'); }
    var start = at + ins.indexOf('```');
    ed.dispatch({ changes: { from: at, insert: ins }, selection: { anchor: at + ins.length }, scrollIntoView: true, userEvent: 'input' });
    P.linked = { from: start };
    refreshBlocks();
    var lk = linkedBlock();
    toast('Saved as block ' + (lk ? lk.index + 1 : '') + ' in this note', 'success', 1600);
  }
  // If pos sits inside a fenced code block, the position of that block's last line.
  function fenceAround(doc, pos) {
    var lines = doc.split('\n'), p = 0, open = null;
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i], m = /^ {0,3}(`{3,}|~{3,})/.exec(ln);
      if (!open && m) open = { f: m[1], from: p };
      else if (open && m && m[1].charAt(0) === open.f.charAt(0) && m[1].length >= open.f.length && !ln.slice(ln.indexOf(m[1]) + m[1].length).trim()) {
        if (pos >= open.from && pos <= p + ln.length) return p;
        open = null;
      }
      p += ln.length + 1;
    }
    return open && pos >= open.from ? Math.max(0, doc.length) : null;
  }
  function updateBlock() {
    var b = linkedBlock();
    if (!b) { toast('That block moved or was deleted — use “Save to note”', 'error', 2400); P.linked = null; renderPhrase(); return; }
    var ed = editor();
    if (!ed) return;
    var text = Core.blockText(P.phrase);
    ed.dispatch({ changes: { from: b.from, to: b.to, insert: text }, userEvent: 'input' });
    P.linked = { from: b.from };
    refreshBlocks();
    toast('Block ' + (b.index + 1) + ' updated', 'success', 1400);
  }
  function slug(s) { return (String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)) || 'phrase'; }
  function download(blob, name) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    P.urls.push(url);
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} if (P) P.urls = P.urls.filter(function (x) { return x !== url; }); }, 60000);
  }
  function exportMidi() {
    var ph = P.phrase;
    if (!ph.notes.length) return;
    download(new Blob([Core.writeMidi(ph, { name: ph.title || 'Phrase' })], { type: 'audio/midi' }), slug(ph.title) + '.mid');
  }
  // WAV: the phrase rendered offline through the same voices and effects.
  function renderPhrase44(ph) {
    var sr = 44100, set = curSet(ph.voice), spt = 60 / (ph.bpm * PPQ), lead = 0.02;
    var secs = Core.phraseSecs(ph) + lead + set.r + IR_SECS + 0.3;
    if (secs > 600) return Promise.reject(new Error('long'));
    var oac = new OAC(2, Math.ceil(secs * sr), sr), R = makeRes(oac), G = buildGraph(oac, R);
    applyFx(G, oac, P.prefs, true);
    ph.notes.forEach(function (x) {
      var V = startVoice(oac, R, G, null, ph.voice, set, x.n, x.v / 127, lead + x.t * spt, { db: ph.db || P.prefs.db, perc: P.prefs.perc });
      releaseVoice(V, lead + (x.t + x.d) * spt, V.env.r);
    });
    return new Promise(function (res, rej) {
      var done = false;
      oac.oncomplete = function (e) { if (!done) { done = true; res(e.renderedBuffer); } };
      try { var p = oac.startRendering(); if (p && p.then) p.then(function (b) { if (!done) { done = true; res(b); } }, rej); } catch (e) { rej(e); }
    });
  }
  function exportWav() {
    var ph = P.phrase, u = P.ui;
    if (!ph.notes.length || P.rendering) return;
    if (!OAC) { toast('This browser can’t render audio offline', 'error'); return; }
    P.rendering = true; u.wav.disabled = true; u.wav.textContent = 'Rendering…';
    var snap = Core.clonePhrase(ph);
    renderPhrase44(snap).then(function (buf) {
      var chans = [buf.getChannelData(0), buf.numberOfChannels > 1 ? buf.getChannelData(1) : buf.getChannelData(0)];
      // trim the silent tail, fade the last few milliseconds
      var end = chans[0].length, min = Math.floor(Core.phraseSecs(snap) * buf.sampleRate);
      while (end > min && Math.abs(chans[0][end - 1]) < 1e-4 && Math.abs(chans[1][end - 1]) < 1e-4) end--;
      end = Math.min(chans[0].length, end + Math.floor(buf.sampleRate * 0.05));
      chans = chans.map(function (c) {
        var o = c.slice(0, end), f = Math.min(o.length, Math.floor(buf.sampleRate * 0.01));
        for (var i = 0; i < f; i++) o[o.length - 1 - i] *= i / f;
        return o;
      });
      if (P) download(new Blob([Core.encodeWAV(chans, buf.sampleRate)], { type: 'audio/wav' }), slug(snap.title) + '.wav');
    }, function (e) {
      toast(e && e.message === 'long' ? 'That phrase is too long to render (10 minutes at most)' : 'Couldn’t render the audio', 'error', 2400);
    }).then(function () {
      if (!P) return;
      P.rendering = false; u.wav.textContent = 'WAV'; u.wav.disabled = !P.phrase.notes.length;
    });
  }
  function copyText() {
    var text = Core.blockText(P.phrase), done = function () { toast('Copied the ```melody block', 'success', 1400); };
    try { NAV.clipboard.writeText(text).then(done, function () { toast('Couldn’t copy', 'error'); }); } catch (e) { toast('Couldn’t copy', 'error'); }
  }

  // ---- ```melody blocks in the open note ----
  function refreshBlocks() {
    if (!P) return;
    clearTimeout(P.blkT);
    var ed = Cade.editor, doc = ed && ed.state ? ed.state.doc.toString() : '';
    P.blocks = Core.findBlocks(doc).map(function (b) {
      var r = Core.parse(doc.slice(b.bodyFrom, b.bodyTo)), ph = r.phrase;
      if (!ph.title && b.info) ph.title = b.info.trim().slice(0, 80);
      return { b: b, ph: ph, warn: r.warnings };
    });
    P.blkStale = false;
    renderBlocks();
    renderPhrase();
  }
  function renderBlocks() {
    if (!P) return;
    var list = P.ui.blocks, lk = linkedBlock();
    if (!P.blocks.length) {
      list.innerHTML = '<p class="pn-help">No <code>```melody</code> blocks in this note yet. “Save to note” adds one, or type your own — see the format below.</p>';
      return;
    }
    list.innerHTML = P.blocks.map(function (x, i) {
      var ph = x.ph, playing = !!(P.pb && P.pb.src === i), title = ph.title || 'Block ' + (i + 1);
      var meta = 'Line ' + x.b.line + ' · ' + VB[ph.voice].name + ' · ' + plural(ph.notes.length, 'note') + ' · ' + clock(Core.phraseSecs(ph));
      var warn = x.warn.length ? '<span class="pn-warn" title="' + esc(x.warn.join('\n')) + '">' + plural(x.warn.length, 'warning') + '</span>' : '';
      return '<div class="pn-bk' + (lk && lk.index === i ? ' pn-linked' : '') + (playing ? ' pn-playing' : '') + '">' +
        '<button type="button" class="pn-ib pn-bkp' + (playing ? ' on' : '') + '" data-a="bplay" data-i="' + i + '" aria-label="' + (playing ? 'Stop' : 'Play ' + esc(title)) + '"' + (ph.notes.length ? '' : ' disabled') + '>' + (playing ? ICON.stop : ICON.play) + '</button>' +
        '<div class="pn-bkt"><b>' + esc(title) + (lk && lk.index === i ? ' <span class="pn-tag">Loaded</span>' : '') + '</b><span>' + esc(meta) + ' ' + warn + '</span></div>' +
        '<button type="button" class="pn-btn pn-sm" data-a="bload" data-i="' + i + '"' + (ph.notes.length ? '' : ' disabled') + '>Load</button></div>';
    }).join('');
  }
  function loadBlock(i) {
    var x = P.blocks[i];
    if (!x || !x.ph.notes.length) return;
    if (P.rec) endTake();
    if (P.pb) stopPlay();
    pushUndo();
    P.phrase = Core.clonePhrase(x.ph);
    P.linked = { from: x.b.from };
    syncPhraseTempo();
    phraseChanged();
    renderBlocks();
    toast('Loaded “' + (x.ph.title || 'Block ' + (i + 1)) + '”', 'success', 1400);
  }
  function playBlock(i) {
    if (P.pb && P.pb.src === i) { stopPlay(); return; }
    var x = P.blocks[i];
    if (!x) return;
    if (P.rec) endTake();
    play(x.ph, i);
  }
  function onEditorUpdate(u) {
    if (!P || !u || !u.docChanged) return;
    if (P.linked) { try { P.linked.from = u.changes.mapPos(P.linked.from, 1); } catch (e) { P.linked = null; } }
    clearTimeout(P.blkT);
    if (P.paneOpen('phrase') && !isMin()) P.blkT = setTimeout(refreshBlocks, 450);
    else P.blkStale = true;
  }
  function onRoom() {
    if (!P) return;
    P.linked = null;
    if (P.pb && P.pb.src !== 'cur') stopPlay();
    refreshBlocks();
  }

  // =========================================================================
  // Controls
  // =========================================================================
  var SLIDERS = {
    vol: ['Volume', function () { return P.prefs.vol; }, function (x) { P.prefs.vol = x; fx(); }, pct],
    rev: ['Reverb', function () { return P.prefs.rev; }, function (x) { P.prefs.rev = x; fx(); }, pct],
    cho: ['Chorus', function () { return P.prefs.cho; }, function (x) { P.prefs.cho = x; fx(); }, pct],
    a: ['Attack', envGet('a'), envSet('a'), envFmt('a')],
    d: ['Decay', envGet('d'), envSet('d'), envFmt('d')],
    s: ['Sustain', function () { return curSet(P.prefs.voice).s; }, function (x) { setVs('s', x); }, pct],
    r: ['Release', envGet('r'), envSet('r'), envFmt('r')],
    cut: ['Cutoff', function () { return curSet(P.prefs.voice).cut; }, function (x) { setVs('cut', x); }, function (x) { return fmtHz(Core.cutHz(x)); }],
    res: ['Resonance', function () { return curSet(P.prefs.voice).res; }, function (x) { setVs('res', x); }, pct]
  };
  function envGet(k) { return function () { var R = Core.ENV_RANGE[k]; return Core.logUnmap(curSet(P.prefs.voice)[k], R[0], R[1]); }; }
  function envSet(k) { return function (x) { var R = Core.ENV_RANGE[k]; setVs(k, Core.logMap(x, R[0], R[1])); }; }
  function envFmt(k) { return function (x) { var R = Core.ENV_RANGE[k]; return fmtSec(Core.logMap(x, R[0], R[1])); }; }
  function fx() { if (A) applyFx(A.G, A.ac, P.prefs, false); savePrefs(); }
  function setVs(k, v) {
    var id = P.prefs.voice, vs = P.prefs.vs[id] || (P.prefs.vs[id] = {});
    vs[k] = v;
    if (k === 'cut' || k === 'res') updateCs(id);
    savePrefs();
  }
  function sliderHtml(id) {
    return '<label class="pn-sl"><span class="pn-ml">' + SLIDERS[id][0] + '</span><input type="range" min="0" max="1000" step="1" data-sl="' + id + '" aria-label="' + SLIDERS[id][0] + '"><output class="pn-v" data-out="' + id + '"></output></label>';
  }
  function syncSlider(id) {
    var el = P.ui.sl[id], out = P.ui.out[id], x = SLIDERS[id][1]();
    if (P.doc.activeElement !== el || P.slDrag !== id) el.value = Math.round(x * 1000);
    out.textContent = SLIDERS[id][3](x);
    el.style.setProperty('--pn-f', (x * 100).toFixed(1) + '%');
  }
  function segHtml(name, items, label) {
    return '<div class="pn-seg" role="group" aria-label="' + esc(label) + '" data-seg="' + name + '">' + items.map(function (it) {
      return '<button type="button" data-v="' + esc(it[0]) + '"' + (it[2] ? ' title="' + esc(it[2]) + '"' : '') + '>' + esc(it[1]) + '</button>';
    }).join('') + '</div>';
  }
  function setSeg(name, v) {
    var bs = P.el.querySelectorAll('[data-seg="' + name + '"] button');
    for (var i = 0; i < bs.length; i++) { var on = bs[i].getAttribute('data-v') === String(v); bs[i].classList.toggle('on', on); bs[i].setAttribute('aria-pressed', on ? 'true' : 'false'); }
  }
  function row(label, inner, cls) { return '<div class="pn-row' + (cls ? ' ' + cls : '') + '"><span class="pn-ml">' + label + '</span><div class="pn-rc">' + inner + '</div></div>'; }
  function opt(v, label, sel) { return '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(label) + '</option>'; }
  function voiceOpts() { return Core.VOICES.map(function (v) { return opt(v.id, v.name); }).join(''); }
  function chordOpts(prefix) { return Core.CHORDS.map(function (c) { return opt(prefix + c.id, c.name + (c.sym ? ' (' + c.sym + ')' : '')); }).join(''); }

  function skeleton() {
    var drawbars = '';
    for (var i = 0; i < 9; i++) {
      drawbars += '<div class="pn-db pn-db-' + FOOT_KIND[i] + '" data-db="' + i + '" role="slider" tabindex="0" aria-label="Drawbar ' + FOOT[i] + '" aria-valuemin="0" aria-valuemax="8">' +
        '<div class="pn-dbt"><div class="pn-dbf"></div></div><span class="pn-dbv"></span><span class="pn-dbn">' + FOOT[i] + '</span></div>';
    }
    return '<div class="pn">' +
      '<div class="pn-top">' +
        '<select class="pn-voice" data-in="voice" aria-label="Voice">' + voiceOpts() + '</select>' +
        '<div class="pn-oct" role="group" aria-label="Octave">' +
          '<button type="button" class="pn-ib" data-a="octdn" aria-label="Octave down" title="Octave down (←)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
          '<span class="pn-range"></span>' +
          '<button type="button" class="pn-ib" data-a="octup" aria-label="Octave up" title="Octave up (→)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        '</div>' +
        '<button type="button" class="pn-btn pn-sus" data-a="sus" aria-pressed="false" title="Sustain pedal (or hold Space)">Sustain</button>' +
      '</div>' +
      '<div class="pn-info">' +
        '<div class="pn-read" aria-live="polite"><b class="pn-rt"></b><span class="pn-rd"></span></div>' +
        '<canvas class="pn-map" role="img" aria-label="All 88 keys — drag to move the keyboard"></canvas>' +
      '</div>' +
      '<div class="pn-kb" tabindex="-1" role="application" aria-label="Piano keyboard"></div>' +
      '<div class="pn-tr">' +
        '<button type="button" class="pn-tb pn-rec" data-a="rec" aria-label="Record" aria-pressed="false">' + ICON.rec + '</button>' +
        '<button type="button" class="pn-tb pn-play" data-a="play" aria-label="Play the phrase">' + ICON.play + '</button>' +
        '<button type="button" class="pn-tb pn-loop" data-a="loop" aria-label="Loop" title="Loop" aria-pressed="false">' + ICON.loop + '</button>' +
        '<button type="button" class="pn-tb pn-met" data-a="metro" aria-label="Metronome" title="Metronome" aria-pressed="false">' + ICON.metro + '<i class="pn-beat"></i></button>' +
        '<div class="pn-bpm">' +
          '<button type="button" class="pn-ib" data-a="bpmdn" aria-label="Slower">−</button>' +
          '<label class="pn-bpml"><input class="pn-bpmin" data-in="bpm" type="text" inputmode="numeric" maxlength="3" aria-label="Tempo (beats per minute)"><span class="pn-ml">BPM</span></label>' +
          '<button type="button" class="pn-ib" data-a="bpmup" aria-label="Faster">+</button>' +
        '</div>' +
        '<div class="pn-stat"><b class="pn-stt"></b><span class="pn-stx"></span></div>' +
      '</div>' +
      '<div class="pn-tabs" role="tablist" aria-label="Settings">' +
        '<button type="button" role="tab" data-tab="sound">Sound</button><button type="button" role="tab" data-tab="learn">Learn</button><button type="button" role="tab" data-tab="phrase">Phrase</button>' +
      '</div>' +
      // ---- SOUND ----
      '<div class="pn-pane" data-pane="sound" role="tabpanel" hidden>' +
        '<div class="pn-grid">' +
          '<section class="pn-sec"><h4 class="pn-h">Output</h4>' + sliderHtml('vol') + sliderHtml('rev') + sliderHtml('cho') + '</section>' +
          '<section class="pn-sec"><h4 class="pn-h">Envelope <span class="pn-vn"></span><button type="button" class="pn-link" data-a="resetv">Reset</button></h4>' + sliderHtml('a') + sliderHtml('d') + sliderHtml('s') + sliderHtml('r') + '</section>' +
          '<section class="pn-sec"><h4 class="pn-h">Filter</h4>' + sliderHtml('cut') + sliderHtml('res') + '</section>' +
          '<section class="pn-sec pn-organ" hidden><h4 class="pn-h">Drawbars</h4><div class="pn-dbs">' + drawbars + '</div>' +
            '<div class="pn-chips">' + Core.ORGAN_PRESETS.map(function (p) { return '<button type="button" class="pn-chip" data-a="dbp" data-v="' + p[1] + '">' + p[0] + '</button>'; }).join('') +
            '<button type="button" class="pn-chip pn-perc" data-a="perc" aria-pressed="false">Percussion</button></div></section>' +
          '<section class="pn-sec"><h4 class="pn-h">Playing</h4>' +
            row('Transpose', '<button type="button" class="pn-ib" data-a="trdn" aria-label="Transpose down">−</button><output class="pn-v pn-trv"></output><button type="button" class="pn-ib" data-a="trup" aria-label="Transpose up">+</button>') +
            row('Velocity', segHtml('vmode', [['pos', 'By position', 'Lower on a key plays louder'], ['fixed', 'Fixed']], 'Velocity')) +
            row('Polyphony', segHtml('poly', Core.POLYS.map(function (n) { return [n, String(n)]; }), 'Polyphony')) +
            row('MIDI', '<button type="button" class="pn-btn pn-sm" data-a="midi">Connect</button><span class="pn-midist"></span>') +
            '<div class="pn-acts"><button type="button" class="pn-btn pn-sm" data-a="panic">All notes off</button></div>' +
          '</section>' +
        '</div>' +
      '</div>' +
      // ---- LEARN ----
      '<div class="pn-pane" data-pane="learn" role="tabpanel" hidden>' +
        '<div class="pn-grid">' +
          '<section class="pn-sec"><h4 class="pn-h">On the keys</h4>' +
            row('Note names', segHtml('names', [['off', 'Off'], ['c', 'C only'], ['white', 'White'], ['all', 'All']], 'Note names')) +
            row('Key labels', segHtml('kl', [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']], 'Computer key labels')) +
            row('Highlight', '<select data-in="sroot" aria-label="Root">' + ROOTS.map(function (r, i) { return opt(i, r); }).join('') + '</select>' +
              '<select data-in="sc" aria-label="Scale or chord to highlight">' + opt('off', 'Nothing') +
              '<optgroup label="Scales">' + Core.SCALES.map(function (s) { return opt(s.id, s.name); }).join('') + '</optgroup>' +
              '<optgroup label="Chords">' + chordOpts('c-') + '</optgroup></select>') +
          '</section>' +
          '<section class="pn-sec"><h4 class="pn-h">Chord mode</h4>' +
            row('Plays', '<select data-in="chord" aria-label="Chord mode">' + opt('off', 'Just the note') +
              '<optgroup label="Chords">' + chordOpts('') + '</optgroup><optgroup label="More">' + Core.CHORD_MODES.map(function (c) { return opt(c.id, c.name); }).join('') + '</optgroup></select>') +
            row('Inversion', segHtml('inv', [['0', 'Root'], ['1', '1st'], ['2', '2nd'], ['3', '3rd']], 'Inversion')) +
            '<p class="pn-help pn-diahelp">Diatonic chords stack thirds inside the highlighted scale (major when none is chosen) on its root.</p>' +
          '</section>' +
          '<section class="pn-sec"><h4 class="pn-h">Keyboard</h4>' +
            row('Octaves', segHtml('keys', [['0', 'Auto'], ['2', '2'], ['3', '3'], ['4', '4']], 'Octaves')) +
            row('Rows', segHtml('rows', [['0', 'Auto'], ['1', '1'], ['2', '2']], 'Rows')) +
            '<p class="pn-help pn-keyhelp">Type to play: <kbd>Z</kbd>–<kbd>/</kbd> and <kbd>Q</kbd>–<kbd>]</kbd> are two rows of white keys, the row above each holds the black keys. <kbd>←</kbd> <kbd>→</kbd> shift the octave, hold <kbd>Space</kbd> to sustain, <kbd>Shift</kbd> plays louder.</p>' +
          '</section>' +
        '</div>' +
      '</div>' +
      // ---- PHRASE ----
      '<div class="pn-pane" data-pane="phrase" role="tabpanel" hidden>' +
        '<div class="pn-roll"><canvas class="pn-rollc" role="img" aria-label="The phrase"></canvas><i class="pn-ph" hidden></i><p class="pn-rolle"><span>Press <span class="pn-dot"></span> and play: your phrase shows up here. While it loops, <span class="pn-dot"></span> adds to it.</span></p></div>' +
        '<div class="pn-stats"><div><span class="pn-ml">Notes</span><b class="pn-sn"></b></div><div><span class="pn-ml">Bars</span><b class="pn-sb"></b></div><div><span class="pn-ml">Length</span><b class="pn-stl"></b></div><div><span class="pn-ml">BPM</span><b class="pn-sbpm"></b></div></div>' +
        '<div class="pn-grid">' +
          '<section class="pn-sec">' +
            row('Name', '<input class="pn-title" data-in="title" type="text" maxlength="80" placeholder="Untitled phrase" aria-label="Phrase name" autocomplete="off" spellcheck="false">') +
            row('Voice', '<select data-in="pvoice" aria-label="Phrase voice">' + voiceOpts() + '</select>') +
            row('Meter', segHtml('meter', METERS.map(function (m) { return [m, m]; }), 'Meter')) +
          '</section>' +
          '<section class="pn-sec">' +
            row('Quantize', '<select data-in="q" aria-label="Quantize grid">' + Core.GRIDS.map(function (g) { return opt(g, GRID_NAMES[g]); }).join('') + '</select>' +
              segHtml('qs', [['0.5', '50%', 'Halfway to the grid'], ['1', '100%']], 'Strength') + '<button type="button" class="pn-btn pn-sm" data-a="qa">Apply</button>') +
            row('Shift', '<button type="button" class="pn-btn pn-sm" data-a="tdn" aria-label="Down a semitone">−1</button><button type="button" class="pn-btn pn-sm" data-a="tup" aria-label="Up a semitone">+1</button>' +
              '<span class="pn-sp"></span><button type="button" class="pn-btn pn-sm" data-a="undo">Undo</button><button type="button" class="pn-btn pn-sm pn-danger" data-a="clear">Clear</button>') +
          '</section>' +
        '</div>' +
        '<div class="pn-save">' +
          '<div class="pn-acts"><button type="button" class="pn-btn pri" data-a="save">Save to note</button><button type="button" class="pn-btn" data-a="upd" hidden>Update block</button></div>' +
          '<div class="pn-acts pn-exp"><span class="pn-ml">Export</span>' +
          '<button type="button" class="pn-btn pn-sm" data-a="wav">WAV</button><button type="button" class="pn-btn pn-sm" data-a="mid">MIDI</button><button type="button" class="pn-btn pn-sm" data-a="copy" title="Copy the ```melody block">Copy</button></div>' +
        '</div>' +
        '<h4 class="pn-h pn-bh">Blocks in this note</h4>' +
        '<div class="pn-blocks"></div>' +
        '<details class="pn-fmt"><summary>The <code>```melody</code> format</summary>' +
          '<pre>```melody\ntitle: Evening sketch\ntempo: 92 · voice: epiano · time: 4/4\n1: mf E4/8 D4 C4 D4 E4 E4 E4/4 | D4/8 D4 D4/4 G4/2\n2: p [C3 G3]/1 | [G2 D3]/1\n```</pre>' +
          '<p class="pn-help">Notes like <code>C4</code> (middle C), <code>F#3</code>, <code>Bb2</code>. A slash sets the length — <code>/1</code> whole, <code>/2</code>, <code>/4</code>, <code>/8</code>, <code>/16</code>, <code>/32</code>; add <code>.</code> for dotted, <code>t</code> for a triplet, <code>~</code> to tie (<code>C4/2~8</code>). A length sticks until the next one. <code>r</code> rests, <code>[C4 E4 G4]</code> is a chord, <code>|</code> a bar line, <code>pp</code>…<code>ff</code> set loudness. <code>1:</code> and <code>2:</code> lines play together. Voices: ' + Core.VOICES.map(function (v) { return '<code>' + v.id + '</code>'; }).join(' ') + '.</p>' +
        '</details>' +
      '</div>' +
      '<span class="pn-probe" aria-hidden="true"></span>' +
    '</div>';
  }

  // Sync every control from P.prefs / P.phrase.
  function renderControls() {
    var pr = P.prefs, u = P.ui;
    u.voice.value = pr.voice;
    Object.keys(SLIDERS).forEach(syncSlider);
    u.vn.textContent = '· ' + VB[pr.voice].name;
    u.organ.hidden = pr.voice !== 'organ';
    syncDrawbars();
    u.perc.classList.toggle('on', pr.perc); u.perc.setAttribute('aria-pressed', pr.perc ? 'true' : 'false');
    u.trv.textContent = pr.tr > 0 ? '+' + pr.tr : pr.tr < 0 ? '−' + (-pr.tr) : '0';
    setSeg('vmode', pr.vmode); setSeg('poly', pr.poly);
    setSeg('names', pr.names); setSeg('kl', pr.kl === true ? 'on' : pr.kl === false ? 'off' : 'auto');
    u.sroot.value = String(pr.sroot); u.sc.value = pr.sc; u.chord.value = pr.chord;
    setSeg('inv', String(pr.inv)); setSeg('keys', String(pr.keys)); setSeg('rows', String(pr.rows));
    var invOk = pr.chord !== 'off' && pr.chord !== 'oct';
    var ib = P.el.querySelectorAll('[data-seg="inv"] button');
    for (var i = 0; i < ib.length; i++) ib[i].disabled = !invOk;
    u.diahelp.hidden = !(pr.chord === 'dia3' || pr.chord === 'dia7');
    u.q.value = String(pr.q); setSeg('qs', String(pr.qs));
    renderMidi();
  }
  function syncDrawbars() {
    var db = P.prefs.db;
    for (var i = 0; i < 9; i++) {
      var el = P.ui.dbs[i], l = +db.charAt(i);
      el.style.setProperty('--pn-l', (l / 8 * 100) + '%');
      el.setAttribute('aria-valuenow', l);
      el.querySelector('.pn-dbv').textContent = l;
    }
    var bs = P.el.querySelectorAll('[data-a="dbp"]');
    for (var j = 0; j < bs.length; j++) bs[j].classList.toggle('on', bs[j].getAttribute('data-v') === db);
  }
  function setDrawbar(i, l) {
    l = Core.clamp(Math.round(l), 0, 8);
    var db = P.prefs.db;
    if (+db.charAt(i) === l) return;
    setDb(db.slice(0, i) + l + db.slice(i + 1));
  }
  // New drawbar settings reach the organ notes already sounding.
  function setDb(db) {
    P.prefs.db = db; savePrefs(); syncDrawbars();
    if (!A) return;
    var w = waveFor(A.ac, A.R, 'db' + db, function () { return Core.drawbarWave(db); });
    Object.keys(A.vm).forEach(function (id) { var V = A.vm[id]; if (V.kind === 'organ' && V.dbOsc && !V.fixedDb) { try { V.dbOsc.setPeriodicWave(w); } catch (e) {} } });
  }
  function onDbDown(e) {
    var el = e.target.closest && e.target.closest('.pn-db');
    if (!el || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (x) {}
    try { el.focus({ preventScroll: true }); } catch (x) {}
    P.dbDrag = { el: el, i: +el.getAttribute('data-db'), id: e.pointerId };
    dbAt(e);
  }
  function dbAt(e) {
    var d = P.dbDrag;
    if (!d || d.id !== e.pointerId) return;
    var r = d.el.querySelector('.pn-dbt').getBoundingClientRect();
    setDrawbar(d.i, (e.clientY - r.top) / (r.height || 1) * 8);
  }
  function onDbKey(e) {
    var el = e.target.closest && e.target.closest('.pn-db');
    if (!el) return;
    var i = +el.getAttribute('data-db'), l = +P.prefs.db.charAt(i), k = e.key;
    var nl = k === 'ArrowDown' || k === 'ArrowRight' ? l + 1 : k === 'ArrowUp' || k === 'ArrowLeft' ? l - 1 : k === 'Home' ? 0 : k === 'End' ? 8 : /^[0-8]$/.test(k) ? +k : null;
    if (nl == null) return;
    e.preventDefault(); e.stopPropagation();
    setDrawbar(i, nl);
  }
  function setTab(t) {
    var pr = P.prefs;
    pr.tab = pr.tab === t ? '' : t;
    savePrefs();
    renderTabs();
  }
  function renderTabs() {
    var t = P.prefs.tab, bs = P.ui.tabs.querySelectorAll('[data-tab]'), ps = P.el.querySelectorAll('[data-pane]'), i;
    for (i = 0; i < bs.length; i++) { var on = bs[i].getAttribute('data-tab') === t; bs[i].classList.toggle('on', on); bs[i].setAttribute('aria-selected', on ? 'true' : 'false'); }
    for (i = 0; i < ps.length; i++) ps[i].hidden = ps[i].getAttribute('data-pane') !== t;
    if (t === 'phrase') { if (P.blkStale || !P.blocksOnce) { P.blocksOnce = true; refreshBlocks(); } else renderPhrase(); }
  }

  function onClick(e) {
    if (!P) return;
    var b = e.target.closest && e.target.closest('[data-a],[data-tab],[data-seg] button');
    if (!b || !P.el.contains(b) || b.disabled) return;
    var pr = P.prefs, a = b.getAttribute('data-a');
    if (b.hasAttribute('data-tab')) { setTab(b.getAttribute('data-tab')); return; }
    var sg = b.parentNode && b.parentNode.getAttribute && b.parentNode.getAttribute('data-seg');
    if (sg) { onSeg(sg, b.getAttribute('data-v')); return; }
    switch (a) {
      case 'octdn': setOct(pr.oct - 1); break;
      case 'octup': setOct(pr.oct + 1); break;
      case 'sus': ensureAudio(); P.susLatch = !P.susLatch; pedalSync(); break;
      case 'rec': toggleRec(); break;
      case 'play': togglePlay(); break;
      case 'loop': pr.loop = !pr.loop; if (P.pb && P.pb.src === 'cur') P.pb.loop = pr.loop; savePrefs(); syncTransport(); break;
      case 'metro': toggleMetro(); break;
      case 'bpmdn': setTempo(pr.bpm - (e.shiftKey ? 10 : 1)); break;
      case 'bpmup': setTempo(pr.bpm + (e.shiftKey ? 10 : 1)); break;
      case 'resetv': delete pr.vs[pr.voice]; updateCs(pr.voice); savePrefs(); renderControls(); toast(VB[pr.voice].name + ' reset', 'info', 1100); break;
      case 'dbp': setDb(b.getAttribute('data-v')); break;
      case 'perc': pr.perc = !pr.perc; savePrefs(); renderControls(); break;
      case 'trdn': pr.tr = Math.max(-12, pr.tr - 1); savePrefs(); renderControls(); dirty(); break;
      case 'trup': pr.tr = Math.min(12, pr.tr + 1); savePrefs(); renderControls(); dirty(); break;
      case 'midi': if (P.midi) { detachMidi(); pr.midi = false; savePrefs(); renderMidi(); } else connectMidi(false); break;
      case 'panic': panic(); toast('All notes off', 'info', 1000); break;
      case 'qa':
        pushUndo(); P.phrase = Core.quantize(P.phrase, pr.q, pr.qs); phraseChanged();
        toast('Quantized to ' + GRID_NAMES[pr.q] + (pr.qs < 1 ? ' (50%)' : ''), 'success', 1300); break;
      case 'tdn': case 'tup': pushUndo(); P.phrase = Core.transposePhrase(P.phrase, a === 'tup' ? 1 : -1); phraseChanged(); break;
      case 'undo': undo(); break;
      case 'clear': if (P.rec) endTake(); pushUndo(); P.phrase = Core.normPhrase({ bpm: pr.bpm, ts: pr.ts, voice: pr.voice }); P.linked = null; phraseChanged(); renderBlocks(); toast('Cleared — Undo brings it back', 'info', 1600); break;
      case 'save': saveToNote(); break;
      case 'upd': updateBlock(); break;
      case 'wav': exportWav(); break;
      case 'mid': exportMidi(); break;
      case 'copy': copyText(); break;
      case 'bplay': playBlock(+b.getAttribute('data-i')); break;
      case 'bload': loadBlock(+b.getAttribute('data-i')); break;
    }
  }
  function onSeg(name, v) {
    var pr = P.prefs;
    switch (name) {
      case 'vmode': pr.vmode = v; break;
      case 'poly': pr.poly = +v; if (A) A.alloc.max = pr.poly; break;
      case 'names': pr.names = v; renderKb(); break;
      case 'kl': pr.kl = v === 'on' ? true : v === 'off' ? false : null; renderKb(); break;
      case 'inv': pr.inv = +v; break;
      case 'keys': pr.keys = +v; renderKb(); break;
      case 'rows': pr.rows = +v; renderKb(); break;
      case 'qs': pr.qs = +v; break;
      case 'meter': setMeter(v.split('/').map(Number)); return;
    }
    savePrefs();
    renderControls();
  }
  function onInput(e) {
    if (!P) return;
    var t = e.target, sl = t.getAttribute && t.getAttribute('data-sl');
    if (sl) { SLIDERS[sl][2](+t.value / 1000); syncSlider(sl); return; }
    if (t.getAttribute('data-in') === 'title') { P.phrase.title = t.value.replace(/[\r\n]+/g, ' ').slice(0, 80); savePhrase(); }
  }
  function onChange(e) {
    if (!P) return;
    var t = e.target, k = t.getAttribute && t.getAttribute('data-in'), pr = P.prefs;
    if (!k) return;
    switch (k) {
      case 'voice': if (VB[t.value]) { pr.voice = t.value; savePrefs(); renderControls(); dirty(); t.blur(); } break;
      case 'pvoice': if (VB[t.value]) { P.phrase.voice = t.value; if (t.value === 'organ' && !P.phrase.db) P.phrase.db = pr.db; savePhrase(); renderPhrase(); renderBlocks(); } break;
      case 'bpm': setTempo(t.value); break;
      case 'sroot': pr.sroot = +t.value; savePrefs(); renderKb(); break;
      case 'sc': pr.sc = t.value; savePrefs(); renderKb(); break;
      case 'chord': pr.chord = t.value; savePrefs(); renderControls(); dirty(); break;
      case 'q': pr.q = +t.value; savePrefs(); break;
      case 'title': P.phrase.title = t.value.replace(/[\r\n]+/g, ' ').trim().slice(0, 80); flushPhrase(); renderBlocks(); break;
    }
  }
  function onPanelKey(e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-in') === 'bpm' && e.key === 'Enter') { e.preventDefault(); setTempo(t.value); t.blur(); }
    else if (t.getAttribute && t.getAttribute('data-in') === 'title' && e.key === 'Enter') { e.preventDefault(); t.blur(); }
  }
  // The first gesture in the panel starts audio (and iOS wants a resume in touchend).
  function onPanelDown() {
    if (A && A.ac.state !== 'running') { try { A.ac.resume().catch(noop); } catch (e) {} }
  }

  // =========================================================================
  // Open / close
  // =========================================================================
  function teardown() {
    if (!P) return;
    var st = P;
    try { if (st.rec) endTake(); } catch (e) {}
    try { if (st.pb) stopPlay(); } catch (e) {}
    flushPrefs(); flushPhrase();
    clearTimeout(st.idleT); clearTimeout(st.blkT); clearInterval(st.timer);
    stopRaf();
    unbindDoc();
    detachMidi();
    try { Cade.offEditorUpdate(onEditorUpdate); } catch (e) {}
    document.removeEventListener('cade-room-switched', onRoom);
    if (st.ro) st.ro.disconnect();
    if (st.mo) st.mo.disconnect();
    if (st.mql) st.mql.forEach(function (x) { try { x[0].removeEventListener('change', x[1]); } catch (e) {} });
    playbackSession(false);
    if (st.silent) { try { st.silent.pause(); st.silent.removeAttribute('src'); st.silent.load(); } catch (e) {} st.silent = null; }
    if (SILENT_URL) { try { URL.revokeObjectURL(SILENT_URL); } catch (e) {} SILENT_URL = null; }
    st.urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    allSoundOff(true);
    closeAudio();
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    teardown();
  }
  function open() {
    try { Cade.closeAllMenus(); } catch (e) {}
    if (document.getElementById(PANEL_ID)) { close(); return; }
    var prefs = Core.normPrefs(loadJSON(K_PREFS)), phrase = Core.emptyPhrase();
    try { var saved = Cade.store.get(K_PHRASE); if (saved) phrase = Core.parse(saved).phrase; } catch (e) {}
    if (!phrase.notes.length) { phrase.bpm = prefs.bpm; phrase.ts = prefs.ts; phrase.voice = prefs.voice; }
    var el = Cade.mkPanel(PANEL_ID, TITLE, skeleton());
    P = {
      el: el, root: null, kb: null, ui: {}, prefs: prefs, phrase: phrase, undo: [], linked: null, blocks: [], blkStale: true, blocksOnce: false,
      lay: null, cfg: null, lo: 48, keyEls: {}, kmap: null, pal: null,
      press: {}, held: {}, down: {}, chordDn: {}, pbOn: {}, susRec: {}, ptr: {}, keys: {}, wheel: 0, mapPtr: null, dbDrag: null,
      pedal: false, susLatch: false, susKey: false, susMidi: false,
      rec: null, pb: null, clk: null, mNext: 0, hz: 0, look: LOOK, timer: 0, vq: [], raf: 0, rafW: null, beatT: 0, phShown: false, dirtyF: false,
      midi: null, midiNames: [], urls: [], prefT: 0, phT: 0, idleT: 0, blkT: 0, ro: null, mo: null, mql: [], doc: null, win: null,
      rendering: false, silent: null, prevSession: null, noAudioToast: false, stS: null, stX: null, rdT: null, rdS: null, slDrag: null
    };
    P.paneOpen = function (t) { return P.prefs.tab === t; };
    var u = P.ui;
    P.root = el.querySelector('.pn');
    P.kb = el.querySelector('.pn-kb');
    var Q = function (s) { return el.querySelector(s); };
    u.voice = Q('[data-in="voice"]'); u.range = Q('.pn-range'); u.octDn = Q('[data-a="octdn"]'); u.octUp = Q('[data-a="octup"]'); u.sus = Q('.pn-sus');
    u.read = Q('.pn-read'); u.rt = Q('.pn-rt'); u.rd = Q('.pn-rd'); u.map = Q('.pn-map'); u.probe = Q('.pn-probe');
    u.rec = Q('.pn-rec'); u.play = Q('.pn-play'); u.loop = Q('.pn-loop'); u.metro = Q('.pn-met'); u.beat = Q('.pn-beat');
    u.bpm = Q('.pn-bpmin'); u.bpmDn = Q('[data-a="bpmdn"]'); u.bpmUp = Q('[data-a="bpmup"]'); u.stT = Q('.pn-stt'); u.stX = Q('.pn-stx');
    u.tabs = Q('.pn-tabs'); u.vn = Q('.pn-vn'); u.organ = Q('.pn-organ'); u.perc = Q('.pn-perc'); u.trv = Q('.pn-trv');
    u.midiBtn = Q('[data-a="midi"]'); u.midiSt = Q('.pn-midist');
    u.sroot = Q('[data-in="sroot"]'); u.sc = Q('[data-in="sc"]'); u.chord = Q('[data-in="chord"]'); u.diahelp = Q('.pn-diahelp'); u.q = Q('[data-in="q"]');
    u.roll = Q('.pn-rollc'); u.ph = Q('.pn-ph'); u.rollEmpty = Q('.pn-rolle');
    u.sNotes = Q('.pn-sn'); u.sBars = Q('.pn-sb'); u.sTime = Q('.pn-stl'); u.sTempo = Q('.pn-sbpm');
    u.title = Q('[data-in="title"]'); u.pvoice = Q('[data-in="pvoice"]'); u.blocks = Q('.pn-blocks');
    ['save', 'upd', 'wav', 'mid', 'copy', 'qa', 'tdn', 'tup', 'undo', 'clear'].forEach(function (k) { u[k] = Q('[data-a="' + k + '"]'); });
    u.sl = {}; u.out = {};
    Object.keys(SLIDERS).forEach(function (id) { u.sl[id] = Q('[data-sl="' + id + '"]'); u.out[id] = Q('[data-out="' + id + '"]'); });
    u.dbs = [].slice.call(el.querySelectorAll('.pn-db'));

    el._onClose = teardown;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onPanelKey);
    el.addEventListener('pointerdown', onPanelDown, true);
    el.addEventListener('touchend', onPanelDown, { passive: true });
    P.kb.addEventListener('pointerdown', onKbDown);
    P.kb.addEventListener('pointermove', onKbMove);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { P.kb.addEventListener(ev, onKbUp); });
    P.kb.addEventListener('wheel', onKbWheel, { passive: false });
    P.kb.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    u.map.addEventListener('pointerdown', onMapDown);
    u.map.addEventListener('pointermove', onMapMove);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { u.map.addEventListener(ev, onMapUp); });
    var dbs = Q('.pn-dbs');
    dbs.addEventListener('pointerdown', onDbDown);
    dbs.addEventListener('pointermove', dbAt);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { dbs.addEventListener(ev, function () { P && (P.dbDrag = null); }); });
    dbs.addEventListener('keydown', onDbKey);
    Object.keys(u.sl).forEach(function (id) {
      u.sl[id].addEventListener('pointerdown', function () { P.slDrag = id; });
      u.sl[id].addEventListener('pointerup', function () { P.slDrag = null; });
    });
    u.bpm.addEventListener('focus', function () { try { u.bpm.select(); } catch (e) {} });
    el.addEventListener('cade-panel-minimize', function () { releaseInputs(); stopRaf(); });
    el.addEventListener('cade-panel-restore', function () { renderKb(); if (P.blkStale && P.paneOpen('phrase')) refreshBlocks(); startRaf(); });
    el.addEventListener('cade-panel-popout', function () { releaseInputs(); bindDoc(); P.pal = null; renderKb(); });
    el.addEventListener('cade-panel-popin', function () { releaseInputs(); bindDoc(); P.pal = null; renderKb(); });
    bindDoc();
    try { Cade.onEditorUpdate(onEditorUpdate); } catch (e) {}
    document.addEventListener('cade-room-switched', onRoom);
    if (typeof ResizeObserver === 'function') {
      var rq = 0, lastW = 0, lastH = 0;
      P.ro = new ResizeObserver(function () {
        if (rq || !P) return;
        rq = rafWin().requestAnimationFrame(function () {
          rq = 0;
          if (!P) return;
          var w = P.kb.clientWidth, h = P.kb.clientHeight;
          if (w !== lastW || h !== lastH) { lastW = w; lastH = h; renderKb(); }
          if (P.paneOpen('phrase')) drawRoll();
        });
      });
      P.ro.observe(P.kb);
      P.ro.observe(P.root);
    }
    // theme switches: canvases pick up the new colors
    if (typeof MutationObserver === 'function') {
      P.mo = new MutationObserver(function () { if (!P) return; P.pal = null; drawMap(); drawRoll(); });
      P.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (window.matchMedia) {
      ['(pointer: coarse)', '(hover: hover) and (pointer: fine)'].forEach(function (s) {
        var m = window.matchMedia(s), fn = function () { if (P) { renderKb(); readout(); } };
        if (m.addEventListener) { m.addEventListener('change', fn); P.mql.push([m, fn]); }
      });
    }
    renderControls();
    renderTabs();
    renderKb();
    pedalSync();
    syncTransport();
    renderPhrase();
    readout();
    loadKeyLayout();
    // reconnect MIDI quietly when it was on and the browser already allows it
    if (prefs.midi && NAV.requestMIDIAccess) {
      try {
        if (NAV.permissions && NAV.permissions.query) NAV.permissions.query({ name: 'midi' }).then(function (s) { if (P && s.state === 'granted') connectMidi(true); }, noop);
      } catch (e) {}
    }
    if (prefs.metro) { prefs.metro = false; syncTransport(); }   // the metronome starts with a tap (audio needs a gesture)
  }

  Cade.registerWidget({
    name: 'Piano & Synth',
    description: 'Synth keyboard — piano, organ, pads, bells & more; scales, chords, metronome; record melodies into the note',
    icon: '🎹',
    tags: 'piano,keyboard,synth,synthesizer,music,instrument,play,notes,chords,scales,learn,organ,electric piano,strings,pad,bells,midi,record,melody,metronome,wav,karplus',
    open: open,
    close: close
  });
})();
