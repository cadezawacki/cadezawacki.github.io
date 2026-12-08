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

  // =========================================================================
  // The panel
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('ambience.css');
  var SYNTH_URL = Cade.asset('ambience-synth.js');           // resolve now, while currentScript is us

  var PANEL_ID = 'ambience-panel', TITLE = '🎚️ Ambience Mixer', CHIP_ICON = '🎚️';
  var K_STATE = 'cade-ambience', K_SHADOW = 'cade-ambience-shadow';
  var AC = window.AudioContext || window.webkitAudioContext;
  var NAV = window.navigator || {};
  var IS_IOS = /iP(hone|ad|od)/.test(NAV.userAgent || '') || (NAV.platform === 'MacIntel' && NAV.maxTouchPoints > 1);
  var LOOK_FG = 0.6, LOOK_BG = 5;         // event lookahead (s): visible / hidden (background timers run ~1 Hz)
  var TABS = [['mix', 'Mixer'], ['presets', 'Presets'], ['saved', 'Saved']];
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor"/></svg>';
  var ICON_EDIT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
  var ICON_UPD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4.2h-4.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_DEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var SILENT_URL = null;

  var esc = function (s) { return Cade.escapeHtml(String(s == null ? '' : s)); };
  function noop() {}
  function nowS() { return Math.floor(Date.now() / 1000); }
  function toast(m, t, ms) { try { Cade.showToast(m, t || 'info', ms || 1800); } catch (e) {} }
  function haptic(ms) { try { if (Cade.haptic) Cade.haptic(ms); } catch (e) {} }
  function loadJSON(k) { try { var s = Cade.store.get(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function saveJSON(k, o) { try { Cade.store.set(k, JSON.stringify(o)); } catch (e) {} }
  function pct(v) { return Math.round(v * 100); }

  // ---- the sound engine: one <script>, loaded when the panel first opens ----
  function loadSynth() {
    if (window.__AmbienceSynth) return Promise.resolve(window.__AmbienceSynth);
    if (window.__ambienceSynthLoading) return window.__ambienceSynthLoading;
    var p = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = SYNTH_URL; s.async = true;
      s.onload = function () { if (window.__AmbienceSynth) resolve(window.__AmbienceSynth); else reject(new Error('no engine')); };
      s.onerror = function () { reject(new Error('engine load failed')); };
      document.head.appendChild(s);
    });
    window.__ambienceSynthLoading = p;
    p.then(null, function () { window.__ambienceSynthLoading = null; });
    return p;
  }

  // ---- saved mixes: synced blob + a local shadow (see the header) ----
  var blob = null, saved = Model.emptyStore();
  function loadSaved() {
    var ns = nowS(), shadow = loadJSON(K_SHADOW);
    if (!blob) blob = Cade.syncedBlob('ambience', { onChange: onRemote });
    var cur = Model.normalizeStore(blob.get(), ns);
    saved = Model.mergeStores(Model.mergeStores(shadow ? Model.normalizeStore(shadow, ns) : Model.emptyStore(), saved, ns), cur, ns);
    // a remote copy replaced this device's edits while the widget wasn't loaded: put them back
    if (!Model.sameStore(saved, cur)) persistSaved();
  }
  function persistSaved() {
    var ser = Model.serializeStore(saved);
    try { blob.set(ser); } catch (e) {}
    saveJSON(K_SHADOW, ser);
  }
  function onRemote(data) {
    var ns = nowS(), remote = Model.normalizeStore(data, ns);
    saved = Model.mergeStores(saved, remote, ns);
    if (!Model.sameStore(saved, remote)) persistSaved();
    else saveJSON(K_SHADOW, Model.serializeStore(saved));
    if (!P) return;
    if (P.renaming && !Model.findSaved(saved, P.renaming)) P.renaming = null;
    if (P.src && P.src.kind === 'saved' && !Model.findSaved(saved, P.src.id)) P.src = null;
    if (P.renaming) { P.dirty = true; return; }
    renderSaved(); renderNow(); renderTabs();
  }

  // =========================================================================
  // State (only while the panel is open)
  // =========================================================================
  var P = null;
  function q(sel) { return P ? P.el.querySelector(sel) : null; }
  function qa(sel) { return P ? P.el.querySelectorAll(sel) : []; }
  function isMin() { return !!(P && Cade.isMinimized && Cade.isMinimized(P.el)); }
  function saveSoon() { if (!P) return; clearTimeout(P.saveT); P.saveT = setTimeout(saveNow, 400); }
  function saveNow() {
    if (!P) return;
    clearTimeout(P.saveT); P.saveT = 0;
    saveJSON(K_STATE, { mix: P.mix, vol: P.vol, mins: P.mins, tab: P.tab, mood: P.mood, src: P.src });
  }
  function normSrc(s) {
    if (!s || typeof s.id !== 'string') return null;
    if (s.kind === 'preset' && Model.preset(s.id)) return { kind: 'preset', id: s.id };
    if (s.kind === 'saved' && Model.findSaved(saved, s.id)) return { kind: 'saved', id: s.id };
    return null;
  }
  function srcMix() {
    var s = P.src, e;
    if (!s) return null;
    if (s.kind === 'preset') return Model.applyPreset(P.mix, s.id);
    e = Model.findSaved(saved, s.id);
    return e ? Model.decodeLayers(e.l, P.mix) : null;
  }
  function srcName() {
    var s = P.src, e;
    if (s && s.kind === 'preset' && (e = Model.preset(s.id))) return e.name;
    if (s && s.kind === 'saved' && (e = Model.findSaved(saved, s.id))) return e.name;
    return '';
  }
  function curName() {
    var n = srcName(), m;
    if (n) return n;
    m = Model.matchPreset(P.mix);
    return m ? Model.preset(m).name : 'Your mix';
  }
  function isEdited() { var m = srcMix(); return !!m && !Model.sameSound(P.mix, m); }
  function anyOn() { return Model.activeIds(P.mix).length > 0; }

  // ---- timer: seconds counted on the audio clock (pauses don't count) ----
  function tmElapsed() {
    var T = P.tm;
    if (T.base != null && P.A) return Math.max(0, P.A.ctx.currentTime - T.base);
    return T.acc;
  }
  function tmLeft() { return P.tm.total ? Math.max(0, P.tm.total - tmElapsed()) : 0; }
  function tmStart() {                         // a run begins (play): the engine's fade follows the plan
    var A = P.A, T = P.tm, E = A && A.E;
    if (!E) return;
    var lead = 0.3, t = A.ctx.currentTime;
    T.base = t - T.acc;
    if (!T.total) { E.timer(null, 0, lead); return; }
    E.timer(Model.fadePlan(t + lead - T.base, T.total), T.base, lead);
    armEnd();
  }
  function tmHold() {                          // a run ends (pause)
    var T = P.tm;
    if (T.base != null && P.A) T.acc = tmElapsed();
    T.base = null;
    clearTimeout(P.endT); P.endT = 0;
  }
  function armEnd() {
    clearTimeout(P.endT); P.endT = 0;
    if (!P.tm.total || !P.playing) return;
    P.endT = setTimeout(checkEnd, Math.max(200, tmLeft() * 1000 + 150));
  }
  function checkEnd() {
    if (!P || !P.playing || !P.tm.total) return;
    if (tmLeft() > 0.05) { armEnd(); return; }
    pause(true);
    P.tm.acc = 0;
    renderNow();
    toast('Timer done — faded out', 'success', 2400);
  }
  function setTimer(mins) {
    P.mins = Model.TIMERS.indexOf(mins) >= 0 ? mins : 0;
    P.tm.total = P.mins * 60; P.tm.acc = 0;
    if (P.playing && P.A && P.A.E) { P.tm.base = null; tmStart(); }
    else P.tm.base = null;
    saveSoon(); renderNow();
  }

  // =========================================================================
  // Audio
  // =========================================================================
  // Made on the first Play tap (a user gesture: iOS and Chrome need one).
  function audio() {
    if (!AC) { toast('This browser can’t play Web Audio', 'error', 2500); return null; }
    var A = P.A;
    if (!A) {
      var ctx;
      try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { try { ctx = new AC(); } catch (e2) { toast('Couldn’t start audio', 'error'); return null; } }
      A = P.A = { ctx: ctx, E: null, wait: [] };
      try { var b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); b.connect(ctx.destination); b.start(0); } catch (e) {} // iOS unlock
      ctx.onstatechange = function () { if (P && P.A === A) renderPlay(); };
      loadSynth().then(function (S) {
        if (!P || P.A !== A) return;
        A.E = S.create(ctx, Model, {});
        A.E.lookahead = document.hidden ? LOOK_BG : LOOK_FG;
        A.E.setMaster(P.vol, 0.01);
        var w = A.wait; A.wait = [];
        w.forEach(function (f) { f(A.E); });
      }, function () {
        if (!P || P.A !== A) return;
        toast('Couldn’t load the sound engine', 'error', 2500);
        pause();
      });
    }
    if (A.ctx.state !== 'running') { try { var pr = A.ctx.resume(); if (pr && pr.catch) pr.catch(noop); } catch (e) {} }
    return A;
  }
  function withEngine(f) { if (P.A.E) f(P.A.E); else P.A.wait.push(f); }
  function eng() { return P && P.A && P.A.E; }

  // iOS: Web Audio follows the ring / silent switch. The Audio Session API (iOS
  // 17+) or a silent looping <audio> element switches the page to "playback".
  function silentWav() {
    var n = 4000, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    function s4(o, s) { for (var j = 0; j < 4; j++) v.setUint8(o + j, s.charCodeAt(j)); }
    s4(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s4(8, 'WAVE'); s4(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true);
    v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s4(36, 'data'); v.setUint32(40, n * 2, true);
    return new Blob([buf], { type: 'audio/wav' });
  }
  function playbackSession(on) {
    var s = NAV.audioSession;
    if (s) {
      try {
        if (on && s.type !== 'playback') { if (P.prevSession == null) P.prevSession = s.type || 'auto'; s.type = 'playback'; }
        if (!on && P.prevSession != null) { s.type = P.prevSession; P.prevSession = null; }
      } catch (e) {}
      return;
    }
    if (!IS_IOS) return;
    if (on) {
      if (!P.silent) {
        if (!SILENT_URL) SILENT_URL = URL.createObjectURL(silentWav());
        var el = document.createElement('audio');
        el.setAttribute('x-webkit-airplay', 'deny'); el.setAttribute('playsinline', '');
        el.preload = 'auto'; el.loop = true; el.src = SILENT_URL;
        P.silent = el;
      }
      if (P.silent.paused) { try { var pr = P.silent.play(); if (pr && pr.catch) pr.catch(noop); } catch (e) {} }
    } else if (P.silent) { try { P.silent.pause(); } catch (e) {} }
  }
  // Lock-screen / headset controls: play, pause, and next / previous preset.
  function mediaSession(off) {
    var ms = NAV.mediaSession;
    if (!ms) return;
    var acts = ['play', 'pause', 'stop', 'nexttrack', 'previoustrack'];
    try {
      if (off) {
        acts.forEach(function (a) { try { ms.setActionHandler(a, null); } catch (e) {} });
        ms.metadata = null; ms.playbackState = 'none';
        return;
      }
      if (typeof window.MediaMetadata === 'function') {
        var sum = Model.summary(P.mix);
        ms.metadata = new window.MediaMetadata({ title: curName(), artist: sum.join(' · ') || 'Ambience', album: 'Ambience Mixer' });
      }
      var h = {
        play: function () { if (P) play(); }, pause: function () { if (P) pause(); }, stop: function () { if (P) pause(); },
        nexttrack: function () { if (P) stepPreset(1); }, previoustrack: function () { if (P) stepPreset(-1); }
      };
      acts.forEach(function (a) { try { ms.setActionHandler(a, h[a]); } catch (e) {} });
      ms.playbackState = P.playing ? 'playing' : 'paused';
    } catch (e) {}
  }

  // ---- transport ----
  function play() {
    if (!P) return;
    if (!anyOn()) { toast('Turn on a sound or pick a preset first'); return; }
    if (P.playing) {                              // iOS may have interrupted the context
      if (P.A && P.A.ctx.state !== 'running') audio();
      return;
    }
    var A = audio();
    if (!A) return;
    P.playing = true;
    clearTimeout(P.susT);
    playbackSession(true);
    withEngine(function (E) {
      if (!P || !P.playing || P.A !== A) return;
      E.apply(P.mix);
      E.transport(true, 1.2);
      tmStart();
      E.tick();
    });
    startTick();
    afterState();
    haptic(8);
  }
  function pause(done) {
    if (!P || !P.playing) return;
    P.playing = false;
    tmHold();
    var A = P.A;
    if (A && A.E) A.E.transport(false, done ? 0.05 : 0.35);
    clearTimeout(P.susT);
    P.susT = setTimeout(function () {         // no CPU while paused
      if (P && !P.playing && P.A === A && A) { try { var pr = A.ctx.suspend(); if (pr && pr.catch) pr.catch(noop); } catch (e) {} }
    }, 500);
    if (P.silent) { try { P.silent.pause(); } catch (e) {} }
    stopTick();
    afterState();
  }
  function togglePlay() { if (P.playing) pause(); else play(); }
  function afterState() { mediaSession(); renderPlay(); renderNow(); }
  function startTick() {
    if (P.tickT) return;
    P.tickT = setInterval(tick, 250);
  }
  function stopTick() { clearInterval(P.tickT); P.tickT = 0; }
  function tick() {
    if (!P) return;
    var E = eng();
    if (E && P.playing) E.tick();
    var s = Math.floor(Date.now() / 1000);
    if (s !== P.lastSec) {
      P.lastSec = s;
      if (P.tm.total && P.playing && tmLeft() <= 0.05) { checkEnd(); return; }
      if (!document.hidden) renderTime();
    }
  }

  // ---- mix changes ----
  function pushLayer(id) { var E = eng(); if (E) E.set(id, P.mix[id]); }
  function changed(id) {                           // one layer changed (on/off, volume, variation)
    saveSoon();
    if (id) pushLayer(id); else { var E = eng(); if (E) E.apply(P.mix); }
    if (P.playing && !anyOn()) pause();
    renderNow(); renderMarks();
    if (P.playing) mediaSession();
  }
  function toggleLayer(id) {
    var s = P.mix[id];
    s.on = !s.on;
    haptic(6);
    changed(id); renderLayer(id);
    if (s.on && !P.playing) play();               // a sound turned on: let it be heard
  }
  function loadMix(mix, src, autoplay) {
    P.mix = Model.normalizeMix(mix);
    P.src = src;
    haptic(6);
    changed(null); renderLayers(); renderSaved();
    if (autoplay && !P.playing) play();
  }
  function loadPreset(id, autoplay) {
    if (!Model.preset(id)) return;
    loadMix(Model.applyPreset(P.mix, id), { kind: 'preset', id: id }, autoplay);
  }
  function stepPreset(d) {
    var L = Model.PRESETS, i = -1, k;
    if (P.src && P.src.kind === 'preset') for (k = 0; k < L.length; k++) if (L[k].id === P.src.id) i = k;
    i = i < 0 ? (d > 0 ? 0 : L.length - 1) : (i + d + L.length) % L.length;
    loadPreset(L[i].id, true);
  }
  function setVol(v) {
    P.vol = Model.clamp(v, 0, 1);
    var E = eng(); if (E) E.setMaster(P.vol);
    var o = q('.amb-volv'); if (o) o.textContent = String(pct(P.vol));
    saveSoon();
  }

  // ---- saved mixes ----
  function uniqueName(base) {
    var names = {}, n = 2, s = base;
    saved.mixes.forEach(function (m) { names[m.name.toLowerCase()] = 1; });
    while (names[s.toLowerCase()]) s = base + ' ' + n++;
    return s;
  }
  function saveCurrent() {
    var inp = q('.amb-sname'), name = Model.cleanName(inp ? inp.value : '');
    if (!anyOn()) { toast('Turn on a sound first'); return; }
    if (saved.mixes.length >= Model.MAX_MIXES) { toast('That’s the most mixes you can keep — delete one first', 'error', 2600); return; }
    if (!name) name = uniqueName(srcName() || 'My mix');
    var t = nowS();
    saved.mixes.forEach(function (m) { if (m.c >= t) t = m.c + 1; });     // newest stays on top
    var e = Model.addSaved(saved, name, P.mix, t);
    if (!e) { toast('Couldn’t save that mix', 'error'); return; }
    persistSaved();
    P.src = { kind: 'saved', id: e.id };
    if (inp) inp.value = '';
    saveSoon(); renderSaved(); renderNow(); renderTabs();
    toast('Saved “' + e.name + '”', 'success');
  }
  function updateSavedMix(id) {
    var e = Model.updateSaved(saved, id, P.mix, nowS());
    if (!e) return;
    persistSaved();
    P.src = { kind: 'saved', id: id };
    saveSoon(); renderSaved(); renderNow();
    toast('Updated “' + e.name + '”', 'success');
  }
  function finishRename(commit) {
    var id = P.renaming, inp = q('.amb-rn');
    if (!id) return;
    P.renaming = null;
    if (commit && inp && Model.renameSaved(saved, id, inp.value, nowS())) persistSaved();
    renderSaved(); renderNow();
    var b = q('[data-load="' + id + '"]'); if (b) b.focus();
  }
  function deleteMix(id) {
    var e = Model.findSaved(saved, id);
    if (!e || !Model.deleteSaved(saved, id, nowS())) return;
    persistSaved();
    if (P.src && P.src.kind === 'saved' && P.src.id === id) P.src = null;
    saveSoon(); renderSaved(); renderNow(); renderTabs();
    toast('Deleted “' + e.name + '”');
  }
  function disarm() {
    P.delArm = null; clearTimeout(P.delT);
    var x = q('.amb-del.arm'); if (x) { x.classList.remove('arm'); x.innerHTML = ICON_DEL; x.setAttribute('aria-label', 'Delete'); }
  }

  // =========================================================================
  // Rendering
  // =========================================================================
  function skeleton() {
    var tm = Model.TIMERS.map(function (m) { return '<option value="' + m + '">' + esc(Model.timerLabel(m)) + '</option>'; }).join('');
    return '<div class="amb"><div class="amb-top">' +
      '<section class="amb-now">' +
        '<button type="button" class="amb-play" data-act="play" aria-label="Play">' + ICON_PLAY + '</button>' +
        '<div class="amb-info"><div class="amb-name"></div><div class="amb-sum"></div></div>' +
      '</section>' +
      '<div class="amb-ctl">' +
        '<label class="amb-vol"><span class="amb-ml">Volume</span><input type="range" min="0" max="100" step="1" data-in="vol" aria-label="Master volume"><span class="amb-volv"></span></label>' +
        '<label class="amb-tm"><span class="amb-ml">Timer</span><select data-in="mins" aria-label="Sleep timer">' + tm + '</select><span class="amb-left"></span></label>' +
      '</div>' +
      '<div class="amb-tabs" role="tablist">' + TABS.map(function (t) {
        return '<button type="button" role="tab" data-tab="' + t[0] + '" aria-controls="amb-pane-' + t[0] + '">' + t[1] + '<span class="amb-cnt"></span></button>';
      }).join('') + '</div></div>' +
      '<div class="amb-pane" id="amb-pane-mix" data-pane="mix" role="tabpanel"></div>' +
      '<div class="amb-pane" id="amb-pane-presets" data-pane="presets" role="tabpanel"></div>' +
      '<div class="amb-pane" id="amb-pane-saved" data-pane="saved" role="tabpanel"></div>' +
    '</div>';
  }
  function layerHtml(L) {
    var v = L.vary, ctl;
    if (v.opts) {
      ctl = '<div class="amb-sl amb-sl-opt"><span class="amb-ml">' + esc(v.label) + '</span><div class="amb-seg" role="radiogroup" aria-label="' + esc(L.name + ' ' + v.label.toLowerCase()) + '">' +
        v.opts.map(function (o) { return '<button type="button" role="radio" data-opt="' + L.id + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div></div>';
    } else {
      ctl = '<label class="amb-sl"><span class="amb-ml">' + esc(v.label) + '</span><input type="range" min="0" max="100" step="1" data-vary="' + L.id + '" aria-label="' + esc(L.name + ' ' + v.label.toLowerCase()) + '">' +
        '<span class="amb-ends" aria-hidden="true"><span>' + esc(v.lo) + '</span><span>' + esc(v.hi) + '</span></span></label>';
    }
    return '<div class="amb-ly" data-ly="' + L.id + '" data-hue="' + L.hue + '">' +
      '<button type="button" class="amb-lyb" data-tog="' + L.id + '" aria-pressed="false">' +
        '<span class="amb-ic" aria-hidden="true">' + L.icon + '</span><span class="amb-ln"></span><span class="amb-lv"></span>' +
        '<span class="amb-sw" aria-hidden="true"><i></i></span></button>' +
      '<div class="amb-lyc">' +
        '<label class="amb-sl"><span class="amb-ml">Volume</span><input type="range" min="0" max="100" step="1" data-lvol="' + L.id + '" aria-label="' + esc(L.name + ' volume') + '"></label>' +
        ctl +
      '</div></div>';
  }
  function buildMixer() {
    q('[data-pane="mix"]').innerHTML = Model.GROUPS.map(function (g) {
      var ls = Model.LAYERS.filter(function (L) { return L.group === g.id; });
      return '<div class="amb-grp"><div class="amb-gh"><span class="amb-ml">' + esc(g.name) + '</span></div>' + ls.map(layerHtml).join('') + '</div>';
    }).join('') + '<p class="amb-note">Every sound is made live on this device: nothing is downloaded, and no two minutes are quite the same.</p>';
  }
  function renderLayer(id) {
    var row = q('[data-ly="' + id + '"]'), s = P.mix[id], L = Model.layer(id);
    if (!row) return;
    row.classList.toggle('on', s.on);
    var b = row.querySelector('[data-tog]');
    b.setAttribute('aria-pressed', s.on ? 'true' : 'false');
    b.setAttribute('aria-label', (s.on ? 'Turn off ' : 'Turn on ') + Model.layerLabel(id, s.vary));
    row.querySelector('.amb-ln').textContent = Model.layerLabel(id, s.vary);
    row.querySelector('.amb-lv').textContent = s.on ? String(pct(s.vol)) : '';
    var vi = row.querySelector('[data-lvol]');
    if (document.activeElement !== vi || !P.drag) vi.value = String(pct(s.vol));
    if (L.vary.opts) {
      var bs = row.querySelectorAll('[data-opt]');
      for (var i = 0; i < bs.length; i++) {
        var on = bs[i].getAttribute('data-v') === s.vary;
        bs[i].classList.toggle('on', on);
        bs[i].setAttribute('aria-checked', on ? 'true' : 'false');
        bs[i].tabIndex = s.on ? 0 : -1;
      }
    } else {
      var r = row.querySelector('[data-vary]');
      r.value = String(pct(s.vary));
      r.tabIndex = s.on ? 0 : -1;
    }
    vi.tabIndex = s.on ? 0 : -1;
  }
  function renderLayers() { Model.IDS.forEach(renderLayer); }
  function renderPresets() {
    var moods = '<div class="amb-moods" role="group" aria-label="Filter presets">' + Model.MOODS.map(function (m) {
      return '<button type="button" data-mood="' + m.id + '" aria-pressed="false">' + esc(m.name) + '</button>';
    }).join('') + '</div>';
    var list = Model.PRESETS.filter(function (p) { return P.mood === 'all' || p.mood === P.mood; });
    var grid = '<div class="amb-grid">' + list.map(function (p) {
      var ic = Object.keys(p.l).map(function (id) { return Model.layer(id).icon; }).join(' ');
      return '<button type="button" class="amb-pc" data-preset="' + p.id + '" data-pmood="' + p.mood + '" aria-pressed="false">' +
        '<span class="amb-pn">' + esc(p.name) + '</span><span class="amb-pd">' + esc(p.desc) + '</span>' +
        '<span class="amb-pi" aria-hidden="true">' + ic + '</span><span class="amb-pm">' + esc(p.mood) + '</span></button>';
    }).join('') + '</div>';
    q('[data-pane="presets"]').innerHTML = moods + grid;
    renderMarks();
  }
  function renderMarks() {
    var bs = qa('[data-preset]'), cur = P.src && P.src.kind === 'preset' ? P.src.id : Model.matchPreset(P.mix), ed = isEdited(), i;
    for (i = 0; i < bs.length; i++) {
      var on = bs[i].getAttribute('data-preset') === cur;
      bs[i].classList.toggle('on', on);
      bs[i].classList.toggle('amb-edited', on && ed && P.src && P.src.kind === 'preset');
      bs[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    bs = qa('[data-mood]');
    for (i = 0; i < bs.length; i++) {
      var m = bs[i].getAttribute('data-mood') === P.mood;
      bs[i].classList.toggle('on', m); bs[i].setAttribute('aria-pressed', m ? 'true' : 'false');
    }
    bs = qa('[data-load]');
    for (i = 0; i < bs.length; i++) {
      var sv = !!P.src && P.src.kind === 'saved' && bs[i].getAttribute('data-load') === P.src.id;
      bs[i].parentNode.classList.toggle('on', sv);
      bs[i].setAttribute('aria-pressed', sv ? 'true' : 'false');
    }
    var up = qa('[data-upd]');
    for (i = 0; i < up.length; i++) {
      var e = Model.findSaved(saved, up[i].getAttribute('data-upd'));
      up[i].hidden = !e || Model.sameSound(P.mix, Model.decodeLayers(e.l, P.mix)) || !anyOn();
    }
  }
  function renderSaved() {
    var pane = q('[data-pane="saved"]'), act = document.activeElement, keep = act && pane.contains(act) ? act.getAttribute('data-load') || act.getAttribute('data-ren') : null;
    var form = '<div class="amb-save"><input type="text" class="amb-sname" maxlength="40" placeholder="Name this mix" aria-label="Name for the current mix" enterkeyhint="done">' +
      '<button type="button" class="amb-btn" data-act="save">Save mix</button></div>';
    var rows = saved.mixes.length ? '<ul class="amb-list">' + saved.mixes.slice().reverse().map(function (m) {
      var mix = Model.decodeLayers(m.l, null), sum = Model.summary(mix).join(' · ');
      if (P.renaming === m.id) {
        return '<li class="amb-sv amb-ren"><input type="text" class="amb-rn" maxlength="40" value="' + esc(m.name) + '" aria-label="New name" enterkeyhint="done">' +
          '<button type="button" class="amb-btn" data-act="ren-ok">Rename</button><button type="button" class="amb-lnk" data-act="ren-x">Cancel</button></li>';
      }
      return '<li class="amb-sv"><button type="button" class="amb-svb" data-load="' + m.id + '" aria-pressed="false">' +
          '<span class="amb-svn">' + esc(m.name) + '</span><span class="amb-svs">' + esc(sum) + '</span></button>' +
        '<span class="amb-sva">' +
          '<button type="button" class="amb-ib" data-upd="' + m.id + '" aria-label="Update ' + esc(m.name) + ' to the current mix" title="Update to the current mix">' + ICON_UPD + '</button>' +
          '<button type="button" class="amb-ib" data-ren="' + m.id + '" aria-label="Rename ' + esc(m.name) + '" title="Rename">' + ICON_EDIT + '</button>' +
          '<button type="button" class="amb-ib amb-del" data-del="' + m.id + '" aria-label="Delete" title="Delete">' + ICON_DEL + '</button>' +
        '</span></li>';
    }).join('') + '</ul>' : '<p class="amb-empty">No saved mixes yet. Set up the layers you like, name the mix and save it — it follows you to your other devices when Sync is on.</p>';
    var old = q('.amb-sname'), typed = old ? old.value : '';
    pane.innerHTML = form + rows;
    if (typed) q('.amb-sname').value = typed;
    P.delArm = null;
    renderMarks();
    if (P.renaming) { var rn = q('.amb-rn'); if (rn) { rn.focus(); rn.select(); } }
    else if (keep) { var k = q('[data-load="' + keep + '"]') || q('[data-ren="' + keep + '"]'); if (k) k.focus(); }
  }
  function renderTabs() {
    var bs = qa('[data-tab]');
    for (var i = 0; i < bs.length; i++) {
      var t = bs[i].getAttribute('data-tab'), on = t === P.tab;
      bs[i].classList.toggle('on', on);
      bs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      bs[i].tabIndex = on ? 0 : -1;
      var c = bs[i].querySelector('.amb-cnt');
      if (t === 'mix') c.textContent = Model.activeIds(P.mix).length ? ' ' + Model.activeIds(P.mix).length : '';
      else if (t === 'saved') c.textContent = saved.mixes.length ? ' ' + saved.mixes.length : '';
    }
    var ps = qa('[data-pane]');
    for (i = 0; i < ps.length; i++) ps[i].hidden = ps[i].getAttribute('data-pane') !== P.tab;
  }
  function renderPlay() {
    var b = q('.amb-play');
    if (!b) return;
    var stalled = P.playing && P.A && P.A.ctx.state !== 'running';
    b.innerHTML = P.playing ? ICON_PAUSE : ICON_PLAY;
    b.setAttribute('aria-label', P.playing ? 'Pause' : 'Play');
    b.classList.toggle('amb-on', P.playing);
    b.classList.toggle('amb-stalled', !!stalled);
    b.title = stalled ? 'Tap to resume sound' : P.playing ? 'Pause (Space)' : 'Play (Space)';
    P.root.classList.toggle('amb-playing', P.playing);
    renderChip();
  }
  function renderNow() {
    if (!P) return;
    var n = curName(), ed = isEdited(), sum = Model.summary(P.mix);
    q('.amb-name').innerHTML = esc(n) + (ed ? ' <span class="amb-ed">edited</span>' : '');
    q('.amb-sum').textContent = sum.length ? sum.join(' · ') : 'Nothing on — pick a preset or turn on a sound';
    var sel = q('[data-in="mins"]'); if (sel && sel.value !== String(P.mins)) sel.value = String(P.mins);
    renderTime(); renderTabs(); renderMarks(); renderChip();
  }
  function renderTime() {
    var o = q('.amb-left');
    if (!o) return;
    var s = '';
    if (P.tm.total) {
      var left = tmLeft(), fade = Model.fadeLen(P.tm.total);
      s = Model.fmtClock(left) + (P.playing && left <= fade ? ' · fading' : P.playing ? ' left' : tmElapsed() > 0 ? ' left · paused' : '');
    }
    if (o.textContent !== s) o.textContent = s;
    renderChip();
  }
  function chipLabel() {
    if (!P) return CHIP_ICON + ' Ambience';
    var s = CHIP_ICON + ' ' + (P.playing ? '' : '❚❚ ') + curName();
    if (P.tm.total && (P.playing || tmElapsed() > 0)) s += ' · ' + Model.fmtClock(tmLeft());
    return s;
  }
  function renderChip() {
    var chip = P && P.el.__dockChip;
    if (chip && chip.isConnected) { var t = chipLabel(); if (chip.textContent !== t) chip.textContent = t; }
  }
  function renderAll() {
    q('[data-in="vol"]').value = String(pct(P.vol));
    q('.amb-volv').textContent = String(pct(P.vol));
    renderLayers(); renderPresets(); renderSaved(); renderPlay(); renderNow();
  }

  // =========================================================================
  // Events
  // =========================================================================
  function onClick(e) {
    var t = e.target, b;
    if (!P || !t.closest) return;
    if (!t.closest('.amb-del')) disarm();
    if ((b = t.closest('[data-act]'))) {
      var a = b.getAttribute('data-act');
      if (a === 'play') togglePlay();
      else if (a === 'save') saveCurrent();
      else if (a === 'ren-ok') finishRename(true);
      else if (a === 'ren-x') finishRename(false);
      return;
    }
    if ((b = t.closest('[data-tog]'))) { toggleLayer(b.getAttribute('data-tog')); return; }
    if ((b = t.closest('[data-opt]'))) {
      var id = b.getAttribute('data-opt');
      P.mix[id].vary = b.getAttribute('data-v');
      changed(id); renderLayer(id);
      return;
    }
    if ((b = t.closest('[data-tab]'))) { P.tab = b.getAttribute('data-tab'); saveSoon(); renderTabs(); return; }
    if ((b = t.closest('.amb-pc'))) { loadPreset(b.getAttribute('data-preset'), true); return; }
    if ((b = t.closest('[data-mood]'))) { P.mood = b.getAttribute('data-mood'); saveSoon(); renderPresets(); var f = q('[data-mood="' + P.mood + '"]'); if (f) f.focus(); return; }
    if ((b = t.closest('[data-load]'))) {
      var m = Model.findSaved(saved, b.getAttribute('data-load'));
      if (m) loadMix(Model.decodeLayers(m.l, P.mix), { kind: 'saved', id: m.id }, true);
      return;
    }
    if ((b = t.closest('[data-upd]'))) { updateSavedMix(b.getAttribute('data-upd')); return; }
    if ((b = t.closest('[data-ren]'))) { P.renaming = b.getAttribute('data-ren'); renderSaved(); return; }
    if ((b = t.closest('[data-del]'))) {
      var did = b.getAttribute('data-del');
      if (P.delArm === did) { disarm(); deleteMix(did); return; }
      disarm();
      P.delArm = did; b.classList.add('arm'); b.textContent = 'Delete?'; b.setAttribute('aria-label', 'Tap again to delete');
      P.delT = setTimeout(function () { if (P) disarm(); }, 3000);
    }
  }
  function onInput(e) {
    var t = e.target, k;
    if (!P || !t.getAttribute) return;
    if ((k = t.getAttribute('data-in')) === 'vol') { setVol((+t.value || 0) / 100); return; }
    if ((k = t.getAttribute('data-lvol'))) {
      P.drag = true;
      P.mix[k].vol = Model.clamp((+t.value || 0) / 100, 0, 1);
      var lv = t.closest('.amb-ly').querySelector('.amb-lv'); if (lv) lv.textContent = String(pct(P.mix[k].vol));
      changed(k);
      return;
    }
    if ((k = t.getAttribute('data-vary'))) { P.mix[k].vary = Model.clamp((+t.value || 0) / 100, 0, 1); changed(k); }
  }
  function onChange(e) {
    var t = e.target;
    if (!P || !t.getAttribute) return;
    P.drag = false;
    if (t.getAttribute('data-in') === 'mins') { setTimer(+t.value || 0); return; }
    var k = t.getAttribute('data-lvol') || t.getAttribute('data-vary');
    if (k) { P.mix = Model.normalizeMix(P.mix); renderLayer(k); renderNow(); }
  }
  function textFocus() {
    var ae = document.activeElement;
    return !!ae && (ae.isContentEditable || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || (ae.tagName === 'INPUT' && !/^(range|checkbox|radio|button)$/.test(ae.type)));
  }
  function onKey(e) {
    if (!P) return;
    var t = e.target;
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (P.renaming) { finishRename(false); return; }
      if (P.delArm) { disarm(); return; }
      if (t && t.classList && t.classList.contains('amb-sname') && t.value) { t.value = ''; return; }
      close();
      return;
    }
    if (e.key === 'Enter' && t && t.classList) {
      if (t.classList.contains('amb-sname')) { e.preventDefault(); saveCurrent(); return; }
      if (t.classList.contains('amb-rn')) { e.preventDefault(); finishRename(true); return; }
    }
    if ((e.key === ' ' || e.key === 'Spacebar') && !e.ctrlKey && !e.metaKey && !e.altKey && !textFocus()) {
      var tag = t && t.tagName;
      if (tag === 'BUTTON' && !t.classList.contains('amb-play')) return;     // Space presses the focused button
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) togglePlay();
      return;
    }
    // arrow keys move between the tabs
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && t && t.getAttribute && t.getAttribute('data-tab')) {
      e.preventDefault();
      var i = 0; TABS.forEach(function (x, j) { if (x[0] === P.tab) i = j; });
      P.tab = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0];
      saveSoon(); renderTabs();
      var f = q('[data-tab="' + P.tab + '"]'); if (f) f.focus();
    }
  }
  function onVis() {
    if (!P) return;
    var E = eng();
    if (E) E.lookahead = document.hidden ? LOOK_BG : LOOK_FG;
    if (document.hidden) { if (E && P.playing) E.tick(); return; }
    if (P.playing && P.A && P.A.ctx.state !== 'running') audio();
    if (P.playing && P.tm.total && tmLeft() <= 0.05) checkEnd();
    if (P.dirty) { P.dirty = false; renderSaved(); }
    renderPlay(); renderNow();
  }

  // ---- open / close ----
  function teardown() {
    if (!P) return;
    var st = P;
    clearInterval(st.tickT); clearTimeout(st.endT); clearTimeout(st.susT); clearTimeout(st.delT);
    saveNow();
    document.removeEventListener('visibilitychange', onVis);
    mediaSession(true);
    playbackSession(false);
    if (st.silent) { try { st.silent.pause(); st.silent.removeAttribute('src'); st.silent.load(); } catch (e) {} st.silent = null; }
    if (SILENT_URL) { try { URL.revokeObjectURL(SILENT_URL); } catch (e) {} SILENT_URL = null; }
    if (st.A) {
      if (st.A.E) { try { st.A.E.dispose(); } catch (e) {} }
      try { st.A.ctx.onstatechange = null; st.A.ctx.close(); } catch (e) {}
    }
    P = null;
  }
  function close() {
    var el = document.getElementById(PANEL_ID);
    if (el) el.remove();
    teardown();
  }
  function open() {
    if (Cade.closeAllMenus) Cade.closeAllMenus();
    if (document.getElementById(PANEL_ID)) { close(); return; }
    loadSaved();
    var st = loadJSON(K_STATE) || {}, el = Cade.mkPanel(PANEL_ID, TITLE, skeleton());
    var vol = +st.vol, mins = Model.TIMERS.indexOf(st.mins) >= 0 ? st.mins : 0;
    P = {
      el: el, root: el.querySelector('.amb'),
      mix: st.mix ? Model.normalizeMix(st.mix) : Model.applyPreset(Model.emptyMix(), 'rainy-cafe'),
      src: st.mix ? null : { kind: 'preset', id: 'rainy-cafe' },
      vol: isFinite(vol) ? Model.clamp(vol, 0, 1) : 0.7, mins: mins,
      tab: TABS.some(function (t) { return t[0] === st.tab; }) ? st.tab : 'mix',
      mood: Model.MOODS.some(function (m) { return m.id === st.mood; }) ? st.mood : 'all',
      tm: { total: mins * 60, acc: 0, base: null },
      playing: false, A: null, tickT: 0, endT: 0, susT: 0, saveT: 0, delT: 0, delArm: null, renaming: null,
      lastSec: 0, drag: false, dirty: false, silent: null, prevSession: null
    };
    if (st.mix) P.src = normSrc(st.src);
    el._onClose = teardown;
    // Minimize (–) parks it in the footer, still playing, with the mix and the time left.
    el.__cadeMinTo = 'footer';
    el.__cadeMinLabel = chipLabel;
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    el.addEventListener('keydown', onKey);
    el.addEventListener('cade-panel-restore', function () { if (P) { renderPlay(); renderNow(); } });
    document.addEventListener('visibilitychange', onVis);
    buildMixer();
    renderAll();
    loadSynth().then(null, noop);                   // warm it up: Play starts sooner
  }

  Cade.registerWidget({
    name: 'Ambience Mixer',
    description: 'Mix rain, thunder, waves, wind, birds, a fire, a café, a train and noise — presets, sleep timer, saved mixes',
    icon: '🎚️',
    tags: 'ambience,ambient,ambient sound,background noise,sounds,soundscape,mixer,rain,thunder,storm,wind,ocean,waves,stream,river,birds,forest,crickets,night,fireplace,fire,cafe,coffee shop,train,fan,white noise,pink noise,brown noise,clock,sleep,focus,study,relax,timer,audio',
    open: open,
    close: close,
    _model: Model,                                             // exposed for tests
    _state: function () { return P; }
  });
})();
