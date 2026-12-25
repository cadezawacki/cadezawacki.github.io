#!/usr/bin/env node
/* The pictures the game doesn't have yet, as one block of text to paste into an image maker:
 *
 *   node tools/keepers-images/block.js                      covers, people and rooms, every story
 *   node tools/keepers-images/block.js nutshell vanishing   these stories
 *   node tools/keepers-images/block.js --things             and the things in the bag
 *   node tools/keepers-images/block.js --main               without the rooms painted a second time
 *   node tools/keepers-images/block.js --changed            those alone
 *
 * It reads the lists beside it (IMAGES.txt, SCENES.txt) and leaves out whatever is in the game
 * already (img/index.json), but not a drawing that only stands in for a painting (DRAWN.txt). A room
 * that looks different later in its story (hall-open) comes after everything else. Save each picture
 * under the name at the start of its line and build.py puts it in. */
'use strict';
var fs = require('fs'), path = require('path');
var HERE = __dirname, IMG = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers', 'img', 'index.json');

var HEAD = [
  'Paint the pictures below for a storybook mystery game, one at a time, in order. Save each one under the file name at the start of its line, in the folder the name gives.',
  '',
  'STYLE, the same for every picture: a hand-painted storybook illustration, ink line and soft watercolor or gouache, muted period colors, gentle light from one side; grounded and a little melancholy, never cartoonish or glossy. No words or lettering unless the line asks for them in quotation marks, no borders, no signatures. Each story keeps its own era and palette, given in its heading.',
  ''
];
var KINDS = {
  cover: 'cover   1024×1024. One clear subject in the middle, so that it still reads as a small round badge.',
  people: 'people  1024×1024. Head and shoulders, three-quarter view, a plain soft background in the story’s palette.',
  things: 'things  1024×1024. The object alone, seen a little from above, on a transparent background.',
  scenes: 'scenes  1536×1024. The place seen wide, at eye level, looking north: the far wall is north, east is on the right, west on the left. No people or animals in it, and nothing lying about that somebody could pick up, except what the line names.',
  changed: 'changed 1536×1024. A room again, as it looks later in its story: paint it from the first picture of that room, so that only what the line names is different.'
};

// the lists' lines, under their stories: [{ id, title, lines: [{ key, kind, text }] }]
function listed(files) {
  var by = {}, order = [];
  files.forEach(function (f) {
    var title = '';
    fs.readFileSync(path.join(HERE, f), 'utf8').split('\n').forEach(function (l) {
      var h = /^== (.+)$/.exec(l); if (h) { title = h[1]; return; }
      var m = /^(([a-z]+)\/(?:(cover)|(people|things|scenes)\/[a-z0-9_-]+))\.png — .+$/.exec(l); if (!m || m[2] === 'shared') return;
      if (!by[m[2]]) { by[m[2]] = { id: m[2], title: title, lines: [] }; order.push(m[2]); }
      var w = /^(\S+ — )when: .+? — (.+)$/.exec(l);   // the game's own condition is no use to a painter
      by[m[2]].lines.push({ key: m[1], kind: w ? 'changed' : m[3] || m[4], text: w ? w[1] + w[2] : l });
    });
  });
  return order.map(function (id) { return by[id]; });
}
// the pictures the game drew itself, until painted ones come: [[key, bytes]] (see cover.js)
function drawn() {
  var f = path.join(HERE, 'DRAWN.txt');
  return !fs.existsSync(f) ? [] : fs.readFileSync(f, 'utf8').split('\n').filter(function (l) { return l && l[0] !== '#'; }).map(function (l) { var p = l.split(' '); return [p[0], +p[1]]; });
}
// → the block, or '' when nothing is missing
function block(stories, things, only) {
  var ix = JSON.parse(fs.readFileSync(IMG, 'utf8')), have = Object.assign({}, ix.files), kinds = {};
  drawn().forEach(function (d) { if (ix.bytes && ix.bytes[d[0]] === d[1]) delete have[d[0]]; });
  var all = listed(['IMAGES.txt', 'SCENES.txt']).filter(function (s) { return !stories.length || stories.indexOf(s.id) >= 0; });
  var part = function (want) {
    return all.map(function (s) {
      var ls = s.lines.filter(function (x) { return !have[x.key] && want(x.kind); }), last = '';
      if (!ls.length) return '';
      var out = ['== ' + s.title, ''];
      ls.forEach(function (x) { kinds[x.kind] = 1; if (last && last !== x.kind) out.push(''); last = x.kind; out.push(x.text); });
      return out.join('\n');
    }).filter(Boolean);
  };
  var parts = (only === 'changed' ? [] : part(function (k) { return k !== 'changed' && (things || k !== 'things'); })).concat(only === 'main' ? [] : part(function (k) { return k === 'changed'; }));
  if (!parts.length) return '';
  return HEAD.concat(Object.keys(KINDS).filter(function (k) { return kinds[k]; }).map(function (k) { return KINDS[k]; })).join('\n') + '\n\n' + parts.join('\n\n') + '\n';
}
module.exports = { block: block, listed: listed, drawn: drawn };
if (require.main === module) {
  var a = process.argv.slice(2), has = function (x) { return a.indexOf(x) >= 0; };
  var out = block(a.filter(function (x) { return x[0] !== '-'; }), has('--things'), has('--main') ? 'main' : has('--changed') ? 'changed' : '');
  process.stdout.write(out || 'Every picture on the lists is in the game.\n');
}
