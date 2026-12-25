#!/usr/bin/env node
/* The pictures the game doesn't have yet, as one block of text to paste into an image maker:
 *
 *   node tools/keepers-images/block.js                      covers, people and rooms, every story
 *   node tools/keepers-images/block.js nutshell vanishing   these stories
 *   node tools/keepers-images/block.js --things             and the things in the bag
 *
 * It reads the lists beside it (IMAGES.txt, SCENES.txt) and leaves out whatever is in the game
 * already (img/index.json), but not a drawing that only stands in for a painting (DRAWN.txt). Save each picture under the name at the start of its line and
 * build.py puts it in. */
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
  scenes: 'scenes  1536×1024. The place seen wide, at eye level, looking north: the far wall is north, east is on the right, west on the left. No people or animals in it, and nothing lying about that somebody could pick up, except what the line names. A line that says “when” is the same picture changed: paint it from the first one, so that only what the line names is different.'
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
      by[m[2]].lines.push({ key: m[1], kind: m[3] || m[4], text: l });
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
function block(stories, things) {
  var ix = JSON.parse(fs.readFileSync(IMG, 'utf8')), have = Object.assign({}, ix.files), kinds = {}, n = 0;
  drawn().forEach(function (d) { if (ix.bytes && ix.bytes[d[0]] === d[1]) delete have[d[0]]; });
  var parts = listed(['IMAGES.txt', 'SCENES.txt']).filter(function (s) { return !stories.length || stories.indexOf(s.id) >= 0; }).map(function (s) {
    var ls = s.lines.filter(function (x) { return !have[x.key] && (things || x.kind !== 'things'); }), last = '';
    if (!ls.length) return '';
    var out = ['== ' + s.title, ''];
    ls.forEach(function (x) { kinds[x.kind] = 1; n++; if (last && last !== x.kind) out.push(''); last = x.kind; out.push(x.text); });
    return out.join('\n');
  }).filter(Boolean);
  if (!parts.length) return '';
  return HEAD.concat(Object.keys(KINDS).filter(function (k) { return kinds[k]; }).map(function (k) { return KINDS[k]; })).join('\n') + '\n\n' + parts.join('\n\n') + '\n';
}
module.exports = { block: block, listed: listed, drawn: drawn };
if (require.main === module) {
  var a = process.argv.slice(2), out = block(a.filter(function (x) { return x[0] !== '-'; }), a.indexOf('--things') >= 0);
  process.stdout.write(out || 'Every picture on the lists is in the game.\n');
}
