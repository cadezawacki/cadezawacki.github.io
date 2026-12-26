/* Dead Air — a one-player mystery for the Keepers engine, with a scripted partner.
 *
 * Radio Wexley, eighteen floors up in the Wexley Hotel, on a Friday night in January 1953, with
 * the city snowed shut below. At midnight the station's mystery serial, The Night Clerk, goes out
 * live; at seventeen minutes past twelve its star, Desmond Vail, slurs, sways and goes down at the
 * microphone, on the air. The player (A) is the show's young script editor, free to roam the
 * studios, the roof and the hotel floor below. B is Midge, the sound-effects engineer, played by
 * keepers-bot.js from S.bot: she has to keep the station on the air, so she stays in the control
 * booth and its tape room, and works the case from there — the talkback, her program log, the
 * effects table, the tower floodlight, the air-check disc and her own sharp ears.
 *
 * Five chapters and an epilogue: Stand By (the cut, the pages, the tea); Dead Air (back on the
 * line, finish the episode together); The Cup at Mic One; The Air-Check; Off the Record (two lies
 * caught, a bottle in the snow, the man who really wrote the show) — then the accusation in
 * Studio A, and a choice about what to do with the truth.
 *
 * Who: Winnie Tullow, the organist. How: she put her own record on the organ's turntable to free
 * her hands, and stirred her sleeping draught (chloral) into Desmond's cup at mic one while he was
 * out for his smoke. Why: the show was her late husband Walter's, bought for fifty dollars a script,
 * and at one o'clock Desmond was to sign it to the network as its creator.
 *
 * UMD: window.__KeepersStories.deadair in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'deadair', v: 1, players: 1,
    title: 'Dead Air',
    kicker: 'A poisoning on the midnight broadcast',
    blurb: 'Midnight at Radio Wexley, eighteen floors above a city buried in snow. The star of the station’s mystery serial goes down at the microphone in the middle of the show — and while Midge keeps the station on the air from the booth, it’s up to you to find out who put him there.',
    start: { A: 'script', B: 'booth' },
    startItems: { A: ['script'], B: ['program_log', 'cue_sheet'] },
    selfWatch: false,
    sendText: 'You roll {item} into a brass carrier and drop it into the script tube. It goes thunking off through the walls toward {them}.',
    recvText: '{item} drops out of the script tube in a brass carrier, with a clunk — from {me}.',
    watchText: 'You lean on the wall where you can see {npc}’s face and hands, and say nothing at all.',
    waitText: 'You wait. Somewhere a radiator knocks. The snow goes on falling past the windows, without a sound, as if somebody had turned it down.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words: *look* (*l*), *examine* (*x*) something, *read*, *take*, *drop*, *open*, *use*, *inventory* (*i*), directions (*north* or *n*, *south*, *east*, *west*, *northeast*, *up*, *down*…), *go to* a place, *talk to* someone, *ask* someone *about* something, *show* a thing *to* someone, *give*, *send* (the script tube reaches Midge anywhere), *watch* someone, *search*, *listen*, *smell*, *wait*, *hint*. Start a line with a quote mark (*"hello*) to talk to Midge in the booth. When one of you asks the questions and the other *watches* the same person, the watcher catches their tells. Some things take two pairs of hands at once.'
  };

  S.areas = { station: 'Radio Wexley · the eighteenth floor', roof: 'The roof', hotel: 'The Wexley Hotel · the seventeenth floor' };

  S.chapters = [
    { title: 'Stand By', sub: 'Twenty minutes to midnight', music: 'evening', time: 'night', date: '1953-01-16', clock: '23:40', until: '23:59' },
    { title: 'Dead Air', sub: 'Seventeen minutes past twelve', music: 'tension', time: 'night', date: '1953-01-17', clock: '00:17', until: '00:30',
      intro: '“We’re off the line,” Midge says, very calmly, with both hands flat on the console. “Not my board. Upstream.”\nEverything happens at once. Hollis is out in the hall on the telephone, shouting for the hotel doctor. The doctor comes up the fire stairs in his slippers, and between them they carry Desmond to the green-room couch, gray in the face, breathing. Winnie stands in the studio doorway with her hands pressed together, and Teddy is nowhere at all.\nHollis comes back to the booth door, white to the lips.\n@hollis: Garvey from the network is listening in New York. If Radio Wexley stays off the air, there is no Night Clerk on Meridian — there is no Night Clerk, period. Get us back on the line. And then somebody has to finish this episode, and you’re the only one who knows the script.' },
    { title: 'The Cup at Mic One', sub: 'Half past twelve', music: 'mystery', time: 'night', date: '1953-01-17', clock: '00:31', until: '01:15', step: 2,
      intro: 'At half past twelve the network takes the line for its midnight news from New York, and for the first time in an hour nobody at Radio Wexley has anything to do.\nIn the green room the hotel doctor snaps his bag shut. Desmond is breathing, he says, and his heart — which is bad, and has been for two years, and nobody was supposed to know — is holding. “But this is no drunk. This man has been drugged.”\nDownstairs the night manager reports that the streets are shut: the plows can’t get through until dawn, and neither can the police. Nobody leaves the building, and nobody comes in. Which makes it all the stranger that Desmond’s wife — Mrs. Vivian Vail, in a fur hat — is sitting by the green-room couch, having come from nowhere at all.\n@hollis: Find out what happened to him. Before the morning papers decide for us.' },
    { title: 'The Air-Check', sub: 'A quarter past one', music: 'intrigue', time: 'night', date: '1953-01-17', clock: '01:16', until: '02:00', step: 2,
      intro: 'A quarter past one. The network’s all-night records are coming down the line, and the snow hasn’t stopped. Teddy comes down off the roof at last, blue with cold, and Midge sits him at the announcer’s mic in the booth to read the station breaks — something to do with his hands.\nSomewhere in this building is a sixteen-inch disc with every sound of tonight’s broadcast cut into it. And somewhere a woman in a fur hat made a telephone call that doesn’t add up.' },
    { title: 'Off the Record', sub: 'Two in the morning', music: 'night', time: 'night', date: '1953-01-17', clock: '02:05', until: '04:50', step: 3,
      intro: 'Two o’clock. The snow has thinned to a fine hissing dust. In the booth Teddy reads the station break in a voice like a hospital corridor, and Winnie comes in with a tray — a pot of tea and three cups, the way she has every night since the war.\n@winnie: Something hot, for the workers.\nIn the green room, Desmond has opened his eyes.' },
    { title: 'Epilogue', sub: '', music: 'epilogue', time: 'dawn', date: '1953-01-17', clock: '05:00' }
  ];
  S.clock = { step: 1 };
  S.calendar = [
    { date: '1939-10-06', label: 'The Night Clerk, No. 1, goes out on Radio Wexley', if: 'clue:walter' },
    { date: '1941-03-11', label: 'Walter Tullow dies', if: 'clue:walter' },
    { date: '1953-01-16', label: 'Friday midnight: The Night Clerk, No. 612, “The Guest in Room Thirteen,” live' },
    { date: '1953-01-17', label: 'One o’clock: Desmond Vail was to sign with the Meridian Network', if: 'clue:network_deal' },
    { date: '1953-01-17', label: 'Dawn: the plows come through — and the police', if: 'ch>=2' }
  ];

  // ================================================================ WHO IS WHERE
  // One place to say where everybody is, used by the npcs' `loc` and by Midge's conditions.
  var WHERE = {
    desmond: function (St) { return St.flags.finale ? 'studio' : St.ch === 0 ? 'studio' : 'green'; },
    hollis: function (St) { return St.flags.finale ? 'studio' : St.ch === 0 ? 'booth' : 'hall'; },
    teddy: function (St) { return St.flags.finale ? 'studio' : St.ch === 0 ? 'green' : St.ch <= 2 ? 'roof' : 'booth'; },
    winnie: function (St) { return St.flags.finale ? 'studio' : St.ch === 0 ? 'green' : St.ch === 1 ? 'studio' : St.ch === 4 ? 'booth' : 'green'; },
    vivian: function (St) { return St.flags.finale ? 'studio' : St.ch === 0 ? null : 'green'; },
    pruitt: function (St) { return St.flags.finale ? 'studio' : 'suite'; }
  };
  function locOf(id) {
    return ['studio', 'booth', 'hall', 'green', 'roof', 'suite'].map(function (r) { return { if: function (St) { return WHERE[id](St) === r; }, room: r }; });
  }

  // ================================================================ ROOMS
  var NOEXIT = [{ say: 'No way through there. (The ways out of a room are listed at the end of a *look*.)' }];
  S.rooms = {
    script: {
      name: 'The Script Room', short: 'Script Room', area: 'station', pos: [1.4, 3.6], amb: 'room', surface: 'wood',
      nouns: 'script room, scripts room, writers room, office, your office',
      desc: [
        { if: 'ch=0', say: 'A narrow room with one tall window full of falling snow, two desks pushed back to back, and your typewriter with a sheet still in it. Old scripts stand in stacks along the wall like a city skyline, a week of The Night Clerk to every stack. By the door is the brass hatch of the script tube, which goes thunk-thunk through the walls to every room on the floor. Hollis has left a note on your typewriter in red pencil. The station hall is north.' },
        { say: 'The script room, with its stacks of old episodes and your typewriter, gone cold. The note from Hollis is still on it — WE ARE 40 SECONDS LONG — as if that were the worst thing that could happen tonight. The snow goes on past the tall window. The hall is north.' }
      ],
      exits: { n: 'hall' },
      noexit: NOEXIT,
      listen: [{ if: 'ch=0', say: 'The typewriter’s bell, cooling. Snow ticking at the glass. Through the wall, very faintly, somebody running a scale on the studio organ.' }, { say: 'The radiator knocking. Somebody on a telephone down the hall, saying “doctor” too loudly.' }],
      smell: 'Carbon paper, cold coffee, and the radiator’s hot dust.'
    },
    hall: {
      name: 'The Station Hall', short: 'Hall', area: 'station', pos: [1.4, 2.4], amb: 'room', surface: 'wood',
      nouns: 'hall, station hall, reception, front hall, hallway, landing',
      desc: [
        { if: 'ch=0', say: 'Radio Wexley’s front hall: a curved reception desk with nobody behind it at this hour, framed photographs of the station’s stars going back to the crystal-set days, and a red ON THE AIR sign over the studio door, dark for now. Studio A is north, the control booth northeast, the green room east, the record library west and your script room south. In the corner an iron stair climbs up to the transmitter on the roof; behind a fire door, the stairs go down to the hotel’s seventeenth floor.' },
        { if: 'ch=1 !on_line', say: 'The ON THE AIR sign over the studio door has gone dark. Hollis has dragged the reception telephone to the end of its cord and is talking into it with his eyes shut. Studio A is north, the booth northeast, the green room east, the record library west, your script room south; the iron stair climbs up to the transmitter, and the fire stairs go down to the seventeenth floor.' },
        { say: 'The station hall, under the red glow of the ON THE AIR sign. Photographs of Radio Wexley’s stars look down from the walls, Desmond’s among them, twenty years younger and very pleased with himself. Studio A is north, the booth northeast, the green room east, the record library west, your script room south; the iron stair climbs up to the transmitter, and the fire stairs go down to the seventeenth floor.' }
      ],
      exits: { n: 'studio', ne: 'booth', e: 'green', w: 'library', s: 'script', u: 'stair', d: 'corridor' },
      noexit: NOEXIT,
      listen: [{ if: 'ch>=1 !finale', say: 'Hollis on the telephone: “…no, the network … no, the doctor says … yes, Mr. Garvey. Yes. Yes.”' }, { say: 'The hum of the building. The sign over the studio door buzzes faintly, the way neon does.' }],
      smell: 'Floor wax, and somebody’s cigar from about 1948.'
    },
    studio: {
      name: 'Studio A', short: 'Studio A', area: 'station', pos: [1.4, 1.2], amb: 'room', surface: 'wood',
      nouns: 'studio, studio a, the studio, broadcast studio',
      desc: [
        { if: 'ch=0', say: 'A big hushed room lined with pale perforated board that swallows every sound the moment it’s made. Two microphones on chrome stands stand side by side in the middle of the floor: mic one, Desmond’s, with his script stand and a little side table for his cup — and mic two, for the announcer. In the far corner a tall canvas screen hides the organ. The booth’s long window looks in from the east, and the studio door, south, squeaks.' },
        { if: 'ch=1 !show_done', say: 'Mic one’s stand is back on its feet, its cable kinked where it fell; Desmond’s script is scattered across the floor in a fan.[[cup| The cup still stands on the little side table, an inch of tea in it.]] Behind the canvas screen in the corner the organ breathes, waiting. Through the long window, Midge at her console, headphones on. The door to the hall is south; the booth is east.' },
        { say: 'Studio A, quiet as cotton. Mic one and mic two side by side in the middle of the floor, and Desmond’s little side table; in the corner, the tall canvas screen around the organ, and on the wall by it the station chimes. Through the long window, Midge at her console. The door to the hall is south; the booth is east.' }
      ],
      exits: { s: 'hall', e: 'booth' },
      items: ['cup', 'honey_tin', 'disc_nine'],
      noexit: NOEXIT,
      listen: [{ if: 'ch=1 !show_done', say: 'Nothing. That’s the point of Studio A. Even your own breathing sounds borrowed.' }, { say: 'Nothing at all — the walls drink it. Then, from the booth speaker, faint as a shell: a record playing for the city.' }],
      smell: [{ if: 'ch>=1', say: 'Desmond’s cigarette smoke, still on the air from the commercial — and something under it by mic one, sharp and medicinal, like a clinic.' }, { say: 'Desmond’s hair oil, and warm tubes.' }]
    },
    booth: {
      name: 'The Control Booth', short: 'Booth', area: 'station', pos: [2.8, 1.2], amb: 'static', surface: 'wood',
      nouns: 'booth, control booth, control room, the booth',
      desc: [
        { if: 'ch=1 !on_line', say: 'The booth is warm with tubes and loud with nothing: every needle on Midge’s console lies flat. The long window looks into Studio A, at mic one’s fallen stand. Along the side wall stands the effects table — a door on hinges, a gravel box, a thunder sheet, a desk bell, coconut shells — and by the window, a heavy switch marked TOWER LIGHT. Studio A is west, the tape room east, the hall southwest.' },
        { say: 'A narrow room full of dials and warm with tubes. Midge’s console runs the length of the long window into Studio A: rows of black knobs, the line meter with its trembling needle, a clock with a red sweep hand. Along the side wall stands the effects table — a door on hinges, a gravel box, a thunder sheet, a desk bell, coconut shells — and by the window a heavy switch marked TOWER LIGHT, and a telephone by the door. Studio A is west, the tape room east, the hall southwest.' }
      ],
      exits: { w: 'studio', sw: 'hall', e: 'taperoom' },
      noexit: NOEXIT,
      listen: [{ if: 'ch=1 !on_line', say: 'The hiss of an open line with nothing on it. It’s the loudest sound you’ve ever heard.' }, { say: 'The booth monitor, turned low: a dance band from the network’s all-night records. Midge humming along a quarter-tone flat.' }],
      smell: 'Hot tubes, Midge’s peppermints, and the burnt-dust smell of electricity working hard.'
    },
    taperoom: {
      name: 'The Tape Room', short: 'Tape Room', area: 'station', pos: [4.2, 1.2], amb: 'room', surface: 'wood',
      nouns: 'tape room, taperoom, disc room, transcription room',
      desc: 'A closet of a room: two transcription turntables as big as cartwheels, a disc cutter under a glass lid, a pair of new tape machines the station is still a little afraid of, and shelves of discs in brown sleeves to the ceiling. The booth is west.',
      exits: { w: 'booth' },
      noexit: NOEXIT,
      listen: 'The cutter’s motor ticking as it cools. A tape machine idling, its reels not quite still.',
      smell: 'Lacquer shavings — a little like nail polish — and machine oil.'
    },
    green: {
      name: 'The Green Room', short: 'Green Room', area: 'station', pos: [2.8, 2.4], amb: 'room', surface: 'wood',
      nouns: 'green room, greenroom, lounge, sitting room',
      desc: [
        { if: 'ch=0', say: 'A small sitting room with a sagging couch, a mirror ringed with bulbs, a hot plate with a kettle on it, and a window running with snow. A knitting bag sits on the arm of the couch, and a hand-lettered card over the hot plate says WINNIE’S KETTLE. The hall is west.' },
        { if: 'ch<=3', say: 'Desmond lies on the sagging couch under a hotel blanket, gray and still, his breath slow and loud. The doctor’s bag stands open on the floor. The mirror bulbs have been switched off; the only light is the hot plate’s red coil and the snow at the window. The hall is west.' },
        { say: 'Desmond is propped on the couch under his hotel blanket, eyes open now, looking at the ceiling as if it had written him a bad review. The hot plate ticks. The hall is west.' }
      ],
      exits: { w: 'hall' },
      items: ['thermos'],
      noexit: NOEXIT,
      listen: [{ if: 'ch>=1', say: 'Desmond’s breathing, slow and heavy. The kettle beginning to think about it.' }, { say: 'The kettle muttering on the hot plate. Somebody running lines under their breath: “…smooth as a Merriweather’s… smooth as a…”' }],
      smell: 'Tea, honey, lemon, violet water, and the hot-plate smell of burnt sugar.'
    },
    library: {
      name: 'The Record Library', short: 'Library', area: 'station', pos: [0, 2.4], amb: 'room', surface: 'wood',
      nouns: 'library, record library, records, record room',
      desc: 'Floor-to-ceiling shelves of records in brown sleeves, each with a typed card, and a long table with a listening turntable. By the door is a row of staff cubbies with names on them; the organist’s, TULLOW, is stuffed with music. The hall is east.',
      exits: { e: 'hall' },
      noexit: NOEXIT,
      listen: 'Nothing but the shelves settling. Ten thousand records, all holding their breath.',
      smell: 'Cardboard sleeves and shellac — like the inside of a very old trunk.'
    },
    stair: {
      name: 'The Transmitter Stair', short: 'Stair', area: 'station', pos: [0, 1.2], amb: 'wind', surface: 'gravel',
      nouns: 'stair, transmitter stair, iron stair, stairs, landing',
      desc: [
        { if: 'ch=1 !solved:patch', say: 'An iron stair rattles up the inside of the wall to the roof. On the landing halfway up is the station’s patch bay — a black panel of jacks where the program line leaves the building — and its cords hang ripped out and swinging. Snow blows in under the roof door above. Up is the roof; down, the hall.' },
        { say: 'An iron stair rattling up the inside of the wall to the roof. On the landing halfway up is the station’s patch bay: a black panel of jacks and looping cords where the program line leaves the building for the transmitter. Snow blows in under the roof door above. Up is the roof; down, the hall.' }
      ],
      exits: { u: 'roof', d: 'hall' },
      items: ['scarf'],
      noexit: NOEXIT,
      listen: 'The wind, trying the roof door. The stair ticking as it cools.',
      smell: 'Cold iron, snow, and the ozone tang of the transmitter up above.'
    },
    roof: {
      name: 'The Roof', short: 'Roof', area: 'roof', pos: [0, 0], amb: 'snow',
      nouns: 'roof, rooftop, the roof, top',
      desc: [
        { if: 'clue:bottle', say: 'The top of the Wexley Hotel in the snow. The aerial tower climbs into the dark, its red warning lamp a smear overhead. The drift along the parapet is dug through where you searched it. The transmitter shed hums to the east; the stair door is down.' },
        { say: 'The top of the Wexley Hotel, in a blizzard. The station’s aerial tower climbs into the dark, its red warning lamp a smear in the snow, and a big floodlight bolted to its first crosspiece stares down at nothing, switched off. The city is gone; there is only the snow, the wind, and the low parapet all round the edge, with a drift banked knee-deep against it. A tin shed hums to itself to the east: the transmitter. The stair door is down.' }
      ],
      exits: { d: 'stair', e: 'shed' },
      noexit: [{ say: 'Past the parapet there is eighteen floors of nothing, full of snow. Not that way.' }],
      listen: 'Wind. The aerial’s guy wires singing one long note. Far below, nothing — the city has stopped.',
      smell: 'Snow, which smells of nothing and cold, and coal smoke from somewhere far away.'
    },
    shed: {
      name: 'The Transmitter Shed', short: 'Shed', area: 'roof', pos: [1.4, 0], amb: 'static', surface: 'wood',
      nouns: 'shed, transmitter shed, transmitter room, tin shed',
      desc: 'A tin shed, hot as a kitchen, nearly filled by the transmitter: a steel cabinet the size of a wardrobe, tubes glowing orange behind mesh, meters ticking. Everything in here hums, including your teeth. The roof is west.',
      exits: { w: 'roof' },
      noexit: NOEXIT,
      listen: 'A hum you feel in your fillings. Relays clicking like knitting needles.',
      smell: 'Hot metal and ozone — the smell after lightning.'
    },
    corridor: {
      name: 'The Seventeenth-Floor Corridor', short: 'Corridor', area: 'hotel', pos: [2.8, 3.6], amb: 'room',
      nouns: 'corridor, seventeenth floor, hotel corridor, 17th floor, hallway below',
      desc: 'A hotel corridor of a kind the station can’t afford: red carpet, brass sconces, numbered doors. By the elevator there’s a house phone[[little_shelf| on a little shelf]], and beside it the brass mouth of the hotel’s pneumatic tube. Suite 1701 is east. The fire stairs go back up to the station.',
      exits: { e: 'suite', u: 'hall' },
      noexit: NOEXIT,
      listen: 'Somebody’s radio behind a door, tuned to Radio Wexley: the all-night records. The elevator cables creaking in the shaft.',
      smell: 'Carpet shampoo and hothouse lilies.'
    },
    suite: {
      name: 'Suite 1701', short: 'Suite 1701', area: 'hotel', pos: [4.2, 3.6], amb: 'city', surface: 'wood',
      nouns: 'suite, suite 1701, 1701, pruitts suite, agency suite',
      desc: 'The agency’s suite: deep chairs, a bar cart, a big radio in a walnut cabinet, and a window full of snow. On the desk, a silver ice bucket, a gold lighter, and a neat stack of papers squared off with the edge of a ruler. The corridor is west.',
      exits: { w: 'corridor' },
      noexit: NOEXIT,
      listen: 'The walnut radio, low: Radio Wexley’s station break, in Teddy’s voice. Ice settling in the bucket.',
      smell: 'Cigarette smoke, good whiskey, and somebody’s expensive shaving soap.'
    }
  };

  // ================================================================ TEXTS
  var NOTE_TEXT = 'Hollis’s red pencil, pressed hard: WE ARE 40 SECONDS LONG. CUT IT. GARVEY IS LISTENING. — H.';
  var SCRIPT_TEXT = 'THE NIGHT CLERK — No. 612 — “The Guest in Room Thirteen.” Starring Desmond Vail. Live, midnight to 12:30, for Merriweather’s Honey Drops. Across the top, in Hollis’s red pencil: WE ARE 40 SECONDS LONG. Nine passages are bracketed in pencil as possible cuts, each with its running time in the margin. (*cut script* to choose your three.)';
  var LAST_SCENE = 'The last page of the script, the scene that never went out:\n“The night clerk didn’t ring for the elevator. He took the stairs instead, every step complaining under him. Room Thirteen’s door groaned open on its one bad hinge. Down in the lobby, the clock cleared its throat, once. On the nightstand, ice settled in a glass. Outside, the sky broke in half — and somewhere far below, somebody rang for the night clerk. Snow fell past the window without a sound.”';
  var CUE_TEXT = 'Midge’s cue sheet for No. 612, in square capitals:\nCUE 11 — STEPS (the open).\nCUE 12 — DOOR, in “her sister in the old country.”\nCUE 13 — PAGES, in “the register, page by page.”\nCUE 14 — CLOCK, in “the lobby clock.”\nCUE 15 — PHONE (act two).\nAnd at the bottom, underlined twice: SPONSOR LINES ARE NEVER CUT. NEVER. — M.';
  var LOG_TEXT = 'Midge’s program log, ruled in columns, every entry to the second:\n11:59:50 Chimes. Theme (organ, live).\n12:00:10 Open — D.V. at mic 1.\n12:08:00 Break — Merriweather’s. T.B. at mic 2. Organ under.\n12:08:05 Studio door x2 — D.V. out (smoke).\n12:08:40 Organ thin. Tick?? Disc 9?\n12:09 Booth phone — Mrs. Vail for D.V. Told her he’s on the air.\n12:10:50 Studio door x2 — D.V. back. Sip. “Ahh.”\n12:11 Act two.\n12:15 D.V. slurring.\n12:17 D.V. DOWN. Dead air 0:04.\n12:17:10 OFF LINE — upstream!';

  // ================================================================ ITEMS
  // Bag pictures are this story's own (keepers-art-deadair.js).
  var CUT_RULES = [
    { if: 'solved:cut', say: 'Your three cuts are struck through in red already: forty seconds, exactly. Hollis will kiss you or kill you, and he hasn’t decided which.' },
    { if: 'ch>=1', say: 'Too late for cuts now.' },
    { do: 'puzzle:cut', say: 'You uncap the red pencil and look over the nine bracketed passages. Three of them have to go — forty seconds, exactly, not a breath more or less.' }
  ];
  var CUES_RULES = [
    { if: 'solved:cues', say: 'Midge has her cues: footsteps, door, clock, glass, thunder, bell. All you have to do now is read.' },
    { if: 'ch=0', say: 'Midge has the cues for tonight already. Your job is the cut.' },
    { if: 'ch>=2', say: 'The episode’s over. Midge has put her cue sheets away.' },
    { do: 'puzzle:cues', say: 'The last scene has no cues marked — Desmond always gave Midge his effects at the read-through, from memory. You’ll have to pull them out of his words, in order, and send them down the tube.' }
  ];
  var ONAIR_RULES = [
    { if: 'ch=0', say: 'Not yet — that’s Desmond’s microphone, and Desmond’s show. He’s standing right here, glaring at you.' },
    { if: 'ch>=2', say: 'The episode is finished. Mic one is just a microphone again.' },
    { if: '!on_line', say: 'The line meter in the booth is flat on zero. You could read the whole thing to an empty city. First get the station back on the line — the patch bay, on the transmitter stair.' },
    { if: '!solved:cues', say: 'Midge’s voice crackles out of the talkback: “Not yet! I can’t run effects blind — mark me the cues for the last scene and send them down.” (*write cues*)' },
    { do: 'hold:onair:read' }
  ];
  var PLAY_ACETATE = [
    { if: 'acetate_played', do: 'puzzle:aircheck', say: 'The air-check goes round again; you know every crackle of it now.' },
    { if: '!in:taperoom', say: 'You need a transcription table to play a sixteen-inch disc — there are two in the tape room, by the booth.' },
    { do: 'set:acetate_played', all: 'The disc goes onto the big transcription table, the needle drops, and over the talkback the broadcast plays back, every sound of it: the chimes, the theme, Desmond’s voice. Then 12:08. The commercial. Teddy, close and warm: “Smooth as a Merriweather’s…” — and under Teddy, the small sounds nobody in the booth was listening for.\nNot everything on a disc is a voice.',
      then: function (ctx) { ctx.puzzle('aircheck', 'A'); } }
  ];
  S.items = {
    script: {
      name: 'shooting script', nouns: 'script, shooting script, episode, night clerk script, the guest in room thirteen, last scene', art: 'radioscript',
      keep: [{ say: 'You hang on to the shooting script. It’s the only clean copy, and you’ll want it.' }],
      desc: [
        { if: 'ch=1 !show_done', say: LAST_SCENE + '\n(Midge needs those sounds in order: *write cues*. Then, at mic one, *read script*.)' },
        { if: 'ch>=2', say: 'The shooting script of No. 612, finished on the air by you at twenty-nine minutes past twelve. Somebody has written across the top in pencil, in Midge’s capitals: NOT BAD.' },
        { if: 'solved:cut', say: 'THE NIGHT CLERK — No. 612 — “The Guest in Room Thirteen.” Your three cuts are struck through in red: the rain on the revolving door, the elevator joke, and the night of the fire. Forty seconds, exactly.' },
        { say: SCRIPT_TEXT }
      ],
      verbs: {
        cut: CUT_RULES, edit: CUT_RULES, trim: CUT_RULES, shorten: CUT_RULES,
        write: [{ if: 'ch=0', then: CUT_RULES }, { then: CUES_RULES }], mark: [{ if: 'ch=0', then: CUT_RULES }, { then: CUES_RULES }],
        use: [{ if: 'ch=0', then: CUT_RULES }, { if: 'in:studio ch=1', then: ONAIR_RULES }, { then: CUES_RULES }],
        read: [{ if: 'in:studio ch=1 !show_done', then: ONAIR_RULES }, { if: 'ch=1 !show_done', say: LAST_SCENE + '\n(Midge needs those sounds in order: *write cues*. Then, at mic one, *read script*.)' }, { if: 'ch=0 !solved:cut', say: SCRIPT_TEXT }, { if: 'ch=0', say: 'Your three cuts are struck through in red: the rain on the revolving door, the elevator joke, and the night of the fire. Forty seconds, exactly.' }, { say: 'The shooting script of No. 612. You know it by heart now. You’ll know it by heart when you’re ninety.' }]
      }
    },
    cue_sheet: {
      name: 'cue sheet', nouns: 'cue sheet, cues, effects list, cue list, sound cues', art: 'cuesheet',
      desc: CUE_TEXT,
      verbs: { write: CUES_RULES, mark: CUES_RULES, use: [{ if: 'ch=0', then: CUT_RULES }, { then: CUES_RULES }] }
    },
    program_log: {
      name: 'program log', nouns: 'program log, log, log book, midges log, clipboard', art: 'clipboard',
      keep: [{ say: 'Midge’s log never leaves Midge. It’s a federal document, she says, and also hers.' }],
      desc: [
        { if: 'ch>=2', do: 'clue:program_log', say: LOG_TEXT },
        { if: 'ch=1', say: 'Midge’s program log, ruled in columns, every entry to the second, up to 12:17:10 — OFF LINE — UPSTREAM! — underlined so hard the pencil went through.' },
        { say: 'Midge’s program log, ruled in columns, ready for midnight: CHIMES. THEME. OPEN. Nothing written past 11:59 yet.' }
      ]
    },
    carbon: {
      name: 'carbon copy', nouns: 'carbon, carbon copy, cuts, copy of the cuts, flimsy', art: 'carbon',
      desc: 'A blurred purple carbon of your three cuts, for the booth: the rain on the revolving door, the elevator joke, the night of the fire. Forty seconds. Midge needs it to run her cues on time.'
    },
    pages: {
      name: 'revised pages', article: 'some', nouns: 'pages, revised pages, revisions, new pages, desmonds pages', art: 'bluepages',
      desc: 'Desmond’s copy of tonight’s revised pages, typed clean on blue paper, with your three cuts gone from them as if they had never been written.'
    },
    thermos: {
      name: 'thermos', nouns: 'thermos, flask of tea, vacuum flask, green thermos, desmonds thermos, tea', art: 'thermos',
      desc: [
        { if: 'ch>=2', say: 'Desmond’s dented green thermos. You unscrew the cup: tea, gone lukewarm, with honey and lemon in it. It smells of nothing but tea.' },
        { say: 'A dented green thermos, warm to the touch, with a strip of tape on it lettered D.V. in a neat, old-fashioned hand. Winnie makes his tea in it every night: honey and lemon.' }
      ],
      verbs: {
        open: 'You unscrew the cap. Steam, honey, lemon. You screw it back on before anybody sees you sniffing Desmond’s tea.',
        smell: 'Tea, honey, lemon. Nothing else.',
        drink: 'Better not. It’s Desmond’s, and it’s evidence of something, or of nothing.'
      }
    },
    cup: {
      name: 'china cup', nouns: 'cup, china cup, teacup, desmonds cup, tea cup, mug', art: 'chinacup',
      take: [
        { if: 'ch=0 here:desmond', say: '@desmond: Hands off my cup, darling. That cup has been at mic one since 1946.' },
        { if: 'ch=0', say: 'That is Desmond’s cup, and it has been at mic one since 1946. You leave it there.' },
        { if: 'ch=1', say: 'Leave it for now. There’s a show to finish — and nobody should touch that cup without thinking first.' },
        { do: 'give:cup', say: 'You lift Desmond’s cup off the side table by its handle, carefully, the way you’ve seen detectives do it in the pictures.' }
      ],
      desc: [
        { if: 'ch>=2', do: 'clue:dregs', say: 'Desmond’s china cup, white with a gold rim, the one he drank from after the commercial. An inch of cold tea is left — and at the bottom, a gritty white film that doesn’t belong in tea, and a sharp, medicinal smell, like a clinic.' },
        { if: 'ch=1', say: 'Desmond’s cup, still on its side table with an inch of tea in it. It survived the fall; Desmond didn’t, quite.' },
        { if: 'cup_poured', say: 'Desmond’s china cup, white with a gold rim, filled to the brim with tea from his thermos and steaming gently on its little table by mic one. He drinks it after the commercial. The listeners write in about it.' },
        { say: 'An empty china cup, white with a gold rim, on the little side table by mic one, waiting for Desmond’s tea.' }
      ],
      verbs: {
        smell: [{ if: 'ch>=1', say: 'Under the honey and lemon: something sharp and chemical, like the inside of a doctor’s bag. Your nose wrinkles all by itself.' }, { say: 'Nothing yet. It’s empty, or it’s just tea.' }],
        drink: 'Absolutely not.', eat: 'Absolutely not.'
      }
    },
    honey_tin: {
      name: 'tin of honey drops', nouns: 'honey drops, tin, lozenges, drops, honey drop, merriweathers, lozenge tin', art: 'honeytin',
      take: [{ if: 'ch=0', say: '@desmond: My Honey Drops! I take one at every commercial. It’s in my contract — literally, darling, page four.' }, { do: 'give:honey_tin', say: 'You pocket the little yellow tin of Honey Drops.' }],
      desc: 'A flat yellow tin: MERRIWEATHER’S HONEY DROPS — “SMOOTH AS A MERRIWEATHER’S.” Inside, four amber lozenges in wax paper, smelling of honey and menthol. Four are missing.'
    },
    disc_nine: {
      name: 'organ record', nouns: 'disc nine, disc 9, comfort sting, record, organ record, winnies record', art: 'record',
      take: [{ if: 'ch<=1', say: 'That’s Winnie’s record, on Winnie’s turntable. Leave it where it is.' }, { do: 'give:disc_nine', say: 'You lift the record off the organ’s little turntable by its edges.' }],
      desc: 'A ten-inch record in a plain sleeve, lettered in a neat old-fashioned hand: DISC 9 — COMFORT STING — W.T. Two minutes of soft organ, recorded years ago. There’s a fine scratch near the start, the kind that ticks once every time the record goes round.'
    },
    scarf: {
      name: 'maroon scarf', nouns: 'scarf, maroon scarf, teddys scarf, muffler, wool scarf', art: 'scarf', hidden: 'ch<1',
      desc: 'A long maroon-and-gold college scarf, frayed at one end, snarled with three patch cords where it caught on the jacks. Teddy wore it all evening, flung over one shoulder like a poet.',
      onTake: [{ do: 'clue:patch' }]
    },
    flask: {
      name: 'hip flask', nouns: 'flask, hip flask, rye, whiskey flask', art: 'hipflask',
      desc: 'A dented silver hip flask, engraved T.B. — FROM THE CLASS OF ’48. Inside: cheap rye, about a third of it.',
      verbs: { drink: 'Not tonight.', smell: 'Rye. Cheap rye. Nothing chemical about it — except the rye itself.', open: 'Rye. Cheap rye.' }
    },
    audition_disc: {
      name: 'audition disc', nouns: 'audition disc, audition, teddys disc, ten inch disc, brown sleeve', art: 'sleeve',
      desc: 'A ten-inch disc in a brown sleeve, addressed in careful ink: “TEDDY BRISCO — AUDITION — for Mr. Garvey, Meridian Network, personal.” Inside, in pencil: “The Night Clerk, scene 3, read by T. Brisco. I can do the voice.”'
    },
    acetate: {
      name: 'air-check disc', nouns: 'air-check, aircheck, air check, acetate, air-check disc, lacquer, client copy, sixteen inch disc, the disc', art: 'lacquer',
      desc: 'Sixteen inches of black lacquer on aluminum, cut in the booth tonight as the show went out: THE NIGHT CLERK No. 612 — CLIENT AIR-CHECK — MERRIWEATHER’S. Every sound that went out over the air is in those grooves.',
      verbs: { play: PLAY_ACETATE, use: PLAY_ACETATE, listen: PLAY_ACETATE }
    },
    contract_letter: {
      name: 'sponsor’s letter', nouns: 'letter, merriweathers letter, morals clause, clause, contract letter, sponsor letter', art: 'agencyletter',
      desc: 'Heavy cream paper, the Merriweather’s bee in the corner: “…Under paragraph 11 of the agreement (conduct of the artist), the sponsor hereby gives notice of termination, effective upon broadcast of any material reflecting discredit upon the sponsor’s product…” Dated tomorrow. Signed already. Only the reason is left blank.'
    },
    switch_slip: {
      name: 'switchboard ticket', nouns: 'ticket, switchboard ticket, call ticket, slip, phone ticket', art: 'callticket',
      desc: 'A Wexley Hotel switchboard ticket in Ruby’s round hand: “12:09 — FROM: LOBBY HOUSE PHONE (no. 2, by the elevators). TO: RADIO WEXLEY, BOOTH. Lady asked for Mr. Vail. Fur hat. — R.”'
    },
    chloral_bottle: {
      name: 'brown bottle', nouns: 'bottle, brown bottle, pharmacy bottle, medicine bottle, chloral bottle, little bottle', art: 'vial',
      desc: 'A little brown pharmacy bottle, empty, the label half soaked away by the snow: “CHLORAL HYDR— … —LLOW … OSTROW’S PHARMACY … ONE AT BEDTIME FOR SLEEP.”'
    },
    score: {
      name: 'theme score', nouns: 'score, theme score, manuscript, sheet music, music, theme', art: 'score', hidden: '!cubby_open',
      desc: 'A sheet of music manuscript, soft with handling, in faded ink: THE NIGHT CLERK — THEME. Music by W.T., 1939. Above the first bar, on a staff of its own, someone has written a short line of notes that isn’t part of the tune at all — like a message. (*read score*)',
      verbs: { read: [{ if: 'solved:score', say: 'FOR WINNIE FROM WALTER. You know it by heart already.' }, { do: 'puzzle:score', say: 'You spread the old score on the long table and look at the line of notes above the first bar.' }], play: [{ do: 'puzzle:score', say: 'You hum the line of notes. It isn’t a tune. It’s a sentence.' }] }
    },
    first_script: {
      name: 'old typescript', nouns: 'first script, old script, old typescript, episode one, number one, typescript, carbon script', art: 'oldscript', hidden: '!cubby_open',
      desc: { do: 'clue:walter', say: 'An old typescript, the carbon gone brown at the edges: “THE NIGHT CLERK. No. 1. ‘The Guest Who Checked Out.’ Written by Walter Tullow. October 1939.” On the title page, in pencil, in a hand you know from tonight’s thermos and tonight’s record: “Walter wrote every word. W.” Somebody has pasted a later title strip over the top — “Created by Desmond Vail” — and somebody else, much later, has peeled half of it off.' }
    }
  };
  // Things not anywhere yet (handed over later) start offstage, so gone:item means used up.
  Object.keys(S.items).forEach(function (id) { if (!S.items[id].at) S.items[id].at = 'offstage'; });
  S.items.score.at = 'room:library';
  S.items.first_script.at = 'room:library';

  // ================================================================ FEATURES
  function stay(text) { return [{ say: text }]; }
  var FINALE_READY = 'clue:teddy_saw caught:winnie_bench clue:bottle clue:walter solved:score';
  var CHIMES = [
    { if: 'finale', say: 'Everyone’s here. Say it: *accuse*.' },
    { if: FINALE_READY, do: 'set:finale bsfx:chime', all: 'Bong — bing — bong. The three notes go out over the talkback into every room on the floor, and one by one they come into Studio A: Hollis with his stopwatch; Teddy in his overcoat; Mr. Pruitt, up from 1701, turning his gold lighter over and over; Mrs. Vail in her fur hat; Winnie, last, with her knitting bag. And Desmond, gray, in a hotel blanket, on the doctor’s arm, who lowers himself onto the organ bench and doesn’t look at anyone. Through the long window, Midge pulls her headphones down around her neck.\n@hollis: Well? You rang.\n(Make your accusation: *accuse*, or use the button above the story. Midge will make hers from the booth.)' },
    { if: 'ch<4', do: 'sfx:chime', say: 'Bong — bing — bong. The station chimes, out over the talkback to nobody in particular. Midge, through the glass, gives you a look: we’re a radio station, not a church.' },
    { do: 'sfx:chime', say: 'Bong — bing — bong. Through the glass, Midge shakes her head: not yet. You can’t tell it all yet — not who, and how, and why, with nothing left over.' }
  ];
  var PATCH_RULES = [
    { if: 'solved:patch', say: 'Every cord is back where it belongs, and the line to the transmitter is live. Leave it be.' },
    { if: 'ch=0', say: 'Leave the patch bay alone. It’s Midge’s, and it works.' },
    { if: 'at:scarf:stair', say: 'A long maroon scarf is wound right through the cords — whoever wore it caught it on the jacks and tore three cords out as they ran. You’ll have to get it off first: *take scarf*.' },
    { do: 'puzzle:patch', say: 'The bay is a black panel of jacks and switches. Three cords are out, and somebody’s flipped the switches every which way. Midge’s voice comes up the stair from the talkback by the landing: “Studio line in at the top left, transmitter out at the bottom right. Make me a path.”' }
  ];
  var FX_TABLE = [
    { if: 'isA', say: 'Midge’s table: her doors, her gravel, her thunder. Touch it and she’ll know, and you’ll know she knows.' },
    { if: 'ch=1 on_line solved:cues !show_done', do: 'hold:onair:effects' },
    { say: 'You straighten the thunder sheet and line up the coconut shells. Nothing’s on the air that needs you.' }
  ];
  var TOWER = [
    { if: 'isA', say: 'A heavy spring-loaded switch: TOWER LIGHT. The floodlight up on the aerial stays on only while someone holds it down — and it lights the roof, not the booth. Better that you’re up there looking and Midge is down here holding.' },
    { if: 'ch<4', say: 'You give the tower light a test flash. The roof goes white for a second, and then black again.' },
    { if: 'clue:bottle', say: 'You give the tower light a test flash. Nothing more to see up there.' },
    { do: 'hold:floodlight:light' }
  ];
  var DRIFT = [
    { if: 'clue:bottle', say: 'You’ve been through the drift along the parapet from end to end. There’s nothing else in it but snow.' },
    { if: 'ch<4', say: 'The drift along the parapet is knee-deep and blue-black in the dark. Searching it now, without a light or a reason, you’d only freeze your hands.' },
    { do: 'hold:floodlight:search' }
  ];
  var CUBBY = [
    { if: 'cubby_open', say: 'Winnie’s cubby: hymnals, show tunes, the Night Clerk theme in her own neat hand — and, under it all where you found them, [[score=Walter’s old score; first_script=the first script|only the folder they came in, gone soft as cloth]].' },
    { if: 'ch<4', say: 'Winnie’s cubby, stuffed with organ music: hymnals, show tunes, a dozen copies of the Night Clerk theme in her neat hand. Nothing you need — or nothing you know you need yet.' },
    { do: 'set:cubby_open sfx:paper', say: 'You go through Winnie’s cubby properly this time, down past the hymnals and the show tunes, to the very bottom. There, in a folder gone soft as cloth, are two things that are older than anything else in the room: a sheet of manuscript music, and a typed script, brown at the edges.' }
  ];
  var HOUSE_PHONE = [
    { shot: 'things/w_corridor_little_shelf_off_hook', if: 'clue:house_phone', say: 'Ruby picks up on the first ring. “Honey, I sent you the ticket already. Twelve-oh-nine, lobby house phone, lady in a fur hat. Get some sleep.”' },
    { shot: 'things/w_corridor_little_shelf_off_hook', if: 'ch=0', say: '“Wexley switchboard, Ruby speaking. Oh — the radio people! Nothing for you, honey. Not a call to the booth since the network at eight minutes to twelve. Good luck with the show.”' },
    { shot: 'things/w_corridor_little_shelf_off_hook', do: 'clue:house_phone give:switch_slip', say: '“Wexley switchboard, Ruby speaking. Oh, honey, what a night. Calls to the booth? I’ve got the tickets right here. Eleven fifty-two, outside line, Meridian Network, New York, for Mr. Ware. Twelve-oh-nine — that one came off the lobby house phone, the one by the elevators: a lady asked for Mr. Vail, nice voice, fur hat. And twelve-nineteen, the booth for the house doctor. You want the ticket? I’ll tube it up.” Thunk: a brass carrier drops into the basket beside the phone, with the 12:09 ticket inside. You take it.' }
  ];
  S.features = {
    // script room
    typewriter: { room: 'script', name: 'typewriter', nouns: 'typewriter, machine, keys, desk, desks', chip: false, desc: 'A big black office typewriter with a ribbon that’s half red. The sheet in it says, so far: “THE NIGHT CLERK No. 613 — draft.” Nothing else. It’s been a week.', verbs: { use: 'You could type something. You don’t. There’s a script to cut.', take: stay('It weighs as much as you do.') } },
    rednote: { room: 'script', name: 'note from Hollis', nouns: 'note, red note, hollis note, red pencil', chipLabel: 'Read Hollis’s note', chipCmd: 'read note', desc: NOTE_TEXT, verbs: { take: stay('You leave Hollis’s note where it is. You won’t forget it.') } },
    tube_script: { room: 'script', name: 'script tube', nouns: 'script tube, tube, hatch, brass hatch, pneumatic tube', chip: false, desc: 'The brass hatch of the script tube. Pages go in rolled in a carrier and come out wherever they’re sent, thunk-thunk-thunk, through the walls. It reaches every room on the floor — and Midge’s booth.', verbs: { use: 'Open the Bag, tap a thing, and send it to Midge: the tube finds her wherever she is. (Or *send*, and the name of the thing.)', open: 'The hatch flaps open: a smell of brass and old paper. Whatever you send Midge from your Bag goes in here.' } },
    stacks: { room: 'script', name: 'old scripts', nouns: 'stacks, old scripts, old episodes, skyline', chip: false, desc: 'Six hundred and eleven episodes of The Night Clerk, in stacks. The early ones, at the bottom, are on a different paper — older, thinner, typed on a different machine.', verbs: { search: 'You lift a few from the bottom stack. Number 4, number 9, number 22: different paper, a different typewriter, a different hand in the margins. They stop being like that somewhere in the thirties.', take: stay('Leave them. They’re the only history the show has.') } },
    // hall
    signs: { room: 'hall', name: 'ON THE AIR sign', nouns: 'sign, on the air sign, on air, red sign, light', chip: false, desc: [{ if: 'ch=1 !on_line', say: 'Dark. It’s the worst thing in the building.' }, { if: 'ch=0', say: 'Dark, until midnight.' }, { say: 'Lit, red, and buzzing faintly. Radio Wexley is on the air.' }] },
    photos: { room: 'hall', name: 'photographs', nouns: 'photographs, photos, pictures, frames, stars, wall', chip: false, desc: 'Signed photographs of the station’s stars: a cowboy singer, a lady pianist, a boy soprano, Desmond twenty years ago in a bow tie — and in a corner, in a cheap frame, a staff picnic from 1939: forty people on a lawn, and at the end of the row a thin man in spectacles with his arm round a young woman with a music case. Somebody has written under them in ink: W. & W.' },
    halldesk: { room: 'hall', name: 'reception desk', nouns: 'reception desk, desk, counter, telephone, phone', chip: false, desc: [{ if: 'ch>=1 !finale', say: 'Hollis has the receptionist’s telephone on its longest cord. He waves you away without opening his eyes.' }, { say: 'The receptionist’s desk, tidy for the night: [[blotter|a blotter, ]]a telephone[[vase|, a vase]][[carnation| with one carnation in it]].' }] },
    // studio
    mic1: {
      room: 'studio', name: 'mic one', nouns: 'mic one, mic 1, microphone one, microphone, mic, desmonds mic, desmonds microphone, stand, mic stand, script stand', chipLabel: 'Examine mic one', chipCmd: 'examine mic one',
      desc: [
        { if: 'ch=0', say: 'Desmond’s microphone: a chrome ribbon mic on a heavy stand, his script stand beside it, and a little side table for his cup and his Honey Drops. Mic two stands a yard away — close enough to touch.' },
        { if: 'ch=1 !show_done', say: 'Mic one, back on its feet, the cable kinked. A small red light on the stand says it’s live whenever the booth wants it to be. (When you’re ready to finish the episode: *read script* here.)' },
        { say: 'Mic one, with the little side table beside it — and mic two a yard away, so close that anyone standing at one could rest a hand on the other.' }
      ],
      verbs: { read: ONAIR_RULES, use: ONAIR_RULES, hold: ONAIR_RULES, push: ONAIR_RULES, call: ONAIR_RULES, take: stay('It’s bolted to a stand that weighs more than Desmond.') }
    },
    mic2: { room: 'studio', name: 'mic two', nouns: 'mic two, mic 2, microphone two, announcer mic, second microphone, teddys mic', chip: false, desc: 'The announcer’s microphone, a yard from mic one. Teddy read the Merriweather’s commercial here at eight minutes past twelve, with his back to the organ screen.', verbs: { use: 'Mic two is the announcer’s. The episode is read at mic one.' } },
    sidetable: { room: 'studio', name: 'side table', nouns: 'side table, little table, table', chip: false, desc: [{ if: 'gone:cup|held:cup', say: 'The little side table by mic one, with a pale ring on it where Desmond’s cup stood.' }, { say: 'A little side table by mic one, just big enough for Desmond’s cup and his tin of Honey Drops.' }] },
    organ: {
      room: 'studio', name: 'organ', nouns: 'organ, studio organ, organ bench, bench, keyboards, stops, pedals', chip: false,
      desc: 'Behind the canvas screen: the studio organ, two keyboards and a fan of stops, a pedalboard, and a bench with a cushion worn into the shape of one particular organist. At its side, on a little shelf, is the organ’s own turntable, for records. From the bench you can see mic one and mic two through a gap in the screen; from the booth, you can’t see the bench at all.',
      verbs: { play: 'You press one key. A note like a ship’s horn fills Studio A, and through the glass Midge mouths a word you hope you misread.', sit: 'You sit on Winnie’s bench. Through the gap in the screen, mic one and mic two are three steps away. From the booth window, you can’t be seen at all.' }
    },
    organ_tt: { room: 'studio', name: 'organ turntable', nouns: 'organ turntable, little turntable, turntable, shelf', chip: false, desc: [{ if: '!at:disc_nine:studio', say: 'The organ’s little turntable, empty.' }, { say: 'The organ’s own little turntable, on a shelf at its side — wired into the organ’s speaker, so that a record on it sounds just like the organ, only thinner. A record sits on it: DISC 9 — COMFORT STING.' }] },
    screen: { room: 'studio', name: 'canvas screen', nouns: 'screen, canvas screen, baffle, partition', chip: false, desc: 'A tall canvas screen on a frame, to keep the organ from booming into the microphones. Walk round it and you’ll find what the booth can’t see: a clear little lane along the wall, from the organ bench to mic two, where nobody behind the glass would see anyone go.' },
    chimes: { room: 'studio', name: 'station chimes', nouns: 'chimes, station chimes, bars, mallet, xylophone', chipLabel: 'Ring the chimes', chipCmd: 'ring chimes', tap: 'look', desc: 'Three brass bars on a little stand with a felt mallet: the station chimes, rung at every hour. Over the talkback they reach every room on the floor.', verbs: { ring: CHIMES, play: CHIMES, push: CHIMES, use: CHIMES, hit: CHIMES } },
    studiodoor: { room: 'studio', name: 'studio door', nouns: 'studio door, door, squeaky door, hinge, hinges', chip: false, desc: 'A heavy padded door that squeaks twice, going and coming — the station has oiled it for ten years and the door has won. On the air, you’d hear it in Kansas.', verbs: { open: 'Squeak. Squeak.', push: 'Squeak. Squeak.', pull: 'Squeak. Squeak.', close: 'Squeak.' } },
    studiowin: { room: 'studio', name: 'booth window', nouns: 'booth window, window, glass', chip: false, desc: 'Through the long glass: the booth, Midge at her console with her headphones on, a pencil behind each ear. She sees you looking and raises one eyebrow.' },
    // booth
    console: { room: 'booth', name: 'console', nouns: 'console, board, knobs, needles, line meter, meter, needle, dials', chip: false, desc: [{ if: 'ch=1 !on_line', say: 'Every needle on the console lies flat on its pin. The board’s fine, Midge says; something’s cut upstream, between here and the transmitter.' }, { say: 'Midge’s console: forty black knobs, each with a handwritten label on tape, and the line meter’s needle twitching with the music going out to the city.' }], verbs: { use: 'Midge slaps your hand away without looking.', turn: 'Midge slaps your hand away without looking.', push: 'Midge slaps your hand away without looking.' } },
    fxtable: { room: 'booth', name: 'effects table', nouns: 'effects table, effects, sound effects, thunder sheet, gravel box, desk bell, coconut shells, door on hinges', chipLabel: 'Examine the effects table', chipCmd: 'examine effects table', desc: 'Midge’s effects table: a little door on hinges with a doorknob and a lock, a box of gravel for footsteps, a sheet of tin for thunder, a desk bell, coconut shells for hooves[[water_glass|, a glass]][[ice_bowl| and a bowl of ice cubes gone to water]][[matches|, and a box of matches for striking]]. Everything a city at night needs.', verbs: { use: FX_TABLE, play: FX_TABLE, push: FX_TABLE, hold: FX_TABLE } },
    towerswitch: { room: 'booth', name: 'tower light switch', nouns: 'tower light switch, tower light, switch, floodlight switch, floodlight, light switch', chip: false, desc: 'A heavy spring-loaded switch by the window, lettered TOWER LIGHT. It works the floodlight on the aerial up on the roof — for checking the aerial in bad weather — and it only stays on while someone holds it down.', verbs: { hold: TOWER, push: TOWER, use: TOWER, turn: TOWER, pull: TOWER, light: TOWER } },
    boothphone: { room: 'booth', name: 'booth telephone', nouns: 'booth telephone, telephone, phone, booth phone', chip: false, desc: 'A black telephone on the wall by the door, with a light instead of a bell, so it can’t ring on the air. At 12:09 tonight, the light blinked.', verbs: { use: 'An outside line needs the switchboard, and the switchboard is Ruby. There’s a house phone by the elevator on the seventeenth floor that reaches her quicker.' } },
    boothhatch: { room: 'booth', name: 'tube hatch', nouns: 'hatch, tube hatch, script tube, tube', chip: false, desc: 'The booth end of the script tube: a brass hatch over a wire basket, where carriers drop with a clunk.' },
    announcer: { room: 'booth', name: 'announcer’s mic', nouns: 'announcers mic, announcer mic, booth mic, station break mic', chip: false, desc: 'A small microphone on a gooseneck in the corner of the booth, for station breaks and the time signal. “This is Radio Wexley, at the top of the Wexley Hotel.”' },
    // tape room
    cutter: { room: 'taperoom', name: 'disc cutter', nouns: 'cutter, disc cutter, cutting lathe, lathe, glass lid', chip: false, desc: [{ if: 'ch>=2', do: 'pset:cutter', say: 'The disc cutter, with its glass lid up and its turntable bare. Every broadcast is cut to a sixteen-inch disc for the sponsor — the client’s air-check — and tonight’s is gone.' }, { say: 'The disc cutter, under its glass lid, a blank sixteen-inch lacquer ready on the turntable for tonight’s air-check: the sponsor’s copy of every broadcast.' }] },
    transcription: { room: 'taperoom', name: 'transcription table', nouns: 'transcription table, transcription turntable, turntables, big turntable, table', chip: false, desc: 'Two transcription turntables as big as cartwheels, for sixteen-inch discs. Either will play the air-check.', verbs: { use: [{ if: 'has:acetate', then: PLAY_ACETATE }, { say: 'Nothing on it. You’d need a disc.' }], play: [{ if: 'has:acetate', then: PLAY_ACETATE }, { say: 'Nothing on it. You’d need a disc.' }] } },
    tapes: { room: 'taperoom', name: 'tape machines', nouns: 'tape machines, tape, reels, tape recorder, machines', chip: false, desc: 'Two brand-new tape machines, the reels as big as dinner plates. The station bought them last spring and is still recording on discs out of habit and fear.' },
    discshelves: { room: 'taperoom', name: 'disc shelves', nouns: 'shelves, discs, sleeves, brown sleeves', chip: false, desc: 'Air-checks of every broadcast going back to 1946, in brown sleeves. Six hundred and eleven Night Clerks, minus the one that went down to 1701 tonight.' },
    // green room
    couch: { room: 'green', name: 'couch', nouns: 'couch, sofa, blanket, sagging couch', chip: false, desc: [{ if: 'ch=0', say: 'A sagging couch with a knitting bag on one arm and a dent in the middle the shape of six hundred nervous performers.' }, { say: 'Desmond, on the couch, under a hotel blanket.' }] },
    hotplate: { room: 'green', name: 'hot plate', nouns: 'hot plate, kettle, winnies kettle, stove, teapot, honey jar, lemon', chip: false, desc: 'A two-ring electric hot plate with WINNIE’S KETTLE on a card above it, a honey jar, half a lemon[[caddy|, a tin of tea]][[spoon| and a spoon| and a smear of honey]][[saucer| in a saucer]]. Winnie has made Desmond’s tea here every night since 1946: honey and lemon, in his green thermos.', verbs: { use: 'It’s Winnie’s kettle. You’d need her permission, and a reason.' } },
    knitting: { room: 'green', name: 'knitting bag', nouns: 'knitting bag, knitting, bag, wool', chip: false, desc: 'A tapestry knitting bag with wooden handles: a half-made sock in gray wool, four needles, a little bottle of violet water, and a hymn book with W.T. inside the cover.', verbs: { search: 'Gray wool, a half-made sock, needles, violet water, a hymn book. Nothing else — nothing brown, nothing with a label. You put it all back.', take: stay('That’s Winnie’s. You leave it be.') } },
    mirror: { room: 'green', name: 'mirror', nouns: 'mirror, bulbs, dressing mirror', chip: false, desc: 'A mirror ringed with bulbs, most of them working.[[telegram| Tucked in the frame: a telegram, CONGRATULATIONS ON 600 DESMOND STOP MERIDIAN WILL CALL STOP GARVEY.]]' },
    greenwin: { room: 'green', name: 'window', nouns: 'window, snow', chip: false, desc: 'Snow, and in it the city, gone. Not a light below you for eighteen floors.' },
    // library
    cubby: { room: 'library', name: 'Winnie’s cubby', nouns: 'cubby, cubbies, winnies cubby, tullow, pigeonhole, folder, music folder', chipLabel: 'Search Winnie’s cubby', chipCmd: 'search cubby', desc: 'A row of staff cubbies with names on brass slips. TULLOW is stuffed with organ music.', verbs: { search: CUBBY, open: CUBBY, take: CUBBY } },
    libshelves: { room: 'library', name: 'shelves', nouns: 'shelves, records, sleeves, catalog, cards, card catalog', chip: false, desc: 'Ten thousand records, cataloged on typed cards in a long oak drawer. Under ORGAN — STUDIO: “Disc 9 — Comfort sting (W. Tullow, 1946). Two minutes, soft. NB: scratch — ticks.”' },
    listening: { room: 'library', name: 'listening turntable', nouns: 'listening turntable, turntable, player, record player', chip: false, desc: 'A little listening turntable on the long table, its arm folded like a heron’s leg.', verbs: { use: 'It plays ten-inch records; the air-check is sixteen. That needs the tape room.', play: 'It plays ten-inch records; the air-check is sixteen. That needs the tape room.' } },
    // transmitter stair
    patchbay: {
      room: 'stair', name: 'patch bay', nouns: 'patch bay, patchbay, bay, jacks, cords, patch cords, panel, line, program line, transmitter line',
      chipLabel: 'Examine the patch bay', chipCmd: 'examine patch bay',
      desc: [{ if: 'ch=1 !solved:patch', say: 'The patch bay is a black panel of jacks and switches, where the program line from Studio A is patched through to the transmitter on the roof. Three cords have been torn out and hang swinging, and someone’s knocked half the switches over. (*repatch* it: *use patch bay*.)' }, { say: 'The patch bay: a black panel of jacks and looping cords, all seated, all humming.' }],
      verbs: { use: PATCH_RULES, fix: PATCH_RULES, repair: PATCH_RULES, repatch: PATCH_RULES, patch: PATCH_RULES, plug: PATCH_RULES, turn: PATCH_RULES, open: PATCH_RULES, push: PATCH_RULES }
    },
    roofdoor: { room: 'stair', name: 'roof door', nouns: 'roof door, door', chip: false, desc: 'A steel door at the top of the stair, with snow blowing in under it in little white tongues.' },
    // roof
    tower: { room: 'roof', name: 'aerial tower', nouns: 'aerial, tower, aerial tower, mast, antenna, warning lamp, red lamp, floodlight, guy wires', chip: false, desc: 'The station’s aerial: a lattice tower climbing into the snow, singing in its guy wires, a red lamp at the top for aircraft. A floodlight is bolted to the first crosspiece, aimed down at the roof — worked from a switch in the booth.', verbs: { climb: 'Not in this wind. Not in any wind.' } },
    drift: { room: 'roof', name: 'drift', nouns: 'drift, snow, snowdrift, snow drift, parapet drift', chipLabel: 'Search the drift', chipCmd: 'search drift', desc: 'Snow banked knee-deep against the parapet, sculpted by the wind into smooth blue ridges. Anything small thrown into it would vanish without a mark.', verbs: { search: DRIFT, dig: DRIFT, open: DRIFT, take: DRIFT, use: DRIFT } },
    parapet: { room: 'roof', name: 'parapet', nouns: 'parapet, edge, wall, ledge, low wall', chip: false, desc: 'A waist-high brick parapet all round the roof, capped with snow. Look over and there is only a gray, falling depth. Somebody has stood here tonight: the snow on the cap is brushed away in one place, the width of two hands.', verbs: { climb: 'No.', search: DRIFT } },
    view: { room: 'roof', name: 'city', nouns: 'city, view, lights, skyline, river', chip: false, desc: 'No city tonight. No river, no bridges, no lights. Just snow, as far down as the eye goes.' },
    // shed
    transmitter: { room: 'shed', name: 'transmitter', nouns: 'transmitter, cabinet, tubes, meters, mesh', chip: false, desc: [{ if: 'ch=1 !solved:patch', say: 'The transmitter is fine: tubes glowing, carrier humming out over the snowbound city — with nothing on it. The program isn’t reaching it from downstairs.' }, { say: 'The transmitter, glowing and humming, sending Radio Wexley out over the snow.' }], verbs: { use: 'There’s a notice in red on the cabinet: HIGH VOLTAGE. DO NOT. Underneath, in Midge’s capitals: I MEAN IT.', turn: 'HIGH VOLTAGE. DO NOT.', open: 'HIGH VOLTAGE. DO NOT.' } },
    // corridor
    housephone: { room: 'corridor', name: 'house phone', nouns: 'house phone, phone, telephone, switchboard, operator, ruby', chipLabel: 'Use the house phone', chipCmd: 'use house phone', desc: 'A cream telephone[[little_shelf| on a little shelf]] by the elevator, no dial: pick it up and the switchboard answers. The switchboard keeps a ticket for every call that goes through it.', verbs: { use: HOUSE_PHONE, call: HOUSE_PHONE, ring: HOUSE_PHONE, pull: HOUSE_PHONE, take: HOUSE_PHONE } },
    tube_hotel: { room: 'corridor', name: 'hotel tube', nouns: 'tube, pneumatic tube, basket, brass mouth, hotel tube', chip: false, desc: 'The brass mouth of the hotel’s pneumatic tube, with a wire basket under it. Carriers from the switchboard and the front desk drop in here with a thunk.' },
    elevator: { room: 'corridor', name: 'elevator', nouns: 'elevator, elevator doors, cage, operator', chip: false, desc: 'Brass doors, and above them a little arrow that says the car is in the lobby, where it has been since the snow began. The night elevator man doesn’t take anyone up to the station after half past eleven without the station’s say-so.', verbs: { use: 'You ring. Far below, the elevator stays where it is. The elevator man has his rules.', push: 'You ring. Far below, the elevator stays where it is.' } },
    // suite
    walnut: { room: 'suite', name: 'radio', nouns: 'radio, walnut radio, walnut cabinet, set, wireless', chip: false, desc: 'A big walnut radio, turned to Radio Wexley. The dial glows like a little fire. You could have heard every word of tonight’s show from that armchair.', verbs: { listen: 'The network’s records, and Teddy’s voice for the station break, thin with misery.', turn: 'You turn it down.[[pruitt| Pruitt turns it back up.]]' } },
    barcart: { room: 'suite', name: 'bar cart', nouns: 'bar cart, bar, bottles, ice bucket, ice, glasses, whiskey', chip: false, desc: 'A brass bar cart: good whiskey, two clean glasses, and a silver ice bucket sweating[[bar_towel| on a towel| on the bare brass]]. A room-service ticket is tucked under it: ICE — 1701 — 12:10 A.M.' },
    pruittdesk: { room: 'suite', name: 'desk', nouns: 'desk, papers, stack, gold lighter, lighter, ruler', chip: false, desc: 'Papers squared off with a ruler[[fountain_pen|, a fountain pen laid parallel to them, and|, and beside them]] a gold lighter engraved L.P. Mr. Pruitt is the tidiest man you have ever met.' }
  };

  // ================================================================ PEOPLE
  var VIVIAN_TRUTH = 'Mrs. Vail looks at the ticket, and then at Desmond, and the fight goes out of her shoulders.\n@vivian: …All right. I was in the lobby. I came over at five to twelve with the divorce papers in my pocketbook — I thought if I caught him before the show, in front of people, he’d sign to be rid of me. The elevator man wouldn’t bring me up without the station’s say-so. So I rang the booth from the lobby phone, and that girl said he was on the air. I sat on the bench by the elevators and listened to him on the lobby radio like everybody else. I heard him go down. When the doctor ran through in his slippers, I came up with him.\n@vivian: I said “from home” because I didn’t want you thinking what you’re thinking. I never came higher than the lobby until the doctor. Ask the elevator man.';
  var PRUITT_GIVES = 'Mr. Pruitt stops turning his lighter.\n@pruitt: Chloral? Then he wasn’t drunk. He was poisoned — on Merriweather’s time — which makes Merriweather’s the injured party, and that is a very different letter.\nHe opens the desk drawer and takes out a sixteen-inch disc in a white sleeve, and holds it out to you with both hands, like a tray.\n@pruitt: The client’s air-check. Every sound that went out tonight. Get it to your engineer — and tell her if there’s a scratch on it, Merriweather’s will know.';
  S.npcs = {
    desmond: {
      name: 'Desmond', title: 'the Night Clerk', art: 'desmond', nouns: 'desmond, desmond vail, mr vail, vail, star, night clerk, the night clerk, host, actor',
      desc: [
        { if: 'ch=0', say: 'Desmond Vail, the Night Clerk himself: fifty-four, silver at the temples, with a pencil mustache and a voice like a cello in a velvet case. He’s in his shirtsleeves and a silk cravat, running his opening line under his breath and admiring himself faintly in the booth glass.' },
        { if: 'ch<=3', say: 'Desmond lies under a hotel blanket with his mouth a little open, gray as newspaper, his breath slow and loud. Without his voice, he looks like any tired man of fifty-four.' },
        { say: 'Desmond, propped up under his blanket, gray and shrunken, his famous voice gone to a rasp. His eyes follow you round the room.' }
      ],
      loc: locOf('desmond'),
      talk: { if: 'ch=0|ch>=4', no: 'Desmond doesn’t stir. The doctor, by the couch, shakes his head: not now, maybe not for hours.' },
      greet: [
        { if: 'confessed', say: '@desmond: Fifty dollars a script. Write that down, script editor. Fifty dollars.' },
        { if: 'finale', say: '@desmond: Get on with it.' },
        { if: 'ch>=4', say: '@desmond: Script editor. They tell me you finished my show. …Was I good, before?' },
        { if: 'pages_given thermos_given', say: '@desmond: Pages, tea, and an audience of millions. I’m a happy man. Go and sit in the booth, darling.' },
        { say: '@desmond: Ah — the new script editor. Have you brought my pages? And my tea? I don’t go on without my tea.' }
      ],
      topics: {
        tea: { label: 'His tea', nouns: 'tea, thermos, cup, sip, ahh, honey', do: 'clue:tea_ritual', say: '@desmond: Winnie makes it, every night since ’46: honey and lemon, in my thermos. I pour one cup before the top of the hour and let it sit at mic one. Then after the commercial I come back, I take a sip, and I give them my “Ahh.” The listeners send me honey from forty states.' },
        smoke: { label: 'The commercial', nouns: 'commercial, break, smoke, cigarette, out, door', if: 'ch=0', do: 'clue:smoke_break', say: '@desmond: I don’t stand there while some boy sells cough drops. I go out the door for one cigarette — squeak, squeak — and come back for the bridge — squeak, squeak. Twelve years. They set their clocks by it in Toledo.' },
        deal: { label: 'The network', nouns: 'network, meridian, garvey, deal, sign, contract, one oclock', do: 'clue:network_deal', say: '@desmond: At one o’clock, darling, I sign with Meridian. Coast to coast. The Night Clerk, created by and starring Desmond Vail. Garvey is listening tonight to hear how good I am. I am very good.' },
        show: { label: 'The Night Clerk', nouns: 'show, night clerk, serial, episode, 612', if: '!finale', rules: [{ if: 'ch>=4', say: '@desmond: Six hundred and twelve. I wonder how many of them were mine.' }, { say: '@desmond: Six hundred and twelve episodes. Every one of them me.' }] },
        winnie: { label: 'Winnie', nouns: 'winnie, organist, mrs tullow, tullow', rules: [{ if: 'ch>=4', say: '@desmond: Winnie. She brought me my tea for seven years. I never once asked how she took hers.' }, { say: '@desmond: Our Winnie! A treasure. Plays like an angel, makes tea like a saint, never says a word.' }] },
        teddy: { label: 'Teddy', nouns: 'teddy, understudy, announcer, boy, brisco', say: '@desmond: Teddy. A good boy with a bad flask. He thinks I don’t know he’s been sending discs to Meridian. I know everything that happens in this building, darling. I’m the night clerk.' },
        vivian: { label: 'Mrs. Vail', nouns: 'vivian, wife, mrs vail, divorce', say: '@desmond: My wife. Technically. She wants a signature, and I want to be begged. We’re both disappointed.' },
        heart: { label: 'His heart', nouns: 'heart, health, doctor, ill', if: 'ch>=4', say: '@desmond: Bad for two years. Nobody was supposed to know — not the network, not the sponsor. A leading man doesn’t have a heart, darling, he has a pulse.' },
        walter: { label: 'Walter Tullow', nouns: 'walter, walter tullow, writer, wrote, first script, scripts', if: 'ch>=4', rules: [{ if: 'clue:walter', do: 'set:desmond_told', say: 'Desmond is quiet for a long time.\n@desmond: Walter wrote the first thirty. In ’39, when I was nobody. He was sick and I had fifty dollars and a paper that said “all rights.” He signed it. I put my name on them — and then I learned how, more or less, and wrote the rest. …Everybody does it, darling. Everybody.' }, { say: '@desmond: Walter? Walter who? There have been a great many Walters.' }] }
      },
      gives: {
        pages: [{ if: 'ch=0 !pages_given', do: 'take:pages set:pages_given', say: 'Desmond takes the blue pages, flicks through them with one thumb, and finds your cuts.\n@desmond: The elevator joke! You’ve cut the elevator joke. …It was a good joke. Never mind. Never mind, darling, I’ll do it with my eyebrows.' }],
        thermos: [{ if: 'ch>=1 ch<=3', say: 'Desmond doesn’t stir. Whatever you’re holding, it will have to wait.' }, { if: 'ch>=4', say: '@desmond: No more tea for me, darling. Possibly ever.' }, { if: 'ch=0 !thermos_given', do: 'place:thermos:studio set:thermos_given set:cup_poured', say: 'Desmond unscrews his thermos, pours one cup — steam, honey, lemon — and sets it on the little side table by mic one, with the thermos on the floor beside it.\n@desmond: For after the commercial. The listeners like to hear me enjoy it.' }],
        '*': [{ if: 'ch>=1 ch<=3', say: 'Desmond doesn’t stir. Whatever you’re holding, it will have to wait.' }, { if: 'ch=0', say: '@desmond: Darling, I’m about to make radio history. Hold on to that.' }, { say: '@desmond: Keep it, darling. I’ve nowhere to put it but under this blanket.' }]
      },
      shows: {
        cup: [{ if: 'ch>=1 ch<=3', say: 'Desmond doesn’t stir. Whatever you’re holding, it will have to wait.' }, { if: 'ch=0', say: '@desmond: My cup. Put it back exactly where it was, darling — the handle at four o’clock.' }, { say: '@desmond: My cup. …Was it the tea? It tasted of — I thought it was the honey, gone off.' }],
        score: [{ if: 'ch>=1 ch<=3', say: 'Desmond doesn’t stir. Whatever you’re holding, it will have to wait.' }, { say: 'Desmond looks at the old score for a long time, and doesn’t touch it.' }],
        first_script: [{ if: 'ch>=1 ch<=3', say: 'Desmond doesn’t stir. Whatever you’re holding, it will have to wait.' }, { say: '@desmond: Where did you find that? …I thought she’d burned it. I would have.' }],
        '*': [{ if: 'ch>=1 ch<=3', say: 'Desmond doesn’t stir. Whatever you’re holding, it will have to wait.' }, { say: '@desmond: Darling, I haven’t the faintest idea.' }]
      },
      verbs: { wake: 'You say his name. He doesn’t stir.', take: 'Better not.' },
      unknown: { say: '@desmond: Darling, I only know what’s in the script, and I only know my lines of that.' },
      bye: { say: '@desmond: Break a leg, darling. Not mine.' }
    },

    hollis: {
      name: 'Hollis', title: 'the producer', art: 'hollis', nouns: 'hollis, hollis ware, mr ware, ware, producer, boss',
      desc: 'Hollis Ware, the producer: forty-seven, in rolled shirtsleeves and suspenders, his spectacles pushed up on his forehead and a stopwatch on a cord round his neck. He eats stomach tablets out of a tin the way other men smoke, and they rattle in his shirt pocket when he walks.',
      loc: locOf('hollis'),
      greet: [
        { if: 'confessed', say: '@hollis: Sign-on’s at five. I’ve aged ten years. Go on.' },
        { if: 'finale', say: '@hollis: We’re all here. Say it.' },
        { if: 'ch=0 !solved:cut', say: '@hollis: Forty seconds! Did you cut it? We do not run into the network news with Garvey listening. We do not.' },
        { if: 'ch=0', say: '@hollis: Forty seconds out. God bless you. Sit down, don’t touch anything, and pray.' },
        { if: 'ch=1', say: 'Hollis puts his hand over the telephone.\n@hollis: The line, then the show. Go.' },
        { say: 'Hollis puts his hand over the telephone.\n@hollis: What have you got?' }
      ],
      topics: {
        cut: { label: 'The cut', nouns: 'cut, forty seconds, long, script', if: 'ch=0', say: '@hollis: We’re forty seconds over. Three of the bracketed bits have to go — exactly forty, I’ll be timing it. Ask Midge what you can’t touch. Her cues and the sponsor’s lines stay in or she’ll have both our heads.' },
        commercial: { label: 'The commercial break', nouns: 'commercial, break, smoke, door, organ, under, merriweathers read', do: 'clue:smoke_break', say: '@hollis: Same as every night. Desmond goes out the studio door for his cigarette — squeak, squeak — and comes back for the bridge — squeak, squeak. Teddy reads the copy at mic two. Winnie plays under him from the organ, behind the screen; from in here you see the screen, never Winnie. Ninety seconds, give or take.' },
        network: { label: 'The network deal', nouns: 'network, meridian, garvey, deal, contract, one oclock', do: 'clue:network_deal', say: '@hollis: Meridian wants the Night Clerk coast to coast. Desmond was to sign at one o’clock tonight — creator and owner. Garvey, their man, was listening from New York to make up his mind. If tonight was good, we were all going to be rich. Well. Desmond was going to be rich.' },
        desmond: { label: 'Desmond', nouns: 'desmond, vail, star, heart, drunk', say: '@hollis: His heart’s been bad two years. Nobody was supposed to know — the network would never have touched him. If he’d been drinking tonight I’d have smelled it. He wasn’t. That wasn’t drink.' },
        winnie: { label: 'Winnie', nouns: 'winnie, organist, tullow, mrs tullow, walter', say: '@hollis: Winnie? She was here before I was. Her husband, Walter, wrote for us before the war — continuity, little plays, whatever we needed. Died in ’41. She’s played the organ here every night since. Makes Desmond’s tea. I don’t know how she stands him.' },
        teddy: { label: 'Teddy', nouns: 'teddy, brisco, announcer, understudy', say: '@hollis: Teddy’s a good announcer and he wants to be a star. He understudies Desmond, which means he waits. He froze tonight — four seconds of dead air, and then he ran. He’s twenty-six.' },
        disc: { label: 'Disc nine', nouns: 'disc nine, disc 9, comfort sting, record, organ record, tick', if: 'clue:program_log|clue:disc_nine', say: '@hollis: Winnie’s comfort sting? She recorded two minutes of soft organ years ago, for when she has to blow her nose or turn a page. It sits on the organ’s own little turntable, and it goes out sounding like the organ — thinner. There’s a scratch near the start. You can hear it tick if you know to listen.' },
        police: { label: 'The police', nouns: 'police, snow, streets, plows, dawn', if: 'ch>=2', say: '@hollis: Streets are shut. The plows come at dawn and the police come with them. Till then, nobody leaves, and it’s us.' },
        vivian: { label: 'Mrs. Vail', nouns: 'vivian, mrs vail, wife', if: 'ch>=2', say: '@hollis: Desmond’s wife. They’ve been apart two years. She was a nurse in the war, I think. How she got here through this, I couldn’t tell you.' },
        pruitt: { label: 'Mr. Pruitt', nouns: 'pruitt, sponsor, agency, merriweathers, 1701', say: '@hollis: The sponsor’s agency man. He listens to every show from 1701 and takes the client’s air-check downstairs with him after. Smooth. Smooth as a Merriweather’s.' }
      },
      shows: {
        cup: { say: '@hollis: Desmond’s cup. Don’t drink out of it. Don’t let anybody drink out of it.' },
        disc_nine: { say: '@hollis: Winnie’s comfort sting. Disc nine. What’s it doing off her turntable?' },
        chloral_bottle: { say: 'Hollis reads the label and sits down, hard, on the edge of the desk.' },
        '*': { say: '@hollis: I produce radio shows. I don’t know what that is.' }
      },
      unknown: { say: '@hollis: I don’t know, and I haven’t got time not to know it. Ask me something I can use.' },
      bye: { say: '@hollis: Go.' }
    },

    teddy: {
      name: 'Teddy', title: 'the announcer', suspect: true, art: 'teddy', nouns: 'teddy, teddy brisco, brisco, announcer, understudy, young man',
      desc: [
        { if: 'ch=0', say: 'Teddy Brisco, the staff announcer: twenty-six, all elbows and wavy hair, a long maroon-and-gold scarf flung over one shoulder, a silver hip flask he keeps forgetting is in his hand. He’s mouthing the commercial at the mirror.' },
        { if: 'ch<=2', say: 'Teddy, huddled in the lee of the transmitter shed in an overcoat somebody brought him, no scarf, snow in his hair. He’s shaking, and not only from the cold.' },
        { say: 'Teddy at the announcer’s mic, his overcoat still on, reading station breaks in a voice that wants to be somewhere else. Every so often his eyes go to the studio window — to the screen in the corner.' }
      ],
      loc: locOf('teddy'),
      greet: [
        { if: 'confessed', say: '@teddy: I should have said. Right away. I should have said.' },
        { if: 'finale', say: '@teddy: I’m here. I’m not running.' },
        { if: 'ch>=1 ch<=2 !teddy_found', do: 'set:teddy_found', say: '@teddy: Is he — is he all right? I didn’t mean — I couldn’t make my mouth work. Four seconds. Four seconds of nothing on the air, and everybody in the city heard it. So I ran. Like a kid.' },
        { if: 'ch>=1 ch<=2', say: '@teddy: I’m not going down. Not yet. Not till I can say my own name without my voice going.' },
        { if: 'ch>=3', say: '@teddy: “This is Radio Wexley.” …Sorry. Hello. I keep saying it.' },
        { say: '@teddy: “Smooth as a Merriweather’s.” “Smooth as a Merriweather’s.” …Hi. Don’t mind me. Nip?' }
      ],
      topics: {
        commercial: {
          label: 'The commercial', nouns: 'commercial, read, copy, merriweathers, mic two, break, during the commercial, mic one, nobody, anyone',
          rules: [
            { if: 'clue:teddy_saw', say: '@teddy: Mrs. Tullow. Behind me, at mic one, while I read. That’s all I know. I swear that’s all.' },
            { if: 'caught:teddy_ad', do: 'clue:teddy_saw', say: 'Teddy looks at the studio window, at the screen in the corner, for a long moment.\n@teddy: …Mrs. Tullow. She came up behind me while I was reading — I smelled her violet water — and she was at mic one, by Desmond’s cup. I saw her hand go round, out of the corner of my eye, and I heard a spoon. I thought she was fixing his tea. She always fixes his tea. Then the organ came back up and she was gone. I didn’t say because — because she’s Mrs. Tullow. She brought me my coat.' },
            { if: 'ch=0', say: '@teddy: Sixty seconds of honey. Desmond goes out for his smoke, I read at mic two, Winnie plays me under. I could do it in my sleep. I have done it in my sleep. I woke up saying “smooth.”' },
            { if: 'ch<=2', say: '@teddy: I read it. I read every word. And then he — I can’t. Not yet. Ask me downstairs.' },
            { lie: 'teddy_ad', do: 'set:teddy_lied', tell: 'As he says “nobody,” Teddy’s eyes slide left — past you, past the glass — to the canvas screen in the corner of the studio, and back again, quick as a guilty dog.', say: '@teddy: Nobody came near mic one. Nobody. I was standing right there; I’d have seen.' }
          ]
        },
        coat: { label: 'Your coat', nouns: 'coat, overcoat, who brought, roof, came up, parapet, mrs tullow', if: 'ch>=1', do: 'clue:winnie_roof', say: '@teddy: Mrs. Tullow brought it up. She’s the only one who came. She came up the stair in her organ shoes, in the snow, with my coat, and put it on me like I was six. Then she went and stood at the parapet by herself a minute — just stood there in the snow with her back to me — and then she went down. I thought she was crying.' },
        flask: { label: 'Your flask', nouns: 'flask, hip flask, rye, nip, drink', rules: [{ if: 'held:flask|gone:flask', say: '@teddy: Keep it. I’m off it. Possibly forever.' }, { if: 'ch>=1', do: 'give:flask', say: 'Teddy pushes his hip flask into your hands.\n@teddy: Take it. Go on, take it away from me. I gave Desmond a nip at ten to twelve, in the green room — just a nip, he asked — and now everybody’s going to say I — take it.' }, { say: '@teddy: Medicinal. Desmond had a nip at ten to twelve — he always asks, and he always says he didn’t. Want one?' }] },
        audition: { label: 'The network', nouns: 'audition, disc, meridian, garvey, network, part, understudy, night clerk', rules: [{ if: 'held:audition_disc|gone:audition_disc', say: '@teddy: I was going to give it to Garvey myself, if he ever came. He’s never coming now, is he.' }, { if: 'ch>=1', do: 'give:audition_disc clue:audition', say: 'Teddy pulls a brown sleeve out of his overcoat and pushes it at you.\n@teddy: You’ll find out anyway. My audition. For Garvey, at Meridian — the Night Clerk, scene three, me doing the voice. I’ve sent him four. I wanted the part. I wanted it so much I used to practice his “Ahh.” But I didn’t — not like this — I would never —' }, { say: '@teddy: Meridian? Desmond’s signing at one. Good for Desmond. Swell for Desmond.' }] },
        desmond: { label: 'Desmond', nouns: 'desmond, vail, star, boss', say: '@teddy: He calls me “the boy.” I’m twenty-six. He’s been the Night Clerk since I was in short pants. I used to listen under the covers.' },
        winnie: { label: 'Mrs. Tullow', nouns: 'winnie, tullow, organist, organ', rules: [{ if: 'ch>=3', say: '@teddy: She’s everybody’s grandmother. She knits me socks. She —' }, { say: '@teddy: Mrs. Tullow? She plays me under every night. She knits me socks. She’s everybody’s grandmother.' }] },
        scarf: { label: 'Your scarf', nouns: 'scarf, maroon scarf, patch bay, cords', if: 'ch>=1', rules: [{ if: 'scarf_back', say: '@teddy: I knocked us off the air. On top of everything. Midge will never speak to me again.' }, { say: '@teddy: I lost it somewhere. On the stair, I think. I was running.' }] }
      },
      gives: {
        scarf: [{ do: 'take:scarf set:scarf_back', say: 'Teddy takes his scarf, with the three patch cords still snarled in it, and stares at them.\n@teddy: The patch bay. That was me? I tore us off the air? Oh, God. Oh, Midge is going to kill me.' }],
        flask: { say: '@teddy: No. Keep it. Please.' },
        '*': { say: '@teddy: I don’t — what would I do with that?' }
      },
      shows: {
        scarf: { say: '@teddy: My scarf! Where — the stair? Did I —' },
        audition_disc: { say: '@teddy: Don’t play it. Please. I sound like I’m doing an impression of a man doing an impression.' },
        cup: { say: '@teddy: That’s his cup. I don’t want to look at it.' },
        '*': { say: '@teddy: I don’t know. I don’t know anything. I read the copy.' }
      },
      unknown: { say: '@teddy: I — what? Sorry. I don’t know. I don’t know anything tonight.' },
      bye: { say: '@teddy: “This is Radio Wexley…”' }
    },

    winnie: {
      name: 'Winnie', title: 'the organist', suspect: true, art: 'winnie', nouns: 'winnie, winifred, winnie tullow, mrs tullow, tullow, organist, old woman, lady',
      desc: [
        { if: 'ch=1', say: 'Winnie Tullow, sixty-one, sits behind the canvas screen at the organ with her hands folded in her lap, very straight, in a gray cardigan with a cameo at the collar and soft-soled organ shoes. She is looking at mic one.' },
        { if: 'ch=0', do: 'clue:spoon_tap', say: 'Winnie Tullow, the organist: sixty-one, small and straight-backed, in a gray cardigan with a cameo at the collar and soft-soled organ shoes that make no sound at all. Her white hair is set in waves; her half-moon spectacles hang on a chain. She’s stirring her own cup of tea at the hot plate — round, round, and then the spoon taps the rim: tink, tink-tink. One, two-and. A musician’s habit.' },
        { do: 'clue:spoon_tap', say: 'Winnie, in her gray cardigan and her soft organ shoes, with a cup of tea in her hands as always. She stirs it — round, round — and taps the spoon on the rim: tink, tink-tink. One, two-and. She smells faintly of violet water.' }
      ],
      loc: locOf('winnie'),
      greet: [
        { if: 'confessed', say: '@winnie: You were very clever, dear. Walter would have liked you.' },
        { if: 'finale', say: '@winnie: Yes, dear?' },
        { if: 'ch=0', say: '@winnie: Hello, dear. Are you the new script editor? Then you can take Desmond his thermos — my knees don’t do the stairs between rooms the way they used to. Honey and lemon. He won’t go on without it.' },
        { if: 'ch=1', say: '@winnie: I’m here, dear. I can play the end if somebody reads it. I know the theme. I know it better than anyone.' },
        { if: 'ch=4', say: '@winnie: Tea, dear? Two sugars, or none at all? I made a pot.' },
        { say: '@winnie: Poor Desmond. Poor, silly Desmond. Would you like some tea, dear?' }
      ],
      topics: {
        tea: { label: 'Desmond’s tea', nouns: 'tea, thermos, honey, lemon, cup', do: 'clue:tea_ritual', say: '@winnie: Every night since ’46, dear: honey and lemon, in his green thermos. He pours one cup before the top of the hour and drinks it after the commercial, so the listeners can hear him enjoy it. He’s never once said thank you. You don’t do it for the thank-you.' },
        commercial: {
          label: 'The commercial', nouns: 'commercial, break, bench, organ, during the commercial, where were you, teddy read, under',
          rules: [
            { if: 'caught:winnie_bench', say: 'Winnie sets her cup down in its saucer, very precisely.\n@winnie: My hands were tired, dear. I put my little record on. It’s allowed. I’ve done it a hundred times. I went to look at the snow.' },
            { if: 'ch=0', say: '@winnie: I play under Teddy, dear. Soft, so the copy comes through. Ninety seconds. I could do it with my eyes shut.' },
            { lie: 'winnie_bench', do: 'set:winnie_lied', tell: 'As she says “never,” her spoon goes round her cup and taps the rim — tink, tink-tink — and she looks down at it as if it belonged to somebody else.', say: '@winnie: On my bench, dear, where else? Playing under Teddy. I never leave the bench during a read. Never. Thirty-one years.' }
          ]
        },
        walter: { label: 'Walter', nouns: 'walter, husband, mr tullow, late husband, wrote', say: '@winnie: My Walter. He wrote for the station before the war — little plays, continuity, anything they needed. A thin man with ink on his fingers. He died in ’41. I don’t sleep very well, since. I haven’t for twelve years.' },
        sleep: { label: 'Sleep', nouns: 'sleep, sleeping, insomnia, tired, draught, pills, medicine', if: 'ch>=1', say: '@winnie: Old women don’t sleep, dear. The doctor gives me something for it — a few drops at bedtime. Most nights I play the organ in my head until the milkman comes.' },
        desmond: { label: 'Desmond', nouns: 'desmond, vail, night clerk, star', rules: [{ if: 'ch>=1', say: '@winnie: Poor Desmond. He never could hold his tea. …I’m sorry, dear. That was unkind. It’s been a long night.' }, { say: '@winnie: Desmond is the Night Clerk, dear. He’ll tell you so himself.' }] },
        theme: { label: 'The theme', nouns: 'theme, music, tune, night clerk theme, composer', say: '@winnie: Twelve years, every night, the same eight bars. “Music by Desmond Vail,” it says on the papers. Desmond can’t read a note. But there, dear. Somebody has to have written it.' },
        disc: { label: 'Disc nine', nouns: 'disc nine, disc 9, comfort sting, record', if: 'clue:disc_nine|clue:program_log', say: '@winnie: My comfort sting. Two minutes, soft, for when I need my hands — to turn a page, or blow my nose. It has a little tick in it. Nobody’s ever noticed but me.' }
      },
      shows: {
        disc_nine: [{ if: 'caught:winnie_bench', say: '@winnie: Yes, dear. My record. I said so.' }, { say: '@winnie: My little record! What are you doing with that? Put it back, dear, I may need it.' }],
        chloral_bottle: { say: 'Winnie looks at the brown bottle, and for one moment her face doesn’t do anything at all.\n@winnie: That’s my sleeping draught. I lost it. I lose everything these days. Where did you find it, dear?' },
        score: { say: 'Winnie puts out one finger and touches the old ink.\n@winnie: Where did you — that’s Walter’s. That’s Walter’s hand.' },
        first_script: { say: '@winnie: Episode one. He typed it on our kitchen table. I made the tea.' },
        cup: { say: '@winnie: His cup. I wash it every night. Somebody has to.' },
        '*': { say: '@winnie: How nice, dear.' }
      },
      gives: { '*': { say: '@winnie: Keep it, dear. I’ve no pockets.' } },
      unknown: { say: '@winnie: I wouldn’t know about that, dear. I just play the organ.' },
      bye: { say: '@winnie: Mind the stairs, dear.' }
    },

    vivian: {
      name: 'Vivian', title: 'Desmond’s wife', suspect: true, art: 'vivian', nouns: 'vivian, vivian vail, mrs vail, wife, woman, nurse, fur hat',
      desc: 'Mrs. Vivian Vail: fifty, handsome and tired, in a fur hat and a good black coat with snow still melting on its shoulders, a charm bracelet that chimes whenever she moves her hand. She sits very straight with her pocketbook in her lap, and she watches Desmond breathe like a nurse, because that’s what she was.',
      loc: locOf('vivian'),
      greet: [
        { if: 'confessed', say: '@vivian: I’ll take him home when they let me. Somebody ought to.' },
        { if: 'finale', say: '@vivian: Go on, then.' },
        { if: 'clue:divorce', say: '@vivian: You again. Sit down; you look worse than he does.' },
        { if: 'vivian_claim', say: '@vivian: Yes? I’ve told you: I rang him at nine past twelve, from home, and came straight over when I heard him go down. Somebody had to see to him besides that doctor in his bedroom slippers.' },
        { do: 'set:vivian_claim', say: '@vivian: You’re from the show. I’m his wife, for the moment. I telephoned him at nine minutes past twelve — from home, across the river — and when I heard him go down on the radio I came straight over. I was a nurse in the war. Somebody had to see to him besides that doctor in his bedroom slippers.' }
      ],
      topics: {
        call: {
          label: 'Your telephone call', nouns: 'call, telephone, phone, 12:09, from home, across the river, rang',
          rules: [
            { if: 'clue:divorce', say: '@vivian: From the lobby. I’ve said so. I’m not proud of it.' },
            { do: 'set:vivian_claim', say: '@vivian: At nine minutes past twelve. From home, across the river. I wanted to wish him luck — oh, all right. To remind him about the papers. That girl in the booth said he was on the air. As if I couldn’t hear that for myself.' }
          ]
        },
        lobby: {
          label: 'The lobby', nouns: 'lobby, house phone, switchboard, ticket, elevator, really', if: 'clue:house_phone',
          rules: [{ if: 'clue:divorce', say: '@vivian: The lobby. The bench by the elevators. I’ve told you.' }, { do: 'clue:divorce', say: VIVIAN_TRUTH }]
        },
        desmond: { label: 'Desmond', nouns: 'desmond, husband, him, condition, heart', say: '@vivian: His heart’s bad. Two years now. I’d have told the network myself if I thought they’d believe a wife. Whatever he swallowed tonight, his heart very nearly didn’t care for it.' },
        chloral_t: { label: 'Knockout drops', nouns: 'chloral, drug, drugged, knockout drops, poison, what was it', if: 'ch>=2', rules: [{ if: 'clue:chloral', say: '@vivian: Chloral hydrate. Ten grains of it would put a horse to sleep. Desmond isn’t a horse, and his heart is not a horse’s heart.' }, { say: '@vivian: The doctor says drugged. If you can bring me whatever he drank from, I’ll tell you with what. You don’t nurse two years in an army hospital and forget the smells.' }] },
        insurance: { label: 'Money', nouns: 'insurance, money, will, beneficiary, inherit', if: 'clue:divorce', say: '@vivian: Yes, I’m still the beneficiary of his life insurance. That’s precisely why I wanted the papers signed — so nobody could ever look at me the way you’re looking at me now.' }
      },
      shows: {
        cup: [{ if: 'clue:chloral', say: '@vivian: Chloral. I’ve told you. Put it somewhere safe.' }, { do: 'clue:chloral', say: 'Mrs. Vail takes the cup, tilts it to the lamp, and smells it once — quickly, professionally, the way you’d test milk.\n@vivian: Chloral hydrate. Knockout drops. That sharp smell, like a pear gone wrong in a hospital — you don’t forget it. And that grit on the bottom: it never dissolves all the way in tea. Somebody stirred it into his cup.' }],
        thermos: [{ if: 'clue:thermos_clean', say: '@vivian: Just tea. I’ve said.' }, { do: 'clue:thermos_clean', say: 'She unscrews the thermos and smells it, then pours a drop on her wrist and tastes it.\n@vivian: Tea. Honey, lemon. Nothing else. Whatever was in his cup didn’t come out of this.' }],
        honey_tin: { do: 'set:drops_clean', say: 'She cracks one of the Honey Drops in her back teeth, thoughtfully.\n@vivian: Honey and menthol. If these are poison, half the country’s dying of a sore throat.' },
        flask: { do: 'set:flask_clean', say: '@vivian: Rye. Bad rye. Nothing in it but bad judgment.' },
        chloral_bottle: { say: '@vivian: There it is. Chloral hydrate, a pharmacy bottle — a prescription for sleep. Whoever’s name is on that label doesn’t sleep.' },
        switch_slip: [{ if: 'clue:divorce', say: '@vivian: Yes. I know.' }, { do: 'clue:divorce', say: VIVIAN_TRUTH }],
        house_phone: [{ if: 'clue:divorce', say: '@vivian: Yes. I know.' }, { do: 'clue:divorce', say: VIVIAN_TRUTH }],
        '*': { say: '@vivian: I’m a nurse, not a detective. What am I looking at?' }
      },
      unknown: { say: '@vivian: I don’t know what you mean, and I’m too tired to find out.' },
      bye: { say: '@vivian: Shut the door. He hates a draft.' }
    },

    pruitt: {
      name: 'Pruitt', title: 'the sponsor’s man', suspect: true, art: 'pruitt', nouns: 'pruitt, lyle pruitt, mr pruitt, agency man, sponsor, adman, agent',
      desc: 'Lyle Pruitt, of the agency that handles Merriweather’s Honey Drops: forty-five, smooth as his client, in a gray flannel suit without a crease, his hair combed flat and shining. He turns a gold lighter over and over in his fingers and never lights anything with it.',
      loc: locOf('pruitt'),
      greet: [
        { if: 'confessed', say: '@pruitt: Merriweather’s will want a statement. I’ll write it. I write beautiful statements.' },
        { if: 'finale', say: '@pruitt: By all means. I bill by the hour.' },
        { if: 'ch>=2 !pruitt_met', do: 'set:pruitt_met', say: '@pruitt: Ah — the script editor. A terrible business. I heard every second of it from that chair. You’ll have come about the disc, I suppose. Everyone will.' },
        { if: 'ch>=2', say: '@pruitt: Yes? I’m listening. I always am — it’s what Merriweather’s pays me for.' },
        { say: '@pruitt: Not now, please — the show’s about to start, and I listen to every broadcast from this chair. It’s what Merriweather’s pays me for. Come back after.' }
      ],
      topics: {
        disc: {
          label: 'The air-check', nouns: 'air-check, aircheck, disc, acetate, recording, client copy',
          rules: [
            { if: 'acetate_given', say: '@pruitt: You have it. Merriweather’s would like it back when you’re done with it, unscratched.' },
            { say: '@pruitt: The client’s air-check is the client’s property, I’m afraid — Merriweather’s pays for that disc. If Desmond Vail was drunk on Merriweather’s time, then Merriweather’s will decide what becomes of the evidence. Unless you can show me it was something other than drink.' }
          ]
        },
        clause: { label: 'Merriweather’s', nouns: 'merriweathers, client, sponsor, honey drops, contract, morals clause, clause, letter', rules: [{ if: 'held:contract_letter|gone:contract_letter', say: '@pruitt: You have the letter. Read it as often as you like; it doesn’t get any kinder.' }, { do: 'give:contract_letter clue:morals_clause', say: '@pruitt: Merriweather’s is a family firm. Cough drops for children. Their contract with Mr. Vail has a morals clause — paragraph eleven — and drunk on the air is a morals matter. I keep the letter in my pocket every broadcast, signed, with the reason left blank. Here. Read it. It’s quite a letter.' }] },
        network: { label: 'The network', nouns: 'network, meridian, garvey, deal, one oclock', do: 'clue:network_deal', say: '@pruitt: At one o’clock Desmond was to sign with Meridian — coast to coast, as creator and owner of the Night Clerk, which made him very rich and Merriweather’s a very small fish. Garvey was listening tonight to decide. I imagine he’s decided.' },
        alibi: { label: 'Where you were', nouns: 'where, alibi, all evening, during the show, suite, chair, radio', say: '@pruitt: In this chair, with that radio, from a quarter to twelve. I rang for ice at ten past — the boy brought it at twelve-ten; ask him. I came up after the show to collect the disc, as I always do, and came straight back down.' },
        drops: { label: 'Honey Drops', nouns: 'honey drops, lozenge, lozenges, tin, drop', say: '@pruitt: I hand him a fresh tin before every broadcast. He takes one at every commercial. It’s in his contract — I wrote that paragraph myself. If you’re wondering whether there was something in the Honey Drops: there is honey in the Honey Drops.' }
      },
      shows: {
        cup: [{ if: 'acetate_given', say: '@pruitt: Yes, yes. Chloral. You’ve made your point; you have the disc.' }, { if: 'clue:chloral', do: 'give:acetate set:acetate_given', say: PRUITT_GIVES }, { say: '@pruitt: A teacup. Mr. Vail’s, I presume. It doesn’t tell me anything, I’m afraid — unless you know what was in it.' }],
        chloral: [{ if: 'acetate_given', say: '@pruitt: Yes, yes. Chloral. You have the disc.' }, { do: 'give:acetate set:acetate_given', say: PRUITT_GIVES }],
        chloral_bottle: [{ if: 'acetate_given', say: '@pruitt: Chloral, in a pharmacy bottle. How very sordid.' }, { do: 'give:acetate set:acetate_given', say: PRUITT_GIVES }],
        honey_tin: { say: '@pruitt: Smooth as a Merriweather’s. I wrote that line too.' },
        contract_letter: { say: '@pruitt: My letter. Paragraph eleven.' },
        '*': { say: '@pruitt: Charming. What does it prove?' }
      },
      gives: { '*': { say: '@pruitt: I’d rather not, thank you. Merriweather’s doesn’t like me to accept things.' } },
      unknown: { say: '@pruitt: I’m afraid that’s not something Merriweather’s has a position on.' },
      bye: { say: '@pruitt: Good night. Or good morning. Whichever it’s going to be.' }
    }
  };
  // Character cards on the case board: only what you'd know from meeting them.
  var ABOUT = {
    desmond: { age: 'fifty-four', role: 'Star of The Night Clerk, Radio Wexley’s midnight mystery serial' },
    hollis: { age: 'forty-seven', role: 'Producer of The Night Clerk' },
    teddy: { age: 'twenty-six', role: 'Staff announcer, and Desmond’s understudy' },
    winnie: { age: 'sixty-one', role: 'Staff organist at Radio Wexley for thirty-one years' },
    vivian: { age: 'about fifty', role: 'Desmond’s estranged wife; a nurse in the war' },
    pruitt: { age: 'about forty-five', role: 'Account man for Merriweather’s Honey Drops, the show’s sponsor' }
  };
  Object.keys(ABOUT).forEach(function (id) { S.npcs[id].about = ABOUT[id]; });

  // ================================================================ PUZZLES
  var EFFECT_PADS = [
    { id: 'step', label: 'Footsteps', sfx: 'step' },
    { id: 'creak', label: 'Door', sfx: 'creak' },
    { id: 'clock', label: 'Lobby clock', sfx: 'clock' },
    { id: 'glass', label: 'Ice in a glass', sfx: 'glass' },
    { id: 'thunder', label: 'Thunder', sfx: 'thunder' },
    { id: 'bell', label: 'Desk bell', sfx: 'bell' },
    { id: 'rain', label: 'Rain', sfx: 'rain' },
    { id: 'gate', label: 'Elevator gate', sfx: 'gate' }
  ];
  function T(t, r) { return { t: t, r: r }; }
  S.puzzles = {
    cut: {
      title: 'Forty seconds',
      spec: {
        kind: 'pick', title: 'Forty seconds', cols: 3, count: 3,
        prompt: 'Hollis wants exactly forty seconds out of tonight’s script. Pick three of the bracketed passages. Midge’s cue sheet says which ones carry sound cues — and the sponsor’s lines are never cut.',
        items: [
          { id: 'a', label: 'CLERK: the rain on the revolving door', sub: '14 seconds' },
          { id: 'b', label: 'GUEST: her sister in the old country', sub: '11 seconds' },
          { id: 'c', label: 'CLERK: the joke about the elevator', sub: '9 seconds' },
          { id: 'd', label: 'BELLBOY: “Right away, sir!”', sub: '3 seconds' },
          { id: 'e', label: 'CLERK: “Smooth as a Merriweather’s”', sub: '6 seconds' },
          { id: 'f', label: 'GUEST: the night of the fire, 1931', sub: '17 seconds' },
          { id: 'g', label: 'CLERK: the register, page by page', sub: '12 seconds' },
          { id: 'h', label: 'MANAGER: the radiators', sub: '8 seconds' },
          { id: 'i', label: 'CLERK: the lobby clock', sub: '13 seconds' }
        ],
        answer: ['a', 'c', 'f']
      },
      hints: ['Midge’s cue sheet marks three passages with sound cues in them — her sister, the register, the lobby clock — and the sponsor’s line can’t go. That leaves five.', 'Of the five that are left, only one set of three adds up to exactly forty seconds.', 'The rain on the revolving door (14), the elevator joke (9) and the night of the fire (17).'],
      solve: { do: 'give:pages give:carbon sfx:paper', say: 'Fourteen, nine and seventeen: forty seconds, on the nose. You strike the three passages through in red, roll two sheets and a carbon into the typewriter, and bang out clean pages. One set, on blue paper, for Desmond in Studio A. One carbon for Midge in the booth — the script tube will take it.' }
    },
    patch: {
      title: 'The patch bay',
      spec: {
        kind: 'rotate', title: 'The patch bay', prompt: 'Turn the switches and jacks until the program line runs from the studio line (top left) to the transmitter (bottom right).',
        w: 5, h: 3,
        tiles: [T('end', 1), T('straight', 1), T('corner', 2), T('tee', 0), T('corner', 1), T('straight', 0), T('tee', 2), T('corner', 0), T('straight', 1), T('corner', 2), T('corner', 3), T('straight', 1), T('tee', 1), T('corner', 1), T('end', 0)],
        src: { x: 0, y: 0 }, dst: [{ x: 4, y: 2 }], fixed: [0, 14]
      },
      can: 'ch>=1',
      hints: ['The line comes in at the top left and has to reach the transmitter at the bottom right. Ignore every piece that isn’t on the way.', 'It runs right two, down one, right two, down one.', 'Turn the elbows so the line goes: right, right, down, right, right, down.'],
      solve: { do: 'set:on_line sfx:click', all: 'The last jack seats with a click, and somewhere above you the transmitter’s hum changes key. Down in the booth the line meter’s needle jumps off its pin and starts to dance. Radio Wexley is back on the air — a record, for now, that Midge has spun to cover, but on the air.' }
    },
    cues: {
      title: 'The last scene’s effects',
      spec: {
        kind: 'sequence', title: 'The last scene’s effects', check: 'end', checkLabel: 'Send to Midge', max: 12,
        tapeHint: 'No cues yet', emptyText: 'No cues yet.', failText: 'Midge’s voice on the talkback: “That’s not what the page says. Read it again — every sound, in order, and nothing that doesn’t happen.”',
        prompt: 'From the last page: “The night clerk didn’t ring for the elevator. He took the stairs instead, every step complaining under him. Room Thirteen’s door groaned open on its one bad hinge. Down in the lobby, the clock cleared its throat, once. On the nightstand, ice settled in a glass. Outside, the sky broke in half — and somewhere far below, somebody rang for the night clerk. Snow fell past the window without a sound.” Mark Midge’s effects, in order, and send them.',
        pads: EFFECT_PADS,
        answer: ['step', 'creak', 'clock', 'glass', 'thunder', 'bell']
      },
      can: 'ch=1',
      hints: ['Every sound in the passage that actually happens, in the order it happens. Two of the pads are things that don’t happen.', 'He didn’t take the elevator, and the snow falls without a sound.', 'Footsteps, door, lobby clock, ice in a glass, thunder, desk bell.'],
      solve: { do: 'set:cues_sent sfx:send', say: 'You roll the cue list into a carrier and send it thunking down the tube. On the talkback, Midge: “Got it. Footsteps, door, clock, ice, thunder, bell. Get to mic one.”' }
    },
    aircheck: {
      title: 'The air-check',
      spec: {
        kind: 'match', title: 'The air-check', score: true,
        prompt: 'Midge plays the commercial break back over the talkback, sound by sound. Match each sound on the disc to what made it.',
        left: [
          { id: 's1', label: '12:08:05', sub: 'Two squeaks; footsteps going away' },
          { id: 's2', label: '12:08:40', sub: 'The organ goes thin — and ticks, once every turn' },
          { id: 's3', label: '12:09:30', sub: 'Close by mic two, under Teddy’s voice: tink… tink-tink' },
          { id: 's4', label: '12:10:50', sub: 'Two squeaks; footsteps back; a sip, and an “Ahh”' }
        ],
        right: [
          { id: 'lighter', label: 'A gold lighter, snapping shut' },
          { id: 'door_out', label: 'Desmond, going out for his cigarette' },
          { id: 'bracelet', label: 'A charm bracelet, jingling' },
          { id: 'disc9', label: 'A record on the organ’s own turntable — disc nine' },
          { id: 'tablets', label: 'A tin of stomach tablets, rattling' },
          { id: 'spoon', label: 'A spoon stirred in a cup and tapped on the rim' },
          { id: 'flaskcap', label: 'A hip-flask cap, unscrewing' },
          { id: 'door_in', label: 'Desmond, back at mic one, drinking his tea' }
        ],
        answer: { s1: 'door_out', s2: 'disc9', s3: 'spoon', s4: 'door_in' }
      },
      can: 'acetate_played',
      hints: ['Midge’s program log has times for most of these. And the studio door squeaks twice every time anybody goes through it.', 'The thin organ with a tick: Hollis and the record library can tell you about a scratched record. Tink, tink-tink: who stirs her tea like that?', 'Door out; disc nine; a spoon; door in.'],
      solve: { do: 'clue:disc_nine clue:spoon_air sfx:reveal', all: 'Laid side by side, the commercial break tells a different story from the one in the booth. At 12:08:05 Desmond went out for his smoke. At 12:08:40 the organ under Teddy stopped being the organ — it was a record, disc nine, ticking on the organ’s own turntable, which means nobody was playing. At 12:09:30, right beside mic two — beside mic one — a spoon went round a cup and tapped the rim: tink, tink-tink. And at 12:10:50 Desmond came back and drank.' }
    },
    score: {
      title: 'Walter’s score',
      spec: { kind: 'word', title: 'Walter’s score', glyphs: 'notes', text: 'FOR WINNIE FROM WALTER', showKey: true, prompt: 'Above the first bar of the Night Clerk theme, on a staff of its own, a line of notes that isn’t music. Each note is a letter; the key below says which. What does it say?' },
      can: 'cubby_open',
      hints: ['Each note stands for one letter; filled notes are the first half of the alphabet, hollow ones the second half, on the same lines and spaces.', 'Three words. The first is FOR.', 'FOR WINNIE FROM WALTER.'],
      solve: { do: 'clue:for_winnie sfx:reveal', say: 'FOR WINNIE FROM WALTER. Written in notes, above the first bar of the theme that has gone out every night for twelve years as “Music by Desmond Vail.” The Night Clerk’s theme was a love letter, and Walter Tullow wrote it for his wife.' }
    }
  };

  // ================================================================ CLUES (the case board)
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  S.clues = {
    'person:desmond': person('desmond', 'The Night Clerk. Went down at mic one on the air at 12:17. Drugged — and his heart is bad.'),
    'person:teddy': person('teddy', 'The announcer and understudy. Read the commercial at mic two, froze, and ran for the roof.'),
    'person:winnie': person('winnie', 'The organist, thirty-one years. Makes Desmond’s tea every night. Plays behind the screen, out of the booth’s sight.'),
    'person:vivian': person('vivian', 'Desmond’s wife, estranged. A nurse in the war. Turned up at 12:20 through a blizzard.'),
    'person:pruitt': person('pruitt', 'The sponsor’s agency man. Listened from suite 1701; took the client’s air-check downstairs after.'),
    tea_ritual: { title: 'His cup of tea', kind: 'time', text: 'Desmond pours one cup from his thermos before midnight and leaves it at mic one; he drinks it after the commercial — a sip, and an “Ahh.”' },
    smoke_break: { title: 'The commercial', kind: 'time', text: 'At every commercial Desmond goes out the studio door for a cigarette — two squeaks out, two back. Teddy reads at mic two; Winnie plays under, behind the screen.' },
    spoon_tap: { title: 'Tink, tink-tink', kind: 'thing', npc: 'winnie', text: 'Winnie stirs her tea and taps the spoon on the rim: tink, tink-tink. One, two-and. A musician’s habit.' },
    patch: { title: 'The torn patch cords', kind: 'thing', icon: 'scarf', text: 'Teddy’s scarf caught in the patch bay as he ran for the roof and tore the line to the transmitter out.' },
    dregs: { title: 'The cup at mic one', kind: 'thing', icon: 'chinacup', text: 'Desmond’s cup: an inch of cold tea, a gritty white film at the bottom, and a sharp medicinal smell.' },
    chloral: { title: 'Knockout drops', kind: 'word', npc: 'vivian', nouns: 'chloral, chloral hydrate, knockout drops', text: 'Vivian: chloral hydrate. Knockout drops, stirred into his cup; it never quite dissolves in tea.' },
    thermos_clean: { title: 'The thermos', kind: 'thing', icon: 'thermos', text: 'Vivian tasted Desmond’s thermos: tea, honey, lemon. Nothing else. The chloral went into the cup, not the thermos.' },
    program_log: { title: 'Midge’s program log', kind: 'time', icon: 'clipboard', nouns: 'log, program log', text: '12:08:05 door ×2, Desmond out. 12:08:40 organ thin — tick — disc 9? 12:09 Mrs. Vail on the booth phone. 12:10:50 door ×2, Desmond back, sip. 12:15 slurring. 12:17 down.' },
    winnie_roof: { title: 'At the parapet', kind: 'word', npc: 'teddy', text: 'Teddy: after the collapse Winnie brought his coat up to the roof, then stood alone at the parapet a minute in the snow before going down.' },
    audition: { title: 'Teddy’s audition', kind: 'thing', icon: 'sleeve', text: 'Teddy has sent four audition discs to Garvey at Meridian, doing Desmond’s part. He wanted it badly.' },
    network_deal: { title: 'One o’clock', kind: 'word', text: 'At one o’clock Desmond was to sign the Night Clerk to the Meridian Network as its creator and owner. Garvey was listening to decide.' },
    morals_clause: { title: 'Paragraph eleven', kind: 'thing', icon: 'agencyletter', text: 'Pruitt carries a signed letter ending Desmond’s sponsorship under the morals clause — the reason left blank — to every broadcast.' },
    house_phone: { title: 'The 12:09 call', kind: 'time', icon: 'callticket', nouns: 'call, 12:09 call, ticket', text: 'The switchboard: the 12:09 call to the booth came from the lobby house phone, not an outside line. A lady in a fur hat.' },
    lie_vivian: { title: 'Vivian’s call', kind: 'lie', npc: 'vivian', text: 'Said she telephoned at 12:09 from home, across the river. The switchboard says the lobby house phone.' },
    divorce: { title: 'In the lobby', kind: 'word', npc: 'vivian', text: 'Vivian sat in the lobby from five to twelve with divorce papers, kept downstairs by the elevator man until the doctor came. Still the beneficiary of his insurance.' },
    disc_nine: { title: 'Disc nine', kind: 'thing', icon: 'record', text: 'Air-check, 12:08:40: the organ goes thin and ticks every turn — Winnie’s record, disc nine, on the organ’s own turntable. Nobody was at the keys.' },
    spoon_air: { title: 'A spoon at mic one', kind: 'time', text: 'Air-check, 12:09:30, by mic two, under Teddy’s read: a spoon stirred in a cup and tapped on the rim — tink, tink-tink.' },
    lie_teddy_ad: { title: 'Teddy’s tell', kind: 'lie', npc: 'teddy', text: 'Said nobody came near mic one during his read — and looked straight at the organ screen.' },
    teddy_saw: { title: 'Behind him at mic one', kind: 'word', npc: 'teddy', text: 'Teddy: Winnie came up behind him during his read, at mic one by Desmond’s cup. Violet water; her hand going round; a spoon.' },
    lie_winnie_bench: { title: 'Winnie’s tell', kind: 'lie', npc: 'winnie', text: 'Said she never leaves the organ bench during a read — and her spoon went tink, tink-tink.' },
    bottle: { title: 'The bottle in the snow', kind: 'thing', icon: 'vial', text: 'In the drift below the parapet: an empty brown pharmacy bottle. “CHLORAL HYDR— … —LLOW … Ostrow’s Pharmacy … for sleep.”' },
    walter: { title: 'Written by Walter Tullow', kind: 'thing', icon: 'oldscript', text: 'The Night Clerk, No. 1, October 1939: written by Walter Tullow — Winnie’s husband. “Created by Desmond Vail” was pasted over it later.' },
    for_winnie: { title: 'The theme', kind: 'word', icon: 'score', text: 'The first notes above Walter’s 1939 score of the Night Clerk theme spell FOR WINNIE FROM WALTER.' }
  };

  // ================================================================ TOGETHER (two pairs of hands)
  var SHOW_END = 'You read. Your voice comes back at you off the studio walls, smaller than you expected — and then it doesn’t matter, because the night clerk is climbing the stairs, and in the booth, on the beat, Midge’s footsteps climb with him, every one of them complaining. Thirteen’s door groans on its one bad hinge. The lobby clock clears its throat, once. Ice settles in a glass. The sky breaks in half — Midge’s thunder sheet, rattling the booth window — and somewhere far below, somebody rings for the night clerk.\nBehind the screen Winnie brings in the theme, slow and minor and exactly on time. In the doorway Hollis holds up his stopwatch and mouths: thirty seconds. You read the last line — “Good night. I’m the night clerk. And I’ll be here.” — and the organ swells, and dies away, and at 12:30 exactly the network takes the line for its midnight news.\nThrough the glass, Midge takes her headphones off and puts her head down on the console for one long second.';
  var FLOOD = 'Down in the booth Midge leans on the switch, and the floodlight on the aerial blazes into life: the whole roof jumps out of the dark, white and blue and blinding, every flake hanging in the air like dust in a sunbeam. The drift along the parapet is suddenly a landscape of little shadows — and in one of them, just under the place where the snow on the parapet’s cap was brushed away, something small and brown lies half sunk, where it was thrown down hard.\nYou dig it out with numb fingers: a little brown pharmacy bottle, empty.';
  S.holds = {
    onair: {
      parts: ['read', 'effects'], actor: 'read', if: 'ch=1 on_line solved:cues !show_done',
      wait: { A: 'You lean into mic one. The little red light on the stand comes on. You start to read — “The night clerk didn’t ring for the elevator…” — and wait for Midge’s first footstep. (Midge has to be at her effects table at the same moment.)', B: 'You stand at the effects table with a hand on the gravel box, waiting for the voice at mic one.' },
      all: SHOW_END,
      do: 'set:show_done ch:2'
    },
    floodlight: {
      parts: ['light', 'search'], actor: 'search', if: 'ch>=4 !clue:bottle',
      wait: { A: 'You crouch at the drift along the parapet and plunge your hands in. It’s black as ink out here, and every handful is the same cold nothing. If only the tower floodlight were on — the switch is in the booth, and somebody has to hold it down while you look.', B: 'You lean on the tower light switch. Up on the roof, the floodlight blazes on the empty snow. Nobody’s up there looking.' },
      all: FLOOD,
      do: 'give:chloral_bottle clue:bottle sfx:reveal'
    }
  };

  // ================================================================ STAGES (triggers)
  function aIn(r) { return function (St) { return St.p.A.room === r; }; }
  function ready0(St) { return St.ch === 0 && !!St.solved.cut && !!St.flags.pages_given && !!St.flags.carbon_sent && !!St.flags.thermos_given; }
  var BROADCAST = 'Hollis lifts his hand. The red sweep hand climbs to the top of the clock — and drops.\n@hollis: Stand by… and you’re on.\nThree soft chimes. Then the organ comes up from behind the canvas screen in the corner of the studio — the Night Clerk’s theme, minor and slow, like somebody walking down a hotel corridor at night — and Desmond leans into mic one.\n@desmond: Good evening. I’m the night clerk. I have a key to every room in this hotel… and I know what goes on behind every door.\nFor eight minutes he holds the city in his hand. Then, at 12:08, the commercial. Desmond lays his script face down and slips out through the studio door for his cigarette — squeak, squeak — and Teddy steps up to mic two with the Merriweather’s copy, the organ purring under him from behind the screen. Soft. Softer than usual, you think. Thinner.\nThe little light on the booth telephone blinks. Midge picks it up without taking her eyes off her needles. “He’s on the air, Mrs. Vail,” she says, and, “…I’ll tell him,” and hangs up, and writes in her log.\n“…smooth as a Merriweather’s,” Teddy purrs. Squeak, squeak: Desmond is back at mic one just in time for the bridge, a little out of breath. He lifts his cup, sips, and gives the city his famous “Ahh.” Beside you, Hollis smiles at his stopwatch.\nAct two. At a quarter past, something goes wrong with Desmond’s voice. His s’s go soft. A line comes out twice. Hollis’s thumb stops on the stopwatch. At 12:17 Desmond sways, grabs at the stand, and goes down — microphone, stand and all — with a crash that slams every needle in the booth against its pin.\nThen nothing. Dead air. One second. Two. Teddy stares down at Desmond on the floor. Three. Four — and Teddy is gone, out through the squealing door; you hear him hammering up the iron stair toward the roof.\nMidge reaches for a record to cover — and the needle on the line meter wavers, and drops flat to zero.';
  S.triggers = [
    { id: 'carbon_in', if: function (St) { return St.items.carbon === 'B'; }, do: 'set:carbon_sent' },
    { id: 'call_booth', if: function (St) { return ready0(St) && St.p.A.room !== 'booth'; }, all: { A: 'The clock over the hall door says three minutes to midnight. The talkback speakers crackle in every room on the floor: “Script editor to the booth. Now, please.” That’s Hollis, trying very hard to sound calm.' } },
    { id: 'showtime', if: function (St) { return ready0(St) && St.p.A.room === 'booth'; }, all: BROADCAST, do: 'ch:1 clue:person:desmond bsfx:thunder' },
    // Mrs. Vail introduces herself the first time the player comes into the green room after the collapse.
    { id: 'vivian_intro', if: function (St) { return St.ch >= 2 && St.p.A.room === 'green' && !St.flags.vivian_claim && !St.flags.finale; }, do: 'set:vivian_claim clue:person:vivian', all: { A: 'The woman in the fur hat by the couch looks up as you come in.\n@vivian: You’re from the show. I’m his wife, for the moment. I telephoned him at nine minutes past twelve — from home, across the river — and when I heard him go down on the radio I came straight over. I was a nurse in the war. Somebody had to see to him besides that doctor in his bedroom slippers.' } },
    // Finding Teddy on the roof, and Mr. Pruitt in 1701, counts the moment you walk in on them.
    { id: 'teddy_intro', if: function (St) { return St.ch >= 1 && St.ch <= 2 && St.p.A.room === 'roof' && !St.flags.teddy_found; }, do: 'set:teddy_found clue:person:teddy', all: { A: 'Teddy is huddled in the lee of the transmitter shed with snow in his hair. He looks up at you like a dog that knows it has done something.\n@teddy: Is he — is he all right? I didn’t mean — I couldn’t make my mouth work. Four seconds. Four seconds of nothing on the air, and everybody in the city heard it. So I ran. Like a kid.' } },
    { id: 'pruitt_intro', if: function (St) { return St.ch >= 2 && St.p.A.room === 'suite' && !St.flags.pruitt_met && !St.flags.finale; }, do: 'set:pruitt_met clue:person:pruitt', all: { A: 'Mr. Pruitt doesn’t get up from his armchair by the radio. He turns his gold lighter over once.\n@pruitt: Ah — the script editor. A terrible business. I heard every second of it from that chair. You’ll have come about the disc, I suppose. Everyone will.' } },
    { id: 'vivian_lie', if: 'clue:house_phone vivian_claim !clue:lie_vivian', do: 'clue:lie_vivian', all: { A: 'From home, across the river, Mrs. Vail said — at 12:09, and here at 12:20, through a city with every street shut. The switchboard says the lobby house phone.' } },
    { id: 'ch3', if: function (St) { return St.ch === 2 && !!St.clues.chloral && !!St.clues.program_log && !!St.flags.teddy_found && !!St.flags.pruitt_met; }, do: 'ch:3' },
    { id: 'ch4', if: 'ch=3 solved:aircheck clue:divorce', do: 'ch:4' }
  ];

  // ================================================================ NOTES TAB: GOALS
  S.goals = [
    { id: 'g0a', if: 'ch=0', text: 'Cut exactly forty seconds from tonight’s script.', done: 'solved:cut' },
    { id: 'g0b', if: 'ch=0', text: 'Take Desmond his revised pages, in Studio A.', done: 'pages_given' },
    { id: 'g0c', if: 'ch=0', text: 'Send Midge a carbon of the cuts, by the script tube.', done: 'carbon_sent' },
    { id: 'g0d', if: 'ch=0', text: 'Bring Desmond his thermos of tea from the green room.', done: 'thermos_given' },
    { id: 'g0e', if: 'ch=0', text: 'Be in the control booth for the top of the hour.', done: 'ch>=1' },
    { id: 'g1a', if: 'ch=1', text: 'Get Radio Wexley back on the line — the patch bay, on the transmitter stair.', done: 'solved:patch' },
    { id: 'g1b', if: 'ch=1', text: 'Mark the effects for the last scene and send them to Midge.', done: 'solved:cues' },
    { id: 'g1c', if: 'ch=1', text: 'Finish the episode on the air: read at mic one while Midge runs the effects.', done: 'show_done' },
    { id: 'g2a', if: 'ch=2', text: 'Look at Desmond’s cup at mic one.', done: 'clue:dregs' },
    { id: 'g2b', if: 'ch=2', text: 'Find out what was in the cup.', done: 'clue:chloral' },
    { id: 'g2c', if: 'ch=2', text: 'Read Midge’s program log.', done: 'clue:program_log' },
    { id: 'g2d', if: 'ch=2', text: 'Find Teddy.', done: 'teddy_found' },
    { id: 'g2e', if: 'ch=2', text: 'Find out where the sponsor’s air-check disc went.', done: 'pruitt_met' },
    { id: 'g3a', if: 'ch=3', text: 'Find out where Mrs. Vail really telephoned from at 12:09.', done: 'clue:house_phone' },
    { id: 'g3b', if: 'ch<=3 ch=3|acetate_given', text: 'Get the air-check disc from Mr. Pruitt.', done: 'acetate_given' },
    { id: 'g3c', if: 'ch<=3 ch=3|acetate_given', text: 'Get the disc to Midge, so she can play it back.', done: 'acetate_played' },
    { id: 'g3d', if: 'ch<=3 ch=3|acetate_given', text: 'Match the sounds on the air-check to what made them.', done: 'solved:aircheck' },
    { id: 'g3e', if: 'ch=3 clue:house_phone', text: 'Put the switchboard ticket to Mrs. Vail.', done: 'clue:divorce' },
    { id: 'g4a', if: 'ch=4', text: 'Find out what Teddy saw at mic two: *watch* him while Midge asks.', done: 'clue:teddy_saw' },
    { id: 'g4b', if: 'ch=4', text: 'Ask Winnie where she was during the commercial, while Midge watches her.', done: 'caught:winnie_bench' },
    { id: 'g4c', if: 'ch=4', text: 'Search the roof by the tower floodlight.', done: 'clue:bottle' },
    { id: 'g4d', if: 'ch=4', text: 'Find out who really wrote the Night Clerk.', done: 'clue:walter' },
    { id: 'g4e', if: 'ch=4 cubby_open', text: 'Read the line of notes on Walter’s score.', done: 'solved:score' },
    { id: 'g4f', if: 'ch=4', text: 'When you can tell it all, ring the station chimes in Studio A.', done: 'finale' },
    { id: 'g5a', if: 'finale', text: 'Make your accusation in Studio A.', done: 'me.accused' },
    { id: 'g5b', if: 'confessed', text: 'Decide, with Midge, what to do with the truth.', done: 'ended' }
  ];

  // ================================================================ HINTS (first match wins)
  S.hints = [
    { id: 'end', if: 'ended', tiers: ['The case is closed, and Radio Wexley is signing on. Thank you for staying up.'] },
    { id: 'choose', if: 'confessed !ended', tiers: ['Talk it over with Midge in the chat, then choose. She’ll go along with what you think is right.', 'There’s no wrong answer. Each ending is its own kind of justice.'] },
    { id: 'accuse', if: 'finale !confessed', tiers: ['Make your accusation: the button is above the story. (Or *accuse*.) Name who, how and why. Midge will make hers from the booth.', 'Who was behind Teddy at mic one while her own record played? What went into the cup, and when? Whose show was it, really?', 'Winnie Tullow: she stirred chloral into his tea at mic one while he was out for his smoke — for the show Desmond took from Walter Tullow.'] },
    { id: 'chimes', if: FINALE_READY + ' !finale', tiers: ['You can tell it all now. Call everyone to Studio A.', 'In Studio A, *ring chimes*.'] },
    // chapter 4: off the record
    { id: 'teddy', if: 'ch=4 caught:teddy_ad !clue:teddy_saw', tiers: ['Teddy’s been caught looking at the organ screen. Ask him again — now he knows it.', 'In the booth: *ask Teddy about the commercial*.'] },
    { id: 'teddy_watch', if: 'ch=4 !clue:teddy_saw', tiers: ['Teddy was a yard from mic one all through his read. He says he saw nothing. Does he mean it?', 'In the booth, *watch Teddy* — Midge will ask him the question while you watch his face.'] },
    { id: 'winnie', if: 'ch=4 !caught:winnie_bench', tiers: ['Winnie says she never leaves the organ bench during a read. But the air-check says her record was playing.', 'Midge can watch Winnie’s face while you ask. In the booth, once Midge is watching her: *ask Winnie about the commercial*.'] },
    { id: 'flood', if: 'ch=4 !clue:bottle', tiers: ['Teddy said Winnie stood alone at the parapet after the collapse — in a blizzard. If you had something small to be rid of…', 'Go up to the roof and search the drift. It’s too dark alone: Midge can light the tower floodlight from the booth.', 'On the roof: *search drift*. Midge holds the floodlight switch at the same time.'] },
    { id: 'walter', if: 'ch=4 !clue:walter', tiers: ['Who really wrote the Night Clerk? Hollis remembers the station before the war — and the oldest scripts in your own script room aren’t like the others.', 'Winnie keeps her music in a cubby in the record library. Search it properly.', 'In the record library: *search cubby*, then *read first script*.'] },
    { id: 'score', if: 'ch=4 !solved:score', tiers: ['That line of notes above the first bar of Walter’s score isn’t a tune. It’s a message.', 'In the record library: *read score*. Each note is a letter; the key underneath says which.', 'It says FOR WINNIE FROM WALTER.'] },
    // chapter 3: the air-check
    { id: 'disc_play', if: 'ch<=3 acetate_played !solved:aircheck', tiers: ['Midge is playing the air-check back over the talkback. Match each sound to what made it.', 'Open the Air-check puzzle from your puzzles list. Midge’s log has the times; the studio door squeaks twice; Hollis knows about a record that ticks.', 'Door out: Desmond to his smoke. Thin organ with a tick: disc nine. Tink, tink-tink: a spoon. Squeaks back and an “Ahh”: Desmond drinking.'] },
    { id: 'disc_send', if: 'ch<=3 has:acetate !acetate_played', tiers: ['Midge can play the disc on the transcription table in the tape room, by the booth.', '*send air-check* — the script tube reaches Midge anywhere.'] },
    { id: 'disc_find', if: 'ch<=3 acetate_given !held:acetate !acetate_played', tiers: ['You’ve put the air-check down somewhere. Midge can’t play what she hasn’t got.', 'Find the air-check disc where you left it, *take* it, and *send* it to Midge.'] },
    { id: 'pruitt', if: 'ch=3 !acetate_given', tiers: ['Mr. Pruitt won’t let the sponsor’s disc go for a drunk. Would he for a poisoning?', 'Show Mr. Pruitt proof it was poison: the cup, or the “Knockout drops” card on your board.', 'In suite 1701: *show cup to Pruitt*.'] },
    { id: 'house', if: 'ch=3 !clue:house_phone', tiers: ['Mrs. Vail says she telephoned from home, across the river, at 12:09 — and was here by 12:20, with every street shut. The hotel switchboard keeps a ticket for every call.', 'There’s a house phone by the elevator on the seventeenth floor: *use house phone*.'] },
    { id: 'lobby', if: 'ch=3 !clue:divorce', tiers: ['The switchboard says the lobby. Put it to Mrs. Vail.', 'In the green room: *show ticket to Vivian*.'] },
    // chapter 2: the cup at mic one
    { id: 'cup', if: 'ch=2 !clue:dregs', tiers: ['Desmond drank from his cup at mic one just after the commercial. Is it still there?', 'In Studio A: *examine cup*.'] },
    { id: 'chloral', if: 'ch=2 !clue:chloral', tiers: ['Somebody up here nursed in an army hospital, and would know that smell.', 'Take the cup to Mrs. Vail in the green room: *show cup to Vivian*.'] },
    { id: 'log', if: 'ch=2 !clue:program_log', tiers: ['Midge logs everything that goes out on the air, to the second.', 'Go to the booth and *read program log* over Midge’s shoulder.'] },
    { id: 'teddy_find', if: 'ch=2 !teddy_found', tiers: ['Teddy ran up the transmitter stair. Is he still up there?', 'Go up to the roof and *talk to Teddy*.'] },
    { id: 'pruitt_find', if: 'ch=2 !pruitt_met', tiers: ['The sponsor’s air-check disc is gone from the cutter. Who takes the client’s copy?', 'Mr. Pruitt has suite 1701, down the fire stairs on the seventeenth floor. Go and talk to him.'] },
    // chapter 1: dead air
    { id: 'scarf', if: 'ch=1 !solved:patch at:scarf:stair', tiers: ['The line died somewhere between the booth and the transmitter — the way Teddy ran.', 'On the transmitter stair, something is wound through the patch cords. *take scarf*.'] },
    { id: 'patch', if: 'ch=1 !solved:patch', tiers: ['The patch bay on the transmitter stair needs putting back together.', 'On the transmitter stair: *use patch bay*.'] },
    { id: 'cues', if: 'ch=1 !solved:cues', tiers: ['Midge needs the effects for the last scene, in order — they’re in Desmond’s words on the last page.', '*write cues* (or *use cue sheet*) and send them down to Midge.'] },
    { id: 'onair', if: 'ch=1 !show_done', tiers: ['Somebody has to finish the episode, and you have the script.', 'Go to Studio A and *read script* at mic one. Midge runs the effects at the same moment.'] },
    // chapter 0: stand by
    { id: 'cut', if: 'ch=0 !solved:cut', tiers: ['Hollis needs forty seconds out of tonight’s script. Midge’s cue sheet says what mustn’t go.', '*cut script*: three passages that come to exactly forty seconds, with no sound cue and no sponsor line in them.', 'The rain on the revolving door (14), the elevator joke (9) and the night of the fire (17).'] },
    { id: 'carbon', if: 'ch=0 !carbon_sent', tiers: ['Midge needs a carbon of the cuts in the booth, to run her cues on time.', '*send carbon* — the script tube reaches the booth.'] },
    { id: 'pages', if: 'ch=0 !pages_given', tiers: ['Desmond needs his revised pages before the top of the hour.', 'In Studio A: *give pages to Desmond*.'] },
    { id: 'thermos', if: 'ch=0 !thermos_given', tiers: ['Desmond doesn’t go on without his tea.', 'Winnie has his thermos ready in the green room: *take thermos*, then in Studio A, *give thermos to Desmond*.'] },
    { id: 'booth', if: 'ch=0', tiers: ['Everything’s ready. Midnight is called from the booth.', 'The control booth is northeast of the station hall: *go to control booth*.'] }
  ];

  // ================================================================ TRY ANYTHING (story verbs)
  function nameOf(ctx, o) {
    if (!o) return null;
    if (o.t === 'partner') return ctx.S.p[ctx.them].name;
    var e = o.t === 'item' ? S.items[o.id] : o.t === 'feat' ? S.features[o.id] : o.t === 'npc' ? S.npcs[o.id] : null;
    if (!e) return null;
    return o.t === 'npc' || e.proper ? e.name : 'the ' + e.name;
  }
  function fun(none, some) {
    return function (ctx) {
      var nm = nameOf(ctx, ctx.ev && ctx.ev.o);
      if (nm && !some) return false;
      ctx.to(ctx.me, nm ? some.replace(/\{it\}/g, nm).replace(/\{It\}/g, nm.charAt(0).toUpperCase() + nm.slice(1)) : none);
      return true;
    };
  }
  function byWord(table, dflt) {
    return function (ctx) {
      var w = String((ctx.ev && ctx.ev.text) || '').toLowerCase().split(/\s+/)[0];
      return (table[w] || dflt)(ctx);
    };
  }
  var SHOUT = byWord({ scream: fun('You open your mouth to scream and remember where you are. In a radio station you never know which microphone is live.', 'You scream at {it}. Somewhere, a needle twitches.') },
    fun('“Hello?” you call — and then you clap a hand over your own mouth. Every microphone on this floor could be live. Down the hall, somebody hisses “Shh!”', 'You call out to {it}. It doesn’t answer; nothing up here does, except by talkback.'));
  var SING = byWord({
    whistle: fun('You whistle three notes of the Night Clerk theme. It’s catching. Everybody on this floor has been whistling it for twelve years.', 'You whistle at {it}. It doesn’t whistle back.'),
    hum: fun('You hum the Night Clerk theme under your breath. Minor, slow, like somebody walking down a hotel corridor at night. It’s a lovely tune, really. Someone wrote it with care.', 'You hum at {it}.')
  }, fun('You sing a bar of “Smooth as a Merriweather’s.” You immediately regret it.', 'You play a little tune on {it}. Nobody asks for an encore.'));
  S.verbs = {
    call: SHOUT, shout: SHOUT, yell: SHOUT, scream: SHOUT,
    play: SING, sing: SING, whistle: SING, hum: SING,
    jump: fun('You jump on the spot. Seventeen floors of hotel guests, below you, ignore it.', 'You eye {it}, and think better of jumping on it.'),
    dance: fun('You do a little soft-shoe. Somewhere, Midge would add the taps.', 'You dance with {it}. It leads.'),
    clap: fun('You clap once. In Studio A that would have been swallowed whole; out here it rattles down the hall.', 'You applaud {it}.'),
    laugh: fun('You laugh, too loud, the way people do at one in the morning.', 'You laugh at {it}. It isn’t funny, which makes it funnier.'),
    cry: fun('You let yourself have ten seconds. Then you wipe your face. There’s a show to finish, and a case.', 'You have a small cry about {it}. It’s been that kind of night.'),
    sit: fun('You sit down for a moment on the nearest thing that will hold you. It feels like the first time since eleven.', 'You sit on {it} for a moment.'),
    sleep: fun('Sleep? Nobody at Radio Wexley sleeps until the station signs off — and tonight it isn’t going to.', 'Not now.'),
    eat: fun('There’s nothing to eat on the eighteenth floor except Hollis’s stomach tablets.', 'Better not eat {it}.'),
    drink: fun('Not tonight. Not anything anybody else has poured.', 'Not {it}. Not tonight.'),
    pray: fun('You close your eyes and ask whoever is listening — the network, maybe — for a little help.', 'You close your eyes for a moment.'),
    think: fun('You think hard. Tell Midge what you’re thinking — start a line with a quote mark — or look at the case board.', 'You think about {it}. Examining it might tell you more: *x* it.'),
    wave: fun('You wave at the booth window. Midge waves back with one finger, without looking up.', 'You wave at {it}.'),
    knock: fun('You knock on the nearest wall. It’s soundproofed. Your knock goes nowhere.', 'You knock on {it}. Nothing answers.'),
    smile: fun('You smile. It helps, a little.', 'You smile at {it}.'),
    climb: fun('There’s nothing here to climb but the transmitter stair.', 'You can’t climb {it}.')
  };

  // ================================================================ OPENING
  S.onStart = { say: 'Friday, January 16th, 1953 — twenty minutes to midnight. Eighteen floors above a city that has disappeared under the worst snow in thirty years, Radio Wexley is getting ready to go on the air.\nYou are the new script editor of The Night Clerk, the station’s midnight mystery serial, live at twelve: Desmond Vail as the night clerk who has a key to every room in the hotel. Tonight’s episode is number 612, “The Guest in Room Thirteen,” and tonight a man from the Meridian Network is listening in New York, deciding whether to take the show coast to coast.\nThere is a note on your typewriter from Hollis, the producer, in red pencil. Read it.' };
  S.onJoin = [
    { if: 'B.bot', say: 'You’re Midge — Margaret Kaminski — Radio Wexley’s sound-effects engineer, and tonight the whole board is yours. (This lane is played by the story.)' },
    { say: 'You’re in the control booth of Radio Wexley, twenty minutes before The Night Clerk goes out live at midnight.' }
  ];

  // ================================================================ THE ACCUSATION
  var HOWS = [
    { id: 'cup', label: 'Stirred it into his tea at mic one while he was out for his smoke' },
    { id: 'lozenge', label: 'Hid it in one of the sponsor’s Honey Drops' },
    { id: 'thermos', label: 'Put it in his thermos in the green room' },
    { id: 'flask', label: 'Slipped it into a nip from a hip flask' }
  ];
  var WHYS = [
    { id: 'walter', label: 'For the show Desmond took from Walter Tullow' },
    { id: 'part', label: 'To take over the part of the Night Clerk' },
    { id: 'clause', label: 'To break his contract with the sponsor' },
    { id: 'insurance', label: 'For his life insurance' }
  ];
  function labelOf(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label; return id || '—'; }
  function lc(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  var CONFESSION = 'Winnie sets her knitting bag down on the floor beside the organ. For a moment she looks at the organ, and not at any of you.\n' +
    '@winnie: Walter wrote the Night Clerk at our kitchen table in 1939. Every word. And the theme — he wrote that for me, and I played it for him on the piano while he typed, until we both knew it by heart. He was sick by then. Desmond came with fifty dollars a script and a paper that said “all rights,” and Walter signed it, because we owed the doctors. He died in ’41.\n' +
    '@winnie: Twelve years I’ve played Walter’s theme under that man’s voice. Six hundred and twelve times. And tonight he was going to sign it away to Meridian, coast to coast, as creator and owner, with Walter’s name nowhere — nowhere — and the network man listening.\n' +
    '@winnie: I only meant him to sound like what he is. Slurring, on the air, in front of Mr. Garvey. No contract. A little of my sleeping draught in his tea, while Teddy read and my record played. I’ve been putting his cup to rights for seven years; nobody looks twice at the organist. I didn’t know about his heart. Nobody tells the organist anything.\n' +
    'Desmond, on the organ bench, hasn’t looked up. When he speaks, it’s to the floor.\n' +
    '@desmond: Walter Tullow wrote the first thirty. I bought them. I put my name on them. …Everybody does.\n' +
    '@winnie: Not everybody, Desmond.\n' +
    'Hollis clears his throat. He looks at you, and then through the glass at Midge.\n' +
    '@hollis: The police come up with the plows at dawn. The station signs on at five. What happens to what you two know — that’s yours to decide.';
  S.accuse = {
    if: 'finale', notYet: 'Not yet. At Radio Wexley an accusation is made in Studio A, in front of everyone — once you’ve rung the chimes to call them.',
    suspects: ['teddy', 'pruitt', 'winnie', 'vivian'],
    hows: HOWS, whys: WHYS,
    answer: { who: 'winnie', how: 'cup', why: 'walter' },
    reveal: function (ctx) {
      var S2 = ctx.S, acc = S2.accuse;
      var line = function (pl) {
        var a = acc[pl] || {};
        var who = S.npcs[a.who] ? S.npcs[a.who].name : 'no one';
        return S2.p[pl].name + ' names ' + who + ': ' + lc(labelOf(HOWS, a.how)) + ' — ' + lc(labelOf(WHYS, a.why)) + '.';
      };
      ctx.all('Nobody in Studio A moves. Even the snow at the window seems to wait.\n\n' + line('A') + '\n' + line('B'));
      var ans = S.accuse.answer, a = acc.A || {}, b = acc.B || {};
      var right = function (x) { return x.who === ans.who && x.how === ans.how && x.why === ans.why; };
      if (right(a) && right(b)) { ctx.act('set:both_right'); ctx.all('Who, how and why — both of you, to the letter. Winnie Tullow folds her hands in her lap, and for the first time tonight she looks her age.'); }
      else if (a.who === 'winnie' && b.who === 'winnie') ctx.all('You both have the right person, if not every piece of it — and between the two of you, you have all of it. Winnie Tullow folds her hands in her lap, and for the first time tonight she looks her age.');
      else if (a.who === 'winnie' || b.who === 'winnie') ctx.all('Not both of you — but one of you has it. ' + S2.p[a.who === 'winnie' ? 'A' : 'B'].name + ' named Winnie. And Winnie Tullow folds her hands in her lap, and for the first time tonight she looks her age.');
      else ctx.all('Neither of you — and in the silence after, it’s Winnie Tullow who speaks, folding her hands in her lap, looking for the first time tonight like a woman of sixty-one.\n@winnie: No, dears. No. It was me.');
      ctx.all(CONFESSION);
      ctx.act('set:confessed');
    }
  };

  // ================================================================ THE CHOICE & EPILOGUE
  var EPILOGUE = {
    air: 'At five o’clock, as the plows come grinding up the avenue eighteen floors below, Radio Wexley signs on. You wrote it in an hour on the typewriter that has been waiting all week for No. 613; Teddy reads it at mic two, steady as a rock. What happened at mic one last night, and how, and why — and the name of the man who wrote the Night Clerk at a kitchen table in 1939: Walter Tullow.\nThe switchboard lights up like a Christmas tree and stays lit until noon. Ruby gives up answering and just says “Yes, honey, we know.” The police, arriving at six with snow on their hats, find they are the last people in the city to hear the story.\nMeridian doesn’t take the Night Clerk. In March it takes a new midnight serial instead, written by Radio Wexley’s script editor and announced by Teddy Brisco, who has stopped carrying a flask. The first episode opens with eight bars of organ that the listeners say they almost recognize.',
    detective: 'At dawn the police come up in the elevator with snow on their shoulders: a tired detective in a wet hat and two patrolmen who have never been inside a radio station and keep touching things. You hand over the cup, the bottle, the switchboard ticket, the air-check and the score, and walk the detective along your case board card by card, in order. He reads it twice and says it’s the tidiest case anyone has handed him in twenty years.\nWinnie goes down with them quietly, in her good coat, with her knitting bag. In March a jury that has been listening to the Night Clerk for twelve years listens to Winnie Tullow for an afternoon. They find her guilty; the judge is gentle with her; and on the court’s papers, for the first time anywhere, the Night Clerk is “created by Walter Tullow.” Meridian takes the show after all, with a new star. The royalties go to Walter’s widow, who signs them over, from her cell, to the musicians’ fund.',
    desmond: 'At five o’clock Desmond Vail, gray, in his hotel blanket, sits down at mic one for the last time. Midge gives him his cue through the glass. He tells the city who wrote the Night Clerk: Walter Tullow, in 1939, at a kitchen table, for fifty dollars a script, while he was dying. He says he is sorry. It is not quite the voice that held the city in its hand last night, but it’s his own.\nHe doesn’t say why his voice broke on the air last night — the police hear that from you at six, and take Winnie down in the elevator with her knitting bag. But before they go he asks for the theme, and Winnie, who is still allowed, plays it once more on the studio organ, slowly, the way Walter wrote it.\nMeridian calls at nine to cancel everything. Desmond says it’s the best night’s work he’s done in years, and then he goes home with his wife, who has decided to wait a while longer about the papers.'
  };
  S.choices = {
    if: 'confessed',
    title: 'What do you do with the truth?',
    options: [
      { id: 'air', label: 'Tell it on the air at five', sub: 'The whole story — and Walter Tullow’s name — when the station signs on.' },
      { id: 'detective', label: 'Give it all to the police at dawn', sub: 'Every card on the board, in order, and let the law weigh it.' },
      { id: 'desmond', label: 'Make Desmond say it himself', sub: 'At mic one, in his own voice: who really wrote the Night Clerk.' }
    ],
    done: function (ctx) {
      var St = ctx.S, c = St.choice.A;
      ctx.all(EPILOGUE[c] || EPILOGUE.detective);
      var extra = [];
      if (St.flags.scarf_back) extra.push('Teddy keeps the maroon scarf with the three patch cords still knotted in it, and hangs it in the booth, over the effects table, where Midge can see it every night and he can never forget.');
      if (St.flags.desmond_told) extra.push('Desmond never says Walter’s name easily, but he says it; and every year on the sixth of October, somebody leaves a jar of honey outside the studio door with no card.');
      if (St.flags.both_right) extra.push('Midge pins the case board up in the tape room, between the shelves of air-checks, and nobody is allowed to take it down.');
      extra.push('In the booth Midge writes the last line in her program log — 5:00 SIGN ON — and under it, smaller: “Good night. I’m the night clerk. And I’ll be here.” Then she puts the cover on her console, and goes home through the snow.');
      ctx.all(extra.join('\n\n'));
      ctx.act('ch:5 end');
    }
  };

  // ================================================================ MIDGE, THE PARTNER (keepers-bot.js)
  // Conditions are evaluated as B: me./has:/in: are Midge; them./thas:/tin: are the player.
  function bIn(St, r) { return St.p.B.room === r; }
  // Where Midge needs to be: the tape room to look at the cutter (once) and to play the disc;
  // otherwise her booth.
  function wantTape(St) { return (St.ch >= 2 && !St.pf.B.cutter) || (St.items.acetate === 'B' && !St.flags.acetate_played); }
  function notHome(St) { return !St.ended && !bIn(St, 'booth') && !wantTape(St); }
  function logNotShown(St) { return St.ch >= 2 && St.items.program_log === 'B' && St.p.A.peek !== 'program_log' && !St.clues.program_log && St.p.A.room !== St.p.B.room; }
  function aWatchingTeddy(St) { return St.ch >= 3 && !St.flags.finale && WHERE.teddy(St) === 'booth' && St.p.A.room === 'booth' && bIn(St, 'booth') && St.p.A.watching === 'teddy' && !St.flags['caught:teddy_ad']; }
  function winnieToWatch(St) { return WHERE.winnie(St) === 'booth' && St.p.A.room === 'booth' && bIn(St, 'booth') && St.p.B.watching !== 'winnie' && !St.flags['caught:winnie_bench'] && !St.flags.finale; }
  // Anything the player sends her that isn't hers goes straight back up the tube.
  var KEEPS = { carbon: 1, program_log: 1, acetate: 1 };
  function returnable(St) { for (var id in S.items) if (!KEEPS[id] && St.items[id] === 'B') return id; return null; }
  function aChose(St) { return !!St.flags.confessed && !!St.choice.A && St.choice.B !== St.choice.A && !St.ended; }
  function chose(id) { return function (St) { return aChose(St) && St.choice.A === id; }; }
  S.bot = {
    face: 'midge',
    player: 'B', name: 'Midge', join: 'Midge',
    rules: [
      // chapter 0: stand by
      { id: 'hello', if: 'ch=0', after: 1500, chat: 'Booth here — Midge. Effects, board, and keeping us on the air. Hollis says you’re cutting forty seconds. Don’t cut my cues: I’m sending you the cue sheet now.' },
      { id: 'send_cues', if: 'ch=0 has:cue_sheet', cmd: 'send cue sheet' },
      { id: 'carbon', if: 'has:carbon', chat: 'Carbon’s in. Twelve, thirteen and fourteen still standing. You’re a doll.' },
      { id: 'pages_oops', if: 'has:pages', chat: 'These are Desmond’s pages, not mine. Back up the tube they go — give them to him in person, he likes to be handed things.' },
      { id: 'return', if: function (St) { return !!returnable(St); }, repeat: true, after: 1400, ev: function (game) { return { type: 'send', item: returnable(game.state) }; } },
      { id: 'booth0', if: function (St) { return St.ch === 0 && St.p.A.room === 'booth' && !ready0(St); }, chat: 'Welcome to the booth. Don’t touch anything with a red handle. That’s everything.' },
      // chapter 1: dead air
      { id: 'offline', if: 'ch=1 !solved:patch', after: 700, chat: 'We’re off the line — needle’s on the floor. It isn’t my board, it’s upstream: the patch bay on the transmitter stair. I can’t leave the console; the network clocks every second of dead air.' },
      { id: 'offline_ping', if: 'ch=1 !solved:patch', ping: 'emote:exclaim' },
      { id: 'online', if: 'ch=1 solved:patch !show_done', chat: 'We’re back! I’ve got a record on to cover. Hollis says finish the episode — you read, I run the effects. Mark me the cues for the last scene and send them down.' },
      { id: 'cues_in', if: 'ch=1 solved:cues !show_done', chat: 'Footsteps, door, clock, ice, thunder, bell. Got it. Get to mic one — when you start reading, I’m with you.' },
      { id: 'home', if: notHome, repeat: true, ev: { type: 'go', to: 'booth', text: 'go to the booth' } },
      { id: 'effects', if: 'ch=1 thold:onair:read in:booth !show_done', repeat: true, after: 800, cmd: 'use effects table' },
      { id: 'clear', if: 'show_done', after: 1200, chat: 'And we’re clear. The network has it. You were good — early on the thunder, but good.' },
      // chapter 2: the cup at mic one
      { id: 'to_tape2', if: function (St) { return St.ch >= 2 && !St.pf.B.cutter && !bIn(St, 'taperoom'); }, repeat: true, ev: { type: 'go', to: 'taperoom', text: 'go to the tape room' } },
      { id: 'cutter', if: 'ch>=2 in:taperoom !me.cutter', cmd: 'examine cutter' },
      { id: 'gone', if: 'me.cutter ch<=2 !pruitt_met', chat: 'Something else. The client’s air-check — I cut a disc of every show for the sponsor — it’s gone off the cutter. Pruitt always takes it down to his suite himself. 1701, one floor down. Nobody else would want it.' },
      { id: 'log_chat', if: 'ch=2 !clue:program_log', after: 2200, chat: 'I logged everything that went out tonight, to the second. I’ll hold it up for you — read it.' },
      { id: 'log_up', if: logNotShown, after: 900, ping: 'look', target: { t: 'item', id: 'program_log' } },
      { id: 'chloral', if: 'clue:chloral', chat: 'Chloral. Knockout drops — in his tea. Then it wasn’t a drunk. It was somebody in this building.' },
      { id: 'teddy_up', if: 'teddy_found !finale', chat: 'You found Teddy? Thank God. Tell him I need an announcer for the station breaks — the all-night records don’t announce themselves.' },
      // chapter 3: the air-check
      { id: 'want_disc', if: 'ch=3 !acetate_given', after: 1500, chat: 'If anything happened in that studio, it’s on the air-check. Get me the disc and I’ll play it back.' },
      { id: 'to_tape3', if: 'has:acetate !acetate_played !in:taperoom', repeat: true, ev: { type: 'go', to: 'taperoom', text: 'go to the tape room' } },
      { id: 'play', if: 'has:acetate in:taperoom !acetate_played', repeat: true, after: 900, cmd: 'play air-check' },
      { id: 'played', if: 'acetate_played !solved:aircheck', after: 600, chat: 'Listen to the break — not the voices, the little sounds. I’ll run it back as often as you like.' },
      { id: 'aircheck', if: 'solved:aircheck', after: 900, chat: 'Disc nine at 12:08:40. That’s Winnie’s comfort sting — the record she puts on when she needs her hands free. Why would she need her hands in the middle of Teddy’s read?' },
      { id: 'vivian_lobby', if: 'clue:lie_vivian !clue:divorce', chat: 'The lobby? She told me she was calling from home. I wrote it down.' },
      // chapter 4: off the record
      { id: 'teddy_here', if: function (St) { return St.ch === 4 && St.p.A.room === 'booth' && !St.flags['caught:teddy_ad'] && !St.clues.teddy_saw; }, chat: 'Teddy was a yard from mic one all through his read. *watch Teddy* — I’ll ask him.' },
      { id: 'ask_teddy', if: aWatchingTeddy, repeat: true, after: 1300, cmd: 'ask teddy about the commercial' },
      { id: 'teddy_caught', if: 'caught:teddy_ad !clue:teddy_saw', after: 1200, chat: 'He looked straight at the organ screen. Ask him again — gently. He’s a kid.' },
      { id: 'teddy_unwatched', if: 'ch>=3 teddy_lied !caught:teddy_ad', after: 1200, chat: 'Hm. Nobody was watching his face when he said that. *watch Teddy*, and I’ll ask him again.' },
      { id: 'winnie_chat', if: function (St) { return winnieToWatch(St); }, after: 400, chat: 'Winnie’s brought tea. I’ll keep my eyes on her — you ask her where she was during the commercial.' },
      { id: 'watch_winnie', if: winnieToWatch, repeat: true, after: 900, cmd: 'watch winnie' },
      { id: 'winnie_caught', if: 'caught:winnie_bench', after: 900, chat: 'Her spoon. Tink, tink-tink. Same as the air-check, right by mic one.' },
      { id: 'winnie_unwatched', if: 'ch=4 winnie_lied !caught:winnie_bench', after: 1200, chat: 'Nobody was watching her face when she said that. Ask her again here in the booth, where I can see her.' },
      { id: 'flood_idea', if: 'ch=4 clue:winnie_roof !clue:bottle', after: 2600, chat: 'Teddy said Winnie stood at the parapet by herself after the collapse. In a blizzard. If I wanted rid of something small… Go up and *search the drift* — I’ll put the tower floodlight on the roof from here.' },
      { id: 'flood', if: 'thold:floodlight:search in:booth !clue:bottle', repeat: true, after: 700, cmd: 'press tower light switch' },
      { id: 'bottle', if: 'clue:bottle', after: 900, chat: '“…LLOW.” Chloral, for sleep. Somebody on this floor doesn’t sleep.' },
      { id: 'walter', if: 'solved:score', after: 900, chat: '“For Winnie, from Walter.” Oh, Winnie.' },
      { id: 'ready', if: FINALE_READY + ' !finale', after: 1800, chat: 'I think we can tell it all now. Ring the chimes in Studio A — I’ll put it on the talkback.' },
      // the finale
      { id: 'accuse_chat', if: 'them.accused !me.accused', chat: 'My turn. Disc nine freed her hands, the spoon’s on the air-check by mic one, Teddy saw her behind him, and the bottle in the snow says …LLOW. Winnie — chloral in his cup while he was out for his smoke. For Walter.' },
      { id: 'accuse', if: 'them.accused !me.accused', ev: { type: 'accuse', who: 'winnie', how: 'cup', why: 'walter' } },
      { id: 'choose_air', if: chose('air'), chat: 'On the air at five. I’ll cue Teddy.' },
      { id: 'choose_police', if: chose('detective'), chat: 'The police, then. I’ll box up the evidence and label every piece.' },
      { id: 'choose_desmond', if: chose('desmond'), chat: 'His own voice, at his own mic. I’ll give him the cue.' },
      { id: 'choose', if: aChose, repeat: true, ev: function (game) { return { type: 'choose', choice: game.state.choice.A }; } }
    ]
  };

  S.hush = {
    lost: 'The talkback goes dead with a pop, and the booth with it. You can’t reach {them} at all for the moment. Whatever you do now, you do on your own.',
    found: 'The talkback crackles back to life — and {them} with it.',
    alone: 'You’re on your own for the moment, with the talkback dead. What you do still counts; {them} will catch up.'
  };

  // ================================================================ WORDING FOR THE ENGINE AND THE PAGE
  S.ui = {
    partnerWords: ['midge', 'partner', 'engineer', 'effects engineer', 'sound effects engineer', 'margaret'],
    partnerRole: 'your partner in the booth',
    accuseWait: 'Midge has to make hers too — she’s thinking it over at her console.',
    accuseNote: 'You and Midge each name who, how and why. You don’t have to agree.',
    chooseDisagree: 'Nothing goes out from Radio Wexley until you and Midge agree.',
    chooseWould: 'would choose',
    choseThey: 'has chosen',
    choseMe: 'You choose',
    chooseNeeds: 'It needs {them}’s say-so too.',
    chooseNote: 'You decide this together: you and Midge both have to choose the same.',
    sendHint: 'You can *send* it — the script tube reaches the booth from anywhere.',
    sendZone: 'the script tube reaches the booth from anywhere',
    loading: 'Warming up the tubes…',
    finding: 'Climbing eighteen floors to Radio Wexley…',
    inviteKicker: 'Live at midnight',
    inviteBody: 'A mystery for one, with Midge in the control booth: the star of Radio Wexley’s midnight serial goes down at the microphone, on the air, and the station has to stay on the air while you find out why.',
    offline: 'the snow',
    offlineBanner: 'The snow has the lines down — no connection. Keep going; {them} will catch up.',
    offlineDot: 'No connection. Your moves are kept and sent later.',
    partnerAway: 'off the line',
    stay: 'Stay on the air',
    endButton: 'Sign on',
    told: 'Radio Wexley signs on at five.',
    endPortrait: 'winnie',
    nameA: 'Script Editor',
    nameB: 'Midge'
  };

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.deadair = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
