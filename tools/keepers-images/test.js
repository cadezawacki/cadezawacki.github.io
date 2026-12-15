#!/usr/bin/env node
/* Checks for the picture lists and what is in the game: node tools/keepers-images/test.js
 *   - IMAGES.txt, AVATARS.txt and WORLD.txt are what list.js, avatars.js and world.js write today
 *   - no two pictures share a file name, even in different folders
 *   - every picture in txt/widgets/keepers/img/index.json is one of the lists' names */
'use strict';
var fs = require('fs'), path = require('path'), cp = require('child_process');
var HERE = __dirname, IMG = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers', 'img');
var n = 0, bad = 0;
function ok(c, m) { n++; if (!c) { bad++; console.log('FAIL: ' + m); } }

[['list.js', 'IMAGES.txt'], ['avatars.js', 'AVATARS.txt'], ['world.js', 'WORLD.txt']].forEach(function (x) {
  var out = cp.execFileSync(process.execPath, [path.join(HERE, x[0])], { encoding: 'utf8' });
  var have = fs.readFileSync(path.join(HERE, x[1]), 'utf8');
  ok(out.trim() === have.trim(), x[1] + ' is up to date (node tools/keepers-images/' + x[0] + ' > tools/keepers-images/' + x[1] + ')');
});

var names = [], listed = {};
['IMAGES.txt', 'AVATARS.txt', 'WORLD.txt'].forEach(function (f) {
  listed[f] = (fs.readFileSync(path.join(HERE, f), 'utf8').match(/^[a-z]+\/(?:[a-z]+\/)?[a-z0-9_-]+(?=\.png — )/gm) || []);
  listed[f].forEach(function (k) { names.push(k); });
});
ok(names.length === new Set(names).size, 'every name is listed once');
ok(listed['AVATARS.txt'].length === 68 && listed['IMAGES.txt'].length + listed['AVATARS.txt'].length === 297, 'all 297 of the stories’ own pictures are listed: ' + (listed['IMAGES.txt'].length + listed['AVATARS.txt'].length));
ok(listed['WORLD.txt'].length > 600 && listed['WORLD.txt'].every(function (k) { return /^[a-z]+\/(things|pictures)\/w_[a-z0-9_]+$/.test(k); }), 'and every thing the open world adds: ' + listed['WORLD.txt'].length);
var avatarBase = names.filter(function (k) { return /\/avatars\//.test(k); }).map(function (k) { return k.split('/').pop(); });
var others = names.filter(function (k) { return !/\/avatars\//.test(k); }).map(function (k) { return k.split('/').pop(); });
ok(avatarBase.every(function (b) { return /-graphic$/.test(b) && others.indexOf(b) < 0; }), 'graphic portraits never share a file name with a painted picture');

var idx = JSON.parse(fs.readFileSync(path.join(IMG, 'index.json'), 'utf8'));
Object.keys(idx.files || {}).forEach(function (k) { ok(names.indexOf(k) >= 0, 'img/index.json: ' + k + ' is a name in the lists'); });

console.log('keepers-images: ' + (bad ? bad + ' of ' + n + ' checks FAILED' : 'ok — ' + n + ' checks'));
process.exit(bad ? 1 : 0);
