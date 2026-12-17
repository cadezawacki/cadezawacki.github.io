/* Practice Night at the Lamplight Office — the optional practice case for the Keepers engine.
 *
 * A short tutorial that comes before any of the real stories, for one player or two. Played
 * alone, the player is A and B is Sam, a scripted practice partner driven by keepers-bot.js from
 * S.bot (below; Sam's join marks the pf flag B.bot). Played by two people from an invite link,
 * B is a second trainee with lessons of their own (STEPS_B), mirroring what Sam does. Mabel, who has trained
 * partners for forty years, teaches one thing at a time, in order: each lesson is a step whose
 * narration says exactly what to type next; the Notes tab lists the steps of the current
 * chapter as goals; `hint` always explains the current step. A toy case (a lemon cake that has
 * gone missing) runs through it all and closes with an accusation and a choice.
 *
 * Steps are data (STEPS, below): each becomes a trigger that fires once, in order, when the
 * step's `when` holds (state, or the event just played by A), plus a goal and a hint.
 * UMD: window.__KeepersStories.practice in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'practice', v: 1, practice: true,
    title: 'Practice Night',
    kicker: 'Learn the ropes at the Lamplight Office',
    blurb: 'Before your first real case: one evening at the Lamplight Office, where Mabel has trained partners of every kind for forty years. You’ll learn what you can type, how to work as a pair, and how a case closes — and there’s a lemon cake, which is about to go missing.',
    start: { A: 'front', B: 'sorting' },
    startItems: { A: [], B: [] },
    selfWatch: false,
    sendText: 'You pop {item} into the brass message tube by the door. It whooshes away through the walls toward {them}.',
    recvText: '{item} shoots out of the message tube beside you with a thump — sent by {me}.',
    watchText: 'You stand where you can see {npc}’s face and hands, and say nothing at all.',
    waitText: 'You wait. The radiator ticks. Somewhere a clock considers whether it’s ten o’clock yet, and decides not.',
    help: 'Type what you want to do, in plain words. Useful ones: *look* (*l*), *examine* (*x*) something, *take*, *drop*, *open*, *read*, *inventory* (*i*), directions (*north* or *n*, *south*, *east*, *west*, *up*, *down*), *go to* a place, *talk to* someone, *ask* someone *about* something, *show* a thing *to* someone, *give* a thing *to* your partner, *send* a thing, *watch* someone, *push*, *wait*, *listen*, *smell*, *hint*. Start a line with a quote mark (*"hello*) to talk to your partner. And try anything else you like — you can’t break anything.'
  };

  S.areas = { office: 'The Lamplight Office' };

  S.chapters = [
    { title: 'Eyes and Hands', sub: 'Looking, taking, opening', music: 'village', time: 'dusk' },
    { title: 'Two of You', sub: 'Talking, signaling, passing things', music: 'evening', time: 'dusk',
      intro: 'North of the front office, in the sorting room, a radio is playing dance music to nobody in particular. Time the two of you met.' },
    { title: 'Asking Questions', sub: 'People, topics and tells', music: 'mystery', time: 'night',
      intro: 'Mabel goes off to the kitchenette to put the kettle on, humming. The humming stops. There is a long and terrible silence, and then her voice comes ringing down the passage: {@mabel}“My CAKE!” And then, lower, and a good deal worse: {@mabel}“Gus! If that dog has had it, he sleeps in the YARD!”' },
    { title: 'Putting It Together', sub: 'The board, a puzzle, two pairs of hands', music: 'intrigue', time: 'night',
      intro: 'Somewhere safe, Gus says. Safe from what, he won’t say, and he won’t say where. But somewhere in this little office is a whole lemon cake, and the two of you are going to find it.' },
    { title: 'Closing the Case', sub: 'An accusation, and a decision', music: 'evening', time: 'night',
      intro: 'Gus comes in from the lodge with his cap in his hands, and stands by the door looking at his boots. Biscuit, who has been sitting in front of the dresser all this while, gets up, crosses the kitchenette, and sits down heavily on Gus’s boots.\n@mabel: Well, partners? Who, how and why?' },
    { title: 'Epilogue', sub: '', music: 'epilogue', time: 'night' }
  ];

  // ================================================================ ROOMS
  var NOEXIT = [{ say: 'There’s no way out in that direction. (The ways out of a room are listed at the end of a *look*.)' }];
  S.rooms = {
    front: {
      name: 'The Front Office', short: 'Front Office', area: 'office', pos: [2, 2.3], amb: 'room', surface: 'wood',
      nouns: 'front, office, front office, front room, reception, counter',
      desc: 'A small, warm office at the top of a tall, narrow building, smelling of ink and toast. A long wooden counter with a brass bell on it, an umbrella stand shaped like an elephant’s foot, and Mabel’s enormous desk, buried in paper, with a green lamp and a top drawer that sticks. North, a door to the sorting room; west, the porter’s lodge.',
      exits: { n: 'sorting', w: 'lodge' },
      items: ['umbrella', 'card'],
      noexit: NOEXIT,
      listen: [{ if: 'ch<=1', say: 'The radiator ticks. From somewhere to the north comes the sound of someone singing along to the radio, badly.' }, { say: 'The radiator ticks. Rain on the windows.' }],
      smell: 'Ink, toast, and — very faintly — lemon.',
      verbs: { ring: [{ do: 'pset:tried', say: 'Ding! The bell is louder than it has any right to be.\n@mabel: Yes, dear? I’m right here.' }] }
    },
    sorting: {
      name: 'The Sorting Room', short: 'Sorting', area: 'office', pos: [2, 1],
      amb: 'room', surface: 'wood', nouns: 'sorting, sorting room, post room, mail room',
      desc: 'A long table under a bright lamp, walls of pigeonholes with names on them, sacks of the evening post slumped in a corner, and a little radio playing dance music to nobody. A narrow stair goes up to the archive. The kitchenette is east; the front office, back south.',
      exits: { s: 'front', e: 'kitchen', u: 'archive' },
      items: ['postcard', 'parcel'],
      noexit: NOEXIT,
      listen: 'A dance band on the radio, very far away, playing something you almost know.',
      smell: 'Brown paper, string, and other people’s parcels.'
    },
    kitchen: {
      name: 'The Kitchenette', short: 'Kitchenette', area: 'office', pos: [3.4, 1],
      amb: 'rain', surface: 'wood', nouns: 'kitchen, kitchenette, galley',
      desc: [
        { if: 'dresser_moved', say: 'A kitchenette the size of a cupboard: a kettle, a sink, a tea caddy, and a window running with rain. The tall old dresser is back in its own pale patch on the wallpaper, and beside it, in the wall, is the little door of the cold cupboard.' },
        { say: 'A kitchenette the size of a cupboard: a kettle, a sink, a tea caddy, a window running with rain, and a tall old dresser crowded with cups — standing, now you look at it, a little crooked. The sorting room is back west.' }
      ],
      exits: { w: 'sorting' },
      items: ['plate', 'cake'],
      noexit: NOEXIT,
      listen: 'The kettle, muttering to itself. Rain on the window.',
      smell: [{ if: 'ch>=2', say: 'Lemon. Strongly. Wherever the cake has gone, it can’t have gone far.' }, { say: 'Lemon, and warm sugar. Somebody has been baking.' }]
    },
    archive: {
      name: 'The Archive', short: 'Archive', area: 'office', pos: [1.2, 0],
      amb: 'rain', surface: 'wood', nouns: 'archive, attic, roof, files',
      desc: 'A low attic room under a skylight, lined with shelves of box files going back forty years. Rain drums on the glass — and drips through it, into a bucket that was full some time ago. By the top of the stair, [[rota|the night rota is pinned to a notice board|there is a notice board with nothing on it but pins]]. The stair goes back down.',
      exits: { d: 'sorting' },
      items: ['rota'],
      noexit: NOEXIT,
      listen: 'Rain on the skylight, and the plink, plink, plink of the bucket.',
      smell: 'Old paper, and wet.'
    },
    lodge: {
      name: 'The Porter’s Lodge', short: 'Lodge', area: 'office', pos: [0.6, 2.3],
      amb: 'room', surface: 'wood', nouns: 'lodge, porters lodge, porter',
      desc: 'A snug little box of a room by the stairs, with a hatch onto the landing, a wall of keys on hooks, [[kettle|a kettle of its own, ]]and a dog basket the size of a rowboat. The porter’s desk faces the door. The front office is back east.',
      exits: { e: 'front' },
      noexit: NOEXIT,
      listen: 'Somebody’s stomach, rumbling. It might be the dog’s.',
      smell: 'Dog, mostly. Under the dog, faintly: lemon.'
    }
  };

  // ================================================================ ITEMS
  var CARD_TEXT = 'Mabel’s handwriting, in green ink:\nTHE LAMPLIGHT RULES.\n1. Two heads are better than one.\n2. Say what you see.\n3. Stuck? Ask for a hint. There’s no shame in it.\n4. Cake at ten o’clock sharp.';
  var ROTA_TEXT = 'The night rota, in Gus’s careful capitals:\n8.00 — LOCK STREET DOOR. (G.)\n9.00 — WALK BISCUIT. (G.)\n9.40 — KITCHENETTE. URGENT CAKE BUSINESS. (G.)\n10.00 — CAKE!!! (Mabel)\nAnd at the bottom, underlined twice: “Cold cupboard: new code 3-1-4. DON’T TELL BISCUIT.”';
  S.items = {
    umbrella: {
      name: 'green umbrella', nouns: 'umbrella, brolly, green umbrella, duck, umbrella down', art: 'umbrella',
      desc: { do: 'set:x_umbrella pset:x_umbrella', say: 'A big green umbrella with a duck’s-head handle, dripping steadily onto everything. A paper tag on the strap: FOUND ON THE NUMBER 9 TRAM — TUESDAY.' },
      verbs: {
        open: { do: 'pset:tried', say: 'You put it up, indoors. From somewhere in the office, Mabel: “Not indoors, dear! It’s bad luck!” You put it down again.' },
        use: { say: 'It’s for rain. There’s rain in the archive, as it happens.' },
        put: { do: 'place:umbrella', say: 'You put the umbrella down.' }
      }
    },
    card: {
      name: 'rules card', nouns: 'card, rules, rules card, white card, index card, little card', art: 'card',
      hidden: '!drawer_open',
      desc: { do: 'set:read_card pset:read_card', say: CARD_TEXT }
    },
    postcard: {
      name: 'postcard', nouns: 'postcard, sams postcard, picture postcard, goat', art: 'postcard',
      desc: 'A postcard of a mountain with a goat on it, addressed in purple ink to {B}, c/o THE LAMPLIGHT OFFICE. On the back: “Thinking of you on your big night. Mind the cake. Love, Aunt Peg.” There is a small goat drawn under the name.'
    },
    // The second trainee's first lesson (two-player practice only: hidden when Sam plays B).
    parcel: {
      name: 'brown parcel', nouns: 'parcel, brown parcel, package, string, label, brown paper', art: 'box', hidden: 'B.bot',
      desc: { do: 'pset:x_parcel', say: 'A brown-paper parcel the size of a loaf, tied with string that has mostly given up. The label, in green ink: FOR THE NEW PARTNERS — WITH LOVE, M.' },
      verbs: { open: [{ do: 'run:parcel' }], untie: [{ do: 'run:parcel' }], unwrap: [{ do: 'run:parcel' }], search: [{ do: 'run:parcel' }] }
    },
    note: {
      name: 'welcome note', nouns: 'note, welcome note, letter, tissue, rules', art: 'note',
      desc: { do: 'pset:read_note', say: 'Mabel’s handwriting again, in green ink, on paper that smells of lemons:\nWELCOME, PARTNERS. THE LAMPLIGHT RULES.\n1. Two heads are better than one.\n2. Say what you see.\n3. Stuck? Ask for a hint. There’s no shame in it.\n4. Cake at ten o’clock sharp.' }
    },
    plate: {
      name: 'blue plate', nouns: 'plate, blue plate, cake plate, good plate, crumbs, cloth', art: 'plate', clue: 'crumbs', clueOnLook: true,
      desc: 'Mabel’s good blue plate, with a willow pattern round the rim. Not a slice of cake left on it — just a scatter of crumbs, and a glitter of yellow lemon sugar.',
      verbs: { eat: { say: 'You lick a finger and dab up a crumb. Lemon. Very good lemon.', do: 'pset:tried' } }
    },
    rota: {
      name: 'night rota', nouns: 'rota, night rota, duty rota, list, schedule', art: 'sheet',
      desc: { do: 'set:read_rota pset:read_rota clue:rota', say: ROTA_TEXT }
    },
    cake: {
      name: 'lemon cake', nouns: 'cake, lemon cake, lemon drizzle, note', art: 'cake', take: false,
      hidden: '!cupboard_open',
      fixedText: '@mabel: Hands off! It’s evidence until the case is closed.',
      desc: 'Three layers of lemon drizzle — perfect, entire, untouched — crusted with yellow sugar. Propped against it, a note in Gus’s capitals: SAFE FROM BISCUIT. AND BISCUIT SAFE FROM THE YARD. — G.',
      verbs: { eat: { say: '@mabel: Not until the case is closed!' } }
    }
  };

  // ================================================================ FEATURES
  // A gentle reply for taking furniture, that also says what to do now.
  function stay(text) { return [{ say: text }]; }
  var WOOL = [
    { if: 'solved:wool', say: 'It’s all untangled. Mabel will never know, unless Biscuit tells her.' },
    { do: 'puzzle:wool', say: 'You kneel down by the basket and start on the wool, one strand at a time.' }
  ];
  var DRESSER_PUSH = [
    { if: 'dresser_moved', say: 'It’s back where it belongs. Leave it there, or Mabel will have words.' },
    { if: 'ch<3', say: 'You lean on the dresser. It weighs about as much as a piano and has no intention of going anywhere. (Why would you want it to?)' },
    { if: 'isA', do: 'hold:dresser:a' },
    { do: 'hold:dresser:b' }
  ];
  var CUPBOARD_OPEN = [
    { if: 'solved:cupboard', say: 'The cold cupboard stands open, breathing out cold air. The cake sits on the shelf inside.' },
    { do: 'puzzle:cupboard', say: 'A brass lock with three number wheels. You’ll need the code.' }
  ];
  // "set lock to 314", "turn wheels to 3 1 4"
  function codeRule(ctx) {
    var x = String((ctx.ev && ctx.ev.x) || '').replace(/[^0-9]/g, '');
    if (ctx.S.solved.cupboard) { ctx.say(CUPBOARD_OPEN); return; }
    if (x === '314') { ctx.act('solve:cupboard'); return; }
    if (x) { ctx.to(ctx.me, 'You turn the wheels to ' + x.split('').join('-') + '. The lock doesn’t budge.'); return; }
    ctx.say(CUPBOARD_OPEN);
  }
  S.features = {
    // front office
    knitting: {
      room: 'front', name: 'knitting basket', nouns: 'knitting basket, basket, knitting, wool, yarn, strands, needles, knitting needles', chipLabel: 'Look at the knitting', chipCmd: 'examine knitting',
      desc: [
        { if: 'solved:wool', say: 'Mabel’s knitting basket, back by the radiator where it belongs: five balls of wool wound tidy, and a half-made scarf in green stripes with the needles through it.' },
        { do: 'puzzle:wool', say: 'Mabel’s knitting basket lies on its side by the radiator. Somebody with four legs has been through it: wool in every color runs every which way between the pins on her corkboard, crossed and recrossed in a cat’s cradle that would make a cat weep.' }
      ],
      verbs: { untangle: WOOL, open: WOOL, search: WOOL, take: WOOL, use: WOOL, pull: WOOL, tie: WOOL }
    },
    counter: { room: 'front', name: 'counter', nouns: 'counter, long counter', chip: false, desc: 'A long wooden counter, worn pale where forty years of elbows have leaned on it.', verbs: { take: stay('The counter is staying put. (You can *take* small things — like the umbrella.)') } },
    desk: {
      room: 'front', name: 'desk', nouns: 'desk, mabels desk, big desk, lamp, green lamp', chip: false,
      desc: 'Mabel’s desk: a landslide of paper[[pens|, three pens]][[teacup|, a cold cup of tea]] and a green lamp. The top drawer sticks.',
      verbs: { take: stay('Mabel’s desk has been here since before Mabel. It isn’t going anywhere.'), open: [{ do: 'run:drawer' }], search: [{ do: 'run:drawer' }] }
    },
    drawer: {
      room: 'front', name: 'drawer', nouns: 'drawer, top drawer, desk drawer', chipLabel: 'Open the drawer', chipCmd: 'open drawer',
      desc: [{ if: 'drawer_open', say: 'The drawer hangs open: [[stubs|pencil stubs, ]][[bands|rubber bands, ]][[mints|a tin of mints|a faint smell of peppermint]].' }, { say: 'The top drawer of Mabel’s desk. It sticks.' }],
      verbs: { open: [{ do: 'run:drawer' }], pull: [{ do: 'run:drawer' }], unlock: [{ do: 'run:drawer' }], close: 'You shove it shut. It will stick again now. You’ve made an enemy.', any: 'The drawer sticks. Try *open drawer*.' }
    },
    stand: {
      room: 'front', name: 'umbrella stand', nouns: 'stand, umbrella stand, elephant, foot', chip: false,
      desc: 'A brass umbrella stand shaped like an elephant’s foot. Empty, and slightly alarming.',
      verbs: { 'put:umbrella': { do: 'place:umbrella', say: 'You slot the umbrella into the elephant’s foot, where it drips quietly.' }, take: stay('It’s heavier than it looks. Leave the elephant be.') }
    },
    bell: {
      room: 'front', name: 'bell', nouns: 'bell, brass bell, service bell', chipLabel: 'Ring the bell', chipCmd: 'ring bell',
      desc: 'A brass bell for service. PLEASE RING, says a card. So you could.',
      verbs: { ring: { do: 'pset:tried', say: 'Ding! The bell is louder than it has any right to be.\n@mabel: Yes, dear? I’m right here.' }, push: { do: 'pset:tried', say: 'Ding!\n@mabel: Yes, dear?' }, take: stay('The bell is screwed to the counter. Somebody tried that before you.') }
    },
    // sorting room
    table: { room: 'sorting', name: 'table', nouns: 'table, long table', chip: false, desc: 'A long table scarred with forty years of string-cutting. Parcels[[labels|, labels]][[twine|, a ball of twine]].' },
    pigeonholes: { room: 'sorting', name: 'pigeonholes', nouns: 'pigeonholes, pigeon holes, holes, names, slots', chip: false, desc: 'A wall of little wooden boxes with names on them: MABEL, GUS, BISCUIT ([[ball|empty but for a rubber ball|empty]]), and two new ones, freshly lettered: {A} and {B}.' },
    sacks: { room: 'sorting', name: 'sacks', nouns: 'sacks, post, mail, evening post, parcels', chip: false, desc: 'The evening post, waiting to be sorted. Not tonight’s job.', verbs: { take: stay('Not tonight’s job. Leave the post for the morning.'), search: 'Nothing in there for you[[postcard| — the postcard on the table is {B}’s, though]].' } },
    radio: {
      room: 'sorting', name: 'radio', nouns: 'radio, wireless, music', chip: false,
      desc: 'A brown radio the size of a loaf, playing dance music very quietly.',
      verbs: { listen: { do: 'pset:tried', say: 'A dance band, very far away, playing something you almost know.' }, turn: { do: 'pset:tried', say: 'You turn the radio off. Somewhere, someone says “Hey!” You turn it back on.' }, play: { do: 'pset:tried', say: 'You turn it up a little. A trombone, sounding pleased with itself.' } }
    },
    // kitchenette
    dresser: {
      room: 'kitchen', name: 'dresser', nouns: 'dresser, tall dresser, old dresser, cups, wallpaper, patch',
      desc: [
        { if: 'dresser_moved', say: 'The old dresser, back in its own pale patch on the wallpaper, every cup still rattling faintly with the indignity of it.' },
        { if: 'ch>=3', do: 'set:x_dresser', say: 'A tall old dresser crowded with cups and jugs. It stands a good foot to the left of a pale patch on the wallpaper, where it has plainly stood for thirty years — and behind its edge you can see the corner of a little door, with a brass lock. It’s far too heavy for one person. (*push dresser* — and {them} has to push at the same moment.)' },
        { say: 'A tall old dresser crowded with cups and jugs. It stands a little crooked — a good foot to the left of a pale patch on the wallpaper, where it has plainly stood for thirty years.' }
      ],
      verbs: { push: DRESSER_PUSH, pull: DRESSER_PUSH, boost: DRESSER_PUSH, go: DRESSER_PUSH, take: stay('The dresser weighs about as much as a piano. Nobody is taking it anywhere — though somebody has moved it.') }
    },
    cupboard_shut: {
      room: 'kitchen', name: 'little door', nouns: 'cupboard, cold cupboard, little door, door, lock', chip: false, if: '!dresser_moved',
      desc: 'Only the corner of a little door shows behind the dresser. The dresser’s in the way.',
      verbs: { any: 'The dresser’s in the way — it’s been shoved right across that little door.' }
    },
    cupboard: {
      room: 'kitchen', name: 'cold cupboard', nouns: 'cupboard, cold cupboard, little door, door, lock, wheels, combination', if: 'dresser_moved',
      chipLabel: 'Open the cold cupboard', chipCmd: 'open cupboard',
      desc: [{ if: 'solved:cupboard', say: 'The cold cupboard stands open, breathing out cold air.' }, { say: 'A little door in the wall, with a brass lock: three number wheels.' }],
      verbs: { open: CUPBOARD_OPEN, unlock: codeRule, use: CUPBOARD_OPEN, turn: codeRule, set: codeRule }
    },
    kettle: { room: 'kitchen', name: 'kettle', nouns: 'kettle, sink, tea, tea caddy, caddy', chip: false, desc: 'A dented kettle on a gas ring, muttering to itself. Mabel will make the tea; Mabel always makes the tea.', verbs: { use: 'Mabel will make the tea. Mabel always makes the tea.', turn: 'Mabel will make the tea. Mabel always makes the tea.' } },
    window: { room: 'kitchen', name: 'window', nouns: 'window, rain, glass', chip: false, desc: 'Rain, running down the glass. Below, the wet roofs of the city and a tram going home.', verbs: { open: 'You open it an inch. Rain comes in. You close it again.' } },
    // archive
    noticeboard: { room: 'archive', name: 'notice board', nouns: 'notice board, board, pinboard, corkboard', chipLabel: 'Read the rota', chipCmd: 'read rota', desc: 'A cork board by the stair. [[rota|Pinned to it: the night rota.|Nothing on it now but pins.]]' },
    shelves: { room: 'archive', name: 'shelves', nouns: 'shelves, files, box files, boxes', chip: false, desc: 'Forty years of box files, labeled in Mabel’s green ink: CASES, 1985–1986. CASES, 1987. LOST PROPERTY (UMBRELLAS), 1987–2004.', verbs: { search: 'You could spend a week up here. Not tonight.', take: stay('Leave the files. Mabel knows exactly where every one of them is.') } },
    skylight: { room: 'archive', name: 'skylight', nouns: 'skylight, glass, leak, drip, bucket', chip: false, desc: 'The skylight leaks, steadily, into a bucket that was full some time ago.', verbs: { take: stay('Even the bucket is staying where it is. It has a job to do.') } },
    // lodge
    keys: { room: 'lodge', name: 'keys', nouns: 'keys, hooks, wall of keys', chip: false, desc: 'Forty keys on forty hooks, each with a paper label in Gus’s capitals. None of them says CAKE.', verbs: { take: stay('Those are Gus’s keys. A porter’s keys are a porter’s pride.') } },
    basket: { room: 'lodge', name: 'dog basket', nouns: 'basket, dog basket, bed', chip: false, desc: 'A dog basket the size of a rowboat[[coat|, lined with an old coat]]. Dog hair. No crumbs.' },
    gusdesk: { room: 'lodge', name: 'porter’s desk', nouns: 'porters desk, porter desk', chip: false, desc: [{ if: 'caught:gus_cake', say: 'Gus’s desk: [[ledger|a ledger, ]][[pencil|a pencil behind nothing, ]][[mug|a mug that says WORLD’S OKAYEST PORTER|a ring where the mug stood]][[blotter| — and on the blotter, a little glitter of yellow sugar]].' }, { say: 'Gus’s desk: [[ledger=a ledger; pencil=a pencil; mug=a mug that says WORLD’S OKAYEST PORTER|a ring where the mug stood]].' }] }
  };

  // ================================================================ PEOPLE (and a dog)
  S.npcs = {
    mabel: {
      name: 'Mabel', title: 'who runs the Lamplight Office', suspect: true, art: 'mabel', nouns: 'mabel, mentor, boss, teacher, woman',
      desc: 'A small, square woman of seventy in a cardigan with every pocket full, her reading glasses pushed up into a cloud of white hair. She has trained more partners than she can count, and still remembers all their names.',
      loc: [{ if: 'ch>=2', room: 'kitchen' }, { room: 'front' }],
      greet: [
        { if: 'ended', say: '@mabel: Off you go, then. Come back and tell me about your first real case.' },
        { if: 'ch>=4', say: '@mabel: Well? Who, how and why? Type *accuse* when you’re ready. Don’t mind me.' },
        { if: 'ch=3', say: '@mabel: Somewhere safe, he says. In my own office! Find it, partners.' },
        { if: 'ch=2', say: '@mabel: Ask away, dear. While you’re talking to someone, the buttons under the story turn into topics — tap one, or type *ask Mabel about the cake*.' },
        { if: 'ch=0', say: '@mabel: Hello, dear. We can chat — while you’re talking to someone, the buttons under the story turn into topics, and *bye* ends the conversation. But do what I said first. If you forget what that was, type *hint*.' },
        { say: '@mabel: Hello, dear. While you’re talking to someone, the buttons under the story turn into topics. Say *bye* when you’re done.' }
      ],
      topics: {
        cake: {
          label: 'The cake', nouns: 'cake, lemon cake, lemon, drizzle, missing, gone',
          rules: [
            { if: 'ch>=2', do: 'clue:mabel_cake clue:warning', say: '@mabel: Lemon drizzle, three layers, my mother’s recipe. I iced it at six and set it on my good blue plate under a cloth at half past nine. At ten o’clock: gone. Nobody comes back here but me, Gus — and that dog. And that dog is on his last warning.' },
            { say: '@mabel: Lemon drizzle, three layers. It’s in the kitchenette, under a cloth, and nobody touches it until ten o’clock. Rule four.' }
          ]
        },
        gus: { label: 'Gus', nouns: 'gus, porter, night porter', do: 'pset:asked_gus', say: '@mabel: Gus has been our night porter for twenty-two years. Heart of gold, appetite like a horse, and soft as butter about that dog. He writes everything he does on the rota in the archive. Everything.' },
        biscuit: { label: 'Biscuit', nouns: 'biscuit, dog, warning, last warning, ham, yard', do: 'clue:warning', say: '@mabel: Biscuit is Gus’s dog, officially. In practice he is everybody’s dog, and everybody’s supper is his supper. At Christmas it was the ham — the whole ham — and I told Gus: once more, and that dog sleeps in the yard.' },
        sam: { label: 'Your partner', nouns: 'sam, partner, trainee, other trainee', say: '@mabel: You’ll look after each other — that’s what partners are for. Two people working together always see more than one.' },
        office: { label: 'The Lamplight Office', nouns: 'office, lamplight, practice, training, partners, case', say: '@mabel: Forty years I’ve trained partners up here. Reporters, couriers, inspectors — whoever comes up the stairs. Every case works the same way: look closely, ask, share what you find, and do the heavy things together.' }
      },
      shows: {
        plate: [
          { if: 'ch>=2', do: 'clue:sugar', say: '@mabel: Look at that — lemon sugar, all round the rim. Whoever took my cake got it all over themselves. That sugar sticks to everything: cuffs, whiskers, consciences.' },
          { say: '@mabel: My good blue plate! Put it back, dear — there’s a cake going on it at ten.' }
        ],
        umbrella: { say: '@mabel: Number 9 tram, Tuesday. Somebody will come for it. They always do.' },
        card: { say: '@mabel: My rules. Every word true.' },
        postcard: [{ if: 'isB', say: '@mabel: Aunt Peg and her goats! Keep that safe, dear.' }, { if: 'isA', say: '@mabel: That’s {B}’s. Hand it over, dear.' }],
        '*': { say: '@mabel: Very nice, dear. What about it?' }
      },
      gives: {
        umbrella: { say: '@mabel: Oh no you don’t. Lost property goes in the stand, or on the floor. Just *drop* it.' },
        plate: { say: '@mabel: You keep hold of it, dear. It’s evidence now.' },
        '*': { say: 'Mabel pats your hand and gives it back.\n@mabel: You hang on to that.' }
      },
      verbs: {
        take: { say: '@mabel: I am not lost property, dear.' },
        hug: { do: 'pset:tried', say: 'You give Mabel a hug. She pats your back.\n@mabel: Steady on. There’s work to do.' },
        hold: { do: 'pset:tried', say: 'You pat Mabel’s arm. She pats yours back.' }
      },
      bye: { say: '@mabel: Off you go.' }
    },

    gus: {
      name: 'Gus', title: 'the night porter', suspect: true, art: 'gus', nouns: 'gus, porter, night porter, man',
      desc: [
        { if: 'caught:gus_cake', say: 'A big, slow, gentle man in a porter’s gray coat with brass buttons, his cap pushed back, and a mustache like a scrubbing brush. There’s a glitter of yellow sugar on his right cuff, and he knows you’ve seen it.' },
        { say: 'A big, slow, gentle man in a porter’s gray coat with brass buttons, his cap pushed back, and a mustache like a scrubbing brush. He keeps his hands folded in his lap, cuffs out of sight.' }
      ],
      loc: [{ if: 'ch>=4', room: 'kitchen' }, { room: 'lodge' }],
      greet: [
        { if: 'ch>=4', say: '@gus: I know. I know.' },
        { if: 'clue:gus_admits', say: '@gus: I’ve said all I’m saying.' },
        { if: 'ch=2', say: '@gus: Evening. Terrible business. Terrible. …What business? No business. Mind the dog.' },
        { say: '@gus: Evening. Mind the dog.' }
      ],
      topics: {
        cake: {
          label: 'The cake', nouns: 'cake, lemon, kitchenette, kitchen, sugar',
          rules: [
            { if: 'clue:gus_admits', say: '@gus: Somewhere safe. That’s all you’re getting. I’ll not get anybody into trouble.' },
            { if: 'caught:gus_cake', do: 'clue:gus_admits', say: 'Gus looks at his cuff. He looks at you. He sighs, all the way down to his boots.\n@gus: …All right. All right! I was in the kitchenette. Twenty to ten. And I — moved it. Somewhere safe. Safe from what, I’m not saying, and I’m not saying where. I’ll not get anybody into trouble.\nUnder the desk, a tail thumps, twice.' },
            { if: 'ch<2', say: '@gus: Ten o’clock, Mabel says. Can’t come soon enough.' },
            { lie: 'gus_cake', do: 'set:gus_lied', tell: 'As he says it, Gus brushes at his cuff — and a little glitter of yellow sugar falls off it onto the desk.', say: '@gus: Cake? What cake? I’ve not set foot in that kitchenette all night. Been right here at my desk since eight o’clock. Ask the dog.' }
          ]
        },
        evening: { label: 'Your evening', nouns: 'evening, night, alibi, desk, where were you, been doing', say: '@gus: Quiet one. Locked the street door at eight, walked the dog at nine, been at this desk ever since. It’s all on the rota upstairs, if you don’t believe me.' },
        biscuit: {
          label: 'Biscuit', nouns: 'biscuit, dog, warning, last warning, ham, yard',
          rules: [
            { if: 'ch>=2', do: 'clue:warning', say: '@gus: Best dog in the city. Bit of a thief — not his fault, he’s a dog. One more, Mabel says, and it’s the yard for him. He’d not last a night out there. He has a bad hip, and he’s afraid of the tram.' },
            { say: '@gus: Best dog in the city. Bit of a thief. Not his fault — he’s a dog. He’s had his eye on that kitchenette since half past six.' }
          ]
        },
        rota: { label: 'The rota', nouns: 'rota, night rota, list, archive, code, write', say: '@gus: I write everything down. Porter’s habit. Twenty-two years of it, up in the archive.' }
      },
      shows: {
        plate: { say: '@gus: That’s a plate, that is. Empty one.' },
        rota: { say: 'Gus reads his own capitals for a long moment.\n@gus: …That’ll be a different kitchenette.' },
        umbrella: { say: '@gus: Number 9 tram. Been in lost property since Tuesday.' },
        '*': { say: '@gus: Can’t help you there.' }
      },
      verbs: { take: { say: '@gus: I’m not lost property neither.' } },
      bye: { say: '@gus: Mind the dog.' }
    },

    biscuit: {
      name: 'Biscuit', title: 'the office dog', suspect: true, art: 'biscuit', nouns: 'biscuit, dog, hound, pup, puppy',
      desc: [
        { if: 'ch=3', say: 'A large, patient, sand-colored dog with a gray muzzle and eyebrows that do a great deal of work. Not a speck of sugar on his whiskers. He is sitting in front of the dresser, staring at it very hard, nose going.' },
        { say: 'A large, patient, sand-colored dog of no particular kind, with a gray muzzle and eyebrows that do a great deal of work. You check his whiskers: not a speck of sugar. You check twice.' }
      ],
      clue: 'person:biscuit',
      loc: [{ if: 'ch>=3', room: 'kitchen' }, { room: 'lodge' }],
      talk: { if: 'dog_talks', no: 'Biscuit thumps his tail against the floor twice, which is as much as he says to anybody. He’s a dog. (You could *examine Biscuit* — or *pet Biscuit*.)' },
      verbs: {
        pet: { do: 'pset:tried', say: 'You pet Biscuit. He leans his whole weight against your legs and sighs like a kettle.' },
        feel: { do: 'pset:tried', say: 'You stroke Biscuit’s ears. His eyebrows go up and down in deep appreciation.' },
        scratch: { do: 'pset:tried', say: 'You scratch Biscuit behind the ears. One back leg starts to go, all by itself.' },
        hug: { do: 'pset:tried', say: 'You hug Biscuit. He permits it.' },
        hold: { do: 'pset:tried', say: 'You pet Biscuit. He leans his whole weight against your legs and sighs like a kettle.' },
        feed: { say: 'Biscuit looks at you with enormous hope. You have nothing to give him. He forgives you, slowly.' },
        take: { say: 'Biscuit is not lost property, and weighs about as much as you do.' }
      },
      shows: { plate: { say: 'Biscuit gives the plate a long, sorrowful sniff, and then looks at you as if you had personally let him down.' }, '*': { say: 'Biscuit sniffs it politely.' } },
      gives: { plate: { say: 'Biscuit gives the plate one long, hopeful lick before you think better of it and take it back.' }, '*': { say: 'Biscuit sniffs it, and decides it isn’t food.' } }
    }
  };

  // ================================================================ PUZZLE (a tiny one — no sound needed)
  var DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  S.puzzles = {
    // Gus's evening paper, in the lodge: all done in his capitals but the bottom corner
    crossword: {
      title: 'The evening paper',
      spec: {
        kind: 'crossword', title: 'The evening paper', doneText: 'Finished', hand: 'capitals',
        prompt: 'Gus has done it all in careful capitals, but the bottom corner. Tap a square or a clue, and type.',
        rows: [
          'MUSIC#WAFER',
          'E#A#U#O#O#I',
          'DOG#PIE#RAG',
          'I#######T##',
          'CARGO#CRUMB',
          'A#O#W#U#N#I',
          'LEMON#DRESS',
          '##A#######C',
          'BUN#PEN#FLU',
          'I#C#A#I#A#I',
          'DWELL#BURNT'
        ],
        given: [
          'MUSIC#WAFER',
          'E#A#U#O#O#I',
          'DOG#PIE#RAG',
          'I#######T##',
          'CARGO#.....',
          'A#O#W#.#.#.',
          'LEMON#.....',
          '##A#######.',
          'BUN#PE.#...',
          'I#C#A#.#.#.',
          'DWELL#.....'
        ],
        clues: {
          '1a': 'What the band plays',
          '4a': 'Thin, crisp layer in a chocolate bar',
          '7a': 'Faithful companion, roughly',
          '8a': 'Apple ___ à la mode',
          '9a': 'A duster, at a pinch',
          '10a': 'A ship’s load',
          '13a': 'All that was left on the plate',
          '15a': 'Yellow fruit for a drizzle cake',
          '16a': 'Frock',
          '17a': 'Sticky ___, from the bakery',
          '18a': 'What these answers were written with',
          '20a': 'A winter bug',
          '21a': 'Live; or linger on a thought',
          '22a': 'Like toast left in too long',
          '1d': 'To do with doctors',
          '2d': 'Droop',
          '3d': 'It holds the tea',
          '4d': 'Sorrow',
          '5d': 'Luck; or a great deal of money',
          '6d': 'Fix a race, say',
          '11d': 'Love story',
          '12d': 'Possess',
          '13d': 'What a cow chews',
          '14d': 'Dunked in tea, or begged for under a desk',
          '17d': 'Offer at an auction',
          '18d': 'Chum',
          '19d': 'A pen’s point',
          '20d': 'Not near'
        }
      },
      hints: ['Start across, in the corner: “All that was left on the plate (5)” is what a cake leaves behind it, and “Frock (5)” is something you wear.', 'Thirteen across is CRUMB and sixteen across is DRESS. Fourteen down runs all the way down the right-hand side, and it’s lying under the desk.', 'Fourteen down is BISCUIT: Gus’s own dog. Then BURNT, FLU, CUD, NIB and FAR.'],
      solve: [
        { if: 'here:gus', say: 'You pencil in the last of the corner, small, under Gus’s capitals: CRUMB, DRESS, BURNT, and down the side, seven letters, the one he crossed out three times.\n@gus: Biscuit! Seven letters, and him lying on my feet the whole night. Don’t you tell anybody I needed help with that.', do: 'att:gus:+10' },
        { say: 'You pencil in the last of the corner, small, under Gus’s capitals: CRUMB, DRESS, BURNT, and down the side, seven letters, the one he crossed out three times. BISCUIT.' }
      ]
    },
    // Biscuit has been in the knitting: an extra, for anyone who wants one
    wool: {
      title: 'Mabel’s knitting',
      spec: {
        kind: 'tangle', title: 'Mabel’s knitting', doneText: 'Untangled', prompt: 'Wool in every color, crossed and recrossed. Drag the pins about until no strand crosses another.',
        pins: [[50, 12], [88, 45], [70, 88], [30, 88], [12, 45], [50, 54]],
        strings: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [5, 0], [5, 2], [5, 3]]
      },
      hints: ['Every place where two strands cross is a knot. Move one pin at a time, and watch the knots go.', 'Find the pin with the most strands and bring it into the middle; the others go round the outside.', 'Lay the pins out like a wheel: one in the middle with three strands, and the five others in a ring around it.'],
      solve: { do: 'clue:wool', say: 'The last strand comes free, and the knitting is knitting again: five balls of wool wound back on themselves, and a half-made scarf in green stripes. There’s sand-colored dog hair all through it, and not one grain of lemon sugar.' }
    },
    cupboard: {
      title: 'The cold cupboard',
      spec: { kind: 'dials', title: 'The cold cupboard', prompt: 'A brass lock with three number wheels. Gus changed the code tonight — and Gus writes everything down. Turn the wheels until the lock gives.', wheels: [DIGITS, DIGITS, DIGITS], answer: ['3', '1', '4'] },
      can: 'dresser_moved',
      hints: ['Gus writes everything down on the night rota, up in the archive. It’s pinned to your case board, too.', 'The rota says: “Cold cupboard: new code 3-1-4.”', 'Turn the wheels to 3, 1, 4.'],
      solve: { do: 'set:cupboard_open clue:cake_found sfx:unlock', all: 'Click. The little door swings open in a breath of cold air — and there on the shelf, under a clean cloth, sits a three-layer lemon cake: entire, perfect, untouched. Propped against it, a note in Gus’s capitals: SAFE FROM BISCUIT. AND BISCUIT SAFE FROM THE YARD. — G.' }
    }
  };

  // ================================================================ CLUES (the case board)
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  S.clues = {
    'person:mabel': person('mabel', 'Runs the Lamplight Office. Baked the lemon cake, and set it out at half past nine.'),
    'person:gus': person('gus', 'The night porter. Writes everything down. Says he’s been at his desk since eight.'),
    'person:biscuit': person('biscuit', 'Gus’s dog. Everybody’s supper is his supper. Not a speck of sugar on his whiskers.'),
    rota: { title: 'The night rota', kind: 'time', icon: 'sheet', nouns: 'rota', text: '9.40 — KITCHENETTE. URGENT CAKE BUSINESS. (G.) And at the bottom: “Cold cupboard: new code 3-1-4. DON’T TELL BISCUIT.”' },
    mabel_cake: { title: 'Half past nine', kind: 'time', text: 'Mabel set the cake out on her blue plate, under a cloth, at half past nine. At ten it was gone.' },
    crumbs: { title: 'The empty plate', kind: 'thing', icon: 'plate', text: 'Mabel’s blue plate: crumbs, and yellow lemon sugar round the rim.' },
    sugar: { title: 'Lemon sugar', kind: 'word', text: 'Mabel: “Whoever took my cake got sugar all over themselves. It sticks to everything.”' },
    lie_gus_cake: { title: 'Gus’s tell', kind: 'lie', npc: 'gus', text: 'Said he hasn’t set foot in the kitchenette all night — and brushed lemon sugar off his cuff.' },
    warning: { title: 'The last warning', kind: 'word', text: 'Biscuit is on his last warning with Mabel, since the Christmas ham. Once more, and he sleeps in the yard.' },
    gus_admits: { title: '“Somewhere safe”', kind: 'word', text: 'Gus: “I moved it. Somewhere safe. I’ll not get anybody into trouble.”' },
    dresser: { title: 'The dresser', kind: 'thing', text: 'The kitchenette dresser had been shoved across the door of the cold cupboard.' },
    wool: { title: 'Dog hair in the wool', kind: 'thing', nouns: 'wool, knitting, dog hair', text: 'Mabel’s knitting basket, turned over in the front office: sand-colored dog hair all through the wool, and not one grain of lemon sugar.' },
    cake_found: { title: 'The cake', kind: 'thing', icon: 'cake', text: 'In the cold cupboard: the cake, whole and untouched. A note: SAFE FROM BISCUIT. AND BISCUIT SAFE FROM THE YARD. — G.' }
  };

  // ================================================================ TOGETHER (two pairs of hands)
  S.holds = {
    dresser: {
      parts: ['a', 'b'], if: 'ch>=3 !dresser_moved',
      wait: 'You set your shoulder to the dresser and push. Every cup on it rattles; the dresser doesn’t move an inch. It needs two — {them} has to push at the same moment.',
      all: 'You both lean on the dresser — one, two, three — and it scrapes back across the floor into its own pale patch on the wallpaper, every cup chattering. Behind it, in the wall: the little door of the cold cupboard, with a brass lock of three number wheels.',
      do: 'set:dresser_moved clue:dresser sfx:slide'
    }
  };

  S.scripts = {
    parcel: [
      { if: 'parcel_open', say: 'The parcel is open already: brown paper, string, and a lot of tissue.' },
      { do: 'set:parcel_open place:note', say: 'You pick at the knot until the string gives up entirely. Inside the brown paper, in a nest of tissue: a welcome note, in Mabel’s green ink.' }
    ],
    drawer: [
      { if: 'drawer_open', say: 'The drawer is already open.[[card| Inside, among the pencil stubs: Mabel’s card.]]' },
      { do: 'set:drawer_open sfx:slide', say: 'You tug, and wiggle, and tug — and the drawer shoots open. Inside, among the pencil stubs and the rubber bands, is a little white card in Mabel’s handwriting.' }
    ]
  };

  // ================================================================ THE LESSONS
  // Each step: { id, ch, till, goal, when(state, ctx), say, do, next, nextB, hints } (till: the
  // last chapter it may still finish in, when that's later than its own). `say` comes when
  // the step is done (a string, or a function of the state), then `do`, then `next` (after a
  // chapter change, say). There are two tracks:
  //   STEPS    — A's lessons. Text goes to A. With Sam, B's half is the bot's (S.bot, below).
  //   STEPS_B  — the second trainee's lessons, only when B is a person (B joined, and not Sam):
  //              the same things, from the other side. `nextB` on an A step is B's text at the
  //              chapter change A's step makes.
  // Chapter 0 is each trainee's own; chapter 1 opens when A is done (and B too, when B is a
  // person). From then on A's steps move the chapters; B's steps run inside the chapter and are
  // skipped if the chapter moves on without them.
  function evOf(pl) { return function (ctx) { return ctx && ctx.ev && ctx.me === pl ? ctx.ev : null; }; }
  var evA = evOf('A'), evB = evOf('B');
  function did(pl, verbs) { if (typeof verbs === 'string') { var o = {}; o[verbs] = 1; verbs = o; } var e0 = evOf(pl); return function (St, ctx) { var e = e0(ctx); return !!e && e.type === 'act' && !!verbs[e.v]; }; }
  function didA(verbs) { return did('A', verbs); }
  function didB(verbs) { return did('B', verbs); }
  function evType(t, pl) { var e0 = evOf(pl || 'A'); return function (St, ctx) { var e = e0(ctx); return !!e && e.type === t; }; }
  function flag(f) { return function (St) { return !!St.flags[f]; }; }
  function pf(pl, f) { return function (St) { return !!St.pf[pl][f]; }; }
  function clue(c) { return function (St) { return !!St.clues[c]; }; }
  function aHas(id) { return function (St) { return St.items[id] === 'A'; }; }
  function bHas(id) { return function (St) { return St.items[id] === 'B'; }; }
  function aIn(r) { return function (St) { return St.p.A.room === r; }; }
  function bIn(r) { return function (St) { return St.p.B.room === r; }; }
  function any() { var fs = Array.prototype.slice.call(arguments); return function (St, ctx) { for (var i = 0; i < fs.length; i++) if (fs[i](St, ctx)) return true; return false; }; }
  // B is a second person (not Sam): the B track runs.
  function duet(St) { return !!St.p.B.joined && !St.pf.B.bot; }
  // The things you can just try (story verbs below, and the engine's own playful replies).
  var TRY = {};
  ('call play listen smell wait sit sleep eat drink wave knock climb ring hold jump dance clap laugh kick hit hug kiss swim pray ' +
    'think smile nod touch feel shout yell scream sing whistle hum cry pet').split(' ').forEach(function (v) { TRY[v] = 1; });

  // What the lessons say when it depends on how things stand. Each wording is a text of its own
  // (SPOKEN, below, lists them all: the recorded voices are made from that list).
  var UMBRELLA = 'You *give* things when you’re side by side. When you’re apart, you *send* them instead — they find your partner wherever they are.\n{B} is needed up in the archive under the roof, where the skylight leaks, and it’s raining hard.';
  var UMBRELLA_B = '{B} has the umbrella already. Very wise.';
  var UMBRELLA_A = '{B} could use that umbrella you’re carrying. Hold on to it a moment.';
  var UMBRELLA_HERE = '{B} could use that umbrella. It’s right here: *take umbrella*.';
  function umbrellaIn(room) {
    var nm = S.rooms[room].name;
    return '{B} could use that umbrella. It’s where you left it, in ' + nm.replace(/^The /, 'the ') + '. Get there in one step: type *go to ' + nm.replace(/^The /, '').toLowerCase() + '* — or open the Map tab, tap the room, and choose *Go here*. Then *take umbrella*.';
  }
  function umbrellaLine(St) {
    var u = St.items.umbrella, here = 'room:' + St.p.A.room, room = String(u || '').replace(/^room:/, '');
    return [UMBRELLA, u === 'B' ? UMBRELLA_B : u === 'A' ? UMBRELLA_A : u === here ? UMBRELLA_HERE : umbrellaIn(S.rooms[room] ? room : 'front')];
  }
  var NORTH = '\nWhen you’re in the same room as your partner, you can hand each other things. There’s a postcard on the table with {B}’s name on it: *take postcard*, then *give postcard to {B}*.';
  var NORTH_HERE = '{B} looks up from behind a heap of parcels.' + NORTH, NORTH_AWAY = 'No sign of {B} just now — but this is where they work.' + NORTH;
  var SEND_NOW = 'Now *send umbrella*. It will find {B}, wherever {B} is.';
  var ROTA_HERE = '{B} has the umbrella, and the rota is right here. Type *read rota*.';
  var ROTA_SHOWN = '{B} is holding something up for you to see: the night rota. When your partner shows you a thing, you can read it from wherever you are — as long as you don’t move or do anything else first. Type *read rota*.\n(You can do the same for {B}: *show* a thing *to {B}*.)';
  var TELL = '\nNow you ask him: *ask Gus about the cake*. He knows he’s been caught.';
  var TELL_SAW = 'You saw it: Gus said one thing, and his cuff said another. When your partner is watching, a lie gives itself away — and it goes up on your case board.' + TELL;
  var TELL_THEY = '{B} saw it: Gus said one thing, and his cuff said another. When one of you is watching, a lie gives itself away — and it goes up on your case board.' + TELL;
  // …and the second trainee's
  var UP_DRY = 'Rain drums on the skylight and drips through it — but you have the umbrella. Very wise.';
  var UP_WET = 'Rain drums on the skylight — and drips through it, steadily, onto you. You could do with that green umbrella from the front office.\nWhen you’re apart, your partner can *send* you things: they find you wherever you are. Ask {A} for it: type *"Could you send me the umbrella?*';
  var UNWATCHED = 'Gus says he hasn’t set foot in the kitchenette all night. Did anyone see his hands as he said it? Only someone *watching* catches a lie. Wait until {A} is watching Gus — then ask him again.';
  var CAUGHT = ' A lie caught by a watcher goes up on your case board.\nNow {A} asks him again. He knows he’s been caught.';
  var CAUGHT_SAW = 'You saw it: Gus said one thing, and his cuff said another.' + CAUGHT;
  var CAUGHT_THEY = '{A} saw it: Gus said one thing, and his cuff said another — a little glitter of lemon sugar.' + CAUGHT;

  var ACCUSE_NEXT = 'A case closes with an accusation. Each of you names *who* did it, *how*, and *why*. Type *accuse* — or use the Accuse button on the Board. You don’t have to agree with your partner, but you each have to say it.\nBefore you do, look over your case board: you can tie two cards together with string, and pin up questions of your own. It helps you see the whole story.';
  var FOUND = '@mabel: My cake! Not a crumb out of place! …The yard? Oh, Gus.';
  var STEPS = [
    // ---------------------------------------------------------------- chapter 0: eyes and hands
    { id: 'look', ch: 0, goal: 'Look around: type *look*.', when: didA({ look: 1, exits: 1 }),
      say: '@mabel: That’s it. *look* tells you where you are, who’s here, what you can see, and the ways out. Use it whenever you lose your bearings — or just type *l*.\n@mabel: Now, somebody’s left an umbrella dripping on my counter. Have a closer look at it: type *examine umbrella* — or *x umbrella* for short.',
      hints: ['Type *look* and press Enter.', 'Just the one word: *look*. (Or *l*.)'] },
    { id: 'examine', ch: 0, goal: 'Examine the umbrella: *x umbrella*.', when: pf('A', 'x_umbrella'),
      say: '@mabel: *examine* — or *x* — works on almost anything: things, furniture, people, even your partner.\n@mabel: The buttons under the story are shortcuts for the likeliest things to do. Tap one any time instead of typing.\n@mabel: Now pick that umbrella up: *take umbrella*.',
      hints: ['Have a close look at the umbrella on the counter.', 'Type *examine umbrella* — or *x umbrella*.'] },
    { id: 'take', ch: 0, goal: 'Pick it up: *take umbrella*.', when: aHas('umbrella'),
      say: '@mabel: It’s in your bag now. To see what you’re carrying, type *inventory* — or just *i*. (The Bag tab shows the same.)',
      hints: ['Pick up the umbrella.', 'Type *take umbrella* — or tap its Take button under the story.'] },
    { id: 'inventory', ch: 0, goal: 'See what you’re carrying: *inventory* (or *i*).', when: didA('inventory'),
      say: '@mabel: Now put it down again: *drop umbrella*. Things you drop stay where you leave them, for anyone to find.',
      hints: ['Check what you’re carrying.', 'Type *inventory* — or just *i*.'] },
    { id: 'drop', ch: 0, goal: 'Put it down: *drop umbrella*.', when: function (St) { return St.items.umbrella !== 'A'; },
      say: '@mabel: On my floor. Lovely.\n@mabel: Next: the top drawer of my desk sticks. See if you can get it open — *open drawer*.',
      hints: ['Put the umbrella down.', 'Type *drop umbrella*.'] },
    { id: 'open', ch: 0, goal: 'Open the desk drawer: *open drawer*.', when: flag('drawer_open'),
      say: '@mabel: There’s my card. Read it out: *read card*.',
      hints: ['Mabel’s desk drawer, in the front office, sticks. Open it.', 'In the front office, type *open drawer*.'] },
    { id: 'read', ch: 0, goal: 'Read the card: *read card*.', when: pf('A', 'read_card'), do: 'pclr:tried',
      say: '@mabel: Rule four is the important one. I baked a lemon cake for you both, and it’s waiting in the kitchenette.\n@mabel: Now — this is practice, so try anything you like. *jump*. *shout*. *touch* the desk. *listen*. *smell* the air. *wait*. Not everything does something, but you can’t break anything, and you might be surprised.',
      hints: ['There’s a card in the drawer. Read it.', 'Type *read card*.'] },
    { id: 'try', ch: 0, goal: 'Try anything: *jump*, *shout*, *touch desk*, *listen*, *smell*, *wait*…', when: any(pf('A', 'tried'), didA(TRY)),
      say: '@mabel: Ha! That’s the spirit. When you can’t think of a word, type *help* for a list.\n@mabel: Right. Time you met your partner.',
      hints: ['Try something — anything at all.', 'Type *listen*, or *shout*, or *jump*.'] },

    // ---------------------------------------------------------------- chapter 1: two of you
    { id: 'chat', ch: 1, goal: 'Say hello to {B}: *"hello*.', when: evType('chat'),
      say: '@mabel: Everything the two of you say is kept in the Chat tab, so you can scroll back to it.\n@mabel: The Chat tab has signals, too: a wave, a heart, a question mark, an exclamation mark, a bright idea — and *Call here*, which shows your partner where you are. Send {B} a signal now — or just type *signal*.',
      hints: ['Say something to {B}. Start the line with a quote mark.', 'Type *"hello* — with the quote mark at the front.'] },
    { id: 'signal', ch: 1, goal: 'Send {B} a signal from the Chat tab (or type *signal*).', when: evType('ping'),
      say: '@mabel: Signals are handy when you’re busy, or far apart.\n@mabel: Now go and find {B}. Directions take you from room to room: *north*, *south*, *east*, *west*, *up*, *down* — or just *n*, *s*, *e*, *w*, *u*, *d*. The ways out of a room are listed at the end of a *look*. {B} is north of here: type *north*.',
      hints: ['Open the Chat tab and tap a signal — the wave, say.', 'Or just type *signal*.'] },
    { id: 'north', ch: 1, goal: 'Walk north to the sorting room: *north* (or *n*).', when: aIn('sorting'),
      say: function (St) { return St.p.B.room === 'sorting' ? NORTH_HERE : NORTH_AWAY; },
      hints: ['{B} is in the sorting room, north of the front office.', 'From the front office, type *north* — or from anywhere, *go to sorting room*.'] },
    { id: 'give', ch: 1, goal: 'Give {B} the postcard: *give postcard to {B}*.', when: function (St) { return St.items.postcard === 'B'; },
      say: umbrellaLine,
      hints: ['Pick up the postcard on the table, then give it to {B} — when you’re in the same room.', 'Type *take postcard*, then *give postcard to {B}*.'] },
    { id: 'fetch', ch: 1, goal: 'Fetch the umbrella. (*go to* takes you straight to a place — or tap it on the Map.)', when: function (St) { return St.items.umbrella === 'A' || St.items.umbrella === 'B'; },
      say: function (St) { return St.items.umbrella === 'B' ? '' : SEND_NOW; },
      hints: ['The umbrella is wherever you put it down — the front office, most likely. *go to* a place takes you straight there.', 'Type *go to front office*, then *take umbrella*.'] },
    { id: 'send', ch: 1, goal: 'Send the umbrella up to {B}: *send umbrella*.', when: function (St) { return St.items.umbrella === 'B' && (!!St.flags.rota_shown || (St.p.A.room === 'archive' && St.p.B.room === 'archive')); },
      say: function (St) { return St.flags.rota_shown ? ROTA_SHOWN : ROTA_HERE; },
      hints: ['{B} is up in the archive and needs that umbrella. You don’t have to climb up there.', 'Type *send umbrella*. (If you’ve sent it already, give {B} a moment.)', 'Or climb up and see: *go to archive*, then *read rota*.'] },
    { id: 'rota', ch: 1, goal: 'Read what {B} is showing you: *read rota*.', when: pf('A', 'read_rota'),
      say: 'Nine forty — kitchenette — urgent cake business? Whatever can Gus have meant?\nThe rota has pinned itself to your case board. Everything you find goes up there by itself; open the Board tab whenever you like to look it over.',
      do: 'ch:2',
      next: '@mabel: Partners! Come quick, both of you!\nThe kitchenette is east of the sorting room. You haven’t been in yet, but *go to* takes you straight to any place you know the name of: type *go to kitchenette*. (Places you or {B} have been are on the Map tab, too: tap one to go there.)',
      nextB: 'Nine forty — kitchenette — urgent cake business? The rota has pinned itself to your case board: everything either of you finds goes up there by itself.\n@mabel: Partners! Come quick, both of you!\nThe kitchenette is east of the sorting room. *go to* takes you straight to any place you know the name of: type *go to kitchenette*. (Places you or {A} have been are on the Map tab, too: tap one to go there.)',
      hints: ['{B} is showing you the night rota, up in the archive. You can read it from where you are.', 'Type *read rota*. (Or go up to the archive and read it there.)'] },

    // ---------------------------------------------------------------- chapter 2: asking questions
    { id: 'kitchen', ch: 2, goal: 'Go to the kitchenette: *go to kitchenette*.', when: aIn('kitchen'),
      say: '@mabel: Look at it! My good blue plate, and not a slice left on it. Pick it up, would you? *take plate* — mind the crumbs.',
      hints: ['Mabel is in the kitchenette, east of the sorting room.', 'Type *go to kitchenette* — or from the sorting room, *east*.'] },
    { id: 'plate', ch: 2, goal: 'Pick up the plate: *take plate*.', when: aHas('plate'),
      say: 'The plate goes up on your case board, next to the rota.\n@mabel: Now — you can talk to anyone you meet. Talk to me: *talk to Mabel*.',
      hints: ['Mabel’s blue plate is in the kitchenette. Pick it up.', 'Type *take plate*.'] },
    { id: 'talk', ch: 2, goal: 'Talk to Mabel: *talk to Mabel*.', when: function (St) { return St.p.A.talking === 'mabel'; },
      hints: ['Mabel is in the kitchenette. Talk to her.', 'Type *talk to Mabel*.'] },
    { id: 'ask', ch: 2, goal: 'Ask Mabel about the cake — tap the topic, or *ask Mabel about the cake*.', when: clue('mabel_cake'),
      say: 'There’s always more to ask: the topic buttons show what’s left.\n@mabel: Now — you’re holding my plate. Show it to me: *show plate to Mabel*.',
      hints: ['While you talk to Mabel, the buttons under the story are topics. Tap “The cake”.', 'Type *ask Mabel about the cake*.'] },
    { id: 'show', ch: 2, goal: 'Show Mabel the plate: *show plate to Mabel*.', when: clue('sugar'),
      say: 'When you’re done talking with someone, say *bye*. (While you’re talking, the buttons are all topics; *bye* brings the usual ones back.)',
      hints: ['You can show people the things you carry. Have you got the plate?', 'Type *show plate to Mabel*.'] },
    { id: 'bye', ch: 2, goal: 'Say goodbye: *bye*.', when: any(didA('bye'), function (St) { return St.p.A.talking !== 'mabel'; }),
      say: '@mabel: Now. Gus. Our night porter, in his lodge, west of the front office.\nHere’s a trick worth knowing. When one of you asks the questions, the other can *watch* the person: their face, their hands. A watcher catches a lie. This time {B} will ask Gus about the cake, and you’ll watch. Type *go to porter’s lodge*, then *watch Gus*.',
      hints: ['End the conversation.', 'Type *bye*.'] },
    { id: 'tell', ch: 2, goal: 'In Gus’s lodge, *watch Gus* while {B} asks the questions.', when: flag('caught:gus_cake'),
      say: function (St) { return St.p.A.watching === 'gus' ? TELL_SAW : TELL_THEY; },
      hints: ['Go to Gus’s lodge, west of the front office. {B} asks the questions; your job is to watch Gus’s face and hands.', 'Type *go to porter’s lodge*, then *watch Gus* — and let {B} ask.'] },
    { id: 'admit', ch: 2, goal: 'Ask Gus about the cake yourself.', when: clue('gus_admits'),
      do: 'ch:3',
      next: 'Mabel calls from the kitchenette:\n@mabel: Well, partners? Where would a porter hide a cake? Come back here and think.\nWhen you’re stuck, there’s no shame in a hint. Type *hint* — or tap the hint button. Try it now.',
      nextB: 'Mabel calls from the kitchenette:\n@mabel: Well, partners? Where would a porter hide a cake? Come back here and think.\nWhen you’re stuck, there’s no shame in a hint. Type *hint* — or tap the hint button. Try it now.',
      hints: ['He knows he’s been caught. Ask him again.', 'Type *ask Gus about the cake*.'] },

    // ---------------------------------------------------------------- chapter 3: putting it together
    { id: 'hint', ch: 3, goal: 'Ask for a hint: type *hint*.', when: any(evType('hint'), flag('dresser_moved')),
      say: 'Hints come in steps: ask again and they get plainer, right up to the answer. Your goals are always in the Notes tab, too, if you lose the thread.\nIn the kitchenette: *examine dresser*.',
      hints: ['Gus moved the cake “somewhere safe”. Biscuit seems to know where: he hasn’t taken his eyes off the big dresser in the kitchenette — which stands a foot to the left of where it has stood for years.', 'Go to the kitchenette and *examine dresser*.'] },
    { id: 'push', ch: 3, goal: 'Push the dresser back, together: *push dresser*.', when: flag('dresser_moved'),
      say: 'Some things take two pairs of hands at once. One of you starts and waits; the other joins in. (Walking away, or doing something else, lets go.)\nBehind the dresser, the cold cupboard has a lock with three number wheels — and you’ve seen those numbers somewhere. *open cupboard* to try them.',
      hints: ['The dresser is far too heavy for one. Both of you push at the same time.', 'In the kitchenette, type *push dresser* — {B} has to push at the same time.'] },
    { id: 'puzzle', ch: 3, goal: 'Open the cold cupboard: *open cupboard*, and turn the wheels.', when: function (St) { return !!St.solved.cupboard; },
      say: FOUND,
      do: 'ch:4',
      next: ACCUSE_NEXT, nextB: FOUND + '\n' + ACCUSE_NEXT,
      hints: ['The lock wants three numbers. Gus wrote the new code down — on the night rota. It’s on your case board.', 'Type *open cupboard*, and turn the wheels to 3, 1, 4.'] },

    // ---------------------------------------------------------------- chapter 4: closing the case
    { id: 'accuse', ch: 4, goal: 'Make your accusation: type *accuse*.', when: function (St) { return !!St.pf.A.accused; },
      hints: ['Type *accuse*, and name who took the cake, how, and why.', 'Gus hid it in the cold cupboard — to keep it from Biscuit, and Biscuit out of the yard.'] },
    { id: 'choose', ch: 4, till: 5, goal: 'Decide with {B} what happens to the cake.', when: function (St) { return !!St.ended; },
      hints: ['Choose what happens to the cake. You and {B} have to choose the same thing.', 'Any of them is a good ending. Pick the one you like.'] }
  ];

  // The second trainee: B, when B is a person. They start in the sorting room with a parcel of their own.
  var STEPS_B = [
    // ---------------------------------------------------------------- chapter 0: eyes and hands
    { id: 'look', ch: 0, goal: 'Look around: type *look*.', when: didB({ look: 1, exits: 1 }),
      say: '@mabel: That’s it. *look* tells you where you are, who’s here, what you can see, and the ways out. Use it whenever you lose your bearings — or just type *l*.\n@mabel: Somebody’s left a parcel on the table for the new partners. Have a closer look at it: type *examine parcel* — or *x parcel* for short.',
      hints: ['Type *look* and press Enter.', 'Just the one word: *look*. (Or *l*.)'] },
    { id: 'examine', ch: 0, goal: 'Examine the parcel: *x parcel*.', when: pf('B', 'x_parcel'),
      say: '@mabel: *examine* — or *x* — works on almost anything: things, furniture, people, even your partner.\n@mabel: The buttons under the story are shortcuts for the likeliest things to do. Tap one any time instead of typing.\n@mabel: Now pick the parcel up: *take parcel*.',
      hints: ['Have a close look at the parcel on the table.', 'Type *examine parcel* — or *x parcel*.'] },
    { id: 'take', ch: 0, goal: 'Pick it up: *take parcel*.', when: bHas('parcel'),
      say: '@mabel: It’s in your bag now. To see what you’re carrying, type *inventory* — or just *i*. (The Bag tab shows the same.)',
      hints: ['Pick up the parcel.', 'Type *take parcel* — or tap its Take button under the story.'] },
    { id: 'inventory', ch: 0, goal: 'See what you’re carrying: *inventory* (or *i*).', when: didB('inventory'),
      say: '@mabel: Now put it down again: *drop parcel*. Things you drop stay where you leave them, for anyone to find.',
      hints: ['Check what you’re carrying.', 'Type *inventory* — or just *i*.'] },
    { id: 'drop', ch: 0, goal: 'Put it down: *drop parcel*.', when: function (St) { return St.items.parcel !== 'B'; },
      say: '@mabel: Lovely. And it’s for you, dear — open it: *open parcel*.',
      hints: ['Put the parcel down.', 'Type *drop parcel*.'] },
    { id: 'open', ch: 0, goal: 'Open the parcel: *open parcel*.', when: flag('parcel_open'),
      say: '@mabel: That’s my note. Read it out: *read note*.',
      hints: ['The parcel is tied up with string. Open it.', 'Type *open parcel*.'] },
    { id: 'read', ch: 0, goal: 'Read the note: *read note*.', when: pf('B', 'read_note'), do: 'pclr:tried',
      say: '@mabel: Rule four is the important one. I baked a lemon cake for you both, and it’s waiting in the kitchenette.\n@mabel: Now — this is practice, so try anything you like. *jump*. *sing*. *touch* the table. *listen*. *smell* the air. *wait*. Not everything does something, but you can’t break anything, and you might be surprised.',
      hints: ['There’s a note in the parcel. Read it.', 'Type *read note*.'] },
    { id: 'try', ch: 0, goal: 'Try anything: *jump*, *sing*, *touch table*, *listen*, *smell*, *wait*…', when: any(pf('B', 'tried'), didB(TRY)),
      say: '@mabel: Ha! That’s the spirit. When you can’t think of a word, type *help* for a list.\n@mabel: Right. Time you met your partner.',
      hints: ['Try something — anything at all.', 'Type *listen*, or *sing*, or *jump*.'] },

    // ---------------------------------------------------------------- chapter 1: two of you
    { id: 'chat', ch: 1, goal: 'Say hello to {A}: *"hello*.', when: evType('chat', 'B'),
      say: '@mabel: Everything the two of you say is kept in the Chat tab, so you can scroll back to it.\n@mabel: The Chat tab has signals, too: a wave, a heart, a question mark, an exclamation mark, a bright idea — and *Call here*, which shows your partner where you are. Send {A} a signal now — or just type *signal*.',
      hints: ['Say something to {A}. Start the line with a quote mark.', 'Type *"hello* — with the quote mark at the front.'] },
    { id: 'signal', ch: 1, goal: 'Send {A} a signal from the Chat tab (or type *signal*).', when: evType('ping', 'B'),
      say: '@mabel: Signals are handy when you’re busy, or far apart.\n@mabel: {A} is coming up from the front office to find you. Directions take you from room to room — *north*, *south*, *east*, *west*, *up*, *down*, or just *n*, *s*, *e*, *w*, *u*, *d* — but this time, stay where you are and let {A} do the walking.',
      hints: ['Open the Chat tab and tap a signal — the wave, say.', 'Or just type *signal*.'] },
    { id: 'meet', ch: 1, goal: 'Wait for {A} in the sorting room.', when: function (St) { return St.p.A.room === St.p.B.room; },
      say: '{A} is here.\nWhen you’re in the same room as your partner, you can hand each other things. There’s a postcard on the table with your name on it — {A} is going to hand it to you.',
      hints: ['{A} is on the way, from the front office, south of you. Stay where you are.', 'Wait in the sorting room — type *wait*, if you like.'] },
    { id: 'postcard', ch: 1, goal: 'Get your postcard from {A}.', when: bHas('postcard'),
      say: 'It’s in your bag: a postcard of a mountain with a goat on it. (*read postcard* — it’s yours.)\n@mabel: Now, dear — would you run up to the archive and fetch me the night rota? The stair is right there: type *up* (or *u*).',
      hints: ['{A} has a postcard for you — it’s on the table, with your name on it. Wait for them to hand it over.', 'Or *take postcard* yourself.'] },
    { id: 'up', ch: 1, goal: 'Climb up to the archive: *up* (or *u*).', when: bIn('archive'),
      say: function (St) { return St.items.umbrella === 'B' ? UP_DRY : UP_WET; },
      hints: ['The archive is up the narrow stair from the sorting room.', 'From the sorting room, type *up* — or from anywhere, *go to archive*.'] },
    { id: 'dry', ch: 1, goal: 'Ask {A} to *send* you the umbrella.', when: bHas('umbrella'),
      say: 'Dry at last.\nNow the night rota, pinned to the notice board by the stair: *take rota*.',
      hints: ['It’s raining in the archive. {A} can send you the green umbrella from wherever they are.', 'Ask in the chat: *"Could you send me the umbrella?*'] },
    { id: 'rota', ch: 1, goal: 'Take the night rota: *take rota*.', when: bHas('rota'),
      say: 'When you show your partner something, they can read it from wherever they are — as long as they don’t move or do anything else first. Hold the rota up for {A}: type *show rota to {A}*.',
      hints: ['The night rota is pinned to the notice board, up in the archive.', 'In the archive, type *take rota*.'] },
    { id: 'show', ch: 1, goal: 'Show {A} the rota: *show rota to {A}*.', when: function (St) { return St.p.A.peek === 'rota' || !!St.pf.A.read_rota; },
      say: '{A} can read it now. (*read rota* yourself, too, if you like: it’s yours to carry.)',
      hints: ['You’re holding the rota. Show it to {A}, wherever they are.', 'Type *show rota to {A}*.'] },

    // ---------------------------------------------------------------- chapter 2: asking questions
    { id: 'kitchen', ch: 2, goal: 'Go to the kitchenette: *go to kitchenette*.', when: bIn('kitchen'),
      say: '@mabel: Gone! Every crumb! {A} will see to my plate. You — come and talk to me: *talk to Mabel*. You can talk to anyone you meet.',
      hints: ['Mabel is in the kitchenette, east of the sorting room.', 'Type *go to kitchenette* — or from the sorting room, *east*.'] },
    { id: 'talk', ch: 2, goal: 'Talk to Mabel: *talk to Mabel*.', when: function (St) { return St.p.B.talking === 'mabel'; },
      say: 'While you’re talking to someone, the buttons under the story turn into topics. Ask Mabel about Gus: tap *Gus* — or type *ask Mabel about Gus*.',
      hints: ['Mabel is in the kitchenette. Talk to her.', 'Type *talk to Mabel*.'] },
    { id: 'ask', ch: 2, goal: 'Ask Mabel about Gus — tap the topic, or *ask Mabel about Gus*.', when: pf('B', 'asked_gus'),
      say: 'There’s always more to ask: the topic buttons show what’s left. When you’re done talking with someone, say *bye*. (*bye* brings the usual buttons back.)',
      hints: ['While you talk to Mabel, the buttons under the story are topics. Tap “Gus”.', 'Type *ask Mabel about Gus*.'] },
    { id: 'bye', ch: 2, goal: 'Say goodbye: *bye*.', when: any(didB('bye'), function (St) { return St.p.B.talking !== 'mabel'; }),
      say: '@mabel: Gus is our night porter, in his lodge, west of the front office.\nHere’s a trick worth knowing. When one of you asks the questions, the other can *watch* the person: their face, their hands. A watcher catches a lie. This time {A} will watch Gus, and you’ll ask him about the cake. Type *go to porter’s lodge* — and once {A} is watching him, *ask Gus about the cake*.',
      hints: ['End the conversation.', 'Type *bye*.'] },
    { id: 'gus', ch: 2, goal: 'In Gus’s lodge, *ask Gus about the cake* while {A} watches him.', when: any(flag('caught:gus_cake'), flag('gus_lied')),
      say: function (St) { return St.flags['caught:gus_cake'] ? '' : UNWATCHED; },
      hints: ['Go to Gus’s lodge, west of the front office. {A} watches; you ask.', 'Type *go to porter’s lodge*, then — when {A} is watching Gus — *ask Gus about the cake*.'] },
    { id: 'caught', ch: 2, goal: 'Ask again while {A} watches Gus’s hands.', when: flag('caught:gus_cake'),
      say: function (St) { return St.p.B.watching === 'gus' ? CAUGHT_SAW : CAUGHT_THEY; },
      hints: ['Gus lied — but only a watcher sees it. {A} has to be watching him while you ask.', 'When {A} is watching Gus, type *ask Gus about the cake*.'] },

    // ---------------------------------------------------------------- chapter 3: putting it together
    { id: 'hint', ch: 3, goal: 'Ask for a hint: type *hint*.', when: any(evType('hint', 'B'), flag('dresser_moved')),
      say: 'Hints come in steps: ask again and they get plainer, right up to the answer. Your goals are always in the Notes tab, too, if you lose the thread.\nIn the kitchenette: *examine dresser*.',
      hints: ['Gus moved the cake “somewhere safe”. Biscuit seems to know where: he hasn’t taken his eyes off the big dresser in the kitchenette — which stands a foot to the left of where it has stood for years.', 'Go to the kitchenette and *examine dresser*.'] },
    { id: 'push', ch: 3, goal: 'Push the dresser back, together: *push dresser*.', when: flag('dresser_moved'),
      say: 'Some things take two pairs of hands at once. One of you starts and waits; the other joins in. (Walking away, or doing something else, lets go.)\nBehind the dresser, the cold cupboard has a lock with three number wheels — and you’ve seen those numbers somewhere. *open cupboard* to try them.',
      hints: ['The dresser is far too heavy for one. Both of you push at the same time.', 'In the kitchenette, type *push dresser* — {A} has to push at the same time.'] },
    { id: 'puzzle', ch: 3, goal: 'Open the cold cupboard: *open cupboard*, and turn the wheels.', when: function (St) { return !!St.solved.cupboard; },
      hints: ['The lock wants three numbers. Gus wrote the new code down — on the night rota. It’s on your case board.', 'Type *open cupboard*, and turn the wheels to 3, 1, 4.'] },

    // ---------------------------------------------------------------- chapter 4: closing the case
    { id: 'accuse', ch: 4, goal: 'Make your accusation: type *accuse*.', when: function (St) { return !!St.pf.B.accused; },
      hints: ['Type *accuse*, and name who took the cake, how, and why.', 'Gus hid it in the cold cupboard — to keep it from Biscuit, and Biscuit out of the yard.'] },
    { id: 'choose', ch: 4, till: 5, goal: 'Decide with {A} what happens to the cake.', when: function (St) { return !!St.ended; },
      hints: ['Choose what happens to the cake. You and {A} have to choose the same thing.', 'Any of them is a good ending. Pick the one you like.'] }
  ];
  S.steps = STEPS.map(function (s) { return s.id; });
  S.stepsB = STEPS_B.map(function (s) { return s.id; });

  // (a function may give several texts: each is said on its own)
  function toPl(pl, text) { return function (ctx) { var t = typeof text === 'function' ? text(ctx.S) : text; [].concat(t || []).forEach(function (x) { if (x) ctx.to(pl, x); }); }; }
  // One track's steps, as triggers: each fires once, in order, inside its own chapter. A's track
  // chains across chapters (A's steps move them); B's restarts at each chapter, and runs only with
  // a person as B.
  function track(list, pl) {
    var key = pl === 'A' ? 't_' : 'tb_';
    return list.map(function (st, i) {
      var prev = i && (pl === 'A' || list[i - 1].ch === st.ch) ? key + list[i - 1].id : null, me = key + st.id;
      var tr = { id: (pl === 'A' ? 'step_' : 'stepb_') + st.id, if: function (St, ctx) {
        return (pl === 'A' || duet(St)) && (St.ch === st.ch || (st.till != null && St.ch > st.ch && St.ch <= st.till)) && (!prev || !!St.flags[prev]) && !St.flags[me] && !!st.when(St, ctx);
      } };
      var dyn = typeof st.say === 'function', txt = {}, nx = {};
      if (st.say && !dyn) { txt[pl] = st.say; tr.all = txt; }
      tr.do = 'set:' + me + (st.do && !dyn ? ' ' + st.do : '');
      if (st.next) nx.A = st.next;
      if (st.nextB) nx.B = st.nextB;
      if (dyn) tr.then = function (ctx) { toPl(pl, st.say)(ctx); if (st.do) ctx.act(st.do); if (nx.A) toPl('A', nx.A)(ctx); if (nx.B && duet(ctx.S)) toPl('B', nx.B)(ctx); };
      else if (st.next || st.nextB) tr.then = { all: nx };
      return tr;
    });
  }
  var OPEN_A = '@mabel: Partners can’t always stand side by side, so you need ways to talk. Anything you type that starts with a quote mark goes straight to your partner. Say hello to {B}: type *"hello* — just the one quote mark at the front.';
  var OPEN_B = '@mabel: Partners can’t always stand side by side, so you need ways to talk. Anything you type that starts with a quote mark goes straight to your partner. Say hello to {A}: type *"hello* — just the one quote mark at the front.';
  // Every wording the lessons build in code, by who it is said to: what the recorded voices are made from.
  S.spoken = {
    A: [OPEN_A, NORTH_HERE, NORTH_AWAY, UMBRELLA, UMBRELLA_B, UMBRELLA_A, UMBRELLA_HERE, SEND_NOW, ROTA_HERE, ROTA_SHOWN, TELL_SAW, TELL_THEY].concat(Object.keys(S.rooms).map(umbrellaIn)),
    B: [OPEN_B, UP_DRY, UP_WET, UNWATCHED, CAUGHT_SAW, CAUGHT_THEY]
  };
  S.triggers = [
    // B holds the rota up for A (a look signal, or "show rota to partner"): A can read it from anywhere.
    { id: 'rota_shown', if: function (St) { return St.p.A.peek === 'rota'; }, do: 'set:rota_shown' },
    // A shows B something (a look signal, or "show X to Sam"): Sam says so.
    { id: 'a_showed', if: function (St, ctx) { var e = evA(ctx); return !!e && ((e.type === 'ping' && e.what === 'look' && !!e.target) || (e.type === 'act' && e.v === 'show' && ((e.o2 && e.o2.t === 'partner') || (e.o && e.o.t === 'partner')))); }, do: 'set:a_showed' },
    // The board is optional: strings and questions count, from either of you.
    { id: 'board', if: function (St, ctx) { var e = ctx && ctx.ev; return !!e && e.type === 'board' && (e.op === 'str' || e.op === 'q'); }, do: 'set:board_used' }
  ].concat(track(STEPS_B, 'B'), track(STEPS, 'A'), [
    // Chapter 0 is each trainee's own. Chapter 1 opens when A is done — and B too, if B is a person.
    { id: 'wait_join', if: 'ch=0 t_try !joined', all: { A: '@mabel: Your partner hasn’t come up the stairs yet, dear. If you haven’t sent them the invite link, open the menu (top right) and choose *Copy the invite link*. Until they come, try anything you like.' } },
    { id: 'wait_b0', if: function (St) { return St.ch === 0 && !!St.flags.t_try && duet(St) && !St.flags.tb_try; }, all: { A: '@mabel: Well done, dear. {B} is still finding their feet in the sorting room — give them a minute. Try anything you like while you wait.' } },
    { id: 'wait_a0', if: function (St) { return St.ch === 0 && !!St.flags.tb_try && !St.flags.t_try; }, all: { B: '@mabel: Well done, dear. {A} is still busy with their own first lesson in the front office — give them a minute. Try anything you like while you wait.' } },
    { id: 'open_ch1', if: function (St) { return St.ch === 0 && !!St.flags.t_try && (!!St.pf.B.bot || (duet(St) && !!St.flags.tb_try)); },
      do: 'ch:1', then: function (ctx) { ctx.to('A', OPEN_A); if (duet(ctx.S)) ctx.to('B', OPEN_B); } }
  ]);

  // ================================================================ NOTES TAB: GOALS (each trainee sees their own)
  function goalsOf(list, pl) {
    var key = pl === 'A' ? 't_' : 'tb_';
    return list.map(function (st, i) {
      var prev = i && (pl === 'A' || list[i - 1].ch === st.ch) ? key + list[i - 1].id : '';
      return { id: (pl === 'A' ? 'g_' : 'gb_') + st.id, if: 'is' + pl + ' ch=' + st.ch + (prev ? ' ' + prev : ''), text: st.goal, done: key + st.id };
    });
  }
  S.goals = goalsOf(STEPS, 'A');
  S.goals.splice(S.goals.length - 2, 0, { id: 'g_board', if: 'isA ch>=3 ch<=4', text: 'If you like: on the Board tab, tie two cards together with string, or pin up a question.', done: 'board_used' });
  S.goals.splice(8, 0, { id: 'g_invite', if: 'isA ch=0 t_try !joined', text: 'Send your partner the invite link: the menu, top right → *Copy the invite link*.', done: 'joined' },
    { id: 'g_wait', if: 'isA ch=0 t_try joined !B.bot', text: 'Wait for {B} to finish their first lesson, in the sorting room.', done: 'tb_try' });
  S.goals = S.goals.concat(goalsOf(STEPS_B, 'B'));
  S.goals.splice(S.goals.length - 2, 0, { id: 'gb_board', if: 'isB ch>=3 ch<=4', text: 'If you like: on the Board tab, tie two cards together with string, or pin up a question.', done: 'board_used' });
  S.goals.push({ id: 'gb_wait', if: 'isB ch=0 tb_try', text: 'Wait for {A} to finish their first lesson, in the front office.', done: 't_try' });
  S.goals.push({ id: 'g_end', if: 'ch>=5', text: 'Practice done. You’re ready for a real case.', done: 'ended' });

  // ================================================================ HINTS (first match wins; exactly one step is current)
  function hintsOf(list, pl) {
    var key = pl === 'A' ? 't_' : 'tb_';
    return list.map(function (st, i) {
      var prev = i && (pl === 'A' || list[i - 1].ch === st.ch) ? key + list[i - 1].id + ' ' : '';
      return { id: (pl === 'A' ? '' : 'b_') + st.id, if: 'is' + pl + ' ch=' + st.ch + ' ' + prev + '!' + key + st.id, tiers: st.hints };
    });
  }
  S.hints = [
    { id: 'end', if: 'ended', tiers: ['That’s practice done. Your first real case is waiting — go and find it.'] },
    { id: 'wait_join', if: 'isA ch=0 t_try !joined', tiers: ['Your partner hasn’t joined yet. Open the menu (top right), choose *Copy the invite link*, and send it to them.', 'Or practice with Sam instead: go back to your stories (top left) and choose *Play with Sam*.'] },
    { id: 'wait', if: 'isA ch=0 t_try', tiers: ['{B} is still on their first lesson, in the sorting room. Give them a minute — try anything you like meanwhile.'] },
    { id: 'b_wait0', if: 'isB ch=0 tb_try', tiers: ['{A} is still on their first lesson, in the front office. Give them a minute — try anything you like meanwhile.'] }
  ].concat(hintsOf(STEPS, 'A'), hintsOf(STEPS_B, 'B'), [
    { id: 'b_wait', if: 'isB', tiers: ['Your part of this lesson is done. {A} is finishing theirs — the Notes tab shows what’s left, and the chat is the place to ask how it’s going.'] }
  ]);

  // ================================================================ TRY ANYTHING (story verbs)
  function nameOf(ctx, o) {
    if (!o) return null;
    if (o.t === 'partner') return ctx.S.p[ctx.them].name;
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
  // The first word typed picks the reply ("whistle" and "sing" are the same verb to the engine).
  function byWord(table, dflt) {
    return function (ctx) {
      var w = String((ctx.ev && ctx.ev.text) || '').toLowerCase().split(/\s+/)[0];
      (table[w] || dflt)(ctx);
    };
  }
  var SHOUT = byWord({
    scream: fun('You let out a small scream, just to see what it’s like. Mabel calls back: “Everything all right, dear?”', 'You scream at {it}. {It} doesn’t flinch.')
  }, fun('“Hello-o-o!” you shout. From somewhere in the office, Mabel calls back: “Indoor voice, dear!”', 'You shout at {it}. {It} takes it well.'));
  var SING = byWord({
    whistle: fun('You whistle a few notes. Somewhere nearby, somebody whistles them back, slightly flat.', 'You whistle at {it}. Nothing whistles back.'),
    hum: fun('You hum a little tune. The radiator ticks along in time.', 'You hum at {it}. It hums nothing back.')
  }, fun('You sing a few bars. Somewhere nearby, somebody sings the next few back — slightly worse.', 'You play a little tune on {it}. Nobody asks for an encore.'));
  var TOUCH = fun('You wiggle your fingers at the air. (Touch something: *touch desk*.)', 'You touch {it}. It feels exactly like {it}.');
  S.verbs = {
    call: SHOUT, shout: SHOUT, yell: SHOUT, scream: SHOUT,
    play: SING, sing: SING, whistle: SING, hum: SING,
    hold: TOUCH, touch: TOUCH, feel: TOUCH,
    jump: fun('You jump on the spot. The floorboards creak, and downstairs somebody bangs on the ceiling with a broom.', 'You eye {it}, and think better of jumping on it.'),
    dance: fun('You do a little dance. Nobody sees. (Probably.)', 'You dance with {it}. It’s a terrible partner.'),
    clap: fun('You clap. The radiator, startled, stops ticking for a moment.', 'You clap at {it}. Nothing happens, politely.'),
    laugh: fun('You laugh. It’s that kind of office.', 'You laugh at {it}. {It} doesn’t mind.'),
    kick: fun('You kick at the air, like a footballer warming up.', 'You kick {it}. Your toe complains. {It} does not.'),
    hit: fun('You punch the air. Victory, of a sort.', 'You thump {it}. It takes no notice.'),
    hug: fun('You hug yourself. Warm, at least.', 'You give {it} a hug. It’s that kind of night.'),
    kiss: fun('You blow a kiss to nobody in particular.', 'You kiss {it}. Well — it’s your practice.'),
    swim: fun('There’s nowhere to swim, unless you count the bucket in the archive.', 'You can’t swim in {it}.'),
    pray: fun('You close your eyes for a moment and hope for cake.', 'You close your eyes for a moment and hope for cake.'),
    think: fun('You think hard. It often helps to say it out loud — to your partner, with a quote mark: *"I think…*', 'You think about {it}. Examining it might tell you more: *x* it.'),
    smile: fun('You smile. It costs nothing and it suits you.', 'You smile at {it}.'),
    nod: fun('You nod wisely, as if you knew all along.', 'You nod at {it}.'),
    cry: fun('You have a small cry. It’s allowed. Mabel would hand you a handkerchief.', 'You have a small cry about {it}. It’s allowed.'),
    sit: fun('You sit down for a moment. Mabel’s chairs are older than you are, and more comfortable.', 'You sit on {it} for a moment. Mabel pretends not to notice.'),
    sleep: fun('Not now — it isn’t even ten o’clock, and there’s cake at ten.', 'Not now — it isn’t even ten o’clock.'),
    eat: fun('Not yet. There’s cake at ten. Rule four.', 'You consider eating {it}, and decide against it.'),
    drink: fun('There’ll be tea. Mabel will see to it.', 'Better not drink {it}. There’ll be tea.'),
    wave: fun('You wave. (To wave to {them} from anywhere, tap the wave signal in the Chat tab — or type *signal*.)', 'You wave at {it}.'),
    knock: fun('You knock on the nearest wall. Knock, knock. Nobody’s there.', 'You knock on {it}. Nobody answers.'),
    climb: fun('There’s nothing here to climb.', 'You can’t climb {it} — Mabel would never let you hear the end of it.'),
    ring: fun('There’s nothing here to ring — the bell is on the front office counter.', 'You can’t ring {it}.')
  };

  // ================================================================ OPENING
  S.onStart = { say: 'Practice night at the Lamplight Office: a handful of rooms at the top of a tall, narrow building, with a kitchenette, an archive under the roof, and a porter’s lodge by the stairs. For forty years Mabel has trained partners up here — reporters, couriers, inspectors, whoever comes up the stairs — before their first real case.\n@mabel: Welcome, dear! I’m Mabel. Tonight you’ll learn how a case works, one small thing at a time. Your practice partner is about the place somewhere — you’ll meet properly in a minute.\n@mabel: You play by typing what you want to do, in plain words. Let’s start with the most useful word there is: type *look*, and press Enter.' };
  // Sam (the bot) joins marked B.bot; a second person gets a welcome and a first lesson of their own.
  S.onJoin = [
    { if: 'B.bot', say: 'You’re Sam, the practice partner. (This lane is played by the practice bot.)' },
    { say: 'Practice night at the Lamplight Office: a handful of rooms at the top of a tall, narrow building, with a kitchenette, an archive under the roof, and a porter’s lodge by the stairs. For forty years Mabel has trained partners up here — reporters, couriers, inspectors, whoever comes up the stairs — before their first real case.\nMabel puts her head round the door: a small, square woman in a cardigan, with reading glasses pushed up into a cloud of white hair.\n@mabel: Welcome, dear! I’m Mabel. Tonight the two of you will learn how a case works, one small thing at a time. {A} is out in the front office, with a lesson of their own — you’ll meet properly in a minute.\n@mabel: You play by typing what you want to do, in plain words. Let’s start with the most useful word there is: type *look*, and press Enter.' }
  ];

  // ================================================================ THE ACCUSATION
  var HOWS = [{ id: 'ate', label: 'Ate it, every crumb' }, { id: 'hid', label: 'Hid it in the cold cupboard' }, { id: 'home', label: 'Took it home in a hatbox' }];
  var WHYS = [{ id: 'hungry', label: 'Because they were hungry' }, { id: 'safe', label: 'To keep it from Biscuit, and Biscuit out of the yard' }, { id: 'joke', label: 'As a joke on the new partners' }];
  function labelOf(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label; return id || '—'; }
  function lc(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  var CONFESSION = '@gus: It was the dog. I mean — it was me, because of the dog. He had his front paws on the counter at twenty to ten, eyeing it up, and I thought: that’s his last warning gone, and it’s the yard for him. So I put the cake in the cold cupboard, and pushed the dresser across, and changed the code, and wrote it on the rota so I’d not forget. Then you two started asking questions, and I panicked.\n' +
    '@mabel: The yard? Gus, I have said that about that dog every Christmas for nine years. He sleeps on my feet, under my own desk. You great soft lump — you could have just told me.\n' +
    '@gus: I know. Sorry, Mabel.\n' +
    'Biscuit, who has listened to all of this with his head on one side, thumps his tail on the floor.\n' +
    'One last thing, and then you’re done: decide together what happens to the cake. You both have to choose the same.';
  S.accuse = {
    if: 'ch>=4', notYet: 'Not yet — find the cake first. A case closes when you can tell the whole story.',
    suspects: ['gus', 'biscuit', 'mabel'],
    hows: HOWS, whys: WHYS,
    answer: { who: 'gus', how: 'hid', why: 'safe' },
    reveal: function (ctx) {
      var S2 = ctx.S, acc = S2.accuse;
      var line = function (pl) {
        var a = acc[pl] || {};
        var who = S.npcs[a.who] ? S.npcs[a.who].name : 'no one';
        return S2.p[pl].name + ' names ' + who + ': ' + lc(labelOf(HOWS, a.how)) + ' — ' + lc(labelOf(WHYS, a.why)) + '.';
      };
      ctx.all('Mabel folds her arms, and everyone looks at the two of you.\n\n' + line('A') + '\n' + line('B'));
      var ans = S.accuse.answer, a = acc.A || {}, b = acc.B || {};
      var right = function (x) { return x.who === ans.who && x.how === ans.how && x.why === ans.why; };
      if (right(a) && right(b)) ctx.all('Spot on — who, how and why, both of you. Gus turns the color of a ripe tomato.');
      else if (a.who === 'gus' && b.who === 'gus') ctx.all('You both have the right person, if not quite the whole story — and that’s what a partner is for. Between the two of you, you have all of it. Gus turns the color of a ripe tomato.');
      else if (a.who === 'gus' || b.who === 'gus') ctx.all('Not quite — and that’s what a partner is for. In a real case you’d talk it over in the chat before you named anyone. ' + S2.p[a.who === 'gus' ? 'A' : 'B'].name + ' had it: Gus. Gus turns the color of a ripe tomato.');
      else ctx.all('Not quite, either of you — and that’s what partners are for: in a real case you’d talk it over in the chat before you named anyone. It was Gus. Gus turns the color of a ripe tomato.');
      ctx.all(CONFESSION);
      ctx.act('set:confessed');
    }
  };

  // ================================================================ THE CHOICE & EPILOGUE
  var EPILOGUE = {
    share: 'Mabel cuts the cake into six enormous slices on the blue plate — one each for the two of you, one for her, one for Gus, one for Biscuit (no icing), and one for whoever comes in for that green umbrella. Nobody says anything for a while, because the cake is extremely good.',
    gus: 'Mabel cuts the first slice, thick as a doorstep, and presents it to Gus with great ceremony. {@mabel}“For services to cake,” she says, {@mabel}“and to dogs.” Gus goes pink to the ears and eats it in four bites. Then everybody has some, and nobody says anything for a while, because the cake is extremely good.',
    biscuit: 'Mabel cuts a slice for everyone, and a small one without the icing for Biscuit, who takes it from her fingers so gently you would think it was made of glass. {@mabel}“Last warning,” Mabel tells him, and scratches his ears. Nobody says anything for a while, because the cake is extremely good.'
  };
  S.choices = {
    if: 'confessed',
    title: 'What happens to the cake?',
    options: [
      { id: 'share', label: 'Cut it now, for everyone', sub: 'Gus included. He did keep it safe.' },
      { id: 'gus', label: 'The first slice goes to Gus', sub: 'For services to cake.' },
      { id: 'biscuit', label: 'A small slice for Biscuit, too', sub: 'He has been very patient.' }
    ],
    done: function (ctx) {
      var c = ctx.S.choice.A;
      ctx.all(EPILOGUE[c] || EPILOGUE.share);
      ctx.all('@mabel: That’s practice done, partners. Every case works like this one: look closely, ask, share what you find, do the heavy things together — and when you can tell the whole story, say it out loud.\n@mabel: And one thing I never put on the card: when somebody lies to you, ask who they’re looking after. Nine times in ten, that’s your whole story.\n@mabel: Go on, then. Your first real case is waiting. Come back and tell me about it.');
      ctx.act('ch:5 end');
    }
  };

  // ================================================================ SAM, THE PRACTICE PARTNER (keepers-bot.js)
  // Conditions are evaluated as B: me./has:/in: are Sam; them./thas:/tin: are the player.
  function aWatchingGusWithSam(St) { return St.ch === 2 && St.p.A.watching === 'gus' && St.p.A.room === 'lodge' && St.p.B.room === 'lodge' && !St.flags['caught:gus_cake']; }
  // Sam holds the rota up again whenever the player has moved on without reading it.
  function rotaNotShown(St) { return St.ch === 1 && St.items.rota === 'B' && St.p.A.peek !== 'rota' && !St.flags.t_rota; }
  function aChose(St) { return !!St.flags.confessed && !!St.choice.A && St.choice.B !== St.choice.A && !St.ended; }
  S.bot = {
    player: 'B', name: 'Sam', join: 'Sam',
    rules: [
      // met early, before the lesson about partners
      { id: 'early', if: 'ch=0 together', chat: 'Hello! I’m Sam. Finish your lesson with Mabel first — I’ll be right here.' },
      // chapter 1: hello, signals, the postcard
      { id: 'hello', if: 'ch>=1', after: 1300, chat: 'Hi! I’m Sam — your practice partner. I’m in the sorting room, just north of you.' },
      { id: 'hello_back', if: 't_chat', chat: 'Hello! Good to meet you properly.' },
      { id: 'wave_back', if: 't_signal', ping: 'emote:wave' },
      { id: 'saw_it', if: 'a_showed', chat: 'I see it — thanks!' },
      { id: 'there', if: 'ch=1 t_signal together !t_give', chat: 'There you are! There’s a postcard for me on the table — would you pass it over?' },
      { id: 'postcard', if: 'has:postcard', chat: 'From my Aunt Peg! She draws a goat on everything. Thank you.' },
      { id: 'off_up', if: 'ch=1 t_give', after: 1200, chat: 'Mabel wants her old rota from the archive. Back in a tick!' },
      { id: 'to_archive', if: 'ch=1 t_give !in:archive', repeat: true, ev: { type: 'go', to: 'archive', text: 'go up to the archive' } },
      { id: 'rain', if: 'ch=1 in:archive !has:umbrella', after: 1500, chat: 'Brr — the skylight leaks up here, and it’s pouring. Could you *send* me that umbrella?' },
      { id: 'dry', if: 'ch=1 has:umbrella in:archive', chat: 'Got it — dry at last! Thank you.' },
      { id: 'take_rota', if: 'ch=1 has:umbrella in:archive at:rota:archive', after: 1200, cmd: 'take rota' },
      { id: 'show_rota', if: rotaNotShown, repeat: true, after: 900, ping: 'look', target: { t: 'item', id: 'rota' } },
      { id: 'rota_chat', if: 'ch=1 has:rota', after: 400, chat: 'Look at this — the night rota. Gus has written something funny at the bottom.' },
      // chapter 2: the kitchenette, then Gus
      { id: 'to_kitchen', if: 'ch=2 !t_bye !in:kitchen', repeat: true, after: 800, ev: { type: 'go', to: 'kitchen', text: 'go to the kitchenette' } },
      { id: 'call_kitchen', if: 'ch=2 in:kitchen !tin:kitchen !t_kitchen', ping: 'here' },
      { id: 'kitchen_chat', if: 'ch=2 in:kitchen !tin:kitchen !t_kitchen', after: 400, chat: 'In here! Mabel’s beside herself.' },
      { id: 'give_plate', if: 'has:plate together', repeat: true, cmd: 'give plate to partner' },
      { id: 'send_plate', if: 'has:plate apart', repeat: true, cmd: 'send plate' },
      { id: 'to_lodge', if: 't_bye !caught:gus_cake !in:lodge', repeat: true, ev: { type: 'go', to: 'lodge', text: 'go to the lodge' } },
      { id: 'lodge_chat', if: 't_bye in:lodge !caught:gus_cake', chat: 'I’m in Gus’s lodge, west of the front office. Come and *watch Gus* — I’ll ask the questions.' },
      { id: 'ask_gus', if: aWatchingGusWithSam, repeat: true, after: 1400, cmd: 'ask gus about the cake' },
      { id: 'unwatched', if: 'gus_lied !caught:gus_cake', after: 1200, chat: 'Hmm. Did he mean that? Nobody was watching his hands. You *watch Gus*, and I’ll ask him.' },
      { id: 'caught', if: 'caught:gus_cake !clue:gus_admits', after: 1300, chat: 'Did you see his cuff? Sugar! Go on — *ask Gus about the cake* now.' },
      // chapter 3: the dresser and the lock
      { id: 'to_kitchen3', if: 'ch=3 !in:kitchen', repeat: true, ev: { type: 'go', to: 'kitchen', text: 'go to the kitchenette' } },
      { id: 'dresser_chat', if: 'ch=3 in:kitchen tin:kitchen x_dresser !dresser_moved', chat: 'That dresser’s heavy. You *push dresser*, and I’ll push at the same time.' },
      { id: 'push', if: 'ch=3 thold:dresser:a in:kitchen !dresser_moved', repeat: true, after: 900, cmd: 'push dresser' },
      { id: 'code', if: 'dresser_moved !solved:cupboard', after: 1600, chat: 'A lock with three numbers… didn’t the rota say something about a code?' },
      // chapter 4: closing the case
      { id: 'note_chat', if: 'solved:cupboard !them.accused', after: 1500, chat: '“Biscuit safe from the yard.” So that’s who Gus was looking after!' },
      { id: 'accuse_chat', if: 'them.accused !me.accused', chat: 'My turn. I say Gus hid it in the cold cupboard — to keep it from Biscuit, and Biscuit out of the yard.' },
      { id: 'accuse', if: 'them.accused !me.accused', ev: { type: 'accuse', who: 'gus', how: 'hid', why: 'safe' } },
      { id: 'choose_chat', if: aChose, chat: 'Good choice. Same for me.' },
      { id: 'choose', if: aChose, repeat: true, ev: function (game) { return { type: 'choose', choice: game.state.choice.A }; } }
    ]
  };

  S.hush = {
    lost: 'The lights flicker and go out all over the office. You can’t reach {them} at all for the moment. Whatever you do now, you do on your own.',
    found: 'The lights come back on — and {them} with them.',
    alone: 'You’re on your own in the dark for a moment. What you do still counts; {them} will catch up.'
  };

  // ================================================================ WORDING FOR THE ENGINE AND THE PAGE
  S.ui = {
    partnerWords: ['partner', 'trainee', 'other trainee', 'practice partner'],
    partnerRole: 'your practice partner',
    accuseWait: 'At the Lamplight Office it takes two — {them} must make theirs.',
    accuseNote: 'Each of you names who, how and why. You don’t have to agree.',
    chooseDisagree: 'Nothing is decided at the Lamplight Office until you both choose the same.',
    chooseWould: 'would choose',
    choseThey: 'has chosen',
    choseMe: 'You choose',
    chooseNeeds: 'It needs {them}’s choice too.',
    chooseNote: 'Partners decide together: you both have to choose the same.',
    sendHint: 'You can *send* it — the message tube in the wall reaches every room.',
    sendZone: 'the message tube in the wall reaches every room',
    loading: 'Putting the kettle on…',
    finding: 'Climbing the stairs to the Lamplight Office…',
    inviteKicker: 'Practice',
    inviteBody: 'A short practice case at the Lamplight Office, for the two of you: you’ll each learn what you can type, then work as a pair to find a missing lemon cake. About fifteen minutes.',
    offline: 'the dark',
    offlineBanner: 'The lights are out — no connection. Keep going; {them} will catch up.',
    offlineDot: 'No connection. Your moves are kept and sent later.',
    partnerAway: 'in the dark',
    stay: 'Stay a while',
    endButton: 'How it went',
    told: 'Practice is over. You’re ready.',
    endPortrait: 'mabel',
    nameA: 'Trainee',
    nameB: 'Trainee'
  };

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.practice = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
