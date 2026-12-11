/* node txt/widgets/soundmeter/soundmeter.test.js — unit tests for the Sound Meter model. */
'use strict';
var M = require('./soundmeter.js');
var vm = require('vm');

var checks = 0, failed = 0;
function ok(cond, msg) { checks++; if (!cond) { failed++; console.error('FAIL: ' + msg); } }
function near(a, b, tol, msg) { ok(typeof a === 'number' && Math.abs(a - b) <= (tol == null ? 1e-6 : tol), msg + ' (got ' + a + ', want ' + b + ')'); }
function sine(f, amp, fs, n, ph) { var b = new Float32Array(n); for (var i = 0; i < n; i++) b[i] = amp * Math.sin(2 * Math.PI * f * i / fs + (ph || 0)); return b; }

// ---- dBFS from known buffers ----
near(M.dbfs(sine(1000, 1, 48000, 48000)), -3.0103, 0.005, 'full-scale sine is −3.01 dBFS');
near(M.dbfs(sine(997, 0.5, 48000, 48000)), -9.0309, 0.005, 'half-scale sine is −9.03 dBFS');
near(M.dbfs(sine(440, 0.1, 44100, 44100)), -23.0103, 0.005, '0.1 sine is −23.01 dBFS');
var sq = new Float32Array(1000); for (var i = 0; i < sq.length; i++) sq[i] = i % 20 < 10 ? 1 : -1;
near(M.dbfs(sq), 0, 1e-9, 'full-scale square is 0 dBFS');
near(M.rms(sq), 1, 1e-12, 'square rms = 1');
near(M.rms(Float32Array.from([3, -4, 3, -4])), Math.sqrt(12.5), 1e-6, 'rms of known values');
near(M.rms(sine(50, 1, 8000, 8000)), Math.SQRT1_2, 1e-4, 'sine rms = 1/√2');
ok(M.dbfs(new Float32Array(256)) === M.FLOOR, 'silence floors');
ok(M.dbfs([]) === M.FLOOR, 'empty buffer floors');
near(M.msDb(0.01), -20, 1e-9, 'msDb');
near(M.ampDb(0.1), -20, 1e-9, 'ampDb');
ok(M.spl(M.FLOOR, 110) === -Infinity, 'spl of silence is −∞');
near(M.spl(-9.03, 110), 100.97, 1e-9, 'spl adds the offset');

// ---- analog weighting curves (IEC 61672 values) ----
near(M.aWeightDb(1000), 0, 0.01, 'A analog 1 kHz');
near(M.aWeightDb(100), -19.1, 0.05, 'A analog 100 Hz');
near(M.aWeightDb(10000), -2.5, 0.05, 'A analog 10 kHz');
near(M.aWeightDb(31.623), -39.4, 0.1, 'A analog 31.5 Hz band');
near(M.cWeightDb(1000), 0, 0.01, 'C analog 1 kHz');
near(M.cWeightDb(31.5), -3.0, 0.1, 'C analog 31.5 Hz');
near(M.cWeightDb(8000), -3.0, 0.1, 'C analog 8 kHz');

// ---- digital weighting filters at common sample rates ----
var THIRDS = [25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500];
[44100, 48000, 96000].forEach(function (fs) {
  var d = M.design(fs);
  ok(d === M.design(fs), 'design cached @' + fs);
  ok(d.A.length === 3 && d.C.length === 2, 'A = 3 biquads, C = 2 @' + fs);
  near(M.cascadeDb(d.A, 1000, fs), 0, 1e-9, 'A digital 1 kHz = 0 dB @' + fs);
  near(M.cascadeDb(d.C, 1000, fs), 0, 1e-9, 'C digital 1 kHz = 0 dB @' + fs);
  near(M.cascadeDb(d.A, 100, fs), -19.1, 0.1, 'A digital 100 Hz ≈ −19.1 dB @' + fs);
  near(M.cascadeDb(d.A, 10000, fs), -2.5, 0.1, 'A digital 10 kHz ≈ −2.5 dB @' + fs);
  var worstA = 0, worstC = 0;
  THIRDS.forEach(function (f) {
    worstA = Math.max(worstA, Math.abs(M.cascadeDb(d.A, f, fs) - M.aWeightDb(f)));
    worstC = Math.max(worstC, Math.abs(M.cascadeDb(d.C, f, fs) - M.cWeightDb(f)));
  });
  ok(worstA < 0.25, 'A digital within 0.25 dB of analog, 25 Hz–12.5 kHz @' + fs + ' (worst ' + worstA.toFixed(3) + ')');
  ok(worstC < 0.25, 'C digital within 0.25 dB of analog, 25 Hz–12.5 kHz @' + fs + ' (worst ' + worstC.toFixed(3) + ')');
  near(M.cascadeDb(d.A, 16000, fs), M.aWeightDb(16000), fs >= 48000 ? 0.4 : 0.8, 'A digital 16 kHz close @' + fs);
  // stable: all poles inside the unit circle
  d.A.concat(d.C).forEach(function (s, k) { ok(Math.abs(s[4]) < 1 && Math.abs(s[3]) < 1 + s[4], 'section ' + k + ' stable @' + fs); });
});

// ---- the DSP core, time domain ----
var FS = 48000, D = M.design(FS);
function core(warm) { return new M.MeterCore({ fs: FS, A: D.A, C: D.C, warm: warm || 0 }); }
// A-weighted level of a 100 Hz sine, after the filters settle
(function () {
  var c = core(FS), x = sine(100, 0.5, FS, FS * 3);
  c.process(x);
  var b = c.take();
  near(b.n, FS * 2, 0, 'warm-up samples are not counted');
  var A = M.msDb(b.sum[0] / b.n), Z = M.msDb(b.sum[2] / b.n), C = M.msDb(b.sum[1] / b.n);
  near(Z, -9.031, 0.01, 'Z of a 0.5 sine is −9.03 dBFS');
  near(A - Z, -19.1, 0.12, 'time-domain A of 100 Hz ≈ −19.1 dB');
  near(C - Z, M.cWeightDb(100), 0.1, 'time-domain C of 100 Hz');
  near(M.ampDb(b.peak[2]), M.ampDb(0.5), 0.01, 'peak of a 0.5 sine');
})();
[1000, 10000, 4000, 50].forEach(function (f) {
  var c = core(FS), x = sine(f, 0.25, FS, FS * 2);
  c.process(x);
  var b = c.take(), A = M.msDb(b.sum[0] / b.n), Z = M.msDb(b.sum[2] / b.n);
  near(A - Z, M.aWeightDb(f), 0.15, 'time-domain A of ' + f + ' Hz');
});
// MeterCore is self-contained (its source also runs inside the AudioWorklet)
(function () {
  var sandbox = { Float64Array: Float64Array, Math: Math, Infinity: Infinity };
  var MC = vm.runInNewContext('(' + M.MeterCore.toString() + ')', sandbox);
  var c = new MC({ fs: FS, A: D.A, C: D.C, warm: 0 }), x = sine(1000, 0.5, FS, 4800);
  c.process(x, x.length);
  var b = c.take();
  ok(b.n === 4800 && M.msDb(b.sum[2] / b.n) < -9 && M.msDb(b.sum[2] / b.n) > -9.1, 'MeterCore runs in a bare context');
  var b2 = c.take();
  ok(b2.n === 0 && b2.sum[0] === 0 && b2.loF[0] === Infinity, 'take() starts a new block');
  c.rewarm(100); c.process(x, 150);
  ok(c.take().n === 50, 'rewarm skips samples');
  c.process(x, 10);
  ok(c.take().n === 10, 'process honors len');
})();

// ---- time weighting: rise and decay rates ----
(function () {
  var c = core(0), loud = sine(1000, 0.5, FS, FS * 4), quiet = new Float32Array(FS);
  c.process(loud);
  var b = c.take();
  near(M.msDb(b.fast[2]), -9.03, 0.05, 'fast settles on a steady tone');
  near(M.msDb(b.slow[2]), -9.03, 0.1, 'slow settles after 4 s (4 τ)');
  // decay: 0.25 s of silence
  c.process(quiet, FS / 4);
  var d = c.take(), dropF = M.msDb(b.fast[2]) - M.msDb(d.fast[2]), dropS = M.msDb(b.slow[2]) - M.msDb(d.slow[2]);
  near(dropF / 0.25, 10 * Math.LOG10E / 0.125, 0.3, 'Fast decays ≈ 34.7 dB/s');
  near(dropS / 0.25, 10 * Math.LOG10E / 1, 0.15, 'Slow decays ≈ 4.3 dB/s');
  // rise: from silence, after τ the level is 1 − 1/e of the target energy
  var r = core(0); r.process(new Float32Array(FS)); r.take(); r.process(sine(1000, 0.5, FS, FS * 0.125));
  var rb = r.take();
  near(M.msDb(rb.fast[2]), -9.03 + 10 * Math.log10(1 - Math.exp(-1)), 0.1, 'Fast reaches 63% of the energy in 125 ms');
  ok(rb.hiF[2] >= rb.fast[2] && rb.loF[2] <= rb.fast[2], 'block min ≤ current ≤ max');
})();
near(M.timeWeight(0, 1, 0.125, 0.125), 1 - Math.exp(-1), 1e-12, 'timeWeight one τ');
near(M.timeWeight(1, 1, 5, 0.125), 1, 1e-12, 'timeWeight steady');
// warm-up: slow starts where fast settled (no slow ramp from zero)
(function () {
  var c = core(FS / 2); c.process(sine(1000, 0.5, FS, FS));
  var b = c.take();
  near(M.msDb(b.slow[2]), -9.03, 0.15, 'slow does not ramp up after the warm-up');
  ok(M.msDb(b.loS[2]) > -9.3, 'slow min is not a start-up artifact');
})();

// ---- Leq ----
near(M.leqOf([{ db: 60, secs: 1 }, { db: 70, secs: 1 }]), 67.4, 0.01, 'Leq of 60 and 70 dB, equal time');
near(M.leqOf([{ db: 80, secs: 3 }]), 80, 1e-9, 'Leq of one part');
near(M.leqOf([{ db: 90, secs: 1 }, { db: 0, secs: 9 }]), 80, 0.01, 'Leq: 1 s at 90 in 10 s ≈ 80');
ok(M.leqOf([]) === -Infinity, 'Leq of nothing');

// ---- session aggregation ----
(function () {
  var S = M.newSession(), c = core(FS / 2), off = 110;
  var parts = [[0.05, 2.5], [0.5, 2]];   // 0.5 s warm-up, 2 s quiet, 2 s loud
  parts.forEach(function (p) {
    var x = sine(1000, p[0], FS, FS * p[1]);
    for (var o = 0; o < x.length; o += 1024) { c.process(x.subarray(o, o + 1024)); M.addBlock(S, c.take(), FS, off); }
  });
  near(S.secs, 4, 1e-9, 'session time = samples / fs');
  var st = M.stats(S, 2, 0, off), want = M.leqOf([{ db: M.ampDb(0.05) - 3.0103 + off, secs: 2 }, { db: M.ampDb(0.5) - 3.0103 + off, secs: 2 }]);
  near(st.leq, want, 0.02, 'session Leq (Z)');
  near(st.max, M.ampDb(0.5) - 3.0103 + off, 0.05, 'session max (Fast)');
  near(st.peak, M.ampDb(0.5) + off, 0.01, 'session peak');
  near(st.min, M.ampDb(0.05) - 3.0103 + off, 0.03, 'session min is the quiet part');
  near(st.over, 2, 0.15, 'time over 85 dB ≈ 2 s (Fast)');
  var sA = M.stats(S, 0, 1, off);
  near(sA.leq, st.leq, 0.02, 'A ≈ Z at 1 kHz');
  ok(sA.max <= st.max + 0.05, 'Slow max ≤ Fast max');
  near(st.leqA, sA.leq, 1e-9, 'exposure always uses Leq A');
  near(st.dose, M.dosePct(sA.leq, 4), 1e-9, 'session dose');
  var before = S.secs;
  ok(M.addBlock(S, { n: 0 }, FS, off) === 0 && S.secs === before, 'an empty block adds nothing');
  var e = M.stats(M.newSession(), 0, 0, off);
  ok(e.leq === -Infinity && e.max === -Infinity && e.dose === 0 && e.secs === 0, 'empty session stats');
})();

// ---- exposure: 85 dB for 8 h, halving per 3 dB ----
near(M.allowedSeconds(85), 8 * 3600, 1e-6, '85 dB → 8 h');
near(M.allowedSeconds(88), 4 * 3600, 1e-6, '88 dB → 4 h');
near(M.allowedSeconds(94), 3600, 1e-6, '94 dB → 1 h');
near(M.allowedSeconds(100), 3600 / 4 / Math.pow(2, 0), 1e-6, '100 dB → 15 min');
near(M.allowedSeconds(82), 16 * 3600, 1e-6, '82 dB → 16 h');
ok(M.allowedSeconds(-Infinity) === Infinity, 'silence → no limit');
near(M.dosePct(85, 4 * 3600), 50, 1e-9, '4 h at 85 dB = 50%');
near(M.dosePct(91, 2 * 3600), 100, 1e-9, '2 h at 91 dB = 100%');
ok(M.dosePct(-Infinity, 10) === 0, 'no dose without sound');

// ---- zones and references ----
ok(M.zoneOf(30).id === 'quiet' && M.zoneOf(49.9).id === 'quiet', 'quiet below 50');
ok(M.zoneOf(50).id === 'normal' && M.zoneOf(69.9).id === 'normal', 'normal 50–70');
ok(M.zoneOf(70).id === 'loud' && M.zoneOf(84.9).id === 'loud', 'loud 70–85');
ok(M.zoneOf(85).id === 'harm' && M.zoneOf(140).id === 'harm', 'harmful from 85');
ok(M.zoneOf(NaN) === null && M.zoneOf(-Infinity) === null, 'no zone without a level');
ok(M.REFS[M.refIndex(61)][0] === 60 && M.REFS[M.refIndex(-5)][0] === 0 && M.REFS[M.refIndex(200)][0] === 140, 'nearest reference');
ok(M.refIndex(NaN) === -1, 'no reference without a level');
ok(M.REFS.every(function (r, k) { return !k || r[0] > M.REFS[k - 1][0]; }), 'references ascend');

// ---- spectrum bands ----
(function () {
  var bs = M.bands(48000, 8192, 31.5, 16000);
  near(bs[0].fc, 31.62, 0.01, 'first band ≈ 31.5 Hz');
  near(bs[bs.length - 1].fc, 12589, 1, 'last band ≈ 12.5 kHz (16 kHz band edge > 16 kHz)');
  ok(bs.length === 27, '27 third-octave bands (' + bs.length + ')');
  ok(bs.every(function (b, k) { return b.k0 >= 1 && b.k1 >= b.k0 && b.k1 < 4096 && (!k || b.k0 > bs[k - 1].k1); }), 'bins ascend without overlap');
  ok(bs.every(function (b) { return b.k0 * 48000 / 8192 >= b.lo - 6 && b.k1 * 48000 / 8192 <= b.hi; }), 'bins lie in their bands');
  ok(M.bands(48000, 8192).some(function (b) { return Math.abs(b.fc - 15849) < 1; }), 'default range reaches the 16 kHz band');
  // a Blackman-windowed, 1/N-scaled DFT (as the analyser computes it) reads back the sine's level
  var N = 2048, fs = 48000, x = sine(1000, 0.5, fs, N, 0.3), re, im, db = new Float64Array(N / 2), a0 = 0.42, a1 = 0.5, a2 = 0.08;
  var xw = new Float64Array(N);
  for (var n = 0; n < N; n++) xw[n] = x[n] * (a0 - a1 * Math.cos(2 * Math.PI * n / N) + a2 * Math.cos(4 * Math.PI * n / N));
  for (var k = 0; k < N / 2; k++) {
    re = 0; im = 0;
    for (n = 0; n < N; n++) { var w = 2 * Math.PI * k * n / N; re += xw[n] * Math.cos(w); im -= xw[n] * Math.sin(w); }
    db[k] = 20 * Math.log10(Math.max(1e-20, Math.hypot(re, im) / N));
  }
  var b2 = M.bands(fs, N, 31.5, 16000), lv = M.bandLevels(db, b2), k1 = -1;
  b2.forEach(function (b, j) { if (Math.abs(b.fc - 1000) < 1) k1 = j; });
  near(lv[k1], -9.03, 0.25, '1 kHz band reads the sine level');
  ok(lv.every(function (v, j) { return j === k1 || v < lv[k1] - 40; }), 'other bands are far below');
  near(M.BLACKMAN_POW, 0.3046, 1e-4, 'Blackman mean square');
})();
ok(M.freqLabel(1000) === '1k' && M.freqLabel(63.1) === '63' && M.freqLabel(12589) === '12.5k' && M.freqLabel(31.62) === '31.5' && M.freqLabel(251.2) === '250' && M.freqLabel(1258.9) === '1.25k' && M.freqLabel(3162) === '3.15k' && M.freqLabel(700) === '700', 'nominal band labels');

// ---- formatting ----
ok(M.fmtDb(72.345) === '72.3' && M.fmtDb(-3.01) === '−3.0' && M.fmtDb(-Infinity) === '–' && M.fmtDb(65.4, 0) === '65', 'fmtDb');
ok(M.fmtClock(0) === '0:00' && M.fmtClock(65.9) === '1:05' && M.fmtClock(3725) === '1:02:05', 'fmtClock');
ok(M.fmtSpan(8 * 3600) === 'about 8 h' && M.fmtSpan(4.5 * 3600) === 'about 4 h 30 min' && M.fmtSpan(900) === 'about 15 min' && M.fmtSpan(30) === 'under a minute' && M.fmtSpan(Infinity) === 'no limit', 'fmtSpan');
ok(M.fmtWhen(new Date(2026, 11, 8, 15, 4)) === 'Dec 8, 2026, 3:04 PM' && M.fmtWhen(new Date(2026, 0, 1, 0, 30)) === 'Jan 1, 2026, 12:30 AM', 'fmtWhen');
ok(M.unitOf(0) === 'dB(A)' && M.unitOf(2) === 'dB(Z)', 'units');

// ---- Markdown summary ----
(function () {
  var S = M.newSession(), c = core(FS / 2), x = sine(1000, 0.5, FS, FS * 3.5);
  for (var o = 0; o < x.length; o += 1024) { c.process(x.subarray(o, o + 1024)); M.addBlock(S, c.take(), FS, 110); }
  var md = M.summary(S, { w: 0, tw: 0, offset: 110, when: new Date(2026, 11, 8, 9, 15) });
  ok(/^### Sound level — Dec 8, 2026, 9:15 AM\n/.test(md), 'summary heading');
  ok(/- Duration: 0:03\n/.test(md), 'summary duration');
  ok(/- Leq \(average\): 101\.0 dB\(A\)/.test(md), 'summary Leq');
  ok(/- Max: 101\.0 dB\(A\), min 10[01]\.\d dB\(A\) \(Fast\)/.test(md), 'summary max and min');
  ok(/- Peak: 104\.0 dB\(A\)/.test(md), 'summary peak');
  ok(/- Time over 85 dB: 0:03 \(100%\)/.test(md), 'summary time over 85 dB');
  ok(/Daily exposure: <1% of 85 dB\(A\) for 8 h \(Leq 101\.0 dB\(A\)\)/.test(md), 'summary dose');
  ok(/not a certified measurement/.test(md) && /offset 110\.0 dB/.test(md), 'summary says it is an estimate');
  S.paused = 75;
  ok(/Duration: 0:03 \(paused 1:15\)/.test(M.summary(S, { w: 0, tw: 0, offset: 110 })), 'summary notes pauses');
})();

// ---- prefs ----
(function () {
  var d = M.normPrefs(null);
  ok(d.w === 0 && d.tw === 0 && d.win === 60 && d.spec === false && d.off === 110, 'default prefs');
  var p = M.normPrefs({ w: 1, tw: 1, win: 300, spec: true, off: 104.26 });
  ok(p.w === 1 && p.tw === 1 && p.win === 300 && p.spec === true && p.off === 104.3, 'valid prefs kept');
  var q = M.normPrefs({ w: 7, tw: '1', win: 42, spec: 'yes', off: 999 });
  ok(q.w === 0 && q.tw === 0 && q.win === 60 && q.spec === false && q.off === M.MAX_OFFSET, 'bad prefs fixed');
  ok(M.normPrefs({ off: NaN }).off === 110 && M.normPrefs({ off: -5 }).off === M.MIN_OFFSET, 'offset clamped');
})();

// ---- history ring ----
(function () {
  var h = new M.History(5);
  ok(isNaN(h.at(0, 0, 0)), 'empty history');
  for (var i = 1; i <= 7; i++) h.push([Math.pow(10, -i), 0.1, 0.1], [0.01, 0.01, 0.01]);
  near(h.at(0, 0, 0), -70, 1e-4, 'newest value');
  near(h.at(0, 0, 4), -30, 1e-4, 'oldest kept value');
  ok(isNaN(h.at(0, 0, 5)), 'older than the ring is unknown');
  near(h.at(2, 1, 0), -20, 1e-4, 'per weighting and time weighting');
  h.gap();
  ok(isNaN(h.at(0, 0, 0)) && h.n === 8, 'gaps are NaN');
  h.clear();
  ok(h.n === 0 && isNaN(h.at(0, 0, 0)), 'clear');
})();

if (failed) { console.error('soundmeter: ' + failed + ' of ' + checks + ' checks failed'); process.exit(1); }
console.log('soundmeter: ok — ' + checks + ' checks');
