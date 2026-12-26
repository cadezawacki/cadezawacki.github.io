/* A Murder in Miniature — a story for the Keepers engine (story id 'nutshell').
 *
 * SPOILERS: this file contains the whole solution of the story.
 *
 * One player, alone (players: 1). Larkspur House, Alder Falls, Sunday the 9th of November, 1947.
 * Cornelia Thrale, who built crime scenes the size of a hatbox to teach policemen to look, fell off
 * her library steps last Thursday at ten at night, or so the medical examiner says. You were her
 * student, and late. Her last model is of her own house, and the house and the model disagree in
 * seven places. Four are lies the house has told since 1938, when her sister Rosalind went through
 * the landing rail at twenty to nine and was certified at a quarter to eleven; she had reasoned them
 * out and built them. Three were made last Thursday, after she set the model for the night. The same
 * man wrote down the wrong hour both times: Dr. Lionel Grieve, who had been going to marry Rosalind,
 * who took her brother’s money to sign, and who tipped the steps at eight minutes past seven.
 * Everybody else in the house did one small thing in 1938 and has been sorry since.
 * selfWatch: true — the player *watch*es someone, then asks, and catches the tells alone.
 * The pictures inside the puzzles (the house cut open, the frames of the film, the photographs) are
 * drawn by keepers-art-nutshell.js, asked for when a puzzle opens.
 * Every place, company and person here is invented (Alder Falls, Larkspur House).
 * UMD: window.__KeepersStories.nutshell in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'nutshell', v: 1, players: 1,
    title: 'A Murder in Miniature',
    kicker: 'One house, built twice. One of them is lying',
    blurb: 'November, 1947. Cornelia Thrale built crime scenes the size of a hatbox and taught two generations of police to look at them. You were her student once. Now she has fallen from her library steps, the town wants the matter closed by Monday at nine, and her last model, of her own house, has been left on its table with every light on and an envelope for you.',
    start: { A: 'workshop' },
    startItems: { A: ['summons'] },
    selfWatch: true,
    goalNow: 'last',   // of several open goals, the last in the list is the one you are on
    watchText: 'You find something to do with your notebook, and look at {npc} over the top of it: hands first, she always said, and faces if there’s time. Now ask your questions.',
    waitText: 'You wait. The house ticks and settles around you like something getting comfortable.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words: *look* (*l*), *examine* (*x*) something, *take*, *open*, *read*, *inventory* (*i*), directions (*north* or *n*, *up*, *down*…), *go to* a place you’ve been, *talk to* someone, *ask* someone *about* something, *show* a thing *to* someone, *use* one thing *on* another, *listen*, *watch* someone (then ask, to catch a lie), *wait*. *Hint* if you’re stuck. Your goals are in the Notes tab.'
  };

  S.areas = { up: 'Upstairs', down: 'Downstairs', out: 'Below and Outside' };

  // Sunday the 9th of November, 1947, into the Monday.
  S.chapters = [
    { title: 'Finish It', sub: 'Sunday, ten past five', music: 'mystery', time: 'dusk', date: '1947-11-09', clock: '17:10', until: '17:40', step: 2 },
    { title: 'The House Is Lying', sub: 'Sunday evening', music: 'intrigue', time: 'night', date: '1947-11-09', clock: '17:45', until: '20:20', step: 2 },
    { title: 'The Room Behind the Paper', sub: 'Half past eight', music: 'past', time: 'night', date: '1947-11-09', clock: '20:30', until: '22:50', step: 2 },
    { title: 'Last Thursday', sub: 'Eleven o’clock, and nobody going to bed', music: 'tension', time: 'night', date: '1947-11-09', clock: '23:00', until: '23:58', step: 1 },
    { title: 'Nine O’Clock Monday', sub: 'The class is on the stairs', music: 'finale', time: 'day', date: '1947-11-10', clock: '09:00', until: '10:30', step: 1 },
    { title: 'Very Small Things', sub: 'Monday, toward evening', music: 'epilogue', time: 'dusk', date: '1947-11-10', clock: '16:30', until: '17:30', step: 1 }
  ];
  S.chapters[0].intro = 'Larkspur House, Alder Falls. Sunday the ninth of November, 1947.\nChief Pike stops two stairs from the top, the way people stop at the door of a sickroom.\n“Lamps are out up there,” he says. “She only ever wired the one house.” He means the other one. “I’ll be in the hall. Take your time.” He thinks about it. “Don’t take all of it.”\nHis boots go down. The workshop is dark, except that in the middle of it, on a table, stands the house you have just walked through: five feet long, open along the front, with a light on in every room.\nCornelia Thrale taught you to look at things. In 1941, on Mondays. She wrote last week and asked you to come on Thursday at seven, and you had a case, and it is Sunday. She has been dead for three days.\nAn envelope is leaning against the little front door.';
  S.chapters[1].intro = 'Pike goes down ahead of you, counting the stairs under his breath like a man who has fallen down them.\nSo. A house, and a house. She walked the big one every evening at six with a pad and pencil and set the little one to match it: every chair, every lamp, every fold in a curtain. If they don’t agree, one of them has been told to say something.\nYou pick up the lamp he has left you, and light the one on the bench from it. The rest of the workshop comes up out of the dark on every side of the model, a bit at a time, like people who have been asked to wait.';
  S.chapters[2].intro = 'Half past eight. Somebody downstairs is washing one plate.\nTwo nights, then, and one house to keep them in. Last Thursday you can go and ask people about. The other one has been papered over, mended, wound back, and hung with a looking-glass. Nine years of good housekeeping.\nShe built it in cherry, because she had not seen it. She had only been sure.\nIn the little passage on the second floor there is a door that the big passage doesn’t have. It has a lock the size of a lentil. She gave you the pick for it with your first right answer, and she never gave anybody anything they weren’t going to need.';
  S.chapters[3].intro = 'Eleven o’clock. In the kitchen Nora Teale has started counting the spoons again from the beginning.\nNineteen thirty-eight is on the table, as much of it as will ever be. Rosalind Thrale has a door again, and an hour.\nThat leaves Cornelia’s.\nOne thing goes around your head like a moth. In the whole of this house, on Thursday night at ten, there is nobody with an alibi worth the name: not one of them. Only the doctor has a good one. He was in front of sixty policemen. And the doctor is how you know that it was ten.';
  S.chapters[4].intro = 'You don’t sleep. Toward six it snows a little, and stops, as if it had only wanted to see.\nAt ten to nine a bus pulls up the drive, and eleven state troopers get down from it with new notebooks. Nobody told them. It is Monday. Mondays at nine, Miss Thrale teaches a class.\nThey come up the ladder-stair one at a time and stand around the walls with their hats under their arms. The family is here. Nora has brought up chairs. Chief Pike has brought the certificate, and his pen. In the second chair, by the cold stove, with his bag packed beside his feet, sits Dr. Grieve. He was here before any of them.\n“Go on,” he says to you, quite kindly. “I came to see how you’d do it.”\nThe model’s lights are on. Everybody looks at you. You have never been so on time in your life.';
  S.chapters[5].intro = 'By half past four they have all gone somewhere: the county, or the bus, or the kitchen. The light is going too. Somebody has lit the workshop stove, properly, a little fire for a little room.\nNora has set the clock in the hall going. You can hear it from here. Nobody had noticed how quiet the house was until it stopped being quiet.\nThe model stands on its table with its lamps on. It was left to you: the lawyer read it out at three, off the back of a card, in her handwriting. “To my late student, the Larkspur House, to do with as they think right. They will have to think.”\nYou turn out your pockets on the bench, to give Nora back the pencil stub and the thimble, and the tiny chair rolls out with them, and turns over.';

  S.clock = { step: 2 };
  S.calendar = [
    { date: '1938-10-14', label: 'A Friday. The Grange harvest supper; and Rosalind Thrale dies at Larkspur House', if: 'clue:d_clock|clue:c_news' },
    { date: '1947-11-06', label: 'Thursday: Cornelia Thrale dies in her workshop' },
    { date: '1947-11-09', label: 'Sunday: you, three days late' },
    { date: '1947-11-10', label: 'Monday, nine o’clock: Chief Pike signs. And the Monday class' }
  ];

  // ---------------------------------------------------------------- small helpers
  // The drawings inside the puzzles live in the art file, and are made when somebody looks at them.
  function pics() {
    if (root.__KeepersNutshell) return root.__KeepersNutshell;
    if (typeof require === 'function') { try { require('./keepers-art-nutshell.js'); } catch (e) { return null; } }
    return root.__KeepersNutshell || null;
  }
  function pic(name, a, b) { var p = pics(); return p && p[name] ? p[name](a, b) : ''; }
  // a spec whose drawings are asked for late: draw = { svg: ['house', '1938'] }
  function drawn(spec, draw) {
    Object.keys(draw).forEach(function (k) {
      var a = draw[k], made = null;
      Object.defineProperty(spec, k, { enumerable: true, configurable: true, get: function () { if (!made) { made = typeof a === 'function' ? a() : pic(a[0], a[1], a[2]); if (!pics()) { var m = made; made = null; return m; } } return made; } });
    });
    return spec;
  }
  var NOEXIT = [{ say: 'Not that way. (The ways out are listed at the end of a *look*.)' }];

  // ================================================================ ROOMS
  S.rooms = {
    // ------------------------------------------------ upstairs
    workshop: {
      name: 'The Workshop', short: 'Workshop', area: 'up', pos: [3, 0], amb: 'wind', surface: 'wood',
      nouns: 'workshop, tower, tower room, attic, studio',
      desc: [
        { if: 'ch>=5', say: 'The workshop, with a small fire in the stove and the last of the light in the window. The model stands on its table with every lamp on. There’s her stool, and there’s the second chair. The ladder-stair goes down to the passage.' },
        { if: 'ch=4', say: 'The workshop by daylight, smaller than it was, and full of hats. Troopers stand around the walls under the shelves of tiny jars. The family has the bench. Dr. Grieve has the second chair. In the middle of them all the model is lit, and open, and waiting for somebody to begin.' },
        { if: 'scare_on !scare_lit', say: 'The workshop is dark. The model is dark. By the shape of it against the window you can see where the roof is, and beside the roof, somebody’s shoulder. The switch is on the bench, by your hand.' },
        { if: 'scare_on !scare_done', say: 'The workshop, with the model alight in the middle of it; and on the far side of the model, in the second chair, Dr. Grieve, with his bag beside his foot and his elbows on his knees. On the edge of the table in front of him stands a very small man in a dark coat. The ladder-stair is behind you. It seems a long way behind you.' },
        { if: 'ch=3', say: 'The workshop, late. The window has gone quite black, and the model looks to have more light in it than it had. The steps lie on their side; the chalk is where it was; the stove is cold, and so is the glue pot. It’s so quiet that you can hear the little lamps hum. The ladder-stair goes down to the passage.' },
        { if: 'ch>=1', say: 'The workshop is the whole top of the tower: rafters, one window, a bench down the west wall with its glue pot and its hundred small drawers, a cold iron stove, shelves of jars with a label on each. The model stands in the middle with every light on. In front of it the library steps lie on their side, and somebody has drawn around where she was, in chalk. The outline is very small. The ladder-stair goes down to the passage.' },
        { say: 'It is dark up here except for the house. Larkspur House, half an inch to the foot, open along its front like a cupboard, with a lamp the size of a grain of wheat alight in each room; and by the light of those rooms, a cigar box with a brass catch, and something like a hatbox under a cloth, on the end of a bench you can’t see the rest of. The stair is behind you.' }
      ],
      exits: { d: { to: 'passage', if: 'ch>=1 !doc_waits', fail: [{ if: 'doc_waits', say: 'You have your hand on the rail when he says, behind you, “Do stay.” It is said so kindly that you do.' }, { say: 'You have only just got up here. Whatever she wanted you to see, it’s in this room, and it’s lit.' }], label: 'The passage' } },
      noexit: NOEXIT,
      listen: [
        { if: 'ch>=5', say: 'The stove, eating something small. And under the floor, two floors down, a clock.' },
        { if: 'scare_on !scare_lit', say: 'Someone breathing. It isn’t you: you’ve stopped.' },
        { say: 'Wind in the slates. A transformer humming under the table, no louder than a fly in a jar: that’s the model’s lamps. If you put your ear to the little roof you half expect to hear voices.' }
      ],
      smell: [
        { if: 'ch>=5', say: 'Coal smoke, and glue that has gone hard, and four or five people’s wet coats.' },
        { say: 'Hide glue, which is horses, however you look at it. Varnish. Cold iron. A trace of candle.' }
      ],
      search: 'You go over the room the way she taught you, left to right and then right to left, because the eye is lazy and gets into habits. The pan of the thermometer. The foot of the table. The drawer under the plans.'
    },
    passage: {
      name: 'The Upstairs Passage', short: 'Passage', area: 'up', pos: [3, 1], amb: 'room', surface: 'wood',
      nouns: 'passage, upstairs passage, corridor, hallway, upstairs hall',
      desc: [
        { if: 'room_open', say: 'The upstairs passage, papered from end to end in larkspurs, and in the east wall of it, among the flowers, a door standing open on the dark. You had stopped expecting it to look strange. It doesn’t. It looks as if the wall has been holding its breath. The Blue Room is west, the landing south; the ladder-stair goes up to the workshop. Rosalind’s room is east.' },
        { if: 'solved:paper', say: 'The upstairs passage: larkspurs, floor to ceiling, blue and violet. Down the east wall a door-shaped line runs through them where you have slit the paper, with a keyhole behind the one flower that isn’t quite the same as its neighbors. The Blue Room is west, the landing south, and the ladder-stair goes up to the workshop.' },
        { say: 'The upstairs passage is long and narrow and papered in larkspurs: tall blue and violet spikes from the baseboard to the ceiling, so thick that you catch yourself lifting your feet. An oil lamp on a bracket. (Harlan Thrale wired the ground floor in 1931, and stopped there. Electricity upstairs was showing off.) A linen chest stands under it. The Blue Room is west and the landing is south; the ladder-stair goes up to the workshop. The east wall is all flowers.' }
      ],
      exits: {
        u: 'workshop', s: 'landing', w: 'blueroom',
        e: { to: 'rosalind', if: 'room_open', hidden: '!room_open', fail: [{ say: 'Larkspurs. You can’t walk through larkspurs.' }], label: 'Rosalind’s room' }
      },
      noexit: NOEXIT,
      listen: [
        { if: 'room_open', say: 'It sounds different. You try to think how, and then you have it: there’s more of it. Eleven feet more.' },
        { say: 'Your own feet. On the west side of the passage they sound like feet on boards, with a room beside them. On the east side they sound the same. They ought not to: past the east wall there ought to be nothing but weather.' }
      ],
      smell: 'Lamp oil, starch, and old paste.'
    },
    landing: {
      name: 'The Landing', short: 'Landing', area: 'up', pos: [3, 2], amb: 'room', surface: 'wood',
      nouns: 'landing, stairhead, stair head, top of the stairs, stairs, staircase',
      desc: [
        { if: 'solved:th_1938', say: 'The landing, where Rosalind Thrale was standing at twenty to nine. The rail; the drop; the clock at the bottom of it. You find you walk on the wall side. Stairs go down to the hall, and the passage is north.' },
        { say: 'The landing is a square of turkey carpet at the head of the stairs, with a colored window that would be handsome by day and is black now. A rail with turned balusters runs along the open side. Over it you can look straight down into the front hall, at the bald black top of the tall clock. Stairs go down to the hall, thirteen of them: Harlan Thrale felt that fourteen was one more than anybody needed. The passage runs north.' }
      ],
      exits: { n: 'passage', d: 'hall' },
      noexit: NOEXIT,
      listen: [
        { if: 'ch>=5', say: 'The clock, straight below you, keeping up.' },
        { say: 'Nothing comes up from the hall but cold. A house with a stopped clock in it is quieter than a house without one.' }
      ],
      smell: 'Beeswax on the rail. Somebody has always looked after this rail.'
    },
    blueroom: {
      name: 'The Blue Room', short: 'Blue Room', area: 'up', pos: [2, 1], amb: 'room', surface: 'wood',
      nouns: 'blue room, bedroom, philippas room, philippas bedroom, guest room',
      desc: [
        { if: 'clue:c_dream', say: 'The Blue Room, straight under the workshop. The bed, the lamp, the empty coal box by the grate; the door he came in by and the door he went out by, which are the same door. The passage is east.' },
        { say: 'The Blue Room is blue the way a cold hand is blue. A white iron bed with its covers thrown back, an oil lamp beside it, a washstand, a little grate with a coal box. There’s a length of pink ribbon tied to the foot of the bed, and nobody tied to the ribbon. The workshop is directly overhead. The passage is east.' }
      ],
      exits: { e: 'passage' },
      noexit: NOEXIT,
      listen: 'The ceiling. In this room you listen to the ceiling. Every board in the workshop has a note of its own.',
      smell: [
        { if: 'clue:c_dream', say: 'Lavender water, lamp oil. Coal.' },
        { say: 'Lavender water and lamp oil, and something bitter in the washstand glass.' }
      ]
    },
    rosalind: {
      name: 'Rosalind’s Room', short: 'Rosalind’s Room', area: 'up', pos: [4, 1], amb: 'static', surface: 'wood',
      nouns: 'rosalinds room, sealed room, hidden room, room behind the paper',
      desc: [
        { if: 'ch>=5', say: 'Rosalind’s room, with the shutters open for the first time since the autumn of 1938. Somebody has been in with a duster and got as far as the windowsill, and stopped there, and sat down. The passage is west.' },
        { if: 'solved:sampler', say: 'Rosalind’s room. Your footprints go in and stop here and there and come out again; there is no other mark on the floor. The bed, the trunk, the green dress, the calendar. The frame by the window is empty, and the sampler has its knot. The passage is west.' },
        { say: 'The dust lies as even as a first snow, and nobody has walked in it. A brass bed, made. A trunk, open, half packed. A green dress on a hanger on the wardrobe door, for wearing. A sampler in its frame by a shuttered window, with the needle still in the cloth. A calendar that says Friday the 14th. You stand in the doorway with your lamp and find you have taken your hat off. The passage is west.' }
      ],
      exits: { w: 'passage' },
      noexit: NOEXIT,
      first: [{ do: 'clue:c_room sfx:hush', say: 'Nine years of nobody.\nYou think of Cornelia Thrale on the other side of this wall with a tape measure, being sure; and going back upstairs, and building it all in cherry wood, and not coming in. “I should like company for it,” she wrote on the back of the plan. She was sixty-eight and afraid of nothing you ever heard of.\nYou say good evening, to one or other of them, and go in.' }],
      listen: 'There’s no sound in here at all. Even the wind goes around.',
      smell: 'Dust, camphor. Then, when you open the trunk, very faintly, oranges.'
    },
    // ------------------------------------------------ downstairs
    hall: {
      name: 'The Front Hall', short: 'Hall', area: 'down', pos: [3, 4], amb: 'room', surface: 'tile',
      nouns: 'hall, front hall, entrance hall, foyer, entry',
      desc: [
        { if: 'ch>=5', say: 'The front hall, black tile and white tile and coats; and at the foot of the stairs the tall clock, going. It has been nine years since it had anything to add and it is making up for it. The dining room is west, the study east, the kitchen north; the front door is south. Stairs go up.' },
        { if: 'solved:th_1938', say: 'The front hall. Black tile, white tile. You know now which tile. The tall clock stands over it with its cracked side and its borrowed hour. The dining room is west, the study east, the kitchen north; the front door is south. Stairs go up.' },
        { say: 'The front hall is black tile and white tile, a row of coats, a table with a brass tray for visitors’ cards, and at the foot of the stairs a tall clock with a crack down its side panel, stopped at a quarter to eleven. The dining room is west, the study east, and the kitchen north, by the smell of it. The front door is south, onto the drive. Stairs go up to the landing.' }
      ],
      exits: { u: 'landing', w: 'dining', e: 'study', n: 'kitchen', s: 'drive' },
      noexit: NOEXIT,
      listen: [
        { if: 'ch>=5', say: 'Tock, says the clock. Tock. Nora has set it by the noon whistle and dares anyone to touch it.' },
        { say: 'You wait for the clock. That’s the trouble with a stopped clock: you go on waiting for it.' }
      ],
      smell: 'Wet wool, floor wax, and from the north, pie.'
    },
    dining: {
      name: 'The Dining Room', short: 'Dining Room', area: 'down', pos: [2, 4], amb: 'room', surface: 'wood',
      nouns: 'dining room, dinner table',
      desc: [
        { if: 'has:photo38', say: 'The dining room. The looking-glass is off its nail and leaning on the wainscot, and the pale square where it hung is exactly the size of a photograph in a good frame. The place is still laid. The hall is east; the garden room is north.' },
        { if: 'ch>=4', say: 'The dining room: the long table, the half curtains, and the one place, down at the end. Nobody has touched it. The hall is east; the garden room is north.' },
        { if: 'ch>=3', say: 'The dining room, with one lamp lit on the sideboard and the length of the table going away from it into the dark. One place is still laid. The hall is east; the garden room is north.' },
        { say: 'The dining room has a table for fourteen and a place laid for one, down at the end, with the napkin folded and the glass turned over against dust. Two tall white candles stand in silver sticks. Nobody has ever been allowed to light them. The curtains stop halfway up the windows. (Harlan again. Nobody looks at the top half of a curtain.) A looking-glass hangs over the mantel, where you would put a picture. The hall is east; a glazed door north leads into the garden room.' }
      ],
      exits: { e: 'hall', n: 'garden' },
      noexit: NOEXIT,
      listen: 'A room this long keeps the sound of your chair for a second before it gives it back.',
      smell: [{ if: 'ch<3', say: 'Roast mutton, and peppermint.' }, { say: 'Cold mutton, silver polish.' }]
    },
    study: {
      name: 'Harlan’s Study', short: 'Study', area: 'down', pos: [4, 4], amb: 'room', surface: 'wood',
      nouns: 'study, harlans study, library, office',
      desc: [
        { if: 'has:ledgerpage', say: 'Harlan Thrale’s study, with a gap in the row of ledgers like a missing tooth. Harlan looks down at it from over the mantel, as far as the waist. The hall is west.' },
        { say: 'Harlan Thrale’s study, three years after Harlan: ledgers to the ceiling, a desk with its blotter exactly square, a hard sofa. Over the fireplace, which is not lit, hangs a portrait of a heavy man with a gray mustache. It stops at the waist. (Legs were extra.) Under it, in cross-stitch, in a black frame: THRIFT. The hall is west.' }
      ],
      exits: { w: 'hall' },
      noexit: NOEXIT,
      listen: 'A pen, or the place where a pen has just stopped.',
      smell: 'Ledger leather and cold grate.'
    },
    garden: {
      name: 'The Garden Room', short: 'Garden Room', area: 'down', pos: [2, 3], amb: 'wind', surface: 'tile', items: ['mintbow'],
      nouns: 'garden room, conservatory, sunroom, sun room, winter garden, glass room',
      desc: [
        { if: 'ch>=5', say: 'The garden room, with the last of the light on three sides of it, and an inch of snow on the lawn going blue. Nobody has turned the wicker chair around again. The dining room is south and the kitchen is east.' },
        { if: 'ch=4', say: 'The garden room in the morning. It’s all window, and out past the ferns there’s an inch of snow on the lawn, and one line of footprints. From the wicker chair you can see straight through to the kitchen telephone. The dining room is south and the kitchen is east.' },
        { if: 'solved:reel', say: 'The garden room. Black glass on three sides, and in every pane of it you, holding a lamp, looking for somebody. This is where he waited. From the wicker chair you can see straight through to the kitchen telephone. The dining room is south and the kitchen is east.' },
        { say: 'The garden room is glass on three sides, and at this hour every pane has you in it. Wicker furniture. Ferns that were given up on in September. One wicker chair has its back to the garden, which is an odd way to sit in a garden room. A door in the glass lets out onto the lawn, and an inner door, glazed, looks across a strip of passage into the kitchen, east. The dining room is south.' }
      ],
      exits: { s: 'dining', e: 'kitchen' },
      noexit: NOEXIT,
      listen: 'A branch, at the glass, wanting in. Through the inner door you can hear every word anybody says in the kitchen.',
      smell: 'Dead fern, cold clay. And peppermint? You look down.'
    },
    kitchen: {
      name: 'The Kitchen', short: 'Kitchen', area: 'down', pos: [3, 3], amb: 'room', surface: 'tile',
      nouns: 'kitchen, scullery',
      desc: [
        { if: 'ch>=5', say: 'The kitchen, with eleven troopers’ worth of cups on the draining board and Nora’s apron on its hook. The spoons are in the drawer. All of them: she has stopped counting. The hall is south; the garden room is west. Steps go down to the cellar, and the back door leads out to Ezekiel’s shop.' },
        { if: 'clue:c_hands', say: 'The kitchen. The range, the table, the spoons in their rows. And the chair by the range, where she sat for two and a half hours one night listening for a car. You had taken it for just a chair. The hall is south; the garden room is west. Steps go down to the cellar, and the back door leads out to Ezekiel’s shop.' },
        { say: 'The kitchen is the only warm room in the house, and knows it. A black range, a scrubbed table with the silver spoons laid out on it in rows of six, a wall telephone with a book hanging from it on a string. There is a pie. The hall is south; a glazed door west gives on the garden room. Steps go down to the cellar, and the back door leads out across the yard to Ezekiel’s shop.' }
      ],
      exits: { s: 'hall', w: 'garden', d: 'cellar', out: { to: 'shop', label: 'Ezekiel’s shop' } },
      noexit: NOEXIT,
      listen: 'The range ticking as it cools. A spoon set down beside another spoon.',
      smell: [{ if: 'ch>=5', say: 'Coffee, wet hats, toast.' }, { say: 'Apples, cinnamon, coal, soda. You realize you’ve had nothing since breakfast.' }]
    },
    // ------------------------------------------------ below and outside
    cellar: {
      name: 'The Cellar', short: 'Cellar', area: 'out', pos: [3, 6], amb: 'tunnel', surface: 'stone',
      nouns: 'cellar, basement, coal cellar',
      desc: [
        { if: 'solved:develop', say: 'The cellar, with the coal in its bin and the peaches on their shelves and a chemistry book open face down on the cot. The darkroom door is east. Steps go up to the kitchen.' },
        { say: 'The cellar is whitewashed and dry. There’s a coal bin on one side, with a great deal of coal in it, and on the other, shelf over shelf of preserves with Nora’s labels squared to the front. Between them somebody has made himself a room out of a cot, a lamp, a shelf of books and a good blanket. The darkroom is east, behind a door with a red bulb over it. Steps go up to the kitchen.' }
      ],
      exits: { u: 'kitchen', e: 'darkroom' },
      noexit: NOEXIT,
      listen: 'Water in a pipe. Somewhere behind the darkroom door, a clock counting seconds aloud, and somebody humming in the same time.',
      smell: 'Coal, whitewash, and a sour thread of fixer.'
    },
    darkroom: {
      name: 'The Darkroom', short: 'Darkroom', area: 'out', pos: [4, 6], amb: 'room', surface: 'stone',
      nouns: 'darkroom, dark room, photography room',
      desc: [
        { if: 'solved:reel', say: 'The darkroom, red as the inside of an eyelid. Six feet of film hangs from the line by a clothespin, drying, and you keep not turning your back on it. The cellar is west.' },
        { say: 'The darkroom is the old root cellar with a red lamp in it. Three trays, a sink, a shelf of brown bottles and film cans, a little hand-cranked viewer. Prints hang along a line on clothespins: troopers in rows, a cat, a great many small rooms. Everything has a label and every label is straight. The cellar is west.' }
      ],
      exits: { w: 'cellar' },
      noexit: NOEXIT,
      listen: 'A tap that drips on the second. He has probably adjusted it.',
      smell: 'Vinegar and pennies.'
    },
    shop: {
      name: 'Ezekiel’s Shop', short: 'Ezekiel’s Shop', area: 'out', pos: [4, 5], amb: 'room', surface: 'wood',
      nouns: 'shop, ezekiels shop, carriage house, carpenters shop, wood shop, woodshop',
      desc: [
        { if: 'ch>=4', say: 'Ezekiel’s shop, swept. The trestles are empty, and there isn’t a shaving on the floor. The kitchen is back across the yard; the drive is west.' },
        { if: 'solved:glue', say: 'Ezekiel’s shop: the long box on its trestles, the stove, and on the end of the bench two scraps of basswood stuck together a little crooked, and going to stay that way. The kitchen is back across the yard; the drive is west.' },
        { say: 'The shop was the carriage house, and there’s still a horse’s name over one stall. A long bench, a lathe, planes in a row by size. The rafters are full of wood that might come in useful: bed rails, table leaves, a bundle of old balusters. On two trestles in the good light stands a long box, dovetailed, in new cherry. You don’t have to ask who it’s for. The kitchen is back across the yard; the drive is west.' }
      ],
      exits: { in: { to: 'kitchen', label: 'The kitchen' }, w: 'drive' },
      noexit: NOEXIT,
      listen: 'A plane, taking off a shaving as long as your arm. It sounds like somebody saying hush.',
      smell: 'Cherry wood, which smells nothing like cherries, and pipe tobacco that hasn’t been lit.'
    },
    drive: {
      name: 'The Front Drive', short: 'Drive', area: 'out', pos: [3, 5], amb: 'night', surface: 'earth',
      nouns: 'drive, driveway, front drive, front garden, porch, outside, yard',
      desc: [
        { if: 'ch>=5', say: 'The front drive, with a bus’s tire marks around it in an inch of snow. All the front windows are lit, upstairs and down. There are five upstairs, and for once they all belong to somebody. The front door is north; Ezekiel’s shop is east.' },
        { if: 'ch>=4', say: 'The front drive in the morning: an inch of snow, a county bus, the chapel down the hill. The front door is north; Ezekiel’s shop is east.' },
        { if: 'ch>=2', say: 'The front drive, black and white, with the cold coming up out of the gravel. Chief Pike’s car is standing by the porch with its lights off and its engine running, and Chief Pike is in it. The front door is north; Ezekiel’s shop is east.' },
        { say: 'You can see the whole face of Larkspur House from the drive: the tower with the workshop at the top, a row of upstairs windows, the porch with a lamp in it. The beds on either side are bare sticks, tied up for the winter. Down the hill are the roofs of Alder Falls, the chapel, and the Odd Fellows hall with its one electric sign. The front door is north; Ezekiel’s shop is east.' }
      ],
      exits: { n: { to: 'hall', label: 'The front door' }, e: 'shop' },
      noexit: NOEXIT,
      listen: [{ if: 'ch>=2 ch<=3', say: 'An engine idling. A man clearing his throat to say something, and then not.' }, { say: 'The falls, a mile off, the way you hear your own blood. A dog. The wire humming on its poles.' }],
      smell: 'Snow, not here yet.'
    }
  };

  // ================================================================ ITEMS
  // What the photographs say of each room when you hold them up in it.
  var PRINTS = [
    { if: 'in:hall !solved:b_hall', do: 'puzzle:b_hall', say: 'You find the print of the hall, and hold it up against the hall.' },
    { if: 'in:landing !solved:b_landing', do: 'puzzle:b_landing', say: 'You find the print of the landing, and hold it up against the landing.' },
    { if: 'in:passage !solved:b_passage', do: 'puzzle:b_passage', say: 'You find the print of the passage, and hold it up against the passage.' },
    { if: 'in:dining !solved:b_dining', do: 'puzzle:b_dining', say: 'You find the print of the dining room, and hold it up against the dining room.' },
    { if: 'in:garden !solved:b_garden', do: 'puzzle:b_garden', say: 'You find the print of the garden room, and hold it up against the garden room.' },
    { if: 'in:blueroom !solved:b_blue', do: 'puzzle:b_blue', say: 'You find the print of the Blue Room, and hold it up against the Blue Room.' },
    { if: 'in:workshop ch>=1 !solved:b_stove', do: 'puzzle:b_stove', say: 'You find the print of the workshop. She has built the room you’re standing in, inside the house that stands in it. You hold it up.' },
    { if: 'in:study !same_study', do: 'set:same_study', say: 'You hold up the little study in front of the big one. Desk, sofa, ledgers, Harlan to the waist. THRIFT, in thread you’d need a glass to read. You look from one to the other until your eyes sting. They agree about everything. On the back you write: *same*.' },
    { if: 'in:kitchen !same_kitchen', do: 'set:same_kitchen', say: 'You hold up the little kitchen in front of the big one. She has done the spoons. She has done the pie: on Thursday it was apple too. “Every Thursday,” says Nora, over your shoulder. “That’s my hand on the crust. Look, she’s got the nick.” They agree, to the crumb. On the back you write: *same*.' },
    { if: 'in:cellar !same_cellar', do: 'set:same_cellar', say: 'You hold up the little cellar in front of the big one. A coal bin with real coal in it, crushed. Forty-one jars of peaches, and on the cot a chemistry book, open, face down, at what you would bet money is the right page. They agree. On the back you write: *same*.' },
    { if: 'in:rosalind', say: 'The eleventh photograph. You hold it up. The brass bed she remembered; it was her sister’s. The trunk, half packed, and the green dress hung out ready for nine o’clock, she can only have worked out, from the wrong side of a wall. She has them exactly.' },
    { if: 'seen:rosalind', say: 'Eleven photographs, each the size of a playing card, dated on the back in a small upright hand: Thurs. 6 Nov., 6:10 to 6:25 p.m., J.O. You have been in every one of these rooms now.' },
    { if: 'ch=0', do: 'set:counted_prints', say: 'Eleven photographs, each the size of a playing card, one to a room: workshop, passage, landing, Blue Room, hall, dining room, study, garden room, kitchen, cellar. And one more: a bedroom with a brass bed, a green dress, a trunk. You came up through this house twenty minutes ago and saw no such room.\nOn the back of each, in a small upright hand: Thurs. 6 Nov., 6:10 to 6:25 p.m., J.O.' },
    { do: 'set:counted_prints', say: 'Eleven photographs of the little rooms, each the size of a playing card, taken on Thursday between ten past six and twenty-five past. Workshop, passage, landing, Blue Room, hall, dining room, study, garden room, kitchen, cellar; and a bedroom with a brass bed that you haven’t found.\nHold one up in the room it belongs to and they ought to agree.' }
  ];
  // … and the one line of it that belongs to a room.
  function printsIn(room) { return PRINTS.filter(function (r) { return r.if && r.if.split(' ')[0] === 'in:' + room; }); }

  S.items = {
    summons: {
      name: 'Cornelia’s letter', article: 'your', proper: true, nouns: 'letter, cornelias letter, her letter, summons, invitation', art: 'nut_letter',
      desc: { do: 'clue:c_ask', say: 'It came on Tuesday, on the back of a seed catalog, because she didn’t hold with buying paper:\n“Monday. Come to supper on Thursday if they can spare you: seven, and be on time for once. I have asked somebody here to tell the truth, which is harder alone, and you were always a good listener. There will be mutton. C.T.”\nYou had a case. You sent a wire. It was, you remember thinking, quite a good wire: it only cost thirty-one cents.' },
      keep: { say: 'You keep the letter. You’ve been carrying it since Tuesday; one corner has started to go soft.' }
    },
    finishcard: {
      name: '“Finish it” card', nouns: 'finish it, finish it card, card from the envelope, envelope card', art: 'nut_card',
      desc: [
        { if: 'has:twelfth', say: 'Two words, in ink: “Finish it.” Well. You did.' },
        { say: 'A plain index card. Two words, in ink, and she has underlined neither of them: “Finish it.”' }
      ],
      keep: { say: 'You keep it where you can feel the corner of it.' }
    },
    prints: {
      name: 'photographs', article: 'the', nouns: 'photographs, photos, photograph, prints, pictures, eleven photographs, snapshots', art: 'nut_prints',
      desc: PRINTS,
      verbs: { use: PRINTS, open: PRINTS, turn: { say: 'On the back of each: Thurs. 6 Nov., 6:10 to 6:25 p.m., J.O. A photograph without a clock in it is an opinion, she used to say. So he has put a clock on every one.' } },
      keep: { say: 'You would sooner put down your hat.' }
    },
    yourfigure: {
      name: 'small detective', nouns: 'small detective, detective, my figure, your figure, figure of me, little detective, me, myself', art: 'nut_you',
      desc: [
        { if: 'ch>=5', say: 'You, two and three-quarter inches high, with your 1941 coat and your notebook. There’s a hollow in the box your shape, and a house with a door in it.' },
        { if: 'has:loupe', say: 'You, two and three-quarter inches high. Through the loupe you can see she has given you a watch, and that the watch is eleven minutes slow.' },
        { say: 'You, two and three-quarter inches high, in basswood and paint. She has given you the coat you had in 1941, with the second button missing, and a notebook, open. The face is hardly anything, four or five touches of a brush. It’s listening.' }
      ],
      keep: { say: 'You button yourself into your own breast pocket.' }
    },
    loupe: {
      name: 'loupe', nouns: 'loupe, magnifying glass, lens, glass, jewelers loupe, magnifier', art: 'nut_loupe',
      desc: 'A jeweler’s loupe in a brass mount, worn to the shape of somebody else’s eye. With it on, a thing the size of a stamp becomes a thing the size of a page. Without it you have been guessing.',
      keep: { say: 'You wouldn’t get far in this house without it.' }
    },
    tinypick: {
      name: 'very small pick', nouns: 'pick, tiny pick, small pick, very small pick, lockpick, needle, hook', art: 'nut_pick',
      desc: [
        { if: 'solved:tinylock', say: 'A steel pick no longer than an eyelash, set in a cork. It has done what it came for.' },
        { say: 'A steel pick no longer than an eyelash, set in a cork so you can find it again. On the cork, in pencil: “For the door.” You look around the room. The only door up here is the size of a door.' }
      ],
      keep: { say: 'If you put it down you will never see it again.' }
    },
    instructions: {
      name: 'Cornelia’s instructions', proper: true, nouns: 'instructions, her instructions, cornelias instructions, note, exam, instruction card', art: 'nut_note',
      desc: [
        { if: 'solved:th_nights', say: '“…Four things I will not set, because the house is lying about them…” Four. And then she died, and there were seven.' },
        { say: '“Good. You looked up. Now do mine.\nEvery evening at six I walk the house, and set the model to agree with it: every chair, every lamp. Mr. Okafor has photographed the result. Four things I will not set, because the house is lying about them. Take the photographs around, hold each up to its room, and find the four.\nWhere the house and the model disagree, believe the model. I have been over it with a ruler; nobody has been over the house with anything but a duster.\nC.T.”' }
      ],
      keep: { say: 'It’s the only exam paper you’ve ever wanted to hold on to.' }
    },
    rulebox: {
      name: 'tin of cards', nouns: 'tin, tin of cards, rules, thrales rules, card box, cards, index cards, teaching cards', art: 'nut_tin',
      desc: { say: 'A tin that used to hold cough drops. THRALE’S RULES, says the lid. She hides the cards about the house for the Monday class to find, and tells them there are twelve.' },
      verbs: { read: [{ do: 'run:readrules' }], open: [{ do: 'run:readrules' }] },
      keep: { say: 'They weigh nothing. You keep them.' }
    },
    effects: {
      name: 'effects envelope', nouns: 'effects envelope, envelope, effects, brown envelope, envelope of effects, her things', art: 'nut_effects',
      desc: [
        { if: 'has:tinychair', say: 'THRALE, C. — EFFECTS, in the doctor’s round, legible hand. Her spectacles, mended with fuse wire. A stub of pencil. A thimble. No watch. You have the chair out already.' },
        { do: 'give:tinychair', say: 'THRALE, C. — EFFECTS, in the doctor’s round, legible hand. Her spectacles, mended at the hinge with fuse wire. A stub of pencil, sharpened with a knife. A thimble.\nNo watch: and she’d no more have gone without her watch than without her shoes.\nAnd out of the corner, last, the chair she was holding. You could stand it on a quarter.' }
      ],
      keep: { say: 'It’s evidence. It’s also all of her that’s small enough to carry.' }
    },
    tinychair: {
      name: 'tiny chair', nouns: 'tiny chair, little chair, miniature chair, small chair, chair', art: 'nut_chair',
      desc: [
        { if: 'chair_known', say: 'A ladder-back chair, an inch and a half high, with a crooked leg and a word on its underside. It’s yours. You try to think where you’d put it.' },
        { if: 'solved:glue', say: 'The tiny chair. Three legs as true as a plumb line, and one crooked, set hard: her thumb was still on it. Between ten to seven and twenty-five to eight, and nearer the front of that than the back. There’s something in pencil on the underside. Through the loupe it says SUN, and then a smear.' },
        { if: 'has:loupe', say: 'A ladder-back chair, an inch and a half high, with a rush seat she must have woven out of thread. Three legs are as true as a plumb line. The fourth is crooked, and the glue has set hard around it.\nCornelia Thrale never in her life let a crooked leg set.\nThere is something in pencil on the underside, too: through the loupe, SUN, and then a smear.' },
        { say: 'A ladder-back chair, an inch and a half high, with a rush seat she must have woven out of thread. Three legs are straight. One isn’t. You’d want a glass to see more.' }
      ],
      keep: { say: 'It was in her hand. It can be in yours for a while.' }
    },
    report: {
      name: 'Dr. Grieve’s report', proper: true, nouns: 'report, doctors report, grieves report, medical report, autopsy, medical examiners report', art: 'nut_report',
      desc: { do: 'clue:c_sum', say: '“THRALE, Cornelia, 68. Viewed at 10:40 p.m., Thursday, November 6, in her workshop. Fracture of the skull, left side, consistent with a fall from library steps against the stove fender. Death immediate.\nTemperature of the body 98.1 degrees. Temperature of the room 64 degrees, by the thermometer on the wall.\nTime of death: ten o’clock, or within a few minutes of it. A crash was heard at that hour by the housekeeper.\nL. Grieve, M.D., Medical Examiner.”\nIt’s a clear, decent, one-page report, and it leaves out one thing. You read it twice before you see which. It says nothing whatever about her hands.' },
      keep: { say: 'You keep it flat, between two pages of your notebook.' }
    },
    mintbow: {
      name: 'peppermint paper', nouns: 'peppermint paper, peppermint, mint paper, bow, paper bow, candy wrapper, wrapper, sweet paper', art: 'nut_bow',
      take: { do: 'give:mintbow clue:c_bow', say: 'You pick it up by its middle. A peppermint paper, twisted and folded into a neat little bow, the way some people do without knowing they’re doing it.' },
      desc: [
        { if: 'at:mintbow:garden', do: 'give:mintbow clue:c_bow', say: 'On the tiles by the chair’s left foot: a peppermint paper, twisted and folded into a neat little bow. Some people do that without knowing they’re doing it. You put it in an envelope.' },
        { say: 'A peppermint paper folded into a bow. It took somebody a minute or two, and they had nothing else to do with their hands.' }
      ],
      keep: { say: 'You hold on to it.' }
    },
    photo38: {
      name: 'photograph of 1938', nouns: 'photograph of 1938, old photograph, picture of rosalind, summer photograph, photograph of rosalind, 1938 photograph', art: 'nut_photo',
      desc: [
        { if: 'clue:c_L', say: 'Rosalind Thrale and Lionel Grieve, by a lake, in the last August she had. He has turned his head to look at her just as the shutter went. Nobody would have known him. You wouldn’t have known him.' },
        { say: 'A red-haired woman in a green dress, laughing, by a lake. A man beside her has turned his head at the wrong moment, and is a dark coat, an ear and a blur. His hand is on her shoulder. On the little finger there’s a ring.\nOn the back, in brown ink: “R. and L., the lake, August 1938.”' }
      ],
      keep: { say: 'It has been facing a wall for nine years. You keep it face up.' }
    },
    wirereceipt: {
      name: 'telegraph receipt', nouns: 'telegraph receipt, receipt, telegram receipt, western union receipt, wire receipt, wire', art: 'nut_receipt',
      desc: { do: 'clue:c_wire', say: 'WESTERN UNION, ALDER FALLS DEPOT. Received of Mr. E. Thrale, one message, nine words, to VOSS, BEACON HILL, BOSTON. Filed 7:04 p.m., Nov. 6, 1947. 44¢. The clerk has initialed it: H.T.\nThe depot’s twenty-five minutes’ walk from here. Four past seven, and he was signing for forty-four cents.' },
      keep: { say: 'You keep it. A man who says he went for a walk ought to have something to show for it.' }
    },
    collector: {
      name: 'Boston letter', nouns: 'boston letter, letter from boston, collectors letter, voss letter, collector, voss, offer', art: 'nut_offer',
      desc: { do: 'clue:c_offer', say: '“Beacon Hill, November 1. Dear Mr. Thrale: For the nineteen models complete, with the unfinished Larkspur House, I am prepared to go to thirty thousand dollars, and to say nothing to your aunt until you are ready that I should. I will need to hear by the 7th. Yrs., Abner Voss.”\nThe 7th was Friday.' },
      keep: { say: 'You keep it. Thirty thousand dollars is a good deal of money for things the size of a hatbox.' }
    },
    callbook: {
      name: 'call book page', nouns: 'call book page, page, call slip, toll slip, page from the call book, telephone page', art: 'nut_calls',
      desc: { do: 'clue:c_toll', say: 'Harlan made her write down every call and what it cost, and she has never been able to stop. In Nora’s square hand:\n“Thurs. 6 Nov. Worcester (Cora). 6:52 to 7:21. 29 min. 85¢.\nThurs. 6 Nov. Odd Fellows Hall, the doctor. 10:12. Local.”\nAbove it, every Thursday back to the front of the book, at about ten to seven: Worcester (Cora).' },
      keep: { say: 'You keep the page. Eighty-five cents’ worth of alibi.' }
    },
    powder: {
      name: 'blue powder paper', nouns: 'blue powder paper, powder paper, blue paper, powder, sleeping powder, medicine, dose', art: 'nut_powder',
      desc: [
        { if: 'clue:c_powder', say: 'A folded paper, blue, when all the others are white. “Thurs., at six. L.G.” By Jude’s reckoning, two people’s worth of sleep.' },
        { say: 'A druggist’s paper, folded in three, with a little white dust still in the crease. It’s blue. The ones in the box beside it are white. On this one somebody has written, in a round, legible hand: “Thurs., at six. L.G.”' }
      ],
      keep: { say: 'You fold it up again with the dust inside.' }
    },
    lampglass: {
      name: 'sliver of glass', nouns: 'sliver, sliver of glass, glass, shard, broken glass, lamp glass, curved glass', art: 'nut_glass',
      desc: [
        { if: 'solved:b_blue', do: 'clue:c_sliver', say: 'A curved sliver of thin glass, smoked on the inside. You have seen the place it came out of: it’s a piece of the chimney of the lamp in the Blue Room.' },
        { say: 'A curved sliver of thin glass, as long as your thumbnail, brown with smoke on the inside. It’s off something round. There’s nothing broken up here for it to be off.' }
      ],
      keep: { say: 'You wrap it in a page of notebook.' }
    },
    baluster: {
      name: 'broken baluster', nouns: 'broken baluster, baluster, spindle, broken spindle, old baluster', art: 'nut_baluster',
      desc: { do: 'clue:c_outward', say: 'One of the old balusters off the landing, snapped a hand’s breadth above the foot. The break tells you which way it went, if you hold it the way it stood: the long splinters are all on the side that faced the drop.\nSomething heavy went through it, going out.' },
      keep: { say: 'Ezekiel says you may as well. He was only keeping it because he keeps things.' }
    },
    tracing: {
      name: 'roll of tracing paper', nouns: 'roll of tracing paper, tracing, tracing paper, wallpaper tracing, roll', art: 'nut_tracing',
      desc: [
        { if: 'solved:paper', say: 'The tracing, with her larkspurs in red pencil. It has a fold down it now where you followed the edge of a door.' },
        { say: 'A roll of tracing paper: the pattern of the larkspurs in the upstairs passage, drawn over in red pencil. Along the edge: “Passage, E. wall. They meet everywhere but along one line. Paper is printed by a machine. It doesn’t make mistakes, it only repeats them.”\nYou’d have to lay it on the wall itself.' }
      ],
      verbs: { 'use:eastwall': { do: 'run:lay_tracing' }, use: { do: 'run:lay_tracing' } },
      keep: { say: 'It springs back into a roll whenever you let go. You keep it.' }
    },
    brasskey: {
      name: 'fourteenth key', nouns: 'fourteenth key, brass key, key, big key, rosalinds key', art: 'nut_key',
      desc: [
        { if: 'room_open', say: 'The fourteenth key. It has got its door back.' },
        { say: 'An ordinary brass door key. You found it lying across a bed three inches long, like something that had fallen out of the sky. There’s a tag on it in her hand: “Nora’s ring has fourteen keys. The house has thirteen doors.”' }
      ],
      verbs: { 'use:eastwall': { do: 'run:open_room' }, use: { do: 'run:open_room' } },
      keep: { say: 'It took her a year and a tape measure to find out what it’s for. You’re not going to put it down.' }
    },
    tinynews: {
      name: 'newspaper the size of a stamp', nouns: 'newspaper, tiny newspaper, little newspaper, stamp newspaper, newspaper the size of a stamp, paper', art: 'nut_news',
      desc: [
        { if: 'solved:stamp', say: 'The Alder Falls Sentinel, Saturday, October 15, 1938, folded in four, the size of a postage stamp. A fall at a quarter to eleven, certified by the doctor. And on the same page, two columns over, a flat tire.' },
        { if: 'has:loupe', do: 'puzzle:stamp', say: 'You unfold it on the back of your notebook with the point of a pin, and hold your breath, and bring the loupe down over it.' },
        { say: 'A newspaper the size of a postage stamp, folded in four. It has columns. You’d need a glass.' }
      ],
      verbs: { read: [{ if: 'solved:stamp', say: 'You know it nearly by heart. It isn’t long.' }, { do: 'puzzle:stamp', say: 'You bring the loupe down over it.' }], use: [{ if: 'solved:stamp', say: 'You’ve read it to the margins.' }, { do: 'puzzle:stamp', say: 'You bring the loupe down over it.' }] },
      keep: { say: 'One sneeze and it’s gone. You keep it in the lid of the loupe.' }
    },
    sampler: {
      name: 'sampler', nouns: 'sampler, embroidery, needlework, cross stitch, stitching, linen', art: 'nut_sampler',
      desc: [
        { if: 'solved:sampler', say: 'Rosalind’s sampler, with the middle of it filled in by somebody who can’t sew. A border of larkspurs. R.T. And in the middle, red, a knot with two loops: a lovers’ knot. You have finished it nine years late, which seems to be how you do things.' },
        { do: 'puzzle:sampler', say: 'It comes out of its frame easily. The flowers are done, and the letters are done, and she has left the middle till last, the way you’d leave the best of the plate. She worked from counted rows, and wrote the counts down the side of the linen in pencil. You have the needle. You have the counts.' }
      ],
      verbs: { use: [{ if: 'solved:sampler', say: 'It’s finished.' }, { do: 'puzzle:sampler', say: 'You thread the needle, at the fourth try.' }] },
      keep: { say: 'Nine years in the dark hasn’t faded it at all. You keep it rolled, stitches inward.' }
    },
    rosring: {
      name: 'Rosalind’s ring', proper: true, nouns: 'rosalinds ring, gold ring, ring with a knot, knot ring', art: 'nut_ring',
      desc: { do: 'clue:c_ring', say: 'A plain gold ring, sewn flat into the hem of the sampler where nobody would find it but somebody finishing the work. There’s a knot cut in it, with two loops: the same knot. Inside, in letters you need the loupe for: “L. to R. 1938.”' },
      keep: { say: 'It’s not yours to put down.' }
    },
    rosletter: {
      name: 'unfinished letter', nouns: 'unfinished letter, rosalinds letter, letter to l, dear l', art: 'nut_unfinished',
      desc: { do: 'clue:c_trust', say: 'It was under the blotter, in brown ink:\n“Friday. L. dear, I am going to tell Harlan tonight at dinner, so you needn’t. You are only to come at nine and be shown off. I shall ask him for my money at the same time and get both screams over at once. He has had the keeping of it since Mother died, and whenever I say ‘trust’ he looks at the ceiling. I want it accounted for by Monday, and I don’t mind if it is only sixpence. We can live on”\nThat’s all. She went down to dinner.' },
      keep: { say: 'You keep it with the photograph.' }
    },
    cert38: {
      name: 'certificate of 1938', nouns: 'certificate, certificate of 1938, death certificate, 1938 certificate, old certificate', art: 'nut_cert',
      desc: { do: 'clue:c_cert', say: '“THRALE, Rosalind, 36, spinster. October 14, 1938. Fell on the stairs at Larkspur House. Time of death 10:45 p.m., by the hall clock, stopped by the fall. ACCIDENT.\nL. Grieve, M.D. Countersigned, Sgt. W. Pike.”\nThe doctor’s hand is round and legible, except in one place. In the 10:45, the pen has gone through the paper.' },
      keep: { say: 'You keep it with the other one.' }
    },
    ledgerpage: {
      name: 'ledger page', nouns: 'ledger page, ledger, page from the ledger, accounts, payments', art: 'nut_ledger',
      desc: { do: 'clue:c_lg', say: 'A page from Harlan’s private ledger, in a hand like a row of railings:\n“1938. Oct. 31. L.G. — 200.00.\n1939. Jan. 31. L.G. — 200.00. Apr. 30. L.G. — 200.00…”\nOn it goes, every quarter day, straight through the war, and straight on for two years after Harlan was dead, until somebody has ruled a line under it and written, much smaller: “Stopped. What was this? E.T.”' },
      keep: { say: 'Everett would like it back when you’ve finished. He says so twice.' }
    },
    bellbook: {
      name: 'bell book', nouns: 'bell book, bellringers book, ringing book, chapel book', art: 'nut_bell',
      desc: { do: 'clue:c_bell', say: 'A penny notebook on a loop of string. Every bell he’s rung at the chapel since 1919, in carpenter’s pencil:\n“Thurs. 6 Nov. Evening prayer. 7 sharp. 40 strokes. E.M. Rev. Sayles present. Rope wants splicing.”\nForty strokes take about six minutes. You’ve tried to ring a bell and be somewhere else. It can’t be done.' },
      keep: { say: 'He’d like it back by Wednesday. There’s a wedding.' }
    },
    busticket: {
      name: 'bus ticket', nouns: 'bus ticket, ticket, bus, stub', art: 'nut_ticket',
      desc: { do: 'clue:c_bus', say: 'A bus ticket, Alder Falls to the State College, punched for the 6:40 on Thursday the 6th. On the back, because he is that sort of person, he has noted the times he sat down in class (6:58), put up his hand (7:12), and was told it was a good question (7:13).' },
      keep: { say: 'He gave it to you folded in a clean sheet of paper. You keep it in the paper.' }
    },
    program: {
      name: 'supper program', nouns: 'supper program, program, benevolent supper program, supper card', art: 'nut_program',
      desc: { do: 'clue:c_flat', say: '“POLICEMEN’S BENEVOLENT ASSOCIATION, ALDER FALLS. Annual Supper, Odd Fellows Hall, Thursday, November 6. Evening dress or uniform.\n7:30. Grace: Dr. L. Grieve. [Crossed out in pencil: W. Pike.]\n7:35. Supper.\n8:15. Address: ‘The Hour of Death: How We Know.’ Dr. L. Grieve.\n9:15. Raffle (a ham).\n10:00. Coffee.”\nPike has penciled beside the grace: “Lionel late, flat tire. Did it myself. Did the one about lobsters.”' },
      keep: { say: 'You keep it. It’s the only evidence in the case with gravy on it.' }
    },
    filmcan: {
      name: 'can marked FOGGED', nouns: 'can, film can, fogged can, can marked fogged, fogged, tin can, film', art: 'nut_can',
      desc: [
        { if: 'solved:develop', say: 'An empty film can marked FOGGED. It wasn’t.' },
        { say: 'A flat tin can sealed with black tape. FOGGED, says the label, in capitals not quite as straight as his others. One roll, undeveloped. It’ll want the trays in the darkroom.' }
      ],
      verbs: { open: [{ if: 'solved:develop', say: 'It’s empty.' }, { if: 'in:darkroom', do: 'run:trays' }, { say: 'Not in the light! You’d fog it, and then the label would be true. Take it to the darkroom.' }], 'use:trays': { do: 'run:trays' }, use: { do: 'run:trays' } },
      keep: { say: 'You hold it in both hands, like an egg.' }
    },
    strip: {
      name: 'strip of film', nouns: 'strip of film, strip, film strip, developed film, reel, negatives', art: 'nut_strip',
      desc: [
        { if: 'solved:reel', say: 'One picture every five minutes. You don’t need to run it again. You run it again. At five past seven there’s a hand in the looking-glass.' },
        { if: 'in:darkroom', do: 'puzzle:reel', say: 'You thread it into the little viewer, and take hold of the crank.' },
        { say: 'Six feet of film, dry now: one picture every five minutes, from half past six on Thursday evening. Held up to a lamp, each frame is the size of a fingernail. The viewer’s in the darkroom.' }
      ],
      verbs: { use: [{ if: 'in:darkroom !solved:reel', do: 'puzzle:reel', say: 'You thread it into the little viewer.' }, { if: 'solved:reel', say: 'You’ve seen what’s on it.' }, { say: 'You need the viewer in the darkroom.' }] },
      keep: { say: 'You have never held on to anything so carefully in your life.' }
    },
    wednesday: {
      name: 'Wednesday’s photograph', proper: true, nouns: 'wednesdays photograph, wednesday photograph, photograph of the box, box photograph, wednesday', art: 'nut_wednesday',
      desc: { do: 'clue:c_wednesday', say: 'The first picture on the roll, before she had him set the camera going: the cigar box, open, on Wednesday night, with every hollow full. On the end of the bottom row stands a man in a dark coat, with gray at his temples and a black bag in his right hand. She has even got the ears.\nAnd on the lid, in pencil, a tick beside each name, and the date. The last tick is his.' },
      keep: { say: 'You keep it. Somebody told you there was no such person.' }
    },
    burntcard: {
      name: 'burned card', nouns: 'burned card, scrap, ash, charred card, card from the stove', art: 'nut_burnt',
      desc: { do: 'clue:c_burnt', say: 'The corner of an index card, brown at the edge. It fell through the grate and into the ash pan, and went out. In her hand: “…at seven on Thursday, and bring 1938 with y…”' },
      keep: { say: 'It’s mostly ash. You keep it between two panes of nothing at all: the loupe’s lid and your breath.' }
    },
    drfigure: {
      name: 'small doctor', nouns: 'small doctor, doctors figure, little doctor, figure of the doctor, figure of grieve', art: 'nut_doctor',
      desc: { say: 'A man in a dark coat, three inches high, with a bag that would fit on your thumbnail. She has painted him tired. She has painted the ring, too, on the little finger, turned in: you need the loupe to see it. She always did put in what she saw.' },
      keep: { say: 'He left it on the edge of the table. It isn’t finished with yet.' }
    },
    twelfth: {
      name: 'twelfth card', nouns: 'twelfth card, last card, card twelve, on being late', art: 'nut_twelfth',
      desc: { say: 'It’s the size of a grain of rice, and folded. Through the loupe:\n“12. ON BEING LATE. You will be sorry you were not here. Be sorry until about Christmas, and then stop; it isn’t useful after that. I would have sent you down to the kitchen in any case. I only wanted somebody to know.\nYou were always late. You were always thorough. If I have to choose I know which I would sooner have looking for me. C.T.”' },
      keep: { say: 'You couldn’t put it down if you tried. You’d never find it.' }
    }
  };

  // ================================================================ FEATURES
  // Cornelia’s teaching cards: one in most rooms. Read, they go into the tin; she tells every class there are twelve.
  var CARDS = [];
  function card(id, room, name, label, title, text, more) {
    CARDS.push({ id: id, title: title, text: text });
    return {
      room: room, name: name, nouns: 'card, index card, teaching card, ' + name, if: 'ch>=1 !k_' + id, chipLabel: label, chipCmd: 'examine ' + name,
      desc: [{ say: 'One of her cards, tucked where you’d only find it by looking:\n“' + title + ' ' + text + '”', do: function (ctx) {
        var first = !ctx.cond('has:rulebox');
        ctx.act('set:k_' + id + ' count:cards' + (more ? ' ' + more : '') + (first ? ' give:rulebox' : '') + ' sfx:paper');
        var n = ctx.S.counts.cards;
        if (first) ctx.say('Beside it is a flat tin that used to hold cough drops, with THRALE’S RULES on the lid. She used to hide these around the house for the Monday class, and tell them there were twelve. You put the card in the tin, and the tin in your pocket.');
        else if (n === 11) ctx.say('That makes eleven. You go on looking for a while, out of habit. (Nobody has ever found the twelfth. She told every class there was one.)');
        else ctx.say('You put it in the tin with the ' + (n === 2 ? 'other' : 'others') + '.');
      } }]
    };
  }
  var CLOCK = [
    { if: 'ch>=5', say: 'Going. It loses about a minute a week, Nora says, and she’ll thank people to let it.' },
    { if: 'clue:c_hands', say: 'A quarter to eleven, by order of Harlan Thrale. You could push the hands back to where they belong with one finger. You leave them. That’s for somebody else to do.' },
    { if: 'solved:b_hall', say: 'The hands say a quarter to eleven. Cornelia’s say twenty to nine. One of these clocks was in the room at the time and the other one was made by somebody who thought about it.' },
    { if: 'ch=0', say: 'A tall clock, stopped.' },
    { do: 'puzzle:b_hall', say: 'A tall clock with a crack down the side of its case, mended with a brass strap. It says a quarter to eleven, and has done for nine years. You get out the photographs, and find the one with a clock in it the length of your finger.' }
  ];
  var RAIL = [
    { if: 'solved:th_1938', say: 'The rail. Ezekiel mended it so well that it was nine years before anybody noticed. He says that’s the worst thing he can say about it.' },
    { if: 'solved:b_landing', say: 'Turned balusters, a dozen to the yard, waxed like a church. When you know to look, three of them are a shade lighter than the rest. The pattern’s perfect. It’s the wood that’s younger.' },
    { do: 'puzzle:b_landing', say: 'A mahogany rail, waist high, with turned balusters, and not a spindle out of place. You put your hip against it: solid as a pew. You find the photograph of the little landing, and hold it up.' }
  ];
  var EASTWALL = [
    { if: 'room_open', say: 'The door stands open in the larkspurs, with a fringe of torn paper all around it like a stamp.' },
    { if: 'solved:paper has:brasskey', do: 'run:open_room' },
    { if: 'solved:paper', say: 'A door, under larkspurs. There’s a keyhole behind one flower. You want the key that Nora’s ring has got no door for.' },
    { if: 'ch>=2 has:tracing', do: 'puzzle:paper', say: 'You unroll the tracing and hold it against the wall by its corners. Red pencil larkspurs over blue printed ones. She said they meet everywhere but along one line.' },
    { if: 'ch>=2', say: 'There’s a door in this wall somewhere. You run your palm along forty larkspurs and feel nothing but paper. She’ll have been over it before you. There was a roll of paper, up in the workshop, with a card tied on it.' },
    { if: 'solved:b_passage', say: 'Larkspurs. In the model there’s a door here, with a lock the size of a lentil. In the house there are flowers, and flowers, and flowers. You knock. It sounds like a wall that’s been asked not to say.' },
    { do: 'puzzle:b_passage', say: 'Forty feet of larkspurs, and not a picture, not a hook, not a door. You find the photograph of the little passage, and hold it up beside the big one.' }
  ];
  var GLASS = [
    { if: 'ch>=4 has:photo38', say: 'It’s a looking-glass, off its nail. There you are in it. You look like somebody who slept in that coat, if you’d slept.' },
    { if: 'has:photo38', say: 'It’s a looking-glass, off its nail. There you are in it, holding a lamp, three days late.' },
    { if: 'solved:b_dining', do: 'give:photo38 sfx:reveal', say: 'You take the looking-glass off its nail and turn it around. It isn’t backed with paper, like a mirror. It’s backed with a photograph, face to the wall: they’d only had to turn the frame over and put glass on the other side.\nYou slide it out.' },
    { do: 'puzzle:b_dining', say: 'A looking-glass in a good gilt frame, over the mantel. You see yourself, and behind you the place laid at the end of the table. You find the photograph of the little dining room, and hold it up.' }
  ];
  var WICKER = [
    { if: 'solved:reel', say: 'A wicker chair, turned around so that a man could keep an eye on a woman, through two panes of glass, until she picked up the telephone. You find you don’t want to touch it.' },
    { if: 'solved:b_garden', say: 'You sit down in it, as it stands. You can’t see the garden. You can see, through the inner door and across a yard of passage, the kitchen telephone, and Nora’s back. Somebody sat here and waited for something; and it wasn’t for spring.' },
    { do: 'puzzle:b_garden', say: 'A wicker armchair with its back to the garden. You find the photograph of the little garden room, and hold it up.' }
  ];
  var BLUELAMP = [
    { if: 'ch>=4', say: 'The oil lamp, on the left of the bed, where it lives. It still has a chip out of the rim of its chimney. She says that she’s keeping it.' },
    { if: 'clue:c_sliver', say: 'The lamp has a chip out of the rim of its chimney. The piece is in your pocket, wrapped in a page of your notes. It came from under the table upstairs.' },
    { if: 'solved:b_blue', say: 'An oil lamp, on the right side of the bed. There’s a chip out of the rim of the chimney, as long as a thumbnail, and it’s new: the edge is clean and the rest of the glass is brown.' },
    { do: 'puzzle:b_blue', say: 'A heavy brass oil lamp with a glass chimney, on the little table to the right of the bed. You find the photograph of the little Blue Room, and hold it up.' }
  ];
  var STOVE = [
    { if: 'ch>=5', say: 'A little fire, for a little room. Ezekiel laid it, and shut the damper down to the notch.' },
    { if: 'has:burntcard', say: 'Cold iron. You’ve been through the ash with a pencil. There isn’t any more of it.' },
    { if: 'ch>=3', do: 'give:burntcard sfx:paper', say: 'You pull out the ash pan and go through it with a pencil. It’s nearly all coal. It isn’t all coal.' },
    { if: 'solved:b_stove', say: 'A small iron stove for a small room, dead cold. The damper is wide open, and the scuttle beside it has been emptied to the last crumb. In the model the damper is shut down to a notch and the little scuttle is full of real coal, crushed. You could heat a church with what went into this, if it was all put on at once.' },
    { if: 'ch>=1', do: 'puzzle:b_stove', say: 'A small iron stove on lion’s feet, cold, with a fender around it. You find the photograph of the little workshop, and hold it up.' },
    { say: 'You can feel it more than see it: a cold iron shape against the wall.' }
  ];
  var STUDY1 = [
    { if: 'solved:study1', say: 'Study No. 1. The pantry. The boy is on top of the cupboard, with his knees drawn up, and you’d swear he looks relieved.' },
    { do: 'set:saw_study puzzle:study1', say: 'You lift the cloth. You know what it is before it’s off. You’d know it anywhere: Study No. 1. A pantry, the size of a hatbox, with a broken jam jar on its floor. There’s a new card pinned to the front of it, and it’s addressed to you.' }
  ];
  var MODEL = [
    { if: 'ch>=5', say: 'Larkspur House, half an inch to the foot. The lamps are on. There’s a door in the passage and it’s open; there’s a clock in the hall and somebody, this afternoon, with a pin, has set it to the right time. The box of figures is beside it. The front stands open.' },
    { if: 'ch=4 solved:thursday', say: 'Five past seven, and ten o’clock. It’s all there. Nobody in the room is looking at anything else.' },
    { if: 'ch=4', do: 'puzzle:thursday', say: 'You open the front of Larkspur House as wide as it will go, and set the box of figures where everyone can see it. Somebody at the back stands on something.\nLast Thursday, then. Twice.' },
    { if: 'scare_on !scare_lit', say: 'Dark. You didn’t know how much you’d come to rely on it.' },
    { if: 'scare_on !scare_done', say: 'Every lamp is on again. Neither of you is looking at it.' },
    { if: 'ch=3', say: 'The model, with every lamp on, at ten past six last Thursday, for as long as anybody cares to look. She never got to set it for seven.' },
    { if: 'ch=2 solved:d1938', say: 'You have left them as they were at twenty to nine, nine years ago. You ought to put them away. You find you’re waiting until somebody has said it aloud.' },
    { if: 'ch=2 clue:c_heard clue:c_stayed clue:c_outward clue:c_news', do: 'puzzle:d1938', say: 'You have them all now: where each of them was, and what each of them heard. You take the figures out of the box and unhook the rail on the little landing, where she has made it to unhook.\nFriday, the fourteenth of October, 1938. Twenty to nine.' },
    { if: 'ch=2', say: 'The model. The front stands open; the lamps are on. In the little passage there’s a door, with a lock the size of a lentil. She has given you everything here but the people, and the people have to tell you themselves.' },
    { if: 'ch=1 !clue:c_candles', do: 'clue:c_candles', say: 'You go along it room by room, with your face so close that your breath moves the curtains. The tall clock is the length of your finger, and the coal in the scuttle is coal. You could draw a chair up to any of these tables.\nOne thing’s wrong. In the little dining room there are two wax candles in sticks, no thicker than broom straws. They aren’t standing up. They’ve both bowed right over, quite gently, the same way. It hasn’t been candle-melting weather since August.' },
    { if: 'ch>=1', say: 'The model. The front stands open; the lamps are on. Hall, landing, passage, Blue Room; dining room, garden room, study, kitchen, cellar; and at the top, in the tower, a workshop with a model in it. You could look into any of them.' },
    { do: 'clue:c_little', say: 'You bend down until your eyes are level with the first floor. It’s this house. It’s this house to the coats in the hall. There’s a fire laid in the study and a pie in the kitchen; the spoons have been counted; somebody has hemmed the curtains halfway.\nThe rooms are all empty but one. At the top, in the tower, there’s a workshop the size of a shoebox, and on its floor, on her side, lies a little woman with white hair.\nCornelia Thrale can’t have put her there. You try to think who would.' }
  ];
  var TRAYS = [
    { if: 'solved:develop', say: 'Three trays, rinsed and stacked.' },
    { if: 'has:filmcan', do: 'run:trays' },
    { say: 'Three trays in a row, and a card in his small upright hand over each. You don’t have anything to put in them.' }
  ];
  var VIEWER = [
    { if: 'solved:reel', say: 'A little viewer with a crank and a ground-glass screen the size of a playing card. You’ve seen what it had to show you.' },
    { if: 'has:strip', do: 'puzzle:reel', say: 'You thread the strip into the little viewer, and take hold of the crank.' },
    { say: 'A little viewer with a crank and a ground-glass screen the size of a playing card, for looking at a strip of film one picture at a time. There’s nothing in it.' }
  ];
  var GLUEBENCH = [
    { if: 'solved:glue', say: 'Two scraps of basswood, stuck together a little crooked. You try to straighten them. They’ve made up their minds.' },
    { if: 'ch>=3', do: 'run:gluetest' },
    { say: 'An iron glue pot in its jacket of water, the brother of the one upstairs, and a brush worn down to a thumb of bristle.' }
  ];
  var SAMPLERFRAME = [
    { if: 'held:sampler', say: 'An empty frame with a border of clean linen where the dust didn’t reach.' },
    { do: 'give:sampler sfx:pickup', say: 'You lift the sampler down. A border of larkspurs, and R.T.; and in the middle an empty square with the needle still parked in it, as if somebody had called up the stairs that dinner was on.' }
  ];

  S.features = {
    // ------------------------------------------------ workshop
    ph_workshop: { room: 'workshop', name: 'photograph of the workshop', if: 'ch>=1 !solved:b_stove', nouns: 'photograph of the workshop, print of the workshop, photograph of the little workshop', chipLabel: 'Hold up the photograph', chipCmd: 'use photographs', desc: printsIn('workshop') },
    envelope: { room: 'workshop', name: 'envelope', if: '!env_open', nouns: 'envelope, letter on the model, note on the model', chipLabel: 'Open the envelope', chipCmd: 'open envelope',
      desc: { do: 'run:openenv' }, verbs: { open: { do: 'run:openenv' }, take: { do: 'run:openenv' }, read: { do: 'run:openenv' }, use: { do: 'run:openenv' } } },
    model: { room: 'workshop', name: 'model', nouns: 'model, model house, dollhouse, dolls house, little house, small house, larkspur house, miniature, miniature house', chipLabel: 'Look into the model', chipCmd: 'examine model',
      desc: MODEL, verbs: { open: MODEL, use: MODEL, search: MODEL } },
    figurebox: { room: 'workshop', name: 'box of figures', nouns: 'box of figures, cigar box, figures, box, little people, dolls, figure box, hollow, empty hollow', chipLabel: 'Open the box of figures', chipCmd: 'open box of figures',
      desc: { do: 'run:figurebox' }, verbs: { open: { do: 'run:figurebox' }, use: { do: 'run:figurebox' } } },
    study: { room: 'workshop', name: 'Study No. 1', proper: true, if: '!solved:study1', nouns: 'study no 1, study number one, cloth, hatbox, pantry, thing under the cloth, small model', chipLabel: 'Lift the cloth', chipCmd: 'examine cloth',
      desc: STUDY1, verbs: { open: STUDY1, use: STUDY1, lift: STUDY1, take: STUDY1 } },
    study_done: { room: 'workshop', name: 'pantry model', chip: false, if: 'solved:study1', nouns: 'pantry model, pantry, study no 1, hatbox, cloth', desc: STUDY1 },
    woodlabel: { room: 'workshop', name: 'label on the base', if: 'ch>=1', nouns: 'label, label on the base, brass plate, plate, base, legend', chipLabel: 'Read the label on the base', chipCmd: 'read label on the base',
      desc: { do: 'clue:c_woods', say: 'A little brass plate, screwed to the front edge of the table:\n“LARKSPUR HOUSE, NOV. 1947. HALF AN INCH TO THE FOOT.\nBASSWOOD: AS SEEN. CHERRY: AS REASONED.”\nYou look again, with that in mind. Nearly everything in the model is basswood, pale as bread, and painted. But here and there she has used a dark red wood, and left it bare. The hands of the hall clock. The broken rail on the landing. A door in the passage. One picture frame.' } },
    stove: { room: 'workshop', name: 'iron stove', if: 'ch>=1', nouns: 'stove, iron stove, damper, scuttle, coal scuttle, ash pan, ash, ashes, fender', chipLabel: 'Look at the stove', chipCmd: 'examine iron stove', desc: STOVE, verbs: { open: STOVE, search: STOVE, use: STOVE } },
    thermo: { room: 'workshop', name: 'thermometer', if: 'ch>=1', nouns: 'thermometer, wall thermometer, marker, steel marker, mercury', desc: [
      { if: 'ch>=5', say: 'Sixty-one degrees, and going up in a civilized manner. Somebody has set the marker.' },
      { do: 'clue:c_marker', say: 'A thermometer shaped like a U, the kind they have in greenhouses. The mercury stands at fifty-eight. But there’s a little steel marker riding in the tube above it: the mercury pushes it up, and when the mercury goes down again the marker stays where it was, to show you the hottest it has been, until somebody comes by with a magnet and sets it back.\nThere’s a magnet on a string, and a chart. Every evening at six, in her hand, back to 1931: “Set.” There’s one gap, eleven days long, in October of 1938, when she must have been away. The last entry is Thursday.\nThe marker is at a hundred and three.' }] },
    gluepot: { room: 'workshop', name: 'glue pot', if: 'ch>=1', nouns: 'glue pot, glue, burner, spirit burner, pot, brush, hide glue', desc: [
      { if: 'solved:glue', say: 'The glue pot. Lit at half past six, dry at a quarter past seven. It was the only witness in the room who’d noticed the time.' },
      { do: 'clue:c_pot', say: 'An iron pot in a jacket of water, over a spirit burner. The burner has burned itself dry: the wick is a black crumb. The glue has set in the pot like rubber, with the brush standing up in it.\nShe washed her brushes. You remember her washing her brushes while the building was on fire in ’41, and it was only a small fire, but still.' }] },
    steps: { room: 'workshop', name: 'library steps', if: 'ch>=1', nouns: 'library steps, steps, ladder, stepladder, casters', desc: { do: 'clue:c_steps', say: 'Oak library steps, four treads and a handrail, lying on their side a yard from where they’d have stood. Each foot has a caster on a spring. You set them up and roll them with one finger: they glide. You put your weight on the bottom tread, and the springs go down, and the feet grip the boards like a cat. You throw your shoulder at them. Nothing.\nWith nobody on them they’ll go anywhere. With somebody on them, they’ll go nowhere at all, unless they’re picked up by one side.' } },
    chalk: { room: 'workshop', name: 'chalk outline', chip: false, if: 'ch>=1', nouns: 'chalk, chalk outline, outline, chalk line', desc: [
      { if: 'ch>=4', say: 'Somebody has put a rug over it.' },
      { say: 'Whoever drew it had drawn around grown men before, and had to keep coming in. She was about the size of a twelve-year-old. One arm is out ahead of her, toward the model. They’ve gone carefully around the fingers.' }] },
    camera: { room: 'workshop', name: 'camera', if: 'ch>=1', nouns: 'camera, movie camera, tripod, camera on legs, motion picture camera', desc: [
      { if: 'has:filmcan|has:strip', say: 'The camera on its three legs, with its little door hanging open. It gave its evidence. It’s off duty.' },
      { do: 'set:saw_camera', say: 'A movie camera on three legs, with a clockwork motor bolted to its side. ONE FRAME EVERY 5 MIN., says a strip of tape. ONE WINDING, ONE HOUR. It’s pointing straight at the front of the model, and it has run down. You open the little door in its side. There’s no film in it.' }] },
    watch: { room: 'workshop', name: 'pocket watch', if: 'ch>=1', nouns: 'watch, pocket watch, silver watch, cornelias watch, her watch, easel', desc: [
      { if: 'ch>=5', say: 'Her watch, wound. You’ve set it right. After a while you set it eleven minutes slow.' },
      { do: 'clue:c_watch', say: 'A silver pocket watch, propped open on a tiny easel at the foot of the model’s front steps. So that’s where it got to. It has run down. The face isn’t turned toward the bench, where she could have seen it from her work. It’s turned the other way, square into the eye of the camera.\nThat’s a funny place to put a watch, if there’s no film.' }] },
    pinboard: { room: 'workshop', name: 'pinboard', if: 'ch>=1', nouns: 'pinboard, board, telegram, wire, cork board, notes, notices', desc: { do: 'set:saw_wire', say: 'A cork board over the bench. “THURS. 7: company. Mutton.” “MON. 9: class. The Larkspur House, if it’s finished. If they are.” A seedsman’s bill. A child’s drawing of a cat, marked in pencil: “Good. Now count its legs.”\nAnd in the middle, under four pins, though one would have done, a telegram:\n“SUNDAY BEST I CAN DO STOP SORRY”\nUnder it, in ink: “Then it will have to keep.”' } },
    plans: { room: 'workshop', name: 'plan drawer', if: 'ch>=1', nouns: 'plan drawer, plans, drawer, drawings, floor plans, blueprints, house plans', chipLabel: 'Open the plan drawer', chipCmd: 'open plan drawer', desc: { do: 'run:plans' }, verbs: { open: { do: 'run:plans' }, search: { do: 'run:plans' }, read: { do: 'run:plans' } } },
    undertable: { room: 'workshop', name: 'space under the table', if: 'ch>=1 !held:lampglass', nouns: 'space under the table, under the table, under table, floor under the table, table leg, table', chipLabel: 'Look under the table', chipCmd: 'examine space under the table',
      desc: { do: 'run:undertable' }, verbs: { search: { do: 'run:undertable' } } },
    secondchair: { room: 'workshop', name: 'second chair', chip: false, if: 'ch>=1', nouns: 'second chair, red chair, velvet chair, armchair, dining chair, chair, chairs, cushion', desc: [
      { if: 'ch>=5', say: 'The second chair. You sit down in it. It’s a good height.' },
      { if: 'ch=4', say: 'Dr. Grieve is sitting in it, with his hands folded.' },
      { say: 'There’s her own stool, worn to a dish; and there’s the fourteenth chair from the dining room. Somebody of sixty-eight has carried it up two flights and a ladder, given it arms, and buttoned it all over in red velvet. It’s set close to the stove, for company.' }] },
    jars: { room: 'workshop', name: 'shelves of jars', chip: false, nouns: 'shelves, jars, shelf, shelves of jars, drawers, little drawers, labels', desc: 'A hundred and some jars, each with its label: DOORKNOBS, BRASS. DOORKNOBS, CHINA. LEAVES, OAK, FALLEN. LEAVES, OAK, STILL THINKING ABOUT IT. TEASPOONS. EGGS (BLOWN). BLOOD (NAIL VARNISH). BUTTONS, SHIRT, which you tip{fx:buttons}, because nobody could not. One says only VARIOUS, and you can feel how much it cost her.' },
    window: { room: 'workshop', name: 'workshop window', chip: false, nouns: 'window, workshop window, arched window, panes, window catch', desc: [
      { if: 'ch>=4', say: 'Snow light, and the roofs of Alder Falls, each with a line of white along it as if it had been underscored.' },
      { do: 'set:saw_window', say: 'One big arched window, all small panes, shut. The catch is stiff with old paint, and the paint has been cracked, lately, by somebody who wanted it open in a hurry. Cornelia never opened it. A draft is the end of a glue joint.' }] },
    rug: { room: 'workshop', name: 'rug', chip: false, if: 'ch>=4', nouns: 'rug, mat, carpet', desc: 'A rag rug from the kitchen. Nora put it there before the class came up. It covers the place exactly, which means that she measured.' },
    lightswitch: { room: 'workshop', name: 'switch', if: 'scare_on !scare_lit', nouns: 'switch, light switch, lights, lamps, transformer', chipLabel: 'Turn the lights back on', chipCmd: 'use switch', desc: { do: 'run:lightson' }, verbs: { use: { do: 'run:lightson' }, turn: { do: 'run:lightson' }, light: { do: 'run:lightson' }, push: { do: 'run:lightson' }, pull: { do: 'run:lightson' } } },
    classroom: { room: 'workshop', name: 'Monday class', if: 'ch=4', nouns: 'class, troopers, monday class, students, policemen, state troopers, men', chipLabel: 'Look at the class', chipCmd: 'examine monday class', desc: 'Eleven of them. One has brought an apple, and can’t find where to put it. A big one with a sunburned neck is looking at the little hall and has forgotten to shut his mouth. A thin one, right at the front, has already written down the date and underlined it, and is looking at you as if you were going to be on the examination.\nYou were the thin one. You remember it exactly.' },
    matchbox: { room: 'workshop', name: 'smallest model', if: 'ch>=5 !has:twelfth', nouns: 'smallest model, matchbox, model of the model, model in the model, little little house', chipLabel: 'Open the smallest model', chipCmd: 'open smallest model', desc: { do: 'run:matchbox' }, verbs: { open: { do: 'run:matchbox' }, search: { do: 'run:matchbox' }, use: { do: 'run:matchbox' } } },
    card_warm: card('warm', 'workshop', 'card tucked under the thermometer', 'Read the card by the thermometer', '2. ON A HAND.', 'Take it. Warm and loose: under three hours. Warm and stiff: three to eight. Cold and stiff: eight to a day and a half. Cold and loose: you are very late.', 'clue:c_table'),
    card_glue: card('glue', 'workshop', 'card propped on the glue shelf', 'Read the card on the glue shelf', '3. ON GLUE.', 'Twenty minutes over the flame before it’s fit to use. It takes hold in two minutes. It will forgive you for twenty. After that, whatever is crooked stays crooked. I have known marriages like it.', 'set:read_glue'),
    tinydoor: { room: 'workshop', name: 'tiny locked door', if: 'ch=2 !solved:tinylock', nouns: 'tiny locked door, tiny door, tiny lock, lock, little lock, lentil', chipLabel: 'Pick the tiny lock', chipCmd: 'examine tiny locked door', desc: { do: 'puzzle:tinylock', say: 'In the little passage, among painted larkspurs, there’s a door in cherry wood with a brass lock the size of a lentil. It’s a real lock. She would have thought any other kind was rude. You screw in the loupe, and take the pick out of its cork.' }, verbs: { open: { do: 'puzzle:tinylock', say: 'You screw in the loupe, and take the pick out of its cork.' }, use: { do: 'puzzle:tinylock', say: 'You screw in the loupe, and take the pick out of its cork.' }, unlock: { do: 'puzzle:tinylock', say: 'You screw in the loupe, and take the pick out of its cork.' } } },
    // the little rooms
    m_hall: { room: 'workshop', name: 'little hall', chip: false, nouns: 'little hall, tiny hall, model hall, hall in the model', desc: [{ if: 'ch>=5', say: 'The little hall. Black tile, white tile, coats on pegs. Somebody has set the little clock, with a pin, and it’s right. If you put your ear to it you’d swear it was going.' }, { if: 'ch>=1', say: 'The little hall. Black tile, white tile, coats on pegs. The clock is the length of your finger. It says twenty to nine, and its hands are cherry.' }, { say: 'A hall, with coats in it. The clock is the length of your finger.' }] },
    m_landing: { room: 'workshop', name: 'little landing', chip: false, nouns: 'little landing, tiny landing, model landing', desc: [{ if: 'ch>=1', say: 'The little landing. There’s a gap in the rail, with the broken ends all pointing out over the drop. The broken pieces are cherry.' }, { say: 'A landing, and a flight of stairs. The rail is broken. You wonder who dropped it.' }] },
    m_passage: { room: 'workshop', name: 'little passage', chip: false, nouns: 'little passage, tiny passage, model passage, little door', desc: [
      { if: 'solved:tinylock', say: 'The little passage. The little door stands open on a brass bed four inches long.' },
      { if: 'ch>=2 has:tinypick', do: 'puzzle:tinylock', say: 'The little passage. In the east wall, among painted larkspurs, there’s a door in cherry wood with a brass lock the size of a lentil. It’s a real lock. She would have thought any other kind was rude. You screw in the loupe, and take the pick out of its cork.' },
      { if: 'solved:b_passage', say: 'The little passage, painted with larkspurs, every one. In the east wall there’s a door in cherry wood, shut, with a lock the size of a lentil. You try it with a fingernail. Locked. Of course it is.' },
      { if: 'ch>=1', say: 'The little passage, painted with larkspurs, every one. In the east wall there’s a door, in cherry wood, shut.' }, { say: 'A passage painted with larkspurs, every single one. There are two doors in it.' }] },
    m_blue: { room: 'workshop', name: 'little Blue Room', chip: false, nouns: 'little blue room, tiny blue room, model blue room, little bedroom', desc: [{ if: 'ch>=1', say: 'The little Blue Room. The bed is made, with a lamp to the left of it. On the wall there’s a looking-glass the size of your thumbnail, and it really is a looking-glass: when you move, something moves in it.' }, { say: 'A blue bedroom with a bed, a lamp, and a looking-glass the size of your thumbnail.' }] },
    m_ros: { room: 'workshop', name: 'little shut room', chip: false, nouns: 'little shut room, shut room, little locked room, rosalinds little room, tiny bedroom', desc: [
      { if: 'solved:tinylock', say: 'A brass bed, a trunk, a green dress on a hanger, all in cherry. Where the key was lying there’s a dent in the coverlet.' },
      { if: 'ch>=1', say: 'It’s the one room with its front fixed shut. Through the crack there’s a line of light, so there’s a lamp on in it. The only way in is by the little door in the little passage, and that’s locked.' }, { say: 'One of the rooms has its front fixed shut. There’s a line of light around the edge of it.' }] },
    m_dining: { room: 'workshop', name: 'little dining room', chip: false, nouns: 'little dining room, tiny dining room, model dining room, candles, wax candles, little candles', desc: [
      { if: 'ch>=1', do: 'clue:c_candles', say: 'The little dining room. There’s a hem on the curtains. One place is laid, down at the end. On the far wall hangs a photograph the size of a fingernail paring, in a cherry frame: a woman, a man, some water. On the table are two wax candles as thin as broom straws, and they’ve bowed right over, both of them, the same way.' }, { say: 'A long table with one place laid, and two wax candles that have wilted.' }] },
    m_garden: { room: 'workshop', name: 'little garden room', chip: false, nouns: 'little garden room, tiny garden room, model garden room, tiny wicker chair', desc: [{ if: 'ch>=1', say: 'The little garden room. Dead ferns, in moss, at half an inch to the foot: she did the ferns dead. The wicker chair looks out at the garden, as any sensible chair would. It’s basswood and thread.' }, { say: 'A glass room with a wicker chair in it. She has done the ferns dead.' }] },
    m_study: { room: 'workshop', name: 'little study', chip: false, nouns: 'little study, tiny study, model study', desc: 'The little study. Harlan, to the waist, the size of a stamp. The ledgers have titles. The sofa looks as uncomfortable as a thing three inches long can look.' },
    m_kitchen: { room: 'workshop', name: 'little kitchen', chip: false, nouns: 'little kitchen, tiny kitchen, model kitchen, tiny pie', desc: 'The little kitchen. The pie has steam cut in it. There are forty-eight spoons on the table, and you know without counting that there are forty-eight.' },
    m_cellar: { room: 'workshop', name: 'little cellar', chip: false, nouns: 'little cellar, tiny cellar, model cellar', desc: 'The little cellar. Real coal, crushed. Peaches: you think they may be drops of amber varnish. A cot, with a blanket turned down, and a book.' },
    m_shop: { room: 'workshop', name: 'little workshop', chip: false, nouns: 'little workshop, tiny workshop, model workshop, little old woman, figure on the floor, white haired figure', desc: [
      { if: 'ch>=5', say: 'The little workshop. A stove, a stool, a bench; and on the bench, no bigger than a lump of sugar, a model of the house.' },
      { if: 'clue:c_dream', say: 'The little workshop, at the top of the little tower. The little figure lies on the floor where Philippa put her to bed. You haven’t moved her. On the bench there’s a model of the model, the size of a lump of sugar.' },
      { if: 'ch>=1', say: 'The little workshop, at the top of the little tower. A little stove, with its damper shut to a notch and its scuttle full. Little steps. On the bench there’s a model of the model, the size of a lump of sugar, and in front of it on the floor, on her side, the white-haired figure. Somebody has laid her down carefully. Somebody has straightened her skirt.' },
      { do: 'clue:c_little', say: 'A workshop the size of a shoebox: a bench, a stove, some steps; and on the floor, on her side, a little woman with white hair. Somebody has laid her down carefully. Somebody has straightened her skirt.' }] },
    // ------------------------------------------------ passage
    eastwall: { room: 'passage', name: 'east wall', nouns: 'east wall, wall, wallpaper, larkspurs, paper, flowers, papered door, larkspur paper, door in the wall', chipLabel: 'Look at the east wall', chipCmd: 'examine east wall', desc: EASTWALL, verbs: { open: EASTWALL, use: EASTWALL, knock: EASTWALL, search: EASTWALL, measure: EASTWALL } },
    marks: { room: 'passage', name: 'pencil marks', if: 'ch>=1', nouns: 'pencil marks, marks, pencil, measurements, baseboard, numbers', desc: { do: 'clue:c_feet', say: 'Down on the baseboard, in pencil, where you’d have to kneel to see it, she has written a sum:\n“Outside, 40 ft. Inside, 29 ft. Eleven. Again.” A row of ticks, one for each time she measured it. You count eight. Then: “H. told me he had had the end room taken out, for damp. Nobody takes out a room and leaves the outside on.”\nAnd underneath, very small:\n“Good evening.”' } },
    chest: { room: 'passage', name: 'linen chest', chip: false, nouns: 'linen chest, chest, linen, sheets', desc: 'Sheets, ironed into squares, with a sprig of something dead in every fold. They’re sorted by bed. There’s a pile labeled R.’S ROOM, right at the bottom, and nobody has ever been told why it goes on being washed. There’s a gap under it, between the feet, that you could get an arm into.' },
    card_walls: card('walls', 'passage', 'card tucked behind the lamp bracket', 'Read the card', '5. ON WALLS.', 'Measure inside. Measure outside. Ask the difference its name.'),
    ph_passage: { room: 'passage', name: 'photograph of the passage', if: 'ch>=1 !solved:b_passage', nouns: 'photograph of the passage, print of the passage', chipLabel: 'Hold up the photograph', chipCmd: 'use photographs', desc: printsIn('passage') },
    // ------------------------------------------------ landing
    rail: { room: 'landing', name: 'landing rail', nouns: 'rail, landing rail, railing, banister, balusters, spindles, handrail', chipLabel: 'Look at the rail', chipCmd: 'examine landing rail', desc: RAIL, verbs: { push: RAIL, touch: RAIL, knock: RAIL, use: RAIL, search: RAIL } },
    drop: { room: 'landing', name: 'drop to the hall', nouns: 'drop, drop to the hall, stairwell, over the rail, hall below, well', chipLabel: 'Look over the rail', chipCmd: 'examine drop to the hall', desc: [
      { if: 'solved:b_landing', do: 'set:saw_drop', say: 'Fourteen feet. If you fell on the stairs you’d finish at the bottom of the stairs, off to the left there, by the umbrella stand. To land on the clock you’d have to start from here, and you’d have to be going outward.' },
      { say: 'Fourteen feet, straight down to black and white tile. The top of the tall clock is right below you. There’s an old dent in the crown of it, with polish in it.' }] },
    colorwindow: { room: 'landing', name: 'colored window', chip: false, nouns: 'colored window, window, stained glass, glass', desc: [{ if: 'ch>=4 ch<5', say: 'Thrift, with a beehive. The sun comes through her and puts a yellow hive on the carpet, just where you’d stand to look over.' }, { say: 'By day it’s a figure of Thrift with a beehive. By night it’s lead.' }] },
    card_rail: card('rail', 'landing', 'card tucked under the handrail', 'Read the card', '6. ON FALLING.', 'People who trip go down the stairs. People who are pushed go where the push was going.'),
    ph_landing: { room: 'landing', name: 'photograph of the landing', if: 'ch>=1 !solved:b_landing', nouns: 'photograph of the landing, print of the landing', chipLabel: 'Hold up the photograph', chipCmd: 'use photographs', desc: printsIn('landing') },
    // ------------------------------------------------ Blue Room
    bluelamp: { room: 'blueroom', name: 'bedside lamp', nouns: 'lamp, bedside lamp, oil lamp, brass lamp, chimney, lamp chimney', chipLabel: 'Look at the lamp', chipCmd: 'examine bedside lamp', desc: BLUELAMP, verbs: { use: BLUELAMP, light: [{ if: 'ch>=4', say: 'It’s lit already, and it’s on the left.' }, { say: 'It’s lit already. That’s how you can see it’s on the wrong side.' }], search: BLUELAMP } },
    ribbon: { room: 'blueroom', name: 'pink ribbon', nouns: 'ribbon, pink ribbon, length of ribbon, bedpost', desc: [{ if: 'ch>=4', say: 'There’s nothing tied to the foot of the bed. You can see where the bow used to be: the paint’s whiter.' }, { do: 'clue:c_ribbon', say: 'A yard and a half of pink ribbon. One end is tied to the foot of the bed in a good tight bow. The other end has been tied around something the size of an ankle, and untied: not cut, not broken. Untied, neatly, by somebody who was good with ribbons and didn’t know she was doing it.' }] },
    coalbox: { room: 'blueroom', name: 'coal box', nouns: 'coal box, coalbox, coal, grate, fireplace', desc: { do: 'clue:c_coalbox', say: 'A brass coal box by a grate with a paper fan in it. The fire hasn’t been lit this winter: the fan has a cobweb. Nora fills the box on Thursday mornings all the same. It’s empty. There’s a scatter of coal dust going from it to the door.' } },
    powders: { room: 'blueroom', name: 'box of powders', nouns: 'box of powders, powders, washstand, medicine, box, powder papers, glass', desc: [
      { if: 'held:powder', say: 'A pharmacist’s box of sleeping powders, in white papers. She’s stopped taking them. The box is still full from Thursday on.' },
      { do: 'give:powder', say: 'On the washstand there’s a pharmacist’s box of sleeping powders, each folded in white paper, one a night. In the saucer beside it is an empty one, from Thursday. That one was blue.' }] },
    doormark: { room: 'blueroom', name: 'mark on the door', nouns: 'mark, mark on the door, thumbprint, black mark, smudge, door', chip: false, desc: [{ if: 'clue:c_dream', say: 'A black thumb, on white paint, at the height of a man’s chest. Coal. He’d had a box in his arms and opened the door with one hand.' }, { say: 'There’s a black smudge on the white paint of the door, at about the height of your chest. Coal, by the look of it. A thumb.' }] },
    card_blue: card('blue', 'blueroom', 'card tucked in the frame of the looking-glass', 'Read the card', '8. ON WITNESSES.', 'A witness who is certain has been thinking about it. Get me one who is puzzled.'),
    ph_blue: { room: 'blueroom', name: 'photograph of the Blue Room', if: 'ch>=1 !solved:b_blue', nouns: 'photograph of the blue room, print of the blue room', chipLabel: 'Hold up the photograph', chipCmd: 'use photographs', desc: printsIn('blueroom') },
    // ------------------------------------------------ Rosalind’s room
    samplerframe: { room: 'rosalind', name: 'sampler frame', nouns: 'sampler frame, frame, embroidery frame, needle, stand', chipLabel: 'Take down the sampler', chipCmd: 'examine sampler frame', desc: SAMPLERFRAME, verbs: { take: SAMPLERFRAME, open: SAMPLERFRAME, use: SAMPLERFRAME } },
    trunk: { room: 'rosalind', name: 'trunk', nouns: 'trunk, luggage, clothes, packing, tickets', desc: { do: 'clue:c_packed', say: 'Half packed, and not for a visit. Summer things and winter things. Her good shoes. Her mother’s teaspoons, in a stocking. An orange, or what an orange turns into. And in the lid, two railroad tickets to Montreal for Monday the seventeenth, one each.' } },
    dress: { room: 'rosalind', name: 'green dress', nouns: 'dress, green dress, hanger, wardrobe', desc: 'The green dress from the photograph, sponged and pressed and hung out on the wardrobe door, for coming downstairs in at nine o’clock.' },
    calendar: { room: 'rosalind', name: 'calendar', nouns: 'calendar, dates, friday the 14th', desc: 'A coal merchant’s calendar for 1938, with a leaf for every day. She tore them off at bedtime, and nobody has torn one since. You turn up the corner. On the back of Friday, in pencil, it says “Tell H.!” and on the leaf for Monday the 17th there’s a knot, very small, with two loops.' },
    rosdesk: { room: 'rosalind', name: 'writing table', nouns: 'writing table, desk, table, blotter, writing desk', desc: [
      { if: 'held:rosletter', say: 'A blotter, a pen with a dried nib, and a clean oblong in the dust where the letter was.' },
      { do: 'give:rosletter sfx:paper', say: 'A little writing table, a pen laid down with its nib still wet nine years ago, and a blotter. There’s a sheet of paper under the blotter, put there in a hurry.' }] },
    shutters: { room: 'rosalind', name: 'shutters', chip: false, nouns: 'shutters, window, shuttered window', desc: [{ if: 'ch>=5', say: 'Open. There’s a lawn out there, and a pond, and a hill. She had the best view in the house.' }, { say: 'Nailed, from outside, and painted over. You think of Ezekiel on a ladder, doing it properly.' }] },
    // ------------------------------------------------ hall
    clock: { room: 'hall', name: 'tall clock', nouns: 'clock, tall clock, hall clock, grandfather clock, clock face, hands', chipLabel: 'Look at the clock', chipCmd: 'examine tall clock', desc: CLOCK, verbs: { open: CLOCK, use: CLOCK, wind: [{ if: 'ch>=5', say: 'Nora has the key. Nora is keeping the key.' }, { say: 'The key’s in the case. Mr. Harlan wouldn’t have it touched, says a card on the door of it, in a hand like a row of railings. He has been dead for three years and the card is still there.' }] } },
    strike: { room: 'hall', name: 'striking train', if: 'solved:b_hall ch<5', nouns: 'strike, striking train, chime, bell of the clock, count wheel, lever, clock case', chipLabel: 'Make the clock strike', chipCmd: 'examine striking train', desc: [
      { if: 'clue:c_strike', say: 'You lift the lever again. Ten. You ought to stop doing that. Nora has put her head around the kitchen door.' },
      { do: 'clue:c_strike sfx:bell', say: 'The hands of a clock are only held on by friction: anybody can push them around with a finger. But the strike runs off a wheel of its own, with notches in it, and keeps its own count, and takes no notice whatever of the hands.\nYou open the case, and reach up behind, and lift the little lever.\nIt strikes nine. You feel it in the floor.\nSo the last hour it struck, when it was alive, was eight. It stopped after eight and before nine. It never got anywhere near a quarter to eleven.' }], verbs: { use: { do: 'clue:c_strike sfx:bell', say: 'You lift the lever, and it strikes nine: so the last hour it ever struck of its own accord was eight.' } } },
    coats: { room: 'hall', name: 'row of coats', nouns: 'coats, coat, row of coats, overcoat, everetts coat, pockets, hat stand', chipLabel: 'Go through the coats', chipCmd: 'search row of coats', desc: { do: 'run:coats' }, verbs: { search: { do: 'run:coats' }, open: { do: 'run:coats' } } },
    tray: { room: 'hall', name: 'card tray', chip: false, nouns: 'tray, card tray, brass tray, visiting cards, calling cards, visitors cards', desc: 'Visitors’ cards. The Reverend Mr. Sayles. A lady about the orphans. And five or six from Dr. L. Grieve, each with a word or two in pencil: “Sun., as usual.” “Sun., thank you.” The one on top is “Wed., for Mrs. E.T. Powders.”' },
    umbrella: { room: 'hall', name: 'umbrella stand', chip: false, nouns: 'umbrella stand, umbrellas, umbrella', desc: 'One umbrella, with a tag on the handle that says THE umbrella.' },
    card_hall: card('hall', 'hall', 'card inside the clock case', 'Read the card in the clock case', '4. ON CLOCKS.', 'The hands are for show. A clock that strikes keeps its own count, and does not consult them. Ask it.'),
    ph_hall: { room: 'hall', name: 'photograph of the hall', if: 'ch>=1 !solved:b_hall', nouns: 'photograph of the hall, print of the hall', chipLabel: 'Hold up the photograph', chipCmd: 'use photographs', desc: printsIn('hall') },
    // ------------------------------------------------ dining room
    lookglass: { room: 'dining', name: 'looking-glass', nouns: 'looking glass, looking-glass, mirror, gilt mirror, frame, picture, gilt frame', chipLabel: 'Look at the looking-glass', chipCmd: 'examine looking-glass', desc: GLASS, verbs: { take: GLASS, turn: GLASS, open: GLASS, move: GLASS, search: GLASS } },
    place: { room: 'dining', name: 'place laid for one', nouns: 'place, place laid for one, place setting, plate, napkin, fork, table, my place', chipLabel: 'Look at the place laid', chipCmd: 'examine place laid for one', desc: [
      { if: 'heard_p', say: 'It was never yours. One place, and mutton, for a man who was going to want something to eat, after. There’s dust along the crease in the napkin. You can see why nobody has liked to clear it away.' },
      { if: 'asked:nora:place', say: 'It’s your place. You put your hand flat on the cloth beside the fork, and leave it there for a bit.' },
      { say: 'One place, down at the end, with everything squared to the edge of the table. The napkin has been folded for days: there’s dust along the crease. Nobody’s sitting in it, and nobody has cleared it away.' }] },
    curtains: { room: 'dining', name: 'half curtains', chip: false, nouns: 'curtains, half curtains, windows, drapes', desc: 'Good damask, up to the sash and no farther. Harlan Thrale worked out that it would save eleven yards. From the road it looks perfect.' },
    sideboard: { room: 'dining', name: 'sideboard', chip: false, nouns: 'sideboard, mutton, joint, decanter', desc: 'Cold mutton under a silver cover, a decanter of water, and a dish for peppermints, empty.' },
    card_dining: card('dining', 'dining', 'card tucked under the cruet', 'Read the card', '9. ON MANNERS.', 'Sit where they sat. You will be surprised what you can see, and who can see you.'),
    ph_dining: { room: 'dining', name: 'photograph of the dining room', if: 'ch>=1 !solved:b_dining', nouns: 'photograph of the dining room, print of the dining room', chipLabel: 'Hold up the photograph', chipCmd: 'use photographs', desc: printsIn('dining') },
    // ------------------------------------------------ study
    portrait: { room: 'study', name: 'portrait of Harlan Thrale', nouns: 'portrait, portrait of harlan thrale, harlan, painting, harlans portrait, picture', desc: [
      { if: 'solved:th_1938', say: 'Harlan Thrale, to the waist. The painter has had trouble with the eyes, and settled for making them look at the clock.' },
      { say: 'Harlan Thrale, banker, 1876 to 1944, as far as the waist. He paid by the square foot. He has a watch chain, and the look of a man who’s about to ask what you did with the change.' }] },
    needlepoint: { room: 'study', name: 'cross-stitch', chip: false, nouns: 'cross stitch, cross-stitch, needlepoint, thrift, motto', desc: 'THRIFT, in cross-stitch, in a black frame, with a border of small brown bees. Down in the corner: R.T., aged 9. You can see where she ran out of patience with the bees.' },
    hdesk: { room: 'study', name: 'Harlan’s desk', proper: true, nouns: 'desk, harlans desk, blotter, desk drawer, drawers, papers', chipLabel: 'Look over the desk', chipCmd: 'examine harlan’s desk', desc: [
      { if: 'held:collector', say: 'A desk the size of a rowboat, with nothing on it that isn’t square to something else.' },
      { do: 'give:collector sfx:paper', say: 'A desk the size of a rowboat, with nothing on it that isn’t square to something else: except the blotter, which has a corner up. You lift it. There’s a letter underneath, with a Boston postmark.' }], verbs: { open: [{ if: 'held:collector', say: 'Pen nibs, in order of size.' }, { do: 'give:collector sfx:paper', say: 'You lift the corner of the blotter. There’s a letter underneath, with a Boston postmark.' }], search: [{ if: 'held:collector', say: 'Pen nibs, in order of size.' }, { do: 'give:collector sfx:paper', say: 'You lift the corner of the blotter. There’s a letter underneath, with a Boston postmark.' }] } },
    ledgers: { room: 'study', name: 'ledgers', nouns: 'ledgers, books, shelves, account books, bookcase', desc: [
      { if: 'held:ledgerpage', say: 'Thirty-one years of ledgers, and a gap.' },
      { if: 'ch>=2', say: 'Thirty-one years of ledgers, with the years in gold. You could read them all by Christmas. Or you could ask Everett which one he can’t look at.' },
      { say: 'Ledgers, floor to ceiling, with the years in gold. One of them has been taken down so often lately that the shelf in front of it is clean.' }] },
    sofa: { room: 'study', name: 'hard sofa', chip: false, nouns: 'sofa, hard sofa, couch', desc: 'Horsehair, buttoned. It was bought to keep callers brief. You could get a hand in behind the cushions.' },
    card_study: card('study', 'study', 'card tucked in the frame of THRIFT', 'Read the card', '10. ON THE GUILTY.', 'Be gentle with them. It costs nothing, and they know where everything is.'),
    ph_study: { room: 'study', name: 'photograph of the study', if: 'ch>=1 !same_study', nouns: 'photograph of the study, print of the study', chipLabel: 'Hold up the photograph', chipCmd: 'use photographs', desc: printsIn('study') },
    // ------------------------------------------------ garden room
    wicker: { room: 'garden', name: 'wicker chair', nouns: 'wicker chair, chair, armchair, wicker armchair, wicker', chipLabel: 'Look at the wicker chair', chipCmd: 'examine wicker chair', desc: WICKER, verbs: { sit: WICKER, use: WICKER, turn: WICKER, search: WICKER } },
    glassdoor: { room: 'garden', name: 'inner glass door', nouns: 'inner door, glass door, inner glass door, glazed door, view of the kitchen', chipLabel: 'Look through the inner door', chipCmd: 'examine inner glass door', desc: { do: 'set:saw_through', say: 'You put your lamp down and stand back from it. There’s the kitchen, as bright as a stage: the table, the spoons, the telephone on the wall. When Nora’s on the telephone she has her back to you, and one finger in her other ear.' } },
    gardendoor: { room: 'garden', name: 'garden door', nouns: 'garden door, outside door, lawn door, outer door, lock', chip: false, desc: 'It lets out on the lawn. There’s a bolt, and Nora shoots it every night at nine. Until then anybody could walk in who knew that nobody uses it: which is anybody who’s ever been asked to supper.' },
    ferns: { room: 'garden', name: 'dead ferns', chip: false, nouns: 'ferns, dead ferns, plants, pots', desc: 'They were Cornelia’s. She said a dead fern was a perfectly good fern, and stopped being any trouble.' },
    card_garden: card('garden', 'garden', 'card stuck in the fern pot', 'Read the card', '7. ON FURNITURE.', 'People lie. Furniture has not learned how. Ask the chair who sat in it, and which way they were looking.'),
    ph_garden: { room: 'garden', name: 'photograph of the garden room', if: 'ch>=1 !solved:b_garden', nouns: 'photograph of the garden room, print of the garden room', chipLabel: 'Hold up the photograph', chipCmd: 'use photographs', desc: printsIn('garden') },
    // ------------------------------------------------ kitchen
    telephone: { room: 'kitchen', name: 'telephone', nouns: 'telephone, phone, call book, book, wall telephone, calls', chipLabel: 'Look at the telephone', chipCmd: 'examine telephone', desc: { do: 'run:phone' }, verbs: { open: { do: 'run:phone' }, read: { do: 'run:phone' }, use: { say: 'You lift the receiver. “Number, please,” says a voice, and then, with interest: “Is that Larkspur House?” You put it back.' } } },
    keyring: { room: 'kitchen', name: 'ring of keys', nouns: 'ring of keys, keys, key ring, keyring, noras keys, bunch of keys', desc: { do: 'clue:c_keys', say: 'Nora’s keys, on a hook by the range, each with a paper tag. Front door, back door, cellar, pantry… You count tags. Thirteen.\nThere’s a fourteenth tag, with no key on it. It just says “?” in Nora’s hand, and under that in Cornelia’s: “I have this one. I know what it’s for. C.”' } },
    spoons: { room: 'kitchen', name: 'silver spoons', chip: false, nouns: 'spoons, silver spoons, silver, rows of spoons', desc: [{ if: 'ch>=5', say: 'In the drawer, all anyhow. It’s the most cheerful drawer you have ever seen.' }, { say: 'Forty-eight, in rows of six, and two rows out so far. She starts at the window end. You notice that when she gets to the end she begins again.' }] },
    pie: { room: 'kitchen', name: 'apple pie', nouns: 'pie, apple pie, slice of pie', desc: [{ if: 'ate_pie', say: 'There’s a slice out of it now, and Nora looks a little better.' }, { say: 'An apple pie with steam cut in the crust, and nobody has touched it. “Somebody ought to,” says Nora, not quite to you.' }], verbs: { eat: [{ if: 'ate_pie', say: 'You couldn’t. (You could.)' }, { do: 'set:ate_pie att:nora:+5', say: 'You eat a slice standing up, and then, because she’s watching, another one sitting down. It’s the first thing anyone’s done right in this kitchen since Thursday.' }], take: { do: 'set:ate_pie att:nora:+5', say: 'You take a slice, and Nora takes the breath she’d been saving.' } } },
    range: { room: 'kitchen', name: 'black range', chip: false, nouns: 'range, black range, oven, cooker', desc: 'A black range the size of a small locomotive. It’s the only fire in the house that’s been allowed to be as big as it likes.' },
    kchair: { room: 'kitchen', name: 'chair by the range', chip: false, if: 'ch>=1', nouns: 'chair by the range, chair, kitchen chair', desc: [{ if: 'clue:c_hands', say: 'The seat is worn to one side, the side nearer the hall door.' }, { say: 'A plain wooden chair. It’s been set where you can hear the front door.' }] },
    card_kitchen: card('kitchen', 'kitchen', 'card tucked behind the tea tin', 'Read the card', '11. ON TIDYING.', 'Somebody always tidies. Find out who. Then find out who asked them to.'),
    ph_kitchen: { room: 'kitchen', name: 'photograph of the kitchen', if: 'ch>=1 !same_kitchen', nouns: 'photograph of the kitchen, print of the kitchen', chipLabel: 'Hold up the photograph', chipCmd: 'use photographs', desc: printsIn('kitchen') },
    // ------------------------------------------------ cellar, darkroom
    coalbin: { room: 'cellar', name: 'coal bin', nouns: 'coal bin, coal, bin, shovel', desc: 'Two tons of coal, less what’s been used, with a shovel stood in it. Nora carries it up a scuttle at a time, Thursday mornings, all the way to the tower. There’s a tally on the wall. It’s correct.' },
    cot: { room: 'cellar', name: 'cot', nouns: 'cot, bed, books, blanket, judes bed, chemistry book, photograph on the shelf', desc: 'A cot made up like a hospital’s. Organic Chemistry, open face down. A bus timetable with one line inked over in red. On the shelf there’s a photograph of a man and a woman and six children in their best clothes in front of a church, squinting; the tallest boy is holding, very carefully, by its strap, a camera.' },
    preserves: { room: 'cellar', name: 'preserves', chip: false, nouns: 'preserves, jars, peaches, shelves', desc: 'PEACHES 1947. PEACHES 1946. PEACHES 1945, POOR YEAR. Someone has eaten one jar of the good ones, and put a nickel in the empty.' },
    ph_cellar: { room: 'cellar', name: 'photograph of the cellar', if: 'ch>=1 !same_cellar', nouns: 'photograph of the cellar, print of the cellar', chipLabel: 'Hold up the photograph', chipCmd: 'use photographs', desc: printsIn('cellar') },
    trays: { room: 'darkroom', name: 'developing trays', nouns: 'trays, developing trays, tray, developer, fixer, sink, chemicals, bottles', desc: TRAYS, verbs: { use: TRAYS } },
    viewer: { room: 'darkroom', name: 'film viewer', nouns: 'viewer, film viewer, crank, screen', desc: VIEWER, verbs: { use: VIEWER, turn: VIEWER, open: VIEWER } },
    prints_line: { room: 'darkroom', name: 'line of prints', nouns: 'line, line of prints, prints on the line, clothesline, hanging prints', desc: { do: 'set:saw_line', say: 'Troopers in rows, class by class, holding their hats. A cat, asleep in a room four inches square, looking as if it had eaten the family. And Cornelia Thrale, at her bench, from behind: a white bun, a gray cardigan, a lamp. She has a chair leg in a pair of tweezers and she’s holding it up to the light like somebody candling an egg.\nIt’s the only one that isn’t square on the line. He’s been taking it down to look at it.' } },
    cans: { room: 'darkroom', name: 'shelf of film cans', nouns: 'cans, film cans, shelf, shelf of film cans, bottles', desc: [
      { if: 'held:filmcan|solved:develop', say: 'Film cans, in a row, by date. The gap where FOGGED was has closed up. He’s tidy even about that.' },
      { do: 'set:saw_can', say: 'Film cans in a row, by date, each with a label. The last one is sealed with fresh black tape, and doesn’t have a date. It says FOGGED, in capitals not quite as straight as the others.\n“That one is no good,” says Jude Okafor, without turning around.' }] },
    card_dark: card('dark', 'darkroom', 'card clipped to the line', 'Read the card', '1. ON PHOTOGRAPHS.', 'A photograph without a clock in it is an opinion.'),
    // ------------------------------------------------ shop, drive
    longbox: { room: 'shop', name: 'long box', nouns: 'long box, coffin, box, cherry box, trestles', desc: [{ if: 'ch>=4', say: 'It’s gone up to the chapel. The trestles look surprised.' }, { say: 'Dovetailed all the way around, in new cherry, sanded until it looks poured. It’s five feet two inches long. There’s a pencil line inside the lid where nobody will ever see it, and when you bend down it’s a ruler’s edge and a word: “Reasoned.”' }] },
    rafters: { room: 'shop', name: 'rafters', nouns: 'rafters, old balusters, bundle of balusters, wood, balusters, bed rails', chipLabel: 'Look up in the rafters', chipCmd: 'examine rafters', desc: { do: 'run:rafters' }, verbs: { search: { do: 'run:rafters' } } },
    gluebench: { room: 'shop', name: 'Ezekiel’s glue pot', proper: true, nouns: 'glue pot, ezekiels glue pot, glue, bench, workbench, burner', chipLabel: 'Look at the glue pot', chipCmd: 'examine ezekiel’s glue pot', desc: GLUEBENCH, verbs: { use: GLUEBENCH } },
    bellnail: { room: 'shop', name: 'notebook on a nail', if: '!held:bellbook', nouns: 'notebook on a nail, notebook, nail, penny notebook', chipLabel: 'Read the notebook on the nail', chipCmd: 'examine notebook on a nail', desc: { do: 'give:bellbook clue:c_bell sfx:paper', say: 'A penny notebook hangs from a nail by a loop of string: BELL, says the cover. “Take it,” says Ezekiel. “I know what’s in it.”' } },
    lathe: { room: 'shop', name: 'lathe', chip: false, nouns: 'lathe, planes, tools', desc: 'A treadle lathe with a dip worn in the treadle the shape of one particular boot.' },
    stall: { room: 'shop', name: 'old stall', chip: false, nouns: 'stall, old stall, horse, horse name', desc: 'DUCHESS, says the board. There hasn’t been a horse since 1922. Someone has kept the board painted.' },
    housefront: { room: 'drive', name: 'front of the house', nouns: 'front of the house, house, windows, facade, larkspur house, upstairs windows, tower', chipLabel: 'Look up at the house', chipCmd: 'examine front of the house', desc: [
      { if: 'ch>=5', say: 'Five windows upstairs, and a light in every one of them.' },
      { do: 'clue:c_windows', say: 'You stand on the gravel and count windows, because she’d have made you. Upstairs, across the front: five. The two on the left are the Blue Room. The colored one in the middle is the landing.\nThe two on the right have their shutters closed. You’d taken them for part of the wall: they’ve been painted over, the same gray, slats and hinges and all. You’ve been along that passage from end to end, and there isn’t a room there.' }] },
    pikecar: { room: 'drive', name: 'Chief Pike’s car', proper: true, if: 'ch>=2 ch!=4', nouns: 'car, chief pikes car, pikes car, police car, automobile', desc: [{ if: 'ch>=5', say: 'A black Ford with a star on the door. The windshield’s clear. On the back seat, folded small, there’s a soft gray scarf.' }, { say: 'A black Ford with a star on the door. The windshield has fogged up from the inside, and somebody has wiped a hole in it, about the size of a face, on the side toward the house.' }] },
    beds: { room: 'drive', name: 'larkspur beds', chip: false, nouns: 'larkspur beds, flower beds, beds, garden, flowers, larkspurs', desc: 'Sticks. Ezekiel ties them up in October and unties them in April, and in between, he says, they’re thinking.' },
    chapel: { room: 'drive', name: 'chapel', chip: false, nouns: 'chapel, church, steeple, bell, town, odd fellows hall', desc: 'White, with a square belfry, half a mile down the hill. Next to it is the Odd Fellows hall, with a sign: ODD in red bulbs, and a gap, and FELLOWS. On Thursday they’d have heard the one from the other quite easily.' }
  };
  S.cards = CARDS;

  // ================================================================ PEOPLE
  var ABOUT = {
    pike: { age: 57, role: 'Chief of Police, Alder Falls' }, grieve: { age: 51, role: 'the medical examiner, and everybody’s doctor' },
    nora: { age: 61, role: 'the housekeeper' }, ezekiel: { age: 70, role: 'the carpenter' }, everett: { age: 44, role: 'the nephew' },
    philippa: { age: 38, role: 'Everett’s wife' }, jude: { age: 24, role: 'the photographer' }
  };
  S.npcs = {
    // ------------------------------------------------ the policeman
    pike: {
      name: 'Chief Pike', title: 'the chief of police', art: 'nut_pike', nouns: 'pike, chief pike, chief, walter pike, walter, policeman, police',
      here: 'and his hat',
      desc: [
        { if: 'ch>=5', say: 'Walter Pike, hat on. You hadn’t seen it on him before. It suits him.' },
        { if: 'solved:th_1938', say: 'Walter Pike, fifty-seven. He was forty-eight, and a sergeant, and he countersigned. He has the hat in his lap like something he’s been asked to mind.' },
        { say: 'A broad, slow man of fifty-seven in a blue police overcoat with a brass star on it, gray hair cropped like a lawn, a face made red by weather and kept that way by thinking. He has taken off his stiff-brimmed hat to come indoors, and he turns it around and around by the brim. By the shine on the brim, he has been indoors a good deal lately.' }
      ],
      loc: [{ if: 'ch>=5', room: 'drive' }, { if: 'ch=4', room: 'workshop' }, { if: 'ch>=2', room: 'drive' }, { if: 'ch=1', room: 'hall' }],
      greet: [
        { if: 'ch>=5', say: 'He’s been to the county and back. He rolls down the window of the car.\n@pike: I’m going. I’m just letting it warm up.\nIt has been warming up for twenty minutes.' },
        { if: 'ch=4 solved:th_murder', say: 'He has the certificate flat on the crown of his hat, and the pen out.\n@pike: Any time you’re ready.' },
        { if: 'ch=4', say: 'He keeps his voice down.\n@pike: Nine o’clock. I’m not rushing you. Yes I am.' },
        { if: 'ch=3', say: 'You get in the other side. It’s warm, and smells of wet dog, though you’ve never heard that he has a dog.\n@pike: Mrs. Pike thinks I’m at the station. I called the station and told them I’m at home.' },
        { if: 'ch=2 !met_car', do: 'set:met_car', say: 'You knock on the glass. He leans across and lets you in.\n@pike: I got as far as the end of the drive. Then I came back and took a look at the house, and now I don’t seem to be able to go either way. Heater’s good, though.' },
        { if: 'ch=2', say: '@pike: Shut the door, you’re letting 1947 in.' },
        { if: '!met:pike2', do: 'set:met:pike2', say: 'Chief Pike is standing on a black tile, having evidently decided against the white ones.\n@pike: Doctor’s in the dining room, there’s tea. Family’s about. Nora’s in the kitchen, she’ll feed you, don’t fight it. I’d start with the doctor. He was the first of us up there.' },
        { say: '@pike: Anything?\nHe looks as if he’d take either answer.' }
      ],
      topics: {
        thursday: { label: 'Thursday night', nouns: 'thursday, thursday night, that night, what happened, death, cornelias death, accident, the fall', rules: [
          { if: '!clue:c_barn', do: 'clue:c_barn', say: '@pike: Nora called the hall at twelve past ten and asked for Lionel. We’d just got to the coffee. He drove, and I held on. He went up ahead of me, two stairs at a time, at our age.\nHe turns the hat a quarter turn.\n@pike: By the time I got to the top he was on his knees by her and he had the window open. It was cold as a barn. I remember thinking, she’d hate this. She had a horror of drafts.' },
          { if: 'solved:th_stove', say: '@pike: Cold as a barn, I said. I wrote it down like that.\nHe stops.\n@pike: He had the window open when I came in. I never asked him why. You’d think I’d ask.' },
          { say: '@pike: He was up there two, three minutes before me. Window was open. She was on her side. And that little house, lit up like Christmas, with all the doors open.' }] },
        hands: { label: 'Her hand', nouns: 'hand, hands, fingers, her hand, chair in her hand, stiff', rules: [
          { if: '!clue:c_fingers', do: 'clue:c_fingers', say: '@pike: She had hold of a chair. A little one, I mean. Lionel had to get it out of her.\nHe looks at his own hand, on the hat.\n@pike: He opened her fingers one at a time. Like you’d open a child’s, if it had got hold of something sharp. It took him a while. I looked out the window.' },
          { say: '@pike: One at a time. He was very gentle about it. I’d sooner not go through that one again, if it’s all the same.' }] },
        monday: { label: 'Monday at nine', nouns: 'monday, nine o clock, deadline, sign, signing, certificate, sign it, when', rules: [
          { if: 'ch=4 solved:th_murder', do: 'run:signing' },
          { if: 'ch=4', say: '@pike: There’s two of them in my pocket, this one and the old one, and I don’t like the feel of either.' },
          { if: 'ch=3', say: '@pike: Ten hours. I could sit here and watch them go by. I mean, I am.' },
          { if: 'solved:th_1938', say: '@pike: Nine o’clock. I keep thinking of the other one I signed. That took me about four seconds.' },
          { say: '@pike: There’s a certificate, and it wants two names, and one of them’s mine. The county wants it Monday at nine. The Sentinel wants it. There’s some insurance. I’m not asking you to find anything. I’m asking you to look, so I can say that somebody did.' }] },
        supper: { label: 'The Benevolent supper', nouns: 'supper, benevolent supper, policemens supper, odd fellows hall, odd fellows, talk, speech, program, hall, benevolent, sixty policemen', rules: [
          { if: '!held:program', do: 'give:program clue:c_flat clue:c_cuffs', say: 'He finds it in an inside pocket, with a gravy stain, and seems surprised to have kept it.\n@pike: Odd Fellows hall. I’d been there since five o’clock putting out chairs. Sixty of us sat down at half past seven, and Lionel was to say the grace, and no Lionel.\n@pike: He walked in at ten to eight with his cuffs black. Flat tire. So I’d had to do it. I only know the one. It’s about lobsters.' },
          { if: 'solved:whereabouts', say: 'He says it slowly, in the voice of a man reading from something a long way off.\n@pike: Seven-thirty, he was due. He came in at ten to eight. I took his coat for him.' },
          { say: '@pike: Ten to eight, black cuffs. And he got up at a quarter past and spoke for an hour on how you know when a person died. No notes. You could’ve heard a pin drop. You could’ve heard it land.' }] },
        rosalind: { label: 'Rosalind Thrale', nouns: 'rosalind, rosalind thrale, 1938, first death, old case, sister', rules: [
          { if: 'solved:th_1938', say: '@pike: Twenty to nine.\nHe says it as if he were trying it on.\n@pike: I’ve walked across that hall I don’t know how many times since. I never liked the white tiles and I never knew why I didn’t.' },
          { if: 'ch>=2 !held:cert38', do: 'give:cert38', say: 'He doesn’t answer right away. Then he leans over and opens the glove compartment, and drops a file{fx:folder} on the dashboard. It has one sheet of paper in it.\n@pike: I went by the station and got it out. I don’t know why. Yes, I do. You’ve got that look she used to have.\n@pike: Fourteenth of October, 1938. I was a sergeant. That’s my name, there, under his.' },
          { if: 'held:cert38', say: '@pike: I didn’t read it. That’s what I’d have to say, if anybody asked me. It was Mr. Thrale’s house, and Lionel had written it down. I signed where there was a line.' },
          { do: 'clue:c_fell', say: '@pike: Before your time. She was the young sister. She fell down those stairs, October of ’38, and struck the clock, and it stopped: a quarter to eleven. I was here that night. I was only a sergeant.\nHe has moved, you notice, without seeming to, off that part of the floor.' }] },
        cornelia: { label: 'Miss Thrale', nouns: 'cornelia, miss thrale, miss cornelia, cornelia thrale, teacher, class, her class', rules: [
          { if: 'ch>=5', say: '@pike: ‘Chief, you’re standing on it.’\nHe laughs, and then has to look for something on the floor of the car.\n@pike: Fourteen years. I was standing on it the whole time.' },
          { say: '@pike: I was in her first class. ’Thirty-three. She’d built a kitchen with a dead man in it, this big. I walked in and she said, ‘Chief, you’re standing on it.’ I wasn’t a chief. I was a patrolman, and I was standing on the only clue. She called me Chief from then on until I was.' }] },
        doctor: { label: 'Dr. Grieve', nouns: 'grieve, dr grieve, doctor, lionel, lionel grieve, medical examiner, doc', rules: [
          { if: 'solved:whereabouts', say: 'It takes him a long time to say anything.\n@pike: He sat up four nights with my boy. In ’43. Four nights. He brought his own sandwiches, so we wouldn’t have to think about it.' },
          { if: 'clue:c_L', say: '@pike: Him and Miss Rosalind. He never said. Nine years, and I’ve sat across a table from him every one of them, and all he ever said was she must have been a nice woman.' },
          { say: '@pike: Lionel? Best man in the county. My boy had the scarlet fever in ’43 and he sat up with him four nights. Never sent a bill. I asked him for it, and he said it must have got lost. If he tells me it was ten o’clock, it was ten o’clock.' }] },
        family: { label: 'The family', nouns: 'family, everett, philippa, thrales, nora, ezekiel, harlan, jude, photographer, everybody, okafor', rules: [
          { if: 'solved:whereabouts', say: '@pike: So it wasn’t any of them.\nHe says it to the windshield.\n@pike: I’d been hoping it was none of them. I ought to have been more careful how I hoped.' },
          { if: 'ch>=2', say: '@pike: Not one of them can say where they were at ten. Not so’s you’d believe it. And they all look at me as if I’d caught them at it. I’ve known them all my life. They always look like that.' },
          { say: '@pike: Everett’s in the study. He’s harmless. He was harmless as a boy. His wife walks in her sleep, poor soul: Blue Room, upstairs. Ezekiel’s in his shop. And there’s the young man in the cellar, the photographer, over from Africa for the college. Best manners in the house. He looks at me like I’m weather. I don’t blame him.' }] },
        hat: { label: 'His hat', nouns: 'hat, brim, his hat', rules: [
          { if: 'ch>=5', say: '@pike: It’s on, isn’t it?\nHe feels, to make sure.\n@pike: Huh.' },
          { say: 'He looks down, and stops turning it. After a moment it starts again on its own.\n@pike: She put it in the model, you know. My figure. It’s got the hat in its hands. I said, am I that bad? She said, ‘You are that good, Chief, but you do fidget.’' }] },
        stairs: { label: 'The stairs', if: 'solved:b_landing', nouns: 'stairs, rail, landing, fall, thirteen', rules: [
          { if: 'solved:th_1938', say: '@pike: Through the rail.\nHe nods.\n@pike: It was mended by the Monday. I noticed that. I thought, well, that’s a quick job. I noticed it, and I thought about the job.' },
          { say: '@pike: She was at the foot of the clock. I remember that. And I remember thinking the stairs come down over there.\nHe points with the hat, and leaves it pointing.\n@pike: I thought that, and then Mr. Thrale gave me a brandy.' }] },
        wire: { label: 'Your telegram', if: 'saw_wire', nouns: 'telegram, my telegram, sunday, late, being late', say: '@pike: You weren’t to know.\nHe says it to the hat.\n@pike: That’s what I’d tell somebody. I’ve told it to a lot of people, and I’ve watched it not work.' }
      },
      shows: {
        report: { say: '@pike: That’s his. I’ve got one the same. I’ve read it four times, and it’s all there, isn’t it?\nHe sounds as though he’d like you to say no.' },
        cert38: { say: '@pike: I know what it looks like, thanks.' },
        tinychair: { say: '@pike: That’s it. That’s what she had hold of. You’d never think it’d take so long to let go of a thing that size.' },
        mintbow: { say: '@pike: Lionel’s. He’s been doing that since the war. My boy’s got a whole string of them.' },
        photo38: { say: '@pike: That’s Miss Rosalind. Who’s the fellow?\nHe turns it to the light.\n@pike: Can’t tell. Just somebody looking at her.' },
        drfigure: { say: 'He looks at it for a while, then takes out his handkerchief, and doesn’t use it.\n@pike: She’s got him tired. He always is.' },
        strip: { if: 'solved:reel', say: 'You hold it up to the dash light and show him the one. He looks at the cuff for a long time.\n@pike: That’s a dress shirt. There were sixty of us in those.' },
        program: { say: '@pike: Keep it. I know how it came out.' },
        ledgerpage: { say: '@pike: Eight hundred a year. He never bought a new car.' },
        '*': { say: 'He holds it by the edges, looks at both sides, and hands it back.\n@pike: You’d better hang on to that.' }
      },
      unknown: [{ say: '@pike: I couldn’t tell you.\nHe thinks.\n@pike: I couldn’t tell you a lot of things, it turns out.' }],
      bye: '@pike: Go on, then. I’ll be about.'
    },
    // ------------------------------------------------ the doctor
    grieve: {
      name: 'Dr. Grieve', title: 'the medical examiner', art: 'nut_grieve', nouns: 'grieve, dr grieve, doctor, lionel, lionel grieve, medical examiner, doc',
      here: 'with his bag beside him',
      desc: [
        { if: 'scare_on !scare_lit', say: 'You can see a shoulder, and the side of a face, or the place where one would be. He’s about four feet away. He has been here the whole time.' },
        { if: 'solved:th_murder', say: 'Lionel Grieve, fifty-one. He looks like a man who has put down something heavy and can’t think what to do with his arms.' },
        { if: 'ch=4', say: 'Dr. Grieve, in the second chair, in a clean collar, with a small bag packed at his feet. It isn’t the black one. He has his hands on his knees. The ring is turned the right way out.' },
        { if: 'ch=3 scare_lit', say: 'Dr. Grieve, with his elbows on his knees and the light of eleven little rooms coming up under his chin. It ought to make him look sinister. It makes him look like somebody at a sickbed.' },
        { if: 'clue:c_L', say: 'You had him down as a tired man with a nice voice. He’s a man of fifty-one who bought a tie in 1938. The ring’s still on his little finger, turned in.' },
        { say: 'A tall, stooping man of fifty-one in a dark overcoat and a soft gray scarf, gray at the temples, with tired, kind eyes and a voice you’d be glad to hear in the night. His black bag stands by his right foot. He has long clean hands, and a plain ring turned inward on the little finger, and he can’t leave a scrap of paper alone.' }
      ],
      loc: [{ if: 'ch>=5' }, { if: 'ch=4', room: 'workshop' }, { if: 'scare_done' }, { if: 'scare_on', room: 'workshop' }, { if: 'ch=3', room: 'garden' }, { if: 'ch>=1', room: 'dining' }],
      greet: [
        { if: 'scare_on !scare_lit', say: '@grieve: I’m not going to do anything, you know. I don’t believe I’ve got another one in me.\nIt’s an ordinary voice. That’s the worst thing about it.' },
        { if: 'ch=3 scare_on', say: '@grieve: Do sit. You’ll have to have hers. I’ve got mine.' },
        { if: 'ch=4 solved:th_murder', say: '@grieve: Ask me anything you like.\nHe smiles at you; it’s a real one.\n@grieve: I’ve cleared my morning.' },
        { if: 'ch=4', say: '@grieve: No, no. You’re the teacher. I’m only auditing.' },
        { once: true, if: 'ch=3', say: 'He’s in the wicker chair, as it stands, with his back to the garden. He hasn’t lit the lamp. Beyond him, through two panes of glass, Nora is counting.\n@grieve: I said I’d wait up in case Philippa needed anything. One gets into the way of waiting up.' },
        { if: 'clue:c_L', say: '@grieve: Yes.\nYou haven’t said anything yet.\n@grieve: Go on.' },
        { if: '!met_doc', do: 'set:met_doc clue:c_folds', say: 'A long man in an overcoat is sitting at the near end of a table for fourteen with a teapot, beside the place that’s laid, and not at it. He gets up.\n@grieve: You’re the late student. I’m so sorry. That’s a dreadful thing to say to anybody. She always called you that, with great affection. Lionel Grieve. I’m the doctor, and I sign for people. Do have some tea: that’s your place, I believe.\nHe pushes a peppermint across the cloth to you, and unwraps another for himself, and while he talks his fingers fold the paper in half, and in half, and twist it, and there’s a little bow on the table. He doesn’t look at it once.' },
        { if: 'ch=2', say: '@grieve: Still at it? She’d be delighted. There’s tea, but it’s been tea since five o’clock, and I wouldn’t.' },
        { say: '@grieve: Sit down, sit down. You’ve been on your feet for an hour. What can I tell you?' }
      ],
      topics: {
        dark: { label: 'Who’s there?', if: 'scare_on !scare_lit', nouns: 'who, who is there, whos there, dark, lights, you', do: 'count:docx', say: '@grieve: Only me. I used to come up of a Sunday, after supper, and she’d put the lamps out one by one and make me tell her what was in each room. I never got above six. She said I didn’t look at things, I looked after them.\nHe breathes out.\n@grieve: The switch is by your right hand. I’d just like another minute.' },
        report: { label: 'His report', if: 'ch<=2|!held:report', nouns: 'report, medical report, autopsy, effects, envelope, her things, certificate', rules: [
          { if: '!held:report', do: 'give:report give:effects', say: '@grieve: Of course. You needn’t ask twice.\nHe has it ready, a page, in a hand you could read across a room; and a brown envelope with it.\n@grieve: And you ought to have these. It’s only what she had on her. Walter would put them in a drawer. She’d want them looked at by somebody who knew how.' },
          { say: '@grieve: Every word of it is what I saw. I’ve tried to think what else I could have put.' }] },
        ten: { label: 'Ten o’clock', nouns: 'ten, ten o clock, time of death, how he knows, temperature, hour, time, degrees, warm', rules: [
          { if: 'ch=3 scare_lit', do: 'count:docx', say: '@grieve: It’s a good round hour, ten o’clock. People like it.\nHe looks along the lit windows.\n@grieve: She’d never have had it. She’d have said, ‘Round by whose watch, Lionel?’' },
          { if: 'ch=4 solved:th_murder', say: '@grieve: It was a good ten o’clock. I gave a talk on it the same night. I’ve wondered since whether I did it for the irony. I think I only did it because it was on the program.' },
          { if: 'ch>=3', say: '@grieve: I’ll stand by the arithmetic.\nHe looks at the bow in his fingers.\n@grieve: I have nothing to say for the rest of it.' },
          { if: 'solved:th_stove', do: 'set:doc_heat', say: 'You tell him about the damper, and the coal, and the marker at a hundred and three. He listens with his head on one side.\n@grieve: Good Lord. Then it’s worthless. The whole sum.\nHe takes the report from you and reads it through as if somebody else had written it.\n@grieve: I noticed it was close up there. I’d run up two flights: I thought it was me. I opened the window, as one does, and then I took the temperature. What a perfect fool. You’ll have to disregard me. She could have died at any time.\nHe says it very handsomely. You nearly miss that he has said it before you did.' },
          { do: 'clue:c_rate', say: '@grieve: It’s just arithmetic. We’re all ninety-eight and a half or so. In an ordinary room a body gives up about a degree and a half an hour, after a slow start. At twenty to eleven she was ninety-eight point one. She’d hardly begun. And there’s your crash at ten, which Nora heard. So it was ten.\nHe puts a peppermint paper bow on the saucer beside the first one.\n@grieve: I’d give a good deal for it to have been any other time. I was telling sixty policemen a funny story about a thermometer.' }] },
        hands: { label: 'Her hand', if: 'clue:c_fingers|has:tinychair', nouns: 'hand, hands, fingers, her hand, chair, tiny chair, stiff, spasm', rules: [
          { if: 'ch=3 scare_lit', do: 'count:docx', say: 'He turns his own hands over, and looks at the palms.\n@grieve: Quite steady, you see. That’s the trouble with them. They’ve always been steady, whatever I was doing.' },
          { if: 'ch=4 solved:th_murder', say: '@grieve: I ought to have left it. Anybody would have thought it was only a toy. But it was so tightly held. I couldn’t have it found like that, as if she’d been trying to keep it from me. So I opened them. Walter was looking out of the window.' },
          { if: 'clue:c_table', say: '@grieve: Warm and stiff.\nHe says it with you, almost.\n@grieve: Yes, I know the card. I helped her with the card. But there’s cadaveric spasm: a hand that’s gripping something at the very last goes on gripping. It’s in all the books. I ought to have put it in the report. I didn’t like to think of it being typed.' },
          { say: '@grieve: Ah. Walter told you. Yes, I had to open her fingers. It happens sometimes, if they have hold of something at the last: I’ve seen it in soldiers, with a rail. I left it out of the report. It’s not evidence of anything, and it seemed so private.' }] },
        heat: { label: 'The heat', if: 'clue:c_marker|clue:c_oven|solved:b_stove', nouns: 'heat, stove, damper, coal, hot, thermometer, a hundred and three, marker, window, oven', rules: [
          { if: 'ch=3 scare_lit', do: 'count:docx', say: 'He holds his palms out to the stove, from habit. It’s stone cold.\n@grieve: She was always cold. Did they tell you that? She wore two cardigans in June.' },
          { if: 'ch=4 solved:th_murder', say: '@grieve: One scuttle wasn’t enough. I stood there and did the sum, with my cuffs turned back. So I went down for the other box.' },
          { if: 'solved:th_stove', say: '@grieve: Any time at all, you see. I’ve taken away the one hour you had. I am sorry. It’s like pulling up the last fence post to look at it.' },
          { say: '@grieve: She did keep it like a greenhouse when she was gluing. Glue hates a draft. I was forever telling her it’d be her chest.' }] },
        figure: { label: 'The box of figures', nouns: 'figure, figures, box, box of figures, hollow, empty hollow, little doctor, small doctor, his figure', rules: [
          { if: 'ch=4 solved:th_murder', say: '@grieve: She’d finished me on the Wednesday. ‘You may put yourself wherever you like,’ she said. ‘I’d sooner you did it than I.’ She held me out on the flat of her hand.' },
          { if: 'ch=3 scare_lit', do: 'count:docx', say: '@grieve: I told you she’d never got around to me.\nHe turns the little man a quarter of an inch, so that he faces the house.\n@grieve: I’m sorry about that. It was such a small one. You think the small ones don’t count, and then you find they’re the only kind there is.' },
          { if: 'caught:figure', say: '@grieve: No, no.\nHe holds the ring still with his other hand.\n@grieve: There were such a lot of us to do.' },
          { lie: 'figure', tell: 'With his thumb, he turns the ring on his little finger halfway around and back, like a man making sure of a lock.', say: '@grieve: Have you been through them? Aren’t they wonderful? Walter’s got his hat. No, she never got around to me. I’m told I have a difficult nose.' }] },
        mints: { label: 'The peppermints', nouns: 'peppermint, peppermints, bow, bows, mints, candy, paper bow, papers, folding', rules: [
          { if: 'ch=3 scare_lit', do: 'count:docx', say: 'He feels in one pocket and then the other, and brings out a paper bag with nothing in it.\n@grieve: Do you know, I’ve run out. That’s never happened.' },
          { if: 'ch=4 solved:th_murder', say: '@grieve: Under the chair?\nHe thinks.\n@grieve: I sat there for twenty-five minutes, and I had one mint. I must have been folding it the whole time.' },
          { if: 'clue:c_bow clue:c_swept', say: '@grieve: Nora’s sure of her Wednesday, is she?\nHe looks at the bow in his fingers with a sort of surprise, and flattens it out again.\n@grieve: Then I don’t know. I shed them, you know. They get about.' },
          { if: 'clue:c_bow', say: '@grieve: Oh Lord, guilty. I leave them all over the county. Sunday, I expect: I had my coffee in there. Nora will have my hide.' },
          { say: '@grieve: It’s the only medicine I’ve never had a complaint about.\nHe slides you another.\n@grieve: I promised my mother I’d stop biting my nails, and I’ve been keeping manufacturers of peppermints in business since 1906.' }] },
        philippa: { label: 'Philippa’s sleep', nouns: 'philippa, philippa thrale, sleep, sleepwalking, powders, powder, blue powder, blue paper, medicine, sleeping powder', rules: [
          { if: 'ch=3 scare_lit', do: 'count:docx', say: '@grieve: I looked in, on my way up. She’s put her lamp back on the left.\nHe nods, as if that was one thing seen to.\n@grieve: She won’t need me for her sleep now. She’s going to sleep very well.' },
          { if: 'ch=4 solved:th_murder', say: '@grieve: I went in for the coal, and she sat up. Eyes wide open. I had the box in my arms. I said, ‘Go back to sleep, Philippa,’ and she lay down like a good girl. It’s what I say to all of them.\nHe looks across at her.\n@grieve: I’m glad it was you who came up, my dear. I’m glad somebody held her hand.' },
          { if: 'clue:c_powder', say: '@grieve: Two people’s worth? Is that what young Okafor says? I’d made it up strong. She hadn’t slept since Monday.\nHe turns the saucer around.\n@grieve: He’s quite right to notice. I’ll be more careful.' },
          { if: 'has:powder', say: '@grieve: The blue one? I’d run out of white. It’s the same stuff. She was to take it early on Thursday, so that I wouldn’t be called away from my own supper: there, that’s selfish of me, isn’t it?' },
          { say: '@grieve: She walks, poor child. She’s done it since they were married. She’s perfectly safe; it’s the rest of us who aren’t, she has no idea of the time and she’ll put a lamp down anywhere. I bring her something of a Wednesday to help her stay put.' }] },
        cornelia: { label: 'Cornelia', nouns: 'cornelia, cornelia thrale, miss thrale, her, friend', rules: [
          { if: 'ch=4 solved:th_murder', do: 'set:heard_c', say: '@grieve: I liked her better than anyone living. I’d like you to put that down somewhere, if there’s a place for it. It needn’t be in ink.' },
          { if: 'ch=3 scare_lit', do: 'count:docx', say: '@grieve: She told me on the Sunday, over the pudding. She said, ‘Lionel, I’ve built it, and I can’t make it come out unless somebody lied about the time.’ She wasn’t angry. She said I’d feel better. She’d looked it all out for me, like a clean shirt.' },
          { if: 'clue:c_L', say: '@grieve: She never said a word to me about Rosalind in nine years. Then this spring she asked me what kind of watch I carry. I thought, how nice, somebody’s taking an interest.' },
          { say: '@grieve: Nine years of Sunday suppers. She’d put a chop in front of me and a dead mailman in front of the chop, and say, ‘Well, Lionel?’ I never once got it right. She never once let me off.\nHe’s smiling.\n@grieve: I don’t know what I shall do with Sundays.' }] },
        rosalind: { label: 'Rosalind', nouns: 'rosalind, rosalind thrale, miss rosalind, 1938, first death, sister', rules: [
          { if: 'ch=4 solved:th_murder', do: 'set:heard_r', say: '@grieve: I was to come at nine and be shown off. I’d bought a tie. At half past eleven the telephone went, and it was Harlan, and he said that there’d been a fall. He didn’t say whose.\nHe looks at the hall, at the black tile and the white.\n@grieve: I knew the minute I touched her. She’d been there since before nine. I’d been sitting in my office in that tie, thinking, she’s late, how like her. And Harlan gave me a pen.' },
          { if: 'ch=3 scare_lit', do: 'count:docx', say: '@grieve: You found the room. I’ve been on the other side of that wall every Sunday for nine years, going up to wash my hands. I used to think I could smell oranges.' },
          { if: 'clue:c_L', say: '@grieve: She talked in her sleep, on trains. She couldn’t whistle. She thought she could.\nHe stops.\n@grieve: That’s all, really. It’s odd how it doesn’t get any more.' },
          { if: 'clue:c_ring|clue:c_lg|clue:c_cert', say: '@grieve: I was called at half past eleven. I’m the only doctor there is. I wrote down what I was told, I suppose, and what was on the clock. One’s not always at one’s best.\nHe has stopped folding things.' },
          { do: 'clue:c_fell', say: '@grieve: Yes. I signed for her too. It was a long time ago. A fall on the stairs: a quarter to eleven, by that clock. I’ve signed for most of this house, one way and another.\nHe pours you more tea. Your cup was full.' }] },
        ring: { label: 'His ring', if: 'clue:c_ring|solved:reel|has:photo38', nouns: 'ring, his ring, finger, little finger, knot, lovers knot', rules: [
          { if: 'ch=3 scare_lit', do: 'count:docx', say: 'He takes it off. It takes some time: it hasn’t been asked to in a good while. He stands it on the edge of the table, by the little man’s feet. Then he picks it up, and puts it on again.\n@grieve: No. Not yet.' },
          { if: 'ch=4 solved:th_murder', say: 'He holds out his hand to you, and you look: a knot, with two loops, worn nearly smooth. She had the other.\n@grieve: The jeweler said they’d never come undone. I thought that was a good thing in a knot.' },
          { if: 'clue:c_L', say: 'He turns it right side out. It’s a plain gold ring with a knot in it, two loops. She had the other.\n@grieve: I ought to take it off. I’ve been meaning to since 1938.' },
          { say: 'He looks down at it as though somebody had left it there.\n@grieve: This? It was my father’s.\nHe turns his hand over, and it’s only a plain band again.' }] },
        l: { label: 'Who was L.?', if: 'ch=2 solved:th_1938 clue:c_ring', nouns: 'l, who was l, l and r, r and l, initials, lovers, fiance, engaged, engagement', rules: [{ do: 'run:iaml' }] },
        lg: { label: 'L.G., two hundred dollars', if: 'has:ledgerpage', nouns: 'l g, lg, ledger, payments, two hundred, two hundred dollars, money, harlans money', rules: [
          { if: 'ch=3 scare_lit', do: 'count:docx', say: '@grieve: It’s bought eleven beds, and a radio. I go and stand in the ward sometimes, and count them.' },
          { if: 'ch=4 solved:th_murder', say: '@grieve: Two hundred a quarter. It all went to the children’s ward. There’s a plaque with a duck on it.\nHe rubs his eyes.\n@grieve: I thought it’d weigh less.' },
          { say: '@grieve: Harlan’s two hundred? He gave it to the children’s ward, through me. Every quarter day. He was ashamed of being generous, he thought it would get about. You can go and see it. There’s a plaque with a duck on it.\nIt sounds true. You find out later that it is.' }] },
        tire: { label: 'The flat tire', if: 'clue:c_flat|clue:c_news', nouns: 'tire, flat tire, flat, car, black cuffs, cuffs, puncture', rules: [
          { if: 'ch=3 scare_lit', do: 'count:docx', say: '@grieve: You’ve looked at my car.\nYou haven’t. He sees that you haven’t, and very nearly laughs.\n@grieve: She’d have looked at the car.' },
          { if: 'ch=4 solved:th_murder', say: '@grieve: Harlan had said it was a flat tire. In ’38. When I needed something to say, that was what was there. You’d think one would make up one’s own.' },
          { once: true, if: 'clue:c_flat', say: '@grieve: On the bridge road, in evening clothes, with a jack made for a smaller car. I went into the Odd Fellows looking like a chimney sweep. Walter had to say the grace. I’m told it was about shellfish.' },
          { say: '@grieve: Did Harlan? The same night?\nHe thinks about it, and shakes his head.\n@grieve: There’s only the one road into town, and it’s all horseshoe nails. We’ve every one of us had a flat on it.' }] },
        place: { label: 'The place laid', if: 'ch=4 solved:th_murder', nouns: 'place, place laid, dining room, supper, mutton, place setting', do: 'set:heard_p', say: '@grieve: That place downstairs. You’ve been thinking it’s yours, and I let you. It’s mine. ‘Come and have something to eat, after,’ she said. ‘You’ll want feeding.’ She’d told Nora mutton.\nNobody in the room makes any noise at all.' },
        thursday: { label: 'Thursday night', nouns: 'thursday, thursday night, last thursday, night, seven o clock, where he was', rules: [
          { if: 'ch=4 solved:th_murder', do: 'set:heard_t', say: '@grieve: She gave me my figure, and she turned back to her glue. She turned her back, you see. So as not to hurry me. I looked at the little rooms, and I saw where I’d have to put myself. And I took hold of the steps.\nHe looks at his hands.\n@grieve: I had it all arranged so that nobody would hear me beg. That’s what I told myself it was for: Nora on the telephone, and Philippa asleep. It did just as well for the other thing.' },
          { if: 'ch=3 scare_lit', do: 'count:docx', say: '@grieve: What time did she die? You know, don’t you? I can see you do. You’ve got it in your face, like a child with a frog.\nHe says it with such plain kindness that for a second you want to show him.\n@grieve: Tell them, not me. Tell it properly. She’d want it done in front of the class.' },
          { if: 'solved:reel', say: '@grieve: I’ve told you mine.\nHe folds, and folds.\n@grieve: You’ve found something. You’ve gone polite.' },
          { say: '@grieve: The Benevolent supper. I was giving them an hour on the hour of death, if you please, and we’d got to the coffee. Twelve minutes past ten. I saw the boy come across the floor with the message and I thought: that’s somebody’s whole life, coming across the floor. One does think it, every time.' }] },
        harlan: { label: 'Harlan Thrale', nouns: 'harlan, harlan thrale, brother, banker', rules: [
          { if: 'ch=3 scare_lit', do: 'count:docx', say: '@grieve: You’d have found him easy to deal with. Everybody did. You only had to do what he said, and then it was done, and it was you that had done it.' },
          { if: 'ch=4 solved:th_murder', say: '@grieve: He held the note on my practice. He didn’t mention it. He just happened to have it on the desk.' },
          { if: 'solved:th_1938', say: '@grieve: I was his doctor, too, at the end. It was his heart. It took him eleven weeks, and I never gave him anything but the right dose. I’ve sometimes thought that’s the only clever thing I ever did.' },
          { say: '@grieve: A careful man. He once sent me back a bill because I’d charged him for a visit on which he’d only had a cold.' }] },
        nora: { label: 'Nora Teale', nouns: 'nora, nora teale, housekeeper, everett, ezekiel, jude, family, everybody, okafor', rules: [
          { if: 'ch=3 scare_lit', do: 'count:docx', say: '@grieve: Be kind to Nora, when it’s time. She’ll say that she isn’t upset, and then she’ll clean something.' },
          { if: 'ch>=3', say: '@grieve: Look at her. She’s on her fourth time through. I have something in my bag for that, and she won’t take it. She says she’d lose count.' },
          { say: '@grieve: Be kind to them, won’t you? They all think they did it. Nora ought to have gone up sooner, and Everett ought to have gone up at all, and Philippa thinks she dreamed it. Everybody who’s ever been in a house with a death in it thinks they did it.' }] },
        you: { label: 'Your being late', if: 'saw_wire', nouns: 'late, being late, my telegram, telegram, sunday, me', rules: [
          { if: 'ch=3 scare_lit', do: 'count:docx', say: '@grieve: I’ve been sitting here thinking that I ought to thank you for being late.\nHe shakes his head at himself.\n@grieve: What a thing to say. I’m sorry. I don’t seem to have anything on its proper shelf.' },
          { if: 'ch=4 solved:th_murder', say: '@grieve: If you’d come on Thursday, I’d have had my tea with the two of you and gone home. I thought you ought to hear it from me. I thought you’d sooner hear it than wonder.' },
          { say: '@grieve: Sunday, best you could do?\nHe looks at you with real concern.\n@grieve: You mustn’t carry that about. She thought the world of you. She read me the telegram out loud. She said, ‘Well, that’s Sunday accounted for.’' }] }
      },
      shows: {
        mintbow: [{ if: 'clue:c_swept', say: '@grieve: Under the wicker chair. Well, well.\nHe looks at it as you might look at your own handwriting.\n@grieve: I couldn’t say.' }, { say: '@grieve: Oh Lord, guilty. I leave them all over the county. Sunday, I expect.' }],
        tinychair: { say: 'He takes it on the flat of his palm.\n@grieve: She’d have had something to say about that leg.' },
        powder: { say: '@grieve: That’s my hand, all right. I’d run out of white papers. It’s the same stuff.' },
        photo38: [{ if: 'clue:c_L', say: '@grieve: I moved. She said, ‘Now you’ve spoiled it.’ I’d only looked around.' }, { say: 'He looks for rather a long time at a photograph of somebody’s ear.\n@grieve: Where on earth did you find that? What a pretty dress.' }],
        rosring: [{ if: 'clue:c_L', say: 'He doesn’t touch it. He just looks to see that it’s there.' }, { say: '@grieve: That’s hers.\nHe puts his own hand under the table.\n@grieve: I mean, it would be. Wouldn’t it?' }],
        cert38: { say: '@grieve: My handwriting’s improved.\nHe turns it face down, quite gently.\n@grieve: I expect I wasn’t at my best.' },
        ledgerpage: { say: '@grieve: The ward. There’s a plaque, with a duck on it. Do go and see the duck.' },
        wednesday: { say: 'He looks at the picture of the box, and the last man on the bottom row.\n@grieve: So you’ve got that. It’s a good likeness. She has me looking as if I’m about to say something.' },
        burntcard: { say: '@grieve: I thought I’d got all of that.\nHe hears himself, and shuts his mouth.' },
        drfigure: { say: '@grieve: I’d sooner you kept him. I know where he’s been.' },
        report: { say: '@grieve: It’s only a page. They’re nearly all only a page.' },
        '*': { say: 'He looks at it properly, turning it to the light, the way he must look at a rash.\n@grieve: No. I’m no use to you there, I’m afraid.' }
      },
      unknown: [{ if: 'ch=4', say: '@grieve: That I don’t know. I’d tell you.' }, { say: '@grieve: I’m the wrong man for that, I’m afraid. Ask me something with a pulse.' }],
      bye: '@grieve: Do come back. I’m not going anywhere.'
    },
    // ------------------------------------------------ the housekeeper
    nora: {
      name: 'Nora Teale', title: 'the housekeeper', art: 'nut_nora', nouns: 'nora, nora teale, teale, housekeeper, cook, mrs teale, miss teale',
      here: 'not sitting down',
      desc: [
        { if: 'ch>=5', say: 'Nora Teale, sixty-one, with her sleeves up and soap to the elbow. She has taken the keys off her belt to do the dishes. You hadn’t known they came off.' },
        { if: 'clue:c_hands', say: 'Nora Teale. She has stopped counting. She’s holding the last spoon, and she looks about ten years younger and as if she might be sick.' },
        { say: 'A square, upright woman of sixty-one in a gray dress and a white apron starched till it creaks, with iron-gray hair in a bun and a ring of keys at her waist. She counts. She doesn’t know she does it; you see her lips. She has counted you, your buttons, and the stairs you came down.' }
      ],
      loc: [{ if: 'ch=4', room: 'workshop' }, { if: 'ch>=1', room: 'kitchen' }],
      greet: [
        { if: 'ch>=5', say: '@nora: Sit down where I can see you. You’re not going out of this house on an empty stomach, I don’t care what you’ve solved.' },
        { if: 'ch=4', say: '@nora: I’ve put a cup by you. Don’t look at me, look at them.' },
        { if: 'ch=3', say: '@nora: I’ve done them twice. There’s forty-eight. There was forty-eight the first time.' },
        { if: 'clue:c_hands', say: '@nora: Well, go on. I’ve said the worst one.' },
        { if: 'room_open !clue:c_hands', say: 'She has heard. The whole house has heard: you can’t slit wallpaper quietly. She has put down the spoons and is holding on to the edge of the table.\n@nora: You’ve found what the fourteenth’s for.' },
        { if: '!met_nora', do: 'set:met_nora', say: 'She’s laying out silver spoons on the kitchen table, in rows of six, and doesn’t stop.\n@nora: Thirty-four. You’re the one who was coming Thursday. Thirty-five. There’s a pie. Nobody’ll touch it. Thirty-six. Well, don’t stand there, you’re letting the heat out.' },
        { say: '@nora: Mind the spoons. What is it?' }
      ],
      topics: {
        thursday: { label: 'Thursday night', nouns: 'thursday, thursday night, ten oclock, ten, thump, glass, crash, what happened, that night, noise', rules: [
          { if: '!clue:c_oven', do: 'clue:c_oven clue:c_crash', say: 'She squares off a row before she answers.\n@nora: I do the spoons Thursdays, last thing. I’d got to thirty-one. The chapel was striking ten. And there was a thump, up top. And then glass.\nYou see her hear it again.\n@nora: I called up, and nobody called down. So I went. Two flights and the ladder; and at the foot of the ladder the heat came down to meet me. It was like opening an oven. And she was on the floor by her little house.\n@nora: I put my hand on her cheek. She was as warm as you are.' },
          { if: 'clue:c_dream', say: '@nora: Mrs. Everett. With a lamp. Up that ladder in her bare feet, asleep.\nShe laughs, and it doesn’t go very well.\n@nora: And I told Walter Pike that was somebody dying.' },
          { say: '@nora: A thump, and then glass, and the heat coming down the stairs. I’ve told it to Walter Pike, and the doctor, and the Reverend. It’s got so it comes out all in one piece, like a jelly.' }] },
        place: { label: 'The place laid for one', nouns: 'place, place laid, place setting, dining room, plate, my place, company, supper, mutton, seven oclock', rules: [
          { if: 'heard_p', say: '@nora: One place, she said, and mutton. ‘Company at seven, Nora, and he’ll want it after.’ She said he. I’ve only just heard her say it.' },
          { do: 'clue:c_company', say: '@nora: That’s yours. ‘Company at seven, Nora,’ she says to me, Thursday dinnertime. ‘Lay one place, down at the end. And mutton.’ I said, they’ve wired, they can’t come till Sunday. She says, ‘Lay it all the same.’\nShe polishes a spoon that doesn’t need it.\n@nora: I’ve cleared away after three people in this house. I can’t seem to clear that. It hasn’t even been used.' }] },
        clock: { label: 'The hall clock', nouns: 'clock, hall clock, tall clock, quarter to eleven, hands, stopped, strike, struck', rules: [
          { if: 'ch>=5', say: '@nora: I gave it a push. That’s all it ever wanted. I had the key in the caddy the whole time.' },
          { if: 'clue:c_hands', say: '@nora: With this finger.\nShe shows you.\n@nora: I had to stand on the umbrella stand. It didn’t even make a noise.' },
          { if: 'seen:rosalind', do: 'run:noraclock' },
          { if: 'clue:c_strike', do: 'set:nora_later', say: 'She puts the spoon down.\n@nora: I know what it struck. I’ve known what it struck for nine years.\nHer hand has gone to her keys, and along them, one after another, to the last.\n@nora: You find out what the fourteenth’s for. You find that, and come back down here, and I’ll tell you about the clock. I’m not being contrary. I can’t tell it from this end.' },
          { if: 'caught:clock', say: '@nora: I’ve said. It was a quarter to eleven.\nShe’s looking at the thirty-seventh spoon as if it had spoken.' },
          { lie: 'clock', do: 'clue:c_fell', tell: 'Her thumb goes along the keys at her waist while she says it, one, two, three, all the way around, and stops at a paper tag with no key on it.', say: '@nora: It stopped when Miss Rosalind struck it. October of ’38. It was a quarter to eleven, and it’s been a quarter to eleven ever since; Mr. Harlan wouldn’t have it touched. You can see for yourself what it says.' }] },
        rosalind: { label: 'Miss Rosalind', nouns: 'rosalind, miss rosalind, 1938, first death', rules: [
          { if: 'ch>=5', say: '@nora: I’ve aired the bed. It’s only sensible.\nShe rinses the same cup again.\n@nora: She’d have been forty-five. She’d have been stout.' },
          { if: 'solved:th_1938', say: '@nora: Twenty to nine. You’ve said it, so I needn’t.\nShe puts both hands flat on the table.\n@nora: It’s like when they turn the threshing machine off.' },
          { if: 'seen:rosalind', do: 'clue:c_fell', say: '@nora: I’ve washed her sheets. Every spring. They were in the chest, at the bottom. I told myself it was for moths.' },
          { do: 'clue:c_fell', say: '@nora: Mr. Harlan’s sister, and Miss Cornelia’s. She came late: there was twenty-two years between them. She used to come in here and eat sugar out of the bag, a grown woman of thirty-six. She fell on the stairs, October of ’38, and struck the clock.\nShe has lost count. She goes back to one.' }] },
        keys: { label: 'Her keys', nouns: 'keys, key ring, fourteenth key, fourteen, tag, paper tag, doors, thirteen', rules: [
          { if: 'room_open', say: 'She takes the tag with the question mark off its string, licks her pencil, turns it over, writes one letter, and ties it on again. It says R.' },
          { do: 'clue:c_keys', say: '@nora: Fourteen keys and thirteen doors. I’ve had that ring since I was twenty-three, and I never liked to ask. Miss Cornelia borrowed the odd one in the spring. I said, what’s it for? She says, ‘I’ll tell you when I’ve measured.’' }] },
        telephone: { label: 'Her Thursday call', nouns: 'telephone, phone, call, cora, sister, worcester, thursday call, calls', rules: [
          { if: 'solved:whereabouts', say: '@nora: He was sitting in there the whole time, watching me.\nShe looks at the door to the garden room, and then gets up and draws the little curtain across it.\n@nora: I was telling Cora about the plums.' },
          { say: '@nora: My sister Cora, in Worcester. Thursdays, ten to seven, when the rate’s down. She talks and I hold it. I stand with my back to the garden room, on account of the draft, and a finger in this ear, on account of Cora. Anyone will tell you. The whole house could burn.' }] },
        sweeping: { label: 'The garden room', nouns: 'garden room, sweeping, swept, wednesday, floor, cleaning, conservatory, wicker, paper bow', rules: [
          { if: 'clue:c_bow', do: 'clue:c_swept', say: '@nora: On that floor? When?\nShe’s really offended.\n@nora: I did that floor Wednesday. On my knees, with a brush, in behind the pots. If there’d been a paper on it Wednesday night I’d have known its name.\nSo it came after Wednesday. Not Sunday.' },
          { do: 'clue:c_swept', say: '@nora: I do the garden room Wednesdays. On my knees, with a brush. Nobody sits in there from October to May, and I do it all the same. If you once let a room know you’ve stopped looking, it goes.' }] },
        stove: { label: 'The workshop stove', nouns: 'stove, coal, scuttle, damper, notch, workshop stove, heat, coal box, fire', rules: [
          { if: 'solved:th_stove', say: '@nora: A week’s coal in one evening.\nShe shakes her head.\n@nora: It’s a silly thing to mind. I carried that.' },
          { do: 'clue:c_notch', say: '@nora: Shut to the notch, always. Sixty-five and not a degree over, or the glue got a skin on it. She’d sit there in two cardigans. I carry a scuttle up of a Thursday morning, and that does her the week.\nShe stops.\n@nora: I carried one up last Thursday. And a box to the Blue Room.' }] },
        doctor: { label: 'Dr. Grieve', nouns: 'grieve, dr grieve, doctor, lionel, lionel grieve, bows, folding', rules: [
          { if: 'solved:th_murder', say: '@nora: I did his collars. When his mother died. He had nobody to do his collars.\nShe doesn’t look at him; she’s looking at his collar.' },
          { if: 'clue:c_L', say: '@nora: Him? And Miss Rosalind?\nShe sits down.\n@nora: He’s had his supper at that table every Sunday for nine years. He always took the chair with its back to the hall. I thought he felt the draft.' },
          { say: '@nora: He’s been very good to this house. Sundays, he comes, for his supper, ever since the year Miss Rosalind went. I find his little papers after. It’s like keeping a hen.' }] },
        ezekiel: { label: 'Ezekiel Marsh', nouns: 'ezekiel, marsh, ezekiel marsh, carpenter, marry, married, new years', rules: [
          { if: 'ch>=5', say: '@nora: He’s asked me. It’s only November. He stood on that step with his hat off, and he said, ‘I’ve been thinking we might not have as many of them as I thought.’ So I’ve told him he’ll have his answer by Friday.\nShe dries a cup very hard.' },
          { say: '@nora: He’s asked me to marry him every New Year’s Day since 1922. Twenty-six times. I’ve got a list of reasons.\nShe thinks about it.\n@nora: It’s not as long as it was.' }] },
        cornelia: { label: 'Miss Cornelia', nouns: 'cornelia, miss cornelia, cornelia thrale, miss thrale, her', rules: [
          { if: 'ch>=4', say: '@nora: She’d have been that pleased with you. She’d not have said so. She’d have moved something on her desk.' },
          { if: 'clue:c_hands', say: '@nora: She knew. She must have known all this year. And she never said a word; she only came in here one night and dried while I washed. She’d never dried a dish in her life. She broke two.' },
          { say: '@nora: She’d stop in a door and say, ‘Nora, who moved the lamp?’ And I had. An inch, dusting. It was like living with the Recording Angel.\nShe lays down a spoon.\n@nora: I’d give the whole forty-eight.' }] },
        spoons: { label: 'The spoons', nouns: 'spoons, silver, counting, forty eight, pie, count', rules: [
          { if: 'ch>=5', say: '@nora: They’re in the drawer. I expect they’re all there.\nShe says it like somebody jumping off a wall.' },
          { if: 'clue:c_hands', say: '@nora: I started it that October. It was a thing I could be sure of.' },
          { say: '@nora: Forty-eight. There’s always been forty-eight. I like to be sure of a thing.' }] },
        family: { label: 'The others', nouns: 'everett, mr everett, philippa, mrs everett, jude, jude okafor, okafor, family, others, everybody, harlan, mr harlan', rules: [
          { if: 'solved:th_1938', say: '@nora: Mr. Harlan told me to stay in the kitchen, and I stayed.\nShe looks around at it: the range, the table, the chair.\n@nora: I’ve been in it ever since, when you think.' },
          { say: '@nora: Mr. Everett eats if you put it in front of him. Mrs. Everett eats if she’s awake. Jude washes his own plate, and leaves a nickel in the jar when he’s had my peaches; he thinks I don’t know who it is. And Mr. Harlan’s dead three years, and I still cut the pie so he’d think it was in ten.' }] },
        tinychair: { label: 'The tiny chair', if: 'ch>=5', nouns: 'tiny chair, little chair, chair, sun, sunday, who was it for, underside', do: 'run:chairtruth' }
      },
      shows: {
        tinychair: [{ if: 'ch>=5', do: 'run:chairtruth' }, { say: 'She takes it by the back, the way you’d pick up a kitten.\n@nora: She had hold of it still. I thought, look at that.\nShe’s still working.' }],
        mintbow: [{ if: 'clue:c_swept clue:c_bow asked:nora:sweeping', say: '@nora: It’s not going back on my floor.' }, { do: 'clue:c_swept', say: '@nora: That’s the doctor’s. Where?\nShe’s really offended.\n@nora: I did that floor Wednesday. On my knees, in behind the pots. That’s come since.\nSince Wednesday, then. Not Sunday.' }],
        photo38: { say: 'She holds it a long way off, and then close.\n@nora: That’s her green. That’s the lake. She was out every Saturday that summer, and she’d come in with her nose burned and say she’d been to the library. I don’t know him. I couldn’t tell you him from an ear.' },
        callbook: { say: '@nora: It’s all in there. Mr. Harlan made me start it. Eighty-five cents, and it was plums.' },
        rosletter: { say: 'She reads it with her lips. When she gets to where it stops she turns it over, to see if there’s any more.\n@nora: That’s when I called them for dinner.' },
        sampler: { say: '@nora: You’ve finished it.\nShe runs her thumb over your stitches.\n@nora: Well, it’s not how I’d have done it. I’m glad somebody did.' },
        rosring: { say: '@nora: Oh, you silly girl.\nShe isn’t talking to you.\n@nora: You might have told me.' },
        lampglass: { say: '@nora: That’s off a lamp chimney. Not one of the kitchen ones. I’ve counted those.' },
        prints: { say: '@nora: There’s my kitchen. She’s got my hand on the crust. She even did the burn on the shelf.' },
        report: { say: '@nora: I don’t hold with paper.\nShe puts it down well away from the butter.' },
        brasskey: { say: '@nora: That’s it. That’s the odd one. What’s it for?\nShe has gone quite still.' },
        '*': { say: 'She wipes her hands to take it, and gives it back clean.\n@nora: What would I know about that?' }
      },
      unknown: [{ say: '@nora: I couldn’t tell you. I could tell you how many there are.' }],
      bye: '@nora: Shut the door after you.'
    },
    // ------------------------------------------------ the carpenter
    ezekiel: {
      name: 'Ezekiel Marsh', title: 'the carpenter', art: 'nut_ezekiel', nouns: 'ezekiel, marsh, ezekiel marsh, carpenter, old man',
      here: 'with sawdust in his eyebrows',
      desc: [
        { if: 'ch>=5', say: 'Ezekiel Marsh, in a clean shirt and a necktie. You hadn’t thought he’d own a necktie. By the crease in it, neither had he.' },
        { if: 'clue:c_papered', say: 'Ezekiel Marsh, seventy. He’s holding the pipe, and looking at you, and not into it.' },
        { say: 'A long, spare man of seventy in a canvas apron over a red plaid shirt, white-haired and white-bearded, with sawdust in his eyebrows, a flat pencil behind his ear, and an empty pipe in his bib pocket. He hasn’t lit it since 1924, when it set fire to the carriage house. When he puts his hand on a piece of wood he leaves it there a moment, like a doctor.' }
      ],
      loc: [{ if: 'ch=4', room: 'workshop' }, { if: 'ch>=1', room: 'shop' }],
      greet: [
        { if: 'ch>=5', say: '@ezekiel: I’ve told her Friday’s fine. I’m in no hurry.\nHe’s sanding something that was smooth yesterday.' },
        { if: 'ch=4', say: 'He nods. He’s brought a level. He has already been under the table with it.' },
        { if: 'ch=3', say: '@ezekiel: Can’t sleep either. That sawhorse is level, if you want to sit.' },
        { if: 'solved:paper !clue:c_papered', say: 'He has stopped planing before you’re through the door. There’s blue paper on your sleeve.\n@ezekiel: You’ve been at the east wall.' },
        { if: '!met_ezekiel', do: 'set:met_ezekiel', say: 'He’s running a plane along the edge of the long box, and he finishes the stroke before he looks up. The shaving comes off in one piece and lies down on the floor.\n@ezekiel: You’ll be the one she was waiting on. I’d shake hands, but there’s glue.' },
        { say: '@ezekiel: Mind that edge. It’s still making up its mind.' }
      ],
      topics: {
        door: { label: 'A door in the passage', if: 'solved:b_passage|clue:c_windows|clue:c_feet', nouns: 'door, passage, east wall, wallpaper, larkspurs, sealed room, paper, papered, wall, room', rules: [
          { if: 'room_open clue:c_papered', say: '@ezekiel: I went up and took a look. Stood in the door. I hung that door in 1902, when it was the nursery, and it hasn’t dropped a hair.\nHe blows the dust off the plane.\n@ezekiel: That’s the trouble with good work. It’ll do for anything.' },
          { if: 'solved:paper', do: 'run:ezekielpaper' },
          { if: 'caught:door', say: '@ezekiel: I said there wasn’t.\nHe’s still looking into the pipe.\n@ezekiel: It’s a deep one.' },
          { lie: 'door', tell: 'He has taken out the empty pipe and is looking down into the bowl of it, carefully, as though he’d dropped the right answer in there and might get it out with a match.', say: '@ezekiel: East side? No. Never was a door there.' }] },
        rail: { label: 'The landing rail', nouns: 'rail, landing rail, balusters, baluster, spindles, banister, landing, broken rail', rules: [
          { if: 'solved:th_1938', say: '@ezekiel: I noticed which way they’d gone. The first day. I’m a carpenter. I said to him, ‘These went outward, Mr. Thrale.’ And he said, ‘Then you’ll want three new ones.’' },
          { if: 'clue:c_outward', say: '@ezekiel: All three the same. You fall on the stairs, you don’t break a rail on the landing.\nHe says it to the bench.' },
          { if: 'solved:b_landing', do: 'set:told_rafters', say: '@ezekiel: You saw that? There’s three of them mine. Turned them that October. Nobody’s seen it in nine years. She did, Miss Cornelia. She ran her hand along and stopped.\nHe looks up, at the rafters, and then very quickly at something else.\n@ezekiel: I don’t throw wood away.' },
          { say: '@ezekiel: Mahogany. Eighteen-nineties. A rail’s a kind of promise: somebody’s going to put their weight on it and not look.' }] },
        thursday: { label: 'Thursday night', nouns: 'thursday, thursday night, ten o clock, seven o clock, that night, last thursday', rules: [
          { if: 'solved:whereabouts', say: '@ezekiel: I was ringing for prayers. That’s what sticks. I was pulling on that rope the whole time, and she could hear it.' },
          { say: '@ezekiel: Seven o’clock I rang the bell for evening prayer. Ten o’clock I was here with a clamp on a drawer front, and nobody to say so but the drawer. Then I heard Nora calling.' }] },
        bell: { label: 'The chapel bell', nouns: 'bell, chapel, chapel bell, ringing, bell book, rope, forty strokes, prayer, sayles', rules: [
          { if: 'held:bellbook', say: '@ezekiel: Forty strokes, Thursdays. Fifty for a wedding. You can’t hurry it. You pull, and you wait for it to come back.' },
          { say: '@ezekiel: Since 1919. It’s all in the book.\nHe nods at a nail by the door.\n@ezekiel: The Reverend Sayles likes to know there’s a book.' }] },
        cherry: { label: 'Cherry wood', nouns: 'cherry, basswood, wood, cherry wood, model, carving', rules: [
          { do: 'clue:c_woods', say: '@ezekiel: I kept her in basswood. No grain to speak of; it cuts like cheese. That was for what she’d seen. Then last winter she comes out here in her galoshes and wants cherry. ‘What for?’ I said. She says, ‘For what I haven’t seen, Ezekiel, and can prove.’\n@ezekiel: So it’s all through that house, if you look. Red. She wouldn’t paint it. She said that’d be cheating.' }] },
        steps: { label: 'The library steps', nouns: 'steps, library steps, slipped, casters, ladder, springs', rules: [
          { do: 'clue:c_grip', say: '@ezekiel: I built those in ’29. They’ve got springs on the casters. Nobody on them, they’ll follow you around like a dog. You put your foot on the tread and they sit down and grip. A bull couldn’t roll them.\n@ezekiel: They tell me she slipped.\nHe shakes his head.\n@ezekiel: You could take hold of them by the side and heave, I suppose. If you were a grown man. But they don’t slip.' }] },
        glue: { label: 'Hide glue', nouns: 'glue, hide glue, glue pot, set, setting, burner, crooked leg, how long', rules: [
          { if: 'solved:glue', say: '@ezekiel: Two minutes to take hold, and twenty to forgive you. After that you’ll need a chisel.\nHe looks at the two scraps.\n@ezekiel: I might frame those.' },
          { if: 'ch>=3 has:tinychair', do: 'run:gluetest' },
          { if: 'ch>=3', say: '@ezekiel: How long till what sets? You’d have to bring me the piece. It’s all in the piece.' },
          { do: 'clue:c_burns', say: '@ezekiel: Horses, mostly. You soak it, you warm it, you use it. She had a pot upstairs the twin of mine. Spirit burner under it: fill it right up and it goes three-quarters of an hour, and not a minute more. Then it goes out, and you’ve got a jelly.' }] },
        box: { label: 'The long box', if: 'ch<4', nouns: 'box, long box, coffin, dovetails', say: '@ezekiel: Cherry.\nHe runs his thumb down a joint you can’t see.\n@ezekiel: She’d have wanted basswood. She’d have said, ‘I’ve seen a coffin, Ezekiel.’ But I thought, no. She’d never seen this. She’d only been sure of it.' },
        nora: { label: 'Nora Teale', nouns: 'nora, nora teale, teale, marry, new years, housekeeper', rules: [
          { if: 'ch>=5', say: '@ezekiel: Friday, she says.\nHe’s sanding with the grain.\n@ezekiel: I’ve had twenty-six noes off her, and she never once said a day of the week.' },
          { say: '@ezekiel: Twenty-six times. New Year’s Day. She does me ham.\nHe takes a shaving.\n@ezekiel: I’m not a hasty man.' }] },
        harlan: { label: 'Harlan Thrale', nouns: 'harlan, harlan thrale, mr thrale, mr harlan, thrift, watch, flat tire, tire, tires, grange', rules: [
          { if: 'solved:stamp', do: 'clue:c_mud', say: '@ezekiel: I was at the Grange that night, putting out chairs with the Reverend, from seven. Mr. Harlan came in on the stroke of nine and said he’d had a flat. Well, I looked at his tires, going home. You do. There was the same dust on all four.' },
          { say: '@ezekiel: Paid by the hour, and stood there with the watch.\nHe measures something, writes it on the wood, and looks at it.\n@ezekiel: He wasn’t a cruel man. He was just always at the other end of a tape from you.' }] },
        rosalind: { label: 'Miss Rosalind', nouns: 'rosalind, miss rosalind, 1938, first death', rules: [
          { if: 'solved:th_1938', say: '@ezekiel: Well, it’s said.\nHe sits down on the sawhorse.\n@ezekiel: You’d think it’d be louder.' },
          { say: '@ezekiel: She couldn’t whistle. She’d come out here and stand just there and not whistle, for an hour together.\nHe goes back to the plane.\n@ezekiel: It’s been quiet, since.' }] },
        cornelia: { label: 'Miss Cornelia', nouns: 'cornelia, miss cornelia, cornelia thrale, miss thrale, her', rules: [
          { if: 'ch>=5', say: '@ezekiel: There’s a dovetail in that box you’d want a glass to see. Down at the foot, on the inside.\nHe looks at his hands, back and front.\n@ezekiel: First one I ever managed. I thought she’d like to know that I’d been listening.' },
          { if: 'solved:glue', say: '@ezekiel: She never let a crooked leg set. Not in thirty years. If it was crooked, she’d have it off with a hot knife. So she was stopped. That’s all I know. Somebody stopped her.' },
          { say: '@ezekiel: I showed her a dovetail in 1919. By Christmas she could cut one you needed a glass to see. I never could. My hands are the wrong size. I’ve been doing the big ones for her ever since.' }] },
        others: { label: 'The others', nouns: 'everett, philippa, jude, okafor, doctor, dr grieve, grieve, lionel, pike, walter pike, chief pike, family, others, everybody', rules: [
          { if: 'solved:whereabouts', say: '@ezekiel: The doctor.\nHe takes a while over it.\n@ezekiel: He did my hand, when the saw had it. Nine stitches. You can’t hardly see them.' },
          { say: '@ezekiel: Everett’s straight. A bit thin in the stock. His wife goes about at night like a cat, and shuts doors after her, which is more than the rest do. The boy Jude asks good questions. The doctor did my hand once. You can’t hardly see it.' }] }
      },
      shows: {
        tinychair: [{ if: 'ch>=3 !solved:glue', do: 'run:gluetest' }, { say: 'He holds it on the end of one enormous finger.\n@ezekiel: That’s set crooked. She’d never.\nHe looks at you.\n@ezekiel: She’d never let that set.' }],
        baluster: { do: 'clue:c_outward', say: '@ezekiel: That one held on longest. See the splinters? They’re long on the side it was pushed to.' },
        tracing: { say: '@ezekiel: She traced it. The whole wall.\nHe finds the red line with his thumb, and stops there.\n@ezekiel: She had a good eye.' },
        report: { say: '@ezekiel: ‘Consistent with a fall from library steps.’\nHe hands it back.\n@ezekiel: They’re consistent with standing up.' },
        bellbook: { say: '@ezekiel: I’ll want that back by Wednesday. There’s a wedding.' },
        photo38: { say: '@ezekiel: There she is. Not whistling.\nHe tips it to the lamp.\n@ezekiel: Who’s that with the ear?' },
        prints: { say: '@ezekiel: That’s my work there, and that’s hers.\nHe looks from one to the other.\n@ezekiel: No, I tell a lie. They’re all hers.' },
        '*': { say: 'He turns it over to see how it’s joined, and gives it back.\n@ezekiel: Somebody made that.' }
      },
      unknown: [{ say: '@ezekiel: I couldn’t say. If it was wood I could say.' }],
      bye: '@ezekiel: Mind the step. It’s square, but it’s steep.'
    },
    // ------------------------------------------------ the nephew
    everett: {
      name: 'Everett Thrale', title: 'the nephew', art: 'nut_everett', nouns: 'everett, everett thrale, mr everett, nephew, banker',
      here: 'looking for somewhere to put his hands',
      desc: [
        { if: 'ch>=5', say: 'Everett Thrale. He has taken off the eyeshade, and his father’s jacket is over the back of the chair. There’s a good deal less of him than you’d thought, and it’s standing up straighter.' },
        { if: 'clue:c_stayed', say: 'Everett Thrale, forty-four. He was thirty-five. He keeps looking at the door to the hall as if it might still be ajar.' },
        { say: 'A tall, thin, stooping man of forty-four with sandy hair going back at the temples and a green eyeshade pushed up on his forehead. The brown suit is a good one. It was cut for his father, who was wider, and it goes on standing in the shape of his father when Everett moves. He looks at you as though you’d come about a debt.' }
      ],
      loc: [{ if: 'ch=4', room: 'workshop' }, { if: 'ch>=1', room: 'study' }],
      greet: [
        { if: 'ch>=5', say: '@everett: Oh, good, it’s you. I was just throwing something away. I haven’t decided what.' },
        { if: 'ch=4', say: '@everett: I’ve brought the ledger. In case it’s wanted.\nHe’s whispering.\n@everett: I’m so sorry. Good luck.' },
        { if: 'ch=3', say: '@everett: I thought I’d sit up. I thought, this time, I’d sit up.' },
        { if: 'room_open !clue:c_stayed', say: 'He’s standing in the middle of the carpet. The door to the hall is open, wide, and he’s looking through it at the stairs.\n@everett: I heard the paper. I knew what it was at once. Isn’t that strange?' },
        { if: '!met_everett', do: 'set:met_everett', say: 'He gets up from behind the desk too fast, knocks a pen off it, and apologizes to the pen.\n@everett: Everett Thrale. The nephew. I’m so sorry. I don’t know what one says. Do sit: it’s not a comfortable sofa, I’m afraid, it was never meant to be.' },
        { say: '@everett: No, no, you’re not interrupting. There isn’t anything to interrupt.' }
      ],
      topics: {
        thursday: { label: 'Thursday evening', nouns: 'thursday, thursday evening, thursday night, walk, where he was, seven o clock, depot, telegram, telegraph', rules: [
          { if: 'clue:c_refused', say: '@everett: Down to the depot and back. It’s twenty-five minutes each way. I took longer coming home. I walked around the pond, and I felt, well, I think it was happy. I’m so ashamed of that. I was walking around a pond.' },
          { if: 'has:wirereceipt', do: 'clue:c_refused clue:c_wire', say: '@everett: Ah. You’ve been in my coat. No, no, quite right.\nHe squares the receipt to the edge of the desk.\n@everett: I went to tell Mr. Voss no. I might have written, but I thought that if I wrote I might not mail it. ‘Offer declined, they are not mine to sell.’ That’s eight words, and my name. The clerk asked if that was all. I said that it had taken me two weeks.' },
          { if: 'caught:walk', say: '@everett: Just a walk. The blotter can’t get any squarer.\nHe tries.' },
          { lie: 'walk', tell: 'He takes hold of the blotter by two corners and squares it to the edge of the desk. It was square already.', say: '@everett: I went for a walk. After tea. I often do. I wasn’t anywhere in particular. I’m afraid nobody would have seen me.' }] },
        ten: { label: 'Ten o’clock', nouns: 'ten, ten o clock, crash, glass, noise, thump, heard, something fall', rules: [
          { if: 'clue:c_dream', say: '@everett: Philippa. It was Philippa I heard.\nHe’s holding on to the desk.\n@everett: I sat here in the dark, and that was my wife, up there, by herself.' },
          { do: 'clue:c_practice', say: '@everett: I was in here. In the dark: I don’t always put the light on, it’s a habit of economy. And something fell, right up at the top of the house. And then glass.\n@everett: And I thought, somebody ought to go up. And I sat here. And I thought it again.\nHe looks at the door.\n@everett: I heard something fall, and I stayed where I was. I’ve had practice.' }] },
        that_night: { label: 'The night she fell', if: 'seen:rosalind|clue:c_ring|clue:c_trust', nouns: 'that night, 1938, night she fell, october, dinner, stay where you are', rules: [
          { if: 'solved:th_1938', say: '@everett: Twenty to nine. I’ve always known it was twenty to nine. There’s a clock on that mantelpiece. I’ve had it in my head every evening for nine years, at twenty to nine, like a train going by.' },
          { if: 'clue:c_stayed', say: '@everett: Stay where you are, Everett. And I did. I was thirty-five years old.' },
          { do: 'run:everettstayed' }] },
        rosalind: { label: 'His aunt Rosalind', nouns: 'rosalind, aunt rosalind, miss rosalind, sister', rules: [
          { if: 'ch>=5', say: '@everett: I’ve been taking her flowers on the fifteenth. The day after. Nobody asks you about the day after.\nHe squares a ledger that’s square.\n@everett: Next year I’ll go on the fourteenth. I might go on both.' },
          { if: 'solved:th_1938', say: '@everett: I put flowers. Every October. I put them on the wrong day. I put them on the fifteenth, because on the fourteenth somebody might have asked me why.' },
          { do: 'clue:c_fell', say: '@everett: She was my aunt, and she was eleven months older than I was. She never let me forget it. She’d send me out of the room.\nHe nearly smiles.\n@everett: She fell. In ’38, on the stairs. A quarter to eleven. My father saw to everything.' }] },
        ledger: { label: 'His father’s ledgers', nouns: 'ledger, ledgers, books, accounts, l g, lg, larkspur grounds, payments, two hundred', rules: [
          { if: 'clue:c_L', say: '@everett: L.G. Oh. Oh, no. I thought it was the garden. I went on paying for two years, for the garden. I thought, what on earth is Ezekiel planting?' },
          { if: 'held:ledgerpage', say: '@everett: Two hundred dollars, every quarter, to L.G. I took it for the Larkspur Grounds. The garden. I stopped it last year. Nobody ever wrote to ask where it had gone. I thought that was odd. I didn’t think how odd.' },
          { if: 'ch>=2', do: 'give:ledgerpage clue:c_lg', say: 'He goes to the shelf without looking, and his hand goes to the one with the clean place in front of it.\n@everett: This is his private one. I found it when he died. I’m afraid I’ve rather worn it out. There’s this page.\nHe takes a paper knife, and very neatly, wincing, cuts it out.\n@everett: I can’t make it come right. I’d be so grateful if somebody could.' },
          { say: '@everett: Thirty-one of them. I’ve been going through them since he died. It’s a mistake, going through things. One finds them.' }] },
        offer: { label: 'The offer from Boston', if: 'clue:c_offer|has:collector|clue:c_refused', nouns: 'offer, voss, abner voss, boston, collector, thirty thousand, money, sell, models, sale', rules: [
          { if: 'clue:c_refused', say: '@everett: Thirty thousand. I worked out what one could do with it. I did it in two columns. And then I went up to say good night to her, and she was gluing a doorknob.' },
          { do: 'set:asked_voss', say: '@everett: Oh.\nHe goes slowly red, from the collar up.\n@everett: Yes. He wrote to me, you see. I didn’t write to him. I ought to have shown her. I had until Friday to say.' }] },
        trust: { label: 'Rosalind’s money', if: 'clue:c_trust', nouns: 'trust, money, rosalinds money, inheritance, bank, 1933, sixpence, accounted for', rules: [
          { do: 'clue:c_spent', say: '@everett: It was gone by 1933. The bank was going to close, and he put it in, to keep the doors open, and it did keep them open. There were four hundred families’ savings in there. He’d have told you that before he told you anything else.\n@everett: Sixty-one thousand dollars. I’ve been paying it back, since last spring. Thirty-one dollars a week. There’s nobody to pay it to; I send it to the library. I’ve worked out that I’ll be eighty-two.' }] },
        harlan: { label: 'His father', nouns: 'harlan, father, harlan thrale, his father, mr harlan, portrait, thrift, suit', rules: [
          { if: 'ch>=5', say: '@everett: I thought I’d have the portrait down. And then I thought, no, leave him. But I’m going to have the looking-glass hung opposite.' },
          { if: 'solved:th_1938', say: '@everett: He never lost his temper. People will find it so hard to believe. I don’t suppose he lost it then. I think she was simply more than he’d allowed for.' },
          { say: '@everett: He was a careful man.\nHe looks up at the portrait, and down again.\n@everett: He had it done to the waist. It was priced by the square foot.' }] },
        philippa: { label: 'Philippa', nouns: 'philippa, wife, his wife, mrs everett, sleepwalking, ribbon, sleep', rules: [
          { if: 'ch>=5', say: '@everett: I’ve asked if I might have the other end of the ribbon.\nHe holds up his wrist.\n@everett: It’s got a very good bow on it.' },
          { if: 'clue:c_dream', say: '@everett: She said, ‘I put her to bed, Everett,’ on the Friday, at breakfast. And I said, it was only a dream, dear. I said that.' },
          { say: '@everett: She walks. I ought to sit up with her. I do try. I’m a very sound sleeper. It’s an awful thing to be.' }] },
        cornelia: { label: 'His aunt Cornelia', nouns: 'cornelia, aunt cornelia, cornelia thrale, miss thrale, her', rules: [
          { if: 'ch>=4', say: '@everett: She left a card in the ledger. I found it this morning. ‘Everett: thirty-one dollars a week is quite enough. C.’ She knew the whole time.' },
          { say: '@everett: She was the only person who ever told me I was good at something. She said I was very good at noticing, for somebody who then did nothing about it.\nHe thinks.\n@everett: I’ve never known how to take it. I took it as a compliment.' }] },
        others: { label: 'The others', nouns: 'nora, nora teale, ezekiel, jude, okafor, doctor, dr grieve, grieve, lionel, pike, chief pike, others, everybody, household', rules: [
          { if: 'solved:whereabouts', say: '@everett: Lionel?\nHe sits down. It’s a while before he says anything else.\n@everett: He taught me to swim. In the pond. I was twenty, and he was so nice about it.' },
          { say: '@everett: Dr. Grieve has been so very kind to Philippa. And Nora’s, well, she’s Nora. Ezekiel frightens me a little; he looks at one as if one might warp. I like young Okafor. He plays chess with me, and he doesn’t let me win.' }] }
      },
      shows: {
        collector: { do: 'set:asked_voss', say: '@everett: Oh. Under the blotter. Of course you did.\nHe goes red.\n@everett: He wrote to me, you see. I didn’t write to him.' },
        wirereceipt: { do: 'clue:c_refused clue:c_wire', say: 'He goes to square it to the blotter, and stops himself.\n@everett: I went to tell him no. I might have written, but I’d have found a reason not to mail it. ‘Offer declined, they are not mine to sell.’ Eight words, and my name.' },
        ledgerpage: { say: '@everett: You’ll let me have it back? When you’ve finished. No hurry. When you’ve finished.' },
        photo38: { say: '@everett: I took that. No. I didn’t. I took one like it. She borrowed my camera, that August. She said she wanted to photograph a heron.' },
        rosletter: { do: 'clue:c_trust', say: 'He reads it standing up.\n@everett: ‘I don’t mind if it’s only sixpence.’ She didn’t, you know. She wouldn’t have minded. He need only have told her.' },
        tinychair: { say: '@everett: She made one for every person who was ever going to sit down. That’s what she told me. I said, that’s rather a lot of chairs.' },
        rosring: { say: '@everett: L. to R.\nHe turns it around, twice.\n@everett: I never asked her who. I thought that she’d send me out of the room.' },
        prints: { say: '@everett: That’s this room. I can’t see any difference.\nHe sounds as if he’d hoped for one.' },
        '*': { say: 'He looks at it, and at you, and turns out his hands.\n@everett: I’m so sorry. I’m no use at all, am I?' }
      },
      unknown: [{ say: '@everett: I’m afraid I don’t know. I could look it up. I’m so sorry.' }],
      bye: '@everett: Of course. Of course. I’m so sorry.'
    },
    // ------------------------------------------------ the sleepwalker
    philippa: {
      name: 'Philippa Thrale', title: 'Everett’s wife', art: 'nut_philippa', nouns: 'philippa, philippa thrale, mrs everett, mrs thrale, wife, sleepwalker',
      here: 'with a ribbon around one ankle',
      desc: [
        { if: 'ch>=5', say: 'Philippa Thrale, with shoes on. She says that they’re an experiment.' },
        { if: 'ch=4', say: 'Philippa, on the end of the bench next to Everett, in a real dress, with her hair up and a ribbon around her ankle. She’s holding on to his sleeve, not to be polite. She’s awake.' },
        { say: 'A small, quick woman of thirty-eight in a man’s cardigan over a pale blue nightgown, with bare feet, dark curly hair coming down out of its pins, and shadows under her eyes like thumbprints. A loop of pink ribbon is still tied around one ankle. She talks fast, and laughs, and every so often stops and looks at the floor to make sure of it.' }
      ],
      loc: [{ if: 'ch=4', room: 'workshop' }, { if: 'ch>=1', room: 'blueroom' }],
      greet: [
        { if: 'ch>=5', say: '@philippa: I slept. I actually slept. From eleven this morning till three, and I woke up in the same bed. Everett counted.' },
        { if: 'ch=4', say: '@philippa: I’m awake. I’ve checked.\nShe’s whispering.\n@philippa: Go on, you’ll be lovely.' },
        { if: 'clue:c_dream', say: '@philippa: I keep looking at my hands. It’s all right. I think it’s going to be all right. I just wish I’d known I was there.' },
        { if: 'ch=3', say: '@philippa: Eleven o’clock. This is the part where everyone else gets to go to bed.' },
        { if: '!met_philippa', do: 'set:met_philippa', say: 'She’s sitting on the edge of the bed with a cup of coffee held in both hands, as if it might get away.\n@philippa: Don’t mind me, I’m staying awake. It’s going very well. Who are you? No, I know, you’re the late one. I’m so glad. I was beginning to think she’d made you up. She did make you, you know: you’ve got a missing button.' },
        { say: '@philippa: Oh, good. Talk to me. Anything. Tell me about drains.' }
      ],
      topics: {
        thursday: { label: 'Thursday night', nouns: 'thursday, thursday night, that night, what happened, asleep', rules: [
          { if: 'clue:c_dream', say: '@philippa: I was there.\nShe tries it over again, quietly.\n@philippa: I was there, and I put her to bed.' },
          { say: '@philippa: I took my powder at six like a lamb, and tied my foot to the bed, and the next thing it was Friday and everybody was being kind to me. I hate that. It always means I’ve done something. I hadn’t, this time. I’d slept. I’d only had a dream.' }] },
        dream: { label: 'Her dream', nouns: 'dream, dreamed, nightmare, put her to bed', rules: [
          { if: 'clue:c_dream', say: '@philippa: Her fingers wouldn’t open. I had one of them between my finger and thumb and I said, ‘Aunt Cornelia, let go, you’ll break it.’\nShe looks at you.\n@philippa: I don’t mind it as much as I thought. It would’ve been worse if nobody’d gone.' },
          { if: 'ch>=3 has:lampglass solved:b_blue', do: 'run:dream' },
          { do: 'clue:c_putbed', say: '@philippa: It’s so silly. I dreamed I went up to say good night to her, and she’d gone to sleep on the floor, so I put her to bed. That’s all. It wasn’t even a nightmare. I tucked her in.\nShe looks at her hands, and gets up and washes them, though they’re clean, and sits down again.\n@philippa: I don’t know why I keep doing that.' }] },
        ribbon: { label: 'The ribbon', nouns: 'ribbon, pink ribbon, ankle, bedpost, foot, tied', rules: [
          { if: 'ch>=5', say: '@philippa: Everett’s got the other end.\nShe holds up her foot.\n@philippa: He asked. He went quite pink. If I go anywhere now I’ll have to take him with me.' },
          { do: 'clue:c_ribbon', say: '@philippa: One end’s the bed and the other end’s me. The idea is that I’ll wake up when I get to the end of it. I never have. I untie it. In my sleep, with a good bow. Everett says I’m very considerate about it.' }] },
        powders: { label: 'Her powders', nouns: 'powder, powders, blue powder, sleeping powder, medicine, blue paper, white paper, dose', rules: [
          { if: 'clue:c_powder', say: '@philippa: Two people’s worth.\nShe laughs, and then doesn’t.\n@philippa: And I still got up. I must be terribly determined.' },
          { say: '@philippa: Dr. Grieve brings them on Wednesdays, one for every night. They’re always white. There was a blue one for Thursday, and he wrote the time on it. He was so nice about it. ‘Six o’clock, Philippa, and not a minute after, and you’ll sleep like a child.’ I don’t know why people say that. I’ve met children.' }] },
        lamp: { label: 'The lamp', nouns: 'lamp, bedside lamp, oil lamp, left handed, light, chimney', rules: [
          { if: 'clue:c_dream', say: '@philippa: I’m going to have to buy Nora a new chimney.\nShe looks at the lamp with something like respect.\n@philippa: It must have gone off like a bomb.' },
          { if: 'solved:b_blue', say: '@philippa: Left! It lives on the left. I’m left-handed. I’ve been putting my hand out for it for three days and there’s only wall, and I thought it was me. Who on earth would move a lamp?' },
          { say: '@philippa: Something’s wrong with this room and I can’t think what it is. I keep reaching for things and they’re not there. It’s only since Friday. I expect I’m tired.' }] },
        wall: { label: 'Where she walks', nouns: 'walk, walks, sleepwalking, passage, larkspurs, wallpaper, wall, sleepwalker, walking', rules: [
          { if: 'room_open', say: '@philippa: There was a door there. All that time.\nShe hugs her knees.\n@philippa: I wasn’t walking into the wall. I was waiting to be let in.' },
          { say: '@philippa: All over. Nora’s found me in the pantry, and on the drive. Twice she’s found me in the passage, with both hands flat on the wallpaper. I’d said ‘Excuse me.’ She heard me. I always say excuse me, apparently. I don’t know who to.' }] },
        figure: { label: 'The little figure on the floor', if: 'clue:c_little', nouns: 'little figure, figure, figure on the floor, white haired figure, little woman, model', rules: [
          { if: 'clue:c_dream', say: '@philippa: I wanted it to match. She’d said to me once, ‘It has to agree with the house, Philippa, or it’s only a toy.’ So I laid her down. I did her skirt.' },
          { say: '@philippa: In the model? Lying down?\nShe has gone very white.\n@philippa: No. I don’t know. Why would I know? I only had a dream.' }] },
        coal: { label: 'The man with the coal', if: 'clue:c_dream', nouns: 'man, coal, coals, man with the coal, evening clothes, man in evening clothes, coal box', rules: [
          { if: 'solved:th_murder', say: '@philippa: I liked him so much. I do wish I’d liked him less. It would be so much tidier.' },
          { say: '@philippa: He had white cuffs, and black hands. He was carrying my coal box. He said, ‘Go back to sleep, Philippa.’ It was such a kind voice. That’s what made it so odd: I thought, I know that voice, that’s the voice that means it’s nothing serious.\nShe stops. You watch her not go any further with it.' }] },
        cornelia: { label: 'Aunt Cornelia', nouns: 'cornelia, aunt cornelia, cornelia thrale, miss thrale, her', rules: [
          { if: 'ch>=4', say: '@philippa: I hope she knew it was me. At the end of it. I know she couldn’t have. I hope it all the same.' },
          { say: '@philippa: She never once said ‘poor Philippa.’ She asked me what I’d seen. She said I was the only person in the house who went around it at night with an open mind.' }] },
        everett: { label: 'Everett', nouns: 'everett, husband, her husband, everett thrale', rules: [
          { if: 'clue:c_dream', say: '@philippa: He heard me, didn’t he? He heard me drop it.\nShe thinks it over.\n@philippa: Poor Everett. He’ll never sit down again.' },
          { say: '@philippa: He sits outside my door. He thinks I don’t know. He brings a kitchen chair, and a book about taxation, and by eleven o’clock he’s snoring. I step over his feet. I’m told I say excuse me.' }] },
        doctor: { label: 'Dr. Grieve', nouns: 'grieve, dr grieve, doctor, lionel, lionel grieve', rules: [
          { if: 'solved:th_murder', say: '@philippa: He’d say ‘my dear,’ and I’d feel that somebody had put a coat around me.\nShe thinks.\n@philippa: It was a real coat. That’s what I can’t get over.' },
          { say: '@philippa: He’s a lamb. He’s the only doctor I’ve ever had who didn’t want to know what I’d got to be unhappy about. He said that some people’s feet are just more awake than the rest of them.' }] },
        others: { label: 'The others', nouns: 'nora, nora teale, ezekiel, jude, okafor, harlan, rosalind, pike, chief pike, others, everybody, household', rules: [
          { if: 'room_open', say: '@philippa: And there was somebody called Rosalind, and nobody told me. I’ve been married into this house for six years. I said once, what a lot of wall there is up here. And they all went on eating.' },
          { say: '@philippa: Nora finds me and brings me back, and never mentions it, and there’s hot milk. Ezekiel put a rail around the pond because of me. And Jude Okafor walked me home from the bus stop once at four in the morning and talked the whole way about benzene. Wasn’t that kind? I was asleep. I remember every word.' }] }
      },
      shows: {
        lampglass: [{ if: 'ch>=3 solved:b_blue !clue:c_dream', do: 'run:dream' }, { if: 'clue:c_dream', say: '@philippa: That’s mine, yes. You can keep it. I don’t think I want it back.' }, { say: 'She holds it up to the light, and turns it.\n@philippa: It’s off a lamp, isn’t it? It’s got a curve.\nShe looks quickly over at the lamp by the bed, and away.\n@philippa: Where was it? No. Don’t tell me. I’m trying to stay awake, not the other thing.' }],
        powder: { say: '@philippa: That’s Thursday’s. It’s blue. They’re always white. I thought: how nice, a change.' },
        yourfigure: { say: '@philippa: That’s you! You’ve got the button and everything. She never did get over that button. She said, ‘If they’ve had it mended I shall have to do it again.’' },
        photo38: { say: '@philippa: Who’s that? She’s lovely. She’s laughing at the man with no face. Why does everybody go quiet when I ask who that is?' },
        prints: { say: '@philippa: That’s my room! It looks so tidy.\nShe frowns at it.\n@philippa: She’s got it right. It’s the real one that’s wrong.' },
        tinychair: { say: 'She puts her hands behind her back.\n@philippa: I know that. I don’t know how I know that. Take it away, please. I’m so sorry.' },
        '*': { say: 'She looks at it hard, with one eye and then the other.\n@philippa: No. But I’m not a very reliable witness. I’ve been awake since Friday.' }
      },
      unknown: [{ say: '@philippa: I don’t know. I might have dreamed it. Would you like me to dream it?' }],
      bye: '@philippa: Come back. Bring coffee. Bring a brass band.'
    },
    // ------------------------------------------------ the photographer
    jude: {
      name: 'Jude Okafor', title: 'the photographer', art: 'nut_jude', nouns: 'jude, jude okafor, okafor, photographer, student, young man',
      here: 'with one eye on the clock',
      desc: [
        { if: 'ch>=5', say: 'Jude Okafor, in his good jacket. He has a letter half written in front of him, and the first line of it is “My dear Mother, I am well. You will have read in the newspapers”.' },
        { if: 'solved:develop', say: 'Jude Okafor. He has taken off the rubber apron and folded it. He looks like somebody who has set down a tray of glasses.' },
        { say: 'A slim young man of twenty-four, very straight in the back, with close-cropped hair and round steel spectacles, a white shirt with the sleeves rolled twice, a dark knitted vest and a rubber apron. He has a stopwatch on a cord around his neck. In the red light his face gives away nothing whatever, and does it politely.' }
      ],
      loc: [{ if: 'ch=4', room: 'workshop' }, { if: 'ch>=1', room: 'darkroom' }],
      greet: [
        { if: 'ch>=5', say: '@jude: I’ve been asked to photograph the class. They wouldn’t smile. I told them that Miss Thrale never smiled either, and then they all did.' },
        { if: 'ch=4', say: '@jude: Everything is in order. I have checked the lamps.\nHe straightens the edge of the certificate, which isn’t his.\n@jude: You have the light behind you. That’s good. She always had the light behind her.' },
        { if: 'solved:develop', say: '@jude: I haven’t run it. It’s threaded, and dry, and I’ve been standing with my back to it for some time. It ought to be you.' },
        { if: 'ch=3', say: '@jude: You’re keeping late hours. So am I. I find that I don’t like to put the light out.' },
        { if: '!met_jude', do: 'set:met_jude', say: '@jude: One moment, please.\nHe moves a print from one tray to the next with a pair of tongs, with his eye on a clock. Eight seconds go by. You count them, because he’s counting them.\n@jude: Thank you. Now I can be polite. Jude Okafor. I make Miss Thrale’s photographs.\nHe hears the tense of that, and leaves it as it is.' },
        { say: '@jude: Come in, and quickly, please: the light. What can I do for you?' }
      ],
      topics: {
        thursday: { label: 'Thursday evening', nouns: 'thursday, thursday evening, thursday night, times, burner, half past six, where he was, timetable', rules: [
          { if: 'filmcan_given', say: '@jude: Ten past six, photographs. Half past six, I lit the burner. Six thirty-one, I wound the camera. That’s the line I left out. Six thirty-two, I ran.' },
          { do: 'clue:c_burner', say: '@jude: From ten past six I photographed the rooms. I finished at six twenty-five. At half past six I lit the burner under the glue, because she’d asked me to. At six thirty-two I ran, for the six-forty bus.\nHe has stopped, you notice, between the burner and the running, for about as long as it takes to say one more thing.\n@jude: I came in at nine-forty by the kitchen, and said good night to Nora Teale, and went down to bed. I read eleven pages. I heard nothing. There are two tons of coal in that cellar. It is an excellent insulator.' }] },
        klass: { label: 'His class', nouns: 'class, college, bus, state college, chemistry, ticket, bus ticket, study, student', rules: [
          { if: 'held:busticket', say: '@jude: Organic chemistry. We’d reached the esters. It’s a great deal of trouble to go to for the smell of pears.' },
          { do: 'give:busticket clue:c_bus', say: '@jude: Chemistry, at the State College. Thursdays at seven. You will want to see this.\nHe has it ready, in an envelope, in a clean sheet of paper.\n@jude: I’m not offended. I would only like you to notice that I had it ready.' }] },
        camera: { label: 'The camera upstairs', if: 'saw_camera|clue:c_watch', nouns: 'camera, movie camera, film, time lapse, tripod, watch, fogged, can, reel, roll', rules: [
          { if: 'filmcan_given', say: '@jude: One frame, every five minutes. She’d had the idea in the bath. She said, ‘I want to see a day go by in a house with nobody in it.’' },
          { if: 'ch>=3 clue:c_watch', do: 'run:judefilm' },
          { if: 'ch>=3 caught:camera', do: 'run:judefilm' },
          { if: 'caught:camera', say: '@jude: There was no film in it.\nHe puts the spectacles back on, and looks at you through them.\n@jude: They’re the cleanest spectacles in the state.' },
          { lie: 'camera', tell: 'He takes off his spectacles and polishes them on the tail of his vest, first one glass and then the other. They were perfectly clean.', say: '@jude: The time-lapse camera, yes. We hadn’t begun. There was no film in it.' }] },
        prints: { label: 'The eleven photographs', nouns: 'photographs, photos, prints, eleven, pictures, eleven photographs, eleventh room, eleventh photograph', rules: [
          { if: 'seen:rosalind', say: '@jude: I asked her where the eleventh room was. She said, ‘In the wall, Mr. Okafor.’ I thought it was an idiom.' },
          { say: '@jude: Ten past six to six twenty-five. Eleven rooms, eleven exposures. She set every chair, and I took it before anybody could sit down. I wrote the hour on each. She’s very strict: a photograph without a clock in it is an opinion.' }] },
        powder: { label: 'The blue powder', if: 'has:powder', nouns: 'powder, blue powder, blue paper, medicine, dose, chloral, sleeping powder', rules: [
          { if: 'clue:c_powder', say: '@jude: Chloral hydrate. Twice what you would give to a man of my size. I’d expect to sleep through a fire.' },
          { do: 'run:judepowder' }] },
        police: { label: 'Why he didn’t say', if: 'caught:camera|filmcan_given', nouns: 'police, why, lie, lied, afraid, why he lied, trouble, pike, chief pike', rules: [
          { if: 'ch>=4', say: '@jude: Chief Pike came down this morning. He took off his hat, and he asked if I’d explain fixer to him. I talked for twenty minutes. I don’t believe he listened to a word. I believe it was an apology.' },
          { say: '@jude: I’m a foreign student with a room in the cellar, and on Friday I had in my hands the only film of what happened to a lady of a good family. I’ve read your newspapers, Detective. I know which of us in this house gets arrested first.\nHe says it without heat, like somebody giving you a boiling point.\n@jude: And I was afraid of what was on it. That as well. If I don’t develop it, I only suspect.' }] },
        developing: { label: 'How film is developed', if: 'has:filmcan|solved:develop', nouns: 'developing, develop, developer, fixer, stop, trays, how, chemicals, wash, water', say: '@jude: White light off, first. Always. Then developer, which brings it up. Then the stop bath, which tells the developer that’s enough. Then the fixer, which makes it stay. Then water, to take away the fixer. Then you hang it up and go away, and do not touch it.\n@jude: It’s written over the trays. She made me write it. She said that somebody might have to do it without me.' },
        suspects: { label: 'What he suspects', if: 'filmcan_given|solved:develop', nouns: 'suspect, suspects, suspicion, who, doctor, dr grieve, grieve, lionel', rules: [
          { if: 'solved:whereabouts', say: '@jude: Yes.\nHe puts the tongs down exactly parallel with the tray.\n@jude: I knew his step. I thought, no. He’s the only one in this town who ever asked me how the winters are treating me.' },
          { say: '@jude: I’m a chemist. I don’t suspect.\nHe watches the clock.\n@jude: On Thursday, when I came in, there was a car mark in the lane behind the garden, and the frost hadn’t filled it. It may have been anyone’s. I’d prefer that it was anyone’s.' }] },
        cornelia: { label: 'Miss Thrale', nouns: 'miss thrale, cornelia, cornelia thrale, her, employer', rules: [
          { if: 'ch>=5', say: '@jude: She’s left me the camera. There’s a card tied on it. It says, ‘Mr. Okafor: point it at something alive.’ I’m considering what.' },
          { say: '@jude: She advertised for a photographer who could stand on one leg. I thought it was a joke, and then I saw the workshop. For two years she called me Mr. Okafor, and paid me on the Friday, and corrected my apostrophes. I have been called a good many things in this country. I liked Mr. Okafor.' }] },
        home: { label: 'Home', nouns: 'home, onitsha, nigeria, mother, family, brothers, sisters, letter', rules: [
          { say: '@jude: Onitsha, on the Niger. I’m the eldest of six. My father keeps the ferry accounts, and my mother keeps my father. I write to her every Sunday.\nHe looks at the clock.\n@jude: Today is the first Sunday I haven’t known what to put.' }] },
        others: { label: 'The others', nouns: 'nora, nora teale, everett, ezekiel, philippa, mrs everett, harlan, rosalind, others, everybody, household, family', rules: [
          { say: '@jude: Miss Teale believes I don’t know that she knows about the peaches. Mr. Thrale is a very honest chess player: he tells me when I’ve missed something. And Mrs. Thrale I met at the bus stop at four in the morning, fast asleep. I thought it best to go on talking until we got home.' }] }
      },
      shows: {
        powder: [{ if: '!clue:c_powder', do: 'run:judepowder' }, { say: '@jude: I’ve told you. Don’t taste it.' }],
        filmcan: { say: '@jude: The trays are ready.\nHe has moved away from them, to leave you room.\n@jude: I’d rather not be the one.' },
        prints: { say: '@jude: Yes, those are mine. Is one of them out of focus?\nHe takes them from you quickly and looks.\n@jude: No. Good.' },
        strip: [{ if: 'solved:reel', say: '@jude: I’ve seen it. You were running it, and I turned around. I ought not to have turned around.' }, { say: '@jude: It’s for the viewer, there. Turn the crank slowly. They’re five minutes apart.' }],
        tinychair: { say: '@jude: That one isn’t in my photographs.\nHe looks at it closely, and then at you.\n@jude: At twenty-five past six it had three legs, and she was sorting through a jar for the fourth.' },
        busticket: { say: '@jude: You may keep it. I’ve written down the number.' },
        photo38: { say: '@jude: He moved. What a pity. It’s otherwise a very well exposed negative.' },
        wednesday: { say: '@jude: Wednesday, ten past nine at night. She asked for it to be the first thing on the roll. She said, ‘He’s done. That’s everybody.’ I didn’t ask who.' },
        '*': { say: 'He looks at it as if it might have a label on it.\n@jude: I would only be guessing. I try not to do it in front of people.' }
      },
      unknown: [{ say: '@jude: I don’t know. I’d like to tell you something, but it would only be an opinion.' }],
      bye: '@jude: The door, please. Quickly.'
    }
  };
  Object.keys(S.npcs).forEach(function (id) { S.npcs[id].about = ABOUT[id]; S.npcs[id].suspect = true; });
  // on Monday the doctor waits until the class has been told; after that he answers everything
  (function (T) {
    var wait = ['@grieve: Not yet. You first. Then ask me anything you like.\nHe says it the way he’d tell somebody not to sit up.',
      '@grieve: You have it all there. I can see that you have.\nHe nods at the little house, as if it had put its hand up.',
      '@grieve: Tell them, not me.\nThe thin trooper in front has begun to write that down.',
      '@grieve: Go on. You’re on time, you know. She’d have been unbearable about it.'];
    Object.keys(T).filter(function (k) { return T[k].rules && k !== 'l'; }).forEach(function (k, i) { T[k].rules.unshift({ if: 'ch=4 !solved:th_murder', say: wait[i % wait.length] }); });
  })(S.npcs.grieve.topics);

  // ================================================================ CLUES (the case board)
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  S.clues = {
    'person:pike': person('pike', 'Chief of Police. Has until nine on Monday to sign. Signed for Rosalind too, in 1938, where there was a line.'),
    'person:grieve': person('grieve', 'The medical examiner, and everybody’s doctor. Came to Sunday supper for nine years. Folds things.'),
    'person:nora': person('nora', 'The housekeeper. Counts. Heard a thump, and then glass, at ten on Thursday.'),
    'person:ezekiel': person('ezekiel', 'The carpenter. Built the library steps, and the long box. Rings the chapel bell.'),
    'person:everett': person('everett', 'The nephew. Harlan’s son. Was in the study on both nights.'),
    'person:philippa': person('philippa', 'Everett’s wife, these six years. Walks in her sleep. The Blue Room, straight under the workshop.'),
    'person:jude': person('jude', 'The photographer. Lodges in the cellar. Studies chemistry, Thursdays at seven.'),
    // the opening
    c_ask: { title: 'Somebody here', kind: 'word', icon: 'nut_letter', text: 'Cornelia’s letter: “I have asked somebody here to tell the truth, which is harder alone.” Thursday, at seven.' },
    c_little: { title: 'The little figure', kind: 'thing', text: 'In the model’s workshop a white-haired figure lies on the floor, on her side, with her skirt straightened. Cornelia can’t have put her there.' },
    c_hollow: { title: 'The empty hollow', kind: 'thing', text: 'The box of figures has a hollow for everybody she knew. One is empty: a man’s, tall, with something square cut into the felt beside his right hand.' },
    // ten o’clock, and what is wrong with it
    c_sum: { title: 'Ten o’clock', kind: 'time', icon: 'nut_report', npc: 'grieve', text: 'Dr. Grieve’s report: at 10:40 she was 98.1 degrees and the room was 64. A crash was heard at ten. So she died at ten.' },
    c_rate: { title: 'A degree and a half', kind: 'word', npc: 'grieve', text: 'Dr. Grieve: in an ordinary room, a body gives up about a degree and a half an hour.' },
    c_oven: { title: 'Like opening an oven', kind: 'word', npc: 'nora', text: 'Nora climbed to the workshop just after ten on Thursday. The heat came down the ladder to meet her.' },
    c_barn: { title: 'Cold as a barn', kind: 'word', npc: 'pike', text: 'Chief Pike came up a few minutes after Dr. Grieve, and found the window open and the workshop cold as a barn.' },
    c_crash: { title: 'A thump, and then glass', kind: 'time', npc: 'nora', text: 'Nora, counting spoons, as the chapel struck ten: a thump overhead, and then glass.' },
    c_marker: { title: 'A hundred and three', kind: 'thing', text: 'The workshop thermometer keeps a marker at the hottest it has been. Cornelia set it every evening at six. Since six on Thursday, the room has been 103 degrees.' },
    c_notch: { title: 'The notch', kind: 'word', npc: 'nora', text: 'Cornelia kept the damper shut to a notch, and the workshop at 65. Nora carried up a full scuttle on Thursday morning. It should have lasted the week.' },
    c_coalbox: { title: 'The empty coal box', kind: 'thing', text: 'The box in the Blue Room is filled on Thursdays, and the fire there is never lit. It’s empty, and there’s coal dust from it to the door.' },
    c_candles: { title: 'The little candles', kind: 'thing', text: 'Two wax candles in the model’s dining room have softened and bowed right over. It hasn’t been candle-melting weather since August.' },
    c_fingers: { title: 'One at a time', kind: 'word', npc: 'pike', text: 'At twenty to eleven on Thursday Cornelia’s hand was stiff around a tiny chair. Dr. Grieve opened her fingers one at a time. It isn’t in his report.' },
    c_table: { title: 'On a hand', kind: 'word', icon: 'nut_note', text: 'Cornelia’s card: “Warm and loose: under three hours. Warm and stiff: three to eight.” Hers was warm, and stiff.' },
    c_steps: { title: 'The library steps', kind: 'thing', text: 'The steps glide on casters when they’re empty. With somebody’s weight on them they grip the floor. They’d have to be picked up by one side.' },
    c_grip: { title: 'They don’t slip', kind: 'word', npc: 'ezekiel', text: 'Ezekiel built the library steps. A bull couldn’t roll them with somebody on the tread. A grown man could take them by the side and heave.' },
    c_pot: { title: 'The dry burner', kind: 'thing', text: 'The spirit burner under Cornelia’s glue has burned itself out, and the brush has set in the pot. She always washed her brushes.' },
    c_burns: { title: 'Three-quarters of an hour', kind: 'word', npc: 'ezekiel', text: 'A full burner lasts forty-five minutes under a glue pot, and not a minute more.' },
    c_burner: { title: 'Half past six', kind: 'time', npc: 'jude', text: 'Jude lit the burner under the glue at 6:30 on Thursday, and ran for the 6:40 bus. He was back at 9:40.' },
    // the seven
    c_woods: { title: 'Basswood and cherry', kind: 'thing', text: 'The plate on the model: “Basswood: as seen. Cherry: as reasoned.” Nearly all of it is pale basswood. A few things are bare red cherry.' },
    d_clock: { title: 'The clock', kind: 'time', text: 'In the model the hall clock says twenty to nine. In the house it says a quarter to eleven. The little hands are cherry.' },
    d_rail: { title: 'The rail', kind: 'thing', text: 'In the model the landing rail is broken, outward, over the hall. In the house it’s whole, with three balusters newer than the rest. The broken pieces are cherry.' },
    d_door: { title: 'The door', kind: 'thing', text: 'In the model there’s a door in the east wall of the upstairs passage. In the house there are only larkspurs. The little door is cherry.' },
    d_photo: { title: 'The picture over the mantel', kind: 'thing', icon: 'nut_photo', text: 'In the model a photograph hangs over the dining room mantel: a woman and a man, by a lake. In the house it’s a looking-glass, with the photograph shut up behind it. The little frame is cherry.' },
    d_chair: { title: 'The wicker chair', kind: 'thing', text: 'In the model the wicker chair looks out at the garden. In the house it has been turned to face the kitchen telephone. The little chair is basswood.' },
    d_lamp: { title: 'The bedside lamp', kind: 'thing', text: 'In the model Philippa’s lamp is on the left of the bed. In the house it’s on the right, with a fresh chip out of the chimney. The little lamp is basswood.' },
    d_damper: { title: 'The damper', kind: 'thing', text: 'In the model the workshop stove is shut to a notch and the scuttle is full. In the house the damper is wide open and the scuttle empty. The little stove is basswood.' },
    // the room in the wall
    c_windows: { title: 'Five windows', kind: 'thing', text: 'From the drive there are five windows upstairs. Two have painted shutters, and belong to no room you’ve been in.' },
    c_feet: { title: 'Eleven feet', kind: 'thing', text: 'Cornelia’s pencil, on the baseboard of the passage: “Outside, 40 ft. Inside, 29 ft. Eleven.” Her brother had told her that the end room was taken out, for damp.' },
    c_keys: { title: 'The fourteenth key', kind: 'thing', icon: 'nut_key', text: 'Nora has carried fourteen keys since she was twenty-three. The house has thirteen doors. Cornelia borrowed the odd one in the spring.' },
    c_room: { title: 'Rosalind’s room', kind: 'thing', text: 'Behind the larkspurs: a bedroom shut up since October 1938, with everything in it exactly where she left it.' },
    // 1938
    c_fell: { title: 'Rosalind, 1938', kind: 'time', text: 'Rosalind Thrale, thirty-six, Cornelia’s young sister. Fell on the stairs on October 14, 1938, they say, and stopped the clock at a quarter to eleven.' },
    c_news: { title: 'The Sentinel, 1938', kind: 'time', icon: 'nut_news', text: 'Rosalind Thrale, a fall, a quarter to eleven, certified by Dr. L. Grieve. And her brother Harlan spoke at the Grange at nine, delayed by a flat tire, and was still there, over pie, at a quarter to eleven.' },
    c_strike: { title: 'It struck eight last', kind: 'time', text: 'The hands of the hall clock can be pushed. The strike keeps its own count. Lifted, it struck nine: so the last hour it had struck was eight.' },
    c_hands: { title: 'The hands of the clock', kind: 'word', npc: 'nora', text: 'Nora turned them. Harlan came home at a quarter past eleven and had her push the clock on from twenty to nine to a quarter to eleven.' },
    c_heard: { title: 'What Nora heard', kind: 'time', npc: 'nora', text: 'October 14, 1938, twenty to nine. There were four of them in the house. A crack of wood, and the whole hall shook, and the clock stopped. Harlan told her to stay in the kitchen.' },
    c_outward: { title: 'Broken outward', kind: 'thing', icon: 'nut_baluster', text: 'One of the old balusters from the landing. The splinters are long on the side that faced the drop. Something heavy went through it, going out.' },
    c_papered: { title: 'One strip wrong', kind: 'word', npc: 'ezekiel', text: 'Ezekiel mended the rail and papered over Rosalind’s door, the Monday after, before Cornelia got home from Boston. Harlan told her the room had been taken out. Ezekiel hung one strip half an inch wrong, on purpose, in case anybody looked.' },
    c_stayed: { title: 'Stay where you are', kind: 'word', npc: 'everett', text: 'Everett was in the study with the door ajar. He heard his father’s voice and Rosalind’s on the landing, and then the rail. His father put his head in: “Stay where you are, Everett.” He did.' },
    c_mud: { title: 'Four clean tires', kind: 'word', npc: 'ezekiel', text: 'Ezekiel looked at Harlan’s car, going home from the Grange in 1938. There was the same dust on all four tires. Nobody had changed one.' },
    c_packed: { title: 'Two tickets', kind: 'thing', text: 'Rosalind’s trunk was half packed. In the lid are two tickets to Montreal for Monday the 17th of October, 1938.' },
    c_trust: { title: 'Her money', kind: 'word', icon: 'nut_unfinished', text: 'Rosalind’s last letter: “I shall ask him for my money at the same time and get both screams over at once… I want it accounted for by Monday.”' },
    c_spent: { title: 'Sixty-one thousand', kind: 'word', npc: 'everett', text: 'Harlan had already spent Rosalind’s money, in 1933, keeping the bank open. Everett is paying it back at thirty-one dollars a week.' },
    c_ring: { title: 'L. to R.', kind: 'thing', icon: 'nut_ring', text: 'Rosalind’s ring, sewn into the hem of her sampler: a knot with two loops, and inside it “L. to R. 1938.”' },
    c_cert: { title: 'The first certificate', kind: 'time', icon: 'nut_cert', text: 'Rosalind Thrale: fell on the stairs, 10:45 p.m., accident. L. Grieve, M.D. Countersigned, Sgt. W. Pike. In the 10:45, the pen has gone through the paper.' },
    c_lg: { title: 'L.G., 200', kind: 'thing', icon: 'nut_ledger', text: 'Harlan’s private ledger: two hundred dollars every quarter day to L.G., from October 1938 until Everett stopped it last year.' },
    c_L: { title: 'L.', kind: 'word', npc: 'grieve', text: 'Lionel Grieve was engaged to Rosalind Thrale. He signed for her at a quarter to eleven, and never told anybody. “I expect I wasn’t at my best.”' },
    // who, where
    c_company: { title: 'Company at seven', kind: 'word', npc: 'nora', text: 'Cornelia had Nora lay one place on Thursday: “Company at seven.” Nora thought that was you. But you’d wired that you couldn’t come till Sunday.' },
    c_toll: { title: 'Worcester, 29 minutes', kind: 'time', icon: 'nut_calls', text: 'Nora’s call book: she was on the telephone to her sister Cora from 6:52 to 7:21 on Thursday, as she is every Thursday.' },
    c_bell: { title: 'Forty strokes', kind: 'time', icon: 'nut_bell', text: 'Ezekiel’s bell book: he rang for evening prayer at seven sharp on Thursday, forty strokes, with the Reverend Sayles in the chapel.' },
    c_wire: { title: 'Filed 7:04', kind: 'time', icon: 'nut_receipt', text: 'A telegraph receipt from the depot, twenty-five minutes’ walk away: filed by Everett Thrale at 7:04 p.m. on Thursday.' },
    c_refused: { title: 'Not mine to sell', kind: 'word', npc: 'everett', text: 'Everett didn’t go for a walk. He went to wire the collector: OFFER DECLINED THEY ARE NOT MINE TO SELL.' },
    c_offer: { title: 'Thirty thousand dollars', kind: 'word', icon: 'nut_offer', text: 'Abner Voss, of Boston, offered Everett thirty thousand dollars for Cornelia’s models, and wanted to hear by Friday the 7th.' },
    c_practice: { title: 'I’ve had practice', kind: 'word', npc: 'everett', text: 'Everett was in the study at ten on Thursday, in the dark. He heard something fall, and then glass, and stayed where he was.' },
    c_bus: { title: 'The 6:40 bus', kind: 'time', icon: 'nut_ticket', text: 'Jude’s ticket, punched for the 6:40 on Thursday. He was in class at the State College from 6:58.' },
    c_flat: { title: 'Another flat tire', kind: 'time', icon: 'nut_program', text: 'The supper program: Dr. Grieve was due at 7:30 on Thursday to say the grace. Pike’s pencil: “Lionel late, flat tire.”' },
    c_cuffs: { title: 'Black cuffs', kind: 'word', npc: 'pike', text: 'Chief Pike was at the Odd Fellows hall from five o’clock on Thursday. Dr. Grieve walked in at ten to eight, in evening clothes, with his cuffs black.' },
    c_bow: { title: 'The paper bow', kind: 'thing', icon: 'nut_bow', text: 'A peppermint paper folded into a little bow, on the garden room floor, by the left foot of the wicker chair.' },
    c_folds: { title: 'The doctor’s fingers', kind: 'thing', npc: 'grieve', text: 'Dr. Grieve folds his peppermint papers into bows while he talks. He doesn’t look at them once.' },
    c_swept: { title: 'Wednesday’s floor', kind: 'time', npc: 'nora', text: 'Nora swept the garden room on Wednesday, on her knees. Whatever is on that floor has come since.' },
    c_powder: { title: 'The blue paper', kind: 'thing', icon: 'nut_powder', npc: 'jude', text: 'Philippa’s powders are white. Thursday’s was blue: “Thurs., at six. L.G.” Jude says that it held two people’s worth of sleep.' },
    c_ribbon: { title: 'The ribbon', kind: 'thing', text: 'Philippa ties her ankle to the bed. The ribbon hasn’t been cut or broken. It was untied, by somebody good with ribbons.' },
    c_putbed: { title: '“I put her to bed”', kind: 'word', npc: 'philippa', text: 'Philippa dreamed on Thursday that she went up to say good night, and Cornelia had gone to sleep on the floor, so she put her to bed.' },
    c_sliver: { title: 'A sliver of lamp glass', kind: 'thing', icon: 'nut_glass', text: 'Under the workshop table: a curved sliver of smoked glass. It fits the chip in the chimney of the lamp in the Blue Room.' },
    c_watch: { title: 'Her watch', kind: 'thing', text: 'Cornelia’s watch stands on an easel on the model’s table, facing the camera. She was putting a clock in a photograph. Jude says there was no film.' },
    // last Thursday
    c_set: { title: 'The crooked leg', kind: 'time', icon: 'nut_chair', text: 'The glue on the tiny chair was still soft when it went crooked. Lit at 6:30, ready at 6:50, cold from 7:15: she was stopped between ten to seven and twenty-five to eight.' },
    c_dream: { title: 'What Philippa saw', kind: 'word', npc: 'philippa', text: 'At ten, asleep, she carried her lamp up to the workshop, found Cornelia already lying there, with stiff fingers, laid the little figure down to match, and dropped the lamp. Earlier, a man in evening clothes had carried out her coal box.' },
    c_wednesday: { title: 'The last tick', kind: 'time', icon: 'nut_wednesday', text: 'Wednesday’s photograph of the figure box, full. The last hollow holds a tired man with a black bag. The last tick on the lid is his.' },
    c_hand: { title: 'Five past seven', kind: 'time', icon: 'nut_strip', text: 'In the film, in the looking-glass of the little Blue Room, at five past seven on Thursday: a man’s hand, in a white cuff, with a ring on the little finger.' },
    c_jump: { title: 'Ten past seven', kind: 'time', icon: 'nut_strip', text: 'In the film, between five past seven and ten past, the whole table is knocked sideways by an inch.' },
    c_fire: { title: 'A quarter past seven', kind: 'time', icon: 'nut_strip', text: 'In the film, from a quarter past seven, firelight on the little roof, brighter in every frame. And then the wax candles begin to lean.' },
    c_alibis: { title: 'Everybody but one', kind: 'time', text: 'At ten on Thursday nobody in the house could say where they were. At five past seven every one of them can, and Chief Pike as well. Dr. Grieve can’t.' },
    c_burnt: { title: 'A burned card', kind: 'word', icon: 'nut_burnt', text: 'In the ash pan of the workshop stove, in Cornelia’s hand: “…at seven on Thursday, and bring 1938 with y…”' },
    c_eight: { title: 'Eight minutes past', kind: 'time', npc: 'grieve', text: 'Dr. Grieve: “Eight minutes past. I looked at my watch. One does.”' },
    c_sunday: { title: 'The other chair', kind: 'word', npc: 'nora', text: 'Your wire came on Wednesday. Cornelia read it, went straight upstairs, and started another chair. It says SUN. underneath. It was yours.' },
    // lies
    lie_clock: { title: 'Nora’s thumb', kind: 'lie', npc: 'nora', text: '“It was a quarter to eleven.” Her thumb went along her keys, one by one, and stopped at the tag with no key.' },
    lie_door: { title: 'Ezekiel’s pipe', kind: 'lie', npc: 'ezekiel', text: '“Never was a door there.” He looked for the answer in the bowl of an empty pipe.' },
    lie_walk: { title: 'Everett’s blotter', kind: 'lie', npc: 'everett', text: '“I went for a walk.” He squared the blotter to the edge of the desk. It was square already.' },
    lie_camera: { title: 'Jude’s spectacles', kind: 'lie', npc: 'jude', text: '“There was no film in it.” He took off his spectacles and polished them. They were perfectly clean.' },
    lie_figure: { title: 'The doctor’s ring', kind: 'lie', npc: 'grieve', text: '“She never got around to me.” He turned the ring on his little finger halfway around and back, like a man making sure of a lock.' }
  };

  // ================================================================ PUZZLES
  // the figures out of the cigar box: drawn by the art file, with plain ones to fall back on
  var DOLLS = {
    cornelia: ['Cornelia', { c: '#8f8b84', skirt: 1, bun: 1, hair: '#eeebe4', specs: 1 }], rosalind: ['Rosalind', { c: '#4d8a63', skirt: 1, bun: 1, hair: '#b4532f' }],
    harlan: ['Harlan', { c: '#3b3a40', hair: '#9a9791', beard: 1 }], everett: ['Everett', { c: '#8a6846', hair: '#c9a56a' }], nora: ['Nora', { c: '#7c828c', skirt: 1, apron: 1, bun: 1, hair: '#8d8b88' }],
    ezekiel: ['Ezekiel', { c: '#a4483c', apron: 1, hair: '#efece6', beard: 1 }], philippa: ['Philippa', { c: '#a9c3dc', skirt: 1, hair: '#4a3428' }], jude: ['Jude', { c: '#efece4', skin: '#6e4a34', hair: '#1f1b19', specs: 1 }],
    grieve: ['Dr. Grieve', { c: '#2f3440', hair: '#8f8f90' }], pike: ['Pike', { c: '#3d557e', hair: '#a5a29c', hat: 'wide', hatc: '#6d6a5c' }], you: ['You', { c: '#b99a6b', hair: '#5a4636', hat: 'wide', hatc: '#7a5f3e' }],
    boy: ['The boy', { c: '#5b86b0', hair: '#c58a3f' }], cook: ['The cook', { c: '#b98a9c', skirt: 1, apron: 1, bun: 1, hair: '#6d4a2c' }], grocer: ['The grocer', { c: '#6f8a5c', hair: '#3f3328', apron: 1 }]
  };
  function figures(ids) {
    return ids.split(' ').map(function (id) { return drawn({ id: id, label: DOLLS[id][0], doll: DOLLS[id][1] }, { svg: ['person', id] }); });
  }
  // the house cut open (keepers-art-nutshell.js draws the rooms in these same places)
  var ROOMS_CUT = [
    { id: 'workshop', x: 124, y: 16, w: 112, h: 54, label: 'The workshop' },
    { id: 'blue', x: 14, y: 78, w: 104, h: 54, label: 'The Blue Room' }, { id: 'landing', x: 122, y: 78, w: 57, h: 54, label: 'The landing' }, { id: 'passage', x: 181, y: 78, w: 57, h: 54, label: 'The passage' }, { id: 'ros', x: 242, y: 78, w: 104, h: 54, label: 'Rosalind’s room' },
    { id: 'garden', x: 14, y: 140, w: 62, h: 56, label: 'The garden room' }, { id: 'dining', x: 80, y: 140, w: 66, h: 56, label: 'The dining room' }, { id: 'hall', x: 150, y: 140, w: 62, h: 56, label: 'The hall' }, { id: 'study', x: 216, y: 140, w: 62, h: 56, label: 'The study' }, { id: 'kitchen', x: 282, y: 140, w: 64, h: 56, label: 'The kitchen' },
    { id: 'cellar', x: 216, y: 204, w: 130, h: 50, label: 'The cellar' }
  ];
  // One room twice: the photograph of the little one, and the big one. The two are drawn from the same scene.
  var FLIP = {
    hall: [184, 44, 28], landing: [237, 143, 38], passage: [275, 106, 42], dining: [165, 43, 34], garden: [167, 119, 36], blueroom: [110, 96, 26, 254], workshop: [298, 96, 38]
  };
  function compare(room, title, label, say, spots) {
    var f = FLIP[room];
    return drawn({
      kind: 'film', title: title, w: 360, h: 200, fps: 1.6, labels: ['The model, Thursday', 'The house, tonight'],
      prompt: 'The photograph of the little room, and the room itself. Go from one to the other, and tap the thing that changes.',
      startText: spots ? 'Run it, and watch for the thing that can’t keep still. Find it in one picture, and then in the other.' : 'Run it, and watch for the thing that can’t keep still.', missText: 'The same in both.',
      spots: spots || [{ from: 0, to: 1, x: f[0], y: f[1], r: f[2], label: label, say: say }], doneText: 'They don’t agree.'
    }, { frames: function () { return [pic('room', room, 'model'), pic('room', room, 'house')]; } });
  }
  var COUNT = {
    1: 'That’s one.',
    2: 'That’s two.',
    3: 'Three.',
    4: 'That’s four, and four is all she promised you. But there are photographs you haven’t held up yet; and you can hear exactly how she’d say your name if you stopped here.',
    5: 'Five.\nYou stop with your pencil on the page, and count them again from the top. Five. Her card says four.\nCornelia Thrale could count.',
    6: 'Six. You’ve stopped being surprised and started being careful.',
    7: 'Seven. That’s every room there is, and every one of the photographs that you can find a room for.\nFour that she knew about when she wrote the card. And three that she didn’t.'
  };
  function counted(ctx) { ctx.act('count:diff'); var t = COUNT[ctx.S.counts.diff]; if (t) ctx.say(t); }
  function differs(clue, say) { return { do: function (ctx) { ctx.act('clue:' + clue + ' sfx:pin'); counted(ctx); }, say: say }; }

  // who L. was: as much of it as the player has put together by then
  var WHO_L = [
    { if: 'clue:c_ring clue:c_lg', say: 'There’s a ring in your pocket: L. to R. There’s an L.G. in Harlan’s book, and his name is Lionel.' },
    { if: 'clue:c_ring', say: 'There’s a ring in your pocket: L. to R. And the name that goes with the three figures is L. Grieve, M.D., and the L. is for Lionel.' },
    { say: 'L. Grieve, M.D., it’s signed. The rest of it is a very clear hand.' }];

  S.puzzles = {
    // ------------------------------------------------ the opening: how a model is read
    study1: {
      title: 'Study No. 1: the pantry',
      spec: drawn({
        kind: 'diorama', w: 360, h: 220, title: 'Study No. 1: the pantry',
        prompt: '“At four o’clock a jar of plum jam broke in this pantry. Put all three people where they were when it broke. (You had this in 1941. You put the boy out of the window.) C.T.”',
        zones: [
          { id: 'top', x: 20, y: 6, w: 92, h: 56, label: 'On top of the cupboard', floor: 58 },
          { id: 'window', x: 150, y: 26, w: 66, h: 58, label: 'Out of the window' },
          { id: 'stool', x: 128, y: 98, w: 54, h: 62, label: 'On the stool', floor: 158 },
          { id: 'floor', x: 186, y: 140, w: 66, h: 66, label: 'By the jam' },
          { id: 'door', x: 256, y: 62, w: 48, h: 140, label: 'Behind the kitchen door', floor: 196 },
          { id: 'step', x: 312, y: 96, w: 46, h: 112, label: 'On the back step', floor: 184, scale: 0.92 }
        ],
        pieces: figures('boy cook grocer'),
        answer: { boy: 'top', cook: 'door', grocer: 'step' }, say: 'The cook, listening. The grocer, waiting to be paid. And the boy, on top of the cupboard, keeping very still. Nobody looks up.',
        check: 'That’s how it was', startText: 'Look first. Then take the people out of the box.', doneText: 'You looked up.'
      }, { svg: ['pantry'] }),
      hints: [
        'It’s all in the picture. The grocer has left his crate and his cap somewhere, and somebody’s shoes are showing under a door.',
        'There’s a cobweb across the window, so nobody has gone out that way. The boy’s jammy footprints go to the stool, and don’t come back. The handprints go on from there.',
        'The boy is on top of the cupboard; the cook is behind the kitchen door; the grocer is on the back step.'
      ],
      solve: { do: 'give:loupe give:tinypick give:instructions sfx:click', say: 'Something in the base of the pantry goes click, and a drawer comes out{fx:drawer} that you’d have sworn was only a molding. She never could give anybody a thing without making it a little difficult.\nIn the drawer, on green felt: a jeweler’s loupe, a steel pick no longer than an eyelash, and a card, covered on both sides in small upright writing.\n“Good,” it begins. “You looked up. Now do mine.”' }
    },
    // ------------------------------------------------ chapter one: seven differences
    b_hall: {
      title: 'The hall, twice', spec: compare('hall', 'The front hall', 'The clock', 'The model says twenty to nine. The house says a quarter to eleven.'),
      hints: ['The coats are the same, and the tiles. What in this room ought to move, and doesn’t?', 'Look at the tall clock at the foot of the stairs, first in one picture and then in the other.', 'Tap the face of the tall clock.'],
      solve: differs('d_clock', 'You go from the photograph to the clock, and from the clock to the photograph. In the model it’s twenty to nine. In the house it’s a quarter to eleven, and has been for nine years.\nThe little hands are red. It isn’t paint. It’s cherry wood.')
    },
    b_landing: {
      title: 'The landing, twice', spec: compare('landing', 'The landing', 'The rail', 'In the model it’s broken. In the house you could lean on it.'),
      hints: ['What on a landing would matter most, if it weren’t the same?', 'It isn’t the window and it isn’t the carpet. Follow the rail along.', 'Tap the middle of the rail.'],
      solve: differs('d_rail', 'In the model there’s a gap in the rail as wide as a person. The ends of the wood are snapped, and point outward, over the drop.\nYou get down on your knees by the big one, with your lamp held low. It’s perfect. It’s so perfect that it takes you a minute: three of the balusters are a shade lighter than the rest.')
    },
    b_passage: {
      title: 'The passage, twice', spec: compare('passage', 'The upstairs passage', 'A door', 'In the model there’s a door in the east wall. In the house there are larkspurs.'),
      hints: ['Count the ways out of the little passage. Then count them in the big one.', 'It’s on the east side, on the right.', 'Tap the wall on the right, where the little door is.'],
      solve: differs('d_door', 'There’s a door in the photograph. It’s red, and it’s shut, and it has a lock you could cover with a lentil.\nYou lower the photograph. Larkspurs. You put your hand flat on them. You couldn’t say why you snatch it back.')
    },
    b_dining: {
      title: 'The dining room, twice', spec: compare('dining', 'The dining room', 'The picture over the mantel', 'In the model it’s a photograph of two people. In the house it’s a looking-glass.'),
      hints: ['The table’s the same. The one place laid is the same. Look at the walls.', 'What’s over the mantel? In the house, you are.', 'Tap the frame over the mantel.'],
      solve: differs('d_photo', 'In the model there’s a photograph over the mantel. You can’t make out who: two people, some water. It’s in a cherry frame. In the house it’s a looking-glass, in a frame of exactly the same size.\nWho’d take down a photograph and put up a mirror? Somebody who wanted the nail used.')
    },
    b_garden: {
      title: 'The garden room, twice', spec: compare('garden', 'The garden room', 'The wicker chair', 'In the model it looks at the garden. In the house it looks into the kitchen.'),
      hints: ['Never mind the ferns. They were dead in both.', 'If you sat down in this room, what would you be looking at?', 'Tap the wicker chair.'],
      solve: differs('d_chair', 'It’s the chair. In the model it looks out at the garden. In the house it’s been picked up and turned right around, with its back to the garden, toward the inner door.\nYou check the photograph again. The little chair isn’t cherry. It’s only basswood, and thread.')
    },
    b_blue: {
      title: 'The Blue Room, twice', spec: compare('blueroom', 'The Blue Room', 'The lamp', '', [
        { from: 0, to: 0, x: FLIP.blueroom[0], y: FLIP.blueroom[1], r: FLIP.blueroom[2], label: 'The lamp, in the model', say: 'To the left of the bed.' },
        { from: 1, to: 1, x: FLIP.blueroom[3], y: FLIP.blueroom[1], r: FLIP.blueroom[2], label: 'The lamp, in the house', say: 'To the right of the bed.' }
      ]),
      hints: ['The bed’s the same, and the washstand. Something has changed sides.', 'If you woke in the night in that bed, which hand would you put out?', 'Tap the lamp beside the bed: once in the model’s picture, where it’s on the left, and once in the house’s, where it’s on the right.'],
      solve: differs('d_lamp', 'The lamp has changed sides. In the model it’s on the left of the bed, and in the house it’s on the right. When you bend to look at the big one, there’s a chip out of the rim of the chimney, clean and new.\n“Is it wrong?” says Philippa. “I knew something was wrong.”\nThe little lamp is basswood, like the bed.')
    },
    b_stove: {
      title: 'The workshop, twice', spec: compare('workshop', 'The workshop', 'The stove', 'In the model the damper is shut and the scuttle is full. In the house the damper’s open, and there isn’t a crumb of coal.'),
      hints: ['The bench is the same, and the shelves. What in this room might somebody have wanted to change in a hurry?', 'Look at the corner with the pipe in it.', 'Tap the stove.'],
      solve: differs('d_damper', 'In the model the damper on the little stove is shut to a notch, and there’s a full scuttle beside it: real coal, crushed. In the workshop the damper is wide open. The scuttle is empty, down to the dust.\nShe set that at ten past six on Thursday. She was cold every winter of her life sooner than open that damper.')
    },
    // two small accounts: how a deduction is put together
    th_stove: {
      title: 'The warm room',
      spec: {
        kind: 'deduce', seed: 11, title: 'The warm room', prompt: 'What was done to the workshop on Thursday night? Tap a gap, then tap the words that belong in it.',
        lines: ['On Thursday evening somebody opened {damper} and burned {coal}, all at once, so that when the doctor came {warm}.', 'So his arithmetic is no good. She could have died {when}; and what Nora heard at ten was {ten}.'],
        blanks: { damper: { t: 'what', a: 'damper' }, coal: { t: 'what', a: 'coal' }, warm: { t: 'why', a: 'warm' }, when: { t: 'when', a: 'before' }, ten: { t: 'did', a: 'other' } },
        words: [
          { id: 'damper', text: 'the stove damper', t: 'what' }, { id: 'coal', text: 'a week’s coal', t: 'what' }, { id: 'glue', text: 'the glue pot', t: 'what' }, { id: 'plans', text: 'the plan drawer', t: 'what' },
          { id: 'warm', text: 'she would still be warm', t: 'why' }, { id: 'dry', text: 'the glue would be dry', t: 'why' }, { id: 'smoke', text: 'nobody would smell smoke', t: 'why' },
          { id: 'before', text: 'long before ten', t: 'when' }, { id: 'after', text: 'after midnight', t: 'when' }, { id: 'exact', text: 'at ten exactly', t: 'when' },
          { id: 'other', text: 'something else falling', t: 'did' }, { id: 'her', text: 'Cornelia falling', t: 'did' }, { id: 'bell', text: 'the chapel bell', t: 'did' }
        ],
        doneText: 'Ten o’clock is only the hour that something was dropped.'
      },
      hints: ['What’s different about the stove, and what’s missing from the scuttle?', 'A body cools in a cold room. In a room at a hundred and three it hardly cools at all.', 'Somebody opened the stove damper and burned a week’s coal, so that she would still be warm. She could have died long before ten; and what Nora heard was something else falling.'],
      solve: { do: 'sfx:reveal', say: 'You lay it out on the back of an envelope, and it holds.\nNobody warms a room to a hundred and three for comfort. Somebody warmed it so that a thermometer would tell a lie, and tell it in the voice of a decent man who trusted it.\nSo there is no ten o’clock. It’s only the hour that something was dropped. She could have been lying here for hours.\nAnd you don’t do that for a fall.' }
    },
    th_nights: {
      title: 'Two nights',
      spec: {
        kind: 'deduce', seed: 5, title: 'Two nights', prompt: 'Seven differences. Which belong to last Thursday, and which are older?',
        lines: ['Cornelia set the model at six on Thursday. After that, somebody moved {a}, {b} and {c}.', 'She never saw the other four. She reasoned them out, in cherry; and the house has been lying about them since {year}, when {who} died.'],
        blanks: { a: { t: 'what', a: ['chair', 'lamp', 'damper'] }, b: { t: 'what', a: ['lamp', 'damper', 'chair'] }, c: { t: 'what', a: ['damper', 'chair', 'lamp'] }, year: { t: 'when', a: 'y38' }, who: { t: 'who', a: 'ros' } },
        words: [
          { id: 'chair', text: 'the wicker chair', t: 'what' }, { id: 'lamp', text: 'the bedside lamp', t: 'what' }, { id: 'damper', text: 'the stove damper', t: 'what' },
          { id: 'clock', text: 'the hall clock', t: 'what' }, { id: 'rail', text: 'the landing rail', t: 'what' }, { id: 'door', text: 'the door in the passage', t: 'what' }, { id: 'photo', text: 'the picture over the mantel', t: 'what' },
          { id: 'y31', text: '1931', t: 'when' }, { id: 'y38', text: '1938', t: 'when' }, { id: 'y44', text: '1944', t: 'when' },
          { id: 'ros', text: 'Rosalind', t: 'who' }, { id: 'harlan', text: 'Harlan', t: 'who' }, { id: 'horse', text: 'Duchess the horse', t: 'who' }
        ],
        doneText: 'Two nights, and one house to keep them in.'
      },
      hints: ['The brass plate on the model says it: basswood for what she had seen, cherry for what she’d only reasoned.', 'What she had seen at six on Thursday was true at six on Thursday. So the basswood things were moved after that.', 'The wicker chair, the bedside lamp and the stove damper; since 1938, when Rosalind died.'],
      solve: { do: 'sfx:reveal', say: 'Basswood, as seen. A chair, a lamp and a damper: at ten past six on Thursday they were where the model has them, because she’d walked around and looked. Whoever moved them did it after that.\nCherry, as reasoned. A clock, a rail, a door and a photograph. She had never seen those. She had only lived for nine years in a house that didn’t add up, and measured it, and in the end she’d worked out what it would have to look like if everybody in it had told the truth.\nIt’s two different nights. And she was killed, you think, in one of them, for getting the other one right.' }
    },
    // ------------------------------------------------ chapter two: 1938
    tinylock: {
      title: 'A lock the size of a lentil', can: 'has:tinypick',
      spec: { kind: 'lockpick', title: 'A lock the size of a lentil', pins: [0.38, 0.72, 0.52, 0.27, 0.61], order: [3, 0, 4, 1, 2], tol: 0.085, prompt: 'Five pins, each thinner than a hair. One of them will be stiff. Lift that one till it holds, and find the next.', doneText: 'You remember to breathe.' },
      hints: ['Only one pin at a time will bind. Try each until you feel the stiff one, lift it to the line, and go on to the next.', 'The stiff one to begin with is the fourth. After that, the first.', 'Fourth, first, fifth, second, third.'],
      solve: { do: 'give:brasskey give:tinynews sfx:unlock', say: 'It opens. It doesn’t creak: she’d have thought of oiling it.\nBehind it is a room six inches deep, all in cherry wood, with a lamp burning in it. A brass bed. A trunk. A green dress on a hanger, cut from a scrap of silk. And lying across the bed like something that has dropped out of the sky is a key: not a little one. An ordinary door key, as long as your finger.\nThere’s a newspaper on the pillow. It’s the size of a stamp.' }
    },
    stamp: {
      title: 'A newspaper the size of a stamp', can: 'has:loupe',
      spec: drawn({
        kind: 'lens', w: 360, h: 250, zoom: 3, r: 58, at: [107, 68], title: 'A newspaper the size of a stamp', prompt: 'Move the loupe over the page. Find the three things that Cornelia Thrale would have underlined.',
        finds: [
          { id: 'cert', x: 66, y: 108, r: 22, label: '“A quarter to eleven. Certified by Dr. L. Grieve.”', say: 'By the clock. Whoever wrote it had only the clock.' },
          { id: 'grange', x: 180, y: 85, r: 18, label: '“Mr. Harlan Thrale spoke at nine, on Thrift.”', say: 'And was at table till a quarter to eleven, on his second piece of pie. There were two hundred people to say so.' },
          { id: 'tire', x: 180, y: 130, r: 18, label: '“He begged pardon for coming late: a flat tire.”', say: 'Late from where, it doesn’t say.' }
        ],
        markText: 'Underline it', missText: 'Very interesting to somebody.', startText: 'Move the loupe over the page, and underline what you find.', doneText: 'All in one night, and all on one page.'
      }, { svg: ['news'], under: ['newsUnder'] }),
      hints: ['There are two stories about the Thrales on the same page: one on the left, and one in the middle.', 'On the left, who signed, and for when. In the middle, when Harlan spoke, and why he was late.', 'Underline “certified by Dr. L. Grieve” in the left column; and in the middle column, “spoke at nine” and “a flat tire.”'],
      solve: { do: 'clue:c_news sfx:pin', say: 'The Alder Falls Sentinel, Saturday the fifteenth of October, 1938. Cornelia has set the type herself, with a needle.\nOn the left: Miss Rosalind Thrale, a fall on the stairs, a quarter to eleven, certified. In the middle: the Grange harvest supper, where Mr. Harlan Thrale spoke at nine o’clock and was still at the table, on his second piece of pie, at a quarter to eleven.\nHow fortunate, you think. How very fortunate for Mr. Harlan Thrale, that clock.' }
    },
    paper: {
      title: 'Where the larkspurs don’t meet', can: 'has:tracing',
      spec: drawn({
        kind: 'overlay', w: 340, h: 250, start: { x: 46, y: 28, r: 11 }, tol: { d: 7, r: 4 }, title: 'Where the larkspurs don’t meet', prompt: 'The wall, and her tracing of the pattern as it ought to be. Slide the red larkspurs over the blue ones until they fit.',
        startText: 'Drag the tracing to slide it. Its handle turns it.', doneText: 'They meet everywhere but along one line.'
      }, { base: ['wall'], top: ['wallTop'], reveal: ['wallDoor'] }),
      hints: ['Turn the tracing level first, by its handle. Then slide it.', 'Go by the tallest larkspur, on the left. Lay the red one exactly over the blue one.', 'Up and to the left, until every red flower on the left-hand side sits on a blue one.'],
      solve: { do: 'sfx:reveal set:line_found', say: 'Every red flower sits down on a blue one, all the way along the wall, until you get to one place; and there they miss, by half an inch, from the ceiling to the floor. Four strips farther on they meet again.\nYou take out your penknife, and look over your shoulder like a child, and slit the paper along the line. It goes up, and along, and down.\nThere’s a door. It was there the whole time, under the flowers, with its handle taken off. Behind the one larkspur that isn’t quite like its neighbors, you can feel a keyhole.' }
    },
    sampler: {
      title: 'What she left till last', can: 'has:sampler',
      spec: { kind: 'weave', title: 'What she left till last', ink: '#6d2b3c', palette: { '#': '#b8405a' },
        prompt: 'Rosalind’s counts, in pencil down the edges: how many red stitches together, and in what order, for each row and each column. Fill in what she left.',
        rows: ['.###...###.', '##.##.##.##', '#...###...#', '##..#.#..##', '.####.####.', '...##.##...', '.####.####.', '##..#.#..##', '#...###...#', '##.##.##.##', '.###...###.'],
        doneText: 'A knot with two loops.' },
      hints: ['Begin with the longest counts: in a row of eleven, five and five and a gap can only go one way.', 'It’s the same left and right, and the same top and bottom. What you know of one corner you know of all four.', 'It’s a knot with two loops: rows of 3 3, 2 2 2 2, 1 3 1, 2 1 1 2, 4 4, 2 2, and then the same again backward.'],
      solve: { do: 'give:rosring clue:c_ring sfx:reveal', say: 'You aren’t a neat worker, but it’s plain what it is. It’s a knot, with two loops: a lovers’ knot.\nYou turn the linen over to tie off the thread. There’s something hard in the hem. You pick out six stitches, and a ring drops into your hand, a plain gold one with the same knot cut into it.\nInside, for the loupe: “L. to R. 1938.”' }
    },
    d1938: {
      title: 'Twenty to nine',
      spec: drawn({
        kind: 'diorama', w: 360, h: 262, title: 'Friday, October 14, 1938', prompt: 'Twenty to nine. Put them where they were, when the clock stopped. Anybody who wasn’t in the house stays in the box.',
        zones: ROOMS_CUT, pieces: figures('rosalind harlan everett nora ezekiel cornelia philippa'),
        scenes: [{ id: 'n1938', label: 'Twenty to nine', answer: { rosalind: 'hall', harlan: 'landing', everett: 'study', nora: 'kitchen' }, say: 'One on the landing, one on the tiles, and two doors with somebody standing behind each of them.' }],
        check: 'Twenty to nine', startText: 'She has unhooked the little rail. Take the people out of the box.', doneText: 'Nobody in the house had to be told.'
      }, { svg: ['house', '1938'] }),
      hints: ['Who was in the house, and who wasn’t? Cornelia was in Boston. Ezekiel was at the Grange, putting out chairs. Philippa hadn’t met any of them yet.', 'Everett and Nora have both told you where they stayed. Rosalind stopped the clock. And somebody was standing where she fell from.', 'Rosalind in the hall, Harlan on the landing, Everett in the study, Nora in the kitchen. Nobody else.'],
      solve: { do: 'sfx:reveal', say: 'You set down the last of them, and take your hand away.\nYou’d expected it to look like a crime. It looks like a family. Everyone is where they usually were of an evening. There’s only the little piece of rail, hanging; and Rosalind, on the black tile and the white; and behind one door a man with a book, and behind the other a woman with a dishcloth, both looking at the handle.\nYou find you’ve moved the lamp back, so as not to shine it on their faces.' }
    },
    th_1938: {
      title: 'What happened to Rosalind',
      spec: {
        kind: 'deduce', seed: 21, title: 'What happened to Rosalind', prompt: 'The fourteenth of October, 1938. Say it, for once.',
        lines: ['At {time}, on the landing, {who} pushed Rosalind {how}, because {why}.', '{nora} turned {hands}, because she was told to; so that at the hour on the certificate he would be {where}.'],
        blanks: { time: { t: 'when', a: 't840' }, who: { t: 'who', a: 'harlan' }, how: { t: 'how', a: 'rail' }, why: { t: 'why', a: 'money' }, nora: { t: 'who', a: 'nora' }, hands: { t: 'what', a: 'clock' }, where: { t: 'where', a: 'grange' } },
        words: [
          { id: 't840', text: 'twenty to nine', t: 'when' }, { id: 't1045', text: 'a quarter to eleven', t: 'when' }, { id: 't9', text: 'nine o’clock', t: 'when' },
          { id: 'harlan', text: 'Harlan', t: 'who' }, { id: 'nora', text: 'Nora', t: 'who' }, { id: 'everett', text: 'Everett', t: 'who' }, { id: 'ezekiel', text: 'Ezekiel', t: 'who' },
          { id: 'rail', text: 'through the rail', t: 'how' }, { id: 'stairs', text: 'down the stairs', t: 'how' }, { id: 'window', text: 'out of the window', t: 'how' },
          { id: 'money', text: 'she had asked to see her money', t: 'why' }, { id: 'whistle', text: 'she couldn’t whistle', t: 'why' }, { id: 'dinner', text: 'she was late for dinner', t: 'why' },
          { id: 'clock', text: 'the hands of the clock', t: 'what' }, { id: 'key', text: 'the key in the door', t: 'what' }, { id: 'mirror', text: 'the picture to the wall', t: 'what' },
          { id: 'grange', text: 'at the Grange, eating pie', t: 'where' }, { id: 'study', text: 'in his study', t: 'where' }, { id: 'boston', text: 'in Boston', t: 'where' }
        ],
        doneText: 'It isn’t long, when you say it.'
      },
      hints: ['The clock stopped when she struck it. Not at the hour it says, but at the hour that it struck last, and a bit.', 'The rail broke outward. Harlan was on the landing. Her letter says what she meant to ask him for.', 'At twenty to nine Harlan pushed Rosalind through the rail, because she had asked to see her money. Nora turned the hands of the clock, so that he would be at the Grange, eating pie.'],
      solve: { do: 'sfx:hush', say: 'You say it out loud, to the model, because somebody ought to hear.\nHarlan Thrale has been dead for three years, and there’s nothing in it for the law. But you go down through the house and you tell them, one at a time, that you know; and one at a time they look up. It’s like watching people put down parcels.\nEach of them did one small thing. Nora turned a clock. Ezekiel hung a strip of paper. Everett stayed in a chair. Walter Pike signed where there was a line. Not one of them would have hurt her. That’s how it’s done.', then: [
        { if: 'held:cert38', say: 'And somebody else wrote three figures and pushed so hard that the pen went through.', then: WHO_L },
        { do: 'give:cert38', say: 'Pike is the last. He leans over, and opens the glove compartment{fx:folder}, and gives you the line to look at: a sheet of paper, with his name at the bottom. Above it somebody else wrote three figures, and pushed so hard that the pen went through.', then: WHO_L }] }
    },
    // ------------------------------------------------ chapter three: last Thursday
    glue: {
      title: 'Six ounces of water', can: 'has:tinychair',
      spec: { kind: 'pour', title: 'Six ounces of water', jugs: [{ cap: 7, have: 0, name: 'Soup can' }, { cap: 4, have: 0, name: 'Teacup' }], goal: { 0: 6 }, tap: true, drain: true, tapName: 'The kettle', drainName: 'The floor', color: '#c79a5a', unit: 'oz.',
        prompt: 'It has to be mixed the way she mixed it: six ounces of water to two of glue. Ezekiel has a soup can that holds seven, and a teacup that holds four.', doneText: 'Six, to a drop.' },
      hints: ['Fill the can, and pour from it into the teacup until the teacup’s full. What’s left in the can is three.', 'Three left. Empty the teacup and pour the three into it. Now there’s room in the teacup for just one more ounce.', 'Fill the can; pour into the cup; empty the cup; pour the three into the cup; fill the can again; top up the cup. That leaves six.'],
      solve: { do: 'run:gluesets', say: 'Ezekiel stirs in two ounces of glue, and lights the burner, and you both sit and look at it, as people do with a pot. After twenty minutes he brushes two scraps of basswood and puts them together, and hands you his watch.\nAt two minutes they’ve taken hold. At five you can push one crooked, and it stays crooked, and you can push it back. At fifteen you still can. At twenty it takes both thumbs. At twenty-two it doesn’t go.' }
    },
    develop: {
      title: 'FOGGED', can: 'has:filmcan in:darkroom',
      spec: { kind: 'order', title: 'FOGGED', prompt: 'One roll, and one try. Put the steps in order, first at the top.', score: false,
        items: [{ id: 'fix', label: 'The fixer', sub: 'It makes it stay.' }, { id: 'light', label: 'White light off, red lamp on', sub: 'Before you touch the can.' }, { id: 'hang', label: 'Hang it up', sub: 'And go away, and don’t touch it.' }, { id: 'dev', label: 'The developer', sub: 'It brings it up.' }, { id: 'wash', label: 'Water', sub: 'It takes away the fixer.' }, { id: 'stop', label: 'The stop bath', sub: 'It tells the developer that’s enough.' }],
        answer: ['light', 'dev', 'stop', 'fix', 'wash', 'hang'], doneText: 'It wasn’t fogged.' },
      hints: ['It’s written over the trays, and Jude will say it for you if you ask him how film is developed.', 'Nothing before the red lamp. Then up, enough, stay.', 'Red lamp, developer, stop bath, fixer, water, hang it up.'],
      solve: { do: 'give:strip give:wednesday clue:c_wednesday sfx:water', say: 'It comes up out of nothing in the developer, gray and then grayer, the way a coast does. There’s a house. There’s a house, and a house, and a house.\nJude Okafor stands with his back to the trays and counts for you, out loud, in seconds, and his voice doesn’t shake until the fixer.\n“It isn’t fogged,” you tell him.\n“No,” he says. “I know.”\nThe first picture on the roll isn’t of the house. It’s the box of figures, on Wednesday night, with somebody in every hollow. You print that one and look at it for some time.' }
    },
    reel: {
      title: 'One picture every five minutes', can: 'has:strip in:darkroom',
      spec: drawn({
        kind: 'film', w: 360, h: 220, fps: 3, title: 'One picture every five minutes', prompt: 'Thursday evening, from half past six. Run it, stop it, and find the four things that ought not to be there. Her watch is in the corner.',
        labels: ['6:30', '6:35', '6:40', '6:45', '6:50', '6:55', '7:00', '7:05', '7:10', '7:15', '7:20', '7:25', '7:30', '7:35'],
        spots: [
          { from: 7, to: 7, x: 112, y: 107, r: 20, label: '7:05. A hand.', say: 'In the looking-glass of the little Blue Room: a man’s hand, a white cuff, a ring.' },
          { from: 8, to: 8, label: '7:10. It jumps.', say: 'The whole house has moved an inch, table and all. Something fell against it.' },
          { from: 9, to: 13, x: 230, y: 34, r: 34, label: '7:15. Firelight.', say: 'On the little roof, and brighter in every frame. She never opened that stove.' },
          { from: 10, to: 13, x: 332, y: 196, r: 22, label: '7:20. The box.', say: 'The last figure on the bottom row has gone. Somebody took himself away.' }
        ],
        markText: 'It’s this whole picture', missText: 'Nothing wrong there, in this one.', startText: 'Turn the crank. Her hands come and go; watch what isn’t hers.', doneText: 'She put a clock in it.'
      }, { frames: function () { var a = []; for (var i = 0; i < 14; i++) a.push(pic('reel', i)); return a; } }),
      hints: ['Until seven it’s only her: small old hands, setting things straight. Go one picture at a time from there.', 'At five past, look into the looking-glass in the little Blue Room. At ten past, look at where the whole house is standing. After that look at the roof, and at the box of figures.', '7:05: tap the little looking-glass. 7:10: press “It’s this whole picture.” 7:15 or later: tap the roof of the tower. 7:20 or later: tap the end of the bottom row in the box of figures.'],
      solve: { do: 'clue:c_hand clue:c_jump clue:c_fire sfx:reveal', say: 'You run it backward, and forward again.\nSeven o’clock: her hand, setting the wicker chair straight in the little garden room. Five past: her hand again, with a chair leg in the tweezers. And in the looking-glass on the little washstand, no bigger than your thumbnail, somebody else’s. A man’s, long and clean. A white cuff. A ring on the little finger, turned in.\nThen the whole house jumps, and her hand isn’t in any of the others.\nYou take the loupe to it. The ring has a knot in it, with two loops.\nIt isn’t proof. It’s a hand. But you’ve been sitting across a teapot from it all evening.' }
    },
    whereabouts: {
      title: 'Five past seven',
      spec: {
        kind: 'alibi', title: 'Five past seven', prompt: 'Everybody has been asked about ten o’clock. Nobody’s been asked about this. Put each of them where they were, from the paper they gave you.',
        who: [{ id: 'everett', name: 'Everett' }, { id: 'nora', name: 'Nora' }, { id: 'ezekiel', name: 'Ezekiel' }, { id: 'jude', name: 'Jude' }, { id: 'pike', name: 'Chief Pike' }, { id: 'grieve', name: 'Dr. Grieve' }],
        when: [{ id: 'seven', name: '7:05' }, { id: 'ten', name: '10:00' }],
        where: [{ id: 'depot', name: 'The depot', short: 'Depot' }, { id: 'phone', name: 'The kitchen', short: 'Kitchen' }, { id: 'chapel', name: 'The chapel', short: 'Chapel' }, { id: 'school', name: 'The college', short: 'College' }, { id: 'odd', name: 'Odd Fellows hall', short: 'Supper' }, { id: 'alone', name: 'Here, and nobody saw them', short: 'Unseen' }],
        notes: [
          { by: 'Western Union:', text: 'Received of Mr. E. Thrale, at the depot, 7:04 p.m.', is: ['at', 'everett', 'seven', 'depot'] },
          { by: 'Nora’s call book:', text: 'Worcester, 6:52 to 7:21. Eighty-five cents.', is: ['at', 'nora', 'seven', 'phone'] },
          { by: 'The bell book:', text: '7 sharp. Forty strokes. E.M.', is: ['at', 'ezekiel', 'seven', 'chapel'] },
          { by: 'A bus ticket:', text: 'The 6:40. In my seat at 6:58; hand up, 7:12.', is: ['at', 'jude', 'seven', 'school'] },
          { by: 'Chief Pike:', text: 'I was at the Odd Fellows hall from five o’clock, putting out chairs.', is: ['at', 'pike', 'seven', 'odd'] },
          { by: 'Chief Pike:', text: 'And I didn’t stir out of it until Nora called, at twelve past ten.', is: ['stay', 'pike', 'seven', 'ten'] },
          { by: 'Sixty policemen:', text: 'At ten we were on the coffee, with the Chief at one end and the doctor at the other.', is: ['with', 'pike', 'grieve', 'ten'] },
          { by: 'The program:', text: 'At seven the doctor hadn’t come. The grace was at half past, and he missed that too.', is: ['not', 'grieve', 'seven', 'odd'] },
          { by: 'The household:', text: 'At ten? In the house, each of us, or the shop. Nobody can say so but ourselves.', is: ['count', 'alone', 'ten', 4] },
          { by: 'The film:', text: 'At five past seven there was one man in this house whom nobody saw.', is: ['count', 'alone', 'seven', 1] }
        ],
        answer: { 'everett@seven': 'depot', 'nora@seven': 'phone', 'ezekiel@seven': 'chapel', 'jude@seven': 'school', 'pike@seven': 'odd', 'grieve@seven': 'alone', 'everett@ten': 'alone', 'nora@ten': 'alone', 'ezekiel@ten': 'alone', 'jude@ten': 'alone', 'pike@ten': 'odd', 'grieve@ten': 'odd' },
        doneText: 'All of them for ten. One of them for seven.'
      },
      hints: ['Begin with the papers that have a time on them. Each one puts somebody somewhere at five past seven.', 'At ten, the two at the supper were Chief Pike and the doctor, and the other four were here with nobody to say so. Now fill in seven.', 'At 7:05: Everett the depot, Nora the kitchen, Ezekiel the chapel, Jude the college, Pike the Odd Fellows hall, Dr. Grieve here, unseen. At ten: Pike and Dr. Grieve at the supper, the other four unseen.'],
      solve: { do: 'clue:c_alibis sfx:reveal', say: 'You look at it for a long time, in two columns.\nUnder ten o’clock there’s one good alibi in the whole business, and it’s his. Under five past seven there are five good ones, with stamps on them, and a gap; and that’s his too.\nEverybody you were sorry for is in the clear. They’d all told you the truth about ten o’clock, which is that they had nothing to say for themselves. Nobody lies like that.\nOne man had an answer ready. And one man told you what the question was.\nHe came in by the garden, and he waited for the telephone, and at half past seven he was supposed to say grace.\nYou want to look at her model again. It’s what you do, now, when you want to think.' }
    },
    // ------------------------------------------------ chapter four: the class
    thursday: {
      title: 'Last Thursday',
      spec: drawn({
        kind: 'diorama', w: 360, h: 262, title: 'Thursday, November 6, 1947', prompt: 'Five past seven, and then ten o’clock. Put them where they were. Anybody who wasn’t in the house stays in the box.',
        zones: ROOMS_CUT, pieces: figures('cornelia grieve philippa nora everett jude ezekiel pike you'),
        scenes: [
          { id: 'seven', label: 'Five past seven', answer: { cornelia: 'workshop', grieve: 'workshop', philippa: 'blue', nora: 'kitchen' }, say: 'Nora on the telephone. Philippa asleep, with two people’s worth. And up at the top, two old friends.' },
          { id: 'ten', label: 'Ten o’clock', answer: { cornelia: 'workshop', philippa: 'workshop', nora: 'kitchen', everett: 'study', jude: 'cellar' }, say: 'And at ten o’clock, somebody came up in her bare feet and held her hand.' }
        ],
        check: 'That’s how it was', startText: 'The whole class is leaning in. Take the people out of the box.', doneText: 'Nobody in the room says anything.'
      }, { svg: ['house', 'now'] }),
      hints: ['Two nights ago you’d have put them where they said. You’ve got better than that: a call book, a bus ticket, a receipt and a film.', 'Five past seven: who was on the telephone, who was drugged, who was at the bench, and whose hand was in the looking-glass? Ten: who had come home, and who had walked up the ladder in her sleep?', 'Five past seven: Cornelia and Dr. Grieve in the workshop, Philippa in the Blue Room, Nora in the kitchen. Ten: Cornelia and Philippa in the workshop, Nora in the kitchen, Everett in the study, Jude in the cellar.'],
      solve: { do: 'theory:th_murder sfx:hush', say: 'You were nervous of your hands. You needn’t have been. You put down the last of them, and step back, and for a moment all you can hear is eleven pencils not moving.\nThere’s one figure left in the box that you’d like to have put in. It’s got a notebook, and a coat with a button missing. You leave it where it is. You weren’t there.\nYou have it all now. You only have to say it.' }
    },
    th_murder: {
      title: 'How Cornelia Thrale died', can: 'solved:thursday',
      spec: {
        kind: 'deduce', seed: 33, title: 'How Cornelia Thrale died', prompt: 'Tell the class.',
        lines: ['Cornelia Thrale died at {time}, and not at ten. {who} came in by {way}, and waited until {phone}.', 'She had asked him to say {ask}. When she turned her back, he took hold of {steps}.', 'Then he {fire}, so that {warm}. And what fell at ten o’clock was {lamp}.'],
        blanks: { time: { t: 'when', a: 'seven' }, who: { t: 'who', a: 'grieve' }, way: { t: 'where', a: 'garden' }, phone: { t: 'when', a: 'phone' }, ask: { t: 'why', a: 'sign' }, steps: { t: 'what', a: 'steps' }, fire: { t: 'did', a: 'stove' }, warm: { t: 'why', a: 'warm' }, lamp: { t: 'what', a: 'lamp' } },
        words: [
          { id: 'seven', text: 'a little after seven', t: 'when' }, { id: 'phone', text: 'Nora was on the telephone', t: 'when' }, { id: 'eight', text: 'a quarter past eight', t: 'when' }, { id: 'coffee', text: 'they had got to the coffee', t: 'when' },
          { id: 'grieve', text: 'Dr. Grieve', t: 'who' }, { id: 'everett', text: 'Everett', t: 'who' }, { id: 'ezekiel', text: 'Ezekiel', t: 'who' }, { id: 'jude', text: 'Jude', t: 'who' }, { id: 'nora', text: 'Nora', t: 'who' },
          { id: 'garden', text: 'the garden room', t: 'where' }, { id: 'front', text: 'the front door', t: 'where' }, { id: 'cellar', text: 'the cellar', t: 'where' },
          { id: 'sign', text: 'why he had signed for Rosalind', t: 'why' }, { id: 'warm', text: 'she would still be warm', t: 'why' }, { id: 'sell', text: 'what the models would fetch', t: 'why' }, { id: 'glue', text: 'the glue would set', t: 'why' },
          { id: 'steps', text: 'the library steps', t: 'what' }, { id: 'lamp', text: 'Philippa’s lamp', t: 'what' }, { id: 'pot', text: 'the glue pot', t: 'what' }, { id: 'camera', text: 'the camera', t: 'what' },
          { id: 'stove', text: 'built up the stove', t: 'did' }, { id: 'clock', text: 'turned back the clock', t: 'did' }, { id: 'ran', text: 'ran for the bus', t: 'did' }
        ],
        doneText: 'It’s very quiet.'
      },
      hints: ['When: the glue, and the film. Who: the hand, and the one gap in your two columns. Where he waited: a chair, and a paper bow.', 'He’d watched the telephone. She had asked him to come and bring 1938. The steps don’t slip; and the coal and the lamp you’ve known about since Sunday.', 'She died a little after seven. Dr. Grieve came in by the garden room, and waited until Nora was on the telephone. She had asked him to say why he had signed for Rosalind; he took hold of the library steps. He built up the stove, so that she would still be warm; and what fell at ten was Philippa’s lamp.'],
      solve: { do: 'run:confess' }
    }
  };

  // ================================================================ SCRIPTS
  var NUMBER = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  function cardNumber(c) { return parseInt(c.title, 10); }
  // Monday, a little after nine: he signs for both of them. Either you have the old certificate, or he has.
  function signed(yellow) {
    return 'Chief Pike takes out the certificate, and lays it flat on the crown of his hat. He has brought his own pen. He reads the front of it. Then he turns it over, and starts to write on the back; and since he’s a man who prints, it takes some time.\n“I got to the top of the stairs at 10:43. The window was open and it was cold as a barn. I saw him open her fingers one at a time. I saw his cuffs at ten to eight and they were black. I did not say so. I am saying so. W. Pike.”\nHe signs that.\n' + yellow + ' He crosses out 10:45, and writes in 8:40, and puts his initials by it; and he holds the pen out to the man in the second chair.\n@pike: You’d better do this one yourself.\nThe doctor does. He presses so lightly, this time, that it hardly marks.\nThey go down together. “Mind,” you hear Chief Pike say, on the big stairs. “It’s only thirteen.” There’s a black bag on the hall table, when you go to look, with a luggage tag tied to the handle: “For whoever comes next. The Sutter baby needs looking at on Tuesday. L.G.”\nEleven troopers are still standing around the walls. The thin one, in front, puts up a hand.\n“Please,” he says. “How did you know to look at the chair?”\nSo you tell them. It takes until noon. It’s a class, after all, and it’s Monday.';
  }
  S.scripts = {
    openenv: [{ do: 'give:finishcard give:prints give:yourfigure set:env_open sfx:paper', say: 'Your name is on it, in small upright capitals, and under your name: “(Late.)”\nYou slit it with your thumbnail. Out come eleven photographs, each the size of a playing card. Out comes an index card, with two words on it: “Finish it.”\nAnd out of the bottom corner, face first into the palm of your hand, falls a person two and three-quarter inches high, in a coat with a button missing. You’d know them anywhere. You’ve been shaving or powdering that face, one way or the other, all your life.\nIt’s you.' }],
    figurebox: [
      { if: 'ch>=5', say: 'A hollow for everybody, and nearly everybody back in it. You’ve left the doctor’s empty. You can’t decide which way up he ought to go.' },
      { if: 'ch=4', say: 'The whole household, on its back in gray felt, looking at the ceiling. Every hollow is full this morning. He gave you the last one himself.' },
      { if: 'has:wednesday', say: 'The last hollow on the bottom row is empty. On Wednesday night it wasn’t. You’ve got a photograph of it, with a man in it, and a tick beside his name.' },
      { if: 'clue:c_hollow ch>=1', say: 'You know them better now. Chief Pike, hat in hand. Nora, with keys you could lose under a fingernail. Ezekiel, with sawdust, and Everett, inside his father. Philippa, barefoot. Jude Okafor, looking as if he’d like to be holding something by the edges. Harlan; and Rosalind, with red hair.\nAnd at the end of the bottom row there’s a hollow for a tall man, with something small and square beside his right hand. Everybody in this house has got a figure. So who hasn’t?' },
      { do: function (ctx) {
        ctx.act('clue:c_hollow sfx:click');
        ctx.say('A cigar box, with a brass catch. She has lined it with gray felt, and cut hollows in the felt, each one the shape of somebody; and in the hollows, on their backs, with their eyes open, are the somebodies.\nChief Pike, with his hat in his hands. A housekeeper with a ring of keys. An old man, bearded like a wood shaving. A tall thin man in a suit that’s too wide for him; a barefoot woman in a nightgown; a young man in spectacles with a stopwatch around his neck. A heavy man with a gray mustache, and a woman with red hair.\nThree of the hollows are empty. ' + (ctx.cond('env_open') ? 'One is your shape, and you’re in your own breast pocket.' : 'One is the shape of a coat you used to own.') + ' One is a small woman’s, with a bun, ' + (ctx.cond('clue:c_little') ? 'and you’ve seen where she is.' : 'and she isn’t in it. You look around for her.') + '\nThe last one is a man’s: a tall man’s, at the end of the bottom row. And beside where his right hand would lie she has cut another hollow, small and square, for something he carries.\nHe’s not in the box. He’s not in the house. You look on the floor.');
      } }
    ],
    readrules: [{ do: function (ctx) {
      var got = CARDS.filter(function (c) { return ctx.S.flags['k_' + c.id]; }).sort(function (a, b) { return cardNumber(a) - cardNumber(b); });
      ctx.say('THRALE’S RULES. ' + (got.length === 1 ? 'You have one of them.' : 'You have ' + NUMBER[got.length].toLowerCase() + ' of them.') + '\n' + got.map(function (c) { return '“' + c.title + ' ' + c.text + '”'; }).join('\n') + (got.length === 11 && !ctx.cond('has:twelfth') ? '\nThere’s a divider at the back, with a 12 on it, and nothing behind it. There never was.' : ''));
    } }],
    plans: [
      { if: 'held:tracing', say: 'The house in ink, floor by floor, half an inch to the foot. On the back of the upper floor, in pencil: “I have the key, and I have the line. I should like company for it.”' },
      { if: 'ch>=2', do: 'give:tracing sfx:paper', say: 'You take the plans out one by one: cellar, ground floor, upper floor, tower. Along the upstairs passage she has drawn the east wall in ink, and rubbed it out, and drawn it again, until the paper has gone thin.\nAt the back of the drawer is the roll with the card on it. NOT UNTIL YOU HAVE COUNTED. Well, you’ve counted. You slide the string off.\nIt’s tracing paper, a yard of it, covered in red pencil larkspurs. And on the back of the plan it was rolled in, very small: “I have the key, and I have the line. I should like company for it.”' },
      { say: 'You pull out the drawer{fx:drawer}. It’s the house, in ink, floor by floor, half an inch to the foot, with every measurement written twice: once for the tape and once for Harlan.\nAt the back lies a roll of tracing paper with a card tied on it: “NOT UNTIL YOU HAVE COUNTED THEM. C.T.”\nThe string is only a bow. You put the roll back. You’re a grown detective, and she’s been dead for three days, and you put it back.' }
    ],
    undertable: [
      { if: 'held:lampglass', say: 'Dust, and the marks of your own knees.' },
      { do: 'give:lampglass sfx:glass', say: 'You get down on your hands and knees with the lamp. A bead. A teaspoon a quarter of an inch long. A row of table legs, and the good clean boards of somebody who swept on Wednesdays.\nAnd behind the far leg, where a broom wouldn’t find it, there’s a curved sliver of glass, thin as a petal and brown with smoke on the inside.\nThen it wasn’t only a thump, on Thursday. Something in here broke. You look over the bench, and the shelves, and the lamp, and the window. Nothing in here is broken.' }
    ],
    coats: [
      { if: 'held:wirereceipt', say: 'Six coats, all damp, all looking the other way.' },
      { do: 'give:wirereceipt clue:c_wire sfx:paper', say: 'You go through the pockets, and feel like a wife in a stage play. Ezekiel’s: a pencil, string, a different pencil. The doctor’s: peppermints. A small stiff cape, Philippa’s: a railroad timetable for Finland.\nThe long brown one with the good collar was cut for Harlan, and it’s Everett’s now. There’s a slip of yellow paper in the ticket pocket, folded in four, and then, you’d guess, unfolded and read again and folded, a good many times.' }
    ],
    phone: [
      { if: 'held:callbook', say: 'A wall telephone, with a little book hanging from it on a string. One page has been taken out along a ruler. Nora watched you do it.' },
      { do: 'give:callbook clue:c_toll sfx:paper', say: 'It’s a wall telephone, with a little book hanging from it on a string: the date, the town, the minutes, and what it cost.\n“Every one,” says Nora. “He’d go over it with me, on a Friday. Take the page if you want it. I’ve got it by heart.”' }
    ],
    rafters: [
      { if: 'held:baluster', say: 'Bed rails, table leaves, a sleigh runner. The bundle of balusters has been tied up again with a neater knot, and there’s one gone out of it.' },
      { if: 'solved:b_landing|told_rafters', do: 'give:baluster clue:c_outward sfx:pickup', say: 'You stand on a sawhorse. Bed rails, table leaves, the runner off a sleigh; and tied up in string, at the very back, three old mahogany balusters.\nEzekiel has stopped planing. He comes over and holds the sawhorse steady, and says nothing at all.\nYou work one out of the bundle. It’s been snapped off short.' },
      { say: 'The rafters are full of wood that might come in useful. Bed rails, table leaves, half a sleigh, a bundle of old balusters. “I don’t throw wood away,” says Ezekiel. “It’s done nothing.”' }
    ],
    lay_tracing: [
      { if: 'solved:paper', say: 'It has shown you where the door is. You could draw the line yourself by now.' },
      { if: 'in:passage', do: 'puzzle:paper', say: 'You unroll the tracing and hold it against the wall by its corners. Red pencil larkspurs over blue printed ones. She said they meet everywhere but along one line.' },
      { say: 'It’s the east wall of the upstairs passage. You’d have to be standing in front of it.' }
    ],
    open_room: [
      { if: 'room_open', say: 'It’s open. It’s going to stay open.' },
      { if: 'in:passage solved:paper has:brasskey', do: 'set:room_open sfx:unlock', say: 'The key goes in through the heart of a larkspur.\nIt doesn’t want to turn. Then it does, all at once, with a sound that you feel in your back teeth; and somewhere underneath you, in the kitchen, a voice that has been counting stops.\nThe last of the paper tears along the top. The door comes toward you an inch by itself, and the air that comes out with it is nine years old.\nIt smells, very faintly, of oranges.' },
      { if: 'in:passage has:brasskey', say: 'A key, and a wall of larkspurs. You’ll have to find the door first. She traced the pattern: you saw the roll, in the plan drawer up in the workshop.' },
      { say: 'You try it in the nearest lock, for the sake of being thorough. It isn’t this one. It isn’t any of the thirteen.' }
    ],
    trays: [
      { if: 'solved:develop', say: 'Three trays, rinsed and stacked.' },
      { if: 'has:filmcan in:darkroom', do: 'puzzle:develop', say: 'You set the can down by the first tray. Jude Okafor turns his back, and folds his arms, and looks at the wall. “I’ll count for you,” he says. “I would rather not look.”' },
      { if: 'has:filmcan', say: 'Not in the light! You’d fog it, and then the label would be true. Take it to the darkroom.' },
      { say: 'You don’t have anything to put in them.' }
    ],
    gluetest: [
      { if: 'solved:glue', say: '@ezekiel: Two minutes to take hold, and twenty to forgive you. After that you’ll need a chisel.\nHe looks at the two scraps.\n@ezekiel: I might frame those.' },
      { if: '!has:tinychair has:effects', say: '@ezekiel: How long till what sets? You’d have to bring me the piece.\nIt’s in the envelope of her things, the doctor’s brown one. You haven’t opened it.' },
      { if: '!has:tinychair', say: '@ezekiel: How long till what sets? You’d have to bring me the piece. It’s all in the piece.\nShe had it in her hand. The doctor will have it, with her things.' },
      { if: '!in:shop', say: 'That’s a question for Ezekiel’s bench.' },
      { do: 'puzzle:glue', say: 'You stand the tiny chair{fx:thimble} on the end of the bench. Three legs straight, and one crooked.\nEzekiel gets down till his eyes are level with it. He looks for so long that you can hear the stove.\n@ezekiel: That was soft when it went. She was still pushing on it. See the thumb?\nYou ask him how long it would have been soft.\n@ezekiel: Well. We could guess, or we could make some.' }
    ],
    gluesets: [{ do: 'clue:c_set', say: 'He writes it on the bench, in carpenter’s pencil, and you do the sum with him. The boy lit her burner at half past six. Twenty minutes to warm: ten to seven, before it was fit to use. The burner holds three-quarters of an hour, and then it’s out: a quarter past. After that it’s a jelly.\nSo the leg went on after ten to seven, and before a quarter past. And it went crooked inside of twenty minutes from then, or it wouldn’t have gone at all.\n@ezekiel: Twenty-five to eight. At the outside.\nHe puts down the pencil, square to the edge.\n@ezekiel: Nora heard that thump at ten.\nHe looks at the tiny chair a while longer.\n@ezekiel: She’d been lying there three hours. And I was out here with a clamp on a drawer.' }],
    matchbox: [{ do: 'give:twelfth sfx:reveal', say: 'You lift it out of the smallest workshop with her tweezers, holding your breath: Larkspur House, an inch long. It sits on your thumbnail. The front opens. Of course the front opens.\nIt has every room in it. You put the loupe in, and there’s a hall, and a clock like a grain of pepper. And at the top, in the tower, on a table you can’t really see, where the next one down would have to be, there’s something the size of a grain of rice, folded.\nIt’s a card. It’s the twelfth.' }],
    // ------------------------------------------------ 1938, one at a time
    noraclock: [{ do: 'clue:c_heard clue:c_hands sfx:hush', say: 'She sits down, in the chair by the range. She takes the spoon with her.\n@nora: There was only the four of us in the house. Miss Cornelia was in Boston, teaching policemen. I’d done the pans. I was waiting on them to finish, so that I could take in the coffee. It was twenty to nine. And there was a crack, like a branch coming down, and the whole hall shook, and the clock stopped.\n@nora: You don’t hear a clock, not when you live with it. You only hear it stop.\n@nora: He put his head in at that door. Mr. Harlan. He had his hat on. He said, ‘There’s been an accident, Nora. The doctor’s sent for. You’re to stay in the kitchen.’ And I heard the car go. And I stayed in the kitchen.\nThe range ticks.\n@nora: Two hours and a half. You can see the hall light, under the door. I kept thinking that somebody ought to put something over her.\n@nora: And a quarter past eleven he came back, and he said, ‘Nora, the clock.’ He told me where to. I had to go around her to get to it.\nShe holds up one finger and looks at it.\n@nora: It went as easy as anything. That’s what I can’t forgive it.' }],
    ezekielpaper: [{ do: function (ctx) { ctx.act('clue:c_papered'); if (!ctx.cond('held:baluster')) { ctx.say('He reaches up into the rafters without looking, and takes something down, and puts it in your hand. It’s an old baluster, snapped off short.'); ctx.act('give:baluster'); } ctx.act('clue:c_outward'); }, say: 'He doesn’t get out the pipe. He picks the scrap of blue paper off your sleeve, and lays it on the bench, and smooths it flat with his thumb.\n@ezekiel: I wasn’t here, the Friday. I was at the Grange, putting out chairs. On the Monday Mr. Harlan came out with four rolls under his arm, left over from ’26, and he said, ‘Nobody will be wanting that room.’ Handle off, and paper over, and the rail made good by dinnertime. Miss Cornelia was due home from Boston on the Tuesday. He told her that he’d had it taken out, for the damp.\n@ezekiel: I never hung a crooked strip in my life. I hung that one half an inch out, all the way down. So that if anybody ever looked, they’d see.\nHe turns the scrap over. There’s nothing on the back.\n@ezekiel: Nine years I waited for somebody to say, ‘Ezekiel, your paper’s out.’ Last winter she stood just there in her galoshes. She said, ‘Ezekiel, your paper’s out.’\n@ezekiel: So I went and got her the cherry.' }],
    everettstayed: [{ do: 'clue:c_stayed sfx:hush', say: 'He shuts the door to the hall. Then he can’t bear that, and opens it again, about a hand’s breadth.\n@everett: Like that. I had it like that.\n@everett: She’d asked him at dinner. About her money. He said that it was neither the time nor the place, and she laughed, and went up, and he went up after her. I came in here. I had a book.\n@everett: I heard him tell her to lower her voice. She hadn’t raised it. And then I heard the rail.\nHe is looking at his shoes.\n@everett: I knew that it was the rail. One does know the sounds of one’s own house. And he came down, quite slowly, and put his head in at that door, and he said, ‘Stay where you are, Everett.’\n@everett: So I did. I had my finger in the book. I read the same page until the doctor came. It was about drainage.' }],
    iaml: [{ do: 'clue:c_L sfx:hush ch:3', say: 'You put the ring down on the tablecloth beside his saucer, among the little paper bows, and ask him who L. was.\nHe looks at it. He goes on looking for so long that the tea stops steaming.\n@grieve: Yes. I’m L.\nHe doesn’t touch it.\n@grieve: Nobody’s called me by a letter in nine years. We hadn’t told anyone. She wanted to do it herself: she thought it would be fun. I was to come at nine.\n@grieve: You’ll want to know about the certificate. I was sent for at half past eleven, and there was the clock, and there was Harlan. I wrote down a quarter to eleven. I expect I got it wrong. I expect I wasn’t at my best.\nHe moves the saucer a little, until all the bows are facing the same way.\n@grieve: I’ve gone up those stairs every Sunday since, to wash my hands, and I never once asked what had become of her room. One doesn’t like to ask.\nHe gets to his feet, and picks up his bag, and then seems to forget what comes after that.\n@grieve: I think, if you don’t mind, I’ll go and sit somewhere with fewer chairs.\nHe goes through the glazed door into the garden room. He doesn’t light the lamp.' }],
    // ------------------------------------------------ last Thursday
    dream: [{ do: 'clue:c_sliver clue:c_dream sfx:hush', say: 'You unwrap the sliver of glass, and hold it to the chip in the rim of the chimney. It goes in with a tiny click, like the last piece of a saucer.\nPhilippa looks at it. She looks at the lamp, on the wrong side of the bed. Then she looks, for some time, at her hands.\n@philippa: It wasn’t a dream, was it?\nYou tell her where you found it.\n@philippa: It was so hot up there. All the little windows were lit, and she was on the floor. And I thought, she’s dropped off over her work again. So I sat down by her. I held her hand. It was warm. It was perfectly warm, and it wouldn’t open. Her fingers were like twigs. I told her to let go, she’d break it.\n@philippa: And it didn’t match. The little house. It has to match, she’s so particular. So I found her in the box, and I laid her down just the same. And I pulled the covers up, only there weren’t any covers. And I put my hand out for the table, to get up; and that was the hand with the lamp in it.\nShe’s crying, quite quietly, as if it were somebody else.\n@philippa: A thump, and then glass. That was me. That was ten o’clock.\nAnd then, in a different voice, puzzled:\n@philippa: There was something before that. A long time before. There was a man in here, in evening clothes, with my coal box in his arms.' }],
    judefilm: [{ do: 'give:filmcan set:filmcan_given sfx:pickup', say: 'You say it as it comes to you. That a woman who thought a photograph without a clock in it was an opinion had set her watch in front of a camera, with its face to the lens. That she wouldn’t have done it for an empty camera. She wouldn’t have done it for a full one, unless it was running.\nHe goes on polishing his spectacles for a good while. Then he puts them on, and goes to the shelf of cans, and takes down the last one, and holds it in both hands.\n@jude: I took it out on Thursday night. They were all up there, and nobody was looking at the camera. It had run down. It goes for an hour on one winding, and she was to have wound it again.\n@jude: I wrote FOGGED on it. It’s how one photographer lies to another. I haven’t developed it. I know that there’s something on it, because I know where it was pointing.\nHe gives it to you.\n@jude: One picture, every five minutes, from half past six. The trays are ready. I made them up fresh on Friday. I’ve made them up fresh every day.' }],
    judepowder: [{ do: 'clue:c_powder', say: 'He takes it by its edges, and tilts it to the red lamp, and wets a glass rod and touches it to the crease. He puts the rod in a dish of something clear, and the something goes cloudy.\n@jude: Chloral hydrate. That’s only what one would expect. But look at how it’s folded.\nHe folds it up again along its own creases and stands it on the bench. It’s a fat little packet. He sets a match against it, to show you.\n@jude: The white ones are half that. This held two people’s worth, for somebody who weighs as much as a wet coat. I’d expect to sleep through a fire.\nHe hands it back.\n@jude: And whoever made it up wrote the hour on it. Nobody writes an hour on a powder. One writes, ‘at bedtime.’' }],
    lightson: [{ do: 'set:scare_lit counts:docx:0 sfx:click', say: 'You find the switch by how cold it is.\nThe house comes up all at once, every window. Dr. Grieve is sitting in the second chair on the far side of it, with his elbows on his knees and his bag beside his foot. On the edge of the table in front of him stands a man three inches high, in a dark coat, with a bag.\nSo that’s who isn’t in the box.\n@grieve: She got the ears. Nobody ever gets the ears.\nHe hasn’t moved. He looks comfortable, and very tired, like somebody in the last hour of a long night with a patient.' }],
    // ------------------------------------------------ Monday
    confess: [{ do: 'clue:c_eight sfx:hush', say: 'Nobody says anything. The stove isn’t lit, and you can see everybody’s breath, until they hold it.\n@grieve: Eight minutes past.\nHe says it to you, quite helpfully, as he might have set you right about a prescription.\n@grieve: You’ve got ‘a little after seven.’ It was eight minutes past. I looked at my watch. One does.\nHe holds out his wrists. When he sees that nobody is going to do anything about them, he puts them back on his knees.\n@pike: Lionel.\nThat’s all he says. It takes him two tries.\n@grieve: I know, Walter. I’m so sorry about your supper.\nThen he turns to you. There’s nothing in his face but attention. It’s the face he must have had for all of them: he’s waiting to be asked where it hurts.' }],
    signing: [
      { if: 'has:cert38', do: 'set:signed ch:5', say: signed('Then he holds out his hand to you for the other one, the yellow one, from 1938.') },
      { do: 'set:signed ch:5', say: signed('Then he takes a second paper out of the other pocket, a yellow one, from 1938.') }
    ],
    chairtruth: [
      { if: 'chair_known', say: 'She looks at the chair, and at you.\n@nora: Well, sit it up straight. It isn’t an ornament.' },
      { do: 'set:chair_known clue:c_sunday sfx:hush', say: 'You stand the tiny chair{fx:thimble} on the draining board, on its three good legs, and ask her who it was for.\nShe dries her hands before she’ll touch it. She turns it over, and holds it off, and then close.\n@nora: S, U, N. Well, that’s Sunday. That’s you.\nShe says it as if you’d asked her what day it was.\n@nora: Your wire came on the Wednesday, at breakfast. She read it out. ‘Sunday best I can do.’ I said, that’s a shame. And she said, ‘No, it isn’t, Nora. It’s three days.’ And she took her coffee up with her, and started on another chair. There’s only the two, you see, in the little one. Hers, and the one for company. She said, ‘They’ll want to sit down. They’ll have come a long way to be told they’re late.’\nShe gives it back to you, and folds your fingers over it, one at a time, and pats them shut.\n@nora: So you were expected.\nYou find that you need to look at the pie for a while.' }
    ]
  };

  // ================================================================ TRIGGERS
  S.triggers = [
    { id: 'up', if: 'ch=0 env_open clue:c_little clue:c_hollow solved:study1', do: 'sfx:step ch:1', say: 'Boots on the ladder-stair, and a light coming up with them. Chief Pike puts a lamp down on the edge of the floor, and then his chin.\n@pike: Thought you might want one of these.\nHe doesn’t come any higher.\n@pike: Lionel says ten o’clock, Thursday. Dr. Grieve. She was up those steps, reaching for something, and they went out from under her. He says it was quick. I’m to sign it at nine tomorrow. That’s the county. That isn’t me.\nHe looks at the little house, with all its windows lit, and away again, as if he’d seen into somebody’s bedroom.\n@pike: She used to tell us we’d know when we were wrong, because we’d start explaining.' },
    { id: 'offer_stove', if: 'ch=1 solved:b_stove clue:c_marker clue:c_coalbox clue:c_rate clue:c_oven', do: 'theory:th_stove', say: 'You stop where you are and count on your fingers. A damper that’s always shut, wide open. A week’s coal gone in an evening, and Philippa’s box after it. A marker at a hundred and three, and Nora at the foot of the ladder with the heat coming down to meet her. And a doctor with a thermometer, doing an honest sum about a body in an ordinary room.\nYou have enough now to say what was done to the workshop on Thursday night. It’s in your Notes, to work out.' },
    { id: 'offer_nights', if: 'ch=1 count:diff>=7 clue:c_woods clue:c_fell', do: 'theory:th_nights', say: 'Seven differences. Four in cherry and three in basswood; and a woman who fell in this house nine years before the one you came about.\nThey aren’t all about the same night. You have enough now to say which are which. It’s in your Notes, to work out.' },
    { id: 'two', if: 'ch=1 solved:th_stove solved:th_nights', do: 'ch:2' },
    { id: 'offer_1938', if: 'ch=2 solved:d1938 clue:c_hands clue:c_trust', do: 'theory:th_1938', say: 'One on the landing, and one on the tiles, and a clock with somebody else’s hour on it. You know what she was going to ask him for. You know who moved the hands.\nYou have enough now to say what happened to Rosalind. It’s in your Notes, to work out.' },
    { id: 'offer_where', if: 'ch=3 solved:reel held:wirereceipt held:callbook held:bellbook held:busticket held:program', do: 'theory:whereabouts', say: 'You spread them out in the lamplight. A telegraph receipt. A page from a call book. A bell book, a bus ticket, a supper program with gravy on it. You’d been collecting them to see who was lying about ten o’clock.\nEvery one of them is about seven.\nYou have enough now to put everybody where they were. It’s in your Notes, to work out.' },
    { id: 'scare', if: 'ch=3 in:workshop solved:whereabouts solved:glue clue:c_dream', do: 'set:scare_on set:doc_waits sfx:click', say: 'You’re bending down to look into the little garden room when the lamp in it goes out.\nThen the dining room. The hall. Somebody is turning off the little switches, one after another, under the edge of the table; and they’re doing it in the order that you’d walk it. In by the garden. Through, and up. The stairs go, and the landing, and the passage. The Blue Room.\nThe little workshop is the last, and for a moment there’s only that: a stove, a stool, a small white head. And it goes.\n“Leave it a moment,” says somebody, out of the dark, quite close. “She looks better in the dark.”' },
    { id: 'takehand', if: 'ch=3 scare_lit !scare_done count:docx>=2', do: 'set:scare_done clr:doc_waits give:drfigure ch:4', say: 'There’s a step on the ladder-stair. Then another, with no hurry in it. Dr. Grieve looks past you, and stands up, the way he must have been taught to, when a lady comes in.\nIt’s Philippa. She’s in her nightgown, with a yard of pink ribbon trailing from her ankle and no lamp. Her eyes are wide open. She goes by you as if you were a hat stand. She goes around the table to him, and she takes his hand, the way a child does at a curb.\n@philippa: You’re the one who carries the coals. You ought to go to bed. She’s gone to bed.\nHe looks down at his hand, with hers in it, as if it had been served on him.\n@grieve: Yes. All right.\nWith the other one he picks up the little man in the dark coat, and stands him outside the little garden door.\n@grieve: That’s where I was, I believe, at twenty to seven. I won’t do the rest of it for you. Nine o’clock.\nHe walks her down. You can hear him all the way, telling her where the stairs are. Then Everett’s voice; then the front door; and a car, in the drive, that starts the first time.\nThere is nothing whatever the matter with its tires. And there’s only the one road into town, with Chief Pike’s car parked across it; and in the end you hear them both turn, and go down the hill, one behind the other, quite slowly.' }
  ];

  // ================================================================ GOALS
  var PAIRS = [['b_stove', 'workshop', 'the workshop'], ['b_passage', 'passage', 'the upstairs passage'], ['b_blue', 'blueroom', 'the Blue Room'], ['b_landing', 'landing', 'the landing'], ['b_hall', 'hall', 'the front hall'], ['b_dining', 'dining', 'the dining room'], ['b_garden', 'garden', 'the garden room']];
  // the page shows the last open one under the picture, and all of them in the Notes: what comes first is last here
  S.goals = [
    { id: 'g0_cloth', if: 'ch=0', text: 'Lift the cloth on the end of the bench.', done: 'solved:study1' },
    { id: 'g0_box', if: 'ch=0', text: 'See who’s in the box of figures.', done: 'clue:c_hollow' },
    { id: 'g0_model', if: 'ch=0', text: 'Look into the model.', done: 'clue:c_little' },
    { id: 'g0_env', if: 'ch=0', text: 'Open the envelope that’s leaning on the little front door.', done: 'env_open' },
    { id: 'g1_ten', if: 'ch=1', text: 'Ask Dr. Grieve how he knows it was ten o’clock. He’s in the dining room.', done: 'clue:c_rate' },
    { id: 'g1_nora', if: 'ch=1', text: 'Ask Nora what she heard on Thursday night. She’s in the kitchen.', done: 'clue:c_oven' },
    { id: 'g1_hot', if: 'ch=1 solved:b_stove', text: 'Somebody burned a week’s coal in the workshop. Find out how hot it got, and whether any more is missing.', done: 'clue:c_marker clue:c_coalbox' },
    { id: 'g1_plate', if: 'ch=1 count:diff>=1', text: 'Some things in the model are red wood, and left bare. Read the label on its base.', done: 'clue:c_woods' },
    { id: 'g1_fell', if: 'ch=1 solved:b_hall|solved:b_landing', text: 'Ask somebody who Rosalind was.', done: 'clue:c_fell' },
    { id: 'g1_watch', if: 'ch=1 asked:nora:clock !clue:c_strike', text: 'Nora isn’t telling you everything about that clock. *Watch* her, and then ask again.', done: 'caught:clock' }
  ];
  PAIRS.forEach(function (p) { S.goals.push({ id: 'g1_' + p[0], if: 'ch=1 count:diff>=4 !solved:' + p[0], text: 'You haven’t compared ' + p[2] + ' yet.', done: 'solved:' + p[0] }); });
  // the running count: one line that changes as you go
  ['Found: none of the four. Hold up each photograph in its own room.', 'Found: one of the four. Hold up each photograph in its own room.', 'Found: two of the four. Hold up each photograph in its own room.', 'Found: three of the four. Hold up each photograph in its own room.',
    'Found: four, which is all she promised you. Hold up the rest of them anyway.', 'Found: five. She said four. Go on.', 'Found: six. She said four. Go on.'].forEach(function (text, n) {
    S.goals.push({ id: 'g1_count' + n, if: 'ch=1 count:diff>=' + n + ' !count:diff>=' + (n + 1), text: text, done: 'count:diff>=7' });
  });
  S.goals = S.goals.concat([
    { id: 'g1_th1', if: 'ch=1 theory:th_stove', text: 'Say what was done to the workshop on Thursday night.', done: 'solved:th_stove' },
    { id: 'g1_th2', if: 'ch=1 theory:th_nights', text: 'Say which differences belong to which night.', done: 'solved:th_nights' },
    { id: 'g2_lock', if: 'ch=2', text: 'Pick the lock on the tiny door in the model’s passage.', done: 'solved:tinylock' },
    { id: 'g2_news', if: 'ch=2 solved:tinylock', text: 'Read the newspaper the size of a stamp.', done: 'solved:stamp' },
    { id: 'g2_plans', if: 'ch=2 solved:tinylock', text: 'She let you see a roll of tracing paper once. It’s in the plan drawer, in the workshop.', done: 'held:tracing' },
    { id: 'g2_paper', if: 'ch=2 held:tracing', text: 'Lay the tracing on the east wall of the upstairs passage.', done: 'solved:paper' },
    { id: 'g2_key', if: 'ch=2 solved:paper', text: 'Unlock the door in the larkspurs, and go in.', done: 'seen:rosalind' },
    { id: 'g2_zeke', if: 'ch=2 seen:rosalind', text: 'Ask Ezekiel about the door in the passage. His shop is across the yard.', done: 'clue:c_papered' },
    { id: 'g2_everett', if: 'ch=2 seen:rosalind', text: 'Ask Everett about the night Rosalind fell. He’s in the study.', done: 'clue:c_stayed' },
    { id: 'g2_nora', if: 'ch=2 seen:rosalind', text: 'You know what the fourteenth key is for. Go and ask Nora about the clock.', done: 'clue:c_hands' },
    { id: 'g2_sampler', if: 'ch=2 seen:rosalind', text: 'Finish Rosalind’s sampler for her.', done: 'solved:sampler' },
    { id: 'g2_desk', if: 'ch=2 seen:rosalind', text: 'Look at the writing table in Rosalind’s room.', done: 'clue:c_trust' },
    { id: 'g2_model', if: 'ch=2 clue:c_heard clue:c_stayed clue:c_outward clue:c_news', text: 'Go up to the model, and put everybody where they were at twenty to nine.', done: 'solved:d1938' },
    { id: 'g2_say', if: 'ch=2 theory:th_1938', text: 'Say what happened to Rosalind.', done: 'solved:th_1938' },
    { id: 'g2_l', if: 'ch=2 solved:th_1938 clue:c_ring', text: 'Somebody called L. gave her a ring. Ask Dr. Grieve who L. was.', done: 'clue:c_L' },
    { id: 'g3_glue', if: 'ch=3', text: 'One leg of the tiny chair set crooked. Ask Ezekiel how long that takes.', done: 'solved:glue' },
    { id: 'g3_glass', if: 'ch=3 !held:lampglass', text: 'Nora heard glass, and nothing up there is broken. Look under the table in the workshop.', done: 'held:lampglass' },
    { id: 'g3_phil', if: 'ch=3 held:lampglass', text: 'The sliver of glass came off a lamp. Show it to Philippa.', done: 'clue:c_dream' },
    { id: 'g3_watch', if: 'ch=3 !clue:c_watch !filmcan_given', text: 'There’s a camera in the workshop. See what’s standing in front of it.', done: 'clue:c_watch' },
    { id: 'g3_jude', if: 'ch=3 clue:c_watch', text: 'Nobody puts a watch in front of an empty camera. Ask Jude about it.', done: 'filmcan_given' },
    { id: 'g3_dev', if: 'ch=3 filmcan_given', text: 'Develop the film, in the darkroom.', done: 'solved:develop' },
    { id: 'g3_reel', if: 'ch=3 solved:develop', text: 'Run the film through the viewer.', done: 'solved:reel' },
    { id: 'g3_ash', if: 'ch=3 solved:reel', text: 'Somebody built up that stove to burn more than coal. Go through the ash.', done: 'held:burntcard' },
    { id: 'g3_pike', if: 'ch=3 solved:reel', text: 'Where was everybody else? Ask Chief Pike about the Benevolent supper. He’s in his car.', done: 'held:program' },
    { id: 'g3_judec', if: 'ch=3 solved:reel', text: 'Where was Jude? Ask him about his class.', done: 'held:busticket' },
    { id: 'g3_zeke', if: 'ch=3 solved:reel', text: 'Where was Ezekiel? There’s a notebook on a nail in his shop.', done: 'held:bellbook' },
    { id: 'g3_nora', if: 'ch=3 solved:reel', text: 'Where was Nora? She writes down every call. Look at the kitchen telephone.', done: 'held:callbook' },
    { id: 'g3_everett', if: 'ch=3 solved:reel', text: 'Where was Everett at five past seven? Go through the coats in the hall.', done: 'held:wirereceipt' },
    { id: 'g3_where', if: 'ch=3 theory:whereabouts', text: 'Put everybody where they were at five past seven.', done: 'solved:whereabouts' },
    { id: 'g3_up', if: 'ch=3 solved:whereabouts solved:glue clue:c_dream !scare_on', text: 'Go up to the workshop, and look at her model again.', done: 'scare_on' },
    { id: 'g3_light', if: 'scare_on ch=3', text: 'Turn the lights back on. The switch is by your hand.', done: 'scare_lit' },
    { id: 'g3_talk', if: 'scare_lit ch=3', text: 'He’s only sitting there. Ask Dr. Grieve something. Ask him two things.', done: 'scare_done' },
    { id: 'g4_thursday', if: 'ch=4', text: 'Open the model, and show the class last Thursday.', done: 'solved:thursday' },
    { id: 'g4_say', if: 'ch=4 theory:th_murder', text: 'Tell them how Cornelia Thrale died.', done: 'solved:th_murder' },
    { id: 'g4_sign', if: 'ch=4 solved:th_murder', text: 'When you’re ready, ask Chief Pike about Monday at nine.', done: 'ch>=5' },
    { id: 'g4_ask', if: 'ch=4 solved:th_murder', text: 'Dr. Grieve will answer anything now. Ask him what you still want to know: about Rosalind, about Thursday, about the place laid for one.', done: 'heard_r heard_t heard_p' },
    { id: 'g5_bye', if: 'ch=5', text: 'They’re all still around the house, if you’d like to say goodbye.' },
    { id: 'g5_small', if: 'ch=5', text: 'In the little workshop, in the model, there’s a model of the model. Open it.', done: 'has:twelfth' },
    { id: 'g5_chair', if: 'ch=5', text: 'Ask Nora who the tiny chair was for. She’s in the kitchen.', done: 'chair_known' },
    { id: 'g5_choose', if: 'ch=5 chair_known has:twelfth', text: 'Decide what becomes of the Larkspur House.', done: 'ended' }
  ]);

  // ================================================================ HINTS (the first that applies; the last tier says exactly what to do)
  S.hints = [
    // ------------------------------------------------ the opening
    { id: 'h0_env', if: 'ch=0 !env_open', tiers: ['There’s an envelope leaning on the little front door, and it has your name on it.', 'Open it. You can tap a thing in the picture, or in the words, or say what you want to do.', '*Open envelope.*'] },
    { id: 'h0_model', if: 'ch=0 !clue:c_little', tiers: ['She’s left every light on in there. She must have wanted somebody to look.', 'Get down until your eyes are level with it, and look into the model.', '*Examine model.*'] },
    { id: 'h0_box', if: 'ch=0 !clue:c_hollow', tiers: ['There’s a cigar box beside the model, with a brass catch.', 'It’s where she keeps the people. See who’s in it, and who isn’t.', '*Open box of figures.*'] },
    { id: 'h0_cloth', if: 'ch=0', tiers: ['There’s something under a cloth on the end of the bench.', 'Lift the cloth. It’s an old friend. Do it again, and properly this time.', '*Examine cloth.* The boy goes on top of the cupboard, the cook behind the kitchen door, and the grocer on the back step.'] },
    // ------------------------------------------------ the house is lying
    { id: 'h1_th1', if: 'ch=1 theory:th_stove !solved:th_stove', tiers: ['You know what was done to the stove. Now say it. It’s waiting in your Notes, under “Work it out.”', 'A body cools in a cold room. What if somebody didn’t want it to?', 'Somebody opened the stove damper and burned a week’s coal, so that she would still be warm. She could have died long before ten; and what Nora heard was something else falling.'] },
    { id: 'h1_th2', if: 'ch=1 theory:th_nights !solved:th_nights', tiers: ['Two woods, and two nights. It’s waiting in your Notes, under “Work it out.”', 'What she had seen on Thursday at six is in basswood. Three of those things have been moved since.', 'The wicker chair, the bedside lamp and the stove damper. The other four go back to 1938, when Rosalind died.'] },
    { id: 'h1_stove', if: 'ch=1 !solved:b_stove', tiers: ['You have a photograph of every room in the model. Start with the one you’re standing in.', 'Hold the photograph of the little workshop up in the big one, and look at the corner with the stove.', '*Go to the workshop*, and *use photographs*. It’s the stove.'] },
    { id: 'h1_marker', if: 'ch=1 !clue:c_marker', tiers: ['A whole scuttle of coal went into that stove. How hot did it get up here?', 'There’s a thermometer on the workshop wall, and it’s a kind that remembers.', '*Go to the workshop*, and *examine thermometer*.'] },
    { id: 'h1_passage', if: 'ch=1 !solved:b_passage', tiers: ['Go down the ladder-stair, and take the photographs with you.', 'Hold up the photograph of the passage in the passage, and count the doors.', '*Go to the upstairs passage*, and *use photographs*. It’s the wall on the right.'] },
    { id: 'h1_blue', if: 'ch=1 !solved:b_blue', tiers: ['There’s a bedroom right under the workshop.', 'Hold up the photograph of the Blue Room in the Blue Room. Look on both sides of the bed.', '*Go to the blue room*, and *use photographs*. It’s the lamp.'] },
    { id: 'h1_coal', if: 'ch=1 !clue:c_coalbox', tiers: ['One scuttle of coal wouldn’t do all that by itself. Where else is there coal, up here?', 'There’s a grate in the Blue Room, and a box beside it that Nora fills on Thursdays.', '*Go to the blue room*, and *examine coal box*.'] },
    { id: 'h1_landing', if: 'ch=1 !solved:b_landing', tiers: ['On to the landing, at the head of the stairs.', 'Hold up the photograph of the landing on the landing, and follow the rail along.', '*Go to the landing*, and *use photographs*. It’s the middle of the rail.'] },
    { id: 'h1_hall', if: 'ch=1 !solved:b_hall', tiers: ['Down to the front hall.', 'Hold up the photograph of the hall in the hall. One thing in that room ought to move, and doesn’t.', '*Go to the front hall*, and *use photographs*. It’s the clock.'] },
    { id: 'h1_dining', if: 'ch=1 !solved:b_dining', tiers: ['The dining room is west of the hall.', 'Hold up the photograph of the dining room in the dining room, and look over the mantel.', '*Go to the dining room*, and *use photographs*. It’s the looking-glass.'] },
    { id: 'h1_rate', if: 'ch=1 !clue:c_rate', tiers: ['Everything rests on ten o’clock. Who said it was ten?', 'Dr. Grieve is in the dining room with a pot of tea. Ask him how he knows.', '*Go to the dining room*, and *ask Dr. Grieve about ten o’clock*.'] },
    { id: 'h1_garden', if: 'ch=1 !solved:b_garden', tiers: ['There’s a room full of dead ferns north of the dining room.', 'Hold up the photograph of the garden room in the garden room. Which way would you sit?', '*Go to the garden room*, and *use photographs*. It’s the wicker chair.'] },
    { id: 'h1_nora', if: 'ch=1 !clue:c_oven', tiers: ['Something fell at ten o’clock, and somebody heard it. Get it from them, and not from Chief Pike.', 'Nora Teale heard it, and went up, and found her. She’s in the kitchen, counting spoons.', '*Go to the kitchen*, and *ask Nora about Thursday night*.'] },
    { id: 'h1_plate', if: 'ch=1 !clue:c_woods', tiers: ['Seven, and she said four. What’s different about the four?', 'Some of the little things are pale wood and some are red. There’s a brass label on the base of the model.', '*Go to the workshop*, and *read label on the base*.'] },
    { id: 'h1_fell', if: 'ch=1 !clue:c_fell', tiers: ['A clock, a rail, a door, a photograph. Something happened in this house, and it wasn’t on Thursday.', 'Somebody downstairs will tell you who Rosalind was. Chief Pike was there.', '*Go to the front hall*, and *ask Chief Pike about Rosalind Thrale*.'] },
    { id: 'h1_more', if: 'ch=1', tiers: ['Look over your Notes. Something there is ready to be worked out.', 'Tap “Work it out,” and fill in the gaps.', '*Go to the workshop*, and *examine model*.'] },
    // ------------------------------------------------ the room behind the paper
    { id: 'h2_th', if: 'ch=2 theory:th_1938 !solved:th_1938', tiers: ['You can say what happened to Rosalind. It’s waiting in your Notes, under “Work it out.”', 'The clock stopped when she struck it, whatever it says now. And her letter says what she meant to ask for.', 'At twenty to nine Harlan pushed Rosalind through the rail, because she had asked to see her money. Nora turned the hands of the clock, so that he would be at the Grange, eating pie.'] },
    { id: 'h2_lock', if: 'ch=2 !solved:tinylock', tiers: ['There’s a door in the model that isn’t in the house. She gave you something to open it with.', 'The very small pick is for the very small lock, in the model’s upstairs passage.', '*Go to the workshop*, and *examine tiny locked door*. The pins lift in this order: fourth, first, fifth, second, third.'] },
    { id: 'h2_news', if: 'ch=2 !solved:stamp', tiers: ['There was a newspaper on the pillow, and you own a loupe.', 'Read the newspaper the size of a stamp.', '*Examine newspaper the size of a stamp.* Underline who certified her on the left, and “spoke at nine” and “a flat tire” in the middle.'] },
    { id: 'h2_plans', if: 'ch=2 !held:tracing', tiers: ['There’s a door behind the wallpaper in the big passage, and you can’t slit all of it. She’ll have found the line.', 'You’ve counted now. She left a roll of tracing paper in the plan drawer.', '*Go to the workshop*, and *open plan drawer*.'] },
    { id: 'h2_paper', if: 'ch=2 !solved:paper', tiers: ['A machine doesn’t make mistakes. So where the pattern goes wrong, a person hung it.', 'Lay the tracing on the east wall of the upstairs passage, and slide it until the flowers fit.', '*Go to the upstairs passage*, and *examine east wall*. Turn the tracing level, and slide it down and to the left.'] },
    { id: 'h2_key', if: 'ch=2 !room_open', tiers: ['A door, a keyhole, and a key with nowhere to go.', 'Use the fourteenth key on the door in the east wall.', '*Go to the upstairs passage*, and *use fourteenth key on east wall*.'] },
    { id: 'h2_in', if: 'ch=2 !seen:rosalind', tiers: ['The door’s open. She said she’d like company for it.', 'Go in. It’s east of the passage.', '*Go to rosalind’s room.*'] },
    { id: 'h2_sampler', if: 'ch=2 !held:sampler', tiers: ['She left a piece of work with the needle still in it.', 'Take the sampler out of its frame, by the shutters.', '*Go to rosalind’s room*, and *examine sampler frame*.'] },
    { id: 'h2_sew', if: 'ch=2 !solved:sampler', tiers: ['She left the middle till last. She wrote the counts down the side for you.', 'Finish the sampler: fill in the squares by the counts along the edges. It’s the same left and right.', '*Examine sampler.* It’s a knot with two loops.'] },
    { id: 'h2_desk', if: 'ch=2 !clue:c_trust', tiers: ['A person about to go down to dinner puts a letter somewhere quick.', 'Look under the blotter on her writing table, and read what’s there.', '*Go to rosalind’s room*, *examine writing table*, and *read unfinished letter*.'] },
    { id: 'h2_nora', if: 'ch=2 !clue:c_hands', tiers: ['You can’t slit wallpaper quietly. Somebody in the kitchen will have heard it.', 'Go down to the kitchen and ask Nora about the clock.', '*Go to the kitchen*, and *ask Nora about the hall clock*.'] },
    { id: 'h2_everett', if: 'ch=2 !clue:c_stayed', tiers: ['There were two people in this house that night who are still in it.', 'Everett was in the study, with the door ajar. Ask him about the night she fell.', '*Go to harlan’s study*, and *ask Everett about the night she fell*.'] },
    { id: 'h2_zeke', if: 'ch=2 !clue:c_outward|!clue:c_papered', tiers: ['Somebody hung that paper, and mended that rail, and never hung a crooked strip in his life but the once.', 'Ask Ezekiel about the door in the passage. His shop is across the yard from the kitchen.', '*Go to ezekiel’s shop*, and *ask Ezekiel about a door in the passage*.'] },
    { id: 'h2_model', if: 'ch=2 !solved:d1938', tiers: ['You know where each of them was at twenty to nine. She built you somewhere to put them.', 'Go up to the model. Leave in the box anybody who wasn’t in the house.', '*Go to the workshop*, and *examine model*. Rosalind in the hall, Harlan on the landing, Everett in the study, Nora in the kitchen.'] },
    { id: 'h2_l', if: 'ch=2 solved:th_1938', tiers: ['“L. to R.” There’s one person in this house you haven’t shown that ring.', 'L.G., it says in Harlan’s ledger, and there’s only one doctor. Ask Dr. Grieve who L. was.', '*Go to the dining room*, and *ask Dr. Grieve about who was L*.'] },
    { id: 'h2_more', if: 'ch=2', tiers: ['Look over your Notes. Something there is ready to be worked out.', 'Tap “Work it out,” and fill in the gaps.', '*Go to the workshop*, and *examine model*.'] },
    // ------------------------------------------------ last Thursday
    { id: 'h3_light', if: 'scare_on !scare_lit', tiers: ['He says the switch is by your hand.', 'Turn the lights back on.', '*Use switch.*'] },
    { id: 'h3_talk', if: 'scare_on scare_lit !scare_done', tiers: ['He could have gone by now, if he meant to go. He’s waiting for you to ask him something.', 'Ask Dr. Grieve about the little figure, and about Cornelia. Two questions will do.', '*Ask Dr. Grieve about the box of figures*, and *ask Dr. Grieve about Cornelia*.'] },
    { id: 'h3_where', if: 'ch=3 theory:whereabouts !solved:whereabouts', tiers: ['Everybody’s been asked about ten. You have the papers for five past seven. It’s in your Notes, under “Work it out.”', 'Put in the ones with a time stamped on them first. Then ask who’s left.', 'At 7:05: Everett the depot, Nora the kitchen, Ezekiel the chapel, Jude the college, Chief Pike the supper, Dr. Grieve here, unseen. At ten: Chief Pike and Dr. Grieve at the supper, and the other four here, unseen.'] },
    { id: 'h3_effects', if: 'ch=3 !solved:glue !held:effects', tiers: ['She had something in her hand.', 'The doctor has an envelope of her things, and a report. Ask him for them. He’s in the garden room.', '*Go to the garden room*, and *ask Dr. Grieve about his report*.'] },
    { id: 'h3_chair', if: 'ch=3 !solved:glue !held:tinychair', tiers: ['There’s an envelope in your pocket that you haven’t looked into.', 'Open the envelope of her effects.', '*Examine effects envelope.*'] },
    { id: 'h3_glue', if: 'ch=3 !solved:glue', tiers: ['Cornelia never let a crooked leg set. How long does it take?', 'Take the tiny chair to Ezekiel, and ask him about glue.', '*Go to ezekiel’s shop*, and *ask Ezekiel about hide glue*. Fill the can, pour into the cup, empty the cup, pour the three into the cup, fill the can, and top up the cup.'] },
    { id: 'h3_glass', if: 'ch=3 !held:lampglass', tiers: ['A thump, and then glass. Where’s the glass?', 'Get down and look under the table in the workshop.', '*Go to the workshop*, and *examine space under the table*.'] },
    { id: 'h3_phil', if: 'ch=3 !clue:c_dream', tiers: ['There’s a lamp in this house with a chip out of it, and somebody who has been trying not to think about a dream.', 'Show Philippa the sliver of glass. She’s in the Blue Room.', '*Go to the blue room*, and *show sliver of glass to Philippa*.'] },
    { id: 'h3_watch', if: 'ch=3 !clue:c_watch !filmcan_given', tiers: ['Where was Cornelia’s watch?', 'It isn’t with her things. Look at what’s standing in front of the camera in the workshop.', '*Go to the workshop*, and *examine pocket watch*.'] },
    { id: 'h3_jude', if: 'ch=3 !filmcan_given', tiers: ['A photograph without a clock in it is an opinion. She’d put a clock in this one.', 'So there was film in that camera. Ask Jude about it, in the darkroom.', '*Go to the darkroom*, and *ask Jude about the camera upstairs*.'] },
    { id: 'h3_dev', if: 'ch=3 !solved:develop', tiers: ['It’s one roll, and one try. He has written the order over the trays.', 'Put the can marked FOGGED through the trays in the darkroom. Before anything else, the light.', '*Go to the darkroom*, and *examine developing trays*. Red lamp, developer, stop bath, fixer, water, hang it up.'] },
    { id: 'h3_reel', if: 'ch=3 !solved:reel', tiers: ['There’s a little viewer with a crank, in the darkroom.', 'Run the strip through the viewer, and watch what isn’t her.', '*Go to the darkroom*, and *examine film viewer*. At 7:05, the little looking-glass; at 7:10, the whole picture; from 7:15, the tower roof; from 7:20, the end of the box.'] },
    { id: 'h3_everett', if: 'ch=3 !held:wirereceipt', tiers: ['Everett says he went for a walk. People who go for walks have pockets.', 'Go through the coats in the hall.', '*Go to the front hall*, and *search row of coats*.'] },
    { id: 'h3_nora', if: 'ch=3 !held:callbook', tiers: ['Harlan made Nora write down everything that cost money.', 'Look at the telephone in the kitchen. There’s a book on a string.', '*Go to the kitchen*, and *examine telephone*.'] },
    { id: 'h3_zeke', if: 'ch=3 !held:bellbook', tiers: ['Somebody rang the chapel bell at seven on Thursday, and he writes it down.', 'There’s a notebook on a nail in Ezekiel’s shop.', '*Go to ezekiel’s shop*, and *examine notebook on a nail*.'] },
    { id: 'h3_judec', if: 'ch=3 !held:busticket', tiers: ['Jude had it ready, in case anybody asked. Nobody’s asked.', 'Ask Jude about his class. He’s in the darkroom.', '*Go to the darkroom*, and *ask Jude about his class*.'] },
    { id: 'h3_pike', if: 'ch=3 !held:program', tiers: ['There was a supper on Thursday, with sixty policemen at it, and a grace that somebody else had to say.', 'Chief Pike is sitting in his car, in the drive. Ask him about the supper.', '*Go to the front drive*, and *ask Chief Pike about the Benevolent supper*.'] },
    { id: 'h3_up', if: 'ch=3', tiers: ['Go and think. You know where you do that.', 'Go up to the workshop, and look at her model again.', '*Go to the workshop.*'] },
    // ------------------------------------------------ nine o’clock Monday
    { id: 'h4_thursday', if: 'ch=4 !solved:thursday', tiers: ['They’re all waiting for you to begin. Begin with the model.', 'Show them the house at five past seven, and then at ten. Leave in the box anybody who wasn’t there.', '*Examine model.* Five past seven: Cornelia and Dr. Grieve in the workshop, Philippa in the Blue Room, Nora in the kitchen. Ten: Cornelia and Philippa in the workshop, Nora in the kitchen, Everett in the study, Jude in the cellar.'] },
    { id: 'h4_murder', if: 'ch=4 !solved:th_murder', tiers: ['You’ve shown them where. Now say how. It’s in your Notes, under “Work it out.”', 'He came in by the garden, and he waited. For what? And what had she asked him to say?', 'She died a little after seven. Dr. Grieve came in by the garden room, and waited until Nora was on the telephone. She had asked him to say why he had signed for Rosalind; he took hold of the library steps. He built up the stove, so that she would still be warm; and what fell at ten was Philippa’s lamp.'] },
    { id: 'h4_sign', if: 'ch=4', tiers: ['It’s Monday, and it’s past nine. But he’ll answer you now, if there’s anything you want to ask him first.', 'Ask Dr. Grieve about Rosalind, or Thursday, or the place laid downstairs. When you’re done, Chief Pike has a paper to sign.', '*Ask Chief Pike about Monday at nine.*'] },
    // ------------------------------------------------ very small things
    { id: 'h5_chair', if: 'ch=5 !chair_known', tiers: ['There was a word on the underside of the tiny chair, and then a smear.', 'Nora was there when the telegram came. Ask her about the chair.', '*Go to the kitchen*, and *ask Nora about the tiny chair*.'] },
    { id: 'h5_small', if: 'ch=5 !has:twelfth', tiers: ['Nobody has ever found the twelfth card. Where would she put it, if it were for you?', 'There’s a workshop in the model, and a model in the workshop. How far down does it go?', '*Go to the workshop*, and *open smallest model*.'] },
    { id: 'h5_choose', tiers: ['The house is yours, to do with as you think right. The choice is in the banner above the story.', 'Any of the three will do. She’d only have wanted to know that you’d thought.', 'Teach with it; or leave it where it is; or put yourself in, and shut the front. Choose the one you’d miss.'] }
  ];

  // ================================================================ OTHER THINGS PEOPLE TRY
  function nameOf(ctx, o) {
    if (!o) return null;
    var e = o.t === 'item' ? S.items[o.id] : o.t === 'feat' ? S.features[o.id] : o.t === 'npc' ? S.npcs[o.id] : null;
    if (!e) return null;
    return o.t === 'npc' || e.proper ? e.name : (e.article || 'the') + ' ' + e.name;
  }
  function fun(none, some) {
    return function (ctx) {
      var it = nameOf(ctx, ctx.ev && ctx.ev.o);
      ctx.to(ctx.me, it && some ? some.replace(/\{it\}/g, it).replace(/\{It\}/g, it.charAt(0).toUpperCase() + it.slice(1)) : none);
    };
  }
  S.verbs = {
    think: fun('You think it over, left to right and then right to left. The case board has everything you’ve learned; your goals are in the Notes tab.', 'You think about {it}. “Don’t think about it,” she’d have said. “Look at it.” (*Examine* it.)'),
    breathe: fun('You breathe in, and out. You try not to do it on the model.', 'You breathe on {it}, and rub it with your cuff.'),
    sleep: fun('You haven’t slept properly since Thursday. You don’t suppose you’ll start here.', 'You lay your cheek on {it} for a second. Only for a second.'),
    eat: fun('There’s a pie in the kitchen. There has been a pie in the kitchen since you got here.', 'You don’t eat evidence. You did once, in 1941. It was a teaching aid, and she let you finish it before she said so.'),
    drink: fun('You could do with a coffee.', 'Better not drink {it}.'),
    cry: fun('You find a corner where there’s nobody to see, and have about a minute of it. Then you count the corners. Four.', 'You look at {it}, and it goes blurred, and you wait until it stops.'),
    jump: fun('You jump. Two floors down, somebody drops a spoon.', 'You eye {it}, and think better of it.'),
    dance: fun('You do three steps of something, and feel Harlan Thrale adding up what it costs in shoes.', 'You dance with {it}. It follows better than most.'),
    sing: fun('You sing a line of something under your breath. This house isn’t used to it. A door somewhere comes open an inch.', 'You sing to {it}.'),
    hum: fun('You hum. After a while you notice that it’s in time with a transformer.', 'You hum at {it}.'),
    whistle: fun('You whistle a few notes{fx:whistle}, and stop. Somewhere in the house, everybody else has stopped too.', 'You whistle at {it}{fx:whistle}. Nobody has whistled in this house for nine years, and not very well then.'),
    shout: fun('“Hello?” you call. Three separate people say that they’re sorry.', 'You shout at {it}. It doesn’t help either of you.'),
    call: fun('“Hello?” you call. Three separate people say that they’re sorry.', 'You call to {it}.'),
    pray: fun('You stand still for a moment. The chapel’s only down the hill. It’ll carry.', 'You stand still for a moment over {it}.'),
    smile: fun('You smile. You see it come up in a windowpane, looking surprised.', 'You smile at {it}.'),
    nod: fun('You nod, like somebody who has understood something. You’ve seen it done.', 'You nod at {it}.'),
    wave: fun('You wave. In the black glass, somebody waves back, a little late.', 'You wave at {it}.'),
    kick: fun('You kick the baseboard, gently, and apologize to it.', 'You put your toe against {it}. “That’s how evidence gets a boot mark on it,” says somebody, in your memory, without looking up.'),
    hit: fun('You make a fist, and look at it, and let it go.', 'You don’t hit things. You were taught to pick them up by the edges.'),
    knock: fun('You knock on the wall. It’s a wall. You knock on the next bit. You’re going to be doing this for the rest of your life.', 'You knock on {it}, and listen for what’s behind.'),
    hug: fun('You put your hands in your pockets and hold on to yourself from the inside.', 'You give {it} a sort of pat.'),
    kiss: fun('You blow a kiss at nobody, for luck.', 'You kiss {it}. It tastes of varnish.'),
    climb: fun('You’ve climbed quite enough stairs. (Thirty-nine, and a ladder.)', 'You put one foot on {it}, and hear her say, “Weight it first.” You take it off again.'),
    swim: fun('It’s November.', 'You can’t swim in {it}.'),
    wake: fun('You pinch yourself. It’s still Sunday.', 'You give {it} a shake. Nothing.'),
    sit: fun('You sit down for a minute. She’d have let you have a minute.', 'You sit on {it}. It’s surprising what you can see from here.'),
    count: fun('You count what’s in front of you, and then you count it again. It’s catching.', 'You count {it}. One.'),
    measure: fun('You pace it out. You make it eleven of your feet, and wonder whose feet she used.', 'You hold your thumb up to {it}, and close one eye. Half an inch to the foot, about.')
  };

  // ================================================================ OPENING
  S.onStart = { say: S.chapters[0].intro };

  // ================================================================ WHAT THE STORY IS ASKING
  S.mysteries = [
    { id: 'fall', title: 'What happened to Cornelia Thrale?', text: 'She was sixty-eight and she never slipped in her life. They found her at the foot of her library steps on Thursday night, with a chair the size of a walnut in her hand.', done: 'solved:th_murder',
      answer: 'At eight minutes past seven Dr. Grieve took hold of the library steps, when she had turned her back so as not to hurry him. She had only asked him to say why he had signed for Rosalind.' },
    { id: 'jam', title: 'Who broke the plum jam?', if: 'saw_study', text: 'Study No. 1, a pantry the size of a hatbox. There are footprints to the stool, and none coming back. You got this wrong in 1941.', done: 'solved:study1',
      answer: 'The boy did, and he was on top of the cupboard the whole time, keeping very still. Nobody looks up.' },
    { id: 'little', title: 'Who put the little figure to bed?', if: 'clue:c_little', text: 'In the model’s workshop, a white-haired figure lies on the floor with her skirt straightened. Whoever laid her there had seen it. And they came before the police did.', done: 'clue:c_dream',
      answer: 'Philippa did, asleep, at ten o’clock. Cornelia had told her that the little house must always match the big one.' },
    { id: 'eleventh', title: 'Where is the eleventh room?', if: 'counted_prints|solved:b_passage|ch>=2', text: 'There are eleven photographs of the model, one to a room. Ten of the rooms you’ve been in. The eleventh has a brass bed and a green dress, and it isn’t in the house.', done: 'seen:rosalind',
      answer: '“In the wall, Mr. Okafor.” It was Rosalind’s, and Harlan had it papered over the Monday after she died.' },
    { id: 'seven', title: 'Why seven, when she said four?', if: 'count:diff>=1', text: 'Cornelia wrote that the house was lying about four things. She could count.', done: 'solved:th_nights',
      answer: 'She knew about four when she wrote the card. The other three were changed after ten past six on Thursday, by whoever came to see her.' },
    { id: 'warm', title: 'Hot as an oven, or cold as a barn?', if: 'clue:c_oven|clue:c_barn|clue:c_marker', text: 'Nora says that the heat came down the ladder to meet her. Chief Pike says the workshop was as cold as a barn. They were there within half an hour of each other, and neither of them is lying.', done: 'solved:th_stove',
      answer: 'It was both. Somebody had burned a week’s coal to keep her warm; and then the doctor went up first, and opened the window, before he read the thermometer.' },
    { id: 'clock', title: 'Who stopped the clock?', if: 'solved:b_hall', text: 'The hall clock says a quarter to eleven, and everybody says that it has said so since the night Rosalind Thrale fell. Its own bell doesn’t agree.', done: 'clue:c_hands',
      answer: 'Rosalind stopped it, at twenty to nine, when she fell. It was Nora who made it a quarter to eleven, with one finger, because she was told to.' },
    { id: 'l', title: 'Who was L.?', if: 'clue:c_ring|clue:c_lg|has:photo38|has:powder', text: 'There’s an L. beside the lake with his face turned away. There’s an L. in a ring, and an L.G. in Harlan’s private ledger, every quarter day, at two hundred dollars a time.', done: 'clue:c_L',
      answer: 'Lionel Grieve. He was going to marry her. He was to come at nine, and be shown off, and he had bought a tie.' },
    { id: 'coals', title: 'The mystery of the man who carried coals to a dollhouse', if: 'clue:c_coalbox|clue:c_dream', text: 'Nobody lights a fire in the Blue Room, and yet its coal box is empty, and there’s a black thumb on the door.', done: 'solved:th_murder',
      answer: 'One scuttle wasn’t enough. He stood there in evening dress and did the sum, and went down for the other box. “Go back to sleep, Philippa,” he said.' },
    { id: 'chair', title: 'Who was the tiny chair for?', if: 'has:tinychair', text: 'She was holding it when she died, with one leg just glued. There’s only one stool in the little workshop, and one chair for company. She was making another.', done: 'chair_known',
      answer: 'It was for you. She started it the morning your telegram came. SUN., it says, and then a smear: Sunday.' }
  ];

  // ================================================================ BRAIN TEASERS: for a quiet minute, and never needed
  S.riddles = (function () {
    var ink = '#2b332f', paper = '#f6efe0', edge = ' stroke="' + ink + '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
    var box = function (x, y, w, h, c, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"' + (more || '') + '/>'; };
    var dot = function (x, y, r, c, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"' + (more || '') + '/>'; };
    var egg = function (x, y, rx, ry, c, more) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + c + '"' + (more || '') + '/>'; };
    var pen = function (d, c, more) { return '<path d="' + d + '" fill="' + (c || 'none') + '"' + (more || '') + '/>'; };
    var line = function (d, c, w) { return pen(d, 'none', ' stroke="' + (c || ink) + '" stroke-width="' + (w || 1.6) + '" stroke-linecap="round" stroke-linejoin="round"'); };
    var say = function (x, y, size, c, t, more) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + c + '" text-anchor="middle"' + (more || '') + '>' + t + '</text>'; };
    var many = function (n, fn) { var o = ''; for (var i = 0; i < n; i++) o += fn(i); return o; };

    // ---- a house from the front, and four from the back (u: how big; tower and chimney on the left or the right)
    var house = function (x, y, u, towerLeft, chimLeft, front) {
      var wall = '#d9d5c6', roof = '#6a5a58', trim = ' stroke="' + ink + '" stroke-width="' + (u > 1.6 ? 1.6 : 1) + '" stroke-linejoin="round"', X = function (v) { return Math.round((x + v * u) * 10) / 10; }, Y = function (v) { return Math.round((y - v * u) * 10) / 10; };
      var r = function (a, b, w, h, c) { return box(X(a), Y(b + h), Math.round(w * u * 10) / 10, Math.round(h * u * 10) / 10, c, trim); }, tri = function (a, b, c, d) { return pen('M' + X(a) + ' ' + Y(b) + 'L' + X(c) + ' ' + Y(d) + 'L' + X(2 * c - a) + ' ' + Y(b) + 'Z', roof, trim); };
      var tw = towerLeft ? 2 : 48, wg = towerLeft ? 42 : 4, win = front ? '#ffd98a' : '#8fa3ab';
      return r(chimLeft ? 19 : 38, 20, 4, 13, '#a05a48') + r(14, 0, 32, 18, wall) + pen('M' + X(12) + ' ' + Y(18) + 'L' + X(17) + ' ' + Y(28) + 'H' + X(43) + 'L' + X(48) + ' ' + Y(18) + 'Z', roof, trim) +
        r(wg, 0, 14, 10, wall) + pen('M' + X(wg - 1) + ' ' + Y(10) + 'L' + X(wg + 2) + ' ' + Y(15) + 'H' + X(wg + 12) + 'L' + X(wg + 15) + ' ' + Y(10) + 'Z', roof, trim) +
        r(tw, 0, 12, 30, wall) + tri(tw - 1.5, 30, tw + 6, 42) +
        [[tw + 4, 20], [tw + 4, 8], [20, 9], [29, 9], [wg + 3, 3]].map(function (w) { return r(w[0], w[1], 4, 5, win); }).join('') + (front ? r(27, 0, 7, 7.5, '#9b3b34') + r(23, 7.5, 15, 1.4, '#efe8d8') + r(23, 0, 1.2, 7.5, '#efe8d8') + r(36.8, 0, 1.2, 7.5, '#efe8d8') : r(37, 0, 4, 7.5, '#5d6f66'));
    };
    var FRONT = box(0, 0, 340, 156, '#cfdde0') + box(0, 128, 340, 28, '#a9b98d') + pen('M150 156L166 128H176L196 156Z', '#e2d8bd') + house(78, 130, 2.9, true, false, true) + pen('M20 128q-4-22 10-22t10 22zM296 128q-6-26 14-26t14 26z', '#6f8f63', edge);
    var BACK = function (t, c) { return box(0, 0, 64, 48, '#dfe6e2') + box(0, 42, 64, 6, '#a9b98d') + house(0.5, 42.6, 0.96, t, c, false); };

    // ---- one pie, eleven forks and the knife
    var PIE = box(0, 0, 340, 150, '#e9eef0') + many(18, function (i) { return box(i * 20, 0, 10, 150, '#c9d8e2', ' opacity=".55"'); }) + many(8, function (i) { return box(0, i * 20, 340, 10, '#c9d8e2', ' opacity=".55"'); }) +
      egg(170, 82, 64, 62, '#9fb0b8', ' opacity=".4"') + dot(170, 75, 62, '#fbfaf4', edge) + dot(170, 75, 53, '#c98f4a', edge) + many(22, function (i) { var a = i * Math.PI / 11; return dot(Math.round(170 + Math.cos(a) * 48), Math.round(75 + Math.sin(a) * 48), 7.4, '#dca45c', ' stroke="#8a5a28" stroke-width="1"'); }) + dot(170, 75, 43, '#e3b06a', ' stroke="#8a5a28" stroke-width="1.2"') +
      line('M170 52V44M170 98V106M147 75H139M193 75H201M154 59L148 53M186 91L192 97M186 59L192 53M154 91L148 97', '#8a5a28', 2.6) + line('M160 82q10-22 20 0q-10 8-20 0M170 71v-6', '#a8713a', 1.8) +
      many(11, function (i) { var x = i < 6 ? 14 + i * 14 : 254 + (i - 6) * 14, y = 40; return line('M' + x + ' ' + (y + 74) + 'V' + (y + 26), '#7b8a90', 3.4) + line('M' + (x - 4) + ' ' + y + 'v16q0 8 4 9q4-1 4-9V' + y + 'M' + x + ' ' + y + 'v18', '#7b8a90', 1.7); }) +
      pen('M323 26q9 8 9 40l-9 4z', '#c4ced2', edge) + pen('M322 70h9l-1 46q-4 3-7 0z', '#6b4a30', edge);

    // ---- six for the flat boat
    var skin = '#edc7a4', bust = function (coat, more) { return dot(20, 20, 19, '#d7e2da') + pen('M6 38c0-9 6-13 14-13s14 4 14 13z', coat) + dot(20, 17, 8, skin) + more; };
    var CREW = {
      ez: bust('#5b7a4a', pen('M12 15q0-9 8-9t8 9q-2-4-8-4t-8 4z', '#f1efe8') + pen('M13.6 19q1 11 6.400 11t6.400-11q-2 3-6.400 3t-6.400-3z', '#f1efe8') + dot(17.4, 16.6, 0.9, ink) + dot(22.6, 16.6, 0.9, ink)),
      nora: bust('#8f98a0', pen('M11.600 16q-.6-10 8.400-10t8.400 10q-2-5-8.400-5t-8.400 5z', '#8c9095') + dot(20, 5.600, 3.6, '#8c9095') + pen('M15 38l1.400-12h7.200L25 38z', '#fbfaf4') + dot(17.4, 17, 0.9, ink) + dot(22.6, 17, 0.9, ink)),
      harlan: bust('#2f3440', pen('M12 14.600q.4-8 8-8t8 8q-3-3-8-3t-8 3z', '#a9a7a2') + pen('M14 20.600q3-2.400 6-.6q3-1.800 6 .6q-3 2-6 .6q-3 1.400-6-.6z', '#8f8d88') + pen('M18.600 26h2.800l1.400 6-2.800 4-2.800-4z', '#a8322c') + line('M15.400 14.800l3 1.200M24.600 14.800l-3 1.200', ink, 1) + dot(17.4, 17, 0.9, ink) + dot(22.6, 17, 0.9, ink)),
      rev: bust('#1f2226', box(16, 25, 8, 3.4, '#fbfaf4') + pen('M12 14q1-7 8-7t8 7q-2-2-3-4q-5 2-10 0q-1 2-3 4z', '#7a5636') + dot(17.4, 17, 0.9, ink) + dot(22.6, 17, 0.9, ink) + line('M17 20.600q3 2.600 6 0', '#9c5b48', 1)),
      goose: dot(20, 20, 19, '#d7e2da') + pen('M8 28q1-8 11-8q5 0 7-3l-1-7q-.4-5 4-5t4.600 4.400q.4 9-1.600 13q-2 9-12 9.600q-11 .4-12-4z', '#fbfaf4', ' stroke="' + ink + '" stroke-width="1.2" stroke-linejoin="round"') + pen('M33 8.400l5 1.800-5 1.800z', '#e08a2c', ' stroke="' + ink + '" stroke-width=".8"') + dot(30, 8.800, 1, ink) + line('M14 27q5 3.600 10-.6M17 32v4M22 32v4', '#8f9a94', 1.2),
      corn: dot(20, 20, 19, '#d7e2da') + pen('M11 14q-4 10-1 21h20q3-11-1-21z', '#cdb084', ' stroke="' + ink + '" stroke-width="1.2" stroke-linejoin="round"') + pen('M13 14q-2-6 2-7q5-3 10 0q4 1 2 7z', '#e9c94e', ' stroke="' + ink + '" stroke-width="1.2"') + line('M12 14.400h16', '#7a5636', 2) + say(20, 28, 8, '#6b5230', 'CORN', ' font-weight="700"')
    };

    // ---- seven links of gold
    var CHAIN = box(0, 0, 340, 132, '#33483f') + many(3, function (i) { return line('M0 ' + (22 + i * 46) + 'q170-12 340 0', '#3b5449', 1.4); }) + box(10, 10, 320, 112, 'none', ' rx="6" stroke="#b08d4a" stroke-width="1.4" opacity=".6"') +
      many(7, function (i) { var x = 44 + i * 42; return i % 2 ? '' : egg(x, 60, 22, 14, 'none', ' stroke="#6d4f16" stroke-width="10"') + egg(x, 60, 22, 14, 'none', ' stroke="#e2b34a" stroke-width="7"') + pen('M' + (x - 15) + ' 50q15-8 30 0', 'none', ' stroke="#f9e2a0" stroke-width="1.8" stroke-linecap="round"'); }) +
      many(7, function (i) { var x = 44 + i * 42; return i % 2 ? box(x - 26, 55, 52, 10, '#d09a34', ' rx="5" stroke="#6d4f16" stroke-width="1.5"') + line('M' + (x - 20) + ' 58h40', '#f9e2a0', 1.4) : ''; }) +
      many(7, function (i) { return say(44 + i * 42, 104, 12, '#e8dcb8', i + 1, ' font-weight="700"'); });

    // ---- thirteen stairs, and somebody asleep at the top of them
    var STAIR = function () {
      var d = 'M0 190V30H34', i, x, y; for (i = 1; i <= 13; i++) d += 'V' + (30 + i * 10.6).toFixed(1) + 'H' + (34 + i * 21.2).toFixed(1); d += 'V178.400H340V190Z';
      return box(0, 0, 340, 190, '#e6dcc6') + many(12, function (k) { return box(k * 30 + 6, 0, 9, 190, '#ddd0b4'); }) + pen(d, '#9a6b44', edge) + many(13, function (k) { x = 34 + k * 21.2; y = 30 + (k + 1) * 10.6; return (k === 8 ? box((x + 0.8).toFixed(1), (y - 0.8).toFixed(1), 19.6, 5.6, '#e0563c', ' stroke="' + ink + '" stroke-width="1"') : box((x + 0.8).toFixed(1), (y - 0.4).toFixed(1), 19.6, 3.6, '#a8322c')) + say((x + 10.6).toFixed(1), (y + 15.4).toFixed(1), 9, '#fbf3e2', k + 1, ' font-weight="700"'); }) +
        line('M206 100l-5-7M214 97v-9M222 100l5-7', '#b0402c', 2) +
        egg(16, 29, 10, 2, '#5a3d24', ' opacity=".4"') + pen('M10 28L13 12h7l4 16z', '#c9dbea', edge) + line('M17 14L29 12.400M17 16L29 15.600', '#edc7a4', 2.6) + dot(17, 7, 4.4, '#edc7a4', ' stroke="' + ink + '" stroke-width="1.2"') + pen('M12.400 8q-1-7 5-6.600q5 .4 4 4.600q-3-2-5 0q-1 4-4 2z', '#3a2a22') +
        say(306, 138, 8.4, '#6b4a30', 'THE HALL', ' letter-spacing="1" font-weight="600"') + line('M326 143v27M321.600 165.600l4.400 5 4.400-5', '#6b4a30', 1.6);
    }();

    // ---- four notes by the red lamp, and one of them a clean sheet
    var note = function (x, turn, rows, heavy) { return '<g transform="rotate(' + turn + ' ' + x + ' 30)">' + box(x - 34, 32, 68, 76, '#de7a6b', ' rx="1.5"') + rows.map(function (t, i) { return say(x, 60 + i * 16, 11.5, '#340b0e', t, ' font-weight="' + heavy + '"'); }).join('') + box(x - 3, 25, 6, 14, '#8f4038', ' rx="1"') + '</g>'; };
    var NOTES = box(0, 0, 340, 134, '#3b1115') + dot(170, -10, 150, '#6a1f24', ' opacity=".6"') + dot(170, 4, 26, '#c8463c', ' opacity=".45"') + dot(170, 4, 8, '#ffa08c') + line('M0 28q170 7 340 0', '#8f4038', 1.4) + box(0, 122, 340, 12, '#280a0d') +
      note(46, -2, ['WIPE', 'YOUR', 'FEET'], 500) + note(128, 1.5, ['SUPPER', 'AT SIX'], 800) + note(212, -1, ['I DON’T', 'DUST', 'IN HERE'], 600) + note(294, 2, [], 400);

    // ---- four boys against a fence
    var boy = function (hair, cap, more) { return box(0, 0, 64, 48, '#d9c9a4') + many(6, function (i) { return box(i * 11 + 0.5, 6, 10, 42, '#b8956a', ' stroke="#8a6a44" stroke-width=".8"'); }) + pen('M16 48q1-11 16-11t16 11z', more[1] || '#5d7a8a', ' stroke="' + ink + '" stroke-width="1.1"') + egg(20.4, 26, 2.6, 3.4, skin, ' stroke="' + ink + '" stroke-width="1"') + egg(43.6, 26, 2.6, 3.4, skin, ' stroke="' + ink + '" stroke-width="1"') + egg(32, 26, 11.400, 12.400, skin, ' stroke="' + ink + '" stroke-width="1.2"') + pen('M20.600 24q-1-11 11.400-11t11.400 11q-3-5-11.400-5t-11.400 5z', hair) + pen('M19 17q1-10 13-10t13 10z', cap, ' stroke="' + ink + '" stroke-width="1.1"') + pen('M31 15.400h16q3 1.400 2 3.600H30z', cap, ' stroke="' + ink + '" stroke-width="1.1"') + dot(28, 25.4, 1.2, ink) + dot(36, 25.4, 1.2, ink) + more[0]; };
    var BOYS = [
      { id: 'roy', label: 'Roy: “It wasn’t me. It wasn’t Clyde.”', svg: boy('#a8522c', '#6b5a44', [line('M29 32.400h6', '#9c5b48', 1.4) + [[25, 28.4], [26.8, 30], [37.4, 30], [39.2, 28.4]].map(function (p) { return dot(p[0], p[1], 0.6, '#b5764c'); }).join('')]) },
      { id: 'earl', label: 'Earl: “It was Dewey. No, it was Clyde.”', svg: boy('#3a2a22', '#43566a', [line('M28.400 31.600q3.600 3.400 7.200 0', '#9c5b48', 1.4) + line('M26 22l4 .6M34 22.600l4-.6', ink, 1), '#8a5a4a']) },
      { id: 'dewey', label: 'Dewey: “It wasn’t me. It was Earl.”', svg: boy('#d9b25a', '#7a4a3c', [line('M30 33q2-1.600 4 0', '#9c5b48', 1.4) + dot(28, 25.4, 3.2, 'none', ' stroke="' + ink + '" stroke-width=".9"') + dot(36, 25.4, 3.2, 'none', ' stroke="' + ink + '" stroke-width=".9"') + line('M31.200 25.400h1.600', ink, 0.9), '#6f7f56']) },
      { id: 'clyde', label: 'Clyde: “It was Roy. It wasn’t Dewey.”', svg: boy('#5a4636', '#5d6f56', [line('M28 31.800q4 2 8-.6', '#9c5b48', 1.4) + line('M25.600 21.400q2-1.400 4.400-.4M34 21q2.400-1 4.400.4', ink, 1), '#a08a4a']) }
    ];

    // ---- two birthday cakes
    var cake = function (x, w, c, name) { return egg(x, 108, w / 2 + 12, 7, '#fbfaf4', edge) + box(x - w / 2, 66, w, 40, c, ' rx="4"' + edge) + pen('M' + (x - w / 2) + ' 70v8' + many(Math.round(w / 12), function () { return 'q6 8 12 0'; }) + 'v-8q0-4-4-4h-' + (w - 8) + 'q-4 0-4 4z', '#fbf3e6', edge) + say(x, 100, 10, ink, name, ' font-weight="700" letter-spacing="1"'); };
    var CAKES = box(0, 0, 340, 132, '#dcd3df') + box(0, 98, 340, 34, '#b9a9bd') + many(20, function (i) { var back = i >= 10, x = 43.6 + (i % 10) * 11.4 + (back ? 5.4 : 0), y = back ? 38 : 44; return box(x.toFixed(1), y, 3, 24, i % 2 ? '#d98a8a' : '#8fb0c4', ' stroke="' + ink + '" stroke-width=".7"') + pen('M' + (x + 1.5).toFixed(1) + ' ' + (y - 10) + 'q4 5 0 9q-4-4 0-9z', '#f2b134', ' stroke="#b5641e" stroke-width=".7"'); }) + cake(100, 132, '#e6b9b0', 'OPAL') + cake(258, 96, '#b9cfae', 'MAY') + say(258, 56, 30, '#5d4a66', '?', ' font-weight="700"');

    // ---- the furniture in Harlan’s study, seen from the ceiling
    var DESK = box(-44, -44, 88, 88, '#8a4f36', ' rx="5" stroke="#3a2016" stroke-width="1.4"') + box(-26, -14, 52, 36, '#3f5a4c', ' rx="2" stroke="#24352d" stroke-width="1"') + box(-19, -9, 24, 26, paper, ' transform="rotate(-6)"') + line('M-15 -2l16-1.600M-14.400 4l16-1.600M-13.800 10l10-1', '#8a8272', 1.2) + dot(28, -28, 8.400, '#d9b04a', ' stroke="#6d4f16" stroke-width="1.2"') + dot(28, -28, 3.6, '#fff2c4') + box(-34, -36, 20, 10, '#2b332f', ' rx="2"') + dot(-29, -31, 2.4, '#5f7fa6') + dot(-19, -31, 2.4, '#a8322c');
    var SOFA = box(-68, -20, 136, 40, '#5a3a34', ' rx="7" stroke="#2c1a16" stroke-width="1.4"') + [-44, 0, 44].map(function (x) { return box(x - 20, -13, 40, 24, '#7a4f44', ' rx="5" stroke="#3f2620" stroke-width="1"') + dot(x, -1, 1.6, '#3f2620'); }).join('');
    var BOOKS = box(-44, -20, 88, 40, '#5f4028', ' rx="3" stroke="#2f1e12" stroke-width="1.4"') + many(12, function (i) { return box(-40 + i * 6.7, -13, 5.6, 26, ['#a8322c', '#93302a', '#b0403a', '#8c2c28'][i % 4], ' stroke="#4f1512" stroke-width=".7"') + line('M' + (-37.2 + i * 6.7).toFixed(1) + ' -7v5', '#e2b34a', 1); });
    var CASE = box(-20, -44, 40, 88, '#6f7f74', ' rx="3" stroke="#2f3a34" stroke-width="1.4"') + [-30, 0, 30].map(function (y) { return box(-15, y - 11, 30, 22, '#8a9a8e', ' rx="2" stroke="#4a5a50" stroke-width="1"') + box(-5, y - 2, 10, 4, '#d9b04a', ' rx="1.6"'); }).join('');
    var CHAIR = dot(0, 0, 19, '#8a5a34', ' stroke="#3f2614" stroke-width="1.4"') + dot(0, 2, 13, '#3f5a4c', ' stroke="#24352d" stroke-width="1"') + pen('M-17-9a19 19 0 0 1 34 0l-5 3a13 13 0 0 0-24 0z', '#a8713f', ' stroke="#3f2614" stroke-width="1"');

    return [
      { id: 'behind', on: 'study_done', title: 'The back of the house', worth: 20,
        ask: 'There’s a card pinned to the back of the pantry model, where nobody would ever look. “NOBODY EVER LOOKS AT THE BACK,” it says. “SINCE YOU HAVE: HERE IS ANOTHER HOUSE. WALK AROUND IT.”',
        spec: { kind: 'answer', type: 'choice', answer: 'c', w: 340, h: 156, svg: FRONT, ask: 'Which one is it?',
          prompt: 'This is a house from the front. One of the four is the same house, seen from behind.',
          options: [{ id: 'a', label: 'A', svg: BACK(false, false) }, { id: 'b', label: 'B', svg: BACK(true, false) }, { id: 'c', label: 'C', svg: BACK(false, true) }, { id: 'd', label: 'D', svg: BACK(true, true) }],
          near: { a: 'The tower has changed sides, and so it should. Has everything else?', b: 'That’s how it looks from where you’re standing. You haven’t walked around it yet.', d: 'The chimney has changed sides, and so it should. Has everything else?' } },
        hints: ['You can’t see through a house. When you’ve walked around it, what stood by your left hand stands by your right.', 'Everything changes sides: the tower, the chimney and the low end.', 'From the front, left to right, it goes tower, house, chimney, low end. Now say it backward.'],
        done: '“GOOD,” says the back of the card. “NOW DO THAT WITH PEOPLE.”',
        why: 'From behind, left and right change places, and nothing else does. The chimney still stands next to the low end; only now they’re both on the left.' },

      { id: 'pie', by: 'nora', if: 'ch>=1 ch!=4', title: 'Eleven for pie', worth: 30,
        ask: 'The last day of a class, there’s eleven of them and the one pie. I don’t hold with a lot of cutting. It lets the juice out. Miss Cornelia told me how few would do it, and I told her that she could come down here and show me.',
        spec: { kind: 'answer', type: 'number', answer: 4, max: 99, unit: 'cuts', w: 340, h: 150, svg: PIE, ask: 'What’s the smallest number of cuts that will do it?',
          prompt: 'One round pie has to be cut into eleven pieces. The knife goes straight across, from edge to edge, and nothing may be moved or stacked. The pieces needn’t come out the same size.',
          near: { 1: 'One cut makes two pieces.', 2: 'Two cuts make four pieces, at the very most.', 3: 'Three cuts make seven pieces, at the very most.', 5: 'Five will do it, with pieces to spare. So will fewer.', 6: 'Six cuts through the middle make twelve slices. Who says that they have to go through the middle?', 10: 'That’s if no cut ever crosses another. Let them cross.', 11: 'That’s how many pieces there are. A cut makes more than one.' } },
        hints: ['Slices all meet in the middle. These don’t have to.', 'A new cut makes one more piece for every cut that it crosses, and then one for good measure. So let each of them cross all the others.', 'One cut makes two pieces. The second one can add two, and the third can add three.'],
        done: 'Well, they came out all sizes. I gave the big ones to the thin boys. Nobody complained. I was standing there with the knife.',
        why: 'If each new cut crosses all the ones before it, the second adds two pieces, the third adds three, and the fourth adds four. So it goes 2, 4, 7, and then 11.' },

      { id: 'flood', by: 'ezekiel', if: 'ch>=1 ch!=4', title: 'And there was a goose', worth: 40,
        ask: 'In ’36 the river took the bridge, and I had a flat boat that would carry me and one other. Everybody wanted to be on the other side of it. And there was a goose.',
        spec: { kind: 'ferry', seats: 2, rowers: ['ez'], banks: ['This side', 'The town side'], boat: 'Row across', water: '#6f94a3',
          who: [['ez', 'Ezekiel'], ['nora', 'Nora'], ['harlan', 'Harlan'], ['rev', 'The Reverend'], ['goose', 'The goose'], ['corn', 'The corn']].map(function (w) { return { id: w[0], name: w[1], svg: CREW[w[0]] }; }),
          never: [['goose', 'harlan', 'ez', 'The goose has bitten Harlan. They’d never liked each other.'], ['goose', 'corn', 'nora', 'There was some corn. There isn’t now.'], ['harlan', 'rev', 'nora', 'The Reverend has brought up the church roof. Harlan has gone deaf.']],
          prompt: 'Only Ezekiel can row, and there’s room for one more: a person, or the goose, or the corn. The goose bites Harlan, unless Ezekiel is by. The goose eats the corn, unless Nora is by. The Reverend asks Harlan about the church roof, unless Nora is by to change the subject. Get everybody across, and the corn.' },
        hints: ['Nora keeps the peace twice over. So she can’t go until there’s nobody left on this side who would quarrel without her.', 'The goose and Harlan can’t be left by Ezekiel at all. So one of them goes over first, and the other goes last.', 'Try the goose, and then the Reverend, and then Nora.'],
        done: 'Nine times across. Mr. Harlan gave me a nickel. The goose went to Mrs. Alder, in the raffle, and she gave it back.',
        why: 'Only the goose and Harlan need Ezekiel himself to keep them apart, so they go first and last, whichever way around you like. Nora goes third, between one side of each quarrel and the other.' },

      { id: 'links', by: 'everett', if: 'ch>=1 ch!=4', title: 'A link a day', worth: 30,
        ask: 'Father had the mantel clock mended once, and it took the man a week. Father paid him out of an old gold watch chain, a link a day, and he would only have one link cut. He was proud of it for years. I believe that it’s the only puzzle he ever enjoyed.',
        spec: { kind: 'answer', type: 'spot', answer: ['l3', 'l5'], w: 340, h: 132, svg: CHAIN, ask: 'Which link did he cut?',
          spots: many(7, function (i) { return i; }).split('').map(function (i) { return { id: 'l' + (+i + 1), x: 44 + i * 42, y: 60, r: 21, label: 'Link ' + (+i + 1) }; }),
          prompt: 'Seven links in a row. The clock man had to hold one link after the first day, two after the second, and so on, up to seven. He was willing to hand links back as change. Only one link was cut open.',
          near: { l1: 'That leaves one link, and six in a row. What does the man get on the second day?', l7: 'That leaves one link, and six in a row. What does the man get on the second day?', l2: 'That leaves one, one, and five in a row. The first two days go nicely. What about the third?', l6: 'That leaves one, one, and five in a row. The first two days go nicely. What about the third?', l4: 'That leaves one, and two pieces of three. What does the man get on the second day?' } },
        hints: ['Cut one link, and you have three pieces: that link, and whatever was on each side of it.', 'He can give a piece and take a smaller one back. So the pieces must add up to one, to two, to three, and so on, all the way to seven.', 'One, two and four will do it.'],
        done: 'Yes. One, and two, and four. The man asked him what he meant to do with all the pieces at the end of the week, and Father said that that was the man’s affair.',
        why: 'Cut the third link from either end, and you have pieces of one, two and four. Two and one make three; then he gives the four, and takes both of the others back. Every number up to seven can be made.' },

      { id: 'creak', by: 'philippa', if: 'ch>=1 ch!=4', title: 'Three down, two up', worth: 40,
        ask: 'When I walk, I’m told, I go down three stairs and back up two. Down three and up two, all the way to the hall, ever so polite. I must keep remembering something. And the ninth stair creaks, so nobody else gets any sleep, either.',
        spec: { kind: 'answer', type: 'number', answer: 5, max: 99, unit: 'times', w: 340, h: 190, svg: STAIR, ask: 'How many times does she step on the ninth stair?',
          prompt: 'There are thirteen stairs. Philippa starts from the landing at the top. She goes down three stairs, one at a time, and back up two, one at a time; and then she does it again, and again, until she’s standing in the hall.',
          near: { 1: 'If only she went straight down.', 2: 'That’s how often she comes up onto it. She comes down onto it, too.', 3: 'That’s how often she comes down onto it. She comes up onto it, too.', 4: 'Nearly. Walk it once more, one step at a time, from the sixth stair.', 6: 'One too many. Walk it once more, one step at a time, from the sixth stair.' } },
        hints: ['Walk it with one finger. She comes back to every stair more than once.', 'You don’t have to walk the whole of it. Every stair in the middle gets the same treatment as the next.', 'She comes down onto it three times. Now count the times that she comes up onto it.'],
        done: 'Five! And nobody’s ever said a word. Nora just puts the milk on.',
        why: 'Each time she has gone down three and up two, she’s one stair farther along, and the same five steps begin again. So sooner or later each of those five lands on the ninth stair: three of them going down, and two coming up.' },

      { id: 'fourth', by: 'jude', if: 'ch>=1 ch!=4', title: 'The fourth note', worth: 30,
        ask: 'My first week here, Nora pinned up four notes for me, over the sink, all in a row. I read three of them straightaway. The fourth looked like a clean sheet of paper. I thought that she’d run out of things to tell me.',
        spec: { kind: 'answer', type: 'choice', answer: 'red', w: 340, h: 134, svg: NOTES, ask: 'What was the fourth one written with?',
          prompt: 'All four notes are on the same white paper, and each was written with a different thing out of the kitchen drawer. By the red lamp, three of them can be read, and one can’t. Upstairs, by daylight, it was as plain as the rest.',
          options: [{ id: 'ink', label: 'Black ink' }, { id: 'green', label: 'Green crayon' }, { id: 'blue', label: 'Blue pencil' }, { id: 'red', label: 'Red crayon' }],
          near: { ink: 'Black is black by any lamp you like.', green: 'Green gives back green light, and there isn’t any in there. It would look black.', blue: 'Blue gives back blue light, and there isn’t any in there. It would look black.' } },
        hints: ['White paper gives back whatever light falls on it. So what color is the paper, by a red lamp?', 'To be read, a line has to look different from the paper that it’s on.', 'A green line has no green light to give back in there, so it looks black. So does a blue one. Which color would give back just what the paper does?'],
        done: 'Red crayon. After two days I took it up to the kitchen, to ask her why she’d left me a clean sheet of paper. SOUP ON THE STOVE, it said. EAT IT HOT.',
        why: 'By a red lamp white paper looks red, and so does red crayon, and there’s nothing to tell the one from the other. Black, green and blue give back hardly any red light. They look dark, so they can be read.' },

      { id: 'fence', by: 'pike', if: 'ch>=1 ch!=4', title: 'Four boys and a fence', worth: 35,
        ask: 'My first week in uniform, a pie went off Nora Teale’s windowsill. I had four boys up against a fence. I was twenty-two. I believed all of them.',
        spec: { kind: 'answer', type: 'choice', answer: 'clyde', ask: 'Who took the pie?',
          prompt: 'One of the four took it, all by himself. Each boy said two things, and each of them told one truth and one lie.',
          options: BOYS,
          near: { roy: 'Then Earl told you two lies. Each of them told only one.', earl: 'Then Roy told you nothing but the truth. Each of them told one lie.', dewey: 'Then Roy told you nothing but the truth. Each of them told one lie.' } },
        hints: ['Take Roy first. He says that it wasn’t one boy, and that it wasn’t another; and one of those is a lie.', 'So it was Roy, or it was Clyde. Now do the same with what Earl said.', 'Earl names two boys, and one of them did it. Which name is on both lists?'],
        done: 'Clyde. Nora sent him around another one, the week after, on a good plate, to see what he’d do about the plate. He washed it.',
        why: 'One of the two boys Roy clears must have done it: Roy or Clyde. One of the two boys Earl names did it: Dewey or Clyde. Only Clyde is in both, and what the others say fits.' },

      { id: 'sisters', by: 'grieve', if: 'ch>=1 ch<=3 !scare_on', title: 'Opal and May', worth: 40,
        ask: 'I brought two sisters into the world, out by the mill, some years apart. I met the elder one last week, and I asked her how old she was now, which one shouldn’t. She told me, and then she told me this. I think that she’d been saving it up.',
        spec: { kind: 'answer', type: 'number', answer: 15, max: 99, unit: 'years', w: 340, h: 132, svg: CAKES, ask: 'How old is May?',
          prompt: 'Opal is twenty. That’s twice as old as May was when Opal was as old as May is now.',
          near: { 10: 'That’s how old May was, back then. How old is she now?', 5: 'That’s how many years there are between them.', 20: 'They’re not twins.', 40: 'Opal is the elder one.' } },
        hints: ['There are two times to keep apart: now, and then. The gap between the sisters is the same in both.', 'Then, May was half of twenty. That’s ten.', 'And then, Opal was as old as May is now. So that age is as far above ten as it is below twenty.'],
        done: 'Fifteen. Yes. I had to drive through a blizzard to meet her, and I’d still have said that she was twelve. One goes on thinking of them as they were.',
        why: 'Back then May was ten, and Opal was as old as May is now. The gap between two sisters never changes, so that age is halfway between ten and twenty.' },

      { id: 'desk', on: 'hdesk', title: 'Harlan’s desk', worth: 45,
        ask: 'Under the blotter there’s a floor plan of this room, in Cornelia’s hand. “HARLAN WOULD LIKE HIS DESK IN THE HALL,” it says. “THE MEN SAY THAT IT CAN’T BE DONE. I HAVE DONE IT IN THE MODEL. ELEVEN MOVES.”',
        spec: { kind: 'blocks', rows: ['..aDD', 'UU.DD', 'TT.LK', 'SSSLK'], goal: { id: 'D', x: 0, y: 1 }, door: 'w', startText: 'Get the desk out of the door.',
          looks: { D: { c: '#a8623f', label: 'The desk', svg: DESK, way: 'both' }, S: { c: '#7d574c', label: 'The sofa', svg: SOFA, way: 'both' }, U: { c: '#80593a', label: 'A case of ledgers', svg: BOOKS, way: 'both' }, T: { c: '#80593a', label: 'Another case of ledgers', svg: BOOKS, way: 'both' }, L: { c: '#8fa094', label: 'A filing cabinet', svg: CASE, way: 'both' }, K: { c: '#8fa094', label: 'Another filing cabinet', svg: CASE, way: 'both' }, a: { c: '#b48a62', label: 'The chair', svg: CHAIR, way: 'both' } },
          prompt: 'Get the desk out of the door on the left. Everything slides, in any direction. Nothing turns, and nothing may be lifted.' },
        hints: ['The two cases of ledgers stand in the way. By the end, both of them have to be along the top wall.', 'The desk can take one step to the left early on. That opens up the corner behind it, and a filing cabinet fits in there.', 'One case up, the chair down beside the other one, and the desk one step left. Now a cabinet goes up into the corner, the other cabinet and the chair move over after it, and the desk has somewhere to come down.'],
        done: '“HE HAS DECIDED THAT HE LIKES IT WHERE IT IS,” says the plan, at the bottom.',
        why: 'The desk needs two clear squares in front of it, one above the other. So it steps down out of the top row, the ledgers go over its head, and the way to the door is open.' }
    ];
  })();

  // ================================================================ THE CHOICE, AND THE EPILOGUES
  var EPILOGUE = {
    teach: 'It takes six troopers and Ezekiel to get the Larkspur House down thirteen stairs, and it doesn’t lose a teaspoon.\nThe police school gives you a room with bad light and eleven chairs. On the second Monday in January, at nine o’clock (you’ve been there since eight), you take off the cloth, and say nothing, and wait. A big one with a sunburned neck says that it was the butler. There isn’t a butler. You write a card that evening, and hide it behind the radiator. “13. ON GUESSING.”\nNora and Ezekiel come to the spring lecture in their good clothes. She has a ring on, and she’s had it valued. Everett sends thirty-one dollars a week for the upkeep of the model, with a note apologizing for the one. Philippa sends pink ribbon, by the yard, and doesn’t say what for.\nDr. Grieve pleaded guilty in eleven minutes. Once a month he writes to you, from a place with a great many doors, and asks what you’ve got them looking at. You send him a photograph of it. He gets the time right, now, to the minute.\nJude Okafor comes in May to take the class’s photograph. He brings a flashbulb{fx:flashbulb}, and a clock. Ten of them blink. The big one with the sunburned neck tells him afterward what time it was.\nYou’re never late. You are never once late. And nobody who wasn’t there in 1947 can understand why you always look so surprised about it.',
    house: 'It stays where it is, on its table, in the tower, with every light on. You only change one thing. You take out the little door in the passage, and put it back open.\nEverybody in the house puts one thing right that winter, and nobody tells the others, and you hear about all of it from Nora. Everett has Rosalind’s money made over to the town library in her name, and sells his father’s desk. Philippa takes the end room, the one with the view, and sleeps in it. Ezekiel steams off one strip of larkspurs, half an inch out, and hangs it again, straight. Chief Pike walks up the drive every Thursday at seven, with nothing to report, and has the mutton. Jude Okafor’s photograph of the front hall is in a magazine, with the clock in it, going.\nThere’s a new doctor. She’s twenty-nine, and she drives too fast, and she has a black bag with somebody else’s initials on it. Nora says that the old one writes to her about the Sutter baby. On New Year’s Day, Nora gets in first, and asks Ezekiel.\nYou come on Sundays, when you can. There’s always a place laid. You’ve learned to say which Sunday.',
    self: 'You wait until they’ve all gone down to supper. Then you take yourself out of your breast pocket: two and three-quarter inches, a coat with a button missing, a notebook.\nYou set the little stove at the notch. You put her back on her stool, and turn her face to the lamp. You stand the small doctor out on the drive, in the dark, with his bag, just about to ring. And then you open the workshop door, no bigger than a playing card, and you stand yourself in it.\nThursday, the sixth of November, 1947. Seven o’clock. Your watch is eleven minutes slow, and for once in your life it doesn’t matter. You’re on time.\nYou look for as long as you need to. Then you close the front, and fasten it, and turn out the lamps, one room at a time, in the order that you’d walk it.\nIt isn’t what happened. She’d have been the first to say so. She’d have asked you which wood you thought that was.\nIn the morning you put everybody back in the box, on their backs, in the felt. You leave out two. They’re still up there, as far as you know, one on the stool and one in the door, with the lamp on. Nora dusts around them.'
  };
  var KEEPER = {
    teach: 'One Monday, after the class has gone, there’s still somebody in the back row. It’s a person in a gray coat, with a ledger on their knee, and nobody remembers letting them in. “Keeper of Very Small Things,” they say, as you might say, “I’ve come about the gas.” They have their eye on the tiny chair, which you keep by the chalk.\n“May I keep this? You’d be surprised what a very small thing will hold up.” They write one line, “One chair, from {name},” and blot it; and the chair goes into the pocket of the gray coat as if the pocket had been cut for it.',
    house: 'There’s somebody else on the platform for the last train, one Sunday: a person in a gray coat, with a ledger, who looks at your breast pocket. “You’ve got something crooked in there,” says the Keeper of Very Small Things. (It’s printed on their card. The card is the size of a stamp.)\n“May I keep this?” You put the tiny chair into a gray glove. The Keeper turns it over and reads the underside, and nods. “It’s a good day, Sunday,” they say, and write it down: “For {name}. Expected.”',
    self: 'When you turn around, there’s a person in a gray coat in the second chair, with a ledger, as if they had been asked to wait. “I only come for what’s left over,” says the Keeper of Very Small Things. It’s on the edge of the table: a tiny chair, one leg crooked, that you couldn’t find a place for.\n“May I keep this?” You say that it’s only small. “They’re nearly all small,” says the Keeper, and writes, “From {name}. One chair.” They blot it. “It’s the big ones that nobody brings me.”'
  };
  S.choices = {
    if: 'ch=5 chair_known has:twelfth',
    title: 'The Larkspur House is yours. What will you do with it?',
    options: [
      { id: 'teach', label: 'Take it to the police school', sub: 'Mondays, at nine. Somebody has to tell them to look up.' },
      { id: 'house', label: 'Leave it here, in the house', sub: 'With Rosalind’s door open, in both of them.' },
      { id: 'self', label: 'Put yourself in it', sub: 'Thursday, seven o’clock. On time.' }
    ],
    done: function (ctx) {
      var c = ctx.S.choice.A, nm = String((ctx.S.p.A && ctx.S.p.A.name) || '').trim();
      if (!EPILOGUE[c]) c = 'teach';
      ctx.all(EPILOGUE[c]);
      ctx.all(KEEPER[c].replace('{name}', !nm || nm === S.ui.nameA ? 'the detective' : nm));
      ctx.act('end');
    }
  };
  S.epilogues = EPILOGUE;
  // the clocks in the pictures are painted without hands: where their dials are, and what they say. The tall clock
  // was stopped at a quarter to eleven, and the little one says when it really was, in cherry; on the last evening
  // both are right. The one in the study always was.
  S.dials = {
    time: function (St, thing) {
      if (St.ch < 5 && thing === 'm_hall') return 520;
      if (St.ch < 5 && thing === 'clock') return 645;
      return null;
    },
    at: {
      'things/clock': { w: 480, h: 480, c: [225.5, 123.3], up: [0.56, -40.3], side: [38.4, 3.05], look: 'iron', fat: 1.2 },
      'things/m_hall': { w: 480, h: 480, c: [333.3, 168.1], up: [0, -16], side: [14, 0], look: 'cherry', fat: 1.3 },
      'things/w_study_mantel_clock': { w: 480, h: 480, c: [220.8, 231.2], up: [1.8, -54], side: [53.6, 2.2], look: 'iron', fat: 1.25 }
    }
  };
  S.keepsake = {
    name: 'a tiny chair', keeper: 'Keeper of Very Small Things',
    label: 'One chair, the size of a walnut. One leg crooked. Made for somebody who was expected.',
    svg: '<ellipse cx="24" cy="42.5" rx="15" ry="2.6" fill="#000" opacity=".12"/>'
      + '<path d="M15 27.5L13.6 41.6M33 27.5L34.4 41.6" stroke="#8a4a2c" stroke-width="2.6" stroke-linecap="round"/>'
      + '<path d="M18.6 26L18 38.4M29.4 26L31.8 38" stroke="#6f3a22" stroke-width="2.2" stroke-linecap="round"/>'
      + '<path d="M14.6 6.5L15.4 25M33.4 6.5L32.6 25" stroke="#a9603a" stroke-width="2.8" stroke-linecap="round"/>'
      + '<rect x="15.2" y="8" width="17.6" height="4" rx="1.6" fill="#b9704a"/><rect x="15.6" y="15" width="16.8" height="3" rx="1.3" fill="#b9704a"/>'
      + '<path d="M12.6 23.6h22.8l1 4.2a1.2 1.2 0 0 1-1.2 1.4H12.8a1.2 1.2 0 0 1-1.2-1.4z" fill="#c98256"/><path d="M12.3 26h23.4" stroke="#e2a67c" stroke-width="1"/>'
      + '<circle cx="34.6" cy="30.2" r="1.7" fill="#f0c04a"/>'
  };

  S.ui = {
    alone: 'There’s nobody here to take it. You put it back in your pocket.',
    soloChat: 'You say it out loud. The house listens. It always has.',
    chooseNote: 'She’d tell you to take your time. She’d also look at the clock.',
    loading: 'Lighting the lamps, one room at a time…',
    finding: 'Walking up to Larkspur House…',
    endButton: 'The case notes',
    told: 'The house has stopped lying.',
    stay: 'Stay in the house a while',
    endPortrait: 'nut_nora',
    nameA: 'Detective'
  };

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.nutshell = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
