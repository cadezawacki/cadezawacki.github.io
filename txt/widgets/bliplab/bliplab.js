/* Blip Lab for Cade.txt — a retro sound-effect generator.
 *
 * Tap a generator (coin, laser, boom, power-up, hit, jump, blip, confirm,
 * error, warp, step, splash) for a fresh randomized sound in that region of
 * the parameter space, then tweak it with grouped sliders, mutate it, undo and
 * redo through its history, save it to a synced library, share it as a short
 * text code or export it as WAV (one file, or every starred sound as a ZIP).
 *
 * Synth: a pure, deterministic function of the parameters and a 32-bit seed.
 * Every parameter is stored as an integer slider position (0..n) and mapped to
 * physical units (Hz, ms, octaves per second, semitones…), so a sound is a
 * handful of small integers: that is what the library stores, what history
 * snapshots hold and what the share code packs. Signal chain per output sample
 * at 44.1 kHz:
 *   oscillator ×8 oversampled (pulse with duty + duty sweep, saw, triangle,
 *   sine — all with optional phase-modulation FM — or pitched white noise, or
 *   "metal": a short-loop 15-bit LFSR) → resonant state-variable low-pass
 *   (cutoff sweep) inside the oversampled loop → box decimation → 12 dB/oct
 *   high-pass (sweep) → envelope (attack, sustain with punch, curved decay) →
 *   phaser comb (offset + sweep) → sample-rate reduction → echo → DC blocker;
 *   then one pass for normalize / volume, bit crush, a soft limiter and short
 *   raised-cosine fades so nothing clicks. Pitch: start frequency, exponential
 *   slide and delta slide, vibrato, an arpeggio of up to 8 jumps, a cutoff
 *   that ends the sound once a falling pitch crosses it, and retrigger.
 * The renderer works in chunks over preallocated buffers (resumable, so the
 * UI renders a little per animation frame and never allocates while a slider
 * is dragged); a chunked render is bit-identical to a one-shot render.
 *
 * Share code: base64url of [version, bit-packed slider positions, seed,
 * zero pad, CRC-16] — 60 characters; a corrupted character fails the CRC.
 * Library: Cade.syncedBlob('bliplab') — { v, items: [{ id, n, c, s, t, u }],
 * gone: { id: secs } }: per-item newest edit wins, deletions are tombstones.
 *
 * Everything above the UI guard is DOM-free and unit-tested (bliplab.test.js).
 */
(function () {
  'use strict';

  var Engine = (function () {
    var SR = 44100, OS = 8, OSR = SR * OS;
    var TWO_PI = Math.PI * 2, INV_2PI = 1 / TWO_PI;
    var MAX_DRY = 6 * SR;                         // longest envelope (6 s)
    var MAX_TAIL = Math.round(2.5 * SR);          // longest echo tail
    var MIN_DRY = Math.round(0.01 * SR);          // shortest sound (10 ms)
    var REL = Math.round(0.006 * SR);             // release when the pitch cutoff ends a sound
    var FADE_IN = 48, FADE_OUT = REL;
    var MAX_LEN = MAX_DRY + REL + MAX_TAIL + 64;
    var TRACE = 256;                              // control trace: one point per 256 samples
    var VERSION = 1;
    var hasOwn = Object.prototype.hasOwnProperty;

    var WAVES = ['square', 'saw', 'triangle', 'sine', 'noise', 'metal'];
    var WAVE_LABEL = ['Square', 'Saw', 'Triangle', 'Sine', 'Noise', 'Metal'];
    var WAVE_GAIN = [0.7, 0.8, 1, 1, 0.8, 0.7];

    var GROUPS = [
      { k: 'wave', l: 'Wave' }, { k: 'env', l: 'Envelope' }, { k: 'pitch', l: 'Pitch' },
      { k: 'arp', l: 'Arp & repeat' }, { k: 'filter', l: 'Filter' }, { k: 'fx', l: 'Effects' }, { k: 'out', l: 'Output' },
    ];

    // Parameter table. n = slider steps (positions 0..n); m = mapping:
    //   lin a..b · pow a..b (curve c, fine near a) · log a..b · log0 (0 = off, then log a..b)
    //   bip ±b (curve c, 0 in the middle) · int a+i · crush (bits 16 − i, 0 = off)
    //   rate (0 = off, then log 44.1 kHz down to b) · enum / bool.
    // d = default in physical units; t = long name (tooltips, aria labels).
    var PARAMS = [
      { k: 'wave', g: 'wave', l: 'Wave', t: 'Waveform', n: 5, m: 'enum', d: 0 },
      { k: 'duty', g: 'wave', l: 'Duty', t: 'Pulse width (square)', n: 1000, m: 'lin', a: 2, b: 50, u: '%', d: 50 },
      { k: 'dutySweep', g: 'wave', l: 'Duty sweep', t: 'Pulse-width sweep (square)', n: 1000, m: 'bip', b: 100, c: 2, u: '%/s', d: 0 },
      { k: 'fm', g: 'wave', l: 'FM depth', t: 'Frequency-modulation depth (tonal waves)', n: 1000, m: 'pow', a: 0, b: 12, c: 2, u: '', d: 0 },
      { k: 'fmRatio', g: 'wave', l: 'FM ratio', t: 'Modulator-to-carrier frequency ratio', n: 1000, m: 'log', a: 0.25, b: 16, u: '×', d: 1 },
      { k: 'attack', g: 'env', l: 'Attack', t: 'Attack time', n: 1000, m: 'pow', a: 0, b: 2000, c: 3, u: 'ms', d: 0 },
      { k: 'sustain', g: 'env', l: 'Sustain', t: 'Sustain time', n: 1000, m: 'pow', a: 0, b: 2500, c: 2.5, u: 'ms', d: 80 },
      { k: 'punch', g: 'env', l: 'Punch', t: 'Extra level at the start of the sustain, fading out across it', n: 1000, m: 'lin', a: 0, b: 100, u: '%', d: 0 },
      { k: 'decay', g: 'env', l: 'Decay', t: 'Decay time', n: 1000, m: 'pow', a: 0, b: 3000, c: 2.5, u: 'ms', d: 220 },
      { k: 'freq', g: 'pitch', l: 'Frequency', t: 'Start frequency', n: 1000, m: 'log', a: 25, b: 6000, u: 'Hz', d: 440 },
      { k: 'floor', g: 'pitch', l: 'Cutoff', t: 'Pitch cutoff: the sound ends when a falling pitch crosses it', n: 1000, m: 'log0', a: 20, b: 3000, u: 'Hz', d: 0 },
      { k: 'slide', g: 'pitch', l: 'Slide', t: 'Pitch slide', n: 1000, m: 'bip', b: 10, c: 2, u: 'oct/s', d: 0 },
      { k: 'accel', g: 'pitch', l: 'Δ slide', t: 'Change in slide per second', n: 1000, m: 'bip', b: 30, c: 2.5, u: 'oct/s²', d: 0 },
      { k: 'vib', g: 'pitch', l: 'Vibrato', t: 'Vibrato depth', n: 1000, m: 'pow', a: 0, b: 12, c: 2.5, u: 'st', d: 0 },
      { k: 'vibRate', g: 'pitch', l: 'Vib rate', t: 'Vibrato speed', n: 1000, m: 'log', a: 0.5, b: 40, u: 'Hz', d: 6 },
      { k: 'arpStep', g: 'arp', l: 'Arp step', t: 'Arpeggio jump in semitones', n: 48, m: 'int', a: -24, u: 'st', d: 0 },
      { k: 'arpTime', g: 'arp', l: 'Arp time', t: 'Time between arpeggio jumps', n: 1000, m: 'log0', a: 10, b: 1000, u: 'ms', d: 0 },
      { k: 'arpCount', g: 'arp', l: 'Arp jumps', t: 'Number of arpeggio jumps', n: 7, m: 'int', a: 1, u: '×', d: 1 },
      { k: 'repeat', g: 'arp', l: 'Retrigger', t: 'Retrigger rate: restarts pitch, arpeggio and duty', n: 1000, m: 'log0', a: 0.5, b: 40, u: 'Hz', d: 0 },
      { k: 'lpCut', g: 'filter', l: 'Low-pass', t: 'Low-pass cutoff', n: 1000, m: 'log', a: 60, b: 22050, u: 'Hz', d: 22050 },
      { k: 'lpSweep', g: 'filter', l: 'LP sweep', t: 'Low-pass cutoff sweep', n: 1000, m: 'bip', b: 8, c: 2, u: 'oct/s', d: 0 },
      { k: 'lpRes', g: 'filter', l: 'Resonance', t: 'Low-pass resonance', n: 1000, m: 'lin', a: 0, b: 95, u: '%', d: 0 },
      { k: 'hpCut', g: 'filter', l: 'High-pass', t: 'High-pass cutoff', n: 1000, m: 'log0', a: 20, b: 8000, u: 'Hz', d: 0 },
      { k: 'hpSweep', g: 'filter', l: 'HP sweep', t: 'High-pass cutoff sweep', n: 1000, m: 'bip', b: 8, c: 2, u: 'oct/s', d: 0 },
      { k: 'phase', g: 'fx', l: 'Phaser', t: 'Phaser offset', n: 1000, m: 'pow', a: 0, b: 15, c: 2, u: 'ms', d: 0 },
      { k: 'phaseSweep', g: 'fx', l: 'Ph sweep', t: 'Phaser sweep', n: 1000, m: 'bip', b: 20, c: 2, u: 'ms/s', d: 0 },
      { k: 'crush', g: 'fx', l: 'Bit crush', t: 'Bit depth', n: 15, m: 'crush', d: 16 },
      { k: 'rate', g: 'fx', l: 'Downsample', t: 'Sample-rate reduction', n: 1000, m: 'rate', b: 1000, u: 'Hz', d: SR },
      { k: 'echo', g: 'fx', l: 'Echo', t: 'Echo delay', n: 1000, m: 'log0', a: 20, b: 600, u: 'ms', d: 0 },
      { k: 'echoFb', g: 'fx', l: 'Echo amt', t: 'Echo feedback', n: 1000, m: 'lin', a: 0, b: 85, u: '%', d: 35 },
      { k: 'vol', g: 'out', l: 'Volume', t: 'Output level', n: 100, m: 'lin', a: 0, b: 100, u: '%', d: 70 },
      { k: 'norm', g: 'out', l: 'Normalize', t: 'Normalize the peak level', n: 1, m: 'bool', d: 1 },
    ];
    var DEF = {};
    PARAMS.forEach(function (d) {
      DEF[d.k] = d;
      d.bits = Math.ceil(Math.log(d.n + 1) / Math.LN2);
    });

    function clampI(i, n) { return i < 0 ? 0 : i > n ? n : i; }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }

    // ---- slider position <-> physical value -------------------------------------------------
    function toValue(d, i) {
      var n = d.n, t = i / n;
      switch (d.m) {
        case 'lin': return d.a + (d.b - d.a) * t;
        case 'pow': return d.a + (d.b - d.a) * Math.pow(t, d.c);
        case 'log': return d.a * Math.pow(d.b / d.a, t);
        case 'log0': return i <= 0 ? 0 : d.a * Math.pow(d.b / d.a, (i - 1) / (n - 1));
        case 'bip': { var s = (2 * i - n) / n; return (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), d.c) * d.b; }
        case 'int': return d.a + i;
        case 'crush': return 16 - i;
        case 'rate': return i <= 0 ? SR : SR * Math.pow(d.b / SR, t);
        default: return i;
      }
    }
    function toIndex(d, v) {
      var n = d.n, t;
      v = +v;
      if (v !== v) return d.di;
      switch (d.m) {
        case 'lin': t = (v - d.a) / (d.b - d.a); break;
        case 'pow': t = v <= d.a ? 0 : Math.pow(Math.min(1, (v - d.a) / (d.b - d.a)), 1 / d.c); break;
        case 'log': t = v <= d.a ? 0 : Math.log(v / d.a) / Math.log(d.b / d.a); break;
        case 'log0':
          if (v <= 0) return 0;
          t = v <= d.a ? 0 : Math.min(1, Math.log(v / d.a) / Math.log(d.b / d.a));
          return clampI(1 + Math.round(t * (n - 1)), n);
        case 'bip': {
          var s = Math.pow(Math.min(1, Math.abs(v) / d.b), 1 / d.c) * (v < 0 ? -1 : 1);
          return clampI(Math.round((s + 1) * n / 2), n);
        }
        case 'int': return clampI(Math.round(v - d.a), n);
        case 'crush': return clampI(Math.round(16 - v), n);
        case 'rate':
          if (v >= SR) return 0;
          t = v <= d.b ? 1 : Math.log(v / SR) / Math.log(d.b / SR);
          break;
        default: return clampI(Math.round(v), n);
      }
      return clampI(Math.round(t * n), n);
    }
    PARAMS.forEach(function (d) { d.di = 0; d.di = toIndex(d, d.d); });
    // Is a parameter at its "off" / neutral position? (mutate keeps those mostly as they are)
    function isOff(d, i) {
      if (d.m === 'log0' || d.m === 'crush' || d.m === 'rate') return i === 0;
      if (d.m === 'bip') return i * 2 === d.n;
      if (d.k === 'lpCut') return i === d.n;
      if (d.k === 'fm' || d.k === 'phase' || d.k === 'vib' || d.k === 'punch' || d.k === 'lpRes') return i === 0;
      return false;
    }
    function value(p, k) { return toValue(DEF[k], p[k]); }
    function setValue(p, k, v) { p[k] = toIndex(DEF[k], v); return p; }

    // ---- display ------------------------------------------------------------------------------
    var MINUS = '−';
    function sgn(v, s) { return (v > 0 ? '+' : v < 0 ? MINUS : '') + s; }
    function num(v, dp) { return Math.abs(v).toFixed(dp); }
    function fmtHz(v) {
      if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 1 : 2) + ' kHz';
      return (v >= 100 ? Math.round(v) : v.toFixed(1)) + ' Hz';
    }
    function fmtMs(v) {
      if (v >= 1000) return (v / 1000).toFixed(2) + ' s';
      return (v >= 10 ? Math.round(v) : v.toFixed(1)) + ' ms';
    }
    function format(k, i) {
      var d = DEF[k], v = toValue(d, i);
      switch (k) {
        case 'wave': return WAVE_LABEL[i] || '?';
        case 'norm': return i ? 'on' : 'off';
        case 'duty': case 'punch': case 'lpRes': case 'echoFb': case 'vol': return Math.round(v) + '%';
        case 'dutySweep': return v === 0 ? '0' : sgn(v, num(v, Math.abs(v) < 10 ? 1 : 0)) + ' %/s';
        case 'fm': return v === 0 ? 'off' : v.toFixed(2);
        case 'fmRatio': return v.toFixed(2) + '×';
        case 'attack': case 'sustain': case 'decay': return v === 0 ? '0' : fmtMs(v);
        case 'freq': case 'vibRate': return fmtHz(v);
        case 'floor': case 'hpCut': case 'repeat': return v === 0 ? 'off' : fmtHz(v);
        case 'lpCut': return i === d.n ? 'off' : fmtHz(v);
        case 'slide': case 'lpSweep': case 'hpSweep': return v === 0 ? '0' : sgn(v, num(v, 2)) + ' oct/s';
        case 'accel': return v === 0 ? '0' : sgn(v, num(v, Math.abs(v) < 10 ? 2 : 1)) + ' oct/s²';
        case 'vib': return v === 0 ? 'off' : v.toFixed(v < 1 ? 2 : 1) + ' st';
        case 'arpStep': return v === 0 ? '0 st' : sgn(v, Math.abs(v)) + ' st';
        case 'arpTime': case 'echo': return v === 0 ? 'off' : fmtMs(v);
        case 'arpCount': return v + '×';
        case 'phase': return v === 0 ? 'off' : v.toFixed(2) + ' ms';
        case 'phaseSweep': return v === 0 ? '0' : sgn(v, num(v, 1)) + ' ms/s';
        case 'crush': return i === 0 ? 'off' : v + ' bit';
        case 'rate': return i === 0 ? 'off' : fmtHz(v);
        default: return String(v);
      }
    }

    // ---- params ---------------------------------------------------------------------------------
    function defaults() {
      var p = {};
      for (var j = 0; j < PARAMS.length; j++) p[PARAMS[j].k] = PARAMS[j].di;
      p.seed = 1;
      return p;
    }
    function copyParams(src, dst) {
      dst = dst || {};
      for (var j = 0; j < PARAMS.length; j++) dst[PARAMS[j].k] = src[PARAMS[j].k];
      dst.seed = src.seed >>> 0;
      return dst;
    }
    // Coerce anything (storage, another device, a hand-edited object) into a valid parameter set.
    function clampParams(o) {
      var p = {};
      o = isObj(o) ? o : {};
      for (var j = 0; j < PARAMS.length; j++) {
        var d = PARAMS[j], v = o[d.k];
        if (v === true) v = 1; else if (v === false) v = 0;
        p[d.k] = typeof v === 'number' && isFinite(v) ? clampI(Math.round(v), d.n) : d.di;
      }
      var s = o.seed;
      p.seed = typeof s === 'number' && isFinite(s) ? (Math.floor(s) >>> 0) : 1;
      return p;
    }
    function sameParams(a, b) {
      if (!a || !b) return false;
      for (var j = 0; j < PARAMS.length; j++) if (a[PARAMS[j].k] !== b[PARAMS[j].k]) return false;
      return (a.seed >>> 0) === (b.seed >>> 0);
    }

    // ---- PRNG (mulberry32) -----------------------------------------------------------------------
    function rngFrom(seed) {
      var a = seed >>> 0;
      return function () {
        a = (a + 0x6D2B79F5) | 0;
        var t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function rand32(rng) { return (Math.floor(rng() * 4294967296) >>> 0) || 1; }

    // ---- sine table --------------------------------------------------------------------------------
    var SIN_N = 4096, SIN_T = new Float32Array(SIN_N + 1);
    for (var si = 0; si <= SIN_N; si++) SIN_T[si] = Math.sin(TWO_PI * si / SIN_N);

    // =====================================================================================================
    // Renderer: stateful and resumable over preallocated buffers.
    //   r.begin(params) → r.step(maxSamples) until it returns true → r.out[0 .. r.len)
    // =====================================================================================================
    function Renderer(maxLen) {
      this.max = maxLen || MAX_LEN;
      this.out = new Float32Array(this.max);
      this.trEnv = new Float32Array(Math.ceil(this.max / TRACE) + 2);
      this.trFreq = new Float32Array(this.trEnv.length);
      this.phR = new Float32Array(2048);
      this.ecR = new Float32Array(32768);
      this.done = true; this.len = 0; this.n = 0; this.total = 0;
      this.peak = 0; this.rms = 0; this.mean = 0; this.trLen = 0; this.dryLen = 0;
    }
    Renderer.prototype.begin = function (p) {
      var S = this, v = function (k) { return toValue(DEF[k], p[k]); };
      S.wave = p.wave | 0;
      S.duty0 = v('duty') / 100;
      S.dutyRate = v('dutySweep') / 100 / SR;
      S.fmI = S.wave < 4 ? v('fm') : 0;
      S.fmR = v('fmRatio');
      var a = Math.round(v('attack') * SR / 1000), s = Math.round(v('sustain') * SR / 1000), d = Math.round(v('decay') * SR / 1000);
      if (a + s + d > MAX_DRY) { var k = MAX_DRY / (a + s + d); a = Math.floor(a * k); s = Math.floor(s * k); d = Math.floor(d * k); }
      if (a + s + d < MIN_DRY) d = MIN_DRY - a - s;
      if (d < 1) d = 1;
      S.eA = a; S.eAS = a + s; S.iA = a > 0 ? 1 / a : 0; S.iS = s > 0 ? 1 / s : 0; S.iD = 1 / d;
      S.punch = v('punch') / 100;
      S.f0 = v('freq');
      S.fl = v('floor');
      S.m0 = Math.pow(2, v('slide') / SR);
      S.dm = Math.pow(2, v('accel') / (SR * SR));
      S.vd = v('vib') / 12 * Math.LN2;
      S.vr = v('vibRate') / SR;
      S.arpMul = Math.pow(2, v('arpStep') / 12);
      S.arpT = Math.round(v('arpTime') * SR / 1000);
      S.arpN = v('arpCount');
      var rep = v('repeat');
      S.rep = rep > 0 ? Math.max(1, Math.round(SR / rep)) : 0;
      S.lpOn = p.lpCut < DEF.lpCut.n || p.lpSweep * 2 !== DEF.lpSweep.n;
      S.lpFc = Math.min(22050, v('lpCut'));
      S.lpMul = Math.pow(2, v('lpSweep') / SR);
      S.lpQ = 1.414 * (1 - 0.95 * v('lpRes') / 100);
      S.hpOn = p.hpCut > 0;
      S.hpFc = v('hpCut');
      S.hpMul = Math.pow(2, v('hpSweep') / SR);
      S.phOn = p.phase > 0 || p.phaseSweep * 2 !== DEF.phaseSweep.n;
      S.phD = v('phase') * SR / 1000;
      S.phDD = v('phaseSweep') / 1000;            // ms per second → samples per sample
      S.bits = v('crush');
      S.shOn = p.rate > 0;
      S.shStep = v('rate') / SR;
      S.ecD = Math.round(v('echo') * SR / 1000);
      S.ecFb = v('echoFb') / 100;
      S.ecOn = S.ecD > 0 && S.ecFb > 0;
      S.tail = S.ecOn ? Math.min(MAX_TAIL, Math.ceil(S.ecD * Math.log(0.002) / Math.log(S.ecFb))) : 0;
      S.vol = v('vol') / 100;
      S.norm = p.norm === 1;
      var seed = p.seed >>> 0;
      // state
      S.n = 0; S.dryEnd = a + s + d; S.total = S.dryEnd + S.tail; S.cut = false; S.above = S.fl > 0 && S.f0 >= S.fl;
      S.fb = S.f0; S.m = S.m0; S.repC = 0; S.arpC = 0; S.arpK = 0; S.duty = S.duty0; S.vph = 0;
      S.ph = 0; S.mph = 0; S.seg = -1; S.nv = 0; S.rs = seed | 0; S.lfsr = (seed & 0x7fff) | 1;
      S.lpL = 0; S.lpB = 0; S.lpC = S.lpFc;
      S.hpx = 0; S.hpy1 = 0; S.hpy2 = 0; S.hC = S.hpFc;
      S.phW = 0; S.phCur = S.phD;
      S.shAcc = 1; S.shV = 0;
      S.ecW = 0;
      S.dcx = 0; S.dcy = 0; S.dc2x = 0; S.dc2y = 0;
      S.env = 0; S.f = S.f0; S.trLen = 0;
      S.phR.fill(0); S.ecR.fill(0);
      S.done = false; S.len = 0; S.peak = 0; S.rms = 0; S.mean = 0; S.dryLen = 0;
      return S;
    };
    // Render up to `budget` more samples; returns true once the sound is complete (post-processed).
    Renderer.prototype.step = function (budget) {
      var S = this;
      if (S.done) return true;
      var out = S.out, T = SIN_T, phR = S.phR, ecR = S.ecR, trEnv = S.trEnv, trFreq = S.trFreq;
      var n = S.n, total = S.total, dryEnd = S.dryEnd;
      var stop = Math.min(total, n + (budget > 0 ? budget : total));
      var wave = S.wave, duty = S.duty, dutyRate = S.dutyRate, fmI = S.fmI, fmR = S.fmR;
      var eA = S.eA, eAS = S.eAS, iA = S.iA, iS = S.iS, iD = S.iD, punch = S.punch;
      var f0 = S.f0, fl = S.fl, fb = S.fb, m = S.m, m0 = S.m0, dm = S.dm, vd = S.vd, vr = S.vr, vph = S.vph;
      var arpMul = S.arpMul, arpT = S.arpT, arpN = S.arpN, arpC = S.arpC, arpK = S.arpK, rep = S.rep, repC = S.repC;
      var cut = S.cut, above = S.above, tail = S.tail;
      var ph = S.ph, mph = S.mph, seg = S.seg, nv = S.nv, rs = S.rs, lfsr = S.lfsr;
      var lpOn = S.lpOn, lpL = S.lpL, lpB = S.lpB, lpC = S.lpC, lpMul = S.lpMul, lpQ = S.lpQ;
      var hpOn = S.hpOn, hpx = S.hpx, hpy1 = S.hpy1, hpy2 = S.hpy2, hC = S.hC, hpMul = S.hpMul;
      var phOn = S.phOn, phW = S.phW, phCur = S.phCur, phDD = S.phDD;
      var shOn = S.shOn, shAcc = S.shAcc, shV = S.shV, shStep = S.shStep;
      var ecOn = S.ecOn, ecW = S.ecW, ecD = S.ecD, ecFb = S.ecFb;
      var dcx = S.dcx, dcy = S.dcy, dc2x = S.dc2x, dc2y = S.dc2y, env = S.env, f = S.f, gain = WAVE_GAIN[wave] || 1;
      var dcOff = 2 * duty - 1, lpf = lpOn ? 2 * Math.sin(Math.PI * lpC / OSR) : 0;
      for (; n < stop; n++) {
        var x = 0;
        if (n < dryEnd) {
          if (rep > 0 && ++repC >= rep) { repC = 0; fb = f0; m = m0; arpC = 0; arpK = 0; duty = S.duty0; }
          if (arpT > 0 && arpK < arpN && ++arpC >= arpT) { arpC = 0; arpK++; fb *= arpMul; }
          fb *= m; m *= dm;
          if (fb > 20000) fb = 20000; else if (fb < 2) fb = 2;
          if (fl > 0) {
            if (fb >= fl) above = true;
            else if (above && !cut) { cut = true; dryEnd = n + REL; total = dryEnd + tail; if (stop > total) stop = total; }
          }
          f = fb;
          if (vd > 0) {
            vph += vr; if (vph >= 1) vph -= 1;
            var vi = vph * SIN_N, v0 = vi | 0;
            f *= Math.exp(vd * (T[v0] + (T[v0 + 1] - T[v0]) * (vi - v0)));
          }
          var inc = f / OSR;
          if (dutyRate !== 0) {
            duty += dutyRate;
            if (duty < 0.02) duty = 0.02; else if (duty > 0.98) duty = 0.98;
            dcOff = 2 * duty - 1;
          }
          if (n < eA) env = n * iA;
          else if (n < eAS) env = 1 + punch * (1 - (n - eA) * iS);
          else { var u = 1 - (n - eAS) * iD; env = u > 0 ? u * u : 0; }
          if (cut) { var rr = (dryEnd - n) / REL; env *= rr > 0 ? rr : 0; }
          if (lpOn && lpMul !== 1) {
            lpC *= lpMul;
            if (lpC > 22050) lpC = 22050; else if (lpC < 30) lpC = 30;
            lpf = 2 * Math.sin(Math.PI * lpC / OSR);
          }
          var acc = 0, s;
          for (var k = 0; k < OS; k++) {
            ph += inc; if (ph >= 1) ph -= 1;
            if (wave < 4) {
              var pe = ph;
              if (fmI > 0) {
                mph += inc * fmR; if (mph >= 1) mph -= Math.floor(mph);
                var mi = mph * SIN_N, m0i = mi | 0;
                pe = ph + fmI * INV_2PI * (T[m0i] + (T[m0i + 1] - T[m0i]) * (mi - m0i));
                pe -= Math.floor(pe);
              }
              if (wave === 0) s = (pe < duty ? 1 : -1) - dcOff;
              else if (wave === 1) s = 1 - 2 * pe;
              else if (wave === 2) s = pe < 0.5 ? 4 * pe - 1 : 3 - 4 * pe;
              else { var si2 = pe * SIN_N, s0 = si2 | 0; s = T[s0] + (T[s0 + 1] - T[s0]) * (si2 - s0); }
            } else {
              var sg = (ph * 16) | 0;
              if (sg !== seg) {
                seg = sg;
                if (wave === 4) {
                  rs = (rs + 0x6D2B79F5) | 0;
                  var t = Math.imul(rs ^ (rs >>> 15), 1 | rs);
                  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
                  nv = (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
                } else {
                  var bit = (lfsr ^ (lfsr >> 6)) & 1;
                  lfsr = (lfsr >> 1) | (bit << 14);
                  nv = (lfsr & 1) ? 1 : -1;
                }
              }
              s = nv;
            }
            if (lpOn) { lpL += lpf * lpB; var hi = s - lpL - lpQ * lpB; lpB += lpf * hi; s = lpL; }
            acc += s;
          }
          x = acc * 0.125;
          if (hpOn) {
            if (hpMul !== 1) { hC *= hpMul; if (hC > 18000) hC = 18000; else if (hC < 10) hC = 10; }
            var ha = 1 / (1 + TWO_PI * hC / SR);
            var y1 = ha * (hpy1 + x - hpx); hpx = x;
            var y2 = ha * (hpy2 + y1 - hpy1); hpy1 = y1; hpy2 = y2; x = y2;
          }
          x *= env * gain;
        } else env = 0;
        if (phOn) {
          phR[phW] = x;
          phCur += phDD; if (phCur < 0) phCur = 0; else if (phCur > 1000) phCur = 1000;
          var rp = phW - phCur; if (rp < 0) rp += 2048;
          var p0 = rp | 0, p1 = (p0 + 1) & 2047, xd = phR[p0] + (phR[p1] - phR[p0]) * (rp - p0);
          x = 0.5 * (x + xd);
          phW = (phW + 1) & 2047;
        }
        if (shOn) { shAcc += shStep; if (shAcc >= 1) { shAcc -= 1; shV = x; } x = shV; }
        if (ecOn) { x += ecFb * ecR[(ecW - ecD) & 32767]; ecR[ecW] = x; ecW = (ecW + 1) & 32767; }
        var y = x - dcx + 0.998 * dcy; dcx = x; dcy = y;
        var z = y - dc2x + 0.998 * dc2y; dc2x = y; dc2y = z;
        out[n] = z;
        if ((n & (TRACE - 1)) === 0) { var tk = n / TRACE; trEnv[tk] = env; trFreq[tk] = n < dryEnd ? f : 0; }
      }
      // keep NaN / runaway filter states out of the next chunk
      if (!(lpL === lpL && Math.abs(lpL) < 1e6)) { lpL = 0; lpB = 0; }
      if (!(dcy === dcy && dc2y === dc2y && Math.abs(dcy) + Math.abs(dc2y) < 1e6)) { dcx = 0; dcy = 0; dc2x = 0; dc2y = 0; }
      S.n = n; S.total = total; S.dryEnd = dryEnd;
      S.duty = duty; S.fb = fb; S.m = m; S.vph = vph; S.arpC = arpC; S.arpK = arpK; S.repC = repC; S.cut = cut; S.above = above;
      S.ph = ph; S.mph = mph; S.seg = seg; S.nv = nv; S.rs = rs; S.lfsr = lfsr;
      S.lpL = lpL; S.lpB = lpB; S.lpC = lpC; S.hpx = hpx; S.hpy1 = hpy1; S.hpy2 = hpy2; S.hC = hC;
      S.phW = phW; S.phCur = phCur; S.shAcc = shAcc; S.shV = shV; S.ecW = ecW; S.dcx = dcx; S.dcy = dcy; S.dc2x = dc2x; S.dc2y = dc2y;
      S.env = env; S.f = f;
      if (n >= total) { S.finish(); return true; }
      return false;
    };
    // Gain (normalize or volume), bit crush, soft limiter, fades; stats.
    Renderer.prototype.finish = function () {
      var S = this, out = S.out, len = S.total, i, x, peak = 0;
      for (i = 0; i < len; i++) { x = out[i]; if (x !== x) out[i] = x = 0; if (x < 0) x = -x; if (x > peak) peak = x; }
      var g = S.norm ? (peak > 1e-9 ? 0.98 * S.vol / peak : 0) : S.vol * 0.8;
      var q = S.bits < 16 ? Math.pow(2, S.bits - 1) : 0;
      var fin = Math.min(FADE_IN, len >> 2), fout = S.tail > 0 ? Math.min(Math.round(S.tail * 0.5), Math.round(0.3 * SR)) : FADE_OUT;
      fout = Math.min(fout, len >> 1);
      var sum = 0, sq = 0, pk = 0, KN = 0.85, KW = 0.15;
      for (i = 0; i < len; i++) {
        x = out[i] * g;
        if (q) x = Math.round(x * q) / q;
        var ax = x < 0 ? -x : x;
        if (ax > KN) { var lim = KN + KW * Math.tanh((ax - KN) / KW); x = x < 0 ? -lim : lim; }
        if (i < fin) x *= 0.5 - 0.5 * Math.cos(Math.PI * i / fin);
        var e = len - 1 - i;
        if (e < fout) x *= 0.5 - 0.5 * Math.cos(Math.PI * e / fout);
        if (x !== x) x = 0;
        out[i] = x;
        sum += x; sq += x * x; ax = x < 0 ? -x : x; if (ax > pk) pk = ax;
      }
      if (len > 0) out[len - 1] = 0;
      S.len = len; S.done = true;
      S.peak = pk; S.rms = len ? Math.sqrt(sq / len) : 0; S.mean = len ? sum / len : 0;
      S.dryLen = S.dryEnd; S.trLen = Math.ceil(len / TRACE);
    };
    Renderer.prototype.renderAll = function (p) { this.begin(p); while (!this.step(1 << 16)) { /* loop */ } return this; };

    // One-shot render into a fresh array (tests, export of something other than the current sound).
    var shared = null;
    function render(p) {
      if (!shared) shared = new Renderer();
      shared.renderAll(p);
      return { samples: shared.out.slice(0, shared.len), peak: shared.peak, rms: shared.rms, mean: shared.mean };
    }
    function hash(buf, len) {
      var u = new Uint32Array(buf.buffer, buf.byteOffset, len), h = 0x811c9dc5;
      for (var i = 0; i < len; i++) { h ^= u[i]; h = Math.imul(h, 0x01000193); }
      return ('0000000' + (h >>> 0).toString(16)).slice(-8);
    }

    // ---- spectrum (averaged 1024-point FFT) ---------------------------------------------------------
    var FFT_N = 1024, fRe = null, fIm = null, fWin = null, fRev = null;
    function fftInit() {
      fRe = new Float32Array(FFT_N); fIm = new Float32Array(FFT_N); fWin = new Float32Array(FFT_N); fRev = new Uint16Array(FFT_N);
      var bits = 10;
      for (var i = 0; i < FFT_N; i++) {
        fWin[i] = 0.5 - 0.5 * Math.cos(TWO_PI * i / (FFT_N - 1));
        var r = 0; for (var b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
        fRev[i] = r;
      }
    }
    function fft(re, im) {
      var n = FFT_N, i, j, len, half, k, t;
      for (i = 0; i < n; i++) { j = fRev[i]; if (j > i) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (len = 2; len <= n; len <<= 1) {
        half = len >> 1;
        var ang = -TWO_PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
        for (i = 0; i < n; i += len) {
          var cr = 1, ci = 0;
          for (k = 0; k < half; k++) {
            var a = i + k, b2 = a + half;
            var xr = re[b2] * cr - im[b2] * ci, xi = re[b2] * ci + im[b2] * cr;
            re[b2] = re[a] - xr; im[b2] = im[a] - xi; re[a] += xr; im[a] += xi;
            var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
          }
        }
      }
    }
    // Average power per bin (FFT_N/2 bins, bin i = i·SR/FFT_N Hz) over up to `frames` windows.
    function spectrum(buf, len, outPow, frames) {
      if (!fRe) fftInit();
      var half = FFT_N >> 1, i, f;
      for (i = 0; i < half; i++) outPow[i] = 0;
      if (!len) return outPow;
      frames = frames || 24;
      var hop = len > FFT_N ? (len - FFT_N) / Math.max(1, frames - 1) : 0, count = len > FFT_N ? frames : 1;
      for (f = 0; f < count; f++) {
        var st = Math.round(f * hop);
        for (i = 0; i < FFT_N; i++) { var j = st + i; fRe[i] = j < len ? buf[j] * fWin[i] : 0; fIm[i] = 0; }
        fft(fRe, fIm);
        for (i = 0; i < half; i++) outPow[i] += (fRe[i] * fRe[i] + fIm[i] * fIm[i]) / count;
      }
      return outPow;
    }

    // =====================================================================================================
    // Generators, randomize, mutate
    // =====================================================================================================
    function helper(rng, p) {
      return {
        p: p,
        u: function (a, b) { return a + (b - a) * rng(); },
        lu: function (a, b) { return a * Math.pow(b / a, rng()); },
        pick: function (arr) { return arr[Math.floor(rng() * arr.length)]; },
        ch: function (pr) { return rng() < pr; },
        i: function (a, b) { return a + Math.floor(rng() * (b - a + 1)); },
        S: function (k, v) { p[k] = k === 'wave' ? WAVES.indexOf(v) : toIndex(DEF[k], v); },
      };
    }
    var RECIPES = {
      coin: function (h) {
        h.S('wave', h.pick(['square', 'square', 'saw', 'sine', 'triangle']));
        h.S('duty', h.u(20, 50)); h.S('freq', h.lu(700, 1900));
        h.S('sustain', h.u(25, 90)); h.S('punch', h.u(20, 65)); h.S('decay', h.u(140, 420));
        h.S('arpStep', h.pick([4, 5, 7, 12, 7, 5])); h.S('arpTime', h.u(35, 110)); h.S('arpCount', h.ch(0.25) ? 2 : 1);
        if (h.ch(0.3)) { h.S('echo', h.u(70, 150)); h.S('echoFb', h.u(15, 35)); }
        if (h.ch(0.25)) h.S('lpCut', h.lu(4000, 12000));
      },
      laser: function (h) {
        h.S('wave', h.pick(['square', 'saw', 'sine', 'triangle', 'square']));
        var f = h.lu(700, 3200), sl = h.u(-7, -1.5);
        h.S('freq', f); h.S('slide', sl);
        if (h.ch(0.4)) h.S('accel', h.u(-6, 6));
        if (h.ch(0.4)) h.S('floor', f / Math.pow(2, -sl * h.u(0.09, 0.25)));
        h.S('sustain', h.u(30, 140)); h.S('decay', h.u(60, 260));
        if (h.ch(0.4)) h.S('punch', h.u(10, 60));
        h.S('duty', h.u(10, 50));
        if (h.ch(0.4)) h.S('dutySweep', h.u(-60, 60));
        if (h.ch(0.2)) { h.S('vib', h.u(0.2, 1.5)); h.S('vibRate', h.u(10, 30)); }
        if (h.ch(0.4)) h.S('hpCut', h.lu(80, 600));
        if (h.ch(0.3)) { h.S('fm', h.u(0.5, 4)); h.S('fmRatio', h.pick([0.5, 1, 2, 3])); }
        if (h.ch(0.15)) { h.S('phase', h.u(0.3, 3)); h.S('phaseSweep', h.u(-5, 5)); }
      },
      boom: function (h) {
        h.S('wave', h.ch(0.85) ? 'noise' : 'metal');
        h.S('freq', h.lu(30, 220));
        if (h.ch(0.6)) h.S('slide', h.u(-1.5, 0.3));
        if (h.ch(0.3)) h.S('accel', h.u(-1.5, 0.5));
        if (h.ch(0.1)) h.S('attack', h.u(2, 30));
        h.S('sustain', h.u(60, 320)); h.S('punch', h.u(25, 80)); h.S('decay', h.u(450, 1600));
        if (h.ch(0.3)) h.S('repeat', h.u(5, 14));
        if (h.ch(0.35)) { h.S('phase', h.u(0.5, 8)); h.S('phaseSweep', h.u(-12, 6)); }
        if (h.ch(0.5)) { h.S('lpCut', h.lu(900, 8000)); h.S('lpSweep', h.u(-2.5, -0.2)); }
        if (h.ch(0.25)) { h.S('vib', h.u(0.5, 4)); h.S('vibRate', h.u(4, 18)); }
        if (h.ch(0.2)) h.S('crush', h.i(5, 9));
        if (h.ch(0.2)) { h.S('echo', h.u(90, 240)); h.S('echoFb', h.u(15, 40)); }
      },
      power: function (h) {
        h.S('wave', h.pick(['square', 'saw', 'triangle', 'square', 'sine']));
        h.S('duty', h.u(25, 50));
        if (h.ch(0.5)) {
          var at = h.u(45, 100), cnt = h.i(3, 6);
          h.S('freq', h.lu(220, 600)); h.S('arpStep', h.pick([3, 4, 5, 7, 12])); h.S('arpTime', at); h.S('arpCount', cnt);
          h.S('sustain', at * cnt * h.u(0.8, 1.1)); h.S('decay', h.u(120, 400));
        } else {
          h.S('freq', h.lu(180, 500)); h.S('slide', h.u(0.6, 3.5));
          if (h.ch(0.3)) h.S('accel', h.u(-2, 4));
          if (h.ch(0.5)) { h.S('vib', h.u(0.3, 1.5)); h.S('vibRate', h.u(8, 22)); }
          if (h.ch(0.4)) h.S('repeat', h.u(5, 13));
          h.S('sustain', h.u(150, 420)); h.S('decay', h.u(150, 500));
        }
        if (h.ch(0.5)) h.S('punch', h.u(0, 40));
        if (h.ch(0.3)) h.S('dutySweep', h.u(-30, 30));
        if (h.ch(0.25)) { h.S('echo', h.u(60, 140)); h.S('echoFb', h.u(15, 35)); }
      },
      hit: function (h) {
        h.S('wave', h.pick(['noise', 'square', 'saw', 'noise', 'metal']));
        h.S('freq', h.lu(120, 700)); h.S('slide', h.u(-6, -1.5));
        h.S('sustain', h.u(10, 70)); h.S('punch', h.u(30, 75)); h.S('decay', h.u(70, 260)); h.S('duty', h.u(20, 50));
        if (h.ch(0.4)) h.S('hpCut', h.lu(80, 500));
        if (h.ch(0.2)) h.S('crush', h.i(4, 8));
        if (h.ch(0.2)) h.S('lpCut', h.lu(2000, 9000));
      },
      jump: function (h) {
        h.S('wave', h.pick(['square', 'square', 'sine', 'triangle']));
        h.S('duty', h.u(25, 50)); h.S('freq', h.lu(220, 620)); h.S('slide', h.u(1.5, 5));
        if (h.ch(0.4)) h.S('accel', h.u(-6, -1));
        h.S('sustain', h.u(40, 160)); h.S('decay', h.u(80, 260));
        if (h.ch(0.3)) h.S('punch', h.u(0, 30));
        if (h.ch(0.4)) h.S('hpCut', h.lu(80, 300));
        if (h.ch(0.3)) h.S('lpCut', h.lu(3000, 10000));
      },
      blip: function (h) {
        h.S('wave', h.pick(['square', 'sine', 'triangle', 'square', 'saw']));
        h.S('duty', h.u(25, 50)); h.S('freq', h.lu(500, 2600));
        h.S('sustain', h.u(12, 55)); h.S('decay', h.u(15, 90));
        if (h.ch(0.3)) h.S('punch', h.u(0, 40));
        if (h.ch(0.3)) h.S('hpCut', h.lu(100, 600));
      },
      confirm: function (h) {
        h.S('wave', h.pick(['sine', 'triangle', 'square', 'sine']));
        h.S('duty', h.u(30, 50)); h.S('freq', h.lu(480, 1000));
        h.S('arpStep', h.pick([7, 12, 5, 4])); h.S('arpTime', h.u(55, 100));
        h.S('sustain', h.u(90, 160)); h.S('decay', h.u(120, 280)); h.S('punch', h.u(0, 25));
        h.S('lpCut', h.lu(3000, 8000));
        if (h.ch(0.4)) { h.S('echo', h.u(70, 120)); h.S('echoFb', h.u(15, 30)); }
      },
      error: function (h) {
        h.S('wave', h.pick(['saw', 'square', 'saw']));
        h.S('duty', h.u(30, 50)); h.S('freq', h.lu(85, 190));
        if (h.ch(0.6)) h.S('repeat', h.u(7, 13));
        h.S('sustain', h.u(200, 360)); h.S('decay', h.u(40, 140));
        h.S('arpStep', h.pick([-1, -2, -3, -5])); h.S('arpTime', h.u(110, 180));
        h.S('lpCut', h.lu(1500, 4500)); h.S('lpRes', h.u(10, 55));
        if (h.ch(0.3)) h.S('crush', h.i(5, 8));
        if (h.ch(0.25)) { h.S('vib', h.u(0.1, 0.4)); h.S('vibRate', h.u(20, 40)); }
      },
      warp: function (h) {
        h.S('wave', h.pick(['sine', 'triangle', 'square', 'sine']));
        h.S('duty', h.u(25, 50)); h.S('freq', h.lu(220, 900));
        h.S('vib', h.u(2, 8)); h.S('vibRate', h.u(9, 26));
        h.S('slide', h.ch(0.5) ? h.u(0.5, 3) : h.u(-2.5, -0.5));
        h.S('attack', h.u(0, 140)); h.S('sustain', h.u(180, 480)); h.S('decay', h.u(200, 600));
        if (h.ch(0.6)) { h.S('phase', h.u(0.5, 6)); h.S('phaseSweep', h.u(3, 15)); }
        if (h.ch(0.4)) { h.S('fm', h.u(0.5, 3)); h.S('fmRatio', h.pick([0.5, 1.5, 2, 3])); }
        if (h.ch(0.4)) { h.S('echo', h.u(80, 200)); h.S('echoFb', h.u(20, 45)); }
      },
      step: function (h) {
        h.S('wave', 'noise');
        h.S('freq', h.lu(40, 140)); h.S('sustain', h.u(5, 30)); h.S('punch', h.u(20, 60)); h.S('decay', h.u(50, 140));
        h.S('lpCut', h.lu(500, 2500)); h.S('lpSweep', h.u(-5, -1)); h.S('hpCut', h.lu(50, 160));
      },
      splash: function (h) {
        h.S('wave', 'noise');
        h.S('freq', h.lu(350, 1600)); h.S('attack', h.u(0, 30)); h.S('sustain', h.u(30, 130)); h.S('punch', h.u(0, 30));
        h.S('decay', h.u(320, 950)); h.S('lpCut', h.lu(2500, 9000)); h.S('lpSweep', h.u(-3, -0.4)); h.S('lpRes', h.u(0, 35));
        h.S('hpCut', h.lu(150, 600)); h.S('hpSweep', h.u(0, 1.2)); h.S('slide', h.u(-0.8, 0.2));
        if (h.ch(0.3)) { h.S('phase', h.u(0.5, 4)); h.S('phaseSweep', h.u(-6, 6)); }
      },
    };
    var GENS = [
      { k: 'coin', l: 'Coin', t: 'Coin / pickup', c: 'amber' },
      { k: 'laser', l: 'Laser', t: 'Laser / shoot', c: 'pink' },
      { k: 'boom', l: 'Boom', t: 'Explosion', c: 'orange' },
      { k: 'power', l: 'Power-up', t: 'Power-up', c: 'green' },
      { k: 'hit', l: 'Hit', t: 'Hit / hurt', c: 'red' },
      { k: 'jump', l: 'Jump', t: 'Jump', c: 'blue' },
      { k: 'blip', l: 'Blip', t: 'Blip / select', c: 'teal' },
      { k: 'confirm', l: 'Confirm', t: 'UI confirm', c: 'green' },
      { k: 'error', l: 'Error', t: 'Error buzz', c: 'red' },
      { k: 'warp', l: 'Warp', t: 'Teleport', c: 'purple' },
      { k: 'step', l: 'Step', t: 'Footstep', c: 'neutral' },
      { k: 'splash', l: 'Splash', t: 'Splash', c: 'blue' },
    ];

    function lockedOf(locks) { return isObj(locks) ? locks : {}; }
    function keepLocked(p, base, locks) {
      if (!base) return p;
      for (var k in locks) if (hasOwn.call(locks, k) && locks[k] && hasOwn.call(DEF, k)) p[k] = base[k];
      return p;
    }
    // Pull a sound back into usable territory: length, pitch trajectory, filters vs. pitch, level.
    // Only unlocked parameters change.
    function makeUsable(p, rng, locks) {
      locks = lockedOf(locks);
      function V(k) { return toValue(DEF[k], p[k]); }
      function Sv(k, v) { if (!locks[k]) p[k] = toIndex(DEF[k], v); }
      var tonal = p.wave < 4;
      var a = V('attack'), s = V('sustain'), d = V('decay'), tot = a + s + d;
      if (tot < 60) {
        if (!locks.decay) Sv('decay', d + 70 - tot); else Sv('sustain', s + 70 - tot);
      } else if (tot > 2500) {
        var kk = 2500 / tot;
        Sv('attack', a * kk); Sv('sustain', s * kk); Sv('decay', d * kk);
      }
      if (V('attack') > 0.6 * (V('attack') + V('sustain') + V('decay'))) Sv('attack', V('attack') * 0.4);
      if (tonal && V('freq') < 55) Sv('freq', 60 + 120 * rng());
      if (!tonal && V('freq') < 28) Sv('freq', 30 + 40 * rng());
      // pitch trajectory over the sound (or one retrigger period), ignoring arpeggio and vibrato
      var T = (V('attack') + V('sustain') + V('decay')) / 1000;
      if (V('repeat') > 0) T = Math.min(T, 1 / V('repeat'));
      var sl = V('slide'), ac = V('accel');
      function oct(t) { return sl * t + 0.5 * ac * t * t; }
      var lo = 0, hi = 0, i, t;
      for (i = 1; i <= 40; i++) { t = T * i / 40; var o = oct(t); if (o < lo) lo = o; if (o > hi) hi = o; }
      var f0 = V('freq');
      if (f0 * Math.pow(2, hi) > 10000 && (!locks.slide || !locks.accel)) {
        var scaleUp = Math.log(10000 / f0) / Math.LN2 / hi;
        if (scaleUp < 1) { Sv('slide', sl * Math.max(0, scaleUp)); Sv('accel', ac * Math.max(0, scaleUp)); }
      }
      if (f0 * Math.pow(2, lo) < 40 && V('floor') === 0) Sv('floor', 40 + 30 * rng());
      // a cutoff that would end the sound in the first 60 ms is no cutoff at all
      var fl = V('floor');
      if (fl > 0 && f0 >= fl) {
        sl = V('slide'); ac = V('accel');
        var tc = -1;
        for (i = 1; i <= 200; i++) { t = 0.0005 * i * 6; if (f0 * Math.pow(2, oct(t)) < fl) { tc = t; break; } }
        if (tc >= 0 && tc < 0.06) {
          var target = f0 * Math.pow(2, oct(0.08));
          if (target > 20 && !locks.floor) Sv('floor', Math.min(fl, target)); else Sv('floor', 0);
          if (V('floor') > 0) { t = -1; for (i = 1; i <= 200; i++) { var tt = 0.0005 * i * 6; if (f0 * Math.pow(2, oct(tt)) < V('floor')) { t = tt; break; } } if (t >= 0 && t < 0.06) Sv('floor', 0); }
        }
      }
      // filters vs. pitch
      var lpOn = p.lpCut < DEF.lpCut.n;
      if (tonal) {
        if (lpOn && V('lpCut') < f0 * 1.5) Sv('lpCut', Math.min(22050, f0 * (2 + 4 * rng())));
        if (V('hpCut') > f0 * 1.5) Sv('hpCut', f0 * (0.2 + 0.4 * rng()));
      } else {
        if (V('hpCut') > f0 * 10) Sv('hpCut', f0 * (1 + 3 * rng()));
        if (lpOn && V('lpCut') < 250) Sv('lpCut', 400 + 1200 * rng());
      }
      var lpEnd = V('lpCut') * Math.pow(2, V('lpSweep') * T);
      if ((lpOn || p.lpSweep * 2 !== DEF.lpSweep.n) && lpEnd < Math.max(200, tonal ? f0 : 0) && V('lpSweep') < 0) {
        Sv('lpSweep', V('lpSweep') * 0.35);
      }
      var hpEnd = V('hpCut') * Math.pow(2, V('hpSweep') * T);
      if (V('hpCut') > 0 && hpEnd > Math.max(2500, f0 * 3)) Sv('hpSweep', 0);
      if (V('vol') < 50) Sv('vol', 60 + 20 * rng());
      if (!locks.norm) p.norm = 1;
      return p;
    }
    function generate(kind, rng, base, locks) {
      var r = RECIPES[kind];
      if (!r) return null;
      locks = lockedOf(locks);
      var p = defaults(), h = helper(rng, p);
      r(h);
      p.vol = toIndex(DEF.vol, h.u(65, 80));
      p.seed = rand32(rng);
      keepLocked(p, base, locks);
      makeUsable(p, rng, locks);
      return p;
    }
    function randomize(base, rng, locks) {
      locks = lockedOf(locks);
      var p = defaults(), h = helper(rng, p);
      h.S('wave', h.pick(['square', 'square', 'saw', 'saw', 'triangle', 'sine', 'noise', 'noise', 'metal']));
      h.S('duty', h.u(5, 50));
      if (h.ch(0.35)) h.S('dutySweep', h.u(-60, 60));
      if (h.ch(0.3)) { h.S('fm', h.u(0.3, 5)); h.S('fmRatio', h.pick([0.5, 1, 1.5, 2, 3, 4])); }
      if (h.ch(0.3)) h.S('attack', h.lu(5, 600));
      h.S('sustain', h.lu(20, 600));
      if (h.ch(0.5)) h.S('punch', h.u(0, 80));
      h.S('decay', h.lu(50, 1200));
      h.S('freq', h.lu(80, 2500));
      if (h.ch(0.5)) h.S('slide', h.u(-5, 5));
      if (h.ch(0.25)) h.S('accel', h.u(-10, 10));
      if (h.ch(0.3)) { h.S('vib', h.lu(0.1, 4)); h.S('vibRate', h.lu(3, 25)); }
      if (h.ch(0.3)) { h.S('arpStep', h.i(-12, 12)); h.S('arpTime', h.lu(30, 300)); h.S('arpCount', h.i(1, 4)); }
      if (h.ch(0.2)) h.S('repeat', h.lu(3, 20));
      if (h.ch(0.5)) { h.S('lpCut', h.lu(400, 16000)); if (h.ch(0.4)) h.S('lpSweep', h.u(-3, 3)); if (h.ch(0.4)) h.S('lpRes', h.u(0, 80)); }
      if (h.ch(0.3)) { h.S('hpCut', h.lu(30, 1500)); if (h.ch(0.2)) h.S('hpSweep', h.u(-2, 2)); }
      if (h.ch(0.25)) { h.S('phase', h.u(0.5, 10)); h.S('phaseSweep', h.u(-10, 10)); }
      if (h.ch(0.2)) h.S('crush', h.i(4, 10));
      if (h.ch(0.15)) h.S('rate', h.lu(4000, 22000));
      if (h.ch(0.2)) { h.S('echo', h.lu(60, 350)); h.S('echoFb', h.u(15, 55)); }
      h.S('vol', h.u(60, 80));
      p.seed = rand32(rng);
      keepLocked(p, base, locks);
      makeUsable(p, rng, locks);
      return p;
    }
    // A small random nudge: about half of the unlocked continuous parameters move by a few percent;
    // effects that are off mostly stay off, the waveform and normalize never change.
    function mutate(base, rng, locks, amount) {
      locks = lockedOf(locks);
      amount = amount || 0.05;
      var p = copyParams(base), moved = 0;
      for (var j = 0; j < PARAMS.length; j++) {
        var d = PARAMS[j], k = d.k;
        if (locks[k] || d.m === 'enum' || d.m === 'bool') continue;
        if (isOff(d, p[k]) && rng() < 0.85) continue;
        if (rng() >= (d.n < 50 ? 0.25 : 0.5)) continue;
        var delta = Math.round((rng() * 2 - 1) * amount * d.n * (0.5 + rng()));
        if (!delta) delta = rng() < 0.5 ? -1 : 1;
        var nx = clampI(p[k] + delta, d.n);
        if (nx !== p[k]) { p[k] = nx; moved++; }
      }
      if (!moved) {                                 // nothing moved: nudge one unlocked slider
        var free = PARAMS.filter(function (d) { return !locks[d.k] && d.m !== 'enum' && d.m !== 'bool' && !isOff(d, p[d.k]); });
        if (free.length) {
          var dd = free[Math.floor(rng() * free.length)];
          p[dd.k] = clampI(p[dd.k] + (p[dd.k] >= dd.n ? -1 : 1) * Math.max(1, Math.round(amount * dd.n)), dd.n);
        }
      }
      makeUsable(p, rng, locks);
      keepLocked(p, base, locks);
      return p;
    }

    // =====================================================================================================
    // Share code: base64url([version][bit-packed positions][seed u32][zero pad][crc16])
    // =====================================================================================================
    var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    var B64_REV = {};
    for (var bi = 0; bi < 64; bi++) B64_REV[B64.charAt(bi)] = bi;
    var PACK_BITS = PARAMS.reduce(function (s, d) { return s + d.bits; }, 0);
    var RAW_LEN = 1 + Math.ceil(PACK_BITS / 8) + 4;
    var CODE_BYTES = Math.ceil((RAW_LEN + 2) / 3) * 3;
    var CODE_LEN = CODE_BYTES / 3 * 4;
    function crc16(u8, len) {
      var c = 0xffff;
      for (var i = 0; i < len; i++) {
        c ^= u8[i] << 8;
        for (var b = 0; b < 8; b++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
      }
      return c;
    }
    function b64enc(u8) {
      var s = '';
      for (var i = 0; i < u8.length; i += 3) {
        var n = (u8[i] << 16) | ((u8[i + 1] || 0) << 8) | (u8[i + 2] || 0);
        s += B64.charAt(n >> 18 & 63) + B64.charAt(n >> 12 & 63) + B64.charAt(n >> 6 & 63) + B64.charAt(n & 63);
      }
      return s;
    }
    function b64dec(s) {
      if (s.length % 4) return null;
      var out = new Uint8Array(s.length / 4 * 3);
      for (var i = 0, o = 0; i < s.length; i += 4) {
        var a = B64_REV[s.charAt(i)], b = B64_REV[s.charAt(i + 1)], c = B64_REV[s.charAt(i + 2)], d = B64_REV[s.charAt(i + 3)];
        if (a === undefined || b === undefined || c === undefined || d === undefined) return null;
        var n = (a << 18) | (b << 12) | (c << 6) | d;
        out[o++] = n >> 16 & 255; out[o++] = n >> 8 & 255; out[o++] = n & 255;
      }
      return out;
    }
    function encode(p) {
      p = clampParams(p);
      var u8 = new Uint8Array(CODE_BYTES), bit = 8;
      u8[0] = VERSION;
      for (var j = 0; j < PARAMS.length; j++) {
        var d = PARAMS[j], v = p[d.k];
        for (var b = d.bits - 1; b >= 0; b--, bit++) if ((v >> b) & 1) u8[bit >> 3] |= 0x80 >> (bit & 7);
      }
      var o = 1 + Math.ceil(PACK_BITS / 8), s = p.seed >>> 0;
      u8[o] = s >>> 24; u8[o + 1] = s >>> 16 & 255; u8[o + 2] = s >>> 8 & 255; u8[o + 3] = s & 255;
      var c = crc16(u8, CODE_BYTES - 2);
      u8[CODE_BYTES - 2] = c >> 8; u8[CODE_BYTES - 1] = c & 255;
      return b64enc(u8);
    }
    function decode(code) {
      if (typeof code !== 'string') return null;
      code = code.trim();
      if (code.length !== CODE_LEN) return null;
      var u8 = b64dec(code);
      if (!u8 || u8.length !== CODE_BYTES || u8[0] !== VERSION) return null;
      if (crc16(u8, CODE_BYTES - 2) !== ((u8[CODE_BYTES - 2] << 8) | u8[CODE_BYTES - 1])) return null;
      for (var z = RAW_LEN; z < CODE_BYTES - 2; z++) if (u8[z]) return null;
      var p = {}, bit = 8;
      for (var j = 0; j < PARAMS.length; j++) {
        var d = PARAMS[j], v = 0;
        for (var b = 0; b < d.bits; b++, bit++) v = (v << 1) | ((u8[bit >> 3] >> (7 - (bit & 7))) & 1);
        p[d.k] = clampI(v, d.n);
      }
      var o = 1 + Math.ceil(PACK_BITS / 8);
      p.seed = ((u8[o] << 24) | (u8[o + 1] << 16) | (u8[o + 2] << 8) | u8[o + 3]) >>> 0;
      return p;
    }
    var CODE_RE_SRC = '(?:^|[^A-Za-z0-9_-])([A-Za-z0-9_-]{' + CODE_LEN + '})(?![A-Za-z0-9_-])';
    // First valid code anywhere in a piece of text (a raw code, a link, a fenced block…).
    function parseCode(text) {
      if (typeof text !== 'string') return null;
      var re = new RegExp(CODE_RE_SRC, 'g'), m;
      while ((m = re.exec(text))) {
        var p = decode(m[1]);
        if (p) return { code: m[1], params: p };
        re.lastIndex = m.index + 1;
      }
      return null;
    }
    // Every sound in a note: ```bliplab fences (name line + code line), links carrying blip=<code>,
    // and bare codes. → [{ name, code, from, to }] in document order.
    function findCodes(text) {
      var res = [], taken = [];
      if (typeof text !== 'string' || !text) return res;
      function overlaps(a, b) { for (var i = 0; i < taken.length; i++) if (a < taken[i][1] && b > taken[i][0]) return true; return false; }
      var m, fre = /```bliplab[^\n]*\n([\s\S]*?)```/g;
      while ((m = fre.exec(text))) {
        var body = m[1], pc = parseCode(body), name = '';
        if (!pc) continue;
        body.split('\n').some(function (ln) { ln = ln.trim(); if (ln && ln.indexOf(pc.code) < 0) { name = ln; return true; } return false; });
        res.push({ name: cleanName(name.replace(/^name\s*:\s*/i, '')) || 'Sound', code: pc.code, from: m.index, to: m.index + m[0].length });
        taken.push([m.index, m.index + m[0].length]);
      }
      var lre = /\[([^\]\n]{0,120})\]\(([^)\s]{1,600})\)/g;
      while ((m = lre.exec(text))) {
        var bm = /[#?&]blip=([A-Za-z0-9_-]+)/.exec(m[2]);
        if (!bm || !decode(bm[1]) || overlaps(m.index, m.index + m[0].length)) continue;
        res.push({ name: cleanName(m[1]) || 'Sound', code: bm[1], from: m.index, to: m.index + m[0].length });
        taken.push([m.index, m.index + m[0].length]);
      }
      var bre = new RegExp(CODE_RE_SRC, 'g');
      while ((m = bre.exec(text))) {
        var at = m.index + m[0].length - CODE_LEN;
        if (decode(m[1]) && !overlaps(at, at + CODE_LEN)) res.push({ name: 'Sound', code: m[1], from: at, to: at + CODE_LEN });
        bre.lastIndex = m.index + 1;
      }
      res.sort(function (a, b) { return a.from - b.from; });
      return res;
    }
    function cleanName(s) {
      s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/^[\s☀-➿️\u{1f300}-\u{1faff}]+/u, '').replace(/\s+/g, ' ').trim();
      return s.slice(0, 40);
    }
    function fence(name, code) { return '```bliplab\n' + (cleanName(name) || 'Sound') + '\n' + code + '\n```'; }
    function linkToken(name, code, base) { return '[🎛️ ' + (cleanName(name) || 'Sound').replace(/[[\]]/g, '') + '](' + base + '?widget=bliplab#blip=' + code + ')'; }

    // =====================================================================================================
    // WAV (8- or 16-bit PCM, mono, 44.1 or 22.05 kHz)
    // =====================================================================================================
    var HB = null;   // half-band FIR for 2:1 decimation (Blackman-windowed sinc, cutoff 10 kHz)
    function halfBand() {
      if (HB) return HB;
      var N = 31, M = 15, fc = 10000 / SR, h = new Float64Array(N), sum = 0;
      for (var k = 0; k < N; k++) {
        var x = k - M, s = x === 0 ? 2 * fc : Math.sin(TWO_PI * fc * x) / (Math.PI * x);
        var w = 0.42 - 0.5 * Math.cos(TWO_PI * k / (N - 1)) + 0.08 * Math.cos(4 * Math.PI * k / (N - 1));
        h[k] = s * w; sum += h[k];
      }
      for (k = 0; k < N; k++) h[k] /= sum;
      HB = h;
      return h;
    }
    function decimate2(buf, len) {
      var h = halfBand(), N = h.length, M = N >> 1, n = Math.ceil(len / 2), out = new Float32Array(n);
      for (var j = 0; j < n; j++) {
        var c = 2 * j, acc = 0;
        for (var k = 0; k < N; k++) { var i = c + k - M; if (i >= 0 && i < len) acc += h[k] * buf[i]; }
        out[j] = acc;
      }
      if (n) out[n - 1] = 0;
      return out;
    }
    function wav(buf, len, opt) {
      opt = opt || {};
      var rate = opt.rate === 22050 ? 22050 : SR, bits = opt.bits === 8 ? 8 : 16, src = buf, n = len;
      if (rate === 22050) { src = decimate2(buf, len); n = src.length; }
      var bps = bits / 8, data = n * bps, pad = data & 1;
      var u8 = new Uint8Array(44 + data + pad), v = new DataView(u8.buffer);
      function s4(o, t) { for (var j = 0; j < 4; j++) u8[o + j] = t.charCodeAt(j); }
      s4(0, 'RIFF'); v.setUint32(4, 36 + data + pad, true); s4(8, 'WAVE');
      s4(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * bps, true); v.setUint16(32, bps, true); v.setUint16(34, bits, true);
      s4(36, 'data'); v.setUint32(40, data, true);
      var o = 44, i, x;
      if (bits === 16) {
        for (i = 0; i < n; i++, o += 2) { x = src[i]; x = x < -1 ? -1 : x > 1 ? 1 : x; v.setInt16(o, x < 0 ? Math.round(x * 32768) : Math.round(x * 32767), true); }
      } else {
        for (i = 0; i < n; i++) { x = src[i]; x = x < -1 ? -1 : x > 1 ? 1 : x; u8[o++] = clampI(Math.round(x * 127) + 128, 255); }
      }
      return u8;
    }
    function wavInfo(u8) {
      if (!u8 || u8.length < 44) return null;
      var v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
      function s4(o) { return String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]); }
      if (s4(0) !== 'RIFF' || s4(8) !== 'WAVE' || s4(12) !== 'fmt ' || s4(36) !== 'data') return null;
      var bits = v.getUint16(34, true), data = v.getUint32(40, true);
      return {
        riff: v.getUint32(4, true), format: v.getUint16(20, true), channels: v.getUint16(22, true), rate: v.getUint32(24, true),
        byteRate: v.getUint32(28, true), align: v.getUint16(32, true), bits: bits, dataBytes: data, frames: data / (bits / 8),
      };
    }
    function wavSize(len, opt) {
      opt = opt || {};
      var n = opt.rate === 22050 ? Math.ceil(len / 2) : len, data = n * (opt.bits === 8 ? 1 : 2);
      return 44 + data + (data & 1);
    }

    // =====================================================================================================
    // Store-only ZIP writer (no compression) + CRC-32
    // =====================================================================================================
    var CRC_T = null;
    function crc32(u8, c) {
      if (!CRC_T) {
        CRC_T = new Uint32Array(256);
        for (var n = 0; n < 256; n++) { var x = n; for (var k = 0; k < 8; k++) x = x & 1 ? 0xedb88320 ^ (x >>> 1) : x >>> 1; CRC_T[n] = x >>> 0; }
      }
      c = (c === undefined ? 0 : c) ^ 0xffffffff;
      for (var i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    }
    function utf8(s) {
      var out = [];
      for (var i = 0; i < s.length; i++) {
        var c = s.codePointAt(i);
        if (c > 0xffff) i++;
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
        else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
        else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      }
      return new Uint8Array(out);
    }
    // files: [{ name, data: Uint8Array }], date: a Date (local time in the DOS fields)
    function zip(files, date) {
      date = date || new Date();
      var dt = ((date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1)) & 0xffff;
      var dd = (((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()) & 0xffff;
      var parts = [], central = [], off = 0, i;
      for (i = 0; i < files.length; i++) {
        var nm = utf8(files[i].name), data = files[i].data, crc = crc32(data);
        var lh = new Uint8Array(30 + nm.length), lv = new DataView(lh.buffer);
        lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 10, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
        lv.setUint16(10, dt, true); lv.setUint16(12, dd, true); lv.setUint32(14, crc, true);
        lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, nm.length, true); lv.setUint16(28, 0, true);
        lh.set(nm, 30);
        var ch = new Uint8Array(46 + nm.length), cv = new DataView(ch.buffer);
        cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 10, true); cv.setUint16(8, 0x0800, true);
        cv.setUint16(10, 0, true); cv.setUint16(12, dt, true); cv.setUint16(14, dd, true); cv.setUint32(16, crc, true);
        cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, nm.length, true);
        cv.setUint16(30, 0, true); cv.setUint16(32, 0, true); cv.setUint16(34, 0, true); cv.setUint16(36, 0, true);
        cv.setUint32(38, 0, true); cv.setUint32(42, off, true);
        ch.set(nm, 46);
        parts.push(lh, data); central.push(ch);
        off += lh.length + data.length;
      }
      var cdSize = central.reduce(function (s, c) { return s + c.length; }, 0);
      var end = new Uint8Array(22), ev = new DataView(end.buffer);
      ev.setUint32(0, 0x06054b50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
      ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
      ev.setUint32(12, cdSize, true); ev.setUint32(16, off, true); ev.setUint16(20, 0, true);
      var all = parts.concat(central, [end]), total = all.reduce(function (s, c) { return s + c.length; }, 0);
      var out = new Uint8Array(total), o = 0;
      for (i = 0; i < all.length; i++) { out.set(all[i], o); o += all[i].length; }
      return out;
    }
    function fileName(name, used) {
      var base = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'sound';
      var f = base, k = 2;
      if (used) { while (used[f]) f = base + '-' + k++; used[f] = 1; }
      return f + '.wav';
    }

    // =====================================================================================================
    // History: a linear undo/redo stack of sound snapshots (share codes)
    // =====================================================================================================
    function History(limit) { this.items = []; this.i = -1; this.limit = limit || 100; }
    History.prototype.current = function () { return this.i >= 0 ? this.items[this.i] : null; };
    // Push a snapshot { c: code, l: label, k: kind, n: name }. With `merge` set and the same merge key
    // as the current entry, the current entry is replaced instead (a run of key presses on one slider).
    History.prototype.push = function (e, merge) {
      var cur = this.current();
      if (cur && merge && cur.mk === merge && this.i === this.items.length - 1) { cur.c = e.c; cur.n = e.n; return false; }
      if (cur && cur.c === e.c && !e.force) return false;
      this.items.length = this.i + 1;
      this.items.push({ c: e.c, l: e.l || '', k: e.k || 'edit', n: e.n || '', mk: merge || '' });
      if (this.items.length > this.limit) this.items.splice(0, this.items.length - this.limit);
      this.i = this.items.length - 1;
      return true;
    };
    History.prototype.canUndo = function () { return this.i > 0; };
    History.prototype.canRedo = function () { return this.i < this.items.length - 1; };
    History.prototype.undo = function () { if (!this.canUndo()) return null; this.i--; return this.items[this.i]; };
    History.prototype.redo = function () { if (!this.canRedo()) return null; this.i++; return this.items[this.i]; };
    History.prototype.jump = function (j) { if (j < 0 || j >= this.items.length) return null; this.i = j; return this.items[j]; };
    History.prototype.endMerge = function () { var c = this.current(); if (c) c.mk = ''; };
    History.prototype.toJSON = function () { return { i: this.i, items: this.items.map(function (e) { return [e.c, e.l, e.k, e.n]; }) }; };
    History.fromJSON = function (o, limit) {
      var h = new History(limit);
      if (!isObj(o) || !Array.isArray(o.items)) return h;
      o.items.forEach(function (e) {
        if (Array.isArray(e) && decode(e[0])) h.items.push({ c: e[0], l: String(e[1] || '').slice(0, 40), k: String(e[2] || 'edit').slice(0, 8), n: cleanName(e[3]), mk: '' });
      });
      if (h.items.length > h.limit) h.items.splice(0, h.items.length - h.limit);
      var i = typeof o.i === 'number' ? Math.floor(o.i) : h.items.length - 1;
      h.i = h.items.length ? clampI(i, h.items.length - 1) : -1;
      return h;
    };

    // =====================================================================================================
    // Library (synced): { v: 1, items: [{ id, n, c, s, t, u }], gone: { id: secs } }
    // =====================================================================================================
    var LIB_MAX = 400, GONE_KEEP = 400 * 86400, ID_RE = /^[A-Za-z0-9_-]{1,24}$/;
    function emptyLib() { return { v: 1, items: [], gone: {} }; }
    function normItem(o) {
      if (!isObj(o) || typeof o.id !== 'string' || !ID_RE.test(o.id) || !decode(o.c)) return null;
      var t = typeof o.t === 'number' && isFinite(o.t) ? Math.floor(o.t) : 0;
      var u = typeof o.u === 'number' && isFinite(o.u) ? Math.floor(o.u) : t;
      return { id: o.id, n: cleanName(o.n) || 'Sound', c: o.c, s: o.s ? 1 : 0, t: t, u: Math.max(u, t) };
    }
    function normalizeLib(data, nowS) {
      var st = emptyLib();
      if (!isObj(data)) return st;
      var g = isObj(data.gone) ? data.gone : {}, cutoff = (nowS || 0) - GONE_KEEP, byId = {};
      for (var id in g) if (hasOwn.call(g, id) && ID_RE.test(id) && typeof g[id] === 'number' && isFinite(g[id]) && (!nowS || g[id] >= cutoff)) st.gone[id] = Math.floor(g[id]);
      (Array.isArray(data.items) ? data.items : []).forEach(function (o) {
        var it = normItem(o);
        if (!it) return;
        if (hasOwn.call(st.gone, it.id) && st.gone[it.id] >= it.u) return;
        if (!byId[it.id] || byId[it.id].u < it.u) byId[it.id] = it;
      });
      st.items = Object.keys(byId).map(function (k) { return byId[k]; });
      sortLib(st);
      if (st.items.length > LIB_MAX) st.items.length = LIB_MAX;
      return st;
    }
    function sortLib(st) { st.items.sort(function (a, b) { return b.t - a.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }); return st; }
    // Newest edit wins per item (ties go to b); a tombstone newer than (or as new as) an item removes it.
    function mergeLib(a, b) {
      var st = emptyLib(), byId = {}, id;
      [a, b].forEach(function (x) {
        if (!x) return;
        for (var k in x.gone) if (hasOwn.call(x.gone, k)) st.gone[k] = Math.max(st.gone[k] || 0, x.gone[k]);
      });
      [a, b].forEach(function (x) {
        if (!x) return;
        x.items.forEach(function (it) { var cur = byId[it.id]; if (!cur || cur.u <= it.u) byId[it.id] = it; });
      });
      for (id in byId) {
        if (!hasOwn.call(byId, id)) continue;
        if (hasOwn.call(st.gone, id) && st.gone[id] >= byId[id].u) continue;
        var it = byId[id];
        st.items.push({ id: it.id, n: it.n, c: it.c, s: it.s, t: it.t, u: it.u });
      }
      sortLib(st);
      if (st.items.length > LIB_MAX) st.items.length = LIB_MAX;
      return st;
    }
    function serializeLib(st) {
      var g = {};
      Object.keys(st.gone).sort().forEach(function (k) { g[k] = st.gone[k]; });
      return { v: 1, items: st.items.map(function (it) { return { id: it.id, n: it.n, c: it.c, s: it.s, t: it.t, u: it.u }; }), gone: g };
    }
    function sameLib(a, b) { return JSON.stringify(serializeLib(a)) === JSON.stringify(serializeLib(b)); }
    function findItem(st, id) { for (var i = 0; i < st.items.length; i++) if (st.items[i].id === id) return st.items[i]; return null; }
    function addItem(st, o, nowS, id) {
      if (!decode(o.c) || !ID_RE.test(id)) return null;
      var it = { id: id, n: cleanName(o.n) || 'Sound', c: o.c, s: o.s ? 1 : 0, t: nowS, u: nowS };
      if (hasOwn.call(st.gone, id)) { if (st.gone[id] >= nowS) it.u = st.gone[id] + 1; delete st.gone[id]; }
      st.items.unshift(it);
      sortLib(st);
      if (st.items.length > LIB_MAX) st.items.length = LIB_MAX;
      return it;
    }
    function touch(it, nowS) { it.u = Math.max(nowS, it.u + 1); }
    function renameItem(st, id, name, nowS) { var it = findItem(st, id), n = cleanName(name); if (!it || !n || it.n === n) return false; it.n = n; touch(it, nowS); return true; }
    function starItem(st, id, on, nowS) { var it = findItem(st, id); if (!it || it.s === (on ? 1 : 0)) return false; it.s = on ? 1 : 0; touch(it, nowS); return true; }
    function setItemCode(st, id, code, nowS) { var it = findItem(st, id); if (!it || !decode(code) || it.c === code) return false; it.c = code; touch(it, nowS); return true; }
    function duplicateItem(st, id, nowS, newId) {
      var it = findItem(st, id);
      if (!it) return null;
      var base = it.n.replace(/\s+copy(\s+\d+)?$/i, ''), name = base + ' copy', k = 2;
      var names = {}; st.items.forEach(function (x) { names[x.n] = 1; });
      while (names[name]) name = base + ' copy ' + k++;
      return addItem(st, { n: name, c: it.c, s: 0 }, nowS, newId);
    }
    function removeItem(st, id, nowS) {
      for (var i = 0; i < st.items.length; i++) {
        if (st.items[i].id === id) { var it = st.items.splice(i, 1)[0]; st.gone[id] = Math.max(nowS, it.u); return it; }
      }
      return null;
    }
    function restoreItem(st, it, nowS) {
      if (!it || findItem(st, it.id)) return null;
      var g = st.gone[it.id] || 0;
      delete st.gone[it.id];
      var back = { id: it.id, n: it.n, c: it.c, s: it.s, t: it.t, u: Math.max(nowS, g + 1, it.u + 1) };
      st.items.push(back);
      sortLib(st);
      return back;
    }

    return {
      SR: SR, OS: OS, MAX_LEN: MAX_LEN, MAX_DRY: MAX_DRY, MAX_TAIL: MAX_TAIL, TRACE: TRACE, FFT_N: FFT_N,
      WAVES: WAVES, WAVE_LABEL: WAVE_LABEL, PARAMS: PARAMS, DEF: DEF, GROUPS: GROUPS, GENS: GENS, CODE_LEN: CODE_LEN, VERSION: VERSION,
      toValue: toValue, toIndex: toIndex, value: value, setValue: setValue, format: format, isOff: isOff,
      defaults: defaults, copyParams: copyParams, clampParams: clampParams, sameParams: sameParams,
      rngFrom: rngFrom, Renderer: Renderer, render: render, hash: hash, spectrum: spectrum,
      generate: generate, randomize: randomize, mutate: mutate, makeUsable: makeUsable,
      encode: encode, decode: decode, parseCode: parseCode, findCodes: findCodes, cleanName: cleanName, fence: fence, linkToken: linkToken,
      crc16: crc16, wav: wav, wavInfo: wavInfo, wavSize: wavSize, crc32: crc32, zip: zip, utf8: utf8, fileName: fileName,
      History: History,
      emptyLib: emptyLib, normalizeLib: normalizeLib, mergeLib: mergeLib, serializeLib: serializeLib, sameLib: sameLib, findItem: findItem,
      addItem: addItem, renameItem: renameItem, starItem: starItem, setItemCode: setItemCode, duplicateItem: duplicateItem,
      removeItem: removeItem, restoreItem: restoreItem,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  /*__UI__*/
})();
