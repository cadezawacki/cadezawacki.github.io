// Ambience Mixer tests — node txt/widgets/ambience/ambience.test.js
// The Model (catalog, mixes, presets, saved-mix store + merge, timer math,
// event schedulers) and the engine's DSP (noise beds, textures, one-shots),
// plus the engine's graph on a stand-in AudioContext.
'use strict';
var M = require('./ambience.js');
var S = require('./ambience-synth.js');
var D = S.DSP;

var n = 0, failed = 0;
function ok(c, msg) { n++; if (!c) { failed++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function near(a, b, tol, msg) { ok(Math.abs(a - b) <= tol, msg + ' (got ' + a + ', want ' + b + ' ± ' + tol + ')'); }
function deq(a, b, msg) { eq(JSON.stringify(a), JSON.stringify(b), msg); }
function take(g, k) { var o = []; for (var i = 0; i < k; i++) o.push(g.next()); return o; }
function until(g, secs) { var o = [], e; while ((e = g.next()).t < secs) o.push(e); return o; }
function mean(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }
function finite(a) { for (var i = 0; i < a.length; i++) if (!isFinite(a[i])) return false; return true; }

// ---------------------------------------------------------------------------
// catalog
// ---------------------------------------------------------------------------
(function () {
  eq(M.LAYERS.length, 15, '15 layers');
  var ids = {}, groups = {}, hues = { blue: 1, teal: 1, purple: 1, green: 1, orange: 1, amber: 1, pink: 1, neutral: 1 };
  M.GROUPS.forEach(function (g) { groups[g.id] = 1; });
  M.LAYERS.forEach(function (L) {
    ok(!ids[L.id], 'unique layer id ' + L.id); ids[L.id] = 1;
    ok(groups[L.group], L.id + ' has a known group');
    ok(hues[L.hue], L.id + ' has a theme hue');
    ok(L.icon && L.name, L.id + ' has a name and icon');
    ok(L.vol > 0 && L.vol <= 1, L.id + ' default volume in range');
    if (L.vary.opts) ok(M.optIds(L.id).indexOf(L.vary.def) >= 0, L.id + ' default choice is one of its options');
    else ok(L.vary.def >= 0 && L.vary.def <= 1 && L.vary.lo && L.vary.hi, L.id + ' slider variation has a default and end labels');
    ok(S.DEFS[L.id], L.id + ' has an engine definition');
    if (S.DEFS[L.id].gen) { ok(typeof M.GENS[S.DEFS[L.id].gen] === 'function', L.id + ' scheduler exists'); ok(typeof S.DEFS[L.id].play === 'function', L.id + ' plays its events'); }
    ok(S.DEFS[L.id].trim > 0, L.id + ' has a level trim');
  });
  eq(M.layerLabel('patter', 'roof'), 'Rain on tin roof', 'patter label follows the surface');
  eq(M.layerLabel('noise', 'brown'), 'Brown noise', 'noise label follows the color');
  eq(M.layerLabel('clock', 'pocket'), 'Pocket watch', 'pocket watch label');
  eq(M.layerLabel('clock', 'grand'), 'Grandfather clock', 'grandfather clock label');
  eq(M.layerLabel('drizzle', 0.3), 'Light rain', 'slider layers keep their name');
  eq(M.layerLabel('nope', 1), '', 'unknown layer label');
  eq(M.isChoice('noise'), true, 'noise is a choice'); eq(M.isChoice('wind'), false, 'wind is a slider');
  eq(M.optLabel('patter', 'tent'), 'Tent', 'option label');
})();

// ---------------------------------------------------------------------------
// mix state + serialization
// ---------------------------------------------------------------------------
(function () {
  var e = M.emptyMix();
  eq(Object.keys(e).length, 15, 'empty mix has every layer');
  ok(M.IDS.every(function (id) { return e[id].on === false; }), 'empty mix: all off');
  eq(e.wind.vol, M.layer('wind').vol, 'defaults: volume'); eq(e.noise.vary, 'pink', 'defaults: choice');
  var m = M.normalizeMix({ wind: { on: true, vol: 3, vary: -1 }, noise: { on: 'yes', vol: '0.333', vary: 'purple' }, rain: { on: true }, drizzle: { on: true, vol: 'x', vary: '' } });
  eq(m.wind.vol, 1, 'volume clamps high'); eq(m.wind.vary, 0, 'variation clamps low');
  eq(m.noise.on, false, 'only true turns a layer on'); eq(m.noise.vol, 0.33, 'numeric strings, rounded to 0.01');
  eq(m.noise.vary, 'pink', 'unknown choice → default');
  eq(m.drizzle.vol, M.layer('drizzle').vol, 'junk volume → default'); eq(m.drizzle.vary, M.layer('drizzle').vary.def, 'empty string → default');
  ok(!('rain' in m), 'unknown layers dropped');
  deq(M.normalizeMix(null), M.emptyMix(), 'null → empty mix');
  deq(M.normalizeMix([1, 2]), M.emptyMix(), 'array → empty mix');
  var x = M.emptyMix();
  x.fire.on = true; x.fire.vol = 0.8; x.fire.vary = 0.25; x.clock.on = true; x.clock.vary = 'grand'; x.wind.vol = 0.12;
  var enc = M.encodeLayers(x);
  deq(enc, { fire: [0.8, 0.25], clock: [0.4, 'grand'] }, 'encode keeps only layers that are on');
  var dec = M.decodeLayers(JSON.parse(JSON.stringify(enc)), x);
  ok(M.sameSound(dec, x), 'encode → JSON → decode: same sound');
  eq(dec.wind.vol, 0.12, 'decode keeps the base settings of layers that are off');
  eq(M.decodeLayers({ fire: 'loud', wind: [0.5, 0.5] }, null).fire.on, false, 'decode ignores malformed entries');
  eq(M.decodeLayers({ fire: [0.5] }, null).fire.vary, M.layer('fire').vary.def, 'decode fills a missing variation');
  var y = M.cloneMix(x);
  y.fire.vol = 0.804; ok(M.sameSound(x, y), 'sameSound tolerates rounding');
  y.fire.vol = 0.82; ok(!M.sameSound(x, y), 'sameSound sees a volume change');
  y = M.cloneMix(x); y.clock.vary = 'wall'; ok(!M.sameSound(x, y), 'sameSound sees a choice change');
  y = M.cloneMix(x); y.wind.vol = 0.9; ok(M.sameSound(x, y), 'settings of layers that are off do not matter');
  y = M.cloneMix(x); y.rain = 1; y.fire.on = false; ok(!M.sameSound(x, y), 'sameSound sees a layer turned off');
  deq(M.summary(x), ['Fireplace', 'Grandfather clock'], 'summary in catalog order with variation names');
  deq(M.activeIds(x), ['fire', 'clock'], 'activeIds');
})();

// ---------------------------------------------------------------------------
// presets
// ---------------------------------------------------------------------------
(function () {
  ok(M.PRESETS.length >= 6, 'at least six presets');
  ['Rainy café', 'Cabin by the fire', 'Night train', 'Beach at dusk', 'Deep focus', 'Thunderstorm'].forEach(function (nm) {
    ok(M.PRESETS.some(function (p) { return p.name === nm; }), 'preset ' + nm);
  });
  var seen = {}, moods = {};
  M.MOODS.forEach(function (m) { moods[m.id] = 1; });
  M.PRESETS.forEach(function (p) {
    ok(!seen[p.id], 'unique preset id ' + p.id); seen[p.id] = 1;
    ok(moods[p.mood] && p.mood !== 'all', p.id + ' has a mood');
    ok(p.desc && p.desc.length <= 48, p.id + ' has a short description');
    var ks = Object.keys(p.l);
    ok(ks.length >= 2 && ks.every(function (k) { return M.layer(k); }), p.id + ' uses known layers');
    var norm = M.encodeLayers(M.decodeLayers(p.l, null));
    ok(ks.every(function (k) { return JSON.stringify(norm[k]) === JSON.stringify(p.l[k]); }), p.id + ' layers are already normalized');
    var base = M.emptyMix(); base.wind.vol = 0.05; base.train.on = true;
    var a = M.applyPreset(base, p.id);
    deq(M.activeIds(a), M.IDS.filter(function (id) { return id in p.l; }), p.id + ' turns on exactly its layers');
    if (!('wind' in p.l)) eq(a.wind.vol, 0.05, p.id + ' leaves other layers’ settings alone');
    eq(M.matchPreset(a), p.id, p.id + ' is recognized');
  });
  var r = M.applyPreset(M.emptyMix(), 'rainy-cafe');
  r.cafe.vol = 0.1;
  eq(M.matchPreset(r), null, 'an edited preset no longer matches');
  deq(M.applyPreset(M.emptyMix(), 'nope'), M.emptyMix(), 'unknown preset: mix unchanged');
  eq(M.preset('nope'), null, 'unknown preset lookup');
  eq(M.preset('hasOwnProperty'), null, 'prototype keys are not presets');
})();

// ---------------------------------------------------------------------------
// saved mixes: store, edits, merge
// ---------------------------------------------------------------------------
(function () {
  var T = 1800000000, mixA = M.applyPreset(M.emptyMix(), 'night-train'), mixB = M.applyPreset(M.emptyMix(), 'deep-focus');
  var s = M.emptyStore();
  var a = M.addSaved(s, '  Sleeper\ncar  ', mixA, T, 'mA');
  eq(a.id, 'mA', 'add with a chosen id'); eq(a.name, 'Sleeper car', 'names are cleaned');
  var b = M.addSaved(s, '', mixB, T + 5, 'mB');
  eq(b.name, 'My mix', 'empty name → My mix');
  eq(M.addSaved(s, 'x', M.emptyMix(), T), false, 'cannot save a silent mix');
  var c = M.addSaved(s, 'dup id', mixB, T + 6, 'mA');
  ok(c.id !== 'mA' && /^m[a-z0-9]{10}$/.test(c.id), 'a taken id gets a fresh one');
  deq(s.mixes.map(function (m) { return m.id; }), ['mA', 'mB', c.id], 'kept in creation order');
  eq(M.cleanName('x'.repeat(80)).length, 40, 'names capped at 40');
  // round-trip
  var ser = JSON.parse(JSON.stringify(M.serializeStore(s)));
  ok(M.sameStore(M.normalizeStore(ser, T + 10), s), 'serialize → JSON → normalize round-trips');
  ok(M.sameSound(M.decodeLayers(M.findSaved(s, 'mA').l, null), mixA), 'saved layers decode to the same sound');
  // edits
  var u = M.updateSaved(s, 'mA', mixB, T + 1);
  eq(u.u, T + 1, 'update bumps the edit time'); ok(M.sameSound(M.decodeLayers(u.l, null), mixB), 'update stores the new layers');
  eq(M.updateSaved(s, 'mA', mixB, T).u, T + 2, 'an edit time never goes backwards (clock skew)');
  eq(M.updateSaved(s, 'zz', mixB, T), false, 'update unknown → false');
  eq(M.renameSaved(s, 'mB', 'Brown and rain', T + 20).name, 'Brown and rain', 'rename');
  eq(M.renameSaved(s, 'mB', 'Brown and rain', T + 21), false, 'rename to the same name → false');
  eq(M.renameSaved(s, 'mB', '   ', T + 21), false, 'rename to blank → false');
  ok(M.deleteSaved(s, c.id, T + 30), 'delete');
  ok(!M.findSaved(s, c.id) && s.gone[c.id] === T + 30, 'delete leaves a tombstone');
  eq(M.deleteSaved(s, c.id, T + 31), false, 'delete twice → false');
  var again = M.addSaved(s, 'back', mixA, T + 40, c.id);
  ok(again.id === c.id && !(c.id in s.gone), 're-adding an id clears its tombstone');
  // normalize: junk in, sane out
  var junk = M.normalizeStore({
    v: 1, gone: { mX: T, 'bad id!': T, mOld: 5 },
    mixes: [null, { id: 'mX', name: 'dead', l: { fire: [0.5, 0.5] }, c: T - 9, u: T - 1 }, { id: 'mY', name: '', l: { fire: [0.5, 0.5] }, c: T, u: 3 },
      { id: 'mY', name: 'twice', l: { fire: [1, 1] }, c: T, u: T }, { id: 'mZ', name: 'silent', l: {}, c: T }, { id: '../x', l: { fire: [1, 1] } },
      { id: 'mW', name: 'ok', l: { fire: [2, 'x'], bogus: [1, 1] }, c: 'nope' }]
  }, T);
  deq(junk.mixes.map(function (m) { return m.id; }), ['mW', 'mY'], 'normalize drops junk, duplicates, silent and tombstoned mixes');
  deq(junk.mixes[0].l, { fire: [1, 0.5] }, 'normalize cleans layer values');
  eq(junk.mixes[1].u, T, 'edit time never before creation time');
  ok(!('mOld' in junk.gone) && !('bad id!' in junk.gone) && junk.gone.mX === T, 'old and malformed tombstones dropped');
  deq(M.normalizeStore('garbage', T), M.emptyStore(), 'garbage → empty store');
  var many = { mixes: [] };
  for (var i = 0; i < 70; i++) many.mixes.push({ id: 'm' + i, name: 'n', l: { wind: [0.5, 0.5] }, c: i, u: i });
  eq(M.normalizeStore(many, T).mixes.length, M.MAX_MIXES, 'capped at MAX_MIXES');
  var full = M.normalizeStore(many, T);
  eq(M.addSaved(full, 'one more', mixA, T), false, 'cannot add past the cap');
})();
(function () {
  var T = 1800000000, A = M.applyPreset(M.emptyMix(), 'night-train'), B = M.applyPreset(M.emptyMix(), 'beach-dusk'), C = M.applyPreset(M.emptyMix(), 'tin-roof');
  function store(list, gone) { return M.normalizeStore({ mixes: list, gone: gone || {} }, T + 1000); }
  function ent(id, name, mix, c, u) { return { id: id, name: name, l: M.encodeLayers(mix), c: c, u: u }; }
  var base = [ent('m1', 'One', A, T, T), ent('m2', 'Two', B, T + 1, T + 1)];
  // device L renames m1 later; device R edits m2 later and adds m3
  var L = store([ent('m1', 'One (L)', A, T, T + 50), ent('m2', 'Two', B, T + 1, T + 1)]);
  var R = store([ent('m1', 'One', A, T, T), ent('m2', 'Two', C, T + 1, T + 60), ent('m3', 'Three', C, T + 70, T + 70)]);
  var LR = M.mergeStores(L, R, T + 1000), RL = M.mergeStores(R, L, T + 1000);
  eq(M.findSaved(LR, 'm1').name, 'One (L)', 'merge: newer rename wins');
  ok(M.sameSound(M.decodeLayers(M.findSaved(LR, 'm2').l, null), C), 'merge: newer layer edit wins');
  ok(!!M.findSaved(LR, 'm3'), 'merge: new mixes from either side kept');
  ok(M.sameStore(LR, RL), 'merge is order-independent when edit times differ');
  ok(M.sameStore(M.mergeStores(LR, LR, T + 1000), LR), 'merge is idempotent');
  ok(M.sameStore(M.mergeStores(M.mergeStores(L, R, T + 1000), R, T + 1000), LR), 'merging the same remote twice changes nothing');
  // ties go to the remote copy
  var L2 = store([ent('m1', 'Left', A, T, T + 5)]), R2 = store([ent('m1', 'Right', A, T, T + 5)]);
  eq(M.findSaved(M.mergeStores(L2, R2, T + 1000), 'm1').name, 'Right', 'tie → remote wins');
  // deletions
  var Ld = store([ent('m2', 'Two', B, T + 1, T + 1)], { m1: T + 40 });
  var mD = M.mergeStores(Ld, store(base), T + 1000);
  ok(!M.findSaved(mD, 'm1') && mD.gone.m1 === T + 40, 'merge: a delete beats an older copy');
  var Re = store([ent('m1', 'Edited after delete', A, T, T + 90)]);
  var mE = M.mergeStores(Ld, Re, T + 1000);
  eq(M.findSaved(mE, 'm1') && M.findSaved(mE, 'm1').name, 'Edited after delete', 'merge: an edit newer than the delete survives');
  var Rg = store([], { m1: T + 10 }), Lg = store([], { m1: T + 30 });
  eq(M.mergeStores(Lg, Rg, T + 1000).gone.m1, T + 30, 'merge keeps the newest tombstone');
  // a remote copy that lost this device's edit (the shadow case): merge puts it back
  var shadow = M.normalizeStore(M.serializeStore(L), T + 1000), remoteOld = store(base);
  eq(M.findSaved(M.mergeStores(shadow, remoteOld, T + 1000), 'm1').name, 'One (L)', 'shadow edits survive an older remote overwrite');
  eq(M.mergeStores(M.emptyStore(), M.emptyStore(), T).mixes.length, 0, 'merge of empties');
})();

// ---------------------------------------------------------------------------
// timer + fade math
// ---------------------------------------------------------------------------
(function () {
  eq(M.fadeLen(0), 0, 'no timer, no fade');
  eq(M.fadeLen(600), 72, 'fade is 12 % of the timer');
  eq(M.fadeLen(60), 20, 'fade at least 20 s');
  eq(M.fadeLen(8 * 3600), 300, 'fade at most 5 min');
  var tot = 1800, f = M.fadeLen(tot), fs = tot - f;
  eq(M.timerGain(0, tot), 1, 'full level at the start');
  eq(M.timerGain(fs, tot), 1, 'full level until the fade');
  eq(M.timerGain(tot, tot), 0, 'silent at the end');
  eq(M.timerGain(tot + 5, tot), 0, 'silent after the end');
  eq(M.timerGain(123, 0), 1, 'no timer → always full');
  near(20 * Math.log10(M.timerGain(fs + f / 2, tot)), -M.FADE_DB / 2, 1e-9, 'fade is linear in decibels (halfway = half the dB)');
  near(20 * Math.log10(M.timerGain(fs + f / 4, tot)), -M.FADE_DB / 4, 1e-9, 'quarter of the way = quarter of the dB');
  var prev = 2, mono = true;
  for (var s = 0; s < tot; s += 7) { var g = M.timerGain(s, tot); if (g > prev + 1e-12) mono = false; prev = g; }
  ok(mono, 'gain never rises');
  near(M.timerGain(tot - 1e-6, tot), M.FADE_FLOOR, 1e-6, 'the fade ends at the floor, then cuts');
  eq(M.timerGain(10, 30, 100), M.timerGain(10, 30, 30), 'fade longer than the timer is capped');
  // the automation plan
  deq(M.fadePlan(5, 0), [[5, 1, 'set']], 'plan without a timer');
  deq(M.fadePlan(100, tot), [[100, 1, 'set'], [fs, 1, 'set'], [tot, M.FADE_FLOOR, 'exp'], [tot, 0, 'set']], 'plan before the fade');
  var mid = M.fadePlan(fs + 10, tot);
  eq(mid.length, 3, 'plan inside the fade has no hold point');
  near(mid[0][1], M.timerGain(fs + 10, tot), 1e-12, 'plan starts at the current fade level');
  eq(mid[1][2], 'exp', 'then ramps exponentially');
  deq(M.fadePlan(tot + 1, tot), [[tot + 1, 0, 'set']], 'plan after the end');
  // exponential automation between the plan's points reproduces timerGain
  var p = M.fadePlan(fs + 30, tot), t0 = p[0][0], v0 = p[0][1], t1 = p[1][0], v1 = p[1][1], tm = fs + 100;
  near(v0 * Math.pow(v1 / v0, (tm - t0) / (t1 - t0)), M.timerGain(tm, tot), 1e-9, 'exp ramp matches timerGain');
  eq(M.fmtClock(0), '0:00', 'clock 0'); eq(M.fmtClock(59.2), '1:00', 'clock rounds up');
  eq(M.fmtClock(3725), '1:02:05', 'clock with hours'); eq(M.fmtClock(-4), '0:00', 'clock never negative');
  eq(M.timerLabel(0), 'Off', 'timer label off'); eq(M.timerLabel(45), '45 min', 'minutes');
  eq(M.timerLabel(90), '1.5 h', 'hour and a half'); eq(M.timerLabel(480), '8 h', 'hours');
  ok(M.TIMERS[0] === 0 && M.TIMERS.every(function (v, i) { return !i || v > M.TIMERS[i - 1]; }), 'timer choices ascend from Off');
})();

// ---------------------------------------------------------------------------
// event schedulers (seeded)
// ---------------------------------------------------------------------------
(function () {
  // determinism + strictly increasing time for every scheduler
  Object.keys(M.GENS).forEach(function (k) {
    var v = { clock: 'wall' }[k] || 0.5;
    var a = take(M.GENS[k](42, v), 60), b = take(M.GENS[k](42, v), 60), c = take(M.GENS[k](43, v), 60);
    deq(a, b, k + ': same seed, same events');
    ok(JSON.stringify(a) !== JSON.stringify(c), k + ': another seed, other events');
    var inc = true;
    for (var i = 1; i < a.length; i++) if (!(a[i].t >= a[i - 1].t)) inc = false;
    ok(inc, k + ': event times never go back');
    ok(a[0].t >= 0 && finite(a.map(function (e) { return e.t; })), k + ': times finite and ≥ 0');
  });
})();
(function () {   // thunder
  var g = M.thunderGen(7, 0.5), ev = take(g, 400), first = ev[0].t, gaps = [];
  ok(first >= 2 && first <= 8, 'first rumble within 2–8 s');
  for (var i = 1; i < ev.length; i++) gaps.push(ev[i].t - ev[i - 1].t);
  ok(gaps.every(function (x) { return x >= 4 && x <= 100; }), 'gaps between 4 and 100 s');
  var mg = mean(gaps);
  ok(mg > 22 && mg < 40, 'mean gap about half a minute (' + mg.toFixed(1) + ' s)');
  ok(ev.some(function (e, i) { return i && e.t - ev[i - 1].t < 9; }), 'now and then a quick second roll');
  ok(ev.every(function (e) { return e.dist >= 0 && e.dist <= 1 && e.gain > 0 && e.gain <= 1 && Math.abs(e.pan) <= 0.6; }), 'thunder fields in range');
  ok(ev.every(function (e) { return !(e.crack > 0) || e.dist < 0.45; }) && ev.every(function (e) { return e.dist >= 0.4 || e.crack > 0; }), 'a crack only when it is near');
  var close = take(M.thunderGen(9, 0.05), 200), far = take(M.thunderGen(9, 0.95), 200);
  ok(mean(close.map(function (e) { return e.dist; })) < 0.15 && mean(far.map(function (e) { return e.dist; })) > 0.85, 'distance follows the slider');
  ok(mean(far.map(function (e) { return e.dur; })) > mean(close.map(function (e) { return e.dur; })) * 1.6, 'far thunder rolls longer');
  ok(mean(close.map(function (e) { return e.gain; })) > mean(far.map(function (e) { return e.gain; })) * 1.6, 'near thunder is louder');
  var live = M.thunderGen(11, 0.95); take(live, 20); live.vary = 0.05;
  ok(mean(take(live, 50).map(function (e) { return e.dist; })) < 0.2, 'moving the slider shapes what follows');
  var env = M.thunderEnvelope(5, 8, 0.4, 256), mx = 0;
  for (var j = 0; j < env.length; j++) mx = Math.max(mx, env[j]);
  ok(env.length === 256 && env[0] === 0 && env[255] === 0, 'envelope starts and ends silent');
  near(mx, 1, 1e-6, 'envelope peaks at 1');
  ok(Array.prototype.every.call(env, function (x) { return x >= 0 && x <= 1; }), 'envelope within 0..1');
  deq(Array.from(M.thunderEnvelope(5, 8, 0.4, 64)), Array.from(M.thunderEnvelope(5, 8, 0.4, 64)), 'envelope deterministic');
})();
(function () {   // birds
  function stats(v) {
    var ev = until(M.birdsGen(21, v), 600), who = {};
    ev.forEach(function (e) { who[e.bird] = 1; });
    return { per: ev.length / 10, birds: Object.keys(who).length, ev: ev };
  }
  var lo = stats(0), hi = stats(1);
  eq(lo.birds, 2, 'sparse: two birds sing');
  eq(hi.birds, 7, 'chorus: seven birds sing');
  ok(hi.per > lo.per * 3, 'a chorus sings far more often (' + lo.per.toFixed(1) + ' → ' + hi.per.toFixed(1) + ' songs/min)');
  var last = {}, overl = false;
  hi.ev.forEach(function (e) { if (last[e.bird] != null && e.t < last[e.bird] - 1e-9) overl = true; last[e.bird] = e.t + e.dur; });
  ok(!overl, 'a bird never starts a song before its last one ends');
  var props = {};
  hi.ev.forEach(function (e) {
    var p = props[e.bird];
    if (!p) props[e.bird] = { sp: e.sp, pan: e.pan, dist: e.dist };
    else if (p.sp !== e.sp || p.pan !== e.pan || p.dist !== e.dist) props[e.bird].moved = true;
  });
  ok(Object.keys(props).every(function (k) { return !props[k].moved; }), 'each bird keeps its species and place');
  ok(hi.ev.every(function (e) { return e.notes.length && e.notes.every(function (q) { return q.at >= 0 && q.dur > 0 && q.f0 > 200 && q.f0 < 8000 && q.f1 > 200 && q.amp > 0 && q.amp <= 1; }); }), 'songs are well formed');
  var first2 = take(M.birdsGen(21, 1), 2);
  ok(first2.every(function (e) { return e.sp !== 'cooer'; }), 'the first songs are never the dove');
  M.SPECIES.forEach(function (sp) {
    var notes = M.makeSong(M.rng(3), sp, 3000);
    ok(notes.length >= 1 && M.songLen(notes) > 0 && M.songLen(notes) < 3, sp + ' song has notes and a sane length');
  });
  var g = M.birdsGen(4, 0); take(g, 5); g.vary = 1;
  var who = {}; until(g, 400).forEach(function (e) { who[e.bird] = 1; });
  eq(Object.keys(who).length, 7, 'raising activity mid-stream brings more birds in');
})();
(function () {   // train
  var g = M.trainGen(3, 0.5), ev = take(g, 400), v = M.trainSpeed(0.5);
  for (var i = 0; i < 400; i += 4) {
    var j = ev.slice(i, i + 4);
    ok(j[0].near && j[1].near && !j[2].near && !j[3].near && j[0].axle === 0 && j[1].axle === 1, 'joint ' + i / 4 + ': near pair then far pair');
    near(j[1].t - j[0].t, M.AXLE / v, M.AXLE / v * 0.011, 'axle gap = 2.5 m at speed');
    near(j[2].t - j[0].t, M.BOGIE / v, M.BOGIE / v * 0.011, 'bogie gap = 17 m at speed');
    ok(j[2].vel < j[0].vel && j[3].vel < j[1].vel, 'the far bogie is quieter');
    if (i) near(j[0].t - ev[i - 4].t, M.RAIL / v, M.RAIL / v * 0.035, 'one joint per 25 m rail');
  }
  eq(M.trainSpeed(0), 12, 'slowest 12 m/s'); eq(M.trainSpeed(1), 42, 'fastest 42 m/s');
  var slow = until(M.trainGen(3, 0), 60).length, fast = until(M.trainGen(3, 1), 60).length;
  ok(fast > slow * 3, 'a fast train clacks more often (' + slow + ' → ' + fast + ' per minute)');
  var live = M.trainGen(5, 0); take(live, 8); live.vary = 1;
  var later = take(live, 16);
  near(later[13].t - later[12].t, M.AXLE / M.trainSpeed(1), 0.003, 'speed change applies at the next joint');
  ok(ev.every(function (e) { return e.pitch > 0.7 && e.pitch < 1.2 && e.vel > 0 && e.vel <= 1.05; }), 'clack fields in range');
})();
(function () {   // clock, waves, café, fire
  var w = take(M.clockGen(1, 'wall'), 61);
  near((w[60].t - w[0].t) / 60, 1, 0.002, 'wall clock: one beat a second');
  ok(w.every(function (e, i) { return e.tock === (i % 2 === 1); }), 'tick, tock, tick…');
  ok(Math.abs((w[2].t - w[1].t) - (w[1].t - w[0].t)) > 0.01, 'a slight beat error (it sounds mechanical)');
  var p = take(M.clockGen(1, 'pocket'), 51);
  near((p[50].t - p[0].t) / 50, 0.2, 0.001, 'pocket watch: five beats a second');
  eq(p[0].kind, 'pocket', 'kind follows the choice');
  var cg = M.clockGen(1, 'wall'); take(cg, 3); cg.vary = 'grand'; eq(cg.next().kind, 'grand', 'clock choice switches live');
  var wv = take(M.wavesGen(8, 0.5), 300), gaps = [];
  for (var i = 1; i < wv.length; i++) gaps.push(wv[i].t - wv[i - 1].t);
  ok(gaps.every(function (x) { return x >= 5.5 && x <= 11; }), 'a wave every 6–11 s at medium size');
  ok(wv.every(function (e) { return e.size >= 0 && e.size <= 1 && e.swell > 0 && e.wash > 0; }), 'wave fields in range');
  ok(mean(take(M.wavesGen(8, 1), 100).map(function (e) { return e.size; })) > mean(take(M.wavesGen(8, 0), 100).map(function (e) { return e.size; })) * 2, 'surf is bigger than lapping');
  var cf = until(M.cafeGen(2, 0.5), 3600), kinds = {};
  cf.forEach(function (e) { kinds[e.kind] = (kinds[e.kind] || 0) + 1; });
  ok(kinds.cup && kinds.glass && kinds.spoon && kinds.plate && kinds.steam, 'café: cups, glasses, spoons, plates and the steamer');
  ok(kinds.steam >= 20 && kinds.steam <= 60, 'the steamer now and then (' + kinds.steam + ' an hour)');
  ok(until(M.cafeGen(2, 1), 600).length > until(M.cafeGen(2, 0), 600).length * 2.5, 'a busy café clinks more');
  ok(cf.filter(function (e) { return e.kind === 'spoon'; }).every(function (e) { return e.n >= 3 && e.n <= 8; }), 'a spoon stirs 3–8 times');
  var fr = until(M.fireGen(6, 0.5), 3600), st = fr.filter(function (e) { return e.kind === 'settle'; }), sg = [];
  for (i = 1; i < st.length; i++) sg.push(st[i].t - st[i - 1].t);
  ok(sg.length > 20 && sg.every(function (x) { return x >= 40 && x <= 120.5; }), 'a log settles every 40–120 s');
  ok(until(M.fireGen(6, 1), 600).length > until(M.fireGen(6, 0), 600).length * 2, 'a roaring fire pops more');
})();
(function () {   // crickets
  var p = M.cricketPattern(12, 8, {});
  ok(p.times.every(function (t) { return t >= 0 && t < 8; }), 'cricket syllables inside the loop');
  ok(p.times.every(function (t, i) { return !i || t >= p.times[i - 1]; }), 'sorted');
  near(p.period * Math.round(8 / p.period), 8, 1e-9, 'a whole number of chirps fits the loop');
  eq(p.times.length, Math.round(8 / p.period) * p.syllables, 'every chirp has all its syllables');
  var q = M.cricketPattern(12, 8, { gaps: 0.5 });
  ok(q.times.length < p.times.length, 'gaps skip chirps');
  var f = M.cricketPattern(1, 6, { period: 0.5, syllables: 3, rate: 30 });
  eq(f.times.length, 36, 'fixed pattern: 12 chirps × 3 syllables');
  near(f.times[1] - f.times[0], 1 / 30, 1e-9, 'syllable rate');
})();

// ---------------------------------------------------------------------------
// DSP
// ---------------------------------------------------------------------------
(function () {
  var sr = 16000;
  function dRms(a) { var s = 0; for (var i = 1; i < a.length; i++) s += (a[i] - a[i - 1]) * (a[i] - a[i - 1]); return Math.sqrt(s / a.length); }
  var wn = D.noise('white', sr * 4, sr, D.rng(1)), pn = D.noise('pink', sr * 4, sr, D.rng(1)), bn = D.noise('brown', sr * 4, sr, D.rng(1));
  [['white', wn], ['pink', pn], ['brown', bn]].forEach(function (x) {
    near(D.rms(x[1]), 0.2, 1e-6, x[0] + ' noise RMS-normalized');
    near(mean(Array.from(x[1])), 0, 0.01, x[0] + ' noise has no DC');
    var steps = dRms(x[1]), seam = Math.abs(x[1][x[1].length - 1] - x[1][0]);
    ok(seam < steps * 4.5, x[0] + ' noise loops without a click at the seam');
  });
  ok(dRms(wn) > dRms(pn) * 1.5 && dRms(pn) > dRms(bn) * 3, 'white → pink → brown get darker');
  deq(Array.from(D.noise('pink', 500, sr, D.rng(9))), Array.from(D.noise('pink', 500, sr, D.rng(9))), 'noise is seeded');
  // a grain written over the loop's end wraps to its start
  var L = new Float32Array(100), R = new Float32Array(100);
  D.addGrain(L, R, 95, 10, 1, 0.5, function () { return 1; }, 1000);
  ok(L[99] > 0 && L[0] > 0 && L[4] > 0 && L[5] === 0 && L[90] === 0, 'grains wrap around the loop');
  near(R[97], L[97] * 0.5, 1e-7, 'grain panned');
  var pg = D.panGains(0);
  near(pg[0] * pg[0] + pg[1] * pg[1], 1, 1e-9, 'equal-power pan');
  // every texture: finite, bounded, the right length, seeded, and seamless where it loops
  Object.keys(D.TEX).forEach(function (k) {
    var T = D.TEX[k], rate = 16000, len = Math.round(rate * T.len);
    var out = D.texSteps(T, rate, 77, M), res;
    for (var i = 0; i < out.length; i++) res = out[i]();
    ok(res.length === 2 && res[0].length === len && res[1].length === len, k + ': stereo, ' + T.len + ' s');
    ok(finite(res[0]) && finite(res[1]), k + ': finite');
    var pk = Math.max(D.peak(res[0]), D.peak(res[1])), r = Math.sqrt((D.rms(res[0]) * D.rms(res[0]) + D.rms(res[1]) * D.rms(res[1])) / 2);
    ok(pk <= 0.99 && r > 0.01, k + ': level sane (rms ' + r.toFixed(3) + ', peak ' + pk.toFixed(2) + ')');
    var steps = dRms(res[0]), seam = Math.abs(res[0][len - 1] - res[0][0]);
    ok(seam < Math.max(steps * 8, 0.02), k + ': no click where it loops');
  });
  var t1 = D.TEX.drops.render(16000, 2, 5), t2 = D.TEX.drops.render(16000, 2, 5);
  deq(Array.from(t1[0].subarray(0, 4000)), Array.from(t2[0].subarray(0, 4000)), 'textures are seeded');
  // one-shots: bounded, start and end quietly (no clicks)
  var sr2 = 22050, shots = {
    clack: D.shotClack(sr2, 1, false), clackFar: D.shotClack(sr2, 2, true), tickWall: D.shotTick(sr2, 'wall', false, 3), tockGrand: D.shotTick(sr2, 'grand', true, 3),
    tickPocket: D.shotTick(sr2, 'pocket', false, 3), cup: D.shotClink(sr2, 'cup', 4, {}), glass: D.shotClink(sr2, 'glass', 4, { dist: 1 }),
    spoon: D.shotClink(sr2, 'spoon', 4, { n: 5 }), plate: D.shotClink(sr2, 'plate', 4, {}), steam: D.shotSteam(sr2, 5, 3), pop: D.shotPop(sr2, 6),
    settle: D.shotSettle(sr2, 7), song: D.shotSong(sr2, M.birdsGen(3, 1).next()), coo: D.shotSong(sr2, { seed: 1, sp: 'cooer', notes: M.makeSong(M.rng(2), 'cooer', 480) })
  };
  Object.keys(shots).forEach(function (k) {
    var a = shots[k], pk = D.peak(a);
    ok(finite(a) && pk > 0.1 && pk <= 0.91, k + ': finite, peak ≤ 0.9');
    ok(Math.abs(a[0]) < 0.05 && Math.abs(a[a.length - 1]) < 0.02, k + ': starts and ends quietly');
  });
  var cr = D.shotCrack(sr2, 9);
  ok(cr.length === 2 && finite(cr[0]) && Math.max(D.peak(cr[0]), D.peak(cr[1])) <= 0.91, 'thunder crack: stereo, bounded');
  ok(Math.abs(cr[0][cr[0].length - 1]) < 0.02, 'thunder crack ends quietly');
  var ir = D.impulse(sr2, 2, 3), e0 = 0, e1 = 0, nn = ir[0].length;
  for (var j = 0; j < nn / 10; j++) { e0 += ir[0][j + Math.round(sr2 * 0.012)] * ir[0][j + Math.round(sr2 * 0.012)]; e1 += ir[0][nn - 1 - j] * ir[0][nn - 1 - j]; }
  ok(e1 < e0 / 100, 'reverb impulse decays');
  var wav = new DataView(D.encodeWAV([new Float32Array([0, 1, -1, 0.5]), new Float32Array([0, 0, 0, 0])], 8000));
  eq(String.fromCharCode(wav.getUint8(0), wav.getUint8(1), wav.getUint8(2), wav.getUint8(3)), 'RIFF', 'WAV header');
  eq(wav.byteLength, 44 + 16, 'WAV size'); eq(wav.getUint16(22, true), 2, 'WAV channels');
  eq(wav.getInt16(44 + 4, true), 32767, 'WAV full scale +'); eq(wav.getInt16(44 + 8, true), -32768, 'WAV full scale −');
  ok(D.VOWELS.every(function (v) { return v.length === 3 && v[0] < v[1] && v[1] < v[2]; }), 'vowel formants F1 < F2 < F3');
})();

// ---------------------------------------------------------------------------
// the engine's graph, on a stand-in AudioContext
// ---------------------------------------------------------------------------
(function () {
  var made = 0, started = 0, stopped = 0, live = 0;
  function Param(v) { this.value = v; this.ev = []; }
  ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime', 'cancelScheduledValues', 'cancelAndHoldAtTime'].forEach(function (m) {
    Param.prototype[m] = function (v, t) {
      if (m === 'exponentialRampToValueAtTime' && !(v > 0)) throw new Error('exp ramp to ' + v);
      if (m !== 'cancelScheduledValues' && m !== 'cancelAndHoldAtTime' && !isFinite(v)) throw new Error(m + ' non-finite ' + v);
      this.ev.push([m, v, t]); return this;
    };
  });
  Param.prototype.setValueCurveAtTime = function (c, t, d) { if (!(d > 0) || !finite(c)) throw new Error('bad curve'); this.ev.push(['curve', c.length, t, d]); };
  function Node(params) {
    made++; live++;
    this.out = []; var self = this;
    (params || []).forEach(function (p) { self[p] = new Param(1); });
  }
  Node.prototype.connect = function (d) { if (!d) throw new Error('connect to nothing'); this.out.push(d); return d; };
  Node.prototype.disconnect = function () { if (this.out.length) live--; this.out = []; };
  function Src(params) { Node.call(this, params); this.on = false; }
  Src.prototype = Object.create(Node.prototype);
  Src.prototype.start = function (t, off) { if (this.on) throw new Error('started twice'); if (!isFinite(t || 0) || (off != null && !isFinite(off))) throw new Error('bad start'); this.on = true; started++; };
  Src.prototype.stop = function () { if (!this.on) throw new Error('stop before start'); stopped++; };
  function Buf(c, n, sr) { this.numberOfChannels = c; this.length = n; this.sampleRate = sr; this.duration = n / sr; this.d = []; for (var i = 0; i < c; i++) this.d.push(new Float32Array(n)); }
  Buf.prototype.getChannelData = function (i) { return this.d[i]; };
  var ctx = {
    sampleRate: 16000, currentTime: 0, destination: new Node(),
    createGain: function () { return new Node(['gain']); },
    createBiquadFilter: function () { var b = new Node(['frequency', 'Q', 'gain']); b.type = 'lowpass'; return b; },
    createBufferSource: function () { return new Src(['playbackRate']); },
    createOscillator: function () { return new Src(['frequency']); },
    createStereoPanner: function () { return new Node(['pan']); },
    createDynamicsCompressor: function () { return new Node(['threshold', 'knee', 'ratio', 'attack', 'release']); },
    createWaveShaper: function () { return new Node(); },
    createConvolver: function () { return new Node(); },
    createBuffer: function (c, n, sr) { if (!(n > 0)) throw new Error('empty buffer'); return new Buf(c, n, sr); }
  };
  var E = S.create(ctx, M, { seed: 5, sync: true }), all = M.emptyMix(), threw = null;
  M.IDS.forEach(function (id) { all[id].on = true; });
  try {
    E.setMaster(0.7); E.transport(true, 1);
    E.apply(all);
    E.timer(M.fadePlan(0.3, 600), 0, 0.3);
    for (var t = 0; t <= 120; t += 0.25) { ctx.currentTime = t; E.tick(); }
    M.IDS.forEach(function (id) { var L = M.layer(id); E.set(id, { on: true, vol: 0.3, vary: L.vary.opts ? M.optIds(id)[1] : 0.9 }); });
    for (t = 120; t <= 150; t += 0.25) { ctx.currentTime = t; E.tick(); }
  } catch (e) { threw = e; }
  ok(!threw, 'every layer builds, retunes and plays its events' + (threw ? ': ' + threw.stack : ''));
  eq(E.active().length, 15, 'fifteen layers running');
  ok(started > 400, 'events were scheduled (' + started + ' sources started)');
  var b1 = E.res['n-pink'];
  E.set('wind', { on: false }); E.set('wind', { on: true, vol: 0.5, vary: 0.5 });
  ok(E.res['n-pink'] === b1, 'noise buffers are shared, made once');
  ok(Object.keys(E.res).filter(function (k) { return /^n-/.test(k); }).length === 3, 'three noise beds in all');
  E.set('fire', { on: false });
  ok(E.active().indexOf('fire') < 0, 'a layer turned off is gone');
  ctx.currentTime = 151; E.transport(false, 0.3);
  var before = stopped;
  E.dispose();
  ok(stopped > before, 'dispose stops what plays');
  eq(E.active().length, 0, 'dispose clears the layers');
  ctx.currentTime = 160; E.tick();
  ok(true, 'tick after dispose is harmless');
})();

if (failed) { console.error('ambience: ' + failed + ' of ' + n + ' checks FAILED'); process.exit(1); }
console.log('ambience: ok — ' + n + ' checks');
