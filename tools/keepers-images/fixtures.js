/* The rest of what the rooms hold, as a list to have painted: furniture, fittings, windows, stairs,
 * the animals about the place, and anything else the "What's here" sheet shows that has no picture
 * yet. IMAGES.txt (list.js) and WORLD.txt (world.js) list what can be carried; this lists what
 * they leave out: under each story what the game still draws for want of a file, then what has
 * been painted already (kept on the list, so build.py knows its name when a better one comes).
 *
 *   node tools/keepers-images/fixtures.js > tools/keepers-images/FIXTURES.txt
 *   node tools/keepers-images/fixtures.js --prompts            (each one as a whole prompt)
 *   node tools/keepers-images/fixtures.js --prompts practice   (one story)
 *
 * Each with the file name the game looks for and the thing's own description (the plain one, not
 * one that changes as the story goes on). A file under that name, put in storybook-files and built
 * in by build.py, moves it to the painted ones. --prompts gives only what is still to paint. */
'use strict';
var fs = require('fs'), path = require('path');
var D = path.join(__dirname, '..', '..', 'txt', 'widgets', 'keepers') + path.sep;
var E = require(D + 'keepers-engine.js');

// the same stories, in the same order and palettes, as IMAGES.txt and WORLD.txt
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
var STYLE = 'A hand-painted storybook illustration, ink line and soft watercolor or gouache, muted period colors, gentle light from one side; grounded and a little melancholy, never cartoonish or glossy. No words or lettering unless described, no border, no signature.';
var FRAME = {
  thing: 'The object alone, seen a little from above, on a transparent background. Square, 1024×1024.',
  place: 'As it is seen in the room, a soft-edged vignette that fades to transparent at the edges. Square, 1024×1024.',
  animal: 'The animal alone, whole, on a transparent background. Square, 1024×1024.'
};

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
  t = t.split('\n').filter(function (l) { return !/^@[a-z0-9_]+:/.test(l); }).join(' ');
  t = t.replace(/\*([^*]+)\*/g, '$1').replace(/\{[a-zA-Z]+\} and \{[a-zA-Z]+\}/g, 'two names').replace(/\{[a-zA-Z]+\}/g, 'a name').replace(/\s+/g, ' ').trim();
  var s = t.match(/[^.!?]+[.!?]+["”’]?/g) || [t], out = '';
  s.forEach(function (x, i) { x = x.trim(); if ((i === 0 || !/\byou(r|’re|'re|’ve)?\b/i.test(x)) && (out + ' ' + x).length < 260) out += (out ? ' ' : '') + x; });
  return (out || t.slice(0, 250)).replace(/[:,;—-]\s*$/, '.').trim();
}
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// seen where it is rather than on its own: the lie of the land, and what is part of the building
var PLACE = /^(windows?|skylights?|portholes?|stairway|skylight|ceiling|floor|floorboards|stairs?|staircase|stairhead|alcove|landing|view|sky|road|path|lane|track|street|ditch|verge|hedge|field|meadow|bank|shore|beach|sea|river|stream|pond|pool|marsh|fen|reeds|moor|hill|rocks?|cliff|cave|yard|garden|orchard|wood|woods|trees?|snow|ice|puddles?|mud|grass|moss|lichen|bracken|heather|ivy|platform|rails|bridge|arch|archway|tunnel|vault|rafters|beams|eaves|gutter|roof|roofs|chimney)$/i;
var files = JSON.parse(fs.readFileSync(D + 'img/index.json', 'utf8')).files || {};
var keys = Object.keys(files);
// a picture of it, or of it in one of its states (open, lit, _single …)
// (a framed picture or a photograph on the wall is shown by its painting, under pictures/)
function pictured(s, id) { var k = s + '/things/' + id; return !!files[k] || !!files[s + '/pictures/' + id] || keys.some(function (x) { return x.indexOf(k + '_') === 0; }); }
// or already asked for in the other lists (what can be carried is in WORLD.txt)
var ASKED = {};
['IMAGES.txt', 'WORLD.txt'].forEach(function (f) {
  var re = /^([a-z]+\/(?:[a-z]+\/)?[a-z0-9_-]+)\.png — /gm, t = fs.readFileSync(path.join(__dirname, f), 'utf8'), m;
  while ((m = re.exec(t))) ASKED[m[1]] = 1;
});

function missing(s) {
  var S = require(D + (s === 'ambry' ? 'keepers-story.js' : 'keepers-story-' + s + '.js'));
  var g = new E.Game(S, {}), W = g.world, st = g.state, rec = {}, order = [];
  if (!W) return { story: S, list: [] };
  var add = function (id, t, room) {
    if (rec[id] || /^w__/.test(id) || ASKED[s + '/things/' + id]) return;
    var th = W.thing(id), e = S.items[id] || (S.features || {})[id];
    if (!th && !e) return;
    var cls = th ? th.constructor.name : '';
    if (/^(Part|View|Substance|Door)$/.test(cls)) return;
    var nm = String((t && t.name) || (th && th.name) || (e && e.name) || id);
    var d = plain((th && th.o.desc) || (e && e.desc)), what = d ? looks(d) : (th ? cap(th.a) + (th.material.name ? ', of ' + th.material.name : '') + '.' : '');
    var shape = t ? t.shape : '', frame = cls === 'Creature' || (t && t.person) ? 'animal'
      : cls === 'Plant' || PLACE.test(nm.split(/\s+/).pop()) ? 'place' : 'thing';
    rec[id] = { id: id, name: nm, what: what, frame: frame, room: room, done: pictured(s, id) };
    order.push(id);
  };
  Object.keys(S.rooms).forEach(function (room) {
    st.p.A.room = room; st.p.A.seen[room] = 1;
    var a = g.around('A');
    if (!a) return;
    a.things.forEach(function (t) {
      if (t.shape === 'door') return;
      add(t.id, t, room);
      (t.kids || []).forEach(function (k) { add(k.id, k, room); });
    });
  });
  // what no room shows at the start: features that appear as the story goes on
  Object.keys(S.features || {}).forEach(function (id) { add(id, null, ''); });
  return { story: S, list: order.map(function (id) { return rec[id]; }) };
}

var argv = process.argv.slice(2), prompts = argv.indexOf('--prompts') >= 0, only = argv.filter(function (a) { return a.indexOf('--') !== 0; })[0];
var lines = [], out = [], n = 0, all = 0, per = [];
STORIES.forEach(function (st) {
  var id = st[0];
  if (only && id !== only) return;
  var m = missing(id), list = m.list, todo = list.filter(function (r) { return !r.done; }), done = list.filter(function (r) { return r.done; });
  if (!list.length) return;
  all += list.length; n += todo.length; per.push(id + ' ' + todo.length);
  lines.push('');
  lines.push('== ' + m.story.title + ' — ' + st[1]);
  var line = function (r) { return id + '/things/' + r.id + '.png — ' + r.name + (r.frame === 'thing' ? '' : ' (' + r.frame + ')') + ': ' + r.what; };
  todo.forEach(function (r) {
    lines.push(line(r));
    out.push(id + '/things/' + r.id + '.png\n' + STYLE + ' Setting: ' + st[1] + '. ' + FRAME[r.frame] + ' Subject: ' + r.name + '. ' + r.what);
  });
  if (done.length) { lines.push('-- painted already:'); done.forEach(function (r) { lines.push(line(r)); }); }
});
if (prompts) { process.stdout.write(out.join('\n\n') + '\n'); process.exit(0); }
var head = [
  'THE KEEPERS OF FORGOTTEN THINGS — WHAT THE ROOMS HOLD',
  n + ' images still to paint (' + per.join(', ') + '); ' + (all - n) + ' more listed below them are painted already',
  '',
  'Style for all of them: ' + STYLE.replace(/^A h/, 'a h').replace(/unless described/, 'unless its line asks for them'),
  'Every story keeps its own era and palette (under its heading).',
  '',
  '  Things   <story>/things/<id>.png   1024×1024, the object alone, seen a little from above, transparent background',
  '  (place)  the same file name: as it is seen in the room, a soft-edged vignette fading to transparent (windows, stairs)',
  '  (animal) the same file name: the animal alone, whole, transparent background',
  '',
  'Keep each file in its story’s folder, as named. tools/keepers-images/build.py puts them into the game.'
];
process.stdout.write(head.concat(lines).join('\n') + '\n');
