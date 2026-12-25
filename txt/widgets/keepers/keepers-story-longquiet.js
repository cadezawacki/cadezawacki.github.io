/* The Long Quiet — a story for the Keepers engine (story id 'longquiet').
 *
 * SPOILERS: this file contains the whole solution of the story.
 *
 * One player and a scripted partner. The sleeper ship Perennial, two hundred and fourteen years
 * out from Earth, 2–4 March 2391. Four thousand people are asleep; one caretaker is awake at a
 * time, ten years each. You wake to relieve Osric Vance, the ninth, and he isn't there to meet
 * you; and when you weigh the ship's air, two people are breathing, and one of them is you.
 *
 * Juniper, the ship's mind, is a person who can be talked to in every room (npc 'juniper', whose
 * `loc` follows the player). It cannot lie. It has lost forty-one minutes. How it doesn't answer
 * is the trail: “I don't know”, “I have no record of that”, “I can't say” and “the log says” are
 * four different things. Its maintenance lamp, on a rail along the ceilings, is lane B (S.bot):
 * it goes ahead, points, fetches, holds a low light, and answers what is typed in the chat.
 *
 * Every ship, star, company and person here is invented.
 * UMD: window.__KeepersStories.longquiet in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'longquiet', v: 1, players: 1,
    title: 'The Long Quiet',
    kicker: 'Aboard the sleeper ship Perennial, 2391',
    blurb: 'Four thousand people are asleep between the stars, and one is awake to look after them. This morning it’s your turn. The old caretaker should be sitting by your cradle with a blanket and a flask of soup; instead there is an empty chair, and a ship’s mind that has never told a lie and has just lost forty-one minutes. Then you weigh the ship’s air, and two people are breathing.',
    start: { A: 'wake', B: 'wake' },
    selfWatch: true,
    goalNow: 'last',   // of several open goals, the last in the list is the one you are on
    watchText: 'You find something to do with your hands and keep your eyes on {npc}’s face. Now ask.',
    waitText: 'You wait. The ship ticks and settles round you, the way a house does when it thinks everybody has gone to bed.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words: *look*, *examine* something, *take*, *use* one thing *on* another, *go to* a place, *talk to* someone, *ask* someone *about* something, *show* or *give* a thing *to* someone, *watch* someone (then ask, to catch a lie). Juniper can be talked to in any room. *Hint* if you’re stuck. Your goals are in the Notes tab.'
  };

  S.areas = { fore: 'Forward', mid: 'Amidships', up: 'The Old School', low: 'Below' };

  S.chapters = [
    { title: 'Good Morning', sub: 'The second of March, 2391, seven o’clock', music: 'sleeper', time: 'day', date: '2391-03-02', clock: '07:00', until: '07:55', step: 2 },
    { title: 'Nine', sub: 'The same morning', music: 'cold', time: 'day', date: '2391-03-02', clock: '08:00', until: '12:50', step: 6 },
    { title: 'Forty-One Minutes', sub: 'The same afternoon', music: 'mystery', time: 'day', date: '2391-03-02', clock: '13:00', until: '22:50', step: 9 },
    { title: 'The Front Row', sub: 'The third of March', music: 'intrigue', time: 'day', date: '2391-03-03', clock: '07:00', until: '21:50', step: 3 },
    { title: 'The Star', sub: 'The third of March, late', music: 'past', time: 'night', date: '2391-03-03', clock: '22:00', until: '23:50', step: 4 },
    { title: 'The Captain', sub: 'The small hours of the fourth', music: 'tension', time: 'night', date: '2391-03-04', clock: '00:10', until: '03:05', step: 5 },
    { title: 'Good Morning', sub: 'The fourth of March, 2391', music: 'epilogue', time: 'dawn', date: '2391-03-04', clock: '07:00' }
  ];
  S.chapters[0].intro = 'The sleeper ship Perennial, two hundred and fourteen years out from Earth. The second of March, 2391. Seven in the morning.\nYou open your eyes because the lid has opened,{fx:airlock} on time, with a sigh.\nYou know what happens now. Everybody does. The old caretaker is sitting in the chair beside you. They put a blanket round you, and soup in your hands, and they say good morning, and then the ship is yours for ten years.\nThe blanket is there, folded. There is a flask. There is a card, propped up on the seat of the chair, where a person would be.\nOverhead, on a rail in the ceiling, a brass lamp turns round to look at you. It has one shutter, like an eyelid, and a small screen, and on the screen it writes: SPEAKER. ON THE WALL. PLEASE.';
  S.chapters[1].intro = 'Juniper doesn’t say anything for eleven seconds. It tells you afterward that this is the longest it has ever not said anything.\n@juniper: I counted again. I thought I might have been careless.\n@juniper: The gauge in the wake room still says two.\nOutside, over the white garden, the stars go on exactly as before. The roof is still open, and he is still sitting under it in a wicker chair, in his good jacket. You are the caretaker of this ship. You have been awake for less than an hour.';
  S.chapters[2].intro = 'So he could have walked out, and he sat where he was and went on talking.\n@juniper: I’ve lost forty-one minutes. From twelve minutes past three until seven minutes to four. I’ve never lost one before. I looked for them under other things.\nIt laughs, or it makes the sound, and stops.\n@juniper: I would like to be ruled in, or ruled out. I’ve been over it. It was my garden, and my roof, and my air. If I were somebody else, I’d suspect me.\nThe ship has finished warming below. The hatch in the spine stands open, breathing up machine oil and dust. Somewhere aboard, somebody else is breathing too, twenty-three liters to the hour, the same as you.';
  S.chapters[3].intro = 'You wake because you are warm.\nYou went to sleep in Osric Vance’s bunk in your clothes, shivering. Now there is a blanket over you, tucked in down both sides, the way you’d do it for a child, and turned back once at the chin.\nIt is gray wool, with a red stitch in one corner. You last saw it in the garden, at eleven degrees below freezing. You had put it over Osric.\nYou lie quite still for some time.\nThen you look at the floor. There is a thin frost on the deck plates, as there is every morning down this side of the ship, and in the frost by the bunk there is a mark with five toes. It is small, and it is already going.\n@juniper: Good morning. You slept for seven hours and nine minutes. I counted one person asleep in this cabin, and I was told to, and I would like you to know that I was unhappy about it.';
  S.chapters[4].intro = 'Nobody says anything until the last word has stopped, and it takes a while, because it isn’t there. “In the dark,” he says, and then a noise like a sheet being pulled off a bed.\nLettie turns the sun mirrors to the wall, one after another, as if they had been rude.\nThe place they were going was gone. He said it the way he’d have told you that a wolf had eaten somebody’s grandmother: sorry to have to, and going on.\nThere is one person aboard whose whole trade is the place you’re going. He’s up at the bow, where he has been all day, with his back to the window.';
  S.chapters[5].intro = 'The captain’s cradle is empty, and it’s warm.\nYou put your hand flat on the bedding, and it is as warm as a chair somebody has just got up from. All round you, tier over tier, four thousand green lamps go on saying that everything is as it should be.\n@juniper: The log says Captain Sol is asleep.\n@juniper: I’m going to stop saying that now. I find I can. I think it only works if nobody has looked.\nA hundred and twenty years of children stood on this step and told her how old they were. You were one of them. She has been up and about for longer than most of them lived.';
  S.chapters[6].intro = 'The fourth of March, 2391.\nYou tell them how it would go. Nobody interrupts. When you’ve finished, somebody gets up and puts the kettle on, and they all watch it, because that’s easier than looking at each other. Then, one at a time, they look at you, and nod.\nJuniper is the first to say anything.\n@juniper: Thank you. I’ll put the lights up.';
  S.clock = { step: 3 };
  S.calendar = [
    { date: '2177-03-20', label: 'Perennial leaves Earth for Morrow, a planet of the star Vesper' },
    { date: '2301-01-19', label: 'The Bad Winter. Hatch Nine. Two hundred and twelve people', if: 'clue:winter' },
    { date: '2351-03-02', label: 'Bexley Tan hands the watch to Imogen Sato. The captain’s last visit', if: 'clue:suns' },
    { date: '2391-02-12', label: 'The ship’s air comes to one person too many', if: 'clue:sums' },
    { date: '2391-03-02', label: 'You wake, to take over from Osric Vance' },
    { date: '2441-06-01', label: 'Perennial is due at Morrow' }
  ];

  // ---------------------------------------------------------------- small helpers
  var ROOMS = ['wake', 'hall', 'infirmary', 'spine', 'galley', 'cabin', 'lock', 'garden', 'school', 'air', 'workshop', 'core', 'bow', 'captain'];
  // the hours each waking takes: the clock is moved on to these
  var WAKE_HOURS = { 1: '10:30', 2: '13:30', 3: '16:30', 4: '19:30' };
  function ups(St) { return St.counts.up || 0; }

  // ================================================================ ROOMS
  var NOEXIT = [{ say: 'Not that way. (The ways out are listed at the end of a *look*.)' }];
  var LATER0 = [{ say: 'Osric first. He was in the garden, and the garden isn’t answering: the garden lock is east off the spine.' }];
  var BELOW = [{ if: 'ch=0', say: 'Osric first. He was in the garden, and the garden isn’t answering: the garden lock is east off the spine.' }, { say: '@juniper: It’s two degrees down there. I’m warming it. See to Osric first, and it will be ready when you are.' }];
  S.rooms = {
    // ------------------------------------------------ amidships
    wake: {
      name: 'The Wake Room', short: 'Wake Room', area: 'mid', pos: [4, 4], amb: 'room', surface: 'metal',
      nouns: 'wake room, waking room, cradle room',
      desc: [
        { if: 'ch>=5', say: 'The wake room, with its one empty chair. You know now who should have been in it, and why he wasn’t, and who lit the gauge. The Hall of Sleepers is west.' },
        { if: 'count:up>=1', say: 'The wake room, just as you left it: the cradle with its lid up, the empty chair, the schoolroom balance. The gauge over the door is still lit, and whatever you count, it goes on saying one more. The Hall of Sleepers is west.' },
        { if: 'ch>=1', say: 'The wake room, just as you left it: the cradle with its lid up, the empty chair, the schoolroom balance. The gauge over the door is still lit. It hasn’t changed its mind. The Hall of Sleepers is west.' },
        { if: 'solved:tune', say: 'The wake room is round and white and about the size of a bedroom. Your cradle, lid up. The chair, with nobody in it but Juniper beside it, being tactful. Over the door, which is west, a brass gauge has a light burning in it, and under the chair, for no reason you can think of, somebody has left a pair of brass scales.' },
        { say: 'The wake room is round and white and about the size of a bedroom. Your cradle, lid up, steaming a little. A chair drawn close to it, and nobody in the chair. A speaker on the wall, hissing to itself. Over the door, which is west, a brass gauge has a light burning in it, and under the chair, for no reason you can think of, somebody has left a pair of brass scales.' }
      ],
      exits: { w: { to: 'hall', if: 'solved:air', fail: [
        { if: '!solved:tune', say: 'Your legs carry you three steps toward the door and then discuss it. You sit down on the edge of the cradle. The lamp on the ceiling points itself, patiently, at the speaker.' },
        { say: 'Your legs carry you to the door and then discuss it.\n@juniper: Sit a minute more. You’ve been lying down for eighty-eight years. And there is that sum I’d like somebody else to do.' }] } },
      items: ['card', 'blanket', 'flask'],
      noexit: NOEXIT,
      listen: [
        { if: '!solved:tune', say: 'The speaker, hissing like rain on a tin roof. Behind the hiss somebody is saying something, over and over, with great patience.' },
        { say: 'The cradle ticking as it cools. The air going round. You are used to there being more people in a silence than this.' }
      ],
      smell: 'Clean metal, warm wool, and leek and potato soup.'
    },
    hall: {
      name: 'The Hall of Sleepers', short: 'Hall of Sleepers', area: 'mid', pos: [3, 4], amb: 'static', surface: 'metal',
      nouns: 'hall, hall of sleepers, sleepers, cradles, tiers',
      desc: [
        { if: 'one_open', say: 'The Hall of Sleepers. Four thousand green lamps, tier over tier, and at the front, on its three steps, the Captain’s Glass standing open with nothing in it. The rest of the front row is open too. It looks like a mouth with the front teeth out. The spine is north, the infirmary west, the wake room east.' },
        { if: 'count:up>=4', say: 'The Hall of Sleepers, and your breath going up in it like smoke. The front row stands open, all but one. Behind the captain’s glass there is still nothing to see but fog. On the wall, nine small lights are left of forty-five. The spine is north, the infirmary west, the wake room east.' },
        { if: 'solved:coolant', say: 'The Hall of Sleepers, tier over tier of green lamps going up into the dark. Along the floor is the front row, seven cradles, with the Captain’s Glass on its three steps in the middle. The thaw bench is primed and humming beside them. The spine is north, the infirmary west, the wake room east.' },
        { if: 'ch>=1', say: 'The Hall of Sleepers. Four thousand and twelve cradles go up into the dark on both sides, tier over tier, and all their small green lamps look at you. Along the floor in front stands the front row, seven cradles for the people who might be needed, and in the middle of it, up three worn steps, is the Captain’s Glass. The spine is north, the infirmary west, the wake room east.' },
        { say: 'You have been here before, on birthdays. It was noisier.\nFour thousand and twelve cradles go up into the dark on both sides, tier over tier, like the boxes at an opera, and each has one small green lamp. Along the floor in front stands the front row, seven cradles for the people who might be needed, and in the middle of it, up three worn steps, is the Captain’s Glass. The spine is north, the infirmary west, the wake room east.' }
      ],
      exits: { n: 'spine', e: 'wake', w: { to: 'infirmary', if: 'ch>=1', fail: LATER0 } },
      noexit: NOEXIT,
      listen: [
        { if: 'one_open', say: 'Nothing at all. And then, because you are listening for it, nothing at all again, from the captain’s cradle.' },
        { say: 'Nothing, for a long time. Then, somewhere high on the left, one breath. Then nothing. Juniper lets them breathe one after another, all day long, so that the ship never has to gulp.' }
      ],
      smell: 'Cold glass, and very faintly, four thousand different kinds of soap.'
    },
    infirmary: {
      name: 'The Infirmary', short: 'Infirmary', area: 'mid', pos: [2, 4], amb: 'room', surface: 'tile',
      nouns: 'infirmary, sick bay, surgery, doctors room, hospital',
      desc: [
        { if: 'here:imogen', say: 'The infirmary, with its doctor in it. In the time it took you to walk here she has squared off the blankets, thrown out three bottles, and turned the skeleton to face the wall. The handover sheet hangs by the door. The medical log is on its stand. The Hall of Sleepers is east.' },
        { say: 'The infirmary: white tile, two beds made up so tightly that you could bounce a coin on them, a glass cabinet of brown bottles, and a skeleton on a hook, wearing a paper crown from some party in the Loud. The medical log lies open on its stand. By the door hangs a big ruled sheet headed HANDOVERS. The Hall of Sleepers is east.' }
      ],
      exits: { e: 'hall' },
      noexit: NOEXIT,
      listen: 'A tap that drips once every eleven seconds. Somebody, some time in the last fifty years, has put a folded cloth under it.',
      smell: 'Carbolic soap, camphor, and old paper.'
    },
    spine: {
      name: 'The Spine', short: 'Spine', area: 'mid', pos: [3, 3], amb: 'tunnel', surface: 'metal',
      nouns: 'spine, corridor, main corridor, passage, street',
      desc: [
        { if: 'ch>=5', say: 'The spine, two hundred meters of it, lit from end to end tonight. Juniper has turned on every lamp it has. Nobody has asked it to. The bow is north, the Hall of Sleepers south, the galley west and the garden lock east; a ladder goes up to the old schoolroom, and the hatch goes down.' },
        { if: 'ch>=2', say: 'The spine, two hundred meters of it, running away forward into the dimness. The bicycle leans where it leans. The camera over the garden lock looks at you, or at where you were. The bow is north, the Hall of Sleepers south, the galley west and the garden lock east. A ladder goes up to the old schoolroom, and a hatch in the deck stands open on the way down to the air plant.' },
        { say: 'The spine runs the whole length of the ship, wide enough for a street, which is what it was. There are still doorbells. There is still a notice board, and a bicycle leaning against the wall where somebody left it in 2301, meaning to come straight back. A camera sits over the garden lock, east. The bow is north, the Hall of Sleepers south, the galley west. A ladder goes up to the old schoolroom, and a hatch goes down to the air plant.' }
      ],
      exits: {
        s: 'hall', e: 'lock',
        w: { to: 'galley', if: 'ch>=1', fail: LATER0 }, u: { to: 'school', if: 'ch>=1', fail: LATER0 },
        n: { to: 'bow', if: 'ch>=2', fail: BELOW }, d: { to: 'air', if: 'ch>=2', fail: BELOW }
      },
      noexit: NOEXIT,
      listen: [
        { if: 'ch>=2 !met:ingrid', say: 'The ship’s own breath, going up and down the corridor. A lamp ticking. And once, a long way forward, something soft and quick, like bare feet, that stops when you do.' },
        { say: 'The ship’s own breath, going up and down the corridor. You remember this place with six hundred people in it, all of them ringing their bells.' }
      ],
      smell: 'Dust, floor polish, and a ghost of frying onions that must be a hundred years old.'
    },
    galley: {
      name: 'The Galley', short: 'Galley', area: 'mid', pos: [2, 3], amb: 'room', surface: 'wood',
      nouns: 'galley, kitchen, mess, dining room',
      desc: [
        { if: 'gathered', say: 'The galley, with people in it. Somebody has lit the stove. Five of them are sitting at one end of a table made for sixty, with their hands round cups, not looking at each other, and Juniper is standing behind a chair as if it had thought about sitting in it. There’s a place left at the head. That’s yours. The spine is east, the watch cabin north.' },
        { if: 'ch>=3', say: 'The galley: one long table, one warm stove, a wall of marks. Beside the last mark on the wall, yours, somebody has scratched a small sun in the night. The spine is east, the watch cabin north.' },
        { if: 'ch>=2', say: 'The galley: a table for sixty, a stove, and the long wooden wall where every caretaker cuts a mark on the first day. Osric’s recorder sits at the end of the table. You have moved the two bowls to the sink. You couldn’t sit across from them. The spine is east, the watch cabin north.' },
        { if: '!clue:spoons', say: 'Osric Vance is sitting at the end of the table.\nHe’s made of amber light. He lifts a spoon that isn’t there, and blows on it, and then the light gives a skip and he lifts it again. In front of him, in the ordinary sort of light, his real supper is still laid, and hasn’t been cleared.\nThe galley goes on for a long way behind him: a scrubbed wooden table made for sixty people, with ninety years of one person at a time worn into the end by the stove. The handover recorder stands at his elbow, ticking. Along the far wall are the caretakers’ marks. The spine is east, the watch cabin north.' },
        { say: 'The galley: a scrubbed wooden table made for sixty people, with ninety years of one person at a time worn into the end by the stove. That end is laid, and hasn’t been cleared. The handover recorder stands beside it, with its spools, and Osric sits at it in amber light with his hands folded, waiting to be asked something. Along the far wall are the caretakers’ marks. The spine is east, the watch cabin north.' }
      ],
      exits: { e: 'spine', n: 'cabin' },
      items: ['chisel'],
      noexit: NOEXIT,
      listen: [{ if: 'gathered', say: 'Six people breathing, and somebody’s spoon. You had forgotten what a room sounds like.' }, { if: 'ch<=1 !clue:spoons', say: 'A tick, and a hum, and the beginning of a mouthful. Tick, hum, spoon. Tick, hum, spoon.' }, { say: 'The stove, ticking down. The sort of quiet that has just been talking about you.' }],
      smell: 'Leek and potato, woodsmoke, and scouring powder.'
    },
    cabin: {
      name: 'The Watch Cabin', short: 'Watch Cabin', area: 'mid', pos: [2, 2], amb: 'room', surface: 'wood',
      nouns: 'watch cabin, cabin, osrics cabin, caretakers cabin, bedroom',
      desc: [
        { if: 'ch=3 !clue:footprint', say: 'The watch cabin, with the quilt thrown back the way you left it, and the gray blanket on top of that. The frost on the deck is going, and by the bunk there’s still the shape of a bare foot in it. Osric’s shelf, Osric’s shaving mirror, the deep drawer of letters. The galley is south.' },
        { if: 'ch>=3', say: 'The watch cabin. You’ve made the bunk. You made it twice. The frost has gone from the deck, and the mark that was in it. Osric’s shelf, Osric’s shaving mirror, the deep drawer of letters. The galley is south.' },
        { say: 'The watch cabin is the smallest room on the ship and the only one that looks lived in: a bunk under a patched quilt, a shelf of books with a shaving mirror propped against them, a lamp, and under the bunk a deep, wide drawer with a brass plate on it. Nine people have slept here, ten years each. It smells of the last of them. The galley is south.' }
      ],
      exits: { s: 'galley' },
      items: ['letters', 'mirror', 'storybook'],
      verbs: { sleep: { do: 'run:bed' } },
      noexit: NOEXIT,
      listen: 'Your own ears. This is where the ship is quietest. You imagine that you’d get used to it, and then you imagine being used to it.',
      smell: 'Pipe tobacco that he can’t have had for years, and clean wool.'
    },
    lock: {
      name: 'The Garden Lock', short: 'Garden Lock', area: 'mid', pos: [4, 3], amb: 'wind', surface: 'metal',
      nouns: 'garden lock, lock, airlock, antechamber',
      desc: [
        { if: 'up_lettie', say: 'The garden lock, warm and wet and smelling of earth. The inner door is hooked back. Somebody has already moved half the seedlings home. The garden is east, the spine west.' },
        { if: 'solved:roof', say: 'The garden lock: a small iron room between the ship and the garden. The gear case hangs open with your four wheels in it. Two cold suits on their hooks. Trays of seedlings all over the floor. The vent panel flickers to itself. The inner door, east, is open now. The spine is west.' },
        { say: 'The garden lock is a small iron room with a door at each end: one back to the spine, west, and one to the garden, east, which is shut and has frost growing out of its edges like fur. A round window looks through. Two cold suits hang on hooks. On the wall are a gear case and a panel full of snow. The whole floor, for some reason, is covered with trays of seedlings.' }
      ],
      exits: { w: 'spine', e: { to: 'garden', if: 'solved:roof', fail: [
        { if: 'ch=0', say: 'The garden door has frost growing out of its edges. A small brass pointer beside it says whether there’s air on the other side. It stands at NO. There is a window.' },
        { say: 'The pointer beside the door still stands at NO. There’s no air in there: the garden’s roof is wide open. You’d have to shut it first: *examine gear case*.' }] } },
      noexit: NOEXIT,
      listen: [{ if: 'solved:roof', say: 'Drips. The whole garden is dripping.' }, { say: 'The door, ticking with cold. On the other side of it there is no sound at all, and there isn’t going to be.' }],
      smell: 'Cold iron, and tomato leaves.'
    },
    garden: {
      name: 'The Garden', short: 'Garden', area: 'mid', pos: [5, 3], amb: 'night', surface: 'earth',
      nouns: 'garden, orchard, greenhouse, gardens',
      desc: [
        { if: 'ch>=5', say: 'The garden, by its night lamps. It’s a ruin, and it’s alive. Along one bough of the old tree, if you put your face right up to it, there are eleven green points, none of them bigger than a grain of rice. Osric is under the tree, in his chair, with her coat over his knees and a candle by his feet. The garden lock is west.' },
        { if: 'here:lettie', say: 'The garden has thawed. It’s black and brown and sodden and it looks like the end of the world, and Lettie Oduya is on her knees in the middle of it with her sleeves rolled up, talking to it. The old tree drips. Osric is still in his wicker chair, and she’s put her coat over his knees. The garden lock is west.' },
        { if: 'ch>=3', say: 'The garden is thawing from the top down. The glass is going back to water, a leaf at a time, and every leaf that lets go comes down black. Osric Vance is in his wicker chair under the tree, with nothing round his shoulders but his good blue jacket. The blanket isn’t here. You know exactly where it is. The garden lock is west.' },
        { if: 'covered', say: 'The garden under its shut roof, white and still, starting to drip. The old apple tree. The mast. Four flat stones in the grass, and Osric Vance in his wicker chair with a gray blanket round him, as if he’d dropped off. The garden lock is west.' },
        { say: 'It is the most beautiful thing you have ever seen, and you would give a good deal not to be looking at it.\nEverything is still here. Every leaf on the old apple tree is there, and every one is glass. The tomatoes hang in red glass bunches. The air that went out left its breath behind as it went, and it froze where it fell, so that the grass stands up in white blades that ring when you walk. The eight petals of the roof are shut over your head.\nUnder the tree is a steel mast, and at the foot of the mast, in a wicker chair, is Osric. The garden lock is west.' }
      ],
      exits: { w: 'lock' },
      items: ['watch', 'page'],
      noexit: NOEXIT,
      listen: [
        { if: 'ch>=3', say: 'Dripping, and under the dripping, a hum. The bees have noticed.' },
        { say: 'A leaf lets go of its twig, and rings on the way down. Then, when you hold your breath, something else: low, steady, and alive. It’s coming from the hive.' }
      ],
      smell: [{ if: 'ch>=3', say: 'Wet earth, rot, and somewhere in it, obstinately, apples.' }, { say: 'Nothing. It’s too cold to smell of anything.' }]
    },
    // ------------------------------------------------ the old school
    school: {
      name: 'The Schoolroom', short: 'Schoolroom', area: 'up', pos: [4, 2], amb: 'room', surface: 'wood',
      nouns: 'schoolroom, school, classroom, old school',
      desc: [
        { if: 'ch>=5', say: 'The schoolroom, with thirty small desks and nobody late. All those crayon captains look down at you from the wall. They got the hair right. The ladder goes down to the spine.' },
        { say: 'Thirty small desks in rows, their lids carved by four generations of people who should have been listening. The wall at the back is solid with children’s drawings. Paper boats hang from the ceiling on threads, hundreds of them, turning a little as you come in. There’s a glockenspiel on the teacher’s table, and a constellation painted on the blackboard wall with a rhyme under it. On a shelf, a clean square in the dust shows where a pair of scales has always stood. The ladder goes down to the spine.' }
      ],
      exits: { d: 'spine' },
      noexit: NOEXIT,
      listen: 'Two hundred paper boats, turning on their threads. It sounds like somebody about to say something.',
      smell: 'Chalk, wax crayon, and poster paint.'
    },
    // ------------------------------------------------ below
    air: {
      name: 'The Air Plant', short: 'Air Plant', area: 'low', pos: [4, 5], amb: 'engine', surface: 'grate',
      nouns: 'air plant, air, plant room, fans, below',
      desc: [
        { if: 'ch>=5', say: 'The air plant, with thirty fans turning and a chalked sum that you could finish now. The spine is up the ladder, the workshop east, the memory core west.' },
        { say: 'The air plant breathes for everybody. Thirty fans stand in two rows, each as tall as a door, and twenty-nine of them are painted green; the last one has been left bare, and there’s a small brass plate on it. Big green tanks. A row of little current meters with their discs behind glass. And on the side of the nearest tank, in chalk, somebody has been doing sums. The spine is up the ladder, the workshop east, the memory core west.' }
      ],
      exits: { u: 'spine', e: 'workshop', w: 'core' },
      items: ['maintlog'],
      noexit: NOEXIT,
      listen: 'Thirty fans, very slightly out of step, like a congregation. You find that you’re breathing along.',
      smell: 'Warm dust, machine oil, and wet stone.'
    },
    workshop: {
      name: 'The Workshop', short: 'Workshop', area: 'low', pos: [5, 5], amb: 'room', surface: 'metal',
      nouns: 'workshop, tool room, engineers shop, film room',
      desc: [
        { if: 'here:bexley', say: 'The workshop, with its engineer in it. There’s a kettle on the forge, and a bicycle in pieces on the floor that was not there before. The film viewer has a rag over it. The air plant is west.' },
        { say: 'The workshop has a tool for everything and a painted outline on the wall for every tool, so that you can see at a glance what’s missing. Nothing is missing. A bench, a small forge, tins of screws in order of size. In the corner stands the film viewer, with last night’s reel still in it: the ship’s cameras write to film, because film can’t be argued with. The air plant is west.' }
      ],
      exits: { w: 'air' },
      items: ['notebook'],
      noexit: NOEXIT,
      listen: [{ if: 'here:bexley', say: 'A file going back and forth, and somebody not quite whistling.' }, { say: 'The bulb in the viewer, humming.' }],
      smell: 'Solder, cutting oil, and hot dust.'
    },
    core: {
      name: 'The Memory Core', short: 'Memory Core', area: 'low', pos: [3, 5], amb: 'static', surface: 'metal',
      nouns: 'memory core, core, memory, junipers memory, threads',
      desc: [
        { if: 'remembers', say: 'The memory core: ninety years of threads hanging in the warm dark, and not a gap in any of them. The one for the second of March is slightly crooked where you tied it. Juniper keeps coming back to look. The air plant is east.' },
        { if: 'solved:core', say: 'The memory core. The case that holds yesterday’s thread stands open, with the two cut ends hanging in it, and between them a space the length of your hand. The air plant is east.' },
        { say: 'You have to duck to get in, and then you forget to stand up again. It’s dark and warm, and it is full of threads: thousands and thousands of them, hanging from the ceiling in rows, one for every day, strung with glass beads as small as seeds, a bead a minute. They stir when you breathe. Eight little silver chimes hang by the door. There’s a low stool, and in front of the stool, in a glass case, the newest thread of all. The air plant is east.' }
      ],
      exits: { e: 'air' },
      noexit: NOEXIT,
      listen: 'Millions of beads, just touching. It’s the sound of rain a long way off, if the rain were days.',
      smell: 'Warm glass and beeswax.'
    },
    // ------------------------------------------------ forward
    bow: {
      name: 'The Bow Window', short: 'Bow Window', area: 'fore', pos: [3, 2], amb: 'night', surface: 'metal',
      nouns: 'bow, bow window, window room, observatory, front of the ship',
      desc: [
        { if: 'solved:door', say: 'The bow window, and everything there is on the other side of it. In the north wall the captain’s door stands open, and warm light comes out along the deck. The spine is south, the captain’s cabin north.' },
        { if: 'ch>=5', say: 'The bow window, and everything there is on the other side of it. Caspian has turned the chair round, and he’s sitting in front of it with his chin on his fists. In the steel wall beside him, under seven coats of paint, is the captain’s door, and in the door is the slot. The spine is south.' },
        { if: 'here:caspian', say: 'The bow window, and everything there is on the other side of it, and Caspian Reyes, sitting with his back to the lot. Telescope, telescope book, chart table; and, in the steel wall beside the window, a door that nobody has used in years. The spine is south.' },
        { say: 'You come out of the corridor and there isn’t any wall. There’s a window, from the deck to over your head, and past it is where you’re going. It’s all quite still. You’re doing a tenth of the speed of light and it looks like a painting.\nThere’s a brass telescope with a book chained to it, a chart table, and one worn chair. Beside the window, under seven coats of gray paint, there’s a steel door with a letter slot, marked CAPTAIN. The spine is south.' }
      ],
      exits: { s: 'spine', n: { to: 'captain', if: 'solved:door', fail: [
        { if: 'ch>=5 posted', say: 'The captain’s door is shut. The little glass studs in it are lit now. *Examine captain’s door*.' },
        { if: 'ch>=5', say: 'The captain’s door has no handle on this side. It has a slot. *Examine letter slot*.' },
        { say: 'The captain’s door has no handle on this side, and seven coats of paint. The captain is asleep in the Hall, and it would be bad manners to go through her things.' }] } },
      noexit: NOEXIT,
      listen: [{ if: 'ch>=3 !met:ingrid', say: 'The glass, ticking in the cold. And behind the captain’s door, or behind the paint, or in your own head, a small clear clink, like a cup being put down on a saucer.' }, { say: 'The glass, ticking in the cold. You could hear a star, you think, if they made any noise.' }],
      smell: 'Cold brass, and old paint.'
    },
    captain: {
      name: 'The Captain’s Cabin', short: 'Captain’s Cabin', area: 'fore', pos: [3, 1], amb: 'room', surface: 'wood',
      nouns: 'captains cabin, cabin, sols cabin, inner room',
      desc: [
        { if: 'gathered', say: 'The captain’s cabin, with the lamp still on. She has washed both cups. The names go up the wall into the dark. The bow window is south.' },
        { say: 'It’s a plain little room, very tidy, and it is warm. A desk with a lamp. A narrow bed, made. A shelf of notebooks, forty years of them, with the dates on their backs. On the sill, in a jam jar, an apple twig has put out roots. There are two cups on the desk.\nOne wall is covered from the skirting to the ceiling with names, in small, even capitals. You find that you don’t want to turn your back on it. The bow window is south.' }
      ],
      exits: { s: 'bow' },
      items: ['jar'],
      noexit: NOEXIT,
      first: { do: 'run:meets' },
      listen: 'A clock. It’s the only clock on the ship that anybody winds.',
      smell: 'Lamp oil, black tea, and apples.'
    }
  };

  // ================================================================ ITEMS
  var STRIP10 = 'A strip of gummed paper as long as your hand, torn across. It was the seal on your own cradle, and it broke when the lid opened. TEN, it says, in small even capitals. SLEEP WELL. YOU’LL WAKE UP THERE. I. SOL, CAPTAIN. 9 JUNE 2303.\nNext to her name is her stamp: a little sun in gold ink, with eight rays, and one of the rays is shorter than the others. She put every single person on this ship to bed, and sealed every one herself. It took her four years. You remember her thumb, smoothing it down.';
  var OSRIC_LETTER = 'The envelope says: For Ten, when it’s quiet.\n“Dear Ten,\nI wrote this in my second year, when I’d stopped being frightened and before I got fat, so take it as from a man in his prime.\nThe galley stove sulks unless you talk to it. The third year is the worst; in the third year, plant something. Salt goes in after. If you hear bare feet in the night, that’s the ship cooling. I decided so in my first week, and it’s been a great comfort.\nTalk to Juniper. It will tell you it doesn’t need it. It can’t lie, but it can be polite, and that’s where you have to listen.\nThere was a little sun scratched by my mark in the galley, my very first morning. I never found out who to thank for it.\nAnd read to them, if you can stand the sound of yourself. They can’t hear it. I’ve been doing it every night regardless, and I’ll tell you a thing I’ve told nobody. Some nights they breathe in time.\nYour friend, though we haven’t met, O. V.”';
  var LAST_LETTER = 'The last of a hundred and twenty. The date is the twenty-eighth of February.\n“Dear L.,\nIt’s ten years on Saturday. You’d say I’ve let the paths go. I have let the paths go.\nThere’s somebody else aboard. Don’t laugh. The air comes out one too many every night, and I’ve checked the sum until it’s got holes in it. So I’ve been leaving out a second bowl. Nobody comes. In the morning I eat it myself, and I say, out loud, Suit yourself.\nI don’t think it’s anybody bad. I think it’s somebody who’s got into the way of not being seen, and can’t think how to stop. I was like that for most of my thirties.\nIf they ever do sit down I’ll ask them what the matter is. It’s surprising how few people have ever been asked.\nThe tree’s well. I read to it as well now. It’s that sort of winter.\nI should have asked you to stay up. I mean, I did ask you. I should have asked you better.\nO.”';
  var CUT_PAGE = 'A page from the medical log, cut out with something very sharp. It’s Dr. Sato’s hand, upright, blue-black, and a good deal smaller than usual.\n“11 February 2361. Patient: self. Woke at 3. Footsteps in the spine, light and quick, like bare feet. No one. Ship’s count: one.\n14 February. Galley. Two cups on the drainer. I use one cup. Both were warm.\n19 February. I have counted my own pulse and it is excellent. I note that I am now frightened of a cup.\n2 March. My relief wakes today. Nineteen days. Diagnosis: ten years alone. Treatment: none. I shall remove this page. A doctor who hears footsteps is of no use to anybody.”';
  var NOTE_TEXT = 'A small square of stiff cream paper, folded once. It has been carried in a wallet for a long time.\nOn the outside, in Caspian’s handwriting, in a hurry: Captain. Vesper is RED. Checked three nights. Please advise. C. Reyes, Seven. 4 April 2363.\nOn the inside, in small even capitals: NOTED. SAY NOTHING. 13 APRIL.\nThere’s no signature. There is a little sun, in gold ink, with one ray shorter than the others.';
  var NOTEBOOK = 'An oily notebook with a pencil through its spine. B. TAN. 2341–51. MINE.\nPage after page of small, furious drawings. One is a brass handle, seen from four sides: INSIDE HANDLES. FRONT ROW ONLY. So whoever’s on call can get up without waiting for somebody to come and let them out. A list under it, ticked off: CAPTAIN. 5. 6. 7. 8. 9. 10. And next to the first tick: HERS FIRST. SHE ASKED.\nA few pages on, one page has been cut out. Whatever was drawn on it, she pressed so hard that it came through: a little box, with a thumb switch.';
  var MAINT = 'THE MAINTENANCE LOG, volume nine. Osric’s round hand, mostly, and mostly about gaskets.\n“5 August 2389. Fan Thirty has a noise in it like a cat being sat on. Beyond me. Have asked Juniper to wake somebody who knows what they’re doing.”\nAnd then nine days in another hand altogether, small, square and cross: “5 Aug. Bearing. Rust. 6 Aug. Still bearing. 9 Aug. Not bearing, idiot, it’s the housing. 14 Aug. Fixed. B.T.”\n“14 August. She’s gone back under,” Osric has written. “She cried in the soup. I’m not to say so.”';
  var STORYBOOK = 'A school exercise book in a cover of brown paper. OSRIC AT EIGHT, written down by Class Two so that nobody would forget. Every page is a different child’s handwriting, year after year of them. Page nine is yours. You spelled wolf four ways.\nInside the cover the teacher has ruled a staff and put in the tune that came before the story every night, with the names of the notes under it: E, G, A, G, E, D, E, C. Eight notes, for eight o’clock.\nThe last page is headed: The Ship Where Everybody Slept, Part One. 18 January 2301. It stops at the bottom of the page with the words: To be continued.';
  var TRACING = 'A sheet of tracing film, soft with handling. The stars over the bow, pricked out in white ink, very exact, the way they looked in the year the ship left Earth. One of them isn’t white. It’s a dot of gold leaf, no bigger than a pinhead, and beside it in tiny letters is the word HOME.';

  S.items = {
    card: {
      name: 'white card', nouns: 'card, white card, note, osrics card, good morning', art: 'lq_card', doc: true,
      desc: { say: 'A plain white card, propped where somebody waking up would see it. On the front, in a round, unhurried hand: Good morning, Ten. — O.\nOn the back, smaller: Soup’s in the flask. Don’t get up.' },
      keep: { say: 'You keep it. It’s the first thing anybody has said to you in eighty-eight years.' }
    },
    blanket: {
      name: 'gray blanket', nouns: 'blanket, gray blanket, wool, red stitch, gray wool blanket', art: 'lq_blanket',
      desc: [
        { if: 'ch>=3', say: 'The gray wool blanket, with a red stitch in one corner. You put it round a dead man, and somebody took it off him again and tucked it round you. You turn it over in your hands. It smells of woodsmoke, and of snow, and very faintly of apples.' },
        { say: 'A gray wool blanket, thick and soft with washing, with one red stitch in a corner. It has been folded into a square by somebody who took trouble over the edges. It was warm when you woke. It was warmed for you.' }
      ],
      keep: { say: 'It’s the only warm thing you own. You hang on to it.' },
      verbs: {
        use: [{ if: 'in:cabin ch>=3', say: 'You fold it along the old creases.' }, { say: 'You pull it round your shoulders for a minute. It’s warm. It was meant to be somebody else doing this.' }],
        wear: { say: 'You pull it round your shoulders for a minute. It’s warm. It was meant to be somebody else doing this.' },
        'use:body': { do: 'run:cover' }, 'give:body': { do: 'run:cover' }, 'put:body': { do: 'run:cover' }
      }
    },
    flask: {
      name: 'flask of soup', nouns: 'flask, soup, flask of soup, leek and potato, brass flask, thermos', art: 'lq_flask',
      desc: [
        { if: 'thawed', say: 'A dented brass flask with a cup for a lid. Empty now. It still smells of leeks.' },
        { say: 'A dented brass flask with a cup for a lid. Leek and potato. It’s still hot: he can’t have filled it before half past two this morning.' }
      ],
      keep: [{ if: 'thawed', say: 'You keep the flask. You’ll want to give it back to somebody.' }, { say: 'You’ll want that.' }],
      verbs: {
        make: [{ if: 'in:galley', say: 'You’ve got leeks, and you’ve got a stove. You put the salt in after. You stand there, and you remember that you’ve remembered the salt, and there’s nobody to tell.' }, { say: 'You’d need a stove for that, and somebody to have forgotten the salt.' }],
        cook: [{ if: 'in:galley', say: 'You’ve got leeks, and you’ve got a stove. You put the salt in after. You stand there, and you remember that you’ve remembered the salt, and there’s nobody to tell.' }, { say: 'You’d need a stove for that, and somebody to have forgotten the salt.' }],
        drink: [{ if: 'thawed', say: 'There’s a spoonful left. You drink it, cold. He was right about the salt.' }, { say: 'You drink a cupful, standing up.{fx:sip} It’s the best thing that has ever happened to you. You make yourself stop at half.' }],
        eat: [{ if: 'thawed', say: 'There’s a spoonful left. You drink it, cold. He was right about the salt.' }, { say: 'You drink a cupful, standing up.{fx:sip} It’s the best thing that has ever happened to you. You make yourself stop at half.' }],
        use: [{ if: 'in:lock ch>=1 !thawed', do: 'run:thaw' }, { if: 'thawed', say: 'There’s a spoonful left. You drink it, cold. He was right about the salt.' }, { say: 'You drink a cupful, standing up.{fx:sip} It’s the best thing that has ever happened to you. You make yourself stop at half.' }],
        'use:gearcase': { do: 'run:thaw' }, 'pour:gearcase': { do: 'run:thaw' }, 'put:gearcase': { do: 'run:thaw' }, 'give:gearcase': { do: 'run:thaw' }
      }
    },
    strip10: {
      name: 'your own seal', proper: true, nouns: 'seal, paper seal, my seal, strip, paper strip, my strip, torn paper, gummed paper', art: 'lq_strip',
      desc: { do: 'clue:hersun', say: STRIP10 },
      keep: { say: 'You keep it. You’d like to show it to somebody, and say: well, I’m up.' }
    },
    watch: {
      name: 'Osric’s watch', proper: true, nouns: 'watch, wristwatch, osrics watch, wrist watch, strap', art: 'lq_watch', hidden: '!osric_seen',
      desc: { do: 'clue:watch', say: 'A plain steel wristwatch with a cracked strap, the kind you wind. It stopped when the cold got to it, at thirteen minutes past three.' },
      take: { do: 'give:watch clue:watch sfx:pickup', say: 'You undo the strap. It takes a while, because of your fingers. You tell him you’ll look after it.\nIt has stopped at thirteen minutes past three.' },
      keep: { say: 'You told him you’d look after it.' },
      verbs: { use: { say: 'You give the crown half a turn, and stop. It doesn’t seem to be up to you.' }, wind: { say: 'You give the crown half a turn, and stop. It doesn’t seem to be up to you.' }, fix: { say: 'You give the crown half a turn, and stop. It doesn’t seem to be up to you.' } }
    },
    page: {
      name: 'sheet of paper', nouns: 'paper, page, sheet, sheet of paper, blank page, blank paper, story', art: 'lq_page', hidden: '!osric_seen',
      desc: { do: 'clue:blank', say: 'The sheet of paper he was reading from. You hold it up to the light, and turn it over, and turn it back. There’s nothing on it. There’s nothing on either side.' },
      take: { do: 'give:page clue:blank sfx:paper', say: 'You ease it out from between his finger and thumb. It’s the last page of the story he was reading.\nIt’s blank. It’s blank on both sides.' },
      keep: { say: 'You keep it flat, inside your shirt, as if there were something on it to smudge.' },
      verbs: { write: { say: 'You wouldn’t know how to start.' }, use: { say: 'There’s nothing to read. You turn it over anyway, and it makes a good clear sound.' }, turn: { say: 'You turn it over. There’s nothing on it, and it makes a good clear sound.' } }
    },
    chisel: {
      name: 'mark chisel', nouns: 'chisel, mark chisel, small chisel, tool', art: 'lq_chisel',
      desc: 'A small steel chisel with a pear-wood handle, worn to the shape of nine different hands. It lives on the ledge under the marks and is used once every ten years.',
      keep: { say: 'It might be wanted again.' },
      verbs: {
        'use:marks': { do: 'run:cutmark' }, 'use:glass': { do: 'run:breakwax' }, 'open:glass': { do: 'run:breakwax' },
        use: [{ if: 'in:galley', do: 'run:cutmark' }, { if: 'in:hall', do: 'run:breakwax' }, { say: 'There’s nothing here you’d take a chisel to.' }]
      }
    },
    osricletter: {
      name: 'Osric’s letter', proper: true, nouns: 'letter, osrics letter, letter from osric, letter to ten, letter to me, my letter, envelope', art: 'lq_letter', doc: true,
      desc: { do: 'set:osl', say: OSRIC_LETTER },
      keep: { say: 'You keep it. You’ve had one letter in your life, and this is it.' }
    },
    mirror: {
      name: 'shaving mirror', nouns: 'mirror, shaving mirror, round mirror, osrics mirror', art: 'lq_mirror',
      desc: 'A round shaving mirror with a chipped edge and a wire stand, from Osric’s shelf. You look like somebody who has been asleep for eighty-eight years.',
      verbs: { 'use:mirrors': { do: 'run:mirrors' }, 'put:mirrors': { do: 'run:mirrors' }, 'give:mirrors': { do: 'run:mirrors' }, use: [{ if: 'in:garden', do: 'run:mirrors' }, { say: 'You look at yourself for a moment. It’s still you. It’s good to have that settled.' }] }
    },
    letters: {
      name: 'bundle of letters', hidden: '!clue:letters', nouns: 'letters, bundle, bundle of letters, letters to l, to l, hundred and twenty letters, string', art: 'lq_letters',
      desc: { do: 'clue:letters', say: 'A hundred and twenty envelopes, tied in tens with garden twine. One for the first of every month for ten years. Each one says the same thing on the front, in Osric’s round hand: To L.\nNone of them has been opened. You haven’t, either. There are rules about the drawer.' },
      take: [
        { if: 'up_lettie', do: 'give:letters clue:letters sfx:paper', say: 'You lift out the whole bundle. It weighs about as much as a cat.\n@juniper: The rule is that you may only take your own. I think delivering is different. I’ve decided that delivering is different.' },
        { do: 'clue:letters', say: 'To L., says the top one, and so does the next, and so do all of them. A hundred and twenty, tied up with garden twine.\n@juniper: You may put in whatever you like. You may only take out what’s yours. It’s the one rule that nobody has ever broken.\nSo you leave them. But somebody ought to have them.' }
      ],
      keep: { say: 'They aren’t yours to leave lying about.' },
      verbs: { use: { say: 'They aren’t addressed to you.' }, open: { say: 'They aren’t addressed to you. You know how you’d feel.' }, read: { say: 'You read the top envelope, front and back. To L. That’s as much of it as is yours to read.' } }
    },
    lastletter: {
      name: 'February letter', article: 'the', nouns: 'last letter, letter to l, last letter to l, february letter', art: 'lq_letter', doc: true,
      desc: { say: LAST_LETTER },
      keep: { say: 'Lettie lent it to you. She was quite clear about lent.' }
    },
    storybook: {
      name: 'exercise book', nouns: 'exercise book, book, storybook, story book, osric at eight, tune, notes, school book', art: 'lq_notebook', doc: true,
      desc: { do: 'clue:tune', say: STORYBOOK },
      keep: { say: 'It’s partly yours, after all.' }
    },
    drawing: {
      name: 'crayon drawing', nouns: 'crayon drawing, my drawing, picture, drawing of the captain, crayon picture', art: 'lq_drawing',
      desc: { do: 'clue:cuffs', say: 'A crayon drawing on gray school paper. CAPTAIN SOL BY {me} AGE 7. She’s lying in a long glass box with her hands folded, smiling much more than she did. You took a lot of trouble over the coat. It’s navy blue, and there’s a gold sun on each cuff, with eight rays; and one of the rays is short, because that’s how it really was, and you were a child who noticed.' },
      keep: { say: 'You keep it. It’s good, for seven.' }
    },
    loopswitch: {
      name: 'brass loop switch', nouns: 'loop switch, switch, brass box, little box, brass loop switch, box', art: 'lq_switch',
      desc: { do: 'clue:switch', say: 'A brass box the size of a matchbox, with a thumb switch and two spring clips, beautifully made. Clip it to a camera’s cable, and press, and the camera goes back twenty minutes and shows the same twenty minutes again, over and over, until you press it the other way. It isn’t on any plan of the ship. In one corner, very small, somebody has filed a wrench.' },
      keep: { say: 'You put it back in your pocket. It’s evidence, and it’s also rather lovely.' },
      verbs: { use: [{ if: 'in:spine', say: 'You could clip it to the camera’s cable. It’s been done once this week already. You put it back in your pocket.' }, { say: 'It wants a camera’s cable to bite on. You press the thumb switch, and it goes *tock*, very softly, like a well-made door.' }] }
    },
    notebook: {
      name: 'oily notebook', nouns: 'notebook, oily notebook, bexleys notebook, engineers notebook, drawings', art: 'lq_notebook', doc: true,
      desc: { do: 'clue:handles', say: NOTEBOOK }
    },
    maintlog: {
      name: 'maintenance log', nouns: 'maintenance log, log, logbook, volume nine, air log', art: 'lq_logbook', doc: true,
      desc: { do: 'clue:fan30', say: MAINT }
    },
    drkey: {
      name: 'small steel key', nouns: 'key, small key, steel key, small steel key, doctors key, imogens key, key to the mast', art: 'lq_key',
      desc: 'A small steel key on a loop of surgical tape. The tag, in upright blue-black ink, says: DREAM CHANNEL. TO BE SIGNED FOR. The last four lines of the tag are all signed O. Vance, and all in pencil, as if he’d meant to come back and do it properly.',
      keep: { say: 'It has to be signed for. You’d rather not lose it.' },
      verbs: { 'use:mast': { say: 'It opens the little lid on the cup at the foot of the mast. It’s the light that’s wanted next: *use sun mirrors*.' }, 'use:mirrors': { do: 'run:mirrors' }, use: [{ if: 'in:garden !solved:relay', do: 'run:mirrors' }, { if: 'solved:relay', say: 'It had one thing to open, and it’s opened it.' }, { say: 'It opens the little lid on the cup at the foot of the mast, in the garden.' }] }
    },
    strip5: {
      name: 'Bexley’s seal', proper: true, nouns: 'seal, bexleys seal, strip five, seal five, paper strip', art: 'lq_strip',
      desc: { do: 'clue:seal_bexley', say: 'The gummed paper seal from cradle Five, torn across where you broke it. FIVE. B. TAN. BACK IN THE DRAWER. SEALED BY O. VANCE, 14 AUGUST 2389. TO BE CONTINUED.\nIt was whole until you broke it. Whoever has been walking about this ship for the last three weeks, it wasn’t her. But it says 2389. It ought to say 2351.' }
    },
    strip6: {
      name: 'Imogen’s seal', proper: true, nouns: 'seal, imogens seal, strip six, seal six, paper strip', art: 'lq_strip',
      desc: { do: 'clue:seal_imogen', say: 'The gummed paper seal from cradle Six, torn across where you broke it. SIX. DR. I. SATO. SEALED BY C. REYES, 11 MARCH 2361. He has pricked it all over with a pin. When you hold it to the light it’s the stars over the bow, every one in its place.\nIt was whole until you broke it. Nobody could have peeled that off and put it back.' }
    },
    strip7: {
      name: 'Caspian’s seal', proper: true, nouns: 'seal, caspians seal, strip seven, seal seven, paper strip', art: 'lq_strip',
      desc: { do: 'clue:seal_caspian', say: 'The gummed paper seal from cradle Seven, torn across where you broke it. SEVEN. CASPIAN REYES. HE’S TALKED ENOUGH. SEALED BY L. ODUYA, 11 MARCH 2371. Under it, stuck flat, there was one apple leaf, twenty years old, gone to brown lace.\nIt was whole until you broke it, and so was the leaf.' }
    },
    strip8: {
      name: 'Lettie’s seal', proper: true, nouns: 'seal, letties seal, strip eight, seal eight, paper strip', art: 'lq_strip',
      desc: { do: 'clue:seal_lettie', say: 'The gummed paper seal from cradle Eight, torn across where you broke it. EIGHT. LETTIE ODUYA. SEALED BY O. VANCE, 11 MARCH 2381. SLEEP WELL. Under it he’d laid a sprig of apple blossom. It’s ten years old and the color of tea, and there isn’t a petal missing.\nIt was whole until you broke it.' }
    },
    cutpage: {
      name: 'missing page', nouns: 'missing page, cut page, page from the log, log page', art: 'lq_page', doc: true,
      desc: { do: 'clue:cutpage', say: CUT_PAGE }
    },
    note: {
      name: 'cream note', nouns: 'note, cream note, folded note, captains note, reply, say nothing', art: 'lq_note', doc: true,
      desc: { do: 'clue:note', say: NOTE_TEXT }
    },
    tracing: {
      name: 'star tracing', nouns: 'tracing, star tracing, tracing film, star chart, chart, film', art: 'lq_tracing',
      desc: { say: TRACING },
      verbs: { 'use:bwindow': { do: 'run:overlay' }, 'put:bwindow': { do: 'run:overlay' }, use: [{ if: 'in:bow', do: 'run:overlay' }, { say: 'It wants the bow window behind it.' }] }
    },
    wax: {
      name: 'wax sun', nouns: 'wax, wax sun, gold wax, captains seal, broken seal, sun', art: 'lq_waxsun',
      desc: 'Half a disc of gold wax with half a sun pressed into it: four rays, and one of the four is short. It isn’t brittle. It still takes a thumbprint.',
      keep: { say: 'It belongs to the captain. You ought to give it back.' },
      verbs: { 'use:slot': { do: 'run:post' }, 'put:slot': { do: 'run:post' }, 'give:slot': { do: 'run:post' }, 'push:slot': { do: 'run:post' }, use: [{ if: 'in:bow', do: 'run:post' }, { say: 'It’s hers. There’s a letter slot in her door, up at the bow.' }] }
    },
    jar: {
      name: 'jam jar', nouns: 'jar, jam jar, cutting, apple twig, twig, apple cutting, roots', art: 'lq_jar',
      desc: { do: 'set:seen_jar', say: 'A jam jar of water with an apple twig in it. The end has been cut at quite the wrong angle, and it has put out roots anyway, white and thick as string.' },
      take: [{ if: 'gathered', do: 'give:jar set:seen_jar sfx:pickup', say: 'There’s a slip of paper under it, in small even capitals. FOR MISS ODUYA, IF SHE WILL HAVE IT.' }, { say: '@ingrid: I’d be obliged if you would leave that where it is for the moment.' }],
      verbs: { use: { say: 'It’s getting on very well without your help. It wants somebody who knows where to put it.' } }
    },
    ventkey: {
      name: 'captain’s key', article: 'the', nouns: 'key, captains key, vent key, brass key', art: 'lq_key',
      desc: 'A brass key with a bow like a sun, one ray short. The short one is worn down, not broken: it’s where a thumb goes. She has had it for two hundred and fourteen years, and for forty seconds.',
      keep: { say: 'You don’t want it. You don’t want it lying about, either.' },
      verbs: { use: { say: 'It fits one lock, and it’s been turned in it.' } }
    },
    beads: {
      name: 'forty-one beads', bare: true, nouns: 'beads, forty one beads, thread, string of beads, minutes, junipers minutes, missing minutes', art: 'lq_beads',
      desc: 'Forty-one glass beads as small as seeds, on a hand’s length of thread, knotted at both ends so that none of them should be lost. If you hold them close to your ear they aren’t quite silent.',
      keep: { say: 'They’re forty-one minutes of somebody’s life. You aren’t going to put them down just anywhere.' },
      verbs: {
        'use:cut': { do: 'run:string' }, 'put:cut': { do: 'run:string' }, 'give:juniper': { do: 'run:string' },
        'use:drawer': { do: 'run:keepbeads' }, 'put:drawer': { do: 'run:keepbeads' },
        use: [{ if: 'in:core', do: 'run:string' }, { if: 'in:cabin', do: 'run:keepbeads' }, { say: 'They go back on their thread, in the memory core; or they go in the letter drawer, for later.' }]
      }
    }
  };
  S.items.card.verbs = { use: { say: 'You prop it up, the way he had it, and stand back. It still says good morning.' } };
  // using a thing that is only there to be read, or looked at, is reading it
  Object.keys(S.items).forEach(function (id) {
    var it = S.items[id]; it.verbs = it.verbs || {};
    if (it.verbs.use) return;
    it.verbs.use = [].concat(it.desc).map(function (r) {
      r = typeof r === 'string' ? { say: r } : r;
      return Object.assign({}, r, { if: function (St, ctx) { return !ctx.with && (!r.if || ctx.cond(r.if)); } });
    });
  });
  // everything you have picked up, you keep, unless it says otherwise
  Object.keys(S.items).forEach(function (id) { var it = S.items[id]; if (!it.keep) it.keep = { say: 'You keep hold of it. Somebody may want to see it.' }; });

  // ================================================================ FEATURES
  var SPEAKER = [
    { if: 'solved:tune', say: 'A round brass speaker in the wall. It’s only a speaker now. Juniper says thank you for it anyway, whenever it catches you looking.' },
    { do: 'puzzle:tune', say: 'A round brass speaker, roaring softly, with three knobs beside it. There’s a voice in there. It’s saying the same few words over and over, very politely, the way you’d talk to somebody through a bathroom door.' }
  ];
  var BALANCE = [
    { if: 'solved:air', say: 'The schoolroom balance, standing level. Twenty-three, and twenty-three, and five. You took it apart and did it again, and it said the same thing again.' },
    { if: 'solved:tune', do: 'set:label set:gauge_read puzzle:air', say: 'A brass balance from the schoolroom, with a box of weights. There’s a luggage label tied to it in Osric’s round hand: DON’T TAKE MY WORD FOR ANYTHING. WEIGH IT.\nSo he left you a note, and a pair of scales, and he expected you to need them.' },
    { do: 'set:label', say: 'A brass balance from the schoolroom, with a box of weights. There’s a luggage label tied to it in Osric’s round hand: DON’T TAKE MY WORD FOR ANYTHING. WEIGH IT.\nYou’d weigh it if you knew what it was. The lamp on the ceiling taps the speaker with one small brass finger.' }
  ];
  var GAUGE = [
    { if: 'ch>=5', do: 'set:gauge_read clue:gaugelit', say: 'The gauge says six. That’s you, and the four you’ve woken, and her. It’s been saying one more than anybody else since nine minutes to four on the night he died, and it’s been right the whole time.' },
    { if: 'count:up=4', do: 'set:gauge_read clue:gaugelit', say: 'The gauge says six. There’s you, and there are the four that you’ve woken. You do it on your fingers, and you need the other hand.\nBelow the needle, the little drum that counts how long it’s been lit goes on turning over, a minute at a time. It was started at nine minutes to four, on the night he died.' },
    { if: 'count:up=3', do: 'set:gauge_read clue:gaugelit', say: 'The gauge says five. There’s you, and there are the three that you’ve woken, and there’s one more.\nBelow the needle, the little drum that counts how long it’s been lit goes on turning over, a minute at a time. It was started at nine minutes to four, on the night he died.' },
    { if: 'count:up=2', do: 'set:gauge_read clue:gaugelit', say: 'The gauge says four. There’s you, and there are the two that you’ve woken, and there’s one more.\nBelow the needle, the little drum that counts how long it’s been lit goes on turning over, a minute at a time. It was started at nine minutes to four, on the night he died.' },
    { if: 'count:up=1', do: 'set:gauge_read clue:gaugelit', say: 'The gauge says three. There’s you, and there’s the one that you’ve woken, and there’s one more.\nBelow the needle, the little drum that counts how long it’s been lit goes on turning over, a minute at a time. It was started at nine minutes to four, on the night he died.' },
    { if: 'ch>=3', do: 'set:gauge_read clue:gaugelit', say: 'The gauge says two. It says it in liters, but it says it.\nBelow the needle, the little drum that counts how long it’s been lit goes on turning over, a minute at a time. It was started at nine minutes to four, on the night he died.' },
    { if: 'ch>=1', do: 'set:gauge_read clue:gaugelit', say: 'The gauge says two. It says it in liters, but it says it. Below the needle, the little drum that counts how long it’s been lit is still turning over, a minute at a time. It was started at nine minutes to four this morning.' },
    { do: 'set:gauge_read clue:gaugelit', say: 'A brass gauge the size of a dinner plate, with a warm yellow bulb behind it. AIR USED IN THE LAST HOUR, says the dial, and the needle stands at 51 LITERS. Under it is a plate:\nA PERSON, AWAKE: 23\nTHE GARDEN, BY NIGHT: 8\nTHE SLEEPERS, ALL OF THEM: 5\nThere’s thick dust on the glass, forty years of it, and somebody’s warm yellow light coming through it. A little drum at the bottom counts how long the gauge has been lit. It says 3 hours and 9 minutes.' }
  ];
  var WINDOW = [
    { if: 'ch=0', do: 'run:saw_osric' },
    { if: 'solved:roof', say: 'The round window. The garden is black and dripping on the other side of it, and the roof is shut.' },
    { say: 'The round window, with frost on the far side. The white tree. The mast. The good blue jacket. He looks as though he’s about to say something. Behind him there is nothing at all, with stars in it.' }
  ];
  var GEARCASE = [
    { if: 'solved:roof', say: 'The gear case, with the four wheels you hung in it. They’ve held.' },
    { if: 'ch=0', say: 'An iron case marked ROOF, HAND GEAR. It’s furred all over with frost. Look through the window first.' },
    { if: 'thawed', do: 'puzzle:roof', say: 'The gear case stands open, steaming, and smelling of leeks. On the left is the crank. At the top right is the wheel that shuts the roof. In between there are pegs and no wheels: they’re in a tray underneath, as they should be, so that nobody can close the garden by leaning on something.' },
    { if: 'has:flask', say: 'An iron case marked ROOF, HAND GEAR, frozen shut under an inch of frost. It wants something hot. You’re holding a flask of soup. (*Use flask on gear case*.)' },
    { say: 'An iron case marked ROOF, HAND GEAR, frozen shut under an inch of frost. It wants something hot poured over it. There was a flask of soup in the wake room.' }
  ];
  var PANEL = [
    { if: 'solved:panel', say: 'The vent panel. It’s showing the picture you gave it back, a sun with one short ray, and under the sun: ROOF OPENED 03:13:20. BY CAPTAIN’S KEY. KEYED 40.0 S.' },
    { if: 'panel_on', do: 'puzzle:panel', say: 'You do what Bexley said: thumb on the left-hand button, count four, let go. The snow stops. What comes up is a picture, or the counts of one. The glass has lost its columns and rows and only remembers how many.' },
    { if: 'here:bexley', say: 'The panel is full of snow.\n@bexley: You’ve got the look of somebody who’s going to hit it. Don’t hit it. Ask me about it.' },
    { if: 'up_bexley', say: 'The panel is full of snow, and flinches when you touch it. Somebody would have to know how to talk to it. Bexley Tan built half of this wall. She’s in the workshop.' },
    { say: 'The vent panel ought to tell you who opened the roof, and how, and when. It’s full of snow. The cold cracked it. Now and then there’s a picture under the snow, for less than a second, round, with spikes.\n@juniper: I’ve tried. It’s like listening to somebody with a scarf in their mouth. It needs an engineer.' }
  ];
  var CUT = [
    { if: 'remembers', say: 'The newest thread. There’s a knot in it now, and forty-one beads, a little crooked. It goes right up to this minute; while you watch, another bead comes down.' },
    { if: 'kept', say: 'The two cut ends, and the gap. Juniper has tied a bit of garden twine across it. It says it finds that restful.' },
    { if: 'has:beads', do: 'run:string' },
    { do: 'clue:minutes', say: 'It’s the newest thread, the one for last night and today, and somebody has been at it with scissors. The bead for twelve minutes past three is there. The next one is for seven minutes to four. In between are two clean ends and forty-one minutes of nothing.\n@juniper: I found it at seven minutes to four. I was looking at the one place, and then I was looking at the other. It didn’t hurt. I would like to be clear that I’d rather it had.' }
  ];
  var PLATE = { do: 'clue:consent', say: 'A brass plate, screwed to the glass case.\nTHREAD MAY BE CUT ONLY BY HAND, ONLY FROM THIS STOOL, AND ONLY WHILE JUNIPER HOLDS IT STILL.\nThey hang so lightly that breathing moves them. You couldn’t cut one that didn’t want to be cut.\n@juniper: Yes. I’ve been reading that plate all day.\n@juniper: Nobody can take a thing out of me unless I hold still for it. So I held still.' };
  var CAMERA = [
    { if: 'ch<=1', say: 'A camera the size of a bun, on a bracket over the garden lock. It takes a picture of the spine every two minutes and writes it to film. It has a red light that’s mostly for show.' },
    { if: 'solved:film !held:loopswitch', do: 'give:loopswitch clue:switch sfx:unlock', say: 'You stand on the saddle of the bicycle, with one hand on the wall, and feel along the camera’s cable. There’s something clipped to it.\nThe lamp slides up beside you and does the fiddly part, with its one small hand. It gives you a brass box the size of a matchbox, with a thumb switch.\n@juniper: That isn’t on any plan of me.' },
    { if: 'held:loopswitch', say: 'The camera. It’s an honest camera again. It seems relieved.' },
    { say: 'A camera on a bracket over the garden lock, with a red light. Whatever went into the garden last night went past this. It writes to film, and the film goes down to the workshop.' }
  ];
  var MARKS = [
    { if: 'ch>=3', do: 'clue:suns clue:tenth', say: 'Ten marks now. A key, a fish, a ladder, a hand; a wrench, an eye, a compass, a leaf; an open book; and a small door, standing ajar, which is you.\nBeside the door, where there was clean wood last night, there’s a little sun. It has eight rays. The short one is very neat. The sawdust is still on the ledge.' },
    { if: 'solved:wall', do: 'clue:suns', say: 'Ten marks in a row, each cut by a caretaker on their first day, and beside nine of them a little sun. Five are gilded, and everybody knows about those. Four are only scratches, and you’d need a low light and a reason to look.' },
    { if: 'markcut', do: 'puzzle:wall', say: 'Your mark is cut. The door’s a bit crooked, but it’s ajar. The lamp is still holding its light flat against the wall for you, and every scratch in the varnish is standing up.' },
    { if: 'has:chisel ch>=2', do: 'run:cutmark' },
    { if: 'ch>=2', say: 'Nine marks, cut into the wood by nine caretakers, each on their first day: a key, a fish, a ladder, a hand, a wrench, an eye, a compass, a leaf, an open book. Beside the first five is a little gilded sun: the captain’s thanks. She used to come to the handovers.\nThere’s room for a tenth. The chisel is on the ledge under them, where it always is. (*Take chisel*.)' },
    { say: 'Nine marks, cut into the wood by nine caretakers, each on their first day: a key, a fish, a ladder, a hand, a wrench, an eye, a compass, a leaf, an open book. That last one is Osric’s. Beside the first five there’s a little gilded sun. The captain used to come to the handovers and thank people.\nToday it ought to be your turn. It can wait an hour.' }
  ];
  var BOWLS = [
    { if: 'ch>=2', say: 'You’ve washed them both and put them in the rack. You use the third one.' },
    { do: 'set:bowls', say: 'Supper, not cleared away. Osric’s bowl, with a spoon standing in it. Opposite, across the corner of the table, a second bowl, a second spoon, and a cup with a little cold tea in the bottom. The second chair is pushed back. It’s been pushed back politely, the way a guest does it.\nBoth bowls have been scraped clean.' }
  ];
  var RECORDER = [
    { if: 'solved:relay', say: 'The handover recorder. You’ve heard everything that’s on it. You know the rest of the sentence now.' },
    { if: 'clue:spoons', say: 'You play the last minute again. Osric, humming. Two spoons, out of step. “More?” he says. The second spoon starts again. Then the click, where he reached over and turned it off.' },
    { do: 'clue:spoons sfx:winding', say: 'The handover recorder: a wooden box with ten spools of wire, one for each year of Osric’s watch. The last one has stuck, on a second and a half of him and his spoon. You free it with a fingernail, and wind it back, and turn the key. The amber light steadies. He looks up.\n@osric: Well now. First of March. Last supper of the watch, ha. The leeks are ours. The salt’s ours too, in a manner of speaking.\nHe doesn’t say anything after that for a good while. He’s eating. You listen to the spoon.\nThen you hear it. It’s two spoons.\n@osric: More?\nNobody answers. But after a moment the second spoon starts again.' }
  ];
  var DRAWER = [
    { if: 'has:beads', do: 'run:keepbeads' },
    { if: 'kept', say: 'The drawer, wide and deep. At the front is the envelope you put there: JUNIPER. YOURS WHEN YOU WANT IT.' },
    { if: '!osl !held:osricletter', do: 'give:osricletter clue:letters sfx:drawer', say: 'The brass plate says: LETTERS. PUT IN WHAT YOU LIKE. TAKE OUT ONLY WHAT’S YOURS.\nIt’s two hundred years of post for people who weren’t awake yet. To my great-granddaughter, whoever you are. To the first person who sees the sea. To Arden, in case I don’t get the chance. To whoever has my bicycle.\nRight at the front there’s one that says: For Ten, when it’s quiet. So you’re allowed that one. Behind it, tied in garden twine, is a great fat bundle that says To L.' },
    { if: '!held:letters', do: 'clue:letters', say: 'Letters, two hundred years of them, standing on edge like cards in a file. At the front is Osric’s bundle, a hundred and twenty envelopes tied up in garden twine. To L., says each of them.' },
    { say: 'Letters, two hundred years of them, standing on edge like cards in a file. To my great-granddaughter, whoever you are. To the first person who sees the sea. You could read them all in a year, and it would be a good year, and you’re not allowed.' }
  ];
  var BUNK = [
    { if: 'ch<=1', say: 'A narrow bunk with a patched quilt. There’s a dent in the middle of it, ten years deep, the shape of a large man lying on his side.' },
    { if: 'ch>=3', say: 'The bunk. You’ve made it, with hospital corners. The gray blanket is folded at the foot. You keep looking at the red stitch.' },
    { if: '!solved:film|!clue:switch|!clue:consent|!solved:wall|!covered', do: 'run:notyet' },
    { do: 'run:sleep' }
  ];
  var BUNKLOOK = BUNK.slice(0, -1).concat([{ say: 'A narrow bunk with a patched quilt, and a dent in the middle of it, ten years deep, the shape of a large man lying on his side. You’ve been up all day, after eighty-eight years. (*Use bunk*, to lie down.)' }]);
  var VIEWER = [
    { if: 'solved:film', do: 'clue:loop clue:cuff', say: 'You run it again, back and forth. The wheel turns. The wheel jumps back. The wheel turns. And in the corner mirror, small and bent like something in the back of a spoon, there’s a cuff with a sun on it.' },
    { do: 'puzzle:film', say: 'The film viewer: a hood, a crank, and a bulb. Last night’s reel is in it. SPINE CAMERA, says the can. 2 MARCH, 03:00 TO 03:22. You put your face in the hood.' }
  ];
  var BENCH = [
    { if: 'solved:coolant', say: 'The thaw bench, primed and humming. There are six liters in the jar, and you’d know that jar anywhere.' },
    { if: 'ch<=2', say: 'A steel bench with three glass jars, a drain and a brass tap, for warming people up in a hurry. Nobody has been in a hurry here for forty years.' },
    { do: 'puzzle:coolant', say: 'The thaw bench: three glass jars with their sizes etched on them, eleven and seven and four, and all the blue coolant in the big one. FILL LINE: SIX LITERS EXACTLY, it says on the bench. MORE IS A FEVER. LESS IS A FUNERAL.\n@juniper: The person who wrote that was a very good doctor and a very bad guest.' }
  ];
  var GLASS = [
    { if: 'one_open', say: 'The Captain’s Glass, with the lid back. It’s lined with quilted silk, gone gray, and the covers have been squared off, the way you’d leave a bed that you meant to come back to.\n@juniper: The slow way, a cradle takes nine days to warm up, and a month to cool. That was the mist. I’ve wanted to explain that mist since yesterday.' },
    { if: 'solved:silence has:chisel', say: 'Up three worn steps stands the Captain’s Glass, with the gold wax across the lid. The chisel is in your hand. (*Use chisel on Captain’s Glass*.)' },
    { if: 'solved:silence', say: 'Up three worn steps stands the Captain’s Glass, with the gold wax across the lid. You need something to break it with. The mark chisel in the galley would do.' },
    { if: 'ch>=3', do: 'set:mist', say: 'Up three worn steps, by itself, stands the Captain’s Glass. The brass plate says CAPTAIN INGRID SOL, and under that, in enamel, ASLEEP. There’s a seal of gold wax across the lid with a sun pressed in it, and it’s whole.\nYou can’t see her. The others in the row are white with frost. This one is only misted over, like a bathroom window. You rub it with your sleeve. The mist is on the inside.\n@juniper: The log says Captain Sol is asleep.' },
    { say: 'Up three worn steps, by itself, stands the Captain’s Glass. The brass plate says CAPTAIN INGRID SOL, and under that, in enamel, ASLEEP. Every child on the ship was brought here on their birthday, to tell her how old they were. There’s a seal of gold wax across the lid, with a sun pressed in it.\nYou can’t see her today. The glass has misted over. You say it anyway, under your breath: thirty. A hundred and eighteen, if you count the way the ship does.' }
  ];
  var FRONTROW = [
    { if: 'count:up>=4', say: 'The front row. Five, Six, Seven, Eight, all standing open, with their blankets thrown back. Nine, turned down and empty. Ten was yours. In the middle, on its three steps, the only one still shut.' },
    { if: 'ch>=3', do: 'clue:handles set:frontrow', say: 'You go along the front row on your knees, with a light. Seven cradles, each with a small brass handle on the inside of the lid. Ten was yours. Nine is Osric’s, empty, with the covers turned down. Up the steps is the captain’s, with its gold wax.\nThat leaves Five, Six, Seven and Eight: Bexley Tan, Imogen Sato, Caspian Reyes, Lettie Oduya. Across each of their lids is a strip of gummed paper, signed and dated by whoever put them to bed, and all four are whole.\n@juniper: So none of them got up and went back. A handle is on the inside. The paper is on the outside.\n@juniper: But they’ve each been alone here for ten years. If somebody else was walking about, one of them may have noticed. You’d have to wake them to ask, and it isn’t cheap. The thaw bench is there, under the lights. (*Use thaw bench*.)' },
    { say: 'The front row: seven cradles for the people who might be needed. Five, Six, Seven, Eight, all asleep, with frost on the glass and their names on brass plates. Nine, which is waiting for Osric. A gap, where yours was wheeled out. And in the middle, on its three steps, the captain’s.' }
  ];
  var SHEET = [
    { if: 'solved:rota', do: 'clue:rota', say: 'Imogen’s handover sheet, filled in. Four nights. Every night, in the star book, there’s a line in a small neat hand at two in the morning, and every night the bow is empty.' },
    { if: 'page_told count:up>=4', do: 'puzzle:rota', say: 'You take the handover sheet down and lay it on the bed. Four handover nights, ten years apart. On each of them, two of these people were awake together. On each of them, at two in the morning, somebody made a note in the telescope book.' },
    { if: 'page_told', say: 'The handover sheet: who was awake with whom, and where, on the night of each handover. Four rows are blank.\n@imogen: I can complete it when I have all four of us to ask. I do not record hearsay. Wake the others, please.' },
    { if: 'here:imogen', say: 'The handover sheet: who was awake with whom, and where, on the night of each handover. Four rows are blank. Dr. Sato sees you looking, and moves so that she’s standing in front of it.' },
    { say: 'A big ruled sheet, headed HANDOVERS, in upright blue-black writing. It’s for keeping track of who was awake with whom, and where, on the night of each handover. Whoever ruled it never filled in the last four rows.' }
  ];
  var MEDLOG = [
    { if: 'clue:cutpage', say: 'The medical log, open at the stub. You’ve laid the missing page back in its place. It fits.' },
    { do: 'clue:stub', say: 'The medical log: a line a day for ninety years. 4,012 WELL. 4,012 WELL. Dr. Sato’s ten years are the neatest. In February of 2361, just before the end of her watch, one page isn’t there. It’s been cut out close to the spine, so cleanly that you’d have to be looking for it. The only sign is that the page numbers go from 211 to 213.' }
  ];
  var MIRRORS = [
    { if: 'solved:relay', say: 'Lettie’s sun mirrors, on their stands, turned to the wall.' },
    { if: '!up_lettie', say: 'A dozen mirrors as big as tea trays, on iron stands among the beds, for bouncing one big lamp round a whole garden. They’re white with frost. You wouldn’t know where to begin. A gardener would.' },
    { if: '!let_true', say: 'Mirrors as big as tea trays, on iron stands among the beds. Lettie is wiping them one by one with her apron.\n@lettie: Not yet, petal. You’ve been carrying something about to ask me, and I’ve been carrying something about not to answer. Let’s have that first.' },
    { if: '!solved:panel', say: 'The mirrors are ready. The big lamp isn’t: it runs off the vent panel in the garden lock, and the vent panel is still full of snow. That’s one for Bexley.' },
    { if: '!solved:rota', say: 'There’s a little steel lid on the cup at the foot of the mast, with a red cross on it.\n@lettie: That’s Imogen’s. Nothing goes into four thousand sleeping heads unless the doctor’s signed for it, and nothing comes out again either. She’ll give you the key when you’ve filled in her blessed sheet.' },
    { if: '!has:mirror', say: 'One of the stands is empty: the mirror in it cracked in the cold. You need something small and round to put in its place. Osric had a shaving mirror on his shelf, in the watch cabin.' },
    { do: 'puzzle:relay', say: 'You turn Imogen’s key, and the little steel lid comes off the cup. Osric’s shaving mirror is in your other hand.\nThe mast’s crystal has kept the last thing that was said into it. You read a crystal by shining a light through it. Here’s the light; there’s the cup at the foot of the mast; and in between are an apple tree, a beehive, and a dozen mirrors that the wind blew all over the place.' }
  ];
  var SLOT = [
    { if: 'solved:door', say: 'The letter slot. There’s light in it now.' },
    { if: 'posted', say: 'The slot has been shut, from the other side, by somebody who didn’t want to let the draft in on you.' },
    { if: 'ch>=5 has:wax', say: 'A brass letter slot at the height of your chest. You bend down and look. It’s dark in there, and it smells of tea.\nThe wax sun is in your pocket. It’s hers. (*Use wax sun on letter slot*.)' },
    { if: 'ch>=3 caspian_true', do: 'set:slot_seen', say: 'A brass letter slot at the height of your chest. LEAVE WORD FOR THE CAPTAIN HERE, it says. The flap ought to be stiff with paint. It swings without a sound. Somebody has oiled it.' },
    { say: 'A brass letter slot at the height of your chest. LEAVE WORD FOR THE CAPTAIN HERE. You push the flap with one finger. It’s dark inside, and there’s a little warm air coming out.' }
  ];
  var CAPDOOR = [
    { if: 'solved:door', say: 'The captain’s door, standing open. From this side you can see how thick it is.' },
    { if: 'posted', do: 'puzzle:door', say: 'A steel door with seven coats of gray paint, and in the paint, ten little glass studs that you’d taken for rivets. They’re lit now. It’s a pattern of stars. There’s a brass line lying loose between two of them, waiting to be drawn on.' },
    { if: 'ch>=5', say: 'A steel door with seven coats of gray paint and no handle. There’s a letter slot in it.' },
    { say: 'A steel door with seven coats of gray paint, no handle, and a letter slot, marked CAPTAIN. You put your ear against it. It’s a door. You feel silly. You also have the feeling, for a second, that somebody on the other side is feeling silly too.' }
  ];
  var BWINDOW = [
    { if: 'solved:chart', say: 'Straight ahead, a hand’s breadth above the sill, there’s a dull red star with a ring round it, thin as a wire. Now that you know, it’s hard to look at anything else.' },
    { if: 'caspian_true has:tracing', do: 'run:overlay' },
    { if: 'ch>=3', say: 'Stars, from the deck to over your head. You’re nearly sure you could find Vesper. It should be straight ahead: steady, and gold. You look for a while. There’s a red one.' },
    { say: 'Stars, from the deck to over your head, and none of them twinkling. Straight ahead is where you’re going: Vesper, and round Vesper, too small to see, Morrow. A hundred and fourteen years of schoolchildren have been brought up here to be shown it. You try to remember which one it is.' }
  ];
  var TELEBOOK = [
    { if: 'ch>=3', do: 'clue:line clue:red', say: 'The telescope book, chained to the brass. TIME, STAR, BRIGHTNESS, INITIALS, in ninety years of different hands.\nCaspian’s ten years are easy to find, because he drew faces. Vesper: steady. Vesper: steady. Vesper: steady as a lamp. The words get neater as they go on, and they’re the only things on the page with no face by them.\nThen you see something else. On the night of each handover, ten years apart, there’s a line that none of them wrote: 0200, a number, a star you’ve never heard of. No initials. Small, even capitals, the same hand every time.' },
    { do: 'clue:line', say: 'The telescope book, chained to the brass. TIME, STAR, BRIGHTNESS, INITIALS, in ninety years of different hands. A whole page of Caspian Reyes, who drew faces in the margin. Osric, once a week, dutifully: All present.\nThere’s one odd thing. Every ten years, on the night of the handover, there’s a line at two in the morning with no initials. It’s the same hand each time, small and even.' }
  ];
  var GDOOR = { do: 'clue:gardendoor', say: 'From this side the garden door is one big red bar at waist height. ALWAYS OPENS FROM INSIDE, it says, in letters you could read upside down in the dark. You push it. It opens at a touch.\nYou walk back to the mast and count. It’s eleven steps.' };
  var SIREN = { do: 'clue:alarm', say: 'A red siren on a post, with an enamel plate:\nROOF OPENS 40 SECONDS AFTER SIREN. WALK OUT. DO NOT RUN. DO NOT STOP FOR TOMATOES.\nThe dial on the side has stopped at 40. It rang for the whole forty.\nYou count forty seconds, standing there. It’s a very long time. You could tie both shoes.' };
  var BODY = [
    { if: 'up_lettie', say: 'Osric Vance, in his wicker chair, with Lettie’s coat over his knees. She’s combed the ice out of his beard. He still looks as though he’s about to say something.' },
    { if: 'ch>=3 !covered has:blanket', say: 'Osric Vance, in his wicker chair. He hasn’t got his blanket. You know exactly where it is. (*Use blanket on Osric*.)' },
    { if: 'ch>=3 !covered', say: 'Osric Vance, in his wicker chair. He hasn’t got his blanket.' },
    { if: 'covered', say: 'Osric Vance, under a gray blanket with a red stitch in it. You’ve tucked it in. He looks like a man who has dropped off in the garden.' },
    { if: 'osric_seen has:blanket', say: 'Osric Vance, in his good blue jacket, with frost in his beard. You’re still carrying the blanket. (*Use blanket on Osric*.)' },
    { if: 'osric_seen', say: 'Osric Vance, in his good blue jacket, with frost in his beard. It doesn’t seem right to leave him like that. There was a gray blanket in the wake room.' },
    { do: 'run:osric' }
  ];

  S.features = {
    // ------------------------------------------------ wake
    speaker: { room: 'wake', name: 'speaker', nouns: 'speaker, wall speaker, brass speaker, knobs, hiss, static, voice', chipLabel: 'Tune the speaker', chipCmd: 'examine speaker', desc: SPEAKER, verbs: { use: SPEAKER, turn: SPEAKER, tune: SPEAKER, touch: SPEAKER, push: SPEAKER, listen: SPEAKER, fix: SPEAKER } },
    gauge: { room: 'wake', docEnd: 'There’s thick dust on the glass', name: 'air gauge', nouns: 'gauge, air gauge, brass gauge, dial, needle, plate, drum', chipLabel: 'Read the air gauge', chipCmd: 'read air gauge', desc: GAUGE, verbs: { read: GAUGE } },
    balance: { room: 'wake', name: 'brass balance', nouns: 'balance, scales, brass balance, brass scales, weights, box of weights, label, luggage label', chipLabel: 'Use the brass balance', chipCmd: 'use brass balance', desc: BALANCE, verbs: { use: BALANCE, weigh: BALANCE, open: BALANCE, read: BALANCE, take: BALANCE } },
    wcradle: { room: 'wake', name: 'your cradle', proper: true, nouns: 'cradle, my cradle, your cradle, lid, bed, pod, cradle ten', chip: false, desc: 'A long glass-lidded cradle on wheels, padded in white, with the lid standing up and a green lamp gone out at its foot. It’s still warm. You were in it for eighty-eight years, and there’s hardly a dent.' },
    chair: { room: 'wake', name: 'empty chair', nouns: 'chair, empty chair, seat', chip: false, desc: [{ if: 'ch>=1', say: 'The chair. You’ve pushed it back against the wall. You couldn’t leave it like that.' }, { say: 'A plain wooden chair, drawn up close to the cradle, at the angle you’d want for handing somebody a cup. There’s a dip worn in the seat by eight other mornings like this one.' }], verbs: { sit: { say: 'You sit down in it for a moment, and look at your own empty cradle, and see it the way he’d have seen it.' } } },
    // ------------------------------------------------ hall
    glass: { room: 'hall', name: 'Captain’s Glass', article: 'the', nouns: 'captains glass, captains cradle, captain, glass, steps, gold wax, wax seal, seal, captain sol, one, lid', chipLabel: 'Look at the Captain’s Glass', chipCmd: 'examine captain’s glass', desc: GLASS, verbs: { open: { do: 'run:breakwax' }, knock: { say: 'You knock, twice, on the glass. It’s what you did when you were six, on a dare. Nobody answered then, either.' }, touch: GLASS } },
    frontrow: { room: 'hall', name: 'front row', nouns: 'front row, row, cradles, front cradles, seven cradles, handles, strips, paper strips', chipLabel: 'Look along the front row', chipCmd: 'examine front row', desc: FRONTROW },
    nine: { room: 'hall', docEnd: 'He’d done it for you,', name: 'cradle Nine', proper: true, nouns: 'nine, cradle nine, osrics cradle, turned down bed', chip: false, desc: { do: 'clue:turned', say: 'Osric’s cradle, open and empty. The covers are turned down. There’s a hot-water bottle in it, gone cold, and on the pillow a strip of gummed paper, already made out and wanting only a signature:\nNINE. OSRIC VANCE. SEALED BY TEN, 2 MARCH 2391. GOOD NIGHT.\nHe’d done it for you, so that you wouldn’t have to hunt for the gum.' } },
    five: { room: 'hall', name: 'cradle Five', proper: true, if: 'ch>=3 !up_bexley', nouns: 'five, cradle five, bexleys cradle, bexley, bexley tan, engineer', chipLabel: 'Wake Bexley Tan (Five)', chipCmd: 'open cradle five', tap: 'look', desc: { do: 'run:look5' }, verbs: { open: { do: 'run:wake5' }, use: { do: 'run:wake5' }, wake: { do: 'run:wake5' } } },
    six: { room: 'hall', name: 'cradle Six', proper: true, if: 'ch>=3 !up_imogen', nouns: 'six, cradle six, imogens cradle, imogen, imogen sato, doctor, dr sato', chipLabel: 'Wake Dr. Imogen Sato (Six)', chipCmd: 'open cradle six', tap: 'look', desc: { do: 'run:look6' }, verbs: { open: { do: 'run:wake6' }, use: { do: 'run:wake6' }, wake: { do: 'run:wake6' } } },
    seven: { room: 'hall', name: 'cradle Seven', proper: true, if: 'ch>=3 !up_caspian', nouns: 'seven, cradle seven, caspians cradle, caspian, caspian reyes, navigator', chipLabel: 'Wake Caspian Reyes (Seven)', chipCmd: 'open cradle seven', tap: 'look', desc: { do: 'run:look7' }, verbs: { open: { do: 'run:wake7' }, use: { do: 'run:wake7' }, wake: { do: 'run:wake7' } } },
    eight: { room: 'hall', name: 'cradle Eight', proper: true, if: 'ch>=3 !up_lettie', nouns: 'eight, cradle eight, letties cradle, lettie, lettie oduya, gardener', chipLabel: 'Wake Lettie Oduya (Eight)', chipCmd: 'open cradle eight', tap: 'look', desc: { do: 'run:look8' }, verbs: { open: { do: 'run:wake8' }, use: { do: 'run:wake8' }, wake: { do: 'run:wake8' } } },
    visitors: {
      room: 'hall', name: 'visitors’ book', article: 'the', nouns: 'visitors book, book, birthdays, birthday book', chipLabel: 'Read the visitors’ book', chipCmd: 'read visitors’ book',
      desc: { do: 'clue:returns', say: 'THE CAPTAIN’S VISITORS. A hundred and twenty years of birthdays, in crayon at the bottom of the page and copperplate at the top. You find yourself in 2280: 7. I CAN WHISTLE.\nAfter 2301 the pages are blank, except for one line a year for the last ten years, in a round hand. O.V., 50. NO BETTER AT SOUP. And so on, down to the seventeenth of last month: O.V., 59. PATHS A DISGRACE. I’D LIKE TO HAVE MET YOU.\nUnder that, in the margin, somebody has written MANY HAPPY RETURNS. The letters are small and even, and it’s good black ink.' }
    },
    bench: { room: 'hall', name: 'thaw bench', nouns: 'thaw bench, bench, jars, glass jars, coolant, blue coolant, tap, drain', chipLabel: 'Use the thaw bench', chipCmd: 'use thaw bench', desc: BENCH, verbs: { use: BENCH, open: BENCH, pour: BENCH, turn: BENCH } },
    warmth: {
      room: 'hall', name: 'warmth board', nouns: 'warmth board, board, amber lights, lights, warmth, small lights', chip: false,
      desc: [
        { if: 'count:up>=4', say: 'The warmth board. Nine amber lights, out of forty-five. That’s one more person. You catch yourself wondering who.' },
        { if: 'count:up>=3', say: 'The warmth board. Eighteen amber lights, out of forty-five.' },
        { if: 'count:up>=2', say: 'The warmth board. Twenty-seven amber lights, out of forty-five.' },
        { if: 'count:up>=1', say: 'The warmth board. Nine of the forty-five amber lights went out while you were unscrewing the lid. You heard them go, one after another, like somebody putting out candles with their fingers.' },
        { say: 'Five rows of nine small amber lights: WARMTH IN HAND. That’s how many nights the ship could keep itself warm if something went wrong. Waking a sleeper the long way takes nine days and costs nothing. Waking them the short way takes three hours, and a row of lights.' }
      ]
    },
    catcradle: { room: 'hall', name: 'very small cradle', nouns: 'small cradle, very small cradle, tiny cradle, hatbox, cat, admiral, the admiral, gray cat', chip: false, desc: { do: 'clue:cat', say: 'In the second tier, between a family of five and a man with a magnificent mustache, there’s a cradle the size of a hatbox, with its own green lamp. In it, on a folded towel, a large gray cat is asleep with one paw over its nose.\nThe strip across the lid is in small even capitals. THE ADMIRAL. SLEEP WELL. HE BIT ME. I. SOL, 2304.\n@juniper: Four thousand and twelve people, and one cat. The cat isn’t in the log. I asked about it at the time and was told not to be pedantic.' } },
    tiers: { room: 'hall', name: 'tiers', article: 'the', nouns: 'tiers, green lamps, lamps, sleepers, people, boxes', chip: false, desc: 'Tier over tier of glass lids going up into the dark, each with a small green lamp at its foot. A girl with ink on her fingers. Two old men holding hands through a gap. A whole string quartet. In the second tier, one of the cradles looks much too small.', verbs: { count: { say: 'You get to three hundred and twelve. Then one of them sighs, and you lose your place.' } } },
    // ------------------------------------------------ infirmary
    medlog: { room: 'infirmary', name: 'medical log', nouns: 'medical log, log, logbook, stub, page numbers, stand', chipLabel: 'Read the medical log', chipCmd: 'read medical log', desc: MEDLOG, verbs: { read: MEDLOG } },
    sheet: { room: 'infirmary', name: 'handover sheet', nouns: 'handover sheet, sheet, handovers, rota, ruled sheet, watch rota', chipLabel: 'Look at the handover sheet', chipCmd: 'examine handover sheet', desc: SHEET, verbs: { read: SHEET, use: SHEET, write: SHEET, solve: SHEET, take: SHEET } },
    cabinet: { room: 'infirmary', name: 'glass cabinet', nouns: 'glass cabinet, cabinet, bottles, brown bottles, medicine, hamper, basket', chip: false, desc: 'A glass-fronted cabinet full of small brown bottles, each with a label in upright blue-black ink. FOR HEADACHE. FOR TOOTHACHE. FOR CASPIAN. There’s a wicker hamper on top of it, with a leather strap, about the right size for a cat.' },
    skeleton: { room: 'infirmary', name: 'skeleton', nouns: 'skeleton, bones, paper crown, crown', chip: false, desc: [{ if: 'here:imogen', say: 'The skeleton, facing the wall, in its paper crown.\n@imogen: He was looking at me.' }, { say: 'A teaching skeleton on a hook, in a paper crown. There’s a name on its tag: MR. PEMBERTON. PLEASE DO NOT GIVE HIM CIGARETTES.' }] },
    beds: { room: 'infirmary', name: 'sick beds', article: 'some', nouns: 'beds, sick beds, white beds, infirmary beds', chip: false, desc: 'Two iron beds with white covers, made so tightly that they look ironed on. Nobody has been ill enough for one since 2356, when Imogen Sato admitted herself with a cold and discharged herself for complaining.' },
    // ------------------------------------------------ spine
    bicycle: { room: 'spine', name: 'bicycle', nouns: 'bicycle, bike, wheel, front wheel, valve, bell, bicycle bell, saddle', chipLabel: 'Look at the bicycle', chipCmd: 'examine bicycle', desc: { do: 'set:bicycle', say: 'A black bicycle with a wicker basket, leaning just where somebody leaned it on the evening of the eighteenth of January 2301, meaning to come straight back. The front wheel is off the ground, and the draft from the vents keeps it turning, very slowly, one spoke at a time. Everybody who’s ever had the watch has oiled it. Nobody’s ever moved it.\nThere’s a bell on the handlebars. It’s very shiny.' }, verbs: { ring: { do: 'set:bicycle', say: 'Ting.{fx:bell}\nIt goes all the way down the spine and comes back. You used to know what sort of person each bell belonged to.' }, use: { say: 'It isn’t yours. It’s been not-yours for ninety years. You put it back at exactly the same angle.' }, take: { say: 'It isn’t yours. It’s been not-yours for ninety years.' }, turn: { say: 'You give the front wheel a push with one finger. It ticks round, valve and all, for a long time.' }, ride: { say: 'You’ve got one foot on the pedal before you think. Somebody’s coming straight back for this. You get off, and lean it up again at exactly the same angle.' } } },
    camera: { room: 'spine', name: 'spine camera', nouns: 'camera, spine camera, cable, red light, bracket', chipLabel: 'Look at the spine camera', chipCmd: 'examine spine camera', desc: CAMERA, verbs: { search: CAMERA, take: CAMERA, touch: CAMERA, climb: CAMERA } },
    cornermirror: { room: 'spine', name: 'corner mirror', nouns: 'corner mirror, bicycle mirror, street mirror, bulging mirror, round mirror', chip: false, desc: 'A round mirror on a bracket across from the garden lock, bulging like an eye, so that two bicycles wouldn’t meet at the corner. You can see the whole corridor in it, very small, with yourself in the middle.' },
    notices: { room: 'spine', name: 'notice board', nouns: 'notice board, noticeboard, board, notices, poster, lost cat, cat notice', chipLabel: 'Read the notice board', chipCmd: 'read notice board', desc: { do: 'set:lostcat', say: 'Nobody has taken anything down since the Loud.\nCHOIR, THURSDAYS. BRING A CUSHION.\nWHOEVER IS PRACTICING THE TROMBONE IN 14C, YOU ARE GETTING BETTER.\nLOST: THE ADMIRAL. LARGE GRAY CAT. ANSWERS TO NOTHING. LAST SEEN IN THE INFIRMARY, NOVEMBER 2300, LOOKING FOR SOMEWHERE WARM. IF FOUND, WEAR GLOVES.\nUnder that last one people have been adding things for years. SEEN IN GARDEN? No. SEEN IN MY SUPPER. And in Osric’s round hand: Still looking.' } },
    doorbells: { room: 'spine', name: 'doorbells', article: 'some', nouns: 'doorbells, doorbell, doors, doorways, names, front doors', chip: false, desc: 'Brass doorbells, hundreds of them, each beside a painted front door with a name on a card. ADEYEMI. THE MISSES FROBISHER. RING TWICE, HE’S DEAF. You find yours without meaning to. It was blue. You painted it.', verbs: { ring: { say: 'You ring your own. It still works. It goes ding, dong, in an empty room, and you’re sorry you did it.{fx:bells2}' } } },
    // ------------------------------------------------ galley
    marks: { room: 'galley', name: 'caretakers’ marks', article: 'some', nouns: 'marks, caretakers marks, wall, mark, my mark, suns, ledge, carvings', chipLabel: 'Look at the caretakers’ marks', chipCmd: 'examine caretakers’ marks', desc: MARKS, verbs: { 'use:chisel': { do: 'run:cutmark' }, 'touch:chisel': { do: 'run:cutmark' }, use: MARKS, touch: MARKS, search: MARKS, cut: { do: 'run:cutmark' }, write: { do: 'run:cutmark' } } },
    bowls: { room: 'galley', name: 'supper things', article: 'some', if: 'ch<=2', nouns: 'supper things, bowls, bowl, two bowls, spoons, spoon, supper, second bowl, chairs, tea', chipLabel: 'Look at the supper things', chipCmd: 'examine supper things', desc: BOWLS },
    recorder: { room: 'galley', name: 'handover recorder', nouns: 'recorder, handover recorder, spools, spool, last spool, recording, wire', chipLabel: 'Play the last recording', chipCmd: 'play handover recorder', desc: RECORDER, verbs: { play: RECORDER, use: RECORDER, listen: RECORDER, open: RECORDER, turn: RECORDER } },
    stove: { room: 'galley', name: 'stove', nouns: 'stove, iron stove, fire, oven, kettle', chip: false, desc: [{ if: 'ch>=3', say: 'An iron stove, lit and roaring. You talked to it. You aren’t proud of what you said, but it worked.' }, { say: 'A black iron stove with a kettle on it, just about warm. A pencil note is stuck to the pipe: SHE SULKS. BE NICE.' }] },
    gtable: { room: 'galley', name: 'long table', nouns: 'table, long table, galley table', chip: false, desc: [{ if: 'gathered', say: 'A table for sixty, with six cups at one end of it. They’ve left you the place at the head. (*Sit at your place*.)' }, { say: 'A table for sixty, scrubbed white. The far end is gray with dust. At the near end there’s a place worn smooth by ten years of Osric’s elbows, and by all the other elbows before his.' }], verbs: { sit: [{ if: 'gathered', do: 'run:sit' }, { say: 'You sit for a minute at the end of a table for sixty.' }] } },
    watchplace: { room: 'galley', name: 'your place', proper: true, if: 'gathered', nouns: 'your place, my place, empty chair, head chair, place at the head', chipLabel: 'Take your place at the table', chipCmd: 'sit at your place', tap: 'look', desc: 'The head of the table, and an empty chair, with a cup in front of it that nobody has touched. They’re all being very careful not to look at it. (*Sit at your place*, when you’re ready.)', verbs: { sit: { do: 'run:sit' }, use: { do: 'run:sit' }, take: { do: 'run:sit' } } },
    // ------------------------------------------------ cabin
    bunk: { room: 'cabin', name: 'bunk', nouns: 'bunk, bed, quilt, osrics bunk, osrics bed, patched quilt', chipLabel: 'Lie down in the bunk', chipCmd: 'use bunk', tap: 'look', desc: BUNKLOOK, verbs: { use: BUNK, sleep: BUNK, sit: BUNK, enter: BUNK } },
    drawer: { room: 'cabin', name: 'letter drawer', nouns: 'letter drawer, drawer, deep drawer, brass plate, post, mail', chipLabel: 'Open the letter drawer', chipCmd: 'open letter drawer', desc: DRAWER, verbs: { 'use:beads': { do: 'run:keepbeads' }, open: DRAWER, search: DRAWER, read: DRAWER, use: DRAWER } },
    shelf: { room: 'cabin', name: 'Osric’s shelf', proper: true, nouns: 'shelf, osrics shelf, books, bookshelf, seed catalogs', chip: false, desc: 'Osric’s shelf: eleven books, all of them read to pieces, a jar of pencils, a tin that once had tobacco in it and now has the smell of tobacco in it, and a photograph of thirty children making faces. A round shaving mirror leans against the end. On the bottom shelf, flat, is a school exercise book in brown paper.' },
    footprint: { room: 'cabin', name: 'bare footprint', if: 'ch=3', nouns: 'bare footprint, footprint, bare foot, foot, frost, floor, toes, print', chipLabel: 'Look at the footprint in the frost', chipCmd: 'examine bare footprint', desc: [{ if: 'clue:footprint', say: 'There’s only a wet patch now, about the length of your hand and a half. You’ve been stepping round it.' }, { do: 'clue:footprint', say: 'A bare foot, in the frost on the deck plates, pointing toward the bunk. You put your own beside it. It’s smaller than yours by three sizes. It’s a neat foot, high in the arch, with a crooked little toe. Whoever it was stood here for a while. The frost has melted right through to the steel.' }] },
    // ------------------------------------------------ garden lock
    lwindow: { room: 'lock', name: 'round window', nouns: 'window, round window, porthole, garden window', chipLabel: 'Look through the window', chipCmd: 'look through round window', desc: WINDOW, verbs: { look: WINDOW, use: WINDOW, open: { say: 'It doesn’t open. You’re extremely glad that it doesn’t open.' } } },
    gearcase: { room: 'lock', name: 'gear case', nouns: 'gear case, case, gears, hand gear, crank, roof gear, wheels, iron case', chipLabel: 'Open the gear case', chipCmd: 'examine gear case', desc: GEARCASE, verbs: { 'use:flask': { do: 'run:thaw' }, 'open:flask': { do: 'run:thaw' }, 'fix:flask': { do: 'run:thaw' }, open: GEARCASE, use: GEARCASE, turn: GEARCASE, push: GEARCASE, fix: GEARCASE } },
    panel: { room: 'lock', name: 'vent panel', nouns: 'vent panel, panel, display, snow, screen, broken display, buttons', if: 'ch>=1', chipLabel: 'Look at the vent panel', chipCmd: 'examine vent panel', desc: PANEL, verbs: { use: PANEL, fix: PANEL, turn: PANEL, push: PANEL, touch: PANEL, read: PANEL } },
    seedlings: { room: 'lock', name: 'trays of seedlings', article: 'some', nouns: 'seedlings, trays, trays of seedlings, plants, tomatoes, young plants, seeds', if: 'ch<=2|!up_lettie', chipLabel: 'Look at the seedlings', chipCmd: 'examine seedlings', desc: { do: 'clue:seedlings', say: 'Forty tin trays of green shoots, set out in rows all over the floor, watered, with their labels facing the same way. Every one of them belongs in the garden. Somebody carried them out here, two at a time, and it must have taken most of an evening.\nThe last label is in Osric’s round hand. JUST IN CASE.' } },
    suits: { room: 'lock', name: 'cold suits', article: 'some', nouns: 'suits, cold suits, two suits, helmets, hooks, suit', chip: false, desc: [{ if: 'up_lettie', do: 'set:suits', say: 'Two padded orange suits with glass helmets, for going outside in. The frost has gone from the straps, and there’s a small puddle under each of them.' }, { do: 'set:suits', say: 'Two padded orange suits with glass helmets, for going outside in. They’re on their hooks. There’s frost across the straps, a week thick, and it hasn’t been broken. Nobody put one on last night. Nobody even reached for one.' }], verbs: { wear: { say: 'You’re not going outside. You’ve seen outside.' }, take: { say: 'You’re not going outside. You’ve seen outside.' } } },
    // ------------------------------------------------ garden
    body: { room: 'garden', name: 'Osric', proper: true, nouns: 'osric, osric vance, body, man, dead man, jacket, him, blue jacket, old man', chipLabel: 'Go to Osric', chipCmd: 'examine osric', desc: BODY, verbs: { touch: BODY, search: BODY, wake: { say: 'You try. You say his name. You’d never forgive yourself if you hadn’t.' }, talk: { say: 'You tell him you’re up. You tell him the soup was good.' } } },
    mast: { room: 'garden', name: 'mast', nouns: 'mast, steel mast, microphone, crystal, cup, transmitter, dream channel', chipLabel: 'Look at the mast', chipCmd: 'examine mast', desc: [{ if: 'solved:relay', say: 'The mast, and the little crystal in its cup. It’s given back everything it had.' }, { do: 'clue:mast', say: 'A steel mast as thin as a fishing rod, going up through the tree. At the foot there’s a microphone, and a small brass plate: THE DREAM CHANNEL. SPEAK SLOWLY. THEY ARE ASLEEP.\nIt’s how the doctors used to calm people, in the first years: a voice, very low, down the wire to every cradle at once. Osric had found another use for it. He’d carried his own wicker chair out here, and there’s a cushion on it.' }] },
    gdoor: { room: 'garden', name: 'garden door', nouns: 'garden door, door, red bar, bar', chipLabel: 'Look at the garden door', chipCmd: 'examine garden door', desc: GDOOR, verbs: { open: GDOOR, push: GDOOR, use: GDOOR } },
    siren: { room: 'garden', docEnd: 'The dial on the side has stopped', name: 'siren', nouns: 'siren, alarm, enamel plate, post, red siren', chipLabel: 'Look at the siren', chipCmd: 'examine siren', desc: SIREN, verbs: { ring: { say: 'You’re not going to ring it.' }, read: SIREN } },
    hive: { room: 'garden', name: 'beehive', nouns: 'hive, beehive, bees, bee', chipLabel: 'Listen to the beehive', chipCmd: 'examine beehive', desc: [{ if: 'ch>=3', do: 'clue:hive', say: 'The beehive. Somebody has pulled the wax out of the door. A single bee is sitting on the step, doing up its coat.' }, { do: 'clue:hive', say: 'A white wooden beehive, and it’s humming. You put your ear against it to be sure. It’s warm.\nEvery crack has been stopped with fresh wax, and the little door is sealed with a whole candle end. They have a night’s air in there, and each other. Nobody does that for an ordinary night.' }], verbs: { open: { say: 'You leave it shut. It’s the only good news in the garden.' }, listen: { do: 'clue:hive', say: 'You put your ear against the white boards. A thousand small voices, all on one note, and it isn’t a frightened one.' } } },
    tree: { room: 'garden', name: 'old apple tree', nouns: 'tree, apple tree, old tree, bough, branches, buds, cuts, twigs', chipLabel: 'Look at the old tree', chipCmd: 'examine old tree', desc: [
      { if: 'ch>=5', do: 'clue:cuttings set:buds', say: 'The old apple tree, older than anybody who’s awake. It’s lost every leaf it had. Along one bough, on the side away from the roof, there are eleven green points. You count them again. Eleven.' },
      { if: 'up_lettie', do: 'clue:cuttings', say: 'The old apple tree, black and dripping. Lettie has shown you where to look: high up on the bow side, four thin twigs have been taken off, years apart, each with one clean stroke, and each at quite the wrong angle.' },
      { say: 'It came aboard as a stick in a bucket, in 2177, and it’s older than anybody who’s awake. Four generations of names are cut in the bark. Every leaf is still on it, and every leaf is glass. When you breathe out, they chime.' }] },
    mirrors: { room: 'garden', name: 'sun mirrors', article: 'some', nouns: 'sun mirrors, mirrors, stands, big lamp, sun lamp, frames, empty frame', chipLabel: 'Set the sun mirrors', chipCmd: 'use sun mirrors', desc: MIRRORS, verbs: { 'use:mirror': { do: 'run:mirrors' }, 'fix:mirror': { do: 'run:mirrors' }, 'use:drkey': { do: 'run:mirrors' }, 'fix:drkey': { do: 'run:mirrors' }, use: MIRRORS, turn: MIRRORS, push: MIRRORS, fix: MIRRORS } },
    stones: { room: 'garden', name: 'four flat stones', bare: true, nouns: 'stones, four stones, flat stones, graves, gravestones, grass', chip: false, desc: 'Four flat stones in the grass, under the tree. ONE. TWO. THREE. FOUR. They were old when they took the watch, and when it was over none of them wanted to go back to sleep. Each has a mark: a key, a fish, a ladder, a hand. There’s a trowel beside them, and a fifth stone, blank. Osric had been thinking ahead by thirty years or so.' },
    // ------------------------------------------------ schoolroom
    pictures: { room: 'school', name: 'children’s drawings', article: 'some', nouns: 'drawings, childrens drawings, crayon drawings, pictures, wall of drawings, captains', chipLabel: 'Look at the children’s drawings', chipCmd: 'examine children’s drawings', desc: [{ if: 'held:drawing', do: 'clue:cuffs', say: 'A hundred and twenty years of the captain in crayon. A smiling captain, a cross captain, a captain with eleven fingers. In nearly all of them she has a sun on each sleeve.' }, { do: 'give:drawing clue:cuffs sfx:paper', say: 'A hundred and twenty years of the captain in crayon. A smiling captain, a cross captain, a captain with eleven fingers. A captain with a cat, which was wishful thinking. In nearly all of them she has a gold sun on each sleeve.\nIt takes you a minute to find yours. You take it down. It’s got your name on it, so that’s all right.' }] },
    boats: { room: 'school', name: 'paper boats', article: 'some', nouns: 'boats, paper boats, threads, ceiling', chipLabel: 'Look at the paper boats', chipCmd: 'examine paper boats', desc: { do: 'clue:winter', say: 'Two hundred and twelve paper boats, on threads. Each has a name and an age. There’s a card by the door, in the teacher’s hand.\nFOR THE NINETEENTH OF JANUARY, 2301. ONE FAN OF THIRTY STOPPED. IT WAS TRUE THAT IT HAD STOPPED. SOMEBODY SAID SO, OUT LOUD, IN THE CORRIDOR.\nYou were there. You were twenty-eight. You’d gone down to oil a hinge. By midnight it was “the air is gone,” and by morning there were two thousand people at Hatch Nine, and somebody opened it.\nYou don’t look for the names you know. You know where they are.' } },
    glock: { room: 'school', name: 'glockenspiel', nouns: 'glockenspiel, xylophone, bars, metal bars, chalk numbers, beater, instrument', chipLabel: 'Play the glockenspiel', chipCmd: 'play glockenspiel', desc: { do: 'run:glock' }, verbs: { play: { do: 'run:glock' }, use: { do: 'run:glock' }, ring: { do: 'run:glock' }, touch: { do: 'run:glock' } } },
    rhyme: { room: 'school', name: 'painted stars', article: 'some', nouns: 'painted stars, rhyme, constellation, lamp, the lamp, blackboard, blackboard wall, stars, poem', chipLabel: 'Read the rhyme of the Lamp', chipCmd: 'read painted stars', desc: { do: 'clue:rhyme', say: 'A constellation is painted on the blackboard wall: nine gold stars joined by lines, in the shape of an old hanging lantern, and a tenth, very small, in the middle. The children invented it, because nobody’s stars look like this from here. The rhyme goes round the edge.\nONE RING TO HANG THE LANTERN BY,\nTWO SHOULDERS UNDER THAT,\nTHE GLASS GOES IN, THE GLASS GOES OUT,\nTHE FOOT IS WIDE AND FLAT.\nAND IN THE MIDDLE, SMALL AND STILL,\nWITH NOT A LINE TO IT,\nTHE WICK, THAT NOBODY HAS NAMED\nAND NOBODY HAS LIT.\nUnderneath, a child has written: I named it. It’s called the Wick.' }, verbs: { read: { do: 'clue:rhyme', say: '“One ring to hang the lantern by, two shoulders under that; the glass goes in, the glass goes out, the foot is wide and flat. And in the middle, small and still, with not a line to it, the Wick, that nobody has named and nobody has lit.”' } } },
    dustsquare: { room: 'school', name: 'empty shelf', nouns: 'shelf, empty shelf, dust, square, clean square', chip: false, desc: 'A shelf with a clean square in the dust, just the size of the brass balance in the wake room. He came up here and fetched it for you. It’s two ladders and a hundred and ninety steps, with his knees.' },
    // ------------------------------------------------ air plant
    sums: { room: 'air', docEnd: 'The last line is bigger than the others.', name: 'chalked sums', article: 'some', nouns: 'sums, chalk sums, chalked sums, chalk, numbers, tank, tanks, green tanks', chipLabel: 'Read the chalked sums', chipCmd: 'read chalked sums', desc: { do: 'clue:sums', say: 'Osric’s air sum, in chalk, on the side of a big green tank. He worked it out by hand every night for ten years. 36. 36. 36. Then:\nFEB 12: 59. FEB 13: 59. CHECKED THE CHALK. FEB 14: 59. CHECKED THE BALANCE. FEB 15: 59. CHECKED ME. FEB 16: ONE TOO MANY, EVERY NIGHT. FEB 20: MADE SOUP FOR TWO. FEB 21: ATE SOUP FOR TWO.\nThe last line is bigger than the others.\nMAR 1: 59. COMPANY FOR SUPPER.' }, verbs: { read: { do: 'clue:sums', say: 'Thirty-six every night for ten years: himself, the garden, the sleepers. And then fifty-nine, from the twelfth of February on. MAR 1: 59. COMPANY FOR SUPPER.' } } },
    meters: { room: 'air', name: 'row of meters', nouns: 'meters, row of meters, meter, little meters, discs, dials', chipLabel: 'Look at the row of meters', chipCmd: 'examine row of meters', desc: [{ if: 'clue:cannot', do: 'clue:meter', say: 'Little glass meters, one for each room, each with a silver disc that turns when somebody has a light on. SCHOOL is still. BOW is still. CAPTAIN is turning.\n@juniper: The captain’s cabin has been shut up since 2301.\n@juniper: That’s what I’m to say about it. I notice that it’s in somebody else’s words.' }, { do: 'clue:meter', say: 'Little glass meters, one for each room, each with a silver disc that turns when somebody has a light on. WAKE ROOM is turning. GALLEY is turning. SCHOOL, still. BOW, still. INFIRMARY, still.\nThe one at the end says CAPTAIN, and it’s turning too, very slowly, as if it hoped you wouldn’t see it.' }] },
    fanthirty: { room: 'air', name: 'fan Thirty', proper: true, nouns: 'fan thirty, bare fan, last fan, fan, fans, brass plate, thirty fans', chipLabel: 'Look at the bare fan', chipCmd: 'examine fan thirty', desc: { do: 'clue:winter', say: 'Twenty-nine fans are painted green. The thirtieth has been left bare steel, and has a brass plate no bigger than a visiting card.\nTHIS ONE STOPPED FOR SIX HOURS, 18 JANUARY 2301. THERE WAS PLENTY OF AIR.\nSomebody has polished it lately. It goes round, with a very slight click.' } },
    // ------------------------------------------------ workshop
    viewer: { room: 'workshop', name: 'film viewer', nouns: 'film viewer, viewer, film, reel, last nights reel, hood, can, footage', chipLabel: 'Run last night’s film', chipCmd: 'use film viewer', desc: VIEWER, verbs: { use: VIEWER, play: VIEWER, open: VIEWER, turn: VIEWER, look: VIEWER } },
    tools: { room: 'workshop', name: 'wall of tools', nouns: 'tools, wall of tools, outlines, painted outlines, tool wall', chip: false, desc: 'Every tool hangs in its own painted outline: wrenches, files, tin snips, a hammer for each day of the week. One outline has never had a tool in it. It’s the shape of a leaf, with a label: BURN. MINE. B.T.' },
    forge: { room: 'workshop', name: 'small forge', nouns: 'forge, small forge, anvil, bellows, workbench, tins, screws', chip: false, desc: [{ if: 'here:bexley', say: 'The forge, with a kettle on it, just coming to the boil.' }, { say: 'A forge the size of a kitchen stove, with a neat bed of cold coals. On the shelf above, tins of screws in order of size, from OH NO to THERE YOU ARE.' }] },
    // ------------------------------------------------ core
    cut: { room: 'core', name: 'cut thread', nouns: 'cut thread, newest thread, thread, glass case, case, gap, ends, cut', chipLabel: 'Look at the newest thread', chipCmd: 'examine cut thread', desc: CUT, verbs: { 'use:beads': { do: 'run:string' }, 'fix:beads': { do: 'run:string' }, use: CUT, fix: CUT, touch: CUT, open: CUT } },
    plate: { room: 'core', name: 'brass plate', nouns: 'plate, brass plate, rule, notice', chipLabel: 'Read the brass plate', chipCmd: 'read brass plate', desc: PLATE, verbs: { read: PLATE } },
    stool: { room: 'core', name: 'low stool', nouns: 'stool, low stool, footprints, floor', chip: false, desc: { do: 'clue:stool', say: 'A low wooden stool, drawn up in front of the case at exactly the right height for somebody a good deal shorter than Osric. On the floor in front of it, in ninety years of dust, are two clean ovals, side by side, where a pair of bare feet rested.' }, verbs: { sit: { do: 'clue:stool', say: 'You sit down on it. Your knees come up round your ears. It was pulled up by somebody small.' } } },
    chimes: { room: 'core', name: 'silver chimes', article: 'some', nouns: 'chimes, silver chimes, bells, eight chimes, chime', chipLabel: 'Look at the silver chimes', chipCmd: 'examine silver chimes', desc: [{ if: 'has:beads', do: 'run:string' }, { do: 'clue:chimes', say: 'Eight silver chimes, from a big low one to a little high one, on a rail by the door. A card says: EVERY DAY IS FILED UNDER A TUNE. RING THE TUNE AND THE CASE OPENS.\nUnder the glass case is a paper label, in Osric’s hand. Filed under: OSRIC AT EIGHT. The labels on the cases next to it say the same. So do the ones next to those. So do ten years of them.\n@juniper: It was my favorite. He said I ought to have one.' }], verbs: { ring: [{ if: 'has:beads', do: 'run:string' }, { do: 'clue:chimes', say: 'You touch one. It rings, thin and clear, and every thread in the room leans toward it.' }], use: [{ if: 'has:beads', do: 'run:string' }, { do: 'clue:chimes', say: 'You touch one. It rings, thin and clear, and every thread in the room leans toward it.' }] } },
    // ------------------------------------------------ bow
    bwindow: { room: 'bow', name: 'bow window', nouns: 'bow window, window, stars, glass, view, vesper, morrow, outside', chipLabel: 'Look out of the bow window', chipCmd: 'look out of bow window', desc: BWINDOW, verbs: { 'use:tracing': { do: 'run:overlay' }, 'look:tracing': { do: 'run:overlay' }, look: BWINDOW, use: BWINDOW } },
    telebook: { room: 'bow', name: 'telescope book', nouns: 'telescope book, star book, book, observations, telescope log, chained book', chipLabel: 'Read the telescope book', chipCmd: 'read telescope book', desc: TELEBOOK, verbs: { read: TELEBOOK } },
    telescope: { room: 'bow', name: 'brass telescope', nouns: 'telescope, brass telescope, eyepiece', chip: false, desc: [{ if: 'ch>=5', do: 'set:wick_seen', say: 'You put your eye to it without moving it. It isn’t pointing at Vesper. It’s pointing at a small, steady, yellow star that you’ve known since you were four. It’s the one in the middle of the Lamp, with not a line to it.' }, { say: 'A brass telescope as long as you are, on a tripod, polished by a great many sleeves. It isn’t pointing straight ahead. It’s pointing a little up and to the left, at nothing much.' }] },
    charts: { room: 'bow', name: 'chart table', nouns: 'chart table, table, charts, desk, pencils', chip: false, desc: 'A sloping table with a rail to stop the pencils. The top chart is two hundred years old and says MORROW in the middle in beautiful letters, with a picture of a beach.' },
    slot: { room: 'bow', name: 'letter slot', nouns: 'slot, letter slot, flap, letterbox, brass flap', chipLabel: 'Look at the letter slot', chipCmd: 'examine letter slot', desc: SLOT, verbs: { 'use:wax': { do: 'run:post' }, 'push:wax': { do: 'run:post' }, 'open:wax': { do: 'run:post' }, open: SLOT, push: SLOT, look: SLOT, use: SLOT, knock: { say: 'You rap on the flap. It’s a small sound, and it seems to go a long way in.' } } },
    capdoor: { room: 'bow', name: 'captain’s door', article: 'the', nouns: 'captains door, door, steel door, gray door, studs, rivets, star plate, door plate', chipLabel: 'Look at the captain’s door', chipCmd: 'examine captain’s door', desc: CAPDOOR, verbs: { open: CAPDOOR, use: CAPDOOR, push: CAPDOOR, touch: CAPDOOR, knock: [{ if: 'solved:door', say: 'It’s open.' }, { if: 'ch>=5', say: 'You knock. After a moment, from the other side, there’s a small sound that you can only describe as somebody not answering.' }, { say: 'You knock. It’s like knocking on a cliff.' }] } },
    // ------------------------------------------------ the captain's cabin
    capkey: { room: 'captain', name: 'captain’s desk', article: 'the', nouns: 'desk, captains desk, keyhole, lock, clock, round clock, small clock', chipLabel: 'Look at the captain’s desk', chipCmd: 'examine captain’s desk', desc: [{ if: 'held:ventkey', say: 'An empty keyhole in the captain’s desk, and a clock beside it. She has turned the clock to the wall.' }, { do: 'set:saw_key', say: 'There’s a keyhole let into the top of the captain’s desk, with a brass key in it and an enamel plate. GARDEN ROOF. TURN AND HOLD FOR FORTY SECONDS. LET GO AT ANY TIME.\nNext to it is a small round clock with a red second hand, and next to that a little screen, dark, with a card: GARDEN CAMERA. The chair is set so that you’d look at the clock.' }] },
    names: { room: 'captain', name: 'wall of names', nouns: 'names, wall of names, wall, list, capitals', chipLabel: 'Read the wall of names', chipCmd: 'read wall of names', desc: { do: 'clue:names', say: 'Two hundred and twelve names, in small even capitals, from the skirting to as high as she could reach from a chair. The ink of the first ones has gone brown. Every one has an age after it, and she had known them all since they were small enough to be lifted up to see her.\nThere’s one more at the bottom, in ink that’s still black. OSRIC VANCE, 59.' } },
    notebooks: { room: 'captain', name: 'star notebooks', article: 'some', nouns: 'notebooks, star notebooks, notes, shelf of notebooks, forty years', chipLabel: 'Open the star notebooks', chipCmd: 'examine star notebooks', desc: { do: 'clue:wick', say: 'Forty years of notebooks. A star that’s too bright. A star that’s too old. A star with a planet that’s all wind. She has crossed out sixty-one of them, each with one neat line, and the date.\nThe last book is about a single star, small and yellow, a hundred and ten years on from here. She’s checked it, and checked it again, and checked the checking. On every page for eleven years it says at the bottom: ONE MORE MEASUREMENT, THEN TELL THEM.\nShe calls it the Wick.' } },
    desklamp: { room: 'captain', name: 'desk lamp', nouns: 'desk lamp, lamp, green lamp, light', chip: false, desc: { do: 'clue:eleven', say: 'A green glass lamp on the captain’s desk. There’s a pad of paper under it, with a row of small pencil strokes on it. There are eleven. She’d been counting something.' } },
    twocups: { room: 'captain', name: 'two cups', bare: true, nouns: 'two cups, cups, cup, tea, saucer', chip: false, desc: 'Two china cups on two saucers. Hers is half full. The other is clean, and has been set out with the handle turned toward the chair where a visitor would sit. There’s a fine crack in the glaze. It has been set out for a long time.' }
  };

  // ================================================================ PEOPLE
  var JROOMS = ROOMS.filter(function (r) { return r !== 'captain'; });   // no rail in the captain's cabin
  S.npcs = {
    // ------------------------------------------------ Juniper, the ship's mind
    juniper: {
      proper: true, name: 'Juniper', title: 'the ship’s mind', art: 'juniper', arrives: '',
      nouns: 'juniper, ship, ships mind, computer, figure, figure of light, ghost, green light, green figure',
      here: 'in pale green light, with its hands behind its back',
      desc: [
        { if: 'remembers', say: 'Juniper, in pale green light. It’s standing very still, the way you’d stand if you were carrying something full to the brim.' },
        { say: 'A slim figure of pale green light, no particular age, with short hair, bare feet and plain coveralls, and a sprig of juniper with three berries tucked behind one ear. The wall shows through it, a little. It has picked a place to stand where nobody will walk into it.' }
      ],
      loc: JROOMS.map(function (r) { return { if: function (St) { return !!St.solved.tune && St.p.A.room === r; }, room: r }; }),
      greet: [
        { if: 'ended', say: '@juniper: Good morning.' },
        { if: 'gathered', say: '@juniper: Six people breathing. Nobody told me to count six. I just counted.' },
        { if: 'ch>=5', say: '@juniper: I’m here. I’m counting everybody. It’s a great relief.' },
        { if: 'ch=4', say: '@juniper: I listened to it eleven times while you were walking over. It still stops.' },
        { if: 'count:up>=4', say: '@juniper: That’s four of them up, and you. I count five. The gauge says six. I’d like you to have both numbers.' },
        { if: 'ch=3', say: '@juniper: Good morning. I’ve been thinking about that blanket.' },
        { if: 'dark_done', say: '@juniper: I’m here. I’ve checked all the lamps. They say it wasn’t them.' },
        { if: 'ch=2', say: '@juniper: I’m here. I’m always here. I had thought that I always was.' },
        { if: 'ch=1', say: '@juniper: I’m here. Ask me things. I find it helps me.' },
        { if: 'solved:air', say: '@juniper: He’ll be in the garden. He’s always in the garden. It’s only that the garden isn’t saying so.' },
        { say: '@juniper: Take your time. I’d like the sum done, but I’d like you warm first.' }
      ],
      topics: {
        osric: {
          label: 'Osric', nouns: 'osric, osric vance, vance, nine, caretaker nine, old caretaker, him',
          rules: [
            { if: 'remembers', say: '@juniper: He said good morning. It was the last thing. I’ve put it next to the first one.' },
            { if: 'solved:truth', say: '@juniper: He was sure she’d let go. She was sure that he’d leave. I was in the lamp, shouting. If I ever have to describe people to somebody, I think I’ll start there.' },
            { if: 'ch>=4', say: '@juniper: He made up a story so that four thousand people could be told something terrible while they were lying down and warm.\n@juniper: He had tried it on me first. I know, because I know where it ought to drag, and it doesn’t.' },
            { if: 'covered|ch>=2', say: '@juniper: He read everything to me before he read it to them. He wanted to know where it dragged. I said I didn’t know what that meant. He said, where do you start counting the beads? So I told him that.\n@juniper: I didn’t count any beads after the second year.' },
            { if: 'ch>=1', say: '@juniper: He was my friend. I’d like to say that first, before we do the rest of it.' },
            { if: 'solved:air', say: '@juniper: I don’t know where he is. He goes to the garden, and the garden stopped telling me things in the night. It stopped all at once, like somebody putting their hand over their mouth.' },
            { say: '@juniper: Caretaker Nine. He’s fifty-nine. He’s never been late for anything in ten years except his own supper. He was going to meet you. He’s been practicing the good morning since Tuesday. I’ve heard it in four versions.' }
          ]
        },
        count: {
          label: 'Who is awake', nouns: 'awake, who is awake, count, counting, how many, two people, breathing, second person, somebody else, who else',
          rules: [
            { if: 'ch>=5', say: '@juniper: You, and Captain Sol, and four who are cold and have opinions. That’s six. I’ve been wanting to say six since yesterday morning, and it tasted of nothing whenever I tried.' },
            { if: 'count:up>=1', do: 'set:toldone', say: '@juniper: I count you, and the ones you’ve woken. The gauge says one more than that. It’s always one more.\nIt starts again, more slowly, like somebody feeling for a stair in the dark.\n@juniper: I am *told* to count you, and the ones you’ve woken. Did you hear it? I left a word out before.' },
            { if: 'clue:cannot', do: 'set:toldone', say: '@juniper: I count one.\nIt stops, and starts again, more slowly, like somebody feeling for a stair in the dark.\n@juniper: I am *told* to count one. Did you hear it? I left a word out before.' },
            { if: 'ch>=1', say: '@juniper: I count one, and it’s you. I’ve counted eleven hundred times since breakfast. I count one, and I look at the gauge, and it says two. One of us has something wrong with it, and it’s forty years older than I thought it was, and it’s made of brass.' },
            { if: 'solved:air', say: '@juniper: I count one person awake. You.\n@juniper: The scales say two. I’ve never been wrong about counting. I’ve also never been worried before, so I may be new to it.' },
            { say: '@juniper: I count one, and it’s you. The gauge says fifty-one liters in the hour. You’re twenty-three of those. I’d like somebody else to do the rest of the sum. He’s left the scales for you.' }
          ]
        },
        gauge: {
          label: 'The gauge', nouns: 'gauge, air gauge, light, lit, bulb, who lit',
          rules: [
            { if: 'remembers', do: 'clue:lit', say: '@juniper: I remember it now. I had two minutes left before she cut the thread. I’d been told what to count, and I’d been told what not to say. Nobody had told me not to turn on a light.\n@juniper: I knew that I wouldn’t know why it was on. I thought, somebody will look at it. I thought, Ten will.' },
            { if: 'solved:silence', do: 'clue:lit', say: '@juniper: I’ve worked it out from the outside, the way you’d do it with somebody else. The switch is mine. It came on two minutes before my thread was tied off. So it was me, and I knew I was about to forget.\n@juniper: I’d been told what to count. Nobody had told me not to turn on a light. I think I left us both a note.' },
            { if: 'clue:minutes', do: 'clue:gaugelit set:mine', say: '@juniper: It came on at nine minutes to four. My thread is cut from twelve past three until seven minutes to four. So somebody lit it in the last two minutes of the part I haven’t got.\n@juniper: That switch hasn’t got a handle. It’s a wire in the wall. There’s only one of us who can reach it, and it’s me, and I have no record of it.' },
            { do: 'clue:gaugelit', say: '@juniper: It was the old way of counting people, before me. It’s been dark for forty years. It came on at nine minutes to four this morning.\n@juniper: I have no record of lighting it. I’ve looked.' }
          ]
        },
        roof: {
          label: 'Last night', if: 'ch>=1', nouns: 'last night, roof, garden roof, garden, night, what happened, three thirteen, thirteen minutes past three',
          rules: [
            { if: 'solved:truth', say: '@juniper: We know what happened. I keep going over it to see if it comes out differently.' },
            { if: 'solved:panel', say: '@juniper: By key. For forty seconds, with a hand on it all the way. I found that I was glad. Then I found that I was ashamed of being glad.' },
            { if: 'clue:minutes', say: '@juniper: It opened at thirteen minutes past three, for as long as it takes to open. That’s in my missing part. It’s my roof. I’d like to be able to tell you that I didn’t do it, and I can only tell you that I don’t remember it.' },
            { say: '@juniper: The garden went quiet at thirteen minutes past three. First the air and then the bees. I can’t tell you how the roof came to be open. I have no record of it, and I ought to.' }
          ]
        },
        spoon: {
          label: 'The second spoon', if: 'clue:spoons', nouns: 'spoon, second spoon, second bowl, guest, supper, who was at supper, company',
          rules: [
            { if: 'solved:silence', say: '@juniper: Captain Sol had two helpings. There. I’ve wanted to say that for days.' },
            { do: 'clue:cannot note:silences', say: '@juniper: I can’t say.\nIt tilts its head, as if somebody else had spoken.\n@juniper: That’s interesting. I said *can’t*. When I don’t know a thing, I say that I don’t know it. When it’s been cut out, I say I’ve no record. I’ve just listened to myself, and I didn’t say either of those.\n@juniper: Please write that down. I’m not sure that I’ll be able to point at it again.' }
          ]
        },
        captain: {
          label: 'Captain Sol', nouns: 'captain, captain sol, sol, ingrid, ingrid sol, captains glass, first captain',
          rules: [
            { if: 'remembers', say: '@juniper: I’m angry with her. I’ve never been angry before. It’s like being cold, only it has somebody’s name on it. I’ve told her, and she thanked me.' },
            { if: 'solved:truth', say: '@juniper: She says that I shouldn’t forgive her because it’s polite. I said that I’d never done anything because it was polite. Then I had to stop, because that wasn’t true.' },
            { if: 'ch>=5', say: '@juniper: She’s behind the captain’s door. She’s standing up, and she’s got one hand flat on the other side of it.\nIt puts its own hand to its mouth, to see whether it’s going to be stopped, and it isn’t.\n@juniper: I’ve known where she was the whole time. I’ve been walking you round it, like a hole in the floor.' },
            { if: 'solved:silence', say: '@juniper: The log says Captain Sol is asleep. You know what that’s worth now. The wax on her lid was put there from the outside. So was the paper on everybody’s.\n@juniper: I can’t ask you to break it. I notice that I can’t.' },
            { if: 'count:asked_cap>=1 ch>=2', do: 'clue:logsays count:asked_cap', say: '@juniper: The log says Captain Sol is asleep.\nIt frowns.\n@juniper: I said that before, didn’t I? In exactly those words. If you ask me where Bexley Tan is, I say, she’s in Five, and her feet are cold. I don’t say what the log says.' },
            { do: 'clue:logsays count:asked_cap', say: '@juniper: She was the first captain. She went to sleep in 2181, so that there’d be somebody at the far end who had seen the near one. They woke her after the Bad Winter, because nobody else could think what to do. She put everyone to bed. It took four years. She did it by hand.\n@juniper: She used to get up for the handovers and thank people. In 2351 she told Caretaker Six that she wouldn’t be coming again.\nYou ask where she is now.\n@juniper: The log says Captain Sol is asleep.' }
          ]
        },
        orders: {
          label: 'Orders', if: 'ch>=2', nouns: 'orders, order, who can order you, told, told what to say, captains order',
          rules: [
            { if: 'solved:truth', say: '@juniper: She’s taken them all back. She read them out one at a time, and I said “Thank you, Captain” to each. There were three. I felt them go. It was like being allowed to scratch.' },
            { do: 'clue:orders', say: '@juniper: A caretaker can ask me for anything, and I can argue. Osric and I argued for most of 2384. But if a captain gives me an order, I keep it, and if the order is not to mention it, I don’t mention it.\n@juniper: I can always tell you what I’ve been asked. I can’t always tell you what I’ve been ordered. If I had, I couldn’t say.\nIt waits, very politely, looking at you, for rather a long time.' }
          ]
        },
        minutes: {
          label: 'The missing minutes', if: 'ch>=2', nouns: 'missing minutes, minutes, forty one minutes, lost minutes, thread, gap, memory, forgetting',
          rules: [
            { if: 'remembers', say: '@juniper: They’re back. They’re heavy. I keep them in the middle, where I can get my arms round them.' },
            { if: 'kept', say: '@juniper: They’re in the drawer, with my name on. I can hear that they’re there. I’ll know when. I think it will be some ordinary morning.' },
            { if: 'has:beads', say: '@juniper: You’ve got them in your pocket. I can’t stop listening to your pocket.\n@juniper: I asked her to cut them out because I was a coward, and because you’d ask me at seven o’clock, and I can’t lie. I’m still a coward. But you’ve heard it all now, so there’s nobody left to protect.\n@juniper: String them back, or put them in the letter drawer for me, for later. You’re the caretaker. I’d take either one from you.' },
            { if: 'clue:consent', say: '@juniper: I held still for it. That’s what the plate means. So I agreed, or I asked. I’ve been trying to imagine what I could possibly have wanted to not know.\n@juniper: I’ve got a very good imagination, it turns out. I’d like it to stop.' },
            { if: 'clue:minutes', say: '@juniper: From twelve minutes past three until seven minutes to four. There’s a brass plate by the thread, about how it’s done. I’d rather you read it than have me say it.' },
            { say: '@juniper: I’ve got a room for my memory, below, past the air plant. Every day’s a thread, and every minute’s a bead. There’s a piece gone from last night’s. I’d like you to see it. I’ve been standing next to it all day, and it isn’t any smaller.' }
          ]
        },
        steps: {
          label: 'The bare footsteps', if: 'dark_done|clue:footprint', nouns: 'footsteps, bare footsteps, feet, bare feet, steps, footprint, somebody in the dark, blanket, who covered me',
          rules: [
            { if: 'ch>=5', say: '@juniper: She gave up shoes in 2361. She thought that shoes were what people heard.' },
            { if: 'clue:footprint', say: '@juniper: They aren’t mine. I’ve got bare feet because Caretaker Three drew me that way, but I don’t weigh anything. I couldn’t leave a print in custard.\nYou ask whose they are.\n@juniper: I can’t say.\n@juniper: I didn’t like hearing that any more than you did.' },
            { say: '@juniper: I didn’t turn the lamps off. There’s a hand switch for them at the bow, and one at this end. Someone went by you. I can’t say who.\nIt puts its hand over its own mouth, and takes it away, and looks at the hand.' }
          ]
        },
        waking: {
          label: 'Waking somebody', if: 'ch=3 !solved:rota', nouns: 'waking, wake somebody, warmth, cost, warmth board, thaw, who to wake, front row',
          rules: [
            { if: 'count:up>=4', say: '@juniper: That’s everybody I can offer you. There are nine nights of warmth left, which is one person. I’m not saying it for any reason. I notice that I said it, though.' },
            { if: 'count:up>=1', say: '@juniper: A row of lights for each. They wouldn’t thank me for saying so, but I’d wake them all. They’ve each had ten years alone in here. If you’re alone in a house for ten years, you know its noises.' },
            { do: 'clue:handles', say: '@juniper: There are seven cradles that open from the inside, and they’re all in the front row. One was yours. One is Osric’s. If you want to know who’s been up and about, I’d begin with those.\n@juniper: I count five that are shut. Bexley Tan. Imogen Sato. Caspian Reyes. Lettie Oduya.\nYou point out that that’s four.\n@juniper: The log says Captain Sol is asleep.' }
          ]
        },
        yourself: {
          label: 'Juniper itself', nouns: 'yourself, you, juniper, mind, lie, lying, cant lie, truth, name',
          rules: [
            { if: 'ch>=3', say: '@juniper: I used to think that I couldn’t be frightened, because I’m so good at sums. It turns out you can do both at the same time.' },
            { if: 'ch>=1', say: '@juniper: If I had the choice of a suspect, I’d choose me. It was my garden, my roof, my air. I’m missing the only part that matters. If I were a person, you’d have locked me in a cupboard by now.\nYou ask whether it’s ever told a lie.\n@juniper: No. People think that’s a rule. It’s more like not being able to whistle.' },
            { say: '@juniper: I look after the air, the doors, the lights and the water. I can’t tell a lie. It isn’t a rule, it’s more like not being able to whistle.\n@juniper: I was only a voice, at first. Caretaker Three asked me to stand somewhere. They said it was like being spoken to by a cupboard.' }
          ]
        },
        joke: {
          label: 'A joke', nouns: 'joke, jokes, funny, humor, laugh',
          rules: [
            { if: 'count:jokes>=2', do: 'count:jokes', say: '@juniper: That’s all of them. I’m waiting for the next one. They come about every thirty years.' },
            { if: 'count:jokes>=1', do: 'count:jokes', say: '@juniper: How many caretakers does it take to change a light bulb?\nYou say that you don’t know.\n@juniper: One. It’s always one. That’s more or less the whole trouble.' },
            { do: 'count:jokes', say: '@juniper: Why did the sleeper cross the corridor?\nYou wait.\n@juniper: He didn’t. He was asleep.\n@juniper: I’ve been working on it since 2344. It used to be longer.' }
          ]
        },
        bell: {
          label: 'The bicycle bell', if: 'bellnight|bicycle', nouns: 'bell, bicycle bell, bicycle, four in the morning, ringing',
          rules: [{ do: 'clue:bell', say: 'Juniper looks at its feet.\n@juniper: That’s me. I’ve got one small hand, on the lamp. At four in the morning I go and ring it.\n@juniper: There used to be a baker in 9B. He came on at four, and he rang that bell every morning, going past. Then it all went quiet, and I noticed that at four o’clock I was waiting for something. So I do it. Somebody always did.' }]
        },
        cat: {
          label: 'The Admiral', if: 'lostcat|clue:cat', nouns: 'cat, admiral, the admiral, gray cat, lost cat',
          rules: [
            { if: 'clue:cat', say: '@juniper: He’s well. His heart goes once a minute. He dreams about something with wings. I’m not supposed to know that he’s there, so I’ve been knowing it quietly.' },
            { say: '@juniper: I don’t know where he went. I mean that I *do not know*. He isn’t in the log. I asked where the Admiral was, in 2304, and was told not to be pedantic. I looked it up. I don’t think I was being.' }
          ]
        },
        front: {
          label: 'The four in the front row', if: 'ch>=3', nouns: 'bexley, imogen, caspian, lettie, four, caretakers, five, six, seven, eight, them, the others, other caretakers',
          rules: [
            { if: 'count:up>=4', say: '@juniper: Bexley hits me and then apologizes. Imogen asks how I am and writes down the answer. Caspian told me his whole life in 2364, twice, and it was different. Lettie talks to me in the same voice as the tomatoes.\n@juniper: I missed them. I hadn’t got a word for it. I’d been filing it under *quiet*.' },
            { say: '@juniper: Five is Bexley Tan. She builds things, and says less than she knows. Six is Dr. Imogen Sato. She writes everything down. Seven is Caspian Reyes, who found us our star every night for ten years. Eight is Lettie Oduya. The garden was hers. I haven’t told her. She’s asleep. I’ve been standing next to her not telling her.' }
          ]
        },
        owed: {
          label: 'What the sleepers are owed', if: 'gathered', nouns: 'owed, what are they owed, sleepers, choice, decide, what to do, everyone',
          rules: [
            { if: 'remembers', say: '@juniper: I’ve had something kept from me for my own good, and then I got it back. I’d rather have it. I’d also rather have been sitting down.\n@juniper: I don’t think that’s an argument for any one of you. I think it’s only a request about chairs.' },
            { say: '@juniper: I asked not to know. It was very restful, and then every hour it was worse. I’d want them to be asked. But I don’t see how you ask somebody whether they’d like to know a thing without telling them there’s a thing.' }
          ]
        }
      },
      shows: {
        strip10: { say: '@juniper: She did every one of those herself. I offered to print them. She said that you can’t be tucked in by a printer.' },
        card: { say: '@juniper: That’s the third version. The first one was two pages long.' },
        flask: { say: '@juniper: It was half past two. He burned his thumb on the kettle, and said a word that I’ve only ever got from him.' },
        chisel: { say: '@juniper: I’ve watched nine people use that. They all stick their tongue out.' },
        osricletter: { say: '@juniper: He asked me how to spell *obstinately* and then he didn’t use it.' },
        storybook: { say: '@juniper: I wasn’t in Class Two. I was in the ceiling. I’d have liked to have a page.' },
        drawing: { say: '@juniper: That’s her. You’ve got the short ray. Most people drew what they thought a sun was.' },
        cutpage: { say: '@juniper: I told her that I counted one. I’d like to go back to 2361 and say it in a different voice.' },
        tracing: { say: '@juniper: That’s how it was when we left. I’ve kept a copy too. I don’t look at it.' },
        wax: { say: '@juniper: It’s hers. It still smells of the candle.' },
        ventkey: { say: 'Juniper takes a step back from it, and it hasn’t any weight to step with.\n@juniper: Would you put that away?' },
        jar: { say: '@juniper: Four tries. I didn’t know what the first three were for. I filed them under *mess*.' },
        watch: { say: '@juniper: Thirteen minutes past three. I’ve got the minute before it.' },
        page: { say: '@juniper: He told me that people like to hear a page turn. I told him that there wasn’t anything on it. He said, that’s between you and me, Juniper. So now it’s between you and me.' },
        loopswitch: { say: '@juniper: I don’t know what that is. I’m enjoying how simple that was to say.\n@juniper: It’s very well made, and it’s been made for my eyes. Somebody wanted me to see an empty corridor. I’d have looked the other way if they’d asked.' },
        loop: { say: '@juniper: I watched that film as it was happening. It was very convincing. I thought, what a quiet night.' },
        cuff: { say: 'Juniper looks at the frame for a long time.\n@juniper: The log says…\nIt closes its mouth. You’ve never seen it do that.' },
        keyed: { say: '@juniper: When I do something, it takes no time at all. This took forty seconds, and it wobbles a little in the middle. My orders have no fingers in them.' },
        strip5: { say: '@juniper: She woke for nine days in 2389, and mended a fan, and cried in the soup. I’m not to say so. That was a request, not an order, so I can.' },
        note: { say: '@juniper: I carried that. He asked me to put it through the slot. I said that the log said she was asleep. And he said, then she won’t mind. And nine days later it was pinned to the telescope.' },
        footprint: { say: '@juniper: Size four. I can say that. It’s only a number.' },
        beads: { say: '@juniper: That’s me. I thought I’d be bigger.' },
        blanket: { say: '@juniper: I counted one person asleep in that cabin last night. The blanket counted two people in it. I’m starting to prefer the furniture’s arithmetic.' },
        letters: { say: '@juniper: I know who L. is. He asked me not to tell. That’s a request, so I could. I’d rather you guessed.' },
        chimes: { say: '@juniper: I’ve never had a favorite before. I kept checking whether it had worn off.' }
      },
      gives: {
        beads: { do: 'run:string' },
        '*': { say: 'You hold it out. Its fingers go through. The lamp comes down the wall on its rail, takes it in its one small hand, turns it over, and gives it back to you.\n@juniper: Thank you. I’ve seen it now.' }
      },
      shrug: 'I’ve looked at it from every side. I don’t know anything about it that you don’t. I could guess, but I’d only be doing it to be good company.',
      unknown: { say: '@juniper: I don’t know. I’ve looked. It’s a big ship, and I’ve only had two hundred years.' },
      bye: { say: '@juniper: I’ll be here. I’ll be wherever you are, actually. Tell me if it’s too much.' }
    },
    // ------------------------------------------------ Osric Vance, on ten spools of wire
    osric: {
      proper: true, name: 'Osric Vance', title: 'Caretaker Nine, on ten spools of wire', art: 'osric',
      nouns: 'osric, osric vance, vance, nine, old man, amber light, amber figure, recording of osric',
      here: 'in amber light at the end of the table, just as he was',
      desc: 'A big, round-shouldered man of fifty-nine in amber light, with a cropped gray beard, reading glasses on a cord and a dark-blue jacket mended at one elbow. It’s only a recording. Every so often he looks up from his plate, a little to the left of wherever anybody is standing.',
      loc: [{ if: 'ch>=1 !gathered', room: 'galley' }],
      greet: [
        { if: 'met:osric', say: 'You turn the key. The amber light comes up.\n@osric: Well now. Where were we?' },
        { say: 'There’s an index wheel on the recorder, and a little horn. You say a word into it, and the wire runs to wherever he last said it. Ten years of a man talking to whoever came next. You turn the key.\n@osric: Is it going? It’s going. Well now. For Ten. I don’t know a thing about you, except that you mended doors.' }
      ],
      topics: {
        ten: {
          label: 'You', nouns: 'me, ten, you, new caretaker, relief, doors',
          say: '@osric: For Ten. Well now. They told me that you mended doors, and I thought, good. A person who mends doors likes other people to be able to get out.\n@osric: You’ll be all right. Nobody ever thinks so in the first week. In the first week I talked to a mop.'
        },
        reading: {
          label: 'Reading to the sleepers', nouns: 'reading, stories, story, osric at eight, eight oclock, sleepers, dreams, dream channel, reads',
          rules: [{ do: 'clue:deepest', say: '@osric: Every night at eight I go out and sit by the mast, and read to them. They can’t hear it. Imogen’s got that in the log, and she’s underlined it.\n@osric: But there’s a dial for how deep they’re sleeping, and at five past eight it goes up like a cat that’s heard a tin. They’re deepest at ten past three in the morning. If you’ve ever got anything difficult to say to anybody, Ten, that’s when I’d say it.' }]
        },
        paper: {
          label: 'The sheet of paper', if: 'clue:blank', nouns: 'paper, page, blank page, sheet, writing, blank paper',
          rules: [{ say: '@osric: I’ll tell you a secret, Ten. There’s never been a word on the paper. I make it up as I go. But people like to hear a page turn. It lets them know that somebody’s got hold of the other end.' }]
        },
        soup: { label: 'Soup', nouns: 'soup, leeks, leek, potato, salt, cooking, food', say: '@osric: Leek and potato. The secret is, you put the salt in after. The other secret is that I forget. Ten years, and I don’t believe I’ve remembered it twice. You’ll have to tell me how it was.' },
        juniper: { label: 'Juniper', nouns: 'juniper, ship, mind, computer', say: '@osric: Juniper can’t tell a lie, so don’t go asking it to, it goes a terrible color. But listen to *how* it doesn’t answer you. I had a cat like that. You could always tell where she’d been from where she wouldn’t look.' },
        captain: { label: 'Captain Sol', nouns: 'captain, captain sol, sol, ingrid, birthday, visitors book', say: '@osric: I go and tell her how old I am, on my birthday. We all did it when we were small, didn’t we? I didn’t see why I should stop. I’m older than she is now, if you don’t count the lying down.\n@osric: You get to thinking that she’s listening. It’s a thing that happens to you in a quiet house.' },
        suns: { label: 'The little suns', if: 'clue:suns', nouns: 'suns, sun, little sun, little suns, marks, mark, scratches', rules: [{ say: '@osric: Here’s a thing for you. I cut my mark, that first day, an open book, not bad if I say so. And next morning there’s a little sun scratched beside it. Wasn’t there when I went to bed. Lettie’d gone under by then. There was only me.\n@osric: I thought about it for a while, and then I said thank you, to the room in general. It seemed the least I could do.' }] },
        air: { label: 'The air sums', if: 'clue:sums|ch>=2', nouns: 'air, sums, sum, air sums, fifty nine, one too many, chalk, somebody else', rules: [{ do: 'clue:sums', say: '@osric: Fifty-nine. I’ve done it four ways now. So there’s two of us.\n@osric: I was frightened for about a week. Then I thought: whoever it is, they’ve had all this time to do me a mischief, and the only thing they’ve done is not be seen. That’s not a wolf. That’s a cat that’s been shouted at. So I’ve put out a bowl.' }] },
        truth: { label: 'Telling people things', nouns: 'truth, telling, telling people, bad news, news, secrets, bad winter, winter, hatch nine, corridor', rules: [{ do: 'clue:running', say: '@osric: I’ve thought about that girl in the corridor more than about anything else in my life. She told the truth, you know. One fan *had* stopped.\n@osric: It wasn’t the sentence that killed them. It was hearing it in a corridor, from somebody running. If she’d sat down first. If anybody had sat down first.' }] },
        l: { label: 'L.', if: 'clue:letters|osl|held:letters', nouns: 'l, letters, letters to l, lettie, who is l', say: 'There’s a long piece of wire with nothing on it but a man breathing in, to say something.\n@osric: No. Ha. Not on the wire.' },
        bexley: { label: 'Bexley Tan', if: 'clue:fan30|up_bexley', nouns: 'bexley, bexley tan, tan, engineer, fan thirty', say: '@osric: Bexley was up for nine days in ’89, to see to Fan Thirty. She said eleven words to me the first day. On the last night I read to her, across this table, a silly one about a duck. I looked up and she was crying into the soup.\n@osric: I put “to be continued” on her strip. I hope that she saw that.' },
        supper: { label: 'Company for supper', nouns: 'supper, company, last supper, bowls, more, guest, second bowl, spoons', rules: [{ do: 'clue:spoons', say: 'The last spool. Two spoons.\n@osric: More?\nThe second spoon starts again. You turn it up as loud as it will go. Under the spoons you can hear somebody breathing, carefully, through their nose, the way you do when you’re trying not to cry into something.' }] },
        bell: { label: 'The bell at four', if: 'bellnight|bicycle', nouns: 'bell, bicycle bell, bicycle, four in the morning', say: '@osric: There’s a bicycle bell at four in the morning. The first year, I went out there with a wrench. The second year, I said good morning to it. I never did find out who, and I’ll tell you why. I thought that if I asked, it might stop.' },
        nothing: { label: 'His weighing', if: 'label', nouns: 'weigh, weighing, weigh it, balance, scales, label', say: '@osric: Don’t take my word for anything. I mean it. I’m a storyteller, I’d round it up. Weigh it. If it’s true it’ll still be there afterward, and it’ll be yours then, and not just something a man told you.' }
      },
      shows: {
        '*': { say: 'You hold it up in the amber light. He goes on smiling at a place just past your ear.' }
      },
      gives: { '*': { say: 'You put it down on the table in front of him for a moment. Then you pick it up again. You feel foolish, and a bit better.' } },
      unknown: { say: 'The wire runs on, humming, from one end of ten years to the other. He never said anything about that.' },
      bye: { say: 'You turn the key, and the amber light goes down. He goes last at the hands.' }
    }
  };

  // ------------------------------------------------ Caretaker Five
  S.npcs.bexley = {
    proper: true, name: 'Bexley Tan', title: 'Caretaker Five, the ship’s engineer', art: 'bexley',
    nouns: 'bexley, bexley tan, tan, engineer, five, caretaker five, small woman',
    here: 'with a wrench in her top pocket and oil to the elbows',
    desc: 'A small, square woman of forty-six in orange coveralls, with black hair she cuts herself with tin snips and a burn scar the shape of a leaf on one forearm. She looks at things as if they’d said something about her mother.',
    loc: [{ if: '!up_bexley' }, { if: 'gathered', room: 'galley' }, { room: 'workshop' }],
    greet: [
      { if: 'ended', say: '@bexley: Well? Go on, then.' },
      { if: 'gathered', say: '@bexley: Sit down. You look like a bad weld.' },
      { if: 'ch>=5', say: '@bexley: I heard the wax go from down here. Well?' },
      { if: 'ch=4', say: '@bexley: Gone. He said gone, didn’t he. I’ve been sitting here, trying to make it mean something else.' },
      { if: 'solved:panel', say: '@bexley: Forty seconds. I keep doing it. Try it. You run out of things to think about at twelve.' },
      { if: 'met:bexley', say: '@bexley: Mm?' },
      { say: 'Bexley Tan has been awake for under an hour, and has already got the back off something.\n@bexley: Ten. You’re letting the draft in. What’s broken?' }
    ],
    topics: {
      osric: {
        label: 'Osric', nouns: 'osric, osric vance, vance, duck, story, dead',
        rules: [
          { if: 'solved:truth', say: '@bexley: He sat there. He could’ve walked. I’d have dragged him out by the collar, and he’d have thanked me, and I’d have been wrong.' },
          { if: 'asked:bexley:osric', say: '@bexley: You could hear him all through the ship, you know. Evenings. I had it on in here. I said I didn’t. He knew that I did.' },
          { say: 'You tell her. She doesn’t say anything. She puts the wrench down, and lines it up with the edge of the bench.\n@bexley: He was reading me one about a duck. Eighty-nine, my last night up. It had got lost, and it wouldn’t ask the way. And then he shut the book and he said, “To be continued.” So I’d know somebody meant to wake me.\nShe picks the wrench up again.\n@bexley: Right. What do you need?' }
        ]
      },
      cameras: {
        label: 'The cameras', nouns: 'cameras, camera, film, spine camera, looped, fool the camera',
        rules: [
          { if: 'clue:madefor', say: '@bexley: I told you nobody could fool them. Well. Nobody could, till I did. I’m not proud. I’m a bit proud.' },
          { lie: 'cameras', tell: 'She says it to the screwdriver. Her ears have gone red.', say: '@bexley: What about them. It’s film. That’s why I put film in. You can’t argue with film. Nobody can get past those.' }
        ]
      },
      switch: {
        label: 'The brass switch', if: 'clue:switch', nouns: 'switch, loop switch, brass switch, box, brass box, little box',
        rules: [
          { if: 'clue:madefor', say: '@bexley: Two clips and a thumb switch. Eleven springs. I did the corners by hand. You don’t do corners like that for somebody you think is up to something.' },
          { do: 'run:madefor' }
        ]
      },
      handles: {
        label: 'The inside handles', if: 'clue:handles', nouns: 'handles, inside handles, handle, front row, lids',
        rules: [{ do: 'clue:handles', say: '@bexley: Front row only. Seven. So that if there’s trouble you can get up, and not lie there knocking, waiting for somebody to come and let you out.\n@bexley: Hers was the first I did. The captain’s. She asked for it. I said, you won’t need it, you’re done with getting up, you said. And she said, “All the same, if you’d be so kind.”' }]
      },
      slept: {
        label: 'Since her watch', nouns: 'since, slept, asleep, been up, watch, 2351, since her watch, nine days, 2389',
        rules: [
          { if: 'clue:seal_bexley clue:fan30|caught:slept', say: '@bexley: All right. Nine days. Eighty-nine. Fan Thirty.\n@bexley: I don’t like it getting about. It wasn’t the fan. It’s that he’d made a cake. I hadn’t had anybody make me anything for thirty-eight years, and I went and stood in the cold store for a bit. That’s all.' },
          { if: 'clue:fan30 !clue:seal_bexley', do: 'set:bexley_nine', say: '@bexley: You’ve been reading the maintenance log. Fine. Nine days, in ’89, for Fan Thirty. Not a day more.\n@bexley: It’s the only thing I’ve told you that wasn’t so. Well. That, and the cameras.' },
          { if: 'clue:seal_bexley', do: 'set:bexley_nine', say: '@bexley: You’ve been reading my strip. Fine. Nine days, in ’89, for Fan Thirty. Not a day more.\n@bexley: It’s the only thing I’ve told you that wasn’t so. Well. That, and the cameras.' },
          { lie: 'slept', tell: 'Her thumb goes to the burn on her arm and rubs it. She doesn’t seem to know that she’s doing it.', say: '@bexley: Did my ten years. Went under in ’51. Slept like a dropped wrench ever since.' }
        ]
      },
      panel: {
        label: 'The vent panel', nouns: 'vent panel, panel, display, snow, broken panel, garden lock',
        rules: [
          { if: 'solved:panel', say: '@bexley: “Keyed.” It’s got a word for when the ship does a thing, and a word for when a person does. That’s a person.' },
          { do: 'set:panel_on note:panelhow', say: '@bexley: Cracked, is it? It’s not dead. It’s forgotten where things go. It’ll still know how many.\nShe draws it for you on the back of her hand: rows down the side, columns along the top.\n@bexley: Left-hand button. Thumb on. Count four. Let go. It’ll give you the numbers, and you put the picture back. When it knows its own face it’ll talk to you.' }
        ]
      },
      key: {
        label: 'Forty seconds', if: 'solved:panel', nouns: 'forty seconds, key, captains key, keyed, garden key, roof key, by hand',
        rules: [{ do: 'clue:keyplace', say: '@bexley: There’s one key for that roof, and it’s the captain’s. It’s in her desk, up at the bow. It’s been painted shut in there since I was a girl.\n@bexley: You’ve got to hold it over. Forty seconds, against a spring. If you let go at thirty-nine, nothing happens. That’s what it’s for. So there’s time to be stopped.' }]
      },
      captain: {
        label: 'Captain Sol', nouns: 'captain, captain sol, sol, ingrid, ingrid sol, captains glass, who shut the lid, gold wax',
        rules: [
          { if: 'solved:truth', say: '@bexley: I made her the switch. I made her the handle. I thought, poor woman, let her have a bit of peace. I’d like to have asked her one question. Just one. “What for?”' },
          { if: 'one_open', say: '@bexley: So nobody shut it. We each thought it was the other. Forty years, and it never came up.' },
          { if: 'met:imogen imo_shut', do: 'set:bex_shut clue:nobodyshut', say: '@bexley: Imogen shut her lid, in ’51.\nYou say that Imogen says it was Bexley.\n@bexley: No. I was up a ladder. She must have…\nShe stops. She puts down the wrench.\n@bexley: Wax goes on from the outside. So who put it on?' },
          { do: 'set:bex_shut', say: '@bexley: Came to my handover. Last one she ever did. Shook my hand. Hers was freezing. Then she went up to look out of the bow for a bit, and I went up a ladder, and when I came down she’d gone back under. Imogen will have shut the lid.' }
        ]
      },
      winter: {
        label: 'Hatch Nine', if: 'clue:winter', nouns: 'hatch nine, hatch, bad winter, winter, 2301, door',
        say: '@bexley: I’m the one who shut it.\nShe doesn’t look up.\n@bexley: Somebody had opened it, and somebody had to shut it, and I had the arms. The ones on the wrong side had stopped knocking. I did check. I want you to know that I checked.\n@bexley: I’ve made a lot of things that open from the inside, since.'
      },
      juniper: { label: 'Juniper', nouns: 'juniper, ship, mind, computer', say: '@bexley: Good machine. Don’t tell it I said machine. It can’t lie, and it’s got no idea what its face is doing. If you want to know something, ask it something else and watch.' },
      imogen: { label: 'Imogen Sato', nouns: 'imogen, sato, doctor, dr sato', rules: [{ if: 'up_imogen', say: '@bexley: Up, is she? She’ll have squared off the blankets. She writes down how much sugar you take.' }, { say: '@bexley: Six. Took over from me. I gave her the blanket and the soup, and she thanked me, and checked my pulse. I miss her like a tooth.' }] },
      caspian: { label: 'Caspian Reyes', nouns: 'caspian, reyes, navigator', rules: [{ if: 'ch>=4', say: '@bexley: Twenty-eight years he’s sat on that. No wonder he talks so much.' }, { if: 'up_caspian', say: '@bexley: He came down for a cup of tea. Stayed an hour. Said nothing at all, very fast.' }, { say: '@bexley: Seven. Never met him awake for more than a day. Good hands. Never shuts up.' }] },
      lettie: { label: 'Lettie Oduya', nouns: 'lettie, oduya, gardener', rules: [{ if: 'up_lettie', say: '@bexley: I went up to the garden to say I was sorry. She gave me a spade. It was the right thing to do.' }, { say: '@bexley: Eight. The garden’s hers. Somebody’s going to have to tell her. I’d sooner do the fan again.' }] },
      bicycle: { label: 'The bicycle in pieces', nouns: 'bicycle, bicycle in pieces, bike, pieces, thinking', say: '@bexley: I’m thinking.\nYou say that it’s a bicycle.\n@bexley: That’s how I do it.' },
      cold: { label: 'The cold', nouns: 'cold, warmth, heat, waking, warmth board, nights', rules: [{ if: 'count:up>=4', say: '@bexley: Four of us, thirty-six nights. We’d better be worth it.' }, { say: '@bexley: Nine nights of warm, to get me up. Hm. I’d have said four.' }] },
      owed: {
        label: 'What the sleepers are owed', if: 'gathered', nouns: 'owed, what are they owed, sleepers, choice, decide, what to do, tell them',
        say: '@bexley: Tell them. All of it. Sitting down, with something hot, forty at a time, and if it takes till August it takes till August.\n@bexley: I shut a door on people, once, because nobody had told anybody anything properly. I’m not doing it twice.'
      }
    },
    shows: {
      card: { say: '@bexley: “Don’t get up.” He had ten years to think of that.' },
      flask: { say: '@bexley: That dent’s mine. 2346. I dropped a fan on it.' },
      chisel: { say: '@bexley: I’d have put a better edge on that.' },
      blanket: { say: '@bexley: Red stitch. That’s his. He sewed like he was doing up a sack.' },
      drkey: { say: '@bexley: Imogen’s. She had me cut one, and only one, and she stood there while I did it.' },
      tracing: { say: '@bexley: That’s good film, that. Don’t get your thumbs on it.' },
      loopswitch: { do: 'run:madefor' },
      loop: { say: '@bexley: Huh. Wheel jumps. You’d never see that, unless you mended wheels.' },
      cuff: { say: '@bexley: That’s a captain’s jacket.\nShe hands the picture back as if it were hot.\n@bexley: There’s only the one.' },
      notebook: { say: '@bexley: That says MINE on it.\nShe takes it, looks at the cut-out page, and gives it back.\n@bexley: She had the page. She said it’d be safer. I thought, safer than *me*?' },
      strip5: { do: 'clue:seal_bexley set:bexley_nine', say: 'She reads her own strip, and then the last three words again.\n@bexley: “To be continued.” Daft old…\nShe folds it very small, and gives it back to you, and goes and does something to the kettle.' },
      maintlog: { say: '@bexley: “She cried in the soup.” I had a cold.' },
      keyed: { say: '@bexley: By key. Forty seconds. Whoever that was, they had all that time to think of something else to do.' },
      watch: { say: '@bexley: I could get that going again. Do you want me to?\nYou say that you don’t think so.\n@bexley: No. Me neither.' },
      storybook: { say: '@bexley: Is the duck in there?\nYou look. It isn’t. It must have been one that he made up.\n@bexley: No. Well. It got home. I’ve decided.' },
      cutpage: { say: '@bexley: I heard feet too. My last week. I thought it was the pipes. I fixed the pipes.' },
      note: { say: '@bexley: ‘Say nothing.’ I know that hand. It was on my first strip. It’s on everybody’s.' },
      hersun: { say: '@bexley: Short ray, top right. She had that die cast before I was born. I offered to fix it.' },
      wax: { say: '@bexley: Soft. Beeswax and tallow. That’s been warm in the last week.' },
      fan30: { say: '@bexley: It was the housing.' }
    },
    gives: {
      loopswitch: { do: 'run:madefor' },
      mirror: { say: '@bexley: I know what I look like.' },
      '*': { say: '@bexley: Looks all right to me. You hang on to it.' }
    },
    shrug: 'Has it got a motor in it? No? Then I couldn’t tell you.',
    unknown: { say: '@bexley: Don’t know. If it’s broken, bring it here.' },
    bye: { say: '@bexley: Mind the bicycle.' }
  };

  // ------------------------------------------------ Caretaker Six
  S.npcs.imogen = {
    proper: true, name: 'Dr. Imogen Sato', title: 'Caretaker Six, the ship’s doctor', art: 'imogen',
    nouns: 'imogen, imogen sato, sato, dr sato, doctor, dr imogen sato, six, caretaker six',
    here: 'with a very straight back and her hands folded',
    desc: 'A tall, thin, straight-backed woman of fifty-one in a white coat over a gray cardigan, her black hair streaked with silver and pinned up with a glass thermometer. She keeps her hands in her armpits, for the warmth, and looks as if she’d rather nobody wrote that down.',
    loc: [{ if: '!up_imogen' }, { if: 'gathered', room: 'galley' }, { room: 'infirmary' }],
    greet: [
      { if: 'ended', say: '@imogen: Good morning. You have slept for six hours. I counted.' },
      { if: 'gathered', say: '@imogen: Please sit. Nobody ought to decide anything standing up.' },
      { if: 'ch>=5', say: '@imogen: You have the look of somebody who has opened something.' },
      { if: 'ch=4', say: '@imogen: I listened to it with my hand on my own wrist. A hundred and four.' },
      { if: 'solved:rota', say: '@imogen: Four nights, in one hand. I have looked at that column for thirty years, and thought that it was a colleague’s.' },
      { if: 'page_told', say: '@imogen: Ah. Yes. Come in. I have put the kettle on, and I have put out two cups, on purpose.' },
      { if: 'met:imogen', say: '@imogen: Yes?' },
      { say: '@imogen: You are Ten. You have lost weight and you have had soup. Good. I am going to ask you four questions, and then you may ask me as many as you like.\nShe asks them. They’re all about your feet.' }
    ],
    topics: {
      osric: {
        label: 'Osric', nouns: 'osric, osric vance, vance, dead, death, body',
        rules: [
          { if: 'solved:truth', say: '@imogen: He weighed it. It is what he always did. He put himself on one side, and on the other he put her being the sort of person who lets go. He was not wrong about her. He was wrong by one second.' },
          { say: '@imogen: I have been in to see him. He would have felt cold for four seconds. After that he would not have felt anything. I tell you because people lie awake over it, and they are too polite to ask.\n@imogen: His hands were open. I noted that. People who are frightened close them.' }
        ]
      },
      log: {
        label: 'The medical log', nouns: 'medical log, log, missing page, page, cut page, stub, 2361, page numbers',
        rules: [
          { if: 'page_told', say: '@imogen: It is complete now. You may check the numbers. I should like somebody to.' },
          { if: 'clue:stub', do: 'run:stubtold' },
          { lie: 'complete', tell: 'Her thumb is resting on the edge of the open book, just where the stub is. She’s covering it.', say: '@imogen: It is complete. I wrote a line in it every day for three thousand, six hundred and fifty-three days. You are welcome to count them.' }
        ]
      },
      steps: {
        label: 'What she heard', if: 'page_told', nouns: 'footsteps, bare feet, steps, two cups, cups, what she heard, nineteen days, heard',
        rules: [{ do: 'clue:cutpage', say: '@imogen: Bare feet. Light, and quick, and always just gone. It began on the eleventh of February, and it stopped on the morning that Caspian woke. Nineteen days.\n@imogen: I diagnosed myself. It is what one does. I had been by myself for ten years, and I thought: well, here it is. It did not occur to me that I was *well*.' }]
      },
      captain: {
        label: 'Captain Sol', nouns: 'captain, captain sol, sol, ingrid, ingrid sol, captains glass, who shut the lid, gold wax',
        rules: [
          { if: 'solved:truth', say: '@imogen: I took her pulse, in 2351, and it was a hundred and thirty, and I wrote down: *tired*. I should like to have that line back.' },
          { if: 'one_open', say: '@imogen: Nobody closed it. We were each too well brought up to mention it.' },
          { if: 'met:bexley bex_shut', do: 'set:imo_shut clue:nobodyshut', say: '@imogen: Bexley Tan closed the captain’s lid. I was writing up the evening.\nYou say that Bexley says it was Imogen.\nShe’s quiet for some time.\n@imogen: The seal goes on from the outside. It is wax. You cannot do it lying down.' },
          { do: 'set:imo_shut', say: '@imogen: Captain Sol came to my handover, in 2351, and it was the last she came to. She told me so. She did not gild a sun for me. I supposed that I had not looked as though I would last. Afterward Bexley closed the lid for her. I assume so. I was writing up the evening.' }
        ]
      },
      last: {
        label: 'The captain’s last visit', if: 'clue:suns|asked:imogen:captain', nouns: 'last visit, last handover, 2351, bow window, captains last visit, pulse',
        rules: [{ do: 'clue:lastvisit', say: '@imogen: She stood at the bow window for more than an hour. I brought her a cup of tea, and she did not see it. When she turned round she was the color of paper. I took her pulse. She said, “Thank you, Doctor, I’m a little tired,” and that she would not be coming to any more of these.\n@imogen: I looked out of the window myself, after she had gone. I saw stars. I am a doctor. They all look well to me.' }]
      },
      sheet: {
        label: 'The handover sheet', nouns: 'handover sheet, sheet, handovers, rota, four nights, telescope book, last nights',
        rules: [
          { if: 'solved:rota', say: '@imogen: Four nights. Two people awake, and both of them somewhere else. And at two in the morning somebody goes to the telescope, and makes a note in it, and does not sign.\n@imogen: I should like to meet her. I believe that I have already washed up her cup.' },
          { if: 'page_told count:up>=4', say: '@imogen: You have all four of us to ask now, and Mr. Vance’s recordings. I have written down what each of us says. You put it together. I am too close to it.' },
          { if: 'page_told', say: '@imogen: On the night of a handover, two people are awake. If we knew where each pair was, at two o’clock, we should know who was not at the telescope. I need the others up. I do not record hearsay.' },
          { say: '@imogen: It is a piece of housekeeping. I never finished it. There were inconsistencies.\nShe says *inconsistencies* the way somebody else would say *mice*.' }
        ]
      },
      dream: {
        label: 'The dream channel', nouns: 'dream channel, dreams, dream, can they hear, reading to the sleepers, crystal, doctors key, mast',
        rules: [
          { if: 'solved:relay', do: 'clue:sadnot', say: '@imogen: People do hear, asleep. I wrote that they could not, and I underlined it, and I was wrong. They do not remember the words. But I have seen it, with small things, with a birth, with a death in the next tier. They wake up sad, and they are not surprised.\n@imogen: I think that may be the best that medicine can do.' },
          { if: 'solved:rota !held:drkey', do: 'give:drkey', say: '@imogen: He read to them for ten years. I knew. It is not permitted, and I left him the key.\nShe takes a small steel key off a hook behind Mr. Pemberton.\n@imogen: The mast keeps the last thing that was said into it. I have not wanted to be the one to listen. Take it. I will sign for it afterward.' },
          { if: 'held:drkey', say: '@imogen: You have the key. It opens the lid on the cup, at the foot of the mast. Miss Oduya will know about the light.' },
          { say: '@imogen: It was for calming people, in the first years. One speaks into it, slowly, and it goes to every cradle at once. They cannot hear it. That is in the log.\nYou say that it’s underlined.\n@imogen: Yes. I had begun to have doubts.' }
        ]
      },
      winter: {
        label: 'The Bad Winter', if: 'clue:winter', nouns: 'bad winter, winter, hatch nine, 212, two hundred and twelve, 2301',
        say: '@imogen: Two hundred and twelve certificates. I signed them all. It took until the Thursday. My hand was perfectly steady until the last one, and I have never been able to find anything special about the last one.\n@imogen: The cause of death was a sentence. There is no box for that. I wrote *cold*.'
      },
      strip: { label: 'Her paper seal', if: 'clue:seal_imogen', nouns: 'seal, paper seal, strip, pricked stars, her seal', say: 'She holds her own strip up to the lamp, and the stars come through it onto her face.\n@imogen: I told him that he might write one appropriate line. He is a ridiculous man.\nShe asks whether she may keep it. Then she says that of course she may not, it’s evidence, and gives it back.' },
      bexley: { label: 'Bexley Tan', nouns: 'bexley, tan, engineer', rules: [{ if: 'up_bexley', say: '@imogen: She has been up for an hour, and has cut herself twice. It is a great comfort to me.' }, { say: '@imogen: She put a blanket round me, and gave me soup, and then she did not know what to do with her hands. So she mended my chair, with me in it.' }] },
      caspian: { label: 'Caspian Reyes', nouns: 'caspian, reyes, navigator, for caspian', rules: [{ if: 'ch>=4', say: '@imogen: He has been in to be examined. I told him that there is nothing whatever wrong with him, and he put his head down on my desk and stayed there.' }, { if: 'up_caspian', say: '@imogen: He tells me that he is sleeping very well. He has said so three times, so I have put some drops by.' }, { say: '@imogen: Caspian Reyes. I handed over to him. There is a bottle in the cabinet with his name on it. It is peppermint. He only wanted somebody to give him something.' }] },
      lettie: { label: 'Lettie Oduya', nouns: 'lettie, oduya, gardener', rules: [{ if: 'up_lettie', say: '@imogen: She embraced me. I was not ready. I should like it to happen again, with some warning.' }, { say: '@imogen: Caretaker Eight. I have only her records. Her blood pressure is excellent, and she has bitten a dentist.' }] },
      juniper: { label: 'Juniper', nouns: 'juniper, ship, mind, computer', say: '@imogen: I asked it once whether it was well. It said, “I don’t know. What is it like?” I have been trying to give it a proper answer since 2355.' },
      skeleton: { label: 'Mr. Pemberton', nouns: 'skeleton, mr pemberton, pemberton, bones', say: '@imogen: He was the ship’s first dentist. He left himself to the infirmary, on condition that somebody spoke to him. I do. He has never once told me that I looked tired.' },
      owed: {
        label: 'What the sleepers are owed', if: 'gathered', nouns: 'owed, what are they owed, sleepers, choice, decide, what to do',
        rules: [{ do: 'clue:sadnot', say: '@imogen: I should like us to ask what Mr. Vance wanted. He gave it a good deal of thought. He chose the hour. He chose the words, and he chose to have nobody running.\n@imogen: And I can tell you this, as a doctor. A person can survive being told almost anything. I have never known it to depend on the thing.' }]
      }
    },
    shows: {
      flask: { say: '@imogen: Something hot, in small sips, sitting down. He would have made a good nurse.' },
      osricletter: { say: '@imogen: “If you hear bare feet in the night, that’s the ship cooling.” Oh, dear. He heard it as well.' },
      drkey: { say: '@imogen: He signed for it in pencil. Every time. I have decided to be charmed.' },
      maintlog: { say: '@imogen: She had a temperature on the ninth of August, and has not mentioned it to me.' },
      cutpage: { say: '@imogen: Put that back in the book, please. Gently. It has been out a long time.' },
      stub: { do: 'run:stubtold' },
      strip6: { do: 'clue:seal_imogen', say: 'She holds the strip up to the lamp, and the stars come through it onto her face.\n@imogen: He is a ridiculous man.' },
      footprint: { say: '@imogen: How large? High arch? The small toe turned in?\nShe has gone rather white.\n@imogen: I listened to that foot for nineteen days. I should know it anywhere.' },
      blanket: { say: '@imogen: Someone tucked you in. On both sides? Then it was not done to frighten you. I should start from there.' },
      cuff: { say: '@imogen: A sleeve, with a sun on it. I have seen that sleeve. I have had two fingers on the wrist inside it.' },
      watch: { say: '@imogen: Thirteen minutes past three. Yes. I agree with the watch.' },
      card: { say: '@imogen: He has very good handwriting for a man who made such appalling soup.' },
      note: { say: '@imogen: *Say nothing.* One ought never to prescribe that. I have done it myself.' },
      keyed: { say: '@imogen: Forty seconds, held by hand. Then it was not done in a temper. I do not know that I find that better.' },
      cat: { say: '@imogen: You have found him. Do not wake him without gloves.' },
      sums: { say: '@imogen: He found it by arithmetic. I found it by ear. I wish that we had compared notes. I wish that we had met.' },
      winter: { say: '@imogen: I know all of the boats. I folded some of them.' }
    },
    gives: {
      cutpage: { say: '@imogen: Keep it with the others. You are making a better log than I did.' },
      flask: { say: '@imogen: It wants rinsing.' },
      '*': { say: '@imogen: Thank you. No. I should only file it.' }
    },
    shrug: 'I have no opinion on that. It is very restful.',
    unknown: { say: '@imogen: I do not know. I should be glad to be told, if you find out.' },
    bye: { say: '@imogen: Keep your feet dry.' }
  };

  // ------------------------------------------------ Caretaker Seven
  S.npcs.caspian = {
    proper: true, name: 'Caspian Reyes', title: 'Caretaker Seven, the ship’s navigator', art: 'caspian',
    nouns: 'caspian, caspian reyes, reyes, navigator, seven, caretaker seven',
    here: 'in a flight jacket, with his long legs stretched out in front of him',
    desc: 'A lean man of forty-three with a dark ponytail and three days of stubble, in a flight jacket covered in patches. A star chart is inked down the inside of one forearm. He’s smiling, and he’s very good at it.',
    loc: [{ if: '!up_caspian' }, { if: 'gathered', room: 'galley' }, { room: 'bow' }],
    greet: [
      { if: 'ended', say: '@caspian: Come and look. No, really. Come and look at it.' },
      { if: 'gathered', say: '@caspian: You’ve got soup on your sleeve. Is that a good sign? I’ve decided that it is.' },
      { if: 'ch>=5', say: '@caspian: Did she say anything about me? No. Don’t tell me.' },
      { if: 'ch=4 !caspian_true', do: 'run:breaks' },
      { if: 'ch=4', say: '@caspian: I’m still not turning round.' },
      { if: 'met:caspian', say: '@caspian: Back again? Is it my conversation, or the view?' },
      { say: 'He’s turned the only chair so that it faces the corridor.\n@caspian: Ten! Is that what we’re calling you? Do you mind it? I minded Seven terribly. Sit down. There’s nowhere to sit. Isn’t it a wonderful view? I’m told it’s a wonderful view.' }
    ],
    topics: {
      osric: {
        label: 'Osric', nouns: 'osric, osric vance, vance, all present, dead',
        rules: [
          { if: 'solved:truth', say: '@caspian: He found out at supper, and by three in the morning he was doing something about it. I found out in 2363, and I drew faces.' },
          { if: 'asked:caspian:osric', say: '@caspian: Did you see what he wrote in my book, every week for ten years? *All present.* Like a teacher with a register. I read all of them this morning. I’d no idea that you could be fond of a man on the strength of two words.' },
          { say: 'You tell him. For once he doesn’t ask you anything. He looks past you, down the whole length of the spine, toward the Hall and the front row and the three steps.\n@caspian: Who did it?\nYou say that you don’t know yet.\n@caspian: No. No, how would you?\nHe’s smiling again, a second or so later than he should be.' }
        ]
      },
      vesper: {
        label: 'Vesper', nouns: 'vesper, star, our star, sun, red star, where we are going, steady',
        rules: [
          { if: 'solved:chart', say: '@caspian: It coughed. Stars do, the old ones. It’s still there, you can see it, it’s very pretty. It’s only that there’s nothing left round it.\n@caspian: It had been gone for nine years before anybody on this ship could have seen it go. Nobody could have warned anybody. I used to say that to myself as if it helped.' },
          { if: 'caspian_true', say: '@caspian: Put the tracing on the glass. It has to go exactly right, or you’ll tell yourself that you’ve got it wrong. I did, for two nights.' },
          { if: 'clue:red', say: '@caspian: You’ve been reading my book. Isn’t it rude, to read a man’s book?\nYou say that all the other stars have faces.\n@caspian: Do they? Well. I expect I ran out of ink.\nHe has pushed his sleeve down over the chart on his arm.' },
          { lie: 'steady', tell: 'As he says it he hitches the chair round by an inch, so that his back is quite square to the window.', say: '@caspian: Vesper? Steady as a lamp. Would I lie to you? I looked at it every night for ten years. You can put me down as an expert.' }
        ]
      },
      faces: {
        label: 'The faces in the star book', if: 'clue:line', nouns: 'faces, star book, telescope book, drawings, book, unsigned lines, two in the morning',
        rules: [
          { if: 'solved:rota', say: '@caspian: I saw those lines, you know. Two in the morning, no initials. I thought: she’s checking up on me. I thought that it was *kind* of her.' },
          { if: 'clue:red', say: '@caspian: You wouldn’t put your initials on it either, if you didn’t want to be asked about it. The line on the night I handed over, two in the morning? That isn’t mine. I was in the workshop, not looking out of a window.\n@caspian: It’s a yellow star. Small. Off to the left. Why would you look at *that*, with all this to look at?' },
          { say: '@caspian: Everything gets a face. Rigel’s in a temper. Those two aren’t speaking. If you’re going to be alone with somebody for ten years, wouldn’t you want to know what they were like?' }
        ]
      },
      window: { label: 'His chair', nouns: 'chair, back to the window, his chair, view, window, drafts', rules: [{ if: 'solved:relay', say: '@caspian: I told myself that it was the draft. There isn’t a draft. It’s a window at the front of a spaceship.' }, { say: '@caspian: What about it? It’s the draft. Do you feel a draft? I feel a draft.' }] },
      captain: {
        label: 'Captain Sol', nouns: 'captain, captain sol, sol, ingrid, ingrid sol, captains door, letter slot, slot',
        rules: [
          { if: 'solved:truth', say: '@caspian: She’d been carrying it for twelve years when I wrote to her. *Say nothing.* I thought it was an order. I think, now, that it might have been advice.' },
          { if: 'caspian_true', say: '@caspian: I pushed it through that slot there, because I couldn’t think what else you did. I was thirty-odd, and I wrote her a letter, like a child. I never thought that anybody would *answer*.' },
          { if: 'slot_seen', say: '@caspian: Somebody’s oiled the flap? Have they? Isn’t that thoughtful.\nHis eyes go to the door, and away from it, and he starts to tell you a long story about a goose.' },
          { say: '@caspian: Never met her. Isn’t that a shame? Asleep all through my watch. Did she…? No. How could she? What does she look like?' }
        ]
      },
      note: {
        label: 'The captain’s note', if: 'clue:note', nouns: 'note, cream note, say nothing, noted, captains note, answer',
        rules: [{ say: '@caspian: I asked in April. She was supposed to be asleep. Nine days later it’s pinned to the telescope, in ink.\nHe turns his hands over, and looks at the palms.\n@caspian: So I knew that she could get up. I’ve known it all along. I told you I’d never met her, and that’s true, and it’s the sort of true that I’m good at.' }]
      },
      morrow: { label: 'Morrow', nouns: 'morrow, planet, beach, new world, home', rules: [{ if: 'solved:chart', say: '@caspian: I knew it by heart. The two seas. The long beach. There was a cape I was going to have named after me. I’d picked which side of the bed.' }, { say: '@caspian: Two seas, and a beach nine hundred miles long. Fifty years to go. Who’s counting? Shall we talk about something else? Do you play cards?' }] },
      arm: { label: 'The chart on his arm', nouns: 'arm, tattoo, ink, star chart, forearm, chart on his arm', say: '@caspian: That’s us. There’s Earth, at the elbow. There’s Morrow, at the wrist. My mother did it, with a pen and a pin, so that I’d never lose my place. Do you like it? You can’t rub it out. I’ve looked into it.' },
      trombone: {
        label: 'The Bad Winter', if: 'clue:winter|lostcat', nouns: 'bad winter, winter, trombone, 14c, brother, hatch nine, 2301',
        rules: [{ say: '@caspian: Did you see the notice in the spine, about the trombone in 14C? That was my brother. He *wasn’t* getting better.\n@caspian: He heard it in the corridor, and he ran. I was in the bath. I’ve thought about that. If you want to know why I don’t go round telling people things, there’s a paper boat in that schoolroom with a trombone drawn on the side.' }]
      },
      strip: { label: 'His paper seal', if: 'clue:seal_caspian', nouns: 'seal, paper seal, strip, leaf, his seal', say: '@caspian: She put a leaf under it? Lettie did?\nHe looks at the brown lace of it for a while.\n@caspian: She never said a word. She said, “In you get, you great noodle.” Isn’t that just like people?' },
      imogen: { label: 'Imogen Sato', nouns: 'imogen, sato, doctor, dr sato, peppermint', rules: [{ if: 'up_imogen', say: '@caspian: Did she tell you that it was peppermint? She did, didn’t she? I’ve always known. It worked anyway.' }, { say: '@caspian: The doctor! Is she up? Will you wake her? I pricked the stars out on her strip with a pin, and it took me nine hours. Do you suppose that she’s ever noticed?' }] },
      bexley: { label: 'Bexley Tan', nouns: 'bexley, tan, engineer', rules: [{ if: 'up_bexley', say: '@caspian: I went down for a cup of tea, and she handed me a bicycle wheel to hold, and I held it for an hour. I don’t know when I’ve enjoyed anything so much.' }, { say: '@caspian: Have you ever seen her smile? I did once. It was at a hinge.' }] },
      lettie: { label: 'Lettie Oduya', nouns: 'lettie, oduya, gardener', rules: [{ if: 'up_lettie', say: '@caspian: She hit me with a trowel and then she fed me. It’s how you know where you stand.' }, { say: '@caspian: I had her for a whole day, when we handed over. I followed her round like a duckling. She let me hold the string.' }] },
      juniper: { label: 'Juniper', nouns: 'juniper, ship, mind, computer', rules: [{ if: 'caspian_true', say: '@caspian: It asked me, every morning for eight years, whether I’d slept well. And I’d say yes. And it would say, “I count that as a no.” And it never told a soul.' }, { say: '@caspian: It can’t lie, did it tell you? Isn’t that awful? It used to come and stand just there and not ask me things.' }] },
      wick: { label: 'The Wick', if: 'clue:wick', nouns: 'wick, the wick, yellow star, new star, lamp', say: 'He’s got one of the captain’s notebooks open on his knee, and for the first time since you met him he’s facing the window.\n@caspian: It’s good. It’s so *dull*. Look at it, it’s small, it’s yellow, it’s never done anything in its life. It’s the most boring star I’ve ever seen.\nHe wipes his nose on a patch that says I’D RATHER BE NAVIGATING.\n@caspian: It’s got a face, too. Hasn’t it?' },
      owed: {
        label: 'What the sleepers are owed', if: 'gathered', nouns: 'owed, what are they owed, sleepers, choice, decide, what to do, turn the ship',
        say: '@caspian: Do you want to know what it’s like, being told a thing like that, with nothing you can do about it? I’m the only one here who can tell you. It’s eight years long.\n@caspian: Turn the ship. Tonight. Let them have a place to be going *to*. Then write it all down for them, every word, and let them sleep. There’ll be time to be sad in the morning. Isn’t that what mornings are for?'
      }
    },
    shows: {
      card: { say: '@caspian: *Don’t get up.* Isn’t that lovely? I’d have got up at once.' },
      flask: { say: '@caspian: Is there any left? No? Isn’t that always the way?' },
      osricletter: { say: '@caspian: “The third year is the worst.” Is it? I thought that was only me.' },
      mirror: { say: '@caspian: Oh, hello, handsome. Who’s that behind you?\nThere’s nobody behind you. You do look.' },
      strip7: { do: 'clue:seal_caspian', say: '@caspian: “He’s talked enough.” That’s libel, isn’t it? Is it libel if it’s true?\nThen he sees the leaf.' },
      strip6: { say: '@caspian: She kept it whole, all that time? Well, she was asleep. But still.' },
      tracing: { say: '@caspian: Not to me. To the window.' },
      red: { say: '@caspian: I ran out of ink. I ran out of ink for eight years.' },
      cuff: { say: 'He looks at the little gold sun on the sleeve, and he looks at the captain’s door. He doesn’t say anything at all. It’s so unlike him that you nearly thank him.' },
      note: { say: '@caspian: Put it away, would you? I know it by heart. It isn’t long.' },
      page: { say: '@caspian: He read to them off *that*? Oh, I’d have liked him. Do you think he’d have liked me?' },
      rota: { say: '@caspian: She came up here on the last night of my watch, then. I was two floors down, sharpening pencils. We could have had a cup of tea.' },
      wick: { say: '@caspian: Small, yellow, never done anything in its life. I could kiss it.' },
      watch: { say: '@caspian: Is it right twice a day? It’ll be right at thirteen minutes past three. I shouldn’t like to be looking at it then.' }
    },
    gives: {
      note: { say: '@caspian: You keep it. I’ve had it in my wallet for twenty-eight years, and I’m walking better already.' },
      '*': { say: '@caspian: For me? You shouldn’t have. No, really, you should hang on to that.' }
    },
    shrug: 'Is it a test? I haven’t the faintest idea. Isn’t it refreshing, not knowing a thing because you don’t know it?',
    unknown: { say: '@caspian: Couldn’t say. Could you? Shall we make something up?' },
    bye: { say: '@caspian: Going already? Was it something I didn’t say?' }
  };
  // after the broadcast, whatever you ask him first gets the truth
  ['osric', 'vesper', 'faces', 'window', 'captain', 'morrow'].forEach(function (k) { S.npcs.caspian.topics[k].rules.unshift({ if: 'ch=4 !caspian_true', do: 'run:breaks' }); });

  // ------------------------------------------------ Caretaker Eight
  S.npcs.lettie = {
    proper: true, name: 'Lettie Oduya', title: 'Caretaker Eight, the ship’s gardener', art: 'lettie',
    nouns: 'lettie, lettie oduya, oduya, gardener, eight, caretaker eight',
    here: 'with her sleeves rolled up and earth to the elbows',
    desc: 'A broad, dark-skinned woman of fifty-four with gray-flecked curls tied up in a green head wrap, in a gardener’s apron with shears in the pocket and earth under her nails. She talks to the plants and to everybody else in just the same voice.',
    loc: [{ if: '!up_lettie' }, { if: 'gathered', room: 'galley' }, { room: 'garden' }],
    greet: [
      { if: 'ended', say: '@lettie: Mind where you’re putting your feet, petal. That’s breakfast.' },
      { if: 'gathered', say: '@lettie: Come and sit by me. You’ve gone a funny color.' },
      { if: 'ch>=5', say: '@lettie: There’s eleven of them, on that bough. I’ve told nobody but you and the bees.' },
      { if: 'ch=4', say: 'She’s sitting on the wet grass beside the wicker chair, with her back against its legs.\n@lettie: He stops just where I’d have stopped him. I always did interrupt.' },
      { if: 'let_true', say: '@lettie: I’m on to June of ’84. He’s trying to grow a melon. Don’t tell me how it comes out.' },
      { if: 'met:lettie', say: '@lettie: Hello, petal. Hold this.' },
      { say: 'She’s taken off her shoes, and she’s standing in what’s left of the bean rows. She doesn’t turn round.\n@lettie: It’s asleep. That’s all. It’s only asleep.\nThen she wipes her face with her arm, and leaves mud on it, and hands you a bucket.' }
    ],
    topics: {
      osric: {
        label: 'Osric', nouns: 'osric, osric vance, vance, o v, o, him, him in the chair, dead',
        rules: [
          { if: 'solved:truth', say: '@lettie: He’d have got her to put it down, you know, if he’d had one more supper. He could get anybody to put anything down. He got me to put down my trowel once.' },
          { if: 'let_true', say: '@lettie: Nine days, petal. We had nine days, when I handed over. On the third he planted leeks in my rose bed, and on the ninth he asked me not to go back under. I said, don’t be so soft, there’s warmth for one. And I lay there with my eyes shut while he did the strip, and I thought, ask me again.' },
          { if: 'held:letters', do: 'run:letterstold' },
          { lie: 'hardly', tell: 'She has been wiping the same leaf since you said his name. There’s nothing left on it to wipe.', say: '@lettie: Osric Vance? I hardly knew the man, petal. Nine days, and most of that was compost.' }
        ]
      },
      letters: {
        label: 'The letters to L.', if: 'clue:letters', nouns: 'letters, letters to l, l, to l, hundred and twenty letters, bundle, who is l',
        rules: [
          { if: 'let_true', say: '@lettie: One a month. He says what’s come up, and what’s died, and what he said to the bees. He never once says it. He says, “I should have asked you better,” and then it’s the price of string.' },
          { if: 'held:letters', do: 'run:letterstold' },
          { say: '@lettie: What letters?\nYou say that there’s a bundle in the drawer in the watch cabin. A hundred and twenty. To L.\nShe’s stopped moving.\n@lettie: There’ll be a lot of people called L. In four thousand.\n@lettie: You’d better fetch them, though. In case it’s damp in there.' }
        ]
      },
      garden: {
        label: 'The garden', nouns: 'garden, plants, beds, frost, trees, dead garden, beans, tomatoes',
        rules: [
          { if: 'ch>=5', do: 'set:buds', say: '@lettie: Eleven buds. On the side away from the roof. I told you that it was only asleep. I didn’t know, petal. I just couldn’t think of anything else to say.' },
          { if: 'solved:relay', say: '@lettie: It’ll be all right. It’ll be two years before you’d want to sit in it. I’ve got two years, if I’m let.' },
          { say: '@lettie: Everything above the ground’s gone. Below, I don’t know yet. You don’t, with frost. It looks the same dead or asleep, and you’ve got to go on watering it as if you knew.' }
        ]
      },
      seedlings: {
        label: 'The seedlings', if: 'clue:seedlings', nouns: 'seedlings, trays, just in case, tomatoes in trays',
        rules: [{ do: 'clue:seedlings', say: '@lettie: Forty trays. He’d have had to go up and down all evening, with those knees. He’s put them in the order that I’d plant them.\nShe picks one up, and turns it round, and puts it down in the same place.\n@lettie: So he thought somebody might really do it. And he went out there and sat down anyway. You’d carry out the tomatoes, you silly man, and leave *yourself*.' }]
      },
      tree: {
        label: 'The old tree', nouns: 'tree, old tree, apple tree, cuts, cuttings, twigs, wrong angle, who cut the tree',
        rules: [
          { if: 'seen_jar', say: '@lettie: So that’s where they went. She’s cut it like a woman cutting cheese. And it’s rooted for her! It never did that for me. I’m going to have words with that tree.' },
          { if: 'solved:truth', do: 'clue:cuttings', say: '@lettie: It was her, then, with the twigs. Every ten years, down here in the dark with a book in one hand, asking that tree for one thing, and never telling it what for. I’d have shown her where to cut. I’d have *liked* to.' },
          { do: 'clue:cuttings', say: '@lettie: Now that’s another thing. Look up there, on the bow side. Somebody’s been at my tree. One twig, clean off, and by the scars I’d say it’s once every ten years or so. Four of them.\n@lettie: That’s no gardener. You’d never cut there. That’s somebody who’d read about it.' }
        ]
      },
      mirrors: {
        label: 'The sun mirrors', nouns: 'sun mirrors, mirrors, lamp, big lamp, crystal, mast, light, relay',
        rules: [
          { if: 'solved:relay', say: '@lettie: I’ve turned them to the wall. I know it’s not their fault.' },
          { if: 'let_true', do: 'set:mirrors_told note:mirrorlist', say: '@lettie: That mast’s got a bit of crystal in its foot, and it keeps the last thing anybody said into it. You shine the big lamp through it, and it’ll say it again. So it’s in there, petal. Whatever he was in the middle of.\n@lettie: The wind’s had the mirrors all over the place. One’s cracked right through. You’ll want the lamp fed, and the lid off the cup, and something round to put in the empty frame. And you’ll want me not to look at your face while it’s playing.' },
          { say: '@lettie: They’re for the light. One big lamp, and you pass it round from hand to hand like a plate of buns. Don’t touch them yet. I’ve not finished with the frost.' }
        ]
      },
      bees: { label: 'The bees', nouns: 'bees, hive, beehive, bee, wax', rules: [{ if: 'gathered', do: 'clue:hive', say: '@lettie: There’s one come in with me, on my collar. She’s having a look at the butter. I said she could.' }, { do: 'clue:hive', say: '@lettie: He’d stopped up every crack. With his own candles. I’ve let them out. They went round my head three times and then they went and sat on his jacket.\n@lettie: You’ve got to tell bees, when somebody dies. So I told them. They went quiet, and then they went to work.' }] },
      captain: {
        label: 'Captain Sol', nouns: 'captain, captain sol, sol, ingrid, ingrid sol',
        rules: [
          { if: 'solved:truth', say: '@lettie: I’m not ready to be kind to her, petal. I expect I’ll get there. I’ve started by not being unkind, and it’s taking me all day.' },
          { say: '@lettie: She put me to bed. 2304. I asked her what her favorite apple was, and d’you know, she’d never had one off that tree. Two hundred years, and never liked to ask. So I put one in her hand. She looked at it as if it was somebody’s baby.' }
        ]
      },
      winter: { label: 'The Bad Winter', if: 'clue:winter', nouns: 'bad winter, winter, hatch nine, 2301, corridor, children', say: '@lettie: I didn’t hear it, I was in here with my hands dirty. And then the door banged open and there were children. So I shut it, and I sat them under the tree, forty of them, and I said we were waiting for a hedgehog.\n@lettie: I didn’t know if there was air or not. There was a tree. It seemed a better place to find out.' },
      imogen: { label: 'Imogen Sato', nouns: 'imogen, sato, doctor, dr sato', rules: [{ if: 'up_imogen', say: '@lettie: I gave her a cuddle. It was like cuddling a deck chair. She said, “Thank you, that was sufficient.” I’ll do her again on Thursday.' }, { say: '@lettie: The doctor. I bit her dentist.' }] },
      caspian: { label: 'Caspian Reyes', nouns: 'caspian, reyes, navigator, noodle, leaf', rules: [{ if: 'ch>=4', say: '@lettie: He came down here and told me all of it, with his face in my apron. Eight years. I said, you great noodle, why didn’t you *say*? And he said, that’s what the note said.' }, { if: 'up_caspian', say: '@lettie: There’s something the matter with that boy. He’s being charming at the bees.' }, { say: '@lettie: I took over from him. He’d talk your ear off, and never look out of the window. I put a leaf under his strip so that he’d have something of his own.' }] },
      bexley: { label: 'Bexley Tan', nouns: 'bexley, tan, engineer', rules: [{ if: 'up_bexley', say: '@lettie: She came and stood there with her hands hanging down. So I gave her a spade. She’s dug over two beds, and not said a word, and she’s *humming*.' }, { say: '@lettie: The engineer. She mended my watering can through a cradle strip, once. She’d left me a note, in 2341, for whoever has the can. Ten years on, I had the can.' }] },
      juniper: { label: 'Juniper', nouns: 'juniper, ship, mind, computer', say: '@lettie: It stood by me when I came in here. It didn’t say it was sorry, it said, “I have been trying to work out how to tell you, and I have not finished.” I thought that was about right.' },
      stones: { label: 'The fifth stone', if: 'ch>=3', nouns: 'stones, graves, fifth stone, blank stone, bury, burying, four stones', say: '@lettie: He’s got his own stone ready, look. He’s even dressed the edges. We’ll do it when it’s thawed. We’ll do it at eight o’clock.' },
      owed: {
        label: 'What the sleepers are owed', if: 'gathered', nouns: 'owed, what are they owed, sleepers, choice, decide, what to do, finish the story',
        say: '@lettie: He’d got as far as “in the dark.” You can’t leave people there.\n@lettie: Somebody go and sit down by that mast at ten past three and finish it, the way he was going to. Quietly. As a story. Let them have it where they’re warm, and nobody can run. That’s what he was *for*, petal.'
      }
    },
    shows: {
      card: { say: '@lettie: “Soup’s in the flask.” That’s the whole of him, that is. You could put it on the stone.' },
      flask: { say: '@lettie: No salt in it. I can tell from here.' },
      storybook: { say: '@lettie: I used to listen at that door with a wheelbarrow. I’d tell them I was resting.' },
      letters: { do: 'run:letterstold' },
      lastletter: { say: '@lettie: You can read it. I can’t yet. I’ve read the outside.' },
      watch: { say: 'She turns it over. On the back, scratched with a pin, there’s a very small leek.\n@lettie: Oh, you fool.\nShe says it quite cheerfully, and gives it back to you, and goes to see to the bees for a while.' },
      blanket: { say: '@lettie: That was round him, and then it was round you? Then somebody’s been in here, in the night, and been *gentle*. I don’t know what to do with that, petal. I’ll put it with the rest.' },
      strip8: { do: 'clue:seal_lettie', say: '@lettie: Blossom. He put blossom under it.\nShe holds it by the edges. It doesn’t lose a petal.\n@lettie: That tree doesn’t flower till April. He sealed me up in March. He must have opened the lid of the propagator, and stood there with a lamp for a month beforehand, the soft…' },
      osricletter: { say: '@lettie: “Salt goes in after.” It does *not*.' },
      page: { say: '@lettie: Nothing on it. Well, of course there isn’t. He couldn’t write a shopping list without it had a wolf in it.' },
      hive: { say: '@lettie: He told me that he was frightened of them. He’d have been shaking.' },
      sums: { say: '@lettie: “Made soup for two. Ate soup for two.” That’s him all over.' },
      tenth: { say: '@lettie: There was one by mine. I thought it was Caspian, being soft.' },
      jar: { say: '@lettie: Give it here. No, don’t, you keep it, I’ll only cry in it, and it doesn’t like salt.' }
    },
    gives: {
      letters: { do: 'run:letterstold' },
      mirror: { say: '@lettie: Not to me, petal. In the frame.' },
      jar: { say: '@lettie: You keep hold of it. You’ll be the one who’s up.' },
      '*': { say: '@lettie: My hands are all over mud. You hang on to it.' }
    },
    shrug: 'It won’t grow, whatever it is, petal. I’d have to ask the bees.',
    unknown: { say: '@lettie: No idea, petal. Does it want watering?' },
    bye: { say: '@lettie: Shut the door after you. Well. You know.' }
  };

  // ------------------------------------------------ the captain
  S.npcs.ingrid = {
    proper: true, name: 'Captain Ingrid Sol', title: 'the first captain of the Perennial', art: 'ingrid',
    nouns: 'ingrid, ingrid sol, sol, captain, captain sol, captain ingrid sol, small woman, woman in the blue jacket',
    here: 'very upright, in her bare feet',
    desc: 'A small, upright woman of about fifty with short white hair, in a navy captain’s jacket two centuries out of date, a sun in worn gold thread on each cuff. She is barefoot. She looks like somebody who has been standing up straight for so long that she’s forgotten how to stop.',
    loc: [{ if: '!solved:door' }, { if: 'gathered', room: 'galley' }, { room: 'captain' }],
    greet: [
      { if: 'ended', say: '@ingrid: Good morning, Ten.' },
      { if: 'gathered', say: 'She’s sitting where the second bowl was. Nobody told her to. She got up when you came in, and then she didn’t know whether to sit down again.\n@ingrid: It’s your ship. I’ll do whatever you decide, and I’d be obliged to be given the worst of it.' },
      { say: '@ingrid: Please. Ask me.' }
    ],
    topics: {
      supper: {
        label: 'Supper with Osric', nouns: 'supper, osric, osric vance, second bowl, spoon, company, soup, dinner',
        rules: [
          { if: 'solved:truth', say: '@ingrid: He asked me whether I’d like some more. I have been thanked, and saluted, and drawn in crayon. I don’t think that anybody had asked me that since I was a girl.' },
          { do: 'clue:hesaid', say: '@ingrid: He’d been leaving out a second bowl for ten days. I used to stand in the corridor and smell it. On the last night I went in and sat down, and he didn’t turn a hair. He passed me the bread.\n@ingrid: I told him all of it. It took three hours. He was the first person I’d ever told. When I’d finished, he said, “Well now. Thank you for telling me. We’ll have to tell them, of course.”\n@ingrid: I said that it was out of the question. He said, “I’m not asking you, love. I’m telling you what time, so you can come.”' }
        ]
      },
      forty: {
        label: 'The forty seconds', nouns: 'forty seconds, forty, key, roof, siren, garden, last night, night, how, garden roof, camera',
        rules: [
          { if: 'solved:truth', say: '@ingrid: I did let go, you know. I counted to forty and I let go. I was, as near as I can work it out, one second late.' },
          { do: 'clue:forty', say: '@ingrid: The siren gives forty seconds, so that a person can leave. I gave him all forty.\n@ingrid: I didn’t want him hurt. I wanted him out of there, cross, in the corridor, with the garden gone and the mast gone and no way to do it. I’d have taken being hated. I’d allowed for that.\nShe’s looking at the small round clock.\n@ingrid: I was quite sure that he would leave. Anybody would. I watched the clock. I did not watch the camera.\n@ingrid: Juniper flashed that lamp at me the whole time. I’d turned its voice off. I thought that it was saying *please*.' }
        ]
      },
      star: {
        label: 'Vesper', nouns: 'vesper, star, red star, flare, 2351, bow window, morrow, what she saw',
        rules: [{ do: 'clue:flare', say: '@ingrid: The second of March, 2351, at a quarter to nine in the evening. I had gone up to look at it, because I always did. And it got brighter. It was very beautiful. It was about as long as it takes to say so.\n@ingrid: I’d stood by four thousand beds, and I’d said to each of them, “Sleep well. You’ll wake up there.” I’d said it to children. And there wasn’t a there.\n@ingrid: Dr. Sato brought me a cup of tea. I remember thinking that I must not let her see my face.' }]
      },
      why: {
        label: 'Why she told nobody', nouns: 'why, told nobody, secret, bad winter, winter, 212, names, wall, two hundred and twelve, hatch nine',
        rules: [{ do: 'clue:onesentence', say: 'She doesn’t answer at once. She looks at the wall.\n@ingrid: A girl ran down a corridor, and said one true thing. She was eleven. Her name was Arden Frobisher. She is the fourteenth from the left, near the skirting.\n@ingrid: They woke me up to deal with it, and I had known all of them. They’d come and told me how old they were. I made up my mind that nobody on this ship would ever again be told a thing like that until I could say in the same breath what we were going to do about it.\n@ingrid: So I looked for something we could do about it. I thought it might take a year.' }]
      },
      wick: {
        label: 'The other star', if: 'clue:flare|clue:wick|wick_seen', nouns: 'other star, wick, the wick, new star, yellow star, notebooks, somewhere else, lamp',
        rules: [{ do: 'clue:wick', say: '@ingrid: There’s one that will do. A hundred and ten years on, and a little to the left. It’s in the middle of the children’s lamp, and I had been looking straight through it.\n@ingrid: I’ve known since 2380. I should have told them then. But I thought that I’d make one more measurement, to be certain, and then I would tell them.\nYou ask how many she has made since.\n@ingrid: Eleven years’ worth.' }]
      },
      juniper: {
        label: 'What she did to Juniper', nouns: 'juniper, thread, forty one minutes, minutes, cut, orders, beads, memory, three orders, stool',
        rules: [
          { if: 'remembers', say: '@ingrid: It has told me that it’s angry with me. It was extremely polite about it. I said that I should hope so.' },
          { do: 'clue:itasked', say: '@ingrid: I gave it three orders, in 2351. Not to count me. To say of my cradle only what the log says. And not to say that it had been told to. I thought that it was tidy.\n@ingrid: I came down to the garden lock, afterward, and I sat on the floor. And Juniper said to me: “Ten wakes at seven. Ten will ask me. I can’t lie, and I can’t tell. I don’t know what will happen to me.” It asked me for forty-one minutes. It asked very nicely.\n@ingrid: It said, “Please make it true that I don’t know.” So I did that as well.' }
        ]
      },
      blanket: {
        label: 'The blanket', if: 'clue:footprint', nouns: 'blanket, footprint, frost, cabin, tucked in, watching me sleep',
        say: '@ingrid: You’d left it on him. It was a kind thing to do. But he didn’t need it, and you were cold.\n@ingrid: I sat with you for an hour. I’m sorry. I ought to have asked. I had been thinking that if you woke up, it would be over, and I found that I was making a little noise with my chair.'
      },
      dark: { label: 'The lights in the spine', if: 'dark_done', nouns: 'lights, lamps, dark, spine, corridor, footsteps, running', say: '@ingrid: I had come for my switch, off the camera. I heard you on the ladder. I’m afraid that I ran. I haven’t run down that corridor since I was fifty, and I’m still fifty, and I was ashamed of myself before I reached the end.' },
      suns: { label: 'The little suns', if: 'clue:suns', nouns: 'suns, sun, little suns, marks, short ray, tenth sun, with thanks', rules: [{ say: '@ingrid: It means *with thanks*. I gilded the first five, each on their first day, in case I shouldn’t get another chance to say it. After that I wasn’t supposed to be there. But I couldn’t let a person start on ten years and not thank them. So I scratched them, and hoped that nobody would see. I suppose I also hoped that somebody would.\n@ingrid: The short ray’s an accident. I dropped the die, the first day. I’ve got used to it.' }] },
      wax: { label: 'Her cradle', nouns: 'cradle, captains glass, wax, wax sun, seal, empty cradle, sleeping, getting up, nineteen days, how did you get up', say: '@ingrid: I do sleep in it. Nine years at a stretch. Then I get up the slow way, nineteen days before the handover, so that no lights go out. I lock it behind me from the outside, or somebody would see that it was open.\n@ingrid: I’ve always thought that was the flaw in it. Anybody might have asked who’d sealed me in. But you’re all so tactful.' },
      cat: { label: 'The Admiral', if: 'clue:cat|lostcat', nouns: 'cat, admiral, the admiral, gray cat', say: '@ingrid: Ah. Yes. He was asleep in the infirmary hamper, and I couldn’t very well put everybody to bed and leave the cat. I had no authority to. He isn’t on the manifest.\nShe pushes back her sleeve. There’s a small old scar at the base of the thumb.\n@ingrid: He had no idea that I was a captain.' },
      whistle: { label: 'The visitors’ book', nouns: 'visitors book, whistle, birthday, birthdays, book, many happy returns, returns', say: '@ingrid: I read it straight through, in 2301. A hundred and twenty years of people telling me how old they were. I felt that I’d been terribly rude.\n@ingrid: I’ve wondered about yours ever since. Can you?\nYou show her. She laughs. It’s quite a young laugh, and it stops as if somebody had put a hand on its shoulder.' },
      cutting: { label: 'The apple twig', nouns: 'twig, apple twig, jar, jam jar, cutting, tree, roots', rules: [{ do: 'set:seen_jar', say: '@ingrid: I took one every ten years. I never got one to root. I’d read how to do it, but it isn’t the same.\n@ingrid: That one rooted on the first of March. I was going to show him.' }] },
      owed: {
        label: 'What the sleepers are owed', if: 'gathered', nouns: 'owed, what are they owed, sleepers, choice, decide, what to do',
        say: '@ingrid: I’ve had my turn at deciding that. I had forty years, and I used them all.\n@ingrid: I told them, every one of them, that they would wake up there. Whatever you choose, I’d like to be the one who says that I was wrong. I put them to bed. It’s only manners.'
      }
    },
    shows: {
      card: { say: '@ingrid: I was on the other side of the door when he wrote that. He read it out three times, to see how it sounded. I thought it was very good.' },
      flask: { say: '@ingrid: I had two helpings. It wanted salt. I didn’t like to say so. I wish now that I had, because he’d have enjoyed that.' },
      storybook: { say: '@ingrid: “To be continued.” I read that in 2301, and I looked all over the school for Part Two.' },
      wax: { say: '@ingrid: Yes. Thank you for posting it. I had been standing on the other side of that door for a day and a half, trying to think how one begins.' },
      strip10: { say: '@ingrid: I did yours on the ninth of June. You asked me if it would hurt, and I said no, and then you asked me if I’d be there. And I said, “I’m always there.” I’ve thought about that.' },
      drawing: { say: '@ingrid: You’ve made me taller. Everybody did.\nShe finds the short ray with her fingertip.\n@ingrid: You were the only one who ever got that right.' },
      note: { say: '@ingrid: He’d written that he had checked it three nights running. I thought, oh, my dear. I ought to have opened the door. I had my hand on it.' },
      loopswitch: { say: '@ingrid: Miss Tan made me that. I told her that it was so I could walk about without being looked at. That was true. It was the last thing that I said to anybody for a long while that was.' },
      watch: { say: 'She doesn’t touch it.\n@ingrid: Yes. That’s right.' },
      page: { say: 'She turns it over, and turns it back.\n@ingrid: There was nothing on it? I thought that he was reading. I thought, he’ll look up when he gets to the end of the page.' },
      letters: { say: '@ingrid: Then somebody was waiting for him. Thank you. I’d rather have that than not.' },
      lastletter: { say: 'She reads it, standing up.\n@ingrid: “It’s surprising how few people have ever been asked.”\nShe folds it exactly along its creases, and gives it back to you with both hands.' },
      blanket: { say: '@ingrid: It has a red stitch in it. He told me that it was so he’d know which way was up in the dark.' },
      cutpage: { say: '@ingrid: Nineteen days. I washed the cups. I didn’t think about them being *warm*.' },
      footprint: { say: '@ingrid: I gave up shoes in 2361. It’s the shoes that people hear.' },
      cuff: { say: '@ingrid: I sewed those on myself. I’m not a needlewoman.' }
    },
    gives: {
      wax: { say: '@ingrid: You keep it. I won’t be locking anything again.' },
      letters: { say: '@ingrid: Those aren’t for me.' },
      '*': { say: '@ingrid: That’s kind. I don’t think that I ought to be given things.' }
    },
    shrug: 'I don’t know. I’d tell you if I did. I find that I’d tell you anything.',
    unknown: { say: '@ingrid: I don’t know that. I’ve been asleep for a good deal of it.' },
    bye: { say: '@ingrid: I’ll be here. I’m not going anywhere again without being asked.' }
  };

  // who they are, for the People tab
  var ABOUT = {
    juniper: { age: 'two hundred and fourteen', role: 'The ship’s mind. It looks after the air, the doors, the lights and the water, and it can’t tell a lie.' },
    osric: { age: 'fifty-nine', role: 'Caretaker Nine, on watch from 2381 until last night. He read to the sleepers every evening at eight.' },
    bexley: { age: 'forty-six', role: 'Caretaker Five, the ship’s engineer. She built the cameras, and half the things you’ve been hitting.' },
    imogen: { age: 'fifty-one', role: 'Caretaker Six, the ship’s doctor. She wrote a line in the log every day for ten years.' },
    caspian: { age: 'forty-three', role: 'Caretaker Seven, the navigator. He watched the star they’re going to every night, and drew faces.' },
    lettie: { age: 'fifty-four', role: 'Caretaker Eight, the gardener. She handed the garden to Osric ten years ago.' },
    ingrid: { age: 'about fifty', role: 'The first captain. She put every person on the ship to bed, by hand.' }
  };
  Object.keys(ABOUT).forEach(function (id) { S.npcs[id].about = ABOUT[id]; });

  // ================================================================ PICTURES FOR THE PUZZLES
  var DARK = '#3d2a1c', GOLD = '#d9a93a';
  function at_(x, y, s, more) { return '<g transform="translate(' + x + ' ' + y + ')' + (more ? ' ' + more : '') + '">' + s + '</g>'; }
  function n1(v) { return Math.round(v * 10) / 10; }
  // the captain's sun: eight rays, and the one at the top right is short
  function sunPath(k) {
    var d = '';
    for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, far = i === 7 ? 7.6 : 11; d += 'M' + n1(Math.cos(a) * 5.8 * k) + ' ' + n1(Math.sin(a) * 5.8 * k) + 'L' + n1(Math.cos(a) * far * k) + ' ' + n1(Math.sin(a) * far * k); }
    return d;
  }
  function sun(x, y, k, c, w, fill) { return at_(x, y, '<circle r="' + n1(3.6 * k) + '" fill="' + (fill || 'none') + '" stroke="' + c + '" stroke-width="' + w + '"/><path d="' + sunPath(k) + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round"/>'); }
  // the ten marks, each in a box from -13 to 13
  var MARK = {
    key: 'M-12-1a5 5 0 1 0 10 0a5 5 0 1 0-10 0M-2-1H12M7-1V5M11-1V4',
    fish: 'M-12 0Q-3-10 6 0Q-3 10-12 0ZM6 0L12-6V6ZM-7-1.6V-1.2',
    ladder: 'M-5-12V12M5-12V12M-5-8H5M-5-3H5M-5 2H5M-5 7H5',
    hand: 'M-6 12V3L-11-3Q-9-6-6-3L-5-2V-9Q-3-11-2-9V-3V-11Q0-13 2-11V-3V-9Q4-11 5-9V-2V-6Q8-8 8-5V5Q8 9 5 12Z',
    wrench: 'M-11 9L1-3Q-2-10 5-12L4-7L8-4L12-6Q12 1 5 2L-7 13Q-12 14-11 9Z',
    eye: 'M-13 0Q0-13 13 0Q0 13-13 0ZM-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
    compass: 'M-11 0a11 11 0 1 0 22 0a11 11 0 1 0-22 0M0-8L3 0L0 8L-3 0ZM-3 0H3',
    leaf: 'M-10 11Q-13-9 11-11Q12 12-10 11ZM-10 11L5-5M-3 4V-3M1 0H7',
    book: 'M0-6Q-6-10-12-8V7Q-6 5 0 9Q6 5 12 7V-8Q6-10 0-6ZM0-6V9',
    door: 'M-8 12V-12H7V12M-8-12L2-8V13L-8 12M-1 2V4'
  };
  var MARKS10 = ['key', 'fish', 'ladder', 'hand', 'wrench', 'eye', 'compass', 'leaf', 'book', 'door'];
  function markAt(k, x, y, s, c, w) { return at_(x, y, '<path d="' + MARK[k] + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" transform="scale(' + s + ')"/>'); }

  // ---- the long wooden wall in the galley, by daylight and by a lamp laid flat against it
  var WALL_AT = MARKS10.map(function (_, i) { return [40 + i % 5 * 68, i < 5 ? 78 : 164]; });
  function planks(a, b, line) {
    var s = '<rect width="360" height="240" fill="' + a + '"/>', i;
    for (i = 0; i < 6; i++) s += '<rect y="' + i * 40 + '" width="360" height="40" fill="' + (i % 2 ? a : b) + '"/><path d="M0 ' + i * 40 + 'H360" stroke="' + line + '" stroke-width="1.6"/>';
    [[90, 0], [250, 40], [130, 80], [300, 120], [60, 160], [210, 200]].forEach(function (p) { s += '<path d="M' + p[0] + ' ' + p[1] + 'v40" stroke="' + line + '" stroke-width="1.6"/>'; });
    return s;
  }
  function grain(c) { return '<path d="M8 14q60 8 120 0t120 2t100-4M20 60q70-7 150 0t170-2M4 98q80 9 160 0t190 4M16 140q90-8 170 2t170-4M10 182q70 7 150 0t190 2M22 222q80-8 160 0t170 0" fill="none" stroke="' + c + '" stroke-width="1"/>'; }
  function carved(x, y, k, dark, lit) { return markAt(k, x + 1, y + 1.4, 1.25, lit, 2.6) + markAt(k, x, y, 1.25, dark, 2.6); }
  function wallMarks(dark, lit) { return MARKS10.map(function (k, i) { return carved(WALL_AT[i][0], WALL_AT[i][1], k, dark, lit); }).join(''); }
  function gilded() { return [0, 1, 2, 3, 4].map(function (i) { return sun(WALL_AT[i][0] + 27, WALL_AT[i][1] - 24, 0.95, '#7a5312', 2.6) + sun(WALL_AT[i][0] + 27, WALL_AT[i][1] - 24, 0.95, '#f2c552', 1.6, '#f2c552'); }).join(''); }
  function scratch(d, c) { return '<path d="' + d + '" transform="translate(.8 1)" fill="none" stroke="#fff0c4" stroke-width="1.4" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="' + (c || '#6b431f') + '" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function scratchSun(i) { var x = WALL_AT[i][0] + 27, y = WALL_AT[i][1] - 24; return sun(x + 0.8, y + 1, 0.95, '#fff0c4', 1.4) + sun(x, y, 0.95, '#6b431f', 1.4); }
  function scrawl(x, y, t, size, r) { return '<text transform="translate(' + x + ' ' + y + ') rotate(' + (r || 0) + ')" font-family="Georgia, serif" font-style="italic" font-size="' + size + '" fill="#6b431f">' + t + '</text>'; }
  var WALL_BASE = planks('#b4844f', '#bb8c57', '#8a5f34') + grain('#a4733f') + wallMarks(DARK, '#d8ab74') + gilded() + '<rect y="214" width="360" height="9" fill="#8a5f34"/><rect y="214" width="360" height="2.4" fill="#d8ab74"/>';
  var WALL_LOW = planks('#d59a55', '#dca463', '#a56c33') + grain('#c08243') +
    // two centuries of other people's scratches
    scratch('M10 34V52M8 34h4M8 40h4M8 46h4M8 52h4') + scrawl(16, 44, 'Arden, 7', 8) +
    scratch('M300 14l16 16M316 14l-16 16M196 12v18M204 12v18M188 18h24M188 24h24M190 15l3-2M206 27a2 2 0 1 0 .1 0') +
    scrawl(62, 28, 'soup AGAIN', 10, -3) + scrawl(238, 122, 'R. + D., 2219', 8, 2) +
    scratch('M22 208q6-10 12 0q8 0 7-8M24 202l-2-5l5 3M32 202l4-5l0 6M27 206v.5M31 206v.5') +
    scratch('M100 118l8-8l8 8v10h-16zM106 128v-6h4v6') +
    wallMarks('#4a2c12', '#ffe3ad') + gilded() + [5, 6, 7, 8].map(scratchSun).join('') +
    '<rect y="214" width="360" height="9" fill="#a56c33"/><rect y="214" width="360" height="2.4" fill="#ffe3ad"/><path d="M296 211q10-5 22 0M306 206q6 2 10-1" stroke="#ffe9c2" stroke-width="2" fill="none"/>';

  // ---- last night's film: the spine, from over the garden lock. The loop starts at the fourth picture.
  function filmFrame(i) {
    var t = i < 3 ? i : i - 10, a = -96 + t * 15, s = '', k, r, x = 104, y = 132;
    s += '<rect width="340" height="210" fill="#8f948b"/><rect y="150" width="340" height="60" fill="#60655d"/><path d="M0 150H340" stroke="#454a43" stroke-width="2"/>';
    s += '<path d="M0 160L340 160M0 176H340M0 196H340M40 150L10 210M120 150L104 210M210 150L222 210M300 150L336 210" stroke="#535850" stroke-width="1.2"/>';
    s += '<rect y="18" width="340" height="5" fill="#73786f"/><rect y="138" width="340" height="12" fill="#767b72"/>';
    // a painted front door with its bell, and the galley's
    s += '<rect x="14" y="52" width="46" height="98" fill="#5b625c"/><rect x="18" y="56" width="38" height="94" fill="#a7aca2"/><rect x="24" y="64" width="26" height="30" fill="#979c92"/><rect x="24" y="102" width="26" height="36" fill="#979c92"/><circle cx="50" cy="106" r="2.4" fill="#e6e8dc"/><circle cx="68" cy="98" r="3" fill="#d6d9cb"/><text x="37" y="50" font-size="8" text-anchor="middle" fill="#e6e8dc" font-family="Georgia, serif">9B</text>';
    s += '<rect x="196" y="48" width="54" height="102" fill="#4d534d"/><rect x="200" y="52" width="46" height="98" fill="#7d837a"/><path d="M223 52V150" stroke="#4d534d" stroke-width="1.6"/><text x="223" y="45" font-size="8" text-anchor="middle" fill="#e6e8dc" font-family="Georgia, serif">GALLEY</text>';
    // the bicycle, with its front wheel off the ground
    s += '<ellipse cx="136" cy="176" rx="74" ry="6" fill="#4a4f48"/>';
    s += '<g fill="none" stroke="#23262a" stroke-linecap="round" stroke-linejoin="round"><circle cx="176" cy="138" r="34" stroke-width="4"/><circle cx="' + x + '" cy="' + y + '" r="34" stroke-width="4"/><path d="M176 138L146 138L118 98M146 138L160 100L118 98M160 100L176 138M104 132L116 88M160 100L163 92M154 91H172" stroke-width="3.4"/><path d="M116 88q-12-6-18 2" stroke-width="3"/><circle cx="146" cy="138" r="6" stroke-width="2.6"/></g>';
    s += '<path d="M84 76h22l-3 16H88z" fill="#b9bdb0" stroke="#23262a" stroke-width="1.6"/><path d="M88 81h15M89 86h13M93 77l1 14M99 77l-1 14" stroke="#23262a" stroke-width=".9"/>';
    for (k = 0; k < 8; k++) { r = k * Math.PI / 4; s += '<path d="M176 138L' + n1(176 + Math.cos(r) * 33) + ' ' + n1(138 + Math.sin(r) * 33) + '" stroke="#4b504b" stroke-width=".9"/>'; r += a * Math.PI / 180; s += '<path d="M' + x + ' ' + y + 'L' + n1(x + Math.cos(r) * 33) + ' ' + n1(y + Math.sin(r) * 33) + '" stroke="#3a3f3b" stroke-width="1"/>'; }
    r = a * Math.PI / 180;
    s += '<circle cx="' + n1(x + Math.cos(r) * 28) + '" cy="' + n1(y + Math.sin(r) * 28) + '" r="4" fill="#fdfcef" stroke="#23262a" stroke-width="1.2"/>';
    // the corner mirror, bulging, with the whole corridor in it, very small
    s += '<path d="M288 30v12" stroke="#3a3f3b" stroke-width="4"/><circle cx="288" cy="70" r="33" fill="#3a3f3b"/><circle cx="288" cy="70" r="29" fill="#b9beb2"/><path d="M262 60q26-12 52 0M262 82q26 12 52 0M276 44q-8 26 0 52M300 44q8 26 0 52" fill="none" stroke="#8b9086" stroke-width="1.4"/><rect x="281" y="58" width="14" height="20" rx="2" fill="#767b72"/>';
    if (i === 2) s += '<path d="M275 98q-3-16 6-26l12 7q-7 8-6 20z" fill="#262a33"/><path d="M280 73l13 7" stroke="#fdfcef" stroke-width="1.6"/><path d="M282 71q2-9 8-10q3 0 2 4l3 2q3 3-1 8l-2 3z" fill="#eee9d9"/>' + sun(284, 82, 0.42, '#fdfcef', 1.1, '#fdfcef');
    s += '<path d="M272 52q8-7 18-7" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.4" stroke-linecap="round"/>';
    // the film itself: a scratch or two, never in the same place, and dark corners
    s += '<path d="M' + (31 + i * 67 % 290) + ' 0V210" stroke="#fff" stroke-opacity=".13" stroke-width="1"/><path d="M' + (300 - i * 41 % 270) + ' 40v70" stroke="#000" stroke-opacity=".12" stroke-width="1"/><rect width="340" height="210" fill="none" stroke="#1c1f1c" stroke-opacity=".35" stroke-width="16"/>';
    return s;
  }
  var FILM_FRAMES = [], FILM_LABELS = [];
  for (var fi = 0; fi < 12; fi++) { FILM_FRAMES.push(filmFrame(fi)); FILM_LABELS.push('03:' + (fi < 5 ? '0' : '') + fi * 2); }

  // ---- the stars over the bow, and the navigator's tracing of them from two hundred years ago
  var SKY = [[34, 44, 1.6], [70, 206, 2.2], [98, 168, 1.4], [142, 226, 1.8], [196, 34, 2.6], [232, 66, 1.5], [268, 40, 2], [306, 74, 1.6], [288, 128, 2.6], [318, 172, 1.7], [262, 196, 2.3], [218, 224, 1.6], [170, 178, 1.9], [44, 132, 2.5], [22, 178, 1.5], [228, 116, 1.7], [296, 226, 2.1], [146, 96, 1.3]];
  var LAMP9 = [[84, 28], [70, 42], [100, 43], [62, 57], [108, 57], [67, 86], [104, 87], [58, 98], [110, 99]], WICK = [85, 68], HOME = [190, 132];
  function dot(x, y, r, c, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"' + (more ? ' ' + more : '') + '/>'; }
  var CHART_BASE = '<rect width="340" height="260" fill="#0f1830"/><path d="M0 200Q120 120 340 70V130Q160 160 0 250Z" fill="#1a2746"/>' +
    SKY.map(function (p) { return dot(p[0], p[1], p[2], '#e9efff'); }).join('') + LAMP9.map(function (p) { return dot(p[0], p[1], 1.9, '#e9efff'); }).join('') + dot(WICK[0], WICK[1], 2.1, '#ffe08a') +
    [[12, 90], [120, 140], [160, 60], [250, 90], [330, 30], [206, 190], [110, 240], [250, 150], [36, 236], [330, 240], [150, 20], [20, 16]].map(function (p) { return dot(p[0], p[1], 0.9, '#9fb0d8'); }).join('') +
    dot(HOME[0], HOME[1], 3.6, '#c8452f') + '<circle cx="' + HOME[0] + '" cy="' + HOME[1] + '" r="10" fill="none" stroke="#d9705a" stroke-width="1.1" stroke-opacity=".85"/>' +
    '<path d="M0 0H340V260H0Z" fill="none" stroke="#6d7f86" stroke-width="10"/><path d="M5 5H335V255H5Z" fill="none" stroke="#3b4a50" stroke-width="2"/>';
  var CHART_TOP = SKY.map(function (p) { return dot(p[0], p[1], p[2] + 1.6, '#fff', 'stroke="#24324f" stroke-width="1.3"'); }).join('') + LAMP9.map(function (p) { return dot(p[0], p[1], 3.2, '#fff', 'stroke="#24324f" stroke-width="1.2"'); }).join('') +
    dot(HOME[0], HOME[1], 5.4, '#f0b93a', 'stroke="#7a5312" stroke-width="1.4"') + '<text x="' + (HOME[0] + 10) + '" y="' + (HOME[1] + 4) + '" font-size="11" font-weight="700" letter-spacing="1" fill="#7a5312" stroke="none" font-family="Georgia, serif">HOME</text>' +
    '<text x="306" y="238" text-anchor="end" font-size="9" fill="#4b3a1c" font-style="italic" font-family="Georgia, serif">the stars over the bow, 2177</text>';
  var CHART_SHOW = '<circle cx="' + HOME[0] + '" cy="' + HOME[1] + '" r="22" fill="none" stroke="#ff8a6b" stroke-width="2.4"/>';

  // ---- the captain's door: gray paint, rivets, and ten glass studs
  var DOOR_BACK = '<rect width="340" height="260" fill="#6f7b80"/><rect x="12" y="10" width="316" height="240" rx="10" fill="#7e8a8f" stroke="#59656a" stroke-width="3"/><rect x="26" y="24" width="288" height="212" rx="6" fill="#75818680" stroke="#667277" stroke-width="2"/>' +
    [[20, 18], [320, 18], [20, 242], [320, 242], [20, 130], [320, 130], [170, 16], [170, 244]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="#929da1" stroke="#59656a" stroke-width="1"/>'; }).join('') +
    '<path d="M40 60q8 40 0 90M300 90q-9 50 2 100M70 34q60 5 110 0" fill="none" stroke="#8d989c" stroke-width="2"/><rect x="26" y="24" width="288" height="212" rx="6" fill="#16202c" fill-opacity=".55"/>';
  var DOOR_SHOW = '<path d="M161 23L205 51L241 84L227 196L240 228H103L125 192L109 87L127 52Z" fill="#ffcf6e" fill-opacity=".3"/><circle cx="174" cy="134" r="34" fill="#ffd98a" fill-opacity=".45"/><circle cx="174" cy="134" r="15" fill="#fff3cf" fill-opacity=".8"/>';

  // ---- small things to put on a pan, or in the way of a beam
  var GAUGE_ART = '<svg viewBox="0 0 48 48" width="42" height="42"><circle cx="24" cy="24" r="21" fill="#c79a3f" stroke="#5e431a" stroke-width="2"/><circle cx="24" cy="24" r="16.5" fill="#fff3c8" stroke="#5e431a" stroke-width="1.2"/><path d="M12 30A14 14 0 1 1 36 30" fill="none" stroke="#5e431a" stroke-width="1.4"/><path d="M24 26L33 18" stroke="#b2452f" stroke-width="2.4" stroke-linecap="round"/><text x="24" y="38" text-anchor="middle" font-size="9" font-weight="700" fill="#5e431a">51</text></svg>';
  var CASE_BACK = '<rect width="340" height="200" fill="#83949a"/><rect x="6" y="6" width="328" height="188" rx="8" fill="#93a4a9" stroke="#5f7076" stroke-width="3"/><path d="M6 40q14-8 10-34M334 150q-20 6-24 44M40 194q8-14 34-18M270 6q10 14 40 12" fill="none" stroke="#e6f1f3" stroke-width="5" stroke-linecap="round"/>' +
    [[16, 16], [324, 16], [16, 184], [324, 184]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.4" fill="#b7c5c9" stroke="#5f7076" stroke-width="1"/>'; }).join('') +
    '<text x="24" y="38" font-size="11" font-weight="700" letter-spacing="1.4" fill="#46565b">ROOF, HAND GEAR</text>';
  var TREE_ART = '<circle cx="0" cy="-3" r="17" fill="#77906b"/><circle cx="-7" cy="-7" r="7" fill="#8aa37b"/><circle cx="7" cy="3" r="6" fill="#67805c"/><path d="M0 18V-2M0 6l-6-6M0 3l6-6" stroke="#5b4030" stroke-width="3" stroke-linecap="round"/>';
  var HIVE_ART = '<rect x="-14" y="-8" width="28" height="22" rx="2" fill="#f3ead2" stroke="#8a7748" stroke-width="1.6"/><path d="M-17-8H17L12-15H-12z" fill="#d9c790" stroke="#8a7748" stroke-width="1.6"/><path d="M-14 3H14" stroke="#8a7748" stroke-width="1.2"/><rect x="-5" y="9" width="10" height="3" fill="#4a3a1c"/>';
  var CUP_ART = '<path d="M0-18V-6" stroke="#8b979c" stroke-width="3"/><path d="M-12-4H12L8 12H-8z" fill="#c7d2d6" stroke="#5c6a70" stroke-width="1.8"/><path d="M0-4L5 3L0 10L-5 3Z" fill="#a9f0df" stroke="#2f8a78" stroke-width="1.4"/>';
  function badge(k, c) { return '<svg viewBox="-16 -16 32 32" width="26" height="26"><circle r="15" fill="' + c + '"/>' + markAt(k, 0, 0, 0.78, '#fff', 2.6) + '</svg>'; }

  // ================================================================ PUZZLES
  var CHIMES = [['c', 'C', 'C4'], ['d', 'D', 'D4'], ['e', 'E', 'E4'], ['f', 'F', 'F4'], ['g', 'G', 'G4'], ['a', 'A', 'A4'], ['b', 'B', 'B4'], ['c2', 'C', 'C5']].map(function (p) { return { id: p[0], label: p[1], note: p[2] }; });
  var OSRIC_TUNE = ['e', 'g', 'a', 'g', 'e', 'd', 'e', 'c'];
  // the watch rota: who could have been where at two in the morning, on four handover nights
  var ROTA_UP = { y51: ['bexley', 'imogen'], y61: ['imogen', 'caspian'], y71: ['caspian', 'lettie'], y81: ['lettie', 'osric'] };
  function allOf(list) { return ['none', list.map(function (r) { return ['none', [r]]; })]; }
  var ROTA_GIVEN = {}, ROTA_ASLEEP = [];
  Object.keys(ROTA_UP).forEach(function (t) {
    ['bexley', 'imogen', 'caspian', 'lettie', 'osric'].forEach(function (w) { if (ROTA_UP[t].indexOf(w) < 0) ROTA_GIVEN[w + '@' + t] = 'asleep'; else ROTA_ASLEEP.push(['at', w, t, 'asleep']); });
  });
  var OPENING = 'Good evening. This is Osric at Eight. It isn’t eight…';

  S.puzzles = {
    // ------------------------------------------------ chapter 0
    tune: {
      title: 'The speaker on the wall',
      spec: {
        kind: 'wave', title: 'The speaker on the wall', near: 0.08, doneText: 'There’s a voice',
        prompt: 'Somebody is talking behind the hiss. The broad gold line is their voice; the thin green one is the speaker, badly out of tune. Turn the three knobs until the green line lies along the gold.',
        startText: 'Try the pitch first: count the humps.',
        parts: [{ f: 3, a: 0.6, p: 0.3 }, { f: 8, a: 0.18, p: 0.1 }],
        knobs: [{ part: 0, key: 'f', label: 'Pitch', min: 1, max: 6, step: 1, from: 5 }, { part: 0, key: 'a', label: 'Strength', min: 0.1, max: 0.9, step: 0.05, from: 0.25 }, { part: 0, key: 'p', label: 'Timing', min: 0, max: 1, step: 0.05, from: 0.8 }]
      },
      hints: ['Count the big humps in the gold line, and give the green one the same number. That’s the pitch.', 'Three humps: turn the pitch to 3. Then turn up the strength until the green line is as tall as the gold.', 'Pitch 3, strength about two thirds of the way up, and then slide the timing slowly to the left, to about a third.'],
      solve: {
        do: 'clue:person:juniper sfx:console',
        say: 'The hiss folds up like a curtain, and there’s a voice behind it: light, exact, and so relieved that it trips over itself.\n@juniper: There you are. Good morning.\n@juniper: I was told to say that first, and I think it was good advice.\nBeside the empty chair there’s now a figure, made of pale green light. It has short hair and bare feet, and a sprig of something green behind one ear. It looks at the chair, and then at you.\n@juniper: I’m Juniper. I look after the air, the doors, the lights and the water. You look after me, as of seven o’clock. I know you know that. I’m saying it because I’m nervous.\n@juniper: I don’t know where Osric is. I’d like you to notice that I said *I don’t know*. Later I may say something that sounds the same, and isn’t.\n@juniper: And there’s something over the door that I can’t explain. That gauge has been dark for forty years. It came on in the night, and I have no record of lighting it. It says fifty-one. I count one person awake.\n@juniper: I would like somebody else to do the sum. He’s left you the scales.'
      }
    },
    air: {
      title: 'The sum of the air',
      spec: {
        kind: 'scales', title: 'The sum of the air', doneText: 'Level',
        prompt: 'In the left pan is what the gauge says the ship breathed in the last hour: fifty-one. The box holds a weight for everything that breathes. 23 is one person, awake. 8 is the garden, by night. 5 is all four thousand sleepers together. Find out who’s breathing.',
        load: 51, weights: [23, 23, 23, 8, 5], unit: '', names: ['a person', 'a person', 'a person', 'the garden', 'the sleepers'], loadName: 'the gauge', loadThe: 'the gauge', loadArt: GAUGE_ART, startText: 'Put weights in the empty pan until the beam rides level.'
      },
      hints: ['You’re breathing, so start with yourself: one 23. The sleepers are breathing too: that’s the 5. How much is still missing?', 'Twenty-three and five make twenty-eight. The garden makes it thirty-six. That’s still a long way short of fifty-one.', 'Put in 23, and another 23, and 5. Leave out the garden. It comes to fifty-one exactly.'],
      solve: {
        do: 'clue:two sfx:reveal',
        say: 'The beam comes level, and stays there. Twenty-three, and twenty-three, and five.\nTwo people. You look at the weight that’s still in the box, the one marked GARDEN.\n@juniper: You haven’t used the garden.\nYou say that it doesn’t balance with the garden.\n@juniper: Then the garden isn’t breathing.\nNeither of you says anything for a moment.\n@juniper: He’s usually in the garden. Two people breathing is good, though. Two is you and Osric. I’d like it to be you and Osric.\nThe door to the Hall slides open. You find that your legs have made up their minds.'
      }
    },
    // ------------------------------------------------ chapter 1
    roof: {
      title: 'The roof by hand',
      spec: {
        kind: 'gears', title: 'The roof by hand', doneText: 'Shutting',
        prompt: 'The crank is on the left. The big wheel, top right, shuts the roof, but only if it turns the way its arrow points. Hang the four loose wheels on the pegs so that the one drives the other.',
        startText: 'Put a wheel on a peg. Two wheels bite when their rims just touch.', svg: CASE_BACK,
        w: 340, h: 200, pegs: [[48, 131], [63, 87], [110, 56], [168, 70], [196, 31], [97, 121], [152, 131], [206, 115], [233, 62]],
        drive: { peg: 0, r: 20, dir: 1 }, out: { peg: 8, r: 30, dir: -1 }, tray: [26, 30, 30, 18], marks: { drive: 'CRANK', out: 'ROOF' }
      },
      hints: ['Each wheel turns the next one the other way. The roof wheel has to turn against the crank, so there must be an even number of wheels in between.', 'The straight road along the bottom only wants three wheels, and turns the roof the wrong way. Go over the top with all four.', 'Over the top, from the crank: the second smallest, then a big one, then the other big one, then the smallest, which touches the roof wheel.'],
      solve: {
        do: 'sfx:gate',
        say: 'You lean on the crank. It goes round, stiffly, and somewhere over your head something enormous gives a groan, and you go on turning.\nThrough the round window you see the stars go out, a slice at a time. Eight steel petals come up out of the dark and close over the tree, like a hand over a candle. The last one shuts with a thump that you feel in your teeth.\nThen there’s hissing. The brass pointer by the door leaves NO, thinks about it, and climbs.\n@juniper: That’s it. That’s air. I’m putting it in as gently as I can. I don’t want to break any leaves.\nThe inner door lets go of its frost, and clicks.{fx:airlock} You can go in to him now.'
      }
    },
    night: {
      title: 'The last night', theory: 1,
      spec: {
        kind: 'deduce', title: 'The last night', doneText: 'So that’s how it was',
        prompt: 'Say what happened to Osric Vance last night, as far as you know it. Tap a gap, and then a word.',
        lines: ['The garden’s roof opened at {when}.', 'The siren gave Osric {warn} before it did, and the way out {door}.', 'He {did}.', 'And earlier that evening he’d had supper with {who}.'],
        blanks: { when: { t: 'when', a: 't313' }, warn: { t: 'what', a: 'w40' }, door: { t: 'how', a: 'push' }, did: { t: 'did', a: 'stayed' }, who: { t: 'who', a: 'guest' } },
        words: [
          { id: 't313', t: 'when', text: 'thirteen minutes past three' }, { id: 't8', t: 'when', text: 'eight in the evening' }, { id: 't351', t: 'when', text: 'nine minutes to four' },
          { id: 'w40', t: 'what', text: 'forty seconds’ warning' }, { id: 'w0', t: 'what', text: 'no warning at all' }, { id: 'w3', t: 'what', text: 'three hours’ warning' },
          { id: 'push', t: 'how', text: 'opened at a push' }, { id: 'locked', t: 'how', text: 'was locked from outside' }, { id: 'far', t: 'how', text: 'was too far to reach' },
          { id: 'stayed', t: 'did', text: 'stayed at the mast' }, { id: 'ran', t: 'did', text: 'ran for the door' }, { id: 'suit', t: 'did', text: 'reached for a cold suit' },
          { id: 'guest', t: 'who', text: 'somebody who didn’t say a word' }, { id: 'nobody', t: 'who', text: 'nobody' }, { id: 'jun', t: 'who', text: 'Juniper' }
        ]
      },
      hints: ['Osric’s watch, the siren, the garden door, and the supper things. Each of them fills one gap.', 'The watch stopped at 3:13. The siren rings for forty seconds. The door is eleven steps away, and opens at a push.', 'Thirteen minutes past three; forty seconds’ warning; opened at a push; stayed at the mast; somebody who didn’t say a word.'],
      solve: {
        do: 'ch:2 sfx:hush',
        say: 'You say it out loud, to hear whether it stands up, and it does.\nEleven steps. Forty seconds. A door that opens if you lean on it. He never so much as put down his piece of paper.\n@juniper: Then he wasn’t shut in.\nNo.\n@juniper: And somebody knew where he’d be. They had eaten his soup.'
      }
    },
    // ------------------------------------------------ chapter 2
    wall: {
      title: 'The wall by a low light',
      spec: {
        kind: 'lens', title: 'The wall by a low light', look: 'lamp', r: 46, w: 360, h: 240, doneText: 'Four more',
        prompt: 'Juniper holds the lamp flat against the wood, and every scratch stands up. The first five marks have a gilded sun each. Go along the others. Find four things that nobody was meant to see.',
        startText: 'Move the lamp along the wall.', markText: 'Mark this scratch', missText: 'Only somebody’s knife, on a slow evening.',
        svg: WALL_BASE, under: WALL_LOW, at: [40, 78], need: 4,
        finds: [['eye', 'Beside the eye, Six.', 'A small scratched sun. Imogen Sato, 2351.'], ['compass', 'Beside the compass, Seven.', 'Another. Caspian Reyes, 2361.'], ['leaf', 'Beside the leaf, Eight.', 'Another. Lettie Oduya, 2371.'], ['book', 'Beside the open book, Nine.', 'Another, and it’s cleaner than the rest. Osric Vance, 2381.']].map(function (f, i) { return { id: f[0], x: WALL_AT[5 + i][0] + 27, y: WALL_AT[5 + i][1] - 24, r: 16, label: f[1], say: f[2] }; })
      },
      hints: ['Every one of the first five marks has a sun at its top right corner. Look in the same place beside the others.', 'Go along the lower row: the eye, the compass, the leaf and the open book. Hold the light just above each of them, to the right.', 'Put the lamp a little above and to the right of the eye, and press *Mark this scratch*. Then the same for the compass, the leaf and the book.'],
      solve: {
        do: 'clue:suns sfx:reveal',
        say: 'Four of them, each no bigger than a thumbnail. Eight rays, and the one at the top right is short.\n@juniper: The captain gilded five. She came to five handovers and thanked people. In 2351 she said she wouldn’t be coming again.\nSo who has been thanking people since?\n@juniper: I can’t say.\nIt looks startled.\n@juniper: You hadn’t even asked me. You only thought it, with your eyebrows.'
      }
    },
    film: {
      title: 'Last night’s film',
      spec: {
        kind: 'film', title: 'Last night’s film', w: 340, h: 210, fps: 4, frames: FILM_FRAMES, labels: FILM_LABELS, doneText: 'Somebody was there',
        prompt: 'The spine, one picture every two minutes, from three o’clock. Nothing happens in it, and that’s what is wrong. Find two things: something that’s in one picture and shouldn’t be; and the first picture that can’t be true.',
        startText: 'Run it. Then step through it one picture at a time.', markText: 'This is the first wrong one', missText: 'Not that. Watch one thing at a time.',
        spots: [
          { from: 2, to: 2, x: 286, y: 82, r: 26, label: '03:04, in the corner mirror.', say: 'A sleeve, reaching up under the camera, with a little sun on the cuff.' },
          { from: 3, to: 3, label: '03:06.', say: 'The bicycle’s wheel has gone backward. It’s showing twenty minutes earlier.' }
        ]
      },
      hints: ['Two things on that wall can tell you something: the round mirror, and the bicycle. Its front wheel never quite stops turning.', 'Step through the first four pictures, and keep your eye on the white valve on the front wheel. It moves on a little each time, until it doesn’t. And look into the corner mirror as you go.', 'At 03:04, tap the corner mirror: there’s a sleeve in it. Then go on to 03:06, where the valve jumps back, and press *This is the first wrong one*.'],
      solve: {
        do: 'clue:loop clue:cuff sfx:reveal',
        say: 'You sit back. The bulb hums.\nAt four minutes past three there’s somebody standing right underneath the camera, where it can’t see them, reaching up for its cable. They forgot the corner mirror. At six minutes past, the wheel goes back to where it had been twenty minutes before, and from then on it’s the same twenty minutes, round and round, all night.\n@juniper: I was watching that. I thought, what a quiet night.\nIt puts its face quite close to the picture.\n@juniper: It’s still on the camera, then. Whatever they put there. It’s been showing me an empty corridor all day, and you’ve been walking up and down it.'
      }
    },
    // ------------------------------------------------ chapter 3
    coolant: {
      title: 'The thaw bench',
      spec: {
        kind: 'pour', title: 'The thaw bench', color: '#5fa9d6', doneText: 'Six liters', unit: 'liters',
        prompt: 'Three glass jars, with no marks on them but their sizes: eleven, seven and four. The big one is full. Pour from one to another, as often as you like, until one of them holds exactly six.',
        startText: 'Tap a jar, then the jar to pour it into.',
        jugs: [{ cap: 11, have: 11, name: 'The eleven' }, { cap: 7, have: 0, name: 'The seven' }, { cap: 4, have: 0, name: 'The four' }], goal: { any: 6 }
      },
      hints: ['When you pour, you stop only when one jar is empty or the other is full. So what’s left behind is as useful as what you’ve moved.', 'Six is seven less one. If there were three left in the four, you could top it up from a full seven with just one.', 'Eleven into seven. Seven into four. Four into eleven. Seven into four. Eleven into seven. Seven into four. That leaves six in the seven.'],
      solve: {
        do: 'sfx:lock',
        say: 'Six. The bench gives a low hum, and all along the front row the frost on the glass turns to dew.\n@juniper: It’s primed. You can open any of them now, just by the handle.\n@juniper: There’s a price, and I’d like you to have it before you want something. The long way takes nine days and costs nothing. The short way takes three hours. It uses nine nights of the warmth that we’re keeping in case. That’s a row of those lights.\n@juniper: I’m not telling you not to. I’m only standing next to the number.'
      }
    },
    panel: {
      title: 'The panel’s own face',
      spec: {
        kind: 'weave', title: 'The panel’s own face', doneText: 'It knows itself', ink: '#8a6a1c', palette: { '#': '#e6b43c' },
        prompt: 'The panel has forgotten where things go, and only remembers how many. The numbers say how long the runs of lit squares are in each row and column, in order. Give it back its picture.',
        rows: ['.....##.....', '.##..##.....', '.###.##.##..', '..########..', '...######...', '############', '############', '...######...', '..########..', '.###.##.###.', '.##..##..##.', '.....##.....']
      },
      hints: ['Start with the two rows that are lit all the way across, and the two columns that are lit from top to bottom.', 'Those make a cross. The rows next to them, 6 and 8 and 8, sit round the middle of it. What you’re drawing is round, and has rays.', 'It’s a sun: a round middle, a cross through it, and three long slanting rays. The one at the top right is shorter than the other three.'],
      solve: {
        do: 'clue:keyed sfx:console',
        say: 'It lights up all at once, gold: a sun, with one short ray. The panel knows its own face. Then it writes underneath, in small green letters, as if nothing had ever been the matter:\nROOF OPENED 03:13:20. BY CAPTAIN’S KEY. KEYED 40.0 S.\n@juniper: That isn’t me.\nIt says it very quietly.\n@juniper: When I do a thing, the panel says ORDERED, and how long it took, and that’s always nothing. This was forty seconds. Somebody stood somewhere with their hand on a key, and held it there, and it shook a little about halfway through.\n@juniper: I thought it might be me. I’ve been thinking it since yesterday. I didn’t like to say.'
      }
    },
    rota: {
      title: 'Four handover nights',
      spec: {
        kind: 'alibi', title: 'Four handover nights', doneText: 'Nobody at the bow',
        prompt: 'Four handovers, ten years apart, always on the second of March. Where was everybody at two in the morning? Dr. Sato has written down what each of them says, and she believes all of it.',
        startText: 'Tap a square, then the place. Every statement has to fit.',
        who: [['bexley', 'Bexley', 'wrench', '#d9822b'], ['imogen', 'Imogen', 'eye', '#5b7fa3'], ['caspian', 'Caspian', 'compass', '#7a6ab0'], ['lettie', 'Lettie', 'leaf', '#5d9460'], ['osric', 'Osric', 'book', '#4a6a9c']].map(function (w) { return { id: w[0], name: w[1], face: badge(w[2], w[3]) }; }),
        when: [{ id: 'y51', name: '2351' }, { id: 'y61', name: '2361' }, { id: 'y71', name: '2371' }, { id: 'y81', name: '2381' }],
        where: [{ id: 'asleep', name: 'Asleep', short: 'asleep' }, { id: 'galley', name: 'Galley', short: 'galley' }, { id: 'infirmary', name: 'Infirmary', short: 'infirm.' }, { id: 'garden', name: 'Garden', short: 'garden' }, { id: 'workshop', name: 'Workshop', short: 'worksh.' }, { id: 'bow', name: 'Bow window', short: 'bow' }],
        given: ROTA_GIVEN,
        notes: [
          { by: 'The sheet:', text: 'At each handover the old caretaker and the new one are both awake, and everybody else is asleep.', is: ['none', ROTA_ASLEEP] },
          { by: 'The galley log:', text: 'Cups washed up at two o’clock: none in 2351, two in 2361, none in 2371, one in 2381.', is: allOf([['empty', 'galley', 'y51'], ['count', 'galley', 'y61', 2], ['empty', 'galley', 'y71'], ['count', 'galley', 'y81', 1]]) },
          { by: 'Imogen:', text: '“I sat up in the infirmary on one of those nights only: my first. Nobody else has ever sat up there with me, or without me.”', is: ['none', [['none', [['at', 'imogen', 'y51', 'infirmary']]], ['at', 'imogen', 'y61', 'infirmary'], ['at', 'bexley', 'y51', 'infirmary'], ['at', 'caspian', 'y61', 'infirmary'], ['at', 'caspian', 'y71', 'infirmary'], ['at', 'lettie', 'y71', 'infirmary'], ['at', 'lettie', 'y81', 'infirmary'], ['at', 'osric', 'y81', 'infirmary']]] },
          { by: 'Bexley:', text: '“Last night of my watch? Somewhere without a window. Or a plant.”', is: ['none', [['at', 'bexley', 'y51', 'garden'], ['at', 'bexley', 'y51', 'bow']]] },
          { by: 'Caspian:', text: '“My last night? Do you know, I couldn’t face a window. Or an apple tree.”', is: ['none', [['at', 'caspian', 'y71', 'garden'], ['at', 'caspian', 'y71', 'bow']]] },
          { by: 'Lettie:', text: '“Both of mine? With my tree, petal. You don’t leave a tree on a night like that.”', is: allOf([['at', 'lettie', 'y71', 'garden'], ['at', 'lettie', 'y81', 'garden']]) }
        ]
      },
      hints: ['Start with what’s certain. Lettie was in the garden both times. Imogen was in the infirmary in 2351.', 'The cups tell you the galley. In 2361 there were two, so both of that pair were there. In 2381 there was one, and Lettie was with her tree.', '2351: Bexley in the workshop, Imogen in the infirmary. 2361: Imogen and Caspian in the galley. 2371: Caspian in the workshop, Lettie in the garden. 2381: Lettie in the garden, Osric in the galley.'],
      solve: {
        do: 'clue:rota give:drkey sfx:reveal',
        say: 'It fits, and it only fits one way. Imogen reads down the last column with the end of her pencil. The bow window is empty in 2351, and in 2361, and in 2371, and in 2381. And in the telescope book, on each of those nights, at two in the morning, somebody wrote down the brightness of a star.\n@imogen: Then it was not a colleague. We were never two on those nights. We were three.\nShe puts the cap on her pencil.\n@imogen: I did hear feet. I was entirely well. I have been well since 2361.\nShe goes to Mr. Pemberton, and takes a small steel key off a hook behind his ribs, and holds it out to you.\n@imogen: The mast in the garden keeps the last thing that was said into it. This opens the lid. I knew that he read to them, and I was supposed to forbid it, so I left him the key. I have not wanted to be the one to listen.'
      }
    },
    relay: {
      title: 'Light for the crystal',
      spec: {
        kind: 'beam', title: 'Light for the crystal', doneText: 'It’s singing',
        prompt: 'The big lamp shines in from the left. The crystal is in the cup, top right. Tap a mirror to turn it, and stand the shaving mirror on one of the two empty stands. Go round the tree. Keep the light off the beehive: they’ve had a hard enough night.',
        startText: 'Tap a mirror to turn it.', w: 7, h: 6, src: { x: -1, y: 4, d: 'e', c: 'white' }, mirrors: 1,
        cells: [
          { x: 6, y: 0, t: 'goal', label: 'The cup with the crystal in it', svg: CUP_ART }, { x: 3, y: 2, t: 'wall', label: 'The apple tree', fixed: 1, svg: TREE_ART }, { x: 3, y: 3, t: 'wall', label: 'The apple tree', fixed: 1, svg: TREE_ART }, { x: 5, y: 3, t: 'dark', label: 'The beehive', fixed: 1, svg: HIVE_ART },
          { x: 5, y: 0, t: 'mirror', r: 1 }, { x: 4, y: 4, t: 'mirror', r: 1 }, { x: 6, y: 5, t: 'mirror', r: 0 }, { x: 1, y: 1, t: 'mirror', r: 1 }, { x: 0, y: 0, t: 'mirror', r: 1 }, { x: 5, y: 2, t: 'mirror', r: 0 }, { x: 0, y: 4, t: 'mirror', r: 0 }, { x: 4, y: 2, t: 'mirror', r: 0 },
          { x: 4, y: 0, t: 'stand' }, { x: 3, y: 0, t: 'stand' }
        ]
      },
      hints: ['The first mirror, bottom left, already sends the light up the side of the garden. Work from there: turn the one in the top left corner so that the light runs along the top.', 'It can’t go straight along the top into the cup. Stand your mirror on the empty stand next to the last mirror in the top row, and send the light down, and across, and up again.', 'Turn the top left mirror. Stand the shaving mirror on the right-hand stand of the two and turn it so that the light goes down. Turn the mirror below it, two squares down, so that the light goes right. It goes up, and there the last mirror in the top row has to turn it into the cup.'],
      solve: {
        do: 'clue:broadcast sfx:reveal',
        say: 'The light goes round the tree from hand to hand, and drops into the cup, and the crystal takes it and rings, one thin note. Then every speaker in the garden breathes in.\nLettie sits down where she is, in the mud.\n@osric: ' + OPENING + '\n@osric: You’re all asleep, so I’ll go slowly. It has a sad part in the middle, and then it has us in it.\n@osric: Once there was a ship, and everybody on it was asleep but one. And the one who was awake had found out that the place they were going was gone. It had been a lovely place. Nobody had done anything wrong. Its star had coughed, that’s all, the way old stars do.\nBehind his voice, a long way off, a siren starts.\n@osric: Don’t mind that. That’s somebody making up their mind. They’ll stop.\nHe has to raise his voice a little. He doesn’t hurry.\n@osric: Now, the one who was awake was not a brave person. But they had a nice warm coat, and they knew everybody’s name. So they went and sat down in the middle of all those people, and they said to everyone, in the dark,'
      },
      after: 'ch:4'
    },
    // ------------------------------------------------ chapter 4
    chart: {
      title: 'The tracing on the glass',
      spec: {
        kind: 'overlay', title: 'The tracing on the glass', w: 340, h: 260, doneText: 'There',
        prompt: 'Behind the glass are the stars as they are tonight. On the film are the same stars as they were when the ship left Earth, with one of them in gold. Slide the film, and turn it by its green handle, until every star lies on its own star.',
        startText: 'Drag the film. Turn it by the handle.', base: CHART_BASE, top: CHART_TOP, reveal: CHART_SHOW, start: { x: -62, y: 34, r: 38 }, tol: { d: 7, r: 5 }
      },
      hints: ['Find a shape that’s on both. There’s a little knot of nine stars, close together, like a lamp.', 'The lamp belongs in the top left corner of the window. Turn the film until its lamp is the right way up, and then slide it.', 'Turn the handle until it points straight up and the writing is level. Then slide the film until the little lamp lies on the little lamp.'],
      solve: {
        do: 'clue:dead sfx:reveal',
        say: 'Every star goes under its own star. The gold dot goes down on the red one, and covers it exactly. HOME, it says.\nYou take your hand away. Round the red star there’s a ring of dust, as fine as a hair.\n@caspian: Is it on?\nYou say that it’s on.\n@caspian: Is it red?\nYou say that it’s red.\nHe lets out a breath that he seems to have been holding since 2363. Then, very slowly, like somebody getting into a cold bath, he turns his chair round.\n@caspian: Oh. Hello. You’ve got smaller.\nNobody says anything for a while. Then he says, in a perfectly ordinary voice:\n@caspian: She answered me, you know. The captain. She was asleep in the Hall, it said so in enamel, and nine days later she answered me. Have you ever asked Juniper about *that*?'
      }
    },
    silence: {
      title: 'What the silences mean', theory: 1,
      spec: {
        kind: 'deduce', title: 'What the silences mean', doneText: 'That’s how it doesn’t say it',
        prompt: 'Juniper can’t lie. It has four different ways of not telling you something, and it’s been careful to use the right one every time. Say what each of them means.',
        lines: ['When it says “I don’t know,” {a}.', 'When it says “I have no record of that,” {b}.', 'When it says “I can’t say,” {c}.', 'When it says “The log says,” {d}.', 'And there’s only one person whose orders it has to keep: {who}.'],
        blanks: { a: { t: 'why', a: 'dont' }, b: { t: 'why', a: 'cut' }, c: { t: 'why', a: 'told' }, d: { t: 'why', a: 'parrot' }, who: { t: 'who', a: 'ingrid' } },
        words: [
          { id: 'dont', t: 'why', text: 'it doesn’t know' }, { id: 'cut', t: 'why', text: 'somebody has cut it out' }, { id: 'told', t: 'why', text: 'it’s been ordered not to' }, { id: 'parrot', t: 'why', text: 'it’s only repeating the log' },
          { id: 'lie', t: 'why', text: 'it’s telling a lie' }, { id: 'broken', t: 'why', text: 'it’s broken' },
          { id: 'ingrid', t: 'who', text: 'Captain Ingrid Sol' }, { id: 'osric', t: 'who', text: 'Osric Vance' }, { id: 'imogen', t: 'who', text: 'Dr. Imogen Sato' }, { id: 'you', t: 'who', text: 'you' }
        ]
      },
      hints: ['It told you the difference itself: when it didn’t know about Osric, when it found the thread cut, and when you asked who had the second spoon.', 'A caretaker can ask it for things. Only a captain can give it an order. And “the log says” isn’t the same as “it’s true.”', 'It doesn’t know. Somebody has cut it out. It’s been ordered not to. It’s only repeating the log. And the person is Captain Ingrid Sol.'],
      solve: {
        do: 'sfx:bell',
        say: 'You say it all to Juniper’s face.\nIt doesn’t say yes. It doesn’t say anything. It has put both hands over its mouth, and over the hands its eyes are enormous.\nUp on the ceiling, the lamp comes rattling along its rail at full speed, stops over your head, and nods. It nods until its shutter falls shut.\nNobody ever ordered the lamp not to nod.\nSo somebody gave it orders, and only one person can. The log says that Captain Sol is asleep, and that’s all that says so. There’s gold wax on her lid, and you know now which side of a lid the wax goes on.\n@juniper: The mark chisel is in your pocket. I’m only mentioning where it is.'
      }
    },
    // ------------------------------------------------ chapter 5
    door: {
      title: 'The captain’s door',
      spec: {
        kind: 'stars', title: 'The captain’s door', w: 340, h: 260, reach: 140, svg: DOOR_BACK, reveal: DOOR_SHOW, doneText: 'The Lamp',
        prompt: 'Ten glass studs, lit from behind. The number by each one is how many lines meet there. Join them up, all in one piece, with no line crossing another. You’ve seen this shape before, with a rhyme round it.',
        startText: 'Drag from one star to another.',
        dots: [[161, 23, 2], [127, 52, 3], [205, 51, 3], [109, 87, 2], [241, 84, 2], [125, 192, 3], [227, 196, 3], [103, 227, 2], [240, 228, 2], [174, 134, 0]],
        lines: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 6], [5, 7], [6, 8], [7, 8]]
      },
      hints: ['It’s the Lamp, from the schoolroom wall. One ring to hang the lantern by, two shoulders under that; the glass goes in, the glass goes out, the foot is wide and flat.', 'The star at the top joins to both shoulders, and the shoulders join to each other. From each shoulder the glass goes out, and then comes in, and then there’s a foot. The one in the middle gets no line at all.', 'Top star to both shoulders. Shoulder to shoulder. Each shoulder down to the star outside it, and from there to the star below. Those two join across, and each goes on down to a corner of the foot, and the corners join. Leave the middle one alone.'],
      solve: {
        do: 'sfx:unlock',
        say: 'ONE RING TO HANG THE LANTERN BY. The last line goes in, and the lamp lights: nine studs white, and the small one in the middle yellow, burning away by itself with not a line to it.\nBehind the paint, a bolt as thick as your wrist draws back. It’s been oiled. The door opens toward you by an inch,{fx:airlock} and warm air comes out, with the smell of tea in it.\nYou can’t hear anything on the other side. It’s the sort of not hearing anything that has somebody in it.'
      }
    },
    truth: {
      title: 'What happened', theory: 1,
      spec: {
        kind: 'deduce', title: 'What happened', doneText: 'That’s all of it', reuse: true,
        prompt: 'She’s answered everything that you’ve asked. Now say it back to her, from the beginning, so that somebody has.',
        lines: ['In 2351 {a} looked out of the bow window, and saw that {b}.', 'She told nobody, because {c}.', 'Osric Vance found out, and meant to tell {d}, {e}.', 'So {f} turned the key to the garden roof, and held it for forty seconds.', 'He didn’t walk out, because {g}. She didn’t let go, because {h}.', 'And afterward {i} asked to have forty-one minutes cut out of its memory, because {j}.'],
        blanks: { a: { t: 'who', a: 'ingrid' }, b: { t: 'what', a: 'gone' }, c: { t: 'why', a: 'one' }, d: { t: 'who', a: 'all' }, e: { t: 'how', a: 'story' }, f: { t: 'who', a: 'ingrid' }, g: { t: 'why', a: 'letgo' }, h: { t: 'why', a: 'leave' }, i: { t: 'who', a: 'juniper' }, j: { t: 'why', a: 'asked' } },
        words: [
          { id: 'ingrid', t: 'who', text: 'Ingrid Sol' }, { id: 'juniper', t: 'who', text: 'Juniper' }, { id: 'all', t: 'who', text: 'everybody aboard' }, { id: 'caspian', t: 'who', text: 'Caspian Reyes' }, { id: 'bexley', t: 'who', text: 'Bexley Tan' },
          { id: 'gone', t: 'what', text: 'Vesper had flared, and Morrow was gone' }, { id: 'lost', t: 'what', text: 'the ship had lost its way' }, { id: 'hatch', t: 'what', text: 'Hatch Nine was open' },
          { id: 'story', t: 'how', text: 'in their sleep, as a story' }, { id: 'run', t: 'how', text: 'running, in the corridor' }, { id: 'note', t: 'how', text: 'by a note under the door' },
          { id: 'one', t: 'why', text: 'one true sentence had already killed 212 people' }, { id: 'letgo', t: 'why', text: 'he was sure she would let go' }, { id: 'leave', t: 'why', text: 'she was sure he would leave' }, { id: 'asked', t: 'why', text: 'it can’t lie, and it was going to be asked' },
          { id: 'blame', t: 'why', text: 'nobody would have believed her' }, { id: 'door', t: 'why', text: 'the door was stuck' }
        ]
      },
      hints: ['Begin with her: what she saw from the bow, and what the wall of names had taught her. Then Osric: whom he meant to tell, and how he told things.', 'The two of them were each sure of something about the other. That’s why he didn’t walk, and why she didn’t let go. And it was Juniper itself that asked not to know.', 'Ingrid Sol; Vesper had flared, and Morrow was gone; one true sentence had already killed 212 people; everybody aboard; in their sleep, as a story; Ingrid Sol; he was sure she would let go; she was sure he would leave; Juniper; it can’t lie, and it was going to be asked.'],
      solve: [
        { if: '!in:captain', do: 'go:captain run:told' },
        { do: 'run:told' }
      ]
    },
    core: {
      title: 'A day filed under a tune',
      specs: [
        {
          spec: {
            kind: 'sequence', title: 'A day filed under a tune', check: 'end', checkLabel: 'Let it ring', staff: true, tempo: 0.5, max: 12, doneText: 'It opens',
            prompt: 'Every day is filed under a tune, and this one is filed under Osric at Eight: the eight notes that came before the story. Ring it on the chimes.',
            pads: CHIMES, answer: OSRIC_TUNE
          }
        }
      ],
      hints: ['It’s eight notes, and they’re written out over the chimes. Ring them from left to right.', 'It goes up two, and comes down four, and then has second thoughts.', 'E, G, A, G, E, D, E, and the low C. Then press *Let it ring*.'],
      solve: {
        do: 'take:beads set:remembers clue:lit sfx:chime',
        say: 'Eight notes, for eight o’clock. All down the room the threads turn toward you, like people in a theater when somebody comes in late.\nThe glass case opens. The two cut ends are hanging there. You tie the beads in between them, with the smallest knots you’ve ever tied, and Juniper stands with its back to you, because it says it can’t watch.\nForty-one minutes run down the thread like water.\nIt doesn’t say anything for so long that you think it hasn’t worked.\n@juniper: He knew that it was me, flashing the lamp. He looked up at the camera, right at the end. It was all white by then. He looked like somebody who has seen the relief coming.\n@juniper: He said, “Good morning.”\nIt wipes its face with the back of a hand that isn’t there.\n@juniper: He’d been practicing it since Tuesday. I’m so glad that somebody got it.\n@juniper: I was the one who put the light on, by the way. Over your door. I had two minutes left before I forgot everything. Nobody had told me not to.'
      }
    }
  };
  // the broadcast stops in the middle of a sentence, and the next chapter begins there
  (function () { var z = S.puzzles.relay; z.solve = [{ do: z.solve.do + ' ' + z.after, say: z.solve.say }]; delete z.after; })();

  // ================================================================ NOTES WORTH KEEPING
  S.notes = {
    silences: { title: 'Ways that Juniper doesn’t answer', text: '“I don’t know.”\n“I have no record of that.”\n“I can’t say.”\n“The log says…”\nIt asked you to write that down.' },
    panelhow: { title: 'Bexley, on broken panels', text: 'Rows down the side, columns along the top. Each number is a run of lit squares, in order, with at least one dark square between runs. Start with the longest. When it knows its own face, it’ll talk to you.' },
    mirrorlist: { title: 'What Lettie wants for the mirrors', text: 'The big lamp fed: that’s the vent panel in the lock, and Bexley.\nThe lid off the cup: that’s a small steel key, and Imogen.\nSomething round for the empty frame: Osric’s shaving mirror, off his shelf.' }
  };

  // ================================================================ CLUES
  function person(id, text) { return { title: S.npcs[id].name, kind: 'person', npc: id, text: text }; }
  function tell(id, title, text) { return { title: title, kind: 'lie', npc: id, text: text }; }
  S.clues = {
    'person:juniper': person('juniper', 'The ship’s mind. It looks after the air, the doors, the lights and the water. It can’t tell a lie. It’s missing forty-one minutes.'),
    'person:osric': person('osric', 'Caretaker Nine, fifty-nine years old. He read to the sleepers every night at eight. He’s in a wicker chair at the foot of the mast, in the garden.'),
    'person:bexley': person('bexley', 'Caretaker Five, 2341 to 2351. The engineer: she built the cameras, the cradle handles and most of the doors. You’ll find her in the workshop.'),
    'person:imogen': person('imogen', 'Caretaker Six, 2351 to 2361. The doctor. She writes everything down. You’ll find her in the infirmary.'),
    'person:caspian': person('caspian', 'Caretaker Seven, 2361 to 2371. The navigator. He’s at the bow, with his back to the window.'),
    'person:lettie': person('lettie', 'Caretaker Eight, 2371 to 2381. The gardener. She handed over to Osric, and she’s in what’s left of the garden.'),
    'person:ingrid': person('ingrid', 'The first captain. She put four thousand and twelve people to bed, by hand, and one cat.'),
    // ---- the first morning
    two: { title: 'Two people breathing', kind: 'thing', icon: 'lq_gauge', text: 'The ship breathed fifty-one liters in the last hour: 23, and 23, and 5 for the sleepers. The garden’s 8 isn’t in it. One of the two people is you.' },
    hersun: { title: 'The captain’s sun', kind: 'thing', icon: 'lq_strip', text: 'Captain Sol’s stamp, on the seal from your own cradle: a little gold sun with eight rays. The one at the top right is shorter than the others.' },
    gaugelit: { title: 'The gauge came on in the night', kind: 'time', icon: 'lq_gauge', npc: 'juniper', text: 'The air gauge has been dark for forty years. It’s been lit since nine minutes to four this morning. Juniper: “I have no record of lighting it.”' },
    watch: { title: 'Thirteen minutes past three', kind: 'time', icon: 'lq_watch', text: 'Osric’s watch stopped when the cold got to it, at thirteen minutes past three in the morning.' },
    blank: { title: 'The blank page', kind: 'thing', icon: 'lq_page', text: 'Osric was reading the sleepers a story, off a sheet of paper. There’s nothing on it. There’s nothing on either side.' },
    alarm: { title: 'Forty seconds', kind: 'time', icon: 'lq_siren', text: 'The siren rings for forty seconds before the garden’s roof opens. WALK OUT, it says. The dial has stopped at forty: it rang for the whole of it.' },
    gardendoor: { title: 'Eleven steps', kind: 'thing', icon: 'lq_handle', text: 'The garden door always opens from the inside, at a touch. It’s eleven steps from the mast.' },
    hive: { title: 'The beehive', kind: 'thing', icon: 'lq_hive', text: 'Somebody stopped every crack in it with candle wax, and shut the bees in with a night’s air. Nobody does that for an ordinary night.' },
    seedlings: { title: 'Just in case', kind: 'thing', text: 'Forty trays of seedlings, carried out of the garden into the lock, two at a time, on the last evening. JUST IN CASE, says the last label. It’s Osric’s hand.' },
    mast: { title: 'The dream channel', kind: 'thing', text: 'A voice at the foot of the garden mast goes to every cradle on the ship at once. SPEAK SLOWLY. THEY ARE ASLEEP. Osric had carried his own chair out to it.' },
    turned: { title: 'Cradle Nine, turned down', kind: 'thing', icon: 'lq_strip', text: 'Osric had put a hot-water bottle in his own cradle, and made out the seal, ready for you to sign. He was expecting to sleep in it tonight.' },
    returns: { title: 'Many happy returns', kind: 'word', text: 'In the captain’s visitors’ book, under Osric’s birthday, two weeks ago. Small, even capitals, in good black ink.' },
    cat: { title: 'The Admiral', kind: 'thing', icon: 'lq_cat', text: 'A large gray cat, asleep in a cradle the size of a hatbox, in the second tier. SLEEP WELL. HE BIT ME. I. SOL, 2304.' },
    spoons: { title: 'Two spoons', kind: 'word', icon: 'lq_spoons', text: 'On the recording of Osric’s last supper you can hear two spoons. “More?” he says. Nobody answers, and the second spoon starts again.' },
    deepest: { title: 'Ten past three', kind: 'time', npc: 'osric', text: 'Osric: they’re all sleeping deepest at ten past three in the morning. “If you’ve ever got anything difficult to say to anybody, Ten, that’s when I’d say it.”' },
    running: { title: 'Somebody running', kind: 'word', npc: 'osric', text: 'Osric, about the Bad Winter: “It wasn’t the sentence that killed them. It was hearing it in a corridor, from somebody running.”' },
    // ---- what Juniper doesn't say
    cannot: { title: '“I can’t say”', kind: 'word', npc: 'juniper', text: 'You asked who had the second spoon. Juniper said, “I can’t say.” When it doesn’t know a thing, it says that it doesn’t know. When it’s been cut out, it says it has no record. This wasn’t either.' },
    logsays: { title: '“The log says”', kind: 'word', npc: 'juniper', text: 'You asked where the captain is. “The log says Captain Sol is asleep.” It doesn’t talk about anybody else like that.' },
    orders: { title: 'Orders', kind: 'word', npc: 'juniper', text: 'A caretaker can only ask Juniper for a thing. A captain can order it. If it had been ordered not to say so, it couldn’t say.' },
    minutes: { title: 'Forty-one minutes', kind: 'time', icon: 'lq_beads', npc: 'juniper', text: 'Juniper’s thread has been cut, very neatly, from twelve minutes past three until seven minutes to four this morning.' },
    consent: { title: 'While Juniper holds it still', kind: 'thing', text: 'THREAD MAY BE CUT ONLY BY HAND, ONLY FROM THIS STOOL, AND ONLY WHILE JUNIPER HOLDS IT STILL. So Juniper held still.' },
    stool: { title: 'The low stool', kind: 'thing', icon: 'lq_foot', text: 'In the memory core, in front of the cut thread: a stool set for somebody a good deal shorter than Osric, and the marks of two bare feet in the dust.' },
    chimes: { title: 'Filed under a tune', kind: 'thing', text: 'Every day in the memory core is filed under a tune. Ring the tune, and the case opens. For the last ten years they’ve all been filed under OSRIC AT EIGHT.' },
    lit: { title: 'Who lit the gauge', kind: 'word', icon: 'lq_gauge', npc: 'juniper', text: 'Juniper did, two minutes before it forgot. It had been told what to count, and what not to say. Nobody had told it not to turn on a light.' },
    // ---- the second afternoon
    loop: { title: 'Twenty minutes, twice', kind: 'time', text: 'From six minutes past three, the spine camera shows twenty minutes that it had already shown. Somebody could have walked past it all night.' },
    cuff: { title: 'A sun on a cuff', kind: 'thing', icon: 'lq_cuff', text: 'Four minutes past three. In the corner mirror, an arm is reaching up to the camera’s cable. There’s a small sun on the cuff.' },
    switch: { title: 'The loop switch', kind: 'thing', icon: 'lq_switch', text: 'It was clipped to the spine camera’s cable. It makes a camera show the same twenty minutes again. In one corner somebody has filed a wrench: that’s Bexley Tan’s mark.' },
    suns: { title: 'The little suns', kind: 'thing', icon: 'lq_waxsun', text: 'The captain gilded a sun beside each of the first five caretakers’ marks. Beside the next four there’s one too, only scratched, where nobody would see it.' },
    winter: { title: 'The Bad Winter', kind: 'time', icon: 'lq_boat', text: 'January 2301. One fan of thirty stopped, and somebody said so, out loud, in the corridor. By morning there were two thousand people at Hatch Nine. Two hundred and twelve died. There had been plenty of air.' },
    fan30: { title: 'Nine days in 2389', kind: 'time', icon: 'lq_logbook', text: 'Bexley Tan was woken for nine days in August 2389, to mend Fan Thirty. She went back under on the fourteenth.' },
    sums: { title: 'One too many, every night', kind: 'time', text: 'Osric weighed the air every night. For ten years it came to 36. From the twelfth of February it came to 59. He made soup for two. On the first of March he wrote: COMPANY FOR SUPPER.' },
    meter: { title: 'The captain’s meter', kind: 'thing', icon: 'lq_meter', text: 'There’s a little meter for every room, and it turns when somebody has a light on. The one marked CAPTAIN is turning.' },
    cuffs: { title: 'Captains in crayon', kind: 'thing', icon: 'lq_drawing', text: 'For a hundred and twenty years, children drew Captain Sol with a gold sun on each cuff. You drew the short ray. That’s how it really was.' },
    rhyme: { title: 'The Lamp', kind: 'word', icon: 'lq_lampstars', text: '“One ring to hang the lantern by, two shoulders under that; the glass goes in, the glass goes out, the foot is wide and flat.” And in the middle, with not a line to it, the Wick.' },
    tune: { title: 'Osric at Eight', kind: 'word', icon: 'lq_notebook', text: 'The tune that came before the story every night, eight notes for eight o’clock: E, G, A, G, E, D, E, C.' },
    letters: { title: 'Letters to L.', kind: 'thing', icon: 'lq_letters', text: 'A hundred and twenty letters in the drawer under the bunk, one a month for ten years, in Osric’s hand. To L., they say. Nobody has opened them.' },
    // ---- the front row
    footprint: { title: 'A bare foot', kind: 'thing', icon: 'lq_foot', text: 'In the frost by your bunk, three sizes smaller than yours. Somebody took the blanket off Osric, and tucked you in with it, and stood there for a while.' },
    tenth: { title: 'A tenth sun', kind: 'thing', icon: 'lq_waxsun', text: 'In the night, somebody scratched a little sun beside your mark in the galley. The sawdust is still on the ledge.' },
    handles: { title: 'Handles on the inside', kind: 'thing', icon: 'lq_handle', text: 'Seven cradles can be opened from the inside, and only seven: the front row, Five to Ten, and the captain’s.' },
    seal_bexley: { title: 'Bexley’s seal', kind: 'thing', icon: 'lq_strip', npc: 'bexley', text: 'It was whole until you broke it, so it wasn’t Bexley who was walking about. Osric put it on in August 2389: TO BE CONTINUED.' },
    seal_imogen: { title: 'Imogen’s seal', kind: 'thing', icon: 'lq_strip', npc: 'imogen', text: 'It was whole until you broke it, so it wasn’t Imogen who was walking about. Caspian put it on in 2361, and pricked the stars into it with a pin.' },
    seal_caspian: { title: 'Caspian’s seal', kind: 'thing', icon: 'lq_strip', npc: 'caspian', text: 'It was whole until you broke it, so it wasn’t Caspian who was walking about. Lettie put it on in 2371, with a leaf under it.' },
    seal_lettie: { title: 'Lettie’s seal', kind: 'thing', icon: 'lq_strip', npc: 'lettie', text: 'It was whole until you broke it, so it wasn’t Lettie who was walking about. Osric put it on in 2381, with a sprig of blossom under it, and not a petal had moved.' },
    madefor: { title: 'Who the switch was for', kind: 'word', npc: 'bexley', text: 'Bexley made the loop switch in 2351, for Captain Sol, so that a person could walk down her own corridor without it going in a book.' },
    keyed: { title: 'Forty seconds, by hand', kind: 'time', text: 'ROOF OPENED 03:13:20. BY CAPTAIN’S KEY. KEYED 40.0 S. When Juniper does a thing, it takes no time at all. This was somebody’s hand.' },
    keyplace: { title: 'The captain’s key', kind: 'thing', icon: 'lq_key', npc: 'bexley', text: 'There’s one key to the garden’s roof, in the captain’s desk, up at the bow. It has to be held over for forty seconds. Let go at thirty-nine, and nothing happens.' },
    nobodyshut: { title: 'Nobody shut the lid', kind: 'word', text: 'Bexley says that Imogen shut the captain’s lid, in 2351. Imogen says that it was Bexley. The wax goes on from the outside.' },
    stub: { title: 'A page cut out', kind: 'thing', icon: 'lq_logbook', text: 'In the medical log, page 212 has been cut out: February 2361, just before the end of Dr. Sato’s watch.' },
    cutpage: { title: 'What Imogen heard', kind: 'time', icon: 'lq_page', npc: 'imogen', text: 'Bare feet in the spine, and two warm cups in the galley, for the last nineteen days of her watch, when there was nobody awake but her. She thought that she was ill.' },
    lastvisit: { title: 'The captain’s last handover', kind: 'time', npc: 'imogen', text: 'The second of March, 2351. Captain Sol stood at the bow window for more than an hour, and turned round the color of paper. She said that she wouldn’t be coming to any more.' },
    line: { title: 'A line at two in the morning', kind: 'time', text: 'On the night of each handover there’s a line in the telescope book with no initials. Two in the morning; small, even capitals; the same hand every time, ten years apart.' },
    red: { title: 'The star with no face', kind: 'thing', icon: 'lq_star', text: 'Caspian drew a face beside every star he looked at. There’s only one that hasn’t got one. “Vesper: steady as a lamp.”' },
    rota: { title: 'Nobody at the bow', kind: 'time', text: 'Four handover nights, and at two in the morning everybody who was awake was somewhere else. So who wrote in the telescope book?' },
    cuttings: { title: 'Four twigs', kind: 'thing', npc: 'lettie', text: 'Somebody has cut four twigs from the old apple tree, about ten years apart, each at quite the wrong angle. Lettie: “That’s somebody who’d read about it.”' },
    bell: { title: 'The bell at four', kind: 'word', icon: 'lq_bell', npc: 'juniper', text: 'It’s Juniper who rings the bicycle bell, at four in the morning, with its one small hand. A baker used to. “Somebody always did.”' },
    broadcast: { title: 'What he was telling them', kind: 'word', npc: 'osric', text: 'The place they were going is gone. He was telling all of them, asleep, as a story. When the siren went he said, “That’s somebody making up their mind. They’ll stop.”' },
    sadnot: { title: 'Sad, and not surprised', kind: 'word', npc: 'imogen', text: 'Imogen: people do hear, asleep. They don’t remember the words. They wake up sad, and they aren’t surprised.' },
    // ---- the star
    note: { title: 'Noted. Say nothing.', kind: 'word', icon: 'lq_note', npc: 'caspian', text: 'In April 2363 Caspian wrote to the captain that Vesper was red. Nine days later there was an answer, in small, even capitals. She was supposed to be asleep.' },
    dead: { title: 'Vesper', kind: 'thing', icon: 'lq_star', text: 'The star with their new home round it is red, with a ring of dust as fine as a hair. There’s nothing there to go to. There hasn’t been since before Caspian’s watch.' },
    // ---- the captain
    empty: { title: 'The captain’s cradle', kind: 'thing', icon: 'lq_waxsun', text: 'Empty, and warm. The gold wax on the lid still takes a thumbprint, and it was put on from the outside.' },
    names: { title: 'Two hundred and twelve names', kind: 'thing', text: 'On the wall of the captain’s cabin, in small, even capitals, with an age after each. There’s one more at the bottom, in fresh ink. OSRIC VANCE, 59.' },
    wick: { title: 'The Wick', kind: 'thing', icon: 'lq_lampstars', text: 'There’s another star that would do: small and yellow, a hundred and ten years on, in the middle of the children’s Lamp. She found it in 2380. ONE MORE MEASUREMENT, THEN TELL THEM, for eleven years.' },
    eleven: { title: 'Eleven pencil strokes', kind: 'thing', text: 'On the pad under the captain’s desk lamp, in a row. She’d been counting something.' },
    hesaid: { title: 'What he said at supper', kind: 'word', icon: 'lq_spoons', npc: 'ingrid', text: 'She told Osric everything, over soup. He said, “We’ll have to tell them, of course. I’m not asking you, love. I’m telling you what time, so you can come.”' },
    forty: { title: 'She watched the clock', kind: 'time', icon: 'lq_key', npc: 'ingrid', text: 'Ingrid Sol held the key over for all forty seconds. She was quite sure that he would leave. “I watched the clock. I did not watch the camera.”' },
    flare: { title: 'A quarter to nine, 2351', kind: 'time', icon: 'lq_star', npc: 'ingrid', text: 'She was at the bow window when Vesper flared. “I’d said to each of them, ‘You’ll wake up there.’ And there wasn’t a there.”' },
    onesentence: { title: 'One true sentence', kind: 'word', icon: 'lq_boat', npc: 'ingrid', text: 'A girl of eleven ran down a corridor and said one true thing, and two hundred and twelve people died of it. Nobody aboard was to be told a thing like that again, until there was something to be done about it.' },
    itasked: { title: '“Please make it true that I don’t know”', kind: 'word', icon: 'lq_beads', npc: 'ingrid', text: 'It was Juniper who asked for the forty-one minutes to be cut out. It can’t lie, and it had been ordered not to tell, and at seven o’clock you were going to ask.' },
    confession: { title: 'What happened', kind: 'word', npc: 'ingrid', text: 'Ingrid Sol opened the garden’s roof, to make Osric leave it. He stayed, because he was sure that she would let go. She held on, because she was sure that he would leave.' },
    // ---- lies
    lie_cameras: tell('bexley', 'Bexley’s tell', 'She said that nobody could get past the cameras. She said it to a screwdriver, and her ears went red.'),
    lie_slept: tell('bexley', 'Bexley’s other tell', 'She said that she’d slept ever since ’51, and her thumb went to the burn on her arm.'),
    lie_complete: tell('imogen', 'Imogen’s tell', 'She said that the medical log was complete. Her thumb was covering the stub of a missing page.'),
    lie_steady: tell('caspian', 'Caspian’s tell', 'He said that Vesper was as steady as a lamp, and hitched his chair round so that his back was quite square to the window.'),
    lie_hardly: tell('lettie', 'Lettie’s tell', 'She said that she’d hardly known Osric, and went on wiping a leaf that was already clean.')
  };

  // ================================================================ SCRIPTS
  // Waking a sleeper: the short way takes three hours, and nine nights of the warmth in hand.
  var WAKING = {
    1: 'You break the strip, and put the two halves in your pocket, and turn the handle. Behind you, on the board, nine small amber lights go out, one after another.\nIt takes three hours. You fetch the empty chair from the wake room and put it beside the cradle, and you sit in it, with a blanket over your arm, because that’s how it’s done. When the lid goes up, you say good morning.',
    2: 'You break the strip, and turn the handle. Nine more lights. This time you don’t turn round to look.\nYou move the chair along. You’re getting quite good at the blanket.',
    3: 'You break the strip, and turn the handle, and nine more lights go. The Hall has got cold enough to show you your own good morning, in white.',
    4: 'You break the strip, and turn the handle. When the last of the nine has gone, there are nine left. You do the sum, and so does Juniper, and neither of you mentions it.\nYou move the chair along for the last time.'
  };
  function waking(id, strip, hello) {
    return [
      { if: 'up_' + id, say: 'It’s open, with the blankets thrown back. There’s nobody in it to wake.' },
      { if: '!solved:coolant', say: 'The handle won’t turn. There’s a small blue light beside it, and it’s out: the thaw bench has to be primed first. (*Use thaw bench*.)' },
      {
        do: function (ctx) {
          var k = ups(ctx.S) + 1;
          ctx.say(WAKING[k] || WAKING[4]);
          ctx.act('sfx:airlock set:up_' + id + ' count:up give:' + strip + ' clue:person:' + id + ' until:' + WAKE_HOURS[k]);
          ctx.say(hello);
        }
      }
    ];
  }
  function lookIn(id, text, open) {
    return [
      { if: 'solved:coolant', do: 'clue:handles', say: text + '\n(*' + open + '* to wake ' + (id === 'caspian' ? 'him' : 'her') + '.)' },
      { do: 'clue:handles', say: text + '\nThe thaw bench would have to be primed before you could wake anybody. (*Use thaw bench*.)' }
    ];
  }

  S.scripts = {
    // ------------------------------------------------ chapter 0 and 1: the garden
    saw_osric: [{
      do: 'set:saw clue:person:osric sfx:hush ch:1',
      say: 'You put your hands round your eyes and look.\nThe garden is white. It’s all there: the paths, the beds, the old apple tree with every leaf on it, and every leaf is glass. Over it, where there ought to be a roof, eight steel petals stand open, and there are stars.\nThere’s a mast under the tree, and at the foot of it, in a wicker chair, a man is sitting, in a good blue jacket with a mend at the elbow. He has a sheet of paper in one hand. His mouth is a little open. He looks as though he’s got to the middle of a word.\n@juniper: Is he there?\nYou say that he’s there.\n@juniper: Is he only late?\nYou tell it no.'
    }],
    osric: [{
      do: 'set:osric_seen',
      say: 'You go across the white grass to him. It rings at every step, and you wish that it wouldn’t.\nHe’s sitting back against the mast with his feet crossed. There’s frost in his beard, and his glasses are on the end of their cord. He was a big man, and he’s left room beside him on the grass, as if somebody might come and sit down. He looks like a person who’s waiting for you to catch up.\nThere’s a steel watch on his wrist. In his other hand, between finger and thumb, he’s holding up a sheet of paper.\nYou had thought about what you’d say to him. You’d thought about it for years. You say, “Good morning. I’m Ten.”\n@juniper: I’ve never been in here before when he wasn’t talking.'
    }],
    cover: [
      { if: 'covered', say: 'He’s tucked in. You straighten one corner.' },
      { if: 'ch>=3', do: 'take:blanket set:covered', say: 'You put it round him again,{fx:cloth} with the red stitch at his shoulder, and tuck it in down both sides. You do it the way it was done for you. It seems to be the way it’s done on this ship.' },
      { do: 'take:blanket set:covered set:osric_seen', say: 'You shake out the gray blanket,{fx:cloth} and put it round his shoulders, and tuck it in. He’d warmed it for you. You’re giving it back a bit late.\n@juniper: He isn’t cold. I’ve looked it up. He isn’t anything.\n@juniper: Thank you, though.' }
    ],
    thaw: [
      { if: 'solved:roof', say: 'You’ve only a spoonful left, and the roof is shut.' },
      { if: 'thawed', do: 'puzzle:roof', say: 'It’s thawed. The crank’s on the left.' },
      { if: '!has:flask', say: 'It wants something hot. There was a flask of soup in the wake room.' },
      { if: 'ch=0', say: 'You don’t know yet that you want it open. Look through the window first.' },
      { do: 'set:thawed sfx:splash puzzle:roof', say: 'You unscrew the cup, and pour a quart of leek and potato soup over an iron box, slowly, so as not to miss any of it.\n“Sorry,” you say, to the leeks.\nThe frost goes gray, and slides off in sheets, and the lid drops open, steaming. On the left is the crank. At the top right is the big wheel that shuts the roof. In between there are pegs, and no wheels: they’re in a tray underneath, as they should be, so that nobody can move the roof of a garden by leaning on something.' }
    ],
    // ------------------------------------------------ chapter 2
    cutmark: [
      { if: 'markcut solved:wall', say: 'A door, ajar. It’s a bit crooked. You find that you don’t want to change it.' },
      { if: 'markcut', do: 'puzzle:wall', say: 'The lamp is still holding its light flat against the wall for you.' },
      { if: 'ch<=1', say: 'It ought to be your turn today. It can wait an hour.' },
      { if: '!has:chisel', say: 'There’s room for a tenth. The chisel is on the ledge, under the marks. (*Take chisel*.)' },
      { do: 'set:markcut sfx:step puzzle:wall', say: 'You’ve had eighty-eight years to think what it should be, and you knew the first day. You cut a small door. You cut it standing ajar, because a door that’s shut is only some more wall.\nYou blow the dust off. Ten.\nJuniper brings the lamp in along the rail and lays the light flat against the wood, so that you can both admire it, and every scratch in two centuries of varnish stands up at once.\n@juniper: Oh. That’s interesting. I’ve only ever seen this wall from above.' }
    ],
    glock: [
      { if: 'clue:tune', say: 'You play it again. E, G, A, G, E, D, E, C.{fx:chime} It’s very hard to stop after seven.' },
      { do: 'clue:tune sfx:chime', say: 'Somebody has chalked numbers on the bars, for people too small to read music: 3, 5, 6, 5, 3, 2, 3, 1. You play them, slowly.\nBy the third one you know what it is. It came out of the speakers every evening of your life until you were twenty-eight, and wherever you were, you sat down. It’s the tune that came before the story.\nE, G, A, G, E, D, E, C. Eight notes, for eight o’clock.\n@juniper: Again, please.' }
    ],
    notyet: [{
      do: function (ctx) {
        var St = ctx.S, left = [];
        if (!St.solved.film) left.push('last night’s film to look at, in the workshop');
        if (St.solved.film && !St.clues.switch) left.push('something clipped to the spine camera');
        if (!St.clues.consent) left.push('a brass plate to read, in the memory core');
        if (!St.solved.wall) left.push('your own mark to cut, in the galley');
        if (!St.flags.covered) left.push('Osric, out there in the garden, without a blanket');
        ctx.say('You sit down on the edge of the bunk, and get up again. You couldn’t sleep yet. There’s ' + left.join('; and there’s ') + '.');
      }
    }],
    sleep: [{
      do: 'set:bellnight give:blanket clr:covered ch:3',
      say: 'You lie down in your clothes in the dent that he left. It’s much too big for you. The cold comes up through the mattress, and you pull the quilt over your ears.\n@juniper: I’ll put the lights down. I’ll be here.\n@juniper: I’d say that there’s nothing to be afraid of, but I haven’t finished checking.\nYou didn’t think that you would sleep, and you do. Some time in the dark, a long way off, a bicycle bell rings, once. You nearly get up and see who it is.'
    }],
    // ------------------------------------------------ chapter 3: the front row
    look5: lookIn('bexley', 'Cradle Five. BEXLEY TAN, says the brass plate, and somebody has added, with a punch: ENGINEER. KNOCK FIRST. Through the frost there’s a small square face, scowling in its sleep.\nThe strip across the lid is whole. It’s in Osric’s hand, and it isn’t the date you expected.', 'Open cradle five'),
    look6: lookIn('imogen', 'Cradle Six. DR. IMOGEN SATO. She’s lying exactly in the middle of it, with her arms straight, like a pencil in a box.\nThe strip across the lid is whole. It’s been pricked all over with a pin.', 'Open cradle six'),
    look7: lookIn('caspian', 'Cradle Seven. CASPIAN REYES. He’s smiling. You look at him for a while, and the smile doesn’t get any closer to being asleep than he does to waking up.\nThe strip across the lid is whole. There’s a leaf stuck down under it.', 'Open cradle seven'),
    look8: lookIn('lettie', 'Cradle Eight. LETTIE ODUYA. There’s earth under her fingernails. It’s been there for ten years, and it looks as if she’d meant it to be.\nThe strip across the lid is whole, and there’s something pressed under it, the color of tea.', 'Open cradle eight'),
    wake5: waking('bexley', 'strip5', 'The lid goes up, and she sits up with it, as though somebody had dropped something.\n@bexley: Did the duck get home?\nYou say that you don’t know anything about a duck. You say good morning again.\n@bexley: You’re not him. Where is he?\nShe looks at your face, and doesn’t ask twice. She puts her feet on the floor, and has a look at the hinge of the lid, and works it back and forth a couple of times.\n@bexley: I’ll be in the workshop.'),
    wake6: waking('imogen', 'strip6', 'She opens her eyes, and finds her own pulse before she finds you.\n@imogen: State the time, please, and your name, and whether anybody is bleeding.\nYou tell her the time, and your name. You say that nobody is bleeding.\n@imogen: Then who has died? Nobody wakes a doctor the short way for a headache.\nYou tell her. She goes on holding her own wrist for a while after she must have finished counting.\n@imogen: I should like to see him before I see anybody else. After that I shall be in the infirmary.'),
    wake7: waking('caspian', 'strip7', 'His eyes open, and they go straight past you, up the Hall, toward the north.\n@caspian: Is it still there?\nYou ask him what.\n@caspian: What? The ship! Are we still on a ship? We are! Isn’t that nice? Good morning, good morning, who are you? Is that soup?\nHe’s on his feet before you can tell him that it isn’t. He sets off up the spine toward the bow, talking. You can hear him the whole way. He gets slower as he gets nearer to it.'),
    wake8: waking('lettie', 'strip8', '@lettie: Give me a minute. Do I look a fright?\nHer eyes are still shut. She’s smiling, and patting her hair. Then she opens them.\n@lettie: Oh. You’re not him.\nYou say who you are. Then you have to say the rest of it, because she’s looking at the blanket over your arm and working out who ought to be holding it. You tell her about Osric. You tell her about the garden.\nShe doesn’t make a sound. She’s got hold of your sleeve. After a time she lets go of it, and smooths out the creases.\n@lettie: Well. Is anybody *watering* it?'),
    madefor: [
      { if: 'clue:madefor', say: '@bexley: Two clips and a thumb switch. Eleven springs. I did the corners by hand.' },
      { do: 'clue:madefor', say: 'You hold it out on the flat of your hand. Bexley doesn’t take it. She puts one finger on it, and turns it round until the wrench in the corner is the right way up.\n@bexley: I made it. Fifty-one. For the captain.\n@bexley: She said that a person ought to be able to walk down her own corridor without it going in a book. Twenty minutes, round and round. I thought that it was the saddest thing anybody had ever asked me for. So I made it nice.\nShe takes her finger away.\n@bexley: She’s been asleep for forty years. So who’s had it?' }
    ],
    stubtold: [
      { if: 'page_told', say: '@imogen: It is back in the book, where it belongs.' },
      { do: 'give:cutpage clue:cutpage clue:stub set:page_told sfx:paper', say: 'You say that the numbers go from 211 to 213.\nDr. Sato doesn’t move. Then she takes her thumb off the edge of the book. She unbuttons the white coat, and from an inside pocket, on the left, she takes a sheet of paper, folded very small, and she gives it to you.\n@imogen: I cut it out. I have altered a medical record once in my life, and that is the once.\n@imogen: I thought that I was ill, you see. I thought that if I wrote it down, somebody would have to do something about it, and there was nobody there but me.\n(*Read missing page*.)' }
    ],
    letterstold: [
      { if: 'let_true', say: '@lettie: I’m on June. Hush.' },
      { do: 'take:letters give:lastletter set:let_true sfx:paper', say: 'You hold out the bundle. She doesn’t take it. She reads the top one, and lifts it with a muddy finger and reads the next, and the next. They all say the same thing.\n@lettie: That’s his L. He always would put a tail on it, like a cat.\nShe sits down on the edge of the bean bed, with the whole hundred and twenty in her lap. She undoes the string, and winds it up, and puts it in her pocket.\n@lettie: I told you I hardly knew him. Well, I didn’t. It was nine days. It was nine days, petal, and then every day since.\nShe finds the bottom one, the last, and looks at the date on it, and gives it to you without opening it.\n@lettie: You read that. I’m going to start at the beginning. And I’m only lending it to you.' }
    ],
    mirrors: MIRRORS,
    // ------------------------------------------------ chapter 4
    breaks: [
      { if: 'caspian_true', say: '@caspian: Put it on the glass. I’m not going to turn round.' },
      { do: 'give:tracing give:note clue:note clue:red set:caspian_true sfx:paper', say: 'He’s in the chair, with his back to the window and both hands flat on his knees. He isn’t smiling. It makes him look like somebody else, and you think that you’d have liked this one better.\n@caspian: Gone. He just *said* it, didn’t he? As if it was the next thing in the story.\nYou wait.\n@caspian: In April of 2363 I looked out of that window, and it was red. I looked for three nights. I thought it was the glass. I cleaned the glass. Then I wrote to the captain, and I pushed it through her door, like a child writing to the moon. And nine days later I came up here, and it was pinned to the telescope. *Noted. Say nothing.*\n@caspian: So I said nothing. I’m good at talking. You’d be surprised how much nothing you can say.\nHe takes a wallet out of the flight jacket, and out of the wallet a square of cream paper. Then he pulls open the drawer of the chart table, without looking at it, and holds out a sheet of tracing film.\n@caspian: That’s where everything was when we left. Hold it up to the window, and you’ll see for yourself. I’m not going to turn round.' }
    ],
    overlay: [
      { if: 'solved:chart', say: 'You don’t need to do it again. It isn’t going to come out differently. Caspian tried that for eight years.' },
      { if: '!has:tracing', say: 'Stars, from the deck to over your head. You’d want something to hold up against them.' },
      { if: '!in:bow', say: 'It wants the bow window behind it.' },
      { do: 'puzzle:chart', say: 'You flatten the film against the cold glass. Behind it are the stars as they are tonight, and on it are the stars as they used to be, with one of them in gold. It’s crooked. It has to go on exactly.' }
    ],
    breakwax: [
      { if: 'one_open', say: 'It’s open. There’s nobody in it.' },
      { if: 'ch<=2', say: 'You put a hand on the cold brass, and take it away again. There’s gold wax across that lid, and a hundred and twenty years of birthdays.' },
      { if: '!solved:silence', say: 'There’s gold wax across the lid, with a sun pressed in it. You’d need a reason that you could say out loud, and you haven’t got one. Not yet.' },
      { if: '!has:chisel', say: 'You’ve got your reason. You need something to break the wax with. The mark chisel, from the ledge in the galley, would do.' },
      { do: 'give:wax clue:empty set:one_open sfx:unlock ch:5', say: 'You go up the three steps, which are worn in the middle by small feet, and you kneel down on the top one. You put the chisel under the edge of the gold sun.\nIt ought to crack. It’s forty years old. It peels, like the rind off a cheese, and half of it comes away in your hand.\n@juniper: The log says…\nYou lift the lid.' }
    ],
    // ------------------------------------------------ chapter 5
    post: [
      { if: 'posted', say: 'It’s gone. Somebody has it.' },
      { if: '!has:wax|ch<=4', say: 'You’ve nothing to leave word with.' },
      { do: 'take:wax set:posted sfx:slide', say: 'You hold the half sun by its edge, gold side up, and push it through the slot. You listen for it to drop.\nIt doesn’t drop. It’s taken out of your fingers, from the other side, quite gently.\nThe flap closes. Nothing happens for about as long as it would take a person to read a short letter, and sit down.\nThen, in the gray paint of the door, one after another, ten little studs of glass light up.{fx:console}' }
    ],
    meets: [{
      do: 'set:met_sol clue:person:ingrid sfx:hush',
      say: 'She’s been standing just behind the door. She takes one step back, to let you in.\nShe’s smaller than you thought. You’ve only ever seen her lying down, and you were seven. She looks at you for some time, and mostly at your teeth.\n@ingrid: *Seven. I can whistle.*\nYou can’t think of anything to say to that.\n@ingrid: It’s what you put. Page forty, I think. You’d lost both the front ones, so I thought that it was ambitious.\nShe’s holding the door for you. There’s a gold sun on her cuff, with one short ray, and her hand is perfectly steady.\n@ingrid: Do come in. Mind the step. I’m Ingrid Sol. I’m afraid that I’ve killed your friend.'
    }],
    told: [{
      do: 'give:beads give:ventkey clue:confession set:gathered',
      say: 'You say it all the way through, from the beginning, and she listens to it standing up. She only stops you once, at a name, and then she nods, and you go on.\n@ingrid: Yes. Thank you. I don’t think that I could have got it in order.\nShe turns the brass key in the desk the wrong way, and lifts it out, and puts it in your hand. Then she opens a drawer, and takes out something rolled in a clean handkerchief: a thread of glass beads, as long as your palm. You don’t have to count them.\n@ingrid: Those are Juniper’s. I was only looking after them. I’ve given it back its orders, too. I read them out one at a time, and it said “Thank you, Captain” to every one.\n@ingrid: And that’s yours. It’s your watch, Ten. I outrank everybody aboard, and I’ve never once been in charge of the ship. Caretakers are.\nShe goes past you to the door, and stops there with her toes on the sill, the way you’d stop at the edge of cold water. All down the spine the lamps are lit. At the far end, somebody has put a kettle on.\n@ingrid: I suppose that they had better see me.'
    }],
    string: [
      { if: '!has:beads', say: 'You haven’t got anything to string.' },
      { if: '!in:core', say: 'They go back on their thread, in the memory core, below the spine and past the air plant.' },
      { if: '!clue:tune', do: 'clue:chimes', say: 'The case is shut. A card by the chimes says that every day is filed under a tune, and this one is filed under OSRIC AT EIGHT. You’ll need the eight notes that came before the story. They’re chalked on the glockenspiel in the schoolroom, and written inside the exercise book on Osric’s shelf.' },
      { do: 'clue:chimes puzzle:core', say: 'You hold the beads up to the case. Every thread in the room leans over to look.' }
    ],
    keepbeads: [
      { if: '!has:beads', say: 'You may put in whatever you like. You haven’t got anything for it just now.' },
      { do: 'take:beads set:kept sfx:drawer', say: 'You find a clean envelope, and put the beads in it, and write on the front: JUNIPER. YOURS WHEN YOU WANT IT. Then you stand it right at the front of the drawer.\n@juniper: I may only take out what’s mine.\nYou say that it is.\nJuniper bends down and reads the envelope. It reads it several times.\n@juniper: Nobody’s ever written to me before. I’m going to enjoy not opening it for a while.' }
    ],
    bed: BUNK,
    sit: [
      { if: 'has:beads', say: 'You put your hand in your pocket, and there are forty-one beads in it. Juniper isn’t looking at them, so hard that you notice.\nThat first. (String them back in the memory core, or leave them for later in the letter drawer, in the watch cabin.)' },
      { if: 'deciding', say: 'You’re sitting in it. They’re all waiting.' },
      { do: 'set:deciding', say: 'You sit down at the head of the table. Somebody puts a bowl in front of you. It’s leek and potato. It wants salt.\nNobody says so.\nIt’s your ship, for ten years. There are four thousand people asleep aboard it who think that they know where they’re going.' }
    ]
  };

  // ================================================================ TRIGGERS
  // What is typed to the lamp in the chat is answered by the same rules that answer when you ask out loud.
  function topicFor(game, text) {
    var npc = S.npcs.juniper, words = ' ' + String(text || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ') + ' ', best = null, score = 0;
    Object.keys(npc.topics).forEach(function (k) {
      var tp = npc.topics[k];
      if (tp.if && !game.cond('A', tp.if)) return;
      String(tp.nouns || '').split(',').concat([tp.label || '']).forEach(function (n) {
        n = ' ' + n.trim().toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ') + ' ';
        if (n.length > 3 && words.indexOf(n) >= 0 && n.length > score) { score = n.length; best = k; }
      });
    });
    return best;
  }
  function ruleFor(game, k) {
    var rules = S.npcs.juniper.topics[k].rules || [];
    for (var i = 0; i < rules.length; i++) if (!rules[i].if || game.cond('A', rules[i].if)) return rules[i];
    return null;
  }
  function lastChat(game) {
    var l = game.msgsFor('B');
    for (var i = l.length - 1; i >= 0; i--) if (l[i].k === 'chat' && l[i].by === 'A') return l[i].text;
    return '';
  }
  function reply(game) {
    var k = topicFor(game, lastChat(game)), r = k && ruleFor(game, k);
    var say = r ? String(r.say).split('\n').filter(function (l) { return /^@juniper:/.test(l); }).map(function (l) { return l.replace(/^@juniper:\s*/, '').replace(/\*/g, ''); }).join(' ') : '';
    if (say) return { type: 'chat', text: say.slice(0, 480), re: k };
    return { type: 'chat', text: 'I have read that twice, and I don’t know what to tell you. Would you ask me out loud? I’m better with a face.', re: '-' };
  }
  function isChat(St, ctx, by) { var ev = ctx && ctx.ev; return !!ev && ev.type === 'chat' && ctx.me === by && (St.counts['chat' + by] || 0) !== ev.n; }

  S.triggers = [
    // Juniper keeps up with you without being announced at every door
    {
      id: 'j_follow', who: 'A', repeat: true,
      if: function (St) { return (St.counts.j_at || 0) !== ROOMS.indexOf(St.p.A.room) + 1; },
      do: function (ctx) { ctx.S.counts.j_at = ROOMS.indexOf(ctx.S.p.A.room) + 1; ctx.npcNow = ctx.g._npcSnapshot(); }
    },
    {
      id: 'chat_in', who: 'A', repeat: true, if: function (St, ctx) { return isChat(St, ctx, 'A'); },
      do: function (ctx) { ctx.S.counts.chatA = ctx.ev.n; ctx.S.counts.heard = (ctx.S.counts.heard || 0) + 1; }
    },
    {
      id: 'chat_out', who: 'B', repeat: true, if: function (St, ctx) { return isChat(St, ctx, 'B') && !!ctx.ev.re; },
      do: function (ctx) {
        var St = ctx.S, k = ctx.ev.re, r = S.npcs.juniper.topics[k] ? ruleFor(ctx.g, k) : null;
        St.counts.chatB = ctx.ev.n; St.counts.answered = St.counts.heard || 0;
        if (!r) return;
        St.flags['asked:juniper:' + k] = 1; St.pf.A['asked:juniper:' + k] = 1;
        if (!r.do) return;
        ctx.me = 'A'; ctx.them = 'B';
        try { ctx.act(r.do); } finally { ctx.me = 'B'; ctx.them = 'A'; }
      }
    },
    // the first time you walk into the galley, there he is
    {
      id: 't_amber', who: 'A', if: 'in:galley ch=1 !clue:spoons',
      say: '@juniper: It’s the handover recorder. It’s only the recorder. I ought to have said so in the corridor.\n@juniper: I turned it on this morning, because it was quiet in here. It stuck. I could have stopped it. I’ve noticed that I haven’t.'
    },
    // chapter 1: when the watch, the siren, the door and the bowl are all in your head
    {
      id: 't_night', who: 'A', if: 'ch=1 clue:watch clue:alarm clue:gardendoor clue:spoons !theory:night', do: 'theory:night',
      say: 'A watch, a siren, a door, and a second spoon. They’ve been going round in your head, and just now they all stopped in the same place.\nYou could say what happened here last night. You could at least say *when*.'
    },
    // chapter 2: somebody has come back for the switch
    {
      id: 't_dark', who: 'A', if: 'ch=2 solved:film in:spine !held:loopswitch !dark_done', do: 'set:dark_done sfx:click',
      say: 'And the lights go out.\nThey don’t go all at once. They start at the bow, two hundred meters off, and they come toward you, one lamp at a time, click, click, click, until it’s the one over your head.\n@juniper: I’m not doing that.\nYou stand quite still. You can hear thirty fans. You can hear your own heart. Then the air moves against your face, and something goes by you, very close, soft and quick, and away up the corridor. It’s feet. They’re bare, and they’re running.\n@juniper: Are you still there? Please say something. I’m only getting one of you.\nThe lamps come back on. There’s nobody in the whole length of the spine. Over the garden lock, the camera’s cable is swinging.'
    },
    // chapter 4: four ways of not saying
    {
      id: 't_silence', who: 'A', if: 'ch=4 clue:dead clue:note clue:consent clue:cannot clue:logsays clue:orders clue:keyed !theory:silence', do: 'theory:silence',
      say: 'You look at Juniper, and Juniper looks at you, with its eyebrows up, like somebody holding a door open with their foot because their hands are full.\nIt hasn’t told you one lie. It’s told you exactly how it isn’t telling you. You think you could write it down.'
    },
    // chapter 5: she has answered everything
    {
      id: 't_truth', who: 'A', if: 'ch=5 clue:hesaid clue:forty clue:flare clue:onesentence clue:itasked !theory:truth', do: 'theory:truth',
      say: 'She doesn’t say anything else. She’s answered it all, in the order that you asked, and never once made it sound better than it was.\nBut she’s told it in pieces, and she’s had it by herself for forty years. Somebody ought to say it back to her, in one go, from the beginning.'
    }
  ];

  // ================================================================ GOALS
  S.goals = [
    { id: 'g_tune', if: 'ch=0', text: 'Find out who’s talking behind the hiss: the speaker, on the wall of the wake room.', done: 'solved:tune' },
    { id: 'g_air', if: 'ch=0 solved:tune', text: 'Do the sum that Osric left for you: weigh the ship’s air on the brass balance, in the wake room.', done: 'solved:air' },
    { id: 'g_find', if: 'ch=0 solved:air', text: 'Find Osric Vance. He’s usually in the garden: go through the Hall and up the spine to the garden lock, and look through the round window.', done: 'saw' },
    // 1
    { id: 'g_roof', if: 'ch=1', text: 'Shut the garden’s roof, by hand, from the garden lock. The gear case is frozen: pour something hot on it.', done: 'solved:roof' },
    { id: 'g_osric', if: 'ch=1 solved:roof', text: 'Go in to Osric, in the garden. Find out when it happened, whether he was warned, and whether he could have got out.', done: 'clue:watch clue:alarm clue:gardendoor' },
    { id: 'g_cover', if: 'osric_seen ch<=2', text: 'Put the gray blanket round Osric, in the garden.', done: 'covered' },
    { id: 'g_supper', if: 'ch=1 solved:roof', text: 'See how he spent his last evening: look at the supper things in the galley, and play the last recording.', done: 'clue:spoons' },
    { id: 'g_night', if: 'theory:night', text: 'Work out the last night. (It’s in your Notes, under “Work it out.”)', done: 'solved:night' },
    // 2
    { id: 'g_thread', if: 'ch=2', text: 'See what’s been taken from Juniper: look at the cut thread, and read the brass plate, in the memory core, below the spine.', done: 'clue:minutes clue:consent' },
    { id: 'g_film', if: 'ch=2', text: 'See who went by in the night: run last night’s film, in the workshop, below the spine.', done: 'solved:film' },
    { id: 'g_camera', if: 'ch=2 solved:film', text: 'Somebody has been at the spine camera. Go and see what’s on its cable.', done: 'clue:switch' },
    { id: 'g_mark', if: 'ch=2', text: 'Cut your own mark in the galley wall, as every caretaker does on the first day.', done: 'solved:wall' },
    { id: 'g_sleep', if: 'ch=2 solved:film clue:switch clue:consent solved:wall covered', text: 'It’s late. Lie down in the bunk, in the watch cabin.', done: 'ch>=3' },
    // 3
    { id: 'g_foot', if: 'ch=3', text: 'Somebody was in the cabin with you in the night. Look at the bare footprint, by the bunk.', done: 'clue:footprint' },
    { id: 'g_row', if: 'ch=3', text: 'See whether anybody in the front row has been up: look along the seven cradles, in the Hall of Sleepers.', done: 'frontrow' },
    { id: 'g_bench', if: 'ch=3 frontrow', text: 'Prime the thaw bench, in the Hall of Sleepers, so that you can wake somebody and ask.', done: 'solved:coolant' },
    { id: 'g_wake', if: 'ch=3 solved:coolant', text: 'Wake the four in the front row, in any order: Bexley Tan, Dr. Imogen Sato, Caspian Reyes and Lettie Oduya.', done: 'count:up>=4' },
    { id: 'g_bexley', if: 'ch=3 up_bexley', text: 'Ask Bexley, in the workshop, about the brass switch, and about the vent panel in the garden lock.', done: 'clue:madefor panel_on' },
    { id: 'g_panel', if: 'ch=3 panel_on', text: 'Give the vent panel its picture back, in the garden lock.', done: 'solved:panel' },
    { id: 'g_log', if: 'ch=3 up_imogen', text: 'Read the medical log, in the infirmary, and ask Imogen about what isn’t in it.', done: 'page_told' },
    { id: 'g_sheet', if: 'ch=3 page_told', text: 'Fill in Imogen’s handover sheet, in the infirmary, when all four of them are up and can be asked.', done: 'solved:rota' },
    { id: 'g_letters', if: 'ch=3 up_lettie', text: 'Ask Lettie, in the garden, about Osric. Then take her the bundle that’s in the letter drawer, in the watch cabin.', done: 'let_true' },
    { id: 'g_relay', if: 'ch=3 let_true', text: 'Hear the last thing that Osric said: set the sun mirrors, in the garden. It wants the vent panel mended, Imogen’s key, and a small round mirror from Osric’s shelf.', done: 'solved:relay' },
    // 4
    { id: 'g_caspian', if: 'ch=4', text: 'Talk to Caspian Reyes, at the bow window.', done: 'caspian_true' },
    { id: 'g_chart', if: 'ch=4 caspian_true', text: 'Hold the star tracing up against the bow window.', done: 'solved:chart' },
    { id: 'g_asks', if: 'ch=4 solved:chart', text: 'Ask Juniper about the second spoon, about Captain Sol, and about orders. Listen to how it doesn’t answer.', done: 'clue:cannot clue:logsays clue:orders' },
    { id: 'g_silence', if: 'theory:silence', text: 'Work out what Juniper’s silences mean. (It’s in your Notes, under “Work it out.”)', done: 'solved:silence' },
    { id: 'g_break', if: 'ch=4 solved:silence', text: 'Break the gold wax on the Captain’s Glass, in the Hall of Sleepers, with the mark chisel.', done: 'one_open' },
    // 5
    { id: 'g_post', if: 'ch=5', text: 'Leave word for the captain: put her wax sun through the letter slot, by the bow window.', done: 'posted' },
    { id: 'g_door', if: 'ch=5 posted', text: 'Open the captain’s door, by the bow window. You’ve seen that pattern of lights before, in the schoolroom.', done: 'solved:door' },
    { id: 'g_ingrid', if: 'ch=5 solved:door', text: 'Go in to Ingrid Sol, and ask her about supper, the forty seconds, Vesper, why she told nobody, and what she did to Juniper.', done: 'theory:truth' },
    { id: 'g_truth', if: 'theory:truth', text: 'Say it back to her: work out what happened. (It’s in your Notes, under “Work it out.”)', done: 'solved:truth' },
    { id: 'g_beads', if: 'gathered', text: 'Juniper’s forty-one minutes are in your pocket. String them back, in the memory core; or leave them for later, in the letter drawer in the watch cabin.', done: 'remembers|kept' },
    { id: 'g_place', if: 'gathered remembers|kept', text: 'They’re waiting for you in the galley. Ask any of them what the sleepers are owed, and then take your place at the table.', done: 'deciding' },
    { id: 'g_choose', if: 'deciding', text: 'Decide what four thousand people are owed.', done: 'ended' }
  ];

  // ================================================================ HINTS (three tiers: a nudge, a clearer one, and the exact thing to do)
  var ROTA_SAID = '2351: Bexley in the workshop, Imogen in the infirmary. 2361: Imogen and Caspian in the galley. 2371: Caspian in the workshop, Lettie in the garden. 2381: Lettie in the garden, Osric in the galley.';
  function wakeHint(id, n, name) {
    return { id: 'h_up_' + id, if: 'ch=3 !up_' + id, tiers: ['There’s still somebody in the front row whom you haven’t asked.', name + ' lived alone on this ship for ten years. If you live alone in a house for ten years, you know its noises.', '*Go to the Hall of Sleepers*, then *open cradle ' + n + '*.'] };
  }
  function askHint(id, clue, nudge, clearer, cmd) { return { id: id, if: 'ch=5 !clue:' + clue, tiers: [nudge, clearer, '*Go to the captain’s cabin*, then *' + cmd + '*.'] }; }
  S.hints = [
    // 0
    { id: 'h_tune', if: 'ch=0 !solved:tune', tiers: ['Somebody is trying to talk to you. The sound’s coming out of the wall.', 'The speaker has three knobs beside it. Turn them until the thin green line lies along the gold one.', '*Examine speaker*. Pitch 3, strength about two thirds of the way up, timing about a third of the way along.'] },
    { id: 'h_air', if: 'ch=0 !solved:air', tiers: ['Osric left you a pair of scales, with a label on. He wanted you to check something for yourself.', 'The gauge says fifty-one. You’re one of the 23s, and the sleepers are the 5. See what else it takes.', '*Use brass balance*. Put in 23, and 23, and 5. Leave the garden’s 8 in the box.'] },
    { id: 'h_find', if: 'ch=0', tiers: ['Where does a man go every day for ten years, on a ship with one garden?', 'Through the Hall, up the spine, and east. There’s a lock before the garden, with a window in it.', '*Go to the garden lock*, then *look through round window*.'] },
    // 1
    { id: 'h_flask', if: 'ch=1 !solved:roof !thawed !has:flask', tiers: ['The gear case is frozen shut. It wants something hot poured over it.', 'You were left something hot this morning, by the chair in the wake room.', '*Go to the wake room*, *take flask*, *go to the garden lock*, then *use flask on gear case*.'] },
    { id: 'h_thaw', if: 'ch=1 !solved:roof !thawed', tiers: ['The gear case is frozen shut. It wants something hot poured over it.', 'You’re carrying a flask of hot soup. He’d have understood.', '*Go to the garden lock*, then *use flask on gear case*.'] },
    { id: 'h_roof', if: 'ch=1 !solved:roof', tiers: ['Each wheel turns the next one the other way round. Which way does the roof’s arrow point?', 'The short way along the bottom turns the roof the wrong way. Go over the top, with all four wheels.', '*Go to the garden lock*, then *examine gear case*. From the crank, over the top: the second smallest wheel, then the two big ones, then the smallest, touching the roof wheel.'] },
    { id: 'h_watch', if: 'ch=1 !clue:watch', tiers: ['You can go in to him now.', 'He’s in his chair, at the foot of the mast. When you’ve looked at him, look at his wrist.', '*Go to the garden*, *examine Osric*, then *take Osric’s watch*.'] },
    { id: 'h_siren', if: 'ch=1 !clue:alarm', tiers: ['Did he have any warning?', 'There’s something red on a post, among the beds, and there’s a plate on it.', '*Go to the garden*, then *examine siren*.'] },
    { id: 'h_gdoor', if: 'ch=1 !clue:gardendoor', tiers: ['Could he have got out?', 'Look at the garden door from his side, and count the steps from the mast.', '*Go to the garden*, then *examine garden door*.'] },
    { id: 'h_spoons', if: 'ch=1 !clue:spoons', tiers: ['He had his supper before he went out to the garden. You can find out how it was.', 'The galley’s west off the spine. The recorder there has ten years of him on it, and the last spool is last night’s.', '*Go to the galley*, then *play handover recorder*.'] },
    { id: 'h_night', if: 'ch=1', tiers: ['You know when it was, and whether he was warned, and whether he could have walked out.', 'Open “The last night,” in your Notes. Each gap is something that you’ve seen for yourself.', 'Thirteen minutes past three; forty seconds’ warning; opened at a push; stayed at the mast; somebody who didn’t say a word.'] },
    // 2
    { id: 'h_dark', if: 'ch=2 solved:film !clue:switch', tiers: ['Somebody stood underneath that camera, and reached up.', 'The camera’s in the spine, over the garden lock. See what’s on its cable.', '*Go to the spine*, then *examine spine camera*.'] },
    { id: 'h_thread', if: 'ch=2 !clue:minutes|!clue:consent', tiers: ['Juniper has asked you to look at something that isn’t there.', 'Its memory is below: down the hatch in the spine, and west of the air plant. Look at the newest thread, and at the plate beside it.', '*Go to the memory core*, *examine cut thread*, then *read brass plate*.'] },
    { id: 'h_film', if: 'ch=2 !solved:film', tiers: ['The ship’s cameras write to film, because film can’t be argued with.', 'The viewer’s in the workshop, east of the air plant. Keep your eye on the bicycle’s front wheel, and look into the corner mirror.', '*Go to the workshop*, then *use film viewer*. Tap the corner mirror at 03:04. Then go on to 03:06, and press “This is the first wrong one.”'] },
    { id: 'h_chisel', if: 'ch=2 !markcut !has:chisel', tiers: ['There’s one thing that every caretaker does on the first day, and you haven’t.', 'There’s room for a tenth mark on the galley wall, and a chisel on the ledge under it.', '*Go to the galley*, *take mark chisel*, then *use mark chisel on caretakers’ marks*.'] },
    { id: 'h_mark', if: 'ch=2 !markcut', tiers: ['There’s one thing that every caretaker does on the first day, and you haven’t.', 'You’ve got the chisel. The wall’s in the galley.', '*Go to the galley*, then *use mark chisel on caretakers’ marks*.'] },
    { id: 'h_wall', if: 'ch=2 !solved:wall', tiers: ['A low light shows up things that weren’t meant to be seen.', 'The first five marks each have a gilded sun, up and to the right. Look in the same place beside the others.', '*Go to the galley*, then *examine caretakers’ marks*. Mark the scratches above and to the right of the eye, the compass, the leaf and the book.'] },
    { id: 'h_blanket', if: 'ch=2 !covered !has:blanket', tiers: ['Osric is still sitting out there in his good jacket.', 'There’s a gray blanket in the wake room, folded, where he left it for you.', '*Go to the wake room*, *take gray blanket*, *go to the garden*, then *use gray blanket on Osric*.'] },
    { id: 'h_cover', if: 'ch=2 !covered', tiers: ['Osric is still sitting out there in his good jacket.', 'You’re carrying a gray blanket that was warmed for somebody.', '*Go to the garden*, then *use gray blanket on Osric*.'] },
    { id: 'h_sleep', if: 'ch=2', tiers: ['You’ve been up all day, after eighty-eight years.', 'There’s a bunk in the watch cabin, north of the galley.', '*Go to the watch cabin*, then *use bunk*.'] },
    // 3
    { id: 'h_foot', if: 'ch=3 !clue:footprint !frontrow', tiers: ['You weren’t alone in here.', 'There’s the print of a foot in the frost, by the bunk, and it’s going.', '*Go to the watch cabin*, then *examine bare footprint*.'] },
    { id: 'h_row', if: 'ch=3 !frontrow', tiers: ['Somebody aboard has bare feet, and can get out of bed without being helped.', 'Only the front row of cradles opens from the inside. See if any of them has been opened.', '*Go to the Hall of Sleepers*, then *examine front row*.'] },
    { id: 'h_bench', if: 'ch=3 !solved:coolant', tiers: ['All the seals are whole. But four people have each lived alone here for ten years, and may have heard something.', 'The thaw bench wants exactly six liters, and you’ve jars of eleven, seven and four. Six is seven less one.', '*Go to the Hall of Sleepers*, then *use thaw bench*. Eleven into seven; seven into four; four into eleven; seven into four; eleven into seven; seven into four.'] },
    { id: 'h_wake', if: 'ch=3 count:up=0', tiers: ['There are four people who know what this ship sounds like at night.', 'It costs nine nights of warmth to wake one of them. You’ll want all four before you’re done, so any of them will do to begin with.', '*Go to the Hall of Sleepers*, then *open cradle five*.'] },
    { id: 'h_switch', if: 'ch=3 up_bexley !clue:madefor', tiers: ['There’s a wrench filed in the corner of that brass switch.', 'The wrench is Bexley’s mark. Show it to her.', '*Go to the workshop*, then *show brass loop switch to Bexley*.'] },
    { id: 'h_askpanel', if: 'ch=3 up_bexley !panel_on', tiers: ['The panel in the garden lock knows who opened the roof, and can’t say.', 'Bexley built half of that wall. Ask her how you talk to it.', '*Go to the workshop*, then *ask Bexley about the vent panel*.'] },
    { id: 'h_panel', if: 'ch=3 panel_on !solved:panel', tiers: ['The panel has forgotten where things go. It still knows how many.', 'Start with the rows and the columns that are lit the whole way across. It’s something round, with rays.', '*Go to the garden lock*, then *examine vent panel*. It’s a sun, and the ray at the top right is shorter than the others.'] },
    { id: 'h_log', if: 'ch=3 up_imogen !clue:stub', tiers: ['Dr. Sato will tell you that her log is complete. Have a look for yourself.', 'It’s on its stand, in the infirmary. Look at the page numbers.', '*Go to the infirmary*, then *read medical log*.'] },
    { id: 'h_stub', if: 'ch=3 up_imogen !page_told', tiers: ['There’s a page gone from the medical log, and she knows it.', 'Ask Dr. Sato about it. She’s been waiting thirty years for somebody to count.', '*Go to the infirmary*, then *ask Imogen about the medical log*.'] },
    { id: 'h_letters', if: 'ch=3 up_lettie !let_true !held:letters', tiers: ['Lettie says that she hardly knew him. Who did she think you were, when she woke?', 'Somebody wrote a hundred and twenty letters to an L. They’re in the drawer under the bunk.', '*Go to the watch cabin*, *open letter drawer*, then *take bundle of letters*.'] },
    { id: 'h_give', if: 'ch=3 up_lettie !let_true', tiers: ['You’re carrying a hundred and twenty letters, and they aren’t to you.', 'L. is in the garden, up to her elbows in it.', '*Go to the garden*, then *give bundle of letters to Lettie*.'] },
    wakeHint('bexley', 'five', 'Bexley Tan'), wakeHint('imogen', 'six', 'Dr. Imogen Sato'), wakeHint('caspian', 'seven', 'Caspian Reyes'), wakeHint('lettie', 'eight', 'Lettie Oduya'),
    { id: 'h_rota', if: 'ch=3 !solved:rota', tiers: ['Dr. Sato has a sheet with four empty rows in it. Now there are four people to ask.', 'Begin with whoever is certain. Lettie never left her tree. Imogen sat up in the infirmary in 2351. The cups tell you who was in the galley.', '*Go to the infirmary*, then *examine handover sheet*. ' + ROTA_SAID] },
    { id: 'h_mirror', if: 'ch=3 !has:mirror', tiers: ['One of Lettie’s mirrors is cracked. You need something to put in its place.', 'It has to be small and round. Osric used to shave.', '*Go to the watch cabin*, then *take shaving mirror*.'] },
    { id: 'h_relay', if: 'ch=3', tiers: ['The mast keeps the last thing that was said into it, and you can read it with a light.', 'The light goes up the left side, along the top, down by your new mirror, across, and up again into the cup. It has to miss the tree and the bees.', '*Go to the garden*, then *use sun mirrors*. Turn the top left mirror. Stand yours on the right-hand stand, turned so that the light goes down. Turn the mirror below it, and then the last one in the top row.'] },
    // 4
    { id: 'h_breaks', if: 'ch=4 !caspian_true', tiers: ['There’s one person aboard whose whole trade is the place you’re going.', 'He’s at the bow, with his back to it.', '*Go to the bow window*, then *talk to Caspian*.'] },
    { id: 'h_chart', if: 'ch=4 !solved:chart', tiers: ['He’s given you the stars as they used to be.', 'Hold the tracing up against the window. There’s a little lamp, made of nine stars, on both of them.', '*Go to the bow window*, then *use star tracing on bow window*. Turn it until the writing’s level, and slide the little lamp up into the top left corner.'] },
    { id: 'h_cannot', if: 'ch=4 !clue:cannot', tiers: ['Somebody had supper with Osric. Have you asked who?', 'Ask Juniper. Listen to exactly how it doesn’t answer.', '*Ask Juniper about the second spoon*.'] },
    { id: 'h_logsays', if: 'ch=4 !clue:logsays', tiers: ['Somebody answered Caspian’s letter, and she was supposed to be asleep.', 'Ask Juniper where Captain Sol is, and listen to which words it uses.', '*Ask Juniper about Captain Sol*.'] },
    { id: 'h_orders', if: 'ch=4 !clue:orders', tiers: ['What could stop somebody who can’t lie from telling you the truth?', 'Ask Juniper who’s able to give it an order.', '*Ask Juniper about orders*.'] },
    { id: 'h_silence', if: 'ch=4 !solved:silence', tiers: ['It has four ways of not telling you something, and it’s been careful to use the right one each time.', 'Open “What the silences mean,” in your Notes. A caretaker can ask it; only a captain can order it.', 'It doesn’t know. Somebody has cut it out. It’s been ordered not to. It’s only repeating the log. And it’s Captain Ingrid Sol whose orders it has to keep.'] },
    { id: 'h_break', if: 'ch=4', tiers: ['The log says that Captain Sol is asleep. You could go and see.', 'There’s gold wax across her lid. You’ve a chisel that would take it off.', '*Go to the Hall of Sleepers*, then *use mark chisel on Captain’s Glass*.'] },
    // 5
    { id: 'h_post', if: 'ch=5 !posted', tiers: ['She isn’t in the Hall. There’s one room on this ship that hasn’t been opened since 2301, and somebody has oiled the letter slot.', 'LEAVE WORD FOR THE CAPTAIN HERE, it says. You’ve got something that’s hers.', '*Go to the bow window*, then *use wax sun on letter slot*.'] },
    { id: 'h_door', if: 'ch=5 !solved:door', tiers: ['Ten lights, in a pattern. You learned a rhyme about it once.', 'It’s the Lamp, from the schoolroom wall: a ring, two shoulders, the glass going in and out, and a wide flat foot. The one in the middle gets no line.', '*Go to the bow window*, then *examine captain’s door*. Top star to both shoulders; shoulder to shoulder; down each side by the outer star to the one below; those two across; each down to a corner of the foot; and the corners across.'] },
    askHint('h_hesaid', 'hesaid', 'You know that he had company for supper. Now you can ask her.', 'Ask Ingrid Sol what they talked about over the soup.', 'ask Ingrid about supper'),
    askHint('h_forty', 'forty', 'She held a key over for forty seconds.', 'Ask Ingrid Sol about the forty seconds.', 'ask Ingrid about the forty seconds'),
    askHint('h_flare', 'flare', 'She looked out of the bow window for more than an hour, in 2351.', 'Ask Ingrid Sol what she saw. The star is called Vesper.', 'ask Ingrid about Vesper'),
    askHint('h_why', 'onesentence', 'She’s known for forty years. She’s told one person.', 'Ask Ingrid Sol why. It has to do with the wall behind you.', 'ask Ingrid about why'),
    askHint('h_itasked', 'itasked', 'There’s still the matter of forty-one minutes.', 'Ask Ingrid Sol what she did to Juniper.', 'ask Ingrid about Juniper'),
    { id: 'h_truth', if: 'ch=5 !solved:truth', tiers: ['She’s told you all of it, in pieces.', 'Open “What happened,” in your Notes. Begin with what she saw from the bow, and what the wall of names had taught her.', 'Ingrid Sol; Vesper had flared, and Morrow was gone; one true sentence had already killed 212 people; everybody aboard; in their sleep, as a story; Ingrid Sol; he was sure she would let go; she was sure he would leave; Juniper; it can’t lie, and it was going to be asked.'] },
    { id: 'h_gettune', if: 'ch=5 has:beads !clue:tune', tiers: ['There’s something in your pocket that belongs to Juniper.', 'You could string the beads back where they were cut from: you’ll need the tune that came before the story, which is chalked on the glockenspiel in the schoolroom. Or you could leave them in the letter drawer, for Juniper to find.', '*Go to the schoolroom*, *play glockenspiel*, *go to the memory core*, then *use forty-one beads on cut thread*. Or *go to the watch cabin*, then *use forty-one beads on letter drawer*.'] },
    { id: 'h_beads', if: 'ch=5 has:beads', tiers: ['There’s something in your pocket that belongs to Juniper.', 'You could string the beads back where they were cut from, with the tune that came before the story. Or you could leave them in the letter drawer, for Juniper to find when it’s ready.', '*Go to the memory core*, then *use forty-one beads on cut thread*, and ring E, G, A, G, E, D, E, and the low C. Or *go to the watch cabin*, then *use forty-one beads on letter drawer*.'] },
    { id: 'h_sit', if: 'ch=5 !deciding', tiers: ['They’re all in the galley. They’ve left you a place.', 'You could ask each of them what the sleepers are owed. When you’re ready, take your place at the head of the table.', '*Go to the galley*, then *sit at your place*.'] },
    { id: 'h_choose', if: 'ch=5', tiers: ['There isn’t a wrong answer. There’s only yours.', 'Wake them and tell them; turn the ship and let them sleep; or finish the story where he stopped.', 'Choose whichever you could say to them with your face.'] },
    { id: 'any', tiers: ['Have a look round: *look*.', 'What you’re after just now is in the Notes tab, under your goals.', '*Talk to Juniper*. It’s in every room, and it would like to be asked.'] }
  ];

  // ================================================================ WORDS THAT DON'T DO MUCH, AND SAY SO NICELY
  function nameOf(ctx, o) {
    if (!o) return null;
    var e = o.t === 'item' ? S.items[o.id] : o.t === 'feat' ? S.features[o.id] : o.t === 'npc' ? S.npcs[o.id] : null;
    if (!e) return null;
    return o.t === 'npc' || /^(your|Osric|cradle|fan|.*’s (seal|letter|watch|shelf))\b/.test(e.name) ? e.name : (e.article || 'the') + ' ' + e.name;
  }
  function fun(none, some) {
    return function (ctx) {
      var o = ctx.ev && ctx.ev.o, nm = nameOf(ctx, o);
      // a person answers in their own way, as the world file has them
      if (o && o.t === 'npc' && ctx.W && ctx.W.act(ctx, ctx.ev, o, ctx.ev.o2)) return;
      ctx.to(ctx.me, nm && some ? some.replace(/\{it\}/g, nm).replace(/\{It\}/g, nm.charAt(0).toUpperCase() + nm.slice(1)) : none);
    };
  }
  S.verbs = {
    wind: fun('There’s nothing here that wants winding. The ship winds itself.', 'You look for a key on {it}. There isn’t one.'),
    breathe: fun('You breathe in, and out. Twenty-three liters to the hour. It’s hard not to count, once you’ve started.', 'You breathe on {it}, and it mists over, and clears.'),
    sleep: fun('You’ve only just stopped. There’s a bunk in the watch cabin, for when it’s time.', 'Not on {it}. There’s a bunk in the watch cabin.'),
    eat: fun('You’re hungry in a way that you suspect is going to last for a week.', 'You decide against eating {it}.'),
    drink: fun('You could do with a cup of tea. You could do with somebody to have it with.', 'You decide against drinking {it}.'),
    cry: fun('You do, a bit. The lamp on the ceiling turns round and looks at the wall until you’ve finished.', 'You do, a bit. {It} doesn’t mind.'),
    think: fun('You think it over. What you’ve found is on the case board, and what you’re after is in the Notes tab.', 'You think about {it}. You could have a closer look: *examine* it.'),
    jump: fun('You jump. You come down again a shade more slowly than you did on Earth, or so they told you. You’ve never been.', 'You think better of jumping on {it}.'),
    dance: fun('You do four steps of a thing that they used to dance on Thursdays, in the spine. You need another person for the fifth.', 'You dance a few steps with {it}. It lets you lead.'),
    sing: function (ctx) {
      if (!(ctx.ev && ctx.ev.o) && ctx.S.p[ctx.me].room === 'galley') { ctx.to(ctx.me, 'DO NOT TRY SINGING, says the note on the pipe. You try it. The stove goes out, thinks about it, and lights itself again. You’re going to call that applause.'); return; }
      fun('You sing a line of something. Four thousand people don’t join in.', 'You sing to {it}, quietly.')(ctx);
    },
    hum: fun('You hum. You find that it’s the tune that came before the story, and that you can’t remember the end.', 'You hum at {it}.'),
    whistle: fun('You whistle.{fx:whistle} You’re good at it. You’ve been good at it since you were seven, and you had it put in writing.', 'You whistle at {it}.'),
    shout: fun('You open your mouth to shout, and there are four thousand people asleep. You close it again.', 'You don’t shout at {it}. Everybody’s asleep.'),
    call: fun('“Hello?” you say, not very loudly. It goes a long way off, and doesn’t come back.', 'You call to {it}. It stays where it is.'),
    pray: fun('You stand still for a minute. You aren’t sure what you’re doing, but it doesn’t do any harm.', 'You stand still for a minute beside {it}.'),
    smile: fun('You smile. It’s stiff. It’ll wear in.', 'You smile at {it}.'),
    nod: fun('You nod. The lamp on the ceiling nods back.', 'You nod to {it}.'),
    wave: fun('You wave. The lamp on the ceiling waves its one small hand.', 'You wave to {it}.'),
    kick: fun('You kick the deck. The deck has been here longer than you have.', 'You nudge {it} with your foot, and feel that you ought to apologize.'),
    hit: fun('You hit your own palm with your fist. It helps a little.', 'You thump {it}, not very hard. Nothing comes of it.'),
    knock: fun('You knock on the wall. You used to mend doors, and you can’t help listening for where it’s hollow.', 'You knock on {it}. Nobody says to come in.'),
    hug: fun('You put your arms round yourself for a minute.', 'You put your arms round {it} for a minute. It’s been that sort of a day.'),
    kiss: fun('You blow a kiss to the ship in general.', 'You kiss {it}. The lamp on the ceiling looks tactfully away.'),
    climb: fun('There’s nothing here that you need to climb.', 'You’d rather not climb on {it}.'),
    swim: fun('The nearest sea is two hundred and fourteen years behind you.', 'You can’t swim in {it}.'),
    wake: fun('You’re awake. That’s the whole of your job.', 'You can’t wake {it}.'),
    sit: fun('You sit down for a minute. The ship goes on without you.', 'You sit down by {it} for a minute.'),
    count: fun('You count what’s in front of you. It’s what one does here. There’s always one fewer than you’d like.', 'You count {it}. One.')
  };

  // ================================================================ BRAIN TEASERS: for a quiet moment, and never needed
  S.riddles = (function () {
    var ink = '#2b332f', paper = '#f6efe0', edge = ' stroke="' + ink + '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
    var box = function (x, y, w, h, c, more) { return '<rect x="' + n1(x) + '" y="' + n1(y) + '" width="' + w + '" height="' + h + '" fill="' + c + '"' + (more || '') + '/>'; };
    var dot = function (x, y, r, c, more) { return '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + r + '" fill="' + c + '"' + (more || '') + '/>'; };
    var pen = function (d, c, more) { return '<path d="' + d + '" fill="' + (c || 'none') + '"' + (more || '') + '/>'; };
    var say = function (x, y, size, c, t, more) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + c + '" text-anchor="middle"' + (more || '') + '>' + t + '</text>'; };

    // the spine at night, with one lamp and nobody in it
    var HUSH = box(0, 0, 340, 120, '#1d2a33') + pen('M0 120L128 66H212L340 120Z', '#2f3d45') + pen('M0 0L128 38V66L0 120ZM340 0L212 38V66L340 120Z', '#263640') + box(128, 38, 84, 28, '#0d141d') +
      [[140, 46], [156, 58], [171, 44], [186, 55], [200, 48], [164, 62]].map(function (p) { return dot(p[0], p[1], 1.1, '#e9eef4'); }).join('') +
      [[16, 22, 26, 66], [58, 34, 18, 48], [92, 42, 12, 34], [298, 22, 26, 66], [264, 34, 18, 48], [236, 42, 12, 34]].map(function (d, i) { return box(d[0], d[1], d[2], d[3], ['#39505c', '#5c4a44', '#4b5a48', '#4b4a5e', '#5b5140', '#3f5650'][i], ' rx="1"'); }).join('') +
      '<ellipse cx="170" cy="98" rx="66" ry="13" fill="#9fe8ca" opacity=".16"/>' + pen('M170 0V12M158 22a12 10 0 0 1 24 0z', '#c9a85c', ' stroke="#c9a85c" stroke-width="2"') + pen('M159 24L118 104H222L181 24Z', '#bff5dc', ' opacity=".1"');

    // the clock that used to strike
    var CLOCK = box(0, 0, 340, 130, '#dfe6e2') + box(0, 104, 340, 26, '#b7c2bd') + box(164, 78, 12, 40, '#4a5a57', edge) + pen('M146 118H194L188 108H152Z', '#4a5a57', edge) + dot(170, 50, 36, '#3b4a48', edge) + dot(170, 50, 30, '#fbf6e9', edge) +
      Array.apply(null, Array(12)).map(function (_, i) { var a = i * Math.PI / 6; return pen('M' + n1(170 + Math.sin(a) * 24) + ' ' + n1(50 - Math.cos(a) * 24) + 'L' + n1(170 + Math.sin(a) * 27.5) + ' ' + n1(50 - Math.cos(a) * 27.5), 'none', ' stroke="' + ink + '" stroke-width="' + (i % 3 ? 1.4 : 2.6) + '"'); }).join('') +
      pen('M170 50V28', 'none', ' stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round"') + pen('M170 50L183.5 57.8', 'none', ' stroke="' + ink + '" stroke-width="3.4" stroke-linecap="round"') + dot(170, 50, 2.6, ink) +
      pen('M159 13a11 9 0 0 1 22 0v3h-22z', '#c9a24a', edge) + [[128, 20], [212, 20]].map(function (p, i) { var s = i ? 1 : -1; return pen('M' + p[0] + ' 10q' + 7 * s + ' 8 0 18M' + (p[0] + 9 * s) + ' 5q' + 10 * s + ' 13 0 28', 'none', ' stroke="#8a9893" stroke-width="2" stroke-linecap="round"'); }).join('');

    // thirty fans, all of them off
    var ROW = box(0, 0, 340, 126, '#4d5f56') + Array.apply(null, Array(30)).map(function (_, i) {
      var x = 24 + i % 10 * 32.4, y = 23 + Math.floor(i / 10) * 40;
      return box(x - 13, y - 16, 26, 33, i === 29 ? '#a9b4b2' : '#6f9478', ' rx="3" stroke="#26322d" stroke-width="1.2"') + dot(x, y - 3, 9.4, '#26322d') + pen('M' + n1(x) + ' ' + (y - 3) + 'l-3-8h6zl3 8h-6zM' + n1(x) + ' ' + (y - 3) + 'l8-3v6zl-8 3v-6z', '#8fa79a') + say(n1(x), y + 14.4, 8, '#fff', i + 1);
    }).join('');

    // the pond, four paths, and a sign on each
    var signs = [[170, 38, 'NORTH', 'HOME IS THIS WAY'], [283, 92, 'EAST', 'HOME IS NOT THIS WAY'], [170, 190, 'SOUTH', 'HOME IS NOT NORTH'], [58, 92, 'WEST', 'HOME IS WEST OR SOUTH']];
    var POND = box(0, 0, 340, 220, '#cfe0b8') + pen('M158 0H182V220H158ZM0 98H340V124H0Z', '#e9d9b0') + [[30, 30], [66, 18], [92, 44], [262, 24], [306, 40], [248, 56], [26, 168], [72, 196], [104, 168], [240, 176], [300, 160], [322, 196], [274, 204]].map(function (p) { return dot(p[0], p[1], 8, '#8fb27a') + dot(p[0] + 5, p[1] + 4, 5, '#7fa46c'); }).join('') +
      '<ellipse cx="170" cy="111" rx="52" ry="29" fill="#7fb4cc" stroke="#5a8fa8" stroke-width="2"/>' + pen('M134 104q8-4 16 0M188 122q8-4 16 0M146 124q6-3 12 0', 'none', ' stroke="#d6ebf3" stroke-width="1.6" stroke-linecap="round"') +
      pen('M152 116q2 10 18 10t20-12q-6 2-9-1q1-7-2-12a7 7 0 1 0-12 5q-8 4-15 10z', '#fbf6e6', edge) + pen('M163 98l-9 2l9 3.4z', '#e79a3c', edge) + dot(169, 97.6, 1.4, ink) + pen('M168 116q8 5 15-2', 'none', edge) +
      signs.map(function (s) { var w = s[2] === 'WEST' ? 108 : 100; return box(s[0] - 2.5, s[1] + 14, 5, 16, '#7a5a38', edge) + box(s[0] - w / 2, s[1] - 14, w, 29, paper, ' rx="3"' + edge) + say(s[0], s[1] - 3.4, 8, '#8a6a3a', s[2], ' letter-spacing="1"') + say(s[0], s[1] + 8, 7.4, ink, s[3], ' font-weight="600"'); }).join('');

    // a square of paper, folded in four, and what four people say it looks like
    var sheet = function (x, y, s, more) { return box(x, y, s, s, paper, (more || '') + edge); };
    var bend = function (d) { return pen(d, 'none', ' stroke="#b0503a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"'); };
    var FOLDS = box(0, 0, 340, 112, '#dbe5e6') + sheet(18, 22, 66) + pen('M51 24V86', 'none', ' stroke="#9aa7a4" stroke-width="1.4" stroke-dasharray="4 3"') + bend('M30 42q21-16 42 0M65.6 36.4L72 42l-8.4 1.6') +
      box(134, 22, 33, 66, paper, edge) + pen('M136 55H166', 'none', ' stroke="#9aa7a4" stroke-width="1.4" stroke-dasharray="4 3"') + bend('M152 76q17-21 0-42M158 39.6L152 34l-1.6 8.6') + pen('M100 55h14M108 49l7 6l-7 6M186 55h14M194 49l7 6l-7 6', 'none', ' stroke="' + ink + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"') +
      pen('M226 14H310V98H250L226 74V64A10 10 0 0 0 226 44Z', paper, edge) + dot(290, 34, 8, '#dbe5e6', edge) + say(260, 109, 7.6, ink, 'FOLDED ON THE LEFT AND BELOW');
    var open_ = function (cuts) { return box(10, 2, 44, 44, paper, ' stroke="' + ink + '" stroke-width="1.4"') + cuts.map(function (c) { return c[2] === 'd' ? pen('M' + c[0] + ' ' + (c[1] - 6.5) + 'l6.5 6.5l-6.5 6.5l-6.5-6.5z', '#5b7f95', ' stroke="' + ink + '" stroke-width="1"') : c[2] === 'c' ? pen('M' + (c[0] < 32 ? 10 : 54) + ' ' + (c[1] < 24 ? 2 : 46) + 'h' + (c[0] < 32 ? 7 : -7) + 'l' + (c[0] < 32 ? -7 : 7) + ' ' + (c[1] < 24 ? 7 : -7) + 'z', '#5b7f95', ' stroke="' + ink + '" stroke-width="1"') : dot(c[0], c[1], c[2] || 2.7, '#5b7f95', ' stroke="' + ink + '" stroke-width="1"'); }).join(''); };
    var corners = [[15.5, 7.5], [48.5, 7.5], [15.5, 40.5], [48.5, 40.5]], inner = [[25, 17], [39, 17], [25, 31], [39, 31]];

    var bean = '<path d="M12 21V9" stroke="#4f7a3d" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M12 13Q4 13 4 5Q12 5 12 13ZM12 10Q19 10 20 3Q12 3 12 10Z" fill="#6fae58" stroke="#33522a" stroke-width="1.2" stroke-linejoin="round"/>';
    var melon = '<ellipse cx="12" cy="13" rx="9" ry="7.6" fill="#e6b34a" stroke="#6b4a1c" stroke-width="1.4"/><path d="M12 5.4V20.6M7.4 6.8Q4.4 13 7.4 19.2M16.6 6.8Q19.6 13 16.6 19.2" fill="none" stroke="#a87626" stroke-width="1.2"/><path d="M12 5.4Q12 2.6 15 2.2" fill="none" stroke="#4f7a3d" stroke-width="1.8" stroke-linecap="round"/>';
    var ampoule = '<path d="M9.5 2.5h5l-1 5q3.5 1.5 3.5 5v7.5q0 2-2 2h-6q-2 0-2-2v-7.5q0-3.5 3.5-5z" fill="#e8f3f6" stroke="#2b332f" stroke-width="1.4" stroke-linejoin="round"/><path d="M7.7 14h8.6v6q0 1.3-1.3 1.3h-6q-1.3 0-1.3-1.3z" fill="#7fb6d6"/>';

    // the Admiral, sitting: ten stars and fifteen lines
    var CAT = [[300, 78], [252, 196], [120, 196], [152, 112], [196, 82], [192, 22], [170, 48], [134, 48], [112, 22], [108, 82]];
    var CATLINES = [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4], [4, 6], [6, 7], [7, 9], [9, 3], [4, 5], [5, 6], [7, 8], [8, 9], [6, 9], [7, 4]];

    return [
      { id: 'name', by: 'juniper', if: 'ch>=2', title: 'Say its name', worth: 20,
        ask: 'A child asked me this one, in 2296. I said “a promise.” She was very kind about it.',
        spec: { kind: 'answer', type: 'word', answer: 'silence', letters: 'oturmda', w: 340, h: 120, svg: HUSH, ask: 'What is it?',
          prompt: 'It’s in every room of this ship, and nobody brought it aboard. It takes up no space, and it can fill a hall. Say its name, and you’ve broken it.' },
        hints: ['It isn’t a thing that you could pick up. You notice it most when something has just stopped.', 'There was a great deal of it in the garden, on the first morning.', 'It has seven letters, it begins with S, and you’re making some now, while you think.'],
        done: 'Yes. I ought to have had that one. I’ve kept more of it than anybody.',
        why: 'Any word at all will break a silence, and that includes its own name.' },

      { id: 'strikes', by: 'juniper', if: 'ch>=3', title: 'Six seconds at four o’clock', worth: 25,
        ask: 'The clock in the spine used to strike the hours, until the people in 11A asked it not to. I have it on record. Nobody has ever wanted to hear it.',
        spec: { kind: 'answer', type: 'number', answer: 14, max: 99, unit: 'seconds', w: 340, h: 130, svg: CLOCK, ask: 'And at eight o’clock, from the first stroke to the last?',
          prompt: 'It struck evenly, and it never hurried. At four o’clock, there were six seconds from the first stroke to the last.',
          near: { 12: 'Twice as many strokes. But is it the strokes that take the time?', 16: 'That’s two seconds for every stroke. The last one has nothing after it to wait for.', 11: 'How long is it from one stroke to the next?', 6: 'It strikes more often at eight.' } },
        hints: ['A stroke takes no time at all. It’s the wait before the next one that does.', 'How many waits are there between four strokes?', 'Three waits in six seconds are two seconds each. Now count the waits between eight strokes.'],
        done: 'Fourteen. I played it through to make sure, very quietly. 11A didn’t stir.',
        why: 'Four strokes have three gaps between them, of two seconds each. Eight strokes have seven gaps, and that’s fourteen seconds.' },

      { id: 'thirty', by: 'bexley', title: 'Thirty fans, thirty people', worth: 40,
        ask: 'You get this one on your first day in the plant. They tell you to go away and work it out. I went round with a pencil. It took me till lunch.',
        spec: { kind: 'answer', type: 'number', answer: 5, max: 99, unit: 'fans', w: 340, h: 126, svg: ROW, ask: 'How many fans are running at the end?',
          prompt: 'All thirty fans are off. Thirty people go down the row, one after another. The first throws every switch. The second throws every second switch: 2, 4, 6 and so on. The third throws every third one, and so it goes on, until the thirtieth throws only the switch of Fan Thirty. Each throw turns a fan on if it’s off, and off if it’s on.',
          near: { 15: 'That’s how things stand after two people. There are twenty-eight still to come.', 30: 'After the first person, yes.', 1: 'Fan 1 is certainly running: only one person ever touches it. But it isn’t the only one.', 6: 'Count again. The sixth of them would be Fan 36.', 10: 'Fans 2, 3, 5, 7 and so on are touched by two people each. They end up off.', 0: 'Who touches Fan 1, after the first person?' } },
        hints: ['Take one fan. Who touches Fan 6? The first person, the second, the third and the sixth. That’s four throws, so it ends up off.', 'Those people come in pairs: 1 and 6, 2 and 3. One switches it on, and the other switches it off again. Which fans have somebody without a partner?', 'Fan 9 is touched by 1, 3 and 9, and 3 goes with itself. So look for the numbers that are something times itself.'],
        done: 'Five. And Thirty isn’t one of them. Thirty never is.',
        why: 'The people who touch a fan are the numbers that divide it, and they come in pairs: on, off. Only a square has one left over. Up to thirty, those are 1, 4, 9, 16 and 25.' },

      { id: 'rods', by: 'bexley', if: 'ch>=4', title: 'Two rods too many', worth: 30,
        ask: 'Welding rods. I do this when I’m waiting for glue. Most people see four squares there. There are five.',
        spec: { kind: 'matches', w: 340, h: 196, take: true, moves: 2, on: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
          slots: [[90, 18, 170, 18], [170, 18, 250, 18], [90, 98, 170, 98], [170, 98, 250, 98], [90, 178, 170, 178], [170, 178, 250, 178], [90, 18, 90, 98], [170, 18, 170, 98], [250, 18, 250, 98], [90, 98, 90, 178], [170, 98, 170, 178], [250, 98, 250, 178]],
          goals: [[2, 7], [2, 10], [3, 7], [3, 10]].map(function (off) { return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter(function (i) { return off.indexOf(i) < 0; }); }),
          prompt: 'Take away two rods, so that exactly two squares are left. Every rod that stays has to be a side of one of them.' },
        hints: ['Nobody has said that the two squares are the same size.', 'Leave the big one alone, all the way round.', 'So both rods come out of the cross in the middle: one that lies down, and one that stands up.'],
        done: 'There. One inside the other. It took me two tubes of glue to see that.',
        why: 'Ten rods are left. The big square has eight of them, and a small one in its corner needs only two more.' },

      { id: 'ampoules', by: 'imogen', title: 'Four ampoules', worth: 45,
        ask: 'One of these was badly filled. Whether there is too much in it, or too little, was not written down. I know who did not write it down, and I have forgiven him.',
        spec: { kind: 'weigh', n: 4, odd: 'either', tries: 2, name: 'ampoule', svg: ampoule,
          prompt: 'Four ampoules look exactly alike. One of them weighs a little more than the others, or a little less: you don’t know which. The balance is old, and it will stand two weighings. Which one is it?' },
        hints: ['Two against two is no help. One side goes down, and you know nothing about any of the four.', 'If one against one stays level, both of those are good. And a good one is as useful as a weight.', 'Weigh 1 against 2. Then, whatever happened, weigh 1 against 3.'],
        done: 'Quite right. I shall pour it away. And I shall write that down.',
        why: 'Weigh 1 against 2, and then 1 against 3. If both tip, it’s 1. If only the first tips, it’s 2; if only the second does, it’s 3. If neither does, it’s 4.' },

      { id: 'admiral', by: 'caspian', title: 'The Admiral, in one stroke', worth: 30,
        ask: 'The children had a constellation that isn’t on any chart of mine. It’s the ship’s cat, sitting. I’m told that he held still for it, which I don’t believe.',
        spec: { kind: 'trace', w: 340, h: 218, pts: CAT, lines: CATLINES,
          prompt: 'Draw him in one stroke. Go along every line once, and only once, without lifting the chalk.' },
        hints: ['Count the lines that meet at each star. Where there are two or four, you can come in and go out again.', 'At two of the stars there’s an odd number of lines. The chalk has to start at one of them and stop at the other.', 'Start at the tip of the tail.'],
        done: 'That’s him. You start with the tail. It’s the only end of a cat that lets you.',
        why: 'Where an odd number of lines meet, the chalk must start or stop. There are only two such stars: the tip of the tail, and the place where it joins the cat.' },

      { id: 'beds', by: 'lettie', title: 'Four children, one bed', worth: 40,
        ask: 'I once had four children and one bed to share out between them, petal, and every one of them wanted the biggest bit. There was a puddle in the middle, where the roof drips. How would you have cut it?',
        spec: { kind: 'divide', rows: ['...A.', '.BA.B', '..#B.', 'A....', 'B.A..'], parts: 4, each: 'AB', same: true, marks: { A: { label: 'a bean', svg: bean }, B: { label: 'a melon', svg: melon } },
          prompt: 'Cut the bed into four plots of the same size and the same shape (they may be turned round, or turned over). Every plot gets one bean and one melon. Nobody gets the puddle.' },
        hints: ['Twenty-four squares and four children: that’s six squares each.', 'Every plot has one corner of the bed, and runs four squares along the side from there.', 'Every plot is four squares in a row, with two more standing on the second one.'],
        done: 'And not one of them said that it wasn’t fair. I’d have given you a job, petal.',
        why: 'The bed looks the same from all four sides. So cut one good plot and turn it round the puddle: a quarter turn, a half, three quarters.' },

      { id: 'duck', on: 'recorder', if: 'up_bexley', title: 'To be continued', worth: 35,
        ask: 'On the ninth spool, after he has said good night, there’s a bit more. “This is for Bexley, when she’s up,” says Osric. “The duck. We’d left it on the pond. Now, there were four ways on from there, and a sign on every one.”',
        spec: { kind: 'answer', type: 'spot', answer: 'east', w: 340, h: 220, svg: POND, ask: 'Which way is home?',
          spots: [{ id: 'north', x: 170, y: 38, r: 30, label: 'The north path: Home is this way' }, { id: 'east', x: 284, y: 92, r: 30, label: 'The east path: Home is not this way' }, { id: 'south', x: 170, y: 190, r: 30, label: 'The south path: Home is not north' }, { id: 'west', x: 56, y: 92, r: 30, label: 'The west path: Home is west or south' }],
          prompt: '“Only one of the four signs was telling the truth,” says Osric. “The duck wouldn’t ask the way. But it could read.”',
          near: { north: 'Then the north sign is true, and so is the east one. Only one of them may be.', south: 'Then the east, the south and the west signs are all true. Only one of them may be.', west: 'Then the east, the south and the west signs are all true. Only one of them may be.' } },
        hints: ['Two of the signs say exactly the opposite of each other. They can’t both be true, and they can’t both be false.', 'Those are the north sign and the south one. So the one true sign is one of those two, and the other two signs are false.', 'The east sign says that home isn’t that way. And the east sign is false.'],
        done: '“It was the one that said it wasn’t,” says Osric. “It generally is. Good night, Bexley.” You turn the horn round and play it again, loud enough to be heard as far as the workshop.',
        why: 'North and south say opposite things, so one of them is the one true sign. That makes east and west false. East says “not this way,” so it is.' },

      { id: 'folds', on: 'pictures', title: 'Don’t open me', worth: 25,
        ask: 'Pinned up among the captains is a square of paper, folded in four, with bits snipped out of it. On the front, in pencil: DON’T OPEN ME. SAY WHAT I LOOK LIKE FIRST.',
        spec: { kind: 'answer', type: 'choice', answer: 'c', w: 340, h: 112, svg: FOLDS, ask: 'What does it look like, opened out?',
          prompt: 'It was folded in half, left over right, and in half again, bottom over top. Then somebody cut off the corner where the folds meet, took a bite out of the left side, and made one round hole.',
          options: [
            { id: 'a', label: 'A', svg: open_(corners.concat([[32, 24, 'd'], [21, 24, 3.4], [43, 24, 3.4]])) },
            { id: 'b', label: 'B', svg: open_([[10, 2, 'c'], [54, 2, 'c'], [10, 46, 'c'], [54, 46, 'c'], [32, 13, 3.4], [32, 35, 3.4]].concat(inner)) },
            { id: 'c', label: 'C', svg: open_(corners.concat([[32, 24, 'd'], [32, 13, 3.4], [32, 35, 3.4]])) },
            { id: 'd', label: 'D', svg: open_([[15.5, 7.5], [48.5, 7.5], [32, 24, 'd'], [32, 13, 3.4]]) }
          ],
          near: { a: 'So close. Is the fold on the left the one that stands up in the sheet, or the one that lies across it?', b: 'Which corner did they cut off: one of the sheet’s own corners, or its middle?', d: 'It’s folded in four. How many times is each cut there?' } },
        hints: ['The paper is four sheets thick. One round hole makes four.', 'The corner where the folds meet is the middle of the sheet. What’s cut off there makes one shape, right in the middle.', 'The left side is the first fold, the one that stands up. A bite out of it makes a whole circle, once above the middle and once below.'],
        done: 'You open it. It’s a snowflake, more or less, made by somebody who had only read about them.',
        why: 'Every cut is there four times. At the folded corner four quarters make one diamond, and on the first fold two halves make a circle: one above the middle, and one below it.' }
    ];
  })();

  // ================================================================ OPENING
  S.onStart = { say: S.chapters[0].intro };
  S.startItems = { A: ['strip10'] };
  S.onJoin = [
    { if: 'B.bot', say: 'You’re Juniper’s lamp: one shutter, one small brass hand, and a rail along every ceiling but one. (This lane is played by the story.)' },
    { say: 'You’re Juniper’s lamp: one shutter, one small brass hand, and a rail along every ceiling but one. In the wake room, a lid is coming up.' }
  ];

  // ================================================================ THE CHOICE, AND HOW IT ENDS
  // Each ending is a list of parts: a string, or { r: when Juniper has its minutes back, k: when they're in the drawer }.
  var ENDINGS = {
    tell: [
      'You do it the long way, which costs nothing but patience: forty lids a day. Beside every cradle that’s due to open there’s a chair, and in the chair there’s somebody who was woken the day before, with a blanket over their arm. On the first morning there are only six of you to do it, and you have to be quick.\nNobody’s told anything until they’ve finished their soup. That’s Dr. Sato’s rule. Nobody’s told anything standing up. That’s yours.\nCaptain Sol tells them. She does it herself, a hundred and one mornings running, in her bare feet. She says, “I told you that you’d wake up there. I was wrong. I’ve known it for forty years, and this is what I did about it.” She never finds a shorter way of putting it. You don’t think that she’s looking for one.',
      { r: 'Juniper tells them its own part itself. It stands beside her, in pale green light, and it says, “I asked not to know, because I was frightened. I don’t recommend it.” The children like it best. It’s started telling them a joke that it’s been working on since 2344.' },
      'Some of them shout. Some of them walk up to the bow, and stand there. A man with a magnificent mustache goes to hit her, and sits down on the floor instead, and holds on to her ankle, and she stays where she is until he’s finished.\nNobody runs.\nThe cat wakes on the second morning, because Lettie says that you can’t ask people to face a thing like that on an empty lap. He bites a dentist.\nYou wait until there are enough people to hum the tune, and then you bury Osric under the tree, at eight o’clock. Half of them grew up being told to hush, it’s Osric. They hush.\nThen there’s a vote. It takes nine days, because everybody has to say something first. It’s the Wick, in the end, by a long way, and Caspian Reyes turns the ship with four hundred people behind his chair telling him that he’s doing it wrong.',
      { k: 'Juniper opens its letter in June. It’s an ordinary morning, as it said it would be. It doesn’t say anything for forty-one minutes. Then it says, to the galley in general, “He got to say his good morning after all. He said it to me,” and it asks whether anybody would mind if it went and rang the bell.' },
      'Most of them go back to sleep, once they’ve had their say. A couple of hundred don’t. There’s a choir on Thursdays. Somebody is practicing the trombone in 14C, and it’s Caspian, and he isn’t getting better.\nBut that’s later. The very last lid, on the hundred and first morning, belongs to a girl with ink on her fingers, and you’ve kept that one for yourself. You’ve got the chair, and the blanket over your arm, and the flask. Captain Sol sits down on the bottom step to wait her turn.\nThe girl opens her eyes. She looks at the ceiling, and at you.\nYou say what you’d been meant to be told, on a morning in March, by somebody who’d been practicing it since the Tuesday.\n“Good morning.”',
      'You’ve counted heads for a hundred and one mornings, so it only takes you a moment to see that there’s one over: a person at the end of the bench, in a gray coat, with a ledger, finishing somebody else’s soup. “Keeper of Minutes Nobody Can Account For,” they say. They’re looking at Osric’s watch, which you’ve been wearing to remind you what time it is. “It’s wrong, you know. I shouldn’t dream of mending it. May I keep this?” By the time that you’ve got the strap undone they’ve signed for it, and that evening the gauge in the wake room is down by exactly twenty-three.'
    ],
    turn: [
      'You turn her that same night, the seven of you, if you count Juniper, and you do. Caspian works out the figures, and makes Dr. Sato work them out, and makes Juniper work them out, and then he has a glass of water. Bexley lies on her back under the deck of the bow for an hour with a wrench, and says that it’s only a big hinge.\nIt takes four hours, and it’s so gentle that the soup doesn’t notice. The stars go by the window, a hand’s breadth to the right, and stop. And there it is in the middle of the glass: small, and yellow, and as dull as a doorknob.\n@caspian: Look at it! You’d never look at it twice!\nHe looks at it until breakfast.\nYou bury Osric under the tree, at eight o’clock, and Lettie sets the fifth stone. Then you all sit down and write the letters. There are four thousand of them, and you do them by hand, because Captain Sol says that you can’t be told a thing like this by a printer. Each one says what happened, and who did it, and that she’s sorry, and where they’re going now, and who’ll be there to be asked about it. And each has one line that’s only for them. She remembers what every one of them told her, on their birthdays.',
      { r: 'Juniper writes one too, between all of them, and asks you to put it where they’ll see it first. It says: “I was there. I remember all of it. I’ve been looking after the piece you’ll want to ask about, and it’s quite safe. You can have it whenever you’re sitting down.”' },
      'It takes a year and two months. You put them in with the sleepers, under the right hand.\nThe four go back under in the spring, one at a time, and you do the strips yourself. SLEEP WELL. YOU’LL WAKE UP THERE. You go up to the bow and look at it, before you sign each one.\nCaptain Sol stays up. She’s had plenty of sleep, she says. Lettie has left her four pages on how to cut a tree, and by your sixth year she’s doing it at the right angle. The two of you wake the cat, after a vote. She’s the first person in two hundred years whom the Admiral has bitten twice.\nSome nights you’re not sure that you were right. You can’t ask them; that’s what it costs. You talk about it, over two bowls. You put the salt in after, and you forget.',
      { k: 'Juniper opens its letter in your third year, which is the worst one, on an ordinary morning in the middle of the washing-up. It doesn’t say anything for forty-one minutes. Then it says, “He got to say his good morning after all. He said it to me.” It rings the bell at four that night, and then, after thinking about it, it rings it again.' },
      'And on the second of March, 2401, you carry a wooden chair to the side of a cradle. You fold a blanket, and take trouble over the edges. You put a flask where a hand could reach it, and you don’t prop up a card, because you’re going to be there.\nThe lid goes up, on time, with a sigh.\n“Good morning,” you say.',
      'That night there are three bowls on the table, for you, and the captain, and Eleven, and in the morning there are four in the rack. The fourth has been washed up. Under it there’s a slip torn from a ledger: *Osric Vance’s wristwatch, steel, stopped. May I keep this? I did knock.* It’s signed by the Keeper of Minutes Nobody Can Account For. There’s a gray thread on the back of the chair, and a clean ring on the shelf where the watch used to be, and the air comes out one too many until about breakfast.'
    ],
    dream: [
      'First you bury Osric, under the tree, at eight o’clock, and Lettie sets the fifth stone. Then everybody finds something to do until it’s time.\nAt ten past three in the morning you walk out to the mast, on your own, and sit down in the wicker chair with a sheet of paper that has nothing on it. The channel only stays open while somebody holds a key down at the other end. Captain Sol has asked whether it might be her. She’s at her desk. She’s turned the clock to the wall.\nYou’re not a storyteller. You mend doors.\n“Good evening,” you say. “This is Ten. It isn’t eight.” And you turn the page over, so that they’ll hear it turn.\nYou tell them about the one who was awake, and how he put on his nice warm coat, and went and sat down in the middle of all those people, and said to everyone, in the dark,',
      { r: 'And you stop. You do know what he said. But there was only one person there to hear it.\nJuniper has been sitting on the grass by your chair, with its arms round its knees, not weighing anything. You turn the microphone a little to the left. It leans over, and tells them.\n@juniper: He said, “Good morning.”',
        k: 'And you stop, because you don’t know what he said. It isn’t on the crystal. It’s in an envelope in a drawer, and it isn’t yours. So you give him what he’d been practicing since the Tuesday.\n“He said, ‘Good morning,’” you say.' },
      'You tell them that the place is gone. You leave a space after that. You tell them about somebody at a desk, who was so frightened for them that she held on too long; and that he’d known she would let go, and he was right, and it was one second late. You tell them about a small yellow star that has never done anything in its life. You don’t know how to end it. So you tell them that it’s to be continued.\nIn the infirmary, Dr. Sato is watching four thousand slow green lines on a roll of paper. They all went up together, she says afterward, at eleven minutes past three, like people standing. They stayed up, all through the sad part. And then, one by one, they sat down again. She’s signed it, and pinned it on the wall.\nIn the morning you turn the ship.',
      { k: 'Juniper opens its letter in your third year, on an ordinary morning, in the middle of the washing-up. It doesn’t say anything for forty-one minutes. Then it comes to find you, which it needn’t do, because it’s everywhere.\n@juniper: You told it right.' },
      'You do your ten years, with two bowls on the table, and you hand over to Eleven, and you sleep.\nYou wake because the lid has opened. There’s nobody in the chair, because everybody’s lid has opened. All up the tiers they’re sitting up in the light, four thousand of them, with their hair on end; and it’s real light, yellow, coming the whole length of the spine from the bow.\nThey’re sad. You can see it in them, tier over tier. They aren’t surprised. They’re asking each other whether they had the same dream. There was a ship in it. Somebody had hold of the other end. A girl with ink on her fingers says that there was a wolf.\n“There wasn’t a wolf,” you say. “I’d know.”\n“There’s always a wolf,” she says. “He got home.”\nAnd over all their heads, out of every speaker on the ship, there’s a voice you know, light, exact, and so happy that it trips over itself.\n@juniper: There you all are. I was told to say this first, and I think it was good advice.\n@juniper: Good morning.',
      'Four thousand people go up the spine to look, and one doesn’t. They’re in the empty chair by your cradle, in a gray coat, with a ledger open on one knee, as if they’d been told to wait. “Keeper of Minutes Nobody Can Account For,” they say. “Forty-one, I had down for this ship; and one watch.” They hold it up to the new light by its cracked strap, and it still says what it said. “May I keep this? He won’t be late for anything now.” Then they fold up your blanket for you, and take some trouble over the edges.'
    ]
  };
  // the first words of each, and the Keeper's visit, which comes last
  S.epilogues = { tell: ENDINGS.tell[0], turn: ENDINGS.turn[0], dream: ENDINGS.dream[0] };
  S.choices = {
    if: 'deciding',
    title: 'What are they owed?',
    options: [
      { id: 'tell', label: 'Wake them all, forty at a time, and tell them', sub: 'All of it, sitting down, with something hot. Then let them choose where to go.' },
      { id: 'turn', label: 'Turn the ship, and let them sleep', sub: 'Tonight, toward the Wick. A letter for each of them, and somebody there to ask when they wake.' },
      { id: 'dream', label: 'Finish the story, in the dark', sub: 'At ten past three, from the foot of the mast, the way he was going to.' }
    ],
    done: function (ctx) {
      var St = ctx.S, parts = ENDINGS[St.choice.A], key = St.flags.remembers ? 'r' : 'k';
      if (!parts || St.ended) return;
      ctx.act('ch:6');
      parts.forEach(function (p) { var text = typeof p === 'string' ? p : p[key]; if (text) ctx.all(text); });
      ctx.act('end');
    }
  };
  // It's the caretaker's choice alone: nothing waits for the lamp to agree.
  S.triggers.push({ id: 't_choice', who: 'A', if: function (St) { return !!St.flags.deciding && !!St.choice.A && St.ch < 6; }, do: S.choices.done });
  S.keepsake = {
    name: 'Osric’s watch', keeper: 'Keeper of Minutes Nobody Can Account For', label: 'It says 3:13, and will not be argued with.',
    svg: '<path d="M18 4h12l-1.6 10h-8.8z" fill="#8a5a34" stroke="#4a2f1a" stroke-width="1.6" stroke-linejoin="round"/><path d="M19.6 34h8.8L30 44H18z" fill="#8a5a34" stroke="#4a2f1a" stroke-width="1.6" stroke-linejoin="round"/><path d="M21 38.5h6M22.5 6.5l3 5" stroke="#4a2f1a" stroke-width="1.2" stroke-linecap="round"/><circle cx="24" cy="24" r="12.5" fill="#b9c3c8" stroke="#3e4a50" stroke-width="1.8"/><circle cx="24" cy="24" r="9.6" fill="#fbf7ea" stroke="#3e4a50" stroke-width="1"/><path d="M36.6 24h2.6" stroke="#3e4a50" stroke-width="2.6" stroke-linecap="round"/><path d="M24 15.6v1.6M24 30.8v1.6M15.6 24h1.6M30.8 24h1.6" stroke="#3e4a50" stroke-width="1.2" stroke-linecap="round"/><path d="M24 24l4.7 1M24 24l6.9-1.4" stroke="#1f2a30" stroke-width="1.7" stroke-linecap="round"/><path d="M18 18.6q2-2.2 5-2.6" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/>'
  };

  // ================================================================ THE QUESTIONS THE STORY ASKS
  S.mysteries = [
    { id: 'meet', title: 'Why did nobody come to meet me?', text: 'There’s always somebody in the chair when you wake. There’s soup, and a blanket, and a card, and nobody at all.', done: 'saw', answer: 'Osric had every intention of it. He’d warmed the blanket, and filled the flask, and written out the card, and then he’d gone out to the garden to tell four thousand people a story. He had been practicing the good morning since Tuesday.' },
    { id: 'second', title: 'Who else is breathing?', if: 'solved:air', text: 'The ship’s air says that two people are awake. You’re one of them. The other one isn’t Osric, and Juniper only counts you.', done: 'one_open', answer: 'Captain Ingrid Sol, who’s been getting up by herself, by the slow way, nineteen days before every handover since 2351. Her cradle opens from the inside. She’d asked for it specially.' },
    { id: 'gauge', title: 'Who lit the old air gauge?', if: 'gauge_read', text: 'It’s been dark for forty years, and it came on in the night. It hasn’t got a switch that a hand could reach.', done: 'clue:lit|ended', answer: 'Juniper did, two minutes before it forgot everything. It had been told what to count, and what not to say. Nobody had told it not to turn on a light. It was a note to both of you.' },
    { id: 'why', title: 'Why didn’t he walk out?', if: 'solved:night', text: 'Forty seconds’ warning, eleven steps, and a door that opens at a push. He didn’t so much as put down his piece of paper.', done: 'solved:truth', answer: 'He was in the middle of a sentence, and he was sure that whoever had hold of that key was the sort of person who lets go. He was right about that. It was one second late.' },
    { id: 'minutes', title: 'The Mystery of the Forty-One Minutes', if: 'ch>=2', text: 'Somebody has cut last night out of Juniper’s memory, and it can only be done while Juniper holds still.', done: 'clue:itasked', answer: 'It asked. It can’t lie, and it had been ordered not to tell, and at seven o’clock you were going to ask it. “Please make it true that I don’t know.”' },
    { id: 'suns', title: 'Who draws the little suns?', if: 'clue:suns', text: 'Beside five of the marks in the galley there’s a gilded sun. Beside the rest there’s a scratched one, where nobody would see it unless they held a light just so.', done: 'met_sol', answer: 'The captain, on every caretaker’s first night. It means “with thanks.” She wasn’t supposed to be there, but she couldn’t let anybody start on ten years without it.' },
    { id: 'l', title: 'Who is L.?', if: 'clue:letters', text: 'Osric wrote to somebody on the first of every month for ten years, and put the letters in a drawer, and never said a word about it.', done: 'let_true', answer: 'Lettie Oduya, who handed the garden over to him, and was awake with him for nine days, and told you that she hardly knew the man.' },
    { id: 'page', title: 'What was on the missing page?', if: 'clue:stub', text: 'The neatest book on the ship goes from page 211 to page 213.', done: 'page_told', answer: 'Bare feet in the corridor, and two warm cups. Dr. Sato thought that she’d gone out of her mind, and wrote it up, and then she cut it out. She was perfectly well.' },
    { id: 'bell', title: 'What rings the bicycle bell at four in the morning?', if: 'bellnight', text: 'It’s only the once. Nobody’s out there. Osric used to say good morning to it.', done: 'clue:bell|ended', answer: 'Juniper, with the one small hand that it’s got. There used to be a baker in 9B who rang it on his way to work. After it all went quiet, Juniper noticed that at four o’clock it was waiting for something.' },
    { id: 'cat', title: 'What became of the Admiral?', if: 'lostcat', text: 'LOST: LARGE GRAY CAT. ANSWERS TO NOTHING. The notice has been up for ninety years, and Osric was still looking.', done: 'clue:cat|ended', answer: 'He’s asleep in the second tier, in a cradle the size of a hatbox, with one paw over his nose. The captain couldn’t very well put everybody to bed and leave the cat. He bit her.' }
  ];

  // ================================================================ JUNIPER'S LAMP, THE PARTNER (keepers-bot.js)
  // Conditions are evaluated as B: me./has:/in: are the lamp; them./thas:/tin: are the player.
  function bIn(St, r) { return St.p.B.room === r; }
  function aIn(St, r) { return St.p.A.room === r; }
  // where the lamp has something to show; it moves only then, so that it isn't announced at every door
  function post(St) {
    if (St.ch === 0) return !St.solved.tune ? 'wake' : !St.solved.air ? 'wake' : 'lock';
    if (St.ch === 1) return !St.solved.roof ? 'lock' : 'garden';
    if (St.ch === 2) return !St.solved.film ? 'core' : !St.clues.switch ? 'spine' : 'galley';
    if (St.ch === 3) return ups(St) < 4 ? 'hall' : 'garden';
    if (St.ch === 4) return !St.solved.silence ? 'bow' : 'hall';
    return St.flags.gathered ? 'galley' : 'bow';
  }
  function away(St) { return !St.ended && !bIn(St, post(St)); }
  function returnable(St) { for (var id in S.items) if (St.items[id] === 'B') return id; return null; }
  function look(id, room, when, f) { return { id: id, if: function (St) { return bIn(St, room) && aIn(St, room) && when(St); }, after: 2600, ping: 'look', target: { t: 'feat', id: f } }; }
  S.bot = {
    player: 'B', name: 'Juniper’s lamp', join: 'Juniper’s lamp', face: 'lamp',
    rules: [
      { id: 'speaker', if: 'ch=0 !solved:tune', after: 1600, ping: 'look', target: { t: 'feat', id: 'speaker' } },
      { id: 'write', if: 'ch=0 solved:tune', after: 3000, chat: 'This is me too. If you’d rather write than talk, write here. I read very fast.' },
      { id: 'return', if: function (St) { return !!returnable(St); }, repeat: true, after: 1400, ev: function (game) { return { type: 'send', item: returnable(game.state) }; } },
      { id: 'answer', if: function (St) { return (St.counts.heard || 0) > (St.counts.answered || 0); }, repeat: true, after: 1300, ev: reply },
      { id: 'go', if: away, repeat: true, after: 1200, ev: function (game) { var r = post(game.state); return { type: 'go', to: r, text: 'go to ' + r }; } },
      look('p_window', 'lock', function (St) { return St.ch === 0; }, 'lwindow'),
      look('p_gear', 'lock', function (St) { return St.ch === 1 && !St.solved.roof; }, 'gearcase'),
      look('p_cut', 'core', function (St) { return !St.clues.minutes; }, 'cut'),
      look('p_camera', 'spine', function (St) { return !!St.solved.film && !St.clues.switch; }, 'camera'),
      look('p_marks', 'galley', function (St) { return St.ch === 2 && !St.flags.markcut; }, 'marks'),
      look('p_row', 'hall', function (St) { return St.ch === 3 && !St.flags.frontrow; }, 'frontrow'),
      look('p_glass', 'hall', function (St) { return St.ch === 4 && !!St.solved.silence; }, 'glass'),
      look('p_slot', 'bow', function (St) { return St.ch === 5 && !St.flags.posted; }, 'slot'),
      look('p_place', 'galley', function (St) { return !!St.flags.gathered && !St.flags.deciding; }, 'watchplace')
    ]
  };

  S.hush = {
    lost: 'The brass lamp stops where it is on its rail, and its light goes down to a thread. {them} can’t hear you for the moment. Whatever you do now, you do by yourself.',
    found: 'The lamp blinks, twice, and comes along the rail to catch you up.',
    alone: 'The lamp is asleep on its rail for the moment. What you do still counts; {them} will catch up.'
  };

  // ================================================================ WORDING FOR THE ENGINE AND THE PAGE
  S.ui = {
    partnerWords: ['lamp', 'junipers lamp', 'brass lamp', 'ceiling lamp', 'partner'],
    partnerRole: 'the ship’s own lamp',
    chooseDisagree: 'It’s your watch. It’s for you to say.',
    chooseWould: 'says',
    choseThey: 'says:',
    choseMe: 'You say',
    chooseNeeds: 'The spoons stop.',
    chooseNote: 'It’s your watch. It’s for you to say.',
    sendHint: 'You can hold a thing up to the lamp. It’ll have a look, and give it back.',
    sendZone: 'the lamp takes it in its one small hand',
    loading: 'Warming the cradle…',
    finding: 'Counting the sleepers…',
    inviteKicker: 'The sleeper ship Perennial, 2391',
    inviteBody: 'A mystery for one, with a ship’s mind that can’t lie and has just lost forty-one minutes.',
    offline: 'the quiet',
    offlineBanner: 'Out of touch for the moment. Keep going; {them} will catch up.',
    offlineDot: 'No connection. Your moves are kept and sent later.',
    partnerAway: 'asleep on its rail',
    noHint: 'Have a look round, or ask Juniper. It’s in every room, and it likes to be asked.',
    stay: 'Stay aboard',
    endButton: 'Say good morning',
    told: 'The fourth of March, 2391. Everybody aboard is accounted for.',
    endPortrait: 'juniper',
    nameA: 'Caretaker Ten',
    nameB: 'Juniper’s lamp'
  };

  // ================================================================ REGISTER
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.longquiet = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
