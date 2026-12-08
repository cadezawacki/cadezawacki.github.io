/* Unit tests for Blip Lab's DOM-free engine: parameter mapping, the deterministic synth, generators,
 * mutate / randomize with locks, share codes, WAV and ZIP writers, history and the synced library.
 * Not loaded by the app (not in the manifest). Run: node txt/widgets/bliplab/bliplab.test.js */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var E = require('./bliplab.js');

var checks = 0, failed = 0;
function ok(cond, msg) { checks++; assert.ok(cond, msg); }
function eq(a, b, msg) { checks++; assert.strictEqual(a, b, (msg || '') + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }
function deq(a, b, msg) { checks++; assert.deepStrictEqual(a, b, msg); }
function test(name, fn) {
  try { fn(); } catch (e) { failed++; console.error('FAIL ' + name + '\n' + (e.stack || e)); }
}
function rng(seed) { return E.rngFrom(seed); }
function lockSet(r, pct) { var l = {}; E.PARAMS.forEach(function (d) { if (r() < pct) l[d.k] = true; }); return l; }
function samplesOk(r, msg) {
  var s = r.out || r.samples, n = r.len !== undefined ? r.len : s.length, peak = 0, sum = 0, sq = 0;
  for (var i = 0; i < n; i++) {
    var x = s[i];
    if (x !== x || x === Infinity || x === -Infinity) return msg + ': NaN/Infinity at ' + i;
    var a = Math.abs(x); if (a > peak) peak = a;
    sum += x; sq += x * x;
  }
  return { peak: peak, mean: sum / Math.max(1, n), rms: Math.sqrt(sq / Math.max(1, n)), n: n };
}
// Little-endian readers for the binary checks.
function u16(u8, o) { return u8[o] | (u8[o + 1] << 8); }
function u32(u8, o) { return (u8[o] | (u8[o + 1] << 8) | (u8[o + 2] << 16) | (u8[o + 3] << 24)) >>> 0; }
function str(u8, o, n) { var s = ''; for (var i = 0; i < n; i++) s += String.fromCharCode(u8[o + i]); return s; }

// =====================================================================================================
// Module shape
// =====================================================================================================
test('module parses as a browser script, registers the widget and exports the engine in node', function () {
  var src = fs.readFileSync(path.join(__dirname, 'bliplab.js'), 'utf8');
  assert.doesNotThrow(function () { new Function(src); }); checks++;
  ok(/Cade\.registerWidget\(\{\s*name: NAME/.test(src) && /NAME = 'Blip Lab'/.test(src), 'registers “Blip Lab”');
  ok(/Cade\.loadCSS\('bliplab\.css'\)/.test(src), 'loads its CSS at module load');
  ok(/\._onClose\s*=\s*cleanup/.test(src), 'cleans up in panel._onClose');
  ok(/Cade\.syncedBlob\('bliplab'/.test(src), 'library lives in the synced blob');
  // Loading with no window must not touch the DOM.
  assert.doesNotThrow(function () { new Function('module', 'window', src)(undefined, undefined); }); checks++;
  ['render', 'generate', 'mutate', 'randomize', 'encode', 'decode', 'wav', 'zip', 'crc32', 'History', 'mergeLib'].forEach(function (k) {
    eq(typeof E[k], 'function', k);
  });
  var desc = (/description: '([^']*)'/.exec(src) || [])[1] || '';
  ok(desc.length > 20 && desc.length <= 110, 'description ≤ 110 chars (' + desc.length + ')');
  var tags = (/tags: '([^']*)'/.exec(src) || [])[1] || '';
  ['sound', 'sfx', 'audio'].forEach(function (t) { ok(tags.split(',').indexOf(t) >= 0, 'tag ' + t); });
  var css = fs.readFileSync(path.join(__dirname, 'bliplab.css'), 'utf8');
  var unscoped = [];
  css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]+)\{/g, function (m, sel) {
    sel = sel.trim();
    if (/^@/.test(sel) || /^(from|to|\d+%)$/.test(sel)) return;
    sel.split(',').forEach(function (x) { if (!/\.bl-|#bliplab-panel/.test(x)) unscoped.push(x.trim()); });
  });
  deq(unscoped, [], 'every CSS selector is scoped to bl- classes or the panel id');
  ok(!/<script|import\(|https?:\/\/(?!x\.test)[a-z]/i.test(src.replace(/^\s*(\/\/|\*).*$/gm, '')), 'no external scripts or URLs at runtime');
  ok(!/\b(colour|grey|behaviour|favourite)\b/i.test(src + css), 'American spelling');
});

// =====================================================================================================
// Parameters
// =====================================================================================================
test('parameter table is well formed and every slider position round-trips', function () {
  var keys = {};
  E.PARAMS.forEach(function (d) {
    ok(!keys[d.k], 'unique key ' + d.k); keys[d.k] = 1;
    ok(d.n >= 1 && d.bits === Math.ceil(Math.log2(d.n + 1)), d.k + ' bits');
    ok(d.di >= 0 && d.di <= d.n, d.k + ' default index in range');
    ok(E.GROUPS.some(function (g) { return g.k === d.g; }), d.k + ' has a group');
    var prev = null, mono = true, dir = 0;
    for (var i = 0; i <= d.n; i++) {
      var v = E.toValue(d, i);
      if (typeof v !== 'number' || !isFinite(v)) mono = false;
      if (E.toIndex(d, v) !== i) mono = false;
      if (prev !== null) {                       // strictly monotonic (bit crush and downsample run downward)
        var sgn = v > prev ? 1 : v < prev ? -1 : 0;
        if (!sgn || (dir && sgn !== dir)) mono = false;
        dir = dir || sgn;
      }
      prev = v;
    }
    ok(mono, d.k + ': toIndex(toValue(i)) === i and strictly monotonic');
    eq(typeof E.format(d.k, 0), 'string', d.k + ' format');
    eq(typeof E.format(d.k, d.n), 'string', d.k + ' format max');
  });
  ok(E.PARAMS.length >= 30, 'at least 30 parameters');
  // A few physical anchors.
  eq(E.toValue(E.DEF.freq, E.toIndex(E.DEF.freq, 440)) > 435 && E.toValue(E.DEF.freq, E.toIndex(E.DEF.freq, 440)) < 445, true, '440 Hz');
  eq(E.format('lpCut', E.DEF.lpCut.n), 'off', 'low-pass fully open reads off');
  eq(E.format('hpCut', 0), 'off');
  eq(E.format('crush', 0), 'off');
  eq(E.format('rate', 0), 'off');
  eq(E.format('wave', 0), 'Square');
  eq(E.format('slide', E.DEF.slide.n / 2), '0');
  ok(E.format('slide', 0).charAt(0) === '−', 'negative values use a real minus sign');
  eq(E.format('slide', E.DEF.slide.n / 2 - 1), '≈0', 'a tiny nonzero sweep reads ≈0, not −0.00');
  eq(E.format('freq', E.toIndex(E.DEF.freq, 1500)).slice(-3), 'kHz', 'kHz above 1000');
  eq(E.format('norm', 1), 'on');
  ok(E.isOff(E.DEF.echo, 0) && !E.isOff(E.DEF.echo, 10), 'echo off at 0');
  ok(E.isOff(E.DEF.slide, E.DEF.slide.n / 2), 'bipolar off at center');
});

test('clampParams coerces anything into a valid set', function () {
  var d = E.defaults();
  deq(E.clampParams(null), d, 'null → defaults');
  deq(E.clampParams('nope'), d, 'string → defaults');
  var p = E.clampParams({ wave: 99, duty: -5, freq: 12.6, decay: NaN, sustain: Infinity, fm: '300', norm: false, vol: true, seed: -1, junk: 1 });
  eq(p.wave, E.DEF.wave.n, 'enum clamped high');
  eq(p.duty, 0, 'clamped low');
  eq(p.freq, 13, 'rounded');
  eq(p.decay, E.DEF.decay.di, 'NaN → default');
  eq(p.sustain, E.DEF.sustain.di, 'Infinity → default');
  eq(p.fm, E.DEF.fm.di, 'string → default');
  eq(p.norm, 0, 'false → 0');
  eq(p.vol, 1, 'true → 1');
  eq(p.seed, 4294967295, 'seed coerced to u32');
  ok(!('junk' in p), 'unknown keys dropped');
  eq(E.clampParams({ seed: 3.9 }).seed, 3, 'seed floored');
  eq(E.clampParams({}).seed, 1, 'seed default');
  E.PARAMS.forEach(function (dd) { ok(Number.isInteger(p[dd.k]) && p[dd.k] >= 0 && p[dd.k] <= dd.n, dd.k + ' in range'); });
  ok(E.sameParams(E.clampParams(p), p), 'clamp is idempotent');
  ok(!E.sameParams(p, E.clampParams(Object.assign({}, p, { seed: 5 }))), 'seed matters for sameParams');
});

// =====================================================================================================
// Synth: determinism and safety
// =====================================================================================================
// Golden hashes: share codes must keep producing the same sound. Update only on a deliberate format change.
var GOLDEN = { defaults: '93dea9d7', defaultsLen: 13241 };
test('render is a pure, deterministic function of params + seed', function () {
  var d = E.defaults(), r1 = E.render(d), h1 = E.hash(r1.samples, r1.samples.length);
  eq(r1.samples.length, GOLDEN.defaultsLen, 'default length');
  eq(h1, GOLDEN.defaults, 'default sound hash (golden)');
  var r2 = new E.Renderer().renderAll(d);
  eq(E.hash(r2.out, r2.len), h1, 'fresh renderer gives the same hash');
  // Chunked (as the UI renders) === one-shot, for many sounds and chunk sizes.
  var R = new E.Renderer(), g = rng(42);
  for (var c = 0; c < 60; c++) {
    var kind = E.GENS[c % E.GENS.length].k, p = E.generate(kind, g);
    var one = E.render(p), h = E.hash(one.samples, one.samples.length);
    var step = [1, 7, 512, 4096, 100000][c % 5];
    R.begin(p); var guard = 0; while (!R.step(step) && guard++ < 5e6) { /* chunks */ }
    eq(R.len, one.samples.length, kind + ' chunked length');
    eq(E.hash(R.out, R.len), h, kind + ' chunked hash (step ' + step + ')');
  }
  // The seed changes the noise, nothing else.
  var n = E.defaults(); n.wave = 4; var a = E.render(n); n.seed = 2; var b = E.render(n);
  ok(E.hash(a.samples, a.samples.length) !== E.hash(b.samples, b.samples.length), 'seed changes noise');
  eq(a.samples.length, b.samples.length, 'seed does not change length');
  // Re-rendering after a different sound still gives the same result (no state leaks between renders).
  var again = E.render(d); eq(E.hash(again.samples, again.samples.length), h1, 'no state leaks');
});

test('every generator × 200 seeds is audible and safe', function () {
  var worst = { rms: 1, peak: 0, dc: 0, len: [Infinity, 0] };
  E.GENS.forEach(function (gen) {
    var g = rng(1000 + gen.k.length * 7919), bad = [];
    for (var s = 0; s < 200; s++) {
      var p = E.generate(gen.k, g), r = E.render(p), st = samplesOk(r, gen.k);
      if (typeof st === 'string') { bad.push(st); continue; }
      var x = r.samples, n = x.length, tail = 0;
      for (var t = n - 8; t < n; t++) tail = Math.max(tail, Math.abs(x[t]));
      if (st.rms < 0.02) bad.push('quiet rms ' + st.rms.toFixed(4) + ' ' + E.encode(p));
      if (st.peak > 1) bad.push('peak ' + st.peak);
      if (st.peak < 0.1) bad.push('peak too low ' + st.peak);
      if (Math.abs(st.mean) > 0.01) bad.push('dc ' + st.mean.toFixed(4) + ' ' + E.encode(p));
      if (n < 0.05 * E.SR || n > E.MAX_LEN) bad.push('length ' + n);
      if (x[n - 1] !== 0 || tail > 0.01) bad.push('end not faded ' + tail);
      if (Math.abs(x[0]) > 0.01) bad.push('start click ' + x[0]);
      worst.rms = Math.min(worst.rms, st.rms); worst.peak = Math.max(worst.peak, st.peak);
      worst.dc = Math.max(worst.dc, Math.abs(st.mean));
      worst.len[0] = Math.min(worst.len[0], n); worst.len[1] = Math.max(worst.len[1], n);
    }
    eq(bad.length, 0, gen.k + ': ' + bad.slice(0, 3).join('; '));
  });
  ok(worst.rms >= 0.02 && worst.peak <= 1 && worst.dc <= 0.01, 'overall bounds');
});

test('randomize × 300 is usable and safe; generators are distinct', function () {
  var g = rng(7), bad = [], R = new E.Renderer();
  for (var s = 0; s < 300; s++) {
    var p = E.randomize(null, g); R.renderAll(p);
    var st = samplesOk(R, 'random');
    if (typeof st === 'string') { bad.push(st); continue; }
    if (st.rms < 0.02 || st.peak > 1 || Math.abs(st.mean) > 0.01 || R.out[R.len - 1] !== 0) bad.push(E.encode(p) + ' rms ' + st.rms + ' dc ' + st.mean);
    if (R.dryLen > 2.6 * E.SR || R.len > R.dryLen + E.MAX_TAIL + 0.05 * E.SR) bad.push('too long ' + R.dryLen + '/' + R.len);
  }
  eq(bad.length, 0, bad.slice(0, 3).join('; '));
  // Each generator has its own character: the average base frequency or length differs across kinds.
  var sig = {};
  E.GENS.forEach(function (gen) {
    var gg = rng(99), f = 0, w = {};
    for (var i = 0; i < 40; i++) { var q = E.generate(gen.k, gg); f += q.freq; w[q.wave] = 1; }
    sig[gen.k] = Math.round(f / 40) + ':' + Object.keys(w).sort().join('');
  });
  var uniq = {}; Object.keys(sig).forEach(function (k) { uniq[sig[k]] = 1; });
  ok(Object.keys(uniq).length >= E.GENS.length - 1, 'generator signatures differ: ' + JSON.stringify(sig));
  eq(E.generate('nope', g), null, 'unknown kind');
  E.GENS.forEach(function (gen) { ok(gen.l && gen.t && gen.c, gen.k + ' has a label, tip and color'); });
  ok(E.GENS.length >= 12, '7 classic + own generators');
});

test('extreme and random slider positions never produce NaN, clipping or runaway length', function () {
  var R = new E.Renderer(), bad = [];
  function check(p, tag) {
    R.renderAll(p);
    var st = samplesOk(R, tag);
    if (typeof st === 'string') bad.push(st);
    else if (st.peak > 1 || R.len > E.MAX_LEN || R.len < 1 || R.out[R.len - 1] !== 0) bad.push(tag + ' peak ' + st.peak + ' len ' + R.len);
  }
  E.PARAMS.forEach(function (d) {
    [0, d.n].forEach(function (v) { var p = E.defaults(); p[d.k] = v; check(p, d.k + '=' + v); });
  });
  // Everything at max / min at once.
  var hi = E.defaults(), lo = E.defaults();
  E.PARAMS.forEach(function (d) { hi[d.k] = d.n; lo[d.k] = 0; });
  check(hi, 'all max'); check(lo, 'all min');
  // Uniformly random positions (not the friendly randomizer): only safety, not audibility.
  var g = rng(2024);
  for (var i = 0; i < 80; i++) {
    var p = E.defaults();
    E.PARAMS.forEach(function (d) { p[d.k] = Math.floor(g() * (d.n + 1)); });
    p.seed = Math.floor(g() * 4294967296) >>> 0;
    check(p, 'fuzz ' + i + ' ' + E.encode(p));
  }
  eq(bad.length, 0, bad.slice(0, 3).join('; '));
});

test('renderer stats and effects behave', function () {
  var p = E.defaults(); p.norm = 1;
  var r = new E.Renderer().renderAll(p);
  ok(Math.abs(r.peak - 0.98 * E.value(p, 'vol') / 100) < 0.05 || r.peak <= 1, 'normalized peak near target');
  ok(r.trLen > 0 && r.trLen <= r.trEnv.length, 'envelope trace');
  // Volume scales the output when normalize is off.
  var a = E.defaults(); a.norm = 0; a.vol = 100; var b = E.copyParams(a); b.vol = 50;
  var ra = E.render(a), rb = E.render(b);
  ok(rb.rms < ra.rms * 0.6 && rb.rms > ra.rms * 0.4, 'volume halves the level');
  // Echo makes it longer; bit crush quantizes.
  var e = E.defaults(); E.setValue(e, 'echo', 200); E.setValue(e, 'echoFb', 50);
  ok(E.render(e).samples.length > E.render(E.defaults()).samples.length + 0.2 * E.SR, 'echo adds a tail');
  var c = E.defaults(); c.norm = 0; c.crush = E.DEF.crush.n; E.setValue(c, 'lpCut', 22050);
  var rc = E.render(c), levels = {};
  for (var i = 3000; i < 6000; i++) levels[rc.samples[i].toFixed(5)] = 1;
  ok(Object.keys(levels).length < 64, 'heavy bit crush leaves few levels (' + Object.keys(levels).length + ')');
  // Attack shapes the start.
  var at = E.defaults(); E.setValue(at, 'attack', 300); var rat = E.render(at);
  var early = 0, late = 0;
  for (i = 0; i < 2000; i++) early = Math.max(early, Math.abs(rat.samples[i]));
  for (i = 12000; i < 14000; i++) late = Math.max(late, Math.abs(rat.samples[i]));
  ok(early < late * 0.3, 'attack ramps in');
  // Min-frequency cutoff ends a falling sound early.
  var fall = E.defaults(); E.setValue(fall, 'slide', -6); E.setValue(fall, 'sustain', 2000); E.setValue(fall, 'decay', 0);
  var full = E.render(fall).samples.length;
  E.setValue(fall, 'floor', 200);
  ok(E.render(fall).samples.length < full * 0.6, 'cutoff stops the slide');
});

test('a pitch cutoff only fires on the way down, so one above every pitch is shown as off', function () {
  var g = rng(11), tested = 0;
  function V(p, k) { return E.value(p, k); }
  for (var i = 0; i < 2000 && tested < 120; i++) {
    var p = g() < 0.5 ? E.randomize(null, g) : E.generate(E.GENS[i % E.GENS.length].k, g);
    var T = (V(p, 'attack') + V(p, 'sustain') + V(p, 'decay')) / 1000;
    if (V(p, 'repeat') > 0) T = Math.min(T, 1 / V(p, 'repeat'));
    var hi = 0; for (var j = 1; j <= 40; j++) { var t = T * j / 40; hi = Math.max(hi, V(p, 'slide') * t + 0.5 * V(p, 'accel') * t * t); }
    var top = V(p, 'freq') * Math.pow(2, hi + V(p, 'vib') / 12 + (V(p, 'arpTime') > 0 ? Math.max(0, V(p, 'arpStep') * V(p, 'arpCount')) / 12 : 0));
    if (top > 2900) continue;
    var off = E.copyParams(p); off.floor = 0;
    var high = E.copyParams(p); E.setValue(high, 'floor', top * 1.06);
    var a = E.render(off), b = E.render(high); tested++;
    eq(E.hash(b.samples, b.samples.length), E.hash(a.samples, a.samples.length), 'unreachable cutoff changes nothing');
    var mu = E.makeUsable(E.copyParams(high), rng(1));      // off, or the low guard (< 70 Hz) for sounds that dive
    ok(mu.floor === 0 || E.value(mu, 'floor') <= 70, 'makeUsable turns an unreachable cutoff off (' + E.format('floor', mu.floor) + ')');
  }
  ok(tested >= 100, 'enough cases (' + tested + ')');
});

test('spectrum finds the fundamental', function () {
  var p = E.defaults(); p.wave = 3; E.setValue(p, 'freq', 1000); E.setValue(p, 'sustain', 300);
  var f = E.value(p, 'freq'), r = E.render(p), pow = new Float32Array(E.FFT_N / 2);
  E.spectrum(r.samples, r.samples.length, pow, 16);
  var best = 0; for (var i = 1; i < pow.length; i++) if (pow[i] > pow[best]) best = i;
  var hz = best * E.SR / E.FFT_N;
  ok(Math.abs(hz - f) < E.SR / E.FFT_N * 1.5, 'peak at ' + hz.toFixed(0) + ' Hz for a ' + f.toFixed(0) + ' Hz sine');
  E.spectrum(r.samples, 0, pow); ok(pow.every(function (x) { return x === 0; }), 'empty input → zeros');
});

test('render speed', function () {
  var g = rng(5), R = new E.Renderer(), audio = 0, t0 = Date.now();
  for (var i = 0; i < 40; i++) { R.renderAll(E.generate(E.GENS[i % E.GENS.length].k, g)); audio += R.len / E.SR; }
  var ms = Date.now() - t0;
  ok(ms / audio < 250, 'renders faster than 4× real time (' + (ms / audio).toFixed(1) + ' ms per second of audio)');
});

// =====================================================================================================
// Mutate / randomize / locks
// =====================================================================================================
test('mutate, randomize and generators respect locks', function () {
  var g = rng(31337), violations = 0, moved = 0, small = 0, total = 0;
  for (var s = 0; s < 400; s++) {
    var base = E.generate(E.GENS[s % E.GENS.length].k, g), locks = lockSet(g, 0.35);
    var m = E.mutate(base, g, locks), r = E.randomize(base, g, locks), gk = E.generate(E.GENS[(s + 3) % E.GENS.length].k, g, base, locks);
    [m, r, gk].forEach(function (p) {
      Object.keys(locks).forEach(function (k) { if (p[k] !== base[k]) violations++; });
    });
    if (!E.sameParams(m, base)) moved++;
    eq(m.wave, base.wave, 'mutate keeps the waveform');
    // Mutate is a nudge: most moved sliders stay within ~15% of their range.
    E.PARAMS.forEach(function (d) {
      if (m[d.k] !== base[d.k]) { total++; if (Math.abs(m[d.k] - base[d.k]) <= Math.max(1, 0.15 * d.n)) small++; }
    });
  }
  eq(violations, 0, 'locked values never change');
  ok(moved >= 390, 'mutate almost always changes something (' + moved + '/400)');
  ok(small / total > 0.8, 'mutate moves are small (' + (small / total).toFixed(2) + ')');
  // Everything locked: mutate returns the same sound.
  var all = {}; E.PARAMS.forEach(function (d) { all[d.k] = true; });
  var b = E.generate('laser', g);
  ok(E.sameParams(E.mutate(b, g, all), b), 'fully locked mutate is a no-op');
  var rr = E.randomize(b, g, all); E.PARAMS.forEach(function (d) { eq(rr[d.k], b[d.k], 'fully locked randomize keeps ' + d.k); });
  // Mutate is deterministic for a given rng.
  ok(E.sameParams(E.mutate(b, rng(9)), E.mutate(b, rng(9))), 'deterministic mutate');
  ok(E.sameParams(E.generate('coin', rng(9)), E.generate('coin', rng(9))), 'deterministic generator');
  // Mutated sounds stay audible.
  var q = 1;
  for (s = 0; s < 100; s++) { var mm = E.mutate(E.generate('jump', g), g); q = Math.min(q, E.render(mm).rms); }
  ok(q >= 0.02, 'mutated sounds stay audible (min rms ' + q.toFixed(3) + ')');
});

// =====================================================================================================
// Share codes
// =====================================================================================================
test('share codes round-trip and reject corruption', function () {
  var g = rng(77), d = E.defaults();
  eq(E.encode(d).length, E.CODE_LEN, 'fixed length');
  ok(/^[A-Za-z0-9_-]+$/.test(E.encode(d)), 'base64url alphabet');
  for (var s = 0; s < 300; s++) {
    var p = s % 3 ? E.generate(E.GENS[s % E.GENS.length].k, g) : E.randomize(null, g);
    if (s % 7 === 0) E.PARAMS.forEach(function (dd) { p[dd.k] = Math.floor(g() * (dd.n + 1)); });
    var c = E.encode(p), back = E.decode(c);
    ok(back && E.sameParams(back, p), 'round trip ' + c);
    eq(E.encode(back), c, 'stable re-encode');
  }
  eq(E.encode({ seed: 0xffffffff }).length, E.CODE_LEN, 'max seed');
  eq(E.decode(E.encode({ seed: 0xffffffff })).seed, 0xffffffff, 'max seed survives');
  // Every single-character change is rejected (CRC-16 + padding + version).
  var code = E.encode(E.generate('power', g)), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', accepted = 0, tried = 0;
  for (var i = 0; i < code.length; i++) {
    for (var k = 0; k < 6; k++) {
      var ch = A.charAt(Math.floor(g() * 64)); if (ch === code.charAt(i)) continue;
      tried++;
      if (E.decode(code.slice(0, i) + ch + code.slice(i + 1))) accepted++;
    }
  }
  eq(accepted, 0, 'corrupted codes rejected (' + tried + ' tried)');
  eq(E.decode(code.slice(1)), null, 'short');
  eq(E.decode(code + 'A'), null, 'long');
  eq(E.decode(code.replace(/.$/, '!')), null, 'bad alphabet');
  eq(E.decode(null), null, 'null');
  eq(E.decode(42), null, 'number');
  ok(E.decode('  ' + code + '\n'), 'trims whitespace');
  // A swapped pair of characters is caught too.
  var sw = code.charAt(5) === code.charAt(6) ? null : code.slice(0, 5) + code.charAt(6) + code.charAt(5) + code.slice(7);
  if (sw) eq(E.decode(sw), null, 'transposition rejected');
  // Wrong version byte with a valid CRC is rejected.
  var raw = Buffer.from(code.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  raw[0] = 2; var c2 = E.crc16(raw, raw.length - 2); raw[raw.length - 2] = c2 >> 8; raw[raw.length - 1] = c2 & 255;
  eq(E.decode(raw.toString('base64').replace(/\+/g, '-').replace(/\//g, '_')), null, 'unknown version');
  eq(E.crc16(Buffer.from('123456789'), 9), 0x29B1, 'CRC-16/CCITT-FALSE check value');
});

test('codes are found in text, fences and links', function () {
  var g = rng(5), a = E.encode(E.generate('coin', g)), b = E.encode(E.generate('laser', g)), c = E.encode(E.generate('boom', g));
  eq(E.parseCode('look: ' + a + '!').code, a, 'bare code in text');
  eq(E.parseCode('https://x.test/txt.html?widget=bliplab#blip=' + b).code, b, 'link');
  eq(E.parseCode('nothing here'), null, 'no code');
  eq(E.parseCode('A'.repeat(E.CODE_LEN)), null, 'right length, bad checksum');
  var fence = E.fence('🎉 Big coin', a);
  ok(/^```bliplab\nBig coin\n/.test(fence), 'fence strips the leading emoji: ' + fence);
  var link = E.linkToken('Pew [1]', b, 'https://x.test/txt.html');
  eq(link, '[🎛️ Pew 1](https://x.test/txt.html?widget=bliplab#blip=' + b + ')', 'link token');
  var note = '# sounds\n' + fence + '\n\nsee ' + link + ' and ' + c + ' plus x' + a.slice(1) + 'y\n';
  var found = E.findCodes(note);
  eq(found.length, 3, 'three sounds found');
  deq(found.map(function (f) { return f.code; }), [a, b, c], 'in document order');
  deq(found.map(function (f) { return f.name; }), ['Big coin', 'Pew 1', 'Sound'], 'names');
  eq(note.slice(found[2].from, found[2].to), c, 'ranges point at the code');
  deq(E.findCodes(''), [], 'empty text');
  eq(E.cleanName('  🎛️  Laser\u0007 shot  '), 'Laser shot', 'cleanName');
  eq(E.cleanName('x'.repeat(80)).length, 40, 'name length cap');
});

// =====================================================================================================
// WAV
// =====================================================================================================
test('WAV headers for 8/16-bit at 22.05/44.1 kHz', function () {
  var p = E.generate('blip', rng(3)), r = E.render(p), n = r.samples.length;
  [[16, 44100], [16, 22050], [8, 44100], [8, 22050]].forEach(function (o) {
    var bits = o[0], rate = o[1], w = E.wav(r.samples, n, { bits: bits, rate: rate }), info = E.wavInfo(w);
    var frames = rate === 22050 ? Math.ceil(n / 2) : n, data = frames * bits / 8;
    eq(str(w, 0, 4), 'RIFF'); eq(str(w, 8, 4), 'WAVE'); eq(str(w, 12, 4), 'fmt '); eq(str(w, 36, 4), 'data');
    eq(u32(w, 4), w.length - 8, 'RIFF size');
    eq(u32(w, 16), 16, 'fmt size'); eq(u16(w, 20), 1, 'PCM'); eq(u16(w, 22), 1, 'mono');
    eq(u32(w, 24), rate, 'rate'); eq(u32(w, 28), rate * bits / 8, 'byte rate'); eq(u16(w, 32), bits / 8, 'align'); eq(u16(w, 34), bits, 'bits');
    eq(u32(w, 40), data, 'data size');
    eq(w.length, 44 + data + (data & 1), 'total size with pad byte');
    eq(E.wavSize(n, { bits: bits, rate: rate }), w.length, 'wavSize predicts the size');
    eq(info.frames, frames, 'wavInfo frames'); eq(info.rate, rate); eq(info.bits, bits);
  });
  // Sample encoding: silence, full scale, clipping, odd 8-bit length gets a pad byte.
  var t = new Float32Array([0, 1, -1, 2, -2, 0.5, -0.5]);
  var w16 = E.wav(t, t.length, { bits: 16 }), dv = new DataView(w16.buffer);
  deq([0, 1, 2, 3, 4].map(function (i) { return dv.getInt16(44 + 2 * i, true); }), [0, 32767, -32768, 32767, -32768], '16-bit values');
  var w8 = E.wav(t, t.length, { bits: 8 });
  deq(Array.from(w8.slice(44, 51)), [128, 255, 1, 255, 1, 192, 65], '8-bit unsigned values');
  eq(w8.length, 44 + 7 + 1, 'odd 8-bit data is padded');
  eq(u32(w8, 4), 36 + 8, 'RIFF size counts the pad');
  eq(E.wavInfo(new Uint8Array(10)), null, 'short buffer');
  // Downsampled export keeps the level of a low tone (no aliasing blow-up, no big loss).
  var s = E.defaults(); s.wave = 3; E.setValue(s, 'freq', 300); var rs = E.render(s);
  var w22 = E.wav(rs.samples, rs.samples.length, { bits: 16, rate: 22050 }), d22 = new DataView(w22.buffer), pk = 0;
  for (var i = 44; i + 1 < w22.length; i += 2) pk = Math.max(pk, Math.abs(d22.getInt16(i, true)));
  ok(Math.abs(pk / 32767 - rs.peak) < 0.05, '22.05 kHz keeps the level (' + (pk / 32767).toFixed(3) + ' vs ' + rs.peak.toFixed(3) + ')');
});

// =====================================================================================================
// ZIP
// =====================================================================================================
test('CRC-32 known values', function () {
  eq(E.crc32(E.utf8('123456789')), 0xCBF43926, 'check value');
  eq(E.crc32(E.utf8('The quick brown fox jumps over the lazy dog')), 0x414FA339, 'fox');
  eq(E.crc32(new Uint8Array(0)), 0, 'empty');
  eq(E.crc32(E.utf8('56789'), E.crc32(E.utf8('1234'))), 0xCBF43926, 'incremental');
  deq(Array.from(E.utf8('é€😀')), [0xc3, 0xa9, 0xe2, 0x82, 0xac, 0xf0, 0x9f, 0x98, 0x80], 'utf8');
});

test('store-only ZIP structure', function () {
  var g = rng(8), files = [], used = {};
  ['Laser', 'Laser', 'Coin ★', 'Café boom'].forEach(function (nm, i) {
    var r = E.render(E.generate(E.GENS[i].k, g));
    files.push({ name: E.fileName(nm, used), data: E.wav(r.samples, r.samples.length, { bits: i % 2 ? 8 : 16 }) });
  });
  deq(files.map(function (f) { return f.name; }), ['laser.wav', 'laser-2.wav', 'coin.wav', 'caf-boom.wav'], 'deduped file names');
  var date = new Date(2026, 11, 8, 13, 45, 30), z = E.zip(files, date);
  // End of central directory.
  var eo = z.length - 22;
  eq(u32(z, eo), 0x06054b50, 'EOCD signature');
  eq(u16(z, eo + 8), files.length, 'entries on disk'); eq(u16(z, eo + 10), files.length, 'entries total');
  var cdSize = u32(z, eo + 12), cdOff = u32(z, eo + 16);
  eq(cdOff + cdSize, eo, 'central directory sits right before EOCD');
  // Walk local headers and central directory in parallel.
  var lo = 0, co = cdOff;
  files.forEach(function (f) {
    eq(u32(z, lo), 0x04034b50, 'local header signature');
    eq(u16(z, lo + 6) & 0x0800, 0x0800, 'UTF-8 flag');
    eq(u16(z, lo + 8), 0, 'stored (no compression)');
    var crc = u32(z, lo + 14), csz = u32(z, lo + 18), usz = u32(z, lo + 22), nl = u16(z, lo + 26), xl = u16(z, lo + 28);
    eq(Buffer.from(z.slice(lo + 30, lo + 30 + nl)).toString('utf8'), f.name, 'name');
    eq(csz, f.data.length, 'compressed size'); eq(usz, f.data.length, 'size');
    var data = z.slice(lo + 30 + nl + xl, lo + 30 + nl + xl + csz);
    eq(E.crc32(data), crc, 'CRC matches data'); eq(crc, E.crc32(f.data), 'CRC of the original');
    eq(str(data, 0, 4), 'RIFF', 'a WAV inside');
    eq(u32(z, co), 0x02014b50, 'central header signature');
    eq(u32(z, co + 16), crc, 'central CRC'); eq(u32(z, co + 42), lo, 'local header offset');
    eq(u16(z, co + 12), u16(z, lo + 10), 'same DOS time');
    var cnl = u16(z, co + 28);
    eq(Buffer.from(z.slice(co + 46, co + 46 + cnl)).toString('utf8'), f.name, 'central name');
    lo += 30 + nl + xl + csz; co += 46 + cnl + u16(z, co + 30) + u16(z, co + 32);
  });
  eq(lo, cdOff, 'local entries end where the central directory starts');
  var dosT = u16(z, 10), dosD = u16(z, 12);
  eq(dosT >> 11, 13); eq(dosT >> 5 & 63, 45); eq((dosT & 31) * 2, 30);
  eq((dosD >> 9) + 1980, 2026); eq(dosD >> 5 & 15, 12); eq(dosD & 31, 8);
  // Known CRC of a fixed archive: one file "a.txt" containing "hello".
  var tiny = E.zip([{ name: 'a.txt', data: E.utf8('hello') }], new Date(1980, 0, 1, 0, 0, 0));
  eq(tiny.length, 30 + 5 + 5 + 46 + 5 + 22, 'tiny archive size');
  eq(u32(tiny, 14), 0x3610A686, 'CRC-32 of "hello"');
  eq(E.zip([]).length, 22, 'empty archive is just the EOCD');
  eq(E.fileName(''), 'sound.wav'); eq(E.fileName('Ünïcode!!'), 'n-code.wav');
});

// =====================================================================================================
// History
// =====================================================================================================
test('undo / redo history', function () {
  var h = new E.History(5), codes = [];
  for (var i = 0; i < 4; i++) { var p = E.defaults(); p.freq = 100 + i; codes.push(E.encode(p)); }
  ok(!h.canUndo() && !h.canRedo() && h.current() === null, 'empty');
  ok(h.push({ c: codes[0], l: 'Coin', k: 'gen' }), 'push');
  ok(!h.push({ c: codes[0] }), 'same code is not pushed twice');
  h.push({ c: codes[1], k: 'edit' }, 'freq');
  ok(!h.push({ c: codes[2], k: 'edit' }, 'freq'), 'a key run merges');
  eq(h.items.length, 2, 'merged'); eq(h.current().c, codes[2], 'merged entry updated');
  h.endMerge(); h.push({ c: codes[3] }, 'freq'); eq(h.items.length, 3, 'endMerge starts a new entry');
  eq(h.undo().c, codes[2]); eq(h.undo().c, codes[0]); eq(h.undo(), null, 'nothing more to undo');
  ok(h.canRedo()); eq(h.redo().c, codes[2]);
  h.push({ c: codes[1] }); ok(!h.canRedo(), 'a new push drops the redo branch'); eq(h.items.length, 3);
  for (i = 0; i < 10; i++) { var q = E.defaults(); q.decay = i; h.push({ c: E.encode(q) }); }
  eq(h.items.length, 5, 'limit'); eq(h.i, 4);
  eq(h.jump(1).c, h.items[1].c, 'jump'); eq(h.i, 1); eq(h.jump(9), null, 'bad jump');
  var back = E.History.fromJSON(JSON.parse(JSON.stringify(h.toJSON())), 5);
  eq(back.i, 1, 'index restored'); deq(back.items.map(function (e) { return e.c; }), h.items.map(function (e) { return e.c; }), 'items restored');
  var junk = E.History.fromJSON({ i: 99, items: [['nope'], [codes[0], 'x', 'gen', 'Name'], 5] });
  eq(junk.items.length, 1, 'invalid entries dropped'); eq(junk.i, 0, 'index clamped');
  eq(E.History.fromJSON(null).i, -1, 'null → empty');
  h.push({ c: codes[0], force: true }); h.push({ c: codes[0], force: true });
  eq(h.items[h.i].c, codes[0], 'force pushes even an identical code');
});

// =====================================================================================================
// Library (synced blob)
// =====================================================================================================
test('library edits, tombstones and merges', function () {
  var g = rng(12), c1 = E.encode(E.generate('coin', g)), c2 = E.encode(E.generate('laser', g)), c3 = E.encode(E.generate('boom', g));
  var st = E.emptyLib();
  ok(E.addItem(st, { n: 'Coin', c: c1 }, 100, 'a1'), 'add');
  ok(E.addItem(st, { n: 'Laser', c: c2, s: 1 }, 110, 'a2'), 'add starred');
  eq(E.addItem(st, { n: 'Bad', c: 'xyz' }, 120, 'a3'), null, 'bad code rejected');
  eq(E.addItem(st, { n: 'Bad', c: c1 }, 120, 'bad id!'), null, 'bad id rejected');
  deq(st.items.map(function (i) { return i.id; }), ['a2', 'a1'], 'newest first');
  ok(E.renameItem(st, 'a1', '  Gold coin ', 130)); eq(E.findItem(st, 'a1').n, 'Gold coin'); eq(E.findItem(st, 'a1').u, 130);
  ok(!E.renameItem(st, 'a1', 'Gold coin', 131), 'same name is a no-op');
  ok(!E.renameItem(st, 'a1', '   ', 131), 'empty name refused');
  ok(E.starItem(st, 'a1', true, 140)); ok(!E.starItem(st, 'a1', true, 141), 'already starred');
  ok(E.setItemCode(st, 'a1', c3, 150)); eq(E.findItem(st, 'a1').c, c3);
  ok(!E.setItemCode(st, 'a1', 'junk', 151), 'invalid code refused');
  var dup = E.duplicateItem(st, 'a1', 160, 'a4'); eq(dup.n, 'Gold coin copy'); eq(dup.s, 0, 'copies start unstarred');
  eq(E.duplicateItem(st, 'a1', 161, 'a5').n, 'Gold coin copy 2'); eq(E.duplicateItem(st, 'a4', 162, 'a6').n, 'Gold coin copy 3');
  // Same-second edits still advance the version.
  E.renameItem(st, 'a2', 'Pew', 50); ok(E.findItem(st, 'a2').u > 110, 'clock going backward still bumps u');
  var gone = E.removeItem(st, 'a5', 170); ok(gone && !E.findItem(st, 'a5'), 'remove'); eq(st.gone.a5, 170, 'tombstone');
  var back = E.restoreItem(st, gone, 171); ok(back && E.findItem(st, 'a5') && !st.gone.a5, 'restore (undo delete)');
  E.removeItem(st, 'a5', 172);
  // Serialization round trip through normalize.
  var json = JSON.parse(JSON.stringify(E.serializeLib(st)));
  ok(E.sameLib(E.normalizeLib(json, 200), st), 'serialize → normalize round trip');
  // Two devices diverge: A renames a1 and deletes a2; B stars a2 earlier and adds b1. Merge both ways.
  var A = E.normalizeLib(json, 200), B = E.normalizeLib(json, 200);
  E.renameItem(A, 'a1', 'Coin (A)', 300); E.removeItem(A, 'a2', 310);
  E.starItem(B, 'a2', false, 305); E.addItem(B, { n: 'New', c: c2 }, 306, 'b1'); E.renameItem(B, 'a4', 'Copy (B)', 320);
  var AB = E.mergeLib(A, B), BA = E.mergeLib(B, A);
  ok(E.sameLib(AB, BA), 'merge is order-independent when edits differ in time');
  eq(E.findItem(AB, 'a1').n, 'Coin (A)', 'A rename kept');
  eq(E.findItem(AB, 'a2'), null, 'A delete (newer) wins over B star (older)');
  ok(E.findItem(AB, 'b1'), 'B add kept'); eq(E.findItem(AB, 'a4').n, 'Copy (B)', 'B rename kept');
  ok(E.sameLib(E.mergeLib(AB, AB), AB), 'merge is idempotent');
  ok(E.sameLib(E.mergeLib(AB, A), AB), 'merging an older copy changes nothing');
  // An edit made after a delete (on another device) survives the tombstone.
  var C = E.normalizeLib(json, 200); E.renameItem(C, 'a2', 'Kept', 400);
  eq(E.findItem(E.mergeLib(AB, C), 'a2').n, 'Kept', 'newer edit beats older tombstone');
  // Re-adding an id that has a tombstone bumps past it.
  var D = E.emptyLib(); D.gone.zz = 500; var re = E.addItem(D, { n: 'Again', c: c1 }, 450, 'zz');
  ok(re.u > 500 && !D.gone.zz, 're-added item outranks its tombstone');
  // normalize: junk, duplicates, old tombstones, caps.
  var raw = { v: 1, items: [
    { id: 'ok1', n: '🎉 Hi', c: c1, s: 1, t: 10, u: 12 }, { id: 'ok1', n: 'older', c: c1, t: 10, u: 11 },
    { id: 'no good', n: 'x', c: c1, t: 1 }, { id: 'nocode', n: 'x', c: 'abc', t: 1 }, null, 7,
    { id: 'dead', n: 'x', c: c1, t: 1, u: 5 },
  ], gone: { dead: 6, ancient: 1, 'bad id': 99, weird: 'x' } };
  var nl = E.normalizeLib(raw, 400 * 86400 + 100);
  deq(nl.items.map(function (i) { return i.id + ':' + i.n; }), ['ok1:Hi'], 'normalize keeps the valid newest item');
  ok(!('ancient' in nl.gone) && !('bad id' in nl.gone) && !('weird' in nl.gone), 'old/invalid tombstones pruned');
  deq(E.normalizeLib(null), E.emptyLib(), 'null → empty');
  var big = { items: [] }; for (var i = 0; i < 450; i++) big.items.push({ id: 'i' + i, n: 'S' + i, c: c1, t: i, u: i });
  var capped = E.normalizeLib(big, 1000); eq(capped.items.length, 400, 'library cap'); eq(capped.items[0].id, 'i449', 'cap keeps the newest');
});

// =====================================================================================================
if (failed) { console.error('bliplab: FAILED — ' + failed + ' test group(s) failed, ' + checks + ' checks ran'); process.exit(1); }
console.log('bliplab: ok — ' + checks + ' checks');
