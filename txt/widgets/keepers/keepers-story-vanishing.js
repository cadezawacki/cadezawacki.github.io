/* The Vanishing Act — a story for the Keepers engine.
 *
 * SPOILERS: this file contains the whole solution of the mystery.
 *
 * Pure data (plus a few small functions) for keepers-engine.js. Two parts, A and B,
 * meant to be played by one person who switches between them: A is front of house at
 * the Marigold Theater of Varieties, B is backstage, and the jammed iron safety curtain
 * keeps the two halves of the building apart until chapter 4. Nothing here needs two
 * people at once: a hold stays held until it is let go, and either part alone always
 * has something to do.
 * UMD: window.__KeepersStories.vanishing in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'vanishing', v: 1, players: 2,
    title: 'The Vanishing Act',
    kicker: 'He vanished on time. He is late coming back.',
    blurb: 'London, 1912. Every night the great Zephyrin steps into a black box, the box is shown empty, and fifty seconds later he walks in at the back of the stalls. Tonight the doors at the back are opened and nobody comes in. Then the iron safety curtain jams, and cuts the theater in two. On each side of it is one half of an old act that has not spoken for five years, and you are both of them.',
    // The two partners you are, for the switch between them and for the words the page uses.
    pair: { A: { name: 'Alma', art: 'you_a' }, B: { name: 'Reuben', art: 'you_b' } },
    start: { A: 'stalls', B: 'prompt' },
    startItems: { A: ['program', 'house_plan'], B: ['knife', 'hand_lamp', 'old_receipt'] },
    selfWatch: true,
    goalNow: 'last',   // of several open goals, the last in the list is the one you are on
    sendText: 'You take {item} along to the cash railway, screw it into the brass carrier and pull the cord. It goes off through the wall with a sound like a swallowed sneeze.',
    recvText: 'A cough in the wall, a rattle and a thump: the cash railway. {item}, from {me}.',
    watchText: 'You stand where you can see {npc}’s hands. Everybody in this building performs for a living. The thing to watch is the hand that isn’t moving.',
    waitText: 'You stand still. Somewhere in the building a door closes, and the gas sings in the pipe.',
    help: 'Tap a thing in the picture, or a word under it, to look at it; tap a person to talk. The arrows go where you can go. You can also type: look, examine (x) something, take, go north (n) or up (u), ask about a topic, watch somebody, show something, use, open, search, hold, let go. You are two people: tap the other face to be them. What each of you is holding stays held while you are the other one. Once the cash railway is running you can *send* small things to each other.'
  };

  // The map is a loose plan (x right, y down): the front doors at the bottom, the stage in
  // the middle, the understage between them (it runs under the stage toward the pit), and
  // the flies and dressing rooms at the top.
  S.areas = { house: 'Front of House', stage: 'Backstage', under: 'Under the Stage', over: 'Up the Stone Stairs' };

  S.chapters = [
    { title: 'Second House', sub: 'Twenty-five to ten', music: 'tension', time: 'night', date: '1912-11-09', clock: '21:34', until: '22:30', step: 2 },
    { title: 'The Iron', sub: 'The house shut in two', music: 'mystery', time: 'night', date: '1912-11-09', clock: '22:35', until: '23:05' },
    { title: 'The Man in A13', sub: 'Eleven o’clock', music: 'night', time: 'night', date: '1912-11-09', clock: '23:10', until: '00:05' },
    { title: 'The Mask', sub: 'After midnight', music: 'past', time: 'night', date: '1912-11-10', clock: '00:10', until: '01:20' },
    { title: 'The Iron Rises', sub: 'Half past one', music: 'intrigue', time: 'night', date: '1912-11-10', clock: '01:25', until: '02:10' },
    { title: 'The Act, Once More', sub: 'Before the sergeant’s tea goes cold', music: 'finale', time: 'night', date: '1912-11-10', clock: '02:15', until: '03:25' },
    { title: 'Epilogue', sub: '', music: 'epilogue', time: 'dawn', date: '1912-11-10', clock: '06:40' }
  ];
  // In-game minutes per world-changing action, by either of you.
  S.clock = { step: 2 };
  S.calendar = [
    { date: '1906-04-14', label: 'Easter Saturday: Lily Lamont drowns in the Sealed Aquarium', if: 'clue:lily_bill' },
    { date: '1907-03-04', label: 'York: the Cabinet is sold for forty pounds', if: 'forty' },
    { date: '1912-11-07', label: 'Thursday: sixteen bars and a pistol shot are cut from the Cabinet', if: 'clue:cut_bars' },
    { date: '1912-11-08', label: 'Friday: the Sealed Aquarium comes out of the store', if: 'clue:monday_bill' },
    { date: '1912-11-09', label: 'At twenty to ten the doors open on nobody', if: 'ch>=1' },
    { date: '1912-11-11', label: 'Monday: Marguerite is billed in the Sealed Aquarium', if: 'clue:monday_bill' }
  ];

  // ================================================================ ROOMS
  var IRON_SHUT = 'The iron has stopped two inches off the stage and will not be argued with. A hand goes under it. Nothing else does.';
  // The little papered door by the bar: the way he comes out, on every other night of the week.
  var BAR_DOOR = [
    { if: 'iron_up', say: 'The little door stands open, with its bolt drawn back on the far side and four stone steps going down behind it into the passage under the stalls.' },
    { if: 'ch=0', say: 'There is a door here that the wall would rather you did not notice: papered to match, no handle, no keyhole. You have been told that if anybody comes out of it at about twenty to ten, you have not seen him.' },
    { say: 'You push it. It moves by the thickness of a bolt, and stops. The bolt is on the other side.\n\nEvery other night of the week that bolt goes back at about twenty-two minutes to ten, and a man in a cloak comes through here in a hurry. Tonight nobody has drawn it. Whatever happened to the great Zephyrin, it happened before he got this far.', do: 'clue:bar_door' }
  ];
  // What the passage looks like once the shutter has gone up with the iron.
  var PASSAGE = '\n\nThe shutter has gone up with the iron, and the passage is open the whole way south. Halfway along it, under the front row of the stalls, an iron screw as thick as your leg goes up into the roof.';

  S.rooms = {
    // ------------------------------------------------ front of house (A)
    stalls: {
      name: 'The Stalls', area: 'house', pos: [6, 9.5], amb: 'room', surface: 'wood', short: 'Stalls',
      look: 'The stalls of a small gaslit variety theater from the back row: rows of red tip-up seats running down to an orchestra pit and a gilded arch, one aisle with bare wooden steps, gas brackets along the walls, a plaster cherub over the arch with a chip out of its wing.',
      nouns: 'stalls, seats, aisle, auditorium, house, proscenium, arch',
      desc: [
        { if: 'ch=0 called', say: 'The lime has come off the stage and up the aisle, turning faces white as it came, and now it is on you. Four hundred people have twisted round in their seats. The two doors are behind you, a brass handle to each hand.' },
        { if: 'ch=0', say: 'The back of the stalls, which is the best place in the house and costs nothing. Red plush, bald along the arms, runs down in front of you to the orchestra pit and a gilt arch with a chipped cherub on top of it, and under the arch six people in tights are standing on one another.\n\nIt is a thin Saturday. Four hundred and eleven, in a theater that holds nine hundred, and the front row is empty but for A13, on the aisle by the pit steps, where a man is asleep with a silk hat over his face. There is one every Saturday.\n\nBehind you are the two doors. They are shut, and they stay shut until the lime comes round.' },
        { if: 'ch=1', say: 'Black. When the iron comes down it shuts off the gas to the house on its way past, and it opens it again when it lands. It has not landed.\n\nNine hundred seats that tip up by themselves when nobody is in them. The only light there is comes under the iron, two inches high and as wide as the stage, and it shows you the front row from below, all the seats up, like teeth. One is down. One has a hat in it.\n\nYou have called down to him twice. Between you and him there are forty feet of raked floor, an open orchestra pit, and a flight of aisle steps with the brass gone off the edges, which Mr. Crisp says is wear. NO NAKED FLAME, says the notice on the door, and in a theater people mean it.' },
        { if: 'ch=2', say: 'One round of white light, as wide as a cartwheel, laid on the front row from up in the circle, and everything outside it blacker than before. A13 is in the middle of it. The man in it has his legs out in front of him, a hand on each arm of the seat, and a silk hat over his face. You can feel that light on your skin from here. He has not turned his head.\n\nIt shows you the aisle, though, and the edge of the pit. You can get to him.' },
        { if: 'ch=3', say: 'Mr. Cole has fed a length of rubber hose under the iron, and two gas brackets out of thirty are alight. It is enough to see by, and not enough to like it.\n\nZephyrin is still in A13, because the rule is that they stay where they are until a policeman has looked at them. The hat is on the seat next to him. You have hung a red rope across the end of the row so that nobody will walk into him, and you keep walking round it yourself.' },
        { if: 'ch>=5', say: 'The house is dark and the stage is not. It is twenty to ten again, as near as anybody can make it, less four hundred and eleven people. Dot Sparrow is up in the circle with both hands on the limelight. Mr. Bellweather has found the pit piano. At the two doors at the back stand Mr. Plum and Mr. Crisp, one to a handle, who have not been this near each other since the business of the coal.\n\nA13 has a dust sheet over it, and nobody is sitting anywhere close.' },
        { if: 'ch>=4 isB', say: 'You have not stood on this side of a stage in five years. From down here the Cabinet is smaller than it is in your head, and better made than you have been telling yourself, and nobody else alive would see that the left-hand door has dropped by the thickness of a playing card.\n\n{A} would. {A} has been standing at the back of this room for four nights, looking at it.\n\nA13 has a dust sheet over it. There is a square cut in the carpet all round the seat, and you know what that is the moment you see it, because you once built one for a pantomime cow.' },
        { if: 'ch>=4', say: 'The iron is up. You have been looking at the back of a wall all night, and now there is a lit room where the wall was, and people in it, and the black box standing in the middle with its doors open.\n\nNine hundred empty seats are looking at it too. A13 has a dust sheet over it, off the dress circle, and somebody has tucked the corners in.' }
      ],
      exits: {
        s: { to: 'foyer', if: '!called|doors_open', fail: [{ do: 'run:open_doors' }] },
        n: { to: 'stage', if: 'iron_up', fail: [{ if: 'ch=0', say: 'You are front of house. The stage is forty feet away, and it might as well be Peru.' }, { say: IRON_SHUT }] },
        u: { to: 'circle', label: 'the circle stairs' }
      },
      noexit: 'The foyer is behind you, through the two doors, and the circle stairs go up at the side.',
      listen: [
        { if: 'ch=0', say: 'Fourteen musicians, four hundred people breathing, and a man in the gallery with a cough he is saving for the quiet bits.' },
        { if: 'ch>=4', say: 'Rain on the roof. On the stage, somebody’s shoe. It is extraordinary how far a shoe carries in here.' },
        { say: 'Rain, a long way up. The iron ticking as it cools. Under the floor, now and then, water going somewhere on business of its own.' }
      ],
      smell: 'Oranges, dust, hot gas, and red plush that has been sat on by wet coats since 1890.'
    },
    foyer: {
      name: 'The Foyer', area: 'house', pos: [6, 11.5], amb: 'room', surface: 'stone', short: 'Foyer',
      look: 'The small front foyer of a variety theater at night: a tiled floor, a box-office window with its wooden shutter down, a cloakroom counter hung with coats, a penny weighing machine with a clock face, framed bills on the walls, and the locked street doors with rain on their glass.',
      nouns: 'foyer, lobby, tiles, doors, street doors, front doors, entrance',
      desc: [
        { if: 'ch=0', say: 'The foyer with the second house gone in and nobody minding it: a floor of wet mud and umbrella drips, a table of programs at tuppence, and the penny weighing machine ticking to itself by the stairs. Through the doors, the band is playing the gallop that means the Brambles have nearly run out of people to stand on.' },
        { if: 'ch>=4 isB', say: 'So this is how people come in. In four days you have not seen it: the black and white tiles, the gilt, the little shuttered window of {A}’s box office, the machine that will weigh you for a penny. You have only ever known what happens to them once they have sat down.\n\nA policeman’s cape is dripping on the tiles. The street doors stand open on Candlewick Street, and the rain comes in politely, three feet at a time.' },
        { if: 'ch>=4', say: 'The foyer with a policeman’s cape dripping on the tiles. The street doors stand open on Candlewick Street and the rain comes in politely, three feet at a time.' },
        { say: 'Black and white tiles with the night’s mud ground into them, and all the warmth gone out of the room with the audience. The box-office window is on the left. On the right is the cloakroom counter, where one coat is still hanging that nobody has come back for. The penny weighing machine by the stairs ticks to itself. The street doors are locked, and Mr. Crisp has the key in his vest pocket.' }
      ],
      exits: {
        n: 'stalls', w: 'box_office', e: 'stalls_bar', u: { to: 'circle', label: 'the circle stairs' },
        out: { to: 'foyer', label: 'the street', if: 'never', fail: [{ if: 'ch=0', say: 'You are paid until eleven.' }, { if: 'ch>=4', say: 'Sergeant Brill has the doorway, and is using all of it.' }, { say: 'Locked, and Mr. Crisp has the key. “Nobody in or out of my house,” he said, “until the sergeant comes.”' }] }
      },
      noexit: 'The street doors are locked. Everything else opens off this floor: the stalls ahead, the box office left, the bar right, the stairs up.',
      listen: [{ if: 'ch=0', say: 'The band, muffled, through two doors.' }, { say: 'Rain on the street doors, and the weighing machine ticking like something with a slow heart.' }],
      smell: 'Wet wool, brass polish, and the ghost of the oranges Dot sells in the interval.'
    },
    box_office: {
      name: 'The Box Office', area: 'house', pos: [3.8, 11.5], amb: 'room', surface: 'wood', short: 'Box office',
      look: 'A box office the size of a wardrobe: a wooden shutter over the window, a rack of brass pegs for ticket stubs, the mouth of a brass pneumatic tube in the wall with a shelf under it and a cord beside it, a letter rack, a clock with a stamping lever, a stool.',
      nouns: 'box office, window, shutter, grille, rack, counter',
      desc: [
        { if: 'ch>=4 isB', say: '{A}’s cupboard. A stool, a shutter, a scarf on a nail, tickets squared off in hundreds. There was always one shelf like this in the lodgings, wherever the lodgings were, with everything on it put where a hand would find it in the dark.\n\nThe mouth of the cash railway is in the wall by the stool. So that is where it all went.' },
        { if: 'ch>=3', say: 'The box office, which is really a cupboard with a window in it. Ticket stubs on their pegs, a letter rack stuffed with bills and proofs, the clock with the stamping lever, and in the wall the mouth of the cash railway, which goes all the way to the stage door and has had a busier night than it has had since 1889.' },
        { say: 'A cupboard with a window in it, and it is yours from six until the interval: a rack of ticket stubs on brass pegs, a stool, a clock with a stamping lever for the returns, and a letter rack of bills and proofs. In the wall by your elbow there is a brass tube as thick as your wrist, with a shelf under it and a cord beside it. That is the cash railway. The drapers left it behind when the Marigold stopped being a shop.' }
      ],
      exits: { e: 'foyer' },
      noexit: 'There is one way out of a box office, and it is the way you came in.',
      listen: 'The clock, and the small wind in the brass tube, which comes from somewhere under the stage.',
      smell: 'Paper, ink and pennies: a smell like the inside of a money box.'
    },
    stalls_bar: {
      name: 'The Stalls Bar', area: 'house', pos: [8.2, 11.5], amb: 'room', surface: 'wood', short: 'Bar',
      look: 'A narrow theater bar: a zinc counter, a mirror advertising stout, a row of upturned glasses, a brass till, a chalked slate of prices, a shelf of red fire buckets, and beside the counter a little door papered to match the wall so that it hardly shows.',
      nouns: 'bar, counter, zinc, mirror, glasses, till',
      desc: [
        { if: 'ch=0', say: 'Nine feet of zinc counter, and eight people leaning on it who have seen the Brambles before. The barman is drawing stout as if it owed him money.\n\nBeside the counter there is a little door papered to match the wall. It has no handle, and you are not supposed to have noticed it.' },
        { if: 'ch>=4 isB', say: 'The stalls bar, with the chairs up on the tables. You look at the little papered door before you look at anything else, because that is where he came out, every night, on time. You worked out that finish yourself, on the back of a menu, in Hull. You counted the steps.' },
        { if: 'ch>=3', say: 'The bar, wiped and shut, with the chairs on the tables and the gas turned down to a bead. The slate still says PORT 4d. The fire buckets are on their shelf, and the little papered door is where it always was, trying to look like wall.' },
        { say: 'Nine feet of zinc counter, a mirror with a stout advertisement painted across it, and glasses upside down on a cloth. The barman has gone home and left the slate unwiped. Red fire buckets stand along a shelf by the door.\n\nBeside the counter is another door, a little one, papered to match the wall. It has no handle on this side, and you are not supposed to have noticed it.' }
      ],
      exits: { w: 'foyer', n: { to: 'trap_room', if: 'iron_up', label: 'the little papered door', fail: BAR_DOOR } },
      noexit: 'The foyer is the way out. The bar is a dead end by design: it is where a theater keeps you.',
      listen: 'Glass settling on glass, and the rain on the area window behind the bar.',
      smell: 'Port, stout, cigar ash and the lemon of brass polish.'
    },
    circle: {
      name: 'The Circle', area: 'house', pos: [9.6, 9.2], amb: 'room', surface: 'wood', short: 'Circle',
      look: 'The dress circle of a small theater seen from its back row: a curve of seats, a brass rail along the front, a gas limelight on an iron stand at the rail, a chained stair going up to the gallery, and a great gas chandelier hanging in the dark over the stalls.',
      nouns: 'circle, dress circle, balcony, rail, front row',
      desc: [
        { if: 'ch=0', say: 'Four curved rows and a brass rail, a third full, and nobody looking at you. The chandelier hangs in front of you close enough to touch. At the rail the lime boy has both hands on the limelight and his whole face screwed up with the responsibility.' },
        { if: 'ch=1', say: 'Four curved rows and a brass rail, and past the rail nothing at all: a dark you could put your arm into, with one thin line of light along the bottom of it where the iron has stopped short of the stage.\n\nThe limelight stands at the rail where the lime boy left it, its gas hose running back along the floor and in through a hole in the wall.' },
        { if: 'ch=2', say: 'The limelight is hissing at the rail, too bright to look at. Past it, a long white cone with dust going round in it, and at the far end of the cone, very small and very clear, a man in the front row with a hat over his face.' },
        { if: 'ch>=5', say: 'Dot has the limelight. She has taken her shoes off so as to stand properly, she has been told which are the taps, and she is not to be spoken to. Over the rail, the stage is a small bright box with people in it, waiting.' },
        { if: 'ch>=4 isB', say: 'The circle, where the cheap half of the good seats are. You look at the sight lines before you look at anything. From the third row you can see the top of the Cabinet, which is bare deal. In York you had it painted black, for exactly this reason. He has had it for five years, and he never came up here to look.' },
        { if: 'ch>=4', say: 'The circle, empty. From up here you can see straight down onto the lit stage and the little group of people standing about on it, not talking. The Marigold was built for that view, and does not often get it for nothing.' },
        { say: 'Four curved rows and a brass rail, and the chandelier hanging in front of you close enough to touch, dark and enormous, dropping its own small rain of dust. Over the rail are the stalls, with two gas brackets burning out of thirty, and the gray iron where the stage ought to be. The limelight stands at the rail, burned out, its hose running back along the floor and in through a hole in the wall.' }
      ],
      exits: { d: { to: 'foyer', label: 'the circle stairs' }, w: 'office' },
      noexit: 'The stairs go down to the foyer; the manager’s office is to the west. The gallery stairs above are chained at the top.',
      listen: [{ if: 'ch=0', say: 'The band, from above: you can hear the drummer breathing.' }, { say: 'Dust falling off a chandelier is almost a sound, and the rain on the roof is certainly one.' }],
      smell: 'Dust, warm brass and the sweetish stink of limelight gas.'
    },
    office: {
      name: 'The Office', area: 'house', pos: [2.6, 9.4], amb: 'room', surface: 'wood', short: 'Office',
      look: 'A cramped theater manager’s office over the foyer: a rolltop desk piled with bills, a small green safe with the door ajar, framed photographs of old companies, a dead fire, and a brass speaking tube on the wall with a whistle in its mouth.',
      nouns: 'office, managers office, desk, rolltop, fire, photographs',
      desc: [
        { if: 'ch>=4 isB', say: 'Mr. Crisp’s office, with its door open, its safe open, and Mr. Crisp not in it. You look along the photographs for the two of you, which is foolish. The Marvells never played the Marigold. The Marvells played Goole.' },
        { if: 'ch>=4', say: 'The office with its door standing open and its safe standing open and Mr. Crisp not in it. Twenty-two years of companies look down at a desk with nothing left in it worth hiding.' },
        { say: 'A room the size of a bath, over the foyer, with a window onto Candlewick Street and a fire that went out at eight. A rolltop desk carries the bills in three leaning towers. A little green safe stands under the window. The walls are papered with photographs, one company for every year since 1890, everybody in the front row sitting with their hands on their knees. On the wall by the door is a brass speaking tube with a whistle in its mouth, lettered PROMPT.' }
      ],
      exits: { e: 'circle' },
      noexit: 'One door, out to the circle. Mr. Crisp likes a room with one door.',
      listen: 'Rain on the window, and now and then a breath of sound out of the speaking tube, like a shell held to the ear.',
      smell: 'Cold ash, cigars, and the vinegary smell of a safe that is kept shut on damp paper.'
    },

    // ------------------------------------------------ backstage (B)
    stage: {
      name: 'The Stage', area: 'stage', pos: [6, 6.5], amb: 'room', surface: 'wood', short: 'Stage',
      look: 'The bare stage of a small variety theater from the wings: scuffed boards, a black-painted mirrored cabinet standing center, a drop of painted marigolds half flown out, the back of a gray iron curtain downstage, and a single pilot lamp on a stand.',
      nouns: 'stage, boards, cabinet, floor, deck, iron, safety curtain',
      desc: [
        { if: 'ch=0 called', say: 'The lime has gone off the stage, and the work lamp makes everything the color of dishwater. The black box stands open and empty. Beside it the girl in spangles has her arm out toward the back of the house, and is smiling as if somebody had pinned it on.' },
        { if: 'ch=0', say: 'The stage from the wings, four feet back from the edge, which is as near as you are allowed. Out in the light the Aerial Brambles are getting down off one another to applause.\n\nBehind the cloth with the marigolds on it, where the house cannot see, the black box is standing on its casters with its doors shut and a masked man waiting beside it, quite still, with his back to you. You do not need to go any closer. You know how it opens.' },
        { if: 'ch>=5', say: 'The boards are swept and chalked, the marigolds are in, and the black box stands behind them with its doors shut. Everybody is where they were at twenty to ten, which is the idea.\n\nMiss Stagg is at the side with Sergeant Brill, where she has been asked to stand. She has noticed that the brace on the third flat wants tightening. She has not said so. You saw her not say it.' },
        { if: 'ch>=4 isA', say: 'You are standing on a stage. They all slope, and your ankle remembers it before you do.\n\nAnd there it is, near enough to touch, with its doors open: black outside, a gold line running round inside, two mirrors in brass frames. There is a place at the height of your hip where the paint has worn through to the wood. You know that without looking, because you wore it.\n\nIn front of you is the whole dark bowl of the house, and nine hundred empty seats leaning in.' },
        { if: 'ch>=4', say: 'The iron is up at last, and the whole dark bowl of the house stands open where it was. You have never cared for this view. You were always the one behind the box.\n\nThe Cabinet stands in the middle with its doors open. The marigold cloth hangs crooked where somebody let go of it. Nine hundred empty seats lean in to see what you will do.' },
        { say: 'A bare stage after a house has gone: the work lamp on its stand, throwing one long shadow of the Cabinet; the marigold cloth, half flown out; a broom where somebody dropped it. Downstage is the back of the iron, gray and riveted and as wide as a street, stopped two inches off the boards. Everything in the building that is not nailed down is rolling very slowly toward the gap.' }
      ],
      exits: {
        w: 'prompt', e: 'dock', d: { to: 'trap_room', label: 'the trap steps' }, u: { to: 'fly_floor', label: 'the fly ladder' },
        s: { to: 'stalls', if: 'iron_up', fail: [{ if: 'ch=0', say: 'That way is the audience. In four days nobody has told you what happens to an assistant stage manager who walks out in front of one, but you can guess.' }, { say: IRON_SHUT }] }
      },
      noexit: 'Prompt corner to the west, scene dock to the east, the trap steps down, the fly ladder up, and the iron where the audience should be.',
      listen: [{ if: 'ch=0', say: 'The band, through the boards, from underneath, which is how a stage hears it.' }, { say: 'A theater with nobody in it hums. Under the hum are water in a pipe, and the rain on the roof, sixty feet up.' }],
      smell: 'Size, sawdust, hot lamp, and the cold-stone smell that comes up through the trap.'
    },
    prompt: {
      name: 'The Prompt Corner', area: 'stage', pos: [3.6, 6.5], amb: 'room', surface: 'wood', short: 'Prompt corner',
      look: 'A stage manager’s prompt corner: a little desk with a shaded lamp, a board of brass cue switches with glass jewels over them, a speaking tube on the wall, a wicker basket, a horn phonograph on a shelf, a row of brass gas taps, and a tall stand for the prompt book.',
      nouns: 'prompt corner, corner, desk, prompt desk, flat, canvas flat',
      desc: [
        { if: 'ch=0', say: 'The prompt corner is in two halves, and tonight you are in the wrong one.\n\nRound a canvas flat that you cannot see past is the corner proper: her desk, her lamp, her book. On this side, at your elbow, is the repeater, seven brass switches under seven little glass jewels, and a strip of floor to stand on where people can get by you.\n\nThe man himself has just got by. Black cloak, black half-mask, white gloves, silk hat, and not a word to you or anybody, which they say is how he always is. He has left a little lavender water on the air. It is not what you would have guessed of him.\n\n“Stand by, everybody,” says Miss Stagg’s voice, on the other side of the canvas. “Stand by, one.”' },
        { if: 'ch>=4 isA', say: 'So this is where {B} has been all night: six square feet, a row of switches, and a canvas flat to look at. On the back of the flat somebody has penciled four days of small, careful notes, and you know the writing.\n\nThe phonograph is on its shelf. The basket is under the desk. The lamp has a green shade with a burn in it the shape of Ireland.' },
        { if: 'ch>=3', say: 'The prompt corner, which is six square feet and runs a building. The jewels on the cue board are dark. The prompt book is on its stand, the property basket under the desk, the workbox on top of it. The phonograph sits on its shelf with its horn turned to the wall, like something that would rather not be asked.' },
        { say: 'Somebody has folded the flat back, and it turns out to be one room after all. Six square feet: a desk, a lamp with a green shade, and the board of brass switches under little glass jewels, which is how a building this size is told what to do. The prompt book stands open on its stand. There is a wicker property basket under the desk, a horn phonograph on a shelf, a row of gas taps, and on the wall a speaking tube lettered OFFICE, with its whistle in.' }
      ],
      exits: { e: 'stage', w: { to: 'stage_door', label: 'the stage-door passage' }, u: { to: 'dressing_room', label: 'the stone stairs to No 1 dressing room' }, d: { to: 'workshop', if: 'ch>=2', label: 'the workshop stairs', fail: [{ say: 'The workshop stairs are stacked to the ceiling with the Dancing Dollies’ hampers. Somebody will have to shift them, and it will not be before eleven.' }] } },
      noexit: 'The stage is east and the stage-door passage west. The stone stairs go up to his dressing room, and a narrow stair goes down to the workshop.',
      listen: 'The building, and the gas, and the little tick in the speaking tube when somebody moves in the office at the other end of it.',
      smell: 'Pencil, wicker, lamp oil, and a thread of lavender water from somebody’s handkerchief.'
    },
    dock: {
      name: 'The Scene Dock', area: 'stage', pos: [8.4, 6.5], amb: 'room', surface: 'stone', short: 'Scene dock',
      look: 'A scene dock stacked with painted flats on edge, a whitewashed brick wall, a wicker dove hamper, rolled cloths, a paint frame with pots of glue and whitewash, and big dock doors barred with a plank.',
      nouns: 'dock, scene dock, flats, scenery, paint, dock doors',
      desc: [
        { if: 'ch>=4 isA', say: 'You would know a scene dock blindfolded, by the cold. You and {B} spent most of the winter of 1906 in rooms like this, eating chips out of the paper and sitting on somebody else’s Versailles.' },
        { if: 'ch>=3 clue:dove_case', say: 'The scene dock: flats on edge like books on a shelf, whitewash coming off the wall onto everything that touches it, and Mr. Bellweather’s dove hamper behind the painted street, open, with one feather in it and no doves.' },
        { if: 'ch>=3', say: 'The scene dock: flats on edge like books on a shelf, whitewash coming off the wall onto everything that touches it, and Mr. Bellweather’s dove hamper behind the painted street, shut, with his name on it.' },
        { say: 'A cold brick room with the dock doors barred at the far end and the whole Marigold’s scenery stacked in it on edge: a street, a palace, two woods, and a garden with the moon painted in the wrong place. Pots of glue and whitewash stand under a paint frame, and the whitewashed wall comes off on your sleeve if you so much as think about leaning. A wicker hamper with a brass plate on it, C. BELLWEATHER, has been pushed in behind the street.' }
      ],
      exits: { w: 'stage' },
      noexit: 'The dock doors are barred with a plank the length of a boat’s mast, and the only other way is back to the stage.',
      listen: 'Rain on the dock doors, close and loud, and a dove somewhere making the sound a dove makes.',
      smell: 'Glue, whitewash, wet brick and birds.'
    },
    fly_floor: {
      name: 'The Fly Floor', area: 'over', pos: [8.4, 4.4], amb: 'tower', surface: 'wood', short: 'Fly floor',
      look: 'A narrow wooden gallery high above a stage: a pin rail of belaying cleats with hemp lines coming down out of the grid, a sandbag hanging, an iron winch with a brake wheel, and the drop below lit only by one lamp.',
      nouns: 'fly floor, flies, gallery, pin rail, rail, cleats, lines, ropes, grid',
      desc: [
        { if: 'ch>=4 isA', say: 'Your ankle does not care for ladders, and says so all the way up.\n\nThen it is worth it. The stage is a lit square a long way down, with people walking about on their own shadows, and the house beyond it like weather. {B} always said that you had to see an act from above to know if it was any good. You always said that that was not where the money sat.' },
        { if: 'ch>=4', say: 'The fly floor, with the iron hauled up at last and the winch standing with its pawl in. From up here the stage is a lit square a long way down, with people standing on it, and the whole house beyond it like weather.' },
        { say: 'A plank gallery twenty-eight feet up with no rail worth the name on the stage side, and the drop doing its best to pull your eyes down into it. Hemp lines come out of the dark grid above and go off to their cleats on the pin rail, each one chalked with what it flies. At the downstage end, on its own iron bedplate, is the winch that works the iron: a drum, a brake wheel, and a cover over the gear train with two bolts out of it.' }
      ],
      exits: { d: { to: 'stage', label: 'the fly ladder' } },
      noexit: 'Twenty-eight feet of nothing, and a ladder. Take the ladder.',
      listen: 'Rain on the roof, right overhead now, and the grid creaking as it cools.',
      smell: 'Hemp, hot dust and rain coming through a roof vent.'
    },
    dressing_room: {
      name: 'Zephyrin’s Dressing Room', area: 'over', pos: [3.6, 4.4], amb: 'room', surface: 'wood', short: 'Dressing room',
      look: 'A star dressing room: a mirror ringed with bare bulbs, a shelf of greasepaint sticks, a wig block with a brushed opera hat on it, a leather trunk with brass corners, a basin, and a kettle on a gas ring.',
      nouns: 'dressing room, room, mirror, bulbs, shelf, basin',
      desc: [
        { if: 'ch>=4 isA', say: 'The star’s room. It has a door, a kettle and a window. You have dressed in coal holes and corridors, and once, in Cork, in a confessional, and you have never in your life had a kettle.\n\nThe silk hat is on its block. The trunk is under the window. Nobody has turned off the lights round the mirror, and you look, and wish you hadn’t. It has been a long night.' },
        { if: 'solved:trunk', say: 'The dressing room, with its trunk standing open under the window and the lining of the lid hanging down. The greasepaints are on their shelf. The hat on the block has not been touched. The kettle has gone cold on its ring.' },
        { say: 'The only dressing room in the Marigold with its own door and its own kettle. A mirror ringed with bulbs, four of them dead; a shelf of greasepaint sticks worn into shapes; a towel folded in three, which is the tidiest thing in the building. On the wig block by the mirror is a silk opera hat, brushed. Under the window is a leather trunk with brass corners, locked, with ZEPHYRIN painted on the lid by somebody who was paid by the letter.' }
      ],
      exits: { d: { to: 'prompt', label: 'the stone stairs' } },
      noexit: 'Down the stone stairs is the only way, unless you fancy the window and a forty-foot drop into Pump Court.',
      listen: 'The kettle ticking as it cools, and a tap dripping twice a minute, which is worse than a tap dripping steadily.',
      smell: 'Greasepaint, spirit gum, hair oil and cold tea.'
    },
    stage_door: {
      name: 'The Stage Door', area: 'stage', pos: [1.6, 6.5], amb: 'room', surface: 'stone', short: 'Stage door',
      look: 'A stage doorkeeper’s cubbyhole: a hatch onto a brick passage, a signing-in book on a chain, a board of keys on nails, a kettle, a kerosene stove, a cat asleep on a parcel shelf, and the night street beyond a glass door.',
      nouns: 'stage door, door, hatch, cubby, cubbyhole, passage',
      desc: [
        { if: 'ch=4 isA', say: 'Mr. Plum takes his cap off to you, which nobody has done at a stage door in years, and then holds it over the cat, so as not to make a favorite of anybody.\n\nThe street door is open, and a constable is standing in it, getting wet on Sergeant Brill’s instructions. There is no room for him inside, on account of Bellows.' },
        { if: 'ch>=4', say: 'The stage door with the street door open and a constable standing in it getting wet, because Sergeant Brill has told him to and because there is no room in the cubbyhole with Bellows in it.' },
        { say: 'A brick passage, a glass door onto Pump Court with the rain going sideways past it, and a cubbyhole the size of a sentry box with Mr. Plum in it. A signing-in book lies open on the hatch, chained to a nail; a board of labeled keys hangs behind; a kettle sits on a kerosene stove; and on the parcel shelf, where the brass tube of the cash railway comes through the wall, a large tabby cat is asleep on the warm part.' }
      ],
      exits: { e: { to: 'prompt', label: 'the stage-door passage' }, out: { to: 'stage_door', label: 'the street', if: 'never', fail: [{ if: 'ch=0', say: 'You are paid until eleven.' }, { if: 'ch>=4', say: '@plum: Not till the sergeant’s done with you, duck.' }, { say: '@plum: Nobody out, duck. Not you, not me, not the cat. Mr. Crisp’s orders, and mine before they were his.' }] } },
      noexit: 'East into the building. The street door Mr. Plum will not open, and he is seventy and immovable.',
      listen: 'Rain in Pump Court, a cat snoring, and a kettle thinking about it.',
      smell: 'Kerosene, wet brick, strong tea and cat.'
    },
    trap_room: {
      name: 'The Trap Room', area: 'under', pos: [6, 8.0], amb: 'tunnel', surface: 'stone', short: 'Trap room',
      look: 'The space under a stage: heavy timber posts and joists overhead, a wooden lift platform in a guide frame with a hemp line going up over a pulley and an iron cage of brass weights on the other end of it, a long brake lever, a property trolley, and a low brick passage going away into the dark.',
      nouns: 'trap room, under the stage, cellar, lift, frame, timbers',
      desc: [
        { if: 'ch>=5', say: 'The trap room, swept, with a lamp hung where it will do some good. The lift is at stage level. The brake lever stands beside it, polished where a hand takes it. Through the boards, a hand’s breadth over your head, you can hear Mr. Bellweather trying the pit piano and finding out which notes it has.' },
        { if: 'ch>=4 isA', say: 'What is under every stage: posts, ropes, somebody’s forgotten boot, and a lift no bigger than a tea table. You used to know places like this very well, and always in the dark, and always with your elbows in.' + PASSAGE },
        { if: 'ch>=4', say: 'The trap room. The lift is at stage level, with its cage of weights hanging on the other end of the line, and Mr. Cole’s box of loose plates open on the floor.' + PASSAGE },
        { say: 'A stone room as high as a tall man, right under the stage, with the whole weight of the Marigold coming down through four oak posts. The lift sits in its guide frame with a hemp line going up over a pulley; on the other end of the line hangs an iron cage of brass plates. There is a box of loose weights on the floor, a flat trolley against the wall, and a brake lever polished bright where a hand takes it. A low brick passage goes away south, under the stalls.' }
      ],
      exits: { u: { to: 'stage', label: 'the trap steps' }, w: 'workshop', s: { to: 'stalls_bar', if: 'iron_up', label: 'the understage passage', fail: [
        { if: 'ch=0', say: 'The passage under the stalls is his, at this time of night. He will be wanting it in a few minutes, and he will not want you in it.' },
        { say: 'The passage runs south under the stalls, round a bend, and comes up by the bar. You get as far as the bend. An iron shutter has come down across it: fire regulations. It hangs on the same chain as the big one, and it has stopped where the big one stopped, two inches off the floor. You could get a hand under it. You could not get anything else.' }
      ] } },
      noexit: 'Up the trap steps to the stage, west into the workshop, and south along the passage under the stalls.',
      listen: 'Water going somewhere, the house sighing through the grating, and your own feet on stone.',
      smell: 'Cold stone, oil, hemp and old river.'
    },
    workshop: {
      name: 'Cole’s Workshop', area: 'under', pos: [3.6, 8.0], amb: 'room', surface: 'stone', short: 'Workshop',
      look: 'An illusion builder’s workshop in a cellar: a bench under a lamp, a wall of hand tools each hung on its own painted outline, drawings pinned up four deep, a half-silvered mirror panel on edge in a rack, a long wooden crate on chocks, shavings on a stone floor.',
      nouns: 'workshop, shop, bench, tools, cellar, shavings',
      desc: [
        { if: 'ch>=4 isA', say: '{B} used to describe this room to you. Not this one; the one there was going to be, when there was money. Every tool on the wall with its shape painted behind it. A glue pot that was never let go cold. A chair that faced the door, so that you could come in and be shown things.\n\nMr. Cole has been living in it for twenty-two years, and has never thought to be happy about it.' },
        { if: 'ch>=4', say: 'The workshop, with Mr. Cole’s chair pushed back from the bench, which you would bet he has never once left pushed back.' },
        { say: 'A cellar as neat as a chapel. Every tool on the wall has its shape painted on the board behind it, so that a gap shouts. Drawings are pinned over the bench in four layers, the oldest gone the color of weak tea. A panel of half-silvered glass stands on edge in a padded rack. By the stairs, on two chocks, is a long crate stenciled SEALED AQUARIUM · MARIGOLD · NOT WANTED ON VOYAGE, with a brass letter lock through its hasp and a carrier’s label on a string.' }
      ],
      exits: { e: 'trap_room', u: { to: 'prompt', if: 'ch>=2', label: 'the workshop stairs', fail: [{ say: 'The stairs to the prompt corner are stacked to the ceiling with the Dancing Dollies’ hampers.' }] } },
      noexit: 'The trap room is east and a narrow stair goes up to the prompt corner.',
      listen: 'A clock somewhere in the wall of tools, and the hemp in the trap room creaking as the lift settles.',
      smell: 'Sawdust, linseed oil, hot glue and new paint.'
    }
  };

  // ================================================================ SHARED RULES
  // A thing that holds a puzzle opens it when you look at it, and goes on saying what it
  // told you once it is solved.
  function EXAM(pid, done) { return [{ if: 'solved:' + pid, say: done }, { do: 'puzzle:' + pid }]; }
  // The same, but it needs something first, and says so in plain words.
  function NEEDS(pid, cond, want, done) { return [{ if: 'solved:' + pid, say: done }, { if: cond, do: 'puzzle:' + pid }, { say: want }]; }

  // The speaking tube: one blows the whistle, the other pulls the plug out. It is how the
  // two of them first hear each other in five years.
  var TUBE_A = [
    { if: 'tube_open', say: 'The tube is open. Put your ear to it and you can hear the other end of the building: a pencil, a kettle, the rain on a different roof.' },
    { if: 'ch=0', say: 'A brass speaking tube with a whistle plugged into its mouth. Blowing it now would be the end of a short career.' },
    { do: 'hold:tube:blow', say: 'You take a breath and blow into the brass. A long way off, on the other side of the iron, something very small shrieks.\n\nYou keep blowing. It is no use unless there is somebody there to take the plug out. (Tap {B}’s face, and be {B}.)' }
  ];
  var TUBE_B = [
    { if: 'tube_open', say: 'The tube is open, and the office end of it breathes at you whenever anybody moves up there.' },
    { do: 'hold:tube:plug', say: 'You take hold of the plug and hold it ready to pull. The tube goes to the manager’s office, in the front of the house. All it wants is somebody at the other end. (That would be {A}.)' }
  ];
  // The cash railway: the carrier is loaded at one end and the lever held over at the other.
  var RAIL_A = [
    { if: 'rail_open', say: 'The mouth of the cash railway, with its brass carrier sitting in it like a shell in a gun. Anything small enough can go to the stage door in the time it takes to say so. (You can *send* a thing to {them}.)' },
    { if: 'ch=0', say: 'A brass tube, a shelf, a cord. The building was a draper’s before it was a theater, and the counters sent their money along this. Somebody has kept it oiled ever since, for reasons of their own.' },
    { do: 'hold:carrier:load', say: 'You screw the carrier shut, drop it in the tube and hold on to the cord. It gives half an inch and stops. There is a lever at the far end that lets it through, and the far end is at the stage door. (Tap {B}’s face, and be {B}.)' }
  ];
  var RAIL_B = [
    { if: 'rail_open', say: 'The receiving end of the cash railway, on a shelf that a cat has had the use of. (You can *send* a thing to {them}.)' },
    { do: 'hold:carrier:lever', say: 'You reach round the cat, put your hand on the little brass lever and hold it over. In the wall, a bellows the size of a suitcase takes its first breath in years. The other end of this is in the box office. (That would be {A}.)' }
  ];
  // The limelight: aimed in the circle, fed with gas from the table in the prompt corner.
  var LIME_A = [
    { if: 'ch=0', say: 'The lime boy would rather be shot than let you touch it. He is thirteen, and it is the most important thing in the building, and he is quite right.' },
    { if: 'ch>=5', say: 'Dot has it. She has been told which are the taps, and she is not to be spoken to.' },
    { if: 'clue:body', say: 'The limelight stands where you left it, pointing at the front row. The lime has burned down to a gray stub.' },
    { if: 'lime_lit', say: 'You leave it alone. It is pointing where you want it, and it is hot enough to fry an egg.' },
    { if: '!tube_open', say: 'The lime is in and the shutter works, and it is on its own pipe, so that it will burn whatever the house does. But the taps for it are on the stage side of the iron, and nobody there knows that you want them. There is a speaking tube in the manager’s office.' },
    { if: '!clue:one_over', say: 'You could put it on him. But you can only do that to a man once, and if he has a ticket he has a right to be asleep. Count first. The rack in the box office knows how many you sold, and Dot knows how many went home.' },
    { do: 'hold:limelight:aim', say: 'You swing the limelight over the rail, put your eye along the top of the housing and lay it on the front row. Then you hold it there. It wants nothing now but gas, and the taps are in the prompt corner. (Tap {B}’s face, and be {B}.)' }
  ];
  var LIME_B = [
    { if: 'clue:body', say: 'The two taps marked CIRCLE LIME are shut again. HOUSE is still dead.' },
    { if: 'lime_lit', say: 'Two taps, wide open, and the gauge up off its stop. You keep an eye on it.' },
    { if: '!tube_open', do: 'clue:gas_table', say: 'A row of brass taps. HOUSE turns, and does nothing: its valve is in the iron’s own groove, and shuts when the iron comes by. CIRCLE LIME is on a pipe of its own. But a limelight wants somebody at the other end to point it, and nobody has asked you.' },
    { if: '!clue:one_over', do: 'clue:gas_table', say: 'You put a hand on the taps marked CIRCLE LIME.\n\n@harriet: What for?\n\nIt is a fair question. You have not got an answer yet that would get a limelight lit in an empty house. ({A} is counting them.)' },
    { do: 'clue:gas_table hold:limelight:gas', say: 'You open the tap marked CIRCLE LIME.\n\n@harriet: What for?\n\nYou tell her. Four hundred and eleven in, four hundred and eleven out, and there is still a man in A13.\n\nMiss Stagg does not say anything. Then she reaches past your arm and opens the second tap, which you had forgotten, and keeps her hand on it. Over the house, something begins to hiss. ({A} is at the limelight, or ought to be.)' }
  ];
  // The pit grating: an arm from the house, a push from the far side of the shutter.
  var GRATE_A = [
    { if: 'clue:glove', say: 'The grating is leaning against the pit rail, and there is a square black hole where it was.' },
    { if: 'ch<3', say: 'An iron grating in the floor of the pit, by the first fiddle’s chair. It is where the house breathes. Cold air comes up through it from the passage underneath, and every coin the band has ever dropped has gone the other way.' },
    { do: 'hold:grating:reach', say: 'You lift the grating out, lie down on the floor of the pit and put your arm in to the shoulder. Stone. Dust. A sixpence. And something pale, lying on the floor of the passage, hard up against an iron shutter, and your fingers are four inches short of it.\n\nYou stay where you are, with your cheek on the floor. ({B} might get at it from the other side of the shutter.)' }
  ];
  var GRATE_B = [
    { if: 'iron_up', say: 'The passage goes the whole way through now, under the stalls and round the bend, to four steps and a little door with a bolt on it.' },
    { if: 'clue:glove', say: 'The shutter is still two inches off the floor of the passage, and there is nothing on the other side of it now but dust with a clean place in it.' },
    { if: 'ch<3', say: 'You go down the passage with your lamp as far as the bend. An iron shutter has come down across it and stopped two inches off the floor, like its big brother upstairs. You hold the lamp to the gap. On the other side the stones go on into the dark, toward the bar.' },
    { do: 'hold:grating:push', say: 'You lie down on the stones, hold the lamp to the gap and look along the floor with one eye. Just on the other side there is something white. A hand goes under, and an arm does not. You fetch the longest lath out of Mr. Cole’s rack, get the end of it behind the thing and wait. Farther on there is a square of gray light coming down from the pit. ({A} could reach it from up there.)' }
  ];
  // The iron: the winch hauls it, and somebody in front has to lift it clear of what it is caught on.
  var IRON_B = [
    { if: 'iron_up', say: 'The winch stands with its pawl in, and the iron is up where it belongs.' },
    { if: 'solved:winch !clue:glove', say: 'The slow gear is in, and turns like a watch. But if you haul up three tons crooked it will jam in its guides for a week, and from here you cannot see which end is caught. Somebody has to get an arm down there and feel. ({A} could, through the grating in the pit.)' },
    { if: 'solved:winch', do: 'hold:iron:winch', say: 'You let in the slow gear, take the brake off and lean on the handle. The drum turns by the width of a finger, and the whole iron groans and waits. You hold it there, with your boots against the bedplate. (Somebody has to lift it clear from the front. That would be {A}.)' },
    { if: 'has:pinion', do: 'clue:winch_short puzzle:winch', say: 'You take the cover off the slow gear and lay the loose wheels out on your handkerchief, with the one from the lost property box at the end of the row.' },
    { do: 'clue:winch_short', say: 'The iron goes up every night on the quick gear, which is no use to you: that will lift it, but it will not lift it off anything. For that there is the slow gear, under a cover with two bolts out of it. You take the cover off. Four pegs, and a wheel gone. It wants a small one. It wants twelve teeth.\n\nThere is a tag on the empty peg in Miss Stagg’s writing. MISSING. MAY. TOLD MR. CRISP. And under that: TOLD MR. CRISP.' }
  ];
  var IRON_A = [
    { if: 'iron_up', say: 'The iron is up in the roof, and the stage is a lit room at the end of the house.' },
    { if: 'ch=0', say: 'You cannot see it from here. It is up over the arch, three tons of it, waiting for half past ten, when it comes down whether there is a fire or not.' },
    { if: 'ch<3', do: 'clue:iron_jam', say: 'A gray iron wall the whole width of the arch, with SAFETY CURTAIN painted across it, and an advertisement for liver salts. Under it is a line of light two inches high. You could kneel down and put your hand through, if you could see where to kneel.' },
    { if: 'solved:winch clue:glove', do: 'hold:iron:bar', say: 'You take one of the brass posts out of the pit rail, climb up by the footlights, and get the end of it under the iron between the fourth light and the fifth. Then you put your weight on it, and keep it there. Your ankle has an opinion about this. (It wants winding from above. That would be {B}.)' },
    { if: 'clue:glove', say: 'It is caught between the fourth footlight and the fifth. You could lever it clear, if somebody were winding it up at the same time. ({B} would have to see to the winch, on the fly floor.)' },
    { do: 'clue:iron_jam', say: 'You kneel at the footlights and look under. Two inches of light, a floor, somebody’s boots going by. It is caught on something in its channel, somewhere along thirty feet, and you cannot see where.' }
  ];

  // ================================================================ ITEMS
  S.items = {
    program: {
      name: 'program', article: 'your', nouns: 'program, bill, paper, playbill',
      look: 'A twopenny theater program for the second house, folded once, with the night’s turns listed in two columns and a hand-drawn marigold at the top.',
      art: 'program',
      desc: [{ if: 'isB', do: 'clue:program note:running', say: 'The front-of-house program, which nobody backstage has ever read. It gives the Cabinet a line and a half:\n\n“ZEPHYRIN. THE VANISHING ACT. The Cabinet is seen to be empty, and Mr. Zephyrin nevertheless returns by the doors at the back of the stalls. Patrons are asked not to go and look for him first.”' },
      { do: 'clue:program note:running', say: 'Tuppence, on paper that gives at the fold.\n\nOVERTURE, the Marigold Orchestra, Mr. Dovey\nLITTLE FREDDO, comic singer\nTHE DANCING DOLLIES, six of them\nTHE GREAT BELLWEATHER, cards, doves and a borrowed watch\nINTERVAL, ten minutes to nine until ten past\nTHE AERIAL BRAMBLES, acrobats\nZEPHYRIN. THE VANISHING ACT.\n\nAnd under that, smaller: “The Cabinet is seen to be empty, and Mr. Zephyrin nevertheless returns by the doors at the back of the stalls. Patrons are asked not to go and look for him first.”' }]
    },
    house_plan: {
      name: 'house plan', article: 'your', nouns: 'house plan, seating plan, chart, plan of the seats',
      look: 'A printed seating plan of a small theater on card, with the stalls rows lettered A to N, one seat inked over, and pencil ticks against the rows.',
      art: 'plan',
      desc: [
        { if: 'solved:alibi', say: 'The plan of the house, with the whole night set out on it in pencil: who was where at nine o’clock, and who was where at twenty to ten, and one name that nobody can vouch for either time.' },
        { if: 'ch>=3 clue:door_book clue:trolley', do: 'puzzle:alibi', say: 'You turn the plan over. The back is clean card, and big enough to put a whole night on.' },
        { if: 'ch>=3', say: 'The plan of the house: four hundred and eleven ticks, and one seat inked over.\n\nThe back of it is clean, and you could set the whole night out there, everybody and every hour, once you had been round and asked. Two things you would need are on {B}’s side: the signing-in book at the stage door, and whatever it was that was dragged along the floor of the trap room.' },
        { do: 'clue:a13_plan', say: 'The stalls lettered A to N, the circle in a curve, the gallery in a slab, and every seat a little printed square for you to tick. You have ticked four hundred and eleven of them.\n\nOne square is inked over solid: row A, on the aisle, A13. Beside it Mr. Crisp has written KEEP. No ticket is ever printed for it. You asked him why on Wednesday, and he said the seat was not safe, and when you asked what could be unsafe about a seat he had to go and see to something.' }
      ]
    },
    knife: {
      name: 'folding knife', article: 'your', nouns: 'knife, folding knife, pocket knife, blade',
      look: 'A worn bone-handled folding knife with two blades, a spike and a screwdriver, the brass bolsters polished by years of a pocket.',
      art: 'knife',
      desc: 'Bone handle, two blades, a spike and a flat screwdriver, worn to the shape of your hand. It has cut rope, cheese, hinges out of bad wood, and on one occasion {A} out of a corset.'
    },
    hand_lamp: {
      name: 'hand lamp', article: 'your', nouns: 'lamp, hand lamp, lantern, my lamp',
      look: 'A small theater hand lamp: a nickel body, a bull’s-eye lens, a wire handle and a sliding shutter, dented on one side.',
      art: 'handlamp',
      desc: 'A nickel hand lamp with a bull’s-eye lens and a shutter, issued to you on Tuesday, with a dent in it from somebody else. It throws a round of light about the size of a face. It is the only light in the building that goes where you tell it.',
      keep: { say: 'You try it against the brass carrier. It is half an inch too fat. And you would only want it back: there is no gas laid on under the stage.' }
    },
    cue_sheet: {
      docEnd: 'Three has a line through it', name: 'cue sheet', nouns: 'cue sheet, cues, sheet, running order, list',
      look: 'A theater cue sheet on a clip: a column of times, a column of seven numbered cues in neat pencil, one of them struck out in a different pencil.',
      art: 'cuesheet',
      desc: [
        { if: 'isB', do: 'clue:cue_sheet clue:cue_three note:cues', say: 'The Cabinet, in Miss Stagg’s pencil, with the times down the left:\n\n9:36 · One. Lime up, band in.\n9:37 · Two. Doors open.\n9:37 · Three. Pistol, dark.\n9:38 · Four. Doors to.\n9:38 · Five. Doors open.\n9:39 · Six. Lime to the back of the house.\n9:40 · Seven. Band out, lights up.\n\nThree has a line through it, and a date: Thurs.\n\nIt was cut. It was cut two days ago. And tonight you put up the third switch, with its empty jewel and no wire on it, because a voice behind a canvas flat said “Three. Pistol, dark,” as clear as you like. Who calls a cue that is not there any more?' },
        { do: 'clue:cue_sheet note:cues', say: 'The Cabinet, in Miss Stagg’s pencil, with the times down the left:\n\n9:36 · One. Lime up, band in.\n9:37 · Two. Doors open.\n9:37 · Three. Pistol, dark.\n9:38 · Four. Doors to.\n9:38 · Five. Doors open.\n9:39 · Six. Lime to the back of the house.\n9:40 · Seven. Band out, lights up.\n\nThree has a line through it, and a date: Thurs. ({B} was the one with the switches. {B} would know whether anybody called it.)' }
      ]
    },
    flipbook: {
      name: 'flip-book', nouns: 'flip book, flipbook, book, souvenir, penny book, pictures',
      look: 'A penny flip-book of photographs bound at one edge with a brass staple, its cover printed THE VANISHING ACT in red on cream.',
      art: 'flipbook',
      desc: [
        { if: 'solved:flipbook isA', say: 'Thursday’s Cabinet, forty-eight pages of it. The hat that touches the gold line. The lump of a ring under the left glove. And the hinge, at the bottom of the left-hand door, which you have not mentioned to anybody.' },
        { if: 'solved:flipbook', say: 'Thursday’s Cabinet, forty-eight pages of it. The hat that touches the gold line. The lump of a ring under the left glove. {A} says there is nothing else in it, a little too quickly.' },
        { do: 'puzzle:flipbook' }
      ]
    },
    old_bill: {
      name: '1906 bill', nouns: 'old bill, 1906 bill, bill, playbill, poster bill',
      look: 'A faded letterpress playbill from 1906, red and black on yellowing paper, with a woman’s name in small type beneath a magician’s in large.',
      art: 'oldbill',
      desc: { do: 'clue:lily_bill', say: 'The bill that was in the frame before this one, and before the one before that, gone brown in the dark:\n\n“THE MARIGOLD · EASTER 1906 · ZEPHYRIN, THE MAN WHO IS NOT THERE · and MISS LILY LAMONT in THE SEALED AQUARIUM · Nightly at 9:40.”\n\nThere is a thumbprint in one corner, in red ink, very small and quite perfect. You put your own thumb next to it. It would have been a girl’s.' }
    },
    hat_pin: {
      name: 'hat pin', nouns: 'hat pin, hatpin, pin, steel pin',
      look: 'A long steel hat pin with a jet bead head, slightly bent, with a paper lost-property tag tied to it.',
      art: 'hatpin',
      desc: 'Eight inches of steel with a jet bead on the end and a tag on it: FOUND, CIRCLE, AUGUST. Bent two inches from the point, where somebody has used it to get into something that was locked, and then handed it in, like an honest person.'
    },
    pinion: {
      name: 'brass pinion', nouns: 'pinion, brass pinion, cog, gear, wheel',
      look: 'A small brass gear wheel with twelve teeth and a square hole, one tooth bright where it has been meshing, a lost-property tag tied through it.',
      art: 'pinion',
      desc: 'A little brass wheel with twelve teeth, a square hole through the middle and a tag: FOUND · UNDER THE CIRCLE SEATS · MAY. Nobody has ever come for it. Somewhere in this building there is a machine with a gap in it.'
    },
    door_page: {
      docEnd: 'That is the company back from its supper', name: 'signing-in page', nouns: 'signing-in page, signing in page, door page, book page, signing page, tonight’s page, door book page',
      look: 'A page torn from a signing-in book, ruled in columns, filled in with pencil in many different hands and times.',
      art: 'page',
      desc: 'Tonight’s page, out of the stage-door book, in Mr. Plum’s ruled columns and everybody’s own hand:\n\n7:05 I. Cole\n7:08 H. Stagg\n7:14 M. Dowd\n7:21 C. Bellweather\n7:40 N. Gladwell\n7:52 B. Crisp\n\nThat is the company back from its supper, in the order it came through the door. In the column marked OUT there is almost nothing, because after ten o’clock nobody was let.'
    },
    band_part: {
      name: 'band part', nouns: 'band part, music, part, score, sheet music, violin part',
      look: 'A sheet of hand-ruled orchestral music on a stand, with sixteen bars crossed through in blue pencil and a note in the margin.',
      art: 'bandpart',
      desc: [{ do: 'clue:cut_bars', say: 'The first fiddle’s part for the Cabinet, ruled by hand, with the Marigold’s stamp in the corner. Sixteen bars in the middle are crossed through in blue pencil, hard enough to tear, and in the margin: CUT, THURS 7TH. NO PISTOL. DOVEY.\n\nSo the pistol shot has gone, and the music that went under it. The band knew. That would be why, tonight, in the middle of the Cabinet, there was a place where fourteen musicians looked at each other and went round again.' }]
    },
    cards6: {
      name: 'six weighing cards', nouns: 'cards, weighing cards, machine cards, tickets, weights',
      look: 'Six small printed cards from a penny weighing machine, each stamped with a weight in stones and pounds and a time, in violet ink.',
      art: 'cards',
      desc: EXAM('cards', 'The six cards, in the order the company signed in, which puts a name on every weight: Cole 174, Stagg 131, Marguerite 121, Bellweather 158, Gladwell 182, Crisp 203.')
    },
    cloak_ticket: {
      name: 'cloakroom ticket', nouns: 'ticket, cloakroom ticket, counterfoil, thirteen, 13',
      look: 'A small numbered cloakroom counterfoil, number 13, printed on buff card, with a letter written on its back in pencil.',
      art: 'ticket',
      desc: { do: 'clue:cloak_ticket', say: 'Number 13, the counterfoil half, off the spike behind the cloakroom counter. Dot has written the time on it: 8:55. On the back, where a customer signs if he is the kind who likes signing things, there is one letter in a large looping hand, with a flourish under it. Z.' }
    },
    overcoat: {
      name: 'gentleman’s overcoat', nouns: 'overcoat, coat, dark coat, his coat',
      look: 'A good dark wool overcoat with a velvet collar, made for a big man, hanging alone on a cloakroom rail.',
      art: 'overcoat',
      desc: 'Dark wool and a velvet collar, made for a big man and kept well. In one pocket there are two pencils with the ends bitten. In the other is a first-class return to Margate, for tomorrow. It smells of hair oil and cigars.\n\nNobody buys a ticket to Margate for the morning and then goes home without his coat.'
    },
    props_hat: {
      name: 'props hat', nouns: 'props hat, basket hat, collapsible hat, silk hat',
      look: 'A collapsible silk opera hat, rubbed gray at the brim, with a property-basket number painted inside the crown.',
      art: 'operahat',
      desc: 'A collapsible silk hat, rubbed gray along the brim, with a number painted inside the crown in white: 41, BASKET. So it came out of a property basket, and not off a man.\n\nIt is a good two sizes too small for the head it was lying on. He could not have worn it into the building. Somebody put it there.',
      clue: 'props_hat', clueOnLook: true
    },
    own_hat: {
      name: 'brushed opera hat', nouns: 'hat, his hat, opera hat, silk hat, brushed hat, block',
      look: 'A fine black silk opera hat on a wooden wig block, brushed smooth, with a maker’s name in gold inside the band.',
      art: 'operahat2',
      desc: 'Silk, and better silk than anybody in the stalls has ever sat behind, with the maker’s name in gold inside the band and GLADWELL in ink under that. It has been brushed with the nap and set on its block, ready.\n\nIt is the one he wears in the act. It is bone dry, and there is not a speck of whitewash on it, and it has not been out of this room tonight.'
    },
    white_glove: {
      name: 'white glove', nouns: 'white glove, glove, kid glove, mended glove',
      look: 'A white kid evening glove, right hand, grubby along the edge, with a neat mend along one seam in green silk thread.',
      art: 'whiteglove',
      desc: 'White kid, right hand, size six and a half, with white dust from the passage ground into the palm. Up the inside seam, where it split and somebody mended it sooner than throw it out, there is a run of very small stitches in green silk. Green is a strange color to mend a white glove with, unless green is what you happen to have.'
    },
    cylinder: {
      name: 'phonograph cylinder', nouns: 'cylinder, record, wax, phonograph cylinder, roll',
      look: 'A brown wax phonograph cylinder out of its cardboard tube, with a pencilled label on the end: CUES.',
      art: 'cylinder',
      desc: EXAM('cylinder', 'Miss Stagg’s voice, in brown wax, calling the Cabinet from beginning to end in an empty theater. It runs four minutes. It still has cue three in it.')
    },
    sampler: {
      name: 'half-worked sampler', nouns: 'sampler, embroidery, needlework, canvas, silks',
      look: 'A child’s embroidery sampler on linen, half finished, worked in green silk, wound round a card with more green thread.',
      art: 'sampler',
      desc: EXAM('sampler', 'A child’s sampler, in green silk: a marigold, and L S under it, and 1899. There are three yards of the same green still wound on the card.')
    },
    lily_page: {
      name: '1906 page', nouns: '1906 page, old page, lily page, april page, tobacco tin page, page',
      look: 'A yellowed page from a signing-in book, soft at the folds from being carried, with one line in the out column left blank.',
      art: 'page2',
      desc: { do: 'clue:lily_truth', say: 'Soft as cloth, from six years in a tin. Saturday 14 April 1906, IN and OUT, in Mr. Plum’s columns. Halfway down: 6:40, L. STAGG. In the other column, against it, nothing at all.\n\nAt the bottom of the page, in Mr. Plum’s round hand: “She signed in. I have not ruled her out. I am not going to.”' }
    },
    drawing: {
      name: 'Cole’s 1906 drawing', nouns: 'drawing, plan, 1906 drawing, aquarium drawing, tank plan',
      look: 'An ink and wash working drawing of a water-tank illusion on heavy paper, with dimensions, a detail of a counterweighted catch, and a signature in the corner.',
      art: 'drawing',
      desc: { do: 'clue:tank_drawing', say: 'Ink and wash on heavy paper, folded in three, signed I. COLE · MARCH 1906, and so beautifully drawn that it is hard to look at it as evidence. THE SEALED AQUARIUM: the tank, the frame, the lid, and in the corner a detail of the catch, drawn twice its size.\nThe catch is counterweighted. The lid is held shut by water pressure and let go by a weight on a lever: 4 LB. NOT TO BE ALTERED, in Mr. Cole’s lettering, boxed and underlined.' }
    },
    inquest: {
      name: 'inquest cutting', nouns: 'inquest, inquest cutting, pasted cutting, office cutting, report',
      look: 'A newspaper cutting gone brown, pasted to a sheet of office paper, with a headline about an inquest and three paragraphs of small print.',
      art: 'cutting',
      desc: { do: 'clue:inquest', say: 'Pasted to a sheet of the Marigold’s own paper, and gone the color of tea:\n\n“INQUEST AT THE MARIGOLD. The jury found that Miss Lily Stagg, 19, known professionally as Lily Lamont, came by her death through the failure of a catch upon the apparatus known as the Sealed Aquarium. Mr. N. Gladwell (Zephyrin) said that it had never once failed in two years, and that he could not account for it. Mr. I. Cole, who built the apparatus, was not called. The jury was out for four minutes. No blame attached to anyone.”\n\nIn the margin, in Mr. Crisp’s hand: “Keep. B.C.”' }
    },
    monday_proof: {
      name: 'printer’s proof', nouns: 'proof, printers proof, next bill, monday bill, new bill',
      look: 'A printer’s galley proof of a theater bill on cheap paper, with corrections in blue pencil and a date stamp.',
      art: 'proof',
      desc: [{ do: 'clue:monday_bill', say: 'The proof of next week’s bill, stamped by the printer THURS 7 NOV and corrected in blue pencil:\n\n“THE MARIGOLD · FROM MONDAY · ZEPHYRIN · THE VANISHING ACT · and, NEW AND POSITIVELY SENSATIONAL, MISS MARGUERITE in THE SEALED AQUARIUM.”\n\nIn the margin somebody has written one word in pencil, pressing so hard that it has gone through the paper. “No.” Under it there were two more, rubbed out, and you can read them if you hold the sheet to the light. “Not again.”' }]
    },
    receipt: {
      name: 'scrap man’s receipt', nouns: 'receipt, scrap receipt, bill, docket, scrap man',
      look: 'A carbon-copy receipt on flimsy pink paper from a scrap metal dealer, with items listed in a clerk’s hand and a signature.',
      art: 'receipt',
      desc: 'A flimsy pink carbon, off the nail by the dock doors where the scrap man leaves them:\n\n“RECEIVED of the Marigold Theater: 2 cwt fire sand. 1 gas table (old). 9 brass hand rails. 2 doz brass stair nosings. Paid £4 11s. Signed, B. Crisp.”\n\nIt is dated Monday. So that is where the sand went, out of the fire buckets, and the brass off the aisle steps.'
    },
    cabinet_sketch: {
      name: 'Bellweather’s sketch', nouns: 'sketch, drawing, cabinet sketch, bellweathers sketch, notebook',
      look: 'A pocket notebook open at a careful pencil sketch of a tall cabinet, drawn from above and in front, covered in measurements and question marks.',
      art: 'sketch',
      desc: 'A pocket notebook, opened at a drawing done from the front row of the circle, over what must have been weeks: the Cabinet in elevation and in plan, with measurements guessed to the inch and more question marks than numbers. Along the bottom: “Doors 22in. Inside 19in?? WHERE DOES HE GO. Not the floor. Watched the floor nine nights. MIRROR?”\n\nOn the next page is a list of dates. They are all nights when The Great Bellweather was billed below Zephyrin, and there are a great many of them.'
    },
    weight7: {
      name: 'seven-pound weight', nouns: 'weight, brass weight, seven pound weight, 7lb',
      look: 'A brass counterweight block with a ring handle and 7 LB cast into the side, dull with dust, one corner darkened.',
      art: 'weight',
      desc: 'A brass block with a ring in the top and 7 LB cast into the face. There is a slot waiting for it in Mr. Cole’s box.\n\nOne corner is darker than the rest, and there are four gray hairs stuck to it. You turn it so that the corner faces the other way.',
      clue: 'weight', clueOnLook: true
    },
    spare_cloak: {
      name: 'second cloak', nouns: 'cloak, second cloak, spare cloak, black cloak, silk cloak',
      look: 'A black silk stage cloak lined in scarlet, folded, with a chain clasp, the hem whitened with dust and an inside pocket torn at the seam.',
      art: 'cloak',
      desc: 'Black silk lined with scarlet, with a chain clasp at the throat, and an inch of white dust all round the hem. It was cut for the man whose trunk it came out of, who was five feet eleven. On him that hem would not have touched a floor in its life. It has been worn by somebody a good five inches shorter.\n\nThe inside pocket has torn right through at the bottom, as if somebody had been carrying a brick in it.'
    },
    spare_mask: {
      name: 'second mask', nouns: 'mask, second mask, spare mask, domino, half mask',
      look: 'A black silk half-mask on a wire frame, with elastic at the back and a little greasepaint on the inside edge.',
      art: 'mask',
      desc: 'Black silk over a wire frame, the kind that covers the eyes and the nose and leaves you a mouth to breathe through. You hold it up to your face, to see how it goes.\n\nLavender water.',
    },
    shilling: {
      name: 'bent shilling', nouns: 'shilling, bent shilling, coin, bad shilling, money',
      look: 'A silver shilling bent into a shallow curve, dull with handling, with a cross scratched across the king’s head.',
      art: 'shilling',
      desc: 'A shilling bent into the shape of a saucer, with a cross scratched over the king’s head so that no barman in Candlewick Street will take it twice. On the slate behind the till, in the barman’s chalk: “9:35. Mr. B. One bent bob. Argued 20 min. Ask Mr. Crisp.”'
    },
    tank_cutting: {
      name: 'folded cutting', nouns: 'cutting, folded cutting, newspaper, clipping, her cutting',
      look: 'A newspaper cutting folded into a small square, soft and furry at the creases from being opened and refolded many times.',
      art: 'cutting2',
      desc: 'Folded to the size of a stamp, and opened so many times that it is furred at the creases. It is a newspaper’s report of an inquest, six years old. Somebody has drawn a pencil line under nine words of it: “through the failure of a catch upon the apparatus.”'
    },
    opera_glasses: {
      name: 'opera glasses', nouns: 'glasses, opera glasses, binoculars, field glasses',
      look: 'A pair of mother-of-pearl opera glasses with brass fittings, one eyepiece chipped, on a short cord.',
      art: 'glasses',
      desc: [
        { if: 'in:circle ch=1', do: 'clue:still', say: 'You put them to your eyes and find the front row by the line of light under the iron. One seat is down. There is a shirt front, very white, with a hat above it.\n\nYou watch the shirt front for as long as you can hold your own breath, and then for a good deal longer than that.\n\nIt does not go up and down.' },
        { if: 'in:circle ch>=4', say: 'They bring the stage up to about an arm’s length. From here you can see Miss Stagg’s hands. They are folded, and there is not one thing in this room for them to do.' },
        { say: 'Mother-of-pearl and brass, threepence a night, with one eyepiece chipped and the focus wheel stiff. They bring the far side of a small theater to about an arm’s length. You would want to be up in the circle, though, to have anything to look at.' }
      ]
    },
    chalk_stick: {
      name: 'stick of chalk', nouns: 'chalk, stick of chalk, white chalk',
      look: 'A stub of thick white theater chalk, worn flat on one side.',
      art: 'chalk',
      desc: { do: 'clue:chalk', say: 'A stub of thick white chalk, worn flat on one side. It was on the floor of the trap room, under the cage of weights. There is a tin of it on the prompt desk: it is what a stage manager uses to mark the boards, when a thing must be in the same place tomorrow.' }
    },
    lily_photo: {
      name: 'company photograph', nouns: 'photograph, photo, company photograph, picture, 1906 photograph',
      look: 'A framed sepia company photograph of about twenty variety performers in two rows outside a theater, mounted on card.',
      art: 'photo',
      desc: { do: 'clue:sisters', say: 'Easter 1906, the whole company out in Pump Court in the sun, everybody in the front row with their hands on their knees. Zephyrin is in the middle without his mask on, holding his hat. On his left is a girl of nineteen, squinting, laughing at somebody behind the camera.\n\nBeside her stands a woman of twenty-eight or so with a prompt book under her arm. She is not laughing. She has one hand up, just behind the girl’s collar, turning the label in. You know that face. You have been taking your cues from it since Tuesday.' }
    },
    old_receipt: {
      name: 'folded bill of sale', article: 'your', nouns: 'bill of sale, folded bill, folded paper, york paper, paper, sale',
      look: 'A bill of sale on blue-lined paper, folded small and carried for years in an inside pocket, with a penny stamp signed across and a sum in pencil on the back.',
      art: 'billofsale',
      desc: [
        { if: 'forty', say: 'York, 4 March 1907. One mirrored cabinet, forty pounds. On the back, twelve weeks at three pounds, six shillings and eightpence. It is only a piece of paper now.' },
        { if: 'isB together ch>=4', do: 'run:forty' },
        { say: 'You do not need to unfold it. York, 4 March 1907. Sold to Mr. N. Gladwell, one mirrored cabinet, with the use of its finish, for the sum of forty pounds. Your name is across the stamp.\n\nOn the back is a sum in pencil, in your own writing. 12 weeks at £3 6s 8d. You know what that was. {A} does not. {A} thinks the box went off the van at Crewe, because that is what you said, on York station, with this in your pocket.' }
      ],
      keep: [
        { if: 'isB together ch>=4 !forty', do: 'run:forty' },
        { if: 'isB', say: 'Not down a brass tube. You have had five years to do it in. If you do it at all, you will do it standing up, in the same room.' },
        { say: 'You will hang on to that one.' }
      ]
    },
    own_card: {
      name: 'weighing card', article: 'your', nouns: 'your own weighing card, own weighing card, own card, my card, card, weight card',
      look: 'A small printed card from a penny weighing machine, with one weight stamped on it in violet ink.',
      art: 'owncard',
      desc: 'Out of the machine in the foyer, in violet ink: 10 ST 0 LB. That is a hundred and forty pounds. You were a hundred and twenty-six when you last went through that floor, and neither of you is going to bring it up.'
    }
  };

  // ================================================================ FEATURES
  // Rules used more than once by the things backstage.
  var LIFT_RULES = [
    { if: 'ch=0', say: 'The lift is up, waiting for him, and Mr. Cole is standing beside it with his hand on the brake and his good ear toward the stage. He shakes his head at you.' },
    { if: 'ch>=5', say: 'The lift is at stage level, under the trap, under the Cabinet. It looks very small.' },
    { if: 'solved:counterweight', say: 'An elm platform the size of a tea table, in a guide frame, with its line going up over the pulley to the cage of weights. A hundred and thirty-one pounds, and it goes down like a sigh.' },
    { do: 'clue:lift', say: 'An elm platform the size of a tea table, in a guide frame that goes up to a square hole in the stage. A hemp line runs from it over a pulley, and on the other end of the line is an iron cage full of brass. If the brass weighs what you weigh, you go down at a walking pace and arrive without a sound. If it does not, you either stick, or you arrive like the coal.' }
  ];
  var CABINET = [
    { if: 'ch=0', say: 'It is behind the marigold cloth with its doors shut, waiting its turn. So are you. (The cue board is in the prompt corner.)' },
    { if: 'ch>=5 isA !held:own_card', say: 'You walk round it. You know what comes first. Nobody goes through a floor until somebody knows what they weigh. (The weighing machine is in the foyer.)' },
    { if: 'ch>=5 isA !bar_set', say: 'The lift is still set for somebody else. {B} has to load the counterweight off your card, down in the trap room. (Tap {B}’s face, and be {B}.)' },
    { if: 'ch>=5 isA !ph_wound', say: 'One thing more. There has to be a voice to call it, and it has to be hers. (The phonograph is in the prompt corner, and wants winding.)' },
    { if: 'ch>=5 isA act_done', say: 'The doors are open and there is nobody in it. For the first time in your life you know that for certain.' },
    { if: 'ch>=5 isA !thold:act:brake', say: 'You put one foot up into it, and take it down again. Eight shows a week, for two years, and you never once got into that box without {B} on the other end of it. You are not going to start now. (Tap {B}’s face, and be {B}. The brake is in the trap room.)' },
    { if: 'ch>=5 isA', do: 'hold:act:step', say: 'You step up into it, and turn round, and stand on the square where you always stood. It is smaller than you remember, or you are not. There is the gold line. There is the worn place, just at your hip, in the dark, where you left it.\n\nElbows in.\n\nThrough the soles of your shoes you can feel the lift, and through the lift you can feel the line, and on the other end of the line there is somebody.' },
    { if: 'ch>=5', say: 'You do not go in it. You never did. You go underneath, and stand by the brake. (The brake is in the trap room.)' },
    { if: 'isA solved:cabinet', do: 'clue:cabinet', say: 'You go up to it slowly, like somebody else’s dog. Black outside, a gold line inside, and two mirrors that {B} has swung to meet in the middle, so that the box is folded in half and the half with you in it is not there.\n\nYou put your hand in, without looking, and find the worn place.' },
    { if: 'isA', do: 'clue:cabinet', say: 'You go up to it slowly, like somebody else’s dog. Black outside, a gold line inside, two mirrors on hinges. You put your hand in, without looking, and find the worn place at the height of your hip. (It wants setting. {B} would know how.)' },
    { if: 'solved:cabinet', say: 'The Cabinet, with its mirrors set as they are set in the act, meeting in the middle, so that the box is folded in half and only the empty half shows. Behind them there is room for one person with their elbows in, and under that person is the trap.' },
    { do: 'clue:cabinet puzzle:cabinet', say: 'You have not touched it since York.\n\nBlack paint, a gold line all the way round the inside, a hair over six feet from the floor, and two silvered panels on hinges. Your hand finds the catch before you have thought of looking for it. The lamps in the brackets are new. The rest of it is yours.' }
  ];
  var CHANNEL = [
    { if: 'iron_up clue:weight', say: 'The channel the iron runs in, with a clean dent in the bottom of it, square at one corner. You looked at that slot three hours ago with your cheek on the boards, and you could not see it.' },
    { if: 'iron_up', do: 'clue:weight give:weight7', say: 'With the iron up you can get down and look along the channel. Between the fourth footlight and the fifth, pressed into the dirt where three tons of iron has been leaning on it since half past ten, there is a brass weight with a ring in the top. It takes some working loose, and then it comes up all at once, like a tooth.' },
    { if: 'clue:body', do: 'clue:iron_jam', say: 'Three tons of riveted plate, standing on something. You can see the front row through the gap, and you have stopped looking through the gap.' },
    { do: 'clue:iron_jam clue:sleeper', say: 'From this side it is not even painted: three tons of riveted plate, standing on something. You lie down with your cheek on the boards and look through the gap. It is like looking out through a letter box. A brass rail; the backs of some chairs; and then the front row, all the seats tipped up, except for one.\n\nThere is a pair of patent leather shoes in front of that one, side by side. You watch them for some time. You have never seen anybody wait for anything as still as that.' }
  ];
  var PHONO = [
    { if: 'ph_wound', say: 'Wound to the top, with the needle resting on the first groove and a loop of black cotton round the catch. One pull on the cotton will start it.' },
    { if: 'ch>=5', do: 'remove:cylinder set:ph_wound sfx:dial', say: 'You slide the brown wax cylinder back onto its spindle. You turn the horn round from the wall, so that it faces the stage, and wind the handle until it will not wind. Then you set the needle on the first groove, and hitch a loop of Mr. Bellweather’s black cotton round the catch, and give the other end to Mr. Cole.\n\nFour minutes of brown wax. It is the last thing in the building that thinks it is still Wednesday.' },
    { if: 'solved:cylinder has:cylinder', say: 'The phonograph, with nothing on the spindle, because the cylinder is in your pocket. You have turned the horn back to the wall. It did not seem right to have it looking at people.' },
    { if: 'solved:cylinder', say: 'The phonograph, with nothing on the spindle, and its horn turned back to the wall. It did not seem right to have it looking at people.' },
    { if: 'clue:cut_bars', do: 'puzzle:cylinder', say: 'There is a cylinder on the spindle, and CUES on the end of it in pencil. You wind the handle and put the needle down, and what comes out of the horn is somebody very large, a long way down a well, talking in their sleep. The governor is out.\n\nBut there is music behind the voice, just the ghost of it: a pit piano, vamping. You know what tune that has to be now, bar by bar. You have the tune. You can put the speed right by it.' },
    { say: 'A cylinder phonograph, with its horn turned to the wall and a wax cylinder on the spindle with CUES penciled on the end. You try it. It groans. The governor is out, and it runs at the pace of a bad dream, and you cannot tell what it is meant to sound like.\n\nThere is a piano on it, though, a long way back. If you had the music for the Cabinet you could put the speed right by that. (The band has it, in the pit, on the first fiddle’s stand. {A} could look.)' }
  ];
  var BASKET = [
    { if: 'clue:props_hat !clue:basket_hat', do: 'clue:basket clue:basket_hat', say: '41, on the lid. It is the same number as the one inside the crown of the hat that was over his face.\n\nThere should be twelve collapsible hats in here. Miss Stagg’s list is pinned inside the lid, and the list says twelve. There are eleven. You go through them one at a time, popping each one open against your knee.\n\nNine of them smell of basket. One smells of mouse. The last one smells of lavender water, and there is a long brown hairpin caught in the lining.' },
    { if: 'clue:basket_hat', say: 'Basket 41: eleven hats where there should be twelve, and one of the eleven has been worn tonight by somebody with their hair pinned up.' },
    { do: 'clue:basket', say: 'Wicker, with 41 painted on the lid and on everything in it. All the small change of a variety theater: a stack of collapsible silk hats, a stuffed dove with a wire through it, a bunch of paper flowers that goes up a sleeve, three canes and a tin pistol. There is a list inside the lid, with ticks.\n\nOn top is a sewing tin with a bird on it, which is not on the list.' }
  ];
  var WORKBOX = [
    { if: 'solved:sampler', say: 'A flat tin with a bird on the lid. Needles, a thimble with a hole worn in it, and three cards of silk, all green. You have folded the linen up again the way it was.' },
    { if: 'here:harriet', do: 'puzzle:sampler', say: '“You’ve torn your cuff,” says Miss Stagg, who has not looked round. “There’s a needle in my box. Help yourself.”\n\nA flat tin with a bird on the lid, the sort of thing you give a girl when she is twelve. Needles, a thimble, three cards of silk, all green. And under them, folded small, a piece of linen that somebody was in the middle of once.' },
    { do: 'puzzle:sampler', say: 'A flat tin with a bird on the lid, the sort of thing you give a girl when she is twelve. Needles, a thimble, three cards of silk, all green. And under them, folded small, a piece of linen that somebody was in the middle of once.' }
  ];
  var HAMPER = [
    { if: 'clue:dove_case', say: 'A tray with a false bottom, two dove bags, and a pack of cards that does only one thing. The notebook has gone, and so, some time ago, have the doves: they are asleep in the painted palace, on the king’s side.' },
    { if: 'ttalking:cosmo', do: 'give:cabinet_sketch clue:dove_case', say: 'C. BELLWEATHER, on a brass plate. {A} has him talking, up in the circle, and he will talk: he has been waiting twenty years for somebody in the front of the house to ask him a question.\n\nYou undo the straps. A tray with a false bottom. Two dove bags. A pack of cards that does only one thing, and does it beautifully. And under them, where another man would keep his money, a notebook with a pencil through the loop.' },
    { say: 'A wicker touring hamper with a brass plate on it: C. BELLWEATHER. It is behind the painted street, where you put a thing if you do not want it found and do not want to be asked. The straps have been buckled so that he would know if anybody touched them.\n\nThere is a bell on the inside. You can hear it when you breathe on the lid. He would hear it too, up in the circle, unless he were in the middle of a sentence. ({A} could see to it that he is.)' }
  ];
  var TRUNK = [
    { if: 'solved:trunk', say: 'The trunk, open, with two of everything in it where there ought to be two of everything, and one of them warm from somebody else.' },
    { if: 'ch<3', say: 'A leather trunk the size of a small boat, with ZEPHYRIN across the lid and a good brass lock on it. It is his, and as far as anybody knows he is coming back for it.' },
    { if: 'has:hat_pin here:marguerite', do: 'puzzle:trunk', say: 'A brass lock, a good one, with the key gone off the end of a dead man’s chain. But a lock is only four springs and an opinion. You straighten the hat pin across your knee.\n\nMarguerite, at the mirror, watches you do it, and does not say a word.' },
    { if: 'has:hat_pin', do: 'puzzle:trunk', say: 'A brass lock, a good one, with the key gone off the end of a dead man’s chain. But a lock is only four springs and an opinion. You straighten the hat pin across your knee.' },
    { if: 'clue:lost_box', say: 'A leather trunk with a good brass lock on it. The key should be on his watch chain, and is not. You could talk it open with a long stiff piece of wire. (There is a bent hat pin in the lost property tray, in the foyer. {A} could send it down.)' },
    { say: 'A leather trunk with a good brass lock on it. The key should be on his watch chain, and is not. You could talk it open with a long stiff piece of wire, if you had one, and there is not one up here: you have looked. ({A} might find something out in the foyer.)' }
  ];
  var BAR = [
    { if: 'ch=0', say: 'An iron cage full of brass, on the end of the lift’s line. Mr. Cole would like you to stop looking at it.' },
    { if: 'ch>=5 bar_set', say: 'Fifty-six, fifty-six and twenty-eight, with the pin through them, and 140 on the outside in blue. You have checked it four times. You check it.' },
    { if: 'ch>=5 isB held:own_card', do: 'set:bar_set sfx:lock', say: 'Ten stone, says {A}’s card. A hundred and forty pounds.\n\nYou take out everything that is in the cage, and lay it on the floor, and begin again. Fifty-six. Fifty-six. Twenty-eight. You slide the pin through and chalk the number on the outside, in Mr. Cole’s blue, and Mr. Cole looks at it for a while and then nods, once, as one would to a colleague.\n\nYou used to do this eight shows a week. You used to know the number without a card.' },
    { if: 'ch>=5 isB', say: 'It has to be set for {A}, and you do not know what {A} weighs any more. It is not a thing you can guess at. (The weighing machine is in the foyer. Tap {A}’s face, and be {A}.)' },
    { if: 'ch>=5', say: 'That is for {B} to load. You could do it yourself. You find that you do not want to. (Tap {B}’s face, and be {B}.)' },
    { if: 'solved:counterweight', say: 'The cage, with the pin back through it. It says 182 on the outside, in white chalk. It weighs a hundred and thirty-one.' },
    { if: 'ch<3', say: 'An iron cage on the other end of the lift’s line, stacked with flat brass plates and pinned, so that you cannot see how many. On the outside is a number in white chalk: 182. That is what Zephyrin weighs, in pounds, before supper. It is set for him, once, at the half, and nobody touches it after that.' },
    { do: 'puzzle:counterweight', say: 'An iron cage, stacked with flat brass plates and pinned, so that you cannot read a single one of them. 182, it says on the outside, in white chalk.\n\nBut a number in chalk is only what somebody wants you to think. And there is a way of asking the cage itself. The lift is on the other end of the same line. Load the lift with weights you know, out of Mr. Cole’s box, until the two of them hang level.' }
  ];
  var BRAKE = [
    { if: 'ch=0', say: 'Mr. Cole’s hand is on it. It has been on it since the Brambles went up.' },
    { if: 'ch>=5 act_done', say: 'You have let go of it. It took you a moment.' },
    { if: 'ch>=5 isB !bar_set', say: 'You put your hand on it, and take it off again. The weights first. (The counterweight wants loading, off {A}’s card.)' },
    { if: 'ch>=5 isB !ph_wound', say: 'Your hand goes round it as if you had never been away. But somebody has to wind the phonograph first, up in the prompt corner. There is no use in doing this without her voice.' },
    { if: 'ch>=5 isB', do: 'hold:act:brake', say: 'You take hold of the brake. It is not your brake; yours was a bed iron, with a rag round it. It makes no difference. You put your other hand flat on the line, where you will feel a person’s weight come onto it before you hear anything.\n\nYou look up. There is a square of dark over your head, with a crack of light round it. (It wants {A} in the Cabinet, on the stage.)' },
    { if: 'ch>=5', say: 'That is not your place. Your place is on the other end of it. (The Cabinet is on the stage.)' },
    { do: 'clue:brake_wear', say: 'An iron lever as long as your arm, with a wooden grip worn pale. Whoever stands here takes the last foot of the fall on it, and sets the lift down like a cup on a saucer.\n\nThere is a leather shoe on the bottom end, and part of it has gone shiny. It has been slipping. That is what a brake does when it has been braced for something heavy, and what comes down is not.' }
  ];
  var SEAT = [
    { if: 'clue:crank', say: 'The screw, the crank, and over your head the underside of seat A13, sitting snugly in its square. It has a maker’s plate. THE VANISHING PATRON. I. COLE, 1905.' },
    { if: '!brill_met', say: 'An iron screw as thick as your leg, going up through a square in the roof of the passage. There is a crank on it with a long handle, and the grease on the thread is fresh.\n\nYou work out what is over your head, and take your hand away. Not with him sitting on the other end of it. (Sergeant Brill has come. He is in the foyer. He will want him moved first.)' },
    { do: 'hold:seat:crank', say: 'You take the crank in both hands and lean on it, and it goes round as if it had been waiting to be asked. Something over your head gives a small grunt.\n\nYou stop. It would be as well to have somebody up there, to see what it is that moves. ({them} ought to be in the stalls, beside A13.)' }
  ];
  var CRATE = [
    { if: 'solved:tank_lock', say: 'The crate, open. Glass, brass, and a lid with eight clamps on it. You have looked at the catch on that lid, and you do not need to look at it again.' },
    { if: 'ch=0', say: 'A long crate that came out of the store yesterday. Mr. Cole has put a cloth over it, and taken it off again, and put it back.' },
    { if: 'clue:lily_bill', do: 'puzzle:tank_lock', say: 'SEALED AQUARIUM · MARIGOLD · NOT WANTED ON VOYAGE. There is a letter lock through the hasp, with four brass wheels. Mr. Cole told Mr. Plum once that it opened to a name, and that he was sorry he had ever chosen it.\n\nYou think you know the name.' },
    { say: 'SEALED AQUARIUM · MARIGOLD · NOT WANTED ON VOYAGE. There is a brass letter lock through the hasp, with four wheels, and it opens to a word. Mr. Cole told Mr. Plum once that it was a name.\n\nThe Aquarium has not been on a bill since 1906. If anybody has kept one of the old bills, there might be a name on it. (The frame in the foyer has years of them, one behind the other. {A} could look.)' }
  ];
  // The body in the front row. What is in his pockets, and then what the seat stands on.
  var POCKETS = [
    { if: 'ch<2', say: 'Not in the dark, and not a stranger’s.' },
    { if: 'ch=2', do: 'run:hat_off' },
    { if: '!clue:pockets', do: 'clue:pockets', say: 'You go through his pockets, because somebody must, and you say each thing out loud as you put it on the arm of the seat, because that feels more honest.\n\nHalf a cloakroom ticket, number 13. A gold pencil. A silver cigar case. A pair of white evening gloves, size nine, still pinned together at the wrists. On his left hand, a signet ring as big as a walnut.\n\nNo keys. There is a chain for them, and a worn place in the vest where they live, and there is nothing on the end of the chain.' },
    { say: 'Half a ticket, a pencil, a cigar case, and a pair of gloves he never put on. Where his keys should be there is a chain with nothing on it.' }
  ];
  var A13 = [
    { if: 'ch>=5', say: 'The dust sheet is over it. In the next row somebody has turned a seat down, to be friendly, and nobody has sat on it.' },
    { if: 'ch=4 clue:crank', say: 'A13, empty, with the dust sheet folded over one arm. It has come back up exactly level. You would never know, and that was the idea.' },
    { if: 'ch=4 brill_met', do: 'hold:seat:watch', say: 'They have carried him out, with his own coat over him, and the seat has tipped itself up, because that is what it does when there is nobody in it.\n\nYou stand beside it with a hand on the arm, and stamp twice on the floor, to say that you are ready. (Somebody ought to be underneath, at the iron screw in the passage. Tap {them}’s face, and be {them}.)' },
    { if: 'ch>=4', say: 'A dust sheet, with somebody in it. The corners have been tucked in the way they do it in hospitals. All round the seat the square cut in the carpet shows quite plainly, now that the lights are on.', do: 'clue:seam' },
    { if: 'ch=3 clue:pockets !clue:seam', do: 'clue:seam', say: 'You get down on your knees to pick up the gold pencil, and that is the only reason you see it.\n\nThere is a line in the carpet. It goes all the way round the four feet of the seat, as straight as a ruler, and the nap lies the wrong way on the inside of it. You can get a fingernail in. You put your hand flat on the floor, and there is a draft coming up.' },
    { if: 'ch=3 clue:pockets', say: 'He is still there. You keep expecting him to have thought better of it. Round the feet of the seat the line in the carpet goes from corner to corner, and the draft comes up through it.' },
    { if: 'ch=2|ch=3', do: 'run:pockets' },
    { if: 'ch=1 clue:still', say: 'You know now that he is not asleep. You are still on the wrong side of the dark, and you still cannot see his face.' },
    { if: 'ch=1', do: 'clue:sleeper', say: 'All you have of him is a hat, a pair of knees and a patent leather shoe, with the light coming under the iron behind them. You call out again that the house is closed, sir. It is a very good voice for calling out in, yours. It has been complimented in Doncaster.\n\nHe does not stir. There is a step down there somewhere with no brass on it, and a pit with no rail, and you are not going to do it in the dark on this ankle.' },
    { do: 'clue:sleeper', say: 'You did not sell him that seat. Nobody sells that seat: it has RESERVED on a card on the arm, every night of the week, and Mr. Crisp cannot be got to say who for.\n\nBut a man coming in from a wet street in the dark sits in the first thing he walks into, and this one has his arms on the arms of the seat and his hat over his face, and looks more at home than anybody in the building. You have decided to be kind about it until the lights go up.' }
  ];
  var DOORS = [
    { if: 'ch>=5', say: 'Mr. Plum has the left-hand door and Mr. Crisp has the right. They have been told which cue. They have both been told twice.' },
    { if: 'ch>=1', do: 'clue:nobody_came', say: 'Two doors, two brass handles. At twenty-one minutes to ten you pulled them open in front of four hundred people, and there was nobody behind them. Nobody running up the foyer. Nobody on the stairs. Not so much as a wet footprint that was not going home.' },
    { if: 'called', do: 'run:open_doors' },
    { say: 'Two doors, two brass handles, and the one piece of the act that is yours. When the lime comes off the stage and lands on you, you pull, and in he walks.\n\nNot yet. Backstage has to call it. ({B} is at the cue board. Tap {B}’s face, and be {B}.)' }
  ];
  var SAFE = [
    { if: 'crisp_opens !here:barnaby', once: 'safe_open', do: 'give:inquest give:drawing', say: 'The little key turns twice, and the door comes open with a sigh, like a man taking off his collar. Inside are the lease, an insurance policy, six flat canvas bags, and a buff folder with 1906 inked on the flap.\n\nThere are two things in the folder. One is a piece of newspaper pasted on a sheet of office paper. The other is a drawing, folded in three, on paper much too good for the company it has been keeping.' },
    { if: 'crisp_opens', once: 'safe_open', do: 'give:inquest give:drawing', say: 'Mr. Crisp stands with his back to it, which is as much privacy as a man can have in a room this size. Inside are the lease, an insurance policy, six flat canvas bags, and a buff folder with 1906 inked on the flap.\n\nThere are two things in the folder. One is a piece of newspaper pasted on a sheet of office paper. The other is a drawing, folded in three, on paper much too good for the company it has been keeping.' },
    { if: 'fired:safe_open', say: 'The safe, open, with the lease in it and the policy, and six canvas bags with the name of a bank on them and nothing inside. The 1906 folder is empty.' },
    { if: 'here:barnaby', say: 'A little green safe with gold lining, standing under the window. Mr. Crisp has moved his chair since you came in. It is now in front of it.\n\nHe will not open it for the asking. He might for something he would rather you had not got. ({B} is on the side of the building where that sort of thing gets left on nails.)' },
    { say: 'A little green safe with gold lining, standing under the window. Locked, and the key is on a chain across Mr. Crisp’s vest.' }
  ];
  S.features = {
    // ---- the stalls
    seat_a13: {
      room: 'stalls', name: 'seat A13', nouns: 'a13, seat a13, seat, aisle seat, front row, row a, man, sleeping man, sleeper, man in a13, his hat, body, zephyrin, gladwell, dust sheet, card',
      chipLabel: 'Seat A13', chipCmd: 'examine seat a13',
      look: 'One red plush tip-up theater seat on an aisle, its seat down, with a small printed card tied to the arm.',
      desc: A13,
      verbs: {
        search: POCKETS,
        take: [{ if: 'ch=2', do: 'run:hat_off' }, { if: 'ch=3 at:props_hat:stalls', do: 'give:props_hat', say: 'You take the hat off the next seat.' }, { say: 'It is bolted to the floor. They all are.' }],
        open: [{ if: 'ch=2', do: 'run:hat_off' }, { say: 'It is a seat.' }],
        wake: [{ if: 'ch<2', say: '“Sir,” you say. “Sir.” Nothing.' }, { if: 'ch=2', do: 'run:hat_off' }, { say: 'No.' }],
        sit: [{ say: 'Somebody is in it.' }],
        talk: [{ if: 'ch<2', say: '“We’re closed, sir,” you say. He takes it very well.' }, { say: 'He has nothing to say, and is saying it to the ceiling.' }]
      }
    },
    house_doors: {
      room: 'stalls', name: 'the two doors', nouns: 'doors, two doors, back doors, foyer doors, door, handles, brass handles, doors at the back',
      chipLabel: 'The two doors', chipCmd: 'open the two doors',
      look: 'A pair of tall red-painted theater doors at the back of an auditorium, with long brass handles and round windows.',
      desc: DOORS, verbs: { open: DOORS, pull: DOORS, push: DOORS, use: DOORS, hold: DOORS }
    },
    pit: {
      room: 'stalls', name: 'orchestra pit', nouns: 'pit, orchestra pit, band, stands, music stands, pit rail', if: 'ch!=1',
      chipLabel: 'The orchestra pit',
      look: 'A shallow orchestra pit with fourteen chairs, music stands with parts still open, a kettledrum under a cloth, a brass rail, and an iron grating in the floor.',
      desc: [
        { if: 'ch=0', say: 'Fourteen musicians, elbow to elbow, and Mr. Dovey in the middle with his back to you, conducting with his whole coat.' },
        { if: 'ch>=5', say: 'Mr. Bellweather is at the pit piano with his cuffs turned back. He has announced that he does not play the piano. He is playing it beautifully.' },
        { if: 'at:band_part:stalls', say: 'Fourteen chairs, four feet below the level of the floor. The band has gone home and left everything as it was: parts open on the stands, a kettledrum under a cloth, a cornet in its case. The first fiddle’s part is still on the nearest stand, and there is a good deal of blue pencil on it. In the floor beside his chair there is an iron grating.' },
        { say: 'Fourteen chairs, and a gap on the first stand where you took the music from. In the floor beside it, the grating.' }
      ],
      verbs: { climb: 'You step down into the pit, which is four feet lower than the house and ten degrees colder.', search: 'Parts, chairs, a packet of cough lozenges, and three pencils between fourteen musicians, which is about usual.' }
    },
    grating: {
      room: 'stalls', name: 'pit grating', nouns: 'grating, grate, grille, iron grating, floor grating', if: 'ch>=2',
      chipLabel: 'The pit grating', chipCmd: 'reach into the grating',
      look: 'A square iron grating set in the wooden floor of an orchestra pit, with darkness under it.',
      desc: GRATE_A, verbs: { reach: GRATE_A, search: GRATE_A, open: GRATE_A, use: GRATE_A, hold: GRATE_A, take: GRATE_A, listen: [{ if: 'iron_up', say: 'Your own voice, coming back.' }, { say: 'Water, somewhere. And wind, which has no business down there.' }] }
    },
    iron_front: {
      room: 'stalls', name: 'the iron', nouns: 'iron, safety curtain, curtain, iron curtain, fire curtain, gap, footlights', if: 'ch>=1',
      chipLabel: 'The iron curtain',
      look: 'A great gray riveted iron safety curtain filling a gilded proscenium arch, stopped a hand’s breadth above the stage with a line of light under it.',
      desc: IRON_A,
      verbs: {
        hold: IRON_A, boost: IRON_A, push: IRON_A, pull: IRON_A, open: IRON_A, use: IRON_A,
        listen: [{ if: 'iron_up', say: 'It is up in the roof, dripping a little rust.' }, { if: '!tube_open', say: 'You put your ear against the iron. There are people on the other side of it: a door, a rope, feet crossing a stage. One pair of feet you would know anywhere, and it stops, just there, about a yard from you, and then goes away again.' }, { say: 'Iron, and people being quiet behind it.' }],
        knock: [{ if: 'iron_up', say: 'Out of reach.' }, { say: 'You knock. It booms like the inside of a ship. After a moment somebody on the other side knocks back, politely, and that is as far as the conversation goes.' }]
      }
    },
    cherub: {
      room: 'stalls', name: 'plaster cherub', nouns: 'cherub, plaster, angel, chip, garland', chip: false, if: 'ch!=1',
      look: 'A plaster cherub asleep on its arms on the top of a gilded proscenium arch, with a chip out of the garland beside it.',
      desc: 'A fat plaster cherub on the top of the arch, asleep on its arms, with a chip out of the gilt garland at its elbow. A sandbag did that in 1897. The Marigold has had fifteen years to mend it, and has been waiting to see if it would grow back.'
    },
    // ---- the foyer
    weighing_machine: {
      room: 'foyer', name: 'weighing machine', nouns: 'weighing machine, machine, scales, penny machine, dial',
      chipLabel: 'The weighing machine',
      look: 'A dark green and gold cast-iron penny weighing machine with a dial as big as a dinner plate, a brass footplate, a slot for a penny and a little tin box under the dial.',
      desc: [
        { if: 'ch=0', say: 'ONE PENNY: YOUR WEIGHT AND THE TIME, PRINTED. There is generally a line for it in the interval, and generally one person in it who gets on, looks, and goes straight home.' },
        { if: 'ch>=5 isA !held:own_card', do: 'give:own_card sfx:coin', say: 'Mr. Crisp gives you the penny. He does it with his own hand, out of his own pocket, and Dot says afterward that somebody ought to have taken a photograph.\n\nYou step up. The needle thinks about it. The machine has a cough, and puts out its tongue, and there is a card on the end of it with your weight in violet ink.' },
        { if: 'ch>=5 isB', say: 'It is not your weight that matters. It is {A}’s: that is who is going down through the floor. (Tap {A}’s face, and be {A}.)' },
        { if: 'solved:cards', say: 'The machine ticks. The tin box under the dial is empty, and you have the six cards, with a name on every one.' },
        { do: 'clue:machine give:cards6 puzzle:cards', say: 'Cast iron, painted dark green and gold, with a dial as big as a dinner plate. ONE PENNY: YOUR WEIGHT AND THE TIME, PRINTED.\n\nMr. Crisp runs a sweepstake on it. On the second Saturday of the month the whole company weighs in on its way back from supper, one after another, and the cards go into a tin box under the dial, and whoever has put on most since last time buys the fish. Tonight was the second Saturday. The box is not even shut. There are six cards in it: a weight and a time on each, and not one name.' }],
      verbs: { open: EXAM('cards', 'The tin box is empty. You have the six cards.'), search: EXAM('cards', 'The tin box is empty. You have the six cards.') }
    },
    cloakroom: {
      room: 'foyer', name: 'cloakroom counter', nouns: 'cloakroom, cloakroom counter, counter, coats, rail, pegs, ticket spike, spike, cloaks',
      chipLabel: 'The cloakroom',
      look: 'A cloakroom counter with forty numbered pegs behind it, nearly all empty, and a spike of ticket counterfoils on the counter.',
      desc: [
        { if: 'ch=0', say: 'Forty numbered pegs and more than forty wet coats, in charge of a girl who has put her feet up and does not mean to take them down until ten.' },
        { if: 'at:overcoat:foyer', say: 'The girl has gone home. There are forty numbered pegs behind the counter, and thirty-nine of them are empty.\n\nOn peg 13 there is a man’s overcoat with a velvet collar. Its half of the ticket is on the spike.' },
        { say: 'Forty numbered pegs with nothing on any of them, and a spike with nothing on that either. It is astonishing how sad a peg can look.' }],
      verbs: { search: [{ if: 'ch=0', say: 'Not while there is somebody sitting on the counter.' }, { if: 'at:overcoat:foyer', say: 'One coat, on peg 13, and its ticket on the spike.' }, { say: 'Pegs.' }] }
    },
    marguerite_bag: {
      room: 'foyer', name: 'Marguerite’s bag', nouns: 'bag, handbag, marguerites bag, her bag, straw bag', if: 'ch>=1',
      chipLabel: 'Marguerite’s bag',
      look: 'A young woman’s plain straw handbag with a clasp, left behind a counter with a scarf over it.',
      desc: [
        { if: 'clue:marguerite_fear', say: 'A straw bag, with a comb in it, a tin of cachous and a tram ticket. You have put everything back the way it was except the one thing.' },
        { if: 'ttalking:marguerite', say: 'While {them} keeps her talking at the far end of the building, you open her bag on the counter, and do not feel very nice about it. A comb. A tin of cachous. A tram ticket. A letter from a theater in Scarborough that says no.\n\nAnd a newspaper cutting, folded to the size of a stamp, and furred at the creases from being opened.', do: 'give:tank_cutting clue:marguerite_fear' },
        { say: 'A plain straw bag with a clasp, behind the cloakroom counter with a scarf over it. It belongs to Marguerite, the girl in the act. She leaves it out here every night, because backstage things walk.\n\nYou are not going to open it with her sitting up there wondering where everybody is. ({B} could keep her talking, up in the dressing room.)' }
      ],
      verbs: { open: [{ if: '!clue:marguerite_fear ttalking:marguerite', do: 'clue:marguerite_fear give:tank_cutting', say: 'You open the clasp. A comb, cachous, a tram ticket, a letter from Scarborough that says no. And a newspaper cutting, folded to the size of a stamp.' }, { if: 'clue:marguerite_fear', say: 'A comb, a tin of cachous, a tram ticket.' }, { say: 'Not while she might miss it. ({B} could keep her talking, up in the dressing room.)' }] }
    },
    poster_frame: {
      room: 'foyer', name: 'poster frame', nouns: 'poster, poster frame, frame, bills, posters, glass, bill',
      chipLabel: 'The poster frame',
      look: 'A glazed theater poster frame on a tiled wall, holding a red and black letterpress bill, with the corners of older bills showing behind it.',
      desc: EXAM('poster', 'The frame, with tonight’s bill back in it. You know what is behind it now: Easter 1906, and Miss Lily Lamont in the Sealed Aquarium.')
    },
    lost_box: {
      room: 'foyer', name: 'lost property box', nouns: 'lost property, lost box, lost property box, box, umbrellas, gloves, teeth',
      chipLabel: 'Lost property',
      look: 'A shallow wooden tray of lost property on a counter: single gloves, spectacles, umbrellas, a tin soldier.',
      desc: [
        { if: '!at:hat_pin:foyer !at:pinion:foyer', say: 'What is left of the box: single gloves, two pairs of spectacles, a tin soldier with no rifle, four umbrellas, and a set of false teeth that somebody will come back for, or will not.' },
        { do: 'clue:lost_box', say: 'The saddest tray in London, at the end of the cloakroom counter, with a paper tag on each thing in Dot’s best capitals.\n\nNine single gloves. Two pairs of spectacles. A tin soldier with no rifle. Four umbrellas. A set of false teeth, FOUND, GALLERY, JUNE. A long steel hat pin, bent. And a little brass gear wheel with twelve teeth, which somebody must be missing.' }
      ],
      verbs: { search: [{ do: 'clue:lost_box', say: 'Gloves, spectacles, a tin soldier, umbrellas, teeth. And, if they are still there, two things that are the wrong shape for a cloakroom: a bent hat pin and a small brass gear wheel.' }] }
    },
    program_table: {
      room: 'foyer', name: 'program table', nouns: 'table, programs, program table, souvenirs, flip books, stall, biscuit tin',
      chipLabel: 'The program table',
      look: 'A small cloth-covered table with stacks of theater programs, a biscuit tin for the money, and a cardboard box of little photographic flip-books.',
      desc: [
        { if: '!at:flipbook:foyer', say: 'Dot’s table: programs in two leaning stacks, a biscuit tin, and a cardboard box with one flip-book the fewer in it.' },
        { say: 'Dot’s table. Programs at tuppence, in two leaning stacks; a biscuit tin for the money; and a cardboard box of flip-books at a penny, with a card in Dot’s capitals. SEE HIM VANISH IN YOUR OWN HOME. They are photographs, taken from the front row at Thursday’s matinee, and if you flick them with your thumb the whole Cabinet goes by in four seconds. There were thirty. She has sold four.' }
      ]
    },
    street_doors: {
      room: 'foyer', name: 'street doors', nouns: 'street doors, front doors, glass doors, entrance, street', chip: false,
      look: 'A pair of glazed theater entrance doors with brass push plates, rain running down the glass and gaslight outside.',
      desc: [{ if: 'ch>=4', say: 'Open, with a policeman in one half and the weather in the other.' }, { if: 'ch=0', say: 'Shut against the rain. Candlewick Street goes by on the other side of them in the shape of umbrellas.' }, { say: 'Glass and brass, with a chain through the handles, and the rain coming down Candlewick Street behind them. Three people are still standing across the road under one umbrella, looking at a theater, which is what people do.' }]
    },
    // ---- the box office
    ticket_rack: {
      room: 'box_office', name: 'ticket rack', nouns: 'rack, ticket rack, tickets, stubs, pegs, counterfoils',
      chipLabel: 'The ticket rack',
      look: 'A box-office ticket rack: four rows of brass pegs holding spiked counterfoils, the rows labeled STALLS, CIRCLE, GALLERY, BOXES.',
      desc: [{ do: 'clue:half_house', say: 'Four rows of brass pegs, STALLS, CIRCLE, GALLERY, BOXES, with the night’s stubs on them. You count them again, because counting them is what you were hired for.\n\nFour hundred and eleven. A hundred and sixty of those are gallery, at fourpence. The Marigold took eleven pounds nine tonight, and the band costs nine.' }]
    },
    letter_rack: {
      room: 'box_office', name: 'letter rack', nouns: 'letter rack, letters, proofs, pigeonholes, post, printer',
      chipLabel: 'The letter rack',
      look: 'A wooden rack of twelve pigeonholes stuffed with bills, proofs and envelopes, all but the last one, which is empty.',
      desc: [
        { if: 'clue:monday_bill|held:monday_proof', say: 'Twelve pigeonholes. The names were done in ink once, and have faded until you only know them because you know them: PRINTER, AGENT, BAND, ACCOUNTS, PRIVATE. The one in the corner has nothing in it but dust. You have had the PRINTER one.' },
        { if: 'ttalking:harriet', say: 'While {them} keeps her talking on the other side of the iron, you put your hand in the PRINTER pigeonhole, which is Miss Stagg’s and nobody else’s. Band parts. A quotation for gas mantles. And next week’s bill, in proof, with pencil all over it.', do: 'give:monday_proof' },
        { say: 'Twelve pigeonholes. The names were done in ink once, and have faded until you only know them because you know them: PRINTER, AGENT, BAND, ACCOUNTS, PRIVATE. The PRINTER one is Miss Stagg’s. She corrects the proofs herself, at this window, and there is a string across it with her knot in it.\n\nOn a night like this she has one ear at the bottom of the speaking tube, and she would hear a string being cut in the next county. ({B} could keep her talking, in the prompt corner.)' }
      ],
      verbs: { search: [{ if: 'ttalking:harriet !held:monday_proof !clue:monday_bill', do: 'give:monday_proof', say: 'Band parts, a quotation for gas mantles, and next week’s bill, in proof, with pencil all over it.' }, { if: 'clue:monday_bill|held:monday_proof', say: 'You have had the only thing in it that mattered.' }, { say: 'Not while she is listening. ({B} could keep her talking, in the prompt corner.)' }] }
    },
    railway_a: {
      room: 'box_office', name: 'cash railway', nouns: 'cash railway, railway, tube, brass tube, carrier, cord, pneumatic',
      chipLabel: 'The cash railway', chipCmd: 'use the cash railway',
      look: 'The brass mouth of a pneumatic cash tube in a paneled wall, with a screw-topped carrier in it, a shelf below and a pull cord beside it.',
      desc: RAIL_A, verbs: { use: RAIL_A, pull: RAIL_A, hold: RAIL_A, open: RAIL_A, send: RAIL_A }
    },
    stamp_clock: {
      room: 'box_office', name: 'stamping clock', nouns: 'clock, stamping clock, stamp, lever, returns, time stamp',
      chipLabel: 'The stamping clock',
      look: 'A brass box-office time stamp with a clock face on top and a lever at the side, standing on a ledger.',
      desc: [{ if: 'ch=0', say: 'A brass clock with a lever on it. You lay a paper under it and pull, and it prints the time across, so that nobody can write the money up later. Mr. Crisp’s returns are under it, still wet.' }, { do: 'clue:returns', say: 'A brass clock with a lever: you lay the night’s returns under it and pull, and it prints the time across them, so that nobody can write the money up later.\n\nTonight’s are still there, in Mr. Crisp’s hand, two columns and a total, stamped 9:26 P.M. It is twenty minutes’ work to add that up, and he does it here, at the window, moving his lips. You went by while he was at it. At twenty-six minutes past nine Barnaby Crisp was standing in this cupboard with his cuff in the ink.' }]
    },
    // ---- the bar
    bar_door: {
      room: 'stalls_bar', name: 'the little papered door', nouns: 'papered door, little door, little papered door, door, bolt, hidden door',
      chipLabel: 'The little papered door', chipCmd: 'push the little papered door',
      look: 'A narrow little door in a bar wall, covered in the same dark green leafy wallpaper as the wall so that only its outline shows.',
      desc: BAR_DOOR, verbs: { open: BAR_DOOR, push: BAR_DOOR, pull: BAR_DOOR, use: BAR_DOOR, knock: BAR_DOOR }
    },
    till: {
      room: 'stalls_bar', name: 'the till', nouns: 'till, cash, cash drawer, money, slate, prices',
      chipLabel: 'The till',
      look: 'An open brass bar till with coins in its wooden wells, and a slate of prices in chalk propped behind it.',
      desc: [
        { if: 'ch=0', say: 'The barman has his elbow on it.' },
        { if: 'clue:shilling', say: 'An open till with the silver in its wells, and behind it the slate, with the barman’s complaint on it in chalk.' },
        { do: 'clue:shilling give:shilling', say: 'The barman has gone home and left it open, which tells you what he thinks of the takings. Copper, silver, and one shilling standing on edge in the wrong well, bent into a saucer, with a cross scratched over the king’s head.\n\nBehind it, on the slate, under PORT 4d, in chalk: “9:35. Mr. B. One bent bob. Argued 20 min. Ask Mr. Crisp.”' }
      ]
    },
    buckets: {
      room: 'stalls_bar', name: 'fire buckets', nouns: 'buckets, fire buckets, bucket, sand, sawdust',
      chipLabel: 'The fire buckets',
      look: 'A shelf of six red-painted fire buckets lettered FIRE, filled to the brim with something pale.',
      desc: [{ if: 'ch=0', say: 'Six red buckets on a shelf, lettered FIRE. Somebody has put a cigar out in one.' }, { do: 'clue:sawdust', say: 'Six red buckets on a shelf, lettered FIRE. Somebody has put a cigar out in the end one, and it has burned a neat black hole, and there is still a thread of smoke coming out of it.\n\nSand does not do that. You put your fingers in. It is sawdust, all six of them, up to the brim. Sand puts a fire out. Sawdust is what you would light one with.' }]
    },
    bar_mirror: {
      room: 'stalls_bar', name: 'bar mirror', nouns: 'mirror, stout, advertisement, glass, bar mirror', chip: false,
      look: 'A long bar mirror with an advertisement for stout painted across it in gold and black, and a shelf of upturned glasses below.',
      desc: 'ALDWINKLE’S STOUT, IT IS NOURISHING, painted across the glass in gold, so that everybody in this bar has been nourished while looking at their own chin. In the clear strip under the lettering you can see the doorway behind you, which is how barmen know things.'
    },
    // ---- the circle
    limelight: {
      room: 'circle', name: 'limelight', nouns: 'limelight, lime, light, lamp, spotlight, hoses, stand',
      chipLabel: 'The limelight', chipCmd: 'aim the limelight',
      look: 'A gas limelight on an iron stand at a circle rail: a black housing with a lens, a mirror, a stub of lime and two rubber hoses trailing away.',
      desc: LIME_A, verbs: { aim: LIME_A, use: LIME_A, hold: LIME_A, turn: LIME_A, point: LIME_A, light: LIME_A, open: LIME_A }
    },
    chandelier: {
      room: 'circle', name: 'chandelier', nouns: 'chandelier, gasolier, glass drops, burners',
      chipLabel: 'The chandelier',
      look: 'A great gas chandelier of brass arms and glass drops hanging close in front of a circle rail, unlit and dusty.',
      desc: [
        { if: 'ch>=5', say: 'Out again, all forty-eight of it, and ticking as it cools. Somebody asked for it to be dark, and it was you.' },
        { if: 'ch>=4', say: 'Lit, all forty-eight of it, for the first time since the Coronation, because a sergeant of police said that he would like to be able to see. The glass drops throw little spots of light all round the circle, like something being celebrated.' },
        { say: 'Forty-eight burners on four brass tiers, hanging close enough to the rail that you could dust it from here, which nobody has. It has not been lit since the Coronation: it burns eleven shillings an hour. Three of the glass drops are missing, and have been replaced with three that do not match, and one of those is a pear.' }
      ]
    },
    gallery_stairs: {
      room: 'circle', name: 'gallery stairs', nouns: 'stairs, gallery, gallery stairs, chain, steps', chip: false,
      look: 'A steep narrow flight of red-carpeted stairs going up out of a theater circle, closed off with a chain and a hanging board.',
      desc: 'Eighty-six stone steps going up into the dark, with a red carpet that gives out as soon as it can’t be seen from down here, a chain across the bottom, and a board on it: NOT THIS WAY. The gallery goes in and out by the foyer like everybody else, but up a stair of its own, so that the circle need never meet it. It pays fourpence, eats more oranges than the rest of the house together, and is the only part of the Marigold that ever tells a performer the truth.'
    },
    // ---- the office
    office_safe: {
      room: 'office', name: 'green safe', nouns: 'safe, green safe, strongbox, iron safe, folder',
      chipLabel: 'The safe', chipCmd: 'open the safe',
      look: 'A small office safe painted dark green with gold lining, standing under a window.',
      desc: SAFE, verbs: { open: SAFE, unlock: SAFE, search: SAFE }
    },
    rolltop: {
      room: 'office', name: 'rolltop desk', nouns: 'rolltop desk, rolltop, desk, bills, papers, towers',
      chipLabel: 'The desk',
      look: 'A rolltop desk with its lid up, three leaning towers of unpaid bills, a dry inkwell and a brass letter scale.',
      desc: [{ if: 'ch=0', say: 'Three towers of bills, leaning. It is not a thing to be caught reading.' }, { do: 'clue:bills', say: 'Three towers of bills, leaning. Gas. Printer. Band. The band’s are receipted in red up to the end of August, and after that they are not receipted at all.\n\nUnder them is a letter from the Candlewick Street Syndicate, offering to buy the Marigold and pull it down. It is dated October. It has not been answered. It has a ring on it, where somebody has stood a cup of tea on it every day.' }]
    },
    photographs: {
      room: 'office', name: 'company photographs', nouns: 'photographs, photos, pictures, wall, frames, companies',
      chipLabel: 'The photographs',
      look: 'A wall of framed sepia company photographs in frames that do not match, each with a year inked on the mount.',
      desc: [
        { if: 'fired:photo06', say: 'One company for every year, and a clean pale square on the wallpaper where 1906 was.' },
        { if: 'clue:lily_bill|clue:inquest|clue:lily_truth', once: 'photo06', do: 'give:lily_photo', say: 'One for every year since 1890, with the year inked on the mount. You know which one you want. You take 1906 off its nail and tilt it to the lamp.' },
        { say: 'One for every year since 1890, in frames that do not match, with the year inked on the mount: everybody out in Pump Court in two rows, squinting. The same faces come and go and come back. Zephyrin is in nine of them, and in the middle of eight.' }
      ]
    },
    tube_office: {
      room: 'office', name: 'speaking tube', nouns: 'tube, speaking tube, whistle, mouthpiece, brass tube',
      chipLabel: 'The speaking tube', chipCmd: 'blow the speaking tube',
      look: 'The brass mouthpiece of a speaking tube on an office wall, with a whistle plugged into it and a small enamel plate lettered PROMPT.',
      desc: TUBE_A, verbs: { blow: TUBE_A, use: TUBE_A, hold: TUBE_A, open: TUBE_A, play: TUBE_A, listen: [{ if: 'tube_open', say: 'The far end of the building, breathing.' }, { say: 'A whistle, and your own blood in your ear.' }] }
    },
    // ---- the stage
    cabinet: {
      room: 'stage', name: 'the Cabinet', nouns: 'cabinet, box, black box, magic cabinet, mirrors, cabinet doors',
      chipLabel: 'The Cabinet',
      look: 'A tall black lacquered stage cabinet on low casters, its double doors open on an interior lined with mirrors, a thin gold line painted all the way round the inside a little above head height.',
      desc: CABINET,
      verbs: { open: CABINET, use: CABINET, search: CABINET, enter: CABINET, step: CABINET, climb: CABINET, close: [{ if: 'ch>=5', do: 'run:cabinet' }, { say: 'They are open, and they can stay open until somebody has explained them to a policeman.' }] }
    },
    iron_back: {
      room: 'stage', name: 'the iron', nouns: 'iron, safety curtain, curtain, iron curtain, channel, gap, bottom bar, footlights', if: 'ch>=1',
      chipLabel: 'The iron curtain',
      look: 'The plain riveted back of an iron safety curtain, stopped a hand’s breadth above a stage floor, over a metal channel sunk in the boards.',
      desc: CHANNEL,
      verbs: {
        search: CHANNEL, reach: CHANNEL,
        boost: [{ if: 'iron_up', say: 'It is as up as it goes.' }, { say: 'It will not be lifted from down here. It is wound up from the fly floor.' }],
        open: [{ if: 'iron_up', say: 'It is open.' }, { say: 'It is wound up from the fly floor, with the winch.' }],
        knock: [{ if: 'iron_up', say: 'Out of reach.' }, { say: 'You knock, not very hard. It booms like the inside of a ship. After a moment somebody knocks back.' }]
      }
    },
    drop: {
      room: 'stage', name: 'marigold cloth', nouns: 'marigold cloth, cloth, drop, backcloth, marigolds, painted cloth, scenery', chip: false,
      look: 'A painted theater backcloth of enormous orange marigolds on a cream ground, half flown out, so that it hangs in a crooked fold.',
      desc: 'Marigolds the size of cartwheels, painted in 1890 by somebody who had plainly never seen one, and had it described to them by somebody who had not either. It is the most cheerful thing in the building, and everyone is sick of it.'
    },
    // ---- the prompt corner
    cue_board: {
      room: 'prompt', name: 'cue board', nouns: 'cue board, board, repeater, switches, jewels, cues, brass switches',
      chipLabel: 'The cue board', chipCmd: 'use the cue board',
      look: 'A wooden board with a row of seven brass switches on it, a small glass jewel over each in red, blue or white, and one jewel missing.',
      desc: [
        { if: 'ch>=5', say: 'Mr. Cole has wired the third switch up again, with a bit of fuse wire and a red glass bead off Marguerite’s other dress.' },
        { if: 'solved:cue_lights clue:cue_sheet', do: 'clue:cue_three', say: 'Seven switches, seven sockets, six jewels. The third has nothing over it and nothing on the end of its wire. It was cut on Thursday, and disconnected on Thursday. You put it up tonight all the same, because you were told to.' },
        { if: 'solved:cue_lights', say: 'Seven switches, seven sockets, six jewels. The third socket is empty. You gave it a look at the time, and there was not the time.' },
        { do: 'puzzle:cue_lights' }
      ],
      verbs: { use: EXAM('cue_lights', 'You have run it. There is nobody out there now to run it for.'), push: EXAM('cue_lights', 'You put a switch up. Nothing in the building minds.') }
    },
    phonograph: {
      room: 'prompt', name: 'phonograph', nouns: 'phonograph, gramophone, horn, governor, wax cylinder, music machine', if: 'ch>=1',
      chipLabel: 'The phonograph', chipCmd: 'play the phonograph',
      look: 'An early cylinder phonograph with a brass horn turned to the wall, a brown wax cylinder on its spindle and a small screw for the speed.',
      desc: PHONO, verbs: { play: PHONO, use: PHONO, wind: PHONO, turn: PHONO, listen: PHONO, open: PHONO }
    },
    prompt_book: {
      room: 'prompt', name: 'prompt book', nouns: 'prompt book, book, script, running order', if: 'ch>=1',
      chipLabel: 'The prompt book',
      look: 'A thick prompt book open on a tall stand, its pages ruled into columns of cues and pencil marks, a pencil lying in the gutter.',
      desc: [
        { if: '!held:cue_sheet', do: 'give:cue_sheet', say: 'Twenty-two years of Marigolds in one book, new pages pasted over old ones until it will not shut. The Cabinet has a page to itself, in a pencil that presses hard enough to be read from the back.\n\nClipped to it is a cue sheet, with ASST. S.M. across the top. That is you. It should have been given to you on Tuesday, and it was not, and nobody mentioned it. You take it now.' },
        { if: 'solved:alibi', say: 'The book the Marigold is run out of. The Cabinet has a page to itself, and the page is worn soft.' },
        { if: 'ch>=3 clue:door_book clue:trolley', do: 'puzzle:alibi', say: 'There are some clean pages at the back. You rule one into columns, with a line for everybody.' },
        { say: 'The book the Marigold is run out of: every turn, every cue, every light, in a pencil that presses hard. The Cabinet has a page to itself. It has been worn soft at the corner by one thumb.' }
      ]
    },
    basket: {
      room: 'prompt', name: 'property basket', nouns: 'property basket, basket, wicker basket, properties, props, hats', if: 'ch>=1',
      chipLabel: 'The property basket',
      look: 'A big wicker property basket with a hinged lid and the number 41 painted on it, packed with collapsible hats, canes, paper flowers and a stuffed dove.',
      desc: BASKET, verbs: { open: BASKET, search: BASKET }
    },
    workbox: {
      room: 'prompt', name: 'workbox', nouns: 'workbox, work box, sewing box, tin, silks, needles, sewing tin', if: 'clue:basket',
      chipLabel: 'The workbox',
      look: 'A flat japanned sewing tin with a painted bird on the lid, holding needles, cards of green silk thread and a small folded piece of linen.',
      desc: WORKBOX, verbs: { open: WORKBOX, search: WORKBOX }
    },
    gas_table: {
      room: 'prompt', name: 'gas table', nouns: 'gas table, taps, gas, gas taps, gauge, circle lime, limelight gas', if: 'ch>=1',
      chipLabel: 'The gas taps', chipCmd: 'open the limelight gas',
      look: 'A slate panel of brass gas taps with little enamel labels, and a round pressure gauge above them.',
      desc: LIME_B, verbs: { open: LIME_B, use: LIME_B, turn: LIME_B, hold: LIME_B, light: LIME_B }
    },
    tube_prompt: {
      room: 'prompt', name: 'speaking tube', nouns: 'tube, speaking tube, whistle, plug, brass tube, mouthpiece', if: 'ch>=1',
      chipLabel: 'The speaking tube', chipCmd: 'pull the whistle',
      look: 'The brass mouthpiece of a speaking tube on a stage wall, with a whistle plugged into it and an enamel plate lettered OFFICE.',
      desc: TUBE_B, verbs: { pull: TUBE_B, use: TUBE_B, hold: TUBE_B, open: TUBE_B, blow: TUBE_B, play: TUBE_B, listen: [{ if: 'tube_open', say: 'Rain, on an office window, forty yards and one iron curtain away.' }, { say: 'Nothing. The plug is in.' }] }
    },
    // ---- the scene dock
    hamper: {
      room: 'dock', name: 'dove hamper', nouns: 'hamper, dove hamper, bellweathers hamper, straps, brass plate',
      chipLabel: 'Bellweather’s hamper',
      look: 'A wicker touring hamper with leather straps and a brass name plate, pushed in behind a painted flat.',
      desc: HAMPER, verbs: { open: HAMPER, search: HAMPER }
    },
    paint_frame: {
      room: 'dock', name: 'whitewash pots', nouns: 'whitewash pots, whiting, whiting pots, glue, paint, pots, brushes, paint frame, wall, whitewash',
      chipLabel: 'The whitewash pots',
      look: 'A scene painter’s bench: pots of glue and dry whitewash, long brushes in a bucket, and a whitewashed brick wall behind.',
      desc: [{ do: 'clue:whiting_source', say: 'Pots of glue, a sack of dry whitewash, six long brushes standing in a bucket of water gone gray. Behind them is the wall, which is whitewashed brick, and it comes away on anything that so much as looks at it. You have it on your elbow already.\n\nIt is on everybody backstage. It is not on anybody who has stayed out front.' }]
    },
    dock_doors: {
      room: 'dock', name: 'dock doors', nouns: 'dock doors, doors, plank, big doors, yard, nail',
      chipLabel: 'The dock doors',
      look: 'Tall double dock doors barred across with a long plank, and a nail in the frame beside them for carriers’ receipts.',
      desc: [
        { if: 'clue:scrap_receipt', say: 'Barred with a plank, with the rain hitting them like gravel. There is nothing on the nail now.' },
        { do: 'clue:scrap_receipt give:receipt', say: 'Twelve feet of door, barred with a plank, with the rain throwing itself at the other side in handfuls. Scenery goes out this way, and so does anything else that Mr. Crisp would sooner nobody saw go. On the frame is a nail where the carriers leave their receipts. There is one on it now, on flimsy pink paper. You take it down.' }
      ]
    },
    // ---- the fly floor
    winch: {
      room: 'fly_floor', name: 'the winch', nouns: 'winch, drum, gears, gear train, cover, slow gear, crawl gear, handle, brake wheel',
      chipLabel: 'The winch', chipCmd: 'use the winch',
      look: 'An iron winch on a bedplate: a big drum wound with chain, a brake wheel, a crank handle, and a small train of brass gears behind an open cover.',
      desc: IRON_B, verbs: { wind: IRON_B, turn: IRON_B, use: IRON_B, hold: IRON_B, open: IRON_B, fix: IRON_B, search: IRON_B }
    },
    pin_rail: {
      room: 'fly_floor', name: 'pin rail', nouns: 'pin rail, rail, cleats, lines, ropes, hemp',
      chipLabel: 'The pin rail',
      look: 'A wooden rail with a row of iron cleats, hemp lines made off on them in neat figure eights, each one labeled on the wood in blue chalk.',
      desc: [{ do: 'clue:pin_rail', say: 'Twenty-odd lines, made off on iron cleats in figure eights so neat that you could use them to teach knots. Each one is labeled on the rail underneath, in blue chalk, in Mr. Cole’s small hard capitals. MARIGOLDS. STREET. PALACE. WOOD 1. WOOD 2. GARDEN. He does everything in blue: it does not show from the front.\n\nThere is a cleat marked IRON, with nothing on it. The iron has never been on a rope in its life. He has labeled the cleat anyway, so that nobody will wonder.' }]
    },
    sandbag: {
      room: 'fly_floor', name: 'sandbag', nouns: 'sandbag, bag, canvas bag', chip: false,
      look: 'A canvas sandbag on a short rope hanging beside a pin rail, its seam mended twice with twine.',
      desc: 'A canvas bag of sand on a short rope, mended twice along the seam. Mr. Cole says that it is the only sand left in the building, and that he sleeps better for knowing where it is.'
    },
    // ---- the dressing room
    trunk: {
      room: 'dressing_room', name: 'leather trunk', nouns: 'trunk, leather trunk, lock, brass lock, trunk lock, case',
      chipLabel: 'The trunk',
      look: 'A big leather touring trunk with brass corners and a brass lock, ZEPHYRIN painted on the lid in gold.',
      desc: TRUNK, verbs: { open: TRUNK, unlock: TRUNK, use: TRUNK, search: TRUNK }
    },
    wig_block: {
      room: 'dressing_room', name: 'hat on the block', nouns: 'block, wig block, stand, hat block, hat on the block, hat',
      chipLabel: 'The hat on the block',
      look: 'A turned wooden wig block on a dressing-table shelf with a fine silk opera hat on it, and a clothes brush laid beside it.',
      desc: [
        { if: 'clue:own_hat', say: 'A bare wooden block, with the shape of a hat still in the dust round it, and a clothes brush laid exactly straight.' },
        { if: 'ch=0', say: 'You are not going to touch it. He counts them.' },
        { do: 'clue:own_hat give:own_hat', say: 'His opera hat, on its block, with the brush laid beside it exactly square to the edge of the shelf. It is the one he wears in the Cabinet: there is GLADWELL in the band, in ink.\n\nIt is bone dry, and brushed, and it has not been anywhere tonight. So what did he have on his head?' }
      ]
    },
    greasepaint: {
      room: 'dressing_room', name: 'greasepaint', nouns: 'greasepaint, paint, sticks, makeup, shelf, powder',
      chipLabel: 'The greasepaint',
      look: 'A dressing-room shelf of greasepaint sticks in paper wrappers worn to stubs, a powder puff, a towel folded in three.',
      desc: [{ do: 'clue:greasepaint', say: 'Sticks in paper wrappers, worn into the shape of the hand that used them. Number 9 is his: it is dark, and it is down to a stub.\n\nThere is a number 5 as well, two shades too pale for him. It is nearly new. The end has been used once, and wiped, and somebody has put the cap back on it and stood it in line. He never put a cap on anything. You have been picking them up off the stairs all week.' }]
    },
    // ---- the stage door
    door_book: {
      room: 'stage_door', name: 'signing-in book', nouns: 'book, door book, signing book, signing-in book, register, chain, stage door book',
      chipLabel: 'The signing-in book',
      look: 'A big ruled signing-in book open on a doorkeeper’s hatch, chained to a nail, filled in with pencil in a dozen different hands.',
      desc: [
        { if: 'ch=0', say: 'Mr. Plum’s book, on its chain. You are in it. He has you down as {B}. New.' },
        { if: 'clue:door_book !fired:page_out here:plum', once: 'page_out', do: 'give:door_page', say: '@plum: Take the page, duck. Not the book. The book stops here.\nHe tears tonight’s page out along a ruler, and you can see that it hurts him.' },
        { if: 'fired:page_out', say: 'The book, on its chain, open at a clean page. He has already ruled the columns for Monday.' },
        { do: 'clue:door_book', say: 'IN, NAME, OUT, and a chain through the spine, because a stage-door book is the only honest history a theater has. This is the company coming back from its supper. Cole, 7:05. Stagg, 7:08. Marguerite, 7:14. Bellweather, 7:21. Gladwell, 7:40. Crisp, 7:52.\n\nAnd between the ruled lines, very small, in Mr. Plum’s own round hand: “C.B. in 9:20. C.B. out 9:34.”\n\nSo Mr. Bellweather finished his doves before the interval, and went round to the front like anybody else, and then came back in by this door for fourteen minutes. And somebody did not want it in the column.' }
      ],
      verbs: { take: [{ if: 'clue:door_book !fired:page_out here:plum', once: 'page_out', do: 'give:door_page', say: '@plum: Take the page, duck. Not the book. The book stops here.\nHe tears tonight’s page out along a ruler, and you can see that it hurts him.' }, { say: 'It is on a chain, and Mr. Plum is on the other end of the chain.' }] }
    },
    key_board: {
      room: 'stage_door', name: 'key board', nouns: 'keys, key board, board, nails, hooks',
      chipLabel: 'The key board',
      look: 'A board of seven nails behind a stage door, with keys on four of them, and three of them empty.',
      desc: [{ do: 'clue:keys', say: 'Seven nails in a row, and no labels: Mr. Plum keeps those in his head. DOCK, WORKSHOP, GAS and OFFICE have their keys on them. Three are empty: FRONT, which Mr. Crisp has on his chain; DRESSING 1, which Zephyrin has on his; and TANK.\n\nTANK has been empty for six years. Mr. Plum says that the lock came off that crate one night in 1906 and one of those letter locks went on, that opens to a word, and nobody would tell him what the word was, and he stopped asking.' }]
    },
    parcel_shelf: {
      room: 'stage_door', name: 'parcel shelf', nouns: 'shelf, parcel shelf, cat, bellows, tabby, pipe, lever, brass lever, cash railway, railway, carrier',
      chipLabel: 'The cat’s shelf', chipCmd: 'use the brass lever',
      look: 'A wooden parcel shelf by a stage door with a brass pipe coming out of the wall above it, a small brass lever, and a big tabby cat asleep on the warm end.',
      desc: RAIL_B,
      verbs: {
        use: RAIL_B, hold: RAIL_B, pull: RAIL_B, open: RAIL_B, push: RAIL_B, turn: RAIL_B,
        search: [{ do: 'clue:cat_tube', say: 'You get your hand under the cat, which allows it. The shelf is warm. The brass pipe comes through the wall here, and the pilot light that keeps the bellows dry is in the cupboard behind it. Bellows has known about the cash railway for nine years. He has not felt that it was his place to say.' }],
        pet: [{ say: 'He lets you, for exactly as long as he wants to.' }],
        listen: [{ say: 'A purr like a mangle. And behind it, if you put your ear to the wood, a very small roar, like a gas ring.' }]
      }
    },
    stove: {
      room: 'stage_door', name: 'kerosene stove', nouns: 'stove, kerosene stove, oil stove, kettle, tea', chip: false,
      look: 'A small black kerosene stove with a sooty kettle on it, a tin tea caddy and two enamel mugs.',
      desc: 'A kerosene stove, a kettle with an inch of soot on it, a caddy, two enamel mugs and a saucer. It is the only fire in the Marigold that anybody is ever found standing near.'
    },
    // ---- the trap room
    lift: {
      room: 'trap_room', name: 'the lift', nouns: 'lift, platform, trap, elm, guide frame, hole',
      chipLabel: 'The lift',
      look: 'A stage lift under a stage: a small elm platform in a timber guide frame, with a hemp line going up from it over a pulley.',
      desc: LIFT_RULES, verbs: { use: LIFT_RULES, standon: LIFT_RULES, step: LIFT_RULES, push: LIFT_RULES, search: LIFT_RULES }
    },
    weight_bar: {
      room: 'trap_room', name: 'counterweight', nouns: 'counterweight, bar, weight bar, cage, brass plates, plates, figure, chalk figure, pin',
      chipLabel: 'The counterweight',
      look: 'An iron cage hanging on a hemp line, packed with flat brass weights with a long pin through them, and a number chalked on the outside in white.',
      desc: BAR, verbs: { weigh: BAR, use: BAR, open: BAR, search: BAR, set: BAR, take: [{ say: 'With the pin out and nobody on the lift, it would go up through the stage like a cork. You leave the pin in.' }] }
    },
    brake: {
      room: 'trap_room', name: 'brake lever', nouns: 'brake, lever, brake lever, handle, brake shoe', chipLabel: 'The brake', chipCmd: 'hold the brake lever',
      look: 'A long iron brake lever beside a stage lift, its wooden grip polished pale by hands.',
      desc: BRAKE, verbs: { hold: BRAKE, use: BRAKE, pull: BRAKE, push: BRAKE }
    },
    weight_box: {
      room: 'trap_room', name: 'Cole’s weight box', nouns: 'weight box, box, coles box, case, slots, loose weights',
      chipLabel: 'The box of weights',
      look: 'A shallow oak case on a stone floor, its lid open, lined in green baize with a shaped slot for every brass weight, one slot empty.',
      desc: [{ do: 'clue:weights_short', say: 'An oak case lined with green baize, with a slot cut to the shape of every weight that lives in it: two fifty-sixes, a twenty-eight, a fourteen, a seven, a four, a two and a one. It is the box of somebody who has never in his life put a thing back in the wrong place.\n\nThe seven is missing. Its slot has been dusted.' }]
    },
    trolley: {
      room: 'trap_room', name: 'property trolley', nouns: 'trolley, truck, cart, wheels, tracks, wheel tracks',
      chipLabel: 'The trolley',
      look: 'A low flat four-wheeled wooden trolley against a stone wall.',
      desc: [{ if: 'ch=0', say: 'A flat wooden trolley on four iron wheels, for moving whatever two people would rather not carry.' }, { do: 'clue:trolley', say: 'A flat wooden trolley on four iron wheels, for moving whatever two people would rather not carry. It lives against the north wall, and that is where it is.\n\nBut the whitewash in the passage comes down all the time, like flour, and Mr. Cole sweeps it up every night at the half. In what has come down since then there are wheel tracks, going away south toward the bend and coming back. The ones going are deeper than the ones coming back.' }]
    },
    passage: {
      room: 'trap_room', name: 'the passage', nouns: 'passage, tunnel, understage passage, shutter, iron shutter, bend, way south',
      chipLabel: 'The passage south', chipCmd: 'reach along the passage',
      look: 'A low brick-vaulted passage under a theater floor, running away into the dark with a dusty stone floor.',
      desc: GRATE_B, verbs: { reach: GRATE_B, search: GRATE_B, use: GRATE_B, hold: GRATE_B, push: GRATE_B, pull: GRATE_B, open: GRATE_B }
    },
    seat_lift: {
      room: 'trap_room', name: 'the iron screw', nouns: 'screw, iron screw, crank, handle, seat lift, thread', if: 'iron_up',
      chipLabel: 'The screw under the stalls', chipCmd: 'turn the crank',
      look: 'A thick upright iron screw in a brick passage, freshly greased, going up through a square hatch in a wooden floor above, with a long crank handle fitted to it.',
      desc: SEAT, verbs: { turn: SEAT, wind: SEAT, use: SEAT, hold: SEAT, search: SEAT, pull: SEAT, push: SEAT }
    },
    // ---- the workshop
    crate: {
      room: 'workshop', name: 'the crate', nouns: 'crate, aquarium, tank, letter lock, hasp, stencil, sealed aquarium, long crate',
      chipLabel: 'The crate',
      look: 'A long pine crate on chocks, stenciled with black letters, with a brass four-letter lock through its hasp.',
      desc: CRATE, verbs: { open: CRATE, unlock: CRATE, use: CRATE, search: CRATE }
    },
    label: {
      room: 'workshop', name: 'crate label', nouns: 'crate label, label, carriers label, luggage label, hull, string', if: 'ch>=1',
      chipLabel: 'The label on the crate',
      look: 'A buff cardboard luggage label tied to a crate with a loop of bright green silk thread.',
      desc: [{ do: 'clue:crate_label', say: 'A carrier’s label, quite new. HULL PARAGON. TO BE CALLED FOR. SUNDAY GOODS. It is in pencil, pressed so hard that you can read it from the back with your finger.\n\nThat is an odd thing to tie on a water tank that is billed to be on the stage here on Monday. And it is not tied on with string. It is tied on with silk, green, doubled, in a very neat reef knot.' }]
    },
    tool_wall: {
      room: 'workshop', name: 'tool wall', nouns: 'tools, tool wall, outlines, saws, chisels, board, painted shapes',
      chipLabel: 'The tool wall',
      look: 'A workshop wall board hung with hand tools, each with its shape painted behind it in white, two of the outlines empty.',
      desc: [{ do: 'clue:tool_wall', say: 'Every tool has its shape painted on the board behind it in white, so that you can see from the door what is missing.\n\nTwo things are. One is a jemmy, and the jemmy is on the bench. The other is a long handle with a bend in it and a square socket on the end, like the crank of a very large mangle. Its name is beside it in blue chalk, and its name is a number. A13.' }]
    },
    drawings: {
      room: 'workshop', name: 'pinned drawings', nouns: 'pinned drawings, sheets, wall of drawings, pinned sheets, plans, drafts, pins, bench wall',
      chipLabel: 'The wall of drawings',
      look: 'Four layers of pinned working drawings over a workbench, the oldest gone tea-brown, all in the same fine draftsman’s hand.',
      desc: [
        { if: 'clue:tank_drawing', say: 'Four layers of drawings, and four rusty pinholes in the bottom one. You know where that sheet is now, and why it is not here.' },
        { do: 'clue:drawing_gone', say: 'Four layers deep over the bench, the oldest gone the color of weak tea, and every one of them signed I. COLE, and dated, and beautiful. THE VANISHING LADY, 1898. THE AERIAL SUSPENSION, 1901. THE VANISHING PATRON, 1905, which is a theater seat with a gentleman sitting in it, halfway through a floor, and still holding his program.\n\nThe Cabinet is not here. He did not draw it, and he has been careful not to say that he did.\n\nNor is anything from the spring of 1906. There are four rusty pinholes in the bottom layer, and between them a clean square where a sheet has been for years, and has not been for years.' }
      ]
    },
    mirror_panel: {
      room: 'workshop', name: 'mirror panel', nouns: 'mirror, panel, silvered glass, glass, rack', chip: false,
      look: 'A tall panel of half-silvered glass in a wooden frame, standing on edge in a padded rack.',
      desc: [
        { if: 'isA', say: 'Half-silvered glass. Look at it with a light behind you and it is a mirror; put the light on the other side and it is a window. {B} explained this to you once for an hour and a quarter, on a train, with a teaspoon.' },
        { say: 'A sheet of half-silvered glass, on edge in a rack padded with old blanket. With the light on one side it is a mirror, and with the light on the other it is a window, and that is the whole of the Cabinet in one sentence. You found it out for yourself, in a railway arch, with a borrowed lamp and a shop window that nobody had missed yet. You thought that it was the cleverest thing in the world. You still do, rather.' }
      ]
    }
  };

  // ================================================================ PEOPLE
  // Where everybody goes for the last act, and where they are once it has been played.
  var HOME = { if: 'ch>=6' };   // the house is dark
  var AFTER = { if: 'act_done', room: 'stage' };
  var ON_STAGE = { if: 'ch>=5', room: 'stage' };
  S.npcs = {
    // ---------------------------------------------------------- front of house
    dot: {
      name: 'Dot Sparrow', title: 'the program girl', art: 'dot', nouns: 'dot, girl, program girl, programs, sparrow, dot sparrow',
      look: 'A thin girl of fourteen in a maroon usherette’s tunic with brass buttons, made for somebody a foot taller, red hair scraped back under a pillbox cap, a tray of programs on a strap, and one tunic pocket bulging with dried peas.',
      desc: 'Fourteen, in a tunic made for somebody a foot taller, with red hair scraped back under a pillbox cap and a pocket that rattles. She has a tray of programs on a strap and the expression of somebody who has been listening to grown-ups being wrong all evening and has decided to go on being polite about it.',
      loc: [HOME, AFTER, { if: 'ch>=5', room: 'circle' }, { if: 'ch=4', room: 'stalls' }, { room: 'foyer' }],
      greet: [
        { if: 'ch=0', do: 'clue:person:dot', say: '@dot: I can’t stop. They come out in half an hour, and I’ve got to count them, and I can’t find the jug.' },
        { if: 'act_done', say: '@dot: I kept it on you the whole way in. Did you see? I never wobbled.' },
        { if: 'ch>=5', say: '@dot: You’re not to talk to me. I’m on the lime.\nShe does not take her eye off the end of it.\n@dot: Are you really going to do it? All of it? With the box?' },
        { if: '!dot_met isB', do: 'set:dot_met clue:person:dot', say: 'She looks you up and down as if she had been told about you.\n@dot: You’re the other one. The back one. I’m Dot. I do programs and oranges and the lost property, and I’ve been here two years, which is longer than you.\n@dot: I said he was shorter. Did they tell you? Nobody tells anybody anything.' },
        { if: '!dot_met', do: 'set:dot_met clue:person:dot', say: 'She has not put the tray down, although there is nobody left to sell to.\n@dot: Nobody will tell me anything. So I’ll tell you something instead.\n@dot: He was shorter tonight.' },
        { if: 'ch=4', say: '@dot: There’s a policeman. He’s got a cape. He asked me my name twice and spelled it wrong both times, and it’s only got three letters.' },
        { if: 'clue:body', say: '@dot: I said. Didn’t I say? I said he was shorter.' },
        { say: '@dot: Well?' }
      ],
      topics: {
        shorter: {
          label: 'Shorter tonight', nouns: 'shorter, short, height, taller, size, smaller', if: 'ch>=1',
          rules: [
            { if: 'clue:height', do: 'att:dot:+10 clue:dot_shorter', say: '@dot: There. The little book says it too, doesn’t it? I’ve looked at that book about a hundred times.\n@dot: On Thursday his hat goes right up to the gold line. Tonight you could have got a pigeon in.' },
            { do: 'clue:dot_shorter', say: '@dot: There’s a round window in the stalls door, and I’ve got a crate to stand on, but don’t tell Mr. Crisp. He stands in the box at the start with his arms out, and his hat goes right up to the gold line and touches it. Every night.\n@dot: Tonight there was all this over the top of it.\nShe holds up one hand, flat and sideways, and looks at it.\n@dot: I said so to Mr. Crisp, and he said, “Don’t be a goose, Dot.”' }
          ]
        },
        finish: {
          label: 'How the act ends', nouns: 'finish, end, end of the act, little door, evening, dorothy, walks in, goes by', if: 'ch>=1',
          do: 'clue:dot_door',
          say: '@dot: I’m not supposed to say, but I expect you know. He comes out of that little door by the bar, all hot, and he goes across here like a train. And he always stops. He takes his hat off to me, and he says, “Evening, Dorothy,” and I say, “It’s Dot,” and he puts it on again, and in he goes, and they go mad.\n@dot: I was standing just here. I had it all ready. “It’s Dot.”\n@dot: The little door never opened.'
        },
        hat: {
          label: 'The hat on his face', nouns: 'hat, silk hat, opera hat, basket hat', if: 'clue:props_hat',
          say: '@dot: That’s not his. His has got his name in, and it doesn’t fold, it’s the good sort. That one’s out of the basket. I’ve had it on my own head, when one of the Dollies was poorly, and it nearly fits me.'
        },
        a13: {
          label: 'Seat A13', nouns: 'a13, seat, thirteen, reserved, his seat',
          rules: [
            { if: 'clue:body', do: 'clue:a13_dot', say: '@dot: I’m not going down there. I don’t mind him. He took his hat off to me every night for two years. I just don’t want to see him not do it.' },
            { do: 'clue:a13_dot', say: '@dot: It’s had RESERVED on it since before I came. You’re not to sell it, and you’re not to let anybody sit in it, not if the King comes. I asked Mr. Crisp who it was reserved for, and he said, “The past,” and gave me a peppermint.\n@dot: I dust it.' }
          ]
        },
        tonight: {
          label: 'How many went home', nouns: 'tonight, house, audience, crowd, people, count, peas, jug, how many',
          rules: [
            { if: 'ch=0', say: '@dot: Thin. I sold ninety programs in one night in May. I’ve sold twenty-two.' },
            { do: 'clue:dot_count', say: '@dot: I count them out. Mr. Crisp doesn’t trust the rack. I’ve got a pocket full of dried peas, and for every one that goes out of the door I drop a pea in the jug.\nShe shakes the jug.\n@dot: Four hundred and eleven. I’ve done them twice. They went out ever so quiet. They usually come out talking, and tonight they came out like church.' }
          ]
        },
        flipbooks: {
          label: 'The flip-books', nouns: 'flip book, flipbook, books, souvenir, photographs, pictures',
          say: '@dot: A man came to Thursday’s matinee with a camera on legs, and sat in the front row, and took the whole of the Cabinet, and had it made into little books. A penny. Mr. Crisp gets a farthing on each and the man gets the rest, which Mr. Crisp says is the story of his life.\n@dot: Mr. Zephyrin was ever so good about it. He stood where he was told, which the Dollies never do.'
        },
        lost: {
          label: 'The lost property', nouns: 'lost property, lost, box, gloves, umbrellas, pin',
          say: '@dot: It’s mine, the box. Nobody else wants it. You’d be amazed. Teeth, twice. Nine single gloves, and not one pair, because people lose one. They never lose two. It’s very sad, when you think about it.\n@dot: There’s a hat pin with a bend in it, and a little brass wheel I found in May. I’ve asked everybody on this side. It’s not off the bar and it’s not off the chandelier.'
        },
        company: {
          label: 'The company', nouns: 'company, performers, turns, dollies, acrobats, who',
          say: '@dot: Miss Marguerite is nice and she’s frightened of something. Mr. Cole doesn’t talk, he nods. Miss Stagg knows everything, and if you’ve lost a button she’s got one. Mr. Bellweather talks to anyone who’ll stand still, which is me. Mr. Plum has a cat and the cat is the second most important person here.'
        },
        crisp: {
          label: 'Mr. Crisp', nouns: 'crisp, manager, barnaby, owner, boss',
          rules: [
            { if: 'clue:sawdust', say: '@dot: He took the sand out of the buckets himself, Monday, with a scoop, and put sawdust in, and told me the sand was being sieved. Sieved! I’m fourteen, I’m not soft.' },
            { say: '@dot: He’s all right. He cried at the Dollies’ benefit. He owes everybody and he still pays me every Friday before he pays himself, and I know that because I put the envelopes out.' }
          ]
        },
        herself: {
          label: 'Dot herself', nouns: 'dot, yourself, you, herself, home, school',
          say: '@dot: Two years in June. My mother does the washing for three houses in Pump Court and she says the theater is no life, and she’s right, and I’m stopping anyway.\n@dot: I’d like to be the one who calls the cues. You see everything from that corner and nobody looks at you.'
        },
        marvells: {
          label: 'The two of us', nouns: 'us, you two, marvells, act, double act, before', if: 'ch>=2',
          say: '@dot: Mr. Bellweather says you two were on the halls. He says you were a double act and that you were good, and then he said a word I’m not going to repeat and went off to the bar.\n@dot: Were you? Both of you? Together?'
        }
      },
      shows: {
        flipbook: { say: '@dot: A penny, that is. Oh. You’ve got one. Look at the bit where he’s got his arms out. You can see his ring, it makes a lump in the glove. He says it was his mother’s, which I don’t believe.' },
        props_hat: { say: '@dot: That’s basket forty-one, that is. I’ve had that on my own head doing the Dollies’ finale when one of them was poorly. That is not his hat.' },
        own_hat: { say: '@dot: That’s his. That’s the one he takes off to me.\nShe holds it for a while, and then does not know what to do with it, and puts it down very carefully on her tray, on top of the oranges.' },
        '*': { say: '@dot: I don’t know what that is, and I’ve had my hands on most things in this building.' }
      },
      gives: { '*': { say: '@dot: You hang on to it. I’ve got the lost property, I don’t need more things to look after.' } },
      shrug: '@dot: Couldn’t say. Ask Miss Stagg, she knows everything, or Mr. Plum, he knows the rest.',
      bye: { say: '@dot: Right you are.' }
    },

    cosmo: {
      name: 'Cosmo Bellweather', title: 'The Great Bellweather', art: 'cosmo', suspect: true, nouns: 'cosmo, bellweather, great bellweather, magician, rival, conjurer, cosmo bellweather, mr bellweather',
      look: 'A heavy, handsome man of forty-four in a dinner jacket going shiny at the elbows, oiled black hair with gray at the temples, a waxed mustache, and whitewash on one sleeve.',
      desc: 'A big handsome ruin of a man in a dinner jacket going shiny at the elbows, with his hair oiled flat and gray coming in at the temples like a tide. He talks with his hands, and his hands are beautiful, and he knows it. There is a dusting of white along one sleeve that he has not noticed.',
      loc: [HOME, AFTER, { if: 'ch>=4', room: 'stalls' }, { if: 'ch=0' }, { room: 'circle' }],
      greet: [
        { if: 'act_done', say: '@cosmo: I have sat through that box some two hundred times, dear heart, and I have only now seen it done.' },
        { if: 'ch>=5', say: '@cosmo: I have waited five years to see the inside of that box, dear heart, and they have put me in a hole in the floor with my back to it, behind a piano. Go on. Do it properly.' },
        { if: 'caught:cosmo_circle met:cosmo', say: '@cosmo: Ask, then. You have the face of somebody who has read a book.' },
        { if: '!cosmo_met isB', do: 'set:cosmo_met', say: '@cosmo: And this is the other one. I have been looking forward to you.\nHe shakes your hand as if he were counting the fingers.\n@cosmo: Cosmo Bellweather. Cards, doves and a borrowed watch. You built it, didn’t you? No, don’t tell me. I should only have to go home and lie down.' },
        { if: '!cosmo_met', do: 'set:cosmo_met', say: 'He is in the front row of the circle with his feet on the rail, which he would not dare do if the house were in.\n@cosmo: The new front of house. Sit down, dear heart, you’re blocking my view of three tons of iron.\n@cosmo: Cosmo Bellweather. Cards, doves and a borrowed watch. Fourth on the bill, and fourth on the bill in this house since 1906, which is a record of sorts.' },
        { say: '@cosmo: Well, go on.' }
      ],
      topics: {
        tonight: {
          label: 'Where you watched from', nouns: 'tonight, circle, watched, where were you, act, alibi',
          rules: [
            { if: 'caught:cosmo_circle|clue:door_book', do: 'set:cosmo_truth clue:cosmo_truth', say: '@cosmo: …All right. Put your little book away.\n@cosmo: At twenty past nine I gave Plum a shilling, and went in by the stage door, and stood in the scene dock for fourteen minutes looking at that box through a gap in a painted street, with my hands behind my back, like a man in a museum. I did not touch it. I have never touched it.\n@cosmo: Then I came round to the front again and had a port, and a very public argument with the barman, which I now see was the luckiest twenty minutes of my career.' },
            { lie: 'cosmo_circle', tell: 'He is a professional, and his face does nothing at all. But as he says it he brushes his left sleeve, twice, without looking at it. There is whitewash on it. There is no whitewash anywhere in the circle.', say: '@cosmo: Here. Front row of the circle, feet on the rail, from the interval until the lime went round. I watch him every night, dear heart. It is the only way to learn anything in this profession and the only way to keep my temper is to watch it coming.' }
          ]
        },
        cabinet: {
          label: 'The Cabinet', nouns: 'cabinet, box, illusion, trick, vanishing act',
          rules: [
            { if: 'solved:cabinet', say: '@cosmo: Mirrors. Of course it is mirrors, it was always going to be mirrors, every box since 1865 has been mirrors. What I could not see from the circle was how he got out of the back of a mirror, and the answer is that he didn’t: the floor got out from under him.\n@cosmo: Nine nights I watched that floor. Nine.' },
            { do: 'clue:cosmo_study', say: '@cosmo: It is the best box in England and he does not deserve it. He has no hands, you understand. None. He could not palm a florin to save his mother. He has a box, and a girl, and a theater, and he has six minutes of music, and with those he has had top of this bill for five years while I do cards.\n@cosmo: And I cannot see it. That is the thing. I have sat in this circle nine nights with a pencil, and I cannot see it.' }
          ]
        },
        method: {
          label: 'How it might be done', nouns: 'method, how, secret, trapdoor, mirrors, trap',
          rules: [
            { if: 'clue:dove_case', say: '@cosmo: You have been in my hamper.\nHe is quiet for a moment. Then, which you do not expect, he laughs.\n@cosmo: Good. Good! That is the first professional thing anybody in this house has done all year.\n@cosmo: Keep the book. I have it by heart and it has done me no good at all.' },
            { say: '@cosmo: Not the floor. Everybody says the floor and everybody is a fool. I have watched the floor from above for nine nights, and the boards do not move, the cloth does not lift, there is no dust and no draft.\n@cosmo: Which leaves the walls, and the walls are glass, and glass only lies to one eye at a time. Work that out and you will know more than I do.' }
          ]
        },
        zephyrin: {
          label: 'Zephyrin', nouns: 'zephyrin, gladwell, norbert, him, magician, man',
          rules: [
            { if: 'clue:body', say: '@cosmo: I have wished that man off this bill in language I would not use in front of a horse, and now somebody has done it, and I find I am sitting up here feeling as if I had asked for it out loud in a church.\n@cosmo: He was not a magician. He was a man who owned a magician’s evening. There is a difference and it will be on my stone.' },
            { say: '@cosmo: Norbert Gladwell, of Peckham, who in 1899 was a baritone. I knew him when he was a baritone. He had a voice like a wardrobe falling downstairs and he has been teaching himself to be mysterious ever since, and the awful thing, dear heart, the truly awful thing, is that he has learned it.' }
          ]
        },
        marguerite: {
          label: 'Marguerite', nouns: 'marguerite, girl, assistant, miss marguerite',
          rules: [
            { if: 'clue:marguerite_fear', do: 'clue:cosmo_promise', say: '@cosmo: She came up to the circle on Friday with her hands like this and asked me whether a girl could get out of an engagement, and I said not in this profession, dear, and she said she would do anything, and I said, God forgive me, that we all would.\n@cosmo: She is twenty-two. She does not want to go in that tank and he was going to put her in it because the word SENSATIONAL fits better on a bill than her name does.' },
            { say: '@cosmo: Three years with him and she still says please and thank you to the stage hands, which in this business is practically a disability. She opens those doors better than anybody has ever opened a pair of doors. It is not nothing, opening doors.' }
          ]
        },
        billing: {
          label: 'Fourth on the bill', nouns: 'billing, bill, fourth, top of the bill, order, agent',
          say: '@cosmo: Fourth. Cards, doves and a borrowed watch, between six dancing girls and the interval. In 1904 I topped the Alexandra two weeks running and had a photograph in the Era.\n@cosmo: I have asked Crisp for the second half every quarter day for six years. He says the public want the box. The public want the box because the box is at the end, and the box is at the end because the public want it, and that is how a career goes round and round until it stops.'
        },
        doves: {
          label: 'The doves', nouns: 'doves, birds, hamper, dove bags',
          say: '@cosmo: Four. Esmeralda, Octavia, and two I have never bothered to name because they are understudies. They live better than I do, they travel better than I do, and one of them bites.\n@cosmo: They are in the dock, and before you ask: a dove cannot be taught to keep a secret, which is the only thing wrong with them.'
        },
        shilling: {
          label: 'The bent shilling', nouns: 'shilling, bent shilling, bar, barman, port, argument', if: 'clue:shilling',
          do: 'clue:cosmo_bar',
          say: '@cosmo: Your barman is a scholar and a gentleman and he can keep the shilling. It came back to me in my change at the Hare on Thursday and I have been passing it to people ever since, as one does.\n@cosmo: We argued from twenty-five to ten until five to, in front of eight people, two of whom I believe were from the Era, which is the worst luck I have ever had and the best alibi any conjurer in London is going to have this year.'
        },
        y1906: {
          label: '1906', nouns: '1906, aquarium, tank, lily, drowned, accident', if: 'clue:lily_bill',
          do: 'clue:cosmo_1906',
          say: '@cosmo: I was on that bill. Fourth. I was in the prompt corner with my doves in a bag, because we were all watching. One always watched the tank.\n@cosmo: She was under longer than she had ever been under before, and he stood there with his arms out, waiting for the house to get louder. And it did get louder. That is what one cannot forgive an audience for, and one is not supposed to say so.\n@cosmo: I have never told that to anybody. If you repeat it I shall deny it, and do it charmingly.'
        },
        us: {
          label: 'The two of us', nouns: 'us, you two, marvells, double act, before, halls', if: 'ch>=2',
          do: 'clue:marvells_known',
          say: '@cosmo: Oh, I know what you were. The Marvells. Two Hands, One Mind, in gold on a tin trunk, and a box with a mirror in it. And then nothing, in the middle of a season, which in this profession is a sound like a door.\n@cosmo: And now one of you is counting Crisp’s pennies and the other one is holding Harriet Stagg’s cue sheet, in the same building, on the same night, and neither of you has said the other’s name once. I notice things. It is the only talent I have left.'
        }
      },
      shows: {
        cabinet_sketch: { say: '@cosmo: Yes. All right. Yes. Nine nights, and three hundred measurements, and a question mark the size of my career.' },
        white_glove: { say: '@cosmo: Six and a half. His hands are nines. I have shaken that hand and been glad to get mine back.' },
        flipbook: { say: '@cosmo: A penny. A penny! Forty-eight photographs of the only thing in London I want to see, for a penny, and I have been paying ninepence a night for the circle.\nHe laughs until he has to hold on to something.' },
        weight7: { say: '@cosmo: That is out of Cole’s box. I have watched him count those weights the way a priest counts something.' },
        '*': { say: '@cosmo: Show it to Cole, dear heart. If it is made of anything, he made it.' }
      },
      gives: { '*': { say: '@cosmo: I take nothing from front of house but applause, and I have not had any of that since the acrobats.' } },
      shrug: '@cosmo: I am a conjurer, dear heart, not an oracle.',
      bye: { say: '@cosmo: Go on, then. Go and be clever at somebody else.' }
    },

    barnaby: {
      name: 'Barnaby Crisp', title: 'the manager', art: 'barnaby', suspect: true, nouns: 'barnaby, crisp, mr crisp, manager, owner, governor, barnaby crisp',
      look: 'A broad, heavy man of fifty-seven in a loud checked vest with a watch chain across it, side whiskers, a bald crown, and a face that has been smiling at strangers for twenty-two years.',
      desc: 'A big man gone soft, in a checked vest loud enough to be heard in the gallery, with side whiskers, a bald crown and a watch chain with a safe key on it. He smiles at people in a doorway for a living, and tonight the smile keeps coming up out of habit and then going away again, which is worse than no smile at all.',
      loc: [HOME, AFTER, { if: 'ch>=5 held:own_card', room: 'stalls' }, { if: 'ch>=4', room: 'foyer' }, { if: 'ch=0', room: 'box_office' }, { room: 'office' }],
      greet: [
        { if: 'ch=0', say: '@barnaby: Four hundred and eleven. Don’t tell the band.' },
        { if: 'act_done', say: '@barnaby: So that is it. That is what I have been selling.' },
        { if: 'ch>=5', say: '@barnaby: They have given me a door to open. I am to do it when Plum does his.\n@barnaby: I have never seen it, you know. Five years I have been selling that box, and I was always in the other one, counting.' },
        { if: '!barnaby_met ch=4', do: 'set:barnaby_met set:met_crisp', say: '@barnaby: I hired the pair of you on Tuesday because this house is sinking, and I wanted two people in it who owed nobody anything. I did not expect to be glad of it by Saturday.' },
        { if: '!barnaby_met', do: 'set:barnaby_met set:met_crisp', say: 'He has the night’s returns in front of him, and has not looked at them for some time.\n@barnaby: I hired the pair of you on Tuesday because this house is sinking, and I wanted two people in it who owed nobody anything. I did not expect to be glad of it by Saturday.\n@barnaby: Nobody goes out. Nobody comes in. The police have been sent for, and in Candlewick Street on a Saturday they come when they have finished with the drunks. Until then, count something. Count the house. It steadies a person.' },
        { if: 'ch=4', say: '@barnaby: That is the sergeant. He has asked me how many ways there are out of this building, and I have had to tell him two, and that I locked them both.' },
        { if: 'crisp_opens', say: '@barnaby: Shut the door. Please.' },
        { say: '@barnaby: Yes. What?' }
      ],
      topics: {
        money: {
          label: 'The Marigold’s books', nouns: 'money, books, takings, accounts, rent, bills, business',
          rules: [
            { if: 'clue:scrap_receipt|clue:sawdust', do: 'set:crisp_truth clue:crisp_truth', say: '@barnaby: …Yes. All right. Yes.\n@barnaby: The sand out of the buckets, the brass off the stairs, the spare gas table, and four pounds eleven shillings off a man in Pump Court. I have sold the inside of my own theater by the pound, and on Monday I shall sell the rails off the gallery stairs, and the Syndicate have offered me twelve hundred for the site and a clear conscience.\n@barnaby: He was the only thing in it anybody paid to see. Do you understand what has happened to me tonight? A man is dead and I have spent two hours of it working out what I am worth without him, and the answer is nothing, and I am ashamed of the arithmetic and I did it anyway.' },
            { lie: 'barnaby_books', tell: 'He shuts the ledger as he says it, with both hands, flat, as you would shut a box with something alive in it.', say: '@barnaby: Nicely. We do very nicely. Saturdays carry the week and the gallery carries the Saturdays. There is not a variety house between here and the river doing better.' }
          ]
        },
        zephyrin: {
          label: 'Zephyrin', nouns: 'zephyrin, gladwell, norbert, top of the bill, star',
          rules: [
            { if: 'clue:body', say: '@barnaby: Eight years he has filled the end of my bill, and I never once liked him, and I would have signed him for eight more tonight, with my hand shaking.\n@barnaby: He asked for the second half of the week off in October. I said no. If I had said yes he would be in Margate, and I would not be sitting here.' },
            { say: '@barnaby: Top of the bill and knows it. Fifteen pounds a week and the dressing room with the kettle, and worth every penny, and I have had to go without a hat for three years to pay it.\n@barnaby: He is not a nice man. You will hear that from everybody and you may as well hear it from me first, since I am the one who pays him.' }
          ]
        },
        tonight: {
          label: 'What you did tonight', nouns: 'tonight, where were you, returns, alibi, box office, nine', if: 'ch>=1',
          rules: [
            { if: 'clue:returns', do: 'clue:crisp_night', say: '@barnaby: In the box office, with the returns, as I am every night at the same minute, because the band is paid out of what is in that drawer, and the band has a secretary now.\n@barnaby: The clock stamps the page. You have seen the page. I am not a clever man, and tonight for the first time in my life I am glad of it. A clever man would have gone for a walk.' },
            { do: 'clue:crisp_night', say: '@barnaby: Front of house in the interval, shaking hands. Then the box office from five past nine, adding up. I came out when the house started making the noise.\n@barnaby: You know the noise. Four hundred people realizing something, at slightly different speeds.' }
          ]
        },
        sand: {
          label: 'The fire buckets', nouns: 'sand, sawdust, buckets, fire, scrap, brass', if: 'clue:sawdust',
          rules: [
            { if: 'crisp_truth', say: '@barnaby: I know what it is. It is sawdust in a fire bucket in a gas-lit theater with four hundred people in it. You may put that in front of the sergeant yourself; I shall not argue with a word of it.' },
            { say: '@barnaby: Being sieved. The sand is being sieved. There is a man in Pump Court who sieves it.\nHe says it to the window, and the window does not believe him either.' }
          ]
        },
        y1906: {
          label: '1906', nouns: '1906, aquarium, tank, lily, inquest, accident, drowned', if: 'clue:lily_bill',
          rules: [
            { if: 'clue:inquest', say: '@barnaby: You have read it. “No blame attached to anyone.” Five words, and twelve men took four minutes over them, and we were open again on the Monday with a double bill and a clown.\n@barnaby: Cole was not called. The man who built it was not called. I did not ask why at the time and I have not asked why since, and there is your character of me, complete.' },
            { if: 'crisp_opens', say: '@barnaby: It is all in the folder. Take it out of my sight.' },
            { do: 'clue:crisp_1906', say: '@barnaby: We do not discuss 1906 in this house.\nHe says it gently, which is worse.\n@barnaby: There was an inquest, there was a verdict, there was a Monday, and on the Monday we opened, because a theater that shuts does not open again. That is all.' }
          ]
        },
        insurance: {
          label: 'The insurance', nouns: 'insurance, policy, apparatus, money, claim', if: 'clue:bills|crisp_truth',
          say: '@barnaby: On the apparatus, not the man. Two hundred pounds on the Cabinet against fire and carriage, with the Phoenix, and if you are about to ask me whether I am better off tonight, the answer is that I am ruined tonight and I was ruined on Thursday, and the difference is that on Thursday I had a reason to get up.'
        },
        keys: {
          label: 'The locked doors', nouns: 'keys, doors, locked, front doors, nobody out, chain', if: 'ch>=1',
          say: '@barnaby: Front doors chained, and Plum has the stage door, and that is the lot. There is no pass door, and there never was: in 1890 a pass door cost nineteen pounds, and the Marigold had seventeen. There is an air passage under the stalls, and that has an iron shutter in it, on the same chain.\n@barnaby: So the two halves of my theater cannot shake hands, and all that goes between them tonight is the drapers’ old money tube and a brass whistle. If that is not a judgment, I do not know what is.'
        },
        company: {
          label: 'Your company', nouns: 'company, staff, people, stagg, cole, plum, who',
          say: '@barnaby: Harriet Stagg runs this building and I sign the letters. Cole keeps the machinery and would rather have no people in it at all. Plum has been on that door since before I bought the lease and will be on it after I lose it. Dot is fourteen and is worth more than the gallery rails.\n@barnaby: And Bellweather has wanted the second half since 1906 and has told me so every quarter day, and will tell me again before you leave this room.'
        },
        seat: {
          label: 'Seat A13', nouns: 'a13, seat, keep, reserved, patron, vanishing patron',
          rules: [
            { if: 'clue:seam|clue:crank', do: 'clue:a13_known', say: '@barnaby: …It goes up and down.\n@barnaby: It was Cole’s. 1905. The Vanishing Patron. You sat a man in it, and the band played, and down he went through the floor with his program in his hand, and up he came again. Stagg turned the crank, underneath. She never once stopped it crooked. It was very well liked, until a wool merchant from Leeds sat in it by mistake in the middle of an overture.\n@barnaby: I had it put out of use. I told nobody why. I wrote KEEP on the plan, and I have been writing KEEP on the plan ever since, and I never once thought of it tonight until you asked me.' },
            { say: '@barnaby: Nobody sits in A13. It is not safe.\nYou wait.\n@barnaby: It is the spring.' }
          ]
        },
        us: {
          label: 'Why you hired us', nouns: 'us, hired, why, job, tuesday, letters', if: 'met_crisp',
          do: 'clue:why_hired',
          say: '@barnaby: Two letters came in the same post on the Tuesday. One wanted front of house and could count. One wanted the prompt corner and had built scenery. Both of them had been out of the halls five years and neither of them asked what the wages were, which told me they wanted the building and not the money.\n@barnaby: I did not know that you were an act.\nHe takes the two letters out of his vest, and turns them over, side by side.\n@barnaby: I do now. You each wrote to me on the back of an old handbill, to save paper, and it is the same handbill.'
        }
      },
      shows: {
        receipt: [{ if: 'crisp_opens', say: '@barnaby: Yes. It is mine. Put it down.' },
          { if: 'ch>=4', do: 'set:crisp_opens set:crisp_truth clue:crisp_truth', say: 'He looks at the pink paper for a long moment, and then at the sergeant’s back. Then he takes a small key off his watch chain, and puts it in your hand.\n@barnaby: The green safe. You will want to know what else I have sold. Nothing. There is nothing else. Look for yourself. And you may as well have the folder. It has 1906 on it, and I have been keeping it in there as if it might get out.\n@barnaby: I shall tell him about the sand myself. I put the sawdust in with my own hands, and nobody else in this house knew.' },
          { do: 'set:crisp_opens set:crisp_truth clue:crisp_truth', say: 'He looks at the pink paper for a long moment, and then at you. Then he gets up, moves his chair, takes the key off his chain, and opens the safe.\n@barnaby: You will want to know what else I have sold. Nothing. There is nothing else. Look for yourself. And you may as well have the folder. It has 1906 on it, and I have been keeping it in there as if it might get out.\n@barnaby: When you tell the sergeant about the sand, tell him that I put the sawdust in with my own hands, and that nobody else in this house knew. It is the only thing I am going to ask anybody for tonight.' }],
        monday_proof: { say: '@barnaby: Monday’s bill. SENSATIONAL. He wrote that word himself, on my paper, with my pen.\nHe reads the margin.\n@barnaby: Whose hand is that? That “No”?' },
        props_hat: { say: '@barnaby: Forty-one. That is out of the corner basket. What is it doing over his… Oh. Oh, dear God.' },
        cards6: { say: '@barnaby: My sweepstake. Second Saturday of the month, the whole company on the plate, and whoever has put on most since last time buys the fish. It was going to be me. It is always me.' },
        '*': { say: '@barnaby: I am a manager. If it is not money or a license I am no use to you at all.' }
      },
      gives: { '*': { say: '@barnaby: Keep it. I have enough things.' } },
      shrug: '@barnaby: I could not tell you. Ask Harriet; she will know, she always knows.',
      bye: { say: '@barnaby: Yes. Yes, go on.' }
    },

    brill: {
      name: 'Sergeant Brill', title: 'sergeant of police', art: 'brill', nouns: 'brill, sergeant, sergeant brill, policeman, police, officer',
      look: 'A compact, weathered sergeant of police of about forty-five in a wet caped greatcoat, helmet under his arm, short gray hair, a notebook held in a hand that has been rained on.',
      desc: 'A short, square sergeant of about forty-five with his cape still dripping and his helmet under his arm, gray hair cut to the bone, and the particular calm of a man who has been to a great many bad nights and has discovered that hurrying never once helped.',
      loc: [HOME, ON_STAGE, { if: 'ch=4', room: 'foyer' }],
      greet: [
        { if: 'ch>=5 !act_done', say: '@brill: I have got the doctor coming at four and a photographer at six and my inspector at eight, and between now and four I have got two people who have been in this building all night and seem to have used the time. Go on, then. Show me.' },
        { if: 'act_done', say: '@brill: I have it all down. There is a line at the bottom of the page with nothing on it. I should like somebody to give me a name to put there, and I should like it to be the right one.' },
        { if: '!brill_met', do: 'set:brill_met clue:person:brill', say: 'He comes in out of Candlewick Street with the rain on him, and stands dripping on the tiles, and looks at the ceiling, and the stairs, and the locked box office, and last of all at you.\n@brill: Sergeant Brill, D Division. I was sent for at ten, and it is half past one, and I am sorry for it. There was a fire in a warehouse, and a fire wins.\n@brill: Now. Nobody has left and nobody has come in, and there is a man in the front row of your stalls. My two lads will carry him out to the ambulance, and they’ll be civil about it. Nobody is to say the word murder out loud until a doctor has, and that includes me. What have you been doing all night? I’ll write it down.' },
        { say: '@brill: Yes?' }
      ],
      topics: {
        body: {
          label: 'The man in A13', nouns: 'body, man, a13, dead, gladwell, doctor',
          rules: [
            { if: 'clue:crank clue:brill_body', say: '@brill: So that is why he was sitting up so straight. Wound up through the floor, like a weight in a clock.\n@brill: I have had them under floors, and behind walls, and once in a piano. I never had one sent up to me before.' },
            { do: 'clue:brill_body', say: '@brill: Cold, and stiffening in the jaw. I have seen a good few. He has been dead nearer four hours and a half than four, and that makes it about nine.\n@brill: When did you say this act of his went up?\nYou tell him. Twenty-four minutes to ten.\n@brill: Did it.\nHe writes that down, and underlines it.\n@brill: One blow, behind the ear, with something that had a corner on it. And he never sat himself down. A man who falls puts a hand out, and his were on the arms of that seat as neat as a photograph.' }
          ]
        },
        method: {
          label: 'How the trick works', nouns: 'method, trick, cabinet, mirrors, how, illusion',
          rules: [
            { if: 'clue:method', say: '@brill: Mirrors, and a lift, and a tunnel under my feet.\nHe writes it down, in a hand like a bank clerk’s.\n@brill: I have been in this division nineteen years and I did not know there was a tunnel under the stalls of the Marigold, and I am not sure I forgive anybody for it.' },
            { say: '@brill: I do not care how the trick works and I shall have to care, shan’t I. Go on, then: what does the box do?' }
          ]
        },
        y1906: {
          label: '1906', nouns: '1906, inquest, lily, aquarium, old case, coroner', if: 'clue:inquest',
          rules: [
            { if: 'solved:theory_tank', say: '@brill: Four pounds on the drawing, and eight pounds on the night. That is not bad luck. Somebody did that, and wrote a note about it, and signed the note.\n@brill: He is past being charged with it. But it can still be said out loud in front of a coroner, and you would be surprised what that is worth to people.' },
            { say: '@brill: An inquest is a finding, not a fact. If you put that folder in my hand with a reason attached to it, I am obliged to take it to my inspector, and my inspector is obliged to take it to the coroner, and the coroner is obliged to be extremely annoyed.\n@brill: Which is not a reason not to do it. I am only telling you what it costs.' }
          ]
        },
        arrest: {
          label: 'What happens to them', nouns: 'arrest, charge, hang, prison, trial, what happens',
          say: '@brill: That is not mine either. I take a name and a statement to the station and after that it is lawyers and doctors and twelve men off the Candlewick Street electoral roll.\n@brill: I will tell you this for nothing, because people always want to know and never want to ask. A jury can find the fact and still ask for mercy, and judges mind that more than they let on.'
        },
        statement: {
          label: 'Making a statement', nouns: 'statement, tell, evidence, notebook, write',
          rules: [
            { if: 'act_done', say: '@brill: You have just made most of it, on that stage. I only want the last line. Who, and how, and why.\n@brill: Take your time over it. I would sooner wait ten minutes than write it twice.' },
            { say: '@brill: In your own words, and in order, and I will read it back to you and you will sign it, and then it is a thing in the world and cannot be taken back.\n@brill: So do not give me a name until you have the reason to go under it. I have had three men in this division hanged on a Tuesday and sorry for on a Thursday.' }
          ]
        },
        theater: {
          label: 'A theater at three in the morning', nouns: 'theater, building, marigold, night, rain, job',
          rules: [
            { if: 'act_done', say: '@brill: My wife is the one for theaters. I generally go to sleep.\n@brill: I shall have a job telling her that the best thing I ever saw on a stage was done at three in the morning, to an empty house, for the police.' },
            { say: '@brill: I have been in this building twice before: once for a fire in 1903 and once for a woman who fell down the gallery stairs and would not say who pushed her.\n@brill: It is a strange thing, a theater with the lights up. All those seats looking at nothing. I would not sleep in here for a sovereign.' }
          ]
        },
        us: {
          label: 'The two of us', nouns: 'us, you two, suspects, trust, why should i', if: 'ch>=4',
          say: '@brill: You were both in the building and both new to it, which is the best and the worst thing you could be. The worst, because strangers are what a jury likes. The best, because neither of you has been in this company long enough to want anybody in it dead.\n@brill: And you have spent three hours doing my work for me, in two halves, down a brass pipe. I have not often seen it done as well by people who were paid for it.'
        },
        wait: {
          label: 'What kept him', nouns: 'late, three hours, waiting, warehouse, fire, came',
          say: '@brill: A warehouse full of tallow, down by the river. Tallow goes up like a birthday. Two of my men are still there. I would have come at eleven if your Mr. Crisp had sent a boy with the word murder; he sent a boy with the word “difficulty.”\n@brill: Managers always say difficulty. I have been sent for over a “difficulty” and found three men with a safe on a handcart.'
        }
      },
      shows: {
        weight7: { say: '@brill: Do not hold it like that.\nHe takes it from you in a handkerchief, and looks at the corner of it for a long time.\n@brill: Hair. Well.' },
        white_glove: { say: '@brill: A glove with a mend in it. I have hanged a man on a mend in a glove, and I did not sleep well, and he did it.' },
        cylinder: { say: '@brill: A record of a voice.\nHe turns it over, twice.\n@brill: I shall have to find a magistrate who knows what a phonograph is, and there are two in London.' },
        '*': { say: '@brill: Put it with the rest and tell me about it in order.' }
      },
      gives: { '*': { say: '@brill: I take nothing off anybody at a scene until it is written down.' } },
      shrug: '@brill: I could not say, and I would rather not guess in front of witnesses.',
      bye: { say: '@brill: Right you are. I shall be here; the rain has seen to that.' }
    }
  };

  // ---------------------------------------------------------- backstage
  S.npcs.harriet = {
    name: 'Harriet Stagg', title: 'the stage manager', art: 'harriet', suspect: true, nouns: 'harriet, stagg, miss stagg, stage manager, manager, prompt, harriet stagg',
    look: 'A spare, upright woman of thirty-four in a dark skirt and a man’s gray cardigan with the sleeves pushed up, brown hair pinned flat, a pencil behind her ear and a watch pinned to her front.',
    desc: [
      { if: 'act_done', say: 'She is standing in the middle of the stage with the light on her, which she has never let happen before. She has taken the pencil out from behind her ear, and she does not seem to know where to put it.' },
      { say: 'Thirty-four, spare and upright, in a dark skirt and a man’s cardigan with the sleeves pushed back. Her brown hair is pinned flat, with a pencil behind one ear, and there is a watch pinned to her front upside down, so that she can read it without lifting a hand.\n\nWhen you speak she looks at you, and goes on looking until you have finished. Almost nobody does.' }
    ],
    loc: [HOME, { if: 'ch=0' }, { if: 'ch>=4', room: 'stage' }, { room: 'prompt' }],
    greet: [
      { if: 'confessed', say: '@harriet: I am still here. I have stood in that corner for six years. I am not going to run down Candlewick Street in the rain.' },
      { if: 'act_done', say: '@harriet: You did it very well, the two of you. I could not see the join.' },
      { if: 'ch>=5', say: '@harriet: You will want the lime up before the band. And the doors on two, and somebody on that brake who has done it before.\nShe looks at one of you, and then at the other.\n@harriet: I could call it for you.' },
      { if: 'ch=4 !harriet_met isA', do: 'set:harriet_met', say: 'She is smaller than her voice. You have had that voice in your ear all night, down forty feet of brass pipe, telling you where things were, and it was always right.\n@harriet: So you are front of house. I am Harriet Stagg. You have mud on your hem, and I have a brush, if you want it.' },
      { if: 'ch=4', say: '@harriet: There. It is up. I have put a kettle on for the sergeant. They are always better with something in their hands.' },
      { if: 'clue:body harriet_met', say: '@harriet: In the front row. All through the act.\nShe has shut the prompt book, and has both hands flat on the cover.\n@harriet: Tell me what you need, and I will get it for you. There is nothing in this building that I cannot find.' },
      { if: '!harriet_met', do: 'set:harriet_met', say: 'She has a lamp in one hand and the gas key in the other, and she has not sat down.\n@harriet: You did very nicely tonight. I never once had to look at you.\n@harriet: Now. The iron has stuck, and I want it up. Mr. Cole is in the flies with the cover off the winch, and he is short of a wheel, a little brass one with twelve teeth. It has been missing since May. I have told Mr. Crisp twice.\n@harriet: I am Harriet Stagg. If you want a key, or a ladder, or a lamp, or a name, come to me. If I have not got it, I shall know who has.' },
      { say: '@harriet: Yes. Tell me.' }
    ],
    topics: {
      sleeper: {
        label: 'The man in the front row', nouns: 'man, sleeper, asleep, shoes, front row, drunk', if: 'ch=1 clue:sleeper',
        say: '@harriet: There is one every Saturday. Let him sleep.\nShe looks at her watch, and turns the lamp down a little to save the oil.\n@harriet: As soon as the iron is up, I shall go down and see to him myself.'
      },
      cues: {
        label: 'Calling the cues', nouns: 'cues, calling, cue, prompt corner, board, tonight, where were you, alibi, act', if: 'ch>=1',
        rules: [
          { if: 'solved:cylinder', do: 'set:harriet_cornered clue:harriet_cornered', say: 'You tell her what is on the cylinder. She does not ask you to play it.\n@harriet: I made that for you. On Wednesday, in the dinner hour, so that you could learn the run. And on Thursday they cut cue three, and it was no use to you, and I put it by.\n“It has been played since,” you say. “It was still on the machine.”\nShe takes the pencil from behind her ear, looks at the point of it, and puts it back.\n@harriet: You notice things. I said so to Mr. Crisp. I said, that one notices things.' },
          { lie: 'harriet_prompt', tell: 'She gives it to you off by heart, in order, without looking at the book. One, two, four, five, six, seven. There is no three. They cut three on Thursday, and she of all people would know.\n\nBut you put up a third switch tonight, because a voice behind that flat told you to.', say: '@harriet: I was here. Where else would I be? In this corner, from the top of the act to the lights up, calling it.\n@harriet: One, lime and band. Two, doors open. Four, doors to. Five, doors open. Six, lime to the back of the house. Seven, band out, lights up. That is all there is to it.\n@harriet: You were on the other side of the flat. You heard me.' }
        ]
      },
      iron: {
        label: 'Getting the iron up', nouns: 'iron, curtain, safety curtain, winch, wheel, jam, stuck', if: 'ch>=1 !iron_up',
        rules: [
          { if: 'solved:winch', say: '@harriet: Then it only wants winding. You on the winch, and your friend out in the house with a bar under the edge, to start it off whatever it is sitting on.\n@harriet: I would do it myself, if I could be in two places.' },
          { say: '@harriet: It has never stuck before. It comes down at half past ten by law, every night, so that the house can see it work, and it goes up again in the morning. It is standing on something. I cannot see what, because the light is on the wrong side.\n@harriet: Twelve teeth. Try the lost property box, front of house. That child keeps everything.' }
        ]
      },
      counterweight: {
        label: 'The counterweight', nouns: 'counterweight, weights, cage, bar, lift, setting, 182, 131', if: 'ch>=1',
        rules: [
          { if: 'solved:counterweight', do: 'clue:harriet_weight', say: '@harriet: Then somebody altered it after the half. Mr. Cole sets it, and he does not touch it again.\n@harriet: You will hear people say that the machine failed. It did not. That lift has never failed. If you are writing things down, write that down.' },
          { do: 'clue:harriet_cw', say: '@harriet: A hundred and eighty-two pounds, which is what he weighs. Mr. Cole sets it at the half. Too much, and the lift sticks. Too little, and it comes down like the coal.\n@harriet: It went down beautifully tonight.\nShe hears herself say it, and looks at her watch.\n@harriet: One can tell, from here.' }
        ]
      },
      zephyrin: {
        label: 'Zephyrin', nouns: 'zephyrin, gladwell, norbert, him, magician',
        rules: [
          { if: 'clue:lily_bill', say: '@harriet: He was the best turn I ever called. He was never late on a cue, and in eight years he never said thank you. You may write down both.' },
          { say: '@harriet: Top of the bill for eight years. He comes in a quarter of an hour late, he does not speak to anybody, and he is never a second out on a cue. Then he goes off through the front of the house with his arms up, and I do not see him again until the next night.\n@harriet: People will tell you that he is not a nice man. He is not paid to be.' }
        ]
      },
      cabinet: {
        label: 'The Cabinet', nouns: 'cabinet, box, trick, method, secret, how',
        rules: [
          { if: 'solved:cabinet', say: '@harriet: Mirrors, and the lift, and the passage, and round by the little door. I have called it for five years, and I never said a word of it out loud.\n@harriet: He made me swear, the first night. I swore. I do not go back on things.' },
          { do: 'clue:harriet_cabinet', say: '@harriet: It is his box, and it is his method, and I gave my word. I am sorry. You will think that is silly, tonight.\n@harriet: But I have not got it locked up. You may look at it as much as you like.' }
        ]
      },
      marguerite: {
        label: 'Marguerite', nouns: 'marguerite, girl, assistant, doors, maggie',
        rules: [
          { if: 'clue:monday_bill', do: 'att:harriet:+10', say: '@harriet: She cannot swim. She told him so in September.\nShe turns down one cuff, and then the other.\n@harriet: She has not said anything to me about Monday, and I have not said anything to her. We pass each other in that corner ten times a night, and we talk about hairpins.\n@harriet: She is not going in that tank. I do not mind who hears me say it.' },
          { say: '@harriet: Three years with us, and better than the act deserves. All she does is open two doors, and you would think that was nothing. You try opening a door slowly, in front of four hundred people, with the band going fast.\n@harriet: She does not eat. If you see her, make her eat something.' }
        ]
      },
      cole: {
        label: 'Mr. Cole', nouns: 'cole, ignatius, builder, machinist, workshop',
        say: '@harriet: If a thing moves in this building, he made it move. His weights live in slots cut to their shape. If you put one back in the wrong slot, he knows, and he knows who.\n@harriet: He is deaf on the left. Stand on his right and ask him about machinery, and he will tell you about everything else by accident.'
      },
      monday: {
        label: 'Next week’s bill', nouns: 'monday, bill, next week, proof, printer, aquarium, tank', if: 'clue:monday_bill',
        rules: [
          { if: 'harriet_cornered clue:harriet_monday', say: '@harriet: I wrote “No” in the margin, and I rubbed out what I had written under it. Then I corrected the spelling of SENSATIONAL, and I put it in the post, because that is the job.\n@harriet: I have thought about that a good deal tonight. I corrected the spelling.' },
          { do: 'clue:harriet_monday', say: 'She takes the proof and reads it right through, as if there might still be something in it to put right, and gives it back.\n@harriet: That is my “No.” It came on Thursday, and I posted it on Friday.\n@harriet: I told him, as well. On Friday, down there, with the crate between us. I said, she cannot swim. He said that it would keep her mind on her work.' }
        ]
      },
      sister: {
        label: 'Lily Stagg', nouns: 'lily, sister, stagg, lamont, 1906, aquarium, drowned', if: 'clue:lily_truth',
        rules: [
          { if: 'told_harriet', say: '@harriet: Thirty seconds more.\nShe says it over to herself, as you would a cue.\n@harriet: I should have liked to know that a good deal sooner.' },
          { if: 'solved:theory_tank clue:harriet_sister', do: 'set:told_harriet', say: 'You tell her what was on the hook in the crate, and what was written on the tag.\n@harriet: So it was not the catch.\nShe says it quite quietly, and not to you.\n@harriet: They told me that it was the catch. I sat in that court in a borrowed hat, and they said that it was nobody’s fault, and I said, “Thank you, sir.” And he had put weights on it. He wanted thirty seconds more.\n@harriet: I am obliged to you. I would rather know. I would always rather know.' },
          { do: 'clue:harriet_sister', say: 'The gas sings for a while.\n@harriet: My sister. Yes. Lamont was for the bill. Everybody here knows it, and nobody says it, and they mean it kindly.\n@harriet: She was nineteen. Easter Saturday, the second house. She went in at twenty to ten, and the lid did not come up. Mr. Cole broke the glass with a mallet. There was water all over that stage, and I mopped it up, because it was running down into the band.\n@harriet: And on the Monday we opened, with a clown.' }
        ]
      },
      staying: {
        label: 'Why you stayed', nouns: 'stayed, staying, six years, why, here, job, corner', if: 'clue:harriet_sister',
        say: '@harriet: Somebody has to know where everything is.\nIt is meant to be a joke. She waits for it to be one.\n@harriet: She got me my place here, you know. Not the other way about. She said, “Come for a season, Harry, and keep an eye on me.” So I came for a season.\n@harriet: If I had gone, who was there here to remember her? And who would there have been in that corner, if he ever wanted to do it again?'
      },
      help: {
        label: 'What she can get you', nouns: 'help, keys, ladder, lamp, anything, need, needle', if: 'ch>=1',
        rules: [
          { if: 'ch>=3', say: '@harriet: The gas table is all yours. The keys are on Mr. Plum’s board, but for three. The crate has a letter lock on it, and Mr. Cole has forgotten the word, or he says he has.\n@harriet: And sit down for five minutes, some time. You are no use to anybody if you drop.' },
          { say: '@harriet: Keys, ladders, lamps, chalk, a kettle, and the loan of a cardigan if you are cold. Ask.' }
        ]
      },
      us: {
        label: 'The two of you', nouns: 'us, you two, marvells, act, double act, before', if: 'ch>=3',
        do: 'clue:harriet_us',
        say: '@harriet: The Marvells. I saw you once. At the Alexandra, in the spring of 1906. It was Lily who took me.\n@harriet: She talked about you all the way home on the tram. She said, “Did you see, Harry? They never look at each other. They don’t have to.”\nShe picks up her pencil again.\n@harriet: You still don’t. I noticed on Tuesday. I thought, that is a pity.'
      }
    },
    shows: {
      cylinder: [{ if: 'solved:cylinder', say: '@harriet: Yes. That is me.' }, { say: '@harriet: That is one of mine. I put the band calls for the Dollies on that machine, to save shouting.' }],
      white_glove: { say: 'She turns it over, and finds the mend, and runs her thumb along it.\n@harriet: That is my green. I mend everything with it. There were three yards of it in the box, and nobody was ever going to use it for anything else.\nShe gives it back.\n@harriet: It might be anybody’s. I mend for the whole house.' },
      props_hat: { say: '@harriet: Basket forty-one. I pack it and I count it. There are twelve hats in it.' },
      monday_proof: { say: '@harriet: Thursday’s post. My correction. My “No.”' },
      sampler: { say: '@harriet: Put that down.\nAnd then, in quite another voice:\n@harriet: No. I am sorry. You hold it. I am never careful enough with it.' },
      weight7: { say: '@harriet: That lives in Mr. Cole’s box, between the fourteen and the four.\nShe has not looked at it for any longer than she had to.\n@harriet: You had better give it to the sergeant.' },
      drawing: { say: '@harriet: Four pounds. Not to be altered.\nShe reads it twice.\n@harriet: Mr. Cole never told me that there was a drawing. He might have told me.' },
      lily_page: { say: 'She does not touch it. She puts her hands behind her, like a child in a museum.\n@harriet: That is how she did her S. I could never get her to do it properly.' },
      '*': { say: '@harriet: I can tell you where it lives. I cannot tell you what it means.' }
    },
    gives: { '*': { say: '@harriet: No, you keep hold of it. If you put a thing down in this building, it is gone by the morning.' } },
    shrug: '@harriet: I do not know. Ask me something that I can answer, and I shall answer it.',
    bye: { say: '@harriet: I shall be here.' }
  };

  S.npcs.marguerite = {
    name: 'Marguerite', title: 'the assistant', art: 'marguerite', suspect: true, nouns: 'marguerite, miss marguerite, assistant, girl, dowd, maggie',
    look: 'A slight young woman of twenty-two with dark hair coming down out of its pins, still in a spangled stage costume with a gray shawl over it, the stage paint wiped off one half of her face and not the other.',
    desc: [
      { if: 'ch>=4', say: 'She has washed her face, and she looks about fifteen. She is still in the spangles. The shawl is Miss Stagg’s; you know it now, by the mend.' },
      { say: 'Twenty-two, slight, with her dark hair coming down out of its pins, still in the spangles, with a shawl over the top that is not hers. She has wiped the paint off one half of her face and forgotten the other.\n\nShe can stand as still as a hat stand. It takes you a moment to see that she is shaking.' }
    ],
    loc: [HOME, { if: 'ch=0' }, { if: 'ch>=4', room: 'stage' }, { room: 'dressing_room' }],
    greet: [
      { if: 'act_done', say: '@marguerite: So that is what it looks like. I only ever saw the doors.' },
      { if: 'ch>=5', say: '@marguerite: I’ll do the doors. I have done them for three years. It will be the first time that I know who is in there.' },
      { if: '!marguerite_met isA', do: 'set:marguerite_met', say: '@marguerite: You are the one who was out there with him. Somebody said that you put a sheet over him, and tucked it in.\n@marguerite: Thank you. I ought to have thought of it, and I did not.' },
      { if: 'marguerite_truth', say: '@marguerite: You came back.\nShe moves up, to make room for you on the end of the trunk.' },
      { if: '!marguerite_met !clue:body', do: 'set:marguerite_met', say: 'She is sitting at his mirror, which you do not think she would do if he were in the building.\n@marguerite: They are saying that he has run off. He would not run off. He has left his hat.' },
      { if: '!marguerite_met', do: 'set:marguerite_met', say: 'She is sitting at his mirror, and she gets up as if you had caught her at it.\n@marguerite: Is it true? That he was in the front? The whole time?' },
      { say: '@marguerite: Yes?' }
    ],
    topics: {
      tonight: {
        label: 'How he was tonight', nouns: 'tonight, act, him, different, same, notice, odd',
        rules: [
          { if: 'clue:glove|showed:marguerite:flipbook', do: 'set:marguerite_truth clue:marguerite_truth clue:no_ring', say: '@marguerite: His hand was wrong.\nShe says it straight off, as if it had been waiting all night just behind her teeth.\n@marguerite: He gives me his hand to step up into the box. Nobody sees it, it is nothing. He has his mother’s ring on, under the glove, and it pinches. Every night, for three years, it has pinched.\n@marguerite: Tonight it did not. And the hand was small. It was no bigger than mine.\n@marguerite: I knew. I stood there, and I knew that it was not him, and I shut the doors. And I have sat in here ever since not telling anybody, because they would want to know why I was glad.' },
          { lie: 'marguerite_noticed', tell: 'She looks down at her own right hand while she says it, turns it over, and puts it away under the shawl.', say: '@marguerite: The same. He is always the same. He says that the act is a clock. There was nothing different.' }
        ]
      },
      glad: {
        label: 'Why you were glad', nouns: 'glad, relieved, happy, monday, tank, afraid, frightened', if: 'marguerite_truth',
        do: 'clue:marguerite_fear',
        say: '@marguerite: On Monday I go in the tank. It is on the bill. They carried the crate past that door on Friday, and I stood here and listened to it go by.\n@marguerite: I can’t swim. I told him so in September. He said, “All the better, you will not be tempted to try.” He told it to the Dollies afterward, and they laughed. They have to laugh.\n@marguerite: So when I opened the doors, and he was gone, I thought, “Oh, good.” It was only for a moment. Then four hundred people made that noise.'
      },
      ring: {
        label: 'The signet ring', nouns: 'ring, signet, finger, hand, pinch, glove', if: 'clue:no_ring',
        say: '@marguerite: Gold, and flat, with something rubbed off the top of it. The little finger of his left hand. He could not take it off if he tried. His hands have got fat, and the ring has not.'
      },
      interval: {
        label: 'Where you were at nine', nouns: 'interval, nine, where were you, alibi, wings, brambles',
        do: 'clue:marg_wings',
        say: '@marguerite: In the wings, with my shoes off. The Brambles were warming up, and they had me hold the little one by the ankles, all through the interval, while he did his bends. He is six. He weighs more than you would think.\n@marguerite: Then they went on, and I put my shoes back on, and stood in my place.'
      },
      doors: {
        label: 'Opening the doors', nouns: 'doors, cabinet, opening, job, cue two, work',
        say: '@marguerite: Slowly. That is all it is. And you look at the doors, and never at the house. If you look at the house, they look at you.\n@marguerite: He never told me how it was done, and I never asked. I thought that if I knew, it would show.'
      },
      zephyrin: {
        label: 'Zephyrin', nouns: 'zephyrin, gladwell, norbert, him, magician, master',
        rules: [
          { if: 'marguerite_truth', say: '@marguerite: I will say one good thing about him, because somebody should. He never made a fool of me on the stage. Off it, whenever he liked. Never on it. He used to say, “They must believe the girl.”' },
          { say: '@marguerite: He is very particular. Everything on its minute. He does not speak to me before the act, and he does not speak to me after it.' }
        ]
      },
      harriet: {
        label: 'Miss Stagg', nouns: 'harriet, stagg, miss stagg, stage manager, corner',
        rules: [
          { if: 'clue:harriet_sister', say: '@marguerite: I did not know about her sister until my second year. One of the dressers told me. I went and sat in the corner and cried, and Miss Stagg gave me a cup of tea, and told me to mind the third stair, it was loose.\n@marguerite: She has moved that crate twice since Friday, so that I should not have to walk past it. By herself, with a crowbar and a roller. It weighs more than the piano.' },
          { say: '@marguerite: She is the only one here who asks me if I have eaten. She would send me on with a broken wrist, too. But she would put it in a splint first, and it would be a very good splint.' }
        ]
      },
      cosmo: {
        label: 'Mr. Bellweather', nouns: 'cosmo, bellweather, magician, rival, friday',
        say: '@marguerite: He has asked me twice to come and be in his act instead. It is half the money, and you have to wash the doves.\n@marguerite: He used to come and stand in the scene dock and look at the box. He thought that nobody knew. I never said.'
      },
      herself: {
        label: 'Marguerite herself', nouns: 'marguerite, yourself, you, home, name, dowd, maggie',
        say: '@marguerite: Dowd. Maggie Dowd, from Bradford. Marguerite is for the bill.\n@marguerite: Two years in a chorus, and three years opening doors. I can do the splits, and I can keep my face still. I do not know what else there is.'
      },
      afterwards: {
        label: 'What you do now', nouns: 'now, afterward, afterwards, future, monday, next week, what happens', if: 'ch>=4',
        say: '@marguerite: There won’t be a Monday, will there?\nShe thinks about that.\n@marguerite: I have been so busy not wanting Monday. I never thought what I would do on the Tuesday.'
      }
    },
    shows: {
      white_glove: { say: '@marguerite: That’s not mine. Mine go up to the elbow. That is a man’s.\nShe lays her own hand on top of it.\n@marguerite: It would fit me, though.' },
      props_hat: { say: '@marguerite: That is out of the basket in the corner. The Dollies wear them for the finish.' },
      own_hat: { say: '@marguerite: He would sooner go out without his trousers.' },
      tank_cutting: { say: 'She does not take it.\n@marguerite: That was in my bag.\nAnd then:\n@marguerite: It is all right. I know it by heart.' },
      flipbook: { say: '@marguerite: There I am, for a penny.\nShe runs it through with her thumb, twice, and stops it on a page.\n@marguerite: You can see the ring. Look. Under the glove.' },
      '*': { say: '@marguerite: I’m sorry. I only know my own four minutes.' }
    },
    gives: { tank_cutting: { say: '@marguerite: No. You keep it.' }, '*': { say: '@marguerite: I have nowhere to put it. Look at me.' } },
    shrug: '@marguerite: I don’t know. Truly. Miss Stagg would know.',
    bye: { say: '@marguerite: Yes. All right.' }
  };

  S.npcs.ignatius = {
    name: 'Ignatius Cole', title: 'the illusion builder', art: 'ignatius', suspect: true, nouns: 'ignatius, cole, mr cole, builder, machinist, carpenter, engineer, ignatius cole',
    look: 'A lean, stooped man of sixty-one in a long canvas apron over a collarless shirt, white hair cropped short, steel spectacles pushed up on his forehead, scarred knuckles, and a stub of blue chalk behind the right ear.',
    desc: 'Sixty-one, lean and stooped, in a canvas apron down to his boots, with white hair cropped like a brush and steel spectacles pushed up on his forehead. He keeps a stub of blue chalk where other people keep a pencil. His knuckles have been cut and mended so often that they have gone a different color from the rest of him.\n\nHe turns his right ear to you. The left one went in 1897, with a sandbag.',
    loc: [HOME, { if: 'ch>=4', room: 'stage' }, { if: 'ch=3', room: 'workshop' }, { if: 'ch=0', room: 'trap_room' }, { room: 'fly_floor' }],
    greet: [
      { if: 'ch=0', say: 'He is at the brake, with his head on one side, listening to the band through the floor. He shakes his head at you, without turning round. Not now.' },
      { if: 'act_done', say: 'He has his watch in his hand.\n@ignatius: Fifty-one seconds.\nHe puts it away.\n@ignatius: On that ankle.' },
      { if: 'ch>=5', say: '@ignatius: I have waxed the guides, and swept the trap, and been over the line with my fingers. If you are going to ride my lift in front of a policeman, it will be in order.' },
      { if: '!ignatius_met isA', do: 'set:ignatius_met', say: '@ignatius: Other side. Nothing in there since ninety-seven.\nHe taps his left ear, and you go round. He is looking at your elbows.\n@ignatius: You will be the one who used to stand in it.' },
      { if: 'ch=4', say: '@ignatius: It is up. It was standing on something. I should like to know what.' },
      { if: '!ignatius_met ch=3', do: 'set:ignatius_met', say: '@ignatius: Other side. Nothing in there since ninety-seven.\nHe taps his left ear, and you go round.\n@ignatius: Sit down, if you want. Not on that one. That one goes through the floor.' },
      { if: '!ignatius_met', do: 'set:ignatius_met', say: 'He has the cover off the winch, and the wheels laid out in a row, each one on its own square of rag.\n@ignatius: Other side. Nothing in there since ninety-seven.\nHe taps his left ear, and you go round.\n@ignatius: Twelve teeth. That is what I want. Somebody had the little wheel out of here in May, and put the cover back, and said nothing. It goes up and down very nicely without it, so long as it does not stick. Now it has stuck.' },
      { say: '@ignatius: Mm.' }
    ],
    topics: {
      iron: {
        label: 'The iron', nouns: 'iron, curtain, winch, wheel, teeth, gear, pinion', if: 'ch>=1',
        rules: [
          { if: 'iron_up', say: '@ignatius: Three tons, and it sat down on something you could put in your pocket.' },
          { if: 'solved:winch', say: '@ignatius: It will go now, on the slow gear. It wants one at the handle, and one on the far side with a bar under the edge, to start it. I would send for a second man, if there were any way for him to get there.' },
          { say: '@ignatius: Quick gear for every night. Slow gear for trouble. The slow gear wants a wheel with twelve teeth, and I have not got it. I have looked in every pocket on this side of the iron.' }
        ]
      },
      lift: {
        label: 'The lift', nouns: 'lift, trap, platform, machine, how it works, guides', do: 'clue:lift',
        say: '@ignatius: Set it to the man, and it goes down at a walk and lands like a cup on a saucer. Set it light, and it drops. Set it heavy, and he stands up there in a box, looking a fool.\n@ignatius: It is the best thing I ever made. Nobody has ever noticed it. That is what is good about it.'
      },
      brake: {
        label: 'The brake tonight', nouns: 'brake, lever, bite, shoe, leather, light', if: 'ch>=1',
        rules: [
          { if: 'solved:counterweight', do: 'clue:brake', say: '@ignatius: A hundred and thirty-one.\nHe sits down on the nearest thing that will hold him.\n@ignatius: I knew it was light. I had it in my hand. I have stood about all night, telling myself that it was the leather.' },
          { do: 'clue:brake', say: '@ignatius: I take the last foot of it on the lever. There is a push comes back up into your hand. Every night. You know it the way you know that a door is shut.\n@ignatius: Tonight there was no push. It came down as light as a hat.' }
        ]
      },
      counterweight: {
        label: 'Setting the weights', nouns: 'counterweight, weights, cage, bar, setting, chalk, half, 182',
        rules: [
          { if: 'clue:chalk|solved:counterweight', do: 'clue:cole_chalk', say: '@ignatius: White? I have never used white in my life. It comes off on the apron.\nHe takes the stub from behind his ear, and shows it to you. It is blue.\n@ignatius: A hundred and eighty-two. Thirteen stone, he is, and he says that it is all voice. I set it at twenty-five past seven, and I chalked it up in blue. Somebody has wiped me off, and written me in again.' },
          { do: 'clue:cole_sets', say: '@ignatius: At the half. Twenty-five past seven. I load the cage to his weight, and put the pin through, and chalk the figure on the outside, so that any fool can read it in the dark.\n@ignatius: After that nobody touches it. Nobody has ever wanted to.' }
        ]
      },
      aquarium: {
        label: 'The Sealed Aquarium', nouns: 'aquarium, tank, crate, 1906, lily, catch, built, accident', if: 'clue:lily_bill',
        rules: [
          { if: 'has:drawing|clue:tank_drawing', do: 'set:cole_truth clue:cole_truth', say: 'He takes the drawing in both hands.\n@ignatius: Four pounds on the lever. That is my lettering. I underlined it.\n@ignatius: When I got to her, there were eight. Two fours, wired together. I took them off myself, and I put them in the crate with the rest, and locked it. I told nobody. Nobody asked. They had the doctor up, and Crisp, and *him*, in a black tie. They never called the man who built it.\n@ignatius: I ought to have stood up. I have been over it a good many times. I ought just to have stood up.' },
          { lie: 'cole_1906', tell: 'He puts his hand flat on his apron as he says it. You have seen that hand set a hinge by lamplight without a rule. It is shaking.', say: '@ignatius: Nothing I built for that man ever failed. Nothing. And that is all I have to say about it.' }
        ]
      },
      cabinet: {
        label: 'The Cabinet', nouns: 'cabinet, box, mirrors, glass, panel, built, hinge, hinges',
        rules: [
          { if: 'clue:cabinet_bought|solved:cabinet', do: 'clue:cabinet_bought', say: '@ignatius: I did not build that one. He tells people Birmingham, and he told the papers that it came to him in a dream. It came to me on a cart, in 1907, in eleven pieces, and I put it together.\n@ignatius: Whoever made it hangs the bottom hinge upside down. I took one off, to see why. It is a better way to hang a hinge.' },
          { say: '@ignatius: Looking glass, and my lift under it. I look after the lift. The box I only dust.\n@ignatius: It is up there on the stage with its doors open. Put your hands on it. A box will tell anybody anything.' }
        ]
      },
      a13: {
        label: 'Seat A13', nouns: 'a13, seat, thirteen, patron, vanishing patron, crank, trick seat', if: 'ch>=3',
        do: 'clue:a13_known',
        say: '@ignatius: A13. That is one of mine.\nFor a moment he is pleased. He cannot help it.\n@ignatius: The Vanishing Patron. 1905. You turned a crank in the passage, and the seat came down, with the man in it, as level as a tray. We had it on for six weeks. Then a wool merchant from Leeds sat down in it by mistake, in the middle of an overture, and that was that.\n@ignatius: It is as good as the day I made it. I grease it every quarter. The crank ought to be on my wall.\n@ignatius: I never turned it myself, I was on the brake. Miss Stagg had the crank. It was the first job we gave her.'
      },
      tonight: {
        label: 'Where you were', nouns: 'tonight, where were you, alibi, interval, tea, act, nine', if: 'ch>=1',
        do: 'clue:cole_tea',
        say: '@ignatius: Ten to nine, up to the stage door, for my tea. Ten past, down again. Gideon Plum will tell you. I was ahead at dominoes, and he said it was the cat.\n@ignatius: Then at the brake, until the lights went up. He came down, he went past me in his cloak, and off along the passage. I did not look at him. You don’t. It puts them off.'
      },
      machines: {
        label: 'Machines and people', nouns: 'machines, people, work, yourself, cole, deaf',
        say: '@ignatius: People I leave to Miss Stagg. She is good with people. I can tell you what a pulley is thinking.'
      },
      marvells: {
        label: 'Whose box it was', nouns: 'pencil, frame, marvells, who built it, hands, writing, rail', if: 'clue:cabinet_bought',
        do: 'clue:cole_hands',
        say: 'He looks at your hands, for rather a long time.\n@ignatius: I took that box to bits once, to clean the glass. There is a line of pencil inside the top rail, where nobody would ever see it. I know it by heart.\n@ignatius: ELBOWS IN. BREATHE THROUGH YOUR NOSE. COUNT TEN. I AM RIGHT HERE.\n@ignatius: I never rubbed it out. I thought, that was not written to sell.'
      }
    },
    shows: {
      weight7: { say: '@ignatius: Seven pound. That is mine.\nHe turns it over, and sees the corner, and after that he holds it by the ring.\n@ignatius: Give it to the policeman.' },
      pinion: { say: '@ignatius: Twelve teeth.\nHe holds it up to the light and counts them, to be sure.\n@ignatius: In a *lost property box*.' },
      drawing: { say: '@ignatius: Where did you get that?\nAnd then, before you can say:\n@ignatius: Crisp. He took it off my wall. He said that it would be safer.' },
      cards6: { say: '@ignatius: Twelve stone six. I was eleven stone in ninety-seven. It is Miss Stagg’s cake.' },
      cylinder: { say: '@ignatius: The governor has gone in that machine. It will play, but not at any speed that God intended.' },
      '*': { say: '@ignatius: Not mine. It does not do anything.' }
    },
    gives: { '*': { say: '@ignatius: You keep it. I should only put it in a slot.' } },
    shrug: '@ignatius: Could not tell you.',
    bye: { say: '@ignatius: Mind the third stair.' }
  };

  S.npcs.plum = {
    name: 'Gideon Plum', title: 'the stage doorkeeper', art: 'plum', nouns: 'plum, gideon, mr plum, doorkeeper, stage doorkeeper, gideon plum',
    look: 'A small round old man of seventy in a buttoned vest and carpet slippers, white side whiskers, a flat cap indoors, a tabby cat across his knees and a pencil on a string round his neck.',
    desc: 'Seventy, small and round, in a buttoned vest and carpet slippers, with a flat cap that he wears indoors because the passage has a draft. White side whiskers, a pencil on a string round his neck, and a tabby cat called Bellows across his knees, who has the air of having hired him.',
    loc: [HOME, AFTER, { if: 'ch>=5', room: 'stalls' }, { room: 'stage_door' }],
    greet: [
      { if: 'ch=0', say: '@plum: Shouldn’t you be in the corner, duck?' },
      { if: 'act_done', say: '@plum: Twenty-two years I’ve had that door, and I never saw a show. Is that what they’ve been doing?' },
      { if: 'ch>=5', say: '@plum: I’ve got one door, and Mr. Crisp’s got the other. We’ve not been this near each other since the business of the coal. Don’t you worry, duck. I know about doors.' },
      { if: '!plum_met isA', do: 'set:plum_met clue:person:plum', say: '@plum: Front of house! Come in, duck, mind the cat. I’ve heard you all night, down that pipe. You’ve got a lovely whistle.' },
      { if: '!plum_met', do: 'set:plum_met clue:person:plum', say: 'The kettle is on, and the book is open on the hatch, and he does not get up, because of the cat.\n@plum: Evening, duck. You’re the new one. You signed my book on Tuesday, and I said to Bellows, “That’s a nice clear hand.”\n@plum: There’s two ways out of this theater, and I’m one of them. And tonight nobody’s going out of either.' },
      { if: 'caught:plum_book|clue:shilling', say: '@plum: You’ve got that face on, duck. Go on, then. Ask.' },
      { say: '@plum: Mm? There’s tea in the pot, if you want it.' }
    ],
    topics: {
      book: {
        label: 'Who came and went', nouns: 'book, door book, signing, in and out, tonight, who, nobody', if: 'ch>=1',
        rules: [
          { if: 'clue:shilling|caught:plum_book', do: 'set:plum_truth clue:plum_truth', say: 'He looks at the cat, and the cat looks back, and he gets no help from it.\n@plum: Mr. Bellweather. In at twenty past nine, and out again at twenty-six minutes to ten. He gave me a shilling.\n@plum: It was a bent one. He does it with his fingers, for the ladies. I wrote him down small, between the lines, because I was ashamed of it.\n@plum: He only stood and looked at that box, with his hands behind his back. I could see him from here. I’ll tell the sergeant myself, duck. I’d sooner it came from me.' },
          { lie: 'plum_book', tell: 'He says it to the cat. He has looked you in the eye about the weather, and the tea, and his feet.', say: '@plum: Nobody in, and nobody out, bar the company, and they’ve all signed. I’ve never let a stranger by me yet. Not for the Prince of Wales.' }
        ]
      },
      interval: {
        label: 'Tea with Mr. Cole', nouns: 'interval, tea, cole, dominoes, ten to nine, mr cole', if: 'ch>=1',
        do: 'clue:cole_tea',
        say: '@plum: Ten to nine till ten past, regular as the milk. Mr. Cole comes up and sits there, and has two sugars, and beats me at dominoes.\n@plum: He never moved tonight, bar once, to look for the double six, and Bellows was on it.'
      },
      cat: {
        label: 'Bellows', nouns: 'cat, bellows, tabby, shelf, warm, cushion',
        rules: [
          { if: 'clue:cat_tube', say: '@plum: So that’s it. The pipe off the money railway. It goes along behind that shelf, and it’s as warm as toast.\n@plum: Nine years, duck. He’s been sitting on the takings.' },
          { do: 'clue:bellows', say: '@plum: Nine years, and he’ll sit on that shelf at closing and nowhere else. There’s no sun on it. There’s no stove. I’ve put a cushion in four better places, and he won’t have them.\n@plum: Cats aren’t daft, duck. There’s a reason. He won’t say.' }
        ]
      },
      lily: {
        label: 'Lily', nouns: 'lily, stagg, sister, lamont, 1906, aquarium, girl', if: 'clue:lily_bill',
        rules: [
          { if: 'has:lily_page|clue:plum_page', say: '@plum: You mind that page. It’s the only writing of hers there is.' },
          { do: 'give:lily_page clue:plum_page', say: 'He does not answer at first. Then he puts the cat down, and gets up, which takes him some time, and brings a tobacco tin down off the shelf.\n@plum: Easter Saturday, 1906. She signed in at twenty to seven, with her hair in a braid, and asked me for a safety pin. I gave her two.\n@plum: You’re meant to rule them off when they go home. I never ruled her off. When they took the old book away, I kept the page.\n@plum: You have it. I don’t think I want it in a tin any more.' }
        ]
      },
      keys: {
        label: 'The keys', nouns: 'keys, board, nails, tank key, missing, locks',
        say: '@plum: Seven nails, and three of them empty. FRONT, that’s on Mr. Crisp’s chain. NUMBER ONE DRESSING, he kept that himself, in his waistcoat, and never mind my rules.\n@plum: And TANK. That’s been gone since 1906. They took the lock off that crate the same week, and put one on with letters. I never asked, duck. There’s things you stop asking by about the Wednesday.'
      },
      zephyrin: {
        label: 'Zephyrin', nouns: 'zephyrin, gladwell, norbert, him, late, magician',
        rules: [
          { if: 'clue:body', say: '@plum: Twenty to eight, a quarter of an hour late, and he never said good evening. He never did. I’ve sat here half the night trying to be sorry, duck. I’ve got there, but it was uphill.' },
          { say: '@plum: Late. A quarter of an hour, every night, and never missed a cue in his life. He signs with one letter, if I’m not looking. Like a king.' }
        ]
      },
      company: {
        label: 'The company', nouns: 'company, people, everybody, who, miss stagg, harriet',
        rules: [
          { if: 'clue:plum_page', say: '@plum: Miss Stagg’s been by me every night for seven years, and she only ever asked me for one thing. She asked me if I’d kept the page out of the old book.\n@plum: I said, “What page?”\nHe strokes the cat the wrong way, and has to say sorry to it.' },
          { say: '@plum: I’ve signed in four thousand turns on that hatch, duck, and I’ll tell you what I’ve learned. It’s not the shouters you want to worry about.' }
        ]
      },
      doors: {
        label: 'The two ways out', nouns: 'doors, ways out, locked, stage door, pass door, iron',
        say: '@plum: Me, and the front, and Mr. Crisp’s got the front on a chain round his belly. There’s no door in between. Never was. You want to get from my side to the other, you go round by Candlewick Street in the wet.\n@plum: Tonight all that gets through is a whistle, and Mr. Crisp’s money tube. And whatever it is that Bellows knows about.'
      },
      himself: {
        label: 'Mr. Plum himself', nouns: 'plum, yourself, you, gideon, home, slippers',
        say: '@plum: Two rooms across the court, duck. I can see the dock doors from my bed. I like to know it’s there.'
      }
    },
    shows: {
      cloak_ticket: { say: '@plum: That’s him. That’s his Z. He does that in my book, when he thinks I’m not looking.' },
      shilling: { say: '@plum: …Ah.\nHe feels in his vest pocket, and puts another one down beside it, bent just the same.\n@plum: That’s one of a pair, duck.' },
      lily_page: { say: '@plum: You mind it.' },
      white_glove: { say: '@plum: That’s cellar dirt, that is. I know it off the cat.' },
      '*': { say: '@plum: Couldn’t say, duck. If it didn’t come in by my door, I don’t know it.' }
    },
    gives: { '*': { say: '@plum: You hang on to it, duck. I’ve got a tin, and it’s full.' } },
    shrug: '@plum: Couldn’t say, duck.',
    bye: { say: '@plum: Mind the step.' }
  };

  var ABOUT = {
    dot: { age: 'fourteen', role: 'Program girl; keeper of the lost property box' },
    cosmo: { age: 'forty-four', role: 'The Great Bellweather: cards, doves and a borrowed watch' },
    barnaby: { age: 'fifty-seven', role: 'Manager of the Marigold Theater of Varieties' },
    brill: { age: 'about forty-five', role: 'Sergeant of police, D Division, Candlewick Street' },
    harriet: { age: 'thirty-four', role: 'Stage manager; calls the cues for every show in the house' },
    marguerite: { age: 'twenty-two', role: 'Assistant in the Vanishing Act; opens the doors of the Cabinet' },
    ignatius: { age: 'sixty-one', role: 'Illusion builder and machinist, under this stage since it opened' },
    plum: { age: 'seventy', role: 'Stage doorkeeper; keeper of the book, and of a cat called Bellows' }
  };
  Object.keys(ABOUT).forEach(function (id) { if (S.npcs[id]) S.npcs[id].about = ABOUT[id]; });

  // ================================================================ PUZZLES
  var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  // The drawings inside the puzzles live in the art file, and are made when somebody looks at them.
  function pics() {
    if (root.__KeepersVanishing) return root.__KeepersVanishing;
    if (typeof require === 'function') { try { require('./keepers-art-vanishing.js'); } catch (e) { return null; } }
    return root.__KeepersVanishing || null;
  }
  function pic(name, a, b) { var p = pics(); return p && p[name] ? p[name](a, b) : ''; }
  // a spec whose drawings are asked for late: draw = { svg: ['poster'] }
  function drawn(spec, draw) {
    Object.keys(draw).forEach(function (k) {
      var a = draw[k], made = null;
      Object.defineProperty(spec, k, { enumerable: true, configurable: true, get: function () { if (!made) { made = typeof a === 'function' ? a() : pic(a[0], a[1], a[2]); if (!pics()) { var m = made; made = null; return m; } } return made; } });
    });
    return spec;
  }
  S.puzzles = {
    cue_lights: {
      title: 'Calling the Cabinet', can: 'isB',
      spec: {
        kind: 'sequence', check: 'each',
        title: 'The cue board',
        prompt: 'The voice behind the flat calls the cues one at a time, starting with one. Put up each switch as its number comes, as far as six. Leave seven for the very end, when he has walked in at the back. (Whoever wired this board in 1890 did not put the switches in order.)',
        status: '“Stand by. One.”',
        pads: [
          { id: 'c4', mark: '4', label: 'Doors to', color: '#3f6fb5', sfx: 'click' },
          { id: 'c1', mark: '1', label: 'Lime, band', color: '#c98a1e', sfx: 'click' },
          { id: 'c6', mark: '6', label: 'Lime round', color: '#c98a1e', sfx: 'click' },
          { id: 'c2', mark: '2', label: 'Doors open', color: '#3f6fb5', sfx: 'click' },
          { id: 'c7', mark: '7', label: 'Lights up', color: '#3d8a55', sfx: 'click' },
          { id: 'c3', mark: '3', label: 'Pistol, dark', color: '#c0453f', sfx: 'click' },
          { id: 'c5', mark: '5', label: 'Doors open', color: '#3f6fb5', sfx: 'click' }
        ],
        answer: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'],
        winSfx: 'curtain',
        doneText: 'Six. The light swings off the stage and out over the house. The rest is up to the doors.'
      },
      hints: [
        'Every switch has its number on it. They are only in the wrong places.',
        'One, two, three, four, five, six. Leave seven alone for now.',
        'Press 1, then 2, 3, 4, 5 and 6. The third lamp has no glass in it. Put the switch up anyway.'
      ],
      solve: {
        do: 'clue:cue_three clue:thud set:called', all: {
          B: '{@harriet}“One.” The lime comes up, the band comes in, and the masked man walks down to the footlights and puts out his arms. Something heavy drops on the boards out there. The drummer, who is a gentleman, covers it with a roll. {fx:drumroll}\n\n{@harriet}“Two. Doors open.”\n\n{@harriet}“Three. Pistol, dark.” The third lamp is an empty socket with no wire on it. You put the switch up anyway, out of manners. Nothing goes bang. Then there is a gap, long enough to drink a cup of tea in, and the band look at each other and go round again.\n\n{@harriet}“Four. Doors to.” You hear them shut. {@harriet}“Five. Doors open.” You hear four hundred people see an empty box. {fx:gasp}\n\n{@harriet}“Six. Lime to the house.”\n\nThe light goes off the stage like water out of a basin. It is out front now, and it is {A}’s.',
          A: 'The cloth with the marigolds on it goes up.{fx:curtain} There is a tall black box on casters, with a thin gold line painted round the inside of it. There is a man in a black mask and white gloves, and a girl in spangles, who gives him her hand and stands him in the box.\n\nHe holds his arms out. There is a hand’s breadth of dark between the top of his hat and the gold line.\n\nThe doors close. The band goes round twice. The doors open, and there is nobody in there at all. {fx:gasp}\n\nIn the front row, the man in A13 sleeps through the whole of it.\n\nThen the limelight lifts off the stage and comes up the house toward you, turning the faces white as it goes. The doors are yours.'
        }
      }
    },

    poster: {
      title: 'The bills behind the glass', can: 'isA',
      spec: drawn({
        kind: 'lens', w: 360, h: 240, look: 'glass', zoom: 2.2, r: 46, need: 3,
        title: 'The poster frame',
        prompt: 'Twenty years of bills have been pasted into this frame, one on top of another, and the corner of tonight’s has come away. Move the glass over it, and see what is underneath.',
        finds: [
          { id: 'name', x: 236, y: 134, r: 30, label: 'Miss Lily Lamont', say: '“With MISS LILY LAMONT.” There is no photograph, and nothing else about her.' },
          { id: 'aquarium', x: 180, y: 84, r: 30, label: 'The Sealed Aquarium', say: '“ZEPHYRIN presents the SEALED AQUARIUM.” And under that: “She is locked in, and the water is real.”' },
          { id: 'date', x: 180, y: 204, r: 30, label: 'Easter week, 1906', say: '“EASTER WEEK, APRIL 1906.” Six years ago last spring.' }
        ],
        missText: 'Printer’s ink, and a stain of old paste.',
        markText: 'Look closer',
        doneText: 'A bill from 1906, with a tank of water on it, and a girl’s name. Nobody in this building has mentioned either.'
      }, { svg: ['poster'], under: ['posterUnder'] }),
      hints: [
        'The old bill is under tonight’s. Move the glass slowly down the middle of it, where the big type is.',
        'There are three things to find: the name of the act, the name of the girl in it, and the date.',
        'Drag the glass down the middle of the bill. Stop on the words SEALED AQUARIUM, then on the name just under them, then on the date near the bottom, and press the button each time.'
      ],
      solve: { do: 'clue:lily_bill give:old_bill', say: 'You let down the front of the frame, lift tonight’s bill off its pins, and take out the one from 1906.' }
    },

    flipbook: {
      title: 'Forty-eight photographs for a penny', can: 'isA',
      spec: drawn({
        kind: 'film', w: 340, h: 210, fps: 7,
        title: 'The souvenir flip-book',
        prompt: 'Thursday’s matinee, in forty-eight little photographs. Run them forward and back with your thumb. Four things in them are worth stopping for.',
        labels: ['In the box', 'Arms out', 'Arms wide', 'Held', 'The left-hand door', 'Nearly shut', 'Shut', 'Open'],
        spots: [
          { from: 0, to: 2, x: 170, y: 58, r: 20, label: 'The top of his hat', say: 'He stands in the box with his arms down, and the crown of his silk hat just touches the gold line painted round the inside.' },
          { from: 2, to: 3, x: 226, y: 106, r: 18, label: 'The left glove', say: 'A white glove, held out flat in the light. On the little finger there is a lump the size of a pea, where he has a ring on underneath.' },
          { from: 4, to: 6, x: 106, y: 152, r: 20, label: 'The bottom hinge', say: 'The left-hand door, swinging in. The top hinge is the usual way up. The bottom one is upside down. You look at that for some time. There is only one person alive who hangs a hinge like that.' },
          { from: 5, to: 5, x: 170, y: 100, r: 24, label: 'A bright line', say: 'The doors are nearly shut. Between them, straight down the middle of the box, there is a hairline of light. Painted wood has no edge like that. Glass has.' }
        ],
        missText: 'Just a photograph of a box.',
        markText: 'That one',
        doneText: 'It cost a penny, and it is all in there.'
      }, { frames: function () { return [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return pic('flip', i); }); } }),
      hints: [
        'Run it slowly. Two of the things are about the man, and two of them are about the box.',
        'Look at the top of his hat at the beginning, at his left hand when his arms are out, at the hinges when the door swings in, and between the doors just before they shut.',
        'On the first picture, tap the top of his hat. On “Arms wide,” tap the glove on the right. On “The left-hand door,” tap the bottom hinge. On “Nearly shut,” tap the bright line down the middle.'
      ],
      solve: { do: 'clue:height clue:ring_film clue:mirror_angle clue:hinge', say: 'So that is what Thursday looked like. His hat touched the gold line. He had a ring on, under the left glove. There is a sheet of glass in that box, where nobody is supposed to see it.\n\nAnd whoever built it hung the bottom hinges upside down. You have known that for four years.' }
    },

    cards: {
      title: 'Six cards and no names',
      spec: {
        kind: 'order',
        title: 'Six cards and no names',
        prompt: 'The whole company stepped on the machine tonight, for Mr. Crisp’s sweep. Six cards, six weights in pounds, and not one name: 121 · 131 · 158 · 174 · 182 · 203. Put the people in order, with the lightest at the top. (There are fourteen pounds in a stone.)',
        items: [
          { id: 'barnaby', label: 'Mr. Crisp', sub: 'The heaviest man in the building, since 1904.' },
          { id: 'zephyrin', label: 'Zephyrin', sub: 'Thirteen stone, he says, and it is all voice.' },
          { id: 'ignatius', label: 'Mr. Cole', sub: 'Twelve stone six.' },
          { id: 'cosmo', label: 'Mr. Bellweather', sub: 'Eleven stone four, and every ounce of it earned.' },
          { id: 'harriet', label: 'Miss Stagg', sub: 'Has not said.' },
          { id: 'marguerite', label: 'Marguerite', sub: 'The lightest in the company. She is lifted twice a night.' }
        ],
        answer: ['marguerite', 'harriet', 'cosmo', 'ignatius', 'zephyrin', 'barnaby'],
        doneText: 'Six cards, six people. The one that is left over is Miss Stagg’s: a hundred and thirty-one.'
      },
      hints: [
        'Five of the six tell you what they weigh, one way or another. The card that is left belongs to the sixth.',
        'Multiply the stones by fourteen, and add what is left. Thirteen stone is 182. Twelve stone six is 174. Eleven stone four is 158.',
        'From the top: Marguerite, Miss Stagg, Mr. Bellweather, Mr. Cole, Zephyrin, Mr. Crisp.'
      ],
      solve: { do: 'clue:weight_131 note:weights', all: 'Marguerite, a hundred and twenty-one. Miss Stagg, a hundred and thirty-one. Mr. Bellweather, a hundred and fifty-eight. Mr. Cole, a hundred and seventy-four. Zephyrin, a hundred and eighty-two. And Mr. Crisp, two hundred and three, which explains the noise on the stairs.' }
    },

    counterweight: {
      title: 'What the lift was set for',
      spec: drawn({
        kind: 'scales',
        title: 'The counterweight',
        prompt: 'The cage hangs on one end of the line, and the lift hangs on the other. Load the lift with weights out of Mr. Cole’s box until the two of them are level. Then add up what you used. (The seven is missing.)',
        loadName: 'the cage', loadThe: 'the cage',
        load: 2096,
        weights: [896, 896, 448, 224, 64, 32, 16],
        startText: 'The cage is heavier.',
        doneText: 'Level. Fifty-six, fifty-six, fourteen, four and one.'
      }, { loadArt: ['counter'] }),
      hints: [
        'Put on the biggest weight that does not send the lift down, and then the next biggest, and so on.',
        'Both of the fifty-sixes are wanted. The twenty-eight is too much.',
        'Put on 56, 56, 14, 4 and 1. That makes a hundred and thirty-one pounds.'
      ],
      solve: { do: 'clue:counterweight', all: 'A hundred and thirty-one pounds. It says 182 on the outside.\n\nThe other fifty-one pounds are behind the post, in the dark: flat brass plates in a stack, the biggest at the bottom, with their edges squared.\n\nZephyrin weighs a hundred and eighty-two. Whoever rode down on this lift tonight did not.' }
    },

    cylinder: {
      title: 'The voice on the cylinder',
      spec: {
        kind: 'wave', near: 0.07,
        title: 'The cylinder marked CUES',
        prompt: 'The machine runs slow, and the voice on it is only a groan. But there is a piano behind the voice, and you know the tune: it is on the first fiddle’s part. Move the two sliders until the tune on the cylinder lies on top of the tune on the page.',
        parts: [{ f: 3, a: 0.55, p: 0 }, { f: 6, a: 0.2, p: 0.25 }],
        knobs: [
          { part: 0, key: 'f', label: 'Speed', min: 1, max: 6, step: 0.25, from: 1.5 },
          { part: 1, key: 'p', label: 'Where it starts', min: 0, max: 1, step: 0.05, from: 0.6 }
        ],
        doneText: 'The groan climbs, and clears, and turns into somebody you know.'
      },
      hints: [
        'Do the speed first. The big waves on the cylinder should be as wide as the big waves on the page.',
        'When the big waves match, move the second slider until the little bumps fall in the same places.',
        'Set the speed to 3. Then set the second slider to about a quarter of the way along.'
      ],
      solve: { do: 'clue:cut_cue_called set:cylinder_played give:cylinder', all: {
        A: '{@harriet}“Stand by,” says the horn. {@harriet}“One. Lime up, band.”\n\n{@harriet}“Two. Doors open.”\n\n{@harriet}“Three. Pistol, dark.”\n\nThen nothing but a piano, for sixteen bars.\n\n{@harriet}“Four. Doors to. Five. Doors open. Six. Lime to the house. Seven. Band out, lights up. Thank you, everybody.”\n\nIt is Miss Stagg. It is word for word what {B} heard from behind that flat tonight, and so is the gap in the middle.\n\nBut the pistol was cut on Thursday. This was made before that. So tonight there was a machine behind the flat, and {B} was taking orders from it.\n\nThen where was Miss Stagg?',
        B: '{@harriet}“Stand by,” says the horn. {@harriet}“One. Lime up, band.”\n\n{@harriet}“Two. Doors open.”\n\n{@harriet}“Three. Pistol, dark.”\n\nThen nothing but a piano, for sixteen bars.\n\n{@harriet}“Four. Doors to. Five. Doors open. Six. Lime to the house. Seven. Band out, lights up. Thank you, everybody.”\n\nIt is Miss Stagg. It is word for word what you heard from behind that flat tonight, and so is the gap in the middle.\n\nBut the pistol was cut on Thursday. This was made before that. So tonight there was a machine behind the flat, and you were taking orders from it.\n\nThen where was Miss Stagg?' } }
    },

    sampler: {
      title: 'A piece of green sewing', can: 'isB',
      spec: {
        kind: 'weave',
        title: 'The sampler',
        prompt: 'A square of old linen, half worked, on a card of green silk. A child has penciled the counts along the edges: how many stitches run together in each row and each column. Fill them in, and see what it was going to be.',
        rows: ['..##..##..', '.########.', '.##.##.##.', '..#.##.#..', '.##.##.##.', '.########.', '..##..##..', '....##....', '.##.##.##.', '..######..'],
        palette: { '#': '#4b7a4a' },
        ink: '#7a3f1f',
        doneText: 'A marigold, all in green, because green was what there was.'
      },
      hints: [
        'A row marked 8 has eight stitches together. Start with the longest runs.',
        'The second row and the sixth row are nearly full. The eighth row is only the stem: two stitches, in the middle.',
        'The top seven rows are the flower, and they are the same upside down. Under it is a stem two stitches wide, with a leaf on each side.'
      ],
      solve: [
        { if: 'clue:glove', do: 'clue:sampler', all: 'A marigold. Under it, in very small stitches, are two letters and a date: L S, 1899, AGED 12.\n\nThere are three yards of the same green silk still wound on the card. You have seen that green before. It is up the seam of a white glove.' },
        { if: 'clue:crate_label', do: 'clue:sampler', all: 'A marigold. Under it, in very small stitches, are two letters and a date: L S, 1899, AGED 12.\n\nThere are three yards of the same green silk still wound on the card. You have seen that green before. It is tied round a label, on the crate in Mr. Cole’s workshop.' },
        { do: 'clue:sampler', all: 'A marigold. Under it, in very small stitches, are two letters and a date: L S, 1899, AGED 12.\n\nThere are three yards of the same green silk still wound on the card.' }
      ]
    },

    trunk: {
      title: 'The lock on his trunk', can: 'isB',
      spec: {
        kind: 'lockpick', tol: 0.08,
        title: 'A brass lock with four pins',
        prompt: 'Four pins, and you have a hat pin. One of the four is always stiffer than the others. Find that one, lift it until it clicks, and then look for the next.',
        pins: [0.62, 0.3, 0.84, 0.47],
        order: [2, 0, 3, 1],
        doneText: 'The lock turns over with a click that you feel in your teeth.'
      },
      hints: [
        'Try each pin. The stiff one is the one to lift. The loose ones will only drop back.',
        'They do not go from left to right. When one has clicked, another one goes stiff. Go to that.',
        'Lift the third pin until it clicks, then the first, then the fourth, then the second.'
      ],
      solve: { do: 'clue:trunk give:spare_cloak give:spare_mask', all: 'He has two of everything, in case. On the left, as neat as a shop, is the set that he never wore tonight. On the right somebody has put the other set back.\n\nThe cloak is folded square, but the hem has been trodden on, and it is white with dust. The mask smells of lavender water. There is one white glove, for a left hand, and it is a very small one.\n\nThere is no right-hand glove.' }
    },

    tank_lock: {
      title: 'A lock with four letters', can: 'isB',
      spec: {
        kind: 'dials',
        title: 'The lock on the crate',
        prompt: 'Four brass wheels, with the whole alphabet on each. Mr. Cole said that it opened to a name.',
        wheels: [ALPHA, ALPHA, ALPHA, ALPHA],
        answer: ['L', 'I', 'L', 'Y'],
        start: ['M', 'A', 'R', 'G'],
        doneText: 'The lock drops open. It has been waiting six years for somebody to say her name.'
      },
      hints: [
        'The name is on the old bill that {A} found behind the glass in the foyer.',
        'It is the first name of the girl who went into the tank in 1906.',
        'Set the wheels to L, I, L, Y.'
      ],
      solve: { do: 'clue:tank_truth', all: 'There it is, under a tarpaulin: a glass tank as tall as a wardrobe, with a brass lid. One side of the glass is newer than the others. That is where Mr. Cole broke it.\n\nThe catch off the lid is wrapped in a rag at the bottom of the crate. There is a lever on it, with a hook, and on the hook there are two four-pound weights, wired together so that they cannot come apart.\n\nA luggage tag is tied to the wire. It is written on in a large looping hand. “30 SEC. MORE.” And under that, one letter: Z.' }
    },

    winch: {
      title: 'The wheel with twelve teeth', can: 'isB',
      spec: drawn({
        kind: 'gears', w: 340, h: 220,
        title: 'The slow gear',
        prompt: 'Hang wheels on the two empty pegs, so that the handle on the left turns the drum on the right. Rims must touch. Mr. Cole says that you will have one over.',
        pegs: [[50, 110], [112, 110], [152, 140], [204, 140]],
        drive: { peg: 0, r: 34, dir: 1 },
        out: { peg: 3, r: 30, dir: -1 },
        tray: [28, 22, 25],
        marks: { drive: 'the handle', out: 'the drum' },
        doneText: 'It takes up with a noise like a long word being said, and the drum turns.'
      }, { svg: ['ironplate'] }),
      hints: [
        'If two rims do not touch, nothing happens. If they overlap, they jam.',
        'The biggest of the three goes next to the handle.',
        'Hang the biggest wheel on the peg next to the handle, and the smallest, the one with twelve teeth, between that and the drum. The third stays in the tray.'
      ],
      solve: { do: 'clue:winch set:winch_mended', all: 'Four wheels in a row, and they turn like a watch. The little one with twelve teeth has been sitting in a cardboard tray in the foyer since May, with a paper tag on it, waiting for somebody to ask.\n\nNow it will lift. It only wants somebody to wind, and somebody on the house side to ease it off.' }
    },

    cabinet: {
      title: 'Setting the Cabinet', can: 'isB',
      spec: {
        kind: 'beam', w: 7, h: 5, mirrors: 2,
        title: 'What the house sees',
        prompt: 'Two sheets of looking glass on hinges, and one lamp. Tap a mirror to turn it. The lamplight has to come out at the front, where the house looks in. None of it may fall on the place where a person stands, or on the trap, or on the back wall. You built this. Your hands will remember.',
        src: { x: -1, y: 0, d: 'e', c: 'white' },
        cells: [
          { x: 2, y: 0, t: 'stand', label: 'left-hand mirror' },
          { x: 2, y: 2, t: 'stand', label: 'right-hand mirror' },
          { x: 0, y: 2, t: 'goal', label: 'the front' },
          { x: 4, y: 0, t: 'dark', label: 'where a person stands' },
          { x: 2, y: 4, t: 'dark', label: 'the trap' },
          { x: 6, y: 2, t: 'dark', label: 'the back wall' },
          { x: 5, y: 4, t: 'wall' },
          { x: 0, y: 4, t: 'wall' }
        ],
        doneText: 'From the front, the box is empty. It has folded itself in half.'
      },
      hints: [
        'Follow the light from the lamp. It goes straight until it meets a mirror, and then it turns a corner.',
        'Both mirrors are wanted. The first one turns the light down the middle of the box, and the second one turns it out to the front.',
        'Turn the first mirror until the light goes straight down to the second. Then turn the second until the light comes out at the front.'
      ],
      solve: { do: 'clue:method clue:mirror_set set:know_method note:method', all: {
        A: 'The two mirrors meet in the middle, and the box is empty. Behind them there is a cupboard with three corners, just big enough for one person with their elbows in. {B} drew it on the back of a coal bill, in the winter of 1905. It is as good as ever it was.\n\nThat is how it was done when it was you in there: ten breaths, in the dark, and out again at the end with your arms up.\n\nZephyrin does it another way. He goes down. There is a lift under the cupboard, and a passage under the stalls, and a little door by the bar, and he walks in at the back while the house is still looking at the box.\n\nIn a cloak, and a mask, and gloves. So it need not be him. It could be anybody who knew the cues, and weighed what the lift was set for.',
        B: 'The two mirrors meet in the middle, and the box is empty. Behind them there is a cupboard with three corners, just big enough for one person with their elbows in. You drew it on the back of a coal bill, in the winter of 1905. It is as good as ever it was.\n\nThat is how it was done when it was {A} in there: ten breaths, in the dark, and out again at the end with both arms up.\n\nZephyrin does it another way. He goes down. There is a lift under the cupboard, and a passage under the stalls, and a little door by the bar, and he walks in at the back while the house is still looking at the box.\n\nIn a cloak, and a mask, and gloves. So it need not be him. It could be anybody who knew the cues, and weighed what the lift was set for.' } }
    },

    alibi: {
      title: 'Where everybody was', can: 'ch>=3',
      spec: {
        kind: 'alibi',
        title: 'Where everybody was',
        prompt: 'Zephyrin left his coat at five to nine, and by ten past he was in seat A13. Put everybody where they say they were. One of them has left something out.',
        who: [
          { id: 'marguerite', name: 'Marguerite' }, { id: 'harriet', name: 'Miss Stagg' },
          { id: 'cosmo', name: 'Mr. Bellweather', short: 'Bellweather' }, { id: 'ignatius', name: 'Mr. Cole' },
          { id: 'barnaby', name: 'Mr. Crisp' }
        ],
        when: [{ id: 'int', name: 'The interval' }, { id: 'after', name: '9:20 to 9:34' }, { id: 'late', name: 'The Cabinet' }],
        where: [
          { id: 'front', name: 'Front of house', short: 'Front' }, { id: 'stage', name: 'Stage and wings', short: 'Stage' },
          { id: 'under', name: 'Under the stage', short: 'Under' }, { id: 'door', name: 'Stage door', short: 'Door' },
          { id: 'dock', name: 'Scene dock', short: 'Dock' }
        ],
        notes: [
          { by: 'Mr. Plum', text: 'Mr. Cole had his tea with me at the stage door, right through the interval.', is: ['at', 'ignatius', 'int', 'door'] },
          { by: 'Mr. Cole', text: 'At the brake, under the stage, from ten past nine until the lights went up.', is: ['all', [['at', 'ignatius', 'after', 'under'], ['at', 'ignatius', 'late', 'under']]] },
          { by: 'The door book', text: 'C.B., in at 9:20, out at 9:34. He was in the scene dock, looking at the box.', is: ['at', 'cosmo', 'after', 'dock'] },
          { by: 'Mr. Bellweather', text: 'In the circle for the interval, and in the bar all through the Cabinet, arguing about a shilling.', is: ['all', [['at', 'cosmo', 'int', 'front'], ['at', 'cosmo', 'late', 'front']]] },
          { by: 'Mr. Crisp', text: 'In the foyer, and then in the box office with the returns. The clock stamped them at 9:26. I never left the front.', is: ['all', [['at', 'barnaby', 'after', 'front'], ['stay', 'barnaby', 'int', 'after'], ['stay', 'barnaby', 'after', 'late']]] },
          { by: 'Marguerite', text: 'In the wings, holding the smallest Bramble by the ankles. Then in my place. Then at the doors.', is: ['all', [['at', 'marguerite', 'int', 'stage'], ['at', 'marguerite', 'after', 'stage'], ['at', 'marguerite', 'late', 'stage']]] },
          { by: 'Miss Stagg', text: 'In my corner when the Brambles went on, and in my corner until the lights went up.', is: ['all', [['at', 'harriet', 'after', 'stage'], ['at', 'harriet', 'late', 'stage']]] },
          { by: 'The dust in the passage', text: 'Somebody pushed the trolley along under the stage in the interval. One pair of feet.', is: ['count', 'under', 'int', 1] }
        ],
        answer: {
          'marguerite@int': 'stage', 'marguerite@after': 'stage', 'marguerite@late': 'stage',
          'harriet@int': 'under', 'harriet@after': 'stage', 'harriet@late': 'stage',
          'cosmo@int': 'front', 'cosmo@after': 'dock', 'cosmo@late': 'front',
          'ignatius@int': 'door', 'ignatius@after': 'under', 'ignatius@late': 'under',
          'barnaby@int': 'front', 'barnaby@after': 'front', 'barnaby@late': 'front'
        },
        doneText: 'In the interval, one of the five has nobody to speak for them.'
      },
      hints: [
        'Tap a statement to see which squares it is about. Most of them simply tell you where to put somebody.',
        'Fill in everything except the interval for Miss Stagg. Then read the last statement: somebody was under the stage in the interval.',
        'Marguerite: stage, stage, stage. Bellweather: front, dock, front. Mr. Cole: door, under, under. Mr. Crisp: front all night. Miss Stagg: under the stage in the interval, and then stage, stage.'
      ],
      solve: { do: 'clue:alibi_grid note:statements', all: 'Four of them have somebody to speak for them in the interval, or a stamp, or a shilling. The fifth told you where she was before, and where she was after. She did not say a word about the interval, and you did not notice.\n\nIt is Miss Stagg.' }
    },

    theory_tank: {
      title: 'Easter Saturday, 1906',
      spec: {
        kind: 'deduce',
        title: 'What happened in 1906',
        prompt: 'You have the drawing, the inquest and the catch. Say what happened.',
        lines: [
          'The lid of the tank should have opened with {need} pounds on the lever.',
          'That night there were {load} pounds on it.',
          'The weights were changed by {who}, who wanted the wait to be longer.',
          'The man who built the tank, {other}, was never called to the inquest.',
          'And the girl under the lid was the sister of {sis}.'
        ],
        blanks: {
          need: { t: 'what', a: 'four' }, load: { t: 'what', a: 'eight' },
          who: { t: 'who', a: 'zephyrin' }, other: { t: 'who', a: 'cole' }, sis: { t: 'who', a: 'harriet' }
        },
        words: [
          { id: 'two', text: 'two', t: 'what' }, { id: 'four', text: 'four', t: 'what' },
          { id: 'eight', text: 'eight', t: 'what' }, { id: 'thirty', text: 'thirty', t: 'what' },
          { id: 'zephyrin', text: 'Zephyrin', t: 'who' }, { id: 'cole', text: 'Mr. Cole', t: 'who' },
          { id: 'harriet', text: 'Miss Stagg', t: 'who' }, { id: 'crisp', text: 'Mr. Crisp', t: 'who' },
          { id: 'cosmo', text: 'Mr. Bellweather', t: 'who' }
        ],
        doneText: 'It holds. It has held for six years, with nobody willing to say it out loud.'
      },
      hints: [
        'The first number is on Mr. Cole’s drawing. The second is on the hook in the crate: two weights, wired together.',
        'The tag on the wire is signed with a Z. The inquest says who was not called. And Lily Lamont had another name.',
        'Four, eight, Zephyrin, Mr. Cole, Miss Stagg.'
      ],
      solve: { do: 'clue:tank_why set:tank_known note:y1906', all: 'It was not the catch. The catch did exactly what it had been told to do. He put another four pounds on it, because he wanted the house to be frightened for thirty seconds longer.\n\nShe was Lily Stagg, and she was nineteen, and her sister was standing in the prompt corner with a watch.' }
    },

    theory_act: {
      title: 'The vanishing act',
      spec: {
        kind: 'deduce',
        title: 'What happened tonight',
        prompt: 'All of it, in order, in plain words.',
        lines: [
          'In the interval, under the stage, {who} hit Zephyrin with {what}.',
          '{who} took him along the passage on {thing}, and wound him up into seat A13 with {crank}.',
          'In the last act it was {who} in the cloak and the mask. The lift was set for {weight} pounds.',
          'While that was going on, the cues were called by {how}.',
          'And the reason was {why}.'
        ],
        blanks: {
          who: { t: 'who', a: 'harriet' }, what: { t: 'what', a: 'weight' },
          thing: { t: 'what', a: 'trolley' }, crank: { t: 'what', a: 'crank' }, weight: { t: 'what', a: 'w131' },
          how: { t: 'how', a: 'cylinder' }, why: { t: 'why', a: 'sister' }
        },
        words: [
          { id: 'harriet', text: 'Harriet Stagg', t: 'who' }, { id: 'cosmo', text: 'Cosmo Bellweather', t: 'who' },
          { id: 'cole', text: 'Ignatius Cole', t: 'who' }, { id: 'marguerite', text: 'Marguerite', t: 'who' },
          { id: 'crisp', text: 'Barnaby Crisp', t: 'who' },
          { id: 'weight', text: 'a seven-pound weight', t: 'what' }, { id: 'jemmy', text: 'the jemmy', t: 'what' },
          { id: 'trolley', text: 'the trolley', t: 'what' }, { id: 'crank', text: 'Mr. Cole’s old crank', t: 'what' },
          { id: 'w131', text: '131', t: 'what' }, { id: 'w182', text: '182', t: 'what' },
          { id: 'cylinder', text: 'a phonograph', t: 'how' }, { id: 'marg', text: 'Marguerite, from the wings', t: 'how' },
          { id: 'sister', text: 'her sister, and the tank', t: 'why' },
          { id: 'money', text: 'money', t: 'why' }, { id: 'billing', text: 'the top of the bill', t: 'why' }
        ],
        doneText: 'It holds, from one end to the other.'
      },
      hints: [
        'There is something in your bags, or in this building, for every gap. Start with the things: what was in the iron’s channel, what made the tracks, what turns the screw under A13.',
        'The lift was set for the person who rode on it, and one of the six cards out of the foyer has that number.',
        'Harriet Stagg, a seven-pound weight, the trolley, Mr. Cole’s old crank, 131, a phonograph, and her sister.'
      ],
      solve: { do: 'clue:solution set:solved_it', all: 'It holds. There is not one piece of it that the two of you have not had in your hands tonight.\n\nIt was Harriet Stagg in the mask. She has been bringing you lamps and cups of tea ever since.\n\nAnd there is not one piece of it, as Sergeant Brill will tell you, that a good barrister could not explain away before lunch.' }
    }
  };

  // ================================================================ NOTES
  S.notes = {
    running: { title: 'The second house', text: '7:25 · The half. The company is in.\n8:00 · Overture, Little Freddo, the Dancing Dollies, the Great Bellweather.\n8:50 to 9:10 · INTERVAL.\n9:12 · The Aerial Brambles.\n9:36 · Zephyrin. The Vanishing Act.\n10:30 · The iron comes down.' },
    cues: { title: 'The Cabinet, cue by cue', text: '1 · Lime up, band in.\n2 · Doors open.\n3 · Pistol, dark. (Struck out on Thursday.)\n4 · Doors to.\n5 · Doors open.\n6 · Lime to the back of the house.\n7 · Band out, lights up.' },
    weights: { title: 'What everybody weighs', text: 'Marguerite · 121\nMiss Stagg · 131\nMr. Bellweather · 158\nMr. Cole · 174\nZephyrin · 182\nMr. Crisp · 203' },
    statements: { title: 'Where everybody was', text: 'In the interval, 8:50 to 9:10:\nMr. Cole, having tea with Mr. Plum at the stage door. Mr. Bellweather, up in the circle. Mr. Crisp, in the foyer. Marguerite, in the wings, holding a Bramble.\nMiss Stagg, under the stage.' },
    method: { title: 'How the Cabinet works', text: 'Two mirrors swing in and meet in the middle, so that the box looks empty. Behind them there is room for one person with their elbows in.\nThe lift takes that person down to the trap room. It goes gently, if the counterweight is set to what they weigh.\nFrom there the passage runs under the stalls to a little door by the bar. Fifty-one seconds.' },
    y1906: { title: 'Easter Saturday, 1906', text: 'Miss Lily Lamont, in the Sealed Aquarium. Her real name was Lily Stagg, and she was nineteen.\nThe catch on the lid was made to open with four pounds on the lever. Zephyrin put on eight, for thirty seconds more.\nThe inquest took four minutes. “No blame attached to anyone.” Mr. Cole, who built it, was never called.' }
  };

  // ================================================================ CLUES
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  function lieC(npc, title, text) { return { title: title, kind: 'lie', npc: npc, text: text }; }
  function thing(title, icon, text, nouns) { var c = { title: title, kind: 'thing', icon: icon, text: text }; if (nouns) c.nouns = nouns; return c; }
  function word(title, text, npc) { var c = { title: title, kind: 'word', text: text }; if (npc) c.npc = npc; return c; }
  function timeC(title, text, npc) { var c = { title: title, kind: 'time', text: text }; if (npc) c.npc = npc; return c; }
  S.clues = {
    'person:dot': person('dot', 'Fourteen. Programs, oranges and the lost property tray. She has watched the act about two hundred times, through the round window in the stalls door.'),
    'person:cosmo': person('cosmo', 'The Great Bellweather: cards, doves and a borrowed watch. He has been fourth on this bill since 1906, and he minds.'),
    'person:barnaby': person('barnaby', 'He runs the Marigold, and he owes money to most of Candlewick Street. He hired the two of you on the same Tuesday.'),
    'person:brill': person('brill', 'Sergeant of police, D Division. He has been at a fire in a tallow warehouse since ten o’clock, and smells of candles.'),
    'person:harriet': person('harriet', 'The stage manager. She calls the cues, and she knows where everything in the building is.'),
    'person:marguerite': person('marguerite', 'She opens the doors of the Cabinet, and has for three years. Something has frightened her.'),
    'person:ignatius': person('ignatius', 'He built the lift, and he looks after everything in the building that moves. Deaf in the left ear.'),
    'person:plum': person('plum', 'Stage doorkeeper for twenty-two years. He writes down everybody who goes in or out. The cat is called Bellows.'),

    lie_harriet_prompt: lieC('harriet', 'She left out cue three', 'Miss Stagg gave you tonight’s cues by heart: one, two, four, five, six, seven. There is no three, because it was cut on Thursday. But the voice behind the flat tonight called “Three.”'),
    lie_cosmo_circle: lieC('cosmo', 'He says he never left the circle', 'He brushed his left sleeve while he said it, and there is whitewash on the sleeve. There is no whitewash in the circle.'),
    lie_marguerite_noticed: lieC('marguerite', 'She says that nothing was different', 'She looked at her own right hand while she said it, and then she hid it under the shawl.'),
    lie_barnaby_books: lieC('barnaby', 'He says the Marigold does nicely', 'He shut the ledger while he said it, and kept both hands flat on top.'),
    lie_cole_1906: lieC('ignatius', 'He says nothing he built ever failed', 'He put his hand flat on his apron to say it, and the hand was shaking. It never shakes.'),
    lie_plum_book: lieC('plum', 'He says nobody came in or out', 'He said it to the cat. He looks you in the eye about everything else.'),

    program: thing('What the program promises', 'paper', 'The Cabinet is seen to be empty, and Zephyrin returns by the doors at the back of the stalls. “Patrons are asked not to go and look for him first.”'),
    nobody_came: timeC('Nobody behind the doors', 'At twenty-one minutes to ten the two doors were pulled open, in the limelight, in front of the whole house. There was nobody there.'),
    sleeper: thing('A man asleep in the front row', 'spot', 'He was in seat A13 before the act began, with a hat over his face. Everybody else has gone home, and he is still there.'),
    still: thing('He is not breathing', 'spot', 'Through the opera glasses, from the circle: a white shirt front, under a silk hat. It does not go up and down.'),
    a13_dot: word('A13 is never sold', 'It has had RESERVED on it since before Dot came. When she asked who it was reserved for, Mr. Crisp said, “The past,” and gave her a peppermint.', 'dot'),
    a13_plan: thing('One seat inked over', 'plan', 'On the plan of the house every seat has its number, except one. A13 has been inked over.'),
    half_house: thing('Four hundred and eleven in', 'ticket', 'The stubs on the ticket rack, counted twice. Four hundred and eleven people came in by the front doors tonight.'),
    dot_count: word('Four hundred and eleven out', 'Dot drops a dried pea in a jug for everybody who goes home. Tonight there are four hundred and eleven peas.', 'dot'),
    one_over: thing('One too many', 'ticket', 'Four hundred and eleven people came in, and four hundred and eleven went home. So the man in A13 did not come in by the front doors.'),
    dot_door: word('The little door never opened', 'Every night he comes out of the little door by the bar, takes off his hat to Dot, and says, “Evening, Dorothy.” Tonight she stood there waiting, and he did not come.', 'dot'),
    bar_door: thing('The bolt is still shut', 'key', 'There is a papered door beside the bar. Zephyrin comes out of it on every other night. Tonight nobody has drawn the bolt.'),
    dot_shorter: word('He was shorter tonight', 'Every night his hat touches the gold line inside the Cabinet. Tonight, Dot says, there was a hand’s breadth of dark above it. She told Mr. Crisp, who told her not to be a goose.', 'dot'),
    cloak_ticket: timeC('His coat, left at 8:55', 'Cloakroom ticket 13, with a Z on the back. Zephyrin left his coat with Dot at five minutes to nine, in the interval, and never came back for it.'),
    lost_box: thing('The lost property tray', 'box', 'Nine single gloves, two pairs of spectacles, a tin soldier, four umbrellas, a set of teeth, a bent hat pin, and a little brass wheel with twelve teeth that turned up in May.'),
    machine: thing('The weighing machine', 'scales', 'It prints your weight on a card in violet ink, with no name. The whole company stepped on it tonight, for Mr. Crisp’s sweep.'),
    weight_131: thing('What everybody weighs', 'card', 'Marguerite 121, Miss Stagg 131, Mr. Bellweather 158, Mr. Cole 174, Zephyrin 182, Mr. Crisp 203.'),
    returns: timeC('The returns, stamped 9:26', 'Mr. Crisp was in the box office, adding up the night’s money. The clock stamped the page at 9:26.', 'barnaby'),
    bills: thing('Three towers of bills', 'paper', 'Gas, printer, band. The band has not been paid since August. Under them is a letter from the Candlewick Street Syndicate, offering to buy the Marigold and pull it down.'),
    sawdust: thing('Sawdust in the fire buckets', 'bucket', 'Six buckets marked FIRE, and not a spoonful of sand in them. Sand puts a fire out. Sawdust feeds it.'),
    scrap_receipt: thing('A scrap man’s receipt', 'paper', 'Fire sand, a gas table, brass hand rails and brass stair edges, sold out of the Marigold on Monday for four pounds eleven. Signed, B. Crisp.'),
    crisp_truth: word('He has been selling the theater', 'The sand, the brass, the spare gas table: Mr. Crisp has been selling the inside of the Marigold to pay the band. Without Zephyrin he cannot open on Monday at all.', 'barnaby'),
    crisp_night: timeC('Mr. Crisp stayed out front', 'He shook hands in the foyer in the interval, and was in the box office from five past nine, adding up, until the house began to murmur.', 'barnaby'),
    crisp_1906: word('“We do not discuss 1906”', 'There was an inquest, there was a verdict, and on the Monday they opened. That is all that Mr. Crisp will say.', 'barnaby'),
    why_hired: word('Two letters in the same post', 'Mr. Crisp had two letters on the same Tuesday, one for each job, and neither of them asked about the wages. Both were written on the back of the same old handbill.', 'barnaby'),
    shilling: thing('A bent shilling', 'coin', 'It was in the till behind the bar, bent like a saucer. On the slate: “9:35. Mr. B. One bent bob. Argued 20 min.”'),
    cosmo_bar: timeC('The argument in the bar', 'From twenty-five to ten until five to, Mr. Bellweather was arguing with the barman about a shilling, in front of eight people. That is all through the Cabinet.', 'cosmo'),
    cosmo_study: word('He cannot see how it is done', 'Mr. Bellweather has watched the Cabinet from the circle for nine nights. He is sure that it is not the floor.', 'cosmo'),
    cosmo_truth: word('He was in the scene dock', 'At twenty past nine he went in by the stage door, and stood for fourteen minutes looking at the Cabinet from ten feet away, with his hands behind his back. He never touched it.', 'cosmo'),
    cosmo_promise: word('Marguerite asked him for a way out', 'On Friday she asked Mr. Bellweather whether a girl could get out of an engagement. He said, “Not in this profession.” She said that she would do anything.', 'cosmo'),
    cosmo_1906: word('He was there in 1906', 'Mr. Bellweather was in the prompt corner on the night of the tank. She was under for longer than she had ever been, and Zephyrin stood with his arms out, waiting for the house to get louder.', 'cosmo'),
    dove_case: thing('Mr. Bellweather’s notebook', 'book', 'Nine nights of measurements, all guessed from the circle, and a great many question marks. He wanted to know how the Cabinet worked, and he had not found out.'),
    whiting_source: thing('Whitewash in the scene dock', 'paint', 'The wall there comes off on anybody who goes near it. It is on everybody backstage. It ought not to be on anybody who stays out front.'),
    door_book: thing('The signing-in book', 'book', 'Cole 7:05, Stagg 7:08, Dowd 7:14, Bellweather 7:21, Gladwell 7:40, Crisp 7:52. And between the lines, very small: C.B., in 9:20, out 9:34.'),
    plum_truth: word('A shilling at the stage door', 'Mr. Bellweather gave Mr. Plum a bent shilling, to let him in at twenty past nine and say nothing. He only stood and looked. Mr. Plum could see him from his chair.', 'plum'),
    plum_page: thing('A page kept in a tobacco tin', 'paper', 'Easter Saturday, 1906, out of the stage door book. L. Stagg, in at 6:40. There is nothing in the column marked OUT. Mr. Plum never had the heart to rule her off.'),
    bellows: word('The cat sits on one shelf', 'Bellows will sit on the parcel shelf by the stage door, and nowhere else. There is no sun on it, and no stove near it.', 'plum'),
    cat_tube: thing('The warm pipe behind the shelf', 'tube', 'The pipe from the cash railway runs along behind the parcel shelf, and it is as warm as toast. That is why the cat sits there.'),
    keys: thing('Three empty nails', 'key', 'FRONT is on Mr. Crisp’s chain. DRESSING 1 was on Zephyrin’s. TANK has been gone since 1906.'),
    lily_bill: thing('The bill behind the bill', 'poster', 'Easter week, April 1906. ZEPHYRIN presents the SEALED AQUARIUM, with MISS LILY LAMONT. “She is locked in, and the water is real.”'),
    lily_truth: thing('Lamont was for the bill', 'paper', 'In the stage door book Lily Lamont signed her own name. L. Stagg.'),
    sisters: thing('Two people in a photograph', 'film', 'Easter 1906. A girl of nineteen stands beside Zephyrin, laughing. Beside her is Miss Stagg, six years younger, turning in the label at the back of the girl’s collar.'),
    harriet_sister: word('Lily was her sister', 'She was nineteen. On Easter Saturday, 1906, at the second house, the lid of the tank did not come up. Miss Stagg mopped the stage. On the Monday they opened, with a clown.', 'harriet'),
    sampler: thing('A marigold in green silk', 'thread', 'It says L S, 1899, AGED 12. It is in Miss Stagg’s workbox, with three yards of the same green silk still on the card.'),
    crate_label: thing('A label for Hull', 'paper', '“HULL PARAGON. TO BE CALLED FOR. SUNDAY GOODS.” The pencil is pressed very hard, and the label is tied on with green silk. But the tank is billed to be here on Monday.'),
    tank_truth: thing('Two weights on one hook', 'tank', 'The catch from the Sealed Aquarium, wrapped in a rag in the crate. There are two four-pound weights on the lever, wired together, and a tag: “30 SEC. MORE. Z.”'),
    tank_drawing: thing('Four pounds, not to be altered', 'plan', 'Mr. Cole’s drawing of the tank, March 1906. The lid opens with four pounds on the lever. He boxed that, and underlined it.'),
    drawing_gone: thing('One drawing is missing', 'plan', 'Every drawing that Mr. Cole ever made is pinned up over his bench, except the one from the spring of 1906. There are four pinholes where it used to be.'),
    inquest: thing('“No blame attached to anyone”', 'paper', 'The inquest on Miss Lily Stagg, 19, known as Lily Lamont. It took four minutes, and it blamed the catch. Mr. Cole, who built it, was never called.'),
    tank_why: word('Thirty seconds more', 'The catch worked. Zephyrin had put eight pounds on it where there should have been four, so that the house would be frightened for longer.'),
    cole_truth: word('He took the weights off himself', 'In 1906 Mr. Cole found eight pounds on the lever, where there should have been four. He locked them in the crate and told nobody, because nobody asked.', 'ignatius'),
    cole_sets: word('The cage is set at the half', 'At 7:25 Mr. Cole loads the cage to Zephyrin’s weight and chalks the number on the outside. After that nobody touches it.', 'ignatius'),
    cole_tea: timeC('Mr. Cole’s tea', 'From ten to nine until ten past, every night, Mr. Cole has his tea with Mr. Plum at the stage door. So in the interval there was nobody at work under the stage.', 'ignatius'),
    cole_chalk: word('Not his chalk', 'Mr. Cole only ever uses blue. The 182 on the cage is in white. Somebody rubbed out his number, and wrote it in again.', 'ignatius'),
    cole_hands: word('A line of pencil in the box', '“ELBOWS IN. BREATHE THROUGH YOUR NOSE. COUNT TEN. I AM RIGHT HERE.” It is inside the top rail of the Cabinet, where nobody would ever see it. Mr. Cole never rubbed it out.', 'ignatius'),
    cabinet_bought: word('Zephyrin did not invent the Cabinet', 'It came on a cart, in 1907, in eleven pieces, and Mr. Cole put it together. Whoever made it had hung the bottom hinges upside down.', 'ignatius'),
    cabinet: thing('The Cabinet', 'cabinet', 'A black box on casters, with two doors, a gold line round the inside, and two mirrors on hinges.'),
    hinge: thing('An upside-down hinge', 'tool', 'The bottom hinge on the Cabinet’s left-hand door is upside down. There is only one person alive who hangs a hinge like that.'),
    mirror_angle: thing('A bright line in the box', 'mirror', 'In the flip-book, just before the doors shut, there is a hairline of light down the middle of the Cabinet. It is the edge of a sheet of glass.'),
    mirror_set: thing('The mirrors meet in the middle', 'mirror', 'Set properly, the two mirrors make the box look empty. Behind them there is room for one person with their elbows in.'),
    method: thing('How the Cabinet works', 'plan', 'Behind the mirrors, down the lift, along the passage, up four steps, and out by the little door beside the bar. Anybody could do it who knew the cues, and weighed what the lift was set for.'),
    height: thing('His hat touched the line', 'film', 'On Thursday, in the flip-book, the top of his hat touches the gold line. Tonight there was a hand’s breadth of dark above it.'),
    ring_film: thing('A ring under the glove', 'ring', 'In the flip-book there is a lump on the little finger of his left glove, where he has a ring on underneath.'),
    no_ring: word('The hand had no ring on it', 'He gives Marguerite his hand to step up into the box, and every night the ring pinches her. Tonight it did not, and the hand was small.', 'marguerite'),
    marguerite_truth: word('She knew that it was not him', 'Marguerite shut the doors on somebody else tonight, and she knew it. She told nobody, because they would have asked her why she was glad.', 'marguerite'),
    marguerite_fear: thing('What Marguerite is afraid of', 'paper', 'On Monday she is to go in the Sealed Aquarium. A girl has already drowned in it.'),
    marg_wings: timeC('Marguerite was in the wings', 'All through the interval she was holding the smallest of the Brambles by the ankles, while he did his bends. Then she stood in her place.', 'marguerite'),
    monday_bill: thing('Next week’s bill', 'poster', '“From Monday, MISS MARGUERITE in THE SEALED AQUARIUM.” In the margin somebody has written “No,” so hard that the pencil went through. Under it, rubbed out: “Not again.”'),
    harriet_monday: word('She told him to his face', 'The “No” is Miss Stagg’s. On Friday, down in the workshop, she told Zephyrin that Marguerite cannot swim. He said that it would keep her mind on her work.', 'harriet'),
    cue_sheet: thing('The cue sheet', 'paper', 'Seven cues for the Cabinet, from 9:36 to 9:40, in neat hard pencil. Number three, the pistol, has a line through it, and “Thurs.”'),
    cut_bars: thing('Sixteen bars, cut', 'music', 'On Thursday the pistol shot was cut from the Cabinet, and sixteen bars of music with it. It is marked on the first fiddle’s part.'),
    cue_three: timeC('Somebody called cue three', 'Tonight the voice behind the flat said, “Three. Pistol, dark.” There is no pistol. The lamp on that switch is an empty socket with no wire on it.'),
    thud: timeC('Something fell at cue one', 'As he put out his arms, something heavy dropped on the stage. The drummer covered it with a roll.'),
    cut_cue_called: thing('The voice on the cylinder', 'wave', 'It is Miss Stagg, calling the whole of the Cabinet, with cue three still in it. Tonight’s cues came out of a machine.'),
    harriet_cw: word('“It went down beautifully”', 'Miss Stagg says that the lift went down beautifully tonight. She says that one can tell, from the corner.', 'harriet'),
    harriet_weight: word('She will not have the lift blamed', 'People will say that the machine failed, Miss Stagg says, and it did not. She wants that written down.', 'harriet'),
    harriet_cabinet: word('She gave him her word', 'Miss Stagg has known for five years how the Cabinet works. She swore not to tell, and she will not. But she has not locked it up.', 'harriet'),
    harriet_us: word('She saw the Marvells', 'In the spring of 1906 Lily took her to the Alexandra to see your act. “They never look at each other,” Lily said. “They don’t have to.”', 'harriet'),
    harriet_cornered: word('She made the cylinder for you', 'Miss Stagg recorded it on Wednesday, so that the new assistant could learn the run. She did not say who played it tonight.', 'harriet'),
    marvells_known: word('He remembers the Marvells', 'Two Hands, One Mind, in gold on a tin trunk. Mr. Bellweather knows who the two of you were, and that you stopped in the middle of a season.', 'cosmo'),
    counterweight: thing('The cage weighs 131', 'scales', 'It says 182 on the outside. Tonight the lift was set for somebody who weighs a hundred and thirty-one pounds.'),
    chalk: thing('A stub of white chalk', 'chalk', 'It was on the floor by the cage. The 182 on the cage is in white. Everything else that Mr. Cole has labeled is in blue.'),
    lift: thing('The lift', 'lift', 'It works by a counterweight. If the brass in the cage weighs what you weigh, you go down slowly, without a sound.'),
    brake: word('It came down light', 'Mr. Cole takes the last foot of the fall on the brake, and every night it pushes back. Tonight there was no push. “It came down as light as a hat.”', 'ignatius'),
    brake_wear: thing('A shiny brake shoe', 'lever', 'The leather on the brake has been slipping. It was braced for something heavy, and what came down was not.'),
    weights_short: thing('An empty slot', 'weight', 'Mr. Cole’s box has a slot for every weight, and the seven-pound one is empty. Somebody has dusted it.'),
    weight: thing('The weight under the iron', 'weight', 'A seven-pound weight, in the channel between the fourth footlight and the fifth. That is what the iron came down on. There are four gray hairs on one corner.'),
    trolley: thing('Tracks in the passage', 'trolley', 'Mr. Cole sweeps the passage at the half. Since then somebody has pushed the trolley along it toward the stalls, and back. It was heavy going, and light coming home.'),
    iron_jam: thing('The iron is standing on something', 'curtain', 'The safety curtain came down at half past ten and stopped two inches short. There is no other way through from the stage to the stalls.'),
    winch_short: thing('A wheel is missing from the winch', 'gear', 'The slow gear would lift the iron, but it wants a little wheel with twelve teeth. It has been missing since May.'),
    winch: thing('The slow gear works', 'gear', 'The iron can be lifted now, if there is somebody to wind, and somebody on the house side to ease it off.'),
    pin_rail: thing('Everything in blue chalk', 'rope', 'Mr. Cole labels every rope on the fly floor in small hard capitals. He does it in blue, because it does not show from the front.'),
    gas_table: thing('The gas table', 'tap', 'Every light in the building is worked from the prompt corner, even the limelight up in the circle.'),
    body: thing('The man in seat A13', 'body', 'It is Zephyrin. He was hit once, behind the ear, with something that had a corner on it. He had been in that seat since before his own act began.'),
    pockets: thing('What was in his pockets', 'ticket', 'Half of cloakroom ticket 13, a gold pencil, a cigar case, and a clean pair of white gloves, size nine. A signet ring on his left hand. An empty key chain.'),
    seam: thing('A line in the carpet', 'spot', 'There is a cut in the carpet, dead straight, all the way round seat A13. A draft comes up through it.'),
    brill_body: word('What the sergeant says', 'He was hit once, from behind, with something small and heavy. He had been dead since about nine o’clock, and he was moved afterward.', 'brill'),
    props_hat: thing('The wrong hat', 'hat', 'The hat over his face is two sizes too small for him. Inside it somebody has painted 41, BASKET.'),
    basket: thing('Basket 41', 'basket', 'A property basket in the prompt corner. The list on the lid says that there are twelve hats in it.'),
    basket_hat: thing('One hat short', 'hat', 'There are eleven hats in basket 41, and there ought to be twelve. One of the eleven smells of lavender water, and has a brown hairpin caught in the lining.'),
    own_hat: thing('His own hat never went out', 'hat', 'It is on its block in his dressing room, bone dry, with GLADWELL in the band and the brush laid square beside it. Whatever was in the Cabinet tonight, it was not wearing this.'),
    greasepaint: thing('A stick two shades too pale', 'paint', 'Zephyrin uses number 9. There is a number 5 on his table that has been used once, wiped, and put back in line with its cap on.'),
    glove: thing('A white glove, mended in green', 'glove', 'A man’s glove for a small right hand, with white dust ground into the palm. It was lying in the passage, just past the shutter. The split seam has been mended in green silk.'),
    trunk: thing('The other cloak', 'cloak', 'In his locked trunk there is a second cloak with a trodden, dusty hem, a mask that smells of lavender water, and one small white glove for a left hand.'),
    tool_wall: thing('Two empty shapes on the wall', 'tool', 'Every tool in the workshop has its shape painted behind it. A jemmy is missing, and it is on the bench. The other thing that is missing is a long crank, and its name is A13.'),
    alibi_grid: thing('Nobody can speak for Miss Stagg', 'grid', 'In the interval Mr. Cole was with Mr. Plum, Mr. Bellweather was in the circle, Mr. Crisp was in the foyer, and Marguerite was in the wings. And somebody was under the stage, with the trolley.'),
    a13_known: word('The Vanishing Patron', 'Seat A13 was a trick, in 1905. You turn a crank in the passage, and the seat goes down through the floor with whoever is in it. Miss Stagg used to turn the crank.', 'ignatius'),
    crank: thing('A13 goes up and down', 'gear', 'The crank still works. The seat stops at exactly the height of the trolley. That is how he got into it without coming through a door.'),
    forty_why: word('Twelve weeks at York', 'The forty pounds paid for the nursing home. The Benevolent Fund never sent anybody a penny.'),
    solution: thing('The whole of it', 'solve', 'In the interval, under the stage, Harriet Stagg hit Zephyrin with a seven-pound weight. She took him along the passage on the trolley and wound him up into A13. Then she put on his other cloak, set the lift for herself, and did his act, while a phonograph called her cues.')
  };

  // ================================================================ HOLDS
  S.holds = {
    tube: {
      parts: ['blow', 'plug'], if: '!tube_open', do: 'set:tube_open sfx:whistle',
      all: {
        A: 'The whistle at the far end stops. There is a breath, and then a voice in your ear, as close as a hat.\n\n“Prompt corner,” it says.\n\nYou have not heard {B} say anything for five years. You had an answer ready for this.\n\n“Front of house,” you say.',
        B: 'The whistle shrieks once and stops, and somebody at the other end draws breath.\n\n“Prompt corner,” you say, because that is what you are.\n\nThere is a pause about as long as a train.\n\n“Front of house,” says {A}.'
      }
    },
    carrier: {
      parts: ['load', 'lever'], if: '!rail_open', do: 'set:rail_open clue:cat_tube sfx:whoosh',
      all: {
        A: 'The pipe coughs, and shakes, and takes a long breath. The brass carrier goes out of your hand with a thump, and you hear it rattle away through the wall, round two corners and under a stage.\n\nIt was put in to send the takings to the stage door. Now it will send anything that fits in a carrier.',
        B: 'A little gas engine turns over twice behind the wall, and catches. The pipe gets warm. Then something comes down it like a train, and a brass carrier lands in the cradle with a thump that lifts the cat four inches off the shelf.\n\nHe comes down again in exactly the same place, and tucks his paws in. The pipe runs right along behind him, as warm as a teapot. So that is why.'
      }
    },
    limelight: {
      parts: ['aim', 'gas'], if: 'ch>=1 !lime_lit', do: 'set:lime_lit ch:2 sfx:gaslight',
      all: {
        A: 'The jet sighs, and you put a match to it, and the lime catches, and whitens, and begins to hum. You swing it down over the rail, across row after row of empty red seats, until it comes to the front one. You hold it there.\n\nHe is sitting in the middle of it. The light is so white that you can see the creases in his shirt. It is full on him, hat or no hat, and anybody alive would put up a hand.\n\nHe does not put up a hand.',
        B: 'The gauge comes up off its stop, and forty feet of hose go stiff, one after another.\n\nYou stand with your ear to the tube. There is the hum of the lime, a long way off. Then there is nothing at all, for so long that you say {A}’s name.\n\n“I’m here,” says {A}. “I’m going down to him.”'
      }
    },
    grating: {
      parts: ['reach', 'push'], actor: 'reach', if: 'ch>=3 !grate_done', do: 'set:grate_done give:white_glove clue:glove sfx:slide',
      all: {
        A: 'You lie on your face in the orchestra pit with your arm down a hole, and feel about. Dust. A hairpin. Stone.\n\nThen something comes along the floor out of the dark, on the end of a stick, and stops against your fingers. It is soft. It is a glove.\n\nWhile you are down there you feel along under the iron as well. It is not caught at either end. It is standing on something in the middle, between the fourth footlight and the fifth.',
        B: 'You lie in the passage with your cheek on the stones, and push the white thing away from you, an inch at a time, toward the square of gray light.\n\nA hand comes down into the light. There is ink on one finger, and across the back there is an old burn from a limelight in Leeds. You would know it anywhere. It feels about, and finds the thing, and closes on it.\n\n“It’s a glove,” says {A}’s voice, through the grating, quite close. “It’s tiny.”'
      }
    },
    iron: {
      parts: ['winch', 'bar'], if: 'ch>=3 winch_mended !iron_up', do: 'set:iron_up ch:4 bothgo:stage sfx:gate',
      all: {
        A: 'You get the bar under the edge, between the fourth footlight and the fifth, and lean on it with everything you have.\n\nThe iron groans. It goes up by the thickness of a coin, and then a hand, and light comes out from under it all along the floor. Then there are boots. Then the whole stage is there, lit, with three people standing on it, looking at you as if you had come up through the floor of a chapel.\n\nSomebody is coming down the fly ladder backward. {B} stops, with one foot on the boards and one on the bottom rung.\n\n“You’re limping,” says {B}.\n\n“It’s raining,” you say.\n\nIt will have to do, because everybody is watching, and somebody is hammering on the street doors.',
        B: 'You lean on the handle, and the little wheel with twelve teeth takes the weight, and the iron goes up. You put the pawl in, and come down the fly ladder backward, looking at your boots, because it gives you something to look at.\n\nThen you have to turn round.\n\n{A} is standing in the front of the house with an iron bar, and soot on the forehead, and the weight on one foot.\n\n“You’re limping,” you say.\n\n“It’s raining,” says {A}.\n\nIt will have to do, because everybody is watching, and somebody is hammering on the street doors.'
      }
    },
    seat: {
      parts: ['crank', 'watch'], actor: 'watch', if: 'ch>=4 brill_met !clue:crank', do: 'clue:crank sfx:dial',
      say: 'Under your hand, seat A13 gives a little grunt and begins to sink. It goes down through the carpet with its arms out, quite slowly, like somebody in an elevator pretending not to mind. The square of carpet goes with it.\n\nThen there is a hole in the front row, and a draft. A long way down, holding a crank and looking up, is {them}.\n\n“Well,” says {them}. “That’s how he got a seat.”',
      them: 'Round it goes, as easy as a mangle. Over your head a square of light opens, and down through it comes a theater seat, all by itself, in red plush. It stops in front of you at exactly the height of the trolley.\n\nIn the hole where it was, upside down, is {me}’s face.\n\n“Well,” you say. “That’s how he got a seat.”'
    },
    act: {
      parts: ['step', 'brake'], if: 'ch>=5 bar_set ph_wound !act_done', do: 'set:act_done bothgo:stage sfx:hush',
      all: {
        A: 'Marguerite shuts the doors on you. It is as dark as it ever was.\n\n{@harriet}“Stand by,” says the horn, a long way off. {@harriet}“One. Lime up, band.” Mr. Bellweather comes in on the pit piano, exactly on the beat.\n\n{@harriet}“Two. Doors open.” And there is the light, white and hot, and nine hundred seats, and a policeman. You put out your arms.\n\n{@harriet}“Three. Pistol, dark,” says the horn.\n\n{@harriet}“There is no cue three,” says Miss Stagg.\n\nShe says it out loud, from the side of the stage, the way you would put a child right about a sum. {@harriet}“It was cut on Thursday,” she says. And then she hears herself.\n\nThe piano goes round again. Sixteen bars is a very long time. Nobody moves.\n\n{@harriet}“Four. Doors to,” says the horn. Marguerite shuts them, because that is her job. Elbows in. You swing the glass, and the floor goes out from under you, as gently as a breath.\n\n{B} is at the bottom, with both hands on the brake. There is time for one look.\n\n“I’m right here,” says {B}.\n\n“I know you are,” you say, and run.\n\nForty yards of passage, on this ankle. Four steps, and the little door by the bar. There is nobody there to take your hat off to. You say it anyway. “Evening, Dot.”\n\nThen the two doors open in front of you, and you walk into the light with your arms out.\n\nNobody claps. Nobody is even looking at you. Every face in the theater is turned the other way, and they are all looking at Harriet Stagg.\n\n{@harriet}“Band out, lights up. Thank you, everybody,” says the horn, in the corner.',
        B: 'You stand in the dark with both hands on the brake.\n\n{@harriet}“Stand by,” says the horn, up above. {@harriet}“One. Lime up, band.” There is a piano. {@harriet}“Two. Doors open.” There is a line of white light all round the square over your head.\n\n{@harriet}“Three. Pistol, dark,” says the horn.\n\n{@harriet}“There is no cue three,” says somebody, out loud.\n\nIt is the same voice. That is what lifts the hair on your neck. It is the same voice, in two places at once.\n\n{@harriet}“It was cut on Thursday,” says Miss Stagg. After that there is only the piano, going round again.\n\n{@harriet}“Four. Doors to.” And the line comes alive under your hand: a hundred and forty pounds. You let it run. You take the last foot of it on the brake, and it pushes back, the way it should, and you bring it down like a cup on a saucer. There is {A}, in a cloak, in the light of your lamp.\n\n“I’m right here,” you say. You had not planned to say anything.\n\n“I know you are,” says {A}, and runs.\n\nYou count. You cannot help it. At fifty-one you hear the two doors go, at the back of the house.\n\nWhen you come up the trap steps, {A} is standing in the limelight at the far end of the stalls, with both arms out, and nobody is looking. They are all looking at Harriet Stagg.\n\n{@harriet}“Band out, lights up. Thank you, everybody,” says the horn, in the corner.'
      }
    }
  };

  // ================================================================ OPENINGS
  S.onStart = 'Saturday, the second house, and the Marigold smells of gas, oranges and wet wool.\n\nYou have been front of house here for four days. You count the tickets, and you keep the gallery off the circle stairs, and you have one real job, which comes round in about ten minutes. There are two doors behind you, at the back of the stalls. When the limelight swings off the stage and lands on them, you pull them open, and the great Zephyrin, who was shut in a box on the stage not a minute ago, walks in past you with his arms out.\n\nYou used to know somebody who could build a box like that. You know who built this one. You have known since October 1908.\n\nMr. Crisp knows nothing about it. He hired the pair of you on the same Tuesday, and he has put your old partner in the prompt corner, on the far side of the stage.\n\nThe two of you have not said good evening yet. {fx:crowd}';
  S.onJoin = 'Saturday, the second house, the prompt corner, and it smells of gas, hot glue and lavender water.\n\nYou are the assistant stage manager, and you are four days old. When a number is called, you put up the switch with that number on it. You do not come round the flat to see who is calling. Miss Stagg has told you that twice.\n\nOut on the stage, behind a cloth with marigolds on it, there is a black box on casters. You know it better than your own hands, because you made it, in a railway arch in Bermondsey, in the winter of 1905. In your inside pocket is a piece of paper that says what you got for it.\n\n{A} used to stand in the dark half of that box eight times a week, and trust you about the hinges. {A} thinks that it was stolen off a train.\n\n{A} is at the back of the stalls tonight, minding the doors. You have not said good evening yet.';

  S.chapters[0].intro = { A: 'The Aerial Brambles come off to what the Marigold calls applause, and Mr. Dovey turns over his music.', B: 'The Aerial Brambles come off past you, steaming like horses, and the smallest one stands on your foot.' };
  S.chapters[1].intro = {
    A: 'The house has gone home. What is left on your side of the iron is a dark theater, Mr. Crisp, Mr. Bellweather, Dot Sparrow with her jug of peas, and one man asleep in the front row.\n\nSomebody ought to talk to the prompt corner. There is a speaking tube in the office.',
    B: 'On your side of the iron there is a stage, a black box with nobody in it, and everybody who has ever worked with Zephyrin, all saying that he will turn up.\n\nBeside the gas table there is a brass tube that goes through to the front of the house. It has a whistle in the end, to stop people talking down it.'
  };
  S.chapters[2].intro = { A: 'You tie the hood where it is, so that the light will stay on him by itself, and you go down the circle stairs, holding the rail.', B: 'You leave the plug out of the tube. You do not say why, and nobody asks.' };
  S.chapters[3].intro = {
    A: 'Ten past twelve. Sergeant Brill is two miles away with a tallow warehouse on fire. He has sent word that nobody is to leave, and nothing is to be moved.\n\nSo nobody leaves. And somebody in this building put on a dead man’s cloak tonight, and walked down to the footlights, and held out their arms.',
    B: 'Ten past twelve, and nobody backstage has gone to bed. They sit about in their coats, and look at one another, and look away.\n\nWhoever was in that box tonight knew how it works. You can count the people who know on one hand, and you are one of the fingers.'
  };
  S.chapters[4].intro = { A: 'You have not been on a stage for five years. It is just as you left it: too bright, and full of nails.', B: 'There is nothing between the two halves of the building any more. You had got used to having three tons of iron to talk through.' };
  S.chapters[5].intro = { A: 'You take off your jacket, and hang it on the end of row B. You ask Marguerite whether you may borrow the cloak.', B: 'You take out your folding rule, which you do not need, and look at it, and put it back.' };
  S.chapters[6].intro = 'Twenty to seven in the morning. Candlewick Street is wet and gray, and there is a man at the corner of Pump Court selling coffee from a barrow.';

  // ================================================================ TRIGGERS
  S.triggers = [
    { id: 't_vanish', if: 'ch=0 doors_open', do: 'ch:1 clue:nobody_came sfx:bells2',
      all: {
        A: 'You take a handle in each hand, and the light lands on you, and you pull.\n\nWhat comes in is the foyer. Black and white tiles. A weighing machine. Somebody’s umbrella.\n\nYou have been told what to do about this part. Stand aside, look at the doorway, and count three. You count three. You count ten. The band gets to the end of its last eight bars, and plays them again, and then again. Somebody in the gallery starts to laugh, and by the sixth time round has stopped.\n\nNobody walks in.\n\nMr. Dovey brings the band off by hand. The house claps a little, because it has paid. Then it puts its coats on and goes home in the rain, four hundred people, hardly talking, past you and a girl with a jug of dried peas.\n\nAt half past ten the iron safety curtain comes down, as the law says it must. It stops two inches off the stage, with a bang that you feel in your teeth, and all the lights in the house go out.',
        B: '“Seven,” says the voice. “Band out, lights up. Thank you, everybody.” It says it exactly on time, just as if he had walked in.\n\nBut the band does not go out. It plays the last eight bars again, and then again. You know what that is. That is a band waiting for somebody who is not coming. You were on the wrong end of it once, in Grimsby.\n\nIt is some minutes before Miss Stagg comes round the end of the flat, putting a hairpin back. By then the stage is full of people asking one another where he is. The box is empty. He is not in the trap room, and he has not come in at the back of the house.\n\nAt half past ten she has the iron brought in, as the law says she must. It stops two inches short of the stage, with a bang that puts your lamp out. Mr. Cole takes his cap off, looks at it, and says a word that he has been keeping since 1897.'
      } },
    { id: 't_count', if: 'clue:half_house clue:dot_count !clue:one_over', do: 'clue:one_over',
      all: 'Four hundred and eleven in. Four hundred and eleven out.\n\nAnd a man in A13.\n\nNobody sold him that seat, because nobody sells that seat. Nobody counted him in at the front doors. So how did he get there, and how long has he been there?' },
    { id: 't_weigh', if: 'clue:counterweight clue:weight_131',
      all: 'A hundred and thirty-one pounds on the lift. And a card out of the foyer machine, with 131 on it in violet ink.\n\nIt is Miss Stagg’s.\n\nYou think of the lamp, and the kettle, and the loan of a cardigan if you are cold. There must be some other way to read it.' },
    { id: 't_theory_tank', if: 'clue:tank_drawing clue:inquest clue:tank_truth !theory:theory_tank', do: 'theory:theory_tank',
      all: 'The drawing says four. The hook says eight. The inquest says that nobody was to blame.\n\nYou have enough now to say what happened to Lily Lamont.' },
    { id: 't_theory_act', if: 'ch>=4 solved:alibi know_method clue:counterweight clue:weight_131 clue:cut_cue_called clue:glove clue:weight clue:crank clue:tank_why !theory:theory_act', do: 'theory:theory_act',
      all: 'A weight with a corner on it. A trolley. A seat that goes through the floor. A lift that was set for somebody else, and a voice in a machine.\n\nYou have all of it now. It only has to be said.' },
    { id: 't_brill', if: 'ch=4 iron_up', do: 'sfx:bell',
      all: 'Somebody is knocking on the glass of the front doors with the flat of a hand, steadily, the way a policeman knocks. Mr. Crisp goes to let him in.' },
    { id: 't_show_him', if: 'ch=4 brill_met solved_it forty !ch5', do: 'set:ch5 ch:5',
      all: 'Sergeant Brill hears the whole of it without writing anything down.\n\n@brill: I believe you. That is my trouble. I shall go to my inspector, and he will ask me how a woman of nine stone five shifted a man of thirteen stone, and I shall say, “On a trolley, sir.” He will ask me how she came to be in two places at once, and I shall say, “A phonograph.” And he will look at me.\n\n@brill: So show me. Do it again, here, now, with everybody in the building where I can see them. I’ll stand where the four hundred sat. And I won’t be watching the box.\n\nThere are three things to see to first. {A} has to be weighed. {B} has to load the counterweight. And somebody has to wind the phonograph.' }
  ];

  // ================================================================ GOALS
  // The last one in the list that is not done yet is the one the page puts forward.
  S.goals = [
    { id: 'g_wait', if: 'ch=0 isA', text: 'Wait for the limelight. {B} has to work the cue board first.', done: 'called' },
    { id: 'g_board', if: 'ch=0 isB', text: 'Work the cue board, in the prompt corner.', done: 'called' },
    { id: 'g_doors', if: 'ch=0 called', text: 'Open the two doors at the back of the stalls. That is {A}’s cue.', done: 'ch>=1' },

    { id: 'g_lime', if: 'ch=1 tube_open clue:one_over', text: 'Put a light on the man in A13: the limelight in the circle, and its gas in the prompt corner.', done: 'lime_lit' },
    { id: 'g_rail', if: 'ch=1 tube_open|ch=3 !rail_open', text: 'Get the cash railway going, so that you can send things across. One end is in the box office, and the other is by the stage door.', done: 'rail_open' },
    { id: 'g_count', if: 'ch=1', text: 'Find out about the man in the front row. Start with the ticket rack in the box office, and with Dot, in the foyer.', done: 'clue:one_over' },
    { id: 'g_tube', if: 'ch=1', text: 'Open the speaking tube. {A} blows down it in the office, and {B} takes out the plug in the prompt corner.', done: 'tube_open' },

    { id: 'g_hat', if: 'ch=2', text: 'Go down to seat A13, in the stalls, and take the hat off his face.', done: 'clue:body' },

    { id: 'g_forty', if: 'ch=4', text: 'There is a bill of sale in {B}’s inside pocket. Show it to {A}, when the two of you are in the same room.', done: 'forty' },
    { id: 'g_crank', if: 'ch=4 brill_met', text: 'Find out how he was put in A13. One of you goes to the iron screw in the trap room, and the other stands by the seat.', done: 'clue:crank' },
    { id: 'g_iron', if: 'ch=3', text: 'Raise the iron. Mr. Cole’s winch, on the fly floor, wants a wheel with twelve teeth.', done: 'iron_up' },
    { id: 'g_lily', if: 'ch>=3 ch<5 clue:lily_bill', text: 'Find out what happened to Lily Lamont in 1906.', done: 'clue:tank_why' },
    { id: 'g_voice', if: 'ch>=3 ch<5', text: 'Find out what is on the phonograph in the prompt corner.', done: 'solved:cylinder' },
    { id: 'g_how', if: 'ch>=3 ch<5', text: 'Find out how the Cabinet works. It is on the stage.', done: 'know_method' },
    { id: 'g_mask', if: 'ch>=3 ch<5', text: 'Find out who was in the Cabinet: weigh the counterweight in the trap room, and look at the cards in the foyer weighing machine.', done: 'clue:counterweight clue:weight_131' },
    { id: 'g_where', if: 'ch>=3 ch<5', text: 'Find out where everybody was in the interval, on both sides of the iron.', done: 'solved:alibi' },
    { id: 'g_seat', if: 'ch=3', text: 'Look at him properly, in seat A13.', done: 'clue:seam' },
    { id: 'g_brill', if: 'ch=4', text: 'Talk to Sergeant Brill, in the foyer.', done: 'brill_met' },
    { id: 'g_channel', if: 'ch=4', text: 'See what the iron was standing on. Look along its channel, on the stage.', done: 'clue:weight' },
    { id: 'g_theory', if: 'ch=4 theory:theory_act', text: 'Say what happened tonight, from beginning to end.', done: 'solved_it' },

    { id: 'g_wind', if: 'ch=5', text: 'Wind the phonograph in the prompt corner.', done: 'ph_wound' },
    { id: 'g_load', if: 'ch=5', text: 'Load the counterweight in the trap room for {A}. That is {B}’s job.', done: 'bar_set' },
    { id: 'g_weigh', if: 'ch=5', text: 'Weigh {A}, on the machine in the foyer.', done: 'held:own_card|bar_set' },
    { id: 'g_act', if: 'ch=5 bar_set ph_wound', text: 'Do the act: {A} in the Cabinet, on the stage, and {B} at the brake, in the trap room.', done: 'act_done' },
    { id: 'g_name', if: 'act_done', text: 'Say who it was, and how, and why.', done: 'confessed' },
    { id: 'g_tell', if: 'confessed', text: 'Decide what the two of you will tell Sergeant Brill.', done: 'ended' }
  ];

  // ================================================================ HINTS
  var RAIL_TIERS = ['You can talk. It would be better still if you could send each other things.', 'The cash railway runs from the box office to the parcel shelf by the stage door. It takes one of you at each end.', 'Be {A}, go to the box office, and *examine the cash railway*. Then be {B}, go to the stage door, and *examine the parcel shelf*.'];
  S.hints = [
    { id: 'h_board', if: 'ch=0 !called', tiers: ['The act is waiting for its cues, and the cues are backstage. Be {B}.', 'Be {B}, and work the cue board. Every switch has its number on it.', 'Be {B}, *examine the cue board*, and press 1, 2, 3, 4, 5 and 6, in that order.'] },
    { id: 'h_doors', if: 'ch=0', tiers: ['The limelight has come to the back of the stalls. That is {A}’s cue.', 'Be {A}, and open the two doors.', 'Be {A}, and *open the two doors*.'] },
    { id: 'h_tube', if: 'ch=1 !tube_open', tiers: ['There is still one way to talk through the iron. It is a brass tube, with an end on each side.', 'One end is in Mr. Crisp’s office, and wants blowing. The other is in the prompt corner, and has a plug in it. It takes both of you.', 'Be {A}, go up to the circle, go to the office, and *blow the speaking tube*. Then be {B}, in the prompt corner, and *examine the speaking tube*.'] },
    { id: 'h_count', if: 'ch=1 !clue:one_over', tiers: ['Did the man in the front row ever buy a ticket? Somebody counted them in, and somebody counted them out.', 'The stubs are on the ticket rack in the box office. Dot, in the foyer, counts the people who go home.', 'Be {A}. In the box office, *examine the ticket rack*. In the foyer, *talk to Dot*, and *ask Dot about the peas*.'] },
    { id: 'h_rail', if: 'ch=1 !rail_open', tiers: RAIL_TIERS },
    { id: 'h_lime', if: 'ch=1', tiers: ['You cannot take a flame down there. But there is a very big light in this theater, up in the circle.', 'The limelight is in the circle, and its gas is turned on from the gas table in the prompt corner. It takes both of you.', 'Be {A}, go up to the circle, and *examine the limelight*. Then be {B}, go to the prompt corner, and *examine the gas table*.'] },
    { id: 'h_hat', if: 'ch=2', tiers: ['There is a light on him now. Somebody has to go down there.', 'Be {A}. Go down from the circle to the stalls, to seat A13.', 'Be {A}, go to the stalls, and *examine seat A13*.'] },
    { id: 'h_seat', if: 'ch=3 !clue:seam', tiers: ['Nobody has looked at him properly yet.', 'Be {A}, go to the stalls, and look at seat A13. Then look at it again.', 'Be {A}, *examine seat A13*, and then *examine seat A13* once more.'] },
    { id: 'h_channel', if: 'ch=4 !clue:weight', tiers: ['The iron was standing on something. It is still there.', 'Go to the stage, and look along the channel that the iron runs in.', 'On the stage, *examine the iron*.'] },
    { id: 'h_brill', if: 'ch=4 !brill_met', tiers: ['Somebody has been hammering on the street doors.', 'Sergeant Brill is in the foyer.', 'Go to the foyer, and *talk to Sergeant Brill*.'] },
    { id: 'h_rail3', if: 'ch=3 !rail_open', tiers: RAIL_TIERS },
    { id: 'h_people', if: 'ch>=3 ch<5 !solved:alibi', tiers: ['Zephyrin was put in that seat in the interval. Where was everybody else?', 'You need two things from backstage: the signing-in book at the stage door, and the marks that the trolley left in the trap room. Then set it all out on the back of the house plan.', 'Be {B}. At the stage door, *examine the signing-in book*. In the trap room, *examine the trolley*. Then be {A}, *examine the house plan*, and put everybody in their place.'] },
    { id: 'h_cage', if: 'ch>=3 ch<5 !clue:counterweight', tiers: ['Somebody rode down on that lift tonight, and the lift was set for what they weighed.', 'The counterweight in the trap room says 182 on the outside. Weigh it, and see.', 'Be {B}, go to the trap room, down the steps from the stage, and *examine the counterweight*. Load 56, 56, 14, 4 and 1.'] },
    { id: 'h_cards', if: 'ch>=3 ch<5 !clue:weight_131', tiers: ['A hundred and thirty-one pounds. Everybody in the company was weighed tonight.', 'The cards are in the weighing machine in the foyer. They have no names on them.', 'Be {A}, go to the foyer, and *examine the weighing machine*. From the top: Marguerite, Miss Stagg, Mr. Bellweather, Mr. Cole, Zephyrin, Mr. Crisp.'] },
    { id: 'h_box', if: 'ch>=3 ch<5 !know_method', tiers: ['One of you built that box, and has not been able to look at it all night.', 'Be {B}, go to the stage, and open the Cabinet.', 'Be {B}, go to the stage, and *examine the Cabinet*. Turn the mirrors until the light comes out at the front.'] },
    { id: 'h_bars', if: 'ch>=3 ch<5 !solved:cylinder !clue:cut_bars', tiers: ['There is a phonograph in the prompt corner that plays too slowly to understand. But there is a piano on it.', 'If you knew the tune, you could put the speed right. The band has the music, in the orchestra pit.', 'Be {A}, go to the stalls, and *examine the band part*.'] },
    { id: 'h_voice', if: 'ch>=3 ch<5 !solved:cylinder', tiers: ['You have the tune now. The phonograph is in the prompt corner.', 'Be {B}, and move the two sliders until the tune on the cylinder lies on the tune on the page.', 'Be {B}, go to the prompt corner, and *examine the phonograph*. Set the speed to 3, and the start to about a quarter.'] },
    { id: 'h_bill', if: 'ch>=3 ch<5 !clue:lily_bill', tiers: ['There is a crate in Mr. Cole’s workshop that nobody likes to talk about. The Sealed Aquarium has not been on a bill since 1906.', 'The poster frame in the foyer has years of old bills in it, one behind the other.', 'Be {A}, go to the foyer, and *examine the poster frame*.'] },
    { id: 'h_crate', if: 'ch>=3 ch<5 !clue:tank_truth', tiers: ['The crate in the workshop has a lock with four letters. Mr. Cole said that it opened to a name.', 'It is the name of the girl on the old bill.', 'Be {B}, go to the workshop, down the stairs from the prompt corner, and *examine the crate*. Set the wheels to L, I, L, Y.'] },
    { id: 'h_receipt', if: 'ch>=3 ch<5 !crisp_opens !clue:scrap_receipt', tiers: ['Mr. Crisp has a safe in his office, and has moved his chair in front of it.', 'He might open it, if you had something that he would rather you had not got. Things like that get left on a nail by the dock doors.', 'Be {B}, go to the scene dock, and *examine the dock doors*.'] },
    { id: 'h_crisp', if: 'ch=3 !crisp_opens', tiers: ['You have a receipt with Mr. Crisp’s name on it. He is in his office.', 'Send the receipt across to {A}, and let {A} show it to him.', 'Be {B}, and *send the scrap receipt*. Then be {A}, go to the office, and *show the scrap receipt to Mr. Crisp*.'] },
    { id: 'h_crisp4', if: 'ch=4 !crisp_opens', tiers: ['You have a receipt with Mr. Crisp’s name on it. He is in the foyer, looking after the sergeant.', 'Show him the receipt.', 'Whoever has it, go to the foyer, and *show the scrap receipt to Mr. Crisp*.'] },
    { id: 'h_safe', if: 'ch>=3 ch<5 !held:inquest !clue:inquest', tiers: ['Mr. Crisp has opened the safe.', 'Be {A}, go to the office, and look inside it.', 'Be {A}, go to the office, and *examine the safe*. Then read what was in the folder.'] },
    { id: 'h_folder', if: 'ch>=3 ch<5 !clue:inquest', tiers: ['There were two things in the folder marked 1906.', 'Read the cutting.', 'Whoever has it should *examine the inquest cutting*.'] },
    { id: 'h_folder2', if: 'ch>=3 ch<5 !clue:tank_drawing', tiers: ['There were two things in the folder marked 1906.', 'Look at the drawing.', 'Whoever has it should *examine the drawing*.'] },
    { id: 'h_tank', if: 'ch>=3 ch<5 !solved:theory_tank', tiers: ['You have the drawing, the inquest and the catch. You can say what happened now.', 'It is waiting in your Notes, under “Work it out.” It is called “Easter Saturday, 1906.”', 'Four, eight, Zephyrin, Mr. Cole, Miss Stagg.'] },
    { id: 'h_winch', if: 'ch=3 !solved:winch', tiers: ['The iron will not lift until the winch is mended, and the winch is short of a wheel with twelve teeth.', 'There is a wheel like that in the lost property tray in the foyer. Send it across to {B}.', 'Be {A}: in the foyer, *take the brass wheel*, and *send the brass wheel*. Then be {B}: on the fly floor, up the ladder from the stage, *examine the winch*. The biggest wheel goes next to the handle, and the smallest goes next to the drum.'] },
    { id: 'h_glove', if: 'ch=3 !clue:glove', tiers: ['There is something white on the floor of the passage, just past the shutter. {B} cannot reach it.', '{B} can push it along with a stick, and {A} can reach it through the grating in the orchestra pit. It takes both of you.', 'Be {B}, go to the trap room, and *examine the passage*. Then be {A}, go to the stalls, and *examine the grating*.'] },
    { id: 'h_iron', if: 'ch=3', tiers: ['The winch is mended, and you know where the iron is caught. It will come up now.', '{B} has to wind, on the fly floor, while {A} lifts from the stalls.', 'Be {B}, go to the fly floor, and *examine the winch*. Then be {A}, go to the stalls, and *examine the iron*.'] },
    { id: 'h_crank', if: 'ch=4 !clue:crank', tiers: ['He did not come in by any door. But there is a cut in the carpet all round that seat, and an iron screw underneath it.', 'One of you goes to the iron screw, in the trap room, and the other stands by A13.', 'Be {B}, go to the trap room, and *examine the iron screw*. Then be {A}, go to the stalls, and *examine seat A13*.'] },
    { id: 'h_forty', if: 'ch=4 !forty', tiers: ['There is one thing left that {B} has not said.', 'It is in {B}’s inside pocket. It ought to be said with {A} in the same room.', 'Be {A}, and go to the stage. Then be {B}, go to the stage, and *examine the bill of sale*.'] },
    { id: 'h_theory', if: 'ch=4 !solved_it', tiers: ['You have everything you need. Say what happened.', 'It is waiting in your Notes, under “Work it out.” It is called “The vanishing act.”', 'Harriet Stagg, a seven-pound weight, the trolley, Mr. Cole’s old crank, 131, a phonograph, and her sister.'] },
    { id: 'h_weigh', if: 'ch=5 !held:own_card !bar_set', tiers: ['Nobody goes through a floor until somebody knows what they weigh.', 'Be {A}, and stand on the weighing machine in the foyer.', 'Be {A}, go to the foyer, and *examine the weighing machine*.'] },
    { id: 'h_load', if: 'ch=5 !bar_set', tiers: ['The lift is still set for somebody else.', 'Be {B}, and load the counterweight in the trap room for ten stone.', 'Be {B}, go to the trap room, and *examine the counterweight*.'] },
    { id: 'h_wind', if: 'ch=5 !ph_wound', tiers: ['There has to be a voice to call it, and it has to be hers.', 'The phonograph is in the prompt corner.', 'Go to the prompt corner, and *examine the phonograph*.'] },
    { id: 'h_act', if: 'ch=5 !act_done', tiers: ['Everything is ready. You both know your places.', '{A} goes in the Cabinet, on the stage. {B} stands at the brake, in the trap room.', 'Be {B}, go to the trap room, and *examine the brake*. Then be {A}, go to the stage, and *examine the Cabinet*.'] },
    { id: 'h_name', if: 'act_done !confessed', tiers: ['Everybody is waiting for you to say it.', 'Press the button that says “Say who it was.”', 'Harriet Stagg. In the interval, under the stage, and then she did his act. For her sister, and for Monday.'] },
    { id: 'h_tell', if: 'confessed', tiers: ['There is no wrong answer to this one.', 'Decide what the two of you will tell Sergeant Brill.', 'Choose one of the three. Each of them ends the story.'] },
    { id: 'h_any', tiers: ['Look at whatever is in the room. Then be your partner, and look at the same thing.', 'If something wants a second pair of hands, it says so, and says whose.', 'Ask everybody about whatever you are carrying.'] }
  ];

  // ================================================================ VERBS
  S.verbs = {
    switch: { say: 'Tap the other face at the top to be your partner.' },
    bow: [{ if: 'act_done', say: 'You take a bow. It is five years late, and there is nobody to see it but a cat. It still counts.' }, { if: 'ch>=5', say: 'Not until it is done.' }, { say: 'Not tonight.' }],
    whistle: [{ if: 'in:stage|in:prompt|in:dock|in:fly_floor|in:dressing_room|in:trap_room|in:workshop', say: 'You do not whistle backstage. The flymen used to be sailors, and worked to whistles, and people have had pianos lowered on them for less.' }, { say: 'You whistle eight bars of the overture. It is going to be in your head until Christmas.' }],
    listen: { say: 'Rain on the roof, and the gas singing in the pipes.' }
  };
  S.scripts = {
    open_doors: [{ do: 'set:doors_open sfx:door' }],
    hat_off: [{ if: 'ch=2', do: 'ch:3 clue:body set:hat_off place:props_hat:stalls sfx:hush', all: {
      A: 'You go down the aisle in that white light, with your shadow going down ahead of you, and nobody anywhere makes a sound. You lift the hat off his face.\n\nIt is Zephyrin.\n\nIt is Norbert Gladwell, forty-eight, who is supposed to be lost. His eyes are not quite shut. Behind his ear there is a mark with a corner to it. When you touch his hand, to see, it is as cold as the brass on the pit rail.\n\nHe has been in the front row the whole time. He sat there all through his own act. Four hundred and eleven people wondered where he was, and you told him twice, nicely, that the house was closed.\n\nSo who was that on the stage?',
      B: 'You are a long way off when it comes. But a speaking tube that has been left open carries like a bell. {A}’s shoes, going down the aisle. Then no shoes. And then {A}’s voice, quite level, which is how you know.\n\n“It’s him. It’s Zephyrin. He’s cold, {B}. He’s been here all the time.”\n\nEverybody on your side of the iron has come to stand round the end of a brass tube. Marguerite sits down on the floor where she is. Mr. Cole takes his cap off. Miss Stagg says, after a moment, that he ought to be covered, and that there are dust sheets in the circle, second cupboard along.\n\nYou are thinking about the man you saw walk down to the footlights, and put out his arms.' } }],
    pockets: POCKETS,
    cabinet: CABINET,
    forty: [{ if: '!forty', do: 'set:forty tgive:old_receipt clue:forty_why sfx:hush', all: {
      B: 'You take the paper out of your inside pocket. You have had it there so long that it has taken the shape of you.\n\n“It was never on the train,” you say. “I sold it. I sold it to *him*.”\n\n“I know,” says {A}.\n\nYou had several speeches ready, and not one of them started from there.\n\n“I was in the gallery,” says {A}. “October, four years ago. Row F. The left-hand door came open, and the bottom hinge was upside down. Nobody else on this earth hangs a hinge upside down.”\n\n“Four years,” you say.\n\n“I was waiting for you to say it.”\n\nThen {A} turns the paper over, and reads the sum on the back, and stops. Twelve weeks, at three pounds, six shillings and eightpence.\n\n“That was the Benevolent Fund,” says {A}. “They wrote to me.”\n\n“I wrote that,” you say. “I did it with my left hand.”\n\nNobody says anything for a while. Out in the stalls a seat tips up, all by itself.\n\n“You absolute fool,” says {A}, quite gently, and folds the paper up small again, and keeps it.',
      A: '{B} takes a piece of paper out of an inside pocket, and holds it out, and does not let go of it.\n\n“It was never on the train,” says {B}. “I sold it. I sold it to *him*.”\n\n“I know,” you say.\n\nYou have had those two words ready for four years. They do not feel the way you thought they would.\n\n“I was in the gallery. October, four years ago. Row F. The left-hand door came open, and the bottom hinge was upside down. Nobody else on this earth hangs a hinge upside down.”\n\n“Four years,” says {B}.\n\n“I was waiting for you to say it.”\n\nThen you turn the paper over, because there is something on the back. It is a sum, in pencil. Twelve weeks, at three pounds, six shillings and eightpence.\n\nYou know that number. It was on a card at the end of your bed.\n\n“That was the Benevolent Fund,” you say. “They wrote to me.”\n\n“I wrote that,” says {B}. “I did it with my left hand.”\n\nNobody says anything for a while. Out in the stalls a seat tips up, all by itself.\n\n“You absolute fool,” you say. You fold the paper up small again, and you do not give it back.' } }]
  };
  S.hush = {
    lost: 'The tube goes quiet. Somebody has put the plug back in, or walked away.',
    alone: 'You are on your own in half a theater.',
    found: 'A breath in the tube, and then a voice.'
  };
  S.noSend = { if: '!rail_open !iron_up', say: 'There is no way to send anything across yet. The cash railway would do it, if it were going. One end is in the box office, and the other is on the parcel shelf by the stage door.' };

  // ================================================================ ACCUSATION
  var DENIAL = {
    marguerite: 'Marguerite looks at you as if you had thrown something.\n\n@marguerite: Me? I opened t’ doors. I had him stood in front of me.\n\nIt is true. She cannot have been on both sides of them.',
    cosmo: '@cosmo: I was arguing about a shilling, dear heart, in front of eight people. I have never been so glad of a bad coin in my life.',
    ignatius: 'Mr. Cole does not say anything. He holds up his two hands. They were on the brake when somebody else came down past him, and he is a hundred and seventy-four pounds in his socks.',
    barnaby: '@barnaby: Two hundred and three pounds. It would have gone through the floor.\n\nIt is the first time in his life that he has been glad to say it.'
  };
  S.accuse = {
    if: 'act_done',
    notYet: 'Not yet. Nobody will listen to a name until they have seen how it was done.',
    suspects: ['harriet', 'marguerite', 'cosmo', 'ignatius', 'barnaby'],
    hows: [
      { id: 'mask', label: 'Killed in the interval, under the stage. Then somebody else did his act, in his cloak and mask.' },
      { id: 'after', label: 'Killed after the act, in the trap room, when he came down on the lift.' },
      { id: 'seat', label: 'Killed in the front row, in the dark, while everybody watched the box.' },
      { id: 'tank', label: 'Drowned in the Sealed Aquarium, and carried up to the seat.' }
    ],
    whys: [
      { id: 'sister', label: 'For a girl who drowned in 1906, and so that it should not happen again on Monday.' },
      { id: 'money', label: 'For what the Marigold would fetch without him.' },
      { id: 'billing', label: 'For the top of the bill.' },
      { id: 'secret', label: 'To find out how the Cabinet works.' }
    ],
    answer: { who: 'harriet', how: 'mask', why: 'sister' },
    reveal: function (ctx) {
      if (ctx.cond('confessed')) return;
      var acc = ctx.S.accuse, ans = S.accuse.answer, a = acc.A || acc.B || {}, b = acc.B || a;
      var full = function (x) { return x.who === ans.who && x.how === ans.how && x.why === ans.why; };
      ctx.act('set:confessed sfx:hush');
      if (a.who === ans.who || b.who === ans.who) {
        ctx.all((full(a) || full(b)
          ? 'You say it out loud, in front of all of them. Miss Stagg, under the stage, in the interval. Then his cloak, and his mask, and his lift. And you say why.'
          : 'You say her name. You have not got the rest of it quite straight, and for a moment she looks as if she might put it right for you, as she does with everybody’s lines.') +
          '\n\nNobody says anything. The limelight hums.\n\n@harriet: Yes.');
      } else {
        ctx.all((DENIAL[a.who] || 'Nobody answers.') + '\n\n“No,” says somebody, at the side of the stage.\n\n@harriet: No. I will not have that. It was me.\n\nThe limelight hums.');
      }
      ctx.all('She takes the pencil from behind her ear, and looks round for somewhere to put it.\n\n@harriet: It was in the interval. I had found one of Mr. Cole’s weights on the dock stairs, the seven, and I was taking it back. I put things back. That is what I do. And he was down there by himself, looking at that crate.\n\n@harriet: I said, she cannot swim. I had told him so on Friday, and I told him again. He did not even turn round. He said, “It will want filling on the Sunday. We shall need the hose.”\n\n@harriet: And I hit him. I had it in my hand.\n\nShe holds the hand out, and looks at it.\n\n@harriet: After that it was work, and I am good at work. There were four hundred people sitting up there who had paid. I thought, get him out of the way, and do the act, and nobody will look for him until it is over. The trolley. The old seat. I used to work that seat. I put a hat over his face, so that he would only look asleep.\n\n@harriet: I set the lift for my own weight, because if it comes down heavy Mr. Cole looks round. I put the cylinder on, because I could not be in two places. I went through it all in my head, twice, and I never once thought of cue three.\n\n@harriet: I put an assistant behind that flat so that there would be somebody who had heard me. I am sorry for that.\n\nNobody moves.\n\n@harriet: When the house had gone I was going to wind him down again, and put him in the crate, and send him to Hull, to be called for. Nobody would have called. And then the iron stuck. I had dropped the thing out there, in front of everybody. A cloak is not made to carry weights. So I went round asking all of you for a wheel with twelve teeth.\n\n@harriet: People will say that I did it for Lily. I thought that Lily was an accident, until tonight. I did it because he said “hose.” There was going to be another one, and he had not so much as thought about it.\n\nShe looks at the Cabinet, and then at the two of you.\n\n@harriet: You have both been very kind to me tonight, and I have been using it. I want you to know that I knew that I was doing it.\n\nSergeant Brill has taken off his helmet. He does not seem to know that he has.');
    }
  };

  // ================================================================ ENDINGS
  var EPILOGUE = {
    truth: 'You tell Sergeant Brill all of it, in order, with the weight on the table in a handkerchief, and the cylinder beside it, and six little cards in a row. He writes it down in a hand like a bank clerk’s. Miss Stagg reads it through before she signs it, and corrects the spelling of “counterweight.”\n\nAt the trial they send for a phonograph. The whole court sits and listens to a voice in an empty theater, calling seven cues, and one of the jury has to be taken out. They find her guilty, because she is, and they ask for mercy twice, in writing. She serves nine years. By the end of them she is running the prison laundry, and the library, and most of the governor’s letters.\n\nThe papers print how the Cabinet works, with a diagram, and nobody ever asks to see it again. It was Exhibit Nine. As far as you know it is still in the cellar under the court, with a label on it, folded in half.\n\nMr. Crisp tells the sergeant about the fire buckets himself, before anybody asks. It costs him his license. The Marigold comes down in the spring, and there is an electric picture house there now. Dot Sparrow has the cherub off the arch. She took it home on the tram.\n\nMarguerite went back to Bradford on the Tuesday. She has learned to swim.',
    company: 'You give the sergeant the name, and the reason, and a brass weight with four gray hairs on it. You do not tell him how the box works.\n\n@brill: I shall put down that the apparatus was worked by a person who was familiar with it.\n\nHe waits, in case there is anything that you would like to add. There is not. He shuts the notebook.\n\n@brill: I have never had the trade grateful to me before.\n\nMiss Stagg goes to prison for a long time. She has a letter every month from a conjurer, a doorkeeper, a girl who used to sell programs, and the two of you. She answers them all by return of post.\n\nMr. Bellweather buys the Cabinet at the sale. He does it badly for a year, and well for twenty. Marguerite opens the doors, on full money, and never washes a dove. They top the bill in Manchester, and in Glasgow, and twice in Paris, and he never tells a soul where he got it. You go to see it once. The mirrors are a hair out. You do not mention it.\n\nMr. Crisp loses the Marigold, and gets a picture palace in Camberwell, where there is nothing to sell and nothing to burn. There is sand in all the buckets. He shows people.',
    tank: 'Before you say a word about tonight, you put 1906 in the sergeant’s hands. The drawing, with four pounds boxed and underlined. The catch, out of its rag. The tag with the Z on it. Mr. Cole stands at the sergeant’s elbow with his cap in his hand, and answers every question. He has been waiting six years for somebody to ask him one.\n\n@brill: Then I have two cases. And the first one is the reason for the second.\n\nHe writes that down, and underlines it.\n\n@brill: My inspector will not thank me for this.\n\nIt makes the difference that it can, which is less than it should be, and more than nothing. The inquest on Lily is opened again. It takes two days, this time, and at the end of it a man who cannot be punished is named, out loud, as the cause of her death. Miss Stagg is tried for manslaughter. She serves four years.\n\nThe Cabinet goes for scrap, glass and brass together, and makes forty-one shillings. You put some more to it, and buy a stone for a grave in Nunhead that has only ever had a wooden marker. LILY STAGG, 1887 TO 1906. The line under that was Harriet’s. She wrote it out for the mason, and pressed so hard that it went through the paper. SHE WAS BETTER THAN ANY OF US.\n\nOn the morning they let Harriet out, there is somebody waiting at the gate with an umbrella. It is Marguerite. She has brought sandwiches.\n\n“You have to eat,” she says.'
  };
  var KEEPER = {
    truth: 'But that is later. It is still Sunday morning, and when you go back in for your coats there is somebody standing at the cloakroom counter, in a gray coat, with a ledger under one arm and ticket number 13 in their hand.\n\n“Keeper of Unclaimed Cloakroom Tickets,” they say, as another person might say that they had come about the gas. “Forty pegs, and one coat. May I keep this?”\n\nIt goes into a gray pocket, with several thousand others. “They always mean to come back,” says the Keeper, and writes it down.',
    company: 'But that is later. It is still Sunday morning, and there is somebody in the foyer in a gray coat who was not there a moment ago, going along the empty pegs like an auditor.\n\n“You have left a good deal out tonight,” they say. “That is not my department. I am the Keeper of Unclaimed Cloakroom Tickets.” They hold number 13 up to the light. “May I keep this? He was quite sure that he would be back for it.”\n\nThe ledger shuts. When you look up from the sound of it, there are only the two of you, and forty pegs.',
    tank: 'But that is later. It is still Sunday morning, and there is somebody standing at the cloakroom counter in a gray coat, with a ledger open, reading ticket number 13 the way other people read a letter from home.\n\n“Keeper of Unclaimed Cloakroom Tickets,” they say. “Six years is a long time for a thing to wait. Somebody was claimed tonight. In my line you do not see it often.”\n\nThey hold the ticket up. “This one never will be. May I keep it?” And they put it away carefully, all the same, as if it might.'
  };
  S.choices = {
    if: 'act_done confessed',
    title: 'What do the two of you tell Sergeant Brill?',
    options: [
      { id: 'truth', label: 'All of it', sub: 'The weight, the cylinder, the cards, and how the Cabinet works. Leave nothing out.' },
      { id: 'company', label: 'Who, and why, but not how', sub: 'The name and the reason. A magician’s box can keep its secret.' },
      { id: 'tank', label: '1906 first', sub: 'The drawing, the tag, and what was on the hook. Then tonight.' }
    ],
    done: function (ctx) {
      var c = ctx.S.choice.A || ctx.S.choice.B || 'truth';
      ctx.act('ch:6');
      ctx.all({
        A: 'It has stopped raining. You lean on the railings, to take the weight off your ankle, and {B} comes back from the barrow with two cups of coffee, and gives you the one with the handle.\n\n“I never did get those mirrors square,” says {B}.\n\n“No,” you say. “I used to lean a bit to the left. It was all right.”\n\nYou drink your coffee. A milk cart goes by. Neither of you looks at the other. You never had to.\n\n“We could do it again,” says {B}, to the cart. “I’ve still got the drawings.”\n\n“We could,” you say.',
        B: 'It has stopped raining. You pay the man for two coffees, and give {A} the cup that has a handle.\n\n“I never did get those mirrors square,” you say.\n\n“No,” says {A}. “I used to lean a bit to the left. It was all right.”\n\nYou think about that. Eight shows a week, for two years, and nobody ever told you.\n\nA milk cart goes by. “We could do it again,” you say, to the cart. “I’ve still got the drawings.”\n\n“We could,” says {A}.'
      });
      ctx.all(EPILOGUE[c] || EPILOGUE.truth);
      ctx.all(KEEPER[c] || KEEPER.truth);
      ctx.act('end');
    }
  };

  // ================================================================ MYSTERIES
  S.mysteries = [
    { id: 'm_a13', title: 'Why is seat A13 never sold?', text: 'There is a RESERVED card on the arm, every night of the week. Nobody may sit there, and nobody will say who it is for.', done: 'clue:a13_known|clue:crank|ended', answer: 'Because it goes through the floor. It was a trick called the Vanishing Patron. Somebody turned a crank in the passage, and the seat went down with whoever was in it. Then a wool merchant sat in it by mistake.' },
    { id: 'm_forty', title: 'The paper in the inside pocket', text: 'Two people who used to share an act have not spoken for five years. One of them thinks that a box was stolen off a train. The other one has a bill of sale.', done: 'forty|ended', answer: 'Forty pounds is twelve weeks in a nursing home, at three pounds, six shillings and eightpence. One of them sold the best box in England to mend the other’s ankle, and never said so. The other had known for four years that it was sold, and was waiting to be told.' },
    { id: 'm_vanish', title: 'Where did Zephyrin go?', if: 'ch>=1', text: 'He stepped into a black box in front of four hundred and eleven people. He has not come out of it, or through any door in the building.', done: 'clue:body|ended', answer: 'Nowhere. He was in the front row the whole time, with a hat over his face. He had been there since before his own act began.' },
    { id: 'm_iron', title: 'Why did the iron stick?', if: 'ch>=1', text: 'The safety curtain has come down every night for twenty-two years, and it has never once stopped short. Tonight it stopped two inches off the stage.', done: 'clue:weight|ended', answer: 'It was standing on a seven-pound weight. Whoever was in the Cabinet tonight had it in the pocket of the cloak, and the pocket tore. The drummer covered the noise.' },
    { id: 'm_cat', title: 'The Mystery of the Cat and the Shelf', if: 'ch>=1 seen:stage_door', text: 'Bellows will sit on one shelf by the stage door, and nowhere else. There is no sun on it, and no stove near it, and he has turned down four cushions.', done: 'clue:cat_tube|ended', answer: 'The pipe from the cash railway runs behind that shelf, and it is always warm. He had worked that out nine years before anybody else did.' },
    { id: 'm_mask', title: 'Who was in the Cabinet?', if: 'clue:body', text: 'Zephyrin was dead before his act began. But somebody in a black mask walked down to the footlights, held out their arms, and stepped into the box.', done: 'clue:solution|ended', answer: 'Harriet Stagg. She weighed what the lift was set for, and she knew every second of the act. She had been calling it for five years.' },
    { id: 'm_cues', title: 'Who calls a cue that is not there?', if: 'clue:cue_sheet', text: 'Cue three was cut on Thursday. Tonight a voice behind a canvas flat called it all the same.', done: 'clue:cut_cue_called|ended', answer: 'A machine does. The cues came off a phonograph cylinder that was made on Wednesday, before the pistol was cut.' },
    { id: 'm_sawdust', title: 'Who puts sawdust in a fire bucket?', if: 'clue:sawdust', text: 'Six red buckets, lettered FIRE, and not a spoonful of sand in any of them.', done: 'clue:crisp_truth|ended', answer: 'Mr. Crisp. He sold the sand to a man in Pump Court, with the brass off the stairs, to pay the band.' },
    { id: 'm_lily', title: 'What happened to Lily Lamont?', if: 'clue:lily_bill', text: 'A girl in a glass tank, on an old bill from Easter 1906, pasted under a new one. Nobody at the Marigold will talk about it.', done: 'clue:tank_why|ended', answer: 'She drowned, on the Saturday. Zephyrin had put eight pounds on a catch that was made for four, so that the house would be frightened for longer. Her real name was Lily Stagg.' },
    { id: 'm_label', title: 'The Mystery of the Crate for Hull', if: 'clue:crate_label', text: 'The water tank is on the bill here for Monday. So why has somebody tied a label on it, to send it to Hull on Sunday?', done: 'confessed|ended', answer: 'So that nobody would call for it. When the iron went up, he was to come down out of A13, and go into the crate, and be gone before breakfast.' }
  ];

  // ================================================================ BRAIN TEASERS
  // Things that the people of the Marigold ask each other while they wait. None of them is a clue.
  S.riddles = (function () {
    var INK = '#2b2420', EDGE = ' stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round"';
    var rec = function (x, y, w, h, f, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"' + (more || '') + '/>'; };
    var cir = function (x, y, r, f, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"' + (more || '') + '/>'; };
    var pth = function (d, f, more) { return '<path d="' + d + '" fill="' + (f || 'none') + '"' + (more || '') + '/>'; };
    var pen = function (d, c, w, more) { return pth(d, 'none', ' stroke="' + (c || INK) + '" stroke-width="' + (w || 1.6) + '" stroke-linecap="round" stroke-linejoin="round"' + (more || '')); };
    var txt = function (x, y, size, f, s, more) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + f + '" text-anchor="middle" font-family="Georgia, serif"' + (more || '') + '>' + s + '</text>'; };
    var put = function (x, y, s, k) { return '<g transform="translate(' + x + ' ' + y + ')' + (k ? ' scale(' + k + ')' : '') + '">' + s + '</g>'; };
    var n1 = function (n) { return Math.round(n * 10) / 10; };

    // ---- a sheet out of the pantomime program: 18 on the left, 7 on the right, as a stitched book has them
    var words = function (x, y, n, w) { var s = ''; for (var i = 0; i < n; i++) s += 'M' + x + ' ' + (y + i * 8) + 'h' + (w - [0, 14, 5, 22][i % 4]); return pen(s, '#a4978a', 2); };
    var SHEET = rec(0, 0, 340, 178, '#5b3f35') + pen('M0 44h340M0 104h340M0 158h340', '#4a322a', 1.4)
      + '<g transform="rotate(-2 170 88)">' + rec(44, 18, 252, 146, '#2f1f1a', ' rx="2" opacity=".35"') + rec(40, 12, 130, 146, '#f4ead2', EDGE) + rec(170, 12, 130, 146, '#efe3c6', EDGE)
      + rec(54, 26, 102, 60, 'none', ' stroke="#8c3b33" stroke-width="1.6"') + txt(105, 48, 13, '#8c3b33', 'LIVER SALTS', ' font-weight="700"') + txt(105, 64, 8.5, '#6b5a4c', 'A New Man by Morning') + words(66, 74, 1, 78) + words(54, 100, 4, 100)
      + txt(235, 36, 11, '#8c3b33', 'THE BABES IN THE WOOD', ' font-weight="700" textLength="108" lengthAdjust="spacingAndGlyphs"') + words(184, 50, 9, 102)
      + pen('M170 12v146', '#c9b88f', 1.4) + [46, 124].map(function (y) { return pen('M167 ' + y + 'v10M173 ' + y + 'v10', '#7d6c55', 1.2); }).join('')
      + txt(58, 150, 16, INK, '18', ' font-weight="700"') + txt(284, 150, 16, INK, '7', ' font-weight="700"') + '</g>';

    // ---- Mr. Cole's four bags. Each wheel: where it is, how its belt comes to it, and the side its rope hangs down
    var BAGS = [{ id: 'a', x: 108, cross: false, side: 1 }, { id: 'b', x: 172, cross: true, side: -1 }, { id: 'c', x: 236, cross: false, side: 1 }, { id: 'd', x: 300, cross: true, side: 1 }];
    var belt = function (x1, x2, y, r, cross) {
      if (!cross) return 'M' + x1 + ' ' + (y - r) + 'H' + x2 + 'M' + x1 + ' ' + (y + r) + 'H' + x2;
      var a = Math.acos(2 * r / (x2 - x1)), dx = r * Math.cos(a), dy = r * Math.sin(a);
      return [1, -1].map(function (s) { return 'M' + n1(x1 + dx) + ' ' + n1(y - s * dy) + 'L' + n1(x2 - dx) + ' ' + n1(y + s * dy); }).join('');
    };
    var wheel = function (x, y, r, c) { return cir(x, y, r, c, EDGE) + cir(x, y, r - 5, '#e7dcc6', ' stroke="' + INK + '" stroke-width="1"') + pen('M' + (x - r + 5) + ' ' + y + 'h' + (2 * r - 10) + 'M' + x + ' ' + (y - r + 5) + 'v' + (2 * r - 10), '#6d5a48', 2.4) + cir(x, y, 3, INK); };
    var MACHINE = rec(0, 0, 340, 204, '#d9cbb0') + pen('M0 34h340M0 136h340', '#cbbb9c', 1.4) + rec(14, 20, 312, 9, '#8a5f3c', EDGE)
      + BAGS.map(function (b, i) { return pen(belt(i ? BAGS[i - 1].x : 40, b.x, 62, 15, b.cross), '#5a3a28', 3); }).join('')
      + wheel(40, 62, 20, '#a8443a') + pen('M40 62L58 50', INK, 4) + cir(60, 48.6, 5, '#c9973f', EDGE)
      + pen('M20 38a32 32 0 0 1 34-6', '#a8443a', 3) + pth('M50 24l12 11-15 3z', '#a8443a')
      + BAGS.map(function (b) {
        var rx = b.x + b.side * 9;
        return wheel(b.x, 62, 15, '#7f97a0') + cir(b.x, 62, 9, '#c9a878', EDGE) + pen('M' + (b.x - 6) + ' 58h12M' + (b.x - 7) + ' 62h14M' + (b.x - 6) + ' 66h12', '#8f7048', 1) + pen('M' + rx + ' 62V140', '#8f7048', 2.6)
          + pth('M' + (rx - 5) + ' 141h10l3 5q10 8 9 24-1 13-17 13t-17-13q-1-16 9-24z', '#cbb58d', EDGE) + pen('M' + (rx - 7) + ' 146h14', '#8a5f3c', 2) + txt(rx, 172, 15, INK, b.id.toUpperCase(), ' font-weight="700"');
      }).join('');

    // ---- four trays for dominoes: the blocked squares of each
    var TRAYS = { a: [[0, 0], [3, 0]], b: [[1, 1], [2, 1]], c: [[1, 0], [2, 3]], d: [[0, 1], [3, 3]] };
    var tray = function (off) { var s = rec(8, 0, 48, 48, '#7a4f33', ' rx="3"') + rec(10, 2, 44, 44, '#efe2c4'), i; s += pen('M21 2v44M32 2v44M43 2v44M10 13h44M10 24h44M10 35h44', '#c8b48c', 0.8); for (i = 0; i < off.length; i++) s += rec(10 + off[i][0] * 11, 2 + off[i][1] * 11, 11, 11, '#7a4f33') + pen('M' + (12 + off[i][0] * 11) + ' ' + (11 + off[i][1] * 11) + 'l7-7', '#a87a52', 1); return s; };

    // ---- who goes home in the property boat (40 × 40)
    var CREW = {
      plum: cir(20, 15, 9, '#ecc4a4', EDGE) + pth('M10.6 13q0-9 9.4-9t9.4 9q-9-3-18.8 0z', '#6f6a58', EDGE) + pen('M9 13.400q11-3.6 22 0', INK, 1.6) + cir(16.6, 16, 1.2, INK) + cir(23.4, 16, 1.2, INK) + pen('M16 20q4 3 8 0', '#8c4a3c', 1.4) + pth('M10.6 16v5q1 3 3 3v-7zM29.4 16v5q-1 3-3 3v-7z', '#f3efe6') + pth('M7 38q0-13 13-13t13 13z', '#7d5a40', EDGE) + pen('M20 26v12', INK, 1.2) + cir(20, 31, 0.9, '#e0b64a') + cir(20, 35, 0.9, '#e0b64a'),
      cat: pth('M9 37q-2-17 8-18l-1-11 5 4h5l5-4-1 11q6 3 4 18z', '#b58a55', EDGE) + pen('M14 24l5 1.600M13.4 28l5 1M33 24l-4 1.600M33.6 28l-4 1M21 13.400v3M24 13.400v3', '#7a5530', 1.6) + cir(20, 17, 1.2, INK) + cir(26.4, 17, 1.2, INK) + pen('M22 20h2.400M23.2 20v1.600M9.4 35q-7-1-5-10', INK, 1.4) + pen('M12 21l-6-1M12 23l-6 1.6', INK, 0.7),
      dove: pth('M6 24q8 1 11-5 3-7 9-7 5 0 6 5l3 2-3 1.600q0 12-13 12-9 0-13-8.600z', '#fbf8f0', EDGE) + pth('M14 23q8-1 12 5-7 4-12-5z', '#ddd6c8', EDGE) + cir(28, 16.4, 1.2, INK) + pen('M20 32.600v4M24 32.600v4', '#c9713a', 1.6),
      seed: pth('M12 12h16q-1 3-3 5 8 6 8 14 0 6-13 6T7 31q0-8 8-14-2-2-3-5z', '#cdb27c', EDGE) + pen('M14 17h12', '#8a5f3c', 2.4) + txt(20, 31, 8.5, INK, 'SEED', ' font-weight="700"') + cir(33, 36.6, 1, '#8a5f3c') + cir(36, 35, 1, '#8a5f3c')
    };

    // ---- Marguerite in her feathers, and a piece of wall with nothing on it yet
    var GLASS = rec(0, 0, 340, 200, '#d6b9b2') + pen('M20 0v172M50 0v172M80 0v172M110 0v172M140 0v172M170 0v172M200 0v172M230 0v172', '#ccaca5', 1.2) + rec(0, 172, 340, 28, '#7b5a49') + rec(252, 0, 88, 172, '#b9968e') + rec(244, 0, 8, 172, '#8b6b62')
      + rec(224, 46, 12, 78, '#f3eee6', ' stroke="#6d4f46" stroke-width="1.6" stroke-dasharray="5 4" rx="2"') + txt(212, 94, 26, '#6d4f46', '?', ' font-weight="700"')
      + put(110, 0, pth('M-3 37C-15 31-21 21-17 13c4-5 11-2 8 4-2 5 4 12 10 18z', '#d9839d', EDGE) + pth('M0 37C-7 25-9 12-1 6.4c7-3.4 12 3 7.4 7.2-4 3.4-4 12-2.4 22.4z', '#c0577a', EDGE) + pen('M-13 14q2 11 11 20M1 12q-3 10 1 23', '#8c3b57', 1) + cir(2, 44, 10.5, '#f0cdb2', EDGE) + pth('M-9 45q-2-15 11-14 9 0 11 8-8-2-12-1-3 8-10 7z', '#3a2724', EDGE) + cir(7, 44.6, 1.1, INK) + pen('M8 49.600q2 .6 3.4-.4', '#a8443a', 1.4)
        + pen('M1 55v6', '#f0cdb2', 5) + pth('M-9 62q10-5 20 0l-2 26q10 20 12 40-19 7-40 0 2-20 12-40z', '#8f7fc0', EDGE) + [[-3, 70], [4, 74], [-2, 82], [-8, 100], [2, 96], [10, 104], [-14, 112], [0, 108], [6, 118], [-6, 122], [14, 120]].map(function (p) { return cir(p[0], p[1], 1.2, '#f4e7a8'); }).join('') + pen('M9 66l17 14 5-7', '#f0cdb2', 4.4) + pen('M-6 134v30M6 134v30', '#f0cdb2', 6) + pth('M-12 172v-6q8-4 10-4l2 10zM1 172v-6q6-4 10-4l5 10z', '#c0577a', EDGE))
      + pen('M62 6h14M62 172h14M69 6v62M69 104v68', '#4a3530', 1.6) + txt(69, 92, 14, '#4a3530', '62 in.', ' font-weight="700"');

    // ---- four cards on green baize, two of them face up and two of them not
    var BIRD = { dove: pth('M-13 3q9 1 12-6 3-7 9-6 4 1 4 5l3 2-3 1.400q-1 11-12 11-9 0-13-7.400z', '#fbf8f0', EDGE) + pth('M-5 3q8-1 11 5-7 4-11-5z', '#d8d2c6', EDGE) + cir(8, -4, 1.2, INK), owl: pth('M-10-12l5 3h10l5-3v16q0 12-10 12T-10 4z', '#a87a4c', EDGE) + cir(-4.6, -3, 4.2, '#f6e7bd', EDGE) + cir(4.6, -3, 4.2, '#f6e7bd', EDGE) + cir(-4.6, -3, 1.6, INK) + cir(4.6, -3, 1.6, INK) + pth('M-1.6 1h3.200L0 4.600z', '#e0a63a', EDGE) + pen('M-4 9q2 2 4 0t4 0', '#6d4a2c', 1.2) };
    var PIP = { heart: pth('M0 12C-15 1-12-11-5.5-11-2-11 0-8 0-6 0-8 2-11 5.5-11 12-11 15 1 0 12z', '#b8322c', EDGE), spade: pth('M0-13C13-3 13 5 7 6 3.6 6.6 1.6 4 1.2 3q.4 6 4 9h-10.400q3.6-3 4-9C-1.6 4-3.6 6.6-7 6-13 5-13-3 0-13z', '#2b2420') };
    var card = function (k, x, y, s) { return put(x, y, rec(-24, -34, 48, 68, '#fdf9ee', ' rx="5"' + EDGE) + (BIRD[k] ? rec(-20, -30, 40, 60, '#e6eef0', ' rx="3" stroke="#7f97a0" stroke-width="1"') : '') + put(0, 0, BIRD[k] || PIP[k], 1.25), s); };
    var FOUR = ['dove', 'owl', 'heart', 'spade'];
    var TABLE = rec(0, 0, 340, 124, '#2f5a48') + rec(0, 0, 340, 10, '#7a4f33') + rec(0, 114, 340, 10, '#7a4f33') + FOUR.map(function (k, i) { return card(k, 58 + i * 75, 63, 1.1); }).join('');
    var hand = function (list) { return list.map(function (k, i) { return card(k, 32 + (i - (list.length - 1) / 2) * (list.length > 2 ? 15 : 22), 24, list.length > 2 ? 0.29 : 0.42); }).join(''); };

    // ---- the scene dock from above, laid flat: a 3 × 1 flat is 140 × 44, a 1 × 2 is 44 × 92, a 1 × 3 is 44 × 140
    var tree = function (x, y, c) { return pen('M' + x + ' ' + (y + 8) + 'v9', '#5a3a28', 3) + pth('M' + x + ' ' + (y - 14) + 'l11 14h-5l7 10h-26l7-10h-5z', c, EDGE); };
    var FLATS = {
      palace: pth('M-66 19V-8h20v-6h20v-5h52v5h20v6h20v27z', '#f3dfb4', EDGE) + pth('M-26-19q26-9 52 0z', '#c0577a', EDGE) + [-56, -36, -16, 16, 36, 56].map(function (x) { return rec(x - 4, -1, 8, 13, '#7f97a0', EDGE); }).join('') + pth('M-6 19V4q6-7 12 0v15z', '#8a5f3c', EDGE),
      street: rec(-67, 12, 134, 8, '#9a9086') + [[-66, -10, 24, '#b56a4e'], [-42, -18, 28, '#c9a878'], [-14, -8, 22, '#8d9a78'], [8, -16, 30, '#b88a8a'], [38, -12, 28, '#a9765a']].map(function (q) { return rec(q[0], q[1], q[2], 22 - q[1] - 9, q[3], EDGE) + rec(q[0] + 5, q[1] + 6, 6, 7, '#f6e7bd', EDGE) + rec(q[0] + q[2] - 11, q[1] + 6, 6, 7, '#f6e7bd', EDGE); }).join(''),
      wood: tree(-8, -26, '#5f8a5a') + tree(9, -10, '#7ba06a') + tree(-9, 10, '#4f7850') + tree(8, 24, '#6b945e'),
      wood2: tree(8, -26, '#8a8a4c') + tree(-9, -8, '#a59a52') + tree(9, 10, '#7d7f45') + tree(-6, 25, '#97924d'),
      garden: rec(-43, 8, 86, 12, '#8db07a', EDGE) + pen('M-40 6v-18M-28 6v-18M-16 6v-18M16 6v-18M28 6v-18M40 6v-18M-42-6h28M14-6h28', '#f3eee0', 2.6) + pth('M-12 8v-14q12-14 24 0V8', 'none', ' stroke="#f3eee0" stroke-width="3"') + [[-34, 13], [-22, 15], [-6, 13], [8, 15], [22, 13], [34, 15]].map(function (p, i) { return cir(p[0], p[1], 2.8, ['#c0577a', '#e0b64a', '#f3eee0'][i % 3], ' stroke="' + INK + '" stroke-width=".8"'); }).join(''),
      mountain: pth('M-20 66V10L0-60l20 70v56z', '#8a93a6', EDGE) + pth('M0-60l9 31-5-4-4 8-5-7-4 4z', '#fbf8f0', EDGE) + pen('M-10 20l6 12-4 14M8 6l-5 16 7 10', '#6b7488', 1.6),
      sea: [-56, -38, -20, -2, 16, 34, 52].map(function (y, i) { return pen('M-19 ' + y + 'q5-8 9.5 0t9.5 0 9.5 0 9.5 0', i % 2 ? '#d5e6ea' : '#4f8296', 3); }).join('') + pth('M-11 6h22l-5 9H-6z', '#8a5f3c', EDGE) + pth('M0 4v-22l11 18z', '#fbf8f0', EDGE),
      stairs: [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return rec(-19, -66 + i * 16.6, 38, 14, i % 2 ? '#d8c39c' : '#e8d8b6', EDGE); }).join('') + rec(-6, -66, 12, 130, '#a8443a', ' opacity=".85"'),
      gate: pen('M-17 42V-26q17-22 34 0v68M-17 42h34M-17-8h34M-17 20h34M-9 42V-34M0 42V-38M9 42V-34', '#3f4a4d', 2.8) + [-9, 0, 9].map(function (x) { return cir(x, -38 + Math.abs(x) / 2, 2.6, '#e0b64a', ' stroke="' + INK + '" stroke-width=".8"'); }).join(''),
      moon: cir(0, 0, 16, '#f4e3a0', EDGE) + cir(-5, -4, 1.8, INK) + cir(5, -4, 1.8, INK) + pen('M-6 5q6 5 12 0', '#a87a2c', 1.8) + cir(-9, 3, 2.4, '#eccb78') + cir(9, 3, 2.4, '#eccb78')
    };

    // ---- the chandelier, all in brass wire: the hook, the crown, the ring, and the drop at the bottom
    var CHAND = { pts: [[170, 14, 'the hook'], [170, 56], [170, 96], [76, 112], [264, 112], [170, 142], [112, 180], [228, 180], [170, 226, 'the drop']],
      lines: [[0, 1], [1, 3, 14], [1, 4, -14], [1, 2], [2, 3, 6], [2, 4, -6], [2, 5], [5, 3, -8], [5, 4, 8], [3, 6, 12], [4, 7, -12], [5, 6, -6], [5, 7, 6], [6, 8, 14], [6, 8, -8], [7, 8, -14], [7, 8, 8], [5, 8]] };
    var CHANDBG = rec(0, 0, 340, 244, '#4b3a42', ' rx="10"') + cir(170, 120, 104, '#5a4750') + cir(170, 120, 70, '#66525b') + [[76, 112], [264, 112], [112, 180], [228, 180]].map(function (p) { return pth('M' + (p[0] - 4) + ' ' + (p[1] - 12) + 'q-3-10 4-18 7 8 4 18z', '#f2c65a', ' opacity=".8"') + rec(p[0] - 3, p[1] - 12, 6, 9, '#efe3c6'); }).join('');

    var lamp = pth('M12 3q5 5 2.6 9h-5.200Q7 8 12 3z', '#f2b134', ' stroke="#8a5a14" stroke-width="1"') + pth('M8 12h8l1.4 5H6.600z', '#c9973f', ' stroke="#5a3a14" stroke-width="1"') + pen('M12 17v4M8.5 21.400h7', '#5a3a14', 1.8);
    var leak = pth('M12 2.600q4 5 4 7.400a4 4 0 0 1-8 0q0-2.4 4-7.400z', '#4a86b0', ' stroke="#24506e" stroke-width="1"') + pth('M5 15h14l-1.6 7H6.600z', '#a8b0b0', ' stroke="#3f4a4d" stroke-width="1.2"') + pen('M5 15h14', '#3f4a4d', 1.8);

    return [
      { id: 'r_sheet', by: 'dot', if: 'ch>=1 ch<=4', title: 'One sheet out of the middle', worth: 30,
        ask: 'This dropped out of somebody’s pantomime program. They’re all made the same way: big sheets of paper, one inside the other, folded down the middle and stitched. I can tell you how many pages there were in the whole of it, just from this. Bet you a pea.',
        spec: { kind: 'answer', type: 'number', answer: 24, max: 99, unit: 'pages', w: 340, h: 178, svg: SHEET, ask: 'How many pages did the whole program have?',
          prompt: 'The program was a pile of sheets, folded down the middle once, all together. Every page had a number, and page 1 was the front. One sheet has come loose. On this side of it are pages 18 and 7.',
          near: { 25: 'So close. Seven and eighteen are twenty-five; but with page 7 there, only six pages come before it.', 18: 'There must be something after page 18. Something comes before page 7.', 12: 'Page 18 is there, in front of you.', 26: 'Too many. How many pages come before page 7?', 28: 'Too many. How many pages come before page 7?', 20: 'Too few. How many pages come before page 7?', 22: 'Too few. How many pages come before page 7?', 36: 'That is twice page 18. The sheet isn’t the middle one.', 6: 'That is how many sheets there were. How many pages is that?' } },
        hints: ['Fold it up again in your head, with the other sheets inside it and outside it.', 'All the pages before page 7 are on the sheets that go outside this one. What is on the other halves of those sheets?', 'Six pages come before page 7. So six pages come after page 18.'],
        done: 'Twenty-four! Most people say twenty-five. Mr. Crisp said thirty, and he’d paid for it.',
        why: 'Every sheet outside this one has as many pages on its left half as on its right. Pages 1 to 6 come before this sheet, so six more come after page 18: twenty-four.' },

      { id: 'r_bags', by: 'ignatius', if: 'ch>=1 ch<=3', title: 'Four bags, one handle', worth: 30,
        ask: 'I put this to every lad who comes for a job. Most of them guess. One of them asked me if he could look at it for a bit. I took that one.',
        spec: { kind: 'answer', type: 'spot', answer: 'c', w: 340, h: 204, svg: MACHINE, ask: 'Which bag goes up?',
          spots: BAGS.map(function (b) { return { id: b.id, x: b.x + b.side * 9, y: 164, r: 25, label: 'Bag ' + b.id.toUpperCase() }; }),
          prompt: 'Somebody turns the red handle the way the arrow goes. A straight belt turns the next wheel the same way round. A crossed belt turns it the other way. Every rope is wound on its own wheel, and hangs down on one side of it. Three of the bags go down, and one goes up.',
          near: { a: 'That wheel turns the way the handle does. So its right-hand side is going down, and the bag goes with it.', b: 'The belt is crossed, so that wheel goes backward. Its left-hand side is going down, and the bag goes with it.', d: 'Two crossed belts, so that wheel is back to turning the way the handle does. Its right-hand side is going down.' } },
        hints: ['Go along it one belt at a time, and say which way each wheel turns before you look at the bags.', 'When a wheel turns the way the arrow goes, its left-hand side is going up, and its right-hand side is going down.', 'A turns with the arrow. B turns against it, and so does C. D turns with it again.'],
        done: 'Hm. When can you start?',
        why: 'A straight belt changes nothing, and a crossed one turns everything after it round. C turns against the arrow, and its rope is on the right, which is the side that goes up.' },

      { id: 'r_boat', by: 'plum', if: 'ch>=1', title: 'Home in the property boat', worth: 35,
        ask: 'The winter before last the drain went, duck, and Pump Court was up to the second step. I went home in the property boat, out of The Smuggler’s Bride. It had wheels on. It held me and one other, and I had three to get home.',
        spec: { kind: 'ferry', seats: 2, rowers: ['plum'], banks: ['The stage door', 'Mr. Plum’s front door'], boat: 'Row across the court', water: '#7d95a0',
          who: [['plum', 'Mr. Plum'], ['cat', 'Bellows'], ['dove', 'A dove'], ['seed', 'Her supper']].map(function (w) { return { id: w[0], name: w[1], svg: CREW[w[0]] }; }),
          never: [['cat', 'dove', 'plum', 'Bellows had never laid a paw on a dove. But then, nobody had ever left him alone with one.'], ['dove', 'seed', 'plum', 'That was to have lasted her until Friday. She has started on the bag.']],
          prompt: 'Mr. Plum has to get himself home, and Bellows the cat, and a dove that he is minding for Mr. Bellweather, and a bag of seed. Only Mr. Plum can row, and he can take one of the three at a time. He can’t leave the cat with the dove, and he can’t leave the dove with the seed.' },
        hints: ['One pair of them would never quarrel, however long you left them. Which?', 'So the dove goes over first. And nothing says that the boat has to come back empty.', 'Take the dove over. Then take the cat, and bring the dove back with you. Then take the seed, and go back for the dove.'],
        done: 'Seven times across, in my slippers. And then it stopped raining.',
        why: 'The dove can’t be left with either of the others. So she goes over first, comes back once, and goes over again last, and the cat and the seed keep each other company.' },

      { id: 'r_trays', by: 'plum', if: 'ch>=3', title: 'The one that won’t go', worth: 40,
        ask: 'Mr. Cole made me four little trays for my birthday, duck, to keep the dominoes in. Seven go in each. Well, they do in three of them. He never said a word about it. I was at it till Whitsun.',
        spec: { kind: 'answer', type: 'choice', answer: 'c', ask: 'Which tray can never be filled?',
          prompt: 'Each tray has sixteen squares. Two of them are blocked with a bit of wood, and fourteen are open. A domino covers two squares, side by side. Three of these trays can be filled with seven dominoes. One can’t.',
          options: Object.keys(TRAYS).map(function (k) { return { id: k, label: k.toUpperCase(), svg: tray(TRAYS[k]) }; }),
          near: { a: 'That one goes in. Lay one across the top, between the blocks, and the rest of them in rows.', b: 'That one goes in. Two across the top, two across the bottom, one standing at each side, and the last one under the blocks.', d: 'That one goes in. Two across the top, one standing at each side, and three across in the space that is left.' } },
        hints: ['It isn’t the number of squares. There are fourteen in every one.', 'Color the squares in, like a chessboard. What does a domino cover, wherever you put it down?', 'One dark square and one light one, every time. So look at the two that are blocked. In three of the trays, one of those is dark and the other is light.'],
        done: 'That’s the one! I went straight in and told Mr. Cole. He said, “Hm.” He was ever so pleased.',
        why: 'On a chessboard, a domino always covers one dark square and one light one. In tray C both of the blocked squares are the same color. That leaves eight of one color and six of the other, and seven dominoes want seven of each.' },

      { id: 'r_glass', by: 'marguerite', if: 'ch>=1 ch<=3', title: 'Long enough', worth: 40,
        ask: 'Ask me something that isn’t about tonight. No, I’ll ask you. I have never once seen my own shoes in that mirror. Mr. Cole said that he’d cut me one that was long enough, and how long did I want it? I said, as long as me. And he just looked at me.',
        spec: { kind: 'answer', type: 'number', answer: 31, max: 199, unit: 'inches', w: 340, h: 200, svg: GLASS, ask: 'How tall must the mirror be?',
          prompt: 'From the tips of her feathers to the soles of her shoes, Marguerite is 62 inches tall. She stands up straight in front of a flat mirror on the wall. What is the shortest mirror that will show her the whole of herself at once, if it is hung at the right height?',
          near: { 62: 'That would do it. So would a good deal less.', 124: 'That would do for two of her, one on top of the other.', 30: 'Nearly. That would show her sixty inches of herself, and leave out two.', 32: 'That would do it, with an inch to spare.' } },
        hints: ['Never mind how far away she stands. It makes no difference.', 'To see her shoes she looks down into the glass. Where does she look: at the very bottom of the wall, or somewhere higher up?', 'She sees her shoes halfway down between her eyes and the floor. And she sees the tips of her feathers halfway up between her eyes and the feathers.'],
        done: 'Thirty-one. That’s what he said. He’d cut it already. He had it behind his back.',
        why: 'In a flat mirror you seem to stand as far behind the glass as you are in front of it. So the glass is halfway between your eyes and everything you see, and half of your height is enough, wherever you stand.' },

      { id: 'r_flat', by: 'harriet', if: 'ch>=1 ch<=3', title: 'The Palace is at the back', worth: 45,
        ask: 'You look as though you want something to do with your hands. Here is the scene dock. We need the Palace, and the Palace is at the back. It always is. I do this one in my head while I am waiting for the kettle.',
        spec: { kind: 'blocks', rows: ['CCC...', 'GF.PPP', 'GFHBA.', '.mHBAE', 'DDHBAE'], goal: { id: 'P', x: 0, y: 1 }, door: 'w', startText: 'Get the Palace out to the stage.',
          looks: { P: { c: '#d9a37f', label: 'The Palace', svg: FLATS.palace }, C: { c: '#c3bcb0', label: 'The street', svg: FLATS.street }, G: { c: '#c9d4b0', label: 'A wood', svg: FLATS.wood }, F: { c: '#ddd3a4', label: 'The other wood', svg: FLATS.wood2 }, D: { c: '#b9cfd8', label: 'The garden', svg: FLATS.garden }, H: { c: '#cfd6e2', label: 'The mountain', svg: FLATS.mountain }, B: { c: '#8fb6c2', label: 'The sea', svg: FLATS.sea }, A: { c: '#b9a88c', label: 'The staircase', svg: FLATS.stairs }, E: { c: '#c8cfc6', label: 'The gate', svg: FLATS.gate }, m: { c: '#3f4a68', label: 'The moon', svg: FLATS.moon, way: 'both' } },
          prompt: 'The Palace has to go out on the left, to the stage. Every flat stands in its groove, and slides only the way that it lies: along, or up and down. The moon is on a stick, and goes anywhere. Nothing turns, and nothing may be lifted.' },
        hints: ['The two woods stand in the way. They only go up and down, and there is no room for them above. So both of them have to end up below the Palace.', 'The wood at the edge cannot go down until the garden has moved over, and the garden cannot move until the mountain has gone up by one. The street has to make room for all of it.', 'The moon ends up in the top corner on the left, over the two woods. That is the way round it. It is also where a moon ought to be.'],
        done: 'Yes. And then everything has to go back again, for the second house.',
        why: 'The Palace needs its whole row clear, and the woods can only leave it downward. The garden lets one of them down, and the moon has to climb round into the corner to make room for the other.' },

      { id: 'r_cards', by: 'cosmo', if: 'ch>=1 ch<=3', title: 'Wherever there is a dove', worth: 40,
        ask: 'Four cards, dear heart, from a pack that I had made. A bird on the one side, always, and on the other side a heart or a spade. And I tell you this: wherever there is a dove, there is a heart on the back of it. I have been known to lie.',
        spec: { kind: 'answer', type: 'choice', answer: 'ds', w: 340, h: 124, svg: TABLE, ask: 'Which cards must you turn over, to catch him if he is lying?',
          prompt: 'On the table are a dove, an owl, a heart and a spade, and you can’t see what is behind any of them. “Every dove has a heart on its back,” he says. You want to be certain whether that is true of these four, and to turn over no more cards than you must.',
          options: [{ id: 'd', label: 'Only the dove', svg: hand(['dove']) }, { id: 'dh', label: 'The dove and the heart', svg: hand(['dove', 'heart']) }, { id: 'ds', label: 'The dove and the spade', svg: hand(['dove', 'spade']) }, { id: 'all', label: 'All four of them', svg: hand(FOUR) }],
          near: { d: 'And if there is a dove on the back of the spade? You would never know.', dh: 'Suppose that you turn over the heart, and there is an owl. He never said that owls couldn’t have hearts.', all: 'That would do it. But two of those cards can’t tell you anything, whatever is on the back.' } },
        hints: ['Forget what he said that there is. What would there have to be, to make him a liar?', 'Only one thing: a card with a dove on one side and a spade on the other.', 'Which of the four could turn out to be that card? Not an owl. Not a heart.'],
        done: 'The dove and the spade. Dear heart, I am proud of you. Everybody turns over the heart. I have eaten for a month on that heart.',
        why: 'Only a dove with a spade behind it would make him a liar. That could be the dove or the spade. There’s no dove on the front of the owl, and there’s no harm in anything that might be behind the heart.' },

      { id: 'r_share', by: 'barnaby', if: 'clue:bills ch<=4', title: 'Four gentlemen', worth: 45,
        ask: 'They sent me a plan, you know. There are four of them in the Syndicate, and they mean to share out my stalls. All four pieces the same size, and the same shape. And every man is to have one lamp, and one leak. They had been round with an umbrella.',
        spec: { kind: 'divide', rows: ['##.B..##', 'B.A...A.', '.A...A.B', '##..B.##'], parts: 4, each: 'AB', same: true, marks: { A: { label: 'a lamp', svg: lamp }, B: { label: 'a leak', svg: leak } }, colors: ['#e3a18f', '#93bfae', '#e5c878', '#a9b7e0'],
          prompt: 'Cut the floor into four pieces of the same size and the same shape (they may be turned round, or turned over). Every piece gets one lamp and one leak.' },
        hints: ['Twenty-four squares and four gentlemen: that is six squares each.', 'Straight down the middle and straight across looks fair. But then one gentleman gets two leaks, and another gets none.', 'One gentleman has the whole of the top row, and the two squares under the left-hand end of it.'],
        done: 'I did it on the back of the letter, in ten minutes. I was rather proud of it. Then I remembered what it was.',
        why: 'Each piece is four squares in a row, with two more under one end. The four of them go round the middle like the sails of a windmill.' },

      { id: 'r_chandelier', on: 'chandelier', title: 'Never lift your finger', worth: 25,
        ask: 'There is dust on the brass rail, right along the front of the circle, and somebody has drawn the chandelier in it with one finger. Underneath: “ONE LINE. NEVER LIFTED IT. C. B., AND A VERY DULL TUESDAY.”',
        spec: { kind: 'trace', w: 340, h: 244, pts: CHAND.pts, lines: CHAND.lines, svg: CHANDBG,
          prompt: 'Draw the chandelier in one line. Go along every line once, and only once, without lifting your finger.' },
        hints: ['Count the lines that meet at each point. Where there are two, or four, or six, you can always come in and go out again.', 'Two of the points have an odd number of lines. You have to begin at one of those, and end at the other.', 'There is only one line at the hook. Start there, and finish at the drop at the bottom.'],
        done: 'You look at your finger. It is black. So is one of Mr. Bellweather’s cuffs, now that you come to think of it.',
        why: 'Every time you go through a point you use up two of its lines. So a point with an odd number must be where you start, or where you stop. There are just two of them: the hook, and the drop.' }
    ];
  })();

  // ================================================================ WHERE THINGS ARE
  var PLACE = {
    flipbook: 'room:foyer', hat_pin: 'room:foyer', pinion: 'room:foyer', overcoat: 'room:foyer', cloak_ticket: 'room:foyer',
    band_part: 'room:stalls', opera_glasses: 'room:circle', chalk_stick: 'room:trap_room'
  };
  Object.keys(PLACE).forEach(function (id) { if (S.items[id]) S.items[id].at = PLACE[id]; });
  Object.keys(S.items).forEach(function (id) { if (!S.items[id].at) S.items[id].at = 'offstage'; });

  S.ui = {
    partnerWords: ['partner', 'other self', 'other half'], partnerRole: 'your partner',
    nameA: 'Alma', nameB: 'Reuben',
    accuseBanner: 'Say who it was', accuseKicker: 'The Vanishing Act',
    accuseWait: 'There have to be two of you to say it.', chooseNeeds: 'There have to be two of you to say it.',
    chooseNote: 'Both of you have to say the same thing.',
    sendHint: 'Small things go across on the cash railway, between the box office and the stage door.', sendZone: 'the cash railway',
    alone: 'There is nobody here to give it to.',
    finding: 'Finding the other half of the theater…', offlineBanner: 'The other end of the tube is not answering.', offlineDot: 'quiet',
    partnerAway: 'Somewhere on the other side of the building.', endButton: 'The epilogue', told: 'The house is dark.'
  };
  S.keepsake = {
    name: 'cloakroom ticket number 13',
    keeper: 'Keeper of Unclaimed Cloakroom Tickets',
    label: 'Checked at five to nine. He said he would not be long. They all say that.',
    svg: '<path d="M12 30h76a4 4 0 0 1 4 4v8a8 8 0 0 0 0 16v8a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4v-8a8 8 0 0 0 0-16v-8a4 4 0 0 1 4-4Z" fill="#f2e6c8" stroke="#6b5a40" stroke-width="2.4" stroke-linejoin="round"/><path d="M33 34v32" stroke="#6b5a40" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round" fill="none"/><rect x="40" y="37" width="42" height="26" rx="2" fill="none" stroke="#8d2b2b" stroke-width="1.4"/><text x="61" y="58" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="22" fill="#8d2b2b">13</text><path d="M19.6 44.4c3.4-1.2 6-1 9.4-.6L20.4 55.6c3-.7 6-.7 9.2.3M21.8 50h5.2" fill="none" stroke="#3a3028" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
  };

  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.vanishing = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
