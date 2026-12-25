/* The Keepers of Forgotten Things — the story for the Keepers engine.
 *
 * SPOILERS: this file contains the whole solution of the mystery.
 *
 * Pure data (plus a few small functions) for keepers-engine.js. Player A is
 * the reporter who made the game, B the one who joined by link. Both are
 * reporters; the story never assigns them roles, but often hands them
 * different halves of things. UMD: window.__KeepersStories.ambry in the page,
 * module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'ambry', v: 1,
    title: 'The Keepers of Forgotten Things',
    blurb: 'Two reporters are invited to a village that isn’t on any map — to write its first story. Then the man with the scoop is found at the foot of the clock tower.',
    start: { A: 'old_road', B: 'ferry_landing' },
    startItems: { A: ['letter_a'], B: ['letter_b'] },
    selfWatch: false,
    sendText: 'You fold {item} into your notebook and let it go, the way you’d let go of a balloon. In Ambry, lost things find whoever is missing them.',
    recvText: '{item} turns up in your coat pocket — {me} must have let it go.',
    watchText: 'You step back and watch {npc} — hands, eyes, the small things people do when they’re not telling it straight.',
    waitText: 'You stand still and let Ambry carry on around you for a moment.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words: look, examine (x) something, take, go north (or n, s, e, w, up, down, in, out), talk to someone, ask about a topic, show something to someone, give something to your partner, use or put something somewhere, hold or push things. If one of you talks while the other WATCHES the same person, the watcher catches their tells. Some things need both of you — at the same time.'
  };

  // Map positions are on a loose grid (x right, y down).
  S.areas = { road: 'The Way In', village: 'Ambry', tower: 'The Clock Tower', river: 'The River', north: 'The North Fields' };

  // clock: in-game time when the chapter begins; until: a time its clock never passes;
  // date: the in-game day. Ambry keeps no calendar of its own, but the reporters do.
  S.chapters = [
    { title: 'The Way In', sub: 'Evening', music: 'road', time: 'dusk', date: '1987-10-16', clock: '18:00', until: '19:40', step: 4 },
    { title: 'Ambry', sub: 'The first day', music: 'village', time: 'day', date: '1987-10-17', clock: '08:20', until: '23:00', step: 10 },
    { title: 'The Morning After', sub: 'The second day', music: 'mystery', time: 'day', date: '1987-10-18', clock: '07:10', until: '11:50', step: 4 },
    { title: 'The Keeping House', sub: 'The second afternoon', music: 'mystery', time: 'day', date: '1987-10-18', clock: '12:40', until: '17:45', step: 2 },
    { title: 'The Hour Behind', sub: 'Dusk', music: 'past', time: 'dusk', date: '1987-10-18', clock: '18:10', until: '20:45', step: 4 },
    { title: 'The Story', sub: 'The second night', music: 'tension', time: 'night', date: '1987-10-18', clock: '21:00', until: '23:50', step: 1 },
    { title: 'Epilogue', sub: '', music: 'epilogue', time: 'day', date: '1987-10-22', clock: '10:00' }
  ];
  // In-game minutes per world-changing action (by either player).
  S.clock = { step: 6 };
  // Days that matter, for the calendar on the case board.
  S.calendar = [
    { date: '1987-10-13', label: 'The Mayor’s letter arrives: an invitation to Ambry' },
    { date: '1987-10-16', label: 'Dusk: the two of you meet at the Gate of Two Stones' },
    { date: '1987-10-18', label: 'Noon: Ansel will show you both “everything”', if: 'met:ansel' },
    { date: '1987-10-18', label: 'Ansel is found at the foot of the clock tower stairs. The clock stopped at five past twelve.', if: 'ch>=2' },
    { date: '1987-10-22', label: 'The new moon: Odile will draw Ambry onto the map' },
    { date: '1978-10-20', label: 'A child of about three is found asleep on the Weather Steps, in the rain', if: 'clue:arrivals' },
    { date: '1978-10-20', label: 'A child of about three, in red mittens, is lost in fog on the Hollin Moor road', if: 'clue:page_bottom|clue:page61' }
  ];

  // ================================================================ ROOMS
  S.rooms = {
    // ------------------------------------------------ The Way In (A’s road, B’s river)
    old_road: {
      name: 'The Old Road', area: 'road', pos: [1.6, 16.6], surface: 'gravel', amb: 'wind',
      desc: 'A road nobody has resurfaced in living memory runs north into a white fog that doesn’t move with the wind. The fog has an edge, like a held breath. Behind you, the bus that dropped you off has already gone, and the turn it took is somehow hard to remember.',
      exits: { n: 'milestone' },
      noexit: 'The road behind you has gone vague in the dusk. The only way that feels like a way is north.',
      first: { say: 'Your half of the Mayor’s letter is in your coat. The directions start here.' }
    },
    milestone: {
      name: 'The Blank Milestone', area: 'road', pos: [2.6, 15.3], surface: 'gravel', amb: 'fog',
      desc: [
        { if: 'solved:milestone', say: 'The milestone’s four stone rings sit still, and a carving has risen out of its face: AMBRY ↑. A path you are fairly sure wasn’t there a minute ago leads north into the birches.' },
        { say: 'A waist-high milestone stands where the road gives up. Its face is smooth — no miles, no names. Around its top are four stone rings, each carved with small symbols, which turn with a gritty sound. To the north, a wall of fog and the pale trunks of birches.' }
      ],
      exits: { s: 'old_road', n: { to: 'birch_wood', if: 'solved:milestone', fail: 'You walk into the fog and, without ever turning, find yourself walking back out of it, facing the milestone. Ambry doesn’t open for people who are only guessing.' } }
    },
    birch_wood: {
      name: 'Birch Wood', area: 'road', pos: [4.2, 14.4], surface: 'grass', amb: 'wind',
      desc: [
        { if: 'solved:birches', say: 'The birches have stepped politely aside. A narrow path, pale with fallen bark, runs north toward a dark shape in the fog — two standing stones and a gate between them.' },
        { say: 'Birches crowd close, white as chalk. They all look alike until you look properly: one has a knot like an open eye, one is split by an old lightning strike, one wears a faded blue ribbon, a young one is barely thicker than your wrist, and one leans in as if it has something to tell you. The fog swallows any path that isn’t the right one.' }
      ],
      exits: { s: 'milestone', n: { to: 'gate', if: 'solved:birches', fail: 'You set off between the trees and arrive, a minute later, back where you started. The birches seem to want to be taken in the right order.' } }
    },
    ferry_landing: {
      name: 'Ferry Landing', area: 'road', pos: [9.0, 16.4], surface: 'wood', amb: 'river',
      desc: [
        { if: 'solved:ferrybell', say: 'The flat ferry nudges the landing, waiting, its rope humming over the water. The river beyond is wide and slow and full of fog.' },
        { say: 'A wooden landing juts into a broad, slow river that disappears into fog after ten yards. A flat ferry waits on the far side — you can just see its shape — tied to a rope that runs across the water. There is no ferryman. On a post hangs a small brass bell with a frayed pull.' }
      ],
      exits: { n: { to: 'reed_path', if: 'solved:ferrybell', fail: 'The water is cold and very deep. The ferry is on the far side.' } },
      first: { say: 'Your half of the Mayor’s letter is in your coat. The directions start here.' },
      verbs: { ring: { do: 'puzzle:ferrybell', say: 'You take hold of the bell pull.' } }
    },
    reed_path: {
      name: 'Reed Path', area: 'road', pos: [7.8, 14.6], surface: 'grass', amb: 'river',
      desc: [
        { if: 'solved:stones', say: 'The stepping stones you trusted lead safely through the reeds. North, the path rises to a gate between two standing stones.' },
        { say: 'The ferry has left you on a bank of tall reeds. Through them runs a scatter of flat stepping stones over black water — twelve stones, each carved with something small: a glove, a key, a coin, a bell, a fish, a leaf, a crown, a cup, a hat, a balloon, a button, a bottle. Some of them, you suspect, would rather you didn’t step on them.' }
      ],
      exits: { s: 'ferry_landing', n: { to: 'gate', if: 'solved:stones', fail: 'You put a foot on the nearest stone and it tips like a seesaw. Better to know which stones are honest.' } }
    },
    gate: {
      name: 'The Gate of Two Stones', area: 'road', pos: [6, 13.1], surface: 'stone', amb: 'fog',
      desc: [
        { if: 'gate_open', say: 'The two stones stand quiet. The gate between them is open, and through it the fog has thinned to a silver haze over the roofs of a village.' },
        { say: 'Two standing stones, each taller than a door, lean slightly toward each other like old friends. Between them hangs an iron gate with no lock and no handle. Each stone has a hollow worn into it at hand height — one on the west stone, one on the east — smooth as if a great many hands have rested there. Words are cut across the lintel: NOTHING IS TRUE UNTIL TWO HAVE SEEN IT.' }
      ],
      exits: {
        s: { to: 'birch_wood', if: '!gate_open', fail: 'The fog behind you has closed. Ambry has let you in, and it seems to want you to stay until the story is told.' },
        se: { to: 'reed_path', if: '!gate_open', fail: 'The fog behind you has closed. Ambry has let you in, and it seems to want you to stay until the story is told.' },
        n: { to: 'gate_lane', if: 'gate_open', fail: 'The gate won’t move for you. It has no handle — only the two worn hollows in the stones.' }
      }
    },

    // ------------------------------------------------ Ambry
    gate_lane: {
      name: 'Gate Lane', area: 'village', pos: [6, 11.4], surface: 'stone', amb: 'wind',
      desc: [
        { if: 'ch>=2', say: 'A cobbled lane runs from the gate up to the square. The gate behind you has closed so completely it looks painted on the fog. Southwest, Thimble Lane ducks between crooked houses.' },
        { say: 'A cobbled lane with a lamp at each end runs north from the gate to a square. The houses lean in to look at you, and their windows are lit. Southwest, a narrower lane ducks between crooked houses: Thimble Lane, says a sign shaped like a thimble.' }
      ],
      exits: { n: 'square', sw: 'thimble_lane', s: { to: 'gate', if: 'false', fail: 'The gate has closed behind you. The fog leans on it from outside.' } }
    },
    square: {
      name: 'Market Square', area: 'village', pos: [6, 9], surface: 'stone', amb: 'crowd', short: 'Square',
      desc: [
        { if: 'finale', say: 'The whole village is in the square, keepers in their coats and aprons, and nobody is talking. Lanterns hang from every window. The bells have stopped echoing.' },
        { if: 'ch=2', say: 'The square is too quiet. Small knots of keepers stand together and stop talking when you pass. North, the clock tower shows twelve minutes past twelve, and isn’t moving.' },
        { say: 'Ambry’s square is cobbled in rings around a stone wishing well. North stands the clock tower, its face a little behind the times. East is the Town Hall with its round windows; west, a narrow house with two front doors. Lanes lead off on every diagonal.' }
      ],
      exits: { n: 'tower_base', e: 'town_hall', w: 'two_door', s: 'gate_lane', ne: 'lamp_lane', nw: 'book_row', se: 'bandstand', sw: 'thimble_lane', d: { to: 'wish_cellar', if: 'met:clementine', fail: 'Steps go down beside the well to a little door. It’s shut; the keeper of the well would have to let you in.' } }
    },
    wish_cellar: {
      name: 'The Wish Cellar', area: 'village', pos: [7.1, 9.8], surface: 'stone', amb: 'room', short: 'Cellar',
      desc: 'A dry, round room under the well, lined with jars of coins sorted by the year they were wished. Each jar has a tiny paper label in round handwriting. A curved pipe in the wall carries the sound of the well down here — every coin that drops lands, eventually, in Clementine’s ear.',
      exits: { u: 'square' }
    },
    town_hall: {
      name: 'Hall of Promises', area: 'village', pos: [8.2, 9], surface: 'wood', amb: 'room', short: 'Town Hall',
      desc: 'The Town Hall’s great room has round windows and a ceiling painted with knots — every kind of knot, tied in gold. Along one wall, little brass plaques record promises the village has kept, the oldest worn smooth. A staircase climbs to the guest rooms; a door east leads to the Mayor’s office, and another north to the council chamber.',
      exits: { w: 'square', u: 'guest_rooms', e: 'mayor_office', n: 'council_room' }
    },
    council_room: {
      name: 'Council Chamber', area: 'village', pos: [8.9, 8.2], surface: 'wood', amb: 'room', short: 'Council',
      desc: 'Eighteen chairs around a horseshoe table, each carved with its keeper’s sign: a glove, a key, a lamp, a balloon, a button… One chair, small and newer, has a raindrop on it. On a slate by the door, the result of the vote is still written up in chalk.',
      exits: { s: 'town_hall' }
    },
    mayor_office: {
      name: 'The Mayor’s Office', area: 'village', pos: [9.4, 9.4], surface: 'wood', amb: 'room', short: 'Mayor',
      desc: 'Shelves of ledgers bound in faded green, a desk[[knot_inkwell| with an inkwell shaped like a knot]], and a window over the square. Everything is tidy[[blotter| except a teacup ring on the blotter — someone set a cup down here in a hurry and never came back for it]].',
      exits: { w: 'town_hall' }
    },
    guest_rooms: {
      name: 'Guest Rooms', area: 'village', pos: [8.9, 10.1], surface: 'wood', amb: 'room', short: 'Rooms',
      desc: [
        { if: 'night1 !slept', say: 'Two small rooms under the eaves, with one door between them standing open, and one door to the stairs — locked. Each room has a narrow bed, a jug of water and a round window. The fog outside is so thick the window looks painted white. A folded note has been pushed under the stairs door.' },
        { say: 'Two small rooms under the eaves of the Town Hall, side by side, with a door between them that you’ve propped open. Narrow beds, patchwork quilts, round windows looking out over the square and the clock tower.' }
      ],
      exits: { d: { to: 'town_hall', if: '!night1|slept', fail: 'The door to the stairs is locked from the outside.' } },
      verbs: {
        sleep: [
          { if: '!night1', say: 'It’s daytime, and there’s a story waiting.' },
          { if: 'isA', do: 'hold:sleep:a' },
          { do: 'hold:sleep:b' }
        ],
        knock: { if: 'night1 !slept', say: 'You knock. Nobody comes. Footsteps pass in the square below and fade.' }
      }
    },
    two_door: {
      name: 'The Two-Door House', area: 'village', pos: [4, 9], surface: 'stone', short: 'Two-Door',
      desc: 'A tall, narrow house split exactly down the middle. The left half is painted gray; its door has a glove-shaped knocker and a sign: IDA — SINGLE GLOVES. The right half is painted the same gray, but its door has a knocker shaped like a drop earring: MARGIT — SINGLE EARRINGS. The two halves are so alike they look like a house and its reflection. Neither door opens toward the other.',
      exits: { e: 'square', nw: { to: 'glove_shop', label: 'Ida’s door' }, sw: { to: 'earring_shop', label: 'Margit’s door' } }
    },
    glove_shop: {
      name: 'Ida’s Glove Shop', area: 'village', pos: [2.8, 8.3], surface: 'wood', amb: 'room', short: 'Gloves',
      desc: [
        { if: 'attic_open', say: 'The glove shop: a wall of single gloves pinned like butterflies, a counter with a heavy ledger, a coat stand. A square hatch in the ceiling now hangs open, a ladder folded down from it.' },
        { say: 'A long, warm room whose whole back wall is gloves — single gloves, every one, pinned in rows like butterflies: wool, leather, lace, a child’s mitten, a gardening glove still with soil in its fingers. A heavy ledger sits on the counter. A coat stand by the door holds one long gray coat. A cord with a wooden bead hangs from a square hatch in the ceiling.' }
      ],
      exits: { se: { to: 'two_door', label: 'the street' }, u: { to: 'attic', if: 'attic_open', fail: 'The hatch is shut. The cord beside it is tied to something above — and, by the feel of it, to something on the other side of the house too.' } }
    },
    earring_shop: {
      name: 'Margit’s Earring Shop', area: 'village', pos: [2.8, 9.7], surface: 'wood', amb: 'room', short: 'Earrings',
      desc: [
        { if: 'attic_open', say: 'The earring shop: velvet boards of single earrings glinting, a counter, a coat stand — the glove shop’s mirror image. The ceiling hatch hangs open, a ladder folded down.' },
        { say: 'This room is the glove shop’s reflection — the same counter, the same coat stand, the same square hatch in the ceiling with a cord and a wooden bead — except everything is the other way round, and instead of gloves the back wall is velvet boards of single earrings: pearls, hoops, a tiny silver moon, a clip-on daisy. It’s very tidy and very quiet.' }
      ],
      exits: { ne: { to: 'two_door', label: 'the street' }, u: { to: 'attic', if: 'attic_open', fail: 'The hatch is shut, and the cord is tied to something that resists — as if someone on the other side of the house were holding the other end.' } }
    },
    attic: {
      name: 'The Shared Attic', area: 'village', pos: [2.0, 9.0], surface: 'wood', amb: 'room', short: 'Attic',
      desc: 'One long attic runs over both halves of the house — the only room the sisters share. Dust lies thick everywhere except a path to an old trunk in the middle, under the ridge beam. Two hatches open in the floor: one down to gloves, one down to earrings.',
      exits: { d: 'glove_shop', sw: { to: 'earring_shop', label: 'the other hatch' } }
    },
    book_row: {
      name: 'Booksellers’ Row', area: 'village', pos: [4, 7], surface: 'stone', short: 'Book Row',
      desc: 'A crooked lane of bay windows. Most of the windows are dark, but the big barn at the north end has its doors open and spills light and the smell of old paper. West, a tea room with mismatched cups in the window.',
      exits: { se: 'square', n: 'bookbarn', w: 'tea_room' }
    },
    bookbarn: {
      name: 'The Bookbarn', area: 'village', pos: [4, 5.8], surface: 'wood', amb: 'room',
      desc: [
        { if: 'ch>=3', say: 'The Bookbarn is very still. Ansel has been laid on a bench among his books, under a quilt, his hat placed at his feet by someone who knew he would want it. Keepers have left small things beside him: a button, a coin, a single glove, a key.' },
        { say: 'A barn full of secondhand books, stacked to the rafters in towers that lean on each other for support. Every table is covered with the things Ansel has found inside them: pressed flowers, bus tickets, a lock of hair in wax paper, recipes, love letters, [[clover|a dried four-leaf clover, ]]all labeled in tiny writing. A ladder climbs to a loft. A blackboard by the door reads: FOUND IN BOOKS — ASK.' }
      ],
      exits: { s: 'book_row', u: 'bookbarn_loft' }
    },
    bookbarn_loft: {
      name: 'Bookbarn Loft', area: 'village', pos: [3.0, 5.4], surface: 'wood', amb: 'room', short: 'Loft',
      desc: [
        { if: 'ch>=2', say: 'Ansel’s loft: a cot, a desk[[reading_lamp|, a lamp]]. The desk has been cleared in a hurry by someone who knew what they were looking for — drawers half open, papers squared too neatly. A long, empty space on the shelf above the desk is the shape of one thick book.' },
        { say: 'Ansel’s loft is where he lives: a cot, [[reading_lamp|a lamp, ]]a desk, and one shelf of books he has kept for himself. A thick ledger with tabbed edges usually sits on that shelf — today the space is empty.' }
      ],
      exits: { d: 'bookbarn' }
    },
    tea_room: {
      name: 'Maud’s Tea Room', area: 'village', pos: [2.4, 7], surface: 'wood', amb: 'room', short: 'Tea Room',
      desc: 'A low room with no two chairs alike. On the counter, a brown teapot under a knitted cosy is always warm. A sign in looping writing reads: TEA FOR THE TIP OF YOUR TONGUE. It smells of bergamot and something like a word you almost know. West, a doorway opens onto a room full of maps.',
      exits: { e: 'book_row', w: 'map_room' }
    },
    map_room: {
      name: 'Odile’s Map Room', area: 'village', pos: [1.0, 7.8], surface: 'wood', amb: 'room', short: 'Maps',
      desc: 'Maps cover every wall, all of the same countryside — and every one has a blank space in the middle exactly where you are standing. In the center of the room is a slanted light table, glowing from beneath, wide enough for two sheets laid side by side or one on top of the other.',
      exits: { e: 'tea_room' }
    },
    thimble_lane: {
      name: 'Thimble Lane', area: 'village', pos: [4.2, 11.2], surface: 'stone', short: 'Thimble Ln',
      desc: 'A narrow lane where the houses are so close you could shake hands across it. West, a shopfront with a window full of buttons in jars. South, a stone hall whose door is studded with keyholes — dozens of them, in no pattern at all.',
      exits: { ne: 'square', se: 'gate_lane', w: 'button_shop', s: 'key_hall' }
    },
    button_shop: {
      name: 'Nell’s Button Box', area: 'village', pos: [2.6, 11.4], surface: 'wood', amb: 'room', short: 'Buttons',
      desc: 'Jars and jars of spare buttons, sorted by color, then size, then the number of holes, then something only Nell understands. A row of coats hangs on a rail, each missing a button or two. A brass sign: EVERY BUTTON BELONGS TO SOMETHING.',
      exits: { e: 'thimble_lane' }
    },
    key_hall: {
      name: 'Pell’s Key Hall', area: 'village', pos: [4.4, 12.6], surface: 'stone', amb: 'room', short: 'Keys',
      desc: 'A cold stone hall hung with keys: big iron church keys, tiny diary keys, car keys from cars no one has heard of, hotel keys on wooden fobs. Every one is labeled WITHOUT A LOCK. Over the fireplace, in a little glass case, a single key sits on red velvet, labeled differently: FOUND ITS LOCK.',
      exits: { n: 'thimble_lane' }
    },
    bandstand: {
      name: 'The Bandstand', area: 'village', pos: [8, 11.2], surface: 'wood', amb: 'wind',
      desc: 'A round bandstand with a peaked roof, painted green a long time ago. Instead of a band, a ring of tuned brass chimes hangs from the roof, each with a little hammer. A path leads east down to the river steps, and south to a parlor with a window full of half-finished jigsaw puzzles.',
      exits: { nw: 'square', e: 'weather_steps', s: 'parlor' }
    },
    parlor: {
      name: 'Hester’s Parlor', area: 'village', pos: [8.3, 12.6], surface: 'wood', amb: 'room', short: 'Parlor',
      desc: 'Every flat surface in the parlor holds a jigsaw puzzle, and every jigsaw puzzle is finished except for one piece. Sky with a hole in it. A cat with no left ear. A harbor missing its lighthouse. On the biggest table, an old picture of a village waits under a lamp.',
      exits: { n: 'bandstand' }
    },
    weather_steps: {
      name: 'The Weather Steps', area: 'river', pos: [10.2, 11.2], surface: 'stone', amb: 'river', short: 'Steps',
      desc: [
        { if: 'ch>=2', say: 'Wide stone steps run down to the river. On the top step, in chalk, Wren’s weather marks march in neat rows — little drops and lines and arcs, the newest ones at the bottom. The river goes by, brown and quick after last night’s rain.' },
        { say: 'Wide stone steps run down to the river, worn into dips by a hundred years of people sitting on them. On the top step, in chalk, someone has drawn rows of tiny marks — drops, lines, arcs, little clouds. A path follows the river north toward the sound of rushing water.' }
      ],
      exits: { w: 'bandstand', n: 'millrace' }
    },
    millrace: {
      name: 'The Millrace', area: 'river', pos: [11.2, 9.4], surface: 'stone', amb: 'river', short: 'Millrace',
      desc: [
        { if: 'sluice_shut', say: 'The millrace channel lies almost still; the sluice gate is down, and the water stands patient behind it. North, the weir has gone quiet.' },
        { say: 'A stone channel carries the river fast and narrow past an old mill wheel that hasn’t turned in years. A rusted iron wheel controls the sluice gate. The race runs north into a weir, where Ambry’s river is combed through iron bars. A little footbridge crosses east into fog.' }
      ],
      exits: { s: 'weather_steps', n: 'weir', e: 'footbridge' }
    },
    footbridge: {
      name: 'The Footbridge', area: 'river', pos: [12.4, 9.4], surface: 'wood', amb: 'fog', short: 'Bridge',
      desc: 'A narrow wooden footbridge crosses the river and ends, on the far bank, at a wall of fog so close and so white you could lean on it. Tied to the rail are a dozen faded ribbons, the kind people leave for luck. A small balloon, long deflated, is snagged in the ribbons.',
      exits: { w: 'millrace' }
    },
    weir: {
      name: 'The Bottle Weir', area: 'river', pos: [11.2, 7.6], surface: 'stone', amb: 'river', short: 'Weir',
      desc: [
        { if: 'bottle_freed', say: 'The weir: iron bars combing the river, racks of salvaged bottles along the bank, Silas’s little hut. The gap in the bars where a bottle was jammed is empty now. Beside the hut stands a flat stone with an iron clamp, worn smooth.' },
        { if: 'ch>=2', say: 'The weir combs the river through iron bars, and everything the water carries stops here. Racks of bottles line the bank — hundreds, some green, some brown, all corked, each with a scroll of paper inside. Down in the bars, below the rushing surface, something glints — a bottle jammed sideways, too deep and too fast to reach. Beside Silas’s hut stands a flat stone with an iron clamp.' },
        { say: 'The weir combs the river through iron bars, and everything the water carries stops here. Racks of bottles line the bank — hundreds, some green, some brown, all corked, each with a scroll of paper inside. A little hut is built entirely of driftwood. Beside it, a flat stone with an iron clamp.' }
      ],
      exits: { s: 'millrace', w: 'lamp_shed' }
    },
    lamp_lane: {
      name: 'Lamp Lane', area: 'village', pos: [8, 7], surface: 'stone', short: 'Lamp Lane',
      desc: 'A long lane of iron lampposts — eleven of them, each with a glass lantern on top and a little ladder-rest for the lamplighter. The lamps are oil, lit by hand every evening and put out every morning. East, a shed smells of lamp oil. North, the lane climbs to a windy hill.',
      exits: { sw: 'square', e: 'lamp_shed', n: 'windy_hill', w: 'tower_base' }
    },
    lamp_shed: {
      name: 'The Lamplighter’s Shed', area: 'village', pos: [9.6, 7], surface: 'wood', amb: 'room', short: 'Shed',
      desc: 'A shed of tins and wicks and glass chimneys, with a workbench and a peg for a pole. Everything smells of lamp oil. A ledger hangs on a nail: the lamplighter’s rounds, in pencil, every night for years. A back door opens onto the river path by the weir.',
      exits: { w: 'lamp_lane', e: 'weir' }
    },
    tower_base: {
      name: 'Foot of the Clock Tower', area: 'tower', pos: [6, 7], surface: 'stone', amb: 'tower', short: 'Tower',
      desc: [
        { if: 'ch=2 !ansel_moved', say: 'The little door at the foot of the clock tower stands open. Inside, at the bottom of the stone stairs, Ansel lies on his side as if he sat down to rest and tipped over. Someone has laid a coat over him. His face is peaceful. The stairs spiral up into shadow; a lamp hangs dark on a hook by the door.' },
        { say: 'A small arched door at the foot of the clock tower opens on a round stone room. Narrow stairs spiral up into the dark. A lamp hangs on a hook by the door. North, behind the tower, a path leads to a squat building with a heavy double door.' }
      ],
      exits: { s: 'square', u: 'tower_stairs', n: 'keeping_steps', e: 'lamp_lane' }
    },
    tower_stairs: {
      name: 'Tower Stairs', area: 'tower', pos: [7.2, 6.4], surface: 'stone', amb: 'tower', short: 'Stairs',
      desc: [
        { if: 'ch>=2', say: 'The stairs spiral up, narrow and steep, with a rope rail on the inside. The dust on the steps is a diary of footprints.' },
        { say: 'The stairs spiral up, narrow and steep, with a rope rail on the inside. Dust lies thick on every step.' }
      ],
      exits: { d: 'tower_base', u: 'clock_room' }
    },
    clock_room: {
      name: 'The Clock Room', area: 'tower', pos: [7.2, 5.6], surface: 'wood', amb: 'tower', short: 'Clock',
      desc: [
        { if: 'wound', say: 'The great clock ticks — slowly, solemnly, exactly one day behind. Its glass face fills one wall; you can see the square through the numbers, backwards. Below it, the tall pendulum case stands with its narrow door ajar, just wide enough for one person.' },
        { say: 'The great clock fills the room: wheels as big as cartwheels, a glass face that takes up one whole wall (you can see the square through the numbers, backwards), and a tall pendulum case with a narrow door, just wide enough for one person. A cot and a kettle in the corner say someone lives up here.' }
      ],
      exits: {
        d: 'tower_stairs', u: 'belfry',
        in: { to: 'pendulum_case', if: 'wound !tin:pendulum_case', fail: [{ if: 'tin:pendulum_case', say: 'The case already holds {them}. It only fits one.' }, { say: 'The pendulum hangs dead still, and Bram has the case door latched. “Not while it’s stopped,” he says. “A stopped clock shows you nothing but dust.”' }] }
      }
    },
    pendulum_case: {
      name: 'Inside the Clock Case', area: 'tower', short: 'Case',
      desc: 'You stand inside the pendulum case, in the dark, with the great brass pendulum swinging an inch from your nose. Through a slot of glass at eye level you can see out into the clock room — except it isn’t quite the clock room. It’s the clock room one day behind, at whatever time the hands say. You can’t reach the hands from in here. Someone outside will have to set them.',
      exits: { out: 'clock_room' },
      verbs: { wait: { say: 'The pendulum swings. You wait for the hands to move.' } }
    },
    belfry: {
      name: 'The Belfry', area: 'tower', pos: [7.2, 4.8], surface: 'wood', amb: 'tower', short: 'Belfry',
      desc: 'Two bells hang in the belfry: a great dark one and a smaller bright one, each with its own rope dropping through a hole in the floor. Arches open on all four sides to the wind and the whole of Ambry. A wooden rail guards the open stairwell. Above, a thick oak beam holds the bells.',
      exits: { d: 'clock_room' }
    },
    keeping_steps: {
      name: 'Keeping House Steps', area: 'north', pos: [6, 5.2], surface: 'stone', amb: 'wind', short: 'Keeping Steps',
      desc: [
        { if: 'kh_open', say: 'The Keeping House’s double door stands open just wide enough for one person. Beside it, a brass plate is engraved with the catalog.' },
        { say: 'A squat stone building with no windows at all. Its double door has two keyholes, one on each leaf, a full arm’s span apart. Over the door: ONE AT A TIME, AND TWO TO WITNESS. A brass plate by the door is engraved with a catalog. Paths lead west to an orchard and east to a windy hill.' }
      ],
      exits: {
        s: 'tower_base', w: 'orchard', e: 'windy_hill',
        in: { to: 'keeping_house', if: 'kh_open !tin:keeping_house', fail: [{ if: 'tin:keeping_house', say: '{them} is inside. One at a time — the doorway won’t admit a second person while someone is in there; it’s a rule older than the house.' }, { say: 'The doors are locked. Two keyholes, an arm’s span apart — no one person could turn both.' }] }
      }
    },
    keeping_house: {
      name: 'The Keeping House', area: 'north', pos: [6, 4.0], surface: 'stone', amb: 'room', short: 'Keeping',
      desc: 'Inside, the Keeping House is one round room of shelves, each holding a single object under a glass bell — the first glove, the first key, the first coin, the first lost balloon, all the firsts of Ambry. In the middle stands a tall lectern with a locked lid. On the lid are four brass dials, each engraved with words.',
      exits: { out: 'keeping_steps' }
    },
    orchard: {
      name: 'The Carving Orchard', area: 'north', pos: [4, 4.2], surface: 'grass', amb: 'wind', short: 'Orchard',
      desc: 'Old apple trees grow in crooked rows, and almost every one has names carved into its bark — initials, hearts, whole sentences, dates. In the middle stands an oak so old it has its own weather: the Old Oak. The ground is soft and the air smells of apples.',
      exits: { e: 'keeping_steps', n: 'oak_south' }
    },
    oak_south: {
      name: 'The Old Oak, Sunny Side', area: 'north', pos: [4, 3.0], surface: 'grass', amb: 'wind', short: 'Oak (south)',
      desc: 'The south face of the Old Oak is warm and gold where the sun reaches it, and covered in carved names. High above, out of reach, a dark hollow opens in the trunk where a branch fell long ago. A path circles around the trunk to the shady side.',
      exits: { s: 'orchard', n: { to: 'oak_north', label: 'the shady side' } }
    },
    oak_north: {
      name: 'The Old Oak, Shady Side', area: 'north', pos: [4, 2.0], surface: 'grass', amb: 'wind', short: 'Oak (north)',
      desc: 'The north side of the Old Oak is cool and mossy. Fewer names grow here, and the moss has tried to swallow some of them.',
      exits: { s: { to: 'oak_south', label: 'the sunny side' } }
    },
    windy_hill: {
      name: 'Windy Hill', area: 'north', pos: [8.6, 4.4], surface: 'grass', amb: 'wind', short: 'Windy Hill',
      desc: 'A bare green hill where the wind never stops. A long washing line runs between two posts, and pegged along it are hats — bowlers, sunhats[[veil|, a wedding veil]][[bobble_hat|, a knitted bobble hat]][[helmet|, a policeman’s helmet]] — all flapping like a row of happy birds. Up a wooden stair, a loft perches on stilts with a striped roof.',
      exits: { w: 'keeping_steps', s: 'lamp_lane', u: 'balloon_loft' }
    },
    balloon_loft: {
      name: 'Otto’s Balloon Loft', area: 'north', pos: [9.8, 3.4], surface: 'wood', amb: 'wind', short: 'Loft',
      desc: 'A round wooden loft on stilts, open on all sides, its ceiling a crowd of balloons that have come down from somewhere: red ones, silver ones, one shaped like a fish, all softening slowly and tied to labeled strings. A brass telescope on a tripod points out over the village. You can see everything from here.',
      exits: { d: 'windy_hill' }
    }
  };

  // ================================================================ ITEMS
  var LETTER_COMMON = 'The paper is so thick it could stand up by itself. The handwriting is large, generous and very sure of itself:\n\n“To the Reporter whose name is written below —\n\nBy order of the Council of Keepers, and in accordance with the Law of Two Witnesses, you are invited to AMBRY: a village you have never heard of, which is not your fault. For three hundred years the world has kept forgetting us. At the next new moon our mapmaker will draw Ambry onto the map at last, and before the world reads our name, it should read our story. It must be written by two reporters, because in Ambry nothing is true until two have seen it.\n\nThe other reporter carries the other half of these directions. Meet at the Gate of Two Stones. Come at dusk. Bring nothing you would mind losing.\n\nWith great anticipation, and a promise I fully intend to keep,\nBEATRIX, Mayor of Ambry, Keeper of Promises Made in Passing.”';
  S.items = {
    letter_a: {
      name: 'road letter', nouns: 'letter, invitation, envelope, directions, half, seal, wax seal, my letter, road letter, road half, old road letter, road', icon: 'envelope',
      desc: 'The envelope is addressed in the Mayor’s big hand: THE ROAD.\n\n' + LETTER_COMMON + '\n\nBelow, in the same hand: “YOUR HALF: From the Old Road, walk north to the milestone that says nothing. It answers only to the four signs pressed into the seal of the river letter, which the OTHER reporter carries. Then the birches — the other reporter knows the order of the trees.\n\nAnd please tell the other reporter: at the reeds, step only on the things Ambry keeps — what is lost from a pair, what has lost its door, and what was wished away.”\n\nThe wax seal on the envelope is pressed with a row of eight marks, read left to right:\n\n— · · — · — — ·\n\n(long, short, short, long, short, long, long, short). Under it, in tiny letters: FOR THE FERRY. A DOT IS A TAP; A DASH, A LONG RING.',
      verbs: { read: null }
    },
    letter_b: {
      name: 'river letter', nouns: 'letter, invitation, envelope, directions, half, seal, wax seal, my letter, river letter, river half, river', icon: 'envelope',
      desc: 'The envelope is addressed in the Mayor’s big hand: THE RIVER.\n\n' + LETTER_COMMON + '\n\nBelow, in the same hand: “YOUR HALF: At the Ferry Landing, ring for the ferry in the rhythm pressed into the seal of the road letter, which the OTHER reporter carries. Then the reeds — the other reporter knows which stones are honest.\n\nAnd please tell the other reporter: in the birch wood, go first to the tree with a knot like an eye, then to the tree the lightning split, then to the tree wearing a blue ribbon, then to the youngest tree. Last of all, pass the whispering tree — and don’t listen to it.”\n\nThe wax seal on the envelope is pressed with four signs in a ring, read from the top: a crescent moon, a flower, a star and a heart. Under it, in tiny letters: FOR THE MILESTONE.'
    },
    press_a: { name: 'green press pass', nouns: 'pass, press pass, card, badge, green pass, green press pass, green card', icon: 'card', desc: 'A green card stamped with a knot: PRESS — AMBRY. Under it, in the Mayor’s big handwriting, a name: {A}. Below that: “By the Law of Two Witnesses, the bearer may ask anyone anything. Answers are not guaranteed.”' },
    press_b: { name: 'red press pass', nouns: 'pass, press pass, card, badge, red pass, red press pass, red card', icon: 'card', desc: 'A red card stamped with a knot: PRESS — AMBRY. Under it, in the Mayor’s big handwriting, a name: {B}. Below that: “By the Law of Two Witnesses, the bearer may ask anyone anything. Answers are not guaranteed.”' },
    rain_card: {
      name: 'rain-code card', nouns: 'card, rain card, code card, rain code, key, wren card', icon: 'card', clue: 'raincode',
      desc: 'A postcard Wren has covered in tiny drawings: twenty-six little weather marks, each with a letter beside it in careful capitals. Across the top: WRENS RAIN CODE. DONT SHOW ANYONE (EXCEPT YOU).', glyphKey: 'rain'
    },
    jigsaw_piece: { name: 'jigsaw piece', nouns: 'piece, jigsaw piece, puzzle piece', icon: 'piece', desc: 'A single jigsaw piece, old and soft at the edges. On it: a scrap of a painted road sign, with part of a word — “…BRY 1 MI…”.' },
    sheet_a: { name: 'map sheet (left)', nouns: 'sheet, map sheet, left sheet, tracing, transparent sheet', icon: 'sheet', desc: 'A sheet of clear film with ink lines on it: half a river, the ghosts of some roads, a few little crosses. On its own it makes no sense at all. Odile wrote LEFT in the corner.' },
    sheet_b: { name: 'map sheet (right)', nouns: 'sheet, map sheet, right sheet, tracing, transparent sheet', icon: 'sheet', desc: 'A sheet of clear film with ink lines on it: the other half of something — curves, a dotted ring, a few more little crosses. Odile wrote RIGHT in the corner.' },
    almanac: {
      name: 'almanac', nouns: 'book, almanac, almanac of small weathers, small weathers', icon: 'book',
      desc: 'The Almanac of Small Weathers — a slim, foxed book about the weather inside rooms. Tucked inside the cover is a note in Ansel’s spidery handwriting.',
      verbs: { read: { do: 'note:ansel_a', say: 'You unfold Ansel’s note and read it.' }, open: { do: 'note:ansel_a', say: 'You open the almanac. A note slides out — Ansel’s writing.' }, search: { do: 'note:ansel_a', say: 'A note slides out from inside the cover.' } }
    },
    weather_book: {
      name: 'weather book', nouns: 'book, weather book, childs book, child’s book of weather, blue ribbon book', icon: 'book', clue: 'weatherbook',
      desc: 'A Child’s Book of Weather — secondhand, with a faded blue ribbon for a bookmark. The ribbon marks page 61, where something rectangular was tucked for years and left a paler ghost of itself on the paper. There’s a note in the front, in Ansel’s writing.',
      verbs: { read: { do: 'note:ansel_b', say: 'You read Ansel’s note in the front of the book.' }, open: { do: 'note:ansel_b', say: 'You open the book. Ansel’s note is tucked inside the cover.' }, search: { do: 'note:ansel_b', say: 'Ansel’s note, and the pale rectangle on page 61.' } }
    },
    jonas_button: { name: 'brass button', nouns: 'button, brass button, coat button', icon: 'button', clue: 'button', at: 'room:tower_base', hidden: 'ch<2', desc: 'A brass coat button with a tiny flame stamped on it, a twist of black waxed thread still caught in its shank. It was torn off, not cut.' },
    tower_key: { name: 'small iron key', nouns: 'key, iron key, small key, tower key, red string', icon: 'key', clue: 'tower_key', desc: 'A small iron key on a loop of red string. It fits the little door at the foot of the clock tower — or so it looks. Its tag reads, in Pell’s square hand: LENT — A.' },
    wool_scrap: { name: 'scrap of gray wool', nouns: 'scrap, wool, gray wool, scrap of wool, fiber, threads, grey wool', icon: 'scrap', clue: 'scrap', desc: 'A torn scrap of fine gray wool knit, about the size of a fingertip. It’s shaped like the tip of a glove’s finger — a left forefinger, if you had to guess.' },
    ansel_hat: {
      name: 'Ansel’s hat', nouns: 'hat, felt hat, ansels hat, ansel’s hat, hatband, band', icon: 'hat', clue: 'hat',
      desc: 'A soft brown felt hat with a wide band, Ansel’s by the initials stitched inside. Something stiff is tucked under the band.',
      verbs: { search: [{ if: '!held:hat_note !gone:hat_note', do: 'give:hat_note', say: 'You slide a folded paper out from under the hatband.' }, { say: 'Nothing else inside but the smell of old paper.' }], open: [{ if: '!held:hat_note', do: 'give:hat_note', say: 'You slide a folded paper out from under the hatband.' }] }
    },
    hat_note: { name: 'note from the hatband', nouns: 'note, paper, hatband note, folded paper', icon: 'note', clue: 'hat_note', desc: 'A scrap of paper in Ansel’s writing: “Midnight. Tell her before the world does. She deserves to decide. — and then the reporters, at noon.”' },
    spectacles: { name: 'half-moon spectacles', article: 'some', nouns: 'spectacles, glasses, specs, half-moon glasses', icon: 'spectacles', clue: 'spectacles', desc: 'Ansel’s reading glasses, half-moon lenses on a thin gold frame. There’s a smudge of ink on one arm.' },
    page_top: { name: 'top half of a page', nouns: 'page, half page, top half, torn page, top', icon: 'page', clue: 'page_top', desc: 'The top half of a page torn from a ledger, in Ansel’s writing. Across the top: INDEX — No. 61. Below that, only the start of a line: “W—” and then the tear.' },
    page_bottom: { name: 'bottom half of a page', nouns: 'page, half page, bottom half, torn page, wet page, bottom', icon: 'page', clue: 'page_bottom', desc: 'The bottom half of a ledger page, river-damp, the ink feathered but readable: “…child of about three, lost in fog on the Hollin Moor road nine years ago — not forgotten. Wearing red mittens. Her mother and father placed the same notice every autumn since: OUR WREN — WE ARE STILL LOOKING. (Clipping found in A Child’s Book of Weather, p. 61.) She is lost, not forgotten. She could go home.”' },
    page61: { name: 'page sixty-one', nouns: 'page, page 61, page sixty-one, whole page, mended page', icon: 'page', clue: 'page61', desc: 'The two halves fit along the tear like a key in a lock:\n\n“INDEX — No. 61. WREN. Arrived in rain, aged about three, one red mitten. Kept by Ida.\n…child of about three, lost in fog on the Hollin Moor road nine years ago — not forgotten. Wearing red mittens. Her mother and father placed the same notice every autumn since: OUR WREN — WE ARE STILL LOOKING. She is lost, not forgotten. She could go home.”\n\nAnd in the margin, smaller, in different ink: “Tell I. first. It is hers and Wren’s to decide.”' },
    windkey: { name: 'winding key', nouns: 'key, winding key, clock key, crank key, windkey', icon: 'windkey', desc: 'A heavy brass winding key with a square socket, the kind for a big clock. Someone has wrapped a strip of rag around its handle.' },
    oilcan: { name: 'oil can', nouns: 'oil can, can, oil, oilcan, lamp oil', icon: 'candle', at: 'room:lamp_shed', desc: 'A small oil can with a long thin spout, half full of lamp oil.' },
    mayor_key: { name: 'the Mayor’s key', proper: true, nouns: 'key, mayors key, mayor’s key, big key, ornate key, keeping key', icon: 'bigkey', desc: 'A large ornate key, heavy as a horseshoe, with a knot worked into its bow. The Keeping House’s left-hand lock.' },
    pell_key: { name: 'the key that found its lock', proper: true, nouns: 'key, pells key, pell’s key, found key, velvet key, keeping key', icon: 'bigkey', desc: 'An old key with a plain round bow, still warm from its velvet. For years it had no lock; then, one day, it turned out to fit the Keeping House’s right-hand door.' },
    grey_glove: { name: 'gray wool glove', nouns: 'glove, gray glove, wool glove, left glove, gray wool glove, grey glove, grey wool glove', icon: 'glove', clue: 'grey_glove', desc: 'A left glove of fine gray wool, a woman’s size. The forefinger is torn open at the tip — a little scrap of it is missing.', combine: { wool_scrap: { do: 'clue:glove_match', say: 'You lay the scrap against the torn forefinger. It fits exactly — the knit lines up stitch for stitch. Whoever wore this glove left part of it on the belfry rail.' } } },
    lantern_ida: { name: 'damp lantern', nouns: 'lantern, damp lantern, lamp, idas lantern, hand lantern', icon: 'lantern', clue: 'lantern', desc: 'A small hand lantern, the kind for walking at night. Its base is still damp, and a few green strands of river weed are caught in the hinge. Somebody carried it down to the water, and not long ago.' },
    slip: { name: 'slip of paper', nouns: 'slip, paper, slip of paper, beam note', icon: 'slip', clue: 'slip', desc: 'A narrow slip of paper, folded in four, in Ansel’s hand: “For the reporters, if I can’t. The Index sleeps where the names grow — look high. RIGHT: the names on the sunny side. LEFT: the names in the shade. RIGHT: the number beside the name that is carved twice.”' },
    tin: { name: 'locked tin', nouns: 'tin, box, locked tin, tin box, dial', icon: 'tin', desc: 'A flat tin box, heavy for its size, with a little brass dial on the lid like a safe’s. It rattles softly — something thick inside.', verbs: { open: { do: 'puzzle:tin', say: 'The tin has a combination dial.' }, turn: { do: 'puzzle:tin', say: 'You turn the little dial.' }, use: { do: 'puzzle:tin', say: 'You turn the little dial.' } } },
    index: { name: 'the Index', proper: true, nouns: 'index, ledger, book, ansels index, the index', icon: 'ledger', clue: 'index', desc: 'Ansel’s Index: a thick ledger with tabbed edges, every page in a scramble of letters that makes no sense. Inside the cover, plain: “Written folded, like a map.” Page 61 has been torn out; only a ragged stub remains.', verbs: { read: { do: 'puzzle:index', say: 'You open the Index to its first page.' }, open: { do: 'puzzle:index', say: 'You open the Index to its first page.' }, use: { do: 'puzzle:index', say: 'You open the Index to its first page.' } } },
    bottle: { name: 'corked bottle', nouns: 'bottle, corked bottle, green bottle, message', icon: 'bottle', clue: 'bottle', desc: 'A green bottle, corked and sealed with candle wax, with a rolled page inside. Water has got into it a little; the paper is curled and damp.', verbs: { open: { say: 'You grip the cork — and Silas’s rule stops your hand: a bottle is opened by two hands that didn’t send it, and never alone. The clamp on the flat stone holds a bottle steady for two.' } } },
    balloon_note: { name: 'balloon tag', nouns: 'tag, balloon tag, card, label, balloon note', icon: 'balloon', desc: 'A little card tied to a long-dead balloon: “IF YOU FIND THIS PLEASE WRITE BACK — ELLIE, AGE 8.” There’s an address, half washed away.' }
  };

  // ================================================================ FEATURES
  var EXAMINE_PUZZLE = function (pid, text) { return [{ if: 'solved:' + pid, say: text }, { do: 'puzzle:' + pid }]; };
  S.features = {
    // ---- the way in
    milestone_rings: {
      room: 'milestone', name: 'milestone', nouns: 'milestone, stone, rings, stone rings, symbols, face', chipLabel: 'Turn the rings', chipCmd: 'turn rings',
      desc: [{ if: 'solved:milestone', say: 'AMBRY ↑, says the milestone now, as if it always had.' }, { say: 'Four stone rings around the top of the milestone, each carved with the same six signs: a crescent moon, a star, a sun, a clover, a heart and a flower. They turn with a grinding sound. A line on the face marks where the signs are read.' }],
      verbs: { turn: EXAMINE_PUZZLE('milestone', 'The rings are set. The milestone has said its piece.'), use: EXAMINE_PUZZLE('milestone', 'The rings are set.'), push: EXAMINE_PUZZLE('milestone', 'The rings are set.'), say: { say: 'You tell the milestone you’re going to Ambry. It says nothing. It has rings to be turned.' } }
    },
    birches: {
      room: 'birch_wood', name: 'birches', nouns: 'birches, trees, birch, tree, eye tree, knot, split tree, ribbon, ribbon tree, young tree, youngest tree, whispering tree', chipLabel: 'Choose the trees', chipCmd: 'follow trees',
      desc: [{ if: 'solved:birches', say: 'The birches stand politely aside.' }, { say: 'Five birches stand out from the rest: a knot like an eye; a trunk split by lightning; a faded blue ribbon; a young tree no thicker than your wrist; and one that leans close and whispers. You could try to walk between them in some order.' }],
      verbs: { follow: EXAMINE_PUZZLE('birches', 'You’ve found the way already.'), use: EXAMINE_PUZZLE('birches', 'The way is open.'), go: EXAMINE_PUZZLE('birches', 'The way is open.'), listen: { say: 'You lean toward the whispering birch. It says something that is very nearly your name, and for a moment you forget which way you were facing. Better not to listen.' } }
    },
    ferry_bell: {
      room: 'ferry_landing', name: 'ferry bell', nouns: 'bell, brass bell, ferry bell, pull, bell pull, rope', chipLabel: 'Ring the bell', chipCmd: 'ring bell',
      desc: 'A small brass bell on a post, with a frayed pull. Its clapper is wrapped in leather, so it can make a short tap or, if you hold the pull, a long low ring.',
      verbs: { ring: EXAMINE_PUZZLE('ferrybell', 'The ferry is already here.'), pull: EXAMINE_PUZZLE('ferrybell', 'The ferry is already here.'), use: EXAMINE_PUZZLE('ferrybell', 'The ferry is already here.') }
    },
    ferry: {
      room: 'ferry_landing', name: 'ferry', nouns: 'ferry, raft, boat, rope, river', chip: false,
      desc: [{ if: 'solved:ferrybell', say: 'The ferry waits at the landing. Board it by going north.' }, { say: 'A flat ferry, on the far side, tied to a rope across the river. No ferryman.' }],
      verbs: { go: [{ if: 'solved:ferrybell', do: 'go:reed_path', say: 'You step onto the ferry. It pulls itself across on its rope, slow and certain, and nudges into the reeds on the far bank.' }, { say: 'It’s on the far side.' }], climb: [{ if: 'solved:ferrybell', do: 'go:reed_path', say: 'You step aboard; it carries you across.' }] }
    },
    stones: {
      room: 'reed_path', name: 'stepping stones', nouns: 'stones, stepping stones, stone, glove stone, key stone, coin stone', chipLabel: 'Pick your stones', chipCmd: 'step on stones',
      desc: [{ if: 'solved:stones', say: 'You know the honest stones now.' }, { say: 'Twelve stepping stones, each carved: a glove, a key, a coin, a bell, a fish, a leaf, a crown, a cup, a hat, a balloon, a button, a bottle.' }],
      verbs: { step: EXAMINE_PUZZLE('stones', 'You’ve crossed already.'), use: EXAMINE_PUZZLE('stones', 'You’ve crossed already.'), climb: EXAMINE_PUZZLE('stones', 'You’ve crossed already.'), go: EXAMINE_PUZZLE('stones', 'You’ve crossed already.') }
    },
    west_stone: {
      room: 'gate', name: 'west stone', nouns: 'west stone, stone, hollow, west hollow, left stone, standing stone', chipLabel: 'Hand on west stone', chipCmd: 'touch west stone', if: '!gate_open',
      desc: 'The west stone is warm, like something alive. The hollow at hand height is worn smooth as soap.',
      verbs: { hold: { do: 'hold:gate:west', see: '{me} puts a hand into the hollow of the west stone.' }, push: { do: 'hold:gate:west', see: '{me} puts a hand into the hollow of the west stone.' } }
    },
    east_stone: {
      room: 'gate', name: 'east stone', nouns: 'east stone, stone, hollow, east hollow, right stone, standing stone', chipLabel: 'Hand on east stone', chipCmd: 'touch east stone', if: '!gate_open',
      desc: 'The east stone is warm, like something alive. The hollow at hand height is worn smooth as soap.',
      verbs: { hold: { do: 'hold:gate:east', see: '{me} puts a hand into the hollow of the east stone.' }, push: { do: 'hold:gate:east', see: '{me} puts a hand into the hollow of the east stone.' } }
    },
    iron_gate: {
      room: 'gate', name: 'iron gate', nouns: 'gate, iron gate, lintel, words', chip: false,
      desc: [{ if: 'gate_open', say: 'The gate stands open.' }, { say: 'An iron gate with no lock and no handle. Above it: NOTHING IS TRUE UNTIL TWO HAVE SEEN IT.' }],
      verbs: { open: [{ if: 'gate_open', say: 'It’s open.' }, { say: 'It has no handle. The hollows in the two stones are the only thing about it that looks like it wants to be touched — by two hands, one on each.' }], push: { say: 'It doesn’t move. Not for one person.' } }
    },

    // ---- square & hall
    well: {
      room: 'square', name: 'wishing well', nouns: 'well, wishing well, winch, rope', chipLabel: 'Examine the well',
      desc: 'An old stone well with a little roof and a winch. A crank turns the winch on one side; the bucket comes up on the other, where someone has to catch it before it swings back down. Coins glint far below. A brass plate: WISHES KEPT HERE. ASK CLEMENTINE.',
      verbs: { use: { say: 'Two parts to the winch: someone turns the crank, someone catches the bucket.' } }
    },
    crank: {
      room: 'square', name: 'crank', nouns: 'crank, handle, winch handle', chipLabel: 'Turn the crank', chipCmd: 'turn crank', if: 'talking:clementine|ttalking:clementine|asked:clementine:help',
      desc: 'The well’s iron crank, polished by hands.',
      verbs: { turn: { do: 'hold:winch:crank', see: '{me} starts cranking the well’s winch.' }, hold: { do: 'hold:winch:crank' }, push: { do: 'hold:winch:crank' } }
    },
    bucket: {
      room: 'square', name: 'bucket', nouns: 'bucket, pail', chipLabel: 'Catch the bucket', chipCmd: 'catch bucket', if: 'talking:clementine|ttalking:clementine|asked:clementine:help',
      desc: 'The well bucket, dangling on the far side of the winch.',
      verbs: { catch: { do: 'hold:winch:catch', see: '{me} leans over the well to catch the bucket.' }, hold: { do: 'hold:winch:catch' }, take: { do: 'hold:winch:catch' }, pull: { do: 'hold:winch:catch' } }
    },
    tower_clock_far: { room: 'square', name: 'clock tower', nouns: 'tower, clock tower, clock, clock face', chip: false, desc: [{ if: 'wound', say: 'The clock tower says the time as it was exactly one day ago. Nobody in Ambry finds this odd.' }, { if: 'ch>=2', say: 'The tower clock has stopped at five past twelve.' }, { say: 'The clock tower’s face shows a time that seems a little behind. Bram, the keeper, would tell you it’s exactly one day behind.' }] },
    wish_jars: {
      room: 'wish_cellar', name: 'wish jars', nouns: 'jars, coins, labels, jar, wishes', chipLabel: 'Read the newest label',
      desc: [
        { if: 'ch>=2', do: 'clue:wish', say: 'The newest jar is almost empty. Its label, in Clementine’s round hand, was written this morning: “Last night. One coin, ten past twelve. Wished: LET HER STAY.” The coin itself is an ordinary one — but it’s bent, as if someone gripped it too hard before letting go.' },
        { say: 'Jars of coins sorted by year, each with a little label of wishes in round handwriting — “to be taller,” “for Grandad’s knee,” “that she says yes.” No names. Clementine never writes down who.' }
      ]
    },
    plaques: { room: 'town_hall', name: 'promise plaques', nouns: 'plaques, brass plaques, promises, wall', desc: 'Small brass plaques, each recording a promise someone in Ambry made and kept: “I’ll fix that step tomorrow.” “I’ll write.” “I’ll be right back.” The newest is blank, waiting.' },
    vote_slate: {
      room: 'council_room', name: 'vote slate', nouns: 'slate, vote, chalk, tally, result', chipLabel: 'Read the vote',
      desc: { do: 'clue:vote', say: 'In chalk: SHALL AMBRY BE DRAWN ON THE MAP?\n\nFOR (9): Beatrix, Odile, Ansel, Margit, Otto, Hester, Fitz, Lark, Tamsin.\nAGAINST (8): Ida, Jonas, Maud, Pell, Clementine, Silas, Nell — and Bram, who voted a day late, as always.\n\nCarried, nine to eight. Somebody has underlined Ansel’s name twice, then rubbed it half out.' }
    },
    promise_ledger: {
      room: 'mayor_office', name: 'promise ledger', nouns: 'ledger, promise ledger, green ledger, ledgers, book of promises', chipLabel: 'Read the promise ledger',
      desc: [
        { if: 'here:beatrix', say: 'Beatrix sees you looking and closes the newest ledger gently with one finger. {@beatrix}“Promises are private until they’re kept, dear.”' },
        { if: 'ch>=2', do: 'clue:promise', say: 'The newest green ledger lies open. The last entry, in the Mayor’s big hand, dated the day before yesterday: “Promised Ansel, in passing: I will keep the reporters in tonight, so that he can speak to someone first. I will not ask who.”' },
        { say: 'Rows of green ledgers: every promise the Mayor ever made in passing, kept or not yet kept, each with a tick when it was. Thousands of ticks.' }
      ]
    },
    curfew_note: {
      room: 'guest_rooms', name: 'folded note', nouns: 'note, folded note, curfew note, paper', if: 'night1 !slept', chipLabel: 'Read the note',
      desc: 'A note in the Mayor’s big hand: “Dear reporters — the Hush comes in thick at night, and the stairs are steep. I have locked your door for your own safety, which is a promise I made someone, in passing. Sleep well. Tomorrow at noon, Ansel will have something to show you. — B.”'
    },
    beds: { room: 'guest_rooms', name: 'beds', nouns: 'bed, beds, quilt, quilts', chipLabel: 'Go to sleep', chipCmd: 'sleep', tap: 'look', if: 'night1 !slept', desc: 'Narrow beds with patchwork quilts. Each patch looks like it was cut from a different coat.', verbs: { sit: { say: 'The bed creaks kindly.' } } },

    // ---- two-door house
    glove_wall: {
      room: 'glove_shop', name: 'glove wall', nouns: 'gloves, glove wall, wall, wall of gloves, glove', chipLabel: 'Search the glove wall', chipCmd: 'search gloves',
      desc: [
        { if: 'solved:glovewall', say: 'Hundreds of single gloves. One empty pin, now, where the gray wool one hung.' },
        { if: 'ledger_read', do: 'puzzle:glovewall', say: 'You know what you’re looking for: a gray wool left glove, torn at the forefinger, logged in the night.' },
        { say: 'Hundreds of single gloves pinned in rows. Without knowing what you’re looking for, you’d be here until next winter.' }
      ],
      verbs: { search: [{ if: 'solved:glovewall', say: 'You’ve found the one that matters.' }, { if: 'ledger_read here:ida !ttalking:ida', say: 'Ida is standing right by the wall, watching you with her kind, tired eyes. Not while she’s watching.' }, { if: 'ledger_read', do: 'puzzle:glovewall', say: 'You scan the rows for gray wool.' }, { say: 'Without knowing what you’re looking for, you’d be here until next winter. Ida keeps a ledger of every glove.' }] }
    },
    glove_ledger: {
      room: 'glove_shop', name: 'glove ledger', nouns: 'ledger, glove ledger, book, counter', chipLabel: 'Read the glove ledger', chipCmd: 'read ledger',
      desc: [
        { if: 'ch<2', say: 'A heavy ledger: every glove that has ever arrived in Ambry, with the date, the hour and a description. Every single hour says the same thing: first light. Gloves arrive with the morning, Ida says. They always have.' },
        { if: 'here:ida !ttalking:ida', say: 'Ida rests a gloved hand on the ledger as you reach for it. {@ida}“That’s private, dear. The gloves’ business.” If she were busy with someone else, you might get a look at it.' },
        { do: 'set:ledger_read clue:ledger_entry', say: 'While Ida is busy, you turn the ledger toward you. Every glove for years: “arrived at first light… first light… first light.” Except the newest entry, from last night, in a less steady hand: “Left glove, gray wool, woman’s. Torn at forefinger. Arrived: half past twelve, NIGHT.” No glove has ever arrived at night.' }
      ]
    },
    coat_stand_g: { room: 'glove_shop', name: 'coat stand', nouns: 'coat stand, coat, gray coat, long coat, grey coat', desc: [{ if: 'ch>=2', say: 'A long gray wool coat with a deep hood. Its hem is still faintly damp, though the rain stopped hours before dawn, and a dry bit of river weed clings to the back of it.' }, { say: 'A long gray wool coat with a deep hood, Ida’s.' }] },
    cord_glove: {
      room: 'glove_shop', name: 'cord', nouns: 'cord, bead, hatch, ceiling, wooden bead', chipLabel: 'Pull the cord', chipCmd: 'pull cord', if: '!attic_open',
      desc: 'A cord with a wooden bead hangs from the hatch. It goes up into the attic — and, by the way it pulls back against your hand, across to the other side of the house.',
      verbs: { pull: { do: 'hold:attic:glove', see: '{me} pulls the hatch cord and holds it.' }, hold: { do: 'hold:attic:glove' } }
    },
    earring_boards: { room: 'earring_shop', name: 'earring boards', nouns: 'earrings, boards, velvet, earring', desc: 'Single earrings on velvet: pearls, hoops, a silver moon, a jet bead, a clip-on daisy. Each one is labeled with the day it arrived. Every one, also, at first light.' },
    coat_stand_e: { room: 'earring_shop', name: 'coat stand', nouns: 'coat stand, coat, blue coat', desc: 'A navy coat, dry, buttoned all the way up on its hanger as if it were cold.' },
    cord_earring: {
      room: 'earring_shop', name: 'cord', nouns: 'cord, bead, hatch, ceiling, wooden bead', chipLabel: 'Pull the cord', chipCmd: 'pull cord', if: '!attic_open',
      desc: 'A cord with a wooden bead hangs from the hatch — the mirror of the one in the glove shop.',
      verbs: { pull: { do: 'hold:attic:earring', see: '{me} pulls the hatch cord and holds it.' }, hold: { do: 'hold:attic:earring' } }
    },
    trunk: {
      room: 'attic', name: 'old trunk', nouns: 'trunk, chest, old trunk', chipLabel: 'Open the trunk', chipCmd: 'open trunk',
      desc: 'A battered trunk under the ridge beam, the only clean thing in the attic.',
      verbs: { open: [{ if: 'trunk_open', say: 'Two small things tied together with a ribbon: a child’s gray glove and a child’s silver earring. Nothing else.' }, { do: 'set:trunk_open place:lantern_ida:attic', say: 'Inside: two small things tied together with a faded ribbon — a child’s gray glove and a child’s silver earring, the things two little girls carried through the Gate of Two Stones a long time ago. And on top, shoved in hastily this morning, a small hand lantern, still damp.' }], search: [{ if: '!trunk_open', do: 'set:trunk_open place:lantern_ida:attic', say: 'You lift the lid. A child’s glove and a child’s earring, tied with ribbon. On top of them, shoved in this morning: a damp hand lantern.' }, { say: 'The glove, the earring, the ribbon.' }] }
    },

    // ---- bookbarn, tea, maps
    found_things: { room: 'bookbarn', name: 'found things', nouns: 'found things, tables, flowers, tickets, letters, labels', desc: 'Each thing has a label: “Pressed violet — found in a hymnbook, p. 211.” “Bus ticket, 1971 — a cookery book.” “Letter: ‘Dear Tom, I should have said yes.’ — a road atlas.” Ansel kept everything a book had been trusted with.' },
    blackboard: { room: 'bookbarn', name: 'blackboard', nouns: 'blackboard, board, chalk', desc: [{ if: 'ch>=2', say: 'FOUND IN BOOKS — ASK. Under it, in chalk, in Ansel’s hand, still: “Back at noon.”' }, { say: 'FOUND IN BOOKS — ASK.' }] },
    ansel_bench: { room: 'bookbarn', name: 'Ansel', nouns: 'ansel, bench, quilt, body', if: 'ch>=3', desc: 'Ansel lies on a bench among his books under a quilt, peaceful as a reader who has fallen asleep at a good part. You stand with him a moment.' },
    loft_desk: { room: 'bookbarn_loft', name: 'desk', nouns: 'desk, drawers, papers, shelf, empty shelf', desc: [{ if: 'ch>=2', do: 'clue:loft_searched', say: 'Someone has been through the desk — and was careful to put things back neatly, which Ansel never did. The space on the shelf for the thick tabbed ledger is empty. A pencil note [[blotter|on the blotter|on the desk]], in Ansel’s hand: “61 — tell I. first. Then the reporters. Then the world.”' }, { say: 'Letters, labels[[pencil_jar|, a jar of pencils]]. A thick space on the shelf, empty.' }] },
    teapot: {
      room: 'tea_room', name: 'teapot', nouns: 'teapot, tea, pot, cosy, cup', chipLabel: 'Drink a cup of tea', chipCmd: 'drink tea',
      desc: 'A brown teapot under a knitted cosy, always warm. Maud says it’s the tea for the tip of your tongue.',
      verbs: {
        drink: [
          { if: 'isA !me.tea', do: 'pset:tea note:tea_a', say: 'Maud pours you a cup. It tastes of bergamot and rain on a window — and for a moment you almost remember something, the way you almost remember a word.', see: '{me} drinks a cup of Maud’s tea and goes very quiet for a moment.' },
          { if: 'isB !me.tea', do: 'pset:tea note:tea_b', say: 'Maud pours you a cup. It tastes of honey and woodsmoke — and for a moment you almost remember something, the way you almost remember a word.', see: '{me} drinks a cup of Maud’s tea and goes very quiet for a moment.' },
          { say: 'You’ve had a cup. A second would just be tea.' }
        ]
      }
    },
    maps: { room: 'map_room', name: 'maps', nouns: 'maps, walls, blank, blank space', desc: 'Dozens of maps of the same countryside — rivers, moors, a market town called Hollin to the north. Each has a blank space in the middle exactly where Ambry should be, as if the mapmaker’s pen lifted there and forgot to come back down.' },
    light_table: {
      room: 'map_room', name: 'light table', nouns: 'light table, table, light, glass', chipLabel: 'Use the light table',
      desc: [{ if: 'solved:overlay', say: 'The two sheets lie aligned on the glowing table: a village, a river, a clock tower, and a dotted ring around the tower where the Hush is thinnest.' }, { say: 'A slanted table glowing from beneath, big enough for two sheets. Two sets of corner clips — one for each hand.' }],
      verbs: {
        'put:sheet_a': { do: 'hold:overlay:left', see: '{me} lays the left sheet on the light table and holds it flat.' },
        'put:sheet_b': { do: 'hold:overlay:right', see: '{me} lays the right sheet on the light table and holds it flat.' },
        use: [{ if: 'has:sheet_a', do: 'hold:overlay:left' }, { if: 'has:sheet_b', do: 'hold:overlay:right' }, { say: 'You’d need one of Odile’s sheets.' }]
      }
    },

    // ---- thimble lane
    coat_rail: {
      room: 'button_shop', name: 'coat rail', nouns: 'coats, rail, coat rail, coat', chipLabel: 'Match the buttons',
      desc: 'Six coats on a rail, each missing a button: a lamplighter’s coat, a mayor’s, a clockmaker’s waistcoat, a fisherman’s sweater-coat, a balloonist’s jacket and a gray wool coat. A dish of six spare buttons sits beside them.',
      verbs: { use: EXAMINE_PUZZLE('buttons', 'Every coat has its button back.'), search: EXAMINE_PUZZLE('buttons', 'Every coat has its button back.'), put: EXAMINE_PUZZLE('buttons', 'Every coat has its button back.') }
    },
    button_jars: { room: 'button_shop', name: 'button jars', nouns: 'jars, buttons, button jars', desc: 'Buttons by color, size, holes, and then by something Nell won’t explain: “by who they miss.”' },
    keys_wall: { room: 'key_hall', name: 'keys', nouns: 'keys, wall of keys, hooks', desc: 'Thousands of keys, every one labeled WITHOUT A LOCK. Except one hook near the door, labeled LENT — A., which is empty.' },
    found_case: { room: 'key_hall', name: 'glass case', nouns: 'case, glass case, velvet, found key', desc: [{ if: 'held:pell_key', say: 'The velvet in the glass case is empty, a key-shaped dent in it.' }, { say: 'On red velvet under glass: an old key with a plain round bow. FOUND ITS LOCK, says the label, and smaller: “the Keeping House, right-hand door.”' }] },
    puzzle_box: {
      room: 'key_hall', name: 'puzzle box', nouns: 'box, puzzle box, sliding box, wooden box', chipLabel: 'Try Pell’s puzzle box',
      desc: 'A wooden box on Pell’s table whose lid is a tray of sliding blocks. Somewhere under them is a little brass key-shaped block that wants to get out.',
      verbs: { open: EXAMINE_PUZZLE('pellbox', 'The box is open.'), use: EXAMINE_PUZZLE('pellbox', 'The box is open.'), push: EXAMINE_PUZZLE('pellbox', 'The box is open.'), play: EXAMINE_PUZZLE('pellbox', 'The box is open.') }
    },

    // ---- bandstand, parlor, steps
    chimes: {
      room: 'bandstand', name: 'chimes', nouns: 'chimes, brass chimes, hammers, hammer, chime', chipLabel: 'Play the chimes',
      desc: 'Seven tuned brass chimes in a ring, each with a little hammer: they’d play a tune if someone knew one.',
      verbs: { play: [{ if: 'asked:tamsin:lastnight !solved:lullaby', do: 'puzzle:lullaby', say: 'You pick up a hammer, the midnight tune in your head.' }, { if: 'met:tamsin !solved:chimes', do: 'puzzle:chimes', say: 'You pick up a hammer.' }, { say: 'You tap a chime. It rings a long time.' }], ring: [{ if: 'asked:tamsin:lastnight !solved:lullaby', do: 'puzzle:lullaby' }, { if: 'met:tamsin !solved:chimes', do: 'puzzle:chimes' }, { say: 'A long, clean ring.' }], use: [{ if: 'asked:tamsin:lastnight !solved:lullaby', do: 'puzzle:lullaby' }, { if: 'met:tamsin !solved:chimes', do: 'puzzle:chimes' }, { say: 'A long, clean ring.' }] }
    },
    village_puzzle: {
      room: 'parlor', name: 'village jigsaw', nouns: 'jigsaw, puzzle, village puzzle, picture, old picture', chipLabel: 'Work on the village jigsaw',
      desc: [{ if: 'solved:jigsaw', say: 'The old village picture, complete: Ambry long ago, with a painted signpost on the road outside the gate — AMBRY 1 MILE. Ambry was on the map, once.' }, { say: 'An old jigsaw of a village — Ambry, you realize — scrambled across the table. Some of the pieces are face down.' }],
      verbs: { use: EXAMINE_PUZZLE('jigsaw', 'It’s done.'), play: EXAMINE_PUZZLE('jigsaw', 'It’s done.'), solve: EXAMINE_PUZZLE('jigsaw', 'It’s done.'), put: EXAMINE_PUZZLE('jigsaw', 'It’s done.') }
    },
    chalk_marks: {
      room: 'weather_steps', name: 'chalk marks', nouns: 'chalk, marks, chalk marks, log, rain log, weather marks, drawings', chipLabel: 'Read the chalk marks', chipCmd: 'read chalk',
      desc: [
        { if: 'ch<2', say: 'Rows of tiny chalk drawings — drops, lines, arcs, clouds. It’s writing, of a kind; you just can’t read it.' },
        { if: 'solved:rainlog', say: 'Wren’s log for last night: the moment before rain at 11:40, rain at 11:41, and a lullaby on the wind at midnight.' },
        { if: 'has:rain_card', do: 'puzzle:rainlog', say: 'You hold Wren’s card up beside last night’s row of marks.' },
        { if: 'thas:rain_card', say: 'Last night’s row is fresh. {them} has Wren’s rain-code card — between you, you could read it.', do: 'puzzle:rainlog' },
        { say: 'Last night’s row of weather marks is the freshest. It’s writing, of a kind. Wren must have a key to it.' }
      ]
    },

    // ---- river
    sluice_wheel: {
      room: 'millrace', name: 'sluice wheel', nouns: 'wheel, sluice, sluice wheel, iron wheel, gate', chipLabel: 'Turn the sluice wheel', chipCmd: 'turn wheel',
      desc: [{ if: 'sluice_oiled', say: 'An iron wheel that raises and lowers the sluice gate, its axle black with fresh oil.' }, { say: 'An iron wheel that raises and lowers the sluice gate. It’s rusted solid.' }],
      verbs: {
        turn: [{ if: 'bottle_freed', say: 'No need — the bottle is out.' }, { if: 'sluice_oiled', do: 'hold:sluice:wheel', say: 'You lean on the wheel. It turns, grinding, and the sluice gate sinks into the race. The water behind it stands still — but only as long as you hold the wheel.', see: '{me} hauls the sluice wheel round and holds it.' }, { say: 'It won’t budge. Rust has welded it to its axle. It needs oil.' }],
        'use:oilcan': [{ if: 'sluice_oiled', say: 'It’s oiled already.' }, { do: 'set:sluice_oiled sfx:water', say: 'You work oil into the axle until the rust gives a groan and lets go.' }],
        'put:oilcan': [{ if: 'sluice_oiled', say: 'It’s oiled already.' }, { do: 'set:sluice_oiled', say: 'You work oil into the axle until the rust lets go.' }]
      }
    },
    old_balloon: { room: 'footbridge', name: 'old balloon', nouns: 'balloon, old balloon, ribbons, tag', desc: [{ if: 'held:balloon_note|gone:balloon_note', say: 'A deflated balloon, caught in the ribbons.' }, { do: 'give:balloon_note', say: 'A long-dead balloon, snagged in the ribbons on the rail, with a little card on a string. You untie the card.' }] },
    weir_bars: {
      room: 'weir', name: 'weir bars', nouns: 'bars, weir, iron bars, jammed bottle, bottle in the bars', chipLabel: 'Reach into the weir', chipCmd: 'reach into weir', if: 'ch>=2 !bottle_freed',
      desc: 'Down among the iron bars, a green bottle is jammed sideways. The river hammers over it. If the water stopped, you could reach it.',
      verbs: { reach: { do: 'hold:sluice:reach' }, take: { do: 'hold:sluice:reach' }, search: { do: 'hold:sluice:reach' }, pull: { do: 'hold:sluice:reach' } }
    },
    bottle_racks: { room: 'weir', name: 'bottle racks', nouns: 'racks, bottles, rack', desc: 'Hundreds of corked bottles, each labeled with the day it came down the river and, if it’s been opened, the two names of the people who opened it.' },
    cork_stone: {
      room: 'weir', name: 'clamp stone', nouns: 'stone, clamp, flat stone, iron clamp, clamp stone', chipLabel: 'Use the clamp stone',
      desc: [{ if: 'bottle_clamped', say: 'The green bottle is held in the iron clamp, cork up, waiting for two hands.' }, { say: 'A flat stone with an iron clamp that holds a bottle steady, neck up. It’s for opening bottles — Silas’s way: two hands on the cork, neither of them the sender’s.' }],
      verbs: {
        'put:bottle': { do: 'take:bottle set:bottle_clamped', say: 'You fit the bottle into the clamp and screw it tight. Now it needs two hands on the cork.' },
        'use:bottle': { do: 'take:bottle set:bottle_clamped', say: 'You fit the bottle into the clamp. Now it needs two hands on the cork.' }
      }
    },
    clamped_bottle: {
      room: 'weir', name: 'bottle in the clamp', nouns: 'bottle, cork, clamped bottle, green bottle', chipLabel: 'Pull the cork', chipCmd: 'pull cork', if: 'bottle_clamped !bottle_open',
      desc: 'The green bottle in the clamp, its cork sealed with wax. Two hands, says Silas’s rule.',
      verbs: { pull: [{ if: 'isA', do: 'hold:cork:a', see: '{me} puts a hand on the cork.' }, { do: 'hold:cork:b', see: '{me} puts a hand on the cork.' }], open: [{ if: 'isA', do: 'hold:cork:a' }, { do: 'hold:cork:b' }], hold: [{ if: 'isA', do: 'hold:cork:a' }, { do: 'hold:cork:b' }] }
    },
    demo_bottle: {
      room: 'weir', name: 'Silas’s practice bottle', nouns: 'silas bottle, practice bottle, new bottle, practice cork', chipLabel: 'Help open a bottle', chipCmd: 'open practice bottle', if: 'met:silas !profile:silas',
      desc: 'Silas has a fresh bottle in the clamp, one that came down this morning. {@silas}“Two hands on the cork,” he says. {@silas}“Neither of them the sender’s.”',
      verbs: { pull: [{ if: 'isA', do: 'hold:demo:a' }, { do: 'hold:demo:b' }], open: [{ if: 'isA', do: 'hold:demo:a' }, { do: 'hold:demo:b' }], hold: [{ if: 'isA', do: 'hold:demo:a' }, { do: 'hold:demo:b' }] }
    },

    // ---- lamp lane
    lampposts: {
      room: 'lamp_lane', name: 'lampposts', nouns: 'lamps, lampposts, lamp, lamppost, lanterns', chipLabel: 'Light the lamps',
      desc: 'Eleven lampposts; seven of the lamps are oil lanterns with an odd old wiring of wicks, so that lighting one sets its neighbors flickering — on, or off. Jonas lights them every evening in a way that looks like a dance.',
      verbs: { light: [{ if: 'met:jonas', then: EXAMINE_PUZZLE('lamps', 'They’re lit.[[jonas| Jonas nods at the lane like a conductor.]]') }, { say: 'Jonas would have something to say about strangers lighting his lamps.' }], use: [{ if: 'met:jonas', then: EXAMINE_PUZZLE('lamps', 'They’re lit.') }, { say: 'They’re Jonas’s lamps.' }] }
    },
    rounds_ledger: {
      room: 'lamp_shed', name: 'rounds ledger', nouns: 'ledger, rounds, rounds ledger, book, nail', chipLabel: 'Read the rounds ledger',
      desc: [
        { if: 'ch>=2', do: 'clue:rounds', say: 'Jonas’s rounds in pencil, every night. Last night’s line is longer than usual: “11.00 Lane lit. 11.20 Tower lamp — went in. Words with A. 11.35 home, dry. 11.50 Tower lamp OUT. Relit from street. Light on the stairs. Did not go in.”' },
        { say: 'Jonas’s rounds in pencil, years of them: the lane, the square, the tower lamp, the bridge. The same times every night.' }
      ]
    },
    workbench: { room: 'lamp_shed', name: 'workbench', nouns: 'bench, workbench, tins, wicks, chimneys', desc: 'Wicks, glass chimneys, tins of oil. A peg on the wall for a lamplighter’s pole — and an empty nail beside it, rag-wrapped, shaped for something with a square socket.' },

    // ---- the tower
    ansel_body: {
      room: 'tower_base', name: 'Ansel', nouns: 'ansel, body, coat, hand, pockets, fingers, man', if: 'ch=2 !ansel_moved', chipLabel: 'Look at Ansel',
      desc: 'Ansel lies at the foot of the stairs, curled a little, as if he had sat down to rest. Someone has laid a coat over him. His face is peaceful. His own coat is buttoned crookedly. His right hand is closed loosely around nothing. His hat — he was never without it — is nowhere.',
      verbs: {
        search: [
          { if: '!searched_hand', do: 'set:searched_hand clue:corner', say: 'Gently, you open his right hand. Caught under his ring is a tiny torn triangle of paper — ruled, like a ledger page. He was holding something, and someone pulled it away.' },
          { if: '!searched_coat', do: 'set:searched_coat give:tower_key', say: 'In his coat pocket: a small iron key on a red string, with a tag in a square hand: LENT — A.' },
          { say: 'There is nothing else to find. You straighten the coat over him.' }
        ],
        examine: null
      }
    },
    tower_lamp: { room: 'tower_base', name: 'tower lamp', nouns: 'lamp, tower lamp, hook', desc: [{ if: 'ch>=2', say: 'An oil lamp on a hook by the door, cold now. It was relit from outside at some point — there’s a match stub in the street-side glass.' }, { say: 'An oil lamp on a hook by the door. Jonas lights it from the street with his long pole.' }] },
    tower_door: { room: 'tower_base', name: 'little door', nouns: 'door, little door, lock, arched door', desc: [{ if: 'ch>=2', say: 'The little arched door has an old lock. It isn’t damaged. Whoever came in had a key, or found it open.' }, { say: 'A small arched door with an old iron lock.' }] },
    footprints: {
      room: 'tower_stairs', name: 'footprints', nouns: 'footprints, prints, dust, steps, stairs, tracks', if: 'ch>=2', chipLabel: 'Study the footprints',
      desc: { do: 'clue:prints', say: 'You crouch with your notebook. Three kinds of prints in the dust: big work boots, dry, going up and coming down at an ordinary pace. Soft-soled shoes, dry — Ansel’s — going up only. And a third set: smaller, a woman’s narrow boot, MUDDY and WET, going up, and then coming down so fast the prints skid. Whoever wore those came in out of the rain.' }
    },
    clock_face: {
      room: 'clock_room', name: 'clock', nouns: 'clock, clock face, hands, great clock, face, wheels', chipLabel: 'Set the clock hands', chipCmd: 'set clock',
      desc: [{ if: 'wound', say: 'The great clock runs exactly one day behind. Its hands can be moved by a lever beside the face — to set them to any time of the night before.' }, { if: 'ch>=2', say: 'The great clock has stopped at five past twelve. There’s a square winding socket beside the face, and its key is missing.' }, { say: 'A great clock with a glass face. Bram says it keeps perfect time — for yesterday.' }],
      verbs: { set: function (ctx) { setClock(ctx); }, turn: function (ctx) { setClock(ctx); }, push: function (ctx) { setClock(ctx); }, use: function (ctx) { setClock(ctx); }, 'use:windkey': { if: '!wound', do: 'set:wound take:windkey', say: 'You fit the winding key into the square socket and turn. Something huge and patient wakes up inside the wall. The pendulum gathers itself and swings — and the hands settle at a time exactly one day ago.' }, wind: [{ if: 'wound', say: 'It’s wound.' }, { if: 'has:windkey', do: 'set:wound take:windkey', say: 'You fit the winding key into the square socket and turn. Something huge and patient wakes up inside the wall. The pendulum swings — and the clock is running, one day behind.' }, { say: 'The winding socket is square. You’d need the key for it.' }], 'put:windkey': { if: '!wound', do: 'set:wound take:windkey', say: 'You fit the winding key and turn. The clock wakes up, one day behind.' } }
    },
    case_door: { room: 'clock_room', name: 'pendulum case', nouns: 'case, pendulum case, pendulum, case door', chip: false, desc: [{ if: 'wound', say: 'The pendulum case: a tall narrow cupboard with a door. Bram says that if you stand inside while the clock runs, you see the room as it was one day ago, at whatever time the hands say. It only fits one.' }, { say: 'A tall narrow cupboard for the pendulum, with a door. It only fits one, and the pendulum hangs still.' }], verbs: { open: [{ if: 'wound', do: 'go:pendulum_case', say: 'You squeeze into the case.' }, { say: 'Latched.[[bram| Bram says a stopped clock shows nothing but dust.| A stopped clock, Bram told you, shows nothing but dust.]]' }], go: [{ if: 'wound !tin:pendulum_case', do: 'go:pendulum_case' }, { say: 'Not now.' }] } },
    clock_beam: {
      room: 'clock_room', name: 'beam', nouns: 'beam, crack, oak beam, beam above the clock, rafter', chip: false,
      desc: [{ if: 'any.past:slip held:slip', say: 'The beam above the clock face. The crack where Ansel hid his slip is empty now.' }, { if: 'any.past:slip', say: 'The beam above the clock face — and there, the crack you saw Ansel slide something into, one day ago.' }, { say: 'A thick oak beam runs above the clock face, cracked along its length.' }],
      verbs: { search: [{ if: 'held:slip|gone:slip', say: 'Empty.' }, { if: 'any.past:slip', do: 'give:slip', say: 'You reach up into the crack in the beam, where you watched Ansel’s hand go one day ago. Your fingers find a folded slip of paper.' }, { say: 'Dust and splinters. If something were hidden up here, you’d have to know exactly where.' }] }
    },
    cot: { room: 'clock_room', name: 'cot', nouns: 'cot, kettle, bunk, bed', desc: 'Bram’s cot, neatly made, and a kettle on a little stove.[[calendar| On a shelf, a calendar with every day crossed off a day late.]]' },
    great_rope: {
      room: 'belfry', name: 'great bell rope', nouns: 'great rope, rope, great bell, big bell, dark bell, big rope', chipLabel: 'Pull the great bell rope', chipCmd: 'pull great rope',
      desc: 'The rope of the great dark bell, thick as your wrist.',
      verbs: { pull: [{ if: 'clue:page61 !bells_rung', do: 'hold:bells:great', see: '{me} takes hold of the great bell’s rope.' }, { if: 'bells_rung', say: 'The bells have done their work.' }, { say: 'You put your hands on the rope — and stop. The bells call the whole village. You’d want to be sure of what you’d tell them.' }], ring: [{ if: 'clue:page61 !bells_rung', do: 'hold:bells:great' }, { say: 'Not yet.' }], hold: [{ if: 'clue:page61 !bells_rung', do: 'hold:bells:great' }] }
    },
    small_rope: {
      room: 'belfry', name: 'small bell rope', nouns: 'small rope, rope, small bell, bright bell, little bell, small rope', chipLabel: 'Pull the small bell rope', chipCmd: 'pull small rope',
      desc: 'The rope of the small bright bell.',
      verbs: { pull: [{ if: 'clue:page61 !bells_rung', do: 'hold:bells:small', see: '{me} takes hold of the small bell’s rope.' }, { if: 'bells_rung', say: 'The bells have done their work.' }, { say: 'The bells call the whole village. Not until you know what you’ll tell them.' }], ring: [{ if: 'clue:page61 !bells_rung', do: 'hold:bells:small' }, { say: 'Not yet.' }], hold: [{ if: 'clue:page61 !bells_rung', do: 'hold:bells:small' }] }
    },
    rail: {
      room: 'belfry', name: 'rail', nouns: 'rail, wooden rail, railing, stairwell', chipLabel: 'Brace at the rail', chipCmd: 'hold rail',
      desc: [{ if: 'held:wool_scrap|gone:wool_scrap', say: 'The wooden rail around the stairwell. A long gouge on its outer edge, where something — someone — went over hard.' }, { if: 'ch>=2', say: 'The wooden rail around the stairwell is gouged on its outer edge. Caught on a splinter out over the drop, a scrap of gray wool flutters in the draft — too far out to reach without leaning dangerously far, unless someone held on to you.' }, { say: 'A wooden rail around the open stairwell. It’s a long way down.' }],
      verbs: { hold: [{ if: 'ch>=2 !held:wool_scrap !gone:wool_scrap', do: 'hold:lean:brace', see: '{me} braces against the rail and holds out a hand for you.' }, { say: 'You hold the rail. Solid enough.' }], push: { say: 'It’s solid.' } }
    },
    scrap_snag: {
      room: 'belfry', name: 'scrap of wool', nouns: 'scrap, wool, gray wool, snag, splinter, scrap of wool, grey wool', if: 'ch>=2 !held:wool_scrap !gone:wool_scrap', chipLabel: 'Reach for the scrap', chipCmd: 'reach scrap',
      desc: 'A scrap of gray wool caught on a splinter on the outside of the rail, out over the drop.',
      verbs: { reach: { do: 'hold:lean:reach', see: '{me} leans out over the rail toward the scrap of wool.' }, take: { do: 'hold:lean:reach', see: '{me} leans out over the rail toward the scrap of wool.' }, get: { do: 'hold:lean:reach' } }
    },
    bells: { room: 'belfry', name: 'bells', nouns: 'bells, bell, great bell, small bell', chip: false, desc: 'Two bells: a great dark one, a small bright one. Rung together, Bram says, they call every keeper in Ambry to the square — it happens about once a lifetime.' },

    // ---- keeping house
    left_keyhole: {
      room: 'keeping_steps', name: 'left keyhole', nouns: 'left keyhole, keyhole, left lock, left door, lock', chipLabel: 'Turn a key in the left lock', chipCmd: 'unlock left lock', if: '!kh_open',
      desc: 'The left-hand keyhole, ornate, shaped to match the Mayor’s key.',
      verbs: { unlock: [{ if: 'has:mayor_key', do: 'hold:keys:left', see: '{me} fits the Mayor’s key into the left lock and holds it turned.' }, { say: 'The left lock is shaped for the Mayor’s key.' }], turn: [{ if: 'has:mayor_key', do: 'hold:keys:left' }, { say: 'You’d need the Mayor’s key.' }], 'use:mayor_key': { do: 'hold:keys:left', see: '{me} fits the Mayor’s key into the left lock and holds it turned.' }, 'put:mayor_key': { do: 'hold:keys:left' } }
    },
    right_keyhole: {
      room: 'keeping_steps', name: 'right keyhole', nouns: 'right keyhole, keyhole, right lock, right door, lock', chipLabel: 'Turn a key in the right lock', chipCmd: 'unlock right lock', if: '!kh_open',
      desc: 'The right-hand keyhole, plain and round, an arm’s span from the other.',
      verbs: { unlock: [{ if: 'has:pell_key', do: 'hold:keys:right', see: '{me} fits Pell’s key into the right lock and holds it turned.' }, { say: 'The right lock wants a plain round-bowed key.' }], turn: [{ if: 'has:pell_key', do: 'hold:keys:right' }, { say: 'You’d need the right key.' }], 'use:pell_key': { do: 'hold:keys:right', see: '{me} fits Pell’s key into the right lock and holds it turned.' }, 'put:pell_key': { do: 'hold:keys:right' } }
    },
    catalog: {
      room: 'keeping_steps', name: 'catalog plate', nouns: 'catalog, plate, brass plate, catalogue', chipLabel: 'Read the catalog',
      desc: 'An engraved brass plate:\n\nTHE KEEPING HOUSE — CATALOG\nThe first glove · The first key · The first coin · The first balloon · The first hat · The first button · The first bottle · The first bell\n\nTHE BOOK OF ARRIVALS sleeps beneath four of the firsts: what the wind took, what was lost from a pair, what the well swallowed, and what a hand let go — set in the order they came.\n\nAnd under it, much smaller: “The one inside sees the dials. The one outside reads the plate. Two to witness.”'
    },
    lectern: {
      room: 'keeping_house', name: 'lectern', nouns: 'lectern, dials, lid, lock, brass dials', chipLabel: 'Work the lectern dials',
      desc: [{ if: 'solved:lectern', say: 'The lectern lid stands open over the Book of Arrivals.' }, { say: 'A tall lectern with a locked lid. Four brass dials across the lid, each engraved with the same words: GLOVE · KEY · COIN · BALLOON · HAT · BUTTON · BOTTLE · BELL. Nothing in here tells you which.' }],
      verbs: { open: EXAMINE_PUZZLE('lectern', 'It’s open.'), turn: EXAMINE_PUZZLE('lectern', 'It’s open.'), use: EXAMINE_PUZZLE('lectern', 'It’s open.'), unlock: EXAMINE_PUZZLE('lectern', 'It’s open.') }
    },
    arrivals_book: {
      room: 'keeping_house', name: 'Book of Arrivals', nouns: 'book, book of arrivals, arrivals, ledger, entries', if: 'solved:lectern', chipLabel: 'Read the Book of Arrivals', chipCmd: 'read book of arrivals',
      desc: { do: 'clue:arrivals', say: 'The Book of Arrivals: every person who ever came through the Gate of Two Stones, in a dozen hands over three hundred years. You turn to the recent pages.\n\n“Jonas — came with a lamp still lit. Odile — came with a map that did not show where she had been. Ansel — came reading; did not look up for a week.”\n\n“Two girls, about seven and nine, came through the gate holding hands. The elder carried one gray glove; the younger, one silver earring. Would not say where from. Named IDA and MARGIT by the Mayor.”\n\nAnd, nine years ago, in Ida’s handwriting: “A child, about three, found asleep on the Weather Steps in the rain. One red mitten. Would say no name but ‘Wren’, which she said to a bird. Kept by Ida — until she is remembered.”' }
    },
    glass_bells: { room: 'keeping_house', name: 'glass bells', nouns: 'glass, glass bells, shelves, firsts, objects, years, labels', chipLabel: 'Read the glass bells', desc: 'Eight glass bells on the shelves, each over a first thing, each with a little card and a year in faded ink:\n\nThe first hat — a three-cornered one — 1689. The first bell, no bigger than a thimble — 1695. The first key — 1698. The first glove, white kid, very small — 1702. The first button — 1710. The first bottle — 1720. The first coin, worn smooth — 1731. The first balloon, a tiny wrinkled red skin — 1785.' },

    // ---- orchard & oak
    apple_trees: { room: 'orchard', name: 'apple trees', nouns: 'trees, apple trees, names, carvings, bark', desc: 'Names everywhere: lovers’ initials, children measuring their height, “I WAS HERE”. Lark knows every one.' },
    south_names: {
      room: 'oak_south', name: 'carved names', nouns: 'names, carvings, carved names, sunny side, bark', chipLabel: 'Read the names',
      desc: 'You read the names on the sunny side, one by one, and count them: BEATRIX · JONAS · OTTO · NELL · TAMSIN · FITZ · HESTER · PELL · CLEMENTINE · SILAS · and, low down, newer, cut together in a careful hand: IDA + WREN, and beside it a small 9. Twelve names.'
    },
    hollow: {
      room: 'oak_south', name: 'hollow', nouns: 'hollow, hole, high hollow, branch, up', chipLabel: 'Climb to the hollow', chipCmd: 'climb oak',
      desc: [{ if: 'held:tin|held:index|solved:tin', say: 'The hollow high in the trunk, empty now.' }, { say: 'A dark hollow high up the trunk, well above your reach. The bark below it is scuffed, as if someone climbed recently, with help.' }],
      verbs: { climb: [{ if: 'held:tin|held:index', say: 'There’s nothing else up there.' }, { do: 'hold:boost:climb', see: '{me} reaches for the hollow — it’s too high to climb alone.' }], reach: [{ if: 'held:tin|held:index', say: 'Empty.' }, { do: 'hold:boost:climb' }], search: [{ if: 'held:tin|held:index', say: 'Empty.' }, { do: 'hold:boost:climb' }] }
    },
    oak_trunk: {
      room: 'oak_south', name: 'trunk', nouns: 'trunk, oak, old oak, tree', chipLabel: 'Give a boost', chipCmd: 'hold trunk',
      desc: 'The Old Oak’s trunk, wider than a cart, the bark ridged and warm.',
      verbs: { boost: { do: 'hold:boost:step', see: '{me} laces their fingers against the trunk to make a step.' }, hold: { do: 'hold:boost:step', see: '{me} laces their fingers against the trunk to make a step.' }, push: { do: 'hold:boost:step' }, climb: [{ if: 'held:tin|held:index', say: 'Nothing up there now.' }, { do: 'hold:boost:climb' }] }
    },
    north_names: {
      room: 'oak_north', name: 'carved names', nouns: 'names, carvings, carved names, shady side, moss, bark', chipLabel: 'Read the names',
      desc: 'Fewer names on the shady side, and moss creeping over them. You count carefully: ODILE · LARK · BRAM · MARGIT · ANSEL · a name too mossy to read but still clearly a name · and WREN, alone, in a child’s wobbly letters. Seven names. Wren is carved on both sides of the tree.'
    },

    // ---- windy hill
    east_post: {
      room: 'windy_hill', name: 'east post', nouns: 'east post, post, line, washing line', chipLabel: 'Hold the east post', chipCmd: 'hold east post', if: 'met:fitz !profile:fitz',
      desc: 'One of the two posts that hold up the hat line. It wobbles in the wind.',
      verbs: { hold: { do: 'hold:line:east', see: '{me} braces the east post.' }, push: { do: 'hold:line:east' } }
    },
    west_post: {
      room: 'windy_hill', name: 'west post', nouns: 'west post, post', chipLabel: 'Hold the west post', chipCmd: 'hold west post', if: 'met:fitz !profile:fitz',
      desc: 'The other hat-line post, leaning dangerously.',
      verbs: { hold: { do: 'hold:line:west', see: '{me} braces the west post.' }, push: { do: 'hold:line:west' } }
    },
    hat_line: { room: 'windy_hill', name: 'hat line', nouns: 'hats, line, hat line, washing line', desc: 'Hats of every kind, pegged by their brims, flapping. Fitz names them as you look: {@fitz}“[[bowler|That bowler came from a wedding. ]][[sunhat|That sunhat from a ferry in 1950. ]]That one — that one I don’t talk about.”' },
    telescope: {
      room: 'balloon_loft', name: 'telescope', nouns: 'telescope, scope, brass telescope, lens', chipLabel: 'Look through the telescope', chipCmd: 'use telescope',
      desc: 'A long brass telescope on a tripod. From here it can find anyone in Ambry who is out of doors.',
      verbs: {
        use: [
          { if: 'them.waving !profile:otto', do: 'tally:profiles:profile:otto', say: 'You sweep the telescope over the roofs — and there’s {them}, small and bright, waving both arms like a semaphore.[[otto| Otto laughs so hard he has to sit down. “There! You see? Nobody in Ambry is ever really out of sight. Put that in your story.”]]', them: 'Far up on the hill, the glint of Otto’s telescope swings toward you and stops. You’re being watched — kindly.' },
          { if: 'met:otto !profile:otto', say: 'You sweep the telescope over the village: roofs, chimneys, the square. [[otto|Otto taps the brass. “Have your friend stand somewhere outside and WAVE. Then find them.”|Nobody out there is looking back. Somebody would have to stand outside and wave.]]' },
          { say: 'The whole of Ambry, small and clear: the square, the tower, the river, the orchard.' }
        ]
      }
    },
    balloons: { room: 'balloon_loft', name: 'balloons', nouns: 'balloons, strings, labels, balloon', desc: 'Each balloon on a labeled string: “Birthday, age 6, let go on purpose.” “Fairground, let go by accident.” “Hospital gift shop — let go when the news was good.”' }
  };

  // The Hour Behind: the clock is set by one reporter while the other watches from inside the case.
  function parseTime(x) {
    var s = String(x || '').toLowerCase().replace(/^to\s+/, '').trim();
    var w = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, midnight: 12, noon: 12 };
    var tens = { twenty: 20, thirty: 30, forty: 40, fifty: 50, fifteen: 15, ten: 10, five: 5, oh: 0 };
    var m = s.match(/(\d{1,2})\s*[:.h ]\s*(\d{2})/) || s.match(/^(\d{1,2})(\d{2})\b/);
    if (m) return { h: +m[1], m: +m[2] };
    m = s.match(/^(\d{1,2})\s*(pm|am|o.?clock)?$/);
    if (m) return { h: +m[1], m: 0 };
    var ws = s.split(/[\s-]+/);
    if (w[ws[0]]) {
      var h = w[ws[0]], mm = 0;
      for (var i = 1; i < ws.length; i++) { if (tens[ws[i]] != null) mm += tens[ws[i]]; else if (w[ws[i]] && w[ws[i]] < 10) mm += w[ws[i]]; }
      return { h: h, m: mm };
    }
    return null;
  }
  // Minutes after 11 p.m. the night before.
  var PAST = [
    { from: -600, to: 14, id: 'early', text: 'Through the slot you see the clock room one day behind, dark and empty. The window shows a dry, still night. Nobody has come yet.' },
    { from: 15, to: 19, id: 'slip', clue: 'past_slip', text: 'The clock room one day behind. The door opens and ANSEL comes in with a lamp, his hat on, a satchel under his arm. He looks around as if he’s being watched, then climbs on Bram’s stool and slides a folded slip of paper deep into the crack in the beam above the clock face. He pats the beam like a dog. “Where the names grow,” he murmurs. “Look high.”' },
    { from: 20, to: 29, id: 'jonas', clue: 'past_jonas', text: 'One day behind: Ansel at the window, and JONAS in the doorway in his long lamplighter’s coat, his pole in his hand. “You put Ambry on a map and the world comes in with its questions,” Jonas says. “It isn’t the map I’m worried about,” Ansel says, very tired. Jonas leaves angrily; as he wrenches the door his coat catches the latch, and something small and brass pings away down the stairs. You hear his boots go down — dry, unhurried.' },
    { from: 30, to: 39, id: 'wait', text: 'One day behind: Ansel alone, sitting on Bram’s cot with a single torn-out ledger page in his hands, reading it over and over. He says, to no one, “Sixty-one.” Outside the window, the night is dry and very still.' },
    { from: 40, to: 40, id: 'lantern', clue: 'past_lantern', text: 'One day behind, at twenty to twelve: the moment before rain. The whole tower seems to hold its breath. Through the window, far below, a single lantern is coming up the lane from the west side of the square — from the Two-Door House.' },
    { from: 41, to: 44, id: 'rain', text: 'One day behind: the rain arrives all at once, drumming on the roof. Footsteps on the stairs — quick, light — and someone whistling under their breath to keep their courage up: a slow, rocking tune, like a lullaby.' },
    { from: 45, to: 55, id: 'talk', clue: 'past_woman', text: 'One day behind: a figure stands in the doorway, dripping — a long gray coat, the hood up, gray wool gloves. You can’t see the face. A woman’s voice, low and shaking: “You said you’d show me first.” Ansel: “I am showing you first. I owe you that. It’s her page.” He holds it out. The gloved hand doesn’t take it. They climb together to the belfry, and you hear them through the ceiling, arguing softly.' },
    { from: 56, to: 64, id: 'bells', clue: 'past_bells', text: 'One day behind, midnight: the bells. Twelve strokes, so loud the whole case shudders around you. Between them, from the belfry above: “It’s only one page, Ansel. ONE page —” “It’s her family!” — the sound of paper tearing — a cry — and then the twelfth stroke rings out over everything, and when it fades there is a silence you would rather not have heard. You do not see what happened. You know.' },
    { from: 65, to: 600, id: 'stop', text: 'One day behind, the clock room is dark. The hands have stopped at five past twelve. Somewhere below, quick footsteps going down, and a door. Then nothing at all.' }
  ];
  function setClock(ctx) {
    var S = ctx.S;
    if (!ctx.cond('wound')) { ctx.say([{ if: 'ch>=2', say: 'The hands won’t move. The clock has stopped, and the winding key is missing from its socket.' }, { say: 'Bram would never forgive you.' }]); return; }
    var t = parseTime(ctx.ev && ctx.ev.x);
    if (!t) { ctx.puzzle('hands'); ctx.say('You take hold of the lever beside the face. (Set the hands to a time from last night.)'); return; }
    var h = t.h % 12, mins = h === 11 ? t.m : h === 0 ? 60 + t.m : h === 10 ? t.m - 60 : (h >= 1 && h <= 9 ? 60 + h * 60 + t.m : -600);
    var label = (t.h || 12) + ':' + (t.m < 10 ? '0' : '') + t.m;
    S.counts.clockset = (S.counts.clockset || 0) + 1;
    var viewer = ctx.cond('tin:pendulum_case') ? ctx.them : null;
    ctx.say('You move the hands to ' + label + '. The great wheels shift; the pendulum swings on, one day behind.');
    if (!viewer) { ctx.say('But no one is standing in the case to see what that hour held.'); return; }
    var sc = null;
    for (var i = 0; i < PAST.length; i++) if (mins >= PAST[i].from && mins <= PAST[i].to) { sc = PAST[i]; break; }
    if (!sc) sc = PAST[0];
    ctx.to(viewer, 'The hands move to ' + label + '.');
    ctx.to(viewer, sc.text);
    ctx.flagFor(viewer, 'past:' + sc.id);
    if (sc.clue) ctx.clue(sc.clue, viewer);
    ctx.fx(viewer, 'clock');
    ctx.say('Through the glass slot, you can see {them}’s face. Whatever they’re seeing, they’re seeing it hard.');
  }
  S.parseTime = parseTime;

  // ================================================================ PEOPLE
  var PROFILE = function (id) { return 'tally:profiles:profile:' + id; };
  var FIN = { if: 'finale', room: 'square' };
  S.npcs = {
    beatrix: {
      name: 'Beatrix', title: 'the Mayor · Keeper of Promises Made in Passing', art: 'beatrix', suspect: true, nouns: 'mayor, beatrix, the mayor',
      desc: 'A tall old woman with silver hair swept up into a bun, round spectacles on a chain, and a chain of office with a medallion shaped like a knot. She has the kind of voice that makes a promise sound like weather: something that will simply happen.',
      loc: [FIN, { if: 'ch=0', room: 'mayor_office' }, { if: 'ch=2', room: 'tower_base' }, { if: 'ch=3 !kh_open', room: 'keeping_steps' }, { room: 'mayor_office' }],
      greet: [
        { if: 'finale', say: '@beatrix: Everyone is here. Tell them what you found. Tell it straight — that’s the only promise I ask of you.' },
        { if: 'ch=1 !passes', do: 'set:passes give:press_a tgive:press_b', say: '@beatrix: There you are! Both of you, at last — and on time, which in Ambry is practically a miracle. Here: press passes, one each — green for {A}, red for {B}. I wrote your names myself.\n@beatrix: Now. Our story. Every keeper in this village looks after one thing the world has forgotten — gloves, keys, coins, balloons, the moment before rain. I want the world to meet them. Talk to them. Help them, if they’ll let you. Five keepers at least, and the story will write itself.\n@beatrix: And start with Ansel, at the Bookbarn. He knows everyone’s history better than they do. Sometimes better than they’d like.' },
        { if: 'ch>=3 !kh_open !held:mayor_key', do: 'give:mayor_key', say: '@beatrix: Well. You have made a council of me. Here — my key, for the left-hand lock. Pell keeps the other. I’ll stand back; this isn’t a door a Mayor should be seen to open.' },
        { if: 'ch=2', say: '@beatrix: Reporters. I’m so sorry you had to wake to this. Ansel — he must have slipped in the dark. Those stairs have been a disgrace for a hundred years.' },
        { say: '@beatrix: Reporters! How is our story coming along?' }
      ],
      topics: {
        ambry: { label: 'Ambry', if: 'ch<=1', nouns: 'village, ambry, keepers, place', say: '@beatrix: Ambry is where forgotten things come to be looked after. Every one of us arrived here once, through the Gate of Two Stones, carrying something small, remembering very little. We were given something to keep. We kept it. That’s all a village is, in the end — people keeping things for each other.' },
        law: { label: 'The Law of Two Witnesses', if: 'ch<=2', nouns: 'law, witnesses, two, rule', say: '@beatrix: Nothing is true in Ambry until two have seen it. It’s our oldest law. It’s why the gate has two stones and the Keeping House has two locks — and why I wrote to two reporters, not one. One person can be mistaken, or lie. Two people who don’t agree have to talk. And talking is how anything true gets found.' },
        map: { label: 'The map vote', if: 'ch<=2', nouns: 'map, vote, odile, new moon', do: 'clue:vote', say: '@beatrix: Nine to eight. A close thing. At the new moon, Odile will draw us onto the map. Some keepers are afraid — of being found, of being asked questions they don’t know the answers to. I promised them the world would meet us properly first. Hence: you.' },
        promises: { label: 'Promises made in passing', if: 'ch<=1', nouns: 'promises, keeper, ledger, passing', say: '@beatrix: “I’ll call you.” “Let’s have lunch.” “I’ll be right back.” The world makes a thousand promises a day and means none of them. I keep them. Every one. It’s more work than you’d think.' },
        ansel: { label: 'Ansel', if: 'ch<=1', nouns: 'ansel, books, bookbarn', say: '@beatrix: Ansel keeps the things people leave in secondhand books. He reads everything twice. Lately he’s been reading things I wish he’d leave alone — but that’s Ansel. Go and see him.' },
        death: { label: 'Ansel’s death', if: 'ch>=2 !finale', nouns: 'death, ansel, accident, fall, body', say: '@beatrix: Jonas found him at first light, at the foot of the stairs. Those stairs are steep and dark, and he was seventy-nine and stubborn. It was an accident. It must have been. I can’t think what else it could have been, and I’d rather not try.' },
        lastnight: { label: 'Where were you last night?', if: 'ch>=2 !finale', nouns: 'last night, night, where, alibi', say: '@beatrix: Asleep, in my rooms over the office, with my door shut. I’m afraid that isn’t very interesting.' },
        locked: {
          label: 'Why lock our door?', if: 'ch>=2 !finale', nouns: 'lock, locked, door, curfew, guest rooms, note',
          rules: [
            { if: 'beatrix_truth', say: '@beatrix: I’ve told you. I promised Ansel. I didn’t ask who he was meeting. I should have.' },
            { if: 'caught:beatrix_lock|clue:promise', do: 'set:beatrix_truth clue:beatrix_lock', say: '@beatrix: …No. Not for the Hush. Ansel asked me — in passing, over tea — to keep you in for the night, so that he could talk to someone before he talked to you. “It’s only fair she hears it first,” he said. I promised. I didn’t ask who. I’ve been asking myself ever since.' },
            { lie: 'beatrix_lock', tell: 'As she says it, Beatrix’s thumb finds the knot medallion on her chain and rubs it — the way people touch something they’re about to break.', say: '@beatrix: The Hush comes in thick at night, and the stairs are dangerous. I always lock the guest rooms for visitors. An old Ambry custom.' }
          ]
        },
        hand: {
          label: 'What was in Ansel’s hand?', if: 'ch>=2 clue:corner !finale', nouns: 'hand, paper, corner, torn, page',
          rules: [
            { if: 'held:page_top|gone:page_top', say: '@beatrix: You have it now. Keep it safe. I never read it — I promised him I’d never read his Index, and I haven’t.' },
            { if: 'caught:beatrix_page|beatrix_truth', do: 'give:page_top clue:beatrix_page', say: '@beatrix: …I took it. When I got there, before anyone, his hand was holding half a page. I didn’t want the whole village reading his secrets over his body. I didn’t read it. I promised him once I never would.\nShe takes a folded half-page from her coat pocket and gives it to you.' },
            { lie: 'beatrix_page', tell: 'Beatrix’s hand goes, just for a moment, to her coat pocket, and stays there.', say: '@beatrix: Nothing. His hand was empty.' }
          ]
        },
        keeping: { label: 'The Keeping House', if: 'ch>=3', nouns: 'keeping house, house, keys, arrivals', say: '@beatrix: The Keeping House holds the firsts of Ambry, and the Book of Arrivals — everyone who ever came through the gate. It opens with two keys at once, and admits one person at a time, with another outside to witness. Don’t ask me who designed that. Someone with a very particular sense of humor.' },
        page61: { label: 'Page sixty-one', if: 'clue:page61', nouns: 'page, 61, sixty-one, wren', say: '@beatrix: Oh. Oh, Ansel. So that’s what it was. Not the map at all.' }
      },
      shows: {
        corner: [{ if: 'held:page_top|gone:page_top', say: '@beatrix: Yes. That’s where it was torn from.' }, { if: 'beatrix_truth|caught:beatrix_lock|caught:beatrix_page', do: 'give:page_top clue:beatrix_page', say: '@beatrix: …All right. Yes. I took it from his hand. Half a page. I didn’t read it — I promised him I never would.\nShe gives you the folded half-page from her pocket.' }, { say: '@beatrix: Paper tears, dear.' }],
        promise: { do: 'set:beatrix_truth clue:beatrix_lock', say: '@beatrix: You read my ledger. Of course you did; you’re reporters. Yes — I promised Ansel I’d keep you in, so he could talk to someone before he talked to you. I didn’t ask who. I wish to heaven I had.' },
        page_top: { say: '@beatrix: I never read it. Not a word.' },
        page61: { say: '@beatrix: Wren. Of course. Oh, Ida.' },
        '*': { say: '@beatrix: I’m not sure what that tells me, dear.' }
      },
      bye: { say: '@beatrix: Go on. I’ll be here, keeping things.' }
    },

    ansel: {
      name: 'Ansel', title: 'Keeper of Things Found in Secondhand Books', art: 'ansel', nouns: 'ansel, bookseller, old man',
      desc: 'A thin, elderly man with white tufts of hair, half-moon spectacles and a cardigan with a pencil in every pocket. He holds every book as if it might still have something to tell him.',
      loc: [{ if: 'ch=1', room: 'bookbarn' }],
      greet: [
        { if: 'dusk !books_given', do: 'set:books_given hand:A:almanac hand:B:weather_book set:night1 bothgo:guest_rooms', say: '@ansel: There you are — and the light’s going. Good. Listen: I have something for each of you. Read them tonight. Not before.\nHe gives one book to each of you — they are not the same book.\n@ansel: Tomorrow at noon I’ll show you both everything. Everything. It will change your story. It may change Ambry. But I owe someone a conversation first.\nThe Bookbarn door opens, and Beatrix sweeps in with a lantern. {@beatrix}“Reporters! The Hush is coming in. Bed, both of you.” She walks you back across the square — the fog is thick and white and cold — and up to the guest rooms, and wishes you goodnight. You hear the key turn in the lock{fx:lock}.' },
        { if: 'isB', once: 'ansel_whisper_b', do: 'note:ansel_whisper', say: '@ansel: Ah — the reporters. Come in, come in; mind the stacks, they’re older than you.\nHe glances at the door, then leans close to you and lowers his voice.\n@ansel: I’m glad you came. I’ve found something — about all of us. Not a word to Beatrix yet. Not yet.' },
        { if: 'isA', once: 'ansel_hello_a', say: '@ansel: Ah — the reporters. Come in, come in; mind the stacks, they’re older than you. Everything here was found in a book that someone gave away. Ask me about any of it.' },
        { say: '@ansel: Back again? Good. Ask away.' }
      ],
      topics: {
        found: { label: 'Things found in books', nouns: 'books, found things, keeper, things', do: PROFILE('ansel'), say: '@ansel: People hide things in books — letters, flowers, tickets, money, hair. Then they give the book away and forget. I keep what they forgot. Every one of them was somebody’s moment once.' },
        keepers: { label: 'The other keepers', nouns: 'keepers, people, villagers, history, histories', say: '@ansel: Every keeper came through the gate with one small thing and no memory to speak of. Ida with a glove, Margit with an earring, Jonas with a lamp still lit. I’ve been… cross-referencing. You’d be amazed what turns up in secondhand books.' },
        index: { label: 'What are you working on?', nouns: 'index, project, working, secret, ledger, scoop', say: '@ansel: An index. Of a kind. I’d rather not say until it’s finished — and until a certain person has heard it from me first. Come back at dusk, after you’ve met a few of us. Five, say.' },
        map: { label: 'The map vote', nouns: 'map, vote', say: '@ansel: I voted for. Ambry shouldn’t be a secret. Though I begin to think the map is the least of what’s about to change.' },
        piece: { label: 'Hester’s missing piece', if: 'asked:hester:piece !held:jigsaw_piece !solved:jigsaw', nouns: 'piece, jigsaw, hester, missing piece', do: 'give:jigsaw_piece', say: '@ansel: Hester’s piece? Ha — I found a jigsaw piece in a history of county roads last spring. It shows a signpost. I meant to give it to her and forgot. Here.' }
      },
      shows: { '*': { say: '@ansel: Interesting. Everything is, if you look twice.' } },
      bye: { say: '@ansel: Come back at dusk.' }
    },

    ida: {
      name: 'Ida', title: 'Keeper of Single Gloves', art: 'ida', suspect: true, nouns: 'ida, glove keeper',
      desc: 'A neat woman with a dark bob and a long gray wool coat buttoned to the chin. She has a soft, tired, careful face, and she never stops wearing gloves — today a black leather left glove and a gray wool right one.',
      loc: [FIN, { room: 'glove_shop' }],
      greet: [
        { if: 'confessed', say: '@ida: You don’t have to be gentle with me. I wasn’t gentle with him.' },
        { if: 'ch>=2', say: '@ida: Reporters. It’s a sad morning. Ansel was kind to Wren. Was there something you needed?' },
        { say: '@ida: Come in out of the cold. Every glove here is a stranger — none of them has a pair. Look as long as you like.' }
      ],
      topics: {
        gloves: { label: 'Single gloves', nouns: 'gloves, glove, keeper, ledger', say: '@ida: Every glove that’s dropped on a bus, left on a fence post, kicked under a café table — eventually, one morning, it arrives here. Always at first light, always alone. I pin it up and write it in the ledger: the date, the hour, what it is. Nobody comes back for them. Somebody should at least write them down.' },
        wren: { label: 'Wren', nouns: 'wren, girl, child', do: PROFILE('ida'), say: '@ida: Wren came the way gloves come — in the rain, by herself, with one red mitten. She was three. I found her asleep on the Weather Steps. I keep her mitten in my apron pocket. I keep… I look after her. Until she’s remembered. That’s the rule.' },
        margit: { label: 'Margit', nouns: 'margit, sister, earrings', say: '@ida: My sister. We came through the gate together, holding hands. We haven’t spoken in a year. She wants to know where we came from. I don’t. Some things are better unfound.' },
        map: { label: 'The map vote', nouns: 'map, vote', say: '@ida: I voted against. Ambry is safe because no one can find it. Once you’re on a map, people come looking.' },
        lastnight: {
          label: 'Where were you last night?', if: 'ch>=2 !finale', nouns: 'last night, night, where, alibi',
          rules: [
            { if: 'caught:ida_night|clue:margit_story', do: 'clue:ida_out', say: '@ida: …I went out. For a little while. I couldn’t sleep, and I walk when I can’t sleep. It rained. I came home. That’s all.' },
            { lie: 'ida_night', tell: 'Ida tugs at the cuff of her left glove — black leather, new, nothing like the gray wool of the right one, or the gray wool of her coat.', say: '@ida: Here, at home. I went to bed early. I always do.' }
          ]
        },
        ansel: { label: 'Ansel', if: 'ch>=2', nouns: 'ansel, death', say: '@ida: He brought Wren books about weather. Every week, a new one. He was the only person in Ambry who read to her besides me.' },
        newglove: {
          label: 'A glove that came in the night', if: 'ledger_read !finale', nouns: 'night glove, gray glove, half past twelve, new glove, ledger entry, grey glove',
          rules: [
            { if: 'clue:glove_match', say: '@ida: Please. Not here. Not where she might come in.' },
            { lie: 'ida_glove', tell: 'Ida’s eyes go to the glove wall — to one spot on it — and come back much too quickly.', say: '@ida: Gloves come with the morning. You must have misread my writing. It’s gone very untidy lately.' }
          ]
        },
        arrivals: { label: 'Your arrival', if: 'clue:arrivals', nouns: 'arrival, arrivals, book of arrivals, came, gate', say: '@ida: I was nine. Margit was seven. I don’t remember anything before the gate, and I decided, long ago, that I didn’t want to. Margit never forgave me for that.' },
        page61: { label: 'Page sixty-one', if: 'clue:page61 !confessed', nouns: 'page, 61, sixty-one, wren, parents', say: 'Ida goes very still. When she speaks, it’s barely a whisper.\n@ida: Where did you get that? …No. Don’t tell me. I know where.' }
      },
      shows: {
        wool_scrap: { say: '@ida: Wool is wool, dear. Half the village wears gray.' },
        grey_glove: { say: '@ida: That’s from my wall. Every glove on that wall arrived on its own.' },
        lantern_ida: { say: 'Ida looks at the lantern and doesn’t answer at all.' },
        page61: { say: 'Ida takes the page in both gloved hands and reads it twice, and her face crumples and smooths and crumples again.\n@ida: They’re still looking. Nine years. I thought — I thought only the forgotten came here.' },
        rain_card: { say: '@ida: Wren gave you her code? She must trust you. Be careful with that.' },
        '*': { say: '@ida: I’m sorry, I don’t know what that is.' }
      },
      bye: { say: '@ida: Mind the step.' }
    },

    margit: {
      name: 'Margit', title: 'Keeper of Single Earrings', art: 'margit', suspect: true, nouns: 'margit, earring keeper, sister',
      desc: 'Ida’s younger sister — the same face, sharper — with a long braid over one shoulder and a single silver drop earring in her left ear. She looks at you the way she looks at her earrings: carefully, from a distance.',
      loc: [FIN, { room: 'earring_shop' }],
      talk: { if: 'margit_open', no: 'Margit glances up from her velvet boards, then back down. She doesn’t speak to reporters. She barely speaks to anyone, these days.' },
      greet: [{ say: '@margit: You came back.' }],
      topics: {
        ida: { label: 'Ida', nouns: 'ida, sister', say: '@margit: We haven’t spoken in a year. Since the vote. I wanted to know where we came from. She said we came from the gate and that was enough. I said it wasn’t. And here we are — two shops, one house, two doors.' },
        lastnight: { label: 'Last night', nouns: 'last night, night, came home, ida last night', do: 'clue:margit_story', say: '@margit: She went out before the rain — I heard her door. She came back at twenty past twelve. Soaked. I looked out of my door, which I never do, and she was standing in the hall with one glove on, whistling that song she whistles to Wren — the way you whistle when you’re trying not to cry. I didn’t say anything. We don’t, anymore.' },
        attic: { label: 'The attic', nouns: 'attic, hatch, cord, trunk', say: '@margit: The attic is the only room we share. When we were girls we tied the two hatch cords together, so neither of us could go up without the other. This morning, at dawn, I heard her pulling hers — alone, for a long time, until something gave. If you want to see what she put up there, you’ll need someone on each cord — one in her shop, one in mine. I won’t stop you.' },
        earrings: { label: 'Single earrings', nouns: 'earrings, earring, keeper', say: '@margit: Every earring that slips off on a dance floor, or down a drain. They arrive at first light, like everything else. I don’t write them down. I just remember them.' }
      },
      shows: {
        arrivals: { do: 'set:margit_open', say: 'Margit reads it twice. Her hand goes to her single earring.\n@margit: “Holding hands.” I didn’t know that. I didn’t know she held my hand. She never told me that.\nShe looks up at you, properly, for the first time.\n@margit: Ask me what you came to ask.' },
        lantern_ida: { say: '@margit: She took that out with her last night. It came back wet.' },
        '*': [{ if: 'margit_open', say: '@margit: I don’t know about that.' }, { say: 'Margit doesn’t look up.' }]
      }
    },

    odile: {
      name: 'Odile', title: 'Keeper of the Map that Leaves Ambry Out', art: 'odile', suspect: true, nouns: 'odile, mapmaker, cartographer',
      desc: 'An angular woman with cropped hair, a jeweler’s loupe on a band around her forehead, and a compass rose on a chain. She speaks in precise, measured sentences, like someone used to drawing lines.',
      loc: [FIN, { room: 'map_room' }],
      greet: [{ say: '@odile: Reporters. Mind the light table; it’s the only one I have.' }],
      topics: {
        maps: { label: 'The blank space', nouns: 'maps, map, blank, blank space, keeper', say: '@odile: Every map of this county has a hole in it, and the hole is us. I keep the map that leaves Ambry out — I have a copy of every one. At the new moon I draw us in. Then I suppose I’ll keep something else.' },
        sheets: { label: 'What are you drawing?', if: '!sheets_given', nouns: 'drawing, sheets, film, survey, work', do: 'set:sheets_given hand:A:sheet_a hand:B:sheet_b', say: '@odile: My survey. Two sheets, drawn from two hilltops — the left half and the right. Each alone is nonsense. Here: one each. Lay them on the light table together — one of you to hold each, mind; they slip — and tell me if Ambry is where I think it is.' },
        vote: { label: 'The vote', nouns: 'vote, map vote, nine, eight', do: 'clue:vote', say: '@odile: Nine for, eight against. For: Beatrix, me, Ansel, Margit, Otto, Hester, Fitz, Lark, Tamsin. Against: Ida, Jonas, Maud, Pell, Clementine, Silas, Nell — and Bram, a day late. It’s on the slate in the council chamber, if you want to check my arithmetic.' },
        tower: { label: 'The dotted ring', if: 'overlay_done', nouns: 'ring, tower, dotted ring, hush', say: '@odile: The Hush is thinnest around the clock tower. That’s where the world almost remembers us. That’s where I’ll start the new map.' },
        lastnight: { label: 'Where were you last night?', if: 'ch>=2', nouns: 'last night, night, alibi', say: '@odile: Here, drawing, until two. I heard the bells at midnight. I put a pin in the tower on my map — I always mark where the Hush is thinnest — and went to bed. If you’re asking whether I went out: no. I don’t walk in the Hush. I can’t map it.' }
      },
      shows: { '*': { say: '@odile: Hm. It doesn’t appear on any map I own.' } }
    },

    wren: {
      name: 'Wren', title: 'Keeper of the Moment Before Rain', art: 'wren', nouns: 'wren, girl, child, kid',
      desc: 'A girl of about twelve in an enormous yellow raincoat with the hood up, though it isn’t raining. She has a stub of chalk in one hand and keeps the other palm up, as if to catch the first drop of anything.',
      loc: [FIN, { room: 'weather_steps' }],
      greet: [
        { if: 'confessed', say: '@wren: Is Ida going to be all right?' },
        { if: 'ch>=2', say: '@wren: Hello. Ansel’s dead. Everyone keeps saying it like I don’t know what it means. I know what it means.' },
        { say: '@wren: Shh. Don’t move. — No. False alarm. It’s not going to rain for hours. Hello. I keep the moment before rain. Nobody else bothers.' }
      ],
      topics: {
        rain: { label: 'The moment before rain', nouns: 'rain, moment, keeper, weather', say: '@wren: Right before it rains there’s a moment when everything goes quiet and waits. It’s the best moment there is and nobody notices it. I notice it. I write down every one, in my code, on the steps.' },
        signs: { label: 'How do you know when?', if: '!solved:rainsigns', nouns: 'signs, how, know, predict, when', do: 'puzzle:rainsigns', say: '@wren: Signs. There’s an order to them. First the birds, then the trees, then your nose, then your ears — then the moment. If you can put them in order, I’ll teach you my code.' },
        code: { label: 'Your code', if: 'solved:rainsigns', nouns: 'code, rain code, card, log, chalk', say: '@wren: I gave the card to whoever got the signs right. Don’t lose it. Don’t show Ida, she’ll say I’m being dramatic.' },
        ida: { label: 'Ida', nouns: 'ida, guardian, looks after', say: '@wren: Ida looks after me. She found me. She sings me the going-to-sleep song, even though I’m twelve, because I asked her to never stop.' },
        mitten: { label: 'Where did you come from?', nouns: 'mitten, came, from, before, arrive, red mitten', do: PROFILE('wren'), say: '@wren: Same as everyone. Through the rain. I had one red mitten. Ida keeps it. I don’t remember before. Ida says I’ll go home when I’m remembered, and nobody ever is, so.' },
        lastnight: {
          label: 'Where were you last night?', if: 'ch>=2 !finale', nouns: 'last night, night, rain, asleep',
          rules: [
            { if: 'caught:wren_night|clue:wren_lantern', do: 'clue:wren_lantern', say: '@wren: …I wasn’t asleep. It was going to rain, and you can’t catch the moment from bed. I was here on the steps. I saw a lantern go up the lane to the tower, just before the moment. I don’t know whose. I didn’t look. I don’t KNOW whose.' },
            { lie: 'wren_night', tell: 'Wren’s eyes go to the Two-Door House across the roofs, and then very quickly away. The chalk in her hand snaps.', say: '@wren: Asleep. In bed. I’m twelve.' }
          ]
        },
        log: { label: 'Last night’s rain', if: 'ch>=2', nouns: 'log, rain last night, when did it rain, chalk marks', say: '@wren: It’s on the steps. You’d need the code. The moment last night was a good one. One of the best.' },
        page61: { label: 'Page sixty-one', if: 'clue:page61', nouns: 'page, 61, parents, mother, father, family, home', say: '@wren: That’s — me? Somebody’s looking for me? Ida said I’d go home when I was remembered. Does this mean I — was I? Was I always?' }
      },
      shows: {
        lullaby: { do: 'clue:tune_ida', say: 'You whistle the tune Tamsin taught you. Wren stares at you.\n@wren: That’s my going-to-sleep song. That’s Ida’s song. Nobody else knows it. Where did you hear that?' },
        rain_card: { say: '@wren: Put it away! Somebody’ll see.' },
        page61: { say: 'Wren reads it, lips moving. Then she reads it again.\n@wren: Our Wren. They wrote OUR Wren.' },
        lantern_ida: { say: '@wren: That’s… lots of people have lanterns.' },
        '*': { say: '@wren: That’s not weather.' }
      }
    },

    jonas: {
      name: 'Jonas', title: 'the Lamplighter', art: 'jonas', suspect: true, nouns: 'jonas, lamplighter',
      desc: 'A tall man with a trim beard, a flat cap and a long dark lamplighter’s coat with a row of brass buttons. His hooked lamplighter’s pole is never far from his hand.',
      loc: [FIN, { if: 'ch=1', room: 'lamp_lane' }, { if: 'ch=2 !jonas_admits', room: 'tower_base' }, { if: 'ch>=2', room: 'lamp_shed' }],
      greet: [
        { if: 'ch=2 !jonas_admits', say: 'Jonas stands by the tower door with his cap in his hands.\n@jonas: I found him. At first light. Putting out the tower lamp. Door was open, and him at the bottom.' },
        { if: 'ch>=2', say: '@jonas: Reporters.' },
        { say: '@jonas: Mind the ladder. Every lamp on this lane, lit by hand, every night. Electric light is for people who don’t want to see the dark properly.' }
      ],
      topics: {
        lamps: { label: 'Lighting the lamps', if: 'ch=1', nouns: 'lamps, lighting, light, lane', say: '@jonas: There’s an order to it. Old wicking on this lane — light one, and its neighbors flicker on or off. You light them in a dance, or you’re here till dawn. Go on, try. Everyone thinks they can.' },
        map: { label: 'The map vote', nouns: 'map, vote', say: '@jonas: I voted against. Put us on a map and the world comes in — with its questions, and its electric lights, and its people who want everything explained. Some things in Ambry should stay lit by hand.' },
        found: { label: 'Finding Ansel', if: 'ch>=2', nouns: 'found, finding, body, morning, ansel', say: '@jonas: First light. I go round putting the lamps out, tower last. The little door was open. He was lying at the bottom of the stairs. I laid my coat over him and ran for the Mayor.' },
        lastnight: {
          label: 'Last night’s rounds', if: 'ch>=2 !finale', nouns: 'last night, night, rounds, lamp, tower lamp, alibi',
          rules: [
            { if: 'jonas_admits', say: '@jonas: I’ve told you. Twenty past eleven, words with Ansel, out before the rain. Ten to twelve, lamp out, relit from the street — a lantern on the stairs. I should have gone in.' },
            { if: 'caught:jonas_night', then: { do: 'set:jonas_admits clue:jonas_story', say: '@jonas: …All right. I went in. Twenty past eleven. Ansel was up in the clock room already. We had words — about the map; I said things I’d give a lot to unsay. My coat caught on the latch going out; I heard something go. I was home before the rain — my coat was dry, ask Bram, he was snoring. Then at ten to twelve I came back past and the tower lamp was out. I relit it from the street with my pole. There was a light on the stairs. A lantern, going up. I didn’t go in. I should have gone in.' } },
            { lie: 'jonas_night', tell: 'Jonas’s hand goes to the front of his coat, to the gap where a brass button should be, and covers it.', say: '@jonas: Lit the tower lamp at eleven, same as always, with the pole, from the street. Never went in. Went home.' }
          ]
        },
        windkey: { label: 'Bram’s winding key', if: 'ch>=2 asked:bram:stopped !held:windkey !wound', nouns: 'winding key, key, bram, clock key, windkey', do: 'give:windkey', say: '@jonas: Bram’s key? I borrowed it for the bridge lamp — same square shank, and mine’s worn round. Meant to take it back yesterday. Here. Tell him I’m sorry. Tell him… tell him I’m sorry about a lot of things.' },
        oil: { label: 'Lamp oil', if: 'ch>=2', nouns: 'oil, oil can, rust', say: '@jonas: Oil can’s on the bench in the shed. Help yourself. Nothing in Ambry rusts that a lamplighter can’t loosen.' }
      },
      shows: {
        jonas_button: [{ if: 'jonas_admits', say: '@jonas: Yes. Mine. I told you.' }, { do: 'set:jonas_admits clue:jonas_story', say: 'Jonas looks at the button for a long moment.\n@jonas: …That’s mine. All right. I went in. Twenty past eleven. Ansel was up in the clock room. We had words, about the map. My coat caught on the latch going out. I was home before the rain — dry as a bone. But at ten to twelve I came back past, and the tower lamp was out. I relit it from the street. There was a light on the stairs — a lantern, going up. I didn’t go in. I should have gone in.' }],
        '*': { say: '@jonas: Can’t help you with that.' }
      }
    },

    bram: {
      name: 'Bram', title: 'Keeper of the Clock that Runs One Day Behind', art: 'bram', suspect: true, nouns: 'bram, clockmaker, clock keeper',
      desc: 'A round man with an enormous mustache, a waistcoat with a watch chain, and his sleeves rolled up. He seems to be living slightly in a different day from everybody else, and to find this perfectly comfortable.',
      loc: [FIN, { room: 'clock_room' }],
      greet: [
        { if: 'ch>=2 !wound', say: '@bram: Ah! The reporters. You arrived yesterday — or tomorrow — no, yesterday. Today. Something’s happened, hasn’t it. I’ll know all about it tomorrow.' },
        { say: '@bram: Ah! The reporters. Welcome, welcome. You arrived yesterday — well, today, for you. For me, you’ll arrive tomorrow. Tea?' }
      ],
      topics: {
        clock: { label: 'The clock', nouns: 'clock, behind, one day, keeper', say: '@bram: Exactly one day behind, to the second. I keep it that way. Somebody has to keep yesterday — everybody leaves it behind so quickly. I live by it, mostly. It saves a great deal of worry. By the time anything happens to me, it’s already happened.' },
        case: { label: 'The pendulum case', nouns: 'case, pendulum, cupboard, door, inside', do: PROFILE('bram'), say: '@bram: Ah. Step into the case while the clock runs, and you see this room as it was one day ago — at whatever time the hands say. One person in the case; it only fits one. Someone else on the lever outside to set the hands. You can’t reach them from inside. Very badly designed. I love it.' },
        stopped: { label: 'Why did the clock stop?', if: 'ch>=2 !wound', nouns: 'stopped, stop, five past twelve, winding, key, wind', say: '@bram: Five past twelve. Clocks stop when they see something they’d rather not. And somebody has walked off with my winding key — the square one with the rag on the handle. Jonas borrows it for his lamps. Ask Jonas.' },
        lastnight: { label: 'What did you hear last night?', if: 'ch>=2', nouns: 'last night, night, voices, heard, alibi', say: '@bram: Last night? You mean the night I haven’t had yet. I was asleep on my cot. I heard voices, I’ll grant you — but voices in my tower at night are always tomorrow’s voices, so I didn’t listen. Arguing at twenty past eleven: that was Jonas, he always argues at me in my sleep. Later, softer ones. A woman’s. Then the bells, and the clock stopped, and I slept like a stone.' },
        hour: { label: 'Seeing yesterday', if: 'wound', nouns: 'yesterday, hour behind, past, see, last night', say: '@bram: It’s running. Go on, then. One in the case, one on the lever. Set the hands to the minutes that matter — you’ll have to work out which. Yesterday is very long if you try to watch all of it.' }
      },
      shows: { windkey: { say: '@bram: My key! Use it, use it. The socket by the face.' }, '*': { say: '@bram: I’ll understand that tomorrow, I expect.' } }
    },

    maud: {
      name: 'Maud', title: 'Keeper of Almost-Remembering', art: 'maud', suspect: true, nouns: 'maud, tea lady',
      desc: 'A tiny old woman with a cloud of white curls and a knitted shawl, who often looks just past your shoulder, as if the word she wants is standing there.',
      loc: [FIN, { room: 'tea_room' }],
      greet: [{ say: '@maud: Sit, sit. You have the look of someone with something on the tip of their tongue. Tea?' }],
      topics: {
        tea: { label: 'Tea for the tip of your tongue', nouns: 'tea, tongue, keeper, almost', do: PROFILE('maud'), say: '@maud: I keep the feeling of almost remembering. That moment when the name is right there — and gone. Everyone has a hundred a day, and throws them away. I make tea from them. Drink a cup; it won’t give you the word, but it lets you stand next to it for a while.' },
        ansel: { label: 'Ansel', if: 'ch>=2', nouns: 'ansel, spectacles, glasses', rules: [{ if: 'held:spectacles|gone:spectacles', say: '@maud: Poor man. He always forgot something here.' }, { do: 'give:spectacles clue:spectacles', say: '@maud: He was here yesterday afternoon, with a ledger, writing and writing. Kept muttering “sixty-one, sixty-one.” He left his spectacles. He always forgot something. Take them — he’d want them with his books.' }] },
        lastnight: { label: 'Where were you last night?', if: 'ch>=2', nouns: 'last night, night, alibi', say: '@maud: Here, asleep in my chair, dear. I dreamed I almost remembered my mother’s name. That’s a good night, for me.' },
        remember: { label: 'What do you almost remember?', nouns: 'remember, memory, almost', say: '@maud: Oh — a kitchen. A yellow clock. Someone calling a name that was almost mine. It’s always almost. I’ve made my peace with almost.' }
      },
      shows: { spectacles: { say: '@maud: His. He’d read the label on a teabag if you let him.' }, '*': { say: '@maud: It’s on the tip of my tongue… no. Gone.' } }
    },

    pell: {
      name: 'Pell', title: 'Keeper of Keys Without Locks', art: 'pell', suspect: true, nouns: 'pell, key keeper',
      desc: 'A wiry man in a flat cap with a ring of keys on a cord around his neck that clinks softly whenever he moves, which is constantly.',
      loc: [FIN, { room: 'key_hall' }],
      greet: [{ say: '@pell: Mind your feet; I drop keys. Everyone does. That’s rather the point.' }],
      topics: {
        keys: { label: 'Keys without locks', nouns: 'keys, keeper, locks', say: '@pell: Every key whose lock is gone: the house sold, the car scrapped, the diary burned. The keys don’t know. They still think they open something. I keep them so they’re not alone.' },
        found: { label: 'The key that found its lock', nouns: 'found, glass case, velvet, found its lock', say: '@pell: One day, forty years ago, a key in my collection turned out to fit something after all — the right-hand door of the Keeping House. The only key in Ambry that ever found its lock. I keep it under glass. It’s very proud.' },
        box: { label: 'The puzzle box', nouns: 'box, puzzle box, puzzle', do: 'puzzle:pellbox', say: '@pell: My visitors’ box. Slide the blocks till the brass key gets out, and it opens. Most people give up. Most people are wrong to.' },
        lent: { label: 'The empty hook', if: 'ch>=2', nouns: 'hook, lent, empty hook, tower key, tower', say: '@pell: “Lent — A.” Ansel borrowed the little key to the tower door the day before yesterday, to see the stars from the belfry, he said. Swore he’d bring it back. When I went past at dawn, that little door was standing open.' }
      },
      gives: {
        tower_key: { do: 'take:tower_key give:pell_key', say: '@pell: My tower key. So he had it with him. Thank you.\nHe hangs it on its hook. Then he goes to the glass case over the fireplace, opens it, and takes out the old key on its velvet.\n@pell: You’ll want this, then. The Keeping House. The right-hand door. Bring it back proud.' }
      },
      shows: {
        tower_key: { do: 'take:tower_key give:pell_key', say: '@pell: My tower key — he had it with him, then. I’ll take that back, thank you.\nHe hangs it on its hook, then opens the glass case and takes out the old key from its velvet.\n@pell: And you’ll want this. The Keeping House — right-hand door. Bring it back proud.' },
        '*': { say: '@pell: Does it open anything? No? Then it’s not mine.' }
      }
    },

    clementine: {
      name: 'Clementine', title: 'Keeper of Coins from Wishing Wells', art: 'clementine', suspect: false, nouns: 'clementine, coin keeper, well keeper',
      desc: 'A round, rosy woman in a headscarf and apron, with a coin on a chain at her throat. She talks to the well as if it were a slightly deaf old friend.',
      loc: [FIN, { room: 'square' }],
      greet: [{ say: '@clementine: Hello, my loves. Don’t throw anything in — I’ve enough to count already.' }],
      topics: {
        wishes: { label: 'Wishes', nouns: 'wishes, coins, keeper, well', say: '@clementine: Every coin that’s ever been thrown into a wishing well, anywhere, for anything — eventually it comes here. I hear the wish as it lands. Never who. Only what. I write the wishes on the jars. I think somebody should know what everyone was hoping for.' },
        help: { label: 'Can we help?', if: '!profile:clementine', nouns: 'help, bucket, winch, crank', say: '@clementine: Bless you. The winch is a two-person job: one to turn the crank, one to catch the bucket on the other side before it swings. Go on — both of you at once.' },
        lastnight: { label: 'Any wishes last night?', if: 'ch>=2', nouns: 'last night, night, wish, wishes last night, coin', do: 'clue:wish', say: '@clementine: One. At ten past twelve, just after the bells. A coin came down hard — I heard it hit — and the wish was: LET HER STAY. Just that. I don’t know who. I never know who. It’s on the jar downstairs; go and look, the cellar’s open.' }
      },
      shows: { '*': { say: '@clementine: Not a coin, love. Can’t help.' } }
    },

    otto: {
      name: 'Otto', title: 'Keeper of Balloons That Were Let Go', art: 'otto', suspect: false, nouns: 'otto, balloon keeper, balloonist',
      desc: 'A tall man with aviator goggles pushed up on his forehead and a long scarf, who looks up whenever there’s a pause in conversation, out of habit.',
      loc: [FIN, { room: 'balloon_loft' }],
      greet: [{ say: '@otto: Visitors! Up here! Mind your heads — the balloons bruise.' }],
      topics: {
        balloons: { label: 'Balloons', nouns: 'balloons, keeper, let go', say: '@otto: Every balloon ever let go — on purpose, by accident, at a birthday, at a funeral — comes down here eventually. I keep them until they’re all the way soft. Then I let them go again, properly. Somebody should see them off.' },
        telescope: { label: 'The telescope', if: '!profile:otto', nouns: 'telescope, see, watch', say: '@otto: From here I can find anyone in Ambry who’s out of doors. Want proof? Send your friend outside somewhere — anywhere — and have them wave. Then use the telescope and find them.' },
        lastnight: { label: 'What did you see last night?', if: 'ch>=2', nouns: 'last night, night, saw, lantern, lanterns', do: 'clue:otto_lanterns', say: '@otto: I always watch before rain; that’s when balloons come down. About twenty to twelve, a lantern came out of the west side of the square — from the Two-Door House, I’d say — and went up the lane to the tower. Then the rain came and I lost it. At a quarter past twelve, a lantern was going along the millrace, toward the weir, and then back toward the square, fast. Same lantern? I couldn’t swear. Lanterns all look alike from up here.' }
      },
      shows: { balloon_note: { do: 'set:ellie', say: '@otto: Ellie, age eight. Oh, I remember that one — it came down on the bridge in a gale. Would you write back to her? When you’re home? Someone ought to. Tell her it came down safe.' }, '*': { say: '@otto: Doesn’t float, does it? Not my department.' } }
    },

    hester: {
      name: 'Hester', title: 'Keeper of Missing Jigsaw Pieces', art: 'hester', suspect: false, nouns: 'hester, jigsaw keeper, puzzle keeper',
      desc: 'A brisk woman with her hair in a bun skewered by a pencil, and a jigsaw piece pinned to her cardigan like a brooch.',
      loc: [FIN, { room: 'parlor' }],
      greet: [{ say: '@hester: Come in. Don’t lean on anything. Every table in here is a puzzle with one piece missing, and I know which piece, and where it went, and I am patient.' }],
      topics: {
        puzzles: { label: 'Missing pieces', nouns: 'puzzles, pieces, keeper, jigsaw', say: '@hester: Every jigsaw piece that ever went under a sofa or into a vacuum cleaner — it comes here. I keep the puzzles they’re missing from, so they have somewhere to come home to.' },
        piece: { label: 'The village picture', nouns: 'village, picture, old picture, piece, missing piece, signpost', do: PROFILE('hester'), say: '@hester: That one’s the oldest — Ambry, two hundred years ago, before the Hush. One piece is missing: the signpost on the road outside the gate. I’ve always wanted to know what it said. Ansel swore he’d seen it in a book once. Ask him. And try the puzzle if you like.' }
      },
      shows: { jigsaw_piece: { say: '@hester: Oh! Oh, that’s it — the signpost. Go on, put it in. You found it, you finish it.' }, '*': { say: '@hester: That isn’t a jigsaw piece.' } }
    },

    silas: {
      name: 'Silas', title: 'Keeper of Messages in Bottles', art: 'silas', suspect: true, nouns: 'silas, bottle keeper, fisherman',
      desc: 'A weathered man in a cable-knit sweater and a knit cap, with a beard like sea foam and hands that are very careful with glass.',
      loc: [FIN, { room: 'weir' }],
      greet: [{ say: '@silas: Afternoon. Watch the bottles — some of them are older than the village.' }],
      topics: {
        bottles: { label: 'Messages in bottles', nouns: 'bottles, messages, keeper', say: '@silas: Every message ever put in a bottle comes down this river, sooner or later. The weir catches them all. I read them. Somebody has to, or what was the point of writing?' },
        rule: { label: 'Your rule', nouns: 'rule, opening, two hands, open', say: '@silas: A bottle is opened by two hands that didn’t send it. Never alone. Somebody threw that message out hoping for SOMEONE, not someone in particular — so it ought to be heard by more than one. Want to try? There’s a fresh one in the clamp.' },
        lastnight: { label: 'Did anything come down last night?', if: 'ch>=2', nouns: 'last night, night, bottle, jammed, weir', say: '@silas: Something came down the millrace after midnight and jammed sideways in the bars. Green bottle — I saw the glint at dawn. Too deep and too fast to reach until the race is shut, and the sluice wheel’s rusted solid. Jonas has oil, if he’s speaking to anyone.' },
        page: { label: 'The bottle’s page', if: 'held:page_bottom|clue:page_bottom', nouns: 'page, message, bottle page', say: '@silas: A page from a ledger, sent off down the river at midnight. Somebody wanted that gone from Ambry. Things that leave Ambry on the water are forgotten for good — that’s what they say. Somebody was counting on it.' }
      },
      shows: { bottle: { say: '@silas: That’s the one from the bars. Into the clamp with it, and two hands on the cork.' }, '*': { say: '@silas: That’s never been in a river.' } }
    },

    nell: {
      name: 'Nell', title: 'Keeper of Spare Buttons', art: 'nell', suspect: true, nouns: 'nell, button keeper',
      desc: 'A small woman with a tape measure round her neck, a pincushion on her wrist and buttons sewn all along her collar — no two alike.',
      loc: [FIN, { room: 'button_shop' }],
      greet: [{ say: '@nell: Let me look at you. Coat: fine. Cuffs: fine. Second button down: loose. Sit; I’ll fix it while you talk.' }],
      topics: {
        buttons: { label: 'Spare buttons', nouns: 'buttons, spare, keeper', say: '@nell: Every spare button that comes on a little card with a new coat — the ones everyone puts in a drawer and never uses. They come to me. And the ones that fall off and roll away. Every button belongs to something. My test: give each spare button back to its coat. Try the rail.' },
        test: { label: 'Your test', if: '!solved:buttons', nouns: 'test, coats, rail, match', do: 'puzzle:buttons', say: '@nell: Six coats, six buttons. Go on.' },
        thread: { label: 'Reading a button', if: 'solved:buttons', nouns: 'thread, read, reading, identify', say: '@nell: Thread tells you more than the button does. Waxed black thread — that’s a lamplighter, or someone who works with oil. Gray wool thread — that’s Ida, she sews her own coat with it. Horn toggles on fishing line — Silas. Don’t ever let anyone tell you a button is just a button.' }
      },
      shows: {
        jonas_button: { do: 'clue:button_id', say: '@nell: Brass, a stamped flame, waxed black thread through the shank. That’s Jonas — third button down on his lamplighter’s coat. Torn off, not cut. He’ll want it back; he’s particular.' },
        wool_scrap: { say: '@nell: Gray wool, fine knit, good quality. Glove wool, not coat wool — look how tight the stitch is. Ida has a wall full of it.' },
        '*': { say: '@nell: Not a button.' }
      }
    },

    fitz: {
      name: 'Fitz', title: 'Keeper of Hats Lost to the Wind', art: 'fitz', suspect: false, nouns: 'fitz, hat keeper',
      desc: 'A young man with wind-wild hair, a scarf streaming sideways, and — the only person in Ambry, as far as you can tell — no hat at all.',
      loc: [FIN, { room: 'windy_hill' }],
      greet: [{ say: '@fitz: Hold onto your — oh, you aren’t wearing one. Sensible.' }],
      topics: {
        hats: { label: 'Hats lost to the wind', nouns: 'hats, keeper, wind', say: '@fitz: Every hat the wind ever took — off a bridge, off a ferry, off a bride — the wind brings here eventually. I peg them out and air them. No, I don’t wear one. It would feel like taking sides.' },
        line: { label: 'Can we help?', if: '!profile:fitz', nouns: 'help, line, posts, wind', say: '@fitz: The wind’s up and the posts are walking. If you each hold a post — east and west, both at once — I can re-peg the line before it all blows to the next county.' },
        hat: { label: 'Any hats this morning?', if: 'ch>=2', nouns: 'hat, morning, ansel hat, new hat', rules: [{ if: 'held:ansel_hat|gone:ansel_hat', say: '@fitz: You have it. Look after it.' }, { do: 'give:ansel_hat', say: '@fitz: One. On my line at dawn. A brown felt, wide band — Ansel’s. The wind was from the tower after midnight; I’d say it blew off the belfry. I don’t keep hats that belong to someone. You take it. Put it with him.' }] }
      },
      shows: { ansel_hat: { say: '@fitz: Blew in from the tower side. I’d swear to it.' }, '*': { say: '@fitz: Can’t wear it, can’t peg it.' } }
    },

    lark: {
      name: 'Lark', title: 'Keeper of Names Carved into Trees', art: 'lark', suspect: false, nouns: 'lark, carver, name keeper',
      desc: 'A young person with tousled hair and a leaf caught in it, a carving chisel tucked into their collar, and soft bark-dust on their sleeves.',
      loc: [FIN, { room: 'orchard' }],
      greet: [{ say: '@lark: Hello. Careful where you lean — that tree has “TOM 4 ANNA” on it and Tom has never been seen again.' }],
      topics: {
        names: { label: 'Carved names', nouns: 'names, carvings, keeper, trees', say: '@lark: Every name anyone ever carved in a tree — “I was here,” “J + R,” a child measuring how tall — I keep them. The trees here grow the names in. I read them all every morning so none of them feels skipped.' },
        oldest: { label: 'The oldest name', if: '!solved:lark', nouns: 'oldest, oldest name, first name', do: 'puzzle:lark', say: '@lark: The oldest carving in the orchard is on the first apple tree. Two hundred years of bark has stretched the letters out of order. I know what it says. Do you?' },
        ansel: { label: 'Ansel', if: 'ch>=2', nouns: 'ansel, ladder, oak, high', say: '@lark: He came to the Old Oak last week with a ladder from the Bookbarn. I asked what he was carving. He said he wasn’t carving anything — he was keeping a promise to himself, high up, where the names grow.' },
        wren: { label: 'Wren’s name', if: 'ch>=2', nouns: 'wren, ida, wren name, carved twice', say: '@lark: Ida carved hers and Wren’s together on the sunny side of the Old Oak, the summer Wren turned nine — and the number nine beside it. Wren carved her own on the shady side the same day, by herself, with a kitchen knife. Ida was furious. It’s the only name carved twice on the whole tree.' }
      },
      shows: { slip: { say: '@lark: “Where the names grow.” That’s the Old Oak — it’s what everyone calls it. Sunny side, south; shady side, north.' }, '*': { say: '@lark: There’s no name on that.' } }
    },

    tamsin: {
      name: 'Tamsin', title: 'Keeper of Tunes Whistled Once and Forgotten', art: 'tamsin', suspect: false, nouns: 'tamsin, tune keeper, whistler',
      desc: 'A young woman with her hair tied back in a ribbon, who whistles under her breath between sentences — never the same tune twice.',
      loc: [FIN, { room: 'bandstand' }],
      greet: [{ say: '@tamsin: Shh — oh, it’s gone. Never mind. Hello! That was a tune someone whistled once in 1932, waiting for a bus.' }],
      topics: {
        tunes: { label: 'Tunes whistled once', nouns: 'tunes, whistling, keeper, music', do: PROFILE('tamsin'), say: '@tamsin: Everyone whistles a tune now and then that they made up on the spot and never whistle again. They float off. I catch them. Listen — I’ll whistle one, and you play it back on the chimes. Go on.' },
        lastnight: { label: 'Did you catch anything last night?', if: 'ch>=2', nouns: 'last night, night, tune, whistle, whistled', say: '@tamsin: One. Just before the bells — someone near the tower whistled a little rocking tune, very softly, the way you whistle to keep your nerve. I caught it. I can whistle it for you — play it back on the chimes and you’ll have it too.' }
      },
      shows: { '*': { say: '@tamsin: Hum it to me, maybe?' } }
    }
  };

  // People who can talk back with an action instead of words.
  // Character cards on the case board: only what you'd know from meeting them.
  var ABOUT = {
    beatrix: { age: 'about 70', role: 'Mayor of Ambry; Keeper of Promises Made in Passing' },
    ansel: { age: 'late seventies', role: 'Keeper of Things Found in Secondhand Books, at the Bookbarn' },
    ida: { age: 'about 40', role: 'Keeper of Single Gloves, at the glove shop' },
    margit: { age: 'mid-thirties', role: 'Keeper of Single Earrings; Ida’s younger sister' },
    odile: { age: 'about 50', role: 'Ambry’s mapmaker; Keeper of the Map that Leaves Ambry Out' },
    wren: { age: 'twelve', role: 'Keeper of the Moment Before Rain, on the Weather Steps' },
    jonas: { age: 'about 45', role: 'The lamplighter' },
    bram: { age: 'about 60', role: 'Keeper of the Clock that Runs One Day Behind' },
    maud: { age: 'about 80', role: 'Keeper of Almost-Remembering; keeps the tea room' },
    pell: { age: 'about 65', role: 'Keeper of Keys Without Locks, at the Key Hall' },
    clementine: { age: 'about 55', role: 'Keeper of Coins from Wishing Wells, at the well in the square' },
    otto: { age: 'about 50', role: 'Keeper of Balloons That Were Let Go, in the balloon loft' },
    hester: { age: 'about 50', role: 'Keeper of Missing Jigsaw Pieces' },
    silas: { age: 'about 70', role: 'Keeper of Messages in Bottles, at the weir' },
    nell: { age: 'about 60', role: 'Keeper of Spare Buttons; mends coats while you talk' },
    fitz: { age: 'about 25', role: 'Keeper of Hats Lost to the Wind, on Windy Hill' },
    lark: { age: 'about 20', role: 'Keeper of Names Carved into Trees, in the orchard' },
    tamsin: { age: 'about 25', role: 'Keeper of Tunes Whistled Once and Forgotten, at the bandstand' }
  };
  Object.keys(ABOUT).forEach(function (id) { if (S.npcs[id]) S.npcs[id].about = ABOUT[id]; });

  S.npcs.wren.verbs = {
    play: [{ if: 'clue:lullaby', then: S.npcs.wren.shows.lullaby }, { say: 'Wren tilts her head. “That’s not a song I know. Tamsin knows every song. Ask her.”' }]
  };
  S.npcs.tamsin.verbs = { play: { say: '@tamsin: Lovely. Never whistle it again — that’s the rule.' } };

  // ================================================================ CHAPTER OPENINGS
  S.chapters[1].intro = 'Morning. Sunlight through a round window, the smell of bread from somewhere below, and a note pushed under the door in big, confident handwriting: “Welcome to Ambry! Come down to my office the moment you are dressed. — B.”';
  S.chapters[2].intro = 'Someone is knocking on the door — hard, then harder. The key turns. It’s Beatrix, still in her coat, her face gray.\n@beatrix: I’m sorry. I’m so sorry to wake you like this. It’s Ansel. Jonas found him at first light — at the foot of the clock tower stairs. He’s dead.\nShe leaves the door open behind her. Out over the square, the clock tower has stopped at five past twelve.';
  S.chapters[3].intro = 'They carry Ansel to the Bookbarn and lay him among his books. Noon comes and goes; he was meant to tell you everything at noon.\n\nBeatrix sends word with Wren: Ansel’s ledger is missing, and the other half of everything he knew is in the Book of Arrivals, locked in the Keeping House. “By the Law of Two Witnesses,” her note says, “I am opening it to you — if the two of you can find both keys.”';
  S.chapters[4].intro = 'Somewhere inside the clock tower, something huge and patient has started again. Across Ambry, people stop in the street and look up: the clock is running — one day behind.\n\nOne of you in the pendulum case. One of you at the lever. Yesterday is waiting.';
  S.chapters[5].intro = 'Night falls on Ambry for the second time since you came. Lanterns go on in the windows one by one. You have a slip of paper in Ansel’s handwriting, and the feeling that the story is nearly finished telling itself.';
  S.chapters[6].intro = '';

  // ================================================================ NOTES (things one reporter knows)
  S.notes = {
    ansel_a: { title: 'Ansel’s note (in the almanac)', text: '“Reporter — if anything should happen before noon, the clock knows. Bram’s clock runs a day behind, and it remembers what the tower saw. Ask him about the case. Look at the minutes that matter. — A.”' },
    ansel_b: { title: 'Ansel’s note (in the weather book)', text: '“Reporter — page 61 of this little book held a newspaper clipping for nine years. I have it now, in my Index. It is the most important thing I have ever found in a book, and it is not mine. If something happens, ring both bells — but only when you know whose page it is. — A.”' },
    ansel_whisper: { title: 'What Ansel whispered', text: 'Ansel leaned close so only you could hear: “I’ve found something — about all of us. Not a word to Beatrix yet. Not yet.”' },
    tea_a: { title: 'Maud’s tea (an almost-memory)', text: 'For a moment, standing next to a memory that isn’t yours: a road over a moor in thick fog. A fence post. On top of it, one small red mitten, put there by someone, so whoever lost it would see it if they came back.' },
    tea_b: { title: 'Maud’s tea (an almost-memory)', text: 'For a moment, standing next to a memory that isn’t yours: a newspaper on a kitchen table, folded to a tiny notice in the back pages. Two words in capitals at the start of it — OUR something — and the rest just out of reach.' }
  };

  // ================================================================ PUZZLES
  var RINGS = ['☾', '★', '☀', '☘', '♥', '✿'];
  var ARRIVAL_WORDS = ['GLOVE', 'KEY', 'COIN', 'BALLOON', 'HAT', 'BUTTON', 'BOTTLE', 'BELL'];
  var CHIMES = [{ id: 'c', label: 'C', note: 'C5' }, { id: 'd', label: 'D', note: 'D5' }, { id: 'e', label: 'E', note: 'E5' }, { id: 'g', label: 'G', note: 'G5' }, { id: 'a', label: 'A', note: 'A5' }];
  var VILLAGE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="0" y="0" width="300" height="300" fill="currentColor" fill-opacity=".04" stroke="none"/>' +
    '<circle cx="250" cy="42" r="16" fill="#f0cd4b" fill-opacity=".55" stroke-opacity=".6"/>' +
    '<path d="M30 52c8-10 22-10 28 0 8-6 20-2 20 8H26c-4-4 0-10 4-8z" fill="currentColor" fill-opacity=".06"/>' +
    '<path d="M0 128c40-26 80-30 120-14s90 6 120-16 50-10 60-6" stroke-opacity=".55"/>' +
    '<path d="M0 150c50-14 90-8 140 4s110 0 160-14" stroke-opacity=".35"/>' +
    '<rect x="176" y="48" width="30" height="96" fill="currentColor" fill-opacity=".08"/><path d="M172 50l19-24 19 24"/>' +
    '<circle cx="191" cy="70" r="10" fill="#fff" fill-opacity=".5"/><path d="M191 70v-6M191 70l4 3"/>' +
    '<path d="M150 94h22v50h-22zM146 96l15-14 15 14"/><path d="M156 112h10v10h-10z"/>' +
    '<path d="M212 104h30v40h-30zM208 106l19-16 19 16"/><path d="M220 124h8v20h-8z"/>' +
    '<path d="M246 112h34v32h-34zM242 114l21-14 21 14"/><path d="M256 122h8v8h-8z"/>' +
    '<path d="M110 104h34v40h-34zM106 106l21-16 21 16"/><path d="M118 116h8v8h-8zM130 116h8v8h-8z"/>' +
    '<path d="M64 112h36v32H64zM60 114l22-16 22 16"/><path d="M78 126h8v18h-8z"/>' +
    '<path d="M22 118h32v26H22zM18 120l20-14 20 14"/>' +
    '<path d="M0 144h300" stroke-opacity=".5"/>' +
    '<path d="M300 176c-60 6-90 30-120 56s-40 50-50 68" stroke="#5a85e3" stroke-opacity=".7"/><path d="M300 190c-50 8-84 34-110 60s-36 38-42 50" stroke="#5a85e3" stroke-opacity=".45"/>' +
    '<path d="M98 160v34M120 160v34" stroke-width="5" stroke-opacity=".7"/><path d="M100 168h18M100 176h18" stroke-opacity=".5"/>' +
    '<path d="M104 196L60 300M114 196l26 104" stroke-opacity=".55"/>' +
    '<path d="M150 214c-6-14 6-24 14-16 10-10 22 2 14 12" fill="#5db562" fill-opacity=".25"/><path d="M164 210v20"/>' +
    '<path d="M236 236c-6-14 6-24 14-16 10-10 22 2 14 12" fill="#5db562" fill-opacity=".25"/><path d="M250 232v20"/>' +
    '<path d="M24 198c-6-14 6-24 14-16 10-10 22 2 14 12" fill="#5db562" fill-opacity=".25"/><path d="M38 194v18"/>' +
    '<path d="M46 292v-62" stroke-width="3"/><path d="M14 232h66l10 10-10 10H14z" fill="#f6e3b8" fill-opacity=".7"/>' +
    '<text x="48" y="246" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" stroke="none" font-family="sans-serif">AMBRY 1 MILE</text>' +
    '<path d="M18 276c10-4 20-4 30 0s20 4 30 0" stroke-opacity=".4"/>' +
    '</svg>';

  S.puzzles = {
    milestone: {
      title: 'The milestone',
      spec: { kind: 'dials', title: 'The milestone that says nothing', prompt: 'Four stone rings, each carved with the same six signs. A line on the face marks where they’re read, top ring to bottom.', wheels: [RINGS, RINGS, RINGS, RINGS], answer: ['☾', '✿', '★', '♥'] },
      hints: ['The milestone answers to the signs pressed into the river letter’s wax seal. The other reporter has it.', 'Ask your partner to read you the four signs on the river letter’s seal, in order from the top.', 'Top to bottom: moon, flower, star, heart.'],
      solve: { say: 'The last ring grinds into place. For a moment nothing happens — then letters rise out of the blank stone face as if they had always been there: AMBRY ↑. North, the fog draws back from a path between birches.', do: 'bsfx:gate' }
    },
    birches: {
      title: 'The birch wood',
      spec: {
        kind: 'order', title: 'The birch wood', prompt: 'Five birches stand out from the rest. Put them in the order you’ll walk to them.',
        score: false,
        items: [{ id: 'eye', label: 'The tree with a knot like an eye' }, { id: 'split', label: 'The tree the lightning split' }, { id: 'ribbon', label: 'The tree wearing a blue ribbon' }, { id: 'young', label: 'The youngest tree', sub: 'no thicker than your wrist' }, { id: 'whisper', label: 'The whispering tree', sub: 'it leans close' }],
        answer: ['eye', 'split', 'ribbon', 'young', 'whisper']
      },
      hints: ['The river letter knows the order of the trees. The other reporter has it.', 'Ask your partner what the river letter says about the birch wood.', 'Eye, split, ribbon, youngest — and pass the whispering tree last.'],
      solve: { say: 'You walk the birches in order — eye, split, ribbon, youngest — and pass the whispering tree without listening. Behind you, the trees step politely aside. A pale path runs north to two standing stones.' }
    },
    ferrybell: {
      title: 'The ferry bell',
      spec: {
        kind: 'sequence', title: 'The ferry bell', prompt: 'A short tap (·), or a long low ring (—) if you hold the pull. Tap out the whole call, then ring for the ferry.',
        pads: [{ id: 'short', label: 'Tap', mark: '·', note: 'E5', dur: 0.18 }, { id: 'long', label: 'Long ring', mark: '—', note: 'A4', dur: 0.8 }],
        answer: ['long', 'short', 'short', 'long', 'short', 'long', 'long', 'short'], check: 'end', checkLabel: 'Ring for the ferry',
        failText: 'The bell’s voice goes out over the water. Nothing answers.'
      },
      hints: ['The rhythm is pressed into the road letter’s wax seal. The other reporter has it.', 'Ask your partner to read you the marks on the road letter’s seal: a dot is a tap, a dash a long ring. There are eight.', '— · · — · — — ·  (long, short, short, long, short, long, long, short).'],
      solve: { say: 'Far across the black water, a lantern swings. The rope across the river creaks, and the flat ferry comes nosing out of the fog toward you — no ferryman, only the rope, pulling itself. You can board it now: go north.', do: 'bsfx:bell' }
    },
    stones: {
      title: 'The honest stones',
      spec: {
        kind: 'pick', title: 'The stepping stones', prompt: 'Step only on the honest stones — the three the other half of the directions describes. Pick three.', cols: 4, score: false,
        items: [{ id: 'glove', label: 'Glove' }, { id: 'key', label: 'Key' }, { id: 'coin', label: 'Coin' }, { id: 'bell', label: 'Bell' }, { id: 'fish', label: 'Fish' }, { id: 'leaf', label: 'Leaf' }, { id: 'crown', label: 'Crown' }, { id: 'cup', label: 'Cup' }, { id: 'hat', label: 'Hat' }, { id: 'balloon', label: 'Balloon' }, { id: 'button', label: 'Button' }, { id: 'bottle', label: 'Bottle' }],
        answer: ['glove', 'key', 'coin']
      },
      hints: ['The road letter has a riddle for you about the reeds. The other reporter has it.', '“What is lost from a pair, what has lost its door, and what was wished away.”', 'The glove, the key and the coin.'],
      solve: { say: 'Glove, key, coin — each stone holds firm under your foot, and the others tip and splash behind you. You reach the far side of the reeds dry. North, the path climbs to a gate between two standing stones.' }
    },
    rainsigns: {
      title: 'Wren’s signs',
      spec: {
        kind: 'order', title: 'Before the rain', prompt: 'Wren: “First the birds, then the trees, then your nose, then your ears — then the moment.” Put the signs in order.', score: false,
        items: [{ id: 'birds', label: 'Swallows skim low over the square' }, { id: 'trees', label: 'The poplar leaves flip their pale sides up' }, { id: 'nose', label: 'A smell like warm stone and wet dust' }, { id: 'ears', label: 'The bell from the next valley sounds close' }, { id: 'still', label: 'Everything goes still and waits' }],
        answer: ['birds', 'trees', 'nose', 'ears', 'still']
      },
      hints: ['Wren told you the order: birds, trees, nose, ears, then the moment.', 'Each sign belongs to one of those: what birds do, what leaves do, what you smell, what you hear.', 'Swallows; poplar leaves; the smell of warm stone; the far bell; the stillness.'],
      solve: { do: 'give:rain_card', say: '@wren: Yes! That’s it exactly. Nobody ever gets the ears.\nShe digs in her raincoat pocket and gives you a postcard covered in tiny drawings.\n@wren: My rain code. Every letter is a kind of weather. Now you can read my log — but don’t show Ida.' }
    },
    lamps: {
      title: 'Lamp Lane',
      spec: { kind: 'toggles', title: 'Lamp Lane', prompt: 'Light all seven lamps. The old wicks are touchy: lighting a lamp flips its neighbors too.', n: 7, start: [0, 0, 0, 0, 0, 0, 0], goal: [1, 1, 1, 1, 1, 1, 1], links: [[0, 1], [0, 1, 2], [1, 2, 3], [2, 3, 4], [3, 4, 5], [4, 5, 6], [5, 6]], layout: 'row' },
      hints: ['Each lamp flips itself and the lamps on either side. Order doesn’t matter — only which lamps you touch.', 'Touch the lamps at the very ends first and see what they do. You won’t need to touch any lamp twice.', 'Touch lamps 1, 3, 4, 5 and 7 — or 1, 4 and 7, then 2 and 6 — try it.'],
      solve: { do: 'tally:profiles:profile:jonas', say: 'One by one, the lamps of Lamp Lane catch and hold.\n@jonas: Well. Most people end up with every other lamp lit and a face like a wet Sunday. Put that in your paper: the lamplighter was impressed. Once.' }
    },
    chimes: {
      title: 'Tamsin’s chimes',
      spec: { kind: 'sequence', title: 'A tune whistled once', prompt: 'Tamsin whistles a tune someone made up waiting for a bus in 1932. Play it back on the chimes.', pads: CHIMES, answer: ['g', 'e', 'a', 'g', 'e', 'd'], demo: true, staff: true },
      hints: ['The tune is written on the staff, with each note’s name under it — and the chimes light up in order while Tamsin whistles (Listen, or Show me with the sound off).', 'The tune starts on the second-highest chime and ends low.', 'G, E, A, G, E, D.'],
      solve: { say: 'The last chime rings out over the bandstand.\n@tamsin: Oh — you caught it! That one won’t ever be whistled again, you know. Except by you, now. Keep it.' }
    },
    lullaby: {
      title: 'The midnight tune',
      spec: { kind: 'sequence', title: 'The midnight tune', prompt: 'Tamsin whistles the tune she caught by the tower last night, just before the bells. Play it back on the chimes.', pads: CHIMES, answer: ['g', 'e', 'g', 'e', 'd', 'e', 'c'], demo: true, staff: true, tempo: 0.6 },
      hints: ['It rocks back and forth like a cradle, then settles down. The staff shows it note by note, with the names underneath.', 'High, low, high, low — then down to the lowest chime.', 'G, E, G, E, D, E, C.'],
      solve: { do: 'clue:lullaby', say: 'The tune rocks out over the bandstand and settles, low and soft.\n@tamsin: That’s it. That’s the one. Somebody whistled that to keep their nerve. It’s a going-to-sleep song — you can hear it. Somebody sings it to a child.' }
    },
    rainlog: {
      title: 'Wren’s rain log',
      specs: [
        { if: 'has:rain_card', spec: { kind: 'word', title: 'Last night’s row', prompt: 'Wren’s chalk marks for last night, and her rain code beside them.', glyphs: 'rain', text: 'STILL AT ELEVEN FORTY', showKey: true } },
        { spec: { kind: 'word', title: 'Last night’s row', prompt: 'Wren’s chalk marks for last night. Your partner has her rain code.', glyphs: 'rain', text: 'STILL AT ELEVEN FORTY', showKey: false } }
      ],
      hints: ['Each weather mark is one letter. Wren’s rain-code card is the key.', 'Whoever has the card can read the key out to the other. Moon is L, sun is J, a single drop is A.', 'STILL AT ELEVEN FORTY.'],
      solve: { do: 'clue:rainlog', say: 'You read Wren’s row for last night: STILL AT ELEVEN FORTY. Under it, more marks you can read now: RAIN AT ELEVEN FORTY ONE. And a last little row, squeezed in: A SONG ON THE WIND AT TWELVE.' }
    },
    glovewall: {
      title: 'The night glove',
      spec: {
        kind: 'pick', title: 'The glove wall', prompt: 'The ledger said: “Left glove, gray wool, woman’s. Torn at forefinger.” Find it.', cols: 3,
        items: [
          { id: 'g1', label: 'Gray wool · right · woman’s · torn forefinger' }, { id: 'g2', label: 'Gray wool · left · woman’s · torn thumb' }, { id: 'g3', label: 'Gray leather · left · woman’s · torn forefinger' },
          { id: 'g4', label: 'Gray wool · left · man’s · torn forefinger' }, { id: 'g10', label: 'Gray wool · left · woman’s · torn little finger' }, { id: 'g6', label: 'Black wool · left · woman’s · torn forefinger' },
          { id: 'g7', label: 'Gray wool · left · child’s · whole' }, { id: 'g5', label: 'Gray wool · left · woman’s · torn forefinger' }, { id: 'g11', label: 'Gray wool · right · man’s · whole' },
          { id: 'g8', label: 'Gray lace · left · woman’s · torn forefinger' }, { id: 'g9', label: 'Gray wool · left · woman’s · whole' }, { id: 'g12', label: 'Brown wool · left · woman’s · torn forefinger' }
        ],
        answer: ['g5']
      },
      hints: ['Every detail in the ledger entry matters: left, gray wool, woman’s, torn at the forefinger.', 'Rule out the right gloves, the man’s and child’s gloves, anything not gray, and anything not wool — then look at which finger is torn.', 'The middle glove of the third row.'],
      solve: { do: 'give:grey_glove clue:grey_glove', say: 'You unpin it: a woman’s left glove of fine gray wool, the forefinger torn open at the tip. A little piece of it is missing.' }
    },
    buttons: {
      title: 'Nell’s test',
      spec: {
        kind: 'match', title: 'Nell’s test', prompt: 'Give each spare button back to its coat.',
        left: [{ id: 'lamp', label: 'Lamplighter’s coat', sub: 'long, dark, waxed' }, { id: 'mayor', label: 'The Mayor’s coat', sub: 'good wool, very proud' }, { id: 'clock', label: 'Clockmaker’s waistcoat', sub: 'a watch-chain hole' }, { id: 'fish', label: 'Fisherman’s sweater-coat', sub: 'cable knit, salt stains' }, { id: 'balloon', label: 'Balloonist’s jacket', sub: 'worn with thick gloves' }, { id: 'grey', label: 'Gray wool coat', sub: 'sewn with wool thread' }],
        right: [{ id: 'flame', label: 'Brass, a flame stamped on it', sub: 'waxed black thread' }, { id: 'knot', label: 'Silver, worked into a knot' }, { id: 'cog', label: 'Tiny brass, toothed like a gear' }, { id: 'toggle', label: 'Horn toggle', sub: 'on fishing line' }, { id: 'big', label: 'Big leather button', sub: 'easy to undo in gloves' }, { id: 'wool', label: 'Covered in gray wool' }],
        answer: { lamp: 'flame', mayor: 'knot', clock: 'cog', fish: 'toggle', balloon: 'big', grey: 'wool' }
      },
      hints: ['Every button says something about the work its coat does.', 'A flame for light, a knot for a promise, a gear for a clock, a toggle a wet hand can work.', 'Lamplighter–flame, Mayor–knot, clockmaker–gear, fisherman–toggle, balloonist–big leather, gray coat–gray wool.'],
      solve: { do: 'tally:profiles:profile:nell', say: '@nell: Six for six. Thread tells you more than the button does, mind. Waxed black thread is a lamplighter. Gray wool thread is Ida, she sews her own coat. If you ever find a button where it shouldn’t be — bring it to me.' }
    },
    pellbox: {
      title: 'Pell’s puzzle box',
      spec: { kind: 'slider', layout: 'pellbox', title: 'Pell’s puzzle box', prompt: 'Slide the blocks until the brass key-block can get out of the box.' },
      hints: ['Blocks only slide along their length. Work backward from what’s in the key’s way.', 'The tall block right of the key has to go down; clear the space under it first.', 'Take it one block at a time — it can be done in fifteen slides.'],
      solve: { do: 'tally:profiles:profile:pell', say: 'The brass block slides free, and the lid of the box springs up an inch.\n@pell: Out it comes! Most people give up. Inside? Oh — nothing. It’s a box of keys without a lock, for a key without a lock. I just like the getting-out.' }
    },
    jigsaw: {
      title: 'Hester’s village',
      specs: [
        { if: 'has:jigsaw_piece', spec: { kind: 'jigsaw', title: 'Ambry, long ago', prompt: 'The oldest puzzle in Hester’s parlor — with its missing piece, at last.', rows: 3, cols: 3, svg: VILLAGE_SVG, missing: 6, havePiece: true } },
        { spec: { kind: 'jigsaw', title: 'Ambry, long ago', prompt: 'The oldest puzzle in Hester’s parlor. One piece has been missing for as long as she can remember.', rows: 3, cols: 3, svg: VILLAGE_SVG, missing: 6 } }
      ],
      can: 'has:jigsaw_piece',
      hints: ['One piece is missing. Hester says Ansel once saw it in a book.', 'Ask Hester about the picture, then ask Ansel about her missing piece.', 'Bring the jigsaw piece Ansel gives you and finish the picture.'],
      solve: { do: 'take:jigsaw_piece clue:signpost', say: 'The last piece clicks home: a painted signpost on the road outside the gate. AMBRY 1 MILE.\n@hester: There. Two hundred years I’ve wondered what it said. We were on the map once. Somebody pointed the way.' }
    },
    lark: {
      title: 'The oldest name',
      spec: { kind: 'anagram', title: 'The oldest carving', prompt: 'Two hundred years of growing bark has stretched the letters on the first apple tree out of order.', letters: 'MREBEMSEUR', answer: 'REMEMBER US' },
      hints: ['It isn’t a name. It’s two words, a request.', 'Ten letters: an eight-letter word and a two-letter word.', 'REMEMBER US.'],
      solve: { do: 'tally:profiles:profile:lark', say: '@lark: “Remember us.” Carved just before the Hush came down. Somebody knew it was coming. I read it every morning first, so it’s never skipped.' }
    },
    tin: {
      title: 'The locked tin',
      spec: { kind: 'safe', title: 'The tin from the Old Oak', prompt: 'A little brass dial, like a safe’s. R turns it right, L turns it left; enter each number when you reach it.', max: 40, answer: [['R', 12], ['L', 7], ['R', 9]] },
      hints: ['Ansel’s slip gives the three turns: right, left, right — and where to find each number.', 'Count the names on the sunny (south) side and the shady (north) side of the Old Oak. The name carved on both sides has a number beside it.', 'Right 12, left 7, right 9.'],
      solve: { do: 'take:tin give:index clue:index', say: 'The dial clicks, and the lid lifts. Inside, wrapped in oilcloth: a thick ledger with tabbed edges, every page written in a scramble of letters. Ansel’s Index.' }
    },
    index: {
      title: 'Ansel’s Index',
      spec: { kind: 'cipher', mode: 'atbash', title: 'Ansel’s Index', prompt: 'The first line of every page is the same. Inside the cover: “Written folded, like a map.”', answer: 'EVERY KEEPER WAS FORGOTTEN ALL BUT ONE', tool: true },
      hints: ['Fold the alphabet in half, like folding a map: the first letter meets the last.', 'A becomes Z, B becomes Y, C becomes X — and back again.', 'EVERY KEEPER WAS FORGOTTEN — ALL BUT ONE.'],
      solve: {
        do: 'clue:index_key',
        all: 'With the fold in mind, the Index reads as easily as a letter. Sixty entries, one for each keeper, each with a clipping or a note found in some old secondhand book: a schoolteacher in a town by the sea, whose pupils moved away and forgot her; a ferryman whose river was bridged; two little sisters from a mill that closed. People the world simply stopped thinking about, one by one, until they walked through the fog and found Ambry.\n\nEvery keeper was forgotten. All but one. Entry No. 61 has been torn out. Only the stub is left.'
      }
    },
    lectern: {
      title: 'The lectern',
      spec: { kind: 'dials', title: 'The lectern dials', prompt: 'Four brass dials across the lid of the lectern.', wheels: [ARRIVAL_WORDS, ARRIVAL_WORDS, ARRIVAL_WORDS, ARRIVAL_WORDS], answer: ['HAT', 'GLOVE', 'COIN', 'BALLOON'] },
      hints: ['The one inside sees the dials and the glass bells. The one outside reads the catalog plate. Talk.', 'What the wind took is a hat, what was lost from a pair is a glove, what the well swallowed is a coin, what a hand let go is a balloon. The years on the glass bells give their order.', 'HAT, GLOVE, COIN, BALLOON.'],
      solve: { say: 'The last dial clicks and the lectern lid lifts on a long sigh of old air. Beneath it lies the Book of Arrivals.', do: 'bsfx:unlock' }
    },
    hands: {
      title: 'The clock hands',
      spec: { kind: 'clock', title: 'The great clock', prompt: 'Set the hands to a time last night. Whoever stands in the pendulum case will see that minute, one day behind.', face: 'roman', start: '12:05', step: 5, cmd: 'set clock face to {time}' },
      hints: ['Times worth seeing: when Jonas was there, when the lantern came up the lane, when the bells rang. Earlier, too — Ansel came alone first.', 'Try 11:15, 11:20, 11:40, 11:45 and 12:00.', 'At 11:15 you’ll see where Ansel hid something. Search the beam afterward.']
    },
    overlay: { title: 'Odile’s survey' }
  };

  // ================================================================ CLUES (the cork board)
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  S.clues = {
    'person:beatrix': person('beatrix', 'The Mayor. Keeps promises made in passing. Voted FOR the map.'),
    'person:ida': person('ida', 'Keeper of Single Gloves. Looks after Wren. Voted AGAINST the map.'),
    'person:margit': person('margit', 'Keeper of Single Earrings. Ida’s younger sister; they haven’t spoken in a year. Voted FOR.'),
    'person:odile': person('odile', 'Keeper of the Map that Leaves Ambry Out. Will draw Ambry in at the new moon. Voted FOR.'),
    'person:jonas': person('jonas', 'The lamplighter. Found Ansel at first light. Voted AGAINST.'),
    'person:bram': person('bram', 'Keeper of the Clock One Day Behind. Sleeps in the clock room. Voted AGAINST — a day late.'),
    'person:maud': person('maud', 'Keeper of Almost-Remembering. Ansel spent his last afternoon in her tea room.'),
    'person:pell': person('pell', 'Keeper of Keys Without Locks. Lent Ansel the key to the tower door.'),
    'person:silas': person('silas', 'Keeper of Messages in Bottles. Watches the weir.'),
    'person:nell': person('nell', 'Keeper of Spare Buttons. Reads thread like a signature.'),

    vote: { title: 'The map vote', kind: 'word', text: 'Nine to eight. FOR: Beatrix, Odile, Ansel, Margit, Otto, Hester, Fitz, Lark, Tamsin. AGAINST: Ida, Jonas, Maud, Pell, Clementine, Silas, Nell, Bram.' },
    raincode: { title: 'Wren’s rain code', kind: 'thing', icon: 'card', text: 'Twenty-six weather marks, one for each letter. Wren keeps her rain log in it.' },
    weatherbook: { title: 'A Child’s Book of Weather', kind: 'thing', icon: 'book', text: 'Ansel’s gift. Page 61 shows the pale ghost of a clipping kept there for years.' },
    corner: { title: 'A torn corner', kind: 'thing', icon: 'page', text: 'A tiny triangle of ruled ledger paper under Ansel’s ring. He was holding a page; someone pulled it away.' },
    tower_key: { title: 'The tower key', kind: 'thing', icon: 'key', text: 'Pell’s key to the little tower door, tagged LENT — A. In Ansel’s pocket.' },
    button: { title: 'A brass button', kind: 'thing', icon: 'button', text: 'At the foot of the tower stairs: a stamped flame, waxed black thread. Torn off, not cut.' },
    button_id: { title: 'Whose button', kind: 'word', icon: 'button', text: 'Nell: third button down on Jonas’s lamplighter’s coat.' },
    prints: { title: 'Three sets of prints', kind: 'thing', text: 'Work boots, dry, up and down. Ansel’s soft shoes, dry, up only. A woman’s narrow boots, muddy and wet: up, then down fast.' },
    scrap: { title: 'Gray wool on the rail', kind: 'thing', icon: 'scrap', text: 'Snagged on the belfry rail: fine gray glove-knit, the shape of a left forefinger tip.' },
    hat: { title: 'Ansel’s hat', kind: 'thing', icon: 'hat', text: 'On Fitz’s hat line at dawn. The wind blew it off the belfry after midnight.' },
    hat_note: { title: 'Note in the hatband', kind: 'thing', icon: 'note', text: '“Midnight. Tell her before the world does. She deserves to decide. — and then the reporters, at noon.”' },
    spectacles: { title: 'Ansel’s spectacles', kind: 'thing', icon: 'spectacles', text: 'Left at Maud’s. He spent the afternoon writing in a ledger, muttering “sixty-one.”' },
    loft_searched: { title: 'The empty shelf', kind: 'thing', icon: 'ledger', text: 'Someone searched Ansel’s desk, neatly. His tabbed ledger is gone. Pencil: “61 — tell I. first. Then the reporters. Then the world.”' },
    promise: { title: 'The Mayor’s promise', kind: 'thing', icon: 'ledger', text: '“Promised Ansel, in passing: I will keep the reporters in tonight, so that he can speak to someone first. I will not ask who.”' },
    beatrix_lock: { title: 'Why we were locked in', kind: 'word', npc: 'beatrix', text: 'Beatrix admits it: Ansel asked her to keep you in, so he could talk to someone first.' },
    beatrix_page: { title: 'What Beatrix took', kind: 'word', npc: 'beatrix', text: 'Beatrix took half a page from Ansel’s hand before anyone saw. She says she never read it.' },
    jonas_story: { title: 'Jonas’s night', kind: 'word', npc: 'jonas', text: '11:20, argued with Ansel about the map; lost a button on the latch; home dry before the rain. 11:50, the tower lamp was out — relit from the street. A lantern going up the stairs.' },
    rounds: { title: 'Jonas’s rounds', kind: 'time', icon: 'ledger', text: '“11.20 Tower lamp — went in. Words with A. 11.35 home, dry. 11.50 Tower lamp OUT. Relit from street. Light on the stairs.”' },
    wish: { title: 'A wish at 12:10', kind: 'time', icon: 'coin', text: 'One coin, ten past twelve, bent as if gripped too hard. Wished: LET HER STAY.' },
    otto_lanterns: { title: 'Otto’s lanterns', kind: 'word', npc: 'otto', text: '~11:40, a lantern from the Two-Door House up to the tower. ~12:15, a lantern along the millrace to the weir — then back, fast.' },
    wren_lantern: { title: 'What Wren saw', kind: 'word', npc: 'wren', text: 'Wren was on the Weather Steps waiting for rain. Just before the moment, a lantern went up the lane to the tower. She won’t say whose.' },
    rainlog: { title: 'Wren’s rain log', kind: 'time', text: 'Still at 11:40. Rain at 11:41. A song on the wind at twelve.' },
    margit_story: { title: 'What Margit heard', kind: 'word', npc: 'margit', text: 'Ida went out before the rain and came back at 12:20, soaked, one glove on, whistling the song she sings to Wren.' },
    ida_out: { title: 'Ida went out', kind: 'word', npc: 'ida', text: '“I couldn’t sleep. I walk when I can’t sleep. It rained. I came home. That’s all.”' },
    ledger_entry: { title: 'A glove in the night', kind: 'time', icon: 'ledger', text: 'Gloves arrive at first light. Last night’s entry: “Left glove, gray wool, woman’s. Torn at forefinger. Arrived: half past twelve, NIGHT.”' },
    grey_glove: { title: 'The night glove', kind: 'thing', icon: 'glove', text: 'From Ida’s wall: a woman’s left glove of gray wool, torn at the forefinger tip.' },
    glove_match: { title: 'Glove and scrap', kind: 'thing', icon: 'glove', text: 'The scrap from the belfry rail fits the torn forefinger of the night glove, stitch for stitch.' },
    arrivals: { title: 'The Book of Arrivals', kind: 'thing', icon: 'book', text: 'Ida and Margit came through the gate as girls, holding hands. Nine years ago, in Ida’s hand: “Wren, about three, one red mitten. Kept by Ida — until she is remembered.”' },
    lantern: { title: 'The damp lantern', kind: 'thing', icon: 'lantern', text: 'Hidden in the Two-Door House’s shared attic this morning. Damp, river weed in the hinge.' },
    lullaby: { title: 'The midnight tune', kind: 'word', icon: 'whistle', text: 'Tamsin caught it near the tower just before the bells: a rocking going-to-sleep song, whistled to keep someone’s nerve.' },
    tune_ida: { title: 'Whose song', kind: 'word', npc: 'wren', text: 'Wren knows it at once: her going-to-sleep song. Ida’s song. Nobody else knows it.' },
    past_slip: { title: '11:15, a day behind', kind: 'time', icon: 'clock', text: 'Ansel hid a folded slip in the crack of the beam above the clock face. “Where the names grow. Look high.”' },
    past_jonas: { title: '11:20, a day behind', kind: 'time', icon: 'clock', text: 'Jonas and Ansel argued about the map. Jonas left angry; a brass button pinged off on the latch. His boots went down dry.' },
    past_lantern: { title: '11:40, a day behind', kind: 'time', icon: 'clock', text: 'The moment before rain. A lantern coming up the lane from the Two-Door House.' },
    past_woman: { title: '11:45, a day behind', kind: 'time', icon: 'clock', text: 'A woman in a long gray coat and gray wool gloves, dripping: “You said you’d show me first.” Ansel: “It’s her page.”' },
    past_bells: { title: 'Midnight, a day behind', kind: 'time', icon: 'bell', text: 'On the belfry, during the bells: “It’s only one page, Ansel —” “It’s her family!” Paper tearing. A cry.' },
    slip: { title: 'Ansel’s slip', kind: 'thing', icon: 'slip', text: '“Where the names grow — look high. RIGHT: the names on the sunny side. LEFT: the names in the shade. RIGHT: the number beside the name carved twice.”' },
    index: { title: 'Ansel’s Index', kind: 'thing', icon: 'ledger', text: 'A ledger in cipher, “written folded, like a map.” Page 61 is torn out.' },
    index_key: { title: 'What the Index says', kind: 'word', icon: 'ledger', text: 'Every keeper was someone the world forgot — Ansel found each of them in old books. All but one: No. 61.' },
    bottle: { title: 'The bottle in the weir', kind: 'thing', icon: 'bottle', text: 'Jammed in the weir bars after midnight: a green bottle sealed with candle wax, a rolled page inside.' },
    page_top: { title: 'Top of page 61', kind: 'thing', icon: 'page', text: '“INDEX — No. 61. W—”' },
    page_bottom: { title: 'Bottom of page 61', kind: 'thing', icon: 'page', text: '“…lost in fog on the Hollin Moor road nine years ago — not forgotten… OUR WREN — WE ARE STILL LOOKING… She could go home.”' },
    page61: { title: 'Page 61', kind: 'thing', icon: 'page', text: 'Wren was never forgotten. She was lost. Her parents have looked for her for nine years. “Tell I. first. It is hers and Wren’s to decide.”' },
    signpost: { title: 'The old signpost', kind: 'thing', icon: 'piece', text: 'In Hester’s oldest picture, a signpost outside the gate: AMBRY 1 MILE. Ambry was on the map once.' },

    lie_beatrix_lock: { title: 'Beatrix’s tell', kind: 'lie', npc: 'beatrix', text: 'About the locked door: her thumb went to the knot medallion as she called it an old custom.' },
    lie_beatrix_page: { title: 'Beatrix’s tell', kind: 'lie', npc: 'beatrix', text: 'About Ansel’s hand: her hand went to her coat pocket when she said it was empty.' },
    lie_ida_night: { title: 'Ida’s tell', kind: 'lie', npc: 'ida', text: 'About last night: she tugged at a new black glove when she said she went to bed early.' },
    lie_ida_glove: { title: 'Ida’s tell', kind: 'lie', npc: 'ida', text: 'About the night glove: her eyes went to one spot on the glove wall.' },
    lie_wren_night: { title: 'Wren’s tell', kind: 'lie', npc: 'wren', text: 'About last night: she looked at the Two-Door House and snapped her chalk.' },
    lie_jonas_night: { title: 'Jonas’s tell', kind: 'lie', npc: 'jonas', text: 'About his rounds: he covered the gap where a button is missing from his coat.' }
  };

  // ================================================================ TOGETHER (two hands at once)
  S.holds = {
    gate: {
      parts: ['west', 'east'], wait: 'The stone warms under your hand and waits. The other hollow is empty — this gate wants two hands at once, one on each stone.',
      all: 'Two hands, two stones. The stones grow warm, then hot — and with a sound like a long-held breath let out, the iron gate swings open by itself.\n\nYou walk through it side by side, into fog so thick you can only see each other. Somewhere ahead, a lantern; a tall woman’s voice saying {@beatrix}“At last! At last — come in out of the Hush”; stairs; two narrow beds. You are asleep before you can be surprised by any of it.',
      do: 'set:gate_open bsfx:gate ch:1 bothgo:guest_rooms'
    },
    sleep: {
      parts: ['a', 'b'], if: 'night1 !slept', wait: 'You lie down, but you can’t settle while {them} is still up. (You both need to sleep.)',
      all: {
        A: 'You lie in the dark listening to the fog press against the window. Some time before midnight — you couldn’t say exactly when — a light moves in the white: a single lantern, going up the lane toward the clock tower. Then rain, sudden and loud on the roof. Then the bells, twelve strokes, so close the window hums. You fall asleep somewhere around the ninth.',
        B: 'You lie in the dark listening to the rain arrive all at once on the roof. Under it, from somewhere below, someone is whistling — very softly, a slow rocking tune, the kind you’d sing to a child. Then the bells drown it out: twelve strokes, close enough to feel. You fall asleep before the last one fades.'
      },
      do: 'set:slept ch:2'
    },
    winch: {
      parts: ['crank', 'catch'], if: 'met:clementine', wait: 'You hold on. It needs a second pair of hands on the other side of the winch.',
      all: 'Crank and catch: the bucket comes up brimming with coins and streaming water, and Clementine claps.\n@clementine: Every one a wish! Listen —\nShe holds a coin to her ear.\n@clementine: “That he calls.” Nineteen eighty-one. I hope he did. Somebody should know what everyone was hoping for. Put that in your story.',
      do: 'tally:profiles:profile:clementine bsfx:coin'
    },
    attic: {
      parts: ['glove', 'earring'], if: 'ch>=3', wait: 'The cord goes taut and holds. Something on the far side of the house is tied to the other end.', no: 'The cords hold firm. Nobody has had a reason to go up to that attic in a long time.',
      all: 'Two cords, pulled at once on either side of the Two-Door House. Overhead, two hatches unlatch together with a double clack, and two folding ladders swing down — one into the glove shop, one into the earring shop.',
      do: 'set:attic_open bsfx:creak'
    },
    overlay: {
      parts: ['left', 'right'], if: '!overlay_done', wait: 'You hold your sheet flat on the glowing glass. On its own it’s nonsense. The other sheet needs to go down with it.',
      all: 'Two sheets on the glowing table, held flat by two pairs of hands — and the lines join. A river. Roads that end in nothing. A cluster of little crosses that is a village. A clock tower. And around the tower, a dotted ring.\n@odile: There. Ambry — exactly where I thought, and where nobody has drawn it for two hundred years. That ring is where the Hush is thinnest. That’s where the world almost remembers us.',
      do: 'set:overlay_done solve:overlay tally:profiles:profile:odile'
    },
    sluice: {
      parts: ['wheel', 'reach'], actor: 'reach', if: 'sluice_oiled !bottle_freed', wait: 'You hold on. (One of you works the sluice wheel while the other reaches into the bars.)', no: 'The race roars through the bars. The sluice wheel is rusted solid, so there’s no stopping it. (Oil, perhaps.)',
      all: 'The sluice gate sinks; the race goes still and silver. Down among the bars, with the water stopped, the green bottle is right there. A wet arm, a grab — and it’s out. The wheel is let go, and the river comes back roaring as if nothing happened.',
      do: 'set:bottle_freed give:bottle clue:bottle bsfx:splash'
    },
    cork: {
      parts: ['a', 'b'], if: 'bottle_clamped !bottle_open',
      all: 'Two hands on the cork, neither of them the sender’s. It comes free with a soft pop and a breath of river air. Inside: a page torn across the middle — the bottom half — damp, the ink feathered but readable.',
      do: 'set:bottle_open give:page_bottom clue:page_bottom bsfx:cork'
    },
    demo: {
      parts: ['a', 'b'], if: 'met:silas',
      all: 'You each take hold of the cork of Silas’s practice bottle and pull together. Pop.{fx:cork} Silas unrolls the note inside and reads it aloud:\n{@silas}“To whoever finds this — I was happy today. That’s all. Nobody needs to write back. — R., 1952.”\n@silas: Seventy years on the water, to tell someone that. Worth every mile.',
      do: 'tally:profiles:profile:silas bsfx:cork'
    },
    bells: {
      parts: ['great', 'small'], if: 'clue:page61 !bells_rung', wait: 'You take the rope’s weight. One bell alone would only be noise. (Both ropes, at once.)',
      all: 'You pull together. The great bell and the small one speak at once — a deep note and a bright one, braided — and the sound rolls out over Ambry, over the roofs and the river and the hill: the call that comes about once in a lifetime.\n\nBy the time you’re down the stairs, the square is filling with lanterns.',
      do: 'set:bells_rung set:finale bsfx:bells2 bothgo:square'
    },
    lean: {
      parts: ['brace', 'reach'], actor: 'reach', if: 'ch>=2 !clue:scrap', wait: 'It’s a long drop. (One of you braces against the rail; the other leans out to reach.)',
      all: 'One of you braces against the rail and holds on; the other leans out over the drop, fingers stretching — and pinches the scrap of gray wool free of its splinter.',
      do: 'give:wool_scrap clue:scrap'
    },
    keys: {
      parts: ['left', 'right'], if: '!kh_open', wait: 'You hold the key turned. The other lock is an arm’s span away — too far for one person.',
      all: 'Two keys turn at once. Something heavy inside the doors gives way, and the Keeping House opens — just wide enough for one person at a time.',
      do: 'set:kh_open bsfx:unlock'
    },
    boost: {
      parts: ['climb', 'step'], actor: 'climb', if: 'ch>=2 !held:tin !held:index !solved:tin', wait: 'It’s too high. (One of you climbs while the other gives a boost.)',
      all: 'One of you laces their fingers into a step; the other climbs — a knee on a shoulder, a hand on the bark — and reaches into the hollow. Fingers close on something cold and flat: a tin box.',
      do: 'give:tin bsfx:pickup'
    },
    line: {
      parts: ['east', 'west'], if: 'met:fitz', wait: 'The post bucks in the wind. You can’t hold the line steady from one end.',
      all: 'You each brace a post against the wind while Fitz darts along the line re-pegging hats — bowlers, berets, a straw boater, a bishop’s mitre.\n@fitz: Don’t ask about the mitre. Thank you! Nobody ever helps with the hats.',
      do: 'tally:profiles:profile:fitz'
    }
  };

  // ================================================================ TRIGGERS
  S.triggers = [
    { id: 'dusk', if: 'ch=1 count:profiles>=5 !dusk', do: 'set:dusk', all: 'The light over Ambry is turning gold and long. Lanterns are coming on in windows. Ansel said: come back to the Bookbarn at dusk.' },
    { id: 'ch3', if: 'ch=2 clue:corner clue:prints clue:scrap jonas_admits', do: 'set:ansel_moved ch:3' },
    { id: 'ch4', if: 'ch=3 wound', do: 'ch:4' },
    { id: 'ch5', if: 'ch=4 held:slip|clue:slip', do: 'ch:5' },
    { id: 'pages', if: 'held:page_top clue:page_bottom !clue:page61', all: 'Two halves of one page, in two different places. Torn things, in Ambry, want to be put back together.' },
    { id: 'finale', if: 'finale', all: 'Every keeper in Ambry is in the square: Clementine with her apron full of coins, Otto with his goggles up, Wren in her yellow coat at the front, Ida a little behind her. Beatrix raises a hand, and the murmuring stops.\n@beatrix: The bells have rung. By the Law of Two Witnesses — the reporters will tell us what happened to Ansel.\n(Each of you, make your accusation: *accuse*, or use the button above the story. You don’t have to agree.)' }
  ];

  // ================================================================ JOURNAL GOALS
  S.goals = [
    { id: 'g0a', if: 'ch=0 isA', text: 'Get past the milestone that says nothing.', done: 'solved:milestone' },
    { id: 'g0b', if: 'ch=0 isA', text: 'Walk the birch wood in the right order.', done: 'solved:birches' },
    { id: 'g0c', if: 'ch=0 isB', text: 'Call the ferry.', done: 'solved:ferrybell' },
    { id: 'g0d', if: 'ch=0 isB', text: 'Cross the reeds on the honest stones.', done: 'solved:stones' },
    { id: 'g0e', if: 'ch=0', text: 'Meet the other reporter at the Gate of Two Stones, and open it together.', done: 'gate_open' },
    { id: 'g1a', if: 'ch=1', text: 'Find the Mayor.', done: 'passes' },
    { id: 'g1b', if: 'ch=1', text: 'Meet Ansel at the Bookbarn.', done: 'met:ansel' },
    { id: 'g1c', if: 'ch=1', text: 'Meet the keepers — at least five — and help them with their keeping.', done: 'count:profiles>=5' },
    { id: 'g1d', if: 'ch=1 dusk', text: 'Go back to Ansel at dusk.', done: 'books_given' },
    { id: 'g1e', if: 'ch=1 night1', text: 'Read what Ansel gave you, and sleep.', done: 'slept' },
    { id: 'g2a', if: 'ch=2', text: 'Look at Ansel, gently.', done: 'clue:corner' },
    { id: 'g2b', if: 'ch=2', text: 'Study the tower stairs.', done: 'clue:prints' },
    { id: 'g2c', if: 'ch=2', text: 'Check the belfry.', done: 'clue:scrap' },
    { id: 'g2d', if: 'ch=2', text: 'Find out what Jonas really did last night.', done: 'jonas_admits' },
    { id: 'g3a', if: 'ch>=3 ch<=5', text: 'Get both keys and open the Keeping House.', done: 'kh_open' },
    { id: 'g3b', if: 'ch>=3 ch<=5', text: 'Read the Book of Arrivals.', done: 'clue:arrivals' },
    { id: 'g3c', if: 'ch>=3 ch<=5', text: 'Get Margit to talk.', done: 'margit_open' },
    { id: 'g3d', if: 'ch>=3 ch<=5', text: 'See what was put in the shared attic.', done: 'clue:lantern' },
    { id: 'g3e', if: 'ch>=3 ch<=5', text: 'Read Ida’s glove ledger — while she’s busy.', done: 'ledger_read' },
    { id: 'g3f', if: 'ch>=3 ch<=5 ledger_read', text: 'Find the glove that came in the night.', done: 'clue:glove_match' },
    { id: 'g3g', if: 'ch>=2 ch<=3', text: 'Get Bram’s clock going again.', done: 'wound' },
    { id: 'g4a', if: 'ch>=4 ch<=5', text: 'Watch last night from the pendulum case.', done: 'clue:past_bells' },
    { id: 'g4b', if: 'ch>=4 ch<=5', text: 'Find what Ansel hid in the clock room.', done: 'held:slip|clue:slip' },
    { id: 'g5a', if: 'ch=5', text: 'Find where the names grow, and look high.', done: 'held:tin|solved:tin' },
    { id: 'g5b', if: 'ch=5', text: 'Open the tin and read the Index.', done: 'solved:index' },
    { id: 'g5c', if: 'ch=5', text: 'Find both halves of page 61.', done: 'clue:page61' },
    { id: 'g5d', if: 'ch=5 clue:page61', text: 'Ring both bells.', done: 'bells_rung' },
    { id: 'g6a', if: 'finale', text: 'Make your accusation in the square.', done: 'me.accused' },
    { id: 'g6b', if: 'confessed', text: 'Decide, together, what to print.', done: 'ended' }
  ];

  // ================================================================ HINTS (first match wins)
  S.hints = [
    { id: 'choose', if: 'confessed !ended', tiers: ['There’s no wrong answer. Talk it over in the chat — nothing is printed in Ambry unless both of you sign for the same thing.'] },
    { id: 'accuse', if: 'finale !confessed', tiers: ['Make your accusation: the button is above the story. (Or *accuse*.) Each of you names who, how and why. You don’t have to agree.', 'Think about the wet woman’s boots on the stairs, the gray glove torn at the forefinger, and a wish at ten past twelve: LET HER STAY.', 'Ida. A struggle over the page on the belfry, and Ansel fell. To keep Wren.'] },
    { id: 'bells', if: 'clue:page61 !bells_rung', tiers: ['Ansel’s note in the weather book said what to do once you know whose page it is.', 'Ring both bells in the belfry — one of you on each rope, at the same time.', 'Go up to the belfry. One of you: pull great rope. The other: pull small rope.'] },
    { id: 'mend', if: 'held:page_top clue:page_bottom !clue:page61', tiers: ['Two halves of one page. One of you should be holding both.', 'Give your half to your partner (or send it), then combine the two halves.', 'With both halves in one bag: combine top half with bottom half.'] },
    { id: 'cork', if: 'bottle_clamped !bottle_open', tiers: ['Silas’s rule: two hands on the cork, neither the sender’s.', 'Both of you, at the weir: pull cork — at the same time.'] },
    { id: 'clamp', if: 'held:bottle !bottle_clamped', tiers: ['A bottle in Ambry is never opened alone. Silas has a clamp on a flat stone at the weir.', 'At the weir: put bottle in clamp. Then both pull the cork.'] },
    { id: 'weir', if: 'ch>=5 !bottle_freed', tiers: ['Otto saw a lantern go along the millrace toward the weir at a quarter past twelve. Silas saw something jam in the bars.', 'The race needs stopping: oil the sluice wheel (Jonas has an oil can in the lamp shed), then one of you turns the wheel while the other reaches into the bars.', 'Take the oil can from the lamp shed. At the weir: use oil can on wheel. Then one of you: turn wheel; the other: reach into weir.'] },
    { id: 'toppage', if: 'ch>=5 !held:page_top !clue:page61', tiers: ['Someone took what was in Ansel’s hand that morning, before anyone else came.', 'Beatrix got to the tower first. Watch her while your partner asks what was in Ansel’s hand — or show her the promise in her own ledger.', 'One of you: watch Beatrix. The other: ask Beatrix about Ansel’s hand. (Or show her the corner of paper once she’s admitted locking you in.)'] },
    { id: 'index', if: 'held:index !solved:index', tiers: ['“Written folded, like a map.” Fold the alphabet in half.', 'A↔Z, B↔Y, C↔X… each letter swaps with its mirror.', 'EVERY KEEPER WAS FORGOTTEN ALL BUT ONE.'] },
    { id: 'tin', if: 'held:tin', tiers: ['Ansel’s slip gives three turns: right, left, right.', 'Count the names on the Old Oak: the sunny side (south), the shady side (north) — and the number beside the name carved on both sides.', 'Right 12, left 7, right 9.'] },
    { id: 'oak', if: 'ch>=5 !held:tin !solved:tin', tiers: ['“Where the names grow.” Lark keeps the names carved into trees.', 'The Old Oak, past the orchard. “Look high” — the hollow is too high to reach alone.', 'At the south side of the Old Oak: one of you holds the trunk to give a boost; the other climbs.'] },
    { id: 'past', if: 'ch=4', tiers: ['One of you stands in the pendulum case; the other sets the clock hands. Try times from last night.', 'Jonas was there at 11:20, the lantern came at 11:40, the bells at midnight. Ansel came alone before any of that.', 'Set the hands to 11:15 and watch where Ansel hides something. Then search the beam.'] },
    { id: 'wind', if: 'ch>=2 !wound asked:bram:stopped', tiers: ['Bram says somebody borrowed his winding key.', 'Jonas borrows it for his lamps. Ask Jonas about Bram’s key.', 'Ask Jonas about the winding key, then wind the clock in the clock room.'] },
    { id: 'lectern', if: 'kh_open !solved:lectern', tiers: ['The one inside sees the dials and the glass bells. The one outside reads the catalog plate. Talk.', 'What the wind took is a hat; a glove is lost from a pair; the well swallowed a coin; a hand let go of a balloon. The years on the glass bells give their order.', 'HAT, GLOVE, COIN, BALLOON.'] },
    { id: 'keys', if: 'ch=3 !kh_open', tiers: ['The Keeping House has two locks. Beatrix has one key. Who keeps the key that found its lock?', 'Give Pell back his tower key — he’ll give you his key from the glass case. Beatrix gives hers at the Keeping House steps.', 'One of you at each keyhole: unlock left lock (the Mayor’s key) and unlock right lock (Pell’s key), at the same time.'] },
    { id: 'margit', if: 'clue:arrivals !margit_open', tiers: ['Margit doesn’t talk to reporters. But she wants to know where she came from.', 'Show her what the Book of Arrivals says about two sisters.', 'In the earring shop: show Book of Arrivals to Margit.'] },
    { id: 'attic', if: 'ch>=3 !attic_open', tiers: ['The Two-Door House has one room the sisters share.', 'The hatch cords in both shops are tied together. One of you in each shop.', 'One in the glove shop, one in the earring shop: both pull cord.'] },
    { id: 'ledger', if: 'ch>=3 !ledger_read', tiers: ['Ida’s glove ledger lists every glove that ever arrived. She won’t let you read it while she’s watching.', 'One of you keeps Ida busy talking; the other reads the ledger.', 'One of you: talk to Ida. The other: read ledger.'] },
    { id: 'glove', if: 'ledger_read !clue:glove_match', tiers: ['The ledger describes the night glove exactly. It’s on the wall.', 'Search the glove wall while Ida is busy, then compare what you find with the scrap from the belfry.', 'Combine the gray glove with the scrap of gray wool.'] },
    { id: 'jonas', if: 'ch=2 !jonas_admits', tiers: ['Jonas found Ansel. Is he telling the whole story?', 'One of you watches Jonas while the other asks about last night’s rounds — or show him what you found at the foot of the stairs.', 'Show Jonas the brass button.'] },
    { id: 'belfry', if: 'ch=2 !clue:scrap', tiers: ['Climb all the way up the tower.', 'There’s something caught on the belfry rail, out over the drop.', 'In the belfry: one of you holds the rail; the other reaches for the scrap.'] },
    { id: 'body', if: 'ch=2 !clue:corner', tiers: ['Look at Ansel closely, at the foot of the tower stairs.', 'Search Ansel.'] },
    { id: 'stairs', if: 'ch=2 !clue:prints', tiers: ['The tower stairs are dusty.', 'Study the footprints on the stairs.'] },
    { id: 'sleep', if: 'night1 !slept', tiers: ['Read what Ansel gave you. Then it’s late.', 'Both of you: sleep.'] },
    { id: 'dusk', if: 'dusk !books_given', tiers: ['Ansel said to come back at dusk.', 'Go to the Bookbarn on Book Row and talk to Ansel.'] },
    { id: 'meet', if: 'ch=1 passes count:profiles<5', tiers: ['Beatrix wants you to meet the keepers — and help them with their keeping, if they’ll let you.', 'Ask the keepers about the thing they keep. Several have something that needs two people: Clementine’s well, Fitz’s hat line, Silas’s bottles, Otto’s telescope.', 'Try: Bram (ask about the case), Maud (ask about tea), Tamsin (ask about tunes), Hester (ask about the village picture), Jonas (light the lamps).'] },
    { id: 'mayor', if: 'ch=1 !passes', tiers: ['Beatrix left you a note: come down to her office.', 'Go down from the guest rooms, then east to the Mayor’s office.'] },
    { id: 'gate', if: 'ch=0 solved:birches|solved:stones !gate_open', tiers: ['The gate has two hollows, one in each stone.', 'You both need to be at the gate, each with a hand on a different stone.', 'One of you: touch west stone. The other: touch east stone.'] },
    { id: 'roadA', if: 'ch=0 isA', tiers: ['Read the road letter — and ask the other reporter about the river letter. Each of you has half the directions.', 'The river letter’s seal shows the milestone’s signs; the river letter itself knows the order of the birches.'] },
    { id: 'roadB', if: 'ch=0 isB', tiers: ['Read the river letter — and ask the other reporter about the road letter. Each of you has half the directions.', 'The road letter’s seal shows the ferry bell’s rhythm, in dots and dashes; the road letter itself knows which stones are honest.'] }
  ];

  // ================================================================ THE ACCUSATION
  var HOWS = [{ id: 'pushed', label: 'Pushed him on purpose' }, { id: 'struggle', label: 'A struggle — and he fell' }, { id: 'alone', label: 'He fell alone in the dark' }, { id: 'frightened', label: 'Frightened him into falling' }];
  var WHYS = [{ id: 'map', label: 'To stop the map' }, { id: 'wren', label: 'To keep Wren' }, { id: 'past', label: 'To keep a past hidden' }, { id: 'grudge', label: 'An old quarrel' }];
  var CONFESSION = 'Ida steps out of the crowd. She takes off her one black glove, folds it, and puts it in her pocket, as if she has finished with it.\n' +
    '@ida: It was me. Ansel asked me to meet him in the tower at midnight. He said he owed it to me to hear it first. He showed me the page — Wren’s page. Her mother and father have been looking for her for nine years. Every autumn, the same notice.\n' +
    '@ida: I thought only forgotten things came to Ambry. I thought she was mine to keep because nobody wanted her back. I was wrong. And he was going to tell the world, and the world would come and take her.\n' +
    '@ida: I grabbed for the page. He held on. We were at the top of the stairs and the bells were going and I couldn’t hear myself think. It tore — and he stepped back — and there wasn’t any floor where he stepped.\n' +
    '@ida: I didn’t push him. I want you to know that, and I want you to know I understand it doesn’t make it better. I ran with my half. I wished on a coin that she could stay. I sent the page down the river so the world would never read it. I hid my lantern in the attic and wrote my own glove into the ledger, because I couldn’t think where else to put it.\n' +
    'Wren has come to the front of the crowd in her yellow coat. Ida looks at her, and for a moment can’t speak at all.\n' +
    '@ida: You were never forgotten, love. You were lost. That’s different. That’s so much better.\n' +
    '@wren: Will you come too?\n' +
    'Nobody in the square says anything for a long time. Then Beatrix clears her throat, gently.\n' +
    '@beatrix: That’s for tomorrow. Tonight, two reporters have a story to decide. Nothing is printed in Ambry unless both of them sign.';
  function labelOf(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label; return id || '—'; }
  S.accuse = {
    if: 'finale', notYet: 'Not yet. In Ambry an accusation is made in the square, in front of everyone — once the bells have called them.',
    suspects: ['beatrix', 'ida', 'margit', 'odile', 'jonas', 'bram', 'maud', 'pell', 'silas', 'nell'],
    hows: HOWS, whys: WHYS,
    answer: { who: 'ida', how: 'struggle', why: 'wren' },
    reveal: function (ctx) {
      var S2 = ctx.S, acc = S2.accuse;
      var line = function (pl) {
        var a = acc[pl] || {};
        var who = S.npcs[a.who] ? S.npcs[a.who].name : 'no one';
        return S2.p[pl].name + ' names ' + who + ': ' + labelOf(HOWS, a.how).charAt(0).toLowerCase() + labelOf(HOWS, a.how).slice(1) + ' — ' + labelOf(WHYS, a.why).charAt(0).toLowerCase() + labelOf(WHYS, a.why).slice(1) + '.';
      };
      ctx.all('The square goes quiet while you each say your piece.\n\n' + line('A') + '\n' + line('B'));
      var a = acc.A.who === 'ida', b = acc.B.who === 'ida';
      if (a && b) ctx.all('Two witnesses, one name. A sound goes through the crowd like wind through the orchard. Margit takes one step toward her sister, and stops.');
      else if (a || b) ctx.all('One of you has named Ida. The law asks for two witnesses — but Ida doesn’t wait for the second.');
      else ctx.all('Neither of you says her name. It doesn’t matter. In the lantern light, Ida is already getting to her feet.');
      ctx.all(CONFESSION);
      ctx.act('set:confessed');
    }
  };

  // ================================================================ THE CHOICE & EPILOGUE
  var EPILOGUE = {
    all: 'You print everything.\n\nThe story runs on the front page under both your names — THE VILLAGE THAT KEEPS WHAT WE FORGET — and it tells the truth, all of it: the gloves and the keys and the clock one day behind, and what happened in the tower at midnight. Readers write in by the sackful. At the new moon, Odile draws Ambry onto the map, and the first people up the Old Road are a man and a woman from Hollin Moor, holding hands, carrying one small red mitten.',
    story: 'You print Ambry’s story — and you leave the last pages blank, one for each keeper, to fill in their own words.\n\nThey write slowly and carefully, the way keepers do. Ida writes hers in one sitting and doesn’t spare herself. The issue sells out twice. At the new moon, Odile draws Ambry onto the map, and the first people up the Old Road are a man and a woman from Hollin Moor, holding hands, carrying one small red mitten.',
    none: 'You print nothing. Some stories belong to the people in them.\n\nYou carry just one thing out of Ambry: the bottom half of page 61, dried and pressed flat in a notebook. You drive it to Hollin Moor yourselves and knock on a door with a red mitten painted on the mailbox. A week later, a car comes slowly up the Old Road. Ambry stays off the map, for now. Odile says she doesn’t mind — some places are better found than mapped.'
  };
  S.choices = {
    if: 'confessed',
    title: 'What will you print?',
    options: [
      { id: 'all', label: 'Print everything', sub: 'The whole truth, under both your names.' },
      { id: 'story', label: 'Print Ambry’s story — with a page for each keeper', sub: 'Let them tell their own parts, Ida included.' },
      { id: 'none', label: 'Print nothing', sub: 'Take page 61 to Hollin Moor yourselves.' }
    ],
    done: function (ctx) {
      var S2 = ctx.S, c = S2.choice.A;
      ctx.all(EPILOGUE[c] || EPILOGUE.story);
      ctx.all('Wren goes home. She is twelve and she has a great deal to say about it, and in the end she chooses both: Hollin Moor in the winter, and the Weather Steps every summer, waiting for the moment before rain.\n\nThe Council of Keepers meets for a long night, and decides that Ida will keep Ansel’s found things now, in the Bookbarn — every letter, ticket and pressed flower a book was ever trusted with — and that keeping them carefully is how she will say sorry, every day, for as long as it takes.');
      var extra = [];
      if (ctx.cond('margit_open')) extra.push('Margit and Ida speak again. It starts with one sentence, said up through the attic hatch, and it goes on from there.');
      if (ctx.cond('ellie')) extra.push('Somewhere, a girl named Ellie gets a letter about a balloon she let go when she was eight. It came down safe.');
      if (ctx.cond('solved:jigsaw')) extra.push('Hester frames the old village picture, signpost and all, and hangs it in the council chamber.');
      if (ctx.cond('solved:lark')) extra.push('On the first apple tree in the orchard, someone has re-cut two old words so they can be read again: REMEMBER US.');
      if (ctx.cond('profile:otto')) extra.push('Otto keeps his telescope trained on the Old Road for a month, just in case anybody else is coming.');
      if (extra.length) ctx.all(extra.join('\n\n'));
      ctx.all('And on the slate in the council chamber, under the vote, Beatrix chalks one more line: THE REPORTERS CAME, AND STAYED UNTIL IT WAS TRUE.\n\nNothing is true in Ambry until two have seen it. You both did.');
      ctx.act('ch:6 end');
    }
  };

  // ================================================================ WORLD VERBS, OPENINGS, THE HUSH
  S.verbs = {
    wave: [{ do: 'pset:waving', say: 'You wave both arms over your head, feeling slightly ridiculous.', see: '{me} waves both arms over their head.' }],
    play: [{ if: 'clue:lullaby', say: 'You whistle the midnight tune under your breath. It rocks back and forth like a cradle.' }, { say: 'You whistle a few notes of nothing in particular. Somewhere, Tamsin is probably catching it.' }],
    sleep: [{ say: 'Not now — there’s a story to chase.' }]
  };
  S.onStart = { say: 'Three days ago, a letter came for you on paper so thick it could stand up by itself. It invited you to a village called Ambry — which is not on any map — to write its first story, together with another reporter you have never met.\n\nThe bus left you here at dusk. Read your letter — the road letter, addressed THE ROAD. The other reporter has the river letter, and the other half of the directions.' };
  S.onJoin = { say: 'Three days ago, a letter came for you on paper so thick it could stand up by itself. It invited you to a village called Ambry — which is not on any map — to write its first story, together with another reporter you have never met.\n\nThe last ferry of the day put you ashore here at dusk. Read your letter — the river letter, addressed THE RIVER. The other reporter has the road letter, and the other half of the directions.' };
  S.hush = {
    lost: 'The Hush rolls in — thick white fog, the kind that makes Ambry forget itself for a while. You can’t see {them} anymore. Whatever you do now, you do on your own, until the fog lifts.',
    found: 'The Hush thins. Through the last of the fog, the world comes back together — and {them} with it.',
    alone: 'You are on your own in the Hush. Things you do will still count; {them} will catch up when the fog lifts.'
  };

  // Page 61, mended.
  S.items.page_top.combine = {
    page_bottom: { do: 'take:page_top take:page_bottom give:page61 clue:page61 sfx:paper', say: 'You lay the two halves edge to edge. The tear fits like a key in a lock, and for the first time you read the whole of page 61.', see: '{me} fits two torn halves of a page together and goes very still.' }
  };

  // Bag pictures (keepers-art.js item keys).
  var ART = {
    letter_a: 'envelope', letter_b: 'envelope', press_a: 'card', press_b: 'card', rain_card: 'card', jigsaw_piece: 'piece',
    sheet_a: 'sheet', sheet_b: 'sheet', almanac: 'book', weather_book: 'book', jonas_button: 'button', tower_key: 'bigkey',
    wool_scrap: 'scrap', ansel_hat: 'hat', hat_note: 'note', spectacles: 'spectacles', page_top: 'page', page_bottom: 'page',
    page61: 'page', windkey: 'windkey', oilcan: 'bottle', mayor_key: 'key', pell_key: 'key', grey_glove: 'glove',
    lantern_ida: 'lantern', slip: 'slip', tin: 'tin', index: 'ledger', bottle: 'bottle', balloon_note: 'balloon'
  };
  Object.keys(ART).forEach(function (id) { if (S.items[id] && !S.items[id].art) S.items[id].art = ART[id]; });

  // Items that are not anywhere yet (handed over later by people, holds or puzzles) start offstage,
  // so gone:item means used up, not merely not-yet-found.
  Object.keys(S.items).forEach(function (id) { if (!S.items[id].at) S.items[id].at = 'offstage'; });

  // ================================================================ WORDING FOR THE ENGINE AND THE PAGE
  S.ui = {
    accuseBanner: 'The square is waiting.',
    accuseKicker: 'The square',
    partnerWords: ['reporter', 'other reporter'],
    partnerRole: 'the other reporter',
    accuseWait: 'By Ambry’s law it needs two witnesses — your partner must make theirs.',
    accuseNote: 'In Ambry an accusation needs two witnesses — they don’t have to agree.',
    chooseDisagree: 'Nothing is printed in Ambry unless both sign.',
    chooseWould: 'would print',
    choseThey: 'has signed for',
    choseMe: 'You sign for',
    chooseNeeds: 'It needs {them}’s signature too.',
    chooseNote: 'Nothing is printed in Ambry unless both of you sign for the same thing.',
    sendHint: 'You can *send* it — in Ambry, lost things find whoever is missing them.',
    sendZone: 'in Ambry, lost things find whoever is missing them',
    loading: 'Opening the road to Ambry…',
    finding: 'Finding the way to Ambry…',
    inviteKicker: 'You are invited to Ambry',
    inviteBody: 'Another reporter has asked you to write this story with them. It’s a mystery for two: you’ll each find things the other can’t, and some things only work when you do them together.',
    offline: 'the Hush',
    offlineBanner: 'In the Hush — no connection. Keep playing; {them} will catch up when it lifts.',
    offlineDot: 'No connection — in the Hush. Your moves are kept and sent later.',
    partnerAway: 'in the Hush',
    stay: 'Stay in Ambry',
    endButton: 'The epilogue',
    told: 'The story is told.',
    endPortrait: 'wren',
    nameA: 'Reporter One',
    nameB: 'Reporter Two'
  };

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.ambry = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
