// Music Player tests — node txt/widgets/music/music.test.js
// The Model (playlists, names, play order, repeat, saved state, byte ranges),
// the playlists against the files in ./playlists/, and sw.js's range handling
// for saved tracks.
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var M = require('./music.js');

var n = 0, failed = 0;
function ok(c, msg) { n++; if (!c) { failed++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(a === b, msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function deq(a, b, msg) { eq(JSON.stringify(a), JSON.stringify(b), msg); }
var ROOT = path.join(__dirname, '../../..');

// ---- playlists: every file exists, and they match music.html's lists ----
(function () {
  var ids = {};
  M.PLAYLISTS.forEach(function (L) {
    ok(!ids[L.id], 'unique playlist id ' + L.id); ids[L.id] = 1;
    ok(L.name && L.icon && L.tracks.length > 0, L.id + ' has a name, an icon and tracks');
    L.tracks.forEach(function (f) { ok(fs.existsSync(path.join(ROOT, 'playlists', f)), 'playlists/' + f + ' exists'); });
  });
  var html = fs.readFileSync(path.join(ROOT, 'music.html'), 'utf8');
  var m = /const playlists = (\{[\s\S]*?\n\});/.exec(html);
  ok(!!m, 'music.html playlists found');
  if (m) {
    var src = m[1].replace(/\/\/[^\n]*/g, '');
    var lists = vm.runInNewContext('(' + src + ')');
    M.PLAYLISTS.forEach(function (L) { deq(L.tracks, lists[L.name], L.name + ' matches music.html'); });
    eq(Object.keys(lists).length, M.PLAYLISTS.length, 'same number of playlists as music.html');
  }
  eq(M.playlist('keepers').album, 'The Keepers of Forgotten Things', 'Keepers album');
  eq(M.playlist('nope'), null, 'unknown playlist');
})();

// ---- names and time ----
(function () {
  eq(M.trackName('keepers/Market_Day.mp3'), 'Market Day', 'folder and underscores dropped');
  eq(M.trackName('coding_3.mp3'), 'coding 3', 'plain file name');
  eq(M.fmt(0), '0:00', 'zero');
  eq(M.fmt(65.9), '1:05', 'minutes and seconds');
  eq(M.fmt(NaN), '0:00', 'NaN');
  eq(M.fmt(Infinity), '0:00', 'Infinity (a stream with no length yet)');
})();

// ---- play order ----
(function () {
  var seed = 7, rand = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (var t = 0; t < 50; t++) {
    var s = M.shuffled(13, t % 13, rand);
    eq(s[0], t % 13, 'shuffle starts with the current track');
    deq(s.slice().sort(function (a, b) { return a - b; }), M.identity(13), 'shuffle is a permutation');
  }
  var o = [2, 0, 1];
  eq(M.step(o, 2, 1), 0, 'next follows the order');
  eq(M.step(o, 1, 1), 2, 'next wraps');
  eq(M.step(o, 2, -1), 1, 'previous wraps');
  eq(M.step(o, 9, 1), 2, 'unknown track: the first in the order');
  eq(M.step([], 0, 1), -1, 'empty list');
  eq(M.afterEnd(o, 0, 'off'), 1, 'repeat off: next');
  eq(M.afterEnd(o, 1, 'off'), -1, 'repeat off: stop at the end');
  eq(M.afterEnd(o, 1, 'all'), 2, 'repeat all: wrap');
  eq(M.afterEnd(o, 1, 'one'), 'again', 'repeat one');
  eq(M.nextRepeat('off'), 'all', 'off → all');
  eq(M.nextRepeat('all'), 'one', 'all → one');
  eq(M.nextRepeat('one'), 'off', 'one → off');
})();

// ---- saved state ----
(function () {
  deq(M.normState(null), { pl: null, idx: 0, t: 0, vol: 0.8, muted: false, repeat: 'off', shuffle: false }, 'defaults');
  deq(M.normState({ pl: 'phoenix', idx: 2, t: 61.4, vol: 0.333, muted: true, repeat: 'one', shuffle: true }),
    { pl: 'phoenix', idx: 2, t: 61, vol: 0.33, muted: true, repeat: 'one', shuffle: true }, 'kept');
  var bad = M.normState({ pl: 'phoenix', idx: 9, t: -3, vol: 4, repeat: 'x', shuffle: 'yes' });
  eq(bad.idx, 0, 'track past the end → 0');
  eq(bad.t, 0, 'negative position → 0');
  eq(bad.vol, 1, 'volume clamped');
  eq(bad.repeat, 'off', 'unknown repeat → off');
  eq(bad.shuffle, false, 'shuffle must be true');
  eq(M.normState({ pl: 'gone', idx: 3 }).pl, null, 'unknown playlist dropped');
})();

// ---- byte ranges: the Model and sw.js agree ----
(function () {
  var sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  var m = /function parseRange\(h, size\) \{[\s\S]*?\n\}/.exec(sw);
  ok(!!m, 'sw.js parseRange found');
  var swParse = m ? vm.runInNewContext('(' + m[0] + ')') : M.parseRange;
  var cases = [
    ['bytes=0-', 1000, { start: 0, end: 999 }],
    ['bytes=0-1', 1000, { start: 0, end: 1 }],
    ['bytes=500-', 1000, { start: 500, end: 999 }],
    ['bytes=900-5000', 1000, { start: 900, end: 999 }],
    ['bytes=-100', 1000, { start: 900, end: 999 }],
    ['bytes=-5000', 1000, { start: 0, end: 999 }],
    ['bytes=1000-', 1000, false],
    ['bytes=5-2', 1000, false],
    ['bytes=-', 1000, null],
    ['items=0-1', 1000, null],
    ['bytes=0-1,5-6', 1000, null],
    ['', 1000, null]
  ];
  cases.forEach(function (c) {
    deq(M.parseRange(c[0], c[1]), c[2], 'Model range ' + JSON.stringify(c[0]));
    deq(swParse(c[0], c[1]), c[2], 'sw.js range ' + JSON.stringify(c[0]));
  });
})();

// ---- the manifest entry matches the registered widget ----
(function () {
  var man = JSON.parse(fs.readFileSync(path.join(ROOT, 'txt/manifest.json'), 'utf8'));
  var e = man.modules.filter(function (x) { return x.id === 'music'; })[0];
  ok(!!e, 'manifest entry');
  var reg = null;
  var win = { Cade: { loadCSS: function () {}, registerWidget: function (o) { reg = o; } }, AudioContext: function () {}, navigator: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'music.js'), 'utf8'), { window: win, document: {}, URL: URL, Promise: Promise });
  ok(!!reg, 'registers a widget');
  if (e && reg) ['name', 'description', 'icon', 'tags'].forEach(function (k) { eq(reg[k], e[k], 'manifest ' + k + ' matches'); });
})();

console.log(failed ? failed + ' of ' + n + ' music tests FAILED' : n + '/' + n + ' music tests passed');
if (failed) process.exit(1);
