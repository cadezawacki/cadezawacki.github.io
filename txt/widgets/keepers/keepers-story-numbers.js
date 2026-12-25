/* The Three O’Clock Voice — a story for the Keepers engine (story id 'numbers').
 *
 * SPOILERS: this file contains the whole solution of the mystery.
 *
 * One player, alone (players: 1, no bot: lane B never joins). The player is the relief
 * operator sent out to Station 4, a numbers station on Skarth, a fictional island in a gray
 * northern sea, in the week before the winter solstice of 1974. A woman’s voice reads five-figure
 * groups into the dark at three every morning; the operator has been missing since the storm.
 * Five chapters and an epilogue: landing at dusk; the three o’clock broadcast (and what a dead
 * man spliced onto it); a one-time pad and a child’s weather alphabet; a storm, a dead station and
 * what the bog kept; and the last night of the reel, when someone has to be named.
 * selfWatch: true — the player *watch*es someone, then asks, and catches the tells themself.
 * Every organization, place and person here is invented (the Directorate, the
 * Federation, Kolm Camp, Ostra).
 * UMD: window.__KeepersStories.numbers in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'numbers', v: 1, players: 1,
    title: 'The Three O’Clock Voice',
    kicker: 'A numbers station at the edge of the map, 1974',
    blurb: 'Winter, 1974: you are rowed out to Skarth, a gray island at the edge of the map, to relieve the operator of a station whose voice reads numbers into the dark at three every morning. The operator is gone, the islanders are lying, and tonight the voice will read something new.',
    start: { A: 'jetty' },
    startItems: { A: ['orders', 'keyring', 'pad', 'flashlight'] },
    selfWatch: true,
    watchText: 'You settle where you can see {npc}’s face and hands, and keep very still. Now ask your questions.',
    waitText: 'You wait. The wind leans on everything, lets go, leans again. Somewhere up on the hill the mast holds its one long note, and you find you have been holding your breath to listen to it.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words: *look* (*l*), *examine* (*x*) something, *take*, *open*, *read*, *inventory* (*i*), directions (*north* or *n*, *up*, *down*, *in*, *out*…), *go to* a place you’ve been, *talk to* someone, *ask* someone *about* something, *show* a thing *to* someone, *use* one thing *on* another, *listen*, *smell*, *wait*, *hint*. To catch a lie, *watch* someone first, then ask them: you’ll see what their face does. Your goals are in the Notes tab, and everything you learn goes up on the case board. Try anything else you like. You are on your own out here.'
  };

  S.areas = { shore: 'Skarth Landing', station: 'Station 4', moor: 'The Moor' };

  // clock: in-game time when the chapter begins; until: a time its clock never passes (it may
  // run past midnight); date: the day it begins. Thursday the 19th to the solstice, the 21st.
  S.chapters = [
    { title: 'The Relief', sub: 'Skarth, at dusk', music: 'cold', time: 'dusk', date: '1974-12-19', clock: '15:10', until: '16:40', step: 2 },
    { title: 'Zero Three Hundred', sub: 'The first night', music: 'night', time: 'night', date: '1974-12-19', clock: '22:10', until: '03:40', step: 3 },
    { title: 'Groups of Five', sub: 'Friday, by daylight', music: 'mystery', time: 'day', date: '1974-12-20', clock: '08:40', until: '13:50', step: 4 },
    { title: 'The Storm', sub: 'Friday afternoon, and dark early', music: 'tension', time: 'dusk', date: '1974-12-20', clock: '14:10', until: '19:40', step: 4 },
    { title: 'The Voice', sub: 'The longest night', music: 'intrigue', time: 'night', date: '1974-12-20', clock: '21:20', until: '03:20', step: 4 },
    { title: 'Epilogue', sub: 'The shortest day', music: 'epilogue', time: 'dawn', date: '1974-12-21', clock: '08:50' }
  ];
  S.chapters[0].intro = 'Skarth. Thursday the nineteenth of December, 1974. The light is already going at three in the afternoon.\nYou have been in Halvard Rask’s boat since dawn, and the island comes up out of the gray like something surfacing: a long hump of rock and brown bog, a lighthouse at its south end, a scatter of turf-roofed houses, and on the high ground a mast — a lattice of steel three hundred feet tall, guyed with wires that hum in the wind — and beside it a white dome, like an egg left in a field.\nThe station keys are in your hand. Your orders are in your coat. You are the relief, and the man you are relieving has not been seen since Saturday.\n@halvard: That’s Skarth. Station’s up the hill, past the village: keeper’s cottage, then the mast. Read your orders before dark, I would. Dark comes early here, and stays.\n(First of all: *read orders*. For what else you can do, ask for *help*.)';
  S.chapters[1].intro = 'Night comes down on Skarth at four in the afternoon, like a lid. You light Rune’s stove, eat something out of a tin, and sit with his log open on your knees until the words stop meaning anything.\nFour other grown people live on this island: a fisherman, a widow, a priest and a weather woman. Rune Aske went missing among them on Saturday night, in a gale, and the voice that answers in his log is a woman’s, and near.\nBefore three o’clock you mean to look each of them in the face and ask where they were on Saturday night. They taught you this once, in a classroom that smelled of floor polish: don’t just listen to people. *Watch* them first, and then ask. Faces lie worse than mouths.\nThe broadcast is at three. Be in the bunker.';
  S.chapters[2].intro = 'You don’t remember walking back to the cottage. You remember sitting on Rune’s bunk with your coat still on and the night log in your hands, and your name on it in pairs of numbers, in a dead woman’s voice, on a dead man’s tape.\nMorning comes late and gray. Rune Aske held the twin of your emergency pad: whatever he spliced onto reel 13, he meant for his relief, and that is you. Your orders say the pad may be opened on loss of the operator.\nOn the chessboard by the window, something has moved in the night.';
  S.chapters[3].intro = 'The glass falls all morning, and by two o’clock it is dark. The storm comes in from the southwest like something that has been looking for Skarth in particular. You are halfway up the station track with the weather-form sheets buttoned inside your coat when the lightning finds the mast.\nThe whole world goes white, then black. The thunder isn’t a sound; it’s a blow. When you can see again, every red lamp on the mast is out, every window on the island is dark, and the guy wires are screaming.\nNo power, no transmitter. No voice at three — unless you can get the station’s generator going again.';
  S.chapters[4].intro = 'Halvard has put Tova to bed with a hot stone wrapped in a sock. Eskil sits with the dead man in the chapel, the candle in its jam jar burning at his head. Somebody on Skarth stood at the edge of that cutting and watched Rune Aske go down, and he tore this toggle off them as he went.\nThe storm has blown itself out. The sky is clear and enormous and full of stars, and the cold has teeth. It is the longest night of the year, and the last night on reel 13. Edda Varn is up at the dome, putting her radar to rights after the storm; her hut on the high ground stands empty.\nYou have until three.';
  S.chapters[5].intro = 'Saturday, the twenty-first of December: the solstice. On Skarth the sun, if there is one, will be up for five hours and forty minutes.';
  S.clock = { step: 3 };
  S.calendar = [
    { date: '1974-12-13', label: 'Friday: Tova draws the black water', if: 'saw_drawing13' },
    { date: '1974-12-14', label: 'Saturday: the storm night. Rune’s last log entry, 23.40: “All well.”', if: 'clue:answers' },
    { date: '1974-12-15', label: 'Sunday: Rune Aske misses the eight o’clock sked, and every one after' },
    { date: '1974-12-19', label: 'Thursday: you land on Skarth' },
    { date: '1974-12-21', label: 'Saturday: the solstice. The longest night ends' }
  ];

  // ---------------------------------------------------------------- small helpers
  function mins(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? (+m[1]) * 60 + (+m[2]) : 0; }
  // Move the chapter clock forward to a set time (never back): the broadcast is at three.
  function clockTo(ctx, hhmm) {
    var St = ctx.S, c = S.chapters[St.ch];
    if (!c || !c.clock) return;
    var step = +c.step || S.clock.step, target = mins(hhmm) - mins(c.clock);
    if (target < 0) target += 1440;
    var now = ((St.tick || 0) - (St.chTick || 0)) * step;
    if (now >= target) return;
    St.chTick = (St.tick || 0) - Math.floor(target / step);
  }
  // The player's name, as the dead man's splice spells it: letters as numbers, 01 = A.
  function nameLetters(St) {
    var w = String((St.p.A && St.p.A.name) || '').split(/\s+/)[0] || '';
    if (w.normalize) w = w.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return w.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 10) || 'RELIEF';
  }
  function namePairs(St) { return nameLetters(St).split('').map(function (c) { return ('0' + (c.charCodeAt(0) - 64)).slice(-2); }); }
  var DIGIT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  function spokenPairs(St) { return namePairs(St).map(function (p) { return DIGIT_WORDS[+p[0]] + ', ' + DIGIT_WORDS[+p[1]]; }).join(' … '); }
  function stay(t) { return { say: t }; }

  // The one-time pads (checked in the test: cipher = message + key, digit by digit, no carrying).
  var OTP_KEY = '26415 87592 60950 20288 37975 24942 54513 86307';      // emergency pad 4-R, sheet 1
  var OTP_CIPHER = '27646 38893 74961 61101 32056 14051 65714 38508';   // the eight extra groups
  var OTP_PLAIN = 'A WOMAN ANSWERS ASK TOVA';
  var ANS_KEY = '73190 46285 17360 94257';                              // the weather-form pad, its next sheet
  var ANS_CIPHER = '81141 66180 13340 45052';                           // the answer at 03.08 on your first night
  var ANS_PLAIN = 'RELIEF HERE';
  S.pads = { otpKey: OTP_KEY, otpCipher: OTP_CIPHER, otpPlain: OTP_PLAIN, ansKey: ANS_KEY, ansCipher: ANS_CIPHER, ansPlain: ANS_PLAIN };

  // ================================================================ ROOMS
  var NOEXIT = [{ say: 'Nothing that way but the wind. (The ways out are listed at the end of a *look*.)' }];
  var SEA = [{ say: 'Only the sea that way: gray, then grayer, then nothing at all.' }];
  var NIGHT = 'ch=1|ch=4';
  S.rooms = {
    // ------------------------------------------------ the shore
    jetty: {
      name: 'The Jetty', short: 'Jetty', area: 'shore', pos: [3.2, 4.6], amb: 'wind', surface: 'wood',
      nouns: 'jetty, pier, landing, slip, quay, ladder',
      desc: [
        { if: 'ch=3', say: 'Spray comes clean over the end of the jetty in sheets. Halvard’s boat is doubled up on her lines below the ladder, bucking at them like a tethered animal. You can’t stand here long. The village is north.' },
        { if: NIGHT, say: 'The jetty in the dark: black water slapping at the stones, the boat a darker shape below the iron ladder, and the cold coming off the sea like a draft from a door left open. Up the track to the north, a few lit windows in the village.' },
        { say: 'A stone jetty crusted white with salt, running out into water the color of pewter. Halvard’s boat, the Sula, knocks her fenders against the stone below an iron ladder. Behind you the sea goes on to the edge of the world. Ahead, a track climbs north into the village, and above it, on the hill, the mast stands against the low sky with its red lamps already lit.' }
      ],
      exits: { n: 'village' },
      noexit: SEA,
      listen: 'Water sucking at the stones under the jetty. Gulls, complaining. And high and thin on the wind from the hill, a note that never changes: the mast’s guy wires, singing.',
      smell: 'Salt, weed, the Sula’s diesel, and fish. Always fish.',
      verbs: { swim: { say: 'You look at the water. The water looks back. It is four degrees above freezing and it has drowned better swimmers than you.' } }
    },
    village: {
      name: 'The Village', short: 'Village', area: 'shore', pos: [3.2, 3.3], amb: 'wind', surface: 'gravel',
      nouns: 'village, houses, street, skarth village, cottages',
      desc: [
        { if: 'ch=3', say: 'Rain going sideways down the one street. A shutter somewhere banging and banging. The houses have shut their eyes. Halvard’s blue door is east; the station track goes northwest; the bog path north; the chapel northeast; the lighthouse cottage southwest; the jetty south.' },
        { if: NIGHT, say: 'The village in the dark: three lit windows out of seven, and the rest black as missing teeth. Every kitchen here has a wireless on the shelf, and every one of them will be on at three. Halvard’s blue door is east; the station track goes northwest; the bog path north; the chapel northeast; the lighthouse cottage southwest; the jetty south.' },
        { say: 'Seven stone houses with turf roofs hunched along a single street of mud and crushed shell, three of them still lived in. Nets hang drying on poles. Halvard Rask’s house is the one with the blue door, east. The station track climbs northwest; a path runs north onto the bog, another northeast to the chapel ruin; the lighthouse cottage is down to the southwest, and the jetty south.' }
      ],
      exits: { s: 'jetty', e: 'halvard', nw: 'cottage', n: 'bog', ne: 'chapel', sw: 'light' },
      noexit: NOEXIT,
      listen: [{ if: NIGHT, say: 'From behind the lit windows, wireless sets murmuring dance music from the mainland, very far away. It sounds like a party in another century.' }, { say: 'Wind in the nets. A dog barking somewhere, then thinking better of it.' }],
      smell: 'Peat smoke from the chimneys, sweet and brown. Fish. The sea.'
    },
    halvard: {
      name: 'Halvard’s House', short: 'Halvard’s', area: 'shore', pos: [4.5, 3.3], amb: 'room', surface: 'wood',
      nouns: 'halvards house, halvards, blue door, rask house, kitchen',
      desc: 'A low kitchen that is most of the house: a peat stove, a table scrubbed white, nets heaped in the corner waiting to be mended, a wireless[[shelf| on the shelf]], and on every wall, pinned up edge to edge, a child’s drawings — every one of them the mast. [[tidetable|A tide table is pinned by the door. ]]The village is back west.',
      extra: [{ if: 'tova_missing !tova_found', say: '[[small_chair|Tova’s chair is pushed back from the table. Her|Tova’s]] [[crayons|crayons are all over the floor. Her]] coat is gone from its peg.' }],
      exits: { w: 'village', out: 'village' },
      items: ['tidetable'],
      noexit: NOEXIT,
      listen: 'The stove ticking. The wireless on the shelf, turned down to a mutter.',
      smell: 'Tar, wet wool, fish, and wax crayons.'
    },
    light: {
      name: 'The Lighthouse Cottage', short: 'Light', area: 'shore', pos: [1.8, 4.3], amb: 'room', surface: 'stone',
      nouns: 'lighthouse cottage, lighthouse, dagnys, dagnys house, skarth light',
      desc: 'A whitewashed kitchen at the foot of the light tower, warm as a held breath. A rocking chair; a kitchen wireless; photographs of a broad, laughing man in a fisherman’s sweater; a barometer tapped so often its glass has gone cloudy. On the windowsill stands a carved wooden weather house with two little doors. A spiral stair goes up to the lantern. The village is northeast.',
      exits: { ne: 'village', u: 'lantern' },
      noexit: NOEXIT,
      listen: 'The kitchen clock. The kettle thinking about it. Above you, the slow grind of the lamp’s clockwork, turning.',
      smell: 'Kerosene, strong tea, and coal-tar soap.'
    },
    lantern: {
      name: 'The Lantern', short: 'Lantern', area: 'shore', pos: [0.8, 4.3], amb: 'tower', surface: 'stone',
      nouns: 'lantern, lantern room, top of the light, gallery',
      desc: [
        { if: NIGHT, say: 'The top of the light: a cage of glass around the great lamp and its lens, turning on clockwork, throwing its beam out over the sea and back over the island and out again. From up here you can see every light on Skarth: the red lamps on the mast, the dome glowing like a skull lit from inside, the weather station, three windows in the village. Dagny’s chair faces inland, not out to sea. The stair goes down.' },
        { say: 'The top of the light: a cage of glass around the great lamp and its lens, slowly turning on its clockwork. From up here the whole of Skarth lies spread out like a map: the village, the brown bog, the mast and the white dome on the high ground, the drowned harbor at the north end. A chair faces inland, not out to sea. The stair goes down.' }
      ],
      exits: { d: 'light' },
      noexit: [{ say: 'Only glass that way, and a long drop.' }],
      listen: 'The clockwork. The lamp’s flame, hissing in its mantle. Wind on the glass, trying every pane in turn.',
      smell: 'Hot brass and kerosene.'
    },
    // ------------------------------------------------ the station
    cottage: {
      name: 'The Keeper’s Cottage', short: 'Cottage', area: 'station', pos: [1.8, 2.4], amb: 'room', surface: 'wood',
      nouns: 'keepers cottage, station cottage, runes cottage, operators cottage, cottage',
      desc: 'Rune Aske’s cottage, and now yours: one room and a bunk, a black iron stove, a table[[chair| with one chair pushed in neatly]], and a desk under a window that looks up the hill at the mast. On the desk, a chessboard with a game half played. Everything is very tidy, the way a room is tidy when its owner meant to come back. The mast field is north; the track runs down southeast to the village.',
      extra: [{ if: 'at:note:cottage', say: 'On the table, squared up with its edge, an envelope: TO MY RELIEF.' }],
      exits: { n: 'mast', se: 'village' },
      items: ['note', 'alphabet'],
      noexit: NOEXIT,
      listen: 'The clock on the wall. Nothing else. A house nobody has spoken in for five days.',
      smell: 'Pipe tobacco, old and sweet. Kerosene. And under it the damp coming back into a house nobody has kept warm.'
    },
    mast: {
      name: 'The Mast Field', short: 'Mast', area: 'station', pos: [1.8, 1.2], amb: 'wind', surface: 'grass',
      nouns: 'mast field, field, hill, hilltop',
      desc: [
        { if: 'ch=3 !solved:generator', say: 'The storm has its hands on the mast. Every red lamp on it is out. A black scorch runs down one leg to the concrete where the lightning came to ground, and the air smells struck, like a match. The steel door into the bunker has blown open and bangs against its stop. The cottage is south; the bog east.' },
        { say: 'A field of wet grass on the hilltop, and planted in the middle of it, the mast: a lattice of gray steel three hundred feet tall, red lamps at its joints, held up by guy wires that fan out to concrete anchors and hum in the wind. At its foot, a concrete hump with a steel door in it: the bunker. By the east anchor, a square iron hatch in the grass. The cottage is south; the bog east.' }
      ],
      extra: [
        { if: 'bunker_open ch!=3', say: 'The bunker door stands open on a stair going down.' },
        { if: 'bunker_open ch=3 solved:generator', say: 'The bunker door stands open on a stair going down.' },
        { if: '!bunker_open', say: 'The bunker door is shut.' }
      ],
      exits: {
        d: { to: 'bunker', if: 'bunker_open', fail: [{ say: 'The steel door at the foot of the mast is shut and locked. (You have the station keys: *unlock door*.)' }] },
        in: { to: 'bunker', if: 'bunker_open', fail: [{ say: 'The steel door at the foot of the mast is shut and locked. (You have the station keys: *unlock door*.)' }] },
        s: 'cottage', e: 'bog'
      },
      noexit: NOEXIT,
      listen: 'The guy wires, singing. It goes into your teeth.',
      smell: 'Wet grass, cold iron, and ozone, faintly, as if something has been burning that can’t burn.'
    },
    bunker: {
      name: 'The Transmitter Hall', short: 'Bunker', area: 'station', pos: [0.6, 1.2], amb: 'static', surface: 'stone',
      nouns: 'transmitter hall, bunker, hall, transmitter room, radio room',
      desc: [
        { if: 'power_out', say: 'Dark. Your flashlight finds the gray transmitter cabinets, dead and ticking as they cool; the tape deck, stopped; the desk; the clock with its red hand stopped at nineteen minutes past two. Without the hum, the silence down here has weight. Steps go down to the engine room. The stair to the mast field is behind you.' },
        { say: 'A long concrete room under the hill, painted the green of old hospitals and warm from the valves. Gray transmitter cabinets the height of a man run down one wall, humming. A tape deck with reels the size of dinner plates sits under a clock with a red second hand. On the steel desk, a gray monitor receiver with a pair of headphones. A grille in the floor breathes up diesel warmth from the engine room below. Steps go down; the stair goes up to the mast field.' }
      ],
      extra: [{ if: 'log_gone', say: 'The desk is bare where the logbook was. Black peat footprints, drying gray at the edges, go from the door to the desk and back.' }],
      exits: { u: 'mast', out: 'mast', d: 'engine' },
      items: ['logbook'],
      noexit: [{ say: 'Concrete, and behind the concrete, the hill.' }],
      listen: [
        { if: 'power_out', say: 'Nothing. Your own breath. Water dripping somewhere. And, very faintly, from up the stair, the storm.' },
        { if: 'ch=1 broadcast_done !clue:marit', say: 'Under your feet, through the grille: someone weeping, trying not to be heard.' },
        { say: 'The valves hum. Under that, the generator below, thudding like a big slow heart. In the headphones on the desk, tiny and far away, static.' }
      ],
      smell: 'Hot dust on the valves, warm insulation, and diesel coming up through the grille.'
    },
    engine: {
      name: 'The Engine Room', short: 'Engine', area: 'station', pos: [0.6, 2.4], amb: 'engine', surface: 'stone',
      nouns: 'engine room, generator room, basement, engine',
      desc: [
        { if: 'power_out', say: 'Pitch dark but for your flashlight. The station’s big diesel generator squats on its concrete bed, silent, smelling hot. The control panel on the wall is a row of dead needles and switches. In the far corner, the little iron door of the cable tunnel. The steps go up to the hall.' },
        { say: 'A low room full of noise: the station’s diesel generator, green and enormous, thudding on its concrete bed. A control panel of dials and switches; fuel tanks along one wall; a workbench; and in the far corner, at knee height, a small iron door: the cable tunnel, which runs out under the field to the foot of the mast. The steps go up to the hall.' }
      ],
      exits: { u: 'bunker' },
      noexit: [{ say: 'Concrete, and behind the concrete, the hill.' }],
      listen: [{ if: 'power_out', say: 'Your own breathing, loud. The hot engine ticking as it cools.' }, { say: 'The generator. You feel it in your feet more than you hear it.' }],
      smell: 'Diesel and hot oil.'
    },
    // ------------------------------------------------ the moor
    bog: {
      name: 'The Peat Bog', short: 'Bog', area: 'moor', pos: [3.3, 1.8], amb: 'fog', surface: 'grass',
      nouns: 'bog, peat bog, moor, marsh, peat, cuttings',
      desc: [
        { if: 'body_found', say: 'The bog, after. The flooded cutting lies black and flat again, as if nothing had ever come up out of it. Boot prints all round its edge, and the drag mark where you brought him out. The mast is west; the dome north; the chapel east; the village south.' },
        { if: 'ch=3', say: 'The bog in the storm: every cutting brimming, the path of flat stones awash, rain hissing on black water. Your flashlight beam stops a yard in front of you like a hand against a wall. The mast is west; the dome north; the chapel east; the village south.' },
        { if: NIGHT, say: 'Black ground and blacker water. The flat stones of the path show pale in your flashlight, and either side of them the old peat cuttings lie flooded and perfectly still, holding the stars. The mast’s red lamps hang in the west; the dome glows to the north; the chapel is east; the village south.' },
        { say: 'Brown bog in every direction, cut into steps and trenches where peat has been dug for three hundred years: stacks of drying turves, tufts of bog cotton, and the old cuttings, flooded, with water black as ink lying perfectly still in them. A path of flat stones wanders across. The mast is west; the dome north; the chapel east; the village south.' }
      ],
      exits: { w: 'mast', n: 'dome', e: 'chapel', s: 'village' },
      noexit: [{ say: 'Off the path? On this bog? You’d go in to the waist in three steps, and nobody would hear you.' }],
      listen: 'Nothing. That’s the strange thing. The wind drops on the bog, and a silence comes up out of the ground.',
      smell: 'Peat: sweet, old and cold, like a cellar.',
      verbs: { swim: { say: 'No. Nobody swims in a bog. People go into a bog, and that’s different.' } }
    },
    dome: {
      name: 'The Radar Dome', short: 'Dome', area: 'moor', pos: [3.3, 0.5], amb: 'tower', surface: 'stone',
      nouns: 'radar dome, dome, radar, radar station',
      desc: 'Inside the white dome, a hollow of ribs and humming: the radar scanner turning overhead in the dark of the crown, and below it a console with a round green screen where a bright line sweeps and sweeps. Beside the console stands a big plotting board of frosted glass, ruled with range rings, where contacts are marked in grease pencil and wiped away. The radar log hangs on a hook; the main switch is on the wall. The weather station is east; the bog south.',
      exits: { s: 'bog', e: 'weather' },
      noexit: NOEXIT,
      listen: 'The scanner overhead, turning: a soft thrum and a click every time round.',
      smell: 'Warm electronics and resin.'
    },
    weather: {
      name: 'The Weather Station', short: 'Weather', area: 'moor', pos: [4.7, 0.5], amb: 'wind', surface: 'wood',
      nouns: 'weather station, weather hut, met hut, hut, station hut',
      desc: 'A wooden hut on stilts at the island’s highest, barest point, roped down against the wind. Inside: a barograph inking its slow line on a drum, a desk stacked with gray pads of WEATHER FORM 3, a transmitter for sending the observations to the mainland, a pot-bellied stove, and by the door a row of pegs with a duffel coat and oilskins, and a pair of boots. Outside, a white louvered box on legs, and a mast on the roof with spinning anemometer cups. The dome is west; a path goes down east to the Drowned Harbor.',
      exits: { w: 'dome', e: 'harbor' },
      noexit: NOEXIT,
      listen: 'The anemometer cups on the roof, whirring. The barograph’s clockwork ticking.',
      smell: 'Coffee, coal, and wet wool.'
    },
    harbor: {
      name: 'The Drowned Harbor', short: 'Old Harbor', area: 'moor', pos: [6.1, 0.9], amb: 'river', surface: 'stone',
      nouns: 'drowned harbor, old harbor, harbor, bay, shingle',
      desc: 'A U-shaped bay with a sand bar across its mouth, where the old village of Skarth stood until the surge of 1881 took it in one night. At low water you can see it under the surface: roof beams, a doorstep, the line of a street, all furred green and very still. A roofless harbor master’s hut on the shingle. Out at the mouth, the bar, white with breaking water. The path climbs west to the weather station; the chapel is south.',
      exits: { w: 'weather', s: 'chapel' },
      noexit: SEA,
      listen: 'The bar, roaring softly, and under it the water in the bay lapping at the drowned doorsteps.',
      smell: 'Weed, cold salt, and something older.',
      first: { say: 'You stand on the shingle a long time, looking down at a doorstep under the water, with a step worn hollow in the middle by people who went in and out for two hundred years.' },
      verbs: { swim: { say: 'Down there among the drowned houses? You think of the doorsteps, and of who might be standing in the doorways, and you stay on the shingle.' } }
    },
    chapel: {
      name: 'The Chapel Ruin', short: 'Chapel', area: 'moor', pos: [5.0, 2.2], amb: 'wind', surface: 'stone',
      nouns: 'chapel ruin, chapel, ruin, church',
      desc: [
        { if: 'body_found', say: 'Four walls and no roof, and the sky over it. On the altar stone, under an old brown sail, lies Rune Aske, with a candle burning at his head in a jam jar against the wind. The kitchen chair stands beside him. The bog is west; the village southwest; a path runs north to the Drowned Harbor.' },
        { say: 'Four walls and no roof: a chapel left to the weather a hundred years ago. Grass grows in the aisle. The altar is a single slab of stone with a candle stub on it, and before it stands a kitchen chair where someone has sat, often, for a long time. Through the empty east window, the sea. The bog is west; the village southwest; a path runs north to the Drowned Harbor.' }
      ],
      exits: { w: 'bog', sw: 'village', n: 'harbor' },
      noexit: NOEXIT,
      listen: 'Wind over the walls, with nothing to stop it. In the gaps, the sea.',
      smell: 'Wet stone, candle wax, and very faintly, old incense, soaked into the walls.',
      verbs: { pray: { say: 'You stand at the altar a while. Nothing answers. On Skarth, that’s almost a comfort.' } }
    }
  };

  // ================================================================ ITEMS
  var ORDERS_TEXT = 'THE DIRECTORATE — RELIEF ORDERS.\n“Proceed to Hydrographic Relay Station 4, Skarth, and relieve the operator, R. Aske, whose tour ends 19 December. R. Aske has missed every sked since 0800 on 15 December. Ascertain his whereabouts.\nMaintain the 0300 schedule on 4625 kHz without fail. Read the station log. Report at the 0800 sked.\nAn emergency pad, 4-R, is issued herewith under seal, the twin of the operator’s. Open on instruction, or on loss of the operator.\nDo not discuss the station with the islanders. The supply boat returns on 2 January.”';
  var NOTE_TEXT = 'An envelope addressed TO MY RELIEF in a square, careful hand. Inside, one sheet:\n“Welcome to Skarth. Three things.\n1. The monitor receiver reads fifteen high. Whatever frequency you want, set it fifteen above. I have been meaning to have it seen to for six years.\n2. The generator is an old lady and likes to be asked properly: feed her, prime her, ease her, swing her, drop her, wake her, give her the house. In that order, or she sulks.\n3. Be kind to Tova Rask. She is eight, and she draws the mast, and she is cleverer than the rest of us put together.\nThe log is on the desk in the hall. Read it. — R. A.”\nUnder the initials, in other ink, as if added later and in a hurry: “Don’t trust what answers.”';
  var LOG_TEXT = 'STATION 4 — LOG — DECEMBER 1974. Rune’s square hand, a line a night:\n“1st. 0300 sched sent, reel 12, 31 grps. Quiet.\n2nd. 0300 sent. 0305 ANSWER — 4 grps, voice, a woman. Strong. Near.\n5th. 0300 sent. 0305 ANSWER, 4 grps. Strong. NEAR.\n9th. 0305 ANSWER. Same voice.\n12th. 0305 ANSWER. Same. Not from over the sea. I am sure of it now.\n14th. 2340. Storm. Glass at 968 and falling. Reel 13 laced for tonight. All well.”\nAfter that, nothing. Flicking back, the ANSWERS begin in October, every few nights. Before October there are none in twelve years.';
  var PAD_SEALED = 'A flat envelope of gray card, sealed with the Directorate’s gray wafer and stamped: EMERGENCY PAD 4-R. TWIN HELD BY THE OPERATOR. OPEN ON INSTRUCTION OR ON LOSS OF THE OPERATOR.';
  var PAD_TEXT = 'EMERGENCY PAD 4-R — SHEET 1 OF 30. Eight groups of key, printed small:\n' + OTP_KEY + '\nAnd under them, the method, in the Directorate’s flat capitals: “TO READ: TAKE THE KEY FROM THE MESSAGE, DIGIT BY DIGIT, WITHOUT BORROWING (3 − 7 = 6). READ THE RESULT IN PAIRS: 01 = A, 02 = B … 26 = Z. BURN AFTER USE.”';
  var TIDE_TEXT = 'A chandler’s calendar card: SKARTH — HIGH WATER — DECEMBER 1974. Down the column, the times. Sat 14th: 03.30 and 15.52. Sun 15th: 04.14 and 16.38… Fri 20th: 08.21 and 20.47. Sat 21st: 09.05 and 21.30.\nAt the bottom, in Halvard’s heavy pencil: “OLD HARBOR BAR — SHOAL BOATS ONLY — FROM 20 MIN BEFORE HIGH WATER TO 40 AFTER. NOT OTHERWISE. NOT EVER.”';
  function nightLogText(ctx) {
    var St = ctx.S;
    var t = 'STATION 4 — NIGHT LOG, 20 DEC 1974. Your own hand, a little shaky.\n“0300. Schedule sent, reel 13: 31 groups, as usual. End tone 0304.\n0304. After the tone, a splice, and the same voice: 8 groups more —\n' + OTP_CIPHER + '\nthen, in pairs: ' + namePairs(St).join(' ') + '.\n0308. ANSWER. A woman, not the same woman. Strong, near. 4 groups —\n' + ANS_CIPHER + '”';
    if (St.solved.otp) t += '\nUnder the eight groups, in pencil: A WOMAN ANSWERS. ASK TOVA.';
    if (St.flags.answer_read) t += '\nUnder the answer, in pencil: RELIEF HERE.';
    ctx.say(t);
  }

  // The keys work on whatever lock is in front of you (the rules are defined with the features below).
  function KEYS(ctx) {
    var r = ctx.S.p[ctx.me].room;
    if (r === 'mast') ctx.say(DOOR_OPEN);
    else if (r === 'weather') ctx.say(EDDA_DRAWER);
    else ctx.say('There’s no lock here that these keys fit. The big steel one is for the bunker door, at the foot of the mast.');
  }
  var WXPAD_TEXT = 'A thin booklet of sheets cut down from the gray pads of WEATHER FORM 3 — the printed boxes for wind and pressure still show on the backs — and on the fronts, in rows, typed five-figure groups. A one-time pad, home-made. Eleven sheets used and torn out to the stub. One sheet torn out of the middle, raggedly, by a smaller, clumsier hand. The next unused sheet begins: ' + ANS_KEY + '.';
  S.items = {
    orders: {
      name: 'relief orders', article: 'your', nouns: 'orders, relief orders, papers, directorate orders, my orders', art: 'envelope',
      desc: { do: 'set:read_orders clue:person:rune', say: ORDERS_TEXT },
      keep: { say: 'Your orders stay with you. Someone, someday, will ask to see them.' }
    },
    keyring: {
      name: 'station keys', article: 'the', nouns: 'keys, key, key ring, keyring, station keys, ring of keys, met key', art: 'keyring',
      desc: 'Rune Aske’s spare keys on a ring of brass wire, each with a card tag in a square hand: COTTAGE. BUNKER — the big one, steel. ENGINE. And a small brass one: MET HUT. Halvard pressed them into your hand in the boat. {@halvard}“He leaves his spare set with me,” he said, and then, after a long time: {@halvard}“He’s not been seen since Saturday.”',
      keep: { say: 'The keys stay with you. On Skarth, they’re the closest thing you have to a friend.' },
      verbs: { unlock: KEYS, use: KEYS, open: KEYS, 'unlock:bunkerdoor': KEYS, 'use:bunkerdoor': KEYS, 'open:bunkerdoor': KEYS, 'unlock:edesk': KEYS, 'use:edesk': KEYS, 'open:edesk': KEYS }
    },
    pad: {
      name: 'emergency pad', nouns: 'pad, emergency pad, sealed pad, one time pad, onetime pad, wafer, key pad', art: 'otpad',
      desc: [{ if: 'pad_open', say: PAD_TEXT }, { say: PAD_SEALED }],
      keep: { say: 'You don’t let the pad out of your hand. Nobody else may ever see it.' },
      verbs: {
        open: [{ if: 'pad_open', say: 'It’s open. ' + PAD_TEXT }, { do: 'set:pad_open note:method sfx:paper', say: 'Loss of the operator. You break the gray wafer with your thumbnail. Inside, a booklet of thin sheets, each a page of printed digits.\n' + PAD_TEXT }],
        read: [{ if: 'pad_open', say: PAD_TEXT }, { say: PAD_SEALED + ' (*open pad*, if you mean to.)' }],
        'use:nightlog': [{ do: 'run:decode' }],
        combine: [{ do: 'run:decode' }]
      }
    },
    flashlight: {
      name: 'flashlight', nouns: 'flashlight, torch, electric torch, beam', art: 'flashlight',
      desc: 'A heavy rubber flashlight, Directorate issue, with a fresh battery and a beam like a white stick.',
      keep: { say: 'You are not letting go of the only light you have.' },
      verbs: {
        light: { say: 'You click it on and off. The beam jumps out and is swallowed. You use it without thinking, wherever it’s dark.' },
        turn: { say: 'You click it on and off. The beam jumps out and is swallowed. You use it without thinking, wherever it’s dark.' },
        use: { say: 'You use it without thinking, wherever it’s dark. (To look at something closely, *examine* it.)' }
      }
    },
    note: {
      name: 'handover note', nouns: 'note, handover note, envelope, to my relief, runes note, letter from rune', art: 'note',
      desc: { do: 'set:read_note note:rhyme', say: NOTE_TEXT }
    },
    alphabet: {
      name: 'alphabet card', nouns: 'card, alphabet card, alphabet, key card, weather alphabet, tovas alphabet', art: 'raincard',
      hidden: '!drawer_open',
      desc: { do: 'set:read_alphabet', say: 'A file card in Rune’s hand, headed T.’S WEATHER LETTERS — OUR SECRET. Twenty-six little pictures in four rows, a letter under each: a raindrop for A, two drops for B, three for C, a cloud for D, a cloud with a drop for E, and so on — a sun for J, a crescent moon for L, a star for N, a rainbow for O, a snowflake for R, a lightning bolt for S, an umbrella for T, hail for U, waves for W, a sunset for Z. (With this card in your pocket, the weather letters read themselves.)' }
    },
    logbook: {
      name: 'station logbook', nouns: 'logbook, log, log book, station log, station logbook, december log', art: 'logbook',
      take: false, fixedText: 'The log lives on the desk. That is the first rule of every station in the Directorate, and it is printed on the cover.',
      desc: { do: 'set:read_log clue:answers', say: LOG_TEXT }
    },
    nightlog: {
      name: 'night log', nouns: 'night log, log sheet, night log sheet, groups, my log, extra groups', art: 'nightlog',
      desc: nightLogText,
      keep: { say: 'You fold the night log back into your pocket. It doesn’t leave you.' },
      verbs: { decode: [{ do: 'run:decode' }], 'use:pad': [{ do: 'run:decode' }], 'use:wxpad': [{ do: 'run:answer' }], combine: [{ do: 'run:decode' }], solve: [{ do: 'run:decode' }] }
    },
    drawing: {
      name: 'Tova’s drawing', nouns: 'drawing, tovas drawing, picture, crayon drawing, weather letters, letters, glyphs, row of pictures', art: 'crayon',
      desc: [
        { if: 'solved:glyphs', say: 'Tova’s drawing: the mast in black and red, very tall, and the bog in brown, and along the bottom her row of little weather pictures. You can read them now. They say: WEATHER HOUSE. On the other side of the sheet, typed, rows of five-figure groups.' },
        { do: 'puzzle:glyphs', say: 'A crayon drawing on the back of a WEATHER FORM 3: the mast in black and red, enormously tall, and the bog in brown at its foot. Along the bottom, carefully, in a row, a line of little weather pictures — waves, clouds, a raindrop, an umbrella, a snowflake, a rainbow, a lightning bolt — with a gap in the middle, like two words.\nYou turn it over. The front of the sheet is typed, edge to edge, in rows of five-figure groups. One edge is torn, raggedly.' }
      ],
      verbs: { decode: { do: 'puzzle:glyphs', say: 'You look at the weather pictures again.' } }
    },
    wxpad: {
      name: 'weather-form sheets', article: 'some', nouns: 'sheets, weather form sheets, weather forms, form sheets, booklet, home made pad, homemade pad, pad sheets', art: 'wxforms',
      desc: [
        { if: 'has:drawing', say: WXPAD_TEXT + '\nYou lay Tova’s drawing against the stub of the missing sheet. The torn edges fit like a key in a lock. The proof has been in a child’s crayon drawing all along: on the back of the one sheet that could convict its owner.' },
        { say: WXPAD_TEXT }
      ],
      keep: { say: 'You keep them. They’re all the proof there is.' },
      verbs: { 'use:nightlog': [{ do: 'run:answer' }], combine: [{ do: 'run:answer' }] }
    },
    toggle: {
      name: 'horn toggle', nouns: 'toggle, horn toggle, button, cord, broken cord', art: 'toggle',
      desc: 'A toggle of brown horn the length of your finger, on a loop of hemp cord snapped off short. Off a duffel coat. Rune’s own toggles are all on his coat. He tore this one off someone else’s.',
      keep: { say: 'You keep it. It’s the last thing Rune Aske held on to.' }
    },
    tidetable: {
      name: 'tide table', nouns: 'tide table, tides, tide card, calendar card, chandlers card, high water', art: 'tidetable',
      desc: [{ if: 'clue:ghost_plot has:tidetable !solved:bar', say: TIDE_TEXT + '\nYou think of the three marks on the plotting board.', do: 'puzzle:bar' }, { say: TIDE_TEXT }],
      take: [{ if: 'here:halvard', do: 'give:tidetable', say: 'You unpin the tide table.\n@halvard: Take it. I know them by heart.' }, { do: 'give:tidetable', say: 'You unpin the tide table from beside the door.' }]
    },
    bottle: {
      name: 'square bottle', nouns: 'bottle, square bottle, gin, spirits, federation gin, wolf', art: 'bottle',
      desc: 'A square bottle of clear spirit, with a label in the Federation tongue: a black ship and a running wolf. Unstamped, untaxed and unlawful. There are eleven more just like it under Halvard’s nets.'
    },
    letter: {
      name: 'camp letter', nouns: 'letter, camp letter, photograph, photo, kolm, gray letter', art: 'envelope',
      desc: { do: 'clue:aron', say: 'A letter on thin gray paper, censored in places with black ink and postmarked KOLM:\n“Dear Eddi, I am well. They let us write once a month now. Do what they ask and I will be home by summer. They promise it. Your brother, A.”\nFolded inside, a photograph: a young man with Edda’s eyes, squinting into sun, a camera round his neck. On the back, in her hand: ARON. 1970. BEFORE.' }
    },
    buckle: {
      name: 'satchel buckle', nouns: 'buckle, satchel buckle, brass buckle, satchel', art: 'buckle',
      desc: 'A brass buckle from a satchel strap, blackened by fire. Stamped into the tongue: R. A.'
    }
  };

  // ================================================================ FEATURES
  var DOOR_OPEN = [
    { if: 'bunker_open', say: 'The bunker door is open. The stair goes down.' },
    { if: '!has:keyring', say: 'It’s locked, and you have no key.' },
    { do: 'set:bunker_open sfx:unlock', say: 'The big steel key turns hard, and then all at once. The door swings out on a breath of warm air that smells of hot dust and diesel, and a concrete stair goes down into green light and a deep, steady hum.' }
  ];
  var RECEIVER = [
    { if: 'ch=0 !solved:tune', do: 'puzzle:tune', say: 'You sit down at the receiver and take hold of the frequency dials.' },
    { do: 'run:listen' }
  ];
  var GEN_PANEL = [
    { if: 'power_out', do: 'puzzle:generator', say: 'You stand at the dead panel with the flashlight in your teeth. Feed her, prime her, ease her, swing her, drop her, wake her, give her the house.' },
    { say: 'The generator thuds away steadily. You don’t touch what works.' }
  ];
  var ROPE_HEAP = [
    { if: 'solved:lines', say: 'The spare lines are flaked down along the stones, clear and ready. You leave them that way.' },
    { do: 'puzzle:lines', say: 'You crouch at the head of the ladder and take hold of the first line.' }
  ];
  var WEATHER_HOUSE = [
    { if: 'has:wxpad', say: 'The hollow in the base of the weather house is empty now. The little woman with her umbrella stays inside; the little man with his pipe stays out.' },
    { if: 'solved:glyphs', do: 'give:wxpad clue:wxpad sfx:slide', say: 'You turn the weather house over. Now you know to look, the base is a separate piece of wood, a fraction proud of the rest; it slides, stiffly, and comes away. Inside is a hollow the size of a cigarette case, and in it, folded small, a booklet of thin sheets cut from WEATHER FORM 3, typed in rows of five-figure groups.\nDagny watches you do it from her chair, and says nothing at all, which from Dagny is a great deal.' },
    { say: 'You turn the little house over in your hands. Carved pine, painted, a toy for grown-ups: the woman with the umbrella comes out for rain, the man with the pipe for fair. Today she’s out. You put it back on the sill.' }
  ];
  var DRAWER = [
    { if: 'drawer_open', say: 'The drawer is open: pencils, a pipe cleaner, string — and the card, if you haven’t taken it.' },
    { do: 'set:drawer_open sfx:slide', say: 'The desk drawer sticks, then gives. Pencils, pipe cleaners, a ball of string, a chess problem cut out of a mainland paper — and a file card in Rune’s hand: T.’S WEATHER LETTERS — OUR SECRET.' }
  ];
  var EDDA_DRAWER = [
    { if: 'here:edda', say: 'Edda is sitting right there. You keep your hands to yourself.' },
    { if: 'edda_drawer', say: 'The drawer is open. Inside, forms and pencils, and nothing else of hers.' },
    { if: '!has:keyring', say: 'It’s locked.' },
    { do: 'set:edda_drawer give:letter sfx:unlock', say: 'The small brass key tagged MET HUT turns in the lock. The Directorate owns this desk, after all. Under a stack of blank forms lies a letter on thin gray paper, postmarked KOLM, and folded inside it, a photograph. You take them.' }
  ];
  var STOVE_ASH = [
    { if: 'ch<4', say: 'A pot-bellied stove, glowing red at the seams. Edda keeps it hot day and night.' },
    { if: 'has:buckle', say: 'The stove has gone cold. You have raked out everything there was to find.' },
    { do: 'clue:charred give:buckle', say: 'The stove has burned down to gray ash and a few embers. You rake through it with the poker. Most of what burned here is paper, and paper leaves nothing. But not all. Out of the ash comes the spine of a ledger, charred black, with the last of its gold lettering: …MBER 1974. And a brass buckle from a satchel strap, blackened, stamped R. A.' }
  ];
  var BODY = [
    { if: 'has:toggle', say: 'Rune Aske, under the sail. The peat has stained his skin and his gray beard the color of tea. His watch says two minutes to three, and always will. His right hand lies open now where you opened it.' },
    { do: 'clue:body clue:toggle give:toggle sfx:reveal', say: 'Eskil draws back the sail.\nRune Aske was a big, gray-bearded man of fifty-two, and the peat has kept him. The cold brown water has stained his skin and his beard the color of tea, but he is whole. There is no wound on him that you can find, no mark on his head: only peat in his mouth. He went into that cutting alive.\nHe is wearing his duffel coat, all four horn toggles fastened. His satchel is gone; only the strap’s broken ring is still on his belt. His wristwatch has stopped at two minutes to three.\nHis right hand is closed tight. It takes both of yours to open it. In it lies a horn toggle on a broken loop of cord — off a duffel coat. Not his. His are all there. You take it.' }
  ];
  var PLOT = [
    { if: 'clue:ghost_plot', say: 'In the flashlight’s glancing beam, the ghosts are still there under the clean marks: on the bearing of the Drowned Harbor, 02.10 — 7½ mi; 02.20 — 6 mi; 02.30 — 4½ mi. Then nothing, until the morning.' },
    { if: 'ch>=4', do: 'clue:ghost_plot', say: 'You hold the flashlight low and flat against the glass, the way you’d look for fingerprints, and the plotting board fills with ghosts: every grease-pencil mark ever made and wiped leaves its faint, oily shadow. Most are old. But on the bearing of the Drowned Harbor there are three in a line, each labeled in a small neat hand:\n02.10 — 7½ mi.  02.20 — 6 mi.  02.30 — 4½ mi.\nAfter that, nothing on that bearing until 09.00 on the fifteenth. Something was coming in toward the old harbor on the storm night, steady as a clock, and at half past two the radar went blind.',
      then: [{ if: 'here:edda', say: 'Behind you, the scanner thrums round. When you turn, Edda Varn is bent over her log at the console, writing very neatly, and does not look up.' }] },
    { say: 'A big board of frosted glass, ruled with range rings and bearings, wiped clean. A grease pencil hangs on a string. In daylight it shows nothing at all.' }
  ];

  S.features = {
    // the jetty
    ropeheap: {
      room: 'jetty', name: 'heap of spare rope', nouns: 'heap of spare rope, heap of rope, spare rope, spare lines, rope heap, heap, tangle, coils', chipLabel: 'Look at the spare rope', chipCmd: 'examine spare rope',
      desc: [
        { if: 'solved:lines', say: 'The Sula’s spare lines, flaked down along the stones in clean runs, the way a seaman leaves them.' },
        { do: 'puzzle:lines', say: 'A heap of rope at the head of the ladder: the Sula’s spare lines, red, blue, yellow, green and tarred black, every one through every other, the way rope gets when it’s thrown down in a hurry, in the dark.' }
      ],
      verbs: { untangle: ROPE_HEAP, search: ROPE_HEAP, take: ROPE_HEAP, pull: ROPE_HEAP, use: ROPE_HEAP, tie: ROPE_HEAP, open: ROPE_HEAP }
    },
    sula: { room: 'jetty', name: 'Halvard’s boat', nouns: 'boat, sula, halvards boat, fishing boat, fenders', chip: false, desc: 'The Sula: thirty feet of tarred planking and a diesel that coughs, painted blue a long time ago. Her name is lettered on the bow in a child’s hand: SULA. Tova did that, you’d guess.', verbs: { take: stay('You came in her. She isn’t going anywhere until Halvard says so.'), go: stay('The supply boat is due on the second of January. Until then, the Sula goes where Halvard goes, and Halvard isn’t going.') } },
    sea: { room: ['jetty', 'harbor', 'chapel'], name: 'the sea', nouns: 'sea, water, waves, ocean', chip: false, desc: 'The sea, gray to the edge of the world. Somewhere out there, past the curve of it, is the Federation. On clear nights, Halvard said in the boat, you can see their lights.' },
    // the village
    nets: { room: 'village', name: 'nets', nouns: 'nets, poles, drying nets', chip: false, desc: 'Nets hung to dry on poles, stiff with salt, mended with every color of twine.' },
    step: { room: 'village', name: 'chalk drawing', nouns: 'step, doorstep, chalk, chalk drawing, mast drawing', if: 'ch=0', desc: 'On the doorstep of the blue door, in white chalk, a drawing of the mast: very tall, every red lamp marked with a red stub of crayon, and at the foot of it, small, a stick figure with its arms out. Not waving. Reaching.' },
    // Halvard's house
    drawings: {
      room: 'halvard', name: 'drawings', nouns: 'drawings, pictures, walls, wall of drawings, black drawing, newest drawing', chipLabel: 'Look at the drawings', chipCmd: 'examine drawings',
      desc: [
        { if: 'ch>=3', do: 'set:saw_drawing13', say: 'Dozens of drawings, every one of them the mast: in sun, in snow, at night with its red lamps, with gulls, with the dome beside it like an egg. The newest, at the end of the row, is different. Black crayon pressed so hard it shines: the mast, and below it a sheet of black water, and under the water a man lying on his back with one hand up. In the corner, in Halvard’s careful capitals: TOVA — FRI 13 DEC.\nThe day before the storm.' },
        { say: 'Dozens of drawings, every one of them the mast: in sun, in snow, at night with its red lamps, with gulls, with the dome beside it like an egg. Some are dated in Halvard’s careful capitals. They go back years. She has drawn it every single day.' }
      ]
    },
    hstove: { room: 'halvard', name: 'peat stove', nouns: 'stove, peat stove, fire', chip: false, desc: 'A peat stove, burning low and sweet.' },
    hwireless: { room: 'halvard', name: 'Halvard’s wireless', nouns: 'wireless, radio, set, halvards set, receiver', chip: false, desc: 'A battered marine set that can listen on the fishing bands and the coastguard and, if you know where, on 4625. Halvard knows where.' },
    hnets: {
      room: 'halvard', name: 'heaped nets', nouns: 'heaped nets, corner, crates, net pile', chip: false,
      desc: 'A heap of nets in the corner, waiting for mending. They sit oddly, humped over something square.',
      verbs: { search: [{ if: 'found_gin', say: 'Twelve crates of square bottles under the nets. You’ve seen them.' }, { do: 'set:found_gin place:bottle', say: 'You lift a corner of the nets. Underneath, crates — twelve of them, stenciled in the Federation tongue — and in each, square bottles packed in straw. One is loose on top.' }], open: [{ if: 'found_gin', say: 'You’ve seen what’s under there.' }, { do: 'set:found_gin place:bottle', say: 'You lift a corner of the nets. Underneath, crates — twelve of them, stenciled in the Federation tongue — and in each, square bottles packed in straw. One is loose on top.' }] }
    },
    // the lighthouse
    weatherhouse: {
      room: 'light', name: 'weather house', nouns: 'weather house, weatherhouse, little house, toy house, carved house, little doors', chipLabel: 'Look at the weather house', chipCmd: 'examine weather house',
      desc: [
        { if: 'solved:glyphs !has:wxpad', say: 'A little carved house with two doors and a painted roof: a woman with an umbrella comes out for rain, a man with a pipe for fair, swung on a twist of gut that tightens in the damp. You look at its base. Now that you know what you’re looking for, it’s a separate piece, a fraction proud of the rest. (*search* it, or *open* it.)' },
        { say: 'A little carved house with two doors and a painted roof: a woman with an umbrella comes out for rain, a man with a pipe for fair, swung on a twist of gut that tightens in the damp. The woman is out. She is nearly always out on Skarth.' }
      ],
      verbs: { search: WEATHER_HOUSE, open: WEATHER_HOUSE, turn: WEATHER_HOUSE, take: WEATHER_HOUSE, push: WEATHER_HOUSE, pull: WEATHER_HOUSE }
    },
    photos: { room: 'light', name: 'photographs', nouns: 'photographs, photos, pictures, leif, man, laughing man', chip: false, desc: 'A broad man in a fisherman’s sweater, laughing at whoever held the camera. In one he holds up a fish as long as his arm. In the last, he stands on the jetty with a young Dagny, both squinting into wind. Written under it: L. & D., 1955.' },
    dwireless: { room: 'light', name: 'kitchen wireless', nouns: 'wireless, radio, kitchen wireless, set', chip: false, desc: 'A kitchen wireless with a cracked dial, the pointer parked at 4625.' },
    // the lantern
    lamp: { room: 'lantern', name: 'great lamp', nouns: 'lamp, great lamp, lens, light, mantle, clockwork', chip: false, desc: 'A kerosene mantle inside a lens of stepped glass rings as tall as you, turning on clockwork that Dagny winds every four hours. When the station goes dark, this doesn’t.', verbs: { take: stay('No.'), wind: stay('Dagny winds it. Dagny has wound it every four hours since 1956.') } },
    view: {
      room: 'lantern', name: 'view', nouns: 'view, window, windows, glass, island', chip: false,
      desc: [
        { if: NIGHT, say: 'Every light on the island, laid out on the dark: the mast’s red lamps; the dome, lit from within; the weather station on the high ground; three windows in the village; the candle in the chapel ruin, if there is one tonight. Anybody walking about with a lamp, from up here, would be as plain as a moving star.' },
        { say: 'The whole of Skarth, laid out: the village, the bog, the mast and the dome, the weather station on the high ground, and at the north end the bay of the Drowned Harbor with its bar of white water. From up here, nothing on the island could move without your seeing it.' }
      ]
    },
    dchair: { room: 'lantern', name: 'Dagny’s chair', nouns: 'chair, dagnys chair, ledger, light log, log of lights', chip: false, desc: 'A hard chair facing inland[[cushion|, with a cushion worn thin]]. Beside it on the floor, a ledger[[pencil|, a pencil]][[field_glasses| and a pair of field glasses| and nothing else]]. Dagny watches the island, not the sea.', verbs: { take: stay('That ledger is Dagny’s. If she wants you to see it, she’ll read it to you.'), read: stay('That ledger is Dagny’s. If she wants you to see it, she’ll read it to you.'), open: stay('That ledger is Dagny’s. If she wants you to see it, she’ll read it to you.') } },
    // the cottage
    desk: { room: 'cottage', name: 'desk', nouns: 'desk, runes desk, writing desk', desc: 'Rune’s desk under the window: [[blotter=blotter; pipe_rack=pipe rack; photograph=a photograph of nobody you know; =a drawer]].', verbs: { open: DRAWER, search: DRAWER } },
    drawer: { room: 'cottage', name: 'desk drawer', nouns: 'drawer, desk drawer', chipLabel: 'Open the desk drawer', chipCmd: 'open drawer', desc: [{ if: 'drawer_open', say: 'The drawer stands open: [[pencils|pencils, ]][[pipe_cleaners|pipe cleaners, ]][[string|string|a smell of old tobacco]].' }, { say: 'A shallow desk drawer. It sticks.' }], verbs: { open: DRAWER, pull: DRAWER, search: DRAWER } },
    chess: {
      room: 'cottage', name: 'chessboard', nouns: 'chessboard, chess, board, pieces, game, chess game, knight', chip: false,
      desc: [
        { if: 'ch>=2', say: 'The game half played. Something is different from last night, and it takes you a long moment to see it: the black knight has moved. You are sure of it. You have Rune’s spare keys. Nobody else has a key to this cottage — nobody but whoever has Rune’s own.' },
        { say: 'A game half played: white has the worse of it. A scrap of paper under the board in Rune’s hand: “E.L. to move. Take your time, Father.”' }
      ],
      verbs: { push: stay('You don’t touch it. It isn’t your game.'), play: stay('You don’t touch it. It isn’t your game.'), take: stay('You don’t touch it. It isn’t your game.') }
    },
    bunk: { room: 'cottage', name: 'bunk', nouns: 'bunk, bed, blankets', chip: false, desc: 'A narrow bunk with the blankets tucked in tight, military fashion.[[pillow| Under the pillow, nothing. You checked.]]', verbs: { sit: stay('You sit on the edge of Rune’s bunk for a moment. Then you get up again.') } },
    cstove: { room: 'cottage', name: 'iron stove', nouns: 'stove, iron stove, fire', chip: false, desc: [{ if: 'ch>=1|stove_lit', say: 'The stove, lit now, ticking as it warms.' }, { say: 'A black iron stove, cold for days.' }], verbs: { light: [{ if: 'ch>=1|stove_lit', say: 'It’s lit.' }, { do: 'set:stove_lit', say: 'You light it with Rune’s matches. It takes, slowly.' }] } },
    // the mast field
    themast: {
      room: 'mast', name: 'mast', nouns: 'mast, aerial, antenna, tower, lattice, red lamps, lamps', chip: false,
      desc: [
        { if: 'ch=3 !solved:generator', say: 'The mast in the storm, dead and dark, every red lamp out, the scorch of the strike black down one leg. It still hums. The wind plays it whether the station lives or not.' },
        { say: 'Three hundred feet of gray steel lattice, red lamps at every joint, fading up into the low cloud. Every night at three it throws a woman’s voice out over a thousand miles of sea.' }
      ],
      verbs: { climb: stay('There’s a ladder up the inside of one leg, caged, going up into the cloud. You put a hand on the first rung, and it’s humming. You take your hand away.'), take: stay('Ha.') }
    },
    wires: { room: 'mast', name: 'guy wires', nouns: 'guy wires, wires, guys, anchors, cables', chip: false, desc: 'Steel cables as thick as your thumb, running down from the mast to concrete anchors in the grass. The wind plays them. One long note, never changing, that you will hear in your sleep.', verbs: { hold: stay('You lay your palm on a wire. It is singing so hard it tickles. You take your hand away and the note goes on in your bones.'), listen: stay('One long note. If the island had a voice of its own, it would be this.') } },
    bunkerdoor: {
      room: 'mast', name: 'bunker door', nouns: 'door, bunker door, steel door, lock', chipLabel: 'Unlock the bunker', chipCmd: 'unlock door',
      desc: [{ if: 'bunker_open', say: 'A steel door in the concrete at the mast’s foot, standing open on a stair going down.' }, { say: 'A steel door in the concrete hump at the mast’s foot, painted gray, with a big lock and a stenciled warning: HIGH VOLTAGE. NO ADMITTANCE.' }],
      verbs: { open: DOOR_OPEN, unlock: DOOR_OPEN, use: DOOR_OPEN, 'use:keyring': DOOR_OPEN, 'unlock:keyring': DOOR_OPEN, 'open:keyring': DOOR_OPEN, knock: stay('You knock on the steel. It doesn’t even ring. It just takes your knock and keeps it.') }
    },
    hatch: {
      room: 'mast', name: 'iron hatch', nouns: 'hatch, iron hatch, tunnel mouth, ring', chip: false,
      desc: [{ if: 'ch=1 broadcast_done', say: 'The square iron hatch by the east anchor stands open, and a smell of diesel and old incense comes up out of it.' }, { say: 'A square iron hatch in the grass by the east anchor, with a ring handle: the far end of the cable tunnel from the engine room. The grass round it is trodden flat.' }],
      verbs: { open: stay('It’s bolted from below.'), go: stay('You would have to crawl eighty yards in the dark on your elbows. Someone does, from the look of the grass. Not you.') }
    },
    // the transmitter hall
    transmitter: { room: 'bunker', name: 'transmitter', nouns: 'transmitter, cabinets, valves, tubes, tx', chip: false, desc: [{ if: 'power_out', say: 'Dead cabinets, cooling. Without them there is no voice at three.' }, { say: 'Gray steel cabinets, warm to the touch, glowing orange through their vents: twenty kilowatts, waiting all day for three minutes at three in the morning.' }], verbs: { turn: stay('You don’t touch it. Twelve years, and Rune never let it miss a night.'), use: stay('It keys itself, from the timer on the deck. That’s the point of it.'), push: stay('You don’t touch it. Twelve years, and Rune never let it miss a night.') } },
    deck: {
      room: 'bunker', name: 'tape deck', nouns: 'tape deck, deck, reel, reels, tape, timer, reel 13', chip: false,
      desc: [
        { if: 'broadcast_done', say: 'Reel 13, wound on a little further: STATION 4 — SCHED — 15–21 DEC, on a typed strip. Near the end of last night’s portion you can see it plainly now: a splice, the tape cut and joined on the diagonal, neat as surgery, with a hair of white leader. Rune’s work. Tonight’s is the last night on the reel.' },
        { say: 'A tape deck with reels as big as dinner plates, slaved to a clock timer. Reel 13 is laced: STATION 4 — SCHED — 15–21 DEC, on a typed strip. Every night at two minutes to three the timer wakes it; it plays its night’s portion into the transmitter, and stops.' }
      ],
      verbs: { play: stay('You leave it alone. It knows its business better than you.'), turn: stay('You leave it alone. It knows its business better than you.'), use: stay('You leave it alone. It knows its business better than you.') }
    },
    receiver: {
      room: 'bunker', name: 'monitor receiver', nouns: 'receiver, monitor, monitor receiver, radio, dial, dials, frequency', chipLabel: 'Use the receiver', chipCmd: 'use receiver',
      desc: [{ if: 'solved:tune', say: 'The gray monitor receiver, its four drum dials set at 4640 — which, thanks to six years of Rune meaning to have it seen to, is really 4625.' }, { say: 'A gray monitor receiver with four drum dials for the frequency, in kilohertz, and a needle that jumps when something is there. It lets the station hear itself, and anything else on its frequency. The dials are wherever Rune left them.' }],
      verbs: { use: RECEIVER, turn: RECEIVER, set: RECEIVER, tune: RECEIVER, listen: [{ do: 'run:listen' }], push: RECEIVER }
    },
    headphones: {
      room: 'bunker', name: 'headphones', nouns: 'headphones, headset, phones, earphones', chipLabel: 'Put on the headphones', chipCmd: 'wear headphones',
      desc: 'Heavy headphones with cracked leather pads, worn into the shape of Rune’s head.',
      verbs: { wear: [{ do: 'run:listen' }], use: [{ do: 'run:listen' }], take: [{ do: 'run:listen' }], put: [{ do: 'run:listen' }], listen: [{ do: 'run:listen' }], hold: [{ do: 'run:listen' }] }
    },
    hdesk: { room: 'bunker', name: 'steel desk', nouns: 'desk, steel desk, operators desk', chip: false, desc: [{ if: 'log_gone', say: 'The steel desk: the receiver, the headphones, a pencil. Where the logbook lay, a clean rectangle in the dust.' }, { say: 'The operator’s steel desk: the receiver, the headphones, a pencil on a string, and the station logbook.' }] },
    hclock: { room: 'bunker', name: 'station clock', nouns: 'clock, station clock, second hand', chip: false, desc: [{ if: 'power_out', say: 'Stopped at nineteen minutes past two.' }, { say: 'A station clock with a red second hand that sweeps without ticking. It is the only clock on Skarth that’s right.' }] },
    grille: { room: 'bunker', name: 'floor grille', nouns: 'grille, grill, floor grille, grating', chip: false, desc: [{ if: 'ch=1 broadcast_done !clue:marit', say: 'Warm air coming up through the steel grille — and with it, from the engine room below, the sound of someone weeping. Then a scrape, and a gasp, and quiet.' }, { say: 'A steel grille in the floor, breathing up warm air and the thud of the generator from the engine room below.' }] },
    // the engine room
    generator: { room: 'engine', name: 'generator', nouns: 'generator, diesel, engine, old lady', chip: false, desc: [{ if: 'power_out', say: 'The big green diesel, silent. It needs starting by hand: there’s a crank, a decompression lever, a priming pump, a fuel cock. And a panel.' }, { say: 'A big green diesel on a concrete bed, thudding steadily. A brass plate: 1951, the year the voice died. She has run every night since.' }], verbs: { turn: GEN_PANEL, use: GEN_PANEL, start: GEN_PANEL, push: GEN_PANEL, kick: stay('You kick the old lady. She doesn’t notice. Rune would have been ashamed of you.') } },
    panel: {
      room: 'engine', name: 'control panel', nouns: 'panel, control panel, switches, needles, field switch, changeover, crank, fuel cock, chalk', chipLabel: 'Work the panel', chipCmd: 'use panel',
      desc: [{ if: 'power_out', say: 'A wall of dead needles and switches: FUEL, PRIME, DECOMP., FIELD, CHANGEOVER — STATION/ISLAND. Somebody has chalked along the top of it, a long time ago: FEED · PRIME · EASE · SWING · DROP · WAKE · HOUSE.' }, { say: 'Needles steady in their dials. Chalked along the top, a long time ago: FEED · PRIME · EASE · SWING · DROP · WAKE · HOUSE.' }],
      verbs: { use: GEN_PANEL, turn: GEN_PANEL, push: GEN_PANEL, pull: GEN_PANEL, start: GEN_PANEL, set: GEN_PANEL }
    },
    tunnel: {
      room: 'engine', name: 'cable tunnel', nouns: 'tunnel, cable tunnel, iron door, little door, crawlway',
      desc: [
        { if: 'ch=1 broadcast_done !clue:marit', say: 'The little iron door of the cable tunnel stands open. Down the crawlway, going away, a scrape and a gasp and the bob of a lantern, far off, toward the mast.' },
        { say: 'A small iron door at knee height. Beyond it, a concrete crawlway with the feeder cables on brackets, running out under the field eighty yards to the foot of the mast. The dust on its floor is scuffed smooth, as if something crawls along it often.' }
      ],
      verbs: { go: stay('Eighty yards on your elbows in the dark. You look into it, and it looks back, and you decide to go round by the stair.'), open: stay('It opens. Dark, and cold air, and a long way.'), enter: stay('Eighty yards on your elbows in the dark. You go round by the stair.'), climb: stay('Eighty yards on your elbows in the dark. You go round by the stair.') }
    },
    tanks: { room: 'engine', name: 'fuel tanks', nouns: 'tanks, fuel tanks, fuel, diesel tanks', chip: false, desc: 'Two fuel tanks with sight glasses, both half full. Enough until spring, Rune would have said.' },
    // the bog
    cutting: {
      room: 'bog', name: 'old cutting', nouns: 'cutting, old cutting, flooded cutting, black water, water, trench', chip: false,
      desc: [
        { if: 'body_found', say: 'The old cutting, black and still again. You don’t look at it for long.' },
        { say: 'An old peat cutting, a trench as deep as a man and full to the brim with black water so still it holds the sky. The edges are soft and overhung. You step back from it without meaning to.' }
      ],
      verbs: { swim: stay('No.'), search: stay('You crouch at the edge and shine the flashlight on the water. The beam goes in a little way, brown, and stops, as if it had met a hand.') }
    },
    // the dome
    console: { room: 'dome', name: 'radar console', nouns: 'console, screen, green screen, scope, sweep, scanner', chip: false, desc: 'A round green screen. The sweep goes round, and the island lights up under it in a smear of green, and the skerries, and far out, a ship or two, and fades, and lights up again.' },
    board: { room: 'dome', name: 'plotting board', nouns: 'plotting board, board, glass board, frosted glass, marks, grease pencil, plot', chipLabel: 'Look at the plotting board', chipCmd: 'examine plotting board', desc: PLOT, verbs: { 'use:flashlight': PLOT, light: PLOT, shine: PLOT, search: PLOT } },
    radarlog: { room: 'dome', name: 'radar log', nouns: 'radar log, clipboard, hook, log sheet', chip: false, desc: 'A clipboard of log sheets in Edda’s small, neat hand. The night of the 14th: 0231–0328 — OFF LINE. STORM FAULT. E.V.', verbs: { take: stay('It goes back on its hook. Edda would notice. Edda notices everything.') } },
    mainswitch: { room: 'dome', name: 'main switch', nouns: 'main switch, switch, rotary switch, power', chip: false, desc: 'A big rotary switch on the wall, MAIN: ON — OFF. It takes a strong wrist to turn it. Storms trip breakers. Storms don’t turn switches.', verbs: { turn: stay('You leave it ON. Blinding the radar is somebody else’s trick.'), push: stay('You leave it ON.') } },
    // the weather station
    coat: {
      room: 'weather', name: 'duffel coat', nouns: 'coat, duffel coat, duffel, pegs, oilskins, toggles', chipLabel: 'Look at the duffel coat', chipCmd: 'examine coat',
      desc: [
        { if: 'clue:coat', say: 'Edda Varn’s gray duffel coat on its peg: three horn toggles on their cords, and the fourth loop with a broken stub, where the toggle in your pocket used to be.' },
        { if: 'has:toggle', do: 'clue:coat sfx:reveal', say: 'A gray duffel coat, Directorate issue, on the peg by the door, with oilskins over it. Three horn toggles on hemp cord loops — and a fourth loop with nothing on it but a frayed stub.\nYou hold the toggle from Rune’s hand against the empty loop. The same brown horn. The same hemp cord, with the same twist where it was knotted, snapped off short. It came off this coat.' },
        { say: 'A gray duffel coat, Directorate issue, on the peg by the door, with oilskins over it. Three horn toggles on hemp cord loops — and a fourth loop with nothing on it but a frayed stub of cord.' }
      ]
    },
    boots: { room: 'weather', name: 'boots', nouns: 'boots, rubber boots, wellingtons, peat', chip: false, desc: 'Rubber boots by the stove, drying. They are caked black with peat to the ankle. Between the dome and this hut there is nothing but bare rock.' },
    estove: { room: 'weather', name: 'pot-bellied stove', nouns: 'stove, pot bellied stove, ash, ashes, embers, poker', chipLabel: 'Look in the stove', chipCmd: 'search stove', desc: STOVE_ASH, verbs: { search: STOVE_ASH, open: STOVE_ASH } },
    edesk: { room: 'weather', name: 'Edda’s desk', nouns: 'desk, eddas desk, drawer, desk drawer', chipLabel: 'Open the desk drawer', chipCmd: 'unlock drawer', desc: 'Edda’s desk: forms in their stacks[[pencils|, three sharpened pencils in a row]][[mug|, a mug of cold coffee]]. A drawer with a small brass lock.', verbs: { open: EDDA_DRAWER, unlock: EDDA_DRAWER, 'unlock:keyring': EDDA_DRAWER, 'use:keyring': EDDA_DRAWER, search: EDDA_DRAWER } },
    forms: { room: 'weather', name: 'weather forms', nouns: 'forms, weather forms, form 3, pads, stack, weather form', chip: false, desc: [{ if: 'has:wxpad', say: 'Pads of WEATHER FORM 3, gray, with the printed boxes for wind and pressure. Exactly the paper of the sheets in your pocket.' }, { say: 'Pads of WEATHER FORM 3, gray, with printed boxes for wind, pressure, cloud and sea. Edda fills one in every three hours, day and night.' }] },
    etransmitter: { room: 'weather', name: 'weather transmitter', nouns: 'transmitter, weather transmitter, set, radio, key, microphone', chip: false, desc: 'A compact transmitter with a microphone and a Morse key, for sending the observations to the mainland. Its dial goes from the weather bands all the way up through 4625 and beyond. There’s no need for a weather set to reach 4625.' },
    barograph: { room: 'weather', name: 'barograph', nouns: 'barograph, drum, pen, pressure', chip: false, desc: 'A barograph’s pen, drawing the pressure on a turning drum. On the chart for last week, the line falls off a cliff on Saturday the 14th, and climbs out again on Sunday.' },
    anemometer: { room: 'weather', name: 'anemometer', nouns: 'anemometer, cups, wind cups, roof mast, louvered box, box, screen', chip: false, desc: 'On a short mast on the hut’s own roof, three cups whirring in the wind. Nowhere near the bog. In the louvered white box on legs outside, the thermometers.' },
    // the drowned harbor
    bar: {
      room: 'harbor', name: 'the bar', nouns: 'bar, sand bar, mouth, breakers, breaking water', chipLabel: 'Work out the crossing', chipCmd: 'examine bar',
      desc: [
        { if: 'solved:bar', say: 'The bar, white with breaking water. Ten past three, on the night of the storm, a gray boat crossed it with no lights.' },
        { if: 'clue:ghost_plot has:tidetable', do: 'puzzle:bar', say: 'You stand on the shingle with the tide table in one hand, looking out at the bar, and work it out.' },
        { if: 'clue:ghost_plot', say: 'A sand bar across the bay’s mouth, white with breaking water. No boat crosses that except near high water. You’d need a tide table to know when.' },
        { say: 'A sand bar across the bay’s mouth, white with breaking water. At low tide you could nearly walk out on it. At high water, a shoal boat could slip across.' }
      ]
    },
    drowned: { room: 'harbor', name: 'drowned houses', nouns: 'drowned houses, houses, roofs, doorstep, street, old village, beams', chip: false, desc: 'Under the clear cold water: roof beams, a doorstep, a hearthstone, the line of a street going down into the green. Eighty-one people, the stone on the shingle says, in one night in 1881. Some nights, Halvard said in the boat, you can hear the old chapel bell down there. The chapel never had a bell.' },
    hut: { room: 'harbor', name: 'harbor master’s hut', nouns: 'hut, harbor masters hut, harbor master, ruin, stone', chip: false, desc: 'Four walls of a hut with a slate roof half fallen in. On a stone beside it, cut deep: SKARTH — 3 JAN 1881 — 81 SOULS. The names have weathered away.' },
    // the chapel
    altar: { room: 'chapel', name: 'altar stone', nouns: 'altar, altar stone, slab', chip: false, if: '!body_found', desc: 'A single slab of gray stone, worn smooth. A candle stub, and drops of old wax.' },
    chair: { room: 'chapel', name: 'kitchen chair', nouns: 'chair, kitchen chair', chip: false, desc: 'A plain kitchen chair, its seat polished by years of one man sitting. Eskil’s.', verbs: { sit: stay('You sit in Eskil’s chair for a moment, facing the altar and the empty window and the sea. It’s very quiet. You get up.') } },
    ewindow: { room: 'chapel', name: 'east window', nouns: 'window, east window, arch', chip: false, desc: 'An empty stone arch where glass was. Through it, nothing but sea.' },
    body: { room: 'chapel', name: 'Rune Aske', proper: true, nouns: 'rune, rune aske, aske, body, corpse, dead man, sail, the dead', if: 'body_found', chipLabel: 'Look at Rune', chipCmd: 'examine rune', desc: BODY, verbs: { search: BODY, take: stay('Not yet. He stays with Eskil, and the candle.'), hold: stay('You lay your hand for a moment on the sail over his shoulder. It’s cold, and damp, and only a sail.') } }
  };

  // ================================================================ PEOPLE
  var STORM_NOUNS = 'saturday, saturday night, storm, the storm, storm night, night of the storm, fourteenth, 14th, alibi, where were you, that night, gale';
  S.npcs = {
    halvard: {
      name: 'Halvard', title: 'the fisherman', suspect: true, art: 'halvard', nouns: 'halvard, halvard rask, rask, fisherman, skipper, mr rask',
      here: 'in his oilskins',
      desc: [
        { if: 'caught:halvard_home', say: 'A big man of forty-five with a salt-gray beard and a knitted cap pulled down to his eyebrows. He keeps his hands in his pockets now, since you saw his palms.' },
        { say: 'A big man of forty-five with a salt-gray beard and a knitted cap pulled down to his eyebrows, in oilskins that creak. He doesn’t say much. When he does, he looks at the horizon, not at you.' }
      ],
      loc: [
        { if: 'finale', room: 'bunker' },
        { if: 'ch>=4', room: 'halvard' },
        { if: 'ch=3 tova_found', room: 'halvard' },
        { if: 'ch=3 tova_missing', room: 'village' },
        { if: 'ch=2|ch=3', room: 'jetty' },
        { if: 'ch=0 !meseen:village', room: 'jetty' },
        { room: 'halvard' }
      ],
      greet: [
        { if: 'ended', say: '@halvard: Mind how you go.' },
        { if: 'finale', say: '@halvard: Get on with it. The child’s alone.' },
        { if: 'ch=3 tova_missing !tova_found', say: '@halvard: Have you seen her? Have you seen her? She said Mr. Aske was cold. In the black water, she said. I don’t know what it means — I don’t know what she means —' },
        { if: 'ch>=3 tova_found', say: '@halvard: She’s asleep. She hasn’t cried. Not once. I wish to God she would.' },
        { if: 'ch=2', say: '@halvard: Morning. If you can call it that.' },
        { if: 'ch=1', say: 'Halvard opens the blue door in his socks, with the wireless muttering behind him.\n@halvard: You. Come in, then, and shut it.' },
        { say: '@halvard: Station’s up the hill. Cottage first, then the mast.' }
      ],
      topics: {
        rune: { label: 'Rune Aske', nouns: 'rune, aske, rune aske, operator, missing, mr aske', say: '@halvard: Rune Aske. Twelve years on the rock. Kept himself to himself. Played chess with the priest, took tea with Dagny, drew pictures with my girl. Not seen since Saturday. Edda says he’d been drinking. Edda says the west cliffs, in that wind.' },
        storm: {
          label: 'Saturday night', nouns: STORM_NOUNS,
          rules: [
            { if: 'caught:halvard_home', do: 'tally:alibi:alibi_halvard', say: '@halvard: …All right. Hell. I was out. There’s a trawler lies off the skerries some nights, out of the Federation, and she sells gin at a price the Directorate’s customs men would sooner I didn’t pay. Twelve crates, in that sea, at two in the morning. Near lost the Sula and me with her. That’s where I was. Hauling crates. Not killing anybody.' },
            { lie: 'halvard_home', do: 'tally:alibi:alibi_halvard', tell: 'He scratches his jaw as he says it, and you see his palms: both scored across with half-healed rope burns, raw red lines. Nobody gets hands like that lying in bed.', say: '@halvard: In my bed. Where else, in a gale? The Sula never left the slip.' }
          ]
        },
        boat: { label: 'The other boat', if: 'ch>=4 caught:halvard_home', nouns: 'boat, other boat, gray boat, launch, bar, coming home, saw, three', do: 'clue:gray_boat', say: '@halvard: I didn’t put it together. Not till they brought him up. Coming home that night, round about ten past three, I saw a boat cross the bar into the Drowned Harbor. Gray. No lights. Shallow in the water, fast — a launch. Not from round here.\n@halvard: And on the shingle a storm lamp waiting for her, and somebody with it calling out across the water. Not in our tongue. In theirs. A woman’s voice. I thought: other people’s business, and God knows I had my own. I put my head down and came home. On the set I heard Dagny calling the coastguard at three about lamps on the bog. Nobody came. Nobody ever comes.' },
        tova: { label: 'Tova', nouns: 'tova, girl, daughter, child, drawings', say: '@halvard: My girl. Eight. Her mother went to the mainland two years back and isn’t coming home. Tova draws the mast. Every day of her life, the mast. Rune said she’d be an engineer. Dagny says she’s fey. I say she’s eight.' },
        voice: { label: 'The voice', nouns: 'voice, lady, broadcast, numbers, three oclock, station', say: '@halvard: Everyone hears her. Three in the morning, on the kitchen set. You get used to it. My mother said it was a drowned woman counting the drowned, so she’d know when we were all down there with her.' },
        edda: { label: 'Edda', nouns: 'edda, varn, weather woman, meteorologist', say: '@halvard: Weather woman. Came four years back. Clever, cold, sends the weather to the mainland every three hours, night and day. Brings Dagny the forecast. Never comes in for a drink.' },
        dagny: { label: 'Dagny', nouns: 'dagny, widow, lighthouse, holm', say: '@halvard: Keeps the light. Leif Holm’s widow. Sharp as a gaff. She sees everything from up there, and writes the half of it down.' },
        eskil: { label: 'Father Eskil', nouns: 'eskil, priest, father, chapel', say: '@halvard: Priest. Doesn’t pray anymore, they say, but he still sits in that chapel with no roof on it. Rune’s friend. About his only one.' },
        skarth: { label: 'Skarth', nouns: 'skarth, island, here, home', say: '@halvard: Skarth. Seven houses and three of them lived in. The light, the station, the dome, the weather. The Drowned Harbor at the top end, where the old village went down in eighteen eighty-one. Don’t go down there at night. Not for any reason. I’m only saying.' }
      },
      shows: {
        toggle: { say: '@halvard: Horn toggle. Off a duffel coat. Edda wears one — the Directorate hands them out to its weather people. Rune had one. I wear oilskins. The priest wears his black.' },
        bottle: { say: '@halvard: You’ve been under my nets. Well. Put it back, or drink it. Just don’t write it in your sked.' },
        drawing: { say: '@halvard: That’s Tova’s. Those little pictures along the bottom — that was a game of hers and Rune’s. I never learned it.' },
        nightlog: { say: '@halvard: Numbers. I don’t read numbers. I hear them every night, and that’s plenty.' },
        wxpad: { say: '@halvard: Weather forms. That’s Edda’s paper. What are you doing with Edda’s paper?' },
        letter: { say: 'Halvard looks at the photograph a long while.\n@halvard: Her brother. Poor devil.' },
        '*': { say: '@halvard: Can’t help you there.' }
      },
      unknown: { say: '@halvard: Don’t know about that.' },
      verbs: { hug: stay('Halvard stands it, stiffly, like a mast in a wind.') },
      bye: { say: '@halvard: Aye.' }
    },

    tova: {
      name: 'Tova', title: 'Halvard’s daughter', art: 'tova', nouns: 'tova, tova rask, girl, child, kid, little girl, daughter',
      here: 'watching you',
      desc: 'A thin girl of eight in a yellow sweater too big for her, with two tight braids and a stub of black crayon behind one ear. She looks at you for a long time before she decides whether to blink.',
      loc: [
        { if: 'ch>=4', room: 'halvard' },
        { if: 'ch=3 tova_found', room: 'halvard' },
        { if: 'ch=3 tova_missing', room: 'bog' },
        { if: 'ch=2|ch=3', room: 'halvard' },
        { if: 'ch=1' },
        { room: 'village' }
      ],
      greet: [
        { if: 'ch>=3 tova_found', say: 'Tova is wrapped in a blanket by the stove, drawing. She doesn’t look up.\n@tova: You found him. I told you.' },
        { if: 'ch=0', say: 'The girl on the doorstep looks up from her chalk mast.\n@tova: You’re the new one. For the radio.' },
        { say: '@tova: Hello, new one.' }
      ],
      topics: {
        mast: { label: 'The mast', nouns: 'mast, drawing, drawings, draw, chalk, tower', say: '@tova: I draw it every day so it doesn’t fall down.' },
        aske: {
          label: 'Mr. Aske', nouns: 'aske, mr aske, rune, rune aske, operator, secret, him',
          rules: [
            { if: 'ch>=3 tova_found', say: '@tova: The lady told me where he was. She tells me who’s going in the water. She told me about him on the Friday. I drew it so I’d remember.' },
            { if: 'has:drawing', say: '@tova: You’ve got it. Now you know our letters too. Don’t tell.' },
            { if: 'ch>=2 solved:otp', do: 'give:drawing sfx:paper', say: 'Tova looks at you very carefully, as if you were a sum.\n@tova: Did he tell you? In the numbers?\nYou say yes. She nods, gets down from her chair, and takes a folded drawing out from under the corner of the rug, where it has been kept flat.\n@tova: He said, if the new one comes and asks, give them this. It’s in our letters. Nobody else knows our letters. He made me a card, but he kept it.' },
            { if: 'ch>=2', say: '@tova: It’s a secret. He said only for the new one, when they know.' },
            { say: '@tova: Mr. Aske is hiding. He said if he ever had to hide, I should wait for the new one.' }
          ]
        },
        lady: { label: 'The lady', nouns: 'lady, voice, woman, three oclock, broadcast, her', say: '@tova: The lady counts. She counts the people. When she says your number, you have to go in the water.' },
        numbers: { label: 'Numbers', nouns: 'numbers, more numbers, secret place, found', say: '@tova: I found more numbers. In a secret place. Only one, I took, because it’s stealing. I gave it to Mr. Aske, because he likes numbers. He said I was very clever and not to tell anybody where. So I won’t. I put it in our letters.' },
        letters: { label: 'Our letters', if: 'has:drawing', nouns: 'letters, weather letters, card, key, pictures, alphabet', say: '@tova: A drop is A. Two drops is B. You can do the rest. Mr. Aske kept the card in his desk, in case he forgot. He never forgot.' },
        father: { label: 'Her father', nouns: 'father, dad, halvard, papa', say: '@tova: He goes out at night in the Sula and comes back with clinky boxes. I’m not supposed to know.' }
      },
      shows: {
        nightlog: { say: '@tova: Those are the lady’s. She said them for you.' },
        toggle: { say: 'Tova looks at the toggle and then at you, and puts her hands behind her back.' },
        drawing: { say: '@tova: That’s mine. That’s for you now.' },
        wxpad: { say: '@tova: That’s the secret place’s. You found it! Did you put the house back?' },
        '*': { say: 'Tova considers it gravely and says nothing at all.' }
      },
      unknown: { say: 'Tova looks at you as if you have asked a very silly question, and goes back to drawing.' },
      verbs: { hug: stay('Tova puts up with it for exactly one second.'), take: stay('No.') },
      bye: { say: '@tova: Bye, new one.' }
    },

    dagny: {
      name: 'Dagny', title: 'the lighthouse widow', suspect: true, art: 'dagny', nouns: 'dagny, dagny holm, holm, mrs holm, widow, lighthouse keeper, light keeper',
      here: 'very upright',
      desc: 'A small, straight-backed woman of sixty-eight in a cardigan buttoned to the throat, with white hair in a knot and spectacles on a chain. Her eyes go over you once, like a beam, and she has seen all of you there is to see.',
      loc: [{ if: 'finale', room: 'bunker' }, { if: NIGHT, room: 'lantern' }, { room: 'light' }],
      greet: [
        { if: 'finale', say: '@dagny: Say it. Then we can all go home.' },
        { if: 'ch=1', say: '@dagny: You’ll be the relief. Mind the top step; it’s older than both of us. Sit, if you can find somewhere. I watch the island from up here. I don’t sleep. Not since fifty-six.' },
        { say: '@dagny: The relief. Come in out of it. Tea’s stewed, but it’s hot.' }
      ],
      topics: {
        storm: {
          label: 'Saturday night', nouns: STORM_NOUNS,
          rules: function (ctx) {
            ctx.say('@dagny: Up here, as every night. The light has to turn, and I have to wind it, every four hours. I was in that chair all night with the storm going round the glass like a dog trying to get in.');
            if (ctx.S.p[ctx.me].watching === 'dagny') ctx.to(ctx.me, 'You watch her as she answers. Her hands stay folded in her lap; her eyes stay on yours. Nothing in her face disagrees with her.');
            ctx.act('tally:alibi:alibi_dagny');
          }
        },
        leif: { label: 'Leif', nouns: 'leif, husband, photographs, 1956, fifty six, drowned', say: '@dagny: Leif went out after a lost boat in November of fifty-six and didn’t come back. That night the voice read her numbers, the way she always does. Only I heard something else in them. I heard his name, in among the numbers, as plain as I hear you.\n@dagny: I’m not a foolish woman. I know what a numbers station is. I’m telling you what I heard.' },
        voice: { label: 'The voice', nouns: 'voice, lady, broadcast, numbers, three oclock, station', say: '@dagny: I listen every night. Three o’clock, on the kitchen set. I couldn’t tell you why. To be sure she’s still there, I suppose. Somebody should be.' },
        lights: {
          label: 'The lights', nouns: 'lights, lamps, log, light log, ledger, what you saw, watching, saw',
          rules: [
            { if: 'clue:light_log', say: '@dagny: You have it. All of it. I can’t make it say anything kinder.' },
            { if: 'body_found', do: 'clue:light_log', say: 'Dagny is quiet for a long time. Then she takes the ledger from beside her chair and puts on her spectacles.\n@dagny: I keep a log of every light I see on this island. Thirty years of it. Since they found him, I’ve read Saturday night forty times. Here.\n“Saturday 14th to Sunday 15th. Gale SW, rain.\n23.40 Station cottage lamp out.\n02.31 Dome dark. Not the power — the village still lit.\n02.44 A lamp from the mast to the chapel, at a run.\n02.50 Two lamps on the bog, one behind the other, toward the old cutting.\n02.58 One lamp only. Standing still.\n03.00 The voice. I called the coastguard about the lamps. Nobody coming.\n03.05 The lamp goes on, east, toward the Drowned Harbor.\n03.10 A light at the bar. A boat, no lights of her own.\n03.28 Dome lit again.”\n@dagny: Two lamps went out onto the bog. One came off it.' },
            { say: '@dagny: I keep a log of every light I see on this island. It’s a habit. It’s mine. I don’t read it out to strangers.' }
          ]
        },
        weatherhouse: {
          label: 'The weather house', nouns: 'weather house, weatherhouse, little house, toy house, carved house, present, gift, easter',
          rules: function (ctx) {
            var St = ctx.S;
            if (St.items.wxpad === ctx.me) {
              ctx.say('@dagny: That? Edda gave me that last Easter. For my birthday, she said, though my birthday’s in June. She said I’d know the weather before the wireless did.\nShe looks at the sheets in your hand, and then at the weather house on the sill, and her mouth goes thin.\n@dagny: She comes every morning with the forecast. Every morning for a year she’s stood at that window and looked at that little house.');
              if (St.p[ctx.me].watching === 'dagny') ctx.to(ctx.me, 'You watch her as she says it. She isn’t hiding anything. She’s working something out, and she doesn’t like the answer.');
              ctx.act('clue:weather_gift');
            } else ctx.say('@dagny: Edda gave me that last Easter. The woman comes out for rain. She is nearly always out.');
          }
        },
        edda: { label: 'Edda', nouns: 'edda, varn, weather woman, meteorologist', say: '@dagny: Clever girl. Lonely girl. She brings me the weather every morning, so I’ll know before the wireless does. She looks at me as if she’s working out what I’m worth.' },
        rune: { label: 'Rune Aske', nouns: 'rune, aske, rune aske, operator, missing', say: '@dagny: He came up for tea on Thursdays. Twelve years of Thursdays. He played the same three records and never once asked me about Leif, and I loved him for it. He hasn’t come up since the storm, and he wasn’t a man to miss a Thursday.' },
        tova: { label: 'Tova', nouns: 'tova, girl, child', say: '@dagny: That child sees too much. She’s been drawing the mast since she could hold a crayon. Last spring she drew me a boat going down, and on Thursday it was in the mainland paper.' },
        eskil: { label: 'Father Eskil', nouns: 'eskil, priest, father, chapel', say: '@dagny: Eskil Lunde. He married us, Leif and me. He buried his own wife three years after. He stopped believing that winter, and he’s been sitting in that chapel ever since, waiting to see if he starts again.' },
        halvard: { label: 'Halvard', nouns: 'halvard, fisherman, rask', say: '@dagny: Halvard goes out at night when he shouldn’t and comes back lower in the water than he went. Everybody knows. Nobody says.' }
      },
      shows: {
        toggle: { say: '@dagny: Horn, off a duffel coat. The Directorate gives them to their people. Rune had one. Edda has one. I’ve a cardigan, and the priest has his cassock, and Halvard lives in oilskins.' },
        wxpad: { say: '@dagny: Those were in my weather house? In my house?\nShe takes off her spectacles.\n@dagny: Ask me where it came from.' },
        drawing: { say: '@dagny: Tova’s. She’s drawn the mast for me forty times. What are those pictures along the bottom?' },
        nightlog: { say: 'Dagny reads the pairs under the groups, and you see her lips move.\n@dagny: That’s your name. That’s your name. Oh, my dear.' },
        letter: { say: '@dagny: Kolm. That’s a camp. That’s one of theirs.' },
        '*': { say: '@dagny: No. That means nothing to me.' }
      },
      unknown: { say: '@dagny: I couldn’t say.' },
      verbs: { hug: stay('Dagny allows it, and pats your back twice, hard, as if burping a baby.') },
      bye: { say: '@dagny: Mind the step.' }
    },

    eskil: {
      name: 'Father Eskil', title: 'the priest', suspect: true, art: 'eskil', nouns: 'eskil, father eskil, father, priest, eskil lunde, lunde',
      here: 'in his black cassock',
      desc: [
        { if: 'caught:eskil_chapel', say: 'A tall, stooped man of fifty-five in a shabby black cassock and a collar, gray stubble, gentle ruined eyes. The hem of his cassock is dark with diesel, and he knows you know.' },
        { say: 'A tall, stooped man of fifty-five in a shabby black cassock and a collar, gray stubble, gentle ruined eyes. He moves like a man in a house where someone is asleep.' }
      ],
      loc: [{ if: 'finale', room: 'bunker' }, { if: 'ch=1 broadcast_done', room: 'mast' }, { room: 'chapel' }],
      greet: [
        { if: 'finale', say: '@eskil: I’ve left the candle burning for him. Go on.' },
        { if: 'ch=1 broadcast_done !clue:marit', do: 'clue:marit', say: 'Father Eskil is sitting in the wet grass beside the open hatch, with a storm lantern at his feet, and his face in his hands. When he looks up, it’s like a man caught in a doorway.\n@eskil: I’m sorry. I’m sorry. I didn’t think anyone — Rune always knew I came. He never minded.\n@eskil: Did you hear her? Her voice saying your name. I’ve listened every night for twenty-three years, and I’ve never heard her say a name.\n@eskil: Her name was Marit. Marit Lunde. My wife. In forty-nine the Directorate needed a voice for the digits — zero to nine, a thousand times over, in every tone — and she had the loveliest voice on the island. She sat in that bunker for a month with a microphone. She died in the spring of fifty-one. And every night at three, she comes back and counts.\n@eskil: I stopped believing in God that spring. I didn’t stop believing in her.' },
        { if: 'body_found', say: '@eskil: I sit with him. Somebody should. I’ve no prayers to say. I find I say them anyway.' },
        { if: 'ch=1', say: '@eskil: There’s no service. There hasn’t been for years. But come in out of the wind, such as it is in here.' },
        { say: '@eskil: The relief. You’re welcome to what shelter there is. There isn’t much.' }
      ],
      topics: {
        storm: {
          label: 'Saturday night', nouns: STORM_NOUNS,
          rules: [
            { if: 'caught:eskil_chapel', do: 'clue:eskil_bunker tally:alibi:alibi_eskil', say: '@eskil: …No. You’re right. I wasn’t here. I was in the cable tunnel, under the bunker, at twenty to three. I go to hear her; the tunnel door in the engine room is never locked. I was early. And above me in the hall, through the grille, I heard a woman’s voice say, “Rune. Give it back.”\n@eskil: I thought — God help me, I thought it was Marit. Come for him, or for me. I went back down that tunnel on my elbows faster than I’ve moved in twenty years, and I ran to this chapel and I sat in that chair until it was light. I never heard the end of it. I never saw him again.' },
            { lie: 'eskil_chapel', do: 'tally:alibi:alibi_eskil', tell: 'He says it to the floor. And as he turns, you catch it on the hem of his cassock, faint under the old incense: diesel. There is no engine at the chapel.', say: '@eskil: Here. In the chapel, all night. I keep a vigil on the bad nights. It’s what I have instead of prayer.' }
          ]
        },
        voice: {
          label: 'The voice', nouns: 'voice, lady, broadcast, numbers, three oclock, marit, wife',
          rules: [
            { if: 'clue:marit', say: '@eskil: Marit. She recorded the digits in forty-nine, for the Directorate, a month of evenings in that bunker. She died in fifty-one. She counts every night at three. That is all the numbers ever were to me: her, still counting.' },
            { if: 'ch=1 broadcast_done', do: 'clue:marit', say: '@eskil: Her name was Marit. My wife. She recorded the digits in forty-nine, and died in fifty-one, and every night at three she comes back and counts. I come to hear her. I always have.' },
            { say: '@eskil: Listen to her tonight. Listen to her for a week, and you’ll stop hearing numbers.' }
          ]
        },
        faith: { label: 'His faith', nouns: 'faith, god, belief, believe, prayer, pray, collar', say: '@eskil: I stopped believing in fifty-one. I kept the collar. It saves people asking, and I don’t know what else I’d wear.' },
        rune: { label: 'Rune Aske', nouns: 'rune, aske, rune aske, operator, friend, missing', say: '@eskil: We played chess for twelve years, he and I. A kind man, and a careful one. He was afraid, these last weeks. He wouldn’t say of what. On the Friday he asked me if I thought the dead could hear us. I told him I’d been hoping so for twenty-three years.' },
        tapes: { label: 'The station’s future', nouns: 'future, tapes, closing, close, spring, machines, new machines, library, easter', say: '@eskil: He told me in November. New machines in the spring: a voice made by a machine, out of nothing. The old library of digits to be burned. Marit’s voice. Burned.\nHis hands are shaking. He folds them.\n@eskil: I begged him. I am ashamed of how I begged him. He said it wasn’t his to decide.' },
        chess: { label: 'Chess', nouns: 'chess, game, chessboard, knight, move', say: '@eskil: Our game is still on his desk. It was my move. It’s still my move. I haven’t had the heart.' },
        edda: { label: 'Edda', nouns: 'edda, varn, weather woman, meteorologist', say: '@eskil: Miss Varn. She is very kind to Dagny, and very clever, and I have never once seen her look at the sea as if it were beautiful.' }
      },
      shows: {
        nightlog: { say: '@eskil: Your name. In her voice. I’d have given anything to hear her say mine. And I wouldn’t wish it on you for the world.' },
        toggle: { say: '@eskil: A toggle. I wear a cassock with forty buttons and no toggles. Rune wore a duffel coat. So does Miss Varn.' },
        drawing: { say: '@eskil: The child draws the mast the way the old painters drew the cross. Over and over, until it means something.' },
        wxpad: { say: '@eskil: More numbers. This island is drowning in numbers.' },
        letter: { say: '@eskil: Kolm. Poor child. Poor, poor child.' },
        '*': { say: '@eskil: I’m sorry. I can’t help you with that.' }
      },
      unknown: { say: '@eskil: I don’t know. There’s a great deal I don’t know, these days.' },
      verbs: { hug: stay('Father Eskil goes very still, and then puts one hand on your back, lightly, like a blessing he isn’t sure he’s allowed to give.') },
      bye: { say: '@eskil: Go carefully.' }
    },

    edda: {
      name: 'Edda', title: 'the meteorologist', suspect: true, art: 'edda', nouns: 'edda, edda varn, varn, miss varn, meteorologist, weather woman',
      here: 'in a gray sweater',
      desc: [
        { if: 'caught:edda_dome', say: 'A woman of thirty-five in a gray roll-neck sweater, dark hair cut short and straight as a ruler, ink on her fingers. She has stopped looking at her boots. She looks at you instead, steadily, the way you watch weather coming.' },
        { say: 'A woman of thirty-five in a gray roll-neck sweater, dark hair cut short and straight as a ruler, ink on her fingers. She speaks precisely, with a faint mainland accent, and listens to everything with her head a little on one side, like a bird.' }
      ],
      loc: [{ if: 'finale', room: 'bunker' }, { if: 'ch=3|ch=4', room: 'dome' }, { room: 'weather' }],
      greet: [
        { if: 'finale', say: 'Edda doesn’t say anything. She looks at the tape deck.' },
        { if: 'ch>=3 body_found', say: '@edda: So he didn’t go off the cliffs. I was wrong. I’m not often wrong about the weather.' },
        { if: 'ch=1', say: 'Edda is filling in a form under the lamp, and finishes the line before she looks up.\n@edda: The relief. You’ll forgive me — midnight observation. I’ve another at three, and at six. The weather doesn’t sleep and nor do I. Sit. Don’t touch the barograph.' },
        { say: '@edda: The relief. Coffee’s on the stove. Don’t touch the barograph.' }
      ],
      topics: {
        storm: {
          label: 'Saturday night', nouns: STORM_NOUNS,
          rules: [
            { if: 'caught:edda_dome', do: 'tally:alibi:alibi_edda', say: '@edda: Very well. I went out once. The anemometer cups were fouled with weed, out on the edge of the bog, and I went out to free them at two or so. It took ten minutes. I didn’t see anyone. I’m not proud of my boots.' },
            { lie: 'edda_dome', do: 'tally:alibi:alibi_edda', tell: 'As she says it, her eyes go, just once and very fast, to the rubber boots drying by the stove. They are caked black with peat to the ankle. Between the dome and this hut there is nothing but bare rock.', say: '@edda: In the dome, all night, nursing the radar. It went off line at half past two — storm fault — and I had it back by half past three. Then my three o’clock observation, late. Then bed.' }
          ]
        },
        rune: { label: 'Rune Aske', nouns: 'rune, aske, rune aske, operator, missing', say: '@edda: A careful man. He drank more than he let on, at the end. I told Halvard: the west cliffs, in that wind. A man goes out for air at night on this island and the wind takes the decision away from him.' },
        weather: { label: 'Her work', nouns: 'weather, work, observations, forms, three hours, midnight, met, readings', say: '@edda: Every three hours, day and night: midnight, three, six. Wind, pressure, cloud, sea. I send them to the mainland on my set. I haven’t slept a whole night in four years. You get used to it, or you don’t.' },
        radar: { label: 'The radar', nouns: 'radar, dome, plot, plotting board, contacts', say: '@edda: The dome is a storm radar. I track squall lines. The Directorate is fond of it for other reasons; that’s their business, not mine.' },
        answer: { label: 'Someone answering', if: 'clue:first_night', nouns: 'answer, answers, answering, someone answers, woman, voice, five past three, 0305, 0308', say: '@edda: An answer? To your broadcast? Then it’s a ship. Sound carries strangely over water on a still night. You’d be amazed what a cold layer of air will do.' },
        halvard: { label: 'Halvard', nouns: 'halvard, fisherman, rask', say: '@edda: Ask him what he brings back from beyond the skerries. Ask him where he was on Saturday.' },
        eskil: { label: 'Father Eskil', nouns: 'eskil, priest, father, chapel', say: '@edda: He goes up to the mast at night. Did you know? I’ve seen his lantern from the dome. A priest who creeps about a radio station at three in the morning. Ask him why.' },
        dagny: { label: 'Dagny', nouns: 'dagny, widow, lighthouse, holm', say: '@edda: She keeps a log of everything. I think it keeps her alive. I bring her the forecast every morning. She’s the nearest thing to a friend I have here.' },
        aron: {
          label: 'Aron', if: 'clue:aron', nouns: 'aron, brother, kolm, camp, letter, photograph',
          do: 'set:edda_shaken', say: 'Edda goes white, and then very still.\n@edda: You’ve been in my desk.\n@edda: He’s twenty-nine. He takes photographs. That’s all he ever did. That’s all I’m going to say to you about my brother.'
        }
      },
      shows: {
        toggle: { say: 'Edda looks at the toggle for exactly as long as it takes to look at a toggle.\n@edda: Half the island wears duffel coats.' },
        wxpad: { say: '@edda: Forms. Mine, I expect, or the Directorate’s. Anybody could take them from my bin. Is that what you think it is? Typewritten numbers? On an island with a numbers station on it?' },
        letter: { do: 'set:edda_shaken', say: 'She looks at the photograph for a long time.\n@edda: Put it back. Please. Put it back where you found it.' },
        buckle: { say: 'Edda doesn’t look at the buckle at all. She looks at you, and you see her decide not to say anything.' },
        nightlog: { say: '@edda: Groups. They mean nothing without the pad. Everybody on this island knows that much.' },
        '*': { say: '@edda: I can’t help you with that.' }
      },
      unknown: { say: '@edda: I couldn’t tell you.' },
      verbs: { hug: stay('Edda steps neatly out of the way.') },
      bye: { say: '@edda: Close the door. The wind gets into the barograph.' }
    },

    rune: {
      name: 'Rune Aske', title: 'the missing operator', art: 'rune', nouns: 'rune aske, operator',
      desc: 'Rune Aske, operator of Station 4.',
      loc: []
    }
  };
  var ABOUT = {
    halvard: { age: 'about 45', role: 'Fisherman, skipper of the Sula, Tova’s father' },
    tova: { age: 'eight', role: 'Halvard’s daughter. Draws the mast every day' },
    dagny: { age: 'sixty-eight', role: 'Keeps Skarth Light; widowed in 1956' },
    eskil: { age: 'about 55', role: 'Priest of a chapel with no roof' },
    edda: { age: 'about 35', role: 'Meteorologist; runs the weather station and the radar dome' },
    rune: { age: 'fifty-two', role: 'Operator of Station 4 for twelve years; missing since the storm' }
  };
  Object.keys(ABOUT).forEach(function (id) { S.npcs[id].about = ABOUT[id]; });

  S.notes = {
    rhyme: { title: 'Rune’s rhyme for the generator', text: 'Feed her, prime her, ease her, swing her, drop her, wake her, give her the house. In that order, or she sulks.' },
    method: { title: 'How to read the pad', text: 'Take the key from the message, digit by digit, without borrowing (3 − 7 = 6). Read the result in pairs: 01 = A, 02 = B … 26 = Z.' }
  };

  // ================================================================ PUZZLES
  var DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  S.puzzles = {
    // Edda's crossword, under her stool in the dome: she did it in her head
    crossword: {
      title: 'Too easy',
      spec: {
        kind: 'crossword', title: 'Too easy', doneText: 'Finished',
        prompt: 'A crossword from a three-week-old mainland paper. Edda did it in her head, in eleven minutes. Tap a square or a clue, and type.',
        rows: [
          'S#HERRING',
          'U#####M#L',
          'NET#PIANO',
          '##H#O#G#V',
          'FLU#L#ICE',
          'O#N#A#N##',
          'RADAR#EVE',
          'G#E#####Y',
          'EARRING#E'
        ],
        clues: {
          '2a': 'Silver fish; or a red one that leads you astray',
          '5a': 'Fisherman’s mesh',
          '7a': 'Grand, or upright',
          '8a': 'It goes round in winter',
          '9a': 'What the puddles wear in December',
          '10a': 'It sees in the dark, and reads the same both ways',
          '11a': 'The night before',
          '13a': 'It hangs from a lobe',
          '1d': 'On Skarth in December, it sets at three',
          '3d': 'Picture in the mind',
          '4d': 'Thrown down as a challenge',
          '6d': 'What follows the lightning',
          '7d': 'Like the bear of the far north',
          '8d': 'Smithy; or fake a signature',
          '12d': 'The calm at the middle of a storm'
        }
      },
      hints: ['Start with the short ones: “Fisherman’s mesh (3)” is NET, and “What the puddles wear in December (3)” is ICE.', 'Ten across reads the same both ways and sees in the dark: RADAR. Six down follows the lightning: THUNDER.', 'Across: HERRING, NET, PIANO, FLU, ICE, RADAR, EVE, EARRING. Down: SUN, IMAGINE, GLOVE, THUNDER, POLAR, FORGE, EYE.'],
      solve: [
        { if: 'here:edda', say: 'The last square goes in. It has taken you a good deal longer than eleven minutes. Edda reads it upside down from across the console, without seeming to look.\n@edda: You did it the long way round. Most people try lightning for six down, and then they have to rub it out.', do: 'att:edda:+5' },
        { say: 'The last square goes in. It has taken you a good deal longer than eleven minutes, and you have crossed things out.' }
      ]
    },
    // the spare rope on the jetty: not needed, but it has something to say about Halvard's hands
    lines: {
      title: 'The Sula’s lines',
      spec: {
        kind: 'tangle', title: 'The Sula’s lines', doneText: 'Clear', prompt: 'Halvard’s spare lines, every one through every other. Drag the pins about until no line crosses another.',
        pins: [[14, 14], [86, 14], [86, 86], [14, 86], [38, 36], [62, 36], [62, 64], [38, 64]],
        strings: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]
      },
      hints: ['Every place where two lines cross is a knot. Move one pin at a time, and watch the knots go.', 'Every pin takes three lines. Look for four pins that make a ring between them, and spread them out wide.', 'A box in a box: four pins in a big square, four in a small square inside it, and each corner tied to the corner nearest it.'],
      solve: { do: 'clue:sula_lines', say: 'One line at a time, you work them free and flake them down along the stones. They are good lines, looked after. Except one: the new red one is still stiff with salt, and in two places its lay is burned glassy smooth, where it ran hard and fast through somebody’s bare hands.' }
    },
    tune: {
      title: 'The monitor receiver',
      spec: { kind: 'dials', title: 'The monitor receiver', prompt: 'Four drum dials for the frequency, in kilohertz. Your orders give the station’s frequency. Rune’s note says this dial reads high. Set it so you will hear the station.', wheels: [DIGITS, DIGITS, DIGITS, DIGITS], answer: ['4', '6', '4', '0'] },
      can: 'ch=0',
      hints: ['Your orders give the frequency: 4625 kHz. But Rune’s handover note, on the cottage table, says something about this dial.', 'The note says the receiver reads fifteen high: set it fifteen above what you want.', '4625 + 15: set the dials to 4, 6, 4, 0.'],
      solve: { do: 'sfx:dial', say: 'The needle swings and settles. In the headphones the static changes color, the way it does when you’ve found a frequency: a deep, empty hush, like a shell held to your ear. Nothing on her yet. She reads at three.\nYou sit for a while in the warm green hall with the headphones round your neck. Twelve years Rune Aske sat here. The log says somebody answered him. The log says: near.', then: { do: 'ch:1 go:cottage' } }
    },
    otp: {
      title: 'Eight groups',
      spec: { kind: 'cipher', title: 'Eight groups', mode: 'caesar', tool: false, cipher: OTP_CIPHER, answer: OTP_PLAIN, prompt: 'The eight groups after the end tone, from your night log. Your pad, sheet 1, gives the key: ' + OTP_KEY + '. Take each key digit from the digit above it, without borrowing (3 − 7 = 6), then read the result in pairs: 01 is A, 26 is Z.' },
      can: 'pad_open has:nightlog',
      hints: ['Write the eight groups out, and the pad’s eight groups of key under them, digit under digit. Take the bottom digit from the top one; if it won’t go, add ten first (3 − 7 = 6).', 'The first group: 27646 take away 26415 is 01231 — that’s 01 23 1…: A, W… The pairs run on from one group into the next.', 'It reads: A WOMAN ANSWERS ASK TOVA.'],
      solve: { do: 'clue:rune_msg sfx:solve', say: 'Pencil on paper, digit by digit, the way the Directorate taught you in a classroom that smelled of floor polish. Pairs. Letters. Words.\nA WOMAN ANSWERS. ASK TOVA.\nRune Aske, a week dead, speaking to you in his own code, in his dead friend’s wife’s voice, from a reel of tape. A woman answers. On an island with three women on it, and one of them is eight.' }
    },
    glyphs: {
      title: 'Tova’s weather letters',
      specs: [
        { if: 'has:alphabet', spec: { kind: 'word', title: 'Tova’s weather letters', glyphs: 'rain', text: 'WEATHER HOUSE', answer: 'WEATHER HOUSE', showKey: true, prompt: 'The row of little weather pictures along the bottom of Tova’s drawing. Rune’s card gives the key.' } },
        { spec: { kind: 'word', title: 'Tova’s weather letters', glyphs: 'rain', text: 'WEATHER HOUSE', answer: 'WEATHER HOUSE', showKey: false, prompt: 'The row of little weather pictures along the bottom of Tova’s drawing. A drop is A, Tova says, and two drops B. Rune kept a card with the rest, in his desk.' } }
      ],
      hints: ['It’s a letter for every picture. Tova says a drop is A and two drops are B. Rune kept a card with all of them, in his desk drawer in the cottage.', 'Two words. The first has seven letters and ends with a snowflake (R); the second starts with a cloud with a bolt under it (H) and a rainbow (O).', 'WEATHER HOUSE.'],
      solve: { do: 'sfx:solve', say: 'WEATHER HOUSE.\nYou know exactly one weather house on Skarth. It stands on the windowsill of the lighthouse cottage, with two little doors: a woman who comes out for rain, and a man who comes out for fair.' }
    },
    generator: {
      title: 'Starting the old lady',
      spec: {
        kind: 'sequence', title: 'Starting the old lady', check: 'end', checkLabel: 'Start her',
        prompt: 'The generator, by flashlight. Every control you can reach. Rune’s rhyme: feed her, prime her, ease her, swing her, drop her, wake her, give her the house.',
        pads: [
          { id: 'field', label: 'Field switch on', mark: '✦', sfx: 'click' },
          { id: 'crank', label: 'Swing the crank', mark: '↻', sfx: 'dial' },
          { id: 'fuel', label: 'Open the fuel cock', mark: '◉', sfx: 'click' },
          { id: 'house', label: 'Changeover to station', mark: '⌂', sfx: 'gate' },
          { id: 'down', label: 'Decompression lever down', mark: '▽', sfx: 'slide' },
          { id: 'prime', label: 'Prime the pump', mark: '⇡', sfx: 'tick' },
          { id: 'up', label: 'Decompression lever up', mark: '△', sfx: 'slide' }
        ],
        answer: ['fuel', 'prime', 'up', 'crank', 'down', 'field', 'house'],
        tapeHint: 'What you’ve done, in order', emptyText: 'You haven’t touched anything yet.',
        failText: 'The old lady coughs once, stinks of unburned diesel, and dies. Try again, and ask her properly.'
      },
      can: 'power_out',
      hints: ['Rune’s rhyme is in your Notes, and chalked on the panel: feed her, prime her, ease her, swing her, drop her, wake her, give her the house. Each word is one of the controls.', 'Feed: the fuel cock. Prime: the pump. Ease: lift the decompression lever so she’ll turn. Swing: the crank. Drop: the lever down. Wake: the field switch. The house: the changeover.', 'Fuel cock, prime, decompression up, crank, decompression down, field switch, changeover.'],
      solve: {
        do: 'clr:power_out set:power_on set:log_gone remove:logbook go:bunker',
        say: 'On the third swing the old lady catches, coughs black smoke, stumbles — and finds her feet, and settles into her thud. The needles lift. The field comes up. You throw the changeover, and somewhere above you every light on Skarth comes back at once.\nYou go up the steps into the transmitter hall with the cabinets waking around you.',
        then: { do: 'clue:log_gone set:tova_missing sfx:door', say: 'And stop.\nThe desk is bare. The station logbook is gone.\nAcross the concrete from the open door to the desk, and back again: footprints, black, half dried. Peat. While you were down in the dark with the flashlight in your teeth, a few yards below, somebody came down out of the storm, took it, and went.\nThe outer door bangs. Halvard, streaming wet, no cap, his face gray.\n@halvard: Is she here? Tova — have you seen Tova? She’s not in the house. Her coat’s gone. She was drawing, and then she said — she said Mr. Aske was cold, in the black water — and she went out in this —\nHe’s gone again before you can answer, shouting her name into the rain.' }
      }
    },
    bar: {
      title: 'The bar at the Drowned Harbor',
      spec: { kind: 'clock', title: 'The bar at the Drowned Harbor', face: 'roman', start: '12:00', step: 5, answer: '03:10', prompt: 'The plotting board: the boat was 7½ miles out at 2.10, 6 at 2.20, 4½ at 2.30, coming straight for the bar at a steady speed. The tide table: high water 3.30 on the night of the 14th, and shoal boats clear the bar from 20 minutes before high water. When did the boat cross the bar? Set the hands.' },
      can: 'clue:ghost_plot has:tidetable',
      hints: ['How fast was it coming? Each ten minutes it came a mile and a half closer.', 'At that speed it reached the bar at three o’clock. But could it cross at three? Look at the tide.', 'High water at 3.30; the bar opens twenty minutes before. It crossed at ten past three.'],
      solve: { do: 'clue:boat_time sfx:clock', say: 'Ten past three.\nAt three o’clock the gray boat was lying off the bar with her engine idling, waiting for water. At ten past, she crossed. Somebody on this island knew she was coming, put the radar out at half past two so she’d never be on the plot, and walked down to the old harbor in a gale to meet her.' }
    }
  };

  // ================================================================ CLUES (the case board)
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  S.clues = {
    'person:rune': person('rune', 'Operator of Station 4 for twelve years. Missed every sked since eight o’clock on Sunday the 15th.'),
    'person:halvard': person('halvard', 'Fisherman. Rowed you out. Says he was in bed on Saturday night and the Sula never left the slip.'),
    'person:dagny': person('dagny', 'Keeps the light, and watches every other light on the island. Her husband drowned in 1956; she says the voice read his name.'),
    'person:eskil': person('eskil', 'A priest who stopped believing in 1951 and kept the collar. Rune’s opponent at chess for twelve years.'),
    'person:edda': person('edda', 'Meteorologist. Runs the weather station and the radar dome. Sends the weather to the mainland every three hours, day and night.'),
    answers: { title: 'Somebody answers', kind: 'word', nouns: 'answers, answer', text: 'Rune’s log: since October, every few nights, someone answers the three o’clock broadcast at 03.05. Four groups, a woman’s voice, “strong, near.” His last entry: 23.40 on Saturday the 14th, the storm night. “All well.”' },
    first_night: { title: 'Your first night', kind: 'time', nouns: 'first night, splice, name', text: 'At 03.00 the voice read reel 13. After the end tone, a splice: eight extra groups, then your name in pairs of numbers. At 03.08 someone on Skarth answered: four groups, a woman’s voice, close and strong.' },
    lie_eskil_chapel: { title: 'Eskil’s tell', kind: 'lie', npc: 'eskil', text: 'Says he kept vigil in the chapel all Saturday night. There’s diesel on the hem of his cassock, and there’s no engine at the chapel.' },
    lie_edda_dome: { title: 'Edda’s tell', kind: 'lie', npc: 'edda', text: 'Says she spent the storm night in the dome, nursing the radar. Her boots by the stove are black with peat to the ankle, and there’s no peat between the dome and her hut.' },
    lie_halvard_home: { title: 'Halvard’s tell', kind: 'lie', npc: 'halvard', text: 'Says he was in bed all Saturday night and the Sula never left the slip. His palms are scored with half-healed rope burns.' },
    marit: { title: 'The voice', kind: 'word', nouns: 'voice, marit, lady', text: 'Eskil: the voice is Marit Lunde, his wife. She recorded the digits for the Directorate in 1949 and died in 1951. He comes to the mast every night to hear her.' },
    rune_msg: { title: 'A dead man’s message', kind: 'word', nouns: 'message, dead mans message, eight groups', text: 'The eight extra groups, read with your emergency pad: A WOMAN ANSWERS. ASK TOVA.' },
    wxpad: { title: 'A home-made pad', kind: 'thing', icon: 'wxforms', nouns: 'home made pad, homemade pad, pad sheets', text: 'Hidden in the base of Dagny’s weather house: a one-time pad typed on sheets cut from WEATHER FORM 3. One sheet torn out by a child.' },
    sula_lines: { title: 'The red line', kind: 'thing', nouns: 'red line, spare lines, rope', text: 'One of the Sula’s spare lines, new and red, burned glassy smooth in two places where it ran fast through somebody’s bare hands.' },
    weather_gift: { title: 'A present', kind: 'word', nouns: 'present, gift', text: 'Dagny: Edda Varn gave her the weather house last Easter, and has looked at it every morning since.' },
    log_gone: { title: 'Peat on the floor', kind: 'thing', icon: 'logbook', nouns: 'peat, footprints, prints', text: 'While you restarted the generator in the dark, someone took the December logbook from the bunker desk, and left black peat footprints.' },
    body: { title: 'What the bog kept', kind: 'thing', nouns: 'bog, cutting, body', text: 'Rune Aske, in the flooded cutting on the bog. No wound: he went in alive. His watch stopped at 2.58. His satchel is gone.' },
    toggle: { title: 'A horn toggle', kind: 'thing', icon: 'toggle', nouns: 'toggle', text: 'In Rune’s fist: a horn toggle off a duffel coat, on a broken cord. Not his: all of his are on his coat.' },
    coat: { title: 'The coat on the peg', kind: 'thing', nouns: 'coat, duffel coat', text: 'Edda Varn’s duffel coat: a toggle missing, and the broken cord matches the one in Rune’s hand.' },
    ghost_plot: { title: 'Ghosts on the glass', kind: 'time', nouns: 'plot, ghosts, plotting board', text: 'The dome’s plotting board, the storm night: a contact on the Drowned Harbor bearing at 02.10 (7½ miles), 02.20 (6), 02.30 (4½). Then the radar went off, by its own main switch, until 03.28.' },
    boat_time: { title: 'Ten past three', kind: 'time', nouns: 'boat, bar, crossing', text: 'The gray boat reached the bar at three and had to wait for the tide. It crossed into the Drowned Harbor at 03.10, when there was water enough.' },
    light_log: { title: 'Dagny’s light log', kind: 'time', nouns: 'light log, lights, lamps', text: '02.31 dome dark. 02.44 a lamp, mast to chapel, running. 02.50 two lamps on the bog toward the old cutting. 02.58 one lamp, standing still. 03.05 the lamp goes on toward the Drowned Harbor. 03.10 a light at the bar. 03.28 dome lit.' },
    gray_boat: { title: 'The other boat', kind: 'word', nouns: 'gray boat, launch', text: 'Halvard, coming home from the skerries: a gray launch with no lights crossed the bar about ten past three. A storm lamp waited on the shingle, and a woman’s voice called to it in the Federation tongue.' },
    eskil_bunker: { title: 'In the tunnel', kind: 'word', nouns: 'tunnel, give it back', text: 'Eskil was in the cable tunnel at twenty to three on the storm night. Above him in the hall, a woman’s voice: “Rune. Give it back.” He ran.' },
    charred: { title: 'In Edda’s stove', kind: 'thing', icon: 'buckle', nouns: 'stove, ash, charred, buckle', text: 'Raked from the ash of the weather-station stove: the burned spine of the December logbook, and a satchel buckle stamped R. A.' },
    aron: { title: 'Kolm Camp', kind: 'thing', icon: 'envelope', nouns: 'kolm, camp, aron, brother, letter', text: 'In Edda’s desk: a letter from her brother Aron, a prisoner of the Federation in Kolm Camp. “Do what they ask and I will be home by summer.”' }
  };

  // ================================================================ SCRIPTS
  function broadcast(ctx) {
    var St = ctx.S, letters = nameLetters(St);
    clockTo(ctx, '02:58');
    var coda = letters === 'YOU' ? ' It spells YOU.' : (letters === 'RELIEF' || letters === 'OPERATOR') ? ' It spells ' + letters + '. It means you.' : ' It is your name.';
    ctx.say('You sit down at the desk, put the headphones on, and wait.\nAt two minutes to three the tape deck wakes by itself: a relay clacks in the timer, the capstan turns, the big reel begins to feed. A tone, held. Then a woman’s voice.\nShe is young, and calm, and very close, as if her mouth were an inch from your ear. “Attention. Attention. Four. Two. Seven. Seven.” And then the groups, five figures at a time, unhurried, every digit given its full weight. Thirty-one groups. You write them down, because it is the job. Your hand is not quite steady.\nThe end tone. The reel should stop. It doesn’t.\nA splice ticks through the heads — you hear it, a tiny dry click — and she goes on, the same voice, the same calm: eight groups more. Then a pause, longer than any pause there should be on a tape. Then, slowly, in pairs:\n“' + spokenPairs(St) + '.”\nPairs. One is A; two is B; the oldest code there is, a child’s code. You have the letters before you know you’ve worked them out: ' + letters.split('').join('. ') + '.' + coda + '\nThe reel runs on into silence, and stops.');
    ctx.say('At eight minutes past three a carrier comes up on the frequency, close and strong — so close the headphones buzz with it. A woman’s voice, and not the same woman: flat, quick, nearer than the sea. Four groups. Then nothing.\nSomeone on this island has just answered you.\nYou write it all down on a night-log sheet. You find you have written the time against every line, like evidence.\nAnd under your feet, through the grille in the floor, from the engine room below: someone is crying.');
    clockTo(ctx, '03:10');
    ctx.act('set:broadcast_done set:heard_broadcast give:nightlog clue:first_night sfx:reveal');
  }
  S.scripts = {
    listen: [
      { if: 'power_out', say: 'The headphones are dead. Everything down here is dead.' },
      { if: '!solved:tune', say: 'You put the headphones on. Static, and somewhere far off a ship talking in Morse, and nothing else. The receiver isn’t on the station’s frequency. (*use receiver* to set the dials.)' },
      { if: 'ch=0', say: 'Static, on 4625: a deep, empty hush. She reads at three in the morning.' },
      { if: 'ch=1 broadcast_done', say: 'Only the carrier now, hissing in the headphones. She won’t read again until tomorrow night. Under your feet, through the grille, someone is still crying.' },
      { if: 'ch=1 count:alibi<4', say: 'The station clock says it is nowhere near three. You have hours yet. (You meant to look the islanders in the face before the broadcast: your goals in the Notes tab say who.)' },
      { if: 'ch=1', do: broadcast },
      { if: 'confessed', say: 'The carrier, hissing. Nothing else. Nothing at all.' },
      { if: 'finale', say: 'Not yet. A few minutes more. Say what you have to say first.' },
      { if: 'ch=4', say: 'Static, waiting. Tonight is the last night on reel 13. She reads at three.' },
      { say: 'Static on 4625, the sound of a shell held to your ear. She only reads at three.' }
    ],
    decode: [
      { if: 'solved:otp', say: 'You know what it says now: A WOMAN ANSWERS. ASK TOVA.' },
      { if: '!pad_open', say: 'You need the key, and the key is your emergency pad, still sealed. (*open pad*: your orders allow it, on loss of the operator.)' },
      { do: 'puzzle:otp', say: 'You lay the pad sheet under the night log, group under group, and take up a pencil.' }
    ],
    answer: [
      { if: 'answer_read', say: 'You know what the answer said: RELIEF HERE.' },
      { if: '!has:nightlog', say: 'You’d need the answer to read, and that’s on your night log.' },
      { do: 'set:answer_read sfx:paper', say: 'The first unused sheet of the home-made pad, under the four groups you took down at eight minutes past three. You do the sums twice, because you don’t want them to come out.\nRELIEF HERE.\nWhoever owns these sheets stood at a transmitter on this island on your first night, and told someone over the sea that you had come.' }
    ]
  };

  // ================================================================ TRIGGERS
  function evIs(v, room) { return function (St, ctx) { return !!ctx && !!ctx.ev && ctx.ev.type === 'act' && ctx.ev.v === v && St.p.A.room === room; }; }
  S.triggers = [
    // the broadcast, for a player who simply waits in the hall
    { id: 'wait_bunker', repeat: true, if: function (St, ctx) { return St.ch === 1 && !St.flags.broadcast_done && evIs('wait', 'bunker')(St, ctx); }, do: 'run:listen' },
    // after the broadcast, the tunnel
    { id: 't1_engine', if: 'ch=1 broadcast_done in:engine !clue:marit', say: 'The engine room is empty. The generator thuds. In the corner the little iron door of the cable tunnel stands open, and from far down the crawlway, going away: a scrape, a gasp, the bob of a lantern. Toward the mast.' },
    { id: 't1_end', if: 'ch=1 clue:marit', do: 'ch:2 go:cottage' },
    // the storm
    { id: 't2_end', if: 'ch=2 solved:glyphs has:wxpad clue:weather_gift', do: 'ch:3 set:power_out set:bunker_open go:mast sfx:thunder' },
    // Tova, and what the bog kept
    { id: 't3_bog', if: 'ch=3 tova_missing !tova_found in:bog', do: 'set:tova_found set:body_found sfx:thunder',
      say: 'Your flashlight finds her at the edge of the old cutting: a small figure in a yellow coat, kneeling in the rain, looking down into the black water as if it were a window.\n@tova: He’s here. Mr. Aske. The lady told me.\nYou get your arms round her. She’s ice cold and quite calm. And then the lightning comes again, close, and in the white flash, for one instant, you see what she is looking at.\nA hand. Just under the surface of the black water: open, pale, very still, as if it were reaching up for something it never got.\nYou shout. You go on shouting until there are lamps coming across the bog: Halvard first, running, who snatches Tova up and holds her and can’t speak; then the priest with his lantern; then Edda Varn in oilskins, with a storm lamp, who looks down into the cutting for a long time.\n@edda: The cliffs. I said the cliffs. I said he’d gone off the west cliffs.\nIt takes the three of you and a boat hook to bring Rune Aske up out of the peat. The bog lets him go with a long sound, like a breath let out. Halvard carries Tova home. You and Eskil carry Rune between you to the chapel ruin, because Eskil asks you to.' },
    { id: 't3_end', if: 'ch=3 has:toggle', do: 'ch:4' },
    // the last night: when it can all be said
    { id: 't4_finale', if: 'ch=4 clue:coat clue:boat_time clue:light_log clue:aron', do: function (ctx) { clockTo(ctx, '02:40'); ctx.act('set:finale go:bunker sfx:bell'); },
      say: 'You know. It sits in you like cold water: who, and how, and why.\nIt is twenty to three. You go round the island in the dark one last time, door to door — the lighthouse, the blue door, the chapel, the dome — and you ask each of them to come to the bunker before three. Nobody asks why.\nThey come up the hill one by one with their lamps, and stand about the transmitter hall in their coats among the humming cabinets: Dagny with her hands folded; Halvard with his cap in his fists; Father Eskil, who has left the candle burning in the chapel; and last, Edda Varn, in a sweater too thin for the night, her duffel coat left on its peg.\nThe timer on the tape deck stands at eighteen minutes to three. Say it: who, how and why. (*accuse*, or use the button above the story to make your accusation.)' }
  ];

  // ================================================================ GOALS (the Notes tab)
  S.goals = [
    // chapter 0
    { id: 'g0_orders', if: 'ch=0', text: 'Read your orders (*read orders*).', done: 'read_orders' },
    { id: 'g0_station', if: 'ch=0', text: 'Find the station: the keeper’s cottage is up the track, northwest of the village.', done: 'meseen:cottage' },
    { id: 'g0_bunker', if: 'ch=0', text: 'Open the bunker at the foot of the mast with the station keys.', done: 'bunker_open' },
    { id: 'g0_log', if: 'ch=0', text: 'Read the station logbook, on the desk in the transmitter hall.', done: 'read_log' },
    { id: 'g0_tune', if: 'ch=0', text: 'Tune the monitor receiver to the station’s frequency.', done: 'solved:tune' },
    // chapter 1
    { id: 'g1_dagny', if: 'ch=1', text: 'Call on Dagny Holm, who keeps the light (southwest of the village, up in the lantern).', done: 'met:dagny' },
    { id: 'g1_eskil', if: 'ch=1', text: 'Find Father Eskil at the chapel ruin (northeast of the village).', done: 'met:eskil' },
    { id: 'g1_edda', if: 'ch=1', text: 'Find Edda Varn at the weather station, past the radar dome.', done: 'met:edda' },
    { id: 'g1_alibi', if: 'ch=1', text: 'Ask all four of them — Halvard too, at home — where they were on Saturday night. (*Watch* someone first, and you’ll see if they lie.)', done: 'count:alibi>=4' },
    { id: 'g1_three', if: 'ch=1', text: 'Be in the bunker at three o’clock, with the headphones on.', done: 'broadcast_done' },
    { id: 'g1_tunnel', if: 'ch=1 broadcast_done', text: 'Someone was crying under the floor. Find them.', done: 'clue:marit' },
    // chapter 2
    { id: 'g2_pad', if: 'ch=2', text: 'Open your emergency pad. (Your orders allow it: the operator is lost.)', done: 'pad_open' },
    { id: 'g2_otp', if: 'ch=2', text: 'Read the eight extra groups on your night log against the pad.', done: 'solved:otp' },
    { id: 'g2_tova', if: 'ch=2 solved:otp', text: 'Ask Tova, at Halvard’s house, about Mr. Aske.', done: 'has:drawing' },
    { id: 'g2_glyphs', if: 'ch=2 has:drawing', text: 'Read the weather letters on Tova’s drawing.', done: 'solved:glyphs' },
    { id: 'g2_house', if: 'ch=2 solved:glyphs', text: 'Find the weather house, and what’s hidden in it.', done: 'has:wxpad' },
    { id: 'g2_gift', if: 'ch=2 has:wxpad', text: 'Ask Dagny where her weather house came from.', done: 'clue:weather_gift' },
    // chapter 3
    { id: 'g3_power', if: 'ch=3', text: 'Get the station’s generator going again: the engine room, under the transmitter hall.', done: 'solved:generator' },
    { id: 'g3_tova', if: 'ch=3 tova_missing', text: 'Find Tova. She said Mr. Aske was cold, in the black water.', done: 'tova_found' },
    { id: 'g3_body', if: 'ch=3 body_found', text: 'Look at Rune Aske, in the chapel ruin.', done: 'has:toggle' },
    // chapter 4
    { id: 'g4_coat', if: 'ch=4', text: 'Find the duffel coat the toggle came from.', done: 'clue:coat' },
    { id: 'g4_dome', if: 'ch=4', text: 'Look closely at the plotting board in the radar dome.', done: 'clue:ghost_plot' },
    { id: 'g4_tides', if: 'ch=4', text: 'Find a tide table for December.', done: 'has:tidetable' },
    { id: 'g4_bar', if: 'ch=4 clue:ghost_plot has:tidetable', text: 'Work out when the boat crossed the bar at the Drowned Harbor.', done: 'solved:bar' },
    { id: 'g4_light', if: 'ch=4', text: 'Ask Dagny what she saw from the lantern that night.', done: 'clue:light_log' },
    { id: 'g4_why', if: 'ch=4', text: 'Find out why anyone would do it.', done: 'clue:aron' },
    { id: 'g4_halvard', if: 'ch=4 !finale', text: 'If you can: get the truth out of Halvard about Saturday night, and what else he saw.', done: 'clue:gray_boat' },
    { id: 'g4_accuse', if: 'finale', text: 'Say who, how and why (*accuse*).', done: 'confessed' },
    { id: 'g4_choose', if: 'confessed', text: 'Decide what becomes of Station 4.', done: 'ended' },
    // the epilogue
    { id: 'g5_end', if: 'ch=5', text: 'Station 4 is closed, one way or another.', done: 'ended' }
  ];

  // ================================================================ HINTS (first match wins)
  S.hints = [
    { id: 'choose', if: 'confessed', tiers: ['Decide what becomes of Station 4: keep it on the air, cut the mast down, or answer the voice. If you closed the choice, the Decide button is in the banner above the story.'] },
    { id: 'accuse', if: 'finale', tiers: ['You have it all. Make your accusation: the button is above the story. (Or *accuse*.) Say who, how and why.', 'Who: whose coat lost a toggle? How: think of the bog, and a hand held up. Why: what would Rune have put in the eight o’clock sked?', 'Edda Varn: chased him onto the bog and let the cutting take him, to keep the answering broadcasts a secret.'] },
    // chapter 4
    { id: 'h4_coat', if: 'ch=4 !clue:coat', tiers: ['The toggle is horn, off a duffel coat. Who on Skarth wears one? Rune’s own toggles were all on his coat.', 'There’s a duffel coat on a peg by the door of the weather station. You have the toggle.', 'At the weather station: *examine coat*.'] },
    { id: 'h4_dome', if: 'ch=4 !clue:ghost_plot', tiers: ['The radar dome went dark for an hour on the storm night. What was it looking at, just before?', 'Grease pencil wipes off glass, but never entirely. Look at the plotting board in the dome, by flashlight.', 'In the radar dome: *examine plotting board*.'] },
    { id: 'h4_tides', if: 'ch=4 !has:tidetable', tiers: ['A boat crossing a sand bar needs water. A fisherman keeps the tides by his door.', 'There’s a tide table pinned by Halvard’s door.', 'In Halvard’s house: *take tide table*.'] },
    { id: 'h4_bar', if: 'ch=4 !solved:bar', tiers: ['Read the tide table with the plotting board in mind.', 'The boat came a mile and a half closer every ten minutes. The bar only opens twenty minutes before high water.', '*read tide table* (or *examine bar* at the Drowned Harbor), and set the clock.'] },
    { id: 'h4_light', if: 'ch=4 !clue:light_log', tiers: ['Somebody on this island watches every light, every night, and writes them down.', 'Dagny keeps a log of the lights. Now that Rune has been found, she may read it to you.', 'Up in the lantern: *ask Dagny about the lights*.'] },
    { id: 'h4_why', if: 'ch=4 !clue:aron', tiers: ['People don’t betray their own side for nothing. What does the answerer want, more than anything?', 'Edda is at the dome tonight; her hut is empty. Her desk drawer is locked — but one of your station keys is tagged MET HUT.', 'At the weather station: *unlock drawer*, then *read letter*.'] },
    // chapter 3
    { id: 'h3_power', if: 'ch=3 !solved:generator', tiers: ['The station is dead. Its generator is in the engine room, under the transmitter hall.', 'Rune’s rhyme (in your Notes, and chalked on the panel): feed her, prime her, ease her, swing her, drop her, wake her, give her the house.', 'In the engine room, *use panel*: fuel cock, prime, decompression up, crank, decompression down, field switch, changeover.'] },
    { id: 'h3_tova', if: 'ch=3 tova_missing !tova_found', tiers: ['Where would a child go who thinks Mr. Aske is cold, in the black water?', 'Black water: the flooded peat cuttings on the bog.', 'Go to the bog.'] },
    { id: 'h3_body', if: 'ch=3 body_found !has:toggle', tiers: ['They’ve carried Rune to the chapel ruin.', 'In the chapel: *examine Rune*.'] },
    // chapter 2
    { id: 'h2_pad', if: 'ch=2 !pad_open', tiers: ['Your orders say the emergency pad may be opened on loss of the operator. Rune is lost.', '*open pad*.'] },
    { id: 'h2_otp', if: 'ch=2 !solved:otp', tiers: ['Rune held the twin of your pad. The extra groups are for you.', '*use pad on night log*, then work it out: key from message, digit by digit, then pairs of digits as letters.'] },
    { id: 'h2_tova', if: 'ch=2 !has:drawing', tiers: ['Ask Tova, the message says. She’s at home today, at Halvard’s house.', 'At Halvard’s house: *ask Tova about Mr. Aske*.'] },
    { id: 'h2_glyphs', if: 'ch=2 !solved:glyphs', tiers: ['The pictures along the bottom of Tova’s drawing are letters. Rune kept a key card.', 'Open the desk drawer in the keeper’s cottage, and take the card. Then *read drawing*.'] },
    { id: 'h2_house', if: 'ch=2 !has:wxpad', tiers: ['There’s one weather house on Skarth: on Dagny’s windowsill, in the lighthouse cottage.', 'In the lighthouse cottage: *search weather house*.'] },
    { id: 'h2_gift', if: 'ch=2 !clue:weather_gift', tiers: ['Somebody hid those sheets in Dagny’s weather house. Where did it come from?', 'In the lighthouse cottage: *ask Dagny about the weather house*.'] },
    // chapter 1
    { id: 'h1_meet', if: 'ch=1 count:alibi<4', tiers: ['Four people were somewhere on the night of the storm: Halvard, Dagny, Father Eskil and Edda. Find each one and *ask about Saturday night*.', 'Halvard is at home behind the blue door, east of the village. Dagny is up in the lantern of the light, southwest. Eskil is at the chapel ruin, northeast. Edda is at the weather station, north past the dome.', 'To catch a lie: *watch* the person first, then *ask* them about Saturday night.'] },
    { id: 'h1_three', if: 'ch=1 !broadcast_done', tiers: ['The broadcast is at three. Be in the transmitter hall.', 'In the transmitter hall: *wear headphones*, or just *wait*.'] },
    { id: 'h1_tunnel', if: 'ch=1 !clue:marit', tiers: ['Someone was crying under the floor: the engine room, down the steps from the hall.', 'The cable tunnel runs from the engine room out to the foot of the mast. Whoever it was went that way.', 'Go up to the mast field and *talk to Eskil*.'] },
    // chapter 0
    { id: 'h0_orders', if: 'ch=0 !read_orders', tiers: ['You’ve a coat full of paper. Start with your orders.', '*read orders*.'] },
    { id: 'h0_station', if: 'ch=0 !meseen:cottage', tiers: ['The station is on the hill. The track goes up from the village.', 'From the jetty go north to the village, then northwest to the keeper’s cottage.'] },
    { id: 'h0_bunker', if: 'ch=0 !bunker_open', tiers: ['The transmitter is in the bunker under the mast, north of the cottage.', 'At the mast field: *unlock door*.'] },
    { id: 'h0_log', if: 'ch=0 !read_log', tiers: ['Rune’s note says: the log is on the desk in the hall. Read it.', 'In the transmitter hall: *read logbook*.'] },
    { id: 'h0_tune', if: 'ch=0 !solved:tune', tiers: ['Your orders give the frequency, and Rune’s handover note (on the cottage table) says something about this receiver.', 'In the transmitter hall: *use receiver*. The dial reads fifteen high.', 'Set the dials to 4640.'] },
    { id: 'any', tiers: ['Look around you, and read your goals in the Notes tab. Everything you’ve learned is on the case board.'] }
  ];

  // ================================================================ TRY ANYTHING (story verbs)
  function nameOf(ctx, o) {
    if (!o) return null;
    var e = o.t === 'item' ? S.items[o.id] : o.t === 'feat' ? S.features[o.id] : o.t === 'npc' ? S.npcs[o.id] : null;
    if (!e) return null;
    return o.t === 'npc' || e.proper ? e.name : 'the ' + e.name;
  }
  function fun(none, some) {
    return function (ctx) {
      var nm = nameOf(ctx, ctx.ev && ctx.ev.o);
      ctx.to(ctx.me, nm && some ? some.replace(/\{it\}/g, nm).replace(/\{It\}/g, nm.charAt(0).toUpperCase() + nm.slice(1)) : none);
    };
  }
  function byWord(table, dflt) {
    return function (ctx) {
      var w = String((ctx.ev && ctx.ev.text) || '').toLowerCase().split(/\s+/)[0];
      (table[w] || dflt)(ctx);
    };
  }
  var SHOUT = byWord({
    scream: fun('You scream, once, as loud as you can. The wind takes it out of your mouth and drops it somewhere over the sea. Nothing on Skarth so much as turns its head.', 'You scream at {it}. It doesn’t care.')
  }, fun('“Hello?” you call. The wind takes it. And then — it must be the wind — something calls “Hello?” back, a long way off, in your own voice.', 'You shout at {it}. The wind takes the words away before they get there.'));
  var SING = byWord({
    play: fun('There’s nothing to play on Skarth but the wind, and it plays the guy wires by itself.', 'You leave {it} alone.'),
    whistle: fun('You whistle a few notes into the wind. The guy wires on the hill take them up, it seems to you, and hold them, and won’t give them back.', 'You whistle at {it}. Nothing whistles back. You stop.'),
    hum: fun('You hum under your breath. Somewhere in the humming there are numbers, and you stop.', 'You hum at {it}. It hums nothing back.')
  }, fun('You sing a few bars of something from the mainland. It sounds very small out here.', 'You sing to {it}. It doesn’t mind.'));
  var TOUCH = fun('You put out a hand into the cold. Nothing touches it back. Good.', 'You touch {it}. Cold. Everything on Skarth is cold.');
  S.verbs = {
    call: SHOUT, shout: SHOUT, yell: SHOUT, scream: SHOUT,
    play: SING, sing: SING, whistle: SING, hum: SING,
    hold: TOUCH, touch: TOUCH, feel: TOUCH,
    think: fun('You think it over. Who was where, at three in the morning, on the night of the storm. The case board has it all laid out; your goals in the Notes tab say what’s still missing.', 'You think about {it}. Look at it closely: *examine* it.'),
    jump: fun('You jump on the spot to get the blood going. Your boots come down on Skarth, and Skarth doesn’t notice.', 'You eye {it}, and think better of jumping on it.'),
    dance: fun('You do a few steps, alone, for warmth. It isn’t a dancing sort of island.', 'You dance with {it}. It leads.'),
    clap: fun('You clap once. The sound goes off over the rock and doesn’t come back.', 'You clap at {it}. Nothing.'),
    laugh: fun('You laugh, out loud, at nothing. It sounds wrong here, and you stop.', 'You laugh at {it}. It doesn’t laugh back.'),
    cry: fun('You give yourself one minute. Then you put it away, where you’ll find it later.', 'You have a moment, about {it}. Then you put it away.'),
    kick: fun('You kick a stone. It skitters away and drops into water somewhere, a long way down.', 'You kick {it}. Your toe complains. {It} does not.'),
    hit: fun('You punch the air. The air takes it.', 'You thump {it}. It doesn’t care.'),
    hug: fun('You wrap your arms round yourself in your coat. It helps, a little.', 'You hug {it}. It’s been that kind of week.'),
    kiss: fun('You blow a kiss into the wind, for luck. The wind keeps it.', 'You kiss {it}. Nobody sees. Probably.'),
    swim: fun('The sea round Skarth is four degrees above freezing. You would last eleven minutes. Rune told somebody that once.', 'You can’t swim in {it}.'),
    pray: fun('You close your eyes and try. Out here, it feels like talking into a dead microphone.', 'You close your eyes for a moment over {it}.'),
    smile: fun('You smile to yourself. It feels stiff, like a coat you haven’t worn in a while.', 'You smile at {it}.'),
    nod: fun('You nod, to nobody.', 'You nod at {it}.'),
    sit: fun('You sit down on the nearest cold thing for a minute and listen to the island. Then you get up.', 'You sit on {it} a moment.'),
    sleep: fun('Not tonight. Not on this island. Not till you know.', 'Not now.'),
    eat: fun('You eat a square of chocolate from your pocket. It tastes of the boat.', 'Better not eat {it}.'),
    drink: fun('You drink from the flask in your coat. Coffee, cold, from the mainland. It tastes like somewhere else.', 'Better not drink {it}.'),
    wave: fun('You wave, at nothing. On the hill, the mast’s red lamps blink as if in answer, but they always blink.', 'You wave at {it}.'),
    knock: fun('You knock on the nearest wall. Nobody knocks back. You wait, to be sure.', 'You knock on {it}. Nothing answers.'),
    climb: fun('There’s nothing here to climb.', 'You can’t climb {it}.'),
    wake: fun('You’re awake. On Skarth, you are always awake.', 'You’re awake.')
  };

  // ================================================================ OPENING
  S.onStart = { say: S.chapters[0].intro };

  // ================================================================ THE ACCUSATION
  var HOWS = [
    { id: 'bog', label: 'Chased him onto the bog and let the cutting take him' },
    { id: 'struck', label: 'Struck him down in the bunker and carried him to the bog' },
    { id: 'boat', label: 'Took him out in the storm to the gray boat' },
    { id: 'lured', label: 'Lured him into the bog with a voice in the dark' }
  ];
  var WHYS = [
    { id: 'secret', label: 'To keep the answering broadcasts a secret' },
    { id: 'money', label: 'To protect the smuggling money' },
    { id: 'voice', label: 'To keep the voice on the air' },
    { id: 'revenge', label: 'For a drowning, long ago' }
  ];
  function labelOf(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label; return null; }
  function lc(s) { return s ? s.charAt(0).toLowerCase() + s.slice(1) : ''; }
  var WRONG = {
    halvard: 'Halvard stares at you.\n@halvard: Me? I was beyond the skerries with twelve crates of the Federation’s gin and the sea coming green over the bow. Ask the trawler. Ask the Sula.',
    eskil: 'Father Eskil only bows his head, like a man who has been accused of worse, by better.',
    dagny: 'Dagny looks at you over her spectacles.\n@dagny: I was in my lantern, writing down what I saw. I wrote down who did it. I just didn’t know it.'
  };
  var CONFESSION = 'The timer clicks. Two minutes to three. The deck wakes, the capstan turns, and the voice begins from the speaker over the door: “Attention. Attention…” Nobody moves to turn her down. Edda Varn talks over her, quietly, looking at the turning reel and not at any of you.\n' +
    '@edda: Aron is my brother. He’s twenty-nine. In seventy-one he crossed the border with a camera to photograph a harbor he had no business photographing, and they put him in Kolm Camp. In the spring a man came to my lodgings on the mainland and said my brother could come home by summer, if I took the post on Skarth and watched the sea for them. So I watched. Ships on my radar. Four groups at five past three, on your frequency, while the station’s own carrier was still warm and nobody would think twice about a second voice.\n' +
    '@edda: Then Tova found my hiding place. A child. I never thought of a child. She took one sheet and gave it to Rune, and he was cleverer than I was: he read my answers with it. On Saturday he came up to the dome and told me, very gently, that it would all go in the eight o’clock sked. He gave me till morning. He thought that was a kindness.\n' +
    '@edda: There was a boat coming that night, for my film. I put the radar out at half past two so she wouldn’t be on the plot. Then I went down to the bunker and said, Rune, give it back. He wouldn’t. He took his lamp and his satchel and went out into the storm, across the bog, for the village — and I went after him. I only wanted the sheet. I swear to you I only wanted the sheet.\n' +
    '@edda: At the old cutting the ground went out from under him. He was in to the chest before I reached him. He held up his hand to me. And I thought of Aron. I thought: if he lives, Aron dies. I stood there with my lamp. He got hold of my coat, and the toggle came away in his hand, and he went down holding it.\n' +
    '@edda: I took the satchel off the bank. His keys were in it, and his notes of my answers. Not the sheet. I went on to the old harbor and gave the boat my tin at ten past three. I came home and put the radar on at twenty-eight minutes past and wrote storm fault in the log. I searched his cottage twice — the second time while you sat in this bunker, waiting for three — and the sheet wasn’t there. Yesterday, in the storm, while you were under the floor with the generator, I took the station log. I burned everything. I never once thought of the child. That’s all. That is all of it.\n' +
    'The reel runs on. Thirty-one groups. The end tone. Then the reel stops — you see it stop, the capstan still — and from the speaker over the door, and in the headphones on the desk, and, Dagny will tell you later, in every kitchen wireless on Skarth, there is a woman’s breath. And then her voice, not reading numbers, though she never recorded anything but numbers, says: “Thank you.”\n' +
    'Father Eskil says, “Marit,” as if answering a question. Dagny crosses herself, which you would not have thought she did. Edda Varn stares at the stopped reel.\n' +
    '@edda: That isn’t on the tape. There’s nothing after the tone. I know that tape. I’ve heard it every night for four years.\n' +
    'Nobody says anything. In the end it is Halvard who goes and switches off the speaker. The station is yours now, and what becomes of it. Whatever you decide, decide it before the eight o’clock sked.';
  S.accuse = {
    if: 'finale',
    notYet: 'Not yet. You can feel the shape of it, but you can’t yet say it out loud and make it stand up. (Your goals in the Notes tab say what’s missing.)',
    suspects: ['edda', 'halvard', 'eskil', 'dagny'],
    hows: HOWS, whys: WHYS,
    answer: { who: 'edda', how: 'bog', why: 'secret' },
    reveal: function (ctx) {
      var St = ctx.S, a = St.accuse.A || {}, ans = S.accuse.answer;
      var who = S.npcs[a.who] ? S.npcs[a.who].name : 'no one';
      var how = labelOf(HOWS, a.how), why = labelOf(WHYS, a.why);
      ctx.say('You say it out loud, in the humming hall, with all of them listening: ' + who + '. ' + (how ? how + '. ' : '') + (why ? why + '.' : ''));
      if (a.who === ans.who && a.how === ans.how && a.why === ans.why) ctx.say('Nobody moves. Halvard’s cap goes still in his hands. Then Edda Varn lets out a breath she seems to have been holding since Saturday.\n@edda: Yes. All of it. Yes.');
      else if (a.who === ans.who) ctx.say('Edda Varn looks at you for a long moment.\n@edda: You have the who. You haven’t got the rest — ' + (a.how !== ans.how && a.why !== ans.why ? 'not the how, and not the why' : a.how !== ans.how ? 'not the how' : 'not the why') + '. Listen, then, and I’ll give it you.');
      else ctx.say((WRONG[a.who] || 'Nobody answers.') + '\nAnd Edda Varn, by the receiver, says quietly:\n@edda: No. Leave them be. It was me.');
      ctx.say(CONFESSION);
      ctx.act('set:confessed');
    }
  };

  // ================================================================ THE CHOICE, AND THE EPILOGUES
  var EPILOGUE = {
    keep: 'At eight o’clock you sit down at the sked and send it all, in five-figure groups, to men who will read it in a warm room on the mainland. Two days before Christmas a gray flying boat lands in the lee of Skarth, and three men in good coats take Edda Varn away in it. Nobody on the island ever learns where. Nobody learns what became of Aron, either. You ask twice, in the sked, and the second time you are told not to ask again.\nThe station stays on the air. So do you. When the Directorate offers you a relief in the spring, you hear yourself turn it down.\nEvery night at two minutes to three the timer wakes the deck, and Marit Lunde counts into the dark, and Father Eskil sits at the mouth of the cable tunnel with his lantern, listening, and you let him. Tova draws the mast with a small figure at the foot of it now. You.\nAfter the end tone, some nights, you leave the headphones on and wait. Nothing answers. Most nights, nothing answers.',
    cut: 'You don’t send the sked. In the morning Halvard comes up the hill with a hacksaw and a coil of rope, and Eskil comes without being asked, and between you, by ten o’clock, you have the guy wires off the east anchors. The mast stands a moment longer, considering. Then it leans, and comes down across the bog with a sound the whole island hears, and lies there in the peat like the bones of something.\nOn Monday Halvard takes Edda Varn to the mainland in the Sula, and she walks into the police station at Ostra and tells a sergeant who has never heard of the Directorate that she let a man drown. It is the only true thing anyone tells him all winter.\nThat night at three every light on Skarth comes on. Nobody can sleep through the silence. Eskil says a Mass for Rune Aske in the chapel with no roof, the first in twenty-three years, and finds he remembers all of it. In her lantern Dagny writes: 03.00 — nothing. And under it, after a long time: Leif.\nTova stops drawing the mast. She draws the sea instead, and leaves it empty.',
    answer: 'You send Edda Varn to the mainland police in the Sula with Halvard, and you tell the Directorate only that their operator is found, drowned, and the station is in order.\nThe next night, at two minutes to three, you sit down at the desk alone and put on the headphones and wait for her. Thirty-one groups. The end tone. And before the reel can stop, you key the transmitter yourself, and lean to the microphone, and speak into four thousand six hundred and twenty-five kilohertz of dark.\n“This is Skarth. Rune Aske is found. We have him. You can stop counting.”\nYou let go of the key. The carrier hisses. And then — no splice, no reel, the deck already stopped — a woman’s voice, very close and calm, as if her mouth were an inch from your ear, reads one more group, in pairs: eighteen. Twenty-one. Fourteen. Five.\nR. U. N. E.\nAnd then nothing, ever again. The next night the reel plays as it always has, digits and nothing else, and goes on doing so for as long as you keep the station. You never tell anyone. That week Tova makes you a drawing and won’t say what it is: the mast, and at its foot two people holding hands, and above them, very small, the shape of a mouth.'
  };
  S.choices = {
    if: 'confessed',
    title: 'What becomes of Station 4?',
    options: [
      { id: 'keep', label: 'Keep the station on the air', sub: 'Report it all at the eight o’clock sked. The voice goes on.' },
      { id: 'cut', label: 'Cut the mast down', sub: 'Silence her. Send Edda to the mainland police, not to the Directorate.' },
      { id: 'answer', label: 'Answer the voice', sub: 'At three tomorrow, key the transmitter, and speak.' }
    ],
    done: function (ctx) {
      var c = ctx.S.choice.A;
      ctx.act('ch:5');
      ctx.all(EPILOGUE[c] || EPILOGUE.keep);
      ctx.all('The longest night ends at last, a little after nine, in a long gray dawn without a sun. On the hill the guy wires hum their one note. In a kitchen in the village a child is drawing. And at three o’clock tomorrow morning, whatever you have decided, everyone on Skarth will be awake, listening.');
      ctx.act('end');
    }
  };
  S.epilogues = EPILOGUE;

  // ================================================================ WORDING FOR THE ENGINE AND THE PAGE
  S.ui = {
    alone: 'There’s no one here to take it. On Skarth, you keep your own things.',
    soloChat: 'You say it out loud. The wind takes it. There’s no one to hear it but the island.',
    accuseSolo: 'You say it. It can’t be unsaid.',
    accuseNote: 'Name who, how and why. Say it once: on Skarth, words carry.',
    chooseNote: 'Choose carefully. It can’t be undone.',
    loading: 'Warming the valves…',
    finding: 'Rowing out to Skarth…',
    endButton: 'The station log',
    told: 'The case is closed. Whether the voice goes on is up to you.',
    stay: 'Stay on the island',
    endPortrait: 'tova',
    nameA: 'Operator'
  };

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.numbers = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
