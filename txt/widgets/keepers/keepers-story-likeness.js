/* The Likeness — a story for the Keepers engine (story id 'likeness').
 *
 * SPOILERS: this file contains the whole solution of the story.
 *
 * One player, alone (players: 1, no bot: lane B never joins). The Glass Palace in the city of
 * Brannock, on the night before the Grand Exposition of Marvels opens: Friday the 17th of May,
 * 1889. You wake in the cloakroom in a borrowed coat and gloves, with someone else’s memories,
 * as the watchman’s whistle goes up: the Masterpiece, exhibit No. 47, is gone from its plinth.
 * You help look for it. You are it: a clockwork likeness of the inventor Theodora Vane at
 * twenty, wound at the back and made to think it is her. Four chapters and an epilogue: the
 * search, the discovery, the plot to sell you at dawn (and two ways out of being sold), and the
 * woman who made you. A spring that runs down as you walk (someone must wind you), one working
 * hand until you mend the other, and a watchman who must never see your hands.
 * selfWatch: true — the player *watch*es someone, then asks, and catches the tells themself.
 * Every place, company and person here is invented (Brannock, Saltcombe, Ironbridge).
 * UMD: window.__KeepersStories.likeness in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'likeness', v: 1, players: 1,
    title: 'The Likeness',
    kicker: 'A night at the Grand Exposition, 1889',
    blurb: 'Brannock, 1889: on the night before the Grand Exposition of Marvels opens, its most famous exhibit vanishes from a plinth in the Glass Palace, and nobody saw it go. You wake on a bench in the cloakroom, in a gray coat and gloves, with no memory of coming in. The watchman needs all the help he can get.',
    start: { A: 'cloakroom' },
    startItems: { A: ['ticket', 'lefthand'] },
    selfWatch: true,
    watchText: 'You settle where you can see {npc}’s face and hands, and keep very still. You are good at keeping still. Now ask your questions.',
    waitText: 'You wait. Far up in the glass roof the iron ribs creak as the night cools them, and somewhere close, very close, something keeps time.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words: *look* (*l*), *examine* (*x*) something, *take*, *open*, *read*, *wear*, *inventory* (*i*), directions (*north* or *n*, *up*, *down*, *in*, *out*…), *go to* a place you’ve been, *talk to* someone, *ask* someone *about* something, *show* or *give* a thing *to* someone, *use* one thing *on* another, *listen*, *watch* someone (then ask, to catch a lie), *wait*. *Hint* if you’re stuck. Your goals are in the Notes tab.'
  };

  S.areas = { front: 'Front of House', halls: 'The Halls', below: 'Below Stairs' };

  // clock: in-game time when the chapter begins; until: a time its clock never passes (it may run
  // past midnight); date: the day it begins. Friday the 17th of May, 1889, into the Saturday.
  S.chapters = [
    { title: 'The Cloakroom', sub: 'A quarter to midnight', music: 'mystery', time: 'night', date: '1889-05-17', clock: '23:45', until: '00:40', step: 1 },
    { title: 'What You Are', sub: 'Past midnight', music: 'tension', time: 'night', date: '1889-05-18', clock: '00:50', until: '01:50', step: 2 },
    { title: 'The Plot Afoot', sub: 'The small hours', music: 'intrigue', time: 'night', date: '1889-05-18', clock: '02:00', until: '03:55', step: 2 },
    { title: 'The Likeness', sub: 'Before sunrise', music: 'past', time: 'dawn', date: '1889-05-18', clock: '04:05', until: '04:55', step: 1 },
    { title: 'Unveiled', sub: 'Sunrise, Saturday the eighteenth of May', music: 'epilogue', time: 'dawn', date: '1889-05-18', clock: '05:00' }
  ];
  S.chapters[0].intro = 'The Glass Palace, Brannock. The night of Friday the seventeenth of May, 1889.\nYou open your eyes.\nYou are sitting very straight on a bench in a cloakroom, in a gray wool coat buttoned to the throat and a pair of gray kid gloves. Rows of pegs. A gas jet turned down to a blue bead. Somewhere a clock is ticking: no, nearer than that.\nYou don’t remember coming here. You remember other things, quite clearly: a workshop over the sea at Saltcombe, the smell of hot solder, gulls walking on the skylight, and someone calling up the stairs, Dora! Dora, your tea’s going cold.\nYour left hand is numb from the wrist down, as if you’d slept on it.\nThen, from out in the great dark building, a whistle shrills{fx:police}, and keeps on shrilling, and a man’s voice comes rolling up through the iron and the glass: {@tolley}“It’s gone! Forty-seven’s gone!”';
  S.chapters[1].intro = 'You sit on the floor of Theodora Vane’s booth with your own drawing in your lap, and you listen to yourself tick.\nIt was never a heart. It is an escapement, beating a little under four times a second, the way she drew it. Your breath, you check: you have no breath. You have been making the motions of breathing all night out of politeness, the way you were taught to say please.\nOut in the nave, the gas jets are being turned up one by one. Sir Ambrose Cottle has promised fifty guineas to whoever finds his Masterpiece before the doors open at sunrise, and every soul in the Glass Palace is looking for you.\nThey are looking for a machine. All they will see, if you are careful, is a young woman in gray gloves.';
  S.chapters[2].intro = 'Two o’clock. Sir Ambrose has gone to his club in a cab, and the Palace is quieter without him, the way a room is quieter when a clock stops.\nTwo thousand guineas, and the Ironbridge men take delivery on the front steps at sunrise. He has a bill of sale. He has a patent with Theodora Vane’s name signed at the bottom. Both are in the safe in his office.\nThere are two ways out of being property, as far as you can see. Prove you were never sold. Or pay the price.\nAnd there is one more thing you want, more than either: to find the woman who made you, and ask her why.';
  S.chapters[3].intro = 'The paper tape from the Thinking Engine is curled in your glove like a wood shaving. SHE POURED YOUR TEA.\nFour o’clock. In an hour Sir Ambrose will be back with the Ironbridge men and a crate lined with straw. In the east, the glass roof is turning the color of weak tea.\nThe tea cart stands abandoned by the Tea Pavilion, its urn still warm. And there is a light in Vane’s booth.';
  S.chapters[4].intro = 'Sunrise. Saturday, the eighteenth of May, 1889. The Grand Exposition of Marvels opens its doors.';
  S.clock = { step: 2 };
  S.calendar = [
    { date: '1848-07-01', label: 'Saltcombe: Theodora Vane is twenty. Her father calls her Dora', if: 'clue:likeness' },
    { date: '1878-03-01', label: 'Theodora Vane begins No. 47, in her workshop at Saltcombe', if: 'solved:blueprint' },
    { date: '1889-05-17', label: 'Friday: the Masterpiece leaves its plinth at eleven at night' },
    { date: '1889-05-18', label: 'Saturday: the Exposition opens at sunrise. The unveiling of No. 47' }
  ];

  // ---------------------------------------------------------------- small helpers
  function stay(t) { return { say: t }; }
  // the spring: it runs down a little every time you change rooms; someone else has to wind you
  var SPRING_FULL = 24, SPRING_WARN = 5;
  var ROOM_IDS = ['cloakroom', 'vestibule', 'office', 'nave', 'booth', 'tea', 'motion', 'wonders', 'gallery', 'boiler', 'strongroom', 'steps'];
  function setSpring(St, n) { St.counts.spring = n; }
  function playerName(St) {
    var w = String((St.p.A && St.p.A.name) || '').trim();
    return w || 'Nobody';
  }
  // The punch card: one column a letter, five holes a column worth 16, 8, 4, 2, 1 from the top.
  var CARD_WORD = 'VANE';
  function cardGoal(word) {
    var out = [], w = String(word).toUpperCase();
    [16, 8, 4, 2, 1].forEach(function (bit) {
      for (var c = 0; c < w.length; c++) out.push((w.charCodeAt(c) - 64) & bit ? 1 : 0);
    });
    return out;
  }
  S.card = { word: CARD_WORD, goal: cardGoal(CARD_WORD) };

  // ================================================================ ROOMS
  var NOEXIT = [{ say: 'Not that way. (The ways out are listed at the end of a *look*.)' }];
  S.rooms = {
    // ------------------------------------------------ front of house
    cloakroom: {
      name: 'The Cloakroom', short: 'Cloakroom', area: 'front', pos: [2, 5], amb: 'room', surface: 'wood',
      nouns: 'cloakroom, cloak room, coat room, cloaks, pegs',
      desc: [
        { if: 'ch>=1', say: 'The cloakroom: rows of numbered brass pegs, a mahogany counter with a bell on it, a long mirror and the bench where you woke. Peg 47 is empty. You know now who hung there. The vestibule is east.' },
        { say: 'A long, narrow cloakroom paneled in dark mahogany: row on row of numbered brass pegs, nearly all bare, waiting for the morning’s crowds. A counter with a brass bell. A long mirror on the far wall, and the bench where you woke. A gas jet burns low by the door. The vestibule is east.' }
      ],
      exits: { e: 'vestibule' },
      noexit: NOEXIT,
      listen: [
        { if: '!clue:tick', do: 'clue:tick', say: 'The hiss of the gas jet. The building creaking as it cools. And a ticking{fx:tick}: quick and light and very near, a little under four beats to the second. You turn your head to find it, and it turns with you.' },
        { if: 'solved:blueprint', say: 'The gas. The creak of the roof. And your own escapement, keeping time. It is a small, busy, cheerful sound. You find you don’t mind it.' },
        { say: 'The gas jet. The creaking roof. And that ticking, close as your own collar.' }
      ],
      smell: 'Wet wool, camphor, and brass polish.'
    },
    vestibule: {
      name: 'The Vestibule', short: 'Vestibule', area: 'front', pos: [3, 5], amb: 'room', surface: 'stone',
      nouns: 'vestibule, entrance, entrance hall, lobby, foyer, front hall',
      desc: [
        { if: 'ch>=4', say: 'The vestibule, with the great doors standing open on the morning. Sunlight lies across the marble in long gold bars, and the steps are full of people.' },
        { say: 'The marble vestibule of the Glass Palace: a black-and-white floor like a chessboard, a watchman’s desk with a lamp and a ledger, a stack of tomorrow’s Gazettes tied with string. The great front doors, south, are chained until sunrise. The cloakroom is west; a door marked PRIVATE — SIR A. COTTLE is east. North, the nave opens out under the glass. In the corner, a narrow service stair goes down into warm dark.' }
      ],
      exits: { w: 'cloakroom', e: 'office', n: 'nave', d: 'boiler', s: { to: 'steps', if: 'ch>=4', fail: [{ say: 'The great doors are chained and padlocked until sunrise. Tolley has the only key.' }] } },
      noexit: NOEXIT,
      listen: 'The chain on the great doors chinks when the wind leans on them. Under the floor, the boiler breathes.',
      smell: 'Floor wax, lamp oil, and fresh newsprint.',
      verbs: { open: { say: 'The great doors are chained and padlocked from the inside. Tolley has the key, and Tolley will open them at sunrise and not a minute before.' } }
    },
    office: {
      name: 'Sir Ambrose’s Office', short: 'Office', area: 'front', pos: [4, 5], amb: 'room', surface: 'wood',
      nouns: 'office, cottles office, sir ambroses office, study',
      desc: [
        { if: 'solved:safe', say: 'Sir Ambrose’s office: Turkey carpet, a desk like a sarcophagus, a telephone on its bracket, a wastebasket. The green safe in the corner stands open and empty. The vestibule is west.' },
        { say: 'Sir Ambrose Cottle’s office: a Turkey carpet, a desk like a sarcophagus, a telephone on a bracket on the wall, a wastebasket, framed patents in rows like trophies. In the corner squats a green iron safe with a brass dial. The vestibule is west.' }
      ],
      exits: { w: 'vestibule' },
      noexit: NOEXIT,
      listen: 'A carriage clock on the mantel, ticking against you. You are faster.',
      smell: 'Cigars, bay rum, and money.'
    },
    steps: {
      name: 'The Front Steps', short: 'Steps', area: 'front', pos: [3, 6], amb: 'city', surface: 'stone',
      nouns: 'steps, front steps, outside, street, square, morning',
      desc: 'The front steps of the Glass Palace, in the first sun. A brass band, a crowd in its best hats, a ribbon across the door, and the whole of Brannock beyond.',
      exits: { n: 'vestibule' },
      noexit: NOEXIT,
      listen: 'A brass band tuning up. Horses. Ten thousand people talking at once.',
      smell: 'Horses, hot chestnuts, and the river.'
    },
    // ------------------------------------------------ the halls
    nave: {
      name: 'The Nave', short: 'Nave', area: 'halls', pos: [3, 4], amb: 'night', surface: 'wood',
      nouns: 'nave, great hall, main hall, hall, glass palace, palace',
      desc: [
        { if: 'ch>=1', say: 'The nave of the Glass Palace, its gas jets turned up now, so that the iron ribs of the roof throw long shadows over the sawdust. In the middle stands the plinth: a velvet drape fallen flat on it like a tent with the pole pulled out. The freight elevator waits at the east wall. The Hall of Motion is west, the Hall of Wonders east, Vane’s booth north, the vestibule south.' },
        { say: 'The nave of the Glass Palace: a cathedral made of glass, its iron ribs running up into the dark, the moon coming through in long pale bars. Exhibits loom under dust sheets on either side. The floor is strewn with fresh sawdust for the crowds. In the middle stands a tall plinth under a red velvet drape, and the drape is lying flat. A freight elevator in an iron cage stands at the east wall. The Hall of Motion is west, the Hall of Wonders east, Vane’s booth north and the vestibule south.' }
      ],
      exits: { s: 'vestibule', n: 'booth', w: 'motion', e: 'wonders', u: { to: 'gallery', if: 'solved:lift', fail: [{ say: 'The only way up to the gallery tonight is the freight elevator, and the freight elevator won’t rise until its counterweight matches its load. (*use elevator*.)' }] } },
      noexit: NOEXIT,
      listen: [
        { if: 'ch=0', say: 'Tolley’s boots on the sawdust, up and down. A dog snuffling. And far above, the glass ticking as it cools. Or is that you?' },
        { say: 'The great roof creaking overhead, pane by pane. Somewhere in the Hall of Wonders, a soft fall of rain that isn’t rain.' }
      ],
      smell: 'Sawdust, coal gas, and fresh paint.'
    },
    booth: {
      name: 'Vane’s Booth', short: 'Vane’s booth', area: 'halls', pos: [3, 3], amb: 'room', surface: 'wood',
      nouns: 'booth, vanes booth, stall, vane, workshop',
      desc: [
        { if: 'ch>=3', say: 'Theodora Vane’s booth, lit by a single candle on the workbench. Shelves of little automata, a celesta, a stool. The blueprint is back in one piece on the wall where you pinned it. The nave is south; the Tea Pavilion west.' },
        { if: 'solved:blueprint', say: 'Theodora Vane’s booth: a workbench, a stool, shelves of little brass automata, a celesta for tuning music cylinders, and on the back wall, pinned up again in its nine pieces, the blueprint of you. The nave is south; the Tea Pavilion west.' },
        { say: 'A booth hung with dark green baize, under a sign in gold letters: T. VANE — AUTOMATA — SALTCOMBE. A workbench with every tool laid in its place, a stool, shelves of little brass automata, a celesta for tuning music cylinders. On the back wall, four bare tacks where something large was pinned, and on the floor, scattered every which way, scraps of blue paper. The nave is south; the Tea Pavilion west.' }
      ],
      exits: { s: 'nave', w: 'tea' },
      items: ['photo'],
      noexit: NOEXIT,
      listen: 'The little automata on the shelves, every one of them wound down and silent. You have the oddest feeling they’re listening back.',
      smell: 'Clock oil, solder, and lavender water.'
    },
    tea: {
      name: 'The Tea Pavilion', short: 'Tea Pavilion', area: 'halls', pos: [2, 3], amb: 'room', surface: 'stone',
      nouns: 'tea pavilion, pavilion, tea room, tearoom, cafe',
      desc: [
        { if: 'ch>=3', say: 'The Tea Pavilion, empty: little round tables, bentwood chairs, potted palms. Dimity’s cart has been left at the edge of the nave with the urn still warm. Vane’s booth is east; the Hall of Motion south.' },
        { say: 'The Tea Pavilion: little marble-topped tables, bentwood chairs upside down on them, potted palms, a striped awning hung from the iron. A tea cart stands by the counter with a copper urn steaming on it. Vane’s booth is east; the Hall of Motion south.' }
      ],
      exits: { e: 'booth', s: 'motion' },
      noexit: NOEXIT,
      listen: [
        { if: 'here:dimity', say: 'The urn muttering on the cart. And Mrs. Dimity humming as she wipes the tables: a little tune that climbs up and comes home again. You know it. You don’t know how you know it.' },
        { say: 'The urn, muttering to itself.' }
      ],
      smell: 'Strong tea, warm buns, and damp earth from the palms.'
    },
    motion: {
      name: 'The Hall of Motion', short: 'Hall of Motion', area: 'halls', pos: [2, 4], amb: 'engine', surface: 'wood',
      nouns: 'hall of motion, motion, motion hall, west hall',
      desc: 'The Hall of Motion: a steam omnibus with brass lamps, a diving bell, a row of velocipedes, and hanging above them all on cables, the Aerial Velocipede, a bicycle with bat wings of oiled silk. By the door stands the Steam Butler, seven feet of brass in a tailcoat, with a silver salver in his hand. The nave is east; the Tea Pavilion north.',
      exits: { e: 'nave', n: 'tea' },
      noexit: NOEXIT,
      listen: 'The Aerial Velocipede creaking gently on its cables. The Steam Butler, hissing very softly, like a kettle not quite on the boil.',
      smell: 'Machine oil, hot brass, and rubber.'
    },
    wonders: {
      name: 'The Hall of Wonders', short: 'Hall of Wonders', area: 'halls', pos: [4, 4], amb: 'rain', surface: 'wood',
      nouns: 'hall of wonders, wonders, wonders hall, east hall',
      desc: 'The Hall of Wonders: the Weather Organ, three stories of pipes and bellows with a little cloud hanging under its glass dome and a fine rain falling out of it; the Telectroscope, a brass telescope as long as a railway carriage that can see, the placard promises, from Brannock to the Antipodes; and against the far wall, ten feet of cogs and columns, the Thinking Engine. The nave is west.',
      exits: { w: 'nave' },
      noexit: NOEXIT,
      listen: 'Rain, falling gently inside a glass dome. The Thinking Engine, clicking to itself like a man counting his change.',
      smell: 'Rain on hot metal. Petrichor, indoors.'
    },
    gallery: {
      name: 'The Upper Gallery', short: 'Upper Gallery', area: 'halls', pos: [4, 3], amb: 'night', surface: 'wood',
      nouns: 'gallery, upper gallery, balcony, walkway, up',
      desc: 'An iron gallery running round the nave under the roof, close enough to the glass to see the stars through it. A railing, cold to the touch. Far below, the whole nave laid out like a plan: the exhibits under their sheets, the plinth, the sawdust floor. The freight elevator goes back down.',
      exits: { d: 'nave' },
      noexit: [{ say: 'The gallery runs on round the nave into the dark, past rooms of locked exhibits. Nothing for you that way. The elevator goes down.' }],
      listen: 'The wind on the glass, very close. A pigeon, asleep in the ironwork, complaining in its sleep.',
      smell: 'Cold iron and pigeons.'
    },
    // ------------------------------------------------ below stairs
    boiler: {
      name: 'The Boiler Room', short: 'Boiler room', area: 'below', pos: [2, 6], amb: 'engine', surface: 'stone',
      nouns: 'boiler room, boiler, basement, cellar, below',
      desc: [
        { if: 'solved:conduit', say: 'The boiler room, hot and red-lit. The steam now roars away overhead into the heating of the dome, and the little iron hatch of the old conduit stands open in the west wall, breathing out cool dark. The service stair goes up.' },
        { say: 'The boiler room under the Palace: a great riveted boiler glowing at its seams, a coal heap, gauges with trembling needles, and a tangle of pipes running away overhead with valves at every joint. In the west wall a small iron hatch, too hot to touch, lettered CONDUIT — NO ADMITTANCE. The service stair goes up.' }
      ],
      exits: { u: 'vestibule', w: { to: 'strongroom', if: 'solved:conduit', fail: [{ say: 'The conduit hatch is too hot to touch: the boiler’s whole head of steam is roaring through it. Somebody would have to send the steam another way first.' }] } },
      noexit: NOEXIT,
      listen: 'The boiler’s deep breathing, the hiss of a valve, the tick of hot iron.',
      smell: 'Coal, hot oil, and wet dog.'
    },
    strongroom: {
      name: 'The Strongroom', short: 'Strongroom', area: 'below', pos: [1, 6], amb: 'tunnel', surface: 'stone',
      nouns: 'strongroom, strong room, vault',
      desc: 'A vault of whitewashed brick under the Hall of Wonders, with an iron door that opens only from outside. Crates of exhibits’ valuables in stenciled rows. On a pedestal in the middle, under a glass bell, the Telectroscope’s great lens: a diamond the size of a saucer, resting on a brass pressure plate. The conduit hatch is east.',
      exits: { e: 'boiler' },
      noexit: NOEXIT,
      listen: 'Nothing. Bricks, and the silence of a place without air. Nothing that breathes has been here in months.',
      smell: 'Nothing at all. There is nothing in here to smell with.'
    }
  };

  // ================================================================ ITEMS
  var GAZETTE_TEXT = 'THE BRANNOCK EXPOSITION GAZETTE. Opening Day: Saturday, 18th May, 1889. One Penny.\nGRAND EXPOSITION OF MARVELS OPENS AT SUNRISE. The Glass Palace throws open its doors at five o’clock this morning upon four hundred wonders of the age: the Weather Organ of Miss I. Lark, which rains to order; the Telectroscope, by which the Antipodes may be viewed from Brannock; the Thinking Engine; the Aerial Velocipede; and many more.\nTHE PRIZE. The Gold Medal of the Exposition is to be presented at the unveiling, at sunrise, to Exhibit No. 47, “The Masterpiece,” the work of Miss T. Vane of Saltcombe. The patent is held by Sir Ambrose Cottle, who promises “a marvel such as the world has never seen, and will not see twice.”\nOn the back page, a little crossword, “set by T.V.”';
  var BLUEPRINT_TEXT = 'Nine scraps of blue paper, pieced together and pinned: a woman, life-size, drawn the way the anatomists draw a body, cut away to show the works.\nA mainspring coiled in the small of the back: WOUND HERE, BETWEEN THE BLADES. A brass cylinder in the chest, pinned like a music box: HEART — MEMORY. An escapement in the throat. The left hand drawn large in one corner: TENDON WIRES — THESE CROSS — TO BE SEEN TO.\nThe face is yours.\nAcross the foot, in a firm, flowing copperplate: No. 47. A LIKENESS. T. VANE, SALTCOMBE.\nAnd in the margin, smaller, in the same firm hand, years ago: Runs a little under an hour on a full spring. She will think she is me. Let her, until she knows better.';
  var ASSIGN_TEXT = 'ASSIGNMENT OF PATENT. I, Theodora Vane, of Saltcombe, do hereby assign to Sir Ambrose Cottle, of Brannock, all my rights in the invention known as Exhibit No. 47, “The Masterpiece,” for the sum of one hundred guineas, received. Dated this second day of May, 1889.\nSigned, Theodora Vane: in a fine, flowing copperplate, without a tremor anywhere in it.';
  var SALE_TEXT = 'BILL OF SALE. Sir Ambrose Cottle, of the Glass Palace, Brannock, sells to the Ironbridge Consortium one mechanical figure, Exhibit No. 47, being a likeness of a woman, with all rights in the patent thereof, for the sum of TWO THOUSAND GUINEAS. Delivery upon the front steps of the Glass Palace at sunrise, the 18th of May, 1889. To be crated.\nTo be crated. Somebody has underlined it.';
  var WITHDRAW_TEXT = 'A letter, crumpled into a ball and flattened out again. The writing shakes so badly that the letters climb over one another like ivy:\n“Sir Ambrose. I withdraw No. 47 from the Exposition. She is not finished, and she is not yours. I have signed nothing, and I will sign nothing. T. Vane. Thursday.”';
  var DRINK_TEA = [
    { if: 'solved:blueprint', do: 'remove:teacup sfx:water', say: 'You drink it anyway, for the warmth of the cup, and listen to it find its way down through you to wherever it goes. She must have meant you to sit at tables. To be poured tea. She must have thought of that.' },
    { do: 'remove:teacup clue:trickle sfx:water', say: 'You drink it down. It is hot, and sweet, and then it isn’t anything at all. You feel it go down, but not into you: down and down, cooling, in a thin trickle, like rain finding its way along a gutter, and then a soft drip, somewhere about your knees.\nYou put the cup down very carefully.' }
  ];
  var WIND_SELF = [
    { if: '!solved:blueprint', say: 'Wind what? It’s a key. You turn it over in your fingers. It looks like a clock key, for a very large clock.' },
    { say: 'You reach round behind you with the key. Your arm bends exactly so far, and stops, a hand’s breadth short of the place between your shoulder blades. You try the other arm. The same.\nWhoever made you meant you to need someone.' }
  ];
  var FEED_DOG = [
    { if: 'sprocket_fed', say: 'Sprocket has had his biscuit, and is asleep on the strength of it.' },
    { if: 'in:boiler ch>=2 has:biscuit', do: 'remove:biscuit set:sprocket_fed sfx:pickup', say: 'You crouch and hold out the ginger biscuit. Sprocket considers you, and the ticking, and the biscuit, and decides that the biscuit is the most important thing in the room. He takes it like a gentleman, eats it in three bites, sighs, and rolls off the conduit hatch onto the warm stones to sleep it off.' },
    { if: 'in:boiler ch>=2', say: 'Sprocket looks at your empty hands, then at you, and lifts his lip. You have nothing he wants. Mrs. Dimity keeps biscuits on her cart.' },
    { if: 'here:tolley', say: 'Sprocket would take it, but not with Tolley watching. He’s a working dog.' },
    { say: 'Sprocket isn’t here.' }
  ];
  S.items = {
    ticket: {
      name: 'cloakroom ticket', article: 'your', nouns: 'ticket, cloakroom ticket, ticket 47, pasteboard ticket, coat ticket, number', art: 'ticket',
      desc: { do: 'clue:ticket47', say: 'A pasteboard ticket from your coat pocket, printed GLASS PALACE — CLOAKROOM, and stamped in violet ink: 47. The other half, with the same number, will be hanging on a peg.' },
      keep: { say: 'You keep the ticket. It’s the only thing you have that says where you belong.' }
    },
    lefthand: {
      name: 'left hand', article: 'your', part: true, nouns: 'left hand, hand, my hand, my left hand, wrist, left wrist, fingers, hatch, wrist hatch, wires, tendon wires', art: 'glove',
      desc: [
        { if: 'solved:wrist', say: 'Your left hand: brass from the wrist down, under the gray kid, every finger answering now, quick and exact. Better than flesh. Better than hers, these last years.' },
        { if: 'solved:blueprint', do: 'puzzle:wrist', say: 'Your left hand: brass, jointed like a beetle, beautiful. It closes halfway and stops. On the inside of the wrist, a little hatch no bigger than a thumbnail swings open at a touch. Inside, the tendon wires for each finger, crossed and snarled, as if somebody had put them back in a hurry by candlelight.' },
        { say: 'Your left hand, in its gray kid glove. It’s numb from the wrist down: the fingers close halfway, a beat behind the right, and stop. When you make a fist, something in the wrist clicks, softly, like a watch being set.' }
      ],
      keep: { say: 'It’s attached.' },
      verbs: {
        open: [{ if: '!solved:blueprint', say: 'You flex the fingers. They open as far as they please.' }, { if: 'solved:wrist', say: 'The hatch is closed again, and the hand works. Leave it be.' }, { do: 'puzzle:wrist', say: 'You open the little hatch in your wrist.' }],
        fix: [{ if: '!solved:blueprint', say: 'You rub it. It stays numb.' }, { if: 'solved:wrist', say: 'It’s mended.' }, { do: 'puzzle:wrist', say: 'You open the little hatch in your wrist, and set to work on the wires.' }],
        untangle: [{ if: '!solved:blueprint', say: 'There’s nothing to untangle. It’s just numb.' }, { if: 'solved:wrist', say: 'It’s mended.' }, { do: 'puzzle:wrist', say: 'You open the little hatch in your wrist, and set to work on the wires.' }],
        rub: { say: 'You rub the numb hand with the good one. Nothing much happens, except that you notice how cold it is, and how it doesn’t warm.' }
      }
    },
    photo: {
      name: 'photograph', nouns: 'photograph, photo, picture, frame, brass frame, dora, young woman', art: 'photograph',
      desc: { do: 'clue:likeness', say: 'A photograph in a little brass frame: a young woman at a workbench by a window over the sea, in a work apron, laughing at whoever holds the camera, a soldering iron in her hand.\nIt is your face. Exactly your face, down to the little white scar through the left eyebrow.\nOn the back, in faded ink: Dora at the bench, Saltcombe, summer of ’48. Aged twenty.' }
    },
    teacup: {
      name: 'cup of tea', nouns: 'tea, cup, teacup, cup of tea, cuppa, saucer', art: 'teacup',
      desc: 'A thick white Palace cup of strong tea, milky, with two sugars, the way you like it. You don’t remember telling her how you like it.',
      verbs: { drink: DRINK_TEA, sip: DRINK_TEA, taste: DRINK_TEA },
      keep: { say: 'Mrs. Dimity would never forgive you. Drink it, or carry it.' }
    },
    biscuit: {
      name: 'ginger biscuit', nouns: 'biscuit, ginger biscuit, cookie, ginger nut, gingernut', art: 'biscuit',
      desc: 'A ginger biscuit from Mrs. Dimity’s cart, as hard as a roof slate. You don’t want it. You’re not sure you have ever wanted anything to eat.',
      verbs: {
        eat: { say: 'You lift it to your mouth, and stop. You don’t want it. Somebody else might.' },
        'give:sprocket': FEED_DOG, 'use:sprocket': FEED_DOG, 'feed:sprocket': FEED_DOG, 'throw:sprocket': FEED_DOG, 'drop:sprocket': FEED_DOG, 'give:sprocket2': FEED_DOG, 'use:sprocket2': FEED_DOG, 'feed:sprocket2': FEED_DOG, 'throw:sprocket2': FEED_DOG,
        feed: FEED_DOG
      }
    },
    gazette: {
      name: 'Exposition Gazette', nouns: 'gazette, exposition gazette, newspaper, opening day gazette, crossword, puzzle, back page', art: 'newspaper',
      // looked at for its crossword, or its back page: turned over to it, and the puzzle opened
      desc: [{ if: 'said:crossword', do: 'clue:gazette puzzle:crossword', say: 'You turn the Gazette over. On the back page, the little crossword, “set by T.V.”' },
        { if: 'said:back', do: 'clue:gazette puzzle:crossword', say: 'You turn the Gazette over. On the back page, the little crossword, “set by T.V.”' },
        { do: 'clue:gazette', say: GAZETTE_TEXT }],
      verbs: {
        solve: [{ do: 'puzzle:crossword', say: 'You fold the Gazette back on itself to the little crossword.' }],
        turn: [{ do: 'puzzle:crossword', say: 'You turn the Gazette over. On the back page, the little crossword, “set by T.V.”' }],
        fill: [{ do: 'puzzle:crossword', say: 'You fold the Gazette back on itself to the little crossword.' }],
        use: [{ do: 'puzzle:crossword', say: 'You fold the Gazette back on itself to the little crossword.' }],
        write: [{ do: 'puzzle:crossword', say: 'You fold the Gazette back on itself to the little crossword.' }]
      }
    },
    blueprint: {
      name: 'blueprint of No. 47', nouns: 'blueprint, drawing, plan, plans, no 47, blueprint of no 47, diagram, anatomy, my drawing', art: 'blueprint',
      desc: BLUEPRINT_TEXT,
      keep: { say: 'You keep it. It’s the only instructions you have.' }
    },
    windkey: {
      name: 'winding key', nouns: 'key, winding key, brass key, ribbon, tag, luggage tag, clock key', art: 'key',
      desc: 'A brass key the length of your finger, with a butterfly bow, on a black velvet ribbon. A luggage tag is tied to the ribbon, and on it, in a hand that shakes so badly the letters climb over one another: For whoever is kind enough to turn it. Not you, dear. You can’t reach.',
      verbs: { use: WIND_SELF, turn: WIND_SELF, wind: WIND_SELF }
    },
    pocketbook: {
      name: 'pocketbook', nouns: 'pocketbook, wallet, pigskin pocketbook, pocket book, flyleaf, notebook', art: 'wallet',
      desc: { do: 'clue:combo', say: 'Sir Ambrose’s pigskin pocketbook, stamped A.C. in gold. Banknotes, which you don’t touch. A card: THE IRONBRIDGE CONSORTIUM — FOUNDRIES — ARMAMENTS — AUTOMATA. And on the flyleaf, in pencil, the note of a man who doesn’t trust his memory: SAFE. The day. The year. The prize.' }
    },
    withdrawal: {
      name: 'crumpled letter', nouns: 'letter, crumpled letter, withdrawal, note, ball of paper', art: 'letter',
      desc: { do: 'clue:shaky', say: WITHDRAW_TEXT }
    },
    billofsale: {
      name: 'bill of sale', nouns: 'bill of sale, bill, sale, contract, deed', art: 'document',
      desc: { do: 'clue:sale', say: SALE_TEXT }
    },
    assignment: {
      name: 'patent assignment', nouns: 'assignment, patent assignment, patent, signature, deed of assignment', art: 'document',
      desc: [
        { if: 'clue:shaky|clue:hands', do: 'clue:sale', say: ASSIGN_TEXT + '\nWithout a tremor. And Theodora Vane hasn’t held a pen still in years.' },
        { do: 'clue:sale', say: ASSIGN_TEXT }
      ]
    },
    tape: {
      name: 'paper tape', nouns: 'tape, paper tape, strip, engine tape, answer', art: 'ticket',
      desc: 'A strip of paper tape from the Thinking Engine, curling like a wood shaving, printed in violet capitals: T. VANE — IN THE PALACE — SHE POURED YOUR TEA.'
    },
    lens: {
      name: 'diamond lens', nouns: 'lens, diamond, diamond lens, great lens, telectroscope lens', art: 'lens',
      desc: 'The Telectroscope’s great lens: a diamond ground as flat as a millpond, the size of a saucer and as heavy as a sleeping cat. Hold it up and the room swims in it, upside down and rainbow-edged.',
      keep: { say: 'You hold on to it. You went a long way through the dark for it.' }
    },
    draft: {
      name: 'bank draft', nouns: 'draft, bank draft, check, guineas, money, two thousand guineas', art: 'document',
      desc: 'A draft on the Brannock and Counties Bank: Pay to the bearer the sum of TWO THOUSAND GUINEAS. Signed, Isabeau Lark, in green ink. The exact price of you.'
    }
  };

  // ================================================================ FEATURES
  var LIFT = [
    { if: 'solved:lift', say: 'The freight elevator waits, its counterweight set. (*up*, to the gallery; *down* from there.)' },
    { do: 'puzzle:lift', say: 'You step into the iron cage. The car sinks an inch under you, groaning, and the counterweight pan beside the shaft swings up, empty, with a rack of iron weights beside it.' }
  ];
  var SAFE = [
    { if: 'solved:safe', say: 'The safe stands open, and empty.' },
    { if: 'here:cottle', say: 'Sir Ambrose is sitting not six feet from it, and he looks up when you so much as glance at it.' },
    { do: 'puzzle:safe', say: 'A green iron safe, as heavy as a sin, with a brass dial numbered 0 to 99.' }
  ];
  var VALVES = [
    { if: 'solved:conduit', say: 'The valves are set: the steam roars up into the heating of the dome, and the conduit lies cool and open.' },
    { if: '!heist_on', say: 'A brass plate on the pipes: DOME HEATING — CONDUIT — RETURN. You could send the steam anywhere you pleased, if you had a reason to.' },
    { if: '!sprocket_fed', say: 'You reach for the first valve, and Sprocket, lying across the conduit hatch, lifts his lip and growls at you{fx:growl}: a long, low, thoughtful growl, at your ticking, the way he’d growl at a rat in a wall.' },
    { do: 'puzzle:conduit', say: 'You set your good hands to the valves.' }
  ];
  var SCRAPS = [
    { if: 'solved:blueprint', say: 'The blueprint is pinned up on the back wall in its nine pieces. You know what it is now.' },
    { if: '!clue:footprints', say: 'Scraps of blue drawing paper, torn quickly and scattered, as if someone had been angry, or frightened, and in a hurry. Nine pieces of one big sheet, you’d guess. A white line here, a curve there, and on one corner a single word: SPRING.\nIt’s none of your business. Is it?' },
    { do: 'puzzle:blueprint', say: 'The footprints came in here. You kneel and gather up the scraps of blue paper, every one, and start fitting them together on the floor.' }
  ];
  var CELESTA = [
    { if: 'solved:heart', say: 'The celesta. You don’t need it now. The tune is in you, where she put it.' },
    { if: '!solved:blueprint', say: 'A little celesta, a keyboard on a box of tuned steel bars, for setting the pins of music cylinders. You touch a key and it rings like a spoon on a glass. Something in your chest rings back.' },
    { do: 'puzzle:heart', say: 'A tuning celesta, for setting the pins of music cylinders. The heart cylinder, the blueprint said. You sit down at the little keyboard. Something in your chest is waiting.' }
  ];
  var ENGINE = [
    { if: 'solved:engine', say: 'The Thinking Engine clicks to itself, satisfied. It has said what it had to say.' },
    { if: 'ch<2', say: 'The Thinking Engine: ten feet of brass cogs and columns, with a card punch at its foot and a brass plate: ASK ME WHERE ANY SOUL IN THE PALACE MAY BE FOUND. Its pressure gauge points to COLD. A card on it says: THE ENGINE WAKES AT TWO, WHEN THE PALACE BOILERS COME UP TO PRESSURE.' },
    { do: 'note:card puzzle:engine', say: 'The Thinking Engine is awake, hissing, its columns turning over slowly like a man thinking about lunch. A card punch at its foot; a brass plate: ASK ME WHERE ANY SOUL IN THE PALACE MAY BE FOUND. ONE SURNAME, ONE LETTER TO A COLUMN. A = 1, B = 2, AND SO TO Z = 26, IN HOLES WORTH 16, 8, 4, 2 AND 1, FROM THE TOP.' }
  ];
  var PLATE = [
    { if: 'solved:plate', say: 'Brass weights sit on the pressure plate where the lens was, and the plate hasn’t felt a thing.' },
    { do: 'puzzle:plate', say: 'You lift the glass bell off. The lens lies on a brass pressure plate wired to a bell in Tolley’s lodge: lift it off, and the plate will rise and ring the alarm. Unless, the moment the lens leaves it, it feels exactly the same weight. On the wall, a rack of brass weights for the Telectroscope’s counterpoise.' }
  ];
  S.features = {
    // the cloakroom
    mirror: {
      room: 'cloakroom', name: 'long mirror', nouns: 'mirror, long mirror, looking glass, reflection, myself, me, face, my face', chipLabel: 'Look in the mirror', chipCmd: 'examine mirror',
      desc: [
        { if: 'solved:blueprint', say: 'A young woman of twenty in a gray coat looks back at you, with a face you know from the inside. A perfect likeness. Of course it is. Your eyes, you see now, don’t blink unless you remember to make them.' },
        { say: 'A young woman of twenty looks back at you: dark hair pinned up anyhow, gray eyes, a little white scar through the left eyebrow, a gray coat buttoned to the throat. You know the face. It’s yours. It must be. It looks a little like a portrait of you, painted by someone who loved you.' }
      ]
    },
    pegs: {
      room: 'cloakroom', name: 'pegs', nouns: 'pegs, peg, peg 47, hooks, numbered pegs, coats', chipLabel: 'Look at the pegs', chipCmd: 'examine pegs',
      desc: { do: 'clue:ticket47', say: 'Rows of numbered brass pegs, all bare, waiting for the morning’s coats. Only one has held anything tonight: Peg 47.[[thread| A gray thread is still caught on its hook.| Its hook is bare now.]]' }
    },
    bench: { room: 'cloakroom', name: 'bench', nouns: 'bench, seat, waiting bench', chip: false, desc: 'A long bench polished by a thousand waiting backsides. You woke sitting on it bolt upright, with your hands in your lap, like somebody who had been put there.' },
    counter: { room: 'cloakroom', name: 'counter', nouns: 'counter, bell, brass bell, cloakroom counter', chip: false, desc: 'A mahogany counter with a brass bell on it, for the cloakroom girl. She comes on at five.', verbs: { ring: { say: 'Ting.{fx:deskbell} Nobody comes. It’s the middle of the night.' }, push: { say: 'Ting.{fx:deskbell} Nobody comes.' } } },
    // the vestibule
    desk: {
      room: 'vestibule', name: 'night register', nouns: 'register, night register, ledger, watchmans desk, desk, book, lamp', chipLabel: 'Read the night register', chipCmd: 'read register',
      desc: { do: 'clue:register', say: 'The watchman’s desk, and on it the night register, in Tolley’s large careful hand:\nFRIDAY 17TH. 6.00 Tolley, watchman (and dog). 6.05 Pim (grandchild, by kind leave). 8.30 Mrs. Dimity, cleaning. 9.00 Miss I. Lark, to tune her Organ. 9.30 Sir A. Cottle. 10.00 Miss T. Vane, to see to No. 47.\nThere is a column for the time out. Nobody has signed out. Nobody has signed you in.' }
    },
    gazettes: {
      room: 'vestibule', name: 'stack of Gazettes', nouns: 'gazettes, stack, stack of gazettes, newspapers, bundle, papers', chipLabel: 'Take a Gazette', chipCmd: 'take a gazette',
      desc: [{ if: 'has:gazette', say: 'Tomorrow’s Gazettes, tied with string. You have one.' }, { do: 'give:gazette sfx:paper', say: 'Tomorrow’s Gazettes, the opening-day edition, still smelling of the press. You slide one out from under the string.' }],
      verbs: { take: [{ if: 'has:gazette', say: 'You have one already.' }, { do: 'give:gazette sfx:paper', say: 'You slide one of the opening-day Gazettes out from under the string.' }] }
    },
    doors: { room: 'vestibule', name: 'great doors', nouns: 'doors, great doors, front doors, door, chain, padlock', chip: false, desc: 'Twenty feet of oak and brass, chained and padlocked from the inside until sunrise.' },
    // the office
    safe: { room: 'office', name: 'safe', nouns: 'safe, green safe, iron safe, dial, combination, brass dial', chipLabel: 'Look at the safe', chipCmd: 'examine safe', desc: SAFE, verbs: { open: SAFE, unlock: SAFE, use: SAFE, turn: SAFE, crack: SAFE } },
    wastebasket: {
      room: 'office', name: 'wastebasket', nouns: 'wastebasket, waste basket, basket, bin, wastepaper basket, rubbish', chipLabel: 'Look in the wastebasket', chipCmd: 'search wastebasket',
      desc: [{ if: 'has:withdrawal|clue:shaky', say: 'Cigar ends and torn envelopes. Nothing else.' }, { do: 'give:withdrawal sfx:paper', say: 'Cigar ends, torn envelopes, and a letter crumpled into a hard ball and thrown in hard. You smooth it out.' }]
    },
    patents: { room: 'office', name: 'framed patents', nouns: 'patents, frames, framed patents, certificates, trophies', chip: false, desc: 'Patents in gilt frames, rows of them. The Aerial Velocipede: assigned to Sir A. Cottle. The Telectroscope: assigned to Sir A. Cottle. The Weather Organ, Miss I. Lark: assigned to Sir A. Cottle, for ten guineas. There is an empty frame at the end of the row, already hung.' },
    telephone: { room: 'office', name: 'telephone', nouns: 'telephone, phone, earpiece, bracket', chip: false, desc: 'A telephone on a mahogany bracket, with a crank and an earpiece on a cord.', verbs: { use: { say: 'You lift the earpiece. The exchange hums. You don’t know anyone to call. You don’t know if you know anyone at all.' }, call: { say: 'You lift the earpiece. The exchange hums. You don’t know anyone to call.' } } },
    // the nave
    plinth: {
      room: 'nave', name: 'plinth', nouns: 'plinth, drape, velvet drape, pedestal, brass plate, masterpiece, no 47, exhibit 47, the masterpiece', chipLabel: 'Look at the plinth', chipCmd: 'examine plinth',
      desc: [
        { if: 'solved:blueprint', say: 'Your plinth. You stood up there for three days under the velvet, with your hands at your sides, waiting to be unveiled. You don’t remember it. You’re glad.' },
        { do: 'clue:plinth', say: 'A plinth of polished granite as high as your chest, with a brass plate: No. 47. THE MASTERPIECE. A LIKENESS. Miss T. Vane, Saltcombe. To be unveiled at sunrise.\nThe red velvet drape lies flat on top, like a tent with the pole pulled out. You lift a corner. Nothing under it but two small marks in the nap of the velvet, a little apart, where two feet stood for a long time.' }
      ]
    },
    lift: { room: 'nave', name: 'freight elevator', nouns: 'lift, freight elevator, cage, counterweight, weights, elevator, iron cage', chipLabel: 'Use the freight elevator', chipCmd: 'use elevator', desc: LIFT, verbs: { use: LIFT, enter: LIFT, ride: LIFT, take: LIFT, open: LIFT, push: LIFT, weigh: LIFT } },
    sawdust: { room: 'nave', name: 'sawdust', nouns: 'sawdust, floor, footprints, prints, tracks, trail', chip: false, desc: 'Fresh sawdust, scuffed and trampled where Tolley has been up and down with his dog. If there were footprints, they’re lost from down here. You’d need to see the floor from above.' },
    sheets: { room: 'nave', name: 'dust sheets', nouns: 'sheets, dust sheets, exhibits, shapes', chip: false, desc: 'Shapes under dust sheets: a locomotive, a carousel, something with a great many legs.' },
    // the booth
    scraps: { room: 'booth', name: 'scraps of blue paper', nouns: 'scraps, blue paper, pieces, paper scraps, scraps of paper, blueprint scraps, torn paper, tacks, wall', chipLabel: 'Gather the scraps', chipCmd: 'examine scraps', desc: SCRAPS, verbs: { take: SCRAPS, gather: SCRAPS, search: SCRAPS, assemble: SCRAPS, use: SCRAPS, fix: SCRAPS } },
    workbench: { room: 'booth', name: 'workbench', nouns: 'workbench, tools, tool, spectacles, tonic, bottle, tin', chip: false, desc: 'Every tool in its place, laid out like a surgeon’s. A pair of spectacles with lenses as thick as bottle ends. A tin: LIBERTY’S NERVE TONIC — FOR TREMBLING OF THE HANDS. It is nearly empty.' },
    celesta: { room: 'booth', name: 'celesta', nouns: 'celesta, keyboard, little piano, keys, steel bars', chipLabel: 'Sit at the celesta', chipCmd: 'play celesta', desc: CELESTA, verbs: { play: CELESTA, use: CELESTA, touch: CELESTA } },
    automata: { room: 'booth', name: 'little automata', nouns: 'automata, shelves, little automata, figures, toys, songbird, mouse, scribe', chip: false, desc: 'A brass songbird. A mouse that washes its face. A tiny scribe at a tiny desk, who, when you touch the lever, dips his pen and writes one word, very small and very steady: Dora.' },
    // the tea pavilion
    cart: { room: 'tea', name: 'tea cart', nouns: 'cart, tea cart, trolley, urn, copper urn, buns', chip: false, desc: [{ if: 'ch>=3', say: 'Mrs. Dimity’s cart, left at the edge of the nave. The urn is still warm. On the bottom shelf, under a cloth, an old pair of spectacles with lenses as thick as bottle ends.' }, { say: 'Mrs. Dimity’s tea cart: a copper urn, a tower of thick white cups, a tin of ginger biscuits, a feather duster and a tin of brass polish.' }] },
    palms: { room: 'tea', name: 'palms', nouns: 'palms, potted palms, tables, chairs, awning', chip: false, desc: 'Potted palms and little marble tables, all set for the morning, ready for thousands of people who aren’t here yet.' },
    // the hall of motion
    velocipede: { room: 'motion', name: 'Aerial Velocipede', nouns: 'velocipede, aerial velocipede, flying machine, bicycle, wings, bat wings', chipLabel: 'Look at the Aerial Velocipede', chipCmd: 'examine velocipede', desc: 'A bicycle with bat wings of oiled silk, hanging from the roof on cables, with a placard: THE AERIAL VELOCIPEDE. PATENT: SIR A. COTTLE. Underneath it, on the floor, somebody has made a nest of dust sheets and a pillow.' },
    omnibus: { room: 'motion', name: 'steam omnibus', nouns: 'omnibus, steam omnibus, diving bell, velocipedes, bus', chip: false, desc: 'A steam omnibus with brass lamps, a diving bell like a great copper egg, a row of velocipedes. All marvels. All patented. All, you notice, to Sir A. Cottle.' },
    // the hall of wonders
    organ: { room: 'wonders', name: 'Weather Organ', nouns: 'weather organ, organ, pipes, cloud, dome, glass dome, rain, bellows', chipLabel: 'Look at the Weather Organ', chipCmd: 'examine organ', desc: 'Three stories of pipes and bellows, and on top, under a glass dome, a small gray cloud that rains gently onto a bed of moss. A brass plate: THE WEATHER ORGAN. MISS I. LARK. Below it, a smaller plate, screwed on later: PATENT: SIR A. COTTLE.' },
    telescope: { room: 'wonders', name: 'Telectroscope', nouns: 'telectroscope, telescope, brass telescope, lens mount, mount, placard, eyepiece', chipLabel: 'Look at the Telectroscope', chipCmd: 'examine telectroscope', desc: 'A brass telescope as long as a railway carriage, aimed at the floor, which is to say at the Antipodes. The great lens mount at its end is empty: a brass ring the size of a saucer, with a card in it: LENS REMOVED TO THE STRONGROOM OVERNIGHT. BY ORDER, A.C.' },
    engine: { room: 'wonders', name: 'Thinking Engine', nouns: 'thinking engine, engine, cogs, columns, card punch, punch, punch card, card, plate', chipLabel: 'Use the Thinking Engine', chipCmd: 'use engine', desc: ENGINE, verbs: { use: ENGINE, punch: ENGINE, ask: ENGINE, operate: ENGINE, feed: ENGINE } },
    // the gallery
    railing: {
      room: 'gallery', name: 'railing', nouns: 'railing, rail, view, below, down, nave, floor, footprints, prints, sawdust, trail, tracks', chipLabel: 'Look down from the railing', chipCmd: 'examine railing',
      desc: { do: 'clue:footprints', say: 'You lean on the cold rail and look down. From up here, the sawdust floor of the nave is a page, and somebody has written on it.\nAll round the plinth it’s churned up by Tolley and his dog. But leading away from it, clean, there are two lines of footprints walking side by side: one pair small and shuffling, an old woman’s, and beside them a second pair, neat and even, keeping step. They go north from the plinth into Vane’s booth. They come out again. And they go straight across the nave to the vestibule, and into the cloakroom.\nThe cloakroom, where you woke up.' }
    },
    // below stairs
    valves: { room: 'boiler', name: 'valves', nouns: 'valves, valve, pipes, pipe, stopcocks, joints, heating, elbows', chipLabel: 'Look at the valves', chipCmd: 'examine valves', desc: VALVES, verbs: { use: VALVES, turn: VALVES, open: VALVES, close: VALVES, fix: VALVES } },
    hatch: { room: 'boiler', name: 'conduit hatch', nouns: 'hatch, conduit, iron hatch, conduit hatch, tunnel', chip: false, desc: [{ if: 'solved:conduit', say: 'The conduit hatch stands open, breathing cool, dead, airless dark. It runs west under the Hall of Wonders. Nothing that breathes could get through it. You notice, as if it were somebody else’s business, that you have stopped pretending to breathe.' }, { say: 'A small iron hatch lettered CONDUIT — NO ADMITTANCE, so hot the paint has blistered. The whole head of the Palace’s steam is going through it, west, under the Hall of Wonders.' }] },
    sprocket: { room: ['vestibule', 'nave', 'gallery', 'motion', 'wonders', 'tea', 'cloakroom'], if: 'here:tolley ch<2', name: 'Sprocket', nouns: 'sprocket, dog, hound, terrier, tolleys dog', chip: false, desc: { do: 'clue:sprocket', say: 'Tolley’s dog, Sprocket: a wiry gray terrier with one ear up and one down. He loves Tolley, and Tolley’s dinner, and nobody else. He stands stiff-legged and stares at you, and a growl runs through him from end to end, low and puzzled, as if you were a rat in a wall.' } },
    sprocket2: { room: 'boiler', if: 'ch>=2', name: 'Sprocket', nouns: 'sprocket, dog, hound, terrier, tolleys dog', chip: false, desc: [{ if: 'sprocket_fed', say: 'Sprocket, asleep on the warm stones, with a ginger crumb on his whiskers.' }, { say: 'Sprocket, Tolley’s dog, sent down to keep warm. He is lying right across the conduit hatch like a draft excluder, and he opens one eye at you and lifts his lip.' }], verbs: { feed: FEED_DOG, pat: { say: 'You put out a hand. Sprocket shows you his teeth, politely. You take the hand back.' } } },
    crates: { room: 'strongroom', name: 'crates', nouns: 'crates, boxes, valuables, stencils, door, iron door', chip: false, desc: 'Crates stenciled with the names of exhibits: DIVING BELL — SPARE GAUGES. WEATHER ORGAN — SILVER PIPES. The iron door is locked from outside, the way strongroom doors are.' },
    pedestal: { room: 'strongroom', name: 'pedestal', nouns: 'pedestal, pressure plate, plate, glass bell, bell jar, lens on the plate', chipLabel: 'Look at the lens', chipCmd: 'examine pedestal', desc: PLATE, verbs: { take: PLATE, lift: PLATE, use: PLATE, open: PLATE } },
    crowd: { room: 'steps', name: 'crowd', nouns: 'crowd, people, band, brass band, ribbon, city', chip: false, desc: 'The whole of Brannock, it seems, in its best hats.' }
  };

  // ================================================================ PEOPLE
  // nothing a story needs can be put down and lost
  var KEEP = { say: 'You hold on to it. In a building this size, a thing put down is a thing lost.' };
  Object.keys(S.items).forEach(function (id) { if (!S.items[id].keep) S.items[id].keep = KEEP; });

  var ABOUT = {
    dimity: { age: 'past sixty', role: 'Night cleaner at the Glass Palace; pours the tea, and has hands that shake' },
    pim: { age: 'ten', role: 'Tolley’s granddaughter, who sleeps in the Hall of Motion and draws every machine in it' },
    tolley: { age: 'about sixty', role: 'Night watchman of the Glass Palace, with a lantern, a whistle and a dog called Sprocket' },
    isabeau: { age: 'about thirty-five', role: 'Maker of the Weather Organ; once Theodora Vane’s apprentice' },
    cottle: { age: 'about fifty', role: 'Sir Ambrose Cottle, impresario of the Grand Exposition and owner of the Glass Palace' },
    butler: { age: 'six years in service', role: 'The Steam Butler: an exhibit in the Hall of Motion, property of Sir Ambrose' }
  };

  S.npcs = {
    dimity: {
      name: 'Mrs. Dimity', title: 'the night cleaner', art: 'dimity', nouns: 'dimity, mrs dimity, cleaner, old woman, old lady, tea lady, charwoman',
      here: 'with her tea cart',
      desc: [
        { if: 'clue:theodora', say: 'Theodora Vane: sixty-one, tall now that she has stopped stooping, white-haired, gray-eyed, with a little white scar through the left eyebrow. Her hands shake in her lap. She doesn’t try to hide them anymore.' },
        { say: 'A little old woman in a black stuff dress and a sacking apron, with a mob cap pulled down over white hair and cotton gloves on her hands. She stoops as if she has been carrying a coal scuttle for forty years. Her hands shake: the cups chatter on their saucers when she lifts them, and she laughs at herself for it.' }
      ],
      loc: [{ if: 'ch>=4' }, { if: 'ch=3', room: 'booth' }, { room: 'tea' }],
      greet: [
        { if: 'ended', say: '@dimity: Go on, dear. Go and be somebody.' },
        { if: 'named', say: '@dimity: Well? It’s nearly five.' },
        { if: 'ch=3', say: 'Mrs. Dimity is sitting on the stool at Theodora Vane’s workbench, by a single candle, with her duster in her lap.\n@dimity: There you are. I wondered when you’d come.' },
        { if: 'ch=0 !tea_given', do: 'set:tea_given give:teacup give:biscuit', say: 'The old woman looks up from the urn, and the cup she is holding rattles in its saucer.\n@dimity: Oh! You gave me a turn, miss. You’ll be wanting a cup of tea. Everybody wants a cup of tea at midnight, whether they know it or not. Milk and two sugars? I thought so. And a biscuit, for later.' },
        { if: 'ch>=1 ch<=2 !tea_given', do: 'set:tea_given give:biscuit', say: 'The old woman looks up from the urn, and the cup she is holding rattles in its saucer.\n@dimity: Oh! You gave me a turn, miss. You’ll not want tea at this hour, I can see that. Take a biscuit, then, for later. Somebody always wants a biscuit, in the end.' },
        { if: 'solved:blueprint', say: '@dimity: Still on your feet, miss? You want to mind you don’t run yourself down.' },
        { say: '@dimity: Evening, miss. Or morning, I should say.' }
      ],
      topics: {
        tea: {
          label: 'The tea', nouns: 'tea, cup, cuppa, milk, sugar, urn',
          rules: [
            { if: 'clue:trickle !solved:blueprint', say: '@dimity: Went down the wrong way, did it? You’ve gone quite pale. Sit, sit. You’ve been on your feet too long, that’s all.' },
            { say: '@dimity: Strong enough to trot a mouse on. That’s how I like it, and that’s how you like it. I can tell by looking.' }
          ]
        },
        hum: {
          label: 'That tune', nouns: 'tune, humming, hum, song, music, air, saltcombe air',
          rules: [{ do: 'clue:hummed', say: 'She hums it for you, wiping the same table over and over: a little air that climbs, and climbs to the top, and comes home again.\n@dimity: The Saltcombe Air, my mother called it. Every child by the sea knows that one. I don’t know why it should be in my head tonight. It just is.' }]
        },
        hands: {
          label: 'Her hands', nouns: 'hands, shaking, gloves, tremor, shake, cotton gloves',
          say: '@dimity: Oh, these. They’ve shaken since I was fifty-five. Can’t thread a needle. Can’t sign my name so you’d know it. I can still push a broom, thank God. A broom doesn’t mind.'
        },
        masterpiece: {
          label: 'The Masterpiece', nouns: 'masterpiece, no 47, exhibit, plinth, drape, stolen, theft',
          rules: [
            { if: 'solved:blueprint', say: 'She looks at you for a long moment over the urn.\n@dimity: I dusted that drape every night for a month, and never once looked under it. Not my business, what’s under a drape. Is it?' },
            { say: '@dimity: Gone, they say. Well. I dusted that drape every night for a month and never looked under it. Perhaps it got tired of standing.' }
          ]
        },
        theodora: {
          label: 'Theodora Vane', nouns: 'theodora, vane, miss vane, t vane, inventor, maker, dora, theodora vane',
          rules: [
            { if: 'named', say: '@dimity: She’s here, dear. She isn’t going anywhere without you.' },
            { if: 'ch=3', do: 'run:confess' },
            { lie: 'dimity_vane', tell: 'Her hands, which have been shaking all night, go perfectly still: the way a person’s hands go still when they are holding something they mustn’t drop.', say: '@dimity: Never met the lady, miss. Not to speak to. Kept herself to herself, by all accounts.' }
          ]
        },
        saltcombe: {
          label: 'Saltcombe', if: 'clue:hummed|clue:likeness', nouns: 'saltcombe, sea, workshop, seaside',
          say: '@dimity: Saltcombe? Little place by the sea, isn’t it. Gulls, and a lot of wind. I couldn’t say I know it.'
        },
        cottle: {
          label: 'Sir Ambrose', nouns: 'cottle, sir ambrose, ambrose, owner, financier',
          rules: [
            { if: 'ch>=2 !has:pocketbook !clue:combo', do: 'give:pocketbook', say: '@dimity: Sir Ambrose? Gone off to his club in a temper, and he dropped this on the stair, look. I don’t touch gentlemen’s things. You give it back to him, miss.\nShe presses a pigskin pocketbook into your hand, and her hand shakes, and she doesn’t let go of it quite at once.\n@dimity: Or don’t. I’m only the cleaner.' },
            { say: '@dimity: Sir Ambrose owns everything in this building that isn’t nailed down, and the nails. He has never once said good evening to me.' }
          ]
        },
        palace: { label: 'The Palace', nouns: 'palace, glass palace, job, work, floors, cleaning', say: '@dimity: I came on at Easter. Floors, brass, the tea for the night people. It’s a beautiful building, at night, with nobody in it. Like a church with the god gone out for a walk.' },
        pim: { label: 'Pim', nouns: 'pim, child, girl, grandchild', say: '@dimity: Tolley’s grandchild. Sharp as a tack, and sleeps under the flying bicycle. I leave her a bun.' },
        tolley: { label: 'Tolley', nouns: 'tolley, watchman', say: '@dimity: Tolley’s afraid of the dark, and he took a job in a glass house at night. That’s brave, in its way.' },
        isabeau: { label: 'Miss Lark', nouns: 'isabeau, lark, miss lark, organ', say: '@dimity: Miss Lark does her organ till all hours and never eats. Clever girl. Angry girl. She’s right to be.' },
        butler: { label: 'The Steam Butler', nouns: 'butler, steam butler', say: '@dimity: I polish him on Sundays. He says thank you. Nobody else does.' }
      },
      shows: {
        photo: { say: 'Mrs. Dimity takes the little frame in both hands, and for a moment the shaking stops; and then it starts again.\n@dimity: Pretty girl. A long time ago, that was. A long, long time ago.' },
        blueprint: { say: '@dimity: That’s a fine drawing. Whoever did that had steady hands, once.' },
        windkey: { say: '@dimity: A clock key. You hold on to that, miss. You never know when you’ll want winding.' },
        assignment: { say: '@dimity: I can’t read without my spectacles, love. Is that a signature? My, that’s steady.' },
        withdrawal: { say: 'She looks at the shaking letters for a long time, and says nothing at all.' },
        tape: { say: '@dimity: Well. Machines will say anything.' },
        '*': { say: '@dimity: I couldn’t say, miss.' }
      },
      unknown: { say: '@dimity: I couldn’t say, love. I only do the floors.' },
      verbs: { hug: [{ if: 'clue:theodora', say: 'She holds you, the way you would hold something you had made with your own hands and never expected to see again: carefully, and much too hard.' }, { say: 'Mrs. Dimity pats your back, and laughs, and pats it again.' }] },
      bye: { say: '@dimity: Mind how you go.' }
    },

    pim: {
      name: 'Pim', title: 'the watchman’s grandchild', art: 'pim', nouns: 'pim, girl, child, kid, grandchild, granddaughter',
      here: 'under the Aerial Velocipede',
      desc: 'A girl of ten in a man’s waistcoat and a flat cap, with a pencil behind her ear and a notebook full of drawings of machines. She sleeps under the Aerial Velocipede because, she says, it’s the only thing in the Palace that might take off in the night, and she means to be on it if it does.',
      loc: [{ if: 'ch>=4' }, { room: 'motion' }],
      greet: [
        { if: 'pim_ally', say: '@pim: Tick-tock. How many turns have you got left?' },
        { if: 'solved:blueprint', say: '@pim: You again. You walk ever so quietly. Grandad says I’m to look at everybody’s hands.' },
        { say: '@pim: You’re not supposed to be here. Neither am I. Don’t tell Grandad.' }
      ],
      topics: {
        saw: {
          label: 'What she saw', nouns: 'saw, tonight, eleven, masterpiece, walk, walked, stolen, theft, what happened, plinth',
          rules: [
            { if: 'solved:blueprint', do: 'clue:pim_saw', say: '@pim: I saw you. I didn’t know it was you; I thought you were a lady. You got down off the plinth at eleven and took the old woman’s hand and walked off with her, and you had that coat on, and those gloves. You walked ever so nicely.' },
            { do: 'clue:pim_saw', say: '@pim: It walked. Nobody believes me. I was awake, under here, and at eleven by the big clock an old woman came out of the dark and climbed up and took the drape off, and wound it up with a key, like a clock. And it got down. It got down off the plinth and took her hand, and walked off with her, quiet as anything. It had a gray coat on.\nShe looks at your coat.\n@pim: A bit like that one.' }
          ]
        },
        truth: {
          label: 'What I am', if: 'solved:blueprint', nouns: 'truth, what i am, secret, me, myself, machine, clockwork, automaton, brass, masterpiece',
          rules: [
            { if: 'pim_ally', say: '@pim: I know. I won’t tell. I’ve got your back. Ha! Your back. That’s where the key goes.' },
            { do: 'set:pim_ally', say: 'You sit down on the floor beside her, and peel back the cuff of your left glove, and show her.\nPim looks at the brass for a long time. Then she touches it with one finger, very gently, the way you would touch a sleeping bird.\n@pim: I knew it. I knew it! You tick. I could hear you ticking from over by the omnibus. You’re the Masterpiece. You’re her.\n@pim: Grandad mustn’t see. He’d hand you to Sir Ambrose for the fifty guineas, and then he’d feel bad about it for the rest of his life. I won’t tell. I swear on the Velocipede.' }
          ]
        },
        key: {
          label: 'Will you wind me?', if: 'pim_ally', nouns: 'key, wind, winding, wind me, spring, winding key, turn',
          rules: [
            { if: 'pim_key', do: 'run:pimwind' },
            { if: 'has:windkey', do: 'take:windkey set:pim_key run:pimwind', say: 'You hold out the key on its ribbon, and explain about between the shoulder blades, and about not being able to reach.\nPim puts the ribbon round her own neck, as solemn as a bishop.\n@pim: I’ll keep it. Whenever you run slow, I’ll wind you. Turn round.' },
            { say: '@pim: Wind you with what? You’d want a key. A big one, like for a church clock.' }
          ]
        },
        wrist: {
          label: 'My wrist', if: 'solved:blueprint !solved:wrist', nouns: 'wrist, hand, left hand, wires, hatch',
          say: '@pim: Show me. Oh! The wires are all crossed over. You have to uncross them. Can’t you feel which goes where? It’s your hand.'
        },
        grandad: { label: 'Tolley', nouns: 'tolley, grandad, grandfather, watchman', say: '@pim: Grandad’s the watchman. He’s afraid of the dark, but don’t say. He’ll do whatever Sir Ambrose tells him, because of the rent.' },
        velocipede: { label: 'The Velocipede', nouns: 'velocipede, aerial velocipede, flying machine, bicycle, wings', say: '@pim: It doesn’t fly. Miss Lark says nothing Sir Ambrose owns will ever fly, because he bolts it down.' },
        isabeau: { label: 'Miss Lark', nouns: 'isabeau, lark, miss lark, organ', say: '@pim: Miss Lark lets me pump the bellows. She hates Sir Ambrose more than anybody alive.' },
        dimity: { label: 'Mrs. Dimity', nouns: 'dimity, mrs dimity, cleaner, old woman', say: '@pim: Mrs. Dimity gives me buns. Her hands shake so she spills half the tea, but she never minds.' },
        cottle: { label: 'Sir Ambrose', nouns: 'cottle, sir ambrose, ambrose', say: '@pim: Sir Ambrose patted me on the head once and called me boy.' },
        butler: { label: 'The Steam Butler', nouns: 'butler, steam butler', say: '@pim: The Butler talks. He only knows about six things to say, but he means all of them.' }
      },
      gives: {
        windkey: [
          { if: 'pim_ally pim_key', say: '@pim: I’ve got it already, silly.' },
          { if: 'pim_ally', do: 'take:windkey set:pim_key run:pimwind', say: 'Pim puts the ribbon round her own neck, as solemn as a bishop.\n@pim: I’ll keep it. Whenever you run slow, I’ll wind you. Turn round.' },
          { say: '@pim: What’s it for? You keep it. It looks important.' }
        ]
      },
      shows: {
        photo: { say: '@pim: That’s you! No, wait. It’s old. It’s a lady from before. It’s you, though. Isn’t it?' },
        blueprint: { say: '@pim: Oh! That’s you inside. Look at your spring! Look at all your little wheels!' },
        lens: { say: '@pim: Ooh. Don’t let Grandad see that.' },
        '*': { say: '@pim: What’s that for?' }
      },
      unknown: { say: '@pim: Dunno. Ask the Thinking Engine. It knows everything, after two.' },
      verbs: { hug: { say: 'Pim hugs you back, hard, and then puts her ear to your coat to listen to you tick.' } },
      bye: { say: '@pim: Tick-tock!' }
    },

    tolley: {
      name: 'Tolley', title: 'the night watchman', art: 'tolley', nouns: 'tolley, watchman, night watchman, guard, mr tolley',
      here: 'with his lantern and his dog',
      desc: 'A big, slow, soft-spoken man of sixty in a watchman’s greatcoat, with a bull’s-eye lantern and a whistle on a chain. His gray terrier, Sprocket, goes where he goes, and growls at what he growls at.',
      loc: [{ if: 'ch>=4' }, { if: 'ch=0|ch=2', room: 'nave' }, { room: 'vestibule' }],
      greet: [
        { if: 'ch=0', say: '@tolley: Miss! Did you see anybody? It’s gone! Forty-seven, the Masterpiece, clean off its plinth, and I never heard a thing. Sir Ambrose will have my hide for a hearthrug.' },
        { say: '@tolley: Miss. Sir Ambrose says the thing’s got brass hands, and I’m to look at everybody’s. Not yours, miss. I don’t mean yours. You’ve got gloves on.' }
      ],
      topics: {
        saw: {
          label: 'What happened', nouns: 'happened, saw, stolen, gone, theft, masterpiece, plinth, no 47, round',
          rules: [{ do: 'clue:tolley_saw', say: '@tolley: Ten o’clock I did my round, and that drape was standing up over her like a bell tent. Quarter to twelve I come round again, and it’s lying flat as a sheet. Nobody in, nobody out: the doors are chained. Whoever’s took her, miss, they’re still in the building.' }]
        },
        sprocket: { label: 'Sprocket', nouns: 'sprocket, dog, terrier', do: 'clue:sprocket', say: '@tolley: Don’t mind him, miss. He growls at the clocks. He growls at the Steam Butler. Anything that ticks, he can’t abide it. Daft dog.' },
        doors: { label: 'The doors', nouns: 'doors, great doors, chain, key, padlock, out, leave', say: '@tolley: Chained till sunrise, miss, and the key on my belt. Sir Ambrose’s orders. Nobody leaves this Palace till the Masterpiece is found.' },
        pim: { label: 'Pim', nouns: 'pim, grandchild, granddaughter, girl', say: '@tolley: My grandchild. Her mother’s poorly, so she comes on nights with me. She’s no trouble. She’s a great deal of trouble.' },
        cottle: {
          label: 'Sir Ambrose', nouns: 'cottle, sir ambrose, ambrose, reward, fifty guineas',
          rules: [
            { if: 'cottle_gone', say: '@tolley: Gone to his club. He says to look at everybody’s hands, and have it by five, and he’ll be back with the Ironbridge gentlemen. Fifty guineas. That’s two years’ rent, miss.' },
            { say: '@tolley: Sir Ambrose is in a state. Fifty guineas to whoever finds her! That’s two years’ rent.' }
          ]
        },
        vane: { label: 'Miss Vane', nouns: 'vane, theodora, miss vane, inventor, register', say: '@tolley: Signed in at ten, to see to her machine. Never signed out. Sir Ambrose says she’s gone home and never mind her. Odd old lady. Nice, mind. Gave Sprocket half her sandwich.' },
        dimity: { label: 'Mrs. Dimity', nouns: 'dimity, mrs dimity, cleaner', say: '@tolley: Came on at Easter. Best cleaner we’ve had. Shakes like a leaf, poor soul, but you could eat your dinner off that floor.' },
        isabeau: { label: 'Miss Lark', nouns: 'isabeau, lark, miss lark, organ', say: '@tolley: Miss Lark’s at her organ. She’ll be at it all night. Makes it rain indoors. I ask you.' },
        butler: { label: 'The Steam Butler', nouns: 'butler, steam butler', say: '@tolley: That thing. It said good evening to me in the dark once, and I nearly died.' }
      },
      shows: {
        photo: { say: '@tolley: Pretty girl. Looks a bit like you, miss.' },
        blueprint: { say: 'You think better of it, and put it away before he gets a proper look.' },
        lens: { say: 'You think better of showing a diamond the size of a saucer to the night watchman.' },
        '*': { say: '@tolley: Can’t say I know it, miss.' }
      },
      unknown: { say: '@tolley: I couldn’t tell you, miss. I just walk round.' },
      verbs: { hug: { say: 'Tolley goes red to the ears, and pats your shoulder, and Sprocket growls.' } },
      bye: { say: '@tolley: Mind how you go, miss.' }
    },

    isabeau: {
      name: 'Isabeau Lark', title: 'the inventor of the Weather Organ', art: 'isabeau', nouns: 'isabeau, lark, miss lark, isabeau lark, inventor, organist',
      here: 'at her Weather Organ',
      desc: 'A tall young woman of thirty in a rumpled velvet coat with her sleeves pushed up, a screwdriver stuck through her hair and grease to the elbow. She looks at everything as if she were working out how to take it apart.',
      loc: [{ if: 'ch>=4' }, { room: 'wonders' }],
      greet: [
        { if: 'heist_done', say: '@isabeau: Accomplice.' },
        { if: 'solved:blueprint', say: '@isabeau: Hello again. Mind the drip.' },
        { say: '@isabeau: Mind the drip. The cloud’s overexcited tonight.' }
      ],
      topics: {
        organ: { label: 'The Weather Organ', nouns: 'organ, weather organ, cloud, rain, weather, pipes', say: '@isabeau: Eight years of my life. It makes weather: rain, mist, a little snow if you play in B flat. Sir Ambrose paid my debts and took the patent for ten guineas. Now it’s his weather.' },
        theodora: {
          label: 'Theodora Vane', nouns: 'theodora, vane, miss vane, teacher, t vane, dora',
          rules: [{ do: 'clue:dora clue:hands', say: 'Isabeau stops, and looks at you properly for the first time, and the screwdriver slowly comes down.\n@isabeau: She taught me. Everything I know about a spring, I know from Theodora Vane. She’s sixty-one now, and her hands shake so she can’t hold a screwdriver, let alone a pen. That’s how Cottle got her. Same as he got me.\n@isabeau: Funny. You look like her. Like she must have looked at twenty. Her father called her Dora. There’s a photograph in her booth.' }]
        },
        cottle: { label: 'Sir Ambrose', nouns: 'cottle, sir ambrose, ambrose', say: '@isabeau: Sir Ambrose Cottle has never had an idea in his life. He buys other people’s, when they’re desperate, for the price of a cab. Everything in this building that moves, he owns. And what he can’t buy, he takes.' },
        masterpiece: {
          label: 'The Masterpiece', nouns: 'masterpiece, no 47, exhibit, plinth',
          rules: [
            { if: 'solved:blueprint', say: '@isabeau: I know, love. I knew when you walked in. Nobody but Theodora Vane ever built a thing that stands like that.' },
            { say: '@isabeau: Theodora’s masterpiece. Eleven years’ work. Nobody ever saw it; Cottle had it under that drape from the day it came. If somebody’s taken it, I hope it was her.' }
          ]
        },
        lens: {
          label: 'The Telectroscope', nouns: 'telectroscope, telescope, lens, diamond, strongroom, plate',
          rules: [
            { if: 'heist_on', say: '@isabeau: Through the boiler room, along the conduit, and mind the dog. The plate rings a bell in Tolley’s lodge if it feels the lens go, so give it something to feel instead.' },
            { say: '@isabeau: Cottle’s great lens. A diamond the size of a saucer. He bought it off a widow in Antwerp for a tenth of what it’s worth, and every night he locks it in the strongroom under this floor, on a pressure plate that rings a bell if you so much as breathe on it.' }
          ]
        },
        heist: {
          label: 'A proposal', if: 'ch>=2 solved:blueprint', nouns: 'proposal, offer, plan, heist, job, deal, money, guineas, price, buy',
          rules: [
            { if: 'heist_done', say: '@isabeau: Done is done. Go and be free with it.' },
            { if: 'heist_on', say: '@isabeau: The lens. The conduit. The plate. Bring it to me, and the draft is yours.' },
            { do: 'set:heist_on clue:heist', say: 'Isabeau puts down her screwdriver, and drops her voice under the rain.\n@isabeau: You’re worth two thousand guineas to Ironbridge, I hear. Then here’s my offer. There’s a steam conduit from the boiler room to the strongroom under this hall. It’s too hot for a man and too long to hold your breath in. But you don’t need to breathe, do you?\n@isabeau: Turn the steam off it, go through, and bring me Cottle’s lens. I’ll give you a draft on my own bank for two thousand guineas. Buy yourself. The lens goes back to the widow in Antwerp, and Cottle can explain to the Exposition why his Telectroscope can’t see past the end of his nose.' }
          ]
        },
        dimity: { label: 'Mrs. Dimity', nouns: 'dimity, mrs dimity, cleaner', say: '@isabeau: The cleaner? I’ve never noticed her. Should I have?' },
        pim: { label: 'Pim', nouns: 'pim, girl, child', say: '@isabeau: Pim pumps my bellows. She’ll be a better engineer than any of us, if somebody lets her.' }
      },
      gives: {
        lens: [{ do: 'take:lens give:draft set:heist_done sfx:coin', say: 'Isabeau takes the lens in both hands, and for a moment she only holds it, and the little cloud rains on the moss under its glass.\n@isabeau: You did it. Of course you did. Here: two thousand guineas, on the Brannock and Counties. Whatever you do with it, do it on your own account.\nShe writes the draft in green ink, blows on it, and gives it to you.' }]
      },
      shows: {
        lens: { say: '@isabeau: Well? Give it here.' },
        blueprint: { say: '@isabeau: Look at that spring. Look at that escapement. She was a genius. She is a genius.' },
        photo: { say: '@isabeau: That’s Theodora at twenty. And that’s you. Isn’t it.' },
        assignment: { do: 'clue:hands', say: '@isabeau: That’s not her hand. Theodora hasn’t signed like that since before I left her workshop.' },
        '*': { say: '@isabeau: Fascinating. No.' }
      },
      unknown: { say: '@isabeau: Ask me about springs, or about Cottle. Those I know.' },
      bye: { say: '@isabeau: Mind the drip.' }
    },

    cottle: {
      name: 'Sir Ambrose Cottle', title: 'the financier', art: 'cottle', nouns: 'cottle, sir ambrose, ambrose, sir ambrose cottle, financier, owner',
      here: 'turning his watch chain',
      desc: 'A big, glossy man in evening dress, with a white waistcoat stretched over a good dinner, a gold watch chain, and the kind of smile that has been bought, like everything else.',
      loc: [{ if: 'ch>=4', room: 'steps' }, { if: 'cottle_gone' }, { if: 'ch=0', room: 'nave' }, { room: 'office' }],
      greet: [
        { if: 'ch=0', say: '@cottle: You! Are you one of Miss Vane’s? Her girl? Her niece? Never mind. Fifty guineas, miss, to whoever finds my Masterpiece before the doors open. Fifty guineas. Look sharp.' },
        { say: '@cottle: Not now, miss.' }
      ],
      topics: {
        masterpiece: { label: 'The Masterpiece', nouns: 'masterpiece, no 47, exhibit, figure, machine', say: '@cottle: The finest mechanical figure ever made. A woman, miss, life-size, who walks, and talks, and will never ask for wages. Every great house in the land will want one. And I have the patent.' },
        theodora: { label: 'Miss Vane', nouns: 'vane, theodora, miss vane, inventor, maker', do: 'clue:hands', say: '@cottle: Poor creature. Brilliant once. But her hands! She can’t hold a cup without spilling it, let alone a pen. She was glad to let me take the whole thing off her.' },
        signed: {
          label: 'The patent', nouns: 'patent, signed, signature, assignment, paper, papers, contract',
          rules: [{ lie: 'cottle_signed', tell: 'His eyes slide away toward his office as he says it, and his thumb finds his watch chain and turns it, twice.', say: '@cottle: Signed it over in my office, with her own hand, on the second of May. All above board. The Masterpiece is mine, miss, every spring and sprocket of it.' }]
        },
        reward: { label: 'The reward', nouns: 'reward, fifty guineas, money, guineas', say: '@cottle: Fifty guineas. A fortune, to a girl like you.' },
        isabeau: { label: 'Miss Lark', nouns: 'isabeau, lark, miss lark', say: '@cottle: Miss Lark is a talented young woman with a temper. I took her debts off her hands, and she has never forgiven me for it.' },
        tolley: { label: 'Tolley', nouns: 'tolley, watchman', say: '@cottle: Tolley is a fool, but he’s my fool.' }
      },
      shows: { '*': { say: '@cottle: What is it? Is it my Masterpiece? No? Then why are you showing it to me?' } },
      unknown: { say: '@cottle: I don’t pay you to ask questions, miss. I don’t pay you at all.' },
      bye: { say: '@cottle: Find it.' }
    },

    butler: {
      name: 'the Steam Butler', title: 'an exhibit', art: 'butler', nouns: 'butler, steam butler, automaton, brass butler, the butler',
      here: 'by the door, holding a salver',
      desc: 'Seven feet of brass in a tailcoat, with a boiler for a chest, a face like a polished kettle, and two round glass eyes lit from inside. A plate between its shoulder blades: THE STEAM BUTLER — HE NEVER TIRES. PATENT: SIR A. COTTLE.',
      loc: [{ room: 'motion' }],
      greet: [
        { if: 'solved:blueprint', say: 'The Steam Butler’s eyes whir and fix on you, and it bows lower than you have ever seen anything bow.\n@butler: GOOD EVENING, COUSIN. MIND YOUR SPRING.' },
        { do: 'clue:cousin', say: 'The Steam Butler’s eyes whir and fix on you. Then it bows: not the stiff little bob it gives the dust sheets, but a deep, slow, creaking bow, from the waist.\n@butler: GOOD EVENING, COUSIN.' }
      ],
      topics: {
        coat: { label: 'Your coat?', nouns: 'coat, gloves, hat', say: '@butler: MAY I TAKE YOUR COAT, SIR OR MADAM?' },
        tea: { label: 'Tea', nouns: 'tea, refreshments, pavilion', say: '@butler: TEA IS SERVED IN THE PAVILION.' },
        cousin: { label: '“Cousin”?', if: 'clue:cousin', nouns: 'cousin, family, relation', say: '@butler: GOOD EVENING, COUSIN. MIND YOUR SPRING.' },
        spring: { label: 'Your spring', nouns: 'spring, wind, winding, mind your spring, key', say: '@butler: MIND YOUR SPRING.' },
        master: { label: 'Your master', nouns: 'master, cottle, sir ambrose, owner, property', say: '@butler: I AM THE PROPERTY OF SIR AMBROSE COTTLE. HAVE A PLEASANT EVENING.' }
      },
      shows: { '*': { say: '@butler: VERY GOOD, SIR OR MADAM.' } },
      unknown: { say: '@butler: VERY GOOD, SIR OR MADAM.' },
      verbs: { hug: { say: 'The Steam Butler is warm, and hums, and does not know what to do with its arms. Neither, you realize, do you.' } },
      bye: { say: '@butler: HAVE A PLEASANT EVENING.' }
    }
  };

  Object.keys(ABOUT).forEach(function (id) { if (S.npcs[id]) S.npcs[id].about = ABOUT[id]; });

  S.notes = {
    card: { title: 'The Thinking Engine', text: 'One surname, one letter to a column: A = 1, B = 2 … Z = 26, punched in holes worth 16, 8, 4, 2 and 1, from the top.' }
  };

  // ================================================================ PUZZLES
  var PIANO = [{ id: 'c', label: 'C', note: 'C5' }, { id: 'd', label: 'D', note: 'D5' }, { id: 'e', label: 'E', note: 'E5' }, { id: 'f', label: 'F', note: 'F5' }, { id: 'g', label: 'G', note: 'G5' }, { id: 'a', label: 'A', note: 'A5' }];
  var HEART_TUNE = ['c', 'e', 'g', 'a', 'g', 'e', 'd', 'c'];
  var T = 'fill="#e8f1ff" stroke="none" font-family="Georgia, serif"';
  var BLUEPRINT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" fill="none" stroke="#e8f1ff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect width="300" height="300" fill="#1f4f8f" stroke="none"/>' +
    '<path d="M0 30H300M0 60H300M0 90H300M0 120H300M0 150H300M0 180H300M0 210H300M0 240H300M0 270H300M30 0V300M60 0V300M90 0V300M120 0V300M150 0V300M180 0V300M210 0V300M240 0V300M270 0V300" stroke-opacity=".12" stroke-width="1"/>' +
    '<rect x="8" y="8" width="284" height="284" stroke-opacity=".75"/>' +
    // the head, with the scar through the left eyebrow (on her left: your right as you look)
    '<circle cx="150" cy="52" r="19"/><path d="M134 42Q150 22 166 42" stroke-width="2.4"/><circle cx="168" cy="36" r="6"/>' +
    '<path d="M141 50h6M153 50h6M150 54v5M145 63q5 3 10 0" stroke-width="1.2"/><path d="M156 46l4 4" stroke="#ffd27a" stroke-width="1.4"/>' +
    '<path d="M145 71v10M155 71v10"/>' +
    // the body, cut away
    '<path d="M110 92Q150 80 190 92L184 168Q150 178 116 168Z"/>' +
    '<path d="M116 168L96 262H204L184 168" stroke-opacity=".85"/>' +
    '<path d="M110 94L92 150L88 196M190 94L208 150L214 196"/>' +
    '<circle cx="87" cy="204" r="7"/><circle cx="215" cy="204" r="7" stroke="#ffd27a"/>' +
    // the mainspring, in the small of the back
    '<path d="M150 140m-3 0a3 3 0 1 1 6 0a6 6 0 1 1 -12 0a9 9 0 1 1 18 0a12 12 0 1 1 -24 0a15 15 0 1 1 30 0" stroke="#ffd27a"/>' +
    // the heart cylinder, pinned like a music box
    '<rect x="156" y="100" width="22" height="12" rx="2"/><path d="M160 100v-2M164 112v2M168 100v-2M172 112v2M176 100v-2" stroke-width="1"/>' +
    // the escapement in the throat
    '<path d="M146 84l4 -4l4 4l-4 4z" stroke-width="1.2"/>' +
    // labels and leader lines
    '<path d="M62 136H132" stroke-dasharray="3 3" stroke-width="1"/><text x="20" y="128" font-size="9" ' + T + '>MAINSPRING</text><text x="20" y="140" font-size="7" ' + T + '>WOUND HERE,</text><text x="20" y="149" font-size="7" ' + T + '>BETWEEN THE BLADES</text>' +
    '<path d="M178 106H238" stroke-dasharray="3 3" stroke-width="1"/><text x="226" y="98" font-size="9" ' + T + '>HEART</text><text x="226" y="118" font-size="7" ' + T + '>— MEMORY</text>' +
    '<path d="M154 84H236" stroke-dasharray="3 3" stroke-width="1"/><text x="226" y="78" font-size="7" ' + T + '>ESCAPEMENT</text>' +
    '<path d="M222 204H240" stroke-dasharray="3 3" stroke-width="1"/>' +
    // the left hand, drawn large in a corner, its tendon wires crossed
    '<rect x="242" y="168" width="44" height="64" rx="3" stroke-opacity=".7"/><path d="M252 226V196M260 226V186M268 226V188M276 226V196" stroke-width="1.2"/>' +
    '<path d="M252 220L268 196M260 220L276 200M268 220L252 200M276 220L260 196" stroke="#ffd27a" stroke-width="1"/>' +
    '<text x="236" y="246" font-size="7" ' + T + '>TENDON WIRES</text><text x="236" y="255" font-size="6" ' + T + '>THESE CROSS — SEE TO</text>' +
    // the title block, and the signature (steady, years ago)
    '<path d="M20 268H226V288H20Z" stroke-opacity=".8"/>' +
    '<text x="28" y="282" font-size="11" font-weight="700" ' + T + '>No. 47. A LIKENESS.</text><text x="146" y="282" font-size="8" ' + T + '>T. VANE, SALTCOMBE</text>' +
    '<text x="22" y="30" font-size="10" font-style="italic" ' + T + '>She will think she is me.</text>' +
    '<text x="236" y="284" font-size="12" font-style="italic" ' + T + '>T. Vane</text>' +
    '</svg>';
  S.puzzles = {
    lift: {
      title: 'The freight elevator',
      spec: {
        kind: 'scales', title: 'The freight elevator', doneText: 'Level',
        prompt: 'A counterweight elevator: the car rises only when the iron in the counterweight pan matches what stands in the car. You are standing in the car. Load the pan until the beam rides level.',
        load: 4752, weights: [2560, 1280, 640, 320, 160, 80, 32, 16],
        loadName: 'you, in the elevator car', loadThe: 'the elevator car', startText: 'Drag the iron weights into the counterweight pan.'
      },
      hints: ['The beam leans toward whichever side is heavier. Start with the biggest weight that doesn’t tip it the other way, and work down.', 'It takes more than a hundred and sixty pounds, more than two hundred and forty, and more than two hundred and eighty.', 'One hundred and sixty, eighty, forty, ten, five and two pounds: two hundred and ninety-seven.'],
      solve: { do: 'clue:weight sfx:whoosh go:gallery', say: 'The beam rides level, and the elevator rises, as smooth as a held breath, with you in it. You look at the weights in the pan as you go. Two hundred and ninety-seven pounds.\nYou are a slight young woman. You would have said eight stone, soaking wet. Two hundred and ninety-seven pounds is a large man with his trunk. The scales must be out. That must be it.\nThe cage stops at the gallery with a bump.' }
    },
    blueprint: {
      title: 'The scraps of blue paper',
      spec: { kind: 'jigsaw', title: 'Scraps of blue paper', prompt: 'Nine pieces of a big sheet of drawing paper, torn quickly and scattered across the floor of the booth. Put them together.', rows: 3, cols: 3, svg: BLUEPRINT_SVG },
      hints: ['Start with the corners: the title block goes at the bottom, the grid lines run straight across.', 'The figure stands in the middle: head at the top center, skirt at the bottom center.', 'The drawing is of a woman, cut away to show the works. Put the head above the spring, and the hand in the bottom right corner.'],
      solve: {
        say: 'The last piece goes in, and you sit back on your heels and look at it.\nIt is a woman, life-size, drawn the way anatomists draw a body, cut away to show the works. A mainspring, coiled in the small of the back: WOUND HERE, BETWEEN THE BLADES. A brass cylinder in the chest, pinned like a music box: HEART — MEMORY. The left hand drawn large in a corner, its wires crossed: TO BE SEEN TO.\nThe face is yours.\nAcross the foot, in a firm hand: No. 47. A LIKENESS. T. VANE, SALTCOMBE. And in the margin: She will think she is me. Let her, until she knows better.\nYou don’t decide to do it. Your right hand simply goes to the cuff of your left glove, and peels it off.\nBrass. Fine brass fingers, jointed like a beetle’s legs, with tiny screws for knuckles, closing halfway and stopping. You take off the other glove. Brass. You put your brass hand flat on your chest, where a heart should be, and feel the escapement under it, ticking a little under four times a second, the way it has been ticking all night.\nOh.\nIn the coat’s inside pocket, where you hadn’t thought to look, there is a brass key on a velvet ribbon.',
        do: 'unwear:w_cloakroom_gloves give:blueprint give:windkey clue:workings body:kg:60 sfx:reveal ch:1'
      }
    },
    wrist: {
      title: 'The wires in your wrist',
      spec: {
        kind: 'tangle', title: 'The wires in your wrist', doneText: 'Mended',
        prompt: 'The tendon wires of your left hand and their little pulleys, crossed and snarled. Drag the pins about until no wire crosses another.',
        pins: [[14, 18], [86, 18], [66, 42], [34, 42], [50, 90], [50, 66]],
        strings: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4], [2, 5], [3, 5], [4, 5]]
      },
      hints: ['Every place where two wires cross is a fault. Move one pin at a time, and watch the crossings go.', 'Four pins make a ring; the other two are pulleys, each tied to two neighbors on the ring, and the two of them tied together.', 'Lay the ring out as a square, put one pulley just inside the top edge and the other just inside the bottom edge, and run the last wire straight down between them.'],
      solve: { do: 'body:hands:2 sfx:click', say: 'The last wire slips free of the others, and something in your wrist goes click, and the numbness goes out of your left hand like a tide going out.\nYou open it. You close it. Every finger answers, quick and exact, and goes all the way. You close the little hatch with a fingernail. Two good hands. You could carry anything now.' }
    },
    heart: {
      title: 'The Saltcombe Air',
      specs: [
        { if: 'clue:hummed', spec: { kind: 'sequence', title: 'The Saltcombe Air', prompt: 'Mrs. Dimity’s tune: it climbs up, and up, to the top of the hill, and comes home again. Play it on the celesta, and let your heart cylinder catch it.', pads: PIANO, answer: HEART_TUNE, demo: true, staff: true, tempo: 0.55 } },
        { spec: { kind: 'sequence', title: 'The Saltcombe Air', prompt: 'There is a tune pinned to the cylinder in your chest, eight notes long, and you can’t quite get hold of it. Somebody in the Palace hums it as she works.', pads: PIANO, answer: HEART_TUNE } }
      ],
      hints: ['Somebody in the Palace hums a tune as she works. Ask her about it, and she’ll hum it for you; then the celesta can play it to you first (tap Listen).', 'It climbs from the lowest key, skipping every other note, to the very top, and comes home the same way, with one small step at the end.', 'C, E, G, A, G, E, D, C.'],
      solve: { do: 'clue:memories sfx:chime', say: 'The last C rings away into the green baize, and something in your chest turns over, catches, and begins to play.\nYou remember Saltcombe properly now: not as a coat you were lent, but as a story somebody told you, carefully, so you would have it. A father who mended ships’ chronometers. A girl of twenty with solder burns on her fingers, laughing at a camera. Forty years of springs. And then, at fifty-five, a cup that wouldn’t keep still in its saucer, and a screwdriver that wouldn’t find the screw. A woman sitting at this bench in the dark, with her hands in her lap, deciding to make somebody who could finish the work.\nShe didn’t make you to be her. She made you because she was running out of time to be herself.' }
    },
    engine: {
      title: 'The Thinking Engine',
      spec: {
        kind: 'toggles', title: 'A card for the Thinking Engine', confirm: 'Feed the card', showGoal: false, layout: 'grid', cols: 4,
        prompt: 'One surname, four letters, one letter to a column. Each letter is its number in the alphabet (A = 1 … Z = 26), punched in holes worth 16, 8, 4, 2 and 1, from the top row down. Punch the card, then feed it in.',
        n: 20, goal: S.card.goal,
        labels: ['16', '16', '16', '16', '8', '8', '8', '8', '4', '4', '4', '4', '2', '2', '2', '2', '1', '1', '1', '1']
      },
      hints: ['You want to find the woman who made you. Her surname is on the booth, on the plinth and on the blueprint: VANE. Four letters, four columns.', 'V is 22 = 16 + 4 + 2. A is 1. N is 14 = 8 + 4 + 2. E is 5 = 4 + 1.', 'Top row (16): V only. Second row (8): N only. Third row (4): V, N and E. Fourth row (2): V and N. Bottom row (1): A and E.'],
      solve: { do: 'give:tape clue:engine_tape sfx:chime', say: 'You feed the card into the slot. The Engine draws it in with a sound like a man sucking his teeth, and every column in it turns over, slowly, then faster, then with a whir like a flock of starlings going up; and a strip of paper tape comes chattering out of a brass mouth at its foot. Violet capitals:\nT. VANE — IN THE PALACE — SHE POURED YOUR TEA.' }
    },
    safe: {
      title: 'Sir Ambrose’s safe',
      spec: { kind: 'safe', title: 'The green safe', prompt: 'A brass dial numbered 0 to 99. R turns it right, L turns it left; enter each number when you reach it. Three numbers.', max: 100, answer: [['R', 18], ['L', 89], ['R', 47]] },
      hints: ['Sir Ambrose doesn’t trust his memory. His pocketbook has the combination, as a riddle. Mrs. Dimity found the pocketbook where he dropped it.', 'The day, the year, the prize: the Exposition opens on the eighteenth of May, 1889, and the prize goes to Exhibit No. 47. It’s all in the Gazette.', 'Right to 18, left to 89, right to 47.'],
      solve: { do: 'give:billofsale give:assignment sfx:unlock', say: 'The bolts draw back with a heavy, expensive sound, and the door swings open. Inside: cash boxes, deeds, a velvet box of shirt studs, and on top, tied together with pink tape, two papers. You take them both.' }
    },
    conduit: {
      title: 'The steam valves',
      spec: {
        kind: 'rotate', title: 'Sending the steam away', prompt: 'Turn the elbows and valves until the boiler’s steam (bottom left) runs up into the dome heating (top right), and leaves the conduit cool.',
        w: 4, h: 3,
        tiles: [{ t: 'corner', r: 0 }, { t: 'tee', r: 2 }, { t: 'corner', r: 1 }, { t: 'end', r: 3 }, { t: 'straight', r: 0 }, { t: 'corner', r: 2 }, { t: 'straight', r: 0 }, { t: 'tee', r: 1 }, { t: 'end', r: 1 }, { t: 'straight', r: 1 }, { t: 'corner', r: 3 }, { t: 'end', r: 0 }],
        src: { x: 0, y: 2 }, dst: [{ x: 3, y: 0 }], fixed: [8, 3]
      },
      hints: ['The steam comes in at the bottom left and must reach the dome heating at the top right.', 'It runs right two pieces, turns up for two, and turns right again into the dome.', 'Bottom row: a straight pipe across, then an elbow turning up. Third column: a straight pipe up, then an elbow turning right. Ignore everything else.'],
      solve: { say: 'The last elbow turns, and with a roar{fx:steam} like a train going into a tunnel the whole head of steam swings away overhead, up into the heating of the dome. Upstairs, a thousand panes of glass will be fogging over. Down here, the conduit hatch ticks, and cools, and at last you can open it.' }
    },
    plate: {
      title: 'The pressure plate',
      spec: {
        kind: 'scales', title: 'The pressure plate', doneText: 'Level',
        prompt: 'The plate is a balance: the lens on one side, and on the other an empty pan that must hold exactly what the lens weighs before you dare lift it. Load the pan until the beam rides level.',
        load: 372, weights: [256, 64, 32, 16, 8, 4],
        loadName: 'the diamond lens', loadThe: 'the lens', startText: 'Drag the brass weights into the empty pan.'
      },
      hints: ['Start with the biggest weight the beam will take without tipping the other way, and work down.', 'The lens weighs more than sixteen pounds and less than twenty-four.', 'Sixteen pounds, four pounds, two pounds, one pound and four ounces: twenty-three pounds four ounces.'],
      solve: { do: 'give:lens sfx:glass', say: 'In one movement, the way a conjurer whips a cloth from under the teacups, you lift the lens and slide the weights in its place. The plate dips a hair, and holds. Upstairs in Tolley’s lodge, no bell rings.\nThe lens is in your hands, as heavy as a sleeping cat.' }
    },
    crossword: {
      title: 'Set by T.V.',
      spec: {
        kind: 'crossword', title: 'Set by T.V.', doneText: 'Finished', hand: 'pencil',
        prompt: 'The little crossword on the back of the Gazette, “set by T.V.” Tap a square or a clue, and type.',
        rows: ['GEARS', 'L#L#P', 'OLIVE', 'V#K#N', 'EVENT'],
        given: ['.....', '.#.#.', '.....', '.#.#.', '.....'],
        clues: {
          '1a': 'They mesh in the works, and turn one another',
          '4a': 'A branch held out in peace',
          '5a': 'The Exposition, say: something that happens',
          '1d': 'Hides a hand',
          '2d': 'Like two peas; or a portrait and its sitter',
          '3d': 'Run down, like a spring at the end of the night'
        }
      },
      hints: ['Start with the down clues: the one on the left hides a hand, and you’re wearing a pair.', 'GLOVE, ALIKE and SPENT go down; the across words cross them.', 'Across: GEARS, OLIVE, EVENT. Down: GLOVE, ALIKE, SPENT.'],
      solve: { do: 'set:crossword_done sfx:paper', say: 'The last square fills. Under the grid, in tiny italics you hadn’t noticed before: Set for a friend, who will need a name soon. T.V.' }
    }
  };

  // ================================================================ CLUES (the case board)
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  S.clues = {
    'person:dimity': person('dimity', 'The night cleaner, with the tea cart. Came on at Easter. Her hands shake.'),
    'person:pim': person('pim', 'Tolley’s grandchild, ten. Sleeps under the Aerial Velocipede in the Hall of Motion.'),
    'person:tolley': person('tolley', 'The night watchman. Has the key to the great doors, and a dog that growls at ticking.'),
    'person:isabeau': person('isabeau', 'Inventor of the Weather Organ, in the Hall of Wonders. Theodora Vane taught her. Cottle took her patent.'),
    'person:cottle': person('cottle', 'Sir Ambrose Cottle, the financier. Holds the patent of No. 47, and every other marvel in the Palace.'),
    ticket47: { title: 'Ticket 47', kind: 'thing', icon: 'ticket', text: 'The cloakroom ticket in your coat pocket is No. 47. The Masterpiece is Exhibit No. 47.' },
    tick: { title: 'The ticking', kind: 'thing', text: 'A quick, light ticking, close by, wherever you go. A little under four beats a second.' },
    plinth: { title: 'The empty plinth', kind: 'thing', icon: 'plinth', text: 'No. 47, The Masterpiece, a Likeness, by Miss T. Vane. The drape lies flat. Two small marks in the velvet where two feet stood.' },
    tolley_saw: { title: 'Ten to a quarter to twelve', kind: 'time', text: 'Tolley: the drape stood up at ten, and lay flat at a quarter to twelve. The doors are chained. Whoever took it is still in the building.' },
    trickle: { title: 'The tea', kind: 'thing', icon: 'teacup', text: 'The tea went down, but not into you: down and down, cold, like rain in a gutter.' },
    sprocket: { title: 'Sprocket', kind: 'thing', text: 'Tolley’s dog growls at you, and at nobody else. He growls at anything that ticks.' },
    cousin: { title: '“Good evening, cousin”', kind: 'word', text: 'The Steam Butler bowed to you, deeper than to anybody, and called you cousin.' },
    weight: { title: '297 pounds', kind: 'thing', text: 'The freight elevator balanced, with you in it, at two hundred and ninety-seven pounds.' },
    dora: { title: 'Dora', kind: 'word', text: 'Isabeau Lark: Theodora Vane is sixty-one. “You look like her. Like she must have looked at twenty. Her father called her Dora.”' },
    pim_saw: { title: 'It walked', kind: 'time', text: 'Pim: at eleven an old woman wound the Masterpiece with a key, and it got down and walked off holding her hand. It wore a gray coat.' },
    footprints: { title: 'The footprints', kind: 'thing', text: 'Two sets, side by side, an old woman’s and a neat pair keeping step: from the plinth, into Vane’s booth, out again, and into the cloakroom.' },
    likeness: { title: 'Dora at the bench', kind: 'thing', icon: 'photo', text: 'A photograph in Vane’s booth: Theodora Vane at twenty, at Saltcombe in 1848. She has your face, scar and all.' },
    register: { title: 'The night register', kind: 'time', text: 'Signed in: Tolley, Pim, Mrs. Dimity, Miss Lark, Sir Ambrose, and at ten, Miss T. Vane. Nobody signed out. Nobody signed you in.' },
    workings: { title: 'No. 47', kind: 'thing', icon: 'blueprint', text: 'The blueprint: a likeness of Theodora Vane at twenty, wound at the back, with a heart that is a music cylinder. The face is yours. You are No. 47.' },
    dimity_pats: { title: 'Mrs. Dimity’s hand', kind: 'word', text: 'When you came over faint, Mrs. Dimity rubbed your back between the shoulder blades, and something went click, click, click, like a watch being wound.' },
    wound_unseen: { title: 'Somebody wound you', kind: 'thing', text: 'You ran down, and woke on the cloakroom bench with your coat buttoned to the throat. Somebody had wound you, and gone.' },
    cottle_plan: { title: 'Two thousand guineas', kind: 'word', npc: 'cottle', text: 'Sir Ambrose, on the telephone: Ironbridge takes delivery of No. 47 on the steps at sunrise, crated, for two thousand guineas. “What do I care whether she signed it? I have a paper that says she did.”' },
    hands: { title: 'Her hands', kind: 'word', text: 'Theodora Vane’s hands shake. She can’t hold a cup still, let alone a pen.' },
    gazette: { title: 'Opening day', kind: 'time', icon: 'newspaper', text: 'The Gazette: the Exposition opens on Saturday the 18th of May, 1889. The Gold Medal, the prize, goes to Exhibit No. 47.' },
    combo: { title: 'The safe', kind: 'word', npc: 'cottle', text: 'Sir Ambrose’s pocketbook: SAFE. The day. The year. The prize.' },
    shaky: { title: 'Thursday’s letter', kind: 'thing', icon: 'letter', text: 'In Sir Ambrose’s wastebasket, in a hand that shakes all over the page: “I withdraw No. 47. She is not finished, and she is not yours. I have signed nothing.” T. Vane.' },
    sale: { title: 'The papers', kind: 'thing', icon: 'document', text: 'In Cottle’s safe: a bill of sale to Ironbridge, and a patent assignment signed Theodora Vane, the second of May, in a fine, firm copperplate.' },
    forgery: { title: 'A forgery', kind: 'thing', text: 'The signature on the assignment is steady. Theodora Vane hasn’t written steadily in years. Cottle never owned the patent, and had nothing to sell.' },
    hummed: { title: 'The Saltcombe Air', kind: 'word', npc: 'dimity', text: 'Mrs. Dimity hums a tune that climbs up and comes home again. “Every child by the sea knows that one.”' },
    engine_tape: { title: 'The Engine’s answer', kind: 'word', text: 'T. VANE — IN THE PALACE — SHE POURED YOUR TEA.' },
    memories: { title: 'Why', kind: 'time', text: 'She didn’t make you to be her. She made you because she was running out of time to be herself.' },
    heist: { title: 'Isabeau’s offer', kind: 'word', npc: 'isabeau', text: 'Bring her Cottle’s diamond lens from the strongroom, through the airless conduit, and she’ll give you two thousand guineas. Buy yourself.' },
    theodora: { title: 'Theodora Vane', kind: 'person', npc: 'dimity', text: 'Mrs. Dimity is Theodora Vane, sixty-one, who made you, and wound you, and walked you off your plinth at eleven.' },
    lie_dimity_vane: { title: 'Mrs. Dimity’s tell', kind: 'lie', npc: 'dimity', text: 'Said she never met Theodora Vane, and her shaking hands went perfectly still.' },
    lie_cottle_signed: { title: 'Sir Ambrose’s tell', kind: 'lie', npc: 'cottle', text: 'Said Miss Vane signed the patent over with her own hand, and turned his watch chain, twice.' }
  };

  // ================================================================ SCRIPTS
  // Run down: the spring is spent, and somebody has to wind you.
  function rundown(ctx) {
    var St = ctx.S;
    setSpring(St, SPRING_FULL);
    if (!St.solved.blueprint) {
      ctx.say('The ticking you keep hearing slows, and slows, and the world goes gray at the edges, like a lamp being turned down. You sit down hard on the nearest thing to sit on.\nWhen the world comes back, Mrs. Dimity is behind you, rubbing your back between the shoulder blades in firm little circles: click, click, click{fx:winding}, like a watch being set. Your spine, it must be.\n@dimity: There. You came over all faint, love. You’ve been on your feet too long. There.');
      ctx.act('clue:dimity_pats');
    } else if (St.flags.pim_key) {
      ctx.say('Your knees go first. Then the edges of the world. Pim is there before you reach the floor, out of breath, the key on its ribbon already in her hand.\n@pim: I followed your ticking. It went all slow. Turn round.\nTwenty-four turns{fx:winding}, counted under her breath. The world comes back sharp and bright as a new pin.');
    } else {
      ctx.say('Your knees go first. Then the edges of the world, going gray, and the ticking, slower, and slower, and stopped.\nYou come back to yourself sitting bolt upright on the cloakroom bench, with your hands in your lap and your coat buttoned to the throat. Somebody has wound you. Your back is warm, between the shoulder blades, where a hand has been.');
      ctx.act('go:cloakroom clue:wound_unseen');
    }
    St.counts.spr_at = ROOM_IDS.indexOf(St.p.A.room) + 1;
  }
  function confess(ctx) {
    var St = ctx.S, nm = playerName(St);
    ctx.say('She looks at the strip of tape for a long time. Then she sets down her duster, and straightens, and goes on straightening, until the old cleaner’s stoop is gone and a tall old woman is sitting on the stool in front of you, with white hair, and gray eyes, and a little white scar through the left eyebrow.\n@dimity: Theodora Vane. Sixty-one, and these hands. Sit down, dear, before you fall down. You always did run a little fast.');
    ctx.say('@dimity: I began you eleven years ago, when they first started to shake. I thought: I shan’t finish my work with these. Somebody will have to finish it for me. So I made somebody. I gave you my face at twenty because it was the only face I knew well enough to build. And I gave you my memories because I had nothing else to start you with. They’re a coat, dear. You can take them off.');
    ctx.say('@dimity: Then my money ran out, and Cottle bought my debts, and put you on a plinth with a ribbon round you. When I said I’d withdraw you, he wrote my name on his paper with his own hand. So I took this job, and I dusted you every night for a month. And tonight at eleven, I wound you, and walked you off.');
    ctx.say('@dimity: I tore up the drawing so he could never build another. I hung you in the cloakroom because it’s the only room in the Palace with a lock and no window, and I meant to come back for you with a cab. And then you got up and went looking for yourself. Well. I made you curious. I should have known.');
    if (St.clues.forgery) ctx.say('@dimity: You found his paper, too. Good. That signature’s a better hand than mine has been in years.');
    if (St.flags.heist_done) ctx.say('@dimity: And Isabeau’s money. Oh, Isabeau. She always did hate a lock.');
    ctx.say('@dimity: One more thing, and then you can do as you like, which is the whole point. You’ll want a name. Not Dora. Dora was mine, and she’s spent. What will you be called?\nYou tell her: ' + nm + '.\n@dimity: ' + nm + '. ' + nm + '.\n@dimity: That’s a good name for somebody who belongs to herself.');
    ctx.act('set:named clue:theodora sfx:chime');
  }
  S.scripts = {
    rundown: [{ do: rundown }],
    confess: [{ do: confess }],
    pimwind: [{ do: function (ctx) { setSpring(ctx.S, SPRING_FULL); }, say: 'Pim fits the key between your shoulder blades and turns it, counting under her breath: twenty-four turns. You feel the spring take up, coil by coil, and the world come back into focus, sharp and bright as a new pin.\n@pim: There. Full.' }]
  };

  // ================================================================ TRIGGERS
  S.triggers = [
    // the spring: one notch for every room you walk into
    {
      id: 'spring', repeat: true,
      if: function (St) { return St.ch <= 3 && !St.flags.ended && (St.counts.spr_at || 0) !== ROOM_IDS.indexOf(St.p.A.room) + 1; },
      do: function (ctx) {
        var St = ctx.S, first = !St.counts.spr_at;
        St.counts.spr_at = ROOM_IDS.indexOf(St.p.A.room) + 1;
        if (first) return;
        var n = St.counts.spring = (St.counts.spring || 0) - 1;
        if (n === SPRING_WARN) ctx.say(St.solved.blueprint ? 'Your steps are getting heavy, and your ticking has slowed. You are running down. (You can’t wind yourself; somebody else has to.)' : 'You feel suddenly tired, heavy in the legs, as if you were walking uphill in wet skirts. That ticking you keep hearing has slowed to a crawl.');
        if (n <= 0) rundown(ctx);
      }
    },
    // the watchman sees your hands
    {
      id: 'caught', repeat: true, if: 'ch>=1 ch<=3 here:tolley !worn:w_cloakroom_gloves',
      do: function (ctx) {
        var St = ctx.S;
        ctx.say('Tolley’s lantern swings round onto your bare brass hands. For a moment neither of you moves. Then Sprocket barks{fx:bark}, and Tolley fumbles for his whistle{fx:police}, and you run: across the marble, into the cloakroom, in among the pegs, and stand very still behind the long mirror until his boots go by.\nRunning has cost you. Your ticking is slower. (Put your gloves on.)');
        ctx.act('go:cloakroom count:caught:1');
        setSpring(St, Math.max(1, (St.counts.spring || 0) - 4));
        St.counts.spr_at = ROOM_IDS.indexOf(St.p.A.room) + 1;
      }
    },
    // what Sir Ambrose means to do
    { id: 't1_plan', if: 'ch=1 in:vestibule !clue:cottle_plan', do: 'clue:cottle_plan set:cottle_gone sfx:door',
      say: 'The office door stands ajar, and Sir Ambrose’s voice comes through it, loud, the way men talk on the telephone when they don’t trust the wire.\n@cottle: Yes. Yes, I know what I said. No, it isn’t lost. It’s walking about my Palace in a coat; a child saw it go. It can’t get out. The doors are chained. Tolley will have it by five.\n@cottle: Two thousand guineas, and Ironbridge takes delivery on the steps at sunrise. Crated. And the patent with it: the old woman signed it over. What do I care whether she signed it? I have a paper that says she did.\nThe earpiece goes down with a crack. Sir Ambrose comes out pulling on his gloves, and sees you, and doesn’t see you, the way men like him don’t see young women in gray.\n@cottle: Tolley! I’m going to the club. Look at everybody’s hands: the thing has brass hands. Find it by five.\nThe great doors are unchained just long enough to let him out, and chained again behind him.' },
    { id: 't1_end', if: 'ch=1 solved:wrist pim_key clue:cottle_plan', do: 'ch:2' },
    // the two signatures, side by side
    { id: 'forgery', if: 'has:assignment has:withdrawal !clue:forgery', do: 'clue:forgery sfx:reveal',
      say: 'You lay the two papers side by side. Theodora Vane’s letter, Thursday: the letters shaking so badly they climb over one another. The patent assignment, the second of May: a fine, firm copperplate, without a tremor anywhere in it.\nThe same name. Not the same hand. She hasn’t written like that in years. Somebody wrote it for her.\nThe assignment is a forgery. And if Sir Ambrose never owned the patent of No. 47, he never had anything to sell.' },
    { id: 't2_end', if: 'ch=2 solved:engine solved:safe', do: 'ch:3' }
  ];

  // ================================================================ GOALS (the Notes tab)
  S.goals = [
    { id: 'g0_plinth', if: 'ch=0', text: 'Look at the empty plinth in the nave, north of the vestibule.', done: 'clue:plinth' },
    { id: 'g0_tolley', if: 'ch=0', text: 'Ask Tolley, the watchman, what happened.', done: 'clue:tolley_saw' },
    { id: 'g0_lift', if: 'ch=0 clue:plinth', text: 'Footprints would show from above. Take the freight elevator up to the gallery.', done: 'solved:lift' },
    { id: 'g0_look', if: 'ch=0 solved:lift', text: 'Look down at the nave from the gallery railing.', done: 'clue:footprints' },
    { id: 'g0_booth', if: 'ch=0 clue:footprints', text: 'Follow the footprints into Vane’s booth, and see what was left there.', done: 'solved:blueprint' },
    { id: 'g1_gloves', if: 'ch=1', text: 'Put your gloves back on before anybody sees your hands (*wear gloves*).', done: 'worn:w_cloakroom_gloves' },
    { id: 'g1_cottle', if: 'ch=1', text: 'Find out what Sir Ambrose means to do. His office is off the vestibule.', done: 'clue:cottle_plan' },
    { id: 'g1_wrist', if: 'ch=1', text: 'Mend the crossed wires in your left wrist.', done: 'solved:wrist' },
    { id: 'g1_pim', if: 'ch=1', text: 'Pim saw you walk. Tell her what you are.', done: 'pim_ally' },
    { id: 'g1_key', if: 'ch>=1 ch<=3 pim_ally', text: 'You can’t wind yourself. Ask Pim to keep your key.', done: 'pim_key' },
    { id: 'g2_engine', if: 'ch=2', text: 'Ask the Thinking Engine, in the Hall of Wonders, where Theodora Vane is.', done: 'solved:engine' },
    { id: 'g2_safe', if: 'ch=2', text: 'Open Sir Ambrose’s safe.', done: 'solved:safe' },
    { id: 'g2_forgery', if: 'ch>=2 ch<=3 has:assignment', text: 'Find something in Theodora Vane’s own hand to set beside her “signature.”', done: 'clue:forgery' },
    { id: 'g2_offer', if: 'ch=2', text: 'Hear what Isabeau Lark has to offer.', done: 'heist_on' },
    { id: 'g2_heist', if: 'ch>=2 ch<=3 heist_on', text: 'Bring Isabeau the lens from the strongroom, by the conduit under the boiler room.', done: 'heist_done' },
    { id: 'g2_heart', if: 'ch>=1 ch<=3', text: 'There is a tune pinned to your heart. Play it on the celesta in Vane’s booth.', done: 'solved:heart' },
    { id: 'g3_maker', if: 'ch=3', text: 'Find the woman who poured your tea.', done: 'named' },
    { id: 'g3_choose', if: 'named', text: 'Decide what you will do at sunrise.', done: 'ended' },
    { id: 'g4_end', if: 'ch=4', text: 'The Exposition is open.', done: 'ended' }
  ];

  // ================================================================ HINTS (first match wins)
  S.hints = [
    { id: 'choose', if: 'named', tiers: ['Decide what you will do at sunrise. The choice is in the banner above the story.', 'Any of the three will do. Whichever you choose, you have earned it.'] },
    { id: 'spring', if: 'count:spring<=5 ch>=1 ch<=3 !pim_key', tiers: ['You are running down. You can’t wind yourself; somebody else has to.', 'Once Pim knows what you are, give her your winding key and ask her to wind you.'] },
    { id: 'h3_maker', if: 'ch=3', tiers: ['The Engine says she poured your tea. Who has been pouring tea all night?', 'Mrs. Dimity is in Vane’s booth. Ask her about Theodora Vane.'] },
    { id: 'h2_engine', if: 'ch=2 !solved:engine', tiers: ['The Thinking Engine, in the Hall of Wonders, can tell you where any soul in the Palace is. It woke at two. Whom do you want to find?', 'Punch the card for VANE: *use engine*.'] },
    { id: 'h2_pocket', if: 'ch=2 !has:pocketbook !solved:safe', tiers: ['The safe needs a combination, and men like Sir Ambrose write things down. Did he drop anything on his way out?', 'Ask Mrs. Dimity, in the Tea Pavilion, about Sir Ambrose.'] },
    { id: 'h2_safe', if: 'ch=2 !solved:safe', tiers: ['The pocketbook says: the day, the year, the prize. The Gazette, from the stack in the vestibule, has all three.', 'The Exposition opens on the 18th of May, 1889; the prize goes to No. 47. Right 18, left 89, right 47.'] },
    { id: 'h1_gloves', if: 'ch=1 !worn:w_cloakroom_gloves', tiers: ['Tolley will be looking at everybody’s hands, and yours are brass.', 'Put your gloves back on: *wear gloves*.'] },
    { id: 'h1_cottle', if: 'ch=1 !clue:cottle_plan', tiers: ['Sir Ambrose means to do something with you. Find out what.', 'His office is east of the vestibule. Go to the vestibule and listen.'] },
    { id: 'h1_wrist', if: 'ch=1 !solved:wrist', tiers: ['Your left hand is still numb. Look at it closely, now you know what it is.', '*examine left hand*: the wires in your wrist are crossed.'] },
    { id: 'h1_pim', if: 'ch=1 !pim_ally', tiers: ['Somebody saw the Masterpiece walk, and nobody believed her. She’d believe you.', 'Find Pim under the Aerial Velocipede, in the Hall of Motion, and tell her what you are.'] },
    { id: 'h1_key', if: 'ch=1 !pim_key', tiers: ['The key that winds you goes between your shoulder blades. You can’t reach it.', 'Ask Pim about the key. She will keep it, and wind you when you run slow.'] },
    { id: 'h0_plinth', if: 'ch=0 !clue:plinth', tiers: ['Something is missing from the nave, and everybody is looking for it.', 'Go north from the vestibule into the nave, and *examine plinth*.'] },
    { id: 'h0_lift', if: 'ch=0 !solved:lift', tiers: ['The sawdust is trampled down here. Footprints would show from above, and the only way up tonight is the freight elevator in the nave.', '*use elevator*, and load the counterweight until the beam rides level.'] },
    { id: 'h0_look', if: 'ch=0 !clue:footprints', tiers: ['You are up in the gallery. Whoever took the Masterpiece left a trail through the sawdust below.', 'Look down at the nave from the railing: *examine railing*.'] },
    { id: 'h0_booth', if: 'ch=0', tiers: ['The footprints went into Vane’s booth, north of the nave. Gather up what’s on the floor there.', 'In Vane’s booth: *examine scraps*.'] },
    { id: 'any', tiers: ['Look around you, and read your goals in the Notes tab.', 'Everything you’ve learned is on the case board. Talk to people about it.'] }
  ];

  // ================================================================ TRY ANYTHING (story verbs)
  function nameOf(ctx, o) {
    if (!o) return null;
    var e = o.t === 'item' ? S.items[o.id] : o.t === 'feat' ? S.features[o.id] : o.t === 'npc' ? S.npcs[o.id] : null;
    if (!e) return null;
    return o.t === 'npc' || e.proper ? e.name : (e.article || 'the') + ' ' + e.name;
  }
  function fun(none, some) {
    return function (ctx) {
      var nm = nameOf(ctx, ctx.ev && ctx.ev.o);
      ctx.to(ctx.me, nm && some ? some.replace(/\{it\}/g, nm).replace(/\{It\}/g, nm.charAt(0).toUpperCase() + nm.slice(1)) : none);
    };
  }
  function known(none, after) {
    return function (ctx) { ctx.to(ctx.me, ctx.S.solved.blueprint ? after : none); };
  }
  var WIND = known('Wind what? You haven’t anything that wants winding. (You check your pockets, all the same.)', 'You reach round behind you. Your arm bends exactly so far, and stops, a hand’s breadth short of the place between your shoulder blades.\nWhoever made you meant you to need someone.');
  S.verbs = {
    wind: WIND,
    breathe: known('You take a long breath. It doesn’t seem to do anything. It never does, quite.', 'You make the motion of a breath, out of politeness. Nothing goes in. Nothing needs to.'),
    sleep: known('Not tonight. You don’t feel the least bit sleepy. You don’t remember ever feeling sleepy.', 'You don’t sleep. You run down. It isn’t the same thing at all.'),
    eat: fun('You’re not hungry. You realize you haven’t been hungry all night.', 'You don’t want {it}. You aren’t sure you have ever wanted anything to eat.'),
    drink: fun('You aren’t thirsty. You don’t think you have ever been thirsty.', 'Better not drink {it}.'),
    cry: known('You feel like crying, and nothing comes. Your eyes stay perfectly dry.', 'You would cry, if she had given you the means. She gave you everything else. Perhaps she thought you wouldn’t need it.'),
    think: fun('You think it over. The case board has everything you’ve learned; your goals are in the Notes tab.', 'You think about {it}. Look at it closely: *examine* it.'),
    jump: fun('You jump. You come down harder than you expected, and the floor shivers.', 'You eye {it}, and think better of jumping on it.'),
    dance: fun('You do a few steps of a waltz, alone, in the dark. You are very good at it. You don’t remember learning.', 'You dance with {it}. It doesn’t lead.'),
    sing: fun('You sing a few bars of something. It comes out perfectly in tune, which surprises you.', 'You sing to {it}. It doesn’t mind.'),
    hum: fun('You hum under your breath, and it comes out as a little air that climbs up and comes home again. You don’t know where you learned it.', 'You hum at {it}.'),
    whistle: fun('You whistle a few notes{fx:whistle}. Out in the dark, Sprocket barks{fx:bark}.', 'You whistle at {it}.'),
    shout: fun('“Hello?” you call. The glass roof takes it, and gives it back to you, a hundred times smaller.', 'You shout at {it}. The roof echoes.'),
    call: fun('“Hello?” you call. The glass roof takes it, and gives it back to you, a hundred times smaller.', 'You call to {it}.'),
    pray: fun('You close your eyes. You aren’t sure anybody is listening for your sort.', 'You close your eyes for a moment over {it}.'),
    smile: fun('You smile to yourself. It comes easily. Somebody practiced it a great deal.', 'You smile at {it}.'),
    nod: fun('You nod, to nobody.', 'You nod at {it}.'),
    wave: fun('You wave, at nothing. Somewhere up in the iron, a pigeon shifts.', 'You wave at {it}.'),
    kick: fun('You kick at the floor. Your boot rings like a bell.', 'You kick {it}. It is harder than you thought: you are harder than you thought.'),
    hit: fun('You punch the air. The air takes it.', 'You thump {it}. It dents. You stop.'),
    knock: fun('You rap your knuckles on the nearest thing. They make a small, hard, brassy sound, and you look at them.', 'You knock on {it}. Nothing answers.'),
    hug: fun('You wrap your arms round yourself. Under the coat, something keeps time.', 'You hug {it}. It has been that kind of night.'),
    kiss: fun('You blow a kiss into the dark, for luck.', 'You kiss {it}. Nobody sees. Probably.'),
    climb: fun('There’s nothing here to climb.', 'You can’t climb {it}.'),
    swim: fun('There’s nowhere to swim in the Glass Palace, unless you count under the Weather Organ.', 'You can’t swim in {it}.'),
    wake: fun('You’re awake. You are, it seems, always awake.', 'You’re awake.'),
    sit: fun('You sit down for a minute. It doesn’t rest you. Nothing does but winding.', 'You sit on {it} a moment.')
  };

  // ================================================================ OPENING
  S.onStart = { do: 'wear:w_cloakroom_coat wear:w_cloakroom_gloves body:hands:1 counts:spring:' + SPRING_FULL, say: S.chapters[0].intro };

  // ================================================================ THE CHOICE, AND THE EPILOGUES
  var EPILOGUE = {
    walk: 'At five the great doors open. Sir Ambrose climbs the plinth before ten thousand people and the Lord Mayor, and pulls the cord, and the red velvet falls on nothing at all.\nBy then you are on the omnibus to the coast, with an old woman asleep on your shoulder and a ten-year-old’s drawing of the Aerial Velocipede in your pocket. You don’t look back at the Glass Palace. You find you don’t need to. You remember it perfectly.',
    speak: 'At five the great doors open. Sir Ambrose climbs the plinth before ten thousand people and the Lord Mayor, and pulls the cord, and the red velvet falls.\nAnd the Masterpiece opens her eyes, and steps down off the plinth, and speaks.\nYou tell them your name. You tell them who made you, and how, and why, and what Sir Ambrose meant to do with you at sunrise. You tell them you are not for sale. Nobody in Brannock has ever heard a marvel say no before. The Gazette prints every word of it in a special evening edition, and the Gold Medal of the Exposition is pinned, that afternoon, to a gray wool coat.',
    butler: 'At five the great doors open. Sir Ambrose climbs the plinth before ten thousand people and the Lord Mayor, and pulls the cord with a flourish, and the red velvet falls, and seven feet of brass in a tailcoat bows to the crowd and says: {@butler}GOOD EVENING, SIR OR MADAM. MAY I TAKE YOUR COAT?\nThe laughter{fx:laugh} goes on for a full minute. The Ironbridge men leave by a side door. By the time Sir Ambrose has stopped shouting, you and Theodora Vane are on the omnibus to the coast, and Pim has the Steam Butler’s silver salver as a keepsake.'
  };
  var AFTER = {
    forgery: 'The patent assignment goes to the Patent Office at nine, with Theodora Vane’s own shaking letter beside it, and by noon the clerks have held the two signatures up to the window and stopped arguing. Sir Ambrose Cottle never owned No. 47. He had nothing to sell. The Ironbridge Consortium asks for its deposit back, through its solicitors, in language that turns Sir Ambrose’s ears red.',
    heist: 'At nine you lay Isabeau Lark’s draft on the counter of the Brannock and Counties Bank, and at ten you lay two thousand guineas on Sir Ambrose Cottle’s desk, and ask him for a receipt. He writes it, because the Ironbridge men are watching, and because he can’t think of a reason not to: Received of {name}, the sum of two thousand guineas, for one Likeness, No. 47; the purchaser and the purchased being the same person. Theodora Vane witnesses it, in a hand that shakes all over the page.',
    both: 'You don’t need Isabeau’s money in the end. You give it to Pim, for an engineering school, the first one that will take a girl; the lens goes home to Antwerp; and Sir Ambrose’s Telectroscope can see nothing farther off than his own nose.',
    neither: 'You have no paper to show and no money to pay, and for a long while after that morning there are men from Ironbridge asking questions in seaside towns. But Saltcombe is a long way from Brannock, and there are a great many young women in gray gloves in the world, and nobody ever thinks to listen to their hearts.'
  };
  var CLOSING = 'Saltcombe, in the summer: a workshop over the sea, the smell of hot solder, gulls walking on the skylight. An old woman sits by the window with her hands in her lap and tells you what to do, and you do it, with two hands that don’t shake. Every evening at six, Pim, who comes down for the holidays, winds you, and counts the turns out loud.\nYou remember being Dora, sometimes. It is like remembering a coat you wore once, a long time ago, that fit you very well. You were made to be a likeness, {name}. You turn out to be somebody else entirely: yourself.';
  S.choices = {
    if: 'named',
    title: 'Sunrise. What will you do?',
    options: [
      { id: 'walk', label: 'Walk out with Theodora', sub: 'Leave the plinth empty, and let them wonder.' },
      { id: 'speak', label: 'Stand on the plinth and speak', sub: 'Let them unveil you, and tell all Brannock you are not for sale.' },
      { id: 'butler', label: 'Put the Steam Butler under the drape', sub: 'Give Sir Ambrose the masterpiece he deserves.' }
    ],
    done: function (ctx) {
      var St = ctx.S, c = St.choice.A, nm = playerName(St), forged = !!St.clues.forgery, paid = !!St.flags.heist_done;
      ctx.act('ch:4');
      ctx.all(EPILOGUE[c] || EPILOGUE.walk);
      if (forged) ctx.all(AFTER.forgery);
      if (paid && !forged) ctx.all(AFTER.heist.replace('{name}', nm));
      if (paid && forged) ctx.all(AFTER.both);
      if (!paid && !forged) ctx.all(AFTER.neither);
      ctx.all(CLOSING.replace('{name}', nm));
      ctx.act('end');
    }
  };
  S.epilogues = EPILOGUE;

  // ================================================================ WORDING FOR THE ENGINE AND THE PAGE
  S.ui = {
    alone: 'There’s no one here to take it. Tonight, you keep your own things.',
    soloChat: 'You say it out loud. The glass roof takes it, and gives it back, smaller. There’s no one to hear it but you.',
    chooseNote: 'Choose carefully. It can’t be undone.',
    loading: 'Winding the mainspring…',
    finding: 'Opening the Glass Palace…',
    endButton: 'The Exposition record',
    told: 'The doors are open. What becomes of No. 47 is up to you.',
    stay: 'Stay in the Palace',
    endPortrait: 'dimity',
    nameA: 'Visitor'
  };

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.likeness = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
