/* Ringward — a top-down arena survival shooter for Cade.txt (widget id "arena").
 *
 * Survive escalating waves on a large seeded map. Move, aim on its own axis,
 * fire (held or automatic), dash through danger (brief invulnerability,
 * recharging charges). Each run is on one of five maps drawn from its seed
 * (Open Field, Ruins, Canyon, Marsh, Thicket; 2400–3200 units a side): solid
 * rocks, walls and trees block you, enemies and shots (Ricochet bounces off
 * them); zones trade off — mud slows everyone, tall grass slows you a little
 * but hides you from shooters at range, embers burn enemies and you if you
 * linger. The start is always clear. Eleven original enemy kinds plus a Warden
 * every fifth wave: the Nib chases, Motes weave, Gnats come in clouds of
 * dozens, the Lamp keeps its distance and lobs shots, the Ram winds up and
 * charges, the Pod splits into Buds, the Slab soaks damage, the Moth circles
 * and darts, the Hive calls in Motes, the Delver tunnels under walls and
 * surfaces beside you, the Spire aims from afar along a sight line; the Warden
 * rings, lunges, spirals and summons. Every attack is telegraphed. From wave 7
 * a few enemies are elites (ringed: sturdier, worth more). Enemies arrive near
 * you behind a warning marker (on open, reachable ground, never on top of you)
 * and path around terrain. A budget director scales count, mix and stats by
 * wave and difficulty (Easy, Normal, Hard) up to hordes of over a thousand.
 * After each wave pick 1 of 3 from 67 upgrades: plain upgrades, weapons that
 * fire on their own (chain lightning, fire cone, mines, boomerang, nova,
 * drones, lance, rockets, frost aura, venom), Pacts (an upside with a stated
 * downside) and evolutions offered only once their two prerequisites are held.
 * Scrap from the gems you collect buys rerolls. Quick kills build a combo.
 *
 * Meta: best runs per difficulty and lifetime stats follow the account through
 * Cade.syncedBlob('arena') (merged: best score wins, achievements and days are a
 * union, lifetime counters are kept per device and summed); a top-10 list per
 * difficulty stays on this device (Cade.store cade-arena-top). Achievements
 * unlock four extra starting loadouts. The daily challenge is the same seed, so
 * the same map, and the same two modifiers for everyone that day; finishing one
 * logs 'Wave N · score' to the Daily Hub (Cade.store cade-daily-log).
 *
 * ENGINE (DOM-free, unit-tested by arena.test.js): a fixed 60 Hz simulation,
 * deterministic from a seed — every random draw comes from one of six seeded
 * mulberry32 streams held in the state (director, spawn spots, combat, upgrade
 * offers per wave, AI, map), so the same seed and the same inputs give the same
 * run. All entities live in preallocated typed arrays (struct of arrays) with
 * free stacks; collisions use a uniform spatial hash (64-unit cells; enemies
 * larger than the grid padding go on a short "big" list checked directly).
 * Terrain is circles and boxes in a bucket grid (exact signed distance), plus a
 * 40-unit nav grid (blocked / near a solid / zone) with a BFS flow field toward
 * the player, rebuilt when the player changes cell; enemies with a clear line
 * chase directly, others follow the field. Far enemies separate every other
 * tick. The step allocates nothing; it reports what happened (shots, hits,
 * kills…) as events in a fixed ring for the renderer and the sound.
 *
 * UI: one canvas at devicePixelRatio, sprites pre-rendered per kind, tint and
 * theme from the app's CSS variables, drawn in batches and culled to the view;
 * rendering interpolates between steps. A minimap (terrain pre-rendered once
 * per map) and edge pointers for what's off screen. One rAF loop that stops
 * whenever play stops (paused, picking, hidden, minimized, blurred). Keyboard +
 * mouse, floating twin sticks for touch (pointer ids, left-handed swap,
 * auto-aim), and the Gamepad API. Synthesized Web Audio sound; no assets,
 * works offline.
 */
(function () {
  'use strict';

  // =========================================================================
  // Engine — pure: no DOM, no Cade.
  // =========================================================================
  var Engine = (function () {
    var HZ = 60, DT = 1 / HZ, TAU = Math.PI * 2;
    var AW = 960, AH = 960;                 // the classic ring (the 'classic' map; camera defaults)
    var MAP_MAX = 3200;                     // the largest map side; every per-map grid is sized for it
    var CELL = 64, GW = MAP_MAX / CELL, GH = MAP_MAX / CELL, BIGR = 26;   // spatial hash; enemies with r > BIGR go on the big list
    var EMAX = 1536, BMAX = 2048, QMAX = 1024, GMAX = 1536, MMAX = 96, EVMAX = 4096, PLAN_MAX = 640, PICK_MAX = 160, NMINE = 32;
    var NC = 40, NW = MAP_MAX / NC, NCELLS = NW * NW, INF = 65535;      // the nav grid (flow field, zones, "near a solid")
    var OB = 128, OBW = MAP_MAX / OB, OBPAD = 96, OMAX = 600, ZMAX = 200; // obstacle buckets (static, built once per map)
    var INFL = 14, NEAR = 78, CLEAR_R = 300, LOS_R = 16;
    var PR = 12;                            // player radius
    var EDGE = 34;                          // spawn markers stay this far inside the wall
    var SAFE_SPAWN = 330, SAFE_NEAR = 140;  // a marker is placed this far from you; it moves if you stand on it
    var SPAWN_MIN = 480, SPAWN_MAX = 860;   // …and comes from this ring around you (not the far side of a big map)
    var SEEN_MIN = 0.6, SEEN_PAD = 24;      // a marker inside your view must have been on screen this long before it opens

    // ---- random: mulberry32 streams in a Uint32Array (part of the state, so hashed and replayable) ----
    var R_DIR = 0, R_SP = 1, R_CB = 2, R_UP = 3, R_AI = 4, R_MAP = 5, NR = 6;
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

    // ---- maps: generated per run from the seed (the daily's map is the same for everyone) ----
    var MAPS = [
      { id: 'field', name: 'Open Field', w: 2560, h: 2560, desc: 'Open ground, rock clusters, grass and mud.' },
      { id: 'ruins', name: 'Ruins', w: 2880, h: 2880, desc: 'Broken walls and pillars to fight around.' },
      { id: 'canyon', name: 'Canyon', w: 3200, h: 2240, desc: 'Long ridges cut by narrow passes.' },
      { id: 'marsh', name: 'Marsh', w: 2720, h: 2720, desc: 'Wide mud flats and reeds: slow going for everyone.' },
      { id: 'thicket', name: 'Thicket', w: 2400, h: 2400, desc: 'Dense trees and tall grass.' },
      { id: 'classic', name: 'Classic Ring', w: 960, h: 960, desc: 'The small open ring.' }
    ];
    var NGEN = 5, MAPI = {};
    MAPS.forEach(function (m, i) { MAPI[m.id] = i; m.i = i; });
    var Z_MUD = 1, Z_GRASS = 2, Z_EMBER = 3;
    var ZONES = [null,
      { id: 'mud', name: 'Mud', desc: 'Slows everyone who wades in.' },
      { id: 'grass', name: 'Tall grass', desc: 'Shooters lose sight of you unless they’re close; you move a little slower.' },
      { id: 'ember', name: 'Embers', desc: 'Burn enemies standing in them — and you, if you linger.' }];

    // ---- enemy kinds ----
    var T_NIB = 0, T_MOTE = 1, T_LAMP = 2, T_RAM = 3, T_POD = 4, T_BUD = 5, T_SLAB = 6, T_MOTH = 7, T_HIVE = 8, T_WARDEN = 9, T_GNAT = 10, T_DELVER = 11, T_SPIRE = 12, NT = 13;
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
      { key: 'warden', name: 'Warden', r: 40, hp: 1250, spd: 72, acc: 260, score: 500, cost: 0, gems: 24, from: 99, col: 'red', kb: 0, dmg: 2, desc: 'Every fifth wave. Rings, lunges, spirals.' },
      { key: 'gnat', name: 'Gnat', r: 6, hp: 5, spd: 150, acc: 820, score: 2, cost: 0.34, gems: 0.25, from: 4, col: 'purple', kb: 1.5, dmg: 1, desc: 'Tiny, and comes in clouds of dozens.' },
      { key: 'delver', name: 'Delver', r: 12, hp: 38, spd: 105, acc: 520, score: 24, cost: 4, gems: 2, from: 9, col: 'amber', kb: 0.8, dmg: 1, desc: 'Tunnels under walls as a moving mound, then surfaces beside you behind a warm ring.' },
      { key: 'spire', name: 'Spire', r: 12, hp: 34, spd: 78, acc: 360, score: 30, cost: 6, gems: 3, from: 11, col: 'blue', kb: 0.7, dmg: 1, desc: 'Takes aim from afar along a warm sight line; walls and tall grass break its sight.' }
    ];
    var SPAWNABLE = [T_NIB, T_MOTE, T_LAMP, T_RAM, T_POD, T_SLAB, T_MOTH, T_HIVE, T_GNAT, T_DELVER, T_SPIRE];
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
        case T_GNAT: return 2 + w * 0.6;
        case T_DELVER: return 1.5 + w * 0.08;
        case T_SPIRE: return 1 + w * 0.07;
      }
      return 0;
    }
    function groupRange(t, w) {
      switch (t) {
        case T_NIB: return [w > 2 ? 2 : 1, Math.min(24, 2 + (w >> 1) + (w >> 3))];
        case T_MOTE: return [4, Math.min(30, 6 + (w >> 1))];
        case T_GNAT: return [12, Math.min(64, 14 + 2 * w)];
        case T_LAMP: return [1, 1 + (w >= 8 ? 1 : 0) + (w >= 16 ? 1 : 0) + (w >= 24 ? 1 : 0)];
        case T_RAM: return [1, 1 + (w >= 9 ? 1 : 0) + (w >= 18 ? 1 : 0)];
        case T_POD: return [1, 1 + (w >= 12 ? 1 : 0) + (w >= 20 ? 1 : 0)];
        case T_MOTH: return [2, w >= 20 ? 5 : w >= 12 ? 4 : 3];
        case T_SLAB: return [1, 1 + (w >= 15 ? 1 : 0) + (w >= 25 ? 1 : 0)];
        case T_DELVER: return [1, w >= 14 ? 3 : 2];
        case T_SPIRE: return [1, w >= 18 ? 2 : 1];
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
    // cat: '' a plain upgrade, 'wpn' a new weapon (works on its own), 'pact' a tradeoff (desc = upside, down = downside),
    // 'evo' an evolution, only offered once every [id, level] in req is held. Ids are stable (saves and stats name them).
    var UPGRADES = [
      { id: 'rate', name: 'Quickdraw', ic: '»', rar: 1, max: 6, desc: '+14% fire rate' },
      { id: 'dmg', name: 'Heavy Rounds', ic: '◆', rar: 1, max: 6, desc: '+18% damage' },
      { id: 'pierce', name: 'Needle', ic: '⇥', rar: 2, max: 3, desc: 'Shots pass through one more enemy' },
      { id: 'spread', name: 'Fan', ic: '∴', rar: 3, max: 3, desc: '+1 shot per volley; each 10% weaker' },
      { id: 'ric', name: 'Ricochet', ic: '↯', rar: 2, max: 3, desc: 'Shots bounce off walls and rocks once more' },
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
      { id: 'patch', name: 'Patch Kit', ic: '+', rar: 1, max: 99, desc: 'Heal 2 HP now' },
      // more of the plain kind
      { id: 'regen', name: 'Second Wind', ic: '⊕', rar: 2, max: 2, desc: 'Heal 1 as each wave starts (2 at level 2)' },
      { id: 'execute', name: 'Reaper', ic: '†', rar: 2, max: 3, desc: 'Any hit finishes an enemy below 7% HP (+7% per level)' },
      { id: 'knock', name: 'Impact', ic: '⇛', rar: 1, max: 3, desc: '+50% knockback' },
      { id: 'dashx', name: 'Double Step', ic: '⇈', rar: 3, max: 2, desc: '+1 dash charge' },
      { id: 'focus', name: 'Long Sight', ic: '⌖', rar: 1, max: 3, desc: '+20% damage to enemies more than 300 away' },
      { id: 'brawl', name: 'Close Quarters', ic: '⊗', rar: 1, max: 3, desc: '+25% damage to enemies within 150' },
      { id: 'armor', name: 'Thick Skin', ic: '▣', rar: 2, max: 3, desc: '12% chance to shrug off a hit' },
      { id: 'scav', name: 'Scavenger', ic: '⊞', rar: 1, max: 3, desc: 'Health drops 40% more often' },
      { id: 'path', name: 'Pathfinder', ic: '⋔', rar: 2, max: 1, desc: 'Mud and grass don’t slow you; embers don’t burn you' },
      { id: 'crystal', name: 'Crystal Heart', ic: '◊', rar: 2, max: 2, desc: 'Heal 1 per 120 scrap collected (90 at level 2)' },
      { id: 'rebound', name: 'Rebound', ic: '↺', rar: 2, max: 1, desc: 'Dashing reloads you, and the next volley crits' },
      { id: 'opener', name: 'Opener', ic: '⊳', rar: 2, max: 2, desc: '+60% damage to enemies that are unhurt' },
      { id: 'stun', name: 'Concuss', ic: '≋', rar: 2, max: 2, desc: 'Shots slow what they hit by 35% (50%) for a moment' },
      // weapons: each works on its own, alongside your gun
      { id: 'chain', cat: 'wpn', name: 'Chain Lightning', ic: '⌁', rar: 2, max: 4, desc: 'Every 1.8 s a bolt strikes the nearest enemy and jumps to 3 more (+2 per level)' },
      { id: 'flame', cat: 'wpn', name: 'Cinder Cone', ic: '△', rar: 2, max: 4, desc: 'While firing, a short cone of fire scorches everything in front of you' },
      { id: 'mine', cat: 'wpn', name: 'Mines', ic: '⊙', rar: 2, max: 4, desc: 'Drop a mine every 2.4 s; it bursts when an enemy steps on it' },
      { id: 'boom', cat: 'wpn', name: 'Boomerang', ic: '⟲', rar: 2, max: 3, desc: 'While firing, throw a blade that cuts out and back through everything (+1 blade per level)' },
      { id: 'nova', cat: 'wpn', name: 'Nova', ic: '✺', rar: 2, max: 4, desc: 'Every 3 s a pulse hurts and shoves everything close to you' },
      { id: 'drone', cat: 'wpn', name: 'Drone', ic: '⟡', rar: 3, max: 3, desc: 'A drone that shoots the nearest enemy (+1 drone per level)' },
      { id: 'laser', cat: 'wpn', name: 'Lance', ic: '═', rar: 3, max: 3, desc: 'While firing, every 2.2 s a beam pierces everything along your aim; walls stop it' },
      { id: 'rocket', cat: 'wpn', name: 'Rockets', ic: '⊛', rar: 2, max: 3, desc: 'Every 2 s a rocket seeks an enemy and bursts' },
      { id: 'frost', cat: 'wpn', name: 'Frost Aura', ic: '✳', rar: 2, max: 3, desc: 'Enemies near you move 25% slower (+10% per level)' },
      { id: 'venom', cat: 'wpn', name: 'Venom', ic: '◍', rar: 2, max: 3, desc: 'Shots poison: 35% of the hit again each second, for 3 s' },
      // pacts: a real upside and a real downside; one of each
      { id: 'p_glass', cat: 'pact', name: 'Glass Heart', ic: '⬖', rar: 2, max: 1, desc: '+60% damage', down: '2 less max HP' },
      { id: 'p_split', cat: 'pact', name: 'Splinter', ic: '⫶', rar: 2, max: 1, desc: '+2 shots per volley at full damage', down: 'Shot range cut by 45%' },
      { id: 'p_pull', cat: 'pact', name: 'Greedy Pull', ic: '⊐', rar: 2, max: 1, desc: 'Pickup reach ×4, +50% scrap', down: 'Enemies move 12% faster' },
      { id: 'p_berserk', cat: 'pact', name: 'Berserk', ic: '‼', rar: 2, max: 1, desc: '+15% damage for each missing HP', down: 'Health drops half as often' },
      { id: 'p_gdash', cat: 'pact', name: 'Glass Dash', ic: '⤳', rar: 2, max: 1, desc: 'Dash recharges 2.5× faster and cuts through enemies', down: 'Dashing no longer makes you untouchable' },
      { id: 'p_siege', cat: 'pact', name: 'Siege Rounds', ic: '■', rar: 2, max: 1, desc: '+80% damage, +40% shot size', down: '35% slower fire, 20% slower shots' },
      { id: 'p_haste', cat: 'pact', name: 'Overclock', ic: '↟', rar: 2, max: 1, desc: '+40% fire rate, +12% move speed', down: 'Every hit costs 1 extra HP' },
      { id: 'p_blood', cat: 'pact', name: 'Blood Pact', ic: '⨁', rar: 2, max: 1, desc: 'Heal 1 every 12 kills', down: '2 less max HP' },
      { id: 'p_wild', cat: 'pact', name: 'Wild Shots', ic: '⁑', rar: 2, max: 1, desc: '+25% critical chance, criticals deal +100%', down: 'Shots spray up to 12° off your aim' },
      { id: 'p_root', cat: 'pact', name: 'Rooted', ic: '⊥', rar: 2, max: 1, desc: '+70% fire rate while standing still', down: '25% slower movement' },
      { id: 'p_gamble', cat: 'pact', name: 'Gambler', ic: '¤', rar: 2, max: 1, desc: 'Double scrap; rerolls cost half', down: 'Enemies have 20% more HP' },
      { id: 'p_lure', cat: 'pact', name: 'Lure', ic: '⊚', rar: 2, max: 1, desc: '+50% kill score, +40% scrap', down: 'Waves are 30% bigger' },
      // evolutions: offered only once their prerequisites are held
      { id: 'storm', cat: 'evo', name: 'Tempest', ic: 'Ϟ', rar: 3, max: 1, req: [['chain', 1], ['arc', 1]], desc: 'Chain Lightning strikes twice as often and jumps 3 more times' },
      { id: 'inferno', cat: 'evo', name: 'Inferno', ic: '▲', rar: 3, max: 1, req: [['flame', 1], ['venom', 1]], desc: 'The fire cone reaches 40% farther and poisons' },
      { id: 'minefield', cat: 'evo', name: 'Minefield', ic: '⦿', rar: 3, max: 1, req: [['mine', 1], ['bloom', 1]], desc: 'Twice as many mines, and they burst into shards' },
      { id: 'halo', cat: 'evo', name: 'Halo', ic: '◉', rar: 3, max: 1, req: [['orbit', 2], ['aegis', 1]], desc: '+2 satellites, and satellites hit twice as hard' },
      { id: 'hunter', cat: 'evo', name: 'Hunter’s Mark', ic: '⌾', rar: 3, max: 1, req: [['homing', 1], ['crit', 3]], desc: 'Shots pierce one more enemy and crit 20% more often' },
      { id: 'singular', cat: 'evo', name: 'Singularity', ic: '⊜', rar: 3, max: 1, req: [['rocket', 1], ['magnet', 2]], desc: 'Rocket bursts are 50% wider and drag enemies inward' },
      { id: 'razor', cat: 'evo', name: 'Razor Bounce', ic: '⟁', rar: 3, max: 1, req: [['ric', 2], ['pierce', 1]], desc: 'Each bounce makes a shot 40% stronger' },
      { id: 'hivemind', cat: 'evo', name: 'Hive Mind', ic: '⬡', rar: 3, max: 1, req: [['drone', 2], ['rate', 3]], desc: 'Drones fire twice as fast and their shots pierce' }
    ];
    var NUP = UPGRADES.length, UP = {};
    UPGRADES.forEach(function (u, i) { UP[u.id] = i; u.i = i; u.cat = u.cat || ''; });
    var RARITY = [null, { id: 'common', name: 'Common', w: 62 }, { id: 'uncommon', name: 'Uncommon', w: 28 }, { id: 'rare', name: 'Rare', w: 10 }];
    var CATS = { '': 'Upgrade', wpn: 'Weapon', pact: 'Pact', evo: 'Evolution' };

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
      { id: 'w20', name: 'Twenty', desc: 'Reach wave 20' },
      { id: 'evolve', name: 'Evolved', desc: 'Take an evolution' },
      { id: 'pacts', name: 'Pactmaker', desc: 'Hold three Pacts in one run' },
      { id: 'w30', name: 'Horde Breaker', desc: 'Reach wave 30' }
    ];

    // ---- damage sources (run summary chart) ----
    var SRC_GUN = 0, SRC_CRIT = 1, SRC_ORBIT = 2, SRC_DASH = 3, SRC_BLOOM = 4, SRC_ARC = 5, SRC_CHAIN = 6, SRC_FLAME = 7, SRC_MINE = 8,
      SRC_BOOM = 9, SRC_NOVA = 10, SRC_DRONE = 11, SRC_LASER = 12, SRC_BLAST = 13, SRC_VENOM = 14, SRC_TERRAIN = 15, NSRC = 16;
    var SOURCES = ['Shots', 'Criticals', 'Satellites', 'Slipstream', 'Bloom', 'Static', 'Chain', 'Cinder', 'Mines', 'Boomerang', 'Nova', 'Drones', 'Lance', 'Rockets', 'Venom', 'Terrain'];

    // ---- phases, events ----
    var PH_INTRO = 0, PH_FIGHT = 1, PH_CLEAR = 2, PH_PICK = 3, PH_DEAD = 4;
    var EV = {
      SHOT: 1, HIT: 2, KILL: 3, HURT: 4, DASH: 5, GEM: 6, HEAL: 7, WARN: 8, SPAWN: 9, ESHOT: 10, TELE: 11, BOSS: 12,
      WAVE: 13, CLEAR: 14, BLOCK: 15, DEATH: 16, ARC: 17, PICK: 18, AEGIS: 19, SPLIT: 20, SUMMON: 21, REROLL: 22, BOUNCE: 23,
      LASER: 24, NOVA: 25, BLAST: 26, SURFACE: 27, MINE: 28
    };

    // ---- stats from upgrades + loadout + modifiers ----
    function computeStats(up, loId, mods, diff) {
      var n = function (id) { return up[UP[id]] || 0; };
      var L = (LO[loId] || LO.std).m, M = mods || {}, D = DIFFS[diff] || DIFFS.normal;
      var fan = n('spread') + (L.shots || 0), split = n('p_split'), siege = n('p_siege'), haste = n('p_haste');
      var base = 10 * (1 + 0.18 * n('dmg')) * (1 + 0.06 * n('big')) * (M.glass ? 1.4 : 1) * (n('p_glass') ? 1.6 : 1) * (siege ? 1.8 : 1);
      var critCap = 0.6 + 0.25 * n('p_wild') + 0.2 * n('hunter');
      var st = {
        rate: 5.5 * (1 + 0.14 * n('rate')) * (L.rate || 1) * (M.rapid ? 1.25 : 1) * (siege ? 0.65 : 1) * (haste ? 1.4 : 1),
        shots: 1 + fan + 2 * split,
        dmgK: base / 10,
        dmg: base * Math.pow(0.9, fan),
        pierce: n('pierce') + (L.pierce || 0) + n('hunter'),
        bounce: n('ric'),
        orbit: n('orbit') + (L.orbit || 0) + 2 * n('halo'),
        orbD: n('halo') ? 2 : 1,
        homing: 2.4 * n('homing'),
        crit: Math.min(critCap, 0.05 + 0.08 * n('crit') + (L.crit || 0) + 0.25 * n('p_wild') + 0.2 * n('hunter')),
        critX: 2 + 0.5 * n('critx') + n('p_wild'),
        mendN: [0, 30, 22, 15][n('mend')] || 0,
        maxHp: Math.max(1, D.php + n('hp') + (L.hp || 0) - (M.glass ? 2 : 0) - 2 * n('p_glass') - 2 * n('p_blood')),
        speed: 250 * (1 + 0.08 * n('speed')) * (L.speed || 1) * (haste ? 1.12 : 1) * (n('p_root') ? 0.75 : 1),
        dashCd: 1.25 * Math.pow(0.85, n('dash')) * (L.dash || 1) * (M.rapid ? 1.3 : 1) * (n('p_gdash') ? 0.4 : 1),
        dashes: 1 + n('dashx'),
        dashSafe: n('p_gdash') ? 0 : 1,
        magnet: 64 * (1 + 0.5 * n('magnet')) * (M.magnet ? 2 : 1) * (n('p_pull') ? 4 : 1),
        bR: 4 * (1 + 0.25 * n('big')) * (siege ? 1.4 : 1),
        bV: 640 * (1 + 0.15 * n('vel')) * (siege ? 0.8 : 1),
        bLife: 0.8 * (1 + 0.1 * n('vel')) * (split ? 0.55 : 1),
        slip: 28 * n('slip') + (n('p_gdash') ? 60 : 0),
        aegis: n('aegis'),
        bloom: n('bloom') ? 2 + 2 * n('bloom') : 0,
        arc: n('arc'),
        inv: D.inv + 0.35 * n('grace'),
        comboT: 1.8 * (1 + 0.3 * n('combo')),
        greed: (1 + 0.25 * n('greed')) * (n('p_pull') ? 1.5 : 1) * (n('p_gamble') ? 2 : 1) * (n('p_lure') ? 1.4 : 1),
        // plain extras
        regen: n('regen'), exec: 0.07 * n('execute'), knock: 1 + 0.5 * n('knock'), focus: 0.2 * n('focus'), brawl: 0.25 * n('brawl'),
        armor: 0.12 * n('armor'), healDrop: (1 + 0.4 * n('scav')) * (n('p_berserk') ? 0.5 : 1), path: n('path'),
        crystal: [0, 120, 90][n('crystal')] || 0, rebound: n('rebound'), opener: 0.6 * n('opener'), stun: [0, 0.35, 0.5][n('stun')] || 0,
        // pacts
        berserk: 0.15 * n('p_berserk'), extraHurt: haste, vampN: n('p_blood') ? 12 : 0, jitter: 0.21 * n('p_wild'), rootRate: n('p_root') ? 1.7 : 1,
        rerollMul: n('p_gamble') ? 0.5 : 1, eHp: n('p_gamble') ? 1.2 : 1, eSpd: n('p_pull') ? 1.12 : 1, scoreMul: n('p_lure') ? 1.5 : 1, budget: n('p_lure') ? 1.3 : 1,
        razor: n('razor') ? 0.4 : 0
      };
      var K = st.dmgK, lv;
      lv = n('chain'); st.chainN = lv ? 3 + 2 * (lv - 1) + 3 * n('storm') : 0;
      st.chainCd = 1.8 * Math.pow(0.88, Math.max(0, lv - 1)) * (n('storm') ? 0.5 : 1); st.chainD = 16 * K * (1 + 0.15 * Math.max(0, lv - 1));
      lv = n('flame'); st.flame = lv; st.flameR = (120 + 22 * Math.max(0, lv - 1)) * (n('inferno') ? 1.4 : 1);
      st.flameD = lv ? 4 * K * (1 + 0.25 * (lv - 1)) : 0; st.flamePsn = n('inferno');
      lv = n('mine'); st.mines = lv; st.mineCd = 2.4 * Math.pow(0.88, Math.max(0, lv - 1)); st.mineMax = Math.min(NMINE, (3 + lv) * (n('minefield') ? 2 : 1));
      st.mineR = 80 + 12 * Math.max(0, lv - 1); st.mineD = 40 * K * (1 + 0.2 * Math.max(0, lv - 1)); st.mineShard = n('minefield');
      lv = n('boom'); st.boom = lv; st.boomCd = 1.6; st.boomD = 12 * K * (1 + 0.1 * Math.max(0, lv - 1));
      lv = n('nova'); st.nova = lv; st.novaCd = 3 * Math.pow(0.88, Math.max(0, lv - 1)); st.novaR = 140 + 28 * Math.max(0, lv - 1); st.novaD = 20 * K * (1 + 0.2 * Math.max(0, lv - 1));
      lv = n('drone'); st.drones = lv; st.droneCd = 0.55 / (n('hivemind') ? 2 : 1); st.droneD = 6 * K; st.dronePierce = n('hivemind');
      lv = n('laser'); st.laser = lv; st.laserCd = 2.2 * Math.pow(0.85, Math.max(0, lv - 1)); st.laserD = 26 * K * (1 + 0.25 * Math.max(0, lv - 1)); st.laserLen = 560;
      lv = n('rocket'); st.rocket = lv; st.rocketCd = 2 * Math.pow(0.85, Math.max(0, lv - 1)); st.rocketR = (70 + 10 * Math.max(0, lv - 1)) * (n('singular') ? 1.5 : 1);
      st.rocketD = 22 * K * (1 + 0.2 * Math.max(0, lv - 1)); st.rocketPull = n('singular');
      lv = n('frost'); st.frost = lv ? 0.25 + 0.1 * (lv - 1) : 0; st.frostR = 120 + 20 * Math.max(0, lv - 1);
      st.venom = 0.35 * n('venom');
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

    // o: { seed, diff, loadout, mods, daily, map } — map: a MAPS id to force one ('classic' = the small empty ring);
    // otherwise the map comes from the seed.
    function newRun(o) {
      o = o || {};
      var diff = DIFFS[o.diff] ? o.diff : 'normal', lo = LO[o.loadout] ? o.loadout : 'std';
      var seed = (o.seed >>> 0) || 1, modList = (o.mods || []).filter(function (id) { return MODS.some(function (m) { return m.id === id; }); });
      var S = {
        seed: seed, diff: diff, D: DIFFS[diff], lo: lo, modList: modList, mods: modsObj(modList), daily: o.daily || '',
        rng: new Uint32Array(NR), tick: 0, time: 0, phase: PH_INTRO, phT: 1.6, wave: 1, over: false,
        // the map
        W: AW, H: AH, map: 0, nw: 1, nh: 1, sx: AW / 2, sy: AH / 2, mapHash: 0,
        nO: 0, oK: new Uint8Array(OMAX), oX: new Float64Array(OMAX), oY: new Float64Array(OMAX), oA: new Float64Array(OMAX), oB: new Float64Array(OMAX),
        nZ: 0, zK: new Uint8Array(ZMAX), zX: new Float64Array(ZMAX), zY: new Float64Array(ZMAX), zR: new Float64Array(ZMAX),
        obS: new Int32Array(OBW * OBW + 1), obL: new Int16Array(OMAX * 24),
        blk: new Uint8Array(NCELLS), near: new Uint8Array(NCELLS), zone: new Uint8Array(NCELLS),
        dist: new Uint16Array(NCELLS), fdx: new Int8Array(NCELLS), fdy: new Int8Array(NCELLS), los: new Uint8Array(NCELLS), bq: new Int16Array(NCELLS),
        flowC: -1, flowT: 0,
        // player
        px: AW / 2, py: AH / 2, ppx: AW / 2, ppy: AH / 2, pvx: 0, pvy: 0, hp: 0, inv: 0, hurtT: 0,
        dashT: 0, dashCd: 0, dashC: 1, dashN: 0, ddx: 0, ddy: -1, aimX: 0, aimY: -1, fireCd: 0, aeg: 0, orbA: 0,
        hid: 0, zoneP: 0, heat: 0, critNext: 0, firing: 0, vampK: 0, crys: 0,
        up: new Uint8Array(NUP), st: null, picks: new Uint8Array(PICK_MAX), nPicks: 0,
        // weapons
        wChain: 1, wFlame: 0, flmT: 0, wMine: 1, wBoom: 0.5, wNova: 1.5, wDrone: 0.5, droneK: 0, wLaser: 0.8, wRocket: 1, lzN: 0,
        mnX: new Float64Array(NMINE), mnY: new Float64Array(NMINE), mnT: new Float64Array(NMINE), nMn: 0,
        // score & stats
        score: 0, kills: 0, combo: 0, comboT: 0, bestCombo: 0, bestMult: 1, gems: 0, scrap: 0, scrapF: 0,
        rerolls: 0, rerollW: 0, mendK: 0, hitsTaken: 0, waveHit: false, cleanW: 0, bossKills: 0, healed: 0,
        dmgBy: new Float64Array(NSRC), killsBy: new Uint32Array(NT), lastBonus: 0,
        // director
        planT: new Uint8Array(PLAN_MAX), planN: new Uint8Array(PLAN_MAX), planLen: 0, planI: 0, dirT: 0,
        wvTotal: 1, wvDone: 0, budget: 0, uidN: 0, nAlive: 0, pend: 0,
        // markers
        mX: new Float64Array(MMAX), mY: new Float64Array(MMAX), mT: new Float64Array(MMAX), mT0: new Float64Array(MMAX),
        mTy: new Uint8Array(MMAX), mN: new Uint8Array(MMAX), mTr: new Uint8Array(MMAX), mS: new Float64Array(MMAX), nMark: 0,
        // what the player can see (world rect, from the input; the whole map unless the UI says otherwise)
        vx0: 0, vy0: 0, vx1: MAP_MAX, vy1: MAP_MAX,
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
      S.E = pool(EMAX, ['x', 'y', 'px', 'py', 'vx', 'vy', 'kx', 'ky', 'r', 'hp', 'max', 'spd', 'a', 'b', 'c', 'dx', 'dy', 'fl', 'w', 'ot', 'bt', 'slow', 'psn', 'pd'], function (p) {
        p.t = new Uint8Array(EMAX); p.st = new Uint8Array(EMAX); p.pat = new Uint8Array(EMAX); p.n = new Int16Array(EMAX);
        p.uid = new Int32Array(EMAX); p.own = new Int16Array(EMAX); p.ownU = new Int32Array(EMAX); p.kids = new Int16Array(EMAX);
        p.sum = new Uint8Array(EMAX); p.dsh = new Int32Array(EMAX); p.el = new Uint8Array(EMAX); p.lz = new Int32Array(EMAX); p.col = new Uint8Array(EMAX);
      });
      S.B = pool(BMAX, ['x', 'y', 'px', 'py', 'vx', 'vy', 'r', 'd', 'l', 'l0'], function (p) {
        p.p = new Int16Array(BMAX); p.bo = new Int16Array(BMAX); p.f = new Uint8Array(BMAX); p.h1 = new Int32Array(BMAX); p.h2 = new Int32Array(BMAX);
        p.s = new Uint8Array(BMAX); p.tg = new Int16Array(BMAX); p.tgu = new Int32Array(BMAX); p.rt = new Uint8Array(BMAX);
      });
      S.Q = pool(QMAX, ['x', 'y', 'px', 'py', 'vx', 'vy', 'r', 'l']);
      S.G = pool(GMAX, ['x', 'y', 'px', 'py', 'vx', 'vy', 'l', 'v'], function (p) { p.k = new Uint8Array(GMAX); p.pull = new Uint8Array(GMAX); });
      for (var k = 0; k < NR; k++) S.rng[k] = mix32(seed, k + 1);
      var mi = MAPI[o.map] != null ? MAPI[o.map] : mix32(seed, 0xB10E) % NGEN;
      genMap(S, mi);
      S.st = computeStats(S.up, lo, S.mods, diff);
      S.hp = S.st.maxHp;
      S.aeg = S.st.aegis;
      S.dashC = S.st.dashes;
      planWave(S);
      flowBuild(S);
      return S;
    }

    function ev(S, t, x, y, a, b) {
      var n = S.nev;
      if (n >= EVMAX) return;
      S.evT[n] = t; S.evX[n] = x; S.evY[n] = y; S.evA[n] = a || 0; S.evB[n] = b || 0;
      S.nev = n + 1;
    }

    // =====================================================================
    // Terrain: solid circles and boxes (collide), zone blobs (mud, grass, embers), all generated
    // from the R_MAP stream; rasterized once into a 40-unit nav grid for zones, "near a solid"
    // and the flow field. The start is always clear for CLEAR_R around you.
    // =====================================================================
    function gR(S) { return rnd(S, R_MAP); }
    function okBox(S, x0, y0, x1, y1) {
      var m = 64;
      if (x0 < m || y0 < m || x1 > S.W - m || y1 > S.H - m) return false;
      var cx = clamp(S.sx, x0, x1), cy = clamp(S.sy, y0, y1), dx = S.sx - cx, dy = S.sy - cy;
      return dx * dx + dy * dy >= CLEAR_R * CLEAR_R;
    }
    function addCirc(S, x, y, r) {
      if (S.nO >= OMAX || !okBox(S, x - r, y - r, x + r, y + r)) return false;
      var k = S.nO++;
      S.oK[k] = 0; S.oX[k] = x; S.oY[k] = y; S.oA[k] = r; S.oB[k] = r;
      return true;
    }
    function addRect(S, cx, cy, hw, hh) {
      if (S.nO >= OMAX || !okBox(S, cx - hw, cy - hh, cx + hw, cy + hh)) return false;
      var k = S.nO++;
      S.oK[k] = 1; S.oX[k] = cx; S.oY[k] = cy; S.oA[k] = hw; S.oB[k] = hh;
      return true;
    }
    function addZone(S, t, x, y, r) {
      if (S.nZ >= ZMAX || x < 0 || y < 0 || x > S.W || y > S.H) return false;
      var dx = x - S.sx, dy = y - S.sy, keep = r + (t === Z_EMBER ? 240 : 130);
      if (dx * dx + dy * dy < keep * keep) return false;
      var k = S.nZ++;
      S.zK[k] = t; S.zX[k] = x; S.zY[k] = y; S.zR[k] = r;
      return true;
    }
    function blob(S, t, x, y, n, r0, r1) {
      for (var k = 0; k < n; k++) {
        var a = gR(S) * TAU, d = k ? (0.35 + gR(S) * 0.45) * r1 : 0, r = r0 + gR(S) * (r1 - r0);
        addZone(S, t, x + Math.cos(a) * d, y + Math.sin(a) * d, r);
      }
    }
    var _gp = [0, 0];
    function rpt(S, m) { _gp[0] = m + gR(S) * (S.W - 2 * m); _gp[1] = m + gR(S) * (S.H - 2 * m); return _gp; }
    function zones(S, grass, mud, ember) {
      var i, p;
      for (i = 0; i < grass; i++) { p = rpt(S, 150); blob(S, Z_GRASS, p[0], p[1], 3 + Math.floor(gR(S) * 3), 60, 120); }
      for (i = 0; i < mud; i++) { p = rpt(S, 150); blob(S, Z_MUD, p[0], p[1], 3 + Math.floor(gR(S) * 3), 65, 120); }
      for (i = 0; i < ember; i++) { p = rpt(S, 150); blob(S, Z_EMBER, p[0], p[1], 2 + Math.floor(gR(S) * 2), 42, 76); }
    }
    var GEN = {
      field: function (S) {
        var i, k, p, n, x, y;
        for (i = 0; i < 26; i++) {
          p = rpt(S, 120); x = p[0]; y = p[1]; n = 2 + Math.floor(gR(S) * 4);
          for (k = 0; k < n; k++) addCirc(S, x + (gR(S) - 0.5) * 110, y + (gR(S) - 0.5) * 110, 22 + gR(S) * 34);
        }
        for (i = 0; i < 16; i++) { p = rpt(S, 100); addCirc(S, p[0], p[1], 16 + gR(S) * 12); }
        zones(S, 8, 5, 3);
      },
      ruins: function (S) {
        var B = 4, bw = S.W / B, bh = S.H / B, T = 18, bx, by, k, side;
        for (by = 0; by < B; by++) for (bx = 0; bx < B; bx++) {
          var cx = (bx + 0.5) * bw + (gR(S) - 0.5) * bw * 0.25, cy = (by + 0.5) * bh + (gR(S) - 0.5) * bh * 0.25, r = gR(S);
          if (r < 0.62) {   // a room: four walls (some missing), each with a doorway
            var hs = 150 + gR(S) * 90;
            for (side = 0; side < 4; side++) {
              if (gR(S) < 0.22) continue;
              var gap = 120 + gR(S) * 60, gp = (gR(S) - 0.5) * (2 * hs - gap - 60);
              wallSeg(S, side, cx, cy, hs, -hs, gp - gap / 2, T);
              wallSeg(S, side, cx, cy, hs, gp + gap / 2, hs, T);
            }
          } else if (r < 0.82) {   // a colonnade
            var vert = gR(S) < 0.5, nP = 3 + Math.floor(gR(S) * 3);
            for (k = 0; k < nP; k++) { var o = (k - (nP - 1) / 2) * 115; addCirc(S, cx + (vert ? 0 : o), cy + (vert ? o : 0), 20); }
          } else {   // rubble
            for (k = 0; k < 5; k++) addCirc(S, cx + (gR(S) - 0.5) * 220, cy + (gR(S) - 0.5) * 220, 14 + gR(S) * 18);
          }
        }
        zones(S, 5, 2, 4);
      },
      canyon: function (S) {
        var nr = 4, k, g, x;
        for (k = 0; k < nr; k++) {
          var y = 300 + (S.H - 600) * k / (nr - 1), gaps = [];
          for (g = 0; g < 3; g++) gaps.push(220 + gR(S) * (S.W - 440));
          for (x = 70; x < S.W - 90; x += 240) {
            var x1 = Math.min(S.W - 70, x + 240), skip = false;
            for (g = 0; g < 3; g++) if (x1 > gaps[g] - 100 && x < gaps[g] + 100) skip = true;
            if (skip) continue;
            var yy = y + (gR(S) - 0.5) * 50, hh = 26 + gR(S) * 16;
            addRect(S, (x + x1) / 2, yy, (x1 - x) / 2 + 6, hh);
            if (gR(S) < 0.55) addCirc(S, x + 30 + gR(S) * (x1 - x - 60), yy + (gR(S) - 0.5) * hh, hh + 12 + gR(S) * 16);
          }
          if (k < nr - 1) {   // mud along the floor of the gorge below this ridge
            var ym = y + (S.H - 600) / (nr - 1) / 2;
            for (x = 140; x < S.W - 140; x += 130) if (gR(S) < 0.45) addZone(S, Z_MUD, x, ym + (gR(S) - 0.5) * 120, 55 + gR(S) * 45);
          }
        }
        zones(S, 6, 0, 4);
      },
      marsh: function (S) {
        var i, k, p, x, y;
        for (i = 0; i < 9; i++) { p = rpt(S, 180); blob(S, Z_MUD, p[0], p[1], 5 + Math.floor(gR(S) * 4), 90, 160); }
        for (i = 0; i < 11; i++) { p = rpt(S, 150); blob(S, Z_GRASS, p[0], p[1], 3 + Math.floor(gR(S) * 3), 60, 110); }
        for (i = 0; i < 12; i++) { p = rpt(S, 120); x = p[0]; y = p[1]; for (k = 0; k < 3; k++) addCirc(S, x + (gR(S) - 0.5) * 80, y + (gR(S) - 0.5) * 80, 18 + gR(S) * 22); }
        zones(S, 0, 0, 2);
      },
      thicket: function (S) {
        var i, j, p, r, ok, tries = 0, trees = 0;
        while (trees < 170 && tries++ < 900) {
          p = rpt(S, 90); r = 14 + gR(S) * 12; ok = true;
          for (j = 0; j < S.nO && ok; j++) { var dx = S.oX[j] - p[0], dy = S.oY[j] - p[1], m = r + S.oA[j] + 104; if (dx * dx + dy * dy < m * m) ok = false; }
          if (ok && addCirc(S, p[0], p[1], r)) trees++;
        }
        zones(S, 14, 3, 2);
      }
    };
    // one side of a room: a wall along the side from a0 to a1 (along its axis), thickness 2T
    function wallSeg(S, side, cx, cy, hs, a0, a1, T) {
      if (a1 - a0 < 30) return;
      var m = (a0 + a1) / 2, hl = (a1 - a0) / 2 + T;
      if (side === 0) addRect(S, cx + m, cy - hs, hl, T);
      else if (side === 1) addRect(S, cx + hs, cy + m, T, hl);
      else if (side === 2) addRect(S, cx + m, cy + hs, hl, T);
      else addRect(S, cx - hs, cy + m, T, hl);
    }
    function genMap(S, mi) {
      var M = MAPS[mi] || MAPS[0];
      S.map = M.i; S.W = M.w; S.H = M.h; S.nw = Math.ceil(S.W / NC); S.nh = Math.ceil(S.H / NC);
      S.sx = S.W / 2; S.sy = S.H / 2;
      S.px = S.ppx = S.sx; S.py = S.ppy = S.sy;
      S.nO = 0; S.nZ = 0;
      S.rng[R_MAP] = mix32(S.seed, 0x7E44A1);
      if (GEN[M.id]) GEN[M.id](S);
      buildTerrain(S);
    }
    function bucketOf(x, y) {
      var bx = (x / OB) | 0, by = (y / OB) | 0;
      if (bx < 0) bx = 0; else if (bx >= OBW) bx = OBW - 1;
      if (by < 0) by = 0; else if (by >= OBW) by = OBW - 1;
      return by * OBW + bx;
    }
    function cellOf(S, x, y) {
      var cx = (x / NC) | 0, cy = (y / NC) | 0;
      if (cx < 0) cx = 0; else if (cx >= S.nw) cx = S.nw - 1;
      if (cy < 0) cy = 0; else if (cy >= S.nh) cy = S.nh - 1;
      return cy * NW + cx;
    }
    function buildTerrain(S) {
      var i, bx, by, k, obS = S.obS, nb = OBW * OBW;
      // obstacle buckets (CSR): each obstacle is listed in every bucket within OBPAD of its box
      obS.fill(0);
      for (var pass = 0; pass < 2; pass++) {
        for (i = 0; i < S.nO; i++) {
          var hw = S.oA[i] + OBPAD, hh = S.oB[i] + OBPAD;
          var b0 = Math.max(0, Math.floor((S.oX[i] - hw) / OB)), b1 = Math.min(OBW - 1, Math.floor((S.oX[i] + hw) / OB));
          var c0 = Math.max(0, Math.floor((S.oY[i] - hh) / OB)), c1 = Math.min(OBW - 1, Math.floor((S.oY[i] + hh) / OB));
          for (by = c0; by <= c1; by++) for (bx = b0; bx <= b1; bx++) {
            var b = by * OBW + bx;
            if (pass === 0) obS[b + 1]++;
            else if (obS[b] < S.obL.length) S.obL[obS[b]++] = i;
          }
        }
        if (pass === 0) { for (k = 0; k < nb; k++) obS[k + 1] += obS[k]; }
        else { for (k = nb; k > 0; k--) obS[k] = obS[k - 1]; obS[0] = 0; }
      }
      // the nav grid: blocked (inflated solids), near a solid (exact checks needed), zone
      S.blk.fill(1); S.near.fill(0); S.zone.fill(0);
      for (var cy = 0; cy < S.nh; cy++) for (var cx = 0; cx < S.nw; cx++) {
        var c = cy * NW + cx, d = S.nO ? solidDist(S, (cx + 0.5) * NC, (cy + 0.5) * NC) : 1e9;
        S.blk[c] = d < INFL ? 1 : 0;
        S.near[c] = d < NEAR ? 1 : 0;
      }
      for (i = 0; i < S.nZ; i++) {
        var r = S.zR[i], zx = S.zX[i], zy = S.zY[i], t = S.zK[i];
        var x0 = Math.max(0, Math.floor((zx - r) / NC)), x1 = Math.min(S.nw - 1, Math.floor((zx + r) / NC));
        var y0 = Math.max(0, Math.floor((zy - r) / NC)), y1 = Math.min(S.nh - 1, Math.floor((zy + r) / NC));
        for (by = y0; by <= y1; by++) for (bx = x0; bx <= x1; bx++) {
          var ex = (bx + 0.5) * NC - zx, ey = (by + 0.5) * NC - zy, cc = by * NW + bx;
          if (ex * ex + ey * ey > r * r) continue;
          if (t === Z_EMBER || S.zone[cc] === 0 || (t === Z_MUD && S.zone[cc] === Z_GRASS)) S.zone[cc] = t;
        }
      }
      var h = mix32(S.nO, S.nZ);
      for (i = 0; i < S.nO; i++) h = mix32(h, (S.oX[i] * 8 | 0) ^ (S.oY[i] * 8 | 0) << 12 ^ (S.oA[i] * 8 | 0) << 3);
      for (i = 0; i < S.nZ; i++) h = mix32(h, (S.zX[i] * 8 | 0) ^ (S.zY[i] * 8 | 0) << 12 ^ S.zK[i]);
      S.mapHash = h;
      S.flowC = -1;
    }
    // signed distance from (x, y) to the nearest solid (negative inside); 1e9 when none is within OBPAD
    function solidDist(S, x, y) {
      var b = bucketOf(x, y), best = 1e9, L = S.obL;
      for (var k = S.obS[b], e = S.obS[b + 1]; k < e; k++) {
        var i = L[k], d;
        if (S.oK[i] === 0) { var dx = x - S.oX[i], dy = y - S.oY[i]; d = Math.sqrt(dx * dx + dy * dy) - S.oA[i]; }
        else {
          var qx = Math.abs(x - S.oX[i]) - S.oA[i], qy = Math.abs(y - S.oY[i]) - S.oB[i];
          if (qx > 0 || qy > 0) { var mx = qx > 0 ? qx : 0, my = qy > 0 ? qy : 0; d = Math.sqrt(mx * mx + my * my); }
          else d = qx > qy ? qx : qy;
        }
        if (d < best) best = d;
      }
      return best;
    }
    // push a circle out of every solid it overlaps; out = [x, y, nx, ny] (the last push's normal). Returns the pushes made.
    var _co = new Float64Array(4);
    function collide(S, x, y, r, out) {
      var L = S.obL, hits = 0, nx = 0, ny = 0;
      for (var it = 0; it < 2; it++) {
        var b = bucketOf(x, y), moved = false;
        for (var k = S.obS[b], e = S.obS[b + 1]; k < e; k++) {
          var i = L[k], dx, dy, d2, d;
          if (S.oK[i] === 0) {
            dx = x - S.oX[i]; dy = y - S.oY[i]; d2 = dx * dx + dy * dy;
            var rr = r + S.oA[i];
            if (d2 >= rr * rr) continue;
            d = Math.sqrt(d2);
            if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
            nx = dx / d; ny = dy / d; x = S.oX[i] + nx * rr; y = S.oY[i] + ny * rr;
          } else {
            var cx = S.oX[i], cy = S.oY[i], hw = S.oA[i], hh = S.oB[i];
            var qx = clamp(x, cx - hw, cx + hw), qy = clamp(y, cy - hh, cy + hh);
            dx = x - qx; dy = y - qy; d2 = dx * dx + dy * dy;
            if (d2 >= r * r) continue;
            if (d2 > 1e-9) { d = Math.sqrt(d2); nx = dx / d; ny = dy / d; x = qx + nx * r; y = qy + ny * r; }
            else {   // the center is inside the box: out along the shallow axis
              var px = hw - Math.abs(x - cx), py = hh - Math.abs(y - cy);
              if (px < py) { nx = x >= cx ? 1 : -1; ny = 0; x = cx + nx * (hw + r); }
              else { nx = 0; ny = y >= cy ? 1 : -1; y = cy + ny * (hh + r); }
            }
          }
          hits++; moved = true;
        }
        if (!moved) break;
      }
      out[0] = x; out[1] = y; out[2] = nx; out[3] = ny;
      return hits;
    }
    function solidAt(S, x, y, r) { return S.nO > 0 && S.near[cellOf(S, x, y)] === 1 && solidDist(S, x, y) < r; }
    function zoneAt(S, x, y) { return S.nZ ? S.zone[cellOf(S, x, y)] : 0; }
    // is the straight line clear of solids? (samples every 16; only cells near a solid are checked exactly)
    function clearLine(S, x0, y0, x1, y1) {
      if (!S.nO) return true;
      var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy), n = Math.ceil(len / 16);
      for (var s = 1; s < n; s++) {
        var x = x0 + dx * s / n, y = y0 + dy * s / n;
        if (S.near[cellOf(S, x, y)] && solidDist(S, x, y) < 1) return false;
      }
      return true;
    }
    // ---- the flow field: BFS from your cell over open cells (8-way, no corner cutting); each cell points to the
    // neighbor one step nearer (ties go to the one most in line with you). Cells within LOS_R that can see you
    // straight get los = 1: enemies there run straight at you. Rebuilt whenever you change cell.
    var DX8 = [1, -1, 0, 0, 1, 1, -1, -1], DY8 = [0, 0, 1, -1, 1, -1, 1, -1];
    function flowBuild(S) {
      var nw = S.nw, nh = S.nh, blk = S.blk, dist = S.dist, q = S.bq, k, c, cx, cy;
      var pcx = clamp((S.px / NC) | 0, 0, nw - 1), pcy = clamp((S.py / NC) | 0, 0, nh - 1), pc = pcy * NW + pcx;
      S.flowC = pc; S.flowT = 0;
      dist.fill(INF);
      var head = 0, tail = 0;
      dist[pc] = 0; q[tail++] = pc;
      while (head < tail) {
        c = q[head++]; cx = c % NW; cy = (c / NW) | 0;
        var nd = dist[c] + 1;
        for (k = 0; k < 8; k++) {
          var nx = cx + DX8[k], ny = cy + DY8[k];
          if (nx < 0 || ny < 0 || nx >= nw || ny >= nh) continue;
          var n = ny * NW + nx;
          if (blk[n] || dist[n] !== INF) continue;
          if (k >= 4 && (blk[cy * NW + nx] || blk[ny * NW + cx])) continue;
          dist[n] = nd; q[tail++] = n;
        }
      }
      for (cy = 0; cy < nh; cy++) for (cx = 0; cx < nw; cx++) {
        c = cy * NW + cx;
        var md = INF, bk = -1, bdot = -9, open = !blk[c];
        var tx = S.px - (cx + 0.5) * NC, ty = S.py - (cy + 0.5) * NC, tm = Math.sqrt(tx * tx + ty * ty) || 1;
        for (k = 0; k < 8; k++) {
          var ax = cx + DX8[k], ay = cy + DY8[k];
          if (ax < 0 || ay < 0 || ax >= nw || ay >= nh) continue;
          var dn = dist[ay * NW + ax];
          if (dn === INF || dn > md) continue;
          if (k >= 4 && open && (blk[cy * NW + ax] || blk[ay * NW + cx])) continue;
          var dot = (DX8[k] * tx + DY8[k] * ty) / (tm * (k >= 4 ? 1.4142 : 1));
          if (dn < md || dot > bdot) { md = dn; bk = k; bdot = dot; }
        }
        if (bk >= 0 && (!open || md < dist[c])) { S.fdx[c] = DX8[bk]; S.fdy[c] = DY8[bk]; } else { S.fdx[c] = 0; S.fdy[c] = 0; }
      }
      // line of sight near you
      S.los.fill(0);
      var y0 = Math.max(0, pcy - LOS_R), y1 = Math.min(nh - 1, pcy + LOS_R), x0 = Math.max(0, pcx - LOS_R), x1 = Math.min(nw - 1, pcx + LOS_R);
      for (cy = y0; cy <= y1; cy++) for (cx = x0; cx <= x1; cx++) {
        var ox = cx - pcx, oy = cy - pcy;
        if (ox * ox + oy * oy > LOS_R * LOS_R) continue;
        S.los[cy * NW + cx] = clearLine(S, (cx + 0.5) * NC, (cy + 0.5) * NC, S.px, S.py) ? 1 : 0;
      }
    }
    function updFlow(S) {
      if (cellOf(S, S.px, S.py) !== S.flowC || ++S.flowT >= 45) flowBuild(S);
    }
    // the way to go from (x, y) toward you → _cd; returns 1 if it can see you (then the way is straight at you)
    var _cd = [0, 0];
    function chase(S, x, y, ux, uy) {
      if (!S.nO) { _cd[0] = ux; _cd[1] = uy; return 1; }
      var cx = clamp((x / NC) | 0, 0, S.nw - 1), cy = clamp((y / NC) | 0, 0, S.nh - 1), c = cy * NW + cx;
      if (S.los[c]) { _cd[0] = ux; _cd[1] = uy; return 1; }
      var fx = S.fdx[c], fy = S.fdy[c];
      if (!fx && !fy) { _cd[0] = ux; _cd[1] = uy; return 0; }
      var tx = (cx + fx + 0.5) * NC - x, ty = (cy + fy + 0.5) * NC - y, tm = Math.sqrt(tx * tx + ty * ty);
      if (tm < 1) { tx = fx; ty = fy; tm = Math.sqrt(fx * fx + fy * fy); }
      _cd[0] = tx / tm; _cd[1] = ty / tm;
      return 0;
    }
    // steps from (x, y) to you along the flow field (INF: no way there)
    function pathSteps(S, x, y) { return S.dist[cellOf(S, x, y)]; }

    // ---- wave plan (the director's budget) ----
    function waveBudget(w, diff) { return Math.round((12 + 7 * w + 1.0 * w * w + 0.05 * w * w * w) * (DIFFS[diff] || DIFFS.normal).budget); }
    function waveCap(w, diff) { return Math.min(1300, Math.round((24 + 9 * w + 0.9 * w * w) * (DIFFS[diff] || DIFFS.normal).cap)); }
    function waveGap(w, diff) { return Math.max(0.25, 2 - 0.07 * w) * (DIFFS[diff] || DIFFS.normal).gap; }
    function typeCost(t, mods) { return t === T_MOTE && mods && mods.swarm ? 0.5 : TYPES[t].cost; }
    // A plan is a list of groups [type, count]; deterministic from the director stream.
    function planWave(S) {
      var w = S.wave, budget = Math.round(waveBudget(w, S.diff) * (S.st ? S.st.budget : 1)), boss = w % 5 === 0;
      S.planLen = 0; S.planI = 0; S.dirT = 0.4; S.wvTotal = 0; S.wvDone = 0; S.budget = budget;
      if (boss) {
        S.planT[0] = T_WARDEN; S.planN[0] = 1; S.planLen = 1;
        S.wvTotal += Math.max(12, Math.round(budget * 0.6));
        budget = Math.round(budget * 0.5);
      }
      var left = budget, guard = 0;
      while (left >= 0.34 && S.planLen < PLAN_MAX && guard++ < 4000) {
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
        if (S.mods.swarm && t === T_MOTE) n = Math.min(36, n + 4);
        n = Math.min(n, Math.floor(left / c + 1e-9));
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
    // enemies still to come this wave (alive, behind a marker, or not yet called)
    function waveLeft(S) {
      var n = S.nAlive + S.pend;
      for (var i = S.planI; i < S.planLen; i++) n += S.planN[i];
      return n;
    }

    // ---- spawning ----
    // a spot for a marker: on a ring around you (not the far side of a big map), inside the wall, on open
    // ground you can be reached from (the flow field), never on embers, never within SAFE_SPAWN of you
    var _sp = [0, 0];
    function spawnSpot(S, minD, maxD) {
      for (var t = 0; t < 14; t++) {
        var a = rnd(S, R_SP) * TAU, d = minD + rnd(S, R_SP) * (maxD - minD);
        var x = clamp(S.px + Math.cos(a) * d, EDGE, S.W - EDGE), y = clamp(S.py + Math.sin(a) * d, EDGE, S.H - EDGE);
        if (spotOk(S, x, y)) { _sp[0] = x; _sp[1] = y; return true; }
      }
      // fallback: the first good cell from a random start, scanning the map
      var nc = S.nw * S.nh, s0 = Math.floor(rnd(S, R_SP) * nc);
      for (var k = 0; k < nc; k++) {
        var i = (s0 + k) % nc, cx = i % S.nw, cy = (i / S.nw) | 0, px = (cx + 0.5) * NC, py = (cy + 0.5) * NC;
        if (spotOk(S, px, py)) { _sp[0] = px; _sp[1] = py; return true; }
      }
      return false;
    }
    function spotOk(S, x, y) {
      var dx = x - S.px, dy = y - S.py;
      if (dx * dx + dy * dy < SAFE_SPAWN * SAFE_SPAWN) return false;
      var c = cellOf(S, x, y);
      return !S.blk[c] && S.dist[c] !== INF && S.zone[c] !== Z_EMBER && !solidAt(S, x, y, 30);
    }
    function addMarker(S, t, n) {
      if (S.nMark >= MMAX) return false;
      var boss = t === T_WARDEN;
      if (!spawnSpot(S, boss ? 520 : SPAWN_MIN, boss ? 720 : SPAWN_MAX)) return false;
      var x = _sp[0], y = _sp[1];
      var k = S.nMark++, warn = (boss ? 1.8 : 1.0) * S.D.warn;
      S.mX[k] = x; S.mY[k] = y; S.mT[k] = warn; S.mT0[k] = warn; S.mTy[k] = t; S.mN[k] = n; S.mTr[k] = 0; S.mS[k] = 0;
      S.pend += n;
      ev(S, EV.WARN, x, y, t, n);
      return true;
    }
    function spawnEnemy(S, t, x, y, sum) {
      var E = S.E, i = palloc(E);
      if (i < 0) return -1;
      var T = TYPES[t], w = S.wave, D = S.D, M = S.mods, st = S.st;
      var hpM = D.hp * (1 + 0.085 * (w - 1) + 0.0035 * (w - 1) * (w - 1)) * (M.tough ? 1.25 : 1) * (st ? st.eHp : 1);
      var hp = T.hp * hpM;
      if (t === T_WARDEN) { var bn = Math.max(1, Math.floor(w / 5)); hp = T.hp * (1 + 0.6 * (bn - 1)) * D.hp * (M.tough ? 1.25 : 1) * (st ? st.eHp : 1); }
      E.t[i] = t; E.x[i] = E.px[i] = clamp(x, T.r, S.W - T.r); E.y[i] = E.py[i] = clamp(y, T.r, S.H - T.r);
      E.vx[i] = E.vy[i] = E.kx[i] = E.ky[i] = 0;
      E.r[i] = T.r; E.hp[i] = E.max[i] = hp;
      E.spd[i] = T.spd * D.spd * Math.min(1.3, 1 + 0.012 * (w - 1)) * (M.brisk ? 1.12 : 1) * (st ? st.eSpd : 1);
      E.st[i] = 0; E.pat[i] = 255; E.n[i] = 0; E.fl[i] = 0; E.ot[i] = 0; E.bt[i] = 0; E.slow[i] = 0; E.psn[i] = 0; E.pd[i] = 0;
      E.dsh[i] = 0; E.kids[i] = 0; E.own[i] = -1; E.ownU[i] = 0; E.el[i] = 0; E.lz[i] = 0; E.col[i] = 0;
      E.sum[i] = sum ? 1 : 0;
      E.c[i] = rnd(S, R_AI) < 0.5 ? -1 : 1;
      E.a[i] = t === T_LAMP ? 1.1 + rnd(S, R_AI) * 1.2 : t === T_RAM ? 0.6 + rnd(S, R_AI) : t === T_MOTH ? 1.8 + rnd(S, R_AI) * 1.6 : t === T_HIVE ? 1.6 : t === T_WARDEN ? 1.6 :
        t === T_SPIRE ? 1.5 + rnd(S, R_AI) : t === T_DELVER ? 0.4 : 0;
      E.b[i] = t === T_MOTE || t === T_GNAT ? rnd(S, R_AI) * TAU : 0;
      E.dx[i] = 0; E.dy[i] = 0;
      E.w[i] = 0;
      E.uid[i] = ++S.uidN;
      S.nAlive++;
      if (S.nO && t !== T_DELVER && collide(S, E.x[i], E.y[i], E.r[i], _co)) { E.x[i] = E.px[i] = _co[0]; E.y[i] = E.py[i] = _co[1]; }
      if (t === T_WARDEN) { S.boss = i; S.bossU = E.uid[i]; }
      return i;
    }
    // an elite: bigger, much sturdier, a little faster; worth three times the score and drops
    function makeElite(S, i) {
      var E = S.E;
      E.el[i] = 1; E.r[i] *= 1.2; E.hp[i] *= 3.2; E.max[i] *= 3.2; E.spd[i] *= 1.08;
    }
    function eliteChance(S) { return S.wave < 7 ? 0 : Math.min(0.08, 0.01 + 0.003 * (S.wave - 7)) * (S.diff === 'hard' ? 1.3 : S.diff === 'easy' ? 0.6 : 1); }
    // a burrowed Delver is under ground: nothing hits it, it hits nothing
    function buried(E, i) { return E.t[i] === T_DELVER && E.st[i] === 0; }
    function director(S) {
      S.dirT -= DT;
      var w = S.wave;
      if (S.planI < S.planLen) {
        var cap = waveCap(w, S.diff), live = S.nAlive + S.pend;
        if (live < 2 + Math.floor(w / 3) && S.dirT > 0.3) S.dirT = 0.3;
        // later waves call several groups at once (a surge from different sides)
        for (var sg = 1 + (w >> 3); sg > 0 && S.dirT <= 0 && S.planI < S.planLen; sg--) {
          live = S.nAlive + S.pend;
          if (live + S.planN[S.planI] > Math.max(cap, S.planN[S.planI]) || !addMarker(S, S.planT[S.planI], S.planN[S.planI])) break;
          S.planI++;
          if (sg === 1) S.dirT = waveGap(w, S.diff) * (0.75 + 0.5 * rnd(S, R_DIR));
        }
      }
      // markers count down, then materialize (moving away if you stand on one)
      var ec = eliteChance(S);
      for (var k = 0; k < S.nMark; k++) {
        var seen = inView(S, S.mX[k], S.mY[k], SEEN_PAD);
        if (seen) S.mS[k] += DT;
        S.mT[k] -= DT;
        if (S.mT[k] > 0) continue;
        var mx = S.mX[k], my = S.mY[k], dx = S.px - mx, dy = S.py - my;
        if (dx * dx + dy * dy < SAFE_NEAR * SAFE_NEAR && S.mTr[k] < 3) {
          if (spawnSpot(S, 420, 760)) { S.mX[k] = _sp[0]; S.mY[k] = _sp[1]; }
          S.mT[k] = S.mT0[k] = 0.7; S.mTr[k]++; S.mS[k] = 0;
          ev(S, EV.WARN, S.mX[k], S.mY[k], S.mTy[k], S.mN[k]);
          continue;
        }
        // on screen but only just come into view (a close camera): hold it open until you've had a fair look
        if (seen && S.mS[k] < SEEN_MIN) { S.mT[k] = 0; continue; }
        var t = S.mTy[k], n = S.mN[k], E = S.E, wt = typeCost(t, S.mods);
        for (var j = 0; j < n; j++) {
          var ang = rnd(S, R_SP) * TAU, rad = n > 1 ? 8 + rnd(S, R_SP) * (12 + 5 * Math.min(n, 24)) : 0;
          var i = spawnEnemy(S, t, mx + Math.cos(ang) * rad, my + Math.sin(ang) * rad, false);
          if (i >= 0) {
            E.w[i] = t === T_WARDEN ? Math.max(12, Math.round(S.budget * 0.6)) : wt;
            if (ec > 0 && t !== T_WARDEN && t !== T_GNAT && t !== T_MOTE && rnd(S, R_SP) < ec) makeElite(S, i);
          } else S.wvDone += t === T_WARDEN ? Math.max(12, Math.round(S.budget * 0.6)) : wt;
        }
        S.pend -= n;
        ev(S, EV.SPAWN, mx, my, t, n);
        // remove marker k (swap with last)
        var L = --S.nMark;
        if (k !== L) {
          S.mX[k] = S.mX[L]; S.mY[k] = S.mY[L]; S.mT[k] = S.mT[L]; S.mT0[k] = S.mT0[L];
          S.mTy[k] = S.mTy[L]; S.mN[k] = S.mN[L]; S.mTr[k] = S.mTr[L]; S.mS[k] = S.mS[L];
        }
        k--;
      }
    }

    // ---- spatial hash ----
    function gridBuild(S) {
      var E = S.E, head = S.gHead, next = S.gNext, nb = 0;
      head.fill(-1);
      for (var i = 0; i < E.hi; i++) {
        if (!E.on[i] || buried(E, i)) continue;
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
        if (!E.on[j] || buried(E, j)) continue;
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
        if (!E.on[i] || buried(E, i)) continue;
        var dx = E.x[i] - x, dy = E.y[i] - y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      }
      return best;
    }
    function inView(S, x, y, pad) { return x >= S.vx0 - pad && x <= S.vx1 + pad && y >= S.vy0 - pad && y <= S.vy1 + pad; }
    function fullView(S) { return S.vx0 <= 0 && S.vy0 <= 0 && S.vx1 >= S.W && S.vy1 >= S.H; }
    // auto-aim: the nearest enemy you can see; failing that, the nearest in range
    function aimTarget(S, x, y, maxD) {
      if (fullView(S)) return nearestEnemy(S, x, y, maxD);
      var E = S.E, best = -1, bd = maxD * maxD, vis = -1, vd = maxD * maxD;
      for (var i = 0; i < E.hi; i++) {
        if (!E.on[i] || buried(E, i)) continue;
        var dx = E.x[i] - x, dy = E.y[i] - y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
        if (d < vd && inView(S, E.x[i], E.y[i], 0)) { vd = d; vis = i; }
      }
      return vis >= 0 ? vis : best;
    }
    function setView(S, inp) {
      var x0 = +inp.vx0, y0 = +inp.vy0, x1 = +inp.vx1, y1 = +inp.vy1;
      if (x1 > x0 && y1 > y0) { S.vx0 = x0; S.vy0 = y0; S.vx1 = x1; S.vy1 = y1; }
      else { S.vx0 = 0; S.vy0 = 0; S.vx1 = S.W; S.vy1 = S.H; }
    }
    function updPlayer(S, inp) {
      var st = S.st;
      S.ppx = S.px; S.ppy = S.py;
      if (S.inv > 0) S.inv -= DT;
      if (S.hurtT > 0) S.hurtT -= DT;
      // dash charges: one recharges at a time
      if (S.dashC < st.dashes) {
        if (S.dashCd <= 0) S.dashCd = st.dashCd;
        S.dashCd -= DT;
        if (S.dashCd <= 0) { S.dashC++; S.dashCd = S.dashC < st.dashes ? st.dashCd : 0; }
      } else { S.dashC = st.dashes; S.dashCd = 0; }
      var mx = +inp.mx || 0, my = +inp.my || 0, m = Math.sqrt(mx * mx + my * my);
      if (m > 1) { mx /= m; my /= m; m = 1; }
      // ground: mud and grass slow you, embers burn you if you linger, grass hides you from shooters
      var z = zoneAt(S, S.px, S.py), zm = 1;
      S.zoneP = z; S.hid = z === Z_GRASS ? 1 : 0;
      if (!st.path) { if (z === Z_MUD) zm = 0.62; else if (z === Z_GRASS) zm = 0.9; }
      if (z === Z_EMBER && !st.path && S.phase !== PH_DEAD) {
        S.heat += DT;
        if (S.heat >= 1.2) { S.heat = 0; hurt(S, 1, S.px, S.py + 1); }
      } else if (S.heat > 0) S.heat = Math.max(0, S.heat - 2 * DT);
      // aim: explicit vector, else auto (nearest enemy, with a little lead), else keep
      var ax = +inp.ax || 0, ay = +inp.ay || 0, am = Math.sqrt(ax * ax + ay * ay);
      if (am > 0.2) { S.aimX = ax / am; S.aimY = ay / am; }
      else if (inp.auto) {
        var e = aimTarget(S, S.px, S.py, 620);
        if (e >= 0) {
          var E = S.E, tx = E.x[e] - S.px, ty = E.y[e] - S.py, lead = Math.sqrt(tx * tx + ty * ty) / st.bV * 0.6;
          tx += E.vx[e] * lead; ty += E.vy[e] * lead;
          var tm = Math.sqrt(tx * tx + ty * ty);
          if (tm > 1) { S.aimX = tx / tm; S.aimY = ty / tm; }
        }
      }
      // dash
      if (inp.dash && S.dashC > 0 && S.dashT <= 0) {
        var dx = mx, dy = my, dm = m;
        if (dm < 0.2) { dx = S.aimX; dy = S.aimY; dm = 1; }
        dx /= dm; dy /= dm;
        S.ddx = dx; S.ddy = dy; S.dashT = DASH_T; S.dashN++;
        S.dashC--; if (S.dashCd <= 0) S.dashCd = st.dashCd;
        if (st.dashSafe) S.inv = Math.max(S.inv, DASH_T + 0.08);
        S.pvx = dx * DASH_V; S.pvy = dy * DASH_V;
        if (st.rebound) { S.fireCd = 0; S.critNext = 1; }
        ev(S, EV.DASH, S.px, S.py, Math.atan2(dy, dx), 0);
      }
      if (S.dashT > 0) {
        S.dashT -= DT;
        if (S.dashT <= 0) { S.pvx = S.ddx * st.speed; S.pvy = S.ddy * st.speed; }
      } else {
        var tvx = mx * st.speed * zm, tvy = my * st.speed * zm, acc = (m > 0.05 ? 2600 : 2200) * DT;
        var vx = tvx - S.pvx, vy = tvy - S.pvy, vd = Math.sqrt(vx * vx + vy * vy);
        if (vd > acc) { vx *= acc / vd; vy *= acc / vd; }
        S.pvx += vx; S.pvy += vy;
      }
      S.px += S.pvx * DT; S.py += S.pvy * DT;
      if (S.px < PR) { S.px = PR; if (S.pvx < 0) S.pvx = 0; } else if (S.px > S.W - PR) { S.px = S.W - PR; if (S.pvx > 0) S.pvx = 0; }
      if (S.py < PR) { S.py = PR; if (S.pvy < 0) S.pvy = 0; } else if (S.py > S.H - PR) { S.py = S.H - PR; if (S.pvy > 0) S.pvy = 0; }
      // solids: pushed out, sliding along the surface
      if (S.nO && S.near[cellOf(S, S.px, S.py)] && collide(S, S.px, S.py, PR, _co)) {
        S.px = _co[0]; S.py = _co[1];
        var vn = S.pvx * _co[2] + S.pvy * _co[3];
        if (vn < 0) { S.pvx -= vn * _co[2]; S.pvy -= vn * _co[3]; }
      }
      // fire
      S.firing = inp.fire ? 1 : 0;
      if (S.fireCd > 0) S.fireCd -= DT;
      if (inp.fire && S.fireCd <= 0) {
        fireVolley(S);
        S.fireCd += 1 / (st.rate * (st.rootRate !== 1 && m < 0.1 && S.dashT <= 0 ? st.rootRate : 1));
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
    // bullet flags: 1 crit, 2 homing, 4 shard (bloom/mine), 8 boomerang, 16 rocket
    function fireVolley(S) {
      var st = S.st, n = st.shots, base = Math.atan2(S.aimY, S.aimX), a0 = base - st.spreadA / 2, da = n > 1 ? st.spreadA / (n - 1) : 0;
      var ox = S.px + S.aimX * (PR + 2), oy = S.py + S.aimY * (PR + 2);
      for (var k = 0; k < n; k++) {
        var a = n > 1 ? a0 + da * k : base, crit = S.critNext ? true : rnd(S, R_CB) < st.crit;
        if (st.jitter) a += (rnd(S, R_CB) - 0.5) * 2 * st.jitter;
        var d = st.dmg * (crit ? st.critX : 1), flags = (crit ? 1 : 0) | (st.homing > 0 ? 2 : 0);
        addBullet(S, ox, oy, Math.cos(a) * st.bV, Math.sin(a) * st.bV, st.bR * (crit ? 1.15 : 1), d, st.bLife, st.pierce, st.bounce, flags, crit ? SRC_CRIT : SRC_GUN);
      }
      S.critNext = 0;
      ev(S, EV.SHOT, ox, oy, base, n);
    }
    function heal(S, n) {
      var before = S.hp;
      S.hp = Math.min(S.st.maxHp, S.hp + n);
      if (S.hp > before) { S.healed += S.hp - before; ev(S, EV.HEAL, S.px, S.py, S.hp - before, 0); }
    }
    function safeDash(S) { return S.dashT > 0 && S.st.dashSafe; }
    function hurt(S, dmg, sx, sy) {
      if (S.inv > 0 || safeDash(S) || S.phase === PH_DEAD) return false;
      var dx = S.px - sx, dy = S.py - sy, d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (S.aeg > 0) {
        S.aeg--; S.inv = 0.6;
        ev(S, EV.AEGIS, S.px, S.py, S.aeg, 0);
        return true;
      }
      if (S.st.armor && rnd(S, R_CB) < S.st.armor) {   // Thick Skin: shrugged off
        S.inv = 0.45;
        ev(S, EV.AEGIS, S.px, S.py, S.aeg, 1);
        return true;
      }
      dmg += S.st.extraHurt;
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
    // can a shooter at distance d take a shot at you? (tall grass hides you unless it's close)
    function canSee(S, los, d) { return los && !(S.hid && d > 170); }
    function updEnemies(S) {
      var E = S.E, px = S.px, py = S.py, st = S.st, tick = S.tick, terr = S.nO > 0, W = S.W, H = S.H;
      var frost = st.frost, fr2 = st.frostR * st.frostR, emberD = 6 * (1 + 0.08 * (S.wave - 1));
      // the last few of a wave press in: the kinds that keep their distance come much closer
      var pf = S.planI >= S.planLen && S.pend === 0 && S.nAlive <= 8 ? 0.45 : 1;
      for (var i = 0; i < E.hi; i++) {
        if (!E.on[i]) continue;
        var t = E.t[i], T = TYPES[t];
        E.px[i] = E.x[i]; E.py[i] = E.y[i];
        if (E.fl[i] > 0) E.fl[i] -= DT;
        if (E.ot[i] > 0) E.ot[i] -= DT;
        if (E.bt[i] > 0) E.bt[i] -= DT;
        var dx = px - E.x[i], dy = py - E.y[i], d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1, ux = dx / d, uy = dy / d;
        var under = buried(E, i), mul = 1;
        if (!under) {
          if (E.slow[i] > 0) { E.slow[i] -= DT; mul *= 1 - st.stun; }
          if (frost && d2 < fr2) mul *= 1 - frost;
          var z = S.nZ ? S.zone[cellOf(S, E.x[i], E.y[i])] : 0;
          if (z === Z_MUD) mul *= 0.6;
          else if (z === Z_EMBER && (tick + i) % 15 === 0) { dmgEnemy(S, i, emberD, SRC_TERRAIN, false, 0, 0, true); if (!E.on[i]) continue; }
          if (E.psn[i] > 0) {
            E.psn[i] -= DT;
            if ((tick + i) % 30 === 0) { dmgEnemy(S, i, E.pd[i] * 0.5, SRC_VENOM, false, 0, 0, true); if (!E.on[i]) continue; }
            if (E.psn[i] <= 0) E.pd[i] = 0;
          }
        }
        var los = under ? 1 : chase(S, E.x[i], E.y[i], ux, uy), fx = under ? ux : _cd[0], fy = under ? uy : _cd[1];
        var spd = E.spd[i], acc = T.acc;
        switch (t) {
          case T_NIB: case T_BUD: case T_SLAB:
            steer(E, i, fx * spd, fy * spd, acc);
            break;
          case T_MOTE: case T_GNAT: {
            E.b[i] += DT * (t === T_GNAT ? 7 : 5);
            var wv = Math.sin(E.b[i]) * (t === T_GNAT ? 0.8 : 0.65) * E.c[i];
            steer(E, i, (fx - fy * wv) * spd, (fy + fx * wv) * spd, acc);
            break;
          }
          case T_POD: {
            E.b[i] += DT * 2;
            var pw = Math.sin(E.b[i]) * 0.35;
            steer(E, i, (fx - fy * pw) * spd, (fy + fx * pw) * spd, acc);
            break;
          }
          case T_LAMP: {
            if (!los) steer(E, i, fx * spd, fy * spd, acc);
            else {
              var rad = d > 330 * pf ? 1 : d < 210 * pf ? -1 : 0, sx = -uy * E.c[i] * 0.6, sy = ux * E.c[i] * 0.6;
              steer(E, i, (ux * rad + sx) * spd, (uy * rad + sy) * spd, acc);
              if (E.col[i] || E.x[i] < 60 || E.x[i] > W - 60 || E.y[i] < 60 || E.y[i] > H - 60) { if (rnd(S, R_AI) < 0.01) E.c[i] = -E.c[i]; }
            }
            E.a[i] -= DT;
            if (E.a[i] <= 0) {
              if (d < 560 && canSee(S, los, d)) {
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
              steer(E, i, fx * spd, fy * spd, acc);
              E.a[i] -= DT;
              if (d < 290 && los && E.a[i] <= 0) {
                E.st[i] = 1; E.b[i] = 0.85 * (S.diff === 'easy' ? 1.2 : 1); E.dx[i] = ux; E.dy[i] = uy;
                ev(S, EV.TELE, E.x[i], E.y[i], t, E.b[i]);
              }
            } else if (s === 1) {
              steer(E, i, 0, 0, 900);
              E.b[i] -= DT;
              if (E.b[i] <= 0) { E.st[i] = 2; E.b[i] = 0.55; E.vx[i] = E.dx[i] * 540 * S.D.spd; E.vy[i] = E.dy[i] * 540 * S.D.spd; }
            } else if (s === 2) {
              E.b[i] -= DT;
              var hitWall = E.col[i] || E.x[i] <= E.r[i] + 1 || E.x[i] >= W - E.r[i] - 1 || E.y[i] <= E.r[i] + 1 || E.y[i] >= H - E.r[i] - 1;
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
              if (!los) steer(E, i, fx * spd, fy * spd, acc);
              else {
                var tx = -uy * E.c[i], ty = ux * E.c[i], rc = clamp((d - R) / 60, -1, 1);
                steer(E, i, (tx * 0.85 + ux * rc) * spd, (ty * 0.85 + uy * rc) * spd, acc);
              }
              E.a[i] -= DT;
              if (E.a[i] <= 0 && d < 300 && los) { E.st[i] = 1; E.b[i] = 0.42; }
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
            if (!los || d > 700) steer(E, i, fx * spd, fy * spd, acc);
            else {   // hover about 380 from you
              var want = d - 380 * pf, hx = ux * clamp(want / 80, -1, 1) - uy * E.c[i] * 0.3, hy = uy * clamp(want / 80, -1, 1) + ux * E.c[i] * 0.3;
              steer(E, i, hx * spd, hy * spd, acc);
            }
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
          case T_DELVER: {
            // 0 burrowed (straight at you, under everything) → 1 surfacing (a warm ring) → 2 up and chasing → 3 digging back in
            var ds = E.st[i];
            if (ds === 0) {
              var bs = d < 100 ? -0.8 : 1.25;   // overshot (it can't come up right under you): back off to surfacing range
              steer(E, i, (ux * bs - uy * 0.3) * spd, (uy * bs + ux * 0.3) * spd, acc);
              E.a[i] -= DT;
              var dc = cellOf(S, E.x[i], E.y[i]);
              // it comes up only on open ground with a clear line to you (so never on the far side of a wall)
              if (E.a[i] <= 0 && d < 170 && d > 80 && !S.blk[dc] && (!terr || S.los[dc]) && !solidAt(S, E.x[i], E.y[i], E.r[i] + 2)) {
                E.st[i] = 1; E.b[i] = 0.75 * (S.diff === 'easy' ? 1.2 : 1); E.vx[i] = 0; E.vy[i] = 0;
                ev(S, EV.SURFACE, E.x[i], E.y[i], t, E.b[i]);
              }
            } else if (ds === 1) {
              steer(E, i, 0, 0, 1400);
              E.b[i] -= DT;
              if (E.b[i] <= 0) { E.st[i] = 2; E.b[i] = 3.2; }
            } else if (ds === 2) {
              steer(E, i, fx * spd, fy * spd, acc);
              E.b[i] -= DT;
              if (E.b[i] <= 0) { E.st[i] = 3; E.b[i] = 0.45; }
            } else {
              steer(E, i, 0, 0, 1400);
              E.b[i] -= DT;
              if (E.b[i] <= 0) { E.st[i] = 0; E.a[i] = 1.6 + rnd(S, R_AI); }
            }
            break;
          }
          case T_SPIRE: {
            // 0 keeping its range (480–560), reloading → 1 aiming: a warm sight line that tracks you, locks, then a fast shot
            if (E.st[i] === 0) {
              if (!los || d > 640) steer(E, i, fx * spd, fy * spd, acc);
              else {
                var keep = d < 400 * pf ? -1 : d > 560 * pf ? 1 : 0;
                steer(E, i, (ux * keep - uy * E.c[i] * 0.45) * spd, (uy * keep + ux * E.c[i] * 0.45) * spd, acc);
                if (E.col[i] && rnd(S, R_AI) < 0.02) E.c[i] = -E.c[i];
              }
              E.a[i] -= DT;
              if (E.a[i] <= 0 && d < 700 && canSee(S, los, d)) {
                E.st[i] = 1; E.b[i] = 1.0 * (S.diff === 'easy' ? 1.25 : 1); E.dx[i] = ux; E.dy[i] = uy;
                ev(S, EV.TELE, E.x[i], E.y[i], t, E.b[i]);
              }
            } else {
              steer(E, i, 0, 0, 900);
              E.b[i] -= DT;
              if (E.b[i] > 0.3) {   // still tracking
                var tk = 1 - Math.exp(-DT * 3.2), ndx = E.dx[i] + (ux - E.dx[i]) * tk, ndy = E.dy[i] + (uy - E.dy[i]) * tk, nm = Math.sqrt(ndx * ndx + ndy * ndy) || 1;
                E.dx[i] = ndx / nm; E.dy[i] = ndy / nm;
                if (!canSee(S, los, d)) { E.st[i] = 0; E.a[i] = 0.8; }
              } else if (E.b[i] <= 0) {
                eShot(S, E.x[i] + E.dx[i] * 16, E.y[i] + E.dy[i] * 16, Math.atan2(E.dy[i], E.dx[i]), 470, 5);
                ev(S, EV.ESHOT, E.x[i], E.y[i], t, 0);
                E.st[i] = 0; E.a[i] = (2.6 + rnd(S, R_AI)) * fireScale(S);
              }
            }
            break;
          }
          case T_WARDEN:
            updWarden(S, i, dx, dy, d, ux, uy, fx, fy, los);
            break;
        }
        // integrate (velocity, slowed by mud/frost/concussion, + decaying knockback), keep inside the wall and out of solids
        E.x[i] += (E.vx[i] * mul + E.kx[i]) * DT; E.y[i] += (E.vy[i] * mul + E.ky[i]) * DT;
        E.kx[i] *= 0.86; E.ky[i] *= 0.86;
        var r = E.r[i];
        if (E.x[i] < r) { E.x[i] = r; if (E.vx[i] < 0) E.vx[i] = 0; } else if (E.x[i] > W - r) { E.x[i] = W - r; if (E.vx[i] > 0) E.vx[i] = 0; }
        if (E.y[i] < r) { E.y[i] = r; if (E.vy[i] < 0) E.vy[i] = 0; } else if (E.y[i] > H - r) { E.y[i] = H - r; if (E.vy[i] > 0) E.vy[i] = 0; }
        E.col[i] = 0;
        if (terr && !under) solidPush(S, i);
      }
    }
    function solidPush(S, i) {
      var E = S.E;
      if (!S.near[cellOf(S, E.x[i], E.y[i])] && E.r[i] <= 30) return;
      if (!collide(S, E.x[i], E.y[i], E.r[i], _co)) return;
      E.x[i] = _co[0]; E.y[i] = _co[1]; E.col[i] = 1;
      var vn = E.vx[i] * _co[2] + E.vy[i] * _co[3];
      if (vn < 0) { E.vx[i] -= vn * _co[2]; E.vy[i] -= vn * _co[3]; }
      var kn = E.kx[i] * _co[2] + E.ky[i] * _co[3];
      if (kn < 0) { E.kx[i] -= kn * _co[2]; E.ky[i] -= kn * _co[3]; }
    }
    // Warden: idle → telegraph → attack → recover. States: 0 idle, 1 ring tele, 2 lunge tele, 3 lunge,
    // 4 spiral tele, 5 spiral, 6 summon tele, 7 recover. pat = last pattern (0 ring, 1 lunge, 2 spiral, 3 summon).
    var W_TELE = [0.9, 0.85, 0.6, 0.7];
    function updWarden(S, i, dx, dy, d, ux, uy, fx, fy, los) {
      var E = S.E, s = E.st[i], bn = Math.max(1, Math.floor(S.wave / 5)), spd = E.spd[i];
      if (s === 0) {
        if (!los) steer(E, i, fx * spd, fy * spd, 260);
        else {
          var want = d - 240, k = clamp(want / 100, -1, 1);
          steer(E, i, (ux * k - uy * E.c[i] * 0.5) * spd, (uy * k + ux * E.c[i] * 0.5) * spd, 260);
        }
        E.a[i] -= DT;
        if (E.a[i] <= 0 && los) {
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
        var r = E.r[i], wall = E.col[i] || E.x[i] <= r + 1 || E.x[i] >= S.W - r - 1 || E.y[i] <= r + 1 || E.y[i] >= S.H - r - 1;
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
    // separation: overlapping enemies push apart (heavier ones move less); far-off crowds settle every other tick
    function separate(S) {
      var E = S.E, buf = S.qa, odd = S.tick & 1, px = S.px, py = S.py;
      for (var i = 0; i < E.hi; i++) {
        if (!E.on[i] || buried(E, i)) continue;
        var ox = E.x[i] - px, oy = E.y[i] - py;
        if ((i & 1) === odd && ox * ox + oy * oy > 1400 * 1400) continue;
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
      var terr = S.nO > 0;
      for (var q = 0; q < E.hi; q++) {
        if (!E.on[q]) continue;
        var r = E.r[q];
        E.x[q] = clamp(E.x[q], r, S.W - r); E.y[q] = clamp(E.y[q], r, S.H - r);
        if (terr && !buried(E, q)) solidPush(S, q);
      }
    }

    // ---- damage, kills, drops ----
    // silent: damage over time (embers, venom) — no flash, no event, no knockback
    function dmgEnemy(S, i, dmg, src, crit, nx, ny, silent) {
      var E = S.E, st = S.st;
      if (!E.on[i] || E.hp[i] <= 0) return false;
      var direct = src !== SRC_TERRAIN && src !== SRC_VENOM;
      if (direct) {
        var m = 1;
        if (st.opener && E.hp[i] >= E.max[i]) m += st.opener;
        if (st.focus || st.brawl) {
          var ex = E.x[i] - S.px, ey = E.y[i] - S.py, e2 = ex * ex + ey * ey;
          if (st.focus && e2 > 90000) m += st.focus;
          if (st.brawl && e2 < 22500) m += st.brawl;
        }
        if (st.berserk) m += st.berserk * Math.max(0, st.maxHp - S.hp);
        dmg *= m;
      }
      var real = Math.min(dmg, E.hp[i]);
      E.hp[i] -= dmg;
      S.dmgBy[src] += real;
      if (!silent) {
        E.fl[i] = 0.09;
        var kb = TYPES[E.t[i]].kb * (E.t[i] === T_RAM && E.st[i] === 2 ? 0 : 1) * st.knock * (E.el[i] ? 0.5 : 1);
        if (kb > 0 && (nx || ny)) { E.kx[i] += nx * 70 * kb; E.ky[i] += ny * 70 * kb; }
        ev(S, EV.HIT, E.x[i], E.y[i], real, (crit ? 1 : 0) + (src >= SRC_ORBIT && src !== SRC_BLOOM ? 2 : 0));
      }
      if (E.hp[i] <= 0) { killEnemy(S, i, src); return true; }
      if (st.exec && direct && E.hp[i] < E.max[i] * st.exec * (E.t[i] === T_WARDEN ? 0.34 : 1)) {   // Reaper
        S.dmgBy[src] += E.hp[i]; E.hp[i] = 0;
        killEnemy(S, i, src);
        return true;
      }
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
      if (S.st.crystal) { S.crys += whole; while (S.crys >= S.st.crystal) { S.crys -= S.st.crystal; heal(S, 1); } }
    }
    function killEnemy(S, i, src) {
      var E = S.E, t = E.t[i], T = TYPES[t], x = E.x[i], y = E.y[i], st = S.st, el = E.el[i];
      E.on[i] = 0; E.hp[i] = 0;
      S.dead[S.nDead++] = i;
      S.nAlive--;
      S.kills++; S.killsBy[t]++;
      S.combo++; S.comboT = st.comboT;
      if (S.combo > S.bestCombo) S.bestCombo = S.combo;
      var mult = comboMult(S.combo);
      if (mult > S.bestMult) S.bestMult = mult;
      var M = S.mods, sc = Math.round(T.score * mult * S.D.score * (M.brisk ? 1.15 : 1) * (M.tough ? 1.2 : 1) * (E.sum[i] ? 0.5 : 1) * st.scoreMul * (el ? 3 : 1));
      S.score += sc;
      S.wvDone += E.w[i];
      // drops
      if (!E.sum[i]) {
        var g = T.gems * st.greed * (el ? 3 : 1), n = Math.floor(g) + (rnd(S, R_CB) < g - Math.floor(g) ? 1 : 0);
        if (n >= 6) { var big = Math.floor(n / 5); for (var b = 0; b < big; b++) dropGem(S, x, y, 1, 5); n -= big * 5; }
        for (var k = 0; k < n; k++) dropGem(S, x, y, 0, 1);
        var hc = (t === T_MOTE || t === T_BUD || t === T_GNAT ? 0.008 : 0.022) * (M.bounty ? 2 : 1) * (S.hp <= 2 ? 1.6 : 1) * st.healDrop * (el ? 4 : 1);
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
      if (st.bloom && src !== SRC_BLOOM) {
        var bn = st.bloom, ba = rnd(S, R_CB) * TAU;
        for (var k2 = 0; k2 < bn; k2++) {
          var aa = ba + TAU * k2 / bn;
          addBullet(S, x, y, Math.cos(aa) * 420, Math.sin(aa) * 420, 3.5, st.dmg * 0.45, 0.32, 0, 0, 4, SRC_BLOOM);
        }
      }
      if (st.mendN) { S.mendK++; if (S.mendK >= st.mendN) { S.mendK = 0; heal(S, 1); } }
      if (st.vampN) { S.vampK++; if (S.vampK >= st.vampN) { S.vampK = 0; heal(S, 1); } }
      ev(S, EV.KILL, x, y, t, sc + (el ? 0.5 : 0));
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
    // a burst: everything within R takes dmg, shoved out (Singularity: dragged in)
    function blast(S, x, y, R, dmg, src) {
      var E = S.E, buf = S.qb, n = query(S, x, y, R, buf), pull = src === SRC_BLAST && S.st.rocketPull;
      for (var k = 0; k < n; k++) {
        var j = buf[k];
        if (!E.on[j]) continue;
        var dx = E.x[j] - x, dy = E.y[j] - y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        dmgEnemy(S, j, dmg, src, false, pull ? 0 : dx / d, pull ? 0 : dy / d);
        if (pull && E.on[j] && E.t[j] !== T_WARDEN) { E.kx[j] -= dx / d * 260; E.ky[j] -= dy / d * 260; }
      }
      ev(S, EV.BLAST, x, y, R, src);
    }

    // ---- player shots ----
    function updBullets(S) {
      var B = S.B, E = S.E, buf = S.qa, st = S.st, terr = S.nO > 0, W = S.W, H = S.H;
      for (var i = 0; i < B.hi; i++) {
        if (!B.on[i]) continue;
        B.px[i] = B.x[i]; B.py[i] = B.y[i];
        var f = B.f[i];
        // homing (Seeker; rockets always): re-target every 6 ticks, turn toward the target
        if (((f & 2) && st.homing > 0) || (f & 16)) {
          if (++B.rt[i] >= 6) {
            B.rt[i] = 0;
            var n0 = query(S, B.x[i], B.y[i], f & 16 ? 320 : 220, S.qb), best = -1, bd = 1e12, vx0 = B.vx[i], vy0 = B.vy[i];
            for (var k0 = 0; k0 < n0; k0++) {
              var j0 = S.qb[k0], ex = E.x[j0] - B.x[i], ey = E.y[j0] - B.y[i];
              if (ex * vx0 + ey * vy0 < 0) continue;     // only ahead
              var dd = ex * ex + ey * ey;
              if (dd < bd) { bd = dd; best = j0; }
            }
            if (best >= 0 || !(f & 16)) { B.tg[i] = best; B.tgu[i] = best >= 0 ? E.uid[best] : 0; }
          }
          var tg = B.tg[i];
          if (tg >= 0 && E.on[tg] && E.uid[tg] === B.tgu[i]) {
            var cur = Math.atan2(B.vy[i], B.vx[i]), want = Math.atan2(E.y[tg] - B.y[i], E.x[tg] - B.x[i]), da = want - cur;
            while (da > Math.PI) da -= TAU;
            while (da < -Math.PI) da += TAU;
            var turn = (f & 16 ? 3.4 : st.homing) * DT;
            if (da > turn) da = turn; else if (da < -turn) da = -turn;
            var sp = Math.sqrt(B.vx[i] * B.vx[i] + B.vy[i] * B.vy[i]), na = cur + da;
            B.vx[i] = Math.cos(na) * sp; B.vy[i] = Math.sin(na) * sp;
          }
        }
        // boomerang: out, then back to you
        if (f & 8) {
          if (B.l[i] < B.l0[i] * 0.52) {
            var bx = S.px - B.x[i], by = S.py - B.y[i], bm = Math.sqrt(bx * bx + by * by) || 1;
            if (bm < 20) { pfree(B, i); continue; }
            B.vx[i] = bx / bm * 560; B.vy[i] = by / bm * 560;
          }
        }
        B.x[i] += B.vx[i] * DT; B.y[i] += B.vy[i] * DT; B.l[i] -= DT;
        var r = B.r[i], gone = B.l[i] <= 0;
        if (f & 8) {
          if (gone || B.x[i] < -60 || B.y[i] < -60 || B.x[i] > W + 60 || B.y[i] > H + 60) { pfree(B, i); continue; }
          var nb = query(S, B.x[i], B.y[i], r, buf);
          for (var kb = 0; kb < nb; kb++) {
            var jb = buf[kb];
            if (!E.on[jb] || E.bt[jb] > 0) continue;
            E.bt[jb] = 0.3;
            dmgEnemy(S, jb, B.d[i], SRC_BOOM, false, B.vx[i] / 560, B.vy[i] / 560);
          }
          continue;
        }
        if (gone && (f & 16)) { blast(S, B.x[i], B.y[i], st.rocketR, B.d[i], SRC_BLAST); pfree(B, i); continue; }
        if (!gone && (B.x[i] < r || B.x[i] > W - r || B.y[i] < r || B.y[i] > H - r)) {
          if (f & 16) { blast(S, clamp(B.x[i], 0, W), clamp(B.y[i], 0, H), st.rocketR, B.d[i], SRC_BLAST); pfree(B, i); continue; }
          if (B.bo[i] > 0) {
            B.bo[i]--;
            if (B.x[i] < r) { B.x[i] = 2 * r - B.x[i]; B.vx[i] = -B.vx[i]; } else if (B.x[i] > W - r) { B.x[i] = 2 * (W - r) - B.x[i]; B.vx[i] = -B.vx[i]; }
            if (B.y[i] < r) { B.y[i] = 2 * r - B.y[i]; B.vy[i] = -B.vy[i]; } else if (B.y[i] > H - r) { B.y[i] = 2 * (H - r) - B.y[i]; B.vy[i] = -B.vy[i]; }
            B.h1[i] = 0; B.h2[i] = 0; B.l[i] = Math.max(B.l[i], B.l0[i] * 0.6);
            if (st.razor) B.d[i] *= 1 + st.razor;
            ev(S, EV.BOUNCE, B.x[i], B.y[i], 0, 0);
          } else gone = true;
        }
        // terrain: rockets burst, Ricochet bounces off the surface, anything else stops
        if (!gone && terr && S.near[cellOf(S, B.x[i], B.y[i])] && solidDist(S, B.x[i], B.y[i]) < r) {
          if (f & 16) { blast(S, B.x[i], B.y[i], st.rocketR, B.d[i], SRC_BLAST); pfree(B, i); continue; }
          if (B.bo[i] > 0 && collide(S, B.x[i], B.y[i], r, _co)) {
            B.bo[i]--;
            var nx0 = _co[2], ny0 = _co[3], vn = B.vx[i] * nx0 + B.vy[i] * ny0;
            if (vn < 0) { B.vx[i] -= 2 * vn * nx0; B.vy[i] -= 2 * vn * ny0; }
            B.x[i] = _co[0]; B.y[i] = _co[1];
            B.h1[i] = 0; B.h2[i] = 0; B.l[i] = Math.max(B.l[i], B.l0[i] * 0.6);
            if (st.razor) B.d[i] *= 1 + st.razor;
            ev(S, EV.BOUNCE, B.x[i], B.y[i], 0, 0);
          } else { ev(S, EV.BOUNCE, B.x[i], B.y[i], 1, 0); gone = true; }
        }
        if (gone) { pfree(B, i); continue; }
        var n = query(S, B.x[i], B.y[i], r, buf);
        if (!n) continue;
        var sp2 = Math.sqrt(B.vx[i] * B.vx[i] + B.vy[i] * B.vy[i]) || 1, nx = B.vx[i] / sp2, ny = B.vy[i] / sp2, src = B.s[i];
        if (f & 16) {
          var first = -1;
          for (var kr = 0; kr < n; kr++) if (E.on[buf[kr]]) { first = buf[kr]; break; }
          if (first >= 0) { blast(S, B.x[i], B.y[i], st.rocketR, B.d[i], SRC_BLAST); pfree(B, i); }
          continue;
        }
        var gun = src === SRC_GUN || src === SRC_CRIT || src === SRC_DRONE;
        for (var k = 0; k < n; k++) {
          var j = buf[k];
          if (!E.on[j]) continue;
          var u = E.uid[j];
          if (u === B.h1[i] || u === B.h2[i]) continue;
          var crit = (f & 1) === 1;
          if (gun && st.venom) { E.psn[j] = 3; var pd = B.d[i] * st.venom; if (pd > E.pd[j]) E.pd[j] = pd; }
          if (gun && st.stun) E.slow[j] = 0.6;
          dmgEnemy(S, j, B.d[i], src, crit, nx, ny);
          if (crit && st.arc && src === SRC_CRIT) arc(S, j, B.d[i]);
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
      var E = S.E, buf = S.qa, Q = S.Q, dmg = (12 + 0.6 * S.st.dmg) * S.st.orbD;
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
    // ---- weapons (each on its own timer) ----
    var _hit = new Int32Array(24);
    function chainBolt(S) {
      var E = S.E, buf = S.qb, st = S.st, n = query(S, S.px, S.py, 330, buf), best = -1, bd = 1e12, k, j, dx, dy, d;
      for (k = 0; k < n; k++) { j = buf[k]; if (!E.on[j]) continue; dx = E.x[j] - S.px; dy = E.y[j] - S.py; d = dx * dx + dy * dy; if (d < bd) { bd = d; best = j; } }
      if (best < 0) return false;
      var lx = S.px, ly = S.py, cur = best, nh = 0, hops = Math.min(_hit.length, st.chainN + 1);
      for (var h = 0; h < hops && cur >= 0; h++) {
        _hit[nh++] = E.uid[cur];
        var x = E.x[cur], y = E.y[cur];
        ev(S, EV.ARC, lx, ly, x, y);
        dmgEnemy(S, cur, st.chainD, SRC_CHAIN, false, 0, 0);
        lx = x; ly = y;
        var m = query(S, x, y, 150, buf), nb = -1, nd = 1e12;
        for (k = 0; k < m; k++) {
          j = buf[k];
          if (!E.on[j]) continue;
          var seen = false;
          for (var q = 0; q < nh; q++) if (_hit[q] === E.uid[j]) { seen = true; break; }
          if (seen) continue;
          dx = E.x[j] - x; dy = E.y[j] - y; d = dx * dx + dy * dy;
          if (d < nd) { nd = d; nb = j; }
        }
        cur = nb;
      }
      return true;
    }
    function nova(S) {
      var E = S.E, buf = S.qb, st = S.st, R = st.novaR, n = query(S, S.px, S.py, R, buf);
      for (var k = 0; k < n; k++) {
        var j = buf[k];
        if (!E.on[j]) continue;
        var dx = E.x[j] - S.px, dy = E.y[j] - S.py, d = Math.sqrt(dx * dx + dy * dy) || 1;
        dmgEnemy(S, j, st.novaD, SRC_NOVA, false, dx / d, dy / d);
        if (E.on[j] && E.t[j] !== T_WARDEN) { E.kx[j] += dx / d * 240 * TYPES[E.t[j]].kb; E.ky[j] += dy / d * 240 * TYPES[E.t[j]].kb; }
      }
      ev(S, EV.NOVA, S.px, S.py, R, 0);
    }
    var FLAME_COS = Math.cos(0.5);
    function flame(S) {
      var E = S.E, buf = S.qb, st = S.st, R = st.flameR, ax = S.aimX, ay = S.aimY;
      var n = query(S, S.px + ax * R * 0.5, S.py + ay * R * 0.5, R * 0.62, buf);
      for (var k = 0; k < n; k++) {
        var j = buf[k];
        if (!E.on[j]) continue;
        var dx = E.x[j] - S.px, dy = E.y[j] - S.py, d = Math.sqrt(dx * dx + dy * dy) || 1, along = dx * ax + dy * ay;
        if (d - E.r[j] > R || (along + E.r[j]) < d * FLAME_COS) continue;
        if (st.flamePsn) { E.psn[j] = 3; if (st.flameD * 2 > E.pd[j]) E.pd[j] = st.flameD * 2; }
        dmgEnemy(S, j, st.flameD, SRC_FLAME, false, ax * 0.4, ay * 0.4);
      }
      S.flmT = 0.16;
    }
    function dropMine(S) {
      if (S.nMn >= S.st.mineMax) return;
      var k = S.nMn++;
      S.mnX[k] = S.px; S.mnY[k] = S.py; S.mnT[k] = 0.6;
      ev(S, EV.MINE, S.px, S.py, 0, 0);
    }
    function updMines(S) {
      var st = S.st, E = S.E;
      for (var k = 0; k < S.nMn; k++) {
        if (S.mnT[k] > 0) { S.mnT[k] -= DT; continue; }
        var n = query(S, S.mnX[k], S.mnY[k], 24, S.qb), hit = false;
        for (var q = 0; q < n; q++) if (E.on[S.qb[q]]) { hit = true; break; }
        if (!hit) continue;
        var x = S.mnX[k], y = S.mnY[k];
        blast(S, x, y, st.mineR, st.mineD, SRC_MINE);
        if (st.mineShard) for (var s = 0; s < 6; s++) { var a = TAU * s / 6 + 0.3; addBullet(S, x, y, Math.cos(a) * 420, Math.sin(a) * 420, 3.5, st.dmg * 0.6, 0.4, 1, 0, 4, SRC_MINE); }
        var L = --S.nMn;
        S.mnX[k] = S.mnX[L]; S.mnY[k] = S.mnY[L]; S.mnT[k] = S.mnT[L];
        k--;
      }
    }
    function throwBoom(S) {
      var st = S.st, n = st.boom, base = Math.atan2(S.aimY, S.aimX);
      for (var k = 0; k < n; k++) {
        var a = base + (k - (n - 1) / 2) * 0.4;
        addBullet(S, S.px, S.py, Math.cos(a) * 520, Math.sin(a) * 520, 8, st.boomD, 1.15, 0, 0, 8, SRC_BOOM);
      }
    }
    function lance(S) {
      var st = S.st, E = S.E, buf = S.qb, ax = S.aimX, ay = S.aimY, x0 = S.px + ax * (PR + 4), y0 = S.py + ay * (PR + 4), ex = x0, ey = y0;
      S.lzN++;
      for (var s = 0; s <= st.laserLen; s += 20) {
        var x = x0 + ax * s, y = y0 + ay * s;
        if (x < 0 || y < 0 || x > S.W || y > S.H) break;
        if (S.nO && S.near[cellOf(S, x, y)] && solidDist(S, x, y) < 3) break;
        ex = x; ey = y;
        var n = query(S, x, y, 10, buf);
        for (var k = 0; k < n; k++) {
          var j = buf[k];
          if (!E.on[j] || E.lz[j] === S.lzN) continue;
          E.lz[j] = S.lzN;
          dmgEnemy(S, j, st.laserD, SRC_LASER, false, ax, ay);
        }
      }
      ev(S, EV.LASER, x0, y0, ex, ey);
    }
    function rocket(S) {
      var e = aimTarget(S, S.px, S.py, 640);
      if (e < 0) return false;
      var E = S.E, a = Math.atan2(E.y[e] - S.py, E.x[e] - S.px), i = addBullet(S, S.px, S.py, Math.cos(a) * 430, Math.sin(a) * 430, 6, S.st.rocketD, 1.7, 0, 0, 16, SRC_BLAST);
      if (i >= 0) { S.B.tg[i] = e; S.B.tgu[i] = E.uid[e]; }
      return true;
    }
    function dronePos(S, k, out) {
      var n = S.st.drones || 1, a = -S.orbA * 0.7 + TAU * k / n;
      out[0] = S.px + Math.cos(a) * 30; out[1] = S.py + Math.sin(a) * 30;
    }
    function droneShot(S) {
      var st = S.st, E = S.E, buf = S.qb, k = S.droneK % st.drones;
      S.droneK = (S.droneK + 1) % 6;
      dronePos(S, k, _op);
      var x = _op[0], y = _op[1], n = query(S, x, y, 460, buf), best = -1, bd = 1e12;
      for (var q = 0; q < n; q++) {
        var j = buf[q];
        if (!E.on[j]) continue;
        var dx = E.x[j] - x, dy = E.y[j] - y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = j; }
      }
      if (best < 0) return;
      var tx = E.x[best] - x, ty = E.y[best] - y, lead = Math.sqrt(bd) / 600 * 0.6;
      tx += E.vx[best] * lead; ty += E.vy[best] * lead;
      var a = Math.atan2(ty, tx);
      addBullet(S, x, y, Math.cos(a) * 600, Math.sin(a) * 600, 3.4, st.droneD, 0.85, st.dronePierce, 0, 0, SRC_DRONE);
    }
    function updWeapons(S) {
      var st = S.st;
      if (S.phase === PH_DEAD) return;
      var fight = S.nAlive > 0;
      if (S.flmT > 0) S.flmT -= DT;
      if (st.chainN) { S.wChain -= DT; if (S.wChain <= 0 && fight) S.wChain = chainBolt(S) ? st.chainCd : 0.2; }
      if (st.nova) { S.wNova -= DT; if (S.wNova <= 0 && fight) { nova(S); S.wNova = st.novaCd; } }
      if (st.flame && S.firing) { if (--S.wFlame <= 0) { S.wFlame = 5; flame(S); } }
      if (st.mines) { S.wMine -= DT; if (S.wMine <= 0 && fight) { dropMine(S); S.wMine = st.mineCd; } }
      if (S.nMn) updMines(S);
      if (st.boom) { S.wBoom -= DT; if (S.wBoom <= 0 && S.firing && fight) { throwBoom(S); S.wBoom = st.boomCd; } }
      if (st.laser) { S.wLaser -= DT; if (S.wLaser <= 0 && S.firing && fight) { lance(S); S.wLaser = st.laserCd; } }
      if (st.rocket) { S.wRocket -= DT; if (S.wRocket <= 0 && fight) S.wRocket = rocket(S) ? st.rocketCd : 0.25; }
      if (st.drones) { S.wDrone -= DT; if (S.wDrone <= 0 && fight) { droneShot(S); S.wDrone = st.droneCd / st.drones; } }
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
      var Q = S.Q, px = S.px, py = S.py, terr = S.nO > 0, W = S.W, H = S.H;
      for (var i = 0; i < Q.hi; i++) {
        if (!Q.on[i]) continue;
        Q.px[i] = Q.x[i]; Q.py[i] = Q.y[i];
        Q.x[i] += Q.vx[i] * DT; Q.y[i] += Q.vy[i] * DT; Q.l[i] -= DT;
        var r = Q.r[i];
        if (Q.l[i] <= 0 || Q.x[i] < -r || Q.x[i] > W + r || Q.y[i] < -r || Q.y[i] > H + r) { pfree(Q, i); continue; }
        if (terr && S.near[cellOf(S, Q.x[i], Q.y[i])] && solidDist(S, Q.x[i], Q.y[i]) < r * 0.5) { ev(S, EV.BLOCK, Q.x[i], Q.y[i], 1, 0); pfree(Q, i); continue; }
        var dx = Q.x[i] - px, dy = Q.y[i] - py, rr = r + PR - 3;
        if (dx * dx + dy * dy < rr * rr) {
          if (S.inv > 0 || safeDash(S)) continue;   // passes through while you're safe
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
      var G = S.G, px = S.px, py = S.py, mag = S.phase === PH_CLEAR ? 1e9 : S.st.magnet, mag2 = mag * mag, terr = S.nO > 0;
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
        G.x[i] = clamp(G.x[i] + G.vx[i] * DT, 4, S.W - 4); G.y[i] = clamp(G.y[i] + G.vy[i] * DT, 4, S.H - 4);
        // a loose gem never rests inside a rock (pulled ones fly straight to you, over anything)
        if (terr && !G.pull[i] && S.near[cellOf(S, G.x[i], G.y[i])] && collide(S, G.x[i], G.y[i], 6, _co)) { G.x[i] = _co[0]; G.y[i] = _co[1]; G.vx[i] = 0; G.vy[i] = 0; }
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
    function reqMet(S, U) {
      if (!U.req) return true;
      for (var k = 0; k < U.req.length; k++) if ((S.up[UP[U.req[k][0]]] || 0) < U.req[k][1]) return false;
      return true;
    }
    function offerWeight(S, u) {
      var U = UPGRADES[u];
      if (S.up[u] >= U.max) return 0;
      if (U.id === 'patch' && S.hp >= S.st.maxHp) return 0;
      if (U.cat === 'evo') return reqMet(S, U) ? 120 * (S.mods.lucky ? 2 : 1) : 0;
      if (U.cat === 'pact') {
        if (S.wave < 2) return 0;
        if ((U.id === 'p_glass' || U.id === 'p_blood') && S.st.maxHp <= 3) return 0;
        return 9;
      }
      var w = RARITY[U.rar].w;
      if (U.rar === 3) w = (w + Math.min(10, S.wave * 0.5)) * (S.mods.lucky ? 3 : 1);
      if (U.id === 'patch') w = S.hp <= S.st.maxHp / 2 ? 60 : 20;
      return w;
    }
    function offered(S, n, u) { for (var k = 0; k < n; k++) if (S.offers[k] === u) return true; return false; }
    function makeOffers(S) {
      S.rng[R_UP] = mix32(S.seed ^ 0x5bd1e995, S.wave * 64 + S.rerollW);
      var n = 0;
      for (var k = 0; k < 3; k++) {
        var tot = 0, u;
        for (u = 0; u < NUP; u++) if (!offered(S, n, u)) tot += offerWeight(S, u);
        if (tot <= 0) break;
        var r = rnd(S, R_UP) * tot, pick = -1;
        for (u = 0; u < NUP; u++) {
          if (offered(S, n, u)) continue;
          var w = offerWeight(S, u);
          if (w <= 0) continue;
          pick = u; r -= w;
          if (r < 0) break;
        }
        if (pick < 0) break;
        S.offers[n++] = pick;
      }
      S.nOff = n;
    }
    function rerollCost(S) { return Math.round((12 + 8 * S.rerolls) * S.st.rerollMul); }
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
      if (S.st.regen) heal(S, S.st.regen);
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
      if (U.id === 'dashx') S.dashC = Math.min(S.st.dashes, S.dashC + 1);
      if (S.hp > S.st.maxHp) S.hp = S.st.maxHp;
      ev(S, EV.PICK, S.px, S.py, u, 0);
      nextWave(S);
      return true;
    }
    function upgradesHeld(S) { var n = 0; for (var i = 0; i < NUP; i++) if (UPGRADES[i].id !== 'patch') n += S.up[i]; return n; }
    function heldOfCat(S, cat) { var n = 0; for (var i = 0; i < NUP; i++) if (UPGRADES[i].cat === cat && S.up[i]) n++; return n; }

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
      setView(S, inp || NO_INPUT);
      updPlayer(S, inp || NO_INPUT);
      updFlow(S);
      if (S.phase === PH_INTRO) {
        S.phT -= DT;
        if (S.phT <= 0) { S.phase = PH_FIGHT; ev(S, EV.WAVE, S.px, S.py, S.wave, 0); }
      } else if (S.phase === PH_FIGHT) director(S);
      updEnemies(S);
      gridBuild(S);
      separate(S);
      updBullets(S);
      updOrbit(S);
      updWeapons(S);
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
    // vx0..vy1: the world rect on screen (auto-aim prefers what you can see; markers in view wait until you've seen them)
    function newInput() { return { mx: 0, my: 0, ax: 0, ay: 0, fire: false, dash: false, auto: false, pick: -1, vx0: 0, vy0: 0, vx1: MAP_MAX, vy1: MAP_MAX }; }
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
      mixI(S.map); mixI(S.mapHash); mixI(S.dashC);
      mixF(S.px); mixF(S.py); mixF(S.pvx); mixF(S.pvy); mixF(S.aimX); mixF(S.aimY); mixF(S.dashCd); mixF(S.fireCd);
      for (var r = 0; r < NR; r++) mixI(S.rng[r]);
      for (var u = 0; u < NUP; u++) mixI(S.up[u]);
      var E = S.E, B = S.B, Q = S.Q, G = S.G, i;
      for (i = 0; i < E.hi; i++) if (E.on[i]) { mixI(i); mixI(E.t[i]); mixI(E.st[i]); mixF(E.x[i]); mixF(E.y[i]); mixF(E.hp[i]); mixF(E.vx[i]); mixF(E.vy[i]); }
      for (i = 0; i < B.hi; i++) if (B.on[i]) { mixI(i); mixF(B.x[i]); mixF(B.y[i]); mixF(B.d[i]); }
      for (i = 0; i < Q.hi; i++) if (Q.on[i]) { mixI(i); mixF(Q.x[i]); mixF(Q.y[i]); }
      for (i = 0; i < G.hi; i++) if (G.on[i]) { mixI(i); mixF(G.x[i]); mixF(G.y[i]); mixI(G.k[i]); }
      for (i = 0; i < S.nMark; i++) { mixF(S.mX[i]); mixF(S.mY[i]); mixI(S.mN[i]); }
      for (i = 0; i < S.nMn; i++) { mixF(S.mnX[i]); mixF(S.mnY[i]); }
      return h >>> 0;
    }

    // ---- camera (pure math: the UI renders with it, the tests check it) ----
    // std: the wide view (desktop), a plain eased follow. close: phones and small canvases, zoomed in,
    // with a dead zone, a little look-ahead toward your aim, and the player kept near the middle.
    // mw, mh: the map size (defaults: the classic ring).
    var CAM_M = 40;   // how far past the wall the view may show
    var CAM_STD = { dead: 0, look: 0, rate: 10, lookRate: 0, keep: 0.5 };
    var CAM_CLOSE = { dead: 0.07, look: 0.15, rate: 7, lookRate: 3.5, keep: 0.34 };
    var VIEW_STD = 640, VIEW_LONG = 1250, VIEW_FAR = 1150, CLOSE_PX = 28, CLOSE_MIN = 300, AUTO_CLOSE = 600;
    // the view for a canvas of W×H CSS px: { mode: 'std'|'close'|'full', zoom: CSS px per world unit }.
    // 'full' shows the whole map when it fits the canvas well, else a far view (VIEW_FAR across the short side).
    function viewZoom(mode, W, H, mw, mh) {
      mw = mw || AW; mh = mh || AH;
      var s = Math.min(W, H), l = Math.max(W, H), z;
      if (mode !== 'full' && mode !== 'close') mode = s < AUTO_CLOSE ? 'close' : 'std';
      if (mode === 'full') z = Math.max(Math.min(W / (mw + 2 * CAM_M), H / (mh + 2 * CAM_M)), s / VIEW_FAR);
      else if (mode === 'close') z = Math.min(CLOSE_PX / (2 * PR), s / CLOSE_MIN);
      else { z = s / VIEW_STD; if (l / z > VIEW_LONG) z = l / VIEW_LONG; }
      return { mode: mode, zoom: z };
    }
    // a camera center on one axis, kept so the view never shows more than CAM_M past the wall (centered if it can't help it)
    function camClamp(c, view, len) { return view >= len + 2 * CAM_M ? len / 2 : clamp(c, view / 2 - CAM_M, len + CAM_M - view / 2); }
    function newCam(mw, mh) { return { x: (mw || AW) / 2, y: (mh || AH) / 2, lx: 0, ly: 0 }; }
    function camSnap(cam, px, py, vw, vh, mw, mh) { cam.lx = 0; cam.ly = 0; cam.x = camClamp(px, vw, mw || AW); cam.y = camClamp(py, vh, mh || AH); return cam; }
    // the look-ahead offset the camera eases toward: a share of the view along your aim (none with reduced motion)
    function camLook(prof, aimX, aimY, vw, vh, rm) {
      if (rm || !prof.look) return [0, 0];
      var m = Math.sqrt(aimX * aimX + aimY * aimY) || 1;
      return [aimX / m * vw * prof.look, aimY / m * vh * prof.look];
    }
    // one camera update. vw/vh: the view in world units; dt: seconds; rm: reduced motion (no look-ahead, no easing:
    // the camera only moves when you push past the dead zone, and then exactly with you)
    function camFollow(cam, prof, px, py, aimX, aimY, vw, vh, dt, rm, mw, mh) {
      mw = mw || AW; mh = mh || AH;
      var L = camLook(prof, aimX, aimY, vw, vh, rm), fl = rm ? 1 : prof.lookRate ? 1 - Math.exp(-dt * prof.lookRate) : 1;
      cam.lx += (L[0] - cam.lx) * fl; cam.ly += (L[1] - cam.ly) * fl;
      var tx = px + cam.lx, ty = py + cam.ly, dzx = vw * prof.dead, dzy = vh * prof.dead, gx = cam.x, gy = cam.y;
      if (tx > gx + dzx) gx = tx - dzx; else if (tx < gx - dzx) gx = tx + dzx;
      if (ty > gy + dzy) gy = ty - dzy; else if (ty < gy - dzy) gy = ty + dzy;
      gx = camClamp(gx, vw, mw); gy = camClamp(gy, vh, mh);
      var f = rm ? 1 : 1 - Math.exp(-dt * prof.rate);
      var nx = cam.x + (gx - cam.x) * f, ny = cam.y + (gy - cam.y) * f;
      var kx = vw * prof.keep, ky = vh * prof.keep;   // however fast you go, you stay well inside the view
      nx = clamp(nx, px - kx, px + kx); ny = clamp(ny, py - ky, py + ky);
      cam.x = camClamp(nx, vw, mw); cam.y = camClamp(ny, vh, mh);
      return cam;
    }
    // the world rect a camera shows, written into an input (or any object)
    function camRect(cam, vw, vh, out) {
      out.vx0 = cam.x - vw / 2; out.vy0 = cam.y - vh / 2; out.vx1 = cam.x + vw / 2; out.vy1 = cam.y + vh / 2;
      return out;
    }

    // ---- a simple bot (tests: does the difficulty curve make sense?) ----
    var BOT_PRI = ['hp', 'patch', 'aegis', 'storm', 'halo', 'hunter', 'hivemind', 'singular', 'inferno', 'minefield', 'razor',
      'dmg', 'rate', 'nova', 'chain', 'spread', 'orbit', 'rocket', 'drone', 'pierce', 'crit', 'mine', 'flame', 'boom', 'laser', 'frost', 'mend', 'armor',
      'speed', 'homing', 'regen', 'big', 'dash', 'dashx', 'grace', 'venom', 'execute', 'ric', 'critx', 'bloom', 'arc', 'stun', 'opener', 'brawl', 'focus',
      'vel', 'magnet', 'scav', 'crystal', 'knock', 'slip', 'rebound', 'path', 'combo', 'greed'];
    var _probe = [1, 0, -1, 0, 0, 1, 0, -1, 0.707, 0.707, -0.707, 0.707, 0.707, -0.707, -0.707, -0.707];
    function botInput(S, inp) {
      inp.fire = true; inp.auto = true; inp.ax = 0; inp.ay = 0; inp.dash = false; inp.pick = -1;
      if (S.phase === PH_PICK) {
        var best = 0, bp = 999;
        for (var k = 0; k < S.nOff; k++) {
          var id = UPGRADES[S.offers[k]].id, p = BOT_PRI.indexOf(id);
          if (p < 0) p = 80;   // pacts: only when nothing else is on offer
          if (id === 'patch' && S.hp > S.st.maxHp - 2) p = 50;
          if (id === 'hp' && S.hp >= S.st.maxHp) p = 8;
          if (p < bp) { bp = p; best = k; }
        }
        inp.pick = best;
        return inp;
      }
      var E = S.E, Q = S.Q, px = S.px, py = S.py, fx = 0, fy = 0, danger = false, i, dx, dy, d2, d;
      for (i = 0; i < E.hi; i++) {
        if (!E.on[i] || buried(E, i)) continue;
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
      // stay near the middle (gently: a big map has room), circling slowly
      var ox = px - S.sx, oy = py - S.sy, om = Math.sqrt(ox * ox + oy * oy) || 1, pull = clamp((om - 120) / 500, 0, 1) * 0.9;
      fx -= ox / om * pull; fy -= oy / om * pull;
      fx += -oy / om * 0.35; fy += ox / om * 0.35;
      // keep off rocks and out of embers
      if (S.nO || S.nZ) {
        for (var q = 0; q < 16; q += 2) {
          var qx = px + _probe[q] * 44, qy = py + _probe[q + 1] * 44;
          if (solidAt(S, qx, qy, PR + 4) || zoneAt(S, qx, qy) === Z_EMBER) { fx -= _probe[q] * 0.9; fy -= _probe[q + 1] * 0.9; }
        }
      }
      var fm = Math.sqrt(fx * fx + fy * fy);
      inp.mx = fm > 0.05 ? fx / fm : 0; inp.my = fm > 0.05 ? fy / fm : 0;
      if (danger && S.dashC > 0) inp.dash = true;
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
    function dailyMap(key) { return MAPS[mix32(dailySeed(key), 0xB10E) % NGEN].id; }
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
        evos: heldOfCat(S, 'evo'), pacts: heldOfCat(S, 'pact'), map: MAPS[S.map].id,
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
        build: run.nHeld >= 12, w20: run.w >= 20,
        evolve: (run.evos || 0) >= 1, pacts: (run.pacts || 0) >= 3, w30: run.w >= 30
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
      HZ: HZ, DT: DT, AW: AW, AH: AH, MAP_MAX: MAP_MAX, PR: PR, CELL: CELL, NC: NC, NW: NW, INF: INF, EMAX: EMAX, BMAX: BMAX, QMAX: QMAX, GMAX: GMAX, MMAX: MMAX, NMINE: NMINE,
      DIFFS: DIFFS, DIFF_IDS: DIFF_IDS, TYPES: TYPES,
      T: { NIB: T_NIB, MOTE: T_MOTE, LAMP: T_LAMP, RAM: T_RAM, POD: T_POD, BUD: T_BUD, SLAB: T_SLAB, MOTH: T_MOTH, HIVE: T_HIVE, WARDEN: T_WARDEN, GNAT: T_GNAT, DELVER: T_DELVER, SPIRE: T_SPIRE, N: NT },
      MAPS: MAPS, NGEN: NGEN, ZONES: ZONES, Z: { MUD: Z_MUD, GRASS: Z_GRASS, EMBER: Z_EMBER }, CLEAR_R: CLEAR_R, SPAWN_MIN: SPAWN_MIN, SPAWN_MAX: SPAWN_MAX,
      UPGRADES: UPGRADES, UP: UP, RARITY: RARITY, CATS: CATS, LOADOUTS: LOADOUTS, ACHS: ACHS, MODS: MODS, SOURCES: SOURCES,
      PH: { INTRO: PH_INTRO, FIGHT: PH_FIGHT, CLEAR: PH_CLEAR, PICK: PH_PICK, DEAD: PH_DEAD }, EV: EV, LIFE_KEYS: LIFE_KEYS,
      newRun: newRun, newInput: newInput, step: step, choose: choose, computeStats: computeStats, comboMult: comboMult,
      waveBudget: waveBudget, waveCap: waveCap, waveGap: waveGap, planWave: planWave, planSummary: planSummary, typeCost: typeCost, waveLeft: waveLeft,
      spawnEnemy: spawnEnemy, makeElite: makeElite, addBullet: addBullet, gridBuild: gridBuild, query: query, bruteQuery: bruteQuery, buried: buried,
      solidDist: solidDist, solidAt: solidAt, zoneAt: zoneAt, collide: collide, clearLine: clearLine, cellOf: cellOf, flowBuild: flowBuild, chase: chase,
      pathSteps: pathSteps, spawnSpot: spawnSpot, reqMet: reqMet, offerWeight: offerWeight, heldOfCat: heldOfCat, dronePos: dronePos,
      addCirc: addCirc, addRect: addRect, addZone: addZone, buildTerrain: buildTerrain, makeOffers: makeOffers, eliteChance: eliteChance, NSRC: NSRC, PLAN_MAX: PLAN_MAX, EVMAX: EVMAX,
      progress: progress, countOn: countOn, rerollCost: rerollCost, upgradesHeld: upgradesHeld, orbitPos: orbitPos,
      stateHash: stateHash, botInput: botInput, rnd: rnd, hashStr: hashStr, mix32: mix32,
      dayKey: dayKey, dailySeed: dailySeed, dailyMods: dailyMods, dailyMap: dailyMap, dailyRun: dailyRun,
      normMeta: normMeta, mergeMeta: mergeMeta, sameMeta: sameMeta, lifeTotals: lifeTotals, runRecord: runRecord, recordRun: recordRun,
      newAchievements: newAchievements, loadoutUnlocked: loadoutUnlocked, addTop: addTop,
      SAFE_SPAWN: SAFE_SPAWN, SAFE_NEAR: SAFE_NEAR, SEEN_MIN: SEEN_MIN, SEEN_PAD: SEEN_PAD,
      CAM_M: CAM_M, CAM_STD: CAM_STD, CAM_CLOSE: CAM_CLOSE, VIEW_STD: VIEW_STD, VIEW_FAR: VIEW_FAR, CLOSE_PX: CLOSE_PX, AUTO_CLOSE: AUTO_CLOSE,
      viewZoom: viewZoom, camClamp: camClamp, newCam: newCam, camSnap: camSnap, camLook: camLook, camFollow: camFollow, camRect: camRect,
      inView: inView, aimTarget: aimTarget
    };
  })();

  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  if (typeof window === 'undefined' || !window.Cade) return;

  // =========================================================================
  // UI — canvas, input, sound, cards, persistence.
  // =========================================================================
  var Cade = window.Cade;
  Cade.loadCSS('arena.css');

  var NAME = 'Ringward', ICON = '💠', PANEL_ID = 'arena-panel';
  var PREFS_KEY = 'cade-arena-prefs', TOP_KEY = 'cade-arena-top', DEV_KEY = 'cade-arena-dev', SHADOW_KEY = 'cade-arena-shadow', LOG_KEY = 'cade-daily-log';
  var X = Engine, T = X.T, PH = X.PH, EVT = X.EV, TYPES = X.TYPES, UPS = X.UPGRADES, DT = X.DT, AW = X.AW, AH = X.AH, TAU = Math.PI * 2;
  var STICK_R = 54;              // touch stick radius (css px)

  var U = null;                  // the open panel's state
  var blob = null, meta = null;  // synced progress (lives while the module is loaded)

  // ---- small helpers ----
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sget(k) { try { return Cade.store.get(k); } catch (e) { return null; } }
  function sset(k, v) { try { Cade.store.set(k, v); } catch (e) {} }
  function jget(k) { try { var v = JSON.parse(sget(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
  function esc(s) { return Cade.escapeHtml ? Cade.escapeHtml(String(s)) : String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function fmt(n) { n = Math.round(n || 0); return n.toLocaleString ? n.toLocaleString('en-US') : String(n); }
  function fmtTime(s) { s = Math.max(0, Math.round(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (ss < 10 ? '0' : '') + ss; }
  function fmtMult(m) { return '×' + (Math.round(m * 100) / 100).toFixed(m % 1 ? 2 : 0).replace(/0$/, ''); }
  function nowS() { return Math.floor(Date.now() / 1000); }
  function todayKey() { return X.dayKey(new Date()); }
  function prettyDay(k) {
    var p = k.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ', ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate();
  }
  function modById(id) { for (var i = 0; i < X.MODS.length; i++) if (X.MODS[i].id === id) return X.MODS[i]; return null; }
  function loById(id) { for (var i = 0; i < X.LOADOUTS.length; i++) if (X.LOADOUTS[i].id === id) return X.LOADOUTS[i]; return X.LOADOUTS[0]; }
  function achById(id) { for (var i = 0; i < X.ACHS.length; i++) if (X.ACHS[i].id === id) return X.ACHS[i]; return null; }
  function coarse() { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); }
  function reducedMotion() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function minimized() { return !!(U && Cade.isMinimized && Cade.isMinimized(U.panel)); }

  // ---- prefs (this device) ----
  var VIEWS = ['auto', 'full', 'close'];
  function loadPrefs() {
    var p = jget(PREFS_KEY) || {}, touch = coarse();
    function b(v, d) { return typeof v === 'boolean' ? v : d; }
    return {
      snd: b(p.snd, true), vol: typeof p.vol === 'number' ? clamp(p.vol, 0, 1) : 0.7,
      shake: b(p.shake, !reducedMotion()), nums: b(p.nums, false),
      autoFire: b(p.autoFire, touch), autoAim: b(p.autoAim, touch), lefty: b(p.lefty, false),
      view: VIEWS.indexOf(p.view) >= 0 ? p.view : 'auto', radar: b(p.radar, touch || (window.innerWidth || 800) <= 560),
      diff: X.DIFFS[p.diff] ? p.diff : 'normal', lo: typeof p.lo === 'string' ? p.lo : 'std', seen: b(p.seen, false)
    };
  }
  var prefsT = 0;
  function savePrefs(now) {
    clearTimeout(prefsT);
    var write = function () { if (U) sset(PREFS_KEY, JSON.stringify(U.prefs)); };
    if (now) write(); else prefsT = setTimeout(write, 300);
  }

  // ---- synced progress ----
  function devId() {
    var d = sget(DEV_KEY);
    if (!d || !/^[a-z0-9]{4,16}$/.test(d)) {
      d = '';
      for (var i = 0; i < 10; i++) d += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36));
      sset(DEV_KEY, d);
    }
    return d;
  }
  function loadMeta() {
    if (!blob) {
      try { blob = Cade.syncedBlob ? Cade.syncedBlob('arena', { onChange: onRemote }) : null; } catch (e) { blob = null; }
    }
    var cur = X.normMeta(blob ? blob.get() : null), shadow = jget(SHADOW_KEY);
    meta = shadow ? X.mergeMeta(cur, shadow) : cur;
    if (shadow && !X.sameMeta(meta, cur)) saveMeta();   // a remote copy replaced ours while we weren't loaded
  }
  function saveMeta() {
    try { if (blob) blob.set(meta); } catch (e) {}
    sset(SHADOW_KEY, JSON.stringify(meta));
  }
  function onRemote(data) {
    var remote = X.normMeta(data);
    meta = X.mergeMeta(meta || {}, remote);
    if (!X.sameMeta(meta, remote)) saveMeta(); else sset(SHADOW_KEY, JSON.stringify(meta));
    if (U && (U.card === 'home' || U.card === 'records')) showCard(U.card);
  }
  function topLists() { var t = jget(TOP_KEY) || {}; X.DIFF_IDS.forEach(function (d) { if (!Array.isArray(t[d])) t[d] = []; }); return t; }
  function logDaily(day, rec) {
    try {
      var L = JSON.parse(sget(LOG_KEY) || '{}') || {};
      if (typeof L !== 'object' || Array.isArray(L)) L = {};
      if (!L.arena || typeof L.arena !== 'object') L.arena = {};
      L.arena[day] = { r: 'Wave ' + rec.w + ' · ' + fmt(rec.s) };
      sset(LOG_KEY, JSON.stringify(L));
    } catch (e) {}
  }

  // ---- sound: synthesized, no files ----
  function Sfx(on, vol) { this.on = on; this.vol = vol; this.ac = null; this.out = null; this.noise = null; this.last = {}; }
  Sfx.prototype.ensure = function () {
    if (!this.on) return;
    if (!this.ac) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ac = new AC();
        var comp = this.ac.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 6;
        this.out = this.ac.createGain(); this.out.gain.value = this.vol;
        this.out.connect(comp); comp.connect(this.ac.destination);
        var n = Math.floor(this.ac.sampleRate * 0.4), buf = this.ac.createBuffer(1, n, this.ac.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        this.noise = buf;
      } catch (e) { this.ac = null; return; }
    }
    if (this.ac.state === 'suspended') { try { this.ac.resume(); } catch (e) {} }
  };
  Sfx.prototype.setVol = function (v) { this.vol = v; if (this.out) this.out.gain.value = v; };
  Sfx.prototype.ok = function (name, gap) {
    if (!this.on || !this.ac || this.ac.state !== 'running') return false;
    var t = this.ac.currentTime;
    if (gap && this.last[name] && t - this.last[name] < gap) return false;
    this.last[name] = t;
    return true;
  };
  Sfx.prototype.tone = function (f, dur, type, vol, slide, delay) {
    var ac = this.ac;
    try {
      var t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.out);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  };
  Sfx.prototype.hiss = function (dur, vol, f0, f1, delay) {
    var ac = this.ac;
    if (!this.noise) return;
    try {
      var t = ac.currentTime + (delay || 0), s = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = this.noise; flt.type = 'bandpass'; flt.Q.value = 1.2;
      flt.frequency.setValueAtTime(f0, t); flt.frequency.exponentialRampToValueAtTime(f1 || f0, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(flt); flt.connect(g); g.connect(this.out);
      s.start(t); s.stop(t + dur + 0.02);
    } catch (e) {}
  };
  var PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  Sfx.prototype.play = function (name, a) {
    switch (name) {
      case 'shot': if (this.ok(name, 0.055)) this.tone(980, 0.04, 'triangle', 0.025, 640); break;
      case 'hit': if (this.ok(name, 0.035)) this.tone(a ? 520 : 240, 0.04, 'square', a ? 0.022 : 0.016, a ? 300 : 150); break;
      case 'kill': if (this.ok(name, 0.03)) { this.tone(a || 520, 0.09, 'sine', 0.05, (a || 520) * 0.45); this.hiss(0.06, 0.03, 2400, 900); } break;
      case 'big': if (this.ok(name, 0.1)) { this.tone(160, 0.3, 'sine', 0.09, 50); this.hiss(0.25, 0.06, 900, 200); } break;
      case 'hurt': if (this.ok(name, 0.1)) { this.tone(170, 0.24, 'sawtooth', 0.06, 70); this.hiss(0.18, 0.05, 700, 200); } break;
      case 'dash': if (this.ok(name, 0.08)) this.hiss(0.13, 0.05, 600, 2600); break;
      case 'gem': if (this.ok(name, 0.03)) this.tone(880 * Math.pow(2, PENTA[Math.min(PENTA.length - 1, a | 0)] / 12), 0.06, 'sine', 0.025); break;
      case 'heal': if (this.ok(name, 0.1)) { this.tone(660, 0.1, 'sine', 0.05); this.tone(990, 0.14, 'sine', 0.05, 0, 0.08); } break;
      case 'warn': if (this.ok(name, 0.35)) { this.tone(392, 0.07, 'sine', 0.022); this.tone(392, 0.07, 'sine', 0.018, 0, 0.11); } break;
      case 'tele': if (this.ok(name, 0.2)) this.tone(a ? 220 : 300, a ? 0.5 : 0.25, 'triangle', 0.045, a ? 520 : 480); break;
      case 'boss': if (this.ok(name, 0.15)) { this.tone(90, 0.3, 'sine', 0.1, 55); this.hiss(0.2, 0.04, 400, 150); } break;
      case 'eshot': if (this.ok(name, 0.08)) this.tone(330, 0.06, 'sine', 0.018, 250); break;
      case 'wave': if (this.ok(name, 0.3)) { this.tone(523, 0.12, 'triangle', 0.05); this.tone(659, 0.12, 'triangle', 0.05, 0, 0.09); this.tone(784, 0.2, 'triangle', 0.05, 0, 0.18); } break;
      case 'clear': if (this.ok(name, 0.3)) [523, 659, 784, 1047].forEach(function (f, i) { this.tone(f, 0.16, 'sine', 0.05, 0, i * 0.08); }, this); break;
      case 'pick': if (this.ok(name, 0.1)) { this.tone(784, 0.08, 'triangle', 0.05); this.tone(1175, 0.14, 'triangle', 0.05, 0, 0.07); } break;
      case 'block': if (this.ok(name, 0.05)) this.tone(1400, 0.03, 'square', 0.015, 900); break;
      case 'aegis': if (this.ok(name, 0.1)) { this.tone(1200, 0.2, 'sine', 0.05, 500); } break;
      case 'death': if (this.ok(name, 0.5)) { this.tone(400, 0.8, 'sawtooth', 0.06, 60); this.hiss(0.7, 0.06, 1200, 120); } break;
      case 'ui': if (this.ok(name, 0.04)) this.tone(660, 0.05, 'sine', 0.03); break;
      case 'ach': if (this.ok(name, 0.3)) [659, 880, 1319].forEach(function (f, i) { this.tone(f, 0.18, 'sine', 0.045, 0, i * 0.1); }, this); break;
    }
  };
  Sfx.prototype.close = function () { if (this.ac) { try { this.ac.close(); } catch (e) {} this.ac = null; this.out = null; } };

  // ---- icons (header) ----
  function svg(path, fill) {
    return '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="' + (fill ? 'currentColor' : 'none') +
      '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }
  var IC_SND_ON = svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>');
  var IC_SND_OFF = svg('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>');
  var IC_PAUSE = svg('<path d="M9 5v14M15 5v14"/>');
  var IC_PLAY = svg('<path d="M7 5l12 7-12 7z"/>', true);
  var IC_GEAR = svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>');

  // =========================================================================
  // Theme + sprites
  // =========================================================================
  function parseCol(s, d) {
    s = (s || '').trim();
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
    if (m) {
      var h = m[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(s);
    return m ? [+m[1], +m[2], +m[3]] : d;
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c, a) {
    var r = Math.round(c[0]), g = Math.round(c[1]), b = Math.round(c[2]);
    return a == null ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  var HUES = { purple: [124, 58, 237], pink: [190, 24, 93], blue: [2, 132, 199], amber: [180, 83, 9], green: [22, 163, 74], neutral: [87, 83, 78], teal: [13, 148, 136], orange: [194, 65, 12], red: [220, 38, 38] };
  function readTheme() {
    var cs = getComputedStyle(U.panel);
    function v(n) { return cs.getPropertyValue(n); }
    var bg = parseCol(v('--bg'), [250, 250, 249]), sf = parseCol(v('--surface'), [255, 255, 255]), tx = parseCol(v('--text'), [28, 25, 23]);
    var dark = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255 < 0.45;
    var ac = parseCol(v('--accent'), [15, 149, 152]), err = parseCol(v('--error'), dark ? [248, 113, 113] : [220, 38, 38]);
    var ok = parseCol(v('--success'), dark ? [74, 222, 128] : [22, 163, 74]);
    var hue = {};
    Object.keys(HUES).forEach(function (k) { hue[k] = k === 'red' ? err : parseCol(v('--ws-' + k + '-fg'), HUES[k]); });
    var white = [255, 255, 255], black = [0, 0, 0];
    var P = {
      dark: dark, bg: bg, sf: sf, tx: tx, ac: ac, err: err, ok: ok,
      floor: dark ? mix(sf, bg, 0.35) : sf, out: dark ? bg : mix(bg, tx, 0.035),
      grid: rgb(mix(dark ? mix(sf, bg, 0.35) : sf, tx, dark ? 0.07 : 0.055)), wall: rgb(mix(sf, tx, dark ? 0.28 : 0.22)),
      text: rgb(tx), muted: rgb(parseCol(v('--text-muted'), mix(bg, tx, 0.55))), faint: rgb(parseCol(v('--text-faint'), mix(bg, tx, 0.35))),
      accent: rgb(ac), accentInk: rgb(dark ? mix(ac, white, 0.35) : mix(ac, black, 0.25)),
      warm: rgb(hue.orange), warmA: function (a) { return rgb(hue.orange, a); }, danger: rgb(err),
      hp: rgb(hue.pink), hpEmpty: rgb(mix(sf, tx, 0.18)), gem: rgb(ok), font: (v('--font-mono') || '').trim() || 'ui-monospace, monospace'
    };
    // enemy tints: pastel fill + same-hue ink (dark ink on light, light ink on dark)
    P.fill = {}; P.ink = {};
    Object.keys(hue).forEach(function (k) {
      P.fill[k] = rgb(dark ? mix(P.floor, hue[k], 0.34) : mix(white, hue[k], 0.26));
      P.ink[k] = rgb(dark ? mix(hue[k], white, 0.1) : mix(hue[k], black, 0.38));
      P[k] = hue[k];
    });
    // terrain, all from the theme: rocks lean on the text color, zones on the workspace hues
    P.rock = rgb(mix(P.floor, tx, dark ? 0.24 : 0.3)); P.rockTop = rgb(mix(P.floor, tx, dark ? 0.32 : 0.2)); P.rockShade = dark ? 'rgba(0,0,0,0.4)' : rgb(mix(P.floor, tx, 0.42), 0.35);
    P.rockInk = rgb(mix(P.floor, tx, dark ? 0.42 : 0.38));
    P.mud = rgb(mix(P.floor, mix(hue.amber, hue.neutral, 0.45), dark ? 0.24 : 0.2)); P.grass = rgb(mix(P.floor, hue.green, dark ? 0.2 : 0.15));
    P.grassInk = rgb(mix(P.floor, hue.green, dark ? 0.45 : 0.4)); P.ember = rgb(mix(P.floor, hue.red, dark ? 0.32 : 0.24));
    P.shotFill = rgb(dark ? mix(hue.orange, white, 0.05) : mix(hue.orange, white, 0.25));
    P.shotInk = rgb(dark ? mix(hue.orange, black, 0.55) : mix(hue.orange, black, 0.45));
    P.shotCore = rgb(dark ? mix(hue.orange, white, 0.75) : mix(hue.orange, white, 0.8));
    U.pal = P;
    U.themeKey = (dark ? 'd' : 'l') + rgb(sf) + rgb(ac);
  }
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function polyPath(c, pts, rr) {
    // rounded polygon through pts (world units)
    var n = pts.length;
    for (var i = 0; i < n; i++) {
      var p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      var ax = p0[0] - p1[0], ay = p0[1] - p1[1], bx = p2[0] - p1[0], by = p2[1] - p1[1];
      var la = Math.sqrt(ax * ax + ay * ay), lb = Math.sqrt(bx * bx + by * by), r = Math.min(rr, la / 2, lb / 2);
      var sx = p1[0] + ax / la * r, sy = p1[1] + ay / la * r;
      if (i === 0) c.moveTo(sx, sy); else c.lineTo(sx, sy);
      c.quadraticCurveTo(p1[0], p1[1], p1[0] + bx / lb * r, p1[1] + by / lb * r);
    }
    c.closePath();
  }
  function ngon(n, r, rot) { var pts = []; for (var i = 0; i < n; i++) { var a = rot + TAU * i / n; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } return pts; }
  // Draws one enemy kind at the origin, facing +x, in world units.
  function enemyShape(c, t, fill, ink, flash) {
    var r = TYPES[t].r;
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath();
    switch (t) {
      case T.NIB: polyPath(c, [[r * 1.2, 0], [-r * 0.8, r * 0.98], [-r * 0.8, -r * 0.98]], r * 0.32); break;
      case T.MOTE: case T.BUD: case T.POD: c.arc(0, 0, r, 0, TAU); break;
      case T.LAMP: polyPath(c, ngon(6, r * 1.05, 0), r * 0.22); break;
      case T.RAM: polyPath(c, [[r * 1.3, 0], [-r * 0.15, r * 0.92], [-r * 0.95, r * 0.6], [-r * 0.95, -r * 0.6], [-r * 0.15, -r * 0.92]], r * 0.22); break;
      case T.SLAB: polyPath(c, [[-r * 0.92, -r * 0.92], [r * 0.92, -r * 0.92], [r * 0.92, r * 0.92], [-r * 0.92, r * 0.92]], r * 0.32); break;
      case T.MOTH:
        c.ellipse(-r * 0.1, -r * 0.62, r * 0.62, r * 0.48, -0.5, 0, TAU);
        c.moveTo(-r * 0.1 + r * 0.62, r * 0.62);
        c.ellipse(-r * 0.1, r * 0.62, r * 0.62, r * 0.48, 0.5, 0, TAU);
        c.moveTo(r * 0.95, 0);
        c.ellipse(0, 0, r * 0.95, r * 0.32, 0, 0, TAU);
        break;
      case T.HIVE: polyPath(c, ngon(6, r * 1.02, Math.PI / 6), r * 0.2); break;
      case T.WARDEN: polyPath(c, ngon(8, r, Math.PI / 8), r * 0.16); break;
      case T.GNAT: polyPath(c, [[r * 1.3, 0], [-r * 0.5, r * 0.95], [-r * 0.1, 0], [-r * 0.5, -r * 0.95]], r * 0.25); break;
      case T.DELVER: polyPath(c, [[r * 1.15, 0], [r * 0.45, r * 0.95], [-r * 0.75, r * 0.85], [-r * 1.05, 0], [-r * 0.75, -r * 0.85], [r * 0.45, -r * 0.95]], r * 0.3); break;
      case T.SPIRE: polyPath(c, [[r * 1.45, 0], [0, r * 0.82], [-r * 1.05, 0], [0, -r * 0.82]], r * 0.18); break;
    }
    c.fillStyle = fill; c.fill();
    c.lineWidth = t === T.WARDEN ? 3 : t === T.MOTE ? 1.6 : 2;
    c.strokeStyle = ink; c.stroke();
    if (flash) return;
    // details in the ink
    c.fillStyle = ink; c.strokeStyle = ink; c.lineWidth = 1.5;
    switch (t) {
      case T.NIB: c.beginPath(); c.arc(r * 0.28, 0, r * 0.2, 0, TAU); c.fill(); break;
      case T.MOTE: c.globalAlpha = 0.5; c.beginPath(); c.arc(-r * 0.3, -r * 0.3, r * 0.28, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.globalAlpha = 1; break;
      case T.LAMP: c.beginPath(); c.arc(0, 0, r * 0.42, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, r * 0.16, 0, TAU); c.fill(); break;
      case T.RAM: c.beginPath(); c.moveTo(r * 0.55, -r * 0.22); c.lineTo(r * 0.05, -r * 0.5); c.moveTo(r * 0.55, r * 0.22); c.lineTo(r * 0.05, r * 0.5); c.stroke(); c.beginPath(); c.arc(r * 0.6, 0, r * 0.13, 0, TAU); c.fill(); break;
      case T.POD: c.beginPath(); for (var k = 0; k < 3; k++) { var a = -Math.PI / 2 + TAU * k / 3; c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72); } c.stroke(); c.beginPath(); c.arc(0, 0, r * 0.14, 0, TAU); c.fill(); break;
      case T.BUD: c.beginPath(); c.moveTo(-r * 0.45, 0); c.lineTo(r * 0.45, 0); c.stroke(); break;
      case T.SLAB: c.beginPath(); polyPath(c, [[-r * 0.5, -r * 0.5], [r * 0.5, -r * 0.5], [r * 0.5, r * 0.5], [-r * 0.5, r * 0.5]], r * 0.18); c.stroke(); break;
      case T.MOTH: c.beginPath(); c.arc(r * 0.55, 0, r * 0.16, 0, TAU); c.fill(); break;
      case T.HIVE: for (var q = 0; q < 3; q++) { var b = -Math.PI / 2 + TAU * q / 3; c.beginPath(); c.arc(Math.cos(b) * r * 0.42, Math.sin(b) * r * 0.42, r * 0.2, 0, TAU); c.stroke(); } break;
      case T.GNAT: break;
      case T.DELVER: c.beginPath(); for (var dq = -1; dq <= 1; dq++) { c.moveTo(-r * 0.55, dq * r * 0.42); c.lineTo(r * 0.35, dq * r * 0.3); } c.stroke(); break;
      case T.SPIRE: c.beginPath(); c.moveTo(-r * 0.6, 0); c.lineTo(r * 0.9, 0); c.stroke(); c.beginPath(); c.arc(r * 0.35, 0, r * 0.2, 0, TAU); c.fill(); break;
      case T.WARDEN:
        c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r * 0.62, 0, TAU); c.stroke();
        for (var w = 0; w < 8; w++) { var wa = TAU * w / 8; c.beginPath(); c.moveTo(Math.cos(wa) * r * 0.62, Math.sin(wa) * r * 0.62); c.lineTo(Math.cos(wa) * r * 0.82, Math.sin(wa) * r * 0.82); c.stroke(); }
        c.beginPath(); c.arc(r * 0.18, 0, r * 0.22, 0, TAU); c.fill();
        break;
    }
  }
  function sprite(sizeWorld, k, draw) {
    var px = Math.ceil(sizeWorld * k) + 2, cv = mkCanvas(px, px), c = cv.getContext('2d');
    if (!c) throw new Error('arena: sprite context unavailable');
    c.translate(px / 2, px / 2); c.scale(k, k);
    draw(c);
    return cv;
  }
  function buildSprites() {
    var k = U.k, P = U.pal, old = U.spr;
    if (old && old.k === k && old.theme === U.themeKey && spritesOk(old)) return;
    // Build the new set first and only free the old one once it succeeded: on iOS a
    // canvas can fail to allocate under memory pressure, and freeing first left the
    // renderer drawing 0x0 canvases (which throws and stalled the loop on a blank floor).
    var spr = { k: k, theme: U.themeKey, en: [], fl: [] };
    try { fillSprites(spr, k, P); }
    catch (e) { freeSprites(spr); U.sprRetry = (U.clock || 0) + 0.5; return; }
    U.spr = spr; U.sprRetry = 0;
    if (old) freeSprites(old);
  }
  function spritesOk(s) {
    var probe = [s.bullet, s.crit, s.shot, s.gem, s.gemBig, s.health, s.shard].concat(s.en, s.fl);
    for (var i = 0; i < probe.length; i++) if (!probe[i] || !probe[i].width || !probe[i].height) return false;
    return true;
  }
  function fillSprites(spr, k, P) {
    TYPES.forEach(function (Ty, t) {
      var size = Ty.r * 2.7 + 6;
      spr.en[t] = sprite(size, k, function (c) { enemyShape(c, t, P.fill[Ty.col], P.ink[Ty.col], false); });
      spr.fl[t] = sprite(size, k, function (c) { enemyShape(c, t, P.dark ? '#fff' : '#fff', P.dark ? 'rgba(255,255,255,0.9)' : P.ink[Ty.col], true); });
    });
    // shots are built at their largest size and drawn scaled
    spr.bullet = sprite(26, k, function (c) {
      var r = 6;
      c.beginPath(); c.moveTo(-r * 1.6, -r); c.lineTo(r * 0.6, -r); c.arc(r * 0.6, 0, r, -Math.PI / 2, Math.PI / 2); c.lineTo(-r * 1.6, r); c.arc(-r * 1.6, 0, r, Math.PI / 2, -Math.PI / 2); c.closePath();
      c.fillStyle = P.accent; c.fill();
      c.lineWidth = 1.6; c.strokeStyle = P.accentInk; c.stroke();
      c.beginPath(); c.moveTo(-r * 1.2, 0); c.lineTo(r * 0.5, 0); c.lineWidth = r * 0.7; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.stroke();
    });
    spr.crit = sprite(26, k, function (c) {
      var r = 6;
      c.beginPath(); c.moveTo(-r * 1.6, -r); c.lineTo(r * 0.6, -r); c.arc(r * 0.6, 0, r, -Math.PI / 2, Math.PI / 2); c.lineTo(-r * 1.6, r); c.arc(-r * 1.6, 0, r, Math.PI / 2, -Math.PI / 2); c.closePath();
      c.fillStyle = '#fff'; c.fill();
      c.lineWidth = 2.2; c.strokeStyle = P.accent; c.stroke();
    });
    spr.shot = sprite(22, k, function (c) {
      var r = 8;
      c.beginPath(); c.arc(0, 0, r + 2.5, 0, TAU); c.fillStyle = P.warmA(P.dark ? 0.22 : 0.18); c.fill();
      c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = P.shotFill; c.fill();
      c.lineWidth = 2.2; c.strokeStyle = P.shotInk; c.stroke();
      c.beginPath(); c.arc(0, 0, r * 0.38, 0, TAU); c.fillStyle = P.shotCore; c.fill();
    });
    spr.gem = sprite(14, k, function (c) {
      c.beginPath(); c.moveTo(0, -5.5); c.lineTo(4.2, 0); c.lineTo(0, 5.5); c.lineTo(-4.2, 0); c.closePath();
      c.fillStyle = P.gem; c.fill(); c.lineWidth = 1.2; c.strokeStyle = P.dark ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.35)'; c.stroke();
      c.beginPath(); c.moveTo(0, -3); c.lineTo(1.6, 0); c.lineTo(0, 0.5); c.closePath(); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill();
    });
    spr.gemBig = sprite(22, k, function (c) {
      c.beginPath(); c.moveTo(0, -8.5); c.lineTo(6.5, 0); c.lineTo(0, 8.5); c.lineTo(-6.5, 0); c.closePath();
      c.fillStyle = P.gem; c.fill(); c.lineWidth = 1.6; c.strokeStyle = P.dark ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.35)'; c.stroke();
      c.beginPath(); c.moveTo(0, -5); c.lineTo(2.5, 0); c.lineTo(0, 1); c.closePath(); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill();
    });
    spr.health = sprite(24, k, function (c) {
      c.beginPath(); polyPath(c, [[-8, -8], [8, -8], [8, 8], [-8, 8]], 3.5);
      c.fillStyle = P.dark ? rgb(P.sf) : '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = P.gem; c.stroke();
      c.fillStyle = P.gem; c.fillRect(-1.8, -5, 3.6, 10); c.fillRect(-5, -1.8, 10, 3.6);
    });
    spr.shard = sprite(20, k, function (c) {
      c.beginPath(); c.moveTo(7, 0); c.lineTo(0, 5); c.lineTo(-7, 0); c.lineTo(0, -5); c.closePath();
      c.fillStyle = P.accent; c.fill(); c.lineWidth = 1.5; c.strokeStyle = P.accentInk; c.stroke();
    });
  }
  function freeSprites(s) {
    function f(cv) { if (cv) { cv.width = 0; cv.height = 0; } }
    (s.en || []).forEach(f); (s.fl || []).forEach(f);
    ['bullet', 'crit', 'shot', 'gem', 'gemBig', 'health', 'shard'].forEach(function (k) { f(s[k]); });
  }

  // =========================================================================
  // Effects (render-only, pooled; not part of the simulation)
  // =========================================================================
  var PMAX = 900, RMAX = 64, NMAX = 48, AMAX = 32, LMAX = 12;
  function makeFx() {
    U.fx = {
      p: { n: 0, x: new Float32Array(PMAX), y: new Float32Array(PMAX), vx: new Float32Array(PMAX), vy: new Float32Array(PMAX), l: new Float32Array(PMAX), l0: new Float32Array(PMAX), s: new Float32Array(PMAX), c: new Uint8Array(PMAX) },
      r: { n: 0, x: new Float32Array(RMAX), y: new Float32Array(RMAX), r0: new Float32Array(RMAX), r1: new Float32Array(RMAX), l: new Float32Array(RMAX), l0: new Float32Array(RMAX), c: new Uint8Array(RMAX) },
      d: { n: 0, x: new Float32Array(NMAX), y: new Float32Array(NMAX), l: new Float32Array(NMAX), v: new Float32Array(NMAX), cr: new Uint8Array(NMAX) },
      a: { n: 0, x0: new Float32Array(AMAX), y0: new Float32Array(AMAX), x1: new Float32Array(AMAX), y1: new Float32Array(AMAX), l: new Float32Array(AMAX) },
      b: { n: 0, x0: new Float32Array(LMAX), y0: new Float32Array(LMAX), x1: new Float32Array(LMAX), y1: new Float32Array(LMAX), l: new Float32Array(LMAX) }
    };
    U.shake = 0; U.flash = 0; U.banner = null;
  }
  // particle colors: 0 accent, 1 warm, 2 gem, 3 hp, 4 text, 5.. enemy kinds (5 + type)
  function colOf(ci) {
    var P = U.pal;
    if (ci === 0) return P.accent; if (ci === 1) return P.warm; if (ci === 2) return P.gem; if (ci === 3) return P.hp; if (ci === 4) return P.muted;
    return P.ink[TYPES[ci - 5].col];
  }
  function burst(x, y, n, sp, life, size, ci) {
    var p = U.fx.p;
    for (var i = 0; i < n; i++) {
      var j;
      if (p.n < PMAX) j = p.n++;
      else j = (Math.random() * PMAX) | 0;
      var a = Math.random() * TAU, s = sp * (0.35 + Math.random() * 0.65);
      p.x[j] = x; p.y[j] = y; p.vx[j] = Math.cos(a) * s; p.vy[j] = Math.sin(a) * s;
      p.l[j] = p.l0[j] = life * (0.6 + Math.random() * 0.4); p.s[j] = size * (0.6 + Math.random() * 0.6); p.c[j] = ci;
    }
  }
  function ring(x, y, r0, r1, life, ci) {
    var R = U.fx.r, j = R.n < RMAX ? R.n++ : (Math.random() * RMAX) | 0;
    R.x[j] = x; R.y[j] = y; R.r0[j] = r0; R.r1[j] = r1; R.l[j] = R.l0[j] = life; R.c[j] = ci;
  }
  function dmgNum(x, y, v, crit) {
    if (!U.prefs.nums) return;
    var D = U.fx.d, j = D.n < NMAX ? D.n++ : (Math.random() * NMAX) | 0;
    D.x[j] = x + (Math.random() - 0.5) * 10; D.y[j] = y - 8; D.l[j] = 0.6; D.v[j] = v; D.cr[j] = crit ? 1 : 0;
  }
  function zap(x0, y0, x1, y1) {
    var A = U.fx.a, j = A.n < AMAX ? A.n++ : (Math.random() * AMAX) | 0;
    A.x0[j] = x0; A.y0[j] = y0; A.x1[j] = x1; A.y1[j] = y1; A.l[j] = 0.14;
  }
  function beam(x0, y0, x1, y1) {
    var B = U.fx.b, j = B.n < LMAX ? B.n++ : (Math.random() * LMAX) | 0;
    B.x0[j] = x0; B.y0[j] = y0; B.x1[j] = x1; B.y1[j] = y1; B.l[j] = 0.22;
  }
  function stepFx(dt) {
    var F = U.fx, p = F.p, i = 0, drag = Math.pow(0.04, dt);
    while (i < p.n) {
      p.l[i] -= dt;
      if (p.l[i] <= 0) {
        var L = --p.n;
        p.x[i] = p.x[L]; p.y[i] = p.y[L]; p.vx[i] = p.vx[L]; p.vy[i] = p.vy[L]; p.l[i] = p.l[L]; p.l0[i] = p.l0[L]; p.s[i] = p.s[L]; p.c[i] = p.c[L];
        continue;
      }
      p.x[i] += p.vx[i] * dt; p.y[i] += p.vy[i] * dt; p.vx[i] *= drag; p.vy[i] *= drag;
      i++;
    }
    var R = F.r; i = 0;
    while (i < R.n) {
      R.l[i] -= dt;
      if (R.l[i] <= 0) { var L2 = --R.n; R.x[i] = R.x[L2]; R.y[i] = R.y[L2]; R.r0[i] = R.r0[L2]; R.r1[i] = R.r1[L2]; R.l[i] = R.l[L2]; R.l0[i] = R.l0[L2]; R.c[i] = R.c[L2]; continue; }
      i++;
    }
    var D = F.d; i = 0;
    while (i < D.n) {
      D.l[i] -= dt; D.y[i] -= 40 * dt;
      if (D.l[i] <= 0) { var L3 = --D.n; D.x[i] = D.x[L3]; D.y[i] = D.y[L3]; D.l[i] = D.l[L3]; D.v[i] = D.v[L3]; D.cr[i] = D.cr[L3]; continue; }
      i++;
    }
    var A = F.a; i = 0;
    while (i < A.n) {
      A.l[i] -= dt;
      if (A.l[i] <= 0) { var L4 = --A.n; A.x0[i] = A.x0[L4]; A.y0[i] = A.y0[L4]; A.x1[i] = A.x1[L4]; A.y1[i] = A.y1[L4]; A.l[i] = A.l[L4]; continue; }
      i++;
    }
    var Bm = F.b; i = 0;
    while (i < Bm.n) {
      Bm.l[i] -= dt;
      if (Bm.l[i] <= 0) { var L5 = --Bm.n; Bm.x0[i] = Bm.x0[L5]; Bm.y0[i] = Bm.y0[L5]; Bm.x1[i] = Bm.x1[L5]; Bm.y1[i] = Bm.y1[L5]; Bm.l[i] = Bm.l[L5]; continue; }
      i++;
    }
    if (U.shake > 0) U.shake = Math.max(0, U.shake - dt * 30);
    if (U.flash > 0) U.flash = Math.max(0, U.flash - dt * 2.5);
    if (U.banner) { U.banner.t -= dt; if (U.banner.t <= 0) U.banner = U.bannerQ.length ? U.bannerQ.shift() : null; }
  }
  function addShake(a) { if (U.prefs.shake && !U.rm) U.shake = Math.min(8, U.shake + a); }
  function banner(title, sub, t) {
    var b = { title: title, sub: sub || '', t: t || 2.2, t0: t || 2.2 };
    if (!U.banner) U.banner = b; else if (U.bannerQ.length < 4) U.bannerQ.push(b);
  }
  function say(msg) { if (U && U.live) U.live.textContent = msg; }

  // Simulation events → effects + sound
  var KILL_PITCH = [620, 900, 520, 440, 380, 760, 260, 700, 320, 140, 1040, 340, 580];
  function handleEvents(S) {
    var n = S.nev, snd = U.snd;
    U.nKill = 0; U.nBlast = 0;
    for (var e = 0; e < n; e++) {
      var t = S.evT[e], x = S.evX[e], y = S.evY[e], a = S.evA[e], b = S.evB[e];
      switch (t) {
        case EVT.SHOT: snd.play('shot'); break;
        case EVT.HIT:
          burst(x, y, (b & 1) ? 4 : 2, 120, 0.25, 2, (b & 1) ? 0 : 4);
          dmgNum(x, y, a, b & 1);
          snd.play('hit', b & 1);
          break;
        case EVT.KILL: {
          var ty = a | 0, big = ty === T.WARDEN || ty === T.SLAB || ty === T.HIVE || b % 1 > 0;   // b % 1: an elite
          if (U.nKill++ > 40 && ty === T.GNAT) break;   // a cloud of Gnats popping at once: keep the effects bounded
          burst(x, y, big ? 26 : 10, big ? 260 : 180, big ? 0.7 : 0.45, big ? 3.4 : 2.6, 5 + ty);
          ring(x, y, TYPES[ty].r * 0.6, TYPES[ty].r * (big ? 3 : 2.2), big ? 0.5 : 0.3, 5 + ty);
          if (ty === T.WARDEN) { addShake(7); snd.play('big'); banner('Warden down', '+' + fmt(b), 2.2); }
          else { if (big) addShake(1.5); snd.play('kill', KILL_PITCH[ty]); }
          break;
        }
        case EVT.HURT:
          burst(x, y, 16, 220, 0.5, 2.6, 3);
          ring(x, y, 10, 60, 0.35, 3);
          addShake(5); U.flash = 1;
          snd.play('hurt');
          try { if (U.prefs.shake) Cade.haptic && Cade.haptic(30); } catch (er) {}
          break;
        case EVT.AEGIS:
          if (b === 1) { ring(x, y, 12, 44, 0.35, 4); snd.play('block'); }   // Thick Skin shrugged it off
          else { ring(x, y, 14, 70, 0.45, 0); snd.play('aegis'); addShake(2); }
          break;
        case EVT.DASH: burst(x, y, 8, 90, 0.3, 2.4, 0); snd.play('dash'); break;
        case EVT.GEM:
          burst(x, y, 2, 60, 0.2, 1.8, b === 2 ? 4 : 2);
          snd.play('gem', Math.min(10, (U.gemChain = (U.clock - U.gemT < 0.35 ? U.gemChain + 1 : 0))));
          U.gemT = U.clock;
          break;
        case EVT.HEAL: ring(x, y, 12, 46, 0.4, 2); burst(x, y, 8, 80, 0.5, 2.2, 2); snd.play('heal'); break;
        case EVT.WARN: snd.play('warn'); break;
        case EVT.SPAWN: ring(x, y, 4, 34 + 4 * b, 0.35, 1); break;
        case EVT.ESHOT: snd.play('eshot'); break;
        case EVT.TELE: snd.play('tele', a === T.WARDEN ? 1 : 0); break;
        case EVT.BOSS: addShake(2.5); snd.play('boss'); ring(x, y, 30, 120, 0.4, 1); break;
        case EVT.WAVE:
          snd.play('wave');
          if (a % 5 === 0) banner('Wave ' + a, 'A Warden approaches', 2);
          break;
        case EVT.CLEAR:
          snd.play('clear');
          banner('Wave ' + a + ' cleared', '+' + fmt(Math.floor(b)) + (b % 1 ? ' · untouched' : ''), 1.8);
          say('Wave ' + a + ' cleared');
          checkAchievements(false);
          break;
        case EVT.BLOCK: burst(x, y, 3, 70, 0.2, 1.8, a ? 1 : 0); if (!a) snd.play('block'); break;
        case EVT.DEATH: burst(x, y, 40, 300, 0.9, 3, 0); ring(x, y, 10, 140, 0.7, 3); addShake(8); snd.play('death'); say('Run over at wave ' + a); break;
        case EVT.ARC: zap(x, y, a, b); break;
        case EVT.SPLIT: ring(x, y, 6, 40, 0.25, 5 + T.POD); break;
        case EVT.SUMMON: ring(x, y, 20, 70, 0.4, 1); break;
        case EVT.BOUNCE: burst(x, y, 2, 60, 0.15, 1.6, a ? 4 : 0); break;
        case EVT.LASER: beam(x, y, a, b); snd.play('shot'); break;
        case EVT.NOVA: ring(x, y, 16, a, 0.3, 0); ring(x, y, 10, a * 0.7, 0.24, 0); snd.play('aegis'); break;
        case EVT.BLAST: ring(x, y, 6, a, 0.28, 1); burst(x, y, 8, 160, 0.35, 2.4, 1); if (U.nBlast++ < 4) snd.play('kill', 180); break;
        case EVT.SURFACE: ring(x, y, 40, 14, 0.7, 1); burst(x, y, 6, 90, 0.4, 2.2, 4); snd.play('tele', 0); break;
        case EVT.MINE: break;
      }
    }
  }

  // =========================================================================
  // Layout + camera
  // =========================================================================
  function chromeH() {
    var r = U.panel.getBoundingClientRect(), bd = U.panel.querySelector('.cade-panel-body');
    if (!r.height || !bd) return 0;
    return (r.height - bd.clientHeight) + bd.scrollHeight - (U.stage.offsetHeight || 0);
  }
  function layout() {
    if (!U) return;
    var vw = window.innerWidth || 800, vh = window.innerHeight || 600, vv = window.visualViewport;
    if (vv && vv.width && vv.scale <= 1.01) vw = Math.min(vw, vv.width);
    if (vv && vv.height && vv.scale <= 1.01) vh = Math.min(vh, vv.height);
    var phone = vw <= 560, solo = U.panel.classList.contains('cade-solo-panel');
    var r = U.panel.getBoundingClientRect(), ch = chromeH() || (phone ? 52 : 60);
    var top = Math.min(Math.max(0, r.top || 0), 140), mx = getComputedStyle(U.panel).maxHeight, mh = /px$/.test(mx) ? parseFloat(mx) : 0;
    var room = vh - top - 8;
    if (mh > 0) room = Math.min(room, mh);
    var ah = Math.max(240, Math.floor(room - ch - 4));
    var W = Math.floor(Math.min(vw - (phone ? 30 : 56), solo ? 1400 : 1040)), H;
    if (phone) H = Math.min(ah, Math.round(W * 1.9));
    else H = Math.min(ah, Math.round(W * 0.7));
    H = Math.max(H, 240);
    var dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    if (W * H * dpr * dpr > 2400000) dpr = Math.max(1, Math.sqrt(2400000 / (W * H)));
    var vz = X.viewZoom(U.prefs.view, W, H, U.S ? U.S.W : AW, U.S ? U.S.H : AH);   // auto: close on small canvases, the wide view otherwise
    if (W !== U.W || H !== U.H || dpr !== U.dpr) {
      U.W = W; U.H = H; U.dpr = dpr;
      U.cv.style.width = W + 'px'; U.cv.style.height = H + 'px';
      U.stage.style.width = W + 'px'; U.stage.style.height = H + 'px';
      U.panel.style.setProperty('--ar-w', W + 'px');
      U.cv.width = Math.round(W * dpr); U.cv.height = Math.round(H * dpr);
      U.k = 0;
    }
    U.viewMode = vz.mode;
    U.camProf = vz.mode === 'close' ? X.CAM_CLOSE : X.CAM_STD;
    if (U.k !== vz.zoom * dpr) {
      U.zoom = vz.zoom; U.k = vz.zoom * dpr;
      if (U.pal) buildSprites();
    }
    U.phone = phone;
    if (!U.raf) render(1);
  }
  // camera: the engine's follow math (dead zone + look-ahead when close), advanced once per animation frame
  function updCam(plx, ply) {
    var vw = U.W / U.zoom, vh = U.H / U.zoom, cam = U.cam, S = U.S;
    if (!U.camInit) { X.camSnap(cam, plx, ply, vw, vh, S.W, S.H); U.camInit = true; U.camClock = U.clock; return; }
    if (U.camClock !== U.clock && U.mode === 'play') {
      X.camFollow(cam, U.camProf, plx, ply, S.aimX, S.aimY, vw, vh, Math.min(0.1, U.clock - U.camClock), U.rm && U.viewMode === 'close', S.W, S.H);
    } else { cam.x = X.camClamp(cam.x, vw, S.W); cam.y = X.camClamp(cam.y, vh, S.H); }   // a still frame (resize, pause): just keep it legal
    U.camClock = U.clock;
  }

  // =========================================================================
  // Rendering
  // =========================================================================
  // render() must never throw: the rAF loop only re-arms after a full frame, so one
  // exception used to freeze the canvas (blank floor) until pause/resume restarted it.
  function render(alpha) {
    if (!U || !U.pal) return;
    if (!U.spr || !spritesOk(U.spr)) {
      if (U.spr && !spritesOk(U.spr)) U.spr = null;
      if (!U.sprRetry || (U.clock || 0) >= U.sprRetry) buildSprites();
      if (!U.spr) return;
    }
    if (U.ctx && U.ctx.isContextLost && U.ctx.isContextLost()) return;
    try { renderFrame(alpha); }
    catch (e) {
      if (!U.renderErr) { U.renderErr = 1; try { console.warn('Ringward render error', e); } catch (_) {} }
      try { var c = U.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0; } catch (_) {}
      // a bad sprite set is the usual culprit: rebuild it (at most once a second)
      if (!U.rebuildT || (U.clock || 0) - U.rebuildT > 1) { U.rebuildT = U.clock || 0.001; U.spr = null; }
    }
  }
  function renderFrame(alpha) {
    var c = U.ctx, S = U.S, P = U.pal, k = U.k, dpr = U.dpr, cw = U.cv.width, chh = U.cv.height;
    var a = alpha == null ? 1 : alpha, ia = 1 - a;
    var plx = S.ppx * ia + S.px * a, ply = S.ppy * ia + S.py * a;
    // camera (smoothed in world space; snaps when not running)
    updCam(plx, ply);
    var sx = 0, sy = 0;
    if (U.shake > 0) { sx = (Math.random() - 0.5) * U.shake * 2; sy = (Math.random() - 0.5) * U.shake * 2; }
    var ox = cw / 2 - U.cam.x * k + sx * dpr, oy = chh / 2 - U.cam.y * k + sy * dpr;   // world → device px: x * k + ox
    U.ox = ox; U.oy = oy;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = rgb(P.out); c.fillRect(0, 0, cw, chh);
    var rb = radarBox();
    U.radarR = rb ? [rb[0] * dpr, rb[1] * dpr, (rb[0] + rb[2]) * dpr, (rb[1] + rb[3]) * dpr] : null;
    // floor + grid + wall (the grid only where it's on screen: big maps)
    var fx0 = ox, fy0 = oy, fw = S.W * k, fh = S.H * k;
    c.fillStyle = rgb(P.floor); c.fillRect(fx0, fy0, fw, fh);
    c.beginPath();
    var g0 = Math.max(0, Math.floor((-ox / k) / 64)), g1 = Math.min(Math.floor(S.W / 64), Math.ceil(((cw - ox) / k) / 64));
    var cy0 = Math.max(0, fy0), cy1 = Math.min(chh, fy0 + fh), cx0 = Math.max(0, fx0), cx1 = Math.min(cw, fx0 + fw);
    for (var gx = g0; gx <= g1; gx++) { var X0 = Math.round(gx * 64 * k + ox) + 0.5; c.moveTo(X0, cy0); c.lineTo(X0, cy1); }
    var h0 = Math.max(0, Math.floor((-oy / k) / 64)), h1 = Math.min(Math.floor(S.H / 64), Math.ceil(((chh - oy) / k) / 64));
    for (var gy = h0; gy <= h1; gy++) { var Y0 = Math.round(gy * 64 * k + oy) + 0.5; c.moveTo(cx0, Y0); c.lineTo(cx1, Y0); }
    c.lineWidth = 1; c.strokeStyle = P.grid; c.stroke();
    c.beginPath(); c.arc(S.sx * k + ox, S.sy * k + oy, 90 * k, 0, TAU); c.stroke();
    c.lineWidth = Math.max(2, 3 * k); c.strokeStyle = P.wall; c.strokeRect(fx0, fy0, fw, fh);

    drawZones(c, S, k, ox, oy);
    drawMarkers(c, S, k, ox, oy);
    drawWeaponsUnder(c, S, k, ox, oy, a, plx, ply);
    drawSolids(c, S, k, ox, oy);
    drawTelegraphs(c, S, k, ox, oy, a);
    drawGems(c, S, k, ox, oy, a);
    drawEnemies(c, S, k, ox, oy, a);
    drawShots(c, S, k, ox, oy, a);
    drawPlayer(c, S, k, ox, oy, a, plx, ply);
    drawFx(c, k, ox, oy);
    // hurt flash: warm vignette at the edges
    if (U.flash > 0 && !U.rm) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      var gr = c.createRadialGradient(cw / 2, chh / 2, Math.min(cw, chh) * 0.3, cw / 2, chh / 2, Math.max(cw, chh) * 0.7);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, rgb(P.err, 0.32 * U.flash));
      c.fillStyle = gr; c.fillRect(0, 0, cw, chh);
    }
    drawOffscreen(c, S, k, ox, oy, a);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawHud(c, S);
    drawRadar(c, S, a);
    drawTouch(c);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
  }
  // terrain: zone blobs (mud, grass, embers) under everything, then the solid rocks and walls; only what's on screen
  function drawZones(c, S, k, ox, oy) {
    if (!S.nZ) return;
    var P = U.pal, cw = U.cv.width, chh = U.cv.height, z, kind;
    for (kind = 1; kind <= 3; kind++) {
      c.beginPath();
      var any = false;
      for (z = 0; z < S.nZ; z++) {
        if (S.zK[z] !== kind) continue;
        var x = S.zX[z] * k + ox, y = S.zY[z] * k + oy, r = S.zR[z] * k;
        if (x + r < 0 || y + r < 0 || x - r > cw || y - r > chh) continue;
        c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); any = true;
      }
      if (!any) continue;
      if (kind === 1) { c.fillStyle = P.mud; c.fill(); }
      else if (kind === 2) { c.fillStyle = P.grass; c.fill(); }
      else { c.globalAlpha = 0.75 + 0.25 * Math.sin(U.clock * 3); c.fillStyle = P.ember; c.fill(); c.globalAlpha = 1; }
    }
    // a little texture: reeds on grass, glints on embers (deterministic per blob)
    c.beginPath();
    for (z = 0; z < S.nZ; z++) {
      if (S.zK[z] !== 2) continue;
      var gx = S.zX[z] * k + ox, gy = S.zY[z] * k + oy, gr = S.zR[z] * k;
      if (gx + gr < 0 || gy + gr < 0 || gx - gr > cw || gy - gr > chh) continue;
      for (var q = 0; q < 5; q++) {
        var qa = z * 2.4 + q * 1.3, qd = gr * (0.15 + 0.13 * q), tx = gx + Math.cos(qa) * qd, ty = gy + Math.sin(qa) * qd, h = 7 * k;
        c.moveTo(tx - 3 * k, ty); c.lineTo(tx - 1 * k, ty - h); c.moveTo(tx, ty); c.lineTo(tx + 2 * k, ty - h * 1.1); c.moveTo(tx + 3 * k, ty); c.lineTo(tx + 5 * k, ty - h * 0.8);
      }
    }
    c.lineWidth = Math.max(1, 1.4 * k); c.strokeStyle = P.grassInk; c.stroke();
  }
  // rocks and walls read as raised stone: a soft shadow, the body, a lighter top face; no ink outline (enemies have one)
  function solidPath(c, S, k, ox, oy, dy, shrink, lift) {
    var cw = U.cv.width, chh = U.cv.height, o, x, y, a, b, rr, any = false;
    c.beginPath();
    for (o = 0; o < S.nO; o++) {
      x = S.oX[o] * k + ox; y = S.oY[o] * k + oy + dy; a = S.oA[o] * k; b = S.oK[o] ? S.oB[o] * k : a;
      if (x + a < -8 || y + b < -8 || x - a > cw + 8 || y - b > chh + 8) continue;
      var sa = a - shrink * k, sb = b - shrink * k;
      if (sa < 2 || sb < 2) continue;
      if (S.oK[o]) { rr = Math.min(sa, sb, 7 * k); polyPath(c, [[x - sa, y - sb - lift * k], [x + sa, y - sb - lift * k], [x + sa, y + sb - lift * k], [x - sa, y + sb - lift * k]], rr); }
      else { c.moveTo(x + sa, y - lift * k); c.arc(x, y - lift * k, sa, 0, TAU); }
      any = true;
    }
    return any;
  }
  function drawSolids(c, S, k, ox, oy) {
    if (!S.nO) return;
    var P = U.pal;
    if (!solidPath(c, S, k, ox, oy, 5 * k, 0, 0)) return;
    c.fillStyle = P.rockShade; c.fill();
    solidPath(c, S, k, ox, oy, 0, 0, 0);
    c.fillStyle = P.rock; c.fill();
    solidPath(c, S, k, ox, oy, 0, 4, 2.5);
    c.fillStyle = P.rockTop; c.fill();
  }
  // under the enemies: the frost aura, mines, the fire cone
  function drawWeaponsUnder(c, S, k, ox, oy, a, plx, ply) {
    var P = U.pal, st = S.st, x = plx * k + ox, y = ply * k + oy;
    if (S.phase === PH.DEAD || U.mode === 'home') return;
    if (st.frost) {
      c.globalAlpha = 0.1; c.fillStyle = P.accent;
      c.beginPath(); c.arc(x, y, st.frostR * k, 0, TAU); c.fill();
      c.globalAlpha = 0.35; c.strokeStyle = P.accent; c.lineWidth = Math.max(1, 1.2 * k); c.setLineDash([4 * k, 7 * k]);
      c.beginPath(); c.arc(x, y, st.frostR * k, U.clock * 0.3, U.clock * 0.3 + TAU); c.stroke(); c.setLineDash([]);
    }
    for (var m = 0; m < S.nMn; m++) {
      var mx = S.mnX[m] * k + ox, my = S.mnY[m] * k + oy, armed = S.mnT[m] <= 0;
      c.globalAlpha = 1;
      c.beginPath(); c.arc(mx, my, 7 * k, 0, TAU); c.fillStyle = P.dark ? rgb(P.sf) : '#fff'; c.fill();
      c.lineWidth = Math.max(1.5, 2 * k); c.strokeStyle = P.accentInk; c.stroke();
      c.beginPath(); c.arc(mx, my, 2.6 * k, 0, TAU); c.fillStyle = armed && Math.sin(U.clock * 8 + m) > 0 ? P.warm : P.accent; c.fill();
    }
    if (S.flmT > 0 && st.flame) {
      var ang = Math.atan2(S.aimY, S.aimX), R = st.flameR * k, f = S.flmT / 0.16;
      c.globalAlpha = 0.22 + 0.18 * f;
      var gr = c.createRadialGradient(x, y, R * 0.1, x, y, R);
      gr.addColorStop(0, P.warmA(0.9)); gr.addColorStop(1, P.warmA(0));
      c.fillStyle = gr;
      c.beginPath(); c.moveTo(x, y); c.arc(x, y, R, ang - 0.5, ang + 0.5); c.closePath(); c.fill();
    }
    c.globalAlpha = 1;
  }
  function drawMarkers(c, S, k, ox, oy) {
    var P = U.pal, t = U.clock;
    for (var m = 0; m < S.nMark; m++) {
      var x = S.mX[m] * k + ox, y = S.mY[m] * k + oy, ty = S.mTy[m], frac = 1 - S.mT[m] / S.mT0[m];
      var R = (ty === T.WARDEN ? 46 : 18 + 2 * Math.min(8, S.mN[m])) * k;
      var pulse = 0.55 + 0.45 * Math.sin(t * 12);
      c.globalAlpha = 0.16 + 0.12 * pulse;
      c.fillStyle = P.warm; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
      c.globalAlpha = 0.9;
      c.lineWidth = Math.max(1.5, 2 * k); c.strokeStyle = P.warm;
      c.beginPath(); c.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + TAU * frac); c.stroke();
      // a ghost of what's coming
      var spr = U.spr.en[ty];
      c.globalAlpha = 0.35 + 0.3 * frac;
      c.drawImage(spr, x - spr.width / 2, y - spr.height / 2);
      // and where it is, when it's off screen
      if (x < 0 || y < 0 || x > U.cv.width || y > U.cv.height) { edgePos(x, y, _ep); pointer(c, _ep[0], _ep[1], _ep[2], (8 + 2 * pulse) * U.dpr, P.warm, 0.95); }
    }
    c.globalAlpha = 1;
  }
  // where an off-screen point (device px) shows on the edge: [x, y, angle], inside an inset box that clears
  // the HUD rows at the top, and stepping around the minimap
  var _ep = [0, 0, 0];
  function edgePos(x, y, out) {
    var dpr = U.dpr, m = 16 * dpr, top = (U.S && U.S.boss >= 0 ? (U.W < 520 ? 76 : 60) : 44) * dpr;
    var cw = U.cv.width, chh = U.cv.height, cx = cw / 2, cy = (top + chh - m) / 2, dx = x - cx, dy = y - cy;
    var s = Math.min((cw / 2 - m) / Math.abs(dx || 1e-6), (chh - m - top) / 2 / Math.abs(dy || 1e-6));
    var ax = cx + dx * s, ay = cy + dy * s, R = U.radarR;
    if (R && ax > R[0] - 8 * dpr && ay < R[3] + 8 * dpr) {
      if (ay <= top + 2 * dpr) ax = R[0] - 10 * dpr; else ay = R[3] + 10 * dpr;
    }
    out[0] = ax; out[1] = ay; out[2] = Math.atan2(dy, dx);
    return out;
  }
  function pointer(c, x, y, ang, r, col, alpha) {
    var cs = Math.cos(ang), sn = Math.sin(ang);
    c.setTransform(cs, sn, -sn, cs, x, y);
    c.globalAlpha = alpha;
    c.beginPath(); c.moveTo(r, 0); c.lineTo(-r * 0.7, r * 0.8); c.lineTo(-r * 0.3, 0); c.lineTo(-r * 0.7, -r * 0.8); c.closePath();
    c.fillStyle = col; c.fill();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
  }
  // off-screen awareness: a small pip for everything out of view (bigger when nearer), a clear pointer for the
  // nearest, and warm, pulsing pointers for what's about to hurt: a Ram winding up or charging, a Lamp about to
  // fire, a Moth about to dart, the Warden, and enemy shots on their way to you
  function isDanger(S, i) {
    var E = S.E, t = E.t[i], st = E.st[i];
    if (t === T.WARDEN) return true;
    if (t === T.RAM) return st === 1 || st === 2;
    if (t === T.MOTH) return st >= 1;
    if (t === T.LAMP) { var dx = E.x[i] - S.px, dy = E.y[i] - S.py; return E.a[i] < 0.7 && dx * dx + dy * dy < 560 * 560; }
    if (t === T.SPIRE) return st === 1;
    if (t === T.DELVER) return st === 1;
    return E.el[i] > 0;
  }
  function drawOffscreen(c, S, k, ox, oy, a) {
    if (U.mode === 'home' || S.over || S.phase === PH.PICK) return;
    var E = S.E, Q = S.Q, P = U.pal, ia = 1 - a, cw = U.cv.width, chh = U.cv.height, dpr = U.dpr;
    if (U.W / U.zoom >= S.W + 2 * X.CAM_M && U.H / U.zoom >= S.H + 2 * X.CAM_M) return;   // the whole map is on screen
    var pulse = 0.5 + 0.5 * Math.sin(U.clock * 11), near = -1, nd = 1e18, i, wx, wy, x, y, r, dx, dy, d2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    // pips, one path: only what's within reach (a big map holds far more than the edge can show), at most PIPS
    c.beginPath();
    var pips = 0;
    for (i = 0; i < E.hi; i++) {
      if (!E.on[i]) continue;
      wx = E.px[i] * ia + E.x[i] * a; wy = E.py[i] * ia + E.y[i] * a; x = wx * k + ox; y = wy * k + oy; r = E.r[i] * k;
      if (x > -r && x < cw + r && y > -r && y < chh + r) continue;
      dx = wx - S.px; dy = wy - S.py; d2 = dx * dx + dy * dy;
      if (d2 > 1100 * 1100 || E.t[i] === T.DELVER && E.st[i] === 0 || isDanger(S, i)) continue;
      if (d2 < nd) { nd = d2; near = i; }
      if (pips >= 160) continue;
      pips++;
      edgePos(x, y, _ep);
      var pr = (1.6 + 1.6 * clamp(1 - Math.sqrt(d2) / 700, 0, 1)) * dpr;
      c.moveTo(_ep[0] + pr, _ep[1]); c.arc(_ep[0], _ep[1], pr, 0, TAU);
    }
    c.globalAlpha = 0.5; c.fillStyle = P.muted; c.fill();
    // the nearest one gets a proper pointer
    if (near >= 0) {
      x = (E.px[near] * ia + E.x[near] * a) * k + ox; y = (E.py[near] * ia + E.y[near] * a) * k + oy;
      edgePos(x, y, _ep); pointer(c, _ep[0], _ep[1], _ep[2], 7 * dpr, P.text, 0.75);
    }
    // danger
    for (i = 0; i < E.hi; i++) {
      if (!E.on[i]) continue;
      x = (E.px[i] * ia + E.x[i] * a) * k + ox; y = (E.py[i] * ia + E.y[i] * a) * k + oy; r = E.r[i] * k;
      if (x > -r && x < cw + r && y > -r && y < chh + r) continue;
      if (!isDanger(S, i)) continue;
      dx = E.x[i] - S.px; dy = E.y[i] - S.py;
      if (dx * dx + dy * dy > 1400 * 1400) continue;
      var big = E.t[i] === T.WARDEN;
      edgePos(x, y, _ep);
      pointer(c, _ep[0], _ep[1], _ep[2], (big ? 11 : 8.5) * dpr * (1 + 0.18 * pulse), big ? P.danger : P.warm, 0.7 + 0.3 * pulse);
    }
    // shots heading your way
    for (i = 0; i < Q.hi; i++) {
      if (!Q.on[i]) continue;
      x = (Q.px[i] * ia + Q.x[i] * a) * k + ox; y = (Q.py[i] * ia + Q.y[i] * a) * k + oy;
      if (x > 0 && x < cw && y > 0 && y < chh) continue;
      var vx = Q.vx[i], vy = Q.vy[i], v2 = vx * vx + vy * vy;
      dx = S.px - Q.x[i]; dy = S.py - Q.y[i];
      var tc = v2 > 0 ? (dx * vx + dy * vy) / v2 : -1;
      if (tc <= 0 || tc > 1.6) continue;
      var mx = dx - vx * tc, my = dy - vy * tc;
      if (mx * mx + my * my > 48 * 48) continue;
      edgePos(x, y, _ep);
      pointer(c, _ep[0], _ep[1], _ep[2], 5.5 * dpr, P.warm, 0.95);
    }
    c.globalAlpha = 1;
  }
  // the minimap: where it shows (CSS px) and its box in device px (pointers step around it)
  // [x, y, w, h] in CSS px; the long side of the map gets the full size
  function radarBox() {
    var vw = U.W / U.zoom, vh = U.H / U.zoom, S = U.S;
    if (!U.prefs.radar || U.mode === 'home' || S.over || vw >= S.W && vh >= S.H) return null;
    var sz = U.W >= 700 ? 104 : 80, l = Math.max(S.W, S.H), w = Math.round(sz * S.W / l), h = Math.round(sz * S.H / l);
    return [U.W - 10 - w, 54, w, h];
  }
  // the terrain at minimap scale, drawn once per map / size / theme
  function radarTerrain(S, w, h) {
    var key = S.seed + ':' + S.map + ':' + w + 'x' + h + ':' + U.themeKey + ':' + U.dpr;
    if (U.radarCv && U.radarKey === key) return U.radarCv;
    var d = U.dpr, cv = U.radarCv || mkCanvas(1, 1), P = U.pal;
    cv.width = Math.max(1, Math.round(w * d)); cv.height = Math.max(1, Math.round(h * d));
    var c = cv.getContext('2d'), sc = w / S.W * d, i;
    if (!c) return null;
    c.clearRect(0, 0, cv.width, cv.height);
    for (i = 0; i < S.nZ; i++) {
      c.fillStyle = S.zK[i] === 1 ? P.mud : S.zK[i] === 2 ? P.grass : P.ember;
      c.beginPath(); c.arc(S.zX[i] * sc, S.zY[i] * sc, Math.max(1, S.zR[i] * sc), 0, TAU); c.fill();
    }
    c.fillStyle = P.rockInk;
    c.beginPath();
    for (i = 0; i < S.nO; i++) {
      var x = S.oX[i] * sc, y = S.oY[i] * sc, a = Math.max(0.8, S.oA[i] * sc);
      if (S.oK[i]) { var b = Math.max(0.8, S.oB[i] * sc); c.rect(x - a, y - b, a * 2, b * 2); }
      else { c.moveTo(x + a, y); c.arc(x, y, a, 0, TAU); }
    }
    c.fill();
    U.radarCv = cv; U.radarKey = key;
    return cv;
  }
  function drawRadar(c, S, a) {
    var b = radarBox();
    if (!b) return;
    var P = U.pal, x0 = b[0], y0 = b[1], bw = b[2], bh = b[3], sc = bw / S.W, E = S.E, ia = 1 - a, i, x, y;
    c.globalAlpha = 1;
    c.fillStyle = rgb(P.sf, P.dark ? 0.8 : 0.85);
    c.fillRect(x0, y0, bw, bh);
    var tc = (S.nO || S.nZ) ? radarTerrain(S, bw, bh) : null;
    if (tc) { c.globalAlpha = 0.9; c.drawImage(tc, x0, y0, bw, bh); c.globalAlpha = 1; }
    c.lineWidth = 1; c.strokeStyle = P.wall; c.strokeRect(x0 + 0.5, y0 + 0.5, bw - 1, bh - 1);
    // your view
    var vw = U.W / U.zoom, vh = U.H / U.zoom;
    var rx0 = clamp(U.cam.x - vw / 2, 0, S.W) * sc + x0, ry0 = clamp(U.cam.y - vh / 2, 0, S.H) * sc + y0;
    var rx1 = clamp(U.cam.x + vw / 2, 0, S.W) * sc + x0, ry1 = clamp(U.cam.y + vh / 2, 0, S.H) * sc + y0;
    c.strokeStyle = P.faint; c.strokeRect(Math.round(rx0) + 0.5, Math.round(ry0) + 0.5, Math.max(1, Math.round(rx1 - rx0) - 1), Math.max(1, Math.round(ry1 - ry0) - 1));
    // spawn markers
    c.beginPath();
    for (i = 0; i < S.nMark; i++) { x = x0 + S.mX[i] * sc; y = y0 + S.mY[i] * sc; c.moveTo(x + 3, y); c.arc(x, y, 3, 0, TAU); }
    c.strokeStyle = P.warm; c.lineWidth = 1.2; c.stroke();
    // enemies: plain, then danger
    c.beginPath();
    for (i = 0; i < E.hi; i++) {
      if (!E.on[i] || isDanger(S, i) || E.t[i] === T.DELVER && E.st[i] === 0) continue;
      x = x0 + E.x[i] * sc; y = y0 + E.y[i] * sc;
      c.rect(x - 0.9, y - 0.9, 1.8, 1.8);
    }
    c.fillStyle = P.muted; c.fill();
    c.beginPath();
    for (i = 0; i < E.hi; i++) {
      if (!E.on[i] || !isDanger(S, i)) continue;
      var rr = E.t[i] === T.WARDEN ? 3.5 : E.el[i] ? 2.4 : 1.8;
      x = x0 + (E.px[i] * ia + E.x[i] * a) * sc; y = y0 + (E.py[i] * ia + E.y[i] * a) * sc;
      c.moveTo(x + rr, y); c.arc(x, y, rr, 0, TAU);
    }
    c.fillStyle = P.warm; c.fill();
    // you
    var px = x0 + (S.ppx * ia + S.px * a) * sc, py = y0 + (S.ppy * ia + S.py * a) * sc;
    c.beginPath(); c.arc(px, py, 2.6, 0, TAU); c.fillStyle = P.accent; c.fill();
  }
  function drawTelegraphs(c, S, k, ox, oy, a) {
    var E = S.E, P = U.pal, ia = 1 - a, t = U.clock, pulse = 0.5 + 0.5 * Math.sin(t * 18);
    c.lineCap = 'round';
    for (var i = 0; i < E.hi; i++) {
      if (!E.on[i]) continue;
      var ty = E.t[i], st = E.st[i];
      var x = (E.px[i] * ia + E.x[i] * a) * k + ox, y = (E.py[i] * ia + E.y[i] * a) * k + oy, r = E.r[i] * k;
      if (ty === T.RAM && st === 1 || ty === T.WARDEN && st === 2) {
        // a warm lane where it will charge
        var len = (ty === T.RAM ? 300 : 520) * k, w = r * 2, dx = E.dx[i], dy = E.dy[i];
        c.globalAlpha = 0.12 + 0.12 * pulse;
        c.fillStyle = P.warm;
        c.save(); c.translate(x, y); c.rotate(Math.atan2(dy, dx));
        c.fillRect(0, -w / 2, len, w);
        c.globalAlpha = 0.7; c.strokeStyle = P.warm; c.lineWidth = Math.max(1, 1.5 * k);
        c.setLineDash([6 * k, 6 * k]); c.strokeRect(0, -w / 2, len, w); c.setLineDash([]);
        c.restore();
      } else if (ty === T.LAMP && E.a[i] < 0.45) {
        var f = clamp(1 - E.a[i] / 0.45, 0, 1);
        c.globalAlpha = 0.25 + 0.6 * f; c.strokeStyle = P.warm; c.lineWidth = Math.max(1.5, 2.5 * k);
        c.beginPath(); c.arc(x, y, r * (2.2 - 1.1 * f), 0, TAU); c.stroke();
      } else if (ty === T.MOTH && st === 1) {
        c.globalAlpha = 0.35 + 0.4 * pulse; c.strokeStyle = P.warm; c.lineWidth = Math.max(1.5, 2 * k);
        c.beginPath(); c.arc(x, y, r * 1.8, 0, TAU); c.stroke();
      } else if (ty === T.HIVE && st === 1) {
        var hf = clamp(1 - E.a[i] / 0.8, 0, 1);
        c.globalAlpha = 0.2 + 0.5 * hf; c.strokeStyle = P.warm; c.lineWidth = Math.max(1.5, 2 * k);
        c.beginPath(); c.arc(x, y, r * (1.3 + hf * 0.9), 0, TAU); c.stroke();
      } else if (ty === T.SPIRE && st === 1) {
        // a sight line that tracks you, then locks (solid) just before the shot
        var lock = E.b[i] <= 0.3, sl = 620 * k;
        c.globalAlpha = lock ? 0.85 : 0.3 + 0.25 * pulse; c.strokeStyle = P.warm; c.lineWidth = Math.max(1, (lock ? 2.2 : 1.4) * k);
        if (!lock) c.setLineDash([8 * k, 6 * k]);
        c.beginPath(); c.moveTo(x + E.dx[i] * r, y + E.dy[i] * r); c.lineTo(x + E.dx[i] * sl, y + E.dy[i] * sl); c.stroke();
        c.setLineDash([]);
      } else if (ty === T.DELVER && st === 1) {
        var sf = clamp(1 - E.b[i] / 0.75, 0, 1);
        c.globalAlpha = 0.25 + 0.55 * sf; c.strokeStyle = P.warm; c.lineWidth = Math.max(1.5, 2.5 * k);
        c.beginPath(); c.arc(x, y, r * (2.6 - 1.4 * sf), 0, TAU); c.stroke();
      } else if (ty === T.WARDEN && (st === 1 || st === 4 || st === 6)) {
        var tele = st === 1 ? 0.9 : st === 4 ? 0.6 : 0.7, wf = clamp(1 - E.b[i] / tele, 0, 1);
        c.strokeStyle = P.warm; c.lineWidth = Math.max(2, 3 * k);
        if (st === 1) {   // ring: a ring closing in on the Warden
          c.globalAlpha = 0.3 + 0.5 * wf;
          c.beginPath(); c.arc(x, y, r * (3.4 - 2 * wf), 0, TAU); c.stroke();
        } else if (st === 4) {   // spiral: spinning spokes
          c.globalAlpha = 0.35 + 0.45 * wf;
          c.beginPath();
          for (var s = 0; s < 3; s++) { var sa = t * 4 + TAU * s / 3; c.moveTo(x + Math.cos(sa) * r * 1.1, y + Math.sin(sa) * r * 1.1); c.lineTo(x + Math.cos(sa) * r * 2.3, y + Math.sin(sa) * r * 2.3); }
          c.stroke();
        } else {   // summon: four warm dots where they'll appear
          c.globalAlpha = 0.3 + 0.5 * wf; c.fillStyle = P.warm;
          for (var q = 0; q < 4; q++) { var qa = TAU * q / 4 + 0.4; c.beginPath(); c.arc(x + Math.cos(qa) * 54 * k, y + Math.sin(qa) * 54 * k, 7 * k, 0, TAU); c.fill(); }
        }
      }
    }
    c.globalAlpha = 1;
  }
  function drawGems(c, S, k, ox, oy, a) {
    var G = S.G, ia = 1 - a, spr = U.spr, cw = U.cv.width, chh = U.cv.height;
    for (var i = 0; i < G.hi; i++) {
      if (!G.on[i]) continue;
      var x = (G.px[i] * ia + G.x[i] * a) * k + ox, y = (G.py[i] * ia + G.y[i] * a) * k + oy;
      if (x < -30 || y < -30 || x > cw + 30 || y > chh + 30) continue;
      var img = G.k[i] === 2 ? spr.health : G.k[i] === 1 ? spr.gemBig : spr.gem;
      c.globalAlpha = G.l[i] < 3 && !G.pull[i] ? (Math.sin(U.clock * 20) > 0 ? 0.9 : 0.35) : 1;
      if (G.k[i] === 2) { var s = 1 + 0.08 * Math.sin(U.clock * 6); c.drawImage(img, x - img.width * s / 2, y - img.height * s / 2, img.width * s, img.height * s); }
      else c.drawImage(img, x - img.width / 2, y - img.height / 2);
    }
    c.globalAlpha = 1;
  }
  var ROT = [true, false, false, true, false, false, false, true, false, false, true, true, false];
  function drawEnemies(c, S, k, ox, oy, a) {
    var E = S.E, ia = 1 - a, cw = U.cv.width, chh = U.cv.height, spr = U.spr;
    // batched by kind, so each sprite is bound once in a row
    for (var ty = 0; ty < TYPES.length; ty++) {
      var img = spr.en[ty], fimg = spr.fl[ty], hw = img.width / 2, hh = img.height / 2, rot = ROT[ty] || ty === T.WARDEN;
      c.setTransform(1, 0, 0, 1, 0, 0);
      for (var i = 0; i < E.hi; i++) {
        if (!E.on[i] || E.t[i] !== ty) continue;
        var x = (E.px[i] * ia + E.x[i] * a) * k + ox, y = (E.py[i] * ia + E.y[i] * a) * k + oy;
        if (x < -hw || y < -hh || x > cw + hw || y > chh + hh) continue;
        var im = E.fl[i] > 0 ? fimg : img;
        if (ty === T.MOTH && E.st[i] === 1 && Math.sin(U.clock * 40) > 0) im = fimg;   // flicker before a dart
        if (ty === T.DELVER && E.st[i] !== 2) {
          // burrowed: a moving mound of earth; surfacing / digging: half in the ground
          if (E.st[i] === 0) { mound(c, x, y, E.r[i] * k, i); continue; }
          c.globalAlpha = E.st[i] === 1 ? 0.4 + 0.6 * clamp(1 - E.b[i] / 0.75, 0, 1) : clamp(E.b[i] / 0.45, 0.2, 1);
        }
        if (rot) {
          var ang;
          if (ty === T.WARDEN) ang = U.clock * 0.6;
          else if (ty === T.RAM && E.st[i] >= 1) ang = Math.atan2(E.dy[i], E.dx[i]);
          else ang = Math.atan2(E.vy[i], E.vx[i]);
          var cs = Math.cos(ang), sn = Math.sin(ang);
          c.setTransform(cs, sn, -sn, cs, x, y);
          c.drawImage(im, -hw, -hh);
        } else c.drawImage(im, x - hw, y - hh);
        c.globalAlpha = 1;
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    // elites: a red ring that turns slowly
    var P0 = U.pal, any = false;
    c.beginPath();
    for (var e = 0; e < E.hi; e++) {
      if (!E.on[e] || !E.el[e]) continue;
      var ex = (E.px[e] * ia + E.x[e] * a) * k + ox, ey = (E.py[e] * ia + E.y[e] * a) * k + oy, er = (E.r[e] + 5) * k;
      if (ex < -er || ey < -er || ex > cw + er || ey > chh + er) continue;
      for (var sgm = 0; sgm < 3; sgm++) { var s0 = U.clock * 1.4 + sgm * TAU / 3; c.moveTo(ex + Math.cos(s0) * er, ey + Math.sin(s0) * er); c.arc(ex, ey, er, s0, s0 + 1.4); }
      any = true;
    }
    if (any) { c.lineWidth = Math.max(1.5, 2.2 * k); c.strokeStyle = P0.danger; c.stroke(); }
    // health bars for sturdy kinds that are hurt
    var P = U.pal;
    for (var j = 0; j < E.hi; j++) {
      if (!E.on[j]) continue;
      var t2 = E.t[j];
      if ((t2 !== T.SLAB && t2 !== T.HIVE && t2 !== T.POD && !E.el[j]) || E.hp[j] >= E.max[j]) continue;
      var bx = (E.px[j] * ia + E.x[j] * a) * k + ox, by = (E.py[j] * ia + E.y[j] * a) * k + oy - (E.r[j] + 8) * k;
      var bw = E.r[j] * 1.6 * k, bh = Math.max(2, 2.5 * k);
      c.fillStyle = P.hpEmpty; c.fillRect(bx - bw / 2, by, bw, bh);
      c.fillStyle = P.ink[TYPES[t2].col]; c.fillRect(bx - bw / 2, by, bw * clamp(E.hp[j] / E.max[j], 0, 1), bh);
    }
  }
  function mound(c, x, y, r, i) {
    var P = U.pal, w = Math.sin(U.clock * 9 + i) * 0.15;
    c.globalAlpha = 0.55; c.fillStyle = P.mud;
    c.beginPath(); c.ellipse(x, y, r * (1.25 + w), r * (0.8 - w), 0, 0, TAU); c.fill();
    c.globalAlpha = 0.7; c.fillStyle = P.rockInk;
    c.beginPath();
    for (var q = 0; q < 3; q++) { var qa = U.clock * 5 + i + q * 2.1, qx = x + Math.cos(qa) * r * 0.6, qy = y + Math.sin(qa) * r * 0.4; c.moveTo(qx + r * 0.2, qy); c.arc(qx, qy, r * 0.2, 0, TAU); }
    c.fill();
    c.globalAlpha = 1;
  }
  function drawShots(c, S, k, ox, oy, a) {
    var B = S.B, Q = S.Q, ia = 1 - a, cw = U.cv.width, chh = U.cv.height, spr = U.spr;
    var img = spr.bullet, crit = spr.crit, base = 6;   // sprites were built at r = 6
    for (var i = 0; i < B.hi; i++) {
      if (!B.on[i]) continue;
      var x = (B.px[i] * ia + B.x[i] * a) * k + ox, y = (B.py[i] * ia + B.y[i] * a) * k + oy;
      if (x < -20 || y < -20 || x > cw + 20 || y > chh + 20) continue;
      var s = B.r[i] / base, im = (B.f[i] & 1) ? crit : img, w = im.width * s, h = im.height * s;
      var ang = Math.atan2(B.vy[i], B.vx[i]);
      if (B.f[i] & 8) { im = spr.shard; w = im.width * 1.3; h = im.height * 1.3; ang = U.clock * 18 + i; }
      else if (B.f[i] & 16) {
        c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.5; c.fillStyle = U.pal.warm;
        c.beginPath(); c.arc(x - B.vx[i] / 430 * 9 * k, y - B.vy[i] / 430 * 9 * k, 4 * k, 0, TAU); c.fill(); c.globalAlpha = 1;
      }
      var cs = Math.cos(ang), sn = Math.sin(ang);
      c.setTransform(cs, sn, -sn, cs, x, y);
      c.drawImage(im, -w / 2, -h / 2, w, h);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    var sh = spr.shot;
    for (var j = 0; j < Q.hi; j++) {
      if (!Q.on[j]) continue;
      var qx = (Q.px[j] * ia + Q.x[j] * a) * k + ox, qy = (Q.py[j] * ia + Q.y[j] * a) * k + oy;
      if (qx < -20 || qy < -20 || qx > cw + 20 || qy > chh + 20) continue;
      var qs = Q.r[j] / 8, qw = sh.width * qs, qh = sh.height * qs;
      c.drawImage(sh, qx - qw / 2, qy - qh / 2, qw, qh);
    }
  }
  function drawPlayer(c, S, k, ox, oy, a, plx, ply) {
    var P = U.pal, x = plx * k + ox, y = ply * k + oy, r = X.PR * k;
    if (S.phase === PH.DEAD) return;
    var blink = S.inv > 0 && S.dashT <= 0 && Math.sin(U.clock * 40) > 0;
    // orbit shards
    if (S.st.orbit) {
      var n = S.st.orbit, R = (46 + 4 * n) * k, sh = U.spr.shard;
      for (var q = 0; q < n; q++) {
        var oa = S.orbA + TAU * q / n + a * 3.1 * DT, qx = x + Math.cos(oa) * R, qy = y + Math.sin(oa) * R, cs = Math.cos(oa + 1.57), sn = Math.sin(oa + 1.57);
        c.setTransform(cs, sn, -sn, cs, qx, qy); c.drawImage(sh, -sh.width / 2, -sh.height / 2);
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    // drones
    if (S.st.drones) {
      var dp = [0, 0];
      for (var dk = 0; dk < S.st.drones; dk++) {
        X.dronePos(S, dk, dp);
        var ddx = (dp[0] - S.px + plx) * k + ox, ddy = (dp[1] - S.py + ply) * k + oy, dr = 5 * k;
        c.beginPath(); c.moveTo(ddx, ddy - dr); c.lineTo(ddx + dr, ddy); c.lineTo(ddx, ddy + dr); c.lineTo(ddx - dr, ddy); c.closePath();
        c.fillStyle = P.dark ? rgb(P.sf) : '#fff'; c.fill(); c.lineWidth = Math.max(1.2, 1.6 * k); c.strokeStyle = P.accentInk; c.stroke();
      }
    }
    // dash charges beyond the first: small dots under you
    if (S.st.dashes > 1) {
      for (var ci = 0; ci < S.st.dashes; ci++) {
        c.beginPath(); c.arc(x + (ci - (S.st.dashes - 1) / 2) * 7 * k, y + r + 9 * k, 2.2 * k, 0, TAU);
        c.fillStyle = ci < S.dashC ? P.accent : P.hpEmpty; c.fill();
      }
    }
    // dash cooldown ring
    if (S.dashCd > 0) {
      var frac = 1 - S.dashCd / S.st.dashCd;
      c.globalAlpha = 0.5; c.strokeStyle = P.faint; c.lineWidth = Math.max(1.5, 2 * k);
      c.beginPath(); c.arc(x, y, r + 6 * k, -Math.PI / 2, -Math.PI / 2 + TAU * frac); c.stroke();
      c.globalAlpha = 1;
    }
    if (S.aeg > 0) {
      c.globalAlpha = 0.55; c.strokeStyle = P.accent; c.lineWidth = Math.max(1.5, 2 * k);
      c.beginPath(); c.arc(x, y, r + 11 * k, 0, TAU); c.stroke(); c.globalAlpha = 1;
    }
    c.globalAlpha = blink ? 0.35 : 1;
    // body
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    c.fillStyle = S.hurtT > 0 ? '#fff' : P.accent; c.fill();
    c.lineWidth = Math.max(1.5, 2.4 * k); c.strokeStyle = P.accentInk; c.stroke();
    // aim notch
    var ax = S.aimX, ay = S.aimY;
    c.beginPath(); c.moveTo(x + ax * r * 0.35, y + ay * r * 0.35); c.lineTo(x + ax * (r + 7 * k), y + ay * (r + 7 * k));
    c.lineWidth = Math.max(2, 3.2 * k); c.strokeStyle = P.accentInk; c.lineCap = 'round'; c.stroke();
    c.beginPath(); c.arc(x, y, r * 0.3, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
    c.globalAlpha = 1;
    // a soft aim guide for the mouse
    if (U.dev === 'kbm' && U.mouseIn && U.mode === 'play') {
      var mx = U.mouseX * U.dpr, my = U.mouseY * U.dpr;
      c.strokeStyle = P.faint; c.lineWidth = 1.2 * U.dpr; c.globalAlpha = 0.8;
      c.beginPath(); c.arc(mx, my, 7 * U.dpr, 0, TAU); c.moveTo(mx - 11 * U.dpr, my); c.lineTo(mx - 4 * U.dpr, my); c.moveTo(mx + 4 * U.dpr, my); c.lineTo(mx + 11 * U.dpr, my);
      c.moveTo(mx, my - 11 * U.dpr); c.lineTo(mx, my - 4 * U.dpr); c.moveTo(mx, my + 4 * U.dpr); c.lineTo(mx, my + 11 * U.dpr); c.stroke();
      c.globalAlpha = 1;
    }
  }
  function drawFx(c, k, ox, oy) {
    var F = U.fx, p = F.p, i;
    // particles batched by color index
    for (var ci = 0; ci < 5 + TYPES.length; ci++) {
      var any = false;
      for (i = 0; i < p.n; i++) {
        if (p.c[i] !== ci) continue;
        if (!any) { c.fillStyle = colOf(ci); any = true; }
        var s = p.s[i] * k, al = p.l[i] / p.l0[i];
        c.globalAlpha = al;
        c.fillRect(p.x[i] * k + ox - s / 2, p.y[i] * k + oy - s / 2, s, s);
      }
    }
    var R = F.r;
    c.lineWidth = Math.max(1, 2 * k);
    for (i = 0; i < R.n; i++) {
      var f = 1 - R.l[i] / R.l0[i];
      c.globalAlpha = (1 - f) * 0.7; c.strokeStyle = colOf(R.c[i]);
      c.beginPath(); c.arc(R.x[i] * k + ox, R.y[i] * k + oy, (R.r0[i] + (R.r1[i] - R.r0[i]) * f) * k, 0, TAU); c.stroke();
    }
    var A = F.a;
    if (A.n) {
      c.strokeStyle = U.pal.accent; c.lineWidth = Math.max(1.5, 2 * k);
      for (i = 0; i < A.n; i++) {
        c.globalAlpha = A.l[i] / 0.14;
        var x0 = A.x0[i] * k + ox, y0 = A.y0[i] * k + oy, x1 = A.x1[i] * k + ox, y1 = A.y1[i] * k + oy, mx = (x0 + x1) / 2 + (y1 - y0) * 0.15, my = (y0 + y1) / 2 - (x1 - x0) * 0.15;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(mx, my); c.lineTo(x1, y1); c.stroke();
      }
    }
    var Bm = F.b;
    if (Bm.n) {
      c.lineCap = 'round';
      for (i = 0; i < Bm.n; i++) {
        var bf = Bm.l[i] / 0.22, bx0 = Bm.x0[i] * k + ox, by0 = Bm.y0[i] * k + oy, bx1 = Bm.x1[i] * k + ox, by1 = Bm.y1[i] * k + oy;
        c.globalAlpha = 0.35 * bf; c.strokeStyle = U.pal.accent; c.lineWidth = Math.max(3, 14 * k * bf);
        c.beginPath(); c.moveTo(bx0, by0); c.lineTo(bx1, by1); c.stroke();
        c.globalAlpha = 0.9 * bf; c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.5, 4 * k * bf); c.stroke();
      }
    }
    var D = F.d;
    if (D.n) {
      c.textAlign = 'center'; c.textBaseline = 'middle';
      for (i = 0; i < D.n; i++) {
        c.globalAlpha = Math.min(1, D.l[i] / 0.3);
        c.font = (D.cr[i] ? '700 ' : '600 ') + Math.round((D.cr[i] ? 13 : 11) * U.dpr) + 'px ' + U.pal.font;
        c.fillStyle = D.cr[i] ? U.pal.accentInk : U.pal.muted;
        c.fillText(String(Math.round(D.v[i])), D.x[i] * k + ox, D.y[i] * k + oy);
      }
    }
    c.globalAlpha = 1;
  }
  // HUD in css px. Minimal text: values over tiny labels.
  function hudText(c, s, x, y, size, weight, col, align) {
    c.font = weight + ' ' + size + 'px ' + U.pal.font;
    c.fillStyle = col; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic';
    c.fillText(s, x, y);
  }
  function drawHud(c, S) {
    var P = U.pal, W = U.W, H = U.H, i;
    if (U.mode === 'home') return;
    var pad = 10;
    // HP pips
    var max = S.st.maxHp, hp = S.hp, pr = W < 420 ? 5 : 6, gap = pr * 2 + 4;
    for (i = 0; i < max; i++) {
      var px = pad + pr + i * gap, py = pad + pr + 2;
      c.beginPath(); c.arc(px, py, pr, 0, TAU);
      if (i < hp) { c.fillStyle = P.hp; c.fill(); }
      else { c.lineWidth = 1.4; c.strokeStyle = P.hpEmpty; c.stroke(); }
    }
    for (i = 0; i < S.aeg; i++) {
      var axx = pad + pr + (max + i) * gap + 2, ayy = pad + pr + 2;
      c.beginPath(); c.moveTo(axx, ayy - pr); c.lineTo(axx + pr * 0.8, ayy); c.lineTo(axx, ayy + pr); c.lineTo(axx - pr * 0.8, ayy); c.closePath();
      c.lineWidth = 1.6; c.strokeStyle = P.accent; c.stroke();
    }
    // build icons under the HP
    var held = U.heldCache || [], ix = pad, iy = pad + pr * 2 + 10, isz = 16;
    c.textBaseline = 'middle'; c.textAlign = 'center';
    for (i = 0; i < held.length; i++) {
      var hx = ix + (i % 12) * (isz + 3), hy = iy + Math.floor(i / 12) * (isz + 3);
      c.globalAlpha = 0.9;
      c.fillStyle = P.dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
      c.fillRect(hx, hy, isz, isz);
      c.font = '600 10px ' + P.font; c.fillStyle = P.muted;
      c.fillText(UPS[held[i][0]].ic, hx + isz / 2, hy + isz / 2 + 0.5);
      if (held[i][1] > 1) { c.font = '700 7px ' + P.font; c.fillStyle = P.text; c.fillText(String(held[i][1]), hx + isz - 3, hy + isz - 3); }
    }
    c.globalAlpha = 1;
    // wave + progress (center)
    var left = S.phase === PH.FIGHT ? X.waveLeft(S) : 0;
    if (U.hud.wave !== S.wave || U.hud.left !== left) { U.hud.wave = S.wave; U.hud.left = left; U.hud.waveS = 'WAVE ' + S.wave + (left > 0 ? ' · ' + fmt(left) + ' LEFT' : ''); }
    var cx = W / 2, wl = U.hud.waveS;
    hudText(c, wl, cx, pad + 10, 10, '600', P.muted, 'center');
    var bw = Math.min(140, W * 0.3), prog = X.progress(S);
    c.fillStyle = P.hpEmpty; c.fillRect(cx - bw / 2, pad + 15, bw, 3);
    c.fillStyle = P.accent; c.fillRect(cx - bw / 2, pad + 15, bw * prog, 3);
    // boss bar
    if (S.boss >= 0 && S.E.on[S.boss]) {
      var bb = Math.min(260, W * 0.6, U.radarR ? W - 2 * (W >= 700 ? 104 : 84) : 1e9), bf = clamp(S.E.hp[S.boss] / S.E.max[S.boss], 0, 1);
      // on a narrow canvas the build icons reach the middle, so the bar sits under them
      var by = W < 520 && held.length ? iy + Math.ceil(held.length / 12) * (isz + 3) + 4 : pad + 28;
      hudText(c, 'WARDEN', cx, by + 6, 9, '600', P.muted, 'center');
      c.fillStyle = P.hpEmpty; c.fillRect(cx - bb / 2, by + 10, bb, 5);
      c.fillStyle = P.ink.red; c.fillRect(cx - bb / 2, by + 10, bb * bf, 5);
    }
    // score + combo (right)
    if (U.hud.score !== S.score) { U.hud.score = S.score; U.hud.scoreS = fmt(S.score); }
    hudText(c, U.hud.scoreS, W - pad, pad + 14, 16, '700', P.text, 'right');
    var mult = X.comboMult(S.combo);
    if (S.combo > 0) {
      if (U.hud.mult !== mult) { U.hud.mult = mult; U.hud.multS = fmtMult(mult); }
      hudText(c, U.hud.multS, W - pad, pad + 30, 11, '700', mult > 1 ? P.accentInk : P.muted, 'right');
      var tw = 44, tf = clamp(S.comboT / S.st.comboT, 0, 1);
      c.fillStyle = P.hpEmpty; c.fillRect(W - pad - tw, pad + 34, tw, 2);
      c.fillStyle = mult > 1 ? P.accent : P.faint; c.fillRect(W - pad - tw, pad + 34, tw * tf, 2);
    }
    // phase text: minimal
    if (S.phase === PH.INTRO && S.tick > 0) {
      var it = S.phT;
      c.globalAlpha = clamp(it / 0.4, 0, 1);
      hudText(c, 'Wave ' + S.wave, cx, H * 0.38, 22, '700', P.text, 'center');
      if (S.wave % 5 === 0) hudText(c, 'WARDEN', cx, H * 0.38 + 20, 10, '600', P.warm, 'center');
      else if (S.wave === 1) {
        hudText(c, X.MAPS[S.map].name.toUpperCase(), cx, H * 0.38 + 20, 10, '600', P.accentInk, 'center');
        if (U.S.daily) hudText(c, 'DAILY · ' + U.S.modList.map(function (m) { return modById(m).name.toUpperCase(); }).join(' + '), cx, H * 0.38 + 34, 10, '600', P.muted, 'center');
      }
      c.globalAlpha = 1;
    }
    if (U.banner) {
      var b = U.banner, al = Math.min(1, b.t / 0.4, (b.t0 - b.t) / 0.2 + 0.2);
      c.globalAlpha = clamp(al, 0, 1);
      hudText(c, b.title, cx, H * 0.3, 15, '700', P.text, 'center');
      if (b.sub) hudText(c, b.sub, cx, H * 0.3 + 17, 11, '600', P.accentInk, 'center');
      c.globalAlpha = 1;
    }
  }
  function drawTouch(c) {
    if (U.mode !== 'play' || U.S.over || !(U.dev === 'touch' || U.touchSeen)) return;
    var P = U.pal;
    c.lineWidth = 1.5;
    [U.sL, U.sR].forEach(function (s, idx) {
      if (s.id === -1) {
        // a faint hint of where the sticks go, early in a run
        if (U.S.time > 5 || U.S.wave > 1) return;
        var left = idx === 0 ? !U.prefs.lefty : U.prefs.lefty, hx = left ? 70 : U.W - 70, hy = U.H - 90;
        c.globalAlpha = 0.35; c.strokeStyle = P.faint;
        c.beginPath(); c.arc(hx, hy, STICK_R * 0.7, 0, TAU); c.stroke();
        hudText(c, idx === 0 ? 'MOVE' : 'AIM', hx, hy + 4, 9, '600', P.faint, 'center');
        c.globalAlpha = 1;
        return;
      }
      c.globalAlpha = 0.5; c.strokeStyle = P.muted;
      c.beginPath(); c.arc(s.ox, s.oy, STICK_R, 0, TAU); c.stroke();
      var dx = s.x - s.ox, dy = s.y - s.oy, d = Math.sqrt(dx * dx + dy * dy), m = Math.min(d, STICK_R);
      var kx = d > 0 ? s.ox + dx / d * m : s.ox, ky = d > 0 ? s.oy + dy / d * m : s.oy;
      c.globalAlpha = 0.55; c.fillStyle = idx === 0 ? P.muted : P.accent;
      c.beginPath(); c.arc(kx, ky, 18, 0, TAU); c.fill();
      c.globalAlpha = 1;
    });
    // dash button with its cooldown ring
    var db = dashBtn(), S = U.S, ready = S.dashC > 0;
    c.globalAlpha = U.dashPtr !== -1 ? 0.9 : 0.6;
    c.fillStyle = ready ? P.accent : P.hpEmpty;
    c.beginPath(); c.arc(db.x, db.y, db.r, 0, TAU); c.fill();
    if (S.dashCd > 0) {
      c.strokeStyle = ready ? '#fff' : P.accent; c.lineWidth = 3;
      c.beginPath(); c.arc(db.x, db.y, db.r - 2, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - S.dashCd / S.st.dashCd)); c.stroke();
    }
    c.globalAlpha = 1;
    hudText(c, 'DASH', db.x, db.y + 4, 10, '700', ready ? '#fff' : P.muted, 'center');
    if (S.st.dashes > 1) hudText(c, '×' + S.dashC, db.x, db.y + 16, 9, '700', ready ? '#fff' : P.muted, 'center');
  }
  function dashBtn() {
    var r = 30, left = U.prefs.lefty;
    return { x: left ? 16 + r : U.W - 16 - r, y: U.H - 24 - r, r: r };
  }

  // =========================================================================
  // Loop + input
  // =========================================================================
  function running() { return !!U && U.mode === 'play' && !document.hidden && !minimized() && U.panel.isConnected; }
  function kick() { if (U && !U.raf && running()) { U.last = 0; U.raf = requestAnimationFrame(frame); } }
  function stopLoop() { if (U && U.raf) { cancelAnimationFrame(U.raf); U.raf = 0; } }
  function frame(ts) {
    if (!U) return;
    U.raf = 0;
    if (!U.panel.isConnected) { teardown(); return; }
    if (!running()) return;
    try { stepFrame(ts); }
    catch (e) {
      if (!U.frameErr) { U.frameErr = 1; try { console.warn('Ringward frame error', e); } catch (_) {} }
      if (running() && !U.raf) U.raf = requestAnimationFrame(frame);
    }
  }
  function stepFrame(ts) {
    var dt = U.last ? Math.min(0.1, (ts - U.last) / 1000) : DT;
    U.last = ts; U.frameDt = dt; U.clock += dt;
    pollPad();
    if (!running()) { render(1); return; }
    var S = U.S;
    if (!S.over) {
      U.acc += dt;
      var steps = 0;
      while (U.acc >= DT && steps < 6) {
        buildInput();
        X.step(S, U.inp);
        U.inp.dash = false; U.dashReq = false;
        handleEvents(S);
        U.acc -= DT; steps++;
        if (S.phase === PH.PICK || S.over) { U.acc = 0; break; }
      }
      if (steps >= 6) U.acc = 0;
    } else U.overT += dt;
    stepFx(dt);
    if (U.heldN !== S.nPicks) refreshHeld();
    render(S.over ? 1 : U.acc / DT);
    if (S.phase === PH.PICK) { setMode('pick'); return; }
    if (S.over && U.overT > 1.3) { finishRun(); return; }
    U.raf = requestAnimationFrame(frame);
  }
  function refreshHeld() {
    var S = U.S, out = [];
    for (var i = 0; i < UPS.length; i++) if (S.up[i] && UPS[i].id !== 'patch') out.push([i, S.up[i]]);
    U.heldCache = out; U.heldN = S.nPicks;
  }
  // player world position of the mouse
  function buildInput() {
    var inp = U.inp, S = U.S, k = U.keys, gp = U.gp, P = U.prefs;
    var mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    var my = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    if (mx && my) { mx *= 0.7071; my *= 0.7071; }
    var ax = 0, ay = 0, fire = false;
    // touch sticks
    var moveS = U.sL, aimS = U.sR;
    if (moveS.id !== -1) {
      var dx = moveS.x - moveS.ox, dy = moveS.y - moveS.oy, d = Math.sqrt(dx * dx + dy * dy);
      if (d > STICK_R * 0.12) { var m = Math.min(1, d / STICK_R); mx = dx / d * m; my = dy / d * m; }
    }
    if (aimS.id !== -1) {
      var ex = aimS.x - aimS.ox, ey = aimS.y - aimS.oy;
      if (ex * ex + ey * ey > 100) { ax = ex; ay = ey; }
      fire = true;
    }
    // gamepad
    if (gp.on) {
      if (Math.abs(gp.lx) > 0 || Math.abs(gp.ly) > 0) { mx = gp.lx; my = gp.ly; }
      if (gp.rx * gp.rx + gp.ry * gp.ry > 0.09) { ax = gp.rx; ay = gp.ry; if (gp.rx * gp.rx + gp.ry * gp.ry > 0.36) fire = true; }
      if (gp.fire) fire = true;
    }
    // mouse
    var useMouse = U.dev === 'kbm' && U.mouseIn && (!P.autoAim || U.clock - U.mouseT < 1.2 || U.mouseFire);
    if (useMouse && !ax && !ay) {
      var wx = (U.mouseX * U.dpr - U.ox) / U.k, wy = (U.mouseY * U.dpr - U.oy) / U.k;
      ax = wx - S.px; ay = wy - S.py;
    }
    if (U.mouseFire) fire = true;
    inp.mx = mx; inp.my = my; inp.ax = ax; inp.ay = ay;
    inp.fire = fire || P.autoFire;
    inp.auto = P.autoAim;
    inp.dash = U.dashReq;
    inp.pick = -1;
    X.camRect(U.cam, U.W / U.zoom, U.H / U.zoom, inp);   // what's on screen: auto-aim prefers it, spawns in it wait to be seen
  }
  function readPad() {
    var pads = null;
    try { pads = navigator.getGamepads ? navigator.getGamepads() : null; } catch (e) { pads = null; }
    if (!pads) return null;
    for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected !== false) return pads[i];
    return null;
  }
  function btn(p, i) { var b = p.buttons[i]; return !!b && (b.pressed || b.value > 0.4); }
  function dz(v) { return Math.abs(v) < 0.18 ? 0 : (v - (v > 0 ? 0.18 : -0.18)) / 0.82; }
  function pollPad() {
    var gp = U.gp, p = readPad();
    if (!p) { gp.on = false; gp.lx = gp.ly = gp.rx = gp.ry = 0; gp.fire = false; return; }
    gp.on = true;
    gp.lx = dz(p.axes[0] || 0) + (btn(p, 15) ? 1 : 0) - (btn(p, 14) ? 1 : 0);
    gp.ly = dz(p.axes[1] || 0) + (btn(p, 13) ? 1 : 0) - (btn(p, 12) ? 1 : 0);
    gp.rx = dz(p.axes[2] || 0); gp.ry = dz(p.axes[3] || 0);
    gp.fire = btn(p, 7);
    var any = gp.lx || gp.ly || gp.rx || gp.ry || gp.fire;
    if (any) U.dev = 'pad';
    var dash = btn(p, 0) || btn(p, 4) || btn(p, 5) || btn(p, 6);
    if (dash && !gp.dash) U.dashReq = true;
    gp.dash = dash;
    var st = btn(p, 9);
    if (st && !gp.start && U.mode === 'play') pause();
    gp.start = st;
  }
  // gamepad in menus: move focus between the card's buttons, A to press, B to go back
  function pollMenus() {
    if (!U || U.mode === 'play' || minimized()) return;
    var p = readPad();
    if (!p) return;
    var g = U.gpm, up = btn(p, 12) || (p.axes[1] || 0) < -0.6, dn = btn(p, 13) || (p.axes[1] || 0) > 0.6;
    var lf = btn(p, 14) || (p.axes[0] || 0) < -0.6, rt = btn(p, 15) || (p.axes[0] || 0) > 0.6, A = btn(p, 0), B = btn(p, 1), st = btn(p, 9);
    var dir = up && !g.up ? -1 : dn && !g.dn ? 1 : lf && !g.lf ? -1 : rt && !g.rt ? 1 : 0;
    if (dir) moveFocus(dir);
    if (A && !g.A) { var el = document.activeElement; if (el && U.ovl.contains(el)) el.click(); else moveFocus(0); }
    if (B && !g.B) back();
    if (st && !g.st) { if (U.mode === 'pause') resume(); else if (U.card === 'home') startRun(false); }
    g.up = up; g.dn = dn; g.lf = lf; g.rt = rt; g.A = A; g.B = B; g.st = st;
  }
  function moveFocus(dir) {
    var list = Array.prototype.slice.call(U.ovl.querySelectorAll('button:not([disabled]), input[type=range]'));
    if (!list.length) return;
    var i = list.indexOf(document.activeElement);
    i = i < 0 ? 0 : clamp(i + dir, 0, list.length - 1);
    try { list[i].focus(); } catch (e) {}
  }

  var GAME_KEYS = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 };
  function keyCode(e) {
    if (e.code) return e.code;
    var k = (e.key || '').toLowerCase();
    return k === ' ' ? 'Space' : k === 'escape' ? 'Escape' : k.length === 1 ? 'Key' + k.toUpperCase() : e.key;
  }
  function onKey(e) {
    if (!U || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!U.panel.isConnected) { teardown(); return; }
    if (minimized()) return;                                  // parked in the dock: keys belong to the editor
    var t = e.target;
    if (t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !U.panel.contains(t)) return;
    var code = keyCode(e);
    if (U.mode === 'play') {
      if (code === 'Escape' || code === 'KeyP') { e.preventDefault(); if (!e.repeat) pause(); return; }
      if (GAME_KEYS[code]) { e.preventDefault(); U.keys[code] = true; U.dev = 'kbm'; return; }
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') { e.preventDefault(); if (!e.repeat) U.dashReq = true; return; }
      if (code === 'KeyF') { e.preventDefault(); if (!e.repeat) { U.prefs.autoFire = !U.prefs.autoFire; savePrefs(); banner('Auto-fire ' + (U.prefs.autoFire ? 'on' : 'off'), '', 1); } return; }
      return;
    }
    if (code === 'Escape') { e.preventDefault(); back(); return; }
    if (U.mode === 'pick') {
      if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3' || code === 'Numpad1' || code === 'Numpad2' || code === 'Numpad3') { e.preventDefault(); pickUpgrade(+code.slice(-1) - 1); return; }
      if (code === 'KeyR') { e.preventDefault(); pickUpgrade(3); return; }
    }
    if (U.mode === 'pause' && U.card === 'pause' && (code === 'KeyP' || code === 'Space' && !(t && t.tagName === 'BUTTON'))) { e.preventDefault(); resume(); return; }
    if (code === 'Enter' && U.card === 'home' && !(t && t.tagName === 'BUTTON' && U.panel.contains(t))) { e.preventDefault(); startRun(false); }
  }
  function onKeyUp(e) { if (U) delete U.keys[keyCode(e)]; }
  function clearInput() {
    if (!U) return;
    U.keys = {}; U.mouseFire = false; U.dashReq = false;
    U.sL.id = -1; U.sR.id = -1; U.dashPtr = -1;
  }
  function localPt(e) { var r = U.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function onPtrDown(e) {
    if (!U) return;
    U.snd.ensure();
    var p = localPt(e);
    if (e.pointerType === 'mouse') {
      U.dev = 'kbm'; U.mouseIn = true; U.mouseX = p.x; U.mouseY = p.y; U.mouseT = U.clock;
      if (U.mode !== 'play') return;
      e.preventDefault();
      if (e.button === 0) U.mouseFire = true;
      else if (e.button === 2) U.dashReq = true;
      try { U.cv.setPointerCapture(e.pointerId); } catch (er) {}
      return;
    }
    U.dev = 'touch'; U.touchSeen = true;
    if (e.cancelable) e.preventDefault();
    if (U.mode !== 'play') return;
    try { U.cv.setPointerCapture(e.pointerId); } catch (er) {}
    var db = dashBtn(), ddx = p.x - db.x, ddy = p.y - db.y;
    if (ddx * ddx + ddy * ddy < (db.r + 10) * (db.r + 10)) { U.dashReq = true; U.dashPtr = e.pointerId; return; }
    var leftHalf = p.x < U.W / 2;
    if (U.prefs.lefty) leftHalf = !leftHalf;
    var s = leftHalf ? U.sL : U.sR;
    if (s.id !== -1) return;          // that thumb's stick is already held
    s.id = e.pointerId; s.ox = s.x = p.x; s.oy = s.y = p.y;
  }
  function onPtrMove(e) {
    if (!U) return;
    var p = localPt(e);
    if (e.pointerType === 'mouse') {
      U.mouseX = p.x; U.mouseY = p.y; U.mouseIn = true; U.mouseT = U.clock;
      if (U.dev !== 'kbm' && (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0)) > 2) U.dev = 'kbm';
      if (!U.raf && U.mode === 'play') render(1);
      return;
    }
    [U.sL, U.sR].forEach(function (s) {
      if (s.id !== e.pointerId) return;
      s.x = p.x; s.y = p.y;
      // floating: the base follows a thumb that runs past the edge
      var dx = s.x - s.ox, dy = s.y - s.oy, d = Math.sqrt(dx * dx + dy * dy), lim = STICK_R * 1.3;
      if (d > lim) { s.ox = s.x - dx / d * lim; s.oy = s.y - dy / d * lim; }
    });
  }
  function onPtrUp(e) {
    if (!U) return;
    if (e.pointerType === 'mouse') { if (e.button === 0 || e.type !== 'pointerup') U.mouseFire = false; return; }
    if (U.sL.id === e.pointerId) U.sL.id = -1;
    if (U.sR.id === e.pointerId) U.sR.id = -1;
    if (U.dashPtr === e.pointerId) U.dashPtr = -1;
  }

  // =========================================================================
  // Modes and cards
  // =========================================================================
  function setMode(m) {
    if (!U) return;
    U.mode = m;
    U.stage.classList.toggle('dim', m !== 'play');
    syncHead();
    if (m === 'play') { hideCard(); kick(); return; }
    stopLoop();
    clearInput();
    if (m === 'pick') showCard('pick');
    else if (m === 'pause') showCard('pause');
    render(1);
  }
  function syncHead() {
    if (!U) return;
    var s = U.head.querySelector('[data-h="sound"]'), p = U.head.querySelector('[data-h="pause"]');
    s.innerHTML = U.prefs.snd ? IC_SND_ON : IC_SND_OFF;
    s.title = U.prefs.snd ? 'Mute' : 'Sound on'; s.setAttribute('aria-label', s.title);
    s.classList.toggle('on', U.prefs.snd);
    var inRun = U.mode === 'play' || U.mode === 'pause';
    p.innerHTML = U.mode === 'pause' ? IC_PLAY : IC_PAUSE;
    p.title = U.mode === 'pause' ? 'Resume' : 'Pause (P)'; p.setAttribute('aria-label', p.title);
    p.disabled = !inRun;
  }
  function pause() {
    if (!U || U.mode !== 'play') return;
    setMode('pause');
    say('Paused');
  }
  function resume() {
    if (!U || U.mode !== 'pause') return;
    U.card = null;
    U.snd.ensure();
    setMode('play');
  }
  function back() {
    if (!U) return;
    var c = U.card;
    if (c === 'settings' || c === 'help' || c === 'records') { showCard(U.cardBack || 'home'); return; }
    if (c === 'pause') { resume(); return; }
    if (c === 'pick') return;        // a choice is required
    if (c === 'over') { goHome(); return; }
    closePanel();
  }
  function goHome() {
    U.S = idleRun(); U.camInit = false; U.mode = 'home'; U.hud = {};
    U.fx.p.n = U.fx.r.n = U.fx.d.n = U.fx.a.n = U.fx.b.n = 0; U.banner = null; U.bannerQ = [];
    syncHead(); render(1); showCard('home');
  }
  function hideCard() { U.card = null; U.ovl.style.display = 'none'; U.ovl.innerHTML = ''; }

  function startRun(daily) {
    if (!U) return;
    var P = U.prefs, lo = X.loadoutUnlocked(meta, P.lo) ? P.lo : 'std';
    if (daily) { U.S = X.dailyRun(todayKey()); }
    else U.S = X.newRun({ seed: (Math.random() * 4294967296) >>> 0, diff: P.diff, loadout: lo });
    U.runDaily = !!daily;
    layout();   // the far view depends on the map's size
    U.acc = 0; U.overT = 0; U.camInit = false; U.heldN = -1; U.newAch = [];
    U.fx.p.n = U.fx.r.n = U.fx.d.n = U.fx.a.n = U.fx.b.n = 0; U.banner = null; U.bannerQ = []; U.shake = 0; U.flash = 0;
    U.hud = {};
    refreshHeld();
    U.snd.ensure();
    if (!P.seen) { P.seen = true; savePrefs(); }
    say((daily ? 'Daily challenge' : X.DIFFS[U.S.diff].name) + ' run started');
    setMode('play');
  }
  function pickUpgrade(k) {
    if (!U || U.mode !== 'pick' || U.card !== 'pick') return;
    var S = U.S;
    if (k === 3) {
      if (S.scrap < X.rerollCost(S)) return;
      X.choose(S, 3);
      U.snd.play('ui');
      showCard('pick');
      return;
    }
    if (k < 0 || k >= S.nOff) return;
    var u = UPS[S.offers[k]];
    X.choose(S, k);
    handleEvents(S);
    U.snd.play('pick');
    refreshHeld();
    say(u.name + ' picked');
    U.card = null;
    setMode('play');
  }
  function checkAchievements(final) {
    var S = U.S, run = X.runRecord(S, nowS());
    if (final) run.finished = true;
    if (!final) run.cleared = S.wave;   // called on a wave clear
    var tot = X.lifeTotals(meta); tot.kills += S.kills;
    var got = X.newAchievements(meta, run, tot);
    if (!got.length) return;
    got.forEach(function (id) {
      meta.ach[id] = nowS();
      U.newAch.push(id);
      var a = achById(id), lo = X.LOADOUTS.filter(function (l) { return l.ach === id; })[0];
      banner(a.name, lo ? lo.name + ' loadout unlocked' : 'Achievement', 2.4);
      U.snd.play('ach');
    });
    saveMeta();
  }
  function finishRun() {
    var S = U.S;
    stopLoop();
    var run = X.runRecord(S, nowS());
    run.finished = true;
    checkAchievements(true);
    meta = X.recordRun(meta, U.dev_id, run);
    saveMeta();
    var res = { run: run, rank: 0, best: false, dailyBest: false };
    if (run.daily) {
      var d = meta.daily[run.daily];
      res.dailyBest = !!d && d.s === run.s;
      if (d) logDaily(run.daily, d);
    } else {
      var tops = topLists(), placed = X.addTop(tops[run.diff], { s: run.s, w: run.w, k: run.k, t: run.t, at: run.at, lo: run.lo });
      tops[run.diff] = placed.list; sset(TOP_KEY, JSON.stringify(tops));
      res.rank = placed.rank;
      res.best = !!meta.best[run.diff] && meta.best[run.diff].s === run.s && run.s > 0;
    }
    U.result = res;
    U.mode = 'over';
    U.stage.classList.add('dim');
    syncHead();
    showCard('over');
  }

  // ---- card HTML ----
  function micro(s) { return '<div class="ar-h">' + s + '</div>'; }
  function iconTile(u, cls) { return '<span class="ar-ic r' + u.rar + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + esc(u.ic) + '</span>'; }
  function seg(name, opts, cur) {
    return '<div class="ar-seg" role="group" aria-label="' + esc(name) + '">' + opts.map(function (o) {
      return '<button type="button" data-a="' + o[0] + '" data-v="' + o[1] + '" aria-pressed="' + (o[1] === cur) + '"' + (o[1] === cur ? ' class="on"' : '') + '>' + esc(o[2]) + '</button>';
    }).join('') + '</div>';
  }
  function buildChips(S, withNames) {
    var out = [];
    for (var u = 0; u < UPS.length; u++) {
      if (!S.up[u]) continue;
      var U2 = UPS[u];
      out.push('<span class="ar-chip' + (U2.cat === 'pact' ? ' pact' : '') + '" title="' + esc(U2.name + ' — ' + U2.desc + (U2.down ? '; ' + U2.down : '')) + '">' + iconTile(U2) + (withNames ? '<span>' + esc(U2.name) + '</span>' : '') + (S.up[u] > 1 ? '<b>' + S.up[u] + '</b>' : '') + '</span>');
    }
    return out.length ? '<div class="ar-chips">' + out.join('') + '</div>' : '<div class="ar-note">No upgrades yet — they come after each wave.</div>';
  }
  function cardHome() {
    var P = U.prefs, best = meta.best[P.diff], today = todayKey(), dMods = X.dailyMods(today), dRes = meta.daily[today];
    var los = X.LOADOUTS.map(function (l) {
      var open = X.loadoutUnlocked(meta, l.id), on = P.lo === l.id && open;
      return '<button type="button" class="ar-lo' + (on ? ' on' : '') + (open ? '' : ' locked') + '" data-a="lo" data-v="' + l.id + '" aria-pressed="' + on + '"' +
        (open ? '' : ' aria-disabled="true"') + ' title="' + esc(open ? l.desc : 'Locked — ' + achById(l.ach).desc) + '">' + (open ? '' : '<span class="ar-lock" aria-hidden="true">◦</span>') + esc(l.name) + '</button>';
    }).join('');
    var sel = loById(X.loadoutUnlocked(meta, P.lo) ? P.lo : 'std');
    return '<div class="ar-card ar-home">' +
      '<div class="ar-brand"><span class="ar-logo" aria-hidden="true"></span><div><div class="ar-title">' + NAME + '</div><div class="ar-kick">Hold the ring. Wave after wave.</div></div></div>' +
      '<div class="ar-sec">' + micro('Difficulty') + seg('Difficulty', X.DIFF_IDS.map(function (d) { return ['diff', d, X.DIFFS[d].name]; }), P.diff) + '</div>' +
      '<div class="ar-stats">' +
        '<div><div class="ar-h">Best</div><div class="ar-v">' + (best ? fmt(best.s) : '–') + '</div></div>' +
        '<div><div class="ar-h">Wave</div><div class="ar-v">' + (best ? best.w : '–') + '</div></div>' +
        '<div><div class="ar-h">Runs</div><div class="ar-v">' + fmt(X.lifeTotals(meta).runs) + '</div></div>' +
      '</div>' +
      '<div class="ar-sec">' + micro('Loadout') + '<div class="ar-los">' + los + '</div><div class="ar-note">' + esc(sel.desc) + '</div></div>' +
      '<button type="button" class="ar-go" data-a="start">Start run</button>' +
      '<button type="button" class="ar-daily" data-a="daily"><span class="ar-dl"><span class="ar-h">Daily challenge · ' + esc(prettyDay(today)) + '</span>' +
        '<span class="ar-dm">' + dMods.map(function (m) { return esc(modById(m).name); }).join(' + ') + '</span></span>' +
        '<span class="ar-dr">' + (dRes ? 'Wave ' + dRes.w + ' · ' + fmt(dRes.s) : 'Play') + '</span></button>' +
      '<div class="ar-links"><button type="button" class="ar-lnk" data-a="records">Records</button><button type="button" class="ar-lnk" data-a="settings">Settings</button><button type="button" class="ar-lnk" data-a="help">How to play</button></div>' +
    '</div>';
  }
  function cardPick() {
    var S = U.S, cost = X.rerollCost(S), can = S.scrap >= cost;
    var cards = '';
    for (var k = 0; k < S.nOff; k++) {
      var u = UPS[S.offers[k]], lv = S.up[u.i], kind = u.cat ? X.CATS[u.cat] : X.RARITY[u.rar].name;
      var body = u.cat === 'pact'
        ? '<span class="ar-ud ar-upl"><b aria-hidden="true">+</b> ' + esc(u.desc) + '</span><span class="ar-ud ar-dn"><b aria-hidden="true">−</b> ' + esc(u.down) + '</span>'
        : '<span class="ar-ud">' + esc(u.desc) + '</span>' + (u.cat === 'evo' ? '<span class="ar-ud ar-req">Evolves ' + u.req.map(function (r) { return esc(UPS[X.UP[r[0]]].name); }).join(' + ') + '</span>' : '');
      cards += '<button type="button" class="ar-up r' + u.rar + (u.cat ? ' c-' + u.cat : '') + '" data-a="pick" data-v="' + k + '"' +
        (u.cat === 'pact' ? ' aria-label="' + esc(u.name + ', pact: ' + u.desc + '. Downside: ' + u.down) + '"' : '') + '>' +
        '<span class="ar-key" aria-hidden="true">' + (k + 1) + '</span>' + iconTile(u, 'big') +
        '<span class="ar-ut"><span class="ar-un">' + esc(u.name) + '</span><span class="ar-ur">' + kind + (u.id === 'patch' ? '' : ' · ' + (lv ? 'Lv ' + lv + ' → ' + (lv + 1) : 'New')) + '</span>' +
        body + '</span></button>';
    }
    return '<div class="ar-card ar-pick">' +
      '<div class="ar-row"><div>' + micro('Wave ' + (S.wave) + ' cleared') + '<div class="ar-v">' + fmt(S.score) + '</div></div>' +
      '<div class="ar-right">' + micro('HP') + '<div class="ar-v sm">' + S.hp + ' / ' + S.st.maxHp + '</div></div></div>' +
      micro('Choose an upgrade') +
      '<div class="ar-ups">' + cards + '</div>' +
      '<div class="ar-row"><span class="ar-note">Scrap <b>' + S.scrap + '</b></span><button type="button" class="ar-btn" data-a="reroll"' + (can ? '' : ' disabled') + '>Reroll · ' + cost + ' scrap</button></div>' +
      '<div class="ar-sec">' + micro('Build') + buildChips(S, false) + '</div>' +
    '</div>';
  }
  function cardPause() {
    var S = U.S;
    return '<div class="ar-card ar-pause">' +
      '<div class="ar-title sm">Paused</div>' +
      '<div class="ar-stats">' +
        '<div><div class="ar-h">Wave</div><div class="ar-v">' + S.wave + '</div></div>' +
        '<div><div class="ar-h">Score</div><div class="ar-v">' + fmt(S.score) + '</div></div>' +
        '<div><div class="ar-h">Kills</div><div class="ar-v">' + fmt(S.kills) + '</div></div>' +
      '</div>' +
      '<button type="button" class="ar-go" data-a="resume">Resume</button>' +
      '<div class="ar-sec">' + micro('Build') + buildChips(S, true) + '</div>' +
      '<div class="ar-links"><button type="button" class="ar-lnk" data-a="settings">Settings</button><button type="button" class="ar-lnk" data-a="help">How to play</button>' +
      (U.endArm ? '<button type="button" class="ar-lnk danger" data-a="end">End run — sure?</button>' : '<button type="button" class="ar-lnk" data-a="end">End run</button>') + '</div>' +
    '</div>';
  }
  function cardOver() {
    var r = U.result, run = r.run, S = U.S;
    var tag = run.daily ? (r.dailyBest ? '<span class="ar-pill ok">Best today</span>' : '') : r.best ? '<span class="ar-pill ok">New best</span>' : r.rank ? '<span class="ar-pill">#' + r.rank + ' on this device</span>' : '';
    var srcs = X.SOURCES.map(function (n, i) { return { n: n, v: run.dmg[i] || 0 }; }).filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; });
    var tot = srcs.reduce(function (s, x) { return s + x.v; }, 0) || 1, mx = srcs.length ? srcs[0].v : 1;
    var chart = srcs.length ? '<div class="ar-bars" role="table" aria-label="Damage by source">' + srcs.map(function (x) {
      var pct = Math.round(x.v / tot * 100);
      return '<div class="ar-bar" role="row" title="' + esc(x.n + ': ' + fmt(x.v) + ' damage (' + pct + '%)') + '"><span class="ar-bl" role="cell">' + esc(x.n) + '</span>' +
        '<span class="ar-bt" role="cell"><span style="width:' + Math.max(2, x.v / mx * 100).toFixed(1) + '%"></span></span><span class="ar-bv" role="cell">' + fmt(x.v) + ' <i>' + pct + '%</i></span></div>';
    }).join('') + '</div>' : '<div class="ar-note">No damage dealt.</div>';
    var ach = U.newAch.length ? '<div class="ar-sec">' + micro('Unlocked') + '<div class="ar-chips">' + U.newAch.map(function (id) {
      var a = achById(id), lo = X.LOADOUTS.filter(function (l) { return l.ach === id; })[0];
      return '<span class="ar-pill ok">' + esc(a.name) + (lo ? ' · ' + esc(lo.name) + ' loadout' : '') + '</span>';
    }).join('') + '</div></div>' : '';
    return '<div class="ar-card ar-over">' +
      micro((run.daily ? 'Daily challenge · ' + esc(prettyDay(run.daily)) : 'Run over · ' + X.DIFFS[run.diff].name + ' · ' + esc(loById(run.lo).name)) + ' · ' + esc(X.MAPS[S.map].name)) +
      '<div class="ar-row"><div class="ar-big">' + fmt(run.s) + '</div>' + tag + '</div>' +
      '<div class="ar-stats four">' +
        '<div><div class="ar-h">Wave</div><div class="ar-v">' + run.w + '</div></div>' +
        '<div><div class="ar-h">Kills</div><div class="ar-v">' + fmt(run.k) + '</div></div>' +
        '<div><div class="ar-h">Time</div><div class="ar-v">' + fmtTime(S.time) + '</div></div>' +
        '<div><div class="ar-h">Combo</div><div class="ar-v">' + fmtMult(run.mult) + '</div></div>' +
      '</div>' +
      '<div class="ar-sec">' + micro('Damage by source') + chart + '</div>' +
      '<div class="ar-sec">' + micro('Build') + buildChips(S, true) + '</div>' + ach +
      '<div class="ar-btns"><button type="button" class="ar-go" data-a="' + (run.daily ? 'daily' : 'start') + '">' + (run.daily ? 'Try the daily again' : 'Again') + '</button><button type="button" class="ar-btn" data-a="home">Menu</button></div>' +
    '</div>';
  }
  function cardRecords() {
    var d = U.recTab || U.prefs.diff, tops = topLists()[d], L = X.lifeTotals(meta);
    var rows = tops.length ? tops.map(function (r, i) {
      var dt = r.at ? new Date(r.at * 1000) : null;
      return '<tr><td class="n">' + (i + 1) + '</td><td class="s">' + fmt(r.s) + '</td><td>' + r.w + '</td><td>' + fmt(r.k) + '</td><td class="d">' + (dt ? (dt.getMonth() + 1) + '/' + dt.getDate() : '') + '</td></tr>';
    }).join('') : '<tr><td colspan="5" class="ar-empty">No runs on ' + X.DIFFS[d].name + ' yet. Your top ten land here.</td></tr>';
    var achs = X.ACHS.map(function (a) {
      var have = !!meta.ach[a.id], lo = X.LOADOUTS.filter(function (l) { return l.ach === a.id; })[0];
      return '<li class="' + (have ? 'on' : '') + '"><span class="ar-ck" aria-hidden="true">' + (have ? '✓' : '') + '</span><span><b>' + esc(a.name) + '</b> ' + esc(a.desc) + (lo ? ' <i>→ ' + esc(lo.name) + '</i>' : '') + '</span></li>';
    }).join('');
    var bestDaily = 0; Object.keys(meta.daily).forEach(function (k) { bestDaily = Math.max(bestDaily, meta.daily[k].s); });
    return '<div class="ar-card ar-rec">' +
      '<div class="ar-row"><div class="ar-title sm">Records</div><button type="button" class="ar-lnk" data-a="back">Back</button></div>' +
      seg('Difficulty', X.DIFF_IDS.map(function (x) { return ['rtab', x, X.DIFFS[x].name]; }), d) +
      '<table class="ar-tab"><thead><tr><th>#</th><th>Score</th><th>Wave</th><th>Kills</th><th>Date</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      micro('Lifetime · all devices') +
      '<div class="ar-stats four">' +
        '<div><div class="ar-h">Runs</div><div class="ar-v">' + fmt(L.runs) + '</div></div>' +
        '<div><div class="ar-h">Kills</div><div class="ar-v">' + fmt(L.kills) + '</div></div>' +
        '<div><div class="ar-h">Waves</div><div class="ar-v">' + fmt(L.waves) + '</div></div>' +
        '<div><div class="ar-h">Played</div><div class="ar-v">' + fmtTime(L.time) + '</div></div>' +
        '<div><div class="ar-h">Wardens</div><div class="ar-v">' + fmt(L.bosses) + '</div></div>' +
        '<div><div class="ar-h">Scrap</div><div class="ar-v">' + fmt(L.gems) + '</div></div>' +
        '<div><div class="ar-h">Dailies</div><div class="ar-v">' + fmt(Object.keys(meta.daily).length) + '</div></div>' +
        '<div><div class="ar-h">Best daily</div><div class="ar-v">' + (bestDaily ? fmt(bestDaily) : '–') + '</div></div>' +
      '</div>' +
      micro('Achievements · ' + Object.keys(meta.ach).length + ' of ' + X.ACHS.length) +
      '<ul class="ar-ach">' + achs + '</ul>' +
    '</div>';
  }
  function toggleRow(key, label, hint) {
    var on = !!U.prefs[key];
    return '<div class="ar-set"><span><b>' + esc(label) + '</b>' + (hint ? '<i>' + esc(hint) + '</i>' : '') + '</span>' +
      '<button type="button" class="ar-tg' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" aria-label="' + esc(label) + '" data-a="tg" data-v="' + key + '"><span></span></button></div>';
  }
  function cardSettings() {
    var P = U.prefs;
    return '<div class="ar-card ar-settings">' +
      '<div class="ar-row"><div class="ar-title sm">Settings</div><button type="button" class="ar-lnk" data-a="back">Done</button></div>' +
      micro('Sound') +
      toggleRow('snd', 'Sound effects', '') +
      '<div class="ar-set"><span><b>Volume</b></span><input type="range" class="ar-range" min="0" max="100" step="5" value="' + Math.round(P.vol * 100) + '" aria-label="Volume" data-a="vol"' + (P.snd ? '' : ' disabled') + '></div>' +
      micro('Play') +
      toggleRow('autoFire', 'Auto-fire', 'Fire without holding. F toggles it in a run.') +
      toggleRow('autoAim', 'Auto-aim', 'Aim at the nearest enemy when you aren’t aiming.') +
      toggleRow('lefty', 'Left-handed sticks', 'Aim on the left, move on the right.') +
      micro('View') +
      seg('View', [['view', 'auto', 'Auto'], ['view', 'full', 'Far'], ['view', 'close', 'Close']], P.view) +
      '<p class="ar-note">' + (P.view === 'auto' ? 'Auto follows you up close on small screens and shows the wide view otherwise.' : P.view === 'full' ? 'Pulled far back: a lot more of the map at once. Small on a phone.' : 'Zoomed in and following you; arrows at the edges point to what’s off screen.') + '</p>' +
      toggleRow('radar', 'Minimap', 'A small map of the whole map, terrain and all, in the corner.') +
      micro('Feedback') +
      toggleRow('shake', 'Screen shake', U.rm ? 'Off while your device asks for reduced motion.' : '') +
      toggleRow('nums', 'Damage numbers', '') +
    '</div>';
  }
  function legendHtml() {
    return X.TYPES.map(function (t, i) {
      if (t.key === 'bud') return '';
      return '<li><canvas class="ar-lg" data-t="' + i + '" width="28" height="28" aria-hidden="true"></canvas><span><b>' + esc(t.name) + '</b> ' + esc(t.desc) + '</span></li>';
    }).join('');
  }
  function cardHelp() {
    return '<div class="ar-card ar-help">' +
      '<div class="ar-row"><div class="ar-title sm">How to play</div><button type="button" class="ar-lnk" data-a="back">Back</button></div>' +
      '<p>Survive each wave. Enemies come in around you behind a <b class="warm">warm marker</b>; anything warm is danger: shots, warning lanes, sight lines, glows. Collect <b class="gem">scrap</b> to reroll upgrades. Quick kills build your multiplier; a hit resets it. Dots at the edge show what’s out of sight, an arrow marks the nearest, and warm arrows mark what’s about to hurt. Enemies ringed in red are elites: tougher, worth more.</p>' +
      '<p>Each run is on a map drawn from its seed (' + X.MAPS.filter(function (m) { return m.id !== 'classic'; }).map(function (m) { return esc(m.name); }).join(', ') + '). <b>Rocks and walls</b> block you, enemies and shots; enemies path around them. <b>Mud</b> slows everyone. <b>Tall grass</b> slows you a little, but shooters can’t pick you out from afar. <b>Embers</b> burn enemies, and you if you linger.</p>' +
      '<div class="ar-keys">' +
        '<div><b>Keyboard + mouse</b> WASD move · mouse aim · hold left button to fire (or F for auto-fire) · Space / Shift / right button dash · P or Esc pause · 1 2 3 pick, R reroll</div>' +
        '<div><b>Touch</b> left half moves, right half aims and fires while held · Dash button · auto-aim and a left-handed swap in Settings</div>' +
        '<div><b>Gamepad</b> left stick move · right stick aim (push it to fire) · right trigger fire · A or a bumper dash · Start pause</div>' +
      '</div>' +
      micro('Who you’ll meet') + '<ul class="ar-legend">' + legendHtml() + '</ul>' +
      micro('Upgrades') + upgradeListHtml() +
    '</div>';
  }
  function upgradeListHtml() {
    var groups = [['', 'Upgrades', 'Stack them for a stronger gun and body.'], ['wpn', 'Weapons', 'Each works on its own, alongside your gun.'],
      ['pact', 'Pacts', 'A real upside with a real downside. Offered from wave 2.'], ['evo', 'Evolutions', 'Offered only once you hold both halves.']];
    return groups.map(function (g) {
      var items = UPS.filter(function (u) { return u.cat === g[0]; }).map(function (u) {
        return '<li>' + iconTile(u) + '<span><b>' + esc(u.name) + '</b> ' + esc(u.desc) + (u.down ? ' <span class="ar-dn">− ' + esc(u.down) + '</span>' : '') +
          (u.req ? ' <i>(' + u.req.map(function (r) { return esc(UPS[X.UP[r[0]]].name) + (r[1] > 1 ? ' ' + r[1] : ''); }).join(' + ') + ')</i>' : '') + '</span></li>';
      }).join('');
      return '<details class="ar-upl"><summary>' + esc(g[1]) + ' · ' + UPS.filter(function (u) { return u.cat === g[0]; }).length + '<i>' + esc(g[2]) + '</i></summary><ul>' + items + '</ul></details>';
    }).join('');
  }
  function showCard(name) {
    if (!U) return;
    if (name !== 'settings' && name !== 'help' && name !== 'records') U.cardBack = name;
    if ((name === 'settings' || name === 'help' || name === 'records') && U.card && U.card !== name && U.card !== 'settings' && U.card !== 'help' && U.card !== 'records') U.cardBack = U.card;
    U.card = name;
    var html = name === 'home' ? cardHome() : name === 'pick' ? cardPick() : name === 'pause' ? cardPause() : name === 'over' ? cardOver() :
      name === 'records' ? cardRecords() : name === 'settings' ? cardSettings() : cardHelp();
    U.ovl.innerHTML = html;
    U.ovl.style.display = 'flex';
    U.ovl.scrollTop = 0;
    U.stage.classList.add('dim');
    if (name === 'help') drawLegend();
    // focus the primary action for keyboards and gamepads (not on touch: no focus rings to tap through)
    if (U.dev !== 'touch') {
      var f = U.ovl.querySelector('.ar-go, .ar-up, [data-a="back"]');
      if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    }
  }
  function drawLegend() {
    var cvs = U.ovl.querySelectorAll('canvas.ar-lg'), P = U.pal;
    for (var i = 0; i < cvs.length; i++) {
      var cv = cvs[i], t = +cv.getAttribute('data-t'), d = Math.min(2, window.devicePixelRatio || 1), r = TYPES[t].r;
      cv.width = 28 * d; cv.height = 28 * d;
      var c = cv.getContext('2d'), s = Math.min(1, 11 / r) * d;
      c.translate(14 * d, 14 * d); c.scale(s, s);
      enemyShape(c, t, P.fill[TYPES[t].col], P.ink[TYPES[t].col], false);
    }
  }
  function onCardClick(e) {
    var b = e.target.closest ? e.target.closest('[data-a]') : null;
    if (!b || !U || !U.ovl.contains(b)) return;
    var a = b.getAttribute('data-a'), v = b.getAttribute('data-v'), P = U.prefs;
    U.snd.ensure();
    switch (a) {
      case 'start': startRun(false); break;
      case 'daily': startRun(true); break;
      case 'diff': if (X.DIFFS[v]) { P.diff = v; savePrefs(); U.snd.play('ui'); showCard('home'); } break;
      case 'lo':
        if (!X.loadoutUnlocked(meta, v)) { var lo = loById(v); Cade.showToast && Cade.showToast(lo.name + ' unlocks with “' + achById(lo.ach).name + '”: ' + achById(lo.ach).desc.toLowerCase(), 'info', 2600); return; }
        P.lo = v; savePrefs(); U.snd.play('ui'); showCard('home');
        break;
      case 'records': U.recTab = U.prefs.diff; showCard('records'); break;
      case 'rtab': U.recTab = v; showCard('records'); break;
      case 'settings': showCard('settings'); break;
      case 'help': showCard('help'); break;
      case 'back': back(); break;
      case 'home': goHome(); break;
      case 'resume': resume(); break;
      case 'end':
        if (!U.endArm) { U.endArm = true; showCard('pause'); setTimeout(function () { if (U && U.endArm) { U.endArm = false; if (U.card === 'pause') showCard('pause'); } }, 3000); return; }
        U.endArm = false;
        U.S.over = true; U.S.phase = PH.DEAD;
        finishRun();
        break;
      case 'pick': pickUpgrade(+v); break;
      case 'reroll': pickUpgrade(3); break;
      case 'tg':
        P[v] = !P[v]; savePrefs();
        if (v === 'snd') { U.snd.on = P.snd; if (P.snd) { U.snd.ensure(); U.snd.play('ui'); } syncHead(); }
        showCard('settings');
        if (!U.raf) render(1);
        break;
      case 'view':
        if (VIEWS.indexOf(v) < 0) return;
        P.view = v; savePrefs(); U.snd.play('ui');
        U.camInit = false; layout();
        showCard('settings');
        if (!U.raf) render(1);
        break;
    }
  }
  function onCardInput(e) {
    var t = e.target;
    if (!U || !t || t.getAttribute('data-a') !== 'vol') return;
    U.prefs.vol = clamp(+t.value / 100, 0, 1);
    U.snd.setVol(U.prefs.vol);
    savePrefs();
    U.snd.ensure(); U.snd.play('gem', 4);
  }
  // a calm frame behind the menu: a few enemies around the middle, nobody moving
  function idleRun() {
    var S = X.newRun({ seed: 3 });
    S.phase = PH.FIGHT; S.planI = S.planLen;
    var pts = [[T.NIB, -150, -60], [T.MOTE, -110, -110], [T.MOTE, -90, -95], [T.LAMP, 170, -120], [T.POD, 140, 110], [T.SLAB, -170, 120], [T.MOTH, 60, -170], [T.RAM, 210, 30],
      [T.GNAT, -40, 190], [T.GNAT, -25, 205], [T.GNAT, -55, 210], [T.SPIRE, 260, -40]];
    pts.forEach(function (p) {
      var i = X.spawnEnemy(S, p[0], S.sx + p[1], S.sy + p[2], false);
      if (i >= 0) { S.E.vx[i] = -p[1]; S.E.vy[i] = -p[2]; }
    });
    return S;
  }

  // =========================================================================
  // Open / close
  // =========================================================================
  function teardown() {
    if (!U) return;
    var s = U; U = null;
    if (s.raf) cancelAnimationFrame(s.raf);
    clearTimeout(s.resizeT); clearInterval(s.gpT);
    savePrefsFor(s);
    document.removeEventListener('keydown', s.onKey, true);
    document.removeEventListener('keyup', s.onKeyUp, true);
    document.removeEventListener('visibilitychange', s.onVis);
    window.removeEventListener('blur', s.onBlur);
    window.removeEventListener('resize', s.onResize);
    window.removeEventListener('pagehide', s.onHide);
    window.removeEventListener('gamepadconnected', s.onPad);
    if (window.visualViewport) window.visualViewport.removeEventListener('resize', s.onResize);
    if (s.themeObs) s.themeObs.disconnect();
    s.snd.close();
    if (s.spr) freeSprites(s.spr);
    s.cv.width = 0; s.cv.height = 0;
  }
  function savePrefsFor(s) { clearTimeout(prefsT); try { Cade.store.set(PREFS_KEY, JSON.stringify(s.prefs)); } catch (e) {} }
  function closePanel() {
    var p = document.getElementById(PANEL_ID);
    teardown();
    if (p) p.remove();
    try { if (!coarse()) Cade.editor.focus(); } catch (e) {}
  }
  function open() {
    Cade.closeAllMenus && Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      closePanel();
      return;
    }
    loadMeta();
    var body = '<div class="ar"><div class="ar-stage"><canvas class="ar-cv" aria-label="' + NAME + ' arena"></canvas><div class="ar-ovl" style="display:none"></div></div>' +
      '<div class="ar-live" aria-live="polite"></div></div>';
    var p = Cade.mkPanel(PANEL_ID, ICON + ' ' + NAME, body);
    if (Cade.markGamePanel) Cade.markGamePanel(p);
    else { try { Cade.editor.contentDOM.blur(); } catch (e) {} }
    var head = p.querySelector('.cade-panel-head'), hb = document.createElement('div');
    hb.className = 'ar-hb';
    hb.innerHTML = '<button type="button" data-h="settings" title="Settings" aria-label="Settings">' + IC_GEAR + '</button><button type="button" data-h="sound"></button><button type="button" data-h="pause"></button>';
    if (head) head.insertBefore(hb, p.querySelector('.cade-panel-minbtn') || p.querySelector('.cade-panel-x'));
    var prefs = loadPrefs();
    U = {
      panel: p, head: hb, stage: p.querySelector('.ar-stage'), cv: p.querySelector('.ar-cv'), ovl: p.querySelector('.ar-ovl'), live: p.querySelector('.ar-live'),
      prefs: prefs, snd: new Sfx(prefs.snd, prefs.vol), rm: reducedMotion(), dev: coarse() ? 'touch' : 'kbm', dev_id: devId(),
      mode: 'home', card: null, cardBack: 'home', raf: 0, last: 0, acc: 0, clock: 0, frameDt: 0, overT: 0,
      keys: {}, inp: X.newInput(), dashReq: false, mouseFire: false, mouseIn: false, mouseX: 0, mouseY: 0, mouseT: -9,
      sL: { id: -1, ox: 0, oy: 0, x: 0, y: 0 }, sR: { id: -1, ox: 0, oy: 0, x: 0, y: 0 }, dashPtr: -1, touchSeen: false,
      gp: { on: false, lx: 0, ly: 0, rx: 0, ry: 0, fire: false, dash: false, start: false }, gpm: {}, gpT: 0,
      W: 0, H: 0, dpr: 1, zoom: 1, k: 1, cam: X.newCam(), camClock: -1, camInit: false, ox: 0, oy: 0, viewMode: 'std', camProf: X.CAM_STD,
      hud: {}, heldCache: [], heldN: -1, newAch: [], bannerQ: [], gemChain: 0, gemT: -1, endArm: false
    };
    makeFx();
    U.ctx = U.cv.getContext('2d');
    U.cv.addEventListener('contextlost', function (e) { e.preventDefault(); });
    U.cv.addEventListener('contextrestored', function () { if (!U) return; U.spr = null; readTheme(); buildSprites(); render(1); kick(); });
    U.S = idleRun();
    p._onClose = teardown;
    readTheme();
    layout();
    buildSprites();

    U.onKey = onKey; U.onKeyUp = onKeyUp;
    document.addEventListener('keydown', U.onKey, true);
    document.addEventListener('keyup', U.onKeyUp, true);
    U.onVis = function () { if (document.hidden) { pause(); clearInput(); } };
    document.addEventListener('visibilitychange', U.onVis);
    U.onBlur = function () { if (U) { pause(); clearInput(); } };
    window.addEventListener('blur', U.onBlur);
    U.onHide = function () { if (U) { savePrefsFor(U); pause(); } };
    window.addEventListener('pagehide', U.onHide);
    p.addEventListener('cade-panel-minimize', function () { if (!U || U.panel !== p) return; pause(); clearInput(); stopLoop(); });
    p.addEventListener('cade-panel-restore', function () {
      if (!U || U.panel !== p) return;
      requestAnimationFrame(function () { if (!U || U.panel !== p) return; if (U.themeDirty) { U.themeDirty = false; readTheme(); buildSprites(); } layout(); render(1); });
    });
    U.onResize = function () {
      if (!U) return;
      clearTimeout(U.resizeT);
      U.resizeT = setTimeout(function () { if (U && !minimized()) { layout(); render(1); } }, 120);
    };
    window.addEventListener('resize', U.onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', U.onResize);
    U.onPad = function () { if (U && !U.gpT) U.gpT = setInterval(pollMenus, 100); };
    window.addEventListener('gamepadconnected', U.onPad);
    if (readPad()) U.onPad();
    try {
      U.themeObs = new MutationObserver(function () {
        if (!U) return;
        if (minimized()) { U.themeDirty = true; return; }
        readTheme(); buildSprites(); render(1);
        if (U.card === 'help') drawLegend();
      });
      U.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (e) {}

    hb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    hb.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !U) return;
      var h = b.getAttribute('data-h');
      if (h === 'sound') {
        U.prefs.snd = !U.prefs.snd; U.snd.on = U.prefs.snd; savePrefs();
        if (U.prefs.snd) { U.snd.ensure(); U.snd.play('ui'); }
        syncHead();
        if (U.card === 'settings') showCard('settings');
      } else if (h === 'pause') { if (U.mode === 'play') pause(); else if (U.mode === 'pause') resume(); }
      else if (h === 'settings') { if (U.mode === 'play') pause(); if (U.card !== 'settings') showCard('settings'); }
      try { b.blur(); } catch (er) {}
    });
    // the play field: no browser gestures at all
    function noTouch(e) { if (e.cancelable) e.preventDefault(); }
    U.cv.addEventListener('touchstart', noTouch, { passive: false });
    U.cv.addEventListener('touchmove', noTouch, { passive: false });
    U.cv.addEventListener('touchend', noTouch, { passive: false });
    ['gesturestart', 'gesturechange', 'dblclick'].forEach(function (t) { p.addEventListener(t, noTouch, { passive: false }); });
    U.cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    U.cv.addEventListener('pointerdown', onPtrDown);
    U.cv.addEventListener('pointermove', onPtrMove);
    U.cv.addEventListener('pointerup', onPtrUp);
    U.cv.addEventListener('pointercancel', onPtrUp);
    U.cv.addEventListener('lostpointercapture', onPtrUp);
    U.cv.addEventListener('pointerleave', function (e) { if (U && e.pointerType === 'mouse') { U.mouseIn = false; if (!U.raf) render(1); } });
    U.ovl.addEventListener('click', onCardClick);
    U.ovl.addEventListener('input', onCardInput);
    U.ovl.addEventListener('pointerdown', function () { if (U) U.snd.ensure(); });

    syncHead();
    showCard('home');
    // layout again once the panel has settled (fonts, the core's fit pass)
    requestAnimationFrame(function () { if (U) { layout(); render(1); } });
    setTimeout(function () { if (U && !minimized()) { layout(); render(1); } }, 450);
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Arena survival shooter — big seeded maps with terrain, hordes, Wardens, 60+ upgrades and pacts, a daily challenge',
    icon: ICON,
    tags: 'game,action,arcade,shooter,twin stick,arena,survival,waves,roguelite,upgrades,bullet,daily,gamepad,fun',
    open: open
  });
  // for testing in the browser
  window.__ringward = { engine: X, state: function () { return U; } };
})();
