/* Sound Meter for Cade.txt — an estimated sound level meter from the microphone.
 *
 * Pipeline: getUserMedia (echo cancellation, noise suppression and auto gain OFF, only after a
 * tap) → an AudioWorklet (ScriptProcessor fallback) running MeterCore below on every sample:
 *   • A and C weighting as IIR biquad cascades designed for the context's sample rate —
 *     the low-frequency poles by the bilinear transform (accurate there), the 12.2 kHz pole
 *     pair matched-z with a zero pair and a small pole shift fitted to the analog magnitude
 *     (plain bilinear is ~1 dB off at 10 kHz at 48 kHz; this stays within ~0.2 dB to 16 kHz),
 *     normalized to 0 dB at 1 kHz; Z is flat;
 *   • exponential time weighting per sample: Fast τ = 125 ms, Slow τ = 1 s;
 *   • per block: the energy sum (→ Leq), the peak |sample|, and the min / max of each
 *     time-weighted level, for A, C and Z at once — switching weighting never loses data.
 * Levels: dBFS = 10·log10(mean square) (0 dBFS = a full-scale square wave; a full-scale sine is
 * −3.01 dBFS); estimated dB SPL = dBFS + a calibration offset (default 110 dB, a typical phone
 * with voice processing off — approximate, not a certified meter).
 * Exposure guidance: 85 dB(A) for 8 h, the allowed time halving for every 3 dB more.
 *
 * Measuring pauses (and says so) while the panel is minimized or the tab is hidden; the mic is
 * released on Stop and on close. A session summary can be saved into the note as Markdown.
 * Device-only prefs in Cade.store 'cade-soundmeter' (weighting, time weighting, history window,
 * spectrum, calibration offset).
 *
 * The Model below is DOM-free and unit-tested by soundmeter.test.js. MeterCore is
 * self-contained on purpose: its source text is also the AudioWorklet's.
 */
(function () {
  'use strict';

  // =========================================================================
  // Pure model — no DOM, no Cade.
  // =========================================================================
  var Model = (function () {
    var F1 = 20.598997, F2 = 107.65265, F3 = 737.86223, F4 = 12194.217;   // IEC 61672-1 pole frequencies
    var FAST = 0.125, SLOW = 1.0;
    var DEFAULT_OFFSET = 110, MIN_OFFSET = 40, MAX_OFFSET = 160;
    var FLOOR = -150;                     // dB for digital silence
    var CRIT = 85, EXCH = 3, DAY = 8 * 3600;
    var W_NAMES = ['A', 'C', 'Z'], TW_NAMES = ['Fast', 'Slow'];
    var ZONES = [
      { id: 'quiet', name: 'Quiet', max: 50 },
      { id: 'normal', name: 'Normal', max: 70 },
      { id: 'loud', name: 'Loud', max: 85 },
      { id: 'harm', name: 'Harmful', max: Infinity },
    ];
    // Everyday sounds by level (rough, at typical listening distances).
    var REFS = [
      [0, 'The faintest sound a young ear can catch'],
      [10, 'Your own breathing, up close'],
      [20, 'Leaves stirring on a still evening'],
      [30, 'A whisper across the table'],
      [40, 'A quiet library or a bedroom at night'],
      [50, 'Light rain, a calm office'],
      [60, 'Conversation at arm’s length'],
      [70, 'A vacuum cleaner, a lively café'],
      [80, 'Traffic at the curb, a blender'],
      [90, 'A lawn mower, a subway platform'],
      [100, 'A motorbike passing, a power drill'],
      [110, 'A concert near the stage'],
      [120, 'A siren up close, a thunderclap overhead'],
      [130, 'Painful: a jackhammer at arm’s length'],
      [140, 'A jet engine nearby — instant damage'],
    ];

    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function log10(x) { return Math.log(x) / Math.LN10; }

    // ---- analog references (IEC 61672-1 closed forms) -----------------------------------
    function aWeightDb(f) {
      var f2 = f * f, r = (F4 * F4 * f2 * f2) / ((f2 + F1 * F1) * Math.sqrt((f2 + F2 * F2) * (f2 + F3 * F3)) * (f2 + F4 * F4));
      return 20 * log10(r) + 2.0;
    }
    function cWeightDb(f) {
      var f2 = f * f, r = (F4 * F4 * f2) / ((f2 + F1 * F1) * (f2 + F4 * F4));
      return 20 * log10(r) + 0.062;
    }

    // ---- digital design ---------------------------------------------------------------
    // A biquad is [b0, b1, b2, a1, a2] (a0 = 1).
    // s²/((s + wa)(s + wb)) by the bilinear transform: two first-order high-pass factors.
    function hpPair(fs, wa, wb) {
      var K = 2 * fs, ga = K / (K + wa), gb = K / (K + wb), pa = (K - wa) / (K + wa), pb = (K - wb) / (K + wb), g = ga * gb;
      return [g, -2 * g, g, -(pa + pb), pa * pb];
    }
    // ω4²/(s + ω4)²: a matched-z double pole (shifted by qs) with a double zero at −c, unity at DC.
    function hfPair(fs, c, qs) {
      var q = Math.exp(-2 * Math.PI * F4 * qs / fs), G = (1 - q) * (1 - q) / ((1 + c) * (1 + c));
      return [G, 2 * c * G, c * c * G, -2 * q, q * q];
    }
    function biquadMag(s, f, fs) {
      var w = 2 * Math.PI * f / fs, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
      var nr = s[0] + s[1] * c1 + s[2] * c2, ni = -(s[1] * s1 + s[2] * s2);
      var dr = 1 + s[3] * c1 + s[4] * c2, di = -(s[3] * s1 + s[4] * s2);
      return Math.sqrt((nr * nr + ni * ni) / (dr * dr + di * di));
    }
    function cascadeDb(secs, f, fs) {
      var m = 1;
      for (var i = 0; i < secs.length; i++) m *= biquadMag(secs[i], f, fs);
      return 20 * log10(m);
    }
    // Fit the high-frequency pair (c, qs) to the analog −20·log10(1 + (f/F4)²) from 500 Hz up.
    function fitHF(fs) {
      var fmax = Math.min(16000, 0.45 * fs), fr = [], f;
      for (f = 500; f <= fmax; f *= 1.04) fr.push(f);
      function err(c, qs) {
        var s = hfPair(fs, c, qs), e = 0;
        for (var i = 0; i < fr.length; i++) {
          var d = 20 * log10(biquadMag(s, fr[i], fs)) + 20 * log10(1 + (fr[i] / F4) * (fr[i] / F4));
          e += d * d * (fr[i] > 10500 ? 0.3 : 1);
        }
        return e;
      }
      var c = 0.1, qs = 1, step = 0.05, best = err(c, qs), dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var it = 0; it < 500 && step > 1e-6; it++) {
        var moved = false;
        for (var k = 0; k < 4; k++) {
          var nc = c + dirs[k][0] * step, nq = qs + dirs[k][1] * step;
          if (nc < 0 || nc > 0.95 || nq < 0.5 || nq > 2.5) continue;
          var e = err(nc, nq);
          if (e < best) { best = e; c = nc; qs = nq; moved = true; }
        }
        if (!moved) step /= 2;
      }
      return { c: c, qs: qs };
    }
    var designCache = {};
    // { A: [biquads], C: [biquads], fs } normalized to exactly 0 dB at 1 kHz.
    function design(fs) {
      if (!(fs > 1000)) fs = 48000;
      if (designCache[fs]) return designCache[fs];
      var w1 = 2 * Math.PI * F1, w2 = 2 * Math.PI * F2, w3 = 2 * Math.PI * F3, hf = fitHF(fs);
      var A = [hpPair(fs, w1, w1), hpPair(fs, w2, w3), hfPair(fs, hf.c, hf.qs)];
      var C = [hpPair(fs, w1, w1), hfPair(fs, hf.c, hf.qs)];
      [A, C].forEach(function (S) {
        var g = Math.pow(10, -cascadeDb(S, 1000, fs) / 20);
        S[0] = [S[0][0] * g, S[0][1] * g, S[0][2] * g, S[0][3], S[0][4]];
      });
      return (designCache[fs] = { fs: fs, A: A, C: C, hf: hf });
    }

    // ---- the DSP core (self-contained: also runs inside the AudioWorklet) ----------------
    function MeterCore(cfg) {
      var fs = cfg.fs, A = cfg.A || [], C = cfg.C || [];
      var kF = 1 - Math.exp(-1 / (0.125 * fs)), kS = 1 - Math.exp(-1 / (1.0 * fs));
      var zA = new Float64Array(A.length * 2 + 2), zC = new Float64Array(C.length * 2 + 2);
      var fast = [0, 0, 0], slow = [0, 0, 0], warm = cfg.warm | 0, cnt = 0;
      var n, sum, peak, hiF, loF, hiS, loS;
      function clear() {
        n = 0; sum = [0, 0, 0]; peak = [0, 0, 0];
        hiF = [0, 0, 0]; loF = [Infinity, Infinity, Infinity]; hiS = [0, 0, 0]; loS = [Infinity, Infinity, Infinity];
      }
      clear();
      function run(x, S, z) {   // transposed direct form II, cascaded
        for (var i = 0, j = 0; i < S.length; i++, j += 2) {
          var s = S[i], y = s[0] * x + z[j];
          z[j] = s[1] * x - s[3] * y + z[j + 1];
          z[j + 1] = s[2] * x - s[4] * y;
          x = y;
        }
        return x;
      }
      // A fresh start averages plainly (weight 1/count) until that is slower than the time
      // constant, so neither level ramps up from zero after a start or resume.
      function acc(w, v, measuring, ic) {
        var e = v * v;
        fast[w] += (e - fast[w]) * (kF > ic ? kF : ic);
        slow[w] += (e - slow[w]) * (kS > ic ? kS : ic);
        if (!measuring) return;
        sum[w] += e;
        var a = v < 0 ? -v : v;
        if (a > peak[w]) peak[w] = a;
        if (fast[w] > hiF[w]) hiF[w] = fast[w];
        if (fast[w] < loF[w]) loF[w] = fast[w];
        if (slow[w] > hiS[w]) hiS[w] = slow[w];
        if (slow[w] < loS[w]) loS[w] = slow[w];
      }
      this.process = function (buf, len) {
        len = len == null ? buf.length : len;
        for (var i = 0; i < len; i++) {
          var x = +buf[i] || 0, m = warm <= 0, ic = 1 / ++cnt;
          acc(0, run(x, A, zA), m, ic);
          acc(1, run(x, C, zC), m, ic);
          acc(2, x, m, ic);
          if (m) n++; else warm--;
        }
      };
      // The block so far (n = 0 while warming up), then start a new block.
      this.take = function () {
        var o = { n: n, warm: warm > 0, sum: sum, peak: peak, fast: fast.slice(), slow: slow.slice(), hiF: hiF, loF: loF, hiS: hiS, loS: loS };
        clear();
        return o;
      };
      // Skip the next k samples and restart the level averages (after a resume or a reset).
      this.rewarm = function (k) { warm = k | 0; cnt = 0; };
    }

    // ---- levels -----------------------------------------------------------------------------
    function msDb(ms) { return ms > 1e-15 ? 10 * log10(ms) : FLOOR; }       // mean square → dB
    function ampDb(a) { return a > 3e-8 ? 20 * log10(a) : FLOOR; }        // amplitude → dB
    function meanSquare(buf) {
      var s = 0, n = buf.length;
      for (var i = 0; i < n; i++) s += buf[i] * buf[i];
      return n ? s / n : 0;
    }
    function rms(buf) { return Math.sqrt(meanSquare(buf)); }
    function dbfs(buf) { return msDb(meanSquare(buf)); }
    function spl(db, offset) { return db <= FLOOR ? -Infinity : db + offset; }
    // Exponential time weighting of a block: mean square ms over dt seconds (exact for a steady block).
    function timeWeight(prev, ms, dt, tau) { var k = Math.exp(-dt / tau); return prev * k + ms * (1 - k); }
    // Energy average of [{ db, secs }] → dB.
    function leqOf(parts) {
      var e = 0, t = 0;
      parts.forEach(function (p) { if (p.secs > 0) { e += Math.pow(10, p.db / 10) * p.secs; t += p.secs; } });
      return t > 0 && e > 0 ? 10 * log10(e / t) : -Infinity;
    }

    // ---- exposure (85 dB for 8 h, halving per 3 dB — general guidance) --------------------
    function allowedSeconds(L) { return fin(L) ? DAY / Math.pow(2, (L - CRIT) / EXCH) : Infinity; }
    function dosePct(leq, secs) { return fin(leq) && secs > 0 ? 100 * secs / allowedSeconds(leq) : 0; }

    // ---- zones and references ---------------------------------------------------------------
    function zoneOf(L) {
      if (!fin(L)) return null;
      for (var i = 0; i < ZONES.length; i++) if (L < ZONES[i].max) return ZONES[i];
      return ZONES[ZONES.length - 1];
    }
    function refIndex(L) {
      if (!fin(L)) return -1;
      var best = 0;
      for (var i = 1; i < REFS.length; i++) if (Math.abs(REFS[i][0] - L) < Math.abs(REFS[best][0] - L)) best = i;
      return best;
    }

    // ---- session (aggregates kept for A, C, Z × Fast, Slow) ----------------------------------
    function newSession() {
      return {
        secs: 0, e: [0, 0, 0], peak: [0, 0, 0],
        hi: [[0, 0], [0, 0], [0, 0]], lo: [[Infinity, Infinity], [Infinity, Infinity], [Infinity, Infinity]],
        over: [[0, 0], [0, 0], [0, 0]], paused: 0, started: 0,
      };
    }
    function addBlock(S, b, fs, offset) {
      if (!b || !(b.n > 0) || !(fs > 0)) return 0;
      var dt = b.n / fs, thr = Math.pow(10, (CRIT - offset) / 10);
      S.secs += dt;
      for (var w = 0; w < 3; w++) {
        S.e[w] += b.sum[w] / fs;
        if (b.peak[w] > S.peak[w]) S.peak[w] = b.peak[w];
        if (b.hiF[w] > S.hi[w][0]) S.hi[w][0] = b.hiF[w];
        if (b.hiS[w] > S.hi[w][1]) S.hi[w][1] = b.hiS[w];
        if (b.loF[w] < S.lo[w][0]) S.lo[w][0] = b.loF[w];
        if (b.loS[w] < S.lo[w][1]) S.lo[w][1] = b.loS[w];
        if (b.fast[w] >= thr) S.over[w][0] += dt;
        if (b.slow[w] >= thr) S.over[w][1] += dt;
      }
      return dt;
    }
    function stats(S, w, tw, offset) {
      if (!S || !(S.secs > 0)) return { secs: S ? S.secs : 0, leq: -Infinity, max: -Infinity, min: -Infinity, peak: -Infinity, over: 0, dose: 0, leqA: -Infinity };
      var leqA = spl(msDb(S.e[0] / S.secs), offset);
      return {
        secs: S.secs,
        leq: spl(msDb(S.e[w] / S.secs), offset),
        max: spl(msDb(S.hi[w][tw]), offset),
        min: S.lo[w][tw] < Infinity ? spl(msDb(S.lo[w][tw]), offset) : -Infinity,
        peak: spl(ampDb(S.peak[w]), offset),
        over: S.over[w][tw],
        leqA: leqA,
        dose: dosePct(leqA, S.secs),
      };
    }

    // ---- spectrum: ⅓-octave bands from an AnalyserNode's dB bins ------------------------
    function bands(fs, fftSize, fmin, fmax) {
      var nb = fftSize / 2, df = fs / fftSize, out = [];
      fmin = fmin || 25; fmax = Math.min(fmax || 20000, fs / 2);
      for (var n = -16; n <= 13; n++) {
        var fc = 1000 * Math.pow(10, n / 10), lo = fc * Math.pow(10, -0.05), hi = fc * Math.pow(10, 0.05);
        if (fc < fmin * 0.99 || hi > fmax) continue;
        var k0 = Math.max(1, Math.ceil(lo / df)), k1 = Math.min(nb - 1, Math.ceil(hi / df) - 1);
        if (k1 < k0) k0 = k1 = clamp(Math.round(fc / df), 1, nb - 1);
        out.push({ fc: fc, lo: lo, hi: hi, k0: k0, k1: k1 });
      }
      return out;
    }
    var BLACKMAN_POW = 0.42 * 0.42 + 0.5 * 0.5 / 2 + 0.08 * 0.08 / 2;   // mean of w² for the analyser's window
    // getFloatFrequencyData gives 20·log10(|X[k]|) with X = (1/N)·FFT(x·w): band mean square =
    // 2·Σ|X[k]|² / mean(w²). Returns dBFS per band.
    function bandLevels(db, bs, winPow) {
      winPow = winPow || BLACKMAN_POW;
      return bs.map(function (b) {
        var p = 0;
        for (var k = b.k0; k <= b.k1; k++) { var v = db[k]; if (fin(v)) p += Math.pow(10, v / 10); }
        return msDb(2 * p / winPow);
      });
    }
    var NOMINAL = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000];
    // The usual name of a ⅓-octave band (31.5, 1k, 12.5k…), else the rounded frequency.
    function freqLabel(f) {
      for (var i = 0; i < NOMINAL.length; i++) if (Math.abs(f / NOMINAL[i] - 1) < 0.03) { f = NOMINAL[i]; break; }
      return f >= 1000 ? String(+(f / 1000).toFixed(2)) + 'k' : String(Math.round(f * 10) / 10);
    }

    // ---- formatting ----------------------------------------------------------------------------
    function fmtDb(L, d) {
      if (!fin(L)) return '–';
      return (L < 0 ? '−' : '') + Math.abs(L).toFixed(d == null ? 1 : d);
    }
    function fmtClock(secs) {
      secs = Math.max(0, Math.floor((secs || 0) + 1e-6));
      var h = Math.floor(secs / 3600), m = Math.floor(secs / 60) % 60, s = secs % 60;
      return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }
    function fmtSpan(secs) {
      if (!fin(secs)) return 'no limit';
      if (secs >= 48 * 3600) return 'more than a day';
      if (secs < 60) return 'under a minute';
      var m = Math.round(secs / 60);
      if (m < 60) return 'about ' + m + ' min';
      var h = Math.floor(m / 60), mm = m % 60;
      mm = Math.round(mm / 15) * 15;
      if (mm === 60) { h++; mm = 0; }
      return 'about ' + h + ' h' + (mm ? ' ' + mm + ' min' : '');
    }
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function fmtWhen(d) {
      var h = d.getHours(), m = d.getMinutes();
      return MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() + ', ' + ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h < 12 ? 'AM' : 'PM');
    }
    function unitOf(w) { return 'dB(' + W_NAMES[w] + ')'; }
    // A Markdown session summary for the note.
    function summary(S, o) {
      var w = o.w, tw = o.tw, off = o.offset, st = stats(S, w, tw, off), u = unitOf(w);
      var pct = st.secs > 0 ? Math.round(100 * st.over / st.secs) : 0;
      var lines = [
        '### Sound level — ' + fmtWhen(o.when || new Date()),
        '- Duration: ' + fmtClock(st.secs) + (S.paused >= 1 ? ' (paused ' + fmtClock(S.paused) + ')' : ''),
        '- Leq (average): ' + fmtDb(st.leq) + ' ' + u,
        '- Max: ' + fmtDb(st.max) + ' ' + u + (isFinite(st.min) ? ', min ' + fmtDb(st.min) + ' ' + u : '') + ' (' + TW_NAMES[tw] + ')',
        '- Peak: ' + fmtDb(st.peak) + ' ' + u,
        '- Time over 85 dB: ' + fmtClock(st.over) + ' (' + pct + '%)',
        '- Daily exposure: ' + (st.dose < 1 && st.dose > 0 ? '<1' : Math.round(st.dose)) + '% of 85 dB(A) for 8 h (Leq ' + fmtDb(st.leqA) + ' dB(A))',
        '- _Estimated with a phone or computer microphone (calibration offset ' + off.toFixed(1) + ' dB) — not a certified measurement._',
      ];
      return lines.join('\n');
    }

    // ---- prefs ----------------------------------------------------------------------------------
    function normPrefs(o) {
      var p = { w: 0, tw: 0, win: 60, spec: false, off: DEFAULT_OFFSET };
      if (!o || typeof o !== 'object') return p;
      if (o.w === 0 || o.w === 1 || o.w === 2) p.w = o.w;
      if (o.tw === 0 || o.tw === 1) p.tw = o.tw;
      if (o.win === 60 || o.win === 300) p.win = o.win;
      if (typeof o.spec === 'boolean') p.spec = o.spec;
      if (fin(o.off)) p.off = Math.round(clamp(o.off, MIN_OFFSET, MAX_OFFSET) * 10) / 10;
      return p;
    }

    // ---- history ring (10 per second; per weighting and time weighting, dBFS) -------------------
    function History(cap) {
      this.cap = cap; this.n = 0;
      this.v = [];
      for (var i = 0; i < 6; i++) { var a = new Float32Array(cap); a.fill(NaN); this.v.push(a); }
    }
    History.prototype.push = function (fast, slow) {
      var i = this.n % this.cap;
      for (var w = 0; w < 3; w++) { this.v[w * 2][i] = fast ? msDb(fast[w]) : NaN; this.v[w * 2 + 1][i] = slow ? msDb(slow[w]) : NaN; }
      this.n++;
    };
    History.prototype.gap = function () { this.push(null, null); };
    // The value `age` steps back from the newest (0 = newest), NaN when unknown.
    History.prototype.at = function (w, tw, age) {
      if (age < 0 || age >= this.n || age >= this.cap) return NaN;
      return this.v[w * 2 + tw][(this.n - 1 - age) % this.cap];
    };
    History.prototype.clear = function () { this.n = 0; for (var i = 0; i < 6; i++) this.v[i].fill(NaN); };

    return {
      F1: F1, F2: F2, F3: F3, F4: F4, FAST: FAST, SLOW: SLOW, DEFAULT_OFFSET: DEFAULT_OFFSET, MIN_OFFSET: MIN_OFFSET, MAX_OFFSET: MAX_OFFSET,
      FLOOR: FLOOR, CRIT: CRIT, ZONES: ZONES, REFS: REFS, W_NAMES: W_NAMES, TW_NAMES: TW_NAMES, BLACKMAN_POW: BLACKMAN_POW,
      aWeightDb: aWeightDb, cWeightDb: cWeightDb, hpPair: hpPair, hfPair: hfPair, biquadMag: biquadMag, cascadeDb: cascadeDb, fitHF: fitHF, design: design,
      MeterCore: MeterCore, msDb: msDb, ampDb: ampDb, meanSquare: meanSquare, rms: rms, dbfs: dbfs, spl: spl, timeWeight: timeWeight, leqOf: leqOf,
      allowedSeconds: allowedSeconds, dosePct: dosePct, zoneOf: zoneOf, refIndex: refIndex,
      newSession: newSession, addBlock: addBlock, stats: stats, bands: bands, bandLevels: bandLevels, freqLabel: freqLabel,
      fmtDb: fmtDb, fmtClock: fmtClock, fmtSpan: fmtSpan, fmtWhen: fmtWhen, unitOf: unitOf, summary: summary, normPrefs: normPrefs, History: History,
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // =========================================================================
  // Panel UI
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('soundmeter.css');

  var NAME = 'Sound Meter', PANEL_ID = 'soundmeter-panel', TITLE = '🔉 Sound Meter', KEY = 'cade-soundmeter';
  var HIST_CAP = 3000, HIST_DT = 0.1, BLOCK = 1024, WARM = 0.5, FFT = 8192;
  var SCALE_LO = 20, SCALE_HI = 120;
  var GEAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3.9a7.5 7.5 0 0 0-2.6-1.5L14 2.6h-4l-.5 2.4A7.5 7.5 0 0 0 6.9 6.5l-2.3-.9-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-.9a7.5 7.5 0 0 0 2.6 1.5l.5 2.4h4l.5-2.4a7.5 7.5 0 0 0 2.6-1.5l2.3.9 2-3.4-2-1.5Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  var W_OPTS = [[0, 'A', 'A-weighted: follows how loud sounds seem (the usual choice)'], [1, 'C', 'C-weighted: keeps more of the bass (music, machinery)'], [2, 'Z', 'Z: flat, unweighted']];
  var TW_OPTS = [[0, 'Fast', 'Fast: 125 ms time weighting'], [1, 'Slow', 'Slow: 1 s time weighting, steadier']];
  var WIN_OPTS = [[60, '60 s'], [300, '5 min']];

  var prefs = null, P = null, saveT = 0;
  // The session outlives the panel while the page is open (close keeps the numbers; Reset clears).
  var sess = null, hist = null;

  // ---- small utils ----------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function asleep() { return !P || document.hidden || isMin(); }
  function hasData() { return !!(sess && sess.secs > 0); }

  function loadPrefs() {
    var o = null;
    try { o = JSON.parse(Cade.store.get(KEY) || 'null'); } catch (e) {}
    prefs = Model.normPrefs(o);
  }
  function writePrefs() { clearTimeout(saveT); saveT = 0; try { Cade.store.set(KEY, JSON.stringify(prefs)); } catch (e) {} }
  function savePrefs() { clearTimeout(saveT); saveT = setTimeout(writePrefs, 400); }
  function flushPrefs() { if (saveT) writePrefs(); }

  function readColors() {
    var cs = getComputedStyle(P.el);
    function v(n, d) { var x = cs.getPropertyValue(n).trim(); return x || d; }
    P.col = {
      text: v('--text', '#1c1917'), muted: v('--text-muted', '#78716c'), faint: v('--text-faint', '#a8a29e'), border: v('--border', '#e2e0dc'),
      surface: v('--surface', '#ffffff'), accent: v('--accent', '#0f9598'),
      quiet: v('--ws-blue-fg', '#0284c7'), normal: v('--ws-green-fg', '#16a34a'), loud: v('--ws-amber-fg', '#b45309'), harm: v('--error', '#dc2626'),
      dark: document.documentElement.getAttribute('data-theme') === 'dark',
    };
  }
  function rgba(c, a) {
    var m, r = 0, g = 0, b = 0;
    c = String(c || '').trim();
    if ((m = /^#([0-9a-f]{3})$/i.exec(c))) { r = parseInt(m[1][0] + m[1][0], 16); g = parseInt(m[1][1] + m[1][1], 16); b = parseInt(m[1][2] + m[1][2], 16); }
    else if ((m = /^#([0-9a-f]{6})/i.exec(c))) { r = parseInt(m[1].slice(0, 2), 16); g = parseInt(m[1].slice(2, 4), 16); b = parseInt(m[1].slice(4, 6), 16); }
    else if ((m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(c))) { r = +m[1]; g = +m[2]; b = +m[3]; }
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function zoneColor(L) { var z = Model.zoneOf(L); return z ? P.col[z.id] : P.col.faint; }

  // =========================================================================
  // Audio engine
  // =========================================================================
  var workletSrc = null;
  function workletURL() {
    if (!workletSrc) {
      workletSrc = 'var MeterCore = ' + Model.MeterCore.toString() + ';\n' +
        'class CadeSndMeter extends AudioWorkletProcessor {\n' +
        '  constructor(o) { super(); var p = o.processorOptions; this.core = new MeterCore(p); this.block = p.block || 1024; this.acc = 0; var self = this;\n' +
        '    this.port.onmessage = function (e) { if (e.data && e.data.warm) self.core.rewarm(e.data.warm); }; }\n' +
        '  process(inputs) { var ch = inputs[0] && inputs[0][0]; if (ch) { this.core.process(ch, ch.length); this.acc += ch.length;\n' +
        '    if (this.acc >= this.block) { this.acc = 0; this.port.postMessage(this.core.take()); } } return true; }\n' +
        '}\n' +
        'registerProcessor("cade-snd-meter", CadeSndMeter);\n';
    }
    return URL.createObjectURL(new Blob([workletSrc], { type: 'application/javascript' }));
  }
  function buildMeterNode(ctx) {
    var d = Model.design(ctx.sampleRate), opts = { fs: ctx.sampleRate, A: d.A, C: d.C, warm: Math.round(WARM * ctx.sampleRate), block: BLOCK };
    function scriptNode() {
      var core = new Model.MeterCore(opts), sp = ctx.createScriptProcessor(BLOCK, 1, 1);
      sp.onaudioprocess = function (e) { var ch = e.inputBuffer.getChannelData(0); core.process(ch, ch.length); onBlock(core.take()); };
      sp.__rewarm = function (k) { core.rewarm(k); };
      return sp;
    }
    if (ctx.audioWorklet && window.AudioWorkletNode && !window.__cadeSndNoWorklet) {
      var url = workletURL();
      return ctx.audioWorklet.addModule(url).then(function () {
        try { URL.revokeObjectURL(url); } catch (e) {}
        var n = new AudioWorkletNode(ctx, 'cade-snd-meter', {
          numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit', channelInterpretation: 'speakers', processorOptions: opts,
        });
        n.port.onmessage = function (e) { onBlock(e.data); };
        n.__rewarm = function (k) { n.port.postMessage({ warm: k }); };
        n.__kind = 'worklet';
        return n;
      }, function () { try { URL.revokeObjectURL(url); } catch (e) {} var s = scriptNode(); s.__kind = 'script'; return s; });
    }
    var s = scriptNode(); s.__kind = 'script';
    return Promise.resolve(s);
  }

  function setState(st, msg) {
    if (!P) return;
    P.st = st; P.msg = msg || '';
    P.root.setAttribute('data-st', st);
    renderControls();
    renderStatus();
    renderHero(true);
  }
  // Start (or continue) measuring — called from a tap.
  function start() {
    if (!P || P.st === 'starting' || P.st === 'run') return;
    var md = navigator.mediaDevices, AC = window.AudioContext || window.webkitAudioContext;
    if (window.isSecureContext === false) { setState('error', 'The microphone needs a secure page — open Cade.txt over https.'); return; }
    if (!md || !md.getUserMedia || !AC) { setState('error', 'This browser can’t use the microphone here.'); return; }
    var ctx;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (x) { setState('error', 'Audio isn’t available in this browser.'); return; } }
    try { var r = ctx.resume(); if (r && r.catch) r.catch(function () {}); } catch (e) {}
    var tok = P.tok = (P.tok || 0) + 1;
    P.ctx = ctx;
    setState('starting');
    md.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 1 } }, video: false }).then(function (stream) {
      if (!P || tok !== P.tok) { stopTracks(stream); throw { quiet: true }; }
      P.stream = stream;
      var tr = stream.getAudioTracks()[0];
      P.track = tr;
      var s = {};
      try { s = tr.getSettings ? tr.getSettings() : {}; } catch (e) {}
      P.proc = { ec: s.echoCancellation, ns: s.noiseSuppression, agc: s.autoGainControl, label: tr.label || '' };
      tr.onended = function () { if (P && P.track === tr) { teardown(); setState('error', 'The microphone stopped (unplugged or turned off).'); } };
      P.src = ctx.createMediaStreamSource(stream);
      return buildMeterNode(ctx);
    }).then(function (node) {
      if (!P || tok !== P.tok) { try { node.disconnect(); } catch (e) {} throw { quiet: true }; }
      P.node = node;
      P.mute = ctx.createGain(); P.mute.gain.value = 0;
      P.src.connect(node); node.connect(P.mute); P.mute.connect(ctx.destination);
      P.fs = ctx.sampleRate;
      if (!sess) sess = Model.newSession();
      if (!sess.started) sess.started = Date.now();
      if (hist.n) hist.gap();
      P.histT = 0;
      P.last = null;
      ctx.onstatechange = onCtxState;
      setupAnalyser();
      setState('run');
      if (asleep()) pause(document.hidden ? 'hidden' : 'min');
      wakeAcquire();
      loop();
    }).catch(function (err) {
      if (!P || tok !== P.tok || (err && err.quiet)) return;
      teardown();
      var n = err && err.name;
      setState('error',
        n === 'NotAllowedError' || n === 'SecurityError' ? 'Microphone access was declined. Allow it for this site in the browser’s settings, then try again.'
          : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'No microphone found.'
            : n === 'NotReadableError' ? 'The microphone is busy in another app.'
              : 'The microphone didn’t start.');
    });
  }
  function stopTracks(s) { try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
  // Release everything audio (the session's numbers stay).
  function teardown() {
    if (!P) return;
    P.tok = (P.tok || 0) + 1;
    if (P.raf) { cancelAnimationFrame(P.raf); P.raf = 0; }
    if (P.node) { try { P.node.disconnect(); } catch (e) {} if (P.node.port) P.node.port.onmessage = null; if (P.node.onaudioprocess) P.node.onaudioprocess = null; }
    if (P.src) try { P.src.disconnect(); } catch (e) {}
    if (P.an) try { P.an.disconnect(); } catch (e) {}
    if (P.track) P.track.onended = null;
    if (P.stream) stopTracks(P.stream);
    if (P.ctx) { P.ctx.onstatechange = null; try { var r = P.ctx.close(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
    P.node = P.src = P.an = P.mute = P.track = P.stream = P.ctx = null;
    P.bins = null; P.paused = '';
    wakeRelease();
  }
  function stop() {
    if (!P) return;
    teardown();
    setState(hasData() ? 'stopped' : 'idle');
    drawAll();
  }
  function reset() {
    sess = Model.newSession();
    if (P && P.st === 'run') sess.started = Date.now();
    hist.clear();
    P.histT = 0; P.histDirty = true;
    if (P.node && P.node.__rewarm) P.node.__rewarm(Math.round(0.05 * P.fs));
    if (P.st === 'stopped') setState('idle');
    renderNumbers(true);
    drawAll();
    toast('Session reset', 'info', 1200);
  }
  // Pause while hidden or minimized: suspend the audio (the mic stays open until Stop / close).
  function pause(why) {
    if (!P || P.st !== 'run' || P.paused) return;
    P.paused = why; P.pausedAt = Date.now();
    if (P.ctx) { try { var r = P.ctx.suspend(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
    if (P.track) P.track.enabled = false;
    if (P.raf) { cancelAnimationFrame(P.raf); P.raf = 0; }
    hist.gap();
    wakeRelease();
    renderStatus();
    if (P.el.__dockChip) P.el.__dockChip.textContent = TITLE + ' · paused';
  }
  function resume() {
    if (!P || !P.paused || asleep()) return;
    var why = P.paused, gone = (Date.now() - P.pausedAt) / 1000;
    P.paused = '';
    if (sess) sess.paused += gone;
    if (P.track) P.track.enabled = true;
    if (P.node && P.node.__rewarm) P.node.__rewarm(Math.round(WARM * P.fs));
    var ctx = P.ctx;
    if (ctx) {
      try {
        var r = ctx.resume();
        if (r && r.then) r.then(function () { if (P && P.ctx === ctx && ctx.state !== 'running') setState('run', 'blocked'); }, function () { if (P && P.ctx === ctx) setState('run', 'blocked'); });
      } catch (e) {}
    }
    P.note = 'paused ' + (gone < 1 ? 'briefly' : Model.fmtClock(gone)) + ' while ' + (why === 'min' ? 'minimized' : 'hidden') + ' — not counted';
    P.noteT = now();
    wakeAcquire();
    renderStatus();
    loop();
  }
  function onCtxState() {
    if (!P || !P.ctx) return;
    if (P.st === 'run' && !P.paused && P.ctx.state !== 'running') { P.msg = 'blocked'; renderStatus(); renderControls(); }
    else if (P.ctx.state === 'running' && P.msg === 'blocked') { P.msg = ''; renderStatus(); renderControls(); }
  }
  function kick() {   // a tap after the system suspended audio (iOS interruptions)
    if (!P || !P.ctx) return;
    try { var r = P.ctx.resume(); if (r && r.then) r.then(function () { if (P) { P.msg = ''; renderStatus(); renderControls(); } }); } catch (e) {}
  }
  function setupAnalyser() {
    if (!P || !P.ctx || !P.src) return;
    if (prefs.spec && !P.an) {
      var an = P.ctx.createAnalyser();
      an.fftSize = FFT; an.smoothingTimeConstant = 0.55;
      P.src.connect(an);
      P.an = an; P.bins = new Float32Array(an.frequencyBinCount);
      P.bands = Model.bands(P.ctx.sampleRate, FFT, 31.5, 20000);
    } else if (!prefs.spec && P.an) {
      try { P.src.disconnect(P.an); } catch (e) {}
      P.an = null; P.bins = null;
    }
  }

  // One block from the meter (~47 a second).
  function onBlock(b) {
    if (!P || P.st !== 'run' || P.paused || !b) return;
    P.last = b;
    P.fresh = true;
    if (b.n > 0 && sess) {
      Model.addBlock(sess, b, P.fs, prefs.off);
      P.histT += b.n / P.fs;
      while (P.histT >= HIST_DT) { P.histT -= HIST_DT; hist.push(b.fast, b.slow); P.histDirty = true; }
    }
  }

  // =========================================================================
  // Rendering
  // =========================================================================
  function loop() { if (P && !P.raf && P.st === 'run' && !P.paused && !asleep()) P.raf = requestAnimationFrame(frame); }
  function frame() {
    if (!P) return;
    P.raf = 0;
    if (P.st !== 'run' || P.paused || asleep()) return;
    var t = now();
    if (P.fresh) { P.fresh = false; renderMeter(); }
    if (t - P.numT >= 250) { P.numT = t; renderNumbers(false); renderHero(false); }
    if (P.histDirty && t - P.graphT >= 100) { P.histDirty = false; P.graphT = t; drawGraph(); }
    if (P.an && t - P.specT >= 33) { P.specT = t; drawSpectrum(); }
    if (P.note && t - P.noteT > 6000) { P.note = ''; renderStatus(); }
    loop();
  }
  function cur() {   // the current time-weighted level, dB SPL
    var b = P.last;
    if (!b) return -Infinity;
    return Model.spl(Model.msDb((prefs.tw ? b.slow : b.fast)[prefs.w]), prefs.off);
  }
  function pct(L) { return Math.max(0, Math.min(100, (L - SCALE_LO) / (SCALE_HI - SCALE_LO) * 100)); }
  // The bar marker moves every frame; the numbers only a few times a second.
  function renderMeter() {
    var L = cur(), p = isFinite(L) ? pct(L) : 0;
    P.mark.style.transform = 'translateX(' + (p / 100 * P.scaleW).toFixed(1) + 'px)';
    P.mark.hidden = !isFinite(L);
  }
  function setText(el, s) { if (el && el.textContent !== s) el.textContent = s; }
  function renderHero(force) {
    var L = P.st === 'run' ? cur() : NaN, live = P.st === 'run' && isFinite(L);
    var z = live ? Model.zoneOf(L) : null, zid = z ? z.id : '';
    if (force || zid !== P.zid) { P.zid = zid; P.hero.setAttribute('data-z', zid); setText(P.zone, z ? z.name : ''); P.zone.hidden = !z; }
    setText(P.lbl, ['A-weighted', 'C-weighted', 'Z (flat)'][prefs.w] + ' · ' + Model.TW_NAMES[prefs.tw]);
    setText(P.unit, Model.unitOf(prefs.w));
    if (live) {
      setText(P.num, Model.fmtDb(L));
      P.num.classList.remove('empty');
      var ri = Model.refIndex(L);
      setText(P.like, 'About like ' + lc(Model.REFS[ri][1]));
      if (ri !== P.refI) { P.refI = ri; markRef(); }
    } else {
      setText(P.num, '–');
      P.num.classList.add('empty');
      setText(P.like, P.st === 'run' ? (P.last ? 'No signal — the microphone is silent' : 'Listening…') : P.st === 'starting' ? 'Asking for the microphone…' : P.st === 'stopped' ? 'Stopped — Continue adds to this session' : P.st === 'error' ? '' : 'Tap Start to measure');
      if (P.refI !== -1) { P.refI = -1; markRef(); }
    }
  }
  function lc(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function renderNumbers(force) {
    var st = Model.stats(sess, prefs.w, prefs.tw, prefs.off), u = Model.unitOf(prefs.w);
    setText(P.st_min, !isFinite(st.min) && hasData() ? 'silent' : Model.fmtDb(st.min)); setText(P.st_leq, Model.fmtDb(st.leq)); setText(P.st_max, Model.fmtDb(st.max)); setText(P.st_peak, Model.fmtDb(st.peak));
    [].forEach.call(P.root.querySelectorAll('.snd-u'), function (e) { setText(e, u); });
    setText(P.timer, Model.fmtClock(st.secs));
    // the session max on the bar
    if (isFinite(st.max)) { P.maxTick.hidden = false; P.maxTick.style.left = pct(st.max).toFixed(2) + '%'; } else P.maxTick.hidden = true;
    // exposure (always A-weighted)
    var LA = P.last && P.st === 'run' ? Model.spl(Model.msDb((prefs.tw ? P.last.slow : P.last.fast)[0]), prefs.off) : NaN;
    var at = isFinite(LA) ? (LA < 70 ? 'At ' + Model.fmtDb(LA, 0) + ' dB(A) there’s no practical daily limit.' : 'At ' + Model.fmtDb(LA, 0) + ' dB(A): ' + Model.fmtSpan(Model.allowedSeconds(LA)) + ' a day.') : 'Start measuring to see how long this level is OK each day.';
    setText(P.expAt, at);
    var dose = st.dose;
    setText(P.expDose, hasData() ? (dose > 0 && dose < 1 ? '<1' : String(Math.round(dose))) + '%' : '–');
    P.expBar.style.width = Math.min(100, dose).toFixed(1) + '%';
    P.expBar.className = 'snd-dose-f' + (dose >= 100 ? ' over' : dose >= 50 ? ' mid' : '');
    setText(P.expOver, hasData() ? Model.fmtClock(st.over) : '–');
    var dis = !hasData();
    if (force || P.dis !== dis) { P.dis = dis; [].forEach.call(P.root.querySelectorAll('[data-need="data"]'), function (b) { b.disabled = dis; }); }
  }
  function markRef() {
    [].forEach.call(P.refs.querySelectorAll('li'), function (li, i) { li.classList.toggle('on', i === P.refI); });
  }
  function renderControls() {
    var st = P.st, run = st === 'run' || st === 'starting';
    P.go.innerHTML = run ? '◼ Stop' : hasData() ? '▶ Continue' : '▶ Start';
    P.go.classList.toggle('primary', !run);
    P.go.setAttribute('aria-pressed', String(run));
    P.go.title = run ? 'Stop measuring and release the microphone' : 'Measure with the microphone (tap to allow)';
    P.kick.hidden = !(st === 'run' && P.msg === 'blocked');
    [].forEach.call(P.root.querySelectorAll('[data-act="w"]'), function (b) { var on = +b.getAttribute('data-v') === prefs.w; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    [].forEach.call(P.root.querySelectorAll('[data-act="tw"]'), function (b) { var on = +b.getAttribute('data-v') === prefs.tw; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    [].forEach.call(P.root.querySelectorAll('[data-act="win"]'), function (b) { var on = +b.getAttribute('data-v') === prefs.win; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    P.specBtn.classList.toggle('on', prefs.spec); P.specBtn.setAttribute('aria-pressed', String(prefs.spec));
    P.specWrap.hidden = !prefs.spec;
    renderNumbers(true);
  }
  function renderStatus() {
    var st = P.st, h;
    if (st === 'run' && P.paused) h = '<span class="snd-dot paused"></span><b>Paused</b> — ' + (P.paused === 'min' ? 'the panel is minimized' : 'the tab is hidden');
    else if (st === 'run' && P.msg === 'blocked') h = '<span class="snd-dot paused"></span><b>Audio paused by the system</b> — tap Resume';
    else if (st === 'run') h = '<span class="snd-dot on"></span><b>Measuring</b>' + (P.note ? ' · ' + esc(P.note) : '');
    else if (st === 'starting') h = '<span class="snd-dot"></span>Starting the microphone…';
    else if (st === 'stopped') h = '<span class="snd-dot"></span>Stopped · the microphone is off' + (P.msg ? ' · ' + esc(P.msg) : '');
    else if (st === 'error') h = '<span class="snd-dot err"></span><span class="snd-err">' + esc(P.msg) + '</span>';
    else h = '<span class="snd-dot"></span>The microphone is used only while measuring; audio never leaves this device.';
    if (h !== P.statusH) { P.statusH = h; P.status.innerHTML = h; }
  }

  // ---- canvases ----
  function sizeCanvas(cv) {
    var w = Math.max(1, cv.clientWidth), h = Math.max(1, cv.clientHeight), dpr = Math.min(3, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c: c, w: w, h: h };
  }
  function txt(c, s, x, y, color, align, base) {
    c.font = '600 9px ' + (P.font || 'system-ui, sans-serif');
    c.fillStyle = color; c.textAlign = align || 'left'; c.textBaseline = base || 'middle';
    c.fillText(s, x, y);
  }
  function drawGraph() {
    if (!P || !P.graph.clientWidth) return;
    var g = sizeCanvas(P.graph), c = g.c, w = g.w, h = g.h, C = P.col, lo = 20, hi = 110, padL = 24, padB = 14, pw = w - padL - 2, ph = h - padB - 4;
    function y(L) { return 4 + ph * (1 - (Math.max(lo, Math.min(hi, L)) - lo) / (hi - lo)); }
    c.clearRect(0, 0, w, h);
    // zone bands
    [[lo, 50, 'quiet'], [50, 70, 'normal'], [70, 85, 'loud'], [85, hi, 'harm']].forEach(function (z) {
      c.fillStyle = rgba(C[z[2]], C.dark ? 0.1 : 0.07); c.fillRect(padL, y(z[1]), pw, y(z[0]) - y(z[1]));
    });
    // grid + labels
    c.strokeStyle = rgba(C.muted, 0.18); c.lineWidth = 1;
    [40, 60, 80, 100].forEach(function (L) { c.beginPath(); c.moveTo(padL, Math.round(y(L)) + 0.5); c.lineTo(w - 2, Math.round(y(L)) + 0.5); c.stroke(); if (L !== 80) txt(c, String(L), padL - 4, y(L), C.muted, 'right'); });
    c.setLineDash([3, 3]); c.strokeStyle = rgba(C.harm, 0.6);
    c.beginPath(); c.moveTo(padL, Math.round(y(85)) + 0.5); c.lineTo(w - 2, Math.round(y(85)) + 0.5); c.stroke(); c.setLineDash([]);
    txt(c, '85', padL - 4, y(85), C.harm, 'right');
    var win = prefs.win, steps = Math.round(win / HIST_DT);
    for (var s = 0, ds = win >= 120 ? 60 : 15; s <= win; s += ds) { var x = padL + pw * (1 - s / win); txt(c, s ? '\u2212' + (win >= 120 ? (s / 60) + ' min' : s + ' s') : 'now', x, h - 6, C.faint, s ? (s === win ? 'left' : 'center') : 'right'); }
    // the level line (per pixel column: the loudest value in it)
    var cols = Math.max(1, Math.floor(pw)), per = steps / cols, started = false, k, a;
    c.lineWidth = 1.5; c.strokeStyle = C.text; c.lineJoin = 'round';
    c.beginPath();
    for (k = 0; k < cols; k++) {
      var a0 = Math.floor((cols - 1 - k) * per), a1 = Math.max(a0, Math.floor((cols - k) * per) - 1), m = -Infinity;
      for (a = a0; a <= a1; a++) { var v = hist.at(prefs.w, prefs.tw, a); if (v === v && v > m) m = v; }
      if (!isFinite(m)) { started = false; continue; }
      var L = m + prefs.off, px = padL + k + 0.5, py = y(L);
      if (!started) { c.moveTo(px, py); started = true; } else c.lineTo(px, py);
    }
    c.stroke();
    if (!hist.n) txt(c, 'The last ' + (win >= 120 ? '5 minutes' : '60 seconds') + ' will scroll here', padL + pw / 2, 4 + ph / 2, C.faint, 'center');
  }
  function drawSpectrum() {
    if (!P || !prefs.spec || !P.spec.clientWidth) return;
    var g = sizeCanvas(P.spec), c = g.c, w = g.w, h = g.h, C = P.col, lo = 0, hi = 100, padL = 24, padB = 14, pw = w - padL - 2, ph = h - padB - 4;
    function y(L) { return 4 + ph * (1 - (Math.max(lo, Math.min(hi, L)) - lo) / (hi - lo)); }
    c.clearRect(0, 0, w, h);
    c.strokeStyle = rgba(C.muted, 0.18); c.lineWidth = 1;
    [20, 40, 60, 80].forEach(function (L) { c.beginPath(); c.moveTo(padL, Math.round(y(L)) + 0.5); c.lineTo(w - 2, Math.round(y(L)) + 0.5); c.stroke(); txt(c, String(L), padL - 4, y(L), C.muted, 'right'); });
    var bs = P.bands || Model.bands(48000, FFT, 31.5, 20000), n = bs.length, bw = pw / n, lv = null;
    if (P.an && P.bins) { P.an.getFloatFrequencyData(P.bins); lv = Model.bandLevels(P.bins, bs); }
    for (var i = 0; i < n; i++) {
      var x = padL + i * bw;
      if (lv) {
        var L = Model.spl(lv[i], prefs.off);
        if (isFinite(L) && L > lo) {
          c.fillStyle = rgba(zoneColor(L), C.dark ? 0.55 : 0.45);
          c.fillRect(x + 1, y(L), Math.max(1, bw - 2), y(lo) - y(L));
        }
      }
      var fc = bs[i].fc;
      if ([63, 250, 1000, 4000, 16000].some(function (f) { return Math.abs(fc / f - 1) < 0.03; })) txt(c, Model.freqLabel(fc), x + bw / 2, h - 6, C.faint, i === n - 1 ? 'right' : 'center');
    }
    if (!lv) txt(c, 'Bands appear while measuring', padL + pw / 2, 4 + ph / 2, C.faint, 'center');
  }
  function drawAll() { if (!P || asleep()) return; P.scaleW = P.scale.clientWidth; renderMeter(); drawGraph(); if (prefs.spec) drawSpectrum(); }

  // =========================================================================
  // Save to note, calibration
  // =========================================================================
  function saveToNote() {
    if (!hasData()) { toast('Measure first — nothing to save yet', 'info', 1600); return; }
    var ed = Cade.editor;
    if (!ed) { toast('No note is open', 'error', 1800); return; }
    if (ed.state.readOnly) { toast('This note is read-only', 'error', 1800); return; }
    var md = Model.summary(sess, { w: prefs.w, tw: prefs.tw, offset: prefs.off, when: new Date() });
    var at = ed.state.selection.main.to, line = ed.state.doc.lineAt(at), ins = md + '\n';
    if (at > line.from) ins = '\n\n' + ins;
    else if (line.number > 1 && ed.state.doc.line(line.number - 1).text.trim()) ins = '\n' + ins;
    ed.dispatch({ changes: { from: at, insert: ins }, selection: { anchor: at + ins.length }, scrollIntoView: true, userEvent: 'input' });
    toast('Session summary saved into the note', 'success', 1800);
  }
  function setOffset(v) {
    prefs.off = Math.round(Math.max(Model.MIN_OFFSET, Math.min(Model.MAX_OFFSET, v)) * 10) / 10;
    savePrefs();
    if (!P.sheet.hidden) { var o = P.sheet.querySelector('.snd-off'); if (o) o.textContent = prefs.off.toFixed(1); }
    renderMeter(); renderHero(false); renderNumbers(true); drawGraph(); if (prefs.spec) drawSpectrum();
  }
  function matchRef() {
    var inp = P.sheet.querySelector('.snd-refin'), v = parseFloat(String(inp && inp.value || '').replace(',', '.'));
    if (!isFinite(v) || v < 0 || v > 160) { toast('Type the level your reference meter shows, e.g. 65', 'error', 2000); return; }
    var b = P.last;
    if (P.st !== 'run' || !b) { toast('Start measuring first, next to the reference meter', 'error', 2000); return; }
    var dbfs = Model.msDb(b.slow[prefs.w]);
    if (dbfs <= Model.FLOOR) { toast('No signal from the microphone', 'error', 1800); return; }
    setOffset(v - dbfs);
    toast('Calibrated: offset ' + prefs.off.toFixed(1) + ' dB', 'success', 1800);
  }

  // ---- settings sheet ----
  function renderSheet() {
    var pr = P.proc, procTxt = !pr ? 'Shown once the microphone starts.' :
      (pr.ec === false && pr.ns === false && pr.agc === false) ? 'Off, as requested — levels are honest.' :
        (pr.ec === undefined && pr.ns === undefined && pr.agc === undefined) ? 'Requested off (this browser doesn’t report it).' :
          'Still on in this browser (' + [pr.ec ? 'echo cancellation' : '', pr.ns ? 'noise suppression' : '', pr.agc ? 'auto gain' : ''].filter(Boolean).join(', ') + ') — readings may be off.';
    P.sheet.innerHTML =
      '<div class="snd-sh-head"><b>Calibration</b><button type="button" class="snd-btn quiet icon" data-act="sheet-close" title="Close (Esc)" aria-label="Close">✕</button></div>' +
      '<div class="snd-sgrp"><span class="snd-lbl">Offset · dB SPL at 0 dBFS</span><div class="snd-step">' +
      '<button type="button" class="snd-btn" data-act="off" data-v="-1" aria-label="Lower by 1 dB">−1</button><button type="button" class="snd-btn" data-act="off" data-v="-0.5" aria-label="Lower by 0.5 dB">−½</button>' +
      '<b class="snd-off">' + prefs.off.toFixed(1) + '</b>' +
      '<button type="button" class="snd-btn" data-act="off" data-v="0.5" aria-label="Raise by 0.5 dB">+½</button><button type="button" class="snd-btn" data-act="off" data-v="1" aria-label="Raise by 1 dB">+1</button></div></div>' +
      '<div class="snd-sgrp"><span class="snd-lbl">Match a reference meter</span><div class="snd-match">' +
      '<input class="snd-refin" type="number" inputmode="decimal" min="0" max="160" step="0.1" placeholder="e.g. 65.0" aria-label="Reference level in dB">' +
      '<button type="button" class="snd-btn" data-act="match">Set</button>' +
      '<button type="button" class="snd-btn quiet" data-act="off-reset"' + (prefs.off === Model.DEFAULT_OFFSET ? ' disabled' : '') + '>Default (' + Model.DEFAULT_OFFSET + ')</button></div>' +
      '<p class="snd-help">Hold the phone beside a sound level meter in a steady sound, both on the same weighting and Slow, then type what the meter shows.</p></div>' +
      '<div class="snd-sgrp"><span class="snd-lbl">Voice processing</span><p class="snd-help">' + esc(procTxt) + (P.fs ? ' Sample rate ' + (P.fs / 1000) + ' kHz.' : '') + '</p></div>' +
      '<p class="snd-help"><b>Estimates only.</b> A phone or laptop microphone isn’t a certified sound level meter: expect a few dB of error even after calibrating, more without, and very loud sounds may clip. Exposure figures are general guidance, not medical or legal advice.</p>';
  }
  function openSheet() {
    if (!P.sheet.hidden) { closeSheet(); return; }
    renderSheet();
    P.sheet.hidden = false; P.scrim.hidden = false; P.gear.classList.add('on');
    document.addEventListener('keydown', onSheetKey, true);
    var f = P.sheet.querySelector('.snd-refin');
    if (f && !(window.matchMedia && matchMedia('(pointer: coarse)').matches)) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  // While the sheet is open, Escape closes it wherever the focus is.
  function onSheetKey(e) {
    if (e.key !== 'Escape' || !P || P.sheet.hidden || isMin()) return;
    e.preventDefault(); e.stopPropagation();
    closeSheet();
  }
  function closeSheet() {
    if (P.sheet.hidden) return;
    document.removeEventListener('keydown', onSheetKey, true);
    P.sheet.hidden = true; P.scrim.hidden = true; P.sheet.innerHTML = ''; P.gear.classList.remove('on');
    try { P.gear.focus({ preventScroll: true }); } catch (e) {}
  }

  // ---- wake lock while measuring ----
  function wakeAcquire() {
    if (!P || P.wake || P.wakeP || P.st !== 'run' || P.paused || !navigator.wakeLock || !navigator.wakeLock.request || document.visibilityState !== 'visible') return;
    var me = P;
    P.wakeP = true;
    try {
      navigator.wakeLock.request('screen').then(function (lock) {
        me.wakeP = false;
        if (P !== me || me.st !== 'run' || me.paused) { try { lock.release(); } catch (e) {} return; }
        me.wake = lock;
        lock.addEventListener('release', function () { if (me.wake === lock) me.wake = null; });
      }, function () { me.wakeP = false; });
    } catch (e) { P.wakeP = false; }
  }
  function wakeRelease() {
    if (P && P.wake) { var l = P.wake; P.wake = null; try { var r = l.release(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  }

  // =========================================================================
  // Events
  // =========================================================================
  function onClick(e) {
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || !P || !P.el.contains(b) || b.disabled) return;
    var a = b.getAttribute('data-act'), v = b.getAttribute('data-v');
    switch (a) {
      case 'go': if (P.st === 'run' || P.st === 'starting') stop(); else start(); break;
      case 'kick': kick(); break;
      case 'reset': reset(); break;
      case 'save': saveToNote(); break;
      case 'w': prefs.w = +v; savePrefs(); renderControls(); renderHero(true); renderMeter(); drawGraph(); break;
      case 'tw': prefs.tw = +v; savePrefs(); renderControls(); renderHero(true); renderMeter(); drawGraph(); break;
      case 'win': prefs.win = +v; savePrefs(); renderControls(); drawGraph(); break;
      case 'spec': prefs.spec = !prefs.spec; savePrefs(); setupAnalyser(); renderControls(); if (prefs.spec) setTimeout(drawSpectrum, 0); break;
      case 'settings': openSheet(); break;
      case 'sheet-close': closeSheet(); break;
      case 'off': setOffset(prefs.off + (+v)); var r = P.sheet.querySelector('[data-act="off-reset"]'); if (r) r.disabled = prefs.off === Model.DEFAULT_OFFSET; break;
      case 'off-reset': setOffset(Model.DEFAULT_OFFSET); renderSheet(); try { P.sheet.focus({ preventScroll: true }); } catch (x) {} break;
      case 'match': matchRef(); break;
    }
  }
  function onKey(e) {
    if (!P || isMin() || e.defaultPrevented) return;
    var t = e.target, tag = t.tagName;
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (!P.sheet.hidden) closeSheet(); else close();
      return;
    }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      e.stopPropagation();
      if (e.key === 'Enter' && t.classList.contains('snd-refin')) { e.preventDefault(); matchRef(); }
    }
  }
  function onVis() {
    if (!P) return;
    if (document.hidden) pause('hidden');
    else if (!isMin()) { resume(); readColors(); drawAll(); }
  }
  function onMinimize() { pause('min'); flushPrefs(); }
  function onRestore() { setTimeout(function () { if (P && !asleep()) { resume(); drawAll(); } }, 0); }
  function onPageHide() { flushPrefs(); }
  function onResize() { if (P) { clearTimeout(P.resizeT); P.resizeT = setTimeout(drawAll, 80); } }

  // =========================================================================
  // Open / close
  // =========================================================================
  function cleanup() {
    if (!P) return;
    teardown();
    document.removeEventListener('keydown', onSheetKey, true);
    clearTimeout(P.resizeT);
    if (P.ro) try { P.ro.disconnect(); } catch (e) {}
    if (P.mo) try { P.mo.disconnect(); } catch (e) {}
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('resize', onResize);
    writePrefs();
    P = null;
    try { delete window.__cadeSndDev; } catch (e) { window.__cadeSndDev = undefined; }
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    cleanup();
  }
  function seg(act, opts, cur, label) {
    return '<div class="snd-seg" role="group" aria-label="' + esc(label) + '">' + opts.map(function (o) {
      return '<button type="button" data-act="' + act + '" data-v="' + o[0] + '" class="' + (o[0] === cur ? 'on' : '') + '" aria-pressed="' + (o[0] === cur) + '"' + (o[2] ? ' title="' + esc(o[2]) + '"' : '') + '>' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function statCell(k, lbl, tip) {
    return '<div class="snd-stat" title="' + esc(tip) + '"><span class="snd-lbl">' + lbl + '</span><b class="snd-sv" data-s="' + k + '">–</b><span class="snd-u"></span></div>';
  }
  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      close(); return;
    }
    loadPrefs();
    if (!sess) sess = Model.newSession();
    if (!hist) hist = new Model.History(HIST_CAP);
    var zones = [[20, 50, 'quiet'], [50, 70, 'normal'], [70, 85, 'loud'], [85, 120, 'harm']];
    var body =
      '<div class="snd" data-st="idle">' +
      '<div class="snd-status" aria-live="polite"></div>' +
      '<section class="snd-hero" data-z="">' +
      '<div class="snd-hrow"><span class="snd-lbl snd-hlbl"></span><span class="snd-zone" hidden></span><span class="snd-sp"></span><span class="snd-timer" title="Time measured this session">0:00</span></div>' +
      '<div class="snd-big"><span class="snd-num empty">–</span><span class="snd-unit">dB(A)</span></div>' +
      '<div class="snd-like">Tap Start to measure</div>' +
      '<div class="snd-scale" aria-hidden="true">' + zones.map(function (z) { return '<i class="snd-zs z-' + z[2] + '" style="width:' + ((z[1] - z[0]) / (SCALE_HI - SCALE_LO) * 100) + '%"></i>'; }).join('') +
      '<span class="snd-max" hidden></span><span class="snd-mark" hidden></span></div>' +
      '<div class="snd-ticks" aria-hidden="true">' + [20, 50, 70, 85, 120].map(function (t) { return '<span style="left:' + ((t - SCALE_LO) / (SCALE_HI - SCALE_LO) * 100) + '%">' + t + '</span>'; }).join('') + '</div>' +
      '</section>' +
      '<div class="snd-stats">' +
      statCell('min', 'Min', 'Quietest time-weighted level this session') + statCell('leq', 'Leq', 'Average (energy) level over the session') +
      statCell('max', 'Max', 'Loudest time-weighted level this session') + statCell('peak', 'Peak', 'Highest instantaneous level (one sample)') +
      '</div>' +
      '<div class="snd-ctl"><button type="button" class="snd-btn primary snd-go" data-act="go">▶ Start</button>' +
      '<button type="button" class="snd-btn snd-kick" data-act="kick" hidden>Resume</button>' +
      '<button type="button" class="snd-btn" data-act="reset" data-need="data" title="Clear this session’s numbers">↺ Reset</button>' +
      '<button type="button" class="snd-btn" data-act="save" data-need="data" title="Insert a Markdown summary at the cursor">⤓ Save to note</button></div>' +
      '<div class="snd-opts"><div class="snd-opt"><span class="snd-lbl">Weighting</span>' + seg('w', W_OPTS, prefs.w, 'Frequency weighting') + '</div>' +
      '<div class="snd-opt"><span class="snd-lbl">Time</span>' + seg('tw', TW_OPTS, prefs.tw, 'Time weighting') + '</div></div>' +
      '<section class="snd-card"><div class="snd-chead"><span class="snd-lbl">History</span><span class="snd-sp"></span>' + seg('win', WIN_OPTS, prefs.win, 'History window') +
      '<button type="button" class="snd-chip" data-act="spec" aria-pressed="false" title="Show the spectrum in ⅓-octave bands (flat)">Spectrum</button></div>' +
      '<canvas class="snd-graph"></canvas>' +
      '<div class="snd-specw" hidden><div class="snd-chead"><span class="snd-lbl">Spectrum · ⅓ octave · Z · dB</span></div><canvas class="snd-spec"></canvas></div></section>' +
      '<section class="snd-card snd-exp"><div class="snd-chead"><span class="snd-lbl">Daily exposure · A-weighted</span><span class="snd-sp"></span><span class="snd-lbl">Over 85 dB</span><b class="snd-over">–</b></div>' +
      '<div class="snd-dose"><div class="snd-dose-t"><i class="snd-dose-f"></i></div><b class="snd-dosev">–</b></div>' +
      '<p class="snd-expat"></p>' +
      '<p class="snd-help">Guidance: about 85 dB(A) for 8 hours a day, and half the time for every 3 dB more (88 dB: 4 h, 91 dB: 2 h…). The dose is this session’s share of that. Approximate, general information.</p></section>' +
      '<details class="snd-card snd-refs"><summary><span class="snd-lbl">What these levels sound like</span></summary><ol class="snd-reflist">' +
      Model.REFS.map(function (r) { var z = Model.zoneOf(r[0]); return '<li class="z-' + z.id + '"><b>' + r[0] + '</b><span>' + esc(r[1]) + '</span></li>'; }).join('') +
      '</ol></details>' +
      '</div><div class="snd-scrim" hidden></div><div class="snd-sheet" role="dialog" aria-label="Calibration" tabindex="-1" hidden></div>';
    var el = Cade.mkPanel(PANEL_ID, TITLE, body);
    var tools = document.createElement('div');
    tools.className = 'snd-tools';
    tools.innerHTML = '<button type="button" class="snd-hbtn" data-act="settings" title="Calibration and microphone info" aria-label="Calibration">' + GEAR_SVG + '</button>';
    var head = el.querySelector('.cade-panel-head');
    if (head) head.insertBefore(tools, el.querySelector('.cade-panel-popbtn') || el.querySelector('.cade-panel-minbtn') || el.querySelector('.cade-panel-x'));
    tools.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var root = el.querySelector('.snd');
    P = {
      el: el, root: root, st: 'idle', msg: '', tok: 0,
      status: root.querySelector('.snd-status'), hero: root.querySelector('.snd-hero'), lbl: root.querySelector('.snd-hlbl'), zone: root.querySelector('.snd-zone'),
      timer: root.querySelector('.snd-timer'), num: root.querySelector('.snd-num'), unit: root.querySelector('.snd-unit'), like: root.querySelector('.snd-like'),
      scale: root.querySelector('.snd-scale'), mark: root.querySelector('.snd-mark'), maxTick: root.querySelector('.snd-max'),
      st_min: root.querySelector('[data-s="min"]'), st_leq: root.querySelector('[data-s="leq"]'), st_max: root.querySelector('[data-s="max"]'), st_peak: root.querySelector('[data-s="peak"]'),
      go: root.querySelector('.snd-go'), kick: root.querySelector('.snd-kick'), specBtn: root.querySelector('[data-act="spec"]'),
      graph: root.querySelector('.snd-graph'), spec: root.querySelector('.snd-spec'), specWrap: root.querySelector('.snd-specw'),
      expAt: root.querySelector('.snd-expat'), expDose: root.querySelector('.snd-dosev'), expBar: root.querySelector('.snd-dose-f'), expOver: root.querySelector('.snd-over'),
      refs: root.querySelector('.snd-reflist'), sheet: el.querySelector('.snd-sheet'), scrim: el.querySelector('.snd-scrim'), gear: tools.querySelector('.snd-hbtn'),
      ctx: null, stream: null, track: null, src: null, node: null, mute: null, an: null, bins: null, bands: null, fs: 48000, proc: null,
      last: null, fresh: false, paused: '', pausedAt: 0, note: '', noteT: 0, histT: 0, histDirty: true,
      raf: 0, numT: 0, graphT: 0, specT: 0, scaleW: 0, zid: null, refI: null, statusH: '', dis: null,
      wake: null, wakeP: false, col: {}, font: '',
    };
    P.font = getComputedStyle(el).getPropertyValue('--font-body').trim() || 'system-ui, sans-serif';
    readColors();
    el._onClose = cleanup;
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);
    el.addEventListener('cade-panel-minimize', onMinimize);
    el.addEventListener('cade-panel-restore', onRestore);
    P.scrim.addEventListener('pointerdown', function (e) { e.preventDefault(); closeSheet(); });
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('resize', onResize);
    if (window.ResizeObserver) { P.ro = new ResizeObserver(onResize); P.ro.observe(root); }
    if (window.MutationObserver) {
      P.mo = new MutationObserver(function () { if (P) { readColors(); drawAll(); } });
      P.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    }
    setState(hasData() ? 'stopped' : 'idle');
    renderControls();
    requestAnimationFrame(function () { if (P) drawAll(); });
    // Dev / test hook (only while the panel is open).
    window.__cadeSndDev = {
      read: function () {
        if (!P) return null;
        var s = Model.stats(sess, prefs.w, prefs.tw, prefs.off);
        return {
          st: P.st, paused: P.paused, msg: P.msg, kind: P.node ? P.node.__kind : '', fs: P.fs, ctx: P.ctx ? P.ctx.state : '', level: P.st === 'run' ? cur() : null,
          prefs: JSON.parse(JSON.stringify(prefs)), secs: s.secs, leq: s.leq, max: s.max, min: s.min, peak: s.peak, over: s.over, dose: s.dose, hist: hist.n,
          bands: P.an && P.bins ? (P.an.getFloatFrequencyData(P.bins), Model.bandLevels(P.bins, P.bands).map(function (v, i) { return [Math.round(P.bands[i].fc), v]; })) : null,
        };
      },
    };
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Estimated dB level from the mic — A/C/Z, fast or slow, min / max / Leq / peak, history, spectrum, exposure',
    icon: '🔉',
    tags: 'sound,sound meter,sound level,decibel,decibels,db,spl,noise,noise meter,loudness,volume,mic,microphone,leq,a-weighting,spectrum,hearing,exposure,niosh,osha,concert,tools',
    open: open,
    close: close,
  });
})();
