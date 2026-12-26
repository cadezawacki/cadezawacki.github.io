/* The Linden Bridge — a second story for the Keepers engine.
 *
 * SPOILERS: this file contains the whole solution of the mystery.
 *
 * Pure data (plus a few small functions) for keepers-engine.js, in the same
 * format as keepers-story.js. Velde, deep winter: an old city split by the
 * frozen river Aul. Player A is the courier who made the game (the Bureau,
 * by night train); B joined by link (the Signals Office, by night mail plane).
 * Neither service trusts the other to do this alone, so each carries half of
 * everything. UMD: window.__KeepersStories.linden in the page, module.exports
 * in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'linden', v: 1,
    title: 'The Linden Bridge',
    blurb: 'Velde, deep winter: an old city split by a frozen river, and a bridge that opens for a few minutes at first light. Two couriers from two services, each carrying half of everything, have come to bring a cryptographer out — and on the first night she vanishes from a room bolted on the inside.',
    start: { A: 'platform', B: 'airfield' },
    startItems: { A: ['orders_a', 'card_left', 'overcoat'], B: ['orders_b', 'card_right', 'viewer', 'fur_hat', 'chalk_card'] },
    selfWatch: false,
    sendText: 'You chalk a small mark on the nearest wall — a courier’s mark, low down where nobody looks — and leave {item} in the dead drop beside it. {them} will know where to find it.',
    recvText: '{item} is waiting for you at a dead drop, under a chalk mark only a courier would notice — {me} left it.',
    watchText: 'You drift to where you can see {npc}’s face and hands, and say nothing. Couriers learn to watch the hands.',
    waitText: 'You stand still and let the snow settle on your shoulders for a moment. Velde goes on around you, quietly.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words: look, examine (x) something, take, go north (or n, s, e, w, ne, up, down, in, out), talk to someone, ask about a topic, show something to someone, give something to your contact, send it (by dead drop), use or put something somewhere, hold or turn things. If one of you asks questions while the other WATCHES the same person, the watcher catches the tells. Some things need both of you — at the same time.'
  };

  // Map positions are on a loose grid (x right = east, y down = south). The river runs north to south at x ≈ 12.
  S.areas = { arrivals: 'The Way In', oldtown: 'Old Velde', hotel: 'Hotel Aurora', river: 'The Aul', hill: 'Castle Hill' };

  // clock: in-game time when the chapter begins; until: a time its clock never passes; date: the day.
  // (The night mail lands at 23:05; Konrad knocks at half past two; the broadcast is at four;
  // the gate opens a quarter of an hour after first light, and the plane goes at eight.)
  S.chapters = [
    { title: 'Night Train, Night Mail', sub: 'Velde · the first night', music: 'cold', time: 'night', date: '1966-01-19', clock: '23:05', until: '23:30', step: 1 },
    { title: 'The Aurora', sub: 'Before midnight', music: 'evening', time: 'night', date: '1966-01-19', clock: '23:35', until: '23:59', step: 1 },
    { title: 'Room Nine', sub: 'Two in the morning', music: 'mystery', time: 'night', date: '1966-01-20', clock: '02:30', until: '06:40', step: 2 },
    { title: 'Chalk', sub: 'The second day', music: 'intrigue', time: 'day', date: '1966-01-20', clock: '08:20', until: '16:10', step: 4 },
    { title: 'The Lamps', sub: 'The second night', music: 'tension', time: 'night', date: '1966-01-20', clock: '16:50', until: '23:50' },
    { title: 'First Light', sub: 'Exchange morning', music: 'finale', time: 'dawn', date: '1966-01-21', clock: '07:25', until: '07:44', step: 1 },
    { title: 'Epilogue', sub: '', music: 'epilogue', time: 'day', date: '1966-01-21', clock: '07:45' }
  ];
  // In-game minutes per world-changing action (by either player).
  S.clock = { step: 3 };
  // Days that matter, for the calendar on the case board.
  S.calendar = [
    { date: '1966-01-17', label: 'Mila walks across the frozen Aul from the far bank, alone, at night', if: 'konrad_briefed' },
    { date: '1966-01-19', label: 'The night train and the night mail bring two couriers to Velde' },
    { date: '1966-01-20', label: 'Two in the morning: every light in the Aurora goes out, and Mila is gone', if: 'ch>=2' },
    { date: '1966-01-21', label: 'Exchange morning: the gate opens at first light; the mail plane goes at eight' },
    { date: '1924-10-18', label: 'Midnight: the gate on the Linden Bridge is shut, the night before a wedding', if: 'clue:song' }
  ];

  // ================================================================ ROOMS
  var BOOKSHOP_SHUT = [
    { if: 'ch<3', say: 'The bookshop is dark. A card in the door says OPEN AT NINE, and under it, in smaller writing, AND NOT BEFORE.' },
    { say: 'You put your hand on the door and see, in its glass, the man in the gray coat stop to look at nothing in particular, twenty steps behind you. Lead him to a dead drop and the drop is dead. Lose him first.' }
  ];
  var BOOKSHOP_IN = 'ch>=3 tail_lost|isB|!tail_on';

  S.rooms = {
    // ------------------------------------------------ The Way In (A’s station, B’s airfield)
    platform: {
      name: 'Platform Three', area: 'arrivals', pos: [1, 12.6], surface: 'stone', amb: 'station',
      desc: 'The night train from the north sighs and settles under the glass roof of Velde West. Snow has blown in through a broken pane and lies in a thin white line down the middle of the platform, untouched. A porter with no one to carry for is asleep on his baggage cart. North, the concourse glows yellow.',
      exits: { n: 'concourse' },
      noexit: 'The train behind you is going nowhere tonight, and neither are the tracks. The way on is north, into the concourse.',
      first: { say: 'Your orders are in your inside pocket, with the left half of a torn postcard. Somewhere in this city tonight, someone you have never met is carrying the other halves.' }
    },
    concourse: {
      name: 'Station Concourse', area: 'arrivals', pos: [1.8, 11.4], surface: 'stone', amb: 'station', short: 'Concourse',
      desc: [
        { if: 'solved:locker', say: 'The concourse clock still says twenty past eleven. Locker 47 hangs open and empty. East, the big doors to Station Square let in a breath of snow every time the wind leans on them.' },
        { say: 'A vaulted hall with a clock stopped at twenty past eleven and a departures board that clicks through places no train will reach before morning. Along the west wall stand rows of baggage lockers, small and brass-numbered, each with a combination dial instead of a keyhole. East, the big doors open onto Station Square.' }
      ],
      exits: { s: 'platform', e: { to: 'station_square', if: 'solved:locker', fail: 'Your orders were plain: not one step out of the station without what is waiting in locker 47.' } }
    },
    station_square: {
      name: 'Station Square', area: 'arrivals', pos: [3, 10.6], surface: 'stone', amb: 'city', short: 'Station Sq.',
      desc: [
        { if: 'solved:route', say: 'A wide square of trampled snow under one tall lamp. You know your way now: Glass Street first, then the steps, the lane, the row, and Mill Street to the northeast. West, the station doors.' },
        { say: 'A wide square of trampled snow under one tall lamp. Six streets run out of it into old Velde, all of them crooked, and the snow has buried most of their names. Somewhere beyond the roofs a tram bell rings once and is quiet. West, the station doors.' }
      ],
      exits: { w: 'concourse', ne: { to: 'mill_street', if: 'solved:route', fail: 'You set off up one street, then another, and five minutes later come out into the same square under the same lamp. Old Velde does not explain itself. The way to Linden Square is written in your contact’s orders.' } }
    },
    mill_street: {
      name: 'Mill Street', area: 'arrivals', pos: [4.4, 9.4], surface: 'stone', amb: 'snow',
      desc: 'Glass Street, the Tanners’ Steps, Lantern Lane, Coopers’ Row — and at the end of them, Mill Street: a narrow way between leaning houses where a single linden stands bare in a little yard, older than anything around it. Someone has tied a strip of white ribbon to its lowest branch. Northeast, the street opens into Linden Square; southwest, back the way you came.',
      exits: { sw: 'station_square', ne: 'linden_square' }
    },
    airfield: {
      name: 'Tessel Field', area: 'arrivals', pos: [1, 1.6], surface: 'gravel', amb: 'wind',
      desc: 'The mail plane has set you down on a strip of packed snow between two rows of blue lamps, and two men are already roping a tarpaulin over its engine for the night. Beyond the lamps there is only flat white country and, to the south, the low glow of a city. The pilot lifts a hand to you, once, and heads for somewhere warm. East, a wooden hut and the field gate.',
      exits: { e: 'field_hut' },
      noexit: 'There is only snow that way, and more snow after it. The hut and the gate are east.',
      first: { say: 'Your orders are buttoned inside your coat, with the right half of a torn postcard, a pocket viewer that has no lens, and a Signals Office chalk card. Somewhere in that city, someone you have never met is carrying the other halves.' }
    },
    field_hut: {
      name: 'The Field Hut', area: 'arrivals', pos: [2.2, 2.4], surface: 'wood', amb: 'room', short: 'Field Hut',
      desc: [
        { if: 'solved:fieldgate', say: 'The duty man sleeps on with his cap over his face. Outside, the field gate stands open on its chain, and the road beyond runs east to the tram terminus.' },
        { say: 'A hut with [[=a black stove; =a telephone that rings nowhere; duty_log=a duty log nobody has signed since six]]. The duty man is asleep in his chair with his cap over his face. Through the window: the field gate, tall and wired, its chain held by a brass word-lock with five little lettered wheels. Past it, the road to the tram terminus.' }
      ],
      exits: { w: 'airfield', e: { to: 'field_stop', if: 'solved:fieldgate', fail: 'The field gate is chained. Its lock wants a five-letter word, and the duty man is not going to wake up and tell you it.' } }
    },
    field_stop: {
      name: 'Field Terminus', area: 'arrivals', pos: [3.4, 3.2], surface: 'stone', amb: 'snow', short: 'Terminus',
      desc: [
        { if: 'solved:ticket', say: 'The night tram waits in its loop of rails with its door folded open and its lamps lit: No. 4, LINDEN SQUARE · MARKET HALL. The driver has put his newspaper away. Your ticket has three neat holes in it.' },
        { say: 'The end of the line: a loop of rails under a tin shelter, and one tram waiting with its lamps lit and its motor ticking — No. 4, says the board on its nose, LINDEN SQUARE · MARKET HALL. The driver sits at the front reading a newspaper by the dashboard light. By the door hangs a ticket punch on a chain over a rack of blank tickets, and a sign: NIGHT LINE — PUNCH YOUR OWN.' }
      ],
      exits: { w: 'field_hut', in: { to: 'tram', if: 'solved:ticket', fail: 'The driver taps the glass of the door without looking up.\n@pavel: Ticket. Punched proper, for the night line.' } }
    },
    tram: {
      name: 'Tram No. 4', area: 'arrivals', pos: [4.6, 4.6], surface: 'wood', amb: 'engine', short: 'Tram 4',
      desc: [
        { if: 'ch=3', say: 'Wooden benches, brass rails worn bright by a city’s hands, and morning light coming gray through the frost on the windows. The tram sways and grinds between the stops. The driver calls them without turning around.' },
        { say: 'Wooden benches, brass rails worn bright, frost-ferns on every window, and a stove the size of a hatbox ticking under the driver’s seat. The tram sways and grinds through the sleeping city. The driver calls the stops without turning around.' }
      ],
      exits: { n: { to: 'field_stop', label: 'Field Terminus' }, out: { to: 'linden_square', label: 'Linden Square stop' }, e: { to: 'market', label: 'Market Hall stop' } }
    },

    // ------------------------------------------------ Old Velde
    linden_square: {
      name: 'Linden Square', area: 'oldtown', pos: [6, 7.6], surface: 'stone', amb: 'city', short: 'Linden Sq.',
      desc: [
        { if: 'ch>=4', say: 'Linden Square at night again: lamps lit, shutters down, snow on every sill, and the stump of the great linden fenced in iron in the middle. North, Café Orion; west, Emil’s bookshop; northeast, Sasha’s studio; northwest, the black bulk of the cathedral. East to Market Hall, southwest to Mill Street. The last trams stop by the stump.' },
        { if: 'ch=3', say: 'Linden Square by daylight: tall narrow houses, coal smoke, people walking quickly with their collars up. The stump of the great linden stands fenced in iron in the middle. North, Café Orion; west, Emil’s bookshop; northeast, Sasha’s studio; northwest, the old cathedral. East to Market Hall, southwest to Mill Street. Trams stop by the stump.' },
        { say: 'A small square of tall, narrow houses with snow on every sill. In the middle stands the stump of a great tree, fenced in iron as if it might still grow back — the linden the square was named for, cut down the winter the bridge closed. North, the lit windows of Café Orion. West, a dark bookshop with a chessboard in its window; northeast, a photographer’s studio; northwest, the black bulk of the cathedral. East, the lane to Market Hall; southwest, Mill Street. A tram stop stands by the stump.' }
      ],
      exits: {
        n: 'cafe_orion', sw: 'mill_street', e: 'market', nw: 'cathedral',
        w: { to: 'bookshop', if: BOOKSHOP_IN, fail: BOOKSHOP_SHUT },
        ne: { to: 'studio', if: 'ch>=3', fail: 'Sasha’s studio is dark. A card in the window: PASSPORT PORTRAITS · BRIDGE VIEWS · OPEN NINE TILL SIX.' },
        in: { to: 'tram', if: 'ch>=3', fail: 'The last tram has gone. The stop by the stump is empty, and the rails are filling with snow.' }
      }
    },
    cafe_orion: {
      name: 'Café Orion', area: 'oldtown', pos: [6, 6.4], surface: 'wood', amb: 'crowd', short: 'Café',
      desc: [
        { if: 'recognized', say: 'Warm air, wet coats, the smell of burned sugar. The clock with the hunter on its face ticks over the corner table where you sat down as strangers. South, the door to the square.' },
        { say: 'Warm air, wet coats, the smell of burned sugar. A dozen people who have nowhere better to be at midnight sit over glasses of tea. On the back wall hangs a clock with the winter hunter Orion painted where the numbers should be — and under it the corner table is empty, as if it has been kept for someone. South, the door to the square.' }
      ],
      exits: { s: 'linden_square' },
      verbs: { sit: [{ if: 'ch=0 isA', do: 'hold:recognize:parole', say: 'You sit at the corner table under the clock, facing the door, and wait.', see: '{me} sits down at the corner table under the clock.' }, { if: 'ch=0', do: 'hold:recognize:countersign', say: 'You sit at the corner table under the clock, facing the door, and wait.', see: '{me} sits down at the corner table under the clock.' }, { say: 'You sit for a while. The tea is good and too sweet.' }] }
    },
    bookshop: {
      name: 'Emil’s Bookshop', area: 'oldtown', pos: [4.6, 7.6], surface: 'wood', amb: 'room', short: 'Bookshop',
      desc: 'Books from floor to ceiling and in leaning towers on the floor, a stove, a bell over the door, and the smell of old glue. In the front window, on a table of its own, stands a chessboard with a game in progress: the pieces gray with dust, except the few that have been moved. A back door leads south into Coal Alley; the front door east to the square.',
      exits: { e: 'linden_square', s: 'back_alley' }
    },
    back_alley: {
      name: 'Coal Alley', area: 'oldtown', pos: [5, 9], surface: 'stone', amb: 'snow',
      desc: 'A narrow alley of coal chutes and back doors, black slush down the middle. East, a steamed-up staff door into the bathhouse. North, the back door of the bookshop. Nobody comes down here who doesn’t have to.',
      exits: { n: { to: 'bookshop', if: BOOKSHOP_IN, fail: BOOKSHOP_SHUT }, e: 'bath_steam' }
    },
    bath_steam: {
      name: 'The Steam Room', area: 'oldtown', pos: [6.2, 9.6], surface: 'stone', amb: 'room', short: 'Steam',
      desc: 'White tiles sweating in the heat, wooden benches, and three old men wrapped in towels arguing about a football match from before the bridge closed. The steam hides everything more than an arm’s length away. A staff door west lets out into Coal Alley; north, the changing room.',
      exits: { n: 'bath_hall', w: 'back_alley' }
    },
    bath_hall: {
      name: 'Bathhouse Changing Room', area: 'oldtown', pos: [7.2, 9], surface: 'wood', amb: 'room', short: 'Bathhouse',
      desc: 'Rows of hooks and pine benches, wet footprints on the boards, and a window of frosted glass onto the market. Coats and hats hang everywhere, and nobody is watching any of them. South, the steam room; northeast, the street door to Market Hall.',
      exits: { s: 'bath_steam', ne: 'market' }
    },
    market: {
      name: 'Market Hall', area: 'oldtown', pos: [7.8, 7.6], surface: 'stone', amb: 'crowd', short: 'Market',
      desc: [
        { if: 'ch=3', say: 'The market is open: a great hall of iron and glass, and stalls spilling out of it into the snow — onions, felt boots, tin pans, chestnuts roasting on a brazier. West to Linden Square; southwest, the bathhouse; northeast, the service yard behind the Aurora; east, the embankment. Trams stop at the corner.' },
        { if: 'ch>=4', say: 'Market Hall is shut for the night, its glass roof dark. West to Linden Square; southwest, the bathhouse; northeast, the service yard behind the Aurora; east, the embankment. Trams stop at the corner.' },
        { say: 'A great hall of iron and glass, shut for the night, with a few stalls shuttered outside it under snow. West to Linden Square; southwest, the bathhouse; northeast, an archway into a service yard; east, the embankment and the river. Trams stop at the corner.' }
      ],
      exits: {
        w: 'linden_square', e: 'embankment', ne: 'service_yard',
        sw: { to: 'bath_hall', if: 'ch>=3', fail: 'The bathhouse is shut for the night. A painted sign: STEAM FROM SIX.' },
        in: { to: 'tram', if: 'ch>=3', fail: 'No tram at this hour. The rails at the corner are filling with snow.' }
      }
    },
    cathedral: {
      name: 'The Old Cathedral', area: 'oldtown', pos: [4.6, 5.6], surface: 'stone', amb: 'room', short: 'Cathedral',
      desc: 'A nave so cold your breath hangs in it, and so high the lamps don’t reach the roof. Near the door stands an iron stand of small candles, most of them burned down to nothing. A side door north lets out onto the path up Castle Hill; the great doors southeast open on Linden Square.',
      exits: { se: 'linden_square', n: 'castle_park' }
    },
    studio: {
      name: 'Sasha’s Studio', area: 'oldtown', pos: [7.2, 6.2], surface: 'wood', amb: 'room', short: 'Studio',
      desc: 'A painted backdrop of a summer garden, a big camera on a tripod, rows of passport portraits pinned up to dry — and one whole wall of exchange-day photographs: the bridge, the gate, the white river, and, again and again, the faces waiting on the far side. A ladder goes up through a hatch to the darkroom. Southwest, the square.',
      exits: { sw: 'linden_square', u: 'darkroom' }
    },
    darkroom: {
      name: 'The Darkroom', area: 'oldtown', pos: [7.6, 5.2], surface: 'wood', amb: 'room',
      desc: [
        { if: 'light_on', say: 'Red light, trays of chemicals, prints hung to dry on a line. The light table glows white and steady, waiting for something to read. The ladder goes down to the studio.' },
        { say: 'A cramped room under the roof that smells of vinegar. Trays, a big enlarger, prints pegged on a line — and a light table, dark. Behind it, Sasha’s wiring: a hopeless tangle of cables between the wall plug and everything else. The ladder goes down to the studio.' }
      ],
      exits: { d: 'studio' }
    },

    // ------------------------------------------------ Castle Hill
    castle_park: {
      name: 'Castle Park', area: 'hill', pos: [5, 3.8], surface: 'grass', amb: 'snow', short: 'Park',
      desc: 'The old castle is only a grassy mound now, white with snow, with a frozen pond at its foot and a row of bare limes. Halfway up the slope sits a carved stone owl with snow on its head. At the top, northeast, the copper dome of the old observatory, green with age. South, the cathedral’s side door.',
      exits: { s: 'cathedral', ne: { to: 'observatory', if: 'obs_open', fail: 'The observatory door is locked. There is no bell, and nobody has shoveled the step in years.' } }
    },
    observatory: {
      name: 'The Observatory', area: 'hill', pos: [6.2, 2.8], surface: 'stone', amb: 'tower', short: 'Observatory',
      desc: [
        { if: 'dome_open', say: 'The round stone room under the dome. The dome has turned, and the iron stair now meets an open hatch above. Starlight comes down it. Southwest, the door to the park.' },
        { say: 'A round stone room with a brass pier in the middle where the telescope once stood. On either side of the room, east and west, an iron crank wheel turns the great dome overhead — or would, if anyone turned both. An iron stair climbs to the dome gallery and ends against the underside of the dome ring. Southwest, the door to the park.' }
      ],
      exits: { sw: 'castle_park', u: { to: 'dome', if: 'dome_open', fail: 'The stair ends against the dome ring. The gallery hatch is somewhere around the curve, out of reach, until the dome turns.' } }
    },
    dome: {
      name: 'The Dome', area: 'hill', pos: [6.8, 1.8], surface: 'wood', amb: 'tower',
      desc: 'A narrow wooden gallery around the inside of the dome. The slit is open to a black sky full of stars, and the cold comes down it like water. Someone has made a nest up here: two blankets, a thermos, a star atlas open face down. The stair goes down.',
      exits: { d: 'observatory' }
    },

    // ------------------------------------------------ Hotel Aurora
    hotel_steps: {
      name: 'Hotel Aurora', area: 'hotel', pos: [10.8, 7.4], surface: 'stone', amb: 'snow', short: 'Aurora',
      desc: 'Five stories of cream stone and iron balconies, facing the river as if it still expected guests from the other side. A gilt sign over a revolving door: HOTEL AURORA. On the ground floor, to the right of the door, five tall windows of a salon stand dark behind drawn curtains. South, the embankment.',
      exits: { s: 'embankment', in: { to: 'lobby', if: 'ch>=1', fail: 'The revolving door is locked for the night. Through the glass, an old porter at a long desk looks up at you without expression. You have no reason to be here — yet.' } }
    },
    lobby: {
      name: 'The Lobby', area: 'hotel', pos: [10.8, 6.4], surface: 'wood', amb: 'room',
      desc: [
        { if: 'ch=2', say: 'The lobby by candlelight: palms in brass pots throwing huge shadows, the long desk, the key board behind it, the cage elevator standing dead between floors. West, the bar; northwest, the owner’s parlor; east, the salon doors; a staircase goes up, and a door behind the desk goes down.' },
        { say: 'Palms in brass pots, a worn red carpet, a long desk with a board of numbered keys behind it, and a brass cage elevator. West, the Blue Bar, where someone is playing the piano badly; northwest, the owner’s parlor; east, a pair of tall doors — the Winter Salon, closed. Behind the desk, a door marked STAFF leads down.' }
      ],
      exits: {
        out: 'hotel_steps', w: 'bar', nw: 'parlor',
        e: { to: 'salon', if: 'salon_open', fail: 'The Winter Salon’s doors are locked. Through the keyhole: dark, and cold air.' },
        u: { to: 'corridor', if: 'feliks_ok', fail: '@feliks: Guests only above the ground floor, I’m afraid. Unless you’re expected somewhere?' },
        d: { to: 'laundry', if: 'laundry_open', fail: 'The staff door is locked. Feliks keeps that key.' }
      }
    },
    bar: {
      name: 'The Blue Bar', area: 'hotel', pos: [9.6, 6], surface: 'wood', amb: 'crowd', short: 'Bar',
      desc: 'A low blue room with a curved zinc bar, mirrors gone gray at the edges, and an upright piano with cigarette burns along its lid. Half a dozen people drink quietly at little tables, listening to whoever is at the piano. East, the lobby.',
      exits: { e: 'lobby' }
    },
    parlor: {
      name: 'Dorota’s Parlor', area: 'hotel', pos: [9.8, 5.2], surface: 'wood', amb: 'room', short: 'Parlor',
      desc: 'A small warm room with a fire, two deep chairs, a writing desk, and a window that looks out on the embankment beside the salon’s. On the mantel: [[carriage_clock|a carriage clock, ]][[hairpin_dish|a dish of hairpins, ]]a framed photograph of a kind-faced man in a wing collar. The air smells faintly of lily of the valley. Southeast, the lobby.',
      exits: { se: 'lobby' }
    },
    salon: {
      name: 'The Winter Salon', area: 'hotel', pos: [11.8, 6.2], surface: 'wood', amb: 'room', short: 'Salon',
      desc: [
        { if: 'solved:lamps', say: 'Two of the five lamps burn — the third and fourth from your left as you face the glass — throwing long squares of light out across the snow toward the river. The other three windows are dark. The room behind you is cold and full of shrouded chairs. West, the lobby.' },
        { say: 'A long room full of chairs under dust sheets, colder than the street. Five tall windows face the river, and in each window, on a little table, stands an electric lamp with a fringed shade. By the door is a panel of five brass switches. The curtains are drawn back from all five windows — not closed, as they look from outside. West, the lobby.' }
      ],
      exits: { w: 'lobby' }
    },
    laundry: {
      name: 'The Laundry', area: 'hotel', pos: [9.4, 7], surface: 'stone', amb: 'room',
      desc: [
        { if: 'laundry_open', say: 'Copper boilers, mangles, lines of sheets, and the warm smell of soap. The carts are pushed aside now. Up, the staff stairs to the lobby; out, the door to the service yard. In the wall, the bottom of the dumbwaiter shaft.' },
        { say: 'Dark, warm and damp: copper boilers, a great iron mangle, lines of sheets like sails, and the bottom of the dumbwaiter shaft in the wall. Wheeled laundry carts have been shoved every which way across the floor, jammed against the stairs and against the yard door alike.' }
      ],
      exits: {
        u: { to: 'lobby', if: 'laundry_open', fail: 'The carts are jammed against the foot of the stairs. You’d have to clear them first.' },
        out: { to: 'service_yard', if: 'laundry_open', fail: 'Carts are wedged against the yard door. You’d have to clear them first.' }
      }
    },
    service_yard: {
      name: 'The Service Yard', area: 'hotel', pos: [8.6, 6.6], surface: 'stone', amb: 'snow', short: 'Yard',
      desc: 'A yard behind the Aurora where the laundry vans load: dustbins, a coal heap under snow, and the laundry door in the hotel wall. In the snow, the narrow tracks of a single cart wheel run off toward the market. Southwest, the archway to Market Hall.',
      exits: { sw: 'market', in: { to: 'laundry', if: 'laundry_open', fail: 'The laundry door is bolted from the inside.' } }
    },
    corridor: {
      name: 'Second Floor', area: 'hotel', pos: [10.8, 4.8], surface: 'wood', amb: 'room',
      desc: [
        { if: 'ch>=2', say: 'The long corridor, its carpet worn to the threads in a path. At the east end, the door of room nine hangs open on a splintered frame. West, your rooms. Stairs go up to the travel office and down to the lobby.' },
        { say: 'A long corridor with a worn carpet and brass numbers on every door. At the east end, room nine — the door shut, a line of light under it. West, rooms seven and eight. Stairs go up to the top floor and down to the lobby.' }
      ],
      exits: { d: 'lobby', u: 'top_floor', w: 'our_rooms', e: { to: 'room9', if: 'mila_open|ch>=2', fail: 'Room nine is locked. A small voice inside says nothing at all.' } }
    },
    our_rooms: {
      name: 'Rooms Seven and Eight', area: 'hotel', pos: [9.8, 4.6], surface: 'wood', amb: 'room', short: 'Rooms 7–8',
      desc: 'Two narrow rooms with the connecting door propped open: two iron beds under heavy quilts, two washstands, two windows over the market roofs. The radiators knock like someone wanting to be let in. East, the corridor.',
      exits: { e: 'corridor' }
    },
    room9: {
      name: 'Room Nine', area: 'hotel', pos: [11.8, 4.6], surface: 'wood', amb: 'room', short: 'Room 9',
      desc: [
        { if: 'ch>=2', say: 'The door hangs from one hinge, its frame split where Konrad’s men put their shoulders to it; the bolt inside is still shot home. The window stands open, snow on the sill, the fire ladder outside it. A tray with a cold cup of tea. A bed slept on, not in. Behind the washstand, the wallpaper.' },
        { say: 'A corner room with two windows — one on the river, one on the roofs — a bed, a washstand, a wardrobe, and a tray with a teapot[[bowl| and a bowl of soup going cold]]. The radiator is turned up as far as it goes.' }
      ],
      exits: { w: 'corridor', out: { to: 'roof', if: 'ch>=2', fail: 'The window is latched against the snow.' } }
    },
    top_floor: {
      name: 'Aurora Travel', area: 'hotel', pos: [10.8, 3.6], surface: 'wood', amb: 'room', short: 'Top Floor',
      desc: 'The top floor has been made into a travel agency: a counter, a rack of brochures for sunny places nobody in Velde can go, a poster of a blue sea. Nobody has bought a ticket here in years. East, a door marked MANAGER; west, a door marked PRIVATE with wires running under it. A ladder climbs to a roof hatch; stairs go down.',
      exits: { d: 'corridor', e: 'konrad_office', w: 'radio_room', u: { to: 'roof', if: 'ch>=2', fail: 'The roof hatch is bolted against the snow.' } }
    },
    konrad_office: {
      name: 'Konrad’s Office', area: 'hotel', pos: [11.8, 3.4], surface: 'wood', amb: 'room', short: 'Konrad',
      desc: 'A desk buried under timetables, two telephones, a filing cabinet with three locks, and a window looking straight down the river at the Linden Bridge. On the wall, a calendar with the exchange days ringed in red. West, the travel counter.',
      exits: { w: 'top_floor' }
    },
    radio_room: {
      name: 'The Radio Room', area: 'hotel', pos: [9.8, 3.4], surface: 'wood', amb: 'static', short: 'Radio',
      desc: [
        { if: 'ch=2', say: '[[battery_lamp|One battery lamp lights the bank of radio sets.|The bank of radio sets stands dark.]] The big receiver still glows — it has its own batteries — and the speaker hisses softly, like snow. There’s a log pad and a pencil beside it. East, the travel counter.' },
        { say: 'A narrow room crowded with radio sets, their dials glowing amber, aerial wires running out through the window frame. A big receiver with a tuning dial the size of a saucer; a log pad and a very sharp pencil. The speaker hisses softly, like snow. East, the travel counter.' }
      ],
      exits: { e: 'top_floor' }
    },
    roof: {
      name: 'The Roof', area: 'hotel', pos: [11.2, 2.4], surface: 'stone', amb: 'wind',
      desc: 'Flat roof, knee-deep snow, chimney stacks, and the whole frozen river laid out below in the dark: the bridge to the south, the far bank’s customs house with one lit window, Mill Island in the ice. The fire ladder goes down past room nine’s window to the southeast; the hatch goes down into the travel office.',
      exits: { d: 'top_floor', se: { to: 'room9', label: 'Room Nine (fire ladder)' } }
    },

    // ------------------------------------------------ The Aul
    embankment: {
      name: 'The Embankment', area: 'river', pos: [10.8, 8.6], surface: 'stone', amb: 'wind', short: 'Embankment',
      desc: [
        { if: 'roped', say: 'Iron lamps along a stone parapet, and below them the Aul, frozen white from bank to bank. A rope runs from the iron mooring ring out across the ice, along the line of marker poles to Mill Island. North, the Aurora’s river face; northeast, the bridge; west, Market Hall.' },
        { say: 'Iron lamps along a stone parapet, and below them the river Aul, frozen white from bank to bank. Across the ice, the far bank is a dark line of warehouses and, straight opposite, the old customs house with one window lit. A line of marker poles crosses the ice to Mill Island. North, the Aurora’s river face; northeast, the Linden Bridge; west, Market Hall.' }
      ],
      exits: { n: 'hotel_steps', w: 'market', ne: 'bridge_west', e: { to: 'ice', if: 'roped', fail: 'You put a foot on the ice and it answers with a long, low groan, like a door in an empty house. Nobody in Velde goes out on the Aul alone and unroped.' } }
    },
    bridge_west: {
      name: 'Linden Bridge, West End', area: 'river', pos: [12.2, 7.8], surface: 'stone', amb: 'wind', short: 'Bridge',
      desc: [
        { if: 'ch>=5', say: 'The barrier is up. A handful of people stand along the railing in the blue light before dawn, stamping their feet. East, in the middle of the bridge, the gate.' },
        { say: 'Iron girders, a striped barrier, a sentry hut with a stove, and a bored sentry. The bridge runs out across the ice to a gate in its middle — a grille of iron bars, shut — and beyond it, the East bank. Along the railing near the barrier, a few white flower heads are frozen to the ironwork, left from some other morning. Southwest, the embankment.' }
      ],
      exits: { sw: 'embankment', e: { to: 'bridge_gate', if: 'ch>=5', fail: 'The sentry steps out of his hut, polite and immovable.\n“Exchange days only. First light. Not before.”' } }
    },
    bridge_gate: {
      name: 'The Gate', area: 'river', pos: [13.4, 7.8], surface: 'stone', amb: 'wind',
      desc: 'The middle of the Linden Bridge. An iron gate fills it from rail to rail, bars wide enough to pass a letter through and no more. On the far side, the same bridge, the same railing, another striped barrier, other sentries. The sky in the east is going from black to the color of tin. West, the way back.',
      exits: { w: 'bridge_west' }
    },
    ice: {
      name: 'The Frozen Aul', area: 'river', pos: [12.2, 9.4], surface: 'stone', amb: 'wind', short: 'Ice',
      desc: 'Out on the river, following the rope along the marker poles. The ice is white and ribbed and every few steps it speaks, a long low note that goes away under you toward both banks. West, the embankment; east, Mill Island.',
      exits: { w: 'embankment', e: 'mill_island' }
    },
    mill_island: {
      name: 'Mill Island', area: 'river', pos: [13.2, 10], surface: 'gravel', amb: 'wind', short: 'Mill Island',
      desc: 'A spit of land in the middle of the river with a ruined mill wheel frozen into the ice and a boathouse with a sagging roof. From here you can see both banks at once: west, the Aurora’s whole river face, lamplit; east, the customs house, close enough to count its windows.',
      exits: { w: 'ice', in: 'boathouse' }
    },
    boathouse: {
      name: 'The Boathouse', area: 'river', pos: [13.8, 10.8], surface: 'wood', amb: 'wind',
      desc: 'Upturned boats on trestles, oars, nets stiff with frost, and an old brass telescope on a tripod pointed out through a gap in the planks, the way the boatmen used to watch the ice. Out, Mill Island.',
      exits: { out: 'mill_island' }
    }
  };

  // ================================================================ ITEMS
  var ORDERS_A = 'Typed on thin paper, folded small, stamped with the Bureau’s little gray seal:\n\n' +
    'BUREAU — FOR THE COURIER BY NIGHT TRAIN.\n' +
    'You will be met in Velde by a courier of the Signals Office, arriving tonight by the night mail plane at Tessel Field. You have not met. Neither service will trust the other to do this alone, so each of you carries half of everything: of these orders, of the card, and of what you will need to read what you have come for.\n\n' +
    '1. Your kit waits in locker 47, in the station concourse. Its combination travels with your contact.\n' +
    '2. Your way from the station to Linden Square is in your contact’s orders. Velde does not signpost.\n' +
    '3. Your contact’s way in is in these. Tell them when you can:\n' +
    '   — the field gate’s word-lock is set to EMBER;\n' +
    '   — the night tram takes a ticket punched three times: at the MOON, the KEY and the BRIDGE.\n' +
    '4. Rendezvous: Café Orion, Linden Square. The corner table under the clock.\n' +
    '5. Sit and wait. When your contact sits, ask: “Is the linden still standing in Mill Street?”\n' +
    '6. Then lay your half of the card on the table. Trust no one whose half does not fit.';
  var ORDERS_B = 'Printed on a flimsy, signed with a squiggle, smelling faintly of aviation fuel:\n\n' +
    'SIGNALS OFFICE — FOR THE COURIER BY NIGHT MAIL.\n' +
    'You will be met in Velde by a courier of the Bureau, arriving tonight by the night train at Velde West. You have not met. Neither service will trust the other to do this alone, so each of you carries half of everything.\n\n' +
    '1. From the field, go through the gate and take the night tram to Linden Square. What the gate and the tram want is in your contact’s orders.\n' +
    '2. Your contact’s way in is in these. Tell them when you can:\n' +
    '   — locker 47 opens right to 12, left to 30, right to 7;\n' +
    '   — from Station Square their way is Glass Street, then the Tanners’ Steps, then Lantern Lane, then Coopers’ Row, then Mill Street to Linden Square.\n' +
    '3. Rendezvous: Café Orion, Linden Square. The corner table under the clock.\n' +
    '4. When your contact asks after the linden, answer: “Only the one — and it has never flowered.”\n' +
    '5. Your half of the card, joined to theirs, says where to go next.\n' +
    '6. You carry the Signals chalk card. Do not lose it. In this city chalk is how people talk when they can’t.';
  var PAD_L = 'A page torn down the middle from one of the Directorate’s codebooks, good for a single week. Along the top margin, in Mila’s pencil: 6.8 · 00:00 · 04:00. Your half — the left — gives two figures for every letter from A to M:\n\n' +
    'A 47 · B 12 · C 83 · D 26 · E 61 · F 35 · G 90\nH 54 · I 18 · J 72 · K 39 · L 65 · M 21\n\nThe letters from N to Z are on the other half, with {them}.';
  var PAD_R = 'A page torn down the middle from one of the Directorate’s codebooks, good for a single week. Along the top margin, in Mila’s pencil: 6.8 · 00:00 · 04:00. Your half — the right — gives two figures for every letter from N to Z:\n\n' +
    'N 88 · O 43 · P 16 · Q 70 · R 29 · S 57 · T 92\nU 34 · V 76 · W 51 · X 68 · Y 23 · Z 85\n\nThe letters from A to M are on the other half, with {them}.';
  var PAD_OPEN = function (text) { return [{ if: 'solved:numbers', say: text }, { if: 'fired:hold:tune', say: text, do: 'puzzle:numbers' }, { say: text }]; };
  var NOTES_A = 'The top half of a page torn from Konrad’s notebook, in square capitals: WHERE WAS EVERYONE AT TWO — THE LIGHTS.\n' +
    '• The battery lamp was lit on the top floor.\n• In the parlor, a candle was already burning before the lights went out.\n• Whoever had the flashlight was down below stairs.\n' +
    'And in the margin: “Nobody at the front desk — my man rang the bell there a full minute at 2:05.”';
  var NOTES_B = 'The bottom half of a page torn from Konrad’s notebook, in square capitals: WHERE WAS EVERYONE AT TWO — THE PEOPLE.\n' +
    '• Rosa struck matches for herself.\n• Feliks was neither on the top floor nor in the parlor.\n• Ines never leaves the radio room on a broadcast night.\n' +
    'And in the margin: “Four of them awake in this house at two. Four places. Four lights.”';

  S.items = {
    orders_a: { name: 'Bureau orders', article: 'your', proper: false, nouns: 'orders, my orders, bureau orders, papers', desc: ORDERS_A },
    orders_b: { name: 'Signals orders', article: 'your', nouns: 'orders, my orders, signals orders, flimsy, papers', desc: ORDERS_B },
    card_left: { name: 'left half of a postcard', nouns: 'postcard, card, half card, left half, torn card, my half', desc: 'A hand-painted postcard, torn in a zigzag: your half shows the West end of the Linden Bridge in summer — lindens in flower along the railings, people strolling. The tear runs right through the middle of the bridge. On the back, half a line of small square handwriting that stops at the tear.' },
    card_right: { name: 'right half of a postcard', nouns: 'postcard, card, half card, right half, torn card, my half', desc: 'A hand-painted postcard, torn in a zigzag: your half shows the East end of the Linden Bridge in summer — lindens in flower, a girl with a parasol. The tear runs right through the middle of the bridge. On the back, half a line of small square handwriting that starts at the tear.' },
    postcard: { name: 'postcard of the bridge', nouns: 'postcard, card, whole card, bridge card', clue: 'card', desc: 'The two halves fit like teeth. The whole Linden Bridge in summer: both banks, lindens in flower, and in the middle of the bridge — where the gate is now — the tear, mended with your thumbs. On the back, in small square handwriting:\n“Hotel Aurora, on the embankment. Ask the night porter about the spring tour. — K.”' },
    overcoat: { name: 'dark overcoat', nouns: 'overcoat, coat, dark coat, my coat', desc: 'Your own Bureau overcoat: dark wool, long, deep pockets, utterly forgettable — which is the point. A man who has seen you in it would know it again.' },
    fur_hat: { name: 'fur hat', nouns: 'hat, fur hat, cap', desc: 'A big gray fur hat with flaps, Signals Office issue for winter postings. It hides a face better than any disguise.' },
    viewer: { name: 'pocket viewer', nouns: 'viewer, pocket viewer, microfilm viewer', desc: 'A Signals Office microfilm viewer the size of a cigarette case: a slot for the film, a little mirror to catch the light — and an empty ring where the lens should be. The lens, your briefing said, travels with the other courier.' },
    chalk_card: { name: 'chalk alphabet', nouns: 'chalk card, alphabet, chalk alphabet, signals chalk, chalk', desc: 'A Signals Office field card, worn soft: the chalk alphabet. Letters as little angles and boxes — A to I in the cells of a tic-tac-toe grid, J to R the same with a dot, S to V in the arms of an X, W to Z the same with a dot. Every service in Velde uses chalk; this alphabet is the Signals Office’s.' },
    lens: { name: 'jeweler’s lens', nouns: 'lens, loupe, eyeglass, jewelers lens', desc: 'A small, very good lens in a brass ring, wrapped in a velvet roll — the Bureau’s half of a microfilm reader. On its own it makes your thumb look like a plowed field.' },
    velde_map: { name: 'map of Velde', nouns: 'map, city map, velde map', desc: 'A folded street plan of Velde West. The river Aul runs down the right-hand edge, and everything past it is printed in gray with no names at all. Linden Square is in the middle; the Aurora on the embankment; the Linden Bridge marked with a small black bar across it.' },
    pad_left: { name: 'left half of Mila’s pad', nouns: 'pad, left half, codebook, pad page, page', desc: PAD_OPEN(PAD_L) },
    pad_right: { name: 'right half of Mila’s pad', nouns: 'pad, right half, codebook, pad page, page', desc: PAD_OPEN(PAD_R) },
    notes_a: { name: 'top of Konrad’s page', nouns: 'notes, page, konrads notes, notebook page, statements', desc: [{ if: 'solved:alibi', say: NOTES_A }, { say: NOTES_A, do: 'puzzle:alibi' }] },
    notes_b: { name: 'bottom of Konrad’s page', nouns: 'notes, page, konrads notes, notebook page, statements', desc: [{ if: 'solved:alibi', say: NOTES_B }, { say: NOTES_B, do: 'puzzle:alibi' }] },
    groups_sheet: { name: 'sheet of figures', nouns: 'figures, groups, sheet, log sheet, numbers', desc: [{ if: 'solved:numbers', say: 'The figures from four o’clock, in your own hurried pencil — and under them, decoded: LINDEN · NOT RECEIVED · FIND HER.' }, { say: 'The figures from four o’clock, in your own hurried pencil, in pairs:\n65 18 88 26 61 88 / 88 43 92 / 29 61 83 61 18 76 61 26 / 35 18 88 26 / 54 61 29', do: 'puzzle:numbers' }] },
    crank: { name: 'winding handle', nouns: 'handle, crank, winding handle, iron handle', desc: 'An iron crank handle, worn bright where a hand holds it, with a square socket on the end. It fits a dumbwaiter hatch.' },
    canister: { name: 'film canister', nouns: 'canister, film, microfilm, film canister, strip', desc: 'A tiny aluminum canister. Inside, coiled tight, a strip of microfilm — dozens of frames, each smaller than your fingernail, too dense to read against any window. It wants a lens, and a light from below.' },
    mila_note: { name: 'Mila’s note', nouns: 'note, milas note, folded note', clue: 'mila_note', desc: 'A note folded small, in a quick slanting hand:\n“For the train and the plane. Read the film where pictures are made, and you’ll know why I ran. Then come where the stars are kept, when the lamps are lit. The dome turns for two. — M.”' },
    reader: { name: 'microfilm reader', nouns: 'reader, microfilm reader, viewer, lens', desc: 'The Signals viewer with the Bureau’s lens screwed into its ring: two halves of a reader, made whole. It needs a strong light behind the film.', verbs: { use: [{ if: 'in:darkroom light_on !film_read', do: 'hold:film:lens', say: 'You bend over the light table with the reader to your eye, ready.', see: '{me} bends over the light table with the reader to their eye.' }, { say: 'You need the film, and a strong light from below it.' }] } },
    master_key: { name: 'master key', nouns: 'key, master key, heavy key', desc: 'A heavy old key from Feliks’s watch chain. It opens every door in the Aurora, Feliks says, and he has never once used it on Madam’s.' },
    rope: { name: 'coil of rope', nouns: 'rope, coil, coil of rope', desc: 'Thirty yards of tarred rope from under Kasia’s stall. “Nobody goes on the Aul alone,” she said. “One ties on, one walks.”' },
    flash_note: { name: 'scribbled flashes', article: 'some', nouns: 'flashes, scribble, dots, dashes, morse', desc: [{ if: 'solved:answer', say: 'Your scribble from the boathouse, and under it, read out: HERE ALWAYS — T.' }, { say: 'What the far bank’s lamp said, scribbled on your cuff and then on a scrap of paper: long and short flashes.', do: 'puzzle:answer' }] }
  };

  // ================================================================ FEATURES
  var EXAMINE_PUZZLE = function (pid, text) { return [{ if: 'solved:' + pid, say: text }, { do: 'puzzle:' + pid }]; };
  var SIT = [
    { if: 'ch=0 isA', do: 'hold:recognize:parole', say: 'You sit at the corner table under the clock, facing the door, and wait.', see: '{me} sits down at the corner table under the clock.' },
    { if: 'ch=0', do: 'hold:recognize:countersign', say: 'You sit at the corner table under the clock, facing the door, and wait.', see: '{me} sits down at the corner table under the clock.' },
    { say: 'You sit at the corner table for a while. The tea is good and much too sweet.' }
  ];
  var DROP = [
    { if: 'drop_done', say: 'The little hollow under the black king’s square is empty now. Emil’s game stands exactly as it was.' },
    { if: '!ttalking:emil', say: 'You reach toward the board — and Emil is there before your fingers touch a piece, gentle and absolutely firm.\n@emil: Not the board, please. Anything in the shop, but not the board.\n(One of you will have to keep him busy.)' },
    { if: '!solved:chalk2', say: 'Sixty-four squares, thirty-odd dusty pieces, and no time to try them all. Mila will have said which, somewhere.' },
    { do: 'set:drop_done give:canister give:mila_note clue:drop sfx:click', say: 'While {them} keeps Emil talking, you lift the black king. Its square is a little wooden lid; under the lid, a hollow no bigger than a matchbox. Inside: a film canister, and a note folded small. You set the king back exactly where it stood.', see: '{me} lifts the black king, takes something from beneath it, and sets it back as if nothing happened.' }
  ];
  var DUMB_RIDE = [
    { if: '!hatch_open', say: 'The hatch is shut, and its socket is empty: the winding handle has been taken away.' },
    { if: 'laundry_open', say: 'You’ve been down that way already. The stairs are quicker now.' },
    { do: 'hold:dumbwaiter:ride', say: 'You fold yourself into the dumbwaiter box — knees to your chin, the way she must have — and grip the edges.', see: '{me} folds into the dumbwaiter box, knees to chin.' }
  ];
  var DUMB_HAUL = [
    { if: '!hatch_open', say: 'There’s no rope to get at until the hatch is open.' },
    { if: 'laundry_open', say: 'You’ve been down that way already. The stairs are quicker now.' },
    { do: 'hold:dumbwaiter:haul', say: 'You take the rope in both hands and brace a foot against the wall. It burns already.', see: '{me} takes the dumbwaiter rope in both hands and braces.' }
  ];
  var CRANK_E = [{ if: 'dome_open', say: 'The dome has turned. The hatch above the stair stands open.' }, { if: 'ch>=4', do: 'hold:dome:east', say: 'You throw your weight on the east crank. It moves an inch, two, and the dome groans overhead — then stops dead. It turns for two.', see: '{me} heaves on the east crank.' }, { say: 'The east crank won’t move on its own — and something tells you this isn’t the hour for it.' }];
  var CRANK_W = [{ if: 'dome_open', say: 'The dome has turned. The hatch above the stair stands open.' }, { if: 'ch>=4', do: 'hold:dome:west', say: 'You throw your weight on the west crank. It moves an inch, two, and the dome groans overhead — then stops dead. It turns for two.', see: '{me} heaves on the west crank.' }, { say: 'The west crank won’t move on its own — and something tells you this isn’t the hour for it.' }];
  var GLASS = [
    { if: 'solved:lamps !fired:hold:signal', do: 'hold:signal:glass', say: 'You put your eye to the cold brass and swing the telescope until the far bank’s customs house fills it: a dark face of windows, and one burning. You wait for it to speak.', see: '{me} puts an eye to the telescope and goes very still.' },
    { if: 'fired:hold:signal', say: 'The customs house window is dark again. Back across the ice, the Aurora’s salon windows are only windows.' },
    { say: 'You swing the old telescope west: the Aurora’s whole river face, close enough to read the gilt sign — the five tall salon windows dark on the ground floor, room nine’s corner window above them. Then east: the customs house, every window dark but one.' }
  ];
  var TABLE_HOLD = [
    { if: 'film_read', say: 'The frames are read. The light table hums to itself.' },
    { if: '!light_on', say: 'The light table is dark. Something between it and the wall plug is wrong.' },
    { if: 'has:canister', do: 'hold:film:strip', say: 'You uncoil the film onto the glass and hold it flat with your fingertips. The frames light up — rows of tiny gray squares. Too small to read without a lens.', see: '{me} holds a strip of film flat on the glowing glass.' },
    { if: 'has:reader', do: 'hold:film:lens', say: 'You bend over the light table with the reader to your eye, ready.', see: '{me} bends over the light table with the reader to their eye.' },
    { say: 'The light table glows. It wants a film on it and a lens over it.' }
  ];
  var LAMPS_HOLD = [
    { if: 'fired:hold:signal', say: 'The signal is sent and answered. You let the switches be.' },
    { if: 'solved:lamps', do: 'hold:signal:switch', say: 'You keep your hand flat on the switch panel, holding the call sign steady in the windows. Out on the ice, {them} should be watching.', see: '{me} holds the switch panel steady.' },
    { if: 'plan', do: 'puzzle:lamps' },
    { say: 'Five brass switches for five lamps. You could light them — but to say what, and to whom?' }
  ];

  S.features = {
    // ---- the way in
    lockers: { room: 'concourse', name: 'baggage lockers', nouns: 'locker, lockers, locker 47, 47, dial, combination', chipLabel: 'Locker 47', desc: EXAMINE_PUZZLE('locker', 'Locker 47 hangs open and empty.'), verbs: { open: EXAMINE_PUZZLE('locker', 'It’s open.'), turn: EXAMINE_PUZZLE('locker', 'It’s open.'), unlock: EXAMINE_PUZZLE('locker', 'It’s open.') } },
    dep_board: { room: 'concourse', name: 'departures board', nouns: 'board, departures, departures board', chip: false, desc: 'The board clicks through its destinations — all of them north, all of them tomorrow. On the arrivals side, one line has stopped flickering: TESSEL FIELD · NIGHT MAIL · LANDED 23:05.' },
    street_signs: { room: 'station_square', name: 'street signs', nouns: 'signs, streets, street signs, street names, names', chipLabel: 'The streets', desc: EXAMINE_PUZZLE('route', 'You know your way now: Glass Street, the Tanners’ Steps, Lantern Lane, Coopers’ Row, Mill Street.') },
    linden_tree: { room: 'mill_street', name: 'linden tree', nouns: 'linden, tree, ribbon, linden tree', desc: 'An old linden, bare for the winter, its bark gray and folded like an elephant’s knee. The white ribbon on its lowest branch is new. It is the only tree in the street — the only one, you suspect, in a good many streets.' },
    mail_plane: { room: 'airfield', name: 'mail plane', nouns: 'plane, mail plane, airplane', chip: false, desc: 'A small silver mail plane with a tarpaulin over its nose, ticking as it cools. It flies out again on exchange morning, at eight.' },
    word_lock: { room: 'field_hut', name: 'word-lock', nouns: 'lock, word lock, word-lock, padlock, wheels, gate, field gate, chain', chipLabel: 'The word-lock', desc: EXAMINE_PUZZLE('fieldgate', 'The word-lock hangs open on its chain.'), verbs: { open: EXAMINE_PUZZLE('fieldgate', 'It’s open.'), unlock: EXAMINE_PUZZLE('fieldgate', 'It’s open.'), turn: EXAMINE_PUZZLE('fieldgate', 'It’s open.') } },
    duty_man: { room: 'field_hut', name: 'sleeping duty man', nouns: 'man, duty man, sleeper, guard', chip: false, desc: 'He breathes slowly under his cap. On his knee, a newspaper folded to the crossword, every square filled in with the same letter.', verbs: { wake: 'He says “Ember,” quite clearly, and goes on sleeping. Or possibly he says “remember.”', talk: 'He sleeps on.' } },
    punch: { room: 'field_stop', name: 'ticket punch', nouns: 'punch, ticket, tickets, ticket punch, rack', chipLabel: 'The ticket punch', desc: EXAMINE_PUZZLE('ticket', 'Your ticket has its three holes.'), verbs: { 'use:w_linden_square_blank_ticket': [{ if: 'ticket_punched', say: 'It has its hole. One is plenty for a ticket that is not going anywhere.' }, { do: 'set:ticket_punched sfx:click', say: 'You put the blank ticket between the jaws of the punch, on its chain, and squeeze. Click. Where the first circle was there is a clean round hole, and a speck of buff card goes down into the snow.' }], use: EXAMINE_PUZZLE('ticket', 'Your ticket has its three holes.'), take: EXAMINE_PUZZLE('ticket', 'Your ticket has its three holes.'), push: EXAMINE_PUZZLE('ticket', 'Your ticket has its three holes.') } },
    // ---- old Velde
    corner_table: { room: 'cafe_orion', name: 'corner table', nouns: 'table, corner, corner table, chair', chipLabel: 'Sit at the corner table', chipCmd: 'sit at corner table', desc: 'A small round table under the clock, two chairs facing the door. A glass of tea someone ordered and never drank has gone cold on it.', verbs: { sit: SIT, use: SIT } },
    orion_clock: { room: 'cafe_orion', name: 'clock', nouns: 'clock, orion, hunter', chip: false, desc: 'The winter hunter painted across the clock face: his belt of three stars at the center, his raised arm at twelve. It is a few minutes slow, like everything else in Velde.' },
    stump: { room: 'linden_square', name: 'linden stump', nouns: 'stump, linden, fence, railings', chip: false, desc: 'A stump as wide as a cart, fenced in iron. A brass plate on the fence: THIS LINDEN WAS PLANTED THE YEAR THE BRIDGE WAS BUILT. Somebody has scratched under it, very small: AND FELLED THE YEAR IT CLOSED.' },
    tail: { room: ['linden_square', 'market', 'cathedral'], if: 'tail_on !tail_lost', name: 'man in a gray coat', nouns: 'man, gray coat, tail, man in gray coat, stranger', chipLabel: 'The man in the gray coat', desc: 'A man in a good gray coat and a gray hat, reading a shop window with great interest. He was at the tram stop, too, and in the market before that. He never looks at you, which is how you know.' },
    chess_board: { room: 'bookshop', name: 'chessboard', nouns: 'chess, board, chessboard, chess board, game, pieces, window', desc: 'A game fifteen years old, Emil says, by letter. White has castled long ago; black’s king sits a little exposed, in a ring of dust where nobody has touched the board but Emil. The squares are inlaid wood — and one of them, under the black king, sits a hair higher than the rest.', verbs: { search: DROP, open: DROP, take: DROP, push: DROP, pull: DROP } },
    black_king: { room: 'bookshop', if: 'ch>=3', name: 'black king', nouns: 'king, black king, piece', chip: false, desc: 'A black wooden king with a chipped cross. It stands on a square that is not quite flush with the others.', verbs: { take: DROP, boost: DROP, push: DROP, pull: DROP, turn: DROP, open: DROP, search: DROP } },
    chalk_ring: { room: 'back_alley', if: 'ch>=3', name: 'ring of chalk letters', nouns: 'chalk, ring, letters, chalk ring, mark, back door', chipLabel: 'The chalk ring', desc: EXAMINE_PUZZLE('chalk2', 'The ring of chalk on the bathhouse door says BLACK KING, once you know where it starts.') },
    laundry_coat: { room: 'bath_hall', if: 'ch>=3', name: 'gray laundry coat', nouns: 'laundry coat, hook, smock', chipLabel: 'The laundry coat', clue: 'laundry_coat', desc: 'A gray cotton laundry coat on a hook by the door, AURORA stitched small inside the collar. Too thin for this weather. Whoever came in wearing it went out wearing something else — and on the inside of the collar, in chalk, a tiny arrow pointing down: back door.' },
    candles: { room: 'cathedral', name: 'candle stand', nouns: 'candles, candle, candle stand, stand', desc: [{ if: 'ch=3', say: 'Most of the candles are stubs from other people’s mornings. One is new and burning tall: Feliks’s.' }, { say: 'An iron stand of small candles for the dead and the far away, most burned down to nothing. In Velde the two are often the same people.' }] },
    photo_wall: { room: 'studio', name: 'exchange-day photographs', nouns: 'photographs, photos, wall, pictures, exchange, faces', desc: [{ if: 'caught:photos', say: 'A hundred exchange mornings. In every picture the camera looks past the gate at the far side, where the waiting families stand — and in a good many of them, Sasha has drawn a small careful circle around one man’s face or another — a different man every time — then crossed it out.' }, { say: 'A hundred exchange mornings: the gate, the white river, the sentries — and the far side, always the far side, where the families wait. No captions. No newspaper stamps.' }] },
    glass_plate: { room: 'studio', name: 'cracked glass plate', nouns: 'plate, glass plate, cracked plate, negative, old picture', chipLabel: 'The cracked plate', desc: [{ if: 'solved:photo', say: 'Sasha’s father’s glass plate, its nine pieces fitted back together in a frame: the bridge the night before it closed, and a young couple at the railing, she with white flowers.' }, { if: 'met:sasha', do: 'puzzle:photo' }, { say: 'A glass photographic plate in nine pieces in a shallow box. Sasha will know what it is.' }] },
    cables: { room: 'darkroom', name: 'tangle of cables', nouns: 'cables, wires, wiring, tangle, plug, cable', chipLabel: 'The cables', desc: EXAMINE_PUZZLE('cables', 'The cables run clean from the plug to the light table now.') },
    light_table: { room: 'darkroom', name: 'light table', nouns: 'light table, table, glass, light', chipLabel: 'The light table', desc: [{ if: 'light_on', say: 'A sheet of milky glass, lit white from beneath. Lay a film on it and look through a lens, and the smallest thing becomes readable.' }, { say: 'A sheet of milky glass with a lamp under it — dark. The cable from it disappears into Sasha’s tangle.' }], verbs: { hold: TABLE_HOLD, use: TABLE_HOLD, 'put:canister': TABLE_HOLD, 'use:canister': TABLE_HOLD, 'use:reader': TABLE_HOLD, 'put:reader': TABLE_HOLD } },
    // ---- castle hill
    owl: { room: 'castle_park', name: 'stone owl', nouns: 'owl, stone owl, statue, foot', desc: [{ if: 'obs_open', say: 'The stone owl watches the observatory door for you. The key is in the lock now.' }, { say: 'A stone owl as big as a child, worn smooth, with snow on its head. One of its feet is raised, as if it were about to step off the plinth — and the snow under that foot has been brushed away.' }], verbs: { search: [{ if: 'obs_open', say: 'Nothing else under the owl.' }, { if: 'ch>=3', do: 'set:obs_open sfx:key', say: 'Under the owl’s raised foot, on a loop of string: a long iron key. Somebody has used it recently — there’s no rust on the wards. It turns stiffly in the observatory door, and the door swings in.' }, { say: 'Nothing under the owl but old snow.' }], push: [{ say: 'The owl doesn’t move. Its raised foot, though, has room under it.' }], boost: [{ say: 'The owl doesn’t move. Its raised foot, though, has room under it.' }] } },
    crank_e: { room: 'observatory', name: 'east crank', nouns: 'east crank, east wheel, crank, wheel', chipLabel: 'Turn the east crank', chipCmd: 'turn east crank', desc: 'An iron wheel with a wooden handle, geared up into the dark. One of two.', verbs: { turn: CRANK_E, hold: CRANK_E, push: CRANK_E, pull: CRANK_E, use: CRANK_E } },
    crank_w: { room: 'observatory', name: 'west crank', nouns: 'west crank, west wheel, crank, wheel', chipLabel: 'Turn the west crank', chipCmd: 'turn west crank', desc: 'An iron wheel with a wooden handle, geared up into the dark. One of two.', verbs: { turn: CRANK_W, hold: CRANK_W, push: CRANK_W, pull: CRANK_W, use: CRANK_W } },
    atlas: { room: 'dome', name: 'star atlas', nouns: 'atlas, star atlas, book, blankets, thermos', chip: false, desc: 'A star atlas from Emil’s shop, open at the winter sky. In the margin, in pencil, in two different hands — one old, one young — the same stars have been ticked.' },
    // ---- the Aurora
    salon_windows: { room: 'hotel_steps', name: 'salon windows', nouns: 'windows, salon windows, salon, curtains', chip: false, desc: 'Five tall windows on the ground floor, to the right of the door, each with a lamp on a little table behind it. From the street the curtains look drawn. From the river, you suspect, they don’t.' },
    key_board: { room: 'lobby', name: 'key board', nouns: 'keys, key board, hooks, pigeonholes, key hooks', desc: [{ if: 'ch>=2', say: 'Fifty-one hooks behind the desk, fifty-one numbered keys, and a few extra hooks at the end with painted labels: LAUNDRY, ROOF, CELLAR, SALON. Every hook has its key but one. The SALON hook is empty — and has the shine of a hook that is often empty.', do: 'clue:key_hook' }, { say: 'Fifty-one hooks behind the desk, fifty-one numbered keys, and a few extra hooks at the end: LAUNDRY, ROOF, CELLAR, SALON.' }] },
    cage_lift: { room: 'lobby', name: 'cage elevator', nouns: 'lift, cage, cage lift, elevator, cage elevator', chip: false, desc: [{ if: 'ch=2', say: 'The elevator hangs dead between floors with the power off.' }, { say: 'A brass cage elevator with a folding gate. Feliks drives it like a tram.' }] },
    piano: { room: 'bar', name: 'piano', nouns: 'piano, upright, keys, sheet music, music', desc: [{ if: 'solved:song', say: 'Rosa’s sheet music still stands on the piano: THE LINDEN BRIDGE, in her hand.' }, { if: 'asked:rosa:bridge_song', do: 'puzzle:song' }, { say: 'An upright piano with cigarette burns along its lid and one sticking key. Some sheet music in a woman’s hand is propped on the stand.' }], verbs: { play: [{ if: 'solved:song', say: 'You pick out the first bars of the Linden Bridge again.[[rosa| Across the room, Rosa hums along without looking up.]]' }, { if: 'asked:rosa:bridge_song', do: 'puzzle:song' }, { say: 'You play a few chords. One key sticks. Nobody minds.' }] } },
    husband_photo: { room: 'parlor', name: 'framed photograph', nouns: 'photograph, photo, framed photograph, man, wing collar', chip: false, desc: 'A kind-faced older man in a wing collar, smiling as if someone just off the edge of the picture had said something gentle. Dorota’s husband. The frame is polished; the glass has no dust on it at all.' },
    writing_desk: { room: 'parlor', name: 'writing desk', nouns: 'desk, writing desk, drawer, ribbon', desc: 'A lady’s writing desk with a locked drawer. Caught in the drawer’s edge, so that a few inches hang out, is the end of a white silk ribbon — the narrow, scalloped kind that edges a bride’s veil.', clue: 'veil_ribbon', clueOnLook: true },
    salon_doors: { room: 'lobby', name: 'salon doors', nouns: 'salon doors, salon door, salon, winter salon, tall doors', chip: false, desc: [{ if: 'salon_open', say: 'The salon doors stand open on the cold.' }, { say: 'Two tall doors, locked. A cold draft breathes under them.' }], verbs: { 'unlock:master_key': [{ if: 'salon_open', say: 'It’s open.' }, { do: 'set:salon_open sfx:unlock', say: 'The master key turns as if it has always been waiting to. The salon doors open on cold air and the smell of dust and lamp oil.', see: '{me} unlocks the salon doors with a heavy old key.' }], 'use:master_key': [{ if: 'salon_open', say: 'It’s open.' }, { do: 'set:salon_open sfx:unlock', say: 'The master key turns as if it has always been waiting to. The salon doors open on cold air and the smell of dust and lamp oil.', see: '{me} unlocks the salon doors with a heavy old key.' }], open: [{ if: 'salon_open', say: 'They’re open.' }, { say: 'Locked.[[feliks| Madam keeps the key, Feliks says.| Madam keeps the key.]]' }] } },
    lamp_panel: { room: 'salon', name: 'switch panel', nouns: 'switches, switch, panel, switch panel, brass switches, lamps, lamp', chipLabel: 'The switches', desc: LAMPS_HOLD, verbs: { hold: LAMPS_HOLD, push: LAMPS_HOLD, turn: LAMPS_HOLD, use: LAMPS_HOLD, light: LAMPS_HOLD } },
    salon_lamps: { room: 'salon', name: 'five windows', nouns: 'windows, five windows, window, glass, shades', chip: false, desc: 'Five tall windows, five little tables, five fringed lamps. The lamp wicks have been trimmed — these are electric lamps, but each has an oil lamp beside it too, for the nights the power fails. The oil lamps have been filled recently. Through the glass: the ice, the marker poles, Mill Island, and the far bank’s customs house.' },
    carts: { room: 'laundry', name: 'laundry carts', nouns: 'carts, cart, laundry carts, baskets', chipLabel: 'The carts', desc: EXAMINE_PUZZLE('carts', 'The carts are pushed aside now, the stairs and the yard door clear.'), verbs: { push: EXAMINE_PUZZLE('carts', 'They’re clear.'), pull: EXAMINE_PUZZLE('carts', 'They’re clear.') } },
    fuse_box: { room: 'laundry', name: 'main switch', nouns: 'main switch, fuse box, fuses, switch box', desc: [{ if: 'ch>=3', say: 'The hotel’s main switch, back up where it belongs.' }, { say: 'The hotel’s main switch, a big knife switch in an iron box — pulled down to OFF by hand. Not a fuse; not the city. Somebody stood here and pulled it.', do: 'clue:fuse' }] },
    laundry_chalk: { room: 'laundry', if: 'ch>=2', name: 'chalk mark', nouns: 'chalk, mark, chalk mark, signs, angles', chipLabel: 'The chalk mark', desc: EXAMINE_PUZZLE('chalk1', 'In the Signals chalk, by the yard door: FIRST TRAM FOUR.') },
    shaft_bottom: { room: 'laundry', name: 'dumbwaiter shaft', nouns: 'dumbwaiter, shaft, hatch, box', chip: false, desc: 'The bottom of the dumbwaiter shaft, its box resting here now. The rope is polished bright where it runs over the pulley.' },
    cart_tracks: { room: 'service_yard', name: 'cart tracks', nouns: 'tracks, cart tracks, wheel, snow', chip: false, desc: [{ if: 'ch>=3', say: 'A single cart’s narrow tracks run from the laundry door out under the archway toward the market — and the tram stop at the corner.' }, { say: 'Snow, and coal dust, and the tracks of the laundry vans.' }] },
    door9: { room: 'corridor', if: 'ch=1', name: 'door of room nine', nouns: 'door, room nine, nine, door nine', chipLabel: 'Knock at room nine', chipCmd: 'knock on door', desc: 'A plain door with a brass 9. A line of lamplight under it. The bolt has been shot from inside.', verbs: { knock: [{ if: 'mila_open', say: 'The door is open.' }, { if: 'isA', do: 'hold:door9:a', say: 'You knock twice.' }, { do: 'hold:door9:b', say: 'You knock twice.' }] } },
    beds: { room: 'our_rooms', name: 'beds', nouns: 'bed, beds, quilt, quilts', chipLabel: 'Sleep', chipCmd: 'sleep', tap: 'look', desc: 'Two iron beds, two heavy quilts. After a night train and a night plane, they look like the most beautiful things in Velde.', verbs: { sleep: [{ if: 'ch>=2', say: 'Not now.' }, { if: 'isA', do: 'hold:sleep:a', say: 'You lie down under the quilt with your shoes off and your coat over the end of the bed.' }, { do: 'hold:sleep:b', say: 'You lie down under the quilt with your shoes off and your coat over the end of the bed.' }], sit: 'You sit on the edge of the bed. The springs say something rude.' } },
    bolt: { room: 'room9', if: 'ch>=2', name: 'bolt', nouns: 'bolt, door, frame, lock', clue: 'bolted', clueOnLook: true, desc: 'The bolt is still shot home in its keeper — but the keeper has been torn out of the splintered frame, where Konrad’s men put their shoulders to it. Nobody slid this bolt from outside. Whoever left room nine didn’t leave by the door.' },
    window9: { room: 'room9', name: 'window', nouns: 'window, windows, fire ladder, ladder, sill', desc: [{ if: 'ch>=2', say: 'The roof-side window stands open. Snow on the sill, smudged. Outside it an iron fire ladder climbs to the roof.' }, { say: 'Two windows: one on the roofs, one on the river. From the river window you can see straight down onto the snow in front of the hotel — and across the ice to the far bank.' }] },
    wallpaper: { room: 'room9', if: 'ch>=2', name: 'wallpaper', nouns: 'wallpaper, washstand, wall, paper, square', desc: [{ if: 'hatch_found', say: 'The square of new wallpaper is peeled back from the old hatch.' }, { say: 'Faded roses on the wallpaper, and behind the washstand one square of roses a shade brighter than the rest. Its edges are still damp with paste.' }], verbs: { search: [{ if: 'hatch_found', say: 'You’ve found what’s behind it.' }, { do: 'set:hatch_found clue:hatch', say: 'You pull the washstand out and peel the damp square back. Behind it: a small iron door in the wall, a service hatch with a square socket where a handle should go. The old dumbwaiter, down to the laundry.', see: '{me} pulls out the washstand and peels back a square of wallpaper. There’s a small iron door behind it.' }], pull: [{ if: 'hatch_found', say: 'Already peeled back.' }, { do: 'set:hatch_found clue:hatch', say: 'You pull the washstand out and peel the damp square back. Behind it: a small iron door in the wall, a service hatch with a square socket where a handle should go. The old dumbwaiter, down to the laundry.', see: '{me} pulls out the washstand and peels back a square of wallpaper. There’s a small iron door behind it.' }] } },
    hatch: { room: 'room9', if: 'hatch_found', name: 'dumbwaiter hatch', nouns: 'hatch, dumbwaiter, shaft, rope, iron door, box', chipLabel: 'The dumbwaiter', desc: [{ if: 'hatch_open', say: 'The hatch stands open on the shaft: a wooden box on a rope, big enough for trays of soup — or for one person, folded up small. The rope runs over a pulley and down into the dark.' }, { say: 'A small iron door with a square socket and no handle. Behind it, you can hear the shaft breathing: warm air from the laundry far below.' }], verbs: { 'use:crank': [{ if: 'hatch_open', say: 'It’s open.' }, { do: 'set:hatch_open sfx:creak', say: 'The handle fits the socket. Two turns, and the iron door swings open on the shaft: a wooden box on a rope.', see: '{me} fits an iron handle to the hatch and opens it.' }], 'put:crank': [{ if: 'hatch_open', say: 'It’s open.' }, { do: 'set:hatch_open sfx:creak', say: 'The handle fits the socket. Two turns, and the iron door swings open on the shaft: a wooden box on a rope.', see: '{me} fits an iron handle to the hatch and opens it.' }], 'turn:crank': [{ if: 'hatch_open', say: 'It’s open.' }, { do: 'set:hatch_open sfx:creak', say: 'The handle fits the socket. Two turns, and the iron door swings open on the shaft: a wooden box on a rope.' }], open: [{ if: 'hatch_open', say: 'It’s open.' }, { say: 'No handle. The socket is square and empty.' }], pull: DUMB_HAUL, hold: DUMB_HAUL, haul: DUMB_HAUL, climb: DUMB_RIDE, enter: DUMB_RIDE, ride: DUMB_RIDE } },
    tea_tray: { room: 'room9', name: 'tray', nouns: 'tray, tea, cup, soup, teapot', chip: false, desc: [{ if: 'ch>=2', say: 'Feliks’s midnight tray: a pot of tea and one cup, poured and not drunk. [[saucer|Under the saucer, the tray cloth|The tray cloth]] has a damp ring where something heavy and wet stood — a pair of boots, perhaps, brought in from the roof.' }, { say: '[[bowl|Soup, untouched, and tea.|Tea, untouched.]] Someone in this house wants her fed.' }] },
    receiver: { room: 'radio_room', name: 'receiver', nouns: 'radio, receiver, set, dial, tuning dial, wireless', chipLabel: 'The receiver', desc: [{ if: 'radio_tuned', say: 'The big receiver, set to 6.8. The needle shivers. Under the hiss, something waits.' }, { say: 'A big receiver with a tuning dial the size of a saucer, marked in megacycles. The needle rests on nothing in particular. (You can set the dial to a frequency.)' }], verbs: { set: function (ctx) { setDial(ctx); }, turn: [{ say: 'Set it to what? (Try: set dial to …)' }], hold: [{ if: 'radio_tuned ch=2 !solved:numbers', do: 'hold:tune:dial', say: 'You hold the dial between finger and thumb, nursing the needle against its drift. It wants to wander.', see: '{me} holds the tuning dial very still.' }, { if: 'radio_tuned', say: 'Nothing on 6.8 now but hiss.' }, { say: 'You hold the dial. It’s on nothing.' }], listen: [{ if: 'radio_tuned', say: 'Hiss, like snow falling on snow.' }, { say: 'Hiss, and far away, a dance band from somewhere warmer.' }] } },
    log_pad: { room: 'radio_room', name: 'log pad', nouns: 'log, log pad, pencil, logbook', chip: false, desc: 'Ines’s log: date, time, frequency, strength, in a tiny upright hand. Every night at midnight and four: 6.8, NUMBERS, STRENGTH 3. In the margin of some pages, little notes drawn on a staff.', verbs: { write: [{ if: 'radio_tuned ch=2 !solved:numbers', do: 'hold:tune:pencil', say: 'You take Ines’s sharp pencil and a clean sheet, and wait.', see: '{me} takes the pencil and waits over a clean sheet.' }, { say: 'There’s nothing to write down yet.' }], hold: [{ if: 'radio_tuned ch=2 !solved:numbers', do: 'hold:tune:pencil', say: 'You take Ines’s sharp pencil and a clean sheet, and wait.', see: '{me} takes the pencil and waits over a clean sheet.' }, { say: 'There’s nothing to write down yet.' }], use: [{ if: 'radio_tuned ch=2 !solved:numbers', do: 'hold:tune:pencil', say: 'You take Ines’s sharp pencil and a clean sheet, and wait.', see: '{me} takes the pencil and waits over a clean sheet.' }, { say: 'There’s nothing to write down yet.' }] } },
    prints: { room: 'roof', if: 'ch>=2', name: 'footprints', nouns: 'prints, footprints, tracks, steps, footsteps', clue: 'prints', clueOnLook: true, desc: 'One line of footprints in the roof snow, from the top of the fire ladder straight to the river edge of the roof — and none coming back. Small boots, a woman’s. Look closer: the heels are pressed in deep and sharp, the toes barely mark the snow, and each print sits a little too neatly on the one before.' },
    parapet: { room: 'roof', if: 'ch>=2', name: 'parapet', nouns: 'parapet, edge, roof edge, river edge', chipLabel: 'The roof edge', desc: 'A low stone parapet at the river edge of the roof, where the footprints stop. Beyond it, a long drop, and a narrow ledge two floors down that you can’t see from here without leaning right out.', verbs: { hold: [{ if: 'clue:ledge', say: 'You’ve seen what there is to see over the edge.' }, { do: 'hold:ledge:brace', say: 'You set your feet and take hold of the parapet, ready to be someone’s anchor.', see: '{me} braces against the parapet.' }], reach: [{ if: 'clue:ledge', say: 'You’ve seen what there is to see over the edge.' }, { do: 'hold:ledge:lean', say: 'You lean out over the parapet — and it’s too far. Not without someone holding on to you.', see: '{me} leans out over the parapet and thinks better of it.' }], climb: [{ say: 'Over the parapet? Not alone, and not tonight.' }] } },
    // ---- the river
    brazier: { room: 'embankment', name: 'brazier', nouns: 'brazier, chestnuts, stall, fire', chip: false, desc: 'A brazier glowing in a half-barrel, chestnuts splitting on the grate. The stall faces the Aurora’s river front across the road like a seat at the theater.' },
    mooring_ring: { room: 'embankment', name: 'mooring ring', nouns: 'ring, mooring ring, iron ring, parapet', chip: false, desc: 'An iron ring set into the embankment wall, worn by a century of ropes. A rope could be made fast to it.', verbs: { 'use:rope': [{ if: 'roped', say: 'The rope is fast to the ring already.' }, { do: 'hold:rope:anchor', say: 'You take a turn of the rope around the iron ring and brace, paying it out hand over hand.', see: '{me} makes the rope fast to the ring and braces.' }], 'put:rope': [{ if: 'roped', say: 'The rope is fast to the ring already.' }, { do: 'hold:rope:anchor', say: 'You take a turn of the rope around the iron ring and brace, paying it out hand over hand.', see: '{me} makes the rope fast to the ring and braces.' }], hold: [{ if: 'roped', say: 'The rope is fast to the ring already.' }, { if: 'held:rope', do: 'hold:rope:anchor', say: 'You take a turn of the rope around the iron ring and brace, paying it out hand over hand.', see: '{me} makes the rope fast to the ring and braces.' }, { say: 'You have nothing to tie to it.' }] } },
    ice_edge: { room: 'embankment', name: 'ice', nouns: 'ice, river, aul, frozen river, marker poles, poles', desc: [{ if: 'roped', say: 'The rope runs out along the marker poles to Mill Island.' }, { say: 'White, ribbed, groaning now and then. Marker poles stick up out of it in a line to Mill Island. Somebody walks that line every winter — roped.' }], verbs: { step: [{ if: 'roped', say: 'The rope is fixed. Just walk east.' }, { if: 'held:rope', do: 'hold:rope:walk', say: 'You knot the rope around your waist and put one foot on the ice, then the other. It holds — so far.', see: '{me} ties the rope around their waist and steps out onto the ice.' }, { say: 'The ice groans under your boot like a door in an empty house. Not unroped.' }] } },
    railing_flowers: { room: 'bridge_west', name: 'flowers on the railing', nouns: 'flowers, railing, white flowers, ironwork', chip: false, desc: 'White flower heads, brown at the edges, frozen to the ironwork — left from some earlier morning, and some morning before that. Someone ties them here with a bit of thread. The thread is always the same: white silk.' },
    sentry_hut: { room: 'bridge_west', name: 'sentry', nouns: 'sentry, hut, sentry hut, barrier', chip: false, desc: 'A young sentry in a long coat stamps his feet by a stove in a hut. He has the expression of someone who has been told never to look at the far side, and looks at it all the time.' },
    the_gate: { room: 'bridge_gate', name: 'the gate', nouns: 'gate, bars, grille, iron gate', chip: false, desc: 'Iron bars from rail to rail. In the middle, a narrow door in the bars, chained, which opens for a few minutes on exchange mornings and then shuts again for months.' },
    spyglass: { room: 'boathouse', name: 'brass telescope', nouns: 'telescope, spyglass, glass, brass telescope, tripod', chipLabel: 'Look through the telescope', chipCmd: 'look through telescope', desc: GLASS, verbs: { use: GLASS, hold: GLASS } },
    mill_wheel: { room: 'mill_island', name: 'mill wheel', nouns: 'wheel, mill wheel, mill', chip: false, desc: 'A great wooden wheel frozen into the river, its paddles bearded with ice.' }
  };

  // ================================================================ PEOPLE
  var GATE = { if: 'ch>=5', room: 'bridge_gate' };
  var BRIDGE = { if: 'ch>=5', room: 'bridge_west' };
  S.npcs = {
    konrad: {
      name: 'Konrad', title: 'head of Aurora Travel', art: 'konrad', suspect: true, nouns: 'konrad, chief, head, station chief, mr konrad',
      desc: 'A broad man in a gray turtleneck, his crew cut gone white at the temples, heavy brows, an old pale scar across one cheekbone. He runs Aurora Travel, which sells no travel at all, and looks at every room as if he were counting its exits.',
      loc: [GATE, { if: 'ch=2 !konrad_back', room: 'room9' }, { room: 'konrad_office' }],
      greet: [
        { if: 'finale', say: '@konrad: Not yet. Not until we have a name.' },
        { if: 'ch=1 !konrad_briefed', do: 'set:konrad_briefed clue:konrad_plan', say: '@konrad: The spring tour. Good. Sit down, both of you, and I’ll tell you why two services have sent me two strangers.\n@konrad: Two nights ago a young woman walked across the frozen Aul from the far bank. Her name is Mila. Until the moment she stepped onto the ice, she was a cryptographer in the Directorate’s cipher bureau. She says she has brought proof that the Directorate has a source here in Velde West — has had one for fifteen years. Codename LINDEN.\n@konrad: She won’t give it to me. She won’t give it to anyone who belongs to only one service, because she doesn’t know which service LINDEN belongs to. Hence the train and the plane: one of you from the Bureau, one from the Signals Office, each carrying half of what it takes to read what she brought.\n@konrad: She’s in room nine, on the floor below. The exchange is the morning after next, at first light, and the mail plane takes her out that same morning. Until then she is my guest, and this house is my house.\n@konrad: Knock together; she won’t open to one of you. And then meet the household — all of them. If LINDEN is in Velde West, I would very much like to know whether LINDEN is under my roof.' },
        { if: 'ch=1', say: '@konrad: Room nine, the floor below. Knock together. Then the household.' },
        { if: 'ch=2 !notes_given', do: 'set:notes_given hand:A:notes_a hand:B:notes_b', say: '@konrad: The lights went at two. My man was at the front desk at five past and nobody came. At half past I had the door broken in. Bolted on the inside, the window open, prints on the roof going one way. She’s gone.\n@konrad: I’ve spoken to everyone who was awake in this house at two. Four of them. Here —\nHe tears a page out of his notebook, then tears it in half again, and hands one half to each of you.\n@konrad: Your services wanted everything split. They can have it split. Between the two halves you’ll find where everyone was.' },
        { if: 'ch=2', say: '@konrad: Find her. Before the people across the river do.' },
        { if: 'ch=3', say: '@konrad: One day. The exchange is tomorrow at first light, and the plane goes at eight. If she isn’t found by then, she isn’t on it.' },
        { if: 'ch=4', say: '@konrad: It’s dark again. Wherever you’re going tonight, go quietly.' },
        { say: '@konrad: Well?' }
      ],
      topics: {
        mila: { label: 'Mila', if: 'ch<=2', nouns: 'mila, woman, cryptographer, defector, her', rules: [{ if: 'ch=2', say: '@konrad: Twenty-four years old, six years in their cipher bureau, and she walked across a mile of ice in the dark. She is braver than anyone in this building, and now she is somewhere out there in it. In my city. On my watch.' }, { say: '@konrad: Twenty-four years old, six years in their cipher bureau, and she walked across a mile of ice in the dark. She trusts nobody. In her position I wouldn’t either.' }] },
        linden: { label: 'LINDEN', if: 'ch>=1', nouns: 'linden, source, mole, spy, codename', say: '@konrad: Fifteen years of reports to the far bank, Mila says, and not one of them by radio — we listen to every radio in this city — and not one by courier. We search every courier. So how? That’s the question that keeps me up.' },
        household: { label: 'The household', if: 'ch=1', nouns: 'household, people, staff, house, everyone, who', say: '@konrad: Dorota owns the hotel — a widow; her parlor is off the lobby. Feliks, the night porter, has been here since before the bridge closed. Ines runs my radio room, next door. Rosa sings in the bar, and Sasha the photographer drinks in it. And Kasia sells chestnuts on the embankment, which in this city makes her the best-informed woman alive. Meet them. Watch them.' },
        exchange: { label: 'The exchange', if: 'ch>=1', nouns: 'exchange, bridge, gate, first light, negotiator, teodor', do: 'clue:negotiator', say: '@konrad: A few times a year the gate in the middle of the Linden Bridge opens at first light, for a few minutes. Letters, parcels, the old, the sick, the occasional prisoner — and always the same man on the far side to do the talking: Teodor, the Directorate’s negotiator. Gray hat, gray scarf, never late, never raises his voice. I have been standing across those bars from him for fifteen years.' },
        bridge: {
          label: 'The night the bridge closed', if: 'ch>=2', nouns: 'bridge closed, closing, night, gate, before, history, posting',
          rules: [
            { if: 'konrad_truth', say: '@konrad: I’ve told you. I was nineteen, and I shut the gate.' },
            { lie: 'bridge', tell: 'When Konrad says it, he comes to attention without knowing it — heels together, chin up — like a very young soldier being asked a question by a general.', say: '@konrad: Before my time, I’m afraid. I never stood at that gate until this posting. I know it from the files.' }
          ]
        },
        gate: {
          label: 'Who shut the gate?', if: 'caught:bridge', nouns: 'shut, who shut, lieutenant, soldier, gate',
          do: 'set:konrad_truth clue:konrad_gate',
          say: '@konrad: …You watch people closely, the pair of you. Fine. I was nineteen. A lieutenant of engineers, the youngest they had. They gave me the order at midnight, and the chain and the padlock, and I walked out to the middle of the bridge and I shut it. There was a wedding the next day. Half the guests were on the wrong side. I have been standing at that gate one way or another ever since.\n@konrad: That is not a secret anyone would kill for. It is just one I don’t say out loud.'
        },
        night: { label: 'Last night', if: 'ch=2', nouns: 'last night, night, two, lights, alibi, where were you', say: '@konrad: Here, in this house, at my desk upstairs, writing a report I will now have to rewrite. When the lights went I took a flashlight down the stairs and found nobody at the front desk. Then the door, then the roof.' },
        tail: { label: 'The man in the gray coat', if: 'clue:tail', nouns: 'gray coat, tail, follower, man, shadow', rules: [{ if: 'tail_lost', say: '@konrad: …He was mine. I apologize. I have one rule in this city — trust nobody I didn’t recruit — and I didn’t recruit you. He says you lost him with a hat. He is very embarrassed.' }, { say: '@konrad: Gray coats are very popular in Velde this winter.' }] },
        notes: { label: 'Your notes', if: 'ch=2 notes_given', nouns: 'notes, notebook, page, statements, alibis', say: '@konrad: Four people awake at two: Feliks, Dorota, Rosa, Ines. Four places, four lights. Each of you has half of what they told me. Put the halves together.' }
      },
      shows: {
        postcard: { say: '@konrad: My handwriting. Your services each got a half. If one half had gone astray, the other would be useless — that was the idea.' },
        lie_bridge: { do: 'set:konrad_truth clue:konrad_gate', say: '@konrad: …So you saw that. Fine. I was nineteen, a lieutenant of engineers. They gave me the order at midnight, the chain and the padlock, and I shut the gate. There was a wedding the next day; half the guests were on the wrong side. That is not a secret anyone would kill for. It is just one I don’t say out loud.' },
        alibis: { say: '@konrad: Feliks in the laundry. With a flashlight. When he swore to me he never left his desk.' },
        film_names: { say: '@konrad: Fifteen years. By lamplight. And I sat up there listening to every radio in the city.' },
        '*': { say: '@konrad: Hm. Keep it. Show it to someone it means something to.' }
      },
      bye: { say: '@konrad: Go on.' }
    },

    feliks: {
      name: 'Feliks', title: 'the night porter', art: 'feliks', suspect: true, nouns: 'feliks, porter, night porter, old man',
      desc: 'An old man with a magnificent white mustache, a porter’s cap with gold braid, and a jacket buttoned to the throat. A brass badge on his chest reads AURORA. He moves through the hotel without a sound, as if he were part of the building.',
      loc: [BRIDGE, { if: 'ch=3', room: 'cathedral' }, { room: 'lobby' }],
      greet: [
        { if: 'finale', say: '@feliks: I came to see her off. I’ve seen a great many people off from this bridge.' },
        { if: 'ch=3', say: 'Feliks is lighting a candle at the iron stand. He doesn’t turn around.\n@feliks: Morning. I come here after a night shift. Old habit.' },
        { if: 'ch=0', say: '@feliks: Good evening.' },
        { if: 'feliks_ok', say: '@feliks: Can I help you?' },
        { say: '@feliks: Good evening. Can I help you?' }
      ],
      topics: {
        tour: { label: 'The spring tour', if: 'ch>=1 !feliks_ok', nouns: 'spring tour, tour, spring, travel', do: 'set:feliks_ok', say: '@feliks: The spring tour. Of course. Aurora Travel is on the top floor — the stairs are behind me. Mr. Konrad is expecting you. Your rooms are seven and eight, on the second floor; I’ve lit the stoves.' },
        hotel: { label: 'The Aurora', nouns: 'hotel, aurora, house, building', say: '@feliks: Fifty-one rooms, one elevator, and the only salon in Velde with five windows on the river. I came here as a bellboy the summer I turned fourteen. I’ve been here ever since. People leave; the hotel stays.' },
        madam: { label: 'Madam', if: 'ch>=1', nouns: 'madam, dorota, owner, widow', say: '@feliks: Madam Dorota has kept this house since her husband died — six winters ago now. A good man. She keeps it as he liked it, to the last teaspoon. Except the salon. Madam keeps the salon herself.' },
        mila: { label: 'The guest in nine', if: 'ch=1', nouns: 'mila, guest, nine, room nine, woman', say: '@feliks: I take her trays up. She doesn’t eat much. She has a face I feel I ought to know.' },
        night: { label: 'Last night', if: 'ch=2', nouns: 'last night, night, two, lights, alibi, where were you, desk', say: '@feliks: At my desk. All night. Where else would the night porter be?' },
        dumbwaiter: {
          label: 'The dumbwaiter', if: 'ch=2 clue:hatch !feliks_admits', nouns: 'dumbwaiter, hatch, shaft, rope, handle, crank',
          rules: [{ lie: 'dumbwaiter', tell: 'As he answers, Feliks turns his hands palm-down on the desk — but not before you’ve seen his palms: two raw red stripes across each one. Rope burns, fresh ones.', say: '@feliks: The old dumbwaiter? That’s been painted shut since before the war. The handle went for scrap years ago.' }]
        },
        truth: {
          label: 'What really happened at two', if: 'ch=2 caught:dumbwaiter|clue:alibis !feliks_admits', nouns: 'truth, really, laundry, flashlight, rope burns, hands, switch',
          do: 'set:feliks_admits give:crank clue:feliks_truth',
          say: 'Feliks looks at his hands for a long moment. Then he takes off his cap and sets it on the desk, which you sense he has not done in front of a guest in fifty years.\n@feliks: Her father and I were boys together, on this bank, before the bridge closed. He was the astronomer up on Castle Hill — he used to let me look through the big telescope. She has his face. I knew it the moment she came in off the ice.\n@feliks: At ten to two she rang down. She was white as paper. She said, “Someone in this house just told the far bank which room I’m in,” and she wouldn’t say how she knew. So I went down to the laundry and pulled the main switch, and I let her down the dumbwaiter on the rope, the way we used to send down the soup. The prints on the roof were her idea — she walked backwards to the edge in her own boots, and came back down the ladder on her toes.\n@feliks: I don’t know where she went. She wouldn’t tell me, so nobody could make me tell. Here —\nHe takes an iron crank handle from under the desk and gives it to you.\n@feliks: She left chalk down there, she said, for whoever could read it.'
        },
        key: {
          label: 'The salon key', if: 'plan !held:master_key !salon_open', nouns: 'salon key, key, salon, master key, winter salon',
          do: 'give:master_key',
          say: '@feliks: Madam keeps the salon key herself, on her own ring. She always has.\nHe looks at you, then unhooks a heavy old key from his watch chain.\n@feliks: A porter’s master key opens every door in this house. I have never once used it on hers. If Miss Mila needs that room opened, then I suppose tonight I have.'
        },
        father: { label: 'Mila’s father', if: 'feliks_admits', nouns: 'father, astronomer, observatory, castle hill, boys', say: '@feliks: He kept the observatory on Castle Hill. The night the bridge closed he was over on the far side at a lecture, and he never got back. He kept the key under the stone owl in the park, so I could let myself in and look at the moon. I expect it’s still there. Owls don’t move.' },
        photo: { label: 'The bridge photograph', if: 'clue:old_photo !clue:photo_named', nouns: 'photograph, photo, plate, couple, picture', say: '@feliks: Show it to me, then. My eyes aren’t what they were.' }
      },
      shows: {
        lie_dumbwaiter: [{ if: '!feliks_admits', do: 'set:feliks_admits give:crank clue:feliks_truth', say: 'Feliks looks at his own hands. Then he takes off his cap.\n@feliks: Yes. Rope burns. Her father and I were boys together, before the bridge closed — the astronomer on Castle Hill. She has his face. At ten to two she rang down, white as paper: “Someone in this house just told the far bank which room I’m in.” So I pulled the main switch in the laundry and let her down the dumbwaiter on the rope. The prints on the roof were her idea; she walked backwards to the edge in her own boots.\n@feliks: I don’t know where she went. She wouldn’t tell me, so nobody could make me tell.\nHe gives you an iron crank handle from under the desk.\n@feliks: She left chalk down there, she said, for whoever could read it.' }, { say: '@feliks: I’ve told you all of it now. I’d tell you more if there were more.' }],
        alibis: [{ if: '!feliks_admits', do: 'set:feliks_admits give:crank clue:feliks_truth', say: 'Feliks reads it twice. Then he takes off his cap.\n@feliks: The laundry. With a flashlight. Yes. Her father and I were boys together, before the bridge closed — the astronomer on Castle Hill. She has his face. At ten to two she rang down, white as paper: “Someone in this house just told the far bank which room I’m in.” So I pulled the main switch and let her down the dumbwaiter on the rope. The prints on the roof were her idea; she walked backwards to the edge.\n@feliks: I don’t know where she went. She wouldn’t tell me, so nobody could make me tell.\nHe gives you an iron crank handle from under the desk.\n@feliks: She left chalk down there, she said, for whoever could read it.' }, { say: '@feliks: I’ve told you all of it now. I’d tell you more if there were more.' }],
        old_photo: { do: 'clue:photo_named', say: 'Feliks takes the picture in both hands and holds it close to the lamp for a long time.\n@feliks: Oh. Oh, look at them. That’s Madam — Dorota — at nineteen, with her white flowers. And that’s Teodor, from the far bank, in his father’s cap. They were to be married on the bridge, the next day at noon, right in the middle, with her family on one side and his on the other. That was the idea. Everybody in the old town was coming.\n@feliks: They closed the gate at midnight.' },
        crank: { say: '@feliks: It fits the hatch in nine. You know that.' },
        '*': { say: '@feliks: I’m only the porter, I’m afraid.' }
      },
      bye: { say: '@feliks: Goodnight.' }
    },

    dorota: {
      name: 'Dorota', title: 'owner of the Aurora', art: 'dorota', suspect: true, nouns: 'dorota, madam, owner, widow, landlady, lady',
      desc: 'A handsome woman of sixty in black silk, with a fur collar at her throat, silver hair swept up and pinned with a tortoiseshell comb, and pearls at her ears. A scent of lily of the valley arrives a moment before she does. She runs the Aurora the way some people play the piano: without looking at her hands.',
      loc: [GATE, { room: 'parlor' }],
      greet: [
        { if: 'confessed', say: 'Dorota doesn’t look away from the far side of the bars.' },
        { if: 'finale', say: 'Dorota is holding a small bunch of white flowers, tied with a thread of white silk.\n@dorota: Everyone brings flowers to the bridge on exchange morning, dear.' },
        { if: 'ch>=3', say: '@dorota: The spring tour, still with us. Konrad’s guests do keep such hours. Is there anything you need, dears?' },
        { if: 'ch=2', say: '@dorota: You’re the two Konrad sent for. I am so sorry — under my roof. Sit, if you like. I have tea and a candle, and nothing else in this house works tonight.' },
        { say: '@dorota: Welcome to the Aurora. You must be the spring tour. Is everything as it should be? My husband liked a hotel where everything was as it should be.' }
      ],
      topics: {
        hotel: { label: 'The Aurora', nouns: 'hotel, aurora, house', say: '@dorota: My husband’s hotel. He bought it the winter after the bridge closed, when nobody wanted a hotel looking at a gate. He said the view would come back. He was a patient man.' },
        husband: { label: 'Your husband', nouns: 'husband, photograph, photo, man, wing collar, married', say: '@dorota: Six winters gone. He was the kindest man in Velde and he knew exactly who I was, which is not the same as being told. I was very lucky. I try to remember to say so.' },
        night: { label: 'Last night', if: 'ch=2', nouns: 'last night, night, two, lights, alibi, where were you, candle', say: '@dorota: Here, in my parlor, reading. I keep a candle lit at night — an old woman’s habit. So when the lights went, I simply went on reading. I didn’t know anything was wrong until Konrad’s men started breaking doors.' },
        salon: {
          label: 'The Winter Salon', if: 'ch>=2', nouns: 'salon, winter salon, lamps, windows, five windows',
          rules: [{ lie: 'salon', tell: 'There is a fresh dark stain on Dorota’s silk cuff — lamp oil, by the smell of it. As she speaks, she lays her other hand over it.', say: '@dorota: The Winter Salon? We close it from the first frost until the thaw; it can’t be heated. Nobody has lit a lamp in that room since the river froze.' }]
        },
        mila: { label: 'The guest in nine', if: 'ch>=1 ch<=3', nouns: 'mila, guest, nine, room nine, woman', rules: [{ if: 'ch>=2', say: '@dorota: That poor girl. Konrad’s guests are not my business, but under my roof they are my responsibility. I hope she’s somewhere warm.' }, { say: '@dorota: Konrad’s guest. Feliks takes her trays. I don’t ask, dear. In this city one learns not to ask.' }] },
        flowers: { label: 'White flowers on the bridge', if: 'clue:flowers', nouns: 'flowers, white flowers, bridge, railing, thread', say: '@dorota: Everyone in Velde leaves flowers on that bridge, dear. Everyone in Velde has someone on the other side.' },
        negotiator: { label: 'Teodor', if: 'clue:negotiator', nouns: 'teodor, negotiator, far bank, directorate man', say: 'Dorota is quiet for a moment.\n@dorota: Everyone on the embankment knows who stands at the gate on exchange mornings. One sees him from my window. That’s all.' },
        photo: { label: 'The bridge photograph', if: 'clue:old_photo', nouns: 'photograph, photo, plate, couple, picture', say: '@dorota: Sasha’s father took a great many photographs of the bridge. I’m sure there are a great many couples in them.' }
      },
      shows: {
        old_photo: { say: 'Dorota looks at the picture for a long time without touching it.\n@dorota: Where did you — no. It doesn’t matter. That was a very long time ago, dear, and she was a very silly girl.\nShe gives it back.' },
        flash_note: { say: '@dorota: Dots and dashes. I’m afraid I never learned.' },
        lie_salon: { say: 'Dorota looks down at her cuff, and then at you, and says nothing at all.' },
        '*': { say: '@dorota: I’m sorry, dear. I don’t know what you want me to see.' }
      },
      bye: { say: '@dorota: Goodnight. Mind the stairs; the carpet is older than I am.' }
    },

    ines: {
      name: 'Ines', title: 'the radio operator', art: 'ines', suspect: true, nouns: 'ines, radio operator, operator, girl',
      desc: 'A young woman in a thick cardigan, with a long braid over one shoulder and headphones around her neck. She logs every whisper on the air for the Bureau in a tiny upright hand, and hums to herself when she thinks nobody is listening.',
      loc: 'radio_room',
      greet: [
        { if: 'ch=2', say: '@ines: Shh — sorry. Habit. The four o’clock broadcast is coming. If you want to hear it, the dial’s there.' },
        { say: '@ines: Hello. Mind the wires. Everything in here is held together with string and good intentions.' }
      ],
      topics: {
        radio: { label: 'The radio room', nouns: 'radio, receiver, set, room, log, frequencies', say: '@ines: I listen to the far bank for the Bureau. Weather, dance music, propaganda, numbers. Mostly numbers. You set the dial and then you sit very still — it drifts in the cold. If you want to catch anything properly, one person holds the dial and one person writes.' },
        numbers: {
          label: 'The numbers station', if: 'ch>=1', nouns: 'numbers, numbers station, broadcast, 6.8, figures, voice, woman',
          rules: [
            { if: 'ines_truth', say: '@ines: Six point eight, midnight and four. Figures for their people over here. And then my mother’s tune at the end. I’ve told you everything now.' },
            { lie: 'numbers', tell: 'Ines is humming under her breath as she answers — a little rocking tune, very soft — and she stops the moment she hears herself.', say: '@ines: Six point eight, midnight and four. A woman reads figures in pairs for twenty minutes, then a little tune, then nothing. It’s just noise without the pad. I log it because the Bureau pays me to log it.' }
          ]
        },
        tune: {
          label: 'The tune you hum', if: 'caught:numbers', nouns: 'tune, humming, hum, music, mother, lullaby, song',
          do: 'set:ines_truth clue:ines_mother puzzle:lullaby',
          say: '@ines: …You heard that. All right. The tune at the end of the broadcast isn’t theirs. It’s my mother’s. She’s on the far bank. She cleans the broadcasting house at night, and a long time ago she made friends with the woman who reads the figures, and on the nights she can, the tune at the end is hers.\n@ines: She taught me on a music box when I was small: every note is a letter. The low half of the alphabet in black notes, the high half in open ones. Here — this is the last one. You read it. I can never read them twice.\nShe turns her log pad toward you. Along the bottom of the page, a line of notes on a little staff.'
        },
        night: { label: 'Last night', if: 'ch=2', nouns: 'last night, night, two, lights, alibi, where were you, lamp', say: '@ines: Here. On a broadcast night I don’t leave this room at all — I bring a flask. When the power went at two I had my battery lamp on in a second. I always keep it by the set.' },
        konrad: { label: 'Konrad', nouns: 'konrad, chief, boss', say: '@ines: He hired me out of the post office because I could take down Morse faster than anyone in Velde. He’s fair. He doesn’t trust anyone. I think that’s the job.' }
      },
      shows: {
        groups_sheet: { say: '@ines: Four o’clock. Two-figure groups, like always. Without the pad, it’s nothing.' },
        lie_numbers: { do: 'set:ines_truth clue:ines_mother puzzle:lullaby', say: '@ines: You saw me humming. All right. The tune at the end isn’t theirs; it’s my mother’s. She’s on the far bank, she cleans the broadcasting house, and on the nights she can, the tune at the end is hers. Every note is a letter. Here — the last one.' },
        '*': { say: '@ines: Sorry — I only really understand things that beep.' }
      },
      bye: { say: '@ines: Bye. Shut the door, it lets the cold into the valves.' }
    },

    rosa: {
      name: 'Rosa', title: 'the singer at the Blue Bar', art: 'rosa', suspect: true, nouns: 'rosa, singer, woman at the piano',
      desc: 'The singer at the Blue Bar: dark waves of hair with a silk flower pinned in them, long earrings, an old green gown worn as if it were new. She holds an unlit cigarette like a pencil and sings without being asked.',
      loc: 'bar',
      greet: [
        { if: 'ch>=3', say: '@rosa: You two again. Sit. I’m only warming up.' },
        { if: 'ch=2', say: '@rosa: Nobody’s sleeping tonight, are they. Sit. I’ve got matches and half a bottle, and the piano doesn’t need electricity.' },
        { say: '@rosa: New faces. Sit anywhere. Requests cost extra; silence is free.' }
      ],
      topics: {
        songs: { label: 'Your songs', nouns: 'songs, singing, music, sing', say: '@rosa: Old songs. Velde songs, from before. People come here to hear what the city sounded like when it was one city. I sing them in a different order every night. Don’t ask me why.' },
        bridge_song: { label: '“The Linden Bridge”', if: 'ch>=1', nouns: 'linden bridge, song, old song, bridge song, sheet music', do: 'puzzle:song', say: '@rosa: “The Linden Bridge.” Nobody asks for that one anymore. It’s too sad, and everybody here knows it’s true.\nShe sits at the piano and plays the tune through once, slowly.\n@rosa: Play it back to me and I’ll give you the words.' },
        konrad: { label: 'The order of your songs', if: 'ch>=1', nouns: 'order, different order, konrad, why', do: 'clue:rosa_songs', say: '@rosa: You’re sharp. All right: if I sing “Snow on the Tram Lines” second, Konrad’s man at the end of the bar knows the drop in the cathedral is clear. If I sing it fourth, it isn’t. That’s all I do for him. I sing. It pays for the gown.' },
        night: { label: 'Last night', if: 'ch=2', nouns: 'last night, night, two, lights, alibi, where were you, matches', say: '@rosa: Here, at the piano, with Sasha asleep on his arms at the end of the bar. When the lights went I lit a match — I always light my own; I don’t let men do it — and I went on playing in the dark. You could hear the whole house go quiet.' },
        dorota: { label: 'Madam', if: 'ch>=1', nouns: 'dorota, madam, owner', say: '@rosa: Madam? She sang once, they say, when she was a girl. Before the bridge. She comes to the door of the bar sometimes when I play the old ones, and goes away again before the end.' }
      },
      shows: {
        old_photo: { say: '@rosa: That’s the bridge, the summer before. Look at the flowers. That’s my song, that is — or somebody’s.' },
        '*': { say: '@rosa: Darling, I sing. I don’t solve.' }
      },
      bye: { say: '@rosa: Come back when you want a song.' }
    },

    sasha: {
      name: 'Sasha', title: 'the photographer', art: 'sasha', suspect: true, nouns: 'sasha, photographer, young man',
      desc: 'A lanky young man in a flat cap with a camera on a strap around his neck and three days of stubble. He photographs passports, weddings and the bridge, he says, in that order.',
      loc: [BRIDGE, { if: 'ch>=3', room: 'studio' }, { room: 'bar' }],
      greet: [
        { if: 'finale', say: '@sasha: Exchange morning. I never miss one.' },
        { if: 'ch=3', say: '@sasha: Morning. Passport? Wedding? Don’t say bridge view, I’ve sold out.' },
        { if: 'ch=4', say: '@sasha: Evening. I’m printing faces. Mind the trays, and don’t open the darkroom without knocking.' },
        { if: 'ch=2', say: 'Sasha lifts his head from his folded arms.\n@sasha: Is it morning? It isn’t morning.' },
        { say: '@sasha: Evening. Don’t mind me, I’m just drinking slowly so I don’t have to go home.' }
      ],
      topics: {
        work: { label: 'Your work', nouns: 'work, camera, photographs, studio, passports, weddings', say: '@sasha: Passport photographs pay the rent. Weddings pay for the film. And on exchange mornings I photograph the bridge, because somebody should.' },
        night: { label: 'Last night', if: 'ch=2', nouns: 'last night, night, two, lights, alibi, where were you', say: '@sasha: Here. Asleep, mostly. Rosa will tell you. I woke up when the lights went, and it was so dark I thought I’d gone blind, and then Rosa struck a match and I hadn’t.' },
        photos: {
          label: 'The exchange-day photographs', if: 'ch>=3', nouns: 'photographs, photos, wall, exchange, far side, faces, pictures',
          rules: [
            { if: 'sasha_truth', say: '@sasha: One of these mornings he’ll be standing there. I’ll have it on film.' },
            { lie: 'photos', tell: 'While he talks, Sasha’s eyes keep going back to one face on the wall — a gray-haired man in a cap at the back of the crowd on the far side — and away again, as if it burns.', say: '@sasha: For the papers. Exchange day sells. People like to see the far side; it’s the nearest most of them get.' }
          ]
        },
        brother: { label: 'The face you keep looking at', if: 'caught:photos', nouns: 'brother, uncle, face, man, cap, circle', do: 'set:sasha_truth clue:sasha_brother', say: 'Sasha takes off his cap and turns it around in his hands.\n@sasha: My uncle. My father’s little brother. He was over there for a football match the night they closed the gate — twelve years old. My father photographed every face on the far side, every exchange morning, for as long as he could hold a camera, looking for him. When he couldn’t anymore, I took over. My uncle would be fifty-three now. I don’t know what he looks like. I keep circling the wrong men.\n@sasha: I don’t send the pictures to any papers. Nobody buys them. I just — look.' },
        darkroom: { label: 'The darkroom', if: 'ch>=3', nouns: 'darkroom, light table, upstairs, cables, film', say: '@sasha: Upstairs. Help yourself. The light table works if you can work out the wiring — my father did it, and my father wired things the way he lived, all loops and no plan.' },
        plate: { label: 'The cracked glass plate', if: 'ch>=3', nouns: 'plate, glass plate, cracked, father, box, pieces', say: '@sasha: My father’s. He took it on the bridge the night before it closed — the last evening anybody walked across. He dropped it the next morning when he heard. Nine pieces. I’ve never had the patience. Go on, if you like.' }
      },
      shows: {
        old_photo: { say: '@sasha: You did it! Look at that. The last night. Look at the two of them — I never noticed them before; I never got it in one piece.' },
        lie_photos: { do: 'set:sasha_truth clue:sasha_brother', say: '@sasha: …You saw. My uncle — my father’s little brother. He was over there for a football match the night they closed the gate, twelve years old. My father photographed every face on the far side, every exchange morning, looking for him; now I do. I don’t know what he looks like now. Nobody buys the pictures. I just look.' },
        '*': { say: '@sasha: Nice composition. Bit dark.' }
      },
      bye: { say: '@sasha: See you on the bridge.' }
    },

    kasia: {
      name: 'Kasia', title: 'the chestnut seller', art: 'kasia', suspect: true, nouns: 'kasia, chestnut seller, old woman, seller, stall',
      desc: 'A small, fierce old woman in a headscarf knotted under her chin, a shawl over her coat, and fingerless gloves black with chestnut ash. Her brazier faces the Aurora’s river front like a seat at the theater, and nothing happens on this bank without her seeing it.',
      loc: [BRIDGE, { if: 'ch=3', room: 'market' }, { room: 'embankment' }],
      greet: [
        { if: 'finale', say: '@kasia: Exchange morning. Hot chestnuts for the sentries, both sides. They’re all somebody’s boys.' },
        { if: 'ch=3', say: '@kasia: Market day. Chestnuts are dearer in the market; don’t ask me why, I set the price.' },
        { say: '@kasia: Chestnuts. Hot. Cheaper than a coat and they keep your hands warm. Well?' }
      ],
      topics: {
        chestnuts: { label: 'Chestnuts', nouns: 'chestnuts, brazier, stall, buy', say: '@kasia: Ten for a coin. I sell to the sentries all night — they get cold, they get bored, they talk. You’d be amazed what a boy will tell you for a hot chestnut.' },
        aurora: { label: 'The Aurora', nouns: 'aurora, hotel, windows, salon, lit, lamps', rules: [{ if: 'ch>=2', do: 'clue:salon_lit', say: '@kasia: I’ve sat across from that hotel for thirty winters. The salon’s shut all winter, they say. Then why, in the week before every exchange, are its windows lit at one in the morning? Some of them, anyway. Never all five. And last night, same as always. Then at two the whole house went dark like a blown match.' }, { say: '@kasia: Grand old place. I’ve sat across from it for thirty winters. You learn a house’s habits.' }] },
        flowers: { label: 'Flowers on the bridge', if: 'ch>=1', nouns: 'flowers, white flowers, bridge, railing, thread', do: 'clue:flowers', say: '@kasia: Every exchange morning, a lady in a fur collar comes along the embankment before light and ties white flowers to the bridge railing with a bit of silk thread. White silk, always. Thirty winters, and she’s never missed one. I never ask. In Velde you don’t.' },
        cousin: { label: 'Letters across', if: 'ch>=2', nouns: 'cousin, letters, across, shoes, smuggling', say: '@kasia: My cousin carries letters across on exchange mornings, in her shoes. Ines’s mother writes to her that way, once a year. Don’t you tell the sentries. They know anyway. They’re somebody’s boys.' },
        mila: { label: 'A woman in a laundry coat', if: 'ch=3', nouns: 'mila, woman, laundry coat, girl, coat, bathhouse', do: 'clue:kasia_saw', say: '@kasia: In a gray laundry coat, no hat, in this cold? Yes. She came off the first tram at the corner like a ghost and stood by my brazier warming her hands until the bathhouse opened at six. Then in she went — the women’s door. I didn’t see her come out. Nobody comes out of a bathhouse looking like they went in.' },
        ice: { label: 'Out on the ice', if: 'ch>=4', nouns: 'ice, rope, mill island, river, aul, cross', rules: [{ if: 'held:rope|roped', say: '@kasia: One ties on, one walks. And no showing off.' }, { do: 'give:rope', say: '@kasia: The Aul? At night? Hm.\nShe looks at you for a long moment, then bends under the stall and comes up with a coil of tarred rope.\n@kasia: Nobody goes on the Aul alone. One ties on at the ring in the wall, one walks — and you follow the marker poles to Mill Island and not one step off them.' }] }
      },
      shows: {
        old_photo: { say: '@kasia: Ha! The bridge with its lindens. I sold chestnuts on that bridge that very summer. Look at her flowers. White.' },
        '*': { say: '@kasia: Can’t eat it, can’t sell it. No.' }
      },
      bye: { say: '@kasia: Mind the ice.' }
    },

    emil: {
      name: 'Emil', title: 'the bookseller', art: 'emil', suspect: true, nouns: 'emil, bookseller, old man, shopkeeper',
      desc: 'A bald bookseller with a fringe of white hair, round spectacles, and a bow tie. He holds a black chess knight in one hand the way other men hold a pipe.',
      loc: 'bookshop',
      greet: [
        { if: 'emil_truth', say: '@emil: Ah. The two of you again.' },
        { say: '@emil: Good morning. Books are on the shelves, chess is in the window, and the window is not for sale.' }
      ],
      topics: {
        shop: { label: 'The shop', nouns: 'shop, books, bookshop, shelves', say: '@emil: Forty years. Half my stock is from the far bank, from before. I sell it back to people on this side who want to remember what their grandmothers read.' },
        game: { label: 'The game in the window', nouns: 'game, chess, window, letters, opponent, correspondence', say: '@emil: Fifteen years, by letter. One move a month, when the mail goes across. My opponent is an old friend on the far side — a man who used to keep the observatory up on the hill, before. We are very evenly matched, which is to say we are both very slow.' },
        board: {
          label: 'The chessboard', if: 'ch>=3', nouns: 'board, chessboard, chess board, touched, drop, king',
          rules: [
            { if: 'emil_truth', say: '@emil: I’ve told you. One to talk to me, one to lift the king. Her joke. Her father’s, really.' },
            { lie: 'drop', tell: 'As he says it, Emil’s eyes go — all by themselves, just for a moment — to the black king on the board in the window.', say: '@emil: Nobody touches that board but me. Nobody has in a month. Fifteen years of a game, one move a month; you don’t let customers lean on it.' }
          ]
        },
        truth: {
          label: 'Who came this morning?', if: 'caught:drop', nouns: 'truth, this morning, who came, mila, her',
          do: 'set:emil_truth',
          say: 'Emil sighs and sets the knight down very gently, as if it might wake.\n@emil: She came to the back door at seven with her hair wet from the bathhouse. I have known her since she was nine — by letter. Her father writes about her in the margins of his moves.\n@emil: She put something under the king. And she made me promise to let nobody take it unless they came as two: one to keep me talking, and one to lift the king while I wasn’t looking. Her father’s kind of joke. So — keep me talking, and don’t tell me what the other one is doing.'
        },
        stars: { label: 'The observatory', if: 'ch>=3', nouns: 'stars, observatory, castle hill, atlas, astronomer, dome, owl, key', do: 'clue:atlas', say: '@emil: The old observatory on Castle Hill? Shut since the bridge closed. Her father kept it. He told me once in a letter — years ago, in case — that the key lives under the stone owl in the park, under the foot it holds up. I sold a star atlas this morning, as it happens. First one in years.' },
        mila: { label: 'Mila', if: 'ch>=3 !emil_truth', nouns: 'mila, woman, girl, laundry coat', say: '@emil: I sell books. People come in; people go out. I try not to notice which.' }
      },
      shows: {
        mila_note: { say: '@emil: Her hand. She writes like her father — as if the pen were late for something.' },
        lie_drop: { do: 'set:emil_truth', say: '@emil: …I looked at it, didn’t I. All right. She came to the back door at seven, with her hair wet from the bathhouse. I’ve known her since she was nine, by letter. She put something under the king, and made me promise to let nobody take it unless they came as two: one to keep me talking, one to lift the king. Her father’s kind of joke.' },
        '*': { say: '@emil: Interesting. Not, I think, for sale.' }
      },
      bye: { say: '@emil: Mind the step. And the board.' }
    },

    pavel: {
      name: 'Pavel', title: 'driver of Tram No. 4', art: 'pavel', nouns: 'pavel, driver, tram driver, motorman',
      desc: 'A solid man with a short gray beard and a cap with a brass 4 on the front. He calls the stops without turning around, and has, he says, never once been early.',
      loc: 'tram',
      greet: [
        { if: 'ch=3', say: '@pavel: Morning. Hold on to something.' },
        { if: 'ch>=4', say: '@pavel: Last run of the night. Hold on to something.' },
        { say: '@pavel: Night line. Hold on to something; the points at the bridge road are a disgrace.' }
      ],
      topics: {
        tram: { label: 'Tram No. 4', nouns: 'tram, four, line, route, stops', say: '@pavel: The Number Four. Field Terminus, Linden Square, Market Hall, and around again. Every night the last, every morning the first. Thirty-one years. I’ve carried brides, burglars and one goat, and every one of them had a ticket.' },
        ticket: { label: 'The ticket', nouns: 'ticket, punch, holes, moon, key, bridge', say: '@pavel: The night line wants a ticket punched three times. Moon for night, key for the city, bridge for the river. Old rule. Some of us keep the old rules.' },
        woman: { label: 'A woman on the first tram', if: 'ch=3', nouns: 'woman, mila, first tram, laundry coat, girl, passenger', do: 'clue:pavel_saw', say: '@pavel: First tram, five o’clock, from the Market Hall corner, out past the Aurora’s yard. A young woman in a gray laundry coat, no hat, soaked to the knees, with a hotel button for a fare. I let her on. She rode the whole loop — out to the field and back — and never sat down, and she watched the back window the whole way. Got off at the same corner where she got on. I didn’t see where she went. I make a point of it.' },
        gray: { label: 'The man in the gray coat', if: 'tail_lost', nouns: 'gray coat, tail, man, doors', say: '@pavel: I’ve been closing doors on men in gray coats for thirty-one years. It’s the best part of the job.' }
      },
      shows: { '*': { say: '@pavel: Tickets only.' } },
      bye: { say: '@pavel: Mind the step.' }
    },

    mila: {
      name: 'Mila', title: 'the cryptographer', art: 'mila', nouns: 'mila, cryptographer, young woman, woman',
      desc: 'A young woman in a headscarf and round glasses, with ink on her fingers and a stillness about her that looks like calm until you see her hands. Two nights ago she crossed the frozen Aul alone.',
      loc: [GATE, { if: 'ch=4 dome_open', room: 'dome' }, { if: 'ch=1', room: 'room9' }],
      talk: { if: 'together|ch>=4', no: [{ say: 'Mila looks past you, at the corridor.\n@mila: Both of you. That was the arrangement.' }] },
      greet: [
        { if: 'confessed', say: '@mila: I’m all right. Truly. I’ve been more frightened than this, and I didn’t have you two then.' },
        { if: 'finale', say: '@mila: The plane goes at eight. Pavel says he’ll drive me to the field himself.' },
        { if: 'ch=4 !plan', do: 'set:plan clue:nine', say: 'Mila is sitting under the great telescope, wrapped in two blankets, with a thermos and a star atlas open on her knees, as if she has been waiting for a long time and doesn’t mind.\n@mila: You found the king. And you read the film. So now you know what I know.\n@mila: The night I vanished, at one o’clock, I was at my window, and the snow under it lit up: five pools of light from five windows on the ground floor. Then they changed, and changed again. That’s the lamp code from LINDEN’s file. It spelled N, I, N, E. Someone in that house was telling the far bank which room I was in.\n@mila: At ten to two I rang down for the porter. He knew my father; I’d seen it in his face. He let me down the dumbwaiter, and I left the chalk for whichever of you could read it, and went out with the laundry.\n@mila: Now listen. LINDEN’s lamps are in the Winter Salon, and the far bank always answers — and they sign their answers. Tonight we turn it around. One of you lights LINDEN’s call sign in those five windows. The other goes out on the ice to the old boathouse on Mill Island, where my father kept a telescope trained on the river. From there you can see both banks. Whoever answers, answers. And whoever comes to see who has lit her lamps — ' },
        { if: 'ch=4', say: '@mila: The salon, the switches, the call sign. One inside, one on the island. Go.' },
        { if: 'ch=1 !mila_met', do: 'set:mila_met clue:mila_story clue:person:mila hand:A:pad_left hand:B:pad_right', say: 'The young woman in room nine has pushed the armchair into the corner so she can sit with her back to two walls, facing the door. She looks at the two of you for a long moment — one, then the other.\n@mila: Train. And plane. Good. I’m Mila.\n@mila: I worked in the Directorate’s cipher bureau for six years. I read other people’s secrets for a living, and one day I read one of ours: LINDEN. A source in Velde West for fifteen years. Never once by radio, never by courier. I don’t know how. I don’t know who. I know there is a file, and I photographed it.\n@mila: The film is hidden, and I’ll tell you where when I’m sure the two of you are two. In the meantime —\nShe tears a page from a little codebook straight down the middle and gives one half to each of you.\n@mila: The Directorate’s pad for this week. They read to their people over here on 6.8, at midnight and at four. If they say anything about me, you’ll be able to hear it. Together.' },
        { say: '@mila: Sit down. Not near the window.' }
      ],
      topics: {
        crossing: { label: 'Crossing the ice', if: 'ch=1', nouns: 'crossing, ice, river, walk, night, lamp, light', do: 'clue:lamp_first', say: '@mila: A mile of ice in the dark, and the poles are on this side, not ours. The only thing I could see on the whole west bank was one lamp in a ground-floor window. I walked toward it. It turned out to be this hotel. I thought that was luck.' },
        linden: { label: 'LINDEN', if: 'ch=1', nouns: 'linden, source, file, codename', say: '@mila: Fifteen years of reports, every one of them in the file, every one of them received by one handler on our side — they call him the Negotiator. The file has the reports. It doesn’t have the name. Only the handler knows the name.' },
        film: { label: 'The film', if: 'ch=1', nouns: 'film, microfilm, proof, where, hidden', say: '@mila: Not yet. When I know you’re two — really two, not one service in two coats — I’ll tell you. You’ll need both your halves to read it anyway: the lens and the viewer.' },
        two: { label: 'Why two of us?', if: 'ch=1', nouns: 'two, both, why two, services, trust', say: '@mila: Because I don’t know which service LINDEN is in. If it’s the Bureau, the Signals Office will notice. If it’s the Signals Office, the Bureau will. If you’re both honest, you’ll notice that too. Two people who don’t trust each other make a very good lock.' },
        father: { label: 'Your father', if: 'ch=1|ch=4', nouns: 'father, astronomer, observatory, stars, telescope', say: '@mila: He kept the observatory on Castle Hill, on this side, before the bridge closed. That night he was at a lecture on our side, and the gate shut behind him. I grew up looking at his old dome through a telescope from the wrong bank. He told me where the key was, in case.' },
        lamps: { label: 'The lamps', if: 'plan', nouns: 'lamps, salon, plan, call sign, signal, switches, windows', say: '@mila: LINDEN’s call sign, in the five salon windows, the way the far bank reads them. One of you inside at the switches, one of you on Mill Island with my father’s telescope — and you’ll need the porter’s keys for the salon, and Kasia’s rope for the ice.' },
        feliks: { label: 'Feliks', if: 'ch=4', nouns: 'feliks, porter, dumbwaiter, rope', say: '@mila: He wrapped his hands in a tablecloth and let me down five floors on a rope, and he’s seventy-one. Don’t you let anybody be unkind to him.' }
      },
      shows: {
        mila_note: { say: '@mila: You found it. Good.' },
        flash_note: { say: 'Mila reads it, and closes her eyes for a moment.\n@mila: Oh. That isn’t tradecraft. That’s a love letter.' },
        '*': { say: '@mila: Show me again later. I can’t think about anything but the bridge right now.' }
      },
      bye: { say: '@mila: Be careful.' }
    },

    teodor: {
      name: 'Teodor', title: 'the Directorate’s negotiator', art: 'teodor', nouns: 'teodor, negotiator, man in the hat, far side, man',
      desc: 'On the far side of the bars: a tall, tired man in a soft brimmed hat and a long scarf, with lines around his eyes like the rings of a tree. The Directorate’s negotiator. He has stood at this gate on every exchange morning for fifteen years.',
      loc: [GATE],
      greet: [
        { if: 'confessed', say: 'Teodor has taken off his hat. He doesn’t seem to notice the cold.' },
        { say: '@teodor: Good morning. You’re not the usual faces. I hope that means good news for somebody.' }
      ],
      topics: {
        who: { label: 'Who are you?', nouns: 'who, negotiator, job, you', say: '@teodor: The man the Directorate sends to talk through these bars. I’ve done it for fifteen years. I ask for letters to be let through, and for the old to be let home, and sometimes they are.' },
        mila: { label: 'Mila', nouns: 'mila, cryptographer, girl, defector', say: '@teodor: I was told to find her. I want you to know that I didn’t try very hard.' },
        flowers: { label: 'The flowers', nouns: 'flowers, white flowers, railing', say: 'Teodor looks at the white flowers on the railing and doesn’t answer.' }
      },
      shows: { '*': { say: '@teodor: Not through the bars, please. They’re very particular about that.' } },
      bye: { say: '@teodor: Good morning.' }
    }
  };

  // ================================================================ NOTEBOOK PAGES
  // Character cards on the case board: only what you'd know from meeting them.
  var ABOUT = {
    konrad: { age: 'about 55', role: 'Head of Aurora Travel, which sells no travel; the Bureau’s man in Velde' },
    feliks: { age: 'about 70', role: 'Night porter at the Hotel Aurora' },
    dorota: { age: 'sixty', role: 'Owner of the Hotel Aurora' },
    ines: { age: 'about 25', role: 'Radio operator; logs the air for the Bureau, top floor of the Aurora' },
    rosa: { age: 'about 40', role: 'Singer at the Blue Bar' },
    sasha: { age: 'about 25', role: 'Photographer: passports, weddings and the bridge' },
    kasia: { age: 'about 70', role: 'Chestnut seller on the embankment, across from the Aurora' },
    emil: { age: 'about 65', role: 'Bookseller on Linden Square; plays chess in the window' },
    pavel: { age: 'about 55', role: 'Driver of Tram No. 4, the night line' },
    mila: { age: 'twenty-four', role: 'A cryptographer from the far bank, who crossed the frozen Aul alone' },
    teodor: { age: 'about 60', role: 'The Directorate’s negotiator at the bridge gate' }
  };
  Object.keys(ABOUT).forEach(function (id) { if (S.npcs[id]) S.npcs[id].about = ABOUT[id]; });

  S.notes = {
    groups: { title: 'Four o’clock on 6.8', text: 'The Directorate’s numbers station, four o’clock, in pairs:\n65 18 88 26 61 88 / 88 43 92 / 29 61 83 61 18 76 61 26 / 35 18 88 26 / 54 61 29\nThen a little tune, eight or nine notes, and nothing.' },
    song_words: { title: '“The Linden Bridge” (Rosa’s words)', text: 'My love lives over the water, / my love lives over the bridge. / I’ll wear white flowers at noon, my dear, / and meet you in the middle.\n\nThey shut the gate at midnight, / they shut it with a chain. / I put a lamp in my window, / and his lamp answers again.' },
    lamp_table: { title: 'LINDEN’s lamp code (from the film)', text: 'Five windows, read from the FAR bank, left to right.\nEach letter is its number in the alphabet (A = 1 … Z = 26), written in the five windows, biggest first: 16 · 8 · 4 · 2 · 1. Lit = 1, dark = 0.\n  A 00001 · E 00101 · I 01001 · L 01100 · N 01110\nLINDEN’s call sign: L.\nThe far bank answers with one lamp, in telegraph code, and signs its answers.' }
  };

  // ================================================================ PUZZLES
  var NOTES_PADS = [{ id: 'c', label: 'C', note: 'C5' }, { id: 'd', label: 'D', note: 'D5' }, { id: 'e', label: 'E', note: 'E5' }, { id: 'g', label: 'G', note: 'G5' }, { id: 'a', label: 'A', note: 'A5' }];
  var NUM_TEXT = '65 18 88 26 61 88 / 88 43 92 / 29 61 83 61 18 76 61 26 / 35 18 88 26 / 54 61 29';
  var NUM_PROMPT = 'Four o’clock on 6.8: a woman’s voice reading figures in pairs. Each pair is one letter. ';
  var ALIBI_CATS = [
    { name: 'Who', items: ['Feliks', 'Dorota', 'Rosa', 'Ines'] },
    { name: 'Where', items: ['Bar', 'Laundry', 'Parlor', 'Radio room'] },
    { name: 'Light', items: ['Candle', 'Matches', 'Flashlight', 'Lamp'] }
  ];
  var ALIBI_ANSWER = [['Feliks', 'Laundry', 'Flashlight'], ['Dorota', 'Parlor', 'Candle'], ['Rosa', 'Bar', 'Matches'], ['Ines', 'Radio room', 'Lamp']];
  var ALIBI_A = ['The battery lamp was lit on the top floor (the radio room is the only room up there).', 'In the parlor, a candle was already burning before the lights went out.', 'Whoever had the flashlight was down below stairs (the laundry is the only room down there).'];
  var ALIBI_B = ['Rosa struck matches for herself.', 'Feliks was neither on the top floor nor in the parlor.', 'Ines never leaves the radio room on a broadcast night.'];
  var CARTS = {
    kind: 'slider', title: 'The laundry carts', prompt: 'Laundry carts jammed every which way across the floor. Slide them — each only rolls the way it points — until the big hamper can roll out of the gap to the right.',
    w: 6, h: 6, exit: { side: 'right', row: 2 },
    blocks: [
      { id: 'K', x: 0, y: 2, w: 2, h: 1, key: true }, { id: 'a', x: 0, y: 0, w: 1, h: 2 }, { id: 'b', x: 1, y: 4, w: 1, h: 2 },
      { id: 'c', x: 3, y: 2, w: 1, h: 2 }, { id: 'd', x: 2, y: 4, w: 2, h: 1 }, { id: 'e', x: 4, y: 5, w: 2, h: 1 },
      { id: 'f', x: 3, y: 1, w: 2, h: 1 }, { id: 'g', x: 2, y: 2, w: 1, h: 2 }, { id: 'h', x: 0, y: 3, w: 1, h: 2 },
      { id: 'i', x: 5, y: 3, w: 1, h: 2 }, { id: 'j', x: 5, y: 1, w: 1, h: 2 }, { id: 'k', x: 2, y: 0, w: 1, h: 2 }
    ]
  };
  var CABLES = {
    kind: 'rotate', title: 'Sasha’s wiring', prompt: 'A tangle of cable joints on a board above the light table. Turn the joints until the current runs from the wall plug (left) to the light table’s lead (bottom right).',
    w: 4, h: 3, src: { x: 0, y: 1 }, dst: [{ x: 3, y: 2 }],
    tiles: [
      { t: 'corner', r: 1 }, { t: 'corner', r: 1 }, { t: 'straight', r: 1 }, { t: 'corner', r: 2 },
      { t: 'end', r: 1 }, { t: 'corner', r: 3 }, { t: 'tee', r: 0 }, { t: 'straight', r: 0 },
      { t: 'corner', r: 0 }, { t: 'straight', r: 1 }, { t: 'corner', r: 3 }, { t: 'end', r: 0 }
    ],
    fixed: [4, 11]
  };
  var LAMPS = {
    kind: 'toggles', title: 'The five lamps', prompt: 'Five brass switches under the five windows, numbered 1 to 5 from your left as you face the glass. The wiring is as old as the hotel: every switch throws more than one lamp. Light LINDEN’s call sign — as the far bank will read it.',
    n: 5, start: [0, 0, 0, 0, 0], goal: [0, 0, 1, 1, 0], links: [[0, 1, 3], [1, 3], [0, 2], [0, 2, 3], [2, 4]],
    layout: 'row', labels: ['1', '2', '3', '4', '5'], showGoal: false, confirm: 'Show the far bank'
  };
  var BRIDGE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="0" y="0" width="300" height="300" fill="currentColor" fill-opacity=".05" stroke="none"/>' +
    '<circle cx="246" cy="44" r="15" fill="#f3e3b5" fill-opacity=".7" stroke-opacity=".6"/>' +
    '<path d="M40 30l2 4 4 1-4 2-2 4-2-4-4-2 4-1zM110 52l1.5 3 3 1-3 1.5-1.5 3-1.5-3-3-1.5 3-1zM190 26l1.5 3 3 1-3 1.5-1.5 3-1.5-3-3-1.5 3-1z" stroke-width="1.4" stroke-opacity=".6"/>' +
    '<path d="M0 118c30-8 60-8 90 0" stroke-opacity=".35"/><path d="M210 118c30-8 60-8 90 0" stroke-opacity=".35"/>' +
    '<path d="M14 150c-10-26 8-44 24-34 10-18 34-10 30 10 14 4 12 26-4 26H20c-6 0-8-1-6-2z" fill="currentColor" fill-opacity=".06"/><path d="M40 150v40"/>' +
    '<path d="M232 150c-10-26 8-44 24-34 10-18 34-10 30 10 14 4 12 26-4 26h-44c-6 0-8-1-6-2z" fill="currentColor" fill-opacity=".06"/><path d="M258 150v40"/>' +
    '<path d="M76 96v96M224 96v96" stroke-width="3"/><path d="M68 96h16l-3-12h-10zM216 96h16l-3-12h-10z" fill="currentColor" fill-opacity=".1"/>' +
    '<path d="M0 166h300M0 196h300" stroke-width="2.5"/>' +
    '<path d="M12 166v30M28 166v30M44 166v30M60 166v30M92 166v30M108 166v30M192 166v30M208 166v30M240 166v30M256 166v30M272 166v30M288 166v30" stroke-opacity=".6"/>' +
    '<circle cx="132" cy="104" r="11"/><path d="M124 98c2-8 14-10 18-2M121 104c-2 6 0 12 4 14" />' +
    '<path d="M122 120c-8 6-10 24-10 46h40c0-22-2-40-10-46" fill="currentColor" fill-opacity=".05"/>' +
    '<path d="M138 132c6 4 10 10 12 16" /><circle cx="152" cy="148" r="4" fill="#ffffff" fill-opacity=".9"/><circle cx="158" cy="144" r="3.5" fill="#ffffff" fill-opacity=".9"/><circle cx="157" cy="152" r="3.5" fill="#ffffff" fill-opacity=".9"/><path d="M154 156l-4 10"/>' +
    '<circle cx="172" cy="100" r="11"/><path d="M160 96h24M163 96c1-8 17-8 18 0"/>' +
    '<path d="M162 116c-8 8-10 26-10 50h40c0-24-2-42-10-50" fill="currentColor" fill-opacity=".05"/><path d="M164 134c-4 6-8 10-10 14"/>' +
    '<path d="M0 196c50 70 250 70 300 0" stroke-opacity=".5"/>' +
    '<path d="M10 236c14-5 28-5 42 0s28 5 42 0M120 252c14-5 28-5 42 0s28 5 42 0M200 276c14-5 28-5 42 0s28 5 42 0M30 284c14-5 28-5 42 0" stroke-opacity=".4"/>' +
    '</svg>';

  S.puzzles = {
    locker: {
      title: 'Locker 47',
      spec: { kind: 'safe', title: 'Locker 47', prompt: 'A brass dial on the locker door, numbered 0 to 39. R turns it right, L turns it left; enter each number when you reach it.', max: 40, answer: [['R', 12], ['L', 30], ['R', 7]] },
      hints: ['The combination travels with your contact — it’s in their orders.', 'Ask the other courier to read you the first part of their orders.', 'Right to 12, left to 30, right to 7.'],
      solve: { do: 'give:lens give:velde_map sfx:unlock', say: 'The dial clicks home on seven and the little door swings open. Inside, wrapped in a scarf: a velvet roll with a jeweler’s lens in it, and a folded map of Velde West. Your kit. The way out to Station Square is east.' }
    },
    route: {
      title: 'The way to Linden Square',
      spec: {
        kind: 'order', title: 'The way to Linden Square', prompt: 'Five enameled street signs around the square, half buried in snow. Put the streets in the order you’ll walk them.',
        items: [{ id: 'glass', label: 'Glass Street', sub: 'a steep lane of shuttered glassworks' }, { id: 'tanners', label: 'The Tanners’ Steps', sub: 'a stone stair between blind walls' }, { id: 'lantern', label: 'Lantern Lane', sub: 'one lamp, still lit' }, { id: 'coopers', label: 'Coopers’ Row', sub: 'barrel hoops over every door' }, { id: 'mill', label: 'Mill Street', sub: 'a single tree, a white ribbon' }],
        answer: ['glass', 'tanners', 'lantern', 'coopers', 'mill'], score: false
      },
      hints: ['Velde doesn’t signpost. Your way from the station is in your contact’s orders.', 'Ask the other courier to read you the second part of their orders.', 'Glass Street, the Tanners’ Steps, Lantern Lane, Coopers’ Row, Mill Street.'],
      solve: { say: 'Glass Street, the Tanners’ Steps, Lantern Lane, Coopers’ Row: you walk them with the snow creaking under your boots, and come out into Mill Street, where a single linden stands with a white ribbon on its lowest branch. You can go northeast now, toward Mill Street and Linden Square.' }
    },
    fieldgate: {
      title: 'The field gate',
      spec: { kind: 'dials', title: 'The field gate', prompt: 'A word-lock on the chain: five brass wheels of letters.', wheels: [['B', 'E', 'L', 'M', 'R', 'S'], ['A', 'I', 'M', 'N', 'O', 'U'], ['B', 'D', 'G', 'K', 'P', 'T'], ['A', 'E', 'I', 'O', 'U', 'Y'], ['D', 'L', 'N', 'R', 'S', 'T']], answer: ['E', 'M', 'B', 'E', 'R'] },
      hints: ['The word travels with your contact — it’s in their orders.', 'Ask the other courier to read you what their orders say about the field gate.', 'EMBER.'],
      solve: { do: 'sfx:unlock', say: 'E — M — B — E — R. The lock drops open and the chain slithers off the gate into the snow. East, the tram terminus.' }
    },
    ticket: {
      title: 'The night ticket',
      spec: {
        kind: 'pick', title: 'The night ticket', prompt: 'A rack of blank tickets and a punch with twelve little dies. The night line wants three holes.', cols: 4, count: 3, score: false,
        items: [{ id: 'moon', label: 'Moon' }, { id: 'star', label: 'Star' }, { id: 'key', label: 'Key' }, { id: 'bell', label: 'Bell' }, { id: 'bridge', label: 'Bridge' }, { id: 'fish', label: 'Fish' }, { id: 'crown', label: 'Crown' }, { id: 'lamp', label: 'Lamp' }, { id: 'tram', label: 'Tram' }, { id: 'sun', label: 'Sun' }, { id: 'wheel', label: 'Wheel' }, { id: 'anchor', label: 'Anchor' }],
        answer: ['moon', 'key', 'bridge']
      },
      hints: ['Which three holes? Your contact’s orders know.', 'Ask the other courier what their orders say about the night tram.', 'The moon, the key and the bridge.'],
      solve: { do: 'sfx:stamp', say: 'Clack, clack, clack: moon, key, bridge. When you hold the ticket up to the tram door, it folds open with a sigh. You can go in now.' }
    },
    song: {
      title: '“The Linden Bridge”',
      spec: { kind: 'sequence', title: '“The Linden Bridge”', prompt: 'Rosa plays the old tune through once, slowly. Play it back to her.', pads: NOTES_PADS, answer: ['c', 'e', 'd', 'g', 'e', 'a', 'g', 'c'], demo: true, staff: true, tempo: 0.55 },
      hints: ['Rosa plays it through first: tap Listen (or Show me, with the sound off) and the keys light up in order. The staff shows every note, with its name underneath.', 'It climbs in two steps, reaches the top note once, and falls home to where it started.', 'C, E, D, G, E, A, G, C.'],
      solve: { do: 'clue:song note:song_words', say: '@rosa: That’s it. That’s the one. Now the words — I’ll say them; I won’t sing them, not that one.\n@rosa: “My love lives over the water, my love lives over the bridge. I’ll wear white flowers at noon, my dear, and meet you in the middle. They shut the gate at midnight, they shut it with a chain. I put a lamp in my window, and his lamp answers again.”\n@rosa: Somebody on this bank wrote it, the winter it happened. Nobody knows who. A bride on this side, a groom on that, and the gate shut the night before the wedding.' }
    },
    numbers: {
      title: 'Four o’clock on 6.8',
      specs: [
        { if: 'isA', spec: { kind: 'cipher', title: 'Four o’clock on 6.8', prompt: NUM_PROMPT + 'Your half of Mila’s pad: A 47 · B 12 · C 83 · D 26 · E 61 · F 35 · G 90 · H 54 · I 18 · J 72 · K 39 · L 65 · M 21. The letters N to Z are on your contact’s half.', cipher: NUM_TEXT, answer: 'LINDEN NOT RECEIVED FIND HER', tool: false } },
        { spec: { kind: 'cipher', title: 'Four o’clock on 6.8', prompt: NUM_PROMPT + 'Your half of Mila’s pad: N 88 · O 43 · P 16 · Q 70 · R 29 · S 57 · T 92 · U 34 · V 76 · W 51 · X 68 · Y 23 · Z 85. The letters A to M are on your contact’s half.', cipher: NUM_TEXT, answer: 'LINDEN NOT RECEIVED FIND HER', tool: false } }
      ],
      can: 'fired:hold:tune',
      hints: ['Each pair of figures is one letter. Your half of Mila’s pad covers half the alphabet; your contact has the other half.', 'Read your pairs aloud to each other. The first word is a codename you know: 65 18 88 26 61 88.', 'LINDEN NOT RECEIVED FIND HER.'],
      solve: { do: 'clue:broadcast', all: 'LINDEN · NOT RECEIVED · FIND HER.\n\nThe Directorate is talking to LINDEN — tonight, about Mila. And “not received” means they haven’t got her either. Wherever she went at two o’clock, she went on her own.' }
    },
    alibi: {
      title: 'Where everyone was at two',
      specs: [
        { if: 'isA', spec: { kind: 'grid', title: 'Where everyone was at two', prompt: 'Konrad’s page, torn in half. Yours is the top half — the lights. Your contact has the people.', cats: ALIBI_CATS, answer: ALIBI_ANSWER, clues: ALIBI_A } },
        { spec: { kind: 'grid', title: 'Where everyone was at two', prompt: 'Konrad’s page, torn in half. Yours is the bottom half — the people. Your contact has the lights.', cats: ALIBI_CATS, answer: ALIBI_ANSWER, clues: ALIBI_B } }
      ],
      can: 'ch>=2',
      hints: ['Your half of Konrad’s page has three statements; your contact’s half has three more. You need all six.', 'Start with the places: the radio room is the only room on the top floor, the laundry the only one below stairs. Ines never leaves the radio room on a broadcast night.', 'Feliks: laundry, flashlight. Dorota: parlor, candle. Rosa: bar, matches. Ines: radio room, battery lamp.'],
      solve: { do: 'clue:alibis', all: 'Ines in the radio room with her battery lamp. Rosa at the bar, striking her own matches. Dorota in her parlor by candlelight. And Feliks — who swore he never left his desk — down in the laundry with a flashlight, at two o’clock, when the lights went out.' }
    },
    carts: {
      title: 'The laundry carts',
      spec: CARTS,
      hints: ['The big hamper needs to roll out through the gap on the right. Carts only roll the way they point.', 'Clear the hamper’s row first; the long carts above and below it have to make room.', 'Work backwards: which cart blocks the gap, and what blocks that cart?'],
      solve: { do: 'set:laundry_open sfx:slide', say: 'The last cart rolls aside with a squeal, and the big hamper trundles clear. The foot of the staff stairs is free now, and so is the yard door.' }
    },
    chalk1: {
      title: 'Chalk by the yard door',
      specs: [
        { if: 'has:chalk_card', spec: { kind: 'word', title: 'Chalk by the yard door', prompt: 'Little angles and boxes in chalk, low on the wall by the yard door — the Signals alphabet. Your chalk card is beside them.', glyphs: 'pigpen', text: 'FIRST TRAM FOUR', showKey: true } },
        { spec: { kind: 'word', title: 'Chalk by the yard door', prompt: 'Little angles and boxes in chalk, low on the wall by the yard door. It’s a chalk alphabet — and the Signals courier carries the key.', glyphs: 'pigpen', text: 'FIRST TRAM FOUR', showKey: false } }
      ],
      hints: ['It’s the Signals Office chalk alphabet. The Signals courier has the card.', 'Each letter is a piece of a tic-tac-toe grid or an X, with or without a dot. Compare the shapes with the chalk card, or describe them to whoever has it.', 'FIRST TRAM FOUR.'],
      solve: { do: 'clue:chalk1', all: 'FIRST TRAM FOUR — in Mila’s quick hand, in an alphabet only the Signals Office uses. She went out this way, through the service yard, and caught the first tram of the morning. Tram No. 4.' }
    },
    chalk2: {
      title: 'The chalk ring',
      spec: { kind: 'anagram', title: 'The chalk ring', prompt: 'Nine chalk letters in a ring beside the handle of the bathhouse back door, in Mila’s hand — no beginning and no end, and drawn out of order on purpose. Two words.', letters: 'CKLAKGNIB', answer: 'BLACK KING' },
      hints: ['Two words. Mila meant only someone who knew what to look for to read it.', 'There’s a bookshop right across the alley with a chessboard in its window.', 'BLACK KING.'],
      solve: { do: 'clue:chalk2', all: 'BLACK KING. And across Coal Alley, through the back window of Emil’s bookshop, you can see the chessboard in his front window: a game that has been going on for fifteen years.' }
    },
    cables: {
      title: 'Sasha’s wiring',
      spec: CABLES,
      hints: ['Follow the current from the wall plug on the left. Every joint has to connect to the next.', 'The current goes right, then up, then all the way along the top before it comes down the right-hand side.', 'From the plug: right one, up, right along the top row to the corner, then straight down to the lead.'],
      solve: { do: 'set:light_on sfx:click', say: 'The last joint turns, something in the wall goes tick, and the light table blooms white.' }
    },
    photo: {
      title: 'The cracked plate',
      spec: { kind: 'jigsaw', title: 'The cracked plate', prompt: 'Sasha’s father’s glass plate, in nine pieces: the bridge, the night before it closed.', rows: 3, cols: 3, svg: BRIDGE_SVG },
      can: 'met:sasha',
      hints: ['Start with the corners: the moon is top right, the river bottom.', 'The two people stand in the middle of the bridge, at the center of the picture.', 'The lamp posts mark the left and right edges; the railing runs straight across the middle row.'],
      solve: { do: 'clue:old_photo', say: 'The last piece clicks in. The Linden Bridge on its last evening: lindens in flower, a lamp lit at each end, and in the middle, at the railing, a young couple — she with an armful of white flowers, he in a cap from the far bank — looking at each other as if nobody else had ever been on a bridge.' }
    },
    lamps: {
      title: 'The five lamps',
      spec: LAMPS,
      can: 'salon_open plan',
      hints: ['Use the lamp table from the film: each letter is its number in the alphabet, lit for 1 and dark for 0, biggest first — read from the far bank, left to right.', 'L is the 12th letter: 0 1 1 0 0, read from the far bank. But you’re standing inside, facing out — the far bank’s left is your right.', 'Light only lamps 3 and 4 (counting from your left as you face the glass).'],
      solve: { do: 'sfx:click', say: 'Lamps 3 and 4 burn; 1, 2 and 5 are dark. From the far bank, reading left to right, the five windows of the Winter Salon now say what they have said a hundred times before: L.' }
    },
    answer: {
      title: 'The far bank answers',
      spec: { kind: 'word', title: 'The far bank answers', prompt: 'One window in the customs house on the far bank, flashing long and short. You scribbled it down as it came.', glyphs: 'morse', text: 'HERE ALWAYS T', showKey: true },
      hints: ['Telegraph code: dots and dashes, a gap between letters, a longer gap between words.', 'The first word is four letters: dot-dot-dot-dot is H.', 'HERE ALWAYS T.'],
      solve: { do: 'clue:answer', all: 'HERE ALWAYS — T.\n\nNot a codeword, not an order. Whoever stands at that window on the far bank has been answering LINDEN’s lamps for fifteen years with the same two words, and signing them with a single letter.' }
    },
    lullaby: {
      title: 'The tune at the end',
      spec: { kind: 'word', title: 'The tune at the end', prompt: 'The little tune at the end of the four o’clock broadcast, as Ines wrote it down: every note a letter, the first half of the alphabet in black notes, the second half in open ones.', glyphs: 'notes', text: 'INES I AM WELL', showKey: true },
      can: 'clue:ines_mother',
      hints: ['Each note is one letter. Black notes are A to M, open notes N to Z, climbing up the staff.', 'The first word is her name.', 'INES I AM WELL.'],
      solve: { do: 'clue:lullaby', say: '@ines: “Ines, I am well.” Oh. Oh, she’s well. Thank you. I could never read them twice.' }
    }
  };

  // ================================================================ CLUES
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  function lie(npc, title, text) { return { title: title, kind: 'lie', npc: npc, text: text }; }
  function thing(title, icon, text, nouns) { var c = { title: title, kind: 'thing', icon: icon, text: text }; if (nouns) c.nouns = nouns; return c; }
  S.clues = {
    'person:dorota': person('dorota', 'Owns the Aurora. A widow; her husband died six winters ago. Lily of the valley, a fur collar, silver hair swept up.'),
    'person:feliks': person('feliks', 'The night porter, at the Aurora since he was a bellboy of fourteen. Takes Mila’s trays.'),
    'person:konrad': person('konrad', 'Head of Aurora Travel — the Bureau’s station in Velde. Trusts nobody he didn’t recruit.'),
    'person:ines': person('ines', 'Runs the radio room on the top floor. Logs the numbers station on 6.8 at midnight and four.'),
    'person:rosa': person('rosa', 'Sings the old Velde songs in the Blue Bar, in a different order every night.'),
    'person:sasha': person('sasha', 'Photographer. Passports, weddings — and every exchange morning on the bridge.'),
    'person:kasia': person('kasia', 'Sells chestnuts on the embankment, facing the Aurora’s river front. Sees everything.'),
    'person:emil': person('emil', 'Bookseller in Linden Square. A game of chess by letter in his window, fifteen years long.'),
    'person:mila': person('mila', 'Cryptographer from the Directorate’s cipher bureau. Crossed the ice two nights ago with proof of LINDEN.'),
    'person:teodor': person('teodor', 'The Directorate’s negotiator at the bridge gate, every exchange morning for fifteen years.'),

    lie_dumbwaiter: lie('feliks', 'Feliks and the dumbwaiter', 'Feliks says the dumbwaiter has been painted shut for years. His palms say otherwise: fresh rope burns across both.'),
    lie_salon: lie('dorota', 'Dorota and the salon', 'Dorota says nobody has lit a lamp in the Winter Salon since the river froze — with fresh lamp oil on her cuff, which she covers.'),
    lie_bridge: lie('konrad', 'Konrad and the bridge', 'Konrad says he never stood at the bridge gate before this posting — and comes to attention like a young soldier as he says it.'),
    lie_numbers: lie('ines', 'Ines and the numbers', 'Ines calls the numbers station “just noise” — humming its closing tune under her breath.'),
    lie_drop: lie('emil', 'Emil and the chessboard', 'Emil says nobody has touched his chessboard in a month. His eyes go straight to the black king.'),
    lie_photos: lie('sasha', 'Sasha’s photographs', 'Sasha says he photographs exchange mornings for the papers. His eyes keep finding one face on the far side.'),

    card: thing('The postcard', 'postcard', 'Two halves of a postcard of the Linden Bridge, joined: “Hotel Aurora, on the embankment. Ask the night porter about the spring tour. — K.”'),
    konrad_plan: thing('Konrad’s briefing', 'orders', 'Mila crossed the ice two nights ago with proof of LINDEN, a Directorate source in Velde West for fifteen years — never by radio, never by courier. She’ll only deal with the two of you together. The mail plane takes her out on exchange morning.'),
    mila_story: thing('Mila’s story', 'pad', 'Six years in the cipher bureau. LINDEN has reported for fifteen years. Mila photographed the file and hid the film. She tore the week’s pad in half: one half each.'),
    lamp_first: thing('A lamp on the far bank', 'lamp', 'Crossing the ice, the only light Mila could see on the whole west bank was one lamp in a ground-floor window of the Aurora.'),
    negotiator: thing('The Negotiator', 'hat', 'At every exchange for fifteen years, the Directorate has sent the same man to the gate to talk: Teodor. Gray hat, gray scarf, never late.'),
    rosa_songs: thing('Rosa’s songs', 'notes', 'Rosa signals for Konrad: the order of her songs tells his man whether the drop in the cathedral is clear. For the Bureau, not against it.'),
    flowers: thing('White flowers on the bridge', 'flower', 'Kasia: every exchange morning before light, a lady in a fur collar ties white flowers to the bridge railing with white silk thread. Thirty winters, never missed.'),
    night_sounds: thing('Sounds in the night', 'clock', 'At one o’clock, faintly, the click of switches somewhere below. A little before two, a long rumble inside the wall, like a rope over a pulley. At two, every light in the house went out.'),
    bolted: thing('Bolted from inside', 'bolt', 'Room nine’s bolt is still shot home; Konrad’s men tore the keeper out of the frame. Nobody bolted it from outside. She didn’t leave by the door.'),
    prints: thing('Prints on the roof', 'boots', 'One line of a woman’s footprints to the river edge of the roof, none coming back — heels deep, toes barely marked, each print set too neatly. Someone walked them backwards.'),
    ledge: thing('The ledge', 'rope', 'Leaning out over the parapet: the ledge below and the snow in front of the hotel are both unmarked. Nobody went over the edge.'),
    hatch: thing('The hatch', 'crank', 'Behind fresh wallpaper in room nine: the old dumbwaiter hatch, down to the laundry. The handle has been taken away.'),
    groups: thing('Four o’clock on 6.8', 'sheet', 'The Directorate’s numbers station at four in the morning: two-figure groups, then a little tune. Each pair is a letter on Mila’s pad.'),
    broadcast: thing('LINDEN · NOT RECEIVED · FIND HER', 'radio', 'The four o’clock broadcast. The Directorate is talking to LINDEN about Mila — and they don’t have her either.'),
    alibis: thing('Where everyone was at two', 'candle', 'Feliks: laundry, flashlight. Dorota: parlor, candle. Rosa: bar, matches. Ines: radio room, battery lamp.'),
    feliks_truth: thing('What Feliks did', 'rope', 'Feliks pulled the main switch and let Mila down the dumbwaiter. He knew her father. The backwards prints were her idea. He doesn’t know where she went.'),
    fuse: thing('The main switch', 'crank', 'The Aurora’s blackout wasn’t a fuse or the city: someone stood in the laundry and pulled the main switch by hand.'),
    chalk1: thing('FIRST TRAM FOUR', 'chalk', 'Mila’s chalk by the laundry’s yard door, in the Signals alphabet: she took the first tram of the morning, Tram No. 4.'),
    key_hook: thing('The empty hook', 'key', 'On the Aurora’s key board, every key hangs on its hook but one: SALON. Madam keeps that key herself.'),
    salon_lit: thing('The salon at one o’clock', 'lamp', 'Kasia: the Winter Salon is “shut all winter”, but in the week before every exchange its windows are lit at one in the morning — some of them, never all five. And last night too.'),
    veil_ribbon: thing('A white silk ribbon', 'ribbon', 'Caught in the locked drawer of Dorota’s writing desk: the end of a narrow, scalloped white silk ribbon, the kind that edges a bride’s veil.'),
    konrad_gate: thing('The lieutenant at the gate', 'bigkey', 'Konrad was the nineteen-year-old lieutenant of engineers who chained the bridge gate shut, the night before a wedding.'),
    ines_mother: thing('Ines’s mother', 'notes', 'Ines’s mother cleans the broadcasting house on the far bank. On the nights she can, the tune at the end of the numbers broadcast is a message from her.'),
    tail: thing('The man in the gray coat', 'overcoat', 'A man in a good gray coat follows the Bureau courier’s dark overcoat everywhere. Lead him to a dead drop and the drop is dead.'),
    pavel_saw: thing('The first tram', 'ticket', 'Pavel: at five a young woman in a gray laundry coat, soaked to the knees, rode the whole loop watching the back window, and got off at the Market Hall corner.'),
    kasia_saw: thing('Into the bathhouse', 'flower', 'Kasia: the woman in the laundry coat warmed her hands at the brazier until the bathhouse opened at six, then went in by the women’s door.'),
    laundry_coat: thing('The laundry coat', 'overcoat', 'In the bathhouse: a gray Aurora laundry coat on a hook, and a chalk arrow inside the collar pointing to the back door.'),
    chalk2: thing('BLACK KING', 'king', 'Nine chalk letters in a ring on the bathhouse back door, across Coal Alley from Emil’s chessboard.'),
    atlas: thing('The stone owl', 'stone', 'Emil: Mila’s father kept the observatory key under the raised foot of the stone owl in Castle Park. Emil sold a star atlas this morning.'),
    drop: thing('Under the black king', 'king', 'A hollow under the black king’s square in Emil’s game: a film canister and a note from Mila.'),
    mila_note: thing('Mila’s note', 'note', '“Read the film where pictures are made, and you’ll know why I ran. Then come where the stars are kept, when the lamps are lit. The dome turns for two. — M.”'),
    film_names: thing('LINDEN’s file', 'canister', 'The film: LINDEN, a source in Velde West for fifteen years. Never radio, never courier: reports go by lamplight to a window of the customs house on the far bank. Handler: the Negotiator. No name.'),
    film_lamps: thing('The lamp code', 'lamp', 'Five windows, read from the far bank left to right; each letter in lit and dark windows. LINDEN’s call sign is L. The far bank answers with one lamp, in telegraph code, and signs its answers.'),
    old_photo: thing('The bridge photograph', 'plate', 'Sasha’s father’s plate, mended: the bridge on its last evening, and a young couple at the railing — she with white flowers, he in a far-bank cap.', 'photograph, photo, plate, picture, couple'),
    photo_named: thing('Dorota and Teodor', 'plate', 'Feliks names the couple in the photograph: Dorota, at nineteen, and Teodor from the far bank. They were to be married in the middle of the bridge at noon. The gate closed at midnight.'),
    sasha_brother: thing('Sasha’s uncle', 'plate', 'Sasha’s father’s little brother was on the far bank the night the gate closed, twelve years old. Father and then son have photographed every face on the far side ever since, looking for him.'),
    song: thing('“The Linden Bridge”', 'notes', 'An old Velde song: a bride on this bank, a groom on the other, the gate shut the night before the wedding. “I put a lamp in my window, and his lamp answers again.”'),
    nine: thing('N · I · N · E', 'lamp', 'Mila, at her window at one o’clock: the snow below lit by five ground-floor windows, spelling N, I, N, E in LINDEN’s lamp code. Someone told the far bank which room she was in.'),
    silhouette: thing('In the salon doorway', 'spyglass', 'Through the telescope, while the lamps were lit: a woman in the salon doorway behind the switches, hair swept up, a fur collar. Gone when anyone turned.'),
    perfume: thing('Lily of the valley', 'flower', 'At the switches, while the lamps were lit: the salon door handle tried and let go, a breath of lily of the valley, soft steps on the lobby carpet.'),
    answer: thing('HERE ALWAYS — T', 'spyglass', 'The far bank answered LINDEN’s call sign from a customs-house window: HERE ALWAYS — T.'),
    lullaby: thing('“Ines, I am well”', 'notes', 'The tune at the end of the four o’clock broadcast, read note by note: a message from Ines’s mother on the far bank.')
  };

  // ================================================================ HOLDS (two at once)
  S.holds = {
    recognize: {
      parts: ['parole', 'countersign'], if: 'ch=0 !recognized',
      wait: 'You wait at the corner table under the clock, watching the door. Snow melts off coats. Nobody sits down opposite you — yet.',
      all: {
        A: 'Someone sits down across from you, shaking snow off a big gray fur hat, and looks at you the way you are looking at them.\nYou ask, quietly: “Is the linden still standing in Mill Street?”\n“Only the one,” {B} says, “— and it has never flowered.”\nThe right answer, word for word. Your contact from the Signals Office. You lay your half of the card on the table.',
        B: 'You sit down across from someone in a long dark overcoat who looks at you the way you are looking at them.\n“Is the linden still standing in Mill Street?” {A} asks, quietly.\nYou answer: “Only the one — and it has never flowered.”\nThe right question, word for word. Your contact from the Bureau. Two halves of a card are going to meet on this table.'
      },
      do: 'set:recognized sfx:chime'
    },
    door9: {
      parts: ['a', 'b'], if: 'ch=1 konrad_briefed !mila_open',
      wait: 'From inside, a young woman’s voice, very calm: “And the other one?”',
      no: 'Nobody answers. Through the door you can hear someone holding very still. (Konrad, on the top floor, should see you first.)',
      all: 'Two knocks, from two hands. For a moment, nothing. Then the bolt slides back, the door opens the width of a face, and a young woman in round glasses looks at the two of you — one, then the other — and steps back to let you in.',
      do: 'set:mila_open sfx:door'
    },
    sleep: {
      parts: ['a', 'b'], if: 'ch=1 mila_met count:people>=4',
      wait: 'You lie down, but you can’t settle while {them} is still up. (You both need to sleep.)',
      no: 'Neither of you can sleep yet. Konrad asked for your eyes on the household — meet the people of the Aurora first (at least four of them: Feliks, Dorota, Ines, Rosa, Sasha, Kasia).',
      all: {
        A: 'You sleep badly, the way you always do in a new city. At one o’clock — you see the hands of your watch — something wakes you: a soft click, click, click from somewhere far below, like switches. Then nothing. You drift.\nAt half past two, a fist on the door. Konrad, with a flashlight, in his shirtsleeves:\n@konrad: Up. Both of you. Now.',
        B: 'You sleep badly, the way you always do in a new city. A little before two, something wakes you: a long, low rumble inside the wall behind your bed, like a rope running over a pulley, and then a bump far below. Then, at two, the little red glow of the stove lamp goes out — and every light in the house with it.\nAt half past two, a fist on the door. Konrad, with a flashlight, in his shirtsleeves:\n@konrad: Up. Both of you. Now.'
      },
      do: 'set:dark clue:night_sounds ch:2 bothgo:room9'
    },
    ledge: {
      parts: ['brace', 'lean'], actor: 'lean', if: 'ch>=2 !clue:ledge',
      wait: 'You hold your position. This wants two: one to anchor, one to lean out.',
      say: 'With {them} holding on to your belt with both hands, you lean right out over the parapet into the wind. Two floors down, the narrow ledge is smooth with snow, every inch of it untouched. Below that, the snow in front of the hotel is untouched too. Nobody went over this edge last night.',
      them: 'You hold on to {me}’s belt with both hands while {me} leans out over the drop. It is a very long few seconds.',
      do: 'clue:ledge'
    },
    tune: {
      parts: ['dial', 'pencil'], actor: 'pencil', if: 'ch=2 radio_tuned !fired:hold:tune',
      wait: 'Under the hiss, nothing yet. The needle wants to drift in the cold; this needs a steady hand on the dial and someone ready with a pencil.',
      say: 'At four o’clock exactly, the hiss parts like a curtain and a woman’s voice begins to read figures in pairs, slow and clear, in the Directorate’s accent. You write as fast as you can. Twenty minutes; the same groups twice. Then a little tune, eight or nine notes, played on what sounds like a music box — and nothing.',
      them: 'You hold the needle steady on 6.8 with your fingertips while {me} writes. At four o’clock a woman’s voice reads figures in pairs for twenty minutes, then a little music-box tune — and nothing. Your fingers are numb.',
      do: 'give:groups_sheet clue:groups bnote:groups puzzle:numbers tpuzzle:numbers'
    },
    dumbwaiter: {
      parts: ['haul', 'ride'], actor: 'ride', if: 'hatch_open !laundry_open',
      wait: 'It takes two: one in the box, one on the rope.',
      say: 'Hand over hand, {them} lets the rope run, and you go down through the dark of the house in a wooden box that smells of soup: past the second floor, the lobby — voices — and into warmth. The box bumps to a stop. You unfold yourself into the laundry.',
      them: 'You let the rope run through your hands, slow, slower, until it goes slack. It burns. Feliks did this at two in the morning, at seventy-one.',
      do: 'go:laundry sfx:slide'
    },
    film: {
      parts: ['strip', 'lens'], actor: 'lens', if: 'light_on held:canister held:reader !film_read',
      wait: 'It needs two pairs of hands: one to hold the film flat on the glowing glass, one to read through the lens.',
      all: 'Film flat on the glowing glass, the reader moving frame by frame, and the two of you reading aloud to each other:\n“FILE: LINDEN. SOURCE IN VELDE WEST, ACTIVE FIFTEEN YEARS. RELIABLE. NEVER BY RADIO. NEVER BY COURIER.”\n“REPORTS BY LAMPLIGHT, FIVE WINDOWS, TO THE CUSTOMS HOUSE ON THE EAST BANK. CODE TABLE ATTACHED.”\n“HANDLER: THE NEGOTIATOR. IDENTITY OF SOURCE KNOWN TO HANDLER ONLY.”\nAnd then the table: five little windows, dark and lit, letter by letter.',
      do: 'set:film_read clue:film_names clue:film_lamps bnote:lamp_table sfx:paper'
    },
    rope: {
      parts: ['anchor', 'walk'], if: 'held:rope !roped',
      wait: 'It takes two: one at the ring in the wall, one on the ice.',
      all: 'One at the iron ring, paying out rope; one on the ice, walking from marker pole to marker pole while the river groans under every step. At Mill Island, the walker makes the rope fast around the frozen mill wheel. Now there is a handline across the Aul, and the ice can be crossed.',
      do: 'set:roped sfx:creak'
    },
    signal: {
      parts: ['switch', 'glass'], actor: 'glass', if: 'solved:lamps !clue:answer',
      wait: 'Out on the river, everything waits. This needs one at the switches and one at the telescope.',
      say: 'In the eyepiece, the customs house on the far bank: a dark face of windows. Then one of them lights — and begins to flash, long and short, steady as a heartbeat. You scribble it on your cuff as it comes. Then it goes dark.\nYou swing the telescope back across the ice to the Aurora: the two lit windows of the Winter Salon, {them} at the switches — and behind {them}, in the salon doorway, a woman. Hair swept up. A fur collar. Standing very still, looking at the lamps. When {them} turns around, the doorway is empty.',
      them: 'You hold the panel steady, the two lamps burning. Behind you the salon door handle turns — slowly — and lets go. A breath of cold from the lobby, and lily of the valley. Soft steps on the carpet, going away. When you turn around, there is nobody in the doorway.',
      do: 'puzzle:answer give:flash_note clue:silhouette clue:perfume'
    },
    dome: {
      parts: ['east', 'west'], if: 'ch>=4 !dome_open',
      wait: 'The crank won’t go round alone. It turns for two.',
      all: 'Two cranks, two backs. With a groan like a ship, the great dome begins to turn on its iron ring — slowly, then easier — until a hatch in the gallery comes round into line with the top of the stair. Lamplight above. Someone up there has been waiting.',
      do: 'set:dome_open sfx:gate'
    }
  };

  // ================================================================ CHAPTER OPENINGS
  S.chapters[1].intro = 'On the back of the mended card, in small square handwriting: “Hotel Aurora, on the embankment. Ask the night porter about the spring tour. — K.”\n\nSo you go together, which couriers never do: across the square, past the shuttered market, out onto the embankment, where the wind comes straight off the frozen river. On the far bank, a mile of white away, a few lights. On this one, a tall old hotel with its name in gilt letters over the door — and five tall windows on the ground floor, dark.';
  S.chapters[2].intro = 'Room nine. Konrad’s men have broken the door in; splinters of the frame lie on the carpet. Every light in the Aurora is out, and the house is all candles and flashlights and voices on the stairs. The bed hasn’t been slept in. The window onto the roofs stands open, with snow blowing in over the sill.\n\nMila is gone.';
  S.chapters[3].intro = 'Morning comes up gray over the Aul. Somebody has pushed the Aurora’s main switch back up, and the elevator grinds between floors again as if nothing had happened.\n\nMila is somewhere in Velde, alone, with the Directorate looking for her — and she has left a trail in chalk for whoever can read it. The exchange is tomorrow at first light. The mail plane goes at eight.';
  S.chapters[4].intro = 'Night again. All over Velde the street lamps come on one by one, and on the far bank, a mile of ice away, a handful of windows answer.\n\nMila’s note said: come where the stars are kept, when the lamps are lit.';
  S.chapters[5].intro = 'First light. Exchange morning.\n\nThe Linden Bridge is crowded for the only half hour it ever is: sentries stamping by their stoves, Kasia with her brazier, Sasha with his camera, Feliks in his best coat, families with parcels and letters. At the gate in the middle stands Konrad in a long coat — and beside him Dorota, tying a small bunch of white flowers to the railing with a thread of white silk. Mila stands between the two of you with her scarf up to her eyes.\n\nOn the far side of the bars, in a soft gray hat, waits the Directorate’s negotiator: Teodor.\n@konrad: The gate opens in a quarter of an hour. Before it does, I want a name. Each of you — tell me who LINDEN is.';
  S.chapters[6].intro = '';

  // ================================================================ TRIGGERS
  var PEOPLE = ['feliks', 'dorota', 'ines', 'rosa', 'sasha', 'kasia'];
  S.triggers = [
    { id: 'ch1', if: 'ch=0 recognized held:postcard', do: 'ch:1 bothgo:hotel_steps' }
  ].concat(PEOPLE.map(function (id) { return { id: 'pp_' + id, if: 'met:' + id, do: 'tally:people:pp:' + id }; })).concat([
    { id: 'late', if: 'ch=1 mila_met count:people>=4', all: 'It’s long past midnight. Somewhere above you, Konrad’s typewriter has stopped at last. Your rooms — seven and eight, on the second floor — have stoves lit and quilts turned down, and Mila will have bolted her door again by now. Sleep while you can.' },
    { id: 'konrad_back', if: 'ch=2 solved:numbers', do: 'set:konrad_back' },
    { id: 'ch3', if: 'ch=2 solved:chalk1 solved:numbers laundry_open', do: 'ch:3' },
    {
      id: 'tail', if: 'ch=3 !tail_on', do: 'set:tail_on clue:tail',
      all: {
        A: 'From the landing window you see him for the first time: a man in a good gray coat across the road, reading a newspaper he isn’t reading. When you move, he folds it. Wherever you go in that dark Bureau overcoat today, he is going to be twenty steps behind you — and a courier who leads a tail to a dead drop kills the drop.',
        B: '{A} has company: across the road, a man in a good gray coat folds his newspaper every time {A} moves. He hasn’t looked at you twice. Wherever that dark Bureau overcoat goes today, he is going to be twenty steps behind it — and a courier who leads a tail to a dead drop kills the drop.'
      }
    },
    { id: 'tail_waits', who: 'A', if: 'ch=3 tail_on !tail_lost in:bath_hall', do: 'set:tail_waits', say: 'Through the steamed glass of the changing-room door you watch the gray coat cross the street, buy a bag of chestnuts, and settle on a bench facing the bathhouse door. He can’t follow you in here. He is going to wait for that dark overcoat to come out — however long it takes.' },
    {
      id: 'tail_lost', who: 'B',
      if: function (S) { return S.ch === 3 && !!S.flags.tail_waits && !S.flags.tail_lost && S.items.overcoat === 'B' && S.items.fur_hat === 'A' && S.p.B.room === 'tram'; },
      do: 'set:tail_lost',
      all: {
        B: 'You swing up into Tram No. 4 with the dark overcoat buttoned to your chin. Behind you, the gray coat drops his chestnuts and runs for it — and Pavel, without turning around, folds the doors shut in his face.\n@pavel: Next tram in twenty minutes. Lovely morning for a walk.\nThe man in the gray coat stands at the stop and watches the overcoat go. Wherever {A} is now, nobody is following.',
        A: 'Somewhere outside, a tram bell, and the sound of a man running and not getting there. The gray coat has gone after the overcoat. In a borrowed fur hat, nobody in Velde looks at you twice.'
      }
    },
    { id: 'ch4', if: 'ch=3 drop_done film_read', do: 'ch:4' },
    { id: 'ch5', if: 'ch=4 solved:answer', do: 'set:finale clue:person:teodor ch:5 bothgo:bridge_gate' },
    { id: 'finale', if: 'finale', all: '(Each of you, name who, how and why: *accuse*, or use the button above the story. You don’t have to agree.)' }
  ]);

  // ================================================================ JOURNAL GOALS
  S.goals = [
    { id: 'g0a', if: 'ch=0 isA', text: 'Get your kit out of locker 47.', done: 'solved:locker' },
    { id: 'g0b', if: 'ch=0 isA', text: 'Find the way from Station Square to Linden Square.', done: 'solved:route' },
    { id: 'g0c', if: 'ch=0 isB', text: 'Get through the field gate.', done: 'solved:fieldgate' },
    { id: 'g0d', if: 'ch=0 isB', text: 'Catch the night tram into the city.', done: 'solved:ticket' },
    { id: 'g0e', if: 'ch=0', text: 'Meet your contact at Café Orion — the corner table under the clock.', done: 'recognized' },
    { id: 'g0f', if: 'ch=0 recognized', text: 'Put the two halves of the card together.', done: 'held:postcard' },
    { id: 'g1a', if: 'ch=1', text: 'Ask the night porter about the spring tour.', done: 'feliks_ok' },
    { id: 'g1b', if: 'ch=1', text: 'Report to Konrad on the top floor.', done: 'konrad_briefed' },
    { id: 'g1c', if: 'ch=1 konrad_briefed', text: 'Knock at room nine — together.', done: 'mila_open' },
    { id: 'g1d', if: 'ch=1 mila_open', text: 'Hear what Mila has to say.', done: 'mila_met' },
    { id: 'g1e', if: 'ch=1 konrad_briefed', text: 'Meet the household — at least four of them.', done: 'count:people>=4' },
    { id: 'g1f', if: 'ch=1 mila_met count:people>=4', text: 'Get some sleep in rooms seven and eight.', done: 'dark' },
    { id: 'g2a', if: 'ch=2', text: 'Work out how Mila left a room bolted on the inside.', done: 'clue:hatch' },
    { id: 'g2b', if: 'ch=2', text: 'Look at the roof.', done: 'clue:prints' },
    { id: 'g2c', if: 'ch=2', text: 'Catch the four o’clock broadcast on 6.8 — and read it.', done: 'solved:numbers' },
    { id: 'g2d', if: 'ch=2 notes_given', text: 'Work out where everyone was at two.', done: 'solved:alibi' },
    { id: 'g2e', if: 'ch=2 clue:hatch', text: 'Find out who helped her, and get the handle for the hatch.', done: 'feliks_admits' },
    { id: 'g2f', if: 'ch=2 feliks_admits', text: 'Follow her down the dumbwaiter.', done: 'fired:hold:dumbwaiter' },
    { id: 'g2g', if: 'ch=2 fired:hold:dumbwaiter', text: 'Read what she left in the laundry, and clear a way out.', done: 'solved:chalk1 laundry_open' },
    { id: 'g3a', if: 'ch=3', text: 'Ask the driver of Tram No. 4 about the first tram.', done: 'clue:pavel_saw' },
    { id: 'g3b', if: 'ch=3', text: 'Follow her trail from the Market Hall corner.', done: 'clue:laundry_coat' },
    { id: 'g3c', if: 'ch=3 tail_on', text: 'Lose the man in the gray coat.', done: 'tail_lost' },
    { id: 'g3d', if: 'ch=3', text: 'Read the chalk on the bathhouse back door.', done: 'solved:chalk2' },
    { id: 'g3e', if: 'ch=3 solved:chalk2', text: 'Find what Mila left in the bookshop.', done: 'drop_done' },
    { id: 'g3f', if: 'ch=3 drop_done', text: 'Read the film “where pictures are made”.', done: 'film_read' },
    { id: 'g4a', if: 'ch=4', text: 'Go “where the stars are kept” — and turn the dome.', done: 'dome_open' },
    { id: 'g4b', if: 'ch=4 dome_open', text: 'Talk to Mila.', done: 'plan' },
    { id: 'g4c', if: 'ch=4 plan', text: 'Get into the Winter Salon.', done: 'salon_open' },
    { id: 'g4d', if: 'ch=4 plan', text: 'Rope a way across the ice to Mill Island.', done: 'roped' },
    { id: 'g4e', if: 'ch=4 plan', text: 'Light LINDEN’s call sign in the salon windows.', done: 'solved:lamps' },
    { id: 'g4f', if: 'ch=4 solved:lamps', text: 'Watch the far bank answer, through the boathouse telescope.', done: 'solved:answer' },
    { id: 'gx1', if: 'ch>=1 ch<=4 asked:rosa:bridge_song', text: 'Play Rosa’s old song back to her.', done: 'solved:song' },
    { id: 'gx2', if: 'ch>=3 ch<=4 met:sasha', text: 'Mend Sasha’s cracked glass plate.', done: 'solved:photo' },
    { id: 'gx3', if: 'ch<=4 clue:ines_mother', text: 'Read the tune at the end of the broadcast.', done: 'solved:lullaby' },
    { id: 'g5a', if: 'finale', text: 'Name LINDEN at the gate.', done: 'me.accused' },
    { id: 'g5b', if: 'confessed', text: 'Decide, together, what happens now.', done: 'ended' }
  ];

  // ================================================================ HINTS (first match wins)
  S.hints = [
    { id: 'choose', if: 'confessed !ended', tiers: ['There’s no wrong answer. Talk it over in the chat — nothing is settled at the gate unless you both choose the same.', 'Konrad will abide by whatever the two of you sign for: the law, the gate, or silence with the lamps dark for good.', 'Both of you, choose the same option — any of the three. Each ending is true to the story.'] },
    { id: 'accuse', if: 'finale !confessed', tiers: ['Make your accusation: the button is above the story. (Or *accuse*.) Each of you names who, how and why. You don’t have to agree.', 'Who answered LINDEN’s lamps — HERE ALWAYS, T — and who stood in the salon doorway in a fur collar and lily of the valley? Who was to be married in the middle of the bridge?', 'Dorota. Lamps in the hotel windows. An old love.'] },
    { id: 'answer', if: 'held:flash_note !solved:answer', tiers: ['Read your scribbled flashes again: examine them.', 'It’s telegraph code, and the key is shown beside it.', 'It reads HERE ALWAYS T.'] },
    { id: 'signal', if: 'solved:lamps !clue:answer', tiers: ['The call sign is lit. Now someone has to watch the far bank answer — from somewhere you can see both banks at once.', 'One of you holds the switch panel steady in the salon; the other crosses the ice to the boathouse on Mill Island and looks through the telescope.', 'In the salon: hold switches. In the boathouse: look through telescope.'] },
    { id: 'lamps', if: 'salon_open !solved:lamps', tiers: ['Examine the switches in the Winter Salon.', 'The lamp table from the film says how letters are lit — and that the far bank reads them left to right. You’re on the inside.', 'Light only lamps 3 and 4, counting from your left as you face the glass.'] },
    { id: 'rope', if: 'held:rope !roped', tiers: ['Nobody goes on the Aul alone: one ties on, one walks.', 'Both of you on the embankment: one makes the rope fast to the mooring ring; the other steps out on the ice.', 'One of you: use rope on ring. The other: step on ice.'] },
    { id: 'salon', if: 'plan !salon_open', tiers: ['The Winter Salon is locked, and Madam keeps the key herself.', 'A porter has keys to every door in the house.', 'Ask Feliks about the salon key, then use the master key on the salon doors.'] },
    { id: 'kasia_rope', if: 'plan !held:rope !roped', tiers: ['To reach Mill Island you have to cross the ice — and nobody does that unroped.', 'Kasia on the embankment knows the ice better than anyone.', 'Ask Kasia about the ice.'] },
    { id: 'mila4', if: 'dome_open !plan', tiers: ['There’s lamplight above the stair. Someone up there has been waiting.', 'Climb up into the dome.', 'Go up and talk to Mila.'] },
    { id: 'dome', if: 'ch=4 obs_open !dome_open', tiers: ['“The dome turns for two.”', 'There are two cranks in the observatory, east and west.', 'One of you: turn east crank. The other: turn west crank.'] },
    { id: 'owl', if: 'ch>=3 ch<=4 film_read !obs_open', tiers: ['“Come where the stars are kept, when the lamps are lit.” That’s the old observatory on Castle Hill, north of the cathedral.', 'The observatory is locked. Emil knows where Mila’s father kept the key — and so does Feliks.', 'Search the stone owl in Castle Park.'] },
    { id: 'film', if: 'light_on held:canister held:reader !film_read', tiers: ['The film needs a light from below and a lens — and two pairs of hands.', 'One of you holds the film on the light table; the other reads it through the reader.', 'One of you: hold light table (with the canister). The other: use reader.'] },
    { id: 'reader', if: 'drop_done !held:reader !film_read', tiers: ['The film needs a lens and a viewer. Each of you brought half.', 'Get the jeweler’s lens and the pocket viewer into one pair of hands, then put them together.', 'Give one to your contact (or send it), then combine lens with viewer.'] },
    { id: 'cables', if: 'drop_done !light_on', tiers: ['“Read the film where pictures are made.” Sasha’s studio is northeast of Linden Square; the darkroom is upstairs.', 'The light table won’t light until the wiring is sorted out.', 'Examine the cables in the darkroom.'] },
    { id: 'drop', if: 'solved:chalk2 !drop_done tail_lost|!tail_on', tiers: ['The black king is on Emil’s chessboard, in the bookshop window — and Emil doesn’t let anyone touch it.', 'One of you keeps Emil talking while the other takes the king. (Watch Emil while your contact asks about the board, and you may learn why.)', 'One of you: talk to Emil. The other: take black king.'] },
    { id: 'chalk2', if: 'ch=3 clue:laundry_coat !solved:chalk2', tiers: ['The arrow in the laundry coat points to the back door.', 'Go through the steam room to Coal Alley, behind the bathhouse.', 'Examine the chalk ring in Coal Alley.'] },
    { id: 'tail', if: 'ch=3 tail_on !tail_lost clue:laundry_coat', tiers: ['The gray coat follows the Bureau courier’s dark overcoat — and he can’t follow it everywhere.', 'In the bathhouse, swap: the Signals courier takes the overcoat, the Bureau courier takes the fur hat. Then the overcoat leaves the front way, by tram, and the hat goes out the back.', 'Both in the bathhouse changing room: the Bureau courier gives the overcoat, the Signals courier gives the fur hat. Then the one in the overcoat goes to the market and gets on the tram.'] },
    { id: 'trail', if: 'ch=3 !clue:laundry_coat', tiers: ['FIRST TRAM FOUR. Find the driver of Tram No. 4 — it stops at Linden Square and the Market Hall.', 'Ask Pavel about the woman on the first tram. Then ask Kasia, who’s at the market today.', 'Go to the bathhouse, southwest of the market, and examine the laundry coat.'] },
    { id: 'chalk1', if: 'ch=2 fired:hold:dumbwaiter !solved:chalk1', tiers: ['Mila left chalk in the laundry, Feliks said.', 'It’s in the Signals Office chalk alphabet. Whoever has the chalk card can read it — or have the shapes described to them.', 'Examine the chalk mark in the laundry.'] },
    { id: 'carts', if: 'ch=2 fired:hold:dumbwaiter !laundry_open', tiers: ['The carts are jammed against the stairs and the yard door.', 'Examine the carts and slide them out of the way.', 'The big hamper has to roll out of the gap on the right. Work backwards from whatever blocks it — the puzzle’s own hints go further.'] },
    { id: 'dumbwaiter', if: 'hatch_open !fired:hold:dumbwaiter', tiers: ['Follow Mila the way she went.', 'One rides in the box; one lets down the rope.', 'One of you: ride dumbwaiter. The other: pull rope.'] },
    { id: 'crank', if: 'held:crank !hatch_open', tiers: ['The hatch in room nine has a square socket and no handle.', 'Feliks’s handle fits it.', 'In room nine: use crank on hatch.'] },
    { id: 'feliks', if: 'ch=2 clue:hatch !feliks_admits', tiers: ['Someone took the hatch handle away. Who in this house would know an old dumbwaiter?', 'Feliks. One of you watches Feliks while the other asks him about the dumbwaiter — or work out where everyone really was at two.', 'One of you: watch Feliks. The other: ask Feliks about the dumbwaiter. (Or show him “Where everyone was at two”.)'] },
    { id: 'hatch', if: 'ch=2 !clue:hatch', tiers: ['A bolted door, an open window, prints that only go one way. Look around room nine.', 'Something in room nine is newer than everything else.', 'Search the wallpaper behind the washstand.'] },
    { id: 'numbers', if: 'fired:hold:tune !solved:numbers', tiers: ['Examine the sheet of figures, or your half of Mila’s pad.', 'Each pair of figures is a letter. Read your halves of the pad to each other.', 'It says LINDEN NOT RECEIVED FIND HER.'] },
    { id: 'tune', if: 'ch=2 !fired:hold:tune', tiers: ['Mila gave you her pad for a reason: “6.8, at midnight and at four.” The radio room is on the top floor.', 'Set the dial to 6.8. The needle drifts in the cold: one of you holds the dial while the other writes on the log pad.', 'In the radio room: set dial to 6.8. Then one of you: hold dial. The other: write on log pad.'] },
    { id: 'sleep', if: 'ch=1 mila_met count:people>=4', tiers: ['It’s very late, and Konrad has done with you for tonight.', 'Your rooms are seven and eight, west along the second-floor corridor.', 'Both of you, in rooms seven and eight: sleep.'] },
    { id: 'mila1', if: 'ch=1 konrad_briefed !mila_met', tiers: ['Konrad said it: knock together. She won’t open to one of you.', 'Room nine is on the second floor, at the east end of the corridor.', 'Both of you at room nine: knock on door. Then talk to Mila, together.'] },
    { id: 'people', if: 'ch=1 konrad_briefed count:people<4', tiers: ['Konrad wants your eyes on the household.', 'Feliks at the desk, Dorota in her parlor, Rosa and Sasha in the Blue Bar, Ines in the radio room, Kasia on the embankment.', 'Talk to at least four of them.'] },
    { id: 'konrad1', if: 'ch=1 feliks_ok !konrad_briefed', tiers: ['Feliks said Mr. Konrad is expecting you.', 'Aurora Travel is on the top floor, two flights up from the lobby.', 'Go up two floors, then east into Konrad’s office, and talk to Konrad.'] },
    { id: 'feliks1', if: 'ch=1 !feliks_ok', tiers: ['The card said: “Ask the night porter about the spring tour.”', 'The night porter is Feliks, at the long desk in the lobby.', 'Talk to Feliks and ask about the spring tour.'] },
    { id: 'card', if: 'ch=0 recognized !held:postcard', tiers: ['Your orders: lay your halves of the card on the table.', 'Get both halves into one pair of hands — give yours to your contact — then put them together.', 'Combine left half with right half.'] },
    { id: 'meet', if: 'ch=0 solved:route|solved:ticket !recognized', tiers: ['Your orders name the place: Café Orion, on the north side of Linden Square.', 'The corner table under the clock. Both of you have to sit there.', 'Both of you, in Café Orion: sit at corner table. The question and the answer are in your orders.'] },
    { id: 'roadA', if: 'ch=0 isA', tiers: ['Read your orders — and ask your contact about theirs. Each of you carries the other’s way in.', 'Your contact’s orders have the locker combination and your route from Station Square.', 'Locker 47: right 12, left 30, right 7. From Station Square: Glass Street, the Tanners’ Steps, Lantern Lane, Coopers’ Row, Mill Street.'] },
    { id: 'roadB', if: 'ch=0 isB', tiers: ['Read your orders — and ask your contact about theirs. Each of you carries the other’s way in.', 'Your contact’s orders have the word for the field gate and the holes for the night ticket.', 'The field gate’s word is EMBER. The night ticket wants the moon, the key and the bridge.'] }
  ];

  // ================================================================ THE ACCUSATION
  var HOWS = [{ id: 'numbers', label: 'Through the numbers station' }, { id: 'drop', label: 'Notes in a chess drop' }, { id: 'lamps', label: 'Lamps in the hotel windows' }, { id: 'gate', label: 'Whispers at the gate on exchange days' }];
  var WHYS = [{ id: 'money', label: 'For money' }, { id: 'love', label: 'An old love' }, { id: 'home', label: 'To bring someone home' }, { id: 'belief', label: 'Belief in the other side' }];
  var CONFESSION = 'Dorota finishes tying her flowers to the railing and smooths the white thread flat, the way she would set out a teaspoon.\n' +
    '@dorota: Yes. It was me. It has always been me.\n' +
    '@dorota: I was nineteen. We were to be married at noon, in the middle of this bridge — my family on this side, his on that, and the whole old town on the railings. At midnight they shut the gate. Teodor was on the other side of it with the ring in his pocket.\n' +
    '@dorota: That first winter I put a lamp in my window so he would know I was still here. And a lamp answered, from the customs house. We worked out letters. It took us a year to say a whole sentence. Then, fifteen years ago, the Directorate made Teodor its man at the gate, and someone there told him that if I passed on what the hotel heard — only gossip, who came and who went — they would let one letter a year cross. I have every one of them, tied up with the ribbon from my veil.\n' +
    '@dorota: I told myself it was only gossip. For fifteen years I told myself that.\n' +
    '@dorota: The night after she came across the ice, he asked me in the lamps which room. He promised me nobody would be hurt. He has never once broken a promise to me. So I told him. Nine.\n' +
    'She turns to Mila.\n' +
    '@dorota: I am so sorry, my dear. I lit your room for them, and then I sat in my parlor with a candle and tried to read.\n' +
    'On the far side of the bars, Teodor takes off his hat.\n' +
    '@teodor: The fault is mine. I asked her. They told me they only wanted to talk to the girl, and I chose to believe them, because it meant I could ask Dorota something and she would answer. I have been very selfish for a very long time.';
  function labelOf(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label; return id || '—'; }
  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  S.accuse = {
    if: 'finale', notYet: 'Not yet. A name is spoken at the gate, at first light, in front of everyone.',
    suspects: ['dorota', 'feliks', 'konrad', 'ines', 'emil', 'sasha', 'rosa', 'kasia'],
    hows: HOWS, whys: WHYS,
    answer: { who: 'dorota', how: 'lamps', why: 'love' },
    reveal: function (ctx) {
      var S2 = ctx.S, acc = S2.accuse;
      var line = function (pl) {
        var a = acc[pl] || {};
        var who = S.npcs[a.who] ? S.npcs[a.who].name : 'no one';
        return S2.p[pl].name + ' names ' + who + ': ' + lower(labelOf(HOWS, a.how)) + ' — ' + lower(labelOf(WHYS, a.why)) + '.';
      };
      ctx.all('The crowd at the gate goes quiet while you each say your piece.\n\n' + line('A') + '\n' + line('B'));
      var a = acc.A.who === 'dorota', b = acc.B.who === 'dorota';
      if (a && b) ctx.all('Two services, one name. On the far side of the bars, Teodor closes his eyes.');
      else if (a || b) ctx.all('One of you has named Dorota. Konrad wanted two voices — but Dorota doesn’t wait for the second.');
      else ctx.all('Neither of you says her name. It doesn’t matter. Dorota has already turned from the railing.');
      ctx.all(CONFESSION);
      if (ctx.cond('konrad_truth')) ctx.all('@konrad: And I am the one who shut the gate, that night. So we can all stand here a while.');
      ctx.all('Nobody says anything. The sun is coming up over the far bank. At last Konrad clears his throat.\n@konrad: The gate opens in ten minutes. Two services sent me two of you. Before it opens, you will tell me — together — what happens to her. I’ll abide by it.');
      ctx.act('set:confessed');
    }
  };

  // ================================================================ THE CHOICE & EPILOGUE
  var EPILOGUE = {
    law: 'You give her to Konrad.\n\nHe takes her arm gently, the way you would take anyone’s grandmother’s arm on the ice, and the gate opens and closes without her. In the spring there is a trial behind closed doors. Dorota tells the truth, all of it, in a clear voice, and asks only that her letters be kept together. They are. The Aurora closes for a season and opens again under Feliks, who says it is only until Madam comes back, and keeps her parlor exactly as she left it.\n\nThe salon lamps never light again. On exchange mornings, a man in a gray hat stands on the far side of the gate a little longer than his business needs.',
    gate: 'You let her walk through the gate.\n\nWhen the chain comes off at first light, Dorota goes through it with nothing but her white flowers, and does not look back. On the far side Teodor offers her his arm, and she takes it, in the middle of the Linden Bridge, forty-one years late. On both banks the sentries stop stamping their feet. Nobody makes a speech. Kasia cries, and says it’s the smoke.\n\nThe Directorate loses its source and the Bureau loses its traitor in the same minute, and the five lamps in the Winter Salon go dark for good. Feliks keeps the Aurora open, because somebody has to.',
    dark: 'You keep her secret — on one condition, and Dorota agrees to it before Konrad has finished saying it: the lamps go dark, for good.\n\nShe goes back to the Aurora and runs it the way she always has, without looking at her hands. Konrad’s report says that LINDEN’s handler was compromised and the source has fallen silent, which is true. The salon stays shut all winter, every winter, and its windows stay dark.\n\nOn exchange mornings she still ties white flowers to the railing with a thread of white silk, and on the far side of the bars a man in a gray hat takes it off. That’s all. It isn’t much. It is more than most people in Velde get.'
  };
  S.choices = {
    if: 'confessed',
    title: 'What happens to Dorota?',
    options: [
      { id: 'law', label: 'Hand her to Konrad', sub: 'A trial, and the truth on the record.' },
      { id: 'gate', label: 'Let her walk through the gate', sub: 'To Teodor, into the exchange — and never back.' },
      { id: 'dark', label: 'Keep her secret', sub: 'On one condition: the lamps go dark for good.' }
    ],
    done: function (ctx) {
      var c = ctx.S.choice.A;
      ctx.all(EPILOGUE[c] || EPILOGUE.dark);
      ctx.all('At eight, the mail plane lifts off Tessel Field with Mila in the seat behind the pilot and her film in a Signals Office pouch under a Bureau seal — both seals, side by side, which no one in either service can remember happening before. Pavel drove her out to the field himself on Tram No. 4, which is not allowed, and stood in the snow waving his cap until the plane was a speck.');
      var extra = [];
      extra.push('In the spring, Feliks gets a letter from very far away, in a quick slanting hand. He keeps it in his cap.');
      if (ctx.cond('emil_truth')) extra.push('Emil’s game goes on. The next letter across carries a move for white — and in the margin, in the old astronomer’s hand, three words: SHE IS SAFE.');
      if (ctx.cond('solved:lullaby')) extra.push('Ines writes back to her mother the only way she can: a tune of her own, eight notes long, smuggled across in Kasia’s cousin’s shoe.');
      if (ctx.cond('solved:song')) extra.push('That night Rosa sings “The Linden Bridge” in the Blue Bar, first in the order, for the first time in years. Nobody talks through it.');
      if (ctx.cond('sasha_truth')) extra.push('Sasha prints that morning’s photographs and doesn’t circle anyone. At the next exchange he hands a little stack of them through the bars to the man in the gray hat, and asks him to show them to anyone over there who might remember a boy who went across for a football match and never got home.');
      if (ctx.cond('konrad_truth')) extra.push('Konrad asks for a new posting, and then withdraws the request. Someone should stand at that gate, he says, who remembers shutting it.');
      if (ctx.cond('solved:photo')) extra.push('Sasha’s mended plate hangs in the window of his studio: the bridge on its last evening, and two young people at the railing who had no idea.');
      ctx.all(extra.join('\n\n'));
      ctx.all('Neither service trusted the other to do this alone. It turned out that was the whole point.');
      ctx.act('ch:6 end');
    }
  };

  // ================================================================ WORLD VERBS, OPENINGS, GOING DARK
  function setDial(ctx) {
    var raw = String((ctx.ev && ctx.ev.x) || '').toLowerCase().replace(/^to\s+/, '').replace(',', '.').trim();
    var m = raw.match(/(\d+(?:\.\d+)?)/);
    if (!m) { ctx.say('Set it to what? The dial is marked in megacycles, from 2 to 20. (Try: set dial to …)'); return; }
    var f = parseFloat(m[1]);
    if (Math.abs(f - 6.8) < 0.001) {
      if (ctx.cond('radio_tuned')) { ctx.say('The needle is already resting on 6.8.'); return; }
      ctx.act('set:radio_tuned sfx:dial');
      ctx.say([
        { if: 'ch=2', say: 'You ease the needle onto 6.8. Hiss, like snow falling on snow — the four o’clock broadcast hasn’t started yet. The needle creeps off the mark as the set warms; somebody will have to hold the dial steady while somebody else writes on the log pad.', see: '{me} tunes the big receiver to 6.8.' },
        { say: 'You ease the needle onto 6.8. Nothing but hiss: the numbers station only speaks at midnight and at four.', see: '{me} tunes the big receiver to 6.8.' }
      ]);
      return;
    }
    if (f < 2 || f > 20) { ctx.say('The dial doesn’t go that far.'); return; }
    ctx.say('You turn the needle to ' + f + '. A dance band from somewhere warmer, a man reading the weather in a language you don’t know, then hiss.');
  }
  S.features.receiver.verbs.tune = function (ctx) { setDial(ctx); };
  var ROPE_RING = S.features.mooring_ring.verbs['use:rope'];
  S.features.mooring_ring.verbs['tie:rope'] = ROPE_RING;
  S.features.ice_edge.verbs['use:rope'] = S.features.ice_edge.verbs.step;
  S.features.ice_edge.verbs.go = S.features.ice_edge.verbs.step;
  S.rooms.our_rooms.verbs = { sleep: S.features.beds.verbs.sleep };
  S.rooms.observatory.verbs = { turn: [{ say: 'Which crank — east or west?' }] };

  S.verbs = {
    sleep: [{ say: 'Not now. Velde doesn’t sleep, and neither do couriers.' }],
    play: [{ if: 'clue:song', say: 'You hum the first bars of “The Linden Bridge” under your breath. It climbs, and falls home.' }, { say: 'You hum a few bars of nothing in particular. Your breath smokes.' }],
    wave: [{ say: 'You lift a hand. In Velde, a wave can mean a great many things; you hope this one means hello.', see: '{me} lifts a hand in a small wave.' }]
  };
  S.onStart = { say: 'Velde, deep winter. An old city split down the middle by the river Aul, frozen white from bank to bank, and a bridge with a gate in the middle that opens for a few minutes at first light, a few times a year.\n\nThe night train from the north has just brought you into Velde West: a courier for the Bureau. Somewhere in this city tonight, a courier from another service — one you have never met — is carrying the other half of everything. Read your orders.' };
  S.onJoin = { say: 'Velde, deep winter. An old city split down the middle by the river Aul, frozen white from bank to bank, and a bridge with a gate in the middle that opens for a few minutes at first light, a few times a year.\n\nThe night mail plane has just put you down at Tessel Field, on the edge of Velde West: a courier for the Signals Office. Somewhere in this city tonight, a courier from another service — one you have never met — is carrying the other half of everything. Read your orders.' };
  S.hush = {
    lost: 'Your radio gives a last crackle and goes quiet. You’ve gone dark — {them} can’t hear you, and you can’t hear {them}. Whatever you do now, you do alone, until the line opens again.',
    found: 'A crackle, a hiss — and the line is open again. Everything {them} did while you were dark comes through at once.',
    alone: 'You’ve gone dark. What you do still counts; {them} will hear it all when the line opens.'
  };

  // Two halves made whole.
  S.items.card_left.combine = {
    card_right: [{ do: 'take:card_left take:card_right give:postcard clue:card sfx:paper', say: 'You lay the two halves on the table edge to edge. The zigzag tear fits like teeth: the whole Linden Bridge in summer, both banks, lindens in flower. Turn it over, and one line of small square handwriting runs across the tear without a break:\n“Hotel Aurora, on the embankment. Ask the night porter about the spring tour. — K.”', see: '{me} fits two torn halves of a postcard together.' }]
  };
  S.items.lens.combine = {
    viewer: [{ do: 'take:lens take:viewer give:reader sfx:click', say: 'The Bureau’s lens screws into the empty ring of the Signals viewer as if it had been cut for it — which, you suppose, it was. Two halves of a microfilm reader, made whole.', see: '{me} screws a lens into a little viewer.' }]
  };
  S.items.reader.combine = {
    canister: [{ say: 'The film is far too small to read against any ordinary light. It wants a light from below — and someone to hold it flat while someone else looks.' }]
  };

  // Clue kinds beyond plain evidence.
  ['konrad_plan', 'mila_story', 'lamp_first', 'negotiator', 'rosa_songs', 'flowers', 'feliks_truth', 'salon_lit', 'konrad_gate', 'ines_mother',
    'pavel_saw', 'kasia_saw', 'atlas', 'mila_note', 'photo_named', 'sasha_brother', 'song', 'nine', 'answer', 'lullaby', 'broadcast'].forEach(function (id) { S.clues[id].kind = 'word'; });
  ['night_sounds', 'alibis'].forEach(function (id) { S.clues[id].kind = 'time'; });

  // Bag pictures (keys in keepers-art-linden.js, or the shared art).
  var ART = {
    orders_a: 'orders', orders_b: 'orders', card_left: 'card_left', card_right: 'card_right', postcard: 'postcard',
    overcoat: 'overcoat', fur_hat: 'furhat', viewer: 'viewer', chalk_card: 'chalk', lens: 'loupe', velde_map: 'map',
    pad_left: 'pad', pad_right: 'pad', notes_a: 'page', notes_b: 'page', groups_sheet: 'sheet', crank: 'crank',
    canister: 'canister', mila_note: 'note', reader: 'reader', master_key: 'bigkey', rope: 'rope', flash_note: 'slip'
  };
  Object.keys(ART).forEach(function (id) { if (S.items[id] && !S.items[id].art) S.items[id].art = ART[id]; });

  // Items that are not anywhere yet (handed over by people, holds or puzzles) start offstage,
  // so gone:item means used up, not merely not-yet-found.
  Object.keys(S.items).forEach(function (id) { if (!S.items[id].at) S.items[id].at = 'offstage'; });

  // ================================================================ WORDING FOR THE ENGINE AND THE PAGE
  S.ui = {
    partnerWords: ['courier', 'contact', 'other courier'],
    partnerRole: 'your contact',
    accuseWait: 'At the gate it takes two voices — your contact must give theirs.',
    accuseNote: 'At the gate, Konrad wants two voices — you don’t have to agree.',
    chooseDisagree: 'Nothing is settled at the gate unless you both agree.',
    chooseNote: 'Nothing is settled at the gate unless both of you choose the same.',
    sendHint: 'You can *send* it — leave it at a dead drop under a chalk mark, and your contact will find it.',
    sendZone: 'leave it at a dead drop under a chalk mark, and your contact will find it',
    loading: 'Crossing into Velde…',
    finding: 'Finding the way into Velde…',
    inviteKicker: 'A courier is waiting for you in Velde',
    inviteBody: 'Another courier has asked you to work this case with them. It’s a mystery for two: each of you carries half of everything, you’ll find things the other can’t, and some things only work when you do them together.',
    offline: 'gone dark',
    offlineBanner: 'Gone dark — no connection. Keep playing; {them} will hear it all when the line opens.',
    offlineDot: 'No connection — you’ve gone dark. Your moves are kept and sent later.',
    partnerAway: 'gone dark',
    stay: 'Stay in Velde',
    endButton: 'The epilogue',
    told: 'The bridge is quiet.',
    endPortrait: 'mila',
    chooseWould: 'would give their word for',
    choseThey: 'has given their word for',
    choseMe: 'You give your word for',
    chooseNeeds: 'It needs {them}’s word too.',
    nameA: 'Courier One',
    nameB: 'Courier Two'
  };

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.linden = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
