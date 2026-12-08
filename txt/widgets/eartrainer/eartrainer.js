/* Ear Trainer for Cade.txt: learn to recognize intervals, chords, scales,
 * chord progressions, melodies and scale degrees by ear, and match pitch with
 * the microphone.
 *
 * Exercises (each has beginner → advanced levels plus a Custom setup):
 *   Intervals      ascending, descending or harmonic; m2 … P15; fixed or random root
 *   Chords         triads (maj min dim aug sus2 sus4) and sevenths (maj7 7 m7 ø7 °7
 *                  m(maj7)); inversions; block or arpeggiated; close, open or wide
 *   Scales         major, the modes, natural / harmonic / melodic minor,
 *                  pentatonics, blues, whole tone
 *   Progressions   a cadence sets the key, then name each chord's Roman numeral
 *   Melody         3–8 notes in a key, answered by degree, solfège or keyboard
 *   Scale degrees  a cadence, then one note: name its degree
 *   Pitch match    sing or play into the mic (YIN pitch detection); opt-in only
 *
 * Sound: a compact synth of its own (Piano & Synth keeps its engine private to
 * its panel): an additive piano (two detuned strings per note, a two-stage
 * decay, a low-pass that closes as the note fades, a hammer knock), an FM
 * electric piano and a soft organ, through a generated room reverb and a soft
 * clipper. Every note is scheduled on the audio clock with ramped envelopes,
 * and a playback is stopped by fading its own bus, so nothing clicks.
 *
 * Adaptive practice: every item (an interval, a chord quality, a numeral, a
 * degree…) keeps answers, right answers, response time and a run of right
 * answers. The next question is drawn by weight: low accuracy, few answers,
 * slow answers, items that are due again (a Leitner-style box from the run:
 * 30 min, 4 h, 1 d, 3 d, 1 wk, 2 wk) and items involved in confusions weigh
 * more, and a miss brings the item (and the answer it was mistaken for) back a
 * few questions later. A session of 8+ questions at 80% or better passes its
 * level and unlocks the next one.
 *
 * Sync: Cade.syncedBlob('eartrainer'). Core sync is whole-blob last-write-wins,
 * so the blob is a set of grow-only counters kept PER DEVICE:
 *   { v: 1, r: <reset time, s>, dev: { <device id>: {
 *       e: <the reset time this entry belongs to>,
 *       i: { '<skill>:<item>': [answers, right, tenths of a second, last answer (min), run] },
 *       x: { <skill>: { '<asked>><answered>': count } },        confusions
 *       d: { 'YYYY-MM-DD': questions },                           practice days
 *       p: { <skill>: { <level>: passes } },
 *       b: best run, s: sessions, u: updated (s) } } }
 * A device only ever increments its own entry, so two copies merge by taking
 * the maximum of each counter per device (a stale copy can neither undo nor
 * double-count anything) and totals are the sum over devices. The last-answer
 * time takes the max; the run comes from the copy with more answers. "Reset
 * progress" raises r, and entries from before it (e < r) are dropped
 * everywhere. A local shadow copy re-merges answers that a remote copy
 * overwrote while the widget wasn't loaded. Preferences (sound, tempo, session
 * length, custom setups) stay on the device (Cade.store).
 *
 * The Model is DOM-free and unit-tested: node txt/widgets/eartrainer/eartrainer.test.js
 */
(function () {
  'use strict';

  // =========================================================================
  // Model — theory, question generation, checking, scheduling, progress,
  // pitch detection. No DOM, no Web Audio, no Cade.
  // =========================================================================
  var Model = (function () {
    var hasOwn = Object.prototype.hasOwnProperty;
    function own(o, k) { return o != null && hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function nnInt(v) { v = +v; return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
    function pc(m) { return ((m % 12) + 12) % 12; }
    function asc(a, b) { return a - b; }
    function uniq(a) { var o = []; a.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return o; }
    function rng(seed) {
      var a = (seed >>> 0) || 1;
      return function () {
        a = (a + 0x6d2b79f5) >>> 0;
        var t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function pick(a, r) { return a[Math.min(a.length - 1, Math.floor(r() * a.length))]; }
    function wpick(a, w, r) {
      var s = 0, i;
      for (i = 0; i < a.length; i++) s += Math.max(0, w[i]);
      if (!(s > 0)) return pick(a, r);
      var x = r() * s;
      for (i = 0; i < a.length; i++) { x -= Math.max(0, w[i]); if (x < 0) return a[i]; }
      return a[a.length - 1];
    }
    function randInt(lo, hi, r) { return lo + Math.floor(r() * (hi - lo + 1)); }

    // ---- spelled notes: { l: letter 0–6 (C…B), a: accidental −2…2, o: octave } ----
    var LET = 'CDEFGAB', LPC = [0, 2, 4, 5, 7, 9, 11];
    function note(l, a, o) { return { l: l, a: a, o: o }; }
    function midi(n) { return (n.o + 1) * 12 + LPC[n.l] + n.a; }
    function accStr(a, uni) {
      if (!a) return '';
      var s = a > 0 ? (uni ? '♯' : '#') : (uni ? '♭' : 'b');
      return Math.abs(a) === 2 ? s + s : Math.abs(a) > 2 ? '?' : s;
    }
    function pname(n, uni) { return LET.charAt(n.l) + accStr(n.a, uni); }
    function nname(n, uni) { return pname(n, uni) + n.o; }
    var NOTE_RE = /^([A-Ga-g])(##|bb|♯♯|♭♭|#|b|♯|♭)?(-?\d)?$/;
    var ACC = { '': 0, '#': 1, '♯': 1, '##': 2, '♯♯': 2, b: -1, '♭': -1, bb: -2, '♭♭': -2 };
    function parse(s) {
      var m = NOTE_RE.exec(String(s == null ? '' : s).trim());
      if (!m) return null;
      return note(LET.indexOf(m[1].toUpperCase()), ACC[m[2] || ''], m[3] == null ? 4 : +m[3]);
    }
    function freq(m, a4) { return (a4 || 440) * Math.pow(2, (m - 69) / 12); }
    function midiOfHz(hz, a4) { return 69 + 12 * Math.log(hz / (a4 || 440)) / Math.LN2; }
    // Every spelling of a pitch class with at most one accidental.
    function spellings(p) {
      var out = [];
      for (var l = 0; l < 7; l++) for (var a = -1; a <= 1; a++) if (pc(LPC[l] + a) === pc(p)) out.push({ l: l, a: a });
      return out;
    }
    function atMidi(sp, m) { return note(sp.l, sp.a, Math.floor((m - LPC[sp.l] - sp.a) / 12) - 1); }
    var ODD_ROOT = function (sp) { return (sp.a === -1 && (sp.l === 0 || sp.l === 3)) || (sp.a === 1 && (sp.l === 2 || sp.l === 6)); };
    // The spelling of the note at MIDI m whose notes (build(root) → notes) read
    // most simply: fewest accidentals, double accidentals heavily penalized, and
    // C♭ / F♭ / E♯ / B♯ only as a last resort.
    function bestSpelling(m, build) {
      var best = null, bs = Infinity;
      spellings(pc(m)).forEach(function (sp) {
        var r = atMidi(sp, m), ns = build ? build(r) : [r], s = ODD_ROOT(sp) ? 2.5 : 0;
        ns.forEach(function (n) { var x = Math.abs(n.a); s += x === 1 ? 1 : x === 2 ? 7 : x > 2 ? 50 : 0; });
        if (s < bs) { bs = s; best = r; }
      });
      return best;
    }

    // ---- intervals ----------------------------------------------------------------
    // Index = semitones. g: generic number (2nd, 3rd…). The tritone is spelled as an
    // augmented 4th (A11 an octave up).
    var IVS = [
      [0, 1, 'P1', 'Unison'], [1, 2, 'm2', 'Minor 2nd'], [2, 2, 'M2', 'Major 2nd'], [3, 3, 'm3', 'Minor 3rd'],
      [4, 3, 'M3', 'Major 3rd'], [5, 4, 'P4', 'Perfect 4th'], [6, 4, 'TT', 'Tritone'], [7, 5, 'P5', 'Perfect 5th'],
      [8, 6, 'm6', 'Minor 6th'], [9, 6, 'M6', 'Major 6th'], [10, 7, 'm7', 'Minor 7th'], [11, 7, 'M7', 'Major 7th'],
      [12, 8, 'P8', 'Octave'], [13, 9, 'm9', 'Minor 9th'], [14, 9, 'M9', 'Major 9th'], [15, 10, 'm10', 'Minor 10th'],
      [16, 10, 'M10', 'Major 10th'], [17, 11, 'P11', 'Perfect 11th'], [18, 11, 'A11', 'Octave + tritone'], [19, 12, 'P12', 'Perfect 12th'],
      [20, 13, 'm13', 'Minor 13th'], [21, 13, 'M13', 'Major 13th'], [22, 14, 'm14', 'Minor 14th'], [23, 14, 'M14', 'Major 14th'],
      [24, 15, 'P15', 'Two octaves']
    ].map(function (r) { return { s: r[0], g: r[1], id: r[2], name: r[3] }; });
    var QN = { P: 'Perfect', M: 'Major', m: 'Minor', A: 'Augmented', d: 'Diminished', AA: 'Doubly augmented', dd: 'Doubly diminished' };
    function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
    // Up by a generic number g and s semitones; the letter follows g, the accidental fixes s.
    function transpose(n, g, s) {
      var L = n.l + g - 1, l = L % 7, o = n.o + Math.floor(L / 7);
      return note(l, midi(n) + s - ((o + 1) * 12 + LPC[l]), o);
    }
    function transposeDown(n, g, s) {
      var L = n.l - (g - 1), l = ((L % 7) + 7) % 7, o = n.o + Math.floor(L / 7);
      return note(l, midi(n) - s - ((o + 1) * 12 + LPC[l]), o);
    }
    // The interval from a (lower) up to b: { g, s, q, id: 'M3' / 'A4' / 'd5' …, name }.
    function between(a, b) {
      var g = (b.l + 7 * b.o) - (a.l + 7 * a.o) + 1, s = midi(b) - midi(a);
      if (g < 1) return null;
      var oct = Math.floor((g - 1) / 7), sg = (g - 1) % 7 + 1, d = s - (LPC[sg - 1] + 12 * oct), q;
      if (sg === 1 || sg === 4 || sg === 5) q = { 0: 'P', 1: 'A', '-1': 'd', 2: 'AA', '-2': 'dd' }[d];
      else q = { 0: 'M', '-1': 'm', 1: 'A', '-2': 'd', 2: 'AA', '-3': 'dd' }[d];
      if (!q) return null;
      return { g: g, s: s, q: q, id: q + g, name: QN[q] + ' ' + (g === 8 && q === 'P' ? 'octave' : ordinal(g)) };
    }

    // ---- chords ---------------------------------------------------------------------
    // iv: [generic, semitones] above the root.
    var CHORDS = [
      { id: 'maj', btn: 'Maj', name: 'Major', sym: '', grp: 'tri', iv: [[3, 4], [5, 7]] },
      { id: 'min', btn: 'Min', name: 'Minor', sym: 'm', grp: 'tri', iv: [[3, 3], [5, 7]] },
      { id: 'dim', btn: 'Dim', name: 'Diminished', sym: '°', grp: 'tri', iv: [[3, 3], [5, 6]] },
      { id: 'aug', btn: 'Aug', name: 'Augmented', sym: '+', grp: 'tri', iv: [[3, 4], [5, 8]] },
      { id: 'sus2', btn: 'Sus2', name: 'Suspended 2nd', sym: 'sus2', grp: 'sus', iv: [[2, 2], [5, 7]] },
      { id: 'sus4', btn: 'Sus4', name: 'Suspended 4th', sym: 'sus4', grp: 'sus', iv: [[4, 5], [5, 7]] },
      { id: 'maj7', btn: 'Maj7', name: 'Major 7th', sym: 'maj7', grp: 'sev', iv: [[3, 4], [5, 7], [7, 11]] },
      { id: 'dom7', btn: '7', name: 'Dominant 7th', sym: '7', grp: 'sev', iv: [[3, 4], [5, 7], [7, 10]] },
      { id: 'min7', btn: 'm7', name: 'Minor 7th', sym: 'm7', grp: 'sev', iv: [[3, 3], [5, 7], [7, 10]] },
      { id: 'hdim7', btn: 'm7♭5', name: 'Half-diminished', sym: 'ø7', grp: 'sev', iv: [[3, 3], [5, 6], [7, 10]] },
      { id: 'dim7', btn: '°7', name: 'Diminished 7th', sym: '°7', grp: 'sev', iv: [[3, 3], [5, 6], [7, 9]] },
      { id: 'mmaj7', btn: 'mMaj7', name: 'Minor-major 7th', sym: 'm(maj7)', grp: 'sev', iv: [[3, 3], [5, 7], [7, 11]] }
    ];
    var CHORD = {};
    CHORDS.forEach(function (c) { CHORD[c.id] = c; c.rel = [0].concat(c.iv.map(function (x) { return x[1]; })); });
    var INV_NAMES = ['Root position', '1st inversion', '2nd inversion', '3rd inversion'];
    var INV_SHORT = ['Root', '1st', '2nd', '3rd'];
    var FIGURES = { 3: ['5/3', '6', '6/4'], 4: ['7', '6/5', '4/3', '4/2'] };
    function chordTones(root, id) {
      var c = CHORD[id] || CHORD.maj;
      return [root].concat(c.iv.map(function (x) { return transpose(root, x[0], x[1]); }));
    }
    function chordSize(id) { return (CHORD[id] || CHORD.maj).rel.length; }
    // Root-position tones → inversion `inv`: the lowest inv tones move up an octave.
    function invert(tones, inv) {
      inv = clamp(inv | 0, 0, tones.length - 1);
      return tones.slice(inv).concat(tones.slice(0, inv).map(function (n) { return note(n.l, n.a, n.o + 1); }));
    }
    // Spread a close, ascending voicing (MIDI numbers) without changing its bass:
    // open = the voice above the bass goes up an octave; wide = the bass goes down one.
    function spread(ms, how) {
      var v = ms.slice().sort(asc);
      if (how === 'open' && v.length >= 3) { v[1] += 12; v.sort(asc); }
      else if (how === 'wide' && v.length >= 2) v[0] -= 12;
      return v;
    }
    // The sound of a chord: its pitch classes relative to the bass. Two chords with
    // the same signature sound identical without context (Csus2 in 2nd inversion is
    // Gsus4; every inversion of °7 or + is another °7 / +).
    function chordSig(id, inv) {
      var rel = (CHORD[id] || CHORD.maj).rel, b = rel[clamp(inv | 0, 0, rel.length - 1)];
      return uniq(rel.map(function (x) { return pc(x - b); })).sort(asc).join(',');
    }
    function sameSound(a, ai, b, bi) { return chordSig(a, ai) === chordSig(b, bi); }
    function chordSymbol(root, id, inv, uni, bassNote) {
      var c = CHORD[id] || CHORD.maj, s = pname(root, uni) + c.sym;
      if (inv) {
        var t = bassNote || chordTones(root, id)[clamp(inv, 0, c.rel.length - 1)];
        s += '/' + pname(t, uni);
      }
      return s;
    }
    function figure(id, inv) { return (FIGURES[chordSize(id)] || [])[inv | 0] || ''; }
    // Name the chord a set of MIDI notes makes: { root (pc), id, inv } or null.
    // Prefers a reading with the bass as the root.
    function identify(ms) {
      if (!ms || ms.length < 3) return null;
      var v = ms.slice().sort(asc), bass = pc(v[0]), set = uniq(v.map(pc)).sort(asc).join(','), found = null;
      var roots = uniq([bass].concat(v.map(pc)));
      roots.some(function (r) {
        return CHORDS.some(function (c) {
          var s = uniq(c.rel.map(function (x) { return pc(r + x); })).sort(asc).join(',');
          if (s !== set) return false;
          var inv = c.rel.map(function (x) { return pc(r + x); }).indexOf(bass);
          found = { root: r, id: c.id, inv: inv };
          return true;
        });
      });
      return found;
    }

    // ---- scales -----------------------------------------------------------------------
    var SCALES = [
      { id: 'major', name: 'Major', alt: 'Ionian', grp: 'maj', iv: [[1, 0], [2, 2], [3, 4], [4, 5], [5, 7], [6, 9], [7, 11]] },
      { id: 'lydian', name: 'Lydian', grp: 'maj', iv: [[1, 0], [2, 2], [3, 4], [4, 6], [5, 7], [6, 9], [7, 11]] },
      { id: 'mixo', name: 'Mixolydian', grp: 'maj', iv: [[1, 0], [2, 2], [3, 4], [4, 5], [5, 7], [6, 9], [7, 10]] },
      { id: 'minor', name: 'Natural minor', alt: 'Aeolian', grp: 'min', iv: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 8], [7, 10]] },
      { id: 'dorian', name: 'Dorian', grp: 'min', iv: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 9], [7, 10]] },
      { id: 'phryg', name: 'Phrygian', grp: 'min', iv: [[1, 0], [2, 1], [3, 3], [4, 5], [5, 7], [6, 8], [7, 10]] },
      { id: 'locr', name: 'Locrian', grp: 'min', iv: [[1, 0], [2, 1], [3, 3], [4, 5], [5, 6], [6, 8], [7, 10]] },
      { id: 'harm', name: 'Harmonic minor', grp: 'min', iv: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 8], [7, 11]] },
      { id: 'mel', name: 'Melodic minor', grp: 'min', iv: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 9], [7, 11]] },
      { id: 'majpent', name: 'Major pentatonic', grp: 'oth', iv: [[1, 0], [2, 2], [3, 4], [5, 7], [6, 9]] },
      { id: 'minpent', name: 'Minor pentatonic', grp: 'oth', iv: [[1, 0], [3, 3], [4, 5], [5, 7], [7, 10]] },
      { id: 'blues', name: 'Blues', grp: 'oth', iv: [[1, 0], [3, 3], [4, 5], [5, 6], [5, 7], [7, 10]] },
      { id: 'whole', name: 'Whole tone', grp: 'oth', iv: [[1, 0], [2, 2], [3, 4], [4, 6], [5, 8], [7, 10]] }
    ];

    var SCALE = {};
    SCALES.forEach(function (s) { SCALE[s.id] = s; s.rel = s.iv.map(function (x) { return x[1]; }); });
    // Ascending, with the octave on top.
    function scaleTones(tonic, id) {
      var sc = SCALE[id] || SCALE.major;
      return sc.iv.map(function (x) { return transpose(tonic, x[0], x[1]); }).concat([note(tonic.l, tonic.a, tonic.o + 1)]);
    }
    function scaleRun(tones, dir) {
      if (dir === 'down') return tones.slice().reverse();
      if (dir === 'updown') return tones.concat(tones.slice(0, -1).reverse());
      return tones.slice();
    }

    // ---- keys, degrees, diatonic harmony --------------------------------------------------
    var MAJ_KEY = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
    var MIN_KEY = [[0, 0], [0, 1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [6, -1], [6, 0]];
    // The tonic of a key whose pitch class is that of MIDI m, at m.
    function keyTonic(m, mode) { var k = (mode === 'minor' ? MIN_KEY : MAJ_KEY)[pc(m)]; return atMidi({ l: k[0], a: k[1] }, m); }
    function keyName(k, uni) { return pname(k.tonic, uni) + ' ' + k.mode; }
    // Degrees as semitones above the tonic, named against the major scale.
    var DEG = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];
    var DEG_GEN = [1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7];
    var SOLF = ['do', 'ra', 're', 'me', 'mi', 'fa', 'fi', 'sol', 'le', 'la', 'te', 'ti'];
    var MAJOR_DEG = [0, 2, 4, 5, 7, 9, 11], MINOR_DEG = [0, 2, 3, 5, 7, 8, 10];
    function degNote(tonic, s) {
      var oct = Math.floor(s / 12), r = pc(s), n = transpose(tonic, DEG_GEN[r], r);
      return note(n.l, n.a, n.o + oct);
    }
    // Roman numerals: the root as [generic, semitones] above the tonic, and a quality.
    // Minor keys take V and vii° from harmonic minor and VII from natural minor.
    var NUMS = {
      major: [['I', 1, 0, 'maj'], ['ii', 2, 2, 'min'], ['iii', 3, 4, 'min'], ['IV', 4, 5, 'maj'], ['V', 5, 7, 'maj'],
        ['vi', 6, 9, 'min'], ['vii°', 7, 11, 'dim'], ['V7', 5, 7, 'dom7']],
      minor: [['i', 1, 0, 'min'], ['ii°', 2, 2, 'dim'], ['III', 3, 3, 'maj'], ['iv', 4, 5, 'min'], ['v', 5, 7, 'min'], ['V', 5, 7, 'maj'],
        ['VI', 6, 8, 'maj'], ['VII', 7, 10, 'maj'], ['vii°', 7, 11, 'dim'], ['V7', 5, 7, 'dom7']]
    };
    var NUM = { major: {}, minor: {} };
    Object.keys(NUMS).forEach(function (m) { NUMS[m].forEach(function (r) { NUM[m][r[0]] = { num: r[0], g: r[1], s: r[2], id: r[3] }; }); });
    function numChord(key, num) {
      var d = NUM[key.mode][num];
      if (!d) return null;
      return { num: num, root: transpose(key.tonic, d.g, d.s), id: d.id, s: d.s };
    }
    // Which numeral may follow which (common functional motion).
    var NEXT = {
      major: { I: ['IV', 'V', 'vi', 'ii', 'iii', 'V7', 'vii°'], ii: ['V', 'V7', 'vii°', 'IV'], iii: ['vi', 'IV', 'ii'], IV: ['V', 'V7', 'I', 'ii', 'vii°'],
        V: ['I', 'vi'], V7: ['I', 'vi'], vi: ['ii', 'IV', 'V', 'V7', 'iii'], 'vii°': ['I'] },
      minor: { i: ['iv', 'VI', 'V', 'V7', 'VII', 'ii°', 'III', 'v'], 'ii°': ['V', 'V7'], III: ['VI', 'iv', 'VII'], iv: ['V', 'V7', 'i', 'VII', 'ii°'],
        v: ['VI', 'i', 'iv'], V: ['i', 'VI'], V7: ['i', 'VI'], VI: ['iv', 'ii°', 'V', 'V7', 'III', 'VII'], VII: ['III', 'i'], 'vii°': ['i'] }
    };
    var TPL = {
      major: [['I', 'IV', 'V', 'I'], ['I', 'V', 'I'], ['I', 'IV', 'I'], ['I', 'IV', 'V'], ['IV', 'V', 'I'], ['I', 'V', 'IV', 'I'],
        ['I', 'IV', 'I', 'V'], ['ii', 'V', 'I'], ['I', 'ii', 'V', 'I'], ['I', 'vi', 'IV', 'V'], ['I', 'V', 'vi', 'IV'], ['I', 'vi', 'ii', 'V'],
        ['vi', 'IV', 'I', 'V'], ['I', 'IV', 'vi', 'V'], ['I', 'iii', 'IV', 'V'], ['I', 'V7', 'I'], ['ii', 'V7', 'I'], ['I', 'IV', 'V7', 'I'],
        ['I', 'vi', 'IV', 'V', 'I'], ['I', 'IV', 'ii', 'V', 'I'], ['I', 'vii°', 'I'], ['I', 'iii', 'vi', 'IV', 'V'], ['I', 'vi', 'ii', 'V7', 'I']],
      minor: [['i', 'iv', 'V', 'i'], ['i', 'V', 'i'], ['i', 'iv', 'i'], ['i', 'VI', 'VII', 'i'], ['ii°', 'V', 'i'], ['i', 'VI', 'III', 'VII'],
        ['i', 'VII', 'VI', 'V'], ['i', 'iv', 'VII', 'III'], ['i', 'VI', 'iv', 'V'], ['iv', 'V', 'i'], ['i', 'iv', 'V7', 'i'], ['i', 'VI', 'ii°', 'V', 'i'],
        ['i', 'III', 'VI', 'iv', 'V'], ['i', 'vii°', 'i'], ['i', 'v', 'VI', 'VII']]
    };
    function tonicNum(mode) { return mode === 'minor' ? 'i' : 'I'; }
    // A progression of `len` numerals from `allowed` that starts and ends on the tonic,
    // follows NEXT, and (when it can) includes `focus`. Sampled through a reachability
    // table so it never dead-ends.
    function genProgression(mode, allowed, len, r, focus) {
      var T = tonicNum(mode), A = allowed.filter(function (n) { return own(NUM[mode], n); });
      if (A.indexOf(T) < 0) A.push(T);
      len = clamp(len | 0, 2, 12);
      var ok = [], k, i;
      for (k = 0; k < len; k++) ok.push({});
      ok[len - 1][T] = true;
      for (k = len - 2; k >= 0; k--) {
        A.forEach(function (x) { if ((NEXT[mode][x] || []).some(function (y) { return A.indexOf(y) >= 0 && ok[k + 1][y]; })) ok[k][x] = true; });
      }
      if (!ok[0][T]) return null;
      for (var tries = 0; tries < 12; tries++) {
        var seq = [T];
        for (i = 1; i < len; i++) {
          var c = (NEXT[mode][seq[i - 1]] || []).filter(function (y) { return A.indexOf(y) >= 0 && ok[i][y]; });
          if (!c.length) break;
          seq.push(wpick(c, c.map(function (y) { return (y === focus ? 3 : 1) * (y === seq[i - 1] ? 0.2 : 1); }), r));
        }
        if (seq.length === len && (!focus || seq.indexOf(focus) >= 0 || tries === 11)) return seq;
      }
      return seq.length === len ? seq : null;
    }
    // Close-position voicings of a chord's pitch classes with the lowest note in
    // [lo, lo + 12); the one that moves least from `prev` (or sits nearest `center`).
    function leadVoices(pcs, prev, lo, center) {
      var best = null, bs = Infinity;
      for (var rot = 0; rot < pcs.length; rot++) {
        var v = [], base = lo + pc(pcs[rot] - lo), last = base;
        v.push(base);
        for (var j = 1; j < pcs.length; j++) { var p = pcs[(rot + j) % pcs.length], m = last + pc(p - last); if (m === last) m += 12; v.push(m); last = m; }
        var s = 0;
        if (prev && prev.length) {
          if (prev.length === v.length) for (j = 0; j < v.length; j++) s += Math.abs(v[j] - prev[j]);
          else s = Math.abs(v[v.length - 1] - prev[prev.length - 1]) * 2 + Math.abs(v[0] - prev[0]);
        } else s = Math.abs((v[0] + v[v.length - 1]) / 2 - center);
        if (s < bs) { bs = s; best = v; }
      }
      return best;
    }
    // Voice numerals in a key: a root bass in [bassLo, bassLo + 12) and close upper voices
    // led smoothly from chord to chord. → [{ num, root, id, bass, upper: [midi…], ms }]
    function voiceNumerals(key, nums, prev) {
      var bassLo = 40, out = [], up = prev || null;
      nums.forEach(function (n) {
        var c = numChord(key, n);
        if (!c) return;
        var rel = CHORD[c.id].rel, rootPc = pc(midi(c.root));
        var bass = bassLo + pc(rootPc - bassLo);
        var pcs = rel.map(function (x) { return pc(rootPc + x); });
        up = leadVoices(pcs, up, 55, 66);
        out.push({ num: n, root: c.root, id: c.id, bass: bass, upper: up, ms: [bass].concat(up) });
      });
      return out;
    }
    function cadenceNums(mode) { return mode === 'minor' ? ['i', 'iv', 'V', 'i'] : ['I', 'IV', 'V', 'I']; }

    // ---- melody ---------------------------------------------------------------------------
    // Offsets (semitones from the tonic) in [lo, hi] whose degree is in `pool`, moving
    // by at most `leap` (never a repeat), leaning toward steps, the focus degree and,
    // at the end, a stable degree (1, 3 or 5).
    function genMelody(o, r, focus) {
      var pool = o.pool, lo = o.lo, hi = o.hi, leap = Math.max(1, o.leap), n = o.len, out = [], i;
      var cand = [];
      for (i = lo; i <= hi; i++) if (pool.indexOf(pc(i)) >= 0) cand.push(i);
      if (!cand.length) return [0];
      var first = o.first ? 0 : null;
      if (first === null || cand.indexOf(first) < 0) {
        var st = cand.filter(function (x) { return x >= 0 && x <= 7; });
        first = o.first && cand.indexOf(0) >= 0 ? 0 : pick(st.length ? st : cand, r);
      }
      out.push(first);
      for (i = 1; i < n; i++) {
        var prev = out[i - 1], last = i === n - 1;
        var c = cand.filter(function (x) { return x !== prev && Math.abs(x - prev) <= leap; });
        if (!c.length) c = cand.filter(function (x) { return x !== prev; });
        if (!c.length) c = cand;
        out.push(wpick(c, c.map(function (x) {
          var d = Math.abs(x - prev), w = d <= 2 ? 3 : d <= 4 ? 1.6 : d <= 7 ? 0.8 : 0.4;
          if (focus != null && pc(x) === focus) w *= 2.5;
          if (last && [0, 3, 4, 7].indexOf(pc(x)) >= 0) w *= 2.2;
          return w;
        }), r));
      }
      return out;
    }

    // ---- skills, levels, configs ------------------------------------------------------------
    var SKILLS = [
      { id: 'iv', name: 'Intervals', ask: 'Which interval?' },
      { id: 'ch', name: 'Chords', ask: 'Which chord?' },
      { id: 'sc', name: 'Scales & modes', ask: 'Which scale?' },
      { id: 'pr', name: 'Progressions', ask: 'Name each chord' },
      { id: 'md', name: 'Melodic dictation', ask: 'Write the melody' },
      { id: 'dg', name: 'Scale degrees', ask: 'Which degree?' },
      { id: 'pm', name: 'Pitch match', ask: 'Match the pitch' }
    ];
    var SKILL = {};
    SKILLS.forEach(function (s) { SKILL[s.id] = s; });
    var ALL12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], ALL24 = ALL12.concat([13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]);
    var ALLDEG = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    var LEVELS = {
      iv: [
        ['First steps', { ivs: [2, 4, 7, 12], dirs: ['asc'], root: 'fixed' }],
        ['Thirds and fourths', { ivs: [3, 4, 5, 7, 12], dirs: ['asc'], root: 'random' }],
        ['Sixths join in', { ivs: [2, 3, 4, 5, 7, 8, 9, 12], dirs: ['asc'], root: 'random' }],
        ['Every interval, up', { ivs: ALL12, dirs: ['asc'], root: 'random' }],
        ['Every interval, down', { ivs: ALL12, dirs: ['desc'], root: 'random' }],
        ['Together (harmonic)', { ivs: ALL12, dirs: ['harm'], root: 'random' }],
        ['Any direction', { ivs: ALL12, dirs: ['asc', 'desc', 'harm'], root: 'random' }],
        ['Compound, to two octaves', { ivs: ALL24, dirs: ['asc', 'desc', 'harm'], root: 'random' }]
      ],
      ch: [
        ['Major or minor', { types: ['maj', 'min'], invs: [0], ask: false, style: ['block'], spread: ['close'] }],
        ['Four triads', { types: ['maj', 'min', 'dim', 'aug'], invs: [0], ask: false, style: ['block'], spread: ['close'] }],
        ['Suspended chords', { types: ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4'], invs: [0], ask: false, style: ['block', 'arp'], spread: ['close'] }],
        ['Triads, inverted', { types: ['maj', 'min', 'dim', 'aug'], invs: [0, 1, 2], ask: false, style: ['block', 'arp'], spread: ['close'] }],
        ['Seventh chords', { types: ['maj7', 'dom7', 'min7', 'hdim7', 'dim7'], invs: [0], ask: false, style: ['block'], spread: ['close'] }],
        ['Sevenths, open voicing', { types: ['maj7', 'dom7', 'min7', 'hdim7', 'dim7', 'mmaj7'], invs: [0, 1, 2, 3], ask: false, style: ['block', 'arp'], spread: ['close', 'open'] }],
        ['Name the inversion', { types: ['maj', 'min', 'maj7', 'dom7', 'min7'], invs: [0, 1, 2, 3], ask: true, style: ['block'], spread: ['close'] }],
        ['Everything', { types: CHORDS.map(function (c) { return c.id; }), invs: [0, 1, 2, 3], ask: true, style: ['block', 'arp'], spread: ['close', 'open', 'wide'] }]
      ],
      sc: [
        ['Major or minor', { types: ['major', 'minor'], dirs: ['up'] }],
        ['Three minors', { types: ['major', 'minor', 'harm', 'mel'], dirs: ['up'] }],
        ['Pentatonics and blues', { types: ['major', 'minor', 'majpent', 'minpent', 'blues'], dirs: ['up'] }],
        ['Modes: the bright side', { types: ['major', 'lydian', 'mixo', 'minor', 'dorian'], dirs: ['up'] }],
        ['All seven modes', { types: ['major', 'lydian', 'mixo', 'minor', 'dorian', 'phryg', 'locr'], dirs: ['up', 'down'] }],
        ['Everything', { types: SCALES.map(function (s) { return s.id; }), dirs: ['up', 'down', 'updown'] }]
      ],
      pr: [
        ['I, IV and V', { modes: ['major'], maj: ['I', 'IV', 'V'], min: ['i', 'iv', 'V'], len: [3, 4], src: 'tpl', first: true, cad: true }],
        ['Add vi', { modes: ['major'], maj: ['I', 'IV', 'V', 'vi'], min: ['i', 'iv', 'V', 'VI'], len: [4, 4], src: 'tpl', first: true, cad: true }],
        ['ii–V–I', { modes: ['major'], maj: ['I', 'ii', 'IV', 'V', 'vi', 'V7'], min: ['i', 'iv', 'V', 'VI'], len: [3, 5], src: 'rand', first: true, cad: true }],
        ['Every diatonic triad', { modes: ['major'], maj: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], min: ['i', 'iv', 'V', 'VI'], len: [4, 5], src: 'rand', first: true, cad: true }],
        ['Minor keys', { modes: ['minor'], maj: ['I', 'IV', 'V'], min: ['i', 'ii°', 'III', 'iv', 'V', 'VI', 'VII'], len: [4, 5], src: 'rand', first: true, cad: true }],
        ['Both modes, longer', { modes: ['major', 'minor'], maj: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°', 'V7'], min: ['i', 'ii°', 'III', 'iv', 'V', 'VI', 'VII', 'V7'], len: [5, 6], src: 'rand', first: false, cad: true }]
      ],
      md: [
        ['Do, re, mi', { modes: ['major'], pool: [0, 2, 4], lo: 0, hi: 4, len: [3, 4], leap: 4, first: true, ctx: 'tonic' }],
        ['Five notes', { modes: ['major'], pool: [0, 2, 4, 5, 7], lo: 0, hi: 7, len: [4, 4], leap: 4, first: true, ctx: 'tonic' }],
        ['The whole scale', { modes: ['major'], pool: MAJOR_DEG, lo: 0, hi: 12, len: [4, 5], leap: 7, first: true, ctx: 'tonic' }],
        ['Wider leaps', { modes: ['major'], pool: MAJOR_DEG, lo: -5, hi: 12, len: [5, 6], leap: 9, first: true, ctx: 'cadence' }],
        ['Minor keys', { modes: ['minor'], pool: MINOR_DEG, lo: -5, hi: 12, len: [5, 6], leap: 7, first: true, ctx: 'cadence' }],
        ['Chromatic, longer', { modes: ['major', 'minor'], pool: ALLDEG, lo: -5, hi: 12, len: [6, 8], leap: 12, first: false, ctx: 'cadence' }]
      ],
      dg: [
        ['Do, mi, sol', { modes: ['major'], pool: [0, 4, 7], wide: false }],
        ['The lower five', { modes: ['major'], pool: [0, 2, 4, 5, 7], wide: false }],
        ['The major scale', { modes: ['major'], pool: MAJOR_DEG, wide: false }],
        ['Minor keys', { modes: ['minor'], pool: MINOR_DEG, wide: false }],
        ['Chromatic, any octave', { modes: ['major', 'minor'], pool: ALLDEG, wide: true }]
      ],
      pm: [
        ['Match a note', { task: 'match', tol: 30, ivs: [7, 12] }],
        ['Closer', { task: 'match', tol: 15, ivs: [7, 12] }],
        ['Sing an interval up', { task: 'sing', tol: 25, ivs: [4, 7, 12] }],
        ['More intervals', { task: 'sing', tol: 20, ivs: [2, 3, 4, 5, 7, 9, 12] }]
      ]
    };
    // A level's description (what it plays) in a few words.
    function cfgSummary(skill, c) {
      var ivl = function (s) { return IVS[s].id; };
      switch (skill) {
        case 'iv': return c.ivs.map(ivl).join(' ') + ' · ' + c.dirs.map(function (d) { return { asc: 'up', desc: 'down', harm: 'together' }[d]; }).join(', ') + (c.root === 'fixed' ? ' · from C' : '');
        case 'ch': return c.types.map(function (t) { return CHORD[t].btn; }).join(' ') + (c.invs.length > 1 ? ' · inversions' : '') + (c.ask ? ' (named)' : '') + (c.spread.length > 1 || c.spread[0] !== 'close' ? ' · ' + c.spread.join('/') : '');
        case 'sc': return c.types.map(function (t) { return SCALE[t].name; }).join(', ');
        case 'pr': {
          var ns = [];
          if (c.modes.indexOf('major') >= 0) ns = ns.concat(c.maj);
          if (c.modes.indexOf('minor') >= 0) ns = ns.concat(c.min);
          return uniq(ns).join(' ') + ' · ' + lenText(c.len) + ' chords';
        }
        case 'md': return lenText(c.len) + ' notes · ' + c.pool.map(function (d) { return DEG[d]; }).join(' ') + (c.modes.indexOf('minor') >= 0 ? (c.modes.length > 1 ? ' · major & minor' : ' · minor') : '');
        case 'dg': return c.pool.map(function (d) { return DEG[d]; }).join(' ') + (c.modes.indexOf('minor') >= 0 ? (c.modes.length > 1 ? ' · major & minor' : ' · minor') : '');
        case 'pm': return (c.task === 'sing' ? 'sing ' + c.ivs.map(ivl).join(' ') + ' up' : 'match the note') + ' · ±' + c.tol + '¢';
      }
      return '';
    }
    function lenText(l) { return l[0] === l[1] ? String(l[0]) : l[0] + '–' + l[1]; }
    function levelCfg(skill, lvl) { var L = LEVELS[skill]; return L ? cloneCfg(L[clamp((lvl | 0) - 1, 0, L.length - 1)][1]) : null; }
    function cloneCfg(c) { return JSON.parse(JSON.stringify(c)); }
    function arrIn(v, allowed, min, dflt) {
      var o = Array.isArray(v) ? uniq(v.filter(function (x) { return allowed.indexOf(x) >= 0; })) : [];
      o.sort(function (a, b) { return allowed.indexOf(a) - allowed.indexOf(b); });
      return o.length >= min ? o : dflt.slice();
    }
    var LEN_PRESETS = [[3, 3], [3, 4], [4, 4], [4, 5], [5, 6], [6, 8]];
    var TOLS = [10, 15, 20, 25, 30, 40];
    // Validate a (custom) setup; anything missing or invalid falls back to level 1's.
    function normCfg(skill, c) {
      var d = levelCfg(skill, 1), o = cloneCfg(d);
      if (!d) return null;
      c = isObj(c) ? c : {};
      var lenOk = function (l, lo, hi) { return Array.isArray(l) && l.length === 2 && l[0] >= lo && l[1] <= hi && l[0] <= l[1] && l[0] === (l[0] | 0) && l[1] === (l[1] | 0); };
      switch (skill) {
        case 'iv':
          o.ivs = arrIn(c.ivs, ALL24, 2, d.ivs); o.dirs = arrIn(c.dirs, ['asc', 'desc', 'harm'], 1, d.dirs);
          o.root = c.root === 'fixed' || c.root === 'random' ? c.root : d.root; break;
        case 'ch':
          o.types = arrIn(c.types, CHORDS.map(function (x) { return x.id; }), 2, d.types); o.invs = arrIn(c.invs, [0, 1, 2, 3], 1, d.invs);
          o.ask = c.ask === true; o.style = arrIn(c.style, ['block', 'arp'], 1, d.style); o.spread = arrIn(c.spread, ['close', 'open', 'wide'], 1, d.spread);
          if (o.ask && o.invs.length < 2) o.ask = false;
          break;
        case 'sc': o.types = arrIn(c.types, SCALES.map(function (x) { return x.id; }), 2, d.types); o.dirs = arrIn(c.dirs, ['up', 'down', 'updown'], 1, d.dirs); break;
        case 'pr':
          o.modes = arrIn(c.modes, ['major', 'minor'], 1, d.modes);
          o.maj = arrIn(c.maj, NUMS.major.map(function (r) { return r[0]; }), 2, d.maj);
          o.min = arrIn(c.min, NUMS.minor.map(function (r) { return r[0]; }), 2, d.min);
          if (o.maj.indexOf('I') < 0) o.maj.unshift('I');
          if (o.min.indexOf('i') < 0) o.min.unshift('i');
          o.len = lenOk(c.len, 2, 8) ? c.len.slice() : d.len.slice();
          o.src = c.src === 'tpl' || c.src === 'rand' ? c.src : d.src; o.first = c.first !== false; o.cad = c.cad !== false; break;
        case 'md':
          o.modes = arrIn(c.modes, ['major', 'minor'], 1, d.modes); o.pool = arrIn(c.pool, ALLDEG, 2, d.pool);
          if (o.pool.indexOf(0) < 0) o.pool.unshift(0);
          o.lo = typeof c.lo === 'number' ? clamp(Math.round(c.lo), -12, 0) : d.lo; o.hi = typeof c.hi === 'number' ? clamp(Math.round(c.hi), 4, 19) : d.hi;
          o.len = lenOk(c.len, 2, 8) ? c.len.slice() : d.len.slice();
          o.leap = typeof c.leap === 'number' ? clamp(Math.round(c.leap), 2, 12) : d.leap;
          o.first = c.first !== false; o.ctx = c.ctx === 'cadence' ? 'cadence' : 'tonic'; break;
        case 'dg': o.modes = arrIn(c.modes, ['major', 'minor'], 1, d.modes); o.pool = arrIn(c.pool, ALLDEG, 2, d.pool); o.wide = c.wide === true; break;
        case 'pm':
          o.task = c.task === 'sing' ? 'sing' : 'match'; o.tol = TOLS.indexOf(c.tol) >= 0 ? c.tol : d.tol;
          o.ivs = arrIn(c.ivs, ALL12, 1, d.ivs); break;
      }
      return o;
    }
    // The items a setup asks about, in musical order.
    function itemsFor(skill, c) {
      switch (skill) {
        case 'iv': return c.ivs.map(function (s) { return 'iv:' + s; });
        case 'ch': return c.types.map(function (t) { return 'ch:' + t; });
        case 'sc': return c.types.map(function (t) { return 'sc:' + t; });
        case 'pr': {
          var ns = [];
          if (c.modes.indexOf('major') >= 0) ns = ns.concat(c.maj);
          if (c.modes.indexOf('minor') >= 0) ns = ns.concat(c.min);
          return uniq(ns).map(function (n) { return 'pr:' + n; });
        }
        case 'md': return c.pool.map(function (d) { return 'md:' + d; });
        case 'dg': return c.pool.map(function (d) { return 'dg:' + d; });
        case 'pm': return ALLDEG.map(function (d) { return 'pm:' + d; });
      }
      return [];
    }
    var PM_NOTE = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
    // A short label for an item key ('iv:4' → 'M3').
    function itemLabel(k, solf) {
      var sk = k.slice(0, 2), v = k.slice(3);
      switch (sk) {
        case 'iv': return IVS[+v] ? IVS[+v].id : v;
        case 'ch': return CHORD[v] ? CHORD[v].btn : v;
        case 'sc': return SCALE[v] ? SCALE[v].name : v;
        case 'pr': return v;
        case 'md': case 'dg': return solf ? SOLF[+v] : DEG[+v];
        case 'pm': return PM_NOTE[+v] || v;
      }
      return v;
    }
    function itemName(k) {
      var sk = k.slice(0, 2), v = k.slice(3);
      if (sk === 'iv' && IVS[+v]) return IVS[+v].name;
      if (sk === 'ch' && CHORD[v]) return CHORD[v].name;
      if (sk === 'sc' && SCALE[v]) return SCALE[v].name + (SCALE[v].alt ? ' (' + SCALE[v].alt + ')' : '');
      if ((sk === 'md' || sk === 'dg') && SOLF[+v]) return DEG[+v] + ' · ' + SOLF[+v];
      return itemLabel(k);
    }
    // Musical order of every item of a skill (for stats).
    function skillItems(skill) {
      switch (skill) {
        case 'iv': return ALL24.map(function (s) { return 'iv:' + s; });
        case 'ch': return CHORDS.map(function (c) { return 'ch:' + c.id; });
        case 'sc': return SCALES.map(function (s) { return 'sc:' + s.id; });
        case 'pr': return uniq(NUMS.major.map(function (r) { return r[0]; }).concat(NUMS.minor.map(function (r) { return r[0]; }))).map(function (n) { return 'pr:' + n; });
        case 'md': case 'dg': case 'pm': return ALLDEG.map(function (d) { return skill + ':' + d; });
      }
      return [];
    }

    // ---- questions ----------------------------------------------------------------------------
    // makeQuestion(skill, cfg, r, focus) — focus: the item key to ask about (from the scheduler).
    function focusVal(focus, skill) { return focus && focus.slice(0, 2) === skill ? focus.slice(3) : null; }
    function makeQuestion(skill, c, r, focus) {
      var f = focusVal(focus, skill), q = { skill: skill };
      switch (skill) {
        case 'iv': {
          var s = f != null && c.ivs.indexOf(+f) >= 0 ? +f : pick(c.ivs, r), iv = IVS[s], dir = pick(c.dirs, r);
          var lo = 48, hi = 76, rm = c.root === 'fixed' ? 60 : randInt(lo, Math.max(lo, hi - s), r);
          var root = c.root === 'fixed' ? note(0, 0, 4) : bestSpelling(rm, function (n) { return [n, transpose(n, iv.g, s)]; });
          q.semis = s; q.dir = dir; q.lo = root; q.hi = transpose(root, iv.g, s); q.item = 'iv:' + s;
          return q;
        }
        case 'ch': {
          var id = f && c.types.indexOf(f) >= 0 ? f : pick(c.types, r), size = chordSize(id);
          var invs = c.invs.filter(function (x) { return x < size; });
          var inv = invs.length ? pick(invs, r) : 0, rootM = randInt(48, 59, r);
          var rt = bestSpelling(rootM, function (n) { return chordTones(n, id); });
          q.root = rt; q.id = id; q.inv = inv; q.ask = !!c.ask && c.invs.length > 1; q.style = pick(c.style, r); q.spread = pick(c.spread, r);
          q.tones = invert(chordTones(rt, id), inv);
          q.ms = spread(q.tones.map(midi), q.spread);
          q.item = 'ch:' + id;
          return q;
        }
        case 'sc': {
          var sid = f && c.types.indexOf(f) >= 0 ? f : pick(c.types, r), tm = randInt(55, 66, r);
          var t = bestSpelling(tm, function (n) { return scaleTones(n, sid); });
          q.tonic = t; q.id = sid; q.dir = pick(c.dirs, r); q.tones = scaleTones(t, sid); q.item = 'sc:' + sid;
          return q;
        }
        case 'pr': {
          var mode = pick(c.modes, r), allowed = mode === 'minor' ? c.min : c.maj, fnum = f && allowed.indexOf(f) >= 0 ? f : null;
          var key = { tonic: keyTonic(randInt(55, 66, r), mode), mode: mode }, len = randInt(c.len[0], c.len[1], r), seq = null;
          if (c.src === 'tpl') {
            var ts = TPL[mode].filter(function (p) { return p.length >= c.len[0] && p.length <= c.len[1] && p.every(function (x) { return allowed.indexOf(x) >= 0; }); });
            if (ts.length) seq = wpick(ts, ts.map(function (p) { return fnum && p.indexOf(fnum) >= 0 ? 3 : 1; }), r).slice();
          }
          if (!seq) seq = genProgression(mode, allowed, len, r, fnum) || TPL[mode][0].slice();
          q.key = key; q.nums = seq; q.given = c.first ? 1 : 0; q.cad = c.cad !== false;
          q.item = 'pr:' + (fnum || seq[q.given] || seq[0]);
          return q;
        }
        case 'md': {
          var mm = pick(c.modes, r), k2 = { tonic: keyTonic(randInt(57, 66, r), mm), mode: mm };
          var n = randInt(c.len[0], c.len[1], r), fd = f != null && c.pool.indexOf(+f) >= 0 ? +f : null;
          q.key = k2; q.offs = genMelody({ pool: c.pool, lo: c.lo, hi: c.hi, leap: c.leap, len: n, first: c.first }, r, fd);
          q.given = c.first && q.offs[0] === 0 ? 1 : 0; q.ctx = c.ctx;
          q.item = 'md:' + (fd != null ? fd : pc(q.offs[q.given] || 0));
          return q;
        }
        case 'dg': {
          var dm = pick(c.modes, r), k3 = { tonic: keyTonic(randInt(57, 66, r), dm), mode: dm };
          var d = f != null && c.pool.indexOf(+f) >= 0 ? +f : pick(c.pool, r), off = d;
          if (c.wide) off = d + pick([-12, 0, 0, 12], r);
          else if (d > 7 && r() < 0.35) off = d - 12;       // 6 and 7 sometimes below the tonic
          q.key = k3; q.deg = d; q.off = off; q.item = 'dg:' + d;
          return q;
        }
        case 'pm': {
          q.task = c.task; q.tol = c.tol;
          if (c.task === 'sing') { q.semis = pick(c.ivs, r); }
          q.item = null;     // set by the UI from the voice range
          return q;
        }
      }
      return null;
    }
    // The question with the learner's answer swapped in ("hear the difference").
    function variant(q, ans) {
      var v = JSON.parse(JSON.stringify(q));
      switch (q.skill) {
        case 'iv': { var iv = IVS[ans]; if (!iv) return null; v.semis = ans; v.hi = transpose(q.lo, iv.g, ans); return v; }
        case 'ch': {
          var inv = ans.inv == null ? Math.min(q.inv, chordSize(ans.id) - 1) : Math.min(ans.inv, chordSize(ans.id) - 1);
          v.id = ans.id; v.inv = inv; v.tones = invert(chordTones(q.root, ans.id), inv); v.ms = spread(v.tones.map(midi), q.spread);
          return v;
        }
        case 'sc': v.id = ans; v.tones = scaleTones(q.tonic, ans); return v;
        case 'pr': v.nums = ans.slice(); return v;
        case 'md': v.offs = ans.slice(); return v;
        case 'dg': v.deg = ans; v.off = q.off - q.deg + ans; return v;
      }
      return null;
    }
    // Check an answer. → { ok, parts: [bool…], items: [{ k, ok }], conf: [[askedKey, answeredKey]] }
    //   iv: semitones · ch: { id, inv } · sc: id · pr: [numerals…] · md: [degrees 0–11…] · dg: degree
    function check(q, ans) {
      var res = { ok: false, parts: [], items: [], conf: [] };
      switch (q.skill) {
        case 'iv': {
          var ok = +ans === q.semis;
          res.ok = ok; res.parts = [ok]; res.items.push({ k: q.item, ok: ok });
          if (!ok && IVS[+ans]) res.conf.push([q.item, 'iv:' + ans]);
          return res;
        }
        case 'ch': {
          var id = ans && ans.id, ai = ans && ans.inv;
          if (!CHORD[id]) return res;
          var qok = false;
          for (var i = 0; i < chordSize(id); i++) if (sameSound(id, i, q.id, q.inv)) qok = true;
          var full = ai != null && ai < chordSize(id) && sameSound(id, ai, q.id, q.inv);
          var iok = ai === q.inv || full;
          res.items.push({ k: q.item, ok: qok });
          if (!qok) res.conf.push([q.item, 'ch:' + id]);
          if (q.ask) { res.parts = [qok, iok]; res.ok = full; } else { res.parts = [qok]; res.ok = qok; }
          return res;
        }
        case 'sc': {
          var sok = ans === q.id || (SCALE[ans] && SCALE[ans].rel.join() === SCALE[q.id].rel.join());
          res.ok = !!sok; res.parts = [res.ok]; res.items.push({ k: q.item, ok: res.ok });
          if (!sok && SCALE[ans]) res.conf.push([q.item, 'sc:' + ans]);
          return res;
        }
        case 'pr': case 'md': {
          var want = q.skill === 'pr' ? q.nums : q.offs.map(pc), got = Array.isArray(ans) ? ans : [], all = true;
          for (var j = 0; j < want.length; j++) {
            var g = j < q.given ? want[j] : got[j - q.given];
            if (q.skill === 'md' && g != null) g = pc(g);
            var ok2 = g === want[j];
            res.parts.push(ok2);
            if (j < q.given) continue;
            if (!ok2) all = false;
            var key = q.skill + ':' + want[j];
            res.items.push({ k: key, ok: ok2 });
            if (!ok2 && g != null) res.conf.push([key, q.skill + ':' + g]);
          }
          res.ok = all && got.length >= want.length - q.given;
          return res;
        }
        case 'dg': {
          var dok = pc(+ans) === q.deg;
          res.ok = dok; res.parts = [dok]; res.items.push({ k: q.item, ok: dok });
          if (!dok && ans != null) res.conf.push([q.item, 'dg:' + pc(+ans)]);
          return res;
        }
      }
      return res;
    }
    // Spelled-out description of a question, for the reveal.
    function describe(q, uni) {
      var u = uni !== false;
      switch (q.skill) {
        case 'iv': {
          var iv = between(q.lo, q.hi);
          return { title: IVS[q.semis].name, detail: nname(q.lo, u) + (q.dir === 'desc' ? ' ↓ from ' + nname(q.hi, u) : q.dir === 'harm' ? ' + ' + nname(q.hi, u) : ' → ' + nname(q.hi, u)) + (iv && IVS[q.semis].id !== iv.id ? ' (' + iv.id + ')' : '') };
        }
        case 'ch': return { title: CHORD[q.id].name + (q.inv ? ', ' + INV_NAMES[q.inv].toLowerCase() : ''), detail: chordSymbol(q.root, q.id, q.inv, u) + ' · ' + q.tones.map(function (n) { return pname(n, u); }).join(' ') };
        case 'sc': return { title: pname(q.tonic, u) + ' ' + SCALE[q.id].name + (SCALE[q.id].alt ? ' (' + SCALE[q.id].alt + ')' : ''), detail: q.tones.slice(0, -1).map(function (n) { return pname(n, u); }).join(' ') };
        case 'pr': return { title: q.nums.join(' – '), detail: keyName(q.key, u) + ': ' + q.nums.map(function (n) { var c = numChord(q.key, n); return chordSymbol(c.root, c.id, 0, u); }).join(' – ') };
        case 'md': return { title: q.offs.map(function (o) { return DEG[pc(o)]; }).join(' '), detail: keyName(q.key, u) + ': ' + q.offs.map(function (o) { return pname(degNote(q.key.tonic, o), u); }).join(' ') };
        case 'dg': return { title: DEG[q.deg] + ' (' + SOLF[q.deg] + ')', detail: pname(degNote(q.key.tonic, q.deg), u) + ' in ' + keyName(q.key, u) };
      }
      return { title: '', detail: '' };
    }

    // ---- timing: questions → note events on a clock -----------------------------------------
    // render(q, { bpm }) → { ev: [{ t, d, m, v, g }], len, marks: [{ t, g }] }
    //   t / d in seconds from the start, m MIDI, v velocity 0–1, g the part it belongs
    //   to (−1 = context: a cadence or a tonic). len: when the last note lets go.
    var ROLL = 0.012;   // a block chord rolls this much per note, bass first
    function r6(x) { return Math.round(x * 1e6) / 1e6; }
    function render(q, o) {
      var b = 60 / clamp((o && o.bpm) || 90, 40, 200), ev = [], marks = [], end = 0;
      function add(m, t, d, v, g) { t = r6(t); d = r6(d); ev.push({ t: t, d: d, m: m, v: v, g: g }); if (t + d > end) end = r6(t + d); }
      function mark(t, g) { marks.push({ t: r6(t), g: g }); }
      function block(ms, t, d, v, g, roll) {
        var s = ms.slice().sort(asc), n = s.length, vv = v * (n > 2 ? Math.sqrt(2.5 / n) : 1), rl = roll == null ? ROLL : roll;
        s.forEach(function (m, i) { add(m, t + i * rl, d - i * rl, i === 0 ? Math.min(1, vv * 1.12) : vv, g); });
      }
      function cadence(key, t, beat) {
        voiceNumerals(key, cadenceNums(key.mode)).forEach(function (c, i) { block(c.ms, t + i * beat, beat * 0.96, 0.62, -1); });
        return t + 4 * beat;
      }
      switch (q.skill) {
        case 'iv': {
          var a = midi(q.lo), z = midi(q.hi);
          if (q.dir === 'harm') { mark(0, 0); block([a, z], 0, 2.2 * b, 0.74, 0, 0); }
          else {
            var f1 = q.dir === 'desc' ? z : a, f2 = q.dir === 'desc' ? a : z;
            mark(0, 0); add(f1, 0, b, 0.74, 0); mark(b, 1); add(f2, b, 1.6 * b, 0.74, 1);
          }
          break;
        }
        case 'ch': {
          var ms = q.ms.slice().sort(asc);
          mark(0, 0);
          if (q.style === 'arp') {
            var step = b / 2, hold = ms.length * step + 1.6 * b;
            ms.forEach(function (m, i) { add(m, i * step, hold - i * step, 0.7, 0); });
          } else block(ms, 0, 2.6 * b, 0.74, 0);
          break;
        }
        case 'sc': {
          var run = scaleRun(q.tones.map(midi), q.dir), st = b / 2;
          run.forEach(function (m, i) { var last = i === run.length - 1; mark(i * st, i); add(m, i * st, last ? 1.6 * b : st * 1.08, i === 0 ? 0.76 : 0.68, i); });
          break;
        }
        case 'pr': {
          var t0 = 0;
          if (q.cad !== false) { mark(0, -1); t0 = cadence(q.key, 0, 0.75 * b) + b; }
          voiceNumerals(q.key, q.nums).forEach(function (c, i) { mark(t0 + i * 1.5 * b, i); block(c.ms, t0 + i * 1.5 * b, 1.5 * b * (i === q.nums.length - 1 ? 1.6 : 0.97), 0.7, i); });
          break;
        }
        case 'md': {
          var tm = midi(q.key.tonic), t1;
          mark(0, -1);
          if (q.ctx === 'cadence') t1 = cadence(q.key, 0, 0.75 * b) + b;
          else { block(voiceNumerals(q.key, [tonicNum(q.key.mode)])[0].ms, 0, 1.5 * b, 0.6, -1); t1 = 2 * b; }
          q.offs.forEach(function (x, i) { mark(t1 + i * b, i); add(tm + x, t1 + i * b, (i === q.offs.length - 1 ? 1.6 : 0.96) * b, 0.74, i); });
          break;
        }
        case 'dg': {
          mark(0, -1);
          var t2 = cadence(q.key, 0, 0.75 * b) + b;
          mark(t2, 0); add(midi(q.key.tonic) + q.off, t2, 2 * b, 0.76, 0);
          break;
        }
      }
      ev.sort(function (x, y) { return x.t - y.t || x.m - y.m; });
      marks.sort(function (x, y) { return x.t - y.t; });
      return { ev: ev, len: end, marks: marks };
    }
    // The reference: the first note heard (intervals), the bass (chords), the tonic
    // (scales, melody) or the cadence (progressions, degrees).
    function renderRef(q, o) {
      var b = 60 / clamp((o && o.bpm) || 90, 40, 200), ev = [];
      switch (q.skill) {
        case 'iv': ev.push({ t: 0, d: 1.5 * b, m: midi(q.dir === 'desc' ? q.hi : q.lo), v: 0.74, g: -1 }); break;
        case 'ch': ev.push({ t: 0, d: 1.5 * b, m: Math.min.apply(null, q.ms), v: 0.74, g: -1 }); break;
        case 'sc': ev.push({ t: 0, d: 1.5 * b, m: midi(q.tonic), v: 0.74, g: -1 }); break;
        case 'md': {
          var tri = voiceNumerals(q.key, [tonicNum(q.key.mode)])[0].ms.slice().sort(asc);
          tri.forEach(function (m, i) { ev.push({ t: i * ROLL, d: 1.5 * b - i * ROLL, m: m, v: 0.55, g: -1 }); });
          ev.push({ t: 1.6 * b, d: 1.5 * b, m: midi(q.key.tonic), v: 0.74, g: -1 });
          break;
        }
        case 'pr': case 'dg': {
          voiceNumerals(q.key, cadenceNums(q.key.mode)).forEach(function (c, i) {
            c.ms.slice().sort(asc).forEach(function (m, j) { ev.push({ t: i * 0.75 * b + j * ROLL, d: 0.72 * b - j * ROLL, m: m, v: 0.55, g: -1 }); });
          });
          break;
        }
      }
      var end = 0;
      ev.forEach(function (e) { end = Math.max(end, e.t + e.d); });
      return { ev: ev, len: end, marks: [{ t: 0, g: -1 }] };
    }
    // The part sounding at time t (the last mark at or before t), or null.
    function activePart(marks, t, len) {
      if (!(t >= 0) || t > len) return null;
      var g = null;
      for (var i = 0; i < marks.length && marks[i].t <= t + 1e-9; i++) g = marks[i].g;
      return g;
    }
    // Chain renders one after another with a gap (yours, then the right one).
    function chain(parts, gap) {
      var ev = [], marks = [], t = 0;
      parts.forEach(function (p, i) {
        p.ev.forEach(function (e) { ev.push({ t: e.t + t, d: e.d, m: e.m, v: e.v, g: e.g, k: i }); });
        marks.push({ t: t, g: i });
        t += p.len + (i < parts.length - 1 ? gap : 0);
      });
      return { ev: ev, len: t, marks: marks };
    }
    // Release tails (s) per timbre: how long a note sounds after its duration ends,
    // and the analytic envelope the engine schedules (so tests can check the math).
    var TIMBRES = [
      { id: 'piano', name: 'Piano', rel: 0.09 },
      { id: 'epiano', name: 'Electric piano', rel: 0.12 },
      { id: 'organ', name: 'Soft organ', rel: 0.06 }
    ];
    var TIMBRE = {};
    TIMBRES.forEach(function (t) { TIMBRE[t.id] = t; });
    function noteStop(timbre, d) { return d + (TIMBRE[timbre] || TIMBRE.piano).rel * 7; }
    function takeEnd(r, timbre) { var e = 0; r.ev.forEach(function (x) { e = Math.max(e, x.t + noteStop(timbre, x.d)); }); return e; }
    // Piano decay: two exponentials (a quick drop, then the long ring), slower in the bass.
    function pianoTaus(m) { var k = Math.pow(2, -(m - 60) / 24); return [0.42 * k + 0.08, 3.2 * k + 0.4]; }
    function pianoEnv(m, t) {
      if (t <= 0) return 0;
      var a = 0.003, tu = pianoTaus(m);
      if (t < a) return t / a;
      return 0.62 * Math.exp(-(t - a) / tu[0]) + 0.38 * Math.exp(-(t - a) / tu[1]);
    }

    // ---- the adaptive scheduler ------------------------------------------------------------
    // st: totals for one item { n, c, t (tenths of s), last (min), run }; cf: confusions
    // involving it; now in minutes.
    var BOX_MIN = [0, 30, 240, 1440, 4320, 10080, 20160];
    function itemWeight(st, now, cf) {
      var n = st ? st.n : 0, c = st ? st.c : 0, w = 1;
      w += 3 * (1 - (c + 1) / (n + 2));
      if (n < 3) w += 0.5 * (3 - n);
      if (st && n) {
        var box = Math.min(st.run, BOX_MIN.length - 1);
        if (box === 0) w += 1;
        else { var od = (now - st.last) / BOX_MIN[box]; if (od >= 1) w += Math.min(2, 0.5 + 0.5 * (od - 1)); }
        var avg = st.t / n / 10;
        if (avg > 4) w += Math.min(1, (avg - 4) / 6);
      }
      if (cf) w += Math.min(3, 6 * cf / (n + 3));
      return w;
    }
    // Confusions per item: how often it was mistaken for, or mistaken as, another.
    function confusionByItem(conf) {
      var out = {};
      Object.keys(conf || {}).forEach(function (sk) {
        Object.keys(conf[sk]).forEach(function (pair) {
          var p = pair.split('>'), n = conf[sk][pair];
          out[sk + ':' + p[0]] = (out[sk + ':' + p[0]] || 0) + n;
          out[sk + ':' + p[1]] = (out[sk + ':' + p[1]] || 0) + n;
        });
      });
      return out;
    }
    // A session's picker: weights from totals, a penalty for the last items asked,
    // and a review queue that brings misses (and what they were mistaken for) back.
    function Picker(keys, r) { this.keys = keys.slice(); this.r = r; this.hist = []; this.rev = []; this.q = 0; }
    Picker.prototype.weights = function (T, now) {
      var cf = confusionByItem(T && T.x), I = (T && T.i) || {}, self = this;
      return this.keys.map(function (k) {
        var w = itemWeight(I[k], now, cf[k]);
        var h = self.hist.length, few = self.keys.length <= 2;
        if (h && self.hist[h - 1] === k) w *= few ? 0.5 : 0.15;
        else if (h > 1 && self.hist[h - 2] === k) w *= 0.6;
        self.rev.forEach(function (x) { if (x.k === k && x.at <= self.q) w *= 3; });
        return w;
      });
    };
    Picker.prototype.next = function (T, now) {
      var k = wpick(this.keys, this.weights(T, now), this.r);
      this.hist.push(k);
      if (this.hist.length > 8) this.hist.shift();
      this.rev = this.rev.filter(function (x) { return x.k !== k || x.at > this.q; }, this);
      this.q++;
      return k;
    };
    Picker.prototype.missed = function (asked, given) {
      if (this.keys.indexOf(asked) >= 0) this.rev.push({ k: asked, at: this.q + 2 });
      if (given && given !== asked && this.keys.indexOf(given) >= 0) this.rev.push({ k: given, at: this.q + 4 });
    };

    // ---- progress: per-device grow-only counters --------------------------------------------
    var DEV_RE = /^[a-z0-9]{4,16}$/, ITEM_RE = /^[a-z]{2}:[A-Za-z0-9°+#\-]{1,8}$/, DAY_RE = /^\d{4}-\d{2}-\d{2}$/, SK_RE = /^[a-z]{2}$/;
    var DAY_KEEP = 400, MAX_DEVS = 24;
    function emptyData() { return { v: 1, r: 0, dev: {} }; }
    function emptyDev(e) { return { e: e || 0, i: {}, x: {}, d: {}, p: {}, b: 0, s: 0, u: 0 }; }
    function normDev(o) {
      var d = emptyDev(isObj(o) ? nnInt(o.e) : 0);
      if (!isObj(o)) return d;
      if (isObj(o.i)) Object.keys(o.i).forEach(function (k) {
        var a = o.i[k];
        if (!ITEM_RE.test(k) || !Array.isArray(a)) return;
        var n = nnInt(a[0]);
        if (!n) return;
        d.i[k] = [n, Math.min(n, nnInt(a[1])), nnInt(a[2]), nnInt(a[3]), Math.min(n, nnInt(a[4]))];
      });
      if (isObj(o.x)) Object.keys(o.x).forEach(function (sk) {
        if (!SK_RE.test(sk) || !isObj(o.x[sk])) return;
        Object.keys(o.x[sk]).forEach(function (pr) {
          var n = nnInt(o.x[sk][pr]);
          if (n && /^[^>]{1,8}>[^>]{1,8}$/.test(pr)) (d.x[sk] || (d.x[sk] = {}))[pr] = n;
        });
      });
      if (isObj(o.d)) Object.keys(o.d).forEach(function (k) { var n = nnInt(o.d[k]); if (n && DAY_RE.test(k)) d.d[k] = n; });
      if (isObj(o.p)) Object.keys(o.p).forEach(function (sk) {
        if (!SK_RE.test(sk) || !isObj(o.p[sk])) return;
        Object.keys(o.p[sk]).forEach(function (l) { var n = nnInt(o.p[sk][l]); if (n && /^\d{1,2}$/.test(l)) (d.p[sk] || (d.p[sk] = {}))[l] = n; });
      });
      d.b = nnInt(o.b); d.s = nnInt(o.s); d.u = nnInt(o.u);
      return d;
    }
    function normData(raw) {
      var d = emptyData();
      if (!isObj(raw)) return d;
      d.r = nnInt(raw.r);
      if (isObj(raw.dev)) {
        var ids = Object.keys(raw.dev).filter(function (id) { return DEV_RE.test(id); });
        ids.forEach(function (id) { var e = normDev(raw.dev[id]); if (e.e >= d.r) d.dev[id] = e; });
        capDevs(d);
      }
      return d;
    }
    function capDevs(d) {
      var ids = Object.keys(d.dev);
      if (ids.length <= MAX_DEVS) return;
      ids.sort(function (a, b) { return d.dev[b].u - d.dev[a].u; }).slice(MAX_DEVS).forEach(function (id) { delete d.dev[id]; });
    }
    function maxInto(dst, src) { Object.keys(src).forEach(function (k) { if (!(dst[k] >= src[k])) dst[k] = src[k]; }); }
    function mergeDev(x, y) {
      var o = emptyDev(Math.max(x.e, y.e));
      Object.keys(x.i).concat(Object.keys(y.i)).forEach(function (k) {
        if (o.i[k]) return;
        var a = x.i[k], b = y.i[k];
        if (!a || !b) { o.i[k] = (a || b).slice(); return; }
        var run = a[0] > b[0] ? a[4] : b[0] > a[0] ? b[4] : Math.max(a[4], b[4]);
        o.i[k] = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3]), run];
      });
      [x, y].forEach(function (s) {
        Object.keys(s.x).forEach(function (sk) { maxInto(o.x[sk] || (o.x[sk] = {}), s.x[sk]); });
        Object.keys(s.p).forEach(function (sk) { maxInto(o.p[sk] || (o.p[sk] = {}), s.p[sk]); });
        maxInto(o.d, s.d);
        o.b = Math.max(o.b, s.b); o.s = Math.max(o.s, s.s); o.u = Math.max(o.u, s.u);
      });
      return o;
    }
    function cloneDev(x) { return normDev(JSON.parse(JSON.stringify(x))); }
    function merge(a, b) {
      a = normData(a); b = normData(b);
      var out = emptyData();
      out.r = Math.max(a.r, b.r);
      uniq(Object.keys(a.dev).concat(Object.keys(b.dev))).forEach(function (id) {
        var x = a.dev[id], y = b.dev[id];
        if (x && x.e < out.r) x = null;
        if (y && y.e < out.r) y = null;
        if (x || y) out.dev[id] = x && y ? mergeDev(x, y) : cloneDev(x || y);
      });
      capDevs(out);
      return out;
    }
    function same(a, b) { return JSON.stringify(canon(a)) === JSON.stringify(canon(b)); }
    function canon(v) {
      if (Array.isArray(v)) return v.map(canon);
      if (!isObj(v)) return v;
      var o = {};
      Object.keys(v).sort().forEach(function (k) { o[k] = canon(v[k]); });
      return o;
    }
    function ensureDev(data, dev) {
      var D = data.dev[dev];
      if (!D || D.e < data.r) D = data.dev[dev] = emptyDev(data.r);
      return D;
    }
    function dayKey(date) {
      var d = date || new Date(), m = d.getMonth() + 1, dd = d.getDate();
      return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
    }
    function dayMs(k) { var m = DAY_RE.test(k) ? k.split('-') : null; return m ? Date.UTC(+m[0], +m[1] - 1, +m[2]) : NaN; }
    function addDays(k, n) {
      var d = new Date(dayMs(k) + n * 864e5), m = d.getUTCMonth() + 1, dd = d.getUTCDate();
      return d.getUTCFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
    }
    // One answered question. rec: { items: [{ k, ok, ms }], conf: [[a, b]], day, now (s), run }
    function record(data, dev, rec) {
      var D = ensureDev(data, dev), mins = Math.floor((rec.now || 0) / 60);
      (rec.items || []).forEach(function (it) {
        if (!ITEM_RE.test(it.k)) return;
        var a = D.i[it.k] || (D.i[it.k] = [0, 0, 0, 0, 0]);
        a[0]++;
        if (it.ok) { a[1]++; a[4]++; } else a[4] = 0;
        a[2] += Math.round(clamp(+it.ms || 0, 0, 60000) / 100);
        a[3] = Math.max(a[3], mins);
      });
      (rec.conf || []).forEach(function (p) {
        var sk = p[0].slice(0, 2), key = p[0].slice(3) + '>' + p[1].slice(3);
        if (!SK_RE.test(sk) || p[1].slice(0, 2) !== sk) return;
        var X = D.x[sk] || (D.x[sk] = {});
        X[key] = (X[key] || 0) + 1;
      });
      if (DAY_RE.test(rec.day)) {
        D.d[rec.day] = (D.d[rec.day] || 0) + 1;
        var cut = addDays(rec.day, -DAY_KEEP);
        Object.keys(D.d).forEach(function (k) { if (k < cut) delete D.d[k]; });
      }
      if (rec.run > D.b) D.b = rec.run | 0;
      D.u = Math.max(D.u, nnInt(rec.now));
      return data;
    }
    var PASS_MIN = 8, PASS_ACC = 0.8;
    function passes(right, total) { return total >= PASS_MIN && right / total >= PASS_ACC - 1e-9; }
    function recordSession(data, dev, skill, level, right, total, now) {
      var D = ensureDev(data, dev);
      D.s++;
      D.u = Math.max(D.u, nnInt(now));
      var passed = typeof level === 'number' && level > 0 && passes(right, total);
      if (passed) { var p = D.p[skill] || (D.p[skill] = {}); p[level] = (p[level] || 0) + 1; }
      return passed;
    }
    function reset(data, now) { var d = emptyData(); d.r = Math.max(nnInt(now), (data && data.r) || 0); return d; }
    // Sums over devices. → { i: { k: { n, c, t, last, run } }, x, d, p, b, s }
    function totals(data) {
      var T = { i: {}, x: {}, d: {}, p: {}, b: 0, s: 0 };
      Object.keys(data.dev).forEach(function (id) {
        var D = data.dev[id];
        Object.keys(D.i).forEach(function (k) {
          var a = D.i[k], t = T.i[k] || (T.i[k] = { n: 0, c: 0, t: 0, last: 0, run: 0 });
          t.n += a[0]; t.c += a[1]; t.t += a[2];
          if (a[3] >= t.last) { t.last = a[3]; t.run = a[4]; }
        });
        Object.keys(D.x).forEach(function (sk) {
          var X = T.x[sk] || (T.x[sk] = {});
          Object.keys(D.x[sk]).forEach(function (pr) { X[pr] = (X[pr] || 0) + D.x[sk][pr]; });
        });
        Object.keys(D.d).forEach(function (k) { T.d[k] = (T.d[k] || 0) + D.d[k]; });
        Object.keys(D.p).forEach(function (sk) {
          var P = T.p[sk] || (T.p[sk] = {});
          Object.keys(D.p[sk]).forEach(function (l) { P[l] = (P[l] || 0) + D.p[sk][l]; });
        });
        T.b = Math.max(T.b, D.b); T.s += D.s;
      });
      return T;
    }
    function skillTotals(T, skill) {
      var n = 0, c = 0, t = 0;
      Object.keys(T.i).forEach(function (k) { if (k.slice(0, 2) === skill) { n += T.i[k].n; c += T.i[k].c; t += T.i[k].t; } });
      return { n: n, c: c, t: t };
    }
    // The highest level open: 1, or one past the highest level ever passed.
    function unlocked(T, skill) {
      var p = (T.p && T.p[skill]) || {}, n = LEVELS[skill] ? LEVELS[skill].length : 1, top = 0;
      Object.keys(p).forEach(function (l) { if (p[l] > 0) top = Math.max(top, +l); });
      return clamp(top + 1, 1, n);
    }
    function streak(days, today) {
      var cur = 0, k = days[today] ? today : addDays(today, -1);
      while (days[k] > 0) { cur++; k = addDays(k, -1); }
      var best = 0, run = 0, prev = null;
      Object.keys(days).filter(function (x) { return days[x] > 0; }).sort().forEach(function (x) {
        run = prev && addDays(prev, 1) === x ? run + 1 : 1;
        prev = x;
        if (run > best) best = run;
      });
      return { cur: cur, best: Math.max(best, cur), today: days[today] || 0 };
    }
    function daySeries(days, today, n) {
      var out = [];
      for (var i = n - 1; i >= 0; i--) { var k = addDays(today, -i); out.push({ k: k, n: days[k] || 0 }); }
      return out;
    }
    // The confusion matrix of a skill: rows asked, columns answered (right answers on
    // the diagonal). → { keys: [...], m: { asked: { answered: n } }, max }
    function confusionMatrix(T, skill) {
      var keys = skillItems(skill).filter(function (k) { return T.i[k] && T.i[k].n; }), m = {}, max = 0, X = T.x[skill] || {};
      keys.forEach(function (k) { m[k] = {}; m[k][k] = T.i[k].c; max = Math.max(max, T.i[k].c); });
      Object.keys(X).forEach(function (pr) {
        var p = pr.split('>'), a = skill + ':' + p[0], b = skill + ':' + p[1];
        if (!m[a]) return;
        if (keys.indexOf(b) < 0) { keys.push(b); m[b] = m[b] || {}; }
        m[a][b] = (m[a][b] || 0) + X[pr];
        max = Math.max(max, m[a][b]);
      });
      var order = skillItems(skill);
      keys.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
      return { keys: keys, m: m, max: max };
    }
    function topConfusions(T, skill, n) {
      var X = T.x[skill] || {};
      return Object.keys(X).map(function (pr) { var p = pr.split('>'); return { a: skill + ':' + p[0], b: skill + ':' + p[1], n: X[pr] }; })
        .sort(function (x, y) { return y.n - x.n; }).slice(0, n || 5);
    }

    // ---- pitch detection (YIN) ---------------------------------------------------------------
    // buf: Float32Array of samples, sr: sample rate. → { hz, p (clarity 0–1), rms } or null
    // when the frame is quiet or unpitched. Cumulative-mean-normalized difference, the
    // first dip under the threshold, then a parabola through its neighbors.
    function yin(buf, sr, o) {
      o = o || {};
      var N = buf.length, minHz = o.minHz || 60, maxHz = o.maxHz || 1200, th = o.threshold || 0.12, i, tau;
      var tauMax = Math.min(Math.floor(sr / minHz), Math.floor(N / 2)), tauMin = Math.max(2, Math.floor(sr / maxHz));
      var rms = 0;
      for (i = 0; i < N; i++) rms += buf[i] * buf[i];
      rms = Math.sqrt(rms / N);
      if (rms < (o.minRms || 0.008) || tauMax <= tauMin + 2) return null;
      var W = N - tauMax, d = new Float64Array(tauMax + 2), cm = new Float64Array(tauMax + 2), run = 0;
      for (tau = 1; tau <= tauMax + 1 && tau < N - W + 1; tau++) {
        var s = 0;
        for (i = 0; i < W; i++) { var x = buf[i] - buf[i + tau]; s += x * x; }
        d[tau] = s;
      }
      cm[0] = 1;
      for (tau = 1; tau <= tauMax; tau++) { run += d[tau]; cm[tau] = run > 0 ? d[tau] * tau / run : 1; }
      var best = -1;
      for (tau = tauMin; tau < tauMax; tau++) {
        if (cm[tau] < th) { while (tau + 1 < tauMax && cm[tau + 1] < cm[tau]) tau++; best = tau; break; }
      }
      if (best < 0) {
        var mv = Infinity;
        for (tau = tauMin; tau < tauMax; tau++) if (cm[tau] < mv) { mv = cm[tau]; best = tau; }
        if (!(mv < (o.maxAperiodic || 0.35))) return null;
      }
      // Refine: noise makes the dip's floor ragged, so take the lowest raw difference
      // in the dip (up to 8% past where it was found) over the longest window the buffer
      // allows, then a parabola through it and its neighbors.
      var lo = Math.max(tauMin, Math.floor(best * 0.97)), hi = Math.min(tauMax, Math.ceil(best * 1.08)), W2 = N - hi - 2;
      var raw = function (tt) { var s2 = 0; for (var j = 0; j < W2; j++) { var y = buf[j] - buf[j + tt]; s2 += y * y; } return s2; };
      var t0 = best, dv = Infinity, cache = {};
      for (tau = lo; tau <= hi; tau++) { cache[tau] = raw(tau); if (cache[tau] < dv) { dv = cache[tau]; t0 = tau; } }
      var dA = cache[t0 - 1] != null ? cache[t0 - 1] : raw(t0 - 1), dC = cache[t0 + 1] != null ? cache[t0 + 1] : raw(t0 + 1);
      var den = dA - 2 * dv + dC, shift = 0;
      if (den > 0) shift = clamp(0.5 * (dA - dC) / den, -0.5, 0.5);
      return { hz: sr / (t0 + shift), p: clamp(1 - cm[t0], 0, 1), rms: rms };
    }
    // Hz → { midi (nearest), cents off it, name } at a reference A4.
    function pitchInfo(hz, a4) {
      var mf = midiOfHz(hz, a4), m = Math.round(mf);
      return { midi: m, cents: Math.round((mf - m) * 1000) / 10, name: PM_NOTE[pc(m)] + (Math.floor(m / 12) - 1) };
    }
    function centsBetween(hz, target, a4) { return (midiOfHz(hz, a4) - target) * 100; }
    // Voice ranges (MIDI) for pitch match targets.
    var VOICES = [
      { id: 'low', name: 'Low voice', lo: 43, hi: 60 },
      { id: 'mid', name: 'Middle voice', lo: 50, hi: 67 },
      { id: 'high', name: 'High voice', lo: 57, hi: 74 },
      { id: 'inst', name: 'Instrument', lo: 48, hi: 79 }
    ];

    return {
      rng: rng, clamp: clamp, pc: pc, pick: pick, wpick: wpick,
      note: note, midi: midi, pname: pname, nname: nname, parse: parse, freq: freq, midiOfHz: midiOfHz, spellings: spellings, bestSpelling: bestSpelling, atMidi: atMidi,
      IVS: IVS, transpose: transpose, transposeDown: transposeDown, between: between, ordinal: ordinal,
      CHORDS: CHORDS, CHORD: CHORD, INV_NAMES: INV_NAMES, INV_SHORT: INV_SHORT, chordTones: chordTones, chordSize: chordSize, invert: invert, spread: spread,
      chordSig: chordSig, sameSound: sameSound, chordSymbol: chordSymbol, figure: figure, identify: identify,
      SCALES: SCALES, SCALE: SCALE, scaleTones: scaleTones, scaleRun: scaleRun,
      keyTonic: keyTonic, keyName: keyName, DEG: DEG, SOLF: SOLF, MAJOR_DEG: MAJOR_DEG, MINOR_DEG: MINOR_DEG, degNote: degNote,
      NUMS: NUMS, NUM: NUM, numChord: numChord, NEXT: NEXT, TPL: TPL, tonicNum: tonicNum, genProgression: genProgression,
      leadVoices: leadVoices, voiceNumerals: voiceNumerals, cadenceNums: cadenceNums, genMelody: genMelody,
      SKILLS: SKILLS, SKILL: SKILL, LEVELS: LEVELS, levelCfg: levelCfg, normCfg: normCfg, cfgSummary: cfgSummary, itemsFor: itemsFor,
      itemLabel: itemLabel, itemName: itemName, skillItems: skillItems, LEN_PRESETS: LEN_PRESETS, TOLS: TOLS, ALL12: ALL12, ALL24: ALL24, ALLDEG: ALLDEG, lenText: lenText,
      makeQuestion: makeQuestion, variant: variant, check: check, describe: describe,
      render: render, renderRef: renderRef, activePart: activePart, chain: chain, ROLL: ROLL,
      TIMBRES: TIMBRES, TIMBRE: TIMBRE, noteStop: noteStop, takeEnd: takeEnd, pianoTaus: pianoTaus, pianoEnv: pianoEnv,
      itemWeight: itemWeight, confusionByItem: confusionByItem, Picker: Picker, BOX_MIN: BOX_MIN,
      emptyData: emptyData, normData: normData, merge: merge, same: same, record: record, recordSession: recordSession, passes: passes,
      PASS_MIN: PASS_MIN, PASS_ACC: PASS_ACC, reset: reset, totals: totals, skillTotals: skillTotals, unlocked: unlocked, streak: streak,
      daySeries: daySeries, dayKey: dayKey, addDays: addDays, confusionMatrix: confusionMatrix, topConfusions: topConfusions, ensureDev: ensureDev,
      yin: yin, pitchInfo: pitchInfo, centsBetween: centsBetween, VOICES: VOICES, PM_NOTE: PM_NOTE
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Widget (browser only)
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('eartrainer.css');
  var BASE = (Cade.baseURL && Cade.baseURL()) || './txt/widgets/eartrainer/';

  var PANEL_ID = 'eartrainer-panel', NAME = 'Ear Trainer', TITLE = '👂 Ear Trainer';
  var K_PREFS = 'cade-eartrainer-prefs', K_SHADOW = 'cade-eartrainer-shadow', K_DEV = 'cade-eartrainer-dev';
  var AC = window.AudioContext || window.webkitAudioContext;
  var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  var NAV = window.navigator || {};
  var IS_IOS = /iP(hone|ad|od)/.test(NAV.userAgent || '') || (NAV.platform === 'MacIntel' && NAV.maxTouchPoints > 1);
  var IDLE_MS = 60000, LEAD = 0.05, HOLD_MS = 700, PM_TIMEOUT = 30000;
  var KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
  var KEY_LABEL = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
  var clamp = Model.clamp;

  var P = null;          // panel state (only while open)
  var A = null;          // audio: { ac, E }
  var D = null;          // data: { dev, blob, data, T, saveT }
  var SILENT_URL = null;

  // ---- small helpers ---------------------------------------------------------------
  function noop() {}
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1900); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function W() { return (P && P.el.ownerDocument && P.el.ownerDocument.defaultView) || window; }
  function hidden() { return document.hidden && (!P || P.el.ownerDocument === document); }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function nowSec() { return Math.floor(Date.now() / 1000); }
  function nowMin() { return Math.floor(Date.now() / 60000); }
  function today() { return Model.dayKey(new Date()); }
  function plural(n, w, ws) { return n + ' ' + (n === 1 ? w : (ws || w + 's')); }
  function pct(c, n) { return n ? Math.round(c / n * 100) : 0; }
  function secs(tenths, n) { if (!n) return '–'; var s = tenths / n / 10; return (s < 10 ? s.toFixed(1) : Math.round(s)) + ' s'; }
  function q1(sel) { return P ? P.root.querySelector(sel) : null; }
  function finePointer() { return !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches); }
  function seed() { return (Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0; }
  function skillName(sk) { return Model.SKILL[sk] ? Model.SKILL[sk].name : sk; }

  var SVG = function (body, cls) { return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>'; };
  var ICO = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L9.7 5.1a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>',
    stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/></svg>',
    replay: SVG('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v3.8h3.8"/>'),
    stats: SVG('<path d="M5 19V11M10 19V6M15 19v-5M20 19V9"/>'),
    hint: SVG('<path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H18v14H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H18v-3"/><path d="M9 8h5"/>'),
    gear: SVG('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
    back: SVG('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
    undo: SVG('<path d="M9 7 4.5 11.5 9 16"/><path d="M4.5 11.5H14a5 5 0 0 1 0 10h-2"/>'),
    mic: SVG('<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>'),
    lock: SVG('<rect x="5.5" y="10.5" width="13" height="9" rx="1.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'),
    check: SVG('<path d="m5.5 12.5 4 4 9-9"/>'),
    ear: SVG('<path d="M7 15.5c0 2.5 1.6 4.5 3.8 4.5 2 0 2.6-1.6 3.2-3 .7-1.6 3-2.6 3-6.5a5.5 5.5 0 0 0-11 0"/><path d="M10 10.5a2 2 0 0 1 4 0c0 1.3-1.5 1.5-1.5 3"/>')
  };
  var SK_ICO = {
    iv: SVG('<circle cx="7" cy="16.5" r="2.3"/><circle cx="17" cy="7.5" r="2.3"/><path d="M9 15 15 9"/>'),
    ch: SVG('<circle cx="12" cy="6" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="18" r="2.2"/>'),
    sc: SVG('<path d="M3.5 19.5h4v-4h4.5v-4h4.5v-4h4"/>'),
    pr: SVG('<path d="M5 18V9M10 18V6M15 18v-7M20 18V6"/><path d="M3.5 20.5h18"/>'),
    md: SVG('<path d="M4 15.5 9 9l5 5 6-7"/><circle cx="4" cy="15.5" r="1.4" fill="currentColor"/><circle cx="9" cy="9" r="1.4" fill="currentColor"/><circle cx="14" cy="14" r="1.4" fill="currentColor"/><circle cx="20" cy="7" r="1.4" fill="currentColor"/>'),
    dg: SVG('<path d="M5 20h14M5 15.5h14M5 11h14M5 6.5h14"/><circle cx="14" cy="11" r="2" fill="currentColor"/>'),
    pm: SVG('<path d="M12 4v16M8 8v8M16 8v8M4 11v2M20 11v2"/>')
  };

  var SHORT = { iv: 'Intervals', ch: 'Chords', sc: 'Scales', pr: 'Numerals', md: 'Melody', dg: 'Degrees', pm: 'Pitch' };

  // ---- preferences (this device) -------------------------------------------------------
  function defPrefs() { return { timbre: 'piano', vol: 0.8, bpm: 90, len: 10, auto: true, solf: false, mdIn: 'deg', voice: 'mid', keys: true, lvl: {}, custom: {}, st: 'iv' }; }
  function loadPrefs() {
    var p = defPrefs(), o = null;
    try { o = JSON.parse(Cade.store.get(K_PREFS) || 'null'); } catch (e) {}
    if (!o || typeof o !== 'object') return p;
    if (Model.TIMBRE[o.timbre]) p.timbre = o.timbre;
    if (typeof o.vol === 'number') p.vol = clamp(o.vol, 0, 1);
    if (typeof o.bpm === 'number') p.bpm = clamp(Math.round(o.bpm), 50, 160);
    if ([5, 10, 20, 30].indexOf(o.len) >= 0) p.len = o.len;
    ['auto', 'solf', 'keys'].forEach(function (k) { if (typeof o[k] === 'boolean') p[k] = o[k]; });
    if (o.mdIn === 'kbd' || o.mdIn === 'deg') p.mdIn = o.mdIn;
    if (Model.VOICES.some(function (v) { return v.id === o.voice; })) p.voice = o.voice;
    if (Model.SKILL[o.st]) p.st = o.st;
    Model.SKILLS.forEach(function (s) {
      if (o.lvl && typeof o.lvl[s.id] === 'number') p.lvl[s.id] = clamp(Math.round(o.lvl[s.id]), 0, Model.LEVELS[s.id].length);
      if (o.custom && o.custom[s.id]) p.custom[s.id] = Model.normCfg(s.id, o.custom[s.id]);
    });
    return p;
  }
  function savePrefs() {
    if (!P) return;
    clearTimeout(P.prefT);
    var pr = P.prefs;
    P.prefT = setTimeout(function () { try { Cade.store.set(K_PREFS, JSON.stringify(pr)); } catch (e) {} }, 300);
  }
  function flushPrefs() { if (P) { clearTimeout(P.prefT); try { Cade.store.set(K_PREFS, JSON.stringify(P.prefs)); } catch (e) {} } }

  // ---- progress data: the synced blob, a local shadow ----------------------------------------
  function loadData() {
    if (D) return;
    var dev = null;
    try { dev = Cade.store.get(K_DEV); } catch (e) {}
    if (!dev || !/^[a-z0-9]{4,16}$/.test(dev)) {
      dev = (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).replace(/[^a-z0-9]/g, '').slice(-12);
      try { Cade.store.set(K_DEV, dev); } catch (e) {}
    }
    D = { dev: dev, blob: null, data: null, T: null, saveT: 0 };
    try { if (Cade.syncedBlob) D.blob = Cade.syncedBlob('eartrainer', { onChange: onRemote }); } catch (e) { D.blob = null; }
    var cur = Model.normData(D.blob ? D.blob.get() : null), shadow = null;
    try { shadow = JSON.parse(Cade.store.get(K_SHADOW) || 'null'); } catch (e) {}
    D.data = shadow ? Model.merge(Model.normData(shadow), cur) : cur;
    D.T = Model.totals(D.data);
    if (shadow && !Model.same(D.data, cur)) persistNow();
  }
  // A newer copy from another device: merge ours in (max per device counter) and
  // push back only if ours added something.
  function onRemote(raw) {
    if (!D) return;
    var remote = Model.normData(raw);
    D.data = Model.merge(D.data, remote);
    D.T = Model.totals(D.data);
    if (!Model.same(D.data, remote)) persistSoon(); else saveShadow();
    if (P && !P.sheet && (P.view === 'home' || P.view === 'stats') && !isMin() && !hidden()) render();
  }
  function saveShadow() { try { Cade.store.set(K_SHADOW, JSON.stringify(D.data)); } catch (e) {} }
  function persistNow() {
    if (!D) return;
    clearTimeout(D.saveT); D.saveT = 0;
    if (D.blob) { try { D.blob.set(D.data); } catch (e) {} }
    saveShadow();
  }
  function persistSoon() { if (!D) return; clearTimeout(D.saveT); D.saveT = setTimeout(persistNow, 1500); }
  function flushData() { if (D && D.saveT) persistNow(); }

  // ---- levels and setups -------------------------------------------------------------------------
  function unlockedLvl(sk) { return Model.unlocked(D.T, sk); }
  function curLevel(sk) {
    var u = unlockedLvl(sk), l = P.prefs.lvl[sk];
    if (l === 0) return 0;
    return l >= 1 ? Math.min(l, u) : u;
  }
  function customCfg(sk) { return P.prefs.custom[sk] ? Model.normCfg(sk, P.prefs.custom[sk]) : Model.levelCfg(sk, Math.max(1, curLevel(sk) || unlockedLvl(sk))); }
  function curCfg(sk) { var l = curLevel(sk); return l ? Model.levelCfg(sk, l) : customCfg(sk); }
  function levelTitle(sk, l) { return l ? Model.LEVELS[sk][l - 1][0] : 'Your own setup'; }
  function passesOf(sk, l) { var p = D.T.p[sk]; return p && p[l] ? p[l] : 0; }

  // =========================================================================
  // Audio engine. Takes (ac, destination) so the same code plays live and renders
  // in an OfflineAudioContext. A "take" is one playback on its own bus: stopping it
  // fades that bus, so a cut-off never clicks.
  // =========================================================================
  function softCurve() {
    var n = 2048, c = new Float32Array(n), knee = 0.6, room = 0.38;
    for (var i = 0; i < n; i++) {
      var x = i / (n - 1) * 2 - 1, a = Math.abs(x);
      c[i] = (a <= knee ? a : knee + room * Math.tanh((a - knee) / room)) * (x < 0 ? -1 : 1);
    }
    return c;
  }
  // A small, warm room: a short pre-delay, then decorrelated noise per channel that
  // darkens and fades; normalized to unit energy so the send level means something.
  function roomImpulse(ac, secs) {
    var sr = ac.sampleRate, n = Math.floor(sr * secs), pre = Math.floor(sr * 0.012), b = ac.createBuffer(2, n, sr);
    for (var ch = 0; ch < 2; ch++) {
      var d = b.getChannelData(ch), r = Model.rng(23 + ch * 977), lp = 0, en = 0, i;
      for (i = pre; i < n; i++) {
        var f = (i - pre) / (n - pre), c = 0.2 + 0.72 * f;
        lp = c * lp + (1 - c) * (r() * 2 - 1);
        d[i] = lp * Math.exp(-5.8 * f) * Math.min(1, (i - pre) / (sr * 0.004));
        en += d[i] * d[i];
      }
      var k = en > 0 ? 1 / Math.sqrt(en) : 0;
      for (i = pre; i < n; i++) d[i] *= k;
    }
    return b;
  }
  // Periodic waves: the piano's partials (a hammer-position comb: weaker partials near
  // every 7.5th), and a soft organ's few flute-like harmonics.
  function partials(kind, reg) {
    var real, imag, i;
    if (kind === 'piano') {
      var H = [36, 20, 9][reg];
      imag = new Float32Array(H + 1); real = new Float32Array(H + 1);
      for (i = 1; i <= H; i++) imag[i] = Math.pow(i, -1.2) * (0.28 + 0.72 * Math.abs(Math.sin(Math.PI * i / 7.5))) * (i === 2 ? 1.2 : 1);
    } else {
      var h = [0, 1, 0.38, 0.17, 0.08, 0.02, 0.035];
      imag = new Float32Array(h); real = new Float32Array(h.length);
    }
    return { real: real, imag: imag };
  }
  function makeEngine(ac, dest, vol) {
    var E = { ac: ac, waves: {} };
    var nb = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.3), ac.sampleRate), nd = nb.getChannelData(0), r = Model.rng(5);
    for (var i = 0; i < nd.length; i++) nd[i] = r() * 2 - 1;
    E.noise = nb;
    E.master = ac.createGain(); E.master.gain.value = vol == null ? 0.8 : vol;
    E.dry = ac.createGain(); E.send = ac.createGain(); E.send.gain.value = 0.22;
    E.conv = ac.createConvolver(); E.conv.normalize = false; E.conv.buffer = roomImpulse(ac, 1.7);
    E.dry.connect(E.master); E.send.connect(E.conv); E.conv.connect(E.master);
    E.shaper = ac.createWaveShaper(); E.shaper.curve = softCurve();
    E.master.connect(E.shaper); E.shaper.connect(dest);
    return E;
  }
  function wave(E, key, make) {
    if (!E.waves[key]) { var c = make(); E.waves[key] = E.ac.createPeriodicWave(c.real, c.imag); }
    return E.waves[key];
  }
  function newTake(E) {
    var g = E.ac.createGain();
    g.connect(E.dry); g.connect(E.send);
    return { g: g, srcs: [], done: false };
  }
  function stopTake(E, tk) {
    if (!tk || tk.done) return;
    tk.done = true;
    var t = E.ac.currentTime, gg = tk.g.gain;
    try { gg.cancelScheduledValues(t); gg.setValueAtTime(gg.value, t); gg.setTargetAtTime(0, t, 0.015); } catch (e) {}
    tk.srcs.forEach(function (s) { try { s.stop(t + 0.12); } catch (e) {} });
    setTimeout(function () { try { tk.g.disconnect(); } catch (e) {} }, 400);
  }
  function velGain(v) { return 0.1 + 0.9 * Math.pow(clamp(v, 0, 1), 1.5); }
  // One note: the timbre's sources and envelope into `out`, whose gain is the release
  // (held at 1 until t + d, then an exponential fade), then the take's bus.
  function playNote(E, tk, timbre, m, v, t, d) {
    var ac = E.ac, f = Model.freq(m), tm = Model.TIMBRE[timbre] || Model.TIMBRE.piano, stopAt = t + Model.noteStop(tm.id, d);
    var out = ac.createGain(), srcs = [], nodes = [out], amp = velGain(v), k = Math.pow(2, -(m - 60) / 24);
    function osc(type, fr) { var o = ac.createOscillator(); if (type) o.type = type; o.frequency.value = fr; srcs.push(o); return o; }
    function gain(val) { var g = ac.createGain(); g.gain.value = val == null ? 1 : val; nodes.push(g); return g; }
    out.gain.setValueAtTime(1, t); out.gain.setValueAtTime(1, t + d); out.gain.setTargetAtTime(0, t + d, tm.rel);
    out.connect(tk.g);
    if (tm.id === 'piano') {
      var reg = m < 48 ? 0 : m < 67 ? 1 : 2, w = wave(E, 'p' + reg, function () { return partials('piano', reg); });
      var lp = ac.createBiquadFilter(); nodes.push(lp);
      lp.type = 'lowpass'; lp.Q.value = 0.3;
      var bright = Math.min(15000, f * (5 + 18 * v) + 900 * v + 500), dark = Math.min(bright, Math.max(f * 2.6, 450));
      lp.frequency.setValueAtTime(bright, t); lp.frequency.setTargetAtTime(dark, t + 0.004, 0.2 + 0.55 * k);
      var tu = Model.pianoTaus(m), gA = gain(0), gB = gain(0), peak = 0.3 * amp;
      [[gA, 0.62, tu[0]], [gB, 0.38, tu[1]]].forEach(function (x) {
        var g = x[0].gain;
        g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak * x[1], t + 0.003); g.setTargetAtTime(0, t + 0.003, x[2]);
      });
      lp.connect(gA); lp.connect(gB); gA.connect(out); gB.connect(out);
      var det = 0.45 + (m % 5) * 0.18;
      [-det, det * 0.8].forEach(function (c) { var o = osc(null, f), g = gain(0.5); o.setPeriodicWave(w); o.detune.value = c; o.connect(g); g.connect(lp); });
      var nz = ac.createBufferSource(), bp = ac.createBiquadFilter(), hg = gain(0);
      nz.buffer = E.noise; bp.type = 'bandpass'; bp.frequency.value = Math.min(6500, 1100 + f * 1.6); bp.Q.value = 0.8; nodes.push(bp);
      hg.gain.setValueAtTime(0, t); hg.gain.linearRampToValueAtTime(0.012 + 0.1 * amp * v, t + 0.0015); hg.gain.setTargetAtTime(0, t + 0.0015, 0.006);
      nz.connect(bp); bp.connect(hg); hg.connect(out);
      srcs.push(nz);
    } else if (tm.id === 'epiano') {
      // FM: a 1:1 pair for the body (brightness follows velocity and fades) and a
      // high-ratio pair for the tine's bell-like strike.
      var c1 = osc('sine', f), m1 = osc('sine', f), mg = gain(0), env = gain(0);
      mg.gain.setValueAtTime(f * (0.5 + 1.8 * v), t); mg.gain.setTargetAtTime(f * 0.16, t, 0.28 + 0.3 * (1 - v));
      m1.connect(mg); mg.connect(c1.frequency);
      var ratio = Math.max(2, Math.min(13, Math.floor(14000 / f))), c2 = osc('sine', f), m2 = osc('sine', f * ratio), mg2 = gain(0), tg = gain(0);
      c2.detune.value = 2.5;
      mg2.gain.setValueAtTime(f * ratio * (0.07 + 0.2 * v), t); mg2.gain.setTargetAtTime(0, t, 0.02);
      tg.gain.setValueAtTime(0, t); tg.gain.linearRampToValueAtTime(0.2 + 0.25 * v, t + 0.002); tg.gain.setTargetAtTime(0, t + 0.002, 0.22);
      m2.connect(mg2); mg2.connect(c2.frequency); c2.connect(tg);
      var pk = 0.24 * amp, tau = 1.5 * k + 0.35;
      env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(pk, t + 0.003); env.gain.setTargetAtTime(0, t + 0.003, tau);
      c1.connect(env); tg.connect(env); env.connect(out);
    } else {
      // A soft organ: flute-like harmonics on two voices a few cents apart, a gentle
      // attack, a full sustain and a short release.
      var ow = wave(E, 'organ', function () { return partials('organ'); }), olp = ac.createBiquadFilter(), oe = gain(0);
      olp.type = 'lowpass'; olp.frequency.value = Math.min(9000, f * 9); olp.Q.value = 0.2; nodes.push(olp);
      [[0, 0.6], [2.4, 0.4]].forEach(function (x) { var o = osc(null, f), g = gain(x[1]); o.setPeriodicWave(ow); o.detune.value = x[0]; o.connect(g); g.connect(olp); });
      var op = 0.17 * amp;
      oe.gain.setValueAtTime(0, t); oe.gain.linearRampToValueAtTime(op, t + 0.014); oe.gain.setTargetAtTime(op * 0.82, t + 0.014, 1.2);
      olp.connect(oe); oe.connect(out);
    }
    srcs.forEach(function (s) { s.start(t); s.stop(stopAt); });
    tk.srcs.push.apply(tk.srcs, srcs);
    srcs[0].onended = function () { nodes.concat(srcs).forEach(function (n) { try { n.disconnect(); } catch (e) {} }); };
  }
  function scheduleRender(E, tk, R, timbre, at) {
    R.ev.forEach(function (e) { playNote(E, tk, timbre, e.m, e.v, at + e.t, e.d); });
  }
  // Offline render (tests, and a check that a question sounds): → Promise<AudioBuffer>
  function renderOffline(R, timbre, sr) {
    if (!OAC) return Promise.reject(new Error('no OfflineAudioContext'));
    sr = sr || 44100;
    var len = Model.takeEnd(R, timbre || 'piano') + 2, ac = new OAC(2, Math.ceil(len * sr), sr);
    var E = makeEngine(ac, ac.destination, 0.8), tk = newTake(E);
    scheduleRender(E, tk, R, timbre || 'piano', 0.02);
    return ac.startRendering();
  }

  // ---- the live context ----
  function ensureAudio() {
    if (!P) return null;
    if (!AC) { if (!P.noAudio) { P.noAudio = true; toast('This browser can’t play sound', 'error', 2600); } return null; }
    if (!A) {
      var ac;
      try { ac = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ac = new AC(); } catch (e2) { toast('Couldn’t start sound', 'error'); return null; } }
      A = { ac: ac, E: makeEngine(ac, ac.destination, P.prefs.vol * P.prefs.vol * 1.25) };
      try { var b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, ac.sampleRate); b.connect(ac.destination); b.start(0); } catch (e) {}   // iOS unlock
    }
    if (A.ac.state !== 'running') { try { var pr = A.ac.resume(); if (pr && pr.catch) pr.catch(noop); } catch (e) {} }
    playbackSession(true);
    armIdle();
    return A;
  }
  function setVolume(v) { if (A) { try { A.E.master.gain.setTargetAtTime(v * v * 1.25, A.ac.currentTime, 0.03); } catch (e) {} } }
  // Suspend after a minute of silence (battery); the next sound resumes it.
  function armIdle() {
    if (!P) return;
    clearTimeout(P.idleT);
    P.idleT = setTimeout(function () {
      if (!P || !A) return;
      if (P.tk || (P.mic && P.mic.state === 'on')) { armIdle(); return; }
      try { var pr = A.ac.suspend(); if (pr && pr.catch) pr.catch(noop); } catch (e) {}
      playbackSession(false);
    }, IDLE_MS);
  }
  function closeAudio() {
    if (!A) return;
    var a = A;
    A = null;
    try { var t = a.ac.currentTime; a.E.master.gain.cancelScheduledValues(t); a.E.master.gain.setTargetAtTime(0, t, 0.015); } catch (e) {}
    setTimeout(function () { try { a.ac.close(); } catch (e) {} }, 150);
  }
  // iOS: Web Audio follows the ring / silent switch. The Audio Session API (iOS 17+)
  // or a silent looping <audio> element switches the page to "playback".
  function silentWavUrl() {
    if (SILENT_URL) return SILENT_URL;
    var n = 4000, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), s = 'RIFF', i;
    var w = function (o, str) { for (var j = 0; j < str.length; j++) v.setUint8(o + j, str.charCodeAt(j)); };
    w(0, s); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    for (i = 0; i < n; i++) v.setInt16(44 + i * 2, 0, true);
    return (SILENT_URL = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
  }
  function playbackSession(on) {
    var s = NAV.audioSession;
    if (s) {
      try {
        if (on && s.type !== 'playback' && !(P && P.mic && P.mic.state === 'on')) { if (P && P.prevSession == null) P.prevSession = s.type || 'auto'; s.type = 'playback'; }
        if (!on && P && P.prevSession != null) { s.type = P.prevSession; P.prevSession = null; }
      } catch (e) {}
      return;
    }
    if (!IS_IOS || !P) return;
    if (on) {
      if (!P.silent) {
        var el = document.createElement('audio');
        el.setAttribute('x-webkit-airplay', 'deny'); el.setAttribute('playsinline', '');
        el.preload = 'auto'; el.loop = true; el.src = silentWavUrl();
        P.silent = el;
      }
      if (P.silent.paused) { try { var pr = P.silent.play(); if (pr && pr.catch) pr.catch(noop); } catch (e) {} }
    } else if (P.silent) { try { P.silent.pause(); } catch (e) {} }
  }

  // ---- playback: one take at a time, with a rAF that lights the part playing ----
  function play(R, kind) {
    var a = ensureAudio();
    if (!a || !R || !R.ev.length) return null;
    stopPlay();
    var at = a.ac.currentTime + LEAD, tk = newTake(a.E);
    scheduleRender(a.E, tk, R, P.prefs.timbre, at);
    tk.at = at; tk.R = R; tk.kind = kind; tk.end = at + R.len; tk.part = undefined;
    tk.quiet = at + Model.takeEnd(R, P.prefs.timbre);
    P.tk = tk;
    paintPlaying();
    startRaf();
    return tk;
  }
  function stopPlay() {
    if (!P || !P.tk) return;
    if (A) stopTake(A.E, P.tk);
    P.tk = null;
    paintPart(null);
    paintPlaying();
  }
  function startRaf() { if (P && !P.raf && !hidden() && !isMin()) { P.rafW = W(); P.raf = P.rafW.requestAnimationFrame(frame); } }
  function stopRaf() { if (P && P.raf) { try { P.rafW.cancelAnimationFrame(P.raf); } catch (e) {} P.raf = 0; } }
  function frame() {
    if (!P) return;
    P.raf = 0;
    var need = false;
    if (P.tk && A) {
      var tk = P.tk, t = A.ac.currentTime - tk.at;
      var part = Model.activePart(tk.R.marks, t, tk.R.len);
      if (part !== tk.part) { tk.part = part; paintPart(tk); }
      var btn = q1('.et-play');
      if (btn && tk.kind === 'q') btn.style.setProperty('--p', clamp(t / tk.R.len, 0, 1).toFixed(3));
      if (A.ac.currentTime >= tk.end) { P.tk = null; P.lastQuiet = tk.quiet; paintPart(null); paintPlaying(); }
      else need = true;
    }
    if (P.mic && P.mic.state === 'on') { if (P.view === 'practice' && P.sess && P.sess.q) micFrame(); need = true; }
    if (need) startRaf();
  }
  function paintPlaying() {
    if (!P) return;
    var playing = !!P.tk, btn = q1('.et-play');
    P.root.classList.toggle('et-playing', playing);
    if (btn) {
      btn.classList.toggle('on', playing && P.tk.kind === 'q');
      if (!playing || P.tk.kind !== 'q') btn.style.setProperty('--p', '0');
    }
  }
  function paintPart(tk) {
    if (!P) return;
    var on = P.root.querySelectorAll('.now');
    for (var i = 0; i < on.length; i++) on[i].classList.remove('now');
    if (!tk || tk.part == null) return;
    var el = null;
    if (tk.kind === 'q') el = tk.part < 0 ? q1('.et-ctx') : q1('.et-slot[data-i="' + tk.part + '"]');
    else if (tk.kind === 'cmp') el = q1(tk.part === 0 ? '[data-act="yours"]' : '[data-act="right"]');
    else if (tk.kind === 'yours' || tk.kind === 'right') el = q1('[data-act="' + tk.kind + '"]');
    else if (tk.kind === 'ref') el = q1('[data-act="ref"]');
    if (el) el.classList.add('now');
  }

  // =========================================================================
  // Sessions
  // =========================================================================
  function bpm() { return P.prefs.bpm; }
  function startSession() {
    var sk = P.skill, lvl = curLevel(sk), cfg = curCfg(sk);
    clearTimeout(P.autoT);
    P.sess = {
      skill: sk, lvl: lvl || null, cfg: cfg, n: P.prefs.len, i: 0, res: [], run: 0, best: 0,
      r: Model.rng(seed()), picker: new Model.Picker(Model.itemsFor(sk, cfg), Model.rng(seed())),
      q: null, R: null, phase: 'ask', entry: [], sel: { id: null, inv: null }, last: null, t0: 0, len: 0, pass: false, newLvl: 0
    };
    nextQuestion();
  }
  function endSession() { clearTimeout(P.autoT); stopPlay(); P.sess = null; }
  function nextQuestion() {
    var S = P.sess;
    clearTimeout(P.autoT);
    if (!S) return;
    if (S.i >= S.n) { finishSession(); return; }
    var focus = S.picker.next(D.T, nowMin()), q;
    if (S.skill === 'pm') q = pmQuestion(S, focus);
    else q = Model.makeQuestion(S.skill, S.cfg, S.r, focus);
    S.q = q; S.phase = 'ask'; S.entry = []; S.sel = { id: null, inv: null }; S.last = null;
    S.R = S.skill === 'pm' ? null : Model.render(q, { bpm: bpm() });
    S.len = S.R ? S.R.len * 1000 : 0;
    S.t0 = performance.now();
    S.pm = { inSince: 0, best: null, done: false };
    render();
    playQuestion();
  }
  function playQuestion() {
    var S = P.sess;
    if (!S || !S.q) return;
    if (S.skill === 'pm') { pmPlayTarget(); return; }
    if (P.tk && P.tk.kind === 'q') { stopPlay(); return; }   // the play button doubles as stop
    play(S.R, 'q');
  }
  function playRef() {
    var S = P.sess;
    if (!S || !S.q || S.skill === 'pm') return;
    play(Model.renderRef(S.q, { bpm: bpm() }), 'ref');
  }
  function answer(ans) {
    var S = P.sess;
    if (!S || S.phase !== 'ask') return;
    var q = S.q, res = Model.check(q, ans), ms = Math.max(0, performance.now() - S.t0 - S.len);
    finishQuestion(res, ans, ms);
  }
  function finishQuestion(res, ans, ms) {
    var S = P.sess, q = S.q;
    S.phase = 'done'; S.last = { ans: ans, res: res };
    S.res.push({ ok: res.ok, item: q.item, k: res.items.filter(function (x) { return !x.ok; }).map(function (x) { return x.k; }) });
    S.run = res.ok ? S.run + 1 : 0;
    if (S.run > S.best) S.best = S.run;
    S.i++;
    Model.record(D.data, D.dev, { items: res.items.map(function (x) { return { k: x.k, ok: x.ok, ms: ms }; }), conf: res.conf, day: today(), now: nowSec(), run: S.run });
    if (res.conf.length) res.conf.forEach(function (c) { S.picker.missed(c[0], c[1]); });
    else if (!res.ok) S.picker.missed(q.item);
    D.T = Model.totals(D.data);
    persistSoon();
    if (!res.ok) haptic(12);
    if (S.skill === 'pm') stopPlay();
    render();
    if (res.ok && P.prefs.auto) P.autoT = setTimeout(function () { if (P && P.sess === S && S.phase === 'done') nextQuestion(); }, S.skill === 'pm' ? 1100 : 900);
  }
  function giveUp() {
    var S = P.sess;
    if (!S || S.phase !== 'ask') return;
    if (S.skill === 'pm') { finishQuestion({ ok: false, parts: [false], items: [{ k: S.q.item, ok: false }], conf: [] }, null, PM_TIMEOUT); return; }
    var res = Model.check(S.q, null);
    res.ok = false;
    if (!res.items.length) res.items = [{ k: S.q.item, ok: false }];
    res.items.forEach(function (x) { x.ok = false; });
    res.conf = [];
    finishQuestion(res, null, Math.max(0, performance.now() - S.t0 - S.len));
  }
  function finishSession() {
    var S = P.sess, right = S.res.filter(function (x) { return x.ok; }).length, before = unlockedLvl(S.skill);
    S.pass = Model.recordSession(D.data, D.dev, S.skill, S.lvl, right, S.res.length, nowSec());
    D.T = Model.totals(D.data);
    var after = unlockedLvl(S.skill);
    S.newLvl = after > before ? after : 0;
    S.phase = 'sum';
    persistNow();
    stopPlay();
    if (S.skill === 'pm') micStop();
    render();
  }

  // ---- answer input ----
  function onAnswerTap(v, kind) {
    var S = P.sess;
    if (!S || S.phase !== 'ask') return;
    var q = S.q;
    switch (S.skill) {
      case 'iv': answer(+v); break;
      case 'sc': answer(v); break;
      case 'dg': answer(+v); break;
      case 'ch':
        if (kind === 'inv') S.sel.inv = +v; else S.sel.id = v;
        if (!q.ask && S.sel.id) { answer({ id: S.sel.id }); break; }
        if (S.sel.id && S.sel.inv != null) { answer({ id: S.sel.id, inv: S.sel.inv }); break; }
        paintPad();
        break;
      case 'pr': case 'md': {
        var need = (S.skill === 'pr' ? q.nums.length : q.offs.length) - q.given;
        if (S.entry.length >= need) return;
        S.entry.push(S.skill === 'pr' ? v : +v);
        previewEntry(v);
        if (S.entry.length >= need) answer(S.entry.map(function (x) { return S.skill === 'md' ? Model.pc(x) : x; }));
        else paintSlots();
        break;
      }
    }
  }
  // Tapping a numeral or a degree plays it, so you can check it against your memory.
  function previewEntry(v) {
    var S = P.sess, q = S.q, R = null, b = 60 / bpm();
    if (S.skill === 'pr') {
      var c = Model.voiceNumerals(q.key, [v])[0];
      if (c) R = { ev: c.ms.map(function (m, i) { return { t: i * Model.ROLL, d: 1.1 * b - i * Model.ROLL, m: m, v: 0.6, g: 0 }; }), len: 1.1 * b, marks: [] };
    } else {
      var off = +v, m = Model.midi(q.key.tonic) + off;
      R = { ev: [{ t: 0, d: 0.9 * b, m: m, v: 0.72, g: 0 }], len: 0.9 * b, marks: [] };
    }
    if (R) play(R, 'tap');
  }
  function undoEntry() {
    var S = P.sess;
    if (!S || S.phase !== 'ask') return;
    if (S.entry.length) { S.entry.pop(); paintSlots(); }
    else if (S.sel.id || S.sel.inv != null) { S.sel = { id: null, inv: null }; paintPad(); }
  }
  // "Hear the difference": the learner's answer and the right one, in the same setting.
  function renderYours() {
    var S = P.sess, a = S.last && S.last.ans;
    if (a == null || !S.q) return null;
    var full = a;
    if (S.skill === 'pr') full = S.q.nums.slice(0, S.q.given).concat(a);
    if (S.skill === 'md') full = S.q.offs.slice(0, S.q.given).concat(a.map(function (x, i) {
      var want = S.q.offs[S.q.given + i], d = Model.pc(x) - Model.pc(want == null ? 0 : want);    // nearest octave to the real note
      if (d > 6) d -= 12; if (d < -6) d += 12;
      return (want == null ? 0 : want) + d;
    }));
    var v = Model.variant(S.q, full);
    return v ? Model.render(v, { bpm: bpm() }) : null;
  }
  function hear(which) {
    var S = P.sess;
    if (!S || !S.last) return;
    var yours = renderYours(), right = S.R;
    if (which === 'yours' && yours) play(yours, 'yours');
    else if (which === 'right' && right) play(right, 'right');
    else if (which === 'cmp' && yours && right) play(Model.chain([yours, right], 0.8), 'cmp');
  }

  // ---- demos (theory sheet) ----
  function demo(k) {
    var sk = k.slice(0, 2), v = k.slice(3).split('@'), b = 60 / bpm(), C = Model.note(0, 0, 4), R = null;
    var key = { tonic: C, mode: v[1] === 'minor' ? 'minor' : 'major' }, forced = v[1];
    v = v[0];
    switch (sk) {
      case 'iv': { var iv = Model.IVS[+v]; if (iv) R = Model.render({ skill: 'iv', semis: iv.s, dir: 'asc', lo: C, hi: Model.transpose(C, iv.g, iv.s) }, { bpm: bpm() }); break; }
      case 'ch': {
        if (!Model.CHORD[v]) break;
        var t = Model.chordTones(Model.note(0, 0, 4), v), ms = t.map(Model.midi);
        var a = Model.render({ skill: 'ch', ms: ms, style: 'arp' }, { bpm: bpm() }), bl = Model.render({ skill: 'ch', ms: ms, style: 'block' }, { bpm: bpm() });
        R = Model.chain([a, bl], 0.2);
        break;
      }
      case 'sc': if (Model.SCALE[v]) R = Model.render({ skill: 'sc', tones: Model.scaleTones(C, v), dir: 'up' }, { bpm: bpm() }); break;
      case 'pr': {
        var mode = forced === 'minor' || !Model.NUM.major[v] ? 'minor' : 'major';
        var kk = { tonic: Model.note(0, 0, 4), mode: mode }, T = Model.tonicNum(mode);
        R = Model.render({ skill: 'pr', key: kk, nums: [T, v, T], cad: false }, { bpm: bpm() });
        break;
      }
      case 'dg': case 'md': R = Model.render({ skill: 'dg', key: key, deg: +v, off: +v }, { bpm: bpm() }); break;
      case 'ca': R = Model.renderRef({ skill: 'dg', key: { tonic: C, mode: v === 'minor' ? 'minor' : 'major' } }, { bpm: bpm() }); break;
      case 'pm': R = { ev: [{ t: 0, d: 1.6 * b, m: 60 + Model.pc(+v), v: 0.74, g: 0 }], len: 1.6 * b, marks: [] }; break;
    }
    if (R) play(R, 'demo');
  }

  // =========================================================================
  // Pitch match (microphone, only on request)
  // =========================================================================
  function voiceRange() { var v = Model.VOICES.filter(function (x) { return x.id === P.prefs.voice; })[0]; return v || Model.VOICES[1]; }
  function pmQuestion(S, focus) {
    var q = Model.makeQuestion('pm', S.cfg, S.r, focus), vr = voiceRange(), p = focus ? +focus.slice(3) : Model.pick(Model.ALLDEG, S.r);
    var lo = vr.lo + (q.task === 'sing' ? q.semis : 0), cands = [];
    for (var m = lo; m <= vr.hi; m++) if (Model.pc(m) === p) cands.push(m);
    if (!cands.length) for (m = lo; m <= vr.hi; m++) cands.push(m);
    q.target = Model.pick(cands, S.r);
    q.base = q.task === 'sing' ? q.target - q.semis : q.target;
    // Spell the notes the way the interval reads (a major 3rd above F♯ is A♯, not B♭).
    if (q.task === 'sing') {
      var iv = Model.IVS[q.semis];
      q.baseN = Model.bestSpelling(q.base, function (n) { return [n, Model.transpose(n, iv.g, iv.s)]; });
      q.targetN = Model.transpose(q.baseN, iv.g, iv.s);
    } else q.targetN = q.baseN = Model.bestSpelling(q.target);
    q.item = 'pm:' + Model.pc(q.target);
    return q;
  }
  function pmNoteName(m) { return Model.PM_NOTE[Model.pc(m)] + (Math.floor(m / 12) - 1); }
  function pmPlayTarget() {
    var S = P.sess;
    if (!S || !S.q) return;
    var b = 60 / bpm();
    play({ ev: [{ t: 0, d: 1.6 * b, m: S.q.base, v: 0.74, g: 0 }], len: 1.6 * b, marks: [{ t: 0, g: 0 }] }, 'q');
  }
  function micStart() {
    if (!P) return;
    if (!NAV.mediaDevices || !NAV.mediaDevices.getUserMedia) { P.mic = { state: 'none' }; render(); return; }
    var a = ensureAudio();
    if (!a) return;
    P.mic = { state: 'asking' };
    try { if (NAV.audioSession) { if (P.prevSession == null) P.prevSession = NAV.audioSession.type || 'auto'; NAV.audioSession.type = 'play-and-record'; } } catch (e) {}
    render();
    var token = P.mic;
    NAV.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (stream) {
      if (!P || P.mic !== token || !A) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      var src = A.ac.createMediaStreamSource(stream), an = A.ac.createAnalyser();
      an.fftSize = 4096; src.connect(an);
      P.mic = { state: 'on', stream: stream, src: src, an: an, buf: new Float32Array(an.fftSize), hist: [], last: 0, shown: null };
      render();
      startRaf();
    }, function (err) {
      if (!P || P.mic !== token) return;
      P.mic = { state: err && (err.name === 'NotFoundError' || err.name === 'OverconstrainedError') ? 'none' : 'denied' };
      render();
    });
  }
  function micStop() {
    if (!P || !P.mic) return;
    var m = P.mic;
    P.mic = null;
    if (m.stream) m.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
    try { if (m.src) m.src.disconnect(); } catch (e) {}
  }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s[s.length >> 1]; }
  function micFrame() {
    var M = P.mic, now = performance.now();
    if (now - M.last < 45) return;
    M.last = now;
    M.an.getFloatTimeDomainData(M.buf);
    // Our own target note would be heard by the mic: ignore it while it rings.
    var busy = !!P.tk || (P.lastQuiet && A && A.ac.currentTime < P.lastQuiet + 0.15);
    var r = busy ? null : Model.yin(M.buf, A.ac.sampleRate, { minHz: 60, maxHz: 1100, threshold: 0.15 });
    var hz = r && r.p > 0.75 ? r.hz : null;
    M.hist.push(hz);
    if (M.hist.length > 4) M.hist.shift();
    var good = M.hist.filter(function (x) { return x; }), est = good.length >= 2 ? median(good) : null;
    var S = P.sess, q = S && S.phase === 'ask' && S.skill === 'pm' ? S.q : null;
    paintMeter(est, q, now);
    if (!q) return;
    if (est) {
      var c = Model.centsBetween(est, q.target);
      if (S.pm.best == null || Math.abs(c) < Math.abs(S.pm.best)) S.pm.best = c;
      if (Math.abs(c) <= q.tol) {
        if (!S.pm.inSince) S.pm.inSince = now;
        if (now - S.pm.inSince >= HOLD_MS) {
          finishQuestion({ ok: true, parts: [true], items: [{ k: q.item, ok: true }], conf: [] }, est, Math.max(0, now - S.t0 - HOLD_MS));
          return;
        }
      } else S.pm.inSince = 0;
    } else S.pm.inSince = 0;
    if (now - S.t0 > PM_TIMEOUT) giveUp();
  }
  function paintMeter(hz, q, now) {
    var el = q1('.et-meter');
    if (!el) return;
    var needle = el.querySelector('.et-needle'), read = q1('.et-pm-read'), hold = q1('.et-hold i');
    if (!hz) { el.classList.add('idle'); if (read) read.innerHTML = '<span class="et-ml">Listening</span><b>–</b>'; if (hold) hold.style.width = '0%'; return; }
    var info = Model.pitchInfo(hz), c = q ? Model.centsBetween(hz, q.target) : info.cents;
    var shownC = clamp(c, -60, 60), inTune = q ? Math.abs(c) <= q.tol : Math.abs(info.cents) <= 10;
    el.classList.remove('idle');
    el.classList.toggle('in', inTune);
    needle.style.left = (50 + shownC / 60 * 50).toFixed(1) + '%';
    if (read) {
      var away = q && Math.abs(c) >= 60 ? (c > 0 ? 'too high' : 'too low') : (c >= 0 ? '+' : '−') + Math.abs(Math.round(c)) + '¢';
      var nm = q && Model.pc(info.midi) === Model.pc(q.target) ? Model.pname(q.targetN, true) + (q.targetN.o + Math.round((info.midi - q.target) / 12)) : info.name;
      read.innerHTML = '<span class="et-ml">You</span><b>' + esc(nm) + '</b><small>' + Math.round(hz) + ' Hz · ' + away + '</small>';
    }
    if (hold && q) hold.style.width = (P.sess.pm.inSince ? clamp((now - P.sess.pm.inSince) / HOLD_MS, 0, 1) * 100 : 0).toFixed(0) + '%';
  }

  // =========================================================================
  // Rendering
  // =========================================================================
  function render() {
    if (!P) return;
    var ae = P.el.ownerDocument.activeElement, had = P.el.contains(ae) && ae !== P.root;
    var v = P.view;
    P.viewEl.className = 'et-view et-v-' + v;
    P.root.classList.toggle('et-nokeys', !P.prefs.keys);
    P.viewEl.innerHTML = v === 'home' ? homeHtml() : v === 'stats' ? statsHtml() : practiceHtml();
    if (v === 'practice' && P.sess && P.sess.q) paintPad();
    if (P.tk) { paintPlaying(); paintPart(P.tk); }
    if (had) { try { P.root.focus({ preventScroll: true }); } catch (e) {} }
    paintTools();
  }
  function paintTools() {
    var bs = P.tools.querySelectorAll('[data-act]');
    for (var i = 0; i < bs.length; i++) {
      var a = bs[i].getAttribute('data-act'), on = a === 'stats' ? P.view === 'stats' && !P.sheet : P.sheet === a;
      bs[i].classList.toggle('on', on);
      bs[i].setAttribute('aria-pressed', String(on));
    }
  }
  function readout(label, value, sub, title) {
    return '<div class="et-ro-i"' + (title ? ' title="' + esc(title) + '"' : '') + '><span class="et-ml">' + label + '</span><b>' + value + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  }
  function pips(sk) {
    var L = Model.LEVELS[sk], u = unlockedLvl(sk), s = '';
    for (var i = 1; i <= L.length; i++) s += '<i class="' + (passesOf(sk, i) ? 'y' : i <= u ? 'o' : '') + '"></i>';
    return '<span class="et-pips" title="' + esc(u + ' of ' + L.length + ' levels open') + '">' + s + '</span>';
  }

  // ---- home ----
  function homeHtml() {
    var T = D.T, st = Model.streak(T.d, today()), n = 0, c = 0;
    Model.SKILLS.forEach(function (s) { var x = Model.skillTotals(T, s.id); n += x.n; c += x.c; });
    var h = '<div class="et-ro">' +
      readout('Streak', st.cur, st.cur === 1 ? 'day' : 'days', 'Days in a row with practice' + (st.best ? ' · best ' + st.best : '')) +
      readout('Today', st.today, st.today === 1 ? 'question' : 'questions') +
      readout('Accuracy', n ? pct(c, n) + '%' : '–', n ? 'of ' + n.toLocaleString() : 'no answers yet') +
      '</div>';
    h += '<div class="et-skills" role="list">';
    Model.SKILLS.forEach(function (s, i) {
      var x = Model.skillTotals(T, s.id), l = curLevel(s.id);
      h += '<button type="button" class="et-sk" role="listitem" data-act="skill" data-id="' + s.id + '">' +
        '<span class="et-sk-ic">' + SK_ICO[s.id] + '</span>' +
        '<span class="et-sk-tx"><b>' + esc(s.name) + '</b><small>' + (l ? 'Level ' + l + ' · ' + esc(levelTitle(s.id, l)) : 'Custom setup') + '</small></span>' +
        pips(s.id) +
        '<span class="et-sk-acc' + (x.n ? '' : ' none') + '">' + (x.n ? pct(x.c, x.n) + '%' : '–') + '</span>' +
        (finePointer() && P.prefs.keys ? '<kbd>' + (i + 1) + '</kbd>' : '') +
        '</button>';
    });
    h += '</div>';
    if (!n) h += '<p class="et-empty"><b>Start anywhere.</b> A session is ' + P.prefs.len + ' short questions. Every answer teaches the trainer what to bring back: misses and mix-ups return until they stick. Pass a level with 80% to open the next.</p>';
    else h += '<p class="et-foot-note">' + plural(T.s, 'session') + ' · best run ' + T.b + ' in a row' + (st.best > 1 ? ' · longest streak ' + st.best + ' days' : '') + '</p>';
    return h;
  }

  // ---- practice ----
  function practiceHtml() {
    var sk = P.skill, S = P.sess, lvl = S ? S.lvl || 0 : curLevel(sk), L = Model.LEVELS[sk];
    var h = '<div class="et-bar">' +
      '<button type="button" class="et-ib et-back" data-act="home" title="All skills (Esc)" aria-label="All skills">' + ICO.back + '</button>' +
      '<button type="button" class="et-lvbtn" data-act="levels" aria-haspopup="dialog" title="Change level or set up your own">' +
        '<span class="et-ml">' + esc(skillName(sk)) + ' · ' + (lvl ? 'level ' + lvl + ' of ' + L.length : 'custom') + '</span>' +
        '<b>' + esc(levelTitle(sk, lvl)) + '</b><i aria-hidden="true">▾</i></button>' +
      (S && S.phase !== 'sum' ? '<span class="et-count" title="Question">' + Math.min(S.n, S.i + (S.phase === 'ask' ? 1 : 0)) + '<small>/' + S.n + '</small></span>' : '') +
      '</div>';
    if (S) h += segsHtml(S);
    if (!S) return h + introHtml();
    if (S.phase === 'sum') return h + summaryHtml();
    if (sk === 'pm') return h + pmStageHtml();
    return h + stageHtml() + slotsHtml() + feedbackHtml() + footHtml() + padHtml();
  }
  function segsHtml(S) {
    var s = '<div class="et-segs" aria-hidden="true">';
    for (var i = 0; i < S.n; i++) {
      var r = S.res[i];
      s += '<i class="' + (r ? (r.ok ? 'y' : 'n') : i === S.i && S.phase === 'ask' ? 'cur' : '') + '"></i>';
    }
    return s + '</div>';
  }
  function introHtml() {
    var sk = P.skill, cfg = curCfg(sk), items = Model.itemsFor(sk, cfg), lvl = curLevel(sk);
    var chips = sk === 'pm' ? '' : '<div class="et-chips">' + items.map(function (k) { return '<button type="button" class="et-chip" data-act="demo" data-k="' + esc(k) + '" title="Hear ' + esc(Model.itemName(k)) + '">' + esc(Model.itemLabel(k, P.prefs.solf)) + '</button>'; }).join('') + '</div>';
    var h = '<div class="et-intro">' +
      '<p class="et-sum-l">' + esc(Model.cfgSummary(sk, cfg)) + '</p>' + chips +
      (sk === 'pm' ? '' : '<p class="et-hint-l">Tap an item to hear it. ' + introTip(sk) + '</p>');
    if (sk === 'pm') h += micCardHtml(true);
    var canStart = sk !== 'pm' || (P.mic && P.mic.state === 'on');
    h += '<div class="et-start"><button type="button" class="et-btn pri big" data-act="start"' + (canStart ? '' : ' disabled') + '>' + ICO.play + '<span>Start ' + P.prefs.len + ' questions</span></button>' +
      (lvl && passesOf(sk, lvl) ? '<span class="et-passed">' + ICO.check + '<span>Passed</span></span>' : '<span class="et-goal">' + goalText(lvl) + '</span>') + '</div>';
    return h + '</div>';
  }
  function goalText(lvl) {
    var n = P.prefs.len;
    if (!lvl) return 'Custom sessions don’t open levels';
    if (n < Model.PASS_MIN) return 'Sessions of ' + Model.PASS_MIN + '+ questions can pass a level';
    return Math.ceil(Model.PASS_ACC * n - 1e-9) + ' of ' + n + ' right passes this level';
  }
  function introTip(sk) {
    return {
      iv: 'Listen for the size of the jump; the theory sheet describes each one’s color.',
      ch: 'Listen to the chord’s overall mood, then to its top and bottom.',
      sc: 'Notice where the half steps fall, and the note that gives each mode its color.',
      pr: 'A cadence sets the key first. Follow the bass line, it usually gives the chord away.',
      md: 'The key is set first. Sing it back, then find each note against do.',
      dg: 'A cadence sets the key. Feel how far the note is from home, and where it wants to go.'
    }[sk] || '';
  }
  function micCardHtml(intro) {
    var m = P.mic, st = m ? m.state : 'off', vr = voiceRange();
    if (st === 'on') return intro ? '<div class="et-mic on">' + ICO.mic + '<div><b>Microphone on</b><small>Listening for ' + esc(vr.name.toLowerCase()) + ' notes (' + pmNoteName(vr.lo) + '–' + pmNoteName(vr.hi) + '). Change the range in settings.</small></div><button type="button" class="et-btn" data-act="micstop">Turn off</button></div>' : '';
    var msg = st === 'denied' ? '<p class="et-err">Microphone access was blocked. Allow it for this site in the browser’s settings, then try again.</p>' :
      st === 'none' ? '<p class="et-err">No microphone was found on this device.</p>' : '';
    return '<div class="et-mic">' + ICO.mic + '<div><b>Pitch match listens through your microphone</b><small>Sing or play the note you hear and hold it in tune. The sound is analyzed on this device; nothing is recorded or sent.</small>' + msg + '</div>' +
      '<button type="button" class="et-btn pri" data-act="mic"' + (st === 'asking' ? ' disabled' : '') + '>' + (st === 'asking' ? 'Waiting…' : st === 'denied' ? 'Try again' : 'Turn on microphone') + '</button></div>';
  }
  function subText(q) {
    switch (q.skill) {
      case 'iv': return { asc: 'Going up', desc: 'Going down', harm: 'Played together' }[q.dir];
      case 'ch': return (q.style === 'arp' ? 'Broken chord' : 'Block chord') + (q.ask ? ' · name the inversion too' : '');
      case 'sc': return { up: 'Going up', down: 'Going down', updown: 'Up and back' }[q.dir];
      case 'pr': return 'A ' + q.key.mode + ' key · ' + q.nums.length + ' chords' + (q.given ? ' · the first is given' : '');
      case 'md': return q.offs.length + ' notes in a ' + q.key.mode + ' key' + (q.given ? ' · it starts on do' : '');
      case 'dg': return 'In a ' + q.key.mode + ' key';
    }
    return '';
  }
  function stageHtml() {
    var S = P.sess, q = S.q, sk = S.skill, ctx = sk === 'pr' || sk === 'md' || sk === 'dg';
    var refLabel = { iv: 'First note', ch: 'Bass note', sc: 'Tonic', pr: 'Cadence', md: 'Tonic', dg: 'Cadence' }[sk];
    return '<div class="et-stage">' +
      '<button type="button" class="et-play" data-act="play" title="Play again (Space)" aria-label="Play the question again">' + ICO.play + ICO.stop + '</button>' +
      '<div class="et-q"><div class="et-ask">' + esc(Model.SKILL[sk].ask) + '</div><div class="et-sub">' + esc(subText(q)) + '</div>' +
      '<div class="et-tools">' + (ctx ? '<span class="et-ctx" title="Plays first, to set the key">Key</span>' : '') +
      '<button type="button" class="et-chip" data-act="ref" title="' + esc(refLabel) + ' (R)">' + esc(refLabel) + '</button>' +
      '<button type="button" class="et-chip" data-act="hints" title="Theory (H)">Theory</button></div></div>' +
      '</div>';
  }
  function slotsHtml() {
    var S = P.sess, q = S.q;
    if (S.skill !== 'pr' && S.skill !== 'md') return '';
    var want = S.skill === 'pr' ? q.nums : q.offs, done = S.phase === 'done', res = done ? S.last.res : null;
    var h = '<div class="et-slots" role="group" aria-label="Your answer">';
    for (var j = 0; j < want.length; j++) {
      var given = j < q.given, e = given ? want[j] : S.entry[j - q.given], label = e == null ? '' : S.skill === 'pr' ? e : degLabel(Model.pc(e));
      var cls = 'et-slot' + (given ? ' given' : '') + (e != null ? ' f' : '') + (!done && j === q.given + S.entry.length ? ' next' : '');
      var extra = '';
      if (done && !given) {
        var okp = res.parts[j];
        cls += okp ? ' y' : ' n';
        if (!okp) extra = '<small>' + esc(S.skill === 'pr' ? want[j] : degLabel(Model.pc(want[j]))) + '</small>';
        if (e == null) label = '·';
      }
      h += '<span class="' + cls + '" data-i="' + j + '"><b>' + esc(label) + '</b>' + extra + '</span>';
    }
    return h + '</div>';
  }
  function paintSlots() {
    var el = q1('.et-slots');
    if (el) el.outerHTML = slotsHtml();
    var u = q1('[data-act="undo"]');
    if (u) u.disabled = !P.sess.entry.length;
  }
  function degLabel(d) { return P.prefs.solf ? Model.SOLF[d] : Model.DEG[d]; }
  function answerText(sk, a, q) {
    if (a == null) return '';
    switch (sk) {
      case 'iv': return Model.IVS[a] ? Model.IVS[a].name : '';
      case 'ch': return Model.CHORD[a.id] ? Model.CHORD[a.id].name + (q.ask && a.inv != null ? ', ' + Model.INV_NAMES[a.inv].toLowerCase() : '') : '';
      case 'sc': return Model.SCALE[a] ? Model.SCALE[a].name : '';
      case 'dg': return degLabel(Model.pc(a));
      case 'pr': return a.join(' – ');
      case 'md': return a.map(function (x) { return degLabel(Model.pc(x)); }).join(' ');
    }
    return '';
  }
  function feedbackHtml() {
    var S = P.sess;
    if (S.phase !== 'done') return '<div class="et-fb" aria-live="polite"></div>';
    var q = S.q, res = S.last.res, d = Model.describe(q), a = S.last.ans, ok = res.ok;
    var head = ok ? '<b class="et-ok">' + ICO.check + ' Right</b> · ' + esc(d.title)
      : a == null ? '<b class="et-no">Answer</b> · ' + esc(d.title)
      : '<b class="et-no">Not quite</b> · it was <b>' + esc(d.title) + '</b>';
    var mine = !ok && a != null && S.skill !== 'pr' && S.skill !== 'md' ? '<div class="et-fb-y">You said ' + esc(answerText(S.skill, a, q)) + '</div>' : '';
    var diff = '';
    if (!ok && a != null) {
      var multi = S.skill === 'pr' || S.skill === 'md';
      diff = '<div class="et-diff"><span class="et-ml">Hear the difference</span><div class="et-chips">' +
        '<button type="button" class="et-chip" data-act="yours">' + ICO.play + '<span>Yours' + (multi ? '' : ' · ' + esc(shortAns(S.skill, a, q))) + '</span></button>' +
        '<button type="button" class="et-chip" data-act="right">' + ICO.play + '<span>Right' + (multi ? '' : ' · ' + esc(shortAns(S.skill, rightOf(q), q))) + '</span></button>' +
        '<button type="button" class="et-chip" data-act="cmp" title="Yours, then the right one (D)">' + ICO.play + '<span>Both</span></button></div></div>';
    }
    return '<div class="et-fb ' + (ok ? 'ok' : 'no') + '" aria-live="polite"><div class="et-fb-h">' + head + '</div><div class="et-fb-d">' + esc(d.detail) + '</div>' + mine + diff + '</div>';
  }
  function rightOf(q) { return q.skill === 'iv' ? q.semis : q.skill === 'ch' ? { id: q.id, inv: q.inv } : q.skill === 'sc' ? q.id : q.skill === 'dg' ? q.deg : null; }
  function shortAns(sk, a, q) {
    if (sk === 'iv') return Model.IVS[a].id;
    if (sk === 'ch') return Model.CHORD[a.id].btn + (q.ask && a.inv != null ? ' ' + Model.INV_SHORT[a.inv] : '');
    if (sk === 'sc') return Model.SCALE[a].name;
    if (sk === 'dg') return degLabel(Model.pc(a));
    return '';
  }
  // Answer buttons, laid out musically. Each carries data-v (and data-kind for a second
  // row) and a key hint.
  function btn(v, main, sub, keyIdx, shift, kind, extraCls) {
    var kh = keyIdx != null && keyIdx < KEYS.length ? (shift ? '⇧' : '') + KEY_LABEL[keyIdx] : '';
    if (kh) P.keymap[(shift ? 'S' : '') + KEYS[keyIdx]] = { v: v, kind: kind || '' };
    return '<button type="button" class="et-a' + (extraCls ? ' ' + extraCls : '') + '" data-act="ans" data-v="' + esc(v) + '"' + (kind ? ' data-kind="' + kind + '"' : '') +
      ' aria-label="' + esc(sub || main) + '"><b>' + esc(main) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + (kh ? '<kbd>' + kh + '</kbd>' : '') + '</button>';
  }
  function group(label, inner, cls) { return '<div class="et-grp' + (cls ? ' ' + cls : '') + '">' + (label ? '<div class="et-ml">' + label + '</div>' : '') + '<div class="et-grid">' + inner + '</div></div>'; }
  function padHtml() {
    var S = P.sess, q = S.q, c = S.cfg, h = '', i = 0;
    P.keymap = {};
    switch (S.skill) {
      case 'iv': {
        var simple = c.ivs.filter(function (s) { return s <= 12; }), comp = c.ivs.filter(function (s) { return s > 12; });
        if (simple.length) h += group(comp.length ? 'Within an octave' : '', simple.map(function (s) { return btn(s, Model.IVS[s].id, Model.IVS[s].name, s - 1, false); }).join(''), 'ivs');
        if (comp.length) h += group('Compound', comp.map(function (s) { return btn(s, Model.IVS[s].id, Model.IVS[s].name, s - 13, true); }).join(''), 'ivs');
        break;
      }
      case 'ch': {
        var groups = [['tri', 'Triads'], ['sus', 'Suspended'], ['sev', 'Sevenths']];
        groups.forEach(function (g) {
          var ids = c.types.filter(function (t) { return Model.CHORD[t].grp === g[0]; });
          if (ids.length) h += group(g[1], ids.map(function (t) { return btn(t, Model.CHORD[t].btn, Model.CHORD[t].name, i++, false, 'id'); }).join(''));
        });
        if (q.ask) {
          var hasSev = c.types.some(function (t) { return Model.CHORD[t].grp === 'sev'; }), invs = c.invs.filter(function (x) { return x < 3 || hasSev; });
          h += group('Inversion', invs.map(function (x, j) { return btn(x, Model.INV_SHORT[x], Model.INV_NAMES[x], j, true, 'inv'); }).join(''), 'inv');
        }
        break;
      }
      case 'sc': {
        [['maj', 'Major family'], ['min', 'Minor family'], ['oth', 'Other colors']].forEach(function (g) {
          var ids = c.types.filter(function (t) { return Model.SCALE[t].grp === g[0]; });
          if (ids.length) h += group(g[1], ids.map(function (t) { return btn(t, Model.SCALE[t].name, Model.SCALE[t].alt || '', i++, false); }).join(''), 'wide');
        });
        break;
      }
      case 'pr': {
        var nums = q.key.mode === 'minor' ? c.min : c.maj;
        h += group(q.key.mode === 'minor' ? 'Minor key' : 'Major key', nums.map(function (n, j) { return btn(n, n, Model.CHORD[Model.NUM[q.key.mode][n].id].name, j, false, '', 'num'); }).join(''), 'nums');
        break;
      }
      case 'md': {
        if (P.prefs.mdIn === 'kbd') h += keyboardHtml(q);
        else h += degreePad(c.pool, true);
        break;
      }
      case 'dg': h += degreePad(c.pool, false); break;
    }
    return '<div class="et-pad">' + h + '</div>';
  }
  function degreePad(pool, melody) {
    var two = pool.length > 8, h = '';
    if (!two) return group(melody ? 'Degrees' : '', pool.map(function (d, j) { return btn(d, degLabel(d), P.prefs.solf ? Model.DEG[d] : Model.SOLF[d], j, false, '', 'deg'); }).join(''), 'degs');
    // Chromatic: laid out like a keyboard, sharps and flats above the naturals.
    var top = '', bot = '', COL = { 0: 1, 2: 3, 4: 5, 5: 7, 7: 9, 9: 11, 11: 13, 1: 2, 3: 4, 6: 8, 8: 10, 10: 12 };
    pool.forEach(function (d) {
      var b = btn(d, degLabel(d), P.prefs.solf ? Model.DEG[d] : Model.SOLF[d], d, false, '', 'deg');
      b = b.replace('<button ', '<button style="grid-column:' + COL[d] + ' / span 2" ');
      if (Model.MAJOR_DEG.indexOf(d) >= 0) bot += b; else top += b;
    });
    h += '<div class="et-grp degs chrom"><div class="et-ml">' + (melody ? 'Degrees' : '') + '</div><div class="et-kgrid">' + top + '</div><div class="et-kgrid">' + bot + '</div></div>';
    return h;
  }
  function keyboardHtml(q) {
    // A movable-do keyboard: the tonic always sits where C would, so the white keys are
    // the major scale's degrees whatever the key (each key's label names its real note).
    var whites = [], blacks = [], o, BL = [1, 3, 6, 8, 10];
    for (o = 0; o <= 12; o++) { if (BL.indexOf(o % 12) >= 0) blacks.push(o); else whites.push(o); }
    var W = 100 / whites.length, h = '<div class="et-kb" role="group" aria-label="Keyboard, from the tonic up an octave">';
    whites.forEach(function (x, j) {
      var lab = degLabel(Model.pc(x)), nm = Model.pname(Model.degNote(q.key.tonic, x), true);
      P.keymap[KEYS[j] || '_'] = { v: x, kind: '' };
      h += '<button type="button" class="et-wk' + (Model.pc(x) === 0 ? ' tonic' : '') + '" data-act="ans" data-v="' + x + '" style="left:' + (j * W).toFixed(3) + '%;width:' + W.toFixed(3) + '%" aria-label="' + esc(nm + ', ' + lab) + '"><span>' + esc(lab) + '</span></button>';
    });
    blacks.forEach(function (x) {
      var before = whites.filter(function (w) { return w < x; }).length, lab = degLabel(Model.pc(x));
      h += '<button type="button" class="et-bk" data-act="ans" data-v="' + x + '" style="left:' + (before * W - W * 0.32).toFixed(3) + '%;width:' + (W * 0.64).toFixed(3) + '%" aria-label="' + esc(Model.pname(Model.degNote(q.key.tonic, x), true) + ', ' + lab) + '"><span>' + esc(lab) + '</span></button>';
    });
    return h + '</div>';
  }
  function paintPad() {
    var S = P.sess, done = S && S.phase === 'done', pad = q1('.et-pad');
    if (!pad) return;
    var right = done ? rightOf(S.q) : null, a = done ? S.last.ans : null, bs = pad.querySelectorAll('[data-act="ans"]');
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i], v = b.getAttribute('data-v'), kind = b.getAttribute('data-kind') || '', cls = '';
      if (S.skill === 'ch') {
        var isInv = kind === 'inv', val = isInv ? +v : v, sel = isInv ? S.sel.inv : S.sel.id;
        if (!done && sel === val) cls = 'sel';
        if (done) {
          var rv = isInv ? right.inv : right.id, av = a ? (isInv ? a.inv : a.id) : null;
          if (String(rv) === String(val)) cls = 'right';
          else if (av != null && String(av) === String(val)) cls = 'wrong';
        }
      } else if (done && (S.skill === 'iv' || S.skill === 'sc' || S.skill === 'dg')) {
        var rr = S.skill === 'dg' ? Model.pc(right) : right, aa = a == null ? null : S.skill === 'dg' ? Model.pc(a) : a;
        if (String(rr) === v) cls = 'right'; else if (aa != null && String(aa) === v) cls = 'wrong';
      }
      b.classList.remove('sel', 'right', 'wrong');
      if (cls) b.classList.add(cls);
      b.disabled = done && (S.skill === 'pr' || S.skill === 'md');
    }
  }
  function footHtml() {
    var S = P.sess, last = S.i >= S.n;
    if (S.phase === 'done') {
      return '<div class="et-foot"><span class="et-run">' + (S.run > 1 ? S.run + ' in a row' : '') + '</span>' +
        '<button type="button" class="et-btn pri" data-act="next">' + (last ? 'See results' : 'Next') + '<kbd>↵</kbd></button></div>';
    }
    var multi = S.skill === 'pr' || S.skill === 'md' || (S.skill === 'ch' && S.q.ask);
    return '<div class="et-foot">' +
      (multi ? '<button type="button" class="et-btn" data-act="undo"' + (S.entry.length || S.sel.id || S.sel.inv != null ? '' : ' disabled') + ' title="Undo (Backspace)">' + ICO.undo + '<span>Undo</span></button>' : '') +
      '<span class="et-sp"></span><button type="button" class="et-btn quiet" data-act="giveup" title="Show the answer (counts as a miss)">Show answer</button></div>';
  }
  function pmStageHtml() {
    var S = P.sess, q = S.q, done = S.phase === 'done', res = done ? S.last.res : null;
    var task = q.task === 'sing' ? 'Sing a ' + Model.IVS[q.semis].name.toLowerCase() + ' above ' + Model.nname(q.baseN, true) : 'Sing or play this note';
    var h = '<div class="et-stage pm">' +
      '<button type="button" class="et-play" data-act="play" title="Play the note (Space)" aria-label="Play the note">' + ICO.play + ICO.stop + '</button>' +
      '<div class="et-q"><div class="et-ask">' + esc(task) + '</div><div class="et-sub">Hold it in tune (±' + q.tol + '¢) for a moment</div></div>' +
      '<div class="et-target"><span class="et-ml">Target</span><b>' + esc(Model.nname(q.targetN, true)) + '</b></div></div>';
    if (!P.mic || P.mic.state !== 'on') h += micCardHtml(false);
    else {
      h += '<div class="et-meter idle" role="img" aria-label="Tuning meter"><span class="et-zone" style="left:' + (50 - q.tol / 60 * 50).toFixed(1) + '%;width:' + (q.tol / 60 * 100).toFixed(1) + '%"></span>' +
        '<span class="et-tick" style="left:50%"></span><span class="et-needle"></span><span class="et-mlab l">♭ low</span><span class="et-mlab r">high ♯</span></div>' +
        '<div class="et-pm-row"><div class="et-pm-read"><span class="et-ml">Listening</span><b>–</b></div><div class="et-hold" title="Hold in tune"><i></i></div></div>';
    }
    if (done) {
      var best = S.pm.best;
      h += '<div class="et-fb ' + (res.ok ? 'ok' : 'no') + '"><div class="et-fb-h">' + (res.ok ? '<b class="et-ok">' + ICO.check + ' In tune</b> · ' + esc(Model.nname(q.targetN, true)) : '<b class="et-no">Not this time</b> · the note was ' + esc(Model.nname(q.targetN, true))) + '</div>' +
        (best != null ? '<div class="et-fb-d">Closest: ' + (best >= 0 ? '+' : '−') + Math.abs(Math.round(best)) + '¢</div>' : '') + '</div>';
    }
    h += '<div class="et-foot">' + (done ? '<span class="et-sp"></span><button type="button" class="et-btn pri" data-act="next">' + (S.i >= S.n ? 'See results' : 'Next') + '<kbd>↵</kbd></button>'
      : '<span class="et-sp"></span><button type="button" class="et-btn quiet" data-act="giveup">Skip</button>') + '</div>';
    return h;
  }
  function summaryHtml() {
    var S = P.sess, right = S.res.filter(function (x) { return x.ok; }).length, n = S.res.length, sk = S.skill, L = Model.LEVELS[sk];
    var miss = {};
    S.res.forEach(function (r) { (r.k.length ? r.k : r.ok ? [] : [r.item]).forEach(function (k) { if (k) miss[k] = (miss[k] || 0) + 1; }); });
    var mk = Object.keys(miss).sort(function (a, b) { return miss[b] - miss[a]; });
    var st = Model.skillTotals(D.T, sk);
    var msg = '';
    if (S.lvl) {
      if (S.newLvl) msg = '<div class="et-pass y">' + ICO.check + '<span><b>Level ' + S.lvl + ' passed.</b> Level ' + S.newLvl + ', “' + esc(L[S.newLvl - 1][0]) + '”, is open.</span></div>';
      else if (S.pass) msg = '<div class="et-pass y">' + ICO.check + '<span><b>Passed.</b> ' + (S.lvl < L.length ? 'Try the next level when you’re ready.' : 'That’s the top level: try a custom setup next.') + '</span></div>';
      else msg = '<div class="et-pass"><span>' + (n < Model.PASS_MIN ? 'Sessions of ' + Model.PASS_MIN + ' or more questions can pass a level (Settings › Questions per session).' : 'Get ' + Math.ceil(Model.PASS_ACC * n - 1e-9) + ' of ' + n + ' right to pass this level.') + '</span></div>';
    }
    var next = S.lvl && S.lvl < L.length && unlockedLvl(sk) > S.lvl;
    return '<div class="et-sumv">' +
      '<div class="et-score"><b>' + right + '<small>/' + n + '</small></b><span class="et-ml">right</span></div>' +
      '<div class="et-ro">' + readout('Accuracy', pct(right, n) + '%') + readout('Best run', S.best) + readout('All time', st.n ? pct(st.c, st.n) + '%' : '–', st.n ? 'of ' + st.n : '') + '</div>' +
      msg +
      (mk.length ? '<div class="et-missed"><span class="et-ml">To practice</span><div class="et-chips">' + mk.map(function (k) { return '<button type="button" class="et-chip" data-act="demo" data-k="' + esc(k) + '" title="Hear it">' + esc(Model.itemLabel(k, P.prefs.solf)) + (miss[k] > 1 ? ' <small>×' + miss[k] + '</small>' : '') + '</button>'; }).join('') + '</div></div>' : '<p class="et-hint-l">No misses: the trainer will space these out now.</p>') +
      '<div class="et-start">' + (next ? '<button type="button" class="et-btn pri" data-act="nextlvl">Level ' + (S.lvl + 1) + '<kbd>↵</kbd></button><button type="button" class="et-btn" data-act="again">Again</button>'
        : '<button type="button" class="et-btn pri" data-act="again">Again<kbd>↵</kbd></button>') +
      '<button type="button" class="et-btn" data-act="stats">' + ICO.stats + '<span>Stats</span></button></div></div>';
  }

  // ---- stats ----
  function statsHtml() {
    var sk = P.prefs.st, T = D.T, st = Model.skillTotals(T, sk), days = Model.streak(T.d, today());
    var h = '<div class="et-bar"><button type="button" class="et-ib et-back" data-act="sback" title="Back (Esc)" aria-label="Back">' + ICO.back + '</button><b class="et-title">Progress</b></div>';
    h += '<div class="et-tabs" role="tablist">' + Model.SKILLS.map(function (s) {
      return '<button type="button" role="tab" class="et-tab' + (s.id === sk ? ' on' : '') + '" aria-selected="' + (s.id === sk) + '" data-act="stab" data-id="' + s.id + '" title="' + esc(s.name) + '">' + SK_ICO[s.id] + '<span>' + SHORT[s.id] + '</span></button>';
    }).join('') + '</div>';
    h += '<div class="et-ro">' + readout('Answered', st.n.toLocaleString()) + readout('Accuracy', st.n ? pct(st.c, st.n) + '%' : '–') +
      readout('Avg time', secs(st.t, st.n), '', 'Average time from the end of the question to your answer') + readout('Level', unlockedLvl(sk) + '<small>/' + Model.LEVELS[sk].length + '</small>', 'open') + '</div>';
    var keys = Model.skillItems(sk).filter(function (k) { return T.i[k] && T.i[k].n; });
    if (!keys.length) h += '<p class="et-empty"><b>No answers yet.</b> Practice ' + esc(skillName(sk).toLowerCase()) + ' and each item’s accuracy, speed and mix-ups show up here.</p>';
    else {
      h += '<section class="et-sect"><div class="et-sect-h"><span class="et-ml">Accuracy by item</span><span class="et-ml r">answers · time</span></div><div class="et-bars">';
      keys.forEach(function (k) {
        var x = T.i[k], a = pct(x.c, x.n), thin = x.n < 5;
        h += '<div class="et-br' + (thin ? ' thin' : '') + '" data-tip="' + esc(Model.itemName(k) + ': ' + a + '% right of ' + x.n + ' · ' + secs(x.t, x.n) + ' average' + (thin ? ' · still learning' : '')) + '" tabindex="0">' +
          '<span class="et-br-l">' + esc(Model.itemLabel(k, P.prefs.solf)) + '</span><span class="et-br-t"><i style="width:' + Math.max(a, 1) + '%"></i></span>' +
          '<span class="et-br-v">' + a + '%</span><span class="et-br-n">' + x.n + ' · ' + secs(x.t, x.n) + '</span></div>';
      });
      h += '</div></section>';
      var top = Model.topConfusions(T, sk, 5);
      if (top.length) {
        h += '<section class="et-sect"><div class="et-sect-h"><span class="et-ml">Most mixed up</span><span class="et-ml r">heard as</span></div><div class="et-conf">';
        top.forEach(function (c) {
          h += '<div class="et-cf"><button type="button" class="et-chip" data-act="demo" data-k="' + esc(c.a) + '" title="Hear ' + esc(Model.itemName(c.a)) + '">' + ICO.play + esc(Model.itemLabel(c.a, P.prefs.solf)) + '</button>' +
            '<span class="et-arrow">→</span><button type="button" class="et-chip" data-act="demo" data-k="' + esc(c.b) + '" title="Hear ' + esc(Model.itemName(c.b)) + '">' + ICO.play + esc(Model.itemLabel(c.b, P.prefs.solf)) + '</button>' +
            '<span class="et-cf-n">' + c.n + '×</span></div>';
        });
        h += '</div></section>';
        h += matrixHtml(sk);
      }
    }
    h += activityHtml(T, days);
    h += '<p class="et-foot-note">' + plural(T.s, 'session') + ' in all · best run ' + T.b + ' · ' + (D.blob ? 'synced across your devices when Sync is on' : 'kept on this device') + '</p>';
    return h + '<div class="et-tip" role="tooltip" hidden></div>';
  }
  function matrixHtml(sk) {
    var cm = Model.confusionMatrix(D.T, sk), n = cm.keys.length;
    if (n < 2 || n > 24) return '';
    var h = '<section class="et-sect"><div class="et-sect-h"><span class="et-ml">Confusion matrix</span><span class="et-ml r">rows asked · columns answered</span></div>' +
      '<div class="et-cm" style="grid-template-columns:minmax(28px,auto) repeat(' + n + ',minmax(0,' + (n <= 8 ? 36 : 28) + 'px))"><span></span>';
    cm.keys.forEach(function (k) { h += '<span class="et-cm-h c">' + esc(Model.itemLabel(k, P.prefs.solf)) + '</span>'; });
    cm.keys.forEach(function (a) {
      var row = cm.m[a] || {}, tot = 0;
      Object.keys(row).forEach(function (b) { tot += row[b]; });
      h += '<span class="et-cm-h">' + esc(Model.itemLabel(a, P.prefs.solf)) + '</span>';
      cm.keys.forEach(function (b) {
        var v = row[b] || 0, share = tot ? v / tot : 0, diag = a === b;
        var tip = Model.itemLabel(a) + (diag ? ' answered right ' : ' heard as ' + Model.itemLabel(b) + ' ') + v + '× (' + Math.round(share * 100) + '% of ' + tot + ')';
        h += '<i class="' + (diag ? 'd' : v ? 'e' : '') + '" style="--a:' + (v ? (0.12 + 0.88 * share).toFixed(2) : 0) + '"' + (v || diag ? ' data-tip="' + esc(tip) + '"' : '') + '>' + (v ? v : '') + '</i>';
      });
    });
    return h + '</div></section>';
  }
  function activityHtml(T, st) {
    var s = Model.daySeries(T.d, today(), 30), max = 0;
    s.forEach(function (x) { if (x.n > max) max = x.n; });
    var h = '<section class="et-sect"><div class="et-sect-h"><span class="et-ml">Last 30 days</span><span class="et-ml r">streak ' + st.cur + ' · best ' + st.best + '</span></div>';
    if (!max) return h + '<p class="et-hint-l">Questions you answer each day show up here.</p></section>';
    h += '<div class="et-cols" role="img" aria-label="Questions per day, last 30 days">';
    s.forEach(function (x, i) {
      var d = new Date(Date.UTC(+x.k.slice(0, 4), +x.k.slice(5, 7) - 1, +x.k.slice(8, 10)));
      var lab = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
      h += '<i class="' + (i === s.length - 1 ? 'now' : '') + (x.n ? '' : ' z') + '" style="height:' + (x.n ? Math.max(4, x.n / max * 100) : 0).toFixed(1) + '%" data-tip="' + esc(lab + ': ' + plural(x.n, 'question')) + '"></i>';
    });
    var first = new Date(Date.UTC(+s[0].k.slice(0, 4), +s[0].k.slice(5, 7) - 1, +s[0].k.slice(8, 10))).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return h + '</div><div class="et-axis"><span>' + esc(first) + '</span><span>max ' + max + '</span><span>Today</span></div></section>';
  }
  function showTip(el) {
    var tip = q1('.et-tip');
    if (!tip) return;
    if (!el) { tip.hidden = true; P.tipEl = null; return; }
    var view = P.viewEl, r = el.getBoundingClientRect(), vr = view.getBoundingClientRect();
    tip.textContent = el.getAttribute('data-tip');
    tip.hidden = false;
    var w = tip.offsetWidth, x = r.left + r.width / 2 - vr.left - w / 2, y = r.top - vr.top + view.scrollTop - tip.offsetHeight - 6;
    if (y < view.scrollTop + 2) y = r.bottom - vr.top + view.scrollTop + 6;
    tip.style.left = clamp(x, 4, Math.max(4, vr.width - w - 4)) + 'px';
    tip.style.top = y + 'px';
    P.tipEl = el;
  }

  // ---- sheets: levels and custom setup, theory, settings ----
  function openSheet(kind) {
    if (!P) return;
    P.sheet = kind;
    P.confirmReset = false;
    paintTools();
    var sh = P.sheetEl;
    sh.hidden = false;
    if (kind === 'hints') P.hintSk = P.view === 'stats' ? P.prefs.st : P.skill || 'iv';
    sh.querySelector('.et-sh-t').textContent = kind === 'levels' ? skillName(P.skill) + ' · levels' : kind === 'hints' ? 'Theory' : 'Settings';
    paintSheet();
    requestAnimationFrame(function () { if (P && P.sheet) { sh.classList.add('open'); var x = sh.querySelector('.et-sh-x'); if (x) try { x.focus({ preventScroll: true }); } catch (e) {} } });
  }
  function closeSheet() {
    if (!P || !P.sheet) return;
    P.sheet = null;
    paintTools();
    P.sheetEl.classList.remove('open');
    P.sheetEl.hidden = true;
    try { P.root.focus({ preventScroll: true }); } catch (e) {}
  }
  function paintSheet() {
    var body = P.sheetEl.querySelector('.et-sh-body'), top = body.scrollTop, ae = P.el.ownerDocument.activeElement, sel = null;
    if (ae && body.contains(ae)) {
      sel = ['data-act', 'data-id', 'data-k', 'data-v', 'data-l', 'data-pref'].filter(function (a) { return ae.hasAttribute(a); })
        .map(function (a) { return '[' + a + '="' + String(ae.getAttribute(a)).replace(/["\\]/g, '\\$&') + '"]'; }).join('');
    }
    body.innerHTML = P.sheet === 'levels' ? levelsHtml() : P.sheet === 'hints' ? hintsHtml() : settingsHtml();
    body.scrollTop = top;
    if (sel != null) {
      var el = null;
      try { el = sel && body.querySelector(sel); } catch (e) {}
      try { (el || P.sheetEl.querySelector('.et-sh-x')).focus({ preventScroll: true }); } catch (e) {}
    }
  }
  function levelsHtml() {
    var sk = P.skill, L = Model.LEVELS[sk], u = unlockedLvl(sk), cur = curLevel(sk), h = '<div class="et-lvls" role="radiogroup" aria-label="Levels">';
    L.forEach(function (lv, i) {
      var n = i + 1, locked = n > u, passed = passesOf(sk, n) > 0;
      h += '<button type="button" role="radio" aria-checked="' + (cur === n) + '" class="et-lvrow' + (cur === n ? ' on' : '') + (locked ? ' locked' : '') + '" data-act="pick" data-l="' + n + '"' + (locked ? ' aria-disabled="true"' : '') + '>' +
        '<span class="et-lvn">' + n + '</span><span class="et-lvt"><b>' + esc(lv[0]) + '</b><small>' + esc(Model.cfgSummary(sk, lv[1])) + '</small></span>' +
        '<span class="et-lvs">' + (passed ? ICO.check : locked ? ICO.lock : '') + '</span></button>';
    });
    h += '<button type="button" role="radio" aria-checked="' + (cur === 0) + '" class="et-lvrow' + (cur === 0 ? ' on' : '') + '" data-act="pick" data-l="0"><span class="et-lvn">✎</span><span class="et-lvt"><b>Custom</b><small>' + esc(Model.cfgSummary(sk, customCfg(sk))) + '</small></span><span class="et-lvs"></span></button></div>';
    if (u < L.length) h += '<p class="et-hint-l">Pass level ' + u + ' (' + Math.round(Model.PASS_ACC * 100) + '% right in a session of ' + Model.PASS_MIN + '+ questions) to open level ' + (u + 1) + '. Custom setups are always open but don’t unlock levels.</p>';
    if (cur === 0) h += customHtml(sk);
    return h;
  }
  function opt(v, l) { return [v, l]; }
  function fieldsFor(sk) {
    var dirs3 = [opt('asc', 'Up'), opt('desc', 'Down'), opt('harm', 'Together')], modes = [opt('major', 'Major'), opt('minor', 'Minor')];
    var degs = Model.ALLDEG.map(function (d) { return opt(d, Model.DEG[d]); });
    switch (sk) {
      case 'iv': return [['ivs', 'multi', 'Intervals', Model.ALL24.map(function (s) { return opt(s, Model.IVS[s].id); }), 2], ['dirs', 'multi', 'Direction', dirs3, 1], ['root', 'one', 'Root', [opt('random', 'Random'), opt('fixed', 'Always C4')]]];
      case 'ch': return [['types', 'multi', 'Chords', Model.CHORDS.map(function (c) { return opt(c.id, c.btn); }), 2], ['invs', 'multi', 'Inversions played', [opt(0, 'Root'), opt(1, '1st'), opt(2, '2nd'), opt(3, '3rd')], 1],
        ['ask', 'bool', 'Name the inversion too'], ['style', 'multi', 'Played as', [opt('block', 'Block'), opt('arp', 'Broken')], 1], ['spread', 'multi', 'Voicing', [opt('close', 'Close'), opt('open', 'Open'), opt('wide', 'Wide')], 1]];
      case 'sc': return [['types', 'multi', 'Scales', Model.SCALES.map(function (s) { return opt(s.id, s.name); }), 2], ['dirs', 'multi', 'Direction', [opt('up', 'Up'), opt('down', 'Down'), opt('updown', 'Up and back')], 1]];
      case 'pr': return [['modes', 'multi', 'Keys', modes, 1], ['maj', 'multi', 'Major-key chords', Model.NUMS.major.map(function (r) { return opt(r[0], r[0]); }), 2],
        ['min', 'multi', 'Minor-key chords', Model.NUMS.minor.map(function (r) { return opt(r[0], r[0]); }), 2], ['len', 'len', 'Chords'],
        ['src', 'one', 'Progressions', [opt('tpl', 'Common patterns'), opt('rand', 'Any that flows')]], ['first', 'bool', 'Give the first chord'], ['cad', 'bool', 'Play a cadence first']];
      case 'md': return [['modes', 'multi', 'Keys', modes, 1], ['pool', 'multi', 'Degrees', degs, 2], ['len', 'len', 'Notes'],
        ['leap', 'one', 'Largest leap', [opt(2, 'Step'), opt(4, '3rd'), opt(5, '4th'), opt(7, '5th'), opt(9, '6th'), opt(12, 'Octave')]],
        ['range', 'one', 'Range', [opt('0,4', '1 to 3'), opt('0,7', '1 to 5'), opt('0,12', 'One octave'), opt('-5,12', 'Low 5 to 8')]], ['first', 'bool', 'Start on the tonic'], ['ctx', 'one', 'Key set by', [opt('tonic', 'Tonic chord'), opt('cadence', 'Cadence')]]];
      case 'dg': return [['modes', 'multi', 'Keys', modes, 1], ['pool', 'multi', 'Degrees', degs, 2], ['wide', 'bool', 'Any octave']];
      case 'pm': return [['task', 'one', 'Task', [opt('match', 'Match the note'), opt('sing', 'Sing an interval up')]], ['tol', 'one', 'In tune within', Model.TOLS.map(function (t) { return opt(t, '±' + t + '¢'); })],
        ['ivs', 'multi', 'Intervals to sing', Model.ALL12.map(function (s) { return opt(s, Model.IVS[s].id); }), 1]];
    }
    return [];
  }
  function customHtml(sk) {
    var c = customCfg(sk), h = '<div class="et-custom"><div class="et-ml">Your setup</div>';
    fieldsFor(sk).forEach(function (f) {
      var k = f[0], type = f[1], label = f[2], val = k === 'range' ? c.lo + ',' + c.hi : c[k], inner = '';
      if (type === 'multi' || type === 'one') {
        inner = f[3].map(function (o) {
          var on = type === 'multi' ? val.indexOf(o[0]) >= 0 : String(val) === String(o[0]);
          return '<button type="button" class="et-tg' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-act="cf" data-k="' + k + '" data-v="' + esc(o[0]) + '" data-t="' + typeof o[0] + '">' + esc(o[1]) + '</button>';
        }).join('');
      } else if (type === 'bool') {
        inner = '<button type="button" class="et-tg' + (val ? ' on' : '') + '" aria-pressed="' + !!val + '" data-act="cf" data-k="' + k + '" data-v="bool">' + (val ? 'On' : 'Off') + '</button>';
      } else if (type === 'len') {
        inner = Model.LEN_PRESETS.map(function (l) {
          var on = val[0] === l[0] && val[1] === l[1];
          return '<button type="button" class="et-tg' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-act="cf" data-k="len" data-v="' + l.join(',') + '">' + Model.lenText(l) + '</button>';
        }).join('');
      }
      h += '<div class="et-field"><span class="et-ml">' + esc(label) + '</span><div class="et-tgs">' + inner + '</div></div>';
    });
    return h + '<button type="button" class="et-btn" data-act="cf-reset">Copy level ' + Math.max(1, unlockedLvl(sk)) + '’s setup</button></div>';
  }
  function editCustom(k, raw, t) {
    var sk = P.skill, c = customCfg(sk), f = fieldsFor(sk).filter(function (x) { return x[0] === k; })[0];
    if (!f) return;
    var v = t === 'number' ? +raw : raw;
    if (f[1] === 'multi') {
      var arr = c[k].slice(), i = arr.indexOf(v);
      if (i >= 0) { if (arr.length <= (f[4] || 1)) { toast('Keep at least ' + (f[4] === 2 ? 'two' : 'one')); return; } arr.splice(i, 1); }
      else arr.push(v);
      c[k] = arr;
    } else if (f[1] === 'one') {
      if (k === 'range') { var p = String(raw).split(','); c.lo = +p[0]; c.hi = +p[1]; }
      else c[k] = v;
    } else if (f[1] === 'bool') c[k] = !c[k];
    else if (f[1] === 'len') c.len = String(raw).split(',').map(Number);
    P.prefs.custom[sk] = Model.normCfg(sk, c);
    P.prefs.lvl[sk] = 0;
    savePrefs();
    if (P.sess) endSession();
    paintSheet();
    render();
  }
  function hintsHtml() {
    var H = window.__EarTrainerHints, sk = P.hintSk || 'iv';
    if (!H) {
      if (!P.hintsLoading) {
        P.hintsLoading = true;
        var s = document.createElement('script');
        s.src = BASE + 'eartrainer-hints.js';
        s.onload = function () { if (P) { P.hintsLoading = false; if (P.sheet === 'hints') paintSheet(); } };
        s.onerror = function () { if (P) { P.hintsLoading = 'err'; if (P.sheet === 'hints') paintSheet(); } };
        document.head.appendChild(s);
      }
      return P.hintsLoading === 'err' ? '<p class="et-err">The theory sheet couldn’t load. Check your connection and try again.</p>' : '<p class="et-hint-l">Loading…</p>';
    }
    return '<div class="et-tabs sm" role="tablist">' + Model.SKILLS.map(function (s) {
      return '<button type="button" role="tab" class="et-tab' + (s.id === sk ? ' on' : '') + '" aria-selected="' + (s.id === sk) + '" data-act="htab" data-id="' + s.id + '" title="' + esc(s.name) + '">' + SK_ICO[s.id] + '<span>' + SHORT[s.id] + '</span></button>';
    }).join('') + '</div><div class="et-theory">' + (H[sk] || H.iv) + '</div>';
  }
  function seg(key, opts, cur) {
    return '<div class="et-tgs">' + opts.map(function (o) {
      var on = String(cur) === String(o[0]);
      return '<button type="button" class="et-tg' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-act="pref" data-k="' + key + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function settingsHtml() {
    var p = P.prefs;
    var h = '<div class="et-set">' +
      '<div class="et-field"><span class="et-ml">Sound</span>' + seg('timbre', Model.TIMBRES.map(function (t) { return [t.id, t.name]; }), p.timbre) + '</div>' +
      '<div class="et-field"><span class="et-ml">Volume</span><div class="et-slider"><input type="range" min="0" max="100" step="1" value="' + Math.round(p.vol * 100) + '" data-pref="vol" aria-label="Volume"><output>' + Math.round(p.vol * 100) + '%</output>' +
        '<button type="button" class="et-btn" data-act="test">' + ICO.play + '<span>Test</span></button></div></div>' +
      '<div class="et-field"><span class="et-ml">Tempo</span><div class="et-slider"><input type="range" min="50" max="160" step="5" value="' + p.bpm + '" data-pref="bpm" aria-label="Tempo"><output>' + p.bpm + ' bpm</output></div></div>' +
      '<div class="et-field"><span class="et-ml">Questions per session</span>' + seg('len', [[5, '5'], [10, '10'], [20, '20'], [30, '30']], p.len) + '</div>' +
      '<div class="et-field"><span class="et-ml">After a right answer</span>' + seg('auto', [[true, 'Go on by itself'], [false, 'Wait for me']], p.auto) + '</div>' +
      '<div class="et-field"><span class="et-ml">Degrees as</span>' + seg('solf', [[false, '1 2 3 numbers'], [true, 'do re mi solfège']], p.solf) + '</div>' +
      '<div class="et-field"><span class="et-ml">Melody answers on</span>' + seg('mdIn', [['deg', 'Degree buttons'], ['kbd', 'A keyboard']], p.mdIn) + '</div>' +
      '<div class="et-field"><span class="et-ml">Pitch match range</span>' + seg('voice', Model.VOICES.map(function (v) { return [v.id, v.name + ' ' + pmNoteName(v.lo) + '–' + pmNoteName(v.hi)]; }), p.voice) + '</div>' +
      (finePointer() ? '<div class="et-field"><span class="et-ml">Key hints on buttons</span>' + seg('keys', [[true, 'Show'], [false, 'Hide']], p.keys) + '</div>' : '') +
      '<p class="et-note"><b>Keys:</b> Space plays, R the reference, 1–9 0 - = answer (⇧ for the second row), Backspace undoes, Enter goes on, D compares, H opens the theory, Esc closes.</p>' +
      '<p class="et-note"><b>Sync:</b> progress follows your account when Sync is on. Each device keeps its own counters and the totals add them up, so nothing is counted twice.</p>' +
      (P.confirmReset ? '<div class="et-reset"><span>Erase all progress on every device?</span><button type="button" class="et-btn danger" data-act="reset-yes">Erase</button><button type="button" class="et-btn" data-act="reset-no">Keep</button></div>'
        : '<button type="button" class="et-btn danger quiet" data-act="reset">Reset progress…</button>') +
      '</div>';
    return h;
  }
  function setPref(k, raw) {
    var p = P.prefs, v = raw;
    if (k === 'len' || k === 'bpm') v = +raw;
    if (k === 'auto' || k === 'solf' || k === 'keys') v = raw === 'true';
    if (k === 'timbre' && !Model.TIMBRE[v]) return;
    p[k] = v;
    savePrefs();
    if (k === 'timbre') testSound();
    if (k === 'len' && P.sess && P.sess.phase !== 'sum') P.sess.n = Math.max(P.sess.i + (P.sess.phase === 'ask' ? 1 : 0), v);
    if (k === 'bpm' && P.sess && P.sess.q && P.sess.skill !== 'pm') { P.sess.R = Model.render(P.sess.q, { bpm: v }); P.sess.len = P.sess.R.len * 1000; }
    paintSheet();
    render();
  }
  function testSound() {
    play(Model.render({ skill: 'ch', ms: [48, 60, 64, 67, 72], style: 'arp' }, { bpm: Math.min(200, P.prefs.bpm * 1.4) }), 'demo');
  }

  // =========================================================================
  // Events
  // =========================================================================
  function go(view, skill) {
    if (!P) return;
    closeSheet();
    clearTimeout(P.autoT);
    stopPlay();
    if (skill && skill !== P.skill) { endSession(); P.skill = skill; }
    if (view === 'home') endSession();
    if (P.mic && (view !== 'practice' || P.skill !== 'pm')) micStop();
    // Back from the stats mid-question: time the answer from now.
    if (view === 'practice' && P.sess && P.sess.phase === 'ask') P.sess.t0 = performance.now() - P.sess.len;
    P.view = view;
    render();
    P.viewEl.scrollTop = 0;
  }
  function onClick(e) {
    if (!P) return;
    if (e.target === P.sheetEl) { closeSheet(); return; }      // tap outside the sheet
    var t = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!t || !P.el.contains(t)) {
      if (P.tipEl && !(e.target.closest && e.target.closest('[data-tip]'))) showTip(null);
      // tap outside the pad: drop a half-made chord answer
      var S0 = P.sess;
      if (S0 && S0.phase === 'ask' && (S0.sel.id || S0.sel.inv != null) && P.root.contains(e.target) && !e.target.closest('.et-pad')) { S0.sel = { id: null, inv: null }; paintPad(); }
      return;
    }
    var act = t.getAttribute('data-act'), S = P.sess;
    if (t.disabled || t.getAttribute('aria-disabled') === 'true') {
      if (act === 'pick') toast('Pass level ' + (+t.getAttribute('data-l') - 1) + ' to open this one');
      return;
    }
    switch (act) {
      case 'skill': go('practice', t.getAttribute('data-id')); break;
      case 'home': go('home'); break;
      case 'sback': go(P.statsFrom); break;
      case 'stats':
        if (P.view === 'stats') { go(P.statsFrom); break; }
        P.statsFrom = P.view === 'practice' ? 'practice' : 'home';
        if (P.statsFrom === 'practice') P.prefs.st = P.skill;
        go('stats'); break;
      case 'stab': P.prefs.st = t.getAttribute('data-id'); savePrefs(); render(); break;
      case 'htab': P.hintSk = t.getAttribute('data-id'); paintSheet(); P.sheetEl.querySelector('.et-sh-body').scrollTop = 0; break;
      case 'hints': if (P.sheet === 'hints') closeSheet(); else openSheet('hints'); break;
      case 'settings': if (P.sheet === 'settings') closeSheet(); else openSheet('settings'); break;
      case 'levels': openSheet('levels'); break;
      case 'sheet-x': closeSheet(); break;
      case 'start': startSession(); break;
      case 'play': if (S && S.q && S.phase !== 'sum') playQuestion(); else if (!S) startSession(); break;
      case 'ref': playRef(); break;
      case 'ans': onAnswerTap(t.getAttribute('data-v'), t.getAttribute('data-kind')); break;
      case 'undo': undoEntry(); break;
      case 'giveup': giveUp(); break;
      case 'next': nextQuestion(); break;
      case 'yours': case 'right': case 'cmp': hear(act); break;
      case 'again': if (S && S.lvl) { P.prefs.lvl[P.skill] = S.lvl; savePrefs(); } startSession(); break;
      case 'nextlvl': if (S && S.lvl) { P.prefs.lvl[P.skill] = S.lvl + 1; savePrefs(); } startSession(); break;
      case 'demo': demo(t.getAttribute('data-k')); break;
      case 'mic': micStart(); break;
      case 'micstop': micStop(); render(); break;
      case 'pick': {
        var l = +t.getAttribute('data-l');
        P.prefs.lvl[P.skill] = l;
        if (l === 0 && !P.prefs.custom[P.skill]) P.prefs.custom[P.skill] = customCfg(P.skill);
        savePrefs();
        endSession();
        if (l) closeSheet();
        else { paintSheet(); var cu = P.sheetEl.querySelector('.et-custom'); if (cu && cu.scrollIntoView) cu.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
        render();
        break;
      }
      case 'cf': editCustom(t.getAttribute('data-k'), t.getAttribute('data-v'), t.getAttribute('data-t')); break;
      case 'cf-reset': P.prefs.custom[P.skill] = Model.levelCfg(P.skill, Math.max(1, unlockedLvl(P.skill))); savePrefs(); endSession(); paintSheet(); render(); break;
      case 'pref': setPref(t.getAttribute('data-k'), t.getAttribute('data-v')); break;
      case 'test': testSound(); break;
      case 'reset': P.confirmReset = true; paintSheet(); break;
      case 'reset-no': P.confirmReset = false; paintSheet(); break;
      case 'reset-yes':
        D.data = Model.reset(D.data, nowSec()); D.T = Model.totals(D.data); persistNow();
        P.confirmReset = false; endSession(); closeSheet(); go('home'); toast('Progress erased', 'success'); break;
    }
    if (P && P.tipEl && act !== 'stab') showTip(null);
  }
  function onInput(e) {
    var t = e.target, k = t && t.getAttribute && t.getAttribute('data-pref');
    if (!k || !P) return;
    var out = t.parentNode.querySelector('output');
    if (k === 'vol') { P.prefs.vol = clamp(+t.value / 100, 0, 1); if (out) out.textContent = t.value + '%'; setVolume(P.prefs.vol); }
    if (k === 'bpm') { P.prefs.bpm = clamp(+t.value, 50, 160); if (out) out.textContent = t.value + ' bpm'; if (P.sess && P.sess.q && P.sess.skill !== 'pm') { P.sess.R = Model.render(P.sess.q, { bpm: P.prefs.bpm }); P.sess.len = P.sess.R.len * 1000; } }
    savePrefs();
  }
  function onOver(e) {
    if (!P || P.view !== 'stats' || e.pointerType === 'touch') return;
    var t = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (t !== P.tipEl) showTip(t);
  }
  function onStatsTap(e) {
    if (!P || P.view !== 'stats') return;
    var t = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (t && e.pointerType !== 'mouse') showTip(t === P.tipEl ? null : t);
  }
  function onKey(e) {
    if (!P || isMin()) return;
    var k = e.key, tg = e.target, tag = tg && tg.tagName;
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (P.tipEl) showTip(null);
      else if (P.sheet) closeSheet();
      else if (P.view === 'practice' && P.sess && P.sess.phase !== 'sum' && (P.sess.entry.length || P.sess.sel.id || P.sess.sel.inv != null)) undoAll();
      else if (P.view !== 'home') go(P.view === 'stats' ? P.statsFrom : 'home');
      else closePanel();
      return;
    }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (tg && tg.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (P.sheet) return;
    var S = P.sess, handled = true;
    if (P.view === 'home') {
      var n = /^Digit([1-7])$/.exec(e.code);
      if (n) go('practice', Model.SKILLS[+n[1] - 1].id);
      else if (k === 's' || k === 'S') { P.statsFrom = 'home'; go('stats'); }
      else handled = false;
    } else if (P.view === 'practice') {
      var mapped = P.keymap && S && S.phase === 'ask' ? P.keymap[(e.shiftKey ? 'S' : '') + e.code] : null;
      if (mapped && S.skill !== 'pm') onAnswerTap(String(mapped.v), mapped.kind);
      else if (k === ' ' || k === 'Spacebar') {
        if (tag === 'BUTTON' && tg !== P.root) handled = false;      // a focused button: Space presses it
        else if (!S) startSession(); else if (S.phase !== 'sum') playQuestion(); else handled = false;
      }
      else if (k === 'Enter') {
        if (tag === 'BUTTON' && tg !== P.root) handled = false;      // let a focused button activate
        else if (!S) startSession();
        else if (S.phase === 'done') nextQuestion();
        else if (S.phase === 'sum') { var nb = q1('.et-sumv .et-btn.pri'); if (nb) nb.click(); }
        else handled = false;
      }
      else if ((k === 'r' || k === 'R') && S) playRef();
      else if ((k === 'd' || k === 'D') && S && S.phase === 'done') hear('cmp');
      else if (k === 'Backspace' && S) undoEntry();
      else if (k === 'h' || k === 'H' || k === '?') openSheet('hints');
      else if (k === 'l' || k === 'L') openSheet('levels');
      else handled = false;
    } else handled = false;
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }
  function undoAll() { var S = P.sess; S.entry = []; S.sel = { id: null, inv: null }; paintSlots(); paintPad(); }
  function onVis() {
    if (!P) return;
    if (hidden()) { stopRaf(); flushData(); }
    else { startRaf(); if (P.dirty) { P.dirty = false; render(); } }
  }
  function onMinimize() { stopPlay(); if (P.mic) { micStop(); P.dirty = true; } stopRaf(); flushData(); }
  function onRestore() { if (P.dirty) { P.dirty = false; render(); } startRaf(); }
  function onPageHide() { flushData(); flushPrefs(); }

  // =========================================================================
  // Open / close
  // =========================================================================
  function closePanel() {
    if (!P) return;
    var el = P.el;
    el.remove();
    if (el._onClose) el._onClose();
  }
  function cleanup() {
    if (!P) return;
    clearTimeout(P.autoT); clearTimeout(P.idleT);
    stopRaf();
    stopPlay();
    micStop();
    if (P.silent) { try { P.silent.pause(); } catch (e) {} }
    playbackSession(false);
    flushPrefs();
    flushData();
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', onPageHide);
    closeAudio();
    P = null;
  }
  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) { if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; } closePanel(); if (ex.parentNode) ex.remove(); return; }
    loadData();
    var el = Cade.mkPanel(PANEL_ID, TITLE, '<div class="et" tabindex="-1"><div class="et-view"></div>' +
      '<div class="et-sheet" hidden><div class="et-sh-card" role="dialog" aria-modal="true" aria-label="Sheet"><div class="et-sh-head"><b class="et-sh-t"></b>' +
      '<button type="button" class="et-ib et-sh-x" data-act="sheet-x" title="Close (Esc)" aria-label="Close">×</button></div><div class="et-sh-body"></div></div></div></div>');
    var tools = document.createElement('div');
    tools.className = 'et-hd';
    tools.innerHTML = '<button type="button" class="et-ib" data-act="stats" title="Progress" aria-label="Progress">' + ICO.stats + '</button>' +
      '<button type="button" class="et-ib" data-act="hints" title="Theory (H)" aria-label="Theory">' + ICO.hint + '</button>' +
      '<button type="button" class="et-ib" data-act="settings" title="Settings" aria-label="Settings">' + ICO.gear + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var root = el.querySelector('.et');
    P = {
      el: el, root: root, viewEl: root.querySelector('.et-view'), sheetEl: root.querySelector('.et-sheet'), tools: tools,
      prefs: loadPrefs(), view: 'home', skill: null, sess: null, sheet: null, tk: null, raf: 0, mic: null, keymap: {},
      autoT: 0, idleT: 0, prefT: 0, tipEl: null, dirty: false, lastQuiet: 0, statsFrom: 'home'
    };
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('mousedown', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (b && !b.closest('.et-sheet') && e.button === 0) e.preventDefault();
    });
    el.addEventListener('input', onInput);
    el.addEventListener('keydown', onKey);
    el.addEventListener('pointerover', onOver);
    el.addEventListener('pointerup', onStatsTap);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    P.viewEl.addEventListener('scroll', function () { if (P && P.tipEl) showTip(null); }, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onPageHide);
    render();
    try { root.focus({ preventScroll: true }); } catch (e) {}
  }

  // A hook for checks in the browser (an offline render of a question, the model).
  window.__cadeEarTrainer = { Model: Model, renderOffline: renderOffline, question: function () { return P && P.sess ? P.sess.q : null; } };

  Cade.registerWidget({
    name: NAME,
    description: 'Learn intervals, chords, scales, progressions & melodies by ear — adaptive drills, levels, stats, pitch match',
    icon: '👂',
    tags: 'game,learning,ear training,music,intervals,chords,scales,modes,progressions,roman numerals,melodic dictation,solfege,scale degrees,pitch,tuner,sing,theory,piano,training',
    open: open
  });
})();
