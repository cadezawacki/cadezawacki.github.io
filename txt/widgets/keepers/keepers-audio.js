/* keepers-audio.js — procedural audio for "The Keepers of Forgotten Things".
 *
 * Web Audio only: no audio files, no libraries, no build step. Plain browser
 * script (IIFE) that defines window.__KeepersAudio; also loads harmlessly in node.
 *
 *   var A = window.__KeepersAudio.create({ music: .5, sfx: .7 });   // also: ambience: 0..1, ignoreSilentSwitch
 *   button.onclick = function () { A.unlock(); };   // first user gesture (iOS!)
 *   A.music('village'); A.ambience('wind'); A.sfx('step', { surface: 'wood' });
 *   A.playTune(['E5', 'D5', { n: 'G5', d: .6 }], { voice: 'whistle' }).then(...);
 *   A.lookahead(5);   // plan further ahead while the page plays in the background; null = default
 *   A.sample('sfx/flip.mp3', { like: 'page' });   // a recorded sound on the sfx bus (fetched and decoded once); like: the built-in one if it can't be had
 *   A.preload(['sfx/flip.mp3']);   // fetch and decode ahead, so the first play is not late
 *
 * Signal graph (one AudioContext per engine, created lazily in unlock()):
 *   music voices -> theme gain (crossfade) -> musicDry ---------------> master
 *   sfx voices   -> call gain -> sfxDry -> gentle compressor ----------> master
 *   ambience     -> bed gain (crossfade) -> ambDry --------------------> master
 *   every bus also feeds a "wet" send -> one shared convolver reverb -> master
 *   master -> limiter-ish compressor -> destination
 */
(function () {
  'use strict';

  var HAS_WIN = typeof window !== 'undefined';

  /* ------------------------------------------------------------------ utils */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function chance(p) { return Math.random() < p; }
  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function mod(a, n) { return ((a % n) + n) % n; }
  function log2(x) { return Math.log(x) / Math.LN2; }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* ------------------------------------------------------------ note names */
  var LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var ACC = { '': 0, '#': 1, '##': 2, 'x': 2, 'b': -1, 'bb': -2, '♯': 1, '♭': -1 };
  var NOTE_RE = /^\s*([A-Ga-g])\s*(##|bb|#|b|x|♯|♭)?\s*(-?\d{1,2})\s*$/;

  // 'C4' -> 60, 'F#5' -> 78, 'Bb3' -> 58. Numbers are taken as MIDI numbers. Invalid -> null.
  function noteToMidi(name) {
    if (typeof name === 'number') return isFinite(name) ? name : null;
    if (typeof name !== 'string') return null;
    var m = NOTE_RE.exec(name);
    if (!m) return null;
    return (parseInt(m[3], 10) + 1) * 12 + LETTER[m[1].toUpperCase()] + ACC[m[2] || ''];
  }
  // 'A4' -> 440. Numbers are taken as Hz (passed through when > 0). Invalid -> null.
  function noteToHz(name) {
    if (typeof name === 'number') return (isFinite(name) && name > 0) ? name : null;
    var m = noteToMidi(name);
    return m == null ? null : mtof(m);
  }

  /* ------------------------------------------------------- music: the data */
  var SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    phrygian: [0, 1, 3, 5, 7, 8, 10]
  };

  // Each theme: key (root note + scale), tempo, meter (beats per bar, sub-steps
  // per beat), chord progressions (scale degrees, 0 = tonic; one is picked at
  // random whenever the current one ends), and instrument layers. Layer kinds:
  //   melody  generative motif-based line (density 0..1, range = degree span)
  //   pad     sustained chord at each chord change (every N changes)
  //   bass    pattern: root | root2 | fifth | walk | waltz | pulse
  //   arp     broken chord on sub-steps (density = probability per step)
  //   sparkle occasional high note (density = probability per bar)
  //   drone   tonic (and fifth) held for `every` bars
  //   swell   reversed-feeling slow-attack chord tones
  var THEMES = {
    title: {
      root: 'G4', scale: 'major', bpm: 92, beats: 3, sub: 2, chordBars: 1,
      progs: [[5, 3, 0, 4], [5, 3, 1, 4], [0, 4, 5, 3], [5, 1, 4, 0]],
      reverb: 0.35, humanize: 0.012,
      layers: [
        { kind: 'melody', voice: 'music-box', vol: 0.27, density: 0.7, range: [2, 11], octave: 0 },
        { kind: 'bass', pattern: 'waltz', voice: 'music-box', vol: 0.12, octave: -1 },
        { kind: 'pad', voice: 'pad', vol: 0.05, every: 2, octave: -1, attack: 1.4 }
      ]
    },
    road: {
      root: 'D4', scale: 'mixolydian', bpm: 58, beats: 4, sub: 2, chordBars: 2,
      progs: [[0, 6, 0, 3], [0, 3, 6, 0], [0, 4, 6, 0]],
      reverb: 0.6, humanize: 0.015,
      layers: [
        { kind: 'drone', voice: 'pad', vol: 0.045, every: 4, octave: -1, fifth: true },
        { kind: 'bass', pattern: 'fifth', voice: 'pad', vol: 0.04, octave: 0 },
        { kind: 'melody', voice: 'celesta', vol: 0.2, density: 0.4, range: [0, 9], octave: 0, avoid: [3, 6] },
        { kind: 'sparkle', voice: 'glass', vol: 0.07, density: 0.25, octave: 1 }
      ]
    },
    village: {
      root: 'C4', scale: 'major', bpm: 100, beats: 4, sub: 2, chordBars: 1, swing: 0.12,
      progs: [[0, 5, 1, 4], [0, 3, 4, 0], [3, 4, 2, 5], [0, 1, 3, 4]],
      reverb: 0.25, humanize: 0.01,
      layers: [
        { kind: 'melody', voice: 'pluck', vol: 0.3, density: 0.6, range: [3, 12], octave: 0 },
        { kind: 'bass', pattern: 'root2', voice: 'pluck', vol: 0.2, octave: -1 },
        { kind: 'pad', voice: 'pad', vol: 0.04, every: 2, octave: -1 },
        { kind: 'sparkle', voice: 'music-box', vol: 0.1, density: 0.3, octave: 1 }
      ]
    },
    evening: {
      root: 'Eb4', scale: 'major', bpm: 70, beats: 4, sub: 2, chordBars: 2,
      progs: [[0, 2, 3, 0], [5, 3, 0, 4], [0, 3, 1, 4]],
      reverb: 0.4, humanize: 0.012,
      layers: [
        { kind: 'melody', voice: 'piano', vol: 0.24, density: 0.45, range: [0, 9], octave: 0 },
        { kind: 'pad', voice: 'pad', vol: 0.06, every: 1, octave: -1, attack: 1.8 },
        { kind: 'bass', pattern: 'root', voice: 'bass', vol: 0.16, octave: -1 },
        { kind: 'arp', voice: 'harp', vol: 0.08, density: 0.3, octave: -1 }
      ]
    },
    night: {
      root: 'A3', scale: 'minor', bpm: 54, beats: 4, sub: 2, chordBars: 2,
      progs: [[0, 5, 3, 4], [0, 3, 0, 6], [0, 5, 6, 0]],
      reverb: 0.6, humanize: 0.02,
      layers: [
        { kind: 'pad', voice: 'pad', vol: 0.05, every: 1, octave: 0, attack: 2.6 },
        { kind: 'melody', voice: 'celesta', vol: 0.18, density: 0.32, range: [2, 11], octave: 0 },
        { kind: 'sparkle', voice: 'glass', vol: 0.05, density: 0.15, octave: 1 },
        { kind: 'bass', pattern: 'root', voice: 'bass', vol: 0.09, octave: -1 }
      ]
    },
    mystery: {
      root: 'D4', scale: 'dorian', bpm: 96, beats: 4, sub: 2, chordBars: 1, swing: 0.15,
      progs: [[0, 0, 3, 3], [0, 6, 5, 4], [0, 3, 6, 4], [0, 1, 0, 4]],
      reverb: 0.22, humanize: 0.01,
      layers: [
        { kind: 'bass', pattern: 'walk', voice: 'pizz', vol: 0.26, octave: -1 },
        { kind: 'melody', voice: 'pizz', vol: 0.24, density: 0.45, range: [2, 12], octave: 0 },
        { kind: 'sparkle', voice: 'celesta', vol: 0.08, density: 0.25, octave: 1 },
        { kind: 'pad', voice: 'pad', vol: 0.03, every: 4, octave: -1 }
      ]
    },
    past: {
      root: 'Ab4', scale: 'lydian', bpm: 64, beats: 4, sub: 2, chordBars: 2,
      progs: [[0, 1, 0, 4], [0, 5, 1, 0], [3, 1, 0, 0]],
      reverb: 0.6, humanize: 0.02,
      echo: { beats: 0.75, feedback: 0.42, lp: 2200, mix: 0.55 },
      wobble: { rate: 0.37, depth: 14 },
      layers: [
        { kind: 'swell', voice: 'swell', vol: 0.06, every: 1, octave: -1 },
        { kind: 'melody', voice: 'music-box', vol: 0.2, density: 0.35, range: [0, 9], octave: 0 },
        { kind: 'sparkle', voice: 'glass', vol: 0.06, density: 0.3, octave: 1 }
      ]
    },
    tension: {
      root: 'E3', scale: 'phrygian', bpm: 72, beats: 4, sub: 2, chordBars: 2,
      progs: [[0, 0, 1, 0], [0, 5, 0, 1], [0, 6, 1, 0]],
      reverb: 0.4, humanize: 0.006,
      layers: [
        { kind: 'drone', voice: 'drone', vol: 0.1, every: 4, octave: 0, fifth: true },
        { kind: 'bass', pattern: 'pulse', voice: 'pulse', vol: 0.3, octave: 0 },
        { kind: 'sparkle', voice: 'glass', vol: 0.07, density: 0.3, octave: 2 },
        { kind: 'melody', voice: 'celesta', vol: 0.12, density: 0.12, range: [7, 14], octave: 0 }
      ]
    },
    finale: {
      root: 'D4', scale: 'major', bpm: 64, beats: 4, sub: 2, chordBars: 1,
      progs: [[0, 4, 5, 3], [0, 2, 5, 3], [3, 4, 0, 0], [5, 3, 0, 4], [1, 4, 0, 0]],
      reverb: 0.45, humanize: 0.012,
      layers: [
        { kind: 'pad', voice: 'pad', vol: 0.07, every: 1, octave: -1, add9: true, attack: 1.0 },
        { kind: 'bass', pattern: 'root', voice: 'bass', vol: 0.17, octave: -1 },
        { kind: 'arp', voice: 'harp', vol: 0.1, density: 0.65, octave: -1 },
        { kind: 'melody', voice: 'piano', vol: 0.26, density: 0.55, range: [2, 11], octave: 0 },
        { kind: 'sparkle', voice: 'music-box', vol: 0.07, density: 0.25, octave: 1 }
      ]
    },
    // ---- the cold city (spies)
    cold: {
      root: 'C4', scale: 'minor', bpm: 84, beats: 4, sub: 2, chordBars: 2, swing: 0.2,
      progs: [[0, 3, 6, 4], [0, 5, 3, 4], [0, 6, 5, 4], [5, 3, 0, 4]],
      reverb: 0.35, humanize: 0.012,
      layers: [
        { kind: 'bass', pattern: 'walk', voice: 'pizz', vol: 0.24, octave: -1 },
        { kind: 'pad', voice: 'pad', vol: 0.04, every: 1, octave: -1, add9: true, attack: 1.2 },
        { kind: 'melody', voice: 'piano', vol: 0.2, density: 0.32, range: [2, 10], octave: 0 },
        { kind: 'sparkle', voice: 'celesta', vol: 0.06, density: 0.2, octave: 1 }
      ]
    },
    intrigue: {
      root: 'F3', scale: 'dorian', bpm: 104, beats: 4, sub: 2, chordBars: 2,
      progs: [[0, 0, 6, 6], [0, 3, 0, 6], [0, 1, 0, 4]],
      reverb: 0.3, humanize: 0.006,
      layers: [
        { kind: 'bass', pattern: 'pulse', voice: 'pizz', vol: 0.22, octave: 0 },
        { kind: 'arp', voice: 'harp', vol: 0.07, density: 0.45, octave: 0 },
        { kind: 'melody', voice: 'celesta', vol: 0.13, density: 0.2, range: [4, 12], octave: 0 },
        { kind: 'drone', voice: 'drone', vol: 0.06, every: 4, octave: -1, fifth: true }
      ]
    },
    // ---- on the rails (the arpeggio rides on the rail joints' rhythm)
    rails: {
      root: 'A3', scale: 'mixolydian', bpm: 112, beats: 4, sub: 2, chordBars: 2,
      progs: [[0, 6, 3, 0], [0, 3, 4, 0], [0, 6, 4, 3]],
      reverb: 0.3, humanize: 0.008,
      layers: [
        { kind: 'bass', pattern: 'root2', voice: 'bass', vol: 0.16, octave: -1 },
        { kind: 'arp', voice: 'harp', vol: 0.09, density: 0.7, octave: 0 },
        { kind: 'melody', voice: 'piano', vol: 0.2, density: 0.4, range: [2, 10], octave: 0 },
        { kind: 'pad', voice: 'pad', vol: 0.035, every: 2, octave: -1 }
      ]
    },
    sleeper: {
      root: 'E4', scale: 'minor', bpm: 66, beats: 4, sub: 2, chordBars: 2,
      progs: [[0, 5, 3, 4], [0, 3, 5, 6], [5, 3, 0, 0]],
      reverb: 0.55, humanize: 0.016,
      layers: [
        { kind: 'pad', voice: 'pad', vol: 0.05, every: 1, octave: -1, attack: 2.0 },
        { kind: 'bass', pattern: 'pulse', voice: 'bass', vol: 0.1, octave: -1 },
        { kind: 'melody', voice: 'celesta', vol: 0.16, density: 0.3, range: [0, 9], octave: 0 },
        { kind: 'sparkle', voice: 'glass', vol: 0.05, density: 0.2, octave: 1 }
      ]
    },
    epilogue: {
      root: 'Bb4', scale: 'major', bpm: 84, beats: 3, sub: 2, chordBars: 1,
      progs: [[0, 5, 3, 4], [5, 3, 0, 4], [0, 2, 3, 4], [3, 4, 0, 0]],
      reverb: 0.4, humanize: 0.014,
      slowdown: { perBar: 0.985, min: 52, holdBars: 4, restBars: 2 },
      layers: [
        { kind: 'melody', voice: 'music-box', vol: 0.26, density: 0.55, range: [0, 9], octave: 0 },
        { kind: 'bass', pattern: 'waltz', voice: 'music-box', vol: 0.11, octave: -1 },
        { kind: 'pad', voice: 'pad', vol: 0.04, every: 2, octave: -1 }
      ]
    }
  };

  var THEME_NAMES = Object.keys(THEMES);
  var LAYER_KINDS = ['melody', 'pad', 'bass', 'arp', 'sparkle', 'drone', 'swell'];
  var BASS_PATTERNS = ['root', 'root2', 'fifth', 'walk', 'waltz', 'pulse'];
  var AMB_NAMES = ['wind', 'rain', 'night', 'river', 'room', 'fog', 'crowd', 'tower', 'train', 'engine', 'tunnel', 'station', 'city', 'snow', 'static'];
  var SFX_NAMES = ['step', 'door', 'creak', 'page', 'paper', 'pickup', 'drop', 'chime', 'bell', 'bells2',
    'click', 'tick', 'unlock', 'lock', 'fail', 'success', 'solve', 'ping', 'chat', 'send', 'key', 'clock',
    'water', 'splash', 'whoosh', 'thunder', 'glass', 'cork', 'coin', 'whistle', 'hint', 'hush', 'reveal',
    'pin', 'string', 'stamp', 'slide', 'dial', 'gate', 'rain', 'note', 'bow_c', 'bow_a', 'bow_d', 'bow_e', 'bow_chord'];

  /* ------------------------------------------------------------- constants */
  var FADE = 2.5;          // music crossfade, seconds
  var AMB_FADE = 2.0;      // ambience crossfade
  var LOOKAHEAD = 0.3;     // scheduler window, seconds
  var TICK_MS = 100;       // scheduler interval
  var MAX_MUSIC = 18;      // concurrent music voices
  var MAX_SFX = 36;        // concurrent sfx voices
  var LVL = { music: 0.8, sfx: 1.0, amb: 0.3 };
  // per-sound loudness trims (measured with offline renders so everything sits together)
  var SFX_GAIN = { click: 10, tick: 9, key: 7, dial: 10, pin: 4.5, send: 3.5, step: 3.5, cork: 4.5, stamp: 3.2,
    drop: 3.5, splash: 2.6, glass: 1.8, hint: 1.4, chat: 1.2 };

  /* -------------------------------------------- per-context generated data */
  function makeNoise(ctx, kind, sec) {
    var sr = ctx.sampleRate, len = Math.floor(sr * sec), xf = Math.floor(sr * 0.05);
    var tmp = new Float32Array(len + xf), i, w, last = 0, ss = 0;
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (i = 0; i < tmp.length; i++) {
      w = Math.random() * 2 - 1;
      if (kind === 'pink') { // Paul Kellet's refined pink filter
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
        tmp[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
      } else if (kind === 'brown') {
        last = (last + 0.02 * w) / 1.02; tmp[i] = last;
      } else tmp[i] = w;
    }
    for (i = 0; i < xf; i++) { var a = i / xf; tmp[i] = tmp[i] * a + tmp[len + i] * (1 - a); } // seamless loop
    for (i = 0; i < len; i++) ss += tmp[i] * tmp[i];
    var norm = 0.3 / (Math.sqrt(ss / len) || 1); // equal RMS for every color
    var buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    for (i = 0; i < len; i++) d[i] = clamp(tmp[i] * norm, -1, 1);
    return buf;
  }

  function makeImpulse(ctx, sec) {
    var sr = ctx.sampleRate, len = Math.floor(sr * sec), pre = Math.floor(sr * 0.012), fade = sr * 0.004;
    var buf = ctx.createBuffer(2, len, sr);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c), lp = 0;
      for (var i = pre; i < len; i++) {
        var j = i - pre, x = j / (len - pre);
        lp += (0.6 - 0.5 * x) * ((Math.random() * 2 - 1) - lp); // darker as it decays
        d[i] = lp * Math.pow(1 - x, 2.3) * (j < fade ? j / fade : 1);
      }
    }
    return buf;
  }

  /* ------------------------------------------------------------ envelopes */
  function env(p, t, a, peak, d) { // linear attack, exponential decay to -80 dB
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(Math.max(peak, 1.1e-4), t + a);
    p.exponentialRampToValueAtTime(1e-4, t + a + d);
  }
  function flutter(n, peak, span) { // paper-like irregular bumps
    return function (p, t) {
      p.setValueAtTime(0, t);
      for (var i = 0; i < n; i++) {
        var ti = t + span * (i + rnd(0.05, 0.4)) / n;
        p.linearRampToValueAtTime(peak * rnd(0.35, 1), ti);
        p.linearRampToValueAtTime(peak * rnd(0.04, 0.2), ti + span / n * 0.45);
      }
      p.linearRampToValueAtTime(0, t + span + 0.02);
    };
  }
  function rough(len, peak, step, a, r) { // grinding / scraping texture
    return function (p, t) {
      p.setValueAtTime(0, t);
      p.linearRampToValueAtTime(peak * 0.7, t + a);
      for (var x = t + a + step; x < t + len - r; x += step) p.linearRampToValueAtTime(peak * rnd(0.35, 1), x);
      p.linearRampToValueAtTime(0, t + len);
    };
  }

  /* ------------------------------------------------- voice (node tracker)
   * Collects the nodes of one sound; when its last source ends, everything is
   * disconnected (important on iOS). End times feed the polyphony limiter. */
  function Voice(k) {
    this.k = k; this.ctx = k.ctx; this.nodes = []; this.links = []; this.last = null; this.lastT = -1; this.t0 = Infinity;
  }
  Voice.prototype.n = function (node) { this.nodes.push(node); return node; };
  Voice.prototype.gain = function (v) { var g = this.ctx.createGain(); g.gain.value = v; return this.n(g); };
  Voice.prototype.filter = function (type, f, q) {
    var b = this.ctx.createBiquadFilter(); b.type = type;
    b.frequency.value = clamp(f, 10, this.ctx.sampleRate * 0.45);
    if (q != null) b.Q.value = q;
    return this.n(b);
  };
  Voice.prototype.src = function (s, t0, t1) {
    if (t0 < this.t0) this.t0 = t0;
    if (t1 > this.lastT) { this.lastT = t1; this.last = s; }
    if (t1 > this.k.lastT) { this.k.lastT = t1; this.k.lastSrc = s; }
  };
  Voice.prototype.osc = function (type, f, t0, t1, det) {
    var o = this.ctx.createOscillator(); o.type = type;
    o.frequency.value = clamp(f, 1, this.ctx.sampleRate * 0.45);
    if (det) { det.connect(o.detune); this.links.push([det, o.detune]); }
    o.start(t0); o.stop(t1); this.src(o, t0, t1);
    return this.n(o);
  };
  Voice.prototype.noise = function (kind, t0, t1, rate) {
    var s = this.ctx.createBufferSource(); s.buffer = this.k.E.res[kind] || this.k.E.res.white; s.loop = true;
    if (rate) s.playbackRate.value = rate;
    s.start(t0, Math.random() * (s.buffer.duration - 0.1)); s.stop(t1); this.src(s, t0, t1);
    return this.n(s);
  };
  Voice.prototype.out = function (node, wet, pan) {
    var k = this.k, dst = node;
    if (pan && k.E.hasPan) { var p = this.n(this.ctx.createStereoPanner()); p.pan.value = clamp(pan, -1, 1); node.connect(p); dst = p; }
    dst.connect(k.dry);
    if (wet > 0 && k.wet) { var s = this.gain(wet); dst.connect(s); s.connect(k.wet); }
  };
  Voice.prototype.end = function () {
    var self = this, live = this.k.E.live[this.k.cat];
    if (!this.last) { disconnectAll(this.nodes); return; }
    if (live) { live.push([this.t0, this.lastT]); if (live.length > 300) activeCount(this.k.E, this.k.cat); }
    this.last.onended = function () {
      disconnectAll(self.nodes);
      for (var i = 0; i < self.links.length; i++) { try { self.links[i][0].disconnect(self.links[i][1]); } catch (e) { /* ignore */ } }
      self.nodes = self.links = null;
    };
  };
  function disconnectAll(list) {
    for (var i = 0; list && i < list.length; i++) { try { list[i].disconnect(); } catch (e) { /* ignore */ } }
  }
  // voices of a category that will be sounding at time t (default: now)
  function activeCount(E, cat, t) {
    var arr = E.live[cat], now = E.ctx.currentTime, out = [], n = 0;
    if (t == null) t = now;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i][1] <= now) continue;
      out.push(arr[i]);
      if (arr[i][0] <= t + 0.01 && arr[i][1] > t) n++;
    }
    E.live[cat] = out;
    return n;
  }

  /* ------------------------------------------------------ primitive sounds */
  function tone(k, t, o) {
    var V = new Voice(k), a = o.a != null ? o.a : 0.005, d = o.d != null ? o.d : 0.2, end = t + a + d + 0.03;
    var os = V.osc(o.type || 'sine', o.f, t, end, o.det);
    if (o.f2) { os.frequency.setValueAtTime(o.f, t); os.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || a + d)); }
    var g = V.gain(0), head = os;
    if (o.lp) { var f = V.filter('lowpass', o.lp, o.q || 0.7); os.connect(f); head = f; }
    head.connect(g); env(g.gain, t, a, o.vel || 0.2, d);
    V.out(g, o.wet || 0, o.pan); V.end();
  }

  function burst(k, t, o) {
    var V = new Voice(k), a = o.a != null ? o.a : 0.002, d = o.d != null ? o.d : 0.1;
    var end = t + (o.len || a + d) + 0.03;
    var s = V.noise(o.kind || 'white', t, end, o.rate);
    var f = V.filter(o.ft || 'bandpass', o.f || 1000, o.q != null ? o.q : 1);
    if (o.f2) { f.frequency.setValueAtTime(o.f, t); f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.sweep || a + d)); }
    if (o.fpath) o.fpath(f.frequency, t);
    s.connect(f);
    var head = f;
    if (o.hp) { var h = V.filter('highpass', o.hp, 0.7); f.connect(h); head = h; }
    var g = V.gain(0); head.connect(g);
    if (o.shape) o.shape(g.gain, t); else env(g.gain, t, a, o.vel || 0.2, d);
    V.out(g, o.wet || 0, o.pan); V.end();
  }

  function grains(k, t, n, span, o) {
    for (var i = 0; i < n; i++) {
      burst(k, t + rnd(0, span), {
        kind: o.kind, ft: o.ft, f: o.f * rnd(0.8, 1.25), q: o.q, a: 0.001, d: (o.d || 0.02) * rnd(0.6, 1.4),
        vel: (o.vel || 0.1) * rnd(0.45, 1), wet: o.wet, pan: o.pan != null ? o.pan : rnd(-0.3, 0.3)
      });
    }
  }

  // sum of sine partials: list = [[ratio, amp, decay, type?], ...]
  function partials(k, t, f, vel, list, a, o) {
    var V = new Voice(k), nyq = k.ctx.sampleRate * 0.45, out = V.gain(1), head = out;
    for (var i = 0; i < list.length; i++) {
      var p = list[i], fr = f * p[0];
      if (fr >= nyq || fr < 20) continue;
      var os = V.osc(p[3] || 'sine', fr, t, t + a + p[2] + 0.03, o.det);
      var g = V.gain(0); env(g.gain, t, a, vel * p[1], p[2]); os.connect(g); g.connect(out);
    }
    if (o.lp) { var lp = V.filter('lowpass', o.lp, 0.5); out.connect(lp); head = lp; }
    V.out(head, o.wet || 0, o.pan); V.end();
  }

  function metal(k, t, f, vel, d, o) {
    partials(k, t, f, vel, [[1, 1, d], [2.76, 0.5, d * 0.6], [5.4, 0.25, d * 0.4], [8.93, 0.12, d * 0.25]], 0.001, o || {});
  }

  // church-bell partials relative to the prime: hum, prime, tierce, quint, nominal, ...
  var BELL_BIG = [[0.5, 0.25, 1.6], [1, 0.32, 1.1], [1.19, 0.26, 0.8], [1.5, 0.11, 0.6], [2, 0.4, 0.55],
    [2.51, 0.08, 0.3], [2.68, 0.06, 0.28], [3, 0.07, 0.25], [4.07, 0.04, 0.15]];
  var BELL_SMALL = [[0.5, 0.2, 1.5], [1, 0.3, 1], [1.19, 0.22, 0.75], [1.5, 0.1, 0.55], [2, 0.38, 0.5], [3, 0.06, 0.25]];
  function bellCore(k, t, p, vel, D, list, o) {
    var V = new Voice(k), out = V.gain(1), nyq = k.ctx.sampleRate * 0.45;
    for (var i = 0; i < list.length; i++) {
      var r = list[i], fr = p * r[0] * (1 + rnd(-0.0015, 0.0015));
      if (fr >= nyq) continue;
      var dec = D * r[2], os = V.osc('sine', fr, t, t + dec + 0.05, o.det), g = V.gain(0);
      env(g.gain, t, 0.003, vel * r[1], dec); os.connect(g); g.connect(out);
      if (o.warble && (r[0] === 1 || r[0] === 2)) { // slow beating, the "hum" of a real bell
        var o2 = V.osc('sine', fr + rnd(0.6, 1.5), t, t + dec + 0.05), g2 = V.gain(0);
        env(g2.gain, t, 0.003, vel * r[1] * 0.45, dec); o2.connect(g2); g2.connect(out);
      }
    }
    var head = out;
    if (o.lp) { head = V.filter('lowpass', o.lp, 0.5); out.connect(head); }
    V.out(head, o.wet || 0, o.pan); V.end();
  }

  /* --------------------------------------------------------------- voices
   * Tonal instruments: fn(kit, time, hz, duration, velocity, opts)
   * opts: det (AudioNode feeding detune, for wobble), wet, pan, attack, release, cutoff, bend */
  function decayFor(f, base, slope, lo, hi) { return clamp(base - slope * log2(f / 261.6), lo, hi); }

  function pluckVoice(P) {
    return function (k, t, f, dur, vel, o) {
      var V = new Voice(k), D = P.decay * clamp(1.4 - 0.3 * log2(f / 261.6), 0.5, 1.8), end = t + D + 0.05;
      var o1 = V.osc('triangle', f, t, end, o.det), o2 = V.osc('sawtooth', f * 1.003, t, end, o.det);
      if (o.bend) {
        o1.frequency.setValueAtTime(f * (1 + o.bend), t); o1.frequency.exponentialRampToValueAtTime(f, t + 0.07);
        o2.frequency.setValueAtTime(f * 1.003 * (1 + o.bend), t); o2.frequency.exponentialRampToValueAtTime(f * 1.003, t + 0.07);
      }
      var g2 = V.gain(P.saw); o2.connect(g2);
      var top = Math.min(f * P.bright, 9000), lp = V.filter('lowpass', top, P.q);
      lp.frequency.setValueAtTime(top, t); lp.frequency.exponentialRampToValueAtTime(Math.max(f * 1.2, 90), t + P.sweep);
      o1.connect(lp); g2.connect(lp);
      var g = V.gain(0); lp.connect(g); env(g.gain, t, 0.002, vel, D);
      V.out(g, o.wet || 0, o.pan); V.end();
    };
  }

  function padChord(k, t, freqs, dur, vel, o) {
    var V = new Voice(k), a = o.attack || 1.2, r = o.release || 1.8, hold = Math.max(a, dur);
    var end = t + hold + r + 0.1, cut = o.cutoff || 950;
    var lp = V.filter('lowpass', cut * 0.6, 0.6);
    lp.frequency.setValueAtTime(cut * 0.6, t); lp.frequency.linearRampToValueAtTime(cut, t + a + 0.5);
    var g = V.gain(0); lp.connect(g);
    var lvl = vel / Math.sqrt(freqs.length);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + a);
    g.gain.setValueAtTime(lvl, t + hold); g.gain.setTargetAtTime(0, t + hold, r / 5);
    for (var i = 0; i < freqs.length; i++) {
      for (var j = 0; j < 2; j++) {
        var os = V.osc('sawtooth', freqs[i], t, end, o.det);
        os.detune.value = j ? 7 : -7;
        os.connect(lp);
      }
    }
    V.out(g, o.wet || 0, o.pan); V.end();
  }

  var VOICES = {
    'music-box': function (k, t, f, dur, vel, o) {
      var D = decayFor(f, 2.6, 0.9, 0.6, 2.7);
      partials(k, t, f, vel, [[1, 1, D], [2, 0.09, D * 0.45], [6.27, 0.05, D * 0.12]], 0.0015, o);
    },
    celesta: function (k, t, f, dur, vel, o) {
      var D = decayFor(f, 2.0, 0.6, 0.6, 2.6);
      partials(k, t, f, vel, [[1, 1, D], [2, 0.18, D * 0.3], [4, 0.05, D * 0.12]], 0.004, o);
    },
    chime: function (k, t, f, dur, vel, o) {
      var D = decayFor(f, 3.0, 0.7, 1.0, 3.6);
      partials(k, t, f, vel, [[1, 1, D], [1.002, 0.35, D * 0.9], [2, 0.1, D * 0.5], [2.76, 0.16, D * 0.3], [5.4, 0.05, D * 0.12]], 0.003, o);
    },
    glass: function (k, t, f, dur, vel, o) {
      var D = decayFor(f, 2.4, 0.5, 0.8, 3.0);
      partials(k, t, f, vel, [[1, 1, D], [2, 0.12, D * 0.5]], o.attack || 0.05, o);
    },
    bell: function (k, t, f, dur, vel, o) {
      var D = decayFor(f, 5.0, 1.2, 1.5, 6.0);
      bellCore(k, t, f / 2, vel, D, BELL_SMALL, { det: o.det, wet: o.wet, pan: o.pan });
    },
    pluck: pluckVoice({ bright: 8, sweep: 0.25, decay: 1.0, q: 1.5, saw: 0.35 }),
    harp: pluckVoice({ bright: 6, sweep: 0.4, decay: 1.8, q: 1.0, saw: 0.25 }),
    pizz: pluckVoice({ bright: 5, sweep: 0.09, decay: 0.45, q: 2.5, saw: 0.5 }),
    piano: function (k, t, f, dur, vel, o) {
      var V = new Voice(k), D = decayFor(f, 3.2, 0.8, 1.2, 4.0);
      var ring = Math.min(D, Math.max(dur * 1.6, 0.5) + 0.4), end = t + ring + 0.3;
      var o1 = V.osc('triangle', f, t, end, o.det), o2 = V.osc('sine', f * 2, t, end, o.det);
      var g2 = V.gain(0.22); o2.connect(g2);
      var top = Math.min(f * 5, 8000), lp = V.filter('lowpass', top, 0.5);
      lp.frequency.setValueAtTime(top, t); lp.frequency.exponentialRampToValueAtTime(Math.max(f * 2, 200), t + 0.5);
      o1.connect(lp); g2.connect(lp);
      var g = V.gain(0); lp.connect(g);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.006);
      g.gain.exponentialRampToValueAtTime(vel * 0.4, t + 0.26); g.gain.exponentialRampToValueAtTime(1e-4, t + ring + 0.25);
      V.out(g, o.wet || 0, o.pan); V.end();
    },
    pad: function (k, t, f, dur, vel, o) { padChord(k, t, [f], dur, vel, o); },
    swell: function (k, t, f, dur, vel, o) { // reversed-feeling: exponential crescendo, quick cut
      var V = new Voice(k), len = Math.max(dur, 0.6), end = t + len + 0.12;
      var o1 = V.osc('sine', f, t, end, o.det), o2 = V.osc('triangle', f * 1.001, t, end, o.det), o3 = V.osc('sine', f * 2, t, end, o.det);
      var g2 = V.gain(0.4), g3 = V.gain(0.12); o2.connect(g2); o3.connect(g3);
      var g = V.gain(0); o1.connect(g); g2.connect(g); g3.connect(g);
      g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(vel, t + len * 0.92);
      g.gain.linearRampToValueAtTime(0, t + len + 0.08);
      V.out(g, o.wet || 0, o.pan); V.end();
    },
    drone: function (k, t, f, dur, vel, o) {
      var V = new Voice(k), a = o.attack || 2.5, hold = Math.max(a, dur), end = t + hold + 3;
      var o1 = V.osc('sine', f, t, end, o.det), o2 = V.osc('triangle', f, t, end, o.det), o3 = V.osc('sine', f * 2.002, t, end, o.det);
      o2.detune.value = 5;
      var g2 = V.gain(0.5), g3 = V.gain(0.14); o2.connect(g2); o3.connect(g3);
      var lp = V.filter('lowpass', 700, 0.5); o1.connect(lp); g2.connect(lp); g3.connect(lp);
      var g = V.gain(0); lp.connect(g);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + a);
      g.gain.setValueAtTime(vel, t + hold); g.gain.setTargetAtTime(0, t + hold, 0.5);
      V.out(g, o.wet || 0, o.pan); V.end();
    },
    bass: function (k, t, f, dur, vel, o) {
      var V = new Voice(k), d = Math.max(dur * 1.1, 0.4), end = t + d + 0.05;
      var o1 = V.osc('sine', f, t, end, o.det), o2 = V.osc('triangle', f, t, end, o.det);
      var g2 = V.gain(0.5); o2.connect(g2);
      var lp = V.filter('lowpass', 650, 0.7); o1.connect(lp); g2.connect(lp);
      var g = V.gain(0); lp.connect(g); env(g.gain, t, 0.012, vel, d);
      V.out(g, (o.wet || 0) * 0.5, o.pan); V.end();
    },
    pulse: function (k, t, f, dur, vel, o) {
      var V = new Voice(k), end = t + 0.45;
      var o1 = V.osc('sine', f, t, end, o.det), o2 = V.osc('triangle', f, t, end, o.det);
      o1.frequency.setValueAtTime(f * 1.5, t); o1.frequency.exponentialRampToValueAtTime(f, t + 0.035);
      var g2 = V.gain(0.3); o2.connect(g2);
      var lp = V.filter('lowpass', 320, 0.7); o1.connect(lp); g2.connect(lp);
      var g = V.gain(0); lp.connect(g); env(g.gain, t, 0.006, vel, 0.38);
      V.out(g, (o.wet || 0) * 0.5, o.pan); V.end();
    },
    whistle: function (k, t, f, dur, vel, o) {
      whistlePhrase(k, [{ f: f, t: t, d: Math.max(dur, 0.08) }], vel, o.wet != null ? o.wet : 0.25);
    },
    bow: function (k, t, f, dur, vel, o) { // a bowed string: a saw in a wooden box, and a hand that begins to shake after a while
      var V = new Voice(k), a = o.attack || 0.07, hold = Math.max(dur, a + 0.12), end = t + hold + 0.5;
      var s1 = V.osc('sawtooth', f, t, end, o.det), s2 = V.osc('sawtooth', f * 1.0015, t, end, o.det), g2 = V.gain(0.45);
      var vib = V.osc('sine', f < 200 ? 4.7 : 5.5, t, end), deep = V.gain(0);
      deep.gain.setValueAtTime(0, t + a); deep.gain.linearRampToValueAtTime(f < 200 ? 7 : 11, t + Math.max(a + 0.35, Math.min(hold, 0.9)));
      vib.connect(deep); deep.connect(s1.detune); deep.connect(s2.detune); s2.connect(g2);
      var g = V.gain(0), lp = V.filter('lowpass', clamp(f * 7, 1500, 5200), 0.4);
      [[290, 2.2, 0.7], [520, 1.8, 0.6], [1050, 1.3, 0.34], [2500, 1.1, 0.2]].forEach(function (b) { // the box
        var bp = V.filter('bandpass', b[0], b[1]), bg = V.gain(b[2]); s1.connect(bp); g2.connect(bp); bp.connect(bg); bg.connect(lp);
      });
      var dry = V.gain(0.22); s1.connect(dry); dry.connect(lp); lp.connect(g);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.75, t + a); g.gain.linearRampToValueAtTime(vel, t + Math.max(a + 0.05, hold * 0.45));
      g.gain.linearRampToValueAtTime(vel * 0.7, t + hold); g.gain.setTargetAtTime(0, t + hold, 0.09);
      V.out(g, o.wet != null ? o.wet : 0.3, o.pan); V.end();
    }
  };
  VOICES.musicbox = VOICES['music-box'];
  var VOICE_NAMES = Object.keys(VOICES);
  var TUNE_VEL = { whistle: 0.17, chime: 0.2, bell: 0.22, 'music-box': 0.26, musicbox: 0.26, celesta: 0.24,
    glass: 0.2, pluck: 0.26, harp: 0.26, pizz: 0.3, piano: 0.24, pad: 0.12, swell: 0.12, drone: 0.12, bass: 0.25, pulse: 0.3, bow: 0.3 };

  // One continuous whistled line: a single sine that glides between notes,
  // with breath noise and vibrato that blooms on longer notes.
  function whistlePhrase(k, seq, vel, wet) {
    if (!seq.length) return;
    var V = new Voice(k), first = seq[0], lastN = seq[seq.length - 1];
    var t0 = first.t, tEnd = lastN.t + lastN.d, stop = tEnd + 0.3;
    var os = V.osc('sine', first.f * 0.96, t0, stop);
    var lfo = V.osc('sine', 5.4, t0, stop), lg = V.gain(0); lfo.connect(lg); lg.connect(os.frequency);
    var g = V.gain(0); os.connect(g);
    var nz = V.noise('white', t0, stop), bp = V.filter('bandpass', first.f, 7), nb = V.gain(1.1);
    nz.connect(bp); bp.connect(nb); nb.connect(g);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vel, t0 + 0.05);
    os.frequency.setValueAtTime(first.f * 0.96, t0);
    for (var i = 0; i < seq.length; i++) {
      var n = seq[i], tt = n.t;
      if (i > 0) {
        g.gain.setTargetAtTime(vel * 0.5, tt - 0.03, 0.01);
        g.gain.setTargetAtTime(vel, tt, 0.015);
      }
      os.frequency.setTargetAtTime(n.f, i ? tt - 0.01 : tt, i ? 0.018 : 0.025);
      bp.frequency.setTargetAtTime(n.f, tt, 0.02);
      lg.gain.setTargetAtTime(0, tt, 0.02);
      if (n.d > 0.22) lg.gain.setTargetAtTime(n.f * 0.008, tt + 0.12, 0.1);
    }
    g.gain.setTargetAtTime(0, tEnd - 0.03, 0.035);
    V.out(g, wet, 0); V.end();
  }

  /* ------------------------------------------------------------------- sfx
   * fn(kit, time, opts). All routed through the sfx bus + gentle compressor. */
  function creak(k, t, o) {
    var V = new Voice(k), len = o.len || 0.8, end = t + len + 0.1;
    var s = V.osc('sawtooth', o.f0, t, end), fq = s.frequency;
    var g = V.gain(0), steps = Math.max(4, Math.floor(len / 0.045));
    fq.setValueAtTime(o.f0, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.vel * 0.7, t + 0.07);
    for (var i = 1; i <= steps; i++) {
      var x = i / steps, base = x < 0.45 ? o.f0 + (o.f1 - o.f0) * (x / 0.45) : o.f1 + (o.f2 - o.f1) * ((x - 0.45) / 0.55);
      fq.linearRampToValueAtTime(base * rnd(0.82, 1.18), t + len * x);
      if (x < 0.9) g.gain.linearRampToValueAtTime(o.vel * rnd(0.55, 1), t + len * x);
    }
    g.gain.linearRampToValueAtTime(0, t + len);
    var hp = V.filter('highpass', 300, 0.7), b1 = V.filter('bandpass', o.r1 || 680, 7), b2 = V.filter('bandpass', o.r2 || 1450, 9);
    s.connect(hp); hp.connect(b1); hp.connect(b2); b1.connect(g); b2.connect(g);
    V.out(g, o.wet != null ? o.wet : 0.2, o.pan); V.end();
  }

  function bubble(k, t, vel, pan) {
    var f = rnd(450, 1200);
    tone(k, t, { f: f, f2: f * rnd(1.4, 1.9), glide: 0.035, a: 0.002, d: rnd(0.035, 0.06), vel: vel, pan: pan, wet: 0.2 });
  }

  function drop(k, t, vel) {
    tone(k, t, { f: rnd(1800, 5200), a: 0.001, d: rnd(0.015, 0.04), vel: vel, pan: rnd(-0.8, 0.8), wet: 0.2 });
  }

  function hz(n) { return noteToHz(n); }

  var TUNES = [
    ['D5', 'G5', 'B5', { n: 'A5', d: 0.5 }],
    ['E5', 'G5', 'E5', { n: 'C5', d: 0.5 }],
    [{ n: 'G5', d: 0.2 }, { n: 'A5', d: 0.2 }, 'B5', { n: 'G5', d: 0.55 }],
    ['C6', 'A5', { n: 'F5', d: 0.2 }, { n: 'G5', d: 0.55 }]
  ];
  var FLOURISH = [['G5', 'B5', 'D6', 'G6'], ['E5', 'G5', 'C6', 'E6'], ['C6', 'D6', 'E6', 'G6'], ['D5', 'F#5', 'A5', 'D6']];

  var SFX = {
    step: function (k, t, o) {
      var s = o.surface || 'stone', v = (0.8 + Math.random() * 0.25) * ({ wood: 0.75, grass: 0.45, gravel: 0.75 }[s] || 1);
      if (s === 'wood') {
        tone(k, t, { f: 100 * rnd(0.9, 1.1), f2: 72, glide: 0.08, a: 0.003, d: 0.12, vel: 0.36 * v, lp: 420, wet: 0.08 });
        burst(k, t, { f: 700 * rnd(0.85, 1.15), q: 1.2, d: 0.07, vel: 0.26 * v, wet: 0.08 });
        burst(k, t + rnd(0.03, 0.045), { f: 1150 * rnd(0.9, 1.1), q: 1.5, d: 0.04, vel: 0.1 * v, wet: 0.05 });
      } else if (s === 'grass') {
        grains(k, t, 5, 0.12, { ft: 'highpass', f: 3000, q: 0.7, d: 0.045, vel: 0.14 * v });
        burst(k, t, { kind: 'pink', ft: 'lowpass', f: 260, d: 0.08, vel: 0.2 * v });
      } else if (s === 'gravel') {
        grains(k, t, 9, 0.15, { f: 3000, q: 1.5, d: 0.025, vel: 0.2 * v });
        burst(k, t, { kind: 'brown', ft: 'lowpass', f: 420, d: 0.1, vel: 0.22 * v });
      } else {
        burst(k, t, { kind: 'pink', f: 1500 * rnd(0.85, 1.15), q: 0.9, d: 0.05, vel: 0.3 * v, wet: 0.15 });
        tone(k, t, { f: 150 * rnd(0.9, 1.1), f2: 90, glide: 0.05, a: 0.002, d: 0.06, vel: 0.22 * v, lp: 320, wet: 0.1 });
        burst(k, t + rnd(0.035, 0.05), { f: 2400 * rnd(0.9, 1.1), q: 1.2, d: 0.03, vel: 0.11 * v, wet: 0.12 });
      }
    },
    door: function (k, t) {
      burst(k, t, { f: 3000, q: 2, d: 0.02, vel: 0.16, wet: 0.1 });
      tone(k, t + 0.02, { f: 72, f2: 48, glide: 0.15, a: 0.004, d: 0.35, vel: 0.5, lp: 220, wet: 0.2 });
      burst(k, t + 0.02, { kind: 'brown', ft: 'lowpass', f: 320, d: 0.25, vel: 0.4, wet: 0.2 });
      creak(k, t + 0.1, { len: 0.9, f0: 40 * rnd(0.9, 1.1), f1: 85, f2: 55, vel: 0.9, wet: 0.25 });
    },
    creak: function (k, t) {
      var b = rnd(0.85, 1.2);
      creak(k, t, { len: rnd(0.7, 1.2), f0: 35 * b, f1: 80 * b, f2: 50 * b, vel: 0.85, r1: rnd(600, 760), r2: rnd(1300, 1600) });
    },
    page: function (k, t) {
      burst(k, t, { kind: 'pink', f: 3800, q: 0.6, hp: 1200, len: 0.3, shape: flutter(6, 0.32, 0.28), wet: 0.1 });
      burst(k, t + 0.24, { ft: 'lowpass', f: 1300, d: 0.06, vel: 0.14, wet: 0.08 });
    },
    paper: function (k, t) {
      grains(k, t, 9, 0.28, { ft: 'highpass', f: 3500, q: 0.8, d: 0.022, vel: 0.2 });
      burst(k, t, { kind: 'pink', f: 2500, q: 0.7, len: 0.3, shape: flutter(4, 0.12, 0.28) });
    },
    pickup: function (k, t) {
      var f = hz(pick(['A4', 'C5', 'D5']));
      VOICES.pluck(k, t, f, 0.3, 0.26, { wet: 0.15 });
      VOICES.pluck(k, t + 0.06, f * 1.5, 0.3, 0.15, { wet: 0.2 });
    },
    drop: function (k, t) {
      tone(k, t, { f: 220, f2: 110, glide: 0.12, a: 0.003, d: 0.18, vel: 0.3, lp: 900, wet: 0.1 });
      burst(k, t, { kind: 'brown', ft: 'lowpass', f: 380, d: 0.12, vel: 0.28 });
      burst(k, t + 0.005, { f: 1200, q: 1.2, d: 0.03, vel: 0.08 });
    },
    chime: function (k, t) { // the reunion chime: rising major sixth over a soft G-major glow
      VOICES.glass(k, t, hz('G4'), 2, 0.07, { wet: 0.5, attack: 0.25 });
      VOICES.chime(k, t, hz('D5'), 1.6, 0.22, { wet: 0.45, pan: -0.12 });
      VOICES.chime(k, t + 0.17, hz('B5'), 2.2, 0.2, { wet: 0.5, pan: 0.12 });
      VOICES.celesta(k, t + 0.36, hz('G6'), 1, 0.035, { wet: 0.7 });
    },
    bell: function (k, t, o) {
      var p = (o.f || 110) * rnd(0.98, 1.02);
      bellCore(k, t, p, 0.34, 9, BELL_BIG, { warble: true, lp: 2200, wet: 0.65 });
      burst(k, t, { f: 1500, q: 0.8, d: 0.05, vel: 0.06, wet: 0.5 });
      burst(k, t, { kind: 'brown', ft: 'lowpass', f: 400, d: 0.12, vel: 0.1, wet: 0.5 });
    },
    bells2: function (k, t, o) {
      var p = (o.f || 196) * rnd(0.98, 1.02);
      bellCore(k, t, p, 0.22, 5, BELL_SMALL, { warble: true, lp: 3000, wet: 0.55, pan: -0.25 });
      bellCore(k, t + 0.025, p * 1.5 * 1.0025, 0.19, 4.5, BELL_SMALL, { warble: true, lp: 3000, wet: 0.55, pan: 0.25 });
    },
    click: function (k, t) {
      burst(k, t, { f: 2500, q: 1.5, a: 0.001, d: 0.012, vel: 0.2 });
      tone(k, t, { f: 1800, a: 0.001, d: 0.015, vel: 0.06 });
    },
    tick: function (k, t) {
      burst(k, t, { f: 3800, q: 3, a: 0.001, d: 0.012, vel: 0.22, wet: 0.1 });
      tone(k, t, { f: 2400, a: 0.001, d: 0.012, vel: 0.05 });
    },
    unlock: function (k, t) {
      metal(k, t, 1900, 0.09, 0.06);
      burst(k, t, { f: 4500, q: 2, a: 0.001, d: 0.015, vel: 0.14 });
      burst(k, t + 0.08, { f: 2200, q: 1, a: 0.02, d: 0.08, vel: 0.07 });
      tone(k, t + 0.17, { f: 300, f2: 180, glide: 0.06, a: 0.002, d: 0.07, vel: 0.2, lp: 1500, wet: 0.1 });
      metal(k, t + 0.17, 1300, 0.08, 0.08, { wet: 0.15 });
      burst(k, t + 0.17, { f: 1500, q: 1, d: 0.03, vel: 0.14 });
    },
    lock: function (k, t) {
      burst(k, t, { f: 2000, q: 1, a: 0.02, d: 0.07, vel: 0.07 });
      tone(k, t + 0.07, { f: 260, f2: 160, glide: 0.06, a: 0.002, d: 0.08, vel: 0.22, lp: 1200, wet: 0.1 });
      metal(k, t + 0.07, 1100, 0.08, 0.08, { wet: 0.15 });
      burst(k, t + 0.07, { f: 1300, q: 1, d: 0.035, vel: 0.15 });
      metal(k, t + 0.14, 2300, 0.06, 0.04);
    },
    fail: function (k, t) {
      tone(k, t, { f: 233, f2: 208, glide: 0.15, a: 0.012, d: 0.22, vel: 0.26, lp: 700, wet: 0.1 });
      tone(k, t + 0.13, { f: 196, f2: 175, glide: 0.18, a: 0.012, d: 0.28, vel: 0.2, lp: 600, wet: 0.1 });
    },
    success: function (k, t) {
      VOICES.celesta(k, t, hz('E5'), 0.5, 0.2, { wet: 0.3 });
      VOICES.celesta(k, t + 0.09, hz('A5'), 0.8, 0.2, { wet: 0.35 });
      VOICES.celesta(k, t + 0.18, hz('E6'), 0.8, 0.05, { wet: 0.5 });
    },
    solve: function (k, t) {
      var f = pick(FLOURISH);
      for (var i = 0; i < f.length; i++) {
        var last = i === f.length - 1;
        VOICES['music-box'](k, t + i * 0.11 + rnd(0, 0.01), hz(f[i]), last ? 1.5 : 0.3, last ? 0.26 : 0.22, { wet: 0.35 });
      }
      VOICES['music-box'](k, t + (f.length - 1) * 0.11 + 0.004, hz(f[f.length - 1]) / 2, 1.5, 0.12, { wet: 0.35 });
    },
    ping: function (k, t) {
      tone(k, t, { f: hz('D6'), a: 0.003, d: 0.2, vel: 0.07, wet: 0.25 });
      tone(k, t + 0.06, { f: hz('G6'), a: 0.004, d: 0.7, vel: 0.16, wet: 0.3 });
      tone(k, t + 0.06, { f: hz('G7'), a: 0.004, d: 0.25, vel: 0.03, wet: 0.3 });
    },
    chat: function (k, t) {
      tone(k, t, { f: hz('A5'), a: 0.005, d: 0.18, vel: 0.08, wet: 0.15 });
      tone(k, t + 0.07, { f: hz('E6'), a: 0.005, d: 0.25, vel: 0.065, wet: 0.2 });
    },
    send: function (k, t) {
      tone(k, t, { f: 520, f2: 780, glide: 0.08, a: 0.005, d: 0.14, vel: 0.1, wet: 0.1 });
      burst(k, t, { ft: 'highpass', f: 3000, q: 0.7, a: 0.03, d: 0.08, vel: 0.05 });
    },
    key: function (k, t) {
      burst(k, t, { f: 3000 * rnd(0.8, 1.2), q: 1.2, a: 0.001, d: 0.012, vel: 0.07 * rnd(0.7, 1) });
      tone(k, t, { f: 140 * rnd(0.9, 1.1), a: 0.001, d: 0.025, vel: 0.04, lp: 400 });
    },
    clock: function (k, t) {
      burst(k, t, { f: 2800, q: 4, a: 0.001, d: 0.016, vel: 0.22, wet: 0.2 });
      tone(k, t, { f: 1700, a: 0.001, d: 0.02, vel: 0.05, wet: 0.2 });
      burst(k, t + 0.5, { f: 1900, q: 4, a: 0.001, d: 0.02, vel: 0.2, wet: 0.2 });
      tone(k, t + 0.5, { f: 1200, a: 0.001, d: 0.025, vel: 0.05, wet: 0.2 });
    },
    water: function (k, t) {
      var n = 8 + ((Math.random() * 5) | 0);
      for (var i = 0; i < n; i++) bubble(k, t + rnd(0, 0.9), rnd(0.04, 0.09), rnd(-0.4, 0.4));
      burst(k, t, { ft: 'highpass', f: 2500, q: 0.7, a: 0.15, d: 0.7, vel: 0.03, wet: 0.2 });
    },
    splash: function (k, t) {
      burst(k, t, { f: 1600, f2: 600, sweep: 0.4, q: 0.6, a: 0.004, d: 0.45, vel: 0.36, wet: 0.25 });
      burst(k, t, { kind: 'pink', ft: 'lowpass', f: 650, a: 0.003, d: 0.2, vel: 0.26 });
      tone(k, t, { f: 180, f2: 90, glide: 0.1, a: 0.003, d: 0.1, vel: 0.14, lp: 500 });
      for (var i = 0; i < 5; i++) bubble(k, t + rnd(0.15, 0.7), rnd(0.03, 0.06), rnd(-0.5, 0.5));
    },
    whoosh: function (k, t) {
      burst(k, t, {
        kind: 'pink', q: 1.2, f: 300, len: 0.55, wet: 0.15,
        fpath: function (p, tt) { p.setValueAtTime(300, tt); p.exponentialRampToValueAtTime(1800, tt + 0.22); p.exponentialRampToValueAtTime(500, tt + 0.5); },
        shape: function (p, tt) { p.setValueAtTime(0, tt); p.linearRampToValueAtTime(0.4, tt + 0.2); p.exponentialRampToValueAtTime(1e-4, tt + 0.55); }
      });
    },
    thunder: function (k, t) {
      burst(k, t, {
        kind: 'brown', ft: 'lowpass', f: 320, f2: 120, sweep: 3, q: 0.6, len: 3.6, wet: 0.5,
        shape: function (p, tt) {
          p.setValueAtTime(0, tt); p.linearRampToValueAtTime(0.5, tt + 0.3);
          for (var i = 1; i <= 4; i++) p.linearRampToValueAtTime(0.6 * rnd(0.35, 1) * (1 - i / 6), tt + 0.3 + i * 0.5);
          p.exponentialRampToValueAtTime(1e-4, tt + 3.6);
        }
      });
      burst(k, t + rnd(0.1, 0.4), { kind: 'pink', ft: 'lowpass', f: 600, a: 0.05, d: 0.6, vel: 0.08, wet: 0.5 });
    },
    glass: function (k, t) {
      var f = rnd(1700, 2400);
      partials(k, t, f, 0.12, [[1, 1, 0.35], [2.32, 0.5, 0.2], [4.25, 0.25, 0.12], [6.63, 0.1, 0.08]], 0.001, { wet: 0.25 });
      burst(k, t, { ft: 'highpass', f: 5000, q: 0.7, a: 0.0005, d: 0.006, vel: 0.08 });
      partials(k, t + 0.07, f * rnd(1.05, 1.15), 0.05, [[1, 1, 0.25], [2.32, 0.4, 0.15]], 0.001, { wet: 0.25 });
    },
    cork: function (k, t) {
      tone(k, t, { f: 280, f2: 950, glide: 0.02, a: 0.001, d: 0.06, vel: 0.34, lp: 2500, wet: 0.15 });
      burst(k, t, { f: 900, q: 1.5, a: 0.001, d: 0.02, vel: 0.24 });
      burst(k, t + 0.05, { ft: 'highpass', f: 4000, q: 0.7, a: 0.05, d: 0.5, vel: 0.025 });
    },
    coin: function (k, t) { // plink on the rim, the long fall, a deep echoing plop
      var f = 3200 * rnd(0.95, 1.05), L = [[1, 1, 0.25], [1.53, 0.6, 0.18], [2.37, 0.35, 0.12], [3.1, 0.15, 0.08]];
      partials(k, t, f, 0.12, L, 0.001, { wet: 0.45 });
      partials(k, t + 0.11, f * 1.02, 0.06, L, 0.001, { wet: 0.5 });
      partials(k, t + 0.18, f * 0.99, 0.025, L, 0.001, { wet: 0.6 });
      var tp = t + 1.1, lp = [1200, 800, 600, 450], v = 0.24;
      for (var i = 0; i < 4; i++) {
        tone(k, tp + i * 0.32, { f: 160, f2: 420, glide: 0.05, a: 0.003, d: 0.14, vel: v, lp: lp[i], wet: 0.6 + i * 0.1 });
        burst(k, tp + i * 0.32, { kind: 'pink', f: 600, q: 1, d: 0.1, vel: v * 0.35, wet: 0.6 });
        v *= 0.42;
      }
    },
    whistle: function (k, t, o) {
      var list = parseTune(o.notes || pick(TUNES), 0.18);
      scheduleTune(k, t, list, 'whistle', TUNE_VEL.whistle, 1);
    },
    hint: function (k, t) {
      var ns = ['A7', 'G7', 'E7', 'D7', 'C7', 'A6'], n = 4 + ((Math.random() * 3) | 0), off = chance(0.5) ? 0 : 1;
      for (var i = 0; i < n; i++) {
        tone(k, t + i * 0.055, { f: hz(ns[(i + off) % ns.length]), a: 0.002, d: 0.35, vel: 0.05 * (1 - i / (n + 1)), wet: 0.6, pan: rnd(-0.4, 0.4) });
      }
      burst(k, t, { ft: 'highpass', f: 7000, q: 0.7, a: 0.1, d: 0.4, vel: 0.012, wet: 0.5 });
    },
    hush: function (k, t) { // the mist: a slow breath of filtered noise, a whisper, two faint beating tones
      burst(k, t, {
        kind: 'pink', ft: 'lowpass', q: 2, f: 180, len: 4.4, wet: 0.5,
        fpath: function (p, tt) { p.setValueAtTime(180, tt); p.exponentialRampToValueAtTime(900, tt + 1.8); p.exponentialRampToValueAtTime(300, tt + 4.2); },
        shape: function (p, tt) { p.setValueAtTime(0, tt); p.linearRampToValueAtTime(0.4, tt + 1.6); p.exponentialRampToValueAtTime(1e-4, tt + 4.4); }
      });
      burst(k, t + 0.3, {
        q: 6, f: 1800, len: 3.6, wet: 0.6,
        fpath: function (p, tt) { p.setValueAtTime(1800, tt); p.exponentialRampToValueAtTime(3200, tt + 1.5); p.exponentialRampToValueAtTime(2200, tt + 3.5); },
        shape: function (p, tt) { p.setValueAtTime(0, tt); p.linearRampToValueAtTime(0.09, tt + 1.4); p.exponentialRampToValueAtTime(1e-4, tt + 3.6); }
      });
      tone(k, t + 0.4, { f: hz('E5'), f2: hz('E5') * 0.985, glide: 3.5, a: 1.2, d: 2.8, vel: 0.03, wet: 0.7 });
      tone(k, t + 0.6, { f: hz('F5'), f2: hz('F5') * 0.985, glide: 3.5, a: 1.2, d: 2.6, vel: 0.018, wet: 0.7 });
    },
    reveal: function (k, t) { // a restrained sting: soft timpani, a darkening chord bloom, a bell-like strike
      tone(k, t, { f: 68, f2: 46, glide: 0.4, a: 0.005, d: 1.2, vel: 0.4, lp: 200, wet: 0.3 });
      burst(k, t, { kind: 'brown', ft: 'lowpass', f: 220, d: 0.5, vel: 0.24, wet: 0.3 });
      padChord(k, t, [hz('D3'), hz('A3'), hz('F4'), hz('E5')], 0.9, 0.24, { attack: 0.15, release: 1.6, cutoff: 2400, wet: 0.5 });
      VOICES.bell(k, t + 0.02, hz('D5'), 1, 0.12, { wet: 0.6 });
      VOICES.chime(k, t + 0.1, hz('A5'), 1, 0.08, { wet: 0.6 });
    },
    pin: function (k, t) {
      burst(k, t, { f: 1600, q: 1, a: 0.001, d: 0.012, vel: 0.2 });
      tone(k, t, { f: 320, f2: 200, glide: 0.03, a: 0.001, d: 0.03, vel: 0.14, lp: 900 });
      tone(k, t + 0.002, { f: 5200, a: 0.001, d: 0.02, vel: 0.03 });
    },
    string: function (k, t) {
      VOICES.harp(k, t, hz(pick(['D3', 'E3', 'G3', 'A3'])), 1, 0.3, { wet: 0.2, bend: 0.012 });
    },
    // One long note of each of four players, and all of them together.
    bow_c: function (k, t) { VOICES.bow(k, t, hz('C5'), 2.4, 0.26, { wet: 0.5, attack: 0.16, pan: -0.3 }); },
    bow_a: function (k, t) { VOICES.bow(k, t, hz('A4'), 2.4, 0.27, { wet: 0.5, attack: 0.16, pan: -0.1 }); },
    bow_d: function (k, t) { VOICES.bow(k, t, hz('D4'), 2.6, 0.29, { wet: 0.5, attack: 0.18, pan: 0.1 }); },
    bow_e: function (k, t) { VOICES.bow(k, t, hz('E2'), 3, 0.4, { wet: 0.45, attack: 0.2, pan: 0.25 }); },
    bow_chord: function (k, t) {
      [['E2', 0.34, 0.25], ['D4', 0.19, 0.1], ['A4', 0.17, -0.1], ['C5', 0.17, -0.3]].forEach(function (n, i) { VOICES.bow(k, t + i * 0.05, hz(n[0]), 5.5, n[1], { wet: 0.6, attack: 0.35, pan: n[2] }); });
    },
    stamp: function (k, t) {
      tone(k, t, { f: 130, f2: 65, glide: 0.06, a: 0.003, d: 0.1, vel: 0.45, lp: 400, wet: 0.1 });
      burst(k, t, { kind: 'pink', ft: 'lowpass', f: 700, a: 0.002, d: 0.06, vel: 0.3 });
      burst(k, t + 0.005, { f: 1200, q: 1, d: 0.025, vel: 0.08 });
    },
    slide: function (k, t) {
      burst(k, t, { kind: 'pink', f: 650, q: 1.5, len: 0.36, shape: rough(0.36, 0.28, 0.03, 0.04, 0.05), wet: 0.1 });
      tone(k, t + 0.36, { f: 220, f2: 180, glide: 0.05, a: 0.002, d: 0.06, vel: 0.18, lp: 900, wet: 0.1 });
      burst(k, t + 0.36, { f: 900, q: 1, d: 0.03, vel: 0.1 });
    },
    dial: function (k, t) {
      burst(k, t, { f: 4200 * rnd(0.95, 1.05), q: 4, a: 0.0005, d: 0.008, vel: 0.22 });
      tone(k, t, { f: 2600 * rnd(0.97, 1.03), a: 0.001, d: 0.015, vel: 0.035 });
    },
    gate: function (k, t) {
      burst(k, t, { kind: 'brown', f: 220, q: 1.2, len: 1.5, shape: rough(1.5, 0.6, 0.04, 0.2, 0.2), wet: 0.3 });
      burst(k, t, { kind: 'pink', f: 900, q: 2, len: 1.5, shape: rough(1.5, 0.12, 0.035, 0.2, 0.2), wet: 0.3 });
      tone(k, t + 1.55, { f: 58, f2: 38, glide: 0.3, a: 0.004, d: 0.6, vel: 0.5, lp: 160, wet: 0.35 });
      burst(k, t + 1.55, { kind: 'brown', ft: 'lowpass', f: 260, d: 0.4, vel: 0.36, wet: 0.35 });
      grains(k, t + 1.6, 5, 0.3, { f: 2600, q: 1.5, d: 0.02, vel: 0.08, wet: 0.2 });
    },
    rain: function (k, t) {
      burst(k, t, {
        f: 4500, q: 0.4, len: 2.8, wet: 0.2,
        shape: function (p, tt) { p.setValueAtTime(0, tt); p.linearRampToValueAtTime(0.14, tt + 0.5); p.setValueAtTime(0.14, tt + 1.6); p.exponentialRampToValueAtTime(1e-4, tt + 2.8); }
      });
      for (var i = 0; i < 24; i++) drop(k, t + rnd(0.15, 2.3), rnd(0.02, 0.05));
    },
    note: function (k, t, o) {
      var f = noteToHz(o.n != null ? o.n : 'C5');
      if (!f) return;
      var v = VOICES[o.voice] ? o.voice : 'music-box';
      VOICES[v](k, t, f, Math.max(0.05, num(o.d, 0.35)), TUNE_VEL[v] || 0.22, { wet: 0.3 });
    }
  };

  /* ------------------------------------------------------------------ tunes */
  function parseTune(notes, defD) {
    var out = [];
    if (typeof notes === 'string') notes = notes.split(/[\s,]+/);
    if (!notes || typeof notes.length !== 'number') return out;
    for (var i = 0; i < notes.length; i++) {
      var x = notes[i], n, d = defD;
      if (x && typeof x === 'object') { n = x.n != null ? x.n : x.note; d = num(x.d, defD); }
      else n = x;
      d = clamp(d, 0.04, 8);
      var f = (n == null || n === '-' || n === 'r' || n === 'R' || n === 'rest') ? null : noteToHz(n);
      if (f == null && n != null && n !== '-' && n !== 'r' && n !== 'R' && n !== 'rest') continue; // skip garbage
      out.push({ f: f, d: d });
    }
    return out;
  }

  // returns the tune's length in seconds
  function scheduleTune(k, t, list, voice, vel, speed) {
    var tt = t, phrase = [], fn = VOICES[voice] || VOICES['music-box'];
    function flush() { if (phrase.length) whistlePhrase(k, phrase, vel, 0.25); phrase = []; }
    for (var i = 0; i < list.length; i++) {
      var n = list[i], d = n.d / speed;
      if (n.f) {
        if (voice === 'whistle') phrase.push({ f: n.f, t: tt, d: d });
        else fn(k, tt, n.f, d, vel, { wet: 0.3 });
      } else if (voice === 'whistle') flush();
      tt += d;
    }
    if (voice === 'whistle') flush();
    return tt - t;
  }

  /* ----------------------------------------------------------- music player */
  function Theme(E, name, def) {
    var ctx = E.ctx, now = ctx.currentTime;
    this.E = E; this.name = name; this.def = def;
    this.rootMidi = noteToMidi(def.root); this.scale = SCALES[def.scale];
    this.dry = ctx.createGain(); this.dry.gain.value = 0; this.dry.connect(E.musicDry);
    this.wet = ctx.createGain(); this.wet.gain.value = 0; this.wet.connect(E.musicWet);
    this.nodes = [this.dry, this.wet]; this.srcs = [];
    this.inp = this.dry; this.det = null;
    if (def.wobble) { // shared slow LFO -> detune of every note: tape wobble
      var lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = def.wobble.rate; lg.gain.value = def.wobble.depth;
      lfo.connect(lg); lfo.start(now); this.srcs.push(lfo); this.nodes.push(lfo, lg); this.det = lg;
    }
    if (def.echo) {
      var ec = def.echo, inp = ctx.createGain(), dl = ctx.createDelay(4), fb = ctx.createGain();
      var lp = ctx.createBiquadFilter(), eo = ctx.createGain();
      dl.delayTime.value = ec.beats * 60 / def.bpm; fb.gain.value = ec.feedback;
      lp.type = 'lowpass'; lp.frequency.value = ec.lp || 2400; eo.gain.value = ec.mix || 0.5;
      inp.connect(this.dry); inp.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(eo);
      eo.connect(this.dry); eo.connect(this.wet);
      if (this.det) { var dm = ctx.createGain(); dm.gain.value = 0.0002; this.det.connect(dm); dm.connect(dl.delayTime); this.nodes.push(dm); }
      this.nodes.push(inp, dl, fb, lp, eo); this.inp = inp;
    }
    this.k = { E: E, ctx: ctx, dry: this.inp, wet: this.wet, cat: 'music', lastT: -1, lastSrc: null };
    this.st = { bar: 0, bpm: def.bpm, ci: -1, cbLeft: 0, seg: -1, prog: def.progs[0], rest: 0, atMin: 0 };
    this.ls = def.layers.map(function () { return {}; });
    this.nextCh = this.genChord();
    this.next = now + 0.08; this.stopped = false; this.fadeEnd = 0;
  }
  Theme.prototype.genChord = function () {
    var st = this.st, d = this.def, start = false;
    if (st.cbLeft <= 0) {
      st.ci++;
      if (st.ci >= st.prog.length) { st.ci = 0; if (chance(0.6)) st.prog = pick(d.progs); }
      st.cbLeft = d.chordBars || 1; st.seg++; start = true;
    }
    st.cbLeft--;
    return { deg: st.prog[st.ci], start: start, seg: st.seg };
  };
  // crossfade; the current level is tracked in JS (older Safari reports stale AudioParam.value)
  Theme.prototype.fade = function (to, dur) {
    var now = this.E.ctx.currentTime, r = this.ramp, gs = [this.dry.gain, this.wet.gain], cur = 0;
    if (r) cur = now >= r.t1 ? r.to : r.from + (r.to - r.from) * clamp((now - r.t0) / Math.max(1e-3, r.t1 - r.t0), 0, 1);
    for (var i = 0; i < 2; i++) {
      gs[i].cancelScheduledValues(now); gs[i].setValueAtTime(cur, now); gs[i].linearRampToValueAtTime(to, now + dur);
    }
    this.ramp = { from: cur, to: to, t0: now, t1: now + dur };
    this.fadeEnd = now + dur;
  };
  Theme.prototype.destroy = function () {
    for (var i = 0; i < this.srcs.length; i++) { try { this.srcs[i].stop(); } catch (e) { /* ignore */ } }
    disconnectAll(this.nodes); this.srcs = []; this.nodes = []; this.stopped = true;
  };
  Theme.prototype.tick = function (until) {
    if (this.stopped) return;
    var now = this.E.ctx.currentTime;
    if (this.next < now - 0.02) this.next = now + 0.05; // stalled timer: re-anchor instead of bursting
    var guard = 0;
    while (this.next < until && guard++ < 8) this.next += this.planBar(this.next);
  };
  Theme.prototype.degMidi = function (deg, oct) {
    var sc = this.scale, n = sc.length, o = Math.floor(deg / n);
    return this.rootMidi + 12 * ((oct || 0) + o) + sc[deg - o * n];
  };
  Theme.prototype.play = function (voice, t, midi, dur, vel, x) {
    var fn = VOICES[voice];
    if (!fn || activeCount(this.E, 'music', t) >= MAX_MUSIC) return;
    fn(this.k, Math.max(t, this.E.ctx.currentTime), mtof(midi), dur, vel, {
      det: this.det, wet: x && x.wet != null ? x.wet : this.def.reverb, pan: x && x.pan, attack: x && x.attack
    });
  };
  Theme.prototype.chord = function (voice, t, midis, dur, vel, x) {
    if (voice === 'pad') {
      if (activeCount(this.E, 'music', t) >= MAX_MUSIC) return;
      padChord(this.k, Math.max(t, this.E.ctx.currentTime), midis.map(mtof), dur, vel,
        { det: this.det, wet: this.def.reverb, attack: x && x.attack });
    } else for (var i = 0; i < midis.length; i++) this.play(voice, t, midis[i], dur, vel / Math.sqrt(midis.length), x);
  };
  Theme.prototype.stepTime = function (B, s) {
    var t = B.t0 + s * B.step, h = this.def.humanize || 0;
    if (this.def.swing && s % 2 === 1) t += this.def.swing * B.step;
    return t + rnd(-h, h);
  };
  Theme.prototype.planBar = function (t0) {
    var d = this.def, st = this.st, beat = 60 / st.bpm;
    var B = { t0: t0, beat: beat, step: beat / d.sub, steps: d.beats * d.sub, beats: d.beats, sub: d.sub, barDur: beat * d.beats };
    B.chordLen = (d.chordBars || 1) * B.barDur;
    if (st.rest > 0) { st.rest--; return B.barDur; }
    B.ch = this.nextCh; this.nextCh = this.genChord(); B.next = this.nextCh;
    for (var i = 0; i < d.layers.length; i++) {
      var L = d.layers[i];
      try { LAYERS[L.kind](this, L, B, this.ls[i]); } catch (e) { /* never let one layer kill the theme */ }
    }
    st.bar++;
    if (d.slowdown) { // the music box winds down... then is wound up again
      var sd = d.slowdown;
      st.bpm = Math.max(sd.min, st.bpm * sd.perBar);
      if (st.bpm <= sd.min && ++st.atMin > (sd.holdBars || 4)) {
        st.rest = sd.restBars || 2; st.bpm = d.bpm; st.atMin = 0; st.bar = 0;
      }
    }
    return B.barDur;
  };

  // nearest chord tone; sometimes the second-nearest (if close) so lines don't see-saw
  function nearestChordTone(deg, root, n) {
    var c = [];
    for (var k = -3; k <= 3; k++) for (var j = 0; j < 3; j++) c.push(root + j * 2 + k * n);
    c.sort(function (a, b) { return Math.abs(a - deg) - Math.abs(b - deg) + (Math.random() - 0.5) * 0.1; });
    return (Math.abs(c[1] - deg) <= 2 && chance(0.35)) ? c[1] : c[0];
  }
  var STEP_W = [-1, -1, -1, 1, 1, 1, -2, 2, 2, -2, 0, 3, -3, 4];
  function makeMotif(B, dens) {
    var rh = [0], maxN = 2 + Math.round(dens * 4);
    for (var s = 1; s < B.steps && rh.length < maxN; s++) {
      if (chance((s % B.sub === 0 ? 0.5 : 0.2) * (0.5 + dens))) rh.push(s);
    }
    var iv = rh.map(function (_, i) { return i === 0 ? pick([0, 1, -1, 2, -2, 3, -3]) : pick(STEP_W); });
    return { rh: rh, iv: iv };
  }
  function mutate(rh, B) {
    var r = rh.slice();
    if (r.length > 1 && chance(0.5)) r.splice(1 + ((Math.random() * (r.length - 1)) | 0), 1);
    else { var s = 1 + ((Math.random() * (B.steps - 1)) | 0); if (r.indexOf(s) < 0) r.push(s); }
    return r.sort(function (a, b) { return a - b; });
  }
  function low(P, deg) { return deg > 3 ? deg - P.scale.length : deg; } // keep chords near the root

  var LAYERS = {
    melody: function (P, L, B, S) {
      var pos = P.st.bar % 4, n = P.scale.length, lo = L.range[0], hi = L.range[1];
      if (S.deg == null) S.deg = Math.round((lo + hi) / 2);
      if (pos === 0 || !S.m) { S.m = makeMotif(B, L.density); S.silent = !chance(0.35 + L.density * 0.75); }
      if (S.silent || !chance(0.5 + L.density * 0.6)) return;
      var rh = S.m.rh, iv = S.m.iv;
      if (pos === 1 && chance(0.4)) rh = mutate(rh, B);
      else if (pos === 2) {
        var m2 = makeMotif(B, L.density);
        if (chance(0.5)) rh = m2.rh;
        iv = chance(0.5) ? iv.map(function (x) { return -x; }) : m2.iv;
      } else if (pos === 3) { rh = chance(0.5) ? [0] : [0, B.sub * 2]; iv = [pick([0, 1, -1]), pick([-1, -2, 1])]; }
      for (var i = 0; i < rh.length; i++) {
        var s = rh[i], deg = S.deg + (iv[i % iv.length] || 0);
        var strong = s === 0 || (B.beats !== 3 && s % (B.sub * 2) === 0);
        if (strong) deg = nearestChordTone(deg, B.ch.deg, n);
        else if (L.avoid && L.avoid.indexOf(mod(deg, n)) >= 0) deg += chance(0.5) ? 1 : -1;
        while (deg > hi) deg -= 2;
        while (deg < lo) deg += 2;
        S.deg = deg;
        var ns = i + 1 < rh.length ? rh[i + 1] : B.steps;
        P.play(L.voice, P.stepTime(B, s), P.degMidi(deg, L.octave), (ns - s) * B.step, L.vol * (strong ? 1 : 0.8) * rnd(0.85, 1.05));
      }
    },
    pad: function (P, L, B) {
      if (!B.ch.start || B.ch.seg % (L.every || 1)) return;
      var d = low(P, B.ch.deg), degs = [d, d + 2, d + 4];
      if (L.add9 && chance(0.6)) degs.push(d + 8);
      P.chord(L.voice, B.t0, degs.map(function (x) { return P.degMidi(x, L.octave); }), B.chordLen, L.vol, { attack: L.attack });
    },
    bass: function (P, L, B) {
      var d = low(P, B.ch.deg), r = P.degMidi(d, L.octave), v = L.vol, t = B.t0, b;
      switch (L.pattern) {
        case 'root':
          if (B.ch.start) P.play(L.voice, t, r, B.chordLen * 0.95, v);
          break;
        case 'root2':
          P.play(L.voice, t, r, B.beat * 2, v);
          if (B.beats >= 4 && chance(0.75)) P.play(L.voice, P.stepTime(B, 2 * B.sub), chance(0.6) ? P.degMidi(d + 4, L.octave) : r, B.beat * 2, v * 0.75);
          break;
        case 'fifth':
          if (B.ch.start) P.chord(L.voice, t, [r, r + 7], B.chordLen, v, { attack: 1.5 });
          break;
        case 'waltz':
          P.play(L.voice, t, r, B.beat, v);
          var hi = [P.degMidi(d + 2, L.octave), P.degMidi(d + 4, L.octave)];
          for (b = 1; b < B.beats; b++) { // "pah-pah": full dyad, then sometimes just one note
            if (!chance(0.9)) continue;
            var both = b === 1 || chance(0.5), one = pick(hi);
            for (var j = 0; j < hi.length; j++) if (both || hi[j] === one) P.play(L.voice, P.stepTime(B, b * B.sub), hi[j], B.beat, v * 0.5);
          }
          break;
        case 'walk':
          var nd = low(P, B.next.deg), target = P.degMidi(nd, L.octave);
          var line = [r, P.degMidi(d + (chance(0.5) ? 2 : 1), L.octave), P.degMidi(d + (chance(0.6) ? 4 : 2), L.octave),
            chance(0.4) ? target + (chance(0.5) ? 1 : -1) : P.degMidi(nd + (chance(0.5) ? 1 : -1), L.octave)];
          if (B.beats === 3) line = [line[0], line[2], line[3]];
          for (b = 0; b < line.length && b < B.beats; b++) {
            if (b === 2 && chance(0.15)) continue;
            P.play(L.voice, P.stepTime(B, b * B.sub), line[b], B.beat * 0.85, v * (b === 0 ? 1 : 0.8));
          }
          break;
        case 'pulse':
          for (b = 0; b < B.beats; b++) {
            if (b === 0 || chance(0.7)) P.play(L.voice, t + b * B.beat, r, B.beat * 0.8, v * (b === 0 ? 1 : 0.6));
          }
          break;
      }
    },
    arp: function (P, L, B, S) {
      var d = low(P, B.ch.deg), tones = [d, d + 2, d + 4, d + 7, d + 9];
      if (S.i == null) { S.i = 0; S.dir = 1; }
      for (var s = 0; s < B.steps; s++) {
        if (!chance(L.density * (s % B.sub === 0 ? 1 : 0.7))) continue;
        S.i = clamp(S.i, 0, tones.length - 1);
        P.play(L.voice, P.stepTime(B, s), P.degMidi(tones[S.i], L.octave), B.step * 3, L.vol * rnd(0.8, 1));
        S.i += S.dir;
        if (S.i >= tones.length - 1 || S.i <= 0) S.dir = -S.dir;
      }
    },
    sparkle: function (P, L, B) {
      if (!chance(L.density)) return;
      var cnt = chance(0.3) ? 2 : 1;
      for (var i = 0; i < cnt; i++) {
        var s = (Math.random() * B.steps) | 0, deg = B.ch.deg + pick([0, 2, 4, 7]);
        P.play(L.voice, P.stepTime(B, s), P.degMidi(deg, L.octave), 1.5, L.vol * rnd(0.6, 1),
          { wet: Math.min(1, P.def.reverb + 0.3), pan: rnd(-0.5, 0.5) });
      }
    },
    drone: function (P, L, B) {
      var every = L.every || 4;
      if (P.st.bar % every) return;
      var r = P.degMidi(0, L.octave);
      P.chord(L.voice, B.t0, L.fifth ? [r, r + 7] : [r], every * B.barDur + 0.5, L.vol, { attack: 2 });
    },
    swell: function (P, L, B) {
      if (!B.ch.start || B.ch.seg % (L.every || 1)) return;
      var d = low(P, B.ch.deg), degs = [d, d + 2, d + 4];
      for (var i = 0; i < degs.length; i++) {
        var off = i * B.beat * 0.5;
        P.play(L.voice, B.t0 + off, P.degMidi(degs[i], L.octave), B.chordLen * 0.95 - off, L.vol);
      }
    }
  };

  /* ---------------------------------------------------------------- ambience */
  function Amb(E, name) {
    var ctx = E.ctx, now = ctx.currentTime;
    this.E = E; this.ctx = ctx; this.name = name;
    this.dry = ctx.createGain(); this.dry.gain.value = 0; this.dry.connect(E.ambDry);
    this.wet = ctx.createGain(); this.wet.gain.value = 0; this.wet.connect(E.ambWet);
    this.nodes = [this.dry, this.wet]; this.srcs = []; this.events = [];
    this.k = { E: E, ctx: ctx, dry: this.dry, wet: this.wet, cat: 'amb', lastT: -1, lastSrc: null };
    this.stopped = false; this.fadeEnd = 0;
    AMB[name](this, now + 0.02);
  }
  Amb.prototype.node = function (n) { this.nodes.push(n); return n; };
  Amb.prototype.gain = function (v) { var g = this.ctx.createGain(); g.gain.value = v; return this.node(g); };
  Amb.prototype.filt = function (type, f, q) {
    var b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return this.node(b);
  };
  Amb.prototype.loop = function (kind, t, rate) {
    var s = this.ctx.createBufferSource(); s.buffer = this.E.res[kind]; s.loop = true;
    if (rate) s.playbackRate.value = rate;
    s.start(t, Math.random() * (s.buffer.duration - 0.1)); this.srcs.push(s); return this.node(s);
  };
  Amb.prototype.lfo = function (rate, depth, param, t) {
    var o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.value = rate * rnd(0.85, 1.15); g.gain.value = depth; o.connect(g); g.connect(param);
    o.start(t); this.srcs.push(o); this.node(o); this.node(g);
  };
  Amb.prototype.chain = function () {
    for (var i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]);
    return arguments[arguments.length - 1];
  };
  Amb.prototype.out = function (node, wet) {
    node.connect(this.dry);
    if (wet) { var s = this.gain(wet); node.connect(s); s.connect(this.wet); }
  };
  Amb.prototype.bed = function (kind, t, type, f, q, level, wet) { // looping filtered noise layer
    var g = this.gain(level), fl = this.filt(type, f, q);
    this.chain(this.loop(kind, t), fl, g); this.out(g, wet);
    return { f: fl, g: g };
  };
  Amb.prototype.every = function (t, fn) { this.events.push({ next: t, fn: fn }); };
  Amb.prototype.tick = function (until) {
    if (this.stopped) return;
    var now = this.ctx.currentTime;
    for (var i = 0; i < this.events.length; i++) {
      var ev = this.events[i], guard = 0;
      if (ev.next < now - 0.05) ev.next = now + 0.02;
      while (ev.next < until && guard++ < 50) ev.next += Math.max(0.02, ev.fn(ev.next) || 1);
    }
  };
  Amb.prototype.fade = Theme.prototype.fade;
  Amb.prototype.destroy = Theme.prototype.destroy;

  function clockTick(k, t, f, vel, wet) {
    burst(k, t, { f: f, q: 4, a: 0.001, d: 0.02, vel: vel, wet: wet });
    tone(k, t, { f: f * 0.55, a: 0.001, d: 0.025, vel: vel * 0.3, wet: wet });
  }

  var AMB = {
    wind: function (A, t) {
      var w = A.bed('pink', t, 'bandpass', 500, 0.7, 0.3, 0.15);
      A.lfo(0.063, 260, w.f.frequency, t); A.lfo(0.11, 0.13, w.g.gain, t);
      var lo = A.bed('brown', t, 'lowpass', 220, 0.5, 0.25, 0);
      A.lfo(0.047, 0.1, lo.g.gain, t);
    },
    rain: function (A, t) {
      var h = A.bed('white', t, 'highpass', 900, 0.5, 0.14, 0.2);
      var lp = A.filt('lowpass', 6500, 0.5); h.g.disconnect(); h.g.connect(lp); A.out(lp, 0.2);
      var body = A.bed('pink', t, 'bandpass', 1800, 0.5, 0.22, 0.15);
      A.lfo(0.08, 0.06, body.g.gain, t);
      A.every(t + 0.1, function (tt) { drop(A.k, tt, rnd(0.008, 0.03)); return rnd(0.05, 0.3); });
    },
    night: function (A, t) {
      A.bed('brown', t, 'lowpass', 350, 0.5, 0.22, 0);
      A.bed('pink', t, 'bandpass', 3000, 0.4, 0.02, 0);
      var crickets = [{ f: rnd(4100, 4400), pan: -0.5 }, { f: rnd(4500, 4800), pan: 0.45 }];
      A.every(t + 0.3, function (tt) {
        var c = pick(crickets), V = new Voice(A.k), n = 3 + ((Math.random() * 2) | 0), end = tt + n * 0.045 + 0.05;
        var o = V.osc('sine', c.f * rnd(0.99, 1.01), tt, end), g = V.gain(0);
        for (var i = 0; i < n; i++) {
          var pt = tt + i * 0.045;
          g.gain.setValueAtTime(0, pt); g.gain.linearRampToValueAtTime(0.03 * rnd(0.6, 1), pt + 0.006); g.gain.linearRampToValueAtTime(0, pt + 0.026);
        }
        o.connect(g); V.out(g, 0.3, c.pan); V.end();
        return chance(0.3) ? 0.25 : rnd(0.5, 2.0);
      });
      A.every(t + rnd(12, 25), function (tt) { // a far owl, now and then
        tone(A.k, tt, { f: 370, f2: 345, glide: 0.4, a: 0.06, d: 0.4, vel: 0.05, lp: 800, wet: 0.5, pan: 0.3 });
        tone(A.k, tt + 0.55, { f: 365, f2: 330, glide: 0.6, a: 0.08, d: 0.7, vel: 0.05, lp: 800, wet: 0.5, pan: 0.3 });
        return rnd(25, 50);
      });
    },
    river: function (A, t) {
      A.bed('brown', t, 'bandpass', 350, 0.5, 0.3, 0.1);
      var m = A.bed('pink', t, 'bandpass', 1100, 0.7, 0.12, 0.15);
      A.lfo(0.21, 0.04, m.g.gain, t); A.lfo(0.07, 250, m.f.frequency, t);
      A.bed('white', t, 'highpass', 3500, 0.5, 0.015, 0);
      A.every(t + 0.2, function (tt) { bubble(A.k, tt, rnd(0.01, 0.035), rnd(-0.6, 0.6)); return rnd(0.08, 0.5); });
    },
    room: function (A, t) {
      A.bed('brown', t, 'lowpass', 160, 0.5, 0.3, 0);
      A.bed('pink', t, 'bandpass', 600, 0.3, 0.02, 0);
      A.every(t + 0.3, function (tt) { A.tock = !A.tock; clockTick(A.k, tt, A.tock ? 2000 : 2800, 0.1, 0.25); return 1.0; });
    },
    fog: function (A, t) {
      var lo = A.bed('pink', t, 'lowpass', 420, 1.2, 0.3, 0.2);
      A.lfo(0.045, 160, lo.f.frequency, t); A.lfo(0.031, 0.12, lo.g.gain, t);
      var wh = A.bed('white', t, 'bandpass', 2200, 5, 0.04, 0.3);
      A.lfo(0.09, 700, wh.f.frequency, t); A.lfo(0.05, 0.025, wh.g.gain, t);
      var sub = A.ctx.createOscillator(), sg = A.gain(0.02); sub.frequency.value = 49; sub.connect(sg); sub.start(t);
      A.srcs.push(sub); A.node(sub); A.out(sg, 0);
    },
    crowd: function (A, t) {
      A.bed('brown', t, 'bandpass', 420, 0.6, 0.25, 0.1);
      var lp = A.filt('lowpass', 1400, 0.5); A.out(lp, 0.3);
      for (var i = 0; i < 4; i++) {
        (function (base, pan) {
          var bp = A.filt('bandpass', base, 3), g = A.gain(0), dst = lp;
          if (A.E.hasPan) { var p = A.node(A.ctx.createStereoPanner()); p.pan.value = pan; p.connect(lp); dst = p; }
          A.chain(A.loop('pink', t), bp, g, dst);
          var left = 0;
          A.every(t + rnd(0, 1.5), function (tt) {
            if (left <= 0) { // pause between utterances
              g.gain.setTargetAtTime(0, tt, 0.08); left = 4 + ((Math.random() * 14) | 0); return rnd(0.6, 2.5);
            }
            left--;
            g.gain.setTargetAtTime(rnd(0.12, 0.7), tt, 0.03);
            bp.frequency.setTargetAtTime(base * rnd(0.8, 1.25), tt, 0.05);
            return rnd(0.09, 0.22);
          });
        })(rnd(350, 900), rnd(-0.7, 0.7));
      }
    },
    tower: function (A, t) {
      var lo = A.bed('brown', t, 'lowpass', 300, 0.5, 0.25, 0.1);
      A.lfo(0.05, 0.1, lo.g.gain, t);
      var w1 = A.bed('pink', t, 'bandpass', 820, 9, 0.22, 0.3);
      A.lfo(0.08, 120, w1.f.frequency, t); A.lfo(0.13, 0.15, w1.g.gain, t);
      var w2 = A.bed('pink', t, 'bandpass', 1240, 12, 0.12, 0.3);
      A.lfo(0.06, 150, w2.f.frequency, t); A.lfo(0.09, 0.09, w2.g.gain, t);
      A.every(t + 0.5, function (tt) {
        A.tock = !A.tock;
        burst(A.k, tt, { f: A.tock ? 950 : 1300, q: 3, a: 0.001, d: 0.05, vel: 0.12, wet: 0.5 });
        tone(A.k, tt, { f: A.tock ? 400 : 520, a: 0.002, d: 0.08, vel: 0.06, wet: 0.5 });
        return 2.0;
      });
    },
    // ---- on the rails
    train: function (A, t) { // inside a carriage: body rumble, sway, the rail joints going by
      var lo = A.bed('brown', t, 'lowpass', 180, 0.6, 0.34, 0);
      A.lfo(0.37, 0.06, lo.g.gain, t);
      var mid = A.bed('pink', t, 'bandpass', 700, 0.8, 0.05, 0.05);
      A.lfo(0.21, 120, mid.f.frequency, t);
      A.bed('white', t, 'highpass', 5000, 0.5, 0.006, 0);
      var n = 0;
      A.every(t + 0.4, function (tt) { // ta-dum … ta-dum: two bogies over each joint
        var v = rnd(0.07, 0.1);
        burst(A.k, tt, { f: rnd(260, 320), q: 3, a: 0.002, d: 0.06, vel: v, wet: 0.05, pan: -0.15 });
        tone(A.k, tt, { f: 70, a: 0.002, d: 0.08, vel: v * 0.6 });
        burst(A.k, tt + 0.16, { f: rnd(240, 300), q: 3, a: 0.002, d: 0.07, vel: v * 1.1, wet: 0.05, pan: 0.15 });
        tone(A.k, tt + 0.16, { f: 64, a: 0.002, d: 0.09, vel: v * 0.7 });
        if (chance(0.03)) tone(A.k, tt + 0.5, { f: 2900, f2: 3150, glide: 1.2, a: 0.5, d: 1.0, vel: 0.006, lp: 4000, wet: 0.4 }); // a far flange squeal
        n++;
        return n % 2 ? 0.5 : 0.9;
      });
    },
    engine: function (A, t) { // the footplate: firebox roar, chuff, hiss, the same joints louder
      var roar = A.bed('brown', t, 'lowpass', 260, 0.7, 0.36, 0);
      A.lfo(0.9, 0.05, roar.g.gain, t);
      var fire = A.bed('pink', t, 'bandpass', 900, 0.6, 0.06, 0.1);
      A.lfo(0.3, 200, fire.f.frequency, t);
      var hiss = A.bed('white', t, 'highpass', 3000, 0.5, 0.02, 0.1);
      A.lfo(0.11, 0.012, hiss.g.gain, t);
      var n = 0;
      A.every(t + 0.2, function (tt) { // four chuffs to a wheel turn
        n++;
        burst(A.k, tt, { kind: 'pink', f: 500, f2: 260, sweep: 0.18, q: 1.2, a: 0.01, d: 0.2, vel: n % 4 === 1 ? 0.16 : 0.1, wet: 0.15 });
        if (n % 8 === 0) {
          burst(A.k, tt + 0.1, { f: rnd(240, 300), q: 3, a: 0.002, d: 0.06, vel: 0.1, wet: 0.05 });
          burst(A.k, tt + 0.26, { f: rnd(240, 300), q: 3, a: 0.002, d: 0.06, vel: 0.11, wet: 0.05 });
        }
        return 0.27;
      });
    },
    tunnel: function (A, t) { // the same train, boxed in stone: a resonant roar, faster joints
      var lo = A.bed('brown', t, 'lowpass', 220, 0.8, 0.42, 0.2);
      A.lfo(0.5, 0.06, lo.g.gain, t);
      var box = A.bed('pink', t, 'bandpass', 420, 6, 0.12, 0.4);
      A.lfo(0.17, 60, box.f.frequency, t);
      var n = 0;
      A.every(t + 0.3, function (tt) {
        var v = rnd(0.09, 0.13);
        burst(A.k, tt, { f: rnd(300, 360), q: 4, a: 0.002, d: 0.05, vel: v, wet: 0.5 });
        burst(A.k, tt + 0.13, { f: rnd(280, 340), q: 4, a: 0.002, d: 0.06, vel: v, wet: 0.5 });
        n++;
        return n % 2 ? 0.4 : 0.7;
      });
    },
    station: function (A, t) { // a night platform: open air, a waiting engine breathing, far clanks
      var w = A.bed('pink', t, 'bandpass', 450, 0.6, 0.12, 0.3);
      A.lfo(0.05, 160, w.f.frequency, t);
      A.bed('brown', t, 'lowpass', 140, 0.5, 0.14, 0);
      A.every(t + rnd(1, 3), function (tt) { // the engine letting off steam
        burst(A.k, tt, { f: 4200, q: 0.8, a: 0.3, d: 1.6, vel: 0.025, wet: 0.4, pan: rnd(-0.5, 0.5) });
        return rnd(6, 14);
      });
      A.every(t + rnd(4, 9), function (tt) { // a coupling clank somewhere down the yard
        metal(A.k, tt, rnd(300, 420), 0.03, 0.5, { wet: 0.6, pan: rnd(-0.8, 0.8) });
        return rnd(9, 20);
      });
    },
    // ---- the city in winter
    city: function (A, t) { // distant traffic, a tram bell now and then
      var lo = A.bed('brown', t, 'lowpass', 300, 0.5, 0.26, 0.1);
      A.lfo(0.04, 0.08, lo.g.gain, t);
      var hum = A.bed('pink', t, 'bandpass', 800, 0.7, 0.05, 0.2);
      A.lfo(0.07, 220, hum.f.frequency, t);
      A.every(t + rnd(5, 12), function (tt) {
        var f = rnd(1500, 1700), pan = rnd(-0.7, 0.7);
        tone(A.k, tt, { f: f, a: 0.002, d: 0.6, vel: 0.03, wet: 0.6, pan: pan });
        tone(A.k, tt + 0.22, { f: f, a: 0.002, d: 0.8, vel: 0.025, wet: 0.6, pan: pan });
        return rnd(14, 30);
      });
    },
    snow: function (A, t) { // muffled, nearly silent, the odd soft gust
      var lo = A.bed('pink', t, 'lowpass', 300, 0.7, 0.14, 0.3);
      A.lfo(0.03, 0.08, lo.g.gain, t);
      var g = A.bed('white', t, 'bandpass', 1600, 1.5, 0.01, 0.4);
      A.lfo(0.07, 0.012, g.g.gain, t); A.lfo(0.05, 500, g.f.frequency, t);
    },
    static: function (A, t) { // a radio left on between stations: hiss, crackle, a thin far tone
      var h = A.bed('white', t, 'bandpass', 2600, 0.6, 0.05, 0);
      A.lfo(0.4, 0.02, h.g.gain, t);
      A.bed('brown', t, 'lowpass', 200, 0.5, 0.12, 0);
      A.every(t + 0.2, function (tt) {
        burst(A.k, tt, { f: rnd(2000, 6000), q: 2, a: 0.001, d: rnd(0.005, 0.02), vel: rnd(0.02, 0.06) });
        return chance(0.25) ? rnd(0.02, 0.06) : rnd(0.15, 0.9);
      });
      A.every(t + rnd(3, 8), function (tt) {
        tone(A.k, tt, { f: rnd(900, 1300), a: 0.4, d: 1.4, vel: 0.006, lp: 2500, wet: 0.2 });
        return rnd(8, 20);
      });
    }
  };

  /* ------------------------------------------------------------------ engine */
  function buildGraph(E) {
    var ctx = E.ctx;
    function g(v, dst) { var n = ctx.createGain(); n.gain.value = v; if (dst) n.connect(dst); return n; }
    function comp(n, th, knee, ratio, att, rel) {
      n.threshold.value = th; n.knee.value = knee; n.ratio.value = ratio; n.attack.value = att; n.release.value = rel; return n;
    }
    E.res = { white: makeNoise(ctx, 'white', 2), pink: makeNoise(ctx, 'pink', 3), brown: makeNoise(ctx, 'brown', 3) };
    E.hasPan = typeof ctx.createStereoPanner === 'function';
    E.live = { music: [], sfx: [], amb: [] };
    E.comp = comp(ctx.createDynamicsCompressor(), -10, 8, 4, 0.003, 0.25);
    E.comp.connect(ctx.destination);
    E.master = g(1, E.comp);
    E.conv = ctx.createConvolver(); E.conv.buffer = makeImpulse(ctx, 2.4);
    E.revRet = g(0.55, E.master); E.conv.connect(E.revRet);
    E.musicDry = g(0, E.master); E.musicWet = g(0, E.conv);
    E.sfxComp = comp(ctx.createDynamicsCompressor(), -18, 12, 2.5, 0.003, 0.2);
    E.sfxComp.connect(E.master);
    E.sfxDry = g(0, E.sfxComp); E.sfxWet = g(0, E.conv);
    E.ambDry = g(0, E.master); E.ambWet = g(0, E.conv);
  }

  function create(opts) {
    opts = opts || {};
    var S = {
      vol: { music: clamp(num(opts.music, 0.5), 0, 1), sfx: clamp(num(opts.sfx, 0.7), 0, 1), amb: null, master: 1 },
      E: null, given: opts.context || null, failed: false,
      wantTheme: null, theme: null, wantAmb: null, amb: null, timer: null, hostSusp: false, last: {}, bufs: {},
      look: LOOKAHEAD
    };
    if (typeof opts.ambience === 'number') S.vol.amb = clamp(opts.ambience, 0, 1);

    function Ctor() { return HAS_WIN ? (window.AudioContext || window.webkitAudioContext || null) : null; }
    function ensure() {
      if (S.E) return S.E;
      if (S.failed) return null;
      try {
        var ctx = S.given;
        if (!ctx) { var C = Ctor(); if (!C) return null; ctx = new C(); }
        var E = { ctx: ctx, offline: typeof ctx.startRendering === 'function' };
        buildGraph(E); S.E = E; applyVol(true);
        return E;
      } catch (e) { S.failed = true; S.E = null; return null; }
    }
    function curve(v) { return Math.pow(v, 1.5); }
    function ambVol() { return S.vol.amb == null ? S.vol.sfx : S.vol.amb; }
    function setG(node, v, now, hard) {
      var p = node.gain;
      p.cancelScheduledValues(now);
      if (hard) p.setValueAtTime(v, now); else p.setTargetAtTime(v, now, 0.05);
    }
    function applyVol(hard) {
      var E = S.E; if (!E) return;
      var now = E.ctx.currentTime, m = S.vol.master;
      var mv = LVL.music * curve(S.vol.music) * m, sv = LVL.sfx * curve(S.vol.sfx) * m, av = LVL.amb * curve(ambVol()) * m;
      setG(E.musicDry, mv, now, hard); setG(E.musicWet, mv, now, hard);
      setG(E.sfxDry, sv, now, hard); setG(E.sfxWet, sv, now, hard);
      setG(E.ambDry, av, now, hard); setG(E.ambWet, av, now, hard);
    }
    function retire(x, dur) {
      x.stopped = true; x.fade(0, dur);
      if (S.E.offline) return;
      setTimeout(function chk() {
        try {
          var c = x.E.ctx;
          if (c.state !== 'closed' && c.currentTime < x.fadeEnd + 0.1) { setTimeout(chk, 700); return; }
          x.destroy();
        } catch (e) { /* ignore */ }
      }, (dur + 0.4) * 1000);
    }
    function syncMusic() {
      var E = S.E; if (!E) return;
      var want = S.vol.music > 0 ? S.wantTheme : null;
      if (S.theme && S.theme.name === want) return;
      if (S.theme) { retire(S.theme, FADE); S.theme = null; }
      if (want) { S.theme = new Theme(E, want, THEMES[want]); S.theme.fade(1, FADE); }
      timerSync(); pump();
    }
    function syncAmb() {
      var E = S.E; if (!E) return;
      var want = ambVol() > 0 ? S.wantAmb : null;
      if (S.amb && S.amb.name === want) return;
      if (S.amb) { retire(S.amb, AMB_FADE); S.amb = null; }
      if (want) { S.amb = new Amb(E, want); S.amb.fade(1, AMB_FADE); }
      timerSync(); pump();
    }
    function pump(until) {
      var E = S.E; if (!E) return;
      if (until == null) {
        if (E.offline || S.hostSusp || E.ctx.state !== 'running') return;
        until = E.ctx.currentTime + S.look;
      }
      if (S.theme) S.theme.tick(until);
      if (S.amb) S.amb.tick(until);
    }
    function timerSync() {
      var need = !!(S.E && !S.E.offline && !S.hostSusp && (S.theme || S.amb));
      if (need && !S.timer) S.timer = setInterval(function () { try { pump(); } catch (e) { /* ignore */ } }, TICK_MS);
      else if (!need && S.timer) { clearInterval(S.timer); S.timer = null; }
    }
    function callKit(E, o, trim) { // per-call volume / pan, disconnected when the sound ends
      var ctx = E.ctx, v = clamp(num(o.vol, 1), 0, 2) * (trim || 1), dry = ctx.createGain(), wet = ctx.createGain(), nodes = [dry, wet];
      dry.gain.value = v; wet.gain.value = v; wet.connect(E.sfxWet);
      if (o.pan && E.hasPan) { var p = ctx.createStereoPanner(); p.pan.value = clamp(num(o.pan, 0), -1, 1); dry.connect(p); p.connect(E.sfxDry); nodes.push(p); }
      else dry.connect(E.sfxDry);
      return { E: E, ctx: ctx, dry: dry, wet: wet, cat: 'sfx', nodes: nodes, lastT: -1, lastSrc: null };
    }
    function finishKit(k) {
      if (!k.lastSrc) { disconnectAll(k.nodes); return; }
      var prev = k.lastSrc.onended;
      k.lastSrc.onended = function (ev) { try { if (prev) prev(ev); } catch (e) { /* ignore */ } disconnectAll(k.nodes); };
    }
    function canPlay() {
      var E = S.E;
      return !!(E && S.vol.sfx > 0 && !S.hostSusp && E.ctx.state !== 'closed');
    }

    // a recorded sound, fetched and decoded once: a promise of its AudioBuffer (or of null)
    function buffer(url) {
      var E = S.E;
      if (!E || typeof fetch !== 'function') return Promise.resolve(null);
      if (!S.bufs[url]) {
        S.bufs[url] = fetch(url).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (ab) {
          if (!ab) return null;
          // the callback form too, for older Safari
          return new Promise(function (res) { try { var p = E.ctx.decodeAudioData(ab, res, function () { res(null); }); if (p && p.then) p.then(res, function () { res(null); }); } catch (e) { res(null); } });
        }).catch(function () { return null; });
        S.bufs[url].then(function (b) { if (!b) delete S.bufs[url]; });
      }
      return S.bufs[url];
    }

    var engine = {
      sample: function (url, o) {
        try {
          if (typeof url !== 'string' || !canPlay()) return;
          o = (o && typeof o === 'object') ? o : {};
          var E = S.E, t0 = E.ctx.currentTime;
          if (S.last[url] != null && t0 >= S.last[url] && t0 - S.last[url] < 0.06) return; // de-duplicate bursts
          S.last[url] = t0;
          buffer(url).then(function (b) {
            // the file can't be had (offline, not kept): the built-in sound like it, if one was named
            if (!b) { if (typeof o.like === 'string') engine.sfx(o.like, o); return; }
            if (!canPlay()) return;
            var ctx = E.ctx, src = ctx.createBufferSource(), g = ctx.createGain();
            src.buffer = b; g.gain.value = clamp(num(o.gain, 1), 0, 4);
            src.connect(g); g.connect(E.sfxDry);
            src.onended = function () { try { src.disconnect(); g.disconnect(); } catch (e) { /* ignore */ } };
            src.start(Math.max(ctx.currentTime, t0) + 0.005 + clamp(num(o.delay, 0), 0, 30));
          });
        } catch (e) { /* never throw */ }
      },
      preload: function (urls) { try { if (S.E && Array.isArray(urls)) urls.forEach(function (u) { if (typeof u === 'string') buffer(u); }); } catch (e) { /* never throw */ } },
      unlock: function () {
        try {
          var E = ensure();
          if (!E) return Promise.resolve(false);
          S.hostSusp = false;
          var p = null;
          if (!E.offline) {
            var c = E.ctx, b = c.createBuffer(1, 1, c.sampleRate), s = c.createBufferSource(); // iOS: sound inside the gesture
            s.buffer = b; s.connect(c.destination); s.start(0);
            if (c.state !== 'running' && c.resume) p = c.resume();
            // opt-in: keep playing when the iPhone ring/silent switch is on (Safari 16.4+)
            if (opts.ignoreSilentSwitch && typeof navigator !== 'undefined' && navigator.audioSession) navigator.audioSession.type = 'playback';
          }
          syncMusic(); syncAmb(); timerSync();
          if (p && p.then) return p.then(function () { try { pump(); } catch (e) { /* ignore */ } return true; }, function () { return false; });
          return Promise.resolve(true);
        } catch (e) { return Promise.resolve(false); }
      },
      setVolume: function (kind, v) {
        try {
          if (kind === 'ambience' || kind === 'amb') {
            S.vol.amb = v == null ? null : clamp(num(v, 0), 0, 1); applyVol(); syncAmb(); return;
          }
          v = clamp(num(v, 0), 0, 1);
          if (kind === 'music') { S.vol.music = v; applyVol(); syncMusic(); }
          else if (kind === 'sfx') { S.vol.sfx = v; applyVol(); if (S.vol.amb == null) syncAmb(); }
          else if (kind === 'master') { S.vol.master = v; applyVol(); }
        } catch (e) { /* never throw */ }
      },
      getVolume: function (kind) {
        if (kind === 'ambience' || kind === 'amb') return ambVol();
        return S.vol[kind] != null ? S.vol[kind] : null;
      },
      sfx: function (name, o) {
        try {
          if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(SFX, name) || !canPlay()) return;
          o = (o && typeof o === 'object') ? o : {};
          var E = S.E, now = E.ctx.currentTime;
          if (S.last[name] != null && now >= S.last[name] && now - S.last[name] < 0.025) return; // de-duplicate bursts
          S.last[name] = now;
          if (activeCount(E, 'sfx') >= MAX_SFX) return;
          var k = callKit(E, o, SFX_GAIN[name]);
          try { SFX[name](k, now + 0.006 + clamp(num(o.delay, 0), 0, 30), o); } finally { finishKit(k); }
        } catch (e) { /* never throw */ }
      },
      music: function (name) {
        try {
          if (name === undefined) return;
          name = name || null;
          if (name !== null && !Object.prototype.hasOwnProperty.call(THEMES, name)) return;
          if (name === S.wantTheme) return;
          S.wantTheme = name; syncMusic();
        } catch (e) { /* never throw */ }
      },
      ambience: function (name) {
        try {
          if (name === undefined) return;
          name = name || null;
          if (name !== null && !Object.prototype.hasOwnProperty.call(AMB, name)) return;
          if (name === S.wantAmb) return;
          S.wantAmb = name; syncAmb();
        } catch (e) { /* never throw */ }
      },
      playTune: function (notes, o) {
        try {
          o = (o && typeof o === 'object') ? o : {};
          var list = parseTune(notes, clamp(num(o.d, 0.35), 0.04, 8));
          if (!list.length || !canPlay()) return Promise.resolve();
          var E = S.E, voice = VOICES[o.voice] ? o.voice : 'whistle', speed = clamp(num(o.speed, 1), 0.1, 10);
          var k = callKit(E, o), lead = 0.03 + clamp(num(o.delay, 0), 0, 30), total;
          try { total = scheduleTune(k, E.ctx.currentTime + lead, list, voice, TUNE_VEL[voice] || 0.22, speed); } finally { finishKit(k); }
          return new Promise(function (res) { setTimeout(res, (lead + total) * 1000 + 30); });
        } catch (e) { return Promise.resolve(); }
      },
      note: function (n, d, voice) {
        try {
          var f = noteToHz(n);
          if (!f || !canPlay()) return;
          var v = VOICES[voice] ? voice : 'music-box', k = callKit(S.E, {});
          try { VOICES[v](k, S.E.ctx.currentTime + 0.006, f, clamp(num(d, 0.35), 0.04, 8), TUNE_VEL[v] || 0.22, { wet: 0.3 }); } finally { finishKit(k); }
        } catch (e) { /* never throw */ }
      },
      suspend: function () {
        try {
          S.hostSusp = true; timerSync();
          var E = S.E;
          if (E && !E.offline && E.ctx.state === 'running') { var p = E.ctx.suspend(); if (p && p.catch) p.catch(function () { }); }
        } catch (e) { /* never throw */ }
      },
      resume: function () {
        try {
          S.hostSusp = false;
          var E = S.E; if (!E) return;
          if (!E.offline && E.ctx.state !== 'running' && E.ctx.state !== 'closed') {
            var p = E.ctx.resume();
            if (p && p.then) p.then(function () { try { pump(); } catch (e) { /* ignore */ } }, function () { });
          }
          timerSync(); pump();
        } catch (e) { /* never throw */ }
      },
      // how far ahead the scheduler plans; a hidden page's timers fire about once a second,
      // so a host that keeps playing in the background asks for a few seconds (null = default)
      lookahead: function (sec) {
        try { S.look = sec == null ? LOOKAHEAD : clamp(num(sec, LOOKAHEAD), 0.05, 10); pump(); } catch (e) { /* never throw */ }
        return S.look;
      },
      get available() {
        try { return !S.failed && !!(S.given || Ctor()); } catch (e) { return false; }
      }
    };
    // test / offline-render hooks (not part of the public contract)
    Object.defineProperty(engine, '_pump', { value: function (until) { try { pump(until); } catch (e) { /* ignore */ } } });
    Object.defineProperty(engine, '_context', { get: function () { return S.E ? S.E.ctx : null; } });
    return engine;
  }

  var api = {
    create: create,
    noteToHz: noteToHz,
    noteToMidi: noteToMidi,
    themes: THEME_NAMES.slice(),
    sfxNames: SFX_NAMES.slice(),
    ambiences: AMB_NAMES.slice(),
    voices: VOICE_NAMES.slice(),
    _defs: { THEMES: THEMES, SCALES: SCALES, LAYER_KINDS: LAYER_KINDS, BASS_PATTERNS: BASS_PATTERNS, SFX: SFX, AMB: AMB, VOICES: VOICES }
  };

  if (HAS_WIN) window.__KeepersAudio = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
