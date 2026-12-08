/* Beat Tap — engine: no DOM, no Web Audio, deterministic.
 *
 * Songs. Every track is composed from its own seed: an arrangement (intro,
 * verse, chorus, verse, chorus, bridge, chorus, outro) sized to 1.5–3 min at
 * the track's tempo, chord progressions per section, then four parts — drums
 * (pattern strings per style, fills, crashes), bass, chords (voice-led into
 * one octave) and a lead built from a 2-bar motif (rhythm cells + a contour
 * that snaps to chord tones on strong beats, repeated A A′ A cadence). Time is
 * counted in 16th-note steps; step → seconds applies the style's swing.
 * buildSong() returns the parts plus one time-sorted event list for the audio
 * scheduler (beattap-audio.js).
 *
 * Charts are generated from those events, not from audio: every step gets a
 * salience (kick, snare, chord change, lead onset, …), each section takes its
 * most salient steps up to a density target (by difficulty, section energy
 * and tempo) under a grid and a minimum gap, lanes follow the lead's pitch
 * contour (kick left, snare right otherwise), long lead / chord notes become
 * holds, and strong downbeats become two-note chords on Hard / Expert. Rules
 * that keep charts playable — density cap, jack gap per lane, no notes inside
 * a hold's lane, one hold at a time, no chords during holds — are enforced
 * while building and re-checked by validateChart().
 *
 * Play judges presses against a chart in "virtual" song time (practice can
 * slow the song down and loop a section; windows stay in real milliseconds).
 * Also here: score, combo multiplier, accuracy, grade, health, latency
 * calibration, settings normalization and the merge-by-max of personal bests.
 *
 * Exported for node tests (module.exports) and for the widget as
 * window.__BeatTapEngine. All names and music are original.
 */
(function (root) {
  'use strict';

  var VERSION = 1;

  // ===========================================================================
  // Seeded random
  // ===========================================================================
  function hash32(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function sub(seed, name) { return rng((seed ^ hash32(name)) >>> 0); }
  function pick(r, a) { return a[Math.floor(r() * a.length) % a.length]; }
  function wpick(r, items, weights) {
    var tot = 0, i;
    for (i = 0; i < weights.length; i++) tot += weights[i];
    var x = r() * tot;
    for (i = 0; i < weights.length; i++) { x -= weights[i]; if (x < 0) return items[i]; }
    return items[items.length - 1];
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  // ===========================================================================
  // Music theory
  // ===========================================================================
  var SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10]
  };
  var PC_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  function degMidi(tonic, scale, deg) {
    var n = scale.length, o = Math.floor(deg / n);
    return tonic + 12 * o + scale[deg - o * n];
  }
  // Fold a midi note into [lo, lo + 12).
  function fold(m, lo) { while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; }
  function chordNotes(tonic, scale, deg, sevenths, lo) {
    var out = [degMidi(tonic, scale, deg), degMidi(tonic, scale, deg + 2), degMidi(tonic, scale, deg + 4)];
    if (sevenths) out.push(degMidi(tonic, scale, deg + 6));
    for (var i = 0; i < out.length; i++) out[i] = fold(out[i], lo);
    out.sort(function (a, b) { return a - b; });
    return out;
  }
  // The chord tone (degree d, d+2, d+4 in any octave) nearest to `deg`.
  function nearestChordTone(deg, cd) {
    var best = deg, bd = 1e9;
    for (var o = -3; o <= 3; o++) {
      for (var k = 0; k < 3; k++) {
        var c = cd + 2 * k + 7 * o, d = Math.abs(c - deg);
        if (d < bd || (d === bd && c < best)) { bd = d; best = c; }
      }
    }
    return best;
  }

  // ===========================================================================
  // Styles
  // Drum pattern strings: one char per 16th; X accent, x hit, o ghost.
  // Kinds: k kick, s snare, c clap, h hat, o open hat, r rim, p shaker, t tom.
  // Bass strings: r root, 3 third, 5 fifth, 7 seventh, 8 octave, - holds, . rest.
  // Chord strings: x hit, - holds, . rest ("arp" plays one chord tone per hit).
  // ===========================================================================
  var DK = { k: 0, s: 1, c: 2, h: 3, o: 4, r: 5, p: 6, t: 7, x: 8 };
  var DRUM_NAMES = ['kick', 'snare', 'clap', 'hat', 'ohat', 'rim', 'shaker', 'tom', 'crash'];
  var BASS_OFF = { r: 0, 3: 2, 5: 4, 7: 6, 8: 7 };

  var STYLES = {
    synthwave: {
      label: 'Synthwave', hue: 'purple', meter: 4, swing: 0, scale: 'minor', harm: 1, sevenths: false,
      kit: 'analog', bass: 'saw', chords: 'pad', lead: 'saw', fill: 'tom', mix: [0.85, 0.62, 0.36, 0.42],
      progs: { verse: [[0, 5, 2, 6], [0, 6, 5, 6]], chorus: [[5, 2, 6, 0], [5, 6, 0, 0]], bridge: [[3, 4, 5, 6], [3, 0, 4, 4]] },
      dr: {
        verse: { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
        chorus: { k: 'x...x...x...x...', s: '....X.......X...', h: 'x.x.x.x.x.x.x.x.', o: '..............x.' },
        bridge: { k: 'x...............', s: '........x.......', h: 'x...x...x...x...' }
      },
      bp: { verse: 'r-r-r-r-r-r-r-r-', chorus: 'r-r-r-r-r-r-8-r-' },
      cr: { verse: 'x---------------', chorus: 'x-------x-------' },
      ld: { lo: 0, hi: 9, dens: { verse: 0.4, chorus: 0.6, bridge: 0.22 }, legato: 0.92 }
    },
    chip: {
      label: 'Chip-pop', hue: 'pink', meter: 4, swing: 0, scale: 'major', harm: 1, sevenths: false,
      kit: 'chip', bass: 'pulse', chords: 'arp', lead: 'square', fill: 'snare', mix: [0.7, 0.5, 0.28, 0.4],
      progs: { verse: [[0, 4, 5, 3], [0, 5, 3, 4]], chorus: [[3, 4, 0, 5], [3, 4, 2, 5]], bridge: [[5, 3, 0, 4], [1, 4, 0, 0]] },
      dr: {
        verse: { k: 'x.....x...x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
        chorus: { k: 'x...x...x...x...', s: '....x.......x.x.', h: 'xxx.xxx.xxx.xxx.' },
        bridge: { k: 'x.......x.......', s: '....x.......x...', h: 'x...x...x...x...' }
      },
      bp: { verse: 'r-8-r-8-r-8-r-8-', chorus: 'r-8-r-8-r-8-5-8-' },
      cr: { verse: 'x.x.x.x.x.x.x.x.', chorus: 'x.x.x.x.x.x.x.x.' },
      ld: { lo: 2, hi: 11, dens: { verse: 0.5, chorus: 0.7, bridge: 0.3 }, legato: 0.8 }
    },
    lofi: {
      label: 'Lo-fi', hue: 'amber', meter: 4, swing: 0.22, scale: 'major', harm: 1, sevenths: true,
      kit: 'dusty', bass: 'sub', chords: 'epiano', lead: 'bell', fill: 'snare', mix: [0.8, 0.72, 0.42, 0.36],
      progs: { verse: [[1, 4, 0, 0], [0, 5, 1, 4]], chorus: [[3, 2, 1, 4], [3, 4, 2, 5]], bridge: [[5, 1, 4, 0], [3, 3, 2, 5]] },
      dr: {
        verse: { k: 'x......x..x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xo' },
        chorus: { k: 'x......x.xx.....', s: '....x.......x..o', h: 'x.xox.x.x.xox.x.' },
        bridge: { k: 'x.........x.....', s: '........x.......', h: 'x.x.x.x.x.x.x.x.' }
      },
      bp: { verse: 'r-----5-..r---..', chorus: 'r-----5-..r--3-.' },
      cr: { verse: 'x-------..x-----', chorus: 'x-------..x-----' },
      ld: { lo: 2, hi: 10, dens: { verse: 0.3, chorus: 0.45, bridge: 0.18 }, legato: 0.85 }
    },
    house: {
      label: 'House', hue: 'blue', meter: 4, swing: 0, scale: 'minor', harm: 1, sevenths: true,
      kit: 'analog', bass: 'pluck', chords: 'stab', lead: 'pluck', fill: 'snare', mix: [0.85, 0.62, 0.36, 0.4],
      progs: { verse: [[0, 0, 5, 6], [0, 3, 6, 5]], chorus: [[0, 5, 6, 4], [3, 0, 6, 5]], bridge: [[5, 6, 0, 0], [3, 4, 5, 5]] },
      dr: {
        verse: { k: 'x...x...x...x...', c: '....x.......x...', o: '..x...x...x...x.', h: 'o.o.o.o.o.o.o.o.' },
        chorus: { k: 'x...x...x...x...', c: '....x.......x...', o: '..x...x...x...x.', h: 'oxoxoxoxoxoxoxox', p: 'x.x.x.x.x.x.x.x.' },
        bridge: { c: '....x.......x...', o: '..x...x...x...x.' }
      },
      bp: { verse: '..r-..r-..r-..r-', chorus: '..r-..r-..8-..r-' },
      cr: { verse: 'x-.x-.x-........', chorus: 'x-.x-.x-..x-.x-.' },
      ld: { lo: 0, hi: 9, dens: { verse: 0.35, chorus: 0.55, bridge: 0.22 }, legato: 0.6 }
    },
    dnb: {
      label: 'Drum & bass', hue: 'teal', meter: 4, swing: 0, scale: 'minor', harm: 2, sevenths: false,
      kit: 'tight', bass: 'reese', chords: 'pad', lead: 'bell', fill: 'snare', mix: [0.85, 0.6, 0.32, 0.38],
      progs: { verse: [[0, 5, 3, 4], [0, 6, 5, 4]], chorus: [[5, 6, 0, 0], [5, 3, 0, 4]], bridge: [[3, 5, 6, 4], [2, 6, 3, 4]] },
      dr: {
        verse: { k: 'x.........x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
        chorus: { k: 'x.........xx....', s: '....x..o....x..o', h: 'x.xxx.xxx.xxx.xx', o: '..............x.' },
        bridge: { k: 'x...............', s: '........x.......', h: '..x...x...x...x.' }
      },
      bp: { verse: 'r-------..r-----', chorus: 'r-----r-..r---5-' },
      cr: { verse: 'x---------------', chorus: 'x---------------' },
      ld: { lo: 0, hi: 11, dens: { verse: 0.3, chorus: 0.48, bridge: 0.18 }, legato: 0.9 }
    },
    waltz: {
      label: 'Waltz', hue: 'green', meter: 3, swing: 0, scale: 'major', harm: 1, sevenths: false,
      kit: 'brush', bass: 'sub', chords: 'epiano', lead: 'flute', fill: 'tom', mix: [0.6, 0.7, 0.42, 0.48],
      progs: { verse: [[0, 3, 4, 0], [0, 5, 1, 4]], chorus: [[3, 0, 4, 0], [3, 4, 2, 5]], bridge: [[5, 2, 3, 4], [1, 4, 0, 5]] },
      dr: {
        verse: { k: 'x...........', r: '....x...x...', p: 'x.x.x.x.x.x.' },
        chorus: { k: 'x...........', s: '....o...o...', r: '....x...x...', p: 'x.x.x.x.x.x.' },
        bridge: { k: 'x...........', p: 'x...x...x...' }
      },
      bp: { verse: 'r---........', chorus: 'r---........', alt: '5---........' },
      cr: { verse: '....x---x---', chorus: '....x---x---' },
      ld: { lo: 2, hi: 11, dens: { verse: 0.3, chorus: 0.45, bridge: 0.2 }, legato: 0.95 }
    },
    funk: {
      label: 'Funk', hue: 'orange', meter: 4, swing: 0, scale: 'dorian', harm: 1, sevenths: true,
      kit: 'analog', bass: 'pluck', chords: 'clav', lead: 'square', fill: 'snare', mix: [0.85, 0.7, 0.32, 0.36],
      progs: { verse: [[0, 3, 0, 3], [0, 6, 3, 0]], chorus: [[3, 4, 0, 0], [6, 3, 0, 0]], bridge: [[2, 3, 6, 4], [6, 6, 3, 4]] },
      dr: {
        verse: { k: 'x..x..x...x.....', s: '....x..o.o..x..o', h: 'xoxoxoxoxoxoxoxo' },
        chorus: { k: 'x..x..x...x..x..', s: '....x..o.o..x..o', h: 'xoxoxoxoxoxoxoxo', o: '......x.........' },
        bridge: { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' }
      },
      bp: { verse: 'r-.8..r-.r..5-7.', chorus: 'r-.8..r-.r..5-8.' },
      cr: { verse: '..x..x....x..x..', chorus: '..x..x.x..x..x.x' },
      ld: { lo: 0, hi: 9, dens: { verse: 0.45, chorus: 0.6, bridge: 0.28 }, legato: 0.55 }
    },
    bossa: {
      label: 'Bossa', hue: 'green', meter: 4, swing: 0, scale: 'major', harm: 1, sevenths: true,
      kit: 'brush', bass: 'sub', chords: 'epiano', lead: 'flute', fill: 'tom', mix: [0.6, 0.72, 0.4, 0.46],
      progs: { verse: [[0, 1, 4, 0], [0, 5, 1, 4]], chorus: [[3, 2, 1, 4], [3, 3, 2, 5]], bridge: [[1, 4, 0, 5], [5, 1, 4, 4]] },
      dr: {
        verse: { k: 'x..x....x..x....', r: 'x..x..x...x..x..', p: 'oxoxoxoxoxoxoxox' },
        chorus: { k: 'x..x....x..x....', r: 'x..x..x...x..x..', p: 'oxoxoxoxoxoxoxox', s: '............o...' },
        bridge: { k: 'x.......x.......', r: 'x..x..x...x..x..', p: 'o.o.o.o.o.o.o.o.' }
      },
      bp: { verse: 'r--5-...5--r-...', chorus: 'r--5-...5--r-...' },
      cr: { verse: 'x-.x-.x-..x-.x-.', chorus: 'x-.x-.x-..x-.x-.' },
      ld: { lo: 0, hi: 9, dens: { verse: 0.35, chorus: 0.5, bridge: 0.22 }, legato: 0.9 }
    },
    disco: {
      label: 'Nu-disco', hue: 'pink', meter: 4, swing: 0, scale: 'minor', harm: 1, sevenths: false,
      kit: 'analog', bass: 'pluck', chords: 'strings', lead: 'saw', fill: 'tom', mix: [0.85, 0.66, 0.3, 0.38],
      progs: { verse: [[0, 3, 6, 2], [0, 6, 5, 6]], chorus: [[0, 6, 5, 4], [3, 6, 2, 5]], bridge: [[3, 6, 2, 5], [5, 6, 0, 0]] },
      dr: {
        verse: { k: 'x...x...x...x...', s: '....x.......x...', h: 'oxoxoxoxoxoxoxox', o: '..x...x...x...x.' },
        chorus: { k: 'x...x...x...x...', s: '....x.......x...', c: '....x.......x...', h: 'oxoxoxoxoxoxoxox', o: '..x...x...x...x.' },
        bridge: { k: 'x...x...x...x...', o: '..x...x...x...x.' }
      },
      bp: { verse: 'r-8-r-8-r-8-r-8-', chorus: 'r-8-r-8-r-8-5-8-' },
      cr: { verse: 'x-------x-------', chorus: 'x-------x-------' },
      ld: { lo: 2, hi: 11, dens: { verse: 0.4, chorus: 0.6, bridge: 0.28 }, legato: 0.8 }
    },
    boombap: {
      label: 'Boom bap', hue: 'amber', meter: 4, swing: 0.14, scale: 'minor', harm: 1, sevenths: true,
      kit: 'dusty', bass: 'sub', chords: 'epiano', lead: 'bell', fill: 'snare', mix: [0.88, 0.72, 0.38, 0.34],
      progs: { verse: [[0, 5, 3, 4], [0, 0, 5, 6]], chorus: [[5, 3, 0, 4], [5, 6, 0, 0]], bridge: [[3, 6, 2, 5], [3, 4, 5, 6]] },
      dr: {
        verse: { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
        chorus: { k: 'x......xx.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xx', r: '..........x.....' },
        bridge: { k: 'x.........x.....', s: '....x.......x...', h: 'x...x...x...x...' }
      },
      bp: { verse: 'r-----..r-r-....', chorus: 'r-----..r-r-..5-' },
      cr: { verse: 'x-------x-------', chorus: 'x-------x-------' },
      ld: { lo: 0, hi: 9, dens: { verse: 0.3, chorus: 0.45, bridge: 0.2 }, legato: 0.8 }
    }
  };

  // The tracks. Names, seeds and keys are original.
  var SONGS = [
    { id: 'neon-tidepool', name: 'Neon Tidepool', style: 'synthwave', bpm: 110, tonic: 9, seed: 0x51A7E0 },
    { id: 'pocket-comet', name: 'Pocket Comet', style: 'chip', bpm: 140, tonic: 0, seed: 0xC0FE77 },
    { id: 'window-seat', name: 'Window Seat', style: 'lofi', bpm: 85, tonic: 5, seed: 0x7A11E5 },
    { id: 'lantern-floor', name: 'Lantern Floor', style: 'house', bpm: 124, tonic: 7, seed: 0x4E0B12 },
    { id: 'glass-rapids', name: 'Glass Rapids', style: 'dnb', bpm: 172, tonic: 2, seed: 0x9A55D3 },
    { id: 'carousel-at-dusk', name: 'Carousel at Dusk', style: 'waltz', bpm: 144, tonic: 10, seed: 0x3C0A75 },
    { id: 'copper-kites', name: 'Copper Kites', style: 'funk', bpm: 104, tonic: 4, seed: 0x2B1D08 },
    { id: 'paper-harbor', name: 'Paper Harbor', style: 'bossa', bpm: 132, tonic: 2, seed: 0x6F3A91 },
    { id: 'velvet-switchback', name: 'Velvet Switchback', style: 'disco', bpm: 116, tonic: 11, seed: 0x1D15C0 },
    { id: 'moss-and-signal', name: 'Moss & Signal', style: 'boombap', bpm: 90, tonic: 0, seed: 0x8B0B1A }
  ];
  // Output trim per style (dB), measured so the songs sit at a similar loudness.
  var TRIM_DB = { chip: 3, house: 1, lofi: -3, boombap: -3, bossa: -2.5, waltz: -1.5 };
  function songDef(id) { for (var i = 0; i < SONGS.length; i++) if (SONGS[i].id === id) return SONGS[i]; return null; }

  // ===========================================================================
  // Arrangement & timing
  // ===========================================================================
  var FORM = [['intro', 4], ['verse', 8], ['chorus', 8], ['verse', 8], ['chorus', 8], ['bridge', 8], ['chorus', 8], ['outro', 4]];
  var MIN_SEC = 90, MAX_SEC = 180;
  var SEC_LABEL = { intro: 'Intro', verse: 'Verse', chorus: 'Chorus', bridge: 'Bridge', outro: 'Outro' };

  function barSecOf(def) { return STYLES[def.style].meter * 60 / def.bpm; }
  function arrange(def) {
    var r = sub(def.seed, 'form'), barSec = barSecOf(def);
    var target = 110 + Math.floor(r() * 40);
    var k = target / barSec / 56, i;
    var secs = FORM.map(function (f) { return { name: f[0], bars: Math.max(4, Math.round(f[1] * k / 4) * 4) }; });
    function total() { var b = 0; for (var j = 0; j < secs.length; j++) b += secs[j].bars; return b * barSec; }
    var guard = 0;
    while (total() > MAX_SEC - 4 && guard++ < 40) {
      var big = -1;
      for (i = 1; i < secs.length - 1; i++) if (secs[i].bars > 4 && (big < 0 || secs[i].bars > secs[big].bars)) big = i;
      if (big < 0) break;
      secs[big].bars -= 4;
    }
    while (total() < MIN_SEC + 4 && guard++ < 80) {
      var sm = -1;
      for (i = 0; i < secs.length; i++) if (secs[i].name === 'chorus' && (sm < 0 || secs[i].bars < secs[sm].bars)) sm = i;
      secs[sm].bars += 4;
    }
    var count = {}, bar = 0;
    secs.forEach(function (s) { count[s.name] = (count[s.name] || 0) + 1; });
    var seen = {};
    secs.forEach(function (s, idx) {
      seen[s.name] = (seen[s.name] || 0) + 1;
      s.label = SEC_LABEL[s.name] + (count[s.name] > 1 ? ' ' + seen[s.name] : '');
      s.idx = idx; s.bar0 = bar; bar += s.bars;
    });
    return secs;
  }
  // Swing delays every odd 16th by a fraction of a 16th.
  function stepTime(s, stepSec, swing) { return s * stepSec + ((s & 1) ? swing * stepSec : 0); }
  function songMeta(def) {
    var st = STYLES[def.style], secs = arrange(def), bars = 0;
    secs.forEach(function (s) { bars += s.bars; });
    var scaleName = st.scale === 'major' ? 'major' : st.scale === 'minor' ? 'minor' : 'dorian';
    return {
      id: def.id, name: def.name, style: def.style, styleLabel: st.label, hue: st.hue, bpm: def.bpm, meter: st.meter,
      key: PC_NAMES[def.tonic] + ' ' + scaleName, bars: bars, dur: bars * barSecOf(def),
      sections: secs.map(function (s) { return { name: s.name, label: s.label, bars: s.bars }; })
    };
  }

  // ===========================================================================
  // Song generation
  // ===========================================================================
  var CELLS = [[], [0], [0, 2], [2], [0, 3], [0, 2, 3], [0, 1, 2], [0, 1, 2, 3]];
  function cellWeights(d, longish) {
    if (longish) return [0.9, 1.4, 0.35, 0.15, 0.1, 0, 0, 0];
    return [1.3 * (1 - d), 1, 0.3 + 1.2 * d, 0.25 + 0.3 * d, 0.15 + 0.5 * d, 0.55 * d, 0.35 * d, 0.2 * d * d];
  }
  var DELTAS = [0, 1, -1, 2, -2, 3, -3, 4, -4], DELTA_W = [0.18, 0.24, 0.24, 0.1, 0.1, 0.05, 0.05, 0.02, 0.02];

  // A 2-bar motif: onsets (steps from the block start), lengths, and a contour.
  function makeMotif(r, meter, dens, legato, longish) {
    var beats = 2 * meter, barSteps = meter * 4, blockSteps = 2 * barSteps, w = cellWeights(dens, longish), on = [], b, i;
    for (b = 0; b < beats; b++) {
      var cell = wpick(r, CELLS, w);
      if (b === 0 && cell.indexOf(0) !== 0) cell = longish ? [0] : wpick(r, [[0], [0, 2], [0, 3]], [1, 1, 0.5]);
      if (longish && b > 0 && on.length && on[on.length - 1] === (b - 1) * 4 && r() < 0.6) cell = [];   // half notes
      for (i = 0; i < cell.length; i++) on.push(b * 4 + cell[i]);
    }
    if (on.length > 2 && on[on.length - 1] >= blockSteps - 2 && r() < 0.7) on.pop();   // breathe before the next block
    var len = [], cap = longish ? 12 : 8;
    for (i = 0; i < on.length; i++) {
      var next = i + 1 < on.length ? on[i + 1] : blockSteps, gap = next - on[i];
      len.push(clamp(Math.round(gap * legato), 1, Math.min(cap, gap)));
    }
    var con = [0];
    for (i = 1; i < on.length; i++) con.push(wpick(r, DELTAS, DELTA_W));
    return { on: on, len: len, con: con };
  }
  function varyContour(r, con) {
    var out = con.slice();
    for (var i = 1; i < out.length; i++) if (r() < 0.3) out[i] = out[i] === 0 ? (r() < 0.5 ? 1 : -1) : -out[i];
    return out;
  }

  function buildSong(def) {
    var st = STYLES[def.style], meter = st.meter, barSteps = meter * 4, scale = SCALES[st.scale];
    var beatSec = 60 / def.bpm, stepSec = beatSec / 4, barSec = beatSec * meter, swing = st.swing || 0;
    var secs = arrange(def), totalBars = 0, i, j, b;
    secs.forEach(function (s) { totalBars += s.bars; });
    var totalSteps = totalBars * barSteps;
    var tonicMid = 55 + ((def.tonic - 7 + 12) % 12);        // G3..F♯4 — the chords' tonic
    var bassTonic = 33 + ((def.tonic - 9 + 12) % 12);       // A1..G♯2
    var leadTonic = 60 + def.tonic;                          // C4..B4
    function T(s) { return stepTime(s, stepSec, swing); }

    secs.forEach(function (s) {
      s.s0 = s.bar0 * barSteps; s.s1 = (s.bar0 + s.bars) * barSteps;
      s.t0 = T(s.s0); s.t1 = T(s.s1);
    });

    // ---- harmony: a scale degree per bar ----
    var rh = sub(def.seed, 'harmony');
    var prog = { verse: pick(rh, st.progs.verse), chorus: pick(rh, st.progs.chorus), bridge: pick(rh, st.progs.bridge) };
    var barChord = new Array(totalBars);
    secs.forEach(function (s) {
      var p = s.name === 'chorus' || s.name === 'outro' ? prog.chorus : s.name === 'bridge' ? prog.bridge : prog.verse;
      for (b = 0; b < s.bars; b++) barChord[s.bar0 + b] = p[Math.floor(b / st.harm) % p.length];
    });
    barChord[totalBars - 1] = 0;
    if (totalBars > 1 && barChord[totalBars - 2] === 0) barChord[totalBars - 2] = 4;   // V → I at the very end

    var drums = [], bass = [], chords = [], lead = [], changes = [];
    function ev(arr, s, len, extra) {
      var o = { s: s, t: T(s), len: len, d: T(s + len) - T(s) };
      for (var k in extra) o[k] = extra[k];
      arr.push(o);
    }
    function velOf(c) { return c === 'X' ? 1 : c === 'o' ? 0.42 : 0.8; }

    // ---- drums ----
    function drumBar(bar, pats, s0, from, to) {
      for (var kind in pats) {
        var p = pats[kind];
        if (!p) continue;
        var reps = p.length / barSteps, off = (bar % reps) * barSteps;
        for (var q = from; q < to; q++) {
          var c = p.charAt(off + q);
          if (c !== '.' && c !== '') ev(drums, s0 + q, 1, { k: DK[kind], v: velOf(c) });
        }
      }
    }
    var rd = sub(def.seed, 'drums');
    secs.forEach(function (s, si) {
      var pv = st.dr.verse, pats = s.name === 'chorus' ? st.dr.chorus : s.name === 'bridge' ? st.dr.bridge : pv;
      for (b = 0; b < s.bars; b++) {
        var bar = s.bar0 + b, s0 = bar * barSteps, last = b === s.bars - 1, use = pats;
        if (s.name === 'intro') {
          use = b < s.bars / 2 ? { h: pv.h, p: pv.p } : { k: pv.k, h: pv.h, p: pv.p, r: pv.r };
          if (b < s.bars / 2) ev(drums, s0, 1, { k: DK.k, v: 0.7 });
        } else if (s.name === 'outro') {
          if (b >= s.bars - 2) use = { h: b === s.bars - 1 ? null : (pv.h || pv.p) };
        }
        var fillLen = last && s.name !== 'outro' ? 4 : 0;
        drumBar(bar, use, s0, 0, barSteps - fillLen);
        if (fillLen) {
          var kind = st.fill === 'tom' && rd() < 0.7 ? DK.t : DK.s;
          for (j = 0; j < fillLen; j++) {
            if (j % 2 === 1 && fillLen === 4 && rd() < 0.25) continue;
            ev(drums, s0 + barSteps - fillLen + j, 1, { k: kind, v: 0.45 + 0.5 * j / (fillLen - 1) });
          }
        }
        if (s.name === 'outro' && b >= s.bars - 2) ev(drums, s0, 1, { k: DK.k, v: 0.9 });
      }
      if (si > 0) ev(drums, s.s0, 1, { k: DK.x, v: 0.8 });
    });
    ev(drums, (totalBars - 1) * barSteps, 1, { k: DK.x, v: 0.85 });

    // ---- bass ----
    function bassNote(chordDeg, sym) {
      var m = degMidi(bassTonic, scale, chordDeg + (BASS_OFF[sym] || 0));
      while (m > bassTonic + 16) m -= 12;
      return m;
    }
    function playStr(str, bar, s0, cb) {
      for (var q = 0; q < str.length && q < barSteps; q++) {
        var c = str.charAt(q);
        if (c === '.' || c === '-') continue;
        var n = 1;
        while (q + n < str.length && str.charAt(q + n) === '-') n++;
        cb(s0 + q, n, c);
      }
    }
    secs.forEach(function (s) {
      for (b = 0; b < s.bars; b++) {
        var bar = s.bar0 + b, s0 = bar * barSteps, cd = barChord[bar], str;
        if (s.name === 'intro') { if (b < s.bars / 2) continue; str = 'r' + new Array(barSteps).join('-'); }
        else if (s.name === 'bridge' || (s.name === 'outro' && b >= s.bars - 2)) str = 'r' + new Array(barSteps).join('-');
        else str = s.name === 'chorus' ? st.bp.chorus : st.bp.verse;
        if (st.bp.alt && (b & 1) && s.name !== 'bridge' && s.name !== 'intro' && !(s.name === 'outro' && b >= s.bars - 2)) str = st.bp.alt;
        playStr(str, bar, s0, function (q, n, c) { ev(bass, q, n, { m: bassNote(cd, c), v: q % barSteps === 0 ? 0.95 : 0.8 }); });
      }
    });

    // ---- chords ----
    var lastDeg = null;
    var whole = 'x' + new Array(barSteps).join('-');
    secs.forEach(function (s) {
      for (b = 0; b < s.bars; b++) {
        var bar = s.bar0 + b, s0 = bar * barSteps, cd = barChord[bar], final = bar === totalBars - 1;
        var notes = chordNotes(tonicMid, scale, cd, st.sevenths, 55);
        if (cd !== lastDeg || b === 0) changes.push({ s: s0, t: T(s0), deg: cd, bar: bar });
        lastDeg = cd;
        var str = s.name === 'intro' || s.name === 'bridge' || final ? whole : s.name === 'chorus' ? st.cr.chorus : st.cr.verse;
        if (st.chords === 'arp' && !(s.name === 'intro' || s.name === 'bridge' || final)) {
          var ai = 0, up = [0, 1, 2, 1];
          playStr(str, bar, s0, function (q, n) {
            var nn = notes[up[ai++ % 4] % notes.length] + 12;
            ev(chords, q, n, { n: [nn], v: 0.7, arp: 1 });
          });
        } else {
          playStr(str, bar, s0, function (q, n) { ev(chords, q, n, { n: notes, v: q % barSteps === 0 ? 0.85 : 0.72 }); });
        }
      }
    });

    // ---- lead ----
    var ld = st.ld;
    var motifs = {
      verse: makeMotif(sub(def.seed, 'lead-verse'), meter, ld.dens.verse, ld.legato, false),
      chorus: makeMotif(sub(def.seed, 'lead-chorus'), meter, ld.dens.chorus, ld.legato, false),
      bridge: makeMotif(sub(def.seed, 'lead-bridge'), meter, ld.dens.bridge, Math.min(1, ld.legato + 0.05), true)
    };
    var rl = sub(def.seed, 'lead-vary');
    var variants = {
      verse: varyContour(rl, motifs.verse.con), chorus: varyContour(rl, motifs.chorus.con), bridge: varyContour(rl, motifs.bridge.con)
    };
    function leadBlock(kind, bar0, variant, cadence, shift) {
      var mo = motifs[kind], con = variant ? variants[kind] : mo.con;
      var lo = ld.lo + shift, hi = ld.hi + shift, anchor = Math.round((lo + hi) / 2);
      var deg = nearestChordTone(anchor, barChord[bar0]), blockStart = bar0 * barSteps;
      for (var q = 0; q < mo.on.length; q++) {
        var pos = mo.on[q], barIn = Math.floor(pos / barSteps), posIn = pos % barSteps;
        if (cadence && barIn >= 1) break;
        if (q > 0) deg += con[q];
        if (deg > hi) deg = hi - (deg - hi);
        if (deg < lo) deg = lo + (lo - deg);
        var strong = posIn === 0 || (meter === 4 && posIn === 8);
        if (strong) deg = nearestChordTone(deg, barChord[bar0 + barIn]);
        ev(lead, blockStart + pos, mo.len[q], { m: degMidi(leadTonic, scale, deg), v: 0.72 + (strong ? 0.18 : 0) + rl() * 0.08, deg: deg });
      }
      if (cadence) {
        var cd2 = barChord[bar0 + 1], dd = nearestChordTone(deg, cd2);
        if (dd > hi) dd -= 7;
        ev(lead, blockStart + barSteps, barSteps - 1, { m: degMidi(leadTonic, scale, dd), v: 0.85, deg: dd });
      }
    }
    secs.forEach(function (s) {
      if (s.name === 'intro') return;
      var kind = s.name === 'outro' ? 'chorus' : s.name, shift = s.name === 'chorus' || s.name === 'outro' ? 2 : 0;
      var blocks = s.bars / 2, upto = s.name === 'outro' ? Math.max(1, Math.floor(blocks / 2)) : blocks;
      for (var k = 0; k < upto; k++) {
        var pos4 = k % 4, cadence = s.name !== 'outro' && (pos4 === 3 || k === blocks - 1);
        leadBlock(kind, s.bar0 + 2 * k, pos4 === 1, cadence, shift);
      }
    });
    // the final note: the tonic, held through the last bar
    var lastBar = totalBars - 1;
    ev(lead, lastBar * barSteps, barSteps - 1, { m: degMidi(leadTonic, scale, nearestChordTone(ld.lo + 4, 0)), v: 0.85, deg: 0 });
    // drop lead notes that ring into the final bar from before
    lead = lead.filter(function (n) { return n.s >= lastBar * barSteps || n.s + n.len <= lastBar * barSteps; });

    function bySt(a, c) { return a.s - c.s; }
    drums.sort(function (a, c) { return a.s - c.s || a.k - c.k; });
    bass.sort(bySt); chords.sort(bySt); lead.sort(bySt);

    // one list for the audio scheduler
    var all = [];
    for (i = 0; i < drums.length; i++) all.push({ t: drums[i].t, d: drums[i].d, tr: 0, k: drums[i].k, v: drums[i].v });
    for (i = 0; i < bass.length; i++) all.push({ t: bass[i].t, d: bass[i].d, tr: 1, m: bass[i].m, v: bass[i].v });
    for (i = 0; i < chords.length; i++) all.push({ t: chords[i].t, d: chords[i].d, tr: 2, n: chords[i].n, v: chords[i].v });
    for (i = 0; i < lead.length; i++) all.push({ t: lead[i].t, d: lead[i].d, tr: 3, m: lead[i].m, v: lead[i].v });
    all.sort(function (a, c) { return a.t - c.t || a.tr - c.tr; });

    var lmin = 999, lmax = -999;
    lead.forEach(function (n) { if (n.m < lmin) lmin = n.m; if (n.m > lmax) lmax = n.m; });
    var meta = songMeta(def);
    return {
      v: VERSION, id: def.id, name: def.name, style: def.style, styleLabel: st.label, hue: st.hue, seed: def.seed,
      bpm: def.bpm, meter: meter, stepsPerBeat: 4, barSteps: barSteps, beatSec: beatSec, stepSec: stepSec, barSec: barSec, swing: swing,
      key: meta.key, inst: { kit: st.kit, bass: st.bass, chords: st.chords, lead: st.lead, mix: st.mix.slice(), trim: TRIM_DB[def.style] || 0 },
      sections: secs.map(function (s) { return { name: s.name, label: s.label, bars: s.bars, bar0: s.bar0, s0: s.s0, s1: s.s1, t0: s.t0, t1: s.t1 }; }),
      totalBars: totalBars, totalSteps: totalSteps, end: T(totalSteps), dur: T(totalSteps),
      barChord: barChord, drums: drums, bass: bass, chords: chords, lead: lead, changes: changes, ev: all,
      leadLo: lmin, leadHi: lmax
    };
  }
  function stepAt(song, s) { return stepTime(s, song.stepSec, song.swing); }
  function barTime(song, bar) { return stepAt(song, bar * song.barSteps); }
  function beatTime(song, beat) { return stepAt(song, beat * 4); }
  function sectionAt(song, t) {
    for (var i = song.sections.length - 1; i >= 0; i--) if (t >= song.sections[i].t0 - 1e-9) return i;
    return 0;
  }

  // ===========================================================================
  // Charts
  // ===========================================================================
  var DIFFS = ['easy', 'normal', 'hard', 'expert'];
  var DIFF_LABEL = { easy: 'Easy', normal: 'Normal', hard: 'Hard', expert: 'Expert' };
  var DIFF = {
    easy:   { lanes: 3, grid: 4, nps: 1.05, minGap: 0.40, jack: 0.55, holdMin: 0.9, holdP: 0.35, chordSal: 99, maxNps: 2.6, off: 9 },
    normal: { lanes: 4, grid: 2, nps: 1.9, minGap: 0.20, jack: 0.32, holdMin: 0.6, holdP: 0.45, chordSal: 99, maxNps: 4.2, off: 9 },
    hard:   { lanes: 4, grid: 1, nps: 3.0, minGap: 0.14, jack: 0.22, holdMin: 0.45, holdP: 0.55, chordSal: 6.5, maxNps: 6.6, off: 1.6 },
    expert: { lanes: 4, grid: 1, nps: 4.5, minGap: 0.10, jack: 0.16, holdMin: 0.36, holdP: 0.6, chordSal: 5.6, maxNps: 9.6, off: 0.4 }
  };
  var ENERGY = { intro: 0.5, verse: 0.9, chorus: 1.15, bridge: 0.72, outro: 0.55 };
  var DRUM_SAL = [2, 2, 1.8, 0.35, 0.6, 0.8, 0.2, 1.2, 1.5];
  var DENSITY_WIN = 2;   // seconds, for the density cap

  // Per-step salience and sources, from the song's own parts.
  function analyze(song) {
    var n = song.totalSteps + 1, bs = song.barSteps, i;
    var A = {
      sal: new Float32Array(n), kick: new Uint8Array(n), snare: new Uint8Array(n), change: new Int16Array(n).fill(-1),
      pitch: new Int16Array(n).fill(-1), leadLen: new Uint16Array(n), chordLen: new Uint16Array(n)
    };
    song.drums.forEach(function (d) {
      A.sal[d.s] += DRUM_SAL[d.k] * (d.v < 0.5 ? 0.25 : d.v > 0.95 ? 1.15 : 1);
      if (d.k === 0) A.kick[d.s] = 1;
      if ((d.k === 1 || d.k === 2) && d.v >= 0.5) A.snare[d.s] = 1;
    });
    song.bass.forEach(function (b) { A.sal[b.s] += 0.8; });
    var ch = song.changes;
    for (i = 0; i < ch.length; i++) {
      var next = i + 1 < ch.length ? ch[i + 1].s : song.totalSteps;
      A.sal[ch[i].s] += 2.4; A.change[ch[i].s] = ch[i].deg; A.chordLen[ch[i].s] = next - ch[i].s;
    }
    song.chords.forEach(function (c) { if (A.change[c.s] < 0) A.sal[c.s] += c.arp ? 0.3 : 0.6; });
    song.lead.forEach(function (l) {
      A.sal[l.s] += 2.6 + (l.len >= 4 ? 0.5 : 0);
      A.pitch[l.s] = l.m; A.leadLen[l.s] = l.len;
    });
    for (i = 0; i < n; i++) {
      if (A.sal[i] <= 0) continue;
      if (i % 4 === 0) A.sal[i] += 0.3;
      if (i % bs === 0) A.sal[i] += 0.5;
    }
    song.sections.forEach(function (s, k) { if (k > 0) A.sal[s.s0] += 1; });
    return A;
  }

  function buildChart(song, diff) {
    var P = DIFF[diff];
    if (!P) throw new Error('bad difficulty ' + diff);
    var A = analyze(song), r = sub(song.seed, 'chart-' + diff), lanes = P.lanes, i, j;
    var T = function (s) { return stepAt(song, s); };
    var tempo = Math.pow(song.bpm / 120, 0.5);
    var picked = new Uint8Array(song.totalSteps + 1), acc = [];
    // ---- select steps, section by section ----
    song.sections.forEach(function (sec) {
      var cands = [];
      for (var s = sec.s0; s < sec.s1; s++) {
        if (A.sal[s] < 0.9 || s % P.grid !== 0) continue;
        var sal = A.sal[s] - ((s & 1) ? P.off : 0);
        if (sal < 0.9) continue;
        cands.push({ s: s, w: sal + r() * 0.05 });
      }
      cands.sort(function (a, b) { return b.w - a.w || a.s - b.s; });
      var secDur = sec.t1 - sec.t0, target = Math.round(P.nps * tempo * ENERGY[sec.name] * secDur), got = 0;
      for (var c = 0; c < cands.length && got < target; c++) {
        var st = cands[c].s, t = T(st), ok = true;
        for (var q = st - 1; q >= 0 && t - T(q) < P.minGap - 1e-9; q--) if (picked[q]) { ok = false; break; }
        if (ok) for (q = st + 1; q <= song.totalSteps && T(q) - t < P.minGap - 1e-9; q++) if (picked[q]) { ok = false; break; }
        if (!ok) continue;
        picked[st] = 1; got++;
      }
    });
    for (i = 0; i <= song.totalSteps; i++) if (picked[i]) acc.push({ s: i, t: T(i), sal: A.sal[i] });

    // ---- lanes and holds, in time order ----
    var lastEnd = new Float64Array(lanes).fill(-1e9), notes = [], holdEnd = -1e9, holdLane = -1;
    var lo = song.leadLo, hi = Math.max(song.leadHi, song.leadLo + 1), prevPitch = -1, prevLane = Math.floor(lanes / 2), alt = 0;
    var secIdx = 0;
    for (i = 0; i < acc.length; i++) {
      var a = acc[i], s = a.s, t = a.t, pref, dir = r() < 0.5 ? 1 : -1;
      while (secIdx < song.sections.length - 1 && s >= song.sections[secIdx].s1) secIdx++;
      var sec = song.sections[secIdx];
      if (A.pitch[s] >= 0) {
        var p = A.pitch[s];
        pref = clamp(Math.floor((p - lo) / (hi - lo + 1) * lanes), 0, lanes - 1);
        if (prevPitch >= 0 && p !== prevPitch) {
          dir = p > prevPitch ? 1 : -1;
          if (pref === prevLane) pref = clamp(pref + dir, 0, lanes - 1);
        }
        prevPitch = p;
      } else if (A.kick[s] && !A.snare[s]) {
        pref = lanes === 3 ? 0 : (alt++ & 1);
      } else if (A.snare[s]) {
        pref = lanes === 3 ? 2 : 2 + (alt++ & 1);
      } else if (A.change[s] >= 0) {
        pref = A.change[s] % lanes;
      } else pref = Math.floor(r() * lanes);
      // nearest lane that respects the jack gap and any hold
      var lane = -1;
      for (var d = 0; d < lanes * 2 && lane < 0; d++) {
        var cand = pref + (d === 0 ? 0 : (d & 1 ? 1 : -1) * Math.ceil(d / 2) * dir);
        if (cand < 0 || cand >= lanes) continue;
        if (t - lastEnd[cand] < P.jack - 1e-9) continue;
        if (t <= holdEnd + 1e-9 && holdLane === cand) continue;
        lane = cand;
      }
      if (lane < 0) continue;
      var note = { t: t, end: t, lane: lane, hold: 0, s: s, sec: secIdx, sal: a.sal };
      // a long lead or chord note may become a hold (one hold at a time)
      var dur = 0;
      if (A.leadLen[s]) dur = T(s + A.leadLen[s]) - t;
      else if (A.chordLen[s] && diff !== 'expert') dur = Math.min(T(s + A.chordLen[s]) - t, song.barSec);
      if (dur >= P.holdMin && t > holdEnd + P.minGap && r() < P.holdP) {
        var end = t + dur * 0.85;
        end = Math.min(end, sec.t1 - 0.05);
        if (diff === 'easy' || diff === 'normal') {
          var nextT = i + 1 < acc.length ? acc[i + 1].t : song.end;
          end = Math.min(end, nextT - P.minGap);
        }
        if (end - t >= P.holdMin * 0.8) { note.end = end; note.hold = 1; holdEnd = end; holdLane = lane; }
      }
      lastEnd[lane] = note.end;
      prevLane = lane;
      notes.push(note);
    }
    // easy / normal: nothing may start inside a hold — drop what does
    if (diff === 'easy' || diff === 'normal') {
      var kept = [], he = -1e9;
      notes.forEach(function (n) {
        if (n.t <= he + 1e-9) return;
        kept.push(n);
        if (n.hold) he = n.end;
      });
      notes = kept;
    }

    // ---- two-note chords on strong downbeats (Hard / Expert) ----
    if (P.chordSal < 50) {
      var byLane = [];
      for (j = 0; j < lanes; j++) byLane.push([]);
      notes.forEach(function (n) { byLane[n.lane].push(n); });
      var holds = notes.filter(function (n) { return n.hold; });
      var extra = [];
      notes.forEach(function (n) {
        if (n.hold || n.sal < P.chordSal || n.s % (diff === 'hard' ? song.barSteps : 4) !== 0) return;
        for (var h = 0; h < holds.length; h++) if (holds[h] !== n && n.t >= holds[h].t - 1e-9 && n.t <= holds[h].end + 1e-9) return;
        var order = lanes === 4 ? [[0, 2], [1, 3], [0, 3]] : [[0, 2]];
        var opts = [];
        order.forEach(function (pr) { if (pr[0] === n.lane) opts.push(pr[1]); else if (pr[1] === n.lane) opts.push(pr[0]); });
        for (var x = 0; x < lanes; x++) if (x !== n.lane && opts.indexOf(x) < 0) opts.push(x);
        for (var o = 0; o < opts.length; o++) {
          var l2 = opts[o], L = byLane[l2], ok = true;
          for (var q = 0; q < L.length; q++) {
            if (L[q].t <= n.t && n.t - L[q].end < P.jack - 1e-9) { ok = false; break; }
            if (L[q].t > n.t && L[q].t - n.t < P.jack - 1e-9) { ok = false; break; }
          }
          if (!ok) continue;
          var nn = { t: n.t, end: n.t, lane: l2, hold: 0, s: n.s, sec: n.sec, sal: n.sal - 0.01, chord: 1 };
          extra.push(nn); L.push(nn); L.sort(function (a, b) { return a.t - b.t; });
          break;
        }
      });
      notes = notes.concat(extra);
    }
    notes.sort(function (a, b) { return a.t - b.t || a.lane - b.lane; });

    // ---- density cap: no 2-second window above maxNps ----
    var cap = Math.floor(P.maxNps * DENSITY_WIN);
    var guard = 0;
    for (i = 0; i < notes.length && guard < 100000; i++) {
      guard++;
      var jEnd = i;
      while (jEnd < notes.length && notes[jEnd].t < notes[i].t + DENSITY_WIN - 1e-9) jEnd++;
      if (jEnd - i > cap) {
        var worst = i;
        for (j = i; j < jEnd; j++) if (notes[j].sal < notes[worst].sal) worst = j;
        notes.splice(worst, 1);
        i = Math.max(-1, i - 2);
      }
    }
    // a chord partner left alone is just a note
    var count = {};
    notes.forEach(function (n) { count[n.s] = (count[n.s] || 0) + 1; });
    notes.forEach(function (n) { if (n.chord && count[n.s] < 2) n.chord = 0; });

    var out = notes.map(function (n) { return { t: n.t, end: n.end, lane: n.lane, hold: n.hold, s: n.s, sec: n.sec, chord: n.chord ? 1 : 0 }; });
    return { diff: diff, lanes: lanes, song: song.id, notes: out, stats: chartStats(out, song) };
  }

  // Difficulty dots (1–5) for a chart rating, scaled within its difficulty.
  var DOT_RANGE = { easy: [1.05, 1.5], normal: [1.85, 2.6], hard: [2.7, 4.6], expert: [3.6, 7.2] };
  function dotsFor(diff, rating) {
    var r = DOT_RANGE[diff] || DOT_RANGE.normal;
    return clamp(1 + Math.round(4 * (rating - r[0]) / (r[1] - r[0])), 1, 5);
  }
  function chartStats(notes, song) {
    var holds = 0, chords = 0, peak = 0, j = 0, i;
    for (i = 0; i < notes.length; i++) {
      if (notes[i].hold) holds++;
      if (notes[i].chord) chords++;
      while (notes[j].t < notes[i].t - DENSITY_WIN + 1e-9) j++;
      if (i - j + 1 > peak) peak = i - j + 1;
    }
    var span = notes.length ? Math.max(10, notes[notes.length - 1].t - notes[0].t) : 1;
    var avg = notes.length / span, peakNps = peak / DENSITY_WIN;
    return {
      notes: notes.length, holds: holds, chords: chords, judgments: notes.length + holds,
      avgNps: Math.round(avg * 100) / 100, peakNps: Math.round(peakNps * 100) / 100,
      rating: Math.round((avg * 0.7 + peakNps * 0.3 + holds / Math.max(1, notes.length)) * 100) / 100
    };
  }

  // Everything that keeps a chart playable. Returns a list of problems (empty = fine).
  function validateChart(chart, song) {
    var P = DIFF[chart.diff], out = [], n = chart.notes, i, j, eps = 1e-6;
    var lastEnd = new Float64Array(chart.lanes).fill(-1e9);
    for (i = 0; i < n.length; i++) {
      var a = n[i];
      if (!(a.lane >= 0 && a.lane < chart.lanes)) out.push('lane ' + a.lane + ' at ' + i);
      if (i && a.t < n[i - 1].t - eps) out.push('unsorted at ' + i);
      if (a.t < -eps || a.end > song.end + eps) out.push('outside the song at ' + i);
      if (a.s % P.grid !== 0) out.push('off grid at ' + i);
      if (a.t - lastEnd[a.lane] < P.jack - eps) out.push('jack in lane ' + a.lane + ' at ' + a.t.toFixed(3));
      lastEnd[a.lane] = a.end;
      if (a.hold) {
        if (!(a.end - a.t >= P.holdMin * 0.8 - eps)) out.push('short hold at ' + i);
        var sec = song.sections[a.sec];
        if (!sec || a.end > sec.t1 + eps || a.t < sec.t0 - eps) out.push('hold crosses its section at ' + i);
        for (j = i + 1; j < n.length && n[j].t <= a.end + eps; j++) {
          if (n[j].lane === a.lane) out.push('note inside a hold at ' + j);
          if (n[j].hold) out.push('two holds at once at ' + j);
          if (chart.diff === 'easy' || chart.diff === 'normal') out.push('note during a hold (' + chart.diff + ') at ' + j);
        }
        for (j = i - 1; j >= 0 && n[j].t >= a.t - eps; j--) out.push('chord on a hold at ' + i);
      }
      if (i && Math.abs(a.t - n[i - 1].t) > eps && a.t - n[i - 1].t < P.minGap - eps) out.push('gap below minimum at ' + i);
    }
    // chords: at most two notes at one time, only on Hard / Expert, never during a hold
    var holds = n.filter(function (x) { return x.hold; });
    for (i = 0; i < n.length; ) {
      j = i;
      while (j < n.length && Math.abs(n[j].t - n[i].t) < eps) j++;
      var size = j - i;
      if (size > 2) out.push('chord of ' + size + ' at ' + n[i].t.toFixed(3));
      if (size > 1) {
        if (P.chordSal > 50) out.push('chord on ' + chart.diff + ' at ' + n[i].t.toFixed(3));
        if (n[i].lane === n[i + 1].lane) out.push('chord in one lane at ' + i);
        for (var h = 0; h < holds.length; h++) if (n[i].t >= holds[h].t - eps && n[i].t <= holds[h].end + eps) out.push('chord during a hold at ' + n[i].t.toFixed(3));
      }
      i = j;
    }
    // density
    var cap = Math.floor(P.maxNps * DENSITY_WIN);
    for (i = 0, j = 0; i < n.length; i++) {
      while (n[j].t < n[i].t - DENSITY_WIN + eps) j++;
      if (i - j + 1 > cap) { out.push('density ' + (i - j + 1) + ' > ' + cap + ' at ' + n[i].t.toFixed(2)); break; }
    }
    return out;
  }

  // ===========================================================================
  // Timeline: virtual time for play, practice speed and section loops
  // ===========================================================================
  // opts: { rate (0.5–1), from (section index, -1 = whole song), loop (bool), maxLoops }
  function timeline(song, opts) {
    opts = opts || {};
    var rate = clamp(+opts.rate || 1, 0.25, 1.5), segs = [], from = opts.from == null ? -1 : opts.from | 0;
    if (from >= 0 && from < song.sections.length) {
      var sc = song.sections[from];
      if (opts.loop) {
        var L = sc.t1 - sc.t0, n = clamp(opts.maxLoops || 40, 1, 200);
        for (var k = 0; k < n; k++) segs.push({ s0: sc.t0, s1: sc.t1, v0: k * L });
      } else segs.push({ s0: sc.t0, s1: song.end, v0: 0 });
    } else segs.push({ s0: 0, s1: song.end, v0: 0 });
    var last = segs[segs.length - 1];
    return { rate: rate, segs: segs, loop: !!opts.loop && from >= 0, from: from, endV: last.v0 + (last.s1 - last.s0) };
  }
  // Song time → virtual time within a segment.
  function segV(seg, t) { return seg.v0 + (t - seg.s0); }
  // The chart's notes laid out on the timeline (holds clipped to their segment).
  function playNotes(chart, tl) {
    var out = [], notes = chart.notes;
    for (var k = 0; k < tl.segs.length; k++) {
      var sg = tl.segs[k];
      for (var i = 0; i < notes.length; i++) {
        var n = notes[i];
        if (n.t < sg.s0 - 1e-9 || n.t >= sg.s1 - 1e-9) continue;
        var end = Math.min(n.end, sg.s1 - 0.05);
        var hold = n.hold && end - n.t > 0.2 ? 1 : 0;
        out.push({ t: segV(sg, n.t), end: hold ? segV(sg, end) : segV(sg, n.t), lane: n.lane, hold: hold, chord: n.chord, src: i });
      }
    }
    return out;
  }

  // ===========================================================================
  // Judging, score, grade, health
  // ===========================================================================
  var J = { PERFECT: 0, GREAT: 1, GOOD: 2, MISS: 3 };
  var J_NAMES = ['Perfect', 'Great', 'Good', 'Miss'];
  var WINDOWS = [40, 80, 120];            // ± ms
  var POINTS = [300, 200, 100, 0], TAIL_POINTS = 150;
  var ACC_W = [1, 0.7, 0.4, 0];
  var HEALTH_D = [0.02, 0.012, 0.004, -0.08], TAIL_OK_H = 0.01, TAIL_MISS_H = -0.05, HEALTH_START = 0.6;
  var RELEASE_TOL = 120;                  // ms: letting go this close to a hold's end still counts
  var GRADES = ['F', 'D', 'C', 'B', 'A', 'S', 'SS'];

  function judgeErr(ms) {
    var a = ms < 0 ? -ms : ms;
    return a <= WINDOWS[0] ? 0 : a <= WINDOWS[1] ? 1 : a <= WINDOWS[2] ? 2 : -1;
  }
  // combo counts this hit: 1–9 ×1, 10–19 ×2, 20–29 ×3, 30+ ×4
  function multiplier(combo) { return combo >= 30 ? 4 : combo >= 20 ? 3 : combo >= 10 ? 2 : 1; }
  function gradeRank(acc, failed, allPerfect) {
    if (failed) return 0;
    if (allPerfect) return 6;
    return acc >= 95 ? 5 : acc >= 90 ? 4 : acc >= 80 ? 3 : acc >= 70 ? 2 : 1;
  }
  function gradeFor(acc, failed, allPerfect) { return GRADES[gradeRank(acc, failed, allPerfect)]; }

  // Play: one run over a laid-out note list. Times are virtual seconds;
  // windows are real milliseconds (scaled by the practice rate).
  function Play(notes, lanes, opts) {
    opts = opts || {};
    var n = notes.length, i;
    this.notes = notes; this.n = n; this.lanes = lanes;
    this.rate = opts.rate || 1; this.noFail = !!opts.noFail;
    this.win = WINDOWS.map(function (w) { return w / 1000 * this.rate; }, this);
    this.relTol = RELEASE_TOL / 1000 * this.rate;
    this.st = new Uint8Array(n);          // 0 waiting, 2 holding, 3 done, 4 missed
    this.lane = [];
    for (i = 0; i < lanes; i++) this.lane.push([]);
    var holds = 0;
    for (i = 0; i < n; i++) { this.lane[notes[i].lane].push(i); if (notes[i].hold) holds++; }
    for (i = 0; i < lanes; i++) this.lane[i] = Int32Array.from(this.lane[i]);
    this.ptr = new Int32Array(lanes);
    this.holding = new Int32Array(lanes).fill(-1);
    this.total = n + holds;
    this.counts = [0, 0, 0, 0];
    this.tailOk = 0; this.tailMiss = 0;
    this.combo = 0; this.maxCombo = 0; this.score = 0; this.accSum = 0; this.judged = 0;
    this.health = HEALTH_START; this.failed = false;
    this.errs = new Float32Array(n); this.errN = 0;
    this.early = 0; this.late = 0;
    this.onJudge = null;                  // (kind 0–3, lane, errMs, noteIndex, tail)
  }
  Play.prototype._add = function (kind, lane, ms, idx, tail) {
    this.judged++;
    if (kind === 3) {
      this.combo = 0;
      if (tail) this.tailMiss++; else this.counts[3]++;
      this._health(tail ? TAIL_MISS_H : HEALTH_D[3]);
    } else {
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      var m = multiplier(this.combo);
      if (tail) { this.tailOk++; this.score += TAIL_POINTS * m; this.accSum += 1; this._health(TAIL_OK_H); }
      else {
        this.counts[kind]++; this.score += POINTS[kind] * m; this.accSum += ACC_W[kind]; this._health(HEALTH_D[kind]);
        this.errs[this.errN++] = ms;
        if (kind > 0) { if (ms < 0) this.early++; else this.late++; }
      }
    }
    if (this.onJudge) this.onJudge(kind, lane, ms, idx, tail);
  };
  Play.prototype._health = function (d) {
    this.health = clamp(this.health + d, 0, 1);
    if (this.health <= 0 && !this.noFail) this.failed = true;
  };
  // Resolve everything the clock has passed: misses and finished holds.
  Play.prototype.update = function (v) {
    var lanes = this.lanes, w = this.win[2];
    for (var l = 0; l < lanes; l++) {
      var h = this.holding[l];
      if (h >= 0 && v >= this.notes[h].end) { this.st[h] = 3; this.holding[l] = -1; this._add(0, l, 0, h, true); }
      var L = this.lane[l], p = this.ptr[l];
      while (p < L.length) {
        var i = L[p], s = this.st[i];
        if (s !== 0) { p++; continue; }
        if (v - this.notes[i].t > w) {
          this.st[i] = 4;
          this._add(3, l, 0, i, false);
          if (this.notes[i].hold) this._add(3, l, 0, i, true);
          p++;
          continue;
        }
        break;
      }
      this.ptr[l] = p;
    }
  };
  // A press in a lane at virtual time v. Returns the judgment (0–2) or -1 (nothing there).
  Play.prototype.press = function (lane, v) {
    if (lane < 0 || lane >= this.lanes || this.holding[lane] >= 0) return -1;
    this.update(v);
    var L = this.lane[lane], p = this.ptr[lane];
    while (p < L.length && this.st[L[p]] !== 0) p++;
    if (p >= L.length) return -1;
    var i = L[p], nt = this.notes[i], err = v - nt.t;
    if (err < -this.win[2]) return -1;              // too early: nothing happens
    var ms = err / this.rate * 1000, k = judgeErr(ms);
    if (k < 0) k = 2;
    if (nt.hold) { this.st[i] = 2; this.holding[lane] = i; } else this.st[i] = 3;
    this._add(k, lane, ms, i, false);
    return k;
  };
  Play.prototype.release = function (lane, v) {
    if (lane < 0 || lane >= this.lanes) return -1;
    var h = this.holding[lane];
    if (h < 0) return -1;
    this.holding[lane] = -1;
    this.st[h] = 3;
    var ok = v >= this.notes[h].end - this.relTol;
    this._add(ok ? 0 : 3, lane, 0, h, true);
    return ok ? 0 : 3;
  };
  // Pausing mid-hold is forgiven: the hold completes.
  Play.prototype.settleHolds = function () {
    for (var l = 0; l < this.lanes; l++) {
      var h = this.holding[l];
      if (h >= 0) { this.holding[l] = -1; this.st[h] = 3; this._add(0, l, 0, h, true); }
    }
  };
  Play.prototype.accuracy = function () { return this.judged ? this.accSum / this.judged * 100 : 100; };
  Play.prototype.done = function () { return this.judged >= this.total; };
  Play.prototype.result = function () {
    var acc = this.accuracy(), miss = this.counts[3] + this.tailMiss;
    var complete = this.judged >= this.total;
    var allPerfect = complete && !this.failed && this.counts[0] + this.tailOk === this.total && this.total > 0;
    var rank = gradeRank(acc, this.failed, allPerfect);
    return {
      score: this.score, acc: Math.round(acc * 100) / 100, maxCombo: this.maxCombo, counts: this.counts.slice(),
      tailOk: this.tailOk, tailMiss: this.tailMiss, total: this.total, judged: this.judged,
      fc: complete && !this.failed && miss === 0 && this.total > 0, allPerfect: allPerfect, failed: this.failed,
      rank: rank, grade: GRADES[rank], early: this.early, late: this.late, errs: Array.prototype.slice.call(this.errs, 0, this.errN)
    };
  };

  // Timing histogram of hit errors (ms): bins of `bin` ms across ±WINDOWS[2].
  function histogram(errs, bin) {
    bin = bin || 10;
    var w = WINDOWS[2], n = Math.ceil(2 * w / bin), out = new Array(n).fill(0), sum = 0, sq = 0;
    for (var i = 0; i < errs.length; i++) {
      var e = clamp(errs[i], -w, w - 1e-9), k = Math.floor((e + w) / bin);
      out[clamp(k, 0, n - 1)]++;
      sum += errs[i]; sq += errs[i] * errs[i];
    }
    var mean = errs.length ? sum / errs.length : 0, sd = errs.length ? Math.sqrt(Math.max(0, sq / errs.length - mean * mean)) : 0;
    return { bins: out, bin: bin, lo: -w, mean: Math.round(mean * 10) / 10, sd: Math.round(sd * 10) / 10 };
  }

  // ===========================================================================
  // Latency: offsets and calibration
  // ===========================================================================
  // An input at audible-clock time aud (s) → virtual time: the audio offset
  // (how late this player/device taps) is taken off, in real seconds.
  function tapV(aud, ctx0, rate, audioMs) { return (aud - audioMs / 1000 - ctx0) * rate; }
  // The time to draw at: the visual offset shows notes that much further along.
  function viewV(aud, ctx0, rate, visualMs) { return (aud + visualMs / 1000 - ctx0) * rate; }
  // Taps along a click track → the player's offset. clicks / taps in seconds.
  function calibrate(clicks, taps, period) {
    if (!clicks.length || !taps.length) return null;
    var d = [], i;
    for (i = 0; i < taps.length; i++) {
      var lo = 0, hi = clicks.length - 1;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (clicks[mid] < taps[i]) lo = mid + 1; else hi = mid; }
      var best = clicks[lo];
      if (lo > 0 && Math.abs(clicks[lo - 1] - taps[i]) < Math.abs(best - taps[i])) best = clicks[lo - 1];
      var diff = taps[i] - best;
      if (Math.abs(diff) < period * 0.45) d.push(diff * 1000);
    }
    if (d.length < 4) return null;
    var sorted = d.slice().sort(function (a, b) { return a - b; });
    var med = sorted[sorted.length >> 1];
    var dev = sorted.map(function (x) { return Math.abs(x - med); }).sort(function (a, b) { return a - b; });
    var mad = dev[dev.length >> 1];
    var keep = d.filter(function (x) { return Math.abs(x - med) <= 3 * mad + 15; });
    var mean = 0, sq = 0;
    keep.forEach(function (x) { mean += x; });
    mean /= keep.length;
    keep.forEach(function (x) { sq += (x - mean) * (x - mean); });
    return { offsetMs: Math.round(mean), spreadMs: Math.round(Math.sqrt(sq / keep.length)), n: keep.length, taps: d.length, raw: d };
  }

  // ===========================================================================
  // Settings and personal bests
  // ===========================================================================
  var CODE_RE = /^[A-Za-z0-9]{1,24}$/;
  var DEFAULT_KEYS4 = [['KeyD'], ['KeyF'], ['KeyJ'], ['KeyK']];
  var DEFAULT_KEYS3 = [['KeyS'], ['KeyD', 'KeyK'], ['KeyL']];
  function normKeys(k, def) {
    if (!Array.isArray(k) || k.length !== def.length) return def.map(function (a) { return a.slice(); });
    var used = {};
    return k.map(function (lane, i) {
      var src = Array.isArray(lane) ? lane : [lane], arr = [];
      for (var j = 0; j < src.length && arr.length < 2; j++) {
        var c = src[j];
        if (typeof c === 'string' && CODE_RE.test(c) && !used[c]) { used[c] = 1; arr.push(c); }
      }
      return arr.length ? arr : def[i].filter(function (c) { return !used[c]; }).slice(0, 1);
    });
  }
  function normSettings(o) {
    o = o && typeof o === 'object' ? o : {};
    function num(x, a, b, d) { x = +x; return isFinite(x) ? clamp(Math.round(x), a, b) : d; }
    var pr = o.practice && typeof o.practice === 'object' ? o.practice : {};
    var rates = [0.5, 0.6, 0.75, 0.9, 1];
    return {
      v: 1,
      speed: num(o.speed, 1, 10, 5),
      noFail: !!o.noFail,
      audioMs: num(o.audioMs, -300, 300, 0),
      visualMs: num(o.visualMs, -200, 200, 0),
      vol: num(o.vol, 0, 100, 80),
      pulse: o.pulse !== false,
      keys4: normKeys(o.keys4, DEFAULT_KEYS4),
      keys3: normKeys(o.keys3, DEFAULT_KEYS3),
      diff: DIFFS.indexOf(o.diff) >= 0 ? o.diff : 'normal',
      song: typeof o.song === 'string' && songDef(o.song) ? o.song : SONGS[0].id,
      practice: { rate: rates.indexOf(+pr.rate) >= 0 ? +pr.rate : 0.75, sec: num(pr.sec, -1, 15, -1), loop: pr.loop !== false },
      calibrated: !!o.calibrated
    };
  }
  // Approach time (real seconds from the top to the line) for a speed setting.
  function approachSec(speed) { return Math.round((2.6 - 0.2 * (clamp(speed, 1, 10) - 1)) * 100) / 100; }

  var KEY_RE = /^[a-z0-9-]{1,40}:(easy|normal|hard|expert)$/;
  function nint(x, a, b) { x = Math.round(+x); return isFinite(x) ? clamp(x, a, b) : a; }
  function normBest(o) {
    o = o && typeof o === 'object' ? o : {};
    return { s: nint(o.s, 0, 1e9), a: nint(o.a, 0, 10000), g: nint(o.g, 0, 6), fc: o.fc ? 1 : 0, c: nint(o.c, 0, 1e6), n: nint(o.n, 0, 1e6), t: nint(o.t, 0, 4e9) };
  }
  function normBests(o) {
    var out = {};
    if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
    Object.keys(o).forEach(function (k) { if (KEY_RE.test(k)) out[k] = normBest(o[k]); });
    return out;
  }
  // Merge two sets of bests: each field takes the larger value.
  function mergeBests(a, b) {
    a = normBests(a); b = normBests(b);
    var out = {}, keys = Object.keys(a).concat(Object.keys(b));
    keys.forEach(function (k) {
      if (out[k]) return;
      var x = a[k], y = b[k];
      if (!x || !y) { out[k] = normBest(x || y); return; }
      out[k] = { s: Math.max(x.s, y.s), a: Math.max(x.a, y.a), g: Math.max(x.g, y.g), fc: Math.max(x.fc, y.fc), c: Math.max(x.c, y.c), n: Math.max(x.n, y.n), t: Math.max(x.t, y.t) };
    });
    return out;
  }
  function sameBests(a, b) {
    var ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (var i = 0; i < ka.length; i++) {
      var x = a[ka[i]], y = b[ka[i]];
      if (!y || x.s !== y.s || x.a !== y.a || x.g !== y.g || x.fc !== y.fc || x.c !== y.c || x.n !== y.n || x.t !== y.t) return false;
    }
    return true;
  }
  function bestKey(songId, diff) { return songId + ':' + diff; }
  // Fold a finished run into the bests. A failed run only counts as a play.
  // Returns { bests, isNew, prev }.
  function recordBest(bests, key, res, nowSec) {
    var out = normBests(bests), prev = out[key] ? normBest(out[key]) : null, cur = prev ? normBest(prev) : normBest({});
    var acc = Math.round(res.acc * 100);
    var isNew = !res.failed && res.score > 0 && (!prev || res.score > prev.s);
    if (!res.failed) {
      cur.s = Math.max(cur.s, res.score); cur.a = Math.max(cur.a, acc); cur.g = Math.max(cur.g, res.rank);
      cur.fc = Math.max(cur.fc, res.fc ? 1 : 0); cur.c = Math.max(cur.c, res.maxCombo);
    }
    cur.n += 1; cur.t = Math.max(cur.t, Math.floor(+nowSec || 0));
    out[key] = cur;
    return { bests: out, isNew: isNew, prev: prev };
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  var E = {
    VERSION: VERSION, hash32: hash32, rng: rng, sub: sub,
    SCALES: SCALES, degMidi: degMidi, chordNotes: chordNotes, nearestChordTone: nearestChordTone,
    STYLES: STYLES, SONGS: SONGS, songDef: songDef, FORM: FORM, MIN_SEC: MIN_SEC, MAX_SEC: MAX_SEC, DRUM_NAMES: DRUM_NAMES,
    arrange: arrange, songMeta: songMeta, buildSong: buildSong, stepTime: stepTime, stepAt: stepAt, barTime: barTime, beatTime: beatTime, sectionAt: sectionAt,
    DIFFS: DIFFS, DIFF: DIFF, DIFF_LABEL: DIFF_LABEL, ENERGY: ENERGY, DENSITY_WIN: DENSITY_WIN,
    analyze: analyze, buildChart: buildChart, chartStats: chartStats, validateChart: validateChart, dotsFor: dotsFor,
    timeline: timeline, playNotes: playNotes,
    J: J, J_NAMES: J_NAMES, WINDOWS: WINDOWS, POINTS: POINTS, TAIL_POINTS: TAIL_POINTS, ACC_W: ACC_W, GRADES: GRADES, HEALTH_START: HEALTH_START, RELEASE_TOL: RELEASE_TOL,
    judgeErr: judgeErr, multiplier: multiplier, gradeRank: gradeRank, gradeFor: gradeFor, Play: Play, histogram: histogram,
    tapV: tapV, viewV: viewV, calibrate: calibrate,
    DEFAULT_KEYS4: DEFAULT_KEYS4, DEFAULT_KEYS3: DEFAULT_KEYS3, normSettings: normSettings, approachSec: approachSec,
    normBest: normBest, normBests: normBests, mergeBests: mergeBests, sameBests: sameBests, bestKey: bestKey, recordBest: recordBest,
    fmtTime: fmtTime
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  if (root) root.__BeatTapEngine = E;
})(typeof window !== 'undefined' ? window : null);
