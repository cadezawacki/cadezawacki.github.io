/* Quartet for an Empty House — a four-player case for the Keepers engine (story id 'quartet'). SPOILERS below.
 *
 * The Marigold Theater, a wet Sunday in November of 1912, six days before "The Vanishing Act". Four musicians who have
 * never met are hired by letter to play the famous Dark Quartet of Sir Julian Fairfax, once, to nobody. It stops in the
 * dark eight bars before the end, as it always has; and then there is a card on every stand.
 *
 * A quartet has no score on the stands: everybody has only their own part. So it was with the first performance, here,
 * on Sunday, November 1, 1891, and with what was done that night. Four people each did one small harmless thing; each has
 * believed for twenty-one years that they alone did it; and nobody ever compared.
 *
 * The truth: the quartet is by Miss Ada Cade, who sat in the second chair. Its first tune is A D A C A D E, and its last chord, from the top,
 * C-A-D-E. Julian Fairfax had lent her his name "for the time being" and was to give it back after the last chord; she told him in
 * the interval that the chord would tell them itself if he forgot. So he bought two things and never asked about
 * the rest: the last page (Felix Ormerod, first violin, twenty pounds) and the dark (Edmund Reeve, cello, five pounds). If it stops in
 * the light, it's a mistake; if it stops in the dark, it's an ending. Ignatius Cole up in the flies had his standing order:
 * if the lights fail AND the band stops, let down the iron. And Arthur Dovey, viola, had drawn the bolts of the trap under
 * her chair, so that the old cage could come up for her afterward with forty dozen marigolds in it. The iron came down, and the
 * wedge jumped out, and she fell eleven feet into the flowers. They saved her life. It cost her her hearing.
 * The cellist went down after her with a match. He married her, and told her what he'd done only last April, before he died.
 *
 * She became Mrs. Reeve, an engraver of music; she engraved "his" quartet, and put one wrong note into each movement of each
 * part. From the top they make HEAD (where the proof is), CAGE (where she fell), DEAF (what it cost her); the fourth row is the last
 * chord. She is the charwoman who never answers. She has hired all of this to see the end of it, and to ask how many it took.
 *
 * How four people keep calm in here: one small errand each, and then everybody sits down; one question at a time, and only when all
 * four are in their chairs; from the top, when something has to be said; and only one of them has the pencil.
 * What has to be SAID to the others never stands on a card of the case board. The steps are data (OBJ): goals and hints in one.
 * UMD: window.__KeepersStories.quartet in the page, module.exports in node. */
(function (root) {
  'use strict';

  var BODY = '<path d="M12 2.5v4"/><path d="M9.2 7.2c-1.9.5-2.6 2.3-2 4 .3 1 .3 1.7-.5 2.7-2 2.7-.6 7.1 5.3 7.1s7.3-4.4 5.3-7.1c-.8-1-.8-1.7-.5-2.7.6-1.7-.1-3.5-2-4-1.7-.5-3.9-.5-5.6 0z"/>';
  var S = {
    id: 'quartet', v: 1, players: 4,
    goalNow: 'last',   // of several open goals, the last in the list is the one you are on
    title: 'Quartet for an Empty House',
    kicker: 'Four chairs, and nobody in the seats',
    blurb: 'A Sunday night in a shut theater. Four strangers have been hired to play a famous quartet, once, to nobody. It stops in the dark before the end. It always has.',
    seats: {
      A: { name: 'First Violin', role: 'The first violin', line: 'You go first. It’s mostly a matter of breathing in.', short: 'Violin I', joins: '{me} has come in at the front, shaking out an umbrella.', nouns: 'first violin, violin one, first, leader', the: 'the first violin',
        icon: BODY + '<path d="M12 10.5v7"/>' },
      B: { name: 'Second Violin', role: 'The second violin', line: 'You come in after. Nobody notices until you don’t.', short: 'Violin II', joins: '{me} has come down from the gallery, out of breath.', nouns: 'second violin, violin two, second', the: 'the second violin',
        icon: BODY + '<path d="M10.5 10.5v7M13.5 10.5v7"/>' },
      C: { name: 'Viola', role: 'The viola', line: 'You’re the middle. You’ve heard all the jokes.', short: 'Viola', joins: '{me} has come in by the area steps, with a wet hat.', nouns: 'viola, viola player, violist, third', the: 'the viola',
        icon: BODY + '<path d="M9.6 10.8v6.4M12 10.8v6.4M14.4 10.8v6.4"/>' },
      D: { name: 'Cello', role: 'The cello', line: 'You’re underneath, holding it up.', short: 'Cello', joins: '{me} has come in at the stage door, with a cello.', nouns: 'cello, cellist, bass, fourth', the: 'the cello',
        icon: BODY + '<path d="M12 21v1.8"/><path d="M8.8 14h6.4M8.8 16h6.4M10 11h4M9.8 18h4.4"/>' }
    },
    start: { A: 'foyer', B: 'circle', C: 'band_room', D: 'stage_door' },
    startItems: { A: ['letter_a', 'part_a'], B: ['letter_b', 'part_b'], C: ['letter_c', 'part_c'], D: ['letter_d', 'part_d'] },
    watchText: 'You say nothing, and keep your eyes on {npc}’s hands. It’s what you do with a quartet: nobody ever looks at the faces.',
    waitText: 'You count a few bars’ rest. You’re good at it. It’s half the job.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words. Useful ones: *look* (*l*), *examine* (*x*) something, *take*, *open*, *read*, *use*, *search*, *inventory* (*i*), directions (*north* or *n*, *south*, *up*, *down*), *go to* a place you know, *talk to* someone, *ask* someone *about* something, *show* a thing *to* someone, *listen*, *wait* and *hint*. The others can’t see what you see. Tell them, in the Chat tab: an empty house carries.'
  };

  S.areas = { front: 'The House', boxes: 'The Boxes', behind: 'Behind the Iron', below: 'Below' };

  S.clock = { step: 1 };
  var SUNDAY = '1912-11-03';
  S.chapters = [
    { title: 'Tuning', sub: 'Half past seven', music: 'evening', time: 'night', date: SUNDAY, clock: '19:30', until: '19:56', step: 1,
      intro: {
        A: 'It’s raining in Candlewick Street, and it’s Sunday, and there’s nothing open in the whole length of it but one side of one pair of glass doors. *First violin by the front*, the letter said.\nYou play in a tea shop, behind a palm. Nine days ago, somebody who signs as “a Subscriber” sent you two guineas and a violin part, and said that there would be three guineas more on the night; that there would be an instrument, and three other people; and would you please bring nobody.\nYou haven’t brought anybody. It’s been bothering you all the way here, how easy that was.\nThe door swings shut behind you. Outside, in the rain, somebody has started to play a fiddle.',
        B: '*Second violin by the gallery door*, the letter said. So you’ve come in by the gallery door, and gone up eighty-six steps with your hand on the wall, and then down a good many more; and now at last there’s carpet.\nYou teach scales to children. Some of them bite. Nine days ago, somebody who signs as “a Subscriber” sent you two guineas, and the second violin of the most famous quartet in England; and asked you to play it once, in a theater, on a Sunday, and please to bring nobody.\nYou read that letter four times, looking for the catch. You told yourself that you’d find it when you got here.',
        C: '*Viola by the area steps.* Well, that’s about what you’d expect. You’ve heard all the jokes.\nSo you’ve come down the iron steps from the street, past the coal-hole and a row of ash cans, and in at a door that somebody had left on the latch; and you’re standing in a long low room underneath a theater, with your hat dripping, in front of a great many empty hooks.\nNine days ago, somebody who signs as “a Subscriber” sent you two guineas and a viola part, and asked you to bring nobody. They didn’t say that there’d be anybody here.\nThere’s a man at the far end in his shirtsleeves. He’s looking at you as if you’d come up through the floor.',
        D: 'You’ve brought the cello. You were told not to. *There will be an instrument*, it said in the letter; but you’ve had this one since you were eleven, and you weren’t going to leave it at home by itself on a Sunday. So you’ve paid for the seat beside you on the omnibus, and been charged for it as luggage too, and carried it the length of Pump Court in the rain. *Cello by the stage door.*\nThe old man in the hatch looks at you, and at the case, and at you. He gets up out of his green armchair. He takes the cello away from you without a word, and sits it down where he was sitting, and puts a blanket around it.\n“There,” he says. “Now then, duck. What’s your name, and what have you done?”'
      } },
    { title: 'Each', sub: 'Twenty to nine', music: 'mystery', time: 'night', date: SUNDAY, clock: '20:40', until: '21:08', step: 1,
      intro: {
        A: 'You and {B} are on the wrong side of it: or else it’s the right side. There’s a strip of boards about as wide as a bed, with two chairs on it and two stands; there’s the row of little flames along the edge; and beyond that there are nine hundred red seats with nobody in them. Behind you, there’s iron.\n“Well,” you say, just to hear it. It goes out over the stalls, and up, and comes down again off the roof as good as new. And from the other side of three tons of metal, {C} says, perfectly clearly, “Well what?”\nAn empty house carries. You’ll be able to talk, then, wherever you’ve got to.\nAnd out in the street there’s somebody still playing that fiddle. It’s the same tune. It’s been the same tune since you came.',
        B: 'There’s iron behind you, and {A} beside you, and nobody in front. You turn your card over. There’s nothing on the back.\n“Can you hear me?” says {C}, from the other side of the wall, in a perfectly ordinary voice. You can. You can hear {D} breathing. An empty house carries: whatever gets said out loud in one corner of it can be heard in all the others.\nAt the back of the circle a door has opened, with a yellow light in it, and a stout man in a checked vest is leaning over the rail to see what three tons have done to his stage. Somebody who owns a theater generally knows who’s sat in it.',
        C: 'So there are two of you in front, and there are two of you behind. You’re behind. You knock on the iron. It doesn’t so much as hum.\n“Well,” says {A}’s voice, as if it were at your elbow; and it turns out that you can talk straight through it. An empty house carries.\nYou read your card again. Somebody sat in your chair before you. You’ve got a fair idea where a viola player goes, when they’ve done being a viola player. They go downstairs. There’s one down there already.',
        D: 'The iron stops with a bump that you feel in your teeth; and there you are, you and {C}, on a stage with its front shut.\nThere’s a great deal of it behind you that you haven’t looked at: the dock, and the ropes, and a passage going off to where you left your cello in an armchair. Somewhere up over your head, a man is putting a brake on something, one notch at a time.\nSomebody sat in your chair before you. In your experience, if you want to know who’s been in a theater, then you ask the one who let them in.'
      } },
    { title: 'Two and Two', sub: 'Ten past nine', music: 'tension', time: 'night', date: SUNDAY, clock: '21:10', until: '21:46', step: 1,
      intro: {
        A: 'Over your head, on the right, in the nearer of the two boxes, a small red light gets brighter, and then goes dull again.\nHe’s been there since eight. He’ll have heard every word of that. An empty house carries upward, too.\n“Good evening,” says a pleasant, tired voice. “I wonder whether one of you would care to come and see me. Only the one, if you don’t mind. I find that I’m not very good at being looked at by two people at once.”',
        B: 'He’s been in that box since eight o’clock, and now he’s asked for a visitor. One at a time.\n“I’m not very good at being looked at by two people at once,” he says.\nYou look up at the other box, the one straight across from his. *No view of anything but each other*, Mr. Crisp said about them. He’d meant it as a complaint.\nIt’s a long way from there, with the naked eye. But there are things in the bar for that.',
        C: 'You read it out to them, all of it, and when you’ve finished there’s a silence on both sides of the iron. Somewhere under the stage a music stand goes over.\nShe was carried out through the stage door at five to eleven. It’s in the old man’s book. Nobody has asked what from.\n{D} has been looking at the floor; and now you’re looking at it, too. You’re sitting on a stage. It isn’t a floor at all, when you think about it. It’s a great many lids.',
        D: '“Carried”, you think. Plum never wrote that. He only wrote “out”. And he’s still got his thumb on that line.\nAt seventeen minutes to eleven it was dark, and the band had stopped. Ignatius wrote it on his wall. So that’s two things. Somebody had put out the light; and it can’t have been from the auditorium, because there’s only the one place in the whole house where you can do that.\nIt’s about ten steps from your chair.'
      } },
    { title: 'Other People’s Chairs', sub: 'Ten to ten', music: 'intrigue', time: 'night', date: SUNDAY, clock: '21:50', until: '22:17', step: 1,
      intro: 'It goes up as it came down, with great tact; and there are the other two.\nYou’ve been talking to one another through a wall for more than an hour, and you’d forgotten that you’ve hardly met. One of you is a good deal shorter than their voice. Nobody knows what to do with their hands.\nThere’s a new card on every stand.\n“You’ve each sat in one chair, and looked at one part. That’s what went wrong the last time,” it says. “Everybody change. See what’s been left in the one you’ve got; and then go and ask whoever left it.”' },
    { title: 'All', sub: 'Twenty past ten', music: 'finale', time: 'night', date: SUNDAY, clock: '22:20', until: '22:41', step: 1,
      intro: 'She’s in the middle of the stage, on her knees, with her back to you, doing the boards. She’s been doing the boards for some time.\nThe four of you have got up. Nobody decided to. You’re standing in a row, like people who’ve come about a situation. Somebody says, “Miss Cade?” and it goes out over nine hundred seats, and up, and comes back.\nShe wrings the cloth out. She turns around for the bucket; and she sees your shoes.' }
  ];
  S.calendar = [
    { date: '1890-12-26', label: 'Boxing Night. The Marigold opens its doors' },
    { date: '1891-01-17', label: 'Seven cuts in the gallery rail', if: 'solved:rail' },
    { date: '1891-11-01', label: 'The first performance, on a Sunday. It stops at 10.43', if: 'one|solved:order|solved:takings' },
    { date: '1893-05-08', label: 'Hallett & Co. print it: four parts, and no score' },
    { date: '1912-08-06', label: 'The day after Bank Holiday. Somebody comes back in', if: 'thumb' },
    { date: '1912-11-03', label: 'Tonight' }
  ];

  // ================================================================ ROOMS
  // One house, shut in two by the iron from twenty to nine until ten to ten: A and B in front of it, C and D behind.
  var FRONT = ['A', 'B'], BEHIND = ['C', 'D'];
  S.open = 3;   // (and then everybody knows the way about)
  var NO_IN = [{ say: 'There’s only the wall of the house that way, in red paper with gold marigolds on it. Somebody has counted them, one long evening. The figure’s in pencil, by the door.' }];
  var NO_UP = [{ say: 'That way there’s only air, and then the stalls. It’s been tried, Mr. Crisp says. By a man with a parasol.' }];
  var NO_BACK = [{ say: 'Brick, painted black as high as somebody could reach, and above that just brick.' }];
  var NO_LOW = [{ say: 'That way there’s a wall, and behind the wall there’s London.' }];
  var IRON_F = [{ if: 'heaving', say: 'It’s ready to go. It’s waiting for four pairs of hands.' }, { say: 'You’ve got as far as anybody gets. It’s three tons of iron, with a stage on the other side of it. There isn’t a pass door. Mr. Crisp was quoted nineteen pounds for one.' }];
  var IRON_B = [{ if: 'heaving', say: 'It’s ready to go. It’s waiting for four pairs of hands.' }, { say: 'The back of the iron: rivets, and rust, and a date in chalk. The stalls are on the other side. There isn’t a pass door. Mr. Crisp was quoted nineteen pounds for one.' }];
  S.rooms = {
    // ---------------------------------------------------------------- THE HOUSE
    foyer: {
      name: 'The Foyer', short: 'Foyer', of: FRONT, area: 'front', pos: [1.9, 7.2], amb: 'room', surface: 'stone',
      nouns: 'foyer, lobby, entrance, front hall, vestibule',
      desc: [
        { if: 'ch=0', say: 'The foyer of the Marigold, with one lamp lit out of six. Black and white tiles; a red stair, going up to the circle; a pair of red doors, with the stalls behind them; a box office with its shutter down, and a bar with its gate across. There’s a tall weighing machine with a dial for a face. Somebody has just mopped the floor, and has left the bucket, and gone. The street doors are behind you, to the south. Your chair will be on the stage: that’s *north*, through the red doors, and north again.' },
        { if: 'ch=1', say: 'The foyer, with one lamp lit out of six. In the middle of the black and white tiles a charwoman’s on her knees with a bucket, and she’s doing them one at a time. She doesn’t look up. The stalls are north, through the red doors. The box office is to the west, and the bar to the east; the red stair goes up to the circle; and the street doors are south, with the rain behind them, and that fiddle.' },
        { if: 'ch>=3', say: 'The foyer. The tiles are so clean that you find you’re walking on the black ones. The bucket’s gone. The stalls are north, the box office west, the bar east; the red stair goes up to the circle, and the street’s south.' },
        { say: 'The foyer, with one lamp lit out of six, and the tiles dry now, and so clean that you find you’re walking only on the black ones. There’s nobody here. The bucket’s gone as well. The stalls are north, through the red doors; the box office is west, and the bar east; the red stair goes up to the circle; and the street’s to the south.' }
      ],
      exits: { n: 'stalls', w: { to: 'box_office', label: 'the box office' }, e: { to: 'bar', label: 'the bar' }, u: { to: 'circle', label: 'the red stair' }, s: { to: 'street', label: 'the street doors' } },
      noexit: NO_IN,
      listen: [{ if: 'ch>=4', say: 'No fiddle. You’d stopped hearing it; and now you can hear that it isn’t there.' }, { if: 'ch=1', say: 'A wet cloth, going round. And, through the glass, a fiddle: up to the same place, and stop; and back to the beginning.' }, { say: 'Through the glass, a fiddle. It goes up to the same place every time; and it stops; and it goes back to the beginning.' }],
      smell: 'Wet stone, carbolic soap, and, underneath, twenty-two years of oranges.'
    },
    street: {
      name: 'Under the Canopy', short: 'Canopy', of: FRONT, area: 'front', pos: [1.9, 8.4], amb: 'rain', surface: 'stone',
      nouns: 'street, canopy, under the canopy, candlewick street, outside, pavement, sidewalk, front of the theater',
      desc: [
        { if: 'ch>=4', say: 'Candlewick Street, in the rain. There’s a dry place on the flagstones, next to the left-hand pillar, about the size of a man and a fiddle case. There’s nobody standing in it.' },
        { if: 'ch>=3', say: 'Candlewick Street, in the rain, which has settled in. The glass canopy keeps most of it off. The thin man with the fiddle is by the left-hand pillar, with his collar up and his case open at his feet. He’s stopped playing. He’s watching the doors. The foyer’s north, behind you.' },
        { say: 'Candlewick Street, in the rain. The Marigold has a canopy of glass and iron that keeps most of it off; the rest comes down in a row of long drips, like a bead curtain. By the left-hand pillar there’s a thin man in a coat with a velvet collar, playing the violin, with his case open at his feet. There’s a lamp, and a row of bills for next week; and a gate in the railings, where the area steps go down. The foyer’s north, behind you.' }
      ],
      exits: { n: { to: 'foyer', label: 'the glass doors' } },
      noexit: [{ say: 'You haven’t had your three guineas yet. And you’ve left somebody sitting on a stage.' }],
      listen: [{ if: 'ch>=3', say: 'Rain on glass, and drips, each with its own note. Nobody’s playing.' }, { say: 'The tune that everybody knows. He plays it better than anybody has a right to, in gloves with no fingers. And he gets to the end of the hundred and sixteenth bar; and he stops, and he listens.' }],
      smell: 'Rain, horses, and somebody’s Sunday dinner, a long way off.'
    },
    box_office: {
      name: 'The Box Office', short: 'Box office', of: FRONT, area: 'front', pos: [0.5, 7.2], amb: 'room', surface: 'wood',
      nouns: 'box office, ticket office, cage, booth, cashiers office',
      desc: [
        { say: 'A green wooden box, with just room in it for a stool and somebody small. There’s a brass cage across the front with CASHIER over it, and a shutter behind the cage, which is down. Tickets hang in four colors from their pegs. This year’s ledger lies open on the counter, and there’s a shelf of the others under it, back to 1890; and the brass tube of the cash railway comes in through the wall, with a chain hanging from it. The foyer’s *east*.' }
      ],
      exits: { e: 'foyer' },
      noexit: NO_IN,
      listen: 'A stamping clock, counting to itself. It does it out loud.',
      smell: 'Ink, pennies, and peppermint.'
    },
    bar: {
      name: 'The Stalls Bar', short: 'Bar', of: FRONT, area: 'front', pos: [3.3, 7.2], amb: 'room', surface: 'wood',
      nouns: 'bar, stalls bar, the bar, saloon',
      desc: [
        { say: 'The stalls bar, shut since eleven last night. There’s a zinc counter, wiped; two stools, with nobody on them; and a big looking glass behind it all, with ALDWINKLE’S STOUT across it in gold, so that you can’t see your own face without an advertisement on it. Six red fire buckets stand on a pair of shelves. At the end of the counter there’s a brass rack of opera glasses, for hire. The foyer’s *west*.' }
      ],
      exits: { w: 'foyer' },
      noexit: NO_IN,
      listen: 'Somewhere behind the counter, a tap that wants a new washer. It’s wanted one for some time. It’s in three-four.',
      smell: 'Stout, and the cloth that it was wiped up with.'
    },
    stalls: {
      name: 'The Stalls', short: 'Stalls', of: FRONT, area: 'front', pos: [1.9, 5.8], amb: 'room', surface: 'wood',
      nouns: 'stalls, auditorium, seats, orchestra, house, theater, red seats',
      desc: [
        { if: 'ch>=3', say: 'Nine hundred red seats, and every one of them pointing at four chairs. The iron’s up. From down here you can see the whole of the stage, right back to the brick: it looks smaller with the lid off. There’s a box on either side, high up, with red curtains, and the big gold arch between them with its cherub asleep on the top. The stage is north. The foyer’s south. The little dark stair to the east goes up to the stage box.' },
        { if: 'iron', say: 'Nine hundred red seats, with nobody in them, and the lights along the edge of the stage shining on three tons of iron. SAFETY CURTAIN, it says. In front of it there are two chairs and two music stands, looking as if they’d been put out for the ash man. On either side there’s a box, high up, with red curtains; and over everything the big gold arch, with its cherub asleep on the top. A flight of steps at the side goes *up* to the chairs. The foyer’s south. To the east there’s a little dark stair, which only goes to the stage box.' },
        { say: 'Nine hundred red seats, with nobody in them, and an aisle down the middle with programs lying about in it from last night. On either side there’s a box, high up, with red curtains; and over everything a big gold arch, with a cherub asleep on the top. The stage is *north*, across the end of the orchestra pit: there’s one plain gas lamp burning on it, and there are four chairs around the lamp. The foyer’s south.' }
      ],
      exits: {
        n: { to: 'stage', if: '!iron', label: 'the stage', fail: IRON_F },
        u: { to: 'apron', hidden: '!iron', label: 'the steps to the chairs' },
        e: { to: 'box_ps', if: 'ch>=2', label: 'the little stair to the stage box', fail: [{ if: 'ch=1', say: 'You go up six steps in the dark, and there’s a door at the top. It opens an inch, and there’s cigar smoke in the inch.\n“Not just yet, I think,” says a pleasant, tired voice. “You haven’t anything to ask me. It would only be embarrassing for both of us.”\nIt shuts.' }, { say: 'There’s a cord across the bottom of the stair, and a card on the cord: RESERVED.' }] },
        s: 'foyer'
      },
      noexit: NO_IN,
      listen: [{ if: 'iron', say: 'The flames along the front of the stage, all going *hush* together. And voices, from nowhere in particular: the other three.' }, { say: 'Nine hundred empty seats make a sound. It’s the sound that you hear when you’ve said something, and nobody has laughed.' }],
      smell: 'Plush, gas, and orange peel.'
    },
    apron: {
      name: 'In Front of the Iron', short: 'In front', of: FRONT, area: 'front', pos: [1.9, 4.5], amb: 'room', surface: 'wood',
      nouns: 'apron, front of the stage, in front of the iron, chairs, two chairs, forestage, my chair',
      desc: [
        { if: 'heaving', say: 'The strip of boards in front of the iron. It’s different. You couldn’t say how; but it isn’t sitting there any more. It’s hanging. There’s a hand’s breadth of a handle low down on either side of it, and the two of you, and the two of them.' },
        { say: 'A strip of boards about as wide as a bed, with a row of little flames along one side of it and a wall of iron along the other. Two chairs; two stands, with two candles on each; the first violin on the one chair, and the second on the other. SAFETY CURTAIN, it says behind you, from one end to the other, and then, a good deal smaller, what it weighs. There are steps *down* to the stalls.' }
      ],
      exits: { d: { to: 'stalls', label: 'the steps to the stalls' }, n: { to: 'stage', if: '!iron', label: 'the stage', hidden: 'iron', fail: IRON_F } },
      noexit: IRON_F,
      listen: 'The flames, along the edge. And on the other side of the iron, quite clearly, somebody turning over a page.',
      smell: 'Hot dust, and gas, and rosin.'
    },
    box_ps: {
      name: 'The Stage Box', short: 'Stage box', of: FRONT, area: 'front', pos: [3.3, 5.8], amb: 'room', surface: 'wood',
      nouns: 'stage box, box, his box, fairfaxs box, authors box, sir julians box',
      desc: [
        { if: 'ch>=4', say: 'Two gilt chairs, a shelf for a lady’s fan, and a saucer with four cigar ends in it. The curtain’s been drawn right back. You can see the whole of the stage from here: you can see the people on it better than they can see one another.' },
        { say: 'A box, in both senses: red paper, a red curtain, two gilt chairs, a gilt shelf for a lady’s fan. There isn’t a light in it, except for the one. In the chair at the back, out of the way of the stage, sits a handsome man of fifty or so, in evening dress, on a Sunday, with a cigar. He gets up when you come in. He’s that sort of a man. The stair goes *west*, down to the stalls.' }
      ],
      exits: { w: { to: 'stalls', label: 'the little stair to the stalls' } },
      noexit: NO_UP,
      listen: 'A watch, going, in somebody’s waistcoat. It’s a good one.',
      smell: 'A cigar that cost more than your coat.'
    },
    // ---------------------------------------------------------------- UPSTAIRS
    circle: {
      name: 'The Circle', short: 'Circle', of: FRONT, area: 'boxes', pos: [3.3, 9.6], amb: 'room', surface: 'wood',
      nouns: 'circle, balcony, dress circle, upstairs',
      desc: [
        { if: 'ch=0', say: 'The circle: seven curved rows of red seats, with their dust sheets off, and folded, and stacked at the end of the front row, as if it mattered. The big chandelier hangs out in the middle of the air with nothing lit in it. Over the rail you can see right down on to the stage, where there’s one lamp burning, and four chairs around it. One of those will be yours: it’s *down* the stairs to the foyer, and then north, and north. There’s a yellow glass door to the west, with OFFICE on it. The stair to the gallery goes up. The boxes are around to the north.' },
        { if: 'ch>=3', say: 'The circle, and the iron up, and the stage laid out below you like something in the palm of a hand: four chairs, in a half ring, with the lamp in the middle. There’s a card propped on the carpet by the stairs, WET FLOOR. The office is west, and the gallery’s up. The boxes are around to the north. The stairs go down to the foyer.' },
        { say: 'The circle: seven curved rows of red seats, and the big chandelier, out in the middle of the air, with nothing lit in it. Below you, where the stage was, there’s a flat gray wall with two people’s chairs in front of it. Somebody has just washed the landing, and has propped a card up on the carpet: WET FLOOR. The office is west, behind the yellow glass. The gallery stair goes up. The boxes are around to the north. The stairs go down to the foyer.' }
      ],
      exits: {
        d: { to: 'foyer', label: 'the stairs to the foyer' }, w: { to: 'office', label: 'the yellow glass door' }, u: { to: 'gallery', label: 'the gallery stair' },
        n: { to: 'box_op', if: 'ch>=2', label: 'the box across from his', fail: [{ say: 'It’s locked. There’s a card in the brass holder on the door, gone brown: *Mr. S. Hallett*. Nobody has ever taken it out.' }] }
      },
      noexit: NO_UP,
      listen: [{ if: 'ch<3', say: 'Behind the yellow glass, a man is counting, under his breath, and enjoying it.' }, { say: 'The gas, and the rain on the roof. You’re closer to it up here.' }],
      smell: 'Plush, lavender, and mothballs.'
    },
    office: {
      name: 'Mr. Crisp’s Office', short: 'Office', of: FRONT, area: 'boxes', pos: [1.9, 9.6], amb: 'room', surface: 'wood',
      nouns: 'office, crisps office, mr crisps office, managers office',
      desc: [
        { if: 'ch>=4', say: 'Mr. Crisp’s office, with the fire nearly out, and the chair pushed back, and the door open. He went down the stairs two at a time. He hasn’t done that since the Coronation.' },
        { say: 'Mr. Crisp’s office: a good fire; a rolltop desk with three piles of paper on it, and a spike; a green safe; and a red leather chair, with Mr. Crisp in it. All along one wall there are photographs of people in rows, a row to a year. There’s a brass birdcage on a chain by the door with nobody living in it. A speaking tube stands by the desk on a brass stalk, like a flower that somebody has talked to too much. The circle’s *east*.' }
      ],
      exits: { e: { to: 'circle', label: 'the circle' } },
      noexit: NO_IN,
      listen: [{ if: 'ch>=4', say: 'The fire, settling.' }, { say: 'Gold, going from one hand to the other. Ten of them. He’s checking that there are still ten.' }],
      smell: 'Coal, cigars, and hair oil; and some way behind that, parrot.'
    },
    gallery: {
      name: 'The Gallery', short: 'Gallery', of: FRONT, area: 'boxes', pos: [3.3, 10.8], amb: 'room', surface: 'wood',
      nouns: 'gallery, gods, the gods, top, upper gallery',
      desc: [
        { if: 'ch>=3', say: 'The gods. Bare benches, as steep as a ladder, and the roof so low that you could write your name on it: people have. From up here the stage is a lit matchbox with four chairs in it. You could hear a pin drop on that stage; and you could very nearly say what sort of a pin it was. The stair goes down.' },
        { say: 'The gods: sixpence on a weekday, and bring your own cushion. They’re bare benches, as steep as a ladder, and the roof’s so low that you could write your name on it: people have. In front there’s a brass-topped rail, to keep the front row from arriving in the stalls. The top step of the stair has a hollow worn in it, just where you’d sit, if you’d come up here to be by yourself. The stair goes down.' }
      ],
      exits: { d: { to: 'circle', label: 'the gallery stair' } },
      noexit: NO_UP,
      listen: 'Everything. The fire in the office. The rain. Somebody’s shoes, a hundred feet away, on a stage. It’s the worst seat in the house, and there’s nowhere that you’d hear better.',
      smell: 'Varnish, gas, and oranges, oranges, oranges.'
    },
    box_op: {
      name: 'The Box Opposite', short: 'Far box', of: FRONT, area: 'boxes', pos: [3.3, 8.4], amb: 'room', surface: 'wood',
      nouns: 'box opposite, opposite box, halletts box, other box',
      desc: [
        { if: 'ch>=4', say: 'Mr. Hallett’s box: two gilt chairs, and the dust of nine years, and a clean place on the cushion of the one where you’ve been sitting. Across the way the other box has its curtain open.' },
        { say: 'Two gilt chairs, and a good deal of dust: nobody’s sold this box since the Coronation. The cushion of the left-hand chair still has somebody’s shape in it. You can see about a third of the stage, if you lean. What you can see perfectly, straight across nine hundred seats of nothing, is the other box; and the shirt front in it; and the two white hands. The circle’s *south*.' }
      ],
      exits: { s: { to: 'circle', label: 'the circle' } },
      noexit: NO_UP,
      listen: 'You can hear him breathe out. You can’t hear what he says. He’s learned how to talk in a box.',
      smell: 'Dust, and a very old pomade.'
    },
    // ---------------------------------------------------------------- BEHIND
    stage: {
      name: 'The Stage', short: 'Stage', of: BEHIND, area: 'behind', pos: [1.9, 1.7], amb: 'room', surface: 'wood',
      nouns: 'stage, the stage, boards, chairs, four chairs, my chair',
      desc: [
        { if: 'ch>=4 ada', say: 'The stage of the Marigold, with the iron up, and the lamp in the middle, and four chairs around it. There’s somebody in every one of them who ought to be. Along the brick at the back stands everybody else, with their hats in their hands. There’s a lot of dark out in front. It isn’t an empty dark any more.' },
        { if: 'ch>=4', say: 'The stage, with the iron up, and nine hundred seats looking in. Four chairs, in a half ring, around the lamp. Between you and the brick at the back there’s a stretch of wet boards, and a bucket, and a woman in a sacking apron on her knees beside it, about as far away as the other side of a street.' },
        { if: 'ch>=3', say: 'The stage, with the iron up: four chairs, in a half ring, around one plain gas lamp on a stalk; four stands; four instruments, each on its own chair. In front there’s the gold arch, and then all those seats. Behind you there’s a tall something under a cloth, at the back, by the brick. The prompt corner’s west and the scene dock’s east; the trap steps go down, and the fly ladder goes up; and the stalls are south, now that you can get to them.' },
        { if: 'heaving', say: 'The stage, with its front still shut. But the iron isn’t sitting there any more. It’s hanging. There’s a handle low down on either side of it. Two of you here, and two of them there.' },
        { if: 'iron', say: 'The stage of the Marigold, with its front shut. The back of the iron’s a good deal less polite than the front: rivets, and rust, and a date in chalk. There’s the one plain gas lamp, on its stalk; and two chairs, and two stands, with two candles on each; the viola on the one chair, and the cello on the other. A tall something stands at the back under a cloth, roped, with a label: FOR MONDAY. The prompt corner’s west, and the scene dock’s east. The trap steps go down. The fly ladder goes up, a long way.' },
        { say: 'The stage of the Marigold: a great many boards, sloping a little toward you; a great deal of rope going up into the dark; and, a long way back, brick. In the middle there’s one plain gas lamp on a stalk, and four chairs around it, two and two, with a stand to each, and two candles on each of the stands. There’s an instrument on every chair. At the back a charwoman’s finishing off the boards. Beside her there’s a tall something under a cloth, roped, with a label: FOR MONDAY. The stalls are south. The prompt corner’s west, and the scene dock’s east; the trap steps go down, and the fly ladder goes up.' }
      ],
      exits: {
        s: { to: 'stalls', if: '!iron', label: 'the stalls', fail: IRON_B },
        w: { to: 'prompt', label: 'the prompt corner' }, e: { to: 'dock', label: 'the scene dock' }, d: { to: 'trap_room', label: 'the trap steps' }, u: { to: 'fly_floor', label: 'the fly ladder' }
      },
      noexit: NO_BACK,
      listen: [{ if: 'ch>=4', say: 'A cloth, going around. The rain. Three other people, not saying it.' }, { if: 'iron', say: 'The lamp, hissing. And through the iron, as if there weren’t any, {A} and {B}.' }, { say: 'The lamp, hissing. Ropes, creaking, high up, the way that a ship does. And your own shoes, sounding like somebody important’s.' }],
      smell: 'Gas, size, rope, and wet boards.'
    },
    prompt: {
      name: 'The Prompt Corner', short: 'Prompt', of: BEHIND, area: 'behind', pos: [0.5, 1.7], amb: 'room', surface: 'wood',
      nouns: 'prompt corner, prompt, corner, gas table, stage managers corner',
      desc: [
        { if: 'ch>=3', say: 'The prompt corner: the tall desk, with its drawer open; the mouth of the speaking tube; and the gas table, five brass taps in a row, where you’ve been. The stage is east. The passage to the stage door’s west.' },
        { say: 'The corner that the whole house is worked from: it’s about as big as a pantry. There’s a tall desk, for the prompt book, with one drawer. There’s the mouth of a speaking tube, which goes up to the office. And on the wall, under a gauge, there’s the gas table: five brass taps in a row, each with a number on it, and every flame in the building on the other end of one or another of them. The stage is *east*. A passage goes *west* to the stage door.' }
      ],
      exits: { e: 'stage', w: { to: 'stage_door', label: 'the stage-door passage' } },
      noexit: NO_BACK,
      listen: [{ say: 'The gas, going by behind the wall, to wherever it’s wanted. Once in a while the speaking tube clears its throat.' }],
      smell: 'Gas, brass polish, and peppermints.'
    },
    stage_door: {
      name: 'The Stage Door', short: 'Stage door', of: BEHIND, area: 'behind', pos: [-0.9, 1.7], amb: 'room', surface: 'stone',
      nouns: 'stage door, door, hatch, plums hatch, doorkeepers box, lodge',
      desc: [
        { if: 'ch>=4', say: 'The hatch, the board of keys, the stove, and the green armchair, with a cello in it, and a cat on the cello. The big book’s lying open on its ledge. There’s nobody’s thumb on it.' },
        { if: 'ch>=1', say: 'The inside of the stage door, with both of its bolts shot. Mr. Plum’s standing up, in his hatch, because there’s somebody in his chair: it’s your cello, in a blanket, and now there’s a cat on top of that. There’s a stove with a kettle on it; a board with four keys on it, and some hooks; and a big book on a chain. The brass tube of the cash railway comes in up by the ceiling. The passage goes *east*, to the prompt corner.' },
        { say: 'The inside of the stage door: a hatch, and a stove with a kettle on it, and a green armchair, with your cello sitting up in it in a blanket like somebody’s aunt. There’s a board with four keys on it, and some hooks, and a big book on a chain, which you’ve just been written down in. The brass tube of a cash railway comes in up by the ceiling. The passage goes *east*, to the prompt corner, and the stage is the other side of that.' }
      ],
      exits: { e: { to: 'prompt', label: 'the passage to the prompt corner' }, out: { to: 'street', if: 'never', noMap: true, label: 'Pump Court', fail: [{ if: 'ch=0', say: '@plum: You’ve only just *come*, duck.' }, { say: '@plum: Bolted. Eight o’clock, Sundays. Mr. Crisp’s rule. They go out, and then they come back; and then they want to go out *again*.\nHe looks at the bolts.\n@plum: And you’ll not get round to the front that way, neither. There isn’t any round.' }] } },
      noexit: NO_BACK,
      listen: 'The kettle, thinking about it. Rain in the court. A cat, going like a small mill.',
      smell: 'Coke, tea, pipe, and cat.'
    },
    dock: {
      name: 'The Scene Dock', short: 'Dock', of: BEHIND, area: 'behind', pos: [3.3, 1.7], amb: 'room', surface: 'stone',
      nouns: 'dock, scene dock, scenery, store, paint shop',
      desc: [
        { if: 'cage_open', say: 'The scene dock, with the moonlit garden pulled to one side, and the colonnade, and the forest. Behind them, where nobody’s been for twenty-one years, stands the old trap cage. You left the lamp on. You find that you’d rather not turn it off. The stage is *west*.' },
        { say: 'It’s where the scenery lives: a stone barn of a place, with a moonlit garden, a colonnade, a forest and half a street in it, all leaning up against one another, as flat as toast. There’s a wicker hamper with the lid down. Just inside the door a pantomime giant’s head, as tall as you are, looks over your shoulder at nothing in particular. There are great doors on the court, with a bar across them, and the rain’s coming in underneath. The stage is *west*.' }
      ],
      exits: { w: 'stage' },
      noexit: NO_BACK,
      listen: 'Rain, under the big doors. Canvas, moving a very little, as though there were weather in the garden.',
      smell: 'Size, and paint, and wet stone.'
    },
    fly_floor: {
      name: 'The Fly Floor', short: 'Fly floor', of: BEHIND, area: 'behind', pos: [1.9, 0.4], amb: 'tower', surface: 'wood',
      nouns: 'fly floor, flies, fly gallery, up, ropes, winch',
      desc: [
        { if: 'ch>=4', say: 'The fly floor: ropes, and the winch, and a mug with its tea gone cold. Nobody’s up here. Nobody has ever been able to say that before, he’d tell you, with the house open.' },
        { say: 'Thirty-two rungs; and the eleventh one turns. It’s a narrow floor along the side wall, a long way up, with a rail on the one edge and the whole air of the stage on the other side of the rail. About twenty ropes come down out of the dark to a row of cleats, each with its number in blue chalk. In the middle of it all is the winch that works the iron, with a brass wheel, and a brake, and a green guard. Somebody has written all over the wall behind it, neatly, in chalk. The ladder goes *down*.' }
      ],
      exits: { d: { to: 'stage', label: 'the fly ladder' } },
      noexit: [{ say: 'It’s a ladder or it’s forty feet.' }],
      listen: 'Ropes. They’re never quite quiet. Ignatius says that he can tell you which of them it is.',
      smell: 'Hemp, chalk, and cold tea.'
    },
    // ---------------------------------------------------------------- BELOW
    trap_room: {
      name: 'The Trap Room', short: 'Trap room', of: BEHIND, area: 'below', pos: [1.9, 3.1], amb: 'tunnel', surface: 'stone',
      nouns: 'trap room, traps, cellar, under the stage, understage, below',
      desc: [
        { if: 'ch=2', say: 'The underside of the stage: posts, and beams, and the floor of somebody else’s evening, eleven feet over your head. A charwoman has got a lamp down here, and she’s sweeping. She’s doing one place in the middle of the floor, quite slowly, and then she’s doing it again. Over that place there’s a square lid in the boards, with two iron bolts. New ropes hang beside it, and a platform, and a cage full of weights with 182 chalked on it, for Monday. There’s a wooden chest of iron weights, and a board of plans on the wall. The band room’s *west*. The steps go *up* to the stage.' },
        { say: 'The underside of the stage: posts, and beams, and the floor of somebody else’s evening, eleven feet over your head. In the middle there’s a square lid in the boards, with two iron bolts. New ropes hang beside it, and a platform, and a cage full of weights with 182 chalked on it, all roped off, with a label: FOR MONDAY. There’s a wooden chest of iron weights, and a board of plans on the wall. The band room’s *west*, through the lit door. The steps go *up* to the stage.' }
      ],
      exits: { u: { to: 'stage', label: 'the trap steps' }, w: { to: 'band_room', label: 'the band room' } },
      noexit: NO_LOW,
      listen: [{ if: 'ch=2', say: 'A broom. It stops, and it stays stopped for a bit, and it goes on.' }, { say: 'Somebody walks across the stage, over your head. You can tell which leg it is that they favor.' }],
      smell: 'Cold stone, tallow, and machine oil.'
    },
    band_room: {
      name: 'The Band Room', short: 'Band room', of: BEHIND, area: 'below', pos: [0.4, 3.1], amb: 'room', surface: 'stone',
      nouns: 'band room, music room, bandroom',
      desc: [
        { if: 'ch>=4', say: 'The band room, with the gas turned down. The music’s been put out for Monday. On the row of hooks there are thirteen bowlers’ worth of nothing; and on number four there isn’t a straw hat.' },
        { if: 'ch=3', say: 'The band room. Mr. Dovey’s where he was, at the long table, with his music in front of him: he hasn’t put any of it away. Over at the sink a charwoman’s filling a bucket, with her back to the room. There’s the row of hooks, and the shelf of cases; there’s the bust in the corner, looking as if nobody had ever had his hat off. The trap room’s *east*, through the bead curtain. The pit’s *south*.' },
        { if: 'ch=0', say: 'It’s a long low room with a vaulted ceiling, like a wine cellar that’s been left to musicians: a table, a stove, a sink; a row of numbered hooks; and a shelf the length of one wall, crammed with black cases in every shape there is. In the corner there’s a big plaster bust with a bowler hat on. A thin man in his shirtsleeves is laying out band parts, and has stopped with one in his hand. The area door’s behind you. Your chair’s on the stage: that’s *east*, through the bead curtain, and then up the steps.' },
        { say: 'It’s a long low room with a vaulted ceiling, like a wine cellar that’s been left to musicians: a table, a stove, a sink; a row of fourteen numbered hooks; and a shelf the length of one wall, crammed with black cases in every shape there is. In the corner there’s a big plaster bust with a bowler hat on. Mr. Dovey’s at the table, laying out the parts for Monday. He’s been laying out the same one for some time. The trap room’s *east*, through a bead curtain. An iron door to the *south* goes into the pit.' }
      ],
      exits: { e: { to: 'trap_room', label: 'the bead curtain' }, s: { to: 'pit', label: 'the iron door to the pit' } },
      noexit: [{ if: 'ch=0', say: 'You’ve only just come in out of the rain. And there’s five guineas in going the other way.' }, { say: 'There’s the area door, where you came in. You left it on the latch, as you’d found it. It’s locked now; and there’s a nail beside it, for a key, with no key on the nail.' }],
      listen: [{ if: 'ch<4', say: 'The stove. The beads in the doorway, ticking against one another after somebody’s gone through. Mr. Dovey, moving a lozenge from one side to the other.' }, { say: 'The stove. Nobody’s been through the beads for a while.' }],
      smell: 'Rosin, coke, lozenges, and wet hat.'
    },
    pit: {
      name: 'The Orchestra Pit', short: 'Pit', of: BEHIND, area: 'below', pos: [0.4, 4.4], amb: 'room', surface: 'wood',
      nouns: 'pit, orchestra pit, orchestra',
      desc: [
        { if: 'ch>=3', say: 'The pit: fourteen stands, and a kettledrum, and an old upright piano with its front off. It’s open to the sky, or anyhow to the chandelier. You can’t see the stage from in here, only the edge of it. You never can. That’s what it’s for. The band room’s *north*.' },
        { say: 'You come out at the bottom of a sort of a brass-railed trench, with the stalls on the one side of it and the iron on the other, and both of them well over your head. Fourteen stands; a kettledrum; a high stool, for the conductor; an old upright piano, with its front off. There used to be a ladder up to the stalls. The management had it taken away, after a trombonist. The band room’s *north*.' }
      ],
      exits: { n: { to: 'band_room', label: 'the band room' } },
      noexit: [{ say: 'The rail’s eight feet up. You could hand something over it, if there were anybody there to take it. You couldn’t hand yourself.' }],
      listen: 'The kettledrum, humming along with the gas. Nobody’s touched it. It can’t help it.',
      smell: 'Brass, spit, and dust.'
    }
  };

  // ================================================================ THINGS
  var EACH = ['a', 'b', 'c', 'd'], PL = { a: 'A', b: 'B', c: 'C', d: 'D' };
  var KEEP_PART = [{ say: 'It’s your part. It’d be no use to anybody else: that’s the whole trouble with a quartet.' }];
  var KEEP_IT = [{ say: 'You’d better hang on to it. Tell them what it says.' }];
  S.items = {
    // ---- what C finds on the shelf
    adacase: {
      name: 'violin case', nouns: 'violin case, case, black case, her case, a c case, second violins case', at: 'offstage', art: 'qt_case', keep: [{ say: 'It’s waited in this room for twenty-one years. It can stay with you for an hour.' }],
      desc: [
        { if: 'case_open', say: 'A black violin case, the cheap kind, looked after. A.C., in white paint, and a railway label: LEIPZIG. There’s the shape of a violin in the blue plush inside it, and that’s all there is in it now.' },
        { say: 'A black violin case, the cheap kind, looked after. Somebody has painted A.C. on the lid, in white, with a very small brush. There’s half of a railway label on the side: LEIPZIG. It weighs a little more than nothing. (*Open the violin case*.)' }
      ],
      verbs: {
        open: [
          { if: 'case_open', say: 'Blue plush, with a violin-shaped hole in it.' },
          { do: 'set:case_open give:gloves give:sixpence give:ticket clue:c_case sfx:unlock', say: 'The catches go up together. There isn’t a violin in it. She’d have had that in her hand.\nThere’s a pair of gray gloves, darned at both thumbs. In the right-hand glove, in the thumb of it, where you’d put it so as to be able to find it in the dark, there’s a sixpence. And tucked in the lid there’s the return half of a third-class ticket to Peckham Rye, for November 1, 1891.\nYou look at it for a while. It was raining that night, too; Mr. Dovey said so.\nYou’d run off without your hat, perhaps. You might run off without your gloves. But you’d take your *fare*.' }
        ],
        close: 'You press the catches down. They go together, like a pair of heels.'
      }
    },
    gloves: { name: 'gray gloves', nouns: 'gloves, gray gloves, grey gloves, pair of gloves, glove', at: 'offstage', art: 'qt_gloves', article: 'the', desc: 'Gray wool, darned at both of the thumbs in very small stitches. You’d have thought that she’d have come back for them. It was November.',
      verbs: { wear: 'They’re too small for you. They aren’t yours.' } },
    sixpence: { name: 'sixpence', nouns: 'sixpence, coin, tanner, silver coin, money, six pence', at: 'offstage', art: 'qt_sixpence', desc: 'A silver sixpence, with the old Queen on it, young. 1887. It’s been in the thumb of a glove since 1891. It’s still sixpence.' },
    ticket: { name: 'return half', nouns: 'ticket, return half, railway ticket, return ticket, train ticket', at: 'offstage', art: 'qt_ticket', desc: 'The half that gets you home. Printed on a small green card:\n“L.B. & S.C.R. Third Class. LUDGATE HILL to PECKHAM RYE. Nov. 1, 1891. Not transferable.”\nNobody’s ever clipped it.' },
    title_page: {
      name: 'title page', nouns: 'title page, title, manuscript, page, first page, front page, quartet', at: 'offstage', art: 'qt_page', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_title sfx:paper', say: 'One sheet of music paper, the top one. It’s been rolled for so long that it won’t lie flat. In a clear upright hand, with the ink gone brown:\n“QUARTET, on seven notes. For two violins, viola and violoncello. Ada Cade. Leipzig, 1886 – London, 1891.”\nUnder that, much smaller, there’s a list of everybody who’s ever said no to it. There are eleven of them. One has written, “Charming. Does your father know?”' }]
    },
    agreement: {
      name: 'agreement', nouns: 'agreement, contract, paper, promise, half sheet, signed paper', at: 'offstage', art: 'qt_agree', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_agree sfx:paper', say: 'Half a sheet of a club’s notepaper, in a big easy handwriting:\n“I, Julian Fairfax, will lend my name to Miss Cade’s quartet *for the time being*, since nobody will look at it with hers on it. On the night, after the last chord, I shall stand up in my box and say whose it is. J.F., October 12, 1891.”\nAnd under that, in the other hand, the clear one: “If he forgets, it will tell them itself. I have put my name in the last chord.”' }],
      docEnd: ['And under that']
    },
    // ---- what goes back and forth in the second hour
    deskkey: { name: 'small brass key', nouns: 'key, brass key, small key, desk key, drawer key, prompt desk key', at: 'offstage', art: 'qt_key', desc: 'A small brass key, warm from Mr. Crisp’s watch chain. There’s a tag on it, in his writing: PROMPT DESK. It’s no use at all up here.' },
    glasses: {
      name: 'opera glasses', nouns: 'opera glasses, glasses, binoculars, field glasses', at: 'offstage', art: 'qt_glasses', article: 'the', desc: 'Black leather and brass, with MARIGOLD stamped on them, and, under that, STOLEN FROM THE. They’re very good. Everything’s as near as your own hand, and has a small rainbow around it.',
      verbs: { use: [{ do: 'run:peer' }], look: [{ do: 'run:peer' }] }
    },
    program: {
      name: 'Mr. Hallett’s program', nouns: 'program, halletts program, old program, mr halletts program', at: 'offstage', art: 'qt_program', doc: true, keep: KEEP_IT, proper: true,
      desc: [{ do: 'pset:read_prog sfx:paper', say: 'An old program, for Sunday, November 1, 1891: HAYDN. — Interval. — FAIRFAX: Quartet (first performance). Some people call out the names of birds. This one did it with chords. He’s written down every one of them, all the way down the margin in pencil, in a small square hand:\n“10.05. A minor. 10.11. E. Ah. 10.19. H minor (B, they would say here). 10.30. C major, like a window! 10.40. F. looks at his watch, & smiles. 10.42. The footlights go. The house. Above the stage. The sides. 10.43. And the last? AND THE LAST??”\nAfter that there’s only the word “dark”, and a good deal of pencil where there aren’t any words.', }],
      docEnd: ['After that']
    },
    lightcard: {
      name: 'card from the drawer', nouns: 'card from the drawer, drawer card, light card, lights card, visiting card, old card', at: 'offstage', art: 'qt_lightcard', doc: true, keep: KEEP_IT,
      desc: 'A gentleman’s visiting card, with the front of it scratched out. On the back, in a big easy handwriting:\n“A tap to a bar. Float. House. Battens. Wings. *Pilot last*, or you will blow us all up. Be back in your chair before they strike a light.”'
    },
    plan: {
      name: 'rolled plan', nouns: 'plan, rolled plan, roll, setting plan, tracing, tracing paper, drawing', at: 'offstage', art: 'qt_plan',
      desc: 'A roll of tracing paper with a bit of string around it, and “Nov. 1, 1891. Mus. only. 4 chairs” on the outside in blue chalk. Ignatius sets a stage once, and then draws it from above, so that he could set it again in the dark. It’s got four circles on it, and a cross in each corner. It doesn’t say what was underneath.',
      verbs: { use: [{ do: 'run:lay_plan' }], open: [{ say: 'Four circles. Four crosses. You’d have to lay it over something.' }], 'use:with': [{ do: 'run:lay_plan' }], put: [{ do: 'run:lay_plan' }] }
    },
    cagecard: {
      name: 'florist’s card', nouns: 'florists card, card from the cage, florist card, small card', at: 'offstage', art: 'qt_cagecard', doc: true, keep: KEEP_IT,
      desc: 'A florist’s card with a gilt edge, tied on to the bars with a bit of wire. The writing’s thin, and very careful:\n“For the second desk. It was always yours. A.D.”'
    },
    hairpin: { name: 'hairpin', nouns: 'hairpin, hair pin, pin, tortoiseshell pin', at: 'offstage', art: 'qt_hairpin', desc: 'Tortoiseshell. One of its legs is broken. It was right down at the bottom, underneath everything.' },
    // ---- what was left in the instruments
    confession: {
      name: 'old cello part', nouns: 'cello part, old cello part, old part, confession, rests, manuscript part, folded sheet', at: 'offstage', art: 'qt_rests', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_conf', say: 'The last sheet of a cello part, in manuscript. There are eight bars’ rest at the foot of it; and somebody has written in them, in pencil, small, in an unsteady hand, a line to a bar:\n109. Ada. I ought to have told you this.\n110. I got up, with my bow in my hand. It’s nine steps to the corner.\n111. A gentleman had given me five pounds, on the stairs. It was for an effect.\n112. One.\n113. Two.\n114. Three.\n115. Four.\n116. Five.\nYou turn it over. “Somebody was clapping. When he’d done I struck a match, and went down to see what it was that I’d heard. I’ve been sorry for that five pounds for twenty-one years, and happy for all of them. Edmund.”' }],
      docEnd: ['You turn it over.']
    },
    bloom: {
      name: 'letter with a marigold in it', nouns: 'letter, marigold, marigold letter, unsent letter, pressed marigold, flower, doveys letter, letter with a marigold', at: 'offstage', art: 'qt_bloom', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_bloom', say: 'One marigold, pressed as flat as a stamp; and a letter around it, which has never been sent, in a thin, careful hand:\n“Dear Miss Cade, by the time that you read this you’ll have had them. There are forty dozen. I know that it’s a vulgar number. I’ve sat next to you for ten months and six days, and I haven’t said anything, because you were always counting. If you should care to”\nThat’s where it leaves off. There’s some arithmetic on the back.' }],
      docEnd: ['That’s where it leaves off.']
    },
    fivers: {
      name: 'four banknotes', nouns: 'banknotes, four banknotes, notes, money, five pound notes, fivers, twenty pounds, roll of notes', at: 'offstage', art: 'qt_fivers', article: 'the', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_fivers', say: 'Four Bank of England notes, for five pounds each, white, as big as handkerchiefs, rolled up as tight as a cigarette. They’ve never been spent. They’ve been rolled in a slip of paper with a line on it, in a big easy handwriting:\n“For the last page, all four desks. Burn them.”\nYou’ve seen that handwriting. It’s on a half sheet of club notepaper, in your other pocket.' }],
      docEnd: ['You’ve seen that']
    },
    tin: {
      name: 'tobacco tin', nouns: 'tin, tobacco tin, box, flat tin', at: 'offstage', art: 'qt_tin', keep: [{ say: 'He’s carried it for twenty-one years. You can carry it as far as the chairs.' }],
      desc: [{ if: 'told', say: 'The lid’s off. It’s empty. He’d lined it with a page of the *Strand* magazine.' }, { say: 'A flat tobacco tin, with the paint worn off at the corners. It’s full of strips of music paper, in four small rolls, each of them tied up with an end of violin string. He’s a tidy man. There are seven strips in each.\nThere ought to be eight.' }],
      verbs: { open: [{ do: 'run:tin_open' }] }
    }
  };

  // ---- each player's own: the letter, the printed part, the card on the stand, the seven strips
  var DOOR = { a: 'the street', b: 'the gallery stair', c: 'the area steps', d: 'the stage door' };
  var DESK = { a: 'first violin', b: 'second violin', c: 'viola', d: 'cello' };
  var PRINT = { a: 'VIOLINO PRIMO', b: 'VIOLINO SECONDO', c: 'VIOLA', d: 'VIOLONCELLO' };
  var REST = {
    a: 'Bars 106 to 116: no rest.', b: 'Bars 106 to 111: play. Bars 112 to 114: rest. Bars 115 and 116: play.',
    c: 'Bars 106 to 111: rest. Bars 112 to 116: play.', d: 'Bars 106 to 108: play. Bars 109 to 116: rest.'
  };
  EACH.forEach(function (x) {
    S.items['letter_' + x] = {
      name: 'letter', nouns: 'letter, invitation, subscribers letter, my letter, cream paper', art: 'qt_letter', doc: true, keep: KEEP_IT,
      desc: 'Good cream paper, and a clear upright hand that doesn’t join its letters up any more than it has to:\n“You are asked to play the ' + DESK[x] + ' in one performance of the Quartet by Sir Julian Fairfax, at the Marigold Theater, Candlewick Street, on Sunday, November 3, at 8. Please come at 7.30, by ' + DOOR[x] + '. The fee is five guineas. I enclose two. There will be an instrument. There will be three others. Please bring nobody. You will say that a quartet wants rehearsing. This one has had twenty-one years. — A Subscriber.”\nThere’s a little bar through the 7, the way they do it abroad.'
    };
    S.items['part_' + x] = {
      name: 'part', nouns: 'part, my part, music, sheet music, printed part, notes, staves, quartet, movement, first movement, second movement, third movement, bars, rests', art: 'qt_part', doc: true, keep: KEEP_PART,
      desc: [
        { if: 'one !solved:m1_' + x, do: 'puzzle:m1_' + x },
        { if: 'two solved:rests !solved:m2_' + x, do: 'puzzle:m2_' + x },
        { if: 'three solved:minute !solved:m3_' + x, do: 'puzzle:m3_' + x },
        { do: 'pset:read_part sfx:page', say: 'Your part: eight printed pages, gone soft with somebody else’s thumbs. It’s what everybody has. There’s never been anything else to have:\nQUARTET, by Sir Julian Fairfax. ' + PRINT[x] + '. London: Hallett & Co., 1893. Published in parts only.\nI. Allegro: each bar like the last one, a step on.\nII. Andante: there, and back again, as in a mirror.\nIII. Presto: and the same, upside down.\nAt bar 109 the light is to be lowered. ' + REST[x] + ' At the end of bar 116 the players stop.\nThere’s one wrong note in each of the three movements. You’ve written to the publisher. In nineteen years, you’d think that somebody would have said.' }
      ],
      docEnd: ['There’s one wrong note'],
      verbs: { play: [{ do: 'run:play' }], count: 'A hundred and sixteen bars, and then it stops.' }
    };
    S.items['card_' + x] = {
      name: 'card', nouns: 'card, cards, my card, card on the stand, note, message', at: 'offstage', art: 'qt_card', doc: true, keep: KEEP_IT,
      desc: [
        { if: 'isB solved:word3 !solved:who', do: 'puzzle:who', say: 'There’s nothing new on it. But somebody has taken the pencil out of the cello’s hand, and laid it on yours.' },
        { if: 'isD three solved:m3_a solved:m3_b solved:m3_c solved:m3_d !solved:word3', do: 'puzzle:word3', say: 'The cello has the pencil. Four letters, from the top: you’ve got the last of them yourself.' },
        { if: 'isA three !solved:minute', do: 'puzzle:minute', say: 'The first violin has the pencil. Nobody’s ever heard all of it. They’ve each got a minute of it, and it’s the same minute.' },
        { if: 'three', say: 'The newest of them, in the clear upright hand:\n“From the top: the third movement. I’m nearly sorry to have put you to all this trouble. Nearly.”' },
        { if: 'ch>=3', say: 'The newest of them, in the clear upright hand:\n“You’ve each sat in one chair, and looked at one part. That’s what went wrong the last time. Everybody change. See what’s been left in the one that you’ve got; and then go and ask whoever left it.”' },
        { if: 'isA ch=2 solved:word2 cage_open !solved:iron', do: 'puzzle:iron', say: 'The first violin has the pencil. It’s only arithmetic; but three other people have got most of it.' },
        { if: 'isC two solved:m2_a solved:m2_b solved:m2_c solved:m2_d !solved:word2', do: 'puzzle:word2', say: 'The viola has the pencil. Four letters, from the top.' },
        { if: 'isD two solved:gas !solved:rests', do: 'puzzle:rests', say: 'The cello has the pencil. Everybody’s got the whole of their own part, and nobody’s got anybody else’s.' },
        { if: 'two', say: 'The newest of them, in the clear upright hand:\n“What was it that went out, and who’d had time to do it? Count your rests. And then, from the top: the second movement.”' },
        { if: 'isA ch=2 fx6 !solved:tells', do: 'puzzle:tells', say: 'You’ve turned the card over, and you’re using the back of it. You’ve written down what he said to you, six times; and now you’ve only got to write down next to it what {B} saw.' },
        { if: 'ch>=2', say: 'The newest of them, in the clear upright hand:\n“That’s who wrote it. Now find out what stopped it. Two of you are in front, and two of you behind. So were they.”' },
        { if: 'isB one solved:m1_a solved:m1_b solved:m1_c solved:m1_d !solved:word1', do: 'puzzle:word1', say: 'The second violin has the pencil. Four letters, from the top. You ask for them one at a time, as you would with children; and they answer one at a time.' },
        { if: 'one', say: 'The newest of them, in the clear upright hand:\n“There’s a wrong note in your first movement. You thought that it was only you. You’d each thought so. Say it out loud. From the top: first violin, second violin, viola, cello.”' },
        { say: 'A plain white card, in a clear upright hand:\n“Somebody sat in your chair before you. Find out who. Find out what they did. Then come back, and sit down.”' }
      ]
    };
    S.items['strips_' + x] = {
      name: 'seven strips', nouns: 'strips, seven strips, last page, roll, strip, bars, my strips, page', at: 'offstage', art: 'qt_strips', article: 'the', keep: KEEP_PART,
      desc: [{ if: '!solved:page_' + x, do: 'puzzle:page_' + x }, { if: 'solved:page_a solved:page_b solved:page_c solved:page_d !solved:last_' + x, do: 'puzzle:last_' + x }, { say: 'Seven bars, in her own ink, side by side on the stand. After the seventh there’s a straight edge, where somebody’s used a knife.' }],
      verbs: { use: [{ if: '!solved:page_' + x, do: 'puzzle:page_' + x }, { say: 'They’re in order. There’s one bar short.' }], play: [{ do: 'run:play' }] }
    };
  });

  // ================================================================ WHAT STANDS ABOUT
  // Whose is which: each has their own, except in the fourth hour, when everybody has changed. (A has the cello then, B the viola, C the first violin, D the second.)
  var OWN = { violin1: 'isA|ch=3 isC|!ch=3', violin2: 'isB|ch=3 isD|!ch=3', viola: 'isC|ch=3 isB|!ch=3', cello: 'isD|ch=3 isA|!ch=3' };
  var TUNE = { violin1: 'tune_a', violin2: 'tune_b', viola: 'tune_c', cello: 'tune_d' };
  var LENS = { violin1: 'lens_c', violin2: 'lens_d', viola: 'lens_b', cello: 'lens_a' };
  var WHAT = {
    violin1: { name: 'violin', nouns: 'violin, first violin, fiddle, my violin, instrument, my instrument, f hole, strings, pegs', art: 'qt_violin', say: 'A violin, German, about a hundred years old, with a dark red varnish worn blond where hands go. Inside it there’s a label, in violet ink: *Marigold Th. 1st desk*. It’s the house’s own. It hasn’t been played for so long that it smells like a drawer.' },
    violin2: { name: 'violin', nouns: 'violin, second violin, fiddle, my violin, instrument, my instrument, f hole, strings, pegs', art: 'qt_violin', say: 'A violin. It’s brown, and plain, and a little small in the shoulders. Inside it there’s a label, in violet ink: *Marigold Th. 2nd desk*. Somebody has rubbed the back of the neck smooth with a thumb; and it wasn’t a big thumb.' },
    viola: { name: 'viola', nouns: 'viola, my viola, instrument, my instrument, f hole, strings, pegs, big violin', art: 'qt_viola', say: 'A viola, like a violin that’s been left out in the rain. It’s a good one. Inside it there’s a label, in violet ink: *Marigold Th. Va.* They’d run out of ink, or else of interest.' },
    cello: { name: 'cello', nouns: 'cello, house cello, violoncello, my cello, instrument, my instrument, f hole, strings, pegs, spike', art: 'qt_cello', say: 'A cello: not yours. Yours is in an armchair. This one is darker, and has a crack down the front that somebody has mended beautifully. Inside it there’s a label, in violet ink: *Marigold Th. Vc. NOT TO BE STOOD IN*.' }
  };
  S.features = {};
  Object.keys(WHAT).forEach(function (k) {
    var W = WHAT[k], t = TUNE[k], l = LENS[k];
    S.features[k] = {
      room: k === 'viola' || k === 'cello' ? 'stage' : ['stage', 'apron'], if: OWN[k], name: W.name, nouns: W.nouns, art: W.art,
      chipLabel: 'The ' + W.name, chipCmd: 'examine ' + W.name, tap: 'look',
      desc: [
        { if: 'ch=0 !solved:' + t, do: 'puzzle:' + t, say: W.say + '\nYou try a string, with your thumb. It’s somewhere near.' },
        { if: 'ch=0', say: W.say + '\nIt’s in tune. You’ve done what you can for it.' },
        { if: 'ch=3 !solved:' + l, do: 'puzzle:' + l, say: 'You’ve never held this one before. You do what anybody does with somebody else’s instrument: you tip it to the lamp, and look in at the hole.' },
        { if: 'ch=3', say: 'You’ve had everything out of it that was in it, and it sounds the better for it. You lay it back on its chair.' },
        { if: 'ch>=4 ada isB', say: 'She’s got it. It’s gone back under her chin as if it had been waiting for the kettle to boil.' },
        { if: 'ch>=4 told', say: W.say + '\nYou’ve got it in your hands. They’re not as steady as you’d like. (*Play* it, when it’s your turn.)' },
        { say: W.say }
      ],
      verbs: {
        play: [{ do: 'run:play' }], tune: [{ do: 'run:tuneup' }], turn: [{ do: 'run:tuneup' }], set: [{ do: 'run:tuneup' }], use: [{ if: 'ch=0 !solved:' + t, do: 'puzzle:' + t }, { do: 'run:play' }],
        search: [{ if: 'ch=3 !solved:' + l, do: 'puzzle:' + l }, { if: 'ch<3', say: 'You shake it, gently. Something in there shifts, and slides, and settles. Every old fiddle has got something loose in it. You’d want to have it off somebody, to go poking about in there; and it isn’t even yours.' }, { say: 'There’s nothing in it now but the sound.' }],
        open: [{ say: 'It’s glued. That’s what makes it an instrument, and not a box.' }],
        shake: [{ if: 'ch<3', say: 'Something in there shifts, and slides, and settles.' }, { say: 'It’s quite empty. It’s a surprisingly nice feeling.' }],
        take: [{ if: 'ch>=4 ada isB', say: 'You gave it back. It’s the best thing that you’ve done all night.' }, { say: 'It stays by its chair. An instrument that wanders about a theater on a Sunday comes back with somebody’s foot through it.' }],
        give: [{ do: 'run:give_violin' }],
        hold: [{ say: 'It’s lighter than you remember. They always are, other people’s.' }],
        listen: [{ say: 'You put your ear to the back of it. It’s humming, very quietly, along with everybody’s voices.' }]
      }
    };
  });

  var F = S.features, IRON_TXT = 'SAFETY CURTAIN, in letters as high as your knee; and then, a good deal smaller, along the bottom, as if it were something to be ashamed of: 3 TONS 4 CWT. TO BE LOWERED ONCE IN THE PRESENCE OF EVERY AUDIENCE.';
  Object.assign(F, {
    // ---- the four chairs
    chair: {
      room: ['stage', 'apron'], name: 'your chair', nouns: 'chair, my chair, seat, first chair, second chair, third chair, fourth chair, chairs', proper: true, art: 'qt_chair', chipLabel: 'Sit down', chipCmd: 'sit on chair', tap: 'look',
      desc: [
        { if: 'ch>=4 isB ada', say: 'She’s in it. She sat down in it without looking, like someone sitting down in their own kitchen.' },
        { if: 'ch=3', say: 'You’ve all moved round. It’s the same sort of chair as the last one: bentwood, with a cane seat, and a stamp under it, MARIGOLD. It feels like wearing somebody else’s hat.' },
        { if: 'isB ch<3', say: 'Bentwood, with a cane seat. It doesn’t stand quite still. Nor do the boards that it’s on: there’s a line cut in them, all the way around, as if somebody’d meant to take out the piece of floor with the chair on it.' },
        { say: 'Bentwood, with a cane seat, and a stamp under it, MARIGOLD. There’s a small felt pad on each of its feet. Somebody hates noise.' }
      ],
      verbs: { sit: [{ do: 'run:sit' }], use: [{ do: 'run:sit' }], take: 'It’s where it is for a reason. They’re all on a chalk mark.', push: 'It’s on a chalk mark. Somebody’s gone to some trouble over where it is.', look: [{ say: 'You look under it. MARIGOLD, and a bit of old chewing wax.' }] }
    },
    stand: {
      room: ['stage', 'apron'], name: 'music stand', nouns: 'stand, music stand, my stand, candles, candle, candlesticks', art: 'qt_stand', chipLabel: 'Your stand', chipCmd: 'examine music stand',
      desc: [
        { if: 'ch=0', say: 'A music stand, in black iron, with a brass candlestick on either arm of it and a new candle in each. They’re lit already. There’s a shelf, for your part. There isn’t any card, or any program. There’s nothing to tell you who’s asked you here.' },
        { if: 'ch>=4 told', say: 'Two candles, and a shelf. There’s seven bars of music on it, in strips.' },
        { say: 'Two candles, and a shelf; and there’s a new card on it every time you look away. You haven’t once seen who puts it there. You’ve *seen* a woman with a cloth.' }
      ],
      verbs: { read: [{ if: 'ch>=1', do: 'run:readcard' }, { say: 'There’s nothing on it yet but what you put there.' }], extinguish: 'You need them. And you’ve an idea that somebody would only light them again.', light: 'They’re lit.', blow: 'You need them.' }
    },
    lamp: {
      room: 'stage', name: 'lamp on a stalk', nouns: 'lamp, gas lamp, lamp on a stalk, standing lamp, gas standard, t piece, light', desc: 'One gas jet in a plain glass lantern, on an iron stalk a good deal taller than you are, screwed into a tap in the floor. It’s what a theater leaves on for itself when everybody’s gone home. They say that it’s for the ghosts. Ignatius says that it’s for the man who comes in first and doesn’t want to fall in the pit.',
      verbs: { extinguish: 'Then there’d be four people in the dark, with a hole in the floor somewhere. You’ve only just begun to suspect where.', turn: 'It comes up yellow, and it goes down blue. You leave it in the middle.' }
    },
    ironfront: {
      room: ['apron', 'stalls'], if: 'iron', name: 'safety curtain', nouns: 'iron, safety curtain, curtain, iron curtain, wall, front of the iron, weight', art: 'qt_iron', chipLabel: 'The iron', chipCmd: 'examine safety curtain',
      desc: [{ if: 'heaving', say: IRON_TXT + '\nIt’s hanging as easy as a picture. There’s a handle down at each corner.' }, { if: 'solved:word2', do: 'pset:saw_iron', say: IRON_TXT + '\nThere are twenty hundredweight to a ton. You’ve an idea that somebody behind it is going to ask you that.' }, { say: IRON_TXT + '\nA gray wall, from one side of the arch to the other, painted to look like a curtain by somebody who’d had one described to him.' }],
      verbs: {
        push: [{ if: 'heaving', do: 'run:heave' }, { say: 'You might as well push Candlewick Street.' }], pull: [{ if: 'heaving', do: 'run:heave' }, { say: 'There’s nothing to get hold of.' }], boost: [{ if: 'heaving', do: 'run:heave' }, { say: 'You get your fingers under the edge. It doesn’t even look down.' }],
        hold: [{ if: 'heaving', do: 'run:heave' }, { say: 'Cold, and a very little alive: all the gas in the house is humming in it.' }], open: [{ if: 'heaving', do: 'run:heave' }, { say: 'It isn’t a door. He was quoted nineteen pounds for a door.' }],
        knock: [{ say: 'It hurts your knuckles, and that’s all. “Yes?” says somebody politely from the other side.' }], listen: 'You put your ear to it. {C} and {D}, as large as life.'
      }
    },
    ironback: {
      room: 'stage', if: 'iron', name: 'back of the iron', nouns: 'iron, safety curtain, curtain, iron curtain, wall, back of the iron, rivets', art: 'qt_iron', chipLabel: 'The iron', chipCmd: 'examine back of the iron',
      desc: [{ if: 'heaving', say: 'It’s hanging as easy as a picture. You could get a hand under it. There’s a handle down at each corner.' }, { say: 'Rivets, and rust, and the undersides of two thick wire ropes. Somebody has chalked a date on it: *Nov. 1, 1891*. It’s been rained on, and painted around, for twenty-one years. Nobody’s wiped it off.' }],
      verbs: {
        push: [{ if: 'heaving', do: 'run:heave' }, { say: 'You might as well push Candlewick Street.' }], pull: [{ if: 'heaving', do: 'run:heave' }, { say: 'There’s nothing to get hold of.' }], boost: [{ if: 'heaving', do: 'run:heave' }, { say: 'You get your fingers under the edge. It doesn’t even look down.' }],
        hold: [{ if: 'heaving', do: 'run:heave' }, { say: 'Cold, and a very little alive: all the gas in the house is humming in it.' }], open: [{ if: 'heaving', do: 'run:heave' }, { say: 'It isn’t a door.' }],
        knock: [{ say: 'It hurts your knuckles, and that’s all. “Yes?” says somebody politely from the other side.' }], clean: 'You could. You find that you don’t want to. Somebody’s left that date there on purpose, for a long time.', listen: 'You put your ear to it. {A} and {B}, as large as life.'
      }
    },
    handle: {
      room: ['stage', 'apron'], if: 'iron heaving', name: 'handle', nouns: 'handle, handles, edge, grip, corner', chipLabel: 'Lift', chipCmd: 'pull handle', tap: 'look', desc: 'A plain iron handle, low down at the corner, painted over so often that it’s gone round. There are four of them. So it was *made* for four.',
      verbs: { pull: [{ do: 'run:heave' }], push: [{ do: 'run:heave' }], boost: [{ do: 'run:heave' }], hold: [{ do: 'run:heave' }], take: [{ do: 'run:heave' }], use: [{ do: 'run:heave' }] }
    },
    trapline: {
      room: 'stage', if: 'ch>=2', name: 'line in the boards', nouns: 'line, line in the boards, trap, lid, square, floor, boards, trapdoor, grave trap', chipLabel: 'The boards', chipCmd: 'examine line in the boards',
      desc: [{ if: 'solved:chalk ch>=3', say: 'A saw cut, as thin as a hair, four feet one way and four feet the other. The second violin’s chair stands right in the middle of it. It’s bolted now. You’ve been down and *looked*. And you still walk around it.' }, { if: 'ch>=3', say: 'A saw cut, as thin as a hair, four feet one way and four feet the other. It’s bolted. Somebody has chalked a very small cross in each corner.' }, { say: 'Once you look for them, there are lids all over this stage. Most of them have been nailed down for years. The iron’s come down across the front of one: there’s a saw cut that goes in under it, as thin as a hair, and doesn’t come out. So that one’s on {A} and {B}’s side; or half of it is.' }]
    },
    monday: {
      room: 'stage', name: 'tall thing under a cloth', nouns: 'tall thing, cloth, thing under a cloth, label, monday, tall box, dust cloth, rope', desc: 'It’s about as tall as a wardrobe, and it’s roped up like a parcel. FOR MONDAY. NOT TO BE TOUCHED, and that means you, Barnaby. Whatever it is, it isn’t tonight’s business.', verbs: { open: 'It’s roped. It’s labeled. It’s Monday’s.', search: 'It’s Monday’s.', pull: 'It’s Monday’s.' }
    },

    // ================================================================ THE HOUSE
    slate: { room: 'foyer', name: 'school slate', nouns: 'slate, school slate, chalk, sum, banister, the sum on the slate', if: 'ch>=1 ch<4', art: 'qt_slate', chipLabel: 'A school slate', chipCmd: 'examine school slate',
      desc: 'A school slate, in a wooden frame, hanging off the end of the banister by its string. There’s a bit of chalk tied on. It’s got a sum on it, about the gallery stairs. Somebody’s been doing it in capitals.', verbs: { take: 'It’s got a string on it; and the string belongs to somebody.', clean: 'You’d better not. Somebody’s working on that.', write: 'You haven’t got the answer yet.' } },
    wagerboard: { room: 'foyer', name: 'weighing machine', nouns: 'weighing machine, machine, scales, dial, penny in the slot', desc: 'As tall as you are, in green iron, with a dial for a face and a slot for a mouth. TRY YOUR WEIGHT, 1d. There’s a piece of paper pasted over the slot: NOT ON A SUNDAY. And under that, in pencil, in the same hand: *or ever, much*.', verbs: { use: 'It wants a penny, and it isn’t allowed to have one.', weigh: 'Not on a Sunday.', standon: 'The plate gives a little. The needle thinks about it, and then it remembers what day it is.' } },
    fiddlecase: {
      room: 'street', if: 'ch<4', name: 'open violin case', nouns: 'case, violin case, open case, pennies, coins, money, hat', desc: [{ if: 'ch>=3', say: 'One and elevenpence, in coppers, in a case lined with red plush. Every one of the pennies is clean. Somebody’s polished them.' }, { say: 'It’s lined with red plush, worn down to the string. There’s one and tenpence in it, mostly in coppers. Nobody in Candlewick Street on a wet Sunday has given him one and tenpence. He’ll have put it there himself, to give people the idea.' }],
      verbs: { take: 'You’re a musician. You *know* about those pennies.', put: 'You put in a penny. He nods, without stopping. It’s the most expensive free concert in London.', give: 'You put in a penny. He nods, without stopping.' }
    },
    areagate: {
      room: 'street', name: 'gate in the railings', nouns: 'gate, railings, area steps, steps, area, coal hole, coalhole, basement', desc: 'There’s a gate in the railings; and iron steps, going down into the area, where they keep the ash cans; and a round iron lid in the sidewalk, for the coal. That’s the way {C} came in. It isn’t the way in for a person in a good hat; but a person with a bucket could go up and down there all night, and you’d never think of asking them where they’d been.',
      verbs: { open: [{ if: 'iron', say: 'It’s locked, now. It wasn’t at half past seven: that’s how {C} came. Somebody has been down there since, with a key.' }, { say: 'It’s locked. You’ve got a perfectly good front door behind you.' }], climb: 'In these shoes? The flagstones are four feet down and shining.' }
    },

    // ================================================================ THE BOX OFFICE
    ledger: {
      room: 'box_office', name: 'ledger for 1891', nouns: 'ledger, ledgers, ledger for 1891, book, books, account book, accounts, shelf, 1891, takings, drawer', art: 'qt_ledger', chipLabel: 'The ledgers', chipCmd: 'examine ledger', doc: false,
      desc: [
        { if: 'ch<1', say: 'Twenty-three tall green ledgers, one to a year. They’re dusted. You haven’t any reason to want one.' },
        { if: '!felix_asked', say: 'Twenty-three tall green ledgers, one to a year, and 1891 is where you’d expect it to be. You could read it. But you’d only be reading it. You don’t yet know what it is that you want to know.' },
        { if: '!solved:takings', do: 'puzzle:takings clue:c_ledger', say: 'You get down 1891, and blow along the top of it, and there isn’t any dust. You turn up the first of November. There’s one page for the whole of the night, in a clerk’s round hand.' },
        { say: 'The first of November, 1891. Twenty pounds, in an envelope, left by one gentleman for another to call for. And nobody’s written down what for. A clerk wouldn’t. He’d only think it, in the margin: there’s a very small question mark.' }
      ],
      verbs: { read: [{ if: 'felix_asked !solved:takings', do: 'puzzle:takings clue:c_ledger' }, { say: 'You read a page or two. It’s like eavesdropping on somebody’s stomach.' }] }
    },
    tickets: {
      room: 'box_office', name: 'rolls of tickets', nouns: 'tickets, rolls, ticket rolls, pads, colors', desc: 'Orange for the stalls, blue for the circle, pink for the pit stalls, and green for the gallery. There’s a notice pinned over them, in capitals: NO SEAT TO BE SOLD FOR A SUNDAY. Not “should”. It’s the law; it’s been the law since George the Third. It’s quite all right to *be* in a theater on a Sunday. You’ve only got to be there for nothing.'
    },
    stamps: {
      room: 'box_office', name: 'book of stamps', nouns: 'stamps, stamp, book of stamps, queens head, queen, postage stamps, heads, kings head', desc: [
        { if: 'solved:word1 ch=1', say: 'A whole sheet of heads, two hundred and forty to the pound. King George, in red, looking as if he’d been told to sit still. You hold him up to the lamp. You look behind him. There’s nothing behind him but gum.\nIt’s a head. It’s several. It isn’t the one.' },
        { say: 'Penny stamps, for writing to people who’ve left their umbrellas. A sheet of King Georges, all looking the other way.' }
      ]
    },
    cashier: {
      room: 'box_office', name: 'cashier’s cage', nouns: 'cage, brass cage, cashiers cage, cashier, grille, grill, bars', desc: [
        { if: 'solved:word2 ch=2', say: 'You’re in it. It’s the first cage that anybody would think of. CASHIER. You go over every bar with your thumb, and there’s nothing on them but thumbs.\nIt’s a cage, all right. But nobody ever fell into this one.' },
        { say: 'A brass cage, across the front of the box, with CASHIER in an arch over it. It’s to keep the public away from the money. From in here it looks more as if it had been put up by the public.' }
      ]
    },
    railway: {
      room: ['box_office', 'stage_door'], name: 'cash railway', nouns: 'cash railway, railway, brass tube, tube, chain, brass cup, wire, pneumatic tube', desc: 'There used to be a draper’s here, before there was a theater, and this is what’s left of it. You put the money in a brass cup, and pull the chain; and off it goes along its wire, through walls and over ceilings, to somebody at the other end who sends back the change. It still goes all over the house. It doesn’t mind about the iron. It’ll take anything that isn’t bigger than your hand.',
      verbs: { pull: 'You pull the chain. An empty cup sets off, very fast, on business of its own.', use: 'You’d only need to *send* something *to* somebody.', open: 'It’s empty. It smells of pennies.' }
    },

    // ================================================================ THE BAR
    glassrack: {
      room: 'bar', name: 'rack of opera glasses', nouns: 'rack, opera glasses, glasses, binoculars, brass rack, slot, hire, field glasses', art: 'qt_glasses', chipLabel: 'Opera glasses', chipCmd: 'examine rack',
      desc: [{ if: 'held:glasses', say: 'Five pairs of opera glasses, and an empty place with its arm sticking up. THESE GLASSES ARE COUNTED. You believe it.' }, { if: 'ch<2', say: 'Six pairs of opera glasses, in a brass rack, each of them held down by its own brass arm. SIXPENCE IN THE SLOT. And underneath: THESE GLASSES ARE COUNTED. You could do with the sixpence, yourself.' }, { do: 'set:want_six', say: 'Six pairs of opera glasses, each of them held down by its own brass arm. SIXPENCE IN THE SLOT. It won’t take a shilling, and it won’t take coppers. It won’t take an explanation. You’ve looked in your purse: you’ve got a shilling, and coppers.' }],
      verbs: {
        'put:with': [{ do: 'run:slot' }], 'use:with': [{ do: 'run:slot' }], 'give:with': [{ do: 'run:slot' }],
        use: [{ if: 'held:glasses', say: 'You’ve had your sixpenn’orth.' }, { if: 'has:sixpence', do: 'run:slot' }, { say: 'It wants a sixpence. It says so.' }], take: [{ if: 'has:sixpence ch>=2', do: 'run:slot' }, { say: 'The brass arm has got them by the neck. It wants a sixpence first.' }],
        pull: 'You pull. It’s been pulled by experts.', hit: 'It’s been hit by experts.', open: [{ if: 'has:sixpence ch>=2', do: 'run:slot' }, { say: 'It wants a sixpence. It says so.' }]
      }
    },

    // ================================================================ THE STALLS
    giltface: {
      room: ['stalls', 'circle', 'gallery'], name: 'cherub over the arch', nouns: 'cherub, gold cherub, gilt face, face, arch, proscenium, gold arch, angel, head, head over the arch', desc: [
        { if: 'solved:word1 ch=1', say: 'It’s the biggest head in the house: two feet across, in plaster and gold leaf, with its eyes shut and its cheeks full. It’s got a chip out of one wing. You look at it for a long time. It looks like somebody trying not to laugh.\nIf there were anything in *that*, you’d want forty feet of ladder. She was five foot two, and she was in a hurry.' },
        { say: 'A cherub, asleep, on the top of the big gold arch, with its chin on its arms. There’s a chip out of one wing. It’s slept through every turn that ever played here. That’s the other thing that Mr. Crisp likes about it: it’s never once walked out.' }
      ]
    },

    // ================================================================ UPSTAIRS
    wetcard: {
      room: 'circle', if: 'ch>=1', name: 'card on the carpet', nouns: 'card on the carpet, wet floor, wet floor card, sign, notice, landing, carpet', art: 'qt_wet', desc: 'A piece of white card, folded in half so that it stands up by itself: WET FLOOR. The letters stand up by themselves, too. None of them’s holding on to the next one.',
      verbs: { take: [{ if: 'ch=3 isD', say: 'You don’t need to take it. You only need to have *looked* at it. Mr. Crisp will have something to put beside it.' }, { say: 'And have somebody break their neck? No.' }] }
    },
    photos: {
      room: 'office', name: 'company photographs', nouns: 'photographs, photograph, photos, company photographs, pictures, picture, company, 1891, frames, band photograph', art: 'qt_photo', chipLabel: 'The photographs', chipCmd: 'examine company photographs', doc: false,
      desc: [
        { if: 'ch<1', say: 'A row to a year, since 1890, all with their arms folded. You’ve no idea who any of them are.' },
        { if: '!solved:photo', do: 'puzzle:photo clue:c_photo', say: 'You find 1891. It isn’t the whole company; it’s only the band, six of them, out in Pump Court on a windy day. Somebody has lettered the names along the bottom of the card. They’ve been lettered in a neat row, in alphabetical order.\n@barnaby: Ah. Yes. He was proud of that lettering. I hadn’t the heart.\nSo there are six people, and there are six names, and nobody’s ever put the one to the other.' },
        { say: 'The band, in Pump Court, in 1891. Pask, Miss Quill, Ormerod, Miss Cade, Dovey, Mrs. Pringle. Miss Cade has got ink on two of her fingers, and a roll of ruled paper under her arm. She’s the only one who isn’t looking at the camera. She’s looking just to the side of it, as if she’d heard something.' }
      ]
    },
    hirebook: {
      room: 'office', name: 'papers on the spike', nouns: 'papers, spike, desk, piles, letters, bills, three piles, rolltop, rolltop desk, paper, files', art: 'qt_spike', chipLabel: 'His papers', chipCmd: 'examine papers on the spike', doc: false,
      desc: [
        { if: 'ch<3', say: 'Three piles: PAY, PAY LATER, and SYNDICATE. A spike stands in the middle with everything on it that he’s answered. He puts his hand flat on the top of it when he sees you looking, the way you’d cover a hand of cards.' },
        { if: 'ch=3 !seen_pencil', say: 'Three piles, and a spike. You could go through the lot. You’d have to know what you were looking for.' },
        { if: 'ch=3 !solved:hand', do: 'puzzle:hand', say: 'You ask him if you might look at his handwriting. He says that he hasn’t *got* any, it’s a gift; and lets you have the spike.\nYou go through it a sheet at a time, next to the card from your stand. Seven different people write to Mr. Crisp.' },
        { say: 'The letter that hired the house, the card on the landing, and the bill for the cleaning. He’s put the three of them side by side, and he keeps walking away from them, and coming back.' }
      ]
    },
    parrotcage: {
      room: 'office', name: 'birdcage', nouns: 'birdcage, cage, brass cage, bird cage, parrot, parrot cage, parrots cage', desc: [
        { if: 'solved:word2 ch=2', say: 'It’s a cage; and it’s the prettiest one in the house. You have the tray out. There’s some seed, and a mirror the size of a penny, and a very small brass bell.\n@barnaby: She could say the whole of the first act of *East Lynne*. She used to do the coughing.\nYou put the tray back. Nobody ever fell into this.' },
        { say: 'Brass, and empty, with the door wired open. The tray’s clean. He’s still got the seed.\n@barnaby: Mrs. Siddons. Nineteen years. She could say the whole of the first act of *East Lynne*. She used to do the coughing.' }
      ]
    },
    tube: {
      room: ['office', 'prompt'], name: 'speaking tube', nouns: 'speaking tube, tube, brass stalk, mouthpiece, whistle, pipe', desc: 'A brass trumpet, on the end of a pipe. It goes from the office to the prompt corner, and that’s the only place that it does go. You’re meant to blow, and a whistle goes off at the other end, and then you shout. It was the last word, in 1890.', verbs: { blow: 'You blow. A long way off, something squeals like a pig in a gate. Nobody’s there to answer it. It’s quicker just to talk.', use: 'An empty house carries. You don’t need it tonight.', listen: 'The sea. Or else it’s the gas.' }
    },
    rail: {
      room: 'gallery', name: 'gallery rail', nouns: 'rail, gallery rail, brass rail, cuts, notches, seven cuts, marks, ridges, tune', art: 'qt_rail', chipLabel: 'The rail', chipCmd: 'examine gallery rail', doc: false,
      desc: [
        { if: 'ch<1', say: 'A rail, to keep the front row of the gallery from arriving in the stalls. It’s been turned on a lathe, with five ridges running along it. You’ve come up by the wrong stair. You’d better get down to where you’re wanted.' },
        { if: '!solved:photo', say: 'A wooden rail, with a strip of brass along the top, and five ridges turned in it, all the way from the one wall to the other. Somebody’s cut it about with a penknife just here. People do. There’s no knowing who, or what for.' },
        { if: '!solved:rail', do: 'puzzle:rail clue:c_rail', say: 'You sit down in the hollow on the top step, as anybody would, and the rail’s just in front of your eyes. It’s got five ridges, turned along the whole length of it. Somebody has cut seven small nicks in it with a penknife, one after another: and *very* carefully, for a vandal. Some of them are on a ridge. Some are in between.\nYou teach this to children.' },
        { say: 'Seven nicks, on five lines. JAN. 1891. You’ve read it, and you’ve hummed it, and you’ve said it out loud. It’s a tune. It’s also somebody’s name.' }
      ],
      verbs: { hold: 'You run your thumb along it. Up, and down, and up. You don’t need to see them. That may have been the idea.', climb: 'No.', lean: 'It holds. It’s held four hundred people who’d all been drinking.' }
    },
    topstep: { room: 'gallery', name: 'top step', nouns: 'step, top step, hollow, stair, worn step', desc: 'There’s a hollow worn in the stone, where somebody sat. They must have sat there a good deal. It’s off to one side, next to the wall, where there’s a gas bracket, and a draft, and nobody can see you from the circle.', verbs: { sit: 'You sit. It fits you well enough. From here you can hear every word that’s said on the stage.' } },
    boxchair: {
      room: 'box_op', name: 'cushion', nouns: 'cushion, chair, left hand chair, gilt chair, gilt chairs, seat, chairs', art: 'qt_cushion', chipLabel: 'The cushion', chipCmd: 'search cushion',
      desc: [{ if: 'held:program', say: 'Red velvet, with a dent in it. You’ve had what was under it.' }, { say: 'Red velvet, with a dent in it, the shape of a large man who sat very still. It doesn’t lie quite flat. (*Search the cushion*.)' }],
      verbs: {
        search: [{ if: 'held:program', say: 'A hairpin, a pear drop, and the nineteenth century. You leave them.' }, { do: 'give:program sfx:paper clue:c_program', say: 'It’s the old trick, for people who mean to come back: you put it under the cushion, so that nobody’ll take your place. It’s a program. He’s written all over it. (*Read the program*.)' }],
        boost: [{ if: 'held:program', say: 'You’ve had what was under it.' }, { do: 'give:program sfx:paper clue:c_program', say: 'It’s the old trick, for people who mean to come back: you put it under the cushion, so that nobody’ll take your place. It’s a program. He’s written all over it. (*Read the program*.)' }],
        sit: 'You sit where Mr. Hallett sat. The gilt creaks. Straight across from you, a cigar goes bright, and then goes dull.'
      }
    },
    farbox: {
      room: 'box_op', if: 'ch=2', name: 'the box across the way', nouns: 'box, box across, other box, far box, his box, gentleman, sir julian, fairfax, hands', article: '', art: 'qt_farbox', chipLabel: 'Watch him', chipCmd: 'watch the box across the way', tap: 'look',
      desc: [{ if: 'held:glasses !B.peering', do: 'run:peer' }, { if: 'held:glasses', say: 'You’ve got him. There’s a good white shirt front; a cigar, on a saucer; and a watch chain. And the hands. You rest your elbows on the gilt, and wait for {A} to ask him something.' }, { say: 'Across nine hundred seats there’s a red curtain, and a black shape, and one small red light. He’s got hands, no doubt. You’d need something to see them with. There was a rack of them in the bar.' }],
      verbs: { watch: [{ if: 'has:glasses', do: 'run:peer' }, { say: 'You screw your eyes up. It’s a shirt, with a cigar. You’d need glasses. There was a rack of them in the bar.' }], look: [{ if: 'has:glasses', do: 'run:peer' }] }
    },

    // ================================================================ BEHIND
    promptdesk: {
      room: 'prompt', name: 'prompt desk', nouns: 'desk, prompt desk, drawer, desk drawer, tall desk', art: 'qt_desk', chipLabel: 'The desk', chipCmd: 'examine prompt desk',
      desc: [
        { if: 'held:lightcard', say: 'The drawer’s open. There’s a stub of blue chalk in it, and a whistle that nobody’s allowed to blow.' },
        { if: 'ch<1', say: 'A tall sloping desk, where somebody stands all evening with the book, and tells everybody else what’s about to happen to them. There’s nobody here tonight. It’s only music.' },
        { do: 'pset:saw_drawer', say: 'A tall sloping desk, with a book on it a foot thick, open at last night. There’s one drawer, and it’s locked. There are scratches all around the keyhole, where people have had a go at it with a hairpin. They didn’t get in either.' }
      ],
      verbs: {
        open: [{ if: 'held:lightcard', say: 'It’s open.' }, { if: 'has:deskkey', do: 'run:drawer' }, { if: 'ch<1', say: 'It’s locked. It isn’t your desk.' }, { do: 'pset:saw_drawer set:want_key', say: 'It’s locked. You rattle it. It sounds as if there were one thing in there, and it’s been in there by itself for a long time.\nA voice comes along the passage.\n@plum: Mr. Crisp’s got that one, duck. On his chain. He says that it’s the only drawer in the house that nobody’s ever asked him for any money out of.' }],
        unlock: [{ if: 'held:lightcard', say: 'It’s open.' }, { if: 'has:deskkey', do: 'run:drawer' }, { do: 'pset:saw_drawer set:want_key', say: 'With what? Mr. Crisp has got the key to it, Plum says: up in the office, on his watch chain.' }],
        'unlock:with': [{ if: 'has:deskkey', do: 'run:drawer' }], 'use:with': [{ if: 'has:deskkey', do: 'run:drawer' }], 'open:with': [{ if: 'has:deskkey', do: 'run:drawer' }],
        search: [{ if: 'has:deskkey', do: 'run:drawer' }, { if: 'held:lightcard', say: 'Chalk. A whistle. Peppermint dust.' }, { do: 'pset:saw_drawer set:want_key', say: 'Everything that isn’t locked has got peppermint dust in it. The drawer’s locked. Mr. Crisp has the key, up in the office, on his watch chain.' }]
      }
    },
    gastable: {
      room: 'prompt', name: 'gas table', nouns: 'gas table, table, taps, brass taps, gas taps, gauge, gas, five taps', art: 'qt_gas', chipLabel: 'The gas taps', chipCmd: 'examine gas table',
      desc: [
        { if: 'ch=2 two solved:gas', say: 'Five taps, and a gauge. You could do it in the dark. That’s rather the point: somebody did.' },
        { if: 'ch=2 two all_taps', do: 'puzzle:gas', say: 'You know what each of them does, now. You spread out the card next to them. A tap to a bar.' },
        { if: 'ch=2 two', say: 'Five brass taps in a row, and under each of them a number, and that’s all. The names were on a card, and the card’s gone. You can only find out by trying. If you turn one down and up again, then somebody, somewhere, will see something go dark. They’ll have to tell you what.\n*Turn tap 1*. *Turn tap 2*. *Turn tap 3*. *Turn tap 4*. *Turn tap 5*.' },
        { say: 'Five brass taps in a row, with numbers, and a gauge over them like a ship’s. Every flame in the house is on the end of one or another of these. You’d only have to lean on it. It makes the back of your neck feel cold.' }
      ]
    },
    housebook: {
      room: 'stage_door', name: 'the book on the chain', nouns: 'book, big book, book on a chain, house book, stage door book, ins and outs, page, 1891, signing book', article: '', art: 'qt_book', chipLabel: 'The big book', chipCmd: 'examine big book', doc: false,
      desc: [
        { if: 'ch<1', say: 'IN, and OUT, and a name, and a time. He’s put you down as *Violoncello, 1, and friend*.' },
        { if: '!plum_asked', say: 'It’s a book the size of a paving stone, on a chain, and it goes back to 1890. He watches you look at it. You’d better ask him first. He’s been the other side of that hatch for twenty-two years.' },
        { if: '!solved:book', do: 'puzzle:book clue:c_book', say: 'He turns back a great many pages, wetting his thumb, and swings the book around on its chain. *Sunday, November 1, 1891.* Every in, and every out. There’s one line that he’s keeping his thumb on.\n@plum: That’s only a smudge, duck.' },
        { if: 'thumb', say: 'The line’s uncovered now: *Miss C., out, 10.55, with Mr. Reeve*. And on the far side of the same line, in the IN column, twenty-one years further on, in fresh black ink: *Aug. 6, 1912*.' },
        { say: '*Sunday, November 1, 1891.* You know it by heart by now. He’s still got his thumb on that line.' }
      ],
      verbs: { read: [{ if: 'plum_asked !solved:book', do: 'puzzle:book clue:c_book' }], take: 'It’s on a chain. He’s on the other end of it.', write: '@plum: *I* do that.' }
    },
    owncello: {
      room: 'stage_door', name: 'your cello', nouns: 'my cello, cello, cello case, own cello, armchair, green armchair, blanket, chair', proper: true, art: 'qt_cello', desc: 'It’s got the armchair, and the blanket; and now it’s got the cat. The cat’s looked at you, and has looked at the cello, and has made up its mind which of you it would rather have come.',
      verbs: { take: '@plum: You leave it be. It’s been out in the wet.', open: 'The cat’s on the catches.', play: 'You’d have to move a cat.', hug: 'You give it a pat. The cat takes it as meant for the cat.' }
    },
    gianthead: {
      room: 'dock', name: 'giant’s head', nouns: 'giants head, giant, head, big head, pantomime head, blunderbore', desc: [
        { if: 'solved:word1 ch=1', say: 'It’s the biggest head behind the iron, and you can get right inside it; so you do. It’s papered with old bills. There’s a strap, and a bit of sponge, and a hole in the mouth to see out of. Somebody has written on the inside of the brow, in pencil, GOOD LUCK ALF.\nYou sit there for a minute, looking out of a giant. It isn’t this one.' },
        { say: 'Papier-mâché, on a wicker frame, as tall as you are: Giant Blunderbore, for the Christmas piece. He’s got one eye shut. Whoever was inside him had to carry a lantern in his teeth.' }
      ],
      verbs: { wear: 'You put it on. It’s dark, and smells of other people’s gin. You take it off.', open: 'There’s a door in the back of his neck.' }
    },
    cloths: {
      room: 'dock', if: '!cage_open', name: 'painted cloths', nouns: 'cloths, painted cloths, scenery, moonlit garden, garden, colonnade, forest, street, flats, canvas', art: 'qt_cloths', chipLabel: 'The scenery', chipCmd: 'examine painted cloths',
      desc: [
        { if: 'solved:word2 ch=2', say: 'A moonlit garden. A colonnade. A forest. Half a street. They’re leaning up against the back wall, all in a stack, and they don’t lean flat. They never have. There’s something behind them. (*Pull the cloths*.)' },
        { say: 'A moonlit garden, a colonnade, a forest, and half a street: six of anything, painted on canvas the size of a house front, and stacked against the wall. Nobody’s had the back ones out in years.' }
      ],
      verbs: { pull: [{ if: 'solved:word2 ch=2', do: 'run:find_cage' }, { say: 'They’re heavier than they look, and you’ve no reason to. You let them lean.' }], push: [{ if: 'solved:word2 ch=2', do: 'run:find_cage' }, { say: 'They’re heavier than they look. You let them lean.' }], search: [{ if: 'solved:word2 ch=2', do: 'run:find_cage' }, { say: 'Canvas, and then more canvas. There’s some sort of ironwork, a long way back.' }], open: [{ if: 'solved:word2 ch=2', do: 'run:find_cage' }, { say: 'Canvas, and then more canvas.' }], take: 'You’d want four men.' }
    },
    oldcage: {
      room: 'dock', if: 'cage_open', name: 'old trap cage', nouns: 'cage, old cage, trap cage, old trap cage, iron cage, marigolds, flowers, petals', art: 'qt_cage', chipLabel: 'The old cage', chipCmd: 'examine old trap cage',
      desc: [{ if: 'held:cagecard', say: 'It’s an iron cage, open at the top, about as big as a cab. One of its sides is bent outward. It’s a foot deep, still, in what used to be marigolds: brown, and crushed flat in the middle, and as dry as tobacco. You don’t touch them again.' }, { say: 'An iron cage, open at the top, about as big as a cab. One of its sides is bent outward. It’s a foot deep in something brown. You think it’s leaves. You put your hand in; and they’re flowers. There must be hundreds of them.\nThere’s a small card wired to the bars. And there’s something shiny, right down in the middle, where they’ve been crushed. (*Search the cage*.)' }],
      verbs: { search: [{ if: 'held:cagecard', say: 'Petals. They come apart in your fingers. There isn’t anything else. You’ve looked, twice.' }, { do: 'run:search_cage' }], take: [{ if: 'held:cagecard', say: 'You leave the flowers where they are.' }, { do: 'run:search_cage' }], smell: 'You wouldn’t think that there’d be anything left. There is. It’s very faint, and it’s quite bitter, and it’s exactly what they smell of.', climb: 'No. Not in there.' }
    },
    winch: {
      room: 'fly_floor', name: 'winch of the iron', nouns: 'winch, iron winch, brake, wheel, brass wheel, drum, cradle, counterweight, gear', art: 'qt_winch', chipLabel: 'The winch', chipCmd: 'examine winch',
      desc: [{ if: 'heaving', say: 'There’s thirty-one hundredweight in the cradle, and the brake’s off. Ignatius is sitting next to it, with his hands in his lap. It doesn’t need him. He’s enjoying that.' }, { if: 'ch>=3', say: 'The brake’s on. There’s a wedge under it, too, now; and a piece of string; and Ignatius.' }, { say: 'A drum, with wire rope on it as thick as your thumb; a brass wheel; a brake, like the brake on a cart. A cradle hangs down the wall beside it, for the weights, and the cradle’s empty. On its way down, the iron goes by itself. It’s only coming up that it wants persuading.' }],
      verbs: { turn: [{ say: '@ignatius: Not without you’ve got weight in that cradle. She’d take your arm off, and then she’d take the rest of you.' }], pull: [{ say: '@ignatius: Hands.\nYou take them away.' }], release: [{ say: '@ignatius: It’s *been* let go. That’s how we come to be here.' }] }
    },
    flywall: {
      room: 'fly_floor', name: 'writing on the wall', nouns: 'wall, writing, chalk, writing on the wall, log, chalk writing, list, standing order, blue chalk', art: 'qt_wall', chipLabel: 'The chalk wall', chipCmd: 'examine writing on the wall', doc: false,
      desc: [
        { if: 'ch<1', say: 'Dates, and what went wrong on them, in blue chalk, in a very tidy hand. He’s run out of wall twice, and gone around the corner.' },
        { if: '!cole_asked', say: 'Every night that anything ever happened to the lights, in twenty-two years, in blue chalk. He stands so that you can’t see all of it. You’d better ask him.' },
        { if: '!solved:order', do: 'puzzle:order clue:c_order', say: 'He shines the lantern on it for you, and looks the other way.\n@ignatius: It’s all there. I wrote down everything. Read it, and then *you* tell *me* what I’d got to do.' },
        { say: 'Six lines, in blue chalk. Lights failed, band stopped: down. And the date, and how long she took. *11 seconds.* He’s gone over the eleven so often that it’s cut into the brick.' }
      ]
    },
    lines: { room: 'fly_floor', name: 'ropes on their cleats', nouns: 'ropes, rope, cleats, lines, cleat, twenty ropes, hemp', desc: 'Twenty-two ropes, on twenty-two cleats, with a number in blue chalk over each. Every one of them’s holding up something you wouldn’t want to have on your head.', verbs: { pull: '@ignatius: Which would you like to be under?', untie: '@ignatius: Hands.', open: '@ignatius: Hands.' } },

    // ================================================================ BELOW
    lid: {
      room: 'trap_room', name: 'square lid', nouns: 'lid, square lid, trap, trapdoor, bolts, iron bolts, hatch, underside, ceiling, boards, wedge', art: 'qt_lid', chipLabel: 'The square lid', chipCmd: 'examine square lid',
      desc: [
        { if: 'solved:chalk', say: 'Four feet by four, in old oak, with two iron bolts as thick as your wrist. Under each bolt the wood’s quite clean. There’s one more mark, in the crack at the edge, where the grain’s been crushed: about as big as the end of a wedge.' },
        { if: 'has:plan ch>=2', do: 'puzzle:chalk', say: 'You hold up the tracing against the underside of the stage, at arm’s length, and it won’t sit. You’ve got it the wrong way about. There’s a cross in each of its corners. And there are four crosses up there, too, in old blue chalk, on the beams.' },
        { if: 'ch>=2', do: 'pset:saw_lid', say: 'Four feet by four, in old oak, let into the floor of the stage, and hinged; with two iron bolts as thick as your wrist. They’re shot. If they weren’t, it would drop open like a mouth.\nYou’d give something to know what stood on top of it. There are four small crosses up there on the beams around it, in blue chalk. {D} will know somebody who uses blue chalk.' },
        { say: 'Four feet by four, in old oak, let into the floor of the stage, with two iron bolts as thick as your wrist. They’re shot. You check. You find that you’ve checked twice.' }
      ],
      verbs: { open: 'There are two people’s chairs over this, or near it. You leave it bolted. You’d leave it bolted if there weren’t.', unlock: 'No.', pull: 'No. You check the bolts again instead.', 'use:with': [{ if: 'has:plan', do: 'run:lay_plan' }], 'put:with': [{ if: 'has:plan', do: 'run:lay_plan' }] }
    },
    weightcage: {
      room: 'trap_room', name: 'cage of weights', nouns: 'cage, cage of weights, weight cage, 182, counterweight cage, platform, new ropes', desc: [
        { if: 'solved:word2 ch=2', say: 'It’s a cage, right enough, and it’s right under where she sat. But it’s got wood shavings in it still, from the shop, and the chalk’s fresh: 182. FOR MONDAY. Twenty-one years ago this was a tree.\n“Where’s the *old* one?” you say. You say it out loud, so that it’ll go through the iron.' },
        { say: 'A new iron cage full of iron weights, on a new rope, with 182 chalked on it. It goes up when the platform comes down. It’s all roped off. FOR MONDAY.' }
      ], verbs: { take: 'It’s Monday’s.', open: 'It’s Monday’s.' }
    },
    weights: {
      room: 'trap_room', name: 'chest of iron weights', nouns: 'chest, weights, iron weights, chest of weights, wooden chest, blocks, irons', art: 'qt_weights', chipLabel: 'The iron weights', chipCmd: 'examine chest of weights',
      desc: [{ if: 'solved:word2', do: 'pset:saw_weights', say: 'Old stage weights, flat, with a slot in them, and the hundredweights cast in the top. You sort them out on the flagstones with your foot. There’s one of each: 2, 6, 7, 11, 14, 16, 17, 19, 21.\nThere’s a card on the lid: IRON, FOR THE USE OF.' }, { say: 'Old stage weights, flat, with a slot in them, and a number cast in the top. They look like the sort of thing that somebody very strong would play dominoes with.' }],
      verbs: { take: 'You get hold of the 2, which is the small one. You put it down again. It’s two *hundredweight*.', count: 'Nine.' }
    },
    sandbags: {
      room: 'trap_room', name: 'row of sandbags', nouns: 'sandbags, sandbag, sand bags, bags, twelve sandbags, balance, row of bags, card in blue chalk', art: 'qt_bags', chipLabel: 'Twelve sandbags', chipCmd: 'examine sandbags',
      desc: 'Twelve sandbags, sitting along the foot of the wall like people waiting for a doctor, each of them with a number on it; and a balance, hung from a hook. There’s a piece of card, in blue chalk: ONE OF THESE IS WRONG.',
      verbs: { count: 'Twelve.', take: 'They’re in an order. It may even be a good one.', search: 'It’s sand.', open: 'It’s sand.', boost: 'You lift one; and then you lift another. They’re all exactly the same. That’s just what’s worrying him.' }
    },
    casestack: {
      room: 'band_room', name: 'shelf of cases', nouns: 'cases, shelf, instrument cases, shelf of cases, black cases, case, violin cases', art: 'qt_cases', chipLabel: 'The shelf of cases', chipCmd: 'examine shelf of cases',
      desc: [{ if: 'held:adacase', say: 'Trombone, double bass, somebody’s sandwiches; and, right at the back, a clean place on the wood, about as long as your arm.' }, { if: 'ch<1', say: 'Every sort of case there is, and they’ve been put away by somebody who couldn’t see. You’ve never been in a band room that wasn’t like this.' }, { if: '!asked_second', say: 'Trombone, double bass, somebody’s sandwiches. They’ve been pushed in on top of one another for years. Right at the back, against the wall, there’s a small black one with two letters on it, in white. You can only make out the second of them: C.' }, { do: 'puzzle:cases', say: 'It’s right at the back, against the wall: a small black violin case, with two white letters on the lid. Everything else in the band has been pushed in on top of it since.\nMr. Dovey’s found something very interesting to read, on a blank sheet of paper.' }],
      verbs: { search: [{ if: 'ch<1', say: 'They aren’t yours to go through.' }, { if: 'held:adacase', say: 'You’ve had the one that mattered.' }, { if: 'asked_second', do: 'puzzle:cases' }, { say: 'A lot of other people’s lunches. There’s a small black one, right at the back.' }], take: [{ if: 'held:adacase', say: 'You’ve had the one that mattered.' }, { if: 'asked_second', do: 'puzzle:cases' }, { say: 'Which? They’re all wedged.' }], pull: [{ if: 'held:adacase', say: 'You’ve had the one that mattered.' }, { if: 'asked_second', do: 'puzzle:cases' }, { say: 'They’re all wedged.' }] }
    },
    hooks: {
      room: 'band_room', name: 'row of hooks', nouns: 'hooks, row of hooks, hook, hats, hat, pegs, number four, bowlers, straw hat', desc: [{ if: 'ch>=4', say: 'Fourteen hooks. They’re all empty now.' }, { say: 'Fourteen brass hooks, with fourteen numbers. Thirteen of them are bare: the band’s got its hats on, wherever it is, on a Sunday. On number four there’s a woman’s straw hat, with a brown ribbon. It’s a summer hat. It’s been dusted.\nThe hook on the one side of it has been worn bright. So has the hook on the other. It looks as if for twenty-one years people have been hanging their hats up *around* something.' }],
      verbs: { take: [{ say: '@dovey: Not that one.\nIt’s the quickest that you’ve heard him speak.' }], put: 'You hang your own hat up. You don’t use number five, or number three. You couldn’t say why not.' }
    },
    bust: {
      room: 'band_room', name: 'plaster bust', nouns: 'bust, plaster bust, bowler, bowler hat, hat, head, statue, bach, plinth, plaster head', art: 'qt_bust', chipLabel: 'The bust', chipCmd: 'examine plaster bust',
      desc: [
        { if: 'held:title_page', say: 'Johann Sebastian Bach, with the top of his head off. You’ve put the lid back on, and then the hat. It seemed only polite.' },
        { if: 'solved:word1', say: 'A big plaster bust: a wig, and two chins, and the look of somebody who’s been handed a bill. There’s a bowler on it. HEAD, you think. It’s the only one in the building that’s got a hat to take off. (*Open the bust*.)' },
        { say: 'A big plaster bust: a wig, and two chins, and the look of somebody who’s been handed a bill. Somebody’s put a bowler hat on it. There are four letters cut into the plinth, B A C H; and under each of the letters somebody has penciled a note of music on five little lines. The third one’s a C, the second one’s an A. The first is a B flat.\nThe *last* one’s a plain B. And what’s written over it is an H.' }
      ],
      verbs: {
        open: [{ do: 'run:bust' }], remove: [{ do: 'run:bust' }], search: [{ do: 'run:bust' }], take: [{ do: 'run:bust' }], boost: [{ do: 'run:bust' }], wear: 'It’s the bust’s hat.', turn: [{ do: 'run:bust' }], knock: [{ say: 'You rap him on the forehead. He’s hollow.\n@dovey: They all are. It’s only plaster.' }]
      }
    },
    beads: {
      room: ['band_room', 'trap_room'], name: 'bead curtain', nouns: 'beads, bead curtain, curtain, bead, strings of beads', desc: [
        { if: 'bead_found', say: 'A few thousand glass beads, on strings. He counted them, in 1899. You find that you walk through it more carefully.' },
        { if: 'bead_said', say: 'A few thousand glass beads, on strings. If somebody had told you BEAD, this is where you’d look. (*Search the beads*.)' },
        { say: 'Glass beads, on strings, in the doorway to the trap room: brown, and green, and a sort of old gold. It’s meant to keep the draft out. It’s never met a draft.' }
      ],
      verbs: {
        search: [{ if: 'bead_found', say: 'You’ve done it. So had he.' }, { if: 'bead_said', do: 'set:bead_found clue:c_beads sfx:paper', say: 'You go through it a string at a time. Right up at the top, behind the rail, where you’d have to stand on a chair, there’s a small card tucked in, in a thin careful hand:\n“I looked here, 1899. Every one. There’s nothing. A.D.”\nYou look across the room. Mr. Dovey has his back to you.\nSo somebody else has read BEAD. He had all four parts, and he had all night; and he got it wrong by one letter.' }, { say: 'They’re beads. They click.' }],
        count: '@dovey: There are four thousand one hundred and twelve.\nHe’d said it before he could stop himself.', hold: 'They click.', pull: 'It’d take a week to pick them up.'
      }
    },
    mustable: {
      room: 'band_room', name: 'music on the table', nouns: 'music, table, parts, band parts, long table, sheet music', desc: [{ if: 'ch>=4', say: 'Thirteen parts, squared up, for Monday.' }, { say: 'Band parts for Monday, in fourteen heaps. He’s squared up the edges of the fourth one so often that the corners have gone soft. There’s writing on the back of every sheet, in pencil. It’s sums.' }],
      verbs: { turn: [{ say: 'You turn one over. It’s a sum. You turn over another. It’s the same sum.\nHe takes them back from you, quite gently.' }], read: [{ say: 'The *Poet and Peasant* overture, for anybody who’s left. On the back there’s a sum.' }] }
    },
    sinkstands: {
      room: 'band_room', if: 'ch=3', name: 'spare music stands', nouns: 'spare stands, music stands, stands, sink, heap of stands', desc: [{ if: 'crash', say: 'A dozen iron music stands, all over the floor by the sink. She’s stepped over them, with the bucket. She’s being careful of her feet.' }, { say: 'A dozen iron music stands, folded, and leaned up in a bunch by the sink, where the charwoman’s filling her bucket. They’ve been leaned by somebody in a hurry.' }],
      verbs: { take: [{ do: 'run:crash' }], push: [{ do: 'run:crash' }], pull: [{ do: 'run:crash' }], hold: [{ do: 'run:crash' }], count: 'Twelve.' }
    },
    piano: {
      room: 'pit', name: 'old upright piano', nouns: 'piano, upright, old piano, upright piano, keys, piano keys, keyboard, black key, note names', art: 'qt_piano', chipLabel: 'The piano', chipCmd: 'examine piano',
      desc: [
        { do: 'pset:saw_piano', say: 'An upright, with its front off, and its hammers showing like somebody’s teeth. On the white keys there are letters, in pencil, for whoever it was who played it and had never been taught. C, D, E, F, G, A: that’s all as it should be. Then you get to the end.\nThe next white one’s a B, in any house that you’ve ever been in. On this one it says H. And the *black* key before it says B.\nSomebody has written underneath, in another hand: *That’s how they do it in Leipzig, Mr. Pask. Leave it alone.*' }
      ],
      verbs: { play: [{ do: 'pset:saw_piano sfx:note', say: 'You play the white keys, going up, and you say what’s written on them. C, D, E, F, G, A, *H*.\nIt’s out of tune. So are you, slightly, by the end of it.' }], open: 'It’s as open as it gets.', hit: [{ say: 'Eighteen notes at once. Somebody on the stage says, “Was that you?”' }] }
    },
    drum: { room: 'pit', name: 'kettledrum', nouns: 'kettledrum, drum, timpani, kettle drum', desc: 'Copper, and as big as a bath. It’s humming. It’s picked up the note of the gas, and it can’t put it down.', verbs: { hit: [{ say: 'BOOM. It goes all around the house, and up. “*Steady*,” says somebody, in the flies.' }], play: [{ say: 'BOOM. It goes all around the house, and up. “*Steady*,” says somebody, in the flies.' }], hold: 'You lay your hand flat on the skin. You can feel people talking in it.' } }
  });
  // The five taps: one to a feature, so that each can be turned by name.
  [1, 2, 3, 4, 5].forEach(function (n) {
    var W = ['one', 'two', 'three', 'four', 'five'][n - 1], O = ['first', 'second', 'third', 'fourth', 'fifth'][n - 1];
    F['tap' + n] = { room: 'prompt', name: 'tap ' + n, nouns: 'tap ' + n + ', tap ' + W + ', ' + O + ' tap, number ' + n + ', number ' + W, article: '', chip: false, desc: 'A brass tap, with a ' + n + ' under it. (*Turn tap ' + n + '*.)', verbs: { turn: [{ do: 'run:tap' + n }], use: [{ do: 'run:tap' + n }], open: [{ do: 'run:tap' + n }], close: [{ do: 'run:tap' + n }], push: [{ do: 'run:tap' + n }], pull: [{ do: 'run:tap' + n }], switchoff: [{ do: 'run:tap' + n }], switchon: [{ do: 'run:tap' + n }], hold: 'Warm, and worn smooth.' } };
  });

  // ================================================================ PEOPLE
  // What B sees through the glasses when A has asked him something: where the hands go. (Three of the six: to the watch.)
  function hands(ctx, t) {
    var St = ctx.S, B = St.p.B;
    if (ctx.me !== 'A') return;
    if (St.pf.B.peering && B.joined && B.room === 'box_op') ctx.to('B', 'Through the glasses: ' + t);
    else if (!St.pf.A.unwatched) { St.pf.A.unwatched = 1; ctx.say('It’s a good answer. You’d like to know what his hands did, while he was giving it; but it’s dark in here, and he keeps them below the edge of the box. {B} might see, from the one across the way. You can always ask him again.'); }
  }
  var WATCH = ['the left hand comes off the gilt, goes in under his coat, and lies down flat on his watch. It stays there until he’s stopped talking.', 'there it goes again. The left hand, in under the coat, on to the watch. He’s pressing on it, like someone with a stitch.', 'the left hand goes in to the watch. He doesn’t take it out to look at it. He only holds on.'];

  S.npcs = {
    // ---------------------------------------------------------------- THE OLD FIRST VIOLIN
    felix: {
      name: 'Felix Ormerod', title: 'who plays under the canopy', art: 'felix', nouns: 'felix, ormerod, felix ormerod, mr ormerod, fiddler, busker, thin man, street musician, violinist, man with the fiddle',
      about: { age: '54', role: 'plays outside theaters', where: 'under the canopy, most evenings' },
      desc: 'Fifty or so, and thin, and straight; in a coat that was a very good coat, with a velvet collar that’s gone bald. There are gloves on his hands with the fingers cut off. He’s got the kind of face that looks as if it were about to say something funny, and has thought better of it.',
      loc: [{ if: 'ch>=4 gathered', room: 'stage' }, { if: 'ch>=4', room: null }, { room: 'street' }],
      greet: [
        { if: 'ch=0', say: 'He nods to you over the bow, and doesn’t stop. He’s got a hundred and some bars to get through.\n@felix: First violin? You’re wanted inside. I should go in, if I were you. I shouldn’t sit too near the front.' },
        { if: 'ch=1 !solved:tune', say: 'He gets to the end of the bar, and stops, and listens; and then he sees you, and looks at the doors behind you, and at the clock.\n@felix: It’s all over, then. Did they turn the light down for you? They’re very particular about that. There are people who’ve wept.' },
        { if: 'ch=1', say: '@felix: Still here. So are you. It’s a wet night for it.' },
        { if: 'ch=2', say: '@felix: What was all that noise in there?\nYou tell him: the iron.\nHe plays a wrong note. You’d have sworn that he hadn’t got one in him.' },
        { if: 'ch=3 felix_told', say: '@felix: Well, that’s done. I feel as if I’d had a tooth out. I keep putting my tongue in the place.' },
        { if: 'ch=3', say: 'He’s put the bow away. It’s the first time tonight you’ve seen him without anything in his hands, and he doesn’t know where to keep them.\n@felix: I heard them take the iron up. I was on that stage the last time I heard it. It was going the other way.' },
        { say: '@felix: I’ve played outside that wall for nine years. It’s a great deal warmer in here.' }
      ],
      topics: {
        stops: { label: 'Why he stops there', nouns: 'stop, why stop, bar, bar 116, the tune, tune, playing, music, song, piece, quartet, dark quartet, stops',
          rules: [
            { if: 'ch<1', say: '@felix: Do I stop?\nHe thinks about it.\n@felix: It’s where it stops. Ask anybody.' },
            { if: '!solved:tune isA', do: 'puzzle:tune', say: '@felix: Because there isn’t any more. Because nobody’s ever given me a penny to go on.\nHe tucks the fiddle back under his chin.\n@felix: You’ve just played it, in there, with two candles and a cushion. So tell me how it goes. No, I’m asking. Just how it *starts*.' },
            { if: '!solved:tune', say: '@felix: Because there isn’t any more. You ask the first violin. They go first.' },
            { if: 'page_taken', say: '@felix: Because I know what comes next, and I’m the only one who does. Seven bars of it. It gives me something to not play.' },
            { say: '@felix: It’s a hundred and sixteen bars. Then there’s the dark, and then there’s London with its hat off. I thought that everybody knew that.' }
          ] },
        chair: { label: 'Who sat in the first chair', nouns: 'chair, first chair, who, first violin, seat, before me, predecessor, sat',
          rules: [
            { if: 'ch<1', say: '@felix: You do. Go on, you’ll be late.' },
            { if: '!solved:tune', say: '@felix: What makes you think I’d know?\nHe says it into the fiddle. You’ll have to show him that you know one end of a tune from the other, first. (*Ask why he stops there*.)' },
            { if: 'page_taken', say: '@felix: I did. We’ve had that. I don’t charge for it twice.' },
            { if: 'solved:takings', do: 'run:felix_page' },
            { do: 'set:felix_asked clue:c_felix', say: '@felix: First desk, Marigold Theater, December 1890 to November 1891. Felix Ormerod. I’d a better coat.\nHe looks at the left-hand door, where your poster would be, if you were the kind of musician who had one.\n@felix: There were four of us, up there. I don’t know what the other three did. I know what I did. I was *paid* for it. It’s no good asking me how much, I can’t get it out; I’ve tried, on the bridge, out loud. But it’s written down. Everything’s written down. Crisp had a clerk.\n@felix: You find me the figure, and say it to me. And I’ll tell you what it was for.' }
          ] },
        figure: { label: 'Twenty pounds', nouns: 'twenty pounds, figure, sum, 20, twenty, how much, money, paid, envelope, pounds', if: 'solved:takings !page_taken', do: 'run:felix_page' },
        page: { label: 'The last page', nouns: 'last page, page, end, ending, eight bars, last eight bars, missing page', if: 'page_taken',
          rules: [
            { if: 'felix_told', say: '@felix: It’s in the tin. You’ve *got* the tin. I’d like you to go in, now, where it’s dry.' },
            { if: 'ch=3', say: '@felix: I was told to burn it. You’ll have noticed that I said “told”.\nHe’s looking at whoever’s got the first violin.' },
            { say: '@felix: Ada gave it out to us that night, at nine, face down. “You’ll want to practice it,” she says, “so don’t.” She wanted it read off the page, by four people who’d no idea what was coming. So nobody’s ever played it. Nobody had looked. And then there was a gentleman, on the stairs.\n@felix: I was told to burn it.\n“And did you?”\n@felix: I was told to.' }
          ] },
        second: { label: 'The second violin', nouns: 'second violin, ada, ada cade, miss cade, second chair, second desk, her, cade', if: 'page_taken|solved:photo',
          rules: [
            { if: 'ch=3', say: '@felix: She’d turn, just before you came in. Only her head. So you always knew. I’ve sat next to some very great men since, and I’ve come in wrong with all of them.' },
            { say: '@felix: Ada. She counted with her lips. She wrote on anything: on her cuffs, on the backs of parts; she wrote on *me* once. I thought that she must be keeping accounts.\n@felix: Ran off with the bass, they say. I was pleased. I thought, well, good. She might have said good-bye.' }
          ] },
        gent: { label: 'The gentleman on the stairs', nouns: 'gentleman, stairs, j f, jf, mr j f, who paid, fairfax, sir julian, julian, sir julian fairfax, composer', if: 'page_taken',
          rules: [{ if: 'ch>=3', say: '@felix: He said it was to please her. It was to be an effect. I’ve been over it and over it, and I think that’s what he *said*.' }, { say: '@felix: He wrote it, didn’t he? It says so on the front. So I thought, it’s his to take out. That’s what I thought. I thought it very quickly.' }] },
        penny: { label: 'The clean pennies', nouns: 'penny, pennies, clean pennies, charwoman, cleaner, polished, coppers, old woman, woman',
          rules: [
            { if: 'ch<1', say: '@felix: They look better clean.' },
            { if: 'ch<3', say: '@felix: I’ve got a regular. Every evening, one penny, clean as a button. I don’t ask people why they’re kind to me. They might stop and think about it.' },
            { do: 'set:penny_told clue:c_penny', say: '@felix: It’s the charwoman. Since August. She comes up those area steps about seven, and puts down her bucket, and gives me a penny.\nHe holds the fiddle out a little, by the neck.\n@felix: And then she puts her hand on it. Flat, on the back of it, here, while I’m playing; and she shuts her eyes. I thought at first that she was simple. She’s never said good evening. I’ve said it to her every night since August, and she’s never so much as looked round.' }
          ] },
        turned: { label: 'When he turned the page', nouns: 'turned, turned over, turned the page, turn over, page turn, when he turned, his hand, was it dark', if: 'felix_told', say: '@felix: It was dark. I know that it was dark, because I couldn’t see that it wasn’t *there*. I felt about for it. I’d still got my hand out when the iron came by, like something breathing. So it was the light, and then it was me; and the iron was after.' },
        notes: { label: 'Four five-pound notes', nouns: 'banknotes, notes, five pound notes, fivers, four notes, roll', if: 'ch=3 held:fivers', rules: [{ if: 'felix_told', say: '@felix: Give them to somebody. Not to me.' }, { if: 'isC', do: 'run:felix_notes' }, { say: '@felix: What notes? Who’s got them?\nHe’s looking past you, at {C}.' }] },
        coat: { label: 'His coat', nouns: 'coat, velvet, collar, gloves, clothes', hidden: true, say: '@felix: It was for the Queen’s Hall. I got as far as the steps.' }
      },
      gives: { sixpence: [{ say: '@felix: That’s an old one. No, no. You keep that. That’s somebody’s tram home.' }], fivers: [{ if: 'isC !felix_told', do: 'run:felix_notes' }, { say: 'He puts both his hands behind his back.\n@felix: No.' }], '*': [{ say: '@felix: I’m only licensed for coppers.' }] },
      shows: {
        fivers: [{ if: 'isC !felix_told', do: 'run:felix_notes' }, { say: '@felix: I know. I know what they are.' }], tin: [{ say: '@felix: I don’t want to see what it looks like in the light.' }],
        part_a: [{ if: '!solved:tune', do: 'puzzle:tune', say: '@felix: Never mind the paper. How does it go?' }, { say: '@felix: They’ve printed it very nicely. There’s a wrong note in the third bar.\nHe shuts his mouth.' }],
        title_page: [{ say: 'He reads it. He wipes the rain off it with his sleeve, and reads it again.\n@felix: *Hers.* She sat there next to me for ten months. And she let me tell her how to bow it.' }], ticket: [{ say: '@felix: She’d not have left that. She used to walk home, to save it.' }]
      },
      shrug: 'It’s very nice. I don’t know it. Hum me a bit of it.',
      unknown: [{ say: '@felix: I couldn’t tell you. I only ever had the top line.' }],
      bye: [{ if: 'ch=0', say: '@felix: Break a string.' }, { if: 'ch>=3', say: 'He nods. He’s listening to something; there isn’t anything.' }, { say: 'He tucks the fiddle under his chin, and goes back to the beginning.' }]
    },

    // ---------------------------------------------------------------- THE PROPRIETOR
    barnaby: {
      name: 'Barnaby Crisp', title: 'who owns the theater', art: 'barnaby', nouns: 'barnaby, crisp, mr crisp, barnaby crisp, manager, owner, proprietor, stout man, checked vest', suspect: true,
      about: { age: '57', role: 'proprietor of the Marigold', where: 'the office, by the fire' },
      desc: 'A stout bald man in a checked vest, with a watch chain that goes all the way across and seems to be holding him together. He’s got ten gold sovereigns in his right hand. He pours them into his left one, and counts.',
      loc: [{ if: 'ch>=4 gathered', room: 'stage' }, { room: 'office' }],
      greet: [
        { if: 'ch=0', say: '@barnaby: No, no, no. Down! It’s down you want: down the stairs, and through the stalls, and up. I’m not here. I’ve been paid not to be here. I’ve never seen you in my life; good *evening*.' },
        { if: 'ch=1 !met_barnaby isB', do: 'set:met_barnaby', say: '@barnaby: Three tons four hundredweight, and he brings it down like a nurse with a tea tray. Did you hear a bump? I didn’t. You’ll be the second violin. Sit, sit. I’ve been paid not to ask you anything; but nobody’s said that you weren’t to ask *me*.' },
        { if: 'ch=1', say: '@barnaby: Nine, ten. All there. What can I do for you?' },
        { if: 'ch=2', say: '@barnaby: I heard all that, you know. The bust! I’ve hung my hat on that man’s head. I’ve *introduced* him to people.\nHe drops a sovereign, and doesn’t pick it up.' },
        { if: 'ch=3', say: '@barnaby: I’ve told that story at dinners. I’ve told it for twenty-one years; I do her voice. “And with the *cellist*!” It always went so well with the cheese.' },
        { say: '@barnaby: I don’t know where to stand. It’s my own stage, and I don’t know where to *stand*.' }
      ],
      topics: {
        hire: { label: 'Who’s hired the house', nouns: 'hire, hired, who hired, subscriber, letter, biscuit tin, sovereigns, gold, paid, money, who are we',
          rules: [
            { if: 'ch=3 solved:hand', say: '@barnaby: Seven shillings a week. I’ve been *paying* her seven shillings a week. And she’s paid me fifty pounds, out of it. In gold. I feel that I ought to sit down, and I *am* sitting down.' },
            { say: '@barnaby: A Subscriber! That’s all I’ve got. It came in a biscuit tin. Forty sovereigns, for one night; a Sunday, dark, no questions; the old set of fiddles to be bought back from the pawnshop, and strung. And ten more on top, if I stopped in my office till I was called for, and didn’t ask anybody who it was.\nHe opens his hand and looks at the ten.\n@barnaby: So I’m not asking. I’m only *wondering*. You can’t charge a man for that.' }
          ] },
        company: { label: 'The band of 1891', nouns: 'band, 1891, company, orchestra, old band, who sat, second chair, my chair, second violin, seat, photograph, photographs',
          rules: [
            { if: 'solved:photo', say: '@barnaby: The best pit band in London, outside of the ones that were better. Look at them. Not one of them’s looking the same way.' },
            { if: 'ch<1', say: '@barnaby: Not tonight. I’m not here.' },
            { do: 'pset:told_wall', say: '@barnaby: Who sat in your chair? My dear, it’ll be on the wall. Everybody’s on the wall: one frame to a year, so that when they ask me for more money I can show them how many others there’ve been. You’ll want 1891. (*Examine the photographs*.)' }
          ] },
        stood: { label: 'Who stood where', nouns: 'stood, who stood, where, row, left, right, order, names, lettering, clump, harp, pask, ormerod, mrs pringle, pringle, miss quill, quill, gentlemen, ladies', if: 'ch>=1 !solved:photo',
          say: '@barnaby: I arranged them myself. It took me an hour, and it came on to blow. Gentleman, lady, gentleman, lady: I can’t abide a clump. Pask had to have an end, the end by the door; he was generally on his way out. Then there’d been words, between Pask and Ormerod, over a bicycle, so I put the harp in the middle of it. Miss Quill. You can’t quarrel across a harp.\n@barnaby: And *Mrs. Pringle* wouldn’t be next to Ormerod on any account. He’d said something about her left hand.' },
        cade: { label: 'Miss Cade', nouns: 'miss cade, cade, ada, ada cade, second violin, girl, her, ran off, bolted, scandal', if: 'solved:photo',
          rules: [
            { if: 'ch=3', say: '@barnaby: She used to say good morning to the *cat*. I ought to have known. I did know. I knew that there was something the matter with that story: it never had a middle.' },
            { do: 'pset:told_gods clue:c_cade', say: '@barnaby: Ah! Now! Ran *off*! With the cellist! And he’d only come for the one night: he was out of an advertisement! The same evening, with her hat still on the hook! I was dining out, more’s the pity. But Plum had them in the book, going out at the door together at five minutes to eleven.\nHe’s enjoying himself a great deal. Then he stops.\n@barnaby: Funny little thing. Ink all over her. She was never in the band room in the intervals, with the others. She’d be up in the gods by herself, on the top step, with a pencil. I used to say to her, what’ve you got up there? She said, “The best seat in the house, Mr. Crisp.”' }
          ] },
        reeve: { label: 'The cellist', nouns: 'cellist, reeve, edmund reeve, bass, mr reeve, husband', if: 'solved:photo', rules: [{ if: 'ch=3', say: '@barnaby: I only saw him the once. He was eating a bun.' }, { say: '@barnaby: Never set eyes on him, before or since. We’d advertised. We’d had a bass player, but he’d taken a position in Hull. Reed? Reeve. He isn’t in the photograph. He isn’t in anything. He came, he played, he eloped.' }] },
        night: { label: 'The first performance', nouns: 'that night, first performance, first night, november 1891, the night, haydn, sunday, 1891 performance',
          say: '@barnaby: Sunday, the first of November, 1891. I wasn’t *there*, for the famous bit. I’d looked in for the Haydn; and it was Haydn; and at ten minutes past ten I went out to my supper.\nHe looks into the fire.\n@barnaby: You can’t sell a seat on a Sunday, d’you see. So there wasn’t an audience. There were only the two gentlemen in the boxes, and I’d given them those. I’ve told seven hundred people that I was there. I’ve described the *hush*.' },
        boxes: { label: 'The two boxes', nouns: 'boxes, box, two boxes, gilt chairs, stage box, hallett, mr hallett, publisher, samuel hallett', say: '@barnaby: One a side, and no view of anything but each other. I’ve never been able to give them away. Julian Fairfax had the one, that night. Old Hallett had the other: Hallett & Co., who print the thing. He’s been dead nine years. I’ve left his card on the door. He was the only man who ever *clapped* like that; all by himself, with nobody helping him. They say that you could hear it in the street.' },
        fairfax: { label: 'Sir Julian Fairfax', nouns: 'fairfax, sir julian, julian fairfax, composer, sir julian fairfax, nineteen days, knighted', say: '@barnaby: Nineteen days! That’s what it took him. It’s in all the books. He’d never written anything before, except for some waltzes. And he’s never written anything since, except for some waltzes. But nobody minds, do they? You only have to do it *once*.' },
        door: { label: 'A way through the iron', nouns: 'way through, pass door, door, nineteen pounds, other side, way round, get through, iron, safety curtain', say: '@barnaby: There isn’t one. I was *quoted* for one. Nineteen pounds! For a door! It’d have been a very small door.\nHe shuts his hand on the sovereigns.\n@barnaby: And it comes down once in the presence of every audience. That’s the law. So if there’s an audience, down it comes, and if there’s an audience somebody must have let one in. I’ve been wondering who it was.' },
        key: { label: 'The key of the prompt desk', nouns: 'key, desk key, prompt desk, drawer, watch chain, chain, small brass key, prompt desk key', if: 'want_key|ch=2 !held:lightcard',
          rules: [
            { if: 'held:deskkey', say: '@barnaby: Somebody’s already had it off me. Look: there’s a gap.' },
            { if: 'want_key|isB isB', do: 'run:get_key' },
            { say: '@barnaby: Which? I’ve got eleven on here. I’ve never known what nine of them do.' }
          ] },
        weight14: { label: 'The iron weights', nouns: 'iron weights, weights, weight, fourteen, 14, cracked, cradle, cracked weight', if: 'solved:word2 iron', do: 'pset:told_14', say: '@barnaby: There are nine of them; there ought to be ten. And there’s one he isn’t to use!\nHe looks at the door, and lowers his voice. It goes all around the house.\n@barnaby: The fourteen. It’s *cracked*. It’s been cracked since the Jubilee. I put it down as sound, for the insurance. If it goes in that cradle, it’ll come out again in two halves, and they’ll both want to see me.' },
        hallett: { label: 'Mr. Hallett’s letter', nouns: 'hallett, mr hallett, halletts letter, letter about the noises, clapped, clapping, applause, why he clapped', if: 'solved:hand', say: 'He holds it out to you again. You read it with your finger on the line.\n“There was a great *crump*, like the lid of the world; and then, just after, there was another, from lower down. So I clapped. I do not believe that I left off until the fellow on the left struck a match.”\n@barnaby: I’d have charged him for a better seat.' },
        cleaner: { label: 'The cleaning', nouns: 'cleaning, cleaner, charwoman, woman, bill, who cleans, mrs', rules: [
          { if: 'ch=3 solved:hand', say: '@barnaby: She’s signed for it every Friday. “E. Reeve, Mrs.” I’ve had it on that spike thirteen times. I thought, Reeve, Reeve: I’ve a good *story* about a Reeve.' },
          { if: 'ch=3', say: '@barnaby: The day after Bank Holiday, she started. She’d a note with her, to say what she’d do, and what she’d want for it. She doesn’t talk. I’ve had them that *talked*. You say good morning to her and she goes straight on with what she’s doing. It’s very restful. It’s like having a tide.' },
          { say: '@barnaby: There’s a woman. There’s always a woman.' }
        ] },
        papers: { label: 'Who writes to him', nouns: 'who writes, handwriting, writing, papers, spike, letters, hand', if: 'ch=3', rules: [{ if: 'solved:hand', say: '@barnaby: Three of them. Three! And I’ve filed them in three different places.' }, { if: 'isD seen_pencil', do: 'puzzle:hand', say: '@barnaby: You may have the whole spike. Mind your finger. I did that in ninety-four.\nYou go through it a sheet at a time, next to the card from your stand. Seven different people write to Mr. Crisp.' }, { say: '@barnaby: Everyone. Nobody ever wants to *buy* a theater.' }] },
        parrot: { label: 'The parrot', nouns: 'parrot, mrs siddons, bird, birdcage', hidden: true, say: '@barnaby: The late Mrs. Siddons. Nineteen years. On the last night, she said, “Is it a good house?” I told her that there were people standing.' }
      },
      gives: { '*': [{ say: '@barnaby: For me? No. What would I have to sign?' }] },
      shows: { title_page: [{ say: 'He holds it a long way off, and then he holds it close.\n@barnaby: *Leipzig.* She told me that she’d been to *Lewisham*.' }], ticket: [{ say: '@barnaby: A return. Well, that’s no way to elope.' }] },
      shrug: 'If that’s out of my theater, put it back. If it isn’t, how much do they want for it?',
      unknown: [{ say: '@barnaby: I’ve been paid not to know. It’s the easiest ten pounds I ever earned.' }],
      bye: [{ if: 'ch>=4', say: 'He bows. He’s never looked so small, or so much like somebody you’d lend money to.' }, { say: '@barnaby: Shut the door, would you? I’m not in.' }]
    },

    // ---------------------------------------------------------------- THE OLD VIOLA
    dovey: {
      name: 'Arthur Dovey', title: 'who leads the band', art: 'dovey', nouns: 'dovey, arthur, mr dovey, arthur dovey, conductor, bandmaster, musical director, thin man, man in shirtsleeves', suspect: true,
      about: { age: '52', role: 'musical director of the Marigold', where: 'the band room, on a Sunday, for no reason' },
      desc: 'A thin, soft, careful man in his shirtsleeves, with a pencil behind each ear. He has the look of somebody who’s left something on the stove. He takes a lozenge; he offers you one. He’s got the tin out before he’s thought of anything to say.',
      loc: [{ if: 'ch>=4 gathered', room: 'stage' }, { room: 'band_room' }],
      greet: [
        { if: 'ch=0', say: '@dovey: Good evening. I didn’t know that there was… Are you the viola?\nHe says it as you’d say: are you the new tenant?\n@dovey: You go through the beads, and up the steps. Your chair’s the third. Do you take a lozenge?' },
        { if: 'ch=1 !dovey_met', do: 'set:dovey_met', say: '@dovey: You played that very well. I don’t come up for it. I don’t, as a rule, if it’s on anywhere. I hear it through the floor.\nHe squares up a heap of music that was square already.\n@dovey: They brought the iron down. I *felt* it. They might have said.' },
        { if: 'ch=1', say: '@dovey: I’m only putting out for Monday.' },
        { if: 'ch=2', say: '@dovey: Under a *hat*. Twelve feet from my chair. I’ve *dusted* him.\nHe sits down, and gets up again.' },
        { if: 'ch=3 dovey_told', say: '@dovey: I did the sum again, just now. It’s still twenty-nine pounds. I thought that I might have dreamed it.' },
        { if: 'ch=3', say: '@dovey: They took it up again. It’s all right, isn’t it? It’s quite all right up there? You *did* look at the bolts?' },
        { say: '@dovey: Her hat’s here. I’ve brought her hat. I don’t know what I’m to do with it.' }
      ],
      topics: {
        chair: { label: 'Who had the third chair', nouns: 'chair, third chair, viola chair, my chair, who, before me, viola, seat, sat',
          rules: [
            { if: 'ch<1', say: '@dovey: It’s the one in the middle. People never know if they should look at it.' },
            { if: 'asked_chair', say: '@dovey: I had it. I gave it up. I’m very well where I am.' },
            { do: 'set:asked_chair clue:c_dovey', say: '@dovey: I did.\nHe has gone rather pink.\n@dovey: I had it from the day we opened until the first of November, 1891. Then I put the viola down. They were short of somebody to wave a stick at them, and I’ve done that since. I’ve never… I couldn’t tell you where the viola went.\nYou ask him what it was he did, that night.\nThe lozenge goes from one side to the other.\n@dovey: I did a kind thing. It was *meant* to be a kind thing. Nobody ever asks, you know. They ask you about the cellist. Nobody ever asks you about the second violin.' }
          ] },
        second: { label: 'The second violin', nouns: 'second violin, second, second chair, ada, miss cade, ada cade, her, the girl, fourth hook', if: 'asked_chair',
          rules: [
            { if: 'ch=3 dovey_told', say: '@dovey: She used to hum the *rests*. Nobody hums the rests.' },
            { if: 'case_open', say: '@dovey: I looked in eleven hospitals. It took me a month. I thought, she’s got no gloves.\nYou ask him why hospitals.\nHe takes the lid off the lozenges, and puts it on again.' },
            { do: 'set:asked_second', say: '@dovey: Miss Cade. I sat next to her for ten months and six days. She’d say “sorry” when it was *you* that had come in wrong.\nHe’s looking over your shoulder at the shelf.\n@dovey: Her case’ll be there still. At the back. I never threw it out. I didn’t open it, either; I put the trombone in front of it. You might just… No. You do as you like. I’ve got to look at this.' }
          ] },
        hook: { label: 'Number four', nouns: 'hook, hooks, number four, hat, straw hat, hat on the hook', rules: [{ if: 'ch>=4', say: '@dovey: I dust it. On Sundays.' }, { say: '@dovey: We’ve only thirteen in the band. So there’s always been one over. It’s quite convenient, as a matter of fact.' }] },
        sums: { label: 'What he’s adding up', nouns: 'sums, sum, adding up, arithmetic, what he adds up, figures, pencil, backs', rules: [{ if: 'ch=3 dovey_told', say: '@dovey: I don’t think that I shall need to do it again. I don’t know what I’ll do with my *evenings*.' }, { say: '@dovey: It’s only weights. It’s quite all right. It always comes out. That’s what’s the matter with it.' }] },
        parts: { label: 'The four parts', nouns: 'four parts, parts, all four parts, bead, beads, bead curtain, 1899, wrong notes, misprints, note in the beads', if: 'bead_found|solved:word1',
          rules: [
            { if: 'bead_found|solved:word1', say: '@dovey: I bought all four of them. It was in ninety-nine. Everybody’s only ever got the one. I laid them out on this table, next to each other, and there was one wrong note in the first movement of each. I read them off. B, E, A, D. I was so *pleased*.\n@dovey: There are four thousand one hundred and twelve. I did it in two nights. I never thought of Leipzig. I hadn’t known her to talk about Leipzig. I’d never *asked*.' }
          ] },
        bach: { label: 'The bust', nouns: 'bust, bach, bowler, hat on the bust, head, plaster', rules: [{ if: 'held:title_page', say: '@dovey: It was there the whole time. I used to ask him what he thought. I never thought of looking *inside*.' }, { say: '@dovey: That’s Bach. It isn’t my hat; it’s Mr. Pask’s. He left it there in 1891, for a joke, and then he went to Cardiff. I’d rather that you didn’t take it off. It’s the joke that’s holding it together.' }] },
        bolts: { label: 'The bolts', nouns: 'bolts, bolt, trap, wedge, lid, trapdoor, cage, grave trap', if: 'solved:chalk', rules: [{ if: 'dovey_told', say: '@dovey: Two bolts. Left, and then right. I oiled them, so that they wouldn’t make a noise.' }, { if: 'ch=3', say: 'He gets up, and goes over to the door; and looks through the beads, up, at the bolts; and comes back.\n@dovey: They’re in. I only wanted to see.' }, { say: '@dovey: They’re in. They’re always in. I do them myself, last thing. I’ve done them every night since.\n“Since what?” you say.\n@dovey: Since.' }] },
        marigolds: { label: 'Forty dozen marigolds', nouns: 'marigolds, flowers, forty dozen, barrow, two pounds, cage of flowers', if: 'solved:takings|cage_open',
          rules: [{ if: 'dovey_told', say: '@dovey: Two pounds. It was two weeks’ money. She’d said once that she liked the name of the place, and she’d never yet seen one.' }, { say: 'He doesn’t ask you how you know. He straightens a pencil.\n@dovey: They were the right thing. I do still think that they were the right *thing*.' }] },
        iron: { label: 'When the iron came down', nouns: 'iron, when the iron came down, iron came down, noise, crash, bump, heard, what he heard, two noises', if: 'ch=3', do: 'set:dovey_heard clue:c_twonoises', say: '@dovey: I had my viola under my chin; and I couldn’t see my own hand. There was a wind. It’s like being leaned over. All of our candles went out at once: that was the iron, landing. You feel it in your teeth.\n@dovey: And then there was the other noise. *After.* It wasn’t loud. I’ve always known which order they came in. I thought that it was something falling off a shelf.\nHe feels about on the table for his glasses. He’s wearing them.' },
        letter: { label: 'His letter', nouns: 'letter, marigold letter, his letter, unsent letter, pressed marigold, flower', if: 'ch=3 held:bloom', rules: [{ if: 'dovey_told', say: '@dovey: You keep it. Or she can have it. It isn’t finished.' }, { if: 'isB', do: 'run:dovey_letter' }, { say: '@dovey: What letter?\nHe’s looking at {B}.' }] },
        lozenges: { label: 'The lozenges', nouns: 'lozenge, lozenges, sweets, peppermint, tin', hidden: true, say: '@dovey: They’re for the man in the gallery. There’s always one, with a cough. I throw them up to him. I’ve got quite a good arm.' }
      },
      gives: { gloves: [{ say: 'He doesn’t take them. He holds out one finger, and touches the darn on the thumb.\n@dovey: You’d better keep those somewhere warm.' }], '*': [{ say: '@dovey: That’s very kind. I’d only put it down somewhere.' }] },
      shows: {
        bloom: [{ if: 'isB !dovey_told ch=3', do: 'run:dovey_letter' }, { say: '@dovey: It isn’t finished.' }], gloves: [{ say: '@dovey: She’d come in with them on, and take them off one finger at a time. It was how you knew that it was November.' }],
        ticket: [{ do: 'pset:saw_dovey_ticket', say: 'He reads it, and turns it over, and reads the back, where there isn’t anything.\n@dovey: The return. She had it, and she didn’t… Then where’s she *been*?' }], cagecard: [{ say: '@dovey: I had it done at the shop. They asked me what I wanted to say. There were people waiting. I said the first thing that I’d ever thought of.' }],
        title_page: [{ say: '@dovey: I *knew* it was her writing. In the parts. I said to her, “Who’s copied these? It’s beautifully done”; and she said, “Nobody.”' }], adacase: [{ say: '@dovey: I never opened it. It didn’t seem to be mine to open.' }]
      },
      shrug: 'I don’t think that’s one of ours. There’d be a number on it, in pencil, in the top right-hand corner.',
      unknown: [{ say: '@dovey: I’m sure I couldn’t say. Would you like a lozenge?' }],
      bye: [{ if: 'ch>=4', say: '@dovey: Yes. Yes. I’ll just stand here.' }, { say: '@dovey: Mind the beads. They catch.' }]
    },

    // ---------------------------------------------------------------- THE STAGE DOOR
    plum: {
      name: 'Gideon Plum', title: 'who keeps the stage door', art: 'plum', nouns: 'plum, gideon, mr plum, gideon plum, doorkeeper, stage doorkeeper, old man, doorman',
      about: { age: '70', role: 'stage doorkeeper', where: 'the hatch, where else?' },
      desc: 'Seventy, and shaped like a cottage loaf, in a muffler. He’s been on that door since it was hung. He’s got a pencil on a string around his neck, and he looks at you, coming in, just as he’d look at you going out.',
      loc: [{ if: 'ch>=4 gathered', room: 'stage' }, { room: 'stage_door' }],
      greet: [
        { if: 'ch=0', say: '@plum: Through there, and mind the step, and there’s your chair. I’ve got her tucked up. I’d not leave anybody sat out on a stage in this, only you’ve been paid for it.' },
        { if: 'ch=1', say: '@plum: All done? That was short. They tell me it’s meant to be.\nHe shoots the second bolt.\n@plum: Eight o’clock, Sundays. That’s that door shut. Now then, duck. What is it you’re wanting to know?' },
        { if: 'ch=2', say: '@plum: I heard. The whole street will have heard. Her own name on it.\nHe’s still got his thumb where it was. It must ache.' },
        { if: 'ch=3 thumb', say: '@plum: There. I feel lighter. I’d had that thumb on there since August.' },
        { if: 'ch=3', say: '@plum: So they’ve let you all in together. That’s nice. The cat’s had kippers.' },
        { say: '@plum: Twenty-two years, and I’ve never seen it from the front. It’s deeper than you’d think.' }
      ],
      topics: {
        sunday: { label: 'That Sunday in 1891', nouns: 'that sunday, sunday, 1891, november 1891, that night, first performance, the night, who came, who was in, in and out',
          rules: [
            { if: 'ch<1', say: '@plum: That’d be telling. You go and play your tune.' },
            { if: 'solved:book', say: '@plum: Eight. I made it eight as well. I don’t count myself, as a rule.' },
            { do: 'set:plum_asked', say: '@plum: I don’t know what happened through there. I never do. We had the performing seals for two seasons, and I only ever saw them going home.\n@plum: But I can tell you who was in. I can always tell you who was in. Would you like that? You’d have to do the sum. (*Read the big book*.)' }
          ] },
        cellist: { label: 'The cellist', nouns: 'cellist, cello, reeve, edmund, mr reeve, edmund reeve, bass, my chair, fourth chair, who sat',
          rules: [
            { if: 'ch<1', say: '@plum: That’s you, duck.' },
            { if: 'thumb', say: '@plum: He wrote to me, at Christmas. Every Christmas, for twenty years. “All well here.” He never said what it’d been. He’d say what they’d had for their dinner.' },
            { do: 'clue:c_plum', say: '@plum: Reeve. I’ve got him down as *Bass. Sober*. They’d advertised for both. He came the once. Nice hands. He wiped his feet.\n@plum: And at five to eleven he went out again, and he’d got Miss Cade with him. He had her… She’d got her arm round his neck. He said, “We’re just off, Mr. Plum.” He wasn’t a man to make a fuss.\n“And what did *she* say?” you ask him.\nHe wets his thumb, and puts it back where it was.\n@plum: She didn’t say anything.' }
          ] },
        smudge: { label: 'The smudge', nouns: 'smudge, thumb, his thumb, line, that line, what’s under his thumb', if: 'solved:book',
          rules: [
            { if: 'thumb', say: '@plum: It isn’t a smudge. You’ve seen it. I don’t tell people who’s in. I only write it down.' },
            { if: 'ch=3 isA held:confession', do: 'run:plum_thumb' },
            { if: 'ch=3', say: '@plum: It’s only a smudge, duck. Somebody might *show* me something, and then it mightn’t be.' },
            { say: '@plum: That? It’s only a smudge.\nThe cat looks at him.' }
          ] },
        back: { label: 'Who comes back', nouns: 'come back, back, returns, they come back, coming back', say: '@plum: They all do. I’ve had them go off to America. I’ve had them go off to be *married*. They say, “That’s the last you’ll see of me, Mr. Plum.” And I leave them a bit of room, on the line, on the IN side. You’d be surprised.' },
        cole: { label: 'The man up the ladder', nouns: 'ignatius, cole, ladder, man up the ladder, flyman, iron, who let it down, mr cole, flies', say: '@plum: Ignatius. He came at half past five that day; he was on from five-thirty till gone half past eleven, and there was only one of him. He’s a good lad. He’s sixty-one. He’ll not tell you anything. He tells it to the wall.' },
        char: { label: 'The charwoman', nouns: 'charwoman, cleaner, woman, the woman with the bucket, old woman, bucket',
          rules: [{ if: 'thumb', say: '@plum: She’s got the wettest feet in London, that one. I do her a cup of tea at ten. She’s never once said thank you; she squeezes your hand.' }, { if: 'ch=3', say: '@plum: What about her?\nHe’s gone very wooden.\n@plum: I don’t discuss who’s in.' }, { say: '@plum: She comes by the area steps. So she isn’t in my *book*, is she? I can’t be expected to know about it, if it’s not in the book.\nIt’s the longest speech that he’s made. He goes and looks at the kettle.' }] },
        bolts: { label: 'The bolts on the door', nouns: 'bolts, door, out, way out, way round, front, pump court, key', say: '@plum: Eight o’clock, Sundays. They go out; and then they come back; and then they want to go out *again*. And it’ll not get you round to the front. They don’t come round. There isn’t any round.' },
        cat: { label: 'The cat', nouns: 'cat, bellows, puss', hidden: true, say: '@plum: Bellows. He’s the fourth. They’ve all been Bellows. He’ll sit on anything that hums.' }
      },
      gives: { '*': [{ say: '@plum: You hang on to that, duck. I’ve nowhere to put it. I’ve got a cello in my chair.' }] },
      shows: {
        confession: [{ if: 'isA ch=3', do: 'run:plum_thumb' }, { say: '@plum: I don’t read other people’s letters. I only carry them.' }],
        ticket: [{ say: '@plum: Peckham Rye. She used to run for the 11.20. I’d have her bag ready.' }], gloves: [{ say: '@plum: I said to him, “She’s left her gloves.” He hadn’t a hand to take them with.' }]
      },
      shrug: 'That’s never been through my hatch, duck. I’d have it in the book.',
      unknown: [{ say: '@plum: I couldn’t tell you, duck. I’ve only got the one door.' }],
      bye: [{ if: 'ch>=4', say: '@plum: I’ve left the kettle on.' }, { say: '@plum: In, or out?' }]
    },

    // ---------------------------------------------------------------- THE FLIES
    ignatius: {
      name: 'Ignatius Cole', title: 'who works the iron', art: 'ignatius', nouns: 'ignatius, cole, mr cole, ignatius cole, flyman, man up the ladder, stagehand', suspect: true,
      about: { age: '61', role: 'head flyman', where: 'the fly floor; he comes down for his dinner' },
      desc: 'Sixty-one, and built like a gatepost, with blue chalk on his hands and down the one side of his trousers. He turns his right ear to you when you speak. There isn’t a great deal of the left one.',
      loc: [{ if: 'ch>=4 gathered', room: 'stage' }, { room: 'fly_floor' }],
      greet: [
        { if: 'ch=0', say: '@ignatius: Eleventh rung turns.\nIt’s advice, and it’s hello.\n@ignatius: You’re wanted down there.' },
        { if: 'ch=1', say: '@ignatius: Eleventh rung turns.\nYou say that you’ve noticed.\n@ignatius: I let her down easy. I always let her down easy. You didn’t spill anything?' },
        { if: 'ch=2', say: '@ignatius: Heard that. Every word. You can hear a mouse pray, up here.\nHe’s rubbing his hands together, slowly, and there’s blue dust coming down off them like snow.' },
        { if: 'ch=3 cole_told', say: '@ignatius: Five pound.\nHe shakes his head, as if there were a fly in there.\n@ignatius: I’d have let him have it for nothing. If he’d only have come up and *told* me.' },
        { if: 'ch=3', say: '@ignatius: She went up sweet. Four of you. Twenty-one years I’ve said that it wanted four.' },
        { say: '@ignatius: There’s nobody up there. I’ve never left it with nobody up there.\nHe keeps looking up.' }
      ],
      topics: {
        down: { label: 'Who let down the iron', nouns: 'iron, who let it down, let down, who, curtain, safety curtain, 1891, that night, that sunday, chalk date',
          rules: [
            { if: 'ch<1', say: '@ignatius: Nobody’s let it down. It’s up. Look.' },
            { if: 'cole_told', say: '@ignatius: I did. I’ve never said I didn’t. I’d only thought that I was *told* to.' },
            { if: 'solved:order', say: '@ignatius: I did. It’s on the wall. Eleven seconds, and she touched. I’d do the same again. That’s what gets me up.' },
            { do: 'set:cole_asked clue:c_cole', say: '@ignatius: I did.\nHe doesn’t mean tonight.\n@ignatius: There was nobody else up here. It wasn’t Tom Bunce’s night; he’d not work Sundays. It was my hand on that brake. I’ve never said that it wasn’t.\n“Why did you let it down?” you say.\nHe thinks for a good while. He moves to one side, so that you can see some of the wall.\n@ignatius: It wasn’t *why*. There’s an order. I had it by heart. Read that, and you’ll have it too. (*Examine the chalk wall*.)' }
          ] },
        three: { label: 'Three in the morning', nouns: 'three in the morning, three o’clock, what gets him up, sleep, nights, cant sleep, what he saw', if: 'solved:order', rules: [{ if: 'cole_told', say: '@ignatius: I might have a lie-in.' }, { say: '@ignatius: I get up. I look at things. I look at the kettle. The wife says, “What did you see, Nate?” I say, nothing. It was *dark*. That’s what dark’s for.\n@ignatius: But I felt it. In the ladder. I’d got my foot on the top rung. She touched, and that’s one knock. And then there was another one.' }] },
        plan: { label: 'The setting for that night', nouns: 'setting, plan, setting plan, tracing, drawing, where the chairs stood, chairs, blue crosses, crosses, set, stage plan', if: 'ch>=2',
          rules: [
            { if: 'held:plan', say: '@ignatius: I’ve given you that. I want it back.' },
            { if: 'solved:chalk', say: '@ignatius: Never thought of looking at it from *underneath*.' },
            { if: 'isD', do: 'give:plan sfx:paper', say: '@ignatius: Set it once. Then draw it, from above. Then you can set it in the dark.\nHe goes along a row of pigeonholes with his thumb. There’s a roll in every one of them, and a date in blue on the end of every roll. He doesn’t have to look for this one.\n@ignatius: Four chairs. I put them down myself. I set them where it looked nice.\n(*Unroll the plan*. Or else there’s somebody under the stage who could use it: *send the plan to the viola*.)' },
            { say: '@ignatius: I’ll give it to the cello. They asked first.' }
          ] },
        lift: { label: 'How to get it up again', nouns: 'lift, raise, up, get it up, how much weight, cradle, weight, weights, half, double purchase, load, raise the iron', if: 'solved:word2 iron', do: 'pset:told_half', say: '@ignatius: Weight in the cradle. She’s on a double purchase, so it’s *half* of her that you want. Half of what she weighs. Then less one, because the cradle’s one all by itself.\n@ignatius: In hundredweight. I don’t do it in stone. Stone’s for people.\nYou ask him how much she weighs.\n@ignatius: It’s on the front. I’m never at the front.' },
        weightsup: { label: 'Which weights he wants', nouns: 'which weights, send up, hundredweight, chest', if: 'solved:word2 iron', rules: [{ if: 'heaving', say: '@ignatius: They’re in. Get hold of a handle.' }, { say: '@ignatius: You shout the numbers down to your mate under the stage, and they go in the hoist, and I’ll load. Don’t send me any that you don’t want. I’m sixty-one.' }] },
        ear: { label: 'His ear', nouns: 'ear, left ear, deaf, hearing, sandbag', rules: [{ if: 'solved:word3', say: '@ignatius: Half deaf. And I got it for nothing: a sandbag, in ninety-seven. It isn’t me that you want.' }, { say: '@ignatius: Sandbag. 1897. Somebody whistled.\nHe says it as you’d say: lightning.' }] },
        bunce: { label: 'Tom Bunce', nouns: 'bunce, tom bunce, other flyman', hidden: true, say: '@ignatius: Chapel. Wouldn’t lift a finger on a Sunday. So it was me by myself. He’s said since that he’d have known. He’d *not* have known.' },
        oldcage: { label: 'An old cage', nouns: 'old cage, cage, trap cage, where is the old cage', if: 'solved:word2 !cage_open', say: '@ignatius: Trap cage? There was one. It got bent. It went in behind the cloths, in the dock, the same week; and nobody’s had them cloths out since. Who bent it, I never heard.' }
      },
      gives: { '*': [{ say: '@ignatius: Nothing loose up here. If it’s loose, it’s on somebody’s head.' }] },
      shows: {
        confession: [{ if: 'isA ch=3', do: 'run:cole_five' }, { say: '@ignatius: I’ve not got my glasses.' }], plan: [{ say: '@ignatius: That’s mine.' }],
        lightcard: [{ say: 'He reads it with his lips, twice.\n@ignatius: A tap to a bar. That isn’t a failure. That’s a *cue*.\nHe gives it back to you as if it were hot.' }]
      },
      shrug: 'Doesn’t go on a rope. Not mine.',
      unknown: [{ say: '@ignatius: Couldn’t say. I look after what’s up.' }],
      bye: [{ if: 'ch>=4', say: 'He nods, and looks up.' }, { say: '@ignatius: Eleventh rung.' }]
    },

    // ---------------------------------------------------------------- THE STAGE BOX
    fairfax: {
      name: 'Sir Julian Fairfax', title: 'whose quartet it is', art: 'fairfax', nouns: 'fairfax, sir julian, julian, sir julian fairfax, julian fairfax, composer, gentleman, man in the box', article: '', suspect: true,
      about: { age: '52', role: 'composer of one famous quartet', where: 'the stage box, since eight' },
      desc: 'Fifty or so, and still handsome, in the way that a hotel is. There’s gray at the sides, and a white shirt front, and a ribbon for something. He’s got a cigar that he looks at more than he smokes, and a gold watch chain. He’s very tired. He’s been charming about it since 1893.',
      loc: [{ if: 'ch>=4 gathered', room: 'stage' }, { if: 'ch>=2', room: 'box_ps' }, { room: null }],
      greet: [
        { if: 'ch=2 !met_fairfax', do: 'set:met_fairfax clue:person:fairfax', say: '@fairfax: The first violin. How good of you. Do have the other chair: it’s quite as bad as this one.\nHe waits until you’ve sat down.\n@fairfax: You played it beautifully. You all did. I’ve heard it, I suppose, four hundred times. I always sit at the back.\nHe turns over the cigar.\n@fairfax: I’ve just listened to somebody read out a title page. I thought that I should rather like to be asked about it, than to be *talked* about. I shall tell you nothing that isn’t true. I never do.' },
        { if: 'ch=2', say: '@fairfax: Again? By all means. I’ve kept the evening free. I’ve kept rather a lot of them free.' },
        { if: 'ch=3', say: '@fairfax: I saw them take the iron up. Four of you; and you all took hold at once. It was very well done.\nHe isn’t looking at you. He’s looking at the second chair.' },
        { if: 'ch>=4 confessed', say: '@fairfax: I’ve said it. I thought that there’d be a noise.' },
        { say: '@fairfax: I’d have come down before, if I’d known how. There’s only the one stair.' }
      ],
      topics: {
        quartet: { label: 'The quartet', nouns: 'quartet, music, piece, title page, who wrote it, wrote, composer',
          rules: [{ if: 'ch>=4', say: '@fairfax: It’s hers. Every note of it, and the rests. I’ve wanted to know for twenty-one years what it would feel like to say that. It feels like setting something down.' }, { if: 'ch=3', say: '@fairfax: I’ve had a great deal of pleasure from that quartet. I’m told that it’s very fine from the front.' },
            { say: '@fairfax: I’ve been asked about that quartet at a great many dinners. I can only tell you what I’ve told everybody. It has my name on it. I’ve never once been able to hear it without thinking of her.', do: 'pset:fx_quartet', then: function (ctx) { hands(ctx, WATCH[0]); } }] },
        days: { label: 'The nineteen days', nouns: 'nineteen days, days, nineteen, how long, october, 19',
          rules: [{ if: 'ch>=3', say: '@fairfax: I’m a slow copyist.' }, { say: '@fairfax: From the twelfth of October to the thirty-first. That’s in all the books, and it’s quite correct. It took me nineteen days, and two bottles of ink; and I’d a callus here like a schoolboy’s. I have never worked so hard in my life.', do: 'pset:fx_days', then: function (ctx) { hands(ctx, 'he’s holding up his right hand, to the cigar, and turning the second finger this way and that. He’s laughing at it. The other hand’s on the gilt, quite still.'); } }] },
        dark: { label: 'The dark', nouns: 'dark, darkness, light, lights, gas, went dark, the end, ending, lights went out, stopped, stops',
          rules: [{ if: 'ch>=4', say: '@fairfax: If it stops in the light, it’s a mistake. If it stops in the dark, it’s an ending. I thought of that on the stairs. It’s the only good idea that I ever had.' }, { if: 'ch=3', say: '@fairfax: I sat here. I saw it get dark. Then I heard something very heavy come down; and I thought, how *clever* of them.' },
            { say: '@fairfax: They tell me that it’s been very much admired. I didn’t touch a tap, if that’s what you’re asking. I don’t believe that I could find one. I was in this chair, from five minutes past ten until somebody lit a match.', do: 'pset:fx_dark', then: function (ctx) { hands(ctx, WATCH[1]); } }] },
        second: { label: 'The second violin', nouns: 'second violin, ada, ada cade, miss cade, cade, her, girl, woman',
          rules: [{ if: 'ch>=4', say: '@fairfax: She told me on those stairs. “If you forget, it’ll tell them itself.” She wasn’t threatening me. She was *laughing*.' }, { if: 'ch=3', say: '@fairfax: Is she well? You’d have told me, I suppose, if she weren’t well.\nIt’s the first question that he’s asked anybody.' },
            { say: '@fairfax: I didn’t see her again. Not after that night. I was told that she’d gone off with somebody; and I was very… I hoped that she’d be happy. I’ve looked for her in every audience. I don’t know what I’d have done if I’d found her.', do: 'pset:fx_second', then: function (ctx) { hands(ctx, WATCH[2]); } }] },
        hallett: { label: 'Mr. Hallett', nouns: 'hallett, publisher, mr hallett, samuel hallett, clapped, applause, opposite box',
          rules: [{ if: 'ch>=3', say: '@fairfax: He wanted so much for it to be mine. It seemed unkind to go on saying nothing; so I said thank you.' }, { say: '@fairfax: Sam Hallett. He was in the box across the way. He clapped, all by himself, in the dark, till his hands must have hurt. And he came round; he was crying; he took hold of me by both arms, and he said, “I shall print it as it stands. Not a note more.” What would *you* have said?', do: 'pset:fx_hallett', then: function (ctx) { hands(ctx, 'he’s put the cigar down. Both of his hands have come up, and they’re holding on to somebody who isn’t there, by the arms. Then he sees them, and lowers them, and picks up the cigar.'); } }] },
        letter: { label: 'Tonight’s letter', nouns: 'letter, tonight, tonights letter, invitation, why are you here, who asked you, subscriber',
          rules: [{ if: 'ch>=3', say: '@fairfax: The *end* of your quartet, it says. I’ve thought of very little else, for nine days. I’ve never heard it, you know. I’ve only ever *read* it.' }, { say: '@fairfax: I’ve got it here. “The end of your quartet will be played, Sunday the 3rd. The stage box, as before.” There’s no name to it. I took it for a joke in rather poor taste. Then I ordered a cab for half past seven.', do: 'pset:fx_letter', then: function (ctx) { hands(ctx, 'there’s a letter on his knee. He’s smoothing it out flat, with the side of his hand, over and over, like somebody stroking a cat.'); } }] },
        watch: { label: 'The watch', nouns: 'watch, gold watch, pocket watch, watch chain, time, twenty to eleven', if: 'solved:tells',
          rules: [{ if: 'ch>=4', say: '@fairfax: It’s never kept time since. I have it mended every year.' }, { do: 'clue:c_watch', say: 'You ask him if he’d mind telling you the time.\nHe has the watch out, and open, before he’s thought. And then he sits there, and looks at it, and shuts it up, very gently, in his hand.\n@fairfax: You’ve a friend across the way. I ought to have remembered that one can see in. Yes, I looked at it that night. At twenty minutes to eleven. One likes a thing to be punctual.\nHe smiles at you. It goes on a little too long.' }] },
        stairs: { label: 'What she said on the stairs', nouns: 'stairs, on the stairs, interval, what she said, her name, last chord, chord', if: 'ch>=3|held:agreement', rules: [{ if: 'ch>=4', say: '@fairfax: I never knew that she’d *fallen*. I thought that she was angry with me. I thought that it was only that.' }, { say: '@fairfax: She’d a pencil in her hair. She was eating an apple. She said… No. I think that I’ll keep that one.' }] }
      },
      gives: { '*': [{ say: '@fairfax: You’re very kind. I’ve been given quite enough.' }] },
      shows: {
        agreement: [{ say: '@fairfax: Yes. That’s my hand.\nHe reads down to where the other writing begins, and stops.\n@fairfax: She *wrote it down*. Well. She would.' }], title_page: [{ say: '@fairfax: I remember that. Would you take it away, please? No: I beg your pardon. Would you let me look at it a little longer?' }],
        lightcard: [{ say: 'He looks at the back of it, and turns it over, and looks at the front, where the name’s been scratched out.\n@fairfax: How thorough of somebody.' }], confession: [{ say: '@fairfax: I’d rather not read it. I’ll tell you what’s in it, if you like. Five pounds.' }]
      },
      shrug: 'How charming. Ought I to recognize it?',
      unknown: [{ say: '@fairfax: I’m afraid that I don’t know. One would so like to be useful.' }],
      bye: [{ if: 'ch>=4', say: 'He bows, to nobody quite in particular.' }, { say: '@fairfax: Do come again. One at a time.' }]
    },

    // ---------------------------------------------------------------- THE CHARWOMAN
    char: {
      name: 'the charwoman', title: 'who does the floors', art: 'char', nouns: 'charwoman, cleaner, woman, old woman, cleaning woman, woman with the bucket, her, bucket, sacking apron, scrubwoman', aka: { if: 'solved:who', nouns: 'miss cade, ada, ada cade, cade, mrs reeve, second violin' }, article: '', bare: true,
      about: { age: '45 or so', role: 'does the floors', where: 'wherever it’s wet' },
      desc: [
        { if: 'ch>=4', say: 'Forty-five. You’d have said sixty: it’s the apron, and the kneeling. There’s gray in her hair, and a pencil stuck through it. She’s got both of her hands wrapped up in the cloth. She’s looking from one pair of shoes to the next, along the row; and then she looks up.' },
        { if: 'solved:word3', say: 'A woman in a sacking apron, with a pencil stuck through her hair. You’ve seen her four times tonight, and you couldn’t have told anybody what color her eyes are.' },
        { say: 'A woman in a sacking apron, with her sleeves rolled up. You’ve seen her, and you’ve looked at the floor. People do. That’s what she’s *for*.' }
      ],
      loc: [{ if: 'ada', room: null }, { if: 'ch>=4', room: 'stage' }, { if: 'ch=3', room: 'band_room' }, { if: 'ch=2', room: 'trap_room' }, { if: 'ch=1', room: 'foyer' }, { room: 'stage' }],
      talk: { if: 'never', no: [
        { if: 'ch>=4 isB', say: 'You say it. She’s watching your mouth. She shakes her head a little, not unkindly, the way that you would at a child with its boots on the wrong feet.\nShe looks at what you’ve got in your hand. (*Give the violin to her*.)' },
        { if: 'ch>=4', say: 'You say it. She’s watching your mouth. Then she looks past you, at the second chair, and at {B}, and at what {B}’s got hold of.' },
        { if: 'solved:word3', say: 'You say, quite quietly, behind her, “Miss Cade.”\nShe goes on with what she’s doing.' },
        { if: 'me.char2', say: 'She’s got her back to you. You say it again. It’s like talking to rain.' },
        { do: 'pset:char2', say: 'You say good evening. She doesn’t look up.\nYou say it again, rather louder, in the voice that one uses. She wrings out the cloth, moves the bucket eighteen inches to the left, and begins on the next one.' }
      ] },
      greet: [{ say: 'She doesn’t look up.' }],
      verbs: {
        hold: [{ if: 'ch>=4', say: 'You put your hand on her arm. She pats it, and leaves it wet.' }, { do: 'pset:char_touched', say: 'You touch her on the shoulder.\nShe goes straight up in the air. Then she sees you, and laughs, without making any noise at all, with her hand on her chest; and points at the wet, and at your shoes; and goes back to it.' }],
        feel: [{ do: 'pset:char_touched', say: 'You touch her on the shoulder.\nShe goes straight up in the air. Then she sees you, and laughs, without making any noise at all, and points at the wet, and at your shoes.' }],
        wave: [{ say: 'She waves back, with the cloth.' }], point: [{ say: 'She looks where you’re pointing; and then she looks at your shoes.' }], clap: [{ do: 'run:clap' }], call: [{ say: 'You call out. It goes all the way around the theater. Upstairs somebody says, “What?”\nShe moves the bucket.' }],
        thank: [{ say: 'You thank her. You don’t suppose that anybody does. She doesn’t seem to have heard.' }], follow: [{ say: 'You’d follow her; but she isn’t going anywhere. She’s doing the one place, over and over.' }], watch: [{ say: 'You watch her hands. She’s got a way of wringing out the cloth: three fingers, and then the fourth. You do the same thing with a bow.' }]
      },
      gives: { gloves: [{ if: 'ch>=4', do: 'remove:gloves', say: 'She takes them. She looks for a long time at the darns, as if they’d been done by somebody she used to know. Then she dries her hands, and puts them on, one finger at a time.\nShe takes them off again. You can’t play in gloves.' }, { say: 'She looks at them. She looks at you. Something goes across her face, very quickly, like somebody crossing a lit doorway; and she shakes her head, and points at the floor.' }], sixpence: [{ say: 'She looks at it, and smiles, and folds your fingers up over it again.' }], '*': [{ if: 'ch>=4', say: 'She shakes her head. That isn’t what she wants.' }, { say: 'She shakes her head, and shows you her wet hands.' }] },
      shows: { gloves: [{ if: 'ch>=4', say: 'She nods. She holds out her hand for them.' }, { say: 'Something goes across her face, very quickly, like somebody crossing a lit doorway. Then it’s only a charwoman, with a cloth.' }],
        '*': [{ if: 'ch>=4', say: 'She doesn’t look at it. She’s looking at the violin.' }, { say: 'She dries one finger on her apron, so as to point at it, and then she points at the floor. It’s the floor that she’s here for.' }] },
      unknown: [{ say: 'She doesn’t answer.' }], bye: [{ say: 'She doesn’t look up.' }]
    },

    // ---------------------------------------------------------------- THE SECOND VIOLIN
    ada: {
      name: 'Ada Cade', title: 'who wrote it', art: 'ada', nouns: 'ada, ada cade, miss cade, mrs reeve, second violin, charwoman, her, woman, cade, subscriber, composer', suspect: false,
      about: { age: '45', role: 'second violin, engraver of music, and charwoman', where: 'the second chair' },
      desc: 'She’s got the violin under her chin, and her teeth just touching the edge of it; that’s how she hears. The pencil’s still in her hair. She sits very straight. She looks like somebody who’s come back into a room for something, and has remembered what it was.',
      loc: [{ if: 'ada', room: 'stage' }, { room: null }],
      greet: [
        { if: '!solved:four', say: 'She holds up the slate again, and taps it with the chalk.\n@ada: HOW MANY. I shout, I’m told. I don’t know that I do. You’ll have to say it to my *face*.' },
        { if: '!confessed', say: '@ada: Well? There they are. I’ve swept around most of them for three months.' },
        { say: '@ada: Don’t mumble. And take your hand away from your mouth: that’s right. Now I’ve got you.' }
      ],
      topics: {
        many: { label: 'How many', nouns: 'how many, slate, question, four, count', rules: [{ if: 'solved:four', say: '@ada: FOUR. I’d got as far as two. I thought that it was Edmund, and him. I’ve been angry at two people, and it ought to have been shared out.' }, { if: 'isC', do: 'puzzle:four', say: 'She gives you the slate. You rub it out with your cuff.' }, { say: '@ada: I’ll have it from the viola. They’ve been in the middle of it.\nShe’s holding the slate out to {C}.' }] },
        fall: { label: 'When she fell', nouns: 'fall, fell, trap, eleven feet, that night, marigolds, flowers, what happened', say: '@ada: I’d counted eight bars, and I was turning over; and then it was dark, and I thought, oh, he’s *done* something. And then there wasn’t a floor.\n@ada: I remember the smell. I thought, I’m in the country. I’d landed in a cartload of marigolds. The doctor said that I’d have broken my neck on anything else. I never knew who put them there! I thought that it was a prop!' },
        ears: { label: 'Her hearing', nouns: 'ears, hearing, deaf, hear, sound, listen, can you hear', say: '@ada: It went in the night. By the Tuesday there was nothing but a sort of a sea. I’d been going to write something for the bells of St. Pancras.\n@ada: You needn’t look like that. I’ve got it all in here. I’ve never heard a wrong note since. And I can hear *you*, if you’ll stand on the same floor.' },
        edmund: { label: 'Edmund', nouns: 'edmund, reeve, husband, cellist, edmund reeve, married, mr reeve', say: '@ada: He came down that hole with a match, and he’d burned his fingers; and he said something, and I said “What?” That was the first thing that I ever said to him. I said it for twenty years.\n@ada: He told me in April. He’d got it written down, in case I didn’t follow. I read it twice. I was so angry that I couldn’t hold his hand; and then I thought, you silly woman, you’ve got about a week.\nShe plucks a string, and feels it stop.\n@ada: So I held it.' },
        notes: { label: 'The wrong notes', nouns: 'wrong notes, misprints, head, cage, deaf, notes, engraver, engraved, wrong note', say: '@ada: I engraved it! I’d got to earn something. Hallett’s sent it out to be done, and it came to *me*: “Quartet, by Julian Fairfax.” I had it on the kitchen table for two weeks. I thought, well, if he’s going to have it, then it’ll have my complaints in it.\n@ada: Three to each of you. Nobody noticed! They all thought that it was only their own. I had such letters, from cellists.' },
        whyus: { label: 'Why she chose the four of you', nouns: 'why us, why me, why four, chose, choose, how did you find us, letter, letters, hired', say: '@ada: I can’t hear anybody. So I went and *watched*. I went to everything, for a year, in the cheap seats. They all look at their music; or they look at the ladies. I watched you four, one after another, in tea shops, and on piers. You looked as though you were listening.' },
        doctor: { label: 'The engraving', nouns: 'kitchen, peckham, years, life, where have you been, twenty one years', hidden: true, say: '@ada: Peckham. There’s a pear tree. We had a girl; she’s in Canada. She’s got a voice, they tell me. I’ve put my hand on it.' },
        fairfax: { label: 'Sir Julian', nouns: 'fairfax, julian, sir julian, him', rules: [{ if: 'confessed', say: '@ada: He’s got old. I hadn’t thought of that. I’d been so careful to keep him *young*, to be cross with.' }, { say: '@ada: He’s in the box, isn’t he? I can smell it. He always smoked the same ones. He’d good taste. That was the trouble with him: he knew that it was good.' }] },
        chord: { label: 'The last chord', nouns: 'last chord, chord, last note, last notes, last bar, name, ending, my name, end', rules: [{ if: 'solved:last_a solved:last_b solved:last_c solved:last_d', say: '@ada: Don’t tell me. I want to see it.' }, { say: '@ada: They burned it. It doesn’t matter. There are four notes in it, and you’ve been reading me from the top all night. You know how I sign things.' }] },
        arthur: { label: 'Mr. Dovey', nouns: 'dovey, arthur, mr dovey, hat, hook, marigold letter', if: 'gathered', say: '@ada: Forty *dozen*. Arthur. You might have said good morning.\nShe’s put her hand on his sleeve. He doesn’t know what to do with the rest of himself.' }
      },
      gives: { gloves: [{ do: 'remove:gloves', say: 'She looks for a long time at the darns. She puts them on, one finger at a time; and takes them off again.\n@ada: You can’t play in gloves.' }], hairpin: [{ do: 'remove:hairpin', say: '@ada: *There* you are.\nShe puts it in her hair, with the pencil.' }], ticket: [{ do: 'remove:ticket', say: '@ada: Oh, now. That’s four pence, they owe me.' }], bloom: [{ do: 'remove:bloom', say: 'She reads it to the end, where it leaves off. She reads the sum. She looks up, and along the row; and he’s looking at his hat.\n@ada: You’ve carried the two *wrong*, Arthur.' }], confession: [{ say: '@ada: I’ve read it. You hang on to it. It wants to be with the cello.' }], sixpence: [{ say: '@ada: That’s for the last tram. Put it back in the glove.' }], '*': [{ say: '@ada: No, you keep that.' }] },
      shows: {},
      shrug: 'NO. I’d have remembered. I’ve had very little else to do.',
      unknown: [{ say: '@ada: SAY THAT AGAIN. To my face, there’s a good soul.' }],
      bye: [{ say: 'She nods. She goes on feeling for the A, with her teeth.' }]
    }
  };
  // ================================================================ PICTURES, FROM THE SAME FACTS AS THE PUZZLES
  function dice(s) { return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function r1(n) { return Math.round(n * 10) / 10; }
  function line(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (more || '') + '/>'; }
  function word(x, y, size, c, s, more) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + c + '" font-family="Georgia, \'Times New Roman\', serif"' + (more || ' text-anchor="middle"') + '>' + s + '</text>'; }
  function rect(x, y, w, h, c, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"' + (more || '') + '/>'; }
  function blob(x, y, rx, ry, rnd, c, more) {   // an uneven patch: damp, soot, tea
    var n = 7, p = [], i; for (i = 0; i < n; i++) { var a = i / n * Math.PI * 2, k = 0.72 + rnd() * 0.5; p.push([r1(x + Math.cos(a) * rx * k), r1(y + Math.sin(a) * ry * k)]); }
    return '<path d="M' + p.map(function (q) { return q.join(' '); }).join('L') + 'Z" fill="' + c + '"' + (more || '') + '/>';
  }
  var PAPER = '#efe6d0', INK = '#2b231a', LEAD = '#7d786f', LEFT = ' text-anchor="start"', BOLD = ' font-weight="700"', ENDS = ' text-anchor="end"';
  function paper(w, h, seed, c) { var s = rect(0, 0, w, h, c || PAPER), rnd = dice(seed), i; for (i = 0; i < 9; i++) s += blob(rnd() * w, rnd() * h, 18 + rnd() * 44, 9 + rnd() * 20, rnd, '#e2d5b6', ' opacity=".5"'); return s; }

  // ---- music: five lines, a clef, and what stands on them. A note is a step: 0 is on the bottom line, 1 in the gap above it, 8 on the top line.
  var CLEF = { a: 't', b: 't', c: 'a', d: 'b' }, LET = { t: 'EFGABCDEFGABC', a: 'FGABCDEFGABCD', b: 'GABCDEFGABCDE' };
  var SIGN = {
    t: '<path d="M1.2 31.5C-2.4 31-3.4 26.6 0 24.6c4.6-2.7 9.8.9 9.6 6.2-.2 5.4-5.8 8.6-11 6.8C-7.4 35.6-8.6 27.6-4.6 21.6-.8 16 6.6 11.4 7 2.6 7.2-2.8 5.4-7.4 3.4-7.6.4-7.9-1.8-.8-1.4 5.6c.6 9.4 4.6 26 5 37 .2 5.2-2.6 7.8-5.8 7-3.2-.8-3.4-4.8-.8-5.6" fill="none" stroke="INK" stroke-width="2.1" stroke-linecap="round"/><circle cx="-2.2" cy="46" r="2.3" fill="INK"/>',
    a: '<path d="M-9 0h4v40h-4z" fill="INK"/><path d="M-1.8 0v40" stroke="INK" stroke-width="1.5"/><path d="M-1.6 20C1.6 18.6 2.6 16 2.8 13.2 4.4 17 6.6 17.6 8.2 17.4 12 17 13.4 13.4 13.2 9 13 4 10.4.6 6.2.6 3.4.6 1.2 2 1.4 4.4M-1.6 20C1.6 21.4 2.6 24 2.8 26.8 4.4 23 6.6 22.4 8.2 22.6 12 23 13.4 26.6 13.2 31 13 36 10.4 39.4 6.2 39.4 3.4 39.4 1.2 38 1.4 35.6" fill="none" stroke="INK" stroke-width="2.3" stroke-linecap="round"/>',
    b: '<circle cx="-5.4" cy="10.6" r="3.1" fill="INK"/><path d="M-7.6 9.4C-7.4 3.6-2.6.4 2.2.6 8.2.9 11 5.6 10.4 12.4 9.6 21.4 2.4 28.6-8.4 34" fill="none" stroke="INK" stroke-width="2.6" stroke-linecap="round"/><circle cx="16" cy="5" r="1.9" fill="INK"/><circle cx="16" cy="15" r="1.9" fill="INK"/>'
  };
  function clefAt(k, x, y, gap, c) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + r1(gap / 10 * 100) / 100 + ')">' + SIGN[k].replace(/INK/g, c || INK) + '</g>'; }
  function fives(x, y, w, gap, c, sw) { var d = '', i; for (i = 0; i < 5; i++) d += 'M' + x + ' ' + r1(y + i * gap) + 'h' + r1(w); return line(d, c || '#5d5344', sw || 0.9); }
  function noteY(y, gap, step) { return r1(y + 4 * gap - step * gap / 2); }
  function note(x, y, gap, step, c) {   // y: the top line
    var Y = noteY(y, gap, step), up = step < 4, sx = r1(x + (up ? 0.56 : -0.56) * gap), k = c || INK;
    return '<ellipse cx="' + r1(x) + '" cy="' + Y + '" rx="' + r1(gap * 0.62) + '" ry="' + r1(gap * 0.45) + '" transform="rotate(-20 ' + r1(x) + ' ' + Y + ')" fill="' + k + '"/>' + line('M' + sx + ' ' + r1(Y + (up ? -1 : 1)) + 'V' + r1(Y + (up ? -3 : 3) * gap), k, r1(gap * 0.13));
  }
  // The names of the lines, in pencil, at the side: somebody has always put them there.
  function lineNames(k, x, y, gap, c) { var s = '', i; for (i = 0; i < 5; i++) s += word(x, r1(y + (4 - i) * gap + gap * 0.34), r1(gap * 0.92), c || LEAD, LET[k].charAt(i * 2)); return s; }
  // The three movements: sixteen notes on two staves, and every one of them can be tapped.
  var M_X = 66, M_D = 36, M_Y = [52, 158], M_G = 12;
  function mvSvg(x, m, notes) {
    var k = CLEF[x], s = paper(340, 232, 91 + m), r, i;
    s += word(20, 24, 13, INK, ['', 'I. ALLEGRO', 'II. ANDANTE', 'III. PRESTO'][m], BOLD) + word(326, 24, 11, '#5d5344', ['', 'each bar like the last one, a step on', 'there, and back again', 'and the same, upside down'][m], ENDS + ' font-style="italic"');
    for (r = 0; r < 2; r++) {
      s += lineNames(k, 10, M_Y[r], M_G) + fives(20, M_Y[r], 312, M_G) + clefAt(k, 36, M_Y[r], M_G);
      for (i = 0; i < 8; i++) s += note(M_X + i * M_D, M_Y[r], M_G, notes[r * 8 + i]);
      s += line('M' + (M_X + 3.5 * M_D) + ' ' + M_Y[r] + 'v48M332 ' + M_Y[r] + 'v48', INK, 1.3);
      if (m === 1) s += word(54, M_Y[r] - 9, 10, '#5d5344', r * 2 + 1, LEFT + ' font-style="italic"') + word(200, M_Y[r] - 9, 10, '#5d5344', r * 2 + 2, LEFT + ' font-style="italic"');
    }
    if (m === 2) s += line('M330 118q7 8 0 16M326 128l4 6 6-4', LEAD, 1.3);
    if (m === 3) { var d = ''; for (i = 0; i < 12; i++) d += 'M' + (24 + i * 26) + ' 129q5-4 10 0t10 0'; s += line(d, '#8fa3a5', 1.3); }
    return s;
  }
  function mvSpots(notes) { return notes.map(function (n, i) { return { id: String(i), x: M_X + (i % 8) * M_D, y: noteY(M_Y[i < 8 ? 0 : 1], M_G, n), r: 15, label: 'Note ' + (i % 8 + 1) + (i < 8 ? ', upper line' : ', lower line') }; }); }
  // A strip of the last page: one bar, cut out with a knife.
  function stripSvg(x, notes, seed) {
    var rnd = dice(seed), e = [], i, k = CLEF[x], s;
    for (i = 0; i < 6; i++) e.push(r1(rnd() * 2.4));
    s = '<path d="M' + (3 + e[0]) + ' ' + (2 + e[1]) + 'L' + (197 - e[2]) + ' ' + (2 + e[3]) + 'L' + (198 - e[4]) + ' 58L' + (2 + e[5]) + ' 58Z" fill="' + PAPER + '" stroke="#b9a67e" stroke-width="1"/>' + fives(4, 16, 192, 7, '#6b604f', 0.8);
    notes.forEach(function (n, j) { s += note(28 + j * 48, 16, 7, n, '#4a2f1c'); });
    return s;
  }
  // The end of bar 116: and the dark after it.
  function lastBarSvg(x, step) {
    var k = CLEF[x], s = paper(340, 96, 116), i;
    s += lineNames(k, 10, 28, 10) + fives(20, 28, 196, 10) + clefAt(k, 36, 28, 10);
    for (i = 0; i < 3; i++) s += note(78 + i * 38, 28, 10, [4, 6, 3][i]);
    return s + note(192, 28, 10, step) + line('M213 28v40', INK, 1.4) + word(78, 88, 11, '#5d5344', 'Bar 116', LEFT + ' font-style="italic"') + rect(218, 0, 122, 96, '#16120e') + word(279, 52, 12, '#6a5c48', 'dark', ' text-anchor="middle" font-style="italic"');
  }
  // What's left at the end of the seventh strip, held close to the candle.
  function cutSvg(x, step) {
    var k = CLEF[x], s = paper(340, 150, 124);
    return s + lineNames(k, 12, 44, 15) + fives(24, 44, 180, 15, '#6b604f', 1.1) + clefAt(k, 46, 44, 15) + note(118, 44, 15, [6, 2, 7, 3]['abcd'.indexOf(x)], '#4a2f1c') + note(176, 44, 15, step, '#4a2f1c') +
      line('M203 44v60', '#4a2f1c', 1.8) + word(118, 134, 12, '#5d5344', 'Bar 123', LEFT + ' font-style="italic"') + '<path d="M210 0H340V150H206z" fill="#1d1712"/>' + line('M210 0L206 150', '#c9b68c', 1.6) + line('M222 44h104M222 59h104M222 74h104M222 89h104M221 104h105', '#4a3d2e', 1) + word(272, 134, 12, '#8b7a5e', 'Bar 124', ' text-anchor="middle" font-style="italic"');
  }

  // ---- A: one page of the ledger
  function ledgerSvg() {
    var s = paper(340, 300, 1891), i, y, R = '#a8402f', rows = [
      ['In the drawer, from Saturday', '38', '14', '9'], ['<tspan fill="' + R + '">Out:</tspan> cab for Mr. Pask (the stairs)', '', '2', '6', 1], ['<tspan fill="' + R + '">Out:</tspan> <tspan font-style="italic">The Era</tspan>, “Bass for quartet, sober”', '', '3', '0', 1],
      ['In: Mr. Dovey, for 40 doz. marigolds', '2', '0', '0'], ['<tspan fill="' + R + '">Out:</tspan> the same, to the man with the barrow', '2', '0', '0', 1], ['In: Mr. J.F., in an envelope, for Mr. F.O.', null], ['<tspan x="26">to call for</tspan>', null]];
    for (i = 0; i < 12; i++) s += line('M8 ' + (62 + i * 20) + 'h324', '#c8d3cf', 0.8);
    s += line('M252 34v250M288 34v250M312 34v250', '#cf9a90', 0.9) + word(12, 24, 14, INK, 'Sunday, November 1, 1891', BOLD) + word(328, 24, 11, '#5d5344', 'No sale. (The law.)', ENDS + ' font-style="italic"');
    s += word(282, 48, 11, '#5d5344', '£', ENDS) + word(307, 48, 11, '#5d5344', 's.', ENDS) + word(329, 48, 11, '#5d5344', 'd.', ENDS);
    rows.forEach(function (r, k) {
      y = 78 + k * 20; s += word(12, y, 11.5, INK, r[0], LEFT);
      if (r[1] != null) { var c = r[4] ? R : INK; s += word(282, y, 12, c, r[1], ENDS) + word(307, y, 12, c, r[2], ENDS) + word(329, y, 12, c, r[3], ENDS); }
    });
    s += blob(291, 182, 34, 12, dice(20), '#1d2733') + '<circle cx="262" cy="196" r="2.4" fill="#1d2733"/><circle cx="322" cy="168" r="1.8" fill="#1d2733"/>';
    s += line('M254 208h78M254 211h78', INK, 0.9) + word(12, 232, 12, INK, 'In the drawer, counted, 9.40', BOLD) + word(282, 232, 12, INK, '58', ENDS + BOLD) + word(307, 232, 12, INK, '9', ENDS + BOLD) + word(329, 232, 12, INK, '3', ENDS + BOLD);
    return s + word(12, 258, 11.5, INK, 'Mr. F.O. called, 9.50. He didn’t count it.', LEFT) + word(240, 258, 9, LEAD, '?', LEFT + ' font-style="italic"');
  }

  // ---- B: the band, in Pump Court; and the rail
  function bandSvg() {
    var D = '#4b3826', M = '#7b6143', L = '#ecdcb6', s = rect(0, 0, 340, 212, '#d9c59c') + rect(10, 10, 320, 172, '#c3ab7f'), x, y, rnd = dice(91);
    for (y = 10; y < 150; y += 12) s += line('M10 ' + y + 'h320', '#b39a6d', 0.8);
    for (y = 0; y < 12; y++) for (x = 0; x < 9; x++) s += line('M' + (22 + x * 36 + (y % 2) * 18) + ' ' + (10 + y * 12) + 'v12', '#b39a6d', 0.7);
    s += rect(10, 150, 320, 32, '#a98e62') + rect(14, 46, 34, 106, '#6c5437', ' stroke="' + D + '" stroke-width="1.5"') + word(31, 40, 7.5, D, 'STAGE DOOR', ' text-anchor="middle" font-weight="700"') + '<circle cx="43" cy="104" r="1.8" fill="' + L + '"/>';
    function fig(n, cx, o) {
      var g = 172, top = g - o.h, c = o.c || D, sh = top + 27, t = '';
      if (o.lady) t += '<path d="M' + (cx - 8) + ' ' + (sh + 32) + 'Q' + (cx - 19) + ' ' + (g - 20) + ' ' + (cx - 21) + ' ' + g + 'h42Q' + (cx + 19) + ' ' + (g - 20) + ' ' + (cx + 8) + ' ' + (sh + 32) + 'z" fill="' + c + '"/><path d="M' + (cx - 12) + ' ' + sh + 'q12-7 24 0l-3 34h-18z" fill="' + (o.b || L) + '" stroke="' + D + '" stroke-width="1"/><path d="M' + (cx - 11) + ' ' + sh + 'q-10 4-8 17l8 8M' + (cx + 11) + ' ' + sh + 'q10 4 8 17l-8 8" fill="' + (o.b || L) + '" stroke="' + D + '" stroke-width="1"/>';
      else t += '<path d="M' + (cx - 8) + ' ' + (sh + 42) + 'L' + (cx - 9) + ' ' + g + 'h8l1-44 1 44h8L' + (cx + 8) + ' ' + (sh + 42) + 'z" fill="' + D + '"/><path d="M' + (cx - (o.thin ? 10 : 14)) + ' ' + (sh + 2) + 'q' + (o.thin ? 10 : 14) + '-9 ' + (o.thin ? 20 : 28) + ' 0l' + (o.thin ? -1 : 1) + ' 46H' + (cx - (o.thin ? 9 : 14)) + 'z" fill="' + c + '" stroke="' + D + '" stroke-width="1"/><path d="M' + (cx - 3) + ' ' + (sh - 3) + 'l3 12 3-12z" fill="' + L + '"/>';
      t += line(o.lady ? 'M' + (cx - 11) + ' ' + (sh + 24) + 'l22-4M' + (cx + 11) + ' ' + (sh + 25) + 'l-22-4' : 'M' + (cx - 11) + ' ' + (sh + 20) + 'l22-4M' + (cx + 11) + ' ' + (sh + 21) + 'l-22-4', o.lady ? D : L, 2.2, ' opacity=".8"');
      t += rect(cx - 3, top + 16, 6, 9, L) + '<ellipse cx="' + cx + '" cy="' + (top + 10) + '" rx="7.6" ry="9" fill="' + L + '" stroke="' + D + '" stroke-width="1"/>';
      var lk = o.look || 0; t += '<circle cx="' + (cx - 2.6 + lk * 2.4) + '" cy="' + (top + 9) + '" r=".9" fill="' + D + '"/><circle cx="' + (cx + 2.6 + lk * 2.4) + '" cy="' + (top + 9) + '" r=".9" fill="' + D + '"/>';
      if (o.tash) t += line('M' + (cx - 4) + ' ' + (top + 14) + 'q4-3 8 0', D, 2);
      if (o.bowler) t += '<path d="M' + (cx - 12) + ' ' + (top + 3) + 'h24M' + (cx - 8) + ' ' + (top + 3) + 'q0-11 8-11t8 11z" fill="' + D + '" stroke="' + D + '" stroke-width="2" stroke-linecap="round"/>';
      else if (o.lady) t += '<path d="M' + (cx - 8) + ' ' + (top + 7) + 'q-1-11 8-11t8 11q-8-7-16 0z" fill="' + M + '" stroke="' + D + '" stroke-width="1"/><circle cx="' + cx + '" cy="' + (top - 5) + '" r="' + (o.bun || 4) + '" fill="' + M + '" stroke="' + D + '" stroke-width="1"/>';
      else t += '<path d="M' + (cx - 8) + ' ' + (top + 7) + 'q-1-10 8-10t8 10q-4-5-16 0z" fill="' + (o.hair || D) + '"/>';
      if (o.roll) t += '<g transform="translate(' + (cx + 13) + ' ' + (sh + 20) + ') rotate(24)">' + rect(-4, -18, 8, 36, '#f6ecd0', ' stroke="' + D + '" stroke-width="1"') + line('M-4 -12h8M-4 -9.5h8M-4 -7h8M-4 2h8M-4 4.5h8M-4 7h8', M, 0.7) + '</g>' + line('M' + (cx - 11) + ' ' + (sh + 23) + 'l2 5M' + (cx - 8) + ' ' + (sh + 23) + 'l1.5 5', '#1d2733', 2.6);
      return t + '<circle cx="' + cx + '" cy="196" r="9" fill="' + L + '" stroke="' + D + '" stroke-width="1"/>' + word(cx, 200, 11.5, D, n, ' text-anchor="middle" font-weight="700"');
    }
    s += fig(1, 72, { h: 122, c: '#5d4a33', bowler: 1, tash: 1, look: -1 }) + fig(2, 119, { h: 108, lady: 1, c: '#6a5234', bun: 6, look: 1 }) + fig(3, 166, { h: 128, c: '#463521', thin: 1, look: 0 }) + fig(4, 213, { h: 102, lady: 1, c: '#57442c', roll: 1, look: -1 }) + fig(5, 260, { h: 118, c: '#7a6446', thin: 1, look: -1, hair: M }) + fig(6, 307, { h: 114, lady: 1, c: '#3e3020', b: '#9b8258', look: 1 });
    for (x = 0; x < 30; x++) s += '<circle cx="' + r1(rnd() * 340) + '" cy="' + r1(rnd() * 182) + '" r="' + r1(0.5 + rnd()) + '" fill="#efe0bd" opacity=".6"/>';
    return s;
  }
  var RAIL = [3, 6, 3, 5, 3, 6, 7];
  function railSvg() {
    var s = rect(0, 0, 340, 156, '#6d4526') + rect(0, 0, 340, 18, '#c49a45') + rect(0, 15, 340, 4, '#8a6a2b'), rnd = dice(17), i, y;
    for (i = 0; i < 16; i++) s += line('M' + r1(rnd() * 260) + ' ' + r1(26 + rnd() * 124) + 'q' + r1(20 + rnd() * 30) + ' ' + r1(rnd() * 6 - 3) + ' ' + r1(50 + rnd() * 60) + ' 0', '#5a3719', 1, ' opacity=".6"');
    for (i = 0; i < 5; i++) { y = 44 + i * 18; s += rect(0, y - 3.5, 340, 7, '#9a6a3c') + line('M0 ' + (y - 2.5) + 'h340', '#c89058', 1.4) + line('M0 ' + (y + 4) + 'h340', '#3f2610', 1.6); }
    function cut(d, w) { return '<g transform="translate(0.8 1.2)">' + line(d, '#2e1a0a', w + 1.6) + '</g>' + line(d, '#f2d6a4', w); }
    RAIL.forEach(function (st, k) { var X = 88 + k * 32, Y = 116 - st * 9; s += cut('M' + (X - 6) + ' ' + (Y + 5.5) + 'L' + (X + 6) + ' ' + (Y - 5.5), 3.6); });
    s += '<g transform="translate(42 44) scale(1.8)">' + SIGN.t.replace(/<circle[^>]*>/, '').replace(/INK/g, '#2e1a0a') + '</g><g transform="translate(41.4 43) scale(1.8)">' + SIGN.t.replace(/<circle[^>]*>/, '').replace(/INK/g, '#f2d6a4').replace('2.1', '1.1') + '</g>';
    return s + word(330, 150, 13, '#2e1a0a', 'JAN. 1891', ENDS + ' letter-spacing="2"') + word(329, 149, 13, '#f2d6a4', 'JAN. 1891', ENDS + ' letter-spacing="2"');
  }

  // ---- D: the book on the chain, and the wall
  var BOOK = [['Mr. Cole. Flies', '5.30', '11.40'], ['Mr. Crisp', '6.00', '10.10'], ['Mr. Ormerod. 1st violin', '6.30', '10.50'], ['Mr. Pask. Flute. (Stairs.)', '6.40', '6.41'], ['Miss Cade. 2nd violin', '6.45', null], ['Mr. Dovey, and a barrow', '6.50', '6.55'], ['Aldwinkle’s man, with stout', '7.00', '7.05'], ['Mr. Reeve. Bass. Sober', '7.20', '10.55'], ['Mr. Dovey, and a viola', '8.10', '2.15'], ['Mr. Hallett. For the box', '8.40', '11.00'], ['Mr. J. Fairfax. The other box', '8.45', '10.50']];
  function bookSvg() {
    var s = paper(340, 308, 70), i;
    for (i = 0; i < 12; i++) s += line('M8 ' + (54 + i * 22) + 'h324', '#c9bd9d', 0.9);
    s += line('M222 34v270M278 34v270', '#cf9a90', 1) + word(12, 25, 14, INK, 'Sunday, Nov. 1, 1891', BOLD) + word(250, 47, 11, INK, 'IN', ' text-anchor="middle" font-weight="700"') + word(305, 47, 11, INK, 'OUT', ' text-anchor="middle" font-weight="700"');
    BOOK.forEach(function (b, k) { var y = 70 + k * 22; s += word(12, y, 12.5, INK, b[0], LEFT) + word(250, y, 12.5, INK, b[1]) + (b[2] ? word(305, y, 12.5, INK, b[2]) : ''); });
    return s + '<path d="M342 143q-34-3-52 3-14 5-12 12.5t18 8q24 0 46-4z" fill="#c99a78" stroke="#8a5f42" stroke-width="1.5"/><path d="M282 153q4-6 14-5 5 6 0 12-12 1-14-7z" fill="#ecc9b0" stroke="#8a5f42" stroke-width="1"/>' + line('M312 146q4 7 1 16M322 145q4 8 2 16', '#8a5f42', 1, ' opacity=".6"');
  }
  var WALL = [
    ['Jan. 3', 'Lights failed, stage & house.', 'Band played straight on.', 'UP'], ['Mar. 17', 'Band stopped. (A wasp.)', 'Lights all right.', 'UP'], ['June 9', 'Smoke! Lights all right, band all right.', 'Mr. Crisp’s cigar.', 'UP'],
    ['Aug. 22', 'Lights failed, and band stopped; and was', 'off again before I’d got to the brake.', 'UP'], ['Sept. 5', 'Lights failed, and band stopped.', 'Mouse in the meter.', 'DOWN'], ['Nov. 1', 'Lights failed, and band stopped.', '10.43. She was 11 seconds.', 'DOWN']];
  function wallSvg() {
    var s = rect(0, 0, 340, 300, '#3a3330'), rnd = dice(64), x, y, c = '#9cc0e0';
    for (y = 0; y < 300; y += 20) for (x = -1; x < 7; x++) s += rect(x * 56 + (y / 20 % 2) * 28 + 1, y + 1, 54, 18, ['#453c38', '#403734', '#4a403b'][Math.floor(rnd() * 3)]);
    WALL.forEach(function (w, k) { y = 30 + k * 46; s += word(12, y, 13, c, w[0], BOLD) + word(72, y, 12, '#d3e2ef', w[1], LEFT) + word(72, y + 16, 12, '#d3e2ef', w[2], LEFT) + word(328, y + 16, 13, w[3] === 'DOWN' ? '#f0c987' : c, w[3], ENDS + BOLD); });
    return s + line('M8 290q160-6 324 0', c, 1.6, ' opacity=".5"');
  }

  // ---- C: the underside of the stage, and a tracing of the top of it
  var CROSS = [[46, 48], [294, 62], [278, 216], [66, 202]], CHAIRS = [[284, 142], [206, 102], [132, 102], [62, 138]];
  function x4(c, w) { return line(CROSS.map(function (p) { return 'M' + (p[0] - 8) + ' ' + (p[1] - 8) + 'l16 16M' + (p[0] + 8) + ' ' + (p[1] - 8) + 'l-16 16'; }).join(''), c, w); }
  function underSvg(hot) {
    var s = rect(0, 0, 340, 260, '#4a3826'), i, rnd = dice(44);
    for (i = 0; i < 13; i++) s += rect(0, i * 20, 340, 19, ['#5a4530', '#54402c', '#604a34'][i % 3]) + line('M' + r1(rnd() * 200) + ' ' + (i * 20 + 9) + 'q40 ' + r1(rnd() * 6 - 3) + ' ' + r1(60 + rnd() * 80) + ' 0', '#3f2e1e', 1, ' opacity=".7"');
    s += rect(8, 0, 20, 260, '#372819') + rect(312, 0, 20, 260, '#372819');
    s += rect(164, 60, 84, 84, hot ? '#a8813f' : '#6f5639', ' stroke="#20160c" stroke-width="3"') + line('M164 81h84M164 102h84M164 123h84', '#20160c', 1, ' opacity=".5"') + rect(146, 74, 38, 9, '#8b9093', ' rx="3" stroke="#20160c" stroke-width="1.5"') + rect(146, 120, 38, 9, '#8b9093', ' rx="3" stroke="#20160c" stroke-width="1.5"') + line('M166 74v9M166 120v9', '#20160c', 2);
    return s + x4('#8fb4d6', 3.4);
  }
  function planSvg() {
    var s = x4('#2f5f8f', 3), i, k;
    CHAIRS.forEach(function (p, n) { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="17" fill="#f3ecd8" fill-opacity=".55" stroke="#2f5f8f" stroke-width="2.6"/>'; var d = ''; for (i = 0, k = n + 1; i < k; i++) d += 'M' + r1(p[0] - (k - 1) * 2.6 + i * 5.2) + ' ' + (p[1] - 8) + 'v16'; s += line(d, '#2f5f8f', 2.4); });
    return s;
  }

  // ---- the third hour: what an instrument looks like from inside, by the light of one candle
  function fHole(x, y, k, c, o) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ') rotate(14)"><path d="M6-34q7-2 7 5-3-3-5-1Q0-24 2-4q2 16 0 24-3 12-12 11-7-2-5-8 1 4 5 3 6-2 4-18-3-20 0-32 3-9 12-10z" fill="' + c + '" opacity="' + o + '"/></g>'; }
  function insideSvg(x, lit) {
    var W = { a: ['#6a3d1c', '#3d210e'], b: ['#7a5a33', '#46321a'], c: ['#7c3f24', '#431f10'], d: ['#6b4b2b', '#3a2815'] }[x], bg = lit ? W[0] : W[1], dk = lit ? '#2c170a' : '#1c0f07', s = rect(0, 0, 340, 220, bg), rnd = dice(3 + 'abcd'.indexOf(x)), i, p = lit ? '#f0e3c2' : '#8b7a58', t = lit ? '#4b2f7a' : '#3b2f44', pen = lit ? '#4b4a4c' : '#665a45';
    for (i = 0; i < 22; i++) s += line('M0 ' + r1(i * 10.4) + 'q85 ' + r1(rnd() * 14 - 7) + ' 170 0t170 0', dk, 1, ' opacity=".28"');
    s += '<path d="M0 0h340v26Q170 50 0 26z" fill="' + dk + '" opacity=".75"/><path d="M0 220h340v-22Q170 176 0 198z" fill="' + dk + '" opacity=".6"/>' + line('M0 26Q170 50 340 26M0 198Q170 176 340 198', lit ? '#a5764a' : '#553418', 3) + fHole(262, 128, 1.5, '#ffdf98', lit ? 0.5 : 0.22) + rect(226, 34, 9, 152, lit ? '#d9b98a' : '#6e5434', ' rx="3"');
    function label(a) { return '<g transform="translate(92 118) rotate(-3)">' + rect(-62, -24, 124, 48, p, ' stroke="' + dk + '" stroke-width="1"') + word(0, -4, 12, t, 'Marigold Th.', ' text-anchor="middle" font-style="italic"') + word(0, 12, 11, t, a, ' text-anchor="middle" font-style="italic"') + '</g>'; }
    if (x === 'a') s += label('Vc.') + '<g transform="translate(166 152) rotate(-24)">' + rect(-15, -1.4, 30, 2.8, p) + '<circle cx="15" cy="0" r="3" fill="#15100c"/></g>' + '<g transform="translate(288 62) rotate(18)">' + rect(-26, -17, 52, 34, p, ' stroke="' + dk + '" stroke-width="1"') + line('M-26 -2h52M-20 -10h38M-20 7h30', pen, 1, ' opacity=".8"') + '</g>';
    if (x === 'b') s += label('Va.') + '<g transform="translate(180 160)"><ellipse rx="10" ry="6.5" fill="' + (lit ? '#d8c7a0' : '#7d6d4c') + '" stroke="' + dk + '" stroke-width="1"/>' + line('M-9 -5q-6-5-3-9M8 -4q7-3 6-8M0 6q3 6-2 9', lit ? '#b9ad98' : '#62584a', 1.2) + '</g><g transform="translate(290 70) rotate(-16)">' + rect(-25, -16, 50, 32, p, ' stroke="' + dk + '" stroke-width="1"') + line('M-25 -16L0 4 25 -16', dk, 1) + '<circle cx="3" cy="3" r="8" fill="' + (lit ? '#e39a35' : '#8a5c22') + '"/>' + line('M3 -5v16M-5 3h16M-3 -3l12 12M9 -3L-3 9', lit ? '#b8681c' : '#61400f', 1.2) + '</g>';
    if (x === 'c') s += label('1st desk') + '<g transform="translate(182 162)">' + blob(0, 0, 14, 9, dice(8), lit ? '#a59b8c' : '#5d5547') + line('M-10 -5q-7-6-3-11M9 4q8 2 8 9M3 -8q2-7 8-7', lit ? '#a59b8c' : '#5d5547', 1.2) + '</g><g transform="translate(146 92) rotate(64)">' + rect(-22, -5, 44, 10, p, ' rx="5" stroke="' + dk + '" stroke-width="1"') + line('M-16 -5v10M-10 -5v10', pen, 1) + '<circle cx="18" cy="0" r="4.5" fill="' + (lit ? '#a8402f' : '#5e2418') + '"/></g>';
    if (x === 'd') s += label('2nd desk') + '<g fill="' + (lit ? '#fbf6e6' : '#8f8365') + '"><ellipse cx="176" cy="164" rx="5" ry="2" transform="rotate(20 176 164)"/><ellipse cx="190" cy="158" rx="5" ry="2" transform="rotate(-34 190 158)"/><ellipse cx="184" cy="172" rx="5" ry="2" transform="rotate(70 184 172)"/></g>' + word(154, 62, 11, lit ? '#e9d9b4' : '#59452b', 'New strings, Oct. 1912. I can’t tell', ' text-anchor="middle"') + word(154, 77, 11, lit ? '#e9d9b4' : '#59452b', 'if it’s in tune. Ask somebody.', ' text-anchor="middle"');
    return s;
  }

  // ---- D: seven people's handwriting, out of one box of strokes. (x to the right, y up from the line; 5 is the height of an x, 10 of an l.)
  var GLYPH = {
    a: [5.6, 'M4.6 3.6Q4 5 2.5 5Q.5 4.8 .5 2.4Q.5 0 2.4 0Q4.2 0 4.6 2.4M4.7 5L4.6 1.2Q4.7 0 5.6 .4'], c: [4.6, 'M4.2 4.1Q3.6 5 2.5 5Q.5 4.8 .5 2.5Q.5 0 2.5 0Q3.8 0 4.5 1'], d: [5.8, 'M4.7 3.6Q4 5 2.5 5Q.5 4.8 .5 2.4Q.5 0 2.4 0Q4.2 0 4.7 2.4M4.8 10L4.7 1.2Q4.8 0 5.7 .4'],
    e: [4.7, 'M.6 2.5L4.2 2.7Q4.2 5 2.5 5Q.5 4.8 .5 2.4Q.6 0 2.6 0Q3.9 0 4.6 1'], f: [4, 'M4 9.2Q3.4 10 2.7 9.8Q1.6 9.5 1.6 7.5L1.6 0M.2 5L3.6 5'], i: [2.4, 'M1 5L1 1.2Q1.1 0 2.2 .4M1 7.4L1.1 7.6'], k: [5, 'M1 10L1 0M4.2 5L1 2.2M2.2 3.2L4.6 0'],
    l: [2.6, 'M1 10L1 1.3Q1.1 0 2.4 .4'], m: [8.6, 'M1 5L1 0M1 3.6Q2 5 3.2 5Q4.3 4.8 4.3 3.4L4.3 0M4.3 3.6Q5.3 5 6.5 5Q7.6 4.8 7.6 3.4L7.6 1Q7.7 0 8.5 .4'], n: [5.6, 'M1 5L1 0M1 3.6Q2 5 3.4 5Q4.6 4.8 4.6 3.4L4.6 1Q4.7 0 5.5 .4'],
    o: [5.2, 'M2.5 5Q.5 4.9 .5 2.5Q.5 0 2.5 0Q4.6 0 4.6 2.5Q4.6 5 2.5 5'], p: [5.2, 'M1 5L1 -4M1 3.6Q1.9 5 3 5Q4.7 4.8 4.7 2.5Q4.7 0 2.9 0Q1.7 0 1 1.4'], r: [4, 'M1 5L1 0M1 3.4Q2 5.2 3.8 4.8'], s: [4.2, 'M3.7 4.2Q3.1 5 2.1 5Q.7 4.9 .8 3.8Q.9 2.9 2.2 2.6Q3.8 2.2 3.7 1.2Q3.6 0 2.1 0Q1 0 .5 .9'],
    t: [4, 'M1.8 8L1.7 1.3Q1.8 0 3.4 .4M.3 5L3.5 5'], u: [5.6, 'M1 5L1 1.6Q1.1 0 2.6 0Q4.2 .1 4.6 2M4.7 5L4.6 1.2Q4.7 0 5.5 .4'], v: [5, 'M.5 5L2.4 0L4.5 5'],
    P: [6.4, 'M1 10L1 0M1 10Q5.8 10.4 5.8 7.4Q5.8 4.6 1 4.8'], W: [9.4, 'M.5 10L2.7 0L4.7 7L6.8 0L9 10'], E: [6, 'M5.4 10L1 10L1 0L5.5 0M1 5.2L4.6 5.2'], T: [7, 'M.3 10L6.5 10M3.4 10L3.4 0'], F: [5.6, 'M5.4 10L1 10L1 0M1 5.2L4.6 5.2'], L: [5.6, 'M1 10L1 0L5.3 0'], O: [8, 'M4 10.2Q.5 10 .5 5Q.5 -.2 4 -.2Q7.5 0 7.5 5Q7.5 10 4 10.2'],
    R: [6.6, 'M1 10L1 0M1 10Q5.6 10.4 5.6 7.6Q5.6 5 1 5.2M3 5.2L6.2 0'], I: [3, 'M1.5 10L1.5 0'], N: [7.4, 'M1 0L1 10L6.3 0L6.3 10'],
    b: [5.2, 'M1 10L1 0M1 3.6Q1.9 5 3 5Q4.7 4.8 4.7 2.5Q4.7 0 2.9 0Q1.7 0 1 1.4'], g: [5.6, 'M4.6 3.6Q4 5 2.5 5Q.5 4.8 .5 2.4Q.5 0 2.4 0Q4.2 0 4.6 2M4.7 5L4.6 -2Q4.5 -4 2.4 -4Q1.2 -4 .6 -3.2'], h: [5.6, 'M1 10L1 0M1 3.6Q2 5 3.4 5Q4.6 4.8 4.6 3.4L4.6 1Q4.7 0 5.5 .4'],
    C: [7, 'M6.4 8.2Q5.6 10 3.8 10Q.6 9.8 .6 5Q.6 0 3.8 0Q5.7 0 6.5 1.9'],
    1: [3.6, 'M.6 7L2.2 9L2.2 0'], 0: [5.8, 'M2.9 9Q.6 9 .6 4.5Q.6 0 2.9 0Q5.2 0 5.2 4.5Q5.2 9 2.9 9'], 3: [5.4, 'M.8 8Q1.7 9.2 2.9 9Q4.6 8.8 4.4 7Q4.2 5 2.2 5Q4.8 4.8 4.8 2.5Q4.7 0 2.5 0Q1.1 0 .5 1.3'], 4: [5.8, 'M3.8 0L3.8 9L.5 2.8L5.4 2.8'], 7: [5.6, 'M.6 9L5 9L2 0'], '.': [2.2, 'M.8 .1L1 .3'], ',': [2.2, 'M1.1 .4L.5 -1.4'], ' ': [3.4, '']
  };
  // sl: how far it leans; sep: no joining strokes; bar: the little bar through a 7; wide, wob: how round, how steady
  var HANDS = { ada: { sl: 0, sep: 1, bar: 1, wide: 1.12, wob: 0.15, w: 1.5, c: '#232a33' }, round: { sl: 0.18, wide: 1.25, wob: 0.2, w: 1.9, c: '#2b231a' }, lean: { sl: 0.55, wide: 0.86, wob: 0.25, w: 1.3, c: '#2b231a' }, shaky: { sl: 0.05, sep: 1, wide: 1.05, wob: 0.95, w: 1.5, c: '#3a3026' }, back: { sl: -0.3, wide: 1, wob: 0.2, w: 1.6, c: '#33415c' } };
  function script(text, hand, x, y, k) {
    var H = HANDS[hand], rnd = dice(text.length * 7 + hand.length), d = '', cx = 0, prev = false, join = '';
    text.split('').forEach(function (ch) {
      var g = GLYPH[ch], wb = function () { return (rnd() - 0.5) * H.wob; };
      if (!g) return;
      var put = function (a, b) { return r1(x + (cx + a * H.wide + H.sl * b) * k) + ' ' + r1(y - b * k); };
      if (!H.sep && prev && /[a-z]/.test(ch)) join += 'M' + put(-0.5, 0.4) + 'L' + put(0.9, 1.2);
      d += g[1].replace(/([MLQ ])\s*(-?[\d.]+) (-?[\d.]+)/g, function (_, c, a, b) { return c + put(+a + wb(), +b + wb()); });
      if (ch === '7' && H.bar) d += 'M' + put(1.6, 4.6) + 'L' + put(4.8, 4.8);
      prev = /[a-zPWRFEI]/.test(ch); cx += g[0] * H.wide + (H.sep ? 0.7 : 0.1);
    });
    return line(d + join, H.c, H.w);
  }
  function noteCard(lines, hand, c, k) { k = k || 1.42; return '<svg viewBox="0 0 150 64" aria-hidden="true">' + rect(0, 0, 150, 64, c || PAPER) + lines.map(function (s, i) { return script(s, hand, 10 + i * 4, (lines.length > 1 ? 24 : 36) + i * 27, k); }).join('') + '</svg>'; }
  // ================================================================ PUZZLES
  // One small errand each, and one shared question at a time: the pencil goes round. (tools: qt/design.js, qt/strips.js prove the music.)
  var WAVES = {
    a: { parts: [{ f: 4, a: 0.6, p: 0 }, { f: 8, a: 0.2, p: 0.25 }], from: [2.5, 0.25] }, b: { parts: [{ f: 3.5, a: 0.5, p: 0 }, { f: 7, a: 0.2, p: 0.1 }], from: [5.25, 0.8] },
    c: { parts: [{ f: 3, a: 0.65, p: 0 }, { f: 6, a: 0.15, p: 0.3 }], from: [4.5, 0.3] }, d: { parts: [{ f: 2, a: 0.7, p: 0 }, { f: 5, a: 0.15, p: 0.2 }], from: [3.75, 0.3] }
  };
  var WHICH = { a: 'first violin', b: 'second violin', c: 'viola', d: 'cello' }, UP_ = { a: 'A', b: 'B', c: 'C', d: 'D' };
  function tuneUp(x, prompt) {
    return { kind: 'wave', title: 'In tune', prompt: prompt, parts: WAVES[x].parts, near: 0.07, startText: 'Turn the peg first, and then see to the bow.', doneText: 'One line. That’s an A.',
      knobs: [{ part: 0, key: 'f', label: 'The peg', min: 1, max: 6, step: 0.25, from: WAVES[x].from[0] }, { part: 0, key: 'a', label: 'The bow', min: 0.1, max: 0.9, step: 0.05, from: WAVES[x].from[1] }] };
  }
  // The three movements, sixteen notes each to a part, with one of them wrong.
  var MV = {
    1: { a: [2, 3, 1, 2, 3, 4, 2, 3, 4, 4, 3, 4, 5, 6, 4, 5], b: [3, 5, 4, 6, 0, 4, 3, 5, 1, 3, 2, 4, 0, 2, 1, 3], c: [2, 3, 2, 1, 3, 4, 2, 2, 4, 5, 4, 3, 5, 6, 5, 4], d: [2, 3, 4, 1, 3, 4, 5, 2, 4, 5, 4, 3, 5, 6, 7, 4] },
    2: { a: [7, 4, 2, 1, 0, 3, 1, 2, 2, 1, 3, 0, 1, 2, 5, 7], b: [1, 3, 2, 5, 4, 2, 1, 3, 3, 1, 2, 3, 5, 2, 3, 1], c: [3, 1, 4, 2, 4, 2, 0, 3, 3, 1, 2, 4, 2, 4, 1, 3], d: [5, 8, 6, 4, 2, 3, 2, 3, 3, 2, 5, 2, 4, 6, 8, 5] },
    3: { a: [7, 4, 3, 5, 3, 5, 3, 6, 1, 6, 5, 3, 5, 3, 5, 2], b: [5, 3, 0, 3, 6, 8, 5, 4, 3, 5, 7, 5, 2, 0, 3, 4], c: [2, 4, 7, 5, 6, 8, 6, 5, 6, 4, 2, 3, 2, 0, 2, 3], d: [0, 1, 4, 6, 4, 5, 4, 3, 8, 6, 4, 2, 4, 3, 4, 5] }
  };
  var WRONG = { 1: { a: 9, b: 4, c: 6, d: 10 }, 2: { a: 14, b: 11, c: 9, d: 10 }, 3: { a: 9, b: 10, c: 10, d: 9 } };
  var MV_ASK = {
    1: 'Four bars, and each of them’s the one before it, shape for shape, a step further on. Or so it says. One note’s been printed wrong. Tap it.',
    2: 'It goes out along the top line, and then it turns around and comes home by the same road, backwards: the last note’s the first one. One note on the way *home* has been printed wrong. Tap it.',
    3: 'The top line, as if it stood at the edge of a pond; and the bottom line’s the pond. What goes up comes down by as much, and the middle line stays where it is. One note in the *water* has been printed wrong. Tap it.'
  };
  function movement(x, m) {
    var near = {}, w = WRONG[m][x];
    if (m === 2) near[15 - w] = 'You’ve found the pair that don’t match. But that’s the one going out. The mistake’s on the way home.';
    if (m === 3) near[w - 8] = 'You’ve found the pair that don’t match. But that’s the one on the bank. The mistake’s in the water.';
    if (m === 1) { near[w - 4] = 'That one’s right. It’s the one a bar later that ought to have followed it.'; near[w + 4] = 'That one’s out of step with the bar before it; but it’s in step with all the others. So which of the two is wrong?'; }
    return { kind: 'answer', type: 'spot', title: ['', 'I. Allegro', 'II. Andante', 'III. Presto'][m], prompt: MV_ASK[m].replace(/\*/g, ''), w: 340, h: 232, svg: mvSvg(x, m, MV[m][x]), spots: mvSpots(MV[m][x]), answer: String(w), near: near, doneText: 'That’s the one' };
  }
  // The last page, out of the tin: seven strips to a part. Each begins on the note that the last one ended on.
  var STRIPS = {
    a: [[2, 4, 3, 7], [7, 5, 6, 4], [4, 7, 3, 0], [0, 4, 7, 6], [6, 8, 5, 3], [3, 4, 6, 8], [8, 4, 2, 5]], b: [[4, 6, 2, 1], [1, 2, 3, 6], [6, 7, 4, 2], [2, 5, 7, 8], [8, 6, 7, 5], [5, 3, 4, 0], [0, 4, 5, 3]],
    c: [[3, 7, 4, 0], [0, 2, 3, 4], [4, 1, 5, 8], [8, 5, 6, 2], [2, 5, 8, 6], [6, 7, 4, 1], [1, 4, 2, 5]], d: [[6, 5, 1, 2], [2, 1, 4, 7], [7, 5, 1, 3], [3, 5, 2, 0], [0, 2, 1, 4], [4, 7, 5, 8], [8, 7, 6, 5]]
  }, LAST = { a: 5, b: 3, c: 5, d: 5 }, TAGS = ['m', 'r', 'k', 'w', 'p', 'v', 't'];
  function strips(x) {
    return { kind: 'order', title: 'The last page', seed: 'page-' + x, score: false, doneText: 'Seven bars, and a cut edge', pic: { w: 340, h: 96, max: 340, svg: lastBarSvg(x, STRIPS[x][0][0]), label: 'The end of bar 116. Its last note is ' + LET[CLEF[x]].charAt(STRIPS[x][0][0]) + '.' },
      prompt: 'Seven strips, one bar on each, and nobody’s numbered them. But it’s a tune that never lets go: every bar begins on the very note that the last one ended on. Start from the end of bar 116, where the light went, and put them in order from the top.',
      items: STRIPS[x].map(function (b, i) { return { id: TAGS[i], label: '', w: 200, h: 60, svg: stripSvg(x, b, 7 * i + 'abcd'.indexOf(x)), say: b.map(function (n) { return LET[CLEF[x]].charAt(n) + (n > 6 ? ' high' : ''); }).join(', ') }; }), answer: TAGS.slice() };
  }
  function lastNote(x) {
    return { kind: 'keys', title: 'Bar 124', min: 1, max: 1, answer: LET[CLEF[x]].charAt(LAST[x]).toLowerCase(), checkLabel: 'That’s my note', pic: { w: 340, h: 150, max: 340, svg: cutSvg(x, LAST[x]), label: 'The end of bar 123, and the cut edge where bar 124 was' },
      prompt: 'There ought to be an eighth strip, and there isn’t. He burned it. One note, he says; one to a part. But every bar begins on the note that the last one ended on, and nobody thought of burning that.', ask: 'What’s the last note of your part?', failText: 'No. Count up from the bottom line: the names are penciled at the side.', doneText: 'That’s your note. Keep it to yourself.' };
  }
  function caseArt(n, name, tone) {   // an instrument case, seen from the end of the shelf; drawn about its own middle
    var w = n * 48 - 4, h = w / 2, dk = 'rgba(25,14,6,.55)', s = '<path d="M' + (-h + 7) + ' -15H' + (h - 7) + 'M' + (-h + 7) + ' 15H' + (h - 7) + '" fill="none" stroke="rgba(255,240,210,.35)" stroke-width="1.2" stroke-dasharray="3 3"/>';
    s += '<path d="M-11 -22q0-5 4-5h14q4 0 4 5" fill="none" stroke="' + dk + '" stroke-width="3" transform="translate(0 7)"/><path d="M' + (-h + 9) + ' -4h7v8h-7zM' + (h - 16) + ' -4h7v8h-7z" fill="#c9a555" stroke="' + dk + '" stroke-width="1"/>';
    return s + '<text x="0" y="' + (n > 2 ? 8 : 9) + '" text-anchor="middle" font-size="' + (tone ? 17 : 13) + '" font-weight="700" font-family="Georgia, serif" fill="' + (tone || '#e9d8b4') + '" style="fill:' + (tone || '#e9d8b4') + '">' + name + '</text>';
  }
  function laid(n, name, c) { return { c: c, svg: caseArt(n, name) }; }
  function stood(n, name, c) { return { c: c, svg: '<g transform="rotate(-90)">' + caseArt(n, name) + '</g>' }; }
  function weight(n) { return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12 9q-2-6 4-6t4 6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 9h16l4 19H4z" fill="currentColor" opacity=".82"/></svg>'; }
  function envelopeSvg() {
    var s = paper(340, 214, 404), y = 54, P = '#4d4a48';
    s += line('M0 0L170 92 340 0', '#cdbb93', 1.4) + word(20, 26, 12, P, 'On the back of the envelope, in pencil', LEFT + ' font-style="italic"');
    [['Her', '8 stone 4 lb.'], ['the chair', '9 lb.'], ['the violin', '1 lb.'], ['the stand, and the music on it', '13 lb.']].forEach(function (r, i) { s += word(24, y + i * 24, 14, P, r[0], LEFT) + word(316, y + i * 24, 14, P, r[1], ENDS); });
    s += line('M200 136h118', P, 1.2) + word(24, 166, 14, P, 'The wedge: tried it with lead, 12 stone.', LEFT) + word(24, 188, 14, P, 'Left it an hour. Never stirred.', LEFT) + word(316, 207, 10.5, P, '(14 lb. to the stone)', ENDS + ' font-style="italic"');
    return s;
  }
  var CANT = 'That isn’t what it sounded like.';

  S.puzzles = {
    // ---------------------------------------------------------------- half past seven: an A, four times
    tune_a: { title: 'In tune: the first violin', can: 'isA', worth: 10, spec: tuneUp('a', 'Somebody’s put this fiddle in good order, and then it’s sat an hour under a gaslight. There’s a fork clipped to the stand. You shut your eyes, and it looks like this: the broad line is the fork, and the thin one’s your A string. Get them to be one line.'),
      hints: ['How many humps are there in the broad line? You want as many. That’s what the peg does.', 'The peg wants to go up a little way past the middle. Then press harder on the bow, until your humps are as tall.', 'The peg a little past the middle, until you’ve got four humps; and the bow about two thirds of the way along.'], solve: { do: 'pset:sat', say: 'There. It stops being two sounds, and there’s only an A, and the whole house holding on to it.\nYou’re down. Now it’s only the other three.' } },
    tune_b: { title: 'In tune: the second violin', can: 'isB', worth: 10, spec: tuneUp('b', 'New strings, all four of them; and somebody’s left them a shade sharp, as if they couldn’t be quite sure. There’s a fork on the stand. You shut your eyes, and it looks like this: the broad line is the fork, and the thin one’s your A string. Get them to be one line.'),
      hints: ['How many humps are there in the broad line? You’ve got too many. That’s the peg.', 'Let the peg down, to the middle. Then go easier on the bow, until your humps are no taller than the fork’s.', 'The peg exactly in the middle, and the bow exactly in the middle.'], solve: { do: 'pset:sat', say: 'You let it down, and let it down, and then there’s nothing to hear at all but the A.\nIt’s odd. You’d have said that whoever put these strings on had done it perfectly, by feel.' } },
    tune_c: { title: 'In tune: the viola', can: 'isC', worth: 10, spec: tuneUp('c', 'A viola’s never in tune when you pick it up. It’s got its feelings. There’s a fork on the stand. You shut your eyes, and it looks like this: the broad line is the fork, and the thin one’s your A string. Get them to be one line.'),
      hints: ['How many humps are there in the broad line? You’ve got too many. That’s the peg.', 'Let the peg down, a little past the middle. Then lean on the bow, until your humps are as tall as the fork’s.', 'The peg at two fifths of the way along, until you’ve got three humps; and the bow about two thirds.'], solve: { do: 'pset:sat', say: 'It gives in. They do, if you’re patient. Nobody’s ever listened for the viola’s A; but if it’s out, everybody looks around for what’s wrong with the room.' } },
    tune_d: { title: 'In tune: the cello', can: 'isD', worth: 10, spec: tuneUp('d', 'The peg of this cello’s been turned by a big man with a cold thumb: there’s a flat worn on it. There’s a fork on the stand. You shut your eyes, and it looks like this: the broad line is the fork, and the thin one’s your A string. Get them to be one line.'),
      hints: ['How many humps are there in the broad line? You’ve got too many. That’s the peg.', 'Let the peg right down; there are only two big humps. Then lean on the bow.', 'The peg only a fifth of the way along, until you’ve got two humps; and the bow three quarters.'], solve: { do: 'pset:sat', say: 'You feel it before you hear it: it comes up through the spike, and into your knees, and then the boards have got it, and they pass it along to the other three.' } },

    // ---------------------------------------------------------------- twenty to nine: who sat in your chair?
    tune: { title: 'How it starts', can: 'isA', worth: 15, spec: { kind: 'sequence', title: 'How it starts', prompt: 'Seven notes. You’ve known them since you were in short frocks or short trousers. Play them for him, and mind the one that you play more often than the others.', demo: true, staff: true, names: false, tempo: 0.42, voice: 'bow', doneText: 'That’s how it starts',
        pads: [{ id: 'a', label: 'A', note: 'A4' }, { id: 'c', label: 'C', note: 'C5' }, { id: 'd', label: 'D', note: 'D5' }, { id: 'e', label: 'E', note: 'E5' }], answer: ['a', 'd', 'a', 'c', 'a', 'd', 'e'] },
      hints: ['Have it played to you first. The string lights up as it goes by.', 'It keeps coming home to the A: every other note, for the first five.', 'A, D, A, C, A, D, E.'],
      solve: { do: 'sfx:note', say: 'He doesn’t say anything, for so long that the rain gets a word in.\n@felix: Nobody ever plays that opening as if it was a *question*. She did. It’s only a name, she said; you wouldn’t shout a name at people, would you?\nAnd then he hears what he’s said.' } },
    takings: { title: 'The ledger', can: 'isA', worth: 25, spec: { kind: 'answer', type: 'number', title: 'The ledger', w: 340, h: 300, svg: ledgerSvg(), prompt: 'The one figure you’d like to read is the one he dropped the pen on. But he counted the drawer at the interval, and he’s a man who writes everything down.', ask: 'How many pounds were in the envelope?', unit: 'pounds', max: 99, answer: 20, doneText: 'Twenty pounds',
        near: { 19: 'Nineteen pounds, fourteen and six: that’s how much more there is in the drawer. But not everything in red went out of somebody else’s pocket.', 22: 'You’ve let Mr. Dovey’s two pounds in, and never let them out again.', 18: 'You’ve paid the man with the barrow twice.', 58: 'That’s everything that was in the drawer. Most of it was there on Saturday.' } },
      hints: ['What was in the drawer on Saturday, and what was in it at twenty to ten on Sunday? The envelope’s what made the difference; but so did the things in red.', 'Mr. Dovey’s two pounds came in, and went out again. The cab and the advertisement only went out: five shillings and sixpence.', 'Without the envelope he’d have had £38 9s. 3d. He counted £58 9s. 3d.'],
      solve: { do: 'sfx:paper', say: 'Twenty pounds. In 1891 that was five months’ wages, for a first desk; and it’s been lying under a blot for twenty-one years, with a clerk’s very small question mark next to it.\nThe envelope came from Mr. J.F., at some time before twenty to ten. Mr. F.O. had it by ten to. And he didn’t count it. You’d count it, if you didn’t know what it was for.' } },
    photo: { title: 'The band, in Pump Court', can: 'isB', worth: 30, spec: { kind: 'match', title: 'The band, in Pump Court', score: false, pic: { w: 340, h: 212, svg: bandSvg(), label: 'Six musicians in a yard, in a row, with their arms folded: 1, a man in a bowler; 2, a lady; 3, a tall man; 4, a small lady with a roll of paper, and ink on two of her fingers; 5, a thin man, who’s looking at her; 6, a lady in black. The stage door’s at the left.' },
        prompt: 'Pump Court, in the summer of 1891. There are six names on the back, in pencil, and they’re in no order at all. Whoever arranged them will remember how.',
        left: [1, 2, 3, 4, 5, 6].map(function (n) { return { id: String(n), label: 'Number ' + n }; }),
        right: [{ id: 'ormerod', label: 'Ormerod, violin' }, { id: 'pringle', label: 'Mrs. O. Pringle, piano' }, { id: 'cade', label: 'Miss A. Cade, violin' }, { id: 'pask', label: 'Pask, flute' }, { id: 'dovey', label: 'Dovey, viola' }, { id: 'quill', label: 'Miss V. Quill, harp' }],
        answer: { 1: 'pask', 2: 'quill', 3: 'ormerod', 4: 'cade', 5: 'dovey', 6: 'pringle' }, doneText: 'Number four' },
      hints: ['Ask Mr. Crisp how he stood them. He’s very proud of it: it took him an hour.', 'A gentleman, and then a lady, and so on along; with Mr. Pask at the end by the door. Miss Quill’s next to him, and next to Mr. Ormerod.', 'From the left: Pask, Miss Quill, Ormerod, Miss Cade, Dovey, Mrs. Pringle.'],
      solve: { do: 'sfx:paper', say: 'Number four. Miss A. Cade, second violin. She comes up to Mr. Ormerod’s elbow. She’s got a roll of paper under her arm, with lines ruled on it, and ink on two of her fingers; and she’s the only one of the six who isn’t looking at the camera. She’s looking at something a little way above it, as if it had just made a noise.\nThe thin man next to her is looking at *her*.\nThat’s your chair. Mr. Crisp will know what became of her. He’ll know what people said, at any rate.' } },
    rail: { title: 'Seven cuts', can: 'isB', worth: 30, spec: { kind: 'keys', title: 'Seven cuts', pic: { w: 340, h: 156, svg: railSvg(), label: 'Five ridges with a clef cut in front of them. From the left, the cuts are in the second gap from the bottom, on the fourth line, in the second gap, in the third gap, in the second gap, on the fourth line, and in the top gap.' }, min: 7, max: 7, answer: 'adacade', checkLabel: 'That’s how it goes',
        prompt: 'Five ridges, and somebody’s cut a clef at the front of them, in case anyone should come along and not know what they were looking at. You teach this to children. Every Good Boy Deserves Fruit, from the bottom, for the lines. And for the gaps: FACE.', ask: 'Which seven notes?', failText: 'It doesn’t go like anything. Start with the first cut, and count up from the bottom ridge.', doneText: 'You know how it goes' },
      hints: ['Go from the left, one cut at a time. Is it on a ridge, or is it in a gap? Lines from the bottom: E, G, B, D, F. Gaps from the bottom: F, A, C, E.', 'The first one’s in the second gap, which is an A. The next one’s on the fourth ridge, which is a D.', 'A, D, A, C, A, D, E.'],
      solve: { do: 'pset:found1', say: 'A, D, A, C, A, D, E. You haven’t got to hum it. Everybody knows that. It’s how the Quartet *starts*.\nIt says JAN. 1891. He wrote the thing in nineteen days, in October: it’s in all the books. And nine months before that it was up here in the gallery, being cut into a rail with a penknife, by somebody who’d stopped for breath.\nThey’ll want to hear about this. Go back and *sit* in your chair.' } },
    cases: { title: 'The case at the back', can: 'isC', worth: 40, spec: { kind: 'blocks', title: 'The case at the back', prompt: 'The shelf’s open at the right-hand end, and that’s the only way out. The green case, with A.C. on it, is at the back. They’ve been pushing things in front of it for twenty-one years.', startText: 'Each of them slides along its own length.', doneText: 'Out it comes',
        rows: ['....hh', '.ccce.', 'VVd.eb', 'g.dajb', 'giiajb', '...aff'], goal: { id: 'V', x: 4, y: 2 }, door: 'e',
        looks: { V: { label: 'The case marked A.C.', c: '#3f6b57', svg: caseArt(2, 'A.C.', '#ffe9b8') }, h: laid(2, 'G.M.', '#7a4a33'), c: laid(3, 'R. F. & SONS', '#5b4636'), i: laid(2, 'E.W.', '#84603c'), f: laid(2, 'J.T.', '#6b4038'),
          e: stood(2, 'H.S.', '#8a6a45'), d: stood(2, 'L.K.', '#5f4a5a'), b: stood(3, 'DOUBLE B.', '#4d4038'), g: stood(2, 'N.B.', '#77533a'), a: stood(3, 'TROMBONE', '#6e5a3a'), j: stood(2, 'P.D.', '#5a4f3c') } },
      hints: ['It can only slide along its own row. So it isn’t that case that wants moving, to begin with; it’s whatever’s standing up in its way.', 'Start at the bottom: get the case on the bottom shelf all the way to the left. Then there’s somewhere for the tall ones to come down to.', 'When the tall ones are down, push the long one on the second shelf to the right. That lets the first tall one go up, and A.C. can come along a square while you get that first corner empty. Then put it all back the other way.'],
      solve: { do: 'give:adacase sfx:creak', say: 'It comes out with a noise like a long breath, and twenty-one years of dust come out after it. It’s a violin case, quite a small one. It weighs next to nothing.\nMr. Dovey’s stopped pretending to look for something in the other drawer. He’s watching you hold it.\n*Open* it.' } },
    book: { title: 'The book on the chain', can: 'isD', worth: 20, spec: { kind: 'answer', type: 'number', title: 'The book on the chain', w: 340, h: 308, svg: bookSvg(), prompt: 'In, and out. He writes it down when they go past the hatch, and he’s never once been wrong. And he’s got his thumb on something.', ask: 'How many people were in the house at 10.43?', unit: 'people', max: 99, answer: 8, doneText: 'Eight',
        near: { 7: 'Mr. Plum looks at you over his glasses, and waits. “I was here,” he says.', 9: 'You’ve let somebody in twice, or not let them out. Mr. Pask lasted a minute.', 10: 'Mr. Crisp had gone home by then; and the man with the stout only brought the stout.', 6: 'One more. Does it say that Miss Cade had gone?' } },
      hints: ['Go down the page. In before 10.43, and out after it.', 'Mr. Crisp was out at ten past ten. Pask, the barrow, and the man with the stout were gone by five past seven. That leaves seven in the book.', 'Seven in the book. And somebody was writing it.'],
      solve: { do: 'sfx:paper', say: '@plum: Eight. I make it eight, as well.\nMr. Cole, up aloft. Mr. Ormerod, Miss Cade, Mr. Dovey, Mr. Reeve. A gentleman in each of the two boxes. And Mr. Plum.\nFour to play it; two to listen; one on each of the doors, as you might say. And at 10.43, by this book, they all stop going in and out for seven minutes.\nYou’d asked him about the cellist. Mr. Reeve, bass: sober. He went out at 10.55. Somebody ought to ask who was up aloft what they saw him do.' } },
    order: { title: 'The blue chalk', can: 'isD', worth: 30, spec: { kind: 'deduce', title: 'The blue chalk', seed: 'order', pic: { w: 340, h: 300, svg: wallSvg(), label: 'Six entries in blue chalk. January 3, lights failed, band played on: up. March 17, band stopped, lights all right: up. June 9, smoke, lights and band all right: up. August 22, lights failed and band stopped, and went on again before he’d got to the brake: up. September 5, lights failed and band stopped: down. November 1, lights failed and band stopped: down.' },
        prompt: 'He’s never had it in writing. He’s only got what he did, every time, and what happened. Work out the order he was given.', cats: { what: ['What goes wrong', 'what?'], how: ['How', 'how?'] },
        lines: ['Let her down if the {x} fail and the {y} stops:', 'and it has to be {how}.', 'And {no}, by itself, is only Mr. Crisp.'],
        blanks: { x: { t: 'what', a: 'lights' }, y: { t: 'what', a: 'band' }, how: { t: 'how', a: 'both' }, no: { t: 'what', a: 'smoke' } },
        words: [{ id: 'lights', t: 'what', text: 'lights' }, { id: 'band', t: 'what', text: 'band' }, { id: 'smoke', t: 'what', text: 'smoke' }, { id: 'brakes', t: 'what', text: 'brakes' }, { id: 'clock', t: 'what', text: 'clock' }, { id: 'both', t: 'how', text: 'both of them, together' }, { id: 'one', t: 'how', text: 'either of them, alone' }, { id: 'turn', t: 'how', text: 'first one and then the other' }], doneText: 'That’s a standing order' },
      hints: ['Twice he let her down, and four times he didn’t. What had happened both of those times, and none of the others?', 'In January it was only the lights. In March it was only the band. Neither of those was enough.', 'If the lights fail and the band stops: both of them, together. Smoke by itself is only Mr. Crisp.'],
      solve: { do: 'pset:found1', say: '@ignatius: That’s it. Word for word. Lights and band, the both. If it was a fire, see, they’d stop playing. Nobody stops for anything else.\nHe rubs some chalk off his thumb, onto his other thumb.\n@ignatius: It was pitch black, and it was quiet. So I let her go. Three tons. Eleven seconds. It’s what I’m *for*.\nYou’ve got something to tell them, now. Go back down, and *sit* in your chair.' } },

    // ---------------------------------------------------------------- from the top: the first movement
    m1_a: { title: 'Allegro: the first violin’s wrong note', can: 'isA', worth: 20, spec: movement('a', 1), hints: ['Don’t read it. Look at it. The first bar’s a shape: and every bar after it’s the same shape, a step higher up.', 'It’s on the lower line, in bar 3.', 'Bar 3, the second note.'],
      solve: { do: 'sfx:note', say: 'There. Bar 3, the second note: it’s on the middle line, and it ought to be in the space above. You’ve always played the one that it ought to be. You’ve never once said.\nWhat’s *printed* is a B.\nTell {B} that. The second violin’s got the pencil.' } },
    m1_b: { title: 'Allegro: the second violin’s wrong note', can: 'isB', worth: 20, spec: movement('b', 1), hints: ['Don’t read it. Look at it. The first bar’s a shape: and every bar after it’s the same shape, a step lower down.', 'It’s on the upper line, in bar 2.', 'Bar 2, the first note.'],
      solve: { do: 'sfx:note', say: 'There. Bar 2, the first note: it’s on the bottom line, and it ought to be on the one above. You tell your pupils to change it. You tell them it’s only the printer.\nWhat’s *printed* is an E.\nYou’ve got the pencil. Ask the other three for theirs, and then look at your *card* again.' } },
    m1_c: { title: 'Allegro: the viola’s wrong note', can: 'isC', worth: 20, spec: movement('c', 1), hints: ['Don’t read it. Look at it. The first bar’s a shape: and every bar after it’s the same shape, a step higher up.', 'It’s on the upper line, in bar 2.', 'Bar 2, the third note.'],
      solve: { do: 'sfx:note', say: 'There. Bar 2, the third note: it’s on the second line, and it ought to be in the space above. You’d thought that it was only the viola. People do, when it’s the viola.\nWhat’s *printed* is an A.\nTell {B} that. The second violin’s got the pencil.' } },
    m1_d: { title: 'Allegro: the cello’s wrong note', can: 'isD', worth: 20, spec: movement('d', 1), hints: ['Don’t read it. Look at it. The first bar’s a shape: and every bar after it’s the same shape, a step higher up.', 'It’s on the lower line, in bar 3.', 'Bar 3, the third note.'],
      solve: { do: 'sfx:note', say: 'There. Bar 3, the third note: it’s on the middle line, and it ought to be on the one above. You’ve got it ringed in red, at home, with a rude word next to it.\nWhat’s *printed* is a D.\nTell {B} that. The second violin’s got the pencil.' } },
    word1: { title: 'Four letters, from the top', can: 'isB', worth: 35, spec: { kind: 'keys', title: 'Four letters, from the top', min: 4, max: 4, answer: 'head', checkLabel: 'That’s what it says', prompt: 'One letter from each of you: first violin, second violin, viola, cello. Somebody put four mistakes into four different parts, so that not one of you would ever see more than a quarter of it.', ask: 'What does it say?', doneText: 'HEAD', failText: 'That isn’t a word, in any language. Ask for them again, from the top.',
        near: { bead: 'BEAD. Well, that’s a word. There’s a whole curtain of them, downstairs; it would take a person a month. Unless one of the notes isn’t called that, where the person who wrote it learned their notes.' } },
      hints: ['First violin, B. Second violin, E. Viola, A. Cello, D. That’s a word already. Is it the right one?', 'There’s a piano in the pit that came from Leipzig, and somebody in the band room who’s always been able to sign his name in music. Ask the viola to go and look at them.', 'In Germany, what we call B is called H. So, from the top: H, E, A, D.'],
      solve: { do: 'sfx:reveal', say: 'In Leipzig the first violin’s note isn’t a B at all. It’s an H.\n“*Head*,” you say.\nThere are more heads in this house than you’d think. There’s the gilt one over the arch, for a start, fast asleep. Whose are the others? And which of them’s got something inside?',
        them: { A: '“Head,” says {B}, with the pencil in the air. “It says *head*.”\nThere’s one on every stamp in the box office. There must be something better than that.', C: '“Head,” says {B}, with the pencil in the air. “It says *head*.”\nYou’ve been sitting opposite one, downstairs. Somebody’s put a bowler hat on him.', D: '“Head,” says {B}, with the pencil in the air. “It says *head*.”\nThere’s a giant’s, in the scene dock, in two halves. You can’t help feeling that it’d be a smaller one.' } } },

    // ---------------------------------------------------------------- ten past nine: what stopped it
    tells: { title: 'Six questions', can: 'isA', worth: 25, spec: { kind: 'pick', title: 'Six questions', count: 3, cols: 2, score: false, answer: ['quartet', 'dark', 'second'], prompt: 'You asked; and the second violin sat in the dark on the far side of the house, with a sixpenny pair of glasses, and watched his hands. He never told you a thing that wasn’t true. Which three had him feeling for his watch?', doneText: 'That’s what he minds',
        items: [{ id: 'quartet', label: 'The Quartet' }, { id: 'days', label: 'The nineteen days' }, { id: 'dark', label: 'The dark at the end' }, { id: 'second', label: 'The second violin' }, { id: 'hallett', label: 'The publisher' }, { id: 'letter', label: 'Tonight’s letter' }] },
      hints: ['You can’t have seen it: you were sitting next to him. Ask the second violin what his hands did, each time.', 'He didn’t mind about the nineteen days. He’s been telling people about that for nineteen years.', 'The Quartet; the dark at the end; and the second violin.'],
      solve: { do: 'clue:c_tells', say: 'The Quartet; and the dark; and the second violin. He’s easy about October, and he’s easy about his publisher. He doesn’t mind what he’s *said*. It’s when you get near to who wrote it, and how it stops, and who was sitting there, that he wants to know what time it is.\nWhy his watch? You might *ask* him.' } },
    chalk: { title: 'Four chairs, from underneath', can: 'isC', worth: 25, spec: { kind: 'overlay', title: 'Four chairs, from underneath', w: 340, h: 260, cx: 170, cy: 130, base: underSvg(false), reveal: underSvg(true), top: planSvg(), start: { x: -64, y: 46, r: 90 }, tol: { d: 8, r: 6 }, prompt: 'You lie on your back on the platform, and hold his tracing up against the boards, with its face to them. Four chairs, and a cross in each corner. And there are four crosses up here, where he’s chalked through the knots. Slide it about, and turn it, until they meet.', startText: 'Drag it to slide it. The handle turns it.', doneText: 'The second chair' },
      hints: ['Never mind the chairs. Get the four crosses on top of the four crosses.', 'It’s a quarter turn out. Turn it until the long side goes across.', 'Use the two buttons to turn it, a little at a time, until the crosses are square with his. Then slide it home.'],
      solve: { do: 'clue:c_chalk', say: 'The crosses drop onto the crosses; and one of the four chairs drops onto the middle of the square lid, with an inch to spare all around. Two strokes: the second desk.\nIt’s a good place to put a chair. It’s dead center. It’s the only part of this stage that’s ever been made to *open*.\nYou lie there, and look at it. It’s eleven feet from the boards to the floor.' } },
    gas: { title: 'Five taps', can: 'isD', worth: 30, spec: { kind: 'sequence', title: 'Five taps', check: 'end', max: 5, prompt: 'The card from the drawer says what goes first, and what goes after it. Mr. Hallett wrote down what went, and when; and it’s the same. What it doesn’t say is which tap’s which. You’ve turned all five of them, and there’s been somebody out there every time to say what it was.', checkLabel: 'Do it', tapeHint: 'Not a tap yet', emptyText: 'You’ve got to turn something.', failText: 'Somebody calls out from the dark: “That isn’t what went!”', status: 'First, second, third, fourth; and the last.', doneText: 'A tap to a bar',
        pads: [1, 2, 3, 4, 5].map(function (n) { return { id: 't' + n, label: 'Tap ' + n, mark: String(n), sfx: 'creak' }; }), answer: ['t3', 't5', 't1', 't4', 't2'] },
      hints: ['The float, the house, the battens, the wings; and the pilot last of all. Ask them again which tap was which.', 'The front of the stage is tap 3, and the house is tap 5. The pilot’s the one you only saw yourself.', '3, 5, 1, 4, 2.'],
      solve: { do: 'sfx:hush clue:c_gas', say: 'The float. The house. Above the stage. The sides. And then your hand’s on the last of them, which is the little blue light in front of your nose; and you turn that.\nIt took you five bars, at a walk. You didn’t have to look. Somebody did this, in the dark, by himself, counting; and then he’d got to get back to his chair before anybody struck a match.\nYou count eight, and bring it all up again.\nSo: who had eight bars with nothing to do? It’s written on your *card*.',
        them: 'It goes: the float; the house; the lights above the stage; the sides. A light to a bar. There’s a moment when there’s nothing left but a small blue star, a long way off; and then that goes.\nNobody says anything. It’s the darkest place you’ve ever been in, and there are four of you in it, listening to each other breathe.\nThen it all comes up again, yellow, from the other end.' } },
    rests: { title: 'Who had the time', can: 'isD', worth: 30, spec: { kind: 'deduce', title: 'Who had the time', seed: 'rests', prompt: 'You’ve each been playing it from your own part, all your lives, and you’ve none of you ever asked the others what they do at the end. Ask them now.', cats: { what: ['Rests, at the end', 'bars?'], who: ['Who', 'who?'], how: ['How many', 'how many?'] },
        lines: ['The first violin rests {ra}; the second violin, {rb}; the viola, {rc}; and the cello, {rd}.', 'It’s three bars’ walk to the taps, and there are five taps, a tap to a bar. That’s {n} bars.', 'So there’s only one of the four who’d had the time: the {who}.'],
        blanks: { ra: { t: 'what', a: 'none' }, rb: { t: 'what', a: 'r112' }, rc: { t: 'what', a: 'r106' }, rd: { t: 'what', a: 'r109' }, n: { t: 'how', a: 'n8' }, who: { t: 'who', a: 'd' } },
        words: [{ id: 'none', t: 'what', text: 'never' }, { id: 'r112', t: 'what', text: 'from 112 to 114' }, { id: 'r106', t: 'what', text: 'from 106 to 111' }, { id: 'r109', t: 'what', text: 'from 109 to 116' }, { id: 'r101', t: 'what', text: 'from 101 to 105' }, { id: 'n5', t: 'how', text: 'five' }, { id: 'n6', t: 'how', text: 'six' }, { id: 'n8', t: 'how', text: 'eight' }, { id: 'a', t: 'who', text: 'first violin' }, { id: 'b', t: 'who', text: 'second violin' }, { id: 'c', t: 'who', text: 'viola' }, { id: 'd', t: 'who', text: 'cello' }], doneText: 'It was the cello' },
      hints: ['It’s printed on the last page of everybody’s *part*. They’ve only got to read it out.', 'Three bars to walk there, and five to turn them off: eight bars, and then the dark.', 'The first violin never rests. Second, 112 to 114. Viola, 106 to 111. Cello, 109 to 116; and that’s eight.'],
      solve: { do: 'clue:c_rests', say: 'Eight bars. You’ve always been told that it was so as to be *moving*: the bass stops, and there’s nothing under the other three, and the light goes. You’ve sat there with your bow on your knee, and looked noble.\nAnd all that it ever was is long enough to get up, and walk nine steps, and turn five taps.\n“It was me,” you tell them. “I mean, it was the *cello*.”\nIt’s written in everybody’s part, and it’s only in yours that it says what it was for. And now there’s the second movement: look in your *part*.',
        them: '“It was me,” says {D}, out of nowhere. “I mean, it was the *cello*. He’s got eight bars’ rest. Three to walk it, and five to do it in.”\nIt’s written in everybody’s part. You’ve only got to look in all four.\nAnd now there’s the second movement. Look in your own *part*.' } },
    m2_a: { title: 'Andante: the first violin’s wrong note', can: 'isA', worth: 25, spec: movement('a', 2), hints: ['Put a finger on the first note, and a finger on the last; and bring them in toward each other, a note at a time.', 'It’s very nearly home: it’s in the last four notes.', 'The last note but one.'],
      solve: { do: 'sfx:note', say: 'The last but one. Going out, it was a B, on the middle line. Coming home, it’s gone up a step, and nobody’s noticed.\nWhat’s *printed* is a C.\nTell {C}. The viola’s got the pencil.' } },
    m2_b: { title: 'Andante: the second violin’s wrong note', can: 'isB', worth: 25, spec: movement('b', 2), hints: ['Put a finger on the first note, and a finger on the last; and bring them in toward each other, a note at a time.', 'It’s on the lower line, at the end of bar 3.', 'The fourth note on the lower line.'],
      solve: { do: 'sfx:note', say: 'The fourth note on the way home. Going out, it was on the middle line. Coming back, it’s dropped into the space underneath.\nWhat’s *printed* is an A.\nTell {C}. The viola’s got the pencil.' } },
    m2_c: { title: 'Andante: the viola’s wrong note', can: 'isC', worth: 25, spec: movement('c', 2), hints: ['Put a finger on the first note, and a finger on the last; and bring them in toward each other, a note at a time.', 'It’s only just turned around: it’s in bar 3.', 'The second note on the lower line.'],
      solve: { do: 'sfx:note', say: 'The second note on the way home. Going out, it was right down on the bottom line, as low as the tune ever gets. Coming back, it’s a step above it.\nWhat’s *printed* is a G.\nYou’ve got the pencil. Ask the other three for theirs, from the top, and look at your *card*.' } },
    m2_d: { title: 'Andante: the cello’s wrong note', can: 'isD', worth: 25, spec: movement('d', 2), hints: ['Put a finger on the first note, and a finger on the last; and bring them in toward each other, a note at a time.', 'It’s on the lower line, in bar 3.', 'The third note on the lower line.'],
      solve: { do: 'sfx:note', say: 'The third note on the way home. Going out, it was under the middle line. Coming back, it’s jumped up over it, as if it had trodden on something.\nWhat’s *printed* is an E.\nTell {C}. The viola’s got the pencil.' } },
    word2: { title: 'Four more letters', can: 'isC', worth: 25, spec: { kind: 'keys', title: 'Four more letters', min: 4, max: 4, answer: 'cage', checkLabel: 'That’s what it says', prompt: 'The second movement. One letter from each of you: first violin, second violin, viola, cello.', ask: 'What does it say?', doneText: 'CAGE', failText: 'That isn’t a word. Ask for them again, from the top.', near: { cabe: 'They’d have to have swapped two of them. Ask the second violin and yourself again.', gace: 'They’re the right four. Take them from the top.', egac: 'They’re the right four. Take them from the top, not from the bottom.' } },
      hints: ['Ask for them from the top: first violin, second violin, viola, and then the cello.', 'First violin, C. Second violin, A. Yours is a G.', 'C, A, G, E.'],
      solve: { do: 'sfx:reveal', say: '“*Cage*,” you say.\nYou’ve seen one. It’s in the trap room, full of weights, with 182 chalked on it; but that’s only come in this week, with the magician’s things. It can’t have been that one. Who else has seen a cage?',
        them: { A: '“*Cage*,” says {C}.\nThere’s the brass one that the cashier sits behind, in the box office. It’s kept nothing in, as far as you know, but a cashier.', B: '“*Cage*,” says {C}.\nThere’s a parrot’s, in Mr. Crisp’s office. There’s no parrot in it; there’s only the smell of one.', D: '“*Cage*,” says {C}.\nThere are some old painted cloths in the scene dock that nobody’s moved since before the fire. You’d wondered what it was that they were leaning on.' } } },
    iron: { title: 'Half of three tons', can: 'isA', worth: 45, spec: { kind: 'pick', title: 'Half of three tons', free: true, tally: 'hundredweight on the cradle', cols: 3, answer: ['w2', 'w6', 'w7', 'w16'], prompt: 'If the cradle weighs just what the rope has to hold, then four people can lift three tons with their hands. It’s painted on the front of the iron what she weighs. The flyman knows how much of it gets as far as his rope. The gentleman who owns it all knows which weight he’d never stand under. And they’re in the trap room, with the numbers on. Nobody’s got all of that.', doneText: 'She’s balanced',
        items: [2, 6, 7, 11, 14, 16, 17, 19, 21].map(function (n) { return { id: 'w' + n, n: n, label: String(n), glyph: weight(n) }; }), failText: 'The rope creaks, and she doesn’t stir. Not those.' },
      hints: ['Three tons, four hundredweight. There are twenty hundredweight to the ton.', 'She weighs 64. The rope’s doubled, so it holds the half of it; and the cradle weighs one by itself. That leaves 31 to put on.', 'And never the fourteen: it’s cracked. That only leaves the 2, the 6, the 7 and the 16.'],
      solve: { do: 'set:heaving sfx:stamp', all: { A: 'Sixty-four; halved; less one: thirty-one. And not the fourteen. You call it out, and {C} loads it, and somewhere over your head Mr. Cole takes his foot off the brake.\nNothing happens. And then the whole wall gives a sort of a sigh, as if somebody had taken it by the hand.\nThere’s a handle at each corner. It wants all four of you. *Lift* the iron.', B: '“Thirty-one,” {A} calls out. “And not the fourteen!”\nThe wall gives a sort of a sigh, as if somebody had taken it by the hand.\nThere’s a handle at each corner, and it wants all four of you. *Lift* the iron.', C: '“Two, six, seven, sixteen,” {A} calls down. You run them along to the cradle, and it takes them without a murmur.\nThe iron gives a sort of a sigh, as if somebody had taken it by the hand.\nThere’s a handle at each corner, and it wants all four of you. *Lift* the iron.', D: '“Thirty-one,” {A} calls out. “And not the fourteen!”\nUp aloft, Mr. Cole takes his foot off the brake. The iron gives a sort of a sigh, as if somebody had taken it by the hand.\nThere’s a handle at each corner, and it wants all four of you. *Lift* the iron.' } } },

    // ---------------------------------------------------------------- ten to ten: other people's chairs
    lens_a: { title: 'Inside the cello', can: 'isA', worth: 15, spec: { kind: 'lens', title: 'Inside the cello', w: 340, h: 220, look: 'lamp', r: 46, zoom: 1.25, at: [60, 180], svg: insideSvg('a', false), under: insideSvg('a', true), prompt: 'You tip it up to the candle, and put your eye to one of the two long holes. It’s like looking into a little wooden church. Find three things that aren’t cello.', startText: 'Move the light about.', markText: 'What’s that?', missText: 'Only wood, and dust.', doneText: 'That’s three',
        finds: [{ id: 'label', x: 92, y: 118, r: 30, label: 'The label.', say: '“Marigold Th. Vc.” It’s the theater’s own. He’d never had one.' }, { id: 'match', x: 166, y: 152, r: 18, label: 'A match.', say: 'It’s been struck, and it’s burned right down. Somebody held on to it until it hurt.' }, { id: 'paper', x: 288, y: 62, r: 26, label: 'A paper.', say: 'Folded small, and slipped in through the f-hole. It’s a page of music, with writing where the music isn’t.' }] },
      hints: ['There’s a label, as there always is. The other two weren’t put in by the man who made it.', 'There’s something small on the floor of it, near the post; and something white, up at the top, on the right.', 'The label, on the left. The match, in front of the post, low down. And the paper, top right.'],
      solve: { do: 'give:confession clue:c_confession', say: 'You shake it, and turn it over, and shake it again, and the paper drops out on the boards.\nIt’s the last page of an old cello part. There are eight empty bars on it, from 109 to 116; and somebody’s filled them in, in very small writing, one bar at a time.\nIt’s what your chair did. *Read* it, and then tell the cello.' } },
    lens_b: { title: 'Inside the viola', can: 'isB', worth: 15, spec: { kind: 'lens', title: 'Inside the viola', w: 340, h: 220, look: 'lamp', r: 46, zoom: 1.25, at: [60, 180], svg: insideSvg('b', false), under: insideSvg('b', true), prompt: 'You tip it up to the candle, and put your eye to one of the f-holes. Nobody ever looks in a viola. Find three things that aren’t viola.', startText: 'Move the light about.', markText: 'What’s that?', missText: 'Only wood, and dust.', doneText: 'That’s three',
        finds: [{ id: 'label', x: 92, y: 118, r: 30, label: 'The label.', say: '“Marigold Th. Va.” He’s had it mended so often that there’s more glue in it than wood.' }, { id: 'spider', x: 180, y: 160, r: 17, label: 'A spider.', say: 'She’s been dead for years. She’d picked a quiet instrument.' }, { id: 'letter', x: 290, y: 70, r: 26, label: 'A letter.', say: 'It’s sealed. He’s used a marigold, pressed flat, in place of a wafer. It’s never been opened.' }] },
      hints: ['There’s a label, as there always is. One of the others used to be alive.', 'There’s something small on the floor of it, near the post; and something white, up at the top, on the right.', 'The label, on the left. The spider, in front of the post, low down. And the letter, top right.'],
      solve: { do: 'give:bloom clue:c_bloom', say: 'It takes you three tries, with the blunt end of a pencil.\nIt’s a letter. It’s addressed to *Miss A. Cade, by hand*; and it was never in her hand, because the flower that’s holding it shut has never been broken. It comes apart now by itself, in petals.\nIt’s what your chair did. *Read* it, and then tell the viola.' } },
    lens_c: { title: 'Inside the first violin', can: 'isC', worth: 15, spec: { kind: 'lens', title: 'Inside the first violin', w: 340, h: 220, look: 'lamp', r: 46, zoom: 1.25, at: [60, 180], svg: insideSvg('c', false), under: insideSvg('c', true), prompt: 'You tip it up to the candle, and put your eye to one of the f-holes. First violins are always so clean. Find three things that aren’t violin.', startText: 'Move the light about.', markText: 'What’s that?', missText: 'Only wood, and varnish.', doneText: 'That’s three',
        finds: [{ id: 'label', x: 92, y: 122, r: 26, label: 'The label.', say: '“Marigold Th. 1st desk.” He left it here, the same night. He’s never come back for it.' }, { id: 'mouse', x: 182, y: 162, r: 17, label: 'A mouse.', say: 'It’s what the makers call it: dust, and rosin, and a bit of somebody’s beard, rolled up in a ball.' }, { id: 'roll', x: 146, y: 92, r: 22, label: 'A roll of paper.', say: 'Good crisp paper, rolled up as thin as a cigarette, with a dab of red wax on it. Nobody’s ever unrolled it.' }] },
      hints: ['There’s a label, as there always is. One of the others is only fluff.', 'There’s something small on the floor of it, near the post. And have another look at the top of the label: there’s something lying across it.', 'The label, on the left. The roll, just over its right-hand corner. And the fluff, in front of the post.'],
      solve: { do: 'give:fivers clue:c_fivers', say: 'You get it out with a bow hair, and a good deal of language.\nThey’re five-pound notes, the big white ones. There are four of them, and a slip of paper. Nobody’s ever so much as put a thumb on them.\nIt’s what your chair did. *Read* the slip, and then tell the first violin.' } },
    lens_d: { title: 'Inside the second violin', can: 'isD', worth: 15, spec: { kind: 'lens', title: 'Inside the second violin', w: 340, h: 220, look: 'lamp', r: 46, zoom: 1.25, at: [60, 180], svg: insideSvg('d', false), under: insideSvg('d', true), prompt: 'You tip it up to the candle, very carefully, for a person with your size of thumb, and put your eye to one of the f-holes. Find three things that aren’t violin.', startText: 'Move the light about.', markText: 'What’s that?', missText: 'Only wood. It’s been kept very clean.', doneText: 'That’s three',
        finds: [{ id: 'label', x: 92, y: 118, r: 28, label: 'The label.', say: '“Marigold Th. 2nd desk.” So it was hers.' }, { id: 'rice', x: 183, y: 165, r: 17, label: 'Three grains of rice.', say: 'That’s how you clean out a fiddle: you put in a handful, and shake it. These three wouldn’t come out again. They’re quite fresh.' }, { id: 'pencil', x: 154, y: 69, r: 32, label: 'Pencil, on the bare wood.', say: '“New strings, Oct. 1912. I can’t tell if it’s in tune. Ask somebody.”' }] },
      hints: ['There’s a label, as there always is. One of the others is for dinner.', 'There’s something small on the floor of it, near the post. And there’s something written on the wood itself, up above the label.', 'The label, on the left. The rice, in front of the post. And the pencil, in the middle, near the top.'],
      solve: { do: 'set:seen_pencil clue:c_pencil', say: '“New strings, Oct. 1912. I can’t tell if it’s in tune. Ask somebody.”\nThat’s last month. It’s a clear upright hand, and it doesn’t join its letters up any more than it has to. You’ve got a letter in that hand in your own pocket.\nSomebody’s been looking after this fiddle; somebody who knows exactly how it’s done. And they can’t tell if it’s in tune.\nTell the second violin. And then find out who else has got that writing. Mr. Crisp keeps everything that anybody’s ever sent him, on a spike.' } },
    sum: { title: 'Mr. Dovey’s sum', can: 'isB', worth: 25, spec: { kind: 'answer', type: 'number', title: 'Mr. Dovey’s sum', w: 340, h: 214, svg: envelopeSvg(), prompt: 'He’s never been able to finish it. He’s done it every night for twenty-one years, and every night he gets as far as the line, and stops. So you do it. It’s only adding up.', ask: 'How many pounds were there to spare?', unit: 'pounds', max: 999, answer: 29, doneText: 'Twenty-nine pounds to spare',
        near: { 139: 'That’s everything that was on it. And what would it have stood?', 168: 'That’s what it had stood. And how much was on it?', 13: 'There are fourteen pounds to a stone.', 37: 'There are only fourteen pounds to a stone.', 2: 'Two stone, yes, and something over. He’d like it in pounds.', 3: 'Three stone, less thirteen pounds. He’d like it in pounds.' } },
      hints: ['Add up what was on it. Then see how much less that is than what the wedge had stood for an hour.', 'Eight stone four, and nine, and one, and thirteen. That’s eight stone and twenty-seven pounds, or nine stone thirteen.', 'Nine stone thirteen is 139 pounds. Twelve stone is 168.'],
      solve: { do: 'run:sum_done', say: '“Twenty-nine pounds,” you say. “There were twenty-nine pounds to *spare*. It would have held her, and the cat.”\nHe looks at the envelope. He looks at it as if it were in Greek.\n@dovey: But it didn’t.\n“No,” you say. “So something *else* happened.”' } },
    echo: { title: 'What the viola had', can: 'isC', worth: 20, spec: { kind: 'sequence', title: 'What the viola had', prompt: 'He never could hear it, from where he sat. Nobody ever can. He starts the tune again, out there in the rain, and nods at you: and you find that you’ve got something to put under it.', demo: true, tempo: 0.5, voice: 'bow', doneText: 'So that’s what it was',
        pads: [{ id: 'd', label: 'D', note: 'D4' }, { id: 'e', label: 'E', note: 'E4' }, { id: 'f', label: 'F', note: 'F4' }, { id: 'a', label: 'A', note: 'A4' }], answer: ['a', 'e', 'a', 'f', 'a', 'e', 'd'] },
      hints: ['Have it played to you first. It’s his tune, standing on its head: when he goes up, you go down.', 'It comes home to the A, just as his does: every other note, for the first five.', 'A, E, A, F, A, E, D.'],
      solve: { do: 'run:tin_given' } },
    hand: { title: 'The spike', can: 'isD', worth: 30, spec: { kind: 'pick', title: 'The spike', count: 3, cols: 2, wide: true, score: false, answer: ['hire', 'wet', 'bill'], prompt: 'Thirteen weeks of other people’s handwriting. You’ve got a letter in your pocket, and you hold it up next to them, one at a time. Look at the sevens. Look at whether the letters hold hands. Which three are hers?', doneText: 'The same hand',
        items: [{ id: 'coal', label: 'The coal man', glyph: noteCard(['7 tons, best', 'steam coal'], 'lean') }, { id: 'hire', label: 'The letter that hired the house', glyph: noteCard(['For the 3rd,', 'from 7.'], 'ada') }, { id: 'seals', label: 'Herrings, for the performing seals', glyph: noteCard(['7 herrings', 'for the seals'], 'shaky', '#f4efe2') }, { id: 'wet', label: 'A card, off the front stairs', glyph: noteCard(['WET FLOOR', '7 steps'], 'ada', '#f4efe2') },
          { id: 'stout', label: 'Aldwinkle’s, about the stout', glyph: noteCard(['7 casks,', 'returned'], 'round') }, { id: 'bill', label: 'The cleaner’s bill', glyph: noteCard(['Cleaning,', '7 nights'], 'ada') }, { id: 'era', label: 'The Era, for an advertisement', glyph: noteCard(['17 lines in', 'The Era'], 'back') }] },
      hints: ['She learned to write abroad: she puts a little bar through her sevens.', 'The coal man bars his sevens, too. But he’s in a hurry, and all his letters lean over and hold on to each other. Hers stand up straight, and each one stands by itself.', 'The letter that hired the house; the card off the front stairs; and the cleaner’s bill.'],
      solve: { do: 'run:hand_done', say: 'You lay the three of them side by side, on Mr. Crisp’s blotter, and your own letter next to them.\nThe one that hired the house. The one that says WET FLOOR. And the one that says, *Cleaning, 7 nights, 7s. E. Reeve, Mrs.*\nThey’re all the same person. And you’ve walked around her bucket four times.' } },
    minute: { title: '10.43', can: 'isA', worth: 50, spec: { kind: 'order', title: '10.43', seed: 'minute', score: false, prompt: 'There are eight things that happened between bar 109 and the end, and not one of you has got more than three of them. Ask what came before what. Then put them in order, with the first of them at the top.', doneText: 'One minute, all of it',
        items: [{ id: 'match', label: 'The bass strikes a match, and goes down' }, { id: 'lands', label: 'The iron lands, and blows the candles out' }, { id: 'up', label: 'The bass gets up from his chair' }, { id: 'claps', label: 'One man claps' }, { id: 'page', label: 'The first violin turns the page: there isn’t one' }, { id: 'falls', label: 'The wedge; and the lid; and she falls' }, { id: 'gas', label: 'The gas goes, a light to a bar' }, { id: 'go', label: 'Mr. Cole lets go the iron' }],
        answer: ['up', 'gas', 'page', 'go', 'lands', 'falls', 'claps', 'match'] },
      hints: ['You’ve read what the bass did: he got up, and *then* the gas went. And the last thing he did was to strike a match.', 'The first violin tells the viola that it was dark before he turned the page. Mr. Cole waited for the lights *and* the band. And the two noises that the viola heard were the iron, and then the lid.', 'The bass gets up. The gas goes. The page isn’t there. Mr. Cole lets go. The iron lands. She falls. One man claps. The bass strikes a match.'],
      solve: { do: 'sfx:hush clue:c_minute', all: 'You read it out to each other, in order, a line at a time; and it’s very quiet when you’ve got to the end.\nIf there’d been a page, they’d have gone on playing, by candle. If they’d gone on playing, Mr. Cole would never have let go. If the iron hadn’t come down, it wouldn’t have shaken out the wedge, or blown out the candles; and she’d have turned the page over, and finished.\nFour people. Each of them did one small thing, and never mentioned it. And somebody in the best seat in the house clapped.\nOne more movement. Look in your *part*.' } },
    m3_a: { title: 'Presto: the first violin’s wrong note', can: 'isA', worth: 30, spec: movement('a', 3), hints: ['A note on the top line comes down on the bottom line. A note on the *middle* line comes down exactly where it was.', 'It’s at the beginning of the lower line.', 'The second note on the lower line.'],
      solve: { do: 'sfx:note', say: 'The second note. On the bank, it’s on the middle line; so in the water it ought to be on the middle line as well. It’s one line too high.\nWhat’s *printed* is a D.\nTell {D}. The cello’s got the pencil.' } },
    m3_b: { title: 'Presto: the second violin’s wrong note', can: 'isB', worth: 30, spec: movement('b', 3), hints: ['A note on the top line comes down on the bottom line, and the other way about. Take them in pairs, one over the other.', 'It’s in the first half of the lower line.', 'The third note on the lower line.'],
      solve: { do: 'sfx:note', say: 'The third note. On the bank, it’s right down on the bottom line; so in the water it ought to be up on the top one. It stops just short of it.\nWhat’s *printed* is an E.\nTell {D}. The cello’s got the pencil.' } },
    m3_c: { title: 'Presto: the viola’s wrong note', can: 'isC', worth: 30, spec: movement('c', 3), hints: ['A note on the top line comes down on the bottom line, and the other way about. Take them in pairs, one over the other.', 'It’s in the first half of the lower line.', 'The third note on the lower line.'],
      solve: { do: 'sfx:note', say: 'The third note. On the bank, it’s in the top space; so in the water it ought to be in the bottom one. It’s a step too high.\nWhat’s *printed* is an A.\nTell {D}. The cello’s got the pencil.' } },
    m3_d: { title: 'Presto: the cello’s wrong note', can: 'isD', worth: 30, spec: movement('d', 3), hints: ['A note on the top line comes down on the bottom line, and the other way about. Take them in pairs, one over the other.', 'It’s at the beginning of the lower line.', 'The second note on the lower line.'],
      solve: { do: 'sfx:note', say: 'The second note. On the bank, it’s in the bottom space; so in the water it ought to be in the top one. It’s a step too low.\nWhat’s *printed* is an F.\nYou’ve got the pencil. Ask the other three for theirs, from the top, and look at your *card*.' } },
    word3: { title: 'The last four letters', can: 'isD', worth: 30, spec: { kind: 'keys', title: 'The last four letters', min: 4, max: 4, answer: 'deaf', checkLabel: 'That’s what it says', prompt: 'The third movement. One letter from each of you: first violin, second violin, viola, cello.', ask: 'What does it say?', doneText: 'DEAF', failText: 'That isn’t a word. Ask for them again, from the top.', near: { dead: 'No. It’s what you’ve all been afraid of, and it isn’t that. Look at your own note again.', dean: 'There’s no N in music. Look at your own note again.', fade: 'They’re the right four. Take them from the top.' } },
      hints: ['Ask for them from the top: first violin, second violin, viola. The last one’s yours.', 'First violin, D. Second violin, E. Viola, A.', 'D, E, A, F.'],
      solve: { do: 'sfx:reveal', all: { D: 'You write it on the back of the card, and you hold it up; you don’t say it, and you couldn’t have told them why.\nDEAF.\nThere’s Mr. Cole’s left ear. But that was a sandbag, in ’97; and these were printed in ’93.\nWho’s been in this house all night, and hasn’t once turned around? {B}’s got the pencil.', B: '{D} writes it on the back of the card, and holds it up, and doesn’t say it.\nDEAF.\nHEAD; CAGE; DEAF. It’s what happened to her. She’s told you where to look, and what she fell through, and what it did.\nSomebody’s put the pencil in your hand. Look at your *card*.', any: '{D} writes it on the back of the card, and holds it up, and doesn’t say it.\nDEAF.\nThere’s Mr. Cole’s left ear. But that was a sandbag, in ’97; and these were printed in ’93.\nWho’s been in this house all night, and hasn’t once turned around? {B}’s got the pencil.' } } },
    who: { title: 'Who’s listening', can: 'isB', worth: 30, spec: { kind: 'deduce', title: 'Who’s listening', seed: 'who', prompt: 'It’s your chair. You ought to be the one who says it. They’ve all got a piece of it: what’s under Mr. Plum’s thumb; whose writing it is; what happened when the stands went over.', cats: { who: ['Who', 'who?'], whom: ['How she went', 'how?'], when: ['When', 'when?'], what: ['What she carried', 'what?'], did: ['What she did', 'did what?'], why: ['Why', 'why?'] },
        lines: ['Miss Cade went out by the stage door at 10.55, {whom}.', 'She came in by it again on {when}, and nobody knew her, because she’d got a {what}.', 'When four music stands went over, she {did}, because {why}.', 'The second violin is {who}.'],
        blanks: { whom: { t: 'whom', a: 'reeve' }, when: { t: 'when', a: 'aug' }, what: { t: 'what', a: 'bucket' }, did: { t: 'did', a: 'never' }, why: { t: 'why', a: 'deaf' }, who: { t: 'who', a: 'char' } },
        words: [{ id: 'reeve', t: 'whom', text: 'with Mr. Reeve' }, { id: 'alone', t: 'whom', text: 'by herself' }, { id: 'hal', t: 'whom', text: 'with Mr. Hallett' }, { id: 'aug', t: 'when', text: 'August 6, 1912' }, { id: 'nov', t: 'when', text: 'November 1, 1891' }, { id: 'ton', t: 'when', text: 'tonight' }, { id: 'bucket', t: 'what', text: 'bucket' }, { id: 'veil', t: 'what', text: 'veil' }, { id: 'tick', t: 'what', text: 'ticket' }, { id: 'never', t: 'did', text: 'never turned around' }, { id: 'ran', t: 'did', text: 'ran away' }, { id: 'cried', t: 'did', text: 'cried out' }, { id: 'deaf', t: 'why', text: 'she can’t hear' }, { id: 'proud', t: 'why', text: 'she’s too proud' }, { id: 'hide', t: 'why', text: 'she was hiding' }, { id: 'char', t: 'who', text: 'the charwoman' }, { id: 'ghost', t: 'who', text: 'a ghost' }, { id: 'pringle', t: 'who', text: 'Mrs. Pringle' }], doneText: 'There she is' },
      hints: ['Ask the first violin what Mr. Plum had under his thumb. Ask the cello whose the handwriting was.', 'Out at 10.55, with Mr. Reeve, in 1891; and in on August 6, 1912. “E. Reeve, Mrs.,” is what she signs the bill.', 'With Mr. Reeve. August 6, 1912. A bucket. She never turned around: she can’t hear. She’s the charwoman.'],
      solve: { do: 'run:who_done' } },

    // ---------------------------------------------------------------- twenty past ten: all
    four: { title: 'How many of you', can: 'isC', worth: 35, spec: { kind: 'deduce', title: 'How many of you', seed: 'four', prompt: 'She’s got as far as two. She’s thought for twenty-one years that it was two. Write it down for her, as plainly as you can: one line to a person. She’ll read it over your arm.', cats: { what: ['What they did', 'did what?'], why: ['What for', 'why?'], how: ['How many', 'how many?'] },
        lines: ['Mr. Ormerod {wa}, for {ya}.', 'Mr. Reeve {wb}, for {yb}.', 'Mr. Dovey {wc}, for {yc}.', 'Mr. Cole {wd}, for {yd}.', 'If you take away {n} of them, nobody falls.'],
        blanks: { wa: { t: 'what', a: 'page' }, ya: { t: 'why', a: 'p20' }, wb: { t: 'what', a: 'gas' }, yb: { t: 'why', a: 'p5' }, wc: { t: 'what', a: 'bolts' }, yc: { t: 'why', a: 'flowers' }, wd: { t: 'what', a: 'iron' }, yd: { t: 'why', a: 'orders' }, n: { t: 'how', a: 'any' } },
        words: [{ id: 'page', t: 'what', text: 'took the last page' }, { id: 'gas', t: 'what', text: 'turned out the gas' }, { id: 'bolts', t: 'what', text: 'drew two bolts' }, { id: 'iron', t: 'what', text: 'let down the iron' }, { id: 'push', t: 'what', text: 'pushed her' }, { id: 'p20', t: 'why', text: 'twenty pounds' }, { id: 'p5', t: 'why', text: 'five pounds' }, { id: 'flowers', t: 'why', text: 'a surprise, with flowers' }, { id: 'orders', t: 'why', text: 'a standing order' }, { id: 'spite', t: 'why', text: 'spite' }, { id: 'any', t: 'how', text: 'any one' }, { id: 'all', t: 'how', text: 'all four' }, { id: 'two', t: 'how', text: 'at least two' }], doneText: 'FOUR' },
      hints: ['You’ve each been told one of them. Ask for them, from the top.', 'Mr. Ormerod had twenty pounds, for the page. Mr. Reeve had five, for the gas. The other two weren’t paid at all.', 'The page, for twenty pounds. The gas, for five. The bolts, for a surprise, with flowers. The iron, for a standing order. Take away any one of them, and nobody falls.'],
      solve: { do: 'run:four_told' } },
    page_a: { title: 'The last page: the first violin', can: 'isA held:strips_a', worth: 30, spec: strips('a'), hints: ['Bar 116 ends on the second line from the bottom. Which of the strips *begins* on the second line?', 'Then look at where that one ends, and find the one that begins there; and so on down. There’s only ever one.', 'There’s one strip that ends in the third gap, and nobody begins there. That one’s last.'],
      solve: { do: 'sfx:paper', say: 'Seven bars, one after another, for the first time since he cut them up in a cloakroom with a penknife. And then a cut edge, where there ought to have been an eighth.\nPlay it? Not yet. There’s one note to come. Look at the end of your *strips*.' } },
    page_b: { title: 'The last page: the second violin', can: 'isB held:strips_b', worth: 30, spec: strips('b'), hints: ['Bar 116 ends on the middle line. Which of the strips *begins* on the middle line?', 'Then look at where that one ends, and find the one that begins there; and so on down. There’s only ever one.', 'There’s one strip that ends in the second gap from the bottom, and nobody begins there. That one’s last.'],
      solve: { do: 'sfx:paper', say: 'Seven bars. It’s hers; it’s what was on this stand, in this chair, face down, when the lights went; and she’s standing next to you, looking at it upside down.\nAnd then a cut edge, where there ought to have been an eighth. Look at the end of your *strips*.' } },
    page_c: { title: 'The last page: the viola', can: 'isC held:strips_c', worth: 30, spec: strips('c'), hints: ['Bar 116 ends in the second gap from the bottom. Which of the strips *begins* there?', 'Then look at where that one ends, and find the one that begins there; and so on down. There’s only ever one.', 'There’s one strip that ends in the third gap, and nobody begins there. That one’s last.'],
      solve: { do: 'sfx:paper', say: 'Seven bars. There’s a *tune* in it. The viola’s got the tune. It goes on for the whole of the last page, and nobody’s ever been told.\nAnd then a cut edge, where there ought to have been an eighth bar. Look at the end of your *strips*.' } },
    page_d: { title: 'The last page: the cello', can: 'isD held:strips_d', worth: 30, spec: strips('d'), hints: ['Bar 116 ends on the fourth line from the bottom. Which of the strips *begins* there?', 'Then look at where that one ends, and find the one that begins there; and so on down. There’s only ever one.', 'There’s one strip that ends in the third gap, and nobody begins there. That one’s last.'],
      solve: { do: 'sfx:paper', say: 'Seven bars; so the cello comes *back*. It’s had eight bars’ rest, and then it’s the one that the other three have been waiting for. He’d have been so pleased. He’d got up, and missed it.\nAnd then a cut edge, where there ought to have been an eighth bar. Look at the end of your *strips*.' } },
    last_a: { title: 'The first violin’s last note', can: 'isA', worth: 10, spec: lastNote('a'), hints: ['Where does bar 123 end? Bar 124 begins in the same place.', 'It’s in a gap. Count the gaps from the bottom: F, A, and then?', 'It’s a C.'], solve: { do: 'sfx:note', say: 'A C. It’s such an ordinary note to have burned.' } },
    last_b: { title: 'The second violin’s last note', can: 'isB', worth: 10, spec: lastNote('b'), hints: ['Where does bar 123 end? Bar 124 begins in the same place.', 'It’s in a gap. Count the gaps from the bottom: F, and then?', 'It’s an A.'], solve: { do: 'sfx:note', say: 'An A. It’s the note that everybody tuned to.' } },
    last_c: { title: 'The viola’s last note', can: 'isC', worth: 10, spec: lastNote('c'), hints: ['Where does bar 123 end? Bar 124 begins in the same place.', 'It’s in a gap. The viola’s gaps, from the bottom, are G, B, and then?', 'It’s a D.'], solve: { do: 'sfx:note', say: 'A D. It’s an open string. You hardly have to do anything.' } },
    last_d: { title: 'The cello’s last note', can: 'isD', worth: 10, spec: lastNote('d'), hints: ['Where does bar 123 end? Bar 124 begins in the same place.', 'It’s in a gap. The bass gaps, from the bottom, are A, C, and then?', 'It’s an E.'], solve: { do: 'sfx:note', say: 'An E. And you’ve got the end of the tune, after all.' } }
  };
  // ================================================================ WHAT HAPPENS IN BETWEEN
  var NOTE = { A: 'c', B: 'a', C: 'd', D: 'e' };
  function low(x) { return x.toLowerCase(); }
  function here4(ctx) { return ctx.S.lanes.filter(function (x) { return ctx.S.p[x].joined; }); }
  // Who sees which of the five lights go: the rooms from which you can, and what you see.
  var LIGHTS = {
    1: { rooms: ['stage', 'fly_floor'], name: 'battens', see: 'Over your head, a long way up, a whole row of lights sinks down to blue, and then comes back. That’s the row *above* the stage.' },
    3: { rooms: ['apron', 'stalls', 'circle', 'gallery', 'box_ps', 'box_op'], name: 'float', see: 'The row of little flames along the front of the stage sinks right down, from one end to the other, and goes blue, and then comes up again. That’s the *footlights*.' },
    4: { rooms: ['stage', 'dock'], name: 'wings', see: 'On both sides of you at once, behind the edges of things, it gets dark; and then it’s light again. That’s the lights at the *sides*.' },
    5: { rooms: ['apron', 'stalls', 'circle', 'gallery', 'box_ps', 'box_op'], name: 'house', see: 'All the gas in the house goes down together: under the circle, under the gallery, all the way around; and then up again. For a moment nine hundred seats weren’t there. That’s the *house*.' }
  };
  function tap(n) {
    return [{ if: '!ch=2', say: 'You take your hand away again. It isn’t your gas.' }, { if: '!two', say: 'You’ve got your hand on it, and then you think of who’d be left standing in the dark. Wait until they’re all sitting down. Then there’ll be somebody to tell you what went.' }, { if: '!isD', say: 'You’d better leave that to the cello. Somebody has got to stay out there, and say what they see.' },
      { then: function (ctx) {
        var L = LIGHTS[n], F = ctx.S.flags;
        ctx.act('sfx:creak');
        if (n === 2) { ctx.say('You turn it down. The little blue light in front of your nose shrinks to a bead, and everything in the prompt corner goes with it. You can’t see the taps. You can’t see your own hand on one. You turn it up again, fairly quickly.\n“What was that?” says {A}. “I didn’t see anything.”\nNo. That one’s only for whoever’s standing here. It’s the *pilot*.'); F.tap2 = 1; return; }
        var saw = here4(ctx).filter(function (x) { return x !== 'D' && L.rooms.indexOf(ctx.S.p[x].room) >= 0; });
        if (!saw.length) { ctx.say('You turn it down, and count three, and turn it up again. Nothing’s changed that you can see from here; and nobody says a word. If something went out, then it was somewhere that none of them’s looking at.\nYou might call them back to their chairs.'); return; }
        ctx.say('You turn tap ' + n + ' down, and count three, and turn it up again. You can’t see a thing from here. But somebody out there says “*Oh*.” Ask them what it was, and write it down: tap ' + n + '.');
        saw.forEach(function (x) { ctx.to(x, L.see + '\n“Well?” says {D}’s voice. “What was *that* one?”'); });
        F['tap' + n] = 1;
      } }];
  }

  // The Quartet, as far as it goes. Each of the four hears a different evening.
  var CONCERT = {
    A: 'You breathe in. It’s the only thing that a first violin is really for. Three strangers breathe in with you; and then it’s going.\nYou’ve known it since you were a child, and you’ve never once been through it with three people who were *listening*. The Allegro goes up its stairs, a step at a time. The Andante goes out, and comes home by the same road. The Presto’s all heels. There’s that wrong note in the Allegro, in your own part, which you always change. There’s another in the Andante, and there’s one in the Presto. You change them. You don’t mention it. You’ve *written* to the publisher.\nAt bar 109 the light begins to go, as it’s meant to. The row along the front; the house; the lights overhead; the sides. At the end of bar 116 there’s nothing left but eight candles; and you stop. You’ve always loved that. It’s like a hand being taken away.\nOut in the street, in the rain, there’s a fiddle that’s been playing the same thing as you have, on the same beat. It stops about one breath after you do.',
    B: 'You come in after. Nobody ever notices a second violin until it isn’t there.\nYou’d been ready for it to be bad. You’d got a face prepared. And it’s *good*: it’s so good, and so soon, that the four of you keep stealing looks at each other, like people who’ve been left alone in a cake shop. There are three places where your part’s misprinted, one to a movement. You change them as you go. It doesn’t seem to be the moment to say so.\nYou’ve got three bars’ rest, near the end, when the lights have begun to go; and you look up. There’s a box on each side of the gold arch, with its curtains drawn back. In the nearer of them there’s a small red spark, at about the height of somebody’s mouth. It gets brighter. It goes dull.\nYou count. You come in. At the end of bar 116 there’s nothing left but eight candles; and everybody stops.',
    C: 'You’re in the middle of it. That’s where a viola lives. And from the middle of it, for once, you can hear the whole thing standing up by itself, with nobody holding on.\nThere’s a wrong note in each of the movements, of course. It’ll only be the viola’s. It always is.\nYou’ve got six bars’ rest, near the end, and nothing to do in them but listen. There’s somebody underneath you. He’s walking up and down, below the boards, exactly in time. He gets to the end of something, and turns, and walks back. It’s about as long as a band room.\nYou count. You come in. The light’s going, a row at a time; and at the end of bar 116 there’s nothing left but eight candles, and everybody stops.\nSo does he.',
    D: 'It goes down through the spike, and along the boards, and comes back up through the chair. It’s the best room that you’ve ever played in. You’d like to tell somebody. You’d like to tell your own cello.\nThere are three misprints in your part, one to a movement; you’ve had them ringed in red, at home, since you were twenty. Nobody else seems to be having any trouble.\nThen it’s bar 109, and you’ve finished. That’s the cello’s lot: eight bars’ rest, and it stops without you. So you put your bow on your knee, and watch the lights go. You can see into the prompt corner from here. There ought to be a man in there, with a watch, seeing to the taps. There isn’t. There’s only a charwoman, giving the brass a rub with her cloth. You hope that she won’t lean on anything.\nThe front. The house. Overhead. The sides. Then there’s nothing left but eight candles; and the other three stop.'
  };
  var DROP = 'It’s very quiet. It’s the sort of quiet that people used to pay for.\nAnd then there’s a wind, straight down, out of nowhere, like being leaned over; and the candles go out, all eight of them, at once. Something’s coming. You don’t hear it so much as you feel it in your teeth. It comes down through the middle of you, between the two violins and the other two, quite slowly, with enormous tact; and it *touches*.\nNobody breathes.\nThen somebody, somewhere, brings the gas up again, a row at a time. You’ve still got your bow in your hand. And there’s a card on your stand, leaning against the candlestick. It wasn’t there before.';

  S.scripts = {
    // ---------------------------------------------------------------- the chair
    sit: [
      { if: 'ch=0 !me.sat isA', do: 'puzzle:tune_a', say: 'You pick up the violin, and sit. The chair creaks, once, and then it holds its tongue. Nobody’s said anything; but there’s a way that people look at the first chair, as if it were going to tell them what to do.\nYou’d better see if you’re in tune.' },
      { if: 'ch=0 !me.sat isB', do: 'puzzle:tune_b', say: 'You pick up the violin, and sit. It’s the same as the other three chairs; but it doesn’t stand quite still. You find yourself putting your feet down with some care.\nYou’d better see if you’re in tune.' },
      { if: 'ch=0 !me.sat isC', do: 'puzzle:tune_c', say: 'You pick up the viola, and sit: with a violin on the one side of you and a cello on the other, like the filling in something.\nYou’d better see if you’re in tune.' },
      { if: 'ch=0 !me.sat isD', do: 'puzzle:tune_d', say: 'You pick up a cello that isn’t yours, and sit, and get your knees around it, and feel about with the spike for somewhere that it won’t slip. There’s a hole in the boards already. It’s exactly where you want it.\nYou’d better see if you’re in tune.' },
      { if: 'ch=0 all.sat joined:all isA', say: 'You’re all down; and the other three are looking at the end of your bow. (*Play*.)' },
      { if: 'ch=0 all.sat joined:all', say: 'You’re all down. Everybody’s looking at the end of {A}’s bow.' },
      { if: 'ch=0', say: 'You’re down, and you’re in tune. You’re only waiting for the others. It’s a good chair to wait in.' },

      { if: 'ch=1 one', say: 'You’re sitting. There’s a card on your stand. (*Read the card*.)' },
      { if: 'ch=1 me.sat1', say: 'You’re sitting. They’ll come. You can talk to them from here: an empty house carries.' },
      { if: 'ch=1 me.found1 isA', do: 'pset:sat1 sfx:creak', say: 'You sit down in Felix Ormerod’s chair. There’s nothing the matter with it. You find that you’d been hoping it was going to have been somebody else’s.' },
      { if: 'ch=1 me.found1 isB', do: 'pset:sat1 sfx:creak', say: 'You sit down in Ada Cade’s chair, and put your feet where she’ll have put hers. Seven notes; and a date that’s nine months too early. It isn’t in any of the books.' },
      { if: 'ch=1 held:adacase case_open isC', do: 'pset:sat1 sfx:creak', say: 'You sit down in Arthur Dovey’s chair, with somebody’s violin case on your knees. You don’t quite like to put it on the floor.' },
      { if: 'ch=1 me.found1 isD', do: 'pset:sat1 sfx:creak', say: 'You sit down in Edmund Reeve’s chair, and look up. Three tons; eleven seconds. You’ve got two things to tell them, and you can’t decide which of them’s worse.' },
      { if: 'ch=1 isA', say: 'You sit down. You’ve got nothing to tell anybody. You don’t know who had this chair; you only know that they left it a bit low. So you get up again.\nThere’s that fiddle, out in the street. Whoever it is, he knows this tune a good deal better than he’s got any need to.' },
      { if: 'ch=1 isB', say: 'You sit down. You’ve got nothing to tell anybody. You don’t know who had this chair. So you get up again.\nThere was a stout man leaning over the rail of the circle, with a yellow light behind him. It’s his theater. He’ll know who’s sat in it.' },
      { if: 'ch=1 isC', say: 'You sit down. You’ve got nothing to tell anybody. You don’t know who had this chair. So you get up again.\nThere’s somebody downstairs who walks up and down in time. He holds his left shoulder a little higher than his right. You’d know a viola player anywhere.' },
      { if: 'ch=1', say: 'You sit down. You’ve got nothing to tell anybody. You don’t know who had this chair. So you get up again.\nThe old man in the hatch will know. He’s got everybody down in a book.' },

      { if: 'ch=2 two', say: 'You’re sitting. Everybody’s where they ought to be. It’s the cello who’s got something to do.' },
      { if: 'ch=2 me.sat2', say: 'You’re sitting. They’ll come. You can talk to them from here.' },
      { if: 'ch=2 isA solved:tells', do: 'pset:sat2 sfx:creak', say: 'You sit down. He’s the most charming man that you’ve met all year. You wouldn’t lend him a pencil.' },
      { if: 'ch=2 isB me.read_prog', do: 'pset:sat2 sfx:creak', say: 'You sit down, and you keep hold of the program. *F. looks at his watch, & smiles.* Mr. Hallett thought what a nice thing that was to have noticed.' },
      { if: 'ch=2 isC solved:chalk', do: 'pset:sat2 sfx:creak', say: 'You sit down. Your own chair’s on good solid boards. You’ve checked. You’d like to be able to say as much for everybody’s.' },
      { if: 'ch=2 isD held:lightcard plan_sent', do: 'pset:sat2 sfx:creak', say: 'You sit down, with the card in your hand. *Be back in your chair before they strike a light.* It’s nine steps. You counted them, this time.' },
      { if: 'ch=2 isA fx6', say: 'You sit down. You’ve asked him all you can think of; and it’s only half of it. {B} was watching his hands. It’s on the back of your card. (*Read the card*.)' },
      { if: 'ch=2 isA', say: 'You sit down, and you can feel somebody looking at the top of your head. He did ask. He’s up there, on the right. (*Get up, and go through the stalls*.)' },
      { if: 'ch=2 isB me.peering', say: 'You sit down. You’ve seen what his hands do. But there was something about that other box: about the cushion. It was Mr. Hallett’s.' },
      { if: 'ch=2 isB', say: 'You sit down. All you can see from here is stalls. You want to be straight across from him, and you want something to see him with.' },
      { if: 'ch=2 isC has:plan', say: 'You sit down, with a roll of tracing paper. It’s the floor, drawn from above. Well, you’re above it. It’s no use to anybody up here.' },
      { if: 'ch=2 isC', say: 'You sit down; and then you find that you can’t. It’s a floor that’s made of lids. You’d like to go down, and have a look at it from the other side.' },
      { if: 'ch=2 isD held:lightcard', say: 'You sit down. You’ve got the order that the lights went in. But nobody’s yet found out where the chairs stood; and you’ll bet that Ignatius never threw away a plan in his life.' },
      { if: 'ch=2', say: 'You sit down. From here it’s nine steps to the prompt corner. You’ve just counted them, without meaning to. So you get up again.' },

      { if: 'ch=3 three', say: 'You’re sitting. It isn’t your chair. You’ve begun to get used to it.' },
      { if: 'ch=3 me.sat3', say: 'You’re sitting. They’ll come. They’ve got a good deal to carry.' },
      { if: 'ch=3 isA thumb cole_told', do: 'pset:sat3 sfx:creak', say: 'You sit down in the cello’s chair, and lay the old part on the stand, with its eight empty bars that aren’t empty. You don’t suppose that anybody’s ever listened to them so hard.' },
      { if: 'ch=3 isB dovey_told dovey_heard', do: 'pset:sat3 sfx:creak', say: 'You sit down in the viola’s chair, in the middle, where he sat. It’s twenty-nine pounds to the good; and there were two noises.' },
      { if: 'ch=3 isC felix_told penny_told', do: 'pset:sat3 sfx:creak', say: 'You sit down in the first chair, with a tobacco tin on your knee. Nobody would *believe* you.' },
      { if: 'ch=3 isD solved:hand', do: 'pset:sat3 sfx:creak', say: 'You sit down in the second violin’s chair. You’ve got no proof at all that it’s hers. It’s only that you’d very much like to stand up again, and offer it to somebody.' },
      { if: 'ch=3 isA', say: 'You sit down in the cello’s chair, and you don’t know what to do with your knees. You haven’t finished. What’s been left in the thing? And who ought to see it?' },
      { if: 'ch=3 isB', say: 'You sit down in the viola’s chair. It’s very odd to have people on both sides. But you haven’t finished. What’s been left in the thing? And who left it?' },
      { if: 'ch=3 isC felix_told', say: 'You sit down in the first chair, with a tobacco tin; and then you think of his case, out there on the sidewalk, and all those clean pennies. Somebody’s been polishing them. You never asked him who.' },
      { if: 'ch=3 isC', say: 'You sit down in the first chair. Everybody looks at you. You get up again. You haven’t finished, in any case. What’s been left in the thing? And who left it?' },
      { if: 'ch=3', say: 'You sit down in the second chair. It rocks. You get up again. You haven’t finished, in any case. What’s been left in the thing? And who did it?' },

      { if: 'ch>=4 ada isB', say: 'She’s in it. You stand just behind her, a little to the left, where she can feel you breathe.' },
      { if: 'ch>=4 told', say: 'You’re sitting. Your hands are cold.' },
      { if: 'ch>=4', say: 'You can’t sit. Nobody can. You’re all four standing in a row.' },
      { say: 'You sit down.' }
    ],
    tuneup: [
      { if: 'ch=0 isA !solved:tune_a', do: 'puzzle:tune_a' }, { if: 'ch=0 isB !solved:tune_b', do: 'puzzle:tune_b' }, { if: 'ch=0 isC !solved:tune_c', do: 'puzzle:tune_c' }, { if: 'ch=0 isD !solved:tune_d', do: 'puzzle:tune_d' },
      { if: 'ch=3', say: 'You don’t like to. It’s not your instrument, and it’s in tune.' },
      { say: 'It’s in tune. It’s everything else that isn’t.' }
    ],
    readcard: S.items.card_a.desc,

    // ---------------------------------------------------------------- playing
    play: [
      { if: 'chosen isA !n_a', do: 'run:last_note' }, { if: 'chosen isB n_a !n_b', do: 'run:last_note' }, { if: 'chosen isC n_b !n_c', do: 'run:last_note' }, { if: 'chosen isD n_c !n_d', do: 'run:last_note' },
      { if: 'chosen isA', say: 'You’re holding it. You’ve only got to go on holding it.' }, { if: 'chosen isB n_b', say: 'She’s holding it. You can feel it, through the cloth of her sleeve.' }, { if: 'chosen isC n_c', say: 'You’re holding it. You’ve only got to go on holding it.' },
      { if: 'chosen', say: 'Not yet. From the top.' },
      { if: 'ch=0 isA all.sat joined:all', do: 'run:concert' },
      { if: 'ch=0 isA me.sat', say: 'You lift your bow; and then you put it down again. They’re not all in their chairs. You can’t begin a quartet with three people, or with two.' },
      { if: 'ch=0 me.sat all.sat joined:all', say: 'You don’t start it. {A} starts it. That’s the whole point of {A}.' },
      { if: 'ch=0 me.sat', say: 'You try a bar, very quietly. It doesn’t mean anything by itself. That’s what’s the matter with a second violin, or a viola, or a cello.' },
      { if: 'ch=0', say: 'You ought to sit down first. And then you ought to tune.' },
      { if: 'told', say: 'You’ve got it in front of you; and there’s one note short. Sort that out first.' },
      { if: 'ch>=4', say: 'Nobody’s got their hands free.' },
      { if: 'ch=3', say: 'You try a bar of it, on somebody else’s instrument. It’s like trying to sign their name.' },
      { say: 'You play a bar or two, by yourself. It isn’t a tune. It’s a quarter of one. From somewhere a good way off, somebody puts in the next note.' }
    ],
    concert: [{ then: function (ctx) {
      here4(ctx).forEach(function (x) { ctx.to(x, CONCERT[x]); });
      ctx.all(DROP);
      ctx.act('bsfx:whoosh set:iron hand:A:card_a hand:B:card_b hand:C:card_c hand:D:card_d move:A:apron move:B:apron move:C:stage move:D:stage ch:1');
    } }],

    // ---------------------------------------------------------------- the first errand
    felix_page: [{ if: 'page_taken', say: '@felix: I’ve said it once. I don’t know that I could do it again.' }, { do: 'set:page_taken pset:found1 clue:c_page_sold', say: 'You say it out loud: “Twenty pounds.”\nHe takes the fiddle down from under his chin. He does it as if it had got heavy.\n@felix: Yes.\n@felix: I took the last page. Only that. In the interval, off all four of the desks; I had them under my coat. There was a gentleman on the stairs, he’d an envelope. It was to be an *effect*, he said. It would get dark, and it’d stop, and everybody would go home with the end of it in their own heads. He said that it’d please her.\n@felix: So I got to the foot of bar 116; and I turned over; and there wasn’t a page. I’d *known* that there wouldn’t be! I’d got it in my pocket! And I sat there, with my hand out, in the dark, like a man who’s put his foot on a stair that isn’t there.\nThe rain comes down. He wipes his bow.\n@felix: That’s why it stops there. It’s not art. It’s me. I’ve never said that to anybody. I thought that it’d be longer.\nYou’ll have to tell the others. (Go back in, and sit in your chair.)' }],
    bust: [
      { if: 'held:title_page', say: 'There’s nothing in him now but a smell of plaster. You put his hat straight.' },
      { if: 'solved:word1 isC', do: 'give:title_page give:agreement clue:c_bust sfx:creak', say: 'You take off the hat. There’s a line around his wig, as fine as a hair; and the top of his head comes away in your hands, like the lid of a teapot.\n“Oh,” says Mr. Dovey, behind you. “Oh, she *didn’t*.”\nThere’s a roll of music paper in there, tied with a bit of violin string, and furred all over with plaster dust. It’s been six feet from his chair since 1891. He’s dusted it every Friday.\nIt’s a title page; and folded up inside it there’s half a sheet of somebody’s notepaper. You wipe your hands. Everybody’s waiting. (*Read the title page*. And then *read the agreement*.)' },
      { if: 'solved:word1', say: 'You’ve got hold of the hat. “That’s {C}’s, I think,” says somebody through the ceiling. They asked first.' },
      { say: 'You reach for the bowler.\n@dovey: I shouldn’t. He takes cold.\nAnd you’ve no reason to, when you come to think of it. You don’t know him well enough to take his hat off.' }
    ],

    // ---------------------------------------------------------------- the second
    slot: [
      { if: 'held:glasses', say: 'You’ve had your sixpenn’orth.' }, { if: 'ch<2', say: 'You’ve nothing that you want to look at, as yet.' },
      { if: 'has:sixpence', do: 'give:glasses sfx:coin', say: 'It goes in at the slot, and turns over, twice, and drops; and one of the arms lets go with a clang like a tram. You’ve got a pair of opera glasses.\nAnd then the sixpence comes out at the bottom, and rolls along the counter, and lies down in front of you. He’s never had the box mended. You put it back in your pocket. It’s hers; she may want it.' },
      { say: 'It wants a sixpence. You’ve got a shilling, and coppers. You say so, out loud, to nobody in particular; and the whole house hears it.' }
    ],
    peer: [
      { if: '!in:box_op', say: 'You have a look through them. Everything’s as near as your own hand, and there’s nothing in here that you’d wanted to be that near to. There’s a box straight across from *his*. It’s off the circle.' },
      { if: 'ch>=3', say: 'He’s still there. He’s looking at his own two hands, on the gilt, as if he’d been asked to identify them.' },
      { if: 'me.peering fx6', say: 'He’s by himself now. He has taken out the watch; and he isn’t looking at it. He’s only got it in his hand.' },
      { if: 'me.peering', say: 'You’ve got him. You don’t move. Whenever {A} asks him something, you’ll see what his hands think about it.' },
      { do: 'pset:peering', say: 'You rest your elbows on the velvet, and turn the little wheel; and there he is, as near as the other side of a table: a good white shirt front; a cigar, on a saucer; a watch chain. And two hands, lying along the gilt, below the edge, where he thinks that nobody can see them.\nYou can’t hear him from here. You won’t need to. Keep quite still; and have {A} ask him things. You’ll be told what you see.', them: { A: 'Across the way, in the other box, something catches the light: two small round somethings, side by side. {B}’s there.\nAsk him what you like, now. It’ll be *watched*.' } }
    ],
    get_key: [{ if: 'held:deskkey', say: '@barnaby: You’ve had it. Look: there’s a gap.' }, { do: 'give:deskkey sfx:key', say: '@barnaby: The prompt desk? There’s nothing in there, you know. Chalk. I only keep it locked because somebody once left half a pork pie in it over August.\nHe works it off the ring with his thumbnail. He’s never once asked what you’re all *doing*.\n@barnaby: You needn’t run down with it. Put it in the cash railway. It hasn’t had anything to carry for a week.\n(*Send the key to the cello*.)' }],
    drawer: [
      { if: 'held:lightcard', say: 'It’s open.' },
      { do: 'remove:deskkey give:lightcard sfx:unlock', say: 'It turns as if it had been oiled yesterday. Inside there’s a stub of blue chalk, and a whistle that nobody’s allowed to blow, and the dust of a great many peppermints.\nYou run your hand along the back of it, as you would along the back of any drawer; and there’s a card there, standing up on its edge, flat against the wood. You’d never have seen it. You’d have had to be putting one in.\nIt’s a gentleman’s visiting card, and somebody’s scratched out the gentleman. (*Read the card from the drawer*.)' }
    ],
    lay_plan: [
      { if: 'solved:chalk', say: 'You’ve done that. The second chair; the square lid. You’re not likely to forget it.' },
      { if: 'in:trap_room ch>=2 isC', do: 'puzzle:chalk', say: 'You climb up on the platform, and lie down on your back, and hold the tracing up against the underside of the stage, with its face to the boards. There’s a cross in each corner of it. And there are four crosses up there, in old blue chalk.' },
      { if: 'isC', say: 'You unroll it. Four circles; and a cross in each corner. It’s a floor, from above. It’s the *underneath* that you want it for. That’s in the trap room, where the lids are.' },
      { if: 'in:stage', say: 'You unroll it on the boards, and it rolls itself up again. The crosses ought to go on top of crosses; but they’ve scrubbed this floor for twenty-one years. They won’t have scrubbed the other side of it. (*Send the plan to the viola*.)' },
      { say: 'You unroll it, and it rolls itself up again. It wants a floor; or the other side of one. {C} has been under the stage. (*Send the plan to the viola*.)' }
    ],
    find_cage: [
      { if: 'cage_open', say: 'You’ve got them out far enough. You don’t want them all on top of you.' },
      { do: 'set:cage_open sfx:creak', say: 'You get your shoulder behind the last of them, and your foot against the wall, and you *walk* it out. Down comes the dust. There’s a moonlit garden, and then a street, and then a colonnade; and behind the colonnade there’s something made of iron, as big as a cab. Nobody’s seen it since they had a Queen.\nIt’s a cage. It’s the kind that comes up through a stage, with a ghost in it. There’s a name for it: a trap cage.\nIt’s full of something. (*Examine the old cage*.)',
        them: 'There’s a noise, from behind the stage, like somebody dragging a street.\n“I’ve *got* it,” says {D}, out of breath. “It’s in the dock. It’s been behind the scenery all the time.”' }
    ],
    search_cage: [{ do: 'give:cagecard give:hairpin clue:c_cage sfx:paper', say: 'You lean in over the side, and work your hand down. They’re so dry that they don’t so much move as sigh. Forty dozen. You’ll hear that number later on; you don’t know it yet. All you can think is that somebody must have *wanted* these to be here.\nIn the middle they’re crushed flat, in a long shape. It’s about as long as a person.\nYou untwist the card from the bars. And at the very bottom of the hollow your fingers close on something; and it’s a hairpin.\nYou stand there, for a bit.',
      them: '“They’re flowers,” says {D}’s voice. It’s changed. “It’s full of flowers. There’s a dent in them.”\nNobody asks what sort of a dent.' }],
    heave: [
      { if: '!heaving', say: 'It doesn’t so much as look down.' },
      { if: 'isA', do: 'hold:heave:a' }, { if: 'isB', do: 'hold:heave:b' }, { if: 'isC', do: 'hold:heave:c' }, { do: 'hold:heave:d' }
    ],

    // ---------------------------------------------------------------- the third
    cole_five: [
      { if: 'cole_told', say: '@ignatius: I’ve read it. I’ll not need to read it again.' },
      { do: 'set:cole_told clue:c_five', say: 'He holds it out at the end of his arm, under the lamp. His lips go. One. Two. Three. Four. Five.\n@ignatius: I counted them. I counted them going out. I thought: that’s the main, that is; that’s the main gone. I thought that it was the gas that had gone. It was a feller with his hand on a tap.\nHe gives it back. He’s looking over the rail, straight down.\n@ignatius: But that’s only the lights. I didn’t let go for the lights. They’d candles, down there. I could see the four of them, like the bottom of a well. I thought, if they go on playing, then it’s nothing. So I waited. And they *stopped*. They’d never stopped for anything.\n@ignatius: Then I let her go. She touched, and out went the candles, every one: that’s the wind off her. And then there was that other knock. Up through the ladder.\nHe takes a piece of blue chalk out of his waistcoat, and looks at it, and puts it away.\n@ignatius: I never knew it was *meant*.' }
    ],
    plum_thumb: [
      { if: 'thumb', say: '@plum: You’ve seen it. I don’t tell people who’s in. I only write it down.' },
      { do: 'set:thumb clue:c_thumb', say: 'He reads it through, with one finger under the words. When he gets to *Edmund* he takes his glasses off, and wipes them on the cat.\n@plum: Well. He’s told you, then. So I needn’t.\nHe lifts up his thumb.\nIt says what he said it said. *Miss C., out, 10.55, with Mr. Reeve.* And then there’s the rest of the line: a good long stretch of empty paper, ruled in red, that he’s left for twenty-one years in case anybody should want it. And at the far end of that, under IN, in quite fresh ink, there’s a date.\n*Aug. 6, 1912.*\n@plum: I told you. They all come back. I left her a bit of room.\nYou ask him where she is.\n@plum: I don’t discuss who’s in, duck. But I’ll say this. She came past my hatch with a bucket, and she’d got a note in her hand; and I said, “Good morning, Miss Cade.” And she walked straight on.' }
    ],
    dovey_letter: [
      { if: 'dovey_told', say: '@dovey: You keep it. Or she can have it. It isn’t finished.' },
      { do: 'puzzle:sum set:dovey_asked', say: 'You put it down on the table in front of him, with the flower on top.\nHe looks at it for so long that the lozenge must have gone.\n@dovey: I’ve killed somebody, you see. I ought to have said. One gets into the way of *not* saying.\n@dovey: There was a cage. It goes up through the floor; they have it for ghosts. I’d had it filled. I’d had it pushed in underneath her chair. And when it was over, and they were all clapping, I was going to ask if she’d mind standing a little to one side; and I’d have given them the sign, and it would have come up.\nHe makes it come up, with both his hands, about six inches, over the blotting paper.\n@dovey: So I’d drawn the bolts. They’re stiff, you can’t do it in a hurry. I drew them at five to ten, in the interval, when everybody was on the stairs; and I knocked in a wedge, to hold it. And I’d *tried* it. I’m a careful man. I’d had twelve stone of lead on it, that afternoon, for an hour, and it never stirred.\nHe turns the letter over. There’s a sum on the back of it.\n@dovey: I’ve done it again every night since. I think that I must have left something out. But it always holds. That’s what I can’t… It always *holds*.' }
    ],
    sum_done: [{ then: function (ctx) {
      var F = ctx.S.flags;
      ctx.act('set:dovey_told clue:c_sum');
      if (!F.crash) {
        ctx.say('He gets up. He’s got to walk about; and he’s forgotten what’s behind him. There are a dozen iron music stands, leaning up by the sink, and he goes straight into them. Four of them go over, one after another, on a stone floor.\nIt’s like a tram going through a piano shop. The pencils jump. You’ve got both your hands over your ears. Up over your head somebody says a word that you don’t use in a theater on a Sunday; and out in the street the fiddle stops.\nThe charwoman’s at the sink, filling her bucket. She’s got her back to you. One of the stands has come down about eight inches from her heel.\nShe turns off the tap. She picks up the bucket. She goes on with what she was doing.\nShe hasn’t turned around.');
        ctx.act('set:crash bsfx:drop clue:c_crash');
        here4(ctx).forEach(function (x) { if (x !== 'B') ctx.to(x, 'Somewhere under the stage there’s a noise like a tram going through a piano shop. Everybody in the building says something, all at once.\n“It’s only the *stands*,” calls {B}. “Four of them went over. Nobody’s hurt.” And then, in a different voice: “That’s odd.”'); });
      }
      ctx.say('@dovey: Something *else*.\nHe sits down again, rather suddenly. He feels in all of his pockets for his glasses; and he’s wearing them.\n@dovey: There were two noises, you know. I’ve never… I’ve always thought of it as one.\n(*Ask him when the iron came down*.)');
    } }],
    crash: [
      { if: 'crash', say: 'You leave them where they are. Once was enough.' },
      { do: 'set:crash bsfx:drop clue:c_crash', say: 'You take hold of one of them; and three more come with it. They go over on the stone floor, one after another, like a tram going through a piano shop. Mr. Dovey’s pencils jump. Up over your head somebody says a word that you don’t use in a theater on a Sunday; and out in the street the fiddle stops.\nThe charwoman’s at the sink, filling her bucket. She’s got her back to you. One of the stands has come down about eight inches from her heel.\nShe turns off the tap. She picks up the bucket. She goes on with what she was doing.\nShe hasn’t turned around.', them: 'Somewhere under the stage there’s a noise like a tram going through a piano shop. Everybody in the building says something, all at once.\n“Sorry!” calls {me}. “It’s only the stands. Four of them went over.” And then, in a different voice: “That’s *odd*.”' }
    ],
    felix_notes: [
      { if: 'felix_told', say: '@felix: Give them to somebody. Not to me.' },
      { do: 'puzzle:echo', say: 'You hold them out to him, on the flat of your hand: four of them, as crisp as the day that they were printed.\nHe puts both his hands behind his back.\n@felix: So you’ve had them out. I never got a thumbnail to them. I put them in that same night, and I laid it on its chair, and I walked out of the front of the house without my hat. I couldn’t have played on it. You try it. They *rattle*.\n“It says, ‘Burn them,’” you tell him.\n@felix: It says “them”. I thought about that. I’d a candle in front of me, and I thought: four pages. It takes about as long as lighting a pipe.\nHe’s got the fiddle up again. He isn’t playing it. He’s only got his chin on it.\n@felix: You’re the viola. In there. She’d given you something; I’d see her look across, and wait for it. But you can’t ever hear the viola, from the first desk. I’ve wondered for twenty-one years what it was that you had. Go on. I’ll start; and you come in where it’s yours.' }
    ],
    tin_given: [{ do: 'give:tin set:felix_told clue:c_tin sfx:note', say: 'It goes *under* his. When he goes up, you go down, by just as much; and you both keep coming home to the same note. It’s one person, looking into water.\nHe’s stopped. He’s got his face turned away, toward the posters.\n@felix: She gave you the good one.\nHe puts his hand inside his coat, a long way in; and he brings out a tobacco tin, quite flat, with the paint gone from the corners.\n@felix: I cut them up. The very same night, in the cloakroom, with a penknife: single bars, so as not to be able to *read* it. He came and had the last one off each of them. For a receipt, he said. And then I found that I couldn’t burn a thing with that handwriting on it. Not if you’d paid me.\n@felix: It was pitch dark already, you know, when I turned over. And I’d still got my hand out for the page when the iron came by. I felt it go past my face. I’ve often thought of that.\n@felix: There’s four rolls. That’s one to a desk. Don’t show it to me. I want to hear it from *outside*.' }],
    hand_done: [{ do: 'clue:c_hand clue:c_clapped', say: 'And there’s one more, right at the bottom, under all the others, with its edges gone brown. It’s the oldest thing on the spike. Hallett & Co., Music Publishers; November 2, 1891.\n“My dear Crisp, I must tell you about your noises. When it was quite dark there was a great *crump*, like the lid of the world; and then, just after, there was another, from lower down. I thought that I had never heard a thing so well finished. So I clapped. I clapped till my hands hurt; I do not believe that I left off until the fellow on the left struck a match. — S. Hallett.”\nMr. Crisp’s looking over your shoulder.\n@barnaby: I *kept* that. I thought that it was about the music.' }],

    // ---------------------------------------------------------------- and the fourth
    who_done: [{ then: function (ctx) {
      ctx.to('B', 'You’d thought that you would say it quietly. You find that it doesn’t matter how you say it.\n“It’s the charwoman,” you say.\nNobody answers. Nobody laughs, either. You can hear four people going back through an evening: the front steps; the trap room; the sink. She’d had her back to you. She’d always had her back to you. You’d thought that it was manners.');
      ['A', 'C', 'D'].forEach(function (x) { ctx.to(x, '“It’s the *charwoman*,” says {B}.\nNobody answers. Nobody laughs, either. You go back through the evening: the front steps; the trap room; the sink. You’ve walked around her bucket four times. You’d said good evening to her; and you’d thought, well, suit yourself.'); });
      ctx.act('clue:person:char move:A:stage move:B:stage move:C:stage move:D:stage ch:4');
    } }],
    give_violin: [
      { if: 'ada', say: 'She’s got it. You’d have to cut off her arm.' },
      { if: 'ch>=4 isB', do: 'set:ada bsfx:bow_a clue:c_ada', say: 'You hold it out to her, by the neck. It’s the only thing you can think of that doesn’t need saying.\nShe looks at it. She dries her hands on her apron, the fronts, and then the backs; she takes a good deal longer about it than it takes. And then it’s under her chin, and her eyes are shut, and she’s put her front teeth down on the edge of it, very lightly, just there, where the varnish has gone; and she plucks one string, and *waits*.\nYou can see it get to her. It goes up her face like a lamp being carried upstairs.\n“Is that in TUNE?” says the charwoman.\nIt’s much too loud; and every word of it’s put down separately, like feet on ice. It’s a voice that hasn’t been told anything for twenty-one years.\n“I can’t tell,” she says. “I’ve done it by feel. You’ll have to say it to my *face*.”\nYou say it to her face. “It’s perfect,” you say. “It was perfect when I came.”',
        them: '{B} doesn’t say anything. {B} holds out the violin to her, by the neck.\nShe looks at it. She dries her hands on her apron, the fronts, and then the backs; and then it’s under her chin, and her eyes are shut, and she’s put her front teeth down on the edge of it, very lightly, where the varnish has gone; and she plucks one string, and *waits*.\nYou can see it get to her. It goes up her face like a lamp being carried upstairs.\n“Is that in TUNE?” says the charwoman. It’s much too loud; and every word of it’s put down separately, like feet on ice. “I can’t tell. You’ll have to say it to my *face*.”\n{B} says it to her face.',
        then: function (ctx) { ctx.all('She sits down in the second chair, without looking, like someone sitting down in their own kitchen. She’s got a slate, in with the scrubbing brushes. She rubs it on her sleeve, and writes on it, and turns it around. It’s the writing on your letter.\nHOW MANY OF YOU?\nYou look at each other. “*Four*,” says somebody.\nShe shakes her head. She points over her shoulder with the chalk: at the iron, and the floor, and the dark; at twenty-one years ago.\n“Not *you*,” says Ada Cade. “I can count *you*. How many of THEM? I got as far as two.”'); } },
      { if: 'ch>=4', say: 'It isn’t yours to give. It’s {B} who’s got hold of it.' },
      { if: 'ch=3 here:char isD', say: 'You haven’t got it with you. You don’t carry somebody else’s violin about in a place with a sink. But you’ve begun to wonder.' },
      { say: 'You’d have to have somebody to give it to.' }
    ],
    clap: [
      { if: 'ch>=4', say: 'You clap. She looks at your hands, and then at you; and very slowly she begins to smile.' },
      { do: 'pset:clapped', say: 'You feel a fool. But you do it: you clap your hands, once, hard, about a foot behind her back.\nIt goes round the building like a shot. “*What?*” says somebody, upstairs.\nShe wrings out the cloth; three fingers, and then the fourth.' }
    ],
    four_told: [{ then: function (ctx) {
      ctx.act('set:four_told clue:c_four');
      ctx.all({ C: 'You write it down for her. She reads it over your arm, a line at a time, with her lips moving. She’s a long while over the third line. She reads that one twice.', any: '{C} writes it down for her. She reads it over {C}’s arm, a line at a time, with her lips moving. She’s a long while over the third line. She reads that one twice.' });
      ctx.all('“FOUR,” says Ada Cade. It goes up into the roof. “A page. And a tap. And *flowers*. And a man who did as he was told! And if any one of them had had a cold that night…”\nShe stops. She’s put her hand flat on the boards, beside the chair. She’s felt it before you’ve heard it.\nIt’s feet.\nAn empty house carries. They’ve each of them been sitting by themselves in the dark, for an hour, listening to four people read it out; and every one of them has heard three other names.\nMr. Cole’s coming down the fly ladder, backward, with his cap in his teeth. Mr. Dovey comes up out of the trap steps. He’s got a straw hat in his hands; it’s hers. Mr. Plum’s in the prompt corner, with the cat. And down the middle of the stalls, leaving a wet mark on the carpet at every step, comes a man who hasn’t been through those doors since he walked out of them.\nThey stand along the brick at the back, in a row. Nobody arranged them. Each one’s trying to get a look at the others.\n@felix: *You?*\n@ignatius: I thought it was me.\n@dovey: I thought… I’ve always thought that it was only *me*.\nAda Cade looks at the three of them. She looks at the gap, on the end; and she nods to it.\n“You’ve all got OLD,” she says.');
      ctx.act('set:gathered bsfx:chime');
      ctx.all('Then she holds up one finger.\n“Four,” she says. “I can forgive four. Four’s only bad luck; and not one of them knew what the others were at. But somebody *did*. Two of them were paid. Who was it that knew about more than one?”\nIt’s all in what you’ve got. Put your heads together; and when each of you is sure of it, each of you say it. (*Accuse*.)');
    } }],
    tin_open: [
      { if: 'told', say: 'It’s empty. He’d lined it with a page of the *Strand* magazine.' },
      { if: '!confessed', say: 'Four rolls, seven strips to a roll. You don’t untie them. They aren’t all yours.' },
      { then: function (ctx) {
        ctx.act('set:told bsfx:paper');
        ctx.all({ C: 'You get your thumbnail under the lid.\nFour little rolls, each of them tied up with an end of violin string. You give them out, from the top. He’s penciled it on the outside: *1st*. *2nd*. *Va*. *Vc*.\nHer hand comes out for the second, and then it stops. She shakes her head, and points at {B}.', any: '{C} gets a thumbnail under the lid.\nFour little rolls, each of them tied up with an end of violin string. {C} gives them out, from the top. He’s penciled it on the outside: *1st*. *2nd*. *Va*. *Vc*.' });
        ctx.act('hand:A:strips_a hand:B:strips_b hand:C:strips_c hand:D:strips_d');
        ctx.all({ B: '“You do it,” says Ada Cade. “I know how it goes. I want to see if it can be *found*.”\nSeven strips, one bar on each. They’re in no order at all. (*Examine your strips*.)', any: 'Seven strips, in her own ink, with one bar on each. They’re in no order at all. They’ve been in the dark for twenty-one years, an inch from somebody’s heart. (*Examine your strips*.)' });
      } }
    ],
    // One note to a part, from the top.
    last_note: [{ then: function (ctx) {
      var x = ctx.me, k = NOTE[x], F = ctx.S.flags;
      var T = {
        A: { me: 'You play it. C.\nIt’s a perfectly ordinary note. It goes up, and it stays there.', any: '{A} plays it. C. It’s a perfectly ordinary note. It goes up, and it stays there.' },
        B: { me: 'You put your hand on her shoulder; and you press.\nShe plays it. A. It’s what everybody tuned to. It slides in under the other as if somebody had kept a place for it.', any: '{B}’s got a hand on her shoulder; and presses.\nShe plays it. A. It’s what everybody tuned to. It slides in under the other as if somebody had kept a place for it.' },
        C: { me: 'You hardly have to do anything. It’s an open string. D.\nAnd now it *wants* something. You can feel it lean.', any: '{C} plays it. D.\nAnd now it *wants* something. You can feel it lean.' },
        D: { me: 'And there’s the bottom of it; and it’s you. E.\nIt goes down through the spike, and out along the boards, to where she’s got her foot.', any: 'And there’s the bottom of it. {D} plays it. E.' }
      }[x];
      F['n_' + low(x)] = 1;
      here4(ctx).forEach(function (y) { ctx.to(y, y === x ? T.me : T.any); });
      ctx.act({ c: 'bsfx:bow_c', a: 'bsfx:bow_a', d: 'bsfx:bow_d', e: 'bsfx:bow_e' }[k]);
      if (x === 'D') ctx.act('run:the_end');
    } }]
  };
  [1, 2, 3, 4, 5].forEach(function (n) { S.scripts['tap' + n] = tap(n); });

  // ---------------------------------------------------------------- four hands, at once
  S.holds = { heave: { parts: ['a', 'b', 'c', 'd'], actor: 'a', wait: 'You bend your knees, and take hold, and lift.\nShe gives: about as much as a mattress. And there she stays. She wants all four of her corners. (Everybody has got to *lift* at once.)', do: 'run:iron_up' } };
  S.scripts.iron_up = [{ then: function (ctx) {
    ctx.all('“From the top,” says somebody.\nAnd four people pick up three tons and four hundredweight off the floor, on a Sunday night, with their hands.\nIt’s no trouble at all. It’s like lifting a sash. A strip of light comes in under the edge; and then there are shoes in it.');
    ctx.act('clr:iron clr:heaving bsfx:gate move:A:stage move:B:stage move:C:stage move:D:stage ch:3');
  } }];

  // ---------------------------------------------------------------- everybody down
  S.gather = [
    { id: 'sat', if: 'ch=0', flag: 'sat', label: 'In their chairs', hint: 'Sit down, and tune.' },
    { id: 'sat1', if: 'ch=1 !one', flag: 'sat1', label: 'Back in their chairs', hint: 'Find out who had your chair, and what they did. Then sit down.' },
    { id: 'sat2', if: 'ch=2 !two', flag: 'sat2', label: 'Back in their chairs', hint: { A: 'Ask him, and have him watched. Then sit down.', B: 'Watch his hands. Then sit down.', C: 'Find out what’s under the chairs. Then sit down.', D: 'Find out how the light went. Then sit down.' } },
    { id: 'sat3', if: 'ch=3 !three', flag: 'sat3', label: 'Back on the stage, and sitting', hint: 'See what was left in the one you’ve got, and ask whoever left it. Then sit down.' }
  ];

  S.triggers = [
    { id: 'all_down', if: 'ch=0 all.sat joined:all !down0', do: 'set:down0', all: { A: 'That’s all four of you. It goes quiet; and then it goes quieter than that. They’re looking at the end of your bow. (*Play*.)', any: 'That’s all four of you. It goes quiet; and then it goes quieter than that. Everybody’s looking at the end of {A}’s bow.' } },

    { id: 'one', if: 'ch=1 all.sat1 joined:all !one', do: 'set:one bsfx:paper', all: 'That’s everybody down, on both sides of the iron. For a moment there’s only the noise of four chairs.\nSo you say it, from the top. Who sat there; and what they did.\nFelix Ormerod took a page. Ada Cade was carried out at the stage door, without her gloves or her fare; and she’d known how it went nine months before anybody is supposed to have written it. Arthur Dovey did a kind thing, and won’t say what. Edmund Reeve had her in his arms. And there was a man up a ladder, who’d been given an order.\nIt’s five people, if you count her. It’s about a minute and a half. And not one of them’s ever mentioned the others.\nThere’s a new card on your stand. Nobody saw it come. (*Read the card*.)' },
    { id: 'beads', if: 'solved:m1_a solved:m1_b solved:m1_c solved:m1_d', do: 'set:bead_said' },

    { id: 'hers', if: 'ch=1 C.read_title C.read_agree', then: function (ctx) {
      here4(ctx).forEach(function (x) {
        if (x !== 'C') ctx.to(x, '“There’s something inside him,” says {C}, from underneath. And then, in quite another voice: “No. Wait. Listen to this.”\n{C} reads it out. *Quartet, on seven notes, for two violins, viola and violoncello. Ada Cade. Leipzig, 1886 – London, 1891.* And under that there’s a list of the eleven people who’d said no.\nThen there’s half a sheet of a club’s notepaper. “I, Julian Fairfax, will lend my name to Miss Cade’s quartet *for the time being*. On the night, after the last chord, I shall stand up in my box and say whose it is.”\n“And then it’s her writing,” says {C}. “*If he forgets, it will tell them itself. I have put my name in the last chord.*”\nYou look at your part. It’s got his name on it. It’s had his name on it for nineteen years.\nThe last chord. That’d be bar 124. Nobody has ever heard it.');
      });
      ctx.act('clue:c_hers ch:2');
    } },

    { id: 'fx6', who: 'A', if: 'ch=2 me.fx_quartet me.fx_days me.fx_dark me.fx_second me.fx_hallett me.fx_letter !fx6', do: 'set:fx6', say: 'You’ve run out of things to ask. He’s told you the truth six times; you’d swear to it. And you’ve come away with nothing, like somebody who’s been shown around a house, and only thinks of it afterward that there was one door he walked straight past.\nIt’s {B} who’ll know which. (*Read your card*.)' },
    { id: 'plan_sent', if: 'ch=2 C.has:plan|solved:chalk !plan_sent', do: 'set:plan_sent' },
    { id: 'two', if: 'ch=2 all.sat2 joined:all !two', do: 'set:two bsfx:paper', all: {
      D: 'That’s everybody down. So you say it, from the top.\nHe never told {A} a thing that wasn’t so. It’s only that his left hand doesn’t agree with him. Mr. Hallett wrote down what went dark, and in what order; and so did whoever put a card in your drawer. {B}’s chair is standing on a lid. And nobody’s said yet who it was that had got up.\nThere’s a new card on your stand.\nIt’s your turn. Everybody else stays sitting, and keeps their eyes open. You go and stand at the *gas table*, in the prompt corner; and turn the taps, one at a time; and they’ll tell you what goes.',
      any: 'That’s everybody down. So you say it, from the top.\nHe never told {A} a thing that wasn’t so. It’s only that his left hand doesn’t agree with him. Mr. Hallett wrote down what went dark, and in what order; and so did whoever put a card in that drawer. {B}’s chair is standing on a lid. And nobody’s said yet who it was that had got up.\nThere’s a new card on your stand.\n“I’ll go,” says {D}; and you hear nine steps. So stay where you are, and keep your eyes open. When something goes dark, say *what*.' } },
    { id: 'all_taps', who: 'D', if: 'tap1 tap2 tap3 tap4 tap5 !all_taps', do: 'set:all_taps', say: 'That’s all five of them. Put the card next to them, and do it properly: a tap to a bar. (*Examine the gas table*.)' },

    { id: 'three', if: 'ch=3 all.sat3 joined:all !three', do: 'set:three bsfx:paper', all: {
      A: 'That’s everybody down: each of you in somebody else’s chair, and with somebody else’s secret on their knee.\nA page. A tap. Two bolts. A brake. Four people have said it out loud tonight, for the first time in their lives; and every one of them began by telling you that it was all *their* doing.\nIt’s only a minute. It’s from bar 109 to the match. But each of you has got a different bit of it; and nobody’s ever laid them end to end.\nThere’s a pencil on your stand. (*Read the card*.)',
      any: 'That’s everybody down: each of you in somebody else’s chair, and with somebody else’s secret on their knee.\nA page. A tap. Two bolts. A brake. Four people have said it out loud tonight, for the first time in their lives; and every one of them began by telling you that it was all *their* doing.\nIt’s only a minute. It’s from bar 109 to the match. But each of you has got a different bit of it; and nobody’s ever laid them end to end.\n“I’ve got the pencil,” says {A}. “What came after what?”' } },

    { id: 'four_rows', if: 'told solved:page_a solved:page_b solved:page_c solved:page_d !rows', do: 'set:rows', all: 'Four rows of strips, on four stands; and there’s a straight clean edge at the end of every one of them.\n@fairfax: I had them in my hand. I read them on the stairs, one at a time, under the gas. It’s one note to each of you. I burned them in an ashtray at my club; and I’ve gone on reading them ever since.\n“Then *say* it!” says somebody.\n“No,” says Ada Cade, who’s been looking from one mouth to another. “He isn’t to. They can find it. I told him: it’ll tell you itself.”\n(*Look at the end of your strips*.)' },
    { id: 'known', if: 'solved:last_a solved:last_b solved:last_c solved:last_d !known', do: 'set:known', all: 'So you’ve each got one. Nobody says theirs out loud. You look along the row, and there are three other people with their lips shut tight, like children with a present behind their backs.\n@ada: Well, then. We’ll have it from the double bar. And *through*.\nShe’s got her bow up; and then she puts it down. She’s looking at the lamp.\n@ada: How much LIGHT do you want? They’ve always done it in the dark. That was *his*. I never wrote that.' }
  ];
  // ================================================================ THE CASE BOARD
  // It hangs where all four of them can see it. So whatever has to be SAID aloud is not on any of these: no figure, no letter, no order of things.
  S.clues = {
    // ---- who sat there
    c_felix: { title: 'The first chair', kind: 'person', npc: 'felix', text: 'Felix Ormerod, who plays under the canopy. First desk from December 1890 to November 1891. He was paid for something; and he’d like somebody else to say how much.', nouns: 'felix, ormerod, first chair, first violin' },
    c_ledger: { title: 'An envelope, with a blot on it', kind: 'thing', icon: 'qt_ledger', npc: 'felix', text: 'The box office ledger, November 1, 1891. Mr. J.F. left an envelope for Mr. F.O. The figure’s under the ink.', nouns: 'ledger, envelope, blot, takings' },
    c_page_sold: { title: 'The last page', kind: 'thing', icon: 'qt_page', npc: 'felix', text: 'Felix took it: eight bars, off all four desks, in the interval, for a gentleman on the stairs. He was told that it was an effect, and that it would please her.', nouns: 'last page, page, twenty pounds' },
    c_photo: { title: 'Pump Court, 1891', kind: 'thing', icon: 'qt_photo', text: 'The six of the pit band, in a row. There are names on the back, in no order.', nouns: 'photograph, band, pump court' },
    c_cade: { title: 'The second chair', kind: 'person', text: 'Miss Ada Cade, second violin. Ran off with the cellist, Mr. Crisp says; the same evening, with her hat still on its hook. In the intervals she used to sit at the top of the gallery, with a pencil.', nouns: 'ada cade, miss cade, second violin, second chair' },
    c_rail: { title: 'Seven cuts in the gallery rail', kind: 'thing', icon: 'qt_rail', text: 'Five ridges, a clef, and seven small nicks, cut with a knife; and a date, JAN. 1891. Sir Julian Fairfax wrote the quartet in October.', nouns: 'rail, cuts, gallery rail, nicks' },
    c_dovey: { title: 'The third chair', kind: 'person', npc: 'dovey', text: 'Arthur Dovey, who leads the band now. He did a kind thing. It was meant to be a kind thing. He hasn’t played the viola since.', nouns: 'dovey, arthur dovey, third chair' },
    c_case: { title: 'Gloves, and a fare', kind: 'thing', icon: 'qt_gloves', text: 'Miss Cade’s violin case, from the back of the shelf: a pair of gloves, a sixpence in the thumb, and the return half of a ticket to Peckham Rye. Nobody runs off without her fare.', nouns: 'case, violin case, gloves, ticket, fare' },
    c_plum: { title: 'The fourth chair', kind: 'person', text: 'Edmund Reeve, bass, sober; he only came the once. He went out at five to eleven, with Miss Cade’s arm around his neck. She didn’t say anything.', nouns: 'reeve, edmund reeve, cellist, fourth chair' },
    c_book: { title: 'Every in, and every out', kind: 'time', npc: 'plum', text: 'Mr. Plum’s book for November 1, 1891. Nobody went in or out between 10.43 and 10.50. He’s got his thumb on one of the lines.', nouns: 'book, house book, stage door book' },
    c_cole: { title: 'The hand on the brake', kind: 'person', npc: 'ignatius', text: 'Ignatius Cole let down the iron, by himself, on November 1, 1891. He’d had an order. He’s never had it in writing.', nouns: 'ignatius, cole, iron, brake' },
    c_order: { title: 'The chalk wall', kind: 'thing', icon: 'qt_wall', npc: 'ignatius', text: 'Six entries in blue chalk, and what he did each time.', nouns: 'chalk wall, order, standing order' },
    // ---- who wrote it
    c_beads: { title: 'A curtain of beads', kind: 'thing', icon: 'qt_beads', npc: 'dovey', text: 'Four thousand one hundred and twelve of them. Mr. Dovey looked through every one, in 1899, because of a word that he thought he’d read. They’re beads.', nouns: 'beads, curtain, bead curtain' },
    c_bust: { title: 'Mr. Bach’s head', kind: 'thing', icon: 'qt_bust', text: 'The top comes off. There was a roll of music paper in it, and half a sheet of notepaper.', nouns: 'bust, bach, head' },
    c_hers: { title: 'Whose quartet it is', kind: 'word', npc: 'fairfax', text: '“Quartet, on seven notes. Ada Cade. Leipzig, 1886 – London, 1891.” Julian Fairfax lent her his name for the time being, and was to say so after the last chord. If he forgot, the last chord would say it for him: she’d put her name in it.', nouns: 'quartet, title page, agreement, last chord, her name' },
    // ---- what stopped it
    c_watch: { title: 'Twenty minutes to eleven', kind: 'time', npc: 'fairfax', text: 'Sir Julian looked at his watch, that night, before anything had happened. One likes a thing to be punctual, he says.', nouns: 'watch, gold watch' },
    c_tells: { title: 'What he minds', kind: 'lie', text: 'He’s never told a lie about it. But there are three things that he can’t talk about without holding on to his watch: the quartet; the dark at the end; and the second violin.', nouns: 'tells, hands, his watch' },
    c_program: { title: 'Mr. Hallett’s program', kind: 'thing', icon: 'qt_program', text: 'He sat in the box opposite, on November 1, 1891, and wrote down the name of every chord. He wrote down a good many other things as well.', nouns: 'program, hallett' },
    c_chalk: { title: 'The second chair', kind: 'thing', icon: 'qt_lid', text: 'The four chairs of 1891, seen from underneath. The second stood in the middle of the square lid: the only part of the stage that opens.', nouns: 'second chair, lid, square lid, plan' },
    c_gas: { title: 'A tap to a bar', kind: 'thing', icon: 'qt_gas', text: 'The front; the house; overhead; the sides; and the pilot last of all. It can be done in the dark, by one person, in five bars.', nouns: 'gas, taps, gas table' },
    c_rests: { title: 'Eight bars’ rest', kind: 'time', text: 'Three to walk it, and five to do it in. There was only one of the four who’d had the time: the cello.', nouns: 'rests, eight bars, cello' },
    c_cage: { title: 'A cage full of marigolds', kind: 'thing', icon: 'qt_cage', text: 'An old trap cage, behind the scenery: bent outward on one side, and a foot deep in dried flowers. They’re crushed flat in the middle. There was a card, “For the second desk”, from an A.D.; and a broken hairpin.', nouns: 'cage, marigolds, trap cage, flowers' },
    // ---- what each of them did
    c_confession: { title: 'What was in the cello', kind: 'word', text: 'Edmund Reeve’s own part, with the empty bars filled in. He turned out the gas. A gentleman had given him five pounds for it, on the stairs; it was for an effect.', nouns: 'confession, old cello part, edmund' },
    c_bloom: { title: 'What was in the viola', kind: 'word', npc: 'dovey', text: 'A letter to Miss Cade that was never sent, with a marigold in it, and a sum on the back.', nouns: 'letter, marigold, bloom' },
    c_fivers: { title: 'What was in the first violin', kind: 'thing', icon: 'qt_fivers', npc: 'felix', text: 'Four five-pound notes, never unrolled, and a slip of paper: “For the last page, all four desks. Burn them.” It’s the same handwriting as the agreement.', nouns: 'banknotes, fivers, notes' },
    c_pencil: { title: 'What was in the second violin', kind: 'word', text: 'New strings; three fresh grains of rice; and a line in pencil, on the bare wood. “I can’t tell if it’s in tune. Ask somebody.”', nouns: 'pencil line, strings, second violin' },
    c_five: { title: 'Lights and band, the both', kind: 'person', npc: 'ignatius', text: 'Ignatius counted the taps, without knowing that they were taps. He didn’t let go for the lights. He let go because they stopped playing.', nouns: 'ignatius, brake, five' },
    c_sum: { title: 'Two bolts, and a wedge', kind: 'person', npc: 'dovey', text: 'Arthur Dovey drew the bolts of the lid under her chair. He’d have sent her up forty dozen marigolds, when it was over. The wedge ought to have held; and it would have, if nothing else had happened.', nouns: 'bolts, wedge, sum, dovey' },
    c_twonoises: { title: 'Two noises', kind: 'time', npc: 'dovey', text: 'Mr. Dovey heard them both, in the dark, from the third chair. He’s always known which of them came first.', nouns: 'two noises, noise' },
    c_tin: { title: 'A tobacco tin', kind: 'thing', icon: 'qt_tin', npc: 'felix', text: 'Felix never burned it. He cut the last page into single bars, so as not to be able to read it. There are seven to each of you. There ought to be eight; but the gentleman had the last of each, for a receipt.', nouns: 'tin, tobacco tin, strips' },
    c_clapped: { title: 'Why Mr. Hallett clapped', kind: 'time', npc: 'barnaby', text: 'A letter to Mr. Crisp, dated November 2, 1891, and filed ever since under Music. He’d heard something that he took for the end.', nouns: 'hallett, clapped, letter' },
    c_minute: { title: '10.43', kind: 'time', text: 'The bass got up. The gas went. The first violin turned the page, and there wasn’t one. Mr. Cole let go. The iron landed, and out went the candles. Then the wedge; and the lid; and she fell. One man clapped. Somebody struck a match.', nouns: 'minute, 10 43, what happened' },
    // ---- who’s listening
    c_penny: { title: 'A regular', kind: 'person', npc: 'char', text: 'The charwoman gives Felix a clean penny every evening. She puts her hand flat on the fiddle, and shuts her eyes. He’s said good evening to her every night since August.', nouns: 'penny, pennies, charwoman' },
    c_crash: { title: 'Four music stands', kind: 'thing', icon: 'qt_stand', text: 'They went over on a stone floor, eight inches behind her. Everybody in the building said something; except for one.', nouns: 'stands, crash, music stands' },
    c_thumb: { title: 'What was under his thumb', kind: 'time', npc: 'plum', text: 'The rest of the line. Miss Cade went out on November 1, 1891. In the IN column, in fresh ink, there’s another date.', nouns: 'thumb, smudge, line' },
    c_hand: { title: 'Three pieces of paper', kind: 'word', npc: 'barnaby', text: 'Seven people write to Mr. Crisp; and three of the seven are one and the same. It’s the writing on your letters.', nouns: 'handwriting, spike, writing' },
    c_ada: { title: 'Ada Cade', kind: 'person', npc: 'ada', text: 'She’s forty-five. She wrote it; and then she engraved it, and put in three mistakes for each of you to find. She’s been doing the floors here since August. She can’t hear a thing. She wants to know how it ends.', nouns: 'ada, charwoman, mrs reeve' },
    c_four: { title: 'Four', kind: 'word', text: 'A page, a tap, two bolts and a brake. Take away any one of them, and nobody falls.', nouns: 'four, how many' },
    // ---- the people
    'person:felix': { title: 'Felix Ormerod', kind: 'person', npc: 'felix', text: 'First violin in 1891. He plays outside theaters now; and he always stops in the same place.', nouns: 'felix' },
    'person:dovey': { title: 'Mr. Dovey', kind: 'person', npc: 'dovey', text: 'Viola in 1891. He leads the band, and sucks lozenges, and adds something up, on the backs of things.', nouns: 'dovey' },
    'person:ignatius': { title: 'Ignatius Cole', kind: 'person', npc: 'ignatius', text: 'The flyman. He was up there by himself in 1891. He gets up at three in the morning, and looks at the kettle.', nouns: 'ignatius' },
    'person:barnaby': { title: 'Barnaby Crisp', kind: 'person', npc: 'barnaby', text: 'It’s his theater. He was dining out, in 1891; and he’s been dining out on it ever since.', nouns: 'barnaby, crisp' },
    'person:plum': { title: 'Gideon Plum', kind: 'person', npc: 'plum', text: 'The stage door. He writes down who’s in, and who’s out. He doesn’t discuss it.', nouns: 'plum' },
    'person:fairfax': { title: 'Sir Julian Fairfax', kind: 'person', npc: 'fairfax', text: 'He composed the famous quartet; it says so on the front. He had a letter, too: “The end of your quartet will be played. The stage box, as before.”', nouns: 'fairfax, sir julian' },
    'person:char': { title: 'The charwoman', kind: 'person', npc: 'char', text: 'You’ve walked around her bucket four times.', nouns: 'charwoman' }
  };
  ['felix', 'plum'].forEach(function (id) { S.npcs[id].suspect = true; });

  // ================================================================ WHAT TO DO NEXT
  // for: whose step it is (none: everybody's); ch: in which part; if: from when on; done; text; hints (three, each plainer than the last).
  var ASK_B = '{B} has the pencil. Say your letter out loud: the one that’s *printed*.', LENS_OF = { A: 'lens_a', B: 'lens_b', C: 'lens_c', D: 'lens_d' };
  var OBJ = [
    // ---------------------------------------------------------------- tuning
    { id: 'chair_a', for: 'A', ch: 0, done: 'me.sat', text: 'Find your chair on the stage, and tune', hints: ['There’s a quartet to be played, and you’re the first violin. It won’t be out here.', 'North, through the glass doors, to the stalls; and north again, up on to the stage.', '*Sit on the chair*. Then turn the peg until there’s only one line.'] },
    { id: 'chair_b', for: 'B', ch: 0, done: 'me.sat', text: 'Find your chair on the stage, and tune', hints: ['There’s a quartet to be played. You can see the four chairs from up here.', 'Down the red stair to the foyer; north to the stalls; and north again, up on to the stage.', '*Sit on the chair*. Then turn the peg until there’s only one line.'] },
    { id: 'chair_c', for: 'C', ch: 0, done: 'me.sat', text: 'Find your chair on the stage, and tune', hints: ['There’s a quartet to be played, and it’s straight over your head.', 'East, through the bead curtain, to the trap room; and then up the steps.', '*Sit on the chair*. Then turn the peg until there’s only one line.'] },
    { id: 'chair_d', for: 'D', ch: 0, done: 'me.sat', text: 'Find your chair on the stage, and tune', hints: ['Your own cello’s being looked after. There’s another one waiting for you.', 'East, along the passage, to the prompt corner; and east again, out on to the stage.', '*Sit on the chair*. Then turn the peg until there’s only one line.'] },
    { id: 'wait0', ch: 0, if: 'me.sat', done: 'all.sat joined:all', not: '!down0', quiet: true, hints: ['You’re in tune. It wants four, for a quartet.', 'The strip at the top shows you who’s sitting, and who isn’t yet.', 'As soon as all four of you are down, the first violin can begin.'] },
    { id: 'begin', for: 'A', ch: 0, if: 'down0', done: 'ch>=1', text: 'Begin', hints: ['They’re all down, and they’re all looking at you.', 'It’s mostly a matter of breathing in.', '*Play*.'] },

    // ---------------------------------------------------------------- who sat in your chair?
    { id: 'a_tune', for: 'A', ch: 1, done: 'solved:tune', text: 'Find out who’s playing in the street', hints: ['There’s somebody out there who knows your part as well as you do.', 'Down to the stalls; south to the foyer; and south again, out under the canopy.', '*Ask Felix why he stops there*. He’ll want to hear you play the opening: A, D, A, C, A, D, E.'] },
    { id: 'a_chair', for: 'A', ch: 1, if: 'solved:tune', done: 'felix_asked', text: 'Ask him who sat in the first chair', hints: ['Nobody knows a part like that from listening.', 'He’s in the street, under the canopy.', '*Ask Felix who sat in the first chair*.'] },
    { id: 'a_sum', for: 'A', ch: 1, if: 'felix_asked', done: 'solved:takings', text: 'Find out what he was paid', hints: ['Everything’s written down, he says. Mr. Crisp had a clerk.', 'The ledger’s in the box office, west of the foyer.', '*Examine the ledger*. Without the envelope there’d have been £38 9s. 3d. in the drawer.'] },
    { id: 'a_say', for: 'A', ch: 1, if: 'solved:takings', done: 'page_taken', text: 'Say the figure to him', hints: ['He can’t say it himself. He’s tried.', 'He’s still out there, under the canopy.', '*Ask Felix about twenty pounds*.'] },
    { id: 'a_sit1', for: 'A', ch: 1, if: 'me.found1', done: 'me.sat1', text: 'Go back, and sit in your chair', hints: ['“Then come back, and sit down,” it says on the card.', 'In at the glass doors; north to the stalls; and up the steps, in front of the iron.', '*Sit on the chair*.'] },

    { id: 'b_photo', for: 'B', ch: 1, done: 'solved:photo', text: 'Find out who had the second chair', hints: ['It’s Mr. Crisp’s theater. He was hanging over the rail of the circle a moment ago.', 'Down to the stalls; south to the foyer; up to the circle; west, through the yellow glass door. Then *examine the photographs*.', '*Ask Mr. Crisp who stood where*. From the left: Pask, Miss Quill, Ormerod, Miss Cade, Dovey, Mrs. Pringle.'] },
    { id: 'b_cade', for: 'B', ch: 1, if: 'solved:photo', done: 'me.told_gods', text: 'Ask Mr. Crisp what became of her', hints: ['It’s his favorite story. You’d only have to say her name.', 'He’s in the office, off the circle.', '*Ask Mr. Crisp about Miss Cade*.'] },
    { id: 'b_rail', for: 'B', ch: 1, if: 'me.told_gods', done: 'solved:rail', text: 'See what she did at the top of the gallery', hints: ['The best seat in the house, she called it: the top step, with a pencil.', 'Back to the circle, and up. Then *examine the rail*.', 'From the left, one cut at a time. Lines from the bottom: E, G, B, D, F. Gaps: F, A, C, E. It comes to A, D, A, C, A, D, E.'] },
    { id: 'b_sit1', for: 'B', ch: 1, if: 'me.found1', done: 'me.sat1', text: 'Go back, and sit in your chair', hints: ['“Then come back, and sit down,” it says on the card.', 'Down, and down again, to the foyer; north to the stalls; and up the steps, in front of the iron.', '*Sit on the chair*.'] },

    { id: 'c_dovey', for: 'C', ch: 1, done: 'asked_chair', text: 'Find out who had the third chair', hints: ['There’s one viola player in this building that you’ve met already. You can always tell.', 'Down the trap steps; and west, through the beads, to the band room.', '*Ask Mr. Dovey who had the third chair*.'] },
    { id: 'c_second', for: 'C', ch: 1, if: 'asked_chair', done: 'asked_second', text: 'Ask him about the second violin', hints: ['“Nobody ever asks you about the second violin,” he said.', 'So ask him.', '*Ask Mr. Dovey about the second violin*.'] },
    { id: 'c_shelf', for: 'C', ch: 1, if: 'asked_second', done: 'solved:cases', text: 'Get her case off the shelf', hints: ['It’s at the back of the shelf in the band room, behind a trombone.', '*Examine the shelf*.', 'Start at the bottom: get the lowest case all the way to the left, and the tall ones have got somewhere to come down to.'] },
    { id: 'c_open', for: 'C', ch: 1, if: 'held:adacase', done: 'case_open', text: 'Open the case', hints: ['You’ve got it in your hands.', 'Nobody has opened it since she shut it.', '*Open the violin case*.'] },
    { id: 'c_sit1', for: 'C', ch: 1, if: 'case_open', done: 'me.sat1', text: 'Go back, and sit in your chair', hints: ['“Then come back, and sit down,” it says on the card.', 'East, through the beads; and up the steps.', '*Sit on the chair*.'] },

    { id: 'd_plum', for: 'D', ch: 1, done: 'plum_asked', text: 'Find out who had the fourth chair', hints: ['If you want to know who’s been in a theater, ask the one who let them in.', 'West to the prompt corner; and west again, along the passage, to the stage door.', '*Ask Mr. Plum about that Sunday*.'] },
    { id: 'd_book', for: 'D', ch: 1, if: 'plum_asked', done: 'solved:book', text: 'Count who was in the house', hints: ['He’ll let you read it, now that you’ve asked. He won’t do the sum for you.', '*Examine the big book*. Who’d gone in before 10.43, and not come out until after it?', 'There are seven in the book; and somebody was writing it. Eight.'] },
    { id: 'd_cole', for: 'D', ch: 1, if: 'solved:book', done: 'cole_asked', text: 'Find out who let down the iron', hints: ['There was one person who was up aloft. He still is.', 'Back to the stage; and up the fly ladder.', '*Ask Ignatius who let down the iron*.'] },
    { id: 'd_order', for: 'D', ch: 1, if: 'cole_asked', done: 'solved:order', text: 'Work out the order that he was given', hints: ['It’s all on his wall, in blue chalk: what went wrong, and what he did.', '*Examine the chalk wall*. Twice he let her down. What had happened both of those times?', 'If the lights fail and the band stops: both of them together. And smoke by itself is only Mr. Crisp.'] },
    { id: 'd_sit1', for: 'D', ch: 1, if: 'me.found1', done: 'me.sat1', text: 'Go back, and sit in your chair', hints: ['“Then come back, and sit down,” it says on the card.', 'It’s straight down the ladder.', '*Sit on the chair*.'] },

    { id: 'wait1', ch: 1, if: 'me.sat1', done: 'one', quiet: true, hints: ['You’ve done your part. They’ll be back.', 'You could tell them what you’ve found. An empty house carries: you can talk from wherever you are.', 'The strip at the top shows you who’s sitting, and who isn’t yet. They may be stuck. Ask.'] },
    { id: 'm1', ch: 1, if: 'one', done: 'never', text: 'Find the wrong note in your first movement', by: 'solved:m1_', hints: ['You’ve always known that there was one. Look for it in your part, and not in the music.', '*Examine your part*. Each bar’s the one before it, shape for shape, a step further on.', 'If you can’t see it, ask inside the puzzle: it has hints of its own.'] },
    { id: 'tell1', not_for: 'B', ch: 1, by_if: 'solved:m1_', if: 'one', done: 'solved:word1', text: 'Tell {B} your letter', hints: [ASK_B, 'From the top: first violin, second violin, viola, cello.', { A: 'Yours is a B.', C: 'Yours is an A.', D: 'Yours is a D.' }] },
    { id: 'word1', for: 'B', ch: 1, if: 'solved:m1_b', done: 'solved:word1', text: 'Ask the other three for their letters, from the top', hints: ['You’ve got the pencil. You want one letter from each: first violin, yours, viola, cello.', 'When you’ve got all four, *read your card*. If it says BEAD, then one of you has got a note that’s called something else in another country.', 'In Germany a B is an H. HEAD.'] },
    { id: 'head', for: 'C', ch: 1, if: 'solved:word1', done: 'held:title_page', text: 'Look for a head with something in it', hints: ['There’s one downstairs, in a hat.', 'Down the steps; and west, through the beads, to the band room.', '*Open the bust*.'] },
    { id: 'heads', not_for: 'C', ch: 1, if: 'solved:word1', done: 'ch>=2', text: 'Look for a head with something in it', hints: ['There are a good many heads in a theater. {C} has been sitting opposite one.', 'It isn’t the gilt one over the arch: she’d have needed a ladder.', 'It’s {C} who can get at it. Have them look in the band room.'] },
    { id: 'read_it', for: 'C', ch: 1, if: 'held:title_page', done: 'ch>=2', text: 'Read them what was in it', hints: ['You’ve got two sheets of paper, and there are three people waiting.', '*Read the title page*.', 'And then *read the agreement*.'] },

    // ---------------------------------------------------------------- what stopped it?
    { id: 'a_visit', for: 'A', ch: 2, done: 'met_fairfax', text: 'Go up and see the gentleman in the box', hints: ['He’s asked for a visitor; only the one.', 'Down the steps to the stalls; and west, up the stair to the stage box.', '*Talk to Sir Julian*.'] },
    { id: 'a_six', for: 'A', ch: 2, if: 'met_fairfax', done: 'fx6', text: 'Ask him about all of it, while {B} watches his hands', hints: ['He won’t lie to you. But you can’t see his hands, and somebody else could.', 'Wait until {B} is in the box opposite, with a pair of glasses. If you’ve asked him something already, then ask him again.', 'The quartet; the nineteen days; the dark; the second violin; the publisher; and tonight’s letter.'] },
    { id: 'a_tells', for: 'A', ch: 2, if: 'fx6', done: 'solved:tells', text: 'Find out what it is that he minds', hints: ['You’ve got his answers. {B} has got the other half.', 'Ask {B} what his hands did, each time. Then *read your card*. If nobody was watching, go and ask him again.', 'He felt for his watch three times: the quartet; the dark; the second violin.'] },
    { id: 'a_sit2', for: 'A', ch: 2, if: 'solved:tells', done: 'me.sat2', text: 'Go back, and sit in your chair', hints: ['You’ve got what you came for.', 'East, down to the stalls; and up the steps, in front of the iron.', '*Sit on the chair*.'] },

    { id: 'b_glasses', for: 'B', ch: 2, done: 'held:glasses', text: 'Get something to see him with', hints: ['You can see his box from the one opposite. You can’t see his hands; not from there, not with your own eyes.', 'There’s a rack of opera glasses in the bar, east of the foyer. It wants a sixpence, and nothing else will do.', 'You haven’t got one. {C} has: it was in a glove. Ask for it. Then *use the sixpence on the rack*.'] },
    { id: 'b_watch', for: 'B', ch: 2, if: 'held:glasses', done: 'me.peering', text: 'Watch him from the box opposite', hints: ['You’ve got the glasses. You want to be straight across from him.', 'Up to the circle; and north, to the box.', '*Watch the box across the way*.'] },
    { id: 'b_prog', for: 'B', ch: 2, if: 'me.peering', done: 'me.read_prog', text: 'See what Mr. Hallett left in his box', hints: ['You’ve been sitting next to it. Somebody sat very still in that chair.', '*Search the cushion*.', 'And then *read the program*.'] },
    { id: 'b_tell', for: 'B', ch: 2, if: 'me.peering', done: 'solved:tells', text: 'Tell {A} whenever his hand goes to his watch', hints: ['{A} is asking, and you’re watching. Neither of you has got more than half.', 'Stay in the box, with the glasses. You’ll be told what you see, every time that {A} asks him something.', 'If you’ve missed one, have {A} ask it again. Then say which ones they were.'] },
    { id: 'b_key', for: 'B', ch: 2, if: 'want_key', done: 'held:lightcard', text: 'Get the key of the prompt desk, and send it to {D}', hints: ['{D} has got a locked drawer, and Mr. Crisp has got eleven keys.', 'He’s in the office, west of the circle. *Ask Mr. Crisp about the key*.', 'Then *send the key to the cello*: it goes by the cash railway.'] },
    { id: 'b_sit2', for: 'B', ch: 2, if: 'me.read_prog solved:tells held:lightcard', done: 'me.sat2', text: 'Go back, and sit in your chair', hints: ['You’ve seen what you wanted to.', 'South to the circle; down to the foyer; north to the stalls; and up the steps.', '*Sit on the chair*.'] },

    { id: 'c_lid', for: 'C', ch: 2, done: 'me.saw_lid|solved:chalk', not: '!me.saw_lid !solved:chalk', text: 'Look at the stage from underneath', hints: ['It’s a great many lids, when you think about it. You can’t tell one from another from on top.', 'Down the trap steps.', 'In the trap room: *examine the square lid*.'] },
    { id: 'c_plan', for: 'C', ch: 2, if: 'me.saw_lid', done: 'solved:chalk', text: 'Find out whose chair stood on it', hints: ['There are four crosses up there, in blue chalk. Who uses blue chalk?', 'The flyman does. {D} can go up and ask him how the chairs were set; and send you the plan.', 'In the trap room, with the plan: *examine the square lid*. Turn it until its crosses lie on the crosses.'] },
    { id: 'c_six', for: 'C', ch: 2, if: 'want_six', done: 'held:glasses', text: 'Send {B} your sixpence', hints: ['{B} is in front of a machine that only takes one sort of coin.', 'There was one in the thumb of a glove.', '*Send the sixpence to the second violin*.'] },
    { id: 'c_sit2', for: 'C', ch: 2, if: 'solved:chalk', done: 'me.sat2', text: 'Go back, and sit in your chair', hints: ['It’s your own chair that you’re going to sit on. It’s on good boards.', 'Up the steps.', '*Sit on the chair*.'] },

    { id: 'd_desk', for: 'D', ch: 2, done: 'want_key|held:lightcard', not: '!want_key !held:lightcard', text: 'See how somebody could have put out the light', hints: ['There’s one place in the whole house where you can do that.', 'It’s the prompt corner, west of the stage. There are five taps, with no names to them; and there’s a desk.', '*Open the drawer*.'] },
    { id: 'd_key', for: 'D', ch: 2, if: 'want_key', done: 'held:lightcard', text: 'Get into the locked drawer', hints: ['Mr. Crisp has the key. He’s up in the office, and there’s an iron wall between you and his stairs.', '{B} can get to him. Ask them to send you the key.', 'When it’s come along the wire: *open the drawer*.'] },
    { id: 'd_card', for: 'D', ch: 2, if: 'held:lightcard', done: 'plan_sent', text: 'Find out how the four chairs were set, and let {C} have it', hints: ['You know how the light went. But where was everybody sitting?', 'Somebody set those chairs, and he never throws anything away. He’s up the fly ladder. *Ask Ignatius about the setting*.', 'Then *send the plan to the viola*.'] },
    { id: 'd_sit2', for: 'D', ch: 2, if: 'held:lightcard plan_sent', done: 'me.sat2', text: 'Go back, and sit in your chair', hints: ['“Be back in your chair before they strike a light.”', 'The stage. It’s nine steps from the taps.', '*Sit on the chair*.'] },

    { id: 'wait2', ch: 2, if: 'me.sat2', done: 'two', quiet: true, hints: ['You’ve done your part. They’ll be back.', 'You could tell them what you’ve found. An empty house carries.', 'The strip at the top shows you who isn’t sitting yet. They may want something that you’ve got. Ask.'] },
    { id: 'd_taps', for: 'D', ch: 2, if: 'two', done: 'all_taps', text: 'Turn the taps, one at a time, and ask what goes dark', hints: ['West, to the prompt corner. There are five of them, with numbers.', '*Turn tap 1*; and ask what went. And so on. One of them only you can see.', 'If nobody has seen anything, then they aren’t in their chairs. Call them back, and try that one again.'] },
    { id: 'eyes', not_for: 'D', ch: 2, if: 'two', done: 'all_taps', text: 'Stay in your chair, and say what goes dark', hints: ['{D} is at the gas table, and can’t see a thing from there. You can.', 'Sit still, and watch. When something goes dark, say *what*.', 'The front of the stage; the house; over your head; or the sides.'] },
    { id: 'd_gas', for: 'D', ch: 2, if: 'all_taps', done: 'solved:gas', text: 'Do it the way that it was done', hints: ['The card from the drawer has got the order on it. It only doesn’t say which tap is which.', '*Examine the gas table*. The float’s the front of the stage; the battens are overhead; the wings are the sides.', '3, 5, 1, 4, 2.'] },
    { id: 'd_rests', for: 'D', ch: 2, if: 'solved:gas', done: 'solved:rests', text: 'Work out who had the time', hints: ['It’s nine steps there. Whoever it was had to get up in the middle of a quartet.', 'Ask all of them what they’ve got from bar 106 to the end. It’s printed in their parts. Then *read your card*.', 'The first violin never rests. Second, 112 to 114. Viola, 106 to 111. Yours is 109 to 116; and that’s eight bars.'] },
    { id: 'my_rests', not_for: 'D', ch: 2, if: 'solved:gas', done: 'solved:rests', text: 'Tell {D} when you rest, from bar 106 on', hints: ['It’s printed in your part, near the end. {D} has got the pencil.', '*Examine your part*.', { A: 'You don’t rest at all.', B: 'You rest from 112 to 114.', C: 'You rest from 106 to 111.' }] },
    { id: 'm2', ch: 2, if: 'solved:rests', done: 'never', text: 'Find the wrong note in your second movement', by: 'solved:m2_', hints: ['There, and back again, as in a mirror. The way back ought to be the same road.', '*Examine your part*. Put a finger on the first note, and one on the last, and bring them together.', 'If you can’t see it, ask inside the puzzle: it has hints of its own.'] },
    { id: 'tell2', not_for: 'C', ch: 2, if: 'solved:rests', by_if: 'solved:m2_', done: 'solved:word2', text: 'Tell {C} your letter', hints: ['{C} has the pencil. Say your letter out loud: the one that’s *printed*.', 'From the top: first violin, second violin, viola, cello.', { A: 'Yours is a C.', B: 'Yours is an A.', D: 'Yours is an E.' }] },
    { id: 'word2', for: 'C', ch: 2, if: 'solved:m2_c', done: 'solved:word2', text: 'Ask the other three for their letters, from the top', hints: ['You’ve got the pencil. You want one letter from each: first violin, second violin, yours, cello.', 'When you’ve got all four, *read your card*.', 'CAGE.'] },
    { id: 'd_cage', for: 'D', ch: 2, if: 'solved:word2', done: 'cage_open', text: 'Find a cage that somebody’s hidden', hints: ['There are some old painted cloths that nobody’s had out since before the fire. They’re leaning on something.', 'The scene dock’s east of the stage.', '*Pull the cloths*.'] },
    { id: 'cages', not_for: 'D', ch: 2, if: 'solved:word2', done: 'cage_open', text: 'Look for a cage', hints: ['There’s a cage at every end of this house. Only one of them was here in 1891, and has been hidden since.', 'It isn’t the cashier’s, or the parrot’s; and the one in the trap room came in this week.', 'It’s {D} who can get at it. Have them look behind the scenery.'] },
    { id: 'd_flowers', for: 'D', ch: 2, if: 'cage_open', done: 'held:cagecard', text: 'See what’s in it', hints: ['It’s a foot deep in something brown.', 'There’s a card wired to the bars, and something shiny at the bottom.', '*Search the cage*.'] },
    { id: 'a_front', for: 'A', ch: 2, if: 'cage_open', done: 'me.saw_iron', text: 'See what the iron weighs', hints: ['It’s time that you were all on the same side. It’s painted on the front of it.', 'You’re the one who can see the front.', '*Examine the iron*.'] },
    { id: 'b_weights', for: 'B', ch: 2, if: 'cage_open', done: 'me.told_14', text: 'Ask Mr. Crisp about his weights', hints: ['It’s time that you were all on the same side. {A} wants to know what can be put on the cradle; and what can’t.', 'Mr. Crisp’s in the office, west of the circle.', '*Ask Mr. Crisp about the weights*. Then tell {A}.'] },
    { id: 'c_weights', for: 'C', ch: 2, if: 'cage_open', done: 'me.saw_weights', text: 'See what weights there are', hints: ['It’s time that you were all on the same side. {A} wants to know what there is to put on the cradle.', 'They’re in the trap room.', '*Examine the weights*. Then tell {A} the numbers.'] },
    { id: 'd_half', for: 'D', ch: 2, if: 'held:cagecard', done: 'me.told_half', text: 'Ask Ignatius how to get the iron up', hints: ['It’s time that you were all on the same side. Only one man knows how much goes on that cradle.', 'He’s up the fly ladder.', '*Ask Ignatius how to lift it*. Then tell {A}.'] },
    { id: 'a_iron', for: 'A', ch: 2, if: 'me.saw_iron', done: 'solved:iron', text: 'Find out what to put on the cradle', hints: ['You know what she weighs. Ask the other three: how much of it goes on the cradle, and which weights there are, and which to leave alone.', 'Then *read your card*. It wants half of 64 hundredweight, less one.', '31: the 2, the 6, the 7 and the 16. Never the 14.'] },
    { id: 'tell_iron', not_for: 'A', ch: 2, if: 'cage_open', by_seat: { B: 'me.told_14', C: 'me.saw_weights', D: 'me.told_half' }, done: 'solved:iron', text: 'Tell {A} what you’ve found out about the weights', hints: ['{A} has the pencil, and only knows what’s painted on the front.', 'It wants three things: how much; which weights there are; and which one not to touch.', { B: 'Not the fourteen: it’s cracked.', C: '2, 6, 7, 11, 14, 16, 17, 19 and 21.', D: 'Half of what she weighs, less one for the cradle.' }] },
    { id: 'heave', ch: 2, if: 'heaving', done: 'ch>=3', text: 'Lift the iron, all four of you at once', hints: ['There’s a handle at each corner: two on each side.', 'You’ve got to be next to it: in front of the iron, or behind it on the stage.', '*Lift the iron*. She goes up when the fourth of you takes hold.'] },

    // ---------------------------------------------------------------- what did the others do?
    { id: 'look_in', ch: 3, done: 'never', by: 'LENS', text: 'See what’s been left in the instrument that you’ve got now', hints: ['You’ve all changed places. What you’ve got now isn’t yours; and it rattles.', { A: '*Examine the cello*. Tip it to the candle, and look in at the hole.', B: '*Examine the viola*. Tip it to the candle, and look in at the hole.', any: '*Examine the violin*. Tip it to the candle, and look in at the hole.' }, 'There are three things to find, and you move the light about. It has hints of its own.'] },
    { id: 'a_read', for: 'A', ch: 3, if: 'solved:lens_a', done: 'me.read_conf', text: 'Read what was in the cello', hints: ['It’s a page of an old part, with writing in the rests.', 'You’ve got it on you.', '*Read the old cello part*.'] },
    { id: 'a_cole', for: 'A', ch: 3, if: 'me.read_conf', done: 'cole_told', text: 'Show it to the man who was up aloft', hints: ['Somebody let down the iron because the lights had gone. He’s never known why they went.', 'Up the fly ladder.', '*Show the old cello part to Ignatius*.'] },
    { id: 'a_plum', for: 'A', ch: 3, if: 'cole_told', done: 'thumb', text: 'Show it to the man who was at the door', hints: ['Mr. Plum has had his thumb on one line of that book all evening. He’d move it for the right person.', 'West, and west again, to the stage door.', '*Show the old cello part to Mr. Plum*.'] },
    { id: 'a_sit3', for: 'A', ch: 3, if: 'thumb cole_told', done: 'me.sat3', text: 'Go back to the stage, and sit down', hints: ['You’ve got a date to tell {B} about, later on.', 'East, and east again.', '*Sit on the chair*.'] },

    { id: 'b_read', for: 'B', ch: 3, if: 'solved:lens_b', done: 'me.read_bloom', text: 'Read what was in the viola', hints: ['It’s a letter that was never sent.', 'You’ve got it on you.', '*Read the marigold letter*.'] },
    { id: 'b_dovey', for: 'B', ch: 3, if: 'me.read_bloom', done: 'dovey_asked', text: 'Show it to the man who wrote it', hints: ['“A.D.” There’s a small careful person who sat in this chair.', 'Down the trap steps; and west, through the beads.', '*Show the marigold letter to Mr. Dovey*.'] },
    { id: 'b_sum', for: 'B', ch: 3, if: 'dovey_asked', done: 'dovey_told', text: 'Finish his sum for him', hints: ['What was on the lid; and how much would the wedge have stood?', 'There are fourteen pounds to a stone.', 'It had 139 pounds on it, and it would have stood 168. There were 29 to spare.'] },
    { id: 'b_noise', for: 'B', ch: 3, if: 'dovey_told', done: 'dovey_heard', text: 'Ask him what he heard when the iron came down', hints: ['There were two noises. He’s always known which was the first.', 'He’s in the band room.', '*Ask Mr. Dovey when the iron came down*.'] },
    { id: 'b_sit3', for: 'B', ch: 3, if: 'dovey_told dovey_heard', done: 'me.sat3', text: 'Go back to the stage, and sit down', hints: ['You’ll have to tell them about the sum. And about those music stands.', 'East, through the beads; and up.', '*Sit on the chair*.'] },

    { id: 'c_read', for: 'C', ch: 3, if: 'solved:lens_c', done: 'me.read_fivers', text: 'Look at what was in the first violin', hints: ['Nobody’s ever unrolled it.', 'You’ve got it on you.', '*Examine the banknotes*.'] },
    { id: 'c_felix', for: 'C', ch: 3, if: 'me.read_fivers', done: 'felix_told', text: 'Show it to the man who was paid', hints: ['He’s standing in the rain. You can go by the front, now: the iron’s up.', 'South to the stalls; south to the foyer; south again, out under the canopy. *Show the banknotes to Felix*.', 'He wants to hear what the viola had: A, E, A, F, A, E, D.'] },
    { id: 'c_penny', for: 'C', ch: 3, if: 'felix_told', done: 'penny_told', text: 'Ask him about his clean pennies', hints: ['You’re out there with him, and there’s something the matter with the money in his case.', 'Every one of those pennies has been polished.', '*Ask Felix about the clean pennies*.'] },
    { id: 'c_sit3', for: 'C', ch: 3, if: 'felix_told penny_told', done: 'me.sat3', text: 'Go back to the stage, and sit down', hints: ['You’ve got a tin in your pocket, and you’d like to put it down.', 'North, and north, and north again.', '*Sit on the chair*.'] },

    { id: 'd_hand', for: 'D', ch: 3, if: 'seen_pencil', done: 'solved:hand', text: 'Find out whose writing it is', hints: ['You’ve seen that hand before. It’s on the letter that brought you here.', 'Who else has she written to? Mr. Crisp keeps everything on a spike. The office is off the circle: south, south, up, and west. *Ask Mr. Crisp who writes to him*.', 'The letter that hired the house; the card off the front stairs; the cleaner’s bill.'] },
    { id: 'd_sit3', for: 'D', ch: 3, if: 'solved:hand', done: 'me.sat3', text: 'Go back to the stage, and sit down', hints: ['You know whose writing it is. You’ll have to tell {B}, later on.', 'East; down; north; and north again.', '*Sit on the chair*.'] },

    { id: 'wait3', ch: 3, if: 'me.sat3', done: 'three', quiet: true, hints: ['You’ve done your part. They’ll be back.', 'You could tell them what you were told. They’re finding out the same minute, from the other side.', 'The strip at the top shows you who isn’t sitting yet. They may be stuck. Ask.'] },
    { id: 'a_minute', for: 'A', ch: 3, if: 'three', done: 'solved:minute', text: 'Put the minute together', hints: ['You’ve got the pencil. *Read your card*: there are eight things that happened, and you want to know what came after what.', 'Ask {C} what Felix had his hand out for, and when. Ask {B} about the two noises. Ask {D} what Mr. Hallett clapped at.', 'The bass gets up. The gas goes. The page isn’t there. Mr. Cole lets go. The iron lands. She falls. One man claps. The bass strikes a match.'] },
    { id: 'my_minute', not_for: 'A', ch: 3, if: 'three', done: 'solved:minute', text: 'Tell {A} what came after what', hints: [{ B: 'You’ve been told about two noises. Which of them was first?', C: 'Felix turned over, and there wasn’t a page. Was it light, still? And had the iron come down yet?', D: 'You’ve read why Mr. Hallett clapped. What had he heard? And when did he stop?' }, { B: 'If you’ve forgotten, *ask Mr. Dovey when the iron came down*.', C: 'If you’ve forgotten, *ask Felix when he turned the page*.', D: 'If you’ve forgotten, *ask Mr. Crisp about Mr. Hallett’s letter*.' }, { B: 'First the iron landed, and blew out the candles. Then there was the other noise: the lid.', C: 'First the gas went. Then he turned over, and there wasn’t a page. Then the iron came.', D: 'First the lid fell. Then Mr. Hallett clapped. Then somebody struck a match.' }] },
    { id: 'm3', ch: 3, if: 'solved:minute', done: 'never', text: 'Find the wrong note in your third movement', by: 'solved:m3_', hints: ['The same, upside down: as if it stood at the edge of a pond.', '*Examine your part*. What goes up on the bank comes down by as much in the water. The middle line stays where it is.', 'If you can’t see it, ask inside the puzzle: it has hints of its own.'] },
    { id: 'tell3', not_for: 'D', ch: 3, if: 'solved:minute', by_if: 'solved:m3_', done: 'solved:word3', text: 'Tell {D} your letter', hints: ['{D} has the pencil. Say your letter out loud: the one that’s *printed*.', 'From the top: first violin, second violin, viola, cello.', { A: 'Yours is a D.', B: 'Yours is an E.', C: 'Yours is an A.' }] },
    { id: 'word3', for: 'D', ch: 3, if: 'solved:m3_d', done: 'solved:word3', text: 'Ask the other three for their letters, from the top', hints: ['You’ve got the pencil. You want one letter from each: first violin, second violin, viola, and your own.', 'When you’ve got all four, *read your card*.', 'DEAF.'] },
    { id: 'b_who', for: 'B', ch: 3, if: 'solved:word3', done: 'solved:who', text: 'Say who the second violin is', hints: ['You’ve got the pencil, and it’s your chair. *Read your card*.', 'Ask {A} what was under Mr. Plum’s thumb. Ask {D} whose the writing was. And what didn’t happen, when the stands went over?', 'She went out with Mr. Reeve, and came in again on August 6, 1912, with a bucket. She never turned around: she can’t hear. She’s the charwoman.'] },
    { id: 'my_who', not_for: 'B', ch: 3, if: 'solved:word3', done: 'solved:who', text: { A: 'Tell {B} what was under Mr. Plum’s thumb', C: 'Tell {B} who polishes the pennies', D: 'Tell {B} whose the handwriting was' }, hints: ['{B} has the pencil now.', 'You’ve got a piece of this that nobody else has got.', { A: 'She came back in on August 6, 1912.', C: 'The charwoman polishes them; and she’s never once answered him.', D: 'It’s one person: the letters, and WET FLOOR, and the cleaner’s bill. “E. Reeve, Mrs.”' }] },

    // ---------------------------------------------------------------- all
    { id: 'b_give', for: 'B', ch: 4, done: 'ada', text: 'Give her back her violin', hints: ['It’s no good talking to her back. And it’s no good talking.', 'You’ve been sitting in her chair. It was never your violin.', '*Give the violin to the charwoman*.'] },
    { id: 'hush', not_for: 'B', ch: 4, done: 'ada', text: 'Let {B} go first', hints: ['It isn’t you that she’s looking at. It’s what {B} has got hold of.', 'Let {B} go first, for once.', '{B} has something to give her.'] },
    { id: 'c_how', for: 'C', ch: 4, if: 'ada', done: 'solved:four', text: 'Tell her how many', hints: ['She’s holding out the slate to you. You’re in the middle of it: you’ve always been.', '*Ask Ada how many*. Then get one line from each of the others: who did it, what they did, and what for.', 'Ormerod, the page, twenty pounds. Reeve, the gas, five pounds. Dovey, two bolts, a surprise. Cole, the iron, a standing order. Take away any one of them, and nobody falls.'] },
    { id: 'my_how', not_for: 'C', ch: 4, if: 'ada', done: 'solved:four', text: 'Tell {C} what yours did, and what for', hints: ['{C} has the slate, and has to get all four of them on to it.', { A: 'You’ve had it from Mr. Cole, and from Edmund Reeve.', B: 'You’ve had it from Mr. Dovey.', D: 'You had the order, from Mr. Cole, before anybody.' }, { A: 'Reeve turned out the gas, for five pounds. Cole let down the iron: it was an order.', B: 'Dovey drew two bolts: it was to be a surprise, with flowers.', D: 'Cole let down the iron, because he’d been told to, if the lights failed and the band stopped.' }] },
    { id: 'say_who', ch: 4, if: 'gathered', done: 'confessed', text: 'Say who knew about more than one', hints: ['Three of them each thought that it was only them. Who paid for two?', 'Four five-pound notes in a violin, and five pounds on the stairs; and it was all to be “an effect”. It’s in one handwriting. And what was in the last chord?', '*Accuse*: Sir Julian Fairfax bought the last page and the dark, so that nobody would read her name in the last chord.'] },
    { id: 'c_tin', for: 'C', ch: 4, if: 'confessed', done: 'told', text: 'Open the tobacco tin', hints: ['She wants a last chord. You’ve got most of a last page in your pocket.', 'Four rolls; one to a desk.', '*Open the tin*.'] },
    { id: 'page', ch: 4, if: 'told', done: 'never', by: 'solved:page_', text: 'Put the last page in order', hints: ['Seven strips, one bar on each. It’s a tune that never lets go.', '*Examine the strips*. Every bar begins on the note that the last one ended on.', 'Start from where bar 116 left off. There’s only ever one that fits.'] },
    { id: 'page_wait', ch: 4, if: 'told !rows', by_if: 'solved:page_', done: 'rows', quiet: true, hints: ['Yours is in order. The others are still at it.', 'You could look over somebody’s shoulder. It’s allowed, now.', 'Every bar begins on the note that the last one ended on. Tell them that, if they’re stuck.'] },
    { id: 'last', ch: 4, if: 'rows', done: 'never', by: 'solved:last_', text: 'Find the last note of your part', hints: ['He burned it. But nobody thought of burning the bar before.', '*Examine the strips*, and look at where the seventh one ends.', { A: 'It’s a C.', B: 'It’s an A.', C: 'It’s a D.', D: 'It’s an E.' }] },
    { id: 'last_wait', ch: 4, if: 'rows !known', by_if: 'solved:last_', done: 'known', quiet: true, hints: ['You’ve got yours. Keep it to yourself.', 'The others are still looking for theirs.', 'It’s the note that their seventh strip ends on.'] },
    { id: 'light', ch: 4, if: 'known', done: 'chosen', text: 'Say how much light she’s to have', hints: ['She’s asked all four of you. There isn’t a wrong answer.', 'Talk about it. It goes by what most of you want.', '*Decide*.'] },
    { id: 'play_a', for: 'A', ch: 4, if: 'chosen', done: 'n_a', text: 'Play the last note of your part', hints: ['From the top.', 'That’s you.', '*Play*.'] },
    { id: 'play_b', for: 'B', ch: 4, if: 'chosen', done: 'n_b', text: 'Press her shoulder, when it’s her turn', hints: ['From the top: the first violin goes before you.', 'As soon as you hear {A}’s note, she wants to know.', '*Play*.'] },
    { id: 'play_c', for: 'C', ch: 4, if: 'chosen', done: 'n_c', text: 'Play the last note of your part, after the two violins', hints: ['From the top: you come third.', 'Wait for the second violin.', '*Play*.'] },
    { id: 'play_d', for: 'D', ch: 4, if: 'chosen', done: 'done', text: 'Play the last note of all', hints: ['From the top: you come last.', 'Wait for the viola.', '*Play*.'] }
  ];
  // One that says by, by_if, by_seat or not_for is really one for each of them: the same step, and everybody has their own.
  var STEPS = [];
  OBJ.forEach(function (o) {
    if (!o.by && !o.by_if && !o.by_seat && !o.not_for) { STEPS.push(o); return; }
    ['A', 'B', 'C', 'D'].forEach(function (x) {
      if (o.not_for === x) return;
      var n = Object.assign({}, o, { id: o.id + '_' + low(x), for: x }), more = o.by_if ? o.by_if + low(x) : o.by_seat ? o.by_seat[x] : '';
      if (o.by) n.done = o.by === 'LENS' ? 'solved:' + LENS_OF[x] : o.by + low(x);
      if (more) n.if = (o.if ? o.if + ' ' : '') + more;
      STEPS.push(n);
    });
  });
  S.steps = STEPS.map(function (o) { return o.id; });
  function when(o, more) { return 'ch=' + o.ch + (o.for ? ' is' + o.for : '') + (o.if ? ' ' + o.if : '') + (more ? ' ' + more : ''); }
  S.goals = STEPS.filter(function (o) { return !o.quiet; }).map(function (o) { return { id: 'g_' + o.id, if: when(o), text: o.text, done: o.done }; });
  // (two small things can be open at once: what's shown is the later of the two, so that's the one a hint is about)
  S.hints = STEPS.slice().reverse().map(function (o) { return { id: o.id, if: when(o, /^ch>=/.test(o.done) ? '' : o.not || '!' + o.done), tiers: o.hints }; }).concat([
    { id: 'help_others', if: '!done', tiers: ['You’ve done your part, for now. Ask the other three what they’re stuck on.', 'One of them needs something that only you can see. Look at what you’ve got, and read it to them.', 'If nobody knows, have them ask for a hint as well: each of you gets a different one.'] },
    { id: 'any', tiers: ['There’s nothing left to find. Say good night to one another properly.'] }
  ]);

  // ================================================================ WHO KNEW
  S.accuse = {
    if: 'gathered !confessed',
    notYet: 'Not yet. You’d only be pointing at the first person who looked sorry; and they all do.',
    suspects: ['felix', 'dovey', 'ignatius', 'plum', 'barnaby', 'fairfax'],
    hows: [{ id: 'pushed', label: 'Went down, and drew the bolts' }, { id: 'bought', label: 'Bought the last page, and the dark' }, { id: 'brake', label: 'Gave the order to let down the iron' }, { id: 'told', label: 'Told everyone that she’d run away' }],
    whys: [{ id: 'money', label: 'For the money that was in it' }, { id: 'love', label: 'Because she loved somebody else' }, { id: 'name', label: 'So that nobody would read her name in the last chord' }, { id: 'fun', label: 'For a good story, at dinner' }],
    labels: { who: 'Who knew about more than one?', how: 'What did he do?', why: 'What for?' },
    answer: { who: 'fairfax', how: 'bought', why: 'name' },
    reveal: function (ctx) {
      var St = ctx.S, ans = S.accuse.answer, v = St.lanes.filter(function (x) { return St.p[x].joined && !St.p[x].co && St.accuse[x]; });
      var miss = { who: 0, how: 0, why: 0 }, right = 0;
      v.forEach(function (x) { var a = St.accuse[x], ok = true; ['who', 'how', 'why'].forEach(function (k) { if (a[k] !== ans[k]) { miss[k]++; ok = false; } }); if (ok) right++; });
      if (right * 2 <= v.length) {
        // nobody is told who was wrong; only which of the three to look at again, and everybody may say a new one
        ctx.all(miss.who * 2 >= v.length ? 'You say it, and she watches you say it; and she looks along the row at the back.\n“No,” says Ada Cade. “HE only knew about his own. You can see it on him. Who was it that *paid*?”'
          : miss.how * 2 >= v.length ? 'You say it, and she watches you say it.\n“No,” says Ada Cade. “He never touched a thing. He’d tell you so himself. He *would* tell you so; that’s how I know. What did he BUY?”'
          : 'You say it, and she watches you say it. She very nearly nods.\n“But what FOR?” says Ada Cade. “He’d had the whole quartet! There was only the one page that he couldn’t do with. What’s on it? I *told* him what was on it. It’s on that half a sheet.”');
        Object.keys(St.accuse).forEach(function (x) { delete St.accuse[x]; St.pf[x].accused = 0; });
        return;
      }
      ctx.all('Nobody’s pointed. It’s only that, one after another, all of you have turned your heads the same way.\nUp on the right a red spark gets brighter; and then it goes out.\n“Yes,” says the pleasant, tired voice. “I think that’s me.”\nHe takes a long time over it. You hear him on the stair; and then you see him, coming down through the stalls with his hat in his hand, past row after row of red seats, like somebody looking for his number.\n@fairfax: I bought two small things. I bought a page from somebody who needed the money; and I bought five minutes of the dark from somebody else. I told each of them that it was for an effect. I never told either of them about the other. I don’t believe I even told *myself*.\n@fairfax: I was to stand up, after the last chord. So I thought: but if there *isn’t* one. And I shouldn’t have to lie to anybody. I’ve been rather proud of that.');
      ctx.all('He’s got as far as the lamp. She’s watching his mouth.\n@fairfax: There was a noise. I’ve always wondered. I thought that it was part of the… What *was* that noise?\nNobody tells him. Mr. Dovey’s looking at the floor; so he looks at the floor, too. There’s a line in it, as thin as a hair. He follows it, all the way around. The second chair’s standing in the middle.\nYou see him get there.\n@fairfax: Oh, no. No. Nobody *said*.\n@plum: You might have asked, sir. Any time in the twenty-one years.\n“Well?” says Ada Cade. She’s put her hand out flat, like somebody waiting for her change. “AFTER THE LAST CHORD. I’ve got it in writing. So we’d better *have* one.”');
      ctx.act('set:confessed');
      ctx.to('C', 'There’s a tobacco tin in your pocket. You’d forgotten that you were holding on to it. (*Open the tin*.)');
    }
  };

  // ================================================================ HOW MUCH LIGHT?
  S.choices = {
    if: 'known !chosen', title: 'How much light?',
    options: [
      { id: 'all', label: 'All of it', sub: 'The chandelier and everything' },
      { id: 'one', label: 'One lamp', sub: 'On the second desk' },
      { id: 'none', label: 'None', sub: 'As it was; but with everybody here' }
    ],
    done: function (ctx) {
      var F = ctx.S.flags;
      if (F['chose:all']) ctx.all('“All of it,” you tell her.\n@barnaby: All of… You don’t mean the *chandelier*.\nNobody says that they don’t.\n@barnaby: That’s forty-eight burners! That’s eleven shillings an hour!\nHe looks at her. He looks around at his theater, or what can be seen of it. And then he’s gone, a good deal faster than you’d have thought he could, with his coattails out; and you hear him on the stairs, shouting for a taper.\nIt comes up from the middle, a ring at a time. It hasn’t been lit since the Coronation. There’s gold on *everything*. There are nine hundred red seats, and every one of them’s looking at you; and up over the arch there’s a gilt child with a chipped wing, sound asleep, who’s slept through the whole of it.');
      else if (F['chose:one']) ctx.all('“One,” you tell her. “Just the one.”\nMr. Cole takes hold of the lamp by its stalk, and walks it over the boards, until it’s next to the second chair; and he turns it up with his finger and thumb, the way you do for somebody who’s reading.\nThen they go, all of them, and stand where it doesn’t reach. The lights go down: the front; the house; overhead; the sides. Somebody’s counting, under their breath.\nIt leaves a yellow ring on the floor, about as wide as a dinner table. There are five people in it. There isn’t anything else in London.');
      else ctx.all('“None,” you tell her.\nShe looks at your mouth, to see if she’s got that right. She thinks about it. Then she bends down, and unlaces her boots, and puts them side by side under the chair, as you would at the edge of the sea; and she sets both her feet flat on the boards, in gray stockings, with a darn in each heel.\n“Go ON, then,” she says.\nThe front. The house. Overhead. The sides. There’s a small blue star, a long way off; and then Mr. Plum puts up his thumb, and there isn’t.\nIt’s just as dark as it was, and it’s just as quiet. The only difference is that everybody’s *here*. You don’t need to see it. You’ve had those seven bars in your hands, one at a time, for a quarter of an hour.');
      ctx.to('A', 'You breathe in. Four other people breathe in with you.\nFrom the double bar. You get to the foot of bar 116; and your hand goes out for the page, as it always does; and there’s a *page*.\nIt’s like stepping off a curb that you’ve been standing on since you were a child. You’ve hardly got anything to do, in the last seven bars. You’re a long way up, out of everybody’s way, holding a door open. She’s written over it, very small: “Listen.”');
      ctx.to('B', 'She’s got the violin, and you’ve got her shoulder. That’s how you’ve settled it. She can feel the bow, and the boards, and the edge of the thing in her teeth; but she can’t tell if she’s *with* them. So you’re her ears. You press with your thumb for “now”, and with a finger for “wait”.\nFrom the double bar. Bar 116; and then she’s over it, and going on. Her shoulder’s like a bird under your hand. By bar 119 you’ve stopped having to tell her anything.');
      ctx.to('C', 'From the double bar; and over the edge. Bar 117.\nYou’ve got the *tune*.\nYou hadn’t believed it. You’d had it in your hands, in strips, and you’d thought: no, I’ve got somebody else’s. But it’s the viola. The others have all gone up, or down, out of the way; and there’s a long quiet tune in the middle of the last page, and it’s yours, and there’s nobody on top of it. She’s written over it: “Sing.”\nIn twenty-one years nobody’s ever been told.');
      ctx.to('D', 'From the double bar. That’s eight bars’ rest. You’ve had them all your life, and you know now what they’re long enough for.\nYou stay where you are.\nOne. Two. Three. Four. Five. Six. Seven. Eight. It gets to the foot of bar 116, where it’s always stopped; and there’s a great hole in the middle of the air, and everybody’s looking at you; and it’s *yours*. You come in underneath, all by yourself. So that’s what it was for. The bass doesn’t go away so as to leave them in the dark. It goes away so that it can come back.');
      ctx.all({ A: 'Seven bars. And then there’s a straight clean edge; and everybody’s bow has stopped.\nOne note to each of you. From the top.\n(*Play*.)', any: 'Seven bars. And then there’s a straight clean edge; and everybody’s bow has stopped.\nOne note to each of you. From the top.' });
      ctx.act('set:chosen');
    }
  };

  // ================================================================ 10.43
  S.scripts.the_end = [{ then: function (ctx) {
    var F = ctx.S.flags, how = F['chose:all'] ? 'all' : F['chose:one'] ? 'one' : 'none';
    ctx.act('until:22:43 bsfx:bow_chord');
    ctx.all('C. A. D. E.\nNobody lets go of it.\nYou’ve been reading from the top all night. You can feel it go along the row; you all get there at the same time.\n“That’s her *name*,” says somebody.\nIt’s seventeen minutes to eleven.');
    ctx.all(how === 'all' ? 'And then there’s somebody standing up. He isn’t where you’d left him. He must have run; at his age; and he’s holding on to the gilt, in the front of the stage box, in the light of forty-eight burners, with his hair on end.\n@fairfax: Ladies and gentlemen. I was asked to say, after the last chord, whose quartet this was. I’m afraid that I’m a little late. It is by Miss Ada Cade. Every note of it. It always was.\nHe says it to nine hundred empty seats. It goes out over the stalls, and up; and it goes all the way around; and it comes back. An empty house *carries*.\nShe can’t have heard. But she’d been watching his mouth.\n“THERE,” says Ada Cade. “That wasn’t so bad.”'
      : how === 'one' ? 'Somebody has come into the light. He’s only come one step. He gets down in front of the second chair, on one knee, and then the other, with a good deal of trouble, until his face is where she can see it; and he says something. You can see his lips go. He doesn’t give it any voice. It isn’t for you.\nIt takes him about as long as a line of small print. She listens to the whole of it, with her eyes.\n“Yes,” says Ada Cade. “I KNOW. But I do like to be told.”'
      : 'You can’t see a thing. So it’s only afterward that you’re told what happened; and it’s {B} who tells you, who’d had a hand on her shoulder.\nSomebody came over the boards, slowly, feeling for the edge of them with his foot. He found her hand. He turned it over, and opened it. And then, with one finger, in the palm of it, he wrote something down. It took him four letters. He waited; and then he wrote it again, from the top, as if he’d thought of it himself.\n“That’s right,” says a voice in the dark, a great deal too loud. “That’s how it’s SPELLED.”');
    ctx.all((how === 'none' ? 'Mr. Plum finds the tap again; and there you all are.\n' : '') + 'And then somebody claps. It’s Mr. Plum. It’s all of them: Mr. Crisp, with his hands over his head; Mr. Dovey, on the tips of his fingers; and a thin man in a good old coat, who can’t see what he’s doing.\nAda Cade looks from one pair of hands to the next. She’s got on the face that people wear when they’ve missed the joke.\nMr. Cole stops. He looks at his own two palms. He looks at the floor. And he puts on his cap; and he begins to *stamp*.\nThey all see it at the same moment. Ten people can make a good deal of noise, on an oak stage, over a hole, if they do it in time. The candlesticks jump. It goes along the boards, and up through the legs of the second chair.\nShe puts both her hands down flat on the seat. You watch it get to her.');
    ctx.to('A', 'There are three guineas each to come, and she counts them out of a biscuit tin. Then she won’t let you put down what you’re holding. “It’s no use in a CUPBOARD,” she says. She’s bought all four of them from Mr. Crisp, for ten pounds; and he thinks that he’s robbed her.\nOn the Tuesday you go and tell them at the tea shop. You say good-bye to the palm.\nAnd on a wet evening in the spring there’s a bill on the left-hand door at the Marigold. THE CADE QUARTET, it says; and underneath: “*Quartet, on seven notes*, by Ada Cade. The last page for the second time.” There’s a thin man under the canopy, reading it. He’s got his case under his arm, and it’s shut.\n“I’ve got a ticket,” he tells you. “I *bought* it.”');
    ctx.to('B', 'She comes on Thursdays, when you’ve got the children. She sits at the back, with one hand flat on the lid of the piano. They don’t bite *her*. She’ll put up a finger in the middle of something; and it’s always the wrong note, and she’s never explained it.\nYou did ask her how she’d done it, that night: how she could be washing the front steps, and then be under the stage, when there was an iron wall between the two, and no way around.\n“COAL-HOLE,” says Ada Cade.\nYou’ve got the second chair; she wouldn’t have it back. But she’s had the legs of it seen to. It doesn’t rock. And at the end of every concert there’s one place in the front row where you all four look, before you look at anybody else; and you see if she’s nodding.');
    ctx.to('C', 'Mr. Dovey’s asked if he might turn over for you. He’s got the viola part by heart. He’s had it by heart since 1891; only he’d never known how it came out.\nThere’s nothing now on the fourth hook. She’s wearing it. It’s a straw hat, twenty-one years out of the fashion, and it’s the beginning of November.\nAnd he’s finished the letter. It took him until Christmas; you’ve been shown it. *If you should care to*, it says; and he’s put, *come and look at some marigolds, in June. I understand that there are some at Kew.* She sent it back to him by the cash railway. She’d corrected the spelling; and at the bottom she’d written, “Forty dozen?”');
    ctx.to('D', 'Mr. Plum gives you back your own, blanket and all. “He’s been no trouble,” he says. “He’s had a nice sit-down.” He writes you out. And he leaves a bit of room on the line.\nYou play on Edmund Reeve’s, now, at the Marigold. You keep his old part on the stand, behind the new one. You’ve got eight bars’ rest, and you like to have something to read.\nIt’s a week before you see that there’s something new on it. It’s in pencil, in the eight empty bars, just under his: a clear upright hand, one line to a bar.\n*109. I know. 110. I know. 111. I know, you silly man.* It goes on like that. *112. I know. 113. I know. 114. I know. 115. I know.*\n*116. Now come in.*');
    ctx.all('But that’s all later on. Tonight it’s seventeen minutes to eleven, and it’s raining, and there’s a notice on the door that says CLOSED.\nShe’s got her chin down. She’s looking along the row, from one face to the next, like somebody counting change, and finding that there’s more of it than she’d thought.\n“Well, that was NICE,” says Ada Cade. “From the top.”');
    ctx.act('set:done set:end_' + how + ' end');
  } }];

  // ================================================================ WHAT THE STORY IS REALLY ASKING
  S.mysteries = [
    { id: 'chair', title: 'Who sat in your chair?', if: 'ch>=1', text: 'There were four of them, here, twenty-one years ago; and not one of them’s played it since.', done: 'one', answer: 'Felix Ormerod, Ada Cade, Arthur Dovey, Edmund Reeve. One’s been standing outside; one’s been sitting downstairs; one’s in a pencil line, in eight bars’ rest. And one had got a bucket.' },
    { id: 'wrote', title: 'Who wrote it?', if: 'solved:rail|solved:tune', text: 'Nineteen days, in October of 1891. It’s in all the books. It’s also in the gallery rail, nine months too early.', done: 'ch>=2', answer: 'Ada Cade did, in five years, on cuffs and on the backs of things. Julian Fairfax copied it out. It took him nineteen days.' },
    { id: 'light', title: 'What put out the light?', if: 'ch>=2', text: 'It’s the most famous ending in England. Nobody’s ever seen it written down.', done: 'solved:rests', answer: 'A cellist with eight bars’ rest, five pounds, and a card that told him which tap. And the candles were put out by three tons of iron, going by.' },
    { id: 'where', title: 'Where did she go?', if: 'clue:c_cade|clue:c_case', text: 'She ran off with the cellist, they say; without her hat, or her gloves, or her fare.', done: 'solved:minute', answer: 'Down. It was eleven feet, into forty dozen marigolds. He carried her out. She married him.' },
    { id: 'listening', title: 'Who’s listening?', if: 'ch>=1', text: 'Somebody’s hired a theater, and four strangers, for the sake of one evening. Somebody’s been putting cards on your stand.', done: 'solved:who', answer: 'The woman with the bucket; and she can’t hear a note. So she’d been watching your faces.' },
    { id: 'ends', title: 'How does it end?', if: 'clue:c_hers', text: 'Bar 124. One note to a part. He read it once, on a staircase, and burned it.', done: 'done', answer: 'C, A, D, E. From the top.' }
  ];

  S.keepsake = { name: 'The last page', keeper: 'Keeper of Bar 124', label: 'Four parts, one bar: C, A, D, E',
    svg: '<path d="M7.500 7q8-2 16.500-.4t16.800-.6l.7 34.500q-8.500 1.600-17 .2T7 41z" fill="#efe4c6" stroke="#8a6c40" stroke-width="1.400" stroke-linejoin="round"/><path d="M34.500 6.500l6.300-.5.7 34.500-6.500.6z" fill="#d9c79d" opacity=".7"/><g stroke="#8d7a58" stroke-width=".8" opacity=".8"><path d="M11 11.500h26M11 14h26M11 16.500h26M11 20h26M11 22.500h26M11 25h26M11 28.500h26M11 31h26M11 33.500h26"/></g><path d="M34.500 10.500v24" stroke="#5a4628" stroke-width="1.200"/><path d="M37 10.500v24" stroke="#5a4628" stroke-width="2"/><g fill="#33261a"><ellipse cx="17" cy="12.800" rx="2.300" ry="1.700" transform="rotate(-18 17 12.800)"/><ellipse cx="21" cy="22.500" rx="2.300" ry="1.700" transform="rotate(-18 21 22.500)"/><ellipse cx="25" cy="29.800" rx="2.300" ry="1.700" transform="rotate(-18 25 29.800)"/></g><path d="M12 38.300h15" stroke="#a88c5f" stroke-width="1.200" stroke-linecap="round" opacity=".7"/>' };

  // ================================================================ BRAIN TEASERS
  // Nothing to do with the night: something for whoever's waiting. Each of them has exactly one answer; the story's test works them out.
  S.riddles = (function () {
    // one rope, lying across itself three times; over: what it does the first time that it comes to each of the three (1 over, 0 under)
    function rope(over) {
      var P = [], N = 220, d = .62, i;
      for (i = 0; i <= N; i++) { var t = Math.PI + d + (2 * Math.PI - 2 * d) * i / N; P.push([32 + 8.6 * (Math.sin(t) + 2 * Math.sin(2 * t)), 21 - 7.4 * (Math.cos(t) - 2 * Math.cos(2 * t))]); }
      // the two ends, led away to either side
      var lead = function (a, b, side) { var L = []; for (var k = 1; k <= 14; k++) { var u = k / 14; L.push([a[0] + (a[0] - b[0]) * 5 * u + side * 16 * u * u, a[1] + (a[1] - b[1]) * 5 * u * (1 - u * .55)]); } return L; };
      var A = lead(P[0], P[3], P[0][0] > 32 ? 1 : -1).reverse(), Z = lead(P[N], P[N - 3], P[N][0] > 32 ? 1 : -1), Q = A.concat(P, Z), hit = [];
      var cut = function (a, b, c, e) { var r = [b[0] - a[0], b[1] - a[1]], s = [e[0] - c[0], e[1] - c[1]], m = r[0] * s[1] - r[1] * s[0]; if (!m) return 0; var u = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / m, v = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / m; return u > 0 && u <= 1 && v > 0 && v <= 1; };
      for (i = 0; i < Q.length - 1; i++) for (var j = i + 3; j < Q.length - 1; j++) if (cut(Q[i], Q[i + 1], Q[j], Q[j + 1])) hit.push([i, j]);
      var path = function (L) { return 'M' + L.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'); };
      var draw = function (L, cap) { return '<path d="' + path(L) + '" fill="none" stroke="#4a3823" stroke-width="5" stroke-linejoin="round" stroke-linecap="' + cap + '"/><path d="' + path(L) + '" fill="none" stroke="#dcc08a" stroke-width="3" stroke-linejoin="round" stroke-linecap="' + cap + '"/>'; };
      return draw(Q, 'round') + hit.map(function (h, k) { var c = over[k] ? h[0] : h[1]; return draw(Q.slice(c - 6, c + 8), 'butt'); }).join('');
    }
    var BAG = '<path d="M8.200 6.500C4 10.500 2.600 15 4 19.200c1 2.800 15 2.800 16 0 1.400-4.200 0-8.700-4.200-12.700z" fill="#c9b184" stroke="#6b5533" stroke-width="1.400" stroke-linejoin="round"/><path d="M8.200 6.500C9 4.800 8.400 3.400 7.600 2.200h8.800c-.8 1.200-1.400 2.600-.6 4.300z" fill="#dcc79c" stroke="#6b5533" stroke-width="1.400" stroke-linejoin="round"/><path d="M7.800 6.600h8.400" stroke="#8a3f35" stroke-width="1.800" stroke-linecap="round"/>';
    return [
      { id: 'qt_keys', by: 'plum', if: '!gathered', title: 'Ten keys, ten doors', worth: 20,
        ask: 'I had the labels off ’em to clean, duck. Ten keys; and ten doors. And did I write it down? I write everything down. I did not write that down.',
        spec: { kind: 'answer', type: 'number', answer: 45, max: 999, unit: 'tries', ask: 'If his luck’s as bad as it can be, how many times does he have to put a key in a lock before he knows which is which?',
          prompt: 'Ten keys, ten doors, and every key opens one of them. He only wants to know which is which; he needn’t open a door that he’s already sure of.',
          near: { '55': 'You’ve tried the last key every time. He needn’t. If it isn’t any of the other nine, then it’s that one.', '100': 'That’s every key in every door. He may be seventy, but he isn’t as slow as that.', '90': 'He’s allowed to remember which ones he’s done.', '9': 'That’s only the first door.', '10': 'That’d be if he were lucky.' } },
        hints: ['Take the first door by itself. How many keys does he have to try, at the worst?', 'Nine. If none of those nine fits, then it’s the tenth, and he needn’t even try it.', 'Then there are nine keys left for the second door: eight tries. Nine, and eight, and seven, and so on, down to one.'],
        done: 'Forty-five. And I did it in three. It’s the smell, duck: you can *smell* a coal-hole.',
        why: 'The worst that the first door can do to him is nine tries; the second, eight; and so on, down to one. That’s forty-five. The last key never has to be tried.' },

      { id: 'qt_knot', by: 'ignatius', if: '!gathered', title: 'Which one’s the knot?', worth: 30,
        ask: 'That’s the first thing I was taught. He threw four ropes down on the floor, and said, “One of those is going to have your fingers, boy.” Three of them come out straight when you pull. And one of them doesn’t.',
        spec: { kind: 'answer', type: 'choice', answer: 'c', cols: 2, ask: 'Somebody takes hold of both ends, and pulls. Which of them ties itself in a knot?',
          prompt: 'Look hard at every crossing, and at which part of the rope is on top.',
          options: [{ id: 'a', label: '1', svg: rope([1, 1, 0]) }, { id: 'b', label: '2', svg: rope([0, 0, 0]) }, { id: 'c', label: '3', svg: rope([0, 1, 0]) }, { id: 'd', label: '4', svg: rope([0, 0, 1]) }],
          near: { a: 'No: it slides off itself, and out it comes.', b: 'That one’s only lying on top of itself. Lift one end, and there’s nothing there at all.', d: 'No: it slides off itself, and out it comes.' } },
        hints: ['Start at one end, and go along the rope with a finger. Say what it does at every crossing: over; or under.', 'A rope can only lock itself if it’s held down, and then holds down, and then is held down again.', 'Over, under, over, under, over, under: there’s only one of them that never does the same thing twice running.'],
        done: 'That’s it. You can have your fingers back.',
        why: 'If it goes over twice running, or under twice running, then there’s a loop that can be lifted clear; and then there’s nothing left to hold it. Only the third one goes over and under by turns, all the way along.' },

      { id: 'qt_bags', on: 'sandbags', title: 'One of these is wrong', worth: 45,
        ask: 'Twelve sandbags, in a row, and a balance; and a piece of card in blue chalk: “ONE OF THESE IS WRONG. MAY BE HEAVY. MAY BE LIGHT. YOU’VE GOT THREE GOES. I.C.”',
        spec: { kind: 'weigh', n: 12, odd: 'either', tries: 3, name: 'bag', svg: BAG, lift: 1, prompt: 'Eleven of them weigh the same. One doesn’t, and nobody’s told you whether it’s heavier or lighter. Find it, in three weighings.' },
        hints: ['If you put six against six, then it’s certain to tip; and you’re hardly any wiser. Leave some of them on the floor.', 'Begin with four against four. If it balances, then it’s one of the other four; and now you’ve got eight that you know are good, to weigh them against.', 'If it tips: move some across to the other pan, take some off, and put good ones in their places. What changes tells you which lot it’s in. Aim for three bags or fewer before the last go.'],
        done: 'You put a cross on it, with the chalk. Underneath the card there’s another card: “THEN DON’T STAND UNDER IT.”',
        why: 'Every weighing can come out in three ways: left, right, or level. Three of them make twenty-seven; and there are only twenty-four things that could be the matter: twelve bags, each of them heavy or light.' },

      { id: 'qt_hands', by: 'dovey', if: 'asked_second !gathered', title: 'Sixty-six handshakes', worth: 25,
        ask: 'On the last night of the season everybody shakes hands with everybody else. Just the once. I get a little anxious, so I counted. There were sixty-six.',
        spec: { kind: 'answer', type: 'number', answer: 12, max: 999, unit: 'people', ask: 'How many of them were there?',
          prompt: 'Everybody shook hands with everybody else, once. There were sixty-six handshakes, all told.',
          near: { '11': 'Each of them shook eleven hands. But there’s somebody on the near end of the arm, as well.', '33': 'That’d be if they’d only each done it the once, and gone home.', '132': 'You’ve counted every handshake from both ends.', '66': 'It takes two; and they don’t go home after one.', '13': 'That would be seventy-eight.' } },
        hints: ['Try it with fewer. Three people: three handshakes. Four people: six.', 'The last one through the door shakes hands with everybody who’s there already.', 'One, and two, and three, and four… Go on adding until you get to sixty-six. And don’t forget the person who was in the room first.'],
        done: 'Twelve. That’s right. There ought to have been thirteen; but Mr. Siddons was in his cage.',
        why: 'Each of the twelve shakes eleven hands. That’s a hundred and thirty-two; but every handshake has been counted twice, once from either end. Sixty-six.' },

      { id: 'qt_sisters', by: 'felix', if: '!gathered', title: 'As many sisters', worth: 20,
        ask: 'I’ll give you one for a penny. I’ve got as many sisters as I have brothers. And my sister Nell’s got twice as many brothers as she has sisters. Mother used to count us at the door.',
        spec: { kind: 'answer', type: 'number', answer: 7, max: 99, unit: 'children', ask: 'How many of them were there, all together?',
          prompt: 'He has as many sisters as brothers. She has twice as many brothers as sisters.',
          near: { '6': 'You’ve left him out. People do.', '3': 'Half of them, maybe.', '4': 'That’s only the boys.', '8': 'One too many. Who are you counting twice?', '5': 'Then he’d have two of each; and she’d have three brothers, and one sister. It’s close.' } },
        hints: ['He doesn’t count himself when he counts his brothers. So there’s one more boy than there are girls.', 'And she doesn’t count herself when she counts her sisters.', 'If there were three girls, and four boys: he’d have three and three. And she’d have two sisters, and…?'],
        done: 'Seven! Four of us, and three of them; and one tin bath.',
        why: 'Four boys and three girls. He has three brothers and three sisters. Nell has four brothers and two sisters.' },

      { id: 'qt_bow', by: 'felix', if: 'solved:tune !gathered', title: 'A fiddle in one bow', worth: 25,
        ask: 'It’s wet enough to draw on the sidewalk. Look. That’s a fiddle, and I did it in one bow. I never lifted my finger; and I never went over the same bit twice.',
        spec: { kind: 'trace', w: 340, h: 268, pts: [[170, 16, 'the scroll'], [170, 84], [132, 150], [208, 150], [170, 252, 'the button']], lines: [[0, 1], [1, 2, 46], [1, 3, -46], [2, 3, 15], [2, 3, -15], [2, 4, 58], [3, 4, -58]],
          svg: '<rect width="340" height="268" rx="10" fill="#59636a"/><path d="M0 64h340M0 138h340M0 206h340M84 0v64M232 0v64M150 206v62M40 64v74M296 64v74M96 138v68M262 138v68" stroke="#4b545a" stroke-width="2"/><g stroke="#7e8a91" stroke-width="1.400" opacity=".55" stroke-linecap="round"><path d="M28 24l-4 12M66 44l-4 12M300 30l-4 12M270 48l-4 12M24 166l-4 12M58 226l-4 12M314 180l-4 12M284 232l-4 12M118 226l-3 9M226 236l-3 9"/></g>',
          prompt: 'Go along every line once, and only once, without lifting your finger.' },
        hints: ['Count the lines that meet at each of the points. Where it’s an even number you can always come in, and go out again.', 'There are two points where it’s an odd number: the scroll, and the top of the body. You’ve got to start at one of those, and end at the other.', 'Start from the scroll. Go down the one side to the waist; across, and back; and round the bottom.'],
        done: 'There you are. And now it’s raining on it. That’s the music business.',
        why: 'One line meets at the scroll, and three at the top of the body. At every other point there’s an even number. So you can only begin at the one, and end at the other.' },

      { id: 'qt_row', by: 'barnaby', if: '!gathered', title: 'Nobody sits next to anybody', worth: 30,
        ask: 'Here’s what I lie awake with. A row of twenty-five. The public comes in, one at a time; and it will *not* sit next to itself. It’ll go anywhere sooner. So I ask myself: what’s the smallest house that looks full?',
        spec: { kind: 'answer', type: 'number', answer: 9, max: 99, unit: 'people', ask: 'What’s the fewest who could be sitting in that row, so that the next one in has to sit down beside somebody?',
          prompt: 'One row, twenty-five seats, all in a line. The next person won’t sit beside anybody if there’s any way around it.',
          near: { '13': 'That’s every other seat. They’d do. But he could manage it with fewer.', '12': 'It can be done with fewer than that.', '8': 'Eight can only spoil twenty-four seats. There’d be one left.', '25': 'That’s full. He only wants it to look full.', '24': 'He’d like that very much. But he wants the fewest.' } },
        hints: ['Each of them spoils their own seat; and the one on either side.', 'So there can be two empty seats between one of them and the next: and neither of those is any good to anybody.', 'Each of them uses up three seats. How many threes do you need, to cover twenty-five?'],
        done: 'NINE! For a row of twenty-five! Do you know what that *is*? That’s a full house for three hundred and twenty-four! I’ve *had* that! I’ve had that on a Tuesday!',
        why: 'Everybody spoils three seats at the most: their own, and the two beside it. Eight of them can spoil twenty-four; so there’d be one left. It takes nine.' },

      { id: 'qt_lend', by: 'fairfax', if: 'met_fairfax !gathered', title: 'Yours, and everybody’s', worth: 25,
        ask: 'May I ask *you* something? It’s yours. You were given it, and you never asked for it. And everybody else uses it more than you do.',
        spec: { kind: 'answer', type: 'word', answer: ['name', 'your name', 'my name', 'a name'], max: 12, ask: 'What is it?', prompt: 'It’s yours; but other people use it more than you do.',
          near: { 'time': 'One would like to think so. No.', 'money': 'I can’t say that I’d noticed.', 'face': 'They look at it. They don’t use it.', 'voice': 'It’s closer than you know. No.', 'umbrella': 'You’ve been to my club.' } },
        hints: ['You can’t see it. You can hear it.', 'You sign for things with it.', 'You can lend it to somebody, for the time being. It isn’t so easy to hand it back.'],
        done: 'Yes. It’s a children’s riddle. I’ve always found it rather hard.',
        why: 'Your name. You very seldom have to call yourself.' },

      { id: 'qt_stairs', on: 'slate', if: 'ch>=1', title: 'Eighty-six steps and a bucket', worth: 40,
        ask: 'There’s a school slate hanging off the end of the banister, by its string, with a bit of chalk. It’s in capitals. “86 STEPS. ONE BUCKET DOES 12. TAP AT THE BOTTOM. I START AT THE TOP, SO AS NOT TO WALK ON THE WET. HOW MANY STEPS DO I GO UP?” And underneath, smaller: “(DON’T TELL HIM.)”',
        spec: { kind: 'answer', type: 'number', answer: 352, max: 9999, unit: 'steps', ask: 'How many steps does she climb, all told, with a full bucket?',
          prompt: 'Eighty-six steps, and the tap is at the bottom. One bucket washes twelve. She washes from the top down; and every time that the bucket’s done, she goes down and fills it, and climbs to the next dry step. Only the going up counts.',
          near: { '422': 'That’s from the bottom up; and she’d have to walk on all the wet ones. She’d sooner not.', '688': 'She doesn’t have to go all the way to the top every time.', '602': 'She doesn’t have to go all the way to the top every time.', '86': 'And that’s only the first bucket.', '266': 'You’ve left out the first time up.', '350': 'And the last two? Somebody’s got to do those.' } },
        hints: ['The first time, she goes all the way up: eighty-six. Then she washes twelve, and goes down for more water.', 'The second time she only has to go up seventy-four. How many buckets does she need?', 'Eight. 86, and 74, and 62, and 50, and 38, and 26, and 14, and 2.'],
        done: 'You write it underneath, with the chalk. When you look around again there’s a tick beside it; and there’s nobody there.',
        why: 'She needs eight buckets: seven of them do twelve steps, and the last does two. Each time she climbs as far as the highest dry step, and that’s twelve fewer than the time before. 86 + 74 + 62 + 50 + 38 + 26 + 14 + 2.' }
    ];
  })();

  // ================================================================ EVERYDAY WORDS
  function thing(o) { var x = S.items[o] || S.features[o] || S.npcs[o]; return x ? (S.npcs[o] || x.proper ? x.name : 'the ' + x.name) : ''; }
  function fun(none, some) { return function (ctx) { var nm = thing(ctx.ev && ctx.ev.o); ctx.to(ctx.me, nm && some ? some.replace(/\{it\}/g, nm).replace(/\{It\}/g, nm.charAt(0).toUpperCase() + nm.slice(1)) : typeof none === 'string' ? none : none[ctx.me]); }; }
  var HERE = 'in:stage|in:apron';
  var SHOUT = [{ if: 'here:char', say: 'You shout. It goes all the way around the building. “*What?*” says somebody, a long way up.\nShe moves the bucket.' }, { say: 'You don’t need to shout. You say it; and it goes up into the roof, and around, and comes down on the other three like a hand on the shoulder. An empty house carries.' }];
  S.verbs = {
    play: [{ if: HERE, do: 'run:play' }, { say: 'It’s on its chair. You play it on the edge of your pocket, with four fingers. It sounds very well.' }],
    tune: [{ if: HERE, do: 'run:tuneup' }, { say: 'It’s on its chair.' }],
    sit: [{ if: HERE, do: 'run:sit' }, { say: 'You sit down for a moment. It’s comfortable. It isn’t *your* chair.' }],
    sing: [{ if: 'ch>=2', say: 'You sing it under your breath: A, D, A, C, A, D, E. You can’t think now how you ever heard it as anything else.' }, { say: 'You sing it under your breath, the first seven notes. You don’t know that you’re doing it. Nobody who’s learned it ever does.' }],
    whistle: [{ if: 'in:stage|in:prompt|in:dock|in:fly_floor|in:trap_room', say: '“NOT back here!” says somebody up in the dark. “You’ll have a sandbag on your head! That’s how we used to *talk*!”' }, { say: 'You whistle the first seven notes. Somewhere a long way off, somebody whistles the next three; and stops, as if they’d been caught at it.' }],
    hum: [{ say: 'You hum it. It gets as far as bar 116.' }],
    call: SHOUT, shout: SHOUT, yell: SHOUT, scream: SHOUT,
    order: [{ if: 'in:bar', say: 'You say what you’d like, to the mirror. There’s nobody behind the counter but you.' }, { say: 'There’s nobody here to take it. It’s Sunday.' }],
    boil: [{ if: 'in:stage_door', say: '@plum: It’s on, duck. It’s been on since 1890.' }, { say: 'There’s nothing here to do it on.' }],
    clap: [{ if: 'here:char', do: 'run:clap' }, { if: 'here:ada', say: 'You clap. She looks at your hands; and then she looks at your feet, and waits.' }, { say: 'You clap. It’s a mistake. It goes round the house by itself, one pair of hands, in the dark; and you think of Mr. Hallett.' }],
    jump: [{ if: 'in:stage !isB', say: 'You jump up and down, once. The boards say *oh*, underneath, as if it were a room. Well: it is a room.' }, { say: 'You jump. Somewhere a music stand falls over.' }],
    stamp: [{ if: 'here:char', say: 'You stamp.\nHer head comes up; and she looks straight at you, as if you’d called her by name. Then she sees your shoes, and goes back to it.' }, { say: 'You stamp. You feel it go out along the boards, and come back.' }],
    whisper: [{ say: 'You whisper it. It goes up to the gallery as clear as if you’d rung a bell. You ought to have thought of that.' }],
    smoke: [{ say: 'There are four notices in here about that; and they’ve all been put up by the one person who does it.' }],
    dance: fun({ A: 'You do two steps of a waltz. You’ve played it nine thousand times, behind a palm, and never once got to dance it.', B: 'You do the step that you teach them for three-four time. You count it out loud. It’s a habit.', C: 'You dance with a music stand. You’ve had partners with less rhythm.', D: 'You turn all the way around, once, slowly, as you would with the cello. It’s generally the cello who leads.' }, 'You aren’t going to dance with {it}. Not on a Sunday.'),
    laugh: fun('You laugh. Three other people stop talking, to hear what it was.', 'You laugh at {it}. It’s heard worse.'),
    cry: fun('You do, for a bit. It’s a good place for it: it’s what it was built for.', 'You do, for a bit.'),
    kick: fun('You kick at nothing, and get it.', 'You kick {it}. You need that foot for the pedals. No; that’s somebody else.'),
    hit: fun('You need your hands. All of you do.', 'You need your hands. And {it} hasn’t done anything.'),
    hug: fun('You put your arms around where a cello would be.', 'You put your arms around {it}. It’s a long evening.'),
    kiss: fun('It isn’t that sort of theater. Well; it *is*. But not on a Sunday.', 'You’ll get varnish on your lip.'),
    swim: fun('You’d have to go out in the street. It’s about up to the curb.', 'Not in {it}.'),
    pray: fun('You say one, for whoever it is that looks after bar 116.', 'You bow your head over {it} for a moment.'),
    think: fun({ A: 'You think. It’s what comes of being first: everybody supposes that you’ve done it already.', B: 'You think about it from underneath. You’re good at that.', C: 'You think. You’re in the middle of it, as usual; and nobody’s asked you.', D: 'You think. You’ve got eight bars.' }, 'You think about {it}. It might tell you more if you looked at it closely.'),
    smile: fun('You smile. There are nine hundred seats out there, and not one of them smiles back.', 'You smile at {it}.'), nod: fun('You nod. It’s how you’d bring the others in. They can’t see it.', 'You nod at {it}.'),
    wave: fun('You wave. There’s an iron wall, or else a floor, in the way.', 'You wave at {it}.'),
    knock: fun('You knock on the nearest wood. “Come in,” says somebody, three floors up.', 'You knock on {it}. Nobody’s in.'),
    sleep: fun('You’d only dream that you’d lost your part. Everybody does.', 'You aren’t going to lie down on {it}.'),
    eat: fun({ A: 'You had a sandwich at the tea shop. It was Friday’s.', B: 'You’ve got a toffee, in your pocket, that you took off a child. You give it some thought.', C: 'There was supposed to be supper. You’ve heard all the jokes about that, as well.', D: 'You left your sandwiches in the cello case. He’s looking after them. He’s looking *at* them.' }, 'You aren’t going to eat {it}.'),
    drink: fun('Something hot would be a good idea.', 'You’d better not drink {it}.'),
    climb: fun('There’s nothing here to climb.', 'You’d rather not climb {it}. You need your wrists.'),
    hold: fun('You’d like to have a bow in your hand. It’s something to do with it.', 'You hold on to {it}, for a bit.'), feel: fun('It’s warm in front, and cold in back. That’s theaters.', 'You put your hand on {it}. Plush, or dust. It’s one or the other, in here.'),
    light: fun('Leave the lights. There’s been enough of that, in this house.', 'You’d better not. It’s burned down once already, very nearly.'),
    ring: fun('There’s a bell for the interval. It isn’t the interval.', 'It wouldn’t ring.'),
    dig: fun('You haven’t a spade.', 'You haven’t a spade.'),
    wear: fun('You’re dressed for a concert. Nobody said not to be.', '{It} wouldn’t suit you.'),
    count: fun('One, two, three, four. One, two, three, four. It’s the only sum that you’ve ever been really good at.', 'You count {it}. There’s one. You count it again, to be sure of the tempo.')
  };

  S.ui = {
    loading: 'Lighting the candles…',
    finding: 'Listening…',
    stay: 'Stay in your chair',
    endButton: 'The last chord',
    told: 'It has been played. All of it.',
    endPortrait: 'ada',
    alone: 'There’s nobody else here yet.',
    soloChat: 'You say it out loud. It goes up into the roof, and all the way around; and it comes back.',
    sendHint: 'It goes by the cash railway, through the wall.',
    sendZone: 'Send it by the cash railway',
    partnerWords: ['player', 'other player'],
    inviteKicker: 'Half past seven',
    inviteBody: 'There are four chairs on the stage of a shut theater, and a wet Sunday outside. One of them could be yours.',
    offline: 'The wire’s gone slack. What you do is kept, and it’ll go across when it comes back.',
    partnerAway: 'has gone out for a breath of air',
    accuseBanner: 'Who knew about more than one?',
    accuseButton: 'Say who knew',
    accuseKicker: 'Twenty past ten',
    accuseNote: 'You don’t have to agree. It’ll come out the way that most of you think.',
    accuseThey: 'has said who knew.',
    accuseWritten: 'You say it, out loud. An empty house carries.',
    accuseSolo: 'You say it out loud.',
    chooseNote: 'It goes by what most of you want.',
    chooseTie: 'You don’t agree. Talk it over, and one of you choose again.'
  };
  S.sendText = 'You find the nearest end of the cash railway, and send {item} off along its wire, through the wall, like a very small train.';
  S.recvText = '{item} comes rattling along the wire in a brass cup, with a note: from {me}.';
  S.onJoin = { say: 'Sunday, the third of November, 1912. A theater, with its doors shut, and the rain coming down on Candlewick Street.\nThere are four chairs on the stage. One of them’s yours.' };

  // the clocks that are painted with hands, at ten past ten: where their dials are, so that they show the time it is
  S.dials = { at: {
    'scenes/office': { w: 960, h: 640, c: [95.6, 268.4], up: [0, -12.7], side: [10.8, 0], look: 'iron', fat: 1.3 },
    'scenes/office-late': { w: 960, h: 640, c: [95.6, 268.4], up: [0, -12.7], side: [10.8, 0], look: 'iron', fat: 1.3 },
    'scenes/box_office': { w: 960, h: 640, c: [736.3, 297.5], up: [1.9, -16.2], side: [15.7, 1.1], look: 'iron', fat: 1.2 },
    'things/w_box_office_time_clock': { w: 480, h: 480, c: [276.2, 106.8], up: [4.9, -64], side: [61.5, 5.8], look: 'iron', marks: 'roman', face: ['#ecd0a6', '#d8b48b'] }
  } };

  // ================================================================ REGISTER
  Object.keys(S.items).forEach(function (id) { if (!S.items[id].at) S.items[id].at = 'offstage'; });
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.quartet = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
