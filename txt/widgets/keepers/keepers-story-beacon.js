/* “The Lamp Still Turning” — a mystery for one player and a scripted partner (story id 'beacon').
 *
 * Fennick Rock Light, October 1936. The player (A) is the relief keeper, rowed out at dusk ahead
 * of a gale. Amos Tregar, the principal keeper, has not been seen since morning; the lamp is still
 * turning, and the last page of the station log has been torn out. Lane B is Merryn, the young
 * assistant keeper, played by keepers-bot.js from S.bot (below). She broke her ankle on the tower
 * stair two days ago and can’t leave the service block (kitchen, wireless room, engine room), so
 * the rock and the tower are the player’s, and the machinery is hers: every two-handed job
 * (the aerial, the fog engine, the weight pit, the gully winch) is a hold with one part each.
 *
 * The truth: Superintendent Hallam of the Board of Lights has been stopping the light for two
 * minutes at ten past two on the nights he sits the middle watch — a signal to a smugglers’ boat
 * that lands brandy in the gully cave. Amos caught him at the brake on the 17th, wrote it in the
 * log, and went down the gully ladder at low water to see what had been landed. Hallam pulled the
 * ladder up behind him, hid it under Jory’s nets, tore out the page and dropped it down the
 * clockwork’s weight tube. Jory (who carries the cases ashore) and Miss Rook (who was at the gully
 * head where she shouldn’t have been) both lie, for their own reasons.
 *
 * Story-data workarounds (no engine changes):
 *  - Merryn tells what she knows by chatting: a bot chat event may carry a `clue` field, and the
 *    trigger 'merryn_says' adds that clue (as B) when the event is played.
 *  - Merryn’s movement is one function (wantRoom) and one repeat rule per room she can be in, so
 *    she never oscillates and a stale move is dropped by Bot.ok.
 *  - Watching, peeking and asking use function conditions (St.p.X.watching, St.p.X.peek).
 *  - The aerial and the weight pit are remote holds (each part in a different room).
 * UMD: window.__KeepersStories.beacon in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'beacon', v: 1, players: 1,
    title: 'The Lamp Still Turning',
    kicker: 'A gale, a lighthouse, and a keeper gone missing',
    blurb: 'Fennick Rock, October 1936. You’re the relief keeper, rowed out at dusk ahead of a gale — and the principal keeper is gone, the lamp still turning, the last page of the log torn out. Merryn, the assistant keeper, can’t climb on her broken ankle: the rock is yours, the machinery is hers.',
    start: { A: 'landing', B: 'kitchen' },
    startItems: { A: ['telegram'], B: ['logbook', 'pliers', 'morse_card', 'tide_table', 'flask'] },
    selfWatch: false,
    sendText: 'You clip {item} into the canvas bag on the message line — the rope on pulleys that runs from the gallery to the kitchen window — and give the bell cord a tug. It goes rattling off toward {them}.',
    recvText: '{item} comes rattling along the message line in its canvas bag, and the little bell rings — sent by {me}.',
    watchText: 'You settle where you can see {npc}’s face and hands, and say nothing at all.',
    waitText: 'You wait. The wind leans on the tower and the tower leans back. Somewhere below, the clockwork ticks on.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words: *look* (*l*), *examine* (*x*) something, *take*, *drop*, *open*, *read*, *inventory* (*i*), directions (*north* or *n*, *up*, *down*, *out*…), *go to* a place, *talk to* someone, *ask* someone *about* something, *show* a thing *to* someone, *give* a thing *to Merryn*, *send* a thing along the message line, *watch* someone while Merryn asks the questions, *wind*, *turn*, *hold*, *wait*, *listen*, *smell*, and *hint* when you’re stuck. Start a line with a quote mark (*“hello*) to talk to Merryn. Two-handed jobs need you both: do your half, and she’ll do hers.'
  };

  S.areas = { rock: 'The Rock', service: 'The Service Block', tower: 'The Tower' };

  S.chapters = [
    { title: 'The Relief', sub: 'Fennick Rock, at dusk', music: 'cold', time: 'dusk', date: '1936-10-17', clock: '17:40', until: '18:55' },
    { title: 'First Watch', sub: 'The wind getting up', music: 'night', time: 'night', date: '1936-10-17', clock: '19:05', until: '22:40',
      intro: 'The sun goes down into a sky the color of a bruise, and the wind comes round into the southwest and starts to mean it. The first long sea breaks white over the landing. In the kitchen, Merryn has the wireless headphones round her neck and a face like thunder.\nThe aerial’s down, she says — the lead has parted up on the gallery. Nobody on the mainland knows Amos is missing. Nobody on the rock seems in a hurry to tell them.' },
    { title: 'The Gale', sub: 'Midnight, and the sea coming over', music: 'tension', time: 'night', date: '1936-10-17', clock: '23:00', until: '02:50',
      intro: 'By eleven it is a full gale. The sea comes green over the landing and white over the gully head, and the whole tower hums like a struck glass. Rain and spray drive past the windows so thick you can’t see Saltby’s lights at all — thick weather, by the Board’s rules, and that means the fog signal.\nJory has given up on his boathouse and come in to the kitchen fire, dripping. Up on the gallery, Miss Rook is still counting birds, roped to the rail.' },
    { title: 'The Torn Page', sub: 'The small hours', music: 'mystery', time: 'night', date: '1936-10-18', clock: '03:00', until: '06:40',
      intro: 'The light is turning again, and the fog signal groans on every two minutes. But two minutes of dark at ten past two is three times now — the 3rd, the 9th and tonight — and each time the Superintendent was on the watch.\nHallam has come down to the kitchen to dry his coat at the range. Miss Rook has gone to her camp bed in the bunk room, gray with cold. And somewhere on this rock is the page Amos wrote, and somebody tore out.' },
    { title: 'Low Water', sub: 'Dawn, the gale blowing itself out', music: 'intrigue', time: 'dawn', date: '1936-10-18', clock: '06:50', until: '08:40',
      intro: 'The gale goes over to the northwest and blows itself out in an hour. Gray light comes up over a sea still heaving but no longer breaking, and the tide is going down fast. Low water is at 7.54. At the gully head the rock comes up out of the foam, black and streaming — and the iron stanchions where the gully ladder should hang are bare.\nIf Amos went down into that cave at seven yesterday morning, he has been there ever since.' },
    { title: 'Epilogue', sub: '', music: 'epilogue', time: 'day', date: '1936-10-18', clock: '09:00' }
  ];
  S.clock = { step: 2 };
  S.calendar = [
    { date: '1936-10-03', label: 'The light stops for two minutes at 2.10 a.m. (Amos’s notebook)', if: 'clue:amos_notes' },
    { date: '1936-10-09', label: 'The light stops again at 2.10 a.m. A run of brandy is landed in the gully cave', if: 'clue:jory_cases' },
    { date: '1936-10-14', label: 'Superintendent Hallam comes out for the quarterly inspection', if: 'visits' },
    { date: '1936-10-15', label: 'Merryn breaks her ankle on the tower stair' },
    { date: '1936-10-17', label: 'Amos goes down the gully at low water, 7.02 a.m. — and isn’t seen again', if: 'clue:page_text' },
    { date: '1936-10-17', label: 'The relief keeper comes out with Jory at dusk' },
    { date: '1936-10-18', label: 'The light stops at 2.10 a.m., in the gale', if: 'dark2' }
  ];

  // ================================================================ ROOMS
  var NOEXIT = [{ say: 'There’s no way on in that direction — not without wings. (The ways out are listed at the end of a *look*.)' }];
  var MERRYN_STAYS = [{ say: 'Not on this ankle. The yard, the stair and the rock are the relief keeper’s tonight.' }];
  S.rooms = {
    landing: {
      name: 'The Landing', short: 'Landing', area: 'rock', pos: [3, 6], amb: 'wind', surface: 'stone',
      nouns: 'landing, landing stage, stage, quay',
      desc: [
        { if: 'gale', say: 'Green water is coming clean over the landing stage, every seventh sea, and pouring off it in sheets. Hang on to the crane and go back up while you can.' },
        { if: 'ch>=4', say: 'The landing in the gray dawn: weed-hung steps, the hand crane, and the swell still lifting and dropping six feet at a time. Jory’s launch, the Gannet, is back in the water below, her engine ticking over. The path climbs north to the yard; the boathouse is west.' },
        { say: 'Granite steps climb out of the swell to a narrow stage with a hand crane at the top. Below, Jory’s launch, the Gannet, rises and falls six feet at a time against her fenders. Above you the tower goes up and up, and at the top of it the light has just come on — turning, turning. The path climbs north to the yard; the boathouse is west.' }
      ],
      exits: { n: 'yard', w: { to: 'boathouse', if: '!gale', fail: 'The sea is coming over the stage between you and the boathouse door. Not now.' } },
      noexit: [{ say: 'That way is the sea, and the sea is welcome to it.' }],
      listen: [{ if: 'gale', say: 'The sea, roaring up the steps and falling back.' }, { say: 'The swell sucking at the steps; the Gannet’s fenders squeaking; gulls going over, complaining.' }],
      smell: 'Weed, salt, and Jory’s engine oil.'
    },
    boathouse: {
      name: 'The Boathouse', short: 'Boathouse', area: 'rock', pos: [1.5, 6], amb: 'wind', surface: 'wood',
      nouns: 'boathouse, boat house, shed, slip',
      desc: [
        { if: 'ch>=4', say: 'The boathouse, its doors open on a bright cold morning: the empty slip where the Gannet lay all night, oars on the rafters, and Jory’s nets heaped in the corner — a tall, sodden heap, taller than nets ought to be.' },
        { if: 'ch>=1', say: 'A long stone shed over a slip, its doors barred against the weather. Jory has hauled the Gannet up out of the sea and chocked her on the slip, and she fills the place. Oars on the rafters; and in the corner, Jory’s nets, heaped high and sodden.' },
        { say: 'A long stone shed over a slip, smelling of tar and wet rope. Oars on the rafters, a boathook, fenders; and in the corner, a heap of Jory’s nets, high and sodden. The landing is east.' }
      ],
      exits: { e: 'landing' },
      noexit: NOEXIT,
      listen: 'The sea working at the bottom of the slip, and the doors creaking on their bar.',
      smell: 'Tar, wet rope, and fish — a great deal of fish.'
    },
    yard: {
      name: 'The Yard', short: 'Yard', area: 'rock', pos: [3, 4.6], amb: 'wind', surface: 'stone',
      nouns: 'yard, walled yard, courtyard',
      desc: [
        { if: 'gale', say: 'The walled yard between the tower and the service block, ankle deep in spray. The flagstaff halyards are screaming. The tower door is north and the kitchen door west. East, the path to the gully head is under white water; south, the landing is no better.' },
        { say: 'A walled yard of granite flags between the tower and the low whitewashed service block: a rain tank, the coal house, the flagstaff with its halyards slapping. The tower door is north; the kitchen door is west. A path runs east along the rock to the gully head, and the steps go down south to the landing.' }
      ],
      exits: {
        n: 'stair', w: 'kitchen',
        e: { to: 'ledges', if: '!gale', fail: 'The path to the gully head is under white water. You’d be off the rock in a moment.' },
        s: { to: 'landing', if: '!gale', fail: 'Green water is coming over the landing. The steps down are a waterfall.' }
      },
      noexit: NOEXIT,
      listen: [{ if: 'fog_on', say: 'The wind — and every two minutes the fog signal, a long groan that you feel in your back teeth.' }, { say: 'The wind, and the flagstaff halyards slapping the pole.' }],
      smell: 'Salt, coal, and the paraffin smoke from the lamp room, blown down.'
    },
    ledges: {
      name: 'The Gully Head', short: 'Gully Head', area: 'rock', pos: [4.6, 4.6], amb: 'wind', surface: 'grass',
      nouns: 'gully head, gully, ledges, head',
      desc: [
        { if: 'ladder_rigged', say: 'The gully head at low water, the rope ladder hanging from its stanchions again and down the gully wall to the weed-slick floor, where the black mouth of the cave opens. The crab’s wire hangs beside it. The path back to the yard is west.' },
        { if: 'ch>=4', say: 'The gully head at dawn, streaming. The tide has gone right down: the gully floor is bare, weed-slick and gleaming, thirty feet below, and at its foot a black cave mouth opens into the rock. The two iron stanchions where the ladder should hang are bare. Beside them squats the old stores crab, its wire coiled on the drum. The path back to the yard is west.' },
        { say: 'Here the rock splits. A gully runs down into it, sheer-sided and black, where the sea comes thundering in at high water and drains away at low. Two iron stanchions are leaded into the lip, where the gully ladder hangs — or ought to; they’re bare. Beside them squats the old stores crab, a little air-driven winch, its wire coiled on the drum. Thrift grows in every crack. The path back to the yard is west.' }
      ],
      items: ['pipe', 'button', 'specimen_tag'],
      exits: { w: 'yard', d: { to: 'cave', if: 'ladder_rigged has:hand_lamp', fail: [
        { if: '!ladder_rigged', say: 'The gully wall drops sheer, thirty feet to the rock below. Not without the ladder.' },
        { say: 'You get a foot on the ladder and look down into the cave mouth: black as the inside of a boot. You’ll want a lamp.' }
      ] } },
      noexit: NOEXIT,
      listen: [{ if: 'ch>=4', say: 'Water dripping in the gully, and from somewhere deep in the rock — you hold your breath — a sound that might be a voice.' }, { say: 'The sea in the gully, booming in the cave at the bottom like a great drum.' }],
      smell: 'Thrift, salt, and the cold breath of the cave.'
    },
    cave: {
      name: 'The Gully Cave', short: 'Cave', area: 'rock', pos: [4.6, 6], amb: 'tunnel', surface: 'stone',
      nouns: 'cave, gully cave, inner shelf',
      desc: [
        { if: 'amos_safe', say: 'The cave, empty now but for the brandy cases on the inner shelf and the water dripping. The ladder goes up to the gully head.' },
        { say: 'Your lamp throws long shadows up a cave like a church, its walls hung with weed to twice your height — the high-water mark. At the back, above it, a dry inner shelf of rock; on it, six wooden cases, stacked and roped. And beside them, wrapped in his own coat, a man.\nThe ladder goes back up to the gully head.' }
      ],
      exits: { u: 'ledges' },
      noexit: [{ say: 'The cave goes back into the rock, and narrows, and ends.' }],
      listen: 'Drip, drip, drip — and the sea, far off now, sucking at the gully mouth.',
      smell: 'Weed, cold stone, and — faintly — brandy.'
    },
    kitchen: {
      name: 'The Kitchen', short: 'Kitchen', area: 'service', pos: [1.6, 4.6], amb: 'room', surface: 'stone',
      nouns: 'kitchen, galley, mess room',
      desc: [
        { if: 'finale', say: 'The kitchen, crowded: Amos in the chair by the oven in three blankets, Merryn with her ankle up, Jory by the door, Miss Rook by the window, and the Superintendent at the end of the table with his hands in his lap. On the slate, the night in chalk, in order.' },
        { say: 'The warm heart of the station: a black range roaring, a scrubbed table, a dresser of thick white cups, oilskins steaming on the airer, and a slate by the door with the watches chalked on it. Soot, the station cat, owns the chair nearest the oven. The wireless room is north, the engine room west, and the yard door east.' }
      ],
      exits: { n: 'wireless', w: 'engine', e: { to: 'yard', if: 'isA', fail: MERRYN_STAYS } },
      noexit: NOEXIT,
      listen: [{ if: 'fog_on', say: 'The kettle, the range, and the fog signal groaning every two minutes through the wall.' }, { say: 'The kettle on the range, the clock on the dresser, and the cat purring like a small engine.' }],
      smell: 'Coal smoke, strong tea, wet wool, and fried bread.'
    },
    wireless: {
      name: 'The Wireless Room', short: 'Wireless', area: 'service', pos: [1.6, 3.4], amb: 'static', surface: 'wood',
      nouns: 'wireless room, radio room, wireless, office',
      desc: 'A cupboard of a room, all valves and dials: the station’s wireless set on a deal table, a Morse key, headphones, [[worn_chair|a chair worn to the shape of whoever sits in it, ]]and on the wall the Board’s notices in their frames. A narrow passage runs east to the foot of the tower; the kitchen is south.',
      exits: { s: 'kitchen', e: { to: 'stair', if: 'isA', fail: [{ say: 'The passage ends at the stair foot, and the stair goes straight up. Not on this ankle.' }] } },
      noexit: NOEXIT,
      listen: [{ if: 'radio_on', say: 'Static, and under it the far-off voices of the Saltby lifeboat house.' }, { say: 'The set hissing to itself. Without its aerial it hears nothing but its own valves.' }],
      smell: 'Warm valves, dust, and the ghost of Amos’s pipe.'
    },
    engine: {
      name: 'The Engine Room', short: 'Engine Room', area: 'service', pos: [0.4, 4.6], amb: 'engine', surface: 'stone',
      nouns: 'engine room, engine house, fog house',
      desc: [
        { if: 'fog_on', say: 'Both engines are thumping away, painted green and sweating oil, and the air receivers are hot to the touch. Every two minutes the whole room shudders as the fog signal blows. In the east wall, low down, the iron hatch of the weight pit. Merryn’s toolbox is open on the bench. The kitchen is east.' },
        { say: 'Two squat oil engines, painted green, drive the compressors that feed the fog signal, and two tall air receivers stand behind them like iron sentries. One of the engines wears a starting handle, and a small brass lever on its head. In the east wall, low down, a little iron hatch opens on the bottom of the tower’s weight tube. Merryn’s toolbox is open on the bench. The kitchen is east.' }
      ],
      exits: { e: 'kitchen' },
      noexit: NOEXIT,
      listen: [{ if: 'fog_on', say: 'Thump, thump, thump — and the great groan of the fog signal, every two minutes.' }, { say: 'The engines ticking as they cool, and the wind in the air intake.' }],
      smell: 'Hot oil, paraffin, and cold iron.'
    },
    stair: {
      name: 'The Stair Foot', short: 'Stair Foot', area: 'tower', pos: [3, 3.4], amb: 'tower', surface: 'stone',
      nouns: 'stair foot, stair, oil store, tower, tower door, foot',
      desc: 'The base of the tower: a round stone room cold as a well, with oil tanks along the curve of the wall and the iron stair corkscrewing up into the dark. [[hand_lamp|Hooks by the door hold the station’s hand gear.|Hooks by the door are for the station’s hand gear.]] The yard door is south; a passage runs west to the wireless room; the stair goes up.',
      exits: { s: 'yard', w: 'wireless', u: 'bunkroom' },
      items: ['hand_lamp', 'lifeline'],
      noexit: NOEXIT,
      listen: 'The wind, a long way up, and the clockwork ticking down the middle of the tower.',
      smell: 'Paraffin, and stone that has never once been warm.'
    },
    bunkroom: {
      name: 'The Bunk Room', short: 'Bunk Room', area: 'tower', pos: [3, 2.4], amb: 'tower', surface: 'wood',
      nouns: 'bunk room, bunkroom, bedroom, bunks',
      desc: 'Bunks built into the curve of the tower wall, each behind its curtain, like drawers in a round cupboard. Under the lowest is a sea chest. A camp bed and a canvas bag belong to Miss Rook. A small round window looks out at the weather. The stair goes on up, and down.',
      exits: { u: 'watchroom', d: 'stair' },
      noexit: NOEXIT,
      listen: 'The weight-wire whispering down its tube in the middle of the stair.',
      smell: 'Damp blankets and pipe tobacco.'
    },
    watchroom: {
      name: 'The Watch Room', short: 'Watch Room', area: 'tower', pos: [3, 1.4], amb: 'tower', surface: 'wood',
      nouns: 'watch room, watchroom, service room',
      desc: [
        { if: 'dark2 !light_again', say: 'The watch room, and the clockwork in the middle of the floor is silent. Not ticking. The weight-wire hangs still in its tube.' },
        { say: 'Where the keeper on watch sits through the night: a desk, a stool, a barometer, the visitors’ book, and in the middle of the floor the brass clockwork that turns the lens above, ticking like a heart, its weight-wire running down through the floor into a tube. The lamp room is up; the bunk room down.' }
      ],
      exits: { u: 'lantern', d: 'bunkroom' },
      noexit: NOEXIT,
      listen: [{ if: 'dark2 !light_again', say: 'Nothing. The clockwork has stopped.' }, { say: 'Tick — tick — tick: the clockwork, steady as a heart.' }],
      smell: 'Brass polish, paraffin, and the Superintendent’s cigars.'
    },
    lantern: {
      name: 'The Lamp Room', short: 'Lamp Room', area: 'tower', pos: [3, 0.4], amb: 'wind', surface: 'stone',
      nouns: 'lamp room, lantern, lens room, top',
      desc: [
        { if: 'dark2 !light_again', say: 'The lens has stopped. Its great glass beehive stands still, and the light pours out of one side of it in a single steady bar instead of sweeping round — and from the sea, a light that doesn’t turn is no light at all. The burner roars on regardless.' },
        { say: 'The top of the tower, all glass and brass. The great lens turns on its bed of mercury, slow and silent, a beehive of prisms taller than you, throwing the light out across the sea in long white bars. The burner roars softly at its heart. A low door opens onto the gallery; the stair goes down.' }
      ],
      exits: { d: 'watchroom', out: { to: 'gallery', if: '!gale|has:lifeline', fail: 'The wind gets the gallery door and nearly takes your arm off with it. Not without a safety line clipped to the rail — there’s one on the hooks at the stair foot.' } },
      noexit: NOEXIT,
      listen: [{ if: 'gale', say: 'The gale, screaming round the glass, and the burner roaring back.' }, { say: 'The soft roar of the burner, and the wind against the glass.' }],
      smell: 'Hot brass and paraffin.'
    },
    gallery: {
      name: 'The Gallery', short: 'Gallery', area: 'tower', pos: [4.3, 0.4], amb: 'wind', surface: 'stone',
      nouns: 'gallery, balcony, rail',
      desc: [
        { if: 'gale ch=2', say: 'The gallery in a full gale: you clip your line to the rail and hang on. The light goes over your head in long white bars, and through them the spray flies like snow. Miss Rook is here, roped to the rail, telescope and notebook, counting the birds that come out of the dark to the light. The aerial bracket is by your hand. The door back in is behind you.' },
        { if: 'gale', say: 'The gallery, the gale easing a little: you clip your line to the rail and hang on. The light goes over your head in long white bars. Miss Rook’s telescope is still lashed to the rail, but she has gone below. The door back in is behind you.' },
        { say: 'An iron balcony running round the outside of the lantern, a hundred feet over the sea, with a rail at waist height and the wind trying to peel you off it. The light goes over your head in long white bars. The wireless aerial runs from a bracket here down to the service block — or did. Miss Rook has a telescope lashed to the rail. The door back in is behind you.' }
      ],
      exits: { in: 'lantern' },
      noexit: [{ say: 'Over the rail is a hundred feet of air and then the sea. No.' }],
      listen: 'The wind, and in the dark around the light, the thin calls of birds — hundreds of them.',
      smell: 'Salt, rain, and hot paraffin from the vents above your head.'
    }
  };

  // ================================================================ ITEMS
  var TELEGRAM_TEXT = 'A buff telegraph form, damp at the corners:\nBOARD OF LIGHTS SALTBY 16 OCT 1936. TO PRINCIPAL KEEPER TREGAR FENNICK ROCK. RELIEF KEEPER {A} TO JOIN BY SUPPLY LAUNCH SATURDAY 17TH DUSK WEATHER PERMITTING. SUPERINTENDENT HALLAM TO RETURN ASHORE SAME LAUNCH ON COMPLETION OF INSPECTION. BOARD.';
  var LOG_TEXT = 'The station log of Fennick Rock, in Amos Tregar’s square hand: the wind and the barometer at every watch, the hours of lighting, ships seen. The last entry is the first watch of the 16th: “Wind SW 5, rising. Bar. 29.62, falling. Light exhibited 5.12 p.m.” After it comes a ragged stub, close to the spine, where the next leaf has been torn out — in a hurry, by the look of it. The page after is blank.';
  var NOTEBOOK_RAW = 'Amos’s little black pocketbook, the pages filled with shorthand, close and neat — not one word of it you can read. Merryn could: Amos taught her, for the wireless.';
  var NOTEBOOK_READ = 'Amos’s pocketbook. In the margins, in Merryn’s pencil, the shorthand comes out in plain words:\n“3rd Oct. Light stopped 2.10 a.m., two minutes. Supt. H. on the middle watch. Says the weight jammed.\n9th. Same again. 2.10, two minutes, H. on watch. Went up after: the brake was ON. A weight doesn’t jam with the brake on.\nWho is it for?\nNot a word to the Board till I know. The Board is H.”';
  var TIDE_TEXT = 'Fennick Rock tides for October, in Amos’s hand, ruled in red ink:\nSat. 17th — low water 7.02 a.m. · high water 1.15 p.m. · low water 7.28 p.m.\nSun. 18th — high water 1.40 a.m. · low water 7.54 a.m. · high water 2.06 p.m.\nUnderneath, in capitals: GULLY CAVE DRY ONLY TWO HOURS EITHER SIDE OF LOW WATER. INNER SHELF ABOVE ALL TIDES.';
  var MORSE_TEXT = 'A card from the wireless room, the Morse code in Merryn’s round hand:\nA ·−   B −···   C −·−·   D −··   E ·   F ··−·   G −−·   H ····   I ··   J ·−−−   K −·−   L ·−··   M −−\nN −·   O −−−   P ·−−·   Q −−·−   R ·−·   S ···   T −   U ··−   V ···−   W ·−−   X −··−   Y −·−−   Z −−··';
  var FLASH_TEXT = 'A page torn from Miss Rook’s field notebook. Down one side, her tally of birds at the light — redwings 214, song thrushes 61, one woodcock. Across the bottom, in pencil gone wild with the wind: “2.11 a.m. Lamp at sea, SW, flashing while our light stopped:” and a row of marks:\n−·−·  ·−  ···−  ·      −·−·  ·−··  ·  ·−  ·−·';
  var PAGE_TEXT = 'The torn leaf of the station log, pieced together, in Amos’s square hand:\n“17th. 2.10 a.m. Light stopped, two minutes. Woke and went up. Supt. H. at the clockwork with his hand on the brake. Says the weight jammed. So he said on the 3rd and the 9th. Brake was on. I do not believe him, and I have written it here.\n7.0 a.m. Wind SW 6. Bar. 29.48. Low water 7.02. Going down the gully cave to see what has been landed there. — A. Tregar.”';

  S.items = {
    telegram: {
      name: 'Board telegram', nouns: 'telegram, board telegram, telegraph form, form, orders', art: 'boardwire',
      desc: TELEGRAM_TEXT
    },
    logbook: {
      name: 'station log', nouns: 'log, logbook, log book, station log, last page, stub', art: 'stationlog',
      keep: { say: 'Merryn hugs the log to her chest. “The log doesn’t leave the keeper’s hand. Till Amos is back, that’s mine.”' },
      desc: { do: 'clue:torn_log', say: LOG_TEXT }
    },
    pliers: {
      name: 'pliers', article: 'some', nouns: 'pliers, cutting pliers, wire cutters', art: 'pliers',
      desc: 'Merryn’s side-cutting pliers, from her toolbox, with MERRYN scratched on one handle in case anybody forgot.'
    },
    lifeline: {
      name: 'safety line', nouns: 'safety line, line, lifeline, belt, safety belt, harness', art: 'safetyline',
      desc: 'A broad canvas belt with a brass clip, and twenty feet of tarred line: what a keeper wears on the gallery in a gale, clipped to the rail.'
    },
    hand_lamp: {
      name: 'hurricane lamp', nouns: 'hurricane lamp, hand lamp, storm lamp, lamp', art: 'hurricane',
      desc: 'A hurricane lamp, full of paraffin, its glass smoked brown on one side. It would light a cave.'
    },
    amos_notebook: {
      name: 'pocketbook', nouns: 'pocketbook, pocket book, notebook, shorthand, black book, little book, amos book', art: 'pocketbook',
      desc: [{ if: 'clue:amos_notes', say: NOTEBOOK_READ }, { say: NOTEBOOK_RAW }]
    },
    wedphoto: {
      name: 'wedding photograph', nouns: 'photograph, photo, wedding photograph, wedding photo, picture', art: 'weddingphoto',
      desc: 'A young man in a borrowed collar, scowling at the camera, and a young woman in a hat with a feather, laughing at him, outside a chapel. On the back: “A. & D. — 6th April 1911.”'
    },
    pipe: {
      name: 'briar pipe', nouns: 'pipe, briar, briar pipe, amos pipe', art: 'briar', clue: 'amos_pipe', clueOnLook: true,
      desc: 'A short briar pipe, the bowl charred on one side and the stem chewed flat — a keeper’s pipe. It was lying in the thrift by the ladder stanchions, cold, half full of tobacco that has been rained on.'
    },
    button: {
      name: 'horn button', nouns: 'button, horn button, thread', art: 'hornbutton',
      desc: { do: 'set:x_button', say: 'A flat horn button with a twist of black thread still through it, torn off and caught on a bolt of the ladder stanchion. Not from a keeper’s smock — those have brass buttons, with the Board’s crest. From a long coat, by the size of it.' }
    },
    specimen_tag: {
      name: 'paper tag', nouns: 'tag, paper tag, label, specimen tag, card tag', art: 'specimentag',
      desc: { do: 'set:x_tag', say: 'A little card tag on a loop of thread, the kind a collector ties to a bird’s leg. In a neat, tiny hand: “Leach’s petrel, female. Found, gully head, Fennick Rock. 17.x.36, 7.10 a.m. — E.R.” The thread is snapped.' }
    },
    flash_notes: {
      name: 'page of flash notes', nouns: 'flash notes, flashes, page of notes, notes page, dots, dashes, rook page, field notes', art: 'birdnotes',
      desc: [{ if: 'solved:flashes', say: FLASH_TEXT + '\nUnder it, in pencil, the reading: CAVE CLEAR.' }, { do: 'puzzle:flashes pset:read_flashes', say: FLASH_TEXT }]
    },
    morse_card: {
      name: 'Morse card', nouns: 'morse card, code card, morse code, morse table, card', art: 'morsecard',
      keep: { say: 'Merryn shakes her head. “That card lives by the set. I’ll hold it up for you.”' },
      desc: MORSE_TEXT
    },
    page_scraps: {
      name: 'torn scraps', article: 'some', nouns: 'scraps, torn scraps, scraps of paper, pieces, fragments, torn paper', art: 'logscraps',
      desc: [{ if: 'solved:page', say: 'Nothing left of the scraps but crumbs.' }, { do: 'puzzle:page', say: 'A fistful of paper torn small and greasy from the weight pit: ruled lines, red margins, and Amos’s square hand. The missing page of the log — in pieces.' }]
    },
    torn_page: {
      name: 'torn log page', nouns: 'log page, torn page, torn log page, leaf, page', art: 'logleaf', clue: 'page_text',
      desc: PAGE_TEXT
    },
    tide_table: {
      name: 'tide table', nouns: 'tide table, tides, tide card, tide tables', art: 'tidecard',
      keep: { say: 'Merryn shakes her head. “That stays with the set. I’ll hold it up.”' },
      desc: { do: 'clue:tides bnote:tides', say: TIDE_TEXT }
    },
    rope_ladder: {
      name: 'rope ladder', nouns: 'ladder, rope ladder, gully ladder', art: 'ropeladder',
      desc: 'The gully ladder: thirty feet of tarred rope and oak rungs, with an iron hook at the top of each side to drop over the stanchions. Coiled tight, and still wet.',
      verbs: { use: [{ do: 'run:rig' }], hang: [{ do: 'run:rig' }], put: [{ do: 'run:rig' }], rig: [{ do: 'run:rig' }], lower: [{ do: 'run:rig' }] }
    },
    flask: {
      name: 'flask of tea', nouns: 'flask, tea, flask of tea, thermos', art: 'teaflask',
      desc: 'A tin flask of tea, so sweet the spoon would stand up in it. Merryn’s idea of first aid.',
      verbs: { drink: { say: 'You’d better not. That’s Amos’s.' } }
    }
  };

  // ================================================================ FEATURES
  function stay(text) { return [{ say: text }]; }
  var NETS = [
    { if: 'clue:ladder_found', say: 'Nothing else in there but corks, weed and the smell.' },
    { if: 'ch<4 here:jory', say: '@jory: Leave my gear be, Keeper. It’s nets. Nothing but nets.' },
    { if: 'ch<4', say: 'You poke at the heap: wet twine, cork floats, lead weights, and a smell that will be on your hands till Christmas. Nothing a keeper needs.' },
    { do: 'give:rope_ladder clue:ladder_found sfx:pickup', say: 'You drag the nets aside, armful by stinking armful — and there, coiled tight under the bottom of the heap where nobody would look till the herring came in, is the gully ladder: thirty feet of tarred rope and oak rungs, still wet from yesterday. You sling it over your shoulder.' }
  ];
  var RIG_STANCH = [{ if: 'has:rope_ladder', do: 'run:rig' }, { if: 'ladder_rigged', say: 'The ladder hangs from them, down into the gully.' }, { say: 'The stanchions are bare. The ladder that belongs on them is missing.' }];
  var CRAB = [
    { if: 'amos_safe', say: 'The crab has done its work. Leave it be.' },
    { if: '!amos_slung', say: 'There’s nothing on the hook. The crab hauls stores up out of the gully — or anything else you hang on it. It runs on air from the engine room.' },
    { if: 'isA', do: 'hold:winch:lever' }
  ];
  var SLATE_NEEDS = [
    ['page_text', 'Amos going down the gully (the torn log page)'],
    ['rook_saw', 'who took the ladder up (Miss Rook)'],
    ['hallam_boat', 'what the Superintendent told Merryn at nine'],
    ['beck_noboat', 'whether any boat left Saltby (Coxswain Beck, on the wireless)'],
    ['tides', 'the tides (Merryn’s tide table)'],
    ['jory_cases', 'Jory’s evening']
  ];
  function slate(ctx) {
    var St = ctx.S;
    if (St.solved.morning) { ctx.to(ctx.me, 'The slate, covered in chalk: the night, in order, from ten past two to ten past two.'); return; }
    if (St.ch < 4) { ctx.to(ctx.me, 'The watch slate, in Amos’s chalk capitals: FIRST — AMOS. MIDDLE — SUPT. MORNING — AMOS. And under it, in a different hand: MERRYN — OFF DUTY (ANKLE). Somebody has drawn a cat.'); return; }
    var miss = SLATE_NEEDS.filter(function (n) { return !St.clues[n[0]]; }).map(function (n) { return n[1]; });
    if (miss.length) { ctx.act('count:slate_tries'); ctx.to(ctx.me, 'Merryn has wiped the slate and chalked a column of times down one side: 2.10 · 7.02 · 7.15 · 9.00 · 1.15 · 6.00 · 7.20 · 2.10. You can’t fill it in yet. Still missing: ' + miss.join('; ') + '.'); return; }
    ctx.act('puzzle:morning');
    ctx.to(ctx.me, 'Merryn’s column of times down the slate, and room beside each one for what happened. Put the night in order.');
  }
  function chestCode(ctx) {
    var x = String((ctx.ev && ctx.ev.x) || '').replace(/[^0-9]/g, '');
    if (ctx.S.solved.chest) { ctx.say(CHEST_OPEN); return; }
    if (x === '0406') { ctx.act('solve:chest'); return; }
    if (x) { ctx.act('count:chest_tries set:chest_tried'); ctx.to(ctx.me, 'You turn the wheels to ' + x.split('').join('-') + '. The lock doesn’t give.'); return; }
    ctx.say(CHEST_OPEN);
  }
  var CHEST_OPEN = [
    { if: 'solved:chest', say: 'The chest stands open: Amos’s good shore suit, folded, and a smell of camphor.' },
    { do: 'puzzle:chest count:chest_tries set:chest_tried', say: 'A brass lock with four number wheels. You’ll need Amos’s number.' }
  ];
  var WIND = [
    { if: 'scraps_out|ch<3', do: 'pset:wound sfx:clock', say: 'You give the handle its forty turns. The weight climbs its tube, and the clockwork ticks on, satisfied.' },
    { if: 'isA', do: 'hold:weight:wind' }
  ];
  var AERIAL = [
    { if: 'radio_on', say: 'The join is lashed to the bracket and holding. Merryn has Saltby on the air.' },
    { if: '!has:pliers', say: 'The broken ends are copper as thick as a pencil lead. You’ll want pliers to strip and twist them — and Merryn has the toolbox.' },
    { if: 'isA', do: 'hold:aerial:lead' }
  ];
  var WSET = [
    { if: 'radio_on', say: 'The set is on the air. Coxswain Beck and Dilys Tregar are both at the lifeboat house in Saltby: *talk to Beck*, or *talk to Dilys*.' },
    { if: 'isA', say: 'You put on the headphones: a hiss like a kettle, and nothing behind it. The aerial lead has parted up on the gallery. Someone has to join it up there while the set is tuned down here.' },
    { do: 'hold:aerial:set' }
  ];
  var CRANK = [
    { if: 'fog_on', say: 'Both engines are running sweetly. Leave them be.' },
    { if: 'ch<2', say: 'The fog signal is for thick weather, by the Board’s rules — and so far tonight you can see the Saltby lights. Leave the engines be.' },
    { if: 'isB', say: 'On one leg? Not a chance. You’ll hold the lever.' },
    { do: 'hold:engine:crank' }
  ];
  var LEVER = [
    { if: 'fog_on', say: 'The engine’s running; the lever has dropped home.' },
    { if: 'isA together', say: 'You reach for the brass lever, and Merryn raps your knuckles with a spanner. “That’s mine. You swing the handle.”' },
    { if: 'isA', say: 'The lever holds the valves open while someone swings the starting handle: two jobs, two pairs of hands. Leave the lever to Merryn, who knows this engine, and take the handle yourself.' },
    { do: 'hold:engine:lever' }
  ];
  var VALVE = [
    { if: 'amos_safe', say: 'Shut again. The crab has done its work.' },
    { if: 'isA', say: 'That valve gives air to the stores crab at the gully head. Merryn knows how much to give it without blowing the drum off its bed — and someone has to be at the crab when she does.' },
    { if: '!amos_slung', say: 'Nothing on the crab’s hook yet. Better leave the valve shut.' },
    { do: 'hold:winch:valve' }
  ];
  var HATCH = [
    { if: 'scraps_out', say: 'Nothing in the pit now but grease, and the weight hanging on its wire.' },
    { if: 'ch<3', say: 'You open the hatch: the clockwork’s iron weight hangs in the mouth of the pit, a few inches off the floor, the way it does when the clockwork wants winding. Nothing to see but grease.' },
    { if: 'isA', say: 'The clockwork’s iron weight hangs right in the mouth of the pit — two hundredweight of it. Someone has to wind it up out of the way from the watch room first; and Merryn says her arm is thinner than yours.' },
    { do: 'hold:weight:reach' }
  ];
  S.features = {
    // the landing
    crane: { room: 'landing', name: 'hand crane', nouns: 'crane, hand crane, jib', chip: false, desc: 'A hand crane for swinging stores up from the boats, its jib lashed down for the weather.', verbs: { use: 'The crane is lashed down for the weather. Leave it.', turn: 'The crane is lashed down for the weather. Leave it.', take: stay('A crane? Your box was heavy enough.') } },
    steps: { room: 'landing', name: 'landing steps', nouns: 'steps, landing steps, rungs, iron rungs', chip: false, desc: 'Granite steps and iron rungs, green with weed below the tide line and greasy above it. Amos would have come down these to meet the boat. Tonight he didn’t.', verbs: { climb: 'Down is the sea. Up is the yard: go *north*.' } },
    launch: { room: 'landing', name: 'launch', nouns: 'launch, gannet, boat, motor launch', chip: false, if: 'ch=0|ch>=4', desc: [{ if: 'ch>=4', say: 'The Gannet, back in the water, her engine ticking over. Jory means to be away the minute the tide serves.' }, { say: 'The Gannet: a broad-beamed motor launch, black hull, red boot-topping, half her deck under tarpaulin. Stores for the rock, and room for a crate or two besides.' }], verbs: { take: stay('Jory’s boat, and Jory’s business.'), board: 'You’re a keeper now, not a passenger. The rock is your post.', enter: 'You’re a keeper now, not a passenger. The rock is your post.' } },
    // the boathouse
    nets: { room: 'boathouse', name: 'Jory’s nets', nouns: 'nets, net, heap, jory nets, fishing nets, corks, floats', chipLabel: 'Search the nets', chipCmd: 'search nets',
      desc: [{ if: 'clue:ladder_found', say: 'Jory’s nets, dragged apart and strewn across the floor where you found the ladder.' }, { if: 'ch>=4', say: 'A heap of nets in the corner — taller than nets ought to be, and lumpy in the middle.' }, { say: 'A heap of sodden nets, cork floats and lead weights in the corner, stinking of fish. Jory’s.' }],
      verbs: { search: NETS, pull: NETS, open: NETS, go: NETS, boost: NETS, take: NETS, lift: NETS, move: NETS } },
    shedboat: { room: 'boathouse', name: 'launch', nouns: 'launch, gannet, boat, motor launch', chip: false, if: 'ch>=1 ch<=3', desc: 'The Gannet, chocked up on the slip out of the sea’s reach, water still running out of her scuppers. Under her tarpaulin: potatoes, coal, paraffin, the post.', verbs: { search: 'Potatoes, coal, paraffin, the post. Nothing that isn’t on the manifest — tonight.', take: stay('Jory’s boat, and Jory’s business.') } },
    oars: { room: 'boathouse', name: 'oars', nouns: 'oars, rafters, boathook, fenders', chip: false, desc: 'Oars on the rafters, a boathook, fenders[[green_rope|, a coil of old rope gone green]]. Boat things.', verbs: { take: stay('You won’t need an oar on a rock.') } },
    // the yard
    tank: { room: 'yard', name: 'rain tank', nouns: 'tank, rain tank, water', chip: false, desc: 'A slate rain tank, brimming. The station’s drinking water, with a little coal dust for flavor.', verbs: { drink: 'Rainwater, and a little coal dust.' } },
    coalhouse: { room: 'yard', name: 'coal house', nouns: 'coal house, coal, coalhouse, scuttle', chip: false, desc: 'The coal house, half full. Somebody has kept the scuttles filled — on one leg, by the scrape marks.' },
    flagstaff: { room: 'yard', name: 'flagstaff', nouns: 'flagstaff, flag, halyards, pole', chip: false, desc: 'The flagstaff, its halyards slapping. No flag is flying. Nobody on the rock thought to hoist a signal for help — or somebody thought not to.' },
    // the gully head
    stanchions: { room: 'ledges', name: 'ladder stanchions', nouns: 'stanchions, stanchion, iron stanchions, posts, bolts',
      desc: [{ if: 'ladder_rigged', say: 'The ladder hangs from them again, down into the gully.' }, { say: 'Two iron stanchions leaded into the rock at the lip of the gully, where the ladder’s hooks go. Bare. The iron is rubbed bright on the seaward side — fresh, as if a ladder had come up hard over it not long ago.' }],
      verbs: { 'put:rope_ladder': RIG_STANCH, use: RIG_STANCH, hang: RIG_STANCH } },
    crab: { room: 'ledges', name: 'stores crab', nouns: 'crab, winch, stores crab, crab lever, wire, hook, drum',
      chipLabel: 'Work the crab', chipCmd: 'use crab',
      desc: 'The old stores crab: a little air-driven winch on an iron bed, its wire on the drum and a hook on the end. It takes its air through a pipe from the engine room; a lever sets it turning, if somebody below has opened the air valve.',
      verbs: { use: CRAB, pull: CRAB, push: CRAB, turn: CRAB, hold: CRAB, start: CRAB, work: CRAB } },
    gully: { room: 'ledges', name: 'gully', nouns: 'gully, gully wall, cave mouth, floor, cave', chip: false,
      desc: [{ if: 'ch>=4', say: 'Thirty feet down, the gully floor shines with weed, and the cave mouth opens black at its foot.' }, { say: 'Thirty feet down, the sea surges in and out of the gully, booming in a cave you can’t see. At low water, they say, the floor dries.' }],
      verbs: { climb: [{ if: 'ladder_rigged', say: 'Go *down* the ladder.' }, { say: 'Sheer rock, wet and slick. Not without the ladder.' }] } },
    thrift: { room: 'ledges', name: 'thrift', nouns: 'thrift, sea pinks, grass, crack, cracks', chip: false, desc: 'Sea pinks, long gone over, brown and papery. Near the stanchions a patch of them is trampled flat; a little way off, behind a rock, another patch is pressed into a hollow, as if somebody had lain down there to keep out of sight.' },
    // the cave
    shelf: { room: 'cave', name: 'inner shelf', nouns: 'shelf, inner shelf, ledge, back', chip: false, desc: 'A dry shelf at the back of the cave, above the weed line — above every tide. Somebody has been sitting on it a long while: there are scrape marks where boots have braced.' },
    cases: { room: 'cave', name: 'brandy cases', nouns: 'cases, brandy, crates, boxes, brandy cases, salt cod', chip: false,
      desc: 'Six wooden cases, roped together, stenciled SALT COD — and smelling of nothing of the kind. You’ve no need to open them.',
      verbs: { take: stay('Six cases of brandy, up a rope ladder? They’re evidence. They can wait for whoever comes.'), open: 'They’re nailed shut. You don’t need to open them to know.' } },
    // the kitchen
    range: { room: 'kitchen', name: 'range', nouns: 'range, stove, oven, kettle, fire', chip: false, desc: 'A black range, roaring, with a kettle on it that never quite comes off the boil.', verbs: { use: 'Merryn has it roaring already. She’d sooner you kept your hands off her range.', light: 'It’s been alight since 1911.' } },
    table: { room: 'kitchen', name: 'table', nouns: 'table, kitchen table, cups, dresser', chip: false, desc: 'A scrubbed deal table and a dresser of thick white cups with the Board’s blue line round the rim.' },
    slate: { room: 'kitchen', name: 'slate', nouns: 'slate, chalk, watch slate', chipLabel: 'Use the slate', chipCmd: 'use slate', desc: slate, verbs: { use: slate, write: slate, read: slate, set: slate } },
    cat: { room: 'kitchen', name: 'Soot', proper: true, nouns: 'cat, station cat, black cat, soot', chip: false,
      desc: 'A black cat the size of a small dog, with one white whisker and the manners of a superintendent. He has the chair nearest the oven, and he’s keeping it.',
      verbs: {
        pet: { do: 'pset:petted', say: 'You stroke the cat. He permits it, and purrs like the fog engine.' },
        feel: { do: 'pset:petted', say: 'You stroke the cat. He permits it, and purrs like the fog engine.' },
        hold: { do: 'pset:petted', say: 'You scratch the cat behind the ear. One back foot begins to thump.' },
        hug: 'The cat suffers it for one second exactly.',
        feed: 'The cat has been fed. The cat will tell you otherwise.',
        take: stay('The cat goes boneless, and you put him back on his chair.')
      } },
    oilskin: { room: 'kitchen', name: 'long oilskin', nouns: 'oilskin, long oilskin, coat, long coat, oilskin coat, airer, storm flap',
      desc: [
        { if: 'has:button', do: 'clue:oilskin', say: 'On the airer by the range, steaming: a long oilskin coat, Board issue, black, down to the ankles of a tall man — the Superintendent’s. Nobody else on the rock owns a long coat; keepers wear short smocks, Jory a jacket. One horn button is torn from the storm flap, a twist of black thread left behind — the twin of the button in your pocket.' },
        { do: 'clue:oilskin', say: 'On the airer by the range, steaming: a long oilskin coat, Board issue, black, down to the ankles of a tall man — the Superintendent’s. Nobody else on the rock owns a long coat; keepers wear short smocks, Jory a jacket. One horn button is torn from the storm flap, a twist of black thread left behind.' }
      ],
      verbs: { take: stay('That’s the Superintendent’s coat. He’d have something to say.'), search: 'Nothing in the pockets but a cigar case and a Board pencil.' } },
    // the wireless room
    wset: { room: 'wireless', name: 'wireless set', nouns: 'wireless set, set, wireless, radio, transmitter, headphones, dials, microphone',
      chipLabel: 'Use the wireless', chipCmd: 'use wireless',
      desc: [{ if: 'radio_on', say: 'The set glowing and alive: the Saltby lifeboat house on the frequency, and Coxswain Beck and Dilys Tregar both within reach of its microphone.' }, { say: 'The station’s wireless, transmitter and receiver in one varnished case, its valves glowing orange, a microphone on a stand. Without its aerial it hears nothing but its own hiss.' }],
      verbs: { use: WSET, turn: WSET, tune: WSET, listen: WSET, call: WSET } },
    morsekey: { room: 'wireless', name: 'Morse key', nouns: 'morse key, key', chip: false, desc: 'A brass Morse key, its knob worn pale. Merryn says her fingers are faster on it than her tongue.', verbs: { use: 'You tap out a few dots. Without the aerial they go nowhere — and with it, Merryn would rather you talked.' } },
    notices: { room: 'wireless', name: 'notices', nouns: 'notices, standing orders, orders, frames, rules', chip: false, desc: 'The Board’s notices in their frames. STANDING ORDERS FOR KEEPERS. … 7. The Light shall be exhibited from sunset to sunrise without interruption, and shall not be stopped for any cause whatever but by order of the Superintendent.' },
    // the engine room
    engine: { room: 'engine', name: 'fog engine', nouns: 'engine, engines, fog engine, oil engine, handle, starting handle, flywheel',
      chipLabel: 'Turn the starting handle', chipCmd: 'turn handle',
      desc: [{ if: 'fog_on', say: 'Both engines thumping, painted green and sweating oil.' }, { say: 'Two squat green oil engines with flywheels as tall as your chest. The starting handle is on the near one, and on its head a little brass decompression lever.' }],
      verbs: { turn: CRANK, start: CRANK, use: CRANK, swing: CRANK, push: CRANK, pull: CRANK } },
    declever: { room: 'engine', name: 'decompression lever', nouns: 'lever, decompression lever, brass lever', chip: false,
      desc: 'A small brass lever on the engine head. It holds the valves open so the engine can be swung over by hand, and drops shut when she fires.',
      verbs: { hold: LEVER, pull: LEVER, push: LEVER, use: LEVER, boost: LEVER, turn: LEVER } },
    airvalve: { room: 'engine', name: 'air valve', nouns: 'air valve, valve, valve wheel, wheel, crab valve', chip: false,
      desc: 'A brass wheel valve on the air main, with a stamped label: CRAB. It sends air from the receivers along a pipe to the stores winch at the gully head.',
      verbs: { open: VALVE, turn: VALVE, use: VALVE, push: VALVE, pull: VALVE } },
    hatch: { room: 'engine', name: 'weight-pit hatch', nouns: 'hatch, weight pit, pit, iron hatch, little hatch',
      desc: [{ if: 'scraps_out', say: 'The little hatch of the weight pit, open. Nothing in there now but grease.' }, { say: 'A little iron hatch low in the wall, opening on the bottom of the weight tube that runs down the middle of the tower. Inside, in the dark, the clockwork’s great iron weight hangs on its wire. Anything dropped down the tube would end up in here.' }],
      verbs: { open: HATCH, reach: HATCH, search: HATCH, use: HATCH } },
    receivers: { room: 'engine', name: 'air receivers', nouns: 'receivers, air receivers, tanks, air tanks', chip: false, desc: 'Two tall riveted air tanks, gauges on their shoulders. When the engines run they fill; when the fog signal blows, they empty with a groan you can feel in the floor.' },
    toolbox: { room: 'engine', name: 'toolbox', nouns: 'toolbox, tools, bench, spanners', chip: false, desc: 'Merryn’s toolbox, open on the bench: [[=spanners in order of size; copper_wire=wire; insulating_tape=tape; grease_tin=a tin of grease; =a space where the pliers live]].', verbs: { take: stay('It’s Merryn’s. She knows where every spanner is, and she’ll know if one walks.') } },
    // the stair foot
    tanks: { room: 'stair', name: 'oil tanks', nouns: 'oil tanks, tanks, paraffin, oil', chip: false, desc: 'Riveted tanks of paraffin for the lamp: enough for a month, if nobody spills any.' },
    stairs: { room: ['stair', 'bunkroom', 'watchroom'], name: 'stair', nouns: 'stair, stairs, iron stair, spiral stair', chip: false, desc: 'The iron stair corkscrews up the inside of the tower: a hundred and twelve steps from the yard door to the lamp room. Merryn slipped on the forty-first on Thursday.', verbs: { climb: 'Go *up*, or *down*.' } },
    hooks: { room: 'stair', name: 'hooks', nouns: 'hooks, pegs', chip: false, desc: 'Iron hooks by the door, for the station’s hand gear: [[hand_lamp=a hurricane lamp; lifeline=a safety line|nothing on them now]].' },
    // the bunk room
    chest: { room: 'bunkroom', name: 'sea chest', nouns: 'chest, sea chest, amos chest, lock, padlock, wheels, combination',
      chipLabel: 'Open the sea chest', chipCmd: 'open chest',
      desc: [{ if: 'solved:chest', say: 'Amos’s sea chest, standing open: his good shore suit, folded, and a smell of camphor.' }, { say: 'Amos’s sea chest, painted blue, with rope handles and A.T. on the lid. It has a brass combination lock: four number wheels.' }],
      verbs: { open: CHEST_OPEN, unlock: chestCode, use: CHEST_OPEN, turn: chestCode, set: chestCode, search: CHEST_OPEN } },
    bunks: { room: 'bunkroom', name: 'bunks', nouns: 'bunks, bunk, curtains, beds, amos bunk', chip: false, desc: 'Amos’s bunk is the lowest, made up tight as a drum. Nobody has slept in it.', verbs: { sleep: 'Not tonight. Not on Amos’s bunk.' } },
    rookbag: { room: 'bunkroom', name: 'Miss Rook’s things', proper: true, nouns: 'camp bed, canvas bag, bag, rook bag, rook things', chip: false, desc: 'A camp bed[[army_blanket| made up with an army blanket| stripped of its blanket]], and a canvas bag with leather straps and a smell of camphor and something else. Miss Rook’s things.', verbs: { search: 'Not yours to go through. Not without a reason, anyway.', open: 'Not yours to go through. Not without a reason, anyway.' } },
    // the watch room
    clockwork: { room: 'watchroom', name: 'clockwork', nouns: 'clockwork, clock, brake, brake lever, weight wire, mechanism, governor, handle',
      chipLabel: 'Wind the clockwork', chipCmd: 'wind clockwork',
      desc: [
        { if: 'dark2 !light_again', say: 'Silent. The great wheel has stopped, and the brake lever is down, its pin in the teeth.' },
        { if: 'dark2', do: 'clue:brake_marks', say: 'The brass clockwork that turns the lens: a drum, a train of wheels, a fan governor whirring, and a brake — a lever with a pin that drops into the teeth of the great wheel to stop it. The pin is bright and the teeth beside it freshly scored, as if somebody had shoved it home by hand, hard, within the hour. Nothing is jammed. Nothing was ever jammed.' },
        { say: 'The brass clockwork that turns the lens: a drum, a train of wheels, a whirring fan governor, and a brake lever with a pin that drops into the teeth of the great wheel to stop it. The weight-wire runs off the drum and down through the floor into its tube. It wants winding every forty minutes or so.' }
      ],
      verbs: { wind: WIND, turn: WIND, use: WIND, push: 'You leave the brake well alone. The light doesn’t stop on your watch.', pull: 'You leave the brake well alone. The light doesn’t stop on your watch.' } },
    tube: { room: 'watchroom', name: 'weight tube', nouns: 'tube, weight tube, hole', chip: false, desc: 'An iron tube as wide as a stovepipe, down through the middle of the floor, where the weight-wire runs into the dark. Anything dropped down it would end up at the bottom of the tower, in the weight pit — behind the little hatch in the engine room.', verbs: { reach: 'Your arm goes in to the shoulder and finds nothing but wire. Whatever went down this went all the way.', search: 'Your arm goes in to the shoulder and finds nothing but wire. Whatever went down this went all the way.' } },
    desk: { room: 'watchroom', name: 'watch desk', nouns: 'desk, watch desk, stool, cigar, saucer', chip: false, desc: 'The watch desk: [[=a lamp; board_pen=a pen; order_book=the night order book; =the stub of a cigar in a saucer]]. The log used to lie open here; it goes down to the kitchen at nine every morning — Amos’s rule.' },
    barometer: { room: 'watchroom', name: 'barometer', nouns: 'barometer, glass', chip: false, desc: [{ if: 'ch>=4', say: 'Rising fast. The worst is over.' }, { say: 'Falling like a stone. 29.41, and the needle still trembling down.' }] },
    visitors: { room: 'watchroom', name: 'visitors’ book', nouns: 'visitors book, visitor book, book, register, signatures',
      desc: { do: 'set:visits', say: 'The station visitors’ book, signed by every official who has ever come out to Fennick. The Board’s superintendent visits four times a year. This month: “Oct. 2nd–3rd, R. Hallam, Supt. — Oct. 8th–9th, R. Hallam, Supt. — Oct. 14th, R. Hallam, Supt., quarterly inspection.” Three visits in a fortnight — and on the 3rd and the 9th, he stayed the night.' } },
    // the lamp room
    lens: { room: 'lantern', name: 'lens', nouns: 'lens, prisms, glass, beehive, light', chip: false, desc: [{ if: 'dark2 !light_again', say: 'Still. One bar of light fixed out over the sea, pointing southwest at nothing.' }, { say: 'The lens: a beehive of brass and glass taller than you, turning on its bath of mercury with no more sound than a held breath. Look into it and you’ll see nothing else for an hour.' }], verbs: { push: 'Nobody touches the lens. Not ever.', turn: 'Nobody touches the lens. Not ever.', take: stay('It weighs four tons, and it’s floating on mercury.') } },
    burner: { room: 'lantern', name: 'burner', nouns: 'burner, mantle, flame', chip: false, desc: 'The burner: paraffin vaporized and roaring in a mantle white as the sun. It never goes out at night. Only the lens can be stopped.' },
    // the gallery
    aerial: { room: 'gallery', name: 'aerial lead', nouns: 'aerial, aerial lead, lead, bracket, aerial bracket, insulator, broken lead',
      chipLabel: 'Mend the aerial', chipCmd: 'mend aerial',
      desc: [{ if: 'radio_on', say: 'The aerial lead, twisted together and lashed to its bracket. It’s holding.' }, { say: 'The wireless aerial: a copper wire running from a porcelain insulator on this bracket away down through the dark to the service block. The lead has snapped right at the bracket and is whipping about in the wind. It wants joining — with pliers — and holding, while somebody below tunes the set.' }],
      verbs: { mend: AERIAL, fix: AERIAL, repair: AERIAL, twist: AERIAL, splice: AERIAL, use: AERIAL, hold: AERIAL, connect: AERIAL, tie: AERIAL, 'use:pliers': AERIAL } },
    telescope: { room: 'gallery', name: 'telescope', nouns: 'telescope, tripod, scope', chip: false, desc: 'Miss Rook’s brass telescope on a tripod, lashed to the rail, pointed out into the dark around the light where the birds come.', verbs: { use: 'You put your eye to it: rain, spray, and once, a thrush, lit white for an instant in the beam, gone.' } },
    birds: { room: 'gallery', name: 'birds', nouns: 'birds, redwings, thrushes, migrants, woodcock', chip: false, desc: 'Redwings, thrushes, now and then a woodcock: migrants crossing the sea in the dark, drawn to the light like moths. Every time the beam comes round it is full of them, white and whirling.' },
    sea: { room: ['gallery', 'lantern'], name: 'sea', nouns: 'sea, view, saltby, saltby lights, lights, horizon', chip: false, desc: [{ if: 'gale', say: 'Nothing. Rain, spray, and the dark. Not one light on the mainland.' }, { say: 'Six miles off, the lights of Saltby along the harbor wall. Between here and there, nothing but the sea getting up.' }] }
  };

  S.scripts = {
    rig: [
      { if: 'ladder_rigged', say: 'The ladder is hanging from the stanchions already.' },
      { if: '!in:ledges', say: 'The ladder belongs on the stanchions at the gully head.' },
      { do: 'take:rope_ladder set:ladder_rigged sfx:creak', say: 'You drop the ladder’s hooks over the stanchions and pay it out down the gully wall, rung by rung, until it lies on the weed thirty feet below. While you’re at it, you swing the crab’s jib out and run its hook down beside the ladder.' }
    ]
  };

  // ================================================================ PEOPLE
  var JORY_ADMIT = '@jory: Twenty past seven I took a lamp up to the gully head. There’s cases in that cave — brandy, landed the night of the ninth — and I’m to carry them ashore under the stores. I went to see the ladder was there for low water. It wasn’t. Gone clean off its stanchions. I thought the excise men had found the lot and were waiting on me, so I came down and said nothing. I never saw Amos. I swear it on my boat.';
  var ROOK_SAW = '@rook: I was not in my bunk. I was at the gully head at seven, where I’d been told not to go, picking up a petrel that had struck the glass in the night. Leach’s — a female. She’s in my bag. I’m not supposed to take them, and I do.\n@rook: At a quarter past seven a man came along the path, and I got down in the thrift. He hauled the gully ladder up, hand over hand, very fast, and coiled it, and carried it off toward the landing. I thought he was taking it in for the weather. A tall man, in a long black oilskin to his ankles, hood up. I never saw his face.';
  var AMOS_STORY = '@amos: I went down at two minutes past seven, low water, to see what had been landed. Six cases of brandy on my inner shelf, stenciled salt cod, if you please. I was counting them when I heard the ladder go — rattling up the rock behind me. I got to the foot of the gully in time to see the last of it go over the top, and the hem of a coat. A long coat. Then nothing but the tide coming.\n@amos: I got up on the shelf before it reached me. Twenty-four hours I sat there with the light going round over my head, and I thought: well, at least the light’s turning. Then at ten past two it stopped. And I knew he was up there at the brake again.';
  S.npcs = {
    hallam: {
      name: 'Superintendent Hallam', title: 'of the Board of Lights', suspect: true, art: 'hallam', nouns: 'hallam, superintendent, super, board man, man in blue',
      desc: [
        { if: 'caught:hallam_morning', say: 'A tall, spare man of fifty-five in the Board’s dark blue, brass buttons to the throat, a clipped gray mustache. He keeps his hands out of sight now — in his lap, behind his back — but you have seen the palms: rope-burned raw.' },
        { say: 'A tall, spare man of fifty-five in the Board’s dark blue, brass buttons done up to the throat, a clipped gray mustache and a gold watch-chain he touches when he’s thinking. He holds himself as if the tower had been built for him to stand in.' }
      ],
      loc: [{ if: 'confessed', room: 'kitchen' }, { if: 'ch>=4 amos_safe', room: 'kitchen' }, { if: 'ch>=4', room: 'lantern' }, { if: 'ch=3', room: 'kitchen' }, { room: 'watchroom' }],
      greet: [
        { if: 'finale', say: '@hallam: Well, Keeper? You have the floor, it seems.' },
        { if: 'ch>=4', say: 'The Superintendent is drawing the lamp room curtains against the dawn, very slowly.\n@hallam: The light is out for the day. Regulations. Was there something?' },
        { if: 'ch=3', say: '@hallam: Drying out, Keeper, as you see. A filthy night.' },
        { once: 'hallam_hi', say: 'A tall man in the Board’s blue turns from the window with his hands clasped behind his back.\n@hallam: You’ll be the relief. Hallam — Superintendent, Saltby district. You’ve come at an unhappy time, I’m afraid. Tregar is gone.' },
        { say: '@hallam: Keeper.' }
      ],
      topics: {
        amos: {
          label: 'Amos Tregar', nouns: 'amos, tregar, principal keeper, principal, missing, gone, steps, landing steps',
          rules: [
            { if: 'clue:hallam_walk', say: '@hallam: I have said everything I know about Tregar.' },
            { do: 'clue:hallam_sea', say: '@hallam: The sea had him off the landing steps at first light. He would go down to look at the boat moorings in that swell — I told him not to. By the time I came down, there was nothing to be seen. I’ve informed the Board.\nHe touches his watch-chain.\n@hallam: A bad business. Twenty-five years on this light.' }
          ]
        },
        morning: {
          label: 'Yesterday morning', nouns: 'morning, this morning, yesterday morning, seven, first light, dawn, early, breakfast, asleep, bunk, where were you',
          rules: [
            { if: 'clue:hallam_walk', say: '@hallam: I took a turn round the rock for the air. I have told you so. I went nowhere near the gully.' },
            { if: 'caught:hallam_morning|solved:page', do: 'clue:hallam_walk', say: 'Hallam is quiet a moment.\n@hallam: Very well, if you must have it. I woke early and took a turn round the rock before seven, for the air. In my oilskin, naturally — it was raining. I saw no one, and I went nowhere near the gully. Is that a crime now, Keeper?' },
            { lie: 'hallam_morning', do: 'set:hallam_lied', tell: 'Hallam turns his hands palm-down on the table as he speaks — but not before you have seen them. Both palms are raw across the middle: the burn a rope leaves when it runs hard through a grip.', say: '@hallam: In my bunk, asleep, until after eight. I had sat the middle watch, if you recall. I came down at nine and told the girl Tregar was gone.' }
          ]
        },
        boat: {
          label: 'An early boat?', nouns: 'boat, early boat, across, went across, gone across', if: 'clue:hallam_boat',
          rules: [{ say: '@hallam: I said nothing of the kind to the girl. She’s confused. She’s had a fall, and she’s in pain, and she’s very young. The sea had him. I’m sorry.' }]
        },
        light: {
          label: 'The light stopping', nouns: 'light, stopped, stopping, dark, brake, jammed, jam, weight, clockwork, signal, two minutes', if: 'dark2|clue:amos_notes',
          rules: [
            { if: 'dark2', say: '@hallam: The weight jammed in its tube. It happens in old towers in heavy weather — the tube works in the wind. I freed it. Two minutes. Enter it in the log, Keeper, if it makes you happy.' },
            { say: '@hallam: Tregar’s scribbles? He was an old man who saw plots in the weather. The light turns, Keeper, as you see.' }
          ]
        },
        watch: { label: 'The middle watch', nouns: 'middle watch, watch, watches, night, midnight', say: '@hallam: Since the girl’s fall I have sat the middle watch myself, midnight to four. Somebody had to, and I don’t ask a keeper to do what I won’t.' },
        jory: { label: 'Jory', nouns: 'jory, boatman, launch, gannet', say: '@hallam: The boatman? I’d keep an eye on him, Keeper. There’s talk in Saltby about what that launch carries besides potatoes.' },
        rook: { label: 'Miss Rook', nouns: 'rook, miss rook, bird woman, birds, ornithologist', say: '@hallam: Here with the Board’s permission, which I begin to regret. I’ve forbidden her the gully. She does as she likes.' },
        gully: { label: 'The gully', nouns: 'gully, gully head, ladder, gully ladder, cave', say: '@hallam: The gully is out of bounds and has been since I came. No place for anyone but a keeper at low water, and not much of one then. The ladder? Tregar will have taken it in for the weather.' },
        coat: { label: 'Your coat', nouns: 'coat, oilskin, long coat, button, buttons', if: 'clue:oilskin', say: '@hallam: My coat is my own affair, Keeper. It was raining.' }
      },
      shows: {
        button: [{ if: 'clue:oilskin', say: 'Hallam looks at the button for a long moment.\n@hallam: Half the coats in the service have buttons like that. Where did you — no. Don’t tell me. It doesn’t interest me.' }, { say: '@hallam: A button. Are you collecting them?' }],
        torn_page: { say: 'Hallam reads it without touching it. His face does nothing at all.\n@hallam: Tregar wrote a good deal of nonsense, it seems, on his last night. I’ve nothing to say about it.' },
        pipe: { say: '@hallam: Tregar’s pipe? He’ll have dropped it going down the steps.' },
        specimen_tag: { say: '@hallam: The bird woman has been at the gully, then. I told her.' },
        rope_ladder: { say: '@hallam: The gully ladder. Where was it? … Under the boatman’s nets. Well. There you are, Keeper. There you are.' },
        '*': { say: '@hallam: I don’t see what that has to do with anything.' }
      },
      verbs: { take: { say: '@hallam: I beg your pardon?' } },
      bye: { say: '@hallam: Keeper.' }
    },

    jory: {
      name: 'Jory', title: 'the supply boatman', suspect: true, art: 'jory', nouns: 'jory, boatman, launch man',
      desc: [
        { if: 'caught:jory_gully', say: 'A square, weathered man of forty in a salt-stiff guernsey and a short oilskin jacket, sea boots folded down at the knee — and on the heel of the left one, a smear of red gully weed.' },
        { say: 'A square, weathered man of forty in a salt-stiff guernsey and a short oilskin jacket with brass buttons, sea boots folded down at the knee. He has a way of watching the door while he talks to you.' }
      ],
      loc: [{ if: 'confessed', room: 'kitchen' }, { if: 'ch>=4 amos_safe', room: 'kitchen' }, { if: 'ch>=4', room: 'landing' }, { if: 'ch>=2', room: 'kitchen' }, { if: 'ch=1', room: 'boathouse' }, { room: 'landing' }],
      greet: [
        { if: 'finale', say: '@jory: I’ll say what I have to. Then I’m going home.' },
        { if: 'ch>=4', say: '@jory: Tide’ll serve for Saltby in an hour. I’ll be on it.' },
        { if: 'clue:jory_cases', say: '@jory: I’ve told you all of it.' },
        { if: 'ch>=2', say: '@jory: Can’t go home in this. Can’t sit in a boathouse with the sea coming in the door, neither.' },
        { once: 'jory_hi', say: '@jory: Mind the steps, they’re greasy. I’ll have your box up in a minute.\nHe looks up at the tower, and frowns.\n@jory: Funny. Amos always meets the boat. Always. Twenty years, rain or shine, he’s down them steps with a rope before I’m alongside.' },
        { say: '@jory: Keeper.' }
      ],
      topics: {
        amos: {
          label: 'Amos', nouns: 'amos, tregar, principal, missing, gone',
          rules: [
            { if: 'amos_safe', say: '@jory: Twenty-four hours in that cave. He’s harder than the rock, Amos.' },
            { say: '@jory: Gone? Gone where? There’s been no boat out to this rock since the Board’s tender on Wednesday, bar mine tonight. Off the steps, the Super says? Amos? He knew them steps like his own stairs at home.' }
          ]
        },
        boat: { label: 'The launch', nouns: 'launch, gannet, boat, trip, crossing, saltby, mooring, wednesday', say: '@jory: Came out with you, didn’t I. Lay on my mooring in Saltby all day waiting on the weather, then came out for the relief at four. And now I can’t get back, and I’ve a wife who’ll think I’m drowned.' },
        evening: {
          label: 'Your evening', nouns: 'evening, last evening, tonight, seven, twenty past seven, gully, gully head, lamp, where were you, alibi', if: 'ch>=2',
          rules: [
            { if: 'clue:jory_cases', say: JORY_ADMIT },
            { if: 'caught:jory_gully', do: 'clue:jory_cases', say: 'Jory looks down at his boots, and at Merryn, and lets out a long breath.\n@jory: All right. All right.\n' + JORY_ADMIT },
            { if: 'clue:rook_jory', do: 'clue:jory_cases', say: 'Jory looks at you a long moment.\n@jory: The bird woman. Course she did — she sees everything from up there. All right.\n' + JORY_ADMIT },
            { lie: 'jory_gully', do: 'set:jory_lied', tell: 'Jory crosses his boots at the ankle as he says it — and on the heel of the left one, plain in the lamplight, is a smear of the red weed that grows only in the gully.', say: '@jory: Last evening? Never left the boathouse till the sea drove me in here. Sat with my boat. Ask anybody.' }
          ]
        },
        hallam: {
          label: 'The Superintendent', nouns: 'superintendent, hallam, super, board',
          rules: [
            { if: 'clue:jory_cases', say: '@jory: Funny thing. A year I’ve carried, and the Super never once looked under my tarpaulin. Looks at everything else. Never that.' },
            { say: '@jory: Him? Comes out on my launch and looks at my cargo like he’s counting it. Pays the Board’s fare and not a penny over.' }
          ]
        },
        cases: { label: 'The cases', nouns: 'cases, brandy, cargo, run, smuggling, ring, who, boat at sea, signal', if: 'clue:jory_cases', say: '@jory: I carry, that’s all. A boat comes in on a dark night and stows them in the cave, and I take them ashore under the potatoes. Who tells the boat when? Not me — I’m never on the rock at night. There’s a man here who gives them the word. I never knew who. Never wanted to.' }
      },
      shows: {
        rope_ladder: { say: '@jory: Under my nets? I never put that there! Why would I? I need that ladder more than anyone — how else do I get at the cave?' },
        pipe: { say: '@jory: That’s Amos’s. He’d sooner leave his teeth.' },
        button: { say: '@jory: Not off any coat of mine. Brass on my jacket, see.' },
        '*': { say: '@jory: Don’t know nothing about that.' }
      },
      bye: { say: '@jory: Mind how you go.' }
    },

    rook: {
      name: 'Miss Rook', title: 'the ornithologist', suspect: true, art: 'rook', nouns: 'rook, miss rook, ornithologist, bird woman, woman',
      desc: 'A lean woman of thirty-five in a man’s tweed coat, a sou’wester tied under her chin, field glasses on a strap and a pencil behind her ear. She counts under her breath while she talks. Her hands are blue with cold and perfectly steady.',
      loc: [{ if: 'confessed', room: 'kitchen' }, { if: 'ch>=4 amos_safe', room: 'kitchen' }, { if: 'ch=3', room: 'bunkroom' }, { room: 'gallery' }],
      greet: [
        { if: 'finale', say: '@rook: I’ve told you what I saw. I’ll tell anyone.' },
        { if: 'ch=3', say: 'Miss Rook sits up on her camp bed in three jerseys.\n@rook: The birds stopped coming after the dark. Something frightened them off. Or me.' },
        { once: 'rook_hi', say: 'A woman in tweed and a sou’wester lowers her telescope and looks at you.\n@rook: You’ll be the relief. Rook — I’m counting the autumn migration for the Society. Four hundred redwings since dusk. Do mind the rail, it’s greasy.' },
        { say: '@rook: Two hundred and fourteen… Yes?' }
      ],
      topics: {
        birds: { label: 'The birds', nouns: 'birds, migration, redwings, count, society, petrel, petrels, specimens, collect', say: '@rook: On a night like this they come to the light from all over the sea — thrushes, redwings, the odd woodcock. Thousands. Some strike the glass, poor things. I note them. I’m not permitted to collect them. I note them.' },
        amos: { label: 'Amos Tregar', nouns: 'amos, tregar, keeper, missing', say: '@rook: Mr. Tregar? A kind man. He showed me where the petrels nest. I haven’t seen him since — since the day before yesterday. I’m sorry. I don’t know anything about it.' },
        morning: {
          label: 'Yesterday morning', nouns: 'morning, this morning, yesterday morning, seven, early, first light, dawn, bunk, where were you',
          rules: [
            { if: 'clue:rook_saw', say: '@rook: I’ve told you what I saw. A tall man, a long coat, the ladder coming up.' },
            { if: 'clue:page_text', do: 'clue:rook_saw', say: 'Miss Rook listens to what Amos wrote, and something in her face gives way.\n@rook: Then he was down there. Then I had better tell you.\n' + ROOK_SAW },
            { lie: 'rook_morning', do: 'set:rook_lied', tell: 'Miss Rook’s eyes go — for half a second — to the canvas bag at her feet.', say: '@rook: In my camp bed, asleep, until nine. I’d been counting until four. I saw nothing at all.' }
          ]
        },
        gully: {
          label: 'Anyone at the gully head?', nouns: 'gully, gully head, lamp, beam, last evening, evening, twenty past seven, anyone, seen anything', if: 'ch>=2',
          rules: [{ do: 'clue:rook_jory', say: '@rook: Last evening? Twenty past seven — I note the time of everything — a lamp went along the path to the gully head. Each time the beam came round I saw a man beside it: short, square, in a jacket. Not the Superintendent. He stood at the stanchions a while, then went back.' }]
        },
        dark: {
          label: 'When the light stopped', nouns: 'dark, light, stopped, flashes, lamp at sea, boat, flashing, notes, page', if: 'dark2',
          rules: [
            { if: 'held:flash_notes|solved:flashes', say: '@rook: I’ve told you everything I saw. It’s all on that page.' },
            { do: 'give:flash_notes sfx:paper', say: '@rook: I saw it. While our light was stopped, a lamp out at sea — southwest, close in, low on the water — flashing, long and short. I thought it was a ship in trouble, so I wrote it down, the way I write down everything.\nShe tears the page out of her notebook and hands it to you.\n@rook: I can’t read it. Perhaps you can.' }
          ]
        },
        hallam: { label: 'The Superintendent', nouns: 'superintendent, hallam, super, board', say: '@rook: He has forbidden me the gully. He forbids me a great many things. He’s very fond of the middle watch, did you know? Most men would rather sleep.' }
      },
      shows: {
        specimen_tag: [
          { if: 'clue:rook_saw', say: '@rook: Yes. Mine.' },
          { if: 'dark2|clue:page_text', do: 'clue:lie_rook_morning clue:rook_saw', say: 'Miss Rook looks at the tag, and at you, and something in her face gives way.\n@rook: Very well.\n' + ROOK_SAW },
          { say: 'Miss Rook takes the tag, looks at it for a long moment, and gives it back.\n@rook: The wind carries things a long way on this rock.' }
        ],
        flash_notes: { say: '@rook: That’s my page. Can you read it?' },
        pipe: { say: '@rook: That’s Mr. Tregar’s. Where did you —? Oh.' },
        '*': { say: '@rook: I’m afraid it isn’t a bird.' }
      },
      bye: { say: '@rook: Mind the rail.' }
    },

    beck: {
      name: 'Coxswain Beck', title: 'of the Saltby lifeboat', here: '(on the wireless)', art: 'beck', nouns: 'beck, coxswain, coxswain beck, lifeboat, lifeboat house',
      desc: 'A voice through the static, slow and deep and in no hurry, as if it were standing on a pier with its hands in its pockets. Behind it you can hear the lifeboat house: a kettle, boots on a wooden floor, rain on a tin roof.',
      loc: [{ if: 'radio_on ch<=4', room: 'wireless' }],
      greet: [
        { once: 'beck_hi', say: '@beck: Fennick, Fennick, this is Saltby lifeboat. Got you strength three. Where have you been all day, Fennick? Over.' },
        { say: '@beck: Saltby lifeboat. Go ahead, Fennick. Over.' }
      ],
      topics: {
        boats: { label: 'Any boats yesterday morning?', nouns: 'boats, boat, early boat, morning, saltby, launch, gannet, moorings, went across, harbor', do: 'clue:beck_noboat', say: '@beck: Boats? Nothing left Saltby yesterday morning, Fennick, nor anywhere else on this coast. Nothing could. Jory’s launch lay on her mooring under my window till four, when he took her out with your relief keeper. That’s the only boat that’s been near you since Wednesday. Over.' },
        amos: { label: 'Amos is missing', nouns: 'amos, tregar, missing, keeper, board, informed', say: '@beck: Missing? First I’ve heard of it — not a word from the rock all day, and nothing from the Board. I’ll have the boat ready the minute this drops, but I can’t get her off the slip in this, Fennick. You’ll have to look for him yourselves. Over.' },
        weather: { label: 'The weather', nouns: 'weather, forecast, gale, wind, tide, tides, glass, barometer', say: '@beck: Full gale by midnight, southwest, then going round northwest and blowing out before dawn. Low water at the rock about ten to eight. Over.' },
        hallam: { label: 'The Superintendent', nouns: 'superintendent, hallam, super', say: '@beck: Hallam? Came out Wednesday on the Board’s tender. Due back with Jory tonight. Over.' }
      },
      shows: { '*': { say: '@beck: Can’t see it down a wireless, Fennick. Read it to me. Over.' } },
      verbs: { take: { say: 'He’s a voice in a box.' } },
      bye: { say: '@beck: Saltby lifeboat listening. Out.' }
    },

    dilys: {
      name: 'Dilys Tregar', title: 'Amos’s wife', here: '(on the wireless)', art: 'dilys', nouns: 'dilys, mrs tregar, wife, amos wife',
      desc: 'A woman’s voice through the static, steady because it has decided to be.',
      loc: [{ if: 'radio_on ch<=4', room: 'wireless' }],
      greet: [
        { if: 'amos_safe', say: '@dilys: Is he warm? Tell him I said he’s a stubborn old fool, and I’ll be on the first boat. Over.' },
        { once: 'dilys_hi', say: '@dilys: Fennick? This is Dilys Tregar, at the lifeboat house. Is Amos there? Put him on. … Over?' },
        { say: '@dilys: I’m here. Over.' }
      ],
      topics: {
        amos: { label: 'Amos', nouns: 'amos, husband, missing, gone, steps', say: '@dilys: Gone? Amos? He has never once left that rock without telling me, not in twenty-five years. And he’d never go down the landing steps in a swell — he taught the young ones not to. Something’s wrong out there. Find him. Over.' },
        chest: { label: 'His sea chest', nouns: 'chest, sea chest, lock, combination, code, number, numbers, wheels', do: 'bnote:chest_code set:chest_code', say: '@dilys: The chest? Our wedding day. He uses it for everything — the post office book, the chapel box, his bicycle lock. The sixth of April. He writes it month first, like a ship’s log: oh-four, oh-six. Over.' },
        pipe: { label: 'His pipe', nouns: 'pipe, briar', if: 'clue:amos_pipe', say: '@dilys: At the gully head? He never put that pipe down in his life except to sleep. If he dropped it, he was in a hurry. Over.' },
        hallam: { label: 'The Superintendent', nouns: 'superintendent, hallam, super', say: '@dilys: Amos never liked him. Said he asked too many questions about the night watches, and too few about the light. Over.' },
        merryn: { label: 'Merryn', nouns: 'merryn, assistant, ankle', say: '@dilys: Is she managing, with that ankle? She’s the best of them, Amos says. Don’t you tell her. Over.' }
      },
      shows: { '*': { say: '@dilys: I can’t see it from here, love. Over.' } },
      verbs: { take: { say: 'She’s a voice in a box, six miles away.' } },
      bye: { say: '@dilys: Find him. Out.' }
    },

    amos: {
      name: 'Amos Tregar', title: 'the principal keeper', art: 'amos', nouns: 'amos, tregar, principal keeper, principal, old man, man',
      desc: [
        { if: 'amos_safe', say: 'Amos Tregar, in three blankets in the chair by the oven with the cat on his knees: a short, square man of fifty-eight with a gray beard cut like a hedge and a bruise on his forehead. His hands are round a cup, and they have nearly stopped shaking.' },
        { say: 'A short, square man in a keeper’s smock, wrapped in his own coat on the dry shelf: gray beard, gray face. His eyes open when your lamp finds him. He’s alive — shaking with cold, his voice gone to a croak, one ankle swollen tight in its boot. He can’t climb.' }
      ],
      loc: [{ if: 'amos_safe', room: 'kitchen' }, { if: 'ch>=4', room: 'cave' }],
      talk: { if: 'amos_safe', no: 'Amos tries. What comes out is a croak, and your name, and something that might be “ladder.” He needs getting out of here before he needs talking to. (He can’t climb: get the safety line round him — *tie line to Amos* — and onto the crab’s hook.)' },
      greet: [
        { if: 'finale', say: '@amos: Say it, then. I’m listening.' },
        { once: 'amos_hi', say: 'Amos looks at you over his cup, and at Merryn, and his beard moves in what might be a smile.\n@amos: You’ll be the relief. You’re late. … Thank you.' },
        { say: '@amos: Keeper.' }
      ],
      topics: {
        morning: { label: 'Yesterday morning', nouns: 'morning, cave, ladder, what happened, gully, seven, yesterday, coat', do: 'clue:amos_found', say: AMOS_STORY },
        hallam: { label: 'The Superintendent', nouns: 'superintendent, hallam, super, brake, light', say: '@amos: I found him at the brake at ten past two, his hand on it. Third time. He said the weight had jammed. I said the weight never jammed in twenty-five years. I wrote it in the log. Then I made my mistake: I wrote down where I was going.' },
        merryn: { label: 'Merryn', nouns: 'merryn, assistant, ankle', say: '@amos: She’s a better keeper than I was at her age. Don’t tell her.' },
        dilys: { label: 'Dilys', nouns: 'dilys, wife, mrs tregar', say: '@amos: She’ll have my hide. Rightly.' }
      },
      gives: {
        lifeline: { do: 'run:sling' },
        flask: { do: 'set:amos_tea take:flask', say: 'Amos gets both hands round the flask and drinks it without stopping. Some color comes back into his face.\n@amos: Merryn’s. Too much sugar. Always too much sugar.' },
        pipe: { do: 'set:pipe_back take:pipe', say: 'Amos turns the pipe over in his fingers as if it were an old friend come to call.\n@amos: Thought that had gone for good.' },
        '*': { say: '@amos: You keep it.' }
      },
      shows: { '*': { say: 'Amos looks at it, and nods slowly.' } },
      bye: { say: '@amos: Go on. I’m not going anywhere.' },
      verbs: { hug: { say: 'You put an arm round Amos’s shoulders. He bears it, just.' }, lift: { do: 'run:sling' }, help: { do: 'run:sling' }, tie: { do: 'run:sling' }, carry: { do: 'run:sling' }, rescue: { do: 'run:sling' }, sling: { do: 'run:sling' }, boost: { do: 'run:sling' }, 'use:lifeline': { do: 'run:sling' }, 'put:lifeline': { do: 'run:sling' }, 'combine:lifeline': { do: 'run:sling' } }
    }
  };
  var ABOUT = {
    hallam: { age: 'fifty-five', role: 'Superintendent of the Board of Lights, Saltby district; on the rock for the quarterly inspection' },
    jory: { age: 'about 40', role: 'Runs the supply launch Gannet out of Saltby' },
    rook: { age: 'about 35', role: 'Ornithologist, counting the autumn migration at the light' },
    beck: { age: 'about 60', role: 'Coxswain of the Saltby lifeboat, on the wireless' },
    dilys: { age: 'about 50', role: 'Amos’s wife, at the Saltby lifeboat house, on the wireless' },
    amos: { age: 'fifty-eight', role: 'Principal keeper of Fennick Rock, twenty-five years on the light' }
  };
  Object.keys(ABOUT).forEach(function (id) { S.npcs[id].about = ABOUT[id]; });

  S.scripts.sling = [
    { if: 'amos_slung', say: 'Amos is in the safety belt with the crab’s hook through it. Now the crab — up at the gully head.' },
    { if: '!has:lifeline', say: 'He can’t climb, and you can’t carry him up thirty feet of rope ladder. You need something to put round him that the crab’s hook can take — the safety line from the stair foot would do.' },
    { do: 'set:amos_slung take:lifeline sfx:click', say: 'You buckle the safety belt round Amos under his arms, as gently as you can, and clip the crab’s hook through the ring. He grips the wire with both hands.\n@amos: Go on, then.\nNow up the ladder to the crab.' }
  ];

  // ================================================================ PUZZLES
  var DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  var PAGE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="6" y="6" width="288" height="188" rx="4" fill="#efe4c8" fill-opacity=".6"/>' +
    '<path d="M34 6V194" stroke="#c0392b" stroke-opacity=".6"/>' +
    '<path d="M40 52H284M40 74H284M40 96H284M40 118H284M40 140H284M40 162H284" stroke-width="1" stroke-opacity=".25"/>' +
    '<text x="160" y="30" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor" stroke="none" font-family="serif">FENNICK ROCK — 17th Oct. 1936</text>' +
    '<text x="42" y="48" font-size="10.5" fill="currentColor" stroke="none" font-family="serif">2.10 a.m. Light stopped, two minutes. Woke and went up.</text>' +
    '<text x="42" y="70" font-size="10.5" fill="currentColor" stroke="none" font-family="serif">Supt. H. at the clockwork with his hand on the brake.</text>' +
    '<text x="42" y="92" font-size="10.5" fill="currentColor" stroke="none" font-family="serif">Says the weight jammed. So he said the 3rd and 9th.</text>' +
    '<text x="42" y="114" font-size="10.5" fill="currentColor" stroke="none" font-family="serif">Brake was on. I do not believe him.</text>' +
    '<text x="42" y="136" font-size="10.5" fill="currentColor" stroke="none" font-family="serif">7.0 a.m. Wind SW 6. Bar. 29.48. Low water 7.02.</text>' +
    '<text x="42" y="158" font-size="10.5" fill="currentColor" stroke="none" font-family="serif">Going down the gully cave to see what is landed.</text>' +
    '<text x="276" y="184" text-anchor="end" font-size="13" font-style="italic" fill="currentColor" stroke="none" font-family="serif">— A. Tregar</text>' +
    '</svg>';
  // Merryn's Morse card is in reach: A has it, has it held up (peek), or stands beside her while she holds it.
  function canReadMorse(St, ctx) {
    var me = (ctx && ctx.me) || 'A', other = me === 'A' ? 'B' : 'A', at = St.items.morse_card;
    return at === me || (at === other && (St.p[me].peek === 'morse_card' || St.p[me].room === St.p[other].room));
  }
  var MORNING = [
    { id: 'stop', label: '2.10 a.m. — The light stops for two minutes', sub: 'Amos finds the Superintendent at the brake' },
    { id: 'down', label: '7.02 a.m. — Low water', sub: 'Amos goes down the gully ladder to the cave' },
    { id: 'ladder', label: '7.15 a.m. — The ladder comes up', sub: 'a tall man in a long oilskin hauls it up and carries it off' },
    { id: 'boat', label: '9 a.m. — “An early boat”', sub: 'Hallam tells Merryn that Amos has gone across' },
    { id: 'flood', label: '1.15 p.m. — High water', sub: 'the gully floods to the weed line' },
    { id: 'relief', label: '6 p.m. — The relief', sub: 'Jory’s launch brings you out to the rock' },
    { id: 'jory', label: '7.20 p.m. — A lamp at the gully head', sub: 'Jory finds the ladder gone' },
    { id: 'dark', label: '2.10 a.m. — The light stops again', sub: 'on the Superintendent’s watch, in the gale' }
  ];
  S.puzzles = {
    chest: {
      title: 'Amos’s sea chest',
      spec: { kind: 'dials', title: 'Amos’s sea chest', prompt: 'A brass lock with four number wheels. Amos uses one number for everything, Merryn says — and his wife would know it.', wheels: [DIGITS, DIGITS, DIGITS, DIGITS], answer: ['0', '4', '0', '6'] },
      hints: ['Amos uses one number for everything. Nobody on the rock knows it — but someone ashore would.', 'Get the wireless back on the air, then *ask Dilys about the sea chest* in the wireless room.', '0, 4, 0, 6: their wedding day, the sixth of April, month first.'],
      solve: { do: 'place:amos_notebook:bunkroom place:wedphoto:bunkroom set:chest_open sfx:unlock', say: 'The wheels click round to 0-4-0-6 and the hasp drops open. Inside: Amos’s good shore suit, folded, and a smell of camphor — and on top, put there in a hurry by the look of it, a little black pocketbook and a wedding photograph.' }
    },
    flashes: {
      title: 'Flashes in the dark',
      specs: [
        { if: canReadMorse, spec: { kind: 'word', title: 'Flashes in the dark', prompt: 'Miss Rook’s marks, with Merryn’s Morse card beside them. Each group of long and short marks is one letter.', glyphs: 'morse', text: 'CAVE CLEAR', showKey: true } },
        { spec: { kind: 'word', title: 'Flashes in the dark', prompt: 'Miss Rook’s marks, long and short, a gap between letters. Merryn has a Morse card — or send her the page: she reads Morse in her sleep.', glyphs: 'morse', text: 'CAVE CLEAR', showKey: false } }
      ],
      can: 'held:flash_notes',
      hints: ['Each group of long and short marks is one letter, in Morse code. Merryn keeps a Morse card by the wireless.', 'Stand beside Merryn while she holds the card up — or just *send* her the page: she reads Morse in her sleep.', 'CAVE CLEAR.'],
      solve: { do: 'clue:flashes', all: 'C-A-V-E. C-L-E-A-R. CAVE CLEAR — flashed at ten past two from a boat lying off the rock, while the light was stopped. A question, from somebody who expected an answer from up here. And there is only one cave on Fennick: the one at the bottom of the gully.' }
    },
    page: {
      title: 'The torn page',
      spec: { kind: 'jigsaw', title: 'The torn page', prompt: 'The missing leaf of the station log, torn into six and dropped down the weight tube.', rows: 2, cols: 3, svg: PAGE_SVG },
      can: 'held:page_scraps',
      hints: ['Edges first: the red margin rule runs down the left-hand side, and the date is across the top.', 'The top row has the date and ten past two in the morning; the bottom row is seven o’clock, with Amos’s name in the bottom right corner.', 'It reads: “7.0 a.m. Low water 7.02. Going down the gully cave to see what is landed.” Put the signature bottom right and work back.'],
      solve: { do: 'take:page_scraps give:torn_page clue:page_text sfx:paper', say: 'The last scrap turns and fits.\n' + PAGE_TEXT }
    },
    morning: {
      title: 'The night, in order',
      spec: { kind: 'order', title: 'The night, in order', prompt: 'Merryn’s column of times down the slate. Put what happened beside each, first at the top.', items: MORNING, answer: ['stop', 'down', 'ladder', 'boat', 'flood', 'relief', 'jory', 'dark'], score: false },
      can: 'clue:rook_saw clue:page_text clue:hallam_boat clue:beck_noboat clue:jory_cases clue:tides',
      hints: ['Every card on your board with a time on it belongs on the slate. Start at ten past two yesterday morning; end at ten past two today.', 'The light stops; Amos goes down at low water; a man hauls up the ladder at a quarter past; at nine Hallam tells Merryn “an early boat”; the gully floods at 1.15; Jory brings you out at dusk; Jory finds the ladder gone at 7.20; the light stops again.', 'Stop, down, ladder, boat, flood, relief, Jory, dark.'],
      solve: { do: 'set:knows_morning sfx:solve', all: 'Laid out in chalk, the night tells itself. At ten past two the light stopped, and Amos found the Superintendent at the brake. At seven Amos went down the gully at low water. At a quarter past, a tall man in a long oilskin hauled the ladder up behind him and carried it off. At nine, Hallam told Merryn that Amos had gone across on an early boat — when no boat left Saltby all day — and at dusk he told you the sea had taken him off the steps. By one o’clock the gully was full. And at ten past two this morning, on Hallam’s watch, the light stopped again.' }
    }
  };

  // ================================================================ CLUES (the case board)
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  S.clues = {
    'person:hallam': person('hallam', 'Superintendent of the Board of Lights. On the rock since Wednesday; has sat the middle watch since Merryn’s fall.'),
    'person:jory': person('jory', 'The supply boatman. Brought you out at dusk; can’t get home in the gale.'),
    'person:rook': person('rook', 'Counting the migration from the gallery. Forbidden the gully by the Superintendent.'),
    torn_log: { title: 'The torn log', kind: 'thing', icon: 'stationlog', nouns: 'log', text: 'The station log’s page for the 17th, torn out close to the spine, in a hurry. The last entry left is the first watch of the 16th.' },
    hallam_boat: { title: '“An early boat”', kind: 'word', text: 'Merryn: at nine yesterday morning the Superintendent told her Amos had “gone across on an early boat.” Nothing came out to the rock all day.' },
    hallam_sea: { title: '“The sea had him”', kind: 'word', npc: 'hallam', text: 'Hallam, to you: the sea took Amos off the landing steps at first light. He says he has informed the Board.' },
    amos_pipe: { title: 'Amos’s pipe', kind: 'thing', icon: 'briar', text: 'Amos’s briar pipe, lying in the thrift by the bare ladder stanchions at the gully head — nowhere near the landing steps.' },
    amos_notes: { title: 'Amos’s pocketbook', kind: 'word', npc: 'amos', icon: 'pocketbook', text: 'In shorthand: the light stopped at 2.10 a.m. on the 3rd and the 9th, two minutes each, both on Hallam’s watch. “The brake was ON. Who is it for? Not a word to the Board till I know. The Board is H.”' },
    beck_noboat: { title: 'No boat from Saltby', kind: 'word', npc: 'beck', text: 'Coxswain Beck: nothing left Saltby yesterday morning. Jory’s launch lay on her mooring till four. Nobody told the lifeboat or the Board that Amos was missing.' },
    rook_jory: { title: 'A lamp at the gully head', kind: 'time', npc: 'rook', text: 'Miss Rook, from the gallery: at 7.20 last evening a short, square man in a jacket took a lamp to the gully head and stood at the stanchions.' },
    dark: { title: 'Two minutes of dark', kind: 'time', text: 'At 2.10 this morning, in the gale, the light stopped for two minutes — on Hallam’s watch. Hallam: “The weight jammed. I’ve freed it.”' },
    brake_marks: { title: 'The brake pin', kind: 'thing', text: 'The clockwork’s brake pin is bright and the teeth beside it freshly scored: shoved home by hand, hard. Nothing jammed.' },
    flashes: { title: 'CAVE CLEAR', kind: 'word', icon: 'birdnotes', text: 'While the light was stopped, a boat off the rock flashed CAVE CLEAR in Morse. Miss Rook wrote it down.' },
    lie_jory_gully: { title: 'Jory’s boot heel', kind: 'lie', npc: 'jory', text: 'Said he never left the boathouse last evening — with the red weed that grows only in the gully on his boot heel.' },
    jory_cases: { title: 'Brandy in the cave', kind: 'word', npc: 'jory', text: 'Jory: brandy was landed in the gully cave on the night of the 9th, for him to carry ashore. At 7.20 last evening the ladder was already gone from its stanchions.' },
    page_text: { title: 'The torn page', kind: 'thing', icon: 'logleaf', text: 'Amos, the 17th: “2.10 a.m. Supt. H. at the clockwork with his hand on the brake. … 7.0 a.m. Low water 7.02. Going down the gully cave to see what has been landed there.”' },
    lie_hallam_morning: { title: 'Hallam’s hands', kind: 'lie', npc: 'hallam', text: 'Said he was asleep in his bunk until after eight yesterday — and both his palms are rope-burned raw.' },
    hallam_walk: { title: 'A turn round the rock', kind: 'word', npc: 'hallam', text: 'Hallam admits it: he was out on the rock before seven yesterday, in his oilskin, “for the air.” He says he went nowhere near the gully.' },
    oilskin: { title: 'A long oilskin', kind: 'thing', text: 'Hallam’s Board-issue oilskin, black, to the ankles: the only long coat on the rock. A horn button is torn from its storm flap.' },
    lie_rook_morning: { title: 'Miss Rook’s tag', kind: 'lie', npc: 'rook', icon: 'specimentag', text: 'Said she was in her camp bed until nine yesterday — but her own specimen tag puts her at the gully head at 7.10.' },
    rook_saw: { title: 'The man at the gully head', kind: 'word', npc: 'rook', text: 'Miss Rook: at 7.15 yesterday a tall man in a long black oilskin hauled up the gully ladder, coiled it, and carried it off toward the landing.' },
    tides: { title: 'The tides', kind: 'time', icon: 'tidecard', text: 'Low water 7.02 a.m. and 7.28 p.m. on the 17th, high water 1.15 p.m. and 1.40 a.m., low water 7.54 a.m. on the 18th. The gully cave is dry only near low water; its inner shelf, never wet.' },
    ladder_found: { title: 'The gully ladder', kind: 'thing', icon: 'ropeladder', text: 'The gully ladder, hidden under Jory’s nets in the boathouse.' },
    amos_found: { title: 'Amos’s story', kind: 'word', npc: 'amos', text: 'Amos went down at 7.02. While he counted six cases of brandy, the ladder went up the rock behind him; he saw only the hem of a long coat.' }
  };

  S.notes = {
    chest_code: { title: 'Amos’s number', text: 'Dilys, on the wireless: “Our wedding day. The sixth of April, month first, like a ship’s log: oh-four, oh-six.”' },
    tides: { title: 'The tide table', text: TIDE_TEXT }
  };

  // ================================================================ TWO PAIRS OF HANDS
  S.holds = {
    aerial: {
      parts: ['lead', 'set'], if: '!radio_on',
      wait: { A: 'You strip the broken ends with the pliers, twist them together, and hold the join hard against the bracket while the wind tries to take it. Down in the wireless room, Merryn has to tune the set while you hold it — nothing comes through until she does.', B: 'You turn the dials. Nothing but hiss: somebody has to join the aerial up on the gallery and hold it.' },
      all: 'Down the wire, faint, then stronger, comes a crackle — and then a voice, slow and deep, through the static: “Fennick, Fennick, this is Saltby lifeboat. Where have you been all day? Over.” The wireless is on the air. (Up on the gallery, the join gets a lashing of marline, and it holds.)',
      do: 'set:radio_on bsfx:click'
    },
    engine: {
      parts: ['crank', 'lever'], if: 'ch>=2 !fog_on together',
      wait: { A: 'You fit the starting handle and lean on it. The engine won’t budge — she won’t turn over with her valves shut. Somebody has to hold the little decompression lever up while you swing.', B: 'You hold the lever up. Somebody has to swing the starting handle.' },
      no: 'You both need to be in the engine room for this: one on the handle, one on the lever.',
      all: 'Merryn holds the lever up; you swing the handle — once, twice, three times, faster — and she drops the lever. The engine coughs, catches, and settles to a thump; the second follows. The receivers fill, and out on the rock the fog signal gives its first great groan. Two minutes later, another.',
      do: 'set:fog_on bsfx:foghorn'
    },
    weight: {
      parts: ['wind', 'reach'], actor: 'reach', if: 'ch>=3 !scraps_out',
      wait: { A: 'You wind the weight right up to the top of its tube and hold the handle there, with your whole weight on it, while it tries to run back. Down in the engine room, Merryn’s hatch opens on the bottom of that tube — she has to reach in now.', B: 'You open the hatch. The weight hangs in the mouth of the pit: it has to be wound up clear from the watch room first.' },
      all: 'Up the tube, hollow and far off, comes Merryn’s voice: “Hold it — hold it — got it!” And then: “Paper! A fistful of it, torn small and greasy. Ruled lines. It’s the log.” You let the weight back down, gently.',
      do: 'set:scraps_out give:page_scraps bsfx:paper'
    },
    winch: {
      parts: ['lever', 'valve'], actor: 'lever', if: 'amos_slung !amos_safe',
      wait: { A: 'You put your hand on the crab’s lever. It won’t move — no air. Merryn has to open the air valve in the engine room before it will turn.', B: 'You put your hand on the air valve. Somebody has to be at the crab when you open it.' },
      all: 'Merryn opens the air valve; you ease the crab’s lever over. The drum turns, coughing air, the wire comes up taut — and slowly, slowly, swinging against the gully wall, Amos Tregar comes up out of the dark in the safety belt, gray as the rock and hanging on. You get him over the lip and onto the thrift, and then, his arm over your shoulders, across the yard to the kitchen, where Merryn has the range roaring and every blanket on the station warming at it.',
      do: 'set:amos_safe go:kitchen tgo:kitchen bsfx:success'
    }
  };

  // ================================================================ WHAT HAPPENS, WHEN
  var FINALE_TEXT = 'Merryn bangs a spoon on the range until the kitchen is quiet. Everyone is here now: Amos in his blankets with the cat on his knees, Jory by the door with his cap in his hands, Miss Rook at the window, and the Superintendent at the end of the table, sitting very straight.\n@amos: Well, Keeper. You’ve been up all night on my rock. Tell us: who, and how, and why?\n(When you’re ready: *accuse*, or use the button above the story. Merryn will give her own answer after yours.)';
  S.triggers = [
    // Merryn tells what she knows: a chat from her lane may carry a clue (see S.bot).
    { id: 'merryn_says', who: 'B', repeat: true,
      if: function (St, ctx) { var e = ctx && ctx.ev; return !!(e && e.type === 'chat' && e.clue && S.clues[e.clue] && !St.clues[e.clue]); },
      do: function (ctx) { ctx.clue(ctx.ev.clue, 'B'); } },
    // the player signals or chats: Merryn answers (once each, see S.bot)
    { id: 'a_ping', who: 'A', if: function (St, ctx) { return !!(ctx && ctx.ev && ctx.ev.type === 'ping') && !St.pf.A.pinged; }, do: 'pset:pinged' },
    { id: 'a_chat', who: 'A', if: function (St, ctx) { return !!(ctx && ctx.ev && ctx.ev.type === 'chat') && !St.pf.A.chatted; }, do: 'pset:chatted' },
    { id: 'met', who: 'A', if: 'ch=0 together joined !met_merryn', do: 'set:met_merryn',
      say: 'At the kitchen table, one foot up on a crate and strapped in a splint, sits a young woman in a keeper’s smock with the sleeves rolled up: the assistant keeper. The station log lies open under her hand, and the cat is asleep on the other.' },
    { id: 'ch1', if: 'ch=0 met_merryn clue:torn_log met:hallam seen:lantern', do: 'ch:1' },
    { id: 'ch2', if: 'ch=1 radio_on solved:chest clue:amos_notes met:jory met:rook', do: 'ch:2 set:gale' },
    { id: 'dark', who: 'A', if: 'ch=2 fog_on !dark2 in:gallery|in:lantern', do: 'set:dark2 bsfx:hush',
      all: { A: 'Then the light stops. The great lens slows on its bed of mercury — and stands still. The beam that has swept round all night hangs out over the sea in one fixed white bar, pointing southwest at nothing, and all round the rest of the tower is darkness. Below your feet the clockwork has gone silent. It is ten past two.',
        B: 'The kitchen window goes dark, and stays dark. The beam that sweeps across it every fifteen seconds has stopped coming round. It is ten past two.' } },
    { id: 'light_a', who: 'A', if: 'dark2 !light_again in:watchroom', do: 'set:light_again clue:dark sfx:clock',
      say: 'The Superintendent is standing at the clockwork with his back to you. As you come in, his hand comes away from the brake lever; the clockwork begins to tick, and above your head the lens begins to turn.\n@hallam: Jammed. The weight jammed in the tube. I’ve freed it. Two minutes, no harm done. Enter it in the log, Keeper, if you like.' },
    { id: 'light_b', who: 'A', if: 'dark2 !light_again !in:gallery !in:lantern', do: 'set:light_again clue:dark',
      say: 'High above you, the beam comes swinging round again. From the top of the stair comes the Superintendent’s voice: “Jammed! The weight jammed. Freed it now — no harm done.”' },
    { id: 'ch3', if: 'ch=2 fog_on light_again solved:flashes clue:jory_cases', do: 'ch:3' },
    { id: 'ch4', if: 'ch=3 solved:page clue:hallam_walk clue:rook_saw', do: 'ch:4 clr:gale' },
    { id: 'amos_seen', who: 'A', if: 'in:cave !amos_seen', do: 'set:amos_seen sfx:reveal', say: 'He opens his eyes in the lamplight, and his lips move. It’s Amos Tregar — alive.' },
    { id: 'finale', if: 'ch=4 amos_safe solved:morning !finale', do: 'set:finale', all: FINALE_TEXT }
  ];

  // ================================================================ GOALS (the Notes tab) and HINTS
  // Each stage has a goal g_<x> and a hint h_<x>; the hints are ordered so the first that holds is
  // the earliest open goal of the chapter.
  S.goals = [
    { id: 'g_kitchen', if: 'isA ch=0', text: 'Find out who’s keeping the light. (The kitchen is west of the yard.)', done: 'met_merryn' },
    { id: 'g_log', if: 'isA ch=0', text: 'Read the station log.', done: 'clue:torn_log' },
    { id: 'g_hallam0', if: 'isA ch=0', text: 'Find the Superintendent, up the tower.', done: 'met:hallam' },
    { id: 'g_lantern', if: 'isA ch=0', text: 'Climb to the lamp room.', done: 'seen:lantern' },
    { id: 'g_aerial', if: 'isA ch=1', text: 'Get the wireless on the air: mend the aerial lead on the gallery while Merryn tunes the set.', done: 'radio_on' },
    { id: 'g_chest', if: 'isA ch=1', text: 'Open Amos’s sea chest, in the bunk room.', done: 'solved:chest' },
    { id: 'g_notes', if: 'isA ch=1', text: 'Get Amos’s pocketbook read.', done: 'clue:amos_notes' },
    { id: 'g_meet1', if: 'isA ch=1', text: 'Meet everyone on the rock: Jory, and the woman on the gallery.', done: 'met:jory met:rook' },
    { id: 'g_fog', if: 'isA ch=2', text: 'Start the fog signal with Merryn, in the engine room.', done: 'fog_on' },
    { id: 'g_dark', if: 'isA ch=2', text: 'Check on the light. (Take the safety line if you go out on the gallery.)', done: 'dark2' },
    { id: 'g_light', if: 'isA ch=2 dark2', text: 'Find out why the light stopped.', done: 'light_again' },
    { id: 'g_rook2', if: 'isA ch=2 dark2', text: 'Ask Miss Rook what she saw while the light was stopped.', done: 'held:flash_notes|solved:flashes' },
    { id: 'g_flash', if: 'isA ch=2 dark2', text: 'Read the flashes.', done: 'solved:flashes' },
    { id: 'g_jory', if: 'isA ch=2', text: 'Find out where Jory was last evening.', done: 'clue:jory_cases' },
    { id: 'g_hallam', if: 'isA ch=3', text: 'Find out where the Superintendent was yesterday morning.', done: 'clue:hallam_walk' },
    { id: 'g_scraps', if: 'isA ch=3', text: 'Find where the torn page went.', done: 'scraps_out|solved:page' },
    { id: 'g_page', if: 'isA ch=3', text: 'Piece the page together.', done: 'solved:page' },
    { id: 'g_rook', if: 'isA ch=3', text: 'Find out where Miss Rook was yesterday morning.', done: 'clue:rook_saw' },
    { id: 'g_ladder', if: 'isA ch=4', text: 'Find the gully ladder.', done: 'clue:ladder_found' },
    { id: 'g_rig', if: 'isA ch=4', text: 'Hang the ladder at the gully head.', done: 'ladder_rigged' },
    { id: 'g_cave', if: 'isA ch=4', text: 'Go down into the gully cave, with a lamp.', done: 'amos_seen' },
    { id: 'g_sling', if: 'isA ch=4 amos_seen', text: 'Get Amos into the safety belt, on the crab’s hook.', done: 'amos_slung|amos_safe' },
    { id: 'g_winch', if: 'isA ch=4 amos_seen', text: 'Haul him up with the crab — Merryn gives it air.', done: 'amos_safe' },
    { id: 'g_morning', if: 'isA ch=4', text: 'Put the night in order, on the kitchen slate.', done: 'solved:morning' },
    { id: 'g_accuse', if: 'isA finale', text: 'Tell them who, how and why.', done: 'me.accused' },
    { id: 'g_choose', if: 'isA confessed', text: 'Decide, with Merryn, what happens now.', done: 'ended' },
    { id: 'g_end', if: 'ch>=5', text: 'The night is over. The light is out for the day.', done: 'ended' }
  ];
  S.hints = [
    { id: 'end', if: 'ended', tiers: ['The night is over. Amos is safe, and the light goes round.'] },
    { id: 'h_choose', if: 'confessed', tiers: ['There’s no wrong answer. Talk it over with Merryn in the chat — then choose. She’ll stand by your choice.', 'Choose any of the three; Merryn will choose the same.'] },
    { id: 'h_accuse', if: 'finale', tiers: ['Make your accusation: the button is above the story. (Or *accuse*.) Name who, how and why. Merryn will give her own answer after yours.', 'Who stopped the light on the 3rd, the 9th and tonight? Who wears the only long oilskin on the rock, and has rope-burned hands? And what did Amos see him doing at ten past two?', 'Superintendent Hallam. He pulled up the gully ladder with Amos in the cave, to stop him reporting the light stopped as a signal to the smugglers.'] },
    // chapter 4
    { id: 'h_morning', if: 'ch=4 amos_safe !solved:morning', tiers: ['Everyone’s in the kitchen. The slate by the door is waiting: *use slate*.', 'If the slate says something’s missing, find it: Beck on the wireless for the boats, Merryn’s tide table, Amos’s story (*ask Amos about yesterday morning*).', 'In order: the light stops; Amos goes down; the ladder comes up; “an early boat”; high water; the relief; Jory at the gully head; the light stops again.'] },
    { id: 'h_winch', if: 'ch=4 amos_slung !amos_safe', tiers: ['Amos is on the crab’s hook. Up the ladder to the gully head, and work the crab.', '*use crab* at the gully head. Merryn opens the air valve from the engine room.'] },
    { id: 'h_sling', if: 'ch=4 amos_seen !amos_slung', tiers: ['Amos can’t climb, and you can’t carry him thirty feet up a rope ladder. The crab’s hook is hanging beside the ladder.', 'Put the safety line round him: *tie line to Amos*. (It’s on the hooks at the stair foot, if you left it there.)'] },
    { id: 'h_cave', if: 'ch=4 ladder_rigged !amos_seen', tiers: ['The ladder is down. The cave is dark.', 'Take the hurricane lamp from the stair foot, then go *down* the ladder from the gully head.'] },
    { id: 'h_rig', if: 'ch=4 clue:ladder_found !ladder_rigged', tiers: ['The ladder belongs on the stanchions at the gully head, east of the yard.', 'Carry it to the gully head and *hang ladder*.'] },
    { id: 'h_ladder', if: 'ch=4 !clue:ladder_found', tiers: ['Low water is at 7.54. The gully ladder is gone — but nobody carries thirty feet of wet rope far.', 'Miss Rook saw it carried off toward the landing. What’s near the landing?', 'In the boathouse: *search nets*.'] },
    // chapter 3
    { id: 'h_hallam', if: 'ch=3 !clue:hallam_walk', tiers: ['The Superintendent is drying his coat in the kitchen. He told Merryn that Amos went across on a boat, and he told you the sea had him. Where was he himself at seven yesterday morning?', 'Go to the kitchen and *watch Hallam* while Merryn asks him about yesterday morning — and keep your eyes on his hands.', 'Once you’ve caught him out, ask him again: *ask Hallam about yesterday morning*. (Amos’s torn page would loosen his tongue, too.)'] },
    { id: 'h_scraps', if: 'ch=3 !solved:page !scraps_out', tiers: ['If you tore a page out in the watch room and wanted it gone in a hurry, where would you put it?', 'The weight tube runs down the middle of the tower into a pit behind the little hatch in the engine room. The weight hangs in the way.', 'In the watch room, *wind clockwork* and hold it there; Merryn reaches into the pit from the engine room.'] },
    { id: 'h_page', if: 'ch=3 !solved:page', tiers: ['Merryn has found the torn page — in pieces. She’ll send them along the message line, if she hasn’t already.', '*read scraps*, and fit them together: the red margin on the left, the date across the top.'] },
    { id: 'h_rook', if: 'ch=3 !clue:rook_saw', tiers: ['Miss Rook said she was in her camp bed until nine yesterday. Was she?', 'She’s in the bunk room. *show tag to Rook* — the specimen tag from the gully head — or ask her about yesterday morning once you know what Amos wrote.'] },
    // chapter 2
    { id: 'h_jory', if: 'ch=2 fog_on light_again solved:flashes !clue:jory_cases', tiers: ['Jory is sheltering in the kitchen. Where was he last evening?', 'Go to the kitchen with Merryn and *ask Jory about his evening* — she’ll watch his face. Or ask Miss Rook first whether she saw anyone at the gully head.'] },
    { id: 'h_flash', if: 'ch=2 fog_on light_again !solved:flashes held:flash_notes', tiers: ['Miss Rook’s marks are Morse code. Merryn has a Morse card.', 'Read the page with Merryn holding the card up — or *send* her the page and she’ll read it herself.', 'CAVE CLEAR.'] },
    { id: 'h_rook2', if: 'ch=2 fog_on light_again !solved:flashes', tiers: ['Miss Rook was out on the gallery when the light stopped. She writes down everything.', 'On the gallery: *ask Rook about the dark*.'] },
    { id: 'h_light', if: 'ch=2 dark2 !light_again', tiers: ['The light has stopped. Who is on watch?', 'Go down to the watch room, where the clockwork is.'] },
    { id: 'h_dark', if: 'ch=2 fog_on !dark2', tiers: ['In weather like this the light wants watching. Go up to the lamp room.', 'Take the safety line from the stair foot, then go up to the lamp room and out onto the gallery.'] },
    { id: 'h_fog', if: 'ch=2 !fog_on', tiers: ['You can’t see the Saltby lights: by the Board’s rules that’s thick weather, and the fog signal must sound.', 'Go to the engine room (west of the kitchen) and *turn handle*. Merryn holds the lever.'] },
    // chapter 1
    { id: 'h_meet1', if: 'ch=1 radio_on solved:chest clue:amos_notes', tiers: ['Have you met everyone on the rock?', 'Jory is in the boathouse with his launch, and Miss Rook is out on the gallery. *talk to* them both.'] },
    { id: 'h_notes', if: 'ch=1 radio_on solved:chest !clue:amos_notes', tiers: ['Amos’s pocketbook is in shorthand. You can’t read a word of it. Merryn can.', '*send pocketbook*, or *show pocketbook to Merryn* when she’s with you.'] },
    { id: 'h_chest', if: 'ch=1 radio_on !solved:chest', tiers: ['Amos’s sea chest is in the bunk room, under his bunk. It has a number lock.', 'Amos uses one number for everything. In the wireless room: *ask Dilys about the sea chest*.', 'The code is 0406.'] },
    { id: 'h_aerial', if: 'ch=1 !radio_on', tiers: ['Merryn needs the aerial mended up on the gallery before the wireless will work. She has sent you her pliers.', 'Go up to the lamp room, *out* onto the gallery, and mend it there: *fix aerial*. Merryn tunes the set at the same time.'] },
    // chapter 0
    { id: 'h_kitchen', if: 'ch=0 !met_merryn', tiers: ['Nobody came down to meet the boat. Go up to the yard and find whoever is keeping the light.', 'From the yard, the kitchen door is west.'] },
    { id: 'h_log', if: 'ch=0 !clue:torn_log', tiers: ['Merryn has the station log. Read it.', '*read log* — standing beside her, or while she holds it up for you.'] },
    { id: 'h_hallam0', if: 'ch=0 !met:hallam', tiers: ['There’s a Superintendent on the rock. He’s up the tower, in the watch room.', 'From the yard go *north*, then *up* and *up*, and *talk to Hallam*.'] },
    { id: 'h_lantern', if: 'ch=0 !seen:lantern', tiers: ['Every new keeper climbs to the light first.', 'From the watch room, go *up* to the lamp room.'] }
  ];

  // ================================================================ THE ACCUSATION
  var HOWS = [
    { id: 'ladder', label: 'Pulled up the gully ladder while Amos was in the cave' },
    { id: 'steps', label: 'Pushed Amos off the landing steps into the sea' },
    { id: 'boat', label: 'Took Amos off the rock in a boat' },
    { id: 'lure', label: 'Sent Amos down the gully on a false errand' }
  ];
  var WHYS = [
    { id: 'signal', label: 'To keep the light signal to the smugglers a secret' },
    { id: 'cache', label: 'To keep the brandy in the cave for themselves' },
    { id: 'birds', label: 'To hide a forbidden specimen' },
    { id: 'grudge', label: 'Out of an old grudge against the principal keeper' }
  ];
  function labelOf(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label; return id || '—'; }
  function lc(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  var CONFESSION = 'The Superintendent sits very still. Then he takes his hands out of his lap and lays them on the table, palms up, raw across the middle, and looks at them as if they belonged to somebody else.\n' +
    '@hallam: Forty pounds a dark night. That was the price of two minutes. A boat lies off the rock at ten past two; if the light stops, the cave is clear and they land; if it turns, they go home. Who would ever know? The light stops for two minutes in a gale, and a superintendent writes “weight jammed” in the log, and the Board nods.\n' +
    '@hallam: Tregar knew. He wrote it in the log, and then he wrote where he was going. I read it at ten past seven, and I went along the path and I pulled the ladder up. I told myself the inner shelf was above all tides. I told myself I would put it back at the next low water, when the Gannet had gone with me aboard her, and somebody would find him. And then the gale came, and you came, and the girl would not stop looking at me.\n' +
    '@amos: Twenty-four hours, Superintendent. With the light going round over my head.\n' +
    '@hallam: Yes. I know. I could see it, too.\n' +
    'Nobody says anything for a while. The fog signal has stopped; the kettle hasn’t.\n' +
    'Merryn looks at you across the kitchen.\n' +
    'One thing left, and it’s for the two of you to settle — Amos says so; it was your watch: what happens now. You both have to choose the same.';
  S.accuse = {
    if: 'finale', notYet: 'Not yet. Amos is somewhere on this rock, and nobody will listen to a story with the end missing.',
    suspects: ['hallam', 'jory', 'rook'],
    hows: HOWS, whys: WHYS,
    answer: { who: 'hallam', how: 'ladder', why: 'signal' },
    reveal: function (ctx) {
      var S2 = ctx.S, acc = S2.accuse;
      var line = function (pl) {
        var a = acc[pl] || {};
        var who = S.npcs[a.who] ? S.npcs[a.who].name : 'no one';
        return S2.p[pl].name + ' names ' + who + ': ' + lc(labelOf(HOWS, a.how)) + ' — ' + lc(labelOf(WHYS, a.why)) + '.';
      };
      ctx.all('Amos sets his cup down on the table. Everyone looks at the two of you.\n\n' + line('A') + '\n' + line('B'));
      var ans = S.accuse.answer, a = acc.A || {};
      var right = a.who === ans.who && a.how === ans.how && a.why === ans.why;
      if (right) ctx.all('@amos: That’s it. All of it. You’d make a keeper, {A}.');
      else if (a.who === ans.who) ctx.all('@amos: The right man. Merryn has the rest of it: the ladder, pulled up behind me — and two minutes of dark for a boat that was waiting on it.');
      else ctx.all('@amos: No — not ' + (S.npcs[a.who] ? S.npcs[a.who].name : 'that') + '. Merryn has it. ' + (a.who === 'jory' ? 'Jory carries what he’s given, and the ladder was gone before he ever came up the path.' : a.who === 'rook' ? 'Miss Rook was lying in the thrift with a petrel in her pocket, watching it happen.' : '') + ' Look at the Superintendent’s hands.');
      ctx.all(CONFESSION);
      ctx.act('set:confessed');
    }
  };

  // ================================================================ THE CHOICE & EPILOGUE
  var EPILOGUE = {
    lifeboat: 'Merryn calls Saltby before anyone can argue. The lifeboat comes out at noon on a long gray swell, with Coxswain Beck at the wheel, two constables in the well looking green, and Dilys Tregar in the bow with a basket she won’t let anyone else carry. The Superintendent goes down the landing steps between the constables without a word. Jory goes too, and the six cases after him, stenciled SALT COD to the last. The boat that flashed CAVE CLEAR is taken off the Saltby bar three nights later, waiting for a light to stop that never stops again.',
    log: 'You write it in the log, in your own hand, under Amos’s torn stub: every hour of the night, from the relief at dusk to the slate at dawn, signed {A}, Relief Keeper. Amos reads it through twice and countersigns it. The log goes ashore in Jory’s launch with the Superintendent sitting very straight beside it, and the Board — which is not, after all, only one man — reads every word. There is an inquiry in Saltby that runs to three weeks and a column in every paper on the coast. They put the page you pieced together under glass.',
    jory: 'Jory takes them ashore himself, in the Gannet, on the afternoon tide: Amos wrapped in blankets in the stern, and the Superintendent in the bow with Jory’s eye on him all the way. At the harbor wall Jory walks straight up to the excise office with his cap in his hand and tells them everything: the cases, the cave, the dark nights, the boat. He loses the launch for a year. He keeps his liberty. The boat that flashed CAVE CLEAR is waiting for its light three nights later, and the excise cutter is waiting for the boat.'
  };
  S.choices = {
    if: 'confessed',
    title: 'What happens now?',
    options: [
      { id: 'lifeboat', label: 'Call the lifeboat, now', sub: 'Beck brings the police out on the noon tide. Everything and everyone goes ashore.' },
      { id: 'log', label: 'Write it all in the log', sub: 'Amos’s rule: everything goes in the log. Let the Board read it.' },
      { id: 'jory', label: 'Let Jory carry the word', sub: 'He takes them ashore in the Gannet — and tells the excise men all he knows.' }
    ],
    done: function (ctx) {
      var St = ctx.S, c = St.choice.A;
      ctx.all(EPILOGUE[c] || EPILOGUE.log);
      var extra = [];
      if (St.flags.amos_tea) extra.push('Amos says it was Merryn’s tea that did it, too much sugar and all, and nobody contradicts him.');
      if (St.flags.pipe_back) extra.push('He smokes his briar pipe on the gallery that evening, for the first time in two days, and pronounces it improved by the rain.');
      if (St.clues.rook_saw) extra.push('Miss Rook writes to the Society, and confesses her petrel. They make her a Fellow.');
      ctx.all('Amos’s ankle mends before Merryn’s does, which she considers a personal insult. The Board sends out a new superintendent in the spring, a quiet woman who sits no watches at all.' + (extra.length ? ' ' + extra.join(' ') : ''));
      ctx.all('And every night that winter, at ten past two, Fennick Light goes round — and round — and round.');
      ctx.act('ch:5 end');
    }
  };

  // ================================================================ THINGS PEOPLE TRY
  function nameOf(ctx, o) {
    if (!o) return null;
    var e = o.t === 'item' ? S.items[o.id] : o.t === 'feat' ? S.features[o.id] : o.t === 'npc' ? S.npcs[o.id] : null;
    if (!e) return null;
    return o.t === 'npc' || e.proper ? e.name : 'the ' + e.name;
  }
  // A reply for a verb that doesn't do anything here, with or without an object ({it}).
  function fun(none, some) {
    return function (ctx) {
      var nm = nameOf(ctx, ctx.ev && ctx.ev.o);
      ctx.to(ctx.me, nm && some ? some.replace(/\{it\}/g, nm).replace(/\{It\}/g, nm.charAt(0).toUpperCase() + nm.slice(1)) : none);
      ctx.act('pset:tried');
    };
  }
  S.verbs = {
    call: fun('“Amos!” you shout. The wind takes it off your lips and throws it out to sea. Nothing comes back.', 'You shout at {it}. The wind takes most of it.'),
    play: fun('You whistle a few bars. Old keepers say whistling on a rock calls up the wind. It seems to have worked.', 'You hum at {it}. The wind hums back, louder.'),
    jump: fun('You jump on the spot to get some feeling back into your feet. Your boots ring on the stone.', 'You think about jumping on {it}, and think better of it.'),
    dance: fun('You do a little shuffle to keep warm. Somewhere, a gull laughs.', 'You dance with {it}. It leads.'),
    swim: fun('In that sea? You’d last about as long as a match.', 'Not in {it}. Not tonight.'),
    sleep: fun('Not tonight. Nobody on this rock is sleeping tonight.', 'Not on {it}. Not tonight.'),
    eat: fun('There’s fried bread in the kitchen, if Merryn hasn’t given it all to the cat.', 'You’d better not eat {it}.'),
    drink: fun('There’s tea in the kitchen. There is always tea in the kitchen.', 'Better not drink {it}. There’s tea in the kitchen.'),
    kick: fun('You kick at the air. The air takes no notice.', 'You kick {it}. Your toes complain; {it} doesn’t.'),
    hit: fun('You thump your fist into your palm. It helps, a little.', 'You thump {it}. It’s been thumped by better.'),
    hug: fun('You hug yourself against the cold. It doesn’t help much.', 'You give {it} a hug. It’s that kind of night.'),
    kiss: fun('You blow a kiss to the mainland. The wind carries it the wrong way.', 'You kiss {it}. Nobody saw. Probably.'),
    laugh: fun('You laugh, a bit wildly. The wind laughs louder.', 'You laugh at {it}. It doesn’t mind.'),
    cry: fun('You take a moment. The spray hides it.', 'You take a moment over {it}.'),
    think: fun('You think it over. Saying it to Merryn helps — start a line with a quote mark: *“I think…*', 'You think about {it}. Examining it might tell you more: *x* it.'),
    smile: fun('You smile into the wind. It’s good for the face.', 'You smile at {it}.'),
    nod: fun('You nod, as if the tower had asked you something.', 'You nod at {it}.'),
    sit: fun('You sit for a moment and get your breath. The rock goes on humming under you.', 'You sit on {it} for a moment and get your breath.'),
    wave: fun('You wave. (To wave to Merryn from anywhere, use “Wave” in the Chat. Or *signal*.)', 'You wave at {it}.'),
    knock: fun('You knock on the nearest wall. Granite, six feet thick. It doesn’t knock back.', 'You knock on {it}. Nobody answers.'),
    climb: fun('There’s nothing to climb here. The stair is for going *up* and *down*.', 'You can’t climb {it}.'),
    pray: fun('You say a keeper’s prayer: for the light, for the boats, for whoever’s out there. It’s a long list tonight.', 'You say a word for {it}.'),
    clap: fun('You clap your hands together against the cold. Your fingers come back, slowly.', 'You clap at {it}. Nothing happens, politely.'),
    hold: fun('You hold on to the nearest rail out of habit. On a rock, you always hold on.', 'You keep a hand on {it}. Nothing happens.'),
    feel: fun('Cold. Everything on this rock is cold.', 'You put a hand on {it}. Cold, and damp, like everything else.'),
    ring: fun('There’s nothing here to ring. The fog signal does all the ringing on Fennick.', 'You can’t ring {it}.')
  };

  // ================================================================ OPENING
  S.onStart = { say: 'Fennick Rock, six miles out from Saltby, at dusk on the 17th of October, 1936. Jory’s launch has put you ashore on the landing with your sea bag, a Board telegram in your pocket, and a gale coming up behind you.\nThe light at the top of the tower has just come on, turning. But nobody came down to meet the boat.\n(Tap a thing, a person or a way out — or type what you want to do, in plain words: *read telegram*, *north*. Any time you’re stuck, ask for a *hint*.)' };
  S.onJoin = [
    { if: 'B.bot', say: 'You’re Merryn, the assistant keeper of Fennick Rock, with a broken ankle and the station log. (This lane is played by the bot.)' },
    { say: 'You’re the assistant keeper of Fennick Rock, with a broken ankle up on a crate in the kitchen and the station log under your hand. Amos Tregar has been gone since morning, and the relief keeper, {A}, has just come ashore. You can’t climb: the kitchen, the wireless room and the engine room are yours.' }
  ];
  S.noSend = { if: 'in:cave|tin:cave', say: 'The message line runs from the gallery to the kitchen window. It doesn’t go down holes in the rock.' };
  S.hush = {
    lost: 'A squall comes down on the rock like a lid, and the message line goes slack. You can’t reach {them} for the moment. Whatever you do now, you do alone.',
    found: 'The squall passes, the message line jerks taut again — and {them} is back.',
    alone: 'You’re on your own in the squall for a moment. What you do still counts; {them} will catch up.'
  };

  // ================================================================ MERRYN, THE ASSISTANT KEEPER (keepers-bot.js)
  // Conditions are evaluated as B: me./has:/in: are Merryn; them./thas:/tin: are the player.
  // Every rule re-checks its condition when it is played (Bot.ok), so a stale move is dropped.
  function bc(ctx, c) { return ctx.g.cond('B', c); }
  function holdOf(St, pl) { var h = St.p[pl].hold; return h ? h.g + ':' + h.p : ''; }
  // Where Merryn wants to be: her half of a job first, then wherever the questions are, then her post.
  function wantRoom(St) {
    var ah = holdOf(St, 'A'), a = St.p.A.room, F = St.flags, C = St.clues, ch = St.ch;
    if (ah === 'engine:crank' || ah === 'weight:wind' || ah === 'winch:lever') return 'engine';
    if (ah === 'aerial:lead') return 'wireless';
    if (ch === 2 && a === 'kitchen' && !C.jory_cases) return 'kitchen';
    if (ch === 3 && a === 'kitchen' && !C.hallam_walk) return 'kitchen';
    if (F.radio_on && C.amos_notes && !C.beck_noboat && ch <= 4) return 'wireless';
    if (ch === 0) return 'kitchen';
    if (ch === 1) return 'wireless';
    if (ch === 2) return F.fog_on ? 'kitchen' : 'engine';
    if (ch === 3) return F.scraps_out ? 'kitchen' : 'engine';
    if (ch === 4) return F.amos_safe ? 'kitchen' : 'engine';
    return 'kitchen';
  }
  function goRule(room, label) {
    return { id: 'go_' + room, repeat: true, after: 900,
      if: function (St) { return !St.ended && wantRoom(St) === room && St.p.B.room !== room; },
      ev: { type: 'go', to: room, text: 'go to ' + label } };
  }
  function act(v, t, id, extra) { var e = { type: 'act', v: v, o: { t: t, id: id } }; for (var k in extra || {}) e[k] = extra[k]; return e; }
  function says(clue, text) { return { type: 'chat', text: text, clue: clue }; }
  // Things that are the player's: handed back in person, or sent along the line.
  function giveBack(item, cond) {
    return [
      { id: 'give_' + item, repeat: true, if: 'has:' + item + ' together' + (cond ? ' ' + cond : ''), ev: { type: 'give', item: item, to: 'partner' } },
      { id: 'send_' + item, repeat: true, if: 'has:' + item + ' apart !tin:cave' + (cond ? ' ' + cond : ''), ev: { type: 'send', item: item } }
    ];
  }
  // The notebook is in Merryn's hands, or the player is holding it up for her.
  function notebookInReach(St) { var at = St.items.amos_notebook; return !St.clues.amos_notes && (at === 'B' || (at === 'A' && St.p.B.peek === 'amos_notebook')); }
  function morseCardUp(St) { return St.items.flash_notes === 'A' && !St.solved.flashes && St.items.morse_card === 'B' && St.p.A.peek !== 'morse_card' && St.p.A.room !== St.p.B.room; }
  function watchJory(St, ctx) { return St.p.B.watching !== 'jory' && bc(ctx, 'ch=2 in:kitchen tin:kitchen here:jory !caught:jory_gully !clue:jory_cases'); }
  function askHallam(St, ctx) { return St.p.A.watching === 'hallam' && bc(ctx, 'ch=3 in:kitchen tin:kitchen here:hallam !caught:hallam_morning !clue:hallam_walk'); }
  function aChose(St) { return !!St.flags.confessed && !!St.choice.A && St.choice.B !== St.choice.A && !St.ended; }
  var CHOSE = {
    lifeboat: 'Then I’m calling Beck. Right now, before anyone thinks better of it.',
    log: 'In the log, then — every word. Amos’s rule.',
    jory: 'Jory, then. He owes Amos that much — and he knows the boat.'
  };
  var ACCUSE_SAME = 'Hallam: he stopped the light for the boat, and when Amos caught him at it he pulled the ladder up on him. I say the same.';
  S.bot = {
    face: 'merryn',
    player: 'B', name: 'Merryn', join: 'Merryn',
    rules: [
      // the player signals or chats: she answers
      { id: 'wave_back', if: 'them.pinged', ping: 'emote:wave' },
      { id: 'chat_back', if: 'them.chatted', after: 1200, chat: 'I’m here. Keep talking — it beats listening to the wind.' },

      // chapter 0: the relief
      { id: 'call0', if: 'ch=0 !met_merryn seen:yard', after: 1400, chat: 'Hello? Whoever’s in the yard — kitchen door, on your left; I can’t come to you.' },
      { id: 'call0_ping', if: 'ch=0 !met_merryn seen:yard', ping: 'here' },
      { id: 'hello', if: 'met_merryn', chat: 'You’ll be the relief — Merryn, assistant keeper. Don’t look at the ankle; everybody looks at the ankle.' },
      { id: 'boat_story', if: 'met_merryn', after: 1500, ev: says('hallam_boat', 'At nine yesterday the Superintendent came down and told me Amos had “gone across on an early boat.” No boat came near this rock all day — I’ve watched.') },
      { id: 'log_chat', if: 'met_merryn !clue:torn_log', after: 1200, chat: 'And look at the log. Somebody’s been at it.' },
      { id: 'show_log', if: 'met_merryn !clue:torn_log has:logbook', ping: 'look', target: { t: 'item', id: 'logbook' } },
      { id: 'two_stories', if: 'clue:hallam_sea clue:hallam_boat', after: 1300, chat: 'Off the steps, he tells you; gone across on a boat, he told me. He can’t keep his own story straight.' },
      { id: 'pipe_chat', if: 'clue:amos_pipe', chat: 'His pipe, at the gully head? Amos never puts that pipe down — never.' },
      { id: 'up_tower', if: 'ch=0 met_merryn clue:torn_log !met:hallam', after: 1500, chat: 'Hallam’s up in the watch room, if you want to hear it from him. North across the yard, then up.' },

      // chapter 1: the aerial, the chest, the pocketbook
      { id: 'aerial_plan', if: 'ch=1 !radio_on', after: 1400, chat: 'The aerial lead’s parted up on the gallery — you mend it up there, I’ll tune the set down here. You’ll want my pliers.' },
      { id: 'set_wireless', if: 'thold:aerial:lead in:wireless !radio_on', repeat: true, ev: act('use', 'feat', 'wset') },
      { id: 'radio_chat', if: 'radio_on', after: 1200, chat: 'We’re on the air — Saltby lifeboat house, Coxswain Beck and Amos’s wife, Dilys. Nobody ashore had heard a word.' },
      { id: 'chest_hint', if: 'chest_tried !solved:chest !chest_code', after: 1300, chat: 'Amos uses one number for everything. Dilys would know it.' },
      { id: 'ask_dilys', if: 'count:chest_tries>=2 !chest_code radio_on in:wireless here:dilys', ev: act('ask', 'npc', 'dilys', { topic: 'chest' }) },
      { id: 'code_chat', if: 'chest_code !solved:chest', after: 1000, chat: 'Oh-four, oh-six — their wedding day. Of course it is.' },
      { id: 'nb_ask', if: 'thas:amos_notebook !clue:amos_notes', after: 1200, chat: 'Is that Amos’s pocketbook? It’ll be shorthand — send it here, or hold it up; he taught me to read it.' },
      { id: 'read_nb', if: notebookInReach, after: 1800, ev: says('amos_notes', 'It’s shorthand: the light stopped at ten past two on the 3rd and the 9th, both on Hallam’s watch, and Amos found the brake ON. Then: “Not a word to the Board till I know — the Board is H.”') },
      { id: 'ask_beck', if: 'radio_on clue:amos_notes !clue:beck_noboat in:wireless here:beck', after: 1200, ev: act('ask', 'npc', 'beck', { topic: 'boats' }) },
      { id: 'beck_chat', if: 'clue:beck_noboat', after: 1000, chat: 'Beck says nothing left Saltby yesterday morning — no early boat. And nobody told him Amos was missing.' },
      { id: 'meet_hint', if: 'ch=1 radio_on solved:chest clue:amos_notes !met:jory|!met:rook', after: 1600, chat: 'Have you met the others? Jory’s in the boathouse with his launch, and there’s a bird woman on the gallery — Miss Rook.' },

      // chapter 2: the gale, the fog signal, the dark
      { id: 'gale_chat', if: 'ch=2', after: 1400, chat: 'Can’t see Saltby — that’s thick weather by the rules, and that means the fog signal. Engine room, west of the kitchen: you swing the handle, I’ll hold the lever.' },
      { id: 'hold_lever', if: 'thold:engine:crank in:engine !fog_on', repeat: true, after: 800, ev: act('hold', 'feat', 'declever') },
      { id: 'fog_chat', if: 'fog_on', after: 1500, chat: 'Listen to her. Somebody ought to be up with the light in this — take the safety line from the stair foot.' },
      { id: 'dark_chat', if: 'dark2 !light_again', chat: 'The light’s stopped! Hallam has the watch — get down to the clockwork!' },
      { id: 'emote_dark', if: 'dark2 !light_again', ping: 'emote:exclaim' },
      { id: 'light_chat', if: 'light_again', after: 1300, chat: 'Two minutes, at ten past two. Same as the 3rd, same as the 9th.' },
      { id: 'brake_chat', if: 'clue:brake_marks', after: 1200, chat: 'Shoved home by hand. Weights don’t jam with the brake on.' },
      { id: 'flash_offer', if: 'light_again !held:flash_notes !solved:flashes', after: 2200, chat: 'Miss Rook was out on the gallery when it stopped. She writes down everything.' },
      { id: 'show_morse', if: morseCardUp, after: 1200, ping: 'look', target: { t: 'item', id: 'morse_card' } },
      { id: 'morse_chat', if: 'thas:flash_notes !solved:flashes', after: 600, chat: 'I’m holding up the Morse card — or send me the page. I read Morse in my sleep.' },
      { id: 'show_morse2', if: function (St) { return morseCardUp(St) && !!St.pf.A.read_flashes; }, after: 1200, ping: 'look', target: { t: 'item', id: 'morse_card' } },
      { id: 'decode_chat', if: 'has:flash_notes !solved:flashes', after: 700, chat: 'Give me a minute.' },
      { id: 'decode', if: 'has:flash_notes !solved:flashes', after: 1800, ev: { type: 'solve', pid: 'flashes' } },
      { id: 'flash_chat', if: 'solved:flashes', after: 1000, chat: 'CAVE CLEAR. A boat asking if the cave’s clear — and our light going dark to say yes.' },
      { id: 'jory_plan', if: watchJory, after: 900, chat: 'Ask Jory where he was last evening. I’ll keep my eyes on him.' },
      { id: 'watch_jory', if: watchJory, repeat: true, after: 700, ev: act('watch', 'npc', 'jory') },
      { id: 'jory_unwatched', if: 'jory_lied !caught:jory_gully !clue:jory_cases', after: 1200, chat: 'Did you believe that? Ask him again in here — I’ll watch him.' },
      { id: 'jory_caught', if: 'caught:jory_gully !clue:jory_cases', after: 1000, chat: 'His boot heel — red weed, and that only grows in the gully. Ask him again.' },
      { id: 'rook_jory_chat', if: 'clue:rook_jory !clue:jory_cases', after: 1200, chat: 'Short and square, in a jacket? That’s Jory to the life.' },
      { id: 'cases_chat', if: 'clue:jory_cases', after: 1300, chat: 'Brandy, on our rock. And the ladder already gone at twenty past seven.' },

      // chapter 3: the torn page
      { id: 'tube_idea', if: 'ch=3 !scraps_out clue:hallam_walk|!tin:kitchen', after: 1600, chat: 'If I’d torn a page out up there in a hurry, I’d drop it down the weight tube — it all ends up in the pit behind my hatch. Wind the weight right up from the watch room and hold it, and I’ll reach in under it.' },
      { id: 'hallam_plan', if: 'ch=3 !clue:hallam_walk in:kitchen tin:kitchen here:hallam !caught:hallam_morning', after: 900, chat: 'Watch Hallam. I’ll ask him where he was at seven yesterday.' },
      { id: 'ask_hallam', if: askHallam, repeat: true, after: 1200, ev: act('ask', 'npc', 'hallam', { topic: 'morning' }) },
      { id: 'hallam_unwatched', if: 'hallam_lied !caught:hallam_morning !clue:hallam_walk', after: 1300, chat: 'Asleep in his bunk, is it? Next time, *watch Hallam* while he says it.' },
      { id: 'hallam_caught', if: 'caught:hallam_morning !clue:hallam_walk', after: 1000, chat: 'His hands — rope burns, both palms. You don’t get those asleep in your bunk.' },
      { id: 'press_hallam', if: 'caught:hallam_morning !clue:hallam_walk in:kitchen here:hallam', repeat: true, after: 1500, ev: act('ask', 'npc', 'hallam', { topic: 'morning' }) },
      { id: 'walk_chat', if: 'clue:hallam_walk', after: 1200, chat: '“For the air.” In the rain, before seven, in his long coat. Right.' },
      { id: 'reach_pit', if: 'thold:weight:wind in:engine !scraps_out', repeat: true, after: 900, ev: act('reach', 'feat', 'hatch') },
      { id: 'scraps_chat', if: 'scraps_out !solved:page', after: 900, chat: 'Amos’s hand, all in pieces. You do it — I’ve only the one foot to stand on and the cat on my lap.' },
      { id: 'page_chat', if: 'solved:page', after: 1500, chat: '“I do not believe him, and I have written it here.” Oh, Amos. Seven o’clock, down the gully — so where’s the ladder?' },
      { id: 'oilskin_chat', if: 'clue:oilskin', after: 1200, chat: 'Board issue, down to the ankles: Hallam’s. Nobody else on this rock owns a long coat.' },
      { id: 'rook_saw_chat', if: 'clue:rook_saw', after: 1300, chat: 'A tall man in a long oilskin. Hauling up the ladder, with Amos at the bottom of it.' },
      { id: 'show_tides', if: 'ch>=3 clue:page_text !clue:tides has:tide_table', after: 1000, ping: 'look', target: { t: 'item', id: 'tide_table' } },

      // chapter 4: low water
      { id: 'ladder_idea', if: 'ch=4 tin:ledges !clue:ladder_found', after: 1200, chat: 'Bare stanchions? If he carried the ladder off toward the landing, it didn’t go far — thirty feet of wet rope is heavy.' },
      { id: 'tides4', if: 'ch>=4 !clue:tides', after: 1500, ev: says('tides', 'Amos’s tide table: the gully cave’s dry two hours either side of low water — and the inner shelf is above all tides. If he got up on that shelf…') },
      { id: 'ladder_chat', if: 'clue:ladder_found !ladder_rigged', after: 1000, chat: 'Under Jory’s nets? Somebody wanted it to look like Jory — hang it at the gully head, and take a lamp.' },
      { id: 'lamp_chat', if: 'ladder_rigged !amos_seen !thas:hand_lamp', after: 1300, chat: 'The hurricane lamp’s on the hooks at the stair foot. Don’t go down there in the dark.' },
      { id: 'amos_chat', if: 'amos_seen !amos_slung', after: 1200, chat: 'He’s alive? Get the safety line round him and onto the crab’s hook — I’ll give it air from here.' },
      { id: 'emote_amos', if: 'amos_seen', ping: 'emote:heart' },
      { id: 'open_valve', if: 'thold:winch:lever in:engine !amos_safe', repeat: true, after: 900, ev: act('open', 'feat', 'airvalve') },
      { id: 'safe_chat', if: 'amos_safe', after: 1200, chat: 'Amos, you stubborn old fool — by the oven with you. Ask him what happened, gently; I’ll chalk the times on the slate.' },
      { id: 'flask_give', if: 'has:flask together amos_seen', repeat: true, ev: { type: 'give', item: 'flask', to: 'partner' } },
      { id: 'flask_send', if: 'has:flask apart amos_seen !amos_safe !tin:cave', repeat: true, ev: { type: 'send', item: 'flask' } },
      { id: 'flask_chat', if: 'thas:flask !amos_tea', after: 900, chat: 'Tea for Amos. Give it to him — don’t you drink it.' },
      { id: 'slate_chat', if: 'amos_safe clue:amos_found !solved:morning', after: 1800, chat: 'The times are on the slate. Let’s put the night in order before anyone leaves this rock — *use slate*.' },

      // the end: she accuses after the player, and chooses what the player chose
      { id: 'accuse_chat', if: 'them.accused !me.accused', after: 1400, ev: function (game) {
        var a = game.state.accuse.A || {};
        return { type: 'chat', text: a.who === 'hallam' ? ACCUSE_SAME : 'Not ' + (S.npcs[a.who] ? S.npcs[a.who].name : 'them') + ' — look at his hands, look at his coat. Hallam stopped the light for the boat, and pulled the ladder up on Amos when he was caught.' };
      } },
      { id: 'accuse', if: 'them.accused !me.accused', ev: { type: 'accuse', who: 'hallam', how: 'ladder', why: 'signal' } },
      { id: 'choose_chat', if: aChose, after: 1200, ev: function (game) { return { type: 'chat', text: CHOSE[game.state.choice.A] || 'Same for me.' }; } },
      { id: 'choose', if: aChose, repeat: true, ev: function (game) { return { type: 'choose', choice: game.state.choice.A }; } }
    ]
  };
  // the pliers go to the player until the aerial is mended; everything else of the player's comes back
  S.bot.rules = S.bot.rules.concat(
    [{ id: 'pliers_give', repeat: true, if: 'ch>=1 !radio_on has:pliers together', ev: { type: 'give', item: 'pliers', to: 'partner' } },
      { id: 'pliers_send', repeat: true, if: 'ch>=1 !radio_on has:pliers apart !tin:cave', ev: { type: 'send', item: 'pliers' } }],
    giveBack('amos_notebook', 'clue:amos_notes'), giveBack('flash_notes', 'solved:flashes'), giveBack('page_scraps'),
    ['lifeline', 'hand_lamp', 'rope_ladder', 'telegram', 'pipe', 'button', 'specimen_tag', 'wedphoto', 'torn_page'].reduce(function (a, id) { return a.concat(giveBack(id)); }, []),
    [goRule('kitchen', 'the kitchen'), goRule('wireless', 'the wireless room'), goRule('engine', 'the engine room')]
  );

  // ================================================================ WORDING FOR THE ENGINE AND THE PAGE
  S.ui = {
    partnerWords: ['assistant keeper', 'assistant', 'partner', 'merryn'],
    partnerRole: 'the assistant keeper',
    accuseWait: 'On Fennick it takes two: {them} will give an answer too.',
    accuseNote: 'Name who, how and why. Merryn will give her own answer after yours.',
    chooseDisagree: 'Nothing is settled on Fennick until you both choose the same.',
    chooseWould: 'would choose',
    choseThey: 'has chosen',
    choseMe: 'You choose',
    chooseNeeds: 'It needs {them}’s choice too.',
    chooseNote: 'Keepers decide together: you both have to choose the same.',
    sendHint: 'You can *send* it along the message line — the rope on pulleys between the tower and the kitchen window.',
    sendZone: 'the message line runs from the tower to the kitchen window',
    loading: 'Trimming the wick…',
    finding: 'Rowing out to Fennick Rock…',
    inviteKicker: 'A lighthouse mystery',
    inviteBody: 'A lighthouse on a tide-cut rock, a gale coming, and a keeper gone missing. You’re the relief keeper; the assistant keeper, Merryn, can’t climb. About one to two hours.',
    offline: 'the squall',
    offlineBanner: 'A squall has the message line — no connection. Keep going; {them} will catch up.',
    offlineDot: 'No connection. Your moves are kept and sent later.',
    partnerAway: 'in the squall',
    stay: 'Keep the watch',
    endButton: 'The log for the 18th',
    told: 'The light goes round.',
    endPortrait: 'amos',
    nameA: 'Relief Keeper',
    nameB: 'Merryn'
  };

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.beacon = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
