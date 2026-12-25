/* The Keepers of Forgotten Things: what you carry from story to story, kept on this device.
 *
 * Wishing coins, hidden in the pictures of the rooms: each buys a hint in a puzzle.
 * Buttons, for every puzzle and brain teaser solved: fewer for each wrong try.
 * Keepsakes, one for each story told to its end (keepers-cabinet.js shows them).
 *
 *   var purse = window.__KeepersPurse.create(localStorage);
 *   purse.coins();                       how many you have
 *   purse.near(story, room, x, y, rx, ry, spots)   the hidden coin near a touch, in percent of the picture, or -1
 *   purse.take(story, room, i);          found it
 *   purse.pay();                         one coin for a hint: true, or false with an empty purse
 *   purse.worth(id, base);               what a puzzle is still worth, after your wrong tries
 *   purse.miss(id); purse.dock(id, n);   a wrong try; n buttons less
 *   purse.earn(id, base);                solved: how many buttons it brought (0 when it had been solved before)
 *   purse.buttons(); purse.won(id);
 *   purse.keep(story); purse.kept(story); purse.own(text);
 *
 * An id is '<story>:<puzzle>', '<story>:~<riddle>', or 'night:<date>/<level>' (keepers-night.js). Plain browser script (UMD), registers window.__KeepersPurse. */
(function (root) {
  'use strict';
  var KEY = 'cade-keepers-purse', START = 5;
  // how much a puzzle brings, by its kind; a story's own `worth` goes first
  var WORTH = {
    pick: 15, match: 20, rotate: 20, jigsaw: 20, clock: 20, anagram: 20, order: 25, dials: 25, scales: 25, tangle: 25, sequence: 25, toggles: 25, word: 25,
    lockpick: 25, wave: 25, overlay: 25, lens: 25, safe: 30, stars: 30, weave: 30, film: 30, answer: 30, matches: 30, weigh: 30, trace: 30,
    beam: 35, gears: 35, pour: 35, cipher: 35, slider: 35, ferry: 35, blocks: 35, divide: 35, diorama: 40, crossword: 40, grid: 40, deduce: 45, alibi: 45
  };
  function hash(s) { var h = 2166136261, i; for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // Where the coins are in a room's picture, always the same: [[x, y], …] in percent. Rather on
  // something that is in it (spots: { thing: [x, y, w, h] }) than in the middle of nowhere.
  // first: the room a story begins in, where there is always one.
  function hidden(story, room, spots, first) {
    var r = rng(hash(story + '/' + room + '/coins')), q = r(), n = q < 0.24 ? 0 : q < 0.8 ? 1 : 2, out = [];
    if (first && !n) n = 1;
    var on = Object.keys(spots || {}).sort().map(function (k) { return spots[k]; }).filter(function (b) { var a = b[2] * b[3]; return a > 30 && a < 1500 && b[1] + b[3] / 2 < 70 && b[1] + b[3] / 2 > 10; });
    for (var i = 0; i < n; i++) {
      var p = null, t = 0;
      do {
        var use = on.length && r() < 0.65, b = use ? on[Math.floor(r() * on.length)] : null;
        p = b ? [b[0] + b[2] * (0.25 + 0.5 * r()), Math.min(70, b[1] + b[3] * (0.25 + 0.5 * r()))] : [8 + 84 * r(), 14 + 50 * r()];
        p = [Math.round(Math.max(6, Math.min(94, p[0])) * 10) / 10, Math.round(Math.max(10, Math.min(72, p[1])) * 10) / 10];
      } while (t++ < 12 && out.some(function (o) { return Math.abs(o[0] - p[0]) < 14 && Math.abs(o[1] - p[1]) < 16; }));
      out.push(p);
    }
    return out;
  }
  // what is left of a puzzle's worth after so many wrong tries: a tenth less each, never under two fifths
  function left(base, wrong, docked) { return Math.max(Math.ceil(base * 0.4), Math.round(base * (1 - 0.1 * (wrong || 0))) - (docked || 0)); }
  function worthOf(spec, given) { return given || (spec && spec.worth) || WORTH[spec && spec.kind] || 25; }

  function create(store, key) {
    key = key || KEY;
    var d = null, subs = [];
    function blank() { return { v: 1, coins: {}, spent: 0, won: {}, wrong: {}, dock: {}, hints: {}, keeps: {}, own: '', seen: {} }; }
    function load() {
      var x = null; try { x = JSON.parse(store.getItem(key) || 'null'); } catch (e) { x = null; }
      var b = blank(); if (x && typeof x === 'object') for (var k in b) if (x[k] != null && typeof x[k] === typeof b[k]) b[k] = x[k];
      d = b;
    }
    function save() { try { store.setItem(key, JSON.stringify(d)); } catch (e) { /* a full or closed store: it lasts as long as the page */ } subs.forEach(function (f) { f(); }); }
    load();
    return {
      reload: load,
      on: function (f) { subs.push(f); return function () { subs = subs.filter(function (x) { return x !== f; }); }; },
      coins: function () { return Math.max(0, START + Object.keys(d.coins).length - d.spent); },
      found: function () { return Object.keys(d.coins).length; },
      near: function (story, room, x, y, rx, ry, spots, first) {
        var at = hidden(story, room, spots, first), best = -1, bd = 1;
        at.forEach(function (p, i) { if (d.coins[story + '/' + room + '#' + i]) return; var dx = (p[0] - x) / rx, dy = (p[1] - y) / ry, q = dx * dx + dy * dy; if (q <= bd) { bd = q; best = i; } });
        return best;
      },
      take: function (story, room, i) { var k = story + '/' + room + '#' + i; if (d.coins[k]) return false; d.coins[k] = 1; save(); return true; },
      pay: function () { if (this.coins() < 1) return false; d.spent++; save(); return true; },
      worth: function (id, base) { return d.won[id] != null ? d.won[id] : left(base, d.wrong[id], d.dock[id]); },
      miss: function (id) { if (d.won[id] != null) return; d.wrong[id] = (d.wrong[id] || 0) + 1; save(); },
      dock: function (id, n) { if (d.won[id] != null) return; d.dock[id] = (d.dock[id] || 0) + n; save(); },
      earn: function (id, base) { if (d.won[id] != null) return 0; var n = left(base, d.wrong[id], d.dock[id]); d.won[id] = n; delete d.wrong[id]; delete d.dock[id]; save(); return n; },
      won: function (id) { return d.won[id] == null ? null : d.won[id]; },
      buttons: function (story) { return Object.keys(d.won).reduce(function (a, k) { return a + (!story || k.indexOf(story + ':') === 0 ? d.won[k] : 0); }, 0); },
      hints: function (id) { return d.hints[id] || 0; },
      hint: function (id) { d.hints[id] = (d.hints[id] || 0) + 1; save(); return d.hints[id]; },
      keep: function (story) { if (d.keeps[story]) return false; d.keeps[story] = Date.now(); save(); return true; },
      kept: function (story) { return d.keeps[story] || 0; },
      // the line on the thirteenth label (keepers-cabinet.js), which is the player's own
      own: function (t) { if (t != null) { d.own = String(t); save(); } return d.own; },
      seen: function (k, set) { if (set) { if (!d.seen[k]) { d.seen[k] = 1; save(); } return true; } return !!d.seen[k]; }
    };
  }
  var api = { create: create, hidden: hidden, left: left, worthOf: worthOf, WORTH: WORTH, START: START };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersPurse = api;
})(typeof window !== 'undefined' ? window : null);
