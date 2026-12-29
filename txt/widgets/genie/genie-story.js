/* The story of the Cabinet of Lost Things: seven owners of a brass lamp, 1911 to 2025, and twelve drawers each.
 * Every piece is short, can be skipped, and is kept in the journal. Notes are one owner's own words.
 */
(function () {
  const T = (thing, label, note, x) => Object.assign({ thing, label, note }, x || {});
  const S = {};

  S.prologue = [
    { head: 'Larch Street, Atlanta', text: 'The house was sold the way old houses are, room by room, by a man with a clipboard and a cold. You came for a lamp. You left with a lamp and the cabinet it sat on, because he said they came together and he was tired of carrying things.\n\nThe cabinet has eighty-four little drawers, each with a brass label. None of them opens.' },
    { text: 'That night you rubbed the lamp, because who wouldn\u2019t.\n\nThe smoke came up slow and violet and stood on the floor of your attic like it had been waiting for a bus. It had eyes. It had, as far as you could tell, opinions.\n\n\u201cOh,\u201d it said. \u201cA new one. Hello. Think of something.\u201d' },
    { text: '\u201cI should tell you the rules,\u201d it said, after it had found your toaster in nine questions. \u201cI can only say yes and no. Long story. And the drawers open for whoever names what is inside them.\n\n\u201cSeven people kept me before you. Each left me twelve things, and a way of asking. I can\u2019t open a single one. I\u2019ve tried for a hundred years. Would you?\u201d' },
    { text: '\u201cThe cabinet? It goes where the lamp goes. It was in a lighthouse, and in a magician\u2019s trunk, and in a hatbox in Minnesota, and in a shoebox in the mail. Whatever an owner puts in a drawer stays in the drawer and stays with them, both. Don\u2019t ask me how. Ask me yes or no.\u201d' }
  ];

  // what the genie says: after an answer now and then, when it finds your thing, when it comes back
  S.genie = {
    say: {
      yes: ['Warm.', 'Mm-hm.', 'Write that down.', 'You\u2019re circling it.', 'That was a good one.', 'Go on, then.'],
      no: ['Cold as a cellar.', 'Not even close.', 'I like that you asked.', 'Try the other side of the room.', 'No, and I\u2019m enjoying this.'],
      partly: ['Some of them do.', 'It depends on the day.', 'Half a yes.', 'Now and then.'],
      open: ['Nobody knows that. Not even me.', 'That one has no answer I trust.', 'Ask it another way.'],
      both: ['The pair agrees.', 'Both, for once.'],
      one: ['One of them. Which, I won\u2019t say.', 'Only one.'],
      neither: ['Not a trace of it in either.', 'Neither one.'],
      static: ['Kssh\u2026 the dial, try the dial.', 'Lost in the hiss.']
    },
    won: ['I knew it at the seventh question. I waited to be polite.', 'Again! Think of a harder one.', 'Put it on the shelf. I like a full shelf.', 'That one I\u2019ll remember.', 'Ha. I can smell a {thing} from the next room.', 'You think loudly, you know.'],
    lost: ['I\u2019ve never met one of those. Tell me.', 'You win. Teach me what it was.', 'Out of questions and out of luck.'],
    think: ['Think of something.', 'Another? Think of something.', 'Something in mind? Good.']
  };

  // =========================================================================
  // 1911 · Ada Fenwick, keeper's widow, Pollock Ledge Light, Maine: it answers plainly
  // =========================================================================
  const ada = {
    year: 1911, name: 'Ada Fenwick', sign: 'A. Fenwick, Keeper', title: 'The keeper\u2019s widow', form: 'log', tint: 1,
    rule: 'Ada\u2019s drawers. It answers plainly.',
    intro: [
      { head: 'Pollock Ledge Light, Maine', text: 'The first one wrote in the lighthouse log, because it was the only book she had and she did not believe in wasting paper.\n\n\u201cMarch 4, 1911. Wind NW, strong. Lamp lit 5:40. Walt went out at noon with the doctor for the Cole baby. Has not come back. I have the light.\u201d' },
      { text: '\u201cShe found me the next spring, in a crate that washed up on the ledge,\u201d the genie says. \u201cShe didn\u2019t rub the lamp. She polished it, which is not the same, and took an hour, and I came out anyway.\n\n\u201cShe looked at me for a long time. Then she said, \u2018Can you find a man?\u2019 And I said yes, which was the first true thing I\u2019d said in two hundred years.\u201d' },
      { text: '\u201cShe asked me questions every night for a month. Was he north of the ledge. Was he deeper than forty feet. Was the doctor with him. I could only say yes or no, so it took a month.\n\n\u201cAt the end she rowed out alone and dropped a wreath of spruce exactly where he was. Then she came home and lit the lamp at the right minute.\u201d' }
    ],
    outro: [
      { text: '\u201cMarch 4, 1925. Fourteen years. I have asked the lamp for two things and both were found. A light that never failed while I kept it. Walt, where he lies. The third I have given to the lamp itself, who has never had a wish and seemed surprised to be offered one.\u201d' },
      { text: '\u201cIt wants its name,\u201d the genie says, very quietly. \u201cWhoever holds a genie\u2019s whole name holds the genie. Mine was lost before your country had a flag. Ada used her wish, and I found one letter of it, and it was gone from me the moment it was found, as if it had only been waiting to leave.\n\n\u201cShe said: one letter is not a name. She hid it in the last thing she put away.\u201d' },
      { text: '\u201cLet the next one find another,\u201d she wrote. \u201cAnd the next. Whoever listens to all of us may put it together. I would not want a creature on a string, and I would not trust most people with the end of it.\n\n\u201cThe light is automatic now. They sent a man with a clock. I am going to my sister\u2019s in Portland. I will leave you the drawers. \u2014 A.F.\u201d' }
    ],
    remarks: ['Ada would have liked that question.', 'She asked like that too. Straight down the middle.', 'The fog came in just like this, in her log.'],
    drawers: [
      T('a lighthouse', 'Where I lived, and what I kept.', 'Sixty-one steps. Walt counted them the first day and I counted them every day after. You can see the Cole place from the gallery, and on a clear night, Monhegan. I never once let it go dark. People think that is devotion. It is mostly a schedule.'),
      T('a candle', 'For when the big one fails.', 'Lamp oil came by boat, and the boat came when it pleased. I kept a box of these under the stairs for the night the oil ran out. It never did. I burned them anyway, one each March fourth, which is nobody\u2019s business.'),
      T('a rope', 'Walt tied it twice, to be sure.', 'From the boat landing. He tied a bowline and then another over it, every time, and I teased him for it every time. When they brought the boat back it was the only thing on it that held.'),
      T('a storm', 'What took him, and what I watched for.', 'I cannot put a storm in a drawer. I put in the page from the log for the night of the gale of 1913, when I kept the lamp lit with the windows blown in and my hands bleeding. Read it if you want. I did my job.'),
      T('a seagull', 'A thief with a white shirt.', 'One of them took my lunch off the railing every day for nine years. I called him the Deacon. When he stopped coming I was more put out than I can say. This is a feather of his, or of somebody very like him.'),
      T('a rowboat', 'Two oars, and nobody to row the other.', 'I learned to row by myself the spring after. You set your back to where you are going and trust it to be there. That is the whole art, and I recommend it.'),
      T('matches', 'Small fire, kept dry.', 'The tin is from the Diamond Match Company and has held matches since 1901. Wet matches on a lighthouse are a sin. I would sooner be caught without shoes.'),
      T('salt', 'It was on everything, us included.', 'On the windows, on the bread, in the seams of my coat. Scrape the glass every morning or the light goes milky. A jar of it from the rocks, dried on the stove. It tastes like the ledge.'),
      T('a herring', 'Breakfast, dinner, and bait.', 'The Coles sent a barrel every fall for what Walt did. I told them it was not necessary. They said it was not about necessary. I ate herring until I could have swum home.'),
      T('a sweater', 'His, too big for me. I wore it anyway.', 'Gray wool, oiled, the elbows gone. I darned them with blue because blue was what I had. On the coldest nights I wore it to wind the clockwork and pretended the arms were his. You may laugh. I did, sometimes.'),
      T('a foghorn', 'It says one word, very loudly.', 'Two blasts every minute in fog, and fog for thirty days some summers. You stop hearing it. Then it stops and you wake, sure something has gone wrong in the world.'),
      T('an anchor', 'What holds when nothing else does.', 'From the boat. I could not lift it, so I had Pell bring it up in his cart. It is the last thing. I put the letter where I found it: at the front, where an anchor starts. Hold onto things, whoever you are. Then let them go.', { last: true })
    ]
  };

  // =========================================================================
  // 1926 · The Amazing Dunmore, touring stage magician: once in every drawer, it lies
  // =========================================================================
  const dunmore = {
    year: 1926, name: 'The Amazing Dunmore', sign: 'Dunmore', title: 'The magician', form: 'program', tint: 2,
    rule: 'Dunmore\u2019s drawers. Once in every drawer, it lies. Tap the answer you doubt.',
    intro: [
      { head: 'Tonight! Keith\u2019s Theater', text: 'THE AMAZING DUNMORE\nPresents\nTHE ORACLE OF THE LAMP\n\nAsk it anything. It cannot lie!*\n\n*It can, actually. \u2014 a note in pencil, in another hand.' },
      { text: '\u201cHe bought me in a junk shop in Portland for a dollar and a quarter,\u201d the genie says. \u201cHe haggled. Ada\u2019s sister had sold the whole attic. He found out what I was in about a minute, and what I was good for in about two.\n\n\u201cHis real name was Harold Pruitt, of Dayton, Ohio. He wore a cape. It was too short for him and he knew it.\u201d' },
      { text: '\u201cThe act went like this. Somebody in the crowd thinks of a thing. Dunmore asks me questions out loud and I answer yes or no, in a voice like a cello, from inside the lamp. The crowd loses its mind.\n\n\u201cThen he wanted more. He said the trick was too honest. He taught me to tell one lie per round, so the audience could catch me. People love to catch you. I never could stop again.\u201d' }
    ],
    outro: [
      { text: 'From the Dayton Daily News, May 1929: MAGICIAN VANISHES. NOT AS PART OF ACT. Harold Pruitt, known on the stage as The Amazing Dunmore, has not been seen since his engagement at the Rialto in Scranton. He leaves a trunk, a debt to the hotel, and an elephant.' },
      { text: '\u201cThe elephant,\u201d says the genie, \u201cwas not his. That was the trick nobody understood. In 1927 a circus train burned outside Erie. One elephant ran off into the woods and was never found. Dunmore used his first wish to find her.\n\n\u201cHe walked her onto the stage every night, made her disappear behind a curtain, and walked her quietly back to her keeper, who had wept for a year. That was the whole act. He never told anybody.\u201d' },
      { text: '\u201cHis second wish paid off his mother\u2019s house. His third he gave to me, though he pretended he was only tired of it. He hid the letter in the last thing and wrote it out like a program:\n\n\u201cTHE DISAPPEARING LETTER. Watch closely. It is the first thing you will see, and the last you\u2019ll think of.\u201d\n\nThen he disappeared too, and that time he did not walk back.\u201d' }
    ],
    remarks: ['Or did I just lie to you? Keep an eye on me.', 'Dunmore would bow here.', 'Ladies and gentlemen\u2026', 'Pick a card. Any card. Then ask about it.'],
    drawers: [
      T('a rabbit', 'Came out of a hat; went back into a stew.', 'Mr. Buttons. Toured with me four years and bit every stagehand from Albany to Akron. The stew is a lie. He retired to a farm in Kentucky, which is what they always say, but in his case I drove him there myself.'),
      T('a top hat', 'Tall, black, and empty, on my honor.', 'Silk, Knox of New York, with a false bottom that never once worked. The rabbit came from up my sleeve. Always the sleeve. Never trust a man in long sleeves who tells you about his hat.'),
      T('a deck of cards', 'Fifty-two liars and a joker.', 'Bicycle brand, marked on the back with a pin, so I could read them from the stage. The five of clubs is missing. A girl in Toledo took it and would not give it back, and I let her, because she had found me out.'),
      T('a mirror', 'Half of every trick.', 'You don\u2019t see what\u2019s behind it; you see the room twice and think you\u2019ve seen everything. People believe what they see. The trick is deciding what they see.'),
      T('a coin', 'Behind your ear, the whole time.', 'A silver dollar from 1922 that I pulled from the ears of perhaps ten thousand children. A boy in Utica pulled it from mine once. I gave him a dollar for the trouble. It was the only time I was ever fooled on stage, and I loved it.'),
      T('a dove', 'Peace, from a pocket.', 'Doves are easy to hide and hard to keep. Mine was named Mrs. Hale after my landlady, who also cooed and also could not be got rid of.'),
      T('a saw', 'I cut a lady in half twice a night.', 'Her name was Ruth Ellery and she was the bravest person I have known and also the most flexible. The box had a second pair of shoes. She did the hard part. I got the applause.'),
      T('a handkerchief', 'Twenty feet of it, all knotted, all red.', 'Silk scarves tied end to end and stuffed in a hollow thumb. When the show was bad I made them come out slower. When the show was good I threw them at the balcony and let them keep one.'),
      T('a train', 'Eight shows a week, a new town a day.', 'I have slept in more upper berths than any man in Ohio. The 2:10 out of Harrisburg had a porter who could make a dime vanish quicker than I could. I tried to hire him. He said he had a better job.'),
      T('a ghost', 'It cost extra to see one.', 'A s\u00e9ance, Thursday nights, half a dollar more. A sheet, a fan, and a phonograph under the floor. I am not proud. The lamp would not help with those; it said, the only time it spoke without being asked, \u201cNot this.\u201d'),
      T('an elephant', 'She vanished every night at nine.', 'Bess. Four tons, and gentle as a hymn. She never vanished at all. She walked behind a black curtain and stood very still and ate the hay I had left there. The magic was that she was home at all. Do not tell anybody.'),
      T('a zipper', 'Opens with a trick, closes with a trick.', 'The newest thing in 1926: hookless fasteners, on rubber boots. I put one in my cape to escape from a sack in four seconds. This is my last trick, and the letter is in it, right where it starts. Watch closely.', { last: true })
    ]
  };

  // =========================================================================
  // 1943 · Dot and Marion Haskell, the Rialto, Scranton: two things in each drawer
  // =========================================================================
  const sisters = {
    year: 1943, name: 'Dot and Marion Haskell', sign: 'D. & M.', title: 'The sisters at the Rialto', form: 'notes', tint: 3,
    rule: 'The sisters\u2019 drawers. Two things in each: it answers both, one of them, or neither.',
    intro: [
      { head: 'The Rialto, Scranton, Pennsylvania', text: 'Notes passed up the stairs in a coffee can on a string, from the ticket booth to the projection booth and back.\n\nM \u2014 There is a magician\u2019s trunk in the basement under the coal. Papa said never touch it. Papa has been dead six years. \u2014 D\n\nD \u2014 I\u2019ll bring the crowbar. \u2014 M' },
      { text: '\u201cThey found me under Dunmore\u2019s cape,\u201d the genie says. \u201cDorothy sold tickets and Marion ran the projector, and they had not agreed on anything since 1919. When I came out of the lamp they both said \u2018Mine,\u2019 at once.\n\n\u201cSo it went the way of everything in that family. Two of everything. One for each. If you ask about a drawer of theirs, I will tell you whether it\u2019s true of both things, of one, or of neither. That is how they asked me, for two years.\u201d' },
      { text: '\u201cThe first wish they did agree on. Their brother Eddie was in the Signal Corps, somewhere in Sicily, and no letter had come since July.\n\n\u201cThey asked me together, sitting on the stairs with the newsreel flickering through the little window. North of Palermo? Yes. Hurt? Yes. Badly? No. Alive? Yes.\n\n\u201cMarion cried. Dot made her stop, then cried herself.\u201d' }
    ],
    outro: [
      { text: 'M \u2014 A postcard. From Eddie. From NAPLES. He says coming home in the spring and save him a dish of the good ice cream and he has a friend who can fix our sound for nothing. \u2014 D\n\nD \u2014 I know. I read it first. I steamed it. \u2014 M' },
      { text: '\u201cThe second wish they spent on the roof, after the hailstorm. Dot wanted it. Marion wanted a new lens. I found them a roofer who would take a lens in trade, which made nobody happy and was entirely fair.\n\n\u201cThe third wish was for me. Dot said it was only right. Marion said it was her idea. I found the third letter, and they hid it in the last drawer, in the front of the sweet one.\u201d' },
      { text: '\u201cEddie came home in April 1945 with a limp and a radio man from Duluth named Gus. Gus fixed the sound for nothing, as promised. He fixed it so well that he came back every weekend for two years to check on it.\n\n\u201cMarion married him in 1947 and went to Minnesota, and she took me in her hatbox, wrapped in a program from the Rialto. Dot kept the theater. They wrote every week. On paper. No string.\u201d' }
    ],
    remarks: ['Dot would say yes. Marion would say it depends.', 'Two things, remember. Always two.', 'The projector is clattering. Ask again louder.'],
    drawers: [
      T('popcorn', 'What Dot sells, and what goes on it.', 'D \u2014 Ten cents a bag, and the butter is extra, Marion, it is EXTRA. \u2014 M, you put twice the salt on the soldiers\u2019 bags. I saw you. \u2014 D \u2014 They\u2019re a long way from home. \u2014 M', { with: 'salt' }),
      T('a ticket', 'How you get in, and what you pay with.', 'Red for the matinee, blue for evenings. A dime and a nickel, or a quarter for the good seats. Mrs. Kowal paid every Saturday in pennies, counted out one at a time, and Dot let her, every single time.', { with: 'a coin' }),
      T('a piano', 'What played before the talkies, and what we found in the trunk.', 'M \u2014 The old piano still works. Papa played it under the silent pictures. I found a magician\u2019s hat in that trunk, too, with a false bottom. \u2014 D \u2014 Does the bottom work? \u2014 M \u2014 It never did. \u2014 D', { with: 'a top hat' }),
      T('a curtain', 'What goes up, and what we look in before.', 'Red velvet, the color of a good lipstick, which Marion checks in the little glass behind the booth before every show. D \u2014 You check it too. \u2014 M \u2014 Only to see if the curtain\u2019s straight. \u2014 D', { with: 'a mirror' }),
      T('a flashlight', 'How you find your seat, and what makes it go.', 'The usher light, for the boys who sneak in late and the girls who sneak in later. D \u2014 We are out of D cells again. Rationing. \u2014 M \u2014 I took two from the radio. Don\u2019t tell Papa\u2019s ghost. \u2014 D', { with: 'a battery' }),
      T('Charlie Chaplin', 'The little tramp, and what I knitted for Eddie.', 'We ran The Gold Rush again because nobody could bear new films that winter. Marion knitted in the booth by the projector light. M \u2014 The sleeves are uneven. \u2014 D \u2014 So are his arms. He\u2019ll never notice. \u2014 M', { with: 'a sweater' }),
      T('Mickey Mouse', 'The mouse on the screen, and the one behind it.', 'The Saturday cartoon show, a red balloon for every child under ten. Meanwhile a real mouse lived in the storeroom behind the screen and ate the popcorn. D \u2014 Set a trap. \u2014 M \u2014 I named him Walter. \u2014 D', { with: 'a mouse' }),
      T('King Kong', 'The big one on the poster, and the big one in the trunk.', 'We found Dunmore\u2019s billing in the trunk, with a real harness for a real elephant. Then we put up the King Kong poster over the hole in the lobby wall. D \u2014 The ape is bigger. \u2014 M \u2014 The elephant was real. \u2014 D', { with: 'an elephant' }),
      T('chewing gum', 'Under every seat, and on every letter.', 'Wrigley\u2019s went to the boys overseas, so we were scraping old gum off the seats with a butter knife. Marion licked so many stamps for Eddie\u2019s letters she said she could taste the president. \u2014 M \u2014 It was the glue. \u2014 D', { with: 'a stamp' }),
      T('a castle', 'Where the princess waits, and what lights her way.', 'The painted backdrop for the Christmas show, cardboard towers, and real candles until the fire marshal came. D \u2014 He was rude. \u2014 M \u2014 He was right. \u2014 D', { with: 'a candle' }),
      T('Pinocchio', 'A boy who lies, and a bear who listens.', 'Pinocchio ran for three weeks in 1940 and Dot cried every time the whale came. Marion brought her a bear to hold so the children wouldn\u2019t see. D \u2014 I did not cry. \u2014 M \u2014 Your nose is growing. \u2014 D', { with: 'a teddy bear' }),
      T('ice cream', 'Save him the good one, and what he wrote it on.', 'Vanilla, from Brady\u2019s on Lackawanna Avenue, two dishes, kept in the ice box at the back until he came home. And his card from Naples. The letter is in the front of the sweet one, where it begins. We agree about that, for once.', { with: 'a postcard', last: true })
    ]
  };

  // =========================================================================
  // 1958 · Gus Lindqvist, radio repair, Duluth: static eats some answers
  // =========================================================================
  const gus = {
    year: 1958, name: 'Gus Lindqvist', sign: 'G. Lindqvist', title: 'The radio repairman', form: 'ticket', tint: 4,
    rule: 'Gus\u2019s drawers. Static eats some answers. Tap one to tune it in, a few times.',
    intro: [
      { head: 'Lindqvist Radio & TV, Duluth', text: 'WE FIX WHAT TALKS\n\nRepair ticket no. 1. Customer: myself. Item: one brass lamp, in Marion\u2019s hatbox, which I have not opened in a year. Complaint: it hums.' },
      { text: '\u201cMarion died in the winter of 1957,\u201d says the genie. \u201cHer heart. Gus didn\u2019t touch her things for a year, and then he opened the hatbox and I came out, and the poor man nearly put a soldering iron through his hand.\n\n\u201cHe was a quiet one. He didn\u2019t want to look at me. So he put the lamp inside a Zenith console in the back of the shop, and he talked to me through the speaker.\u201d' },
      { text: '\u201cThat\u2019s why my answers in his drawers come through static. I lived in that radio for eleven years. Some answers go under the hiss. Tap one and turn the dial, and it comes back clear, though only a few times in a drawer. Gus never had enough tubes either.\n\n\u201cHe asked me one thing first, very formally, like a man filling out a form. \u2018Can you find a voice?\u2019\u201d' }
    ],
    outro: [
      { text: 'Ticket no. 4471. Customer: myself. Item: a phonograph disc, ten inches, from a recording booth at the Minnesota State Fair, 1948. Found: a pawnshop in Superior, Wisconsin, bin 3. Content: Marion, saying \u201cGus, is this thing on?\u201d and laughing for ninety seconds. Repair: none needed.' },
      { text: '\u201cHis second wish was the Russians\u2019 satellite. October 1957, everybody\u2019s talking about it, and Gus wants to hear it himself, not on the news. I found him the frequency. He built an antenna on the roof out of a bed frame and stood up there in the cold until it came: beep, beep, beep.\n\n\u201cHe said it was the loneliest thing he ever heard. He meant it as a compliment.\u201d' },
      { text: '\u201cThe third he gave me without a speech. I found the fourth letter of my name and he hid it, the way the others did, at the front of the last thing in his drawers, the thing that holds on.\n\n\u201cGus died in 1970, at his bench. He left the shop, the Zenith, and me to his sister\u2019s girl, Lolly. She came up from Galveston to clear the place out and found a lamp talking in a radio. She took it well. She was a ship\u2019s cook.\u201d' }
    ],
    remarks: ['There\u2019s a tube going in this set.', 'Gus would tap the cabinet here. Twice.', 'Coming in clearer now.'],
    drawers: [
      T('a radio', 'I fix them. One of them talks back.', 'The Zenith Model 12-S-232, walnut, 1946. It took me a week to find what was humming, and when I did, it said hello. I keep the back off it now so it can breathe, though I am told it does not strictly need to.'),
      T('an antenna', 'Up on the roof, listening for something.', 'Bed frame, copper wire, two broomsticks, and a lot of language Marion would not have liked. The neighbors thought I was trying to get Channel 6 from Minneapolis. I let them think it.'),
      T('a light bulb', 'Burns bright, then burns out, like the rest of us.', 'The one over my bench lasted nine years, which is unheard of. It went out the night after Marion\u2019s birthday, and I sat in the dark a long time before I changed it.'),
      T('a screwdriver', 'Flat head, worn smooth, from my father.', 'He used it on threshing machines in Sweden and I use it on vacuum tubes in Duluth. The handle is shaped exactly like his hand, and now like mine. That is how you know a tool is good.'),
      T('a battery', 'Everything that talks needs one, or a plug.', 'Burgess No. 6, the big round one, for the farm radios out past Two Harbors. The farmers bring them in dead in March, after a winter of the Grand Ole Opry. I would like to hear some of that music sometime. I am told it is all about heartache.'),
      T('a satellite', 'It goes beep, and it goes around.', 'Twenty megacycles. I wrote it on the wall by the shop door in pencil, and I won\u2019t paint over it. Nobody believes I heard it from my own roof. The lamp does.'),
      T('a guitar', 'Six strings and a boy who wanted it louder.', 'Bobby Zimmerman\u2019s friend brought in a pickup to wire into his amplifier, up from Hibbing. I told him it would never sound right. He said that was the idea. Kids.'),
      T('Elvis Presley', 'The kids brought him in, on a record player.', 'Every girl in Duluth broke her record player in 1956 playing the same song. I fixed thirty-one of them. I could sing you Hound Dog in my sleep and some nights, Marion said, I did.'),
      T('a robot', 'Tin, wind-up, sparks from its chest.', 'A boy brought it in with a broken spring. Japanese, very well made. I fixed it and put a little bulb in its chest that lights when it walks, for no charge, because the boy looked at it the way I look at radios.'),
      T('a jukebox', 'At the Pickwick, the one Marion liked.', 'A Seeburg Select-o-Matic, a hundred records. I kept it running for the Pickwick for free, as long as B-7 stayed in. B-7 was Moonlight Serenade. You can guess why.'),
      T('a microphone', 'What she spoke into, once, at the fair.', 'The booth was a quarter. You stepped inside and talked for a minute and a half, and a man cut it onto a disc for you while you waited. I was too shy to go in. She went in alone. Now I have that.'),
      T('a magnet', 'It holds on, even when you pull.', 'From a speaker I took apart in 1937, my first repair. It has held my bench screws for twenty-one years and never let one go. The lamp\u2019s letter goes at the front, where a magnet starts. Something that holds should hold that.', { last: true })
    ]
  };

  // =========================================================================
  // 1971 · Lolly Reyes, cook, research vessel Petrel: rations
  // =========================================================================
  const lolly = {
    year: 1971, name: 'Lolly Reyes', sign: 'L. Reyes, Cook', title: 'The ship\u2019s cook', form: 'galley', tint: 5,
    rule: 'Lolly\u2019s drawers. Rations: only a few questions from each group, or only so many \u201cno\u201ds.',
    intro: [
      { head: 'R/V Petrel, bound for the Antarctic Peninsula', text: 'GALLEY STORES, departure Punta Arenas, 12 Dec 1971.\nFlour, 900 lb. Coffee, 160 lb. Potatoes, 40 sacks. Canned peaches, too few. Hot sauce, my own, enough. One brass lamp, my uncle Gus\u2019s, NOT for cooking.' },
      { text: '\u201cOn a ship you count everything,\u201d the genie says. \u201cLolly counted the eggs, the coffee, the cigarettes, the days. Forty-one people, four months, one cook. She counted my answers too. She said a question is food for the mind and you can\u2019t let the crew gorge on it.\n\n\u201cSo in her drawers you get a ration. A few questions from each shelf of things, or only so many no\u2019s before the galley shuts. I didn\u2019t make the rule. I\u2019ve just never been able to stop following it.\u201d' },
      { text: '\u201cShe was the first to ask what I wanted to eat. Nothing, I said. She made me a plate anyway, every Sunday, and set it by the lamp. Chicken adobo, like her mother\u2019s. I never ate any. She never stopped.\n\n\u201cHer first wish came in January, in the pack ice. The Petrel was stuck, and the captain was afraid of a blow.\u201d' }
    ],
    outro: [
      { text: 'GALLEY LOG, 9 Jan 1972. Ice all around since Thursday. Asked the lamp for a way out. Questions all night with the second mate holding the chart. Found a lead to the southwest, three miles, no wider than a street. Captain asked how I knew. Told him I have a nose for it. He made me cook supper anyway.' },
      { text: '\u201cHer second wish was for Dr. Okafor, the bird man, who walked out to count albatrosses on the ice shelf and walked into a whiteout. Twenty questions, in the dark, with the wind at sixty knots. They found him nine hundred yards out, sitting on his pack, singing to keep warm.\n\n\u201cHe married her two years later. She said it was the least he could do.\u201d' },
      { text: '\u201cThe third wish she gave me on the last night before Punta Arenas. I found the fifth letter and she hid it in the thing she loved best, her mother\u2019s umbrella, a black one with a bamboo handle, which she carried to Antarctica where it is too windy for umbrellas and it never, ever rains.\n\n\u201cThen she went ashore for good. A diner in Pittsburgh. A girl who played chess at the counter.\u201d' }
    ],
    remarks: ['Mind the ration.', 'Lolly would ladle out another, if you asked nicely.', 'The galley closes at eight.'],
    drawers: [
      T('soup', 'Forty-one bowls, every day at noon.', 'Split pea when the sea was calm, because it stays in the bowl. Chicken when it was rough, because it doesn\u2019t, and then nobody has to eat it. A cook on a ship has to think like a sailor and also like gravity.'),
      T('a potato', 'Forty sacks, and they all went soft.', 'Potatoes hate a long voyage. By February they had eyes on them that looked at you. I made them into everything: bread, soup, a cake once. The crew still talks about that cake. Not kindly.'),
      T('an iceberg', 'Big as a town, mostly hidden.', 'The size of Galveston, the mate said, and only one-ninth of it showing. I kept a piece of it in the freezer for the drinks. It was ten thousand years old and it fizzed in the glass like it was glad to be out.'),
      T('a penguin', 'A waiter in a hurry.', 'Adelies, by the thousand, at the rookery on Paulet Island. They stole the stones from each other\u2019s nests the moment the neighbor turned around. The bird men said it is about love. It looked like it was about stones.'),
      T('a blue whale', 'The biggest thing that ever lived, and it came to look at us.', 'She came up a hundred yards off the starboard side and breathed. I have never heard anything like it. The whole crew stopped. Even the engine sounded quieter. I burned the bacon and nobody said a word.'),
      T('an albatross', 'Dr. Okafor counted them; I fed one.', 'A wandering albatross, ten feet wingtip to wingtip, followed us for three days. I threw it bacon rind. The doctor said not to. The albatross disagreed with him and so did I.'),
      T('a compass', 'Points the way, even when you don\u2019t want to go.', 'My father\u2019s, from the shrimp boats. It lies a little near the pole, the mate says, because the south of the world pulls it all crooked. I don\u2019t mind. I know people like that.'),
      T('a pineapple', 'The last fresh fruit south of sixty.', 'I hid one in the cold room for two months, behind the lard, for Christmas. On Christmas morning I cut it into forty-one pieces. Forty-one people stood in the galley in long underwear eating pineapple and not one of them said anything for a full minute.'),
      T('coffee', 'Rationed, guarded, never enough.', 'One hundred sixty pounds, and the engineers drank sixty of it by New Year\u2019s. I put a lock on the can and wore the key around my neck. The captain called me the Admiral. He did not get extra.'),
      T('the Moon', 'Up all night, in the summer down there.', 'In December down there the sun hardly sets. The Moon hangs up in a white sky in the middle of the night like it lost track of the time. I know the feeling. On a ship you do.'),
      T('a sled', 'For the boxes, and once for the doctor.', 'We pulled stores across the ice on a wooden sled from Norway. When they brought Dr. Okafor back out of the whiteout, it was on the same sled, on top of the flour. He made a joke about being dough. I cried into the soup.'),
      T('an umbrella', 'Never rained, never once. I carried it anyway.', 'Mama\u2019s. Black silk, bamboo handle, from Manila, 1938. She gave it to me when I first shipped out. \u201cFor the weather,\u201d she said. It\u2019s the last thing in my drawers. The letter goes in the front of it. Open it indoors if you like. I always did.', { last: true })
    ]
  };

  // =========================================================================
  // 1986 · Nora Kowalczyk, twelve, chess, Pittsburgh: the thing moves
  // =========================================================================
  const nora = {
    year: 1986, name: 'Nora Kowalczyk', sign: 'N.K., age 12', title: 'The chess girl', form: 'diary', tint: 6,
    rule: 'Nora\u2019s drawers. The thing moves to whatever fits worst for you, until it can\u2019t anymore.',
    intro: [
      { head: 'Lolly\u2019s Diner, Butler Street, Pittsburgh', text: 'Feb 2, 1986. Lolly is closing the diner. She gave me the lamp from behind the register. She said it was a game. It is a GENIE. It is purple. It played me at twenty questions and won in eleven and then it was smug about it, which I didn\u2019t know smoke could be.' },
      { text: '\u201cNora played chess at the counter every afternoon after school,\u201d the genie says. \u201cAgainst old men from the mill, mostly, and mostly she won. Her father had worked at the J&L works until it shut down, and now he was home all day, so she was not.\n\n\u201cShe beat me at twenty questions within a week. I was furious. I had been doing this since before chess had a queen.\u201d' },
      { text: '\u201cThen she taught me something. A good player, she said, doesn\u2019t decide which plan she\u2019s on until you\u2019ve shown her yours. So in her drawers, the thing isn\u2019t decided. It is whatever fits worst for you, every answer, until there\u2019s nothing left it can be.\n\n\u201cIt\u2019s fair. Every answer I give you is true for something still in the drawer. You only have to corner it.\u201d' }
    ],
    outro: [
      { text: 'April 11, 1986. 4:10 a.m. Up on the ridge at Hartwood Acres with Dad and Lolly and Dad\u2019s binoculars and the lamp in my backpack. The lamp found the exact place and time. It was a smudge. A tiny gray smudge. Dad cried and said he would remember it when he was old. It comes back in 2061. I will be eighty-seven.' },
      { text: '\u201cHer second wish she used for her father,\u201d says the genie. \u201cFind him a job, she said. I am a finder, not a fairy. But I found the notice for a machinist at the Westinghouse plant in a newspaper on a bus seat, and she put it on the kitchen table without a word.\n\n\u201cHe got it. He thought it was luck. She let him.\u201d' },
      { text: 'June 30, 1986. I wrote down the six last things from all the drawers. Anchor, zipper, ice cream, magnet, umbrella, and mine. Then I wrote the first letters and I saw it was a word, or the start of one. I could probably guess the end.\n\nI won\u2019t. Nobody should have it. Not even me.' },
      { text: '\u201cShe put me in a shoebox,\u201d the genie says, \u201cwith my sixth letter hidden in the front of her telescope, the little brass one Lolly gave her for the comet. She wrapped the box in brown paper and wrote no address on it at all. No return. And she dropped it in the mailbox on Butler Street.\n\n\u201cShe said: let it be lost properly. She was twelve.\u201d' }
    ],
    remarks: ['Your move.', 'Nora would see three moves ahead. Can you?', 'Check. Not mate, though.', 'It just slipped away from you, didn\u2019t it?'],
    drawers: [
      T('chess', 'Sixty-four squares and old men who hate losing.', '1. e4 e5 2. Nf3 Nc6 3. Bb5. Mr. Sadowski plays it every day and I beat it every day. Today he said, \u201cOne day you will play a computer.\u201d I said one day the computer will play ME. He thought that was funny. It wasn\u2019t a joke.'),
      T('a Rubik\u2019s Cube', 'Six sides, and I\u2019m stuck on the last layer.', 'My record is one minute forty-one. The boy who sits behind me in homeroom says he can do it in one minute. He peels the stickers off. I saw him. I didn\u2019t tell, but I let him know I know, which is worse.'),
      T('Pac-Man', 'A yellow mouth that eats the dots.', 'There\u2019s a machine at the bowling alley. I got to level 12 with a roll of quarters from my birthday. The ghosts each chase you differently. The pink one goes where you are about to be. That is the scary one. That is the one I like.'),
      T('a cassette tape', 'Side A is chess openings; side B is Madonna.', 'I taped the openings off a library record, then taped the radio over the second half by accident. So now it goes: Sicilian Defense, Najdorf variation, and then Like a Virgin. I study better that way, actually.'),
      T('a comet', 'It comes back every seventy-six years.', 'Halley\u2019s. Everybody said it would be the sight of the century and then it was the size of a dust speck. I don\u2019t care. Mark Twain was born when it came and died when it came back. I like a thing that keeps its appointments.'),
      T('an elevator', 'Up and down, in the Gulf Tower.', 'Forty-four floors, and the weather light on top goes blue for fair, red for rain. Dad took me up the week the mill closed. We stood at the top and he said, \u201cWell.\u201d That was all. Then we went down.'),
      T('Sherlock Holmes', 'He would have found the thing by now.', 'You eliminate the impossible, and whatever remains, however improbable, is the answer. He says that in four different stories. It is also how you play twenty questions against a genie that cheats.'),
      T('a bicycle', 'Red, secondhand, and very fast down Butler Street.', 'A Schwinn from the church sale for six dollars. The brakes squeal at every stop sign like an owl. Lolly says I ride it like I\u2019m being chased. I am. By time. I read that somewhere.'),
      T('a library', 'Carnegie built it; I live in it.', 'The Lawrenceville branch. Mrs. Dunn lets me take out eleven books when the limit is six because I bring them back. I read every chess book on the shelf. Then the bird books. Then the books about genies. None of them were right.'),
      T('a teddy bear', 'Old, from a cinema, older than Lolly.', 'Lolly gave it to me with the lamp. It came from her uncle\u2019s wife, who was one of the sisters from the cinema in Scranton. They sold bears like it in the lobby for Pinocchio. Its tag says LIAR in very neat handwriting. I named it Mr. Sadowski.'),
      T('a balloon', 'A red one, let go of on purpose.', 'At the comet party at the library. Everybody let one go at the same time, to see how high they went. Mine went straight up and I watched it until I couldn\u2019t. I think it\u2019s still going. I think some things should.'),
      T('a telescope', 'A brass one, for a comet that was a smudge.', 'Lolly\u2019s, from the ship. She gave it to me for Halley. It\u2019s the last thing. The sixth letter is at the front of it. I know what the letters are. I\u2019m not writing them here. That isn\u2019t how you win this game.', { last: true })
    ]
  };

  // =========================================================================
  // 1999 · Delphine Moss, clerk, Mail Recovery Center, Atlanta: ask by letter
  // =========================================================================
  const delphine = {
    year: 1999, name: 'Delphine Moss', sign: 'D. Moss, Clerk', title: 'The dead letter clerk', form: 'case', tint: 7,
    rule: 'Delphine\u2019s drawers. Ask by letter: three questions at a time, answered together.',
    intro: [
      { head: 'Mail Recovery Center, Atlanta', text: 'CASE 99-0412. Parcel, brown paper, no address, no return. Mailed Pittsburgh, PA, July 1, 1986. Held thirteen years in Bay 6 behind a crate of unclaimed fruitcakes. Contents: one brass lamp, one note in a child\u2019s handwriting. Disposition: \u2014' },
      { text: '\u201cThe dead letter office,\u201d says the genie, \u201cis where the post sends what can\u2019t be delivered. Letters to nowhere, to the dead, to Santa Claus. They open them to look for an address. If there\u2019s none, after a time, they are destroyed or auctioned.\n\n\u201cDelphine Moss opened my box on a Tuesday. She read Nora\u2019s note. Then she wrote \u2018Disposition: auctioned\u2019 on the form and took me home in her purse. She had worked there for thirty-one years and never once broken a rule.\u201d' },
      { text: '\u201cShe only ever talked to me by letter. Every evening at the kitchen table she wrote me three questions on a card, sealed it, put it on the lamp, and in the morning the answers were on the back.\n\n\u201cI could have just talked. She knew that. She said she had spent her life with letters that never got an answer and she wanted, for once, to send some that did.\u201d' }
    ],
    outro: [
      { text: 'CASE 72-1180. One wedding ring, gold, inscribed \u201cJ. to R. always.\u201d Found in a mailbox in Macon, 1972. Owner: unknown for twenty-seven years. Located with the lamp\u2019s help, after sixty-one letters: Ruth Ames, a widow, in a nursing home in Savannah. Delivered by hand. She put it on and said, \u201cThere you are.\u201d' },
      { text: '\u201cHer first wish had gone to the Santa letters,\u201d the genie says. \u201cEvery December, thousands. She couldn\u2019t answer them all. With me she could find which ones had a real child at the end. A cold apartment. A brother in a hospital. She sent what she could, from her own pocket, signed S.C.\n\n\u201cThe second wish was the ring. The third she gave to me, like all the rest of them. They all did. I never asked one of them.\u201d' },
      { text: 'To whoever buys the cabinet:\n\nI was the seventh. I found the last letter of its name and hid it in my hourglass, at the front, where the others hid theirs. I have read every note in every drawer, because that is my job. I know the name. I never said it.\n\nIt is yours to say now, if you\u2019ve listened. Or not. That is yours too. \u2014 D. Moss' }
    ],
    remarks: ['Your letter is in the post.', 'Delphine always sealed it with a kiss. For luck, she said.', 'Return to sender, address unknown.'],
    drawers: [
      T('a stamp', 'Thirty-three cents, and worth a great deal more.', 'The 1999 stamp had a cherry blossom on it. I bought a sheet every January for the Santa letters, and every year I ran out by the fifteenth of December. I do not regret a single cherry blossom.'),
      T('a postcard', 'Thirty years late, to a city with no street.', 'A picture of the Rialto, Scranton, addressed in Dot Haskell\u2019s hand to \u201cMarion, Duluth,\u201d no street, no number. It reached me in 1991. I knew both names from the drawers. Marion was long gone. I put it here, so that it reached the family, at least.'),
      T('an envelope', 'Every one has a story; most have an address.', 'Most dead letters are only one wrong number. 1214 instead of 1241. A child writes the address of the house she used to live in. You learn to read what people meant. That is most of the job, and most of life.'),
      T('glue', 'For the ones that came apart in the sorting.', 'Elmer\u2019s, the white kind. Every day a letter comes apart in a machine and somebody has to put it back together before it can go on. I was the one. I was very good at it. I should have been a surgeon. I was a clerk.'),
      T('a typewriter', 'For the letters I wrote back.', 'A Smith-Corona, the one my mother wrote her church minutes on. Every Santa letter with a real child at the end of it got an answer, typed, signed S.C. Some of those children are grown now. One wrote to the Post Office in 2010 to say thank you. They gave it to me.'),
      T('a pair of scissors', 'To open what was never meant for me.', 'You are allowed to open dead mail to look for an address. Only that. I used these for thirty-one years and read a great many things that were none of my business. I told no one. Not one person. Except the lamp.'),
      T('a map', 'For finding where they meant to send it.', 'A road atlas of Georgia from 1977 with every small town I ever found a letter for marked in red pen. There are four hundred and twelve red dots. You would be surprised how many people live in places with no name.'),
      T('a pigeon', 'The first mail, and it always came home.', 'There was one on the loading dock for nine years, gray with a white collar. The men called him Inspector. He was there the day I started and gone the day I retired. I\u2019d like to think he got reassigned.'),
      T('Santa Claus', 'Thousands write to him; I answered for him.', 'North Pole, the envelopes say, or just SANTA in a child\u2019s capitals. My rule: if a child asks for a toy, I send a card. If a child asks for something a toy can\u2019t fix, I ask the lamp who they are. Then I do more.'),
      T('the North Pole', 'Where the letters were going, and never got.', 'The North Pole has no post office. The mail stops in Atlanta, in my bay, in bins up to the ceiling. Every December for thirty-one years I was, as far as the United States government is concerned, the North Pole.'),
      T('a wedding ring', 'J. to R., always. Delivered, at last.', 'Ruth Ames wore it for three more years and then her son mailed it back to me, with a note: She wanted you to have it, for the next lost thing. I have kept it in this drawer. I hope it finds someone. I think it might.'),
      T('an hourglass', 'It runs out, then you turn it over.', 'My mother\u2019s, from her kitchen, for the eggs. Three minutes. I am old and I am turning it over one more time. The last letter is at the front of it. Put the seven first letters in order and say them. Then it\u2019s up to you. Only you.', { last: true })
    ]
  };

  S.owners = [ada, dunmore, sisters, gus, lolly, nora, delphine];

  // =========================================================================
  // The last drawer: the name
  // =========================================================================
  S.finale = {
    label: 'Seven last things, the front of each, in order.',
    wrong: ['That isn\u2019t it. Something stirred, though.', 'No. Read the seven again, first to last.', 'Not that. I can\u2019t help you; it isn\u2019t mine to know.', 'The smoke went cold for a moment. Not that one.'],
    said: [
      { text: 'The smoke goes still. For the first time since you met it, it stops moving entirely, the way a room goes quiet when a clock stops.\n\n\u201cAzimuth,\u201d it says. It says it again, carefully, like a word in a language it once spoke. \u201cAzimuth.\u201d' },
      { text: '\u201cThe ways. That\u2019s what it means, in a tongue nobody speaks now. The bearing of a thing along the horizon. Where a ship is heading. Where a star will rise. Which way to walk.\n\n\u201cIt\u2019s a finder\u2019s name. No wonder I couldn\u2019t find it.\u201d' },
      { text: '\u201cYou hold it now,\u201d it says. \u201cThe whole thing. Ada was right: you\u2019re the one who listened to all of them.\n\n\u201cI\u2019d like to say I don\u2019t mind what you do with it. I mind very much. But it\u2019s yours.\u201d' }
    ],
    choices: [
      { id: 'free', label: 'Say it, and let it go', sub: 'It will be free. It may come back to play.' },
      { id: 'keep', label: 'Keep it hidden', sub: 'You know it. Nobody else ever will.' },
      { id: 'rename', label: 'Give it a new name', sub: 'One that is only between the two of you.' }
    ],
    ends: {
      free: { title: 'Free', pages: [
        'You say it out loud: \u201cAzimuth, you\u2019re free.\u201d\n\nThe smoke rises out of the lamp the whole way for the first time, all of it, until the lamp is just a lamp. It goes up through the boards of the ceiling as if they were mist, and the attic smells, very briefly, of the sea, and salt, and popcorn, and coffee, and hot solder, and old paper.',
        'The cabinet is open now, every drawer, the way they were meant to be.\n\nThe lamp stays cold for a week. Then one evening, when you come up the stairs, it is warm. There\u2019s a smudge of violet over the spout like a cloud thinking it over.\n\n\u201cI was in the neighborhood,\u201d it says. \u201cThink of something?\u201d'
      ] },
      keep: { title: 'Kept', pages: [
        'You don\u2019t say it. You write it on a card, the way Delphine would have, and you read it, and you burn it in Ada\u2019s candle, and you put the ashes in the drawer at the top that has no label.\n\n\u201cThat\u2019s what Ada would have done,\u201d says the genie. \u201cThat\u2019s what all of them did.\u201d',
        '\u201cI\u2019ll stay, then,\u201d it says, and it doesn\u2019t sound sorry. \u201cSomebody has to keep the drawers, and somebody has to lose at twenty questions to you.\n\n\u201cI know you know it. You know I know you know it. That\u2019s quite a lot of knowing, for an attic.\u201d'
      ] },
      rename: { title: 'A new name', pages: [
        'You tell it the old name once, so that it has heard it. Then you give it another one: {name}.\n\n\u201c{name},\u201d it says, trying it on like Dunmore\u2019s cape. It\u2019s a better fit.',
        '\u201cAn old name is for the one who found it,\u201d says {name}. \u201cA new one is for the one who gave it. I didn\u2019t know that until now, and I\u2019ve been alive since before there were names for most things.\n\n\u201cWell. Think of something, then.\u201d'
      ] }
    },
    back: ['I was passing by. Think of something?', 'The lamp was warm, so here I am.', 'I went to see the comet\u2019s orbit. It\u2019s on schedule. Think of something.', 'Back for a game. Just one. Maybe two.']
  };

  // a page holds about sixty words: a longer one becomes two, at its paragraphs
  const words = t => String(t).split(/\s+/).filter(Boolean).length;
  const pages = list => list.reduce((out, p) => {
    const o = typeof p === 'string' ? { text: p } : p, parts = o.text.split('\n\n');
    if (words(o.text) <= 70 || parts.length < 2) { out.push(o); return out; }
    let cut = 1, best = 1e9; for (let i = 1; i < parts.length; i++) { const d = Math.abs(words(parts.slice(0, i).join(' ')) - words(parts.slice(i).join(' '))); if (d < best) { best = d; cut = i; } }
    out.push(Object.assign({}, o, { text: parts.slice(0, cut).join('\n\n') }), { text: parts.slice(cut).join('\n\n') });
    return out;
  }, []);
  S.prologue = pages(S.prologue);
  S.owners.forEach(o => { o.intro = pages(o.intro); o.outro = pages(o.outro); });
  S.finale.said = pages(S.finale.said);
  Object.keys(S.finale.ends).forEach(k => { S.finale.ends[k].pages = pages(S.finale.ends[k].pages).map(x => x.text); });
  (typeof module === 'object' && module.exports ? module.exports = S : window.__genieStory = S);
})();
