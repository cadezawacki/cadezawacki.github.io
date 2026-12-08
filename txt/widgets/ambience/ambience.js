/* Ambience Mixer — background sounds for focus and sleep, for Cade.txt.
 *
 * Fifteen layers, all synthesized live with Web Audio (no audio files):
 * light rain, heavy rain, rain on a window / tin roof / tent, distant thunder,
 * wind, ocean waves, a stream, forest birds, night crickets, a fireplace, café
 * murmur, a train in motion, a fan, white / pink / brown noise and a clock.
 * Each layer has an on/off, a volume and a variation (intensity, distance,
 * speed… or a choice such as the noise color). Presets, your own saved mixes
 * (synced with Cade.syncedBlob('ambience')), a sleep / focus timer with a slow
 * fade-out, a master volume, lock-screen controls through the Media Session.
 *
 * Files: this entry (the Model + the panel) and ambience-synth.js (the audio
 * engine and its DSP), which loads when the panel opens. Nothing makes a sound
 * until Play: the AudioContext is made on that tap (iOS needs one). Pause fades
 * out and suspends the context (no CPU while paused). Minimize (–) parks the
 * panel in the footer and keeps playing; closing it stops and frees everything.
 *
 * Storage: Cade.store 'cade-ambience' (this device: the current mix, volume,
 * timer, tab) and Cade.syncedBlob('ambience') for saved mixes. Core syncs a
 * blob as a whole (last write wins), so saved mixes merge here: each mix has
 * an edit time (u), deletions leave a tombstone, the newest edit wins per mix.
 * A local shadow copy restores edits a remote copy overwrote while the widget
 * wasn't loaded. Blob shape (v1):
 *   { v: 1, mixes: [ { id, name, l: { <layer>: [vol, vary] }, c, u } ], gone: { <id>: secs } }
 *
 * The Model below is DOM-free and unit-tested: node txt/widgets/ambience/ambience.test.js
 */
(function () {
  'use strict';

  // =========================================================================
  // Model — catalog, mix state, presets, saved mixes, timer math, event
  // schedulers. No DOM, no Web Audio, no Cade.
  // =========================================================================
  var Model = (function () {
    var hasOwn = Object.prototype.hasOwnProperty;
    function own(o, k) { return hasOwn.call(o, k); }
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
    function clamp01(v) { return clamp(v, 0, 1); }
    function num(v, d) { v = typeof v === 'string' && v.trim() === '' ? NaN : +v; return isFinite(v) ? v : d; }
    function r2(v) { return Math.round(v * 100) / 100; }
    function lerp(a, b, f) { return a + (b - a) * f; }

    // ---- random: mulberry32, seedable so every scheduler is reproducible ----
    function rng(seed) {
      var a = (seed >>> 0) || 0x9E3779B9;
      return function () {
        a = (a + 0x6D2B79F5) >>> 0;
        var t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function seedOf(s) {                     // FNV-1a of a string → 32-bit seed
      s = String(s);
      var h = 0x811C9DC5;
      for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
      return h >>> 0;
    }
    function expo(r, mean) { return -Math.log(1 - r() * 0.999999) * mean; }
    function between(r, a, b) { return a + r() * (b - a); }
    function sub(r) { return (r() * 4294967296) >>> 0; }   // a child seed

    // ---- the catalog ----
    // vary: a slider (lo … hi, 0..1) or a choice (opts). hue: a --ws-<hue> pastel family.
    var GROUPS = [
      { id: 'rain', name: 'Rain & storm' },
      { id: 'out', name: 'Outdoors' },
      { id: 'in', name: 'Indoors & travel' },
      { id: 'noise', name: 'Steady noise' }
    ];
    var LAYERS = [
      { id: 'drizzle', name: 'Light rain', icon: '🌦️', group: 'rain', hue: 'blue', vol: 0.55,
        vary: { label: 'Intensity', lo: 'Drizzle', hi: 'Shower', def: 0.45 } },
      { id: 'downpour', name: 'Heavy rain', icon: '🌧️', group: 'rain', hue: 'blue', vol: 0.5,
        vary: { label: 'Intensity', lo: 'Steady', hi: 'Torrent', def: 0.5 } },
      { id: 'patter', name: 'Rain on…', icon: '🪟', group: 'rain', hue: 'teal', vol: 0.5,
        vary: { label: 'Surface', opts: [['window', 'Window'], ['roof', 'Tin roof'], ['tent', 'Tent']], def: 'window' } },
      { id: 'thunder', name: 'Thunder', icon: '⛈️', group: 'rain', hue: 'purple', vol: 0.55,
        vary: { label: 'Distance', lo: 'Near', hi: 'Far', def: 0.6 } },
      { id: 'wind', name: 'Wind', icon: '🍃', group: 'out', hue: 'teal', vol: 0.45,
        vary: { label: 'Strength', lo: 'Breeze', hi: 'Gale', def: 0.35 } },
      { id: 'waves', name: 'Ocean waves', icon: '🌊', group: 'out', hue: 'blue', vol: 0.6,
        vary: { label: 'Size', lo: 'Lapping', hi: 'Surf', def: 0.5 } },
      { id: 'stream', name: 'Stream', icon: '💧', group: 'out', hue: 'teal', vol: 0.5,
        vary: { label: 'Flow', lo: 'Trickle', hi: 'Rapids', def: 0.4 } },
      { id: 'birds', name: 'Forest birds', icon: '🐦', group: 'out', hue: 'green', vol: 0.45,
        vary: { label: 'Activity', lo: 'Sparse', hi: 'Chorus', def: 0.45 } },
      { id: 'crickets', name: 'Night crickets', icon: '🦗', group: 'out', hue: 'green', vol: 0.4,
        vary: { label: 'Chorus', lo: 'A few', hi: 'A field', def: 0.4 } },
      { id: 'fire', name: 'Fireplace', icon: '🔥', group: 'in', hue: 'orange', vol: 0.6,
        vary: { label: 'Size', lo: 'Embers', hi: 'Roaring', def: 0.5 } },
      { id: 'cafe', name: 'Café murmur', icon: '☕', group: 'in', hue: 'amber', vol: 0.5,
        vary: { label: 'Crowd', lo: 'Quiet', hi: 'Busy', def: 0.45 } },
      { id: 'train', name: 'Train', icon: '🚆', group: 'in', hue: 'amber', vol: 0.55,
        vary: { label: 'Speed', lo: 'Slow', hi: 'Fast', def: 0.5 } },
      { id: 'fan', name: 'Fan', icon: '🌀', group: 'in', hue: 'neutral', vol: 0.45,
        vary: { label: 'Speed', lo: 'Low', hi: 'High', def: 0.4 } },
      { id: 'clock', name: 'Clock', icon: '🕰️', group: 'in', hue: 'neutral', vol: 0.4,
        vary: { label: 'Clock', opts: [['wall', 'Wall'], ['grand', 'Grandfather'], ['pocket', 'Pocket watch']], def: 'wall' } },
      { id: 'noise', name: 'Noise', icon: '〰️', group: 'noise', hue: 'pink', vol: 0.4,
        vary: { label: 'Color', opts: [['white', 'White'], ['pink', 'Pink'], ['brown', 'Brown']], def: 'pink' } }
    ];
    var IDS = LAYERS.map(function (l) { return l.id; });
    var BY_ID = {};
    LAYERS.forEach(function (l) { BY_ID[l.id] = l; });
    function layer(id) { return own(BY_ID, id) ? BY_ID[id] : null; }
    function isChoice(id) { var L = layer(id); return !!(L && L.vary.opts); }
    function optIds(id) { return layer(id).vary.opts.map(function (o) { return o[0]; }); }
    function optLabel(id, v) {
      var L = layer(id);
      if (!L || !L.vary.opts) return '';
      for (var i = 0; i < L.vary.opts.length; i++) if (L.vary.opts[i][0] === v) return L.vary.opts[i][1];
      return '';
    }
    // The name a layer shows with its current variation ("Rain on tin roof", "Brown noise").
    function layerLabel(id, vary) {
      var L = layer(id);
      if (!L) return '';
      if (id === 'patter') return 'Rain on ' + (optLabel(id, vary) || 'Window').toLowerCase();
      if (id === 'noise') return (optLabel(id, vary) || 'Pink') + ' noise';
      if (id === 'clock') { var o = optLabel(id, vary); return o === 'Pocket watch' ? o : (o || 'Wall') + ' clock'; }
      return L.name;
    }

    // ---- mix state: { <id>: { on, vol, vary } } for every layer ----
    function normVary(id, v) {
      var L = layer(id);
      if (L.vary.opts) return optIds(id).indexOf(v) >= 0 ? v : L.vary.def;
      return r2(clamp01(num(v, L.vary.def)));
    }
    function normVol(id, v) { return r2(clamp01(num(v, layer(id).vol))); }
    function normalizeMix(o) {
      o = isObj(o) ? o : {};
      var out = {};
      IDS.forEach(function (id) {
        var s = isObj(o[id]) ? o[id] : {};
        out[id] = { on: s.on === true, vol: normVol(id, s.vol), vary: normVary(id, s.vary) };
      });
      return out;
    }
    function emptyMix() { return normalizeMix(null); }
    function cloneMix(m) { return normalizeMix(m); }
    function activeIds(m) { return IDS.filter(function (id) { return m[id] && m[id].on; }); }
    // Compact form of the layers that are on: { id: [vol, vary] }.
    function encodeLayers(m) {
      var l = {};
      activeIds(m).forEach(function (id) { l[id] = [m[id].vol, m[id].vary]; });
      return l;
    }
    // Back to a full mix: the listed layers on, the rest off but keeping `base`'s settings.
    function decodeLayers(l, base) {
      var m = normalizeMix(base);
      IDS.forEach(function (id) { m[id].on = false; });
      if (!isObj(l)) return m;
      IDS.forEach(function (id) {
        var e = l[id];
        if (!Array.isArray(e)) return;
        m[id] = { on: true, vol: normVol(id, e[0]), vary: normVary(id, e[1]) };
      });
      return m;
    }
    function cleanLayers(l) { return encodeLayers(decodeLayers(l, null)); }
    // Same sound? (layers that are on, their volume and variation)
    function sameSound(a, b) {
      var A = activeIds(a), B = activeIds(b);
      if (A.join() !== B.join()) return false;
      for (var i = 0; i < A.length; i++) {
        var x = a[A[i]], y = b[A[i]];
        if (Math.abs(x.vol - y.vol) > 0.005) return false;
        if (typeof x.vary === 'number' ? Math.abs(x.vary - y.vary) > 0.005 : x.vary !== y.vary) return false;
      }
      return true;
    }
    function summary(m) { return activeIds(m).map(function (id) { return layerLabel(id, m[id].vary); }); }

    // ---- presets (original mixes) ----
    var PRESETS = [
      { id: 'rainy-cafe', name: 'Rainy café', mood: 'focus', desc: 'A busy room, rain on the glass',
        l: { cafe: [0.55, 0.5], drizzle: [0.42, 0.45], patter: [0.38, 'window'] } },
      { id: 'cabin-fire', name: 'Cabin by the fire', mood: 'relax', desc: 'Crackling logs, wind at the eaves',
        l: { fire: [0.65, 0.55], wind: [0.3, 0.3], patter: [0.22, 'roof'], clock: [0.2, 'grand'] } },
      { id: 'night-train', name: 'Night train', mood: 'sleep', desc: 'Rails clicking by, rain on the window',
        l: { train: [0.62, 0.5], patter: [0.3, 'window'], drizzle: [0.2, 0.3] } },
      { id: 'beach-dusk', name: 'Beach at dusk', mood: 'relax', desc: 'Slow surf, a sea breeze, first crickets',
        l: { waves: [0.68, 0.5], wind: [0.25, 0.3], crickets: [0.16, 0.2] } },
      { id: 'deep-focus', name: 'Deep focus', mood: 'focus', desc: 'Brown noise under soft, steady rain',
        l: { noise: [0.55, 'brown'], drizzle: [0.36, 0.35] } },
      { id: 'thunderstorm', name: 'Thunderstorm', mood: 'sleep', desc: 'Downpour, gusts and rolling thunder',
        l: { downpour: [0.6, 0.6], thunder: [0.6, 0.45], wind: [0.32, 0.55], patter: [0.25, 'window'] } },
      { id: 'forest-morning', name: 'Forest morning', mood: 'relax', desc: 'Birdsong over a little brook',
        l: { birds: [0.62, 0.6], stream: [0.48, 0.35], wind: [0.2, 0.2] } },
      { id: 'summer-night', name: 'Summer night', mood: 'sleep', desc: 'Crickets in the grass, a warm breeze',
        l: { crickets: [0.5, 0.6], wind: [0.16, 0.15], stream: [0.14, 0.2] } },
      { id: 'tent-rain', name: 'Tent in the rain', mood: 'sleep', desc: 'Drops on the canvas, thunder far off',
        l: { patter: [0.55, 'tent'], drizzle: [0.35, 0.5], wind: [0.2, 0.35], thunder: [0.3, 0.85] } },
      { id: 'reading-room', name: 'Reading room', mood: 'focus', desc: 'A clock, a quiet fan, rain outside',
        l: { clock: [0.3, 'wall'], fan: [0.3, 0.25], drizzle: [0.25, 0.35] } },
      { id: 'mountain-brook', name: 'Mountain brook', mood: 'relax', desc: 'Rushing water, birds and wind',
        l: { stream: [0.6, 0.7], birds: [0.3, 0.35], wind: [0.25, 0.45] } },
      { id: 'steady-hum', name: 'Steady hum', mood: 'sleep', desc: 'A fan on low with a bed of pink noise',
        l: { fan: [0.55, 0.45], noise: [0.22, 'pink'] } },
      { id: 'tin-roof', name: 'Tin roof', mood: 'sleep', desc: 'Rain drumming on metal, far rumbles',
        l: { patter: [0.55, 'roof'], downpour: [0.25, 0.3], thunder: [0.3, 0.75] } },
      { id: 'harbor-evening', name: 'Harbor evening', mood: 'relax', desc: 'Lapping water, gulls gone quiet, a café',
        l: { waves: [0.45, 0.15], cafe: [0.22, 0.2], wind: [0.2, 0.25] } }
    ];
    var MOODS = [{ id: 'all', name: 'All' }, { id: 'sleep', name: 'Sleep' }, { id: 'focus', name: 'Focus' }, { id: 'relax', name: 'Relax' }];
    var P_BY_ID = {};
    PRESETS.forEach(function (p) { P_BY_ID[p.id] = p; });
    function preset(id) { return own(P_BY_ID, id) ? P_BY_ID[id] : null; }
    // A preset's layers on (others off, keeping their own settings from `base`).
    function applyPreset(base, id) { var p = preset(id); return p ? decodeLayers(p.l, base) : normalizeMix(base); }
    function matchPreset(m) {
      for (var i = 0; i < PRESETS.length; i++) if (sameSound(m, applyPreset(m, PRESETS[i].id))) return PRESETS[i].id;
      return null;
    }

    // ---- saved mixes (synced) ----
    var MAX_MIXES = 60, NAME_MAX = 40, GONE_KEEP = 400 * 86400;
    var ID_RE = /^[A-Za-z0-9_-]{1,24}$/;
    function cleanName(s) {
      s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
      return s.slice(0, NAME_MAX);
    }
    function emptyStore() { return { v: 1, mixes: [], gone: {} }; }
    function normMixEntry(o) {
      if (!isObj(o) || typeof o.id !== 'string' || !ID_RE.test(o.id)) return null;
      var l = cleanLayers(o.l);
      if (!Object.keys(l).length) return null;
      var c = Math.max(0, Math.floor(num(o.c, 0))), u = Math.max(0, Math.floor(num(o.u, c)));
      return { id: o.id, name: cleanName(o.name) || 'My mix', l: l, c: c, u: Math.max(u, c) };
    }
    function byCreated(a, b) { return a.c - b.c || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
    function normalizeStore(o, nowS) {
      var out = emptyStore();
      if (!isObj(o)) return out;
      var cut = (nowS || 0) - GONE_KEEP;
      if (isObj(o.gone)) {
        for (var k in o.gone) {
          if (!own(o.gone, k) || !ID_RE.test(k)) continue;
          var g = Math.floor(num(o.gone[k], 0));
          if (g > 0 && (!nowS || g >= cut)) out.gone[k] = g;
        }
      }
      var seen = {};
      (Array.isArray(o.mixes) ? o.mixes : []).forEach(function (x) {
        var e = normMixEntry(x);
        if (!e || seen[e.id]) return;
        if (own(out.gone, e.id) && out.gone[e.id] >= e.u) return;
        seen[e.id] = 1;
        out.mixes.push(e);
      });
      out.mixes.sort(byCreated);
      if (out.mixes.length > MAX_MIXES) out.mixes.length = MAX_MIXES;
      return out;
    }
    function serializeStore(s) {
      var gone = {};
      Object.keys(s.gone).sort().forEach(function (k) { gone[k] = s.gone[k]; });
      return {
        v: 1,
        mixes: s.mixes.map(function (m) { return { id: m.id, name: m.name, l: cleanLayers(m.l), c: m.c, u: m.u }; }),
        gone: gone
      };
    }
    function sameStore(a, b) { return JSON.stringify(serializeStore(a)) === JSON.stringify(serializeStore(b)); }
    // Newest edit wins per mix (ties go to `remote`); tombstones win over older edits.
    function mergeStores(local, remote, nowS) {
      var out = emptyStore(), k;
      [local.gone, remote.gone].forEach(function (g) { for (var x in g) if (own(g, x) && !(out.gone[x] >= g[x])) out.gone[x] = g[x]; });
      var M = {};
      local.mixes.forEach(function (m) { M[m.id] = m; });
      remote.mixes.forEach(function (m) { if (!own(M, m.id) || !(M[m.id].u > m.u)) M[m.id] = m; });
      for (k in M) {
        if (!own(M, k)) continue;
        if (own(out.gone, k) && out.gone[k] >= M[k].u) continue;
        var m = M[k];
        out.mixes.push({ id: m.id, name: m.name, l: cleanLayers(m.l), c: m.c, u: m.u });
      }
      return normalizeStore(serializeStore(out), nowS);
    }
    function findSaved(s, id) {
      for (var i = 0; i < s.mixes.length; i++) if (s.mixes[i].id === id) return s.mixes[i];
      return null;
    }
    function newId(r) {
      r = r || Math.random;
      var s = 'm';
      for (var i = 0; i < 10; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(r() * 36));
      return s;
    }
    // Edits return the new mix entry (or false) and mutate the store.
    function addSaved(s, name, mix, nowS, id) {
      var l = encodeLayers(mix);
      if (!Object.keys(l).length || s.mixes.length >= MAX_MIXES) return false;
      var e = { id: id && ID_RE.test(id) && !findSaved(s, id) ? id : newId(), name: cleanName(name) || 'My mix', l: l, c: nowS, u: nowS };
      delete s.gone[e.id];
      s.mixes.push(e);
      s.mixes.sort(byCreated);
      return e;
    }
    function updateSaved(s, id, mix, nowS) {
      var e = findSaved(s, id), l = encodeLayers(mix);
      if (!e || !Object.keys(l).length) return false;
      e.l = l; e.u = Math.max(nowS, e.u + 1);
      return e;
    }
    function renameSaved(s, id, name, nowS) {
      var e = findSaved(s, id), n = cleanName(name);
      if (!e || !n || n === e.name) return false;
      e.name = n; e.u = Math.max(nowS, e.u + 1);
      return e;
    }
    function deleteSaved(s, id, nowS) {
      var e = findSaved(s, id);
      if (!e) return false;
      s.mixes = s.mixes.filter(function (m) { return m.id !== id; });
      s.gone[id] = Math.max(nowS, e.u + 1);
      return true;
    }

    // ---- sleep / focus timer ----
    var TIMERS = [0, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 480];   // minutes; 0 = off
    var FADE_DB = 48;                                                   // the fade ends this far down, then cuts
    var FADE_FLOOR = Math.pow(10, -FADE_DB / 20);
    // How long the fade-out takes: 12 % of the timer, 20 s … 5 min.
    function fadeLen(total) { return total > 0 ? Math.round(clamp(total * 0.12, 20, 300)) : 0; }
    // Gain 0..1 at second `sec` of a timer of `total` s: flat, then a fade that is
    // linear in decibels (it sounds even, not "falls off a cliff at the end").
    function timerGain(sec, total, fade) {
      if (!(total > 0)) return 1;
      if (sec >= total) return 0;
      fade = Math.min(fade == null ? fadeLen(total) : fade, total);
      var fs = total - fade;
      if (sec <= fs || fade <= 0) return 1;
      return Math.pow(10, -FADE_DB * ((sec - fs) / fade) / 20);
    }
    // The gain from `sec` on as automation: [[t, gain, how], …] where how is
    // 'set' (setValueAtTime) or 'exp' (exponential ramp ending at t).
    function fadePlan(sec, total, fade) {
      if (!(total > 0)) return [[sec, 1, 'set']];
      fade = Math.min(fade == null ? fadeLen(total) : fade, total);
      if (sec >= total) return [[sec, 0, 'set']];
      var fs = total - fade, plan = [[sec, Math.max(timerGain(sec, total, fade), FADE_FLOOR), 'set']];
      if (sec < fs) plan.push([fs, 1, 'set']);
      plan.push([total, FADE_FLOOR, 'exp']);
      plan.push([total, 0, 'set']);
      return plan;
    }
    function fmtClock(s) {
      s = Math.max(0, Math.ceil(s - 1e-6));
      var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60;
      return (h ? h + ':' + (m < 10 ? '0' : '') + m : m) + ':' + (ss < 10 ? '0' : '') + ss;
    }
    function timerLabel(min) {
      if (!min) return 'Off';
      if (min < 60) return min + ' min';
      return (min % 60 ? (min / 60).toFixed(1) : String(min / 60)) + ' h';
    }

    // =====================================================================
    // Event schedulers. Each is a generator: next() returns the next event,
    // times in seconds from the layer's start, strictly increasing. They read
    // `g.vary` on every call, so a slider moved mid-play shapes what follows.
    // Deterministic for a seed (the tests, and offline renders) .
    // =====================================================================

    // Thunder: the first rumble soon after it's turned on (2–8 s), then a gap
    // of ~9 s + an exponential with a 26 s mean (rumbles cluster now and then),
    // capped at 100 s. Distance follows the slider ± a little.
    function thunderGen(seed, vary) {
      var r = rng(seed), g = { vary: vary, t: 0, n: 0 };
      g.next = function () {
        var v = clamp01(num(g.vary, 0.6)), gap;
        if (g.n === 0) gap = between(r, 2, 8);
        else if (r() < 0.2) gap = between(r, 4, 9);           // a quick second roll
        else gap = Math.min(100, 9 + expo(r, 26));
        g.t += gap; g.n++;
        var dist = clamp01(v + (r() - 0.5) * 0.3);
        return {
          t: g.t, dist: dist,
          dur: r2(lerp(4.5, 11, dist) * between(r, 0.8, 1.25)),  // far thunder rolls longer
          gain: r2(lerp(1, 0.45, dist) * between(r, 0.7, 1)),
          crack: dist < 0.45 ? r2((0.45 - dist) / 0.45 * between(r, 0.6, 1)) : 0,
          pan: r2((r() * 2 - 1) * 0.6), seed: sub(r)
        };
      };
      return g;
    }
    // A thunder loudness curve (n points over the event, 0..1): a few overlapping
    // rolls — quick rise, long decay — under an overall decay. Starts and ends at 0.
    function thunderEnvelope(seed, dur, dist, n) {
      var r = rng(seed), rolls = 2 + Math.floor(r() * 4), out = new Float32Array(n), i, k, mx = 0;
      var R = [];
      for (k = 0; k < rolls; k++) {
        R.push({ at: k === 0 ? between(r, 0, 0.06) * dur : between(r, 0.04, 0.55) * dur,
          rise: between(r, 0.08, 0.5) * (1 + dist), fall: between(r, 0.12, 0.35) * dur, amp: k === 0 ? 1 : between(r, 0.35, 0.95) });
      }
      for (i = 0; i < n; i++) {
        var t = i / (n - 1) * dur, v = 0;
        for (k = 0; k < rolls; k++) {
          var q = R[k], x = t - q.at;
          if (x <= 0) continue;
          v += q.amp * (x < q.rise ? Math.sin(Math.PI / 2 * x / q.rise) : Math.exp(-(x - q.rise) / q.fall));
        }
        out[i] = v; if (v > mx) mx = v;
      }
      var tail = Math.max(2, Math.floor(n * 0.15));
      for (i = 0; i < n; i++) {
        var w = i >= n - tail ? (n - 1 - i) / (tail - 1) : 1;     // land on zero
        out[i] = mx > 0 ? out[i] / mx * w * w : 0;
      }
      out[0] = 0;
      return out;
    }

    // Birds: a fixed population of up to 7 birds, each with its own species,
    // pitch, place (pan, distance) and a song it repeats with small changes.
    // Activity sets how many sing (2 … 7) and how long they rest between songs.
    var SPECIES = ['whistler', 'trill', 'twonote', 'warbler', 'chip', 'cooer'];
    function makeSong(r, sp, base) {
      var notes = [], i, at = 0, n;
      if (sp === 'whistler') {            // 2–5 clear whistled notes with glides
        n = 2 + Math.floor(r() * 4);
        for (i = 0; i < n; i++) {
          var f = base * between(r, 0.8, 1.3), d = between(r, 0.12, 0.34);
          notes.push({ at: at, dur: d, f0: f, f1: f * between(r, 0.7, 1.35), vib: between(r, 0, 0.03), amp: between(r, 0.6, 1) });
          at += d + between(r, 0.03, 0.12);
        }
      } else if (sp === 'trill') {        // a fast run of downward chirps
        n = 8 + Math.floor(r() * 14);
        var step = between(r, 0.05, 0.09), cd = step * between(r, 0.45, 0.7), f0 = base * between(r, 1.2, 1.6), drop = between(r, 0.6, 0.8);
        for (i = 0; i < n; i++) { notes.push({ at: i * step, dur: cd, f0: f0, f1: f0 * drop, vib: 0, amp: 0.55 + 0.45 * Math.sin(Math.PI * (i + 0.5) / n) }); }
      } else if (sp === 'twonote') {      // two or three level notes, falling
        n = 2 + (r() < 0.35 ? 1 : 0);
        var f2 = base * between(r, 1.0, 1.15);
        for (i = 0; i < n; i++) {
          var d2 = between(r, 0.2, 0.38);
          notes.push({ at: at, dur: d2, f0: f2, f1: f2 * 0.98, vib: 0.004, amp: 1 - i * 0.12 });
          at += d2 + between(r, 0.05, 0.12); f2 *= between(r, 0.8, 0.9);
        }
      } else if (sp === 'warbler') {      // one warbled phrase with fast vibrato
        var dw = between(r, 0.6, 1.3);
        notes.push({ at: 0, dur: dw, f0: base * between(r, 1.0, 1.2), f1: base * between(r, 0.85, 1.3), vib: between(r, 0.06, 0.14), vibHz: between(r, 18, 34), amp: 1 });
      } else if (sp === 'chip') {         // 1–4 short chips
        n = 1 + Math.floor(r() * 4);
        var gp = between(r, 0.18, 0.4);
        for (i = 0; i < n; i++) notes.push({ at: i * gp * between(r, 0.9, 1.1), dur: between(r, 0.025, 0.05), f0: base * 1.6, f1: base * 1.05, vib: 0, amp: between(r, 0.7, 1) });
      } else {                            // cooer: a soft low hoo-HOO-hoo
        var fc = base;
        [[0, 0.32, 0.9, 0.95], [0.45, 0.5, 1.0, 0.96], [1.05, 0.38, 0.92, 0.9]].forEach(function (q, j) {
          if (j === 2 && r() < 0.4) return;
          notes.push({ at: q[0], dur: q[1], f0: fc * q[2], f1: fc * q[2] * q[3], vib: 0.01, amp: j === 1 ? 1 : 0.7 });
        });
      }
      return notes;
    }
    function songLen(notes) {
      var e = 0;
      notes.forEach(function (q) { e = Math.max(e, q.at + q.dur); });
      return e;
    }
    function varySong(r, notes) {        // the same song again, a little different
      var k = between(r, 0.97, 1.03), tk = between(r, 0.94, 1.06), out = [];
      notes.forEach(function (q, i) {
        if (notes.length > 3 && i === notes.length - 1 && r() < 0.25) return;   // sometimes cut short
        var c = {};
        for (var x in q) if (own(q, x)) c[x] = q[x];
        c.at = q.at * tk; c.f0 = q.f0 * k * between(r, 0.99, 1.01); c.f1 = q.f1 * k * between(r, 0.99, 1.01);
        out.push(c);
      });
      return out;
    }
    var SPECIES_BASE = { whistler: [2300, 3400], trill: [3000, 4200], twonote: [3000, 3900], warbler: [2600, 3600], chip: [3200, 4400], cooer: [420, 560] };
    var SPECIES_REST = { whistler: 4, trill: 7, twonote: 6, warbler: 5, chip: 3, cooer: 14 };   // mean rest, s
    function birdsGen(seed, vary) {
      var r = rng(seed), g = { vary: vary, t: 0, birds: [] }, order = SPECIES.slice();
      for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
      if (order.indexOf('cooer') < 2) { order.splice(order.indexOf('cooer'), 1); order.push('cooer'); }   // never one of the first two
      for (i = 0; i < 7; i++) {
        var sp = order[i % order.length], b = SPECIES_BASE[sp], base = between(r, b[0], b[1]);
        g.birds.push({
          i: i, sp: sp, base: base, pan: r2((r() * 2 - 1) * 0.8),
          dist: r2(sp === 'cooer' ? between(r, 0.6, 0.95) : between(r, 0.1, 0.85)),
          song: makeSong(r, sp, base), next: -1, on: false
        });
      }
      function count() { return 2 + Math.round(clamp01(num(g.vary, 0.45)) * 5); }
      function rest(b) {
        var a = clamp01(num(g.vary, 0.45));
        return SPECIES_REST[b.sp] * lerp(1.8, 0.55, a) * between(r, 0.5, 1.6);
      }
      g.active = count;
      g.next = function () {
        var n = count(), best = null;
        g.birds.forEach(function (b, k) {
          var on = k < n;
          if (on && !b.on) b.next = Math.max(b.next, g.t + (g.t === 0 ? between(r, 0.3, 3) + k * 0.8 : between(r, 1, 6)));
          b.on = on;
          if (on && (!best || b.next < best.next)) best = b;
        });
        var b0 = best, notes = varySong(r, b0.song), dur = songLen(notes);
        g.t = Math.max(g.t, b0.next);
        var ev = { t: b0.next, bird: b0.i, sp: b0.sp, pan: b0.pan, dist: b0.dist, notes: notes, dur: dur, seed: sub(r) };
        b0.next = b0.next + dur + rest(b0);
        if (r() < 0.08) b0.song = makeSong(r, b0.sp, b0.base);        // now and then a new tune
        return ev;
      };
      return g;
    }

    // Train: a jointed rail every 25 m; each joint passes under this car's near
    // bogie (two axles 2.5 m apart) and, 17 m later, its far bogie — "da-dum …
    // da-dum". Speed 12 … 42 m/s (43 … 151 km/h).
    var RAIL = 25, AXLE = 2.5, BOGIE = 17;
    function trainSpeed(v) { return lerp(12, 42, clamp01(num(v, 0.5))); }
    function trainGen(seed, vary) {
      var r = rng(seed), g = { vary: vary, t: 0, q: [], joint: between(r, 0.2, 0.6), n: 0 };
      g.next = function () {
        if (!g.q.length) {
          var v = trainSpeed(g.vary) * between(r, 0.99, 1.01), t = g.joint, vel = between(r, 0.75, 1), pitch = between(r, 0.92, 1.08);
          if (r() < 0.06) vel *= 0.45;                                  // a smooth joint
          g.q.push({ t: t, near: true, axle: 0, vel: r2(vel), pitch: r2(pitch) });
          g.q.push({ t: t + AXLE / v, near: true, axle: 1, vel: r2(vel * between(r, 0.85, 1.05)), pitch: r2(pitch * 0.97) });
          g.q.push({ t: t + BOGIE / v, near: false, axle: 0, vel: r2(vel * between(r, 0.4, 0.55)), pitch: r2(pitch * 0.9) });
          g.q.push({ t: t + (BOGIE + AXLE) / v, near: false, axle: 1, vel: r2(vel * between(r, 0.35, 0.5)), pitch: r2(pitch * 0.88) });
          g.joint = t + RAIL / v * between(r, 0.98, 1.02);
          g.n++;
        }
        var e = g.q.shift();
        g.t = e.t;
        e.speed = r2(trainSpeed(g.vary));
        return e;
      };
      return g;
    }

    // Clock: one beat a second (wall, grandfather; tick / tock with a slight
    // beat error) or five a second (pocket watch).
    function clockGen(seed, vary) {
      var r = rng(seed), g = { vary: vary, t: between(r, 0.1, 0.5), n: 0 };
      g.next = function () {
        var kind = g.vary === 'pocket' || g.vary === 'grand' ? g.vary : 'wall';
        var e = { t: g.t, tock: g.n % 2 === 1, vel: r2(between(r, 0.9, 1)), kind: kind };
        var p = kind === 'pocket' ? 0.2 : 1, err = kind === 'pocket' ? 0.004 : 0.012;
        g.t += p * (1 + (e.tock ? -err : err)) * between(r, 0.9995, 1.0005);
        g.n++;
        return e;
      };
      return g;
    }

    // Waves: one wave every 5 … 12 s (bigger seas, longer periods), now and then
    // a set of bigger ones. Each has a swell, a break and a wash.
    function wavesGen(seed, vary) {
      var r = rng(seed), g = { vary: vary, t: between(r, 0.2, 1.5), n: 0, set: 0 };
      g.next = function () {
        var v = clamp01(num(g.vary, 0.5));
        if (g.set <= 0 && r() < 0.12) g.set = 2 + Math.floor(r() * 3);
        var big = g.set > 0 ? 1.25 : 1;
        if (g.set > 0) g.set--;
        var e = {
          t: g.t, size: r2(clamp01((v * 0.8 + 0.2) * between(r, 0.75, 1.1) * big)),
          swell: r2(lerp(1.2, 3.2, v) * between(r, 0.8, 1.2)), wash: r2(lerp(2.5, 6.5, v) * between(r, 0.8, 1.25)),
          pan: r2((r() * 2 - 1) * 0.45), seed: sub(r)
        };
        g.t += lerp(5, 12, v) * between(r, 0.75, 1.25);
        g.n++;
        return e;
      };
      return g;
    }

    // Café: cups and glasses set down, a spoon stirring, a plate; rarely the
    // espresso steamer. Busier crowd, more of everything.
    function cafeGen(seed, vary) {
      var r = rng(seed), g = { vary: vary, t: 0, steam: between(r, 20, 70) };
      g.next = function () {
        var v = clamp01(num(g.vary, 0.45)), rate = 0.18 + 0.9 * v;
        var t = g.t + 0.15 + expo(r, 1 / rate);
        if (g.steam <= t) {
          var ts = g.steam;
          g.steam = ts + between(r, 60, 160) * lerp(1.4, 0.7, v);
          g.t = ts;
          return { t: ts, kind: 'steam', dur: r2(between(r, 2.5, 6)), vel: r2(between(r, 0.5, 0.9)), pan: r2((r() * 2 - 1) * 0.7), seed: sub(r) };
        }
        g.t = t;
        var x = r(), kind = x < 0.45 ? 'cup' : x < 0.65 ? 'spoon' : x < 0.85 ? 'glass' : 'plate';
        return {
          t: t, kind: kind, vel: r2(between(r, 0.3, 1)), pan: r2((r() * 2 - 1) * 0.8), dist: r2(between(r, 0.2, 1)),
          n: kind === 'spoon' ? 3 + Math.floor(r() * 6) : 1, seed: sub(r)
        };
      };
      return g;
    }

    // Fire: pops (a burst of sap) and, every minute or two, a log settling.
    function fireGen(seed, vary) {
      var r = rng(seed), g = { vary: vary, t: 0, settle: between(r, 25, 70) };
      g.next = function () {
        var v = clamp01(num(g.vary, 0.5)), rate = 0.12 + 0.55 * v;
        var t = g.t + 0.08 + expo(r, 1 / rate);
        if (g.settle <= t) {
          var ts = g.settle;
          g.settle = ts + between(r, 40, 120);
          g.t = ts;
          return { t: ts, kind: 'settle', vel: r2(between(r, 0.5, 1)), pan: r2((r() * 2 - 1) * 0.4), seed: sub(r) };
        }
        g.t = t;
        return { t: t, kind: 'pop', vel: r2(between(r, 0.25, 1)), pan: r2((r() * 2 - 1) * 0.6), seed: sub(r) };
      };
      return g;
    }

    // Cricket chirps for a loop of `len` seconds: syllable onsets (s) for one
    // cricket. A whole number of chirps fits the loop, so the rhythm doesn't
    // stumble where it wraps. Jitter is around the grid (it never drifts).
    function cricketPattern(seed, len, o) {
      var r = rng(seed);
      o = o || {};
      var per0 = o.period || between(r, 0.45, 1.1), chirps = Math.max(1, Math.round(len / per0)), per = len / chirps;
      var syl = o.syllables || 2 + Math.floor(r() * 4), rate = o.rate || between(r, 24, 42), out = [];
      for (var c = 0; c < chirps; c++) {
        if (o.gaps && r() < o.gaps) continue;                            // a skipped chirp
        var t0 = c * per + (r() - 0.5) * per * 0.06;
        for (var s = 0; s < syl; s++) out.push(((t0 + s / rate) % len + len) % len);
      }
      out.sort(function (a, b) { return a - b; });
      return { times: out, period: per, syllables: syl, rate: rate };
    }

    var GENS = { thunder: thunderGen, birds: birdsGen, train: trainGen, clock: clockGen, waves: wavesGen, cafe: cafeGen, fire: fireGen };

    return {
      GROUPS: GROUPS, LAYERS: LAYERS, IDS: IDS, PRESETS: PRESETS, MOODS: MOODS, TIMERS: TIMERS, MAX_MIXES: MAX_MIXES,
      FADE_DB: FADE_DB, FADE_FLOOR: FADE_FLOOR, RAIL: RAIL, AXLE: AXLE, BOGIE: BOGIE, SPECIES: SPECIES,
      clamp: clamp, rng: rng, seedOf: seedOf, expo: expo,
      layer: layer, isChoice: isChoice, optIds: optIds, optLabel: optLabel, layerLabel: layerLabel,
      normalizeMix: normalizeMix, emptyMix: emptyMix, cloneMix: cloneMix, activeIds: activeIds,
      encodeLayers: encodeLayers, decodeLayers: decodeLayers, sameSound: sameSound, summary: summary,
      preset: preset, applyPreset: applyPreset, matchPreset: matchPreset,
      cleanName: cleanName, emptyStore: emptyStore, normalizeStore: normalizeStore, serializeStore: serializeStore,
      sameStore: sameStore, mergeStores: mergeStores, findSaved: findSaved, newId: newId,
      addSaved: addSaved, updateSaved: updateSaved, renameSaved: renameSaved, deleteSaved: deleteSaved,
      fadeLen: fadeLen, timerGain: timerGain, fadePlan: fadePlan, fmtClock: fmtClock, timerLabel: timerLabel,
      thunderGen: thunderGen, thunderEnvelope: thunderEnvelope, birdsGen: birdsGen, makeSong: makeSong, songLen: songLen,
      trainGen: trainGen, trainSpeed: trainSpeed, clockGen: clockGen, wavesGen: wavesGen, cafeGen: cafeGen, fireGen: fireGen,
      cricketPattern: cricketPattern, GENS: GENS
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Model;
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;

  // UI_PLACEHOLDER
})();
