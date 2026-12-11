/* Mossmarch engine — the pure rules of a compact hex conquest game (no DOM).
 * Loaded by the widget (hexrealms.js) on open and required by the node tests (hexrealms.test.js).
 * Everything here is original: terrain, units, buildings, numbers and rules.
 *
 * Map: pointy-top hexes kept row-major in an odd-row offset grid (tile i = row * W + col); axial
 * (q, r) for the math. Seeded generation: fbm value noise, terrain by quantiles (so every seed has
 * the same mix), rivers that run downhill to the sea, fair starts by farthest-point sampling and
 * then topping up the weaker starts until they are within a few percent of the best.
 * Economy: cities claim nearby tiles, work one tile per citizen, grow on food and build from
 * production; gold pays unit upkeep and can rush a build. Units have moves, terrain costs, zones
 * of control and strength; combat is deterministic, so the preview is exactly what happens.
 * Fog: per player unexplored / seen before / visible, plus last-known memories of cities and
 * borders. The CPU reads only its own fog (hard rivals get a yield bonus, never extra sight).
 * CPU: a utility AI run as a stepper (one city or one unit per step) so a UI can time-slice it.
 * Saves: a compact JSON object (run-length strings for the map and fog) that round-trips exactly.
 */
(function () {
  'use strict';
  var VERSION = 1;

  // ================= tables =================
  var T_OCEAN = 0, T_COAST = 1, T_PLAINS = 2, T_GRASS = 3, T_FOREST = 4, T_HILLS = 5, T_MOUNT = 6, T_DESERT = 7;
  var TER = [
    { id: 'ocean', name: 'Ocean', f: 1, p: 0, g: 0, cost: 1, water: 1, def: 0, block: 0, high: 0, info: 'Open water. Only boats cross it.' },
    { id: 'coast', name: 'Coast', f: 1, p: 0, g: 1, cost: 1, water: 1, def: 0, block: 0, high: 0, info: 'Shallow water by the shore. A harbor adds food here.' },
    { id: 'plains', name: 'Plains', f: 1, p: 1, g: 0, cost: 1, water: 0, def: 0, block: 0, high: 0, info: 'Open, even ground.' },
    { id: 'grass', name: 'Grassland', f: 2, p: 0, g: 0, cost: 1, water: 0, def: 0, block: 0, high: 0, info: 'Rich soil: the best food.' },
    { id: 'forest', name: 'Forest', f: 1, p: 2, g: 0, cost: 2, water: 0, def: 25, block: 1, high: 0, info: 'Timber for production. Blocks sight; +25% defense.' },
    { id: 'hills', name: 'Hills', f: 0, p: 2, g: 0, cost: 2, water: 0, def: 40, block: 1, high: 1, info: 'High ground: +40% defense and +1 sight. Blocks sight.' },
    { id: 'mount', name: 'Mountains', f: 0, p: 0, g: 0, cost: 0, water: 0, def: 0, block: 1, high: 1, info: 'Impassable peaks. Block sight.' },
    { id: 'desert', name: 'Desert', f: 0, p: 1, g: 0, cost: 1, water: 0, def: 0, block: 0, high: 0, info: 'Dry and poor, unless a river or an oasis runs through.' }
  ];
  var RES = [
    null,
    { id: 'orchard', name: 'Orchard', f: 2, p: 0, g: 0, on: [T_GRASS, T_PLAINS] },
    { id: 'deer', name: 'Deer', f: 1, p: 1, g: 0, on: [T_FOREST] },
    { id: 'ore', name: 'Ore', f: 0, p: 2, g: 0, on: [T_HILLS] },
    { id: 'gems', name: 'Gems', f: 0, p: 0, g: 3, on: [T_HILLS, T_DESERT] },
    { id: 'oasis', name: 'Oasis', f: 2, p: 0, g: 1, on: [T_DESERT] },
    { id: 'fish', name: 'Fish', f: 2, p: 0, g: 0, on: [T_COAST] }
  ];
  var UNITS = [
    { id: 'founders', name: 'Founders', role: 'civ', s: 0, rs: 0, rng: 0, m: 2, sight: 2, cost: 24, civ: 1,
      info: 'Found a city where they stand. Each city you own makes the next Founders dearer.' },
    { id: 'scout', name: 'Pathfinder', role: 'scout', s: 5, rs: 0, rng: 0, m: 3, sight: 3, cost: 10, nimble: 1,
      info: 'Explorer: every land tile costs 1 move and enemy zones don’t stop it.' },
    { id: 'spear', name: 'Spearband', role: 'melee', s: 10, rs: 0, rng: 0, m: 2, sight: 2, cost: 16, vsMounted: 50,
      info: 'Steady infantry. +50% against Riders. Captures cities.' },
    { id: 'sling', name: 'Slingers', role: 'ranged', s: 6, rs: 9, rng: 2, m: 2, sight: 2, cost: 18,
      info: 'Shoot 2 tiles away and take no damage back. Can’t capture.' },
    { id: 'riders', name: 'Riders', role: 'mounted', s: 12, rs: 0, rng: 0, m: 4, sight: 2, cost: 24, cityAtk: -33,
      info: 'Fast strikers. −33% when attacking a city.' },
    { id: 'thrower', name: 'Stonethrower', role: 'siege', s: 4, rs: 12, rng: 2, m: 1, sight: 2, cost: 28, cityAtk: 100, need: 'workshop',
      info: 'Hurls stones 2 tiles: +100% against cities, weak up close. Needs a workshop.' },
    { id: 'wardens', name: 'Wardens', role: 'heavy', s: 16, rs: 0, rng: 0, m: 2, sight: 2, cost: 32, need: 'workshop',
      info: 'Heavy shield line, the strongest foot unit. Needs a workshop.' },
    { id: 'skiff', name: 'Skiff', role: 'naval', s: 8, rs: 0, rng: 0, m: 4, sight: 3, cost: 18, naval: 1,
      info: 'Sails coast and open sea; scouts shores and fights other boats. Built by the water.' }
  ];
  var BLD = [
    { id: 'walls', name: 'Walls', cost: 24, info: '+8 city strength, and the city shoots 2 tiles instead of 1.' },
    { id: 'granary', name: 'Granary', cost: 24, info: '+1 food, and a quarter of the stores is kept when the city grows.' },
    { id: 'workshop', name: 'Workshop', cost: 30, info: '+25% production (at least +1). Unlocks Wardens and Stonethrowers.' },
    { id: 'market', name: 'Market', cost: 30, info: '+50% gold (at least +1).' },
    { id: 'harbor', name: 'Harbor', cost: 26, coastal: 1, info: '+1 food on every worked water tile.' }
  ];
  var TRADE = { id: 'trade', name: 'Trade goods', cost: 0, info: 'While first in the queue, production becomes gold: 2 production → 1 gold.' };
  var U = {}, B = {}, ITEM = { trade: { kind: 'p', d: TRADE } };
  UNITS.forEach(function (d, k) { d.k = k; U[d.id] = d; ITEM[d.id] = { kind: 'u', d: d }; });
  BLD.forEach(function (d, k) { d.k = k; B[d.id] = d; ITEM[d.id] = { kind: 'b', d: d }; });
  var SIZES = {
    S: { W: 22, H: 16, limit: 100, name: 'Small', maxCities: 5 },
    M: { W: 30, H: 21, limit: 150, name: 'Medium', maxCities: 7 },
    L: { W: 42, H: 29, limit: 200, name: 'Large', maxCities: 9 }
  };
  var DIFF = {
    easy: { name: 'Easy', bonus: 0, war: 42, army: 5, caution: 1.6, noise: 16, slack: 0.3, buy: 0 },
    normal: { name: 'Normal', bonus: 0, war: 28, army: 4, caution: 1.15, noise: 5, slack: 0, buy: 1 },
    hard: { name: 'Hard', bonus: 25, war: 18, army: 4, caution: 0.9, noise: 0, slack: 0, buy: 1 }
  };
  var COLORS = [
    { id: 'blue', name: 'Azure' }, { id: 'orange', name: 'Amber' }, { id: 'purple', name: 'Violet' }, { id: 'pink', name: 'Rose' }
  ];
  var NAME_A = ['Ash', 'Bram', 'Cael', 'Dun', 'Elm', 'Fen', 'Gor', 'Hale', 'Ivo', 'Kest', 'Lun', 'Mor', 'Nell', 'Orr', 'Pell', 'Quen',
    'Rook', 'Sel', 'Tarn', 'Ulm', 'Vey', 'Wren', 'Yew', 'Zel', 'Bryn', 'Cor', 'Dray', 'Fal', 'Holl', 'Mar', 'Thorn', 'Wil'];
  var NAME_B = ['ford', 'mere', 'holm', 'wick', 'dale', 'stead', 'brook', 'haven', 'moor', 'fell', 'reach', 'gate', 'croft', 'well',
    'by', 'ton', 'water', 'hollow', 'combe', 'march', 'shaw', 'ley'];

  var CITY_MIN_DIST = 4;      // cities stand at least this far apart
  var FORT = 25;              // fortify bonus, percent
  var SUPPORT = 10;           // per adjacent ally when attacking in melee, percent (max 3)
  var BUY_RATE = 3;           // gold per missing production point

  // ================= small utils =================
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mulberry(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // The game's own generator (state in g.rs so saves continue identically).
  function rnd(g) {
    g.rs = (g.rs + 0x6D2B79F5) >>> 0;
    var t = g.rs;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  // Any text (or number) → a 32-bit seed; numbers stay themselves.
  function seedOf(v) {
    if (typeof v === 'number' && isFinite(v)) return (Math.floor(Math.abs(v)) % 4294967296) >>> 0;
    var s = String(v == null ? '' : v).trim().toUpperCase();
    if (/^\d{1,9}$/.test(s)) return parseInt(s, 10) >>> 0;
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  // A seed as a short code to show and type back in (base 36, upper case).
  function seedCode(n) { return (n >>> 0).toString(36).toUpperCase(); }
  function codeSeed(s) {
    s = String(s || '').trim().toUpperCase();
    if (/^[0-9A-Z]{1,7}$/.test(s) && /[A-Z]/.test(s)) { var n = parseInt(s, 36); if (n < 4294967296) return n >>> 0; }
    return seedOf(s);
  }

  // ================= hex geometry =================
  var DQ = [1, 1, 0, -1, -1, 0], DR = [0, -1, -1, 0, 1, 1];   // E, NE, NW, W, SW, SE (pointy-top)
  var GEO = {};
  function aidx(geo, q, r) {
    if (r < 0 || r >= geo.H) return -1;
    var c = q + ((r - (r & 1)) >> 1);
    if (c < 0 || c >= geo.W) return -1;
    return r * geo.W + c;
  }
  function getGeo(W, H) {
    var key = W + 'x' + H;
    if (GEO[key]) return GEO[key];
    var N = W * H, Q = new Int16Array(N), R = new Int16Array(N), NB = new Int32Array(N * 6);
    var geo = { W: W, H: H, N: N, Q: Q, R: R, NB: NB };
    for (var i = 0; i < N; i++) { var r = (i / W) | 0, c = i - r * W; Q[i] = c - ((r - (r & 1)) >> 1); R[i] = r; }
    for (i = 0; i < N; i++) for (var d = 0; d < 6; d++) NB[i * 6 + d] = aidx(geo, Q[i] + DQ[d], R[i] + DR[d]);
    // search buffers (reused: no allocation per path)
    geo.st = new Int32Array(N); geo.stamp = 0; geo.key = new Int32Array(N); geo.from = new Int32Array(N);
    geo.hT = new Int32Array(N * 8 + 16); geo.hF = new Float64Array(N * 8 + 16); geo.hn = 0; geo.hf = 0;
    geo.path = new Int32Array(N); geo.pTurn = new Int16Array(N); geo.pMp = new Int8Array(N);
    geo.rbA = new Int32Array(128); geo.rbB = new Int32Array(128);
    GEO[key] = geo;
    return geo;
  }
  function hdist(geo, a, b) {
    var dq = geo.Q[a] - geo.Q[b], dr = geo.R[a] - geo.R[b], ds = dq + dr;
    return ((dq < 0 ? -dq : dq) + (dr < 0 ? -dr : dr) + (ds < 0 ? -ds : ds)) >> 1;
  }
  // All tiles within k of c (c included) into buf; returns the count.
  function rangeInto(geo, c, k, buf) {
    var n = 0, q0 = geo.Q[c], r0 = geo.R[c];
    for (var dq = -k; dq <= k; dq++) {
      var lo = Math.max(-k, -dq - k), hi = Math.min(k, -dq + k);
      for (var dr = lo; dr <= hi; dr++) { var t = aidx(geo, q0 + dq, r0 + dr); if (t >= 0) buf[n++] = t; }
    }
    return n;
  }
  // Tiles at exactly distance k (a ring), as an array (used by tests and the UI).
  function ring(geo, c, k) {
    var out = [];
    if (k === 0) { out.push(c); return out; }
    var q = geo.Q[c] + DQ[4] * k, r = geo.R[c] + DR[4] * k;   // start k steps south-west
    for (var side = 0; side < 6; side++) {
      for (var s = 0; s < k; s++) {
        var t = aidx(geo, q, r); if (t >= 0) out.push(t);
        q += DQ[side]; r += DR[side];
      }
    }
    return out;
  }
  function cubeRound(fq, fr, out) {
    var fs = -fq - fr, q = Math.round(fq), r = Math.round(fr), s = Math.round(fs);
    var dq = Math.abs(q - fq), dr = Math.abs(r - fr), ds = Math.abs(s - fs);
    if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
    out[0] = q; out[1] = r;
  }
  var CR = [0, 0];
  // The tiles on the straight line from a to b (both included); eps nudges ties one way or the other.
  function line(geo, a, b, eps) {
    var n = hdist(geo, a, b), out = [], q1 = geo.Q[a], r1 = geo.R[a], q2 = geo.Q[b], r2 = geo.R[b];
    eps = eps == null ? 1e-6 : eps;
    for (var s = 0; s <= n; s++) {
      var t = n === 0 ? 0 : s / n;
      cubeRound(q1 + (q2 - q1) * t + eps, r1 + (r2 - r1) * t + eps, CR);
      out.push(aidx(geo, CR[0], CR[1]));
    }
    return out;
  }
  // Line of sight: clear if either nudged line has no blocking tile strictly between a and b.
  // From high ground only mountains block.
  function losClear(geo, ter, a, b, high) {
    var n = hdist(geo, a, b);
    if (n <= 1) return true;
    var q1 = geo.Q[a], r1 = geo.R[a], q2 = geo.Q[b], r2 = geo.R[b];
    for (var pass = 0; pass < 2; pass++) {
      var eps = pass ? -1e-6 : 1e-6, ok = true;
      for (var s = 1; s < n; s++) {
        var t = s / n;
        cubeRound(q1 + (q2 - q1) * t + eps, r1 + (r2 - r1) * t + eps * 2, CR);
        var i = aidx(geo, CR[0], CR[1]);
        if (i < 0) { ok = false; break; }
        var tr = ter[i];
        if (high ? tr === T_MOUNT : TER[tr].block) { ok = false; break; }
      }
      if (ok) return true;
    }
    return false;
  }
  // Pixel centers (pointy-top, unit radius): x = √3 (col + ½·odd), y = 1.5 row.
  var SQ3 = Math.sqrt(3);
  function center(geo, i, out) { var r = (i / geo.W) | 0, c = i - r * geo.W; out[0] = SQ3 * (c + 0.5 * (r & 1)); out[1] = 1.5 * r; return out; }
  function pick(geo, x, y) {   // unit-radius world point → tile index or -1
    var fq = (SQ3 / 3 * x - y / 3), fr = (2 / 3) * y;
    cubeRound(fq, fr, CR);
    return aidx(geo, CR[0], CR[1]);
  }

  // ================= map generation =================
  function hash2(x, y, s) {
    var h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, y, s) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, s, oct) {
    var t = 0, amp = 1, f = 1, norm = 0;
    for (var o = 0; o < oct; o++) { t += vnoise(x * f, y * f, s + o * 131) * amp; norm += amp; amp *= 0.5; f *= 2.03; }
    return t / norm;
  }
  function isLand(tr) { return tr >= T_PLAINS; }
  function passLand(tr) { return tr >= T_PLAINS && tr !== T_MOUNT; }

  function siteValue(m, t, buf) {   // how good a city site is, from the true map (generation only)
    var geo = m.geo, n = rangeInto(geo, t, 2, buf), v = 0, water = 0;
    for (var k = 0; k < n; k++) {
      var i = buf[k], tr = m.ter[i], T = TER[tr], f = T.f, p = T.p, g = T.g;
      if (m.res[i]) { var R = RES[m.res[i]]; f += R.f; p += R.p; g += R.g; }
      if (m.riv[i]) g += 1;
      if (T.water) water++;
      if (tr === T_MOUNT) continue;
      v += f * 2 + p * 1.5 + g;
    }
    if (water > 0) v += 2;
    return v;
  }

  function genMap(seed, sizeKey, nPlayers) {
    var sz = SIZES[sizeKey] || SIZES.M, geo = getGeo(sz.W, sz.H);
    nPlayers = clamp(nPlayers | 0 || 2, 1, 4);
    for (var at = 0; at < 40; at++) {
      var m = tryMap(((seed >>> 0) + Math.imul(at, 7919)) >>> 0, geo, nPlayers, sz);
      if (m) { m.seed = seed >>> 0; m.size = sizeKey in SIZES ? sizeKey : 'M'; m.tries = at + 1; return m; }
    }
    var fb = plainMap(seed >>> 0, geo, nPlayers);
    fb.seed = seed >>> 0; fb.size = sizeKey in SIZES ? sizeKey : 'M'; fb.tries = 41;
    return fb;
  }

  function tryMap(s, geo, n, sz) {
    var W = geo.W, H = geo.H, N = geo.N, rand = mulberry(s);
    var el = new Float32Array(N), mo = new Float32Array(N), ter = new Uint8Array(N), riv = new Uint8Array(N), res = new Uint8Array(N);
    var sc = 0.15 + rand() * 0.06, s1 = (rand() * 1e9) | 0, s2 = (rand() * 1e9) | 0;
    var ox = rand() * 0.5 - 0.25, oy = rand() * 0.5 - 0.25;
    for (var i = 0; i < N; i++) {
      var r = (i / W) | 0, c = i - r * W, x = c + 0.5 * (r & 1), y = r * 0.866;
      var nx = (x / (W - 0.5)) * 2 - 1 + ox * 0.4, ny = (r / (H - 1)) * 2 - 1 + oy * 0.4;
      var d = Math.sqrt(nx * nx * 0.85 + ny * ny * 1.05);
      var e = fbm(x * sc, y * sc, s1, 4) - d * d * 0.62;
      if (c === 0 || r === 0 || c === W - 1 || r === H - 1) e -= 2;
      else if (c === 1 || r === 1 || c === W - 2 || r === H - 2) e -= 0.12;
      el[i] = e;
      mo[i] = fbm(x * sc * 1.4 + 37, y * sc * 1.4 + 11, s2, 3);
    }
    // sea level by quantile: about half the map is land
    var order = new Array(N);
    for (i = 0; i < N; i++) order[i] = i;
    order.sort(function (a, b) { return el[a] - el[b] || a - b; });
    var landN = Math.round(N * 0.5), seaLevel = el[order[N - landN]];
    var land = [];
    for (i = 0; i < N; i++) { if (el[i] >= seaLevel) { ter[i] = T_PLAINS; land.push(i); } else ter[i] = T_OCEAN; }
    // elevation bands → mountains and hills
    land.sort(function (a, b) { return el[b] - el[a] || a - b; });
    var nM = Math.round(land.length * 0.07), nH = Math.round(land.length * 0.13);
    for (var k = 0; k < land.length; k++) { if (k < nM) ter[land[k]] = T_MOUNT; else if (k < nM + nH) ter[land[k]] = T_HILLS; }
    // moisture bands for the rest
    var low = land.filter(function (t) { return ter[t] === T_PLAINS; });
    low.sort(function (a, b) { return mo[a] - mo[b] || a - b; });
    var nD = Math.round(low.length * 0.11), nF = Math.round(low.length * 0.26), nG = Math.round(low.length * 0.32);
    for (k = 0; k < low.length; k++) {
      var t = low[k];
      if (k < nD) ter[t] = T_DESERT;
      else if (k >= low.length - nF) ter[t] = T_FOREST;
      else if (k >= low.length - nF - nG) ter[t] = T_GRASS;
    }
    // shallow water by the shore
    for (i = 0; i < N; i++) {
      if (ter[i] !== T_OCEAN) continue;
      for (var dd = 0; dd < 6; dd++) { var nb = geo.NB[i * 6 + dd]; if (nb >= 0 && isLand(ter[nb])) { ter[i] = T_COAST; break; } }
    }
    // the main landmass (land units can't cross water): most land must be connected
    var comp = new Int32Array(N).fill(-1), sizes = [], stack = [];
    for (i = 0; i < N; i++) {
      if (comp[i] >= 0 || !passLand(ter[i])) continue;
      var id = sizes.length, cnt = 0;
      stack.length = 0; stack.push(i); comp[i] = id;
      while (stack.length) {
        var u = stack.pop(); cnt++;
        for (dd = 0; dd < 6; dd++) { nb = geo.NB[u * 6 + dd]; if (nb >= 0 && comp[nb] < 0 && passLand(ter[nb])) { comp[nb] = id; stack.push(nb); } }
      }
      sizes.push(cnt);
    }
    var mainId = 0, passN = 0;
    for (k = 0; k < sizes.length; k++) { passN += sizes[k]; if (sizes[k] > sizes[mainId]) mainId = k; }
    if (!sizes.length || sizes[mainId] < passN * 0.72 || sizes[mainId] < n * 34) return null;
    var main = new Uint8Array(N);
    for (i = 0; i < N; i++) if (comp[i] === mainId) main[i] = 1;
    // rivers: from high ground, steepest descent to the water
    var srcs = [];
    for (i = 0; i < N; i++) {
      if (!passLand(ter[i]) || ter[i] === T_DESERT) continue;
      var nearHigh = false;
      for (dd = 0; dd < 6; dd++) { nb = geo.NB[i * 6 + dd]; if (nb >= 0 && (ter[nb] === T_MOUNT || ter[nb] === T_HILLS)) nearHigh = true; }
      if (nearHigh) srcs.push(i);
    }
    srcs.sort(function (a, b) { return el[b] - el[a] || a - b; });
    var want = Math.max(2, Math.round(N / 120)), made = 0, srcBuf = geo.rbA;
    for (k = 0; k < srcs.length && made < want; k++) {
      var src = srcs[k];
      if (rand() < 0.45) continue;
      var close = false, nn = rangeInto(geo, src, 3, srcBuf);
      for (var z = 0; z < nn; z++) if (riv[srcBuf[z]]) { close = true; break; }
      if (close) continue;
      var path = [], cur = src, ok = false;
      for (var step = 0; step < 40; step++) {
        var best = -1, bestE = el[cur];
        for (dd = 0; dd < 6; dd++) {
          nb = geo.NB[cur * 6 + dd];
          if (nb < 0 || ter[nb] === T_MOUNT) continue;
          if (el[nb] < bestE) { bestE = el[nb]; best = dd; }
        }
        if (best < 0) break;
        path.push(cur); riv[cur] = best + 1;
        nb = geo.NB[cur * 6 + best];
        if (TER[ter[nb]].water || riv[nb]) { ok = true; break; }
        cur = nb;
      }
      if (!ok || path.length < 3) { for (z = 0; z < path.length; z++) riv[path[z]] = 0; continue; }
      made++;
    }
    var m = { geo: geo, W: W, H: H, ter: ter, riv: riv, res: res, main: main, starts: [] };
    // resources, sparingly (no two within 2 tiles)
    var tiles = [];
    for (i = 0; i < N; i++) tiles.push(i);
    for (i = N - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), tmp = tiles[i]; tiles[i] = tiles[j]; tiles[j] = tmp; }
    for (k = 0; k < N; k++) {
      t = tiles[k];
      var tr = ter[t];
      if (tr === T_OCEAN || tr === T_MOUNT) continue;
      if (rand() > (tr === T_COAST ? 0.05 : 0.055)) continue;
      var cand = [];
      for (var q = 1; q < RES.length; q++) if (RES[q].on.indexOf(tr) >= 0) cand.push(q);
      if (!cand.length) continue;
      if (tr === T_COAST) { var byLand = false; for (dd = 0; dd < 6; dd++) { nb = geo.NB[t * 6 + dd]; if (nb >= 0 && isLand(ter[nb])) byLand = true; } if (!byLand) continue; }
      nn = rangeInto(geo, t, 2, srcBuf); close = false;
      for (z = 0; z < nn; z++) if (res[srcBuf[z]]) { close = true; break; }
      if (close) continue;
      res[t] = cand[Math.floor(rand() * cand.length)];
    }
    // starts
    var starts = pickStarts(m, n, rand, sizes[mainId]);
    if (!starts) return null;
    m.starts = starts;
    balanceStarts(m, rand);
    return m;
  }

  function pickStarts(m, n, rand, mainSize) {
    var geo = m.geo, N = geo.N, buf = geo.rbB, cand = [];
    for (var i = 0; i < N; i++) {
      var tr = m.ter[i];
      if (!m.main[i] || tr === T_MOUNT || tr === T_DESERT) continue;
      var r = (i / geo.W) | 0, c = i - r * geo.W;
      if (r < 2 || c < 2 || r > geo.H - 3 || c > geo.W - 3) continue;
      cand.push({ t: i, v: siteValue(m, i, buf) });
    }
    if (cand.length < n) return null;
    cand.sort(function (a, b) { return b.v - a.v || a.t - b.t; });
    var pool = cand.slice(0, Math.max(n * 4, Math.round(cand.length * 0.45)));
    var minD = clamp(Math.round(Math.sqrt(mainSize / n) * 0.8), 5, 14);
    if (n === 1) return [pool[Math.floor(rand() * Math.min(pool.length, 8))].t];
    var starts = [pool[Math.floor(rand() * Math.max(1, Math.round(pool.length * 0.3)))].t];
    while (starts.length < n) {
      var best = null, bestD = -1;
      for (var k = 0; k < pool.length; k++) {
        var t = pool[k].t, d = 1e9;
        for (var z = 0; z < starts.length; z++) d = Math.min(d, hdist(geo, t, starts[z]));
        if (d > bestD || (d === bestD && pool[k].v > best.v)) { bestD = d; best = pool[k]; }
      }
      if (!best || bestD < minD) return null;
      starts.push(best.t);
    }
    // nudge each start to a better spot nearby while keeping them apart
    for (var s = 0; s < starts.length; s++) {
      var cur = starts[s], curV = siteValue(m, cur, buf);
      for (k = 0; k < pool.length; k++) {
        t = pool[k].t;
        if (hdist(geo, t, cur) > 2 || pool[k].v <= curV) continue;
        var okD = true;
        for (z = 0; z < starts.length; z++) if (z !== s && hdist(geo, t, starts[z]) < minD) { okD = false; break; }
        if (okD) { cur = t; curV = pool[k].v; }
      }
      starts[s] = cur;
    }
    m.minD = minD;
    return starts;
  }

  function balanceStarts(m, rand) {
    var geo = m.geo, buf = geo.rbB, starts = m.starts;
    for (var s = 0; s < starts.length; s++) {   // a good, plain first site
      var st = starts[s];
      if (m.ter[st] !== T_PLAINS && m.ter[st] !== T_GRASS) m.ter[st] = T_PLAINS;
      m.res[st] = 0;
    }
    function vals() { return starts.map(function (t) { return siteValue(m, t, buf); }); }
    var v = vals(), target = Math.max.apply(null, v);
    for (s = 0; s < starts.length; s++) {
      for (var tries = 0; tries < 8 && siteValue(m, starts[s], buf) < target * 0.93; tries++) {
        var n = rangeInto(geo, starts[s], 2, buf), list = [];
        for (var k = 0; k < n; k++) list.push(buf[k]);
        var done = false;
        // 1) a resource on a free fitting tile (food first)
        for (k = 0; k < list.length && !done; k++) {
          var t = list[k], tr = m.ter[t];
          if (t === starts[s] || m.res[t]) continue;
          var r = tr === T_GRASS || tr === T_PLAINS ? 1 : tr === T_FOREST ? 2 : tr === T_HILLS ? 3 : tr === T_DESERT ? 5 : tr === T_COAST ? 6 : 0;
          if (!r) continue;
          var near = false, nn = rangeInto(geo, t, 1, geo.rbA);
          for (var z = 0; z < nn; z++) if (m.res[geo.rbA[z]]) near = true;
          if (near) continue;
          m.res[t] = r; done = true;
        }
        // 2) better soil
        for (k = 0; k < list.length && !done; k++) {
          t = list[k]; tr = m.ter[t];
          if (t === starts[s]) continue;
          if (tr === T_DESERT && !m.res[t]) { m.ter[t] = T_PLAINS; done = true; }
          else if (tr === T_PLAINS && !m.res[t]) { m.ter[t] = T_GRASS; done = true; }
        }
        if (!done) break;
      }
    }
    v = vals();
    m.fair = Math.min.apply(null, v) / Math.max.apply(null, v);
    m.startVals = v;
  }

  // Last resort (never seen in practice): an oval island with even soil.
  function plainMap(seed, geo, n) {
    var N = geo.N, ter = new Uint8Array(N), riv = new Uint8Array(N), res = new Uint8Array(N), main = new Uint8Array(N), rand = mulberry(seed ^ 0xA5A5);
    for (var i = 0; i < N; i++) {
      var r = (i / geo.W) | 0, c = i - r * geo.W, nx = c / (geo.W - 1) * 2 - 1, ny = r / (geo.H - 1) * 2 - 1;
      if (nx * nx + ny * ny < 0.62) { ter[i] = rand() < 0.5 ? T_GRASS : rand() < 0.5 ? T_PLAINS : T_FOREST; main[i] = 1; }
    }
    for (i = 0; i < N; i++) if (!ter[i]) for (var d = 0; d < 6; d++) { var nb = geo.NB[i * 6 + d]; if (nb >= 0 && ter[nb] >= T_PLAINS) { ter[i] = T_COAST; break; } }
    var m = { geo: geo, W: geo.W, H: geo.H, ter: ter, riv: riv, res: res, main: main, starts: [] };
    var cx = geo.W / 2, cy = geo.H / 2;
    for (var p = 0; p < n; p++) {
      var a = p / n * Math.PI * 2, x = Math.round(cx + Math.cos(a) * geo.W * 0.28), y = Math.round(cy + Math.sin(a) * geo.H * 0.28);
      var t = clamp(y, 1, geo.H - 2) * geo.W + clamp(x, 1, geo.W - 2);
      ter[t] = T_PLAINS; m.starts.push(t);
    }
    m.fair = 1; m.minD = 4;
    return m;
  }

  // ================= game state =================
  function newGame(setup) {
    setup = setup || {};
    var size = SIZES[setup.size] ? setup.size : 'M';
    var seed = setup.seed == null ? 1 : seedOf(setup.seed);
    var slots = (setup.players && setup.players.length ? setup.players : [{ k: 'human' }, { k: 'cpu', d: 'normal' }]).slice(0, 4);
    var map = genMap(seed, size, slots.length);
    var geo = map.geo, N = geo.N;
    var g = {
      v: VERSION, seed: seed, size: size, W: geo.W, H: geo.H, geo: geo,
      ter: map.ter, riv: map.riv, res: map.res,
      turn: 1, cur: 0, limit: setup.limit == null ? SIZES[size].limit : (setup.limit | 0),
      players: [], units: [], cities: [], unitById: {}, cityById: {}, nextId: 1,
      mil: new Int32Array(N), civ: new Int32Array(N), tc: new Int32Array(N), cityAt: new Int32Array(N),
      rs: (seed ^ 0x9E3779B9) >>> 0, log: [], over: null, ev: null, fair: map.fair, minD: map.minD, starts: map.starts.slice()
    };
    for (var p = 0; p < slots.length; p++) {
      var sl = slots[p] || {};
      g.players.push(newPlayer(g, p, sl.k === 'cpu' ? 'cpu' : 'human', DIFF[sl.d] ? sl.d : 'normal'));
    }
    for (p = 0; p < g.players.length; p++) {
      var st = map.starts[p];
      spawn(g, p, U.founders.k, st);
      var spots = [];
      for (var d = 0; d < 6; d++) { var nb = geo.NB[st * 6 + d]; if (nb >= 0 && passLand(g.ter[nb])) spots.push(nb); }
      spawn(g, p, U.spear.k, spots.length ? spots[0] : st);
      if (spots.length > 1) spawn(g, p, U.scout.k, spots[spots.length > 3 ? 3 : 1]);
    }
    for (p = 0; p < g.players.length; p++) updateVis(g, p);
    startTurn(g, 0);
    return g;
  }
  function newPlayer(g, p, kind, diff) {
    var N = g.geo.N;
    return {
      i: p, name: COLORS[p].name, color: COLORS[p].id, k: kind, d: diff, gold: 10, alive: 1, cap: 0,
      known: new Uint8Array(N), vis: new Uint8Array(N), kown: new Int8Array(N).fill(-1), mc: new Int32Array(N), memo: {},
      st: { built: 0, killed: 0, lost: 0, founded: 0, captured: 0, fell: 0, peak: 0 },
      sc: [], ai: { mode: 'peace', tgt: 0, tgtI: -1, rally: -1, army: [], modeT: 0, cool: 0, sites: {}, wait: {}, noSite: 0, bad: {} }
    };
  }
  function spawn(g, p, t, i) {
    var u = { id: g.nextId++, t: t, p: p, i: i, hp: 100, mp: UNITS[t].m, fort: 0, moved: 0, acted: 0, rest: 0, skip: 0, goal: -1 };
    g.units.push(u); g.unitById[u.id] = u;
    var slot = UNITS[t].civ ? g.civ : g.mil;
    if (!slot[i]) slot[i] = u.id;
    return u;
  }
  function removeUnit(g, u) {
    var slot = UNITS[u.t].civ ? g.civ : g.mil;
    if (slot[u.i] === u.id) slot[u.i] = 0;
    var k = g.units.indexOf(u);
    if (k >= 0) g.units.splice(k, 1);
    delete g.unitById[u.id];
    u.dead = 1;
  }
  function unitAt(g, i) { return g.mil[i] ? g.unitById[g.mil[i]] : null; }
  function civAt(g, i) { return g.civ[i] ? g.unitById[g.civ[i]] : null; }
  function cityAt(g, i) { return g.cityAt[i] ? g.cityById[g.cityAt[i]] : null; }
  function ownerAt(g, i) { var c = g.tc[i]; return c ? g.cityById[c].p : -1; }
  function citiesOf(g, p) { var out = []; for (var k = 0; k < g.cities.length; k++) if (g.cities[k].p === p) out.push(g.cities[k]); return out; }
  function unitsOf(g, p) { var out = []; for (var k = 0; k < g.units.length; k++) if (g.units[k].p === p) out.push(g.units[k]); return out; }
  function countCities(g, p) { var n = 0; for (var k = 0; k < g.cities.length; k++) if (g.cities[k].p === p) n++; return n; }
  function emit(g, e) { if (g.ev) g.ev.push(e); }
  function note(g, p, text) { g.log.push([g.turn, p, text]); if (g.log.length > 80) g.log.splice(0, g.log.length - 80); }
  function hpF(hp) { return 0.5 + 0.5 * hp / 100; }
  function isCoastal(g, i) { for (var d = 0; d < 6; d++) { var nb = g.geo.NB[i * 6 + d]; if (nb >= 0 && TER[g.ter[nb]].water) return true; } return false; }

  // ================= fog =================
  function markSight(g, vis, v, k) {
    var geo = g.geo, high = TER[g.ter[v]].high, buf = geo.rbA, n = rangeInto(geo, v, k, buf);
    for (var z = 0; z < n; z++) {
      var t = buf[z];
      if (vis[t]) continue;
      if (hdist(geo, v, t) <= 1 || losClear(geo, g.ter, v, t, high)) vis[t] = 1;
    }
  }
  function sightOf(g, u) { return UNITS[u.t].sight + (TER[g.ter[u.i]].high ? 1 : 0); }
  function updateVis(g, p) {
    var P = g.players[p], vis = P.vis, N = g.geo.N, k;
    vis.fill(0);
    if (P.alive) {
      for (k = 0; k < g.units.length; k++) { var u = g.units[k]; if (u.p === p) markSight(g, vis, u.i, sightOf(g, u)); }
      for (k = 0; k < g.cities.length; k++) {
        var c = g.cities[k];
        if (c.p !== p) continue;
        markSight(g, vis, c.i, c.pop >= 6 ? 3 : 2);
        for (var z = 0; z < c.tiles.length; z++) vis[c.tiles[z]] = 1;
      }
    }
    var kn = P.known, ko = P.kown, mc = P.mc;
    for (var i = 0; i < N; i++) {
      if (!vis[i]) continue;
      kn[i] = 1;
      ko[i] = ownerAt(g, i);
      var cid = g.cityAt[i];
      if (cid) {
        var cc = g.cityById[cid];
        P.memo[cid] = [i, cc.p, cc.pop, cc.b.walls ? 1 : 0, cc.cap, cc.name, Math.round(cc.hp)];
        mc[i] = cid;
      } else if (mc[i]) { delete P.memo[mc[i]]; mc[i] = 0; }
    }
  }
  function updateAllVis(g) { for (var p = 0; p < g.players.length; p++) updateVis(g, p); }
  // 0 unexplored, 1 seen before, 2 visible now
  function fogAt(g, p, i) { var P = g.players[p]; return P.vis[i] ? 2 : P.known[i] ? 1 : 0; }
  function enemiesSeen(g, p) {
    var P = g.players[p], n = 0;
    for (var k = 0; k < g.units.length; k++) { var u = g.units[k]; if (u.p !== p && P.vis[u.i]) n++; }
    return n;
  }

  // ================= movement and paths =================
  function knownCityOwner(g, P, i) {   // -2 none, else the owner as this player knows it
    if (P.vis[i]) { var c = g.cityAt[i]; return c ? g.cityById[c].p : -2; }
    var m = P.mc[i];
    return m && P.memo[m] ? P.memo[m][1] : -2;
  }
  function stepCost(g, u, ty, t, vp, P) {
    if (!P.known[t]) return 1;          // unknown: hope for the best (re-checked when actually stepping)
    var tr = g.ter[t], T = TER[tr], cost;
    if (ty.naval) {
      if (T.water) cost = 1;
      else { var oc = knownCityOwner(g, P, t); if (oc !== vp || !isCoastal(g, t)) return 0; cost = 1; }
    } else {
      if (T.water || tr === T_MOUNT) return 0;
      cost = ty.nimble ? 1 : T.cost;
    }
    if (P.vis[t]) {
      var m = g.mil[t]; if (m && g.unitById[m].p !== vp) return 0;
      var cv = g.civ[t]; if (cv && g.unitById[cv].p !== vp) return 0;
    }
    var co = knownCityOwner(g, P, t);
    if (co >= 0 && co !== vp) return 0;
    return cost;
  }
  function realCost(g, u, ty, t) {
    var tr = g.ter[t], T = TER[tr], cost;
    if (ty.naval) {
      if (T.water) cost = 1;
      else { var c0 = cityAt(g, t); if (!c0 || c0.p !== u.p || !isCoastal(g, t)) return 0; cost = 1; }
    } else {
      if (T.water || tr === T_MOUNT) return 0;
      cost = ty.nimble ? 1 : T.cost;
    }
    var m = g.mil[t]; if (m && g.unitById[m].p !== u.p) return 0;
    var cv = g.civ[t]; if (cv && g.unitById[cv].p !== u.p) return 0;
    var c = cityAt(g, t); if (c && c.p !== u.p) return 0;
    return cost;
  }
  // Is t next to an enemy (as player vp knows it)? Units only reach across their own medium.
  function zocAt(g, t, vp, P) {
    var NB = g.geo.NB, wt = TER[g.ter[t]].water;
    for (var d = 0; d < 6; d++) {
      var nb = NB[t * 6 + d];
      if (nb < 0) continue;
      if (P.vis[nb]) {
        var m = g.mil[nb];
        if (m) { var e = g.unitById[m]; if (e.p !== vp && TER[g.ter[nb]].water === wt) return true; }
        var c = g.cityAt[nb];
        if (c && g.cityById[c].p !== vp) return true;
      } else if (P.mc[nb]) { var mm = P.memo[P.mc[nb]]; if (mm && mm[1] !== vp) return true; }
    }
    return false;
  }
  function ownSlotBusy(g, u, t) {
    var id = UNITS[u.t].civ ? g.civ[t] : g.mil[t];
    return id !== 0 && id !== u.id;
  }
  function hpush(geo, t, f) {
    var n = geo.hn;
    if (n >= geo.hT.length) return;
    var T = geo.hT, F = geo.hF, i = n;
    geo.hn = n + 1;
    while (i > 0) { var pa = (i - 1) >> 1; if (F[pa] <= f) break; T[i] = T[pa]; F[i] = F[pa]; i = pa; }
    T[i] = t; F[i] = f;
  }
  function hpop(geo) {
    var T = geo.hT, F = geo.hF, n = --geo.hn, top = T[0];
    geo.hf = F[0];
    if (n > 0) {
      var t = T[n], f = F[n], i = 0;
      for (;;) {
        var l = 2 * i + 1;
        if (l >= n) break;
        var r = l + 1, m = (r < n && F[r] < F[l]) ? r : l;
        if (F[m] >= f) break;
        T[i] = T[m]; F[i] = F[m]; i = m;
      }
      T[i] = t; F[i] = f;
    }
    return top;
  }
  // The core search. key = turns*16 + (15 − moves left): lower is better and each step raises it
  // by at least 1, so the hex distance is an admissible A* heuristic. dest < 0 floods everything
  // reachable within maxTurns. `toward` lets the path end on an enemy-held dest (to attack it).
  function search(g, u, dest, maxTurns, toward) {
    var geo = g.geo, ty = UNITS[u.t], M = ty.m, vp = u.p, P = g.players[vp];
    var st = geo.st, key = geo.key, from = geo.from, NB = geo.NB;
    var s = ++geo.stamp;
    geo.hn = 0;
    var mp0 = u.mp > M ? M : u.mp < 0 ? 0 : u.mp;
    st[u.i] = s; key[u.i] = 15 - mp0; from[u.i] = -1;
    hpush(geo, u.i, 15 - mp0 + (dest >= 0 ? hdist(geo, u.i, dest) : 0));
    var maxKey = (maxTurns + 1) * 16;
    while (geo.hn > 0) {
      var t = hpop(geo), f = geo.hf, kt = key[t];
      if (f > kt + (dest >= 0 ? hdist(geo, t, dest) : 0) + 1e-9) continue;   // stale entry
      if (t === dest) return s;
      var turns = kt >> 4, mp = 15 - (kt & 15);
      for (var d = 0; d < 6; d++) {
        var nb = NB[t * 6 + d];
        if (nb < 0) continue;
        var c;
        if (nb === dest && toward) {
          var tr = g.ter[nb];
          c = ty.naval ? 1 : (TER[tr].water || tr === T_MOUNT ? 0 : (ty.nimble ? 1 : TER[tr].cost));
        } else c = stepCost(g, u, ty, nb, vp, P);
        if (!c) continue;
        var tt = turns, m = mp;
        if (m <= 0) { tt++; m = M; }
        var m2 = c >= m ? 0 : m - c;
        if (m2 > 0 && !ty.nimble && zocAt(g, nb, vp, P)) m2 = 0;
        if (nb !== dest && m2 === 0 && ownSlotBusy(g, u, nb)) continue;   // can't end a turn on a friend
        var k2 = (tt << 4) + 15 - m2;
        if (k2 >= maxKey) continue;
        if (st[nb] !== s || k2 < key[nb]) {
          st[nb] = s; key[nb] = k2; from[nb] = t;
          hpush(geo, nb, k2 + (dest >= 0 ? hdist(geo, nb, dest) : 0));
        }
      }
    }
    return dest >= 0 ? 0 : s;
  }
  // A path for u to dest. Returns the step count (path in geo.path, the turn each step lands on in
  // geo.pTurn — 0 is this turn — and moves left after it in geo.pMp) or -1.
  function findPath(g, u, dest, toward, maxTurns) {
    if (dest < 0 || dest === u.i) return -1;
    var geo = g.geo, s = search(g, u, dest, maxTurns || 40, !!toward);
    if (!s) return -1;
    var n = 0, t = dest;
    while (t !== u.i && t >= 0) { n++; t = geo.from[t]; if (n > geo.N) return -1; }
    t = dest;
    for (var k = n - 1; k >= 0; k--) {
      geo.path[k] = t; geo.pTurn[k] = geo.key[t] >> 4; geo.pMp[k] = 15 - (geo.key[t] & 15);
      t = geo.from[t];
    }
    return n;
  }
  function pathArray(g, u, dest, toward) {   // convenience for the UI: [{i, turn, mp}]
    var n = findPath(g, u, dest, toward), geo = g.geo, out = [];
    for (var k = 0; k < n; k++) out.push({ i: geo.path[k], turn: geo.pTurn[k], mp: geo.pMp[k] });
    return n < 0 ? null : out;
  }
  // Tiles u can reach this turn → { tile: moves left } (UI highlight).
  function reachable(g, u) {
    var out = {};
    if (u.mp <= 0) return out;
    var s = search(g, u, -1, 0, false), geo = g.geo;
    for (var i = 0; i < geo.N; i++) if (geo.st[i] === s && i !== u.i && !ownSlotBusy(g, u, i)) out[i] = 15 - (geo.key[i] & 15);
    return out;
  }
  function flood(g, u, maxTurns) { return search(g, u, -1, maxTurns, false); }

  function stepTo(g, u, t, m2) {
    var ty = UNITS[u.t], slot = ty.civ ? g.civ : g.mil, from = u.i;
    if (slot[from] === u.id) slot[from] = 0;
    u.i = t;
    if (!slot[t]) slot[t] = u.id;
    u.mp = m2; u.fort = 0; u.moved = 1; u.skip = 0;
    updateVis(g, u.p);
    if (u.mp > 0 && !ty.nimble && zocAt(g, t, u.p, g.players[u.p])) u.mp = 0;
    emit(g, { k: 'mv', id: u.id, p: u.p, from: from, to: t });
  }
  // Walk u along its path to goal as far as this turn allows. Stops early when a step turns out to be
  // blocked, or when a new enemy comes into view. stopDist ≥ 0 stops once within that distance.
  // Returns the number of steps taken; g.why says why it stopped early ('' if not).
  function moveAlong(g, u, goal, toward, stopDist) {
    g.why = '';
    if (stopDist == null) stopDist = -1;
    var n = findPath(g, u, goal, toward);
    if (n < 0) { g.why = 'nopath'; if (!toward) u.goal = -1; return 0; }
    var geo = g.geo, ty = UNITS[u.t], steps = 0, why = '', lastFree = u.i;
    var path = geo.path.slice(0, n);
    var seen = enemiesSeen(g, u.p);
    for (var k = 0; k < n; k++) {
      if (u.mp <= 0) break;
      if (stopDist >= 0 && hdist(geo, u.i, goal) <= stopDist) break;
      var t = path[k];
      if (toward && t === goal) break;
      var c = realCost(g, u, ty, t);
      if (!c) { why = 'blocked'; break; }
      var m2 = c >= u.mp ? 0 : u.mp - c;
      var last = k === n - 1 || m2 === 0 || (toward && path[k + 1] === goal) || (stopDist >= 0 && hdist(geo, t, goal) <= stopDist);
      if (last && ownSlotBusy(g, u, t)) { why = 'busy'; break; }
      stepTo(g, u, t, m2);
      steps++;
      if (!ownSlotBusy(g, u, u.i)) lastFree = u.i;
      var now = enemiesSeen(g, u.p);
      if (now > seen && !ownSlotBusy(g, u, u.i)) { why = 'spotted'; break; }
      seen = now;
    }
    if (ownSlotBusy(g, u, u.i)) {   // never end on a friend: step back to the last free tile
      var slot = ty.civ ? g.civ : g.mil;
      u.i = lastFree; if (!slot[lastFree]) slot[lastFree] = u.id;
      u.mp = 0; updateVis(g, u.p);
    }
    if (u.i === goal || why || toward || stopDist >= 0) u.goal = -1; else u.goal = goal;
    g.why = why;
    return steps;
  }
  // Human orders: walk every unit that has a standing goal (start of its turn).
  function runOrders(g, p) {
    var n = 0, list = unitsOf(g, p);
    for (var k = 0; k < list.length; k++) {
      var u = list[k];
      if (u.dead || u.goal < 0 || u.mp <= 0) continue;
      if (moveAlong(g, u, u.goal)) n++;
    }
    return n;
  }

  // ================= cities and yields =================
  var Y = { f: 0, p: 0, g: 0 };
  function tileYield(g, t, c, out) {
    var tr = g.ter[t], T = TER[tr], f = T.f, p = T.p, gg = T.g;
    if (g.res[t]) { var R = RES[g.res[t]]; f += R.f; p += R.p; gg += R.g; }
    if (g.riv[t]) gg += 1;
    if (c && c.b.harbor && T.water) f += 1;
    out.f = f; out.p = p; out.g = gg;
    return out;
  }
  function growNeed(pop) { return 6 + 5 * pop; }
  var TY = { f: 0, p: 0, g: 0 };
  function chooseWork(g, c) {
    var cand = [], k;
    for (k = 0; k < c.tiles.length; k++) {
      var t = c.tiles[k];
      if (t === c.i || g.ter[t] === T_MOUNT) continue;
      var m = g.mil[t];
      if (m && g.unitById[m].p !== c.p) continue;   // an enemy stands there
      tileYield(g, t, c, TY);
      cand.push([t, TY.f, TY.p, TY.g]);
    }
    tileYield(g, c.i, c, TY);
    var surplus = Math.max(TY.f, 1) + 1 + (c.b.granary ? 1 : 0) - 2 * c.pop;
    var wf = c.focus === 'food' ? 5 : 3, wp = c.focus === 'prod' ? 5 : 2.5, wg = c.focus === 'gold' ? 5 : 1;
    var work = [];
    for (var n = 0; n < c.pop && cand.length; n++) {
      var best = -1, bv = -1e9, wF = surplus < 2 && c.focus !== 'prod' && c.focus !== 'gold' ? wf + 2 : wf;
      for (k = 0; k < cand.length; k++) {
        var x = cand[k], v = x[1] * wF + x[2] * wp + x[3] * wg + x[1] * 0.01;
        if (v > bv) { bv = v; best = k; }
      }
      work.push(cand[best][0]);
      surplus += cand[best][1] - 0;
      cand.splice(best, 1);
    }
    c.work = work;
  }
  // City yields. With `detail`, also the lines behind each number (for the breakdown).
  function cityYield(g, c, detail) {
    var P = g.players[c.p], out = detail ? { lines: { f: [], p: [], g: [] } } : Y;
    var tf = 0, tp = 0, tg = 0, k;
    for (k = 0; k < c.work.length; k++) { tileYield(g, c.work[k], c, TY); tf += TY.f; tp += TY.p; tg += TY.g; }
    tileYield(g, c.i, c, TY);
    var cf = Math.max(TY.f, 1) + 1, cp = Math.max(TY.p, 1) + 1, cg = TY.g + 1;
    var F = cf + tf, Pp = cp + tp, G = cg + tg;
    var L = detail ? out.lines : null;
    if (L) {
      L.f.push(['City center', cf]); if (c.work.length) L.f.push(['Worked tiles (' + c.work.length + ')', tf]);
      L.p.push(['City center', cp]); if (c.work.length) L.p.push(['Worked tiles', tp]);
      L.g.push(['City center', cg]); if (tg) L.g.push(['Worked tiles', tg]);
    }
    if (c.b.granary) { F += 1; if (L) L.f.push(['Granary', 1]); }
    if (c.b.workshop) { var wb = Math.max(1, Math.floor(Pp * 0.25)); Pp += wb; if (L) L.p.push(['Workshop +25%', wb]); }
    if (c.b.market) { var mb = Math.max(1, Math.floor(G * 0.5)); G += mb; if (L) L.g.push(['Market +50%', mb]); }
    var bonus = P.k === 'cpu' ? DIFF[P.d].bonus : 0;
    if (bonus) {
      var bf = Math.round(F * bonus / 100), bp = Math.round(Pp * bonus / 100), bg = Math.round(G * bonus / 100);
      F += bf; Pp += bp; G += bg;
      if (L) { L.f.push(['Hard rival bonus', bf]); L.p.push(['Hard rival bonus', bp]); L.g.push(['Hard rival bonus', bg]); }
    }
    out.trade = 0;
    if (c.q[0] === 'trade') { out.trade = Math.floor(Pp / 2); G += out.trade; if (L) L.g.push(['Trade goods (½ production)', out.trade]); }
    out.f = F; out.p = Pp; out.g = G;
    if (detail) {
      out.eat = c.pop * 2; out.surplus = F - out.eat; out.need = growNeed(c.pop);
      L.f.push(['Eaten (2 per citizen)', -out.eat]);
      out.grow = out.surplus > 0 ? Math.max(1, Math.ceil((out.need - c.food) / out.surplus)) : out.surplus < 0 ? -Math.max(1, Math.ceil((c.food + 1) / -out.surplus)) : 0;
    }
    return out;
  }
  function claim(g, c, radius) {
    var geo = g.geo, buf = geo.rbB;
    for (var rad = 0; rad <= radius; rad++) {
      var n = rangeInto(geo, c.i, rad, buf);
      for (var k = 0; k < n; k++) {
        var t = buf[k];
        if (g.tc[t] || hdist(geo, t, c.i) !== rad) continue;
        g.tc[t] = c.id; c.tiles.push(t);
      }
    }
  }
  function cityName(g) {
    var used = {}, k;
    for (k = 0; k < g.cities.length; k++) used[g.cities[k].name] = 1;
    for (var tries = 0; tries < 60; tries++) {
      var a = NAME_A[Math.floor(rnd(g) * NAME_A.length)], b = NAME_B[Math.floor(rnd(g) * NAME_B.length)];
      var nm = a + b;
      if (!used[nm]) return nm;
    }
    return 'Hold ' + (g.cities.length + 1);
  }
  // '' when Founders may settle at t, else why not.
  function foundCheck(g, p, t) {
    var tr = g.ter[t];
    if (!isLand(tr) || tr === T_MOUNT) return 'terrain';
    var o = ownerAt(g, t);
    if (o >= 0 && o !== p) return 'foreign';
    for (var k = 0; k < g.cities.length; k++) if (hdist(g.geo, g.cities[k].i, t) < CITY_MIN_DIST) return 'near';
    return '';
  }
  var WHY = {
    terrain: 'Cities need dry, passable land.', foreign: 'That land belongs to another realm.',
    near: 'Too close to another city (cities stand at least 4 tiles apart).', civ: 'Only Founders can settle.'
  };
  function found(g, u) {
    if (!UNITS[u.t].civ) return { err: 'civ' };
    var why = foundCheck(g, u.p, u.i);
    if (why) return { err: why };
    var P = g.players[u.p];
    var c = { id: g.nextId++, name: cityName(g), p: u.p, i: u.i, pop: 1, food: 0, prod: 0, hp: 100, b: {}, q: [], tiles: [], work: [],
      cap: -1, focus: 'bal', t0: g.turn, o: u.p, hit: 0 };
    if (!P.cap) { P.cap = c.id; c.cap = u.p; }
    g.cities.push(c); g.cityById[c.id] = c; g.cityAt[c.i] = c.id;
    claim(g, c, 1);
    removeUnit(g, u);
    chooseWork(g, c);
    P.st.founded++;
    note(g, u.p, P.name + ' founded ' + c.name + '.');
    emit(g, { k: 'found', cid: c.id, p: c.p, i: c.i });
    updateAllVis(g);
    return { city: c };
  }
  function itemCost(g, p, id) {
    if (id === 'founders') return Math.min(56, 24 + 8 * Math.max(0, countCities(g, p) - 1));
    var it = ITEM[id];
    return it ? it.d.cost : 0;
  }
  // '' when city c may build item id now, else why not.
  function canBuild(g, c, id) {
    var it = ITEM[id];
    if (!it) return 'unknown';
    if (it.kind === 'p') return c.q.indexOf(id) >= 0 ? 'queued' : '';
    if (it.kind === 'b') {
      if (c.b[id]) return 'built';
      if (c.q.indexOf(id) >= 0) return 'queued';
      if (it.d.coastal && !isCoastal(g, c.i)) return 'coast';
      return '';
    }
    if (it.d.need && !c.b[it.d.need]) return 'need';
    if (it.d.naval && !isCoastal(g, c.i)) return 'coast';
    return '';
  }
  function buildOptions(g, c) {
    var out = [], ids = UNITS.map(function (d) { return d.id; }).concat(BLD.map(function (d) { return d.id; })).concat(['trade']);
    var y = cityYield(g, c, false), pr = Math.max(1, y.p);
    for (var k = 0; k < ids.length; k++) {
      var id = ids[k], it = ITEM[id], why = canBuild(g, c, id), cost = itemCost(g, c.p, id);
      if (why === 'built') continue;
      out.push({ id: id, kind: it.kind, name: it.d.name, cost: cost, turns: it.kind === 'p' ? 0 : Math.max(1, Math.ceil(cost / pr)), why: why, info: it.d.info });
    }
    return out;
  }
  function queueAdd(g, c, id, front) {
    var why = canBuild(g, c, id);
    if (why) return why;
    if (c.q.length >= 5) return 'full';
    if (front) c.q.unshift(id); else c.q.push(id);
    return '';
  }
  function queueRemove(g, c, k) { if (k >= 0 && k < c.q.length) c.q.splice(k, 1); }
  function queueMove(g, c, k, dir) {
    var j = k + dir;
    if (k < 0 || j < 0 || k >= c.q.length || j >= c.q.length) return;
    var t = c.q[k]; c.q[k] = c.q[j]; c.q[j] = t;
  }
  function buyCost(g, c) {
    if (!c.q.length || c.q[0] === 'trade') return 0;
    var left = itemCost(g, c.p, c.q[0]) - c.prod;
    return left <= 0 ? 0 : left * BUY_RATE;
  }
  function buy(g, c) {
    var P = g.players[c.p], cost = buyCost(g, c);
    if (!c.q.length || c.q[0] === 'trade') return 'empty';
    if (cost <= 0) return 'done';
    if (P.gold < cost) return 'gold';
    P.gold -= cost;
    c.prod = itemCost(g, c.p, c.q[0]);
    return '';
  }
  function spawnTile(g, c, d) {
    var NB = g.geo.NB, k, nb;
    if (d.naval) {
      for (k = 0; k < 6; k++) { nb = NB[c.i * 6 + k]; if (nb >= 0 && TER[g.ter[nb]].water && !g.mil[nb]) return nb; }
      return -1;
    }
    var slot = d.civ ? g.civ : g.mil;
    if (!slot[c.i]) return c.i;
    for (k = 0; k < 6; k++) {
      nb = NB[c.i * 6 + k];
      if (nb >= 0 && passLand(g.ter[nb]) && !slot[nb] && !(g.mil[nb] && g.unitById[g.mil[nb]].p !== c.p) && !(g.civ[nb] && g.unitById[g.civ[nb]].p !== c.p) && !(g.cityAt[nb] && g.cityById[g.cityAt[nb]].p !== c.p)) return nb;
    }
    return -1;
  }
  function tryComplete(g, c) {
    if (!c.q.length || c.q[0] === 'trade') return;
    var id = c.q[0], it = ITEM[id];
    if (!it || canBuild(g, c, id) === 'need' || canBuild(g, c, id) === 'coast') { c.q.shift(); return; }
    var cost = itemCost(g, c.p, id);
    if (c.prod < cost) return;
    if (it.kind === 'u') {
      var t = spawnTile(g, c, it.d);
      if (t < 0) return;
      var u = spawn(g, c.p, it.d.k, t);
      u.mp = 0;
      g.players[c.p].st.built++;
      emit(g, { k: 'built', cid: c.id, p: c.p, item: id, uid: u.id });
    } else {
      c.b[id] = 1;
      emit(g, { k: 'built', cid: c.id, p: c.p, item: id });
    }
    c.prod -= cost;
    c.q.shift();
  }
  function cityStr(g, c, lines) {
    var s = 6 + 2 * c.pop, w = c.b.walls ? 8 : 0, gar = 0;
    var m = g.mil[c.i];
    if (m) { var u = g.unitById[m]; if (u.p === c.p && !UNITS[u.t].naval) gar = Math.round(UNITS[u.t].s * hpF(u.hp) * 0.5); }
    if (lines) { lines.push(['City base', 6]); lines.push(['Citizens ×2', 2 * c.pop]); if (w) lines.push(['Walls', w]); if (gar) lines.push(['Garrison', gar]); }
    return s + w + gar;
  }
  // Gold upkeep: each fighting unit beyond the free ones (2, plus 1 per city) costs 1 gold a turn,
  // and every unit beyond twice the free number costs 2.
  function upkeep(g, p) {
    var n = 0;
    for (var k = 0; k < g.units.length; k++) { var u = g.units[k]; if (u.p === p && !UNITS[u.t].civ) n++; }
    var free = 2 + countCities(g, p), over = Math.max(0, n - free), steep = Math.max(0, n - free * 2);
    return over + steep;
  }
  function income(g, p) {
    var t = 0;
    for (var k = 0; k < g.cities.length; k++) { var c = g.cities[k]; if (c.p === p) t += cityYield(g, c, false).g; }
    return t - upkeep(g, p);
  }
  function score(g, p) {
    var s = 0, land = 0;
    for (var k = 0; k < g.cities.length; k++) {
      var c = g.cities[k];
      if (c.p !== p) continue;
      s += 5 + 2 * c.pop;
      for (var b in c.b) if (c.b[b]) s += 2;
      land += c.tiles.length;
    }
    return s + Math.floor(land / 5);
  }
  function scoreParts(g, p) {
    var cities = 0, pop = 0, bld = 0, land = 0;
    for (var k = 0; k < g.cities.length; k++) {
      var c = g.cities[k];
      if (c.p !== p) continue;
      cities++; pop += c.pop; land += c.tiles.length;
      for (var b in c.b) if (c.b[b]) bld++;
    }
    return { cities: cities, pop: pop, bld: bld, land: land, total: cities * 5 + pop * 2 + bld * 2 + Math.floor(land / 5) };
  }

  // ================= combat =================
  var CB = {};
  function attackCheck(g, u, t) {
    if (!u || u.dead) return 'none';
    var ty = UNITS[u.t];
    if (ty.civ) return 'civ';
    if (u.mp <= 0) return 'moves';
    var P = g.players[u.p];
    if (!P.vis[t]) return 'unseen';
    var city = cityAt(g, t), mil = unitAt(g, t), cv = civAt(g, t);
    var enemyCity = city && city.p !== u.p, enemyMil = mil && mil.p !== u.p, enemyCiv = cv && cv.p !== u.p;
    if (!enemyCity && !enemyMil && !enemyCiv) return 'none';
    var d = hdist(g.geo, u.i, t), wt = TER[g.ter[t]].water;
    if (ty.rs > 0) {
      if (!enemyCity && !enemyMil) return 'civtarget';
      if (d > ty.rng) return 'range';
      if (d > 1 && !losClear(g.geo, g.ter, u.i, t, TER[g.ter[u.i]].high)) return 'los';
      return '';
    }
    if (d !== 1) return 'adjacent';
    if (ty.naval) { if (!wt && !enemyCity) return 'shore'; }
    else if (wt) return 'water';
    if (!enemyCity && !enemyMil && ty.naval) return 'shore';
    return '';
  }
  var ATK_WHY = {
    civ: 'Founders can’t fight.', moves: 'No moves left this turn.', unseen: 'You can’t see that tile.', none: 'Nothing to attack there.',
    civtarget: 'Ranged units can’t capture Founders; send a melee unit.', range: 'Out of range.', los: 'Something blocks the line of sight.',
    adjacent: 'Melee units attack next door: move closer first.', shore: 'Boats can’t attack inland.', water: 'Land units can’t attack on water.'
  };
  // Work out a fight without changing anything. Deterministic: this IS the result.
  function combat(g, u, t, detail) {
    var ty = UNITS[u.t], ranged = ty.rs > 0, out = detail ? { aMods: [], dMods: [] } : CB;
    var city = cityAt(g, t);
    if (city && city.p === u.p) city = null;
    var def = city ? null : unitAt(g, t);
    if (def && def.p === u.p) def = null;
    out.ranged = ranged; out.city = city ? city.id : 0; out.def = def ? def.id : 0;
    if (!city && !def) {
      var cv = civAt(g, t);
      out.kind = 'civ'; out.civ = cv ? cv.id : 0; out.dmgD = 0; out.dmgA = 0; out.atkHp = u.hp; out.defHp = 0; out.capture = 1;
      out.defDies = 0; out.atkDies = 0; out.A = 0; out.D = 0;
      return out;
    }
    out.kind = city ? 'city' : 'unit';
    var base = ranged ? ty.rs : ty.s, amod = 0, dmod = 0;
    if (city && ty.cityAtk) { amod += ty.cityAtk; if (detail) out.aMods.push([ty.cityAtk > 0 ? 'Against a city' : 'Riders against a city', ty.cityAtk]); }
    if (def && ty.vsMounted && UNITS[def.t].role === 'mounted') { amod += ty.vsMounted; if (detail) out.aMods.push(['Against Riders', ty.vsMounted]); }
    if (!ranged) {
      var sup = 0, NB = g.geo.NB;
      for (var d = 0; d < 6 && sup < 3; d++) {
        var nb = NB[t * 6 + d];
        if (nb < 0 || nb === u.i) continue;
        var m = g.mil[nb];
        if (m && g.unitById[m].p === u.p) sup++;
      }
      if (sup) { amod += SUPPORT * sup; if (detail) out.aMods.push(['Support (' + sup + ' beside)', SUPPORT * sup]); }
    }
    var hpa = hpF(u.hp);
    if (detail && u.hp < 100) out.aMods.push(['Wounds', Math.round((hpa - 1) * 100)]);
    var A = base * hpa * (1 + amod / 100), D, dhp;
    if (city) {
      var cl = detail ? [] : null, cs = cityStr(g, city, cl);
      var hpd = hpF(city.hp);
      if (detail) { out.dBase = cl; if (city.hp < 100) out.dMods.push(['Damage', Math.round((hpd - 1) * 100)]); }
      D = cs * hpd; dhp = city.hp;
      out.dName = city.name;
    } else {
      var dty = UNITS[def.t], tr = g.ter[t];
      if (!TER[tr].water && TER[tr].def) { dmod += TER[tr].def; if (detail) out.dMods.push([TER[tr].name, TER[tr].def]); }
      if (def.fort) { dmod += FORT; if (detail) out.dMods.push(['Fortified', FORT]); }
      if (dty.vsMounted && ty.role === 'mounted') { dmod += dty.vsMounted; if (detail) out.dMods.push(['Against Riders', dty.vsMounted]); }
      var hpd2 = hpF(def.hp);
      if (detail && def.hp < 100) out.dMods.push(['Wounds', Math.round((hpd2 - 1) * 100)]);
      D = dty.s * hpd2 * (1 + dmod / 100); dhp = def.hp;
      out.dName = dty.name;
      if (detail) out.dBase = [[dty.name, dty.s]];
    }
    if (D < 0.5) D = 0.5;
    var r = A / D;
    var dmgD = clamp(Math.round(30 * r), 4, 100), dmgA = ranged ? 0 : clamp(Math.round(30 / r), 4, 100);
    var defHp = Math.max(0, dhp - dmgD), atkHp = Math.max(0, u.hp - dmgA);
    if (city && defHp <= 0 && (ranged || ty.naval)) defHp = 1;
    if (!ranged && defHp === 0 && atkHp === 0) atkHp = 1;
    out.A = Math.round(A * 10) / 10; out.D = Math.round(D * 10) / 10; out.base = base;
    out.dmgD = Math.min(dmgD, dhp - defHp); out.dmgA = u.hp - atkHp;
    out.defHp0 = dhp; out.defHp = defHp; out.atkHp0 = u.hp; out.atkHp = atkHp;
    out.defDies = !city && defHp <= 0 ? 1 : 0; out.atkDies = atkHp <= 0 ? 1 : 0;
    out.capture = city && defHp <= 0 ? 1 : 0;
    return out;
  }
  function preview(g, u, t) { var why = attackCheck(g, u, t); if (why) return { err: why }; return combat(g, u, t, true); }
  function killUnit(g, v, by) {
    if (v.dead) return;
    var P = g.players[v.p];
    P.st.lost++;
    if (by >= 0) g.players[by].st.killed++;
    emit(g, { k: 'die', id: v.id, p: v.p, i: v.i, t: v.t });
    removeUnit(g, v);
  }
  function attack(g, u, t) {
    var why = attackCheck(g, u, t);
    if (why) return { err: why };
    var r = combat(g, u, t, true), ty = UNITS[u.t], from = u.i;
    u.mp = 0; u.moved = 1; u.acted = 1; u.fort = 0; u.goal = -1; u.skip = 0;
    var dp = -1;
    if (r.kind === 'civ') {
      var cv = civAt(g, t);
      dp = cv.p;
      cv.p = u.p; cv.goal = -1; cv.mp = 0; cv.fort = 0;
      emit(g, { k: 'atk', id: u.id, t: u.t, p: u.p, from: from, to: t, kind: 'civ', cap: 1, dp: dp });
      note(g, u.p, g.players[u.p].name + ' captured ' + g.players[dp].name + ' Founders.');
      if (!g.mil[t] && !g.cityAt[t]) stepTo(g, u, t, 0);
      updateVis(g, dp);
      checkAlive(g, dp);
      return r;
    }
    if (r.kind === 'city') {
      var c = g.cityById[r.city];
      dp = c.p;
      c.hp = r.defHp; c.hit = 1;
      u.hp = r.atkHp;
      emit(g, { k: 'atk', id: u.id, t: u.t, p: u.p, from: from, to: t, kind: 'city', cid: c.id, dp: dp, dmgD: r.dmgD, dmgA: r.dmgA, cap: r.capture, die: r.atkDies });
      if (r.atkDies) { killUnit(g, u, dp); updateVis(g, u.p); checkAlive(g, u.p); }
      else if (r.capture) {
        captureCity(g, c, u.p);
        if (!u.dead) {
          var slot = g.mil;
          if (slot[from] === u.id) slot[from] = 0;
          u.i = t; if (!slot[t]) slot[t] = u.id;
          emit(g, { k: 'mv', id: u.id, p: u.p, from: from, to: t });
          updateAllVis(g);
        }
        checkWin(g);
      }
      return r;
    }
    var v = g.unitById[r.def];
    dp = v.p;
    v.hp = r.defHp; u.hp = r.atkHp;
    emit(g, { k: 'atk', id: u.id, t: u.t, p: u.p, from: from, to: t, kind: 'unit', did: v.id, dt: v.t, dp: dp, dmgD: r.dmgD, dmgA: r.dmgA, kill: r.defDies, die: r.atkDies });
    if (r.defDies) killUnit(g, v, u.p);
    if (r.atkDies) killUnit(g, u, dp);
    if (r.defDies && !r.atkDies && !ty.ranged && ty.rs === 0) {
      // the winner moves in (and captures Founders standing there)
      var c2 = civAt(g, t);
      if (c2 && c2.p !== u.p) { var op = c2.p; c2.p = u.p; c2.goal = -1; c2.mp = 0; note(g, u.p, g.players[u.p].name + ' captured ' + g.players[op].name + ' Founders.'); checkAlive(g, op); }
      if (realCost(g, u, ty, t)) stepTo(g, u, t, 0);
    }
    updateVis(g, u.p); updateVis(g, dp);
    checkAlive(g, dp);
    if (u.dead) checkAlive(g, u.p);
    return r;
  }
  function captureCity(g, c, np) {
    var op = c.p, P = g.players[np], O = g.players[op];
    var gar = unitAt(g, c.i);
    if (gar && gar.p === op) killUnit(g, gar, np);
    var cv = civAt(g, c.i);
    if (cv && cv.p === op) { cv.p = np; cv.goal = -1; cv.mp = 0; }
    c.p = np; c.pop = Math.max(1, c.pop - 1); c.q = []; c.prod = 0; c.food = 0; c.hp = 40; c.hit = 1;
    if (O.cap === c.id) {   // the old realm's seat moves to its biggest remaining city
      O.cap = 0;
      var best = null;
      for (var k = 0; k < g.cities.length; k++) { var o = g.cities[k]; if (o.p === op && (!best || o.pop > best.pop)) best = o; }
      if (best) O.cap = best.id;
    }
    chooseWork(g, c);
    P.st.captured++; O.st.fell++;
    note(g, np, P.name + ' captured ' + c.name + ' from ' + O.name + '.');
    emit(g, { k: 'cap', cid: c.id, from: op, to: np, i: c.i });
    updateAllVis(g);
    checkAlive(g, op);
  }
  function checkAlive(g, p) {
    var P = g.players[p];
    if (!P.alive) return;
    if (countCities(g, p)) return;
    for (var k = 0; k < g.units.length; k++) { var u = g.units[k]; if (u.p === p && UNITS[u.t].civ) return; }
    P.alive = 0;
    var list = unitsOf(g, p);
    for (k = 0; k < list.length; k++) removeUnit(g, list[k]);
    note(g, p, P.name + ' has fallen.');
    emit(g, { k: 'elim', p: p });
    updateVis(g, p);
    checkWin(g);
  }
  function checkWin(g) {
    if (g.over) return;
    var alive = [], humans = 0, humansAlive = 0, k;
    for (k = 0; k < g.players.length; k++) {
      var P = g.players[k];
      if (P.k === 'human') humans++;
      if (P.alive) { alive.push(k); if (P.k === 'human') humansAlive++; }
    }
    if (alive.length <= 1) { finish(g, alive.length ? alive[0] : -1, 'conquest'); return; }
    var caps = 0, owner = -2;
    for (k = 0; k < g.cities.length; k++) {
      var c = g.cities[k];
      if (c.cap < 0) continue;
      caps++;
      if (owner === -2) owner = c.p; else if (owner !== c.p) owner = -1;
    }
    if (caps >= 2 && owner >= 0 && caps >= countCapitalsNeeded(g)) { finish(g, owner, 'capitals'); return; }
    if (humans && !humansAlive) { finish(g, leader(g), 'fallen'); }
  }
  function countCapitalsNeeded(g) {   // every realm that ever founded a city has one original capital
    var n = 0;
    for (var k = 0; k < g.players.length; k++) if (g.players[k].st.founded > 0 || g.players[k].cap) n++;
    return Math.max(2, n);
  }
  function leader(g) {
    var best = -1, bs = -1, bc = -1;
    for (var k = 0; k < g.players.length; k++) {
      if (!g.players[k].alive) continue;
      var s = score(g, k), cc = countCities(g, k);
      if (s > bs || (s === bs && cc > bc)) { best = k; bs = s; bc = cc; }
    }
    return best;
  }
  function finish(g, w, why) {
    if (g.over) return;
    g.over = { w: w, why: why, turn: g.turn };
    for (var k = 0; k < g.players.length; k++) {
      var sc = g.players[k].sc;
      if (sc.length < g.turn) sc.push(score(g, k));
    }
    note(g, w, w >= 0 ? g.players[w].name + (why === 'score' ? ' leads when time runs out.' : ' wins by conquest.') : 'No one stands.');
    emit(g, { k: 'over', w: w, why: why });
  }
  function forceWin(g, p, why) { finish(g, p, why || 'conquest'); }   // debug / test hook

  // ================= turns =================
  function startTurn(g, p) {
    var P = g.players[p], k;
    var list = citiesOf(g, p), inc = 0;
    for (k = 0; k < list.length; k++) {
      var c = list[k];
      chooseWork(g, c);
      var y = cityYield(g, c, false), yf = y.f, yp = y.p, yg = y.g;
      inc += yg;
      c.food += yf - c.pop * 2;
      var need = growNeed(c.pop);
      if (c.food >= need && c.pop < 16) {
        c.food = c.food - need + (c.b.granary ? Math.floor(need / 4) : 0);
        c.pop++;
        if (c.pop === 3) claim(g, c, 2);
        chooseWork(g, c);
        emit(g, { k: 'grow', cid: c.id, p: p, pop: c.pop });
      } else if (c.food < 0) {
        if (c.pop > 1) { c.pop--; chooseWork(g, c); emit(g, { k: 'starve', cid: c.id, p: p }); }
        c.food = 0;
      }
      if (c.q[0] !== 'trade') c.prod += yp;
      if (c.q.length) tryComplete(g, c); else if (c.prod > 60) c.prod = 60;
      if (!c.hit) c.hp = Math.min(100, c.hp + 10);
      c.hit = 0;
      if (c.pop > P.st.peak) P.st.peak = c.pop;
    }
    P.gold += inc - upkeep(g, p);
    if (P.gold < 0) {   // can't pay: the weakest unit far from home leaves
      var worst = null, wv = 1e9;
      for (k = 0; k < g.units.length; k++) {
        var u = g.units[k];
        if (u.p !== p || UNITS[u.t].civ) continue;
        var v = UNITS[u.t].cost * 10 + u.hp - (ownerAt(g, u.i) === p ? 0 : 50);
        if (v < wv) { wv = v; worst = u; }
      }
      if (worst) { note(g, p, P.name + ' couldn’t pay upkeep: ' + UNITS[worst.t].name + ' disbanded.'); emit(g, { k: 'disband', id: worst.id, p: p, i: worst.i }); removeUnit(g, worst); }
      P.gold = 0;
    }
    for (k = 0; k < g.units.length; k++) {
      var w = g.units[k];
      if (w.p !== p) continue;
      if (w.rest && w.hp < 100) {
        var o = ownerAt(g, w.i), heal = g.cityAt[w.i] && o === p ? 25 : o === p ? 15 : 10;
        w.hp = Math.min(100, w.hp + heal);
      }
      w.mp = UNITS[w.t].m; w.moved = 0; w.acted = 0; w.skip = 0;
    }
    updateVis(g, p);
    emit(g, { k: 'turn', p: p, turn: g.turn });
  }
  function cityFire(g, p) {
    var P = g.players[p], geo = g.geo, buf = geo.rbB;
    for (var k = 0; k < g.cities.length; k++) {
      var c = g.cities[k];
      if (c.p !== p) continue;
      var range = c.b.walls ? 2 : 1, n = rangeInto(geo, c.i, range, buf);
      var A = cityStr(g, c, null) * hpF(c.hp) * 0.5, best = null, bd = 0, bkill = 0;
      for (var z = 0; z < n; z++) {
        var t = buf[z], m = g.mil[t];
        if (!m || !P.vis[t]) continue;
        var e = g.unitById[m];
        if (e.p === p) continue;
        if (hdist(geo, c.i, t) > 1 && !losClear(geo, g.ter, c.i, t, 0)) continue;
        var dty = UNITS[e.t], tr = g.ter[t], dm = (!TER[tr].water ? TER[tr].def : 0) + (e.fort ? FORT : 0);
        var D = Math.max(0.5, dty.s * hpF(e.hp) * (1 + dm / 100));
        var dmg = clamp(Math.round(30 * A / D), 4, 100), kill = dmg >= e.hp ? 1 : 0;
        if (!best || kill > bkill || (kill === bkill && (dmg > bd || (dmg === bd && e.hp < best.hp)))) { best = e; bd = dmg; bkill = kill; }
      }
      if (!best) continue;
      var dmgDone = Math.min(bd, best.hp);
      best.hp -= dmgDone;
      emit(g, { k: 'fire', cid: c.id, p: p, to: best.i, id: best.id, vp: best.p, vt: best.t, dmg: dmgDone, kill: best.hp <= 0 ? 1 : 0 });
      if (best.hp <= 0) { var bp = best.p; killUnit(g, best, p); updateVis(g, bp); checkAlive(g, bp); }
    }
  }
  function nextAlive(g, p) {
    var n = g.players.length;
    for (var s = 1; s <= n; s++) { var q = (p + s) % n; if (g.players[q].alive) return q; }
    return p;
  }
  function endTurn(g) {
    if (g.over) return;
    var p = g.cur;
    cityFire(g, p);
    for (var k = 0; k < g.units.length; k++) { var u = g.units[k]; if (u.p === p) u.rest = u.moved ? 0 : 1; }
    if (g.over) return;
    var nx = nextAlive(g, p);
    if (nx <= p) endRound(g);
    if (g.over) return;
    g.cur = nx;
    startTurn(g, nx);
  }
  function endRound(g) {
    for (var k = 0; k < g.players.length; k++) g.players[k].sc.push(g.players[k].alive ? score(g, k) : 0);
    if (g.limit && g.turn >= g.limit) { finish(g, leader(g), 'score'); return; }
    g.turn++;
  }
  // Units of p that still want orders this turn (UI cycling).
  function needsOrders(g, u) {
    return !u.dead && u.mp > 0 && !u.fort && !u.skip && u.goal < 0;
  }
  function fortify(g, u) {
    if (u.dead) return;
    if (u.fort) { u.fort = 0; return; }   // toggles: a second F wakes the unit
    u.fort = 1; u.goal = -1;
    if (!UNITS[u.t].civ) u.mp = 0;
  }
  function skip(g, u) { u.skip = 1; }
  function disband(g, u) { emit(g, { k: 'disband', id: u.id, p: u.p, i: u.i }); var p = u.p; removeUnit(g, u); updateVis(g, p); checkAlive(g, p); }

  // ================= the CPU =================
  // A utility AI: each city picks the build with the best score; each unit picks among
  // settling, exploring, defending, healing, joining the strike group and attacking.
  // It reads only what its own fog shows (vis / known / memo) — hard rivals get a yield bonus.
  function warTurn(g, P) { var d = DIFF[P.d] || DIFF.normal; return d.war + (g.size === 'L' ? 8 : g.size === 'S' ? -4 : 0); }
  function AIRun(g, p) { this.g = g; this.p = p; this.ph = 0; this.k = 0; this.cities = null; this.units = null; this.R = null; }
  AIRun.prototype.step = function () {
    var g = this.g, p = this.p;
    if (g.over || g.cur !== p || !g.players[p].alive) return false;
    if (this.ph === 0) { this.R = aiAssess(g, p); this.cities = this.R.cities.slice(); this.ph = 1; this.k = 0; return true; }
    if (this.ph === 1) {
      if (this.k < this.cities.length) { aiCity(g, p, this.cities[this.k++], this.R); return true; }
      this.units = aiOrder(g, p, this.R); this.ph = 2; this.k = 0; return true;
    }
    if (this.ph === 2) {
      if (this.k < this.units.length) {
        var u = g.unitById[this.units[this.k++]];
        if (u && !u.dead && u.p === p) aiUnit(g, p, u, this.R);
        return !g.over;
      }
      this.ph = 3; return true;
    }
    if (this.ph === 3) { aiBuy(g, p, this.R); this.ph = 4; }
    return false;
  };
  AIRun.prototype.progress = function () {
    var a = this.ph < 2 ? 0 : this.ph > 2 ? 1 : this.units.length ? this.k / this.units.length : 1;
    return a;
  };
  function aiTurn(g, p) { return new AIRun(g, p); }
  function runAI(g, p) { var r = aiTurn(g, p), n = 0; while (r.step() && n < 5000) n++; return n; }

  function unitPower(u) { var ty = UNITS[u.t]; return Math.max(ty.s, ty.rs) * hpF(u.hp); }
  function aiAssess(g, p) {
    var P = g.players[p], A = P.ai, geo = g.geo, k, z;
    var R = { cities: citiesOf(g, p), enemies: [], threat: [], guard: [], explorers: 0, naval: 0, mil: 0, army: 0, civ: 0,
      xres: [], claimed: {}, siteCount: -1, frontier: 0, need: 0, net: income(g, p) };
    for (k = 0; k < g.units.length; k++) {
      var u = g.units[k], ty = UNITS[u.t];
      if (u.p === p) {
        if (ty.civ) R.civ++;
        else if (ty.role === 'scout') R.explorers++;
        else if (ty.naval) R.naval++;
        else R.mil++;
        continue;
      }
      if (!P.vis[u.i] || ty.civ) continue;
      R.enemies.push(u);
    }
    for (k = 0; k < R.cities.length; k++) {
      var c = R.cities[k], th = 0, df = cityStr(g, c, null);
      for (z = 0; z < R.enemies.length; z++) {
        var e = R.enemies[z], d = hdist(geo, e.i, c.i);
        if (d <= 3) th += unitPower(e) * (d <= 1 ? 1 : d === 2 ? 0.75 : 0.5);
      }
      for (z = 0; z < g.units.length; z++) {
        var o = g.units[z];
        if (o.p !== p || UNITS[o.t].civ || UNITS[o.t].naval) continue;
        if (o.i !== c.i && hdist(geo, o.i, c.i) <= 2) df += unitPower(o) * 0.6;
      }
      R.threat.push(th); R.guard.push(df);
    }
    // the strike group
    A.army = A.army.filter(function (id) { var a = g.unitById[id]; return a && a.p === p; });
    if (A.cool > 0) A.cool--;
    var dif = DIFF[P.d] || DIFF.normal;
    R.need = dif.army + (R.cities.length >= 4 ? 1 : 0);
    var wt = warTurn(g, P);
    if (A.mode !== 'peace') {
      var mm = P.memo[A.tgt];
      if (!mm || mm[1] === p || !g.players[mm[1]].alive) { A.mode = 'peace'; A.cool = 3; A.tgt = 0; }
      else {
        A.tgtI = mm[0];
        if (A.mode === 'gather') {
          var near = 0;
          for (k = 0; k < A.army.length; k++) if (hdist(geo, g.unitById[A.army[k]].i, A.rally) <= 3) near++;
          if (near >= R.need || (g.turn - A.modeT > 12 && A.army.length >= Math.max(2, R.need - 1))) { A.mode = 'march'; A.modeT = g.turn; }
        } else if (A.army.length < 2 && g.turn - A.modeT > 2) { A.mode = 'peace'; A.cool = 6; A.tgt = 0; }
        if (A.mode !== 'peace' && g.turn - A.modeT > 36) { A.mode = 'peace'; A.cool = 4; A.tgt = 0; }
      }
    }
    if (A.mode === 'peace' && g.turn >= wt && !A.cool && R.cities.length) {
      var tg = aiPickTarget(g, p, R);
      if (tg) { A.mode = 'gather'; A.tgt = tg.cid; A.tgtI = tg.i; A.rally = tg.rally; A.modeT = g.turn; }
    }
    for (var id in A.sites) {
      var f = g.unitById[id];
      if (!f || f.p !== p) {   // lost on the way (not settled there): steer clear of that spot for a while
        var st0 = A.sites[id], cs = g.cityAt[st0];
        if (!cs || g.cityById[cs].p !== p) A.bad[st0] = g.turn;
        delete A.sites[id];
      }
    }
    for (id in A.bad) if (g.turn - A.bad[id] > 25) delete A.bad[id];
    for (id in A.wait) { var w = g.unitById[id]; if (!w || w.p !== p) delete A.wait[id]; }
    return R;
  }
  function aiPickTarget(g, p, R) {
    var P = g.players[p], geo = g.geo, list = [];
    for (var cid in P.memo) {
      var m = P.memo[cid];
      if (m[1] === p || !g.players[m[1]].alive) continue;
      var dist = 1e9, from = -1;
      for (var k = 0; k < R.cities.length; k++) { var d = hdist(geo, R.cities[k].i, m[0]); if (d < dist) { dist = d; from = R.cities[k].i; } }
      var est = 6 + 2 * m[2] + (m[3] ? 8 : 0) + 4;
      list.push({ cid: +cid, i: m[0], rally: from, v: est * (0.5 + 0.5 * (m[6] == null ? 100 : m[6]) / 100) + dist * 1.3 - (m[4] >= 0 ? 4 : 0) });
    }
    list.sort(function (a, b) { return a.v - b.v || a.cid - b.cid; });
    var probe = { id: -1, t: U.spear.k, p: p, i: 0, mp: 2, hp: 100 };
    for (k = 0; k < list.length && k < 3; k++) {
      probe.i = list[k].rally;
      if (findPath(g, probe, list[k].i, true, 30) > 0) return list[k];
    }
    return null;
  }
  function aiNoise(g, P) { var d = DIFF[P.d] || DIFF.normal; return d.noise ? (rnd(g) - 0.5) * 2 * d.noise : 0; }
  function aiCity(g, p, c, R) {
    var P = g.players[p], A = P.ai, ci = R.cities.indexOf(c), threat = R.threat[ci] || 0, guard = R.guard[ci] || 1;
    var urgent = threat > guard * 0.5;
    if (c.q.length && c.q[0] !== 'trade') {   // keep a build going unless danger calls for something else
      var cur = ITEM[c.q[0]];
      if (!urgent || (cur.kind === 'u' && !cur.d.civ) || c.q[0] === 'walls') return;
    }
    var garrison = unitAt(g, c.i), hasGar = garrison && garrison.p === p;
    var coastal = isCoastal(g, c.i), cities = R.cities.length, opts = [];
    var maxC = (SIZES[g.size] || SIZES.M).maxCities + (P.d === 'hard' ? 1 : 0);
    var queuedCiv = 0;
    for (var k = 0; k < R.cities.length; k++) if (R.cities[k].q.indexOf('founders') >= 0) queuedCiv++;
    if (R.siteCount < 0) R.siteCount = aiCountSites(g, p);
    var wt = warTurn(g, P);
    function add(id, v) { if (v > 0 && !canBuild(g, c, id)) opts.push([id, v + aiNoise(g, P)]); }
    if (cities + R.civ + queuedCiv < maxC && R.siteCount > R.civ + queuedCiv && !urgent && (c.pop >= 2 || cities < 3) && !(A.noSite && g.turn - A.noSite < 12))
      add('founders', (cities < 3 ? 72 : 48) - (R.civ + queuedCiv) * 22);
    var milCap = cities * 2 + R.need + 1, broke = R.net <= 1 && P.gold < 30, swamped = R.mil >= milCap * 1.4;
    var defVal = urgent ? 66 + Math.min(40, threat) : !hasGar && g.turn > 5 && !swamped ? 44 :
      (threat > 0 || R.mil < cities * 1.5) && R.mil < milCap && !broke ? 26 : 0;
    var defUnit = c.b.workshop ? 'wardens' : 'spear';
    add(defUnit, defVal);
    if (urgent) add('sling', defVal - 6);
    if (urgent && !c.b.walls) add('walls', 58);
    else if (!c.b.walls) add('walls', c.cap === p && g.turn > 30 ? 26 : c.pop >= 5 ? 18 : 0);
    if (g.turn >= wt - 8 && R.mil < milCap && !broke) {
      var sieges = 0, mounted = 0, melee = 0;
      for (k = 0; k < A.army.length; k++) {
        var a = g.unitById[A.army[k]], role = UNITS[a.t].role;
        if (role === 'siege') sieges++; else if (role === 'mounted') mounted++; else melee++;
      }
      var pickU = c.b.workshop && sieges < 1 + (A.army.length >> 2) ? 'thrower' : mounted < melee ? 'riders' : c.b.workshop ? 'wardens' : 'spear';
      add(pickU, 46 + (A.mode !== 'peace' ? 8 : 0));
    }
    if (c.pop >= 2) add('granary', 24);
    if (c.pop >= 3 && g.turn > 12) add('workshop', 34 + (g.turn > wt - 10 ? 6 : 0));
    if (c.pop >= 4) add('market', 22);
    if (coastal && c.pop >= 3) {
      var water = 0;
      for (k = 0; k < c.tiles.length; k++) if (TER[g.ter[c.tiles[k]]].water) water++;
      if (water >= 3) add('harbor', 20);
    }
    if (R.explorers < 1 && g.turn < 45 && aiHasFrontier(g, p)) add('scout', 40);
    if (coastal && R.naval < 1 && g.turn > 14 && g.turn < 80) add('skiff', 14);
    add('trade', 6);
    var best = null;
    for (k = 0; k < opts.length; k++) if (!best || opts[k][1] > best[1]) best = opts[k];
    if (!best) return;
    if (c.q.length && urgent && c.q[0] !== 'trade') c.q.unshift(best[0]); else c.q = [best[0]];
    if (c.q.length > 5) c.q.length = 5;
  }
  function aiHasFrontier(g, p) {
    var P = g.players[p], N = g.geo.N, NB = g.geo.NB, n = 0;
    for (var i = 0; i < N; i++) {
      if (!P.known[i] || !passLand(g.ter[i])) continue;
      for (var d = 0; d < 6; d++) { var nb = NB[i * 6 + d]; if (nb >= 0 && !P.known[nb]) { n++; break; } }
      if (n > 3) return true;
    }
    return false;
  }
  // How good a site looks from what player p knows (unknown tiles count as average).
  function aiSiteScore(g, p, t) {
    var P = g.players[p], geo = g.geo, buf = geo.rbB, n = rangeInto(geo, t, 2, buf), v = 0, water = 0;
    for (var k = 0; k < n; k++) {
      var i = buf[k];
      if (!P.known[i]) { v += 3; continue; }
      var tr = g.ter[i];
      if (tr === T_MOUNT) continue;
      tileYield(g, i, null, TY);
      var w = TY.f * 2 + TY.p * 1.5 + TY.g;
      if (P.kown[i] >= 0) w *= 0.4;
      if (TER[tr].water) water++;
      v += hdist(geo, i, t) <= 1 ? w * 1.2 : w;
    }
    if (water) v += 3;
    if (g.riv[t]) v += 2;
    if (g.ter[t] === T_HILLS) v += 2;
    return v;
  }
  function aiSiteOk(g, p, t, skipId) {
    var P = g.players[p], geo = g.geo;
    if (!P.known[t]) return false;
    var tr = g.ter[t];
    if (!isLand(tr) || tr === T_MOUNT) return false;
    if (P.kown[t] >= 0 && P.kown[t] !== p) return false;
    for (var cid in P.memo) if (hdist(geo, P.memo[cid][0], t) < CITY_MIN_DIST) return false;
    for (var k = 0; k < g.cities.length; k++) { var c = g.cities[k]; if (c.p === p && hdist(geo, c.i, t) < CITY_MIN_DIST) return false; }
    var A = P.ai;
    for (var id in A.sites) if (+id !== skipId && hdist(geo, A.sites[id], t) < CITY_MIN_DIST) return false;
    for (var b in A.bad) if (hdist(geo, +b, t) <= 2) return false;
    return true;
  }
  var SITE_MIN = 30;
  function aiCountSites(g, p) {
    var P = g.players[p], N = g.geo.N, n = 0, step = g.size === 'L' ? 2 : 1;
    for (var i = 0; i < N; i += step) {
      if (!P.known[i] || !passLand(g.ter[i])) continue;
      if (aiSiteOk(g, p, i, -1) && aiSiteScore(g, p, i) >= SITE_MIN) { n++; if (n > 3) break; }
    }
    return n;
  }
  function aiOrder(g, p, R) {
    var list = [], geo = g.geo;
    for (var k = 0; k < g.units.length; k++) {
      var u = g.units[k];
      if (u.p !== p || u.mp <= 0) continue;
      var pri = UNITS[u.t].civ ? 0 : 1000;
      if (!UNITS[u.t].civ) {
        var dmin = 99;
        for (var z = 0; z < R.enemies.length; z++) dmin = Math.min(dmin, hdist(geo, u.i, R.enemies[z].i));
        pri += dmin * 10 + (UNITS[u.t].rs ? 0 : 5);   // ranged before melee near the same foe
      }
      list.push([pri, u.id]);
    }
    list.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    return list.map(function (x) { return x[1]; });
  }
  function aiUnit(g, p, u, R) {
    var ty = UNITS[u.t], P = g.players[p], A = P.ai, dif = DIFF[P.d] || DIFF.normal;
    if (dif.slack && rnd(g) < dif.slack * 0.3 && !ty.civ) { u.skip = 1; return; }   // easy rivals dawdle now and then
    if (ty.civ) { aiFounders(g, p, u, R); return; }
    if (ty.role === 'scout' || ty.naval) {
      if (aiTryAttack(g, p, u, R, 30)) return;
      aiExplore(g, p, u, R, 0);
      return;
    }
    var inArmy = A.army.indexOf(u.id) >= 0;
    if (aiTryAttack(g, p, u, R, inArmy && A.mode !== 'peace' ? 2 : 6)) return;
    // a threatened city nearby comes first
    var geo = g.geo, best = -1, bt = 0;
    for (var k = 0; k < R.cities.length; k++) {
      var c = R.cities[k], th = R.threat[k];
      if (th <= R.guard[k] * 0.35) continue;
      var d = hdist(geo, u.i, c.i);
      if (d <= 6 && th / (d + 1) > bt) { bt = th / (d + 1); best = k; }
    }
    if (best >= 0 && !(inArmy && A.mode === 'siege')) {
      var tc = R.cities[best];
      if (inArmy) A.army.splice(A.army.indexOf(u.id), 1);
      if (u.i === tc.i) { if (u.mp > 0) u.fort = 1; u.mp = 0; return; }
      if (!g.mil[tc.i] || g.mil[tc.i] === u.id) moveAlong(g, u, tc.i);
      else aiStepNear(g, u, tc.i, 1);
      if (u.mp > 0) aiTryAttack(g, p, u, R, 0);
      if (u.mp > 0) u.fort = 1;
      return;
    }
    if (u.hp < 45 && !inArmy) { aiHeal(g, p, u, R); return; }
    if (u.hp < 30) { aiHeal(g, p, u, R); return; }
    if (inArmy) { aiArmy(g, p, u, R); return; }
    // garrisons: every city wants one defender inside
    for (k = 0; k < R.cities.length; k++) {
      var gc = R.cities[k], gm = g.mil[gc.i];
      if (gm === u.id) { u.fort = 1; u.mp = 0; return; }   // a garrison stays put
    }
    if (UNITS[u.t].rs === 0 || u.t === U.sling.k) {
      var need = -1, nd = 1e9;
      for (k = 0; k < R.cities.length; k++) {
        var cc = R.cities[k];
        if (g.mil[cc.i] || R.claimed[cc.id]) continue;
        var dd = hdist(geo, u.i, cc.i);
        if (dd < nd) { nd = dd; need = k; }
      }
      if (need >= 0) {
        var gcity = R.cities[need];
        R.claimed[gcity.id] = 1;
        moveAlong(g, u, gcity.i);
        if (u.i === gcity.i) { u.fort = 1; u.mp = 0; }
        return;
      }
    }
    var wt = warTurn(g, P);
    if (A.mode !== 'peace' || g.turn >= wt - 4) {
      if (ty.role !== 'scout') { A.army.push(u.id); aiArmy(g, p, u, R); return; }
    }
    if (g.turn < wt && aiExplore(g, p, u, R, 7)) return;
    aiSentry(g, p, u, R);
  }
  // Fight if the numbers are good. minUtil raises the bar.
  function aiTryAttack(g, p, u, R, minUtil) {
    if (u.mp <= 0) return false;
    var ty = UNITS[u.t], P = g.players[p], geo = g.geo, dif = DIFF[P.d] || DIFF.normal;
    var own = ty.cost * 2, best = null, bu = minUtil, bmove = -1, k, t;
    var targets = [];
    for (k = 0; k < R.enemies.length; k++) if (!R.enemies[k].dead) targets.push(R.enemies[k].i);
    for (var cid in P.memo) { var m = P.memo[cid]; if (m[1] !== p && P.vis[m[0]]) targets.push(m[0]); }
    if (!ty.rs) for (k = 0; k < g.units.length; k++) { var cv = g.units[k]; if (cv.p !== p && UNITS[cv.t].civ && P.vis[cv.i] && !g.mil[cv.i] && !g.cityAt[cv.i]) targets.push(cv.i); }
    if (!targets.length) return false;
    var s = 0;
    if (!ty.rs) s = flood(g, u, 0);
    for (k = 0; k < targets.length; k++) {
      t = targets[k];
      var d = hdist(geo, u.i, t), from = -1;
      if (ty.rs) { if (d > ty.rng || attackCheck(g, u, t)) continue; from = u.i; }
      else {
        if (d > ty.m + 1) continue;
        if (d === 1) { if (attackCheck(g, u, t)) continue; from = u.i; }
        else {
          var bestKey = 1e9;
          for (var dd = 0; dd < 6; dd++) {
            var nb = geo.NB[t * 6 + dd];
            if (nb < 0 || geo.st[nb] !== s || (geo.key[nb] & 15) >= 15 || ownSlotBusy(g, u, nb)) continue;
            if (TER[g.ter[nb]].water !== TER[g.ter[t]].water && !g.cityAt[t]) continue;
            if (geo.key[nb] < bestKey) { bestKey = geo.key[nb]; from = nb; }
          }
          if (from < 0) continue;
        }
      }
      var r = combat(g, u, t, false);
      var val = r.kind === 'city' ? 70 + (P.memo[r.city] && P.memo[r.city][4] >= 0 ? 40 : 0) : r.kind === 'civ' ? 60 : UNITS[g.unitById[r.def].t].cost * 2;
      var util = r.dmgD * val / 100 + (r.defDies ? val : 0) + (r.capture ? 400 : 0) - (r.dmgA * own / 100) * dif.caution - (r.atkDies ? own * 2 : 0);
      if (r.kind === 'civ') util = 80;
      if (r.kind === 'city' && !ty.rs && !r.capture && r.dmgA > u.hp - 30) util -= 40;
      if (util > bu) { bu = util; best = t; bmove = from; }
    }
    if (best === null) return false;
    if (bmove >= 0 && bmove !== u.i) {
      moveAlong(g, u, bmove);
      if (u.i !== bmove || u.mp <= 0) return true;
    }
    if (attackCheck(g, u, best)) return u.moved === 1;
    attack(g, u, best);
    return true;
  }
  function aiStepNear(g, u, t, dist) { moveAlong(g, u, t, true, dist); }
  function aiHeal(g, p, u, R) {
    var geo = g.geo, best = null, bd = 1e9;
    for (var k = 0; k < R.cities.length; k++) {
      var c = R.cities[k], d = hdist(geo, u.i, c.i);
      if ((g.mil[c.i] && g.mil[c.i] !== u.id)) d += 3;
      if (d < bd) { bd = d; best = c; }
    }
    if (best && u.i !== best.i) {
      if (!g.mil[best.i]) moveAlong(g, u, best.i);
      else if (bd > 1) aiStepNear(g, u, best.i, 1);
    }
    if (u.mp > 0) { u.fort = 1; u.mp = 0; }
  }
  function aiArmy(g, p, u, R) {
    var P = g.players[p], A = P.ai, geo = g.geo, ty = UNITS[u.t];
    if (A.mode === 'peace' || A.mode === 'gather' || A.tgtI < 0) {
      var rally = A.rally >= 0 ? A.rally : (R.cities[0] ? R.cities[0].i : u.i);
      if (hdist(geo, u.i, rally) > 2) aiStepNear(g, u, rally, 2);
      if (u.mp > 0) { u.fort = 1; u.mp = 0; }
      return;
    }
    var t = A.tgtI, d = hdist(geo, u.i, t);
    // keep together: the first ones wait a little for the rest
    if (d <= 3) {
      var close = 0;
      for (var k = 0; k < A.army.length; k++) { var a = g.unitById[A.army[k]]; if (a && hdist(geo, a.i, t) <= 4) close++; }
      if (close < Math.ceil(A.army.length / 2) && A.mode === 'march' && g.turn - A.modeT < 10) { if (u.mp > 0) { u.fort = 1; u.mp = 0; } return; }
      A.mode = 'siege';
    }
    if (ty.rs) {
      if (d > ty.rng) aiStepNear(g, u, t, ty.rng);
      if (u.mp > 0 && !attackCheck(g, u, t)) { attack(g, u, t); return; }
      if (u.mp > 0) aiTryAttack(g, p, u, R, 0);
      if (u.mp > 0) { u.fort = 1; u.mp = 0; }
      return;
    }
    if (d > 1) aiStepNear(g, u, t, 1);
    if (u.mp > 0 && hdist(geo, u.i, t) === 1 && !attackCheck(g, u, t)) {
      var r = combat(g, u, t, false);
      var cHp = r.defHp0;
      if (r.capture || (!r.atkDies && r.atkHp >= 35 && (cHp <= 70 || r.dmgD >= 25))) { attack(g, u, t); return; }
    }
    if (u.mp > 0) aiTryAttack(g, p, u, R, 0);
    if (u.mp > 0) { u.fort = 1; u.mp = 0; }
  }
  function aiFounders(g, p, u, R) {
    var P = g.players[p], A = P.ai, geo = g.geo, k;
    if (!R.cities.length && !foundCheck(g, p, u.i)) { found(g, u); return; }   // the first city: settle at once
    var danger = false;
    for (k = 0; k < R.enemies.length; k++) if (hdist(geo, R.enemies[k].i, u.i) <= UNITS[R.enemies[k].t].m + 1) { danger = true; break; }
    var site = A.sites[u.id];
    if (site != null && (!aiSiteOk(g, p, site, u.id) || foundCheck(g, p, site) === 'near')) { delete A.sites[u.id]; site = null; }
    if (site == null) {
      site = aiFindSite(g, p, u);
      if (site >= 0) A.sites[u.id] = site; else site = null;
    }
    if (site != null && u.i === site) { if (!foundCheck(g, p, u.i)) { found(g, u); return; } delete A.sites[u.id]; }
    if (danger && site != null && hdist(geo, u.i, site) > 1) {
      var home = null, hd = 1e9;
      for (k = 0; k < R.cities.length; k++) { var dd = hdist(geo, u.i, R.cities[k].i); if (dd < hd) { hd = dd; home = R.cities[k]; } }
      if (home && hd > 0) { moveAlong(g, u, home.i); return; }
    }
    if (site != null) {
      moveAlong(g, u, site);
      if (u.i === site && !foundCheck(g, p, u.i)) found(g, u);
      else if (g.why === 'nopath' || g.why === 'blocked') delete A.sites[u.id];
      return;
    }
    if (!foundCheck(g, p, u.i) && aiSiteScore(g, p, u.i) >= SITE_MIN - 6) { found(g, u); return; }
    // nowhere good to go: wait a little, then settle for less or go home
    A.noSite = g.turn;
    A.wait[u.id] = (A.wait[u.id] || 0) + 1;
    if (A.wait[u.id] >= 3) {
      if (!foundCheck(g, p, u.i) && aiSiteScore(g, p, u.i) >= SITE_MIN - 14) { found(g, u); return; }
      if (A.wait[u.id] >= 6) { delete A.wait[u.id]; disband(g, u); return; }
    }
    u.skip = 1;
  }
  function aiFindSite(g, p, u) {
    var geo = g.geo, P = g.players[p], s = flood(g, u, 6), best = -1, bv = -1e9, N = geo.N;
    var cand = [];
    for (var i = 0; i < N; i++) if (geo.st[i] === s) cand.push(i, geo.key[i]);
    for (var k = 0; k < cand.length; k += 2) {
      var t = cand[k], turns = cand[k + 1] >> 4;
      if (!aiSiteOk(g, g.players[p].i, t, u.id)) continue;
      var v = aiSiteScore(g, p, t);
      if (v < SITE_MIN) continue;
      v -= turns * 3;
      for (var e = 0; e < g.units.length; e++) {   // keep away from enemies it can see …
        var eu = g.units[e];
        if (eu.p !== p && !UNITS[eu.t].civ && P.vis[eu.i] && hdist(geo, eu.i, t) <= 3) v -= 12;
      }
      for (var cid in P.memo) if (P.memo[cid][1] !== p && hdist(geo, P.memo[cid][0], t) <= 5) v -= 8;   // … and from their cities
      if (v > bv) { bv = v; best = t; }
    }
    return best;
  }
  function aiExplore(g, p, u, R, homeRadius) {
    var P = g.players[p], geo = g.geo, NB = geo.NB, ty = UNITS[u.t];
    var s = flood(g, u, homeRadius ? 2 : 5), best = -1, bv = -1e9, N = geo.N;
    var cand = [];
    for (var i = 0; i < N; i++) if (geo.st[i] === s && i !== u.i) cand.push(i, geo.key[i]);
    for (var k = 0; k < cand.length; k += 2) {
      var t = cand[k];
      if (!P.known[t] || ownSlotBusy(g, u, t)) continue;
      if (!!TER[g.ter[t]].water !== !!ty.naval) continue;
      var unk = 0;
      for (var d = 0; d < 6; d++) { var nb = NB[t * 6 + d]; if (nb >= 0 && !P.known[nb]) unk++; }
      if (!unk) continue;
      if (homeRadius) {
        var nearHome = false;
        for (var z = 0; z < R.cities.length; z++) if (hdist(geo, R.cities[z].i, t) <= homeRadius) { nearHome = true; break; }
        if (!nearHome) continue;
      }
      var v = unk * 2 - (cand[k + 1] >> 4) * 4 - ((cand[k + 1] & 15) * 0.2);
      for (z = 0; z < R.xres.length; z++) if (hdist(geo, R.xres[z], t) <= 3) v -= 6;
      if (ty.role === 'scout') for (z = 0; z < R.enemies.length; z++) if (hdist(geo, R.enemies[z].i, t) <= 1) v -= 8;
      if (v > bv) { bv = v; best = t; }
    }
    if (best < 0) {
      if (!homeRadius) {
        if ((ty.role === 'scout' || ty.naval) && g.turn > 50 && R.mil + R.explorers + R.naval > R.cities.length * 2 + 1) { disband(g, u); return true; }
        aiSentry(g, p, u, R);
        return true;
      }
      return false;
    }
    R.xres.push(best);
    moveAlong(g, u, best);
    return true;
  }
  function aiSentry(g, p, u, R) {
    var geo = g.geo, best = null, bd = 1e9;
    for (var k = 0; k < R.cities.length; k++) { var d = hdist(geo, u.i, R.cities[k].i); if (d < bd) { bd = d; best = R.cities[k]; } }
    if (best && bd > 2) aiStepNear(g, u, best.i, 2);
    if (u.mp > 0) { u.fort = UNITS[u.t].civ ? 0 : 1; u.mp = 0; }
  }
  function aiBuy(g, p, R) {
    var P = g.players[p], dif = DIFF[P.d] || DIFF.normal;
    if (!dif.buy) {   // easy rivals only spend when the purse is overflowing
      if (P.gold > 300) { for (var e = 0; e < R.cities.length; e++) { var ce = R.cities[e], ec = buyCost(g, ce); if (ec > 0 && P.gold - ec >= 150) { buy(g, ce); break; } } }
      return;
    }
    for (var k = 0; k < R.cities.length; k++) {
      var c = R.cities[k];
      if (!c.q.length || R.threat[k] <= R.guard[k] * 0.4) continue;
      var it = ITEM[c.q[0]];
      if (it.kind === 'u' && !it.d.civ || c.q[0] === 'walls') { var cost = buyCost(g, c); if (cost && P.gold >= cost + 5) buy(g, c); }
    }
    for (var n = 0; n < 3 && P.gold > 120; n++) {   // spend a fat purse: the cheapest finishes first
      var bestC = null, bc = 1e9;
      for (k = 0; k < R.cities.length; k++) { var cc = R.cities[k], co = buyCost(g, cc); if (co > 0 && co < bc) { bc = co; bestC = cc; } }
      if (!bestC || P.gold - bc < 60) break;
      buy(g, bestC);
    }
  }

  // ================= saves =================
  function rle(arr) {
    var s = '', i = 0, n = arr.length;
    while (i < n) {
      var v = arr[i], j = i + 1;
      while (j < n && arr[j] === v) j++;
      s += String.fromCharCode(97 + v);
      if (j - i > 1) s += (j - i);
      i = j;
    }
    return s;
  }
  function unrle(s, out) {
    var k = 0, i = 0, L = s.length;
    while (i < L && k < out.length) {
      var v = s.charCodeAt(i++) - 97, num = 0, has = false;
      while (i < L) { var c = s.charCodeAt(i); if (c < 48 || c > 57) break; num = num * 10 + (c - 48); i++; has = true; }
      var cnt = has ? num : 1;
      for (var z = 0; z < cnt && k < out.length; z++) out[k++] = v;
    }
    return k;
  }
  function serialize(g) {
    var N = g.geo.N, tmp = new Uint8Array(N);
    var o = {
      v: VERSION, game: 'mossmarch', seed: g.seed, size: g.size, W: g.W, H: g.H, turn: g.turn, cur: g.cur, limit: g.limit,
      nextId: g.nextId, rs: g.rs, fair: g.fair, minD: g.minD, starts: g.starts,
      ter: rle(g.ter), riv: rle(g.riv), res: rle(g.res),
      players: [], units: [], cities: [], log: g.log.slice(-60), over: g.over
    };
    for (var p = 0; p < g.players.length; p++) {
      var P = g.players[p];
      for (var i = 0; i < N; i++) tmp[i] = (P.known[i] ? P.kown[i] + 2 : 0) + (P.vis[i] ? 8 : 0);
      var memo = [];
      for (var cid in P.memo) memo.push([+cid].concat(P.memo[cid]));
      o.players.push({ name: P.name, color: P.color, k: P.k, d: P.d, gold: P.gold, alive: P.alive, cap: P.cap, st: P.st, sc: P.sc,
        kn: rle(tmp), memo: memo, ai: P.ai });
    }
    for (var k = 0; k < g.units.length; k++) {
      var u = g.units[k];
      o.units.push([u.id, u.t, u.p, u.i, u.hp, u.mp, u.fort, (u.moved ? 1 : 0) | (u.acted ? 2 : 0) | (u.rest ? 4 : 0) | (u.skip ? 8 : 0), u.goal]);
    }
    for (k = 0; k < g.cities.length; k++) {
      var c = g.cities[k];
      o.cities.push({ id: c.id, name: c.name, p: c.p, i: c.i, pop: c.pop, food: c.food, prod: c.prod, hp: c.hp, b: Object.keys(c.b).filter(function (x) { return c.b[x]; }),
        q: c.q.slice(), tiles: c.tiles.slice(), work: c.work.slice(), cap: c.cap, focus: c.focus, t0: c.t0, o: c.o, hit: c.hit });
    }
    return JSON.parse(JSON.stringify(o));
  }
  function deserialize(o) {
    if (!o || typeof o !== 'object' || o.game !== 'mossmarch') throw new Error('Not a saved game');
    if ((o.v | 0) > VERSION) throw new Error('Saved by a newer version');
    var size = SIZES[o.size] ? o.size : 'M', geo = getGeo(o.W | 0, o.H | 0), N = geo.N;
    if (geo.W !== SIZES[size].W || geo.H !== SIZES[size].H) throw new Error('Bad map size');
    var g = {
      v: VERSION, seed: o.seed >>> 0, size: size, W: geo.W, H: geo.H, geo: geo,
      ter: new Uint8Array(N), riv: new Uint8Array(N), res: new Uint8Array(N),
      turn: o.turn | 0 || 1, cur: o.cur | 0, limit: o.limit | 0, players: [], units: [], cities: [], unitById: {}, cityById: {},
      nextId: o.nextId | 0 || 1, mil: new Int32Array(N), civ: new Int32Array(N), tc: new Int32Array(N), cityAt: new Int32Array(N),
      rs: o.rs >>> 0, log: Array.isArray(o.log) ? o.log.slice(-80) : [], over: o.over || null, ev: null,
      fair: o.fair, minD: o.minD, starts: Array.isArray(o.starts) ? o.starts.slice() : []
    };
    unrle(String(o.ter || ''), g.ter); unrle(String(o.riv || ''), g.riv); unrle(String(o.res || ''), g.res);
    for (var i = 0; i < N; i++) { if (g.ter[i] > T_DESERT) g.ter[i] = T_OCEAN; if (g.riv[i] > 6) g.riv[i] = 0; if (g.res[i] >= RES.length) g.res[i] = 0; }
    var tmp = new Uint8Array(N);
    var ps = Array.isArray(o.players) ? o.players.slice(0, 4) : [];
    if (ps.length < 1) throw new Error('No players');
    for (var p = 0; p < ps.length; p++) {
      var op = ps[p], P = newPlayer(g, p, op.k === 'cpu' ? 'cpu' : 'human', DIFF[op.d] ? op.d : 'normal');
      P.gold = Math.max(0, op.gold | 0); P.alive = op.alive ? 1 : 0; P.cap = op.cap | 0;
      if (op.st) for (var sk in P.st) P.st[sk] = Math.max(0, op.st[sk] | 0);
      P.sc = Array.isArray(op.sc) ? op.sc.map(function (x) { return Math.max(0, x | 0); }) : [];
      tmp.fill(0); unrle(String(op.kn || ''), tmp);
      var anyVis = false;
      for (i = 0; i < N; i++) { var v = tmp[i] & 7; if (v) { P.known[i] = 1; P.kown[i] = v - 2; } if (tmp[i] & 8) { P.vis[i] = 1; anyVis = true; } }
      P.visSaved = anyVis;
      if (Array.isArray(op.memo)) op.memo.forEach(function (m) { if (Array.isArray(m) && m.length >= 7) { P.memo[m[0]] = m.slice(1); if (m[1] >= 0 && m[1] < N) P.mc[m[1]] = m[0]; } });
      if (op.ai && typeof op.ai === 'object') {
        var a = op.ai;
        P.ai = { mode: ['peace', 'gather', 'march', 'siege'].indexOf(a.mode) >= 0 ? a.mode : 'peace', tgt: a.tgt | 0, tgtI: a.tgtI == null ? -1 : a.tgtI | 0,
          rally: a.rally == null ? -1 : a.rally | 0, army: Array.isArray(a.army) ? a.army.map(function (x) { return x | 0; }) : [], modeT: a.modeT | 0, cool: a.cool | 0,
          sites: a.sites && typeof a.sites === 'object' ? JSON.parse(JSON.stringify(a.sites)) : {},
          wait: a.wait && typeof a.wait === 'object' ? JSON.parse(JSON.stringify(a.wait)) : {}, noSite: a.noSite | 0,
          bad: a.bad && typeof a.bad === 'object' ? JSON.parse(JSON.stringify(a.bad)) : {} };
      }
      g.players.push(P);
    }
    (Array.isArray(o.cities) ? o.cities : []).forEach(function (oc) {
      var c = { id: oc.id | 0, name: String(oc.name || 'Hold'), p: clamp(oc.p | 0, 0, g.players.length - 1), i: clamp(oc.i | 0, 0, N - 1), pop: Math.max(1, oc.pop | 0),
        food: Math.max(0, oc.food | 0), prod: Math.max(0, oc.prod | 0), hp: clamp(oc.hp == null ? 100 : +oc.hp, 0, 100), b: {}, q: [], tiles: [], work: [],
        cap: oc.cap == null ? -1 : oc.cap | 0, focus: ['bal', 'food', 'prod', 'gold'].indexOf(oc.focus) >= 0 ? oc.focus : 'bal', t0: oc.t0 | 0, o: oc.o | 0, hit: oc.hit ? 1 : 0 };
      (oc.b || []).forEach(function (x) { if (B[x]) c.b[x] = 1; });
      (oc.q || []).forEach(function (x) { if (ITEM[x] && c.q.length < 5) c.q.push(x); });
      (oc.tiles || []).forEach(function (t) { t = t | 0; if (t >= 0 && t < N && !g.tc[t]) { g.tc[t] = c.id; c.tiles.push(t); } });
      if (Array.isArray(oc.work)) oc.work.forEach(function (t) { t = t | 0; if (g.tc[t] === c.id && t !== c.i && c.work.length < c.pop) c.work.push(t); });
      else c.work = null;
      g.cities.push(c); g.cityById[c.id] = c; g.cityAt[c.i] = c.id;
    });
    (Array.isArray(o.units) ? o.units : []).forEach(function (a) {
      if (!Array.isArray(a) || a.length < 9) return;
      var t = a[1] | 0;
      if (t < 0 || t >= UNITS.length) return;
      var u = { id: a[0] | 0, t: t, p: clamp(a[2] | 0, 0, g.players.length - 1), i: clamp(a[3] | 0, 0, N - 1), hp: clamp(+a[4] || 1, 1, 100), mp: clamp(a[5] | 0, 0, UNITS[t].m),
        fort: a[6] ? 1 : 0, moved: a[7] & 1 ? 1 : 0, acted: a[7] & 2 ? 1 : 0, rest: a[7] & 4 ? 1 : 0, skip: a[7] & 8 ? 1 : 0, goal: a[8] == null ? -1 : a[8] | 0 };
      var slot = UNITS[t].civ ? g.civ : g.mil;
      if (slot[u.i]) return;   // a corrupt double: drop it
      g.units.push(u); g.unitById[u.id] = u; slot[u.i] = u.id;
    });
    for (var k = 0; k < g.cities.length; k++) if (!g.cities[k].work) chooseWork(g, g.cities[k]);
    if (g.cur >= g.players.length) g.cur = 0;
    for (p = 0; p < g.players.length; p++) { if (!g.players[p].visSaved) updateVis(g, p); delete g.players[p].visSaved; }
    return g;
  }
  // Checks the invariants the tests (and a paranoid load) care about; returns a list of problems.
  function invariants(g) {
    var bad = [], N = g.geo.N, seenM = {}, seenC = {};
    g.units.forEach(function (u) {
      var ty = UNITS[u.t], tr = g.ter[u.i];
      if (u.i < 0 || u.i >= N) bad.push('unit off map ' + u.id);
      if (ty.naval) { if (!TER[tr].water && !(g.cityAt[u.i] && g.cityById[g.cityAt[u.i]].p === u.p)) bad.push('boat on land ' + u.id); }
      else if (TER[tr].water || tr === T_MOUNT) bad.push('unit on illegal tile ' + u.id + ' ' + TER[tr].id);
      if (u.hp <= 0 || u.hp > 100) bad.push('hp ' + u.id + ' ' + u.hp);
      if (u.mp < 0) bad.push('mp ' + u.id);
      var key = (ty.civ ? 'c' : 'm') + u.i, seen = ty.civ ? seenC : seenM;
      if (seen[key]) bad.push('two units in a slot at ' + u.i); seen[key] = 1;
      if ((ty.civ ? g.civ : g.mil)[u.i] !== u.id) bad.push('occupancy out of sync ' + u.id);
      var c = cityAt(g, u.i);
      if (c && c.p !== u.p) bad.push('unit inside an enemy city ' + u.id);
      if (!g.players[u.p].alive) bad.push('unit of a fallen realm ' + u.id);
    });
    g.cities.forEach(function (c) {
      if (c.pop < 1 || c.food < 0 || c.prod < 0 || c.hp < 0 || c.hp > 100) bad.push('city values ' + c.name);
      if (g.cityAt[c.i] !== c.id) bad.push('city index ' + c.name);
      if (!isLand(g.ter[c.i]) || g.ter[c.i] === T_MOUNT) bad.push('city on bad tile ' + c.name);
    });
    g.players.forEach(function (P, p) { if (P.gold < 0) bad.push('negative gold ' + p); });
    for (var i = 0; i < N; i++) {
      if (g.mil[i] && !g.unitById[g.mil[i]]) bad.push('ghost unit at ' + i);
      if (g.civ[i] && !g.unitById[g.civ[i]]) bad.push('ghost civ at ' + i);
    }
    return bad;
  }

  var E = {
    VERSION: VERSION, TER: TER, RES: RES, UNITS: UNITS, BLD: BLD, U: U, B: B, ITEM: ITEM, SIZES: SIZES, DIFF: DIFF, COLORS: COLORS,
    T: { OCEAN: T_OCEAN, COAST: T_COAST, PLAINS: T_PLAINS, GRASS: T_GRASS, FOREST: T_FOREST, HILLS: T_HILLS, MOUNT: T_MOUNT, DESERT: T_DESERT },
    WHY: WHY, ATK_WHY: ATK_WHY, CITY_MIN_DIST: CITY_MIN_DIST, FORT: FORT, SUPPORT: SUPPORT, BUY_RATE: BUY_RATE, SQ3: SQ3,
    mulberry: mulberry, rnd: rnd, seedOf: seedOf, seedCode: seedCode, codeSeed: codeSeed,
    getGeo: getGeo, aidx: aidx, hdist: hdist, rangeInto: rangeInto, ring: ring, line: line, losClear: losClear, center: center, pick: pick,
    genMap: genMap, siteValue: siteValue, newGame: newGame, spawn: spawn, removeUnit: removeUnit,
    unitAt: unitAt, civAt: civAt, cityAt: cityAt, ownerAt: ownerAt, citiesOf: citiesOf, unitsOf: unitsOf, isCoastal: isCoastal,
    updateVis: updateVis, updateAllVis: updateAllVis, fogAt: fogAt, sightOf: sightOf,
    findPath: findPath, pathArray: pathArray, reachable: reachable, flood: flood, moveAlong: moveAlong, runOrders: runOrders, zocAt: zocAt,
    tileYield: tileYield, cityYield: cityYield, chooseWork: chooseWork, growNeed: growNeed, claim: claim,
    foundCheck: foundCheck, found: found, itemCost: itemCost, canBuild: canBuild, buildOptions: buildOptions,
    queueAdd: queueAdd, queueRemove: queueRemove, queueMove: queueMove, buyCost: buyCost, buy: buy,
    cityStr: cityStr, upkeep: upkeep, income: income, score: score, scoreParts: scoreParts,
    attackCheck: attackCheck, combat: combat, preview: preview, attack: attack, captureCity: captureCity,
    startTurn: startTurn, endTurn: endTurn, cityFire: cityFire, checkWin: checkWin, forceWin: forceWin, leader: leader,
    needsOrders: needsOrders, fortify: fortify, skip: skip, disband: disband,
    aiTurn: aiTurn, runAI: runAI, aiSiteScore: aiSiteScore, warTurn: warTurn,
    serialize: serialize, deserialize: deserialize, invariants: invariants, rle: rle, unrle: unrle
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  if (typeof window !== 'undefined') window.__HexRealmsEngine = E;
})();
