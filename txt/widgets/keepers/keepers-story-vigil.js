/* The Salt Vigil — a one-player case for the Keepers engine (story id 'vigil'). SPOILERS below.
 *
 * Hask, a drowned parish in the fen country, three days before Christmas, 1893. An apparitor of
 * the Consistory Court at Wendmouth crosses the causeway alone to look into a young man's death
 * before his burial, and finds that the sin-eater who wrote to the Court is dead too, his mouth
 * packed with salt. Solo: `players: 1` and no bot, so B never joins; the player is A and catches
 * tells alone (selfWatch: *watch* someone, then ask). Five chapters and an epilogue, fourteen rooms
 * in three areas, five puzzles (jigsaw, grid, cipher, toggles, sequence), five lies, an accusation
 * at the wake, and a choice over the bread and salt on the dead boy's breast.
 *
 * The truth: in March 1868 Roland Ashdown cut the river bank at Hask Cut to save his own fields;
 * the water took the old parish instead, and thirteen people drowned in the church tower, ringing
 * for help. Only a boy, Absalom Crane, came down alive, clinging to the bell. On 18 December 1893
 * the squire's son Aubrey gave his father's sin to Absalom, now the sin-eater, rang the drowned bell
 * for himself, and went into the water; on his father's orders the eel-man moved the body to the
 * ice. Absalom stamped the boy's wake-loaf with the knot, wrote to the Court, refused forty pounds to
 * eat the boy's sins in silence, and said he would speak the father's sin aloud at the wake. On the
 * night of the 20th Ashdown smothered him with his own sin-cloth and packed his mouth with ham-salt,
 * so the parish would think it had sealed its sin-eater itself.
 *
 * The steps of the case are data (OBJ, below): each is a goal in the Notes tab and a hint with
 * tiers; triggers and the bed in the player's room move the chapters on.
 * UMD: window.__KeepersStories.vigil in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'vigil', v: 1, players: 1,
    title: 'The Salt Vigil',
    kicker: 'A dead sin-eater, a drowned bell, a wake at Christmas',
    blurb: 'Winter, 1893: you cross the causeway alone into Hask, a fen parish half under water, to look into a young man’s death before his burial. The sin-eater who wrote to your Court is dead in his hut with his mouth full of salt, and at night the drowned church’s bell rings for somebody.',
    start: { A: 'causeway' },
    startItems: { A: ['writ'] },
    selfWatch: true,
    watchText: 'You stand where the light falls on {npc}’s face and hands, and keep your own face still. (Now ask your question.)',
    waitText: 'You wait. The wind goes over the fen like a hand over fur. Somewhere out on the water, something settles.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words. Useful ones: *look* (*l*), *examine* (*x*) something, *take*, *open*, *read*, *search*, *inventory* (*i*), directions (*north* or *n*, *south*, *east*, *west*, *up*, *down*), *go to* a place you know, *talk to* someone, *ask* someone *about* something, *show* a thing *to* someone, *watch* someone — then ask your question, and you’ll see it in their face if they lie — *listen*, *smell*, *wait*, *sleep*, *bye* and *hint*. The case board keeps what you’ve learned. When you can say who, how and why, *accuse*. Try anything else you like.'
  };

  S.areas = { hask: 'Hask', fen: 'The Fen', church: 'Old Hask' };

  S.clock = { step: 2 };
  S.chapters = [
    { title: 'The Causeway', sub: 'Hask, at dusk', music: 'cold', time: 'dusk', date: '1893-12-22', clock: '15:40', until: '16:20' },
    { title: 'Salt on the Sills', sub: 'The first night', music: 'night', time: 'night', date: '1893-12-22', clock: '16:30', until: '23:55', step: 4,
      intro: 'Night comes down on Hask like a lid. Dorcas goes round the Bittern with a stone jar and a horn spoon, laying a line of salt along every sill, every threshold, the top of every stair — not looking at you, not hurrying, not missing one.\n@dorcas: Don’t break them. Whatever you hear.\nOut on the fen, where the old parish was, nothing shows but water, and the black stump of a tower.' },
    { title: 'The Bell Under the Water', sub: 'Saturday, the day before the wake', music: 'mystery', time: 'day', date: '1893-12-23', clock: '08:10', until: '15:40', step: 4,
      intro: 'You wake in gray light with your heart going hard, and for a moment you don’t know why. Then you remember the bell.\nThe salt on your sill has been broken. Not scattered: parted, in one place, as if a finger had been drawn through it from outside. The window is latched on the inside. The boards under it are wet, and the wet smells of the mere.\nIn daylight the fen is the color of pewter, and the tower stands out of it a mile off, quite plainly, with nobody near it at all.' },
    { title: 'Low Water', sub: 'The second night', music: 'tension', time: 'night', date: '1893-12-23', clock: '16:20', until: '23:58', step: 4,
      intro: 'The light goes early. By four the fen is dark, and there are lamps in every window in Hask, and every window has its line of salt. You find yourself back at the Bittern without quite remembering the way.\nA boy from the weir is waiting by the fire with a message from Tobit Loam: the tide’s making down tonight. If the paddles at the weir are set right, the mere will drop off the old church for an hour around midnight, and the crypt will show — the first time since sixty-eight.\nAnd a second message, from the Hall, on black-edged paper in a woman’s hand: Mrs. Ashdown would be grateful if the apparitor from the Court would call on her this evening. Alone.' },
    { title: 'The Wake', sub: 'Christmas Eve', music: 'finale', time: 'dusk', date: '1893-12-24', clock: '14:50', until: '23:50', step: 4,
      intro: 'Christmas Eve. You wake to the sound of the water back up over the old parish as if it had never gone, and the Bittern empty: Dorcas has gone up to the Hall with everyone else in Hask, to help lay out the wake.\nAt dusk, bread and salt will be set on Aubrey Ashdown’s breast, and somebody will eat them, and he will go clean into hallowed ground.\nAbsalom Crane still lies on his table in the hut, with nobody to ring for him.' },
    { title: 'Epilogue', sub: '', music: 'epilogue', time: 'dawn', date: '1893-12-25', clock: '07:40' }
  ];

  S.calendar = [
    { date: '1868-03-14', label: 'The Great Water: the bank gives way at Hask Cut, and the old parish drowns', if: 'clue:register|clue:aubrey_letter' },
    { date: '1893-12-18', label: 'Aubrey Ashdown, twenty, dies — “on the ice,” says the parish' },
    { date: '1893-12-20', label: 'Absalom Crane, the sin-eater, dies in his hut', if: 'clue:mouth_salt' },
    { date: '1893-12-21', label: 'Tansy finds Absalom, his mouth full of salt', if: 'clue:cloth' },
    { date: '1893-12-22', label: 'You cross the causeway into Hask' },
    { date: '1893-12-24', label: 'Christmas Eve: the wake of Aubrey Ashdown, at dusk' }
  ];

  // ================================================================ ROOMS
  var NOEXIT = [{ say: 'There’s only water that way, and the fen doesn’t forgive people who leave the path. (The ways out are listed at the end of a *look*.)' }];
  S.rooms = {
    causeway: {
      name: 'The Causeway', short: 'Causeway', area: 'hask', pos: [0, 2], amb: 'wind', surface: 'gravel',
      nouns: 'causeway, road, raised road, track, the way in',
      desc: [
        { if: 'ch>=1', say: 'The causeway, in the dark: a pale stripe between two blacknesses, and the marker posts going out into nothing. The carrier won’t come back for you till St. Stephen’s Day. The Bittern is east.' },
        { say: 'A raised road of rammed earth and brushwood, a cart’s width, running out across the fen with black water on either hand and nothing else at all — no hedge, no tree, no stone; only reeds, and sky, and the posts that mark the way. The wind comes the whole width of the country to meet you. Ahead, to the east, one lit window: the Bittern, the inn at Hask. Behind you, the carrier’s cart is a dot on the road back to Wendmouth.' }
      ],
      exits: { e: 'inn' },
      noexit: [{ say: 'Off the causeway there’s only water, and back the way you came is eleven miles of road to Wendmouth, with the carrier gone. You came to see a dead man buried properly. See it. (The Bittern is *east*.)' }],
      listen: 'Wind in the reeds: a dry, endless hiss, like a congregation that won’t stop whispering. Under it, water, moving.',
      smell: 'Peat, mud and cold — and the faint, sweet rot of the reed beds.'
    },
    inn: {
      name: 'The Bittern', short: 'Bittern', area: 'hask', pos: [1.4, 2], amb: 'room', surface: 'wood',
      nouns: 'bittern, inn, the bittern, tavern, pub, taproom, bar room',
      desc: [
        { if: 'ch>=4', say: 'The Bittern, empty: the fire banked, the crocks lidded, everyone gone up to the Hall for the wake. Only the salt on the sills keeps the room. North is the new chapel, east the Hall, south the hut; your room is up the stair.' },
        { if: 'ch>=1', say: 'A long, low room with a peat fire at one end, settles, a scrubbed table, and beams polished by heads. Behind the bar: casks, and a row of stone salt-crocks with wooden lids. Every window, every threshold, the foot of the stair — lines of salt, white and fine, laid as carefully as lace. Doors lead north to the new chapel, east to Ashdown Hall, and south, past the last lamp, out to the fen. Your room is up the stair; the causeway is west.' },
        { say: 'A long, low room with a peat fire at one end, settles, a scrubbed table, and a ceiling so low the beams have been polished by heads. Behind the bar: casks, and a row of stone salt-crocks with wooden lids. Every window has a white line along its sill. Stairs go up to the rooms under the eaves; doors lead north to the new chapel, east to Ashdown Hall, and south, past the last lamp, out to the fen. The causeway is west.' }
      ],
      exits: {
        w: 'causeway', n: 'chapel', e: 'hall',
        s: { to: 'hut', if: 'has:lantern', fail: [{ say: 'You open the back door — and stop. Past the last lamp there is nothing: no path, no ground, only a blackness that smells of water. (You’ll need a lantern. Dorcas keeps them. Ask her about the sin-eater.)' }] },
        u: { to: 'room', if: 'got_room', fail: [{ say: '@dorcas: Rooms are for them as have asked for one.' }] }
      },
      noexit: NOEXIT,
      first: [{ say: '@dorcas: Shut that door, the fen’s coming in with you. You’ll be the one from Wendmouth. The carrier said.' }],
      listen: [
        { if: 'ch>=1', say: 'The fire ticks. The wind leans on the shutters. And under the wind, very faint, from out on the fen: water slapping against stone.' },
        { say: 'The peat fire ticks. A clock somewhere, heavy and sorry. The wind leans on the shutters.' }
      ],
      smell: 'Peat smoke, beer, wet wool — and salt: a clean, dry, sharp smell, like the inside of a shell.'
    },
    room: {
      name: 'Your Room', short: 'Your room', area: 'hask', pos: [0.3, 0.8], amb: 'room', surface: 'wood',
      nouns: 'room, my room, your room, bedroom, eaves, attic, upstairs',
      desc: [
        { if: 'sill_broken', say: 'A room under the eaves with a bed, [[chair|a chair, ]]a washstand[[jug| with a crack across the jug]], and a little window looking east over the fen toward the drowned tower. Along the sill, the line of salt — parted in one place, as if by a finger drawn through it from outside. The stair goes back down.' },
        { say: 'A room under the eaves with a bed, [[chair|a chair, ]]a washstand[[jug| with a crack across the jug]], and a little window looking east over the fen toward the drowned tower. Along the sill, a line of salt as straight as a ruled margin. The stair goes back down. (When you’ve done what the night needs, you can *sleep* here.)' }
      ],
      exits: { d: 'inn' },
      noexit: NOEXIT,
      verbs: { sleep: [{ do: 'run:sleep' }], sit: 'You sit on the edge of the bed. It creaks. Out over the water, nothing. Nothing yet.' },
      listen: [{ if: 'sill_broken', say: 'Nothing. You find you’re listening for it anyway.' }, { say: 'The wind in the thatch. The house settling. And out there, over the water — no. Nothing.' }],
      smell: 'Lavender in the pillow, damp in the walls, and salt.'
    },
    chapel: {
      name: 'The New Chapel', short: 'Chapel', area: 'hask', pos: [1.6, 0.6], amb: 'wind', surface: 'wood',
      nouns: 'chapel, new chapel, meeting house, chapel house',
      desc: 'A brick box of a chapel, built in 1870 on the only high ground in Hask, with plain glass, plain benches and a plain pulpit — and painted over the pulpit, in black letters a foot high: THE DEAD ARE NOT FOR SALE. A stove ticks in the corner. A desk under the window is heaped with paper. The way out is south.',
      exits: { s: 'inn' },
      noexit: NOEXIT,
      listen: 'The stove. The wind trying the windows. A pen, scratching, and stopping, and scratching.',
      smell: 'Coal smoke, carbolic soap and cold brick.'
    },
    hall: {
      name: 'Ashdown Hall', short: 'Hall', area: 'hask', pos: [2.9, 2], amb: 'room', surface: 'wood',
      nouns: 'hall, ashdown hall, long room, the hall, house, manor, wake',
      desc: [
        { if: 'wake', say: 'The Long Room is full. Every soul in Hask has come up for the wake, in their black and their best, and stands along the walls with their hands in their pockets — on their salt. On Aubrey Ashdown’s breast, on a pewter plate, lie a small round loaf and a heap of white salt. Candles burn all round him. Nobody speaks above a whisper.' },
        { say: 'The Long Room of Ashdown Hall, made over for the dead: the mirrors hung with black crape, the clocks stopped, the curtains drawn against the fen. Down the middle of the room, on a trestle draped in black, lies Aubrey Ashdown, twenty years old, in his best coat, with his hands folded on his breast. A single vigil candle burns at his head. A door north leads to the squire’s study; the way back to the inn is west.' }
      ],
      exits: {
        w: 'inn',
        n: { to: 'study', if: 'has:study_key', fail: [{ say: 'The study door is locked. The squire keeps the key on his watch-chain, and you are not going to ask him for it.' }] }
      },
      items: ['skates'],
      noexit: NOEXIT,
      first: [{ say: 'Nobody looks up when you come in. Then a man by the trestle does, and keeps looking.' }],
      listen: [
        { if: 'wake', say: 'A whole parish, breathing carefully. Salt whispering in pockets. A child, hushed.' },
        { say: 'The vigil candle, fluttering. A woman breathing very carefully. All the clocks stopped, so the room is quieter than any room should be.' }
      ],
      smell: 'Beeswax, and hothouse lilies brought from somewhere at great cost — and under them, faintly, the mere.'
    },
    study: {
      name: 'The Squire’s Study', short: 'Study', area: 'hask', pos: [2.9, 0.6], amb: 'room', surface: 'wood',
      nouns: 'study, squires study, office, library',
      desc: 'A square, cold room of ledgers and guns, with a desk facing the window, and the window facing the tower a mile off over the water. On a stand by the door hangs a black mourning coat. A decanter, untouched. Everything in here is very neat, and everything in here is turned toward that window. The Long Room is south.',
      exits: { s: 'hall' },
      items: ['map1868'],
      noexit: NOEXIT,
      first: [{ say: 'You glance back as you turn the key. The squire hasn’t moved from the trestle. Mrs. Ashdown has turned in her chair to watch you go.' }],
      listen: 'Nothing. The study is the quietest room in the house, and the coldest.',
      smell: 'Gun oil, ink, cold ashes, and brandy nobody has drunk.'
    },
    hut: {
      name: 'The Sin-Eater’s Hut', short: 'Hut', area: 'fen', pos: [1.4, 3.4], amb: 'wind', surface: 'wood',
      nouns: 'hut, sin-eaters hut, sin eaters hut, absaloms hut, cottage, shack',
      desc: [
        { if: 'ch>=4', say: 'The hut, in the short gray afternoon: one room, the hearth cold, the three bread-stamps on their nails, and Absalom Crane on his table under the sheet. Nobody has come to sit with him today but Tansy. The door goes north to the inn; the plank path runs east to the weir.' },
        { say: 'A hut of turf and tarred boards on a hump of ground where the fen begins — outside the old bounds of the parish, where sin-eaters have always lived. One room. A cold hearth; a settle; a shelf with a wooden bowl on it; three bread-stamps hanging from nails. On the table, laid out under a sheet, Absalom Crane. A girl sits on a stool at his head with a candle in her lap. The door goes north, back toward the inn; a plank path runs east along the dyke to the eel-weir.' }
      ],
      exits: { n: 'inn', e: 'weir' },
      items: ['tract'],
      noexit: NOEXIT,
      listen: [
        { if: 'ch>=4', say: 'Water under the floor. The hut stands on a hump of ground that is less ground every winter.' },
        { say: 'The candle hissing. The girl humming under her breath, the same few notes, over and over. And water, under the floor.' }
      ],
      smell: 'Cold ashes, tallow and salt. Under the salt, faint, the other thing. Someone has strewn dried thyme on the floor against it.',
      search: [{ do: 'run:hearth' }]
    },
    weir: {
      name: 'The Eel-Weir', short: 'Weir', area: 'fen', pos: [2.9, 3.4], amb: 'river', surface: 'wood',
      nouns: 'weir, eel-weir, eel weir, sluice, sluices, paddles, river',
      desc: [
        { if: 'low_water', say: 'The eel-weir in the dark, roaring. The paddles stand as the board says, and the river is pouring through the sluice in a long black muscle of water: the mere is draining off the old parish, an inch at a time. A plank path runs west to the hut; the bank goes east to the reed beds.' },
        { say: 'A timber weir across the river where it comes out of the mere: five paddle-gates in a row, raised and lowered by chains on iron winches, with a walkway along the top and a painted board at one end. Wicker eel-traps stacked like bottles. A tarred shed that smells powerfully of fish and salt. The water goes over the weir in a long, dark, glassy roll. A plank path runs west to the hut; the bank goes east to the reed beds.' }
      ],
      exits: { w: 'hut', e: 'reeds' },
      noexit: NOEXIT,
      listen: 'Water over the weir: a long roar that becomes, if you listen too long, almost a voice.',
      smell: 'Eels, brine, tar and river.'
    },
    reeds: {
      name: 'The Reed Beds', short: 'Reeds', area: 'fen', pos: [4.3, 3.4], amb: 'fog', surface: 'grass',
      nouns: 'reeds, reed beds, reedbeds, channel, landing, staithe',
      desc: 'Reeds taller than a man, gray and dry and hissing, with a narrow channel cut through them and marked with withies — thin sticks pushed into the mud. Tied to a post at the channel mouth: a flat black punt. Through a gap in the reeds, to the east, open water, and the tower standing up out of it. The bank goes back west to the weir.',
      exits: {
        w: 'weir',
        e: { to: 'mere', if: 'has:pole ch>=2', fail: [
          { if: '!has:pole', say: 'The punt is here, but there’s no pole in it, and the water is too deep to wade and too cold to swim. Tobit Loam, at the eel-weir, keeps the pole.' },
          { say: 'Not in this dark. Even with the pole you’d lose the withies in ten strokes, and the mere would have you. In daylight, then.' }
        ] }
      },
      noexit: NOEXIT,
      listen: 'The reeds, hissing, all together and never in time. Somewhere a bittern booms, like someone blowing across the neck of a huge bottle.',
      smell: 'Mud, rot, and cold green water.'
    },
    mere: {
      name: 'Hask Mere', short: 'Mere', area: 'church', pos: [5.7, 3.4], amb: 'fog', surface: 'wood',
      nouns: 'mere, hask mere, open water, lake, flood, punt, old parish, drowned church',
      desc: [
        { if: 'low_water', say: 'The mere is going down. Roofs have come up out of it, slick and black, and the churchyard wall, and the long broken back of the nave. The gravestones stand in mud now, not water, leaning together. The door at the foot of the tower is showing. North, the tower; south, the island; west, the reeds.' },
        { say: 'You stand in the punt on open water over what was the old parish of Hask. Under the surface, if you look, you can see it: the ridge of a roof, a chimney, a wall with a gate in it. Gravestone tops stand out of the water in rows, like the heads of people wading. North, the bell tower of the drowned church rises out of the mere, its belfry window just above the water. South, a hump of ground: the boneyard island. The reed beds are back west.' }
      ],
      exits: { w: 'reeds', n: 'tower', s: 'island' },
      noexit: NOEXIT,
      listen: 'Water lapping on the punt’s side. Nothing else. Nothing at all. Even the wind drops, out here.',
      smell: 'Cold water — and under it, far down, something like old stone and incense.'
    },
    tower: {
      name: 'The Bell Tower', short: 'Tower', area: 'church', pos: [5.7, 2], amb: 'tower', surface: 'wood',
      nouns: 'tower, bell tower, belfry, ringing floor, st hasks',
      desc: [
        { if: 'low_water', say: 'The belfry of St. Hask’s. Two bells in their cage of black beams; the new rope; the board on the wall. The stone stair winds down into the dark — and the dark is nearly dry now: the water has gone down off the steps into the nave below. The punt is tied at the window.' },
        { say: 'The belfry of St. Hask’s, the only part of the church left above water. You climbed in at the louvered window from the punt. A wooden floor, soft with damp, littered with feathers; above, in the dark, two bells in a cage of black beams — one great, one small — and a rope coming down from each: the small bell’s old and black, the great bell’s new and pale, spliced on to a rotten stump. A painted board on the wall. A stone stair winds down into black water. The punt is tied at the window.' }
      ],
      exits: {
        s: 'mere', out: 'mere',
        d: { to: 'nave', if: 'low_water', fail: [{ say: 'The stair goes down a dozen steps and into water — black, perfectly still, filling the tower below you to the brim. Nobody goes down there. Not unless the mere is let down first.' }] }
      },
      noexit: NOEXIT,
      listen: 'Wind through the louvers, one low steady note. And sometimes, at the very edge of hearing, the great bell humming to itself, though nothing touches it.',
      smell: 'Feathers, rope, bird lime and wet stone.'
    },
    nave: {
      name: 'The Drowned Nave', short: 'Nave', area: 'church', pos: [7.1, 2], amb: 'river', surface: 'stone',
      nouns: 'nave, drowned nave, church, aisle, old church',
      desc: 'The nave of the old church under a roof with half its slates gone: knee-deep in silt and black water, the pews heaped against the walls where the flood left them. Your lantern makes a small room of light in a great dark. In the middle of the aisle, on its side, half sunk in the mud, lies a bell — the treble, fallen from the tower the night of the flood, mouth up, full of water like a font. The stair goes up the tower; a low door by the chancel steps goes down to the crypt.',
      exits: { u: 'tower', d: 'crypt' },
      noexit: NOEXIT,
      listen: 'Water dripping from everywhere, in no rhythm. When a drop lands in the fallen bell, it gives a tiny high note, like a breath.',
      smell: 'Silt and rot, old candle grease, and water that hasn’t seen the light for twenty-five years.'
    },
    crypt: {
      name: 'The Crypt', short: 'Crypt', area: 'church', pos: [7.1, 0.7], amb: 'tunnel', surface: 'stone',
      nouns: 'crypt, vault, undercroft, the thirteen',
      desc: 'A low vault under the chancel, with stone shelves along both walls. On the shelves, under rotted sailcloth, laid out in a row with their feet toward the door, are the thirteen. They were brought down here in the summer of sixty-eight, when the water fell a little — and the water came back before they could be buried. Some of the shapes are small. [[register|At the end of the vault, on a stone desk, lies a heavy book wrapped in oilcloth.|At the end of the vault stands a stone desk, empty now.]] The stair goes back up.',
      exits: { u: 'nave' },
      items: ['register'],
      noexit: NOEXIT,
      listen: 'Your own breathing, too loud. Water ticking somewhere. Nothing else — and you are very glad of it.',
      smell: 'Cold stone, wet sailcloth, and something that was once incense.'
    },
    island: {
      name: 'The Boneyard Island', short: 'Island', area: 'church', pos: [5.7, 4.8], amb: 'wind', surface: 'grass',
      nouns: 'island, boneyard, boneyard island, churchyard, graveyard, graves',
      desc: 'A hump of drowned churchyard that stayed above the flood: a few yards of rank grass, a crooked half-circle of wall, and the graves of everyone Hask has buried since 1868, rowed out here by punt. Inside the wall a new grave stands open, neatly dug, with planks across it: the squire’s son’s. Outside the wall, at the very edge of the water, another — shallow, uneven, dug in a hurry — for the sin-eater, who may not lie in hallowed ground. A tall stone stands by the gate. The punt is at the water’s edge, north.',
      exits: { n: 'mere' },
      noexit: NOEXIT,
      listen: 'Water on every side, sucking at the edges of the island. A crow complaining. The wind in the wall.',
      smell: 'Turned earth, wet grass, and the mere.'
    }
  };

  // ================================================================ ITEMS
  var KEEP = [{ say: 'Better not. You’ll want it — and in Hask, what’s put down has a way of not being there when you come back.' }];
  var WRIT_TEXT = 'The Court’s writ, on stiff paper under a red wafer seal:\nTHE CONSISTORY COURT OF WENDMOUTH, to its apparitor, greeting. WHEREAS the parish of Hask seeks the burial of AUBREY ASHDOWN, aged twenty, in consecrated ground on the twenty-fourth instant, his death being reported as by misadventure upon the ice; AND WHEREAS information has been received that the said death is not what it is said to be: you are to go to Hask, inquire, and report before the said burial — and stay it, if cause be found.\nPinned behind it is the information itself: a scrap of blue sugar-paper, in big, careful capitals:\nA DEATH AT HASK IS NOT WHAT IT IS SAID TO BE. SEND SOMEBODY BEFORE THE WAKE. — A. C.';
  var LOAF_DONE = 'Aubrey Ashdown’s wake-loaf, fitted back together in your hands: a round loaf, burned black at the rim. In the middle, the square print of a bread-stamp — not the cross, not the wheel: the knot. And under it, cut into the crust with a knife point, the letters A · A.';
  var BOOK_TEXT = 'A little book bound in black oilcloth, swollen with damp. On the flyleaf, in big careful capitals:\nABSALOM CRANE, HIS BOOK. GIVEN BACK BY THE WATER, 1868, AGED TWELVE YEARS. FOLD THEM AS THE HANDS ARE FOLDED.\nAfter that, page after page of the same capitals — names, dates, and long entries in a language that isn’t any language. Every sin he ever ate, kept where nobody else could read them. The last entry, Wednesday’s, is short.';
  var BOOK_DONE = 'Absalom’s last pages, once you have the trick of the folding:\nXVIII DEC. A. A. CAME BY NIGHT AND GAVE ME HIS FATHERS SIN TO HOLD, FOR HE SAID HIS FATHER NEVER WOULD. THE CUT. THIRTEEN. I HAVE HELD IT BEFORE, IN THE TOWER. NOW I HOLD IT IN WORDS.\nXIX DEC. SAT WITH A. A. ON THE ICE WHERE THEY PUT HIM. THE ROPE HAS BITTEN HIS HANDS. HE RANG FOR HIMSELF. STAMPED HIS LOAF WITH THE KNOT AS IS RIGHT, AND WROTE TO WENDMOUTH.\nXX DEC. THE SQUIRE CAME AT DUSK WITH FORTY POUNDS AND BADE ME EAT THE BOY AND SAY NOTHING. I SAID I WOULD EAT THE BOYS SINS GLADLY BUT NOT THE FATHERS, AND I WOULD SAY THE FATHERS ALOUD OVER THE BREAD. ASHDOWN SAID HE WOULD COME BACK.\nThere is nothing after that.';
  var LETTER_TEXT = 'Addressed in a neat, young hand: R. ASHDOWN, ESQ. Inside:\nFather —\nAbsalom says a sin can be given as well as eaten. So I have given him yours, since you never would give it to anyone.\nHask Cut. The fourteenth of March, 1868. You took a lantern and a spade and opened the bank on the old parish side, so the water would go there and not over our land. And it went there. Thirteen of them in the tower, ringing. You told me when I was twelve, as if it were a thing a son should be proud to be trusted with. I have carried it eight years, and I can’t carry it any further.\nTonight I am going to ring for them, since nobody ever has. Then I’ll ring for myself, since nobody in Hask will ring for an Ashdown. And then I’m going out to them.\nDon’t let them say it was the ice.\n— A.';
  var REGISTER_TEXT = 'The burial register of St. Hask’s. The last page is in a shaking hand:\n“March 14th–15th, 1868. In the Great Water, the river bank being cut at Hask Cut by night, by whose hand God knoweth, these perished in the tower of this church, whither they had gone up for safety, and rang the bell for help all night, and none came:\nJosiah Crane, 40. Susannah Crane, 36. Bethia Crane, 3. Mary Loam, 41. Annis Loam, 9. Thomas Wragg, sexton, 67. Jane Wragg, 64. Caleb Fenn, 28. Lettice Fenn, 25, and her infant, not baptized. Obadiah Gedney, 52. Keziah Gedney, 19. Simeon Hurrell, 14.\nAbsalom Crane, aged twelve, was taken alive from the bell, to which he held.\nLaid here in the crypt, August 2nd, the water then falling, until they may be buried.”\nAnd under it, in another ink, years later: “Not yet. Not yet. — J. T., curate, 1871.”';
  var MAP_TEXT = 'A surveyor’s map of Hask Level, dated 1867: the river and its banks, the old parish drawn in neat little squares round its church, and the Hall’s new-drained fields washed green. Across the river bank at the place marked HASK CUT — on the old parish side — someone has drawn a line in pencil, once, firmly. In the margin beside it, in the hand you’ve seen on the Hall’s mourning cards: If it comes to it — here. R. A.';
  S.items = {
    writ: {
      name: 'writ', nouns: 'writ, warrant, commission, court writ, papers, sugar-paper, sugar paper, information', art: 'writ', keep: KEEP,
      desc: { do: 'set:read_writ clue:writ_letter', say: WRIT_TEXT }
    },
    lantern: {
      name: 'lantern', nouns: 'lantern, lamp, horn lantern, light, candle', art: 'lantern', keep: KEEP,
      desc: 'One of Dorcas’s horn lanterns, with a fat tallow candle in it. It throws a round, yellow, wavering room of light about four paces wide. Outside that room, the fen.',
      verbs: { light: 'It’s lit. Dorcas lit it from the fire before she let it out of her hands.', open: 'You open the little horn door, and the flame leans out at the dark, and you shut it again quickly.' }
    },
    tract: {
      name: 'chapel tract', nouns: 'tract, chapel tract, pamphlet, leaflet, woodcut, serpent', art: 'tract', keep: KEEP,
      desc: 'A cheap printed tract, damp at the corners, with a woodcut of a loaf with a serpent coiled through it: THE BREAD OF THE DEAD — A WORD TO THE PARISH OF HASK. On the back, a stamp: THE NEW CHAPEL, HASK. E. MALLORY, MINISTER. It was lying on the sin-eater’s table, by his hand.'
    },
    salt_twist: {
      name: 'twist of salt', nouns: 'salt, twist, twist of salt, paper twist, salt from his mouth, juniper, pink salt', art: 'salttwist', keep: KEEP,
      desc: 'A twist of brown paper, and in it a few spoonfuls of the salt from Absalom Crane’s mouth. Not the fine white grave salt you’d lay on a dead man’s breast: coarse, gray-pink, with flecks of something dark crushed into it. You sniff it, and know the smell from somewhere — gin, or Christmas. Juniper.',
      verbs: { eat: 'You touch one grain to your tongue before you can think better of it. Salt, and bitterness, and the resin of juniper. You spit, and taste it for an hour.', smell: 'Salt, and juniper — sharp, resinous, like a Christmas larder.' }
    },
    wakeloaf: {
      name: 'burned loaf', nouns: 'loaf, burned loaf, bread, pieces, crust, wake-loaf, wake loaf, funeral bread, wakeloaf', art: 'wakeloaf', keep: KEEP,
      desc: [{ if: 'solved:loaf', say: LOAF_DONE }, { if: '!has:wakeloaf', say: 'Black, broken pieces of a round loaf. Pick them up first: *take loaf*.' }, { do: 'puzzle:loaf', say: 'Nine black-edged pieces of a round loaf from the sin-eater’s cold hearth. Somebody threw it on the fire, and the fire was too far gone to finish it. There’s a mark pressed into the crust, broken across the pieces. Fit them back together.' }],
      verbs: { combine: [{ do: 'run:loaf' }], use: [{ do: 'run:loaf' }], put: [{ do: 'run:loaf' }], eat: 'You will not eat a dead man’s bread. Not this one. Not anyone’s.' }
    },
    jet_button: {
      name: 'jet button', nouns: 'button, jet button, jet, black button, mourning button', art: 'jetbutton', keep: KEEP, clue: 'jet_button',
      desc: 'A coat button of carved jet, black and glassy, the size of your thumbnail, cut with a little rose. A scrap of black thread is still through the shank, torn, not cut. Jet is for mourning, and it is dear. This came out of a sin-eater’s ashes.'
    },
    ledger: {
      name: 'salt-book', nouns: 'salt-book, salt book, salt ledger, ledger, dorcass book, account book, accounts', art: 'saltbook', keep: KEEP,
      desc: [{ if: 'solved:ledger', say: 'Dorcas’s salt-book, the week of the 18th, set right: Monday, bay salt to the weir. Tuesday, table salt to the chapel. Wednesday, ham-salt to the Hall — and in the margin, in her bad, square hand: fetcht by himself, at dusk. Thursday, grave salt to the hut.' },
        { do: 'puzzle:ledger', say: 'Dorcas’s salt-book, long and narrow, every page cockled where the dyke came over in November. She marks her customers by sign, not name — a fish, a cross, a crest, a bowl — and the ink has run. The week of the 18th is a smear. Work it out.' }]
    },
    sinbook: {
      docEnd: ['There is nothing after that.', 'After that, page after page'], name: 'sin-book', nouns: 'sin-book, sin book, absaloms book, little book, black book, his book', art: 'sinbook', keep: KEEP,
      desc: [{ if: 'solved:book', say: BOOK_DONE }, { do: 'puzzle:book', say: BOOK_TEXT }]
    },
    pole: {
      name: 'punt pole', nouns: 'pole, punt pole, quant, long pole, tobits pole', art: 'puntpole', keep: KEEP,
      desc: 'Tobit Loam’s punt pole: sixteen feet of ash worn smooth by hands, with a forked iron foot for the mud. Heavier than it looks. It has been in the mere more often than you ever will.'
    },
    aubrey_letter: {
      name: 'folded letter', nouns: 'letter, folded letter, aubreys letter, aubrey letter, note', art: 'aubreyletter', keep: KEEP, clue: 'aubrey_letter', clueOnLook: true,
      desc: LETTER_TEXT
    },
    skates: {
      name: 'pair of skates', nouns: 'skates, skate, pair of skates, ice skates, fen skates, blades', art: 'skates', keep: KEEP,
      desc: 'Fen skates: wooden soles with long iron blades and leather straps, hung on a peg by the door. The blades are rusty along their whole length and bright nowhere — no skater has had them on the ice in years — and the straps have rotted stiff. Somebody has wiped mud from them, carelessly, quite recently.'
    },
    study_key: {
      name: 'study key', nouns: 'key, study key, small key, honoras key', art: 'key', keep: KEEP,
      desc: 'A small steel key on a black ribbon: Mrs. Ashdown’s own key to her husband’s study. He doesn’t know she has it.'
    },
    map1868: {
      name: 'map of Hask Level', nouns: 'map, old map, map of hask level, survey, plan, surveyors map, hask cut', art: 'dykemap', keep: KEEP, clue: 'map1868', clueOnLook: true,
      desc: MAP_TEXT
    },
    register: {
      name: 'parish register', nouns: 'register, parish register, burial register, oilcloth, heavy book, burials', art: 'register', keep: KEEP, clue: 'register', clueOnLook: true,
      desc: REGISTER_TEXT
    },
    tansy_charm: {
      name: 'hag-stone', nouns: 'hag-stone, hag stone, hagstone, stone, flint, charm, string', art: 'hagstone', keep: KEEP,
      desc: 'A gray flint the size of a walnut, with a hole worn clean through it by water, on a loop of string. Tansy says if you look through the hole, you see what’s really there.',
      verbs: { use: [{ do: 'run:hagstone' }], wear: 'You put the string over your head. The stone is cold against your chest, and stays cold.' }
    }
  };

  // ================================================================ FEATURES
  function stay(text) { return [{ say: text }]; }
  var HEARTH = [
    { if: 'hearth_searched', say: 'Cold ashes, raked through. You’ve had everything out of them there is.' },
    { do: 'set:hearth_searched place:wakeloaf place:jet_button sfx:paper', say: 'You crouch and go through the cold ashes with your fingers. Peat, mostly — and then something that isn’t: the black, curved crust of a loaf, broken into pieces, burned at the edges but not through. Somebody threw a whole loaf on this fire, and the fire was too far gone to finish it.\nAnd in among the ashes, catching your lantern: something small, black and glassy. A button.' }
  ];
  var BELL_RING = [
    { if: 'solved:knell', say: 'You’ve rung for him. Let the bells be still now.' },
    { if: 'knell_asked', do: 'puzzle:knell', say: 'You take a rope in each hand — the great bell’s, new and pale; the small bell’s, old and black — and look up into the dark where the bells hang, waiting.' },
    { say: 'You lay your hand on the new rope, and feel the great bell shift its weight above you, like an animal waking — and you let go. Bells in Hask are rung for the dead and only for the dead. You don’t know yet whose name this one would carry.' }
  ];
  var PADDLES = [
    { if: 'solved:weir', say: 'The paddles stand as the board says. Don’t touch them now — the mere is going down.' },
    { if: 'ch<3', say: '@tobit: Leave them paddles be. You don’t know what you’d let in, or out.' },
    { do: 'puzzle:weir', say: 'You put your hands to the first winch. The chains are cold enough to burn.' }
  ];
  S.features = {
    // causeway
    fen: { room: ['causeway', 'reeds'], name: 'fen', nouns: 'fen, water, black water, dyke, dykes, ditch, marsh', chip: false,
      desc: 'Black water, perfectly still, a yard below the path. It doesn’t reflect the sky so much as swallow it. There’s ice in the reeds, but not much: not enough to hold a cat, let alone a skater.',
      verbs: { take: stay('You can’t take the fen. The fen takes you.'), drink: 'Not that water.' } },
    posts: { room: 'causeway', name: 'marker posts', nouns: 'posts, marker posts, post, markers, stakes', chip: false,
      desc: 'Tarred posts every twenty paces, leaning, to show where the causeway runs when the water comes over it. Some of them have been notched with knives — dates, initials, a little cross. One has a ring of salt laid round its foot.' },
    // the Bittern
    fire: { room: 'inn', name: 'peat fire', nouns: 'fire, peat fire, hearth, fireplace', chip: false,
      desc: 'A slow peat fire, red right through, the kind that is never let go out. A black kettle hangs over it.', verbs: { take: stay('You warm your hands at it instead.') } },
    crocks: { room: 'inn', name: 'salt-crocks', nouns: 'crocks, salt-crocks, salt crocks, salt bins, jars, salt jars, ham-salt, ham salt, bay salt, grave salt, table salt', chipLabel: 'Look at the salt-crocks',
      desc: 'Four stone crocks behind the bar, each with a word scratched on its lid. BAY: coarse and gray, for barrels. TABLE: fine. GRAVE: finer, white as flour, for laying on the breasts of the dead. And HAM: pinkish, smelling sharply of juniper — Dorcas makes it up herself, for pig-killing.',
      verbs: { take: stay('@dorcas: That’s for sale, not for taking.'), smell: 'The ham-salt crock smells of juniper, sharp and resinous. The others smell of nothing but salt.', open: 'Bay, table, grave, ham. You lift each lid in turn. The ham-salt smells of juniper.' } },
    sills: { room: ['inn', 'room'], name: 'salt on the sills', nouns: 'sills, sill, windowsill, salt line, line of salt, lines, threshold, window', chip: false,
      desc: [{ if: 'in:room sill_broken', say: 'The line of salt along your sill is broken in one place: parted, not scattered, a finger’s width, as if something had drawn a finger through it from outside. The window is latched on the inside.' },
        { say: 'A line of fine white salt along every sill and every threshold, straight as a ruled margin. Salt keeps in what’s in, and out what’s out. The week of a wake, Dorcas says, you don’t break the lines.' }],
      verbs: { take: stay('You put your finger out to the salt — and stop. You don’t break the lines in Hask. Not this week.'), hold: 'You don’t. Something in you won’t let you.', feel: 'You don’t. Something in you won’t let you.', salt: 'It’s salted already. Dorcas doesn’t miss a sill.' } },
    bed: { room: 'room', name: 'bed', nouns: 'bed, pillow, blankets, mattress', chipLabel: 'Sleep', chipCmd: 'sleep', tap: 'look',
      desc: 'A narrow bed under the slope of the roof, made up tight, with a pillow that smells of lavender. Someone has put a pinch of salt under the pillow. You leave it there.',
      verbs: { sleep: [{ do: 'run:sleep' }], sit: 'You sit on the edge of the bed. It creaks.', take: stay('It’s a bed. You can *sleep* in it, when the night’s work is done.') } },
    // the chapel
    words: { room: 'chapel', name: 'painted words', nouns: 'words, painted words, letters, text, board, sign, dead are not for sale', chip: false,
      desc: 'THE DEAD ARE NOT FOR SALE, in black, a foot high, over the pulpit. It was painted recently. The old words under it show through faintly: something about bread.' },
    desk_c: { room: 'chapel', name: 'minister’s desk', nouns: 'desk, papers, paper, sermon, sermons, writing desk', chip: false,
      desc: 'Sermons, in a fast, furious hand. The top one is headed THE DEVIL’S LOAF: ON THE EATING OF SINS FOR COIN, and has been written over so many times the paper is soft.' },
    pulpit: { room: 'chapel', name: 'pulpit', nouns: 'pulpit, benches, pews, stove', chip: false, desc: 'Plain pine, and plain benches below it, and a stove that does its best against the cold and loses.' },
    // the Hall
    aubrey: { room: 'hall', name: 'Aubrey Ashdown', nouns: 'aubrey, aubrey ashdown, body, boy, son, dead boy, trestle, corpse, hands, palms', chipLabel: 'Look at Aubrey',
      desc: [{ if: 'wake', say: 'Aubrey Ashdown, with a pewter plate on his breast: a small round loaf, stamped with the cross, and a heap of white grave salt. Somebody has made his loaf again — and stamped it for a good death.' },
        { say: 'Aubrey Ashdown, twenty, in a good dark coat, with his hands folded on his breast, left over right. A thin, fair, careful-looking young man, too young for the coat. His hair has been combed wet. Across both palms, where the folded hands show them, are raw red stripes — rope burns, deep, not healed. Nobody gets those from skating.' }],
      verbs: { take: stay('No.'), hold: 'His hands are colder than the room. Of course they are.', feel: 'His hands are colder than the room. Of course they are.', pray: 'You stand at the foot of the trestle and say what you can. Mrs. Ashdown watches you do it.' } },
    candle: { room: 'hall', name: 'vigil candle', nouns: 'candle, vigil candle, candles, flame', chip: false,
      desc: 'A tall candle at the boy’s head, burning down through the hours. Somebody has to sit up with it all night, every night, until the burial, or the dead are alone. That is what a vigil is.' },
    clocks: { room: 'hall', name: 'stopped clocks', nouns: 'clock, clocks, stopped clocks, tall clock, hour, time', chip: false,
      desc: 'Every clock in the Long Room has been stopped, as is proper in a house of death, at the hour he died. The tall clock in the corner, the gilt one on the mantel, the little traveling clock on the table: all of them say ten minutes past two. Not dawn. Ten past two in the morning.' },
    mirrors: { room: 'hall', name: 'crape-hung mirrors', nouns: 'mirrors, mirror, crape, glass, looking glass', chip: false,
      desc: 'Every mirror hung with black crape, so the dead boy can’t see himself and stay. You don’t lift the corner. You find you don’t want to.' },
    // the study
    squirecoat: { room: 'study', name: 'mourning coat', nouns: 'coat, mourning coat, black coat, stand, buttons, jet buttons', chipLabel: 'Look at the coat',
      desc: [{ if: 'has:jet_button', do: 'clue:coat_button', say: 'The squire’s black mourning coat — the one he wore at the trestle this morning — brushed and hung on its stand. Jet buttons down the front: two, then a tuft of torn black thread, then the rest. You hold the button from the sin-eater’s hearth to the thread. The same jet, the same carved rose, the same black silk through the shank.' },
        { say: 'The squire’s black mourning coat — the one he wore at the trestle this morning — brushed and hung on its stand. Jet buttons down the front — and a tuft of torn black thread where the third one ought to be.' }] },
    desk_s: { room: 'study', name: 'squire’s desk', nouns: 'desk, squires desk, drawers, ledgers, papers, decanter, guns', chip: false,
      desc: 'Rent books, drainage accounts, a decanter of brandy with the stopper in. The desk chair is turned to face the window, not the desk.' },
    window_s: { room: 'study', name: 'study window', nouns: 'window, study window, view, tower', chip: false,
      desc: 'From here the tower stands in the middle of the window like a picture hung on purpose. He sits here, every night, and looks at it.' },
    // the hut
    corpse: { room: 'hut', name: 'Absalom’s body', nouns: 'absalom, absalom crane, body, corpse, dead man, sin-eater, sin eater, sheet, mouth, face, sin-cloth, sin cloth, table', chipLabel: 'Look at Absalom',
      desc: [{ if: 'clue:mouth_salt', say: 'Absalom Crane under his sheet, his mouth still full of salt, his eyes still open. Tansy will not let anyone take the salt out. “Not till he’s buried,” she says, “or they’ll walk.”' },
        { do: 'clue:mouth_salt', say: 'You turn the sheet down. Absalom Crane was a big man, younger than you expected — not forty — with a farmer’s hands and the face of someone used to being alone. His eyes are open. Someone has tried to close them, and they won’t stay.\nHis mouth is packed full of salt, packed hard, the lips forced wide round it. Not the fine white salt they lay on the dead: this is coarse, gray-pink, with flecks of something dark crushed into it. Over his chest lies a square of gray linen, a sin-cloth, bitten right through in the middle.\nYou put the sheet back. Your hands want washing, and there’s nothing in the hut to wash them in but salt.' }],
      verbs: { take: stay('[[tansy|Tansy looks at you as if you had suggested something unspeakable, which you had.|You think better of it. He is Tansy’s to bury, and his things go with him.]]'), hold: 'He’s as cold as the table he lies on.', feel: 'He’s as cold as the table he lies on.', pray: 'You say what you can over him.[[tansy| Tansy says “amen” when you stop, fiercely, as if daring anyone to say otherwise.]]', search: [{ do: 'run:hearth' }] } },
    hearth: { room: 'hut', name: 'cold hearth', nouns: 'hearth, ashes, ash, fireplace, cold hearth, grate', chipLabel: 'Search the hearth', chipCmd: 'search hearth',
      desc: HEARTH, verbs: { search: HEARTH } },
    stamps: { room: 'hut', name: 'bread-stamps', nouns: 'stamps, stamp, bread-stamps, bread stamps, cross, wheel, knot, nails', chipLabel: 'Look at the stamps',
      desc: { do: 'note:stamps', say: 'Three bread-stamps of carved pearwood hang from nails by the hearth, their handles worn smooth. One is cut with a cross. One with a wheel. One with a knot of three loops. The knot still has flour in its grooves.' },
      verbs: { take: stay('[[tansy|Tansy says, without looking round: “Leave them. They’re his.”|You leave them. They’re his, and Tansy would know.]]') } },
    threshold: { room: 'hut', name: 'threshold', nouns: 'door, threshold, doorway, doorstep, salt line', chip: false,
      desc: 'The line of salt across the hut’s threshold has been scuffed through — from outside, by a boot, going in. Nobody has laid it again.' },
    shelf: { room: 'hut', name: 'shelf', nouns: 'shelf, bowl, wooden bowl, settle, stool', chip: false,
      desc: 'A wooden bowl, very clean, for the salt. A settle[[blanket| with a blanket folded on it]]. Everything a man needs to live outside the wall, and not one thing more.' },
    // the weir
    paddles: { room: 'weir', name: 'paddles', nouns: 'paddles, paddle, gates, paddle-gates, winches, winch, chains, chain, sluice gates', chipLabel: 'Work the paddles', chipCmd: 'pull paddles',
      desc: [{ if: 'solved:weir', say: 'Five paddle-gates, set as the board says, with the river roaring through.' }, { say: 'Five paddle-gates on chains and winches: the MERE SLUICE, the RIVER GATE, the EEL TRAP, the VILLAGE DYKE and the HALL DRAIN, their names cut into the beams. The chains go over and under one another in a way that can’t be right.' }],
      verbs: { pull: PADDLES, push: PADDLES, turn: PADDLES, use: PADDLES, open: PADDLES, set: PADDLES, boost: PADDLES, take: stay('They’re oak, and chained, and the river is leaning on them.') } },
    weirboard: { room: 'weir', name: 'weir board', nouns: 'board, weir board, painted board, sign, notice', chipLabel: 'Read the weir board', chipCmd: 'read board',
      desc: { do: 'note:weirboard', say: 'A painted board, the paint flaking:\nHASK LEVEL — THE OLD CHURCH WEIR. To draw the mere down off the church at the ebb (with leave of the Hall): MERE SLUICE — UP. RIVER GATE — UP. EEL TRAP — DOWN. VILLAGE DYKE — DOWN. HALL DRAIN — UP.\nAnd under it, in chalk, newer: CHAINS CROSSED SINCE 68. ONE PULLS ANOTHER. — T. L.' } },
    shed: { room: 'weir', name: 'eel shed', nouns: 'shed, eel shed, barrels, traps, eel traps, eels, hives', chip: false,
      desc: 'Barrels of eels packed down in coarse gray bay salt, and wicker traps stacked to the roof. Nothing in here but salt and fish and the smell of both. No juniper.' },
    // the reeds
    punt: { room: 'reeds', name: 'punt', nouns: 'punt, boat, flat boat, black punt', chip: false,
      desc: [{ if: 'has:pole', say: 'Tobit’s flat black punt, waiting. With the pole, you can take it east, out onto the mere.' }, { say: 'A flat black punt, tarred, tied to a post. There’s no pole in it. Tobit Loam takes his pole home with him, so nobody goes out to the tower who shouldn’t.' }] },
    withies: { room: 'reeds', name: 'withies', nouns: 'withies, sticks, marker sticks, channel', chip: false,
      desc: 'Thin willow sticks pushed into the mud every few yards to mark the channel. Lose sight of them, and you’re in the reeds, or the mere, or under it.' },
    // the mere
    drowned: { room: 'mere', name: 'drowned parish', nouns: 'roofs, roof, chimney, gravestones, stones, old parish, houses, wall', chip: false,
      desc: [{ if: 'low_water', say: 'Black roofs, coming up out of the water as you watch, streaming. A chimney with a crow on it. A doorway full of mud. People lived here. Then they went up the tower.' },
        { say: 'Under the water, roofs. A chimney. A garden wall with a gate in it, standing open. Hask, before the water — still there, a fathom down, waiting.' }] },
    // the tower
    bell: { room: 'tower', name: 'bells', nouns: 'bell, bells, great bell, small bell, rope, ropes, new rope, bell rope', chipLabel: 'Ring the bells', chipCmd: 'ring bell',
      desc: 'Two bells in a cage of black beams: the great bell, green-bronze, big as a copper; the small one beside it. The great bell’s rope is new, pale hemp, spliced on to a stump that rotted years ago — a neat sailor’s splice. Someone made it so they could ring. Someone strong enough to haul on it with both hands.',
      verbs: { ring: BELL_RING, pull: BELL_RING, use: BELL_RING, hold: BELL_RING, take: stay('The bell weighs more than the punt.') } },
    ringboard: { room: 'tower', docEnd: 'Three great strokes and two small.', name: 'ringers’ board', nouns: 'board, ringers board, ringers, painted board, count, rules', chipLabel: 'Read the ringers’ board', chipCmd: 'read board',
      desc: { do: 'note:ringers clue:midnight_knell', say: 'The ringers’ board, painted long ago, the letters still sharp:\nTHE COUNT OF ST. HASK, FOR THE PASSING BELL.\nFOR A MAN, THREE STROKES OF THE GREAT BELL. FOR A WOMAN, TWO. FOR A CHILD, ONE.\nTHEN THE SMALL BELL, ONCE FOR EVERY TEN FULL YEARS OF THE LIFE;\nTHEN THE GREAT BELL, ONCE FOR EVERY YEAR OVER.\nRING FOR NO ONE LIVING.\nThree great strokes and two small. A man of twenty. That was what you heard last night.' } },
    aubreycoat: { room: 'tower', name: 'folded coat', nouns: 'coat, folded coat, overcoat, gray coat, beam', chipLabel: 'Look at the coat',
      desc: [{ if: 'letter_found', say: 'A young man’s good gray overcoat, folded with the sleeves tucked in, the way a careful person folds a coat they won’t need again.' },
        { do: 'set:letter_found place:aubrey_letter', say: 'On the beam under the louvers, out of the wet, somebody has folded a coat — a young man’s good gray overcoat, folded the way a careful person folds a coat they won’t need again, sleeves tucked in. On top of it, held down by a stone from the mere: a letter, addressed in a neat hand.' }],
      verbs: { search: [{ if: 'letter_found', say: 'The pockets are empty. Everything he meant to leave, he left on top.' }, { do: 'set:letter_found place:aubrey_letter', say: 'On top of the coat, held down by a stone from the mere: a letter, addressed in a neat hand.' }] } },
    window_t: { room: 'tower', name: 'belfry window', nouns: 'window, belfry window, louvers, view', chip: false,
      desc: 'Through the louvers: the mere, flat and gray, and the Hall a mile off on its rise, with one window lit in the daytime. The study window. Looking straight back at you.' },
    // the nave
    underbell: { room: 'nave', name: 'fallen bell', nouns: 'bell, fallen bell, treble, treble bell, under-bell', chipLabel: 'Look at the fallen bell',
      desc: 'The treble bell, fallen the night of the flood: it lies mouth up in the silt, full to the lip with still black water. Round its shoulder, cast in the bronze: I CALL THE LIVING. I MOURN THE DEAD. You don’t look into the water inside it for long. Your lantern shows a face there, and it is almost certainly yours.',
      verbs: { ring: 'You don’t. You put one finger on its rim, and it hums — a high, thin note that goes on far longer than it should.', feel: 'Cold. And humming, very faintly, as if something were still ringing it, a long way down.' } },
    pews: { room: 'nave', name: 'heaped pews', nouns: 'pews, pew, silt, mud, font, aisle', chip: false,
      desc: 'Pews heaped like driftwood against the walls; a font full of mud; an iron candle-stand bent double. In the silt of the aisle, prints — bare feet, small ones — going toward the crypt door. The silt is too soft to hold a print for long. These are fresh.' },
    // the crypt
    thirteen: { room: 'crypt', name: 'the thirteen', nouns: 'thirteen, shapes, shelves, sailcloth, the dead, drowned, bodies', chipLabel: 'Look at the thirteen',
      desc: 'Thirteen shapes under sailcloth rotted to the color of the silt, in a row, feet to the door. Some are small. Hands folded — you can see the shape of hands — left over right, every one. Twenty-five years they have been waiting here to be buried. On the end of the shelf, past the last of them, there is a space the length of a man.',
      verbs: { hold: 'You don’t.', feel: 'You don’t.', take: stay('No. Not you, and not like this.'), pray: 'You say what you can over them. Your voice doesn’t carry. Nothing does, down here.' } },
    // the island
    graves: { room: 'island', name: 'open graves', nouns: 'graves, grave, open grave, new grave, planks, wall, hole', chip: false,
      desc: 'Aubrey Ashdown’s grave, inside the wall: square, deep, neat, with planks across it and the spoil heaped on sacking. Absalom Crane’s, outside it: a scrape in the wet edge of the island that the mere is already seeping into. When the wake is over, one of them will be buried properly, with a bell, and the other won’t.',
      verbs: { dig: 'You’ve no spade, and it isn’t your work.' } },
    stone: { room: 'island', docEnd: 'The names run down the stone', name: 'tall stone', nouns: 'stone, tall stone, memorial, monument, names, inscription', chipLabel: 'Read the stone',
      desc: 'A tall stone by the gate, put up by subscription in 1869:\nTO THIRTEEN SOULS OF THIS PARISH WHO PERISHED IN THE TOWER OF ST. HASK IN THE GREAT WATER, MARCH 1868. THEY RANG, AND NONE CAME.\nThe names run down the stone, with their ages — Mary Loam, 41; Annis Loam, 9 — and at the very bottom, smaller: AND ONE WAS GIVEN BACK: ABSALOM CRANE, AGED 12.\nNone of the thirteen lies under it. The ground here is too wet, and they are still in the crypt.' }
  };

  // ================================================================ PEOPLE
  var DORCAS_LIE = '@dorcas: Wednesday? I was in. I’m always in. Bolted the door at nine and sat by the fire with the cat till I went up. Tansy was asleep on the settle — he’d sent her down to me for the night. I heard nothing and I saw nothing.';
  var DORCAS_TELL = 'She says it to the fire, not to you. And her eyes go, just once, to the shawl on the hook by the back door — its hem still stiff and pale with dried fen-mud.';
  var DORCAS_TRUTH = '@dorcas: …Half past eleven. I took him a can of soup, because he’d sent the child away and I didn’t like it. I got as far as the last lamp, and there was a lantern on the Hall path, going down toward his door. A man with a lantern, in a long coat, walking like he owned the ground.\n@dorcas: I turned round and came home and bolted the door. And in the morning he was dead. So don’t you tell me what I should have done. I’ve told myself.';
  var MALLORY_LIE = '@mallory: Wednesday night I was here, at that desk, writing Sunday’s sermon until I fell asleep over it. I have never set foot in that hovel, and I never shall.';
  var MALLORY_TELL = 'As he says it, he draws his feet further in under the desk — good boots, with a pale line of dried salt-water across both toes.';
  var MALLORY_TRUTH = '@mallory: …Very well. I went. At ten. I went to beg him not to eat at the wake — not to put that bread in his mouth over a baptized boy, on Christmas Eve, in front of the whole parish. I offered him five pounds of the chapel fund to be gone by Sunday.\n@mallory: He laughed at me. He said he had been offered forty that very afternoon, and refused that too. He was alive when I left him — alive, and cursing me cheerfully — and I prayed for his soul all the way home. I left one of my tracts on his table. I suppose you have it.';
  var ASHDOWN_LIE = '@ashdown: I have not left this house since my son was carried into it. Not for one hour. I have sat with him. Ask my wife.';
  var ASHDOWN_TELL = 'His hand goes to the front of his coat as he says it — to the third button down — and finds nothing there but a tuft of torn black thread. He takes his hand away, quickly, and clasps it behind his back.';
  var HONORA_LIE = '@honora: My husband sat up with our son all of Wednesday night, as he has every night. I was with him. Neither of us closed our eyes.';
  var HONORA_TELL = 'Her hands close on the arms of her chair. And she looks — once, before she can stop herself — at the locked door of her husband’s study.';
  var HONORA_TRUTH = '@honora: …I slept. God forgive me, I slept in this chair. I woke when the stable clock struck twelve — the one clock in this house nobody stopped — and his chair was empty, and the candle was out, and my son was alone in the dark.\n@honora: Roland came in at one by the garden door, wet to the knees, with salt on his cuffs — white salt, crusted, as if he had been working with it. He said he had walked out to the reeds to weep where nobody could see him. I wanted so badly to believe that.\nShe works something off her chatelaine and puts it in your hand: a small steel key on a black ribbon.\n@honora: My key to his study. He doesn’t know I have one. Whatever he goes in there to look at every night, out of that window — I can’t look at it. You do it.';
  var TOBIT_LIE = '@tobit: Found him on the ice. Tuesday, first light, by the reed beds. Skates on. Neck broke. Ice don’t care whose son you are.';
  var TOBIT_TELL = 'He looks at his own hands while he says it — at the raw red stripes across both palms, half healed, like a man who has hauled something heavy up out of the water on a wet rope.';
  var TOBIT_TRUTH = '@tobit: Wasn’t the ice. Two in the morning, Tuesday, I heard the bell — three big, two little — and I went out with the punt. He was in the water under the belfry window. Face down. Hands all torn from the rope. I got him in the punt and took him up to the Hall.\n@tobit: Squire come down in his nightshirt and stood and looked at him a long time. Then he says: put him on the ice, Tobit, by the reeds, with his skates on, and I’ll see you right. So I did. God forgive me, I strapped them old skates on him myself.\n@tobit: You’ll be wanting the tower. Take the pole. I’ll not go out there again.';

  var ABOUT = {
    dorcas: { age: 'about 50', role: 'Keeps the Bittern, the inn at Hask, and sells the parish its salt' },
    mallory: { age: 'about 40', role: 'Minister of the new chapel at Hask' },
    ashdown: { age: 'fifty', role: 'Squire of Hask, master of Ashdown Hall; Aubrey’s father' },
    honora: { age: 'about 45', role: 'Aubrey’s mother, keeping the vigil at the Hall' },
    tobit: { age: 'about 60', role: 'Eel-man and keeper of the weir; found Aubrey’s body' },
    tansy: { age: 'twelve', role: 'The sin-eater’s girl, taken in by Absalom Crane when she was six' }
  };

  S.npcs = {
    dorcas: {
      name: 'Dorcas Hobb', title: 'who keeps the Bittern', suspect: true, art: 'dorcas',
      nouns: 'dorcas, dorcas hobb, hobb, mrs hobb, innkeeper, landlady, hostess, woman, salt-wife',
      desc: [
        { if: 'caught:dorcas_night', say: 'A broad, weathered woman of fifty in a man’s waistcoat, with forearms like a baker’s and a face that gives nothing away — except that, since you watched her, she won’t quite look at the back door.' },
        { say: 'A broad, weathered woman of fifty in a man’s waistcoat, with forearms like a baker’s and a face that gives nothing away. A horn spoon sticks out of her apron pocket, white with salt. Every grain of salt in Hask passes over her counter.' }
      ],
      loc: [{ if: 'ch>=4', room: 'hall' }, { room: 'inn' }],
      greet: [
        { if: 'ended', say: '@dorcas: Go on home, then. Mind the causeway.' },
        { if: 'ch>=4', say: '@dorcas: You. Well. Get on with it, whatever it is. The child’s white as her apron.' },
        { if: 'ch=0', say: '@dorcas: Well? You’ll want a room, I suppose, and you’ll want to know about him. One thing at a time.' },
        { say: '@dorcas: Salt’s on the sills. What is it.' }
      ],
      topics: {
        room: { label: 'A room', nouns: 'room, bed, lodging, stay, eaves', rules: [
          { if: 'got_room', say: '@dorcas: Up the stair, under the eaves. It’s yours till they bury him.' },
          { do: 'set:got_room', say: '@dorcas: There’s one under the eaves. It’s paid for — your Court sent a money order, which is more than Hask has seen from Wendmouth in twenty years. Salt’s laid on the sill. Don’t touch it.\n@dorcas: Supper’s at six. The wake’s at the Hall on Christmas Eve, at dusk. Anything else you want, ask.' }
        ] },
        absalom: { label: 'Absalom Crane', nouns: 'absalom, absalom crane, crane, sin-eater, sin eater, a c, letter, dead man', rules: [
          { if: 'ch=0', say: '@dorcas: Him. Get yourself a room first and get warm. Then I’ll tell you, and you’ll wish I hadn’t.' },
          { if: 'has:lantern', say: '@dorcas: He’s in his hut, south past the last lamp, where the fen starts. The child’s sitting with him. Go and look, since that’s what you’re here for.' },
          { do: 'give:lantern', say: '@dorcas: Absalom Crane. Sin-eater. Lived in the hut south of here, past the last lamp, outside the old bounds, where they’ve always lived. Ate the bread off every coffin in Hask for twenty years, and was paid in pennies and spat at in the street.\n@dorcas: Tansy found him Thursday morning, laid on his back with his own sin-cloth over his face and his mouth packed full of salt. The chapel won’t bury him and the church is under water. So he’s lying in his hut till somebody decides.\n@dorcas: “A. C.” on your letter, was it? He could write. Not many could.\nShe lights a horn lantern from the fire and puts it into your hand.\n@dorcas: You’ll want this. It’s black as the inside of a cow out there, and the path goes into the water if you let it. Bring it back.' }
        ] },
        aubrey: { label: 'Aubrey Ashdown', nouns: 'aubrey, aubrey ashdown, boy, son, squires son, ice, skating, accident', say: '@dorcas: The squire’s boy. Twenty. Tobit Loam found him on the ice Tuesday morning, they say, by the reeds. Skating. In the dark. In December. A boy who wouldn’t set foot on ice since he was fourteen.\n@dorcas: Nobody’s said a word. Nobody will. The Ashdowns own every field you can see from my roof.' },
        wake: { label: 'The wake', nouns: 'wake, bread, christmas eve, funeral, burial', say: '@dorcas: Christmas Eve, at the Hall, at dusk. Bread and salt on the boy’s breast, and somebody to eat them over him and take his sins, so he goes clean into the ground. Absalom would have.\n@dorcas: Now it’ll be the child. Twelve years old. And then she lives outside the wall for the rest of her life, and nobody looks at her in the street. That’s the custom.' },
        salt: { label: 'Salt', nouns: 'salt, salts, crocks, ham-salt, ham salt, bay salt, grave salt, juniper, book', say: '@dorcas: Every house in Hask buys its salt off me. Bay salt for barrels. Table salt. Grave salt for the dead — fine as flour, so it lies smooth on a breast. And ham-salt: bay salt and saltpeter and crushed juniper, for pig-killing. I make that up myself. Nobody else does.\n@dorcas: And I write down every grain that goes over this counter, in my book. Not names. I can’t spell half of them. Signs.' },
        sills: { label: 'The salt on the sills', nouns: 'sills, sill, lines, line of salt, threshold, ward', say: '@dorcas: Salt keeps in what’s in, and out what’s out. The week of a wake, the dead walk the house they died owing. So you lay the lines, and you don’t break them, and if you hear anything at the window you turn over and you go back to sleep.' },
        night: { label: 'Wednesday night', nouns: 'wednesday, wednesday night, night, alibi, where were you, that night, soup, shawl, lantern', rules: [
          { if: 'clue:dorcas_truth', say: '@dorcas: I’ve told you. Half past eleven, a lantern on the Hall path, going down to his door. I turned round. I’ll be sorry for that till they bury me.' },
          { lie: 'dorcas_night', tell: DORCAS_TELL, say: DORCAS_LIE, then: [{ if: 'caught:dorcas_night', do: 'clue:dorcas_truth', say: 'You keep looking at the shawl. After a while, so does she.\n' + DORCAS_TRUTH }] }
        ] },
        bell: { label: 'The bell', nouns: 'bell, bells, tower, ringing, midnight, knell', if: 'ch>=2', say: '@dorcas: Nobody has rung that bell since sixty-eight. Nobody can get to it but by punt, and Tobit’s punt was tied up at the reeds all night with no pole in it. I looked, first thing. I always look.\n@dorcas: Three and two. A man of twenty. I can count as well as you.' },
        tansy: { label: 'Tansy', nouns: 'tansy, girl, child, apprentice', say: '@dorcas: Absalom found her in a ditch when she was six, half dead with cold, and carried her home, and nobody in Hask would take her but him. Now the parish wants her to eat a rich boy’s sins on Christmas Eve. I put her to sleep on my settle Wednesday, and I’ll do it again, and that’s all I can do.' },
        flood: { label: 'The flood of 1868', nouns: 'flood, 1868, sixty-eight, great water, old parish, thirteen, hask cut, cut, drowned', if: 'ch>=2', say: '@dorcas: I was twenty-five. I watched it from this roof. The bank went at Hask Cut in the night and the water came over the old parish like a sheet pulled over a bed. They went up the tower, them that could — the sexton, the Cranes, the Loams, the Fenns with their baby. And they rang.\n@dorcas: All night. Then less. Then it stopped. In the morning there was one boy holding on to the bell. That was Absalom.' }
      },
      shows: {
        salt_twist: [
          { if: 'ch<2', say: 'Dorcas glances at the twist of paper and away.\n@dorcas: Not by lamplight. My eyes aren’t what they were. Bring it me in the morning, when I can see what color it is.' },
          { if: 'has:ledger', say: '@dorcas: Ham-salt. I’ve told you. It’s in the book.' },
          { do: 'give:ledger set:salt_named', say: 'Dorcas takes the twist to the window and tips a little into her palm, and looks at it a long time, and smells it, and goes very still.\n@dorcas: That’s not grave salt. That’s ham-salt. Bay salt, a pinch of saltpeter for the color, and juniper crushed in. My ham-salt. Nobody else in Hask makes it.\n@dorcas: Who’s had it this month? It’ll be in my book. Here — you look. The dyke came over in November and got into it, and my hand’s bad at the best of times, but it’s all there if you’ve the patience. I haven’t. Not for this.\nShe takes a long narrow book off a nail behind the bar and puts it in your hands.' }
        ],
        ledger: [
          { if: '!solved:ledger', say: '@dorcas: Well? Have you made it out? I can’t.' },
          { if: 'clue:dorcas_truth', say: '@dorcas: Fetched by himself, at dusk. Aye. I wrote it.' },
          { do: 'clue:dorcas_truth', say: 'You put your finger on the margin: fetcht by himself, at dusk. Dorcas reads her own hand upside down, and her mouth goes thin.\n@dorcas: Aye. He came for it himself. Never done that in his life — he sends the boy, or the cook. Said it was for the larder. The Hall killed its pig at Martinmas, and it’s been in brine a month.\n@dorcas: …And I’ll tell you the rest, since you’ve got that far.\n' + DORCAS_TRUTH }
        ],
        jet_button: { say: '@dorcas: Jet. Mourning jet, carved. There’s one family in Hask can afford jet, and you know which.' },
        wakeloaf: { say: '@dorcas: That’s wake-bread. He baked it himself, for every burying in Hask. Where did you get that out of?' },
        tract: { say: '@dorcas: The minister’s. He leaves them everywhere, like a cat leaves birds.' },
        '*': { say: '@dorcas: I sell salt. I don’t know about that.' }
      },
      verbs: { take: { say: '@dorcas: Try it.' }, hug: { say: 'Dorcas stands it for about a second, then pats your back twice, hard, like someone burping a baby.' } },
      bye: { say: '@dorcas: Mind the lines.' }
    },

    mallory: {
      name: 'Ezra Mallory', title: 'the minister of the new chapel', suspect: true, art: 'mallory',
      nouns: 'mallory, ezra, ezra mallory, minister, preacher, reverend, mr mallory, parson',
      desc: [
        { if: 'caught:mallory_hut', say: 'A thin, fervent man of forty in black, with a clerical collar and a scholar’s stoop. His boots, you know now, have been in the fen. He knows you know.' },
        { say: 'A thin, fervent man of forty in black, with a clerical collar, a scholar’s stoop, and the eyes of somebody who hasn’t slept properly in a week. Ink on his fingers. He keeps his feet under his desk.' }
      ],
      loc: [{ if: 'ch>=4', room: 'hall' }, { room: 'chapel' }],
      greet: [
        { if: 'ch>=4', say: '@mallory: I came to pray over the boy. Somebody here should do it in a decent fashion.' },
        { if: 'clue:mallory_truth', say: '@mallory: I have told you the truth. It has done me no good at all.' },
        { say: '@mallory: The Court has sent somebody. Good. Then perhaps somebody will finally put a stop to it.' }
      ],
      topics: {
        sineating: { label: 'The sin-eating', nouns: 'sin-eating, sin eating, bread, custom, bread of the dead, heathen, wake', say: '@mallory: A man is paid sixpence to eat bread off a corpse, and the parish believes its dead are thereby made clean. It is not faith. It is a bargain with the dark, conducted over a coffin.\n@mallory: I have preached against it for twenty years. They listen to me on Sunday, and on Monday they send for the sin-eater.' },
        absalom: { label: 'Absalom Crane', nouns: 'absalom, absalom crane, crane, sin-eater, sin eater, dead man', say: '@mallory: I knew him as well as any man here, which is to say not at all. He came to the chapel once, years ago, and sat at the back, and left before the blessing. He said the bread was the only true thing in Hask. He was not a stupid man. That was the pity of it.' },
        night: { label: 'Wednesday night', nouns: 'wednesday, wednesday night, night, alibi, where were you, hut, boots', rules: [
          { if: 'clue:mallory_truth', say: '@mallory: Ten o’clock, five pounds, and a tract on the table. That is all. He was alive.' },
          { lie: 'mallory_hut', tell: MALLORY_TELL, say: MALLORY_LIE, then: [{ if: 'caught:mallory_hut', do: 'clue:mallory_truth', say: 'You look at his boots. He looks at you looking.\n' + MALLORY_TRUTH }] }
        ] },
        aubrey: { label: 'Aubrey', nouns: 'aubrey, boy, son, ice', say: '@mallory: A gentle, troubled young man. He came to me in the autumn and asked whether a sin could be confessed on another’s behalf. I told him no. Each soul answers for itself. I have wondered since whether that was the right answer, or merely the true one.' },
        squire: { label: 'The squire', nouns: 'squire, ashdown, roland, roland ashdown, hall', say: '@mallory: Mr. Ashdown gave the land this chapel stands on. The only high ground in Hask. He has been very generous to us. I do not know why he cares to be.' },
        bell: { label: 'The bell', nouns: 'bell, bells, tower, ringing, midnight', if: 'ch>=2', say: '@mallory: There is no bell. There is a drowned tower and a story told to frighten children into their beds. I heard nothing on Friday night. I made sure to hear nothing.' }
      },
      shows: {
        tract: [
          { if: 'clue:mallory_truth', say: '@mallory: Yes, yes. Mine.' },
          { do: 'clue:mallory_truth', say: 'He looks at the tract in your hand for a long time.\n' + MALLORY_TRUTH }
        ],
        wakeloaf: { say: '@mallory: Take that away from me. Please.' },
        '*': { say: '@mallory: I don’t see what that has to do with me.' }
      },
      bye: { say: '@mallory: Go with God. Whatever else is out there.' }
    },

    ashdown: {
      name: 'Roland Ashdown', title: 'the squire of Hask', suspect: true, art: 'ashdown',
      nouns: 'squire, roland, ashdown, roland ashdown, mr ashdown, father, master, aubreys father',
      desc: [
        { if: 'ch>=3', say: 'A tall, heavy man of fifty with gray side-whiskers and a face like a shut door. He has changed his coat since this morning: this one has plain black buttons, all of them there. He stands at his son’s feet as if on guard.' },
        { if: 'has:jet_button', do: 'clue:coat_button', say: 'A tall, heavy man of fifty with gray side-whiskers and a face like a shut door, in a black mourning coat with jet buttons down the front: two, and a tuft of torn black thread where the third should be. Exactly where the button in your pocket would go.' },
        { say: 'A tall, heavy man of fifty with gray side-whiskers and a face like a shut door, in a black mourning coat buttoned to the throat with jet. He stands at his son’s feet as if on guard.' }
      ],
      loc: 'hall',
      greet: [
        { if: 'ended', say: '@ashdown: …' },
        { if: 'wake', say: '@ashdown: Well? Say it, or be silent and let the child eat.' },
        { once: 'greet_ashdown', say: '@ashdown: You are the clerk from Wendmouth. My son is dead. Say what you came to say and let us grieve.' },
        { say: '@ashdown: You again.' }
      ],
      topics: {
        aubrey: { label: 'Aubrey', nouns: 'aubrey, son, boy, ice, skating, accident, death', say: '@ashdown: He went skating in the night. He was always reckless on the ice. Tobit Loam found him at first light. That is the whole of it, and the Court may write it down.' },
        absalom: { label: 'Absalom Crane', nouns: 'absalom, absalom crane, crane, sin-eater, sin eater, salt, sealing', say: '@ashdown: A beggar who lived by eating dead men’s bread. Some fool of the old sort sealed his mouth with salt, I don’t doubt, to keep his sins in. It is a superstitious parish. You will have noticed.' },
        night: { label: 'Wednesday night', nouns: 'wednesday, wednesday night, night, alibi, where were you, out, house', rules: [
          { if: 'caught:ashdown_house', say: '@ashdown: You forget yourself. You are a clerk. I have answered you once.' },
          { lie: 'ashdown_house', tell: ASHDOWN_TELL, say: ASHDOWN_LIE }
        ] },
        wake: { label: 'The wake', nouns: 'wake, bread, christmas eve, burial, grave, hallowed ground', say: '@ashdown: My son will be buried on the island inside the wall, on Christmas Eve, with the bell rung and the bread eaten, as an Ashdown should be. Nothing the Court can say will alter that.' },
        money: { label: 'Forty pounds', nouns: 'forty pounds, money, pounds, bribe, fee, dusk', if: 'clue:book_last|clue:mallory_truth', say: 'For the first time, something moves in his face.\n@ashdown: I offered the man a fee to do his office decently, and to hold his tongue about my son’s — misfortune. He refused it. I came home. That is all.' },
        flood: { label: 'The flood of 1868', nouns: 'flood, 1868, sixty-eight, great water, hask cut, cut, thirteen, bank', if: 'clue:aubrey_letter|clue:register|clue:map1868', say: '@ashdown: Water does what water does. The bank went. I lost land, like everybody. What is this?\nHe doesn’t look at you. He looks out of the window — toward the tower.' }
      },
      shows: {
        jet_button: { say: '@ashdown: Jet is common enough in a house of mourning.' },
        aubrey_letter: { say: 'He reads the name on it — his own — and his hand comes out for it, and stops.\n@ashdown: Where did you get that?\nYou don’t tell him. He doesn’t ask again.' },
        map1868: { say: '@ashdown: That is my property, taken from my desk. I will have it back.\nYou keep it. He doesn’t move.' },
        '*': { say: '@ashdown: I have no interest in that.' }
      },
      verbs: { take: { say: 'You would have to go through him. Nobody has, in fifty years.' } },
      bye: { say: '@ashdown: Good night.' }
    },

    honora: {
      name: 'Honora Ashdown', title: 'Aubrey’s mother', art: 'honora',
      nouns: 'honora, honora ashdown, mrs ashdown, mother, wife, lady, mistress',
      desc: 'A small, upright woman in black silk, with a widow’s cap though she is not a widow, and a locket at her throat. She sits at her son’s head and does not take her eyes off him. She has not slept, you think, since Tuesday — or she has slept once, and can’t forgive herself.',
      loc: 'hall',
      greet: [
        { if: 'ended', say: '@honora: Thank you. I think. Thank you.' },
        { if: 'wake', say: 'Mrs. Ashdown looks up at you, and then at her husband, and says nothing at all.' },
        { if: 'clue:honora_truth', say: '@honora: Have you looked? …Don’t tell me yet.' },
        { if: 'ch>=3', say: '@honora: You came. Sit down. Not there — that is his chair.' },
        { say: '@honora: You’ve come about Aubrey. Sit with him a moment, if you will. Somebody should who isn’t afraid of him.' }
      ],
      topics: {
        aubrey: { label: 'Aubrey', nouns: 'aubrey, son, boy', say: '@honora: He was kind. Too kind for this house. He was always cold, even as a little boy — he’d come in from the garden blue and say he was perfectly warm. For eight years he has been — sad. Since he was twelve. I never knew why. His father knew.' },
        skates: { label: 'His skates', nouns: 'skates, skating, ice, skate', say: '@honora: Aubrey hadn’t been on the ice since he was fourteen. He hated it — he went through once, at the weir, and Tobit pulled him out. Those are his only skates, on the peg. Tobit brought them back. Look at them. You’ll see.' },
        vigil: { label: 'The vigil', nouns: 'vigil, wednesday, wednesday night, night, sat up, husband, roland, midnight, alibi', rules: [
          { if: 'clue:honora_truth', say: '@honora: Midnight, and his chair empty. One o’clock, and salt on his cuffs. I’ve told you. Have you used the key?' },
          { if: 'ch<3', say: '@honora: We sit up with him every night, my husband and I, as is proper.\nHer eyes go to her husband, at the foot of the trestle, and back to her son.\n@honora: Not now. Not in front of them both. Come back when the house is quiet.' },
          { lie: 'honora_vigil', tell: HONORA_TELL, say: HONORA_LIE, then: [{ if: 'caught:honora_vigil', do: 'clue:honora_truth give:study_key', say: 'You say nothing. You wait. She was raised never to fill a silence, and she can’t bear this one.\n' + HONORA_TRUTH }] }
        ] },
        tansy: { label: 'Tansy', nouns: 'tansy, girl, child, sin-eater, sin eater, bread', say: '@honora: The child who is to eat my son’s sins. I sent her a warm cloak. She sent it back. I don’t blame her.' }
      },
      shows: {
        jet_button: [
          { if: 'clue:honora_truth', say: '@honora: Yes. I know.' },
          { if: 'ch<3', say: 'She looks at the button in your palm, and then — quickly — away, at her husband’s back.\n@honora: Not here. Not in front of him. Come back when the house is quiet.' },
          { do: 'clue:honora_truth give:study_key', say: 'She takes the button from your palm and holds it to the candle a long time.\n@honora: Jet from Sallow. I bought eleven of them myself, for his mourning coat, when his mother died. There were eleven on Monday.\n' + HONORA_TRUTH }
        ],
        aubrey_letter: { say: 'She reads it. She reads it again. Then she folds it along its own creases, carefully, and gives it back to you, and puts both her hands over her mouth.' },
        '*': { say: '@honora: I can’t think about anything else just now. Forgive me.' }
      },
      bye: { say: '@honora: Thank you for sitting with him.' }
    },

    tobit: {
      name: 'Tobit Loam', title: 'the eel-man at the weir', suspect: true, art: 'tobit',
      nouns: 'tobit, tobit loam, loam, eel-man, eel man, eelman, fisherman, old man, weir keeper',
      desc: [
        { if: 'clue:tobit_truth', say: 'A short, broad, bow-legged old man in a tarred smock and a flat cap, with hands like roots. He told you, and it hasn’t made him lighter. He keeps his palms turned in against his smock.' },
        { say: 'A short, broad, bow-legged old man in a tarred smock and a flat cap, with hands like roots and a face weathered dark as a walnut. There are raw red stripes across both his palms.' }
      ],
      loc: [{ if: 'ch>=4', room: 'hall' }, { room: 'weir' }],
      greet: [
        { if: 'ch>=4', say: '@tobit: Came to see him off. Somebody ought.' },
        { if: 'clue:tobit_truth', say: '@tobit: Pole’s yours. Bring it back, or don’t.' },
        { say: '@tobit: Mind the boards. They’re wet.' }
      ],
      topics: {
        aubrey: { label: 'Finding Aubrey', nouns: 'aubrey, aubrey ashdown, boy, found, finding, ice, skates, body, tuesday', rules: [
          { if: 'clue:tobit_truth', say: '@tobit: Under the tower. Two o’clock. I’ve said it now. Don’t make me say it again.' },
          { lie: 'tobit_ice', tell: TOBIT_TELL, say: TOBIT_LIE, then: [{ if: 'caught:tobit_ice', do: 'clue:tobit_truth give:pole', say: 'You look at his hands. He looks at them too, as if they belonged to someone else.\n' + TOBIT_TRUTH }] }
        ] },
        punt: { label: 'The punt', nouns: 'punt, pole, boat, tower, mere, out there', rules: [
          { if: 'has:pole', say: '@tobit: Follow the withies. Keep the tower on your left hand coming back. And don’t look down into the water too long, out over the old parish. They look back.' },
          { say: '@tobit: Punt’s mine and the pole’s mine, and nobody goes out to that tower. Nobody’s any business there.' }
        ] },
        bell: { label: 'The bell', nouns: 'bell, bells, ringing, knell, midnight', if: 'ch>=2', say: '@tobit: Bell’s rung three times since sixty-eight. All night, the night of the flood, till it stopped. Monday night, for the boy. And Friday, the night you come. Three and two, both times.\n@tobit: Nobody rung it Friday. My punt was tied up and my pole was in my shed and I was sat on it.' },
        flood: { label: 'The flood', nouns: 'flood, 1868, sixty-eight, great water, mary, annis, wife, daughter, thirteen, cut', say: '@tobit: My Mary and my girl Annis was in that tower. Annis was nine. I was out on the wash with the eel-traps, and couldn’t get back for the water. I heard them ringing all night. I could hear which was which, by the end.\n@tobit: Absalom was the only one come down. Twelve years old, holding the clapper. I never forgave him for living. Then I did. Too late to tell him so.' },
        weir: { label: 'The weir', nouns: 'weir, paddles, sluice, low water, tide, crypt, chains', say: '@tobit: The board says how. It’s old. The chains has been crossed since sixty-eight — the Hall had them so, after — and now pull one paddle and its neighbors come with it. Work it out with your hands. And only at the ebb, at night.' },
        absalom: { label: 'Absalom Crane', nouns: 'absalom, absalom crane, crane, sin-eater, sin eater', say: '@tobit: Ate my Mary’s sins, and my girl’s, when they had them out of the tower in the summer. Ate all of them, all thirteen, sat on the steps of the church with his feet in the water, twelve years old. Then they put them back down in the crypt, for the water come back. He never got over it. Nor did I.' }
      },
      shows: {
        skates: [
          { if: 'clue:tobit_truth', say: '@tobit: I know. I know whose skates they are.' },
          { do: 'clue:tobit_truth give:pole', say: 'He looks at the rusty blades, the rotten straps. He doesn’t touch them.\n@tobit: Never been on the ice, them. Not in years. You’ve seen that, haven’t you.\n' + TOBIT_TRUTH }
        ],
        '*': { say: '@tobit: Can’t help you there.' }
      },
      bye: { say: '@tobit: Mind the boards.' }
    },

    tansy: {
      name: 'Tansy', title: 'the sin-eater’s girl', art: 'tansy',
      nouns: 'tansy, girl, child, apprentice, sin-eaters girl',
      desc: [
        { if: 'wake', say: 'A thin girl of twelve in a white apron much too big for her, with her hands clasped so tight the knuckles shine. She’s looking at the bread on the boy’s breast the way you’d look at a dog that might bite.' },
        { say: 'A thin, fierce girl of twelve with chopped-off hair and a man’s jacket over her apron, sitting very straight on a stool with a candle in her lap. She looks at you as if deciding whether you’re worth the light.' }
      ],
      loc: [{ if: 'ch>=4 solved:knell', room: 'hall' }, { room: 'hut' }],
      greet: [
        { if: 'ended', say: '@tansy: Bye, then.' },
        { if: 'wake', say: '@tansy: You rang for him. I heard. Everybody heard.' },
        { if: 'ch>=4', say: '@tansy: You came. Nobody else has, today. They’re all up at the Hall.' },
        { once: 'greet_tansy', say: '@tansy: Shut the door. He’s not to get cold.\nShe looks you up and down.\n@tansy: You’re not from here. Good. Nobody from here will sit with him.' },
        { say: '@tansy: You again. Shut the door. He’s not to get cold.' }
      ],
      topics: {
        absalom: { label: 'Absalom', nouns: 'absalom, absalom crane, crane, him, sin-eater, sin eater', say: '@tansy: He found me in a ditch when I was six, in the snow, and carried me home on his back, and nobody in Hask would take me but him. He taught me letters, and the count, and how you bake for the dead.\n@tansy: He was the only one come down out of the tower in sixty-eight. He said the bell saved him. He held on to the clapper so it couldn’t ring him off.' },
        salt: { label: 'The salt in his mouth', nouns: 'salt, mouth, sealing, sealed, cloth, sin-cloth, eyes, throat, found', rules: [
          { if: 'clue:cloth', say: '@tansy: I told you. It went in after.' },
          { if: '!clue:mouth_salt', say: '@tansy: Look at him first. Go on. He won’t mind. Then ask me.' },
          { do: 'give:salt_twist clue:cloth', say: '@tansy: You seal a sin-eater after he’s dead. Everybody knows that. His eyes shut, his hands folded left over right, and the salt in his mouth to keep the sins in, so they don’t walk. That’s for after.\n@tansy: His eyes was open when I found him. His hands was all anyhow. And his cloth — his own sin-cloth, that he puts over his face when he eats — was bitten right through. I looked. There wasn’t no salt down his throat. Not a grain. Only in his mouth. It went in after.\nShe holds out a twist of brown paper.\n@tansy: I kept some. I don’t know why. You have it.' }
        ] },
        sineating: { label: 'Sin-eating', nouns: 'sin-eating, sin eating, eating, bread, how, custom, stamps, cross, wheel, knot', do: 'note:stamps', say: '@tansy: Bread and salt on the breast of the dead. You put the cloth over your face and eat it over them, and their sins go into you, and they go clean into the ground. And then you live outside the wall.\n@tansy: The bread’s stamped, so you know what you’re eating. The cross for a good death. The wheel for a woman dead in childbed. The knot for one that did it himself.' },
        loaf: { label: 'The burned loaf', nouns: 'loaf, burned loaf, wake-loaf, pieces', if: 'has:wakeloaf', rules: [
          { if: 'solved:loaf', say: '@tansy: A · A. Aubrey Ashdown. Absalom baked it Tuesday and stamped it with the knot, and he cried doing it. He said the parish ought to know what it was eating, for once.\n@tansy: He never put it on the fire. He wouldn’t. Somebody else did.' },
          { say: '@tansy: That’s wake-bread. His. Put it together and I’ll tell you whose.' }
        ] },
        aubrey: { label: 'Aubrey Ashdown', nouns: 'aubrey, aubrey ashdown, boy, squires son, monday', say: '@tansy: He came here Monday night. Late. He sat where you’re standing and talked to Absalom for an hour with the door shut. When he went, Absalom was sick in the yard. Then at two the bell rang. Three and two.' },
        wednesday: { label: 'Wednesday night', nouns: 'wednesday, wednesday night, night, dorcas, visitor, sent away', say: '@tansy: Absalom sent me down to Dorcas’s for the night. He said there was somebody coming, and it wasn’t for me to see. I slept on her settle.\n@tansy: I woke up once and the back door was open and she wasn’t there. Then she was, with her shawl all wet. She didn’t say. I didn’t ask.' },
        book: { label: 'His book', nouns: 'book, sin-book, sin book, his book, writing, wrote', rules: [
          { if: 'has:sinbook', say: '@tansy: That’s all of them. Every sin he ever ate. Fold them like the hands are folded.' },
          { if: 'ch<2', say: '@tansy: He wrote them all down. Every one he ate. It’s hid. Ask me tomorrow, when it’s light. I won’t get it out with him lying there in the dark.' },
          { do: 'give:sinbook', say: 'She goes to the settle, lifts the seat, and takes out a little book wrapped in oilcloth.\n@tansy: He said if anything ever happened, I was to give his book to somebody from outside. You’re from outside.\n@tansy: You won’t be able to read it. Nobody can but him. He wrote it folded, like the hands are folded.' }
        ] },
        hands: { label: 'Folded hands', nouns: 'hands, folded, folding, fold, left over right, first over last, cipher, code', say: '@tansy: Left over right. First over last. That’s how you fold the dead, he said — and that’s how he wrote his book, so nobody could read the sins but him: the first letter folded over on to the last.' },
        bell: { label: 'The bell', nouns: 'bell, bells, ringing, midnight, knell, count', if: 'ch>=2 ch<4', say: '@tansy: That was for Aubrey. Three big for a man, two little for twenty years. Absalom taught me the count.\n@tansy: Somebody rang it. Don’t ask me who. Nobody went out there. Nobody can.' },
        wake: { label: 'The wake', nouns: 'wake, eat, christmas eve, hall', say: '@tansy: They want me to eat at the wake. I’m twelve. Absalom said not till I was grown, and not ever if I didn’t want to. He said a sin-eater lives outside the wall and dies outside it, and nobody rings.\n@tansy: I don’t want to. But if I don’t, they’ll say the Ashdown boy walks, and it’ll be my fault.' },
        lowwater: { label: 'Low water', nouns: 'low water, crypt, tonight, tower, weir, charm, stone', if: 'ch>=3', rules: [
          { if: 'has:tansy_charm', say: '@tansy: Keep it on. Look through it if you’re not sure what you’re seeing.' },
          { do: 'give:tansy_charm', say: '@tansy: You’re going down there tonight. Into the crypt, where they are.\nShe takes a loop of string from round her own neck and puts it over yours: a gray flint with a hole worn through it.\n@tansy: Hag-stone. Absalom’s. Look through it if you’re not sure what you’re seeing. And come back up.' }
        ] },
        knell: { label: 'Ringing for Absalom', nouns: 'ring, ringing, knell, ring for him, bell, passing bell, absaloms knell, age, candlemas', if: 'ch>=4', rules: [
          { if: 'solved:knell', say: '@tansy: You rang for him. Thank you.' },
          { do: 'set:knell_asked', say: '@tansy: Nobody rings for a sin-eater. Ever. They’ll put him in that hole on the island, outside the wall, and that’ll be all.\n@tansy: You’ve got Tobit’s pole. Ring for him. The count’s on the board in the tower. He was a man. He’d have been thirty-eight come Candlemas.\n@tansy: Please.' }
        ] }
      },
      shows: {
        salt_twist: { say: '@tansy: That’s his. Keep it. Find out whose it is.' },
        jet_button: { say: '@tansy: That was in his fire? He never had nothing like that. Nobody who comes here has.' },
        tract: { say: '@tansy: The minister came Wednesday. Absalom told me he would. He laughed about it.' },
        wakeloaf: [{ if: 'solved:loaf', say: '@tansy: The knot. I know. He cried, stamping it.' }, { say: '@tansy: That’s wake-bread. His. Put it together and I’ll tell you whose.' }],
        sinbook: { say: '@tansy: Fold them like the hands are folded. Left over right. First over last.' },
        '*': { say: '@tansy: Don’t know.' }
      },
      verbs: { hug: { say: 'You put a hand on her shoulder. She lets it stay there for a moment before she shrugs it off.' } },
      bye: { say: '@tansy: Shut the door behind you.' }
    }
  };
  Object.keys(ABOUT).forEach(function (id) { if (S.npcs[id]) S.npcs[id].about = ABOUT[id]; });

  // ================================================================ PUZZLES
  // The trefoil knot of the bread-stamp, drawn as one closed line.
  function knotPath(cx, cy, r) {
    var d = '', n = 120;
    for (var i = 0; i <= n; i++) {
      var t = i / n * Math.PI * 2;
      var x = cx + r * (Math.sin(t) + 2 * Math.sin(2 * t)) / 3, y = cy + r * (Math.cos(t) - 2 * Math.cos(2 * t)) / 3;
      d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    return d + 'Z';
  }
  var LOAF_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="150" cy="150" r="132" fill="#e8c99a" fill-opacity=".55"/>' +
    '<circle cx="150" cy="150" r="124" stroke-width="12" stroke-opacity=".5" stroke-dasharray="2 7"/>' +
    '<circle cx="150" cy="150" r="108" stroke-opacity=".35"/>' +
    '<path d="M38 96C46 80 58 70 70 64M232 62C248 72 260 86 266 104M262 206C254 222 240 236 222 244M74 242C60 232 48 218 40 202" stroke-width="6" stroke-opacity=".45"/>' +
    '<rect x="96" y="66" width="108" height="108" rx="12" stroke-opacity=".55"/>' +
    '<path d="' + knotPath(150, 122, 44) + '" stroke-width="5"/>' +
    '<text x="150" y="226" text-anchor="middle" font-family="serif" font-size="34" font-weight="700" fill="currentColor" stroke="none">A · A</text>' +
    '<path d="M112 244H188" stroke-opacity=".5"/>' +
    '</svg>';
  var KNELL_PADS = [
    { id: 'great', label: 'Great bell', mark: '●', note: 'C3', dur: 1.1 },
    { id: 'small', label: 'Small bell', mark: '○', note: 'G4', dur: 0.7 },
    { id: 'pause', label: 'Pause', mark: '/', sep: true, sfx: 'tick' }
  ];
  // The ringers' count for Absalom Crane, a man of thirty-seven: three great, three small, seven great.
  var KNELL = ['great', 'great', 'great', 'small', 'small', 'small', 'great', 'great', 'great', 'great', 'great', 'great', 'great'];
  S.puzzles = {
    loaf: {
      title: 'The burned loaf',
      spec: { kind: 'jigsaw', title: 'The burned loaf', prompt: 'Nine black-edged pieces of a wake-loaf from the sin-eater’s hearth. There’s a stamp pressed into the crust, and letters cut under it. Fit the loaf back together.', rows: 3, cols: 3, svg: LOAF_SVG },
      can: 'has:wakeloaf',
      hints: ['Start with the rim: the scorched edge runs all the way round the eight outside pieces. The stamp sits in the middle.', 'The stamp is a square with a knot of three loops in it, a little above the center; the letters go at the bottom, under it.', 'Knot in the middle piece, the letters in the bottom middle, and the burned rim all round.'],
      solve: { do: 'clue:knot_loaf sfx:paper', say: 'The last piece goes in, and the loaf is whole in your hands: round, burned black at the rim. In the middle, the square print of a bread-stamp — not the cross, not the wheel. The knot. And under it, cut into the crust with a knife point: A · A.\nAubrey Ashdown’s wake-loaf, stamped for a death by his own hand. And somebody threw it on the fire.' }
    },
    ledger: {
      title: 'Dorcas’s salt-book',
      spec: {
        kind: 'grid', title: 'The salt-book', prompt: 'The week of the 18th, water-stained: four houses, by Dorcas’s signs, four kinds of salt, and four days. Put every entry back where it belongs.',
        cats: [{ name: 'House', items: ['Weir', 'Chapel', 'Hall', 'Hut'] }, { name: 'Salt', items: ['Bay salt', 'Table salt', 'Ham-salt', 'Grave salt'] }, { name: 'Day', items: ['Mon 18', 'Tue 19', 'Wed 20', 'Thu 21'] }],
        answer: [['Weir', 'Bay salt', 'Mon 18'], ['Chapel', 'Table salt', 'Tue 19'], ['Hall', 'Ham-salt', 'Wed 20'], ['Hut', 'Grave salt', 'Thu 21']],
        clues: [
          'Coarse bay salt is for the eel barrels at the weir, and for nothing else.',
          'Monday’s salt went out in a sack, for barrels.',
          'The minister never buys anything but table salt: he says the rest is for heathens and hams.',
          'The minister’s order came the day after the eel-man’s.',
          'Grave salt is for laying out the dead. Tansy fetched it herself, for the hut.',
          'She fetched it the morning Absalom was found: Thursday.',
          'Ham-salt — bay salt, saltpeter, juniper — is made up for curing pork.'
        ]
      },
      can: 'has:ledger',
      hints: ['Start with what’s certain: bay salt is only for eel barrels, so it went to the Weir — and Monday’s sack was for barrels.', 'The minister buys only table salt, the day after the eel-man: Tuesday. Tansy fetched grave salt for the hut on Thursday. What’s left?', 'Weir, bay salt, Monday. Chapel, table salt, Tuesday. Hall, ham-salt, Wednesday. Hut, grave salt, Thursday.'],
      solve: { do: 'clue:ham_salt sfx:page', say: 'The smear comes clear. Monday, bay salt to the weir. Tuesday, table salt to the chapel. Thursday, grave salt to the hut, for laying out.\nAnd Wednesday the 20th — the day Absalom Crane died — ham-salt, a full pound, to the Hall. In the margin, in Dorcas’s bad, square hand: fetcht by himself, at dusk.\nThe Hall killed its pig at Martinmas. Its hams have been in brine a month.' }
    },
    book: {
      title: 'Absalom’s last entry',
      spec: { kind: 'cipher', mode: 'atbash', title: 'The last entry', prompt: 'Wednesday the 20th, in Absalom’s big careful capitals. On the flyleaf: FOLD THEM AS THE HANDS ARE FOLDED.', answer: 'ASHDOWN SAID HE WOULD COME BACK', tool: true },
      can: 'has:sinbook',
      hints: ['The flyleaf says FOLD THEM AS THE HANDS ARE FOLDED — and Tansy says the dead are folded left over right, first over last.', 'First over last: A for Z, B for Y, C for X, and so on. The first word, ZHSWLDM, is a name you know.', 'ASHDOWN SAID HE WOULD COME BACK.'],
      solve: { do: 'clue:book_last sfx:page', say: 'The letters turn over in your head, first for last, and the words come up out of them like things out of water.\n' + BOOK_DONE }
    },
    weir: {
      title: 'The paddles at the weir',
      spec: {
        kind: 'toggles', title: 'The paddles at the weir', prompt: 'Five paddle-gates on crossed chains. The board: MERE SLUICE up, RIVER GATE up, EEL TRAP down, VILLAGE DYKE down, HALL DRAIN up. “Chains crossed since sixty-eight,” says the chalk: “one pulls another.”',
        n: 5, start: [1, 0, 1, 1, 0], goal: [1, 1, 0, 0, 1], links: [[0, 1], [1, 2, 4], [2, 3], [1, 3, 4], [0, 4]],
        layout: 'row', labels: ['Mere sluice', 'River gate', 'Eel trap', 'Village dyke', 'Hall drain']
      },
      can: 'ch>=3',
      hints: ['The board gives the goal: mere sluice up, river gate up, eel trap down, village dyke down, Hall drain up. Pull one paddle and watch which others move with it.', 'The Hall drain drags the mere sluice with it; the eel trap drags the village dyke; the mere sluice drags the river gate.', 'Pull the mere sluice, the eel trap and the Hall drain — once each.'],
      solve: { do: 'set:low_water sfx:water', say: 'The last chain runs out over its drum with a scream of iron, and the river takes the weir in both hands. The roar doubles. Out on the mere, very slowly, the water begins to go down off the old parish — roofs first, black and streaming, then walls, then the gravestones, leaning together in the mud like people who have been waiting a long time to be let out.\nBy midnight the stair in the tower will be dry. The crypt is under the chancel.' }
    },
    knell: {
      title: 'The passing bell',
      spec: {
        kind: 'sequence', title: 'The passing bell', prompt: 'The great bell’s rope, new and pale; the small bell’s, old and black. The ringers’ count is on the board. Ring for Absalom Crane.',
        pads: KNELL_PADS, answer: KNELL, check: 'end', checkLabel: 'Let the ropes go still', max: 30,
        tapeHint: 'Nothing rung yet', emptyText: 'You haven’t rung anything yet.', failText: 'The strokes go out over the water, and they are wrong: nobody who heard them would know them for his. Let the bells go quiet, and ring again.', status: 'Ring the count, then let the ropes go still.'
      },
      can: 'knell_asked',
      hints: ['The ringers’ count: a man gets three strokes of the great bell; then the small bell once for every ten full years; then the great bell once for every year over.', 'Absalom was twelve in March 1868, and would have been thirty-eight at Candlemas: he was thirty-seven. Three great, three small, seven great.', 'Great three times, small three times, great seven times: thirteen strokes.'],
      solve: { do: 'sfx:bell', say: 'You ring for him. Three for a man, slow, the great bell leaning over your head like a falling roof. Three on the small bell for thirty years. Seven on the great for the seven over. Thirteen strokes go out over the mere and across the fen to Hask, and every window there, you know, has a face in it.\nThe ropes go still.\nAnd from under the water — from the nave, where the fallen treble lies mouth up in the mud — one small, high, clear note answers. Just one. Then nothing at all.\nThirteen strokes. You only now think to count the thirteen in the crypt.' }
    }
  };

  // ================================================================ CLUES (the case board)
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  S.clues = {
    'person:ashdown': person('ashdown', 'The squire of Hask, Aubrey’s father. Says his son died skating, and that he has sat with him every night since.'),
    'person:mallory': person('mallory', 'Minister of the new chapel. Has preached against the sin-eating for twenty years: “the bread of the dead.”'),
    'person:tobit': person('tobit', 'The eel-man at the weir. Found Aubrey, he says, on the ice. Lost his wife and his little daughter in the flood of 1868.'),
    'person:dorcas': person('dorcas', 'Keeps the Bittern, and sells every grain of salt in Hask — and writes it all down.'),
    writ_letter: { title: 'The letter to the Court', kind: 'word', icon: 'writ', nouns: 'letter, information, a c', text: 'Pinned to your writ, signed only “A. C.”: “A death at Hask is not what it is said to be. Send somebody before the wake.”' },
    mouth_salt: { title: 'A mouth full of salt', kind: 'thing', icon: 'salttwist', nouns: 'salt, mouth', text: 'Absalom Crane, found on Thursday morning: eyes open, mouth packed with coarse gray-pink salt flecked with crushed juniper. Not grave salt.' },
    cloth: { title: 'The bitten cloth', kind: 'thing', nouns: 'cloth, sin-cloth, throat', text: 'Tansy: Absalom’s own sin-cloth was over his face, bitten through. His eyes were open, his hands anyhow, and there was no salt in his throat — only in his mouth. “It went in after.”' },
    knot_loaf: { title: 'The knot', kind: 'thing', icon: 'wakeloaf', nouns: 'knot, loaf', text: 'Aubrey’s wake-loaf, pieced together from the sin-eater’s cold hearth: stamped with the knot — the mark for one who took his own life — and cut A · A. Somebody threw it on the fire.' },
    jet_button: { title: 'A jet button', kind: 'thing', icon: 'jetbutton', nouns: 'button, jet', text: 'In the ashes of the sin-eater’s hearth: a carved jet mourning button, the thread torn through the shank. Jet is dear. One family in Hask wears it.' },
    coat_button: { title: 'The missing button', kind: 'thing', icon: 'jetbutton', nouns: 'coat, missing button', text: 'The squire’s mourning coat: jet buttons, and a tuft of torn thread where the third should be. The button from the sin-eater’s hearth matches it.' },
    ham_salt: { title: 'Ham-salt, Wednesday', kind: 'time', icon: 'saltbook', nouns: 'ham-salt, ham salt, ledger', text: 'Dorcas’s salt-book: ham-salt — bay salt, saltpeter and juniper — to the Hall on Wednesday the 20th, “fetcht by himself, at dusk.” The Hall killed its pig a month ago.' },
    midnight_knell: { title: 'The midnight bell', kind: 'time', nouns: 'bell, knell, midnight', text: 'Friday midnight: three strokes of the great bell and two of the small. By the ringers’ count, a man of twenty — Aubrey’s age. Nobody could reach the tower.' },
    aubrey_letter: { title: 'Aubrey’s letter', kind: 'word', icon: 'aubreyletter', nouns: 'letter, aubrey', text: '“Absalom says a sin can be given as well as eaten. So I have given him yours… Hask Cut. Thirteen of them in the tower, ringing… Don’t let them say it was the ice.”' },
    book_last: { title: 'Absalom’s last entry', kind: 'word', icon: 'sinbook', nouns: 'book, entry, forty pounds', text: 'Wednesday the 20th: the squire came at dusk with forty pounds to have his son’s sins eaten in silence. Absalom refused, and said he would speak the father’s sin aloud over the bread. “ASHDOWN SAID HE WOULD COME BACK.”' },
    map1868: { title: 'If it comes to it', kind: 'thing', icon: 'dykemap', nouns: 'map, hask cut', text: 'The squire’s map of Hask Level, 1867: a pencil line across the bank at Hask Cut, on the old parish side, and in his hand: “If it comes to it — here. R. A.”' },
    register: { title: 'The thirteen', kind: 'time', icon: 'register', nouns: 'register, thirteen, flood', text: 'March 1868: the bank cut at Hask Cut by night; thirteen drowned in the church tower, ringing for help. Laid in the crypt, never buried. Absalom Crane, aged twelve, taken alive from the bell.' },
    dorcas_truth: { title: 'A lantern on the Hall path', kind: 'time', nouns: 'lantern, hall path, half past eleven', text: 'Dorcas, Wednesday, half past eleven: taking soup to the hut, she saw a man with a lantern, in a long coat, going down the Hall path to Absalom’s door. She turned back.' },
    honora_truth: { title: 'An empty chair', kind: 'time', nouns: 'midnight, chair, garden door, cuffs', text: 'Mrs. Ashdown slept. At midnight on Wednesday the squire’s chair was empty; at one he came in by the garden door, wet to the knees, with salt crusted on his cuffs.' },
    tobit_truth: { title: 'Not the ice', kind: 'word', nouns: 'ice, tower, two oclock', text: 'Tobit: at two in the morning Aubrey was in the water under the belfry, his hands torn from the bell rope. The squire had him laid on the ice, with his skates on.' },
    mallory_truth: { title: 'Ten o’clock', kind: 'time', nouns: 'ten, five pounds, tract', text: 'The minister went to the hut at ten on Wednesday to pay Absalom to leave Hask. He left him alive — and Absalom said he had refused forty pounds that afternoon.' },
    lie_dorcas_night: { title: 'Dorcas’s tell', kind: 'lie', npc: 'dorcas', text: 'Said she never left the inn on Wednesday night — and looked at her shawl, its hem stiff with fen-mud.' },
    lie_mallory_hut: { title: 'The minister’s tell', kind: 'lie', npc: 'mallory', text: 'Said he has never set foot in the sin-eater’s hut — and hid his boots, salt-marked across the toes.' },
    lie_ashdown_house: { title: 'The squire’s tell', kind: 'lie', npc: 'ashdown', text: 'Said he hasn’t left the house since his son died — and his hand went to the gap in his coat where a jet button should be.' },
    lie_honora_vigil: { title: 'Mrs. Ashdown’s tell', kind: 'lie', npc: 'honora', text: 'Said her husband sat up all of Wednesday night — and looked at the door of his study.' },
    lie_tobit_ice: { title: 'Tobit’s tell', kind: 'lie', npc: 'tobit', text: 'Said he found Aubrey on the ice at first light — and looked at the rope burns on his own hands.' }
  };

  S.notes = {
    stamps: { title: 'The bread-stamps', text: 'Stamped into the wake-loaf, so the sin-eater knows what he eats: the cross for a good death. The wheel for a woman dead in childbed. The knot for one who did it himself.' },
    weirboard: { title: 'The weir board', text: 'To draw the mere down off the church at the ebb: MERE SLUICE up. RIVER GATE up. EEL TRAP down. VILLAGE DYKE down. HALL DRAIN up. In chalk: “Chains crossed since 68. One pulls another.”' },
    ringers: { title: 'The ringers’ count', text: 'For a man, three strokes of the great bell; for a woman, two; for a child, one. Then the small bell once for every ten full years of the life; then the great bell once for every year over. Ring for no one living.' }
  };

  S.scripts = {
    hearth: HEARTH,
    loaf: [{ if: 'solved:loaf', say: LOAF_DONE }, { if: '!has:wakeloaf', say: 'Pick the pieces up first: *take loaf*.' }, { do: 'puzzle:loaf', say: 'You lay the black pieces out and start to fit them together.' }],
    hagstone: [
      { if: 'in:crypt', say: 'You lift the stone and look through the hole. Thirteen shapes under sailcloth — and the fourteenth place at the end of the shelf is not empty. You lower the stone. It is empty. You don’t look again.' },
      { if: 'in:hall', say: 'Through the hole, the boy on the trestle is soaked through, and water runs from his sleeves and patters on the floor. You lower the stone. He is dry, and combed, and still.' },
      { if: 'in:tower', say: 'Through the hole, the great bell’s rope is swinging, slowly, as if someone had just let it go. You lower the stone. It hangs straight.' },
      { if: 'in:hut', say: 'Through the hole, Absalom Crane’s eyes are shut, and his hands are folded, left over right. You lower the stone. They aren’t.' },
      { if: 'in:mere|in:nave|in:island|in:reeds', say: 'Through the hole, the water is full of faces, looking up. You lower the stone. The water is full of sky.' },
      { say: 'Through the hole: the same, only colder.' }
    ],
    sleep: [
      { if: 'ch=1 clue:mouth_salt clue:cloth solved:loaf met:ashdown met:mallory', do: 'set:sill_broken sfx:bell ch:2', say: 'You lie down in your clothes with the lantern turned low, and listen to the wind go over the thatch, and don’t mean to sleep, and sleep.\nYou wake all at once in the dark. Something has woken you. Then it comes again, from out over the water, so low you feel it in the bed-frame more than hear it: the great bell of the drowned church.\nOne. Two. Three.\nThen, quick and high, a smaller bell: one, two.\nThen nothing — only the wind, and the water, and a sound at the window like somebody breathing on the glass, which is the wind too. You don’t get up to look. You lie very still until it’s light.' },
      { if: 'ch=1', then: function (ctx) { ctx.say('You lie down in your clothes and stare at the line of salt on the sill. You won’t sleep. Not yet — not with ' + left(ctx, NIGHT1) + '.'); } },
      { if: 'ch=2', say: 'It’s broad day, gray as it is. The wake is tomorrow. There’s no sleeping now.' },
      { if: 'ch=3 clue:honora_truth clue:map1868 solved:weir clue:register', do: 'clr:low_water ch:4', say: 'You don’t undress. You lie on the bed with the smell of the crypt in your clothes and listen to the water coming back over the old parish: a long, slow, contented sound, like something settling into a bath.\nAt three the bell rings once. Only once. You count anyway, and keep on counting long after there is nothing left to count.' },
      { if: 'ch=3', then: function (ctx) { ctx.say('You lie down, and get up again. You can’t rest yet — not with ' + left(ctx, NIGHT2) + '.'); } },
      { say: 'Not tonight. Tonight there’s a wake.' }
    ]
  };
  // What's still undone before a night's sleep, as a list.
  var NIGHT1 = [['clue:mouth_salt', 'Absalom unlooked at'], ['clue:cloth', 'Tansy unasked about the salt'], ['solved:loaf', 'the burned loaf in pieces'], ['met:ashdown', 'the squire not yet called on'], ['met:mallory', 'the minister not yet called on']];
  var NIGHT2 = [['clue:honora_truth', 'Mrs. Ashdown waiting for you at the Hall'], ['clue:map1868', 'the squire’s study unsearched'], ['solved:weir', 'the paddles at the weir unset'], ['clue:register', 'the crypt unvisited']];
  function left(ctx, list) {
    var out = list.filter(function (x) { return !ctx.cond(x[0]); }).map(function (x) { return x[1]; });
    return out.length < 2 ? out.join('') : out.slice(0, -1).join(', ') + ' and ' + out[out.length - 1];
  }

  // ================================================================ STEPS: GOALS AND HINTS
  // Each step is a goal for its chapter; the current step is the first one not yet done, and
  // `hint` explains it. Every done-condition is a single condition token.
  var OBJ = [
    // chapter 0: the causeway
    { id: 'writ', ch: 0, done: 'read_writ', text: 'Read the writ that sent you here: *read writ*.',
      hints: ['Everything you carry is in your Bag. The writ from the Court is the paper that sent you to Hask.', 'Open the Bag, tap the writ, and read it. (Or *read writ*.)'] },
    { id: 'inn', ch: 0, done: 'seen:inn', text: 'Get in out of the wind: the Bittern is east along the causeway.',
      hints: ['The only light on the causeway is the inn, to the east.', 'Go *east*.'] },
    { id: 'room', ch: 0, done: 'asked:dorcas:room', text: 'Ask the innkeeper for a room: *ask Dorcas about a room*.',
      hints: ['Dorcas Hobb keeps the Bittern. Talk to her: *talk to Dorcas*.', 'Ask her for a bed: *ask Dorcas about a room*.'] },
    // chapter 1: the first night
    { id: 'absalom', ch: 1, done: 'has:lantern', text: 'Ask Dorcas about Absalom Crane — the “A. C.” who wrote to the Court.',
      hints: ['The letter pinned to your writ was signed A. C. Dorcas knows who that was.', 'Ask her about him: *ask Dorcas about Absalom*. She’ll give you a lantern for the dark.'] },
    { id: 'body', ch: 1, done: 'clue:mouth_salt', text: 'Take the lantern south to the sin-eater’s hut, and look at Absalom.',
      hints: ['The sin-eater’s hut is south of the Bittern, past the last lamp. You can’t go without a lantern.', 'Go *south* to the hut, then *examine Absalom*.'] },
    { id: 'tansy', ch: 1, done: 'clue:cloth', text: 'Ask Tansy, who keeps his vigil, about the salt in his mouth.',
      hints: ['The girl at his head is Tansy. She found him. *talk to Tansy*.', 'Ask her what she found: *ask Tansy about the salt*.'] },
    { id: 'loaf', ch: 1, done: 'solved:loaf', text: 'Something was burned in the hut’s cold hearth. Find it, and piece it together.',
      hints: ['Search the hearth in the hut: *search hearth*.', 'Take what you find (*take loaf*, *take button*), then *examine loaf* and fit the pieces together.', 'The knot goes in the middle, the letters A · A at the bottom, the burned rim all round.'] },
    { id: 'hall', ch: 1, done: 'met:ashdown', text: 'Pay your respects at Ashdown Hall, east of the inn: talk to the squire.',
      hints: ['Ashdown Hall is east of the Bittern. The squire is keeping watch over his son.', 'Go to the Hall and *talk to the squire*. While you’re there, *watch* him and ask where he was on Wednesday night.'] },
    { id: 'chapel', ch: 1, done: 'met:mallory', text: 'Call on the minister at the new chapel, north of the inn.',
      hints: ['The new chapel is north of the Bittern. Its minister preached against the sin-eater.', 'Go to the chapel and *talk to Mallory*. Then *watch Mallory* and ask him about Wednesday night.'] },
    { id: 'sleep1', ch: 1, done: 'ch>=2', text: 'Go up to your room under the eaves, and sleep — if you can.',
      hints: ['Your room is up the stair at the Bittern. The night’s work is done.', 'Go to the Bittern, go *up*, and *sleep*.'] },
    // chapter 2: the day
    { id: 'salt', ch: 2, done: 'has:ledger', text: 'Show Dorcas the salt from Absalom’s mouth, now there’s daylight to see it by.',
      hints: ['Tansy gave you a twist of the salt from his mouth. Dorcas sells every grain of salt in Hask.', 'At the Bittern: *show salt to Dorcas*.'] },
    { id: 'ledger', ch: 2, done: 'solved:ledger', text: 'Make out Dorcas’s water-stained salt-book: who bought which salt, and when.',
      hints: ['The salt-book is yours to work on now: *examine salt-book*.', 'Bay salt is only for eel barrels; the minister buys only table salt, the day after the eel-man; Tansy fetched grave salt on Thursday.'] },
    { id: 'dorcas', ch: 2, done: 'clue:dorcas_truth', text: 'Dorcas says she was in all Wednesday night. Find out the truth.',
      hints: ['Tansy slept at the inn on Wednesday, and says the back door was open in the night. Watch Dorcas’s face as you ask — or show her what her own book says.', '*talk to Dorcas*, then *watch Dorcas*, then *ask Dorcas about Wednesday night*. (Or *show salt-book to Dorcas*.)'] },
    { id: 'book', ch: 2, done: 'solved:book', text: 'Ask Tansy for Absalom’s book, and read his last entry.',
      hints: ['Tansy said his book was hidden, and to ask her in daylight. *ask Tansy about his book*.', 'Then *read sin-book*. Ask Tansy about folded hands if the writing beats you.'] },
    { id: 'tobit', ch: 2, done: 'clue:tobit_truth', text: 'Find out from Tobit Loam, at the eel-weir, where he really found Aubrey.',
      hints: ['The clocks at the Hall all stopped at ten past two, not at dawn. And Aubrey’s palms are rope-burned. Watch Tobit’s face as he answers — or show him the skates from the Hall.', 'At the weir: *talk to Tobit*, *watch Tobit*, *ask Tobit about finding Aubrey*. (Or take the skates from the Hall and *show skates to Tobit*.)'] },
    { id: 'tower', ch: 2, done: 'clue:aubrey_letter', text: 'Take the punt from the reed beds out to the drowned church, and climb the bell tower.',
      hints: ['With Tobit’s pole, the punt at the reed beds (east of the weir) will take you out over the mere. The tower is north of the open water.', 'Go *east* from the reeds, then *north* into the tower. Read the ringers’ board, and look at the coat on the beam.'] },
    // chapter 3: low water
    { id: 'honora', ch: 3, done: 'clue:honora_truth', text: 'Mrs. Ashdown has asked to see you. She says her husband sat up all Wednesday night. Find out the truth.',
      hints: ['She is at the Hall, by her son. Watch her face as she answers — or show her the jet button.', '*talk to Mrs. Ashdown*, *watch Mrs. Ashdown*, *ask her about the vigil*. (Or *show button to Mrs. Ashdown*.)'] },
    { id: 'study', ch: 3, done: 'clue:map1868', text: 'Search the squire’s study, north of the Long Room.',
      hints: ['Mrs. Ashdown’s key opens the study, north of the Long Room. Look at the coat on the stand, and at what’s on the desk.', 'Go *north* from the Long Room, *examine coat*, and *take map*.'] },
    { id: 'weir', ch: 3, done: 'solved:weir', text: 'Set the paddles at the eel-weir, as the board says, to let the mere down.',
      hints: ['At the weir, *read board*, then *pull paddles*.', 'Each paddle drags others with it. The Hall drain drags the mere sluice; the eel trap drags the village dyke; the mere sluice drags the river gate.'] },
    { id: 'crypt', ch: 3, done: 'clue:register', text: 'At low water, go down through the drowned nave into the crypt.',
      hints: ['With the mere down, the tower stair is dry: from the tower go *down* to the nave, and *down* again to the crypt.', 'In the crypt, *take register* and read it.'] },
    { id: 'sleep3', ch: 3, done: 'ch>=4', text: 'Go back to the Bittern and sleep. The wake is tomorrow.',
      hints: ['The night’s work is done. Your room is up the stair at the Bittern.', 'Go to your room, and *sleep*.'] },
    // chapter 4: the wake
    { id: 'tansy4', ch: 4, done: 'knell_asked', text: 'Go to Tansy at the hut. Nobody will ring for Absalom.',
      hints: ['Tansy is still at the hut with Absalom, south of the inn.', 'At the hut, *ask Tansy about ringing for Absalom*.'] },
    { id: 'knell', ch: 4, done: 'solved:knell', text: 'Ring Absalom Crane’s passing bell in the drowned tower: the right count, for a man of his years.',
      hints: ['Take the punt to the tower and *ring bell*. The count is on the ringers’ board.', 'He was twelve in 1868 and would have been thirty-eight at Candlemas. A man: three great; three small for thirty years; seven great for the years over.'] },
    { id: 'wake', ch: 4, done: 'wake', text: 'Go to the wake in the Long Room at Ashdown Hall.',
      hints: ['The whole parish is at the Hall, east of the inn.', 'Go to Ashdown Hall.'] },
    { id: 'accuse', ch: 4, done: 'accused:A', text: 'Say who killed Absalom Crane, how, and why: *accuse*.',
      hints: ['Look over the case board: who bought the salt, whose button was in the ashes, who came home at one in the morning with salt on his cuffs — and what was done at Hask Cut in 1868.', 'Make your accusation: the button is above the story. (Or *accuse*.)'] }
  ];
  S.steps = OBJ.map(function (o) { return o.id; });
  S.goals = OBJ.map(function (o) { return { id: 'g_' + o.id, if: 'ch=' + o.ch, text: o.text, done: o.done }; }).concat([
    { id: 'opt_mallory', if: 'ch>=1 ch<=3 met:mallory', text: 'If you can: find out where the minister really was on Wednesday night.', done: 'clue:mallory_truth' },
    { id: 'opt_ashdown', if: 'ch>=1 ch<=3 met:ashdown', text: 'If you can: catch the squire in a lie.', done: 'caught:ashdown_house' },
    { id: 'g_choose', if: 'ch=4 confessed', text: 'Decide what is done with the bread and salt on Aubrey’s breast.', done: 'ended' },
    { id: 'g_end', if: 'ch>=5', text: 'The wake is over.', done: 'ended' }
  ]);

  S.hints = [
    { id: 'choose', if: 'confessed', tiers: ['The bread and salt are still on the boy’s breast. Choose what is done with them — it can’t be undone.', 'Eat them yourself, make the squire eat them, or give them to the water. Use the choice on the Board, or the one that’s offered.'] }
  ].concat(OBJ.map(function (o) {
    return { id: o.id, if: 'ch=' + o.ch + (/^ch/.test(o.done) ? '' : ' !' + o.done), tiers: o.hints };
  }), [
    { id: 'any', tiers: ['Look over the Notes tab for what’s left to do, and the case board for what you know.', '*look* again where you are, and *talk to* whoever is there. Hask gives up its secrets slowly, but it gives them up.'] }
  ]);

  // ================================================================ TRIGGERS
  S.triggers = [
    { id: 'ch1', if: 'ch=0 asked:dorcas:room', do: 'ch:1' },
    { id: 'ch3', if: 'ch=2 solved:ledger clue:dorcas_truth solved:book clue:tobit_truth clue:aubrey_letter', do: 'ch:3 go:inn' },
    { id: 'crypt_bell', if: 'in:crypt', do: 'sfx:bell', say: 'Above you — through the stone, through the water, through the whole weight of the drowned church — a bell begins to ring.\nThe great bell, slow: one, two, three. Then the small bell: one, two, three. Then the great bell again, on and on, until you lose count, and find it again, and it stops.\nThirteen strokes.\nThere is nobody up there. You left nobody up there.' },
    { id: 'tower_after', if: 'in:tower clue:register', say: 'Your lantern isn’t the only light in the belfry. Another stands on the boards by the window — a good brass lantern from the Hall, burning. The folded gray coat on the beam has been gone through: unfolded, shaken, thrown down. And out through the louvers, a second punt is sliding away toward the reeds, its pole going in and out of the water without a sound.\nSomebody came out here for a letter. You have it.' },
    { id: 'wake', if: 'ch=4 solved:knell in:hall', do: 'set:wake', say: 'They turn when you come in: every face in Hask, white above black, in the candlelight. Somebody shifts, and salt whispers in a pocket.\nTansy stands at the foot of the trestle in a white apron too big for her. Dorcas is behind her, one hand on her shoulder. The minister stands apart, his lips moving. Tobit Loam is by the door with his cap crushed in his fists. Mrs. Ashdown sits at her son’s head. The squire stands at his feet.\n@ashdown: The Court’s clerk. Well? My son goes into hallowed ground tonight. Say you have no objection, and let the child eat.\nIt’s time to say it, in front of all of them: who killed Absalom Crane, how, and why. (*accuse*, or use the button above the story.)' }
  ];

  // ================================================================ TRY ANYTHING (story verbs)
  function nameOf(o) {
    if (!o) return null;
    var e = o.t === 'item' ? S.items[o.id] : o.t === 'feat' ? S.features[o.id] : o.t === 'npc' ? S.npcs[o.id] : null;
    if (!e) return null;
    return o.t === 'npc' || e.proper ? e.name : 'the ' + e.name;
  }
  // A reply for a verb that doesn't do anything here, with or without an object ({it}).
  function fun(none, some) {
    return function (ctx) {
      var nm = nameOf(ctx.ev && ctx.ev.o);
      ctx.to(ctx.me, nm && some ? some.replace(/\{it\}/g, nm).replace(/\{It\}/g, nm.charAt(0).toUpperCase() + nm.slice(1)) : none);
    };
  }
  // The first word typed picks the reply ("whistle" and "sing" are the same verb to the engine).
  function byWord(table, dflt) {
    return function (ctx) {
      var w = String((ctx.ev && ctx.ev.text) || '').toLowerCase().split(/\s+/)[0];
      (table[w] || dflt)(ctx);
    };
  }
  var SHOUT = byWord({
    scream: fun('You scream. The fen takes it flat and gives back nothing — and then, a long way out, something that might be an answer. You don’t do it again.', 'You scream at {it}. It doesn’t help either of you.')
  }, fun('You shout. The fen takes it flat and gives back nothing — and then, a long way out over the water, something that might be an answer. You don’t shout again.', 'You shout at {it}. Nothing answers. You’re glad.'));
  var SING = byWord({
    whistle: fun('You start to whistle, and stop. Nobody in Hask whistles after dark — and you find you don’t want to either.', 'You whistle at {it}. Nothing whistles back.'),
    hum: fun('You hum under your breath. It’s the tune Tansy hums. You didn’t mean it to be.', 'You hum at {it}.')
  }, fun('You sing a line of a carol, and the quiet out here makes it sound like something else. You stop.', 'You can’t play {it}.'));
  var TOUCH = fun('You put your hands in your pockets. It’s too cold to touch anything you don’t have to.', 'You touch {it}. Cold, like everything in Hask.');
  S.verbs = {
    call: SHOUT, shout: SHOUT, yell: SHOUT, scream: SHOUT,
    play: SING, sing: SING, whistle: SING, hum: SING,
    hold: TOUCH, feel: TOUCH,
    jump: fun('You jump, to get warm. The ground gives under you like a mattress. You don’t do it again.', 'You eye {it}, and think better of jumping on it.'),
    dance: fun('You stamp your feet to get the blood back. That’s as near to dancing as anyone gets in Hask in December.', 'You are not going to dance with {it}.'),
    clap: fun('You clap once. Out over the water, a flight of birds goes up all at once, complaining.', 'You clap at {it}. Nothing stirs.'),
    laugh: fun('You laugh, and it comes out wrong in the quiet, and you stop.', 'You laugh at {it}, and wish you hadn’t.'),
    kick: fun('You kick at the frozen mud.', 'You kick {it}. {It} doesn’t care.'),
    hit: fun('You hit the air. It doesn’t help.', 'Hitting {it} won’t help.'),
    hug: fun('You hug your coat around you. It’s a good coat, and it isn’t enough.', 'You put your arms round {it} for a moment.'),
    kiss: fun('There’s nobody to kiss in Hask.', 'You’d rather not.'),
    swim: fun('Not in that water. In December a man lasts in the mere about as long as a hymn.', 'Not in {it}.'),
    pray: fun('You close your eyes and say the words you learned as a child. Out here they sound very small, and the wind takes them before they’re finished.', 'You bow your head over {it} for a moment.'),
    think: fun('You set it out in your head like cards on a table: who was where, and when, and why. The case board does it better — tap Board.', 'You think about {it}. A closer look might tell you more: *examine* it.'),
    smile: fun('You smile. It feels like something you borrowed.', 'You smile at {it}.'),
    nod: fun('You nod to yourself, slowly.', 'You nod at {it}.'),
    cry: fun('You let yourself, for a moment. Then you wipe your face and look again. That’s the work.', 'You let yourself, for a moment. Then you look again.'),
    sit: fun('You sit for a moment. The cold comes up through whatever you sit on, the way it does everywhere in the fen.', 'You sit on {it} for a moment.'),
    sleep: fun('Not here. Your bed is at the Bittern, up under the eaves, with salt on the sill.', 'You’re not lying down on {it}.'),
    eat: fun('You’re not hungry. Nobody in Hask eats much, the week of a wake.', 'You’re not going to eat {it}.'),
    drink: fun('There’s beer at the Bittern. The water in the fen is not for drinking.', 'Better not drink {it}.'),
    wave: fun('You wave, at nobody. Out on the fen something white lifts off — a heron. It was a heron.', 'You wave at {it}.'),
    knock: fun('You knock on the nearest wood. In Hask, things knock back. Not this time.', 'You knock on {it}. Nothing answers. You’re glad.'),
    climb: fun('There’s nothing here to climb.', 'You’d rather not climb {it}.'),
    ring: fun('There’s nothing here to ring. The only bells in Hask are out in the drowned tower.', 'You can’t ring {it}.'),
    salt: fun('Salt what?', 'You’ve no salt of your own to spare, and Dorcas would know.'),
    dig: fun('Dig what?', 'You’ve no spade, and it isn’t your work.'),
    light: fun('Your lantern is lit already.', 'You can’t light {it}.'),
    wear: fun('Wear what?', 'You’d rather not wear {it}.')
  };

  // ================================================================ OPENING
  S.onStart = { say: 'Hask, in the fen country. Friday, the twenty-second of December, 1893.\nThe carrier’s cart sets you down where the causeway begins, takes your shilling, and turns back for Wendmouth without a word, as fast as the horse will go. You watch it until it’s small.\nYou are an apparitor of the Consistory Court: a clerk with a warrant, sent to look at a death before the dead are buried. Your writ is in your coat. (Your first duty: *read writ*. If you are ever stuck, ask for a *hint*.)' };

  // ================================================================ THE ACCUSATION
  var HOWS = [
    { id: 'smother', label: 'Smothered him with his own sin-cloth, then packed his mouth with salt' },
    { id: 'poison', label: 'Poisoned his bread and salt' },
    { id: 'drown', label: 'Held him under at the weir, then carried him home' },
    { id: 'fright', label: 'Frightened him to death with the drowned bell' }
  ];
  var WHYS = [
    { id: 'cut', label: 'To bury what was done at Hask Cut in 1868' },
    { id: 'grave', label: 'To get Aubrey buried in hallowed ground' },
    { id: 'heathen', label: 'To put an end to the sin-eating' },
    { id: 'drowned', label: 'Because Absalom lived when the thirteen drowned' }
  ];
  function labelOf(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label; return id || '—'; }
  function lc(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  var DENIAL = {
    mallory: '@mallory: I went to that hut to beg him — to beg, God help me, with five pounds in my hand. I left him alive and laughing at me. I have never laid a hand on any man.',
    tobit: '@tobit: I moved a dead boy. I’ll answer for that. I never touched a living man. Not him. Never him.',
    dorcas: '@dorcas: I sold salt, and I turned round on a dark path. That’s what I did. That’s all I did, and it’s enough to be going on with.'
  };
  var CONFESSION = 'The room is silent. Then Roland Ashdown buttons his coat — and his fingers go, out of habit, to the place where the third button isn’t.\n' +
    '@ashdown: Sixty-eight. Do you know what water does to a field? It sours it for a generation. I had four hundred acres and a son coming. The bank was going to go somewhere that night. I chose where.\n' +
    '@ashdown: I did not know they were in the tower. — No. That is a lie, and I am done with them. I heard the bell. I heard it all night.\n' +
    '@ashdown: My son told a sin-eater. The sin-eater told your Court. I went to him with forty pounds, and he laughed at me, and said he would eat my boy’s sins gladly but he would say mine aloud over the bread. So I went back. I put his own cloth over his face and I held it there until he was still. Then I filled his mouth with salt, as the old women do, so that you would all say the parish had sealed its sin-eater. And you would have.\n' +
    '@honora: Roland.\n' +
    '@ashdown: There. It is said. Now somebody eat it.';
  S.accuse = {
    if: 'wake',
    notYet: 'Not yet. In Hask you will say it once, in front of the whole parish, at the wake — on Christmas Eve, in the Long Room at Ashdown Hall.',
    suspects: ['ashdown', 'mallory', 'tobit', 'dorcas'],
    hows: HOWS, whys: WHYS,
    answer: { who: 'ashdown', how: 'smother', why: 'cut' },
    reveal: function (ctx) {
      if (ctx.cond('confessed')) { ctx.all('You have said it once, in front of all of them. Hask heard. It doesn’t need saying twice.'); return; }
      var a = ctx.S.accuse.A || {}, ans = S.accuse.answer;
      var who = S.npcs[a.who] ? S.npcs[a.who].name : 'no one';
      ctx.all('You say it in the Long Room, in front of them all, and the Court’s words come out of your mouth steadier than you are: ' + who + '. ' + labelOf(HOWS, a.how) + ' — ' + lc(labelOf(WHYS, a.why)) + '.');
      if (a.who === ans.who && a.how === ans.how && a.why === ans.why) {
        ctx.all('Nobody breathes. You have all of it — who, and how, and why — and the whole parish heard it.');
      } else if (a.who === ans.who) {
        ctx.all('You have the right name, if not the whole of it. The squire doesn’t wait for you to find the rest.');
      } else {
        ctx.all((DENIAL[a.who] || 'Nobody answers.') + '\nThen, from the head of the trestle, a voice nobody expected.\n@honora: No. It wasn’t them. Roland. Roland, tell them where you were at midnight.');
      }
      ctx.all(CONFESSION);
      ctx.act('set:confessed');
      ctx.all('One thing is left. The bread and the salt are still on the boy’s breast, and every face in Hask has turned from the squire to you. The Court’s apparitor must say what is done with them.');
    }
  };

  // ================================================================ THE CHOICE & EPILOGUE
  var EPILOGUE = {
    me: 'You kneel by the trestle, and Tansy gives you the sin-cloth without a word, and you put it over your face and eat.\nThe bread is dry and tastes of ash. The salt is the worst of it. You eat the boy’s sins, and then — because the plate is not empty yet — you eat the father’s, the thirteen in the tower and the cloth held down in the dark, every grain, and something cold goes down into you and stays.\nTansy cries, at last, as if she had been holding it for a week. Aubrey Ashdown goes into the ground on the island, inside the wall, with the bell rung. Roland Ashdown goes to Wendmouth in irons on St. Stephen’s Day.\nYou cross the causeway on Christmas morning with the water flat as pewter on both sides. Behind you, once, the bell — or the wind. In Wendmouth you write your report in a clear hand and file it. Your hands are always cold now. When it rains you hear it, very far off: three great, two small. You find you don’t mind it as much as you’d have thought.',
    squire: 'Dorcas takes the plate off the boy’s breast and holds it out to his father, and the whole parish waits.\nRoland Ashdown eats. The bread, slowly, the cloth over his face; the salt, last, every grain, his wife watching. When he takes the cloth away he looks like a man who has been in the water a long time.\nThey lock him in his own study for the night, to wait for the constables from Wendmouth. In the morning the study is empty and the window open. Tobit finds him at first light in the drowned tower, both hands on the great bell’s rope, his hair gone white — alive, and saying over and over that they were ringing, and somebody had to answer.\nHe goes to the assize at Wendmouth in February. He never speaks of anything again but the count. Nobody asks Tansy to eat for anyone, after that. Nobody would dare.',
    water: 'You lift the plate off the boy’s breast yourself. Nobody stops you. You walk out of the Long Room with it, and the parish comes after you in a long black line, down past the inn and the hut to the water’s edge, and there you give the bread and the salt to the mere.\nIt floats a moment. Then it goes down. The minister says amen, for the wrong reasons, and Tansy says it for the right ones.\nOn St. Stephen’s Day the men from the weir let the mere down again and bring the thirteen up out of the crypt, and bury them on the island, inside the wall, at last — with Aubrey Ashdown beside them, and Absalom Crane among them: the first sin-eater ever to lie in hallowed ground at Hask. Tansy throws the three bread-stamps into the mere after them. Roland Ashdown goes to Wendmouth in irons.\nThat night the bell rings once at midnight: one stroke, for no one, or for all of them. It never rings again.'
  };
  S.choices = {
    if: 'confessed',
    title: 'The bread and salt on Aubrey’s breast',
    options: [
      { id: 'me', label: 'Eat them yourself', sub: 'The boy’s sins, and his father’s with them. Tansy goes free. You carry it home.' },
      { id: 'squire', label: 'Make the squire eat them', sub: 'His son’s sins, and his own, in front of the whole parish.' },
      { id: 'water', label: 'Give the bread to the water', sub: 'End the custom tonight, and bury them all together: the boy, the sin-eater, the thirteen.' }
    ],
    done: function (ctx) {
      var c = ctx.S.choice.A;
      ctx.act('ch:5');
      ctx.all(EPILOGUE[c] || EPILOGUE.water);
      var extra = [];
      if (ctx.cond('clue:mallory_truth')) extra.push('Ezra Mallory pays for a stone for Absalom Crane out of the chapel fund — five pounds, and more. He never says why, and nobody asks.');
      if (ctx.cond('clue:tobit_truth')) extra.push('Tobit Loam gives up the eels in the spring and takes Tansy as his own. She keeps the books at the weir. She is very good at it.');
      if (ctx.cond('clue:dorcas_truth')) extra.push('Dorcas Hobb lays the salt on her sills every night for the rest of her life, wake or no wake, and leaves a can of soup by the back door on the twentieth of December.');
      if (extra.length) ctx.all(extra.join('\n'));
      ctx.all('In the Court’s register at Wendmouth, under the twenty-fourth of December, 1893, in your own hand: ABSALOM CRANE, SIN-EATER, OF HASK. NOT WHAT IT WAS SAID TO BE.');
      ctx.act('end');
    }
  };

  // Items that are not anywhere yet (handed over by people, or found) start offstage.
  Object.keys(S.items).forEach(function (id) { if (!S.items[id].at) S.items[id].at = 'offstage'; });

  // ================================================================ WORDING FOR THE ENGINE AND THE PAGE
  S.ui = {
    loading: 'Laying salt on the sills…',
    finding: 'Crossing the causeway to Hask…',
    stay: 'Stay in Hask',
    endButton: 'The last of it',
    told: 'The wake is over.',
    endPortrait: 'tansy',
    nameA: 'Apparitor',
    accuseNote: 'Name who, how and why. You will say it once, in front of the whole parish.',
    chooseNote: 'The bread is on the boy’s breast. What you choose can’t be undone.',
    accuseSolo: 'You say it out loud. The whole parish hears it.',
    alone: 'There’s no one with you. There’s only the fen, and whatever is out on it.',
    soloChat: 'You say it aloud. The wind takes it out over the water, and nothing answers. (Nothing you’d want to.)'
  };

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.vigil = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
