/* Ringward — a top-down arena survival shooter for Cade.txt (widget id "arena").
 *
 * Survive escalating waves in one walled ring. Move, aim on its own axis, fire
 * (held or automatic), dash through danger (brief invulnerability, cooldown).
 * Eight original enemy kinds plus a Warden every fifth wave: the Nib chases,
 * Motes swarm, the Lamp keeps its distance and lobs shots, the Ram winds up and
 * charges, the Pod splits into Buds, the Slab soaks damage, the Moth circles and
 * darts, the Hive calls in Motes; the Warden rings, lunges, spirals and summons,
 * every attack telegraphed. Enemies arrive from the edges behind a warning
 * marker, never on top of you. A budget director scales count, mix and stats by
 * wave and difficulty (Easy, Normal, Hard). After each wave pick 1 of 3
 * upgrades from a pool of 24 with rarity (scrap from the gems you collect buys
 * rerolls). Quick kills build a combo multiplier.
 *
 * Meta: best runs per difficulty and lifetime stats follow the account through
 * Cade.syncedBlob('arena') (merged: best score wins, achievements and days are a
 * union, lifetime counters are kept per device and summed); a top-10 list per
 * difficulty stays on this device (Cade.store cade-arena-top). Achievements
 * unlock four extra starting loadouts. The daily challenge is the same seed and
 * the same two modifiers for everyone that day; finishing one logs
 * 'Wave N · score' to the Daily Hub (Cade.store cade-daily-log).
 *
 * ENGINE (DOM-free, unit-tested by arena.test.js): a fixed 60 Hz simulation,
 * deterministic from a seed — every random draw comes from one of five seeded
 * mulberry32 streams held in the state (director, spawn spots, combat, upgrade
 * offers per wave, AI), so the same seed and the same inputs give the same run.
 * All entities live in preallocated typed arrays (struct of arrays) with free
 * stacks; collisions use a uniform spatial hash (64-unit cells; enemies larger
 * than the grid padding go on a short "big" list checked directly). The step
 * allocates nothing; it reports what happened (shots, hits, kills…) as events
 * in a fixed ring for the renderer and the sound.
 *
 * UI: one canvas at devicePixelRatio, sprites pre-rendered per kind, tint and
 * theme from the app's CSS variables, drawn in batches; rendering interpolates
 * between steps. One rAF loop that stops whenever play stops (paused, picking,
 * hidden, minimized, blurred). Keyboard + mouse, floating twin sticks for touch
 * (pointer ids, left-handed swap, auto-aim), and the Gamepad API.
 * Synthesized Web Audio sound; no assets, works offline.
 */
(function () {
  'use strict';

  // =========================================================================
  // Engine — pure: no DOM, no Cade.
  // =========================================================================
  var Engine = (function () {
    var HZ = 60, DT = 1 / HZ, TAU = Math.PI * 2;
    var AW = 960, AH = 960;                 // the arena, in world units
    var CELL = 64, GW = AW / CELL, GH = AH / CELL, BIGR = 26;   // grid; enemies with r > BIGR go on the big list
    var EMAX = 320, BMAX = 640, QMAX = 640, GMAX = 640, MMAX = 48, EVMAX = 1024, PLAN_MAX = 240, PICK_MAX = 96;
    var PR = 12;                            // player radius
    var EDGE = 34;                          // spawn markers sit this far inside the wall
    var SAFE_SPAWN = 330, SAFE_NEAR = 140;  // a marker is placed this far from you; it moves if you stand on it

    // ---- random: mulberry32 streams in a Uint32Array (part of the state, so hashed and replayable) ----
    var R_DIR = 0, R_SP = 1, R_CB = 2, R_UP = 3, R_AI = 4, NR = 5;
    function rnd(S, k) {
      var R = S.rng, t = (R[k] + 0x6D2B79F5) >>> 0;
      R[k] = t;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function hashStr(s) {
      var h = 2166136261;
      for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
      return h >>> 0;
    }
    function mix32(a, b) {
      var h = (a ^ Math.imul(b + 0x9e3779b9 | 0, 0x85ebca6b)) >>> 0;
      h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
      return h >>> 0;
    }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

    // ---- difficulty ----
    var DIFFS = {
      easy:   { id: 'easy', name: 'Easy', budget: 0.7, hp: 0.8, spd: 0.9, fire: 1.35, shot: 0.85, score: 0.75, php: 8, gap: 1.25, cap: 0.8, inv: 1.1, warn: 1.3 },
      normal: { id: 'normal', name: 'Normal', budget: 1, hp: 1, spd: 1, fire: 1, shot: 1, score: 1, php: 6, gap: 1, cap: 1, inv: 0.95, warn: 1.05 },
      hard:   { id: 'hard', name: 'Hard', budget: 1.3, hp: 1.25, spd: 1.1, fire: 0.8, shot: 1.12, score: 1.5, php: 5, gap: 0.85, cap: 1.25, inv: 0.8, warn: 0.9 }
    };
    var DIFF_IDS = ['easy', 'normal', 'hard'];

    // ---- enemy kinds ----
    var T_NIB = 0, T_MOTE = 1, T_LAMP = 2, T_RAM = 3, T_POD = 4, T_BUD = 5, T_SLAB = 6, T_MOTH = 7, T_HIVE = 8, T_WARDEN = 9, NT = 10;
    var TYPES = [
      { key: 'nib', name: 'Nib', r: 11, hp: 20, spd: 118, acc: 560, score: 10, cost: 2, gems: 1, from: 1, col: 'purple', kb: 1, dmg: 1, desc: 'Runs straight at you.' },
      { key: 'mote', name: 'Mote', r: 7, hp: 7, spd: 158, acc: 720, score: 4, cost: 1, gems: 0.5, from: 1, col: 'pink', kb: 1.4, dmg: 1, desc: 'Weaves in, in swarms.' },
      { key: 'lamp', name: 'Lamp', r: 13, hp: 30, spd: 92, acc: 420, score: 20, cost: 4, gems: 2, from: 2, col: 'blue', kb: 0.8, dmg: 1, desc: 'Keeps its distance and lobs shots; glows before it fires.' },
      { key: 'ram', name: 'Ram', r: 14, hp: 42, spd: 86, acc: 400, score: 25, cost: 4, gems: 2, from: 3, col: 'amber', kb: 0.6, dmg: 1, desc: 'Winds up behind a warning lane, then charges.' },
      { key: 'pod', name: 'Pod', r: 18, hp: 46, spd: 66, acc: 280, score: 22, cost: 5, gems: 2, from: 4, col: 'green', kb: 0.5, dmg: 1, desc: 'Splits into three Buds.' },
      { key: 'bud', name: 'Bud', r: 9, hp: 12, spd: 142, acc: 640, score: 6, cost: 0, gems: 0.5, from: 99, col: 'green', kb: 1.2, dmg: 1, desc: 'What a Pod leaves.' },
      { key: 'slab', name: 'Slab', r: 24, hp: 160, spd: 52, acc: 200, score: 50, cost: 9, gems: 5, from: 7, col: 'neutral', kb: 0.15, dmg: 1, desc: 'Slow and very sturdy.' },
      { key: 'moth', name: 'Moth', r: 10, hp: 22, spd: 175, acc: 660, score: 18, cost: 3, gems: 1, from: 6, col: 'teal', kb: 1, dmg: 1, desc: 'Circles you, flickers, then darts in.' },
      { key: 'hive', name: 'Hive', r: 20, hp: 95, spd: 48, acc: 220, score: 45, cost: 8, gems: 4, from: 8, col: 'orange', kb: 0.3, dmg: 1, desc: 'Hangs back and pulses out Motes.' },
      { key: 'warden', name: 'Warden', r: 40, hp: 1250, spd: 72, acc: 260, score: 500, cost: 0, gems: 24, from: 99, col: 'red', kb: 0, dmg: 2, desc: 'Every fifth wave. Rings, lunges, spirals.' }
    ];
    var SPAWNABLE = [T_NIB, T_MOTE, T_LAMP, T_RAM, T_POD, T_SLAB, T_MOTH, T_HIVE];
    function typeWeight(t, w) {
      switch (t) {
        case T_NIB: return 10;
        case T_MOTE: return 7;
        case T_LAMP: return 3 + w * 0.25;
        case T_RAM: return 2.5 + w * 0.2;
        case T_POD: return 2 + w * 0.15;
        case T_MOTH: return 2.5 + w * 0.15;
        case T_SLAB: return 1 + w * 0.12;
        case T_HIVE: return 0.8 + w * 0.08;
      }
      return 0;
    }
    function groupRange(t, w) {
      switch (t) {
        case T_NIB: return [w > 2 ? 2 : 1, Math.min(5, 2 + (w >> 2))];
        case T_MOTE: return [4, Math.min(10, 6 + Math.floor(w / 5))];
        case T_LAMP: return [1, 1 + (w >= 8 ? 1 : 0) + (w >= 16 ? 1 : 0)];
        case T_RAM: return [1, w >= 9 ? 2 : 1];
        case T_POD: return [1, w >= 12 ? 2 : 1];
        case T_MOTH: return [2, w >= 12 ? 4 : 3];
        case T_SLAB: return [1, w >= 15 ? 2 : 1];
      }
      return [1, 1];
    }

    // ---- daily modifiers ----
    var MODS = [
      { id: 'glass', name: 'Glass Cannon', desc: '+40% damage, 2 less max HP' },
      { id: 'swarm', name: 'Swarm Day', desc: 'Motes come cheap: many more of them' },
      { id: 'heavy', name: 'Heavy Air', desc: 'Enemy shots are slower but bigger' },
      { id: 'brisk', name: 'Brisk', desc: 'Enemies 12% faster, +15% score' },
      { id: 'lucky', name: 'Lucky Draw', desc: 'Rare upgrades three times as likely' },
      { id: 'magnet', name: 'Lodestone', desc: 'Pickup reach doubled' },
      { id: 'tough', name: 'Thick Hides', desc: 'Enemies have 25% more HP, +20% score' },
      { id: 'rapid', name: 'Hair Trigger', desc: '+25% fire rate, dash recharges 30% slower' },
      { id: 'bounty', name: 'Bounty', desc: 'Health drops twice as often' }
    ];
    function modsObj(list) {
      var o = {};
      for (var i = 0; i < MODS.length; i++) o[MODS[i].id] = false;
      (list || []).forEach(function (id) { if (Object.prototype.hasOwnProperty.call(o, id)) o[id] = true; });
      return o;
    }

    // ---- upgrades ----
    var UPGRADES = [
      { id: 'rate', name: 'Quickdraw', ic: '»', rar: 1, max: 6, desc: '+14% fire rate' },
      { id: 'dmg', name: 'Heavy Rounds', ic: '◆', rar: 1, max: 6, desc: '+18% damage' },
      { id: 'pierce', name: 'Needle', ic: '⇥', rar: 2, max: 3, desc: 'Shots pass through one more enemy' },
      { id: 'spread', name: 'Fan', ic: '∴', rar: 3, max: 3, desc: '+1 shot per volley; each 10% weaker' },
      { id: 'ric', name: 'Ricochet', ic: '↯', rar: 2, max: 3, desc: 'Shots bounce off the wall once more' },
      { id: 'orbit', name: 'Satellite', ic: '◎', rar: 3, max: 4, desc: 'An orbiting shard: hits enemies, blocks shots' },
      { id: 'homing', name: 'Seeker', ic: '↝', rar: 3, max: 3, desc: 'Shots curve toward enemies' },
      { id: 'crit', name: 'Keen Eye', ic: '✦', rar: 1, max: 5, desc: '+8% critical chance' },
      { id: 'critx', name: 'Edge', ic: '✧', rar: 2, max: 3, desc: 'Criticals deal +50% more' },
      { id: 'mend', name: 'Mend', ic: '✚', rar: 2, max: 3, desc: 'Heal 1 every 30 kills (22, then 15)' },
      { id: 'hp', name: 'Vigor', ic: '♡', rar: 1, max: 5, desc: '+1 max HP and heal 1' },
      { id: 'speed', name: 'Stride', ic: '⇉', rar: 1, max: 4, desc: '+8% move speed' },
      { id: 'dash', name: 'Spring', ic: '↻', rar: 1, max: 4, desc: 'Dash recharges 15% faster' },
      { id: 'magnet', name: 'Lodestone', ic: '∪', rar: 1, max: 4, desc: '+50% pickup reach' },
      { id: 'big', name: 'Broadside', ic: '●', rar: 1, max: 4, desc: '+25% shot size, +6% damage' },
      { id: 'vel', name: 'Muzzle', ic: '→', rar: 1, max: 3, desc: '+15% shot speed and range' },
      { id: 'slip', name: 'Slipstream', ic: '≫', rar: 2, max: 3, desc: 'Dashing through enemies hurts them' },
      { id: 'aegis', name: 'Aegis', ic: '◈', rar: 3, max: 2, desc: 'A shield that takes one hit, renewed each wave' },
      { id: 'bloom', name: 'Bloom', ic: '⁂', rar: 3, max: 2, desc: 'Kills burst into shards' },
      { id: 'arc', name: 'Static', ic: 'ϟ', rar: 3, max: 2, desc: 'Criticals jump to a nearby enemy' },
      { id: 'grace', name: 'Afterglow', ic: '◌', rar: 2, max: 2, desc: 'Longer safety after a hit' },
      { id: 'combo', name: 'Momentum', ic: '×', rar: 2, max: 3, desc: 'Combo lasts 30% longer' },
      { id: 'greed', name: 'Prospector', ic: '◇', rar: 1, max: 3, desc: '+25% scrap and more drops' },
      { id: 'patch', name: 'Patch Kit', ic: '+', rar: 1, max: 99, desc: 'Heal 2 HP now' }
    ];
    var NUP = UPGRADES.length, UP = {};
    UPGRADES.forEach(function (u, i) { UP[u.id] = i; u.i = i; });
    var RARITY = [null, { id: 'common', name: 'Common', w: 62 }, { id: 'uncommon', name: 'Uncommon', w: 28 }, { id: 'rare', name: 'Rare', w: 10 }];

    // ---- starting loadouts (unlocked by achievements) ----
    var LOADOUTS = [
      { id: 'std', name: 'Standard', desc: 'A balanced kit.', ach: null, m: {} },
      { id: 'swift', name: 'Swift', desc: '+12% speed, dash recharges 25% faster, 1 less HP.', ach: 'boss', m: { speed: 1.12, dash: 0.75, hp: -1 } },
      { id: 'spray', name: 'Scatter', desc: 'Starts with a second shot per volley.', ach: 'k1000', m: { shots: 1 } },
      { id: 'guard', name: 'Bulwark', desc: '+2 HP and an orbiting shard; 8% slower.', ach: 'w10', m: { hp: 2, orbit: 1, speed: 0.92 } },
      { id: 'keen', name: 'Marksman', desc: 'Shots pierce one enemy, +10% crit; 12% slower fire.', ach: 'clean', m: { pierce: 1, crit: 0.1, rate: 0.88 } }
    ];
    var LO = {};
    LOADOUTS.forEach(function (l, i) { LO[l.id] = l; l.i = i; });

    // ---- achievements ----
    var ACHS = [
      { id: 'w1', name: 'First Light', desc: 'Clear wave 1' },
      { id: 'boss', name: 'Warden Down', desc: 'Defeat a Warden' },
      { id: 'k1000', name: 'Thousand', desc: '1,000 kills, all runs together' },
      { id: 'w10', name: 'Deep Ring', desc: 'Reach wave 10' },
      { id: 'clean', name: 'Untouched', desc: 'Clear wave 5 or later without a hit that wave' },
      { id: 'combo', name: 'In Rhythm', desc: 'Reach a ×3 multiplier' },
      { id: 'daily', name: 'Daily Ward', desc: 'Finish a daily challenge' },
      { id: 'hard5', name: 'Hard Line', desc: 'Clear wave 5 on Hard' },
      { id: 'build', name: 'Full Kit', desc: 'Hold 12 upgrades in one run' },
      { id: 'w20', name: 'Twenty', desc: 'Reach wave 20' }
    ];

    // ---- damage sources (run summary chart) ----
    var SRC_GUN = 0, SRC_CRIT = 1, SRC_ORBIT = 2, SRC_DASH = 3, SRC_BLOOM = 4, SRC_ARC = 5, NSRC = 6;
    var SOURCES = ['Shots', 'Criticals', 'Satellites', 'Slipstream', 'Bloom', 'Static'];

    // ---- phases, events ----
    var PH_INTRO = 0, PH_FIGHT = 1, PH_CLEAR = 2, PH_PICK = 3, PH_DEAD = 4;
    var EV = {
      SHOT: 1, HIT: 2, KILL: 3, HURT: 4, DASH: 5, GEM: 6, HEAL: 7, WARN: 8, SPAWN: 9, ESHOT: 10, TELE: 11, BOSS: 12,
      WAVE: 13, CLEAR: 14, BLOCK: 15, DEATH: 16, ARC: 17, PICK: 18, AEGIS: 19, SPLIT: 20, SUMMON: 21, REROLL: 22, BOUNCE: 23
    };

    // ---- stats from upgrades + loadout + modifiers ----
    function computeStats(up, loId, mods, diff) {
      var n = function (id) { return up[UP[id]] || 0; };
      var L = (LO[loId] || LO.std).m, M = mods || {}, D = DIFFS[diff] || DIFFS.normal;
      var shotsExtra = n('spread') + (L.shots || 0);
      var st = {
        rate: 5.5 * (1 + 0.14 * n('rate')) * (L.rate || 1) * (M.rapid ? 1.25 : 1),
        shots: 1 + shotsExtra,
        dmg: 10 * (1 + 0.18 * n('dmg')) * (1 + 0.06 * n('big')) * Math.pow(0.9, shotsExtra) * (M.glass ? 1.4 : 1),
        pierce: n('pierce') + (L.pierce || 0),
        bounce: n('ric'),
        orbit: n('orbit') + (L.orbit || 0),
        homing: 2.4 * n('homing'),
        crit: Math.min(0.6, 0.05 + 0.08 * n('crit') + (L.crit || 0)),
        critX: 2 + 0.5 * n('critx'),
        mendN: [0, 30, 22, 15][n('mend')] || 0,
        maxHp: Math.max(1, D.php + n('hp') + (L.hp || 0) - (M.glass ? 2 : 0)),
        speed: 250 * (1 + 0.08 * n('speed')) * (L.speed || 1),
        dashCd: 1.25 * Math.pow(0.85, n('dash')) * (L.dash || 1) * (M.rapid ? 1.3 : 1),
        magnet: 64 * (1 + 0.5 * n('magnet')) * (M.magnet ? 2 : 1),
        bR: 4 * (1 + 0.25 * n('big')),
        bV: 640 * (1 + 0.15 * n('vel')),
        bLife: 0.8 * (1 + 0.1 * n('vel')),
        slip: 28 * n('slip'),
        aegis: n('aegis'),
        bloom: n('bloom') ? 2 + 2 * n('bloom') : 0,
        arc: n('arc'),
        inv: D.inv + 0.35 * n('grace'),
        comboT: 1.8 * (1 + 0.3 * n('combo')),
        greed: 1 + 0.25 * n('greed')
      };
      st.spreadA = st.shots > 1 ? Math.min(0.9, 0.13 * (st.shots - 1)) : 0;
      st.range = st.bV * st.bLife;
      return st;
    }
    function comboMult(c) { return Math.min(4, 1 + 0.25 * Math.floor(c / 5)); }

    // ---- state ----
    function pool(n, f64Fields, extra) {
      var p = { n: n, hi: 0, nFree: n, free: new Int16Array(n), on: new Uint8Array(n) };
      for (var i = 0; i < n; i++) p.free[i] = n - 1 - i;    // pops 0, 1, 2…
      f64Fields.forEach(function (k) { p[k] = new Float64Array(n); });
      if (extra) extra(p);
      return p;
    }
    function palloc(p) {
      if (p.nFree <= 0) return -1;
      var i = p.free[--p.nFree];
      p.on[i] = 1;
      if (i >= p.hi) p.hi = i + 1;
      return i;
    }
    function pfree(p, i) { if (!p.on[i]) return; p.on[i] = 0; p.free[p.nFree++] = i; }
    function pshrink(p) { while (p.hi > 0 && !p.on[p.hi - 1]) p.hi--; }

    function newRun(o) {
      o = o || {};
      var diff = DIFFS[o.diff] ? o.diff : 'normal', lo = LO[o.loadout] ? o.loadout : 'std';
      var seed = (o.seed >>> 0) || 1, modList = (o.mods || []).filter(function (id) { return MODS.some(function (m) { return m.id === id; }); });
      var S = {
        seed: seed, diff: diff, D: DIFFS[diff], lo: lo, modList: modList, mods: modsObj(modList), daily: o.daily || '',
        rng: new Uint32Array(NR), tick: 0, time: 0, phase: PH_INTRO, phT: 1.6, wave: 1, over: false,
        // player
        px: AW / 2, py: AH / 2, ppx: AW / 2, ppy: AH / 2, pvx: 0, pvy: 0, hp: 0, inv: 0, hurtT: 0,
        dashT: 0, dashCd: 0, dashN: 0, ddx: 0, ddy: -1, aimX: 0, aimY: -1, fireCd: 0, aeg: 0, orbA: 0,
        up: new Uint8Array(NUP), st: null, picks: new Uint8Array(PICK_MAX), nPicks: 0,
        // score & stats
        score: 0, kills: 0, combo: 0, comboT: 0, bestCombo: 0, bestMult: 1, gems: 0, scrap: 0, scrapF: 0,
        rerolls: 0, rerollW: 0, mendK: 0, hitsTaken: 0, waveHit: false, cleanW: 0, bossKills: 0, healed: 0,
        dmgBy: new Float64Array(NSRC), killsBy: new Uint32Array(NT), lastBonus: 0,
        // director
        planT: new Uint8Array(PLAN_MAX), planN: new Uint8Array(PLAN_MAX), planLen: 0, planI: 0, dirT: 0,
        wvTotal: 1, wvDone: 0, budget: 0, uidN: 0, nAlive: 0, pend: 0,
        // markers
        mX: new Float64Array(MMAX), mY: new Float64Array(MMAX), mT: new Float64Array(MMAX), mT0: new Float64Array(MMAX),
        mTy: new Uint8Array(MMAX), mN: new Uint8Array(MMAX), mTr: new Uint8Array(MMAX), nMark: 0,
        // upgrade offers
        offers: new Int8Array(3), nOff: 0,
        boss: -1, bossU: 0,
        // events
        evT: new Uint8Array(EVMAX), evX: new Float32Array(EVMAX), evY: new Float32Array(EVMAX),
        evA: new Float32Array(EVMAX), evB: new Float32Array(EVMAX), nev: 0,
        // grid
        gHead: new Int16Array(GW * GH), gNext: new Int16Array(EMAX), big: new Int16Array(EMAX), nBig: 0,
        qa: new Int16Array(EMAX), qb: new Int16Array(EMAX), dead: new Int16Array(EMAX), nDead: 0
      };
      S.E = pool(EMAX, ['x', 'y', 'px', 'py', 'vx', 'vy', 'kx', 'ky', 'r', 'hp', 'max', 'spd', 'a', 'b', 'c', 'dx', 'dy', 'fl', 'w', 'ot'], function (p) {
        p.t = new Uint8Array(EMAX); p.st = new Uint8Array(EMAX); p.pat = new Uint8Array(EMAX); p.n = new Int16Array(EMAX);
        p.uid = new Int32Array(EMAX); p.own = new Int16Array(EMAX); p.ownU = new Int32Array(EMAX); p.kids = new Int16Array(EMAX);
        p.sum = new Uint8Array(EMAX); p.dsh = new Int32Array(EMAX);
      });
      S.B = pool(BMAX, ['x', 'y', 'px', 'py', 'vx', 'vy', 'r', 'd', 'l', 'l0'], function (p) {
        p.p = new Int16Array(BMAX); p.bo = new Int16Array(BMAX); p.f = new Uint8Array(BMAX); p.h1 = new Int32Array(BMAX); p.h2 = new Int32Array(BMAX);
        p.s = new Uint8Array(BMAX); p.tg = new Int16Array(BMAX); p.tgu = new Int32Array(BMAX); p.rt = new Uint8Array(BMAX);
      });
      S.Q = pool(QMAX, ['x', 'y', 'px', 'py', 'vx', 'vy', 'r', 'l']);
      S.G = pool(GMAX, ['x', 'y', 'px', 'py', 'vx', 'vy', 'l', 'v'], function (p) { p.k = new Uint8Array(GMAX); p.pull = new Uint8Array(GMAX); });
      for (var k = 0; k < NR; k++) S.rng[k] = mix32(seed, k + 1);
      S.st = computeStats(S.up, lo, S.mods, diff);
      S.hp = S.st.maxHp;
      S.aeg = S.st.aegis;
      planWave(S);
      return S;
    }

    function ev(S, t, x, y, a, b) {
      var n = S.nev;
      if (n >= EVMAX) return;
      S.evT[n] = t; S.evX[n] = x; S.evY[n] = y; S.evA[n] = a || 0; S.evB[n] = b || 0;
      S.nev = n + 1;
    }

    // ---- wave plan (the director's budget) ----
    function waveBudget(w, diff) { return Math.round((10 + 5.4 * w + 0.35 * w * w) * (DIFFS[diff] || DIFFS.normal).budget); }
    function waveCap(w, diff) { return Math.min(230, Math.round((24 + 7 * w) * (DIFFS[diff] || DIFFS.normal).cap)); }
    function waveGap(w, diff) { return Math.max(0.45, 2.4 - 0.07 * w) * (DIFFS[diff] || DIFFS.normal).gap; }
    function typeCost(t, mods) { return t === T_MOTE && mods && mods.swarm ? 0.5 : TYPES[t].cost; }
    // A plan is a list of groups [type, count]; deterministic from the director stream.
    function planWave(S) {
      var w = S.wave, budget = waveBudget(w, S.diff), boss = w % 5 === 0;
      S.planLen = 0; S.planI = 0; S.dirT = 0.4; S.wvTotal = 0; S.wvDone = 0; S.budget = budget;
      if (boss) {
        S.planT[0] = T_WARDEN; S.planN[0] = 1; S.planLen = 1;
        S.wvTotal += Math.max(12, Math.round(budget * 0.6));
        budget = Math.round(budget * 0.5);
      }
      var left = budget, guard = 0;
      while (left >= 0.5 && S.planLen < PLAN_MAX && guard++ < 2000) {
        var tot = 0, i, t;
        for (i = 0; i < SPAWNABLE.length; i++) { t = SPAWNABLE[i]; if (TYPES[t].from <= w && typeCost(t, S.mods) <= left) tot += typeWeight(t, w); }
        if (tot <= 0) break;
        var r = rnd(S, R_DIR) * tot;
        t = SPAWNABLE[0];
        for (i = 0; i < SPAWNABLE.length; i++) {
          var tt = SPAWNABLE[i];
          if (TYPES[tt].from > w || typeCost(tt, S.mods) > left) continue;
          r -= typeWeight(tt, w); t = tt;
          if (r < 0) break;
        }
        var c = typeCost(t, S.mods), g = groupRange(t, w), n = g[0] + Math.floor(rnd(S, R_DIR) * (g[1] - g[0] + 1));
        if (S.mods.swarm && t === T_MOTE) n = Math.min(14, n + 3);
        n = Math.min(n, Math.floor(left / c));
        if (n < 1) break;
        S.planT[S.planLen] = t; S.planN[S.planLen] = n; S.planLen++;
        left -= c * n;
        S.wvTotal += c * n;
      }
      if (S.wvTotal <= 0) S.wvTotal = 1;
    }
    // what a plan holds, for tests and the HUD
    function planSummary(S) {
      var out = { groups: S.planLen, enemies: 0, cost: 0, byType: {} };
      for (var i = 0; i < S.planLen; i++) {
        var t = S.planT[i], n = S.planN[i];
        out.enemies += n; out.cost += typeCost(t, S.mods) * n;
        out.byType[TYPES[t].key] = (out.byType[TYPES[t].key] || 0) + n;
      }
      return out;
    }

    // ---- spawning ----
    function perimeterPoint(S, u) {
      var L = AW - 2 * EDGE, s = u * 4 * L;
      if (s < L) return [EDGE + s, EDGE];
      s -= L; if (s < L) return [AW - EDGE, EDGE + s];
      s -= L; if (s < L) return [AW - EDGE - s, AH - EDGE];
      s -= L; return [EDGE, AH - EDGE - s];
    }
    function addMarker(S, t, n) {
      if (S.nMark >= MMAX) return false;
      var p = perimeterPoint(S, rnd(S, R_SP)), x = p[0], y = p[1];
      var dx = x - S.px, dy = y - S.py;
      if (dx * dx + dy * dy < SAFE_SPAWN * SAFE_SPAWN) { x = AW - x; y = AH - y; }
      if (t === T_WARDEN) {   // the Warden walks in from the far side, a little inside the wall
        x = S.px < AW / 2 ? AW - 150 : 150; y = S.py < AH / 2 ? AH - 150 : 150;
      }
      var k = S.nMark++, warn = (t === T_WARDEN ? 1.8 : 1.0) * S.D.warn;
      S.mX[k] = x; S.mY[k] = y; S.mT[k] = warn; S.mT0[k] = warn; S.mTy[k] = t; S.mN[k] = n; S.mTr[k] = 0;
      S.pend += n;
      ev(S, EV.WARN, x, y, t, n);
      return true;
    }
    function spawnEnemy(S, t, x, y, sum) {
      var E = S.E, i = palloc(E);
      if (i < 0) return -1;
      var T = TYPES[t], w = S.wave, D = S.D, M = S.mods;
      var hpM = D.hp * (1 + 0.085 * (w - 1) + 0.0035 * (w - 1) * (w - 1)) * (M.tough ? 1.25 : 1);
      var hp = T.hp * hpM;
      if (t === T_WARDEN) { var bn = Math.max(1, Math.floor(w / 5)); hp = T.hp * (1 + 0.6 * (bn - 1)) * D.hp * (M.tough ? 1.25 : 1); }
      E.t[i] = t; E.x[i] = E.px[i] = clamp(x, T.r, AW - T.r); E.y[i] = E.py[i] = clamp(y, T.r, AH - T.r);
      E.vx[i] = E.vy[i] = E.kx[i] = E.ky[i] = 0;
      E.r[i] = T.r; E.hp[i] = E.max[i] = hp;
      E.spd[i] = T.spd * D.spd * Math.min(1.3, 1 + 0.012 * (w - 1)) * (M.brisk ? 1.12 : 1);
      E.st[i] = 0; E.pat[i] = 255; E.n[i] = 0; E.fl[i] = 0; E.ot[i] = 0; E.dsh[i] = 0; E.kids[i] = 0; E.own[i] = -1; E.ownU[i] = 0;
      E.sum[i] = sum ? 1 : 0;
      E.c[i] = rnd(S, R_AI) < 0.5 ? -1 : 1;
      E.a[i] = t === T_LAMP ? 1.1 + rnd(S, R_AI) * 1.2 : t === T_RAM ? 0.6 + rnd(S, R_AI) : t === T_MOTH ? 1.8 + rnd(S, R_AI) * 1.6 : t === T_HIVE ? 1.6 : t === T_WARDEN ? 1.6 : 0;
      E.b[i] = t === T_MOTE ? rnd(S, R_AI) * TAU : 0;
      E.dx[i] = 0; E.dy[i] = 0;
      E.w[i] = 0;
      E.uid[i] = ++S.uidN;
      S.nAlive++;
      if (t === T_WARDEN) { S.boss = i; S.bossU = E.uid[i]; }
      return i;
    }
    function director(S) {
      S.dirT -= DT;
      var w = S.wave;
      if (S.planI < S.planLen) {
        var cap = waveCap(w, S.diff), live = S.nAlive + S.pend;
        if (live < 2 + Math.floor(w / 3) && S.dirT > 0.3) S.dirT = 0.3;
        if (S.dirT <= 0 && live + S.planN[S.planI] <= Math.max(cap, S.planN[S.planI])) {
          if (addMarker(S, S.planT[S.planI], S.planN[S.planI])) {
            S.planI++;
            S.dirT = waveGap(w, S.diff) * (0.75 + 0.5 * rnd(S, R_DIR));
          }
        }
      }
      // markers count down, then materialize (moving away if you stand on one)
      for (var k = 0; k < S.nMark; k++) {
        S.mT[k] -= DT;
        if (S.mT[k] > 0) continue;
        var mx = S.mX[k], my = S.mY[k], dx = S.px - mx, dy = S.py - my;
        if (dx * dx + dy * dy < SAFE_NEAR * SAFE_NEAR && S.mTr[k] < 3) {
          S.mX[k] = AW - mx; S.mY[k] = AH - my;
          if (Math.abs(S.mX[k] - mx) + Math.abs(S.mY[k] - my) < SAFE_NEAR) { S.mX[k] = mx < AW / 2 ? AW - EDGE : EDGE; }
          S.mT[k] = S.mT0[k] = 0.7; S.mTr[k]++;
          ev(S, EV.WARN, S.mX[k], S.mY[k], S.mTy[k], S.mN[k]);
          continue;
        }
        var t = S.mTy[k], n = S.mN[k], E = S.E, wt = typeCost(t, S.mods);
        for (var j = 0; j < n; j++) {
          var ang = rnd(S, R_SP) * TAU, rad = n > 1 ? 8 + rnd(S, R_SP) * (12 + 5 * n) : 0;
          var i = spawnEnemy(S, t, mx + Math.cos(ang) * rad, my + Math.sin(ang) * rad, false);
          if (i >= 0) E.w[i] = t === T_WARDEN ? Math.max(12, Math.round(S.budget * 0.6)) : wt;
          else S.wvDone += t === T_WARDEN ? Math.max(12, Math.round(S.budget * 0.6)) : wt;
        }
        S.pend -= n;
        ev(S, EV.SPAWN, mx, my, t, n);
        // remove marker k (swap with last)
        var L = --S.nMark;
        if (k !== L) {
          S.mX[k] = S.mX[L]; S.mY[k] = S.mY[L]; S.mT[k] = S.mT[L]; S.mT0[k] = S.mT0[L];
          S.mTy[k] = S.mTy[L]; S.mN[k] = S.mN[L]; S.mTr[k] = S.mTr[L];
        }
        k--;
      }
    }

    // ---- spatial hash ----
    function gridBuild(S) {
      var E = S.E, head = S.gHead, next = S.gNext, nb = 0;
      head.fill(-1);
      for (var i = 0; i < E.hi; i++) {
        if (!E.on[i]) continue;
        if (E.r[i] > BIGR) { if (nb < S.big.length) S.big[nb++] = i; continue; }
        var cx = (E.x[i] / CELL) | 0, cy = (E.y[i] / CELL) | 0;
        if (cx < 0) cx = 0; else if (cx >= GW) cx = GW - 1;
        if (cy < 0) cy = 0; else if (cy >= GH) cy = GH - 1;
        var c = cy * GW + cx;
        next[i] = head[c]; head[c] = i;
      }
      S.nBig = nb;
    }
    // Enemies whose circle overlaps the circle (x, y, rad) → indices in out; returns the count.
    function query(S, x, y, rad, out) {
      var E = S.E, head = S.gHead, next = S.gNext, n = 0, R = rad + BIGR;
      var c0 = Math.floor((x - R) / CELL), c1 = Math.floor((x + R) / CELL), r0 = Math.floor((y - R) / CELL), r1 = Math.floor((y + R) / CELL);
      if (c0 < 0) c0 = 0; if (r0 < 0) r0 = 0; if (c1 >= GW) c1 = GW - 1; if (r1 >= GH) r1 = GH - 1;
      for (var cy = r0; cy <= r1; cy++) {
        for (var cx = c0; cx <= c1; cx++) {
          for (var j = head[cy * GW + cx]; j !== -1; j = next[j]) {
            if (!E.on[j]) continue;
            var dx = E.x[j] - x, dy = E.y[j] - y, rr = rad + E.r[j];
            if (dx * dx + dy * dy < rr * rr) out[n++] = j;
          }
        }
      }
      for (var k = 0; k < S.nBig; k++) {
        var b = S.big[k];
        if (!E.on[b]) continue;
        var ex = E.x[b] - x, ey = E.y[b] - y, r2 = rad + E.r[b];
        if (ex * ex + ey * ey < r2 * r2) out[n++] = b;
      }
      return n;
    }
    function bruteQuery(S, x, y, rad) {
      var E = S.E, out = [];
      for (var j = 0; j < E.hi; j++) {
        if (!E.on[j]) continue;
        var dx = E.x[j] - x, dy = E.y[j] - y, rr = rad + E.r[j];
        if (dx * dx + dy * dy < rr * rr) out.push(j);
      }
      return out;
    }

    // ---- player ----
    var DASH_T = 0.17, DASH_V = 780;
    function nearestEnemy(S, x, y, maxD) {
      var E = S.E, best = -1, bd = maxD * maxD;
      for (var i = 0; i < E.hi; i++) {
        if (!E.on[i]) continue;
        var dx = E.x[i] - x, dy = E.y[i] - y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      }
      return best;
    }
    function updPlayer(S, inp) {
      var st = S.st;
      S.ppx = S.px; S.ppy = S.py;
      if (S.inv > 0) S.inv -= DT;
      if (S.hurtT > 0) S.hurtT -= DT;
      if (S.dashCd > 0) S.dashCd -= DT;
      var mx = +inp.mx || 0, my = +inp.my || 0, m = Math.sqrt(mx * mx + my * my);
      if (m > 1) { mx /= m; my /= m; m = 1; }
      // aim: explicit vector, else auto (nearest enemy, with a little lead), else keep
      var ax = +inp.ax || 0, ay = +inp.ay || 0, am = Math.sqrt(ax * ax + ay * ay);
      if (am > 0.2) { S.aimX = ax / am; S.aimY = ay / am; }
      else if (inp.auto) {
        var e = nearestEnemy(S, S.px, S.py, 620);
        if (e >= 0) {
          var E = S.E, tx = E.x[e] - S.px, ty = E.y[e] - S.py, lead = Math.sqrt(tx * tx + ty * ty) / st.bV * 0.6;
          tx += E.vx[e] * lead; ty += E.vy[e] * lead;
          var tm = Math.sqrt(tx * tx + ty * ty);
          if (tm > 1) { S.aimX = tx / tm; S.aimY = ty / tm; }
        }
      }
      // dash
      if (inp.dash && S.dashCd <= 0 && S.dashT <= 0) {
        var dx = mx, dy = my, dm = m;
        if (dm < 0.2) { dx = S.aimX; dy = S.aimY; dm = 1; }
        dx /= dm; dy /= dm;
        S.ddx = dx; S.ddy = dy; S.dashT = DASH_T; S.dashCd = st.dashCd; S.dashN++;
        S.inv = Math.max(S.inv, DASH_T + 0.08);
        S.pvx = dx * DASH_V; S.pvy = dy * DASH_V;
        ev(S, EV.DASH, S.px, S.py, Math.atan2(dy, dx), 0);
      }
      if (S.dashT > 0) {
        S.dashT -= DT;
        if (S.dashT <= 0) { S.pvx = S.ddx * st.speed; S.pvy = S.ddy * st.speed; }
      } else {
        var tvx = mx * st.speed, tvy = my * st.speed, acc = (m > 0.05 ? 2600 : 2200) * DT;
        var vx = tvx - S.pvx, vy = tvy - S.pvy, vd = Math.sqrt(vx * vx + vy * vy);
        if (vd > acc) { vx *= acc / vd; vy *= acc / vd; }
        S.pvx += vx; S.pvy += vy;
      }
      S.px += S.pvx * DT; S.py += S.pvy * DT;
      if (S.px < PR) { S.px = PR; if (S.pvx < 0) S.pvx = 0; } else if (S.px > AW - PR) { S.px = AW - PR; if (S.pvx > 0) S.pvx = 0; }
      if (S.py < PR) { S.py = PR; if (S.pvy < 0) S.pvy = 0; } else if (S.py > AH - PR) { S.py = AH - PR; if (S.pvy > 0) S.pvy = 0; }
      // fire
      if (S.fireCd > 0) S.fireCd -= DT;
      if (inp.fire && S.fireCd <= 0) {
        fireVolley(S);
        S.fireCd += 1 / st.rate;
        if (S.fireCd < 0) S.fireCd = 0;
      } else if (S.fireCd < 0) S.fireCd = 0;
      S.orbA += 3.1 * DT;
      if (S.orbA > TAU) S.orbA -= TAU;
    }
    function addBullet(S, x, y, vx, vy, r, d, life, pierce, bounce, flags, src) {
      var B = S.B, i = palloc(B);
      if (i < 0) return -1;
      B.x[i] = B.px[i] = x; B.y[i] = B.py[i] = y; B.vx[i] = vx; B.vy[i] = vy; B.r[i] = r; B.d[i] = d;
      B.l[i] = B.l0[i] = life; B.p[i] = pierce; B.bo[i] = bounce; B.f[i] = flags; B.h1[i] = 0; B.h2[i] = 0; B.s[i] = src;
      B.tg[i] = -1; B.tgu[i] = 0; B.rt[i] = i % 6;
      return i;
    }
    function fireVolley(S) {
      var st = S.st, n = st.shots, base = Math.atan2(S.aimY, S.aimX), a0 = base - st.spreadA / 2, da = n > 1 ? st.spreadA / (n - 1) : 0;
      var ox = S.px + S.aimX * (PR + 2), oy = S.py + S.aimY * (PR + 2);
      for (var k = 0; k < n; k++) {
        var a = n > 1 ? a0 + da * k : base, crit = rnd(S, R_CB) < st.crit;
        var d = st.dmg * (crit ? st.critX : 1), flags = (crit ? 1 : 0) | (st.homing > 0 ? 2 : 0);
        addBullet(S, ox, oy, Math.cos(a) * st.bV, Math.sin(a) * st.bV, st.bR * (crit ? 1.15 : 1), d, st.bLife, st.pierce, st.bounce, flags, crit ? SRC_CRIT : SRC_GUN);
      }
      ev(S, EV.SHOT, ox, oy, base, n);
    }
    function heal(S, n) {
      var before = S.hp;
      S.hp = Math.min(S.st.maxHp, S.hp + n);
      if (S.hp > before) { S.healed += S.hp - before; ev(S, EV.HEAL, S.px, S.py, S.hp - before, 0); }
    }
    function hurt(S, dmg, sx, sy) {
      if (S.inv > 0 || S.dashT > 0 || S.phase === PH_DEAD) return false;
      var dx = S.px - sx, dy = S.py - sy, d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (S.aeg > 0) {
        S.aeg--; S.inv = 0.6;
        ev(S, EV.AEGIS, S.px, S.py, S.aeg, 0);
        return true;
      }
      S.hp -= dmg; S.inv = S.st.inv; S.hurtT = 0.3;
      S.combo = 0; S.comboT = 0; S.hitsTaken++; S.waveHit = true;
      S.pvx += dx / d * 260; S.pvy += dy / d * 260;
      ev(S, EV.HURT, S.px, S.py, S.hp, dmg);
      if (S.hp <= 0) {
        S.hp = 0; S.phase = PH_DEAD; S.over = true;
        ev(S, EV.DEATH, S.px, S.py, S.wave, S.score);
      }
      return true;
    }

    // ---- enemies ----
    function steer(E, i, dvx, dvy, acc) {
      var ax = dvx - E.vx[i], ay = dvy - E.vy[i], d = Math.sqrt(ax * ax + ay * ay), m = acc * DT;
      if (d > m) { ax *= m / d; ay *= m / d; }
      E.vx[i] += ax; E.vy[i] += ay;
    }
    function eShot(S, x, y, ang, spd, r) {
      var Q = S.Q, i = palloc(Q);
      if (i < 0) return;
      var M = S.mods;
      spd *= S.D.shot * Math.min(1.25, 1 + 0.01 * (S.wave - 1)) * (M.heavy ? 0.75 : 1);
      r *= M.heavy ? 1.4 : 1;
      Q.x[i] = Q.px[i] = x; Q.y[i] = Q.py[i] = y; Q.vx[i] = Math.cos(ang) * spd; Q.vy[i] = Math.sin(ang) * spd; Q.r[i] = r; Q.l[i] = 6;
    }
    function fireScale(S) { return S.D.fire * Math.max(0.6, 1 - 0.018 * (S.wave - 1)); }
    function updEnemies(S) {
      var E = S.E, px = S.px, py = S.py;
      for (var i = 0; i < E.hi; i++) {
        if (!E.on[i]) continue;
        var t = E.t[i], T = TYPES[t];
        E.px[i] = E.x[i]; E.py[i] = E.y[i];
        if (E.fl[i] > 0) E.fl[i] -= DT;
        if (E.ot[i] > 0) E.ot[i] -= DT;
        var dx = px - E.x[i], dy = py - E.y[i], d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
        var spd = E.spd[i], acc = T.acc;
        switch (t) {
          case T_NIB: case T_BUD: case T_SLAB:
            steer(E, i, ux * spd, uy * spd, acc);
            break;
          case T_MOTE: {
            E.b[i] += DT * 5;
            var wv = Math.sin(E.b[i]) * 0.65 * E.c[i];
            steer(E, i, (ux - uy * wv) * spd, (uy + ux * wv) * spd, acc);
            break;
          }
          case T_POD: {
            E.b[i] += DT * 2;
            var pw = Math.sin(E.b[i]) * 0.35;
            steer(E, i, (ux - uy * pw) * spd, (uy + ux * pw) * spd, acc);
            break;
          }
          case T_LAMP: {
            var rad = d > 330 ? 1 : d < 210 ? -1 : 0, sx = -uy * E.c[i] * 0.6, sy = ux * E.c[i] * 0.6;
            steer(E, i, (ux * rad + sx) * spd, (uy * rad + sy) * spd, acc);
            if (E.x[i] < 60 || E.x[i] > AW - 60 || E.y[i] < 60 || E.y[i] > AH - 60) { if (rnd(S, R_AI) < 0.01) E.c[i] = -E.c[i]; }
            E.a[i] -= DT;
            if (E.a[i] <= 0) {
              if (d < 560) {
                var ang = Math.atan2(dy, dx), three = S.wave >= 10 || S.diff === 'hard' && S.wave >= 6;
                eShot(S, E.x[i] + ux * 14, E.y[i] + uy * 14, ang, 200, 5.5);
                if (three) { eShot(S, E.x[i] + ux * 14, E.y[i] + uy * 14, ang - 0.24, 200, 5.5); eShot(S, E.x[i] + ux * 14, E.y[i] + uy * 14, ang + 0.24, 200, 5.5); }
                ev(S, EV.ESHOT, E.x[i], E.y[i], t, 0);
              }
              E.a[i] = (2.3 + rnd(S, R_AI) * 0.9) * fireScale(S);
            }
            break;
          }
          case T_RAM: {
            var s = E.st[i];
            if (s === 0) {
              steer(E, i, ux * spd, uy * spd, acc);
              E.a[i] -= DT;
              if (d < 290 && E.a[i] <= 0) {
                E.st[i] = 1; E.b[i] = 0.85 * (S.diff === 'easy' ? 1.2 : 1); E.dx[i] = ux; E.dy[i] = uy;
                ev(S, EV.TELE, E.x[i], E.y[i], t, E.b[i]);
              }
            } else if (s === 1) {
              steer(E, i, 0, 0, 900);
              E.b[i] -= DT;
              if (E.b[i] <= 0) { E.st[i] = 2; E.b[i] = 0.55; E.vx[i] = E.dx[i] * 540 * S.D.spd; E.vy[i] = E.dy[i] * 540 * S.D.spd; }
            } else if (s === 2) {
              E.b[i] -= DT;
              var hitWall = E.x[i] <= E.r[i] + 1 || E.x[i] >= AW - E.r[i] - 1 || E.y[i] <= E.r[i] + 1 || E.y[i] >= AH - E.r[i] - 1;
              if (E.b[i] <= 0 || hitWall) { E.st[i] = 3; E.b[i] = 0.75; }
            } else {
              steer(E, i, 0, 0, 1400);
              E.b[i] -= DT;
              if (E.b[i] <= 0) { E.st[i] = 0; E.a[i] = 1.4 + rnd(S, R_AI); }
            }
            break;
          }
          case T_MOTH: {
            var ms = E.st[i], R = 165;
            if (ms === 0) {
              var tx = -uy * E.c[i], ty = ux * E.c[i], rc = clamp((d - R) / 60, -1, 1);
              steer(E, i, (tx * 0.85 + ux * rc) * spd, (ty * 0.85 + uy * rc) * spd, acc);
              E.a[i] -= DT;
              if (E.a[i] <= 0 && d < 300) { E.st[i] = 1; E.b[i] = 0.42; }
            } else if (ms === 1) {
              steer(E, i, 0, 0, 1200);
              E.b[i] -= DT;
              if (E.b[i] <= 0) { E.st[i] = 2; E.b[i] = 0.45; E.vx[i] = ux * 430 * S.D.spd; E.vy[i] = uy * 430 * S.D.spd; }
            } else {
              E.b[i] -= DT;
              if (E.b[i] <= 0) { E.st[i] = 0; E.a[i] = 2.4 + rnd(S, R_AI) * 1.6; }
            }
            break;
          }
          case T_HIVE: {
            // hover about 380 from you
            var want = d - 380, hx = ux * clamp(want / 80, -1, 1) - uy * E.c[i] * 0.3, hy = uy * clamp(want / 80, -1, 1) + ux * E.c[i] * 0.3;
            steer(E, i, hx * spd, hy * spd, acc);
            E.a[i] -= DT;
            E.st[i] = E.a[i] < 0.8 ? 1 : 0;
            if (E.a[i] <= 0) {
              var room = Math.min(3, 9 - E.kids[i], waveCap(S.wave, S.diff) + 12 - S.nAlive);
              for (var k = 0; k < room; k++) {
                var sa = TAU * k / 3 + rnd(S, R_AI), j = spawnEnemy(S, T_MOTE, E.x[i] + Math.cos(sa) * 28, E.y[i] + Math.sin(sa) * 28, true);
                if (j >= 0) { E.own[j] = i; E.ownU[j] = E.uid[i]; E.kids[i]++; E.vx[j] = Math.cos(sa) * 120; E.vy[j] = Math.sin(sa) * 120; }
              }
              if (room > 0) ev(S, EV.SUMMON, E.x[i], E.y[i], room, 0);
              E.a[i] = 4.6 * fireScale(S);
            }
            break;
          }
          case T_WARDEN:
            updWarden(S, i, dx, dy, d, ux, uy);
            break;
        }
        // integrate (velocity + decaying knockback), keep inside the wall
        E.x[i] += (E.vx[i] + E.kx[i]) * DT; E.y[i] += (E.vy[i] + E.ky[i]) * DT;
        E.kx[i] *= 0.86; E.ky[i] *= 0.86;
        var r = E.r[i];
        if (E.x[i] < r) { E.x[i] = r; if (E.vx[i] < 0) E.vx[i] = 0; } else if (E.x[i] > AW - r) { E.x[i] = AW - r; if (E.vx[i] > 0) E.vx[i] = 0; }
        if (E.y[i] < r) { E.y[i] = r; if (E.vy[i] < 0) E.vy[i] = 0; } else if (E.y[i] > AH - r) { E.y[i] = AH - r; if (E.vy[i] > 0) E.vy[i] = 0; }
      }
    }
    // Warden: idle → telegraph → attack → recover. States: 0 idle, 1 ring tele, 2 lunge tele, 3 lunge,
    // 4 spiral tele, 5 spiral, 6 summon tele, 7 recover. pat = last pattern (0 ring, 1 lunge, 2 spiral, 3 summon).
    var W_TELE = [0.9, 0.85, 0.6, 0.7];
    function updWarden(S, i, dx, dy, d, ux, uy) {
      var E = S.E, s = E.st[i], bn = Math.max(1, Math.floor(S.wave / 5)), spd = E.spd[i];
      if (s === 0) {
        var want = d - 240, k = clamp(want / 100, -1, 1);
        steer(E, i, (ux * k - uy * E.c[i] * 0.5) * spd, (uy * k + ux * E.c[i] * 0.5) * spd, 260);
        E.a[i] -= DT;
        if (E.a[i] <= 0) {
          var nPat = bn >= 3 ? 4 : bn >= 2 ? 3 : 2, p = Math.floor(rnd(S, R_AI) * nPat);
          if (p === E.pat[i]) p = (p + 1 + Math.floor(rnd(S, R_AI) * (nPat - 1))) % nPat;
          E.pat[i] = p; E.n[i] = 0;
          E.st[i] = p === 0 ? 1 : p === 1 ? 2 : p === 2 ? 4 : 6;
          E.b[i] = W_TELE[p] * (S.diff === 'easy' ? 1.2 : 1);
          E.dx[i] = ux; E.dy[i] = uy;
          ev(S, EV.TELE, E.x[i], E.y[i], T_WARDEN, p);
        }
        return;
      }
      if (s !== 3) steer(E, i, 0, 0, 900);
      E.b[i] -= DT;
      if (s === 1) {
        if (E.b[i] > 0) return;
        var nShots = 18 + 2 * bn, gap = Math.floor(rnd(S, R_AI) * nShots), off = E.n[i] * (Math.PI / nShots) + Math.atan2(dy, dx);
        for (var k2 = 0; k2 < nShots; k2++) {
          if (k2 === gap || k2 === (gap + 1) % nShots || k2 === (gap + 2) % nShots) continue;
          var a = off + TAU * k2 / nShots;
          eShot(S, E.x[i] + Math.cos(a) * 36, E.y[i] + Math.sin(a) * 36, a, 165, 6);
        }
        ev(S, EV.BOSS, E.x[i], E.y[i], 0, 0);
        E.n[i]++;
        if (E.n[i] < (bn >= 2 ? 2 : 1)) E.b[i] = 0.5; else { E.st[i] = 7; E.b[i] = 0.7; }
      } else if (s === 2) {
        if (E.b[i] > 0) return;
        E.st[i] = 3; E.b[i] = 0.8;
        E.vx[i] = E.dx[i] * 600; E.vy[i] = E.dy[i] * 600;
        ev(S, EV.BOSS, E.x[i], E.y[i], 1, 0);
      } else if (s === 3) {
        var r = E.r[i], wall = E.x[i] <= r + 1 || E.x[i] >= AW - r - 1 || E.y[i] <= r + 1 || E.y[i] >= AH - r - 1;
        if (E.b[i] <= 0 || wall) { E.st[i] = 7; E.b[i] = 0.8; E.vx[i] *= 0.2; E.vy[i] *= 0.2; }
      } else if (s === 4) {
        if (E.b[i] > 0) return;
        E.st[i] = 5; E.b[i] = 2.4; E.c[i] = Math.atan2(dy, dx); E.a[i] = 0;
        ev(S, EV.BOSS, E.x[i], E.y[i], 2, 0);
      } else if (s === 5) {
        E.a[i] -= DT;
        if (E.a[i] <= 0) {
          var arms = bn >= 3 ? 3 : 2;
          for (var m = 0; m < arms; m++) {
            var aa = E.c[i] + TAU * m / arms;
            eShot(S, E.x[i] + Math.cos(aa) * 36, E.y[i] + Math.sin(aa) * 36, aa, 150, 5.5);
          }
          E.c[i] += 0.23 * (E.pat[i] & 1 ? -1 : 1);
          E.a[i] += 0.1 * S.D.fire;
        }
        if (E.b[i] <= 0) { E.st[i] = 7; E.b[i] = 0.7; E.c[i] = rnd(S, R_AI) < 0.5 ? -1 : 1; }
      } else if (s === 6) {
        if (E.b[i] > 0) return;
        for (var q = 0; q < 4; q++) {
          var sa = TAU * q / 4 + 0.4, j = spawnEnemy(S, T_NIB, E.x[i] + Math.cos(sa) * 54, E.y[i] + Math.sin(sa) * 54, true);
          if (j >= 0) { E.vx[j] = Math.cos(sa) * 160; E.vy[j] = Math.sin(sa) * 160; }
        }
        ev(S, EV.SUMMON, E.x[i], E.y[i], 4, 1);
        E.st[i] = 7; E.b[i] = 0.6;
      } else if (E.b[i] <= 0) {   // recover → idle
        E.st[i] = 0; E.a[i] = Math.max(0.7, 1.7 - 0.15 * bn) * S.D.fire;
        if (E.c[i] !== -1 && E.c[i] !== 1) E.c[i] = 1;
      }
    }
    // separation: overlapping enemies push apart (heavier ones move less)
    function separate(S) {
      var E = S.E, buf = S.qa;
      for (var i = 0; i < E.hi; i++) {
        if (!E.on[i]) continue;
        var n = query(S, E.x[i], E.y[i], E.r[i], buf);
        for (var k = 0; k < n; k++) {
          var j = buf[k];
          if (j <= i) continue;
          var dx = E.x[j] - E.x[i], dy = E.y[j] - E.y[i], d2 = dx * dx + dy * dy, rr = E.r[i] + E.r[j];
          if (d2 >= rr * rr) continue;
          var d = Math.sqrt(d2);
          if (d < 1e-6) { dx = ((i * 7 + j * 3) % 5) - 2 || 1; dy = ((i * 3 + j * 7) % 5) - 2 || 1; d = Math.sqrt(dx * dx + dy * dy); }
          var ov = (rr - d) * 0.5, mi = E.t[i] === T_WARDEN ? 1e6 : E.r[i] * E.r[i], mj = E.t[j] === T_WARDEN ? 1e6 : E.r[j] * E.r[j];
          var wi = mj / (mi + mj), wj = mi / (mi + mj), nx = dx / d, ny = dy / d;
          E.x[i] -= nx * ov * wi * 2; E.y[i] -= ny * ov * wi * 2;
          E.x[j] += nx * ov * wj * 2; E.y[j] += ny * ov * wj * 2;
        }
      }
      for (var q = 0; q < E.hi; q++) {
        if (!E.on[q]) continue;
        var r = E.r[q];
        E.x[q] = clamp(E.x[q], r, AW - r); E.y[q] = clamp(E.y[q], r, AH - r);
      }
    }

    // ---- damage, kills, drops ----
    function dmgEnemy(S, i, dmg, src, crit, nx, ny) {
      var E = S.E;
      if (!E.on[i] || E.hp[i] <= 0) return false;
      var real = Math.min(dmg, E.hp[i]);
      E.hp[i] -= dmg;
      S.dmgBy[src] += real;
      E.fl[i] = 0.09;
      var kb = TYPES[E.t[i]].kb * (E.t[i] === T_RAM && E.st[i] === 2 ? 0 : 1);
      if (kb > 0 && (nx || ny)) { E.kx[i] += nx * 70 * kb; E.ky[i] += ny * 70 * kb; }
      ev(S, EV.HIT, E.x[i], E.y[i], real, (crit ? 1 : 0) + (src === SRC_ORBIT || src === SRC_DASH || src === SRC_ARC ? 2 : 0));
      if (E.hp[i] <= 0) { killEnemy(S, i, src); return true; }
      return false;
    }
    function dropGem(S, x, y, kind, v) {
      var G = S.G, i = palloc(G);
      if (i < 0) { if (kind === 2) heal(S, 1); else { S.gems += v; addScrap(S, v); } return; }
      var a = rnd(S, R_CB) * TAU, sp = 40 + rnd(S, R_CB) * 90;
      G.x[i] = G.px[i] = x; G.y[i] = G.py[i] = y; G.vx[i] = Math.cos(a) * sp; G.vy[i] = Math.sin(a) * sp;
      G.k[i] = kind; G.v[i] = v; G.l[i] = kind === 2 ? 14 : 18; G.pull[i] = 0;
    }
    function addScrap(S, v) {
      S.scrapF += v * S.st.greed;
      var whole = Math.floor(S.scrapF);
      S.scrap += whole; S.scrapF -= whole;
    }
    function killEnemy(S, i, src) {
      var E = S.E, t = E.t[i], T = TYPES[t], x = E.x[i], y = E.y[i];
      E.on[i] = 0; E.hp[i] = 0;
      S.dead[S.nDead++] = i;
      S.nAlive--;
      S.kills++; S.killsBy[t]++;
      S.combo++; S.comboT = S.st.comboT;
      if (S.combo > S.bestCombo) S.bestCombo = S.combo;
      var mult = comboMult(S.combo);
      if (mult > S.bestMult) S.bestMult = mult;
      var M = S.mods, sc = Math.round(T.score * mult * S.D.score * (M.brisk ? 1.15 : 1) * (M.tough ? 1.2 : 1) * (E.sum[i] ? 0.5 : 1));
      S.score += sc;
      S.wvDone += E.w[i];
      // drops
      if (!E.sum[i]) {
        var g = T.gems * S.st.greed, n = Math.floor(g) + (rnd(S, R_CB) < g - Math.floor(g) ? 1 : 0);
        if (n >= 6) { var big = Math.floor(n / 5); for (var b = 0; b < big; b++) dropGem(S, x, y, 1, 5); n -= big * 5; }
        for (var k = 0; k < n; k++) dropGem(S, x, y, 0, 1);
        var hc = (t === T_MOTE || t === T_BUD ? 0.008 : 0.022) * (M.bounty ? 2 : 1) * (S.hp <= 2 ? 1.6 : 1);
        if (t === T_WARDEN) { dropGem(S, x, y, 2, 1); dropGem(S, x, y, 2, 1); }
        else if (rnd(S, R_CB) < hc) dropGem(S, x, y, 2, 1);
      }
      // a summoned Mote frees a slot on its Hive
      var o = E.own[i];
      if (o >= 0 && E.on[o] && E.uid[o] === E.ownU[i] && E.kids[o] > 0) E.kids[o]--;
      if (t === T_POD) {
        var a0 = rnd(S, R_CB) * TAU;
        for (var q = 0; q < 3; q++) {
          var a = a0 + TAU * q / 3, j = spawnEnemy(S, T_BUD, x + Math.cos(a) * 12, y + Math.sin(a) * 12, false);
          if (j >= 0) { E.vx[j] = Math.cos(a) * 170; E.vy[j] = Math.sin(a) * 170; }
        }
        ev(S, EV.SPLIT, x, y, 3, 0);
      }
      if (t === T_WARDEN) { S.bossKills++; S.boss = -1; S.bossU = 0; }
      if (S.st.bloom && src !== SRC_BLOOM) {
        var bn = S.st.bloom, ba = rnd(S, R_CB) * TAU;
        for (var k2 = 0; k2 < bn; k2++) {
          var aa = ba + TAU * k2 / bn;
          addBullet(S, x, y, Math.cos(aa) * 420, Math.sin(aa) * 420, 3.5, S.st.dmg * 0.45, 0.32, 0, 0, 4, SRC_BLOOM);
        }
      }
      if (S.st.mendN) { S.mendK++; if (S.mendK >= S.st.mendN) { S.mendK = 0; heal(S, 1); } }
      ev(S, EV.KILL, x, y, t, sc);
    }
    // Static: a critical hit jumps on to the nearest other enemies (one hop per level), half damage each.
    function arc(S, from, dmg) {
      var E = S.E, buf = S.qb, n = query(S, E.x[from], E.y[from], 150, buf), hops = S.st.arc;
      var lx = E.x[from], ly = E.y[from], h1 = from, h2 = -1, done = 0;
      for (var h = 0; h < hops; h++) {
        var best = -1, bd = 1e12;
        for (var k = 0; k < n; k++) {
          var j = buf[k];
          if (j === from || j === h1 || j === h2 || !E.on[j]) continue;
          var dx = E.x[j] - lx, dy = E.y[j] - ly, d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = j; }
        }
        if (best < 0) break;
        var nx = E.x[best], ny = E.y[best];
        ev(S, EV.ARC, lx, ly, nx, ny);
        dmgEnemy(S, best, dmg * 0.5, SRC_ARC, false, 0, 0);
        h2 = h1; h1 = best; lx = nx; ly = ny; done++;
      }
      return done;
    }

    // ---- player shots ----
    function updBullets(S) {
      var B = S.B, E = S.E, buf = S.qa, st = S.st;
      for (var i = 0; i < B.hi; i++) {
        if (!B.on[i]) continue;
        B.px[i] = B.x[i]; B.py[i] = B.y[i];
        // homing: re-target every 6 ticks, turn toward the target
        if ((B.f[i] & 2) && st.homing > 0) {
          if (++B.rt[i] >= 6) {
            B.rt[i] = 0;
            var n0 = query(S, B.x[i], B.y[i], 220, S.qb), best = -1, bd = 1e12, vx0 = B.vx[i], vy0 = B.vy[i];
            for (var k0 = 0; k0 < n0; k0++) {
              var j0 = S.qb[k0], ex = E.x[j0] - B.x[i], ey = E.y[j0] - B.y[i];
              if (ex * vx0 + ey * vy0 < 0) continue;     // only ahead
              var dd = ex * ex + ey * ey;
              if (dd < bd) { bd = dd; best = j0; }
            }
            B.tg[i] = best; B.tgu[i] = best >= 0 ? E.uid[best] : 0;
          }
          var tg = B.tg[i];
          if (tg >= 0 && E.on[tg] && E.uid[tg] === B.tgu[i]) {
            var cur = Math.atan2(B.vy[i], B.vx[i]), want = Math.atan2(E.y[tg] - B.y[i], E.x[tg] - B.x[i]), da = want - cur;
            while (da > Math.PI) da -= TAU;
            while (da < -Math.PI) da += TAU;
            var turn = st.homing * DT;
            if (da > turn) da = turn; else if (da < -turn) da = -turn;
            var sp = Math.sqrt(B.vx[i] * B.vx[i] + B.vy[i] * B.vy[i]), na = cur + da;
            B.vx[i] = Math.cos(na) * sp; B.vy[i] = Math.sin(na) * sp;
          }
        }
        B.x[i] += B.vx[i] * DT; B.y[i] += B.vy[i] * DT; B.l[i] -= DT;
        var r = B.r[i], gone = B.l[i] <= 0;
        if (!gone && (B.x[i] < r || B.x[i] > AW - r || B.y[i] < r || B.y[i] > AH - r)) {
          if (B.bo[i] > 0) {
            B.bo[i]--;
            if (B.x[i] < r) { B.x[i] = 2 * r - B.x[i]; B.vx[i] = -B.vx[i]; } else if (B.x[i] > AW - r) { B.x[i] = 2 * (AW - r) - B.x[i]; B.vx[i] = -B.vx[i]; }
            if (B.y[i] < r) { B.y[i] = 2 * r - B.y[i]; B.vy[i] = -B.vy[i]; } else if (B.y[i] > AH - r) { B.y[i] = 2 * (AH - r) - B.y[i]; B.vy[i] = -B.vy[i]; }
            B.h1[i] = 0; B.h2[i] = 0; B.l[i] = Math.max(B.l[i], B.l0[i] * 0.6);
            ev(S, EV.BOUNCE, B.x[i], B.y[i], 0, 0);
          } else gone = true;
        }
        if (gone) { pfree(B, i); continue; }
        var n = query(S, B.x[i], B.y[i], r, buf);
        if (!n) continue;
        var sp2 = Math.sqrt(B.vx[i] * B.vx[i] + B.vy[i] * B.vy[i]) || 1, nx = B.vx[i] / sp2, ny = B.vy[i] / sp2;
        for (var k = 0; k < n; k++) {
          var j = buf[k];
          if (!E.on[j]) continue;
          var u = E.uid[j];
          if (u === B.h1[i] || u === B.h2[i]) continue;
          var crit = (B.f[i] & 1) === 1;
          dmgEnemy(S, j, B.d[i], B.s[i], crit, nx, ny);
          if (crit && st.arc && B.s[i] === SRC_CRIT) arc(S, j, B.d[i]);
          if (B.p[i] > 0) { B.p[i]--; B.h2[i] = B.h1[i]; B.h1[i] = u; }
          else { pfree(B, i); break; }
        }
      }
    }
    // ---- orbiting shards: hit enemies (0.25 s apart each), stop enemy shots ----
    function orbitPos(S, k, out) {
      var n = S.st.orbit, R = 46 + 4 * n, a = S.orbA + TAU * k / n;
      out[0] = S.px + Math.cos(a) * R; out[1] = S.py + Math.sin(a) * R;
    }
    var _op = [0, 0];
    function updOrbit(S) {
      var n = S.st.orbit;
      if (!n || S.phase === PH_DEAD) return;
      var E = S.E, buf = S.qa, Q = S.Q, dmg = 12 + 0.6 * S.st.dmg;
      for (var k = 0; k < n; k++) {
        orbitPos(S, k, _op);
        var ox = _op[0], oy = _op[1], m = query(S, ox, oy, 7, buf);
        for (var q = 0; q < m; q++) {
          var j = buf[q];
          if (!E.on[j] || E.ot[j] > 0) continue;
          E.ot[j] = 0.25;
          var dx = E.x[j] - S.px, dy = E.y[j] - S.py, d = Math.sqrt(dx * dx + dy * dy) || 1;
          dmgEnemy(S, j, dmg, SRC_ORBIT, false, dx / d, dy / d);
        }
        for (var b = 0; b < Q.hi; b++) {
          if (!Q.on[b]) continue;
          var ex = Q.x[b] - ox, ey = Q.y[b] - oy, rr = Q.r[b] + 8;
          if (ex * ex + ey * ey < rr * rr) { pfree(Q, b); ev(S, EV.BLOCK, ox, oy, 0, 0); }
        }
      }
    }
    // ---- Slipstream: a dash hurts each enemy it passes once ----
    function updDash(S) {
      if (S.dashT <= 0 || !S.st.slip) return;
      var E = S.E, buf = S.qa, n = query(S, S.px, S.py, PR + 8, buf);
      for (var k = 0; k < n; k++) {
        var j = buf[k];
        if (!E.on[j] || E.dsh[j] === S.dashN) continue;
        E.dsh[j] = S.dashN;
        dmgEnemy(S, j, S.st.slip * (1 + 0.04 * (S.wave - 1)), SRC_DASH, false, S.ddx, S.ddy);
      }
    }
    // ---- enemy shots ----
    function updEShots(S) {
      var Q = S.Q, px = S.px, py = S.py;
      for (var i = 0; i < Q.hi; i++) {
        if (!Q.on[i]) continue;
        Q.px[i] = Q.x[i]; Q.py[i] = Q.y[i];
        Q.x[i] += Q.vx[i] * DT; Q.y[i] += Q.vy[i] * DT; Q.l[i] -= DT;
        var r = Q.r[i];
        if (Q.l[i] <= 0 || Q.x[i] < -r || Q.x[i] > AW + r || Q.y[i] < -r || Q.y[i] > AH + r) { pfree(Q, i); continue; }
        var dx = Q.x[i] - px, dy = Q.y[i] - py, rr = r + PR - 3;
        if (dx * dx + dy * dy < rr * rr) {
          if (S.inv > 0 || S.dashT > 0) continue;   // passes through while you're safe
          hurt(S, 1, Q.x[i], Q.y[i]);
          pfree(Q, i);
        }
      }
    }
    function updContact(S) {
      if (S.phase === PH_DEAD) return;
      var E = S.E, buf = S.qa, n = query(S, S.px, S.py, PR - 2, buf);
      for (var k = 0; k < n; k++) {
        var j = buf[k];
        if (!E.on[j]) continue;
        var t = E.t[j], dmg = TYPES[t].dmg + (t === T_RAM && E.st[j] === 2 ? 1 : 0) + (t === T_WARDEN && E.st[j] === 3 ? 1 : 0);
        var dx = E.x[j] - S.px, dy = E.y[j] - S.py, d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (hurt(S, dmg, E.x[j], E.y[j]) && t !== T_WARDEN) { E.kx[j] += dx / d * 180; E.ky[j] += dy / d * 180; }
      }
    }
    // ---- gems ----
    function updGems(S) {
      var G = S.G, px = S.px, py = S.py, mag = S.phase === PH_CLEAR ? 1e9 : S.st.magnet, mag2 = mag * mag;
      for (var i = 0; i < G.hi; i++) {
        if (!G.on[i]) continue;
        G.px[i] = G.x[i]; G.py[i] = G.y[i];
        var dx = px - G.x[i], dy = py - G.y[i], d2 = dx * dx + dy * dy;
        if (d2 < mag2 || G.pull[i]) {
          G.pull[i] = 1;
          var d = Math.sqrt(d2) || 1, sp = Math.sqrt(G.vx[i] * G.vx[i] + G.vy[i] * G.vy[i]) + 1500 * DT;
          if (sp > 720) sp = 720;
          G.vx[i] = dx / d * sp; G.vy[i] = dy / d * sp;
        } else {
          G.vx[i] *= 0.9; G.vy[i] *= 0.9;
          G.l[i] -= DT;
          if (G.l[i] <= 0) { pfree(G, i); continue; }
        }
        G.x[i] = clamp(G.x[i] + G.vx[i] * DT, 4, AW - 4); G.y[i] = clamp(G.y[i] + G.vy[i] * DT, 4, AH - 4);
        dx = px - G.x[i]; dy = py - G.y[i];
        if (dx * dx + dy * dy < (PR + 9) * (PR + 9)) {
          if (G.k[i] === 2) {
            if (S.hp < S.st.maxHp) heal(S, 1);
            else { S.score += 25; ev(S, EV.GEM, G.x[i], G.y[i], 0, 2); }
          } else {
            var v = G.v[i];
            S.gems += v; addScrap(S, v);
            S.score += 2 * v;
            ev(S, EV.GEM, G.x[i], G.y[i], v, G.k[i]);
          }
          pfree(G, i);
        }
      }
    }

    // ---- waves & upgrades ----
    function enterClear(S) {
      S.phase = PH_CLEAR; S.phT = 2.0;
      var bonus = Math.round(50 * S.wave * S.D.score), clean = !S.waveHit;
      if (clean) { bonus += 25 * S.wave; if (S.wave >= 5) S.cleanW++; }
      S.score += bonus; S.lastBonus = bonus;
      var Q = S.Q;
      for (var i = 0; i < Q.hi; i++) if (Q.on[i]) { ev(S, EV.BLOCK, Q.x[i], Q.y[i], 1, 0); pfree(Q, i); }
      ev(S, EV.CLEAR, S.px, S.py, S.wave, bonus + (clean ? 0.5 : 0));
    }
    function offerWeight(S, u) {
      var U = UPGRADES[u];
      if (S.up[u] >= U.max) return 0;
      if (U.id === 'patch' && S.hp >= S.st.maxHp) return 0;
      var w = RARITY[U.rar].w;
      if (U.rar === 3) w = (w + Math.min(10, S.wave * 0.5)) * (S.mods.lucky ? 3 : 1);
      if (U.id === 'patch') w = S.hp <= S.st.maxHp / 2 ? 60 : 20;
      return w;
    }
    function makeOffers(S) {
      S.rng[R_UP] = mix32(S.seed ^ 0x5bd1e995, S.wave * 64 + S.rerollW);
      var taken = 0, n = 0;
      for (var k = 0; k < 3; k++) {
        var tot = 0, u;
        for (u = 0; u < NUP; u++) if (!(taken & (1 << u))) tot += offerWeight(S, u);
        if (tot <= 0) break;
        var r = rnd(S, R_UP) * tot, pick = -1;
        for (u = 0; u < NUP; u++) {
          if (taken & (1 << u)) continue;
          var w = offerWeight(S, u);
          if (w <= 0) continue;
          pick = u; r -= w;
          if (r < 0) break;
        }
        if (pick < 0) break;
        taken |= 1 << pick;
        S.offers[n++] = pick;
      }
      S.nOff = n;
    }
    function rerollCost(S) { return 12 + 8 * S.rerolls; }
    function enterPick(S) {
      // gems still loose are banked
      var G = S.G;
      for (var i = 0; i < G.hi; i++) if (G.on[i]) { if (G.k[i] !== 2) { S.gems += G.v[i]; addScrap(S, G.v[i]); S.score += 2 * G.v[i]; } pfree(G, i); }
      S.rerollW = 0;
      makeOffers(S);
      S.phase = PH_PICK;
      if (!S.nOff) nextWave(S);
    }
    function nextWave(S) {
      S.wave++; S.phase = PH_INTRO; S.phT = 1.4; S.waveHit = false;
      S.aeg = S.st.aegis;
      planWave(S);
    }
    function choose(S, k) {
      if (S.phase !== PH_PICK) return false;
      if (k === 3) {
        var c = rerollCost(S);
        if (S.scrap < c) return false;
        S.scrap -= c; S.rerolls++; S.rerollW++;
        makeOffers(S);
        ev(S, EV.REROLL, S.px, S.py, c, 0);
        return true;
      }
      if (k < 0 || k >= S.nOff) return false;
      var u = S.offers[k], U = UPGRADES[u];
      S.up[u]++;
      if (S.nPicks < PICK_MAX) S.picks[S.nPicks++] = u;
      var oldMax = S.st.maxHp;
      S.st = computeStats(S.up, S.lo, S.mods, S.diff);
      if (U.id === 'hp') heal(S, 1 + Math.max(0, S.st.maxHp - oldMax - 1));
      if (U.id === 'patch') heal(S, 2);
      if (S.hp > S.st.maxHp) S.hp = S.st.maxHp;
      ev(S, EV.PICK, S.px, S.py, u, 0);
      nextWave(S);
      return true;
    }
    function upgradesHeld(S) { var n = 0; for (var i = 0; i < NUP; i++) if (UPGRADES[i].id !== 'patch') n += S.up[i]; return n; }

    // ---- one step (1/60 s) ----
    function step(S, inp) {
      S.nev = 0;
      if (S.over) return S;
      S.tick++;
      if (S.phase === PH_PICK) {
        if (inp && inp.pick >= 0) choose(S, inp.pick | 0);
        return S;
      }
      S.time += DT;
      updPlayer(S, inp || NO_INPUT);
      if (S.phase === PH_INTRO) {
        S.phT -= DT;
        if (S.phT <= 0) { S.phase = PH_FIGHT; ev(S, EV.WAVE, S.px, S.py, S.wave, 0); }
      } else if (S.phase === PH_FIGHT) director(S);
      updEnemies(S);
      gridBuild(S);
      separate(S);
      updBullets(S);
      updOrbit(S);
      updDash(S);
      updEShots(S);
      updContact(S);
      updGems(S);
      if (S.comboT > 0) { S.comboT -= DT; if (S.comboT <= 0) { S.comboT = 0; S.combo = 0; } }
      for (var k = 0; k < S.nDead; k++) S.E.free[S.E.nFree++] = S.dead[k];   // killed this step: back on the free stack
      S.nDead = 0;
      pshrink(S.E); pshrink(S.B); pshrink(S.Q); pshrink(S.G);
      if (S.phase === PH_FIGHT) {
        if (S.planI >= S.planLen && S.nMark === 0 && S.nAlive === 0) enterClear(S);
      } else if (S.phase === PH_CLEAR) {
        S.phT -= DT;
        var loose = 0;
        for (var g = 0; g < S.G.hi; g++) if (S.G.on[g]) loose++;
        if (S.phT <= 0 && (loose === 0 || S.phT < -1.5)) enterPick(S);
      }
      return S;
    }
    var NO_INPUT = { mx: 0, my: 0, ax: 0, ay: 0, fire: false, dash: false, auto: false, pick: -1 };
    function newInput() { return { mx: 0, my: 0, ax: 0, ay: 0, fire: false, dash: false, auto: false, pick: -1 }; }
    function progress(S) {
      if (S.phase === PH_CLEAR || S.phase === PH_PICK) return 1;
      return clamp(S.wvDone / S.wvTotal, 0, 1);
    }
    function countOn(p) { var n = 0; for (var i = 0; i < p.hi; i++) if (p.on[i]) n++; return n; }

    // ---- state hash (FNV-1a over everything that matters) ----
    function stateHash(S) {
      var h = 2166136261;
      function mixI(v) { v = v | 0; for (var s = 0; s < 32; s += 8) { h ^= (v >>> s) & 255; h = Math.imul(h, 16777619); } }
      function mixF(v) { mixI(Math.round(v * 4096)); }
      mixI(S.tick); mixI(S.phase); mixI(S.wave); mixI(S.score); mixI(S.kills); mixI(S.hp); mixI(S.combo); mixI(S.scrap); mixI(S.nAlive);
      mixF(S.px); mixF(S.py); mixF(S.pvx); mixF(S.pvy); mixF(S.aimX); mixF(S.aimY); mixF(S.dashCd); mixF(S.fireCd);
      for (var r = 0; r < NR; r++) mixI(S.rng[r]);
      for (var u = 0; u < NUP; u++) mixI(S.up[u]);
      var E = S.E, B = S.B, Q = S.Q, G = S.G, i;
      for (i = 0; i < E.hi; i++) if (E.on[i]) { mixI(i); mixI(E.t[i]); mixI(E.st[i]); mixF(E.x[i]); mixF(E.y[i]); mixF(E.hp[i]); mixF(E.vx[i]); mixF(E.vy[i]); }
      for (i = 0; i < B.hi; i++) if (B.on[i]) { mixI(i); mixF(B.x[i]); mixF(B.y[i]); mixF(B.d[i]); }
      for (i = 0; i < Q.hi; i++) if (Q.on[i]) { mixI(i); mixF(Q.x[i]); mixF(Q.y[i]); }
      for (i = 0; i < G.hi; i++) if (G.on[i]) { mixI(i); mixF(G.x[i]); mixF(G.y[i]); mixI(G.k[i]); }
      for (i = 0; i < S.nMark; i++) { mixF(S.mX[i]); mixF(S.mY[i]); mixI(S.mN[i]); }
      return h >>> 0;
    }

    // ---- a simple bot (tests: does the difficulty curve make sense?) ----
    var BOT_PRI = ['hp', 'patch', 'aegis', 'dmg', 'rate', 'spread', 'orbit', 'pierce', 'crit', 'mend', 'speed', 'homing', 'big', 'dash', 'grace', 'ric', 'critx', 'bloom', 'arc', 'vel', 'magnet', 'slip', 'combo', 'greed'];
    function botInput(S, inp) {
      inp.fire = true; inp.auto = true; inp.ax = 0; inp.ay = 0; inp.dash = false; inp.pick = -1;
      if (S.phase === PH_PICK) {
        var best = 0, bp = 99;
        for (var k = 0; k < S.nOff; k++) {
          var id = UPGRADES[S.offers[k]].id, p = BOT_PRI.indexOf(id);
          if (id === 'patch' && S.hp > S.st.maxHp - 2) p = 50;
          if (id === 'hp' && S.hp >= S.st.maxHp) p = 8;
          if (p < bp) { bp = p; best = k; }
        }
        inp.pick = best;
        return inp;
      }
      var E = S.E, Q = S.Q, px = S.px, py = S.py, fx = 0, fy = 0, danger = false, i, dx, dy, d2, d;
      for (i = 0; i < E.hi; i++) {
        if (!E.on[i]) continue;
        dx = px - E.x[i]; dy = py - E.y[i]; d2 = dx * dx + dy * dy;
        var rr = E.r[i] + 150;
        if (d2 > rr * rr * 4) continue;
        d = Math.sqrt(d2) || 1;
        var w = (E.r[i] + 70) * (E.r[i] + 70) / (d2 + 1);
        if (E.t[i] === T_RAM && E.st[i] >= 1 && E.st[i] <= 2 || E.t[i] === T_WARDEN && (E.st[i] === 2 || E.st[i] === 3)) {
          // sidestep the lane
          var lx = -E.dy[i], ly = E.dx[i], side = dx * lx + dy * ly >= 0 ? 1 : -1;
          fx += lx * side * 3; fy += ly * side * 3;
        }
        fx += dx / d * w; fy += dy / d * w;
        if (d < E.r[i] + PR + 26) danger = true;
      }
      for (i = 0; i < Q.hi; i++) {
        if (!Q.on[i]) continue;
        dx = px - Q.x[i]; dy = py - Q.y[i]; d2 = dx * dx + dy * dy;
        if (d2 > 170 * 170) continue;
        var vx = Q.vx[i], vy = Q.vy[i], along = dx * vx + dy * vy;
        if (along <= 0) continue;
        var v2 = vx * vx + vy * vy, tt = along / v2, cx = Q.x[i] + vx * tt - px, cy = Q.y[i] + vy * tt - py, miss = Math.sqrt(cx * cx + cy * cy);
        if (miss < Q.r[i] + PR + 10) {
          var nx = -cx, ny = -cy, nm = Math.sqrt(nx * nx + ny * ny);
          if (nm < 1e-3) { nx = -vy; ny = vx; nm = Math.sqrt(v2); }
          fx += nx / nm * 2.2; fy += ny / nm * 2.2;
          if (tt < 0.22) danger = true;
        }
      }
      fx += (AW / 2 - px) * 0.0025; fy += (AH / 2 - py) * 0.0025;
      // keep moving: a slow circle around the middle
      var ox = px - AW / 2, oy = py - AH / 2, om = Math.sqrt(ox * ox + oy * oy) || 1;
      fx += -oy / om * 0.35; fy += ox / om * 0.35;
      var fm = Math.sqrt(fx * fx + fy * fy);
      inp.mx = fm > 0.05 ? fx / fm : 0; inp.my = fm > 0.05 ? fy / fm : 0;
      if (danger && S.dashCd <= 0) inp.dash = true;
      return inp;
    }

    // ---- daily challenge ----
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
    function dailySeed(key) { return mix32(hashStr('ringward-daily:' + key), 0x2545F491) || 1; }
    function dailyMods(key) {
      var S = { rng: new Uint32Array(1) };
      S.rng[0] = mix32(dailySeed(key), 77);
      var a = Math.floor(rnd(S, 0) * MODS.length), b = Math.floor(rnd(S, 0) * (MODS.length - 1));
      if (b >= a) b++;
      return [MODS[a].id, MODS[b].id];
    }
    function dailyRun(key) { return newRun({ seed: dailySeed(key), diff: 'normal', loadout: 'std', mods: dailyMods(key), daily: key }); }

    // ---- meta (synced): { v, best: {diff: rec}, daily: {day: {s, w}}, ach: {id: secs}, life: {dev: counters} } ----
    var LIFE_KEYS = ['runs', 'kills', 'time', 'waves', 'bosses', 'gems', 'deaths', 'daily', 'picks'];
    var DAILY_KEEP = 120;
    function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function num(v) { v = +v; return isFinite(v) && v > 0 ? v : 0; }
    function normRec(r) {
      if (!isObj(r)) return null;
      var o = { s: Math.round(num(r.s)), w: Math.round(num(r.w)), k: Math.round(num(r.k)), t: Math.round(num(r.t)), at: Math.round(num(r.at)) };
      if (typeof r.lo === 'string' && LO[r.lo]) o.lo = r.lo;
      return o.s > 0 || o.w > 0 ? o : null;
    }
    function betterRec(a, b) {
      if (!a) return b; if (!b) return a;
      if (a.s !== b.s) return a.s > b.s ? a : b;
      if (a.w !== b.w) return a.w > b.w ? a : b;
      return (a.at || 0) <= (b.at || 0) ? a : b;
    }
    var DAY_RE = /^\d{4}-\d{2}-\d{2}$/, DEV_RE = /^[a-z0-9]{4,16}$/;
    function normMeta(o) {
      var m = { v: 1, best: {}, daily: {}, ach: {}, life: {} };
      if (!isObj(o)) return m;
      if (isObj(o.best)) DIFF_IDS.forEach(function (d) { var r = normRec(o.best[d]); if (r) m.best[d] = r; });
      if (isObj(o.daily)) {
        var days = Object.keys(o.daily).filter(function (k) { return DAY_RE.test(k); }).sort();
        days.slice(-DAILY_KEEP).forEach(function (k) { var r = o.daily[k]; if (isObj(r) && (num(r.s) || num(r.w))) m.daily[k] = { s: Math.round(num(r.s)), w: Math.round(num(r.w)) }; });
      }
      if (isObj(o.ach)) ACHS.forEach(function (a) { var v = o.ach[a.id]; if (v === true || num(v)) m.ach[a.id] = num(v) || 1; });
      if (isObj(o.life)) Object.keys(o.life).forEach(function (dev) {
        if (!DEV_RE.test(dev) || !isObj(o.life[dev])) return;
        var L = {};
        LIFE_KEYS.forEach(function (k) { L[k] = Math.round(num(o.life[dev][k])); });
        m.life[dev] = L;
      });
      return m;
    }
    // Merge two copies: best score per difficulty, best score per day, union of achievements (earliest
    // time), per-device lifetime counters by max (each device only ever grows its own).
    function mergeMeta(a, b) {
      a = normMeta(a); b = normMeta(b);
      var m = { v: 1, best: {}, daily: {}, ach: {}, life: {} };
      DIFF_IDS.forEach(function (d) { var r = betterRec(a.best[d] || null, b.best[d] || null); if (r) m.best[d] = r; });
      var days = {};
      Object.keys(a.daily).concat(Object.keys(b.daily)).forEach(function (k) { days[k] = 1; });
      Object.keys(days).sort().slice(-DAILY_KEEP).forEach(function (k) {
        var x = a.daily[k], y = b.daily[k];
        m.daily[k] = !x ? y : !y ? x : (x.s !== y.s ? (x.s > y.s ? x : y) : (x.w >= y.w ? x : y));
        m.daily[k] = { s: m.daily[k].s, w: m.daily[k].w };
      });
      ACHS.forEach(function (ac) {
        var x = a.ach[ac.id], y = b.ach[ac.id];
        if (x || y) m.ach[ac.id] = x && y ? Math.min(x, y) : (x || y);
      });
      var devs = {};
      Object.keys(a.life).concat(Object.keys(b.life)).forEach(function (k) { devs[k] = 1; });
      Object.keys(devs).sort().forEach(function (dev) {
        var x = a.life[dev] || {}, y = b.life[dev] || {}, L = {};
        LIFE_KEYS.forEach(function (k) { L[k] = Math.max(x[k] || 0, y[k] || 0); });
        m.life[dev] = L;
      });
      return m;
    }
    function sameMeta(a, b) { return JSON.stringify(normMeta(a)) === JSON.stringify(normMeta(b)); }
    function lifeTotals(meta) {
      var t = {};
      LIFE_KEYS.forEach(function (k) { t[k] = 0; });
      var life = (meta && meta.life) || {};
      Object.keys(life).forEach(function (dev) { LIFE_KEYS.forEach(function (k) { t[k] += life[dev][k] || 0; }); });
      return t;
    }
    // The record of a finished run (from the state).
    function runRecord(S, at) {
      var held = [];
      for (var i = 0; i < NUP; i++) if (S.up[i]) held.push([UPGRADES[i].id, S.up[i]]);
      return {
        s: S.score, w: S.wave, cleared: S.wave - (S.phase === PH_DEAD || S.over ? 1 : 0), k: S.kills, t: Math.round(S.time), at: at || 0,
        lo: S.lo, diff: S.diff, daily: S.daily || '', bosses: S.bossKills, gems: S.gems, mult: S.bestMult, combo: S.bestCombo,
        clean: S.cleanW, held: held, nHeld: upgradesHeld(S), picks: S.nPicks,
        dmg: Array.prototype.slice.call(S.dmgBy).map(function (v) { return Math.round(v); })
      };
    }
    // Fold a finished run into the meta (returns a new object).
    function recordRun(meta, dev, run) {
      var m = normMeta(meta);
      var rec = normRec({ s: run.s, w: run.w, k: run.k, t: run.t, at: run.at, lo: run.lo });
      if (rec && !run.daily) m.best[run.diff] = betterRec(m.best[run.diff] || null, rec);
      if (run.daily && DAY_RE.test(run.daily)) {
        var cur = m.daily[run.daily];
        if (!cur || run.s > cur.s || run.s === cur.s && run.w > cur.w) m.daily[run.daily] = { s: run.s, w: run.w };
      }
      if (DEV_RE.test(dev)) {
        var L = m.life[dev] || {};
        LIFE_KEYS.forEach(function (k) { L[k] = L[k] || 0; });
        L.runs++; L.kills += run.k; L.time += run.t; L.waves += run.cleared; L.bosses += run.bosses; L.gems += run.gems;
        L.deaths += 1; L.daily += run.daily ? 1 : 0; L.picks += run.picks;
        m.life[dev] = L;
      }
      return m;
    }
    // Achievements newly earned by a run (or a run in progress) given the lifetime totals.
    function newAchievements(meta, run, totals) {
      var have = (meta && meta.ach) || {}, out = [];
      var test = {
        w1: run.cleared >= 1, boss: run.bosses >= 1, k1000: (totals.kills || 0) >= 1000, w10: run.w >= 10,
        clean: run.clean >= 1, combo: run.mult >= 3, daily: !!run.daily && !!run.finished, hard5: run.diff === 'hard' && run.cleared >= 5,
        build: run.nHeld >= 12, w20: run.w >= 20
      };
      ACHS.forEach(function (a) { if (!have[a.id] && test[a.id]) out.push(a.id); });
      return out;
    }
    function loadoutUnlocked(meta, id) { var l = LO[id]; return !!l && (!l.ach || !!(meta && meta.ach && meta.ach[l.ach])); }
    // device top-10 list for one difficulty: [{s, w, k, t, at, lo}] → { list, rank } (rank 0 = didn't place)
    function addTop(list, e) {
      var out = (Array.isArray(list) ? list : []).map(normRec).filter(Boolean), r = normRec(e);
      if (!r) return { list: out, rank: 0 };
      out.push(r);
      out.sort(function (a, b) { return b.s - a.s || b.w - a.w || a.at - b.at; });
      out = out.slice(0, 10);
      return { list: out, rank: out.indexOf(r) + 1 };
    }

    return {
      HZ: HZ, DT: DT, AW: AW, AH: AH, PR: PR, CELL: CELL, EMAX: EMAX, BMAX: BMAX, QMAX: QMAX, GMAX: GMAX,
      DIFFS: DIFFS, DIFF_IDS: DIFF_IDS, TYPES: TYPES, T: { NIB: T_NIB, MOTE: T_MOTE, LAMP: T_LAMP, RAM: T_RAM, POD: T_POD, BUD: T_BUD, SLAB: T_SLAB, MOTH: T_MOTH, HIVE: T_HIVE, WARDEN: T_WARDEN, N: NT },
      UPGRADES: UPGRADES, UP: UP, RARITY: RARITY, LOADOUTS: LOADOUTS, ACHS: ACHS, MODS: MODS, SOURCES: SOURCES,
      PH: { INTRO: PH_INTRO, FIGHT: PH_FIGHT, CLEAR: PH_CLEAR, PICK: PH_PICK, DEAD: PH_DEAD }, EV: EV, LIFE_KEYS: LIFE_KEYS,
      newRun: newRun, newInput: newInput, step: step, choose: choose, computeStats: computeStats, comboMult: comboMult,
      waveBudget: waveBudget, waveCap: waveCap, waveGap: waveGap, planWave: planWave, planSummary: planSummary, typeCost: typeCost,
      spawnEnemy: spawnEnemy, addBullet: addBullet, gridBuild: gridBuild, query: query, bruteQuery: bruteQuery,
      progress: progress, countOn: countOn, rerollCost: rerollCost, upgradesHeld: upgradesHeld, orbitPos: orbitPos,
      stateHash: stateHash, botInput: botInput, rnd: rnd, hashStr: hashStr, mix32: mix32,
      dayKey: dayKey, dailySeed: dailySeed, dailyMods: dailyMods, dailyRun: dailyRun,
      normMeta: normMeta, mergeMeta: mergeMeta, sameMeta: sameMeta, lifeTotals: lifeTotals, runRecord: runRecord, recordRun: recordRun,
      newAchievements: newAchievements, loadoutUnlocked: loadoutUnlocked, addTop: addTop
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  if (typeof window === 'undefined' || !window.Cade) return;

  /*__UI__*/
})();
