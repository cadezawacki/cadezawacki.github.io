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
var E = require(D + 'keepers-engine.js'), sentences = require('./sentences.js'), LENT = require('./borrowed.js');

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
  ['vanishing', 'a London variety theater on a wet Saturday night, November 1912; worn red plush and gilt, limelight and gaslight, brick and rain behind the scenes'],
  ['knell', 'one New Year’s Eve in three places and three years: an English fen parish in hard frost, 1893; a lighthouse rock in the rain, 1936; a drowned village on a gray North Sea island under the stars, 1974; black water, lamplight and old green bronze']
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
  var out = '';
  sentences(t).forEach(function (x, i) { if ((i === 0 || !/\byou(r|’re|'re|’ve)?\b/i.test(x)) && (out + ' ' + x).length < 260) out += (out ? ' ' : '') + x; });
  return (out || t.slice(0, 250)).replace(/[:,;—-]\s*$/, '.').trim();
}
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// where the game’s own words tell more of the story than of what is to be seen: what to paint, in so many words
var SAY = {
  'longquiet/w_bow_postcard': 'A picture postcard: a wide, sunny beach that an artist made up, with a calm green sea, a striped umbrella and a few odd, feathery trees, and “GREETINGS FROM MORROW” in big, cheerful letters across the sky.',
  'longquiet/w_cabin_class_photo': 'A class photograph: thirty children in rows, all of them making faces, the third from the left in the front row with a finger in each corner of its mouth, and “CLASS TWO, 2280” in white along the bottom.',
  'longquiet/w_school_weather_poster': 'An old school poster, “WHAT IS WEATHER?” across the top, and under it a child standing beneath a rain cloud with its mouth open.',
  'meridian/w_elevator_shelf': 'A very small wall shelf with a gilt edge, on two brackets, just big enough for one book, with nothing on it.',
  'meridian/w_gallery_icicles': 'A row of icicles hanging from the bottom edge of a big dark iron Roman VI, like the teeth of a comb.',
  'meridian/w_lobby_ink': 'A glass inkwell full of blue-black ink, and a pen fastened to it by a thin chain.',
  'meridian/w_lobby_letterscales': 'Small brass scales for weighing letters, with a flat pan on top and a few little weights beside it.',
  'meridian/w_lobby_mybag': 'A small, worn brown overnight bag with two leather handles, buckled shut.',
  'meridian/w_lobby_sandwich': 'A cheese sandwich on white bread, with a slice of pickle sliding out of it.',
  'meridian/w_lobby_saucer': 'A white saucer, licked clean, with small print around its rim: “PROPERTY OF THE HOTEL MERIDIAN. NOT FOR CATS.”',
  'meridian/w_lounge_courier': 'A folded newspaper with “THE CORLISS COURIER” across the top, the rest of the print too small to read.',
  'meridian/w_lounge_jigsaw': 'A jigsaw puzzle seen from straight above: a grand hotel with a clock tower on a hill in the snow at night, all of it done but for one piece, which is missing from the middle of the clock.',
  'meridian/w_lounge_logs': 'A wicker basket of split apple logs.',
  'meridian/w_office_calendar': 'A coal merchant’s wall calendar: a picture of a coal cart in the snow over one month, “DECEMBER 1929”, the 1st on a Sunday, every day crossed off in red pencil but the last, Tuesday the 31st.',
  'meridian/w_office_inkbottle': 'A square glass bottle of black ink with a cork in it.',
  'meridian/w_pantry_cheese': 'The heel of a very good cheese under a glass bell, with a small card leaning against it: “FOR THE CLERK, IF THIN.”',
  'meridian/w_pantry_polish': 'A small round tin of pink silver polish, open and nearly empty, with a stained gray rag.',
  'meridian/w_pantry_pudding': 'A round plum pudding as black as a hat, in a cream-colored cloth that has been untied and lies open around it.',
  'meridian/w_room12_silverframe': 'A sepia photograph of an old lady in furs, her chin up, looking at the camera as if it had asked her for money, and across one corner, in violet ink, “To Lisle. A. Penhallow.”',
  'meridian/w_room12_soap': 'A cake of soap in its pale violet paper, with “PENHALLOW’S VIOLET” on it.',
  'meridian/w_room12_timetable': 'A folded railroad timetable with “WINTER SERVICE” across the top and columns of times under it, too small to read, one of its folds much softer than the others.',
  'meridian/w_surgery_blackbag': 'A worn black doctor’s bag with “P.S.” on it in gold, and next to that a scratched-out place where other letters used to be.',
  'meridian/w_surgery_mints': 'Striped peppermint humbugs in a glass apothecary’s jar with a stopper and a small old label.',
  'meridian/w_terrace_champagne': 'A bottle of champagne, gold foil at its neck, with a paper collar that says “1911. RESERVED FOR SOMETHING.”',
  'meridian/w_works_spares': 'A wooden cigar box, open, full of small brass gear teeth, all the same, with “TEETH” on a label.',
  'nutshell/w_blueroom_coffee': 'A blue and white cup of black coffee on its saucer, gone cold.',
  'nutshell/w_blueroom_novel': 'A library book, closed, “THE SLEEPER IN THE LIGHTHOUSE” on its cover, with a hairpin marking a page near the end.',
  'nutshell/w_blueroom_postcard': 'A picture postcard in pale colors: a white harbor with a white domed church over it, under a sky that is still light, and “HELSINKI” along the bottom.',
  'nutshell/w_blueroom_shoebox': 'A shoebox with a pink ribbon tied around it in a very good bow, and “PLACES” written on its lid.',
  'nutshell/w_blueroom_wedding': 'A black-and-white wedding photograph, 1941: a tall, thin, sandy-haired young man in a suit cut for somebody wider, looking at his small, dark, curly-haired bride as if she had come out of a hat, while she laughs at something to the left.',
  'nutshell/w_cellar_sled': 'A child’s old wooden sled with iron runners and a rope, “COMET” painted across it in red, and under that a line of small letters in another color, too small to read.',
  'nutshell/w_cellar_winter_coat': 'An enormous dark overcoat, big enough for two men, on a wooden hanger hooked over a pipe.',
  'nutshell/w_darkroom_cat_print': 'A black-and-white photograph: a large gray cat asleep on the end of a long dining table set for fourteen, with its chin on a joint of mutton.',
  'nutshell/w_darkroom_class_picture': 'A black-and-white class photograph, 1941: rows of men in coats and ties, all of them looking at the camera but one, at the end of the back row, thin as a rake, in an overcoat with a button missing, who is looking off to the side at a very small woman of about sixty, no more than a blur at the edge of the picture.',
  'nutshell/w_darkroom_dish_thermometer': 'A floating glass thermometer of the kind that is meant for milk, with a round weighted bulb.',
  'nutshell/w_darkroom_trooper_hats': 'A row of black-and-white class photographs, hanging from a line by wooden clothespins: in each of them three rows of young state troopers with their hats on their knees, and one at the end of a row who is looking off to the side.',
  'nutshell/w_dining_mint_dish': 'A small cut-glass dish for peppermints, empty but for one last mint and a little sugar dust.',
  'nutshell/w_dining_tea': 'A cup of very strong tea, as dark as mahogany, in a blue and white cup and saucer.',
  'nutshell/w_drive_old_student': 'A picture postcard, picture side up: a red brick courthouse with a white cupola, among elm trees.',
  'nutshell/w_garden_crossword': 'A crossword on a piece of newspaper, every square of it filled in with pencil in two hands, one round and one small and upright, all too small to read.',
  'nutshell/w_garden_thread': 'A round bronze sundial, gone green, with “I COUNT ONLY THE BRIGHT HOURS” around its rim and a small white card leaning against it.',
  'nutshell/w_hall_penny': 'A worn old brown Indian-head cent, “1906” under the head.',
  'nutshell/w_kitchen_calendar': 'A feed store’s wall calendar: a big picture of a pig over one month, “NOVEMBER 1947”, the 1st on a Saturday, with tiny notes in pencil in some of the squares, too small to read.',
  'nutshell/w_kitchen_cups': 'Blue and white cups hanging by their handles from a row of hooks along a wooden shelf, with one hook empty.',
  'nutshell/w_kitchen_doughnuts': 'Four plain doughnuts in a clean white napkin.',
  'nutshell/w_kitchen_mint_jar': 'A glass jar of red and white peppermint sticks.',
  'nutshell/w_landing_camel': 'A heavy brass camel the size of a cat, standing, for holding a door open.',
  'nutshell/w_landing_candlesticks': 'A row of tin chamber candlesticks on a narrow shelf, each with a loop for a finger and a stump of white candle.',
  'nutshell/w_landing_plant_stand': 'A tall wicker plant stand with nothing on it but the round mark of a pot.',
  'nutshell/w_passage_button_hook': 'A steel buttonhook with a loop of white tape through the end of its handle.',
  'nutshell/w_passage_loose_paper': 'A curl of old wallpaper, blue larkspurs printed on one side and bare brown on the other, with dry paste flaking off it.',
  'nutshell/w_passage_pillow_sentry': 'A gray wool blanket, folded into a square.',
  'nutshell/w_passage_tax_book': 'A thick, dull gray library book, “PRINCIPLES OF MUNICIPAL TAXATION” on its cover, with a small card on a silk string marking a page near the front.',
  'nutshell/w_rosalind_cold_lamp': 'A little brass oil lamp, unlit and gray with dust, its glass chimney black with soot at the top, its bowl dry.',
  'nutshell/w_rosalind_cork': 'A champagne cork with a silver dime pushed into a slit in its top.',
  'nutshell/w_rosalind_grammar': 'A worn little schoolbook with “FRENCH GRAMMAR” on its cloth cover.',
  'nutshell/w_rosalind_paper_sheet': 'Half a sheet of cream writing paper with a short list on it in ink, in a quick hand too small to read.',
  'nutshell/w_rosalind_straw_hat': 'A wide straw hat with a green band around it.',
  'nutshell/w_shop_birdhouse': 'A wooden birdhouse a foot high, made like a tall gray clapboard house with a square tower, a round hole in the tower and a perch under it.',
  'nutshell/w_shop_flat_pencil': 'A flat red carpenter’s pencil, sharpened with a chisel.',
  'nutshell/w_study_atlas': 'A big old atlas lying open at a map of Finland, with small pencil marks around the edge of the page.',
  'nutshell/w_study_chessboard': 'A small wooden chessboard with a game half played on it, and a slip of paper under its edge.',
  'nutshell/w_study_coffee': 'A full blue and white cup of black coffee, stone cold, with a brown ring in its saucer.',
  'nutshell/w_study_guest_glass': 'A magnifying glass with a brass rim and a short black handle, on a long black ribbon.',
  'nutshell/w_study_hotel_spoon': 'A silver teaspoon with “PROPERTY OF THE HOTEL PALMERSTON, BOSTON” engraved in small capitals along its handle.',
  'nutshell/w_study_wastebasket': 'A wire wastebasket, half full of crumpled balls of white letter paper.',
  'nutshell/w_workshop_cat_drawing': 'A child’s drawing on a sheet of white paper: a cat in orange crayon with a great deal of tail and five legs, and “LOUISA” in wobbly capitals in the corner.',
  'nutshell/w_workshop_half_marble': 'Half of a small glass marble with a twist of green in it, split clean through the middle.',
  'nutshell/w_workshop_red_pencil': 'A red pencil, worn down to half its length and sharpened with a knife to a long and very fine point.',
  'nutshell/w_workshop_various': 'A glass jar with a cork in it and “VARIOUS” on a small label, full of odds and ends: a hinge, a bead, a button, a bent wire, a scrap of blue ribbon.',
  'vanishing/w_box_office_ledger': 'A tall, narrow green ledger with worn corners and “RETURNS” on its cover.',
  'vanishing/w_box_office_pencil': 'A short purple copying pencil.',
  'vanishing/w_box_office_sponge': 'A damp yellow sponge in a small glass dish, for wetting stamps.',
  'vanishing/w_circle_lost_card': 'A playing card, the seven of hearts, with a crease across one corner.',
  'vanishing/w_dock_dove_seed': 'A brown paper bag of corn and millet, its top rolled open, with “ARTISTES ONLY” on it.',
  'vanishing/w_dock_moon_garden': 'A painted theater backcloth of a garden by moonlight, with a balustrade and climbing roses, and the full moon painted, by mistake, in front of a tree.',
  'vanishing/w_dock_palace': 'A painted theater backcloth of the front of a palace with eleven tall lit windows, the light and the shadows falling from a different side at every one of them.',
  'vanishing/w_dock_two_woods': 'Two painted theater cloths side by side, of one and the same wood, tree for tree, with a small owl on a branch in only one of them.',
  'vanishing/w_dressing_room_hair_oil': 'A big glass bottle of golden hair oil with a stopper.',
  'vanishing/w_dressing_room_pastilles': 'A small, flat tin with its lid open and six dark purple pastilles in it.',
  'vanishing/w_dressing_room_song_sheet': 'The cover of an old song sheet, “THE MILLER’S DAUGHTER” in curly letters over the photograph of a young man with a great deal of hair.',
  'vanishing/w_dressing_room_wall_cabinet': 'A little white medicine cabinet, made to hang on a wall, with a gold “Z” on its door.',
  'vanishing/w_fly_floor_cut_names': 'Part of a thick wooden post with a great many names cut into it by different knives, one over the other.',
  'vanishing/w_fly_floor_old_boots': 'A pair of old black boots with the toes cut out of them.',
  'vanishing/w_fly_floor_turnip_watch': 'A big steel pocket watch on a nail, with a dent in its case and no glass, its hands at four minutes past three: the short one just past the III, the long one just short of the I.',
  'vanishing/w_foyer_evening_paper': 'An evening newspaper, folded and a little damp, the print too small to read.',
  'vanishing/w_foyer_first_program': 'An old theater program printed on cream silk, “MARIGOLD” across the top and “GRAND OPENING, 1890” under it, the rest too small to read, with a faint thumbprint near one corner.',
  'vanishing/w_foyer_oranges': 'A small basket with a clean white cloth and a few oranges left in it.',
  'vanishing/w_foyer_showcard': 'A white show card lettered by hand, “SEE HIM VANISH IN YOUR OWN HOME. 1d.”, with a small photograph of a tall black cabinet pinned to it, and along the bottom, in smaller letters, “NO MONEY BACK IF HE DOES NOT”.',
  'vanishing/w_foyer_spectacles': 'A pair of steel spectacles with very thick lenses, and a little tag on a string: “FOUND, ROW G, WHITSUN”.',
  'vanishing/w_foyer_stamps': 'A sheet of green halfpenny stamps with four torn off one corner.',
  'vanishing/w_foyer_strip_bill': 'A long, narrow printed theater bill, “THE AERIAL BRAMBLES. SIX OF THEM. NO NET.”, with “NO SENSE” under it in pencil.',
  'vanishing/w_foyer_tin_soldier': 'A small tin soldier in a red coat, both hands held as if around a rifle, and no rifle.',
  'vanishing/w_office_desk_pencil': 'A long red pencil, hardly used, with a blunt point.',
  'vanishing/w_office_framed_penny': 'One old penny under glass in a black frame, with a small card under it: “THE FIRST PENNY TAKEN AT THE MARIGOLD”.',
  'vanishing/w_office_old_paper': 'An old newspaper folded open at the small advertisements, one of them ringed in pencil, all of it too small to read.',
  'vanishing/w_prompt_button_jar': 'A glass jar full of loose buttons, shirt, boot, pearl and brass ones, with one glass eye among them.',
  'vanishing/w_prompt_canes': 'Three conjurer’s canes lying side by side, thin and black with white tips, two silk handkerchiefs, one red and one yellow, spilling out of the middle one.',
  'vanishing/w_prompt_hard_pencil': 'A pencil on a loop of white tape, sharpened with a knife to a long point.',
  'vanishing/w_stage_broom': 'A wide, soft broom of pale straw with a long wooden handle, lying on its side.',
  'vanishing/w_stage_door_caddy': 'A square tin tea caddy with a faded picture printed on its sides: soldiers, flags and a cheering crowd.',
  'vanishing/w_stage_door_carpet_bag': 'An old carpet bag with two leather handles and a pattern of faded roses, shut.',
  'vanishing/w_stage_door_plum_cards': 'A picture postcard, hand-colored in a hurry: a long seaside pier with a pavilion at its end, the blue of the sea running over its lines, and “LLANDUDNO” in one corner.',
  'vanishing/w_stage_iron_dog': 'A big iron staple as long as a hand, both its ends bent down into sharp points, of the kind that holds two timbers together. (It is only called a dog.)',
  'vanishing/w_stage_resin_box': 'A shallow, square wooden box, like a tray, of crushed amber resin with the print of a shoe in it.',
  'vanishing/w_stalls_bar_bar_matches': 'A box of matches in a small brass stand, with a short end of cut chain hanging from it.',
  'vanishing/w_stalls_bar_brambles_card': 'A sepia photograph of six acrobats in tights, standing on each other’s shoulders in a triangle, three, two and one, everybody smiling but the one in the middle at the bottom.',
  'vanishing/w_stalls_bar_menu': 'A printed card: “Stout 3d. Bitter 2d. Port 4d. Sandwich, ham, 3d. Sandwich, other, 2d.”',
  'vanishing/w_stalls_bar_port': 'A dark, dusty bottle of port, corked, with an old label.',
  'vanishing/w_stalls_bar_tray': 'A tin tray with round corners, a portrait of a bearded king in his crown printed on it, and the wet ring of a glass exactly over his face.',
  'vanishing/w_stalls_cornet': 'A brass cornet with a dent in its bell.',
  'vanishing/w_stalls_fire_notice': 'A white enamel sign with red letters: “NO NAKED FLAME”.',
  'vanishing/w_stalls_postcard': 'A picture postcard of the Albert Memorial in London, picture side up.',
  'vanishing/w_trap_room_besom': 'A birch broom standing upside down on its handle, its twigs in the air.',
  'vanishing/w_trap_room_candlestick': 'An inch of white candle, unlit, in a chipped blue enamel candlestick with a loop for a finger.',
  'vanishing/w_workshop_chalk_box': 'A small wooden box with a dozen sticks of blue chalk lying in sawdust.',
  'vanishing/w_workshop_cheese_sandwich': 'A cheese sandwich, the cheese cut to exactly the size of the bread.',
  'vanishing/w_workshop_jemmy': 'A short steel crowbar, one end of it bent over and split into a claw.',
  'vanishing/w_workshop_loupe': 'A watchmaker’s eyeglass: a short cup of black horn with a small round lens in it.'
};

var SAID = {}, lines = [], n = { things: 0, pictures: 0 }, per = [];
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
    if (LENT.paid(id + '/' + (cls === 'Picture' ? 'pictures' : 'things') + '/' + k)) return;   // (painted already, in the story it is borrowed from)
    var d = plain(o.desc), say = SAY[id + '/' + k], what = say || (d ? looks(d) : cap(th.a) + (th.material.name ? ', of ' + th.material.name : '') + '.');
    if (say && (cls === 'Picture' || o.t === 'item')) SAID[id + '/' + k] = 1;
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

Object.keys(SAY).forEach(function (k) { if (!SAID[k]) process.stderr.write('world.js: no such thing any more: ' + k + '\n'); });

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
