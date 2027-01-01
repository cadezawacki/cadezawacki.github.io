#!/usr/bin/env node
/* The pictures the game doesn't have yet, as one block of text to paste into an image maker:
 *
 *   node tools/keepers-images/block.js                      covers, people and rooms, every story
 *   node tools/keepers-images/block.js nutshell vanishing   these stories
 *   node tools/keepers-images/block.js --changed --moments  these kinds:
 *     --main       covers, people and rooms            --changed    the rooms that look different later
 *     --moments    chapters, endings and close-ups     --things     the stories' own objects
 *     --pictures   photographs and paintings to look at
 *     --small      small things lying about            --furniture  furniture and fixtures
 *     --faces      the flat portraits of the chat      --all        everything
 *
 * It reads the lists beside it and leaves out whatever is in the game already (img/index.json), but
 * not a picture that only stands in for a painting (DRAWN.txt). With a story it asks as well for what
 * that story shows of another (BORROWED.txt) and nobody has painted yet. Save each picture under the
 * name at the start of its line and build.py puts it in. */
'use strict';
var fs = require('fs'), path = require('path');
var LENT = require('./borrowed.js');
var HERE = __dirname, IMG = path.join(HERE, '..', '..', 'txt', 'widgets', 'keepers', 'img', 'index.json');

var HEAD = [
  'Paint the pictures below for a storybook mystery game, one at a time, in order. Save each one as a PNG under the file name at the start of its line, in the folder the name gives.',
  '',
  'STYLE, the same for every picture: a hand-painted storybook illustration, ink line and soft watercolor or gouache, muted period colors, gentle light from one side; grounded and a little melancholy, never cartoonish or glossy. No words or lettering but what the line gives in quotation marks or in capitals, no borders, no signatures. Each story keeps its own era and palette, given in its heading.',
  ''
];
// the graphic portraits have a style of their own, written out at the top of their list
var FLAT = 'Draw the portraits below for a storybook mystery game, one at a time, in order. Save each one as a PNG under the file name at the start of its line, in the folder the name gives.',
  ANEW = ' Where a name says (again), there is a portrait under that name already that doesn’t look the way the line does: draw it anew.';
// (a sentence with a pattern beside it is only said where a line needs it)
var KINDS = {
  cover: ['cover   1024×1024. One clear subject in the middle, so that it still reads as a small round badge.'],
  people: ['people  1024×1024. Head and shoulders, three-quarter view, a plain soft background in the story’s palette.',
    [/^\S+ \(again\) — /m, 'Where a name says (again), there is a portrait under that name already that doesn’t look the way the line does: paint it anew.']],
  things: ['things  1024×1024. The object alone, seen a little from above, on a transparent background.',
    [/ \(place\) — | — \(place\)/, 'Where the line says (place), paint it as it is seen in its room, fading out softly to transparent at the edges.'],
    [/ \(animal\) — | — \(animal\)/, 'Where it says (animal), the whole animal alone.'],
    [/^\S+ \(again\) — /m, 'Where it says (again), there is a picture under that name already that shows something else: paint it anew.'],
    [/^-- /m, '\n        Things that stand in a room come in groups, one for each room. Before each group, open the painting of the room named over it (in the same storybook-files repository) and paint the very thing that is seen there: the same shape, the same parts, material and colors, only closer and by itself. What that painting doesn’t show has to look as if it belonged in that room. If a line says something else than the painting, the line counts. A portrait named in a line shows what that person looks like.'],
    [/ — Same thing as /, 'Where a line says “Same thing as”, open that picture and change only what the line names.']],
  scenes: ['scenes  1536×1024. The place seen wide, at eye level, looking north (the far wall is north, east is on the right, west on the left), unless the line says where it is seen from. No people or animals in it, and nothing lying about that somebody could pick up, except what the line names.',
    [/ — Open \S+\.png|: open \S+\.png/, 'Where a line says “Open …”, edit that painting: its camera, its size, its walls and furniture and its brushwork stay exactly as they are, and only what the line names is different.']],
  changed: ['scenes  1536×1024. EDIT AN EXISTING PICTURE, don’t paint a new one. Open the painting named after “Same view as” (it is in the same folder, from earlier in this list or from an earlier round) and change only what the line names. The camera, the size, the walls, the furniture, every object and the brushwork stay exactly where and as they are: laid on top of each other, the two pictures must match. No people in it unless the line names them.'],
  moments: ['moments 1536×1024. A scene from the story, like a full-page plate in an old book, framed as the line says. People look as they do in their portraits (the story’s people folder): use those as references. Whoever is only “somebody” is the player: seen from behind, or as a pair of hands.'],
  closeups: ['closeups 1536×1024. One thing seen from close to, filling the picture.',
    [/ — Same view as /, 'Where a line says “Same view as”, open that picture and change only what the line names; everything else stays exactly where it is.']],
  pictures: ['pictures 1440×1080. The photograph, postcard or painting itself, seen flat and filling the whole picture, with its own white border only if it is a photograph.']
};
// where the older paintings are that lines point to
var OLDER = 'A picture that a line names and that isn’t on this list is an older one: it is in the storybook-files repository under that name, or, if it isn’t there, in the game: https://cadezawacki.github.io/txt/widgets/keepers/img/ and the same name with .webp at its end.';
var GROUPS = {
  main: { files: ['IMAGES.txt', 'SCENES.txt'], kinds: ['cover', 'people', 'scenes'] },
  changed: { files: ['SCENES.txt'], kinds: ['changed'] },
  moments: { files: ['MOMENTS.txt'], kinds: ['moments', 'closeups'] },
  things: { files: ['IMAGES.txt'], kinds: ['things'] },
  pictures: { files: ['IMAGES.txt', 'WORLD.txt'], kinds: ['pictures'] },
  small: { files: ['WORLD.txt'], kinds: ['things'] },
  furniture: { files: ['FIXTURES.txt', 'STATES.txt'], kinds: ['things'] },
  faces: { files: ['AVATARS.txt'], kinds: ['avatars'] }
};
var ORDER = Object.keys(GROUPS);

// the lists' lines, under their stories: [{ id, title, lines: [{ key, kind, text }] }]
function listed(files) {
  var by = {}, order = [], title = {};
  ['SCENES.txt'].concat(files).forEach(function (f, i) {
    var head = '', sub = '', done = false;
    fs.readFileSync(path.join(HERE, f), 'utf8').split('\n').forEach(function (l) {
      var h = /^== (.+)$/.exec(l); if (h) { head = h[1]; sub = ''; done = false; return; }
      if (/^-- /.test(l)) { done = /painted already/.test(l); sub = done ? '' : l; return; }   // the room’s painting they are in
      var m = /^(([a-z]+)\/(?:(cover)|(people|things|pictures|scenes|moments|closeups|avatars)\/[a-z0-9_-]+))\.png — .+$/.exec(l); if (!m || m[2] === 'shared') return;
      if (!i) { title[m[2]] = title[m[2]] || head; return; }   // (every story's era and palette stand in SCENES.txt)
      if (!by[m[2]]) { by[m[2]] = { id: m[2], title: title[m[2]] || head, lines: [] }; order.push(m[2]); }
      var w = /^(\S+ — )when: .+? — (.+)$/.exec(l);   // the game's own condition is no use to a painter
      by[m[2]].lines.push({ key: m[1], kind: w && m[4] === 'scenes' ? 'changed' : m[3] || m[4], text: w ? w[1] + w[2] : l, sub: sub, done: done });
    });
  });
  return order.map(function (id) { return by[id]; });
}
// the pictures the game made itself, until painted ones come: [[key, bytes]]
function drawn() {
  var f = path.join(HERE, 'DRAWN.txt');
  return !fs.existsSync(f) ? [] : fs.readFileSync(f, 'utf8').split('\n').filter(function (l) { return l && l[0] !== '#'; }).map(function (l) { var p = l.split(' '); return [p[0], +p[1]]; });
}
// what these stories show of others, and nobody has painted yet
function borrowed(stories, missing) {
  var b = {};
  Object.keys(LENT.all).forEach(function (k) { if (stories.indexOf(k.split('/')[0]) >= 0 && stories.indexOf(LENT.all[k].split('/')[0]) < 0 && missing(LENT.all[k])) b[LENT.all[k]] = 1; });
  return b;
}
// → the block for these stories (none: all) and groups, or '' when nothing of it is missing
function block(stories, groups) {
  var ix = JSON.parse(fs.readFileSync(IMG, 'utf8')), have = Object.assign({}, ix.files), standin = {};
  drawn().forEach(function (d) { if (ix.bytes && ix.bytes[d[0]] === d[1]) { delete have[d[0]]; standin[d[0]] = 1; } });
  var also = borrowed(stories, function (k) { return !have[k]; }), parts = [], lines = {}, all = [];
  ORDER.filter(function (g) { return groups.indexOf(g) >= 0; }).forEach(function (g) {
    listed(GROUPS[g].files).forEach(function (s) {
      var ours = !stories.length || stories.indexOf(s.id) >= 0;
      var ls = s.lines.filter(function (x) { return (ours || also[x.key]) && !have[x.key] && !(x.done && !standin[x.key]) && GROUPS[g].kinds.indexOf(x.kind) >= 0; }), last = '';
      if (!ls.length) return;
      var out = ['== ' + s.title, ''], sub = '';
      ls.forEach(function (x) {
        (lines[x.kind] = lines[x.kind] || []).push(x.text); all.push(x);
        if ((last && last !== x.kind) || (x.sub !== sub && out.length > 2)) out.push('');
        if (x.sub !== sub && x.sub) { out.push(x.sub); lines[x.kind].push(x.sub); }
        last = x.kind; sub = x.sub; out.push(x.text);
      });
      parts.push({ flat: g === 'faces', text: out.join('\n') });
    });
  });
  if (!parts.length) return '';
  var spec = function () { return /^Every portrait, exactly:\n[^]*?(?=\n\n== )/m.exec(fs.readFileSync(path.join(HERE, 'AVATARS.txt'), 'utf8'))[0]; };
  var flat = parts.filter(function (p) { return p.flat; }), painted = parts.filter(function (p) { return !p.flat; }), text = function (p) { return p.text; };
  var says = function (k) {   // what there is to say about a kind, as far as its lines need it
    var t = lines[k].join('\n');
    return KINDS[k].map(function (x) { return typeof x === 'string' ? x : x[0].test(t) ? x[1] : ''; }).filter(Boolean).join(' ').replace(/ \n/g, '\n');
  };
  var ours = {}; all.forEach(function (x) { ours[x.key] = 1; });
  var older = all.some(function (x) { return (x.text.replace(/^\S+/, '').match(/[a-z]+\/(?:people|scenes|things|pictures|avatars|moments)\/[a-z0-9_-]+(?=\.png)/g) || []).some(function (k) { return !ours[k]; }); });
  var anew = lines.avatars && / \(again\) — /.test(lines.avatars.join('\n')) ? ANEW : '';
  if (!painted.length) return [FLAT + anew, '', spec()].concat(older ? ['', OLDER] : []).join('\n') + '\n\n' + flat.map(text).join('\n\n') + '\n';
  return HEAD.concat(Object.keys(KINDS).filter(function (k) { return lines[k]; }).map(says), older ? ['', OLDER] : []).join('\n') + '\n\n' + painted.map(text).join('\n\n') + '\n' +
    (flat.length ? '\nFROM HERE ON THE STYLE IS ANOTHER ONE. The pictures in the avatars folders are small flat portraits for the game’s chat, not paintings.' + anew + ' ' + spec() + '\n\n' + flat.map(text).join('\n\n') + '\n' : '');
}
module.exports = { block: block, listed: listed, drawn: drawn, GROUPS: GROUPS };
if (require.main === module) {
  var a = process.argv.slice(2), want = a.filter(function (x) { return x[0] === '-'; }).map(function (x) { return x.replace(/^-+/, ''); });
  var odd = want.filter(function (x) { return x !== 'all' && !GROUPS[x]; });
  if (odd.length) { process.stderr.write('no such kind: ' + odd.join(', ') + ' (there are ' + ORDER.join(', ') + ' and all)\n'); process.exit(1); }
  var out = block(a.filter(function (x) { return x[0] !== '-'; }), want.indexOf('all') >= 0 ? ORDER : want.length ? want : ['main', 'changed']);
  process.stdout.write(out || 'Every picture on these lists is in the game.\n');
}
