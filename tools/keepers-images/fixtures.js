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

// nothing that could be painted by itself (a number on a pad, a gap, an empty nail, somebody who lies there in the
// painting of the room): these keep the drawn icon, and aren't asked for
var NOT = {
  longquiet: ['body', 'w_captain_screw_holes'],
  meridian: ['harborline', 'sheriff', 'casenail'],
  nutshell: ['w_passage_chest_gap']
};
// what a picture of it should show, where the story tells it otherwise or leaves it to a puzzle ('(place) …' as above)
var CRADLE = 'A long cradle on wheels with a glass lid white with frost, a green lamp at its foot and a strip of gummed paper across the lid; through the frost, dimly, ';
var ROOM = 'One room of a model house, open at the front and as big as a shoebox: ', PRINT = 'A black-and-white photograph the size of a playing card, with a white edge: ';
var SAY = {
  'ambry/blackboard': 'A small blackboard with “FOUND IN BOOKS — ASK” chalked on it.',
  'ambry/w_tower_base_match_stub': 'The burnt stub of a wooden match, lying on stone.',
  'ambry/w_balloon_loft_stilts': '(place) A wooden loft standing on tall stilts of tarred timber.',
  'linden/lockers': 'A bank of dented steel baggage lockers with numbers on their doors, one of them with a combination lock.',
  'linden/street_signs': 'Tin street signs on one iron post, pointing five different ways, with snow along their tops.',
  'linden/word_lock': 'A heavy brass lock on a chain, with a row of letter rings where the keyhole would be.',
  'linden/punch': 'A conductor’s steel ticket punch with long handles.',
  'linden/cables': 'A hopeless tangle of black rubber cables, with a plug or two hanging out of it.',
  'linden/carts': 'Big wicker laundry carts on wheels, heaped with sheets and standing in each other’s way.',
  'linden/chalk_ring': '(place) Capital letters chalked in a ring on an old painted door.',
  'linden/laundry_chalk': '(place) A few quick signs in chalk on a whitewashed wall, beside a yard door.',
  'linden/w_boathouse_gap_in_planks': '(place) A gap where two planks have rotted out of a boathouse wall, with the frozen river and its far bank showing through.',
  'beacon/slate': 'A writing slate in a wooden frame, with a stub of slate pencil on a string.',
  'likeness/valves': 'A run of fat steam pipes with a row of brass valve wheels on it.',
  'longquiet/glock': 'A child’s glockenspiel, steel bars on a small wooden frame, with a number chalked on each bar and two little beaters.',
  'longquiet/five': CRADLE + 'a small square face, scowling in its sleep.',
  'longquiet/six': CRADLE + 'a woman lying exactly in the middle with her arms straight, like a pencil in a box.',
  'longquiet/seven': CRADLE + 'a man smiling in his sleep.',
  'longquiet/eight': CRADLE + 'a sleeping woman with earth under her fingernails.',
  'longquiet/cut': 'A hanging thread of small amber glass beads, cut through with scissors: two loose ends, and a gap a hand wide between them.',
  'longquiet/w_galley_odd_drawer': 'A kitchen drawer pulled open, full of string, corks, candle ends and keys that fit nothing.',
  'meridian/logbook': 'A big ruled logbook, open in the middle.',
  'meridian/clockcase': 'A tall oak case with a little glass door, and the brass works of a tower clock behind the glass.',
  'meridian/cabinet': 'An oak cabinet with row on row of old logbooks in it, one for every year.',
  'meridian/lamp': 'A strong brass workbench lamp.',
  'meridian/wheel': 'The great wheel of a tower clock: brass, as tall as a man, with spokes and fine teeth.',
  'meridian/crate': '(place) A packing case in the narrow dark gap between a tall clock case and the wall.',
  'meridian/rail': '(place) An iron gallery rail with snow along the top, and the night behind it.',
  'meridian/w_gallery_grating': '(place) An iron grating underfoot, with snow in its corners and a long way down showing through it.',
  'meridian/w_elevator_mirrors': 'A tall mirror in a brass frame, on the burgundy wall of an elevator.',
  'meridian/w_surgery_eyechart': 'An eye chart on a roller, its letters getting smaller row by row.',
  'nutshell/envelope': 'A big cream envelope with a dark red seal.',
  'nutshell/figurebox': 'A flat wooden box lined with gray felt, open: a whole household of tiny dolls lying on their backs, each in a hollow of its own, and one hollow empty.',
  'nutshell/coats': 'Six damp winter coats on a row of pegs, all looking the other way.',
  'nutshell/telephone': 'A wooden wall telephone, with a little book hanging from it on a string.',
  'nutshell/rafters': '(place) The rafters of a carpenter’s shop, with bed rails, table leaves and the runner off a sleigh laid across them.',
  'nutshell/plans': 'A wide shallow drawer pulled open, with the plans of a house in it, drawn in ink, floor by floor.',
  'nutshell/undertable': '(place) Under a big worktable by lamplight: turned legs, and clean bare boards going back into the dark.',
  'nutshell/lightswitch': 'An old round china light switch with a brass lever.',
  'nutshell/matchbox': 'A model of a tall gray clapboard house, an inch long, standing on a thumbnail.',
  'nutshell/kchair': 'A plain wooden kitchen chair, its seat worn to one side.',
  'nutshell/shutters': 'A pair of gray wooden shutters, nailed shut and painted over.',
  'nutshell/strike': 'The striking train of a tall clock: small brass wheels, one of them with deep notches in its rim, a little lever and a hammer.',
  'nutshell/classroom': '(place) Eleven young troopers in green uniforms on hard chairs in a ring round a lit model house, one with his mouth open, one writing.',
  'nutshell/w_workshop_little_cupboard': 'A cupboard out of a model pantry, two inches high, with its doors shut.',
  'nutshell/w_passage_sprig': 'A sprig of lavender, long dead and gray.',
  'nutshell/w_kitchen_stove_glow': '(place) The fire in a black iron range, red behind the bars.',
  'nutshell/eastwall': '(place) A long passage wall papered in larkspurs, with nothing on it: no picture, no hook, no door.',
  'nutshell/drop': '(place) Looking straight down over a landing rail, fourteen feet, to a hall floor of black and white tile.',
  'nutshell/m_hall': ROOM + 'a hall with black and white tile, coats on pegs, and a tall clock as long as a finger.',
  'nutshell/m_landing': ROOM + 'a landing with thirteen stairs going down from it and a gap broken in its rail.',
  'nutshell/m_passage': ROOM + 'a passage painted with larkspurs, every single one, and two doors in it.',
  'nutshell/m_blue': ROOM + 'a blue bedroom with a bed, a lamp, and a looking-glass no bigger than a thumbnail.',
  'nutshell/m_ros': 'One room of a model house with its front fixed shut: two gray shutters, and a line of light round the edge of them.',
  'nutshell/m_dining': ROOM + 'a red dining room, a long table with one place laid, and two wax candles that have bent over.',
  'nutshell/m_garden': ROOM + 'a glass garden room with a wicker chair in it, and dead ferns.',
  'nutshell/m_study': ROOM + 'a green study, ledgers up to the ceiling, a hard sofa three inches long, and a portrait of a banker the size of a stamp.',
  'nutshell/m_kitchen': ROOM + 'a yellow kitchen, a black range, spoons in rows on the table, and a pie with steam cut in it.',
  'nutshell/m_cellar': ROOM + 'a cellar with real coal in it, crushed, and a cot with a blanket turned down and a book.',
  'nutshell/m_shop': ROOM + 'a workshop with a bench, a stove and some steps, and on the floor, on her side, a little doll of a white-haired woman, laid down carefully.',
  'nutshell/ph_workshop': PRINT + 'the workshop of a model house.',
  'nutshell/ph_passage': PRINT + 'a passage of a model house, papered in larkspurs.',
  'nutshell/ph_landing': PRINT + 'the landing of a model house.',
  'nutshell/ph_blue': PRINT + 'a bedroom of a model house.',
  'nutshell/ph_hall': PRINT + 'the hall of a model house, with its tall clock.',
  'nutshell/ph_dining': PRINT + 'the dining room of a model house.',
  'nutshell/ph_study': PRINT + 'the study of a model house, all ledgers.',
  'nutshell/ph_garden': PRINT + 'the glass garden room of a model house.',
  'nutshell/ph_kitchen': PRINT + 'the kitchen of a model house.',
  'nutshell/ph_cellar': PRINT + 'the cellar of a model house, with its coal bin.',
  'vanishing/poster_frame': 'A tall poster frame with a bill for a variety theater behind the glass, one corner of it come away from the older bills underneath.',
  'vanishing/cue_board': 'A wooden cue board: seven switches in a row, a colored glass jewel over each of them but the third, and wires hanging out below.',
  'vanishing/w_dock_cold_draft': '(place) An old brick wall, whitewashed so many times that the corners have gone round.'
};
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

var SAID = {};
function missing(s) {
  var S = require(D + (s === 'ambry' ? 'keepers-story.js' : 'keepers-story-' + s + '.js'));
  var g = new E.Game(S, {}), W = g.world, st = g.state, rec = {}, order = [];
  if (!W) return { story: S, list: [] };
  var add = function (id, t, room) {
    if (rec[id] || /^w__/.test(id) || ASKED[s + '/things/' + id] || (NOT[s] || []).indexOf(id) >= 0) return;
    var th = W.thing(id), e = S.items[id] || (S.features || {})[id];
    if (!th && !e) return;
    var cls = th ? th.constructor.name : '';
    if (/^(Part|View|Substance|Door)$/.test(cls)) return;
    var nm = String((t && t.name) || (th && th.name) || (e && e.name) || id);
    var d = plain((th && th.o.desc) || (e && e.desc)), what = d ? looks(d) : (th ? cap(th.a) + (th.material.name ? ', of ' + th.material.name : '') + '.' : '');
    var shape = t ? t.shape : '', frame = cls === 'Creature' || (t && t.person) ? 'animal'
      : cls === 'Plant' || PLACE.test(nm.split(/\s+/).pop()) ? 'place' : 'thing';
    var say = SAY[s + '/' + id];
    if (say) { frame = /^\(place\) /.test(say) ? 'place' : 'thing'; what = say.replace(/^\(place\) /, ''); SAID[s + '/' + id] = 1; }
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
Object.keys(SAY).forEach(function (k) { if (!SAID[k] && (!only || k.indexOf(only + '/') === 0)) process.stderr.write('fixtures.js: no such thing any more, or listed elsewhere: ' + k + '\n'); });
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
