/* Ambience Mixer — the sound engine (loaded by ambience.js when its panel opens).
 *
 * Everything is synthesized: no samples, no files. Three kinds of sound:
 *  · Beds — shared looping noise buffers (white, pink, brown; stereo, ~11 s,
 *    seams cross-faded) through Web Audio filters, moved by sums of slow sine
 *    LFOs at unrelated rates, so the movement never repeats.
 *  · Textures — dense little events (raindrops, bubbles, crackle, crickets,
 *    a murmuring crowd) rendered once here in JS into a loop buffer. Events
 *    are written with wrap-around, so the loop has no seam; each texture plays
 *    at two unrelated rates or offsets, so its repeat is never heard.
 *  · Events — sparse sounds scheduled on the audio clock from the Model's
 *    seeded schedulers: thunder, bird songs, rail clacks, waves, cups, pops,
 *    clock ticks. One-shots are rendered in JS (a few ms) and played through
 *    one source node; thunder and waves are short-lived filter chains.
 * Graph: layers → bus → timer gain → transport gain → master volume → limiter
 * → speakers, plus one shared convolver room that layers send to.
 *
 * The DSP section is DOM-free (node tests); window.__AmbienceSynth in the page.
 * Vowel formant averages for the café murmur: Peterson & Barney (1952).
 */
(function () {
  'use strict';

  // =========================================================================
  // DSP — pure JS on Float32Arrays. No Web Audio here.
  // =========================================================================
  var TAU = Math.PI * 2;
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, f) { return a + (b - a) * f; }
  function rngOf(seed) {                                   // mulberry32 (same as the Model's)
    var a = (seed >>> 0) || 0x9E3779B9;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function btw(r, a, b) { return a + r() * (b - a); }
  function expo(r, mean) { return -Math.log(1 - r() * 0.999999) * mean; }
  function panGains(p) { var a = (clamp(p, -1, 1) + 1) * Math.PI / 4; return [Math.cos(a), Math.sin(a)]; }

  function Biquad(type, f, q, sr, db) { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set(type, f, q, sr, db); }
  Biquad.prototype.set = function (type, f, q, sr, db) {
    var w = TAU * clamp(f, 5, sr * 0.45) / sr, cw = Math.cos(w), al = Math.sin(w) / (2 * (q || 0.707)), b0, b1, b2, a0, a1, a2, A;
    if (type === 'lowpass') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; }
    else if (type === 'highpass') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; }
    else if (type === 'peaking') { A = Math.pow(10, (db || 0) / 40); b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A; }
    else { b0 = al; b1 = 0; b2 = -al; }                     // bandpass, 0 dB at the peak
    if (type === 'peaking') { a0 = 1 + al / A; a1 = -2 * cw; a2 = 1 - al / A; }
    else { a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  };
  Biquad.prototype.run = function (x) {
    var y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  };
  function onePole(f, sr) { return 1 - Math.exp(-TAU * f / sr); }

  // ---- noise beds ----
  // One channel of white / pink / brown noise, n samples, RMS-normalized, its
  // tail cross-faded (equal power) into its head so it loops without a seam.
  var NOISE_RMS = 0.2;
  function noise(kind, n, sr, r) {
    var x = Math.max(1, Math.min(Math.floor(n / 4), Math.round(sr * 0.5))), m = n + x, raw = new Float32Array(m), i;
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, br = 0, hp = 0;
    var aB = Math.exp(-TAU * 30 / sr), aH = onePole(12, sr);
    for (i = -2048; i < m; i++) {
      var w = r() * 2 - 1, v;
      if (kind === 'white') v = w;
      else if (kind === 'brown') { br = aB * br + (1 - aB) * w; hp += aH * (br - hp); v = br - hp; }
      else {                                               // pink: Paul Kellet's refined filter
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        v = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
      }
      if (i >= 0) raw[i] = v;
    }
    var mean = 0;
    for (i = 0; i < m; i++) mean += raw[i];
    mean /= m;
    var out = new Float32Array(n);
    for (i = 0; i < n; i++) out[i] = raw[i] - mean;
    for (i = 0; i < x; i++) { var f = i / x; out[i] = out[i] * Math.sqrt(f) + (raw[n + i] - mean) * Math.sqrt(1 - f); }
    return scaleRms(out, NOISE_RMS);
  }
  function rms(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / Math.max(1, a.length)); }
  function peak(a) { var p = 0; for (var i = 0; i < a.length; i++) { var v = a[i] < 0 ? -a[i] : a[i]; if (v > p) p = v; } return p; }
  function scaleRms(a, target) { var g = rms(a); g = g > 0 ? target / g : 0; for (var i = 0; i < a.length; i++) a[i] *= g; return a; }
  // Stereo texture to an RMS target, but never past `pk` at the peak.
  function normStereo(L, R, target, pk) {
    var s = Math.sqrt((rms(L) * rms(L) + rms(R) * rms(R)) / 2), p = Math.max(peak(L), peak(R));
    var g = s > 0 ? Math.min(target / s, (pk || 0.98) / p) : 0;
    for (var i = 0; i < L.length; i++) { L[i] *= g; R[i] *= g; }
    return g;
  }

  // Tame the loudest transients: above k × RMS, peaks bend smoothly (tanh)
  // toward that ceiling — a few close drops shouldn't jump out of the bed.
  function softPeaks(L, R, k) {
    var s = Math.sqrt((rms(L) * rms(L) + rms(R) * rms(R)) / 2), T = s * k, i, v;
    if (!(T > 0)) return;
    for (i = 0; i < L.length; i++) {
      v = L[i]; if (v > T || v < -T) L[i] = (v < 0 ? -1 : 1) * (T + T * Math.tanh((Math.abs(v) - T) / T) * 0.5);
      v = R[i]; if (v > T || v < -T) R[i] = (v < 0 ? -1 : 1) * (T + T * Math.tanh((Math.abs(v) - T) / T) * 0.5);
    }
  }

  // ---- writing events into a loop (wrap-around: no seam) ----
  // fn(j, t) returns the event's sample j (t = j / sr); it runs for len samples.
  function addGrain(L, R, pos, len, gl, gr, fn, sr) {
    var n = L.length, p = ((Math.round(pos) % n) + n) % n, tail = Math.max(1, Math.min(len >> 2, Math.round(sr * 0.003)));
    for (var j = 0; j < len; j++) {
      var v = fn(j, j / sr);
      if (j > len - tail) v *= (len - j) / tail;               // never stop on a step
      L[p] += v * gl; if (R) R[p] += v * gr;
      if (++p === n) p = 0;
    }
  }
  // A smooth onset (raised cosine over a samples) so nothing clicks.
  function onset(j, a) { return j >= a ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * j / a); }

  // Light-rain drops: ticks on leaves and ground, plinks into puddles, dull leaf
  // pats. Many quiet, a few loud (amplitude ~ u³); spread across the stereo field.
  function texDrops(sr, len, seed, o) {
    var r = rngOf(seed), n = Math.round(sr * len), L = new Float32Array(n), R = new Float32Array(n), rate = o.rate, t = expo(r, 1 / rate);
    var dense = !!o.dense;
    while (t < len) {
      var amp = 0.08 + 0.92 * Math.pow(r(), dense ? 2 : 2.4), far = r(), pg = panGains(r() * 2 - 1), ty = r();
      amp *= lerp(1, 0.4, far);
      if (dense || ty < 0.6) {                           // tick: a resonant little noise burst
        var tau = btw(r, 0.0005, dense ? 0.0016 : 0.0025), bq = new Biquad('bandpass', btw(r, 2200, 8500) * lerp(1, 0.6, far), btw(r, dense ? 0.8 : 1.5, dense ? 2 : 4), sr);
        var nl = Math.round(sr * tau * 7);
        addGrain(L, R, t * sr, nl, pg[0], pg[1], function (j, s) { return bq.run((r() * 2 - 1) * Math.exp(-s / tau) * onset(j, 4)) * amp * 2.2; }, sr);
      } else if (ty < 0.7) {                             // plink: a drop into a puddle (rising pitch)
        var f0 = btw(r, 1300, 4200), up = btw(r, 0.25, 0.6), tp = btw(r, 0.005, 0.014), dl = Math.round(sr * tp * 6), ph = 0;
        addGrain(L, R, t * sr, dl, pg[0], pg[1], function (j, s) {
          ph += TAU * f0 * (1 + up * s / (tp * 6)) / sr;
          return Math.sin(ph) * Math.exp(-s / tp) * onset(j, Math.round(sr * 0.0006)) * amp * 0.3;
        }, sr);
      } else {                                           // leaf: a dull pat
        var tl = btw(r, 0.002, 0.006), lb = new Biquad('bandpass', btw(r, 500, 1500), 1.2, sr), ll = Math.round(sr * tl * 6);
        addGrain(L, R, t * sr, ll, pg[0], pg[1], function (j, s) { return lb.run((r() * 2 - 1) * Math.exp(-s / tl) * onset(j, 6)) * amp * 2.4; }, sr);
      }
      t += expo(r, 1 / rate);
    }
    softPeaks(L, R, dense ? 5 : 7);
    normStereo(L, R, o.rms || 0.08);
    return [L, R];
  }

  // Rain close by on a surface: a window pane, a tin roof or a tent.
  function texPatter(sr, len, seed, surface) {
    var r = rngOf(seed), n = Math.round(sr * len), L = new Float32Array(n), R = new Float32Array(n), t, rate;
    function modes(fs, amps, taus, amp, pg, at, click) {
      var dl = 0, k, M = fs.length, c1 = [], c2 = [], y1 = [], y2 = [];
      for (k = 0; k < M; k++) {
        dl = Math.max(dl, taus[k] * (2 + 3 * Math.min(1, amp * 2)));   // quiet ones fade under sooner
        var rr = Math.exp(-1 / (taus[k] * sr)), w = TAU * fs[k] / sr;
        c1.push(2 * rr * Math.cos(w)); c2.push(-rr * rr); y2.push(0); y1.push(amps[k] * rr * Math.sin(w));
      }
      var lp = 0, ca = onePole(click || 2500, sr);
      addGrain(L, R, at * sr, Math.round(dl * sr), pg[0], pg[1], function (j, s) {
        var v = 0;
        for (var q = 0; q < M; q++) { var y = y1[q]; v += y; y1[q] = c1[q] * y + c2[q] * y2[q]; y2[q] = y; }
        var c = s < 0.0015 ? (r() * 2 - 1) * Math.exp(-s / 0.0003) : 0;           // the impact
        lp += ca * (c - lp);
        return (v + (c - lp) * 0.8) * amp;
      }, sr);
    }
    if (surface === 'roof') {                            // metallic pings on corrugated tin
      rate = 28; t = expo(r, 1 / rate);
      while (t < len) {
        var f0 = btw(r, 650, 1900), a = 0.08 + 0.92 * Math.pow(r(), 2.2), pg = panGains(r() * 1.8 - 0.9);
        var fs = [1, 2.04, 2.92, 4.13, 5.4].map(function (m) { return f0 * m * btw(r, 0.97, 1.03); });
        var tb = btw(r, 0.018, 0.05);
        modes(fs, [1, 0.6, 0.42, 0.3, 0.2], fs.map(function (_, k) { return tb / (1 + 0.5 * k); }), a * 0.5, pg, t, 2000);
        t += expo(r, 1 / rate);
      }
    } else if (surface === 'tent') {                     // soft pats on taut fabric
      rate = 24; t = expo(r, 1 / rate);
      while (t < len) {
        var at = 0.1 + 0.9 * Math.pow(r(), 1.8), pt = panGains(r() * 1.6 - 0.8), tn = btw(r, 0.003, 0.009), tm = btw(r, 0.01, 0.024);
        var fm = btw(r, 140, 280), lb = new Biquad('lowpass', btw(r, 1300, 3000), 0.8, sr), ph0 = 0;
        addGrain(L, R, t * sr, Math.round(sr * Math.max(tn, tm) * 6), pt[0], pt[1], function (j, s) {
          ph0 += TAU * fm * (1 - 0.15 * s / 0.1) / sr;
          return (lb.run((r() * 2 - 1) * Math.exp(-s / tn)) * 2 + 0.3 * Math.sin(ph0) * Math.exp(-s / tm)) * onset(j, 8) * at;
        }, sr);
        t += expo(r, 1 / rate);
      }
    } else {                                             // window: crisp glassy taps + little runs
      rate = 15; t = expo(r, 1 / rate);
      var taps = [];
      while (t < len) {
        taps.push([t, 0.08 + 0.92 * Math.pow(r(), 2.2)]);
        if (r() < 0.05) {                                // a rivulet: a few quick, fading taps
          var k = 3 + Math.floor(r() * 7), tt = t, av = btw(r, 0.15, 0.4);
          for (var q = 0; q < k; q++) { tt += btw(r, 0.025, 0.07); taps.push([tt, av * (1 - q / k)]); }
        }
        t += expo(r, 1 / rate);
      }
      taps.forEach(function (tp) {
        var f1 = btw(r, 2200, 4200), pw = panGains(r() * 1.4 - 0.7);
        modes([f1, f1 * 1.58, f1 * 2.31], [0.5, 0.3, 0.15], [btw(r, 0.002, 0.006), 0.003, 0.002], tp[1] * 0.7, pw, tp[0] % len, 2200);
      });
    }
    softPeaks(L, R, 6);
    normStereo(L, R, 0.07);
    return [L, R];
  }

  // Bubbles (a brook, rapids). After van den Doel's bubble model: a radius r
  // (mm) rings at ~3.26/r kHz, damped by d = 0.043 f + 0.0014 f^1.5, its pitch
  // rising as it nears the surface.
  function texBubbles(sr, len, seed, o) {
    var r = rngOf(seed), n = Math.round(sr * len), L = new Float32Array(n), R = new Float32Array(n), t = expo(r, 1 / o.rate);
    var inv0 = 1 / o.rmin, inv1 = 1 / o.rmax;
    while (t < len) {
      var rad = 1 / (inv0 - r() * (inv0 - inv1)), f0 = 3260 / rad, d = 0.043 * f0 + 0.0014 * Math.pow(f0, 1.5);
      var xi = btw(r, 0.04, 0.22), amp = Math.pow(rad / 3, 1.2) * Math.pow(r(), 1.5), pg = panGains(r() * 1.6 - 0.8);
      var dl = Math.min(Math.round(sr * 6 / d), Math.round(sr * 0.09)), ph = 0;
      if (f0 < sr * 0.42) {
        addGrain(L, R, t * sr, dl, pg[0], pg[1], function (j, s) {
          ph += TAU * f0 * (1 + xi * d * s) / sr;
          return Math.sin(ph) * Math.exp(-d * s) * onset(j, Math.round(sr * 0.0007)) * amp;
        }, sr);
      }
      if (o.spray && r() < o.spray) {                    // a little splash
        var ts = btw(r, 0.0008, 0.002), hb = new Biquad('highpass', 2500, 0.7, sr);
        addGrain(L, R, t * sr, Math.round(sr * ts * 6), pg[0], pg[1], function (j, s) { return hb.run((r() * 2 - 1) * Math.exp(-s / ts)) * amp * 0.5; }, sr);
      }
      t += expo(r, 1 / o.rate);
    }
    softPeaks(L, R, 6);
    normStereo(L, R, o.rms || 0.09);
    return [L, R];
  }

  // Fire crackle: clusters of tiny cracks, lone ticks, and now and then a
  // fizzle of sap (a fast run of very small clicks).
  function texCrackle(sr, len, seed) {
    var r = rngOf(seed), n = Math.round(sr * len), L = new Float32Array(n), R = new Float32Array(n);
    function crack(at, amp, pg) {
      var tau = btw(r, 0.00008, 0.0005), bq = new Biquad('bandpass', btw(r, 1200, 6000), btw(r, 0.7, 3), sr), hp = 0, ha = onePole(700, sr);
      addGrain(L, R, at * sr, Math.max(4, Math.round(sr * tau * 8)), pg[0], pg[1], function (j, s) {
        var x = (r() * 2 - 1) * Math.exp(-s / tau);
        hp += ha * (x - hp);
        return ((x - hp) * 0.6 + bq.run(x) * 1.2) * amp;
      }, sr);
    }
    var t = expo(r, 1 / 3.5), k;
    while (t < len) {                                    // clusters
      var ca = 0.05 + 0.95 * Math.pow(r(), 2.5), m = 1 + Math.floor(Math.pow(r(), 1.5) * 8), span = btw(r, 0.005, 0.07), pc = r() * 1.4 - 0.7;
      for (k = 0; k < m; k++) crack(t + r() * span, ca * btw(r, 0.3, 1), panGains(pc + (r() - 0.5) * 0.2));
      t += expo(r, 1 / 3.5);
    }
    t = expo(r, 1 / 9);
    while (t < len) { crack(t, 0.5 * Math.pow(r(), 3), panGains(r() * 1.6 - 0.8)); t += expo(r, 1 / 9); }
    t = expo(r, 1 / 0.15);
    while (t < len) {                                    // fizzles
      var fd = btw(r, 0.3, 1.2), fr = btw(r, 40, 90), fa = btw(r, 0.04, 0.12), pf = panGains(r() * 1.2 - 0.6), u = t;
      while (u < t + fd) { crack(u, fa * Math.sin(Math.PI * (u - t) / fd) * btw(r, 0.4, 1), pf); u += expo(r, 1 / fr); }
      t += fd + expo(r, 1 / 0.15);
    }
    softPeaks(L, R, 9);
    normStereo(L, R, 0.06);
    return [L, R];
  }

  // Band-passed noise that loops seamlessly (its tail cross-faded into its head).
  function loopBand(n, sr, r, f, q) {
    var x = Math.round(sr * 0.25), bq = new Biquad('bandpass', f, q, sr), raw = new Float32Array(n + x), i;
    for (i = -512; i < n + x; i++) { var v = bq.run(r() * 2 - 1); if (i >= 0) raw[i] = v; }
    var out = raw.subarray(0, n);
    for (i = 0; i < x; i++) { var k = i / x; out[i] = raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k); }
    return out;
  }

  // Crickets: each one a tone (3.9–5.3 kHz) pulsed in short syllables, a few
  // syllables to a chirp, chirps on a steady grid that fits the loop exactly.
  function texCrickets(sr, len, seed, o, M) {
    var r = rngOf(seed), n = Math.round(sr * len), L = new Float32Array(n), R = new Float32Array(n), c;
    for (c = 0; c < o.count; c++) {
      var slot = o.count > 1 ? c / (o.count - 1) * 2 - 1 : 0;   // spread evenly, a little jitter
      var f = btw(r, 3900, 5300), amp = btw(r, o.amp[0], o.amp[1]), pg = panGains(o.pan != null ? o.pan : clamp(slot * o.spread + (r() - 0.5) * 0.2, -1, 1));
      var pat = M.cricketPattern((r() * 4294967296) >>> 0, len, { gaps: o.gaps });
      var sd = 0.55 / pat.rate, sl = Math.round(sr * sd), lp = o.lp ? onePole(o.lp, sr) : 0;
      pat.times.forEach(function (tm) {
        var a = amp * btw(r, 0.85, 1.1), y = 0;
        addGrain(L, R, tm * sr, sl, pg[0], pg[1], function (j, s) {
          var e = Math.sin(Math.PI * j / sl), v = (Math.sin(TAU * f * (s - 0.01 * s * s / sd)) + 0.08 * Math.sin(TAU * 2 * f * s)) * e * e * a;
          if (lp) { y += lp * (v - y); v = y; }
          return v;
        }, sr);
      });
    }
    if (o.field) {                                       // far insects: a faint shimmering band
      var fa = loopBand(n, sr, r, 6400, 1.2), fb = loopBand(n, sr, r, 6400, 1.2), i, ph = r() * TAU;
      var cyc = Math.max(1, Math.round(len * 23)) / len;      // whole cycles per loop
      for (i = 0; i < n; i++) {
        var am = 0.55 + 0.45 * Math.sin(ph + TAU * cyc * i / sr);
        L[i] += fa[i] * am * o.field; R[i] += fb[i] * am * o.field;
      }
    }
    normStereo(L, R, o.rms || 0.06);
    return [L, R];
  }

  // Café murmur: a few talkers, each a glottal pulse train through three formant
  // resonators gliding between random vowels, in phrases with pauses — speech-
  // like, never words. Rendered at a low rate (the room muffles it anyway).
  var VOWELS = [[270, 2290, 3010], [390, 1990, 2550], [530, 1840, 2480], [660, 1720, 2410], [730, 1090, 2440],
    [570, 840, 2410], [440, 1020, 2240], [300, 870, 2240], [640, 1190, 2390], [490, 1350, 1690]];
  function babbleSteps(sr, len, seed, o) {
    var n = Math.round(sr * len), L = new Float32Array(n), R = new Float32Array(n), T = 1 / sr, steps = [];
    function res() { return { y1: 0, y2: 0, A: 0, B: 0, C: 0 }; }
    function setRes(z, F, BW) { z.C = -Math.exp(-TAU * BW * T); z.B = 2 * Math.exp(-Math.PI * BW * T) * Math.cos(TAU * F * T); z.A = 1 - z.B - z.C; }
    function runRes(z, x) { var y = z.A * x + z.B * z.y1 + z.C * z.y2; z.y2 = z.y1; z.y1 = y; return y; }
    function talker(k) {
      var r = rngOf((seed + k * 0x9E3779B1) >>> 0);
      var slot = o.talkers > 1 ? k / (o.talkers - 1) * 2 - 1 : 0;
      var fem = k % 2 === 1, F0 = fem ? btw(r, 175, 235) : btw(r, 95, 135), sc = fem ? 1.17 : 1, g = btw(r, 0.35, 1), pg = panGains(clamp(slot * 0.75 + (r() - 0.5) * 0.25, -1, 1));
      var buf = new Float32Array(n), t0 = r() * 3, t = t0, F = [res(), res(), res()], fr = VOWELS[0].slice(), ph = 0, prev = 0, nz = 0, jit = 1, shim = 1;
      while (true) {
        var pd = Math.min(btw(r, 0.8, 3.4), len + t0 - 0.3 - t), ps = t, sylT = t;
        if (pd < 0.4) break;
        while (sylT < ps + pd) {                         // syllables
          var sd = Math.min(btw(r, 0.11, 0.27), ps + pd + 0.05 - sylT), v = VOWELS[Math.floor(r() * VOWELS.length)], acc = r() < 0.3 ? btw(r, 1.05, 1.15) : 1;
          var amp = btw(r, 0.55, 1), fric = r() < 0.35 ? btw(r, 0.03, 0.08) : 0;
          if (sd < 0.06) break;
          var j0 = Math.round(sylT * sr), jn = Math.round(sd * sr), from = fr.slice();
          for (var j = 0; j < jn; j++) {
            var s = j * T, prog = (sylT + s - ps) / pd;
            if ((j & 15) === 0) {                        // glide the formants (coarticulation)
              var mix = Math.min(1, s / 0.05);
              for (var q = 0; q < 3; q++) { fr[q] = lerp(from[q], v[q] * sc, mix); setRes(F[q], fr[q], q === 0 ? 70 : q === 1 ? 95 : 160); }
            }
            var f0 = F0 * jit * (1.12 - 0.22 * prog) * (1 + (acc - 1) * Math.sin(Math.PI * j / jn));
            ph += f0 * T;
            if (ph >= 1) { ph -= 1; jit = 1 + (r() - 0.5) * 0.04; shim = 1 + (r() - 0.5) * 0.3; }   // every period a little different
            var gp = (ph < 0.4 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / 0.4) : ph < 0.6 ? Math.cos(Math.PI * (ph - 0.4) / 0.4) : 0) * shim;
            var x = (gp - prev) * 8; prev = gp;
            nz = (r() * 2 - 1);
            x += nz * (0.05 + 0.1 * gp);                 // breath, strongest while the glottis is open
            var e = Math.min(1, s / 0.025, (sd - s) / 0.045) * amp;
            var y = runRes(F[2], runRes(F[1], runRes(F[0], x)));
            var fv = fric && s < fric ? nz * 0.25 * Math.sin(Math.PI * s / fric) : 0;   // a consonant hiss
            buf[(j0 + j) % n] += (y * e + fv) * g;
          }
          sylT += sd + (r() < 0.15 ? btw(r, 0.04, 0.12) : 0);
        }
        t = ps + pd + (r() < 0.25 ? btw(r, 1.5, 4) : btw(r, 0.25, 1.2));   // a pause (or the other one talks)
      }
      for (var i = 0; i < n; i++) { L[i] += buf[i] * pg[0]; R[i] += buf[i] * pg[1]; }
    }
    for (var k = 0; k < o.talkers; k++) steps.push(talker.bind(null, k));
    steps.push(function () {                            // the room: a gentle lowpass (run twice: it wraps too)
      var la = onePole(2600, sr), yl = 0, yr = 0, pass, z;
      for (pass = 0; pass < 2; pass++) for (z = 0; z < n; z++) { yl += la * (L[z] - yl); yr += la * (R[z] - yr); if (pass) { L[z] = yl; R[z] = yr; } }
      normStereo(L, R, 0.09);
      return [L, R];
    });
    return steps;
  }
  function texBabble(sr, len, seed, o) { var st = babbleSteps(sr, len, seed, o), out; for (var i = 0; i < st.length; i++) out = st[i](); return out; }
  // A texture as a list of steps (the last returns [L, R]) — big renders are split
  // across timer turns so the page never stalls for long.
  function texSteps(T, sr, seed, M) {
    if (T.steps) return T.steps(sr, T.len, seed, M);
    return [function () { return T.render(sr, T.len, seed, M); }];
  }

  // ---- one-shots (Float32Array, mono, peak ~0.9 unless noted) ----
  function fit(a, pk) { var p = peak(a); if (p > 0) for (var i = 0; i < a.length; i++) a[i] *= (pk || 0.9) / p; return a; }
  function fadeTail(a, sr, ms) { var k = Math.min(a.length, Math.round(sr * (ms || 5) / 1000)); for (var i = 0; i < k; i++) a[a.length - 1 - i] *= i / k; return a; }

  // A rail joint under a wheel: a dull thump through the floor, a short bright
  // knock and a faint metal ring. `far`: the other end of the car (duller).
  function shotClack(sr, seed, far) {
    var r = rngOf(seed), n = Math.round(sr * 0.32), a = new Float32Array(n);
    var lb = new Biquad('lowpass', far ? 300 : 480, 1.1, sr), bb = new Biquad('bandpass', btw(r, 1300, 2000), 1.4, sr), ph = 0;
    var fm = [btw(r, 850, 950), btw(r, 2000, 2250), btw(r, 3300, 3600)], f0 = btw(r, 52, 64);
    for (var j = 0; j < n; j++) {
      var s = j / sr, w = r() * 2 - 1, v = 0;
      v += lb.run(w * Math.exp(-s / 0.025)) * 2.4;
      v += bb.run(w * Math.exp(-s / 0.005)) * (far ? 0.6 : 1.8);
      ph += TAU * f0 * (1 - 0.2 * s) / sr;
      v += Math.sin(ph) * Math.exp(-s / 0.04) * 0.3;
      for (var q = 0; q < 3; q++) v += Math.sin(TAU * fm[q] * s) * Math.exp(-s / (0.03 / (q + 1))) * (far ? 0.01 : 0.03);
      a[j] = v * onset(j, 12);
    }
    return fadeTail(fit(a, 0.9), sr, 20);
  }

  // Clock ticks: an escapement click ringing a few case modes.
  var TICKS = {
    wall: { f: [2300, 3900, 5600], tau: [0.006, 0.004, 0.003], amp: [1, 0.6, 0.3], body: [900, 0.01, 0.35], len: 0.12, tock: 0.86 },
    grand: { f: [1250, 2150, 3300], tau: [0.014, 0.009, 0.005], amp: [1, 0.55, 0.3], body: [430, 0.035, 0.6], len: 0.38, tock: 0.88 },
    pocket: { f: [4300, 6200, 8000], tau: [0.0018, 0.0013, 0.001], amp: [1, 0.5, 0.3], body: [2600, 0.002, 0.2], len: 0.03, tock: 0.95 }
  };
  function shotTick(sr, kind, tock, seed) {
    var D = TICKS[kind] || TICKS.wall, r = rngOf(seed), n = Math.round(sr * D.len), a = new Float32Array(n), m = tock ? D.tock : 1;
    var hb = new Biquad('highpass', 1500, 0.7, sr), bb = new Biquad('bandpass', D.body[0] * m, 3, sr);
    for (var j = 0; j < n; j++) {
      var s = j / sr, w = r() * 2 - 1, v = hb.run(w * Math.exp(-s / 0.00035)) * 0.9;
      for (var q = 0; q < 3; q++) v += Math.sin(TAU * D.f[q] * m * s) * Math.exp(-s / D.tau[q]) * D.amp[q];
      v += bb.run(w * Math.exp(-s / D.body[1])) * D.body[2] * 4;
      a[j] = v * onset(j, 3);
    }
    return fadeTail(fit(a, 0.9), sr, 3);
  }

  // Café clinks, each a few inharmonic modes (ceramic or glass), optionally a
  // run of them (a spoon stirring); `dist` darkens and softens.
  function shotClink(sr, kind, seed, o) {
    var r = rngOf(seed), D, hits = [];
    if (kind === 'glass') D = { f0: btw(r, 2400, 4200), ratios: [1, 2.73, 5.2], amps: [1, 0.5, 0.25], tau: btw(r, 0.15, 0.35), knock: 0.15 };
    else if (kind === 'spoon') D = { f0: btw(r, 3500, 5200), ratios: [1, 2.32, 4.25], amps: [1, 0.4, 0.2], tau: btw(r, 0.02, 0.04), knock: 0.1 };
    else if (kind === 'plate') D = { f0: btw(r, 900, 1500), ratios: [1, 2.32, 4.25, 6.63], amps: [1, 0.6, 0.4, 0.2], tau: btw(r, 0.06, 0.14), knock: 0.6 };
    else D = { f0: btw(r, 1800, 2800), ratios: [1, 2.32, 4.25, 6.63], amps: [1, 0.55, 0.35, 0.15], tau: btw(r, 0.04, 0.11), knock: 0.4 };
    if (kind === 'spoon') { var tt = 0; for (var k = 0; k < (o.n || 4); k++) { hits.push([tt, k % 2 ? 0.6 : 1]); tt += btw(r, 0.11, 0.18); } }
    else if (kind === 'plate') { hits.push([0, 1]); for (var p = 1 + Math.floor(r() * 3); p > 0; p--) hits.push([hits[hits.length - 1][0] + btw(r, 0.03, 0.09), btw(r, 0.3, 0.7)]); }
    else { hits.push([0, 1]); if (r() < 0.4) hits.push([btw(r, 0.06, 0.15), btw(r, 0.2, 0.45)]); }     // set down, a little bounce
    var last = hits[hits.length - 1][0], n = Math.round(sr * (last + D.tau * 6 + 0.02)), a = new Float32Array(n);
    var lpA = onePole(lerp(9000, 2500, o.dist || 0), sr), y = 0;
    hits.forEach(function (h) {
      var fs = D.ratios.map(function (q) { return D.f0 * q * btw(r, 0.98, 1.02); }), j0 = Math.round(h[0] * sr), kb = new Biquad('lowpass', 600, 0.8, sr);
      var jm = Math.min(n - j0, Math.round(sr * D.tau * 6));
      for (var j = 0; j < jm; j++) {
        var s = j / sr, v = 0;
        for (var q = 0; q < fs.length; q++) v += D.amps[q] * Math.sin(TAU * fs[q] * s) * Math.exp(-s * (q + 1) / D.tau);
        if (j > jm - 64) v *= (jm - j) / 64;
        if (s < 0.02) v += kb.run((r() * 2 - 1) * Math.exp(-s / 0.003)) * D.knock * 4;
        a[j0 + j] += v * onset(j, 4) * h[1];
      }
    });
    for (var i = 0; i < n; i++) { y += lpA * (a[i] - y); a[i] = y; }
    return fadeTail(fit(a, 0.9), sr, 8);
  }

  // The espresso steamer: hiss with a gurgle, fading in and out.
  function shotSteam(sr, seed, dur) {
    var r = rngOf(seed), n = Math.round(sr * dur), a = new Float32Array(n), bq = new Biquad('bandpass', btw(r, 3000, 4200), 0.8, sr), gb = new Biquad('bandpass', 700, 2, sr);
    var wob = btw(r, 5, 11), ph = r() * TAU;
    for (var j = 0; j < n; j++) {
      var s = j / sr, e = Math.min(1, s / 0.35, (dur - s) / 0.8), w = r() * 2 - 1;
      var gur = s < dur * 0.45 ? 0.5 + 0.5 * Math.sin(ph + TAU * wob * s) : 0.15;
      a[j] = (bq.run(w) * (0.7 + 0.3 * gur) + gb.run(w) * gur * 0.6 * (s < dur * 0.45 ? 1 : 0.2)) * e;
    }
    return fit(a, 0.9);
  }

  // A pop of sap (a resonant crack and a few embers ticking after it).
  function shotPop(sr, seed) {
    var r = rngOf(seed), n = Math.round(sr * btw(r, 0.15, 0.35)), a = new Float32Array(n);
    var bb = new Biquad('bandpass', btw(r, 350, 900), btw(r, 1.5, 3.5), sr), hb = new Biquad('highpass', 2500, 0.7, sr), tau = btw(r, 0.002, 0.006);
    for (var j = 0; j < n; j++) {
      var s = j / sr, w = (r() * 2 - 1) * Math.exp(-s / tau);
      a[j] = (bb.run(w) * 2.5 + hb.run(w) * 0.8) * onset(j, 6);
    }
    for (var k = 2 + Math.floor(r() * 5); k > 0; k--) {   // embers
      var j0 = Math.round(btw(r, 0.02, 0.9) * n), ta = btw(r, 0.0002, 0.0008), am = btw(r, 0.05, 0.25);
      for (var q = 0; j0 + q < n && q < ta * 8 * sr; q++) a[j0 + q] += (r() * 2 - 1) * Math.exp(-q / sr / ta) * am;
    }
    return fadeTail(fit(a, 0.9), sr, 10);
  }
  // A log settling: a soft low thump, a rustle of embers.
  function shotSettle(sr, seed) {
    var r = rngOf(seed), n = Math.round(sr * 1.1), a = new Float32Array(n), lb = new Biquad('lowpass', 240, 0.8, sr), ph = 0, f0 = btw(r, 85, 140);
    for (var j = 0; j < n; j++) {
      var s = j / sr, e = s < 0.04 ? s / 0.04 : Math.exp(-(s - 0.04) / 0.18);
      ph += TAU * f0 / sr;
      a[j] = (lb.run(r() * 2 - 1) * 2.2 * e + Math.sin(ph) * Math.exp(-s / 0.07) * 0.5) * onset(j, 30);
    }
    for (var k = 6 + Math.floor(r() * 10); k > 0; k--) {
      var j0 = Math.round(btw(r, 0.05, 0.85) * n), ta = btw(r, 0.0002, 0.0007), am = btw(r, 0.04, 0.2);
      for (var q = 0; j0 + q < n && q < ta * 8 * sr; q++) a[j0 + q] += (r() * 2 - 1) * Math.exp(-q / sr / ta) * am;
    }
    return fadeTail(fit(a, 0.9), sr, 30);
  }

  // A bird's song from the Model's notes: a sine (and a whisper of its
  // octave) gliding f0 → f1, with vibrato; the cooer is breathy and low.
  function shotSong(sr, ev) {
    var notes = ev.notes, end = 0, i;
    notes.forEach(function (q) { end = Math.max(end, q.at + q.dur); });
    var n = Math.round(sr * (end + 0.05)), a = new Float32Array(n), r = rngOf(ev.seed), coo = ev.sp === 'cooer';
    var nb = coo ? new Biquad('lowpass', 900, 0.7, sr) : null;
    notes.forEach(function (q) {
      var j0 = Math.round(q.at * sr), jn = Math.round(q.dur * sr), ph = 0, att = Math.round(sr * Math.min(0.015, q.dur * 0.25)), rel = Math.round(sr * Math.min(0.03, q.dur * 0.4));
      var vh = q.vibHz || 7, ratio = q.f1 / q.f0;
      for (var j = 0; j < jn && j0 + j < n; j++) {
        var x = j / jn, f = q.f0 * Math.pow(ratio, x * (2 - x)) * (1 + q.vib * Math.sin(TAU * vh * j / sr));
        ph += TAU * f / sr;
        var e = Math.min(onset(j, att), j > jn - rel ? 0.5 - 0.5 * Math.cos(Math.PI * (jn - j) / rel) : 1) * (0.85 + 0.15 * Math.sin(Math.PI * x));
        var v = Math.sin(ph) + (coo ? 0.25 : 0.1) * Math.sin(2 * ph) + (coo ? 0.08 * Math.sin(3 * ph) : 0);
        if (coo) v += nb.run(r() * 2 - 1) * 0.1;
        a[j0 + j] += v * e * q.amp;
      }
    });
    return fit(a, 0.9);
  }

  // A close thunder crack (stereo): a ragged run of snaps over ~0.5 s.
  function shotCrack(sr, seed) {
    var r = rngOf(seed), dur = btw(r, 0.5, 1.1), n = Math.round(sr * dur), L = new Float32Array(n), R = new Float32Array(n);
    var snaps = [], k;
    for (k = 3 + Math.floor(r() * 9); k > 0; k--) snaps.push([Math.pow(r(), 1.6) * dur * 0.6, btw(r, 0.3, 1), btw(r, 0.004, 0.04)]);
    var hl = new Biquad('highpass', 900, 0.7, sr), hr = new Biquad('highpass', 900, 0.7, sr), ll = new Biquad('lowpass', 5000, 0.7, sr), lr = new Biquad('lowpass', 5000, 0.7, sr);
    for (var j = 0; j < n; j++) {
      var s = j / sr, e = 0;
      for (k = 0; k < snaps.length; k++) { var x = s - snaps[k][0]; if (x >= 0) e += snaps[k][1] * Math.exp(-x / snaps[k][2]) * Math.min(1, x / 0.002); }
      e *= Math.min(1, (dur - s) / 0.15);
      L[j] = ll.run(hl.run((r() * 2 - 1) * e)); R[j] = lr.run(hr.run((r() * 2 - 1) * e));
    }
    var p = Math.max(peak(L), peak(R)) || 1;
    for (j = 0; j < n; j++) { L[j] *= 0.9 / p; R[j] *= 0.9 / p; }
    return [L, R];
  }

  // The reverb's impulse: stereo decaying noise, darker as it fades.
  function impulse(sr, secs, seed) {
    var r = rngOf(seed), n = Math.round(sr * secs), pre = Math.round(sr * 0.012), out = [];
    for (var c = 0; c < 2; c++) {
      var d = new Float32Array(n), lp = 0;
      for (var i = pre; i < n; i++) {
        var x = (i - pre) / (n - pre);
        lp += (0.62 - 0.52 * x) * ((r() * 2 - 1) - lp);
        d[i] = lp * Math.pow(1 - x, 2.4) * onset(i - pre, Math.round(sr * 0.004));
      }
      out.push(d);
    }
    return out;
  }

  // 16-bit PCM WAV (for offline listening checks).
  function encodeWAV(chans, sr) {
    var nc = chans.length, n = chans[0].length, bytes = n * nc * 2, buf = new ArrayBuffer(44 + bytes), v = new DataView(buf);
    function s4(off, s) { for (var j = 0; j < 4; j++) v.setUint8(off + j, s.charCodeAt(j)); }
    s4(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); s4(8, 'WAVE');
    s4(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nc, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * nc * 2, true); v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true);
    s4(36, 'data'); v.setUint32(40, bytes, true);
    for (var i = 0, o = 44; i < n; i++) for (var c = 0; c < nc; c++, o += 2) {
      var x = clamp(chans[c][i], -1, 1);
      v.setInt16(o, x < 0 ? Math.round(x * 0x8000) : Math.round(x * 0x7fff), true);
    }
    return buf;
  }

  // Texture recipes: kind → { sr: 'ctx' | 'low', len (s), render(sr, len, seed, M) }.
  var TEX = {
    drops: { sr: 'ctx', len: 9.37, render: function (sr, len, seed) { return texDrops(sr, len, seed, { rate: 22 }); } },
    dense: { sr: 'ctx', len: 7.91, render: function (sr, len, seed) { return texDrops(sr, len, seed, { rate: 260, dense: true, rms: 0.1 }); } },
    window: { sr: 'ctx', len: 10.13, render: function (sr, len, seed) { return texPatter(sr, len, seed, 'window'); } },
    roof: { sr: 'ctx', len: 10.13, render: function (sr, len, seed) { return texPatter(sr, len, seed, 'roof'); } },
    tent: { sr: 'ctx', len: 10.13, render: function (sr, len, seed) { return texPatter(sr, len, seed, 'tent'); } },
    brook: { sr: 'low', len: 17.9, render: function (sr, len, seed) { return texBubbles(sr, len, seed, { rate: 55, rmin: 1.2, rmax: 7, rms: 0.09 }); } },
    rush: { sr: 'low', len: 8.7, render: function (sr, len, seed) { return texBubbles(sr, len, seed, { rate: 380, rmin: 0.6, rmax: 3, spray: 0.15, rms: 0.1 }); } },
    crackle: { sr: 'ctx', len: 16.9, render: function (sr, len, seed) { return texCrackle(sr, len, seed); } },
    // the near crickets one per loop, loops of unrelated lengths: the trio never repeats as a whole
    cricketA: { sr: 'low', len: 6.1, render: function (sr, len, seed, M) { return texCrickets(sr, len, seed, { count: 1, amp: [1, 1], pan: -0.6, rms: 0.04 }, M); } },
    cricketB: { sr: 'low', len: 7.3, render: function (sr, len, seed, M) { return texCrickets(sr, len, seed, { count: 1, amp: [1, 1], pan: 0.1, rms: 0.03 }, M); } },
    cricketC: { sr: 'low', len: 8.9, render: function (sr, len, seed, M) { return texCrickets(sr, len, seed, { count: 1, amp: [1, 1], pan: 0.7, rms: 0.024, gaps: 0.15 }, M); } },
    cricketsFar: { sr: 'low', len: 11.3, render: function (sr, len, seed, M) { return texCrickets(sr, len, seed, { count: 7, amp: [0.25, 0.6], spread: 1, lp: 4200, gaps: 0.1, field: 0.05 }, M); } },
    babbleA: { sr: 'babble', len: 19.7, steps: function (sr, len, seed) { return babbleSteps(sr, len, seed, { talkers: 4 }); } },
    babbleB: { sr: 'babble', len: 23.3, steps: function (sr, len, seed) { return babbleSteps(sr, len, seed, { talkers: 5 }); } }
  };

  var DSP = {
    Biquad: Biquad, rng: rngOf, noise: noise, rms: rms, peak: peak, addGrain: addGrain, panGains: panGains,
    texDrops: texDrops, texPatter: texPatter, texBubbles: texBubbles, texCrackle: texCrackle, texCrickets: texCrickets, texBabble: texBabble, texSteps: texSteps, softPeaks: softPeaks,
    shotClack: shotClack, shotTick: shotTick, shotClink: shotClink, shotSteam: shotSteam, shotPop: shotPop, shotSettle: shotSettle,
    shotSong: shotSong, shotCrack: shotCrack, impulse: impulse, encodeWAV: encodeWAV, TEX: TEX, VOWELS: VOWELS
  };

  // =========================================================================
  // Engine — Web Audio. create(ctx, Model, { seed, sync }) → engine.
  // =========================================================================
  var LOW_SR = 22050, BABBLE_SR = 16000;
  var FADE_IN = 1.6;            // a layer turned on fades in over this (s)
  var FADE_OUT = 0.5;           // … and out
  var MAKEUP = 2.5;             // master volume 1 = +8 dB: a few quiet layers still reach a useful level (the limiter guards the top)

  // Hold a param's current value at t (dropping later automation).
  function hold(prm, t) {
    if (prm.cancelAndHoldAtTime) { try { prm.cancelAndHoldAtTime(t); return; } catch (e) {} }
    var v = prm.value;
    prm.cancelScheduledValues(t);
    prm.setValueAtTime(v, t);
  }
  function glide(prm, v, t, tc) { hold(prm, t); prm.setTargetAtTime(v, t, tc || 0.12); }

  function Engine(ctx, M, opts) {
    opts = opts || {};
    this.ctx = ctx; this.M = M; this.sync = !!opts.sync;
    this.seed = (opts.seed >>> 0) || ((Math.random() * 4294967296) >>> 0);
    this.r = rngOf(this.seed);
    this.res = {}; this.wait = {}; this.layers = {}; this.queue = []; this.qT = 0; this.dead = false;
    this.lookahead = 0.6;
    this.hasPan = typeof ctx.createStereoPanner === 'function';
    var lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.3;
    // after the limiter, a soft clipper for what slips past its attack (a close crack, a pop):
    // straight up to 0.75, then a tanh knee that never quite reaches 1
    var pre = ctx.createGain(), sh = ctx.createWaveShaper(), N = 4096, cv = new Float32Array(N);
    for (var i = 0; i < N; i++) {
      var x = (i / (N - 1) * 2 - 1) * 2, ax = Math.abs(x);
      cv[i] = (x < 0 ? -1 : 1) * (ax < 0.75 ? ax : 0.75 + 0.25 * Math.tanh((ax - 0.75) / 0.25));
    }
    pre.gain.value = 0.5; sh.curve = cv;
    lim.connect(pre); pre.connect(sh); sh.connect(ctx.destination);
    this.lim = lim; this.clip = sh;
    this.master = this.g(0.5, lim);
    this.trans = this.g(0, this.master);
    this.tmr = this.g(1, this.trans);
    this.bus = this.g(1, this.tmr);
    this.rev = null;
  }
  Engine.prototype.g = function (v, dst) { var n = this.ctx.createGain(); n.gain.value = v; if (dst) n.connect(dst); return n; };
  Engine.prototype.seedNext = function () { return (this.r() * 4294967296) >>> 0; };
  Engine.prototype.now = function () { return this.ctx.currentTime; };
  Engine.prototype.srFor = function (k) { return k === 'ctx' ? this.ctx.sampleRate : k === 'babble' ? BABBLE_SR : LOW_SR; };
  // Shared noise beds: white / pink at the context rate, brown at a low rate.
  Engine.prototype.noise = function (kind) {
    var key = 'n-' + kind;
    if (this.res[key]) return this.res[key];
    var sr = kind === 'brown' ? LOW_SR : this.ctx.sampleRate, len = kind === 'white' ? 10.7 : kind === 'pink' ? 11.3 : 12.3, n = Math.round(sr * len);
    var b = this.ctx.createBuffer(2, n, sr);
    for (var c = 0; c < 2; c++) b.getChannelData(c).set(noise(kind, n, sr, rngOf(this.seedNext())));
    return (this.res[key] = b);
  };
  Engine.prototype.buffer = function (chans, sr) {
    var b = this.ctx.createBuffer(chans.length, chans[0].length, sr);
    for (var c = 0; c < chans.length; c++) b.getChannelData(c).set(chans[c]);
    return b;
  };
  // A texture loop, rendered once per engine. cb(buffer) now (cached / sync),
  // else once its queued render steps have run (one step per timer turn, so a
  // preset that needs three textures doesn't freeze the tap that chose it).
  Engine.prototype.texture = function (kind, cb) {
    var E = this, key = 't-' + kind;
    if (E.res[key]) { cb(E.res[key]); return; }
    if (E.wait[key]) { E.wait[key].push(cb); return; }
    E.wait[key] = [cb];
    var T = TEX[kind], sr = E.srFor(T.sr), steps = texSteps(T, sr, (E.seed ^ E.M.seedOf(kind)) >>> 0, E.M);
    function done(chans) {
      E.res[key] = E.buffer(chans, sr);
      var w = E.wait[key] || [];
      delete E.wait[key];
      w.forEach(function (f) { f(E.res[key]); });
    }
    if (E.sync) { var out; for (var i = 0; i < steps.length; i++) out = steps[i](); done(out); return; }
    steps.forEach(function (st, k) {
      E.queue.push(function () { if (E.dead) return; var o = st(); if (k === steps.length - 1) done(o); });
    });
    E.pump();
  };
  Engine.prototype.pump = function () {
    var E = this;
    if (E.qT || !E.queue.length) return;
    E.qT = setTimeout(function () { E.qT = 0; var j = E.queue.shift(); if (j) j(); E.pump(); }, 0);
  };
  Engine.prototype.reverb = function () {
    if (this.rev) return this.rev;
    var c = this.ctx.createConvolver(), sr = this.ctx.sampleRate;
    c.normalize = true;
    c.buffer = this.buffer(impulse(sr, 2.2, this.seedNext()), sr);
    var ret = this.g(0.5, this.bus);
    c.connect(ret);
    return (this.rev = c);
  };
  Engine.prototype.setMaster = function (v, tc) { glide(this.master.gain, v * v * MAKEUP, this.now(), tc || 0.05); };
  Engine.prototype.transport = function (on, secs) {
    var t = this.now(), p = this.trans.gain;
    hold(p, t);
    p.linearRampToValueAtTime(on ? 1 : 0, t + (secs || 0.3));
  };
  // The timer's gain: plan = Model.fadePlan(sec at base + lead), base = context
  // time of timer second 0. A short ramp first, so changing it never jumps.
  Engine.prototype.timer = function (plan, base, lead) {
    var t = this.now(), p = this.tmr.gain, t1 = t + (lead || 0.5);
    hold(p, t);
    if (!plan) { p.linearRampToValueAtTime(1, t1); return; }
    p.linearRampToValueAtTime(plan[0][1], t1);
    for (var i = 1; i < plan.length; i++) {
      var at = Math.max(base + plan[i][0], t1);
      if (plan[i][2] === 'exp' && plan[i][1] > 0) p.exponentialRampToValueAtTime(plan[i][1], at);
      else p.setValueAtTime(plan[i][1], at);
    }
  };
  // Turn a layer on / off / retune it: st = { on, vol, vary }.
  Engine.prototype.set = function (id, st) {
    var L = this.layers[id];
    if (!st || !st.on) { if (L) { L.stop(); delete this.layers[id]; } return; }
    if (!L) { this.layers[id] = new Layer(this, id, st); return; }
    if (st.vol !== L.vol) L.setVol(st.vol);
    if (st.vary !== L.vary) L.setVary(st.vary);
  };
  Engine.prototype.apply = function (mix) {
    var E = this;
    E.M.IDS.forEach(function (id) { E.set(id, mix[id]); });
  };
  // Schedule events up to `until` (default: now + lookahead).
  Engine.prototype.tick = function (until) {
    var u = until != null ? until : this.now() + this.lookahead;
    for (var id in this.layers) if (Object.prototype.hasOwnProperty.call(this.layers, id)) this.layers[id].tick(u);
  };
  Engine.prototype.active = function () { return Object.keys(this.layers); };
  Engine.prototype.dispose = function () {
    this.dead = true;
    clearTimeout(this.qT); this.queue = [];
    for (var id in this.layers) if (Object.prototype.hasOwnProperty.call(this.layers, id)) this.layers[id].kill();
    this.layers = {};
    try { this.lim.disconnect(); this.clip.disconnect(); } catch (e) {}
    this.res = {};
  };

  // ---- a layer: its own output gain, nodes, sources and scheduled voices ----
  function Layer(E, id, st) {
    var ctx = E.ctx, t = ctx.currentTime + 0.03;
    this.E = E; this.ctx = ctx; this.id = id; this.def = DEFS[id];
    this.vol = st.vol; this.vary = st.vary; this.nodes = []; this.srcs = []; this.voices = []; this.dead = false;
    this.out = E.g(0); this.out.connect(E.bus); this.nodes.push(this.out);
    this.p = {};
    this.def.build(this, t);
    if (this.def.gen) {
      this.gen = E.M.GENS[this.def.gen](E.seedNext(), st.vary);
      this.t0 = t + 0.05; this.ev = this.gen.next();
    }
    this.out.gain.setValueAtTime(0, t);
    this.out.gain.linearRampToValueAtTime(this.level(), t + FADE_IN);
  }
  Layer.prototype.level = function () { return (this.def.trim || 1) * Math.pow(this.vol, 1.5); };
  Layer.prototype.setVol = function (v) { this.vol = v; glide(this.out.gain, this.level(), this.ctx.currentTime, 0.06); };
  Layer.prototype.setVary = function (v) {
    this.vary = v;
    if (this.gen) this.gen.vary = v;
    if (this.def.vary) this.def.vary(this, v, this.ctx.currentTime + 0.02);
  };
  Layer.prototype.tick = function (until) {
    if (!this.gen || this.dead) return;
    var now = this.ctx.currentTime, guard = 0;
    while (this.ev && this.t0 + this.ev.t < until && guard++ < 400) {
      var at = this.t0 + this.ev.t;
      if (at >= now - 0.02) this.def.play(this, this.ev, Math.max(at, now));
      this.ev = this.gen.next();
    }
  };
  Layer.prototype.stop = function () {
    var L = this, t = L.ctx.currentTime;
    if (L.dead) return;
    L.dead = true;
    glide(L.out.gain, 0, t, FADE_OUT / 4);
    L.srcs.concat(L.voices).forEach(function (s) { try { s.stop(t + FADE_OUT + 0.1); } catch (e) {} });
    if (L.E.sync) return;
    setTimeout(function () { L.kill(); }, (FADE_OUT + 0.4) * 1000);
  };
  Layer.prototype.kill = function () {
    this.dead = true;
    this.srcs.concat(this.voices).forEach(function (s) { try { s.stop(); } catch (e) {} });
    this.nodes.forEach(function (n) { try { n.disconnect(); } catch (e) {} });
    this.srcs = []; this.voices = []; this.nodes = [];
  };
  // -- builders --
  Layer.prototype.n = function (node) { this.nodes.push(node); return node; };
  Layer.prototype.gain = function (v) { return this.n(this.E.g(v)); };
  Layer.prototype.filt = function (type, f, q) {
    var b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return this.n(b);
  };
  Layer.prototype.chain = function () {
    for (var i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]);
    return arguments[arguments.length - 1];
  };
  // A looping source over a shared buffer, from a random point, at `rate`.
  Layer.prototype.loop = function (buf, t, rate) {
    var s = this.ctx.createBufferSource();
    s.buffer = buf; s.loop = true;
    if (rate) s.playbackRate.value = rate;
    s.start(t, this.E.r() * (buf.duration - 0.05));
    this.srcs.push(s); this.nodes.push(s);
    return s;
  };
  // Slow movement: a sum of sines at unrelated rates (≈ ±1). Returns its output.
  Layer.prototype.lfo = function (rates, amps, t) {
    var sum = this.gain(1), E = this.E;
    for (var i = 0; i < rates.length; i++) {
      var o = this.ctx.createOscillator(), g = this.gain(amps[i]);
      o.frequency.value = rates[i] * (0.9 + 0.2 * E.r());
      o.connect(g); g.connect(sum); o.start(t);
      this.srcs.push(o); this.nodes.push(o);
    }
    return sum;
  };
  // ctl → (× depth) → param; returns the depth node (its gain is the depth).
  Layer.prototype.mod = function (ctl, param, depth) { var d = this.gain(depth); ctl.connect(d); d.connect(param); return d; };
  Layer.prototype.pan = function (p) {
    if (!this.E.hasPan) return this.gain(1);
    var s = this.ctx.createStereoPanner(); s.pan.value = p; return this.n(s);
  };
  Layer.prototype.send = function (node, amt) { var s = this.gain(amt); node.connect(s); s.connect(this.E.reverb()); return s; };
  Layer.prototype.set = function (prm, v, t, tc) { glide(prm, v, t, tc || 0.25); };
  // A texture bed that fades in once it's rendered. Its level is g._v: set it
  // with L.lv(g, v, t) — before the texture is ready, that is where it ramps to.
  Layer.prototype.tex = function (kind, t, rate, level, dst) {
    var L = this, g = L.gain(0);
    g._v = level;
    g.connect(dst || L.out);
    L.E.texture(kind, function (buf) {
      if (L.dead) return;
      var at = Math.max(t, L.ctx.currentTime + 0.02), s = L.loop(buf, at, rate);
      s.connect(g);
      hold(g.gain, at);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(g._v, at + 0.8);
      g._live = at + 0.8;
    });
    return g;
  };
  Layer.prototype.lv = function (g, v, t) {
    g._v = v;
    if (g._live != null) glide(g.gain, v, Math.max(t, g._live), 0.25);
  };
  // A one-shot (mono or stereo arrays) through gain (and pan) into `dst`.
  Layer.prototype.shot = function (chans, sr, at, vel, pan, dst, rate) {
    var L = this, ctx = L.ctx, s = ctx.createBufferSource(), g = ctx.createGain(), p = null;
    s.buffer = chans.getChannelData ? chans : Array.isArray(chans) ? L.E.buffer(chans, sr) : L.E.buffer([chans], sr);
    if (rate) s.playbackRate.value = rate;
    g.gain.value = vel;
    s.connect(g);
    if (pan && L.E.hasPan) { p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(dst || L.out); }
    else g.connect(dst || L.out);
    L.voices.push(s);
    s.onended = function () {
      try { s.disconnect(); g.disconnect(); if (p) p.disconnect(); } catch (e) {}
      var i = L.voices.indexOf(s); if (i >= 0) L.voices.splice(i, 1);
    };
    s.start(at);
    return s;
  };
  // A filtered-noise voice with a gain curve: thunder rolls, waves.
  Layer.prototype.noiseVoice = function (kind, at, dur, filters, curve, peakGain, dst, pan, rate) {
    var L = this, ctx = L.ctx, buf = L.E.noise(kind), s = ctx.createBufferSource(), g = ctx.createGain(), nodes = [s, g], last = s;
    s.buffer = buf; s.loop = true;
    if (rate) s.playbackRate.value = rate;
    filters.forEach(function (f) {
      var b = ctx.createBiquadFilter(); b.type = f.type; b.Q.value = f.q || 0.707;
      b.frequency.setValueAtTime(f.f[0], at);
      for (var i = 1; i < f.f.length; i++) b.frequency.exponentialRampToValueAtTime(f.f[i][0], at + f.f[i][1]);
      last.connect(b); last = b; nodes.push(b);
    });
    var c = new Float32Array(curve.length);
    for (var i = 0; i < curve.length; i++) c[i] = curve[i] * peakGain;
    g.gain.value = 0;
    g.gain.setValueAtTime(0, at);
    g.gain.setValueCurveAtTime(c, at + 0.001, dur);
    last.connect(g);
    if (pan && L.E.hasPan) { var p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(dst || L.out); nodes.push(p); }
    else g.connect(dst || L.out);
    s.start(at, L.E.r() * (buf.duration - 0.1));
    s.stop(at + dur + 0.05);
    L.voices.push(s);
    s.onended = function () {
      nodes.forEach(function (n) { try { n.disconnect(); } catch (e) {} });
      var k = L.voices.indexOf(s); if (k >= 0) L.voices.splice(k, 1);
    };
    return s;
  };
  // A smooth envelope as a curve: rise over `a` of dur (sine), hold, fall (cosine).
  function curveARD(n, a, h) {
    var c = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var x = i / (n - 1);
      c[i] = x < a ? Math.sin(Math.PI / 2 * x / a) : x < a + h ? 1 : Math.pow(Math.cos(Math.PI / 2 * (x - a - h) / (1 - a - h)), 2);
    }
    c[0] = 0; c[n - 1] = 0;
    return c;
  }
  function curveExp(n, a, k) {         // quick rise over a, exponential-ish decay (k = how fast), lands on 0
    var c = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var x = i / (n - 1);
      c[i] = (x < a ? Math.sin(Math.PI / 2 * x / a) : Math.exp(-k * (x - a))) * Math.min(1, (1 - x) / 0.15);
    }
    c[0] = 0; c[n - 1] = 0;
    return c;
  }

  // =========================================================================
  // The layers. trim: the level at full volume (calibrated with offline
  // renders so that layers sit together). build(L, t) makes the graph;
  // vary(L, v, t) follows the variation control; gen + play(L, ev, at) for
  // scheduled events.
  // =========================================================================
  var DEFS = {
    drizzle: {
      trim: 0.78,
      build: function (L, t) {
        var E = L.E, v = L.vary;
        var bed = L.loop(E.noise('pink'), t), hp = L.filt('highpass', 450, 0.5), bp = L.filt('peaking', 3200, 0.7), lp = L.filt('lowpass', 7000, 0.5);
        bp.gain.value = 4;
        L.p.bed = L.gain(0.5); L.p.lp = lp;
        L.chain(bed, hp, bp, lp, L.p.bed, L.out);
        L.mod(L.lfo([0.043, 0.097, 0.21], [0.5, 0.3, 0.2], t), L.p.bed.gain, 0.08);
        L.p.d1 = L.tex('drops', t, 1, 1);
        L.p.d2 = L.tex('drops', t, 1.137, 0);
        DEFS.drizzle.vary(L, v, t, true);
      },
      vary: function (L, v, t) {
        L.set(L.p.bed.gain, lerp(0.22, 0.6, v), t);
        L.set(L.p.lp.frequency, lerp(5200, 9000, v), t);
        L.lv(L.p.d2, lerp(0, 0.9, v), t);
        L.lv(L.p.d1, lerp(0.75, 1, v), t);
      }
    },
    downpour: {
      trim: 0.62,
      build: function (L, t) {
        var E = L.E;
        var gust = L.lfo([0.051, 0.113, 0.23], [0.55, 0.3, 0.15], t);
        var body = L.loop(E.noise('pink'), t), blp = L.filt('lowpass', 1800, 0.5);
        L.p.body = L.gain(0.5);
        L.chain(body, blp, L.p.body, L.out);
        var hiss = L.loop(E.noise('white'), t, 0.93), hhp = L.filt('highpass', 2600, 0.6), hlp = L.filt('lowpass', 10500, 0.5);
        L.p.hiss = L.gain(0.18); L.p.hlp = hlp;
        L.chain(hiss, hhp, hlp, L.p.hiss, L.out);
        var low = L.loop(E.noise('brown'), t), llp = L.filt('lowpass', 320, 0.6);
        L.p.low = L.gain(0.5);
        L.chain(low, llp, L.p.low, L.out);
        L.p.dg = L.gain(1); L.p.dg.connect(L.out);
        L.p.g1 = L.mod(gust, L.p.body.gain, 0.1); L.p.g2 = L.mod(gust, L.p.hiss.gain, 0.04); L.p.g3 = L.mod(gust, hlp.frequency, 1400);
        L.tex('dense', t, 1, 0.7, L.p.dg);
        L.tex('dense', t, 1.21, 0.55, L.p.dg);
        L.tex('drops', t, 0.91, 0.5, L.p.dg);
        DEFS.downpour.vary(L, L.vary, t);
      },
      vary: function (L, v, t) {
        L.set(L.p.body.gain, lerp(0.35, 0.6, v), t);
        L.set(L.p.hiss.gain, lerp(0.1, 0.24, v), t);
        L.set(L.p.low.gain, lerp(0.3, 0.75, v), t);
        L.set(L.p.dg.gain, lerp(0.7, 1.1, v), t);
        L.set(L.p.g1.gain, lerp(0.04, 0.16, v), t);
        L.set(L.p.g2.gain, lerp(0.015, 0.06, v), t);
        L.set(L.p.hlp.frequency, lerp(8000, 11500, v), t);
      }
    },
    patter: {
      trim: 0.83,
      build: function (L, t) {
        var E = L.E;
        L.p.bed = L.gain(0.3); L.p.blp = L.filt('lowpass', 900, 0.6);
        L.chain(L.loop(E.noise('pink'), t, 0.97), L.p.blp, L.p.bed, L.out);
        L.mod(L.lfo([0.037, 0.09], [0.6, 0.4], t), L.p.bed.gain, 0.06);
        L.p.drum = L.gain(0); L.p.dbp = L.filt('bandpass', 190, 1.4);
        L.chain(L.loop(E.noise('brown'), t), L.p.dbp, L.p.drum, L.out);
        L.p.sv = {};
        DEFS.patter.vary(L, L.vary, t);
      },
      vary: function (L, v, t) {
        var P = L.p;
        Object.keys(P.sv).forEach(function (k) { if (k !== v) { L.set(P.sv[k].gain, 0, t, 0.3); } });
        if (!P.sv[v]) {
          P.sv[v] = L.gain(0); P.sv[v].connect(L.out);
          L.tex(v, t, 1, 1, P.sv[v]);
          L.tex(v, t, 0.894, 0.55, P.sv[v]);
        }
        L.set(P.sv[v].gain, { window: 1, roof: 0.92, tent: 1.05 }[v] || 1, t, 0.3);
        var bed = { window: [0.32, 900], roof: [0.22, 1500], tent: [0.34, 1000] }[v] || [0.3, 900];
        L.set(P.bed.gain, bed[0], t, 0.4); L.set(P.blp.frequency, bed[1], t, 0.4);
        L.set(P.drum.gain, v === 'roof' ? 0.55 : 0, t, 0.4);
      }
    },
    thunder: {
      trim: 1, gen: 'thunder',
      build: function (L, t) { L.p.send = L.send(L.out, 0.25); },
      play: function (L, ev, at) {
        var cut = lerp(1700, 420, ev.dist), env = L.E.M.thunderEnvelope(ev.seed, ev.dur, ev.dist, 256);
        L.noiseVoice('brown', at, ev.dur, [{ type: 'lowpass', f: [cut * 1.5, [cut * 0.5, ev.dur]], q: 0.6 }], env, ev.gain * 1.3, L.out, ev.pan, 1);
        L.noiseVoice('pink', at + 0.02, ev.dur * 0.8, [{ type: 'lowpass', f: [cut * 1.6, [cut * 0.5, ev.dur * 0.8]], q: 0.5 }], env, ev.gain * 0.4, L.out, -ev.pan * 0.5, 0.97);
        if (ev.crack > 0) L.shot(shotCrack(L.ctx.sampleRate, ev.seed ^ 0x5bd1), L.ctx.sampleRate, at, ev.crack * 0.55, ev.pan);
      }
    },
    wind: {
      trim: 1.15,
      build: function (L, t) {
        var E = L.E, P = L.p;
        P.gust = L.lfo([0.031, 0.067, 0.113, 0.19], [0.5, 0.3, 0.15, 0.08], t);
        P.bp = L.filt('bandpass', 500, 0.6); P.body = L.gain(0.5);
        L.chain(L.loop(E.noise('pink'), t), P.bp, P.body, L.out);
        P.mf = L.mod(P.gust, P.bp.frequency, 180); P.mg = L.mod(P.gust, P.body.gain, 0.2);
        P.low = L.gain(0.3);
        L.chain(L.loop(E.noise('brown'), t, 0.9), L.filt('lowpass', 170, 0.6), P.low, L.out);
        L.mod(P.gust, P.low.gain, 0.12);
        P.wh = [];
        [-0.55, 0.6].forEach(function (pn, i) {
          var g2 = L.lfo([0.041 + i * 0.013, 0.089 - i * 0.017, 0.157], [0.55, 0.3, 0.15], t);
          var bp = L.filt('bandpass', 900 + i * 250, 9), gg = L.gain(0.05), pp = L.pan(pn);
          L.chain(L.loop(E.noise('pink'), t, 1.05 + i * 0.07), bp, gg, pp, L.out);
          P.wh.push({ bp: bp, g: gg, mf: L.mod(g2, bp.frequency, 160), mg: L.mod(g2, gg.gain, 0.03) });
        });
        P.rus = L.gain(0.03);
        L.chain(L.loop(E.noise('white'), t, 0.95), L.filt('bandpass', 4800, 0.7), P.rus, L.out);
        P.mr = L.mod(P.gust, P.rus.gain, 0.025);
        DEFS.wind.vary(L, L.vary, t);
      },
      vary: function (L, s, t) {
        var P = L.p;
        L.set(P.bp.frequency, lerp(320, 900, s), t); L.set(P.mf.gain, lerp(90, 380, s), t);
        L.set(P.body.gain, lerp(0.35, 0.6, s), t); L.set(P.mg.gain, lerp(0.15, 0.4, s), t);
        L.set(P.low.gain, lerp(0.25, 0.5, s), t);
        P.wh.forEach(function (w, i) {
          L.set(w.bp.frequency, lerp(650, 1350, s) * (1 + i * 0.27), t); L.set(w.bp.Q, lerp(6, 14, s), t);
          L.set(w.g.gain, lerp(0.02, 0.12, s * s), t); L.set(w.mg.gain, lerp(0.015, 0.1, s * s), t); L.set(w.mf.gain, lerp(60, 260, s), t);
        });
        L.set(P.rus.gain, lerp(0.02, 0.07, s), t); L.set(P.mr.gain, lerp(0.018, 0.06, s), t);
      }
    },
    waves: {
      trim: 1.25, gen: 'waves',
      build: function (L, t) {
        var E = L.E, P = L.p;
        P.bed = L.gain(0.3); P.blp = L.filt('lowpass', 420, 0.6);
        L.chain(L.loop(E.noise('brown'), t, 0.95), P.blp, P.bed, L.out);
        L.mod(L.lfo([0.029, 0.071], [0.6, 0.4], t), P.bed.gain, 0.1);
        P.fizz = L.gain(1);
        var hp = L.filt('highpass', 2000, 0.6); P.fizz.connect(hp); hp.connect(L.out);
        DEFS.waves.vary(L, L.vary, t);
      },
      vary: function (L, v, t) { L.set(L.p.bed.gain, lerp(0.15, 0.45, v), t); L.set(L.p.blp.frequency, lerp(320, 600, v), t); },
      play: function (L, ev, at) {
        var s = ev.size, sw = ev.swell, w = ev.wash, tot = sw + w + 0.6, n = 200;
        // swell: rising, brightening
        var a1 = sw / tot, c1 = new Float32Array(n);
        for (var i = 0; i < n; i++) { var x = i / (n - 1); c1[i] = x < a1 ? Math.pow(x / a1, 1.6) : Math.exp(-(x - a1) * tot / 0.9); }
        c1[0] = 0; c1[n - 1] = 0;
        L.noiseVoice('pink', at, tot, [{ type: 'lowpass', f: [180, [lerp(700, 1800, s), sw], [300, tot]], q: 0.7 }], c1, lerp(0.35, 0.9, s), L.out, ev.pan, 0.96);
        L.noiseVoice('brown', at, tot, [{ type: 'lowpass', f: [200, [lerp(500, 900, s), sw], [200, tot]], q: 0.5 }], c1, lerp(0.5, 1.1, s), L.out, ev.pan * 0.5, 1);
        // the break
        var bd = Math.min(tot - sw, lerp(1.4, 3, s));
        L.noiseVoice('pink', at + sw - 0.1, bd, [{ type: 'highpass', f: [300, [500, bd]], q: 0.5 }, { type: 'lowpass', f: [lerp(3000, 9000, s), [1200, bd]], q: 0.5 }],
          curveExp(n, 0.08, 4), lerp(0.08, 0.85, s * s), L.out, ev.pan, 1.03);
        // the wash: hiss draining away, and foam fizz
        var wd = w + 0.4;
        L.noiseVoice('white', at + sw + 0.1, wd, [{ type: 'bandpass', f: [lerp(3500, 5000, s), [1600, wd]], q: 0.5 }], curveARD(n, 0.12, 0.2), lerp(0.05, 0.22, s), L.out, -ev.pan * 0.6, 1);
        var E = L.E;
        E.texture('dense', function (buf) {
          if (L.dead) return;
          var ctx = L.ctx, src = ctx.createBufferSource(), g = ctx.createGain(), c = curveARD(n, 0.1, 0.25), k = lerp(0.25, 0.7, s);
          for (var j = 0; j < n; j++) c[j] *= k;
          src.buffer = buf; src.playbackRate.value = 0.8 + E.r() * 0.3;
          g.gain.value = 0; g.gain.setValueAtTime(0, at + sw); g.gain.setValueCurveAtTime(c, at + sw + 0.01, wd);
          src.connect(g); g.connect(L.p.fizz);
          src.start(Math.max(at + sw, ctx.currentTime), E.r() * (buf.duration - 0.1)); src.stop(at + sw + wd + 0.1);
          L.voices.push(src);
          src.onended = function () { try { src.disconnect(); g.disconnect(); } catch (e) {} var q = L.voices.indexOf(src); if (q >= 0) L.voices.splice(q, 1); };
        });
      }
    },
    stream: {
      trim: 0.8,
      build: function (L, t) {
        var E = L.E, P = L.p;
        P.bed = L.gain(0.2); P.bbp = L.filt('bandpass', 900, 0.5);
        L.chain(L.loop(E.noise('pink'), t, 1.02), P.bbp, P.bed, L.out);
        L.mod(L.lfo([0.11, 0.23, 0.37], [0.5, 0.3, 0.2], t), P.bed.gain, 0.05);
        P.body = L.gain(0.2);
        L.chain(L.loop(E.noise('brown'), t), L.filt('lowpass', 300, 0.6), P.body, L.out);
        P.b1 = L.tex('brook', t, 1, 1); P.b2 = L.tex('brook', t, 0.887, 0.7);
        P.r1 = L.tex('rush', t, 1, 0); P.r2 = L.tex('rush', t, 1.13, 0);
        DEFS.stream.vary(L, L.vary, t);
      },
      vary: function (L, v, t) {
        var P = L.p;
        L.lv(P.b1, lerp(1, 0.75, v), t); L.lv(P.b2, lerp(0.6, 0.65, v), t);
        L.lv(P.r1, lerp(0, 1, v * v), t); L.lv(P.r2, lerp(0, 0.8, Math.max(0, v - 0.4) / 0.6), t);
        L.set(P.bed.gain, lerp(0.08, 0.5, v), t); L.set(P.bbp.frequency, lerp(1100, 700, v), t);
        L.set(P.body.gain, lerp(0.05, 0.45, v), t);
      }
    },
    birds: {
      trim: 0.8, gen: 'birds',
      build: function (L, t) {
        var E = L.E, P = L.p;
        P.air = L.gain(0.06);
        L.chain(L.loop(E.noise('pink'), t, 0.98), L.filt('bandpass', 4200, 0.6), P.air, L.out);
        L.mod(L.lfo([0.05, 0.13], [0.6, 0.4], t), P.air.gain, 0.03);
        P.chains = {};
        P.send = L.gain(1); L.send(P.send, 0.5);
      },
      play: function (L, ev, at) {
        var P = L.p, c = P.chains[ev.bird];
        if (!c) {                                         // each bird keeps its place in the forest
          var g = L.gain(lerp(1, 0.3, ev.dist)), lp = L.filt('lowpass', lerp(10000, 3500, ev.dist), 0.5), pn = L.pan(ev.pan), sd = L.gain(lerp(0.15, 0.7, ev.dist));
          L.chain(g, lp, pn, L.out); pn.connect(sd); sd.connect(P.send);
          c = P.chains[ev.bird] = g;
        }
        L.shot(shotSong(L.ctx.sampleRate, ev), L.ctx.sampleRate, at, ev.sp === 'cooer' ? 0.35 : 0.3, 0, c);
      }
    },
    crickets: {
      trim: 0.85,
      build: function (L, t) {
        var E = L.E, P = L.p;
        P.night = L.gain(0.08);
        L.chain(L.loop(E.noise('brown'), t, 0.9), L.filt('lowpass', 200, 0.6), P.night, L.out);
        P.near = ['cricketA', 'cricketB', 'cricketC'].map(function (k) { return L.tex(k, t, 1, 1); });
        P.far = L.tex('cricketsFar', t, 1, 0);
        DEFS.crickets.vary(L, L.vary, t);
      },
      vary: function (L, v, t) {
        L.lv(L.p.far, lerp(0.15, 1.1, v), t);
        L.p.near.forEach(function (g) { L.lv(g, lerp(1, 0.8, v), t); });
      }
    },
    fire: {
      trim: 1.3, gen: 'fire',
      build: function (L, t) {
        var E = L.E, P = L.p;
        P.flick = L.lfo([0.07, 0.41, 0.93, 1.7], [0.4, 0.3, 0.2, 0.1], t);
        P.rlp = L.filt('lowpass', 350, 0.8); P.roar = L.gain(0.25);
        L.chain(L.loop(E.noise('brown'), t), P.rlp, P.roar, L.out);
        P.mr = L.mod(P.flick, P.roar.gain, 0.08); L.mod(P.flick, P.rlp.frequency, 80);
        P.hiss = L.gain(0.03);
        L.chain(L.loop(E.noise('pink'), t, 1.04), L.filt('bandpass', 2600, 0.8), P.hiss, L.out);
        L.mod(P.flick, P.hiss.gain, 0.012);
        P.clp = L.filt('lowpass', 8500, 0.5); P.clp.connect(L.out);
        P.c1 = L.tex('crackle', t, 1, 1, P.clp); P.c2 = L.tex('crackle', t, 0.93, 0, P.clp);
        P.send = L.send(L.out, 0.1);
        DEFS.fire.vary(L, L.vary, t);
      },
      vary: function (L, v, t) {
        var P = L.p;
        L.set(P.rlp.frequency, lerp(260, 560, v), t); L.set(P.roar.gain, lerp(0.12, 0.4, v), t); L.set(P.mr.gain, lerp(0.04, 0.12, v), t);
        L.set(P.hiss.gain, lerp(0.015, 0.05, v), t);
        L.lv(P.c2, lerp(0.1, 0.85, v), t); L.lv(P.c1, lerp(0.8, 1, v), t);
      },
      play: function (L, ev, at) {
        var sr = L.ctx.sampleRate;
        if (ev.kind === 'settle') L.shot(shotSettle(sr, ev.seed), sr, at, 0.35 * ev.vel, ev.pan);
        else L.shot(shotPop(sr, ev.seed), sr, at, 0.36 * ev.vel * lerp(0.6, 1, L.vary), ev.pan);
      }
    },
    cafe: {
      trim: 1.12, gen: 'cafe',
      build: function (L, t) {
        var E = L.E, P = L.p;
        P.room = L.gain(0.1);
        L.chain(L.loop(E.noise('brown'), t, 0.92), L.filt('lowpass', 220, 0.6), P.room, L.out);
        P.vox = L.gain(1); P.vlp = L.filt('lowpass', 3200, 0.5);
        L.chain(P.vox, P.vlp, L.out);
        L.send(P.vlp, 0.4);
        P.a = L.tex('babbleA', t, 1, 0.8, P.vox); P.b = L.tex('babbleB', t, 1, 0, P.vox);
        P.ev = L.gain(1); P.ev.connect(L.out); L.send(P.ev, 0.35);
        DEFS.cafe.vary(L, L.vary, t);
      },
      vary: function (L, v, t) {
        var P = L.p;
        L.lv(P.a, lerp(0.55, 0.8, v), t); L.lv(P.b, lerp(0, 0.95, v), t);
        L.set(P.vox.gain, lerp(0.9, 1.15, v), t);
      },
      play: function (L, ev, at) {
        var sr = L.ctx.sampleRate;
        if (ev.kind === 'steam') { L.shot(shotSteam(LOW_SR, ev.seed, ev.dur), LOW_SR, at, 0.05 * ev.vel, ev.pan, L.p.ev); return; }
        var k = { cup: 0.14, glass: 0.1, spoon: 0.07, plate: 0.12 }[ev.kind];
        L.shot(shotClink(sr, ev.kind, ev.seed, { n: ev.n, dist: ev.dist }), sr, at, k * ev.vel * lerp(1, 0.45, ev.dist), ev.pan, L.p.ev);
      }
    },
    train: {
      trim: 1.4, gen: 'train',
      build: function (L, t) {
        var E = L.E, P = L.p;
        P.sway = L.lfo([0.33, 0.53, 0.071], [0.5, 0.3, 0.2], t);
        P.rlp = L.filt('lowpass', 140, 0.9); P.rum = L.gain(0.6);
        L.chain(L.loop(E.noise('brown'), t), L.gain(0.71), P.rlp, P.rum, L.out);     // two passes of the loop at
        L.chain(L.loop(E.noise('brown'), t, 0.87), L.gain(0.71), P.rlp);             // unrelated rates: no repeat
        L.mod(P.sway, P.rum.gain, 0.1);
        P.rbp = L.filt('bandpass', 700, 0.5); P.roll = L.gain(0.2);
        L.chain(L.loop(E.noise('pink'), t, 0.96), P.rbp, P.roll, L.out);
        L.mod(P.sway, P.roll.gain, 0.04);
        P.hbp = L.filt('bandpass', 3000, 0.9); P.hiss = L.gain(0.02);
        L.chain(L.loop(E.noise('white'), t), P.hbp, P.hiss, L.out);
        P.clk = L.gain(1); P.clk.connect(L.out);
        var sr = L.ctx.sampleRate;
        P.near = [0, 1, 2, 3].map(function () { return E.buffer([shotClack(sr, E.seedNext(), false)], sr); });
        P.far = [0, 1, 2].map(function () { return E.buffer([shotClack(sr, E.seedNext(), true)], sr); });
        DEFS.train.vary(L, L.vary, t);
      },
      vary: function (L, v, t) {
        var P = L.p;
        L.set(P.rlp.frequency, lerp(190, 300, v), t); L.set(P.rum.gain, lerp(0.24, 0.34, v), t);
        L.set(P.rbp.frequency, lerp(550, 950, v), t); L.set(P.roll.gain, lerp(0.26, 0.5, v), t);
        L.set(P.hiss.gain, lerp(0.008, 0.04, v * v), t);
      },
      play: function (L, ev, at) {
        var P = L.p, sr = L.ctx.sampleRate, set = ev.near ? P.near : P.far, i = Math.floor(L.E.r() * set.length);
        L.shot(set[i], sr, at, (ev.near ? 0.6 : 0.34) * ev.vel, ev.near ? -0.08 : 0.08, P.clk, ev.pitch);
      }
    },
    fan: {
      trim: 1.08,
      build: function (L, t) {
        var E = L.E, P = L.p, ctx = L.ctx;
        P.alp = L.filt('lowpass', 1200, 0.5); P.air = L.gain(0.5);
        L.chain(L.loop(E.noise('pink'), t), L.filt('highpass', 60, 0.6), P.alp, P.air, L.out);
        P.blade = ctx.createOscillator(); P.blade.frequency.value = 45; P.blade.start(t);
        L.srcs.push(P.blade); L.nodes.push(P.blade);
        P.am = L.gain(0.04); P.blade.connect(P.am); P.am.connect(P.air.gain);
        P.tone = ctx.createOscillator(); P.tone.type = 'triangle'; P.tone.frequency.value = 45; P.tone.start(t);
        L.srcs.push(P.tone); L.nodes.push(P.tone);
        P.tg = L.gain(0.01);
        L.chain(P.tone, L.filt('lowpass', 260, 0.7), P.tg, L.out);
        var hum = ctx.createOscillator(); hum.frequency.value = 110; hum.start(t);
        L.srcs.push(hum); L.nodes.push(hum);
        L.chain(hum, L.gain(0.004), L.out);
        P.low = L.gain(0.15);
        L.chain(L.loop(E.noise('brown'), t), L.filt('lowpass', 120, 0.6), P.low, L.out);
        L.mod(L.lfo([0.06, 0.13], [0.6, 0.4], t), P.air.gain, 0.02);
        DEFS.fan.vary(L, L.vary, t);
      },
      vary: function (L, s, t) {
        var P = L.p, bpf = 3 * lerp(600, 1500, s) / 60;
        L.set(P.blade.frequency, bpf, t, 0.6); L.set(P.tone.frequency, bpf, t, 0.6);
        L.set(P.alp.frequency, lerp(600, 2300, s), t, 0.5); L.set(P.air.gain, lerp(0.35, 0.75, s), t, 0.5);
        L.set(P.am.gain, lerp(0.025, 0.06, s), t); L.set(P.tg.gain, lerp(0.006, 0.02, s), t);
        L.set(P.low.gain, lerp(0.12, 0.25, s), t);
      }
    },
    noise: {
      trim: 1,
      build: function (L, t) { L.p.c = {}; DEFS.noise.vary(L, L.vary, t); },
      vary: function (L, v, t) {
        var P = L.p, trim = { white: 0.32, pink: 0.47, brown: 0.7 }[v] || 0.47;
        Object.keys(P.c).forEach(function (k) { if (k !== v) L.set(P.c[k].gain, 0, t, 0.35); });
        if (!P.c[v]) {
          P.c[v] = L.gain(0); P.c[v].connect(L.out);
          var b = L.E.noise(v);
          L.chain(L.loop(b, t), L.gain(0.72), P.c[v]);
          L.chain(L.loop(b, t, v === 'brown' ? 0.93 : 0.913), L.gain(0.72), P.c[v]);
        }
        L.set(P.c[v].gain, trim, t, 0.35);
      }
    },
    clock: {
      trim: 1, gen: 'clock',
      build: function (L, t) { L.p.shots = {}; L.p.dry = L.gain(1); L.p.dry.connect(L.out); L.p.send = L.send(L.p.dry, 0.15); DEFS.clock.vary(L, L.vary, t); },
      vary: function (L, v, t) { L.set(L.p.send.gain, v === 'grand' ? 0.4 : v === 'pocket' ? 0.05 : 0.15, t); },
      play: function (L, ev, at) {
        var P = L.p, sr = L.ctx.sampleRate, k = ev.kind + (ev.tock ? '-tock' : '-tick');
        if (!P.shots[k]) P.shots[k] = L.E.buffer([shotTick(sr, ev.kind, ev.tock, L.E.seedNext())], sr);
        var lvl = ev.kind === 'grand' ? 0.45 : ev.kind === 'pocket' ? 0.3 : 0.45;
        L.shot(P.shots[k], sr, at, lvl * ev.vel, ev.kind === 'pocket' ? 0.15 : -0.1, P.dry);
      }
    }
  };

  var Synth = {
    DSP: DSP, DEFS: DEFS,
    create: function (ctx, M, opts) { return new Engine(ctx, M, opts); },
    // Render `secs` of a mix offline (listening checks): Promise<AudioBuffer>.
    render: function (OAC, M, mix, o) {
      o = o || {};
      var sr = o.sr || 44100, ctx = new OAC(2, Math.round(sr * o.secs), sr), E = new Engine(ctx, M, { seed: o.seed || 1, sync: true });
      E.setMaster(o.master != null ? o.master : 1, 0.001);
      E.apply(mix);
      E.transport(true, 0.01);
      E.tick(o.secs);
      return ctx.startRendering();
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Synth;
  if (typeof window !== 'undefined') window.__AmbienceSynth = Synth;
})();
