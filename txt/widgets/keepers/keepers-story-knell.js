/* Ring for No One Living — a three-player case for the Keepers engine (story id 'knell'). SPOILERS below.
 *
 * Three lonely places on the last night of the year, at the same hours of the clock: Hask in the fens (1893), Fennick
 * Rock (1936), Skarth in the North (1974). Each of the three holds a piece of one and the same bell, and at nine it
 * rings a passing bell in their hand, for somebody in their own year: a child of twelve, a woman of fifty-five, a woman
 * of ninety-three. Voices go straight across between the pieces. The bell itself is heard three hours before it is rung.
 *
 * The truth: it is one person, three times over. She was born in the old village of Skarth on New Year's Day, 1881, and
 * baptized the day after as Sunniva Aune. The night after that the sea took the village and all its eighty-one souls;
 * her cradle floated. A fishing smack landed her at Wendmouth, and from the workhouse there she got to Hask, where the
 * sin-eater called her Tansy. Tonight, in 1893, a carter's boy of fourteen, Kit Marrow, has left her out on the drowned
 * church with the tide coming in, and told the dealer who paid him, and the dealer gave him a shilling to hold his
 * tongue. He runs away believing that he killed her. In 1936 he is the boatswain Mr. Hale, and cuts the same bell loose
 * to be rid of it, not seeing that she is standing behind it. In 1974 he is Kristoffer, ninety-five, who has never told.
 *
 * A (the clerk, 1893) gets her off the tower: then there is a Miss Loam in the lighthouse kitchen who wasn't there a
 * minute ago. B (the keeper, 1936) talks the ax out of his hands: then there is a light in the fourth house on Skarth.
 * C (the operator, 1974) can't save her. She is ninety-three, and it is her own death. What C can do is what nobody ever
 * did: find out her name, and ring for her. And the bell at nine was themselves, at midnight, all three: the first two
 * to call the living, the last to mourn the dead, which is what it says on the bell.
 *
 * What one of them has to TELL the others never stands on a card of the case board (that is everybody's): it stands in
 * things that only the one seat can read. Things go only forward in time, in Tansy's keeping.
 * The steps are data (OBJ, below): each is a goal in the Notes tab and a hint with tiers.
 * UMD: window.__KeepersStories.knell in the page, module.exports in node. */
(function (root) {
  'use strict';

  var S = {
    id: 'knell', v: 1, players: 3,
    title: 'Ring for No One Living',
    kicker: 'Three lonely places, one night',
    blurb: 'Nine o’clock on New Year’s Eve. In three lonely places, three people who have never met hear a bell count out somebody’s years. Then they hear each other.',
    seats: {
      A: { name: 'Hask', role: 'The clerk', line: 'You write things down after they’ve happened.', short: 'Clerk', place: 'Hask', joins: '{me} has come up the stair at the Bittern.', nouns: 'clerk, hask, the clerk, writer',
        icon: '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/><path d="M14 7l3 3"/><path d="M12 20h8"/>' },
      B: { name: 'Fennick', role: 'The keeper', line: 'You keep a light for people you never meet.', short: 'Keeper', place: 'Fennick', joins: '{me} has lit the lamp on Fennick.', nouns: 'keeper, fennick, the keeper, light keeper',
        icon: '<path d="M9 9h6l1.5 12h-9z"/><path d="M9.5 9V6h5v3M8.5 9h7M12 3v1"/><path d="M6 6L3 5M18 6l3-1"/><path d="M8.3 14h7.4"/>' },
      C: { name: 'Skarth', role: 'The operator', line: 'You listen to voices that aren’t meant for you.', short: 'Operator', place: 'Skarth', joins: '{me} has put the headphones on, on Skarth.', nouns: 'operator, skarth, the operator, listener',
        icon: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>' }
    },
    start: { A: 'a_room', B: 'b_kitchen', C: 'c_cottage' },
    startItems: { A: ['chip', 'faculty', 'pocketbook', 'hagstone'], B: ['clapper', 'blacklog'], C: ['lump', 'skedpad'] },
    chat: { if: 'heard !me.still|ended', no: [{ if: 'me.still', say: 'There’s nothing in your hand to say it to.' }, { say: 'You say it out loud, and the room hears it, and nobody else does.' }], hear: '!me.still|ended' },
    noSend: [{ if: 'heard', say: 'You can’t put it into their hand. All that goes across is what you say. (Though there’s one person who could carry a thing a long way forward for you, if she’s given the time.)' }, { say: 'There’s nobody here to give it to. There’s only you, and the thing in your hand.' }],
    noShow: [{ if: 'heard', say: 'There’s no showing it to them. Tell them what you see.' }, { say: 'There’s nobody here to show it to.' }],
    watchText: 'You say nothing, and keep your eyes on {npc}’s hands. People remember to look after their faces.',
    waitText: 'You wait. It’s the one night of the year when everybody does.',
    help: 'Tap a thing, a person or a way out — or type what you want to do, in plain words. Useful ones: *look* (*l*), *examine* (*x*) something, *take*, *open*, *read*, *use*, *search*, *inventory* (*i*), directions (*north* or *n*, *south*, *up*, *down*), *go to* a place you know, *talk to* someone, *ask* someone *about* something, *show* a thing *to* someone, *listen*, *wait* and *hint*. The other two can’t see what you see. Tell them, in the Chat tab: that’s half of it.'
  };

  S.areas = { hask: 'Hask', church: 'The Drowned Church', fennick: 'Fennick Rock', skarth: 'Skarth', deep: 'The Drowned Village' };

  S.clock = { step: 2 };
  var EVE = { A: '1893-12-31', B: '1936-12-31', C: '1974-12-31' }, PLACES = { A: 'Hask', B: 'Fennick Rock', C: 'Skarth' };
  S.chapters = [
    { title: 'Who’s There', sub: PLACES, music: 'cold', time: 'night', date: EVE, clock: '21:00', until: '21:28', step: 2,
      intro: {
        A: 'New Year’s Eve, at nine. You’re back in Hask, which you hadn’t expected, with a paper in your coat that you don’t like.\nA week ago the Court sent you here about a dead man. That’s done. This is only business: the parish is selling the smallest of its drowned bells, and somebody has to write down that it was sold properly. You write things down after they’ve happened. It’s a living.\nEverybody has gone up to the new chapel with lanterns, to see the year out. You can hear them through the window, a long way off, finding the note. You’ve come up to your old room under the eaves for your pocket-book, and the chip of the bell has come out of the pocket with it: a curl of bronze the size of a crown piece. The founder cut it from the lip to try the metal by.\nIn the bar below you the clock gathers itself and strikes nine. And the thing in your hand rings.\nNot the clock. This. Low, and quite soft, and as clear as if somebody had done it next to your ear. Once.\nThen a high one. Once.\nThen low again. Twice.\nThere’s something behind it, as there’s something behind a door: water. And somebody small, counting out loud.\nThen it’s a bit of metal. You find that you’re standing up.',
        B: 'New Year’s Eve, at nine, on Fennick Rock. Mr. Tregar has the first watch, so you have the kitchen, and the range, and the bell’s tongue.\nThe November gales dug the bell itself out of the gully, where it had been since before Mr. Tregar’s time and he had never been told about it. It hangs out there tonight from the old stores crab, waiting for the tender to take it off in the morning; and it doesn’t ring, because on Tuesday you took the clapper out of it yourself so that it wouldn’t. That’s on the table in last week’s newspaper: a foot and a half of iron, with a ball on the end of it like a fist. You’ve just unwrapped it to give it some oil.\nThe clock on the dresser says nine. And the clapper rings.\nIt can’t. It’s only the half that hits. But you have it in both hands, and it rings, all the way up to your elbows. Low. Twice.\nThen high. One, two, three, four, five.\nThen low again, and that’s five too.\nThere’s something behind it, as there’s a room behind a voice on the wireless. Wind. A woman, saying something. And a man, who’s either laughing or crying.\nThen it’s a piece of iron. Overhead, Mr. Tregar’s stool hasn’t moved. He’d have heard a bell. He’d have said.',
        C: 'New Year’s Eve, at nine, on Skarth. The sea is going out, and going on going out. Halvard says it’ll be the lowest tide of the year, about eleven, and that there’s nothing whatever to be done with it.\nYou’ve seen to the stove. You’ve looked at the chessboard, where Father Eskil has been about to beat you since Sunday. You’re paid to listen to voices that aren’t meant for you, and tonight there’s nobody on; so you’ve put your feet on the fender, and picked up the lump.\nTova gave it to you for Christmas, in newspaper, with a bow. It’s bronze, gone green, the size of the heel of a loaf and curved like one. She found it in the Drowned Harbor. It hums, she says, when the tide goes out.\nAt nine by your watch it doesn’t hum. It rings.\nLow. One, two.\nThen high. You count them, because counting’s what you do. Nine.\nThen low. One, two, three.\nThere’s nothing behind it but the sea. And then somebody, quite near, as if he’d leaned down to you: “Go on. I’m here.”\nThen it’s a lump of bronze, and your own four walls, and nobody.'
      } },
    { title: 'One. One. Two.', sub: PLACES, music: 'tension', time: 'night', date: EVE, clock: '21:30', until: '22:28', step: 2,
      intro: {
        A: 'You know somebody who’s twelve. Or near enough, she says; nobody ever wrote it down.\nShe gave you a stone with a hole in it, a week ago, for coming back at all. She sleeps on the settle by the fire these days, and keeps the book at Tobit Loam’s weir. When you got here this afternoon she asked how long you were stopping, and did a sum on her fingers, and looked pleased with it.\nYou didn’t see her at supper.',
        B: 'There’s no woman on this rock. There never has been, overnight, but one that came for the birds. There’s Mr. Tregar, upstairs; there’s Mr. Hale, off the tender, who came to see to the lifting; and there’s Mr. Strake, who writes about bells.\nBut whoever’s at Hask says the bell at Hask. And on the bench in the engine room there’s a black tin box, with BELL, EX ST. HASK on the lid of it in the Board’s white paint. It came up from under the stairs with the crab’s old handbook. Mr. Strake has been trying to get into it since tea.',
        C: 'Nobody on Skarth is ninety-three. You know how old everybody is; Tova’s told you.\nThere’s one old man who’s ninety-five. He mends Halvard’s nets, and he’s never said a word to you, or to anyone else that you know of, and tonight he’ll be up at the chapel with his candle. He always is, on this one night. People leave him to it.'
      } },
    { title: 'Two. Five. Five.', sub: PLACES, music: 'mystery', time: 'night', date: EVE, clock: '22:30', until: '23:07', step: 2,
      intro: {
        A: 'You carry her over the drowned road with the tide talking on both sides of you, and up the bank, and through the reeds, and in at the back door of the Bittern; and you don’t put her down until there’s a bed to put her down in.\nShe’s said four things since the tower. Three of them were numbers. The fourth was whether you’d be wanting your bootlace back. You said that she could keep the cord.\nAnd the chip, in your hand, has gone quiet in a way that it wasn’t before. It sounds like two people holding their breath.',
        B: 'You’ve been listening so hard to the iron in your hand that you’ve let the kettle boil over. You turn around to see to it.\nThere’s a woman at the kitchen table.\nShe’s about fifty-five, and very neat, with a gray coat buttoned to the neck and a column of figures in front of her, and she’s got the good cup. And here’s the thing. She’s always been there. You carried her bag up from the landing on Tuesday. You remember it: it had account books in it, and it weighed as much as an anchor. You also remember, just as well, that there was nobody.\nYou can feel the two of them lying side by side in your head, like two pages of the log stuck together.\nShe looks up.\n@loam: Ah. There it is. I was told that I’d see that face. It’s all right. I’m told that it wears off.',
        C: 'There are two candles in the chapel window.\nYou can see them from where you are, if you know where to look; and you’ve just been looking, and there was one. You ask the first person you meet, and they tell you that there are always two. Every New Year’s Eve. Everybody knows that.\nAnd something else has moved. You couldn’t say how you know it. It’s the feeling you get when a station drifts: the same voice, a hair to the left of where you had it. It’s coming from the lighthouse; from that box of the Board’s old papers, that Dagny keeps her string in.'
      } },
    { title: 'Two. Nine. Three.', sub: PLACES, music: 'intrigue', time: 'night', date: EVE, clock: '23:15', until: '23:44', step: 2,
      intro: {
        A: 'You’re on the stair of the Bittern with your hand on the rail, and you’ve just heard, in a curl of bronze the size of a crown, a woman of fifty-five not die.\nYou sit down on the top step for a minute. Through the door behind you there’s a girl of twelve who’s supposed to be asleep. She’ll want to know how it came out. She’ll want it in two columns.',
        B: 'The three of you go in and shut the door, and Mr. Tregar comes down to see what all the noise was, and looks at Mr. Hale’s face, and looks at Miss Loam’s, and puts the kettle on, and goes back up. Twenty-five years on the light. He knows when he’s not wanted.\nMr. Hale sits down on the floor by the range, a man of fifty-seven, like a boy that’s been fished out of something. She’s got one hand on his shoulder, and is going on with her column of figures with the other.\nThe bell’s still out there, on one shackle, jammed up against the rock.',
        C: 'There’s a light in the fourth house.\nYou know that house. It’s been boarded up since you came. You know it with the boards on: you’ve sheltered against them. And you know it with a light in it, and a blue jug in the window, and somebody in there who’s sent you soup.\nBoth. The boards are fading. The soup was barley.\nThere aren’t any candles in the chapel.'
      } },
    { title: 'Midnight', sub: PLACES, music: 'finale', time: 'night', date: EVE, clock: '23:50', until: '23:59', step: 1,
      intro: {
        A: 'Ten minutes. Tobit has the pole, and Dorcas has the lamp, and there’s a hot stone wrapped in flannel in every pocket that the child has got. Nobody in Hask has ever been over the drowned road after dark for pleasure, and it has been done twice tonight.\n@tansy: You said you heard somebody counting. Well, that was me, then. So you’d better bring me.\nYou couldn’t find the hole in that, and you’ve looked.',
        B: 'Ten minutes. The wind has gone round, and it’s stopped raining. The bell hangs clear of the rock on a shackle that would hold up a horse, with its tongue in, and it’s moving a very little, the way a thing does that’s thinking of saying something.\nMiss Loam has come out without her hat. Mr. Hale’s holding the lamp for her; and the light from overhead goes round, and goes round, for people whom you’re never going to meet.',
        C: 'Ten minutes. You’ve come up from the harbor to fetch a hat and a light, and looked in, and now you don’t want to go.\nShe’s not in any pain. She’s very small. She has her eyes shut, and she’s smiling at something.\n@oldtansy: Sunniva. Well. It’s a lot of name, for something that came in a box.\n@oldtansy: There’s the ledger. You’ll have been wondering. It’s all in there: what became of your two friends. All of it, to the end. I kept it up. You’d better ask them if they want to know; and you’d better do it now. You won’t be able to, after.'
      } },
    { title: 'Morning', sub: PLACES, music: 'epilogue', time: 'dawn', date: { A: '1894-01-01', B: '1937-01-01', C: '1975-01-01' }, clock: '08:10' }
  ];

  S.calendar = [
    { date: '1868-03-14', label: 'The flood at Hask. The small bell falls from the tower', if: 'isA' },
    { date: '1881-01-03', label: 'The surge at Skarth: the old village goes, and eighty-one people', if: 'isC|clue:stone81' },
    { date: '1893-12-31', label: 'Hask. A bell at nine: one, one, two', if: 'isA|solved:counts' },
    { date: '1936-12-31', label: 'Fennick Rock. A bell at nine: two, five, five', if: 'isB|solved:counts' },
    { date: '1974-12-31', label: 'Skarth. A bell at nine: two, nine, three', if: 'isC|solved:counts' }
  ];

  // ================================================================ ROOMS
  // Three maps of eight rooms. Nobody can walk into anybody else's.
  var NO_A = [{ say: 'There’s only fen that way, and the fen’s only waiting for you to forget which bit is the path.' }];
  var NO_B = [{ say: 'That way there’s rock, and then there’s air, and then there’s the sea.' }];
  var NO_C = [{ say: 'That way there’s only Skarth: heather, and stones, and the dark, and a long way to fall off it.' }];
  var FIRST = { A: 'You could go down and ask for a beer, and stand there with a face like a plate while somebody asked you what’s the matter. Your pocket has just rung. See to that first.', B: 'You get as far as the door, and come back. A bar of iron has just rung in your two hands. You can’t go out and look at the weather as if it hadn’t.', C: 'You have your hand on the latch, and then you think about what you’d say. Good evening. My lump’s gone off. See to it first.' };
  S.rooms = {
    // ---------------------------------------------------------------- HASK, 1893
    a_room: {
      name: 'The Room over the Bar', short: 'Your room', of: 'A', area: 'hask', pos: [1.4, 0.6], amb: 'room', surface: 'wood',
      nouns: 'room, my room, your room, bedroom, room over the bar, upstairs, eaves',
      desc: [
        { if: 'ch>=4', say: 'The bed’s empty, with a dent in it that’s too small for you. The candle’s out. Everybody who matters is down by the water. The stair goes down.' },
        { if: 'ch>=3', say: 'Your room under the eaves, warm for the first time since it was built. There are two stone bottles in the bed, and four blankets, and Tansy in the middle of it all like the meat in a pie, sitting up now, and adding. Her things are steaming on the back of the rush chair. Her box is at the bed’s foot. The stair goes down to the bar.' },
        { if: 'ch>=2', say: 'Your room under the eaves. Tansy is in your bed under everything that Dorcas owns, and all you can see of her is two eyes and the top of her hair. Her jacket hangs over the rush chair, dripping. Somebody’s brought her box up, and put it at the bed’s foot; she asked for it before she asked for anything to eat. The stair goes down to the bar.' },
        { say: 'Your old room under the eaves of the Bittern: a bed, a washstand with a cracked jug, a rush chair, and one candle doing its best for all of it. There’s a fresh line of salt along the window sill. It’s only habit now, Dorcas says. The window looks east over the fen, and there’s nothing in it. The stair goes down to the bar.' }
      ],
      exits: { d: { to: 'a_inn', if: 'heard', fail: [{ say: FIRST.A }] } },
      noexit: [{ say: 'The bed, the wall, the window. The only way out of here is the stair: *down*.' }],
      listen: [
        { if: 'ch>=2 ch<4', say: 'Breathing. You go on listening to it for longer than you need to.' },
        { if: 'heard', say: 'They’ve got to the second hymn, up at the chapel. In your hand, two other rooms: a fire in one, and wind in both.' },
        { say: 'Singing, from the new chapel, too far off to have any words in it. Below you, the clock.' }
      ],
      smell: [{ if: 'ch>=2', say: 'Wet wool, hot stone, and eel broth.' }, { say: 'Tallow, damp, and lavender in the pillow.' }]
    },
    a_inn: {
      name: 'The Bittern', short: 'Bittern', of: 'A', area: 'hask', pos: [1.4, 2], amb: 'room', surface: 'wood',
      nouns: 'bittern, the bittern, inn, bar, taproom, pub, tavern',
      desc: [
        { if: 'ch>=4', say: 'The bar of the Bittern, with the fire banked and nobody left to sit at it but Mr. Garrow, who’s doing so on the other side of the coal-hole door. Upstairs is your room; west, the causeway; south, the fen. They’ve gone on ahead of you.' },
        { if: 'garrow_shut', say: 'The bar of the Bittern: the fire, the settle, the long clock, and the coal-hole door, with a bar across it, and a voice behind the bar offering you money. Your room is up the stair. The causeway’s west, and the fen is south. The door to the north goes across to the new chapel.' },
        { if: 'ch>=2', say: 'The bar of the Bittern. Dorcas has built the fire up till it roars, and is standing in front of it with her sleeves rolled, heating bricks. Mr. Garrow has moved his chair back. Your room is up the stair; the causeway’s west, and the fen is south. The door to the north goes across to the new chapel. They’ve gone back in, and begun again at the first verse, and a good deal louder.' },
        { if: 'told_parish', say: 'The bar of the Bittern, with both its doors standing open and the cold walking through. There’s no singing. You hadn’t known how much of the place it was. Mr. Garrow has the chair by the fire still, and is looking at his hat. Your room is up the stair; the causeway’s west; and the back door goes south, out to the fen. The chapel, to the north, is all lit up with nobody in it.' },
        { if: 'ch>=1', say: 'The bar of the Bittern, with the whole of Hask gone out of it: the peat fire, the settles, the long clock by the stair, and a row of stone crocks with their lids on. Mr. Garrow has the chair by the fire, and has put his feet up on the other one. By the scrubbed table there’s a stool with a book lying on it, where there’s usually a girl. Your room is up the stair; the causeway’s west; and the back door goes south, out to the fen. The door to the north goes across to the new chapel.' },
        { say: 'The bar of the Bittern, with the whole of Hask gone out of it: a peat fire at one end, settles, a scrubbed table, the long clock by the stair, and a row of stone crocks with their lids on. Behind the bar, Dorcas is filling a jar with salt. A stout man has the chair by the fire. Your room is up the stair; the causeway’s west; and the back door goes south, out to the fen. The door to the north goes across to the new chapel.' }
      ],
      exits: {
        u: 'a_room', w: 'a_causeway',
        s: { to: 'a_weir', if: 'has:lantern', fail: [{ if: 'ch=0', say: 'The back door, and then the dark. There’s nothing out there that wants you yet. You have two voices in your hand, and haven’t so much as asked them what year it is.' }, { say: 'You open the back door, and the dark comes in and has a look at you. You can’t see the path. You can’t see your feet. (Dorcas keeps lanterns.)' }] }
      },
      noexit: [{ if: 'ch<3', do: 'run:chapel_door' }, { say: 'There’s only the chapel, over the way, and you have what you wanted out of it.' }],
      first: [{ say: '@dorcas: There you are. I thought you’d gone to bed on us. Shut that door, the fen’s coming in with you.' }],
      listen: [{ if: 'garrow_shut ch<4', say: '@garrow: Ten shillings! …A pound!' }, { if: 'told_parish !saved_a', say: 'The fire. The long clock. And nothing else at all, for the first time tonight; until, a long way off, over the ice: a small bell.' }, { say: 'The fire, ticking. The long clock, which never sounds as if it approves. And through the north wall, two hundred people being sure of something in four parts.' }],
      smell: 'Peat smoke, beer, wet dog, and salt.'
    },
    a_causeway: {
      name: 'The Causeway', short: 'Causeway', of: 'A', area: 'hask', pos: [0, 2], amb: 'wind', surface: 'gravel',
      nouns: 'causeway, road, raised road, track',
      desc: [
        { if: 'ch>=1 !kit_told', say: 'The causeway in the dark: two frozen ruts, a milestone, and the posts going off into nothing at all. A dealer’s cart is drawn up beyond the edge of your light; you can hear the horse shift its feet. There’s a boy sitting on the milestone. He’s got his arms around himself. The Bittern is back to the east.' },
        { if: 'kit_told', say: 'The causeway in the dark: two frozen ruts, a milestone, and the posts going off into nothing. There are boot prints in the frost, a long way apart, heading for Wendmouth. They don’t go around the puddles. The Bittern is back to the east.' },
        { say: 'The causeway in the dark: two frozen ruts, a milestone, and the posts going off into nothing at all. A dealer’s cart is drawn up beyond the edge of the light from the inn, with a horse in it that wants to go home. Wendmouth is eleven miles that way. The Bittern is back to the east.' }
      ],
      exits: { e: 'a_inn' },
      noexit: [{ say: 'Eleven miles of that, and Wendmouth at the end of it. Everything that matters tonight is behind you, to the *east*.' }],
      listen: 'The reeds on both sides, hissing, all together and never in time. A horse. And underneath it, if you hold your breath: ice, complaining.',
      smell: 'Frost, horse, and black mud.'
    },
    a_weir: {
      name: 'The Eel-Weir', short: 'Weir', of: 'A', area: 'hask', pos: [1.4, 3.4], amb: 'river', surface: 'wood',
      nouns: 'weir, eel-weir, eel weir, sluice, sluices, river, paddles',
      desc: [
        { if: 'solved:weir', say: 'The eel-weir by moonlight, roaring. Five paddles stand as somebody is going to find out, the day after tomorrow, that they ought to have stood; and the mere’s going out under its own ice through four of them as though it had remembered an appointment. The path goes back north to the Bittern, and east along the bank to the reeds.' },
        { say: 'The eel-weir in the dark. Five paddle-gates in a row across the river, each with its iron wheel; a plank walk along the top of them, with a rail that’s mostly ice; and a tarred shed with a candle left burning in the door. The water goes over in one long roll, like something turning in its sleep. There’s a painted board at this end. The path goes back north to the Bittern, and east along the bank to the reeds.' }
      ],
      exits: { n: 'a_inn', e: 'a_reeds' }, noexit: NO_A,
      first: [{ if: 'told_parish', say: 'Tobit Loam’s weir. He’s out on the far side with forty men and every ax in the parish; but he’s left a candle in the shed, and the shed door open, as you might for a cat.' }, { say: 'Tobit Loam’s weir. He’s up at the chapel with the rest of them; but he’s left a candle in the shed, and the shed door open, as you might for a cat.' }],
      listen: [{ if: 'solved:weir', say: 'A roar, with a great many small cracks in it: that’s the ice on the mere, sitting down.' }, { say: 'Water over wood: a long low sound that’s almost a word, and that would drive you mad if you waited for it.' }],
      smell: 'Eels, tar, river, and cold iron.'
    },
    a_reeds: {
      name: 'The Reed Beds', short: 'Reeds', of: 'A', area: 'hask', pos: [2.9, 3.4], amb: 'fog', surface: 'grass',
      nouns: 'reeds, reed beds, reedbeds, bank, channel, landing',
      desc: [
        { if: 'ch>=4', say: 'The reeds, and the bank, and Tobit’s punt at the post with a sheet of lead nailed over the hole in it. He did that in eleven minutes, by feel, and never said a word. West is the weir. East, the mere is coming back.' },
        { if: 'solved:weir', say: 'Reeds higher than your head, gray in your light, and a gap in them where the channel was. There’s no channel now. There’s a slope of black mud with broken plates of ice laid all down it, like a dropped dinner service; and beyond that, where there was water, a road. A punt lies over on its side by the post. West is the weir; east, the road goes down.' },
        { say: 'Reeds higher than your head, gray in your light, and a gap in them where the channel goes out to the mere. There’s a skin of ice on it from edge to edge. A punt sits at its post, a good deal lower than a punt should. And far out, over the ice, there’s a black thing standing up that’s the tower. West is the weir.' }
      ],
      exits: { w: 'a_weir', e: { to: 'a_mere', if: 'solved:weir', fail: [{ do: 'pset:cat_ice', say: 'You put one foot on it. It holds; and it holds; and then it talks, a long crack that runs away from your boot and out of the light, still going. You take the foot back.\nCat ice. Too thick to put a punt through, and too thin to put a boot on. There isn’t any way over that.\nThere’s a way *under* it, if the water weren’t there. At low tide the old road lies dry from here to the church: you’ve seen it. Somebody would have to let the water out from underneath. That’s the weir, and it’s behind you.' }] } },
      noexit: NO_A,
      first: [{ if: 'told_parish', say: 'Axes, a long way off to the left, forty of them, all out of time. And when they stop to get their breath you can hear it, quite plainly, out over the ice. One stroke. You wait. One more.' }, { if: '!solved:weir', say: 'Something on the wind. You stop breathing to listen. It might have been a bell; a little one, a long way off, with no rhythm to it at all. Then they start the next verse, up at the chapel, two hundred of them, and if it was there it isn’t now.' }],
      listen: [{ if: '!saved_a told_parish', say: 'Axes, far off, cutting a way through for a punt. They’ll be there by morning. And a small bell. It’s very tired.' }, { if: '!saved_a', say: 'Reeds, all saying the same thing. Under them, now and again, when the singing stops for breath… yes. A small bell. It’s very tired.' }, { say: 'Reeds, all saying the same thing.' }],
      smell: 'Rot, frost, and cold green water.'
    },
    a_mere: {
      name: 'The Drowned Road', short: 'Drowned road', of: 'A', area: 'church', pos: [4.4, 3.4], amb: 'fog', surface: 'grass',
      nouns: 'mere, drowned road, road, mud, old parish, hask mere, churchyard',
      desc: [
        { if: 'ch>=4', say: 'The drowned road under half a moon, with a foot of black water over it already and more behind. Tobit stands at the back of the punt and leans on his pole as if it were a gate. He doesn’t look down. He’s got his cap off. North, the tower; west, the reeds.' },
        { if: 'solved:walk', say: 'What was the parish of Hask, lying out in the moonlight in its bones: the ridge of a roof, a garden wall with its gate shut, gravestones up to the knees in mud. You know the way over it now. There’s exactly one. North is the door at the foot of the tower; west, the reeds.' },
        { say: 'You stand at the edge of what was the parish of Hask. The mere has gone down through the floor and left its ice lying about; and here’s the ridge of a roof, and a garden wall with the gate shut, and gravestones up to the knees in mud. The tower’s over there, quite near, with its feet dry. It’s no distance. But the mud’s the same color everywhere, and there are places in it where the ice is moving up and down. The reeds are back west.' }
      ],
      exits: {
        w: 'a_reeds',
        n: { to: 'a_nave', if: 'solved:walk', fail: [{ do: 'puzzle:walk', say: 'You take three steps, and the third one goes on down. You get it back, and the boot with it, only just.\nIt’ll have to be one step at a time, and you’ll have to know where. Somebody must have drawn a map of this, sometime.' }] }
      },
      noexit: [{ say: 'Off the road it’s only mud, and nobody’s ever found the bottom.' }],
      first: [{ say: 'The ice doesn’t crack, going down. It sighs.' }],
      listen: [{ if: '!saved_a', say: 'One stroke of a small bell. You count. You’ve got to forty before there’s another.' }, { say: 'Mud, settling. Water, finding its way.' }],
      smell: 'Twenty-five years of lake bottom.'
    },
    a_nave: {
      name: 'The Drowned Nave', short: 'Nave', of: 'A', area: 'church', pos: [4.4, 2], amb: 'river', surface: 'stone',
      nouns: 'nave, drowned nave, church, old church, aisle, st hasks',
      desc: [
        { if: 'ch>=4', say: 'The nave of the drowned church, with four people and a bell in it, and the water coming in at the door to be the fifth. The treble stands clear. They’ve set the lamp on the eagle’s back. The way to the boat is south; the belfry’s up the stair.' },
        { if: 'solved:pews', say: 'The nave of the drowned church. You’ve got the pews back from it, and the treble stands in the middle of the floor with nothing touching it but mud, mouth up, full to the lip and perfectly still. The stair goes up to the belfry. The way out is south.' },
        { say: 'The nave of the drowned church, with half of its slates gone and the moon coming in to see. Silt to the ankles, and black water standing in it. The flood stacked the pews in a heap, and left them so; and jammed in under them, mouth up like a font, is the bell. A brass eagle has gone over on its back. There’s a hymn board on the pillar with its figures still in it. The stair goes up to the belfry, and the way out is south.' }
      ],
      exits: { s: 'a_mere', u: 'a_tower' }, noexit: [{ say: 'Walls, and behind the walls, the mere.' }],
      first: [{ do: 'run:knock5' }],
      listen: [{ if: '!saved_a', say: 'Dripping. And above you, through the floor of the belfry, something that isn’t dripping: a dry, small, steady noise. It’s somebody’s teeth.' }, { say: 'Dripping, from everywhere, in no order. When a drop lands in the bell it says something very small and high.' }],
      smell: 'Silt, wet stone, and candle grease from before you were anybody.'
    },
    a_tower: {
      name: 'The Belfry', short: 'Belfry', of: 'A', area: 'church', pos: [4.4, 0.6], amb: 'tower', surface: 'wood',
      nouns: 'belfry, tower, bell tower, ringing floor, ringing chamber',
      desc: [
        { if: 'saved_a', say: 'The belfry, with nobody in it but jackdaws. The small bell’s rope hangs down the wall, and there’s a loop in the end of it the size of a girl’s wrist. The stair goes down to the nave.' },
        { say: 'The belfry of St. Hask’s: a plank floor, feathers, the wind sawing through the louvers, and the two bells that are left, up in the dark. They haven’t been touched since Christmas, except that the rope of the little one has been let down and made into a loop, and the loop goes around a wrist. She’s sitting against the wall with her knees up. She’s wet to the neck. There’s frost on her sleeve. The stair goes back down.' }
      ],
      exits: { d: 'a_nave' }, noexit: [{ say: 'Louvers, and then a long way down.' }],
      first: [{ if: '!saved_a', say: 'You come up through the floor with your lantern first. She’s looking straight at it. It takes her a moment to get from the light to the face.\n@tansy: I counted. I’ve done four hundred and eleven. I had to stop, to remember what came next.\n@tansy: You’re late. I said to myself you’d be about three hundred.' }],
      listen: [{ if: '!saved_a', say: 'Her teeth. The rope, creaking, when she leans on it. She’s still trying to ring it, a little, without noticing.' }, { say: 'Wind through the louvers, and jackdaws talking in their sleep.' }],
      smell: 'Feathers, rope, and bird lime.'
    },
    // ---------------------------------------------------------------- FENNICK ROCK, 1936
    b_kitchen: {
      name: 'The Kitchen', short: 'Kitchen', of: 'B', area: 'fennick', pos: [1.4, 2], amb: 'room', surface: 'stone',
      nouns: 'kitchen, the kitchen, range, scullery',
      desc: [
        { if: 'ch>=4', say: 'The kitchen of Fennick Light, with three cups on the table, one of them the good one, and nobody in it. The yard door’s open. They’re all out there in the dark, being quiet.' },
        { if: 'ch>=3', say: 'The kitchen of Fennick Light. Mr. Hale’s on the floor with his back against the warm side of the range, holding a cup that he’s forgotten. Miss Loam is at the table, with her case open beside her now. The engine room’s west, and the yard is east.' },
        { if: 'ch=2 solved:one_man solved:inquest C.what_stops med_given chg_shackle chg_stay', say: 'The kitchen of Fennick Light. Her chair’s been pushed back. Her cup’s still steaming, and there’s half a sheet of paper leaning on it: “I am sorry. One doesn’t leave a column open.” The yard door’s standing wide, and there’s rain on the floor as far as the table. The yard is east. So is she.' },
        { if: 'ch=2 solved:one_man solved:inquest C.what_stops med_given chg_shackle', say: 'The kitchen of Fennick Light. Her chair’s been pushed back. Her cup’s still steaming, and the last figure in her column has no tail to it. The yard door’s standing wide, and there’s rain on the floor as far as the table. The yard is east. So is she.' },
        { if: 'ch>=2', say: 'The kitchen of Fennick Light: the range, the oilskins steaming on the airer, the dresser with its white cups. And Miss Loam, at the table, with a column of figures, a case at her feet, and a black cord around her neck. The engine room’s west, and the yard is east. The third door’s the wireless room, and Saltby went off the air at eight.' },
        { say: 'The kitchen of Fennick Light: the black range, that hasn’t been out since 1911; the oilskins steaming on the airer over it; a dresser of white cups with the Board’s blue line; and the rain having a go at the window. Last week’s newspaper is spread on the table. The engine room’s west, and the yard is east. The third door’s the wireless room, and Saltby went off the air at eight.' }
      ],
      exits: { w: { to: 'b_engine', if: 'heard', fail: [{ say: FIRST.B }] }, e: { to: 'b_yard', if: 'heard', fail: [{ say: FIRST.B }] } },
      noexit: [{ say: 'That’s the wireless room, and there’s only a hum in it at this hour. Nobody you could raise would believe you.' }],
      listen: [{ if: 'ch=2', say: 'Her pen. It goes down a column without stopping, and then there’s one small tap at the bottom.' }, { say: 'The kettle, getting on for boiling. Rain on glass. Overhead, the light going round: you feel it more than hear it.' }],
      smell: 'Coal, wet oilskin, oil, and yesterday’s bread.'
    },
    b_engine: {
      name: 'The Engine Room', short: 'Engine room', of: 'B', area: 'fennick', pos: [0, 2], amb: 'room', surface: 'stone',
      nouns: 'engine room, engines, engine house',
      desc: [
        { if: 'ch>=2', say: 'The engine room, with the two green engines ticking as they cool. Mr. Strake’s rubbings are all over the bench, and the black tin box is open in the middle of them. Mr. Strake himself is somewhere in behind it. The kitchen’s east.' },
        { say: 'The engine room: two green engines, shoulder to shoulder, resting; two air tanks, as high as the roof; a bench, a vise, and a window full of weather. It’s the warmest place on the rock, and Mr. Strake has found that out. He’s at the bench with a lamp, and a magnifying glass, and a black tin box. The kitchen’s east.' }
      ],
      exits: { e: 'b_kitchen' }, noexit: NO_B,
      listen: 'Iron, cooling. Every so often one of the tanks lets go of a sigh. Mr. Strake breathes through his nose.',
      smell: 'Hot oil, and peppermint drops.'
    },
    b_yard: {
      name: 'The Yard', short: 'Yard', of: 'B', area: 'fennick', pos: [2.9, 2], amb: 'wind', surface: 'stone',
      nouns: 'yard, courtyard, the yard',
      desc: [
        { if: 'ch>=3', say: 'The yard, shining with wet. The rain has stopped. The light goes around over your head, one long white arm, every fifteen seconds, and you can see it touch things a long way out. The kitchen’s west; the tower door is north; the path to the gully goes east, and the steps to the landing go south.' },
        { say: 'The yard, in the rain: flagstones, a tank, a coal house, and the white tower going up into the dark with its one arm swinging around the top. Every fifteen seconds it’s day, for as long as it takes to see where you’re putting your feet. The kitchen’s west; the tower door is north; the path to the gully goes east, and the steps to the landing go south.' }
      ],
      exits: { w: 'b_kitchen', n: 'b_stair', e: 'b_gully', s: 'b_landing' }, noexit: NO_B,
      listen: 'Rain, in the gutters. The sea, on all sides, going about its business.',
      smell: 'Salt, coal, and rain.'
    },
    b_stair: {
      name: 'The Stair Foot', short: 'Stair foot', of: 'B', area: 'fennick', pos: [2.9, 0.6], amb: 'tower', surface: 'stone',
      nouns: 'stair, stair foot, tower, foot of the stair, stairs',
      desc: 'The bottom of the tower: wet granite, two oil tanks with brass taps, a red bucket of sand, and the iron stair winding up into the noise of the clockwork. Along the passage there’s a row of hooks, with oilskins on most of them, and hand lamps on the rest. The watch room is up. The yard is south.',
      exits: { s: 'b_yard', u: 'b_watch' }, noexit: NO_B,
      listen: 'A hundred and twelve iron steps, humming with the turning of the lens.',
      smell: 'Lamp oil and cold stone.'
    },
    b_watch: {
      name: 'The Watch Room', short: 'Watch room', of: 'B', area: 'fennick', pos: [1.4, 0.6], amb: 'tower', surface: 'wood',
      nouns: 'watch room, watchroom, top of the tower, clockwork',
      desc: [
        { if: 'ch>=4', say: 'The watch room. Mr. Tregar has opened one of the windows, on the gully side. He’s standing at it with his cap in his hand. He hasn’t been told anything, and he hasn’t asked. The stair goes down.' },
        { say: 'The watch room, just under the light: windows all the way around, with the rain running up them; the clockwork on its iron legs, tall as a man, letting its weight down an inch at a time; a desk, a green lamp, and the log. Mr. Tregar sits by it on the stool, short and square, with a beard like a clipped hedge. He’s not looking at the sea. He’s listening to the wheels. The stair goes down.' }
      ],
      exits: { d: 'b_stair' }, noexit: [{ say: 'Glass, and then the gallery, and then weather.' }],
      listen: 'Tick, and tick, and tick; and above it, four tons of glass, going around on its bath of mercury as if it weighed nothing.',
      smell: 'Brass polish, pipe smoke, and hot glass.'
    },
    b_landing: {
      name: 'The Landing', short: 'Landing', of: 'B', area: 'fennick', pos: [2.9, 3.4], amb: 'wind', surface: 'stone',
      nouns: 'landing, quay, steps, jetty, harbor',
      desc: [
        { if: 'ch>=3', say: 'The landing. The sea’s gone down a little, as if somebody had spoken to it. The Board’s tender lies off on two lines with one light showing. The boathouse is west, and the steps go up north to the yard.' },
        { say: 'The landing: a shelf of cut rock with a hand crane on it, a flight of green steps going down into white water, and the Board’s tender lying off on two lines, with one light showing, waiting for morning. The boathouse is west. The steps go up north to the yard.' }
      ],
      exits: { n: 'b_yard', w: 'b_boathouse' }, noexit: NO_B,
      listen: 'The swell coming up the steps, thinking about it, and going down again.',
      smell: 'Weed, and the sea turning itself over.'
    },
    b_boathouse: {
      name: 'The Boathouse', short: 'Boathouse', of: 'B', area: 'fennick', pos: [1.4, 3.4], amb: 'wind', surface: 'stone',
      nouns: 'boathouse, boat house, slip, winch',
      desc: 'The boathouse: a hand winch at the head of the slip, the old launch asleep on it under a sheet, oars in the rafters, a mountain of net, and the big doors breathing in and out on their bolts. The tender’s gear has been carried in out of the wet: a coil of new rope, a packing case, and a wooden box of shackles. An ax hangs by the side door. The landing is back east.',
      exits: { e: 'b_landing' }, noexit: NO_B,
      listen: 'The doors. The slip, outside them, being licked.',
      smell: 'Tar, cork, and old fish.'
    },
    b_gully: {
      name: 'The Gully Head', short: 'Gully', of: 'B', area: 'fennick', pos: [4.4, 2], amb: 'wind', surface: 'grass',
      nouns: 'gully, gully head, ledges, crab, head of the gully',
      desc: [
        { if: 'ch>=4', say: 'The head of the gully. The bell hangs over it from the crab’s jib, clear of the rock on every side, with a hand lamp burning at either end, and the clapper in it. Miss Loam stands with one hand out, not quite touching. Mr. Hale has his cap off. The yard is west.' },
        { if: 'solved:crab', say: 'The head of the gully. You’ve wound the bell up again, and it hangs clear of the rock on all sides, turning a very little. There’s a lamp burning on the iron post. The yard is west.' },
        { if: 'ch>=3', say: 'The head of the gully. The bell dropped a foot, and a shackle as thick as your thumb took it; and there it is, hard up against the rock, with one cut rope-end blowing about over it. The crab’s lost a wheel or two. There’s a lamp burning on the iron post. The yard is west.' },
        { if: 'chg_lamp', say: 'The head of the gully, with your lamp on the iron post: thirty feet of black air, and white water at the bottom of it. The old stores crab squats on its iron bed, with its jib out; and under the jib, a yard from the edge, with a tarpaulin lashed over it, hangs the bell. The yard is west.' },
        { say: 'The head of the gully. Between one turn of the light and the next you can’t see your hand; and then there it all is, white, for a second. Thirty feet of air, with the sea at the bottom of it. The old stores crab on its iron bed, with its jib out. And under the jib, a yard from the edge, with a tarpaulin lashed over it, something the size of a crouching man. That’s the bell. The yard is west.' }
      ],
      exits: { w: 'b_yard' }, noexit: NO_B,
      first: [{ say: 'The stores boat was lost in there in February of ninety-four, with this in her, and nobody had thought to write it down for the next man. It’s a hard place to hang a thing. It’s the only place the crab will reach.' }],
      listen: [{ if: 'ch<3', say: 'The sea, a long way down, breathing in. The tarpaulin, slapping. And a rope, taking the weight, and taking it, and taking it.' }, { say: 'The sea, a long way down. The bell, which is very slightly moving, and is saying nothing about it.' }],
      smell: 'Wet rock, petrels, and hemp.'
    },
    // ---------------------------------------------------------------- SKARTH, 1974
    c_cottage: {
      name: 'The Keeper’s Cottage', short: 'Cottage', of: 'C', area: 'skarth', pos: [0, 0.6], amb: 'room', surface: 'wood',
      nouns: 'cottage, my cottage, your cottage, home, operators cottage',
      desc: 'The cottage that goes with the job: a bunk, an iron stove, a shelf of manuals that nobody’s ever finished, and a clock that’s always right, because that’s the other thing you’re paid for. The chessboard’s on the desk, with a game on it. The door goes out southeast, to the village.',
      exits: { se: { to: 'c_village', if: 'heard', fail: [{ say: FIRST.C }] } },
      noexit: [{ say: 'The only other way is up to the station, and there’s nobody on the air tonight. Whoever you want is already in your hand.' }],
      listen: [{ if: 'heard', say: 'The stove. The clock. And two other rooms, as if somebody had left the doors open.' }, { say: 'The stove. The clock. The sea, a good way farther off than it should be.' }],
      smell: 'Coke, wool, and solder.'
    },
    c_village: {
      name: 'The Village', short: 'Village', of: 'C', area: 'skarth', pos: [1.4, 2], amb: 'wind', surface: 'gravel',
      nouns: 'village, street, lane, houses, skarth village',
      desc: [
        { if: 'ch>=4', say: 'The village, and not a soul in the lane. There’s a light in the fourth house, and every other window on Skarth has a candle put in it. You didn’t see anybody go around and ask.' },
        { if: 'ch>=3', say: 'The village of Skarth: seven stone houses with turf on their backs, and a lane between them. Halvard’s is lit, to the east. And there’s a light in the fourth house, to the west, behind a blue jug. The cottage is northwest, the lighthouse southwest, and the chapel ruin northeast.' },
        { say: 'The village of Skarth: seven stone houses with turf on their backs, and a lane between them with the ruts frozen. Three are lived in. Halvard’s, to the east, has a light and a blue door. The fourth house, to the west, has been boarded up for longer than anyone’s said. The cottage is northwest, the lighthouse southwest, and the chapel ruin northeast. On Halvard’s step, in a yellow sweater, somebody’s counting.' }
      ],
      exits: {
        nw: 'c_cottage', e: 'c_halvard', sw: 'c_light', ne: 'c_chapel',
        w: { to: 'c_house', if: 'saved_b', fail: [{ say: 'The fourth house: boards over the door, and boards over the window, and the nails gone to rust and run down the wall. You put your hand flat on the door. Nobody. It’s as cold as the hill.' }] }
      },
      noexit: NO_C,
      listen: [{ if: 'ch>=3', say: 'The sea, very far out. Somebody in the fourth house is laughing. It’s an old, cracked, delighted noise, and it goes on for some time.' }, { say: 'The wind. Halvard’s wireless, playing something with an accordion in it. And the sea, very far out.' }],
      smell: 'Peat smoke and frost.'
    },
    c_halvard: {
      name: 'Halvard’s House', short: 'Halvard’s', of: 'C', area: 'skarth', pos: [2.9, 2], amb: 'room', surface: 'wood',
      nouns: 'halvards house, halvards, blue door, halvard house',
      desc: 'Halvard’s kitchen: a peat stove, a scrubbed table, a heap of net in the corner with the needle still in it, and Tova’s drawings, on every wall, up to as high as Tova can reach. A tide table’s pinned up by the door. There’s a plate of something with raisins. The lane is back west.',
      exits: { w: 'c_village', out: 'c_village' }, noexit: NO_C,
      listen: 'An accordion, on the wireless, from somewhere with more people in it.',
      smell: 'Peat, tar, coffee, and raisins.'
    },
    c_light: {
      name: 'The Lighthouse Kitchen', short: 'Lighthouse', of: 'C', area: 'skarth', pos: [0, 3.4], amb: 'room', surface: 'stone',
      nouns: 'lighthouse, lighthouse kitchen, dagnys kitchen, dagnys, light',
      desc: [
        { if: 'ch>=3', say: 'Dagny’s kitchen, at the foot of the light: the rocking chair, the barometer that only ever says CHANGE, and a table with the church’s few old things spread out on it under the lamp. Dagny’s upstairs, winding. Father Eskil has his glasses pushed up, and is guarding his glass from the water damage. The lane is northeast.' },
        { say: 'Dagny’s kitchen, at the foot of the light: a rocking chair, a gramophone with a horn, a barometer that only ever says CHANGE, and the two of them on either side of the table, Dagny and Father Eskil, with a bottle and a very old game of cards. On the dresser is a long tin box with BOARD OF LIGHTS on it, and string coming out. The lane is northeast.' }
      ],
      exits: { ne: 'c_village', out: 'c_village' }, noexit: NO_C,
      listen: 'The rocking chair. Overhead, the light going around, on a clockwork that Dagny has wound every four hours since her husband didn’t come home.',
      smell: 'Lamp oil, coffee, and aquavit.'
    },
    c_chapel: {
      name: 'The Chapel Ruin', short: 'Chapel', of: 'C', area: 'skarth', pos: [2.9, 0.6], amb: 'wind', surface: 'stone',
      nouns: 'chapel, chapel ruin, ruin, old chapel, church',
      desc: [
        { if: 'ch>=3', say: 'The chapel: four walls, and the whole sky for a roof, and a good many stars come out to look down into it. The altar slab’s bare. There are no candles; there’s only an old ring of wax. The village is southwest, and the path down to the harbor is north.' },
        { if: 'ch>=2', say: 'The chapel: four walls, and the whole sky for a roof. On the altar slab, two candles, side by side, in two jam jars; and in front of them, on the kitchen chair, old Kristoffer, with his cap on his knee. The village is southwest, and the path down to the harbor is north.' },
        { say: 'The chapel: four walls, and the whole sky for a roof. It lost the real one in a gale, the winter before the village drowned. On the altar slab there’s a candle in a jam jar; and in front of it, on the kitchen chair, an old man with his cap on his knee. He doesn’t turn his head. A boat hook leans by the door. The village is southwest, and the path down to the harbor is north.' }
      ],
      exits: { sw: 'c_village', n: 'c_harbor' }, noexit: NO_C,
      listen: [{ if: 'ch<3', say: 'The candle, in its jar, making up its mind. An old man’s breathing. He’s saying something, under it. It’s always the same thing, and it isn’t a prayer.' }, { say: 'Nothing. Not even the sea. You’ve never heard the chapel without the sea in it.' }],
      smell: 'Stone, thrift, and candle.'
    },
    c_harbor: {
      name: 'The Drowned Harbor', short: 'Drowned Harbor', of: 'C', area: 'deep', pos: [4.4, 0.6], amb: 'wind', surface: 'gravel',
      nouns: 'harbor, drowned harbor, old harbor, shingle, bay',
      desc: [
        { if: 'ch>=3', say: 'The Drowned Harbor, without the harbor in it. The water has gone out past the bar, and taken the noise along. Where you’ve only ever looked down into green, there’s a slope of weed and wet stone going down in the starlight; and there, at the bottom, doorsteps. The tall stone stands by the harbor master’s hut. The chapel’s back south. A street goes down.' },
        { say: 'The Drowned Harbor: a bay like a horseshoe, a hut without a roof, a boat with grass in it, and the black water going down and down. You came here once and looked for the bell that people say they hear. You looked for it ten days ago, and there was none. By the hut stands a tall stone. The chapel’s back south.' }
      ],
      exits: {
        s: 'c_chapel',
        d: { to: 'c_street', if: 'ch>=3', fail: [{ say: 'The water’s going out, but it hasn’t finished. You can see the top of a wall. Halvard said eleven, or after.' }] }
      },
      noexit: NO_C,
      listen: [{ if: 'ch>=3', say: 'Water, running off things that haven’t been out of it in ninety years.' }, { say: 'The shingle, drawing breath, and drawing it, and not letting it go.' }],
      smell: 'Weed, and something older.'
    },
    c_street: {
      name: 'The Drowned Street', short: 'Drowned street', of: 'C', area: 'deep', pos: [4.4, 2], amb: 'fog', surface: 'stone',
      nouns: 'street, drowned street, old village, old skarth, drowned village',
      desc: [
        { if: 'solved:ring_c', say: 'The drowned street of old Skarth, with the water coming home up it, a doorstep at a time. The bell’s in the middle, with its mouth to the sky, and three bits of itself in its lap. The way up is the way you came.' },
        { if: 'ch>=4', say: 'The drowned street of old Skarth, under more stars than you’ve ever seen: a dozen doorsteps, a well, a cart without wheels; and in the middle of it, mouth up, as it always seems to come down, the bell. The tide has stopped. It’s standing just beyond the last house, quite still, with its back to you. The harbor is up.' },
        { say: 'The street of old Skarth. Nobody’s walked down it in ninety-three years, and you do it on your toes. Doorsteps, a dozen of them, worn in the middle. Hearths, with crabs in. A well. A cart without wheels. And right in the middle of the street, bedded to its shoulders in sand with its mouth up, a thing that the sea brought here long after everybody had gone. The harbor is up.' }
      ],
      exits: { u: 'c_harbor' }, noexit: [{ say: 'Beyond the last house there’s the sea, standing up like a wall, in the dark. It’ll be back. Don’t go and fetch it.' }],
      first: [{ say: 'So that’s where it is. People have been hearing it all these years, and they were never wrong; they’d only got the wrong bell. The chapel never had one.' }],
      listen: 'Water, running off the roofs that aren’t there.',
      smell: 'Weed, salt, and cold iron. A very old cupboard, opened.'
    },
    c_house: {
      name: 'The Fourth House', short: 'Fourth house', of: 'C', area: 'skarth', pos: [0, 2], amb: 'room', surface: 'wood',
      nouns: 'fourth house, house, tansys house, old tansys house, boarded house',
      desc: [
        { if: 'old_gone', say: 'The fourth house. The stove has been let go down. Somebody has turned the clock’s face to the wall, which they do here. She looks exactly like herself. There’s nobody in the chair. The lane is east.' },
        { if: 'ch>=4', say: 'The fourth house: a low bed by the stove, a lamp, a blue jug, a whole wall of ledgers. Old Tansy has her eyes shut. Kristoffer has the chair, and her hand. There’s a brown paper parcel on the table, as there’s been for thirty-eight years. It wasn’t there a minute ago. The lane is east.' },
        { if: 'ch>=4', say: 'The fourth house: a low bed by the stove, a lamp, a blue jug, a whole wall of ledgers. Old Tansy has her eyes shut. Kristoffer has the chair, and her hand. The lane is east.' },
        { say: 'The fourth house: one room, as warm as an oven, with a blue jug in the window and a whole wall of ledgers, ninety years of them, with the years on their backs in white ink. There’s a low bed pulled up to the stove. In it, in a man’s jacket, with her hair cut short as a boy’s, sits the oldest woman you’ve ever seen, looking at you as if you’d been a long time coming. Kristoffer has the chair beside her. He’s holding her wool. The lane is east.' }
      ],
      exits: { e: 'c_village', out: 'c_village' }, noexit: NO_C,
      first: [{ do: 'run:meet_old' }],
      listen: [{ if: 'ch>=4', say: 'Her breath. It comes in, and has a think, and goes out.' }, { say: 'The stove. Needles. The two of them, bickering about whether it’s a six.' }],
      smell: 'Barley soup, wool, ink, and lavender.'
    }
  };

  // ================================================================ THE PIECES
  // What you hear when you listen to your piece: the rooms the other two are in.
  var HEARD = {
    a_room: 'a window that doesn’t fit, and hymn-singing a long way off', a_inn: 'a peat fire, and a big slow clock that doesn’t approve of anything', a_causeway: 'wind, a whole flat country of it, and a horse shifting its feet',
    a_weir: 'water going over wood, and over, and over', a_reeds: 'reeds, thousands of them, all saying the same thing', a_mere: 'somebody putting their feet down very carefully in mud', a_nave: 'dripping, in a big stone room', a_tower: 'wind through slats, and pigeons, or something like pigeons',
    b_kitchen: 'a kettle getting on for boiling, and rain on glass', b_engine: 'iron, ticking as it cools', b_yard: 'rain in a gutter, and the sea on every side of it', b_stair: 'a great many iron steps, humming', b_watch: 'clockwork, as tall as a man', b_landing: 'the sea coming up some steps, and thinking better of it', b_boathouse: 'big doors, breathing in and out on their bolts', b_gully: 'a rope taking a weight, and a long way down, water',
    c_cottage: 'a stove, and a clock that’s right', c_village: 'the wind, and an accordion a few doors off', c_halvard: 'an accordion, and somebody small drawing with a hard pencil', c_light: 'a rocking chair, and cards being put down', c_chapel: 'a candle, and under it an old man saying one word over and over', c_harbor: 'a beach with no sea on it', c_street: 'water running off a great many stones', c_house: 'knitting, and a stove, and two people who’ve been bickering for fifty years'
  };
  var PIECE = { A: 'the chip', B: 'the clapper', C: 'the lump' };
  function hark(ctx) {
    var St = ctx.S, me = ctx.me, far = ['A', 'B', 'C'].filter(function (x) { return x !== me && St.p[x].joined && !St.pf[x].still; });
    if (St.pf[me].still) { ctx.say('There’s nothing in your hand.'); return; }
    if (!St.flags.heard) { ctx.say(HARK0[me]); return; }
    if (!far.length) { ctx.say(me === 'C' ? 'You hold it against your ear for a long time. It’s bronze. It’s quite cold.' : 'You put it to your ear. It’s very quiet in there.'); return; }
    var out = far.map(function (x) { return HEARD[St.p[x].room] || 'a room'; });
    ctx.say('You put ' + PIECE[me] + ' to your ear, like a shell. ' + (out.length === 2 ? 'On the one side: ' + out[0] + '. On the other: ' + out[1] + '.' : 'There’s only one room left in there: ' + out[0] + '.'));
  }
  // before anybody has answered: what it rang, once more, and what was behind it
  var HARK0 = {
    A: 'You hold it to your ear. It doesn’t ring again. But you’ve a clerk’s memory, and it’s still in there: one low. One high. Two low. And behind it, water, and a child counting out loud, as you’d count so as not to think about something.',
    B: 'You lean down and put your ear to it, and feel a fool, and go on doing it. It’s only iron. But your hands haven’t forgotten: two low. Five high. Five low. And behind it there was wind, and a woman’s voice, and a man laughing. Or else it was the other thing.',
    C: 'You hold it against your ear, where the headphones usually go. Two low; nine high; three low. You could write it down in your sleep. And the sea behind it; and somebody who said, “Go on. I’m here.” He wasn’t talking to you. They never are.'
  };
  function piece(pl, knock, ring) {   // the verbs that every piece answers to
    var hit = [
      { if: 'me.still', say: 'It isn’t yours to ring any more.' },
      { if: '!me.rung', do: 'puzzle:' + knock },
      { if: 'ch>=4 solved:' + ring, say: 'You’ve rung. Once was right.' },
      { say: 'You tap it, softly. In two other years, somebody looks up.', them: 'In your hand, one small tap: that’s {me}, seeing if you’re there.' }
    ];
    var rough = { if: function (S, ctx) { return /^(break|smash|crush)\b/i.test(ctx.ev && ctx.ev.text || ''); }, say: 'It has been through a flood, and it’s in more pieces than it ought to be already.' };   // the game files “break” under “hit”
    return { ring: hit, knock: hit, use: hit, hit: [rough].concat(hit), play: hit, listen: hark, smell: 'Old pennies.', drop: [{ say: 'You find that you can’t open your hand. Not tonight.' }] };
  }
  var KEEP_IT = [{ then: function (ctx) { var v = (ctx.ev && ctx.ev.v) || ''; ctx.to(ctx.me, v === 'drop' || v === 'put' ? 'Better not put that down. It’s that sort of night.' : 'Better hang on to that. Nothing goes across but what you say.'); } }];

  // ================================================================ PAPERS THAT CHANGE
  // A's own report, in B's tin box: what it says depends on what A does, forty-three years before it's read.
  function report94(ctx) {
    var me = ctx.S.p.A.name;
    if (!ctx.S.flags.saved_a) {
      ctx.say('A report on two sheets of the Court’s blue paper, folded small, in a clerk’s hand that you could read from across the room:\nTO THE SECRETARY, THE BOARD OF LIGHTS. Hask, January 1, 1894.\nSir, the bell is as described: the treble of St. Hask’s, six hundredweight, sound, lying in the nave. It can be got out at low water.\nI have also to report a death. A child of this parish, TANSY, no other name, aged twelve, was found this morning in the belfry, when the water let Tobit Loam through to her. She was sitting against the wall, with the rope of the small bell around her wrist. She had been there since about six o’clock. She had rung it. The whole parish was in chapel, singing, and nobody heard.\nThere was nothing the matter with her but that she was wet, and that it froze. The doctor says that she’ll have gone to sleep a little before midnight.\nI was at the inn the whole evening. I had not noticed that she wasn’t.\nYour obedient servant,\n' + me + '.');
      ctx.act('pset:read94');
      return;
    }
    ctx.say('The report on the Court’s blue paper, in the clerk’s hand. You’ve read it once tonight. It didn’t say this:\nTO THE SECRETARY, THE BOARD OF LIGHTS. Hask, January 1, 1894.\nSir, the bell is as described: the treble of St. Hask’s, six hundredweight, sound. It can be got out at low water. I can speak for its tone.\nI have to account for one lantern, one can, and a pair of Court boots, lost in the public service.\nThe clerk of the weir has asked me to say that the eels in the enclosed account come to forty-one. Mr. Loam says forty. She says that you are to put forty-one.\nYour obedient servant,\n' + me + '.');
  }
  // The Board's inquiry, in Dagny's tin box on Skarth: what it says depends on what B has done tonight. It's the page that keeps changing.
  function changes(St) { return ['chg_shackle', 'chg_lamp', 'chg_stay', 'chg_knives'].filter(function (k) { return St.flags[k]; }).length; }
  function report37(ctx) {
    var F = ctx.S.flags, out = [];
    if (F.saved_b) {
      ctx.say('The Board’s paper, typed, with a rust mark where the clip was. You unfold it, and there’s hardly anything on it:\nREPORT of an inquiry that was not held, there being nothing to inquire into. Fennick Rock, January 2, 1937.\nOne strop, cut, in the night. One ax, the worse for wear. One bell, which fell a foot, and was caught.\nNobody hurt. T. LOAM, Inspector of Accounts.');
      return;
    }
    if (!F.saved_a) {
      ctx.say('The Board’s paper, typed, with a rust mark where the clip was:\nREPORT of an inquiry held at Fennick Rock, January 2, 1937, into the cutting loose of the bell.\nAt nine minutes past eleven on the night of December 31, the bell fell from the crab at the head of the gully. The strop had been cut. Nobody could say by whom. The bell was got up again in the forenoon, and is none the worse.\nNo person was hurt, there having been no person there.');
      ctx.act('pset:read37a');
      return;
    }
    out.push('The Board’s paper, typed, with a rust mark where the clip was. ' + (ctx.S.pf[ctx.me].read37 ? 'It’s the same sheet. You’d swear to that. The words have moved.' : 'You’ve read it once tonight. There was nobody in it.') + ' It says:');
    out.push('REPORT of the inquiry held at Fennick Rock, January 2, 1937, into the death of MISS T. LOAM, Inspector of Accounts to the Board, aged 55. She was struck by the station’s bell at nine minutes past eleven on the night of December 31, when it fell from the crab at the head of the gully.');
    out.push('THE IRON. ' + (F.chg_shackle ? 'The shackle, which the junior keeper had that evening changed for one of ten hundredweight, held. The strop above it did not. ' + (F.chg_knives ? 'It had been chopped through. An ax is missing from the boathouse.' : 'It was parted in one clean line, as by an edge. Every man on the rock carries a knife. Every knife was clean.') : 'The shackle was stamped for five hundredweight. The bell weighs six. The shackle was found broken. The Board regrets it.' + (F.chg_knives ? ' (An ax is also missing from the boathouse. Nothing is made of this.)' : '')));
    out.push('THE LIGHT. ' + (F.chg_lamp ? 'The junior keeper had hung a lamp at the gully head. By it, at ten minutes to eleven, from the engine-room window, Mr. Strake saw somebody in oilskins, standing by the bell with one hand on it, and thought that it was the keeper. It was not the keeper.' : 'There was none at the head of the gully. Nobody saw anything.'));
    out.push('THE DECEASED. ' + (F.chg_stay ? 'The junior keeper had asked her to stay in the kitchen that night, and had been thanked for it. At five past eleven she went out by the yard door. She left a note on the table: I am sorry. One doesn’t leave a column open.' : 'It is not known why she was out of doors. She had been asked nothing, and had told nobody.'));
    out.push('WHERE EVERYBODY WAS. At 10.50 cocoa went up to the watch room by the line, and a note with it from Miss Loam: Quite alone down here, and getting on nicely. At 11.00 a biscuit went up, and a second note: We are two to tea now, and I am being told about tenor bells. At 11.00 the lamp in the engine room was seen to go out. Nobody was there to light it again. At 11.09 the bell fell. Mr. Tregar was down inside the minute. The kitchen was empty, the door was open, and the tea was hot.');
    out.push('Mr. HALE, boatswain of the tender, states: that he was in the engine room, getting warm, at ten to eleven; and that he was in the kitchen at eleven.');
    out.push('FOUND: an accident.');
    ctx.say(out.join('\n'));
    ctx.act('pset:read37' + (changes(ctx.S) >= 3 ? ' pset:read37c' : ''));
  }

  // ================================================================ ITEMS
  S.items = {
    // ---------------------------------------------------------------- the clerk's
    chip: {
      name: 'chip of bronze', nouns: 'chip, chip of bronze, chip of the bell, bronze, metal, piece, bit of the bell, assay', art: 'kn_chip', keep: KEEP_IT,
      desc: [
        { if: '!me.rung', say: 'A curl of bronze the size of a crown piece, a good deal heavier, and bright along the cut. Every founder takes one out of the lip, to try the metal by. It’s no more a bell than a nail paring is a hand. And it has just rung in yours: one low, one high, two low. It’s warm.\nYou could ring it back: *ring the chip*.' },
        { if: '!heard', say: 'A curl of bronze the size of a crown piece. It’s humming, so low that it’s more like an itch. You’ve knocked. You have the strongest feeling that somebody’s looking for their shoes.' },
        { say: 'A curl of bronze the size of a crown piece, warm from your hand. There are two people on the other side of it. Say what you like to them: they hear you. (*Listen to the chip*, and you’ll hear the rooms they’re in.)' }
      ],
      verbs: piece('A', 'knock_a', 'ring_a')
    },
    faculty: {
      name: 'faculty', nouns: 'faculty, paper, court paper, license, writ, permission', art: 'writ', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_fac sfx:paper', say: 'The Court’s leave to sell a bell, on stiff paper with a wafer seal, in somebody’s best copperplate writing:\nFACULTY No. 2614, of the Consistory Court of Wendmouth.\nLeave is given to the Churchwardens of HASK to take up and sell one BELL, being the treble of three, of about six hundredweight, fallen in the flood and lying in the nave: to the BOARD OF LIGHTS, for a fog bell; the money to go to mending the chapel stove. Our apparitor {A} to see it done, and report.\nGiven at Wendmouth, this 29th day of December, 1893.' }]
    },
    pocketbook: {
      name: 'pocket-book', nouns: 'pocket-book, pocketbook, pocket book, notebook, my book, notes, count, count of st hask', art: 'kn_book', doc: true, keep: KEEP_IT,
      desc: [
        { if: '!heard', do: 'pset:read_pb sfx:page', say: 'Your pocket-book, in pencil, in a hand that they used to cane you for not having. The last three entries:\nDec. 23. Copied off the board in the belfry. THE COUNT OF ST. HASK, FOR THE PASSING BELL. For a man, three strokes of the great bell. For a woman, two. For a child, one. Then the small bell, once for every ten full years of the life. Then the great bell, once for every year over. Ring for no one living.\nDec. 31. Hask by the carrier, at four. Mud, then frost.\n7.05. In the cart shed, by myself. One stroke of a bell, low, quite near. No bell there. (Sleep more.)' },
        { do: 'pset:read_pb sfx:page', say: 'Your pocket-book, in pencil, in your own hand:\nDec. 23. Copied off the board in the belfry. THE COUNT OF ST. HASK, FOR THE PASSING BELL. For a man, three strokes of the great bell. For a woman, two. For a child, one. Then the small bell, once for every ten full years of the life. Then the great bell, once for every year over. Ring for no one living.\nDec. 31. 7.05. In the cart shed, by myself. One stroke of a bell, low, quite near. No bell there.\n9.00. One low. One high. Two low. No bell.\n9.10. Spoke with two persons who are not here.' }
      ],
      verbs: { use: [{ if: 'heard !solved:counts', do: 'puzzle:counts' }, { say: 'You lick the pencil, and write down the time. It’s a comfort.' }], write: [{ if: 'heard !solved:counts', do: 'puzzle:counts' }, { say: 'You write down the time, and that you’re still here.' }] }
    },
    hagstone: {
      name: 'stone with a hole in it', nouns: 'hagstone, hag-stone, hag stone, stone, flint, stone with a hole, charm', art: 'hagstone',
      desc: 'A flint with a hole worn through it, on a loop of string. She gave it to you a week ago, for coming back at all. If you look through it you’re supposed to see what’s there. You’ve tried it on a number of people. It works on children and dogs.',
      verbs: { use: [{ if: 'in:a_inn here:garrow', say: 'You look at Mr. Garrow through the hole in the stone. He has nothing behind him at all, the way some people have nobody behind them in line.' }, { if: 'in:a_tower !saved_a', say: 'You look at her through it. She looks back at you through the other side.\n@tansy: You kept it.' }, { say: 'You look through the hole. It’s all still there, only rounder.' }] }
    },
    weirbook: {
      name: 'weir book', nouns: 'weir book, weirbook, book, exercise book, book of the weir, penny book', at: 'room:a_inn', art: 'kn_weirbook', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_weir clue:c_weirbook sfx:page', say: 'A penny exercise book, with THE WEIR on the cover, ruled by somebody who owns no ruler. The weir’s Tobit Loam’s. The writing’s Tansy’s. Today’s page:\nDec. 31, Sunday. 6 in the morning, high water. Paddles all down. Ice on the mere, one finger.\nNoon. 41 eels. T.L. says 40 and one was a stick. 41.\n2. A Mr. Garrow for the bell, with Kit Marrow’s cart. Did not wipe his feet.\n4. Kit Marrow asking what time the water is lowest. Told him, twenty to 6. Asked him why. He said no reason.\nQuarter past 4. There is always a reason. Gone to see.' }],
      verbs: { take: [{ do: 'give:weirbook pset:read_weir clue:c_weirbook sfx:pickup', say: 'You pick it up off the stool. It falls open at today. The last thing she’s written is “There is always a reason. Gone to see.” That was at a quarter past four.' }] }
    },
    lantern: {
      name: 'lantern', nouns: 'lantern, lamp, horn lantern, light', art: 'lantern', keep: KEEP_IT,
      desc: [{ if: 'gone_knock', say: 'A horn lantern with a candle in it, and an iron ring to carry it by. There’s a bright place on the ring, where it hit the bell.' }, { say: 'A horn lantern with a candle in it, and a big iron ring at the top to carry it by. It swings when you walk, and the whole of Hask swings with it.' }],
      verbs: { light: 'It’s lit. Dorcas wouldn’t hand you one that wasn’t.', blow: 'You’d be the only dark thing on a dark night. No.' }
    },
    can: {
      name: 'can of tea', nouns: 'can, tea, can of tea, tin can, flask, hot tea', art: 'kn_can', keep: KEEP_IT,
      desc: 'A tin can with a lid, pulled into one of Dorcas’s stockings to keep the heat in. It’s tea, in the sense that there’s tea in it. The rest is sugar.',
      verbs: { drink: 'It isn’t for you.', open: 'Steam. You put the lid back on, quick.' }
    },
    medal: {
      name: 'St. Christopher', proper: true, nouns: 'medal, st christopher, saint christopher, christopher, medallion, tin medal', at: 'offstage', art: 'kn_medal', keep: [{ say: 'It’s the only thing he ever had off his mother, by the look of it. You keep hold of it.' }],
      desc: 'A St. Christopher, of some metal that somebody had been told was silver, on a bit of cord that’s snapped. The saint’s up to his knees in it, with the child on his back. On the other side, with a nail: “K. MARROW. HIS.”'
    },
    daybook: {
      name: 'Mr. Garrow’s day-book', proper: true, nouns: 'day-book, daybook, day book, garrows book, accounts, garrows day-book, ledger', at: 'offstage', art: 'kn_daybook', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_day sfx:page', say: 'A fat little book with a strap, full of a round, easy, well-fed hand. Inside the cover, in gold, is stamped MONEY TALKS. The words are in English, and the prices aren’t:\nDec. 30. Copper pan, off Mrs. Hobb at the Bittern . . . N/E\nDec. 30. Brass candlesticks, one pair, off T. Loam . . . O/T\nDec. 31. To K. Marrow, for opening the sluice . . . Y/S\nDec. 31. To K. Marrow, for his tongue, at T.ES this evening . . . M/S' }],
      verbs: { use: [{ do: 'puzzle:daybook' }], solve: [{ do: 'puzzle:daybook' }] }
    },
    shawl: {
      name: 'gray shawl', nouns: 'shawl, gray shawl, baby shawl, border, knitting', at: 'offstage', art: 'kn_shawl', keep: [{ say: '@tansy: You can put it back where you got it, when you’ve done.' }],
      desc: [
        { if: 'solved:shawl', say: 'The shawl. Waves along the bottom, round ones. Crosses over them: three, and a gap; three, and a gap. And in the corner, a boat with two masts.' },
        { do: 'puzzle:shawl', say: 'It’s no bigger than a tablecloth, and so fine that you could pull it through a ring: gray wool, with a border knitted in, in blue. Nobody in the fens ever made that. You hold the lantern behind it.' }
      ],
      verbs: { search: [{ do: 'puzzle:shawl' }], use: [{ do: 'puzzle:shawl' }] }
    },
    // ---------------------------------------------------------------- the keeper's
    clapper: {
      name: 'clapper', nouns: 'clapper, bells tongue, tongue, iron, bar, bar of iron, piece', art: 'kn_clapper', keep: KEEP_IT,
      desc: [
        { if: '!me.rung', say: 'A bell’s tongue: a foot and a half of wrought iron with an eye at one end, and at the other a ball like a fist, with one side worn flat from saying the same thing. It’s older than the lighthouse. It has just rung in your two hands: two low, five high, five low. There’s nothing for it to have hit.\nYou could ring it back: *ring the clapper*.' },
        { if: '!heard', say: 'A foot and a half of iron, and it’s trembling. You can only tell by the oil on it. You’ve knocked. Somebody’s got as far as the door.' },
        { if: 'solved:ring_b', say: 'The clapper, out of the bell again, and still warm with it. You’ve carried it all evening in the crook of your arm, and your arm’s going to miss it.' },
        { say: 'A foot and a half of iron, in the crook of your arm, like a baby that’s all head. There are two people on the other side of it. Say what you like to them: they hear you. (*Listen to the clapper*, and you’ll hear the rooms they’re in.)' }
      ],
      verbs: piece('B', 'knock_b', 'ring_b')
    },
    blacklog: {
      name: 'rough log', nouns: 'log, rough log, logbook, notebook, black book, my log', art: 'kn_log', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_bl sfx:page', say: 'The rough log, that lives in your pocket until Mr. Tregar has decided what may go in the fair one. Tonight’s page is in pencil, in your writing:\n18.00. Wind S.W. 6, rain. Two lodgers.\n19.40. Crab looked at. Bell looked at. Mr. Hale looked at it longest.\n20.09. A bell, twice, quick, close to. Not ours. Ours has no tongue in it: I had the tongue in my hand.\n21.00. Two low, five high, five low. Ditto.' }],
      verbs: { use: [{ if: 'heard !solved:counts', do: 'puzzle:counts' }, { say: 'You write down the time, and the wind. Everything goes in the log.' }], write: [{ if: 'heard !solved:counts', do: 'puzzle:counts' }, { say: 'You write down the time, and the wind. Everything goes in the log.' }] }
    },
    rep94: {
      name: 'clerk’s report', nouns: 'report, clerks report, blue paper, court paper, letter', at: 'offstage', art: 'kn_report', doc: true, keep: KEEP_IT, desc: report94
    },
    drawing: {
      name: 'drawing of a weir', nouns: 'drawing, weir drawing, drawing of a weir, plan, setting, diagram', at: 'offstage', art: 'kn_drawing', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_draw sfx:paper', say: 'A drawing of five sluice gates, in the Board’s blue ink, with a table printed under it:\nTHE WEIR AT HASK. Setting for holding the mere down through a FLOOD TIDE, as found by T. Loam, January 2, 1894, for the raising of the bell.\nTURNS UP FROM SHUT. EEL TRAP, 4. HALL DRAIN, 7. MERE SLUICE, 2. RIVER GATE, 0. VILLAGE DYKE, 9.\nThe wheels not being marked, Mr. Loam had to be sent for to say which was which.' }]
    },
    chart: {
      name: 'chart of soundings', nouns: 'chart, soundings, map, chart of soundings, sea chart, pieces', at: 'offstage', art: 'kn_chart', doc: true, keep: KEEP_IT,
      desc: [
        { if: 'solved:chart', do: 'puzzle:chart', say: 'The chart, laid out on the bench and holding together from habit. The churchyard at Hask, in squares: A to G across, 1 to 8 down. They went over it with a pole. Wherever the pole found no bottom there’s a cross, in red pencil:\nA6. B1, B4, B8. C4, C6, C8. D2. E5. F6. G4, G8.\nThe road comes in at A8, in the corner, and the tower door is at F1.' },
        { do: 'puzzle:chart', say: 'It was a chart. Then it was forty-two years in a damp cupboard, and now it’s twelve stiff squares of linen that used to know each other.' }
      ]
    },
    shackle: {
      name: 'ten-hundredweight shackle', nouns: 'shackle, big shackle, new shackle, 10 cwt shackle, ten hundredweight shackle, ten', at: 'offstage', art: 'kn_shackle',
      desc: 'A shackle as thick as your thumb, with a pin to match, and “10 CWT” stamped on the bow. It’s as heavy as a small dog, and about as willing.',
      verbs: { use: [{ if: 'in:b_gully', do: 'run:fit_shackle' }, { say: 'It wants a bell to hold up.' }] }
    },
    handlamp: {
      name: 'hand lamp', nouns: 'hand lamp, lamp, handlamp, light', at: 'offstage', art: 'lantern',
      desc: 'One of the station’s hand lamps: brass, dented, lit.',
      verbs: { use: [{ if: 'in:b_gully', do: 'run:hang_lamp' }, { say: 'You hold it up. Everything gets a shadow.' }], light: 'It’s lit.' }
    },
    knives: {
      name: 'handful of knives', nouns: 'knives, knife, handful of knives, hales knife, clasp knife, seamans knife', at: 'offstage', art: 'kn_knives',
      desc: [{ do: 'pset:read_knot clue:c_knot', say: 'Three knives. Mr. Tregar’s, that he’s had since the North Stack, with a cork on the point. Mr. Strake’s, for pencils. And Mr. Hale’s: a seaman’s clasp knife, on a lanyard of tarred cord.\nIt’s a good lanyard. But there’s something about the knot. You learned that one your first week here: over, under, and through. He’s put another turn on it. It isn’t wrong. There’s just one more of it than there need be.' }]
    },
    unionnote: {
      name: 'workhouse paper', nouns: 'workhouse paper, union paper, paper, note, admission, workhouse note', at: 'offstage', art: 'kn_note', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_union sfx:paper', say: 'It’s been folded and unfolded until it’s four papers held together by good manners. A printed form, filled in by a hand that had another thirty to do:\nWENDMOUTH UNION. ADMISSION OF INFANTS. January 7, 1881.\nFemale. From the sea. Brought in by the smack PROVIDENCE, who took her up on the 4th, adrift, in a tarred cradle, forty miles S.E. of SKARTH.\nAge, in the surgeon’s opinion: six days, to the day.\nEffects: one shawl. Name: none.' }]
    },
    // ---------------------------------------------------------------- the operator's
    lump: {
      name: 'lump of bronze', nouns: 'lump, lump of bronze, bronze, green lump, piece, tovas present, present', art: 'kn_lump', keep: KEEP_IT,
      desc: [
        { if: '!me.rung', say: 'The size of the heel of a loaf, and curved like one; green on the outside, and where Tova has rubbed it with her sleeve, gold. One edge is smooth and three are broken. It’s off something big. It has just rung in your hand: two low, nine high, three low.\nYou could ring it back: *ring the lump*.' },
        { if: '!heard', say: 'A lump of bronze, humming. You know that hum. It’s what a channel sounds like when somebody’s opened it, and hasn’t thought what to say.' },
        { if: 'ch>=4 A.still B.still', say: 'A lump of bronze.' },
        { say: 'A lump of green bronze, warm from your hand. There are people on the other side of it. Say what you like to them: they hear you. (*Listen to the lump*, and you’ll hear the rooms they’re in.) It’s the first time anybody has ever answered.' }
      ],
      verbs: piece('C', 'knock_c', 'ring_c')
    },
    skedpad: {
      name: 'message pad', nouns: 'pad, message pad, sked pad, log, notepad, my notes', art: 'kn_pad', doc: true, keep: KEEP_IT,
      desc: [{ do: 'pset:read_pad sfx:page', say: 'The pad by your elbow, that you write on without looking. In block capitals, in pencil, in your own writing:\n31 DEC 74. 1900 NIL HEARD. 2000 NIL HEARD.\n2040 ONE STROKE, DULL, AS IF UNDER WATER. NOT ON THE SET. IN THE ROOM.\n2100 TWO LOW. NINE HIGH. THREE LOW. MAN, VERY CLOSE: “GO ON. I’M HERE.”' }],
      verbs: { use: [{ if: 'heard !solved:counts', do: 'puzzle:counts' }, { say: 'NIL HEARD, you write, and look at it, and cross it out.' }], write: [{ if: 'heard !solved:counts', do: 'puzzle:counts' }, { say: 'NIL HEARD, you write, and look at it, and cross it out.' }] }
    },
    photo: {
      name: 'newspaper photograph', nouns: 'photograph, photo, newspaper photograph, newspaper, picture, cutting, clipping', at: 'offstage', art: 'kn_photo', doc: true, keep: [{ say: 'It’s lived in his hymnbook for twenty-three years. You’re only borrowing it.' }],
      desc: [
        { if: 'solved:photo', do: 'puzzle:photo', say: 'The mere at Hask with its plug out, one week in the summer of 1951, from the air. You’ve gone over it with the glass. Square by square, where there’s a wall in the way:\nC3, D3. Then a gap. F3, G3. D4. D7. E8.\nE1 and G1 are the tower itself. The road comes in at A8, and the tower door is at F1.' },
        { do: 'puzzle:photo', say: 'Out of a newspaper, and soft as cloth. Under it, in print: “DROWNED PARISH SEES DAYLIGHT. Hask Mere, emptied last week for the new pumping station, as seen from an R.A.F. machine. The squares are those of the Board of Lights’ chart of 1894.”\nSomebody has looked at one corner of it so often that it’s worn through.' }
      ]
    },
    rep37: {
      name: 'Board’s report', proper: true, nouns: 'boards report, report, inquiry, paper, typed report, board report', at: 'offstage', art: 'kn_report', doc: true, keep: KEEP_IT, desc: report37
    },
    boathook: {
      name: 'boat hook', nouns: 'boat hook, boathook, hook, pole', at: 'room:c_chapel', art: 'kn_hook',
      desc: 'Nine feet of ash with an iron beak on the end. It’s leaned by the chapel door since before Halvard’s father. Nobody knows who it’s waiting for.',
      verbs: { use: [{ if: 'in:c_street', do: 'run:hook_bell' }, { say: 'You poke at the night with it.' }] }
    },
    darned: {
      name: 'darned square of gray wool', nouns: 'wool, darned square, gray wool, square, shawl, darned shawl, rag', at: 'offstage', art: 'kn_darned',
      desc: 'About a hand’s breadth of something that was once gray and is now mostly darning. If there was ever a pattern on it, it’s gone into ninety-three years of elbows, cradles, colds and cats.\n@oldtansy: That’s what I came in. There was a border. I could draw you every eel I ever counted; and I couldn’t tell you what was on that border to save my life.'
    },
    ledger: {
      name: 'green ledger', nouns: 'ledger, green ledger, the ledger, book, account book, tansys ledger', at: 'offstage', art: 'kn_ledger', doc: true, keep: KEEP_IT,
      desc: [
        { if: 'ch>=4', say: 'The last of them, green, with 1974 on its back in white ink. She’s asked you to ask them first.' },
        { do: 'pset:read_led sfx:page', say: 'The green ledger. It isn’t eels. Every page is ruled in two columns, and the writing on it gets smaller and rounder as it goes along, from a child’s to an old lady’s:\nOWED.  One coat (the clerk’s). One can of tea, sugar in. One pair of Court boots. Four hundred and eleven strokes. Forty-three years. Another thirty-eight.\nPAID.\nThere’s nothing on that side. At the foot of it, lately, not very steadily: “Cannot be balanced by me. There is one person missing from the top of the page. Ask {C} about the name.”' }
      ]
    },
    register: {
      name: 'drowned register', nouns: 'register, baptism register, drowned register, church book, parish book, book', at: 'offstage', art: 'kn_register', doc: false, keep: [{ say: '@eskil: Flat. Keep it flat. And breathe the other way.' }],
      desc: [
        { if: 'solved:register', say: 'The last page of the baptisms of old Skarth, and one line on it that you don’t need the lamp for any more. “Jan. 2. Girl. Born yesterday. SUNNIVA.” After that, there’s nobody.' },
        { do: 'puzzle:register', say: 'The book of baptisms from the old chapel. It was three tides under the water, in a tin trunk, and then ninety-three years in a dry one. The ink’s gone the same brown as the page. But ink has iron in it. If you get the lamp down low, and come at it from the side…' }
      ],
      verbs: { use: [{ do: 'puzzle:register' }], search: [{ do: 'puzzle:register' }] }
    },
    nine: {
      name: 'wooden figure', nouns: 'figure, wooden figure, six, nine, number, wooden six, wooden nine, lucky six, little figure', at: 'offstage', art: 'kn_nine',
      desc: [
        { if: 'solved:one_man', say: 'A nine, out of a hymn board. He’s had it upside down for eighty-one years.' },
        { say: 'A flat wooden figure, as long as your finger, black with handling. It’s a six. There’s a little peg hole, right through the round part of it.\n@krist: My lucky six.' }
      ]
    },
    parcel: {
      name: 'brown paper parcel', nouns: 'parcel, brown paper, package, brown paper parcel, packet', at: 'offstage', art: 'kn_parcel', keep: KEEP_IT,
      desc: [
        { if: 'open_parcel', say: 'Brown paper, and string with the right number of turns. What was in it is in your other hand.' },
        { do: 'run:open_parcel' }
      ],
      verbs: { open: [{ do: 'run:open_parcel' }], use: [{ do: 'run:open_parcel' }] }
    }
  };

  // ================================================================ FEATURES
  var CHESS = [{ if: 'ch>=3', say: 'You put a finger on the knight; and you take it off again. It can wait until next year. He’ll be so pleased.' }, { say: 'It isn’t your move. It hasn’t been since Sunday.' }];
  S.features = {
    // ---------------------------------------------------------------- HASK
    window_a: { room: 'a_room', name: 'window', nouns: 'window, sill, salt, line of salt, fen, dark',
      desc: [{ if: 'saved_a', say: 'The fen, black, all the way to the edge. There’s a smear of wet on the glass, where somebody’s been drawing eels.' }, { say: 'The fen, black, all the way to the edge. Somewhere out in it is the tower. You can’t see it. You look for quite a time at where it ought to be, without knowing why.' }] },
    tansybox: { room: 'a_room', if: 'saved_a', name: 'Tansy’s box', nouns: 'box, tansys box, orange box, wooden box, her box', chipLabel: 'Tansy’s box', chipCmd: 'open tansy’s box',
      desc: [{ if: 'ch<3', say: 'An orange box with a lid on string. It’s everything she has: a slate, half a comb, a top, and something gray, folded small, right down at the bottom.\n@tansy: You can look. You can’t *have*.' }, { do: 'run:shawl_out' }],
      verbs: { open: [{ if: 'ch<3', say: 'A slate, half a comb, a top. And something gray, folded small, right down at the bottom. She watches your hands the whole time.' }, { do: 'run:shawl_out' }], search: [{ if: 'ch<3', say: 'A slate, half a comb, a top. And something gray, folded small, right down at the bottom.' }, { do: 'run:shawl_out' }] } },
    stool: { room: 'a_inn', name: 'stool', nouns: 'stool, tansys stool, empty stool',
      desc: [{ if: 'saved_a', say: 'Nobody’s allowed to sit on it.' }, { if: 'ch>=1', do: 'pset:saw_stool', say: 'A three-legged stool, with a cushion on it made out of a sack. She sits here to do the weir book, with her tongue out. [[weirbook|The book’s here. She isn’t.|The cushion has a dent in it, and the dent’s cold.]]' }, { say: 'Tansy’s stool. She’s about somewhere.' }] },
    crocks: { room: 'a_inn', name: 'salt crocks', nouns: 'crocks, salt crocks, salt, jar, stone crocks', desc: 'Six stone crocks with wooden lids, and a jar. She doesn’t believe in it any more, she says. She’d only rather not find out.' },
    clock_a: { room: 'a_inn', name: 'long clock', nouns: 'clock, long clock, tall clock, grandfather clock', desc: 'It was made in Wendmouth and has never got over leaving. It keeps very good time, and lets you know.' },
    chapeldoor: { room: 'a_inn', name: 'north door', nouns: 'north door, chapel door, chapel, new chapel, door to the chapel, singing, hymn', chipLabel: 'The chapel', chipCmd: 'open the north door',
      desc: [{ do: 'run:chapel_door' }], verbs: { open: [{ do: 'run:chapel_door' }], knock: [{ do: 'run:chapel_door' }], use: [{ do: 'run:chapel_door' }] } },
    coalhole: { room: 'a_inn', if: 'garrow_shut', name: 'coal-hole door', nouns: 'coal-hole, coal hole, coalhole, coal hole door, bar, garrow', desc: [{ say: '@garrow: I know people! …I know *you*! …Five pounds! That’s my last word!\nIt isn’t.' }], verbs: { open: 'You rest your hand on the bar, and think about it, and take your hand away. You find that that’s worth five pounds.', knock: 'You knock. There’s a hopeful silence. You go away again.' } },
    cart: { room: 'a_causeway', name: 'dealer’s cart', nouns: 'cart, dealers cart, garrows cart, horse, tarpaulin, hammers, sledgehammers', chipLabel: 'The cart', chipCmd: 'examine the cart',
      desc: [{ do: 'pset:saw_cart clue:c_hammers', say: 'You have to walk out to it. GARROW. OLD METALS. FAIR PRICES, it says along the side. There’s a horse in front, which puts its nose down your collar; and behind, under a tarpaulin, there’s nothing but sacks. And, lying on the sacks, two sledgehammers. One’s dry. The other has silt on it.\nNobody needs a sledgehammer to lift a bell.' }] },
    milestone: { room: 'a_causeway', name: 'milestone', nouns: 'milestone, stone, mile stone', desc: [{ if: 'ch>=1 !kit_told', say: 'WENDMOUTH XI. HASK ½. There’s a boy on it.' }, { say: 'WENDMOUTH XI. HASK ½. It’s the only thing in the parish that Mr. Garrow hasn’t made an offer for.' }] },
    wheels: { room: 'a_weir', name: 'five wheels', nouns: 'wheels, five wheels, wheel, paddles, gates, sluices, sluice gates, chains, winches', chipLabel: 'The five wheels', chipCmd: 'turn the wheels',
      desc: [
        { if: 'solved:weir', say: 'Seven, nine, two, none, and four. They’re shaking a little, with what’s going through.' },
        { do: 'run:wheels' }
      ], verbs: { turn: [{ do: 'run:wheels' }], use: [{ do: 'run:wheels' }], open: [{ do: 'run:wheels' }], set: [{ do: 'run:wheels' }], pull: [{ do: 'run:wheels' }] } },
    weirboard: { room: 'a_weir', name: 'painted board', nouns: 'board, painted board, notice, sign, name plates, plates',
      desc: 'A painted board. The bottom half of it has been scrubbed out with sand, down to the wood. What’s left is in chalk, in big slow capitals:\nCHAINS UNCROSSED ST. STEPHENS DAY. EACH WHEEL ITS OWN GATE NOW. OLD NAMES TOOK DOWN BECAUSE THEY WAS LIES. NEW NAMES WHEN I HAVE THE PAINT. T. LOAM.' },
    shed: { room: 'a_weir', name: 'tarred shed', nouns: 'shed, tarred shed, candle, eel shed, hut', desc: 'Nets, traps, a tin of lead sheet and nails, and a candle. On the doorpost, in pencil, going up, are the heights of somebody called Annis, and the last of them is a good while ago. There’s a new one, a little higher, dated Wednesday. It says T.' },
    punt: { room: 'a_reeds', name: 'punt', nouns: 'punt, boat, flat boat, hole', desc: [{ if: 'ch>=4', say: 'It has lead on it like a patch on a knee.' }, { say: 'Kit’s father’s. Somebody has brought it in fast, in the dark, and found the post with it. There’s a hole in the bow that you could put your head through. In the bottom, in the ice, there’s some blood. It isn’t a great deal. It’s more than a nosebleed.' }] },
    ice: { room: 'a_reeds', if: '!solved:weir', name: 'cat ice', nouns: 'ice, cat ice, channel, mere, water', desc: 'Gray, with white veins in it. You could skim a stone across it all the way to the church, and listen to it go.' },
    mudroad: { room: 'a_mere', name: 'road', nouns: 'road, way, mud, squares, path, ground, way over', chipLabel: 'The way over', chipCmd: 'cross the mud',
      desc: [{ if: 'solved:walk', say: 'Your own boot prints, twenty-one of them, going over like a sentence with a great many commas.' }, { do: 'puzzle:walk', say: 'It looks the same everywhere. That’s what’s wrong with it.' }],
      verbs: { use: [{ do: 'puzzle:walk' }], push: [{ do: 'puzzle:walk' }] } },
    treble: { room: 'a_nave', name: 'treble bell', nouns: 'bell, treble, treble bell, small bell, fallen bell, st hasks bell, inscription, lip', chipLabel: 'The bell', chipCmd: 'examine the bell',
      desc: [
        { if: 'ch>=4', say: 'I CALL THE LIVING, it says, going around under your lamp; and then you have to walk, to get the rest. I MOURN THE DEAD.' },
        { if: 'ch>=3 solved:pews', say: 'It stands clear. You touch it with one finger, and it tells you a good deal about your finger.' },
        { do: 'clue:c_bell', say: 'Six hundredweight of bronze, mouth up in the silt, green as a pond, and full to the brim. There are two fresh bright dents near the lip, where somebody has had a try at it with a hammer, and stopped. Words go around the shoulder. You rub the mud off them with your sleeve: I CALL THE LIVING. I MOURN THE DEAD.\nThere’s a nick in the lip, with the edges gone soft. You take out the chip, and it fits.' }
      ],
      verbs: { ring: [{ if: 'solved:ring_a', say: 'You’ve rung it. It’s still going, a long way down. You can feel it in your teeth.' }, { if: 'ch>=4 !know', say: 'Not yet. There’s an old voice in your hand, on Skarth, and it’s got something to ask the three of you first.' }, { if: 'ch>=4', do: 'puzzle:ring_a' }, { if: 'ch>=3 solved:pews', say: 'Not yet. You’ll know when.' }, { if: 'ch>=3', say: 'You rap it with a knuckle. It says clack. With half a church leaning on it, it couldn’t ring for its own wedding.' }, { say: 'Later. There’s somebody upstairs.' }],
        knock: [{ if: 'solved:ring_a', say: 'You’ve rung it. It’s still going, a long way down. You can feel it in your teeth.' }, { if: 'ch>=4 !know', say: 'Not yet. There’s an old voice in your hand, on Skarth, and it’s got something to ask the three of you first.' }, { if: 'ch>=4', do: 'puzzle:ring_a' }, { say: 'It says clack.' }], use: [{ if: 'solved:ring_a', say: 'You’ve rung it. It’s still going, a long way down. You can feel it in your teeth.' }, { if: 'ch>=4 !know', say: 'Not yet. There’s an old voice in your hand, on Skarth, and it’s got something to ask the three of you first.' }, { if: 'ch>=4', do: 'puzzle:ring_a' }, { say: 'There’s somebody upstairs.' }] } },
    pewheap: { room: 'a_nave', name: 'heap of pews', nouns: 'pews, heap, heap of pews, pew, benches, timber', chipLabel: 'The pews', chipCmd: 'move the pews',
      desc: [{ if: 'solved:pews', say: 'Oak, in a good deal better order than the flood left it.' }, { if: 'ch>=3', do: 'puzzle:pews', say: 'Oak pews, black as boots, stacked every way up, and the bell jammed in under them like the one thing you want in a cupboard. They’ll slide, in this mud. They won’t lift.' }, { say: 'Oak pews, black as boots, the way the flood left them. They’re leaning on the bell. That isn’t what you came for.' }],
      verbs: { push: [{ if: 'ch>=3 !solved:pews', do: 'puzzle:pews' }, { say: 'They’ll keep.' }], pull: [{ if: 'ch>=3 !solved:pews', do: 'puzzle:pews' }, { say: 'They’ll keep.' }], use: [{ if: 'ch>=3 !solved:pews', do: 'puzzle:pews' }, { say: 'They’ll keep.' }] } },
    hymnboard: { room: 'a_nave', name: 'hymn board', nouns: 'hymn board, hymnboard, board, numbers, hymns, figures, gap', chipLabel: 'Hymn board', chipCmd: 'examine the hymn board',
      desc: [{ do: 'pset:saw_hymn', say: 'The hymns for the second Sunday in Lent, 1868, still up on their pillar in black wooden figures, each on a peg, through a hole at the top: 128, 34, 67, 412.\nThirty-four? There’s a peg after the four, with nothing on it, and a clean pale place on the wood where a figure has been until quite lately. Somebody has written the list in chalk underneath, for the organist. It’s run; but you can read that the second one is 349.' }] },
    silt: { room: 'a_nave', if: 'ch<3', name: 'silt by the bell', nouns: 'silt, mud, floor, something shining, prints, boot prints, ground', chipLabel: 'Something in the silt', chipCmd: 'search the silt',
      desc: [{ do: 'run:silt' }], verbs: { search: [{ do: 'run:silt' }], take: [{ do: 'run:silt' }] } },
    eagle: { room: 'a_nave', name: 'brass eagle', nouns: 'eagle, brass eagle, lectern', desc: 'The lectern, on its back, with its wings out, looking as if it had been about to say something about the roof.' },
    smallrope: { room: 'a_tower', name: 'bell rope', nouns: 'rope, bell rope, small bells rope, loop, small bell, bells', desc: [{ if: 'saved_a', say: 'A loop, the size of a girl’s wrist. You find that you can’t leave it like that, and you undo it.' }, { say: 'The rope of the small bell. She’s put it around her wrist and tied it there, so that if she went to sleep it would still go.' }],
      verbs: { ring: [{ if: '!saved_a', say: 'You reach up and pull it, hard, a dozen times. It’s a thin little voice. Half a mile off, two hundred people come to the end of a line, all together, and take a breath, and begin another.' }, { say: 'No. Let them sleep.' }] } },
    countboard: { room: 'a_tower', name: 'painted board', nouns: 'board, count, painted board, ringers board', desc: 'THE COUNT OF ST. HASK. You copied it off yourself, a week ago, for something to do with your hands. RING FOR NO ONE LIVING, says the last line.' },
    jacket: { room: 'a_tower', if: '!saved_a', name: 'wet jacket', nouns: 'jacket, wet jacket, mans jacket, coat', desc: 'A man’s jacket, wrung out and folded, on the ledge. Dorcas has got at her, in a week. It’s as stiff as a tray.' },
    // ---------------------------------------------------------------- FENNICK ROCK
    calendar_b: { room: 'b_kitchen', name: 'Board’s calendar', proper: true, nouns: 'calendar, boards calendar, date, december', desc: [{ do: 'pset:read_cal', say: 'The Board of Lights’ calendar for 1936, by the dresser. There’s one leaf left on it, and one day left on the leaf: Thursday. Somebody at the Board has had to paste a slip across the King, twice in the one year, and has given it up.' }] },
    card29: { room: 'b_kitchen', name: 'first-aid card', nouns: 'card, first-aid card, first aid card, first aid, treatment, treatment card, cold card', chipLabel: 'First-aid card', chipCmd: 'read the first-aid card',
      desc: [{ do: 'pset:read_card', say: 'A card on a nail over the range, printed by the Board in 1929:\nTREATMENT OF PERSONS TAKEN FROM THE SEA OR PERISHED WITH COLD.\n1. Strip off all wet things, at once.\n2. BRANDY, as soon as they can swallow.\n3. Rub the limbs hard with SNOW, to bring the blood back.\n4. Put them into a dry coat or blanket with another person, skin to skin if may be.\n5. Hot sweet tea.\n6. They will wish to sleep. Do not permit it.\nSomebody has put a pencil ring around number 2, and written: “Not out of my bottle. A.T.”' }] },
    paper_b: { room: 'b_kitchen', name: 'newspaper', nouns: 'newspaper, last weeks newspaper, paper, saltby gazette', desc: 'The Saltby Gazette. Fat stock prices; a lost dog, found. There’s a dark ring in the middle, in the shape of a fist.' },
    loamcase: { room: 'b_kitchen', if: 'ch>=2', name: 'Miss Loam’s case', proper: true, nouns: 'case, miss loams case, bag, attache case, accounts', chipLabel: 'Her case', chipCmd: 'examine miss loam’s case',
      desc: [{ if: 'ch>=3', do: 'run:casepaper' }, { say: 'A leather case, older than you are, as neat inside as a honeycomb. In the lid, under the strap, there’s one paper that’s been folded and unfolded until it’s gone soft.\n@loam: Not that one. Not yet. I’ve never been able to make that one come out.' }],
      verbs: { open: [{ if: 'ch>=3', do: 'run:casepaper' }, { say: '@loam: I shouldn’t. It’s the only tidy thing on this rock.' }], search: [{ if: 'ch>=3', do: 'run:casepaper' }, { say: 'She’s looking straight at you.' }] } },
    tinbox: { room: 'b_engine', name: 'black tin box', nouns: 'tin box, black tin box, box, black box, japanned box, lock, four wheels', chipLabel: 'The tin box', chipCmd: 'open the tin box',
      desc: [{ if: 'solved:tinbox', say: 'The tin box, open. Everything that was in it is yours, for the time being: a report, a drawing, and what used to be a chart.' },
        { do: 'puzzle:tinbox', say: 'A black japanned box, a foot long, with the Board’s white lettering on the lid: ONE BELL, EX ST. HASK. PAPERS. OPENS TO THE NUMBER OF THE FACULTY. Below that are four small brass wheels with figures on them.\n@strake: I have tried the date, and the *weight*, and the Board’s telephone number.' }],
      verbs: { open: [{ if: '!solved:tinbox', do: 'puzzle:tinbox' }, { say: 'It’s open.' }], unlock: [{ if: '!solved:tinbox', do: 'puzzle:tinbox' }, { say: 'It’s open.' }], use: [{ if: '!solved:tinbox', do: 'puzzle:tinbox' }, { say: 'It’s open.' }] } },
    rubbings: { room: 'b_engine', name: 'rubbings', nouns: 'rubbings, rubbing, bell rubbings, papers', desc: 'Sheets of thin paper, rubbed all over with black wax, so that letters have come up white. He’s had to do it in the rain. I CALL THE LIV, says one. OURN THE DE, says another.' },
    lamphooks: { room: 'b_stair', name: 'row of hooks', nouns: 'hooks, hand lamps, lamps, hand lamp, lamp, oilskins, row of hooks', chipLabel: 'Hand lamps', chipCmd: 'take a hand lamp',
      desc: [{ if: 'held:handlamp|chg_lamp', say: 'Oilskins, and one empty hook.' }, { say: 'Oilskins, dripping; and at the end, three of the station’s hand lamps, filled and trimmed. You did them yourself. You could *take a hand lamp*.' }],
      verbs: { take: [{ if: 'held:handlamp|chg_lamp', say: 'One’s enough.' }, { if: 'ch>=2', do: 'give:handlamp sfx:pickup', say: 'You take one down, and light it at the other.' }, { say: 'You don’t want one. You know every stone of this rock in the dark. It’s other people who don’t.' }] } },
    stationlog: { room: 'b_watch', name: 'station log', nouns: 'station log, fair log, log, big log, desk', desc: 'The fair log. Mr. Tregar writes it up in ink, at one in the morning, out of your pencil one; and leaves out what he calls the poetry. He’s got as far as supper.' },
    clockwork: { room: 'b_watch', name: 'clockwork', nouns: 'clockwork, clock, machine, weight, wheels, lens', desc: 'It lets two hundredweight of iron down a pipe, an inch at a time, and that turns four tons of glass. Every forty minutes somebody winds it back up, and it starts again. If you wanted to explain keeping a light to anybody, you’d only need to show them that.' },
    line_b: { room: 'b_watch', name: 'message line', nouns: 'message line, line, canvas bag, bag, rope on pulleys', desc: 'A rope on pulleys, that runs down from the gallery to the kitchen window, with a canvas bag on it. It’s for messages. It’s mostly for cocoa.' },
    tender: { room: 'b_landing', name: 'Board’s tender', proper: true, nouns: 'tender, boat, boards tender, ship, steamer', desc: 'She’ll take the bell off on the morning tide: six miles of this to Saltby, and then north, for the Skarth light. They’ve been asking the Board for a bell since 1881. The Board’s been considering it.' },
    shacklebox: { room: 'b_boathouse', name: 'box of shackles', nouns: 'box of shackles, shackles, shackle box, shackle, box, tenders gear', chipLabel: 'Box of shackles', chipCmd: 'search the box of shackles',
      desc: [{ if: 'held:shackle|chg_shackle', say: 'Sixes and fives. There was one ten.' }, { if: 'ch>=2', say: 'Shackles, in grease, with their strength stamped on the bow in hundredweights: 5, 5, 6, 5, 6. And right at the bottom, one that says 10. You could *take the big shackle*.' }, { say: 'Shackles, in grease, with their strength stamped on the bow in hundredweights. Mr. Hale had his pick of them for the strop.' }],
      verbs: { take: [{ if: 'held:shackle|chg_shackle', say: 'You have the one you want.' }, { if: 'ch>=2', do: 'give:shackle sfx:pickup', say: 'You dig out the ten. It comes up with a noise like a full stop.' }, { say: 'The bell’s hung. Mr. Hale hung it. Leave it alone.' }], search: [{ if: 'held:shackle|chg_shackle', say: 'Sixes and fives.' }, { if: 'ch>=2', do: 'give:shackle sfx:pickup', say: 'Fives. Sixes. And at the bottom, in the grease, a ten. You take it.' }, { say: 'Fives and sixes, mostly.' }] } },
    packcase: { room: 'b_boathouse', name: 'packing case', nouns: 'packing case, case, crate, wooden case, stencil', chipLabel: 'Packing case', chipCmd: 'examine the packing case',
      desc: [{ do: 'pset:saw_case clue:c_halename', say: 'An old packing case, full of blocks and twine, that goes everywhere the boatswain goes. The stencil on the side’s almost worn off: HALE & SON, CHANDLERS, WENDMOUTH.\nMr. Hale says he’s no people. He has been asked. He says he never had any.' }] },
    axe_b: { room: 'b_boathouse', name: 'ax', nouns: 'ax, axe, hatchet, fire ax', desc: [{ if: 'ch>=3', say: 'There’s the nail that it hangs on.' }, { say: 'The boathouse ax, on its nail. It’s sharp. Mr. Tregar doesn’t hold with things that aren’t.' }], verbs: { take: [{ if: 'ch>=3', say: 'It isn’t there.' }, { say: 'You could. And then there’s the hacksaw; and the file; and the blowlamp; and the sea. You leave it.' }] } },
    bell_b: { room: 'b_gully', name: 'bell', nouns: 'bell, st hasks bell, the bell, tarpaulin, treble', chipLabel: 'The bell', chipCmd: 'examine the bell',
      desc: [
        { if: 'ch>=4', say: 'I CALL THE LIVING. I MOURN THE DEAD. Somebody has given it a wipe.' },
        { if: 'ch>=3 solved:crab', say: 'It hangs as it ought to. When you lay your palm on it, it’s like laying it on a horse.' },
        { if: 'ch>=3', say: 'Down a foot, and jammed hard up against the rock. It wants lifting before it’ll ring: it’s got a whole island for a hand over its mouth.' },
        { do: 'clue:c_bell_b', say: 'You lift a corner of the tarpaulin. Green bronze, as high as your waist; and it’s cold in the way that things are which have been under the sea for forty-two years. I CALL THE LIVING, it says. There’s a small old bite out of the lip, and two small old dents beside it.\nMr. Strake says that the bite’s the founder’s, for the assay. He can’t account for the dents.' }
      ],
      verbs: { ring: [{ if: 'solved:ring_b', say: 'You’ve rung it. It’s still going, a long way down. You can feel it in your teeth.' }, { if: 'ch>=4 !gave_a', say: 'Not yet. {A} first. That’s the order that it came in.' }, { if: 'ch>=4', do: 'puzzle:ring_b' }, { if: 'ch>=3 !solved:crab', say: 'It won’t speak, jammed like that.' }, { if: 'ch>=3', say: 'Not yet.' }, { say: 'It hasn’t a tongue in it. You’re holding that.' }], use: [{ if: 'solved:ring_b', say: 'You’ve rung it. It’s still going, a long way down. You can feel it in your teeth.' }, { if: 'ch>=4 !gave_a', say: 'Not yet. {A} first. That’s the order that it came in.' }, { if: 'ch>=4', do: 'puzzle:ring_b' }, { if: 'ch>=3 solved:crab !hung', do: 'run:hang_clapper' }, { say: 'Not yet.' }], knock: [{ if: 'solved:ring_b', say: 'You’ve rung it. It’s still going, a long way down. You can feel it in your teeth.' }, { if: 'ch>=4 !gave_a', say: 'Not yet. {A} first. That’s the order that it came in.' }, { if: 'ch>=4', do: 'puzzle:ring_b' }, { say: 'It says something short.' }] } },
    strop: { room: 'b_gully', if: 'ch<3', name: 'strop and shackle', nouns: 'strop, shackle, rope, lashing, sling, knot, five hundredweight shackle', chipLabel: 'The strop', chipCmd: 'examine the strop',
      desc: [{ if: 'chg_shackle', say: 'A new rope strop, as thick as your wrist; and under it, your shackle. TEN CWT. That isn’t going to break. The knot in the lanyard has one turn more on it than it needs.' }, { do: 'pset:saw_strop clue:c_knot_b', say: 'A new rope strop, as thick as your wrist, over the hook of the crab; and below it, holding the bell, one shackle. You put your lamp close. It’s stamped 5 CWT.\nIt’s a neat piece of work all the same. Mr. Hale has put a lanyard on the pin, so that it can’t work loose. There’s something funny about the knot. It has one turn too many on it.' }],
      verbs: { use: [{ if: 'has:shackle', do: 'run:fit_shackle' }, { say: 'You’d need a better shackle than that one to put in its place.' }] } },
    lamppost: { room: 'b_gully', name: 'iron post', nouns: 'iron post, post, stanchion, stanchions', desc: [{ if: 'chg_lamp', say: 'Your lamp’s on it. It’s wonderful what a difference it makes to where the edge is.' }, { say: 'Two iron posts, leaded into the rock. There’s a hook on the nearer one, that would take a lamp, if anybody had thought to bring one.' }], verbs: { use: [{ if: 'has:handlamp', do: 'run:hang_lamp' }, { say: 'You’d need a lamp.' }] } },
    crabwinch: { room: 'b_gully', name: 'stores crab', nouns: 'crab, stores crab, winch, old crab, gears, wheels, gear train', chipLabel: 'The crab', chipCmd: 'examine the crab',
      desc: [{ if: 'solved:crab', say: 'It’s wound up six hundredweight with three odd wheels off the floor of the engine room, and it’s ticking to itself, and has a right to.' }, { if: 'ch>=3', do: 'puzzle:crab', say: 'The ax missed the rope the first time, and took the crab. There’s a wheel gone, and two more with no teeth to speak of. But there’s a tray of old ones underneath the bed plate, from some better day.' }, { say: 'The old stores crab: a winch on an iron bed, worked by air from the engine room, with a jib that swings out over the gully. It’s been here for fifty years and has had a good deal more oil than thanks.' }],
      verbs: { use: [{ if: 'ch>=3 !solved:crab', do: 'puzzle:crab' }, { say: 'It’s holding. Leave it be.' }], turn: [{ if: 'ch>=3 !solved:crab', do: 'puzzle:crab' }, { say: 'It’s holding. Leave it be.' }] } },
    // ---------------------------------------------------------------- SKARTH
    chess: { room: 'c_cottage', name: 'chessboard', nouns: 'chess, chessboard, board, game, pieces, chessmen, knight, bishop, rook, pawn, king, queen',
      verbs: { play: CHESS, move: CHESS, go: CHESS, use: CHESS, push: CHESS, take: CHESS, hold: CHESS },
      desc: [{ if: 'ch>=3', say: 'Father Eskil’s about to beat you. You look at it again. He’s been about to beat you since Sunday; and if you moved the knight, he wouldn’t be.' }, { say: 'Father Eskil’s about to beat you. It’s his move. It has been since Sunday. You think that he’s enjoying it too much to finish.' }] },
    almanac: { room: 'c_cottage', name: 'tide almanac', nouns: 'almanac, tide almanac, tide table, calendar, date', chipLabel: 'Almanac', chipCmd: 'read the almanac', desc: [{ do: 'pset:read_alm', say: 'A tide almanac, on a hook by the door, printed in very small type:\n1974. DECEMBER. 31, Tuesday. High 16.48. LOW 23.02, 0.0.\nSomebody’s put a pencil ring around the last figure. You turn back through the year. There isn’t another nought in it.' }] },
    manual: { room: 'c_cottage', name: 'station manual', nouns: 'manual, manuals, station manual, book of manuals, shelf, cold, exposure', chipLabel: 'Station manual', chipCmd: 'read the station manual',
      desc: [{ do: 'pset:read_man', say: 'Volume six, SAFETY AND HEALTH, 1974. It’s the only one with a cracked spine. Under EXPOSURE, printed in a box:\nREMOVE WET CLOTHING. DRY INSULATION, SHARED WITH A SECOND PERSON.\nWARM THE TRUNK, NOT THE LIMBS. WARM SWEET DRINKS, IN SIPS, IF CONSCIOUS.\nKEEP THE CASUALTY TALKING.\nNEVER: ALCOHOL. (Opens the vessels. They feel better, and die.) NEVER: RUBBING, SNOW, OR HEAT TO HANDS AND FEET. (Sends the cold blood to the heart.) NEVER: “LET THEM REST.”' }] },
    fourthfront: { room: 'c_village', name: 'fourth house', nouns: 'fourth house, boards, boarded house, boarded up house, old house', desc: [{ if: 'ch>=3', say: 'A light in the window, behind a blue jug. There are the rust marks still, down the wall, where the nails used to be. You seem to be the only one who can see them.' }, { do: 'pset:saw_boards', say: 'It’s been boarded up since the war, or before it. Halvard says that somebody from the Board of Lights was going to have it, once, when she retired. Some woman. She never came.' }] },
    drawings: { room: 'c_halvard', name: 'Tova’s drawings', proper: true, nouns: 'drawings, tovas drawings, pictures, drawing, wall', chipLabel: 'Tova’s drawings', chipCmd: 'examine tova’s drawings',
      desc: [
        { if: 'ch>=3', say: 'There’s the village, and there’s everybody in front of it, in a row, by size. There’s one right at the end, in a big jacket, smaller than Tova. She has a pencil behind her ear. They both have.' },
        { if: 'ch>=2', say: 'You know these. There’s one from today: the chapel, with its two candles in it. Above them, in yellow, two people with no faces. She’s written underneath, in capitals: KRISTOFFERS PEOPLE.' },
        { say: 'As high as she can reach, in crayon: gulls, boats, the village with everybody in front of it. There’s one from today. It’s the chapel, with a candle in it; and above the candle, in yellow, there’s a person with no face. She’s written underneath, in capitals: KRISTOFFERS PERSON.' }
      ] },
    tidetable: { room: 'c_halvard', name: 'tide table', nouns: 'tide table, tides, table by the door', desc: 'In Halvard’s pencil, underneath: LOWEST OF YEAR 31 DEC ABT 23.00. STAY HOME. And under that, in crayon: WHY.' },
    netknot: { room: 'c_halvard', name: 'heap of net', nouns: 'net, nets, heap of net, netting, needle, mend, knots', chipLabel: 'The mended net', chipCmd: 'examine the net', desc: [{ do: 'pset:saw_net clue:c_knot_c', say: 'Halvard’s nets. You can see where they’ve been mended, and who by. Halvard’s knots are like everybody’s knots. Old Kristoffer’s have one more turn on them than they need.\n@halvard: He won’t be told. He says he doesn’t trust a knot.' }] },
    boardbox: { room: 'c_light', name: 'Board’s tin box', proper: true, nouns: 'box, tin box, boards box, string box, board of lights box, string, long box', chipLabel: 'The Board’s box', chipCmd: 'open the board’s box',
      desc: [{ do: 'run:boardbox' }], verbs: { open: [{ do: 'run:boardbox' }], search: [{ do: 'run:boardbox' }] } },
    cards_c: { room: 'c_light', name: 'game of cards', nouns: 'cards, game, card game, bottle, aquavit', desc: 'They’ve been playing since eight. Neither of them has said anything about the rules in ten years, and you suspect that they’re no longer the same ones.' },
    sampler: { room: 'c_light', if: 'ch>=3', name: 'sampler', nouns: 'sampler, borders, old sampler, embroidery, houses, nine borders', chipLabel: 'The sampler', chipCmd: 'examine the sampler',
      desc: [{ if: 'solved:sampler', say: 'Nine houses, nine borders. AUNE: round waves; three crosses, and a gap; two masts.' }, { do: 'puzzle:sampler', say: 'A square of linen under glass, worked in blue wool, by somebody of ten, in 1874, with her tongue out. THE HOUSES OF SKARTH AND THEIR BORDERS. Every house had its own, to know their drowned by.\n@eskil: My predecessor’s daughter made that. There are nine of them. You could tell whose child it was from across the street.' }],
      verbs: { search: [{ do: 'puzzle:sampler' }], use: [{ do: 'puzzle:sampler' }] } },
    regbook: { room: 'c_light', if: 'ch>=3 !held:register', name: 'church register', nouns: 'register, church register, drowned register, old register, baptisms, old book, church book', chipLabel: 'The old register', chipCmd: 'examine the church register',
      desc: [{ do: 'run:take_register' }], verbs: { take: [{ do: 'run:take_register' }], read: [{ do: 'run:take_register' }], open: [{ do: 'run:take_register' }] } },
    candles: { room: 'c_chapel', if: 'ch<3', name: 'candle', nouns: 'candle, candles, jam jar, jar, altar, slab', chipLabel: 'The candle', chipCmd: 'examine the candle',
      desc: [{ if: 'ch>=2', say: 'Two candles, in two jam jars. He’s lit the one from the other.\n@krist: They’re both her.' }, { if: 'solved:name_k', say: 'A candle in a jam jar. He’s lit one every year since 1937.' }, { do: 'puzzle:name_k', say: 'A candle in a jam jar. He lights one every year, on this night. Everybody knows that. Nobody knows who it’s for.\nHe’s saying it now, under his breath. You lean closer. He stops.' }] },
    hookwall: { room: 'c_chapel', name: 'font', nouns: 'font, water, basin', desc: 'The font. There’s ice on it as thick as a plate. The last baby that was done in here had it over with under somebody’s umbrella.' },
    stone81: { room: 'c_harbor', name: 'tall stone', nouns: 'stone, tall stone, memorial, names, 81 souls', chipLabel: 'The stone', chipCmd: 'read the stone',
      desc: [{ do: 'pset:saw_stone clue:stone81', say: 'A tall gray stone, on the shingle, with its face to the water. It’s carved: SKARTH. 3 JAN 1881. 81 SOULS. There were names once. The wind’s had those. Father Eskil knows twelve of them by heart, and is ashamed of it.' }] },
    wreckboat: { room: 'c_harbor', name: 'old boat', nouns: 'boat, old boat, grass', desc: 'It’s been there since before anybody, and it has grass in it. Somebody small has put a cushion in it too.' },
    bell_c: { room: 'c_street', name: 'bell', nouns: 'bell, the bell, sunken bell, tenders bell', chipLabel: 'The bell', chipCmd: 'examine the bell',
      desc: [
        { if: 'solved:ring_c', say: 'It has all its pieces.' },
        { if: 'ch>=4', say: 'It’s stopped dripping. You can see stars in it.' },
        { if: 'hooked', say: 'I CALL THE LIVING, it says, under the weed. It answered like a bell with a cold. It’ll do better when it’s dry.' },
        { do: 'pset:saw_bell_c', say: 'It went down on the bar with the Board’s tender, on the third of January, 1937, on its way to a light that had been asking for one for fifty-six years. And the sea brought it up here to the door. It’s green and black, and weed hangs off it like hair. A bite’s gone out of the lip that you could put your fist in. You don’t need to try the lump in it, and you do; and it fits.\nYou can’t reach it from here. There’s a pool around it, and you don’t like the look of the pool. Something with a long handle…' }
      ],
      verbs: { ring: [{ if: 'solved:ring_c', say: 'You’ve rung it. It’s still going, a long way down. You can feel it in your teeth.' }, { if: 'ch>=4 !old_gone', say: 'Not yet. It isn’t your turn; and there’s somebody up in the fourth house who’d like a word with you first.' }, { if: 'ch>=4', do: 'puzzle:ring_c' }, { if: 'has:boathook !hooked', do: 'run:hook_bell' }, { say: 'You can’t reach it. There’s a pool around it. You’d want something with a long handle.' }], use: [{ if: 'solved:ring_c', say: 'You’ve rung it. It’s still going, a long way down. You can feel it in your teeth.' }, { if: 'ch>=4 !old_gone', say: 'Not yet. It isn’t your turn; and there’s somebody up in the fourth house who’d like a word with you first.' }, { if: 'ch>=4', do: 'puzzle:ring_c' }, { if: 'has:boathook !hooked', do: 'run:hook_bell' }, { say: 'You can’t reach it.' }], knock: [{ if: 'solved:ring_c', say: 'You’ve rung it. It’s still going, a long way down. You can feel it in your teeth.' }, { if: 'ch>=4 !old_gone', say: 'Not yet. It isn’t your turn; and there’s somebody up in the fourth house who’d like a word with you first.' }, { if: 'ch>=4', do: 'puzzle:ring_c' }, { if: 'has:boathook !hooked', do: 'run:hook_bell' }, { say: 'You can’t reach it.' }] } },
    doorstep: { room: 'c_street', name: 'doorsteps', nouns: 'doorstep, doorsteps, step, hearth, hearths, houses', desc: [{ if: 'solved:sampler', say: 'Each of them has its border cut in the edge, to know the house by in the dark. Third on the left: round waves; three crosses, and a gap. And two masts. You stand on it for a moment. It’s worn in the middle. You could stand a cradle there, out of the draft.' }, { say: 'A dozen of them, worn in the middle. There’s a pattern cut in the edge of every one, and no two are the same.' }] },
    ledgerwall: { room: 'c_house', name: 'wall of ledgers', nouns: 'ledgers, wall of ledgers, wall, books, shelves', desc: 'They start low down, by the door, with a row of penny exercise books. 1893. Then it’s eels, for years. Then there’s the Board’s gray cloth; and then, from 1946, whatever the shop at Ostra had. She’s never missed a day. There’s a gap, where the green one goes.' },
    sill_c: { room: 'c_house', name: 'window sill', nouns: 'window sill, sill, blue jug, jug, window', desc: [{ if: 'stone_back', say: 'A blue jug, a candle, and a flint with a hole worn through it, on a loop of string that’s been changed a good many times. She’s had that since she was twelve. She gave it away for a week, once.' }, { say: 'A blue jug, a candle, and a line of salt as straight as a ruled margin.\n@oldtansy: I don’t believe in it. I’d only rather not find out.' }] },
    letterbox: { room: 'c_house', name: 'box with letters', nouns: 'box, lock, box with letters, letter lock, wooden box, locked box, her box', chipLabel: 'Her box', chipCmd: 'open her box',
      desc: [{ if: 'solved:box', say: 'It’s open. It was an orange box, once.' }, { do: 'puzzle:box', say: 'It was an orange box, once. Somebody has put hinges on it, and a brass lock that opens to letters instead of a key.\n@oldtansy: I know what it opens to. I’d like to hear *you* say it. Then I’ll know that you’ve been listening.' }],
      verbs: { open: [{ if: 'solved:box', say: 'It’s open.' }, { do: 'puzzle:box' }], unlock: [{ do: 'puzzle:box' }], use: [{ do: 'puzzle:box' }] } }
  };

  // ================================================================ PEOPLE
  var WARM = [{ if: '!saved_a !solved:warm', do: 'puzzle:warm' }, { say: 'She says she’s boiling.' }];
  S.npcs = {
    // ---------------------------------------------------------------- HASK, 1893
    dorcas: {
      name: 'Dorcas Hobb', title: 'who keeps the Bittern', art: 'dorcas', nouns: 'dorcas, mrs hobb, hobb, landlady, innkeeper, dorcas hobb',
      about: { age: '50', role: 'landlady of the Bittern', where: 'Hask, 1893' },
      desc: 'Fifty, broad, in a man’s waistcoat, with a horn spoon through the buttonhole and her sleeves pushed up for whatever’s coming. She was twenty-five the night of the flood. She has never said one word about it, and has never once let a fire go out since.',
      loc: [{ if: 'ch>=4', room: 'a_nave' }, { room: 'a_inn' }],
      greet: [
        { if: 'ch=0', say: '@dorcas: Everybody’s over the way, getting saved. I’ve stopped behind for the fire. Somebody has to.\nShe looks at you again.\n@dorcas: You’ve a face on you like a wet Friday. What’s in your hand?' },
        { if: 'ch=1 kit_told !told_parish', say: '@dorcas: Well? What did the boy say?\nYou tell her. She has her shawl on before you’ve got to the end of it; and then she stops, with her hand on the bolt.\n@dorcas: It’ll have to be you. They’ll only say, Dorcas is on about her salt again. You’ve got a paper. You go in there and you stop them singing. (*Open the north door*.)' },
        { if: 'ch=1 told_parish', say: '@dorcas: They’ll be till morning, getting through that. I know what that ice is. Have you a light? Have you something hot? Then what are you stood there for?' },
        { if: 'ch=1', say: '@dorcas: If you’re after Tansy, she’ll be up in the warm somewhere with that book. She’s not had her supper. That’s not like her.\nShe looks over at the stool; and then she goes on looking at it.' },
        { if: 'ch=2', say: '@dorcas: I’ve had her in the tub, and I’ve had her out of it. She’s to have eel broth, on the hour. She’s told me twice how many spoons there are in a pint.\nShe’s got her back to you. She’s wiping down a table that’s clean.' },
        { if: 'ch=3', say: '@dorcas: Tobit’s been up. He stood there at the end of the bed. He never said anything, and she never said anything. Then she told him that it was forty-one eels; and he said forty. And he went down again and out at the back, and I don’t believe he touched one stair.' },
        { say: '@dorcas: I’ve not set foot in here since the fourteenth of March, 1868. I was married in here. Hold that lamp up.' }
      ],
      topics: {
        tansy: { label: 'Tansy', nouns: 'tansy, girl, child, the girl, stool, where is tansy, missing',
          rules: [
            { if: 'ch=0', say: '@dorcas: She’s about. She’s been asleep on my settle since Christmas; she doesn’t take up any more room than a cat. She does the book at the weir for Tobit, and it’s the first time there’s been sense in it. She’s asked me four times what day you’d come.' },
            { if: 'ch=1 !asked_d', do: 'set:asked_d pset:saw_stool', say: '@dorcas: I thought she was up with *you*.\nNeither of you says anything for a moment.\n@dorcas: She’s not in there singing. She’d no more sit in a chapel than a cat would. And that’s today’s page she’s left open, and she’s never in her life gone off and left that book. Read me that. Read me what it says.' },
            { if: 'ch=1', say: '@dorcas: “There is always a reason.” That’s her all over. You find that carter’s boy. He’s with the horse.' },
            { if: 'ch<4', say: '@dorcas: She’ll do. She’s got hair like a wet hen, and she’s cross. When they’re cross, they’ll do.' },
            { say: '@dorcas: I’ll say it now, in here, where I can be held to it. She’ll not want for anything. There.' }
          ] },
        lantern: { label: 'A lantern', nouns: 'lantern, light, lamp, a light', if: 'ch>=1 ch<4 !held:lantern', do: 'give:lantern sfx:pickup', say: '@dorcas: On the hook. Take the big one. And mind that ring on the top of it, it swings; I’ve had it catch me under the ear.\nYou take it. It has a horn window, a fat candle, and an iron ring to carry it by.' },
        hot: { label: 'Something hot', nouns: 'something hot, tea, hot drink, drink, can, broth', if: 'kit_told !held:can !saved_a',
          do: 'give:can sfx:pickup', say: '@dorcas: I’ve one on the hob.\nShe fills a tin can, and puts in sugar with her hand, a fistful and then another; and jams the lid on, and pulls one of her own stockings over the lot.\n@dorcas: And there’s brandy. And when you’ve got her, you rub her with snow. Hard. That’s what my mother did.' },
        garrow: { label: 'Mr. Garrow', nouns: 'garrow, mr garrow, dealer, him, that man',
          rules: [
            { if: 'garrow_shut', say: '@dorcas: There’s beetles in there. I only mention it.' },
            { if: 'ch=2', do: 'pset:pan clue:c_pan', say: '@dorcas: Three and fourpence he gave me for my copper pan. “Fair prices.” My mother’s pan. He had it on that hook thing of his, and he had his thumb on it. And then he writes it down in his little book, and he lets me look, because he knows I can’t read it.\n@dorcas: It’s letters. “Money talks, missus.” Well, it’s never said anything to me.' },
            { say: '@dorcas: He wipes his mouth after he’s paid you. Have you noticed that? He was round the whole parish this morning, buying up candlesticks. Half a crown he gave poor Tobit, for Mary’s.' }
          ] },
        kit: { label: 'Kit Marrow', nouns: 'kit, kit marrow, boy, carters boy, carriers boy', if: 'ch>=1',
          rules: [{ if: 'kit_told', say: '@dorcas: He’ll be halfway to Wendmouth. He’s fourteen. Mind you, I’ve known them be worse at forty.' }, { say: '@dorcas: The carrier’s lad. He’s had the cart out for that dealer. He was in here at six for a warm, and he was wet to the waist, and wouldn’t say. I thought he’d been at the eels.' }] },
        wheels: { label: 'Which wheel is which', nouns: 'wheel, wheels, which wheel, weir, names, name plates, paddles, sluices', if: 'told_parish !solved:weir',
          say: '@dorcas: Lord, I don’t know. It’s his weir. He’s had all the names down off it. And he’s a mile round the far side with an ax.\n@dorcas: *She* knows. She’s got a rhyme for it. She’ll say it to anybody who stands still. I never listened.' },
        flood: { label: 'The flood', nouns: 'flood, the water, sixty-eight, 1868, church', say: '@dorcas: You know all about that that you need to. You wrote it down.' },
        mary: { label: 'Mary Loam', nouns: 'mary, mary loam, annis, annis loam, tobits wife', hidden: true, say: '@dorcas: Tobit’s wife. And Annis, that was nine. They were up that tower, with the rest.\nShe wipes a place on the counter that was clean.\n@dorcas: He still buys three herrings of a Friday. He says that the man can’t count.' },
        voices: { label: 'What’s in your hand', nouns: 'chip, voices, voice, hand, bronze, bell in my hand', hidden: true, say: 'You show her the chip. You tell her, more or less. She looks at it, and doesn’t touch it. Then she reaches past you for the jar, and puts a pinch of salt in your coat pocket.\n@dorcas: I don’t say that I believe it. Ask them if they’re warm enough.' }
      },
      unknown: [{ say: '@dorcas: I couldn’t tell you. And if I could I’d want to know who was asking.' }],
      bye: [{ say: '@dorcas: Shut the door.' }]
    },
    garrow: {
      name: 'Mr. Garrow', proper: true, title: 'dealer in old metals', art: 'kn_garrow', nouns: 'garrow, mr garrow, dealer, stout man, scrap dealer, metal dealer',
      about: { age: '55', role: 'dealer in old metals', where: 'Hask, 1893, until the bell’s paid for' },
      desc: 'A round, comfortable man of fifty-five, with a kind face, three rings, and a folding brass steelyard hanging from his waistcoat where another man would have a watch. He looks at you exactly as he looks at the fire irons. He isn’t rude about it. He’s only seeing what you’d fetch.',
      loc: [{ if: 'garrow_shut', room: null }, { room: 'a_inn' }],
      greet: [
        { if: 'ch>=2 solved:daybook', say: '@garrow: Sit down, sit down. You look as if you’d lost a shilling.' },
        { if: 'ch>=2', say: '@garrow: I hear there’s been a happy outcome. Nobody gladder than me. I’ve children.\nHe thinks about it.\n@garrow: I’ve had children.' },
        { if: 'told_parish', say: '@garrow: Terrible thing. Terrible. I’d be out there myself, with my chest.' },
        { say: '@garrow: Ah. The Court. I’d get up, but I’ve just got the chair right. Garrow, old metals. It’ll be me that’s moving your little bell for you, if the Board of Lights ever sends the money. Six hundredweight, they say. Everything’s a weight to me. You’re about a hundred and forty pounds.' }
      ],
      topics: {
        bell: { label: 'The bell', nouns: 'bell, treble, little bell, church bell', rules: [
          { if: 'clue:c_hammers', say: '@garrow: Hammers? For the *ice*. You’ve a suspicious mind. It’s a wonder they don’t pay you more.' },
          { say: '@garrow: Four parts copper and one part tin. Ninepence a pound, whole. But who wants a whole one? There’s a lot of sentiment in a whole one. You can’t get it on the cart, for a start.\nHe smiles at you.\n@garrow: I’m only thinking out loud.' }] },
        tansy: { label: 'Tansy', nouns: 'tansy, girl, child, the girl', if: 'ch>=1', rules: [
          { if: 'ch>=2', say: '@garrow: There, now. And all that fuss.' },
          { do: 'pset:what_girl', lie: 'girl', tell: 'He doesn’t look at you to say it. He looks at the clock.', say: '@garrow: What girl?' }] },
        kit: { label: 'The boy Kit', nouns: 'kit, boy, kit marrow, the boy, carters boy', if: 'ch>=1', rules: [
          { if: 'solved:daybook', do: 'run:shut_garrow' },
          { if: 'ch>=2', say: '@garrow: Gone, has he? Well, they do. I’d paid him up to date.' },
          { say: '@garrow: Minding the horse. He’s a good enough boy. He’s slow. He’ll stand out there all night if nobody tells him different.' }] },
        daybook: { label: 'His little book', nouns: 'book, little book, day-book, daybook, accounts, prices, money talks', if: 'ch>=2', rules: [
          { if: 'held:daybook', say: '@garrow: You go on, you have a read of it. I’ve had magistrates look at that book.' },
          { do: 'give:daybook sfx:page', say: '@garrow: This? Help yourself. I’m an open book. I show it to everybody: it makes a good impression.\nHe leans back, and folds his hands on the steelyard, and watches you open it.\n@garrow: The prices I keep to myself. That’s only business. There’s ten letters in it, and no two alike; and nobody’s ever got it yet, and I’ve told them to their faces. Money talks.' }] },
        children: { label: 'His children', nouns: 'children, family, wife', if: 'ch>=2', say: '@garrow: They didn’t come to anything.' },
        shilling: { label: 'Twenty to seven', nouns: 'twenty to seven, shilling, tongue, his tongue, 6.40, sluice, five shillings', if: 'solved:daybook', do: 'run:shut_garrow' }
      },
      shows: { daybook: [{ if: 'solved:daybook', do: 'run:shut_garrow' }, { say: '@garrow: Lovely hand, isn’t it?' }] },
      unknown: [{ say: '@garrow: What would it be worth to you?' }],
      bye: [{ say: '@garrow: Mind how you go. It’s a bad night for it.' }]
    },
    kit: {
      name: 'Kit Marrow', title: 'the carrier’s boy', art: 'kn_kit', nouns: 'kit, kit marrow, boy, carriers boy, carters boy',
      about: { age: '14', role: 'minds the carrier’s horse', where: 'Hask, 1893' },
      desc: 'Fourteen, long in the arms, in a coat that was his father’s. He’s wet to the waist, and it’s freezing on him. There’s a cut through his left eyebrow, and it’s bled down and been wiped and bled again. He’s tied the horse to the milestone, and he’s checking the knot. He’s checked it a good few times. You can tell, because he’s put another turn on it every time.',
      loc: [{ if: 'ch=1 !kit_told', room: 'a_causeway' }, { room: null }],
      greet: [
        { if: 'meseen:a_reeds', say: 'He stands up when he sees your light, and sits down again when he sees that it’s only you.\n@kit: I’ve not touched anything.' },
        { say: 'He stands up when he sees your light, and sits down again when he sees who’s carrying it.\n@kit: I’m minding the horse.' }
      ],
      topics: {
        wet: { label: 'Why he’s wet', nouns: 'wet, water, dyke, ice, clothes', lie: 'dyke', tell: 'He’s looking over your shoulder when he says it: east, out over the ice, at nothing.', say: '@kit: Fell in the dyke.' },
        head: { label: 'His forehead', nouns: 'forehead, eyebrow, cut, blood, head, eye', do: 'clue:c_scar', say: '@kit: Walked into something.\nHe puts his hand in his pocket, and holds on to whatever’s in there.\n@kit: It was only little. It was thrown.' },
        knot: { label: 'That knot', nouns: 'knot, rope, horse, turns', do: 'clue:c_knot_a', say: 'You say that it’s only a horse. You could hold a ship with that.\n@kit: My dad says over, under, and through. I always put another turn on. I don’t trust a knot.' },
        garrow: { label: 'Mr. Garrow', nouns: 'garrow, mr garrow, master, dealer', say: '@kit: He’s all right. He’s never hit me. He just looks at you, and then he says how much.' },
        tansy: { label: 'Tansy', nouns: 'tansy, girl, the girl, she', rules: [
          { if: 'has:weirbook|me.read_weir', do: 'run:kit_breaks' },
          { say: 'You’d have said that he couldn’t go any whiter.\n@kit: Who?\nHe’s no good at it. He’s had no practice. But he’s got his mouth shut, and he’ll keep it shut; unless you’ve something to put in front of him.' }] }
      },
      shows: { weirbook: [{ do: 'run:kit_breaks' }], '*': [{ say: '@kit: I don’t know anything about that.\nThat, you think, is true.' }] },
      unknown: [{ say: '@kit: I don’t know. I only do the horse.' }],
      bye: [{ say: 'He doesn’t say anything. He checks the knot.' }]
    },
    tansy: {
      name: 'Tansy', title: 'who keeps the book at the weir', art: 'tansy', nouns: 'tansy, girl, child, the girl, her',
      about: { age: '12, near enough', role: 'keeps the book at the weir', where: 'Hask, 1893' },
      desc: [
        { if: 'ch>=4', say: 'She’s in two shawls, a Court boot and a wellington, and she’s got a hot stone in each fist. All you can see is a nose. She’s standing with her feet in the exact places where she wants them.' },
        { if: 'saved_a', say: 'Twelve, or near enough; chopped hair, standing up with soap. She’s pink. You hadn’t known what color she was. She’s got a slate on her knees, and is ruling it down the middle.' },
        { say: 'Twelve, or near enough; chopped hair, with ice in it. Her lips are the wrong color. She’s holding on to the rope as if it were somebody’s hand. She’s lost a shoe.\nIt’s her eyes that you don’t like. They’re very calm.' }
      ],
      loc: [{ if: 'ch>=5', room: null }, { if: 'ch=4', room: 'a_nave' }, { if: 'ch>=2', room: 'a_room' }, { room: 'a_tower' }],
      talk: { if: 'solved:warm|ch>=2', no: [{ say: '@tansy: I can’t talk now. I’m counting.\nShe isn’t shivering as hard as she was. You’d thought that was a good sign. Somebody in your hand may know better.', do: 'puzzle:warm' }] },
      greet: [
        { if: 'ch=2', say: '@tansy: You lost your boots. I’ve put them down.\nShe shows you the slate. It says OWED at the top, on the left; and on the right it says PAID, and there’s nothing under that.' },
        { if: 'ch=3', say: '@tansy: Did it come out? The one on the rock? Did she fall off?\nYou tell her that nobody fell off. She nods, and puts a tick.' },
        { if: 'ch>=4', say: '@tansy: Is it time?' },
        { say: '@tansy: Four hundred and twelve.' }
      ],
      topics: {
        thrown: { label: 'What she threw at him', nouns: 'threw, throw, thrown, nine, number, figure, six, hymn board, what you threw', if: 'ch>=2',
          rules: [{ do: 'pset:heard_nine clue:c_threw', say: '@tansy: I told him to come back. I told him for about ten minutes. And then I said I’d throw something, and he said I wouldn’t. So I did.\n@tansy: It was off the hymn board. It was the nearest. It got him just here.\nShe puts a finger through her own left eyebrow.\n@tansy: He bled. I didn’t mean him to bleed. It was the nine.' }] },
        kit: { label: 'Kit Marrow', nouns: 'kit, kit marrow, boy, him', if: 'ch>=2', say: '@tansy: He’s not bad. He’s only stupid. He does what the last person told him.\n@tansy: I said the river gate was up. I said the tide’d turn, and it’d come in at the river gate. And I told him the rhyme, so he’d know which one to shut; I said it three times. And he said, which one’s first again? And then the water was at the door, and he ran.\nShe rules another line.\n@tansy: I’m not cross. Somebody ought to tell him that I got down.' },
        bell: { label: 'Why she climbed on the bell', nouns: 'bell, treble, climbed, hammers, why, break', if: 'ch>=2', say: '@tansy: They’d got hammers. He was going to break it up, and sell it by the pound, and say that the flood did it.\n@tansy: So I sat on it. You can’t hit a thing that’s got somebody sitting on it. I worked that out.\nShe considers this.\n@tansy: I hadn’t worked out the next bit.' },
        box: { label: 'Her box', nouns: 'box, her box, orange box, shawl, gray shawl', if: 'ch>=3', rules: [{ if: 'held:shawl', say: '@tansy: It’s got a boat on it. I’ve always had that. I don’t know whose it is.' }, { do: 'run:shawl_out' }] },
        ditch: { label: 'Where she came from', nouns: 'ditch, where from, came from, born, mother, family, name, birthday, workhouse', if: 'ch>=2', rules: [
          { if: 'solved:register', say: 'You tell her. You say it twice, because you aren’t sure that you’re saying it right: *Sunniva*. Sunniva Aune.\nShe tries it. She says it to the slate, and to the candle.\n@tansy: It’s a bit much. Can I keep the other one for everyday?' },
          { say: '@tansy: There was a cart. And a woman, and a lot of shouting; and then there was the ditch, and the snow. I was born in a ditch when I was six. That’s what I always say. He said I could have half of his birthday, and I did; but he’s dead, so I don’t know if I still can.\n@tansy: The shawl’s from before. I don’t know anything from before.' }] },
        tonight: { label: 'What’s going to happen', nouns: 'tonight, midnight, happen, fifty-five, rock, future, told, later, what will happen, keeper', if: 'ch>=2', rules: [
          { if: 'told_her', say: '@tansy: I’m to go up on a rock when I’m fifty-five, and have a cup of tea with a keeper, and mind where I stand. I’ve written it down. I’d have remembered.' },
          { do: 'set:told_her clue:c_told', say: 'You hadn’t meant to. But she’s looking at you; and it’s late; and it’s her, after all, that it’s about.\nSo you tell her. There’s a rock, with a light on it. It’ll be a New Year’s Eve, forty-three years off. There’ll be a young keeper there, holding a bell’s clapper, who’ll have a face like a plate. And there’s somebody with a rope.\nShe asks very good questions. She asks how you spell Fennick.\n@tansy: And do I go?\nYou say that you’d much rather she didn’t.\n@tansy: But I heard it, you said. It rang for it. So somebody was there.\nShe writes it on the slate; and then, in her own good time, underlines it.\n@tansy: You can’t leave a column open.' }] },
        hole: { label: 'The stone with the hole', nouns: 'stone, hagstone, hag-stone, hole, flint', if: 'has:hagstone ch>=2', say: '@tansy: You’ve still got it. Did you see anything?\n(You could *give the stone to Tansy*. It was only ever a loan.)' },
        chip: { label: 'The chip', nouns: 'chip, bronze, voices, voice, hand', if: 'ch>=2', rules: [{ if: 'ch>=4', say: '@tansy: I’ll need that. I heard her say so; she’s got it on.\n(When you’ve rung, and when you’ve said whatever you’ve got to say, *give the chip to Tansy*.)' }, { say: 'You let her hold it to her ear.\n@tansy: There’s two of them. One’s got a kettle. And one of them’s by the sea and hasn’t got anybody.\nShe gives it back to you, quite carefully.\n@tansy: You’d better say something to that one.' }] }
      },
      gives: {
        medal: [{ if: 'ch>=2 !med_given', do: 'run:give_medal' }, { say: '@tansy: I’ve got one.' }],
        hagstone: [{ if: 'ch>=2', do: 'run:give_stone' }, { say: '@tansy: Later.' }],
        chip: [{ if: 'ch>=4 solved:ring_a', do: 'run:give_chip' }, { if: 'ch>=4', say: '@tansy: You’ve got to ring it first.' }, { say: '@tansy: Not yet. You’re still talking.' }],
        can: [{ if: '!saved_a', do: 'puzzle:warm' }]
      },
      shows: { medal: [{ say: '@tansy: That’s his. He’ll want that.\nShe holds out her hand for it. (You could *give the medal to Tansy*.)' }], shawl: [{ say: '@tansy: That’s mine.' }], faculty: [{ say: 'She reads it, all the way through, with her finger.\n@tansy: “Forfeit” isn’t in it. They usually like a forfeit.' }], '*': [{ say: '@tansy: What’s that for?' }] },
      verbs: { warm: WARM, wrap: WARM, cover: WARM, carry: [{ if: '!saved_a !solved:warm', do: 'puzzle:warm' }, { say: 'She says that she can walk.' }], help: [{ if: '!saved_a !solved:warm', do: 'puzzle:warm' }, { say: '@tansy: I can do it.' }], hug: [{ if: '!saved_a', do: 'puzzle:warm' }, { say: 'She puts up with it, with her arms at her sides, for about as long as it takes to count to four. Then she puts her head down on your shoulder; only the weight of it, only for a moment.' }], take: [{ if: 'saved_a', say: 'You already have.' }, { say: 'Not like that. Not down that stair; she’d go out like a candle. Get her warm first.', do: 'puzzle:warm' }], wake: [{ if: '!saved_a', do: 'puzzle:warm' }, { say: 'She’s awake.' }] },
      unknown: [{ say: '@tansy: I don’t know. I’ll put it down, and find out.' }],
      bye: [{ if: 'ch>=2', say: '@tansy: Mind the boards. They’re wet.' }, { say: '@tansy: Four hundred and thirteen.' }]
    },
    tobit: {
      name: 'Tobit Loam', title: 'who has the weir', art: 'tobit', nouns: 'tobit, tobit loam, loam, mr loam, eel-man, eel man',
      about: { age: 'about 60', role: 'eel-man, and keeper of the weir', where: 'Hask, 1893' },
      desc: 'Sixty, and made of string and weather, with a mustache that the ice has got into. He’s cut a hundred yards of channel tonight with an ax, and found when he got there that somebody had let the water out from under him. He hasn’t said anything about it. He keeps looking at your hands.',
      loc: [{ if: 'ch>=5', room: null }, { if: 'ch=4', room: 'a_nave' }, { if: 'ch=3', room: 'a_reeds' }, { room: null }],
      greet: [
        { if: 'ch=3', say: 'He’s got the punt on its side and is tacking lead over the hole in it, by feel, in the dark.\n@tobit: Seven, nine, two, none, and four.\nHe drives another nail.\n@tobit: I’ve been at that weir for twenty years. I’d have said it couldn’t be held down against a tide, not by God. Seven, nine, two, none, and four. Who told you that?\nYou could say: you did. The day after tomorrow.' },
        { say: '@tobit: Mind the boards. They’re wet.' }
      ],
      topics: {
        pews: { label: 'The pews on the bell', nouns: 'pews, bell, treble, free the bell, clear', if: 'ch=3', say: '@tobit: I’ll be a quarter of an hour with this. You go on ahead, while the road’s dry, and get them pews back from that bell. Don’t lift. They slide. It’s the long one across the door that’s the trouble; it always was.\n@tobit: My Annis sat in that one. She used to kick it.' },
        tansy: { label: 'Tansy', nouns: 'tansy, girl, child, her', say: 'He holds a nail up to the sky to see if it’s straight.\n@tobit: She says it’s forty-one. I say that one was a stick.\nHe knocks the nail in.\n@tobit: I’ll give her the stick.' },
        annis: { label: 'Annis', nouns: 'annis, mary, wife, daughter, his family', hidden: true, say: '@tobit: Nine, she was. She’d be thirty-four. I do the sum every year, about now. It always comes out.' },
        midnight: { label: 'Midnight', nouns: 'midnight, tonight, ring, water, tide', say: '@tobit: You want to take that child back over there, in the dark. On a flood tide. In a punt that I’ve mended with a tea chest. To ring a bell.\nHe looks at the punt for a bit.\n@tobit: Well. Nobody went out to ring for mine.' }
      },
      gives: {}, unknown: [{ say: '@tobit: I couldn’t say. I only know eels.' }], bye: [{ say: 'He nods, with nails in his mouth.' }]
    },
    // ---------------------------------------------------------------- FENNICK ROCK, 1936
    amos: {
      name: 'Amos Tregar', title: 'the principal keeper', art: 'amos', nouns: 'amos, mr tregar, tregar, principal keeper, principal, amos tregar',
      about: { age: '58', role: 'principal keeper', where: 'Fennick Rock, 1936' },
      desc: 'Fifty-eight, short and square, with a beard like a clipped hedge, and a stick, since October. He’s been twenty-five years on this rock. He’s watching the clockwork as other men watch a fire.',
      loc: [{ room: 'b_watch' }],
      greet: [
        { if: 'ch>=4', say: 'He doesn’t turn round.\n@amos: I’ve opened the window. I’ve no idea why. It’ll go in the log as airing.' },
        { if: 'ch=3', say: '@amos: I’ve put: “23.09, loud noise, gully.” I’ve put: “Seen to.” Is there any more that I want to know?\nHe looks at you for a good while.\n@amos: No. I didn’t think so.' },
        { if: 'ch=2', say: '@amos: Is our Inspector comfortable? She’s found ninepence. In the lamp oil. I’ve been looking for that ninepence since 1929.' },
        { say: '@amos: You’ve no need to come up. I’ve the watch till one. What is it? You look as if you’d trodden on a stair that wasn’t there.' }
      ],
      topics: {
        bell: { label: 'The bell in the gully', nouns: 'bell, gully, crab, stores boat, lost', say: '@amos: Twenty-five years I’ve walked past that gully, and nobody ever told me there was a bell in it. The man before me never said. He’d have had it from the man before him.\n@amos: That’s what a log’s for. You’re not writing it for the Board. You’re writing it for some young fellow you’ve never met, that’s got to stand where you’re standing.' },
        ring: { label: 'Did he hear a bell', nouns: 'nine oclock, hear, heard, ring, rang, noise', if: 'ch<2', say: '@amos: When?\nHe takes it seriously. He takes everything seriously.\n@amos: No. And I’d have heard. There’s nothing on Fennick to ring, bar the one on the message line, and that goes *ting*.' },
        hale: { label: 'Mr. Hale', nouns: 'hale, mr hale, boatswain, bosun', say: '@amos: He’s a good seaman. He ties a thing as if it’d insulted him. He’s off the Saltby tender these twenty years, and she’ll be laying off some hands. Nobody waiting for him, he says.\n@amos: He’s never been easy about that bell. He went round it on Tuesday as you’d go round a horse that had kicked you.' },
        loam: { label: 'Miss Loam', nouns: 'loam, miss loam, inspector, her, woman', if: 'ch>=2', say: '@amos: The Board’s own Inspector of Accounts. Thirty years. They say that there’s a harbor master in Wick who emigrated.\n@amos: She asked could she come out with the tender. For a bell. I said, in this weather? She said that it was in her diary.' },
        strake: { label: 'Mr. Strake', nouns: 'strake, mr strake, antiquary, bell man', say: '@amos: He whispers. I thought that it was me.' },
        tonight: { label: 'Where he’ll be tonight', nouns: 'tonight, where, ten to eleven, eleven, later, midnight, watch', if: 'ch>=2', do: 'pset:plan_amos', say: '@amos: Here. Where else would I be? By myself, with the stool and the weight, till one in the morning. If I want anything I’ll put it in the bag and let down the line.' },
        knife: { label: 'His knife', nouns: 'knife, knives, borrow', if: 'ch>=2 !held:knives !chg_knives', rules: [{ if: 'me.kn_hale me.kn_strake', do: 'run:all_knives', say: '@amos: What do you want *that* for? I’ve had that since the North Stack.\nHe gives it to you all the same, handle first.' }, { do: 'pset:kn_amos', say: '@amos: What do you want *that* for? I’ve had that since the North Stack.\nHe gives it to you all the same, handle first, with a cork on the point.' }] },
        wick: { label: 'The harbor master', nouns: 'wick, harbor master, harbormaster', hidden: true, say: '@amos: He’d the lamp oil down in one book, and his sister’s hotel in another. She asked to see both. That’s all she said, they say. “Both, please.”' },
        skarth: { label: 'Skarth', nouns: 'skarth, north, bells new home', say: '@amos: It’s about as far north as you can go and still be wet. They’ve a light there, and no bell. They lost a village. The Board’s been minded to let them have one since 1881.' },
        light: { label: 'Keeping a light', nouns: 'light, lens, keeping, keeper, job, why', say: '@amos: You’ll never meet one of them. You’ll never know who it was. That’s not a thing that’s *wrong* with it. That’s the job.' }
      },
      unknown: [{ say: '@amos: I don’t know. So it won’t be in the log.' }], bye: [{ say: '@amos: Mind the third step. It’s wet.' }]
    },
    hale: {
      name: 'Mr. Hale', proper: true, title: 'boatswain of the tender', art: 'kn_hale', nouns: 'hale, mr hale, boatswain, bosun, bos’n, sailor',
      about: { age: '57', role: 'boatswain of the Board’s tender', where: 'Fennick Rock, 1936, until the morning' },
      desc: [
        { if: 'ch>=3', say: 'Fifty-seven, long in the arms, with a scar through his left eyebrow. You’ve never seen him with his hat off. He looks about fourteen.' },
        { say: 'Fifty-seven, long in the arms, and gone gray all at once, by the look of it, rather a long time ago. There’s an old scar that goes straight up through the left eyebrow. He’s very good at his work, and he doesn’t look at you. He’s looking past you, up the steps, toward the gully.' }
      ],
      loc: [{ if: 'ch>=5', room: null }, { if: 'ch=4', room: 'b_gully' }, { if: 'ch=3', room: 'b_kitchen' }, { if: 'solved:inquest', room: 'b_gully' }, { room: 'b_landing' }],
      talk: { if: '!solved:inquest|ch>=3', no: [{ do: 'run:at_gully' }] },
      greet: [
        { if: 'ch>=4', say: '@hale: I’ll hold the lamp. I’m all right, holding a lamp.' },
        { if: 'ch=3', say: '@hale: She was there the whole time. She’s been *alive* the whole time. She says that she looked me up, in 1911. She says my name was on a pay sheet and she didn’t like to trouble me.' },
        { if: 'ch=2', say: '@hale: Evening. I was only looking at the weather.\nThe weather’s on the other side of him.' },
        { say: '@hale: She’ll be off in the morning, if it moderates. I’ve done my part. I hung it. It’ll hold.\nYou hadn’t asked.' }
      ],
      topics: {
        bell: { label: 'The bell', nouns: 'bell, gully, strop, lifting', rules: [
          { if: 'ch>=3', say: '@hale: I only wanted it gone. I thought, if it’s at the bottom of the sea then I never did it. It’s never worked yet.' },
          { do: 'pset:hale_bell', say: '@hale: I’ve never liked it. Some things, they want to be left where they’re put.\nHe spits, neatly, downwind.\n@hale: It’s only a bell.' }] },
        scar: { label: 'His scar', nouns: 'scar, eyebrow, cut, forehead', rules: [{ if: 'ch>=3', say: '@hale: She’s had a look at it. She says that it was a good shot.' }, { do: 'clue:c_scar_b', say: '@hale: I walked into something. I was a lad. It was only little.' }] },
        hask: { label: 'Hask', nouns: 'hask, st hask, fens, fen', if: 'heard', rules: [{ if: 'ch>=3', say: '@hale: I’ve never said it out loud since I left it. *Hask.* It’s a small sort of word.' }, { lie: 'hask', tell: 'He’s put his hand into his pocket, and got hold of something there.', say: '@hale: Never been there.\nHe said that a good deal too soon.' }] },
        son: { label: 'A son', nouns: 'son, sons, wife, children', if: '!clue:c_halename', hidden: true, say: '@hale: Me? No. Never stopped anywhere long enough.' },
        name: { label: 'His name', nouns: 'name, hale and son, and son, son, suitcase, real name, family, people', if: 'clue:c_halename', rules: [{ if: 'ch>=3', say: '@hale: It was on the case that I was sitting on. They’d asked me my name, and I looked down.' }, { say: '@hale: There’s no “and Son.” It’s just the box I had.' }] },
        luck: { label: 'What’s in his pocket', nouns: 'pocket, lucky six, six, figure, luck, charm, wooden figure', if: 'heard', rules: [
          { if: 'ch>=3', say: '@hale: She says it’s a nine. I’ve had it forty-three years. I’ve put money on sixes.' },
          { do: 'pset:saw_six clue:c_six_b', say: 'He takes his hand out and opens it, because you’ve asked. It’s a flat black figure, in wood, as long as your finger, rubbed as smooth as a pebble. It’s a 6. There’s a peg hole through the round part.\n@hale: That’s my lucky six. I don’t know that it’s ever brought me any. It was just what was there.' }] },
        tonight: { label: 'Where he’ll be tonight', nouns: 'tonight, where, ten to eleven, eleven, later, midnight', if: 'ch=2', say: '@hale: Me? In the warm. In with the engines, and then I’ll maybe have a cup of tea. I’ll not be out in *this*.' },
        knife: { label: 'His knife', nouns: 'knife, knives, borrow', if: 'ch=2 !held:knives !chg_knives', rules: [{ if: 'me.kn_amos me.kn_strake', do: 'run:all_knives', say: 'You ask if you could borrow it. He looks at you properly, for the first time tonight. Then he unhooks it, lanyard and all, and puts it in your hand.\n@hale: That’s me told.' }, { do: 'pset:kn_hale', say: 'You ask if you could borrow it. He looks at you properly, for the first time tonight. Then he unhooks it, lanyard and all, and puts it in your hand.\n@hale: That’s me told.' }] },
        loam: { label: 'Miss Loam', nouns: 'loam, miss loam, her, inspector, tansy', if: 'ch>=2', rules: [{ if: 'ch>=3', say: '@hale: I don’t know what to do with my hands.\nShe’s given him some wool to hold.' }, { say: '@hale: The office lady? I’ve not had the pleasure. I don’t go where there’s ledgers.' }] }
      },
      unknown: [{ say: '@hale: Couldn’t tell you. I just do the ropes.' }], bye: [{ say: 'He nods, and checks a knot that you’ve just seen him check.' }]
    },
    strake: {
      name: 'Mr. Lionel Strake', proper: true, title: 'who writes about bells', art: 'kn_strake', nouns: 'strake, mr strake, lionel, antiquary, bell man, lionel strake',
      about: { age: '48', role: 'antiquary, and author of “Some Tenor Bells”', where: 'Fennick Rock, 1936, on sufferance' },
      desc: 'Forty-eight, in two cardigans, with black wax all over his fingers and a smear of it where he’s pushed up his glasses. He talks in a whisper. He started it in a church somewhere, you suppose, and nobody told him that he could stop.',
      loc: [{ room: 'b_engine' }],
      greet: [
        { if: 'ch>=4', say: '@strake: I’ve *stopped up my ears*. And then I thought, Lionel, you fool; and I’ve taken it out again.' },
        { if: 'ch=3', say: '@strake: I heard it. Only twice. But oh, what a *third*! I had to sit down.' },
        { if: 'ch=2', say: '@strake: You’ve come to see if I’m warm. I am *beautifully* warm.' },
        { if: 'solved:tinbox', say: '@strake: Sh. I’m reading.' },
        { say: '@strake: You find me in despair. Four little wheels; ten thousand numbers; and I have got as far as three hundred and nine. *Opens to the number of the faculty.* But the faculty’s the Court’s paper! It’ll have gone back to the fens, in some clerk’s pocket, forty years ago.' }
      ],
      topics: {
        box: { label: 'The tin box', nouns: 'box, tin box, number, faculty, lock', rules: [{ if: 'solved:tinbox', say: '@strake: You simply *knew* it? How perfectly extraordinary. Did it come to you?' }, { say: '@strake: A faculty is what the Church calls it when it gives you leave. Every one’s numbered. If one only had whoever held it, *here*.' }] },
        bell: { label: 'The bell', nouns: 'bell, st hasks, treble, inscription, words', say: '@strake: “I call the living. I mourn the dead.” There’s many that say that. They don’t usually have to do both.\n@strake: Six hundredweight; about 1620; and the sweetest little treble in the fens, by all accounts. She went for a fog bell. It’s like finding a Stradivarius holding a door open.' },
        dents: { label: 'The two dents', nouns: 'dents, hammer, marks, damage', rules: [
          { if: 'saved_a', say: '@strake: There’s a story. Some dealer sent a boy to break her up, one New Year’s Eve, and a little girl sat down on her and wouldn’t get off. I can’t find out who she was. There’s *always* somebody like that, and they’ve never got a name.' },
          { say: '@strake: There’s a story, and it isn’t a nice one. Somebody had a go at her with a hammer, and there was a child died of it. It’s only hearsay. The parish would never talk about it. I don’t believe they ever rang anything again.' }] },
        violin: { label: 'Stradivarius', nouns: 'stradivarius, violin, fiddle', hidden: true, say: '@strake: An old violin, by a very good man. One finds them in attics, propping something up. That is to say, one *doesn’t*. That is what attics are like.' },
        loose: { label: 'The tarpaulin', nouns: 'tarpaulin, loose, lashing, rubbing, rubbings', say: '@strake: Ah. That was me. I had it off for a rubbing at four o’clock, and I couldn’t do up the knot again. It had *too much* in it.' },
        hale: { label: 'Mr. Hale', nouns: 'hale, mr hale, boatswain', say: '@strake: The sailor. He asked me how long a bell lasts. I said, in the sea? Forever. He went quite gray. I thought he’d be *pleased*.' },
        tonight: { label: 'Where he’ll be tonight', nouns: 'tonight, where, ten to eleven, eleven, later, midnight', if: 'ch>=2', do: 'pset:plan_strake', say: '@strake: Here, by myself, with my drops. I take them at ten to eleven. And at eleven Miss Loam has promised me a cup of tea. She’s a *most* restful woman. And then I shall be back in here, by myself; and if anybody wants me, they can shout.\n@strake: I shan’t shout back.' },
        knife: { label: 'His knife', nouns: 'knife, knives, penknife, borrow', if: 'ch>=2 !held:knives !chg_knives', rules: [{ if: 'me.kn_amos me.kn_hale', do: 'run:all_knives', say: '@strake: It’s only for pencils. Do take it. I’m not safe with it.' }, { do: 'pset:kn_strake', say: '@strake: It’s only for pencils. Do take it. I’m not safe with it.' }] },
        loam: { label: 'Miss Loam', nouns: 'loam, miss loam, inspector', if: 'ch>=2', say: '@strake: I asked if she cared for bells. She said, “Only the one.”' }
      },
      unknown: [{ say: '@strake: I wish I *knew*.' }], bye: [{ say: '@strake: Close it softly.' }]
    },
    loam: {
      name: 'Miss Loam', proper: true, title: 'Inspector of Accounts', art: 'kn_loam', nouns: 'loam, miss loam, inspector, inspector of accounts, woman, tansy, lady',
      about: { age: '55', role: 'Inspector of Accounts to the Board of Lights', where: 'Fennick Rock, 1936' },
      desc: [
        { if: 'gave_a', say: 'Fifty-five, for another few minutes. A gray coat, buttoned to the neck. On the black cord, with the tin medal, hangs a curl of bronze with the edge worn round. She’s holding it to her ear, like a girl with a shell.' },
        { if: 'med_given', say: 'Fifty-five, very neat, in a gray coat buttoned to the neck. Her hair’s cut as short as a boy’s. There’s a black cord around her neck, and on it, on the outside of her coat, hangs a tin St. Christopher, rubbed almost flat.\nIt’s always been there. It wasn’t, half an hour ago.' },
        { say: 'Fifty-five, very neat, in a gray coat buttoned to the neck. Her hair’s cut as short as a boy’s. She has ink on one finger. There’s a black cord around her neck; and she’s pulled it out, and is looking at the end of it. There’s nothing on it.\n@loam: I was told to keep the cord. Nobody ever said what for.' }
      ],
      loc: [{ if: 'ch<2', room: null }, { if: 'ch>=5', room: null }, { if: 'ch=4', room: 'b_gully' }, { if: 'ch=2 solved:one_man solved:inquest C.what_stops med_given chg_shackle', room: null }, { room: 'b_kitchen' }],
      greet: [
        { if: 'ch>=4', say: '@loam: I’ve put my good shoes on. I thought that one ought.' },
        { if: 'ch=3', say: '@loam: Well. That’s one column I’ve waited a long while to rule off.\nHer voice is quite steady. The pen isn’t. She puts it down.' },
        { if: 'solved:word_b', say: '@loam: Ask me anything you like. I’ve had a long time to get the answers ready.' },
        { say: 'She squares up the sheets in front of her, and folds her hands on them.\n@loam: Before we go any further. Somebody gave me a word once, to hold on to. It was very cold at the time, and it was a good word. I’ve never told it to a soul. I’ve got it written down, for somebody who’d turn up on a rock one day with a lump of iron, and look at me as you’re doing now.\n@loam: If that’s you, then you’ll know what to ask. Go on. I’ll finish my tea.\n(*Ask Miss Loam about the word*.)' }
      ],
      topics: {
        word: { label: 'The word', nouns: 'word, the word, password, say the word', if: '!solved:word_b', do: 'puzzle:word_b', say: '@loam: Take your time. You’ll have to ask somebody. I don’t mean me.' },
        who: { label: 'Who she is', nouns: 'who, who are you, tansy, name, hask, you', if: 'solved:word_b', rules: [{ do: 'clue:c_loam', say: '@loam: Tansy. They only call me Loam for the pay sheet. It was an eel man’s name: he gave it me in the April. He said that he’d no use for it by himself.\n@loam: I keep books. I’ve kept them for the Board for thirty years. I go round all the lights, and I count things, and then I tell them what’s missing. It’s the only thing that I was ever any good at.\n@loam: I’ve waited forty-three years to meet you. You’re younger than I thought you’d be. I suppose that I’m not.' }] },
        nine: { label: 'The bell at nine', nouns: 'nine, bell at nine, two five five, knell, fifty-five, rang', if: 'solved:word_b', say: '@loam: Two, five, five. Yes. I know what it was for. I can count.\nShe takes a sip of her tea.\n@loam: I’m fifty-five until midnight. I did that sum when I was twelve.' },
        why: { label: 'Why she came', nouns: 'why, why come, came, here, go away, leave', if: 'solved:word_b', rules: [
          { do: 'clue:c_column', say: '@loam: Because it’s in the book. I’ve got it down, in my own writing, in chalk: “New Year’s Eve, 1936. Fennick. Mind where I stand.” {A} told me not to come. I was told twice. And I was told that it had *rung*.\n@loam: I thought about it a good deal. If I didn’t come, then what would it have rung for? You’d have been sitting here with that thing in your hands, and nobody. And I know what that’s like, to ring and nobody comes.\n@loam: One doesn’t leave a column open.' }] },
        stay: { label: 'Ask her to stay indoors', nouns: 'stay, stay in, stay here, indoors, kitchen, dont go out, keep inside', if: 'solved:word_b ch=2 !chg_stay', do: 'run:ask_stay' },
        danger: { label: 'The report on Skarth', nouns: 'report, inquiry, accident, die, death, gully, danger, eleven', if: 'solved:word_b', rules: [{ if: 'ch>=3', say: '@loam: I’d have liked to see it. I never have been able to resist a report.' }, { say: '@loam: There’s a report? With findings? Oh, I’d love to have…\nShe stops.\n@loam: No. Quite right. Don’t tell me. I’d only want to correct it.' }] },
        kit0: { label: 'Kit', nouns: 'kit, kit marrow, marrow', if: '!solved:word_b', hidden: true, say: 'She looks at you for about as long as it takes to add something up.\n@loam: I don’t know where you picked that up. I’d be careful where you put it down.' },
        kit: { label: 'Kit Marrow', nouns: 'kit, kit marrow, boy, hale, mr hale', if: 'solved:word_b', rules: [
          { if: 'ch>=3', say: '@loam: I knew him on Tuesday, coming up the steps. He’s got the same ears. I thought, I’ll let him get his breath.\n@loam: And then there wasn’t a good moment. There so seldom is.' },
          { if: 'solved:one_man', say: '@loam: Yes.\nShe looks at the cord in her hand.\n@loam: I knew him on Tuesday, coming up the steps. He doesn’t know me. He thinks that I’m dead: he’s thought so since he was fourteen. I’d have said something. But how do you begin?' },
          { say: '@loam: He ran. I don’t suppose that he’s ever stopped. I looked for him, you know, afterward. I got as far as a pay sheet.' }] },
        cord: { label: 'The cord round her neck', nouns: 'cord, neck, string, medal, st christopher, christopher', if: 'solved:word_b', rules: [
          { if: 'med_given', do: 'pset:seen_medal clue:c_medal_b', say: 'She looks down at it as you’d look at your own hand.\n@loam: That? It’s always been there. It’s a boy’s. I’m only minding it. Somebody told me that he’d want it back.\nYou look at the medal. You’d swear, on any book that you like, that it hadn’t been there when you sat down.\n“K. MARROW,” it says on the back. “HIS.”' },
          { do: 'pset:asked_cord', say: '@loam: It was a bootlace. I asked was it wanted back, and {A} said, “Keep the cord.” And then felt in a pocket, as if there ought to have been something to go on it; and was called away. I’ve thought, since, that it got forgotten.\n@loam: Would you ask? If it isn’t too late, where {A} is. If there’s something that I ought to have been *given*.' }] },
        case: { label: 'The paper in her case', nouns: 'paper, case, workhouse, lid, soft paper, came from, name, mother', if: 'solved:word_b', rules: [{ if: 'ch>=3', do: 'run:casepaper' }, { say: '@loam: Later. If there’s a later. It’s only an old sum.' }] },
        clapper: { label: 'The clapper', nouns: 'clapper, iron, bar, skarth', if: 'ch>=4', say: '@loam: There’ll be somebody on Skarth who’ll need that, thirty-eight years from now. I’m going that way.\n(When you’ve rung, and when you’ve said whatever you’ve got to say, *give the clapper to Miss Loam*.)' }
      },
      gives: { clapper: [{ if: 'ch>=4 solved:ring_b', do: 'run:give_clapper' }, { if: 'ch>=4', say: '@loam: You’ll want it for the bell, first.' }, { say: '@loam: No. You’re using it.' }], '*': [{ say: '@loam: I’ll only have to enter it somewhere.' }] },
      shows: { rep94: [{ say: 'She reads it standing up. She gets to the eels, and smiles, and turns it over to see if there’s any more.\n@loam: It *was* forty-one.' }], clapper: [{ say: '@loam: I know what it is. I held the other end of it, in a manner of speaking.' }], '*': [{ say: '@loam: What did you pay for that?' }] },
      unknown: [{ say: '@loam: I couldn’t give you a figure for that.' }], bye: [{ if: 'ch>=4', say: '@loam: Go on, then.' }, { say: '@loam: Mind the step. It’s wet.' }]
    },
    // ---------------------------------------------------------------- SKARTH, 1974
    tova: {
      name: 'Tova Rask', title: 'who counts', art: 'tova', nouns: 'tova, girl, child, tova rask, yellow sweater',
      about: { age: '8', role: 'counts windows', where: 'Skarth, 1974' },
      desc: 'Eight, in a yellow sweater, with two braids and a black crayon behind one ear. She’s been allowed to stay up. She’s on the step with a blanket around her, counting the lights on Skarth, which is a thing that somebody has to do.',
      loc: [{ if: 'ch>=5', room: null }, { room: 'c_village' }],
      greet: [
        { if: 'ch>=4', say: '@tova: I put them in all the windows. Papa held the ladder. I said they’d want to see where it was.\n@tova: There’s *nobody* in most of them. That doesn’t matter. It’s not for the people who are in.' },
        { if: 'ch=3', do: 'pset:count6', say: '@tova: Six. There’s ours, and yours, and two at the lighthouse; and there’s *hers*, and there’s the one she always puts out for him.\nShe looks at you.\n@tova: It’s always six.' },
        { if: 'ch=2', do: 'pset:count5', say: '@tova: Five. There’s ours, and yours, and the lighthouse, and two in the chapel.\n@tova: It’s always five. Why are you looking like that?' },
        { if: 'ch=1', do: 'pset:count4', say: '@tova: Four. There’s ours, and yours, and the lighthouse, and old Kristoffer’s candle. It’s always four, on New Year’s. It’s only three, other nights.' },
        { say: '@tova: Did it hum?\nShe means the lump. You say that, in a way, it did.\n@tova: I *said*.' }
      ],
      topics: {
        krist: { label: 'Old Kristoffer', nouns: 'kristoffer, old kristoffer, old man, candle, chapel', rules: [
          { if: 'ch>=3', say: '@tova: He’s at Tansy’s. He’s always at Tansy’s. They’re not married. I asked. She said, who’d have him.' },
          { if: 'ch=2', say: '@tova: It’s two candles, because it’s two people. I asked him which was which; and he said that they were the same one. He’s quite old.' },
          { say: '@tova: He’s got a person. He won’t say who. I’ve asked him nine times. He’s ninety-five. He mends Papa’s nets, and he always does too many.\n@tova: I think that if you knew the name, and you said it, he’d have to tell you. That’s how it works.' }] },
        lump: { label: 'The lump', nouns: 'lump, present, bronze, bell, where found', say: '@tova: I found it in the Drowned Harbor, by the wall, when the tide was low. There’s more of it. It’s further down. You can see it when it’s a very, very low tide; but you’d have to be quick.' },
        house: { label: 'The fourth house', nouns: 'fourth house, house, boards, tansy, old tansy', rules: [
          { if: 'ch>=3', say: '@tova: Tansy lives in it! You *know* that. She taught me takeaways.\nShe lowers her voice.\n@tova: She’s ninety-three. She says that she’s not going to be ninety-four. She says it’s all right, she’s worked it out.' },
          { say: '@tova: Nobody’s ever lived there. I looked through the boards once. There’s a hook, for a lamp, and there isn’t a lamp.' }] },
        numbers: { label: 'Counting', nouns: 'counting, numbers, count, how many', say: '@tova: If you count things, then you know if one’s gone.' },
        drowned: { label: 'The drowned people', nouns: 'drowned, drowned people, eighty-one, village, old village', say: '@tova: There’s eighty-one. I think there’s one they forgot. Because it’s a stupid number.' }
      },
      unknown: [{ say: '@tova: I’ll ask somebody. What’s it for?' }], bye: [{ say: '@tova: I’ll tell you if it changes.' }]
    },
    halvard: {
      name: 'Halvard Rask', title: 'who has the boat', art: 'halvard', nouns: 'halvard, rask, halvard rask, fisherman, papa',
      about: { age: 'about 45', role: 'fisherman', where: 'Skarth, 1974' },
      desc: 'Forty-five, with a fisherman’s hands and a fisherman’s conversation. He’s put a clean shirt on for the New Year, and is looking at it as though it belonged to somebody else.',
      loc: [{ room: 'c_halvard' }],
      greet: [{ if: 'ch>=4', say: '@halvard: I’ve told them, stay up off that beach. I’m only saying.\nHe takes down his boots.\n@halvard: I’ll be on the wall with a rope. You’ll not know I’m there.' }, { if: 'ch=3', say: '@halvard: The tide’s out past the bar. I’ve never seen it out past the bar. My father did, once.' }, { say: '@halvard: Happy New Year, when it comes. There’s raisin cake. She made it. Mind your teeth.' }],
      topics: {
        krist: { label: 'Kristoffer', nouns: 'kristoffer, old kristoffer, old man, nets', rules: [{ if: 'ch>=3', say: '@halvard: He came off that Board’s boat in ’37, the night she went down on the bar. He’d the chance to go home. He hadn’t one. So he stopped here and mended our nets; and then *she* came, and he’s been carrying her coal in ever since.' }, { say: '@halvard: He came off a Board’s boat in ’37, the night she went down on the bar. All saved. The rest went home. He just stopped. My father gave him the loft. Thirty-seven years, and I don’t know where he’s from.' }] },
        tide: { label: 'The tide', nouns: 'tide, low water, sea, harbor, eleven', say: '@halvard: Two minutes past eleven by the book, and it’ll stand for an hour. You’d see the doorsteps. You’ll not *go* down and see the doorsteps. I’m only saying.' },
        bell: { label: 'The bell people hear', nouns: 'bell, chapel bell, sunken bell, drowned bell', say: '@halvard: Some nights. There never was one. The chapel never had the money. …The Board sent us one, once. It’s on the bar somewhere. That was the boat.' },
        tova: { label: 'Tova', nouns: 'tova, daughter', say: '@halvard: She’s up till twelve. She’s made a list.' }
      },
      unknown: [{ say: '@halvard: Couldn’t say.' }], bye: [{ say: '@halvard: Keep off the beach.' }]
    },
    dagny: {
      name: 'Dagny Holm', title: 'who keeps the light', art: 'dagny', nouns: 'dagny, dagny holm, lighthouse keeper, mrs holm',
      about: { age: '68', role: 'keeper of the light', where: 'Skarth, 1974' },
      desc: 'Sixty-eight, straight as a post, in her good cardigan. She’s logged every lit window on Skarth for twenty-six years, and she knows who reads in bed.',
      loc: [{ room: 'c_light' }],
      greet: [{ if: 'ch=3', say: '@dagny: I’ve got out what there is from the chapel. Tansy asked me to, this afternoon. I said, what for, at this hour? She said that somebody would be in.' }, { if: 'ch>=4', say: '@dagny: I’m going to stop the light for one minute, at twelve. I’ve never done that. I’ve asked the sea, and it says that it doesn’t mind.' }, { say: '@dagny: Mind the step. Sit. Father Eskil has been cheating, and would like to be interrupted.' }],
      topics: {
        box: { label: 'The Board’s box', nouns: 'box, boards box, tin box, string, papers', do: 'run:boardbox' },
        krist: { label: 'Old Kristoffer', nouns: 'kristoffer, old man, candle, candles', rules: [{ if: 'ch>=3', say: '@dagny: They’re the last two people I know who dress for dinner. It’s herring.' }, { if: 'ch=2', say: '@dagny: Two candles, from ten at night until one. I’ve written it down twenty-six times.' }, { say: '@dagny: One candle, from ten at night until one. I’ve written it down twenty-six times. I took him up a blanket, the first year. He thanked me. It’s the only thing that he’s ever said.' }] },
        house: { label: 'The fourth house', nouns: 'fourth house, house, tansy, old tansy, window', rules: [{ if: 'ch>=3', say: '@dagny: She was here two years before me. She came up from the south with a cartload of ledgers and a letter from the Board. I thought, she won’t last the winter.\nShe looks at her cards.\n@dagny: She sees me home. She watches my lamp go up the stair, every night, and then she puts out hers.' }, { say: '@dagny: “4th house. Dark.” I’ve got twenty-six years of that. It’s the shortest line in the book, and I’ve never liked writing it.' }] },
        log: { label: 'Her log of lights', nouns: 'log, log of lights, ledger, windows', say: '@dagny: Anybody can see that a light’s on. Somebody ought to *notice*.' }
      },
      unknown: [{ say: '@dagny: I’d have written it down.' }], bye: [{ say: '@dagny: Mind the step.' }]
    },
    eskil: {
      name: 'Father Eskil Lunde', title: 'who plays chess', art: 'eskil', nouns: 'eskil, father eskil, priest, father, lunde, eskil lunde',
      about: { age: 'about 55', role: 'priest, without a parish to speak of', where: 'Skarth, 1974' },
      desc: 'Fifty-five, in a cassock and carpet slippers. He stopped believing a good while ago, and has gone on turning up. He says that somebody has to open the door.',
      loc: [{ room: 'c_light' }],
      greet: [{ if: 'ch=3', say: '@eskil: She wants to know who she is. She’s ninety-three! I’d have thought that she’d have got over it.\nHe’s wiping his glasses, for the second time.\n@eskil: I’ve looked at these things for twenty years, and I never saw anything in them but damp. Have you got clean hands?' }, { if: 'ch>=4', say: '@eskil: I’m going over to sit with her. I’ve asked her if she wants a prayer; and she’s asked me how long it is.' }, { say: '@eskil: It’s still my move.' }],
      topics: {
        krist: { label: 'Old Kristoffer', nouns: 'kristoffer, old man, candle, prayer, name', rules: [
          { if: 'ch>=3', say: '@eskil: He used to come to me every New Year’s Eve, and ask me to say a prayer for somebody, and not tell me who. And then one day she walked in behind him and said, “It’s me. I’m not dead. Tell him.” So I told him.' },
          { if: 'ch=2', say: '@eskil: I asked him once if he’d like to confess. He said, “I’ve killed one person in my life, Father, and I did it twice.” I’ve thought about that a good deal. I still don’t know what the penance is.' },
          { say: '@eskil: He comes to me, every New Year’s Eve. “Say one for somebody, Father.” I say, for whom? And he shakes his head. He said to me, “When somebody comes who knows the name, I’ll tell it to them.” I’ve tried a few. He’s very patient.' }] },
        sampler: { label: 'The sampler', nouns: 'sampler, borders, pattern, shawl, houses', if: 'ch>=3', do: 'puzzle:sampler', say: '@eskil: Nine houses, and nine borders. They knitted them into everything. It was so that you could be sent home, if you came ashore in the wrong place.' },
        register: { label: 'The register', nouns: 'register, baptisms, book, church book', if: 'ch>=3', rules: [{ if: 'held:register', say: '@eskil: The lamp low, and from the side.' }, { do: 'run:take_register' }] },
        names: { label: 'The eighty-one', nouns: 'eighty-one, names, drowned, stone, souls', say: '@eskil: I know twelve of the names. Out of eighty-one. I say them over when I shave. It isn’t good enough; and I can’t think what would be.' },
        faith: { label: 'Believing', nouns: 'believe, faith, god, believing', say: '@eskil: I open the door. I light the stove. If He wants to come in, then He can.' }
      },
      unknown: [{ say: '@eskil: I used to know the answer to that.' }], bye: [{ say: '@eskil: Go carefully.' }]
    },
    krist: {
      name: 'Old Kristoffer', title: 'who mends the nets', art: 'kn_krist', nouns: 'kristoffer, old kristoffer, old man, net mender, krist',
      about: { age: '95', role: 'mends nets, and lights a candle', where: 'Skarth, 1974' },
      desc: [
        { if: 'ch>=3', say: 'Ninety-five, long in the arms still, folded into a kitchen chair, with somebody’s gray wool over his two hands. A scar goes up through the left eyebrow, into nothing; there’s no hair up there for it to go into. He looks up when you come in, and smiles. You’ve never seen that before. You’ve seen it every day since March.' },
        { say: 'Ninety-five, and long in the arms, folded up on a kitchen chair, with his cap on his knee and the frost on his shoulders. There’s a scar that goes up through the left eyebrow. He’s watching the flame, in case it does something. His lips are moving.' }
      ],
      loc: [{ if: 'ch>=5', room: null }, { if: 'ch=4 old_gone', room: 'c_street' }, { if: 'ch>=3', room: 'c_house' }, { room: 'c_chapel' }],
      talk: { if: 'solved:name_k|ch>=2', no: [{ say: 'You say good evening. He nods. You say that it’s cold. He agrees that it’s cold; you can see him do it. Then he goes back to saying whatever it is that he’s saying, without any sound.\nIt’s always the same word. It’s somebody’s name. If you knew it, you could say it to him.', do: 'puzzle:name_k' }] },
      greet: [
        { if: 'ch=4 old_gone', say: '@krist: She said that I was to go with you. She said that I’d only sit there.' },
        { if: 'ch>=4', say: '@krist: She’s not in any pain. I asked her. She told me not to fuss.' },
        { if: 'ch=3', say: '@krist: She says that it’s a nine. Eighty-one years I’ve been carrying it about. I’ve put money on sixes.' },
        { if: 'ch=2', say: 'He knows you. He moves his cap, so that you can sit on the step.\n@krist: They’re both her. You’ll have been wondering.\n@krist: I have killed one person in my life. And I did it twice.' },
        { say: '@krist: Ask me. I’ve been eighty-one years getting ready. I’d like to have it over.' }
      ],
      topics: {
        candle: { label: 'Whose candle it is', nouns: 'candle, name, who, whose, say a name, somebody', if: '!solved:name_k ch<2', do: 'puzzle:name_k' },
        first: { label: 'What he did', nouns: 'did, what happened, story, tower, tansy, girl, hask, night, run', if: 'solved:name_k ch<3', rules: [
          { if: 'ch=2 !clue:a_man', say: '@krist: I left a girl on a church tower, with the tide coming. I was fourteen. I ran. I ran for forty-three years. I took another name, and I lit a candle.\nHe looks at the second one. He opens his mouth, and shuts it again.\n@krist: That’s hers as well. I can’t tell you that one. Not while you think that it was an *accident*.' },
          { if: 'ch=2', do: 'pset:kr_second clue:c_twice', say: '@krist: I left a girl on a church tower, with the tide coming. I ran for forty-three years. I took another name, and I went to sea.\n@krist: And then one night there was the bell. The same one. Hanging on a hook, on a rock, in the wind. And I thought, if I put it back in the sea then it never happened. It was dark. I cut it loose.\nHe looks at the second candle.\n@krist: There was a woman standing behind it. They held an inquiry. It said on the paper that her name was T. Loam; and somebody said, Tansy, her friends called her. From Hask. They’d got her down. Somebody had *got* her down.\n@krist: She’d been alive the whole time. Till then.' },
          { do: 'pset:kr_first', say: '@krist: I was the carrier’s boy. A man gave me five shillings to open a sluice, so that he could get at a bell on the quiet. She kept the book there. She came to see why. And she sat down on it, and she wouldn’t get off.\n@krist: The tide turned. I’d left one of the gates up. She told me which; and I couldn’t remember. I took the boat. I thought, she’ll come, if I go. She threw something at me.\n@krist: I told *him*. I went straight in and told him that she was still out there. He gave me a shilling.\nThe candle has burned down an inch since he started.\n@krist: They found her in the morning. I was on a ship by then. I never heard another word of English till I’d been to Chile.' }] },
        four: { label: 'Hall, Village, Eels, River', nouns: 'river, hall, village, eels, mill', if: '!solved:name_k|ch>=2', hidden: true, rules: [{ if: 'ch>=2', say: '@krist: Those are wheels. She’d a rhyme for them. I still say it, going up a ladder.' }, { say: 'He stops. His lips go on for a moment without him.\n@krist: Those are wheels, where I come from. I don’t know what they are here.' }] },
        rhyme: { label: 'The wheels at the weir', nouns: 'rhyme, wheels, weir, which wheel, sluice, sluices, gates, order, river gate, river, hall, village, eels, mill', if: 'solved:name_k ch<2', do: 'pset:rhyme', say: '@krist: She’d a rhyme for it. She said it to me off the top of the bell, three times over; so that I’d know which one to run and shut. I couldn’t get hold of it, then. I’ve never been able to let go of it since.\nHe says it to the flame, quite fast, in a child’s voice:\n@krist: Hall goes first, for Hall always must.\n@krist: Village goes next, and eats Hall’s dust.\n@krist: Eels go last, in the slime and the slack;\n@krist: And River’s the one with the Eels at its back.\n@krist: There’s five. I said to her, that’s only four. And she said, “The mere’s what’s *left*.”' },
        road: { label: 'The way over the mud', nouns: 'mud, road, way, way over, walls, ground, church, picture, photograph, photo, hymnbook', if: 'solved:name_k ch<2', rules: [
          { if: 'held:photo', say: '@krist: Keep it out of the wet. I look at it with a glass. I look to see where she was sitting.' },
          { do: 'give:photo sfx:page', say: '@krist: I only ever went by water. But there’s this.\nHe takes a hymnbook out of his coat, and it falls open by itself. There’s a photograph in it, off the front of a newspaper.\n@krist: They let the water out in ’51, for a pumping station. Somebody had wrapped a clock in it, and sent it up here. I was fifty-eight years looking for that church, and it came around a clock.' }] },
        stop: { label: 'What would have stopped him', nouns: 'stop, stopped, stop you, what would have stopped you, would have stopped, prevented, say, said', if: 'ch=2', rules: [
          { if: '!me.kr_second', say: '@krist: Stopped me doing what? I did two things.\n(Ask him *what he did*, first.)' },
          { if: '!solved:one_man', say: '@krist: Stopped me?\nHe thinks. But he’s not sure who’s asking, or how much you know; and you’re not, either.\n@krist: I’d another name, then. There wasn’t a soul on that rock who knew that I’d ever been anybody else.' },
          { do: 'run:what_stops' }] },
        six: { label: 'What she threw', nouns: 'threw, thrown, six, lucky six, figure, wooden figure, pocket, nine', if: 'solved:name_k|ch>=2', rules: [{ if: 'ch>=3 held:nine', say: '@krist: You’ve got it. Light, isn’t it? I never noticed.' }, { if: 'ch>=3', do: 'give:nine', say: 'He holds it out to you on his palm.\n@krist: You take it. She says that it has to go back. She’s got it down as *borrowed*.' }, { do: 'pset:saw_six_c clue:c_six_c', say: 'He’s holding it. He’s always been holding it, you realize; you’d taken it for the way he kept his hand. It’s a little black wooden figure, worn as smooth as soap. It’s a 6.\n@krist: It got me just here. I picked it up out of the boat, after. I thought, well, that’s mine.' }] },
        knot: { label: 'His knots', nouns: 'knot, knots, nets, turn, turns', if: 'solved:name_k|ch>=2', do: 'clue:c_knot_c pset:saw_net', say: '@krist: One more turn. I don’t trust a knot.' },
        her: { label: 'Tansy', nouns: 'tansy, her, old tansy', if: 'ch>=3', rules: [{ if: 'old_gone', say: '@krist: She’d have been ninety-four in the morning. She said that it would only have been showing off.' }, { say: '@krist: I carry the coal in. I’ve been carrying it in since 1946. She’s never once said that we’re even. I asked her, once. She said, “Nobody’s *counting*, Kit.” And I thought: that’s a lie, anyway.' }] },
        kit: { label: 'Kit Marrow', nouns: 'kit, kit marrow, marrow, boy', hidden: true, rules: [{ if: 'ch>=3', say: '@krist: That’s me. She’s the only one who says it. Mostly when I’ve dropped something.' }, { if: 'solved:name_k', say: '@krist: That’s me. Nobody’s said it since I was fourteen. I wouldn’t have answered.' }, { say: 'He doesn’t turn round. But his hand’s gone up to his eyebrow, by itself.\n@krist: There was a boy of that name. I’d as soon not have known him.' }] },
        chile: { label: 'Chile', nouns: 'chile, english, ships, ship, voyage, sailor', hidden: true, rules: [{ if: 'solved:name_k ch<3', say: '@krist: You can’t hear a bell from Chile. I’d looked at the map. That was the whole point of Chile.' }, { say: '@krist: I’ve been. It’s long.' }] },
        medal: { label: 'St. Christopher', nouns: 'christopher, st christopher, saint christopher, medal', hidden: true, rules: [{ if: 'ch>=3', say: '@krist: My mother hung it on me. You can’t drown in one, she said. So I gave it to somebody who lived on the water.\nHe thinks about it.\n@krist: It’s the only sensible thing I did that day.' }, { if: 'solved:name_k', say: '@krist: I had one, from my mother. You can’t drown in them. I gave it away on the day it was wanted.' }, { say: '@krist: He carries people over. I don’t know that he looks back to see who he’s left.' }] },
        rock: { label: 'The keeper on the rock', nouns: 'keeper, rock, fennick, young keeper, gully', if: 'ch>=3', say: '@krist: Somebody talked to me. Some youngster, with a bar of iron under one arm, and no business knowing any of it. I heard my own name come down the wind; and I’d not been called that for so long, I looked round to see who was meant.' }
      },
      verbs: { },
      unknown: [{ if: 'ch>=3', say: '@krist: You’d better ask her. She has it all written down.' }, { say: '@krist: I don’t know. I’ve only ever thought about the one thing.' }],
      bye: [{ say: '@krist: I’ll be here.' }]
    },
    oldtansy: {
      name: 'Old Tansy', title: 'in the fourth house', art: 'kn_oldtansy', nouns: 'tansy, old tansy, old woman, miss loam, her, sunniva',
      about: { age: '93', role: 'has the fourth house', where: 'Skarth, 1974' },
      desc: [
        { if: 'old_gone', say: 'She looks exactly like herself.' },
        { if: 'ch>=4', say: 'Ninety-three, for another few minutes. She’s got smaller since eleven. She’s left all of herself in the eyes and the hands.' },
        { say: 'Ninety-three, in a man’s jacket, with white hair cut as short as a boy’s, and a pencil behind her ear. She’s the size of a twelve-year-old. There’s ink on one finger. She’s looking at you exactly as somebody looked at you this evening out of a story that you were being told. *I counted*, it says.' }
      ],
      loc: [{ if: 'ch<3', room: null }, { if: 'ch>=5', room: null }, { room: 'c_house' }],
      talk: { if: '!old_gone', no: [{ say: 'You say her name; the long one. Nobody says that it’s a bit much.' }] },
      greet: [
        { if: 'ch>=4', say: '@oldtansy: There you are. Is it still going out?' },
        { if: 'solved:box', say: '@oldtansy: Well? What do they say?' },
        { say: '@oldtansy: Sit down, you’re letting the heat look at you.' }
      ],
      topics: {
        long: { label: 'How long she’s waited', nouns: 'waited, how long, waiting, late, know me, me', say: '@oldtansy: Thirty-eight years. I came up here in 1946 and had the boards taken down. I knew there’d be a third one. I’d heard you: both of them had told me about you. “There’s one by the sea who hasn’t got anybody.” I thought, well, they’ll have *me*.\n@oldtansy: And then you got here, in March, with your headphones. And you said good morning. And I said good morning. And I couldn’t *tell* you. You’d have thought that I was an old woman.' },
        clerk: { label: 'The clerk', nouns: 'clerk, hask, the clerk, who got you down, coat, court', say: '@oldtansy: A great long streak of misery in a good coat. Came up through the floor with a lantern. I’d got to four hundred and eleven.\n@oldtansy: I’ve known a lot of people who were sorry, afterward. Most of them write very nicely. That’s the only one I ever met who got there *before*.' },
        keeper: { label: 'The keeper', nouns: 'keeper, fennick, young keeper, the keeper, fennick rock', say: '@oldtansy: Twenty-two. No hat. Shouting fit to burst, in the dark, at somebody twice the size. Had my entire life in both hands, and kept looking down at *them*, to see what to say next.\n@oldtansy: Never did get that kettle clean.' },
        krist: { label: 'Kristoffer', nouns: 'kristoffer, kit, kit marrow, old man', say: '@oldtansy: He left me once. On a tower. He’s not left me since. It gets on your nerves.\n@krist: I can hear you.\n@oldtansy: I know you can, Kit.' },
        dying: { label: 'The bell at nine', nouns: 'nine, two nine three, knell, die, dying, death, bell at nine, rang, tonight', rules: [
          { if: 'ch>=4', say: '@oldtansy: It’s only a sum, you know. It comes out.' },
          { do: 'clue:c_third', say: '@oldtansy: That’s me. Two, nine, three. I don’t need you to get me down off anything, this time.\n@oldtansy: The other two weren’t owing. Somebody had just put them down *wrong*. This one’s right. I’ve checked it.\nShe pats the blanket, on the side where there’s room.\n@oldtansy: You’ve got your listening face on. Good. That’s what you’re for. But you’ll have to *say* something, before the end. I can’t do it all.' }] },
        box: { label: 'Her box', nouns: 'box, lock, word, letters', rules: [{ if: 'solved:box', say: '@oldtansy: It’s only what you’d expect. String, mostly.' }, { do: 'puzzle:box', say: '@oldtansy: It opens to a word. I had it off the clerk, when I was cold. I’ve never had a better one.' }] },
        name: { label: 'Her name', nouns: 'name, who am i, mother, where from, came from, shawl, border, born', rules: [
          { if: 'solved:register', say: '@oldtansy: Sunniva.\nShe says it very quietly, to see if anybody answers.\n@oldtansy: There. That’s the top of the page.' },
          { if: 'solved:box', do: 'pset:wants_name', say: '@oldtansy: I came in a cradle, in a shawl, off a boat. That’s all I’ve got. Somebody knitted that. You don’t go to that trouble for nothing.\n@oldtansy: I was born somewhere, and I was called something; and I’ve had eighty-seven years to look into it, and I’ve looked into everybody else’s. I’d like to have it. Before.\n@oldtansy: There’s this, off the corner. I’ve darned it to death. But one of your friends has got the shawl up there *now*, in a box, with the pattern on. And the other’s got my case, and there’s a paper in it. And Dagny has the church’s things out on the table. I asked her to.\n@oldtansy: I could never get all four of them into one room.' },
          { say: '@oldtansy: Open the box first. I’ve put it all in the box.' }] },
        rang: { label: 'Who rang', nouns: 'who rang, who rang the bell, ringer, who', if: 'ch>=3', rules: [{ if: 'solved:early', say: '@oldtansy: Oh, *I* know. I was there for two of them. But you ought to get it for yourselves. You’ve been such a long time over it.' }, { say: '@oldtansy: That’s a good question. It took me till I was sixty. Find out *when*, first.' }] },
        skarth: { label: 'Why Skarth', nouns: 'why skarth, skarth, why here', say: '@oldtansy: The bell’s here. And you’d be here. And I don’t know; I got off the boat, and I thought, I know that smell.\nShe frowns at it.\n@oldtansy: You can’t have a smell from before you were anything. I looked it up.' },
        ledger: { label: 'The green ledger', nouns: 'ledger, green ledger, want to know, read, friends, lives, future', if: 'ch>=4', say: '@oldtansy: It’s all in there. Every year, a page for each of them, till there weren’t any more pages to do. Ask them, while you can. Some people would rather not. I think they’re mad; but I’d *ask*.' },
        bye: { label: 'Say goodbye', nouns: 'goodbye, farewell, say goodbye', if: 'ch>=4 gave_b', do: 'run:old_goes' }
      },
      shows: { lump: [{ say: '@oldtansy: That’s it. I knew somebody would pick it up, if I left it. I had to tell that child where *not* to look.' }], register: [{ say: '@oldtansy: You read it. I haven’t got my glasses.\nThey’re on her nose.' }], darned: [{ say: '@oldtansy: It had a border.' }], '*': [{ say: '@oldtansy: Very nice. What does it come to?' }] },
      verbs: { hug: [{ if: 'old_gone', say: 'You do.' }, { say: 'There’s nothing of her. It’s like picking up a bird. She pats you on the back, twice, as you’d pat somebody who’d swallowed something the wrong way.\n@oldtansy: There. That’s in the book.' }] },
      unknown: [{ say: '@oldtansy: I don’t know that. Isn’t it marvelous? I thought I’d got it all.' }],
      bye: [{ if: 'ch>=4', say: '@oldtansy: Don’t dawdle.' }, { say: '@oldtansy: Mind the step. It’s wet.' }]
    },
    // ---------------------------------------------------------------- whom you might name, for having rung at nine
    r_thirteen: { name: 'The ringers of St. Hask’s', proper: true, title: 'who rang all one night, in 1868', art: 'kn_ringers', nouns: '', desc: '', loc: [{ room: null }], topics: {} },
    r_kit: { name: 'Kit Marrow', title: 'at any age', art: 'kn_kit', nouns: '', desc: '', loc: [{ room: null }], topics: {} },
    r_her: { name: 'Tansy, for herself', proper: true, title: 'she always did keep the book', art: 'tansy', nouns: '', desc: '', loc: [{ room: null }], topics: {} },
    r_bell: { name: 'Nobody', title: 'the bell rang by itself', art: 'kn_bellface', nouns: '', desc: '', loc: [{ room: null }], topics: {} },
    r_us: { name: 'The three of us', proper: true, title: 'the clerk, the keeper and the operator', art: 'kn_three', nouns: '', desc: '', loc: [{ room: null }], topics: {} }
  };

  // ================================================================ PICTURES, FROM THE SAME FACTS AS THE PUZZLES
  // The churchyard at Hask, in squares. The chart knows where it is deep, the photograph knows where the walls are,
  // and there is exactly one way over that minds both (the story's test proves it).
  var YARD = { cols: 7, rows: 8, start: 'A8', goal: 'F1', closed: ['E1', 'G1'], walls: ['C3', 'D3', 'F3', 'G3', 'D4', 'D7', 'E8'], deep: ['A6', 'B1', 'B4', 'B8', 'C4', 'C6', 'C8', 'D2', 'E5', 'F6', 'G4', 'G8'] };
  function dice(s) { return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function r1(n) { return Math.round(n * 10) / 10; }
  function col(k) { return k.charCodeAt(0) - 65; }
  function row(k) { return +k.slice(1) - 1; }
  function line(d, c, w, more) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (more || '') + '/>'; }
  function word(x, y, size, c, s, more) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + c + '" font-family="Georgia, \'Times New Roman\', serif"' + (more || ' text-anchor="middle"') + '>' + s + '</text>'; }
  function blob(x, y, rx, ry, rnd, c, more) {   // an uneven patch: mud, ice, a puddle
    var n = 7, p = [], i; for (i = 0; i < n; i++) { var a = i / n * Math.PI * 2, k = 0.72 + rnd() * 0.5; p.push([r1(x + Math.cos(a) * rx * k), r1(y + Math.sin(a) * ry * k)]); }
    return '<path d="M' + p.map(function (q) { return q.join(' '); }).join('L') + 'Z" fill="' + c + '"' + (more || '') + '/>';
  }
  // ---- B's chart, in the Board's blue ink on linen
  function chartSvg() {
    var X = 30, Y = 34, C = 34, INK = '#2f4a63', s = '<rect width="300" height="360" fill="#ece2c9"/>', rnd = dice(1894), x, y;
    s += '<path d="M0 90h300M0 180h300M0 270h300M100 0v360M200 0v360" stroke="#d9cba8" stroke-width="2"/>';
    for (x = 0; x <= 7; x++) s += line('M' + (X + x * C) + ' ' + Y + 'v' + 8 * C, INK, 0.8);
    for (y = 0; y <= 8; y++) s += line('M' + X + ' ' + (Y + y * C) + 'h' + 7 * C, INK, 0.8);
    for (x = 0; x < 7; x++) s += word(X + x * C + 17, 26, 15, INK, 'ABCDEFG'.charAt(x), ' text-anchor="middle" font-weight="700"') + word(X + x * C + 17, Y + 8 * C + 16, 13, INK, 'ABCDEFG'.charAt(x));
    for (y = 0; y < 8; y++) s += word(16, Y + y * C + 22, 15, INK, y + 1, ' text-anchor="middle" font-weight="700"') + word(X + 7 * C + 14, Y + y * C + 22, 13, INK, y + 1);
    for (y = 0; y < 8; y++) for (x = 0; x < 7; x++) {
      var k = 'ABCDEFG'.charAt(x) + (y + 1), cx = X + x * C + 17, cy = Y + y * C + 17;
      if (YARD.deep.indexOf(k) >= 0) s += line('M' + (cx - 9) + ' ' + (cy - 9) + 'l18 18M' + (cx + 9) + ' ' + (cy - 9) + 'l-18 18', '#b8402f', 3.4);
      else if (k !== 'F1' && YARD.closed.indexOf(k) < 0) s += word(cx, cy + 5, 11, INK, ['1', '1½', '2', '½', '1'][Math.floor(rnd() * 5)], ' text-anchor="middle" opacity=".55"');
    }
    s += '<path d="M' + (X + 4 * C) + ' ' + Y + 'h34v34h-34zM' + (X + 6 * C) + ' ' + Y + 'h34v34h-34z" fill="' + INK + '"/>' + word(X + 5 * C + 17, Y + 22, 12, INK, 'DOOR');
    s += line('M2 ' + (Y + 7 * C + 24) + 'h28', INK, 5, ' stroke-dasharray="7 6" stroke-linecap="butt"') + line('M262 352l8-18 8 18M270 334v22', INK, 1.6) + word(270, 331, 10, INK, 'N');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 360">' + s + word(132, 345, 11, INK, 'HASK MERE. SOUNDINGS, JANUARY 1894.') + '</svg>';
  }
  // ---- C's photograph: the same squares from the air, in 1951. sharp: what the glass shows
  var PX = 22, PY = 20, PC = 42, PW = PX + 7 * PC + 8, PH = PY + 8 * PC + 8;
  function photoSvg(sharp) {
    var s = '<rect width="' + PW + '" height="' + PH + '" fill="#b9ad96"/><rect x="' + PX + '" y="' + PY + '" width="' + 7 * PC + '" height="' + 8 * PC + '" fill="#8f846c"/>', rnd = dice(1951), i, x, y;
    for (i = 0; i < 46; i++) s += blob(PX + 12 + rnd() * (7 * PC - 24), PY + 12 + rnd() * (8 * PC - 24), 10 + rnd() * 26, 6 + rnd() * 14, rnd, i % 3 ? '#857a62' : '#9c917a', ' opacity=".55"');
    for (i = 0; i < 26; i++) { x = PX + 10 + rnd() * (7 * PC - 20); y = PY + 10 + rnd() * (8 * PC - 20); s += line('M' + r1(x) + ' ' + r1(y) + 'l' + r1(rnd() * 14 - 7) + ' ' + r1(rnd() * 12 - 6) + 'l' + r1(rnd() * 12 - 6) + ' ' + r1(rnd() * 10 - 5), '#6f654f', 0.7, ' opacity=".6"'); }
    var dark = sharp ? '#2f281c' : '#6c614b', lit = sharp ? '#efe6cf' : '#9f947c', w = sharp ? 5 : 2.6;
    var wall = function (x1, y1, x2, y2) { return line('M' + x1 + ' ' + (y1 + 3) + 'L' + x2 + ' ' + (y2 + 3), dark, w) + line('M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2, lit, w * 0.55); };
    var at = function (k) { return [PX + col(k) * PC + PC / 2, PY + row(k) * PC + PC / 2]; }, a;
    a = at('C3'); s += wall(a[0] - 17, a[1], a[0] + PC + 17, a[1]);
    a = at('F3'); s += wall(a[0] - 17, a[1], a[0] + PC + 17, a[1]);
    a = at('D4'); s += '<path d="M' + (a[0] - 10) + ' ' + (a[1] - 8) + 'h7v16h-7zM' + (a[0] + 4) + ' ' + (a[1] - 8) + 'h7v16h-7z" fill="' + lit + '" stroke="' + dark + '" stroke-width="' + (sharp ? 1.8 : 1) + '"/>';
    a = at('D7'); s += '<path d="M' + (a[0] - 9) + ' ' + (a[1] - 9) + 'h18v18h-18z" fill="' + lit + '" stroke="' + dark + '" stroke-width="' + (sharp ? 2.4 : 1.2) + '"/><circle cx="' + a[0] + '" cy="' + a[1] + '" r="4" fill="' + dark + '"/>';
    a = at('E8'); s += wall(a[0], a[1] - 12, a[0], a[1] + 18);
    // the tower throws a shadow
    a = at('F1'); s += '<path d="M' + (a[0] - 50) + ' ' + (a[1] - 18) + 'h100v32h-34v-12h-32v12h-34z" fill="#d8ceb6" stroke="#3b3325" stroke-width="2"/><path d="M' + (a[0] - 50) + ' ' + (a[1] + 14) + 'l-22 10v-32l22-10z" fill="#4e4535" opacity=".55"/>';
    for (x = 0; x <= 7; x++) s += line('M' + (PX + x * PC) + ' ' + PY + 'v' + 8 * PC, '#f4eddb', 0.7, ' opacity=".75"');
    for (y = 0; y <= 8; y++) s += line('M' + PX + ' ' + (PY + y * PC) + 'h' + 7 * PC, '#f4eddb', 0.7, ' opacity=".75"');
    for (x = 0; x < 7; x++) s += word(PX + x * PC + PC / 2, 14, 12, '#3b3325', 'ABCDEFG'.charAt(x));
    for (y = 0; y < 8; y++) s += word(11, PY + y * PC + PC / 2 + 4, 12, '#3b3325', y + 1);
    return s;
  }
  // ---- what A walks over: mud and plates of ice, by lantern. Nothing in it tells
  function mudSvg() {
    var rnd = dice(2205), s = '<rect width="308" height="352" fill="#1c2624"/>', i;
    for (i = 0; i < 40; i++) s += blob(rnd() * 308, rnd() * 352, 16 + rnd() * 34, 8 + rnd() * 18, rnd, i % 2 ? '#22302c' : '#182120');
    for (i = 0; i < 24; i++) s += blob(rnd() * 308, rnd() * 352, 6 + rnd() * 18, 4 + rnd() * 9, rnd, '#8fb3b6', ' opacity="' + r1(0.14 + rnd() * 0.22) + '"');
    return s + '<path d="M176 0h132v10h-44v34h-44v-34h-44z" fill="#0e1413" opacity=".0"/><path d="M176 0h44v44h-44zM264 0h44v44h-44z" fill="#4b5450"/><path d="M176 14h44M176 29h44M264 14h44M264 29h44M198 0v14M190 14v15M206 29v15M286 0v14M278 14v15M294 29v15" stroke="#2b3330" stroke-width="1.4"/><path d="M226 44v-22q16-20 32 0v22z" fill="#0b0f0e"/>';
  }
  // ---- the borders of Skarth: what the waves are like, how many crosses before the gap, how many masts
  var HOUSES = [['aune', 'Aune', 'r', 3, 2], ['berg', 'Berg', 'z', 3, 2], ['dahl', 'Dahl', 'r', 2, 2], ['eide', 'Eide', 'r', 3, 1], ['falk', 'Falk', 'r', 4, 2], ['hagen', 'Hagen', 'r', 3, 3], ['moe', 'Moe', 'z', 2, 1], ['rask', 'Rask', 'z', 3, 1], ['sand', 'Sand', 'r', 2, 3]];
  function waves(kind, x, y, w, a, c, sw, more) {
    var n = Math.round(w / (a * 2)), d = 'M' + r1(x) + ' ' + r1(y), i;
    for (i = 0; i < n; i++) d += kind === 'z' ? 'l' + r1(a) + ' ' + r1(-a) + 'l' + r1(a) + ' ' + r1(a) : 'q' + r1(a) + ' ' + r1(-a * 2) + ' ' + r1(a * 2) + ' 0';
    return line(d, c, sw, more);
  }
  function crosses(n, x, y, w, a, c, sw, more) {   // n and a gap, n and a gap, as far as there is room
    var d = '', step = a * 2.5, X = x, k = 0; while (X + a * 2 <= x + w + 0.1) { if (k < n) d += 'M' + r1(X) + ' ' + r1(y) + 'l' + r1(a * 2) + ' ' + r1(a * 2) + 'M' + r1(X + a * 2) + ' ' + r1(y) + 'l' + r1(-a * 2) + ' ' + r1(a * 2); k = (k + 1) % (n + 1); X += step; }
    return line(d, c, sw, more);
  }
  function boat(masts, x, y, a, c, sw, more) {     // a: half the length of the hull
    var d = 'M' + r1(x - a) + ' ' + r1(y) + 'q' + r1(a) + ' ' + r1(a * 0.9) + ' ' + r1(a * 2) + ' 0z', i;
    for (i = 0; i < masts; i++) { var X = x + (i - (masts - 1) / 2) * a * 0.62; d += 'M' + r1(X) + ' ' + r1(y) + 'v' + r1(-a * 1.35) + 'l' + r1(a * 0.42) + ' ' + r1(a * 0.95) + 'h' + r1(-a * 0.42); }
    return line(d, c, sw, more);
  }
  function houseSvg(h) { var c = '#2f5f86'; return '<rect width="64" height="48" rx="2" fill="#efe7d4"/>' + boat(h[4], 46, 14, 11, c, 1.7) + line('M5 14h22M5 9h14', '#c9bb9a', 1) + crosses(h[3], 5, 24, 54, 2.1, c, 1.5) + waves(h[2], 4, 43, 56, 4, c, 1.8); }
  function shawlSvg(lit) {
    var rnd = dice(1881), s = '<rect width="340" height="240" fill="' + (lit ? '#c6bfae' : '#8b8a84') + '"/>', x, y, c = lit ? '#1f5580' : '#77818a', d = '';
    for (y = 6; y < 240; y += 8) for (x = (y / 8 % 2 ? 4 : 0); x < 340; x += 8) d += 'M' + x + ' ' + y + 'l4 4 4-4';
    s += line(d, lit ? '#b3ab97' : '#7f7e78', 1);
    for (x = 0; x < 9; x++) s += blob(rnd() * 340, rnd() * 130, 8 + rnd() * 10, 5 + rnd() * 6, rnd, lit ? '#d9d2c0' : '#85847e', ' opacity=".7"');
    s += boat(2, 268, 92, 40, c, lit ? 6 : 4, ' stroke-dasharray="5 3.2" stroke-linecap="butt"') + crosses(3, 14, 142, 316, 9, c, lit ? 5 : 3.4, ' stroke-dasharray="4.6 2.6" stroke-linecap="butt"') + waves('r', 10, 218, 320, 16, c, lit ? 6 : 4, ' stroke-dasharray="5 3" stroke-linecap="butt"');
    return s + line('M0 234h340', lit ? '#8d8571' : '#6b6a65', 3);
  }
  // ---- the last page of the baptisms of old Skarth: kept by houses, each under its own border
  var PAGE = [
    ['eide', [['1877. Mar. 4.', 'Boy.', 'Born Mar. 1.', 'JON'], ['1879. Jan. 2.', 'Girl.', 'Born yesterday.', 'LIV'], ['1881. Jan. 2.', 'Boy.', 'Born yesterday.', 'NILS']]],
    ['aune', [['1877. Nov. 11.', 'Girl.', 'Born Nov. 9.', 'SIGNE'], ['1879. Aug. 10.', 'Boy.', 'Born Aug. 7.', 'PEDER'], ['1881. Jan. 2.', 'Girl.', 'Born yesterday.', 'SUNNIVA']]],
    ['berg', [['1878. June 2.', 'Girl.', 'Born May 30.', 'RAGNA'], ['1881. Jan. 2.', 'Girl.', 'Born Dec. 27.', 'INGA']]],
    ['hagen', [['1876. Jan. 2.', 'Girl.', 'Born yesterday.', 'MALENE'], ['1880. Oct. 17.', 'Boy.', 'Born Oct. 15.', 'OLAV']]]
  ];
  var PAGE_H = 306, PAGE_AT = {};
  function pageSvg(lit) {
    var ink = lit ? '#5a2c16' : '#cdbf9f', s = '<rect width="340" height="' + PAGE_H + '" fill="' + (lit ? '#f1e2bb' : '#d8caa9') + '"/>', rnd = dice(81), i, y = 12;
    for (i = 0; i < 12; i++) s += blob(rnd() * 340, rnd() * PAGE_H, 20 + rnd() * 40, 10 + rnd() * 22, rnd, lit ? '#e6d3a4' : '#cdbd98', ' opacity=".6"');
    PAGE.forEach(function (b) {
      var h = HOUSES.filter(function (q) { return q[0] === b[0]; })[0];
      s += line('M12 ' + (y - 4) + 'h316', ink, 0.7, ' opacity=".5"') + waves(h[2], 16, y + 14, 64, 4, ink, 1.6) + crosses(h[3], 96, y + 5, 70, 3, ink, 1.5) + boat(h[4], 196, y + 9, 9, ink, 1.5);
      y += 22;
      b[1].forEach(function (r) { PAGE_AT[b[0] + '/' + r[3]] = y + 8; s += word(16, y + 12, 11, ink, r[0], '') + word(104, y + 12, 11, ink, r[1], '') + word(142, y + 12, 11, ink, r[2], '') + word(238, y + 12, 12.5, ink, r[3], ' font-weight="700"'); y += 19; });
      y += 9;
    });
    return s;
  }
  pageSvg(true);
  // ---- the crab: its bed, and the sea a long way under it
  // A pew from above, so many squares long: the seat, the back along one side, an end board at either end; and the
  // treble on its lip. Both about their own middle.
  function PEW(n, up, name) {
    var L = (n * 48 - 4) / 2;
    return '<g' + (up ? ' transform="rotate(-90)"' : '') + '><path d="M' + (4 - L) + ' -14H' + (L - 4) + '" stroke="#4a3018" stroke-width="8" stroke-linecap="round"/><path d="M' + (8 - L) + ' -2H' + (L - 8) + 'M' + (8 - L) + ' 15H' + (L - 8) + '" stroke="#4a3018" stroke-width="1.1" opacity=".5"/><path d="M' + (8 - L) + ' -16V16M' + (L - 8) + ' -16V16" stroke="#5b3d21" stroke-width="5" stroke-linecap="round"/>' +
      (name ? '<text y="11" text-anchor="middle" style="font-size:12px;letter-spacing:1px;fill:#2a1a0c">' + name + '</text>' : '') + '</g>';
  }
  var TREBLE = '<g stroke="#24382f" stroke-linejoin="round"><path d="M-9 -30q9-8 18 0v6H-9z" fill="#5f8a76" stroke-width="2.4"/><path d="M-36 30q9-8 10-26 2-28 26-28t26 28q1 18 10 26z" fill="#5f8a76" stroke-width="2.6"/><path d="M-36 30q36 11 72 0-36-9-72 0z" fill="#33503f" stroke-width="2.2"/><path d="M-25 8q25 6 50 0M-22 -8q22 5 44 0" fill="none" stroke-width="1.5" opacity=".55"/><path d="M-14 -17q-7 8-7 22" fill="none" stroke="#dcebe3" stroke-width="2.4" stroke-linecap="round" opacity=".7"/></g>';
  var CRAB = '<rect width="340" height="220" fill="#26343a"/><path d="M0 176l60-10 70 14 84-12 66 10 60-8v50H0z" fill="#1a2529"/><path d="M0 200q30-8 60 0t60 0 60 0 60 0 60 0 60 0v20H0z" fill="#31474e"/><rect x="16" y="76" width="256" height="122" rx="6" fill="#3d4a4a" stroke="#1a2324" stroke-width="2.4"/><path d="M26 88h236M26 188h236" stroke="#566565" stroke-width="1.6" stroke-dasharray="2 12" stroke-linecap="round"/><path d="M242 161L318 20" stroke="#5a4a38" stroke-width="9" stroke-linecap="round"/><path d="M242 161L318 20" stroke="#7b674e" stroke-width="4" stroke-linecap="round"/><path d="M318 22v62" stroke="#c9b88a" stroke-width="2.6"/><path d="M304 112q0-28 14-28t14 28l5 9h-38z" fill="#6f9180" stroke="#1a2324" stroke-width="2"/>';

  // ================================================================ PUZZLES
  var LOWHIGH = [{ id: 'low', label: 'Low', note: 'A3', dur: 2.2, color: '#3f6b63' }, { id: 'high', label: 'High', note: 'E5', dur: 1.4, color: '#b98a3a' }];
  function strokes(a, b, c) { var o = [], i; for (i = 0; i < a; i++) o.push('low'); for (i = 0; i < b; i++) o.push('high'); for (i = 0; i < c; i++) o.push('low'); return o; }
  function knell(title, a, b, c, prompt, more) { var s = { kind: 'sequence', check: 'end', voice: 'bell', title: title, prompt: prompt, pads: LOWHIGH, answer: strokes(a, b, c), max: a + b + c + 3, tapeHint: 'Silence', checkLabel: 'That’s the count' }, k; for (k in more || {}) s[k] = more[k]; return s; }
  var ANSWERED = { do: 'pset:rung sfx:bell', say: 'You give it back what it gave you, stroke for stroke. It goes out of your hand like a stone into a well. You listen for the bottom.', then: function (ctx) {
    var n = ['A', 'B', 'C'].filter(function (x) { return ctx.S.pf[x] && ctx.S.pf[x].rung; }).length;
    ['A', 'B', 'C'].forEach(function (x) {
      if (x !== ctx.me && ctx.S.p[x].joined) ctx.to(x, ['', 'In your hand, quite distinctly, something knocks. Somebody’s there; and it isn’t in the room.', 'It knocks again. It isn’t the same hand as before. It’s the same question, and somebody else is asking it.', 'And there’s a third one, from a good deal further off.'][n]);
    });
  } };
  var WHO_T = [{ id: 'child', t: 'who', text: 'child' }, { id: 'man', t: 'who', text: 'man' }, { id: 'woman', t: 'who', text: 'woman' }];
  S.puzzles = {
    // ---------------------------------------------------------------- who's there
    knock_a: { title: 'What the chip rang', can: 'isA !me.rung', worth: 15, spec: knell('What the chip rang', 1, 1, 2, 'Low is a tap on the thick edge, and high is a tap on the thin. Give it back exactly what it gave you at nine.'),
      hints: ['It rang low, then high, then low again. How many times each?', 'One low. One high. And then low, twice.', 'Low, high, low, low. (*Listen to the chip*, and it’s still in there.)'], solve: ANSWERED },
    knock_b: { title: 'What the clapper rang', can: 'isB !me.rung', worth: 15, spec: knell('What the clapper rang', 2, 5, 5, 'Low is the ball against the table, and high is the shank. Give it back exactly what it gave you at nine.'),
      hints: ['It rang low, then high, then low again. How many times each?', 'Two low. Five high. And then five low.', 'Low twice, high five times, low five times. (*Listen to the clapper*, and it’s still in there.)'], solve: ANSWERED },
    knock_c: { title: 'What the lump rang', can: 'isC !me.rung', worth: 15, spec: knell('What the lump rang', 2, 9, 3, 'Low is a knuckle on the thick of it, and high is a fingernail on the edge. Give it back exactly what it gave you at nine.'),
      hints: ['It rang low, then high, then low again. How many times each?', 'Two low. Nine high. And then three low.', 'Low twice, high nine times, low three times. (*Listen to the lump*, and it’s still in there.)'], solve: ANSWERED },
    counts: { title: 'Whom it rang for', worth: 30, can: 'heard',
      spec: { kind: 'deduce', title: 'Whom it rang for', seed: 'counts', reuse: true, doneText: 'Once each', prompt: 'Three people, three counts, and it isn’t even the same year. One of you knows how a bell counts. Say what each of you heard, and what year it is where you are.',
        cats: { what: ['Years of a life', 'how old?'], when: ['Years', 'what year?'] },
        lines: ['At Hask, in {ya}: for a {wa} of {aa}.', 'On Fennick Rock, in {yb}: for a {wb} of {ab}.', 'On Skarth, in {yc}: for a {wc} of {ac}.', 'And all three of them were born in {born}.'],
        blanks: { ya: { t: 'when', a: 'y1893' }, wa: { t: 'who', a: 'child' }, aa: { t: 'what', a: 'n12' }, yb: { t: 'when', a: 'y1936' }, wb: { t: 'who', a: 'woman' }, ab: { t: 'what', a: 'n55' }, yc: { t: 'when', a: 'y1974' }, wc: { t: 'who', a: 'woman' }, ac: { t: 'what', a: 'n93' }, born: { t: 'when', a: 'y1881' } },
        words: WHO_T.concat([{ id: 'n4', t: 'what', text: 'four' }, { id: 'n12', t: 'what', text: 'twelve' }, { id: 'n21', t: 'what', text: 'twenty-one' }, { id: 'n55', t: 'what', text: 'fifty-five' }, { id: 'n39', t: 'what', text: 'thirty-nine' }, { id: 'n93', t: 'what', text: 'ninety-three' },
          { id: 'y1868', t: 'when', text: '1868' }, { id: 'y1881', t: 'when', text: '1881' }, { id: 'y1893', t: 'when', text: '1893' }, { id: 'y1901', t: 'when', text: '1901' }, { id: 'y1936', t: 'when', text: '1936' }, { id: 'y1974', t: 'when', text: '1974' }]) },
      hints: ['The clerk has copied out how a bell counts, off a board: it’s in the pocket-book. Everybody else has only strokes. Read it to them.', 'The first low strokes say whether it’s a man, a woman or a child. The high ones are the tens of years, and the last low ones are the years over. So two, five, five is a woman, five tens, and five.', 'Hask, 1893, a child of twelve. Fennick, 1936, a woman of fifty-five. Skarth, 1974, a woman of ninety-three. Take the age from the year, each time.'],
      solve: { do: 'run:counted' } },

    // ---------------------------------------------------------------- one, one, two
    tinbox: { title: 'The black tin box', can: 'isB', worth: 20,
      spec: { kind: 'dials', title: 'The black tin box', prompt: 'OPENS TO THE NUMBER OF THE FACULTY, it says on the lid. A faculty’s the paper that the Church gives you when it says you may.', wheels: [0, 1, 2, 3].map(function () { return '0123456789'.split(''); }), answer: ['2', '6', '1', '4'], start: ['0', '3', '0', '9'] },
      hints: ['The faculty is the Court’s leave to sell this bell. Who’d have that in a pocket? And when?', 'Ask whoever’s at Hask to read you the top line of the paper in that good coat.', 'Faculty No. 2614. So: 2, 6, 1, 4.'],
      solve: { do: 'give:rep94 give:drawing give:chart sfx:unlock', say: 'The lid comes up with a small gasp. Mr. Strake gives a bigger one.\nThere isn’t much. There’s a report, on blue paper, two sheets. There’s a drawing of some sluice gates with a table under it. And there’s a chart, which has come apart along its folds into a dozen stiff squares of linen.\n@strake: Is there anything about the *inscription*?\nThere’s a name at the bottom of the blue paper. You’ve never seen the writing before in your life. But you know the name: you’ve just been talking to it.\n(You had better *read the report*.)' } },
    chart: { title: 'The chart of soundings', can: 'isB held:chart', worth: 25, spec: { kind: 'jigsaw', title: 'The chart of soundings', prompt: 'Twelve squares of linen that used to be one sheet. Put the letters along the top and the numbers down the side, and the red crosses will have to go where they belong.', rows: 4, cols: 3, svg: chartSvg(), seed: 'chart' },
      hints: ['Begin with the letters: A, B, C along the top edge. Then the numbers down the left.', 'The title runs along the bottom, and the two black squares with the door between them are in the top right.', 'Swap two pieces at a time. Once the left edge reads 1 to 8 and the top reads A to G, there are only the middles left.'],
      solve: { do: 'sfx:paper', say: 'It holds together, more or less. The churchyard at Hask, in squares, as somebody went over it with a pole. Everywhere that the pole found no bottom there’s a cross in red pencil: A6. B1, B4, B8. C4, C6, C8. D2. E5. F6. G4, G8.\nThe road comes in at A8, in the corner. The tower door’s at F1.\nYou’d better read that out to somebody.' } },
    name_k: { title: 'Whose candle it is', can: 'isC', worth: 25,
      spec: { kind: 'keys', title: 'Whose candle it is', ask: 'Say a name to him', prompt: '“When somebody comes who knows the name, I’ll tell it to them.” Kit Marrow has been waiting for that since 1893. He’s called Kristoffer now.', max: 12, answer: ['tansy', 'tansyloam'], checkLabel: 'Say it', failText: 'He shakes his head, quite kindly. He’s heard a good many names.', near: { kit: 'His head comes up. Then, very slowly, it goes down again. “No,” he says. “That’s the other one.”', kitmarrow: 'His head comes up. Then, very slowly, it goes down again. “No,” he says. “That’s the other one.”', sunniva: 'He doesn’t know it. Nobody does.', dorcas: '“She used to give me soup,” he says; and then looks as if he’d like to have that back.' } },
      hints: ['It’s a girl. He’d have known her when he was a boy; and he’s ninety-five.', 'Count back. He was fourteen in 1893. Ask at Hask who’s missing from her stool.', 'Her name is Tansy.'],
      solve: { do: 'sfx:hush', say: 'You say it. It’s only two syllables.\nHe takes his cap off his knee, and puts it on, and takes it off again.\n@krist: There. I thought it’d be a priest.\nHe looks at you. His eyes are the color of the sea on a day when nobody’s going out in it.\n@krist: Ask me. I’ve been eighty-one years getting ready.' } },
    photo: { title: 'The drowned parish from the air', can: 'isC held:photo', worth: 25,
      spec: { kind: 'lens', title: 'The drowned parish from the air', w: PW, h: PH, svg: photoSvg(false), under: photoSvg(true), zoom: 1.9, r: 50, at: [60, 60], markText: 'Something’s standing there', startText: 'Go over the mud with his reading glass.', missText: 'Mud, and the shadow of a cloud.',
        prompt: 'The whole drowned churchyard, one week in the summer of 1951. Somewhere under that mud there are walls. Somebody walking over it in the dark, with the ice on, would want to know which squares.',
        finds: [{ id: 'w1', x: PX + 3 * PC, y: PY + 2.5 * PC, r: 24, label: 'C3 and D3.', say: 'The churchyard wall. It stops at D3; and there’s a gap.' }, { id: 'w2', x: PX + 6 * PC, y: PY + 2.5 * PC, r: 24, label: 'F3 and G3.', say: 'The wall goes on again, after the gap.' }, { id: 'gate', x: PX + 3.5 * PC, y: PY + 3.5 * PC, r: 16, label: 'D4.', say: 'Two stone posts, close together, and no gate.' }, { id: 'chim', x: PX + 3.5 * PC, y: PY + 6.5 * PC, r: 16, label: 'D7.', say: 'A chimney. There’ll be a house under it.' }, { id: 'end', x: PX + 4.5 * PC, y: PY + 7.6 * PC, r: 18, label: 'E8.', say: 'The end of somebody’s garden wall.' }] },
      hints: ['There are five things to find. Stone throws a dark line on one side and a light one on the other, and mud doesn’t.', 'Two long walls lie on the same line, one on either side of a gap, in the third row down. Under them, and lower down, there are three smaller things.', 'Row 3: C and D, and then F and G. Then D4, D7 and E8.'],
      solve: { do: 'sfx:reveal', say: 'Five places where there’s stone standing. You write them down, in capitals, out of habit: C3, D3. F3, G3. D4. D7. E8.\n@krist: She’d have had a light up there, if there’d been one. She’d have been looking out for somebody.\nYou think that somebody is rather waiting to hear this.' } },
    weir: { title: 'Five wheels', can: 'isA', worth: 40,
      spec: { kind: 'dials', title: 'Five wheels', prompt: 'Five iron wheels in a row, from west to east, and every one of them’s stripped of its name. Each goes from shut, which is nought, to nine turns up. If you get it wrong you won’t drown anybody. You’ll only be too late.', wheels: [0, 1, 2, 3, 4].map(function () { return '0123456789'.split(''); }), answer: ['7', '9', '2', '0', '4'], start: ['0', '0', '0', '9', '0'] },
      hints: ['You need to know two things: how many turns each gate wants, and which wheel is whose. There’s one of you with a drawing of this weir, and one of you with somebody who’s still got the rhyme.', 'Hall first, and Village next. Eels last, with the River in front of them. The Mere is what’s left: that’s the middle one.', 'From the west: Hall Drain 7, Village Dyke 9, Mere Sluice 2, River Gate 0, Eel Trap 4.'],
      solve: { do: 'sfx:water until:21:56', say: 'The last wheel stops against the pawl. For a moment nothing happens at all.\nThen the whole weir leans. You feel it come up through the plank. Four gates are running, and one’s shut; and behind you, all over Hask Mere, from one side to the other, the ice lets go of a breath that it’s been holding since Christmas.\nIt doesn’t crack. It sits down. It goes down and down, in plates, with a noise like a thousand people putting away the good china; and the water goes out from under it, past your boots, black and in no hurry, toward the sea.\nOut in the dark there’s something that wasn’t there before. It’s a road.', them: 'In your hand, a long way down, a great deal of water has begun to move.' } },
    walk: { title: 'The way over', can: 'isA solved:weir', worth: 45,
      spec: { kind: 'walk', title: 'The way over', prompt: 'From the end of the road, at A8, to the tower door, at F1, a square at a time. There are places where there’s nothing under the mud, and there are places where there’s a wall. You can’t see either. There are two people who can.', cols: YARD.cols, rows: YARD.rows, start: YARD.start, goal: YARD.goal, closed: YARD.closed, walls: YARD.walls, deep: YARD.deep, svg: mudSvg(), goalLabel: 'the tower door', startText: 'Ask, and then step.',
        deepText: ['There isn’t anything there. You go in to the waist, and the cold goes up you like a shout. You crawl out the way you came, and begin again.', 'It lets you down gently, and then it doesn’t. You get an elbow onto something. You begin again.', 'You’d have sworn to that one. It takes a boot. You go back for it, and you don’t get it. You begin again.', 'In. Out. You’ve stopped being surprised by it. You begin again.'],
        wallText: 'Your shin finds it first: stone, under the mud, as high as your knee, with ice on it. You won’t get over that with a lantern and a can of tea.' },
      hints: ['You can find it by falling in; but there’s a chart on Fennick Rock with the deep places marked on it, and a photograph on Skarth that shows where the walls are. Same letters, and same numbers.', 'Deep: A6, B1, B4, B8, C4, C6, C8, D2, E5, F6, G4, G8. Walls: C3, D3, F3, G3, D4, D7, E8. So the only gap in the long wall’s at E3.', 'A8, A7, B7, B6, B5, C5, D5, D6, E6, E7, F7, G7, G6, G5, F5, F4, E4, E3, E2, F2, F1.'],
      solve: { do: 'sfx:drop until:22:03', say: 'Twenty squares, and then your hand’s on stone. The door of the drowned church stands a foot open, and the mud’s run in around it and frozen so. There’s room for you, if you hold your breath, and hold the lantern in front.\nYou look back. There’s one line of boot prints, across all of that, with a great many corners in it. Two people who’ve never been here have just walked you over.', them: 'In your hand, somebody lets out a long breath; and then there’s an echo on it. They’re indoors.' } },
    warm: { title: 'Cold', can: 'isA in:a_tower', worth: 30,
      spec: { kind: 'pick', title: 'Cold', cols: 2, count: 4, prompt: 'She’s stopped shivering, nearly. You know that people do different things about this. You know that some of them are wrong. Choose the four that aren’t. (Two people are holding their breath in your hand. They’ve both got something to read you; and the two things don’t agree.)',
        items: [{ id: 'wet', label: 'Get the wet things off her', sub: 'every stitch, and quickly' }, { id: 'brandy', label: 'Brandy', sub: 'Dorcas has put a flask in your pocket' }, { id: 'coat', label: 'Your dry coat', sub: 'around the two of you' }, { id: 'snow', label: 'Rub her hands and feet with snow', sub: 'hard, to bring the blood back' }, { id: 'tea', label: 'Hot sweet tea', sub: 'in sips' }, { id: 'feet', label: 'The lantern at her feet', sub: 'it’s the only fire you’ve got' }, { id: 'talk', label: 'Keep her talking', sub: 'about anything' }, { id: 'sleep', label: 'Let her sleep a little first', sub: 'she’s been up there for four hours' }],
        answer: ['wet', 'coat', 'tea', 'talk'] },
      hints: ['There’s a first-aid card on Fennick Rock, and there’s a station manual on Skarth. One of them’s thirty-five years newer than the other, and thirty-five years is a lot of people.', 'Warm the middle of her, and not the ends. Nothing that only makes her feel better. And nothing that lets her go to sleep.', 'The wet things off; your dry coat around you both; hot sweet tea, in sips; and keep her talking. No brandy, no snow, no lantern at her feet, and no sleep.'],
      solve: { do: 'sfx:hush', say: 'You do it in the order that it comes to you, and you talk the whole time. You ask her how many eels there were. She says forty-one. You ask her how many jackdaws. She says she hasn’t asked them to line up.\nYou’ve got her inside your coat, with her back against your shirt, and it’s like holding a bag of wet stones. She takes the tea in sips. She counts the sips.\nAnd then she begins to shake. She shakes until her teeth knock. It’s terrible; and out of your hand, in two voices, in two years, they tell you that it’s *good*.\nHer head’s under your chin. She’s going to need something to hold on to. Not a big thing. A word.\n(Whisper her one: *whisper*, and then any word you like. She’ll keep it.)' } },
    word_a: { title: 'A word to hold on to', can: 'isA solved:warm !saved_a', worth: 0,
      spec: { kind: 'keys', title: 'A word to hold on to', ask: 'Any word you like', prompt: 'One word, for her to hold on to while you carry her over. Choose a good one. She’s going to have it for a long time.', min: 3, max: 12, cmd: 'whisper {value}', commitLabel: 'Whisper it' }, hints: ['It can be anything. It only has to be one word.', 'A thing that’s warm, perhaps; or a place; or something that made you laugh.', 'Spell it out, and whisper it.'] },

    // ---------------------------------------------------------------- two, five, five
    word_b: { title: 'The word she was given', can: 'isB ch>=2', worth: 15,
      spec: { kind: 'keys', kept: true, title: 'The word she was given', ask: 'Say the word', prompt: 'Somebody gave her a word to hold on to, when she was twelve, and it was very cold. She’s never told it to a soul. She’d like to hear it from you.', min: 3, max: 12, answer: ['{kept:word}'], checkLabel: 'Say it', failText: '“No,” says Miss Loam, and turns over a sheet. “But it’s a nice word.”' },
      hints: ['You can’t guess it. Nobody could. There’s only one person who knows it, and they’ve got it from themselves.', 'Ask whoever’s at Hask what they whispered to the child on the tower.', 'It’s “{kept:word}.”'],
      solve: { do: 'sfx:hush clue:c_loam', say: 'You say it. “{Kept:word}.”\nMiss Loam puts the cap back on her pen. It takes her two tries.\n@loam: Yes. That’s right. That’s what it was.\n@loam: I’ve said that to myself in some very peculiar places. I said it all the way through the Board’s examination. I said it in the war, in a cellar.\n@loam: I’ve waited forty-three years to hear somebody else say it, and I’d got quite used to the idea that nobody would.\nShe moves the other cup across the table to you.\n@loam: Now. I’m Tansy. I expect you’ve worked that out. Sit down. You’re letting the heat look at you.', them: 'In your hand: a pen being put down; and a woman’s voice, dry as a biscuit, which says, “Sit down. You’re letting the heat look at you.”' } },
    daybook: { title: 'Money talks', can: 'isA held:daybook', worth: 30,
      spec: { kind: 'answer', title: 'Money talks', type: 'number', max: 9999, answer: 640, ask: 'When did Kit Marrow get a shilling for his tongue? (Four figures or three, without the point.)', prompt: '“There’s ten letters in it, and no two alike.” T.ES this evening, it says; and then M/S. He’s left you two prices that you know already.', near: { '1': 'That’s what he got. When did he get it?', '10': 'That’s what he got. When did he get it?', '641': 'The last letter’s the last letter. There are only ten figures, and it comes after nine.', '649': 'The last letter’s the last letter. It isn’t nine. Count them off on your fingers.' } },
      hints: ['Ten letters, no two alike: it’s stamped inside the cover. MONEYTALKS. And there are ten figures.', 'M is 1, O is 2, N is 3, and so on, and S at the end is nought. Try it on Dorcas’s pan: N/E. She told you what she got for that.', 'T is the sixth letter, E is the fourth, and S is nought. T.ES is 6.40.'],
      solve: { do: 'set:knew_640 clue:c_garrow sfx:pin', say: 'M is one, O is two, and so on down to S for nothing. Three and four for the pan. Two and six for Tobit’s candlesticks. Five shillings, no pence, to K. Marrow for opening the sluice. And then, at T.ES, a shilling. For his tongue.\nTwenty to seven.\nShe was up there ringing at twenty to seven. He’d been *told*. He sat in that chair, with his feet up, and knew it; and he’s been watching the clock ever since, as you’d watch an egg.\nAnd when you came down at half past nine, he said: What girl?\n(You’ll want a word with Mr. Garrow. *Ask him about twenty to seven*.)' } },
    one_man: { title: 'Three people who tie the same knot', worth: 35, can: 'ch>=2',
      spec: { kind: 'deduce', title: 'Three people who tie the same knot', seed: 'oneman', doneText: 'One man', prompt: 'A boy on a milestone. A boatswain on a rock. An old man with a candle. Put down what the three of you have noticed.',
        lines: ['They’re {who}.', 'He ties everything with {knot}.', 'The scar through his eyebrow is where she hit him with {thing}.', 'He’s carried it in his pocket ever since. He thinks that it’s a six. It’s {nine}.', 'And he got the name of Hale off {name}.'],
        blanks: { who: { t: 'who', a: 'one' }, knot: { t: 'how', a: 'more' }, thing: { t: 'what', a: 'figure' }, nine: { t: 'what', a: 'nine' }, name: { t: 'where', a: 'case' } },
        words: [{ id: 'one', t: 'who', text: 'one man, three times over' }, { id: 'line', t: 'who', text: 'a father, a son and a grandson' }, { id: 'three', t: 'who', text: 'three strangers' }, { id: 'more', t: 'how', text: 'one turn more than it needs' }, { id: 'less', t: 'how', text: 'one turn too few' }, { id: 'bow', t: 'how', text: 'a bow' },
          { id: 'figure', t: 'what', text: 'a figure off a hymn board' }, { id: 'hammer', t: 'what', text: 'the head of a hammer' }, { id: 'hag', t: 'what', text: 'a stone with a hole in it' }, { id: 'nine', t: 'what', text: 'a nine' }, { id: 'zero', t: 'what', text: 'a nought' }, { id: 'case', t: 'where', text: 'the side of a packing case' }, { id: 'grave', t: 'where', text: 'a gravestone' }, { id: 'pay', t: 'where', text: 'his father' }] },
      hints: ['Kit Marrow was fourteen in 1893. How old would he be in 1936? And in 1974?', 'Ask Tansy what she threw at him. Look at the hymn board in the nave: which figure’s gone? They hang by a hole at the top; and the hole in his lucky six is through the round end.', 'One man. One turn more than it needs. A figure off a hymn board; and it’s a nine. And there’s a packing case in the boathouse with HALE & SON on it.'],
      solve: { do: 'clue:c_oneman sfx:pin', all: 'Kit Marrow. Fourteen on the milestone, and fifty-seven on the rock, and ninety-five in front of his candle. He ran from her once; and he’s never in his life got any farther than that.\nAnd tonight, on Fennick, he’s on the same rock with the bell.' } },
    inquest: { title: 'Where everybody was', worth: 45, can: 'ch>=2',
      spec: { kind: 'alibi', liar: true, title: 'Where everybody was', doneText: 'Somebody was never where he said', startText: 'Tap a square, and then the place.', prompt: 'Four people on a rock, and three times of the night. What two of them mean to do tonight, they’ve told the keeper. What the other two did, it says in the Board’s report; and only the operator can read that. Read each other your halves. One of the four is lying.',
        who: [{ id: 'amos', name: 'Amos Tregar' }, { id: 'hale', name: 'Mr. Hale' }, { id: 'strake', name: 'Mr. Strake' }, { id: 'loam', name: 'Miss Loam' }],
        when: [{ id: 't1', name: '10:50' }, { id: 't2', name: '11:00' }, { id: 't3', name: '11:09' }],
        where: [{ id: 'watch', name: 'The watch room', short: 'Watch rm.' }, { id: 'kitchen', name: 'The kitchen', short: 'Kitchen' }, { id: 'engine', name: 'The engine room', short: 'Engine rm.' }, { id: 'gully', name: 'The gully head', short: 'Gully' }],
        notes: [
          { by: 'Amos Tregar:', who: 'amos', if: 'isB me.plan_amos', text: '“In the watch room, by myself, till one in the morning.”', is: ['all', [['only', 'amos', 't1', 'watch'], ['only', 'amos', 't2', 'watch'], ['only', 'amos', 't3', 'watch']]] },
          { by: 'Mr. Strake:', who: 'strake', if: 'isB me.plan_strake', text: '“In the engine room, alone, at ten to eleven. Tea with Miss Loam at eleven. Then in the engine room again, alone.”', is: ['all', [['only', 'strake', 't1', 'engine'], ['with', 'strake', 'loam', 't2'], ['only', 'strake', 't3', 'engine']]] },
          { by: 'Mr. Hale:', who: 'hale', if: 'isC me.read37', text: '“In the engine room at ten to eleven, getting warm. In the kitchen at eleven.”', is: ['all', [['at', 'hale', 't1', 'engine'], ['at', 'hale', 't2', 'kitchen']]] },
          { by: 'The report:', if: 'isC me.read37', text: 'A note at 10:50, in Miss Loam’s writing: quite alone down here.', is: ['only', 'loam', 't1', 'kitchen'] },
          { by: 'The report:', if: 'isC me.read37', text: 'A second note, at 11:00: we are two to tea now, and I am being told about tenor bells.', is: ['all', [['at', 'loam', 't2', 'kitchen'], ['with', 'strake', 'loam', 't2'], ['count', 'kitchen', 't2', 2]]] },
          { by: 'The report:', if: 'isC me.read37', text: 'At 11:00 there was nobody in the engine room.', is: ['empty', 'engine', 't2'] },
          { by: 'The report:', if: 'isC me.read37', text: 'At 11:09 the kitchen was empty.', is: ['empty', 'kitchen', 't3'] }
        ],
        answer: { 'amos@t1': 'watch', 'amos@t2': 'watch', 'amos@t3': 'watch', 'strake@t1': 'engine', 'strake@t2': 'kitchen', 'strake@t3': 'engine', 'loam@t1': 'kitchen', 'loam@t2': 'kitchen', 'loam@t3': 'gully', 'hale@t1': 'gully', 'hale@t2': 'gully', 'hale@t3': 'gully' } },
      hints: ['The keeper should ask Mr. Tregar and Mr. Strake where they’ll be tonight. The operator should read the report again. You each have only your own half of the notes.', 'There were two to tea at eleven: Miss Loam and Mr. Strake. So who else says that he was there? And if he wasn’t in the kitchen then, was he in the engine room at ten to, with a man who says that he was alone in it?', 'Amos: the watch room, all three times. Strake: engine room, kitchen, engine room. Miss Loam: kitchen, kitchen, gully. And Mr. Hale: the gully, all three times.'],
      solve: { do: 'set:know_hale clue:c_inquest sfx:string', all: 'Mr. Hale was never in the warm at all. He was at the head of the gully at ten to eleven, and he was there at eleven. At nine minutes past he was still there; and by then she’d gone out to see.\nHe didn’t know that she was behind the bell. Nobody told him. It was dark.\nIt isn’t nine minutes past yet.' } },
    talk: { title: 'What would have stopped him', can: 'isB C.what_stops solved:inquest chg_shackle med_given', worth: 50,
      spec: { kind: 'deduce', title: 'What would have stopped him', seed: 'talk', doneText: 'He puts it down', prompt: 'He has the ax up. He can’t see you: you’re only a noise behind a light. You’ll get five things in between one turn of the lamp and the next. The old man has told the operator what they’d have had to be, and in what order.',
        cats: { what: ['What to shout', 'shout what?'] },
        lines: ['{a}', '{b}', '{c}', '{d}', '{e}'],
        blanks: { a: { t: 'what', a: 'kit' }, b: { t: 'what', a: 'nine' }, c: { t: 'what', a: 'told' }, d: { t: 'what', a: 'medal' }, e: { t: 'what', a: 'alive' } },
        words: [{ id: 'kit', t: 'what', text: '“Kit Marrow!”' }, { id: 'hale', t: 'what', text: '“Mr. Hale!”' }, { id: 'nine', t: 'what', text: '“It was a nine that she threw at you.”' }, { id: 'six', t: 'what', text: '“It was a six that she threw at you.”' }, { id: 'told', t: 'what', text: '“You told Garrow. You told a grown man.”' }, { id: 'murder', t: 'what', text: '“You’re a murderer!”' }, { id: 'medal', t: 'what', text: '“She kept your Christopher.”' }, { id: 'bell', t: 'what', text: '“It’s only a bell.”' }, { id: 'alive', t: 'what', text: '“She’s alive. She’s behind the bell.”' }] },
      hints: ['You can’t guess the order. The old man on Skarth has had thirty-eight years to work it out. Ask the operator what he says.', 'First his own name, that nobody had had for forty-three years. Then something that only the two of them knew. And *last* that she’s alive: if you’d told him that first he’d have taken you for the devil.', '“Kit Marrow!” Then the nine. Then that he’d told a grown man. Then the Christopher. Then that she’s alive, and behind the bell.'],
      solve: { do: 'run:saved_b' } },

    // ---------------------------------------------------------------- two, nine, three
    box: { title: 'A box that opens to a word', can: 'isC ch>=3', worth: 15,
      spec: { kind: 'keys', kept: true, look: 'lock', title: 'A box that opens to a word', ask: 'Say what it opens to', prompt: 'It was an orange box once. Now it has brass letters on the front. She had the word off the clerk, when she was twelve, and very cold.', min: 3, max: 12, answer: ['{kept:word}'], checkLabel: 'Try it', failText: 'The lock doesn’t care for that. “Somebody’s not been listening,” says old Tansy, with her eyes shut.' },
      hints: ['It’s the word that she was given on the tower.', 'Ask whoever’s at Hask; or ask the keeper, who’s had to say it once tonight already.', 'It’s “{kept:word}.”'],
      solve: { do: 'give:ledger give:darned sfx:unlock', say: '“{Kept:word},” you say, and turn it up a letter at a time; and the lock falls open like somebody’s mouth.\n@oldtansy: There. Three of you, and it’s come out the same each time. You’d be surprised how rare that is.\nThere’s a ledger in it, a green one, and under that a square of old gray wool that’s nearly all darning. The rest is string.\n@oldtansy: You’ll want to read the one. And *I* want to know about the other.' } },
    shawl: { title: 'The border of the shawl', can: 'isA held:shawl', worth: 20,
      spec: { kind: 'lens', title: 'The border of the shawl', look: 'lamp', w: 340, h: 240, svg: shawlSvg(false), under: shawlSvg(true), zoom: 1, r: 52, at: [60, 60], markText: 'That’s part of it', startText: 'Move the lantern about behind it.', missText: 'Plain gray, and very well made.', prompt: 'With the light behind it the blue comes up. There are three things in that border. Whoever’s got the other end of this will want to know exactly what they are: what shape, and how many.',
        finds: [{ id: 'waves', x: 170, y: 208, r: 34, label: 'Waves.', say: 'They’re round ones, like a row of hills. They aren’t zigzags.' }, { id: 'cross', x: 62, y: 151, r: 40, label: 'Crosses.', say: 'Three, and a gap. Three, and a gap.' }, { id: 'boat', x: 268, y: 74, r: 42, label: 'A boat.', say: 'It has two masts.' }] },
      hints: ['Look along the bottom edge, and then above it, and then in the corner.', 'For each of them, it’s the details that count. Are the waves round, or pointed? How many crosses before the gap? How many masts?', 'Round waves. Three crosses and a gap. Two masts. Tell Skarth.'],
      solve: { do: 'sfx:reveal', say: 'Round waves. Three crosses, and a gap. And a boat, with two masts.\nTansy’s watching it come up, with her chin on her knees.\n@tansy: I used to think that was writing.\nIt is, you think. It’s only that none of you can read it. There might be somebody on Skarth.' } },
    sampler: { title: 'Nine houses', can: 'isC ch>=3', worth: 25,
      spec: { kind: 'answer', title: 'Nine houses', type: 'choice', cols: 3, ask: 'Whose border is on her shawl?', prompt: 'Nine houses, and nine borders, and every one of them’s nearly the next one. You’ve got a square of wool that’s all darning. But the shawl it came off is lying on a bed in Hask, in 1893, with somebody holding a lantern behind it.', answer: 'aune',
        options: HOUSES.map(function (h) { return { id: h[0], label: h[1], svg: houseSvg(h) }; }),
        near: { berg: 'Pointed waves. Ask the clerk to look again: are they round?', dahl: 'Two crosses, and a gap. How many does the clerk see?', eide: 'One mast. How many does the clerk see?', falk: 'Four crosses, and a gap. How many does the clerk see?', hagen: 'Three masts. How many does the clerk see?', moe: 'Hardly anything about that one’s right.', rask: 'That’s Halvard’s lot. Pointed waves, and one mast.', sand: 'Two crosses, and three masts. Ask the clerk to count.' } },
      hints: ['Three things tell them apart: the waves, the crosses, and the masts. The clerk can see all three, by lantern.', 'Round waves; three crosses, and a gap; two masts.', 'It’s Aune.'],
      solve: { do: 'set:know_aune sfx:pin', say: 'AUNE. Round waves, three crosses and a gap, and a boat with two masts.\n@eskil: Aune. They were at the third doorstep on the left, going down. There were seven of them.\nHe takes his glasses off.\n@eskil: There were seven of them on the stone.\n@dagny: Well, and now there’s eight. Get her the book.' } },
    register: { title: 'The drowned register', can: 'isC held:register', worth: 40,
      spec: { kind: 'lens', title: 'The drowned register', look: 'lamp', w: 340, h: PAGE_H, svg: pageSvg(false), under: pageSvg(true), zoom: 1, r: 56, at: [300, 20], markText: 'This is her', startText: 'Hold the lamp low, and come at it from the side.', prompt: 'He kept it by houses, and not by days: the house’s border, and under it all that were born to it. You need the right house. Then the right day; and somebody on Fennick has a paper about that. And it has to be a girl.', need: 1,
        missText: 'Somebody’s child. Not that one.', finds: [{ id: 'sunniva', x: 190, y: PAGE_AT['aune/SUNNIVA'], r: 9.5, label: '1881. Jan. 2. Girl. Born yesterday.', say: 'SUNNIVA.' }] },
      hints: ['First find the house: the border that you picked out on the sampler. Then you need a day.', 'The keeper has the workhouse’s paper, out of Miss Loam’s case. It’s dated January 7, 1881, and the surgeon says how old she was: six days. So what day was she born on?', 'The house of Aune: round waves, three crosses, two masts. Under it, a girl, baptized on January 2, 1881, “born yesterday.”'],
      solve: { do: 'set:know_name clue:c_name sfx:hush', say: 'You hold the lamp so low that you can smell the paper; and it comes up, brown, a letter at a time, as if somebody were writing it.\n1881. Jan. 2. Girl. Born yesterday. SUNNIVA.\nThat’s the last thing that he ever wrote in it. He’d have blotted it, and shut the book, and gone home in the rain.\nFather Eskil says it out loud. Then he sits down.\n@eskil: We’ve had it wrong. It’s been on the stone for ninety years. There weren’t eighty-one.\n@eskil: There were eighty-two; and one of them got *away*.', all: 'Sunniva. Sunniva Aune. Born on New Year’s Day, 1881, in the third house on the left, in a village that had two more days to go.' } },
    pews: { title: 'Seven pews and a bell', can: 'isA ch>=3', worth: 35,
      spec: { kind: 'blocks', title: 'Seven pews and a bell', prompt: 'They slide, in this mud, if you put your back into it. They don’t lift. Get the bell across to the open floor, under the tower, where there’s nothing for it to lean on.', rows: ['gc....', 'gch.ed', '..h.ed', '..ffed', 'TT..bb', 'TT.aaa'], goal: { id: 'T', x: 4, y: 0 }, door: 'n',
        looks: { T: { way: 'both', c: '#b9cdc2', label: 'The treble', svg: TREBLE }, a: { c: '#8f6c46', label: 'A pew', svg: PEW(3) }, b: { c: '#9c7850', label: 'A pew', svg: PEW(2) }, c: { c: '#8f6c46', label: 'A pew', svg: PEW(2, 1) }, d: { c: '#a8845a', label: 'A pew', svg: PEW(3, 1) }, e: { c: '#8f6c46', label: 'Annis Loam’s pew', svg: PEW(3, 1, 'ANNIS LOAM') }, f: { c: '#a8845a', label: 'A pew', svg: PEW(2) }, g: { c: '#9c7850', label: 'A pew', svg: PEW(2, 1) }, h: { c: '#a8845a', label: 'A pew', svg: PEW(2, 1) } } },
      hints: ['The bell can go any way you like. The pews only go along their own length. Make a road for it up the middle before you move it far.', 'Clear the right-hand side first: the two tall pews there have to come down before anything can go up.', 'If you’re stuck, start again and try to open the bottom row first. It can be done in twelve slides.'],
      solve: { do: 'sfx:creak', say: 'The last one goes over on its back in the silt with a sigh. The bell rocks; and sits up.\nIt’s standing clear. You only breathe on it, and it says something, high and small, that goes on long after you’ve stopped.\nBehind you there are boots on the stair, and a light, and somebody saying *mind the boards*.' } },
    crab: { title: 'The stores crab', can: 'isB ch>=3', worth: 30,
      spec: { kind: 'gears', title: 'The stores crab', w: 340, h: 220, svg: CRAB, pegs: [[46, 141], [96, 145], [144, 174], [192, 176], [242, 161], [100, 108], [196, 118]], drive: { peg: 0, r: 20, dir: 1 }, out: { peg: 4, r: 30, dir: 1 }, tray: [22, 22, 26, 26, 30], marks: { drive: 'HANDLE', out: 'DRUM' }, startText: 'Two wheels bite when their rims just touch.', prompt: 'The bell fell a foot, and took a good deal of the crab with it. There are five old wheels in the tray. Hang as many as you need, so that the handle turns the drum, and turns it the way the arrow points: up.' },
      hints: ['Each wheel turns the next one backward. Count how many there have to be in between for the drum to go the same way as the handle.', 'It wants three wheels in between. Go along the bottom row of pegs.', 'The big one (30) next to the handle, then a 26, and then a 22.'],
      solve: { do: 'sfx:unlock', say: 'You put your weight on the handle, and it all goes round. Six hundredweight of bronze takes a breath, and comes up off the rock, a tooth at a time.\n@hale: Vast. That’ll do. She’s clear.\nIt’s the first thing that he’s said for an hour that he didn’t have to think about.\n(It wants its tongue back. *Hang the clapper*.)' } },
    early: { title: 'How early the bell is', worth: 30, can: 'ch>=3',
      spec: { kind: 'clock', title: 'How early the bell is', face: 'roman', start: '9:00', step: 5, answer: '12:00', prompt: 'Each of you wrote down a bell that wasn’t there; and each of you has struck one, since, that made no sound in anybody’s hand. Put the times side by side. Then set the hands to when they’ll really ring: the strokes that you all heard at nine.' },
      hints: ['The clerk heard a stroke, in the cart shed, and wrote down when. Later on a lantern hit the bell; and when was that? Look at the other two in the same way.', 'Five past seven, and five past ten. Nine minutes past eight, and nine minutes past eleven. Twenty to nine, and twenty to twelve. It’s the same each time.', 'Three hours. So what you heard at nine will be struck at twelve.'],
      solve: { do: 'set:know_early sfx:chime clue:c_early', all: 'Three hours. Every time, it was three hours early.\n“An hour for every piece that’s gone out of it,” says an old voice, in the room on Skarth. “That’s what I’ve always thought. I can’t prove it.”\nSo nobody has rung at nine. Nobody has rung it at all, yet. It’s going to be rung at midnight. Tonight.\nAnd there’s the question, standing in all three of your rooms at once, with its hat in its hand. *By whom?*' } },

    // ---------------------------------------------------------------- midnight
    ring_a: { title: 'For a child of twelve', can: 'isA ch=4 in:a_nave know', worth: 20, spec: knell('For a child of twelve', 1, 1, 2, 'The thick of the lip is the great bell, and the shoulder is the small one. Ring what you heard. She’s standing right beside you. RING FOR NO ONE LIVING, the board says; and for once you’re going to do what it says on the bell instead.', { checkLabel: 'Let it ring', doneText: 'I call the living' }),
      hints: ['It’s what the chip rang, at nine, when you didn’t know what it was.', 'One, one, two.', 'Low. High. Low, low.'], solve: { do: 'run:rang_a' } },
    ring_b: { title: 'For a woman of fifty-five', can: 'isB ch=4 in:b_gully gave_a', worth: 20, spec: knell('For a woman of fifty-five', 2, 5, 5, 'Swing the clapper to the thick of the lip for the low ones, and lay it against the shoulder for the high. She’s got her hand out, and is nearly touching it.', { checkLabel: 'Let it ring', doneText: 'I call the living' }),
      hints: ['It’s what the clapper rang in your two hands, at nine.', 'Two, five, five.', 'Low twice. High five times. Low five times.'], solve: { do: 'run:rang_b' } },
    ring_c: { title: 'For a woman of ninety-three', can: 'isC ch=4 in:c_street old_gone know', worth: 20, spec: knell('For a woman of ninety-three', 2, 9, 3, 'Low on the lip. High on the shoulder. There’s nobody left in your hand. There’s an old man beside you, who’s got his cap off. “Go on,” he says. “I’m here.”', { checkLabel: 'Let it ring', doneText: 'I mourn the dead' }),
      hints: ['It’s what the lump rang, at nine.', 'Two, nine, three.', 'Low twice. High nine times. Low three times.'], solve: { do: 'run:rang_c' } }
  };

  // ================================================================ WHAT HAPPENS IN BETWEEN
  // What the others get through their pieces of the bell. From midnight on some of them have given theirs away, and nothing goes to those.
  function across(ctx, t) {
    ctx.S.lanes.forEach(function (x) {
      if (x === ctx.me || !ctx.S.p[x].joined || ctx.S.pf[x].still) return;
      var s = typeof t === 'string' ? t : t[x] || t.any;
      if (s) ctx.to(x, s);
    });
  }
  // B has seen to something; and in 1974 a typed page no longer says what it said.
  function moved(ctx) {
    ctx.to('C', ctx.S.items.rep37 === 'C'
      ? 'There it goes again: the same voice, a hair to the left of where you had it. It’s the Board’s paper, in your pocket. It isn’t saying what it said. (*Read the report*.)'
      : 'There it goes again: the same voice, a hair to the left of where you had it. It’s coming from the lighthouse, from that tin box.');
  }
  // What B has tried so far, put by B or told of B.
  function tried(St, own) {
    var F = St.flags, who = own ? 'You’ve ' : '{B} has ', out = [];
    if (F.chg_shackle) out.push(who + 'changed the shackle; and now it’s the strop that goes.');
    if (F.chg_lamp) out.push(who + 'hung up a lamp; and all that it shows is somebody standing there.');
    if (F.chg_stay) out.push(who + 'asked her to stay in; and she said thank you, and went out.');
    if (F.chg_knives) out.push(who + 'got every knife on the rock into one pocket; and there’s an ax.');
    return out.join(' ');
  }

  S.scripts = {
    // ---------------------------------------------------------------- one person, three times
    counted: [{ all: 'Twelve, in 1893. Fifty-five, in 1936. Ninety-three, in 1974. You each do the sum; and you can hear the other two doing it.\nIt comes out at 1881. All three times.\nEither that’s three people who happen to have been born in the one year. Or it’s one.\nAnd nobody’s dead. Not that you’ve heard. It isn’t half past nine yet. You don’t ring a passing bell for somebody who’s *going* to.\nThere are two hours and a half of the year left.', do: 'bsfx:chime ch:1' }],

    // ---------------------------------------------------------------- HASK
    chapel_door: [
      { if: 'ch>=4', say: 'They’ve stopped singing. There are two hundred people out on the bank in the dark, with their hats in their hands. They’re listening.' },
      { if: 'ch>=2', say: 'You open it a crack. They’ve gone back in, and begun again at the first verse. It’s the same hymn, and there are the same two hundred people singing it, and it doesn’t sound the same at all.' },
      { if: 'told_parish', say: 'Every lamp in the chapel’s lit, and both of the doors are open, and there’s nobody in it. The hymnbooks are lying face down along the benches, holding their places. There’s one very small glove.' },
      { if: 'kit_told', do: 'set:told_parish sfx:hush', say: 'You go over the way, and in.\nIt takes you as long to get up that aisle as it takes them to sing four lines. You’ve still got your hat on. You hold up the Court’s paper, because it’s the only thing you’ve got to hold up; and it turns out that you can shout.\n“There’s a child on the tower!”\nIt doesn’t stop all at once. It goes out from the front, a bench at a time, until there’s one old man by himself at the back, with his eyes shut, holding the note. Then there isn’t.\nAnd a long way off, over the ice, quite clear: one stroke of a small bell.\nNobody breathes.\nOne more.\nTobit Loam’s on his feet. He goes down the aisle past you with the hymnbook still in his hand; and then they’re all going, and you can hear him outside. Every ax. Round by the far bank, where it’s narrowest. The ice won’t carry a man, so they’ll have to cut a road through it, and pole a punt in.\n“How long?” you ask somebody.\nHe’s got his coat half on. He doesn’t look at you.\n“Through that?” he says. “Morning.”',
        them: 'In your hand, a whole roomful of singing stops, a row at a time. Then there’s nothing at all. Then, so far off that you couldn’t swear to it, there’s one stroke of a very small bell.' },
      { if: 'ch>=1', say: 'You open it a crack. Two hundred backs, steaming, and a hymn with nine verses. You’ve no reason to stop them. All you’ve got is a girl who’s late for her supper.\nYou shut it again.' },
      { say: 'You open it a crack. Two hundred backs, steaming, and a hymn with nine verses. What you’ve got is a thing in your pocket that rings. You shut it again.' }
    ],
    kit_breaks: [{ do: 'set:kit_told stoptalk clue:c_tower sfx:page', say: 'You hold the weir book where the light from the inn gets to it, and read him the end of the page. Kit Marrow asking what time the water is lowest. He said no reason. “There is always a reason,” you read. “Gone to see.”\nHe knows whose writing it is. You can watch him know it.\n@kit: She sat on it. On the bell. She wouldn’t get *off*. I said the water’s coming. I said.\n@kit: She’ll have gone up the tower. She’d have had the sense to go up, and not down.\nYou ask him who else he’s told.\n@kit: I told—\nHe stops. He’s looking past you, at the inn: at the window with the fire in it, and the back of somebody’s head against the fire. He looks at it as you’d look at a dog that you’d thought was yours.\n@kit: That’s me told.\nAnd he’s off the milestone, and running. Not to the inn. Not for help. Away, down the Wendmouth road, with his arms wrapped around his head. You shout his name. You can hear his boots on the ruts for a long time.',
      them: 'In your hand, somebody’s running away, on frozen ground, and {A} is shouting a name after them. The boots don’t stop. After a while there’s only {A}, breathing.' }],
    wheels: [
      { if: 'solved:weir', say: 'They’re where they ought to be. You take your hands off, and put them in your pockets.' },
      { if: '!kit_told', say: 'Five iron wheels, and every one of them would turn. This is Tobit Loam’s weir, with a parish on either side of it that lies lower than the river does. You’d want a better reason than wondering.' },
      { if: '!told_parish', say: 'You’ve got both hands on the first of them when it comes to you that nobody knows where you are. If you go in out there, they’ll find your hat, and they’ll find it in the spring. There are two hundred people up at the chapel, with lanterns, and ropes. (It’s over the way from the Bittern, through the north door.)' },
      { if: '!held:can', say: 'You’ve a lantern. You think of six hours on a plank floor in December, in wet wool; and that what you’ve got to bring to that is a lantern. Dorcas will have something hot. Dorcas always has something hot.' },
      { do: 'puzzle:weir', say: 'Five iron wheels in a row, and over each of them four brass screws where there used to be a name. They all turn. That’s what’s wrong with them. What you want is to let the mere out from under its own ice, and then to hold the tide off the hole; and somebody, some time, must have worked out how.' }
    ],
    // the first of the three strokes that nobody heard at the time: five past ten, and it was in the pocket-book at five past seven
    knock5: [{ once: 'knock5', do: 'until:22:05 sfx:bell set:gone_knock clue:three_hours', say: 'You go in at the door sideways, because of the silt, and the lantern swings on its ring, exactly as Dorcas said it would; and the iron of it goes into the rim of the bell.\nOne stroke. Low. Quite near.\nYou get your hand flat on the bronze, to stop it. It takes a long time to stop.\nAnd then you go on standing there, because you know that stroke. You’ve got it in your pocket-book. “7.05. One stroke of a bell, low, quite near.” You wrote that down in a cart shed, three hours ago.\nYour watch says five past ten.\nThe chip, in your other hand, hasn’t made a sound.\nAnd through the floor over your head, not very loud:\n@tansy: That wasn’t *me*.',
      them: 'In your hand, {A} draws in a breath. From the sound of it, you’d have expected to hear something just before. There wasn’t anything.' }],
    silt: [
      { if: 'held:medal|med_given', say: 'The silt takes a print like wax. The bigger boots come in, and stop at the bell, and go out again. The small ones only come in.' },
      { do: 'give:medal sfx:pickup', say: 'Somebody’s been before you. The silt takes a print like wax, and there are two pairs of boots in it. The bigger pair come in at the door, and stop at the bell, and go out again, in much longer steps. The small pair only come in.\nWhere the two of them stood, something shines when you move the light. It’s a medal, on a bit of cord, and the cord has snapped.' }
    ],
    shut_garrow: [
      { if: 'garrow_shut', say: 'The coal-hole says something about a lawyer. Nobody takes it up.' },
      { do: 'set:garrow_shut stoptalk sfx:lock', say: 'You put the day-book down on the table in front of him, open, and read him the line with the points put in. “Dec. 31. To K. Marrow, for his tongue, at twenty to seven this evening. One shilling.”\nHe looks at the long clock. He’s doing a sum. You can see him come to the end of it, and go back, and do it again in case it’s any better.\n@garrow: Now, what you want to remember is that nobody could have *got* to her. Not on that ice. So where was the use in upsetting everybody? On New Year’s Eve? I thought of it as a kindness.\n@garrow: And she’s upstairs in the warm, isn’t she? So that’s nobody the worse. Look here. I’d give—\nThere’s a scrape. Dorcas has taken the poker down off its hook.\n@dorcas: I had three and fourpence off you.\nShe opens the door of the coal-hole with her other hand.\n@dorcas: In.',
        them: 'In your hand, a bolt goes across; and a stout voice, from behind something, offers somebody ten shillings. Then it offers them a pound.' }
    ],
    give_medal: [{ do: 'remove:medal set:med_given', say: 'She takes it from you by the edge, and turns it over, and reads the back of it with her finger.\n@tansy: I had hold of that. He *pulled*.\nYou thread it on the bootlace, which she still won’t have off.\n“There,” you say. “That’s what it’s for. Keep the cord.”\nShe looks down at it. You can see her rule a line, and put it in the other column.\n@tansy: I’ll mind it for him. He’ll want it back.',
      then: function (ctx) {
        across(ctx, {
          B: ctx.S.p.B.room === 'b_kitchen'
            ? 'In the iron, a small voice, very decided: “I’ll mind it for him. He’ll want it back.”\nAnd across the table Miss Loam puts her hand up to her collar, as you’d check that you’d remembered a brooch. There’s a tin medal on the black cord, rubbed almost flat.\nIt’s always been there. It wasn’t there a moment ago.'
            : 'In the iron, a small voice, very decided: “I’ll mind it for him. He’ll want it back.”\nAnd you get the feeling of having left something out of the log; something small, and on a cord.',
          C: 'In the lump, a small voice, very decided: “I’ll mind it for him. He’ll want it back.”'
        });
      } }],
    give_stone: [{ do: 'remove:hagstone set:stone_back', say: 'She takes the stone, and puts it to her eye, and looks at you through the hole for a good while.\n@tansy: You look all right.\nShe puts it under the pillow.' }],
    shawl_out: [
      { if: 'ch>=4', say: 'The lid’s on, and the string’s tied. She did it herself, so nobody’s going to get it undone in a hurry.' },
      { if: 'held:shawl', do: 'puzzle:shawl' },
      { do: 'give:shawl sfx:pickup puzzle:shawl', say: '@tansy: It’s right at the bottom. No. You’re doing it *wrong*.\nShe gets it out herself, in the end, a corner at a time, and holds it up against your lantern by two fingers. Every stitch has a small light in it.' }
    ],

    // ---------------------------------------------------------------- FENNICK ROCK
    fit_shackle: [{ do: 'remove:shackle set:chg_shackle sfx:lock', say: 'You lie down flat on your stomach, with both of your arms out over nothing, and the bell breathing on the back of your neck. The ten goes on alongside the five. The pin goes home at the third try. Then you take the five away, and hold it up to the next turn of the light.\nThere’s a bright line across the crown of it, like a hair. It had already started.\nYou throw it in the sea.', then: moved }],
    hang_lamp: [{ do: 'remove:handlamp set:chg_lamp sfx:click', say: 'You hang the lamp on the post at the gully head. So now there’s a bit of wet rock that you can see, and one side of a bell, and a good deal more dark than there was before.', then: moved }],
    ask_stay: [{ do: 'set:chg_stay', say: 'You ask her if she’d mind staying in tonight. You say that the rock’s greasy. You say that there’s nothing out there to see. You don’t say the rest of it.\nShe looks at you very kindly over her glasses.\n@loam: That’s good of you. Thank you.\nIt comes to you some time afterward that she didn’t say yes.', then: moved }],
    all_knives: [{ do: 'give:knives set:chg_knives sfx:pickup', say: 'So that’s every knife on Fennick Rock, in one pocket. You feel like somebody who’s hidden the matches.', then: moved }],
    at_gully: [
      { if: '!C.what_stops', say: 'He’s standing with his back to you, and one hand flat on the tarpaulin. The ax is held down along his leg, like something that he’s ashamed of.\nWhat do you *say*? You’ll get one go at it. There’s only one man in the world who could tell you; and he’s on Skarth, and he’s ninety-five, and somebody else would have to ask him.' },
      { if: '!chg_shackle', say: 'You’ve got as far as opening your mouth, when the bell moves, and you look up. There’s one five-hundredweight shackle between that and the rock. You could talk till you were blue. Talking won’t mend that.' },
      { if: '!med_given', say: 'You know what he’d want to hear. One of the things is about a medal, on a cord. And you’ve looked; and there’s nothing on her cord. You can’t go telling him a thing that isn’t so.\n(It’s in somebody’s pocket, at Hask. It’s been there since ten o’clock.)' },
      { do: 'puzzle:talk', say: 'He’s standing with his back to you, and one hand flat on the tarpaulin. You can hear him breathing from here. He’s got the ax up on his shoulder now, like a man who’s waiting for a train.\nYou know what to say. It only matters what order it comes in.' }
    ],
    saved_b: [{ do: 'until:23:09 sfx:bell set:saved_b set:chg_lamp remove:handlamp stoptalk', say: 'You don’t shout. You say them one at a time, with a gap after each, as you’d count.\n“Kit.”\nThe ax has gone up over his head. It stops there.\n“She threw the nine at you. Off the hymn board. You’ve still got it.”\n“You told. You went straight in, and told a grown man, and you were fourteen.”\n@hale: He gave me a *shilling*.\n“She kept your Christopher. She’s got it on.”\nHis hand goes to his neck, to where it isn’t.\n“She’s alive, Kit. She’s behind the bell.”\nThe light comes round overhead, and in it he’s fourteen. Then it’s gone on, and he’s a man of fifty-seven in oilskins, with somebody else’s ax; and he bends down and puts it on the rock, very carefully, as if it were asleep.\nAnd the strop, which is cut nearly through, goes, with a crack like a tree. The bell drops a foot, and your shackle takes it. It swings in, and hits the rock: twice, quick.\nThere isn’t a sound from the iron under your arm. You’ve got it written down. “20.09. A bell, twice, quick, close to.”\nThen somebody comes out from behind it, holding on to her hat.\n@loam: I got down, Kit.',
      then: function (ctx) {
        across(ctx, {
          A: 'In your hand, somebody’s saying things in a wind, one at a time, with gaps. Then there’s a crack, like a tree coming down. Then there’s the longest wait of your life.\nThen a woman’s voice, dry, and small, that you know very well in another size:\n“I got down, Kit.”',
          C: 'The whole island goes quiet. You’ve come out into the lane without deciding to, with the lump against your ear.\nThere’s a crack. There’s nothing. There’s nothing. Then a woman’s voice, dry, and small, and as near as your own collar:\n“I got down, Kit.”\nAnd something’s lit, at the end of the lane, that wasn’t.'
        });
        ctx.act('ch:3 move:B:b_kitchen move:A:a_room move:C:c_village');
      } }],
    casepaper: [
      { if: 'held:unionnote', say: 'The case is empty of it, and she’s put a pencil in its place, so as to know where it goes.' },
      { do: 'give:unionnote sfx:paper', say: 'She undoes the strap herself. It’s in the lid, in the pocket where other people keep a photograph.\n@loam: It’s the only account that I’ve ever had to leave open. There’s a girl, and there’s a boat, and there’s nobody’s name. Read it out to somebody, would you? I’ve stopped being able to see it.' }
    ],
    hang_clapper: [
      { if: 'hung', say: 'You’ve tried it. It fits. It’ll be wanted, and not yet.' },
      { if: '!solved:crab', say: 'The bell’s lying over against the rock on one lip. There isn’t room in there for your arm; never mind this.' },
      { do: 'set:hung sfx:lock', say: 'You get in under it, on your back, with your head and shoulders inside, and Mr. Hale holds on to your legs. It’s like being in somebody’s hat. You find the staple with your fingers. The eye of the clapper goes over it, and the pin goes through; and you let go.\nAnd it’s a rock, at night. There were two rooms, with the lamps lit, that you’ve had on the other side of your arm since nine o’clock; and they’ve gone.\nYou’ve got both arms around it again before you know that you’ve moved. And there they are. One of them’s asking where you went.\nSo it fits. You take it out again. It can wait until it’s wanted; and then you’ll keep one hand on it.',
        them: 'One of the rooms goes out, like a lamp. You’ve time to say “{B}?” You’ve time to say it twice.\nThen it’s lit again, and somebody in there is breathing as if they’d been under water.' }
    ],

    // ---------------------------------------------------------------- SKARTH
    boardbox: [
      { if: 'held:rep37', say: 'String. There’s a great deal of it, and none of it’s long enough for anything. You’ve got what was underneath.' },
      { if: 'ch<1', say: '@dagny: It’s only string. The top half.' },
      { do: 'give:rep37 sfx:paper', say: 'Under the string there are the Board’s old papers, that nobody has asked for in years: bills for whitewash; a letter about a ham; and one typed sheet, with a rust mark where the clip was, that has FENNICK ROCK at the top of it.\n(*Read the report*.)' }
    ],
    what_stops: [{ do: 'pset:what_stops', say: 'You ask him what would have stopped him.\nHe doesn’t ask you what you mean. He’s been at that one for thirty-eight years.\n@krist: Not “It’s only a bell.” I *knew* what it was. And not “Murder.” I’d called myself that since I was fourteen. I was used to it.\n@krist: My name, first. The one my dad gave me. Nobody had had that in their mouth for forty-three years. I’d have looked round.\n@krist: Then what she threw at me. What it *was*. There was only her and me there, see. Nobody could know, who hadn’t had it from her.\n@krist: Then that I told. I went in, and told a grown man, and I was fourteen. Nobody’s ever said that to me. I’ve never said it to myself.\n@krist: Then my Christopher. If she’d kept it.\n@krist: And *then* that she’s alive. Last. If you’d told me that one first, I’d have taken you for the devil; and I’d have let go.\nThe candle’s shaking. You put your hand around his, to keep it still; and it isn’t the candle.',
      them: 'In your hand, an old man’s talking, very slowly, with a good deal of sea behind him. You can’t get the words. {C} isn’t interrupting.' }],
    meet_old: [
      { if: 'ch>=4', say: 'The stove’s been banked up, and the chair’s been pulled close.' },
      { once: 'meet_old', say: '“You took your time,” says somebody, from the bed by the stove.\nYou’d know that voice anywhere. You’ve never heard it before. You’ve heard it every day since March.\nAt nine o’clock she was twelve. By half past ten she was fifty-five. You’ve sat with a bit of bronze against your ear, and listened to two people carry her, one of them over a mile of mud, and one of them off a rock; and here she is, where they’ve put her down. She isn’t very big.\n@krist: Shut the door. She feels the draft.\n@oldtansy: I do not feel the draft. I *mention* it.\n@oldtansy: Come here, where I can see you. That’s it. Oh, you’ve got their faces on. Both of them.' }
    ],
    // the third of the strokes: twenty to twelve, and it was on the pad at twenty to nine
    hook_bell: [
      { if: 'hooked', say: 'You’ve done that. It said one thing. You’ve got it down.' },
      { do: 'set:hooked until:23:40 sfx:bell', say: 'You hold it by the last foot of the ash, and lean out over the pool. The far end goes about like somebody trying to find a keyhole in the dark. Then it finds the lip.\nOne stroke. Dull; as if it were under water. It nearly is.\nAnd the lump, in your other hand, hasn’t made a sound.\nYou stand there with your sleeve dripping. You know that stroke. You’ve had it on the pad by your elbow since before any of this started. 2040. ONE STROKE, DULL, AS IF UNDER WATER.\nIt’s twenty to twelve.',
        them: 'In your hand, {C} says a word that you’re not supposed to use on the air; and then, for a long time, nothing.' }
    ],

    // ================================================================ MIDNIGHT
    rang_a: [{ do: 'sfx:bell', say: 'You don’t ring it for her. You ring it *at* her. She’s standing there, in your coat, with her lips moving.\nLow. High. Low, low.\nBehind you the water’s coming in at the door. She’s counting the strokes out loud, to have them right.\nAnd it’s nine o’clock. Not here. But you can feel it, as you can tell with your eyes shut that somebody has opened a door. It’s nine o’clock, and somebody up under the eaves of the Bittern has just put a hand into a coat, for a pocket-book.\n@tansy: That was it. That was what you *heard*.\n@tansy: And I wasn’t even dead.\nOn the bank, where the water stops, two hundred people have taken their hats off. Nobody’s told them to.\n(There’s one thing left to do with the chip. When you’ve said what you’ve got to say to the two of them, *give the chip to Tansy*.)',
      then: function (ctx) { across(ctx, 'Nothing. Not so much as a hum. But there’s a place in the quiet, at Hask, that’s exactly as long as four strokes of a bell.\nAnd then somebody small, and rather cross: “And I wasn’t even *dead*.”'); } }],
    give_chip: [{ do: 'remove:chip set:gave_a pset:still', say: 'It’s a curl of bronze the size of a crown. There’s a kitchen in it, and a wind; and there’s a stove. You find that there isn’t anything to say that’s the right size, so you say their names.\n“{B},” you say. “{C}.”\nShe holds the ends of the lace out to you. You thread it on, next to the tin saint, and she ties it herself, the way he showed her, over, and under, and through; and then puts in one more.\n@tansy: It’s for them, isn’t it? I’ll see that they get it. I don’t lose things.\nYour hand’s empty. You keep shutting it.\nThere’s one page left in the pocket-book. Whatever you put on that will get to Skarth. It’ll only take its time. (*Write*, and then whatever you want to say.)',
      then: function (ctx) {
        across(ctx, {
          B: 'Your own name, said quite close. {C}’s. Then one of the rooms goes out, like a lamp.\nMiss Loam has put her hand to her collar. Next to the medal, on the same black cord, there’s a curl of bronze, worn as thin as a leaf. She holds it up to her ear.\n@loam: They do go on, don’t they? No. That’s the sea.\nShe nods at the bell.\n@loam: Your turn.',
          C: 'Somebody says {B}’s name, and then yours, quite close. Then one of the rooms goes out, like a lamp.'
        });
      } }],
    rang_b: [{ do: 'sfx:bell', say: 'Low, low. High: one, two, three, four, five. Low, and that’s five too.\nShe’s got her hand flat on the bronze the whole time. She’s looking at nothing, with her head on one side, like somebody checking a long sum that somebody else has done.\nIt goes out over the water, through the wind, to wherever it goes; and a young person in a warm kitchen, with an oily rag, has just stopped breathing.\n@loam: That’s right. *That’s* what it was for.\nMr. Hale’s laughing. Or else it’s the other thing.\nYou’ve still got one arm around the clapper, as you said that you would. They’re in there. There’s one room left. (When you’ve said what you’ve got to say, *give the clapper to Miss Loam*.)',
      then: function (ctx) { across(ctx, 'Nothing. Only the wind, and in the middle of it a place with no bell in it, twelve strokes long. Then a dry voice, quite content: “That’s right. *That’s* what it was for.” And a man, laughing. Or else it’s the other thing.'); } }],
    give_clapper: [{ do: 'remove:clapper set:gave_b pset:still place:parcel:c_house', say: 'You take it down again. Your arm has gone to sleep in the shape of it.\nYou put your mouth against the iron, and say good-bye; and somebody by a stove, a long way off, says it back.\nShe’s got brown paper in her pocket. And string: of course she has. She holds it, and Mr. Hale ties it. Over, and under, and through. And one more.\n@loam: I’ll see that it gets there. It’s on my way.\nAnd it’s only a parcel; and it’s only a rock, and the wind, and the light going round.\nThere’s one line left in the rough log. You could put something in it. She’ll see that that gets there, too. (*Write*, and then whatever you want to say.)',
      then: function (ctx) { across(ctx, {
        C: 'Somebody says good-bye, quite close. You say it back. Then the last of the rooms goes out.\nIt’s a lump of bronze. You’d got used to it being a door.\nThere’s a parcel on the table, in brown paper. It was there before you came to Skarth. Everybody knows about the parcel. Nobody’s ever been told what’s in it.\n@oldtansy: Well, go on. I’ve had that for thirty-eight years. I haven’t peeked.'
      }); } }],
    open_parcel: [{ do: 'set:open_parcel give:clapper sfx:paper', say: 'One knot, and it has a turn too many on it. It takes you a while. You don’t like to cut it.\nBrown paper. Then a page of the Saltby Gazette for the week before Christmas, 1936, with a dark ring of oil on it in the shape of a fist. Then a foot and a half of iron. It’s been oiled, too, not very long ago, by somebody who needed both hands to hold the can.\nThere’s a luggage label, in writing that you’ve never seen before, and would know anywhere:\n“{C}. This is yours now. It wants a drop of oil, and somebody to hold it. {B}.”' }],
    old_goes: [
      { if: '!open_parcel', say: '@oldtansy: Open your parcel first. I want to see your face.' },
      { do: 'set:old_gone stoptalk sfx:hush give:chip', say: 'You say it to her again, the whole of it, slowly, as you’d read back a call sign. “Sunniva Aune. The third house on the left.”\n@oldtansy: That’s me.\nShe gets the cord off by herself. It takes some time. Nobody helps. There’s a tin saint on it, rubbed so flat that you’d take him for a button.\n@oldtansy: There, Kit. That’s yours. I was only minding it.\nThen the other thing, off the same cord, into your hand: a curl of bronze, the size of a crown piece, as thin as a leaf.\n@oldtansy: And that’s the clerk’s. That makes three. Now you’ve got everybody.\n@krist: Tansy.\n@oldtansy: Don’t fuss, Kit. I’m counting.\nYou have to lean down, to hear what she’s got to.\n“Four hundred and ten,” she says. “Four hundred and eleven.”\nShe stops, to remember what comes next.\nYou wait for it. You both do.\nAfter a while he gets up, a joint at a time, and turns the clock’s face to the wall.' }
    ],
    rang_c: [{ do: 'remove:chip remove:lump remove:clapper pset:still pset:wrote sfx:bell', say: 'You’re up to your knees in it. The tongue goes up, where it used to hang, and you hold it there, and lean.\nTwo. There’s a candle in every window of the village, and under every candle there’s a face.\nHe’s standing by you, with his cap off, and the sea going past his boots. He isn’t talking to you. He’s looking at the third house on the left.\n@krist: Go on. I’m here.\nNine. You’ve counted a good many things in your life, because somebody paid you to. You didn’t know that it could be a thing that you did *for* a person.\nThree.\nUp at Halvard’s, somebody of eight, in a yellow sweater, who ought to have been in bed, has got to fourteen, and writes it down. And for one minute by the clock, which it has never done before, Dagny’s light stands still.\nYou put your hand on the rim, to stop it. I MOURN THE DEAD, it says, under your fingers.\nThe chip goes into the nick that it came out of. The lump goes into the bite. You wouldn’t have thought that they’d know the way.\n@krist: That’s the lot.\nBehind the last house, the sea turns around.' }]
  };

  // ---- a word of one's own ----
  S.keeps = {
    // what A says into her ear on the tower; and what B says to Miss Loam forty-three years later (the puzzle word_b asks for it)
    word: {
      verbs: ['whisper'], if: 'isA solved:warm !saved_a', letters: true, min: 3, max: 12,
      short: 'One word. Three letters, or twelve, or anything in between. She’ll have to keep it for a long time, so let it be one that wears well.',
      no: [
        { if: 'isA saved_a', say: 'She’s got one. She isn’t going to need two.' },
        { if: 'isA in:a_tower', say: 'You’ll have to get her warm first. She can’t hear much over her teeth.' },
        { say: 'You whisper it. It doesn’t go anywhere.' }
      ],
      rules: [{ do: 'set:saved_a sfx:hush', say: 'You put your mouth down by her ear, and say it.\n“{Kept:word}.”\nShe doesn’t ask why. She turns it over. You can feel her do it.\n@tansy: {Kept:word}.\nShe says it as you’d read back a figure, to be sure that it’s been taken down right.\n@tansy: All right. I’ve got it.\nYou get the loop off her wrist. You put your bootlace around her neck, and the other end of it through your own buttonhole, so that if one of you goes in the other one will know about it. And you pick her up. She weighs what a coat weighs, when it’s wet.',
        them: 'In your hand, somebody whispers a word, too low to catch. And somebody very small says it back; and you don’t get that one either.\nThen there are feet on a stair, going down, slowly, like somebody carrying something that mustn’t be spilled.',
        then: function (ctx) {
          var St = ctx.S;
          if (St.items.medal !== 'A') {
            ctx.to('A', 'There’s something in her other fist. She’s had it there the whole time. You have to open her fingers one by one.\n@tansy: He’ll want it.\nIt’s a medal, on a bit of snapped cord. You put it in your pocket, and promise.');
            ctx.act('give:medal');
          }
          if (St.p.B.joined && St.p.B.room !== 'b_kitchen') ctx.to('B', 'You’ve come in out of it, with the iron against your ear, without noticing that you’d moved.');
          ctx.act('ch:2 move:A:a_room move:B:b_kitchen');
        } }]
    },
    // the line that A and B leave behind, once their hands are empty. ("write" is also a word for the pocket-book and the log: no `no` here)
    line_a: { verbs: ['write'], if: 'isA me.still !me.wrote', min: 2, max: 160, short: 'The pencil’s waiting. (*Write*, and then whatever you want to say.)',
      rules: [{ do: 'pset:wrote sfx:page', say: 'You write it small, because it’s a small page.\n“{kept:line_a}”\nYou tear it out. She holds out her hand for it without being asked, and puts it in her box, under the top, and the half of a comb.\n@tansy: Nineteen seventy-four, you said. I’ll put it where I won’t be tempted.\nThen there’s nothing left to do but stand in the water with a lamp, and wait for it to be tomorrow.' }] },
    line_b: { verbs: ['write'], if: 'isB me.still !me.wrote', min: 2, max: 160, short: 'The pencil’s waiting. (*Write*, and then whatever you want to say.)',
      rules: [{ do: 'pset:wrote sfx:page', say: 'You write it in the rough log, on the last line of the year, where the weather goes.\n“{kept:line_b}”\nMiss Loam reads it upside down. She’s had practice. She tears it out along the fold, which the Board would have something to say about, and it goes into the lid of the case.\n@loam: I’ll see to it.\nThen there’s nothing left to do but watch the light go round, and wait for it to be tomorrow.' }] }
  };

  // ---- what the story is waiting for, and for whom ----
  S.gather = [
    { id: 'knock', if: 'ch=0 !heard', flag: 'rung', label: 'Three pieces of one bell', hint: 'Ring yours back.' },
    { id: 'lines', if: 'ch=4 gave_a gave_b', flag: 'wrote', label: 'The last minute of the year', hint: { A: 'Write a line for Skarth.', B: 'Write a line for Skarth.', C: 'Ring for her.' } }
  ];

  S.triggers = [
    { id: 'heard', if: 'all.rung joined:all !heard', do: 'set:heard theory:counts bsfx:reveal', all: {
      A: 'It’s like a door opening in a house that you’d thought was empty. There’s a room on the other side of it, with a kettle on, and rain at the window. Beyond that there’s another, with a stove. And in each of them there’s somebody standing with a hand shut around something, listening as hard as you are.\nWhatever you say now, they’ll hear. You might begin with who you are.',
      B: 'It’s like a door opening in a house that you’d thought was empty. There’s a room on the other side of it, under a roof, with a big slow clock somewhere underneath, and people singing. Beyond that there’s another, with a stove. And in each of them there’s somebody standing with a hand shut around something, listening as hard as you are.\nWhatever you say now, they’ll hear. You might begin with who you are.',
      C: 'It’s like a door opening in a house that you’d thought was empty. There’s a room on the other side of it, with a kettle on, and rain at the window. Beyond that there’s another, with a big slow clock underneath. And in each of them there’s somebody breathing.\nYou’ve listened to voices for a living, for years. It’s the first time that anybody has ever answered.\nWhatever you say now, they’ll hear. You might begin with who you are.' } },
    { id: 'a_man', if: 'C.read37c !saved_b', do: 'clue:a_man theory:inquest', then: function (ctx) {
      ctx.all({
        A: 'In your hand, two people have stopped talking. It comes to you why.\nAn accident happens, and then it’s over. It doesn’t go around the house trying the windows.\nThat’s *somebody*.',
        B: 'You think about it, with the iron in the crook of your arm. ' + tried(ctx.S, true) + '\nIt finds a way. An accident doesn’t do that. An accident happens, and then it’s over; it doesn’t go around the house trying the windows.\nThat’s *somebody*.',
        C: 'You read it again from the top, with your finger under the words. ' + tried(ctx.S, false) + '\nIt finds a way. An accident doesn’t do that. An accident happens, and then it’s over; it doesn’t go around the house trying the windows.\nThat’s *somebody*.'
      });
    } },
    { id: 'one_man', if: 'ch=2 clue:c_threw clue:c_six_b clue:c_six_c', do: 'theory:one_man', all: 'There’s a thing that’s been in three pockets. You’ve each seen it tonight, or heard tell of it. And there was only ever the one.' },
    { id: 'early', if: 'ch=3 clue:three_hours saved_b hooked', do: 'theory:early', all: 'That’s all three of you, now. You’ve each hit that bell tonight, once, without meaning to, with a piece of it in your hand; and not one of the pieces made a sound.\nAnd you’ve each got a stroke written down that nobody had struck.' },
    { id: 'morning', if: 'solved:ring_c A.wrote B.wrote', do: 'run:morning' }
  ];

  // ================================================================ THE BOARD
  // Everybody sees every card. So nothing stands on one that has to be said out loud: a figure, a word, what a paper says.
  S.clues = {
    'person:dorcas': { title: 'Dorcas Hobb', kind: 'person', npc: 'dorcas', text: 'Keeps the Bittern at Hask. She sold her mother’s copper pan this morning, and has been sorry since.' },
    'person:garrow': { title: 'Mr. Garrow', kind: 'person', npc: 'garrow', text: 'Old metals. Hask, 1893. He’s come for the bell, and he keeps his feet up and his eye on the clock.' },
    'person:kit': { title: 'Kit Marrow', kind: 'person', npc: 'kit', text: 'The carter’s boy. Hask, 1893. Fourteen, wet to the waist, and minding a horse.' },
    'person:tansy': { title: 'Tansy', kind: 'person', npc: 'tansy', text: 'Keeps the book at the weir. Hask, 1893. Twelve, or near enough; nobody ever wrote it down.' },
    'person:tobit': { title: 'Tobit Loam', kind: 'person', npc: 'tobit', text: 'The weir at Hask, and the eels, are his. He had a wife and a daughter once.' },
    'person:amos': { title: 'Mr. Tregar', kind: 'person', npc: 'amos', text: 'Principal keeper on Fennick Rock, 1936. Twenty-five years on the light. He doesn’t hold with surprises.' },
    'person:hale': { title: 'Mr. Hale', kind: 'person', npc: 'hale', text: 'Boatswain of the tender. Fennick Rock, 1936. Fifty-seven. He’s here to see to the lifting, and he can’t look at the bell.' },
    'person:strake': { title: 'Mr. Strake', kind: 'person', npc: 'strake', text: 'Writes about bells. Fennick Rock, 1936. He’s waited eleven years to hear this one.' },
    'person:loam': { title: 'Miss Loam', kind: 'person', npc: 'loam', text: 'Inspector of Accounts to the Board of Lights. Fennick Rock, 1936. Fifty-five. She has always been there. She wasn’t there a moment ago.' },
    'person:tova': { title: 'Tova', kind: 'person', npc: 'tova', text: 'Eight. Skarth, 1974. She finds things, and she knows how old everybody is.' },
    'person:halvard': { title: 'Halvard', kind: 'person', npc: 'halvard', text: 'Tova’s father. He fishes, and he’s only saying.' },
    'person:dagny': { title: 'Dagny', kind: 'person', npc: 'dagny', text: 'Keeps the light on Skarth, and the Board’s old box, and the string in it.' },
    'person:eskil': { title: 'Father Eskil', kind: 'person', npc: 'eskil', text: 'Has had a chapel without a roof for as long as he’s had it. He’s drying the church’s books.' },
    'person:krist': { title: 'Old Kristoffer', kind: 'person', npc: 'krist', text: 'Ninety-five. Skarth, 1974. He mends the nets. On this one night of the year he lights a candle, and nobody has ever asked him whose it is.' },
    'person:oldtansy': { title: 'The old lady in the fourth house', kind: 'person', npc: 'oldtansy', text: 'Ninety-three. Skarth, 1974. She’s kept a book all her life. There’s one thing missing from the top of the page.' },

    c_weirbook: { title: 'The weir book', kind: 'thing', icon: 'kn_weirbook', text: 'Tansy keeps it, every hour. Today it stops at a quarter past four. “There is always a reason. Gone to see.”' },
    c_tower: { title: 'On the church tower', kind: 'word', text: 'Kit Marrow went out to the bell with a hammer, and Tansy went after him and sat on it. He left her there when the tide turned. He did tell somebody.' },
    c_hammers: { title: 'Two sledgehammers', kind: 'thing', icon: 'hammer', text: 'In Mr. Garrow’s cart. One’s dry. The other has silt on it. You don’t need a hammer to lift a bell.' },
    c_bell: { title: 'The treble of St. Hask’s', kind: 'thing', icon: 'bell', text: 'Mouth up in the silt of the drowned nave. I CALL THE LIVING. I MOURN THE DEAD. There’s a nick in the lip, and two fresh dents beside it.' },
    c_bell_b: { title: 'The bell on the crab', kind: 'thing', icon: 'bell', text: 'It hangs at the head of the gully on Fennick Rock. A small old bite out of the lip; two small old dents. It’s the same bell.' },
    c_knot: { title: 'Mr. Hale’s lanyard', kind: 'thing', icon: 'rope', text: 'Over, under, and through. And then there’s one more turn on it than there need be.' },
    c_knot_a: { title: 'The horse at Hask', kind: 'word', text: '“My dad says over, under, and through. I always put another turn on. I don’t trust a knot.”' },
    c_knot_b: { title: 'The lanyard on the shackle', kind: 'thing', icon: 'kn_shackle', text: 'A neat piece of work, on the head of the gully. One turn too many.' },
    c_knot_c: { title: 'Halvard’s nets', kind: 'thing', icon: 'rope', text: 'Halvard’s knots are like everybody’s. Old Kristoffer’s have a turn too many.' },
    c_scar: { title: 'Kit Marrow’s forehead', kind: 'word', text: 'A cut through the left eyebrow, still bleeding. “It was only little. It was thrown.”' },
    c_scar_b: { title: 'Mr. Hale’s eyebrow', kind: 'word', text: 'An old scar, through the left one. “I walked into something. I was a lad.”' },
    c_pan: { title: 'The copper pan', kind: 'word', text: 'Mr. Garrow writes his prices in letters, and lets people watch him do it. Dorcas remembers very well what he gave her.' },
    c_garrow: { title: 'Mr. Garrow’s shilling', kind: 'thing', icon: 'kn_daybook', text: 'It’s in his own day-book, once you can read it. He knew where she was. He’d known it since before the soup.' },
    c_threw: { title: 'What she threw', kind: 'word', text: 'A figure, off the hymn board in the drowned church. She threw it from the bell, and it got him through the eyebrow. Ask the clerk which one it was.' },
    c_told: { title: 'What the clerk told her', kind: 'word', text: 'There’s a rock, with a light on it, and it’ll be a New Year’s Eve. She asked how you spell Fennick. She wrote it down.' },
    three_hours: { title: 'A stroke that made no sound', kind: 'time', text: 'The lantern hit the bell in the drowned nave; and the chip of it, in the clerk’s other hand, kept quiet. The clerk knows that stroke. It’s in the pocket-book.' },

    c_loam: { title: 'Her name’s Tansy', kind: 'word', text: 'They only call her Loam for the pay sheet. She’s waited forty-three years to come and sit in that kitchen.' },
    c_column: { title: 'Why she came', kind: 'word', text: '“If I didn’t come, then what would it have rung for? One doesn’t leave a column open.”' },
    c_medal_b: { title: 'What’s on her cord', kind: 'thing', icon: 'kn_medal', text: 'A tin St. Christopher, rubbed almost flat. “It’s a boy’s. I’m only minding it.” So if a thing has to go forward, give it to Tansy.' },
    c_halename: { title: 'The packing case', kind: 'thing', icon: 'box', text: 'The boatswain’s box of twine. HALE & SON, CHANDLERS, WENDMOUTH. He says that he never had any people.' },
    c_six_b: { title: 'Mr. Hale’s lucky six', kind: 'thing', text: 'A flat black wooden figure, worn as smooth as a pebble, with a peg hole through the round part.' },
    c_six_c: { title: 'What Kristoffer holds', kind: 'thing', text: 'A little black wooden figure, worn as smooth as soap. He says it’s a six. He says that it got him just here.' },
    c_twice: { title: 'The second candle', kind: 'word', text: '“I have killed one person in my life. And I did it twice.”' },
    a_man: { title: 'It isn’t an accident', kind: 'thing', text: 'Whatever you mend, it finds another way. An accident doesn’t go around the house trying the windows. That’s somebody.' },
    c_inquest: { title: 'At the head of the gully', kind: 'time', text: 'Mr. Hale was never in the warm at all. He’s out there with the bell. He doesn’t know that there’ll be anybody behind it.' },
    c_oneman: { title: 'One man, three times', kind: 'person', npc: 'krist', text: 'Kit Marrow, Mr. Hale, and old Kristoffer. He ran away once, and he’s never got any farther than that.' },

    c_third: { title: 'Two, nine, three', kind: 'word', text: '“That’s me. I don’t need you to get me down off anything, this time. The other two weren’t owing.”' },
    stone81: { title: 'The stone at the harbor', kind: 'thing', icon: 'stone', text: 'SKARTH. 3 JAN 1881. 81 SOULS. There were names on it once.' },
    c_name: { title: 'The eighty-second', kind: 'word', text: 'Sunniva, of the house of Aune. Born on New Year’s Day, and washed out to sea on the third.' },
    c_early: { title: 'Three hours early', kind: 'time', text: 'The pieces hear the bell three hours before it’s struck. So nobody has rung at nine. It’s going to be rung at midnight.' },

    lie_girl: { title: '“What girl?”', kind: 'lie', npc: 'garrow', text: 'Mr. Garrow said it to the clock.' },
    lie_dyke: { title: '“Fell in the dyke.”', kind: 'lie', npc: 'kit', text: 'Kit Marrow said it looking east, over the ice, where there isn’t a dyke.' },
    lie_hask: { title: '“Never been there.”', kind: 'lie', npc: 'hale', text: 'Mr. Hale had his answer ready before he’d been asked about Hask.' }
  };
  ['dorcas', 'garrow', 'kit', 'tansy', 'tobit', 'amos', 'hale', 'strake', 'loam', 'tova', 'halvard', 'dagny', 'eskil', 'krist', 'oldtansy'].forEach(function (id) { S.npcs[id].suspect = true; });

  // ================================================================ WHAT TO DO NEXT
  // for: whose step it is (none: everybody's); ch: in which part; if: from when on; done; text; hints (three, each plainer than the last).
  var OBJ = [
    // ---------------------------------------------------------------- who's there
    { id: 'knock', ch: 0, done: 'me.rung', text: { A: 'Ring the chip back, as it rang for you', B: 'Ring the clapper back, as it rang for you', C: 'Ring the lump back, as it rang for you' },
      hints: ['It has just rung in your hand, and there was something behind it. You could knock back.', { A: 'Look at the chip: you haven’t forgotten how it went. Then *ring the chip*.', B: 'Look at the clapper: you haven’t forgotten how it went. Then *ring the clapper*.', C: 'Look at the lump: you haven’t forgotten how it went. Then *ring the lump*.' }, { A: 'Low, high, low, low.', B: 'Low twice, high five times, low five times.', C: 'Low twice, high nine times, low three times.' }] },
    { id: 'wait0', ch: 0, done: 'heard', quiet: true, hints: ['You’ve knocked. The other two have to knock as well.', 'There’s one piece of bronze for each of you, and it takes all three.', 'Once all three have rung, you’ll hear one another.'] },
    { id: 'counts', ch: 0, if: 'heard', done: 'solved:counts', text: 'Work out whom the bell was ringing for',
      hints: ['Each of you heard a different count. Say yours out loud, and say what year it is where you are.', 'Strokes of a passing bell mean something, and the clerk has copied out what: it’s in the pocket-book.', 'A child of twelve in 1893, a woman of fifty-five in 1936, a woman of ninety-three in 1974. Put that in the notes, under *Whom it rang for*.'] },

    // ---------------------------------------------------------------- one, one, two
    { id: 'kit', for: 'A', ch: 1, done: 'kit_told', text: 'Find out why Tansy wasn’t at supper',
      hints: ['Down in the bar there’s an empty stool by the fire, and something has been left on it.', 'Read the weir book. The last thing in it is about Kit Marrow, and he’s outside, on the causeway, minding a horse.', 'Go west from the Bittern, and *show the weir book to Kit*.'] },
    { id: 'parish', for: 'A', ch: 1, if: 'kit_told', done: 'told_parish', text: 'Tell somebody who’ll come',
      hints: ['There are two hundred people in Hask tonight, and every one of them has gone to the same place.', 'The chapel’s over the way from the Bittern, by the north door.', 'In the Bittern: *open the north door*.'] },
    { id: 'light', for: 'A', ch: 1, if: 'told_parish', done: 'held:can', text: 'Get a light, and something hot to take to her',
      hints: ['They’ll be till morning, cutting through that. You’ll be quicker by yourself. But not in the dark, and not with your hands empty.', 'Dorcas will be at the bar. Dorcas always has something hot.', '*Ask Dorcas about a lantern*, and *ask Dorcas about something hot*.'] },
    { id: 'weir', for: 'A', ch: 1, if: 'held:can', done: 'solved:weir', text: 'Let the water off the drowned road, and keep it off',
      hints: ['South of the Bittern there’s a weir with five wheels. They’ve lost their names. You’re not the only person who’s ever been asked about it.', 'The keeper on Fennick has a drawing, with how many turns each gate wants. The operator on Skarth knows an old man who still has the rhyme for which wheel’s whose.', 'From the west: 7, 9, 2, 0, 4.'] },
    { id: 'walk', for: 'A', ch: 1, if: 'solved:weir', done: 'solved:walk', text: 'Get across the drowned churchyard',
      hints: ['East of the weir, past the reeds, the mere’s only mud now. You can’t see what’s under it. Two other people can.', 'The keeper has a chart with the deep places on it, and the operator has a photograph that shows the walls. Have them read you the squares.', 'A8, A7, B7, B6, B5, C5, D5, D6, E6, E7, F7, G7, G6, G5, F5, F4, E4, E3, E2, F2, F1.'] },
    { id: 'warm', for: 'A', ch: 1, if: 'solved:walk', done: 'solved:warm', text: 'Get her warm',
      hints: ['She’s up in the belfry. Don’t carry her anywhere yet.', 'The keeper has a first-aid card, and the operator has a station manual, and they don’t agree. The manual’s thirty-five years newer.', 'The wet things off; your own dry coat; hot sweet tea; and keep her talking.'] },
    { id: 'word', for: 'A', ch: 1, if: 'solved:warm', done: 'saved_a', text: 'Give her a word to hold on to',
      hints: ['She’s been holding on to numbers for four hours. She’s nearly out of them.', 'Any word. One that wears well. You’ll want to remember it.', 'Type *whisper*, and then the word.'] },

    { id: 'tinbox', for: 'B', ch: 1, done: 'solved:tinbox', text: 'Get into the tin box in the engine room',
      hints: ['West of the kitchen, on the bench. It says on the lid what it opens to.', 'The faculty is a paper from a Church court. Somebody at Hask has it in their coat. Ask for the number on it.', '2614.'] },
    { id: 'rep94', for: 'B', ch: 1, if: 'solved:tinbox', done: 'B.read94', text: 'Read the report that was in it',
      hints: ['There are three things out of the box, and you’ve got all of them.', 'The blue sheets first. They’re about tonight; only not your tonight.', '*Read the report*. Then tell the clerk. There isn’t much time.'] },
    { id: 'drawing', for: 'B', ch: 1, if: 'B.read94', done: 'B.read_draw', text: 'Look at the drawing of the weir, for the clerk',
      hints: ['Somebody has worked out how to hold that water back. They did it two days too late.', 'It’s the drawing of five sluice gates.', '*Read the drawing*, and read the figures out to the clerk.'] },
    { id: 'chart', for: 'B', ch: 1, if: 'B.read94', done: 'solved:chart', text: 'Put the chart of soundings together',
      hints: ['It’s in twelve pieces. Somebody is going to have to walk over that.', 'Letters along the top, numbers down the side.', 'When it’s whole, read the clerk the squares with red crosses: A6, B1, B4, B8, C4, C6, C8, D2, E5, F6, G4, G8.'] },
    { id: 'card', for: 'B', ch: 1, if: 'solved:walk', done: 'B.read_card', text: 'Find out what one does for somebody half frozen',
      hints: ['A lighthouse has to know that sort of thing. It’ll be written up somewhere.', 'There’s a first-aid card on Fennick Rock, and it’s as old as the lighthouse’s paint.', 'It hangs in the kitchen on the rock, over the range. Read it out, all of it. But hear what the operator’s book says before anybody does anything.'] },

    { id: 'name_k', for: 'C', ch: 1, done: 'solved:name_k', text: 'Find out whose candle it is',
      hints: ['The chapel’s northeast of the village. He’s sitting on a kitchen chair, in front of a candle, and he’s waiting for somebody to say a name.', 'He’d have been fourteen in 1893. Ask at Hask who’s missing.', 'Tansy. Talk to him, and spell it out.'] },
    { id: 'rhyme', for: 'C', ch: 1, if: 'solved:name_k', done: 'C.rhyme', text: 'Ask him about the wheels at the weir',
      hints: ['She told him something, off the top of the bell, three times over.', 'It’s how she remembers which wheel is whose.', '*Ask Kristoffer about the wheels*. Then say it to the clerk.'] },
    { id: 'photo', for: 'C', ch: 1, if: 'solved:name_k', done: 'solved:photo', text: 'Ask him about the way over the mud',
      hints: ['He’s only ever been there by water. But he’s looked at it a good deal.', 'There’s a photograph in his hymnbook. You’ll need to go over it with a glass.', 'C3, D3, then a gap; F3, G3; D4, D7, E8. Read them to the clerk.'] },
    { id: 'manual', for: 'C', ch: 1, if: 'solved:walk', done: 'C.read_man', text: 'Find out what one does for somebody half frozen',
      hints: ['The station has a manual for everything. It’s where you live.', 'There’s a page about cold in it.', 'In the cottage, *read the manual*; and read it out to the clerk.'] },

    // ---------------------------------------------------------------- two, five, five
    { id: 'word_b', for: 'B', ch: 2, done: 'solved:word_b', text: 'Find out who that is, at the table',
      hints: ['She’s expecting you to ask her something. She isn’t expecting a question.', 'She was given something once, to hold on to. There’s one person who could tell you what it was; and they’re at Hask.', 'Ask the clerk which word they whispered. Then *ask Miss Loam about the word*.'] },
    { id: 'rep37', for: 'C', ch: 2, done: 'C.read37', text: 'See what has changed in the Board’s box',
      hints: ['Something at the lighthouse isn’t where you had it.', 'Dagny keeps her string in the Board’s old tin box. There are papers underneath.', 'Southwest of the village: *open the Board’s box*, and read the report. Read it out.'] },
    { id: 'mend', for: 'B', ch: 2, if: 'C.read37', done: 'C.read37c', text: 'See to everything that the Board’s report blames',
      hints: ['The operator has a report of how it happens. It gives reasons. Every one of them’s a thing that you could see to beforehand.', 'The shackle, the light, the knives, and Miss Loam herself. There’s a box of shackles in the boathouse, and there are hand lamps on the stair; and a man will lend you his knife, if you ask for it.', 'Change the shackle on the bell; hang a lamp on the post at the gully head; ask all three men about their knives; *ask Miss Loam about staying in*. Then the operator should read the report again.'] },
    { id: 'again', for: 'C', ch: 2, if: 'C.read37', done: 'C.read37c', text: 'Read the report again, each time the keeper has seen to something',
      hints: ['It’s the same sheet of paper. It won’t be the same words.', 'Tell the keeper what it blames. When that’s mended, look what it blames instead.', 'Go on until the keeper has mended three things, and read it once more.'] },
    { id: 'twice', for: 'C', ch: 2, if: 'clue:a_man', done: 'C.kr_second', text: 'Ask Kristoffer about the other candle',
      hints: ['There are two candles now, and there have always been two.', 'He’s still in the chapel. He’ll tell you, now.', '*Ask Kristoffer about what he did*.'] },
    { id: 'sit', for: 'A', ch: 2, done: 'A.heard_nine', text: 'Sit with her, and ask her what happened',
      hints: ['She’s in your bed, with a slate. She likes a proper question.', 'Something hit Kit Marrow over the eye. She’ll know what.', '*Ask Tansy about what she threw*.'] },
    { id: 'medal', for: 'A', ch: 2, done: 'med_given', text: 'See what’s in your pocket that isn’t yours',
      hints: ['You came back from the nave with something that isn’t yours. It isn’t hers either. But she’d mind it.', 'It’s on a bit of snapped cord, and she has a bootlace around her neck.', '*Give the medal to Tansy*.'] },
    { id: 'daybook', for: 'A', ch: 2, done: 'solved:daybook', text: 'Find out what Mr. Garrow knew',
      hints: ['He lets people watch him write his prices down, because they can’t read them. Ask Dorcas about that.', 'Ask him if you may see his little book. He’ll let you: nobody has ever been able to read it. There are ten letters stamped inside the cover, and no two of them alike.', 'MONEYTALKS: M is 1, and the last S is nought. T.ES is 6.40.'] },
    { id: 'garrow', for: 'A', ch: 2, if: 'solved:daybook', done: 'garrow_shut', text: 'Have a word with Mr. Garrow',
      hints: ['You’ve got it in his own handwriting.', 'He’s still in the best chair, with his feet up.', '*Show the day-book to Mr. Garrow*.'] },
    { id: 'plans', for: 'B', ch: 2, if: 'clue:a_man', done: 'me.plan_amos me.plan_strake', not: '!me.plan_amos|!me.plan_strake', text: 'Ask everybody on the rock where they’ll be at eleven',
      hints: ['If it’s somebody, it’s one of four people. They’ve all got plans for the evening.', 'Mr. Tregar’s up in the watch room, and Mr. Strake’s in with the engines.', '*Ask Mr. Tregar about tonight*, and then *ask Mr. Strake about tonight*.'] },
    { id: 'inquest', ch: 2, if: 'clue:a_man', done: 'solved:inquest', text: 'Work out who was at the bell',
      hints: ['The keeper knows what two of them mean to do. The operator can read what the other two did. Nobody has the whole of it.', 'It’s in the notes, as *Where everybody was*. Read each other your halves. One of the four is lying.', 'Mr. Tregar was in the watch room, all three times. Mr. Strake: engine room, kitchen, engine room. Miss Loam: kitchen, kitchen, gully. Mr. Hale was at the gully, all three times.'] },
    { id: 'one_man', ch: 2, done: 'solved:one_man', text: 'Put three people’s pockets side by side',
      hints: ['There’s a small thing made of wood. The clerk has heard of it. The other two have seen it.', 'The clerk should *ask Tansy about what she threw*. The keeper should ask Mr. Hale what’s in his pocket. The operator should ask Kristoffer what he’s holding.', 'It’s in the notes, as *Three people who tie the same knot*. One man; one more turn than it needs; a nine, and not a six.'] },
    { id: 'stops', for: 'C', ch: 2, if: 'C.kr_second solved:one_man', done: 'C.what_stops', text: 'Ask him what would have stopped him',
      hints: ['There’s one man in the world who knows what Mr. Hale would have listened to.', 'He’s had thirty-eight years to think about it.', '*Ask Kristoffer about what would have stopped him*. Then tell the keeper, in the right order.'] },
    { id: 'talk', for: 'B', ch: 2, if: 'solved:inquest', done: 'saved_b', text: 'Go out to the gully, and talk to him',
      hints: ['He’s at the head of the gully, past the yard. You’ll only get one go at it; so find out first what to say.', 'The operator knows what would have stopped him. It also wants a shackle that will hold, and a medal back on its cord: that one’s up to the clerk.', 'His name. The nine. That he told somebody. The Christopher. And last, that she’s alive.'] },

    // ---------------------------------------------------------------- two, nine, three
    { id: 'box', for: 'C', ch: 3, done: 'solved:box', text: 'Look in at the fourth house, and open her box',
      hints: ['West of the village there’s a light where there used to be boards.', 'It opens to a word. You’ve heard two people not quite say it.', 'Ask the clerk, or the keeper, for the word. *Open the box*.'] },
    { id: 'shawl', for: 'A', ch: 3, if: 'solved:box', done: 'solved:shawl', text: 'Ask Tansy for the shawl that she came in',
      hints: ['On Skarth all that’s left of it is darning. Where you are it’s got its border on.', 'It’s at the bottom of the box by her bed.', '*Ask Tansy about the shawl*. Then tell the operator exactly what’s on the border: round waves; three crosses and a gap; two masts.'] },
    { id: 'union', for: 'B', ch: 3, if: 'solved:box', done: 'B.read_union', text: 'Ask Miss Loam for the paper in the lid of her case',
      hints: ['It’s the only account that she’s ever had to leave open.', 'Her case is on the kitchen table, and it’s unstrapped now.', '*Open Miss Loam’s case*, and read the paper out. It’s the date that matters, and how old the surgeon thought she was.'] },
    { id: 'sampler', for: 'C', ch: 3, if: 'solved:box', done: 'solved:sampler', text: 'Find whose border that was',
      hints: ['Dagny has the church’s things out on the table. One of them’s a sampler, with nine houses on it.', 'You need to know three things about the border: the waves, the crosses, and the masts. The clerk can see it.', 'Round waves, three crosses and a gap, two masts. It’s Aune.'] },
    { id: 'register', for: 'C', ch: 3, if: 'solved:sampler', done: 'solved:register', text: 'Find her in the drowned register',
      hints: ['You’ve got the house. Father Eskil has the book. Now you want the day, and the keeper has a paper about that.', 'On January 7 the surgeon thought that she was six days old. So she was born on the first.', 'The house of Aune; a girl; January 2, 1881, “born yesterday.”'] },
    { id: 'pews', for: 'A', ch: 3, done: 'solved:pews', text: 'Get the bell clear of the pews',
      hints: ['It can’t speak with half a church on top of it. It’s out in the nave.', 'You know the way, now, and the water’s off it. Slide them; they don’t lift.', 'Go to the nave and *push the pews*. The two tall ones on the right have to come down first.'] },
    { id: 'crab', for: 'B', ch: 3, done: 'solved:crab', text: 'Get the bell up off the rock',
      hints: ['It’s jammed against the gully on one lip. There’s nothing wrong with the winch but its wheels.', 'Each wheel turns the next one backward. Count how many you want in between.', '*Use the stores crab*. Three wheels, along the bottom row of pegs: 30, 26, 22.'] },
    { id: 'hung', for: 'B', ch: 3, if: 'solved:crab', done: 'hung', text: 'Give the bell its tongue back',
      hints: ['There’s a staple inside it with nothing on it.', 'What goes on it has been in the crook of your arm since nine.', 'At the gully: *hang the clapper*.'] },
    { id: 'hooked', for: 'C', ch: 3, done: 'hooked', text: 'Go down to where the bell is',
      hints: ['It’s the lowest tide of the year, and the harbor’s showing its floor.', 'You’ll find the bell in the drowned street, in a pool, out of reach. There’s a boat hook leaning by the chapel door.', 'Take the boat hook. Go down from the harbor, and *use the boat hook on the bell*.'] },
    { id: 'early', ch: 3, if: 'hooked', done: 'solved:early', text: 'Find out when it was really rung',
      hints: ['Each of you has a stroke written down that nobody struck. And each of you has since struck one that made no sound in your hand.', 'The clerk: 7.05, and five past ten. Now the other two. It’s in the notes, as *How early the bell is*.', 'It’s three hours, every time. So what you heard at nine will be struck at twelve.'] },
    { id: 'name_it', ch: 3, if: 'solved:early solved:register solved:pews hung hooked', done: 'ch>=4', text: 'Say who rang, when, and what for',
      hints: ['You know when. So who’ll be standing beside that bell then; and who knows the count?', 'Who’s known, for all three of those years, exactly how old she’d be tonight? And what does it say on the bell, before it says anything about the dead?', 'The three of you; at midnight, tonight; to call the three of you to her.'] },

    // ---------------------------------------------------------------- midnight
    { id: 'know', ch: 4, done: 'know', text: 'Decide if you want to know how it comes out',
      hints: ['It’s all in the green ledger. She says that you’d better ask one another.', 'Each of you says what they’d like. It goes by what most of you want.', 'There isn’t a wrong one.'] },
    { id: 'ring_a', for: 'A', ch: 4, if: 'know', done: 'solved:ring_a', text: 'Ring for a child of twelve',
      hints: ['She’s standing beside you. You’ve known how it goes since nine o’clock.', 'One, one, two.', '*Ring the bell*. Low, high, low, low.'] },
    { id: 'gave_a', for: 'A', ch: 4, if: 'solved:ring_a', done: 'gave_a', text: 'Say what you have to say, and give her the chip',
      hints: ['There’s only one way for it to get to Skarth.', 'She doesn’t lose things.', '*Give the chip to Tansy*.'] },
    { id: 'line_a', for: 'A', ch: 4, if: 'gave_a', done: 'me.wrote', text: 'Write a line for Skarth',
      hints: ['There’s one page left in the pocket-book.', 'It’ll get there. It’ll only take its time.', 'Type *write*, and then whatever you want to say.'] },
    { id: 'ring_b', for: 'B', ch: 4, if: 'gave_a', done: 'solved:ring_b', text: 'Ring for a woman of fifty-five',
      hints: ['She has her hand on the bronze. You’ve known how it goes since nine o’clock.', 'Two, five, five.', '*Ring the bell*. Low twice, high five times, low five times.'] },
    { id: 'gave_b', for: 'B', ch: 4, if: 'solved:ring_b', done: 'gave_b', text: 'Say what you have to say, and give her the clapper',
      hints: ['There’s only one way for it to get to Skarth.', 'She has brown paper in her pocket.', '*Give the clapper to Miss Loam*.'] },
    { id: 'line_b', for: 'B', ch: 4, if: 'gave_b', done: 'me.wrote', text: 'Write a line for Skarth',
      hints: ['There’s one line left in the rough log.', 'It’ll get there. It’ll only take its time.', 'Type *write*, and then whatever you want to say.'] },
    { id: 'parcel', for: 'C', ch: 4, if: 'gave_b', done: 'open_parcel', text: 'Open the parcel',
      hints: ['It’s on her table. Everybody knows about the parcel.', 'She’s had it for thirty-eight years, and she’d like to see your face.', '*Open the parcel*.'] },
    { id: 'goodbye', for: 'C', ch: 4, if: 'open_parcel', done: 'old_gone', text: 'Say good-bye to her',
      hints: ['She has something for you, and she’s only waiting to be asked.', 'Say her name to her. All of it.', '*Ask Tansy about goodbye*.'] },
    { id: 'ring_c', for: 'C', ch: 4, if: 'old_gone', done: 'solved:ring_c', text: 'Go down and ring for her',
      hints: ['You know where it is. He’ll be there before you.', 'Two, nine, three.', 'In the drowned street: *ring the bell*. Low twice, high nine times, low three times.'] }
  ];
  S.steps = OBJ.map(function (o) { return o.id; });
  function when(o, more) { return 'ch=' + o.ch + (o.for ? ' is' + o.for : '') + (o.if ? ' ' + o.if : '') + (more ? ' ' + more : ''); }
  S.goals = OBJ.filter(function (o) { return !o.quiet; }).map(function (o) { return { id: 'g_' + o.id, if: when(o), text: o.text, done: o.done }; });
  S.hints = OBJ.map(function (o) { return { id: o.id, if: when(o, /^ch>=/.test(o.done) ? '' : o.not || '!' + o.done), tiers: o.hints }; }).concat([
    { id: 'help_others', if: 'ch<5', tiers: ['You’ve done your part, for now. Ask the other two what they’re stuck on.', 'One of them needs something that only you can see. Look at what you’ve got in your pockets, and read it to them.', 'If nobody knows, have them ask for a hint as well: each of you gets a different one.'] },
    { id: 'any', tiers: ['There’s nothing left to find. Say good-bye to one another properly.'] }
  ]);

  // ================================================================ WHO RANG AT NINE
  S.accuse = {
    if: 'ch=3 solved:early solved:register solved:pews hung hooked',
    notYet: 'Not yet. You’d only be guessing; and there’s somebody in that fourth house who’d know.',
    suspects: ['r_thirteen', 'r_kit', 'r_her', 'r_bell', 'r_us'],
    hows: [{ id: 'nine', label: 'At nine o’clock, as it sounded' }, { id: 'flood', label: 'On the night of the flood, in March of 1868' }, { id: 'surge', label: 'On January 3, 1881, when the village went' }, { id: 'midnight', label: 'At midnight, tonight' }],
    whys: [{ id: 'mourn', label: 'To mourn her: there’s nothing to be done' }, { id: 'warn', label: 'To frighten somebody off' }, { id: 'nothing', label: 'For nothing: it’s only metal, cooling' }, { id: 'call', label: 'To call the three of us to her' }],
    labels: { who: 'Who rang?', how: 'When?', why: 'What for?' },
    answer: { who: 'r_us', how: 'midnight', why: 'call' },
    reveal: function (ctx) {
      var St = ctx.S, ans = S.accuse.answer, v = St.lanes.filter(function (x) { return St.p[x].joined && !St.p[x].co && St.accuse[x]; });
      var miss = { who: 0, how: 0, why: 0 }, right = 0;
      v.forEach(function (x) { var a = St.accuse[x], ok = true; ['who', 'how', 'why'].forEach(function (k) { if (a[k] !== ans[k]) { miss[k]++; ok = false; } }); if (ok) right++; });
      if (right * 2 <= v.length) {
        // nobody is told who was wrong; only which of the three questions to look at again, and everybody may write a new one
        ctx.all(miss.how * 2 >= v.length ? 'You say it to one another, and it doesn’t ring.\n“Three hours,” says the old voice on Skarth. “You had it a minute ago. What you heard at nine *wasn’t struck* at nine. Have another look at the clock.”'
          : miss.who * 2 >= v.length ? 'You say it to one another, and it doesn’t ring.\n“Midnight,” says the old voice on Skarth. “Yes. So who’ll be *standing* there? It wants somebody with a piece of it in their hand, who knows how old I am. In all three years. I’ve only ever met three.”'
          : 'You say it to one another, and it very nearly rings.\n“What did it *do*?” says the old voice on Skarth. “Never mind what it’s for. What happened, when it rang? Where are you all standing? Go and see what it says on the bell. It says two things; and you’ve only thought about the second.”');
        Object.keys(St.accuse).forEach(function (x) { delete St.accuse[x]; St.pf[x].accused = 0; });
        return;
      }
      ctx.all('There’s the sort of quiet that you get when three people look at their own hands.\nWho knew the count? It’s in a pocket-book at Hask. Who’ll be standing next to that bell at midnight, in three different years, with it hung clear? Who knew, in every one of those years, how old she’d be tonight? There’s nobody else in the world.\nAnd what for? It says on the bell. It says it first, before it gets on to the dead. I CALL THE LIVING.\nIt was never a passing bell; or only the once. It was three people shouting for help, as loud as six hundredweight of bronze can shout, to the only three people who’d come.\n“There,” says the old voice. “*That’s* who.”\nSo you’ve got to go and ring for her. You already have. You’d better not be late.');
      if (!St.flags.garrow_shut) {
        ctx.to('A', 'On your way out through the bar you notice that the best chair’s empty. There’s a bolt across the door of the coal-hole. “He knew,” says Dorcas. “I asked him, with the poker.”');
        ctx.act('set:garrow_shut');
      }
      ctx.act('ch:4 move:A:a_nave move:B:b_gully move:C:c_house');
    }
  };

  // ================================================================ DO YOU WANT TO KNOW?
  var GAP = '“What’s the time?” says somebody. It might be any of you.\n@oldtansy: It isn’t a *time*, midnight. It’s a gap. The old one’s gone out, and the new one hasn’t got its boots on yet. I’ve been in it twice. There’s a good deal more room in there than you’d think.';
  S.choices = {
    if: 'ch=4 !know', title: 'Do you want to know?',
    options: [
      { id: 'read', label: 'Read it to us', sub: 'Every year of it, to the end' },
      { id: 'last', label: 'Only the last line', sub: 'How it comes out, and nothing else' },
      { id: 'close', label: 'Keep it shut', sub: 'We’ll find out' }
    ],
    done: function (ctx) {
      var F = ctx.S.flags;
      if (F['chose:read']) {
        ctx.all({
          C: 'You hold the green ledger under the lamp, and read it out.',
          any: 'In your hand, a page turns; and {C} reads, slowly, as you’d read out a message that had to be got right.' });
        ctx.all('THE CLERK.\n“1894. Bell got up, sound. Caught cold, and would not go to bed. In April stood witness when T.L. gave me his name. 1896. Left the Court. Said that it was no trade for anybody who’d once been on time.\n“1897. Schoolteacher, at Hask. Chalk on everything. 1911. Read my first audit, and found a mistake in it. There was no mistake. 1937. Came out to a rock in a gale, at that age, to see a keeper about a kettle.\n“1941. At home; in the chair; with the window open. In the middle of a sentence.”');
        ctx.all('THE KEEPER.\n“1937. Kettle still not clean. 1940 to 1945. Kept the light through the war with the lamp out, which is *harder*. 1951. Principal keeper. Seven lighthouses, and was asked for back at every one of them.\n“1974. Sixty. Retired in the spring. Is coming up on the boat on Thursday, and hasn’t told anybody. I have had the spare bed aired.”');
        ctx.all('It’s very quiet, in all three of the rooms.\n{C} says that there’s nothing under that. The next page hasn’t got anything on it at all.\n@oldtansy: Well, of course it hasn’t. That one’s yours.\n' + GAP);
      } else if (F['chose:last']) {
        ctx.all({
          C: 'You hold the green ledger under the lamp, and turn to the back, and put your hand over the rest.',
          any: 'In your hand, somebody’s turning pages, a great many of them, all at once.' });
        ctx.all('THE CLERK, it says. “In the middle of a sentence. It was a good one.”\nTHE KEEPER: “Not finished. See next volume.”\nNobody says anything for a bit. It’s about the right amount to know.\n@oldtansy: That’s what I’d have done. No, it isn’t. I’d have read the lot.\n' + GAP);
      } else {
        ctx.all('So it stays shut. {C} puts it back on the blanket, and she puts her hand flat on the cover, as you’d settle a cat.\n@oldtansy: Suit yourselves. It’s *good*, that’s all I’ll say. There’s a goose in it.\n' + GAP);
      }
      ctx.act('set:know sfx:page');
    }
  };

  // ================================================================ MORNING
  S.scripts.morning = [{ then: function (ctx) {
    var F = ctx.S.flags;
    ctx.act('ch:5 bsfx:bells2 move:A:a_inn move:B:b_landing move:C:c_harbor');   // where the morning finds them
    ctx.to('A', 'HASK. JANUARY 1, 1894.\nThe mere’s back where it belongs, with ice on it. You walked in over the last of the mud at a quarter past twelve, with your socks full, and two hundred people wanted to shake hands.\nShe’s at the window when you come down, with a slate. She’s thirteen. *Exactly*, she says; and she’d like that written down by somebody from the Court.\nYou’ve got your report to finish. You account for one lantern, one can, and a pair of boots. She reads it through, with her finger, and stops.\n@tansy: Forty-one.\nYou put forty-one.');
    ctx.to('B', 'FENNICK ROCK. JANUARY 1, 1937.\nThe tender’s alongside at ten past eight, with the sea as flat as a plate, as if it had never heard of last night. Mr. Hale goes down to see to the lifting. He’s whistling. Nobody has ever heard him do it before, and it isn’t good.\nThere’s a passenger. Somebody has come twenty hours, by three trains and that boat, with a stick, and a good coat that has seen better days; and is being handed up the steps by two seamen, and telling them how.\nMiss Loam’s standing at the top, without her hat. She’s holding out both her hands.');
    ctx.to('C', 'SKARTH. JANUARY 1, 1975.\nThe bell’s under green water again, with its mouth to the sky. You could see it from the harbor wall, if you knew where to look; and there isn’t anybody on Skarth this morning who doesn’t.\nThey’re all down at the stone. Halvard has his chisel. Father Eskil has written it out for him, twice, to be certain. It goes underneath the others, where the wind hasn’t been: SUNNIVA AUNE. And over the top, somebody has made the 1 into a 2.\n@tova: It’s a better number.\nOld Kristoffer puts something into your hand. It’s small, and black, and wooden.\n@krist: That’s to go back to Hask. It’s down as *borrowed*.');
    ctx.to('A', '{B} and {C} are still in your head, like a tune. You keep wanting to tell them things. You’ve no way to, now, but the long one.\nSo it’s forty-three years before you get off a boat on to a wet rock, in a wind, with a stick. Somebody of twenty-two is standing there, with a kettle in one hand, having clearly forgotten that it was there. You’ve been thinking about what to say since Wendmouth.\n“You’ll be {B},” you say. “I expect you’ve let it boil over.”');
    ctx.to('B', 'You’ve come out with the kettle still in your hand. You don’t know why. You were going to fill it.\nYou’ve never seen that face before. You’d know the voice in a full gale.\n“You’ll be {B},” it says. “I expect you’ve let it boil over.”\nYou have.\nAnd there’s one more, and it’ll be thirty-eight years. You’ve never been any good at waiting. You get a great deal better at it. It’s a Thursday, and you’re sixty, and there’s somebody on the jetty at Skarth, in a duffel coat, with a pair of headphones around their neck, looking at every face that comes off.\nYou let them look.');
    ctx.to('C', 'She’s left you the box. It’s mostly string. But under the string there are two slips of paper, a good deal older than you are.\nOne’s off a pocket-book, in pencil, in a hand that you could read from across the room:\n“{kept:line_a}”\nAnd one’s torn off the bottom of a log:\n“{kept:line_b}”\nThen there’s the green ledger. Two columns. Under OWED, everything has been crossed through, neatly, with a ruler. And under PAID, where there was never anything, in a round, small, steady hand, with the ink hardly dry:\n“One name, in full.”\nAnd then, lower down:\n“Rung for, three times. I knew every one of them by name.”');
    ctx.to('C', 'There’s a boat on Thursday. You think that you might go down and see who’s on it.');
    ctx.act('set:done set:end_' + (F['chose:read'] ? 'read' : F['chose:last'] ? 'last' : 'close') + ' end');
  } }];

  S.scripts.take_register = [{ do: 'give:register sfx:page', say: 'The baptisms of Skarth, from 1790 on. It has been in the sea, and Father Eskil is drying it, a leaf at a time, with blotting paper in between.\n@eskil: It ends on the second of January. He did his last one in the rain: the roof was off. And on the next night… well. You’ve seen the stone.\nHe puts it in your hands, as you’d pass somebody a baby.\n@eskil: I can’t read it. The ink’s gone. But they do say, with a lamp.' }];

  // ================================================================ WHAT THE STORY IS REALLY ASKING
  S.mysteries = [
    { id: 'who', title: 'Whom did it ring for?', if: 'heard', text: 'A child, a woman, and a very old woman. There are forty-three years between the first two, and thirty-eight between the others; and nobody has died that anybody’s heard of.', done: 'clue:c_loam', answer: 'Tansy. Twelve, and wet through, on a church tower at Hask; fifty-five, on Fennick Rock, with a column of figures; and ninety-three, on Skarth. It never was three people.' },
    { id: 'knot', title: 'Who ties one turn too many?', if: 'clue:c_knot|clue:c_knot_a|clue:c_knot_b|clue:c_knot_c', text: 'Over, under, and through. And then once more, because somebody doesn’t trust a knot.', done: 'solved:one_man', answer: 'Kit Marrow, who was Mr. Hale, who’s old Kristoffer. The knot was his father’s. The other turn has always been his own.' },
    { id: 'kills', title: 'What keeps killing her?', if: 'C.read37', text: 'It’s at nine minutes past eleven, every time. You take away the way that it happened, and it happens another way.', done: 'solved:inquest', answer: 'A man with an ax, who wanted to put a bell back in the sea, so that it would never have happened; and who didn’t look behind it.' },
    { id: 'name', title: 'Who was she, before?', if: 'ch>=3', text: 'She came out of the sea in a tarred cradle, with a shawl around her, and nobody’s name.', done: 'clue:c_name', answer: 'Sunniva Aune, of the third house on the left. Born on January 1, 1881; written down on the 2nd; gone on the 3rd, with all the others. She was the only one of them who floated.' },
    { id: 'rang', title: 'Who rang at nine?', if: 'heard', text: 'The pieces rang by themselves, with nothing to have hit them, and nobody in the room.', done: 'ch>=4', answer: 'You did, all three of you: at midnight, three hours later. It always gets there early.' }
  ];

  S.keepsake = { name: 'A page of the drowned register', keeper: 'Keeper of the Eighty-Second', label: '“Jan. 2. Girl. Born yesterday. Sunniva.”',
    svg: '<path d="M8 6.500q8-2.500 15-.5t17-.8l1.600 35.300q-8 2-16.600.6T7.400 42z" fill="#d9c39a" stroke="#7c5f38" stroke-width="1.400" stroke-linejoin="round"/><path d="M8.600 33q9 1.600 15.600-1.800t16.800 1.200l.4 8.100q-8 2-16.600.6T7.400 42z" fill="#b59a6c" opacity=".55"/><path d="M13 12.500h22M13 17h18M13 21.500h20" stroke="#a88c5f" stroke-width="1.300" stroke-linecap="round" opacity=".7"/><path d="M13 27.500q2-2.200 3.600 0t3.600 0 3.600 0 3.600 0 3.600 0 3.600 0" fill="none" stroke="#4a3018" stroke-width="1.900" stroke-linecap="round"/><path d="M13 36.500h13" stroke="#a88c5f" stroke-width="1.300" stroke-linecap="round" opacity=".6"/>' };

  // ================================================================ RIDDLES TO PASS THE TIME
  S.riddles = (function () {
    // the fish: points where the lines of a slanting grid cross; x counts from left to right, y from top to bottom
    var ends = [], DX = 42, DY = 34, X0 = 86, Y0 = 118;
    for (var x = 0; x < 4; x++) for (var y = -3; y <= 3; y++) if ((x + y) % 2 === 0) [-1, 1].forEach(function (d) { if (Math.abs(y + d) <= 3) ends.push([x, y, x + 1, y + d]); });
    var slots = ends.map(function (e) {
      // a little short of the corner at either end, so that two matches don't lie on one another
      var a = [X0 + e[0] * DX, Y0 + e[1] * DY], b = [X0 + e[2] * DX, Y0 + e[3] * DY], k = .09;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, b[0] - (b[0] - a[0]) * k, b[1] - (b[1] - a[1]) * k].map(function (n) { return Math.round(n * 10) / 10; });
    });
    var lay = function (list) { return list.map(function (e) { return ends.findIndex(function (q) { return q.join() === e; }); }); };
    var OUT = lay(['0,0,1,-1', '0,0,1,1', '1,-1,2,0', '1,1,2,0', '1,-1,2,-2', '1,1,2,2', '2,0,3,-1', '2,0,3,1']);
    var HIGH = lay(['1,-1,2,-2', '2,-2,3,-1', '1,-1,2,0', '2,0,3,-1', '1,-3,2,-2', '1,1,2,0', '0,0,1,-1', '0,-2,1,-1']);
    var LOW = lay(['1,1,2,2', '2,2,3,1', '1,1,2,0', '2,0,3,1', '1,3,2,2', '1,-1,2,0', '0,0,1,1', '0,2,1,1']);
    return [
      { id: 'kn_jugs', by: 'dorcas', title: 'Nothing goes back', worth: 30,
        ask: 'Tobit has his four pints of a Saturday. Exactly four. And I’ve a five-pint jug, and a three-pint jug, and no marks on either. It can be done. I only hate to see it go to the pig.',
        spec: { kind: 'answer', type: 'number', answer: 9, max: 99, unit: 'pints', ask: 'What’s the least that she has to draw off the cask, all told?',
          prompt: 'She can fill a jug from the cask, or pour one jug into the other, or give what’s in one to the pig. Nothing goes back in the cask. At the end there must be exactly four pints in the five-pint jug.',
          near: { '10': 'That’s how everybody does it, with the big jug first. It does work. But there’s a way that costs a pint less.', '13': 'That would do it. You’ve made the pig very happy.', '4': 'If she could draw off four, she wouldn’t be asking.' } },
        hints: ['You can begin with either jug. Try it both ways.', 'Begin with the little one. Two of those into the big one, and there’s something left behind.', 'There’s one pint left in the little jug when the big one’s full. Keep that, and give the five to the pig.'],
        done: 'Nine! And five of those are the pig’s. He’s a very good pig.',
        why: 'Three, and three more, which fills the big jug and leaves one over. The five go to the pig. Then the one goes in, and three on top of it. That’s nine drawn. If you begin with the big jug, it’s ten.' },

      { id: 'kn_nines', by: 'tansy', if: 'ch>=2', title: 'A hundred pages', worth: 20,
        ask: 'Tobit got me the book in Wendmouth. It hadn’t got any numbers on it. So I did them: one to a hundred. I like doing a nine. You go round, and then you come down.',
        spec: { kind: 'answer', type: 'number', answer: 20, max: 999, unit: 'nines', ask: 'How many times did she have to write a 9?',
          prompt: 'She has numbered a hundred pages, from 1 to 100.',
          near: { '10': 'That’s only the one end of them. They’ve got another.', '11': 'That’s closer than most people get. But there are ten of them all together, up near the end.', '19': 'That’s how many pages have got a nine on them. One of them’s got two.', '18': 'You’ve left out a page altogether. It’s the one with the most on it.' } },
        hints: ['There are all the ones at the end: 9, 19, 29…', 'And then there are ten pages in a row that begin with one.', 'So it’s ten, and ten. Page 99 counts both times: she had to write it twice.'],
        done: 'Twenty. You can do it with a six, if you turn the book round. But it isn’t the same.',
        why: 'Ten of the pages end in a nine, and ten begin with one. Page 99 does both, and has two on it.' },

      { id: 'kn_wicks', by: 'amos', title: 'Two wicks', worth: 35,
        ask: 'My first principal gave me this one, on the North Stack. I was up three nights. Two wicks. Each of them burns for an hour, to the minute; but they don’t burn *even*. There’s fast bits, and there’s slow. He wanted three quarters of an hour, off the pair of them, and a box of matches.',
        spec: { kind: 'answer', type: 'number', answer: 3, max: 9, unit: 'ends', ask: 'How many ends do you put a match to, at the very beginning?',
          prompt: 'Either wick burns for exactly an hour, but not evenly: so half a wick isn’t half an hour. You have to measure three quarters of an hour.',
          near: { '1': 'That’s an hour; and then you’ve still got the other. What do you do with it?', '2': 'Both ends of the one? That’s half an hour, and then you’re left with an hour. One end of each? That’s an hour, and then you’re left with nothing.', '4': 'Then they’re both out in half an hour, and you’re sitting in the dark.' } },
        hints: ['It’s no good cutting them in half. But a wick has two ends.', 'If a wick’s lit at both ends, then it’s gone in half an hour, wherever it is that the two fires meet.', 'So light one at both ends, and the other at one. When the first has gone, there’s half an hour left in the second; and it’s got another end.'],
        done: 'Three. And the fourth, when the first wick’s gone. He never did say what he wanted it for.',
        why: 'The one that’s lit at both ends is gone in half an hour. The other has half an hour left in it by then. Light that at its other end, and it’s gone in a quarter.' },

      { id: 'kn_rows', by: 'strake', title: 'Every order that there is', worth: 30,
        ask: 'Six bells. You ring them once over; and then you change the order, and ring them over again. Every order that there is! And never the same one twice! I’ve done it. I had to be helped down.',
        spec: { kind: 'answer', type: 'number', answer: 30, max: 9999, unit: 'minutes', ask: 'How long does it take?',
          prompt: 'To ring all six once over takes two and a half seconds. They ring every order that there is, once each, without a stop.',
          near: { '720': 'That’s how many orders there are. And how long does it take to ring them?', '1800': 'In seconds, yes! And in minutes?', '36': 'Not six sixes. Every time that a bell has rung, there’s one fewer to choose from.', '15': 'You’re in too much of a hurry. That’s how it goes wrong.' } },
        hints: ['Any of the six can go first. Then any of the other five can go second.', 'Six times five, times four, times three, times two. It comes to seven hundred and twenty.', 'Seven hundred and twenty, at two and a half seconds each, is eighteen hundred seconds.'],
        done: 'Half an *hour*! And with eight bells it’s more than a day. It has been done. They took it in turns. One lies down, afterward.',
        why: 'There are six ways to choose the first bell, five for the next, and so on: 720 orders in all. At two and a half seconds each, they take 1,800 seconds. That’s half an hour.' },

      { id: 'kn_turned', by: 'loam', if: 'ch>=2', title: 'The wrong way round', worth: 30,
        ask: 'There’s a clerk in Wendmouth who puts his figures down the wrong way round when he’s tired. I had a column once that was out by sixty-three pounds exactly. I didn’t have to look at the bill.',
        spec: { kind: 'answer', type: 'number', answer: 81, max: 99, unit: 'pounds', ask: 'What should he have written?',
          prompt: 'It was a sum with two figures in it, and he’d swapped them. That made it sixty-three pounds too little. And if you add the two figures together they come to nine.',
          near: { '18': 'That’s what he wrote. What ought he to have written?', '92': 'It’s out by sixty-three, right enough. But nine and two don’t come to nine.', '70': 'It’s out by sixty-three. But seven and nought don’t come to nine.', '90': 'They come to nine. But swapped around, that would be out by eighty-one.', '72': 'They come to nine. But swapped around, that would be out by forty-five.', '63': 'That’s only how much it was out by.' } },
        hints: ['If somebody has swapped two figures, then what you’re out by will always divide by nine. That’s how she knew what he’d done.', 'Sixty-three is seven nines. So the two figures are seven apart.', 'They’re seven apart, and they come to nine together. Eight, and one.'],
        done: 'Eighty-one; and he’d put eighteen. It’s always nines, you know, when somebody has turned a thing around.',
        why: 'Between 81 and 18 there are 63. Swap any two figures, and the mistake can be divided by nine. It’s the first thing that a bookkeeper tries.' },

      { id: 'kn_kisses', by: 'tova', title: 'Everybody', worth: 20,
        ask: 'When it’s midnight, everybody kisses everybody. I *hate* it. There’s going to be nine of us. I’m going to count them, and then I’ll know how many there are, and next year I can say.',
        spec: { kind: 'answer', type: 'number', answer: 36, max: 999, unit: 'kisses', ask: 'How many does she count?',
          prompt: 'There are nine people, and at midnight every one of them kisses each of the others, once. One kiss does for both.',
          near: { '72': 'You’ve counted every one of them twice. It takes two people to do it.', '81': 'Nobody has to kiss *themselves*.', '28': 'That’s if she stays behind the stove. She’s tried that.', '9': 'If only.', '45': 'That’s one too many people.' } },
        hints: ['Each of the nine has eight others to get through.', 'Nine eights are seventy-two. But when Dagny has kissed Halvard, then that’s Halvard done as well.', 'So it’s half of that.'],
        done: 'Thirty-six. That’s thirty-six too many.',
        why: 'Each of the nine kisses eight others, and that makes 72. But there are two people to every kiss, and so each of them has been counted twice.' },

      { id: 'kn_fish', by: 'halvard', title: 'Going home', worth: 35,
        ask: 'My father used to do this one with matches, when there was no going out. That’s a fish. It’s swimming out. I’m only saying: it’s New Year’s Eve.',
        spec: { kind: 'matches', w: 340, h: 236, slots: slots, on: OUT, moves: 3, goals: [HIGH, LOW], prompt: 'The fish is swimming out to sea, to the left. Move three matches, and no more, so that it’s the same fish, and it’s swimming home.' },
        hints: ['Most of it can stay exactly where it is, and be another part of the fish.', 'It won’t swim home along the same line. It’ll be a little higher up than it was, or a little lower down.', 'The three matches all come off the same side: half of the mouth, the fin, and half of the tail.'],
        done: 'There she goes. She’ll be in by midnight.',
        why: 'Take half of the mouth, a fin, and half of the tail from one side, and lay them on the other. What used to be its nose is now a part of its tail.' },

      { id: 'kn_knight', by: 'eskil', title: 'Corner to corner', worth: 30,
        ask: 'I have the whole of the evening, most evenings. So I thought that I’d walk my knight from this corner to the one across from it, and have him stand on every square in the board on his way there. Once each, and no more. I’ve been at it since October.',
        spec: { kind: 'answer', type: 'choice', answer: 'never', ask: 'Can it be done?', options: [{ id: 'many', label: 'Yes, and in a good many ways' }, { id: 'one', label: 'Yes, but only in one way' }, { id: 'white', label: 'Only if he starts from a white corner' }, { id: 'never', label: 'No, never' }],
          prompt: 'A knight goes two squares along and one to the side. He’s to start in one corner of a chessboard, stand once on each of the sixty-four squares, and finish in the corner that’s farthest away.',
          near: { many: 'There are a great many ways to stand on every square. It’s where he has to finish that’s the trouble.', one: 'He’d have found it by now. He’s very patient.', white: 'It makes no difference which color he starts on. But it was a good thing to think about.' } },
        hints: ['Every time that he jumps, a knight goes from a dark square to a light one, or from a light one to a dark.', 'To stand on all sixty-four he has to jump sixty-three times. So does he finish on the color that he started from, or on the other?', 'Now look at a chessboard. What color’s the corner across from this one?'],
        done: 'Never? Oh. *Oh.* Then it isn’t that I’m bad at it. Do you know, I think that I’ll go on with it anyway.',
        why: 'He changes color with each of his sixty-three jumps, so he has to finish on the other color. But two corners that are across from one another are the same.' },

      { id: 'kn_tomorrow', by: 'oldtansy', if: 'ch>=3', title: 'Never once arrived', worth: 20,
        ask: 'I had this one from a schoolteacher I used to know. It took me a week. I was quite put out.',
        spec: { kind: 'answer', type: 'word', answer: 'tomorrow', letters: 'easdin', ask: 'What is it?', prompt: 'It’s always on its way; and it has never once arrived.' },
        hints: ['You’ve been waiting for it since supper.', 'By the time that it gets here, it’s called something else.', 'It has eight letters, and it begins with T. There’ll be a new one at midnight.'],
        done: 'Tomorrow. Yes. I shan’t be wanting that one. You have it.',
        why: 'As soon as it comes, it’s today.' }
    ];
  })();

  // ================================================================ WORDS
  function nameOf(o) { if (!o) return null; var e = o.t === 'item' ? S.items[o.id] : o.t === 'feat' ? S.features[o.id] : o.t === 'npc' ? S.npcs[o.id] : null; if (!e) return null; return o.t === 'npc' || e.proper ? e.name : 'the ' + e.name; }
  // none: said with nothing named, one text or one for each place; some: with {it}
  function fun(none, some) { return function (ctx) { var nm = nameOf(ctx.ev && ctx.ev.o); ctx.to(ctx.me, nm && some ? some.replace(/\{it\}/g, nm).replace(/\{It\}/g, nm.charAt(0).toUpperCase() + nm.slice(1)) : typeof none === 'string' ? none : none[ctx.me]); }; }
  function byWord(table, dflt) { return function (ctx) { var w = String((ctx.ev && ctx.ev.text) || '').toLowerCase().split(/\s+/)[0]; (table[w] || dflt)(ctx); }; }
  var SHOUT = fun({ A: 'You shout. It goes out over the ice, and something a long way off gets up and flaps.', B: 'You shout. The wind takes it out of your mouth, and brings you back a different one.', C: 'You shout. Somebody’s dog answers. It’s been waiting all night for that.' }, 'You shout at {it}. It makes you feel better. It doesn’t do a thing for {it}.');
  var SING = byWord({
    whistle: fun({ A: 'You whistle, and stop. Nobody in Hask whistles after dark.', B: 'You don’t whistle on a rock. It knows perfectly well that you’re there.', C: 'You whistle a bar of what was on the radio at supper. It’s not a tune that anybody’s ever whistled twice.' }, 'You whistle at {it}. Nothing whistles back.'),
    hum: fun('You hum. It hums back; the bronze does. It’s a little bit flat.', 'You hum at {it}.')
  }, fun('You sing a line of a hymn. Somebody in your hand knows the second line.', 'You can’t play {it}.'));
  S.verbs = {
    call: SHOUT, shout: SHOUT, yell: SHOUT, scream: SHOUT,
    play: SING, sing: SING, whistle: SING, hum: SING,
    boil: [{ if: 'in:a_inn here:dorcas', say: '@dorcas: Leave that. It knows me.' }, { if: 'in:b_kitchen|in:c_cottage', say: 'It takes its time. You look out of the window until it’s finished thinking.' }, { say: 'There’s nothing here to do it on.' }],
    order: [{ if: 'in:a_inn here:dorcas', say: '@dorcas: When you’ve found her.' }, { say: 'There’s nobody here to take it.' }],
    stop: [{ if: 'in:a_inn', do: 'run:chapel_door' }, { say: 'You’d like to. It doesn’t stop.' }],
    hang: [
      { if: 'in:b_gully has:handlamp', do: 'run:hang_lamp' }, { if: 'in:b_gully ch=2 has:shackle', do: 'run:fit_shackle' }, { if: 'in:b_gully ch>=3', do: 'run:hang_clapper' },
      { say: 'There isn’t anything here to hang it on.' }],
    change: [{ if: 'in:b_gully has:shackle', do: 'run:fit_shackle' }, { if: 'in:b_gully ch=2 !chg_shackle', say: 'You’d need a better one, to put in its place.' }, { say: 'You leave it as it is.' }],
    warm: [{ if: 'in:a_tower !saved_a', do: 'puzzle:warm' }, { say: 'You put your hands under your arms, and count to twenty.' }],
    write: [{ if: 'ch<4', say: 'Not yet. There’s only the one line left, and you’ll want it later.' }, { say: 'You’ve written it.' }],
    whisper: [{ if: 'in:a_tower !solved:warm', say: 'You say something quietly. Her eyes come around to you, but they don’t stop. Get her warm first.' }, { say: 'You whisper it. There’s nobody that needs to hear it.' }],
    hold: fun('You’ve got something to hold already.', 'You hold on to {it}, for a bit.'), feel: fun('It’s cold. Everything’s cold. It’s the thirty-first of December.', 'You put your hand on {it}. It’s as cold as you’d expect.'),
    jump: fun('You jump up and down, for the warmth.', 'You look at {it}, and think better of it.'),
    dance: fun({ A: 'You stamp your feet. It’s as near to dancing as anybody gets in Hask.', B: 'You do three steps of a polka, around the thing in your hand. Nobody will ever know.', C: 'You dance with a pair of headphones on. You’ve had worse partners.' }, 'You aren’t going to dance with {it}.'),
    clap: fun('You clap your hands, for the blood. It sounds like one person clapping.', 'You clap at {it}. It takes it very well.'),
    laugh: fun('You laugh. In two other places somebody looks up.', 'You laugh at {it}.'),
    kick: fun('You kick at nothing, and get it.', 'You kick {it}. You’re the only one who’s sorry.'),
    hit: fun('You hit the air. It’s too quick for you.', 'Somebody has been hitting things already, tonight. Look how that went.'),
    hug: fun('You put your arms around your own coat.', 'You put your arms around {it}, for a moment. Nobody’s looking.'),
    kiss: fun('Not till midnight.', 'Not till midnight.'),
    swim: fun({ A: 'In December? The mere would have you in about as long as it takes to say so.', B: 'You’ve seen what’s under the landing. It’s all teeth.', C: 'People here don’t. They’ve got more sense, and longer memories.' }, 'Not in {it}.'),
    pray: fun('You say one. It isn’t addressed to anybody in particular. You only put down where you are, and what’s wanted.', 'You bow your head over {it} for a moment.'),
    think: fun('You lay it all out in your head, in two columns. It looks better on the board.', 'You think about {it}. It might tell you more if you looked at it closely.'),
    smile: fun('You smile. It’s only for practice.', 'You smile at {it}.'), nod: fun('You nod. They can’t hear that.', 'You nod at {it}.'),
    cry: fun('You do, for a bit. Nobody in your hand says a word. But none of them goes away.', 'You do, for a bit.'),
    sit: fun('You sit down. You get up again. It’s that sort of night.', 'You sit on {it} for a moment.'),
    sleep: fun('Tonight? With that in your hand?', 'You aren’t going to lie down on {it}.'),
    eat: fun({ A: 'Dorcas would only have to look at you, and there’d be eel.', B: 'There’s the end of the ham. It’s Mr. Tregar’s end.', C: 'You’ve half a packet of crackers. They’ve got sand in them. Everything here has.' }, 'You aren’t going to eat {it}.'),
    drink: fun('Something hot would be a good idea.', 'You’d better not drink {it}.'),
    wave: fun('You wave. They can’t see that.', 'You wave at {it}.'),
    knock: fun('You knock on the nearest wood.', 'You knock on {it}. Nobody’s in.'),
    climb: fun('There’s nothing here to climb.', 'You’d rather not climb {it}.'),
    ring: fun('There’s only one bell in all of this; and it isn’t here.', 'It wouldn’t ring.'),
    dig: fun('You haven’t a spade.', 'You haven’t a spade.'),
    light: fun('There’s light enough.', 'You’d better not.'),
    wear: fun('You’re wearing everything that you’ve got.', '{It} wouldn’t fit.'),
    count: fun('One. Two. Three. It’s surprising how much it helps.', 'You count {it}. There’s one.')
  };

  // the clocks in the paintings were painted at another hour: the game paints them over, and puts the night's own time on
  S.dials = { at: {
    'scenes/a_inn': { w: 960, h: 640, c: [701.2, 206.4], up: [0, -17.5], side: [17.3, 0], look: 'iron', marks: 'roman', face: ['#64412d', '#53362a'], fat: 1.5 },
    'scenes/a_inn-morning': { w: 960, h: 640, c: [701.2, 206.4], up: [0, -17.5], side: [17.3, 0], look: 'iron', marks: 'roman', face: ['#9c8168', '#897259'], fat: 1.5 },
    'scenes/c_cottage': { w: 960, h: 640, c: [716, 147.4], up: [0, -35], side: [33.5, 0], look: 'iron', marks: 'strokes', face: ['#875d46', '#74513a'] },
    'scenes/c_house': { w: 960, h: 640, c: [241.7, 120], up: [0, -17.9], side: [12.2, 2.6], look: 'iron', fat: 1.3 }
  } };
  S.ui = {
    loading: 'Winding the clocks…',
    finding: 'Listening…',
    stay: 'Stay and listen',
    endButton: 'The last stroke',
    told: 'It has been rung.',
    endPortrait: 'kn_oldtansy',
    alone: 'There’s nobody in your hand. Not yet.',
    soloChat: 'You say it out loud, and listen; and there’s only the room.',
    sendHint: 'Nothing goes across but what you say.',
    sendZone: 'Nothing goes across but what you say',
    partnerWords: ['voice', 'other voice'],
    inviteKicker: 'Nine o’clock',
    inviteBody: 'Somebody’s holding a piece of a bell, in another year, and it’s about to ring. There are two more pieces. One of them could be yours.',
    offline: 'The line has gone quiet. What you do is kept, and it’ll go across when it comes back.',
    partnerAway: 'has put it down for a minute',
    accuseBanner: 'Who rang at nine?',
    accuseButton: 'Say who rang',
    accuseKicker: 'Nine o’clock',
    accuseNote: 'You don’t have to agree. It’ll come out the way that most of you think.',
    accuseThey: 'has said who rang.',
    accuseWritten: 'You say it, out loud, to the thing in your hand.',
    accuseSolo: 'You say it out loud.',
    chooseNote: 'It goes by what most of you want.',
    chooseTie: 'You don’t agree. Talk it over, and one of you choose again.'
  };
  S.onJoin = { say: 'Three places. The same night of the year, and the same minute of it: a minute to nine.\nBetween the first of them and the last there are eighty-one years.' };

  // ================================================================ REGISTER
  Object.keys(S.items).forEach(function (id) { if (!S.items[id].at) S.items[id].at = 'offstage'; });
  root.__KeepersStories = root.__KeepersStories || {};
  root.__KeepersStories.knell = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
