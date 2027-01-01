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
var E = require(D + 'keepers-engine.js'), sentences = require('./sentences.js');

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
  ['vanishing', 'a London variety theater on a wet Saturday night, November 1912; worn red plush and gilt, limelight and gaslight, brick and rain behind the scenes'],
  ['knell', 'one New Year’s Eve in three places and three years: an English fen parish in hard frost, 1893; a lighthouse rock in the rain, 1936; a drowned village on a gray North Sea island under the stars, 1974; black water, lamplight and old green bronze']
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
  var out = '';
  sentences(t).forEach(function (x, i) { if ((i === 0 || !/\byou(r|’re|'re|’ve)?\b/i.test(x)) && (out + ' ' + x).length < 260) out += (out ? ' ' : '') + x; });
  return (out || t.slice(0, 250)).replace(/[:,;—-]\s*$/, '.').trim();
}
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// nothing that could be painted by itself (a number on a pad, a gap, an empty nail, somebody who lies there in the
// painting of the room, a row that looks different each time, a dial as big as the picture): these keep a detail of the room's painting or
// the drawn icon, and aren't asked for
var NOT = {
  longquiet: ['body', 'w_captain_screw_holes', 'frontrow', 'w_spine_ceiling_lamps'],
  meridian: ['harborline', 'sheriff', 'casenail', 'w_gallery_bigdial'],
  // (the whole model is seen by leaning in on it: that has a painting of its own)
  nutshell: ['w_passage_chest_gap', 'model']
};
// what a picture of it should show, where the story tells it otherwise or leaves it to a puzzle ('(place) …' as above)
var CRADLE = 'One of the tall white steel cradles at the front of the hall: a rounded door of frosted glass with a green lamp over it, a small hand wheel, and a strip of gummed paper across the crack of the door. Through the frost, dimly, ';
var CARD = 'A plain white card with a few lines of small upright handwriting on it, ';
var PRINT = 'A black-and-white photograph the size of a playing card, with a white edge: ';
var SAY = {
  'ambry/south_names': '(place) Part of the sunny side of a huge oak’s trunk from close to, warm, ridged bark with twelve names cut into it, some old and stretched wide, some new: BEATRIX, JONAS, OTTO, NELL, TAMSIN, FITZ, HESTER, PELL, CLEMENTINE, SILAS, and low down, cut together, “IDA + WREN” with a small 9 beside it.',
  'ambry/north_names': '(place) Part of the shady side of a huge oak’s trunk from close to, dark bark half covered with moss, with seven names cut into it: ODILE, LARK, BRAM, MARGIT, ANSEL, one so grown over that nobody could read it, and “WREN”, by itself, in a child’s wobbly letters.',
  'linden/spyglass': 'An old brass telescope on a wooden tripod with brass fittings.',
  'aurelia/blackboard': 'A small blackboard in a wooden frame, chalked in a railwayman’s hand: “TONIGHT. 9.50 goods, Ashby. 11.05 AURELIA (last) — add saloon behind tender, 12 on for the mountain. 11.40 right away. 12.20 light engine, Corvane.”',
  'aurelia/signal_front': '(place) A night train standing on a long curve in the sleet, seen from the front end of a small mountain platform, along the outside of the bend: a lit arc of carriages, the far ones lost in the dark.',
  'aurelia/signal_end': '(place) A night train standing on a long curve in the sleet, seen from the back end of a small mountain platform, along the inside of the bend: lit carriages curving away toward the glow of the engine, too dim to count.',
  'aurelia/code_book': 'A thick old book in a dark red binding, fastened to a desk by a light chain and lying open: two pages of close columns, a short word in capitals at the head of every line, all too small to read.',
  'aurelia/morse_card': 'The last page of a thick old book in a dark red binding, on a light chain: a printed table of letters with dots and dashes beside them, too small to read.',
  'aurelia/sounder': 'A brass telegraph sounder on a wooden base, with a narrow paper tape creeping out from under it, a few dots and dashes on it.',
  'aurelia/signal_note': 'A sheet of squared railway paper with a note in pencil, in a square hand: “Gone down the line with the gang to clear the fallen rock in the cutting. Line blocked till five. Kettle’s on. — T.”',
  'deadair/w_shed_red_notice': 'A small tin sign in red on white, screwed to a piece of gray steel: “HIGH VOLTAGE. DO NOT.”, and under it, by hand, in square capitals, “I MEAN IT”.',
  'beacon/notices': 'Three printed notices in narrow dark frames on a whitewashed wall, each with a small crown at its head, “STANDING ORDERS FOR KEEPERS” in larger letters on the first, the rest too small to read.',
  'beacon/bunks': 'A curved wall of six built-in bunks in two rows, painted cream, with drawers under them and a gray or a sand-colored curtain across each; the curtain of one of the lowest is drawn back from a bed made up as tight as a drum.',
  'beacon/barometer': 'A round wall barometer in a dark wooden case with a brass ring at the top, “RAIN”, “CHANGE” and “FAIR” on its white dial, its needle low, well over toward the rain.',
  'beacon/visitors': 'A big visitors’ book lying open: a page of dates and signatures in ink, the last three of them in one and the same hand, all too small to read.',
  'beacon/w_gallery_field_notebook': 'A small, thick field notebook with a worn canvas cover, and a pencil on a string.',
  'numbers/chess': 'A wooden chessboard with a game half played on it, white the worse of it, and a scrap of paper tucked under the edge of the board.',
  'numbers/w_harbor_harbor_wall': '(place) What is left of an old harbor wall: a line of tumbled stones going out from the shingle into a gray bay, and then under it, and then gone.',
  'numbers/body': 'A big, heavy, gray-bearded man of fifty-two lying on his back on wet flagstones, seen from the side, as peaceful as a man asleep: eyes closed, his skin and his beard stained the color of tea by peat water, in a wet duffel coat with all four of its horn toggles done up, one hand closed. An old brown sail covers him to the waist. No wounds, no blood.',
  'likeness/railing': 'A piece of ornate iron railing with a brass handrail and round finials, wet with the cold of the night.',
  'likeness/pedestal': 'A square stone pedestal with a round brass plate on top of it, and on the plate, under a tall glass bell, a thick round lens the size of a saucer.',
  'likeness/sprocket2': '(animal) A wiry gray terrier with one ear up and one down, curled up on an old sack.',
  'ambry/ansel_bench': 'A thin old man laid out on his back on a long wooden bench among stacks of books, a patchwork quilt drawn up to his chest, his eyes closed: white hair, a white beard, half-moon spectacles, a green cardigan. He looks as peaceful as a reader who has fallen asleep at a good part. His old hat lies at his feet.',
  'ambry/ansel_body': 'A thin old man lying curled a little on his side on stone at the foot of a wooden stair, as if he had sat down to rest, his eyes closed and his face peaceful: white hair, a white beard, half-moon spectacles. His own brown coat is buttoned crookedly over a green cardigan, somebody has laid another coat over him, and his right hand is closed loosely around nothing. He has no hat.',
  'vigil/aubrey': 'A dead young man of twenty lying on his back on a plain trestle table, seen from the side, his eyes closed: thin, fair and careful-looking, his fair hair combed wet, in a good dark coat a little too old for him. His hands are folded on his breast, left over right, and across both palms, where they show, there are red stripes left by a rope.',
  'aurelia/w_guard_van_spare_plates': 'A long shallow wooden tray of spare railway plates, each standing upright in its own slot like a card in a file: small enamel plates of deep blue with cream-white letters, the narrow ones carriage letter boards with one big letter on each (A, B, D, E, F), the little oval ones door plates with a letter and a number (B2, D4, D7, E5). Most of them are clean and bright, two or three gray with old smoke and scratched around their screw holes. No crockery.',
  'deadair/view': '(place) Looking out and straight down over a low brick parapet, thick with snow, on the roof of a tall building at night: no city, no river, no bridges, no lights, nothing but snow falling into the dark as far down as the eye goes.',
  'linden/w_lobby_long_desk': 'A long, heavy oak hotel desk with a marble top and a brass rail along its front, and on it a round brass bell, an inkwell with a pen, a small lamp with a green shade, lit, and a big open register. Behind it stands a dark wooden board with many small keys on hooks. Nobody is standing at the desk, and nothing is written on the keys.',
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
  'longquiet/speaker': '(place) A round brass speaker grille with a riveted rim, let into a pale steel wall, and three small brass knobs in a row to the right of it. Only that piece of the wall, fading out round them.',
  'longquiet/glass': 'A long gilded casket on top of three worn steps, lying flat, with a domed lid of misted glass in gold bands. Across the edge of the lid is a seal of gold wax with a sun pressed in it, whole. A brass plate on its front, and a small white enamel one under that.',
  'longquiet/lwindow': '(place) A round window in a wide brass ring, frost growing in from the edge of the glass. Through it, a frozen apple tree, all white, and at the foot of a mast, in a wicker chair, a big old man with a cropped gray beard and a dark blue jacket (longquiet/people/osric.png), sitting quite still and white with frost, with the stars behind him.',
  'longquiet/w_lock_door_card': '(place) A piece of steel wall with old white painted capitals on it, “ONE DOOR AT A TIME” and under that “ONE PERSON AT A TIME”, and lower down, in chalk, “MIND THE BEANS”.',
  'longquiet/w_lock_labels': 'A small wooden plant label with “LEEK” on it, stuck in the end of a tin tray of green shoots, and behind it the next trays with theirs, all facing the same way.',
  'longquiet/mirrors': 'A round mirror as big as a tea tray on a thin brass stand, with a ring of brass sun rays round it, its glass white with frost, and half of a second one behind it.',
  'longquiet/w_garden_names_cut': '(place) The gnarled trunk of an old apple tree from close to, frost in its cracks, with names cut into the bark one under the other, the oldest ones grown wide and dark.',
  'longquiet/tree': '(place) An old gnarled apple tree in frozen grass, with every leaf still on it, and every leaf and twig white and glassy with frost.',
  'longquiet/panel': 'A small screen in a thick steel frame on a wall, furred with frost and hung with icicles, its glass full of gray snow, like a television without a picture.',
  'longquiet/rhyme': 'A blackboard with nine gold stars on it, joined by thin straight lines into the outline of a hanging ship’s lantern, with no spout and no handle: one star at the top; two side by side under it, for the shoulders; two a little lower and farther apart; two much lower and closer together; and two at the bottom, far apart, for the flat foot. A tenth star, very small, is in the middle of the lantern, with no line to it.',
  'longquiet/dustsquare': 'A wooden school shelf, empty and gray with dust, with one clean square in the dust, the size of a dinner plate.',
  'longquiet/boats': '(place) A great many small folded paper boats, hanging close together from a ceiling on white threads, each with a name and a number in pencil on its side.',
  'longquiet/w_school_small_desks': 'Two small wooden school desks with sloping lids, screwed to the floor one behind the other and carved all over.',
  'longquiet/w_school_teacher_table': 'A plain long wooden table, with a dent worn into the middle of its front edge by somebody leaning there.',
  'longquiet/w_school_school_ladder': 'The top of an iron ladder, coming up through a square opening in a wooden floor, with a brass rail round it.',
  'longquiet/w_school_weather_poster': 'An old school poster of a child standing under a rain cloud with its mouth open, and “WHAT IS WEATHER?” across the top.',
  'longquiet/w_school_boat_threads': 'White cotton threads hanging side by side, each with the same small knot in it and a paper boat on the end.',
  'longquiet/w_school_rail': 'A piece of brass ceiling rail with a kink in it, as if somebody had swung on it.',
  'longquiet/sums': '(place) The round side of a big green tank, with a sum on it in white chalk: “36 36 36”, under that “FEB 12: 59”, “FEB 13: 59”, “FEB 14: 59”, “FEB 15: 59”, and at the bottom, larger, “MAR 1: 59 COMPANY FOR SUPPER”.',
  'longquiet/meters': 'Six little round glass meters in a row on a green steel wall, in a frame of thin brass pipe, each with a silver disc in it and a small card under it. The card under the last one says “CAPTAIN”.',
  'longquiet/fanthirty': 'A fan as tall as a man in a round housing of bare, brightly polished steel, with a brass plate no bigger than a visiting card on its side.',
  'longquiet/w_air_moss_trays': '(place) Shallow trays of thick green moss, one behind the other, hanging on a chain between big green fans.',
  'longquiet/w_air_plant_ladder': 'The top of a steel ladder in a round hatch with a wooden rim, its top rung wrapped in foam rubber, and “OW” written on the ceiling beside it, over and over, in different hands.',
  'longquiet/viewer': 'A film viewer: a steel cabinet with a reel of film on top, a small lit window to look into, and a crank on its side.',
  'longquiet/tools': 'A dark green board in a wooden frame, with every tool on it hanging in its own white painted outline: wrenches, a hammer, pliers, a saw, screwdrivers. In the middle is one outline with nothing in it, in the shape of a leaf.',
  'longquiet/forge': 'A brick forge the size of a kitchen stove, with an iron hood over it and a neat bed of cold gray coals.',
  'longquiet/w_workshop_bench': 'A workbench made of very thick planks, with a vise at one end. Its top is all burns and saw cuts, except for one round clean place the size of a soup bowl.',
  'longquiet/w_workshop_rail': 'A piece of brass ceiling rail with a small brass stop on it, and oily finger marks all along it.',
  'longquiet/cut': 'A thread of small amber and green glass beads lying on dark red velvet, cut through with scissors: two loose ends, and a gap a hand wide between them.',
  'longquiet/plate': 'An engraved brass plate with a screw in each corner, on a front of dark red wood.',
  'longquiet/stool': 'A low round wooden stool on four short legs, and on the dusty floor in front of it two clean ovals, side by side, the size of a pair of small bare feet.',
  'longquiet/chimes': 'Eight silver chimes, plain tubes, hanging in a row from a short brass rail, the longest at one end and the shortest at the other.',
  'longquiet/w_core_hanging_threads': '(place) Threads of small amber and green glass beads, hanging as close together as rain, with a light running down them.',
  'longquiet/w_core_paper_labels': 'Three small paper labels with a line of handwriting on each, tied to the bottom ends of threads of amber and green glass beads.',
  'longquiet/w_core_first_thread': 'One thread of small amber and green glass beads on a brass hook of its own. The first bead is a little bigger than all the others, and clear as water, and a paper label hangs at the end.',
  'longquiet/w_core_case_glass': 'A corner of the brass frame of a long glass case, from close to: two plain bars meeting, with no keyhole in them and no handle.',
  'longquiet/w_core_rail': 'A piece of brass ceiling rail winding in and out between hanging threads of glass beads, worn bright in one place.',
  'longquiet/w_core_moth': '(animal) A small brown moth sitting on a green glass bead, with its wings flat.',
  'longquiet/w_bow_chart_chest': 'A low oak chest with a flat lid.',
  'longquiet/bwindow': '(place) A long window right across the front of a ship, in a thick riveted frame with frost round its edges, and outside it nothing but stars, quite still.',
  'longquiet/telebook': 'A thick brown leather logbook on a brass chain, lying open at a ruled page: columns of short notes in a great many different hands, and little faces drawn in the margin.',
  'longquiet/telescope': 'A brass telescope on a wooden tripod, as long as a grown person, its barrel polished bright by sleeves, pointing a little up.',
  'longquiet/charts': 'A sloping chart table with a rail along its lower edge. On it is a very old chart with “MORROW” in fine lettering in the middle, and a small drawing of a beach.',
  'longquiet/slot': 'A brass letter slot in an old steel door whose gray paint is coming off in flakes. It is dark inside.',
  'longquiet/w_bow_worn_chair': 'A brown leather armchair studded with brass nails, with the stuffing coming out of one arm and a dark patch worn on the headrest.',
  'longquiet/w_bow_bow_sill': 'A piece of a broad brass window sill, with two hollows worn into it side by side.',
  'longquiet/w_bow_nose_prints': '(place) The bottom edge of a big window with stars outside, a row of small round smudges along the glass, and a little card standing beside them.',
  'longquiet/w_bow_hand_switch': 'A brass wall switch with a lever, and a small engraved plate under it.',
  'longquiet/w_bow_gray_paint': '(place) Gray paint on an old steel door, a great many coats of it, flaking in one place so that you can see the layers.',
  'longquiet/w_bow_brass_buffer': 'The end of a brass ceiling rail, closed off with a small brass buffer like the one at the end of a toy railway, a hand’s breadth short of a gray steel wall.',
  'longquiet/capkey': 'A flat brass box let into the top of a wooden desk, with a keyhole in it, a brass key standing in the keyhole, and a small white enamel plate.',
  'longquiet/names': '(place) A pale cabin wall, written over from the floor to above head height with row under row of names in small even ink capitals, brown with age at the top and still black at the very bottom.',
  'longquiet/notebooks': 'A row of blue notebooks on a shelf, all alike, and one lying open in front of them, with three lines of its writing crossed out, each with one neat stroke.',
  'longquiet/desklamp': 'A desk lamp with a green glass shade on a brass foot, lit, and under it a small pad of paper with eleven short pencil strokes on it in a row.',
  'longquiet/twocups': 'Two white china cups with small blue flowers, on two saucers: one half full of tea, the other clean and empty, with its handle turned away from the first and a fine crack in its glaze.',
  'longquiet/w_captain_narrow_bed': 'A narrow wooden bed with a dark blue bedspread, made as tight as a drum, and a pillow without a dent in it.',
  'longquiet/w_captain_little_window': '(place) A small window as big as a tea tray, with rounded corners and a thick riveted frame, frost round its edges and nothing outside but stars.',
  'longquiet/w_captain_purple_rug': 'An oval knitted rug in several purples, with “CAPTIN” knitted into it in gold, running out of room at the edge.',
  'longquiet/gtable': 'A very long scrubbed wooden table. One end of it is gray with dust, and the other is worn smooth by elbows.',
  'longquiet/watchplace': 'The head of a long scrubbed wooden table: one empty wooden chair, and one full white cup in front of it that nobody has touched.',
  'longquiet/five': CRADLE + 'a small East Asian woman with a square face, scowling in her sleep (longquiet/people/bexley.png).',
  'longquiet/six': CRADLE + 'a tall thin Japanese woman lying exactly in the middle with her arms straight, like a pencil in a box (longquiet/people/imogen.png).',
  'longquiet/seven': CRADLE + 'a man with a dark ponytail, smiling in his sleep (longquiet/people/caspian.png).',
  'longquiet/eight': CRADLE + 'a broad, dark-skinned woman in a green head wrap, asleep, with earth under her fingernails (longquiet/people/lettie.png).',
  'longquiet/w_galley_odd_drawer': 'A kitchen drawer pulled open, full of string, corks, candle ends and keys that fit nothing.',
  'meridian/logbook': 'A big ruled logbook, lying open in the middle on a small shelf, with a pencil on a string.',
  'meridian/switchboard': 'A small wooden switchboard: a board with rows of sockets, four small lamps lit on it, and four brass plugs on red cloth cords.',
  'meridian/desk': 'A pad of paper for messages with nothing on it, a new pencil laid exactly beside it, and a round brass desk bell.',
  'meridian/telephone': 'A black desk telephone of the 1920s, its receiver on the hook.',
  'meridian/bellboard': 'A dark wooden case with a glass front in a brass frame, and forty little cream-colored flags on brass poles behind it, in four squares of ten. On the side of the case is the mouth of a brass speaking tube, with a whistle on a chain.',
  'meridian/keyrack': 'A dark wooden key rack with forty hooks in four rows and a brass key with a pear-shaped fob on nearly every one. The second and the third nail in the second row are empty, and there is a tuft of black fur on the key beside them.',
  // (the Hotel Meridian’s clocks are painted with an empty face: the game puts the hands on, at the story’s own time)
  'meridian/lobbyclock': 'A tall clock in a dark carved wooden case. Its round white face has twelve short black marks round the edge and is otherwise quite empty.',
  'meridian/photos': 'Forty small framed photographs in four rows of ten, all of the same view: a great white clock dial, an iron gallery, and a man in burgundy with a lantern, leaning on its rail.',
  'meridian/lostbox': 'An open wooden box with one white evening glove in it, a child’s boot, a set of false teeth and a tiny pair of spectacles.',
  'meridian/stool': 'A high wooden stool with a round red cushion, worn quite flat.',
  'meridian/w_lobby_chandelier': 'A great chandelier, tier under tier of cut glass, lit.',
  'meridian/w_lobby_compassrose': '(place) A big compass rose set into a floor of cream and brown tile, its northern point worn into a shallow dish.',
  'meridian/w_lobby_stairs': '(place) A wide hotel staircase going up, with a burgundy carpet and a carved dark banister.',
  'meridian/w_lobby_palm': 'A tall palm in a big brass pot.',
  'meridian/photo1910': 'A framed black-and-white photograph with “1910” on its mount: some sixty people in evening clothes, crowded together out in the snow by night, waving and shouting.',
  'meridian/w_lobby_doormat': 'A bristly brown doormat with “MERIDIAN” on it, worn thin in the middle.',
  'meridian/w_lobby_loosetile': 'One cream floor tile standing a little higher than the brown ones round it.',
  'meridian/w_lobby_postcards': 'A wire rack of picture postcards, all the same one: a big hotel with a clock tower on a hill, in snow that somebody has colored slightly pink.',
  'meridian/w_lobby_birdcage': 'A brass luggage cart with a high curved frame like a birdcage.',
  'meridian/w_lobby_abelscap': 'A burgundy uniform cap with a shiny black peak.',
  'meridian/w_lobby_lostteeth': 'A set of false upper teeth lying in a clean white handkerchief.',
  'meridian/w_lobby_tubewhistle': 'A small brass whistle, stuck into the mouth of a brass speaking tube.',
  'meridian/noon': '(animal) A black cat with one white paw, curled up asleep on an open hotel register.',
  'meridian/register': 'A hotel register as big and thick as a paving stone, lying open, with one line of writing at the top of an empty page.',
  'meridian/lever': 'A brass lever on a round brass plate with three notches in it, its handle worn thin on one side.',
  'meridian/keyhook': 'An empty brass hook on a burgundy wall.',
  'meridian/bench': 'A bench buttoned all over in burgundy velvet, on short brass legs.',
  'meridian/w_elevator_mirrors': 'A tall mirror in a brass frame, on the burgundy wall of an elevator.',
  'meridian/w_elevator_carlamp': 'A small ceiling lamp with a pink glass shade, lit.',
  'meridian/w_elevator_stringpencil': 'A short stub of pencil on a length of new white string.',
  'meridian/w_elevator_tissue': 'A sheet of white tissue paper, folded in neatly at both ends.',
  'meridian/w_elevator_plate': 'A small brass plate with “LOAD: SIX PERSONS” engraved on it, and one line of tiny scratched writing underneath.',
  'meridian/drawer': 'The wide top drawer of a dark wooden desk, shut, with a small brass lock in the middle of it.',
  'meridian/julius': 'An oil portrait in a heavy gilt frame: a stern old man with a white beard in a black suit, his hand on his vest, and across the vest a gold watch chain with a very small key on it.',
  'meridian/lettertray': 'A shallow letter tray with a few envelopes in it.',
  'meridian/w_office_leoniesdesk': 'A wide dark wooden desk with brass handles. Everything on it lies exactly parallel: a blotter, a pen, a ruler, a pad.',
  'meridian/w_office_desklamp': 'A brass desk lamp with a green glass shade, lit.',
  'meridian/contract': 'A contract of fourteen typed pages, pinned at the corner, with a fountain pen beside it. The line at the bottom is still empty.',
  'meridian/w_office_blotter': 'A green desk blotter with the same signature on it eleven times, backward, in blue ink.',
  'meridian/w_office_stove': 'A small black iron stove with an eagle cast on its door.',
  'meridian/w_office_safe': 'A small iron safe, standing open, with nothing in it but a duster.',
  'meridian/mutoscope': 'A penny peep-show machine: a round iron drum on a cast-iron foot, with a brass hood to look into and a crank on its side.',
  'meridian/fireplace': 'A pale marble fireplace with a good log fire burning in it, behind a brass fender.',
  'meridian/lislechair': 'A big wing chair in plum-colored velvet, with a flowered cushion in it and a ball of lilac wool on its arm.',
  'meridian/armchair': 'An old armchair in faded red flowered cloth, its seat sunk in the shape of somebody large.',
  'meridian/w_lounge_readinglamp': 'A tall brass floor lamp with a fringed lilac shade, lit.',
  'meridian/knitbag': 'A carpetbag with wooden handles, standing open, full of balls of lilac and red wool with two knitting needles stuck in them.',
  'meridian/w_lounge_armchairs': 'Three old armchairs, none like the others, turned toward each other as if they were talking.',
  'meridian/w_lounge_jigsaw': 'A jigsaw puzzle on a small card table, a picture of a big hotel with a clock tower, finished except for one hole in the middle of the clock.',
  'meridian/w_lounge_novels': 'A shelf crammed with old novels, a page turned down at the corner in one that lies open.',
  'meridian/w_lounge_gramophone': 'A gramophone with a big horn like a morning glory, and one record on it.',
  'meridian/w_lounge_pike': 'A stuffed pike on a varnished board, with an offended look on its face.',
  'meridian/bagwrench': 'A flowered carpetbag with wooden handles, standing open: a long black steel wrench lies in it between a ball of lilac wool and a ball of red, with a half-knitted sock pulled over its jaws.',
  'meridian/carafe': 'A crystal carafe full of red-brown sherry, and beside it an empty tumbler and a small steel jigger.',
  'meridian/barmirror': 'A very long mirror in a gilt frame, with two glass shelves of bottles in front of it.',
  'meridian/barstool': 'A tall bar stool with a round red velvet seat and a brass ring for the feet.',
  'meridian/w_bar_glasses': 'Rows of clean glasses standing upside down on a cloth, with lamplight in every one.',
  'meridian/w_bar_barlamp': 'A brass table lamp in the shape of a lady holding up the light, with a pleated cream shade.',
  'meridian/drawings': 'A roll of architect’s drawings, half unrolled: a bare modern building six floors high with rows of automobiles on every floor, and “THE MERIDIAN GARAGE” along the top.',
  'meridian/w_bar_barclock': 'A round brass wall clock, seen from straight in front. Its round white face has the numbers from 1 to 12 round the edge the wrong way round, as in a mirror, with the 3 at the left and the 9 at the right, and is otherwise quite empty.',
  'meridian/piano': 'An upright piano of dark wood, with a music book copied out by hand standing open on it.',
  'meridian/pedal': 'The two brass pedals of an upright piano from close to, the right-hand one worn bright.',
  'meridian/chairs': 'Six gilt chairs with burgundy seats, in a slight curve.',
  'meridian/w_ballroom_stage': '(place) A small stage a yard high, with a carved gilt arch over it and a row of footlights along its edge.',
  'meridian/w_ballroom_curtain': 'A heavy red velvet stage curtain, tied back, with a gold “M” in its corner.',
  'meridian/table': 'A long oval dinner table of polished dark wood with a burgundy runner, laid for seven, very exactly: seven flowered plates with a napkin folded into a swan on each, silver, one wineglass at every place, a bowl of white hydrangeas and holly, and a wooden ruler left lying on the runner. At the far end an eighth chair, with only a lit candle in front of it.',
  'meridian/w_ballroom_dinnerglasses': 'Seven glasses of seven different shapes at one place at a table, in order of size.',
  'meridian/w_ballroom_serviette': 'Seven white napkins folded into swans, one of them looking back over its shoulder.',
  'meridian/w_ballroom_gardenias': 'Four white gardenias floating in a glass bowl on top of a piano.',
  'meridian/w_ballroom_mirrorball': 'A ball covered with little squares of looking glass, gray with dust, on a chain.',
  'meridian/silver': 'A low chest with two drawers pulled out, lined with dark green felt. The shapes of a swan, a soup tureen, a shell and a great many knives, forks and spoons are pressed into the felt, and nearly all of them are empty. Two yellowed spoons are left.',
  'meridian/caddy': 'A dark blue tea caddy with a thin gold pattern, its lid on.',
  'meridian/w_pantry_icechest': 'An oak ice chest with brass corners, its lid up a little on blocks of sawn ice.',
  'meridian/w_pantry_pantrylamp': 'A green enamel lamp on a chain, lit.',
  'meridian/w_pantry_sink': 'A deep old sink cut from one block of gray stone.',
  'meridian/w_pantry_copperpans': 'Nineteen copper pans hanging from three brass rails, in order of size.',
  'meridian/w_pantry_jam': 'One jar of black cherry jam with a handwritten label, alone on a small shelf with a padlock on it.',
  'meridian/w_pantry_dryingcloths': 'Six linen cloths side by side over a brass rail, a flower and a day of the week stitched on each: “MONDAY”, “TUESDAY”, “WEDNESDAY”, “THURSDAY”, “FRIDAY” and “SUNDAY”. Only Sunday’s is as good as new.',
  'meridian/wagesbook': 'A thin black account book, lying open at two columns of figures and a few lines in a flourishing hand.',
  'meridian/telescope': 'A brass telescope on a swivel, on a tall brass foot, with a slot for a penny and snow on its barrel.',
  'meridian/balustrade': 'A piece of stone balustrade with a foot of snow on it, like icing.',
  'meridian/w_terrace_frontsteps': '(place) Five stone steps, half filled in again with fresh snow.',
  'meridian/w_terrace_lion': 'A stone lion up to its chin in snow, with a cap of snow on its head.',
  'meridian/w_terrace_snowman': 'A snowman in a round burgundy bellboy’s hat with a gold “M” on it, holding out one arm.',
  'meridian/w_terrace_sundial': 'A stone sundial with the snow brushed off it, and “I COUNT ONLY THE BRIGHT ONES” round its edge.',
  'meridian/closet': 'A tall linen closet, its slatted door open on shelves of folded white sheets.',
  'meridian/rope': 'A burgundy velvet rope between two brass posts, with a card hanging from it: “NO GUESTS”.',
  'meridian/w_corridor_walllamps': 'Two brass wall lamps with glass shades like tulips, one of them lit and the other dark.',
  'meridian/w_corridor_mainstairs': '(place) The top of a wide hotel staircase going down and round, with a burgundy carpet and a banister worn shiny.',
  'meridian/w_corridor_window': '(place) A tall window between burgundy curtains, with frost ferns growing in from the corners, and snow and the dark outside.',
  'meridian/w_corridor_brassnumbers': 'Twenty small dark doors in four rows, each with a brass number on it, “1” to “12” and “14” to “21”. Between “12” and “14” is the slatted door of a linen closet, with no number at all.',
  'meridian/diploma': 'A doctor’s diploma in a gilt frame: an engraved heading, a few lines of fine script with “1869” at the end of them, and a red wax seal.',
  'meridian/files': 'A wall of small dark wooden file drawers with brass knobs, one of them pulled out and full of cards.',
  'meridian/medicine': 'A small white enamel cabinet, chipped at the corners, with a red cross on its door and a brass key in the lock.',
  'meridian/skeleton': 'A teaching skeleton on a stand with wheels, wearing a gray homburg hat.',
  'meridian/w_surgery_couch': 'A narrow doctor’s couch in red leather, with a sheet of paper laid down the length of it.',
  'meridian/w_surgery_window': '(place) A sash window with snow on its sill, and outside, in the falling snow, a tall brick laundry chimney.',
  'meridian/w_surgery_eyechart': 'An eye chart on a red roller between two brass brackets, its rows of letters getting smaller: “E”, “A T”, “M O R E”, “S O U P”, “A N D”, “W O R R Y”, “L E S S”.',
  'meridian/w_surgery_doctorscales': 'An old doctor’s weighing machine: a black iron column with a platform to stand on, and a brass weight that slides along a beam.',
  'meridian/w_surgery_cobweb': '(animal) A small spider in the middle of the web it has made between two white ribs.',
  'meridian/canestand': 'A black ebony cane with a round knob and a silver collar, standing in a tall blue and white china stand.',
  'meridian/trunk': 'An old gray tin trunk, its lid up, full of brown furs, with a lady’s black hat with a veil and a pair of round dark glasses lying on top of them.',
  'meridian/kettle': 'A very small spirit kettle with a spout as thin as a pencil, and beside it a pot of yellow glue, a paper knife and a saucer of lavender.',
  'meridian/bed': 'A brass bed with a lilac bedspread, turned down at one corner and without a crease, and a thin railroad timetable lying on the pillow.',
  'meridian/sheetchair': 'An armchair under a white dust sheet that hangs down to the floor all round.',
  'meridian/w_room12_bedlamp': 'A small bedside lamp with a brass foot and a lilac shade, lit.',
  'meridian/w_room12_wornchair': 'A low lilac armchair with the insides of its arms worn thin, and its back like new.',
  'meridian/w_room12_carpetlilac': 'A round lilac rug with a pattern of flowers and a fringe.',
  'meridian/w_room12_window': '(place) A tall window of small panes between heavy purple curtains, tied back with gold cords, and outside it snow, and fir trees in the dark.',
  'meridian/w_room12_lilacpaper': 'A roll of old wallpaper with very small sprigs of lilac all over it, a yard of it unrolled.',
  'meridian/w_room12_silverframe': 'A photograph of a stern old lady in furs, in a silver frame, with a line of violet handwriting across the corner.',
  'meridian/w_room12_novelshelf': 'A small dark bookcase with forty old novels in it, all much alike, with a lilac ribbon hanging out of each of them.',
  'meridian/clockcase': 'A very tall case of dark wood with a narrow wooden door without any glass in it, shut, and a small brass keyhole.',
  'meridian/cabinet': 'A tall dark wooden cabinet with glass doors, and row on row of red logbooks in it, one for every year.',
  'meridian/toolboard': 'A dark wooden board with a brass cogwheel let into the top of it. Every tool hangs inside its own outline in white paint: an oil can, two screwdrivers, a hammer, a pair of pliers. One outline is empty: a long wrench, two feet of it.',
  'meridian/lamp': 'An old brass workbench lamp on a jointed arm, lit, with a rubber hose going up to it and no electric cord.',
  'meridian/dialback': '(place) The back of a great round clock dial of white glass, lit, its Roman numerals round the edge the wrong way round, and otherwise quite empty.',
  'meridian/wheel': 'The great wheel of a tower clock: brass, as tall as a man, with spokes and fine teeth.',
  'meridian/crate': '(place) A packing case in the narrow dark gap between a tall clock case and the wall.',
  'meridian/w_works_stairhead': '(place) The top of a narrow wooden stair with a carved post, turning down out of sight.',
  'meridian/cloth': 'A lamp on a workbench with a tea cloth hung over it, and a thread of white light all round the hem of the cloth.',
  'meridian/clothwait': 'A lamp on a workbench, wholly covered with a white tea cloth, and three round silver trays propped up round it.',
  'meridian/w_works_coathook': 'A brass coat hook screwed into a brick wall, with one burgundy thread caught on it.',
  'meridian/w_works_beam': 'A very thick old oak beam under a roof, with the bolt holes of a ship still in it.',
  'meridian/w_works_weights': 'Three long iron weights on chains, going down through a hole in a wooden floor.',
  'meridian/w_works_nest': 'A small nest of mud and straw glued up under a roof beam, empty.',
  'meridian/book1899': 'A red logbook with “1899” on its cover, lying open at a page of neat small handwriting.',
  'meridian/rail': '(place) One iron post of a gallery rail from close to, on a snowy iron grating. There is snow along the rail except for two worn places a man’s elbows apart, and the plate at the foot of the post has two thick bolts, painted over many times.',
  'meridian/w_gallery_grating': '(place) An iron grating underfoot, with snow in its corners and a long way down showing through it.',
  'meridian/w_gallery_owl': '(animal) A small brown owl, sitting with one eye open and warm light behind it.',
  'meridian/w_gallery_lanternhook': 'An iron hook in a stone wall, for hanging up a lantern.',
  'meridian/w_gallery_notches': 'A piece of the dark wooden rim of a great clock dial from close to, with a row of notches filed into it in bundles of five: twenty, a space, and nineteen.',
  'nutshell/envelope': 'A big cream envelope with a dark red seal.',
  'nutshell/figurebox': 'A flat wooden box lined with gray felt, seen from straight above, its lid off: two rows of hollows in the shape of tiny people, and beside the last of them a very small square one. Eight dolls lie in them on their backs: a heavy man with a gray mustache, a woman with red hair, a thin man in a suit that is too wide (people/everett.png), a barefoot woman in a white nightgown (people/philippa.png), a police chief with his hat in his hands (people/pike.png), a housekeeper with a ring of keys (people/nora.png), an old carpenter with a white beard (people/ezekiel.png) and a young man in spectacles with a stopwatch round his neck (people/jude.png). Three hollows are empty: one of a small woman with a bun, one of somebody in a coat, and one of a tall man.',
  'nutshell/study': 'A model of a pantry the size of a hatbox, open at the front: shelves of tiny jars, a stool, and one broken jam jar on the floor.',
  'nutshell/study_done': 'A model of a pantry the size of a hatbox, open at the front, with a broken jam jar on its floor and a very small doll of a boy sitting on top of the tall cupboard, his knees drawn up.',
  'nutshell/jars': 'Wooden shelves of glass jars with paper labels, full of small things: doorknobs, oak leaves, teaspoons, eggs, shirt buttons.',
  'nutshell/window': '(place) One big arched window of small panes, shut, the old paint cracked round its catch, and the lights of a mill town outside at night.',
  'nutshell/w_workshop_bench': 'A very long workbench, scarred like a school desk, with row on row of little drawers under it.',
  'nutshell/w_workshop_ladder_stair': '(place) A square hatch in a wooden floor, with the top of a steep ladder-stair coming up through it.',
  'nutshell/woodlabel': 'A small brass plate screwed to the edge of a table, with “LARKSPUR HOUSE, NOV. 1947” engraved on it and two lines of small print under that.',
  'nutshell/stove': 'A tall round black iron stove with a long stovepipe, cold, and beside it a brass coal bucket with nothing in it but dust.',
  'nutshell/thermo': 'A thermometer on a cream-colored plate, its glass tube bent like a U, with a small magnet hanging from it on a string.',
  'nutshell/gluepot': 'A small iron glue pot in a jacket of water, over a spirit burner that has burned dry. The brush is standing up stiff in the hard glue.',
  'nutshell/steps': 'Oak library steps with four treads and a handrail, lying on their side, a small caster on each foot.',
  'nutshell/chalk': 'The chalk outline of somebody small on a wooden floor, one arm stretched out ahead.',
  'nutshell/camera': 'A black movie camera with two round reels on top, on a wooden tripod, a small clockwork motor and a crank on its side.',
  'nutshell/pinboard': 'A cork board with papers pinned all over it: notes, a bill, a child’s drawing of a cat, and a telegram in the middle.',
  'nutshell/plans': 'A wide shallow drawer pulled open, with the plans of a house in it, drawn in ink, floor by floor.',
  'nutshell/undertable': '(place) Under a big worktable by lamplight: turned legs, and clean bare boards going back into the dark.',
  'nutshell/secondchair': 'A small red velvet armchair with a buttoned back and wooden arms.',
  'nutshell/rug': 'A small rag rug lying on bare boards.',
  'nutshell/card_warm': CARD + 'tucked under a thermometer.',
  'nutshell/card_glue': CARD + 'propped against a glue pot.',
  'nutshell/watch': 'A silver pocket watch propped open on a tiny wooden easel, seen from behind.',
  'nutshell/lightswitch': 'An old round china light switch with a brass lever.',
  'nutshell/classroom': '(place) Eleven young troopers in green uniforms on hard chairs in a ring round a lit model house, one with his mouth open, one writing.',
  'nutshell/matchbox': 'A model of a tall gray clapboard house, an inch long, standing on a thumbnail.',
  'nutshell/w_workshop_cord': 'A brown cloth-covered electric cord, neatly stapled along a baseboard.',
  'nutshell/w_workshop_hummer': 'A small black iron box screwed up under a table, with a thick cord going in at one end and a thin one coming out at the other.',
  'nutshell/w_workshop_bits': 'Furniture out of a model house on the palm of a hand: a chest with one drawer pulled out, a chair, and a pair of curtains on a rod.',
  'nutshell/w_workshop_little_cupboard': 'A cupboard out of a model pantry, two inches high, with its doors shut.',
  'nutshell/m_hall': 'One room out of a gray clapboard model house, open at the front, every small thing in it made by hand: a hall with a black and white tile floor, three tiny coats on pegs and a tall clock of cherry wood whose dial has no hands.',
  'nutshell/m_landing': 'One room out of a gray clapboard model house, open at the front, every small thing in it made by hand: a landing with a dark cherry rail, a whole piece broken out of the middle of it and the broken ends pointing out over the drop, and a staircase going down.',
  'nutshell/m_passage': 'One room out of a gray clapboard model house, open at the front, every small thing in it made by hand: a passage painted with larkspurs, a white door in the back wall, and in the wall on the right a second door, of red cherry wood, with a tiny brass lock.',
  'nutshell/m_blue': 'One room out of a gray clapboard model house, open at the front, every small thing in it made by hand: a blue bedroom, the bed made, a lamp to the left of the bed, and a very small gilt looking-glass on the wall.',
  'nutshell/m_ros': 'One room out of a gray clapboard model house, open at the front, every small thing in it made by hand: a room whose front is shut by two gray louvered shutters, with a line of lamplight round the edges of them.',
  'nutshell/m_dining': 'One room out of a gray clapboard model house, open at the front, every small thing in it made by hand: a dark red dining room, hemmed curtains, a long table with one place laid at the far end, two thin wax candles that have bowed right over the same way, and on the far wall a photograph of a woman and a man by a lake in a cherry frame.',
  'nutshell/m_garden': 'One room out of a gray clapboard model house, open at the front, every small thing in it made by hand: a garden room of glass, two pots of dead ferns, and one wicker chair seen from behind, looking out through the glass.',
  'nutshell/m_study': 'One room out of a gray clapboard model house, open at the front, every small thing in it made by hand: a dark green study, a desk with a lamp, walls of tiny ledgers, a hard sofa, and a portrait the size of a stamp.',
  'nutshell/m_kitchen': 'One room out of a gray clapboard model house, open at the front, every small thing in it made by hand: a yellow kitchen, an iron range, and a table with a pie on it and forty-eight tiny spoons.',
  'nutshell/m_cellar': 'One room out of a gray clapboard model house, open at the front, every small thing in it made by hand: a cellar with a bin of real coal, four jars of peaches on a shelf, a lit lantern, and a cot with its blanket turned down and a book on it.',
  'nutshell/m_shop': 'One room out of a gray clapboard model house, open at the front, every small thing in it made by hand: a workshop in a tower: a bench with a model of the house on it the size of a lump of sugar, a stove, a full coal scuttle, some steps; and on the floor, on her side, a white-haired doll in a purple dress and an apron.',
  'nutshell/eastwall': '(place) A long passage wall papered in larkspurs, with nothing on it: no picture, no hook, no door.',
  'nutshell/chest': 'A low wooden linen chest, its lid up on white sheets ironed into squares, with a sprig of something gray in every fold.',
  'nutshell/w_passage_lamp': 'An oil lamp with a glass chimney and a tin reflector behind it, on an iron wall bracket.',
  'nutshell/w_passage_runner': 'A long red runner with a border, worn down the middle.',
  'nutshell/w_passage_ladder_stair': '(place) A steep ladder-stair at the end of a passage, going up through a hatch in the ceiling, with a knotted rope for a handrail.',
  'nutshell/marks': 'A sum and a row of ticks in small pencil handwriting, low down on a white baseboard.',
  'nutshell/card_walls': CARD + 'tucked behind the bracket of a lamp.',
  'nutshell/w_passage_sprig': 'A sprig of lavender, long dead and gray.',
  'nutshell/w_passage_jar_moth': '(animal) A brown moth sitting under an upturned glass tumbler, a scrap of paper slid beneath it.',
  'nutshell/rail': 'A piece of a dark mahogany landing rail with turned balusters, three of them of paler, newer wood.',
  'nutshell/drop': '(place) Looking straight down over a landing rail, fourteen feet, to a hall floor of black and white tile, with the top of a tall clock right below.',
  'nutshell/colorwindow': '(place) A stained-glass window, dark with the night behind it: a woman in violet with a straw beehive in her hands.',
  'nutshell/w_landing_carpet': 'A red and blue carpet with a border of animals that might be camels, and a bald patch at one end.',
  'nutshell/w_landing_stairs': '(place) The top of a big staircase going down, thirteen stairs of dark polished wood, with a brass rod to each stair.',
  'nutshell/w_landing_sconce': 'A brass wall lamp, an oil lamp with a glass chimney in it, turned down very low.',
  'nutshell/card_rail': CARD + 'tucked under a mahogany handrail.',
  'nutshell/w_landing_newel': 'A thick mahogany newel post with a round knob the size of a grapefruit, worn bright.',
  'nutshell/w_landing_pew': 'A narrow old oak church pew with a seat cushion on it and two small cushions in the corner.',
  'nutshell/bluelamp': 'A heavy brass oil lamp with a tall glass chimney, lit, on a small round table.',
  'nutshell/ribbon': 'A long pink ribbon, tied in a good tight bow to the white iron rail at the foot of a bed, its other end trailing on the floor.',
  'nutshell/coalbox': 'A small brass coal box with a handle, empty, with a little coal dust on the floor in front of it.',
  'nutshell/powders': 'A pharmacist’s small box of sleeping powders, each folded in white paper, and beside it a saucer with one empty blue paper in it.',
  'nutshell/w_blueroom_bed': 'A white iron bed with a blue quilt, its covers thrown back.',
  'nutshell/w_blueroom_mirror': 'A mirror in a carved gilt frame, its glass spotted with age.',
  'nutshell/w_blueroom_window': '(place) A tall sash window between white curtains at night, with a brass catch in the middle and a second catch high above it.',
  'nutshell/w_blueroom_drapes': 'A pair of white cotton curtains, neatly darned in white.',
  'nutshell/card_blue': CARD + 'tucked into the gilt frame of a mirror.',
  'nutshell/w_blueroom_wedding': 'A framed wedding photograph: a young man in a suit a size too large (people/everett.png), looking at his bride as though she had come out of a hat, and the bride (people/philippa.png) laughing at something off to the left.',
  'nutshell/samplerframe': 'A plain wooden frame on a wall: white linen with a border of blue larkspurs and “R. T.” in a corner, the middle still empty, and the needle parked in the cloth.',
  'nutshell/trunk': 'An old dark trunk with wooden slats, its lid open, half packed with folded clothes, and two railroad tickets stuck in the lid.',
  'nutshell/dress': 'A plain green dress with long sleeves on a hanger, on the door of a wardrobe.',
  'nutshell/calendar': 'A tear-off wall calendar, yellow with age, at “Friday, October 14”.',
  'nutshell/rosdesk': 'A little wooden writing table with a green blotter and a pen on it, the corner of a sheet of paper showing under the blotter.',
  'nutshell/shutters': 'A pair of gray wooden shutters, nailed shut and painted over.',
  'nutshell/w_rosalind_bed': 'A brass bed with a green cover drawn up over the pillow, gray with dust, with a dent at its edge where somebody once sat.',
  'nutshell/w_rosalind_stocking': 'Six thin silver teaspoons in the toe of a stocking.',
  'nutshell/w_rosalind_orange': 'A dried-up old orange, brown and hard and no bigger than a walnut.',
  'nutshell/w_rosalind_shoes': 'A pair of dancing shoes with new soles, half wrapped in an old newspaper.',
  'nutshell/w_rosalind_larkspurs': 'A glass jar of dry brown larkspur stalks.',
  'nutshell/w_rosalind_brush': 'A silver-backed hairbrush lying face up, with three bright red hairs in it.',
  'nutshell/clock': 'A tall clock in a dark mahogany case with a crack down it, mended with a brass strap. Its dial has no hands.',
  'nutshell/coats': 'A row of damp winter coats on pegs, all turned the other way.',
  'nutshell/tray': 'A shallow brass tray of visiting cards, a few of them with a word or two in pencil.',
  'nutshell/umbrella': 'A tall china umbrella stand, white with blue flowers, with one black umbrella in it and a luggage tag on the handle.',
  'nutshell/w_hall_stairs': '(place) A steep dark staircase of thirteen stairs going up beside a hall, with turned balusters and a brass rod to each stair.',
  'nutshell/w_hall_hall_table': 'A small narrow hall table on thin legs, very shiny.',
  'nutshell/w_hall_chandelier': 'A plain brass hanging lamp with two arms, two bulbs and two white glass shades.',
  'nutshell/w_hall_mat': 'A coconut doormat lying upside down, its rough back showing.',
  'nutshell/w_hall_kitchen_light': 'A square pane of yellow glass in a white door, lit from behind.',
  'nutshell/strike': 'The striking train of a tall clock: small brass wheels, one of them with deep notches in its rim, a little lever and a hammer.',
  'nutshell/card_hall': CARD + 'inside the open case of a tall clock.',
  'nutshell/w_hall_tiles': 'Some black and white floor tiles, laid like a chessboard, with two black ones side by side.',
  'nutshell/w_hall_tray_pencil': 'A short stub of pencil on a string.',
  'nutshell/w_hall_galoshes': 'A pair of very small black galoshes, side by side.',
  'nutshell/w_hall_barometer': 'An old barometer in the shape of a banjo, its needle at “CHANGE”.',
  'nutshell/w_hall_case_strap': 'A brass strap screwed across a split in dark polished wood, the slots of its four screws all pointing the same way.',
  'nutshell/w_hall_tag': 'A brown luggage tag wired to the handle of an umbrella, with “THE umbrella” written on it.',
  'nutshell/w_hall_mail_basket': 'A wire basket with a folded newspaper in it, its headline “MISS THRALE, 68, IN FALL AT HOME”, and nine letters with black edges.',
  'nutshell/lookglass': 'A big looking-glass in a carved gilt frame.',
  'nutshell/place': 'One place laid at the end of a long white table: a plate, a glass turned upside down, a knife and fork and a folded napkin, all square to the edge.',
  'nutshell/curtains': 'A window with yellow damask curtains that cover only the lower half of it.',
  'nutshell/sideboard': 'A dark sideboard with a silver dish cover on it, a decanter of water and a small empty dish.',
  'nutshell/w_dining_candles': 'Two tall white candles in silver candlesticks, never lit, gone a little yellow.',
  'nutshell/w_dining_long_table': 'A very long dining table with thirteen dark chairs round it, under a white cloth with many small neat darns in it, and one place laid at the far end.',
  'nutshell/w_dining_chairs': 'A row of dark dining chairs with carved backs, standing in to a table under a white cloth.',
  'nutshell/w_dining_sideboard_lamp': 'A brass table lamp with a fringed yellow silk shade, lit.',
  'nutshell/w_dining_mantelpiece': 'A handsome white fireplace with a brass fender and three clean sticks laid in it. There is no fire.',
  'nutshell/card_dining': CARD + 'tucked under a silver cruet stand.',
  'nutshell/w_dining_nail': 'One big square old nail in a dark red wall.',
  'nutshell/w_dining_wainscot': 'A piece of a dining room wall: dark oak panels to the height of a chair back, and dark red damask paper above them.',
  'nutshell/w_dining_bell_pull': 'A red silk bell pull with a tassel.',
  'nutshell/portrait': 'An oil portrait in an old gilt frame: Harlan Thrale, a stern old banker with a gray mustache in a dark suit, a gold watch chain across his vest, as far as the waist.',
  'nutshell/needlepoint': '“THRIFT” in cross-stitch in a black frame, with a border of small brown bees.',
  'nutshell/hdesk': 'A huge dark wooden desk with a brass lamp with a green shade on it, and a green blotter with one corner standing up a little.',
  'nutshell/ledgers': 'Tall dark shelves full of red ledgers, with gold on their backs, not one missing.',
  'nutshell/sofa': 'A hard dark brown sofa, buttoned all over.',
  'nutshell/w_study_fireplace': 'A gray stone fireplace, cold, with three sticks laid crosswise in it on a sheet of newspaper.',
  'nutshell/w_study_rug': 'A plain brown carpet with a border and a worn place in it, two shoes wide.',
  'nutshell/w_study_sofa_gap': 'Three flat buttoned sofa cushions from close to, with a dark gap behind them.',
  'nutshell/card_study': CARD + 'tucked into the corner of a black picture frame.',
  'nutshell/w_study_mantel_clock': 'A black marble mantel clock with brass pillars, like a very small bank. Its white dial has no hands.',
  'nutshell/w_study_coin_dish': 'A saucer of sorted coins, and a slip of paper with “$1.14” on it.',
  'nutshell/w_study_adding_machine': 'An old black adding machine with eight rows of round keys and a crank, the key in the middle of each row worn.',
  'nutshell/w_study_inkstand': 'A dark wooden inkstand with a bottle of black ink, a nearly empty bottle of red, and two pens, all exactly level.',
  'nutshell/wicker': 'A wicker armchair with a green cushion, and a plaid blanket over one arm.',
  'nutshell/ferns': 'A clay pot with a dead brown fern in it.',
  'nutshell/w_garden_panes': '(place) From inside, the glass wall of a garden room at night: frost at the edges of the panes, black outside, and the room dimly mirrored in them.',
  'nutshell/w_garden_lamp': 'A small china table lamp with roses on it and a white shade, not lit.',
  'nutshell/w_garden_settee': 'A long wicker settee, seen from behind.',
  'nutshell/card_garden': CARD + 'stuck in the earth of a pot of dead ferns.',
  'nutshell/w_garden_bulbs': 'A wooden tray of tulip bulbs in sawdust, each in a compartment of its own, with a small handwritten label.',
  'nutshell/w_garden_bolt': 'A black iron door bolt, shining with oil.',
  'nutshell/telephone': 'An old wooden wall telephone with two brass bells and a mouthpiece, no dial, its receiver on the hook, and a little book hanging from it on a string.',
  'nutshell/keyring': 'An iron ring of old keys on a hook, a paper tag on every key, and one tag with only a question mark on it and no key.',
  'nutshell/spoons': 'Two rows of six silver spoons, laid out very exactly on a wooden table.',
  'nutshell/pie': 'An apple pie in a dish, with small slits cut in its crust. Nobody has touched it.',
  'nutshell/range': 'A big black iron kitchen range with a gray kettle on it and a red fire behind its bars.',
  'nutshell/w_kitchen_table': 'A scrubbed pine kitchen table with a drawer at the end.',
  'nutshell/w_kitchen_cellar_steps': '(place) An open wooden hatch, and steps going down under it to a light at the bottom.',
  'nutshell/kchair': 'A plain wooden kitchen chair, its seat worn to one side.',
  'nutshell/card_kitchen': CARD + 'tucked behind a green tea tin.',
  'nutshell/w_kitchen_draining_board': 'A stone sink with a small iron hand pump, and beside it a wooden draining board with grooves worn in it.',
  'nutshell/w_kitchen_apron_hook': 'An empty iron hook on the back of a green door.',
  'nutshell/w_kitchen_caddy': 'A green tin with “TEA” on it in large letters.',
  'nutshell/w_kitchen_kettle': 'A gray kettle with a little steam at its spout.',
  'nutshell/w_kitchen_coffee': 'A blue enamel coffeepot.',
  'nutshell/w_kitchen_garden_curtain': 'A small checked curtain, pulled back, on a white door with glass panes.',
  'nutshell/w_kitchen_window': '(place) A kitchen window over a stone sink, with one red geranium on its sill.',
  'nutshell/w_kitchen_geranium': 'A red geranium in flower, growing in an old lard can.',
  'nutshell/w_kitchen_bread_box': 'A white tin box with “BREAD” on it.',
  'nutshell/w_kitchen_cards': 'A packet of plain white cards tied up with string, gone soft at the corners.',
  'nutshell/w_kitchen_cat': '(animal) A large gray cat, asleep in the shape of a loaf.',
  'nutshell/w_kitchen_stove_glow': '(place) The fire in a black iron range, red behind the bars.',
  'nutshell/coalbin': 'A big wooden bin of coal, with a shovel stood against it.',
  'nutshell/cot': 'An iron cot with a dark red blanket, made up like a hospital bed, and an open book lying face down on it.',
  'nutshell/preserves': 'Shelves of glass jars of yellow peaches with handwritten labels, one of the jars empty with a coin in it.',
  'nutshell/w_cellar_steps': '(place) Wooden steps going up along a whitewashed cellar wall, with light falling down them.',
  'nutshell/w_cellar_red_bulb': 'A red bulb on a bracket over a dark wooden door, lit.',
  'nutshell/w_cellar_reading_lamp': 'A small oil lamp with a glass chimney on a little wooden table, turned down low.',
  'nutshell/w_cellar_paperbacks': 'A short shelf of worn schoolbooks, a paper marker sticking out of the fattest.',
  'nutshell/w_cellar_whitewash': '(place) The low dark beams of a cellar, gone round at the edges, with “J. O., MIND.” chalked on the lowest.',
  'nutshell/w_cellar_tally': 'Strokes in neat fives, drawn in coal on a whitewashed wall, with a box round the last two.',
  'nutshell/w_cellar_nickel': 'A clean empty glass jar with one nickel at the bottom.',
  'nutshell/w_cellar_suitcase': 'A brown suitcase with a strap around it, its labels all stuck on quite straight.',
  'nutshell/trays': 'Three developing trays in a row in red light, with a small handwritten card over each.',
  'nutshell/viewer': 'A small black film viewer with two reels, a crank, and a ground-glass screen the size of a playing card.',
  'nutshell/cans': 'A few round flat film cans with labels, the last one sealed with fresh black tape and marked “FOGGED”.',
  'nutshell/w_darkroom_red_lamp': 'A hanging lamp with a ruby glass, lit.',
  'nutshell/w_darkroom_bench': 'A bench covered in sheet zinc, with a chalk line across the middle of it.',
  'nutshell/card_dark': CARD + 'clipped to a line with a clothespin.',
  'nutshell/w_darkroom_cat_print': 'A black-and-white print of a large gray cat asleep on a dining table with its chin on a joint of mutton.',
  'nutshell/w_darkroom_timer': 'A big plain darkroom clock with a single hand.',
  'nutshell/w_darkroom_trooper_hats': 'A few black-and-white group photographs of young troopers in three rows, their hats on their knees.',
  'nutshell/w_darkroom_enlarger': 'A tall black photographic enlarger, bowed over its baseboard, with a flannel hood.',
  'nutshell/w_darkroom_cards_over': 'Three small white cards with upright handwriting on them, pinned up in a row.',
  'nutshell/w_darkroom_black_curtain': 'A heavy black curtain hanging inside a door.',
  'nutshell/w_darkroom_boxes': 'A sealed yellow box of photographic paper with “OPEN ONLY IN DARKNESS” on it.',
  'nutshell/longbox': 'A long plain box of new red cherry wood, dovetailed at the corners, lying on two sawhorses.',
  'nutshell/rafters': '(place) The rafters of a carpenter’s shop, with bed rails, table leaves and the runner off a sleigh laid across them.',
  'nutshell/gluebench': 'An old iron glue pot in its jacket of water, with a brush worn down to a thumb of bristle.',
  'nutshell/lathe': 'An old wooden lathe with a treadle, a dip worn in the treadle by one boot.',
  'nutshell/stall': 'An old horse stall, empty and swept, with a painted board over it: “DUCHESS”.',
  'nutshell/w_shop_stove': 'A small iron stove standing in a tray of sand, a red fire behind its door.',
  'nutshell/bellnail': 'A cheap little notebook with “BELL” on its cover, hanging from a nail by a loop of string.',
  'nutshell/w_shop_rocker': 'A rocking chair with no seat in it yet, a clamp on each arm, and a paper tag tied to it.',
  'nutshell/w_shop_clamp': 'A wooden drawer front held in a clamp, with a line of hard glue along its joint.',
  'nutshell/w_shop_stall_shelf': 'An old oak manger, its edge bitten all along.',
  'nutshell/w_shop_line_shirt': 'A clean white shirt on a hanger, a necktie rolled up in its pocket.',
  'nutshell/w_shop_table_leaf': 'A wooden bucket of water, full to the brim.',
  'nutshell/housefront': '(place) The front of a tall gray clapboard house at night: five windows across upstairs, the middle one of stained glass and the two on the right with their shutters closed, a tower room on top, and a porch with a red door.',
  'nutshell/beds': 'Flower beds of dead larkspur sticks, tied up in bundles.',
  'nutshell/chapel': '(place) A small white chapel down a hill at night, and next to it a plain hall with a red electric sign on it: “ODD”, a gap, and “FELLOWS”.',
  'nutshell/w_drive_porch': '(place) The porch of a gray house, with white posts and a flat roof, and a red front door.',
  'nutshell/w_drive_porch_lamp': 'A square iron porch lamp, lit.',
  'nutshell/pikecar': 'A black Ford police car of the 1940s with a star on its door, its windshield fogged up except for a wiped hole about the size of a face.',
  'nutshell/w_drive_stone_wall': 'A low dry stone wall ending in a gatepost with a scrape of black paint on it.',
  'nutshell/w_drive_scraper': 'An iron boot scraper in the shape of a dachshund, with mud on its back.',
  'nutshell/w_drive_mailbox': 'A tin mailbox on a post with “THRALE” on it, and a small card tacked under it: “AND OTHERS”.',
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
  'vanishing/seat_a13': 'One red plush theater seat with a gilt edge, folded down, and a small card on its arm that says “RESERVED”.',
  'vanishing/pit': '(place) The orchestra pit of an old theater: bentwood chairs, music stands, an upright piano and a drum behind a curved rail.',
  'vanishing/cherub': 'A fat white plaster cherub with wings, asleep on its arms on top of a gilt arch, with a chip out of the gilt garland at its elbow.',
  'vanishing/w_stalls_plush': 'A row of red plush theater seats, all of them tipped up, bald along the arms.',
  'vanishing/w_stalls_aisle_steps': 'Three shallow oak steps, with a row of empty screw holes along every edge, where a strip of brass has been taken off.',
  'vanishing/w_stalls_pit_piano': 'An upright piano with its front taken off, and the names of the notes on its keys in pencil.',
  'vanishing/w_stalls_kettledrum': 'A copper kettledrum with a green cloth over it.',
  'vanishing/grating': 'A square iron grating, lifted off a black hole in a wooden floor and leaning against a rail.',
  'vanishing/iron_front': 'The safety curtain of a theater, gray riveted steel with “SAFETY CURTAIN” on it, standing two inches off the stage with light coming through the gap.',
  'vanishing/w_stalls_gas_brackets': 'A brass gas bracket with a glass shade, its flame turned down to a blue bead.',
  'vanishing/w_stalls_round_windows': 'A pair of red swing doors, each with one round window in it.',
  'vanishing/w_stalls_pit_chairs': 'A row of bentwood chairs, one of them with a cushion embroidered “TROMBONE”.',
  'vanishing/weighing_machine': 'A tall penny weighing machine of dark green and gold cast iron, with a round dial as big as a dinner plate.',
  'vanishing/cloakroom': 'A cloakroom counter under an arch with a red curtain, and a row of numbered brass pegs behind it, all of them empty.',
  'vanishing/poster_frame': 'A tall gilt frame with a red theater bill behind the glass, a black silk hat over a bunch of marigolds, one corner of it come away from the older bills underneath.',
  'vanishing/lost_box': 'A basket of lost property: single gloves, two pairs of spectacles, a tin soldier, umbrellas and a set of false teeth, a paper tag on each.',
  'vanishing/program_table': 'A small table with two leaning stacks of theater programs, a biscuit tin for the money, and a cardboard box of little flip-books.',
  'vanishing/w_foyer_tiles': 'Black and white floor tiles with muddy footprints on them, all pointing the same way.',
  'vanishing/w_foyer_foyer_stairs': '(place) The stairs of a theater foyer with a red carpet and a dark carved banister, going up and round a corner.',
  'vanishing/w_foyer_bo_window': 'A box-office window with a small counter, its wooden shutter down.',
  'vanishing/marguerite_bag': 'A plain straw bag with a clasp, and a scarf over it.',
  'vanishing/w_foyer_rope_posts': 'Two brass posts with nothing between them.',
  'vanishing/w_foyer_fern': 'A dying fern in a brass pot.',
  'vanishing/w_foyer_doormat': 'A coconut mat with “MARIGOLD” woven into it, three of the letters worn away, so that it says “MAR GO”.',
  'vanishing/w_foyer_gas_globes': 'A brass hanging lamp with six white gas globes, two of them dark.',
  'vanishing/ticket_rack': 'A wooden board with brass pegs and bundles of ticket stubs on them in four colors: yellow, blue, pink and green.',
  'vanishing/letter_rack': 'A wooden rack of twelve pigeonholes full of letters, with a string tied across one of them.',
  'vanishing/railway_a': 'The end of a brass tube as thick as an arm, coming down a green wall to a bell mouth, with a cord hanging beside it.',
  'vanishing/stamp_clock': 'A small table clock of brass and wood with a lever on its side, for stamping the time on papers, and a sheet of figures under it.',
  'vanishing/w_box_office_stool': 'A tall wooden stool with a flat red cushion.',
  'vanishing/w_box_office_ticket_window': 'A ticket window from the inside: a wooden shutter, down, over a small counter worn bright.',
  'vanishing/w_box_office_cash_box': 'A black tin cash box with a slot in its lid.',
  'vanishing/w_box_office_tube_shelf': 'A very narrow wooden shelf under the brass mouth of a tube, worn into a hollow.',
  'vanishing/w_box_office_wall_cupboard': 'A small wall cupboard standing open, with another, smaller cupboard inside it.',
  'vanishing/w_box_office_gas_jet': 'A gas jet with a tin shade and a small brass tap.',
  'vanishing/till': 'An old brass cash register with its drawer open: copper, silver, and one bent shilling standing on edge in the wrong well.',
  'vanishing/buckets': 'Six red fire buckets on two short shelves, full to the brim of sawdust, a thread of smoke going up from the last.',
  'vanishing/bar_mirror': 'A long mirror in a gilt frame with “ALDWINKLE’S STOUT” painted across it in gold.',
  'vanishing/w_stalls_bar_zinc': 'A dark wooden bar with a zinc top, wiped in circles.',
  'vanishing/w_stalls_bar_brambles_card': 'An old photograph of six acrobats in tights, standing on one another’s shoulders in a triangle, all of them smiling but the one at the bottom.',
  'vanishing/w_stalls_bar_drying_glasses': 'Rows of tumblers upside down on a cloth, one of them with a gold rim.',
  'vanishing/w_stalls_bar_tables': 'A round marble table on iron legs, with the rings of glasses on it.',
  'vanishing/w_stalls_bar_chairs': 'Two bentwood chairs upside down on a small round table, their legs in the air.',
  'vanishing/w_stalls_bar_wallpaper': 'A piece of dark green wallpaper with a pattern of leaves, gone brown at the top.',
  'vanishing/w_stalls_bar_area_window': '(place) A low basement window with a brick wall and a drain outside it, and the feet of somebody going by in the rain.',
  'vanishing/w_stalls_bar_bar_gas': 'A gas bracket with a pink glass shade, turned down to a bead.',
  'vanishing/limelight': 'A limelight: a black iron lamp housing with a round lens on a tall tripod, a rubber hose going down from it.',
  'vanishing/chandelier': 'A great old chandelier of brass tiers and glass drops, not lit, gray with dust.',
  'vanishing/gallery_stairs': '(place) A steep stair with a worn red carpet going up into the dark, a chain across the bottom of it, and a board on the chain: “NOT THIS WAY”.',
  'vanishing/w_circle_circle_seats': 'A curved row of red plush theater seats.',
  'vanishing/w_circle_dust_sheets': 'A folded pile of white dust sheets.',
  'vanishing/w_circle_coin_holder': 'A brass clip on the back of a red theater seat, with a slot for a sixpence and no opera glasses in it.',
  'vanishing/w_circle_circle_gas': 'A brass gas bracket with a glass shade like a tulip, a face with a mustache scratched into the glass.',
  'vanishing/office_safe': 'A small green iron safe with thin gold lines on its door and a brass knob, shut.',
  'vanishing/rolltop': 'An old rolltop desk, its top up, with three leaning towers of bills on it.',
  'vanishing/photographs': 'Four old framed photographs that do not match, the people of a theater in two rows in each of them, squinting.',
  'vanishing/tube_office': 'A tall brass speaking tube standing against a wall, bent over at the top, with a whistle in its mouth.',
  'vanishing/w_office_cold_fire': 'A small fireplace with a few dead coals in its grate.',
  'vanishing/w_office_street_window': '(place) A tall window between red curtains with street lamps and rain outside, and “MANAGER” on the glass, backward.',
  'vanishing/w_office_manager_chair': 'A red leather armchair with a buttoned back, on casters, split along the front of the seat and mended with string.',
  'vanishing/w_office_hat_stand': 'A bamboo hat stand with one umbrella in it and no hat.',
  'vanishing/w_office_wall_paper': 'A piece of old wallpaper gone yellow-brown with smoke, still green in one corner.',
  'vanishing/w_office_framed_penny': 'One penny in a small black frame, under glass.',
  'vanishing/w_office_office_gas': 'A gas lamp with a white mantle and a glass globe, its tap on a chain.',
  'vanishing/cabinet': 'A tall black magic cabinet with two shut doors, a thin gold line round each, standing on four small casters.',
  'vanishing/w_stage_work_lamp': 'A naked gas flame in a wire cage at the top of a tall iron pole, with a tap halfway up it.',
  'vanishing/iron_back': 'A great wall of riveted gray steel plate, standing a hand’s breadth off a stage floor, with light under it.',
  'vanishing/drop': 'A painted stage cloth of orange marigolds the size of cartwheels, with a fringe along the bottom, hanging crooked.',
  'vanishing/w_stage_trapeze': 'Two ropes and a wooden trapeze bar, tied up out of the way with a bow.',
  'vanishing/w_stage_nickel_watch': 'A plain nickel watch hanging on a nail, light shining on its glass so that the hands can’t be made out.',
  'vanishing/w_stage_lucky_horseshoe': 'An old horseshoe nailed up over a doorway, rubbed bright by a great many hands.',
  'vanishing/cue_board': 'A wide brass cue board on a brick wall: seven small switches in a row, and a round glass jewel over each of them, red, amber, blue, white, violet and red, but for the third, which has an empty black socket.',
  'vanishing/w_prompt_sm_desk': 'A tall narrow desk of scrubbed wood for somebody who stands, with one drawer.',
  'vanishing/w_prompt_green_lamp': 'A brass lamp with a green glass shade, lit, with a small dark burn on the shade.',
  'vanishing/w_prompt_canvas_flat': 'The back of a stage flat: canvas on a wooden frame, with very small pencil notes on it.',
  'vanishing/phonograph': 'An old cylinder phonograph with a brass horn on a small wooden shelf, a wax cylinder on its spindle.',
  'vanishing/prompt_book': 'A thick book lying open, its pages full of firm pencil notes, one corner worn soft by a thumb.',
  'vanishing/basket': 'A wicker basket with a card with “41” on it, its cloth cover pulled back from folded silk hats, a stuffed dove, paper flowers and three canes.',
  'vanishing/gas_table': 'A brass gas table: four taps in a row on their pipes, and a round pressure dial at one end.',
  'vanishing/tube_prompt': 'A brass speaking tube coming up out of the floor and bent over at the top, with a plug in its mouth on a short chain.',
  'vanishing/workbox': 'A flat tin box with a bird on its lid, open: needles, a thimble, three cards of green silk, and a small folded piece of linen.',
  'vanishing/hamper': 'A big wicker hamper with buckled leather straps, a row of air holes and a small brass plate.',
  'vanishing/paint_frame': 'Pots of whitewash and glue on a stone floor, a sack, and six long brushes standing in a bucket of gray water.',
  'vanishing/w_dock_palace': 'A tall piece of painted scenery: a palace with columns and rows of windows.',
  'vanishing/w_dock_two_woods': 'Two tall pieces of painted scenery side by side, the same dark wood on both, with a small owl on one of them.',
  'vanishing/w_dock_moon_garden': 'A tall piece of painted scenery: a garden with a white balustrade and roses by night, the moon hanging in front of a tree.',
  'vanishing/w_dock_throne': 'A gilt stage throne with a carved lion on one arm and what looks like a poodle on the other, its seat mended with a rough plank.',
  'vanishing/w_dock_paint_shelf': 'A plank on brackets with jam jars of dry color on it: blue, pink, and a great many browns.',
  'vanishing/w_dock_cold_draft': '(place) An old brick wall, whitewashed so many times that the corners have gone round.',
  'vanishing/winch': 'A big iron winch with a drum of rope, a hand wheel, and brass gears half under a green iron cover.',
  'vanishing/pin_rail': 'A long rail with ropes made off round its pins in neat figure eights, and small words in blue chalk under each of them.',
  'vanishing/sandbag': 'A canvas sandbag on a short rope, mended twice along its seam.',
  'vanishing/w_fly_floor_roof_vent': 'A square iron vent in a slate roof, seen from below, with a rope hanging from it and a little rain coming in.',
  'vanishing/trunk': 'A big brown leather trunk with brass corners, “ZEPHYRIN” on it in gold, and a heavy brass padlock.',
  'vanishing/wig_block': 'A black silk hat on a wooden head, with a hat brush laid beside it exactly square.',
  'vanishing/greasepaint': 'Sticks of greasepaint in paper wrappers on a small tray, one of them dark and worn down to a stub, one pale and nearly new.',
  'vanishing/w_dressing_room_bulb_mirror': 'A big square mirror in a gilt frame with light bulbs all round it. Four of them are dead: two at the top and one at each side.',
  'vanishing/w_dressing_room_room_stairs': '(place) A narrow stair between brick walls behind an open pink door, with a dark banister and one gas lamp.',
  'vanishing/w_dressing_room_court_window': '(place) A tall sash window between red curtains by night, rain on the glass, and a wedge of folded paper stuck in it.',
  'vanishing/w_dressing_room_star_chair': 'A round stool with a red padded seat and turned legs with gold paint on them.',
  'vanishing/w_dressing_room_basin': 'A china basin with roses painted in the bottom of it, and a dripping tap with a sponge hung under it on a string.',
  'vanishing/w_dressing_room_bouquet': 'A big bunch of white chrysanthemums in paper, with a small card.',
  'vanishing/door_book': 'A thick brown signing-in book on a chain.',
  'vanishing/key_board': 'A wooden board with seven nails in a row: old iron keys on four of them, and three empty.',
  'vanishing/parcel_shelf': 'A narrow wooden shelf on a brick wall under the mouth of a big brass tube, with a brown paper parcel on it and a small brass lever beside it.',
  'vanishing/stove': 'A small round iron stove with a sooty kettle on it and a red glow in its window.',
  'vanishing/w_stage_door_basket_chair': 'A green plush armchair, sunk into the shape of one person.',
  'vanishing/w_stage_door_plum_cards': 'A picture postcard of a long seaside pier, colored by hand and not quite inside the lines.',
  'vanishing/w_stage_door_cubbyhole': '(place) A doorkeeper’s tiny room, seen through its hatch: a green armchair, a stove, and a board with keys on it.',
  'vanishing/w_stage_door_flat_cap': 'An old checked flat cap.',
  'vanishing/w_stage_door_string_pencil': 'A very short stub of pencil on a long string.',
  'vanishing/lift': 'A square wooden platform hanging on a rope between two tall guide rails, under a shut trapdoor.',
  'vanishing/weight_bar': 'An iron cage stacked with flat round brass weights, hanging on a rope, with “182” chalked on it.',
  'vanishing/brake': 'A long iron lever on an iron foot, its grip worn pale.',
  'vanishing/weight_box': 'An open oak box lined with green baize, with eight slots of different sizes in it and a brass weight in every one but one.',
  'vanishing/trolley': 'A flat wooden trolley with a handle, on four iron wheels.',
  'vanishing/w_trap_room_pulley': 'A grooved iron wheel under a wooden beam, with a hemp rope going over it.',
  'vanishing/passage': '(place) The foot of an iron shutter across a low brick passage, with a dark gap under it and something small and white on the stones beyond.',
  'vanishing/seat_lift': 'An iron screw as thick as a leg, going up into a square hole in a ceiling, with a long-handled crank on it.',
  'vanishing/w_trap_room_oak_posts': 'Two very thick square oak posts holding up a floor.',
  'vanishing/w_trap_room_bramble_bar': 'A trapeze hung on a post by its ropes, “THE BRAMBLES” burned into the bar, and “NOT A CLOTHES RAIL” chalked on the post.',
  'vanishing/w_trap_room_straw_mattress': 'An old straw mattress stood on end, with a dent in the middle of it.',
  'vanishing/w_trap_room_fire_tap': 'A brass fire tap on a brick wall, its wheel painted red.',
  'vanishing/crate': 'A long pale wooden crate with “SEALED AQUARIUM” stenciled on it, and a brass letter lock with four wheels through its hasp.',
  'vanishing/tool_wall': 'A board with tools on it, saws, chisels, a mallet, a square and pliers, each in front of its own shape in white paint. Two shapes are empty: a short crowbar, and a long bent handle with “A13” beside it in blue chalk.',
  'vanishing/drawings': 'A thick bundle of beautiful old drawings of stage machines, pinned up one over the other, the oldest as brown as tea.',
  'vanishing/mirror_panel': 'A tall narrow sheet of half-silvered glass, standing on edge in a padded rack.',
  'vanishing/w_workshop_oak_bench': 'A long heavy oak bench with a vise at each end.',
  'vanishing/w_workshop_cellar_stairs': '(place) A cellar stair with a handrail going up under a brick arch, with light at the top.',
  'vanishing/w_workshop_cole_chair': 'A plain wooden chair, very well made.',
  'vanishing/w_workshop_wall_clock': 'A small plain clock hanging on a board between a saw and a spokeshave, its own shape in white paint behind it, light shining on its glass so that the hands can’t be made out.',
  'vanishing/w_workshop_dust_cloth': 'A gray canvas cloth, half pulled off a pale wooden crate.',
  'vanishing/label': 'A paper carrier’s label with “HULL PARAGON. TO BE CALLED FOR. SUNDAY GOODS.” on it in heavy pencil, on a loop of green silk with a neat knot.'
};
// a picture came for these, but of something else than the room and the story show: asked for once more
var AGAIN = ['longquiet/speaker', 'longquiet/glass', 'longquiet/lwindow', 'longquiet/w_lock_labels', 'longquiet/mirrors',
  'longquiet/w_garden_names_cut', 'longquiet/meters', 'longquiet/sums', 'longquiet/w_school_teacher_table',
  'longquiet/w_school_boat_threads', 'longquiet/stool', 'longquiet/w_core_hanging_threads',
  'longquiet/tree', 'longquiet/watchplace', 'ambry/ansel_bench', 'ambry/ansel_body', 'vigil/aubrey',
  'aurelia/w_guard_van_spare_plates', 'deadair/view', 'linden/w_lobby_long_desk'];
// seen where it is rather than on its own: the lie of the land, and what is part of the building
var PLACE = /^(windows?|skylights?|portholes?|stairway|skylight|ceiling|floor|floorboards|stairs?|staircase|stairhead|alcove|landing|view|sky|road|path|lane|track|street|ditch|verge|hedge|field|meadow|bank|shore|beach|sea|river|stream|pond|pool|marsh|fen|reeds|moor|hill|rocks?|cliff|cave|yard|garden|orchard|wood|woods|trees?|snow|ice|puddles?|mud|grass|moss|lichen|bracken|heather|ivy|platform|rails|bridge|arch|archway|tunnel|vault|rafters|beams|eaves|gutter|roof|roofs|chimney)$/i;
var files = JSON.parse(fs.readFileSync(D + 'img/index.json', 'utf8')).files || {};
var keys = Object.keys(files);
// a picture of it, or of it in one of its states (open, lit, _single …)
// (a framed picture or a photograph on the wall is shown by its painting, under pictures/)
// (what is called aubrey_letter is no state of aubrey, but a thing by itself)
function pictured(s, id, S) {
  var k = s + '/things/' + id, own = function (x) { var y = x.slice(s.length + 8); return ASKED[x] || S.items[y] || (S.features || {})[y]; };
  return !!files[k] || !!files[s + '/pictures/' + id] || keys.some(function (x) { return x.indexOf(k + '_') === 0 && !own(x); });
}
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
    if (say) { var fr = /^\((place|animal)\) /.exec(say); frame = fr ? fr[1] : 'thing'; what = say.replace(/^\((?:place|animal)\) /, ''); SAID[s + '/' + id] = 1; }
    rec[id] = { id: id, name: nm, what: what, frame: frame, room: room, done: pictured(s, id, S) };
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
  Object.keys(S.features || {}).forEach(function (id) { add(id, null, [].concat(S.features[id].room || '')[0]); });
  return { story: S, list: order.map(function (id) { return rec[id]; }) };
}
// the same things by room, under the painting that shows them (where they can be tapped in it: spots/<story>.json),
// so that they are painted the way they look there: [[heading, things]]
function byRoom(s, S, list) {
  var spots = {}, out = [], at = {};
  try { spots = JSON.parse(fs.readFileSync(path.join(__dirname, 'spots', s + '.json'), 'utf8')); } catch (e) { /* none marked yet */ }
  var shows = function (scene, id) { return !!(spots[scene] && spots[scene].things && spots[scene].things[id]); };
  var put = function (h, r) { if (!at[h]) { at[h] = []; out.push([h, at[h]]); } at[h].push(r); };
  Object.keys(S.rooms).concat('').forEach(function (room) {
    var mine = list.filter(function (r) { return S.rooms[r.room] ? r.room === room : !room; }), rest = [], any = false;
    mine.forEach(function (r) {
      var sc = !room ? '' : shows(room, r.id) ? room : Object.keys(spots).filter(function (k) { return k.indexOf(room + '-') === 0 && shows(k, r.id); })[0];
      if (sc) { any = true; put('-- ' + s + '/scenes/' + sc + '.png shows these:', r); } else rest.push(r);
    });
    rest.forEach(function (r) { put(!room ? '-- anywhere:' : any ? '-- the same room (' + room + '.png), but not to be seen in that painting:' : '-- ' + s + '/scenes/' + room + '.png is the room of these, but doesn’t show them:', r); });
  });
  return out;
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
  var line = function (r) {
    var tags = [r.frame === 'thing' ? '' : r.frame, !r.done && AGAIN.indexOf(id + '/' + r.id) >= 0 ? 'again' : ''].filter(Boolean);
    return id + '/things/' + r.id + '.png — ' + r.name + (tags.length ? ' (' + tags.join(', ') + ')' : '') + ': ' + r.what;
  };
  byRoom(id, m.story, todo).forEach(function (g) { lines.push(g[0]); g[1].forEach(function (r) { lines.push(line(r)); }); });
  todo.forEach(function (r) {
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
  '  (again)  there is a picture under this name already, but it shows something else',
  '',
  'Under each room’s painting is what it shows: those things are painted the way they look there.',
  '',
  'Keep each file in its story’s folder, as named. tools/keepers-images/build.py puts them into the game.'
];
process.stdout.write(head.concat(lines).join('\n') + '\n');
