/* Every picture the Keepers stories show, as a list to have painted.
 *
 *   node tools/keepers-images/list.js > images.txt
 *
 * The game draws its people and things as small line drawings (keepers-art*.js) and
 * its photographs and postcards in keepers-pics.js. This lists each of them with a
 * file name and a description taken from the story itself (the plain description,
 * not one that changes as the story goes on), so that painted PNGs can take their
 * place one by one under the same names. */
'use strict';
var path = require('path');
var D = path.join(__dirname, '..', '..', 'txt', 'widgets', 'keepers') + path.sep;
var E = require(D + 'keepers-engine.js'), PICS = require(D + 'keepers-pics.js'), sentences = require('./sentences.js'), LENT = require('./borrowed.js');

var STORIES = [
  ['practice', 'cozy detective office on a rainy evening, mid-century; warm lamplight, green and cream',
    'The Lamplight Office on a rainy evening: a small shopfront office with warm-lit windows, a green umbrella dripping by the door, an old brass lantern glowing on the step.'],
  ['ambry', 'a storybook village that is on no map, early 1900s; misty, mossy stone, warm windows',
    'A misty village of crooked roofs around a tall clock tower at dawn; in the foreground, a single lost gray glove on a wet cobbled step.'],
  ['linden', 'an old Central European city in deep winter, 1950s Cold War; snow, gaslight, frost blue and amber',
    'A three-arched stone bridge over a frozen river at first light in a snowbound old city, an iron gate across the middle of the bridge, lindens bare along the railings.'],
  ['aurelia', 'a 1930s night sleeper train in the mountains; brass, lacquered wood, steam, night blue',
    'A night sleeper train with a row of lit windows crossing a high stone viaduct in the mountains under stars, steam trailing back; one window shows a young woman in a green beret.'],
  ['vigil', 'an English fen parish in winter, 1893; flood water, reeds, candlelight, gray-green and umber',
    'A drowned church tower standing out of flooded winter fen at dusk, reeds and ice around it, a causeway leading toward it with a single lantern.'],
  ['deadair', 'a big-city radio station at midnight, late 1940s; chrome, walnut, red ON AIR light, snow outside',
    'A 1940s radio studio at midnight: a chrome ribbon microphone in the foreground, a red ON AIR sign lit above a studio window, snow falling past a tall window over the city.'],
  ['beacon', 'a lighthouse rock in an October gale, 1936; slate sea, oilskins, brass and paraffin light',
    'A lighthouse on a black rock at dusk as a gale comes in, its beam turning through flying spray, a small rowing boat pulling toward the landing.'],
  ['numbers', 'a gray North Sea island and its numbers station, winter 1974; peat, sleet, radio valves, red warning lights',
    'A low gray island at night at the edge of the sea, a tall radio mast with a red light above a small whitewashed cottage, sleet in the air.'],
  ['likeness', 'a fantastical Grand Exposition of steam-age marvels in a palace of glass and iron, 1889; brass, gaslight and moonlight, teal shadows and amber',
    'The Glass Palace at night before the Grand Exposition: a vast barrel vault of glass on iron ribs under the moon, marvels standing under dust sheets down both sides of the nave, and in the middle an empty granite plinth with a red velvet drape fallen flat on it, a trail of footprints leading away across fresh sawdust into the dark.'],
  ['longquiet', 'an old sleeper ship between the stars, kept like a lighthouse, 2391; worn steel, brass and scrubbed wood, small green lamps, amber light, frost',
    'A glass garden dome on the dark hull of a starship, with stars and a faint band of the Milky Way behind it. One glass petal of the roof stands open at the top right, and frost streams out of it into the black as white specks. Inside, an old apple tree white with frost; left of its trunk a slim figure of pale-green light with its hands behind its back; on the right an empty tall wicker chair, a gray blanket sliding off one arm. Two rows of small amber lights along the hull below.'],
  ['meridian', 'a grand hotel on a snowbound hill, its last night, New Year’s Eve 1929; burgundy, tarnished gilt and cream, lamplight inside and snow blue out',
    'The Hotel Meridian from the front on a snowy night: two long, low wings with rows of lit windows, and between them a square brick tower with an enormous lit clock dial on it, Roman numerals, the hands at two minutes to twelve. A thin iron gallery runs along under the dial, and out at its right-hand end there is one small lit lantern, with nobody to be seen holding it. Warm light from the front doors lies on the snow below. Big slow flakes, a deep blue sky.'],
  ['nutshell', 'a tall, thrifty house over an old mill town, November 1947; larkspur blue, brown wood, oil lamps, and the gold light of very small windows',
    'A model house on a table in a dark tower room at night, open along its front like a cupboard, with every tiny lamp lit: slate roofs, a square tower in the middle, a blue bedroom, a landing with a stained-glass window, a glass garden room, a red dining room, a black-and-white hall with a staircase and a tall clock, a green study, a yellow kitchen, a cellar with a coal bin and a cot. In front of it a big brass magnifying glass with a red handle is held over the tower, and in the glass is the little workshop, much larger: a window with stars, a lit model of the same house on a table, and a chalk outline on the floor. Beyond it, a window on a cold starry night.'],
  ['vanishing', 'a London variety theater on a wet Saturday night, November 1912; worn red plush and gilt, limelight and gaslight, brick and rain behind the scenes',
    'A tall black conjuror’s cabinet with thin gold lines, alone on a bare stage in a cone of white limelight, its doors standing open on an empty warm-brown inside with one hair-thin bright line down the back of it; a cloth painted with huge orange marigolds behind, a silk top hat, a single marigold and a torn ticket on the boards in front, dark red curtains on both sides.'],
  ['knell', 'one New Year’s Eve in three places and three years: an English fen parish in hard frost, 1893; a lighthouse rock in the rain, 1936; a drowned village on a gray North Sea island under the stars, 1974; black water, lamplight and old green bronze',
    'A bronze church bell hanging on a wet rope over still black water at night, green with age, a small curl missing from its lip, and under it rings spreading on the water as if it had just been struck. Far off behind it three lights: on the left a drowned church tower standing in the water with one lit belfry window, in the middle a huddle of low stone houses with a single candle in one window, on the right a white lighthouse with its beam going out. The three lights run together in the water under the bell.'],
  ['quartet', 'the same London variety theater as in The Vanishing Act, shut and empty on a wet Sunday night, November 1912; one gas lamp on a dark stage, worn red plush and old gilt at the edge of the light, candle flames, rain, and a few dried orange marigolds',
    'From the dark stalls of an empty old theater: a great bare stage with one gas lamp on a tall iron stalk in the middle of it, and around the lamp, in a half ring, four empty bentwood chairs with an instrument waiting on each, two violins, a viola and a cello, and four music stands with a candle on either arm. Over them the gold arch, half lost in the dark; rows of worn red seats in front; and on the boards in the lamplight a single dried orange marigold. Nobody anywhere.']
];

// where the story's own description doesn't paint the thing well enough on its own
var SAY = {
  'vanishing/tank_cutting': 'A newspaper cutting, folded into so small a square and so often that it has gone soft and furry at the creases, half opened: yellowed paper, two narrow columns of tiny print, too small to read, and one thin pencil line under a row of words.',
  'vanishing/opera_glasses': 'A small pair of opera glasses: two short barrels of mother-of-pearl with worn brass rims, a chip out of the rim of one eyepiece, and a little brass focus wheel on the bridge between them.',
  'vanishing/chalk_stick': 'A short stub of thick white chalk, worn flat on one side.',
  'vanishing/lily_photo': 'A framed sepia photograph, wider than it is high, “1906” inked on its gray mount: about twenty people of a variety company in two rows in a sunny brick courtyard, the front row sitting with their hands on their knees. In the middle of it sits a man of about forty in evening dress, with no mask on, his silk hat in his hands; next to him, on the right in the picture, a girl of nineteen, squinting into the sun and laughing at somebody behind the camera. Just behind the girl stands a spare, upright woman of twenty-eight, brown hair pinned flat, a big book under one arm, who isn’t laughing, and whose free hand is turning in the label at the back of the girl’s collar.',
  'vanishing/old_receipt': 'A sheet of blue-lined paper folded small, soft and dirty along its creases from years in an inside pocket, with a red penny stamp on the outside and a signature scrawled across the stamp, too hasty to read.',
  'vanishing/own_card': 'A small, stiff printed card, the size of a railroad ticket, out of a penny weighing machine, with “10 ST 0 LB” stamped across the middle in violet ink.',
  'practice/card': 'A small card of rules, handwritten in green ink.',
  'practice/postcard': 'A holiday postcard of a mountain with a goat on it, addressed in purple ink to the Lamplight Office.',
  'ambry/press_a': 'A green press card stamped with a knot and PRESS — AMBRY, a name handwritten under it.',
  'ambry/press_b': 'A red press card stamped with a knot and PRESS — AMBRY, a name handwritten under it.',
  'ambry/hat_note': 'A small folded scrap of paper with spidery handwriting, tucked into a hatband.',
  'ambry/balloon_note': 'A little card tag on a string, tied to a long-deflated balloon.',
  'linden/overcoat': 'A long, dark wool overcoat with deep pockets: plain, well cut, utterly forgettable.',
  'linden/groups_sheet': 'A sheet of paper covered in hurried pencil figures in groups of five.',
  'linden/flash_note': 'A scrap of paper with a pencil scribble of dots and dashes.',
  'linden/mila_note': 'A note folded very small, written in a quick slanting hand.',
  'linden/card_left': 'The left half of the painted postcard of the bridge, torn in a zigzag (can be cut from linden/pictures/postcard).',
  'linden/card_right': 'The right half of the painted postcard of the bridge, torn in a zigzag (can be cut from linden/pictures/postcard).',
  'linden/postcard': 'The painted postcard of the Linden Bridge, its two torn halves fitted together (can be the same as linden/pictures/postcard).',
  'vigil/sinbook': 'A bundle of old handwritten pages, folded and refolded in an odd pattern, tied with string.',
  'vigil/register': 'A heavy old parish burial register bound in cracked leather.',
  'vigil/wakeloaf': 'A round loaf burned black at the rim, broken in pieces and fitted back together, with the square print of a bread stamp in the middle.',
  'vigil/ledger': 'A small, greasy shopkeeper’s account book of salt sales, a pencil tucked in it.',
  'deadair/script': 'The last page of a 1940s radio script, typed, with pencil marks in the margin.',
  'deadair/cue_sheet': 'A radio cue sheet: a ruled form of typed and penciled sound cues on a clipboard.',
  'deadair/thermos': 'A dented green thermos flask, its cup screwed on top.',
  'deadair/cup': 'A white china cup with a gold rim, an inch of cold tea in the bottom.',
  'deadair/program_log': 'A radio program log on a clipboard, ruled in columns, every entry timed to the second.',
  'deadair/audition_disc': 'A ten-inch record in a brown paper sleeve, addressed in careful ink.',
  'deadair/contract_letter': 'A letter on heavy cream paper with a small honeybee emblem in the corner.',
  'deadair/switch_slip': 'A small hotel switchboard message ticket, filled in by hand.',
  'beacon/amos_notebook': 'A lighthouse keeper’s small, worn leather pocketbook with a pencil in its spine.',
  'beacon/page_scraps': 'A few torn, crumpled scraps of a ruled logbook page.',
  'beacon/flash_notes': 'A page torn from a field notebook: a tally of birds down one side, pencil dots and dashes across it.',
  'numbers/pad': 'A one-time cipher pad: a small booklet of printed five-figure groups, EMERGENCY PAD 4-R on its cover.',
  'numbers/logbook': 'A hardbound station logbook, STATION 4 — LOG — DECEMBER 1974 on the cover.',
  'numbers/nightlog': 'A folded log sheet of pencil figures in groups of five, kept in a pocket.',
  'numbers/alphabet': 'A file card with little handwritten weather symbols, each beside a letter.',
  'numbers/drawing': 'A child’s crayon drawing of a tall black-and-red radio mast over a brown bog, a row of tiny weather pictures along the bottom.',
  'numbers/wxpad': 'A thin booklet of gray weather-form sheets, cut down and stapled, printed boxes for wind and pressure.',
  'numbers/orders': 'Typed official orders on thin paper under a government letterhead.',
  'numbers/tidetable': 'A chandler’s calendar card of high-water times for December 1974.',
  // only ever heard over the wireless: still a face for the board
  'ambry/page61': 'The two torn halves of a ledger page fitted together along the tear, in Ansel’s spidery ink, headed INDEX — No. 61. WREN.',
  'aurelia/orders_a': 'A typed sheet of railway company orders torn down the middle, the front half: AURELIA LINE COMPANY — NIGHT INSPECTORS — THE LAST RUN, and a numbered list with gaps.',
  'aurelia/orders_b': 'A typed sheet of railway company orders torn down the middle, the rear half: AURELIA LINE COMPANY — NIGHT INSPECTORS — THE LAST RUN, and a numbered list with gaps.',
  'aurelia/weigh_ticket': 'A torn, smudged goods-scale ticket: CORVANE GOODS SCALES, strongbox, 34 lb, a porter’s initials and a thumbprint of coal dust.',
  'deadair/score': 'A sheet of music manuscript, soft with handling, in faded ink: THE NIGHT CLERK — THEME. Music by W. T., 1939.',
  'linden/teodor': 'A tall, tired man in a soft brimmed hat and a long scarf, with lines around his eyes like the rings of a tree.',
  'beacon/beck': 'A big slow man of sixty in oilskins and a sou’wester, white stubble, calm as a pier.',
  'beacon/dilys': 'A woman of fifty with her hair pinned up, a shawl over a dark dress, steady because she has decided to be.',
  'beacon/amos': 'A short, square man of fifty-eight in a keeper’s smock, with a gray beard cut like a hedge and a bruise on his forehead.',
  'deadair/desmond': 'Fifty-four, silver at the temples, with a pencil mustache, in shirtsleeves and a silk cravat: a radio star admiring himself faintly in the booth glass.',
  'deadair/teddy': 'Twenty-six, all elbows and wavy hair, a long maroon-and-gold scarf flung over one shoulder, a silver hip flask in his hand.',
  'deadair/winnie': 'Sixty-one, small and straight-backed, in a gray cardigan with a cameo at the collar, white hair set in waves, half-moon spectacles on a chain.',
  'deadair/vivian': 'Fifty, handsome and tired, in a fur hat and a good black coat with snow melting on its shoulders, a charm bracelet at her wrist.',
  'numbers/rune': 'A big, heavy man of fifty-two with a full gray beard and thick, untidy gray hair, in a duffel coat with horn toggles over a fisherman’s sweater. A kind, careful face, and tired eyes.',
  'likeness/pim': 'A freckled girl of ten in a man’s waistcoat and a flat cap with brass goggles pushed up on it, a pencil behind her ear and a notebook full of drawings of machines.',
  'likeness/isabeau': 'A tall young woman of thirty in a rumpled velvet coat with her sleeves pushed up, a pencil stuck through her pinned-up hair, brass goggles at her neck, a leather apron, and grease to the elbow.',
  'likeness/cottle': 'A big, glossy man in evening dress with side-whiskers, a white waistcoat stretched over a good dinner, a red carnation in his buttonhole, a gold watch chain, and a smile that has been bought.',
  'likeness/ticket': 'A pasteboard cloakroom ticket printed GLASS PALACE — CLOAKROOM, stamped 47 in violet ink.',
  'likeness/lefthand': 'A slender left hand in a gray kid glove, buttoned at the wrist with one pearl button, the fingers stiffly half curled.',
  'likeness/photo': 'A small sepia photograph in a brass frame: a young woman of twenty laughing at a workbench by a window over the sea, in a work apron, a soldering iron in her hand.',
  'likeness/teacup': 'A thick white cup and saucer of strong, milky tea.',
  'likeness/gazette': 'A folded broadsheet, THE BRANNOCK EXPOSITION GAZETTE, an engraving of the Glass Palace on the front under the headline GRAND EXPOSITION OF MARVELS OPENS AT SUNRISE.',
  'likeness/blueprint': 'Nine torn scraps of blueprint paper pieced together and pinned: a life-size woman drawn like an anatomy plate, cut away to show clockwork inside, a coiled mainspring in the small of the back.',
  'likeness/pocketbook': 'A pigskin pocketbook stamped A. C. in gold, a printed card tucked in its flap: THE IRONBRIDGE CONSORTIUM — FOUNDRIES — ARMAMENTS — AUTOMATA.',
  'likeness/withdrawal': 'A handwritten letter crumpled into a ball and flattened out again, the writing shaking so badly the letters climb over one another like ivy.',
  'likeness/billofsale': 'A legal document on heavy cream paper headed BILL OF SALE in copperplate, with a red wax seal and a bold signature.',
  'likeness/assignment': 'A legal document on heavy cream paper headed ASSIGNMENT OF PATENT in copperplate, signed at the foot in two different hands.',
  'likeness/tape': 'A long strip of paper tape from a calculating engine, curling like a wood shaving, printed with a line of violet capitals.',
  'likeness/draft': 'A bank draft on the Brannock and Counties Bank for TWO THOUSAND GUINEAS, signed in green ink.',
  'longquiet/juniper': 'A slim figure of pale green light, of no particular age, with short hair, plain coveralls, and a sprig of juniper with three berries tucked behind one ear. The background shows through it a little. A clear, attentive, worried face.',
  'longquiet/osric': 'A big, round-shouldered man of fifty-nine made of warm amber light, like an old recording, with a cropped gray beard, reading glasses on a cord and a dark blue jacket mended at one elbow. He looks a little past the viewer, half smiling.',
  'longquiet/bexley': 'A small, square East Asian woman of forty-six in worn orange coveralls, black hair she cuts herself, a burn scar shaped like a leaf on one forearm, arms crossed, glaring at a machine nobody else can see.',
  'longquiet/imogen': 'A tall, thin, straight-backed Japanese woman of fifty-one in a white coat over a gray cardigan, black hair streaked with silver and pinned up with a glass thermometer, her hands tucked into her armpits for warmth.',
  'longquiet/caspian': 'A lean Latino man of forty-three with a dark ponytail and three days of stubble, in a flight jacket covered with patches, part of a star chart inked on the inside of one forearm, with a very practiced smile.',
  'longquiet/lettie': 'A broad, dark-skinned woman of fifty-four with gray-flecked curls tied up in a green head wrap, in a gardener’s apron with shears in its pocket, earth on her hands, calm and warm.',
  'longquiet/ingrid': 'A small, upright, barefoot woman of about fifty with short white hair, in a navy captain’s jacket of an old-fashioned cut with a sun in worn gold thread on each cuff, one ray of it a little short. A courteous, very tired face. She has been standing up straight for so long that she has forgotten how to stop.',
  // (its face is painted empty: the game puts the hands on, at the story’s own time)
  'nutshell/yourfigure': 'A small carved and painted wooden figure, standing by itself: a detective in a long gray-brown overcoat of 1941 with its second button missing and a hat, holding a small notebook open in one hand. The face is hardly anything, four or five touches of a brush in the shadow of the brim, so that it could be anybody’s.',
  'meridian/watch': 'A plain steel wristwatch on a worn tan leather strap, laid flat, seen from straight above, its glass cracked across one side. Its round white face has twelve short black marks round the edge and is otherwise quite empty.',
  'meridian/abel': 'A tall man of sixty-three, straight as a rail, in an elevator operator’s burgundy coat with two rows of brass buttons and white gloves. A white mustache clipped as if by ruler. A peaked cap that sits a very little to the left. He holds a small brass key in his open palm, and looks at it as if he had forgotten what it was for.',
  'meridian/leonie': 'A small, very upright woman of sixty-one, in a severe slate-blue dress with a high collar of cream lace. Gray hair in a knot nobody has ever seen come down, a gold locket, a pen in her hand. Chin up, not impressed, and kinder about the eyes than she would like to be.',
  'meridian/lisle': 'A tiny old lady all in lilac: dress, shawl, lace mittens, a ribbon in her white curls. She is sixty-four and passes for eighty. A bag of knitting on her arm, both hands on a black cane with a silver collar that she does not lean on. The sweetest smile in the building, and very attentive eyes.',
  'meridian/thorne': 'A stout man of forty-five, built like a safe, in a good dark suit from last September, a brown vest with a gold watch chain across it and a red tie. Slick dark hair, an unlit cigar, one hand over his vest pocket. Tired eyes in a salesman’s face.',
  'meridian/bastien': 'A narrow, very straight man of fifty-two, a maître d’, in a black tailcoat pressed a thousand times, white vest, white bow tie. Hair too black to be true, a thin mustache, white gloves, one of them darned at the thumb. The look of a man carrying something invisible on a tray.',
  'meridian/stroud': 'A rumpled, gray-haired man of fifty-six, in a gray-green coat with a green tie and rather too much cuff, a stethoscope hanging out of one pocket. A charming, tired smile. He holds one hand in the other so that nobody will see them shake.',
  'meridian/ottilie': 'A slim, quick woman of thirty-one, a singer, with light-brown skin, a dark bob, a green evening dress that has been taken in twice, one long earring. A green pocketbook held flat against her chest with both hands. Chin up, exactly as somebody else in the house does it.',
  'nutshell/pike': 'A broad, slow man of fifty-seven in a blue police overcoat with a brass star, gray hair cropped like a lawn, a red weathered face, turning a stiff-brimmed hat around by the brim in both hands.',
  'nutshell/grieve': 'A tall, stooping man of fifty-one in a dark overcoat and a soft gray scarf, gray at the temples, with tired kind eyes and long clean hands, a plain gold ring on his little finger, a worn black doctor’s bag beside him.',
  'nutshell/nora': 'A square, upright woman of sixty-one in a gray dress and a white apron starched till it creaks, iron-gray hair in a bun, a big ring of keys at her waist, a silver spoon in one hand and a cloth in the other.',
  'nutshell/ezekiel': 'A long, spare man of seventy in a canvas apron over a red plaid shirt, white-haired and white-bearded, sawdust in his eyebrows, a flat carpenter’s pencil behind his ear, an empty pipe in his bib pocket.',
  'nutshell/everett': 'A tall, thin, stooping man of forty-four with sandy hair going back at the temples, a green bookkeeper’s eyeshade pushed up on his forehead, and a good brown suit cut for a much wider man.',
  'nutshell/philippa': 'A small, quick woman of thirty-eight in a man’s cardigan over a pale blue nightgown, bare feet, dark curly hair coming down out of its pins, shadowed eyes, a loop of pink ribbon tied around one ankle, a cup of coffee held in both hands.',
  'nutshell/jude': 'A slim young Nigerian man of twenty-four, very straight in the back, with close-cropped hair and round steel spectacles, a white shirt with the sleeves rolled twice, a dark knitted vest, a rubber apron, and a stopwatch on a cord around his neck.',
  'vanishing/dot': 'A thin girl of fourteen in a maroon usherette’s tunic with brass buttons, made for somebody a foot taller, red hair scraped back under a pillbox cap, a tray of programs on a strap, one pocket bulging with dried peas. Nothing gets past her.',
  'vanishing/cosmo': 'A heavy, handsome man of forty-four in a dinner jacket going shiny at the elbows, an orange marigold in the buttonhole, oiled black hair with gray at the temples, a waxed mustache, a smear of whitewash on one sleeve.',
  'vanishing/barnaby': 'A broad, heavy man of fifty-seven in a loud checked vest with a watch chain across it, side whiskers, a bald crown, and a face that has been smiling at strangers for twenty-two years.',
  'vanishing/brill': 'A compact, weathered police sergeant of about forty-five in a wet caped greatcoat, helmet under his arm, short gray hair, a damp notebook in his hand.',
  'vanishing/harriet': 'A spare, upright woman of thirty-four, a stage manager, in a man’s cardigan with the sleeves pushed up, brown hair pinned flat, a pencil behind her ear and a small watch pinned to her front.',
  'vanishing/marguerite': 'A slight young woman of twenty-two with dark hair coming down out of its pins, a gray shawl pulled close over a spangled lilac stage costume, the stage paint wiped off one half of her face and not the other.',
  'vanishing/ignatius': 'A lean, stooped craftsman of sixty-one in a long canvas apron over a collarless shirt, cropped white hair, steel spectacles pushed up on his forehead, scarred knuckles, a stub of blue chalk behind his right ear.',
  'vanishing/plum': 'A small, round doorkeeper of seventy in a buttoned vest and a flat cap, white side whiskers, a pencil on a string round his neck, a large tabby cat asleep in his arms.',
  'knell/garrow': 'A round, comfortable man of fifty-five with a kind, pink, indoor face, thin fair hair brushed flat and gray side whiskers, a good brown tweed coat over a mustard checked waistcoat, three rings on the hand he has laid on it, and a small folding brass steelyard (a hand scale with a hook) hanging from the waistcoat on a chain where another man would have a watch. He looks at you kindly, and works out what you would fetch by the pound. 1893.',
  'knell/kit': 'A boy of fourteen with a long face, long arms and big hands, soaked to the waist, in his father’s black pilot coat with the cuffs turned back twice, a flat cap askew on wet dark hair, a fresh cut going straight up through his left eyebrow (on the right of the picture), his arms wrapped round himself and his breath smoking. Frightened, and ashamed of it. 1893. He is the same person as hale.png and krist.png, young: the same long face, the same ears that stick out, the cut where they have a scar.',
  'knell/hale': 'A boatswain of fifty-seven, long in the face and long in the arms, clean-shaven, gone gray all at once a long time ago, in streaming yellow oilskins and a sou’wester that he never takes off, an old white scar going straight up through his left eyebrow (on the right of the picture). He looks past you, at something behind your shoulder. 1936. The boy of kit.png, forty-three years on: the same long face and the same ears.',
  'knell/strake': 'A thin antiquary of forty-eight in two cardigans, one over the other, and a wound green scarf, wisps of hair round a bald crown, round glasses pushed up on his forehead and a smear of black wax beside them, his fingers black with it, a sheet of thin paper held to his chest with old raised letters rubbed on it white on black, too few to read. A whisperer, delighted and cold. 1936.',
  'knell/loam': 'A very neat, small, straight-backed woman of fifty-five in a gray coat buttoned to the neck, dark hair going gray and cut as short as a boy’s, ink on one finger, a black cord round her neck that goes in under her collar. Bright, exact eyes that are counting something, and the beginning of a smile. 1936. She is the girl of the picture vigil/people/tansy.png, forty-three years on: give her the same eyes and the same chin.',
  'knell/krist': 'A very old man of ninety-five, long in the arms, folded up on a plain kitchen chair: bald, with big ears that stick out and a face like a walnut, a white scar going up through his left eyebrow (on the right of the picture) into nothing, frost on the shoulders of a dark wool coat, his cap on his knee, candlelight on his face from below. He watches the flame, in case it does something. 1974. The same person as kit.png and hale.png.',
  'knell/oldtansy': 'A tiny old woman of ninety-three, the size of a twelve-year-old, sitting up in bed in a man’s old brown jacket over her nightgown, white hair cut as short as a boy’s, a pencil behind one ear, ink on one finger, a thousand wrinkles, and two extremely bright eyes that have just caught you at something. 1974. The same person as loam.png and as the girl of vigil/people/tansy.png, grown very old.',
  'knell/r_thirteen': 'An emblem, not a portrait: four village people of 1868 in a row, seen from behind from the waist up, men and women, one of them half grown, each with both hands on a bell rope that goes up out of the picture, black water shining round them and one lantern on a nail. No faces.',
  'knell/r_kit': 'An emblem, not a portrait: the same man three times, shoulder behind shoulder, like three ages on one playing card: the wet boy of kit.png, the gray boatswain of hale.png in his sou’wester, the bald old man of krist.png, with the cut, the scar and the scar through the same left eyebrow.',
  'knell/r_her': 'An emblem, not a portrait: a girl of twelve with chopped-off dark hair and a man’s jacket, seen from behind, sitting on a plank floor with her knees up, a thin bell rope looped round her wrist and going up into the dark over her head, a slate covered in tally marks beside her.',
  'knell/r_bell': 'An emblem, not a portrait: a small green-bronze church bell alone in the dark, swung right over to one side in the middle of a stroke, with no rope on it, no frame, and nobody near it.',
  'knell/r_us': 'An emblem, not a portrait: three small lit windows, one above the other, in one dark night, each a different one: a crooked casement under thatch, a narrow deep window in a white tower, a square window in a stone wall with turf above it; in each the black outline of somebody with one hand held up to the ear.',
  'knell/chip': 'A curl of bronze the size of a silver dollar and a good deal thicker, like one heavy wood shaving, cut out of the lip of a bell: dull brown-green on the outside, bright gold along the fresh cut.',
  'knell/weirbook': 'A thin penny exercise book with a soft gray-blue paper cover, dog-eared and a little damp, “THE WEIR” across it in big uneven pencil capitals with lines ruled under them by somebody who owns no ruler.',
  'knell/can': 'A round tin can with a lid and a wire handle, pulled into a thick gray knitted stocking to keep the heat in, a wisp of steam at the lid.',
  'knell/medal': 'A small round medal of cheap white metal on a snapped end of black cord: St. Christopher up to his knees in a river, leaning on a staff, with a child on his back.',
  'knell/daybook': 'A fat little leather account book with a strap and a brass stud, lying open at its inside cover, where “MONEY TALKS” is stamped on the brown lining in gold, the leaves beside it swollen with use and covered in round, easy handwriting too small to read.',
  'knell/shawl': 'A small shawl of soft gray wool, so fine that it could be pulled through a ring, folded into a square with a band of blue knitted pattern showing along the folded edge, too small and too folded over to make out.',
  'knell/clapper': 'The clapper of a church bell: a foot and a half of dark oiled wrought iron, an eye at one end, and at the other a ball like a fist with one side worn flat and bright.',
  'knell/blacklog': 'A rough log: a thick pocket notebook in black oilcloth covers, spotted with salt and lamp oil, a flat pencil on a string tied round it, open at a page of hurried pencil lines too small to read.',
  'knell/rep94': 'Two sheets of foolscap pinned at the corner, covered in the quick brown-ink handwriting of a clerk, too small to read, browned along the folds by forty years in a tin box.',
  'knell/drawing': 'A sheet of drawing linen folded twice and opened again: five sluice gates in a row, seen from the front, in neat blue ink, and under them a small ruled table too faint to read.',
  'knell/chart': 'An old chart that has come apart along its folds: twelve stiff squares of linen-backed paper lying out of order, thin blue ruled squares on them, bits of a churchyard plan in brown ink, here and there the corner of a red pencil mark, no letters and no figures.',
  'knell/shackle': 'A big iron shackle as thick as a thumb, with its pin in, black with grease, “10 CWT” stamped on the bow.',
  'knell/knives': 'Three knives side by side: an old sheath knife with a cork stuck on its point, a small penknife with pencil dust on the blade, and a seaman’s folding clasp knife on a lanyard of tarred cord, tied in a round knot with one turn more on it than it needs.',
  'knell/unionnote': 'A printed form, filled in with brown ink too small to read, that has been folded in four and unfolded so many times that it is really four soft little papers held together at the edges by a few threads.',
  'knell/lump': 'A broken piece of an old bell, the size and the curve of the heel of a loaf: green on the outside, gold where a sleeve has rubbed it, one long edge smooth and rounded and three edges broken.',
  'knell/skedpad': 'A gray message pad glued along the top, its page of printed boxes half filled with block capitals in soft pencil, too small to read, and a stub of pencil lying across it.',
  'knell/photo': 'A cutting from a newspaper of 1951, gone as soft as cloth: one big gray photograph taken from an airplane, a drained lake bed with the low broken walls of a village on it and a church tower standing at the top, printed in coarse dots, and one corner of the paper worn right through.',
  'knell/rep37': 'Two typed sheets of thin official paper under a printed heading, the type too small to read, with the brown rust mark of a paper clip at the top corner.',
  'knell/boathook': 'A boat hook: nine feet of weathered ash pole with an iron point and beak on its end, lying slantwise so that all of it fits.',
  'knell/darned': 'A square of gray knitting no bigger than a hand, darned so often with other grays that there is hardly any of the first wool left in it, frayed along one side.',
  'knell/ledger': 'A thick ledger bound in green cloth, its corners rubbed, “1974” on its spine in white ink, a pencil lying in the fold.',
  'knell/register': 'A small, thick church book that has been under the sea and dried out again: brown leather gone hard and wavy, the leaves swollen and rippled and all one brown, a white tide line of salt across the cover.',
  'knell/nine': 'A flat wooden numeral off a hymn board, as long as a finger, black and shining from eighty years of pockets, with a small round peg hole through the middle of its round part, lying so that it reads as a 6.',
  'knell/parcel': 'A flat, soft parcel in brown paper, tied with string in a neat cross, the knot with one turn more on it than it needs, a name on it in pencil too faint to read.',
  'quartet/felix': 'A thin, very straight man of fifty-four with a long, clever, hungry face that is about to say something funny, gray hair wet with rain and wanting a barber, an overcoat that was a very good coat once, its velvet collar gone bald, and gloves with the fingers cut off; one hand holds the neck of a violin against his chest. Behind him a wet street by gaslight. 1912.',
  'quartet/dovey': 'A thin, soft, careful man of fifty-two in his shirtsleeves and an old vest, thin fair hair combed across, round anxious eyes, a pencil behind each ear, holding out a small flat tin of lozenges as if it might help. He has the look of somebody who has left something on the stove. 1912.',
  'quartet/fairfax': 'A composer of fifty-two, still handsome in the way that a hotel is: gray at the temples, a fine nose, an evening coat and a white shirt front with a decoration on a narrow ribbon at the neck, a gold watch chain, a cigar between his fingers that he has forgotten. Beautifully kept, and very, very tired. Dark red velvet behind him. 1912.',
  'quartet/char': 'A theater charwoman of forty-five who looks sixty: a sacking apron over a dark dress, sleeves rolled up, gray hair pinned up anyhow with a pencil stuck through it, a floor cloth in one hand. A plain, closed, attentive face. 1912.',
  'quartet/ada': 'The same woman as char.png, with the same face, the same gray hair and the same pencil through it, sitting as straight as a candle, without the apron, a violin under her chin and her teeth just touching the edge of it, her eyes closed. Candlelight from both sides. 1912.',
  'quartet/adacase': 'A cheap black violin case, old and well looked after, its brass catches polished, small white painted letters “A.C.” on the lid, and on its side half of a torn railroad label that says “LEIPZIG”.',
  'quartet/gloves': 'A pair of gray knitted wool gloves lying one across the other, both thumbs darned in very small, neat stitches.',
  'quartet/sixpence': 'One small, worn silver sixpence of 1887 with the young head of Queen Victoria on it.',
  'quartet/ticket': 'The return half of a small green cardboard railroad ticket of 1891, one edge torn along its dotted line, “THIRD CLASS” and “PECKHAM RYE” in small black print, never clipped.',
  'quartet/title_page': 'The top sheet of a piece of written music that has been rolled up for years and won’t lie flat: heavy cream paper curling at both ends, ruled staves, and across the middle, in brown ink in a clear upright hand, “Quartet, on seven notes”.',
  'quartet/agreement': 'Half a sheet of thick club notepaper with a small printed crest, folded once, a few lines of easy, sloping handwriting too faint to read, and a signature with a flourish.',
  'quartet/deskkey': 'A small brass key, worn bright, with a card tag on a loop of string that says “PROMPT DESK” in ink.',
  'quartet/glasses': 'Small opera glasses in black leather and brass, “MARIGOLD” stamped small in gold between the barrels and, smaller, under it, “STOLEN FROM THE”.',
  'quartet/program': 'An old theater program of 1891, one folded sheet gone brown at the edges, the print too small to read, and all down its margin a column of small, square pencil handwriting, too small to read as well.',
  'quartet/lightcard': 'A gentleman’s white visiting card, a little bent, the engraved name on it scratched out with the point of a knife until the surface is rough.',
  'quartet/plan': 'A roll of tracing paper tied with a bit of string, a few smudged words in blue chalk on the outside.',
  'quartet/cagecard': 'A florist’s card with a gilt edge, a twist of rusty wire through its corner, one line of thin, careful ink too faint to read, and a crumb of dried orange petal stuck to it.',
  'quartet/hairpin': 'A tortoiseshell hairpin with two legs, one of them broken off short.',
  'quartet/confession': 'The last sheet of a handwritten cello part on yellowed music paper: the notes stop partway down, and in the empty bars at the foot there is small, unsteady pencil writing, too small to read.',
  'quartet/bloom': 'One marigold pressed as flat as a stamp, brown and dark orange, lying in the fold of an old letter in a thin, careful hand, too small to read.',
  'quartet/fivers': 'Four large white English five-pound notes of 1891, printed in black on one side, the print too small to read, rolled up together as tight as a cigarette and just beginning to uncurl.',
  'quartet/tin': 'A flat tobacco tin, its paint worn off at the corners, lying open: four small, tight rolls of paper strips with inked notes on them, each tied with a scrap of violin string.',
  'quartet/letter_a': 'A letter on good cream paper, folded in three and opened out again, in a clear, upright, unjoined hand in black ink, too small to read.',
  'quartet/part_a': 'A printed music part of eight pages, a thin folded booklet gone soft at the edges, “QUARTET” at its head, penciled marks over the staves.',
  'quartet/card_a': 'A plain white card with two short lines on it in a clear, upright, unjoined hand in black ink, too small to read.',
  'quartet/strips_a': 'Seven narrow strips of handwritten music in brown ink laid side by side like piano keys, each one bar wide, the last with one dead straight edge where somebody has used a knife.'
};

// the two people you play in a story for two, and the partner a story plays for you: no npcs, but
// the game shows their faces (keepers.js: pairFace, mateFace)
var PARTNERS = {
  ambry: {
    you_a: ['Quill', 'A young reporter in a damp tan raincoat with the collar up, a green press card tucked in the band of a soft felt hat, a notebook under one arm, the face half in the shadow of the brim.'],
    you_b: ['Marlowe', 'A young reporter in a dark blue overcoat and a long wool scarf, a red press card pinned to the lapel, a pencil behind one ear, looking back over one shoulder into the mist.']
  },
  linden: {
    you_a: ['Heron', 'A tall, thin courier in a long gray overcoat with snow on its shoulders, a gray scarf pulled up to the mouth, a plain gray hat. Watchful, patient eyes.'],
    you_b: ['Magpie', 'A slight courier in a short black coat with a white scarf, a black beret with snow on it, one gloved hand holding the collar shut. Quick, bright eyes.']
  },
  aurelia: {
    you_a: ['Brandt', 'A night inspector of the railroad in a dark blue double-breasted uniform coat, a peaked cap with a silver badge, a leather notebook in hand. Square, steady and hard to fool.'],
    you_b: ['Falk', 'A night inspector of the railroad in a dark blue uniform coat worn open over a gray vest, a peaked cap pushed back, a brass ticket punch in one hand, a lantern’s light from below. Dry and curious.']
  },
  deadair: {
    midge: ['Midge', 'A sound-effects engineer of about thirty in a shirt with the sleeves rolled, a short dark bob under a pair of big black radio headphones, a pencil behind each ear, leaning toward the warm light of a console. Quick, dry, kind, and awake since yesterday.']
  },
  beacon: {
    merryn: ['Merryn, the assistant keeper', 'A young woman of about twenty with a wind-blown crop of dark hair, in a heavy ribbed navy guernsey, wireless headphones round her neck, a wooden crutch against her shoulder. Pale, stubborn, and cross with her ankle.']
  },
  longquiet: {
    lamp: ['Juniper’s lamp', 'A ship’s maintenance lamp: a small round head of brass and thick glass, glowing soft green, on a jointed arm that hangs from a rail along the ceiling, bent toward the viewer like a head that is listening, one small mechanical hand folded under it.']
  },
  vanishing: {
    you_a: ['Alma', 'A house manager of thirty-six in a black evening jacket and a white bow tie, dark hair in a smooth wave, a ring of keys and a rolled house plan in one hand. The easy, attentive face of somebody people tell things to.'],
    you_b: ['Reuben', 'An assistant stage manager of thirty-eight in rolled shirtsleeves, a black vest and soft shoes, a folding knife and a coil of black thread at his belt, grease on his fingers. A quiet face, looking hard at how something works.']
  }
};

function plain(v) {
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) {
    var base = v.filter(function (x) { return !(x && typeof x === 'object' && x.if); });
    var list = base.length ? base : v;
    for (var i = 0; i < list.length; i++) { var f = plain(list[i]); if (f) return f; }
    return '';
  }
  if (v && typeof v === 'object') return plain(v.say != null ? v.say : v.text != null ? v.text : v.all);
  return '';
}
// there is a picture under this name already, but it shows something else than the story says
var AGAIN = ['nutshell/yourfigure', 'numbers/rune'];
// what the thing looks like: the lead-in before any writing on it, without the asides,
// and without the sentences that talk to the player
function looks(S, e, t) {
  t = E.unmark(String(t || ''));
  t = String(t || '');
  var d = E.docOf(S, e || {}, t); if (d) t = t.slice(0, d.pre);
  t = t.split('\n').filter(function (l) { return !/^@[a-z0-9_]+:/.test(l); }).join(' ');
  t = t.replace(/\*([^*]+)\*/g, '$1').replace(/\{[a-zA-Z]+\}/g, 'someone').replace(/\s+/g, ' ').trim();
  var out = '';
  sentences(t).forEach(function (x, i) { if ((i === 0 || !/\byou(r|’re|'re|’ve)?\b/i.test(x)) && (out + ' ' + x).length < 230) out += (out ? ' ' : '') + x; });
  return (out || t.slice(0, 220)).replace(/[:,;—-]\s*$/, '.').trim();
}

// "Hollis Ware, the producer: forty-seven, in rolled shirtsleeves" says who before it says what; the line already says who.
function person(t) {
  var m = /^([^.:!?]{3,70}):\s+(.{40,})$/.exec(t);
  return m ? m[2].charAt(0).toUpperCase() + m[2].slice(1) : t;
}

var lines = [], n = { covers: 0, people: 0, things: 0, pictures: 0 };
lines.push('THE KEEPERS OF FORGOTTEN THINGS — IMAGES');
lines.push('');
lines.push('Style for all of them: a hand-painted storybook illustration, ink line and soft watercolor or gouache, muted period colors,');
lines.push('gentle light from one side; grounded and a little melancholy, never cartoonish or glossy. No words or lettering in a');
lines.push('picture unless its line asks for them, no borders, no signatures. Every story keeps its own era and palette (under its heading).');
lines.push('');
lines.push('  Covers    <story>/cover.png               1024×1024, a scene for the story’s card in the library');
lines.push('  People    <story>/people/<id>.png         1024×1024, head and shoulders, three-quarter view, plain soft background');
lines.push('  Things    <story>/things/<id>.png         1024×1024, the object alone, seen a little from above, transparent background');
lines.push('  Pictures  <story>/pictures/<id>.png       1440×1080, an old photograph or painted postcard seen flat; the game paints');
lines.push('                                            the hidden line onto the plain area named in its line, so keep that area');
lines.push('                                            even in tone and free of detail');
lines.push('  shared/people/stranger.png                1024×1024, somebody you haven’t met yet: a figure in shadow, face unseen');
lines.push('');
lines.push('Keep each file in its story’s folder, as named: some names (cover.png, note.png, postcard.png…) are used by more than');
lines.push('one story. tools/keepers-images/build.py puts them into the game; anything without a file yet stays drawn as now.');

STORIES.forEach(function (st) {
  var id = st[0], S = require(D + (id === 'ambry' ? 'keepers-story.js' : 'keepers-story-' + id + '.js'));
  lines.push('');
  lines.push('== ' + S.title + ' — ' + st[1]);
  lines.push(id + '/cover.png — ' + st[2]); n.covers++;
  Object.keys(S.npcs || {}).forEach(function (k) {
    if (LENT.paid(id + '/people/' + k)) return;   // (painted already, in the story it is borrowed from)
    var p = S.npcs[k]; n.people++;
    lines.push(id + '/people/' + k + '.png — ' + p.name + (p.title ? ', ' + p.title : '') + (AGAIN.indexOf(id + '/' + k) >= 0 ? ' (again)' : '') + ': ' + (SAY[id + '/' + k] || person(looks(S, null, plain(p.desc)))));
  });
  Object.keys(PARTNERS[id] || {}).forEach(function (k) { n.people++; lines.push(id + '/people/' + k + '.png — ' + PARTNERS[id][k][0] + ': ' + PARTNERS[id][k][1]); });
  Object.keys(S.items || {}).forEach(function (k) {
    if (LENT.paid(id + '/things/' + k)) return;
    var it = S.items[k]; n.things++;
    lines.push(id + '/things/' + k + '.png — ' + it.name + (AGAIN.indexOf(id + '/' + k) >= 0 ? ' (again)' : '') + ': ' + (SAY[id + '/' + k] || looks(S, it, plain(it.desc))));
  });
});

var PIC = {
  'practice/postcard': 'A painted holiday postcard: a broad gray-violet mountain over a green high meadow with a rock and a white goat, blue sky, a white border, the printed caption “Greetings from the high pastures!” along the bottom. Plain area: the middle of the mountain’s face.',
  'beacon/wedphoto': 'A sepia wedding photograph, 1911, on a white card mount: a young man in a borrowed collar, scowling, and a young woman in a hat with a feather, laughing at him, on the steps of a small stone chapel whose pointed doorway stands open on the dark. Plain area: the dark inside of the doorway.',
  'numbers/photos': 'A sepia snapshot, 1955: a broad, laughing man in a fisherman’s sweater and a squinting girl on a wooden jetty, a black-tarred rowboat tied up below them; written in white ink along the bottom “L. & D., 1955”. Plain area: the black side of the rowboat.',
  'aurelia/photo': 'A sepia photograph of a steam locomotive side on outside an engine shed, smoke rolling back, a bearded man in a bowler hat grinning on the footplate with a hand on the regulator; white ink along the bottom: “The first run. My son will drive her one day.” Plain area: the dark side of the boiler.',
  'deadair/photos': 'A black-and-white group photograph of a radio station’s staff picnic, 1939: about forty people in two rows on grass, two trees with a cloth banner strung between them, and at the end of the row a thin man in spectacles with his arm round a young woman holding a music case; white ink along the bottom “W. & W.”. Leave the banner blank: the game letters it, back to front.',
  'linden/postcard': 'A hand-painted postcard of a three-arched stone bridge over a blue-gray river in summer, linden trees in flower along its railings, people strolling, a girl with a parasol at the east end; the printed caption “The Linden Bridge in summer” along the bottom. Plain area: the broad stretch of river under the arches. (The game tears it in two for the two halves.)',
  'linden/husband_photo': 'An oval sepia portrait in a frame: a kind older man in a dark coat, wing collar and tie, smiling at someone just out of the picture. Plain area: the dark of his coat across the bottom.'
};
lines.push('');
lines.push('== Pictures (photographs and postcards inside the stories)');
Object.keys(PIC).forEach(function (k) { n.pictures++; var p = k.split('/'); lines.push(p[0] + '/pictures/' + p[1] + '.png — ' + PICS.get(p[0], p[1]).title + ': ' + PIC[k]); });
lines.push('');
lines.push('== Shared');
lines.push('shared/people/stranger.png — Somebody you haven’t met yet: a figure in a coat in shadow, the face unseen, a little light on one shoulder.');
n.people++;

var total = n.covers + n.people + n.things + n.pictures;
lines.splice(1, 0, total + ' images: ' + n.covers + ' covers, ' + n.people + ' people, ' + n.things + ' things, ' + n.pictures + ' pictures');
process.stdout.write(lines.join('\n') + '\n');
