/* Every thing the open world puts in the Keepers stories, as a list to have painted.
 *
 *   node tools/keepers-images/world.js > tools/keepers-images/WORLD.txt
 *   node tools/keepers-images/world.js --prompts   (each one as a whole prompt, to paste as it is)
 *
 * The stories' own things, people and pictures are in IMAGES.txt (list.js). The open world
 * (keepers-world-<story>.js) adds a great many more: a pipe rack, a tobacco jar, chess pieces,
 * a photograph on a desk. This lists every one of them a player can pick up and keep, and every
 * photograph or painting among them, with the file name the game looks for and the world's own
 * description of it (the plain one, not one that changes as the story goes on). Anything without
 * a file yet is drawn by the game as now. */
'use strict';
var path = require('path');
var D = path.join(__dirname, '..', '..', 'txt', 'widgets', 'keepers') + path.sep;
var E = require(D + 'keepers-engine.js');

// the same stories, in the same order and palettes, as IMAGES.txt
var STORIES = [
  ['practice', 'cozy detective office on a rainy evening, mid-century; warm lamplight, green and cream'],
  ['ambry', 'a storybook village that is on no map, early 1900s; misty, mossy stone, warm windows'],
  ['linden', 'an old Central European city in deep winter, 1950s Cold War; snow, gaslight, frost blue and amber'],
  ['aurelia', 'a 1930s night sleeper train in the mountains; brass, lacquered wood, steam, night blue'],
  ['vigil', 'an English fen parish in winter, 1893; flood water, reeds, candlelight, gray-green and umber'],
  ['deadair', 'a big-city radio station at midnight, late 1940s; chrome, walnut, red ON AIR light, snow outside'],
  ['beacon', 'a lighthouse rock in an October gale, 1936; slate sea, oilskins, brass and paraffin light'],
  ['numbers', 'a gray North Sea island and its numbers station, winter 1974; peat, sleet, radio valves, red warning lights'],
  ['likeness', 'a fantastical Grand Exposition of steam-age marvels in a palace of glass and iron, 1889; brass, gaslight and moonlight, teal shadows and amber'],
  ['longquiet', 'an old sleeper ship between the stars, kept like a lighthouse, 2391; worn steel, brass and scrubbed wood, small green lamps, amber light, frost'],
  ['meridian', 'a grand hotel on a snowbound hill, its last night, New Year’s Eve 1929; burgundy, tarnished gilt and cream, lamplight inside and snow blue out'],
  ['nutshell', 'a tall, thrifty house over an old mill town, November 1947; larkspur blue, brown wood, oil lamps, and the gold light of very small windows'],
  ['vanishing', 'a London variety theater on a wet Saturday night, November 1912; worn red plush and gilt, limelight and gaslight, brick and rain behind the scenes']
];

// the text a thing has before anything about the story's progress: 'text', or [ 'text' | { if, say } … ]
function plain(v) {
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) {
    var base = v.filter(function (x) { return !(x && typeof x === 'object' && x.if); });
    var list = base.length ? base : v;
    for (var i = 0; i < list.length; i++) { var f = plain(list[i]); if (f) return f; }
    return '';
  }
  if (v && typeof v === 'object') return plain(v.say != null ? v.say : v.text);
  return '';
}
// what it looks like: without the sentences that talk to the player or about whose it is
function looks(t) {
  t = E.unmark(String(t || ''));
  t = String(t || '').split('\n').filter(function (l) { return !/^@[a-z0-9_]+:/.test(l); }).join(' ');
  t = t.replace(/\*([^*]+)\*/g, '$1').replace(/\{[a-zA-Z]+\}/g, 'someone').replace(/\s+/g, ' ').trim();
  var s = t.match(/[^.!?]+[.!?]+["”’]?/g) || [t], out = '';
  s.forEach(function (x, i) { x = x.trim(); if ((i === 0 || !/\byou(r|’re|'re|’ve)?\b/i.test(x)) && (out + ' ' + x).length < 260) out += (out ? ' ' : '') + x; });
  return (out || t.slice(0, 250)).replace(/[:,;—-]\s*$/, '.').trim();
}
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

var lines = [], n = { things: 0, pictures: 0 }, per = [];
lines.push('THE KEEPERS OF FORGOTTEN THINGS — THE OPEN WORLD’S THINGS');
lines.push('');
lines.push('Style for all of them: a hand-painted storybook illustration, ink line and soft watercolor or gouache, muted period colors,');
lines.push('gentle light from one side; grounded and a little melancholy, never cartoonish or glossy. No words or lettering in a');
lines.push('picture unless its line asks for them, no borders, no signatures. Every story keeps its own era and palette (under its heading).');
lines.push('');
lines.push('  Things    <story>/things/<id>.png         1024×1024, the object alone, seen a little from above, transparent background');
lines.push('  Pictures  <story>/pictures/<id>.png       1440×1080, the photograph or painting itself, seen flat and filling the frame');
lines.push('');
lines.push('A prompt for any line: the style above, then the story’s palette (its heading), then the line’s description.');
lines.push('Keep each file in its story’s folder, as named. tools/keepers-images/build.py puts them into the game.');

STORIES.forEach(function (st) {
  var id = st[0], S = require(D + (id === 'ambry' ? 'keepers-story.js' : 'keepers-story-' + id + '.js'));
  var g = new E.Game(S, {}), W = g.world;
  if (!W) return;
  var things = [], pictures = [];
  Object.keys(W._things).sort().forEach(function (k) {
    var th = W._things[k], o = th.o, cls = th.constructor.name;
    if (!/^w_/.test(k) || /^w__/.test(k)) return;
    var d = plain(o.desc), what = d ? looks(d) : cap(th.a) + (th.material.name ? ', of ' + th.material.name : '') + '.';
    if (cls === 'Picture') pictures.push(id + '/pictures/' + k + '.png — ' + o.name + ': ' + what);
    else if (o.t === 'item') things.push(id + '/things/' + k + '.png — ' + o.name + ': ' + what);
  });
  if (!things.length && !pictures.length) return;
  lines.push('');
  lines.push('== ' + S.title + ' — ' + st[1]);
  things.concat(pictures).forEach(function (l) { lines.push(l); });
  n.things += things.length; n.pictures += pictures.length;
  per.push(id + ' ' + (things.length + pictures.length));
});

// --prompts: every line as a prompt of its own, the style and palette written into it
if (process.argv.indexOf('--prompts') >= 0) {
  var STYLE = 'A hand-painted storybook illustration, ink line and soft watercolor or gouache, muted period colors, gentle light from one side; grounded and a little melancholy, never cartoonish or glossy. No words or lettering unless described, no border, no signature.';
  var pal = {}, out = [];
  STORIES.forEach(function (st) { pal[st[0]] = st[1]; });
  lines.forEach(function (l) {
    var m = /^([a-z]+)\/(things|pictures)\/(\S+\.png) — ([^:]+): (.*)$/.exec(l);
    if (!m) return;
    var frame = m[2] === 'things' ? 'The object alone, seen a little from above, on a transparent background. Square, 1024×1024.' : 'The photograph or painting itself, seen flat and filling the frame. Landscape, 1440×1080.';
    out.push(m[1] + '/' + m[2] + '/' + m[3] + '\n' + STYLE + ' Setting: ' + pal[m[1]] + '. ' + frame + ' Subject: ' + m[4] + '. ' + m[5]);
  });
  process.stdout.write(out.join('\n\n') + '\n');
  process.exit(0);
}

lines.splice(1, 0, (n.things + n.pictures) + ' images: ' + n.things + ' things, ' + n.pictures + ' pictures (' + per.join(', ') + ')');
process.stdout.write(lines.join('\n') + '\n');
