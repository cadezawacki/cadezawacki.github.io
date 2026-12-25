/* Eleven Carriages to Morning — a story for the Keepers engine.
 *
 * SPOILERS: this file contains the whole solution of the mystery.
 *
 * Pure data (plus a few small functions) for keepers-engine.js. Player A is
 * the night inspector who made the game and boards at the engine end; B joined
 * by link and boards at the guard's van end. The locked mail van in the middle
 * of the train keeps them apart until they open it together.
 * UMD: window.__KeepersStories.aurelia in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'aurelia', v: 1,
    title: 'Eleven Carriages to Morning',
    blurb: 'Two night inspectors, hired on the day the line closes, ride the Aurelia sleeper on its very last run over the Gray Mountains to the sea. Somewhere after the Long Tunnel, a quiet young woman vanishes from compartment seven, and the Company’s strongbox is found nearly empty.',
    start: { A: 'corvane_front', B: 'corvane_rear' },
    startItems: { A: ['orders_a', 'key_front', 'lamp_a'], B: ['orders_b', 'key_rear', 'lamp_b'] },
    selfWatch: false,
    sendText: 'You roll {item} into a brass message tube and drop it into the pipe in the vestibule wall. It rattles away down the length of the Aurelia toward {them}.',
    recvText: '{item} drops out of the message tube in the nearest vestibule, still rattling — sent down the train by {me}.',
    watchText: 'You lean against the window frame where you can see {npc}’s hands and eyes, and say nothing at all.',
    waitText: 'You stand still and let the train’s long rhythm carry on around you for a moment.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words: look, examine (x) something, take, go east or west along the train (e, w — and n, s, up, down, in, out where there are doors), talk to someone, ask about a topic, show something to someone, give something to your partner, use or put something somewhere, hold or turn things. If one of you asks the questions while the other WATCHES the same person, the watcher catches their tells. Some things need both of you at once — at opposite ends of the train, or side by side.'
  };

  // Map positions are on a loose grid (x right, y down). The train runs in a line
  // along y = 6.2, engine on the left; Fellgate lies above it, Tallow and Gull Halt below.
  S.areas = { corvane: 'Corvane', front: 'The Front Carriages', rear: 'The Rear Carriages', tallow: 'Tallow Junction', fellgate: 'Fellgate', gull: 'Gull Halt' };

  // clock: in-game time when the chapter begins; until: a time its clock never passes; date: the day.
  // They follow the timetable in the rear orders: Corvane at dusk, Tallow 11.05 to 11.40 (the
  // platform clock says 11.40 as she leaves), Fellgate 1.55, Gull Halt 5.40, Seaholm 6.25.
  S.chapters = [
    { title: 'Eleven Carriages', sub: 'Corvane, at dusk', music: 'rails', time: 'dusk', date: '1934-03-30', clock: '18:30', until: '19:25' },
    { title: 'The Dining Car', sub: 'Evening, climbing into the mountains', music: 'sleeper', time: 'dusk', date: '1934-03-30', clock: '19:30', until: '22:55', step: 3 },
    { title: 'Tallow Junction', sub: 'Eleven at night', music: 'night', time: 'night', date: '1934-03-30', clock: '23:05', until: '23:40' },
    { title: 'Compartment Seven', sub: 'Fellgate, two in the morning', music: 'tension', time: 'night', date: '1934-03-31', clock: '02:05', until: '02:55' },
    { title: 'The Wrong Carriage', sub: 'Fellgate, three in the morning', music: 'mystery', time: 'night', date: '1934-03-31', clock: '03:00', until: '04:55' },
    { title: 'The Last Water Stop', sub: 'Gull Halt, at dawn', music: 'intrigue', time: 'dawn', date: '1934-03-31', clock: '05:40', until: '06:20' },
    { title: 'Epilogue', sub: '', music: 'epilogue', time: 'day', date: '1934-03-31', clock: '06:30' }
  ];
  // In-game minutes per world-changing action (by either player): a carriage’s length at a walk.
  S.clock = { step: 1 };
  // Days that matter, for the calendar on the case board.
  S.calendar = [
    { date: '1934-03-29', label: 'The Aurelia Line Company hires two night inspectors' },
    { date: '1934-03-30', label: 'The line’s last day. The Aurelia’s last run leaves Corvane at dusk' },
    { date: '1934-03-31', label: 'Marrow Halt 1.30 (the slip coach), Fellgate 1.55, Gull Halt 5.40, Seaholm 6.25: the end of the line', if: 'clue:timetable' },
    { date: '1934-03-31', label: 'Two in the morning, at Fellgate: the lady in C7 is missing', if: 'ch>=3' }
  ];

  // Rooms that are part of the train (the saloon only once it is coupled on).
  var TRAIN = { footplate: 1, tender: 1, saloon: 1, baggage: 1, sleeper_a: 1, a_berth: 1, a_director: 1, sleeper_b: 1, kitchen: 1, dining: 1, mail_van: 1, sleeper_c: 1, c7: 1, c2: 1, pantry: 1, day_coach: 1, lounge: 1, guard_van: 1, slip_coach: 1 };
  function aboard(St, pl) { var r = St.p[pl].room; return !!TRAIN[r] && (r !== 'saloon' || !!St.flags.saloon_on); }
  var NOEXIT = [{ if: 'moving', say: 'Only carriage wall that way, and beyond it the dark going by.' }];

  // ================================================================ ROOMS
  S.rooms = {
    // ------------------------------------------------ Corvane (the two ends of Platform One)
    corvane_front: {
      name: 'Corvane, the Engine End', area: 'corvane', pos: [0.6, 4.8], amb: 'station', short: 'Corvane (front)',
      desc: 'The far end of Platform One at Corvane, past the last gas lamp, where the glass roof gives out and the sleet comes in sideways. The Aurelia stands here with her fire up — a long green engine with her name in brass along the boiler, breathing steam into the dusk. Back along the platform, porters have roped off the middle of the train while the mail van is loaded. Nobody passes the rope until the strongbox is aboard. Your way is up the iron steps, into the cab.',
      exits: { in: { to: 'footplate', say: { do: 'pset:aboard', say: 'You climb the iron steps onto the footplate.' } } },
      noexit: 'A porter with a face like a shut door stands at the rope. The strongbox is going aboard, and nobody passes until it has.',
      enter: { do: 'pclr:aboard' }
    },
    corvane_rear: {
      name: 'Corvane, the Guard’s End', area: 'corvane', pos: [19.4, 4.8], amb: 'station', short: 'Corvane (rear)',
      desc: 'The rear end of Platform One, by the parcels office, where the roof drips onto the ballast. The guard’s van stands here with its lamp lit, and behind it, at the very tail of the train, a sleeping car with every blind drawn and a board under its windows: MARROW HALT — SLIP COACH. Up the platform, porters have roped off the middle of the train while the mail van is loaded. Your way is into the guard’s van.',
      exits: { in: { to: 'guard_van', say: { do: 'pset:aboard', say: 'You swing up into the guard’s van.' } } },
      noexit: 'A porter with a face like a shut door stands at the rope. The strongbox is going aboard, and nobody passes until it has.',
      enter: { do: 'pclr:aboard' }
    },

    // ------------------------------------------------ The front carriages
    footplate: {
      name: 'The Footplate', area: 'front', pos: [2, 6.2], amb: 'engine', short: 'Footplate',
      desc: [
        { if: 'at_gull', say: 'Gray light comes in at the cab windows now, and with it the smell of salt. [[arvid|Arvid leans out on his side, watching the water column. ]][[anton|Anton has the fire banked low.|The fire is banked low.]] Down the iron steps is the water column at Gull Halt.' },
        { if: 'at_fellgate', say: 'The Aurelia stands on the long curve through Fellgate, simmering. Sleet ticks on the cab roof. [[arvid|Arvid has his arms folded on the window ledge. ]][[anton|Anton sits on the toolbox with his cap over his eyes.]] The steps go down to the curve, north of the train.' },
        { if: 'at_tallow', say: 'The engine stands at Tallow with her safety valves sighing. Down the steps on the south side, the water column swings out over the tender, and the junction’s lamps run off into the sleet.' },
        { if: 'at_corvane', say: 'The cab of the Aurelia: a wall of brass and gauges, a firebox door glowing at its edges, a regulator handle as long as your arm. [[arvid|Arvid stands at the regulator. ]][[anton|Anton feeds the fire.]] On the cab side, under the window, a brass number plate catches the firelight. Behind you, a narrow door leads into the corridor tender. The platform is out and down the steps.' },
        { say: 'The cab of the Aurelia, roaring: a wall of brass and gauges, a firebox door glowing at its edges, a regulator handle as long as your arm. [[arvid|Arvid stands at the regulator. ]][[anton|Anton swings coal into the fire.]] On the cab side, under the window, a brass number plate catches the firelight. Behind you, a narrow door leads into the corridor tender — the Aurelia’s tender has a passage along its side, so crews can change on the run.' }
      ],
      exits: {
        e: 'tender',
        out: { to: 'corvane_front', if: 'at_corvane', hidden: '!at_corvane' },
        s: { to: 'tallow_water', if: 'at_tallow', hidden: '!at_tallow' },
        n: { to: 'fellgate_front', if: 'at_fellgate', hidden: '!at_fellgate' },
        d: { to: 'gull_water', if: 'at_gull', hidden: '!at_gull' }
      },
      noexit: NOEXIT
    },
    tender: {
      name: 'The Corridor Tender', area: 'front', pos: [3.4, 6.2], amb: 'engine', short: 'Tender',
      desc: 'A narrow passage runs along the side of the tender: a steel wall on one hand, and on the other a long hatch looking into the coal space — a black hill of coal under a caged lamp, with a shovel hung on two hooks by the coal door. It is the coldest, dirtiest corridor on any train in the country, and the Aurelia’s crews are proud of it. On the inside of the coal door, someone has chalked a small star.',
      exits: { w: 'footplate', e: 'baggage' },
      noexit: NOEXIT
    },
    saloon: {
      name: 'The Private Saloon', area: 'front', pos: [4.1, 5.0], surface: 'wood', amb: 'room', short: 'Saloon',
      desc: [
        { if: '!saloon_on', say: 'A private saloon standing on the siding: dark varnish, brass rails, two armchairs, a writing desk, a little stove ticking. The windows are fogged. It looks like a gentleman’s study that has decided to travel.' },
        { say: 'The private saloon, coupled behind the tender now and swaying with the train: two armchairs, a writing desk with a leather folder on it, a little stove ticking. It smells of good cigars and wet wool. Hugo has made himself at home.' }
      ],
      exits: {
        out: { to: 'tallow_siding', if: 'at_tallow !saloon_on', hidden: 'saloon_on' },
        se: { to: 'baggage', if: 'saloon_on', hidden: '!saloon_on' }
      },
      noexit: NOEXIT
    },
    baggage: {
      name: 'The Baggage Van', area: 'front', pos: [4.8, 6.2], surface: 'wood', amb: 'train', short: 'Baggage',
      desc: [
        { if: '!solved:stowage', say: 'Trunks, crates and hampers are piled to the roof — and right across the gangway door to the next carriage, where somebody at Corvane gave up and went home. Every piece wears a destination tag. A cold iron stove stands in the corner; nobody has lit it.' },
        { if: 'saloon_on', say: 'The baggage van, stacked by stops now, with a clear way through. A cold iron stove stands in the corner. At the front end, a new door has appeared where the train used to end: the private saloon’s, coupled on at Tallow.' },
        { say: 'The baggage van, stacked by stops now, with a clear way through to the sleeping cars. A cold iron stove stands in the corner; nobody has lit it tonight.' }
      ],
      exits: {
        w: 'tender',
        e: { to: 'sleeper_a', if: 'solved:stowage', fail: 'The trunks are stacked right across the gangway door. They need restacking — by stops, the first off nearest the door. (Your partner has the timetable.)' },
        nw: { to: 'saloon', if: 'saloon_on saloon_ok', hidden: '!saloon_on', fail: 'The saloon’s door is locked. Knock, and see if anyone answers.' }
      },
      noexit: NOEXIT
    },
    sleeper_a: {
      name: 'Sleeping Car A', area: 'front', pos: [6.2, 6.2], surface: 'wood', amb: 'train', short: 'Car A',
      desc: 'A sleeping-car corridor: green carpet, brass rails under the windows, eight polished doors with enamel plates, A1 to A8, white letters on blue. Your own berth is A1, to the south. Across the corridor, the director’s double compartment.',
      exits: { w: 'baggage', e: 'sleeper_b', s: 'a_berth', n: 'a_director' },
      noexit: NOEXIT
    },
    a_berth: {
      name: 'Compartment A1', area: 'front', pos: [6.2, 7.4], surface: 'wood', amb: 'room', short: 'A1',
      desc: 'Your berth: a narrow bed made up as tight as a drum, a washbasin that folds into the wall, a hook for your coat, and a window with the blind half down. [[thank_card|On the pillow, a card: THE AURELIA LINE THANKS YOU FOR FORTY-ONE YEARS OF CUSTOM.]]',
      exits: { n: 'sleeper_a' },
      verbs: { sleep: [{ if: 'slept', say: 'Not now. The Aurelia doesn’t sleep tonight, and neither do her inspectors.' }, { if: 'isB departed_tallow', say: 'This is {them}’s berth. Yours is C2, in Sleeping Car C.' }, { if: 'departed_tallow', do: 'hold:sleep:front', say: 'You hang up your coat, turn down the lamp and lie down in A1, listening to the wheels.' }, { say: 'Not yet. There’s the whole evening to see to first.' }] }
    },
    a_director: {
      name: 'The Director’s Compartment', area: 'front', pos: [6.2, 5.0], surface: 'wood', amb: 'room', short: 'A4',
      desc: 'Compartment A4, two compartments knocked into one and made into an office: a desk with a typewriter, a cabinet of files, a gray overcoat on a hook, and on the wall a photograph of a bearded man in a bowler hat standing on the footplate of an engine.',
      exits: { s: 'sleeper_a' }
    },
    sleeper_b: {
      name: 'Sleeping Car B', area: 'front', pos: [7.6, 6.2], surface: 'wood', amb: 'train', short: 'Car B',
      desc: 'The same green carpet and brass, doors B1 to B8. Ruth’s name is on a card in the frame of B2, in her own upright hand. A few doors stand open on empty, made-up berths: on the last run, half the train is ghosts.',
      exits: { w: 'sleeper_a', e: 'kitchen' },
      noexit: NOEXIT
    },
    kitchen: {
      name: 'The Kitchen Car', area: 'front', pos: [9, 6.2], surface: 'wood', amb: 'train', short: 'Kitchen',
      desc: 'A galley as narrow as a corridor and as hot as an engine: a coal range, copper pans swinging on their hooks, a sink with a brass pump, and a glass-fronted cupboard of the Aurelia’s silver, every piece engraved with the Company’s little sun.',
      exits: { w: 'sleeper_b', e: 'dining' },
      noexit: NOEXIT
    },
    dining: {
      name: 'The Dining Car', area: 'front', pos: [10.4, 6.2], surface: 'wood', amb: 'crowd', short: 'Dining car',
      desc: [
        { if: 'finale', say: 'Everyone who is left on the Aurelia is in the dining car: crew in their overalls and tunics, passengers in their coats, Hugo by the door, Ilse at the table where she ate supper twelve hours ago. Outside the windows, the sea has turned from gray to silver. Nobody is eating.' },
        { if: 'ch>=3', say: 'The dining car at night, with the table lamps turned low and a coffee urn going on the sideboard. Nobody has gone back to bed. At the far end, the upright piano; at the near end, the steward’s little brass gong on its stand.' },
        { say: 'The dining car is lit like a ship: white cloths, silver, little table lamps with green shades, four tables down each side. At the far end, an upright piano with its lid closed; by the kitchen door, the steward’s little brass gong on its stand. The gangway door at the rear end opens into the mail van.' }
      ],
      exits: {
        w: 'kitchen',
        e: { to: 'mail_van', if: 'mail_open', fail: 'The gangway door into the mail van is locked, and sealed with a Company label: SEALED FOR THE STRONGBOX. It takes the front gangway key — and the rear door at the same moment.' },
        s: { to: 'tallow_platform', if: 'at_tallow', hidden: '!at_tallow' },
        d: { to: 'gull_platform', if: 'at_gull', hidden: '!at_gull' }
      },
      noexit: NOEXIT
    },

    // ------------------------------------------------ The rear carriages
    mail_van: {
      name: 'The Mail Van', area: 'rear', pos: [11.8, 6.2], surface: 'wood', amb: 'train', short: 'Mail van',
      desc: [
        { if: 'box_opened', say: 'Pigeonholes for letters, mail sacks on hooks, and in the middle, bolted to the floor, the Company strongbox — standing open now, its lid thrown back, its seals broken. Its two keyholes look like two surprised eyes. The van’s wide side door opens north onto the platform at Fellgate.' },
        { say: 'A van with no seats and almost no windows: pigeonholes for letters along one wall, mail sacks on hooks, a sorting table, and in the middle, bolted to the floor, the Company strongbox — black iron, two keyholes a long arm’s span apart, and a ribbon of red wax seals across its lid.' }
      ],
      exits: {
        w: { to: 'dining', if: 'mail_open', fail: 'The front gangway door is locked from the other side.' },
        e: { to: 'sleeper_c', if: 'mail_open', fail: 'The rear gangway door is locked from the other side.' },
        n: { to: 'fellgate_platform', if: 'at_fellgate', hidden: '!at_fellgate' }
      },
      noexit: NOEXIT
    },
    sleeper_c: {
      name: 'Sleeping Car C', area: 'rear', pos: [13.2, 6.2], surface: 'wood', amb: 'train', short: 'Car C',
      desc: [
        { if: 'ch>=3', say: 'The corridor of car C, lamps turned up and doors standing open, everyone awake and pretending not to listen. C7’s door, to the north, is open now. Your own berth, C2, is to the south, and Greta’s pantry to the southeast.' },
        { say: 'Green carpet and brass, doors C1 to C8 with enamel plates, white on blue. Your own berth is C2, to the south. Greta’s pantry is at the end, to the southeast. C7, to the north, is a passenger’s compartment, and its door is shut. At the front end, the gangway door into the mail van.' }
      ],
      exits: {
        w: { to: 'mail_van', if: 'mail_open', fail: 'The gangway door into the mail van is locked, and sealed with a Company label: SEALED FOR THE STRONGBOX. It takes the rear gangway key — and the front door at the same moment.' },
        e: 'day_coach',
        n: { to: 'c7', if: 'ch>=3', fail: 'C7 is a passenger’s compartment, and the door is locked. You can hear nothing behind it.' },
        s: 'c2',
        se: 'pantry'
      },
      noexit: NOEXIT
    },
    c7: {
      name: 'Compartment C7', area: 'rear', pos: [13.2, 5.0], surface: 'wood', amb: 'rain', short: 'C7',
      desc: 'Ilse’s compartment. The window is pulled down as far as it goes, and sleet blows in across a bed that has not been slept in — the sheet still folded back in Greta’s neat triangle, the pillow smooth. No coat on the hook. No case in the rack. Above the bed, the upper berth is folded up flat against the wall on its spring.',
      exits: { s: 'sleeper_c' },
      first: { do: 'clue:c7_empty' }
    },
    c2: {
      name: 'Compartment C2', area: 'rear', pos: [12.6, 7.4], surface: 'wood', amb: 'room', short: 'C2',
      desc: 'Your berth: a narrow bed made up as tight as a drum, a washbasin that folds into the wall, a hook for your coat, and a window with the blind half down. [[thank_card|On the pillow, a card: THE AURELIA LINE THANKS YOU FOR FORTY-ONE YEARS OF CUSTOM.]]',
      exits: { n: 'sleeper_c' },
      verbs: { sleep: [{ if: 'slept', say: 'Not now. The Aurelia doesn’t sleep tonight, and neither do her inspectors.' }, { if: 'isA departed_tallow', say: 'This is {them}’s berth. Yours is A1, in Sleeping Car A.' }, { if: 'departed_tallow', do: 'hold:sleep:rear', say: 'You hang up your coat, turn down the lamp and lie down in C2, listening to the sleet.' }, { say: 'Not yet. There’s the whole evening to see to first.' }] }
    },
    pantry: {
      name: 'The Attendant’s Pantry', area: 'rear', pos: [13.8, 7.4], surface: 'wood', amb: 'room', short: 'Pantry',
      desc: 'A cupboard of a room that smells of tea and starch: a spirit stove, a shelf of cups, [[folded_sheets|a pile of folded sheets, ]]a brass bell indicator on the wall with a little flag for every compartment in cars C and D, and a wooden tea tray with a peg for every door, ready for the morning.',
      exits: { nw: 'sleeper_c' }
    },
    day_coach: {
      name: 'The Day Coach', area: 'rear', pos: [14.6, 6.2], surface: 'wood', amb: 'train', short: 'Day coach',
      desc: 'An open coach of plush seats in pairs, for passengers who sit up all night: a few coats over seat backs, a sleeping farmer, [[apple_basket|a basket of apples, ]]and a hand-lettered sign over the door — AURELIA, 1894 TO THE LAST FRIDAY.',
      exits: { w: 'sleeper_c', e: 'lounge' },
      noexit: NOEXIT
    },
    lounge: {
      name: 'The Lounge Car', area: 'rear', pos: [16, 6.2], surface: 'wood', amb: 'train', short: 'Lounge',
      desc: 'Armchairs in faded rose velvet, a writing table, [[newspapers|a rack of newspapers all reporting the end of the line|an empty newspaper rack]], and big windows that show nothing tonight but your own reflection and the sleet. At the rear end, the gangway door to the guard’s van.',
      exits: { w: 'day_coach', e: { to: 'guard_van', if: 'solved:nightlock', fail: 'The gangway door into the guard’s van is padlocked from the far side.' } },
      noexit: NOEXIT
    },
    guard_van: {
      name: 'The Guard’s Van', area: 'rear', pos: [17.4, 6.2], surface: 'wood', amb: 'train', short: 'Guard’s van',
      desc: [
        { if: 'slipped', say: 'The guard’s van: a high stool by the side lookout, a brake wheel as big as a cartwheel, a desk with the guard’s journal and the slip log, [[flags|a rack of flags, ]]a stores locker with a brass dial — and at the rear end, the red slip lever, thrown over to SLIPPED. Through the glass of the rear door there is no slip coach any more: only the rails, running away into the dark.' },
        { say: 'The guard’s van: a high stool by the side lookout, a brake wheel as big as a cartwheel, a desk with the guard’s journal and the slip log, [[flags|a rack of flags, ]]a stores locker with a brass dial — and at the rear end, a lever painted red on a quadrant marked COUPLED and SLIPPED. Through the rear door, the slip coach rides behind, dark and quiet.' }
      ],
      exits: {
        w: { to: 'lounge', if: 'solved:nightlock', fail: 'The gangway door into the lounge car is closed with a night lock: a brass padlock with four number wheels. Your orders say what it’s set to.' },
        e: { to: 'slip_coach', if: 'slip_open ch<2', hidden: 'slipped', fail: 'The slip coach’s gangway door is locked. Moritz keeps the key.' },
        out: { to: 'corvane_rear', if: 'at_corvane', hidden: '!at_corvane' },
        s: { to: 'tallow_yard', if: 'at_tallow', hidden: '!at_tallow' },
        n: { to: 'fellgate_end', if: 'at_fellgate', hidden: '!at_fellgate' }
      },
      noexit: NOEXIT
    },
    slip_coach: {
      name: 'The Slip Coach', area: 'rear', pos: [18.8, 6.2], surface: 'wood', amb: 'train', short: 'Slip coach',
      desc: 'A sleeping car exactly like car C — the same green carpet, the same brass, eight doors with enamel plates, D1 to D8 — but dark and quiet, every blind down, every bed made up, nobody aboard. On the last run it is the quiet coach: nobody is booked to Marrow Halt, so it runs empty to be slipped there, for the record. At the front end, the slip hook hangs from the coupling.',
      exits: { w: 'guard_van' },
      noexit: NOEXIT
    },

    // ------------------------------------------------ Tallow Junction (south of the train)
    tallow_water: {
      name: 'The Water Column, Tallow', area: 'tallow', pos: [2, 9], surface: 'gravel', amb: 'rain', short: 'Water column',
      desc: 'Beside the engine, a tall iron water column with its leather hose swung out over the tender. Sleet hisses on the hot boiler. From here, Arvid can see you from his window — the place a shunter stands to give the driver signals. East, behind the tender, is the siding where the private saloon waits.',
      exits: { n: 'footplate', e: 'tallow_siding' }
    },
    tallow_siding: {
      name: 'The Saloon Siding', area: 'tallow', pos: [4.1, 9], surface: 'gravel', amb: 'rain', short: 'Siding',
      desc: [
        { if: 'saloon_on', say: 'The siding is empty now: the private saloon rides behind the tender, coupled, its steam hoses joined. East, the platform and the lights of the refreshment room.' },
        { say: 'A short siding beside the main line, where a dark-varnished private saloon has been pushed up close behind the Aurelia’s tender by the yard engine. The last few feet need doing by hand and lamp: someone between the vehicles to guide the coupling, someone at the water column for the driver to see. East, the platform.' }
      ],
      exits: { w: 'tallow_water', e: 'tallow_platform', n: { to: 'saloon', if: '!saloon_on met:hugo', hidden: 'saloon_on', fail: 'The saloon’s door is locked, and its owner is standing right here on the siding.' } }
    },
    tallow_platform: {
      name: 'Tallow Junction', area: 'tallow', pos: [10.4, 9], amb: 'station', short: 'Tallow',
      desc: 'A long island platform under a round clock, glass lamps hissing, sleet blowing slantwise through their light. Lines go off in four directions into the dark; this is where the mountain line leaves the valley. A man sells hot chestnuts from a brazier. South, the lit windows of the refreshment room; east, the platform runs on toward the rear of the train and the yard.',
      exits: { n: 'dining', w: 'tallow_siding', e: 'tallow_yard', s: 'tallow_rooms' }
    },
    tallow_rooms: {
      name: 'The Refreshment Room', area: 'tallow', pos: [10.4, 10.4], surface: 'wood', amb: 'crowd', short: 'Refreshments',
      desc: 'A steamy room with a long counter, an urn the size of a boiler, [[buns|plates of buns under glass domes, ]]and in the corner, a little brass-barred window marked TELEGRAPH, where a clerk sits with an eyeshade and a key.',
      exits: { n: 'tallow_platform' }
    },
    tallow_yard: {
      name: 'The Platform End, Tallow', area: 'tallow', pos: [17.4, 9], surface: 'gravel', amb: 'rain', short: 'Yard',
      desc: 'Where the platform ramps down into the yard, beside the guard’s van. Beyond the last yard lamp, the tail of the train stands in the dark. The junction’s shunter, a big man in an oilskin, is working his way along the train with a lamp and a lump of chalk, checking the couplings for the mountain and chalking a letter on every buffer beam as he goes — he does it last thing before every departure. South, his hut.',
      exits: { w: 'tallow_platform', n: 'guard_van', s: 'tallow_hut' }
    },
    tallow_hut: {
      name: 'The Shunter’s Hut', area: 'tallow', pos: [17.4, 10.4], surface: 'wood', amb: 'room', short: 'Hut',
      desc: 'A wooden hut with a stove, a kettle, a calendar of engines, and a blackboard with tonight’s trains chalked on it. A box of yellow chalk sits on the windowsill.',
      exits: { n: 'tallow_yard' }
    },

    // ------------------------------------------------ Fellgate (north of the train)
    fellgate_front: {
      name: 'The Curve at Fellgate', area: 'fellgate', pos: [2, 2.6], surface: 'gravel', amb: 'snow', short: 'Curve (front)',
      desc: 'Fellgate station stands on a long curve, and from the ballast beside the engine you can see down the whole outside of it: the train bending away in a lit arc through the sleet, all the way to the guard’s van. A good place to stand with a lamp. East, the platform.',
      exits: { s: 'footplate', e: 'fellgate_platform' }
    },
    fellgate_platform: {
      name: 'Fellgate', area: 'fellgate', pos: [11.8, 2.6], amb: 'snow', short: 'Fellgate',
      desc: 'A short stone platform, one lamp, a bench, a nameboard with snow on its top edge: FELLGATE. The middle of the train stands here — the mail van with its wide side door, and car C. Along the carriage sides, at each end of each car, the enamel letter boards; below, between the cars, the buffer beams. North, the signal box; northwest, the lamp hut. The curve runs off west toward the engine and east toward the guard’s van.',
      exits: { s: 'mail_van', w: 'fellgate_front', e: 'fellgate_end', n: 'fellgate_locking', nw: 'fellgate_lamp' }
    },
    fellgate_locking: {
      name: 'The Locking Room', area: 'fellgate', pos: [13.2, 1.4], surface: 'wood', amb: 'room', short: 'Locking room',
      desc: 'The ground floor of the signal box: a dim, warm room full of iron — the rods and cranks of the lever frame going up through the ceiling — with a stove, a desk, and on the desk, chained to it by a little brass chain, the Company code book. A ladder-stair goes up into the box.',
      exits: { s: 'fellgate_platform', u: 'fellgate_box' }
    },
    fellgate_box: {
      name: 'Fellgate Signal Box', area: 'fellgate', pos: [13.2, 0.2], surface: 'wood', amb: 'wind', short: 'Signal box',
      desc: 'A glass room on stilts above the line, the wind shouldering it: a row of tall levers in red and black and blue, a block instrument with its little needle, a stove, and on a shelf by the window, the telegraph — a brass key and a sounder that clatters when the wire speaks. A note is pinned by the key. The stair goes down to the locking room.',
      exits: { d: 'fellgate_locking' }
    },
    fellgate_lamp: {
      name: 'The Lamp Hut', area: 'fellgate', pos: [10.4, 1.4], surface: 'wood', amb: 'room', short: 'Lamp hut',
      desc: 'A tin hut smelling of paraffin: rows of signal lamps on shelves, wicks, a can of oil, a pair of the signalman’s gloves drying by a tiny stove.',
      exits: { se: 'fellgate_platform' }
    },
    fellgate_end: {
      name: 'The Platform End, Fellgate', area: 'fellgate', pos: [17.4, 2.6], surface: 'gravel', amb: 'snow', short: 'Curve (rear)',
      desc: 'Where Fellgate’s short platform gives out into ballast beside the guard’s van. Looking forward from here, along the inside of the curve, you can see the whole lit length of the train bending away toward the engine. A good place to stand with a lamp. West, the platform.',
      exits: { s: 'guard_van', w: 'fellgate_platform' }
    },

    // ------------------------------------------------ Gull Halt (south of the train)
    gull_water: {
      name: 'The Water Column, Gull Halt', area: 'gull', pos: [2, 12], surface: 'gravel', amb: 'wind', short: 'Water column',
      desc: 'A water column on a little stone apron by the engine, its hose in the tender, gulls sitting on its arm. Beyond the fence, dunes, and beyond the dunes, a long gray line that is the sea. East, the platform.',
      exits: { u: 'footplate', e: 'gull_platform' }
    },
    gull_platform: {
      name: 'Gull Halt', area: 'gull', pos: [10.4, 12], amb: 'wind', short: 'Gull Halt',
      desc: 'The last halt before the sea: one platform of sandy stone, one lamp going pale in the dawn, one bench, a nameboard with a gull on it. South, the station road; east, a path through the marram grass to the sea wall. The dining car’s door is up the steps.',
      exits: { u: 'dining', w: 'gull_water', s: 'gull_road', e: 'gull_sea' }
    },
    gull_road: {
      name: 'The Station Road', area: 'gull', pos: [10.4, 13.4], surface: 'gravel', amb: 'wind', short: 'Station road',
      desc: 'A sandy road comes down out of the hills to the halt. A small green truck with MARROW HALT painted on its door stands with its engine ticking, steam rising off its hood. The stationmaster from Marrow, a gray old man in a muffler, is stamping his feet beside it.',
      exits: { n: 'gull_platform' }
    },
    gull_sea: {
      name: 'The Sea Wall', area: 'gull', pos: [13.2, 12.8], surface: 'stone', amb: 'river', short: 'Sea wall',
      desc: 'A low sea wall, and below it a strip of shingle, and then the sea, coming in silver and gray and enormous under a sky going pink at its edges. Steps go down to the water.',
      exits: { w: 'gull_platform' }
    }
  };

  // ================================================================ ITEMS
  S.items = {
    orders_a: {
      name: 'the front orders', proper: true, nouns: 'orders, my orders, front orders, half, instructions, paper, front half, front half orders',
      desc: 'AURELIA LINE COMPANY — NIGHT INSPECTORS — THE LAST RUN. FRONT HALF.\n\nBy the Company’s rule, no one inspector carries every key and every number. Your colleague at the rear carries the other half.\n\n1. As the train takes the long curve out of Corvane, count the carriages from the footplate. Your colleague will count from the guard’s van. Agree a number.\n2. The baggage van is to be stacked by stops — first off nearest the gangway door. Your colleague has the timetable.\n3. Meet your colleague at the mail van. The front gangway door takes your key; the rear door takes theirs; both at once. The van is sealed for the strongbox.\n4. For your colleague’s use, not yours: the stores locker in the guard’s van opens RIGHT 7, LEFT 21, RIGHT 4.\n5. The strongbox may be opened only by two inspectors together, with both keys.\n\n— By order, the Director.'
    },
    orders_b: {
      name: 'the rear orders', proper: true, nouns: 'orders, my orders, rear orders, half, instructions, paper, timetable, rear half, rear half orders', clue: 'timetable',
      desc: 'AURELIA LINE COMPANY — NIGHT INSPECTORS — THE LAST RUN. REAR HALF.\n\nBy the Company’s rule, no one inspector carries every key and every number. Your colleague at the front carries the other half.\n\n1. As the train takes the long curve out of Corvane, count the carriages from the guard’s van. Your colleague counts from the footplate. Agree a number.\n2. The guard’s van gangway is closed with a night lock. It is set to the engine’s number — your colleague at the front can read it off the cab side.\n3. Meet your colleague at the mail van. The rear gangway door takes your key; the front door takes theirs; both at once.\n\nTIMETABLE, THE LAST RUN: Corvane, dusk — Ashby Road 8.10 — Tallow Junction 11.05 to 11.40 — the Long Tunnel, midnight — Marrow Halt 1.30 (slip coach D slipped at the Marrow board; the train does not stop) — Fellgate 1.55 — Gull Halt 5.40, for water — Seaholm 6.25.\n\n— By order, the Director.'
    },
    key_front: { name: 'front gangway key', nouns: 'key, gangway key, front key, carriage key, front gangway key', desc: 'A heavy carriage key with a square socket, on a tag stamped MAIL VAN — FRONT.' },
    key_rear: { name: 'rear gangway key', nouns: 'key, gangway key, rear key, carriage key, rear gangway key', desc: 'A heavy carriage key with a square socket, on a tag stamped MAIL VAN — REAR.' },
    lamp_a: { name: 'front hand lamp', nouns: 'lamp, hand lamp, lantern, my lamp, inspectors lamp, front lamp, front hand lamp', desc: 'A railwayman’s hand lamp: a brass body warm to the touch, a wire handle, a turning collar that shows white, green or red, and FRONT stamped into its base.', verbs: { wave: { do: 'run:lamp' }, hold: { do: 'run:lamp' }, use: { do: 'run:lamp' }, light: { say: 'It’s lit. It has been since Corvane.' } } },
    lamp_b: { name: 'rear hand lamp', nouns: 'lamp, hand lamp, lantern, my lamp, inspectors lamp, rear lamp, rear hand lamp', desc: 'A railwayman’s hand lamp: a brass body warm to the touch, a wire handle, a turning collar that shows white, green or red, and REAR stamped into its base.', verbs: { wave: { do: 'run:lamp' }, hold: { do: 'run:lamp' }, use: { do: 'run:lamp' }, light: { say: 'It’s lit. It has been since Corvane.' } } },
    box_key_d: { name: 'the director’s strongbox key', proper: true, nouns: 'key, strongbox key, directors key, director key, black key, ribbon key', desc: 'A long black key on a black ribbon, stamped DIRECTOR. Linnea’s wrist has kept it warm.' },
    box_key_g: { name: 'the guard’s strongbox key', proper: true, nouns: 'key, strongbox key, guards key, guard key, brass key', desc: 'A long brass key on a leather thong, stamped GUARD.' },
    ticket_scraps: {
      name: 'torn paper scraps', article: 'some', nouns: 'scraps, paper, torn paper, pieces, torn ticket, scraps of paper, stove paper', at: 'room:baggage', hidden: 'ch<3',
      desc: 'Six pieces of a stiff printed ticket, torn up and dropped in the cold stove. Some printing, a stamp, a number in pencil. They would go back together.',
      verbs: { combine: { do: 'puzzle:weigh' }, use: { do: 'puzzle:weigh' }, read: { do: 'puzzle:weigh', say: 'You lay the scraps out on a trunk lid.' } }
    },
    weigh_ticket: { name: 'weigh ticket', nouns: 'ticket, weigh ticket, weighbill, scales ticket', clue: 'weigh', desc: 'CORVANE GOODS SCALES. Item: strongbox, iron, sealed (Aurelia Line Co.). Weight: 34 lb. For the dusk sleeper. A porter’s initials, and a thumbprint of coal dust. Somebody tore it up and threw it in a stove nobody lit.' },
    ilse_copy: {
      name: 'folded copy', nouns: 'copy, folded copy, paper, ledger copy, cipher, ilses copy, counting house copy, figures', clue: 'ilse_copy',
      desc: 'A sheet of counting-house paper, folded in four, from behind the upper berth in C7. Across the top, one line of neat capitals that make no sense — a cipher. In pencil beneath: “Key: Papa’s engine. — I.” Below that, columns of figures in the same hand, month by month, ten years of them, each with the same initial beside it: V.',
      verbs: { read: [{ if: 'solved:copy', say: 'THE FUND WAS DRAWN TEN YEARS BY THE DIRECTOR. And below it, the figures: every month for ten years, a sum drawn from the railwaymen’s pension fund, each one initialed V.' }, { if: '!clue:keyword', say: 'A keyword cipher, and the key is “Papa’s engine.” You don’t know what Ilse’s father drove. Someone on this train might.' }, { do: 'puzzle:copy', say: 'You spread the copy flat.' }], use: [{ if: '!clue:keyword', say: 'The key is “Papa’s engine.” You’d need to know what Ilse’s father drove.' }, { do: 'puzzle:copy' }] }
    },
    tea_chit: { name: 'tea chit', nouns: 'chit, tea chit, slip, order', clue: 'tea_tray', desc: 'One of Greta’s tea chits, in her round hand: “C7 — tea at six — lemon.” It was pegged on the D row, at D7.' },
    hugo_card: { name: 'Hugo’s card', proper: true, nouns: 'card, hugos card, business card, calling card', desc: 'A stiff white card: THE UNDERWRITERS’ OFFICE, CORVANE. HUGO — ASSESSOR OF SPECIAL RISKS. On the back, in pencil: “Strongbox, Aurelia Line: 2 cwt declared. Ride from Tallow. Watch it.”' },
    reply_tape: { name: 'telegraph tape', nouns: 'tape, telegraph tape, reply, telegram, message', desc: 'A strip of paper tape from the Fellgate sounder, with your reading written under the dots and dashes: SAFE ASLEEP IN D7. And beneath, the rest of the message, written out by the slower hand of an old man at Marrow: COMING BY ROAD TO GULL HALT FOR DAWN.' },
    money_bag: { name: 'canvas cash bag', nouns: 'bag, cash bag, canvas bag, money, money bag, bundles', clue: 'money', desc: 'A Company canvas cash bag, black with coal, tied at the neck. Inside: three bundles of notes in bank bands stamped CORVANE COUNTING HOUSE — 8th — the same band, the same date, as the one thin bundle left in the strongbox.' },
    ledger_page: { name: 'ledger page', nouns: 'page, ledger page, ledger, original, proof, ilses page', desc: 'A page from the counting-house ledger of the railwaymen’s pension fund, ten years of it in columns: every month a sum drawn out, every withdrawal authorized by the same initial, V. At the foot, in red ink, the total, and in Ilse’s small hand: “What is owed to the men. Every penny of it.”' },
    old_coin: { name: 'old coin', nouns: 'coin, old coin, worn coin, holed coin', desc: 'A coin worn smooth with a hole punched through it, dated forty years ago. Scratched very small on one side: R + T.' },
    class_letter: {
      name: 'Lotte’s envelope', proper: true, nouns: 'envelope, letter, lottes envelope, class letter, letters', art: 'envelope',
      desc: 'A school envelope, decorated in crayon with a great many waves. Inside, cut-out paper letters, jumbled, and a note in a child’s capitals: TO BE OPENED AT THE SEA. NO PEEKING (YOU WILL ANYWAY).',
      verbs: { read: { do: 'puzzle:lotte', say: 'You tip the paper letters out onto your palm.' }, open: { do: 'puzzle:lotte', say: 'You tip the paper letters out onto your palm.' }, use: { do: 'puzzle:lotte' } }
    },
    sea_jar: {
      name: 'empty jar', nouns: 'jar, empty jar, jam jar, glass jar',
      desc: 'A clean jam jar with a screw lid, and a label in Lotte’s writing: THE SEA, FOR CLASS 3.',
      verbs: { fill: [{ if: 'in:gull_sea', do: 'take:sea_jar give:sea_jar_full sfx:splash', say: 'You go down the steps to the shingle and hold the jar in the edge of a wave until it’s full and cold. Screw the lid on: there. The sea, for Class 3.' }, { say: 'Nothing here is the sea.' }] }
    },
    sea_jar_full: { name: 'jar of the sea', nouns: 'jar, jar of the sea, sea, full jar, seawater', desc: 'A jam jar of cold seawater with a little sand settling in the bottom. THE SEA, FOR CLASS 3.' }
  };

  // ================================================================ FEATURES
  var EXAMINE_PUZZLE = function (pid, text) { return [{ if: 'solved:' + pid, say: text }, { do: 'puzzle:' + pid }]; };
  var LAMP = 'has:lamp_a|has:lamp_b';
  S.features = {
    // ---- the front
    cab_plate: {
      room: 'footplate', name: 'number plate', nouns: 'plate, number plate, cab plate, number, brass plate, engine number', chip: false,
      desc: 'A cast brass plate on the cab side, polished by forty years of the same rag: No. 3105 — AURELIA — CORVANE WORKS.'
    },
    train_back: {
      room: 'footplate', name: 'the train behind', nouns: 'train, carriages, train behind, curve, count, coaches', chipLabel: 'Count the carriages', chipCmd: 'count carriages',
      if: 'ch=0',
      desc: 'Behind the tender, the train runs back into the dusk, lit window after lit window. On a long curve you could count every carriage from here — or half of them, anyway.',
      verbs: { count: [{ if: 'counted_dusk', say: 'Eleven. You both counted.' }, { if: '!moving', say: 'The train is standing straight along the platform; you can’t see past the tender. Your orders say to count on the long curve out of Corvane.' }, { do: 'hold:curve:front', say: 'You lean out of the cab window into the cold, lamp in hand, and start counting back along the curve.' }] }
    },
    cab_locker: {
      room: 'footplate', name: 'cab locker', nouns: 'locker, cab locker, cupboard, tin locker', chip: false,
      desc: [{ if: 'arvid_whistle', say: 'Arvid’s locker, open: a tea can, a scarf, and wrapped in his good coat, the old three-note chime whistle of the Aurelia.' }, { say: 'A tin locker under the driver’s seat, padlocked. Arvid keeps the key on his watch chain.' }],
      verbs: { open: { say: 'It’s padlocked. Arvid keeps the key.' } }
    },
    whistle_seat: {
      room: 'footplate', name: 'whistle valve', nouns: 'whistle, whistle valve, valve, seat, union, chime, old whistle', if: 'arvid_whistle !whistle_back', chipLabel: 'Hold the whistle', chipCmd: 'hold whistle valve',
      desc: 'The spare whistle Arvid put on at Tallow sits on the valve above the cab roof. The old chime is in his coat. Changing them back needs one pair of hands holding the whistle true on its seat, and another turning the union with a wrench.',
      verbs: {
        hold: { do: 'hold:whistle:seat', say: 'You hold the old chime square on its seat.' },
        push: { do: 'hold:whistle:seat', say: 'You hold the old chime square on its seat.' },
        turn: { do: 'hold:whistle:turn', say: 'You fit Arvid’s wrench to the union.' },
        use: { do: 'hold:whistle:turn', say: 'You fit Arvid’s wrench to the union.' }
      }
    },
    star: {
      room: 'tender', name: 'chalk star', nouns: 'star, chalk star, chalk, coal door, door', chip: false,
      desc: 'A small five-pointed star in white chalk on the inside of the coal door, neat, freshly drawn. Below it, ghosts of older stars, wiped and redrawn, run after run.'
    },
    coal: {
      room: 'tender', name: 'coal', nouns: 'coal, coal space, coal hill, hatch, shovel, coal door', chipLabel: 'Search the coal', chipCmd: 'search coal',
      desc: [{ if: 'clue:money', say: 'The coal has been dug through and smoothed back. Nothing else is hiding in it.' }, { say: 'A black hill of coal under a caged lamp that barely lights it. Through the coal door, a fireman’s shovel. If anything had been pushed into that coal, you’d need light and a shovel both — one to dig, one to see.' }],
      verbs: {
        search: [{ if: 'clue:money', say: 'Nothing else in there but coal.' }, { if: 'ch<3', say: 'Coal. Rather a lot of it.' }, { do: 'hold:tender:shovel', say: 'You take the shovel off its hooks and start to dig where the coal door opens.' }],
        shovel: [{ if: 'clue:money', say: 'Nothing else in there but coal.' }, { if: 'ch<3', say: 'Anton would not thank you.' }, { do: 'hold:tender:shovel', say: 'You take the shovel off its hooks and start to dig where the coal door opens.' }],
        use: [{ if: 'clue:money', say: 'Nothing else in there but coal.' }, { if: 'ch<3', say: 'Anton would not thank you.' }, { do: 'hold:tender:shovel', say: 'You take the shovel off its hooks and start to dig where the coal door opens.' }]
      }
    },
    trunks: {
      room: 'baggage', name: 'trunks', nouns: 'trunks, baggage, crates, hampers, tags, stack, luggage', chipLabel: 'Restack the trunks', chipCmd: 'push trunks',
      desc: [{ if: 'solved:stowage', say: 'Ashby Road nearest the door, Seaholm at the back. As it should be.' }, { say: 'Every piece wears a tag: ASHBY ROAD, TALLOW JN, FELLGATE, GULL HALT, SEAHOLM. They need stacking by stops, so the first to come off is nearest the door. You don’t know this line’s stops — but the rear half of the orders has the timetable.' }],
      verbs: { push: EXAMINE_PUZZLE('stowage', 'Stacked by stops already.'), pull: EXAMINE_PUZZLE('stowage', 'Stacked by stops already.'), move: EXAMINE_PUZZLE('stowage', 'Stacked by stops already.'), use: EXAMINE_PUZZLE('stowage', 'Stacked by stops already.') }
    },
    stove: {
      room: 'baggage', name: 'cold stove', nouns: 'stove, cold stove, iron stove, grate', chip: false,
      desc: [{ if: 'ch>=3 !seen_scraps', do: 'set:seen_scraps', say: 'Nobody has lit it all night. [[ticket_scraps|In the cold grate, on the old ash, lie some torn pieces of stiff printed paper.]]' }, { say: 'A cold iron stove. Nobody has lit it all night.' }]
    },
    saloon_door: {
      room: 'baggage', name: 'saloon door', nouns: 'door, saloon door, saloon, private saloon', if: 'saloon_on', chipLabel: 'Knock at the saloon', chipCmd: 'knock on saloon door',
      desc: 'A varnished door with a brass handle and a frosted window, at the front of the baggage van where the train used to end.',
      verbs: { knock: [{ if: 'saloon_ok', say: 'Hugo’s voice: “It’s open, inspectors.”' }, { do: 'set:saloon_ok sfx:door', say: 'You knock. A pause; the frosted window darkens; the door opens a hand’s width.\n@hugo: Inspectors. Of course. Come in out of the van.' }], open: [{ if: 'saloon_ok', say: 'It opens.' }, { say: 'Locked. You could knock.' }] }
    },
    hugo_folder: {
      room: 'saloon', name: 'leather folder', nouns: 'folder, leather folder, desk, papers, writing desk', if: 'saloon_on', chip: false,
      desc: [
        { if: 'clue:hugo_papers', say: 'Hugo’s papers. You know what they say.' },
        { if: 'ttalking:hugo', do: 'clue:hugo_papers', say: 'While Hugo is busy talking to {them}, you turn back the folder’s cover. A policy: STRONGBOX, AURELIA LINE CO. — 2 CWT DECLARED — SEALED AT THE COUNTING HOUSE. Clipped to it, a letter to the underwriters in a small, careful hand: “I believe the box will not hold what the Company says it holds. Please have someone ride with it. — I., the Counting House, Corvane.”' },
        { say: 'A leather folder on the writing desk, and Hugo’s hand resting on it, casually, the way a hand rests on something that matters. He won’t let you read it while he’s watching you.' }
      ]
    },
    a_typewriter: { room: 'a_director', name: 'typewriter', nouns: 'typewriter, desk, files, cabinet', chip: false, desc: 'A black typewriter with a half-typed letter in it: “…and so, with the deepest regret, the Directors announce…” The rest is still to come.' },
    photo: { room: 'a_director', name: 'photograph', nouns: 'photograph, photo, picture, bearded man, father', chip: false, desc: 'A bearded man in a bowler hat on the footplate of a brand-new engine, one hand on the regulator, grinning like a boy. Written across the bottom: “The first run. My son will drive her one day.” Nobody ever let him.' },
    viktor_coat: {
      room: 'a_director', name: 'gray overcoat', nouns: 'coat, overcoat, gray coat, sleeve, cuff', if: 'ch>=3', chip: false,
      desc: [{ if: 'clue:coat_dust', say: 'Coal dust on the right sleeve and the hem.' }, { do: 'clue:coat_dust', say: 'The director’s beautiful gray overcoat, hung neatly — and dusty. Black coal dust is ground into the right sleeve to the elbow, and into the hem, the way it gets into a coat worn on a footplate or in a tender, nowhere else on a train.' }]
    },
    silver: {
      room: 'kitchen', name: 'silver cupboard', nouns: 'silver, cupboard, silver cupboard, coffee pot, pot, cutlery', chip: false,
      desc: 'The Aurelia’s silver, every piece engraved with the Company sun: sauce boats, a soup tureen, the famous coffee pot. Look closer at the coffee pot, though — the sun on it is stamped, not engraved, and the silver is a shade too bright. Plate.'
    },
    piano: {
      room: 'dining', name: 'piano', nouns: 'piano, upright piano, keys, pedals, pedal board', chipLabel: 'Play the piano', chipCmd: 'play piano',
      desc: 'An upright piano bolted to the floor, its candle brackets empty, its keys yellow as old teeth. It has been in tune, more or less, since before you were born.',
      verbs: { play: [{ if: 'solved:waltz', say: 'You play the Aurelia Waltz again, softly. Ruth, if she is here, doesn’t look up, but her foot keeps time.' }, { if: 'asked:ruth:waltz', do: 'puzzle:waltz', say: 'You sit down at the piano.' }, { say: 'You pick out a few notes. The piano answers, slightly out of tune and very willing. Someone on this train must know a song for it.' }] }
    },
    table_lamps: {
      room: 'dining', name: 'table lamps', nouns: 'lamps, table lamps, lights, shades, green shades', if: 'ch>=1',
      desc: [{ if: 'solved:lamps', say: 'Six green-shaded lamps, all lit.' }, { say: 'Six little table lamps with green shades, down the dining car. Some are lit and some aren’t, and the old wiring means that switching one flips its neighbors too.' }],
      verbs: { light: EXAMINE_PUZZLE('lamps', 'All six are lit.'), turn: EXAMINE_PUZZLE('lamps', 'All six are lit.'), push: EXAMINE_PUZZLE('lamps', 'All six are lit.'), use: EXAMINE_PUZZLE('lamps', 'All six are lit.') }
    },
    place_cards: {
      room: 'dining', name: 'place cards', nouns: 'cards, place cards, seating, seating plan, plan, booking card', if: 'ch=1',
      desc: [{ if: 'solved:seating', say: 'Every card in its place.' }, { say: 'Casimir’s place cards for the farewell dinner, scattered on the carpet by a lurch on the curve, with his booking card of requests beside them.' }],
      verbs: { use: EXAMINE_PUZZLE('seating', 'Every card is in its place.'), take: EXAMINE_PUZZLE('seating', 'Every card is in its place.'), read: EXAMINE_PUZZLE('seating', 'Every card is in its place.'), push: EXAMINE_PUZZLE('seating', 'Every card is in its place.') }
    },
    gong: {
      room: 'dining', name: 'gong', nouns: 'gong, brass gong, dinner gong, steward’s gong, stewards gong', if: 'ch>=5',
      desc: 'The steward’s little brass gong on its stand, for calling the train to dinner. It will call anyone, for anything, if you strike it.',
      verbs: { ring: [{ if: 'finale', say: 'Everyone is already here.' }, { if: 'clue:ilse_story clue:money clue:copy_read clue:moritz_who|clue:linnea_letter together', do: 'set:finale bsfx:bell', say: 'You strike the gong, once, and then again. All down the Aurelia, doors open.' }, { if: 'clue:ilse_story clue:money clue:copy_read clue:moritz_who|clue:linnea_letter', say: 'Not without {them}. Two inspectors call the train together, or not at all.' }, { say: 'You lift the beater — and put it down. Not yet. When you call everyone to this car, you’ll need to be able to say what happened, all of it.' }] }
    },
    mail_door_front: {
      room: 'dining', name: 'gangway door', nouns: 'door, gangway door, mail van door, front door, seal, label', if: 'ch=0',
      desc: 'The gangway door into the mail van, locked, with a Company label pasted across the gap: SEALED FOR THE STRONGBOX. Under the handle, a square keyhole marked FRONT.',
      verbs: {
        unlock: [{ if: 'has:key_front', do: 'hold:gangway:front', say: 'You fit the front gangway key and turn it as far as it will go. It stops there, waiting.' }, { say: 'It takes the front gangway key.' }],
        use: [{ if: 'has:key_front', do: 'hold:gangway:front', say: 'You fit the front gangway key and turn it as far as it will go. It stops there, waiting.' }, { say: 'It takes the front gangway key.' }],
        open: [{ if: 'has:key_front', do: 'hold:gangway:front', say: 'You fit the front gangway key and turn it as far as it will go. It stops there, waiting.' }, { say: 'Locked. It takes the front gangway key.' }],
        turn: [{ if: 'has:key_front', do: 'hold:gangway:front', say: 'You fit the front gangway key and turn it as far as it will go. It stops there, waiting.' }, { say: 'It takes the front gangway key.' }]
      }
    },
    // ---- the mail van
    strongbox: {
      room: 'mail_van', name: 'strongbox', nouns: 'strongbox, box, iron box, company strongbox, keyholes, lid, bundle',
      desc: [
        { if: 'box_opened', say: 'The strongbox stands open and nearly empty: one thin bundle of notes in a bank band stamped CORVANE COUNTING HOUSE — 8th, and a scatter of coins. The bottom of the box is furred with gray coal dust. Across the lid, the broken seals.' },
        { say: 'Black iron, bolted to the floor. Two keyholes a long arm’s span apart — one marked DIRECTOR, one marked GUARD — and across the lid a ribbon of red wax seals.' }
      ],
      verbs: {
        unlock: [{ if: 'box_opened', say: 'It’s open.' }, { if: 'ch<3', say: 'The strongbox is sealed for Seaholm, where the trustees and the auditors will open it at dawn. It isn’t yours to open.' }, { if: 'has:box_key_d', do: 'hold:strongbox:director', say: 'You fit the director’s key into the keyhole marked DIRECTOR and hold it, ready.' }, { if: 'has:box_key_g', do: 'hold:strongbox:guard', say: 'You fit the guard’s key into the keyhole marked GUARD and hold it, ready.' }, { say: 'Two keyholes: DIRECTOR and GUARD. Linnea keeps the director’s key; Moritz keeps the guard’s.' }],
        open: [{ if: 'box_opened', say: 'It’s open.' }, { if: 'ch<3', say: 'The strongbox is sealed for Seaholm. It isn’t yours to open.' }, { if: 'has:box_key_d', do: 'hold:strongbox:director', say: 'You fit the director’s key into the keyhole marked DIRECTOR and hold it, ready.' }, { if: 'has:box_key_g', do: 'hold:strongbox:guard', say: 'You fit the guard’s key into the keyhole marked GUARD and hold it, ready.' }, { say: 'Two keyholes: DIRECTOR and GUARD. Linnea keeps the director’s key; Moritz keeps the guard’s.' }],
        use: [{ if: 'box_opened', say: 'It’s open.' }, { if: 'ch<3', say: 'The strongbox is sealed for Seaholm.' }, { if: 'has:box_key_d', do: 'hold:strongbox:director', say: 'You fit the director’s key into the keyhole marked DIRECTOR and hold it, ready.' }, { if: 'has:box_key_g', do: 'hold:strongbox:guard', say: 'You fit the guard’s key into the keyhole marked GUARD and hold it, ready.' }, { say: 'It needs both keys.' }],
        turn: [{ if: 'box_opened', say: 'It’s open.' }, { if: 'ch<3', say: 'The strongbox is sealed for Seaholm.' }, { if: 'has:box_key_d', do: 'hold:strongbox:director', say: 'You fit the director’s key into the keyhole marked DIRECTOR and hold it, ready.' }, { if: 'has:box_key_g', do: 'hold:strongbox:guard', say: 'You fit the guard’s key into the keyhole marked GUARD and hold it, ready.' }, { say: 'It needs both keys.' }]
      }
    },
    seals: {
      room: 'mail_van', name: 'wax seals', nouns: 'seals, wax seals, seal, wax, ribbon, red seals, date',
      desc: { do: 'clue:seal_date', say: 'Six red wax seals on a ribbon across the lid, each pressed with the Company’s little sun and, around the rim, a date: SEALED AT THE COUNTING HOUSE — 8th. Tonight is the 29th, the last Friday of the month. The box was sealed three weeks before it went aboard.' }
    },
    box_dust: {
      room: 'mail_van', name: 'dust in the box', nouns: 'dust, coal dust, bottom, floor of the box, dust in the box, inside', if: 'box_opened', chipLabel: 'Look inside the box', chipCmd: 'examine dust',
      desc: { do: 'clue:dust', say: 'Coal dust gets into everything on a train, and it has got into the strongbox: a soft gray film over the whole iron floor, even and unbroken, thick as felt. If bundles of notes had been lifted out tonight, they would have left clean oblongs behind. There are none — only one small clean patch, the size of the thin bundle still lying on it.' }
    },
    manifest: {
      room: 'mail_van', name: 'manifest', nouns: 'manifest, clipboard, list, mail manifest, waybill', chip: false,
      desc: { do: 'clue:manifest', say: 'The mail van’s manifest, on a clipboard by the sorting table. Mail sacks for Tallow, Fellgate, Gull Halt, Seaholm. And at the bottom, in the director’s hand: “1 strongbox, iron, sealed at the Counting House — contents, the Company’s last accounts and the Railwaymen’s Pension Fund — declared weight 2 hundredweight.”' }
    },
    // ---- car C
    mail_door_rear: {
      room: 'sleeper_c', name: 'gangway door', nouns: 'door, gangway door, mail van door, rear door, seal, label', if: 'ch=0',
      desc: 'The gangway door into the mail van, locked, with a Company label pasted across the gap: SEALED FOR THE STRONGBOX. Under the handle, a square keyhole marked REAR.',
      verbs: {
        unlock: [{ if: 'has:key_rear', do: 'hold:gangway:rear', say: 'You fit the rear gangway key and turn it as far as it will go. It stops there, waiting.' }, { say: 'It takes the rear gangway key.' }],
        use: [{ if: 'has:key_rear', do: 'hold:gangway:rear', say: 'You fit the rear gangway key and turn it as far as it will go. It stops there, waiting.' }, { say: 'It takes the rear gangway key.' }],
        open: [{ if: 'has:key_rear', do: 'hold:gangway:rear', say: 'You fit the rear gangway key and turn it as far as it will go. It stops there, waiting.' }, { say: 'Locked. It takes the rear gangway key.' }],
        turn: [{ if: 'has:key_rear', do: 'hold:gangway:rear', say: 'You fit the rear gangway key and turn it as far as it will go. It stops there, waiting.' }, { say: 'It takes the rear gangway key.' }]
      }
    },
    door_plates: {
      room: 'sleeper_c', name: 'door plates', nouns: 'plates, door plates, plate, number plates, enamel plates, c7 plate, c6, c8',
      desc: [
        { if: 'ch>=3', do: 'clue:new_plate', say: 'C6, C7, C8 in a row, white on blue. C6 and C8 wear the fine gray film of forty years of smoke in every letter, and their screws are old brass gone dark. C7’s plate is bright as a new coin: no film at all, and its four screws are new steel, with fresh scratches around the heads. Someone put that plate on tonight.' },
        { say: 'Enamel plates on every door, C1 to C8, white letters on blue, each wearing a fine gray film of forty years of smoke.' }
      ]
    },
    upper_berth: {
      room: 'c7', name: 'upper berth', nouns: 'berth, upper berth, bunk, spring, top bunk, behind berth', chipLabel: 'Lift the upper berth', chipCmd: 'lift upper berth',
      desc: [{ if: 'copy_found', say: 'Just a folded berth on its spring.' }, { say: 'The upper berth is folded flat against the wall on a heavy spring. Behind it, where it hinges, there’s a dark gap a hand could fit into — if someone held the berth up.' }],
      verbs: {
        boost: { do: 'hold:berth:lift', say: 'You take the edge of the upper berth and lift it against the spring.' },
        hold: { do: 'hold:berth:lift', say: 'You take the edge of the upper berth and lift it against the spring.' },
        pull: { do: 'hold:berth:lift', say: 'You take the edge of the upper berth and lift it against the spring.' },
        open: { do: 'hold:berth:lift', say: 'You take the edge of the upper berth and lift it against the spring.' },
        reach: { do: 'hold:berth:reach', say: 'You slide your hand toward the gap behind the berth.' },
        search: { do: 'hold:berth:reach', say: 'You slide your hand toward the gap behind the berth.' }
      }
    },
    c7_window: { room: 'c7', name: 'window', nouns: 'window, open window, sleet, blind, glass', chip: false, desc: 'Pulled down as far as it will go, sleet driving in onto the carpet. The window strap hangs loose. It would take someone a good tug to get it down that far; a person could climb out of it, if they wanted the whole train to believe they had.' },
    indicator: {
      room: 'pantry', name: 'bell indicator', nouns: 'indicator, bell indicator, board, flags, bells, brass board',
      desc: { do: 'set:saw_d7flag', say: 'A brass board with a little flag behind a window for every compartment in cars C and D: when a passenger rings, their flag drops. Greta resets them by hand. The D row should never have moved tonight — nobody is in the quiet coach. But one flag on the D row sits crooked in its window, as if it dropped once and was pushed back up in a hurry: D7.' }
    },
    tea_tray: {
      room: 'pantry', name: 'tea tray', nouns: 'tray, tea tray, chits, pegs, tea chits, orders',
      desc: [
        { if: 'ch>=3', do: 'clue:tea_tray', say: 'Greta’s tea tray for the morning: a peg for every door, C1 to C8 on one row and D1 to D8 on the other, a chit on each peg that ordered tea. C2 (you: tea at six, no sugar). C4, C5. C7’s peg is empty. But down on the D row, where nobody is booked, one chit hangs on the peg for D7, in Greta’s round hand: “C7 — tea at six — lemon.”' },
        { say: 'Greta’s tea tray for the morning, a peg for every door in cars C and D, chits on the pegs of those who want tea.' }
      ]
    },
    // ---- the guard's van
    night_lock: {
      room: 'guard_van', name: 'night lock', nouns: 'lock, night lock, padlock, wheels, number wheels, dial', if: 'ch=0', chipLabel: 'Work the night lock', chipCmd: 'turn night lock',
      desc: [{ if: 'solved:nightlock', say: 'The night lock hangs open on its hasp.' }, { say: 'A brass padlock with four number wheels, closing the gangway door into the lounge car. Your orders say it’s set to the engine’s number.' }],
      verbs: { turn: EXAMINE_PUZZLE('nightlock', 'It’s open.'), unlock: EXAMINE_PUZZLE('nightlock', 'It’s open.'), use: EXAMINE_PUZZLE('nightlock', 'It’s open.'), open: EXAMINE_PUZZLE('nightlock', 'It’s open.') }
    },
    train_ahead: {
      room: 'guard_van', name: 'the train ahead', nouns: 'train, carriages, train ahead, curve, count, coaches, lookout', chipLabel: 'Count the carriages', chipCmd: 'count carriages',
      if: 'ch=0',
      desc: 'From the side lookout, the train runs ahead of you into the dusk, lit window after lit window, and behind you rides the slip coach. On a long curve you could count every carriage from here — or half of them, anyway.',
      verbs: { count: [{ if: 'counted_dusk', say: 'Eleven. You both counted.' }, { if: '!moving', say: 'The train is standing straight along the platform; you can’t see past the next carriage. Your orders say to count on the long curve out of Corvane.' }, { do: 'hold:curve:rear', say: 'You lean out of the side lookout into the cold, lamp in hand, and start counting forward along the curve.' }] }
    },
    slip_lever: {
      room: 'guard_van', name: 'slip lever', nouns: 'lever, slip lever, red lever, quadrant',
      desc: [{ if: 'slipped', say: 'The red lever is thrown over to SLIPPED. Behind the van, nothing but rails.' }, { say: 'A long red lever on a brass quadrant: COUPLED — SLIPPED. Throw it over at speed and the hook behind the van opens, and the slip coach runs free; on the rising grade into Marrow Halt it slows by itself and stops at the platform, where the stationmaster chocks its wheels. It has worked that way for forty years.' }],
      verbs: { pull: [{ if: 'slipped', say: 'It’s already over.' }, { say: 'Not before the Marrow board, and not by you.' }], push: { say: 'Not by you.' } }
    },
    slip_log: {
      room: 'guard_van', name: 'slip log', nouns: 'slip log, log, slip book, logbook',
      desc: [
        { if: 'slipped', do: 'clue:slip_log', say: 'The slip log, forty years of it, one line a night in a dozen hands. Tonight’s line, in Moritz’s: “LAST RUN. 1.31 a.m. — slipped coach D at the Marrow board. Clean slip.” And after it, a few words scratched out so hard the nib went through the paper. You can make out “1 pass.” and “C7” and nothing more.' },
        { say: 'The slip log, forty years of it, one line a night in a dozen hands: the date, the time at the Marrow board, “clean slip.” Tonight’s line is still empty.' }
      ]
    },
    journal: {
      room: 'guard_van', name: 'guard’s journal', nouns: 'journal, guards journal, guard’s journal, ledger, ticket book, tickets',
      desc: [
        { if: 'ch>=3', do: 'clue:punch', say: 'Moritz’s journal for the night, in a careful schoolboy hand. “Tallow, re-boarding, rear doors: 11.36 — Mr. & Mrs. in B6, ticket 0207, punched. 11.38 — the young lady, C7, ticket 0263, punched at the rear door of the LAST COACH. 11.40 — right away.”' },
        { say: 'Moritz’s journal for the night, in a careful schoolboy hand: tickets checked, lamps trimmed, the van’s temperature, a joke he heard at Ashby Road.' }
      ]
    },
    stores_locker: {
      room: 'guard_van', name: 'stores locker', nouns: 'locker, stores locker, stores, brass dial, spares, cabinet',
      desc: [{ if: 'solved:spares', say: 'The stores locker, open. You’ve been through the spare plates.' }, { if: 'solved:locker', say: 'The stores locker stands open: lamp glasses, wicks, a box of fuses, and a long tray of spare enamel plates — carriage letter boards and door plates — each in its slot, with an inventory card tacked inside the door.' }, { say: 'A steel stores locker with a brass dial, Company pattern. Inside, by the rules, the train’s spares: lamp glasses, fuses, and spare enamel plates, because on a last run souvenir hunters take anything that unscrews.' }],
      verbs: {
        open: [{ if: 'solved:locker', do: 'puzzle:spares', say: 'You go through the tray of spare plates against the inventory card.' }, { do: 'puzzle:locker' }],
        turn: [{ if: 'solved:locker', say: 'It’s open.' }, { do: 'puzzle:locker' }],
        unlock: [{ if: 'solved:locker', say: 'It’s open.' }, { do: 'puzzle:locker' }],
        use: [{ if: 'solved:locker', do: 'puzzle:spares', say: 'You go through the tray of spare plates against the inventory card.' }, { do: 'puzzle:locker' }],
        search: [{ if: 'solved:locker', do: 'puzzle:spares', say: 'You go through the tray of spare plates against the inventory card.' }, { say: 'It’s locked.' }]
      }
    },
    rear_door: { room: 'guard_van', name: 'rear door', nouns: 'rear door, door, glass, back door', chip: false, desc: [{ if: 'slipped', say: 'Through the glass: the rails, running away behind the train into the dark. The slip coach is gone — as it would be, after the Marrow board.' }, { say: 'Through the glass, close enough to touch, the front of the slip coach riding behind.' }] },
    slip_hook: { room: 'slip_coach', name: 'slip hook', nouns: 'hook, slip hook, coupling, chain', chip: false, desc: 'A heavy hook on a hinge, with a wire running forward to the lever in the guard’s van. Throw the lever and the hook opens; the coach runs free.' },
    d_plates: { room: 'slip_coach', name: 'door plates', nouns: 'plates, door plates, plate, d7, enamel plates', chip: false, desc: 'D1 to D8, white on blue, exactly like car C’s, with the same forty years of smoke in their letters. D7 is just a door like the others.' },
    running_sheet: {
      room: ['guard_van', 'dining'], name: 'running sheet', nouns: 'running sheet, sheet, form, night, timeline, what happened', if: 'ch>=4', chipLabel: 'Lay out the night', chipCmd: 'examine running sheet',
      desc: [
        { if: 'knows_marrow', say: 'The running sheet, filled in now in two hands: swap, chalk, punch, bell, tunnel, slip, screw, alarm. She’s at Marrow Halt.' },
        { if: 'clue:chalk_d clue:punch clue:slip_log clue:greta_tea|clue:tea_tray clue:spare_board|clue:spares_box|clue:moritz_swap', do: 'puzzle:night', say: 'You turn over a blank running sheet — the form a guard fills in when anything goes wrong on a run — and lay out the night on it, line by line.' },
        { say: 'A blank running sheet: the form a guard fills in when anything goes wrong on a run, a line for every event and a time beside it. You can’t fill it in yet. You’d want the shunter’s chalk, the ticket punch, the bell, the slip, and what happened to the plates.' }
      ]
    },
    // ---- Tallow
    drawbar: {
      room: 'tallow_siding', name: 'coupling', nouns: 'coupling, hook, drawbar, coupling hook, chain, buffers', if: '!saloon_on', chipLabel: 'Guide the coupling', chipCmd: 'hold coupling',
      desc: 'Between the saloon and the back of the tender, a gap of a few feet, two pairs of buffers, and the heavy coupling hook hanging from the tender’s drawbar. Somebody has to stand in that gap with the hook in their hands while the engine eases back, and somebody has to give the driver the lamp signals he can see.',
      verbs: { hold: { do: 'hold:coupling:hook', say: 'You step into the gap between the buffers and take the weight of the coupling hook.' }, guide: { do: 'hold:coupling:hook', say: 'You step into the gap between the buffers and take the weight of the coupling hook.' }, use: { do: 'hold:coupling:hook', say: 'You step into the gap between the buffers and take the weight of the coupling hook.' }, push: { do: 'hold:coupling:hook', say: 'You step into the gap between the buffers and take the weight of the coupling hook.' } }
    },
    steam_hoses: {
      room: 'tallow_siding', name: 'steam hoses', nouns: 'hoses, steam hoses, steam, pipes, valves, heating', if: 'saloon_on', chipLabel: 'Join the steam heat', chipCmd: 'turn steam hoses',
      desc: [{ if: 'solved:steam', say: 'The steam heat is joined. The saloon’s windows are clearing.' }, { say: 'The saloon is coupled, but cold: its steam-heating pipes have to be joined through a run of valves and elbows under the floor before any warmth will reach it from the engine.' }],
      verbs: { turn: EXAMINE_PUZZLE('steam', 'Joined.'), use: EXAMINE_PUZZLE('steam', 'Joined.'), push: EXAMINE_PUZZLE('steam', 'Joined.') }
    },
    chestnuts: { room: 'tallow_platform', name: 'chestnut brazier', nouns: 'chestnuts, brazier, cart, chestnut seller', chip: false, desc: 'A brazier glowing on a handcart, chestnuts splitting in a pan. The seller wraps them in twists of newspaper — tonight’s, with THE AURELIA’S LAST NIGHT across the front.' },
    tallow_clock: { room: 'tallow_platform', name: 'platform clock', nouns: 'clock, platform clock, round clock, time', chip: false, desc: 'A round clock under the canopy, railway time to the second. The Aurelia is due away at 11.40.' },
    telegraph_window: { room: 'tallow_rooms', name: 'telegraph window', nouns: 'telegraph, window, telegraph window, clerk, key', chip: false, desc: 'A brass-barred window with a clerk behind it, wearing an eyeshade and a cardigan. Beside him a spike of sent forms, and a pad: anyone may send a wire from Tallow, at a price per word.' },
    shunter: { room: 'tallow_yard', name: 'shunter', nouns: 'shunter, man, oilskin, chalk, big man', chip: false, desc: 'A big man in an oilskin who doesn’t look up. He works along the train coupling by coupling, swinging his lamp, and on each carriage’s buffer beam he chalks the letter he reads off its board, big and yellow. “So the next yard knows what it’s got,” he says, to nobody.' },
    blackboard: { room: 'tallow_hut', name: 'blackboard', nouns: 'blackboard, board, chalkboard, trains', chip: false, desc: 'TONIGHT. 9.50 goods, Ashby. 11.05 AURELIA (last) — add saloon behind tender, 12 on for the mountain. 11.40 right away. 12.20 light engine, Corvane.' },
    // ---- Fellgate
    signal_front: {
      room: 'fellgate_front', name: 'the curve', nouns: 'curve, train, carriages, count, lit arc', chipLabel: 'Wave your lamp', chipCmd: 'wave lamp',
      desc: 'From here you can see the outside of the whole curve — the train bending away in a lit arc. Too far to count every carriage in the sleet, unless someone at the far end answered your lamp.',
      verbs: { count: { do: 'run:lamp' }, use: { do: 'run:lamp' } }
    },
    signal_end: {
      room: 'fellgate_end', name: 'the curve', nouns: 'curve, train, carriages, count, lit arc', chipLabel: 'Wave your lamp', chipCmd: 'wave lamp',
      desc: 'From here you can see along the inside of the curve to the engine’s glow. Too far to count every carriage in the sleet, unless someone at the far end answered your lamp.',
      verbs: { count: { do: 'run:lamp' }, use: { do: 'run:lamp' } }
    },
    c_board: {
      room: 'fellgate_platform', name: 'car C’s letter board', nouns: 'board, letter board, c board, enamel board, car c board, screws, holes', chipLabel: 'Look at car C’s board',
      desc: [
        { if: 'clue:spare_board', say: 'The C board, back on its new screws. Behind it, the old holes.' },
        { say: 'Beside car C’s door, the enamel letter board: C, white on blue. Its four screws are bright steel; one corner of the enamel is freshly scraped, as if a screwdriver slipped. And on the paintwork around it, an inch off, there are four older screw holes, empty — as if a board of a slightly different size used to hang here. The screws are loose. One of you could turn them while the other holds the board.' }
      ],
      verbs: {
        hold: { do: 'hold:board:hold', say: 'You put both hands flat on the enamel board to take its weight.' },
        push: { do: 'hold:board:hold', say: 'You put both hands flat on the enamel board to take its weight.' },
        turn: { do: 'hold:board:turn', say: 'You set to work on the loose screws.' },
        unscrew: { do: 'hold:board:turn', say: 'You set to work on the loose screws.' },
        use: { do: 'hold:board:turn', say: 'You set to work on the loose screws.' }
      }
    },
    buffer_chalk: {
      room: 'fellgate_platform', name: 'buffer beams', nouns: 'buffer beams, beams, buffers, chalk, chalk marks, letters, yellow chalk', chipLabel: 'Look at the buffer beams',
      desc: { do: 'clue:chalk_d', say: 'Down between the mail van and car C, the two buffer beams, each with a big yellow letter chalked on it by the Tallow shunter at half past eleven, from the board he read on each carriage. On the mail van’s beam: MAIL. On car C’s beam, plain as day: D.' }
    },
    code_book: {
      room: 'fellgate_locking', name: 'code book', nouns: 'code book, book, codebook, company code, chain, morse', chipLabel: 'Read the code book',
      desc: [{ if: 'me.read_code', say: 'Page nine: WAKE. And the Morse for it in the table at the back: dot dash dash, dot dash, dash dot dash, dot.' }, { if: '!knows_marrow', say: 'The Company telegraph code: hundreds of five-letter words, each standing for a whole message — LATE, SLEET, BULLS (cattle on the line). Without knowing what you need to say, and to whom, it’s just a dictionary.' }, { do: 'pset:read_code note:code_book', say: 'You turn the pages, the chain clinking, until you find it — page nine, a code word made for exactly this. And at the back of the book, the Morse table. The book won’t leave the desk; the key is upstairs.' }]
    },
    morse_card: {
      room: 'fellgate_locking', name: 'Morse table', nouns: 'morse table, table, morse, back of the book, alphabet', if: 'solved:telegram', chipLabel: 'Read the reply',
      desc: [{ if: 'solved:reply', say: 'You’ve read it: SAFE ASLEEP IN D7.' }, { do: 'puzzle:reply', say: 'You hold the Morse table open while {them} calls the clatter of the sounder down the stair.' }]
    },
    telegraph_key: {
      room: 'fellgate_box', name: 'telegraph key', nouns: 'key, telegraph key, telegraph, brass key, wire', chipLabel: 'Use the telegraph',
      desc: 'A brass telegraph key on a wooden base, with a sounder beside it. A card above it: FELLGATE — MARROW HALT — TALLOW. One long press for a dash, a short one for a dot.',
      verbs: {
        use: [{ if: 'solved:telegram', say: 'It’s sent. Now the sounder.' }, { if: '!knows_marrow', say: 'You rest your hand on the key. What would you send, and to whom? Work out what happened first.' }, { if: '!tin:fellgate_locking', say: 'The code book is chained to the desk downstairs. One of you needs to be down there reading it while the other sends.' }, { if: '!them.read_code', say: '{them} is downstairs, but hasn’t found the right page of the code book yet.' }, { do: 'puzzle:telegram', say: 'You put your fingers on the key.' }],
        push: [{ if: 'solved:telegram', say: 'It’s sent.' }, { if: '!knows_marrow', say: 'What would you send, and to whom?' }, { if: '!tin:fellgate_locking', say: 'The code book is chained to the desk downstairs. One of you needs to be down there reading it.' }, { if: '!them.read_code', say: '{them} is downstairs, but hasn’t found the right page of the code book yet.' }, { do: 'puzzle:telegram', say: 'You put your fingers on the key.' }],
        tap: [{ if: 'solved:telegram', say: 'It’s sent.' }, { if: '!knows_marrow', say: 'What would you send, and to whom?' }, { if: '!tin:fellgate_locking', say: 'The code book is chained to the desk downstairs. One of you needs to be down there reading it.' }, { if: '!them.read_code', say: '{them} is downstairs, but hasn’t found the right page of the code book yet.' }, { do: 'puzzle:telegram', say: 'You put your fingers on the key.' }]
      }
    },
    sounder: {
      room: 'fellgate_box', name: 'sounder', nouns: 'sounder, tape, reply, clatter', if: 'solved:telegram', chipLabel: 'Read the sounder',
      desc: [{ if: 'solved:reply', say: 'SAFE ASLEEP IN D7.' }, { do: 'puzzle:reply', say: 'The sounder clatters, and the paper tape creeps out from under it with the reply.' }]
    },
    signal_note: { room: 'fellgate_box', name: 'note', nouns: 'note, pinned note, signalmans note', chip: false, desc: '“Gone down the line with the gang to clear the fallen rock in the cutting. Line blocked till five. Kettle’s on. — T.”' },
    oil_lamps: { room: 'fellgate_lamp', name: 'signal lamps', nouns: 'lamps, signal lamps, oil, wicks, gloves', chip: false, desc: 'Rows of signal lamps, red and green glasses, trimmed and ready. Your own hand lamps are good for another night.' },
    // ---- Gull Halt
    the_sea: {
      room: 'gull_sea', name: 'the sea', nouns: 'sea, water, waves, shingle, steps',
      desc: 'The sea, coming in under the dawn. Cold, gray-silver, very large, and not at all interested in railways.',
      verbs: { fill: [{ if: 'has:sea_jar', do: 'take:sea_jar give:sea_jar_full sfx:splash', say: 'You go down the steps to the shingle and hold the jar in the edge of a wave until it’s full and cold. Screw the lid on: there. The sea, for Class 3.' }, { say: 'You’d need something to carry it in.' }], 'put:sea_jar': { do: 'take:sea_jar give:sea_jar_full sfx:splash', say: 'You go down the steps to the shingle and hold the jar in the edge of a wave until it’s full and cold. The sea, for Class 3.' }, 'use:sea_jar': { do: 'take:sea_jar give:sea_jar_full sfx:splash', say: 'You go down the steps to the shingle and hold the jar in the edge of a wave until it’s full and cold. The sea, for Class 3.' } }
    },
    truck: { room: 'gull_road', name: 'truck', nouns: 'truck, green truck, marrow truck', chip: false, desc: 'A small green truck, MARROW HALT on its door, mud to the axles. On the seat, [[blanket|a folded blanket and ]]a thermos.' }
  };

  // ================================================================ PEOPLE
  var FIN = { if: 'finale', room: 'dining' };
  S.npcs = {
    viktor: {
      name: 'Viktor', title: 'the Director', suspect: true, nouns: 'viktor, director, the director, mr viktor', here: 'in his good gray coat',
      desc: 'A tall man of sixty in a beautifully kept gray overcoat, silver hair brushed straight back, a neat mustache, and the kind of smile that remembers your name. On his lapel, a small enamel badge: the Aurelia Line’s golden sun.',
      loc: [FIN, { if: 'ch=0', room: 'a_director' }, { if: 'ch=1', room: 'dining' }, { if: 'ch=2 !departed_tallow', room: 'tallow_platform' }, { if: 'ch=2', room: 'a_director' }, { if: 'ch=3 !box_opened', room: 'mail_van' }, { if: 'ch=3', room: 'sleeper_c' }, { if: 'ch=4', room: 'dining' }, { if: 'ch=5', room: 'gull_platform' }, { room: 'dining' }],
      greet: [
        { if: 'confessed', say: '@viktor: You did your work well, both of you. My father would have hired you on the spot.' },
        { if: 'finale', say: '@viktor: Everyone’s here. Say what you have to say, inspectors. I’ll listen.' },
        { if: 'ch=0', say: '@viktor: Ah — our night inspectors! Welcome aboard the Aurelia’s last run. My father built this line, every mile of it, and I mean to see her into Seaholm in style. Find each other — the mail van’s sealed until you do — and then come to dinner.' },
        { if: 'ch=1', say: '@viktor: Inspectors! You found each other. Good. Casimir is doing his best tonight, and so is the cellar. The young lady from C7 is joining me for supper — her father drove the Aurelia, did you know? One of ours.' },
        { if: 'ch=2', say: '@viktor: Tallow! Thirty-five minutes, and a guest to couple on — a private saloon, for a gentleman from the city. Would you see it done? Arvid will want a lamp he can see.' },
        { if: 'ch=3 !box_opened', say: '@viktor: Inspectors. Thank God. The young lady in C7 — Ilse — isn’t in her compartment. The door was locked; I opened it with my pass key. The bed hasn’t been slept in, her coat and case are gone, and the window is down. And I keep thinking of the strongbox. The rules say two inspectors open it, with both keys. Linnea has mine; Moritz has the guard’s. Please.' },
        { if: 'ch>=3', say: '@viktor: I keep going over it. She was so quiet at supper. I liked her. I can’t make it fit.' },
        { say: '@viktor: Inspectors.' }
      ],
      topics: {
        line: { label: 'The Aurelia Line', if: 'ch<=2', nouns: 'line, aurelia, railway, company, closing', say: '@viktor: Forty-one years she’s run, and tonight’s the last. The line’s sold; there’ll be a road over the passes by spring. At dawn the trustees and the auditors meet us at Seaholm, and everything is settled in daylight. I’d have kept her running another forty if anyone had let me.' },
        father: { label: 'Your father', if: 'ch<=2', nouns: 'father, built, photograph', say: '@viktor: He built the line. Every bridge, every cutting, all nine tunnels. He used to ride the footplate through the Long Tunnel on every run he took, so he could hear the mountain. I was eight the first time he took me. I’ve never been so frightened or so happy.' },
        strongbox: { label: 'The strongbox', if: 'ch<=2', nouns: 'strongbox, box, money, pension, keys', say: '@viktor: Two keys: mine, which Linnea keeps — I lose things — and the guard’s. It carries the line’s last accounts to the trustees: the sale money, and the men’s pension fund. Every railwayman who ever worked the Aurelia is in that box, in a manner of speaking.' },
        ilse: { label: 'The lady in C7', if: 'ch>=1 ch<=2', nouns: 'ilse, lady, c7, young lady, supper', say: '@viktor: Emmerich’s girl. He drove for my father, and then for me, and he died ten years ago this winter. She’s a clerk at the counting house now — clever. She has some appointment at Seaholm at dawn. I asked her to supper; it seemed the least the Company could do.' },
        vanished: { label: 'What happened to Ilse?', if: 'ch>=3 !finale', nouns: 'ilse, vanished, missing, disappeared, what happened, jumped', say: '@viktor: The Long Tunnel. The train crawls through it at ten miles an hour while they mend the lining — the only place on the whole line you could step off and walk away. She went out of the window in the dark with what was in that box. I don’t know how she opened it. A counting-house clerk — the counting house keeps the key molds. I don’t want to believe it.' },
        night: {
          label: 'Where were you last night?', if: 'ch>=3 !finale', nouns: 'last night, night, where, alibi, tunnel',
          rules: [
            { if: 'viktor_rode', say: '@viktor: On the footplate, through the tunnel, as I told you. Then my compartment.' },
            { if: 'caught:viktor_night|clue:tunnel_ride|clue:coat_dust', do: 'set:viktor_rode', say: '@viktor: …All right. I rode the footplate through the Long Tunnel. My father always did, on every run; I wanted to, on the last. I stood at the coal door in the smoke and listened to the mountain. It seemed a foolish thing to say, with a girl missing.' },
            { lie: 'viktor_night', tell: 'Viktor smooths his right cuff as he speaks — and there’s a gray smear of coal dust ground into it that won’t smooth away.', say: '@viktor: In my compartment, from Tallow until the knock on my door. I was asleep before the tunnel.' }
          ]
        },
        tallow: { label: 'At Tallow', if: 'ch>=3', nouns: 'tallow, junction, platform, last aboard', say: '@viktor: I saw to the saloon and the stationmaster. I was the last aboard — somebody has to be, on a last run.' },
        plates: { label: 'The carriage plates', if: 'clue:new_plate|clue:spare_board !finale', nouns: 'plates, boards, plate, door plate, letters', say: '@viktor: Plates? Souvenir hunters, I expect. It’s the last run; they’d have the door handles if they could unscrew them.' },
        moved: { label: 'Moritz says Ilse was moved', if: 'clue:moritz_swap !finale', nouns: 'moritz, moved, quiet coach, slip coach, marrow, swap', say: '@viktor: …Yes. I asked him to. She asked me at supper — a man had been at her door, she said, and she wanted to sleep somewhere quiet and get off at Marrow, where she has people. I thought it a kindness. When she was missing, I didn’t want the boy blamed for it. I should have said.' },
        fund: { label: 'The pension fund', if: 'clue:copy_read !finale', nouns: 'fund, pension, pensions, copy, figures, drawn', say: 'Viktor goes very still.\n@viktor: Where did you — those are counting-house figures. Clerks make mistakes. I’d be careful who you show them to, inspectors.' }
      },
      shows: {
        ilse_copy: { say: '@viktor: Counting-house paper. I couldn’t tell you what it says.' },
        ledger_page: { say: 'Viktor looks at the page for a long time and doesn’t touch it.' },
        money_bag: { say: '@viktor: Then she hid some of it aboard. For someone to collect at Seaholm. You see? An accomplice.' },
        weigh_ticket: { say: '@viktor: The goods scales at Corvane have been wrong for years.' },
        tea_chit: { say: '@viktor: Greta is sixty-three and it was midnight.' },
        '*': { say: '@viktor: I’m not sure what that tells us, inspector.' }
      },
      bye: { say: '@viktor: Thank you, inspectors.' }
    },

    ilse: {
      name: 'Ilse', title: 'the passenger in C7', nouns: 'ilse, lady, young lady, woman, passenger', here: 'with her satchel',
      desc: 'A young woman in a plain gray coat and a dark green beret, with a leather satchel she never quite lets go of. She has a counting-house way of looking at things: quick, careful, adding them up.',
      loc: [FIN, { if: 'ch=0', room: 'sleeper_c' }, { if: 'ch=1 !solved:seating', room: 'sleeper_c' }, { if: 'ch=1', room: 'dining' }, { if: 'ch=2 !departed_tallow', room: 'tallow_rooms' }, { if: 'ch=5', room: 'gull_road' }],
      greet: [
        { if: 'confessed', say: '@ilse: Thank you. Both of you. My father used to say the Aurelia never left a soul behind. Last night she very nearly did.' },
        { if: 'ch=5 !clue:ilse_story', do: 'clue:ilse_story give:ledger_page', say: '@ilse: You’re the inspectors? The stationmaster at Marrow woke me at four o’clock with your telegram in his hand. I went to sleep in C7 and woke up in a dark coach standing at a little platform in the mountains, with snow on the window.\n@ilse: I never asked anyone to move me. I finished supper with Mr. Viktor and walked back along the platform at Tallow in the sleet, and found the carriage that said C, and the door that said C7. My case was inside. I rang for tea at six. I slept.\n@ilse: I was taking this to the auditors at Seaholm. I want you to see it first.\nShe opens her satchel and gives you a page from a ledger.' },
        { if: 'ch=5', say: '@ilse: I’m all right. Really. Cold, but all right.' },
        { say: '@ilse: Oh — hello. You’re the new inspectors? It’s a strange night to start a job. The last night.' }
      ],
      topics: {
        father: { label: 'Your father', if: 'ch<=2', nouns: 'father, emmerich, papa, driver, dad', do: 'clue:ilse_father', say: '@ilse: He drove the Aurelia for twenty-six years. He died ten years ago this winter. He used to say he’d paid into the pension fund with every mile, and that it was the one thing in the world he was sure of.' },
        seaholm: { label: 'Why go to Seaholm?', if: 'ch<=2', nouns: 'seaholm, appointment, dawn, sea, going', say: '@ilse: Some people are meeting the train at dawn. It’s counting-house business — I’d rather not say yet. I’ll tell you at Seaholm, if you like. I think I’d like someone to know.' },
        satchel: { label: 'Your satchel', if: 'ch<=2', nouns: 'satchel, bag, leather, papers', say: '@ilse: My father’s rule: never keep both copies of anything important in the same place. So I don’t.\nShe smiles, and doesn’t let go of it.' },
        supper: { label: 'Supper with the director', if: 'ch>=1 ch<=2', nouns: 'supper, director, viktor, dinner', say: '@ilse: He’s kind. He asked about my father, and about my work, and what I was taking to Seaholm. He asked me to finish supper with him after Tallow. I couldn’t really say no to the director, could I?' },
        what: { label: 'What happened?', if: 'ch>=5', nouns: 'what happened, night, marrow, moved, quiet coach', say: '@ilse: I don’t know what happened. That’s the honest answer. I did everything right — the carriage said C, the door said C7, my case was on the rack. I didn’t ask for any of it to be moved. Somebody did it for me.' },
        fund: { label: 'The pension fund', if: 'ch>=5', nouns: 'fund, pension, ledger, page, auditors, proof', say: '@ilse: Ten years of it. Every month, a sum drawn out of the railwaymen’s fund, by the director’s authority. I found it in March, adding up columns nobody had added. The men think their pensions are in that strongbox. They aren’t. They haven’t been for years.' },
        viktor: { label: 'Mr. Viktor', if: 'ch>=5', nouns: 'viktor, director', say: '@ilse: He asked me at supper what I was taking to Seaholm. I told him. I thought — he was my father’s friend. I thought he’d want to know.' }
      },
      shows: { ledger_page: { say: '@ilse: Show it to whoever needs to see it.' }, ilse_copy: { say: '@ilse: You found my copy! Behind the berth. Papa’s rule.' }, '*': { say: '@ilse: I’m sorry — I don’t know what that is.' } },
      bye: { say: '@ilse: Thank you.' }
    },

    arvid: {
      name: 'Arvid', title: 'the driver', suspect: true, nouns: 'arvid, driver, engine driver, old man', here: 'at the regulator',
      desc: 'The driver: a broad old man in a greasy soft cap and blue overalls gone gray at the knees, with a white mustache like a yard broom and a red neckerchief knotted at his throat. He watches the line ahead as if it might try something.',
      loc: [FIN, { room: 'footplate' }],
      greet: [
        { if: 'confessed', say: '@arvid: Emmerich’s girl, safe. That’s the only thing that’s gone right on this line in ten years.' },
        { if: 'ch=0', say: '@arvid: Inspector, is it? On the last night. They hire inspectors to watch us drive her to the knacker’s yard. Stand where you like, mind the fire, and don’t touch my regulator.' },
        { if: 'ch<=2', say: '@arvid: Forty-one years on this footplate, and they want me to say thank you.' },
        { say: '@arvid: Heard about the lass. Emmerich’s girl. He was the best driver I ever fired for.' }
      ],
      topics: {
        lastrun: { label: 'The last run', nouns: 'last run, last, closing, company, sold, rob', say: '@arvid: Forty-one years. They sold her for scrap and the line for a road, and we’re to bring her in on time for the photographers. Somebody ought to rob the Company blind and give it back to the men it belongs to. Don’t write that down.' },
        number: { label: 'The engine’s number', if: 'ch=0', nouns: 'number, engine number, plate, 3105', say: '@arvid: Three-one-oh-five. It’s on the cab side in brass, plain as day. What do you want it for?' },
        emmerich: { label: 'Emmerich', nouns: 'emmerich, ilses father, father, kestrel, engine', rules: [{ if: 'clue:ilse_copy', do: 'clue:keyword', say: '@arvid: Emmerich drove the Kestrel before they gave him the Aurelia — the old Number Nine, green, with a brass bird on her dome. Loved that engine like a dog. If his girl’s written you a riddle about Papa’s engine, the answer’s KESTREL.' }, { say: '@arvid: Emmerich drove the Kestrel before they gave him the Aurelia — the old Number Nine. I fired for him eleven years. He’d have been retired five years now, with his pension, if his heart had let him.' }] },
        tunnel: { label: 'The Long Tunnel', if: 'ch>=3', nouns: 'tunnel, long tunnel, midnight, footplate, director', do: 'clue:tunnel_ride', say: '@arvid: The director rode with us through the Long Tunnel. Like his father used to. Stood back by the coal door the whole nine minutes, in the smoke, with his hand on the hatch. Never said a word. Went back through the tender after, quick, like a man with somewhere to be.' },
        locker: {
          label: 'Your cab locker', if: 'ch>=3 !finale', nouns: 'locker, cab locker, cupboard, hidden',
          rules: [
            { if: 'arvid_whistle', say: '@arvid: You’ve seen it. Do what you like.' },
            { if: 'caught:arvid_locker', do: 'set:arvid_whistle clue:arvid_whistle', say: '@arvid: …Have it your way.\nHe unlocks the locker. Wrapped in his good coat is a brass whistle with three bells, polished soft.\n@arvid: Her old chime. I put a spare on at Tallow. They’ll cut her up at Seaholm and sell the brass by the pound. My wife used to stand at our gate at Ashby every night and listen for that chime, and wave a lamp. Twelve years she’s been gone. I wasn’t going to let them have it.' },
            { lie: 'arvid_locker', tell: 'Arvid shifts his weight to stand square in front of the locker, the way a man stands in front of a door.', say: '@arvid: My tea can. Nothing else.' }
          ]
        },
        star: { label: 'The chalk star on the tender', nouns: 'star, chalk star, chalk, coal door', say: '@arvid: Every run. Twelve years. Never once seen who draws it. Started the winter my wife died. I stopped asking.' },
        whistle: { label: 'Putting the old whistle back', if: 'arvid_whistle !whistle_back', nouns: 'whistle, chime, put back, old whistle, refit', say: '@arvid: You want her to go into Seaholm with her own voice? …So do I. My hands aren’t what they were. One of you hold the chime square on the valve, the other turn the union with my wrench. Both at once, or it’ll leak.' }
      },
      shows: { money_bag: { say: '@arvid: In my tender? I’ll have the man’s hide that put it there.' }, '*': { say: '@arvid: What’s that to me?' } },
      bye: { say: '@arvid: Mind the fire.' }
    },

    anton: {
      name: 'Anton', title: 'the fireman', suspect: true, nouns: 'anton, fireman, stoker', here: 'with his shovel',
      desc: 'The fireman: a lean young man with his cap pushed back, sleeves rolled to the elbow, coal dust in every line of his hands and a smudge on one cheekbone he doesn’t know about. He handles a shovel the way some people handle a pen.',
      loc: [FIN, { if: 'ch=2 !departed_tallow', room: 'tallow_water' }, { if: 'ch=5', room: 'gull_water' }, { room: 'footplate' }],
      greet: [
        { if: 'confessed', say: '@anton: I never thought it would be him. I don’t think anybody did.' },
        { say: '@anton: Evening, inspector. Mind your coat on the coal.' }
      ],
      topics: {
        fire: { label: 'Firing the Aurelia', nouns: 'fire, firing, coal, shovel', say: '@anton: Little and often, thin over the bars, and listen to her. She tells you what she wants. Arvid taught me. He taught everybody.' },
        arvid: { label: 'Arvid', nouns: 'arvid, driver', say: '@anton: Best driver on the mountain. He wants me to come and fire for him on the quarry line after this. He’s got it all planned.' },
        after: {
          label: 'After Seaholm', if: 'ch>=1 !finale', nouns: 'after, seaholm, plans, future, ship, mother',
          rules: [
            { if: 'caught:anton_plans', do: 'clue:anton_ship', say: '@anton: …There’s a ship at noon. A railway in the south, across the water, wants firemen. Good money, new engines. I haven’t told Arvid. I don’t know how. He’s got it all planned.' },
            { lie: 'anton_plans', tell: 'Anton’s hand goes flat to the breast pocket of his overalls, as if something in it might fall out.', say: '@anton: Home to my mother’s, at Ashby. Same as everyone.' }
          ]
        },
        tunnel: { label: 'The Long Tunnel', if: 'ch>=3', nouns: 'tunnel, long tunnel, midnight, director', do: 'clue:tunnel_ride', say: '@anton: The director came up for the tunnel, like his father used to. Stood by the coal door in the dark. I was firing hard for the grade; I didn’t watch him. After, he went back through the tender. Nobody else has been in that tender tonight but me and my shovel.' },
        tender: { label: 'The tender', if: 'ch>=3', nouns: 'tender, coal, coaled', say: '@anton: We coaled at Tallow. Twelve tons, smooth as a pudding. I’ve dug from the front ever since; the back’s not been touched.' },
        star: { label: 'The chalk star', if: 'asked:arvid:star', nouns: 'star, chalk star, chalk', do: 'set:star_known', say: '@anton: …Don’t tell him. It’s me. His wife used to wave a lamp from their gate at Ashby every night we passed. After she died he’d still look for it, every night. So I started drawing the star where he’d see it, getting the coal. Something to look for.' }
      },
      shows: { money_bag: { say: '@anton: That wasn’t in the coal at Tallow. I’d have hit it.' }, '*': { say: '@anton: Don’t know about that.' } },
      bye: { say: '@anton: Mind the fire.' }
    },

    linnea: {
      name: 'Linnea', title: 'the director’s secretary', suspect: true, nouns: 'linnea, secretary, private secretary', here: 'with her pencil',
      desc: 'The director’s private secretary: a composed woman of thirty in a dark suit and a white blouse with a bow, round spectacles, a pencil behind one ear, and a long black key on a ribbon around her wrist.',
      loc: [FIN, { if: 'ch<=1', room: 'a_director' }, { if: 'ch=2 !departed_tallow', room: 'tallow_rooms' }, { if: 'ch=3 !box_opened', room: 'mail_van' }, { room: 'a_director' }],
      greet: [
        { if: 'confessed', say: '@linnea: Eleven years I typed his letters. I never read the ones that mattered.' },
        { if: 'ch=3 !box_opened !held:box_key_d', do: 'give:box_key_d', say: '@linnea: The director’s key. By the rules it goes into an inspector’s hand, not mine.\nShe unties the ribbon from her wrist and gives it to you.' },
        { if: 'ch<=1', say: '@linnea: Inspector. The director’s orders are in your hands, I hope. If you need anything else, I keep the papers. All of them.' },
        { say: '@linnea: Inspector.' }
      ],
      topics: {
        director: { label: 'The director', if: 'ch<=2', nouns: 'director, viktor, work', say: '@linnea: Eleven years I’ve worked for him. He keeps every promise he makes to the men, and three he didn’t. When the quarries closed, he kept the line running on his own nerve.' },
        key: { label: 'The strongbox key', nouns: 'key, strongbox key, ribbon, wrist', say: '@linnea: Mine to keep, on the director’s behalf. He loses things. It hasn’t been off my wrist since Corvane.' },
        tallow: {
          label: 'Did you leave the train at Tallow?', if: 'ch>=3 !finale', nouns: 'tallow, platform, left, leave, telegraph, wire',
          rules: [
            { if: 'caught:linnea_tallow', do: 'clue:linnea_wire', say: '@linnea: …Yes. I went to the telegraph window in the refreshment room. I wired my acceptance of a post — with the people who bought the line. I didn’t want him to know I was leaving him before the line had even closed. The key was on my wrist the whole time. It never left me. Only I did.' },
            { lie: 'linnea_tallow', tell: 'Linnea’s fingers find the black ribbon at her wrist and turn it, once, twice, the way you turn a ring when you’re nervous.', say: '@linnea: I never left the train.' }
          ]
        },
        sealed: {
          label: 'When was the box sealed?', if: 'clue:seal_date !finale', nouns: 'seal, sealed, seals, 8th, eighth, counting house, day book',
          rules: [
            { if: 'clue:copy_read|clue:ilse_story', do: 'clue:linnea_letter', say: 'Linnea reads the figures, and takes her spectacles off, and puts them back on.\n@linnea: The director sealed it himself, on the 8th, at the counting house, after hours. Alone. I wrote it in the day book; he told me to. And two weeks ago a letter passed through our office — from a clerk at the counting house, addressed to the auditors at Seaholm. He opened it. He read it twice. Then he gave it back to me and told me to send it on. I did. I thought nothing of it.' },
            { say: '@linnea: At the counting house, by the director. I wasn’t there. Why do you ask?' }
          ]
        }
      },
      shows: {
        ilse_copy: [{ if: 'solved:copy', do: 'clue:linnea_letter', say: '@linnea: …The director sealed the box himself, on the 8th, at the counting house, alone. I wrote it in the day book. And two weeks ago a letter passed through our office from a clerk at the counting house to the auditors. He opened it, and read it twice, and told me to send it on.' }, { say: '@linnea: It’s in cipher. Counting-house people love a cipher.' }],
        ledger_page: { do: 'clue:linnea_letter', say: '@linnea: …The director sealed the box himself, on the 8th, at the counting house, alone. I wrote it in the day book. And two weeks ago a letter passed through our office from a clerk at the counting house to the auditors. He opened it, and read it twice, and told me to send it on.' },
        '*': { say: '@linnea: I’ll make a note of it.' }
      },
      bye: { say: '@linnea: Inspector.' }
    },

    casimir: {
      name: 'Casimir', title: 'the dining-car steward', suspect: true, nouns: 'casimir, steward, waiter', here: 'with a napkin over his arm',
      desc: 'The dining-car steward: a slight, quick man with slicked black hair, a white jacket with brass buttons, a black bow tie and a napkin over one arm. He smiles with everything except his eyes, which are tired.',
      loc: [FIN, { if: 'ch=0', room: 'kitchen' }, { if: 'ch=2 !departed_tallow', room: 'tallow_platform' }, { room: 'dining' }],
      greet: [
        { if: 'confessed', say: '@casimir: Coffee, inspectors? It’s the last pot this car will ever make.' },
        { if: 'ch=0', say: '@casimir: Inspector! You’re early for dinner and I am late with it. The mail van’s sealed, so the back half of the train can’t reach my dining car until you two open it. Hurry, please — the soup won’t wait for the Company.' },
        { if: 'ch=1 !solved:seating', say: '@casimir: Inspectors! A disaster — the place cards. We took the Ashby curve like a dropped tray and they’re all over the carpet. I have the booking card with everyone’s wishes, but my head is full of soup. Would you?' },
        { say: '@casimir: Inspectors. What can I bring you?' }
      ],
      topics: {
        dinner: { label: 'The last dinner', if: 'ch<=2', nouns: 'dinner, supper, food, menu', say: '@casimir: Consommé, trout from the Tallow river, a saddle of mountain lamb, and the Aurelia pudding, which has been on this menu since before I was born and which nobody has ever finished. The last one. I want it perfect.' },
        seating: { label: 'The place cards', if: 'ch=1', nouns: 'place cards, cards, seating, plan, tables', rules: [{ if: 'solved:seating', say: '@casimir: Perfect. You have a gift.' }, { do: 'puzzle:seating', say: '@casimir: Here — the booking card. Four guests for the first sitting, four tables, everyone’s wishes. You read; I’ll ladle.' }] },
        lamps: { label: 'The table lamps', if: 'ch>=1', nouns: 'lamps, lights, table lamps, wiring', rules: [{ if: 'solved:lamps', say: '@casimir: All six! The wiring’s older than me. Thank you.' }, { do: 'puzzle:lamps', say: '@casimir: The wiring — touch one lamp and its neighbors flip too. I spend half of every dinner fighting them.' }] },
        piano: { label: 'The piano', nouns: 'piano', say: '@casimir: Nobody’s played it properly in years. Ruth hums at it sometimes, by table one. Ask her.' },
        debts: {
          label: 'Do you gamble?', if: 'ch>=2 !finale', nouns: 'gamble, debts, betting, money, owe, runner',
          rules: [
            { if: 'caught:casimir_debts', do: 'clue:casimir_alibi', say: '@casimir: …I owe a man in Corvane. A great deal. The fellow I spoke to on the platform at Tallow was his runner, come to remind me. Last month I sold the dining car’s silver coffee pot and put a plated one in its place. That’s my crime, and I’m ashamed of it. But the strongbox? I was in my kitchen from Tallow till the alarm. Greta brought me cocoa at one. Ask her.' },
            { lie: 'casimir_debts', tell: 'Casimir’s thumb goes to his waistcoat pocket and rubs something paper through the cloth — a betting slip, by the shape of it.', say: '@casimir: Not for years, inspector. Not since I was young and foolish.' }
          ]
        },
        night: { label: 'Last night', if: 'ch>=3 !finale', nouns: 'last night, night, where, alibi', say: '@casimir: In my kitchen, washing up the last dinner the Aurelia will ever serve. Every plate. I wanted to.' }
      },
      shows: { '*': { say: '@casimir: Not something I can cook with, inspector.' } },
      bye: { say: '@casimir: Inspector.' }
    },

    moritz: {
      name: 'Moritz', title: 'the guard', suspect: true, nouns: 'moritz, guard, slip guard, young guard', here: 'by the brake wheel',
      desc: 'The guard: a young man in a navy tunic buttoned to the throat, a peaked cap with the Company’s brass sun on it, a whistle on a chain, and the kind of earnest face that turns pink when it lies.',
      loc: [FIN, { if: 'ch=2 !departed_tallow', room: 'tallow_yard' }, { if: 'ch=3 !box_opened', room: 'mail_van' }, { room: 'guard_van' }],
      greet: [
        { if: 'confessed', say: '@moritz: I carried her case. I’ll carry that for a long time.' },
        { if: 'ch=0', say: '@moritz: Inspector! I’m Moritz — the guard, and the slip guard too tonight; they’ve no one else left. The gangway’s night-locked till you open it. It’s set to the engine’s number, but don’t ask me — Company rule. Two of you, two halves.' },
        { if: 'ch=1 !slip_open', do: 'set:slip_open', say: '@moritz: You’ll want to walk the whole train — the orders say so. I’ve unlocked the slip coach for you. The quiet coach, we’re calling it: nobody’s booked to Marrow, so she runs empty and I slip her at the Marrow board at half past one. The last slip ever. I’ve been practicing my face for the photograph.' },
        { if: 'ch=3 !box_opened !held:box_key_g', do: 'give:box_key_g', say: '@moritz: The guard’s key. My hands are shaking — you’d better turn it.' },
        { say: '@moritz: Inspector.' }
      ],
      topics: {
        slip: { label: 'The slip coach', nouns: 'slip, slip coach, quiet coach, marrow, lever, d', say: '@moritz: You throw the lever at the Marrow board, at speed; the hook opens and she runs free behind us. Marrow’s up a rising grade, so she slows all by herself and stops at the platform, and old Joachim the stationmaster chocks her wheels. Forty years it’s worked. It’s the one thing on this railway I’m good at.' },
        marrow: { label: 'Marrow Halt', nouns: 'marrow, halt, stationmaster', say: '@moritz: A platform and a lamp and a stationmaster who’s caught every slip for thirty years. There’s a telegraph to Fellgate box. Nothing else for miles.' },
        box: { label: 'Carrying the strongbox', if: 'ch>=3', nouns: 'strongbox, box, carried, weight, light, heavy', do: 'clue:box_light', say: '@moritz: The porter and me carried it into the van at Corvane. Light as a hatbox! I made a joke — what’s in it, the director’s sandwiches? He laughed. I didn’t think about it again till now.' },
        plates: {
          label: 'Did you touch the carriage plates?', if: 'clue:new_plate|clue:spare_board|clue:chalk_d !finale', nouns: 'plates, boards, plate, door plate, swap, swapped, screwdriver',
          rules: [
            { if: 'clue:moritz_swap', say: '@moritz: I’ve told you everything I can. Please find her.' },
            { if: 'caught:moritz_plates|clue:spares_box', do: 'clue:moritz_swap', say: '@moritz: …Yes. At Tallow. I swapped the plates between car C and the slip coach — the letter boards outside, and the door plates for seven — and I carried the young lady’s case across. I was told she’d asked for the quiet coach so she could sleep undisturbed, and that she was getting off at Marrow, where her people are, and that she didn’t want a fuss on the lists. So her door still said C7. I punched her ticket myself at the last coach.\n@moritz: And at half past one I slipped her at the Marrow board, like I was told. She’s at Marrow! She must be. But then they said she’d robbed the box and jumped in the tunnel, and I thought — if I helped a thief get away — so I scratched it out of my log. I’m sorry. I’m so sorry.' },
            { lie: 'moritz_plates', tell: 'Moritz looks down at his own hands. On the inside of his right thumb and forefinger are two small, fresh blisters — the kind a screwdriver gives you.', say: '@moritz: No! Never. Why would I touch the plates?' }
          ]
        },
        who: {
          label: 'Who told you to move her?', if: 'clue:moritz_swap !clue:moritz_who !finale', nouns: 'who, told, asked, ordered, whose idea',
          rules: [
            { if: 'clue:copy_read|clue:ilse_story', do: 'clue:moritz_who', say: '@moritz: The pension fund? Our pension fund? My mother’s — my father’s —\nHe sits down on the stool, very suddenly.\n@moritz: It was Mr. Viktor. He came to the van at Tallow. He said it was a kindness. And after the alarm he came back and said that if it ever came out that I’d moved a passenger and changed Company plates without written orders, they’d call me her accomplice and stop my pension. He was so kind about it.' },
            { say: '@moritz: I can’t. He was kind to me. He said I’d lose my pension if any of it came out. Please don’t ask me.' }
          ]
        }
      },
      shows: { tea_chit: { say: '@moritz: Ten to twelve, from D7. That was her. She was safe in there.' }, '*': { say: '@moritz: I don’t know, inspector.' } },
      bye: { say: '@moritz: Inspector.' }
    },

    greta: {
      name: 'Greta', title: 'the sleeping-car attendant', suspect: true, nouns: 'greta, attendant, sleeping car attendant', here: 'with her pencil stub',
      desc: 'The attendant for cars C and D: a small, gray-haired woman in a dark dress, a white apron and a little white cap, with reading glasses on a cord and a pencil sharpened down to a stub.',
      loc: [FIN, { room: 'pantry' }],
      greet: [
        { if: 'confessed', say: '@greta: I should have said about the bell. I should have said straight away.' },
        { say: '@greta: Yes, inspector? Mind the kettle.' }
      ],
      topics: {
        cars: { label: 'Your cars', nouns: 'cars, car c, car d, slip coach, beds, quiet coach', say: '@greta: C and D. D’s the slip coach — the quiet coach tonight, nobody in it. I made up every bed all the same, even in D. A train should go out looking its best, on its last night especially.' },
        ilse: { label: 'The lady in C7', if: 'ch<=2', nouns: 'ilse, lady, c7', say: '@greta: A nice quiet girl. I showed her in at Corvane: tea at six, she said, with lemon. Kept that satchel on her knee like it was a cat.' },
        bell: {
          label: 'Did anyone ring after eleven?', if: 'ch>=3 !finale', nouns: 'bell, rang, ring, indicator, flag, d7',
          rules: [
            { if: 'caught:greta_bell|saw_d7flag', do: 'clue:greta_tea give:tea_chit', say: '@greta: …One bell. Ten to twelve. The flag dropped for D7 — the quiet coach — and I thought, nobody’s in D. But you go; you always go. And the door said C7. I knocked, and a young woman’s voice said, sleepy, “Tea at six, please, with lemon.” I thought I’d counted the cars wrong in the dark.\n@greta: I’m sixty-three. They’d say I was too old for nights. So I wrote her chit and pegged it where the bell said, on D7, and pushed the flag back up, and said nothing. Here.\nShe takes the chit off the peg and gives it to you.' },
            { lie: 'greta_bell', tell: 'Greta’s eyes go — just for a moment — to the brass indicator on the wall, to one little flag on its bottom row.', say: '@greta: Not a soul. It was a quiet night, until it wasn’t.' }
          ]
        },
        tea: { label: 'The tea tray', if: 'ch>=3', nouns: 'tea, tray, chits, pegs', say: '@greta: Every morning for thirty years, a tray of chits and a kettle. You’d think I could get it right on the last one.' },
        casimir: { label: 'Casimir’s night', if: 'clue:casimir_alibi', nouns: 'casimir, cocoa, kitchen', say: '@greta: Cocoa at one, yes, to the kitchen. He was up to his elbows in the last dinner’s plates and crying into them a bit. I didn’t say anything. You don’t.' }
      },
      shows: { tea_chit: { say: '@greta: My writing. My mistake.' }, '*': { say: '@greta: Not mine, dear.' } },
      bye: { say: '@greta: Mind the kettle.' }
    },

    ruth: {
      name: 'Ruth', title: 'a passenger', nouns: 'ruth, old lady, passenger, lady with the feather', here: 'facing forward',
      desc: 'A small upright woman of eighty in a plum-colored traveling coat, a hat with one gray feather, a fur collar, pearls, and a notebook in which she has written down every train she has ever ridden.',
      loc: [FIN, { if: 'ch=0', room: 'lounge' }, { if: 'ch=1', room: 'dining' }, { if: 'ch=2 !departed_tallow', room: 'tallow_platform' }, { room: 'lounge' }],
      greet: [
        { if: 'confessed', say: '@ruth: Forty years I’ve ridden this train, and I’ve never been prouder of her.' },
        { if: 'ch<=1', say: '@ruth: Ah, the new inspectors. Sit, sit. I’ve ridden the Aurelia on the last Friday of every month for forty years, and I have never once been inspected. I’m rather looking forward to it.' },
        { say: '@ruth: Inspectors.' }
      ],
      topics: {
        rides: { label: 'Forty years of last Fridays', nouns: 'forty years, last friday, rides, riding, why', rules: [{ if: 'ruth_coin', say: '@ruth: You know why now. Every last Friday, so we’d always come back.' }, { say: '@ruth: Every last Friday of the month, Corvane to Seaholm and back again on Saturday. Why? Oh — that’s a long story, and it ends at a piano. Ask me again when somebody plays the Aurelia Waltz.' }] },
        waltz: { label: 'The Aurelia Waltz', if: 'ch>=1', nouns: 'waltz, aurelia waltz, tune, song, piano, music', say: '@ruth: There used to be a pianist in this car, forty years ago, who played it every night after the pudding. It goes like a train taking a curve: up, and round, and down again. If one of you could play it on that old piano before the end, I would be very much obliged.\nShe hums it, softly, tapping the time on the table.' },
        count: { label: 'Counting carriages', nouns: 'count, counting, carriages, notebook, eleven, twelve', rules: [{ if: 'ch>=2', do: 'clue:ruth_twelve', say: '@ruth: I count them at every stop and write it down; I always have. Eleven out of Corvane, with the slip coach. Twelve at Tallow, with that saloon on the front.\nShe shows you the notebook: Corvane 11. Tallow 12. A tidy hand.' }, { say: '@ruth: Eleven out of Corvane, with the slip coach on the tail. I count them at every stop and write it down. I always have.' }] },
        tallow: { label: 'Tallow, last night', if: 'ch>=3', nouns: 'tallow, last aboard, platform, director', do: 'clue:last_aboard', say: '@ruth: I was at my window when we left Tallow. The director was the very last aboard. He came hurrying up the platform from the back end of the train — from the slip coach end — as the wheels were already turning, with something small and shiny in his hand. A screwdriver, I’d have said. But my eyes are eighty.' },
        emmerich: { label: 'Ilse’s father', if: 'ch>=1', nouns: 'emmerich, father, ilses father, kestrel, engine, papa', rules: [{ if: 'clue:ilse_copy', do: 'clue:keyword', say: '@ruth: Emmerich? A lovely man. He drove the KESTREL before the Aurelia, the old Number Nine, green with a brass bird on her dome. He used to let his little girl ring the bell at Gull Halt. If she’s left you a riddle about Papa’s engine, my dears, the answer is Kestrel.' }, { say: '@ruth: Emmerich? A lovely man. He drove the Kestrel before the Aurelia — the old Number Nine. He used to let his little girl ring the bell at Gull Halt. I don’t suppose she remembers.' }] }
      },
      shows: {
        old_coin: { do: 'set:ruth_coin', say: 'Ruth takes the coin in her gloved hand, and turns it over, and finds the scratched letters, R + T, and for a moment doesn’t say anything at all.\n@ruth: Tobias put that under the piano forty years ago tonight. He was the signalman at Fellgate. He proposed to me in this car, during the Aurelia Waltz, and then he pushed a coin under the piano with his foot and said, “Now we’ll always have to come back.” He died twenty years ago. I come back every last Friday. I wave at his box at Fellgate. I didn’t know it was still there.' },
        '*': { say: '@ruth: How interesting. I shall write it down.' }
      },
      bye: { say: '@ruth: Off you go. I’ll be counting.' }
    },

    lotte: {
      name: 'Lotte', title: 'a schoolteacher', nouns: 'lotte, schoolteacher, teacher, young woman', here: 'with her paper gull',
      desc: 'A young schoolteacher with her hair pinned up in a knot with a pencil through it, a hand-knitted cardigan under a thin coat, and a paper gull — folded by a child — pinned to her lapel.',
      loc: [FIN, { if: 'ch<=0', room: 'day_coach' }, { if: 'ch=1', room: 'dining' }, { if: 'ch=2 !departed_tallow', room: 'tallow_rooms' }, { if: 'ch=5', room: 'gull_sea' }, { room: 'day_coach' }],
      greet: [
        { if: 'confessed', say: '@lotte: I’ll have a story to tell my class. I’ll leave out the frightening bits. Some of them.' },
        { if: 'ch=5', say: '@lotte: Look at it! Thirty-one years old, and that’s the first time I’ve seen it. It’s bigger than they say.' },
        { say: '@lotte: Hello! Are you really inspectors? My class won’t believe I met real inspectors.' }
      ],
      topics: {
        sea: { label: 'Going to the sea', nouns: 'sea, seaside, going, trip, vacation', say: '@lotte: I’ve never seen it. Can you imagine? I teach Class 3 at Ashby, and every child in it has asked me what the sea is like, and I’ve had to say, “Big.” So they clubbed together for my ticket. Day coach, of course. I don’t mind.' },
        cls: { label: 'Your class', nouns: 'class, children, pupils, class 3, envelope', rules: [{ if: 'held:class_letter|solved:lotte', say: '@lotte: Twenty-two of them. Every one a menace. I miss them already.' }, { do: 'give:class_letter', say: '@lotte: They gave me this envelope “to be opened at the sea,” and then they cut the letters out and jumbled them up so I can’t peek. I’ve tried. Will you have a go? You look like people who solve things.\nShe gives you the envelope.' }] },
        ilse: { label: 'Ilse', if: 'ch>=1 ch<=2', nouns: 'ilse, lady, c7, chestnuts', say: '@lotte: We sat together on the platform at Tallow with a bag of chestnuts. She said she had an appointment at dawn and she’d tell me after. She kept one hand on that satchel the whole time.' },
        tallow: { label: 'Ilse at Tallow', if: 'ch>=3', nouns: 'tallow, last seen, platform, walked', say: '@lotte: When the whistle went, she said goodnight and went back along the platform in the sleet to find her carriage. I watched her go. Further than I’d have thought — right down past the guard’s van lamp, almost to the end of the train. I remember thinking, she’s in the very last one.' },
        jar: { label: 'What the class wants', if: 'solved:lotte !lotte_sea', nouns: 'jar, sea, bring, class, envelope', say: '@lotte: “Bring us the sea.” In a jar, I suppose — they won’t settle for less. If one of you could fill it at Gull Halt, I’d be grateful. I’ll be at the sea wall at dawn; I’m not going to miss my first look.' }
      },
      gives: { sea_jar_full: { do: 'take:sea_jar_full set:lotte_sea', say: 'Lotte holds the jar up to the light, the sea in it going gray and silver.\n@lotte: Oh. Oh, they’ll hold it up to the window and shake it. Thank you.' } },
      shows: { sea_jar_full: { do: 'take:sea_jar_full set:lotte_sea', say: 'Lotte holds the jar up to the light, the sea in it going gray and silver.\n@lotte: Oh. Oh, they’ll hold it up to the window and shake it. Thank you.' }, '*': { say: '@lotte: Ooh. What is it?' } },
      bye: { say: '@lotte: Bye for now!' }
    },

    hugo: {
      name: 'Hugo', title: 'a gentleman from the city', suspect: true, nouns: 'hugo, gentleman, stranger, man in the fedora', here: 'with his collar up',
      desc: 'A smooth man in a camel-colored coat with the collar up, a gray fedora tipped just so, a pencil mustache, a pearl tie pin, and the air of a man who is always about to leave.',
      loc: [FIN, { if: 'ch=2 !saloon_on', room: 'tallow_siding' }, { if: 'saloon_on', room: 'saloon' }],
      greet: [
        { if: 'confessed', say: '@hugo: My report will be short. It will say the box was empty for years, and two inspectors found out why in one night.' },
        { if: 'ch=2 !saloon_on', say: '@hugo: Ah — you’ll be the people coupling me on. Splendid. Do mind the varnish.' },
        { say: '@hugo: Inspectors. Sit. Can I offer you a cigar? No? Very wise.' }
      ],
      topics: {
        who: {
          label: 'Who are you?', nouns: 'who, name, job, business, wine, wines, traveler, insurance',
          rules: [
            { if: 'clue:hugo_papers', say: '@hugo: The underwriters’ man. You know it all now.' },
            { if: 'caught:hugo_who', do: 'clue:hugo_papers give:hugo_card', say: '@hugo: …Very well. I assess special risks for the underwriters who insure that strongbox. Two weeks ago a letter came to us from a clerk at the Corvane counting house, signed with an initial. She believed the box would not hold what the Company had declared — two hundredweight. I couldn’t reach Corvane in time, so I came up the valley to ride with it from Tallow and keep my eyes open. A fine job I made of that.\nHe gives you his card.' },
            { lie: 'hugo_who', tell: 'Hugo’s hand goes to the inside of his coat, where a card case makes a flat square in the cloth — and comes away again, empty.', say: '@hugo: A traveler in fine wines. Seaholm has a thirst.' }
          ]
        },
        saloon: { label: 'Your saloon', nouns: 'saloon, carriage, private', say: '@hugo: Hired by the day from the Tallow works. It has a stove and a desk and nobody knocks. I’m very fond of it.' },
        weight: { label: 'The insured weight', if: 'clue:hugo_papers', nouns: 'weight, insured, two hundredweight, declared, policy', say: '@hugo: Two hundredweight declared, sealed at the counting house. If you’ve found a weigh ticket that says thirty-four pounds — well. Then it wasn’t robbed tonight, inspector. It was robbed slowly, and a long time ago.' }
      },
      shows: { weigh_ticket: { say: '@hugo: Thirty-four pounds. My word. Two hundredweight of nothing.' }, '*': { say: '@hugo: Fascinating.' } },
      bye: { say: '@hugo: Do knock again.' }
    }
  };

  // ================================================================ CHAPTER OPENINGS
  S.chapters[1].intro = 'Both gangway doors swing open on a long breath of warm air, and the Aurelia is one train again. Somewhere ahead, Casimir strikes his little brass gong: dinner is served. Outside the windows the last light goes off the mountains, and the line begins to climb.';
  S.chapters[2].intro = 'Eleven o’clock. The Aurelia comes down into Tallow Junction in a long sigh of brakes and sleet, and stops under the round platform clock. Thirty-five minutes, says the timetable: water, a private saloon to couple on behind the tender, and then the mountain and the Long Tunnel at midnight. Doors bang all down the train as people climb out for air.';
  S.chapters[3].intro = 'A knock — hard, then harder. A voice at your door, the director’s, gray with worry: “Inspector? Please come. It’s the lady in C7.”\n\nThe train is standing still. Outside, sleet, and a single lamp on a nameboard: FELLGATE. The line ahead is blocked until five, the signalman’s note says. The director is waiting in the mail van, by the strongbox.';
  S.chapters[4].intro = 'Three o’clock in the morning, and the Aurelia is still held at Fellgate. The director has said it twice now, to anyone who will listen: she went out of the window in the Long Tunnel, where the train crawls, with the money. Most people believe him. But a brand-new plate does not belong on a forty-year-old door. Somebody changed something on this train tonight.';
  S.chapters[5].intro = 'At five the signal drops with a clank, and the Aurelia runs down out of the mountains into a sky going from black to gray. At twenty to six she stops for water at Gull Halt, the last halt before the sea. Gulls on the water column. Salt in the air. And in the station road, steam rising from its hood, a little green truck from Marrow Halt.';
  S.chapters[6].intro = '';

  // ================================================================ NOTES (things one inspector knows)
  // Character cards on the case board: only what you'd know from meeting them.
  var ABOUT = {
    viktor: { age: 'sixty', role: 'Director of the Aurelia Line Company; his father built the line' },
    ilse: { age: 'about 25', role: 'Passenger in sleeping car C, compartment 7' },
    arvid: { age: 'about 60', role: 'Driver of the Aurelia’s engine, forty-one years on the footplate' },
    anton: { age: 'about 22', role: 'Fireman on the Aurelia’s engine' },
    linnea: { age: 'thirty', role: 'The director’s private secretary' },
    casimir: { age: 'about 40', role: 'Steward of the dining car' },
    moritz: { age: 'about 23', role: 'Guard of the Aurelia, and the slip guard tonight' },
    greta: { age: 'about 60', role: 'Sleeping-car attendant for cars C and D' },
    ruth: { age: 'eighty', role: 'Passenger; has ridden the Aurelia on the last Friday of every month for forty years' },
    lotte: { age: 'about 30', role: 'A schoolteacher, with a paper gull from her class on her lapel' },
    hugo: { age: 'about 45', role: 'A gentleman from the city, with a private saloon' }
  };
  Object.keys(ABOUT).forEach(function (id) { if (S.npcs[id]) S.npcs[id].about = ABOUT[id]; });

  S.notes = {
    code_book: { title: 'The Fellgate code book', text: 'Company telegraph code, page 9. WAKE: “Search the slip coach at once. A passenger is aboard, asleep. Bring her by road to Gull Halt by dawn.” In Morse — W: dot dash dash. A: dot dash. K: dash dot dash. E: dot.' }
  };

  // ================================================================ PUZZLES
  var DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  var PIANO = [{ id: 'c', label: 'C', note: 'C5' }, { id: 'd', label: 'D', note: 'D5' }, { id: 'e', label: 'E', note: 'E5' }, { id: 'f', label: 'F', note: 'F5' }, { id: 'g', label: 'G', note: 'G5' }, { id: 'a', label: 'A', note: 'A5' }];
  var KEYPADS = [{ id: 'dot', label: 'Dot', mark: '·', note: 'E5', dur: 0.15 }, { id: 'dash', label: 'Dash', mark: '—', note: 'E5', dur: 0.45 }, { id: 'gap', label: 'Letter gap', mark: '/', sep: true, sfx: 'tick' }];
  var WEIGH_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="6" y="6" width="288" height="188" rx="8" fill="#f6e3b8" fill-opacity=".55"/>' +
    '<rect x="16" y="16" width="268" height="168" rx="4" stroke-opacity=".5"/>' +
    '<text x="150" y="44" text-anchor="middle" font-size="17" font-weight="700" fill="currentColor" stroke="none" font-family="serif">CORVANE GOODS SCALES</text>' +
    '<path d="M40 56H260" stroke-opacity=".5"/>' +
    '<text x="40" y="82" font-size="12" fill="currentColor" stroke="none" font-family="sans-serif">ITEM: STRONGBOX, IRON, SEALED</text>' +
    '<text x="40" y="100" font-size="12" fill="currentColor" stroke="none" font-family="sans-serif">FOR: AURELIA LINE CO. — DUSK SLEEPER</text>' +
    '<text x="40" y="146" font-size="15" font-weight="700" fill="currentColor" stroke="none" font-family="sans-serif">WEIGHT:</text>' +
    '<text x="128" y="150" font-size="30" font-weight="700" fill="currentColor" stroke="none" font-family="serif">34 lb</text>' +
    '<circle cx="246" cy="138" r="26" stroke="#c0392b" stroke-opacity=".7"/><text x="246" y="142" text-anchor="middle" font-size="10" fill="#c0392b" stroke="none" font-family="sans-serif">WEIGHED</text>' +
    '<path d="M40 170c8-6 14 6 22 0s14 6 22 0" stroke-opacity=".6"/>' +
    '</svg>';

  S.puzzles = {
    // the half newspaper behind the corridor seats: begun in pencil, given up at nine across
    crossword: {
      title: 'Nine across',
      spec: {
        kind: 'crossword', title: 'Nine across', doneText: 'Finished', hand: 'pencil',
        prompt: 'Begun in a confident pencil, and given up at nine across. Tap a square or a clue, and type.',
        rows: [
          'FIR#TRAIL',
          '##U#A#I#A',
          'WAG#BASIN',
          'H#####L#T',
          'I#GUIDE#E',
          'S#U#####R',
          'TRAIN#TIN',
          'L#R#O#E##',
          'ELDER#ARK'
        ],
        given: [
          'FIR#TRAIL',
          '##.#.#.#.',
          'WAG#BASIN',
          '.#####.#.',
          '.#GUIDE#.',
          '.#.#####.',
          '.....#...',
          '.#.#.#.##',
          '.....#...'
        ],
        clues: {
          '1a': 'Evergreen on the mountainside',
          '3a': 'Mountain path',
          '6a': 'What a pleased dog’s tail does',
          '7a': 'Washstand bowl in a sleeping car',
          '8a': 'One who shows the way',
          '9a': 'It goes on at night and stops at dawn',
          '11a': 'Can',
          '12a': 'The older of two',
          '13a': 'Noah’s boat',
          '2d': 'Traveling blanket',
          '3d': 'The bill, at the end of dinner',
          '4d': 'The corridor down the middle of a car',
          '5d': 'Light swung along the platform',
          '6d': 'Blown before the train moves off',
          '8d': 'He waves the flag at the back of the train',
          '10d': 'Neither here ___ there',
          '11d': 'Served in the dining car at four'
        }
      },
      hints: ['Leave nine across for now. Six down and eight down are both things on a railway platform.', 'Six down is WHISTLE and eight down is GUARD: nine across is T?A??, something that goes on all night and stops at dawn.', 'Nine across is TRAIN. Then NOR, TIN, TEA, ELDER, ARK, RUG, TAB, AISLE and LANTERN.'],
      solve: { say: 'TRAIN. Of course it was. You fill in the rest under the confident pencil, and fold the half newspaper back the way you found it.' }
    },
    stowage: {
      title: 'The baggage van',
      spec: {
        kind: 'order', title: 'Stacking by stops', prompt: 'Restack the baggage so the first to come off is nearest the gangway door. Top of the list: nearest the door.',
        items: [{ id: 'gull', label: 'GULL HALT', sub: 'a sack of mail and a bicycle' }, { id: 'tallow', label: 'TALLOW JN', sub: 'two steamer trunks' }, { id: 'seaholm', label: 'SEAHOLM', sub: 'everything else' }, { id: 'ashby', label: 'ASHBY ROAD', sub: 'a hamper of eggs' }, { id: 'fellgate', label: 'FELLGATE', sub: 'a crate of lamp glass' }],
        answer: ['ashby', 'tallow', 'fellgate', 'gull', 'seaholm'], score: false
      },
      hints: ['The order of stops is in the timetable — in the rear half of the orders, which your partner has.', 'Ask your partner to read you the timetable. First stop nearest the door.', 'Ashby Road, Tallow Junction, Fellgate, Gull Halt, Seaholm.'],
      solve: { say: 'You heave and stack until your arms ache: Ashby Road by the door, Seaholm at the back. The gangway door to Sleeping Car A comes clear at last.', do: 'sfx:slide' }
    },
    nightlock: {
      title: 'The night lock',
      spec: { kind: 'dials', title: 'The night lock', prompt: 'Four number wheels on a brass padlock. The orders say: set to the engine’s number.', wheels: [DIGITS, DIGITS, DIGITS, DIGITS], answer: ['3', '1', '0', '5'] },
      hints: ['The engine’s number is on a brass plate on the cab side — at the other end of the train.', 'Ask your partner on the footplate to read you the number plate.', '3, 1, 0, 5.'],
      solve: { say: 'The wheels line up — 3105 — and the padlock drops open on its hasp. The gangway into the lounge car is clear.', do: 'sfx:unlock' }
    },
    seating: {
      title: 'The place cards',
      spec: {
        kind: 'grid', title: 'The first sitting', prompt: 'Casimir’s booking card: four guests, four tables, four wishes. Put every card in its place.',
        cats: [{ name: 'Guest', items: ['Ruth', 'Lotte', 'Linnea', 'Ilse'] }, { name: 'Table', items: ['1', '2', '3', '4'] }, { name: 'Wish', items: ['Forward', 'Piano', 'Pantry', 'Director'] }],
        answer: [['Ruth', '1', 'Forward'], ['Lotte', '2', 'Piano'], ['Linnea', '3', 'Pantry'], ['Ilse', '4', 'Director']],
        clues: ['Table 1 is the only table that faces forward.', 'Ruth has ridden facing forward for forty years and isn’t about to stop.', 'The piano stands beside table 2.', 'Lotte plays a little, and asked to sit by the piano.', 'Linnea must be by the pantry door, where the message tube is, in case the director needs her.', 'The director dines at table 4 — and asked particularly that the lady in C7 join him.', 'The lady in C7 is Ilse.']
      },
      hints: ['Start with the wishes that name a table: facing forward is table 1, the piano is by table 2, the director’s table is 4.', 'Ruth wants to face forward; Lotte wants the piano; the lady in C7 is Ilse, and the director asked for her.', 'Ruth 1, Lotte 2, Linnea 3, Ilse 4.'],
      solve: { do: 'clue:seating', say: '@casimir: Perfect! Ruth facing forward, the schoolteacher by the piano, Linnea by her tube — and the director with the young lady from C7, as he asked. He was very particular about that. Supper for two, served late, through the Tallow stop.' }
    },
    lamps: {
      title: 'The table lamps',
      spec: { kind: 'toggles', title: 'Six table lamps', prompt: 'Light all six. The old wiring is touchy: switching a lamp flips the lamps on either side of it too.', n: 6, start: [0, 1, 0, 0, 1, 0], goal: [1, 1, 1, 1, 1, 1], links: [[0, 1], [0, 1, 2], [1, 2, 3], [2, 3, 4], [3, 4, 5], [4, 5]], layout: 'row' },
      hints: ['Each switch flips its own lamp and its neighbors. Order doesn’t matter — only which switches you press.', 'You won’t need either end switch.', 'Press switches 2, 3, 4 and 5.'],
      solve: { say: 'One by one, all six green shades glow.\n@casimir: All six! On the last night! You know, I think that’s the first time since the war.' }
    },
    waltz: {
      title: 'The Aurelia Waltz',
      spec: { kind: 'sequence', title: 'The Aurelia Waltz', prompt: 'Ruth hums it: “like a train taking a curve — up, and round, and down again.” Play it on the old piano.', pads: PIANO, answer: ['c', 'e', 'g', 'e', 'f', 'd', 'c'], demo: true, staff: true, tempo: 0.55 },
      hints: ['Ruth hums it and taps the time: tap Listen (or Show me, with the sound off) and the keys light up in order. The staff shows every note, with its name underneath.', 'It climbs from the lowest key to G, comes round, and settles home on C.', 'C, E, G, E, F, D, C.'],
      solve: { do: 'give:old_coin sfx:coin', say: 'The last low C hums away into the woodwork — and something rattles out from under the piano’s pedal board, rolls in a circle on the carpet, and falls flat at your feet. An old coin, with a hole punched through it.' }
    },
    steam: {
      title: 'The steam heat',
      spec: {
        kind: 'rotate', title: 'Joining the steam heat', prompt: 'Turn the valves and elbows under the saloon floor until the steam from the engine reaches the saloon’s radiators.',
        w: 4, h: 3,
        tiles: [{ t: 'end', r: 1 }, { t: 'corner', r: 2 }, { t: 'straight', r: 1 }, { t: 'corner', r: 2 }, { t: 'tee', r: 0 }, { t: 'corner', r: 0 }, { t: 'corner', r: 2 }, { t: 'straight', r: 0 }, { t: 'corner', r: 3 }, { t: 'straight', r: 1 }, { t: 'corner', r: 0 }, { t: 'end', r: 3 }],
        src: { x: 0, y: 0 }, dst: [{ x: 3, y: 2 }], fixed: [0, 11]
      },
      hints: ['The steam comes in at the top left and must reach the radiator at the bottom right.', 'It snakes: right one, down one, right one, down one, right one.', 'Turn each elbow so it carries the steam on toward the bottom right; ignore the pieces off the path.'],
      solve: { do: 'sfx:water', say: 'The last elbow clicks round, and a long hiss runs under the saloon floor. The fogged windows begin to clear from the bottom up.\n@hugo: Warmth! You are a credit to the Company, inspectors.' }
    },
    weigh: {
      title: 'The torn ticket',
      spec: { kind: 'jigsaw', title: 'Scraps from the stove', prompt: 'Six pieces of a stiff printed ticket, torn up and thrown in a stove nobody lit.', rows: 2, cols: 3, svg: WEIGH_SVG },
      hints: ['Find the corners first, and the big printed name across the top.', 'The large number goes in the bottom row, with the red stamp on the right.', 'Top row: the name of the scales. Bottom row: WEIGHT, the number, the stamp.'],
      solve: { do: 'take:ticket_scraps give:weigh_ticket clue:weigh sfx:paper', say: 'The pieces fit. CORVANE GOODS SCALES. Strongbox, iron, sealed. Weight: 34 lb. The manifest declares two hundredweight — well over two hundred pounds.' }
    },
    copy: {
      title: 'Ilse’s copy',
      spec: { kind: 'cipher', mode: 'keyword', keyword: 'KESTREL', title: 'Ilse’s copy', prompt: 'One line of counting-house cipher. In pencil beneath it: “Key: Papa’s engine.”', answer: 'THE FUND WAS DRAWN TEN YEARS BY THE DIRECTOR', tool: true },
      can: 'clue:keyword',
      hints: ['“Papa’s engine.” Somebody on this train knew Ilse’s father, and what he drove.', 'Ask Ruth, or Arvid, about Ilse’s father. A keyword cipher starts its alphabet with the keyword and then the rest of the letters in order.', 'The keyword is KESTREL. It reads: THE FUND WAS DRAWN TEN YEARS BY THE DIRECTOR.'],
      solve: { do: 'clue:copy_read', say: 'With KESTREL at the head of the alphabet, the line comes clear: THE FUND WAS DRAWN TEN YEARS BY THE DIRECTOR. And the columns below it are the railwaymen’s pension fund, month by month, a sum drawn every month for ten years, every one initialed V.' }
    },
    locker: {
      title: 'The stores locker',
      spec: { kind: 'safe', title: 'The stores locker', prompt: 'A brass dial, Company pattern. R turns it right, L turns it left; enter each number when you reach it.', max: 40, answer: [['R', 7], ['L', 21], ['R', 4]] },
      hints: ['By the Company’s rule, the locker’s numbers are in the other inspector’s half of the orders.', 'Ask your partner to read you point 4 of the front-half orders.', 'Right 7, left 21, right 4.'],
      solve: { do: 'sfx:unlock', say: 'The dial clicks home and the locker door swings open: lamp glasses, wicks, fuses, and a long tray of spare enamel plates in slots, with an inventory card tacked inside the door.' }
    },
    spares: {
      title: 'The spare plates',
      spec: {
        kind: 'pick', title: 'The spare plates', prompt: 'Spares should be clean and new, stenciled SPARE on the back. Which of these have been screwed to a carriage tonight? Pick three.', cols: 3, count: 3, score: false,
        items: [{ id: 'a', label: 'A board', sub: 'clean · SPARE stencil' }, { id: 'd1', label: 'D board', sub: 'gray with smoke · fresh screw scratches' }, { id: 'b', label: 'B board', sub: 'clean · SPARE stencil' }, { id: 'c3', label: 'C3 door plate', sub: 'clean · in its paper' }, { id: 'd7', label: 'D7 door plate', sub: 'smoke-filmed · screws still in it' }, { id: 'e', label: 'E board', sub: 'clean · SPARE stencil' }, { id: 'a5', label: 'A5 door plate', sub: 'clean · in its paper' }, { id: 'd2', label: 'D board', sub: 'gray with smoke · one corner chipped' }, { id: 'b2', label: 'B2 door plate', sub: 'clean · in its paper' }],
        answer: ['d1', 'd7', 'd2']
      },
      hints: ['Forty years of smoke leaves a gray film. A spare has never been out in it.', 'Look for the plates that are dirty, scratched, or still have screws in them.', 'The two smoky D boards and the D7 door plate.'],
      solve: { do: 'clue:spares_box', say: 'Two D boards and a D7 door plate, gray with forty years of smoke, scratched where screwdrivers have been at them tonight, hidden among the clean spares. And the inventory card says what should be here and isn’t: two C boards and a C7 door plate. Someone took spare C plates out of this locker tonight, and put car D’s real plates in their place.' }
    },
    night: {
      title: 'The night, in order',
      spec: {
        kind: 'order', title: 'What happened in the night', prompt: 'Lay out everything you know about the night, in the order it happened.',
        items: [{ id: 'slip', label: 'Coach D is slipped at the Marrow board' }, { id: 'punch', label: 'Ilse’s ticket is punched at the door of the last coach' }, { id: 'swap', label: 'Car C and the slip coach trade letter boards and door plates' }, { id: 'alarm', label: 'The director raises the alarm' }, { id: 'bell', label: 'The bell rings from D7; a young woman behind a door marked C7 orders tea' }, { id: 'chalk', label: 'The Tallow shunter chalks a letter on every buffer beam' }, { id: 'screw', label: 'A screw squeaks in car C’s corridor' }, { id: 'tunnel', label: 'The Long Tunnel' }],
        answer: ['swap', 'chalk', 'punch', 'bell', 'tunnel', 'slip', 'screw', 'alarm']
      },
      can: 'clue:chalk_d clue:punch clue:slip_log clue:greta_tea|clue:tea_tray clue:spare_board|clue:spares_box|clue:moritz_swap',
      hints: ['Every card on your board with a time on it belongs somewhere in this. The chalk on car C’s beam says D — so the plates were already swapped when the shunter chalked at 11.30.', 'Tallow first: the swap, then the chalking, then the ticket at 11.38, then the bell at 11.50. Then midnight, then the Marrow board at 1.31, then what {them} heard after it, then the alarm.', 'Swap, chalk, punch, bell, tunnel, slip, screw, alarm.'],
      solve: { do: 'set:knows_marrow', all: 'Laid out in order, the night tells itself. At Tallow, car C and the slip coach traded names. Ilse walked back along the platform in the sleet, found the carriage that said C and the door that said C7, and went to sleep in the slip coach. At 1.31 the slip coach ran free at the Marrow board — with her in it. Afterwards, somebody put car C’s name back on car C with spare plates.\n\nShe didn’t jump. She’s asleep at Marrow Halt. And Fellgate has a telegraph to Marrow.' }
    },
    telegram: {
      title: 'The telegram to Marrow',
      spec: {
        kind: 'sequence', title: 'The telegraph key', prompt: 'Tap out the code word for Marrow Halt, letter by letter, in dots and dashes (a gap between letters is up to you) — then send it. The code book is downstairs.',
        pads: KEYPADS, answer: ['dot', 'dash', 'dash', 'dot', 'dash', 'dash', 'dot', 'dash', 'dot'], check: 'end', checkLabel: 'Send to Marrow', max: 24,
        tapeHint: 'The tape is blank', emptyText: 'Nothing on the tape yet.', failText: 'The wire hums. Marrow sends back one letter: ? — they didn’t understand.'
      },
      can: 'knows_marrow in:fellgate_box tin:fellgate_locking them.read_code',
      hints: ['One of you reads the code book in the locking room; the other sends from the key upstairs. Call it up the stairs.', 'The code word is WAKE. Its Morse is in the table at the back of the code book.', 'W .--  A .-  K -.-  E .  → dot dash dash, dot dash, dash dot dash, dot.'],
      solve: { do: 'sfx:click', say: 'Dot dash dash. Dot dash. Dash dot dash. Dot. WAKE, down the wire into the mountains. Then nothing, for a long minute, but the wind on the box. Then the sounder begins to clatter.' }
    },
    reply: {
      title: 'Marrow answers',
      specs: [
        { if: 'in:fellgate_locking', spec: { kind: 'word', title: 'Marrow answers', prompt: 'The Morse table is open in front of you; {them} calls the clatter of the sounder down the stair.', glyphs: 'morse', text: 'SAFE ASLEEP IN D7', showKey: true } },
        { spec: { kind: 'word', title: 'Marrow answers', prompt: 'The reply on the paper tape. The Morse table is in the code book downstairs.', glyphs: 'morse', text: 'SAFE ASLEEP IN D7', showKey: false } }
      ],
      can: 'solved:telegram',
      hints: ['Each group of dots and dashes is a letter (or a number). The Morse table is at the back of the code book downstairs.', 'Whoever has the table reads; whoever has the tape calls out the marks.', 'SAFE ASLEEP IN D7.'],
      solve: { do: 'clue:reply bsfx:chime give:reply_tape', all: 'SAFE ASLEEP IN D7. Then, slower, from an old man’s hand on the far key: COMING BY ROAD TO GULL HALT FOR DAWN.\n\nIn the locking room and up in the box, you both hear it at the same moment — the long breath the whole train has been holding since two o’clock, let go.' }
    },
    lotte: {
      title: 'Class 3’s envelope',
      spec: { kind: 'anagram', title: 'To be opened at the sea', prompt: 'Class 3 cut out the letters and jumbled them so their teacher couldn’t peek. Four words.', letters: 'SEABRUSHTINGE', answer: 'BRING US THE SEA' },
      hints: ['It’s an instruction, from children, to a teacher going to the sea.', 'Four words: BRING, US, THE and one more.', 'BRING US THE SEA.'],
      solve: { do: 'give:sea_jar', say: '“BRING US THE SEA.”\n@lotte: Oh, the monsters. Well — I did promise. Here, I brought a jar, just in case. Would one of you fill it for me at Gull Halt? I’d only spill it.\nShe gives you a clean jam jar.' }
    }
  };

  // ================================================================ CLUES (the cork board)
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  S.clues = {
    'person:viktor': person('viktor', 'The Director. Warm, well-liked. His father built the line. Dined with Ilse; his key is kept by Linnea.'),
    'person:linnea': person('linnea', 'The director’s private secretary. Keeps his strongbox key on a ribbon on her wrist.'),
    'person:moritz': person('moritz', 'The guard, and the slip guard. Keeps the guard’s strongbox key. Slips coach D at Marrow.'),
    'person:arvid': person('arvid', 'The driver. Forty-one years. Bitter: “Somebody ought to rob the Company blind.”'),
    'person:anton': person('anton', 'The fireman. Arvid’s pupil. Nobody but him has been in the tender — he says.'),
    'person:casimir': person('casimir', 'The dining-car steward. Tired eyes. Seen talking to a stranger on the Tallow platform.'),
    'person:greta': person('greta', 'Attendant for cars C and D. Sixty-three. Makes every bed, even in the quiet coach.'),
    'person:hugo': person('hugo', 'A smooth stranger. Boarded at Tallow in a private saloon. Keeps his door locked.'),
    'person:ilse': { title: 'Ilse', kind: 'person', npc: 'ilse', text: 'C7. A counting-house clerk; her father drove the Aurelia. Gone: bed unslept, coat and case gone, window down.' },

    count_dusk: { title: 'Eleven at dusk', kind: 'time', icon: 'lamp', text: 'Counted from both ends on the curve out of Corvane: baggage van, A, B, kitchen, dining, mail van, C, day coach, lounge, guard’s van, and the slip coach D. Eleven.' },
    timetable: { title: 'The last timetable', kind: 'time', icon: 'timetable', text: 'Tallow 11.05–11.40. The Long Tunnel, midnight. Marrow Halt 1.30 — slip coach D slipped at the Marrow board. Fellgate 1.55. Gull Halt 5.40. Seaholm 6.25.' },
    seating: { title: 'The director’s table', kind: 'word', npc: 'casimir', text: 'The director asked particularly for the lady in C7 at his table. Supper for two, served late, through the Tallow stop.' },
    ilse_father: { title: 'Ilse’s father', kind: 'word', npc: 'ilse', text: 'He drove the Aurelia twenty-six years and died ten years ago. He paid into the pension fund with every mile.' },
    saloon_on: { title: 'A twelfth carriage', kind: 'thing', icon: 'hook', text: 'At Tallow, a private saloon was coupled on behind the tender. Twelve carriages for the mountain.' },
    ruth_twelve: { title: 'Ruth’s notebook', kind: 'time', npc: 'ruth', text: 'Corvane 11. Tallow 12.' },
    last_aboard: { title: 'Last aboard at Tallow', kind: 'word', npc: 'ruth', text: 'The director came hurrying up the platform from the slip-coach end as the train moved, something small and shiny in his hand. A screwdriver?' },
    smoke_steps: { title: 'After the tunnel', kind: 'time', icon: 'lamp', text: 'Just after midnight, a man’s footsteps came back from the front of the train, past A1, toward the rear — smelling of coal smoke.' },
    screw_squeak: { title: 'After the slip', kind: 'time', icon: 'plate', text: 'Around 1.31, a long sigh through the couplings. Soon after, outside C2: the squeak of a screw being turned. A door closed softly.' },
    c7_empty: { title: 'Compartment seven', kind: 'thing', icon: 'plate', text: 'C7: bed unslept, sheet still folded in Greta’s triangle. No coat, no case. The window pulled all the way down.' },
    ilse_copy: { title: 'Ilse’s copy', kind: 'thing', icon: 'ledgerpage', text: 'Hidden behind the upper berth in C7: a line of cipher (“Key: Papa’s engine”) and ten years of monthly figures, each initialed V.' },
    new_plate: { title: 'A new plate on an old door', kind: 'thing', icon: 'plate', text: 'C7’s door plate is new: no smoke film, new steel screws, fresh scratches. Its neighbors are forty years old.' },
    box_open: { title: 'The strongbox, opened', kind: 'thing', icon: 'strongbox', text: 'Nearly empty: one thin bundle in a bank band stamped CORVANE COUNTING HOUSE — 8th, and some coins.' },
    dust: { title: 'Dust in the box', kind: 'thing', icon: 'strongbox', text: 'An even film of coal dust over the bottom. No clean oblongs where bundles were lifted out tonight — only the one small patch under the last bundle.' },
    seal_date: { title: 'The seals', kind: 'time', icon: 'seal', text: 'SEALED AT THE COUNTING HOUSE — 8th. The box went aboard on the 29th.' },
    manifest: { title: 'The manifest', kind: 'thing', icon: 'timetable', text: '“1 strongbox, iron, sealed — the Company’s last accounts and the Railwaymen’s Pension Fund — declared weight 2 hundredweight.” In the director’s hand.' },
    weigh: { title: 'The weigh ticket', kind: 'thing', icon: 'ticket', text: 'Corvane goods scales: the strongbox weighed 34 lb. Torn up and thrown in the baggage van’s cold stove.' },
    box_light: { title: 'Light as a hatbox', kind: 'word', npc: 'moritz', text: 'Moritz and the Corvane porter carried the strongbox aboard. “Light as a hatbox.”' },
    linnea_wire: { title: 'Linnea at Tallow', kind: 'word', npc: 'linnea', text: 'She left the train to wire her acceptance of a job with the line’s buyers. The key stayed on her wrist.' },
    casimir_alibi: { title: 'Casimir’s debts', kind: 'word', npc: 'casimir', text: 'He owes a man in Corvane; he sold the silver coffee pot. In his kitchen from Tallow to the alarm; Greta brought cocoa at one.' },
    hugo_papers: { title: 'The underwriters’ man', kind: 'thing', icon: 'card', text: 'Hugo insures the strongbox: 2 cwt declared. A clerk at the counting house, “I.”, warned that the box would not hold what the Company said.' },
    arvid_whistle: { title: 'Arvid’s locker', kind: 'word', npc: 'arvid', text: 'The Aurelia’s old three-note chime whistle, swapped for a spare at Tallow so it won’t be sold for scrap.' },
    anton_ship: { title: 'Anton’s ticket', kind: 'word', npc: 'anton', text: 'A ship at noon, to fire engines across the water. He hasn’t told Arvid.' },
    tea_tray: { title: 'The tea tray', kind: 'thing', icon: 'chit', text: 'Greta’s chit for C7 — “tea at six, lemon” — is pegged on the D row, at D7.' },
    greta_tea: { title: 'A bell at 11.50', kind: 'time', npc: 'greta', text: 'The flag dropped for D7. The door said C7. A sleepy young woman ordered tea at six, with lemon.' },
    chalk_d: { title: 'Chalk on the buffer beam', kind: 'thing', icon: 'plate', text: 'The Tallow shunter chalked each car’s letter from its board at 11.30. On car C’s buffer beam: D.' },
    spare_board: { title: 'A spare board on car C', kind: 'thing', icon: 'plate', text: 'Car C’s letter board is stenciled SPARE — AURELIA STORES on the back, hung on fresh holes beside the old ones.' },
    spares_box: { title: 'The stores locker', kind: 'thing', icon: 'plate', text: 'Hidden among the spares: two smoky D boards and the D7 door plate. Missing: two spare C boards and a C7 plate.' },
    slip_log: { title: 'The slip log', kind: 'time', icon: 'lever', text: '“1.31 a.m. — slipped coach D at the Marrow board.” Then words scratched out hard: “1 pass.” … “C7”.' },
    punch: { title: 'The last coach', kind: 'time', icon: 'punch', text: '“11.38 — the young lady, C7, ticket 0263, punched at the rear door of the LAST COACH.” The last coach was the slip coach.' },
    count_now: { title: 'Eleven at Fellgate', kind: 'time', icon: 'lamp', text: 'Counted by lamp from both ends of the curve: the saloon, the baggage van, A, B, kitchen, dining, mail van, C, day coach, lounge, guard’s van. Eleven — and no slip coach.' },
    one_gone: { title: 'One carriage gone', kind: 'thing', icon: 'lamp', text: 'Eleven at dusk, twelve at Tallow, eleven now. Everyone says “still eleven” — but the saloon came on, so one carriage has gone: the slip coach, slipped at Marrow.' },
    moritz_swap: { title: 'What Moritz did', kind: 'word', npc: 'moritz', text: 'At Tallow he swapped car C’s and the slip coach’s boards and door-7 plates and carried Ilse’s case across. Told she wanted the quiet coach and was for Marrow. Slipped her at 1.31, then scratched it out.' },
    reply: { title: 'Marrow answers', kind: 'word', icon: 'telegram', text: 'SAFE ASLEEP IN D7. COMING BY ROAD TO GULL HALT FOR DAWN.' },
    keyword: { title: 'Papa’s engine', kind: 'word', icon: 'ledgerpage', text: 'Ilse’s father drove the KESTREL, the old Number Nine, before the Aurelia.' },
    copy_read: { title: 'What the copy says', kind: 'thing', icon: 'ledgerpage', text: 'THE FUND WAS DRAWN TEN YEARS BY THE DIRECTOR. The railwaymen’s pension fund, drawn every month for ten years, initialed V.' },
    tunnel_ride: { title: 'Through the Long Tunnel', kind: 'word', npc: 'arvid', text: 'The director rode the footplate through the tunnel and stood by the coal door the whole nine minutes, then went back through the tender.' },
    coat_dust: { title: 'The director’s coat', kind: 'thing', icon: 'seal', text: 'Coal dust ground into the right sleeve and the hem of the director’s gray overcoat.' },
    money: { title: 'In the coal', kind: 'thing', icon: 'moneybag', text: 'A canvas cash bag dug out of the tender coal: three bundles, bank bands stamped the 8th — the same as the last bundle in the box.' },
    linnea_letter: { title: 'The day book', kind: 'word', npc: 'linnea', text: 'The director sealed the strongbox himself, alone, on the 8th. And he opened and read Ilse’s letter to the auditors before it was sent on.' },
    ilse_story: { title: 'Ilse’s night', kind: 'word', npc: 'ilse', text: 'She never asked to move. After supper with the director she walked back along the Tallow platform, found the car that said C and the door that said C7, with her case inside, and slept.' },
    moritz_who: { title: 'Who asked Moritz', kind: 'word', npc: 'moritz', text: 'The director. And after the alarm, he told Moritz he would lose his pension if he said a word.' },

    lie_viktor_night: { title: 'Viktor’s tell', kind: 'lie', npc: 'viktor', text: 'Said he slept from Tallow to Fellgate — while smoothing a cuff ground with coal dust.' },
    lie_linnea_tallow: { title: 'Linnea’s tell', kind: 'lie', npc: 'linnea', text: 'Said she never left the train at Tallow — and turned the ribbon at her wrist.' },
    lie_moritz_plates: { title: 'Moritz’s tell', kind: 'lie', npc: 'moritz', text: 'Said he never touched the plates — with fresh screwdriver blisters on his thumb.' },
    lie_arvid_locker: { title: 'Arvid’s tell', kind: 'lie', npc: 'arvid', text: 'Said there was only a tea can in his locker — and stood square in front of it.' },
    lie_anton_plans: { title: 'Anton’s tell', kind: 'lie', npc: 'anton', text: 'Said he’s going home to his mother’s — with his hand flat over his breast pocket.' },
    lie_casimir_debts: { title: 'Casimir’s tell', kind: 'lie', npc: 'casimir', text: 'Said he hasn’t gambled in years — rubbing a betting slip through his waistcoat.' },
    lie_greta_bell: { title: 'Greta’s tell', kind: 'lie', npc: 'greta', text: 'Said nobody rang after eleven — and glanced at one flag on the bell indicator.' },
    lie_hugo_who: { title: 'Hugo’s tell', kind: 'lie', npc: 'hugo', text: 'Said he travels in wines — and reached for a card case he didn’t take out.' }
  };

  // ================================================================ TOGETHER (two pairs of hands)
  S.holds = {
    curve: {
      parts: ['front', 'rear'], if: 'moving !counted_dusk', wait: 'You count what you can see, and lose the rest behind the curve. From one end, it’s half a train. (Your colleague should count from the other end at the same time.)',
      all: {
        A: 'The Aurelia leans into the long curve above the Corvane valley, and the whole train swings out in a lit arc behind you. Far down at the tail, a lamp swings — {B}, counting too. You count back with your lamp: baggage van, sleeping cars A and B, kitchen car, dining car, mail van — and on past it, sleeping car C, the day coach, the lounge, the guard’s van with {B}’s lamp in its window, and last, dark, the slip coach. Not counting the tender: eleven.',
        B: 'The Aurelia leans into the long curve above the Corvane valley, and from the guard’s van you can see the whole lit arc of her ahead, to where the engine’s fire paints the steam orange. A lamp swings up there — {A}, counting too. You count forward with your lamp: the lounge, the day coach, sleeping car C, the mail van, the dining car, the kitchen car, sleeping cars B and A, the baggage van — and behind you, the slip coach, and the van you’re standing in. Eleven.'
      },
      do: 'set:counted_dusk clue:count_dusk bsfx:train'
    },
    gangway: {
      parts: ['front', 'rear'], wait: 'The key turns halfway and stops, and stays stopped. The mail van’s doors are made to open together, one from each end. (Your colleague needs to turn the other key at the same time.)',
      all: 'Two keys, two doors, one van between them: both locks give at the same moment with a double clack, and both gangway doors swing open. Across the mail van, past the black strongbox and the sacks, you see each other for the first time — two inspectors, one at each end of a sealed van, each holding a key.',
      do: 'set:mail_open take:key_front take:key_rear bsfx:unlock'
    },
    coupling: {
      parts: ['hook', 'lamp'], if: 'at_tallow !saloon_on', wait: 'You hold your place and wait. A coupling needs two people: one in the gap with the hook, one at the water column showing Arvid the lamp.',
      all: 'A white lamp swung slowly side to side by the water column — ease back — and the Aurelia’s tender comes back a foot, then an inch, toward the saloon’s buffers, with a pair of hands in the gap guiding the hook. Red lamp: stop. The buffers kiss. The hook drops over the drawbar with a clank you feel in your teeth. Arvid leans out and lifts a hand.\n\nThe saloon is on. Twelve carriages for the mountain. Under its floor, the steam-heating pipes still need joining.',
      do: 'set:saloon_on clue:saloon_on bsfx:gate'
    },
    sleep: {
      parts: ['front', 'rear'], if: 'departed_tallow !slept', wait: 'You lie down, but you can’t settle while {them} is still up and about. (You both need to be in your own berths.)',
      all: {
        A: 'You lie in A1 and listen to the Aurelia climb. At midnight the Long Tunnel swallows the train: nine minutes of roaring dark, the lamp in your compartment shivering, the air tasting of smoke. When the roar breaks open into night again, footsteps come back along the corridor from the front of the train — unhurried, a man’s — and pass your door going toward the rear, bringing a smell of coal smoke with them. You sleep.',
        B: 'You lie in C2 and listen to the sleet. You sleep through the tunnel, mostly. Some time later — half past one, by the luminous watch you squint at — there’s a long sigh through the couplings and a small lurch, as if the train had set something down, very gently. A little after that, very near, in the corridor outside your door: the tiny, patient squeak of a screw being turned. Then a door closing softly. You sleep.'
      },
      do: 'set:slept set:slipped clr:moving set:at_fellgate clue:smoke_steps clue:screw_squeak clue:person:ilse ch:3'
    },
    berth: {
      parts: ['lift', 'reach'], actor: 'reach', if: 'ch>=3 !copy_found', wait: 'The upper berth is heavy on its spring. (One of you holds it up while the other reaches in behind it.)',
      all: 'One of you lifts the upper berth against its spring and holds it there, arms shaking; the other reaches into the dark gap behind its hinge — and finds paper. A sheet folded in four, pushed in where nobody would ever look unless they were told to. Ilse’s father’s rule: never keep both copies in the same place.',
      do: 'set:copy_found give:ilse_copy clue:ilse_copy sfx:paper'
    },
    strongbox: {
      parts: ['director', 'guard'], if: 'ch>=3 !box_opened', wait: 'The key turns a quarter and stops. The keyholes are a long arm’s span apart — the box was built so one person couldn’t open it alone.',
      all: 'Two keys, a long arm’s span apart, turned together. The bolts draw back with a deep iron sound, the seals crack, and the lid comes up.\n\nThe strongbox is nearly empty. One thin bundle of notes in a bank band. A scatter of coins. Coal dust.\n@viktor: Oh, God. Oh, the poor men. She’s taken it. She went out of that window in the Long Tunnel with every penny the men had.\nBehind him, the people crowding the gangway take it up in whispers — the tunnel, the window, the clerk from the counting house — until by the end of the corridor it’s a fact.',
      do: 'set:box_opened clue:box_open take:box_key_d take:box_key_g bsfx:unlock'
    },
    tally: {
      parts: ['front', 'rear'], if: 'at_fellgate !clue:count_now', wait: 'You swing your lamp, and the sleet swallows it. Halfway down the curve the train blurs into lit windows. (One of you at each end of the curve, lamps up, at the same time.)',
      all: {
        A: 'You swing your lamp at the curve by the engine; far down the inside of the curve, {B}’s lamp swings back. Lamp to lamp, through the sleet, you count together: the saloon behind the tender, the baggage van, A, B, the kitchen, the dining car, the mail van, C, the day coach, the lounge, and the guard’s van, where {B}’s lamp stands. Then nothing but rails. Eleven.',
        B: 'You swing your lamp at the platform end; far up the curve by the engine, {A}’s lamp swings back. Lamp to lamp, through the sleet, you count together: the guard’s van beside you, the lounge, the day coach, C, the mail van, the dining car, the kitchen, B, A, the baggage van, and the saloon behind the tender. Behind the guard’s van: nothing but rails. Eleven.'
      },
      do: 'clue:count_now bsfx:train'
    },
    board: {
      parts: ['hold', 'turn'], actor: 'turn', if: 'at_fellgate !clue:spare_board', wait: 'The board would fall the moment the last screw came out. (One of you holds it while the other turns the screws.)',
      all: 'One of you holds the enamel board flat while the other works the loose screws out — they come easily, done up in a hurry — and the board comes away into waiting hands. On its back, stenciled in white: SPARE — AURELIA STORES. And on the paintwork behind it, the old screw holes, an inch off, where car C’s own board hung for forty years.',
      do: 'clue:spare_board sfx:click'
    },
    tender: {
      parts: ['shovel', 'lamp'], actor: 'shovel', if: 'ch>=3 !clue:money', wait: 'In the coal space it’s black as the inside of a boot. (One of you digs; the other holds a lamp up over the coal.)',
      all: 'One of you holds a lamp high over the coal; the other digs where the coal door opens, where a man standing in the doorway in the tunnel could reach. Six shovelfuls down, the blade scrapes canvas. A Company cash bag, black with coal, tied at the neck.',
      do: 'give:money_bag clue:money sfx:pickup'
    },
    whistle: {
      parts: ['seat', 'turn'], if: 'arvid_whistle !whistle_back', wait: 'The old chime won’t seat true without a second pair of hands. (One holds it, one turns the union.)',
      all: 'One of you holds the old three-note chime square on its valve while the other turns the union with Arvid’s wrench, a quarter turn at a time, until it’s tight. Arvid reaches up and touches the whistle cord, and doesn’t pull it — not yet.\n@arvid: Seaholm. She’ll sing at Seaholm.',
      do: 'set:whistle_back sfx:click'
    }
  };

  // Lamp signals: the same lamp means different things in different places.
  S.scripts = {
    lamp: [
      { if: 'in:tallow_water at_tallow !saloon_on ' + LAMP, do: 'hold:coupling:lamp', say: 'You stand by the water column where Arvid can see you, and turn your lamp to white, ready to signal.' },
      { if: 'in:fellgate_front at_fellgate !clue:count_now ' + LAMP, do: 'hold:tally:front', say: 'You lift your lamp high and swing it slowly, side to side, down the curve.' },
      { if: 'in:fellgate_end at_fellgate !clue:count_now ' + LAMP, do: 'hold:tally:rear', say: 'You lift your lamp high and swing it slowly, side to side, up the curve.' },
      { if: 'in:tender ch>=3 !clue:money ' + LAMP, do: 'hold:tender:lamp', say: 'You hold your lamp up high over the coal.' },
      { if: LAMP, say: 'You turn your lamp up and swing it. Nobody answers it here.' },
      { say: 'You’d need a lamp.' }
    ]
  };

  // ================================================================ TRIGGERS
  function metCount(St) { var n = 0; ['viktor', 'arvid', 'anton', 'linnea', 'casimir', 'moritz', 'greta', 'ruth', 'lotte'].forEach(function (id) { if (St.flags['met:' + id]) n++; }); return n; }
  S.triggers = [
    { id: 'depart', if: 'ch=0 at_corvane A.aboard B.aboard', do: 'set:moving clr:at_corvane bsfx:train', all: 'A whistle from the front, a whistle from the guard’s van, and the Aurelia pulls out of Corvane for the last time, slowly, past the porters and the gas lamps and a crowd at the platform end that has come to wave her off. In ten minutes she will lean into the long curve above the valley. Your orders say: count.' },
    { id: 'ch1', if: 'ch=0 mail_open counted_dusk', do: 'ch:1' },
    { id: 'tallow', if: function (St) { return St.ch === 1 && !!St.solved.seating && !!St.flags['met:ilse'] && metCount(St) >= 6; }, do: 'ch:2 set:at_tallow clr:moving bsfx:train' },
    { id: 'leave', if: function (St) { return St.ch === 2 && !!St.flags.saloon_on && !!St.solved.steam && !!St.flags['met:hugo'] && aboard(St, 'A') && aboard(St, 'B'); }, do: 'set:departed_tallow clr:at_tallow set:moving bsfx:train', all: 'The platform clock says 11.40. A whistle, and the Aurelia draws out of Tallow into the dark and starts to climb. Somewhere at the back, the director swings aboard at the last moment. Ahead, the Long Tunnel, and midnight.\n\nIt’s late. Your berths are made up — A1 and C2. Sleep while you can.' },
    { id: 'ch4', if: 'ch=3 box_opened clue:c7_empty clue:new_plate clue:ilse_copy', do: 'ch:4' },
    { id: 'gone', if: 'clue:count_dusk clue:saloon_on clue:count_now !clue:one_gone', do: 'clue:one_gone', all: 'Eleven at dusk. Twelve at Tallow, with the saloon. Eleven now. Everyone on this train will tell you nothing has changed — still eleven carriages. But a carriage came on at Tallow, so a carriage has gone since: the slip coach, behind the guard’s van, slipped at Marrow.' },
    { id: 'ch5', if: 'ch=4 solved:reply', do: 'ch:5 clr:at_fellgate set:at_gull set:ilse_back bothgo:dining' },
    { id: 'finale', if: 'finale', all: 'They come down the train in their coats and overalls and tunics, and fill the dining car: Arvid and Anton smelling of coal, Moritz with his cap in his hands, Greta in her apron, Casimir by the urn, Linnea with her pencil, Ruth facing forward, Lotte with her paper gull, Hugo by the door. Viktor last, in his good gray coat. And Ilse, in her green beret, sitting very straight at table four.\n@viktor: Well, inspectors. You rang.\n(Each of you, make your accusation: *accuse*, or use the button above the story. You don’t have to agree.)' }
  ];

  // ================================================================ JOURNAL GOALS
  var FINALE_READY = 'clue:ilse_story clue:money clue:copy_read clue:moritz_who|clue:linnea_letter';
  S.goals = [
    { id: 'g0a', if: 'ch=0', text: 'Board the train.', done: 'me.aboard|moving' },
    { id: 'g0b', if: 'ch=0', text: 'Count the carriages on the curve out of Corvane — one of you at each end.', done: 'counted_dusk' },
    { id: 'g0c', if: 'ch=0 isA', text: 'Restack the baggage van by stops.', done: 'solved:stowage' },
    { id: 'g0d', if: 'ch=0 isB', text: 'Open the night lock on the guard’s van gangway.', done: 'solved:nightlock' },
    { id: 'g0e', if: 'ch=0', text: 'Open the mail van — both gangway doors at once.', done: 'mail_open' },
    { id: 'g1a', if: 'ch=1', text: 'Help Casimir with the place cards.', done: 'solved:seating' },
    { id: 'g1b', if: 'ch=1', text: 'Meet the passengers and crew — at least six of them.', done: function (St) { return metCount(St) >= 6; } },
    { id: 'g1c', if: 'ch=1', text: 'Meet the young woman in C7.', done: 'met:ilse' },
    { id: 'g1d', if: 'ch=1', text: 'Walk the whole train, from the footplate to the slip coach.', done: 'seen:footplate seen:slip_coach' },
    { id: 'g2a', if: 'ch=2', text: 'Couple the private saloon on behind the tender.', done: 'saloon_on' },
    { id: 'g2b', if: 'ch=2', text: 'Join the saloon’s steam heat.', done: 'solved:steam' },
    { id: 'g2c', if: 'ch=2', text: 'Meet the gentleman in the saloon.', done: 'met:hugo' },
    { id: 'g2d', if: 'ch=2', text: 'Be aboard when the Aurelia leaves Tallow.', done: 'departed_tallow' },
    { id: 'g2e', if: 'ch=2 departed_tallow', text: 'Sleep — each of you in your own berth.', done: 'slept' },
    { id: 'g3a', if: 'ch=3', text: 'Open the strongbox — two inspectors, two keys.', done: 'box_opened' },
    { id: 'g3b', if: 'ch=3', text: 'Look at C7.', done: 'clue:c7_empty' },
    { id: 'g3c', if: 'ch=3', text: 'Search C7 properly.', done: 'clue:ilse_copy' },
    { id: 'g3d', if: 'ch=3', text: 'Look closely at the doors of car C.', done: 'clue:new_plate' },
    { id: 'g4a', if: 'ch>=3 ch<=4', text: 'Count the carriages again, from both ends of the curve.', done: 'clue:count_now' },
    { id: 'g4b', if: 'ch=4', text: 'Find out what happened to the plates of car C.', done: 'clue:spare_board|clue:spares_box' },
    { id: 'g4c', if: 'ch=4', text: 'Read the guard’s journal and the slip log.', done: 'clue:punch clue:slip_log' },
    { id: 'g4d', if: 'ch=4', text: 'Find out whether anyone rang after eleven.', done: 'clue:greta_tea|clue:tea_tray' },
    { id: 'g4e', if: 'ch=4', text: 'Put the night in order.', done: 'knows_marrow' },
    { id: 'g4f', if: 'ch=4 knows_marrow', text: 'Wire Marrow Halt from the Fellgate signal box.', done: 'solved:reply' },
    { id: 'g5a', if: 'ch>=3 ch<=5 clue:ilse_copy', text: 'Read Ilse’s copy.', done: 'solved:copy' },
    { id: 'g5b', if: 'ch=5', text: 'Meet the truck from Marrow.', done: 'clue:ilse_story' },
    { id: 'g5c', if: 'ch>=3 ch<=5', text: 'Find out who went into the tender during the tunnel — and what they left there.', done: 'clue:money' },
    { id: 'g5d', if: 'ch=5', text: 'Find out who asked Moritz to move her — or what Linnea’s day book says.', done: 'clue:moritz_who|clue:linnea_letter' },
    { id: 'g5e', if: 'ch=5', text: 'When you can tell it all: ring the gong in the dining car, together.', done: 'finale' },
    { id: 'g6a', if: 'finale', text: 'Make your accusation in the dining car.', done: 'me.accused' },
    { id: 'g6b', if: 'confessed', text: 'Decide, together, what to do with the proof.', done: 'ended' }
  ];

  // ================================================================ HINTS (first match wins)
  var NIGHT_CAN = 'clue:chalk_d clue:punch clue:slip_log clue:greta_tea|clue:tea_tray clue:spare_board|clue:spares_box|clue:moritz_swap';
  S.hints = [
    // the end
    { id: 'choose', if: 'confessed !ended', tiers: ['There’s no wrong answer. Talk it over in the chat — nothing is signed on the Aurelia unless both inspectors sign the same.'] },
    { id: 'accuse', if: 'finale !confessed', tiers: ['Make your accusation: the button is above the story. (Or *accuse*.) Each of you names who, how and why. You don’t have to agree.', 'Who changed the plates at Tallow, stood at the coal door in the tunnel, and sealed a nearly empty box on the 8th? And what did Ilse’s copy say?', 'Viktor. He switched the plates so her coach was slipped at Marrow — to hide what he’d taken from the pensions.'] },
    { id: 'gong', if: FINALE_READY + ' !finale', tiers: ['You can tell the whole story now. Call the train together.', 'Both of you go to the dining car and ring the gong.'] },
    // chapter 5: dawn at Gull Halt
    { id: 'ilse', if: 'ch=5 !clue:ilse_story', tiers: ['A truck from Marrow Halt is waiting in the station road.', 'Go down to the platform at Gull Halt, south to the station road, and talk to the passenger.'] },
    { id: 'moritzwho', if: 'ch=5 clue:moritz_swap !clue:moritz_who !clue:linnea_letter clue:copy_read|clue:ilse_story', tiers: ['Moritz wouldn’t say who asked him to move her — he’s afraid for his pension. Do you know yet what happened to the pensions?', 'Ask Moritz again who told him to move her, now that you know about the fund.'] },
    { id: 'linnea', if: 'ch=5 !clue:linnea_letter !clue:moritz_who clue:copy_read|clue:ilse_story', tiers: ['Linnea keeps the director’s day book.', 'Show Linnea the ledger page or Ilse’s copy — or ask her when the box was sealed.'] },
    { id: 'copy', if: 'ch=5 clue:ilse_copy !solved:copy', tiers: ['“Key: Papa’s engine.” Who on this train knew Ilse’s father?', 'Ask Ruth or Arvid about Ilse’s father, Emmerich. Then read the copy again.', 'The keyword is KESTREL. It reads: THE FUND WAS DRAWN TEN YEARS BY THE DIRECTOR.'] },
    { id: 'tender', if: 'ch=5 clue:tunnel_ride !clue:money', tiers: ['The director stood at the tender’s coal door all through the Long Tunnel. What could a man leave in a coal space?', 'Search the coal in the tender. You need two: one to dig, one to hold a lamp over it.', 'In the tender, one of you: search coal. The other: hold lamp.'] },
    { id: 'tunnel', if: 'ch=5 !clue:tunnel_ride !clue:money', tiers: ['Someone walked back from the front of the train after the tunnel, smelling of coal smoke.', 'Ask the footplate crew what happened in the Long Tunnel.', 'Ask Arvid (or Anton) about the Long Tunnel.'] },
    // chapter 4: the wrong carriage
    { id: 'reply', if: 'solved:telegram !solved:reply', tiers: ['The sounder is clattering the reply. One of you has the tape upstairs; the other has the Morse table in the locking room.', 'Read the sounder in the box, or the Morse table in the locking room.', 'SAFE ASLEEP IN D7.'] },
    { id: 'telegram', if: 'knows_marrow !solved:telegram', tiers: ['Fellgate box has a telegraph to Marrow Halt. The code book is chained downstairs; the key is upstairs.', 'One of you: read code book, in the locking room. The other: use telegraph key, up in the box.', 'The code word is WAKE: dot dash dash, dot dash, dash dot dash, dot.'] },
    { id: 'night', if: 'ch=4 ' + NIGHT_CAN + ' !knows_marrow', tiers: ['You have the night in pieces. Put it in order.', 'There’s a running sheet in the guard’s van and in the dining car. Examine it.', 'Swap, chalk, punch, bell, tunnel, slip, screw, alarm.'] },
    { id: 'count', if: 'ch=4 !clue:count_now', tiers: ['Everyone says there are still eleven carriages. Are there? And should there be?', 'Fellgate stands on a curve. One of you at each end of it with a lamp.', 'One of you on the curve by the engine, the other at the platform end by the guard’s van: both wave lamp.'] },
    { id: 'chalk', if: 'ch=4 !clue:chalk_d', tiers: ['The Tallow shunter chalked a letter on every buffer beam at half past eleven, from each car’s board.', 'From Fellgate platform, look at the buffer beams between the mail van and car C.'] },
    { id: 'journal', if: 'ch=4 !clue:punch|!clue:slip_log', tiers: ['The guard keeps two books: his journal and the slip log.', 'In the guard’s van: read journal, and read slip log.'] },
    { id: 'greta', if: 'ch=4 !clue:greta_tea !clue:tea_tray', tiers: ['Greta looks after cars C and D. Did anyone ring for her in the night?', 'Look at Greta’s tea tray — or one of you watch Greta while the other asks her whether anyone rang after eleven.', 'In the pantry: examine tea tray. Or: watch Greta, while the other asks Greta about the bell.'] },
    { id: 'plates4', if: 'ch=4 !clue:spare_board !clue:spares_box !clue:moritz_swap', tiers: ['Somebody changed plates on this train. Who — and where did car C’s old ones go?', 'Look at car C’s letter board from Fellgate platform; the stores locker in the guard’s van holds the spares; and Moritz has fresh blisters on his fingers.', 'On Fellgate platform, one of you: hold board. The other: unscrew board.'] },
    { id: 'spares', if: 'ch=4 solved:locker !solved:spares', tiers: ['Go through the spare plates against the inventory card.', 'Open the stores locker again.'] },
    // chapter 3: compartment seven
    { id: 'box', if: 'ch=3 !box_opened', tiers: ['The strongbox takes two keys, a long arm’s span apart.', 'Linnea and Moritz are in the mail van with the keys. Talk to each of them.', 'With the director’s key, one of you: unlock strongbox. With the guard’s key, the other: unlock strongbox.'] },
    { id: 'c7', if: 'ch=3 !clue:c7_empty', tiers: ['C7 is open now.', 'Go into C7, north of car C’s corridor.'] },
    { id: 'plates', if: 'ch=3 !clue:new_plate', tiers: ['Look at the doors of car C, carefully.', 'Examine the door plates in car C’s corridor.'] },
    { id: 'berth', if: 'ch=3 !clue:ilse_copy', tiers: ['Ilse said her father’s rule was never to keep both copies of anything in the same place.', 'In C7, the upper berth folds up against the wall. Behind its hinge there’s a gap.', 'In C7, one of you: lift upper berth. The other: reach behind upper berth.'] },
    // chapter 2: Tallow
    { id: 'sleep', if: 'departed_tallow !slept', tiers: ['It’s late. Your berths are A1 and C2.', 'Each of you, go to your own berth and sleep.'] },
    { id: 'leave', if: 'ch=2 saloon_on solved:steam met:hugo !departed_tallow', tiers: ['Everything’s done. The train leaves when you’re both aboard.', 'Both of you, climb back aboard the train.'] },
    { id: 'coupling', if: 'ch=2 !saloon_on', tiers: ['The saloon on the siding needs coupling behind the tender — by hand and lamp.', 'One of you stands in the gap on the siding with the coupling hook; the other stands by the water column where Arvid can see a lamp.', 'On the siding: hold coupling. At the water column: wave lamp.'] },
    { id: 'steam', if: 'ch=2 !solved:steam', tiers: ['The saloon is coupled, but cold.', 'On the saloon siding, turn steam hoses.'] },
    { id: 'hugo', if: 'ch=2 !met:hugo', tiers: ['The saloon’s owner is aboard now.', 'Knock on the saloon door in the baggage van, and talk to him.'] },
    // chapter 1: dinner
    { id: 'seating', if: 'ch=1 !solved:seating', tiers: ['Casimir needs help with his place cards.', 'Talk to Casimir in the dining car and ask about the place cards.'] },
    { id: 'meet', if: 'ch=1', tiers: ['Dinner is the time to meet everyone — the crew at both ends, the passengers, the young woman from C7.', 'Walk the whole train, from the footplate to the slip coach, and talk to people. Six at least, and the woman in C7.'] },
    // chapter 0: Corvane
    { id: 'curve', if: 'ch=0 moving !counted_dusk', tiers: ['Your orders say: count the carriages on the curve out of Corvane.', 'One of you counts from the footplate, the other from the guard’s van — at the same time.', 'Footplate: count carriages. Guard’s van: count carriages.'] },
    { id: 'gangway', if: 'ch=0 solved:stowage solved:nightlock !mail_open', tiers: ['The mail van has a door at each end, and each of you has one key.', 'One of you at the front gangway door (in the dining car), the other at the rear one (in car C). Both turn your keys.', 'Front: unlock gangway door. Rear: unlock gangway door. At the same time.'] },
    { id: 'stowage', if: 'ch=0 isA !solved:stowage', tiers: ['The baggage needs stacking by stops. You don’t know the stops.', 'Your partner’s orders have the timetable. Ask them to read it to you.'] },
    { id: 'nightlock', if: 'ch=0 isB !solved:nightlock', tiers: ['The night lock is set to the engine’s number.', 'Your partner is on the footplate. Ask them to read you the number plate on the cab side.'] },
    { id: 'stowage2', if: 'ch=0 !solved:stowage', tiers: ['{them} can’t get through the baggage van until it’s stacked by stops — and the stops are in the timetable on the rear orders.', 'Read {them} the timetable from the rear orders: the stops, in order.'] },
    { id: 'nightlock2', if: 'ch=0 !solved:nightlock', tiers: ['{them} is stuck behind the night lock in the guard’s van. It’s set to the engine’s number.', 'Read {them} the number plate on the cab side of the engine.'] },
    { id: 'board0', if: 'ch=0', tiers: ['Read your orders. Then climb aboard the train.', 'Tap the way in, in the picture. (Or *go in*.) The train leaves when you are both aboard.'] }
  ];

  // ================================================================ THE ACCUSATION
  var HOWS = [{ id: 'pushed', label: 'Pushed her from the train in the tunnel' }, { id: 'mailvan', label: 'Hid her in the mail van' }, { id: 'slipped', label: 'Switched the plates so her coach was slipped at Marrow' }, { id: 'fled', label: 'She left by her own choice' }];
  var WHYS = [{ id: 'money', label: 'For the money in the strongbox' }, { id: 'hide', label: 'To hide what had been taken from the pensions' }, { id: 'revenge', label: 'Revenge on her father' }, { id: 'save', label: 'To save the line' }];
  var CONFESSION = 'Viktor stands up. He takes off his good gray coat, folds it over the back of the chair, and looks at the sleeve, at the coal dust in it, for a moment, as if it belonged to somebody else.\n' +
    '@viktor: My father built this line. Every bridge, every cutting, all nine tunnels. When the quarries closed ten years ago, the money stopped, and the line should have stopped with it. I couldn’t let her. So I borrowed — from the men’s fund — to pay the men. Only to the end of the quarter, I told myself. Every month I meant to put it back, and every month the Aurelia needed it more.\n' +
    '@viktor: I kept her alive ten years longer than she should have lived. I used the wrong money to do it. And this spring a clerk at the counting house added up what nobody had ever added up, and wrote to the auditors, and I read her letter before I sent it on. Emmerich’s girl.\n' +
    '@viktor: I gave her supper and asked her about her father, and I liked her, and I knew exactly what I was going to do. I sealed the box on the 8th with what was left. I put the last of it in the coal in the tunnel, so it would look as if it had all gone tonight instead of a little every month for ten years. And at Tallow I changed the plates, and Moritz carried her case, thinking he was being kind. He was. I wasn’t.\n' +
    '@viktor: I didn’t want her hurt. I want you to understand that, and I know it doesn’t help. A quiet coach, a quiet halt, a night’s sleep — and by the time she reached Seaholm it would be a thief’s word against a director’s. I told myself that was mercy.\n' +
    'Ilse has been sitting very still. When she speaks, it’s quietly.\n' +
    '@ilse: My father would have driven her for nothing, if you’d asked him. They all would. You only had to ask.\n' +
    'Viktor nods, as if that were the thing he had been most afraid of hearing, and sits down.\n' +
    '@viktor: I know. I didn’t ask. That’s the whole of it, inspectors. What happens to the proof is for you two to decide.';
  function labelOf(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label; return id || '—'; }
  function lc(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  S.accuse = {
    if: 'finale', notYet: 'Not yet. On the Aurelia, an accusation is made in the dining car, in front of everyone — once you’ve rung the gong for them.',
    suspects: ['viktor', 'linnea', 'moritz', 'arvid', 'anton', 'casimir', 'greta', 'hugo'],
    hows: HOWS, whys: WHYS,
    answer: { who: 'viktor', how: 'slipped', why: 'hide' },
    reveal: function (ctx) {
      var S2 = ctx.S, acc = S2.accuse;
      var line = function (pl) {
        var a = acc[pl] || {};
        var who = S.npcs[a.who] ? S.npcs[a.who].name : 'no one';
        return S2.p[pl].name + ' names ' + who + ': ' + lc(labelOf(HOWS, a.how)) + ' — ' + lc(labelOf(WHYS, a.why)) + '.';
      };
      ctx.all('The dining car goes quiet while each of you says your piece.\n\n' + line('A') + '\n' + line('B'));
      var a = acc.A.who === 'viktor', b = acc.B.who === 'viktor';
      if (a && b) ctx.all('Two inspectors, one name. Nobody in the dining car says anything. Out on the platform, a gull lands on the water column and folds its wings.');
      else if (a || b) ctx.all('One of you has named the director. The Company’s rule asks for two signatures — but Viktor doesn’t wait for the second.');
      else ctx.all('Neither of you says his name. It doesn’t matter. At the end of the car, Viktor is already getting to his feet.');
      ctx.all(CONFESSION);
      ctx.act('set:confessed');
    }
  };

  // ================================================================ THE CHOICE & EPILOGUE
  var EPILOGUE = {
    auditors: 'You walk down the platform at Seaholm together in the first real light, between the gulls and the porters, and put Ilse’s ledger page into the auditors’ hands yourselves — with her copy, the canvas bag, the torn weigh ticket and the strongbox’s two keys on top. It takes them a week to count what ten years took. The underwriters pay what the box was insured for; the buyers of the line, shamed by the newspapers, pay the rest. By spring, every man and woman who ever worked the Aurelia has their pension, to the last month.',
    railwaymen: 'Before anybody else sees it, you take the ledger page to the men it belongs to. In the dining car at Seaholm, with the engine ticking as she cools, Arvid reads it out — every month, ten years of them — to the crew, the guards, the porters and the platelayers who have come down to meet the last train. Nobody shouts. When he’s finished, Anton says, “Now the auditors.” And forty railwaymen carry the page down the platform together and hand it over themselves. The pensions are paid in full by spring.',
    viktor: 'Viktor asks for his coat. You walk with him down the platform at Seaholm, one of you on each side of him, and he goes to the auditors with the ledger page in his own hand and tells it himself, from the first month to the last, in front of the trustees and the men. He doesn’t spare himself, and he doesn’t sit down until it’s finished. He sells his father’s house to help pay it back. By spring, the pensions are paid in full.'
  };
  S.choices = {
    if: 'confessed',
    title: 'What will you do with the proof?',
    options: [
      { id: 'auditors', label: 'Hand it to the auditors on the platform', sub: 'The law, and the Company’s books, set straight in daylight.' },
      { id: 'railwaymen', label: 'Give it to the railwaymen first', sub: 'It was their money. Let them read it before anyone else.' },
      { id: 'viktor', label: 'Let Viktor walk to the auditors and tell it himself', sub: 'Two inspectors walk beside him.' }
    ],
    done: function (ctx) {
      var S2 = ctx.S, c = S2.choice.A;
      ctx.all(EPILOGUE[c] || EPILOGUE.auditors);
      ctx.all('Viktor answers for it that summer, quietly, in a courtroom in Corvane. Moritz is never charged with anything; he keeps his pension, and his mother’s. The trustees ask Ilse to keep the pension fund’s books from now on, and she does, in a small office over the Seaholm booking hall, adding up every column twice.');
      var extra = [];
      if (ctx.cond('whistle_back')) extra.push('At Seaholm, Arvid brings the Aurelia in under her own voice: the old three-note chime, long and loud over the harbor, once for every one of his forty-one years. In a cottage by the line at Ashby, the woman who lives there now goes out to her gate to listen.');
      if (ctx.cond('star_known')) extra.push('Anton doesn’t sail at noon after all — or rather, he does, but not before he tells Arvid about the ship, and about the star. Arvid doesn’t say much. He draws one on the side of the ship’s gangway in chalk as Anton goes up it.');
      else if (ctx.cond('clue:anton_ship')) extra.push('Anton tells Arvid about the ship at last, on the platform at Seaholm. Arvid shakes his hand for a long time and tells him to fire thin and listen to her.');
      if (ctx.cond('ruth_coin')) extra.push('Ruth puts Tobias’s coin back under the piano before the dining car goes to the museum at Corvane. “So it can come back,” she says. She rides the new road over the passes on the last Friday of every month after that, and waves at Fellgate box from the bus.');
      if (ctx.cond('lotte_sea')) extra.push('Class 3 at Ashby keeps a jar of the sea on the windowsill all winter. When the sand settles, they shake it.');
      if (ctx.cond('clue:casimir_alibi')) extra.push('Casimir buys back the silver coffee pot with his last wages and gives it to the museum along with the dining car. He hasn’t placed a bet since.');
      if (ctx.cond('clue:linnea_wire')) extra.push('Linnea takes the post with the line’s buyers, and makes sure the first thing on her new desk is the pension fund’s file.');
      if (extra.length) ctx.all(extra.join('\n\n'));
      ctx.all('Eleven carriages left Corvane at dusk. Eleven came into Seaholm at morning. Two inspectors counted them both times — and the second time, the count was right.');
      ctx.act('ch:6 end');
    }
  };

  // ================================================================ WORLD VERBS, OPENINGS, THE TUNNEL
  S.verbs = {
    count: [{ say: 'You count what you can see from here. It isn’t the whole train.' }],
    sleep: [{ if: 'departed_tallow !slept', say: { A: 'Not here. Your berth is A1, in Sleeping Car A.', B: 'Not here. Your berth is C2, in Sleeping Car C.' } }, { say: 'Not now. The Aurelia doesn’t sleep tonight, and neither do her inspectors.' }],
    wave: [{ do: 'run:lamp' }],
    play: [{ if: 'solved:waltz', say: 'You hum the Aurelia Waltz under your breath: up, and round, and down again.' }, { say: 'You whistle a few bars of nothing in particular, in time with the wheels.' }],
    fill: [{ say: 'Fill it with what?' }],
    tap: [{ say: 'You tap your fingers in time with the rail joints.' }],
    shovel: [{ say: 'There’s nothing here to shovel.' }],
    unscrew: [{ say: 'There’s nothing loose here.' }]
  };
  S.onStart = { do: 'set:at_corvane', say: 'Yesterday the Aurelia Line Company hired you as a night inspector. Today is the line’s last day. Tonight the Aurelia — the night sleeper over the Gray Mountains to the sea — makes her last run, and you are to ride it, with another inspector you have never met.\n\nYou have the front half of the night’s orders, the front gangway key and the front hand lamp. The other inspector boards at the far end of the train, with the rear half of everything. Read your orders.' };
  S.onJoin = { say: 'Yesterday the Aurelia Line Company hired you as a night inspector. Today is the line’s last day. Tonight the Aurelia — the night sleeper over the Gray Mountains to the sea — makes her last run, and you are to ride it, with another inspector you have never met.\n\nYou have the rear half of the night’s orders, the rear gangway key and the rear hand lamp. The other inspector boards at the engine end, with the front half of everything. Read your orders.' };
  S.hush = {
    lost: 'The train plunges into a tunnel. The lamps shiver, the roar closes in, and you can’t reach {them} at all. Whatever you do now, you do on your own, until the tunnel ends.',
    found: 'The roar opens out at the tunnel mouth, and the night comes back — and {them} with it.',
    alone: 'You’re in the tunnel on your own. What you do still counts; {them} will catch up when you come out.'
  };

  // Bag pictures (keepers-art.js item keys: shared ones, plus this story's own in keepers-art-aurelia.js).
  var ART = {
    orders_a: 'note', orders_b: 'timetable', key_front: 'carriagekey', key_rear: 'carriagekey', lamp_a: 'lamp', lamp_b: 'lamp',
    box_key_d: 'bigkey', box_key_g: 'key', ticket_scraps: 'scrap', weigh_ticket: 'ticket', ilse_copy: 'ledgerpage',
    tea_chit: 'chit', hugo_card: 'card', reply_tape: 'telegram', money_bag: 'moneybag', ledger_page: 'ledgerpage',
    old_coin: 'coin', class_letter: 'envelope', sea_jar: 'jar', sea_jar_full: 'jar'
  };
  Object.keys(ART).forEach(function (id) { if (S.items[id] && !S.items[id].art) S.items[id].art = ART[id]; });

  // Items that are not anywhere yet (handed over later by people, holds or puzzles) start offstage,
  // so gone:item means used up, not merely not-yet-found.
  Object.keys(S.items).forEach(function (id) { if (!S.items[id].at) S.items[id].at = 'offstage'; });

  // ================================================================ WORDING FOR THE ENGINE AND THE PAGE
  S.ui = {
    partnerWords: ['inspector', 'other inspector', 'colleague'],
    partnerRole: 'the other inspector',
    accuseWait: 'On the Aurelia nothing is signed by one inspector alone — your partner must make theirs.',
    accuseNote: 'Each inspector names who, how and why. You don’t have to agree.',
    chooseDisagree: 'Nothing is signed on the Aurelia until both inspectors sign the same.',
    chooseWould: 'would sign for',
    choseThey: 'has signed for',
    choseMe: 'You sign for',
    chooseNeeds: 'It needs {them}’s signature too.',
    chooseNote: 'The Company’s rule for the last run: two inspectors, two signatures, one decision.',
    sendHint: 'You can *send* it — the message tube runs the length of the train.',
    sendZone: 'the message tube runs the length of the train',
    loading: 'Coupling the carriages…',
    finding: 'Finding the Aurelia on the timetable…',
    inviteKicker: 'You are hired as a night inspector',
    inviteBody: 'Another inspector has asked you to ride the Aurelia’s last run with them. It’s a mystery for two: you’ll each find things the other can’t, and some things only work when you do them together — sometimes from opposite ends of the train.',
    offline: 'the tunnel',
    offlineBanner: 'In a tunnel — no connection. Keep going; {them} will catch up when you come out.',
    offlineDot: 'No connection — in a tunnel. Your moves are kept and sent later.',
    partnerAway: 'in a tunnel',
    stay: 'Stay aboard',
    endButton: 'The epilogue',
    told: 'The last run is over.',
    endPortrait: 'ilse',
    nameA: 'Inspector One',
    nameB: 'Inspector Two'
  };

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.aurelia = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
