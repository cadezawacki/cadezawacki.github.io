/* Estate Sale: the people, the six houses of Hatch Bend, Iowa, and what happened to the courthouse clock.
 * A line of a scene is [who, text]: a person's id, 'you', 'doc' (a paper, read as it is), or '' (what happens).
 * Every sale: the room, who comes, the formats, your collection, the thing the story hangs on, and three scenes:
 * before, found (the goal reached) and missed. */
(function () {
  'use strict';

  // ---- the bidders and the others. look: see estatesale-art.js head()
  const PEOPLE = {
    tamblyn: { name: 'Royce Tamblyn', short: 'Tamblyn', role: 'Dealer, Cedar Rapids',
      look: { shape: 'long', skin: '#e2c2a4', hair: 'part', hc: '#8e8a84', glasses: 'half', collar: 'bow', tie: '#7a3a3a', coat: '#7a6248', nose: 'long', age: 2 },
      about: 'Antiques, appraisals, a shop with a bell on the door. Has never once looked pleased.',
      tell: 'Never looks at what he wants. When his eyes slide away from the plate, he is going to bid.',
      back: 'I’m returning this. It turned out to be exactly what it said it was, which in my line of work is a disappointment. Twelve dollars and we never speak of it.',
      lines: { hi: ['Tamblyn. Cedar Rapids. You’ll have seen my card.', 'Another house. Another lot of veneer.', 'I only came for the drive.'], bid: ['Mm.', 'If I must.', 'One more.', 'Fine.'], jump: ['Let’s not waste the afternoon.'], win: ['It’ll clean up.', 'For the shop. Probably.', 'Thank you, Duane.'], lose: ['Overpaid. You’ll see.', 'Keep it. It’s a reproduction.', 'Hm.'], pass: ['No.', 'Not at that price.', 'I have three of those.'], endW: ['A tolerable day.'], endL: ['The light in here is terrible. Nobody could see a thing.'] } },
    gosk: { name: 'Verna Gosk', short: 'Mrs. Gosk', role: 'Widow, Elm Street',
      look: { shape: 'round', skin: '#efcfb6', hair: 'curly', hc: '#d8d0e6', glasses: 'cat', glassc: '#7a3a5a', collar: 'pearls', coat: '#c98a9a', lip: '#b44a5a', age: 2, w: 1.06 },
      about: 'Goes to every sale in three counties. Buys almost nothing. Costs everybody else a fortune.',
      tell: 'Grins when she is only pushing the price. A real want makes her go quiet.',
      back: 'Yoo-hoo! I bought this to annoy you, dear, and it worked, and now it’s just sitting on my piano looking at me. Take it. No, I insist. Five dollars.',
      lines: { hi: ['Verna Gosk. I come for the people, dear.', 'Ooh, a full house. My favorite.', 'Harold left me a pension and a temper.'], bid: ['A little more, Duane!', 'Me, me.', 'Oh, why not.', 'Yoo-hoo!'], jump: ['Let’s make it interesting!'], win: ['Oh no. Now I have to dust it.', 'Mine! What is it?'], lose: ['Enjoy it, sweetheart. You paid for it.', 'Ha! You wanted it more.'], pass: ['Your turn to suffer, dear.', 'I’m out. Do carry on.'], push: ['Is it worth that much to you, dear?'], endW: ['Well! I never win. Write that down.'], endL: ['What a lovely afternoon of spending other people’s money.'] } },
    merle: { name: 'Merle Hasko', short: 'Merle', role: 'Retired, the older twin by four minutes',
      look: { shape: 'square', skin: '#e4b896', hair: 'bald', hc: '#7a6a5a', stache: 1, coat: '#a04a3a', collar: 'white', nose: 'round', age: 2 },
      about: 'Has not spoken a civil word to his brother Earl since their mother’s sideboard went to Earl in 1974.',
      tell: 'If Earl bids, Merle bids. Every time, almost whatever it costs.',
      back: 'Earl wanted this. So I bought it. Now Earl doesn’t want it, so I don’t want it. You have it. Don’t tell Earl.',
      lines: { hi: ['Merle Hasko. Don’t sit me near Earl.', 'If Earl bids, I bid. That’s just science.'], bid: ['Merle, more!', 'Higher.', 'Up.'], twin: ['Not to you, Earl.', 'Over my dead body, Earl.'], win: ['Ha. Earl.', 'Look at Earl’s face.'], lose: ['Earl’ll break it.', 'Let him have it. Let him.'], pass: ['Too much for anybody but a fool. Go on, Earl.'], endW: ['Tell Earl. Somebody tell Earl.'], endL: ['Rigged.'] } },
    earl: { name: 'Earl Hasko', short: 'Earl', role: 'Retired, the younger twin',
      look: { shape: 'square', skin: '#e4b896', hair: 'bald', hc: '#7a6a5a', glasses: 'square', hat: 'cap', hatc: '#4f7a4a', coat: '#5a7a5a', collar: 'white', nose: 'round', age: 2 },
      about: 'Got the sideboard. Says Ma wanted him to have it. Merle says Ma said no such thing.',
      tell: 'If Merle bids, Earl bids. The other half of the same mistake.',
      back: 'Merle bid on this, so I had to have it. Turns out Merle didn’t want it. Ma would say give it to the girl at the shop. So.',
      lines: { hi: ['Earl. The good-looking one.', 'Is Merle here? Course he is.'], bid: ['Earl!', 'Over him.', 'More.'], twin: ['Sit down, Merle.', 'Ma would want me to have it.'], win: ['Merle can look at it on Thanksgiving.', 'Ha!'], lose: ['Merle can have the junk.', 'Fine. Fine!'], pass: ['Not worth the argument. Mostly.'], endW: ['That’s one more for the good twin.'], endL: ['Merle cheated somehow.'] } },
    toby: { name: 'Toby Wendt', short: 'Toby', role: 'Eleven, paper route',
      look: { kid: 1, skin: '#f1d0b4', hair: 'kid', hc: '#b0642e', coat: '#5a7aa8', collar: 'white', blush: 1, ear: 1, eye: '#4a6a3a' },
      about: 'Forty dollars from the paper route. Looking for a present for his grandmother, who lost everything in the ’65 flood.',
      tell: 'His eyes go wide when he wants something. He cannot help it and does not try.',
      back: 'Grandma says this isn’t a present, it’s somebody’s whole life, and I have to bring it back. She says you’ll know what to do with it.',
      lines: { hi: ['I have forty dollars. Is that a lot here?', 'My grandma’s birthday is Sunday.', 'I rode my bike from Elm Street.'], bid: ['Um. Me!', 'I’ll go one more.', 'Can I do that? I’m doing it.'], win: ['I got it! Did I get it?', 'Grandma’s gonna flip.'], lose: ['That’s okay.', 'That’s okay. That’s okay.'], pass: ['That’s more than my bike.'], endW: ['I’m rich! Wait. No. I’m the opposite.'], endL: ['Next time I’m bringing my brother’s money too.'] } },
    agnes: { name: 'Sister Agnes Mrozek', short: 'Sister Agnes', role: 'St. Wenceslaus parish',
      look: { shape: 'round', skin: '#efd2bc', hair: 'coif', glasses: 'round', collar: 'habit', coat: '#2c2a2a', age: 2 },
      about: 'Buys for the October rummage sale, where everything in Hatch Bend ends up sooner or later.',
      tell: 'Never above ten or twelve dollars, until once a sale she shuts her eyes and goes big.',
      back: 'It came to the rummage sale in a box of doilies. I said to myself, the Dolan girl will want this. The Lord moves in odd boxes.',
      lines: { hi: ['God bless, Duane. Nothing over ten dollars today.', 'For the rummage sale. Everything ends up at the rummage sale.'], bid: ['Two dollars more, for the poor.', 'Bless you, and a dollar.', 'Sister bids.'], big: ['Forgive me. This one is for the Lord.'], win: ['Thanks be to God.', 'That’ll fetch twice as much in October.'], lose: ['Charity covers a multitude of sins.', 'Pride is expensive, young lady.'], pass: ['The Lord’s budget is ten dollars.'], endW: ['A blessed afternoon. Mostly for the parish.'], endL: ['I’ll pray for your wallets.'] } },
    ines: { name: 'Dr. Ines Albacete', short: 'Dr. Albacete', role: 'Retired dentist, Davenport',
      look: { shape: 'oval', skin: '#d9a982', hair: 'bob', hc: '#3a3634', glasses: 'square', earring: '#c99f4a', coat: '#3f7a78', collar: 'white', lip: '#9a4a4a' },
      about: 'Collects things with faces. Counts the teeth in portraits. Bids only in odd numbers.',
      tell: 'Goes still and looks up and away while she does the arithmetic. Then an odd number.',
      back: 'I returned it for a full refund from myself. It has no face. I was misinformed. Nine dollars, please. An odd number.',
      lines: { hi: ['Ines Albacete. I count the teeth in portraits. Professional habit.', 'Good afternoon. I bid in odd numbers. It is not personal.'], bid: ['Seventeen. Or whatever comes next that’s odd.', 'Odd numbers only.', 'A precise amount.'], win: ['Excellent occlusion.', 'Wrap it, please.'], lose: ['A poor bite, anyway.', 'Noted.'], pass: ['Overpriced, like a crown.'], endW: ['Satisfactory.'], endL: ['I will floss and forget it.'] } },
    clyde: { name: 'Clyde Fuhrman', short: 'Clyde', role: 'Junk hauler, has a truck',
      look: { shape: 'round', skin: '#e8a88a', hair: 'short', hc: '#6a4a30', beard: 1, bc: '#7a5232', hat: 'cap', hatc: '#c9a04b', collar: 'overalls', coat: '#8a5a3a', w: 1.1, nose: 'round', blush: 1 },
      about: 'Buys anything heavy. Jumps his bids to scare people. It works on people who scare.',
      tell: 'No tell at all. Clyde is the loudest man in the room and means every word.',
      back: 'Found this in the truck under a radiator! Don’t know how it got there! Yes I do. I bought it. Have it! Free! Truck’s too full!',
      lines: { hi: ['Clyde’s here! Truck’s outside, motor’s running.', 'Anything heavy, I want it. My back doesn’t.'], bid: ['TEN! Or whatever!', 'More! Clyde!', 'Clyde!'], jump: ['Jump it, Duane! JUMP IT!'], win: ['Into the truck!', 'Sold to the loud fella!'], lose: ['Eh. Scrap price anyway.'], pass: ['Too rich for the truck.'], endW: ['Truck’s full! Somebody help me lift.'], endL: ['Truck’s empty. Truck’s sad.'] } },
    penny: { name: 'Penny Strand', short: 'Penny', role: 'Strand’s Relics, across the street from you',
      look: { shape: 'oval', skin: '#f0cfb2', hair: 'long', hc: '#9a4a2a', coat: '#6a5a8a', collar: 'white', lip: '#b4504a', earring: '#d8d0c0' },
      about: 'Opened a shop across Main Street from yours the week you took over. Her window is better. You know it, she knows it.',
      tell: 'Smiles sideways when she is bluffing. When she really wants it she bids fast and doesn’t look at you.',
      back: 'Don’t make it weird. It didn’t sell in my window and it looks like it belongs in yours. Call it a professional courtesy. Ten dollars.',
      lines: { hi: ['Penny Strand. Strand’s Relics. Across the street from you, hi.', 'Saw your window. Cute. Very cute.'], bid: ['Mine.', 'Keep up.', 'One more, Duane.'], win: ['That’s going in my window.', 'Thanks for warming it up.'], lose: ['You’ll never sell that.', 'Ooh. Bold.'], pass: ['All yours, neighbor.', 'Not worth the shelf.'], push: ['Gosh, you really want this.'], endW: ['See you on Main Street.'], endL: ['Enjoy your Tuesday customers. Both of them.'] } },
    brisbois: { name: 'The Brisbois', short: 'The Brisbois', role: 'Hal and Marjorie, married 41 years',
      look: { shape: 'oval', skin: '#ecc9ae', hair: 'bun', hc: '#a8a098', glasses: 'round', coat: '#8a7a5a', collar: 'white', age: 3 },
      about: 'Bid as one. Decide as two. Marjorie decides. Hal raises the paddle when she pokes him.',
      tell: 'Slow to start: there is a conference first. When they whisper, they want it.',
      back: 'M: We have nowhere to put it. H: I found a place. M: The place was the bathtub. H: …We’d like you to have it.',
      lines: { hi: ['M: We’re just looking. H: She’s not just looking.', 'H: Married forty years. M: Forty-one.'], bid: ['M: Hal. H: What? M: Bid. H: Bidding.', 'H: Is this the one? M: This is the one.'], win: ['M: Where will we put it? H: I’ll find a place. M: You won’t.'], lose: ['H: You hesitated. M: You hesitated.'], pass: ['M: Hal, no. H: Hal, no.'], endW: ['M: We did well. H: She did well.'], endL: ['H: Next time. M: There’s always a next time with you.'] } },
    gus: { name: 'Gus Pappas', short: 'Gus', role: 'Olympia Diner',
      look: { shape: 'round', skin: '#d9a47c', hair: 'bald', hc: '#2c2420', stache: 1, bc: '#2c2420', collar: 'white', coat: '#f1ebe0', w: 1.08, nose: 'round' },
      about: 'Buys for the walls of the diner, which are already full. Happy one minute, heartbroken the next.',
      tell: 'Goes pink when he wants something. Gets loud when he is sulking.',
      back: 'It was over booth four for one week and three people cried into their pie. Bad for business. Take it, take it.',
      lines: { hi: ['Gus Pappas! Olympia Diner! Pie’s half price if you let me win!', 'I need things for my walls. My walls are hungry.'], bid: ['Gus says more!', 'For the diner!', 'Opa!'], win: ['That goes over booth four!', 'Free coffee for everybody! Not really.'], lose: ['No pie for you.', 'My walls weep.'], pass: ['I have a business to run.'], endW: ['Come by the diner! Look at my walls!'], endL: ['I am going to go eat my feelings. At cost.'] } },
    wanda: { name: 'Wanda Liebe', short: 'Miss Liebe', role: 'Hatch Bend Public Library',
      look: { shape: 'long', skin: '#f2dcc8', hair: 'bun', hc: '#8a7058', glasses: 'half', coat: '#6a8a5a', collar: 'white', w: 0.92 },
      about: 'The librarian. Wants anything with words on it. Has never in her life bid first.',
      tell: 'Never opens the bidding. Once someone else has, watch her.',
      back: '(quietly) I catalogued it. It isn’t a book. The board says the library can only keep books. I thought of you.',
      lines: { hi: ['(quietly) Hello.', '(quietly) Wanda Liebe. The library. Late fees are a nickel.'], bid: ['(a whisper) One more.', '(quietly) Yes.', '(raises one finger)'], win: ['(beams)', '(quietly) It has an inscription.'], lose: ['(sighs, writes something down)'], pass: ['(shakes her head)'], endW: ['(quietly) That was very exciting.'], endL: ['(quietly) Shh. It’s fine.'] } },
    bud: { name: 'Bud Hartsell', short: 'The Major', role: 'Self-promoted. A cook in Korea',
      look: { shape: 'square', skin: '#e6bc9c', hair: 'crew', hc: '#b0aaa2', stache: 1, bc: '#b0aaa2', coat: '#6a6a42', collar: 'tie', tie: '#4a4a2a', age: 2 },
      about: 'Brass, medals, anything that might have been to a war. Once he’s in, he does not retreat.',
      tell: 'His first bid is a promise. After it his limit only goes up.',
      back: 'Strategic redeployment. This item was not, upon inspection, brass. You may have it. Dismissed.',
      lines: { hi: ['Major Hartsell. Retired. Ish.', 'At ease, everybody. Not you, Duane.'], bid: ['Advance!', 'Hold the line.', 'Major bids.'], win: ['Mission accomplished.', 'Brass is brass.'], lose: ['A strategic withdrawal.', 'I’ll remember this terrain.'], pass: ['Retreat. Regroup.'], endW: ['Dismissed.'], endL: ['We’ll take the hill next time.'] } },
    lorraine: { name: 'Lorraine Fisk', short: 'Lorraine', role: 'Fisk Realty — “Fisk Sells Fast”',
      look: { shape: 'oval', skin: '#f2d2b8', hair: 'bob', hc: '#e2c27a', earring: '#c99f4a', coat: '#b44a3a', collar: 'white', lip: '#c4404a' },
      about: 'Listed every house on the tour. Staged them herself. Knows what is in the boxes before Duane does.',
      tell: 'Looks pleased with herself when a box is better than it looks. Believe her face.',
      back: 'I staged a ranch house with it and the buyers asked about it instead of the kitchen. Can’t have that. It’s yours.',
      lines: { hi: ['Lorraine Fisk. Fisk Sells Fast. I listed this house, so behave.', 'I know where everything in this house is. Everything.'], bid: ['Lorraine.', 'Mm-hm, more.', 'I’ll take that.'], win: ['Staging piece.', 'I knew it was in there.'], lose: ['I know what’s in the next box, though.'], pass: ['Sold. To you. Congratulations.'], endW: ['Closing costs are on me. Kidding.'], endL: ['I’ve got a split-level to show. Bye now.'] } },
    kenji: { name: 'Kenji Oda', short: 'Mr. Oda', role: 'Piano tuner, Waterloo',
      look: { shape: 'oval', skin: '#e4c09c', hair: 'part', hc: '#3a3a3a', glasses: 'round', coat: '#3a4a6a', collar: 'tie', tie: '#8a6a3a' },
      about: 'Tunes pianos all over the county and listens to every clock in every house he enters.',
      tell: 'Winds his watch while he thinks. Then bids gently, and keeps going.',
      back: 'I kept it a while, and listened to it, and I think it belongs with the other pieces. You are collecting them, I think.',
      lines: { hi: ['Kenji Oda. I tune pianos. And I listen to clocks, when nobody minds.', 'Good afternoon. Is there a regulator in this house?'], bid: ['Please.', 'If I may.', 'A little more.'], win: ['It will run again.', 'Thank you. Truly.'], lose: ['Take good care of it.', 'It runs fast. Wind it on Sundays.'], pass: ['Not this one.'], endW: ['A good day for clocks.'], endL: ['Another time.'] } },
    arvid: { name: 'Arvid Lindqvist', short: 'Arvid', role: 'Courthouse janitor, retired 1971',
      look: { shape: 'long', skin: '#ecccb2', hair: 'bald', hc: '#e8e2d6', hat: 'beret', hatc: '#4a4a52', coat: '#7a6a5a', collar: 'white', age: 3, nose: 'long', ear: 1 },
      about: 'Eighty-four. Kept the courthouse for forty-one years. Comes to every one of these sales and almost never bids.',
      tell: 'Watches the window, not the lots. When his friends’ things come up, he looks down.',
      back: 'Ja. I bought it back. Then I thought, I’m eighty-four, what do I want it for. You keep it.',
      lines: { hi: ['(nods) Arvid.', 'I knew him. I knew all of them.'], bid: ['Ja.', 'One more, Duane.', 'For old times.'], win: ['Tack. Thank you.', 'He’d want it to go somewhere.'], lose: ['Good. A young person.', 'Ja, ja.'], pass: ['No, no.'], endW: ['(nods)'], endL: ['(nods)'] } },
    // not bidders
    duane: { name: 'Col. Duane Pickett', short: 'Duane', role: 'Auctioneer', look: { shape: 'square', skin: '#e8b89a', hair: 'pomp', hc: '#c9c2b4', hat: 'fedora', hatc: '#e8dcc0', coat: '#c9b48a', collar: 'bow', tie: '#3a5a8a', age: 2, nose: 'round' } },
    fran: { name: 'Aunt Fran', short: 'Fran', role: 'Retired to Tucson', look: { shape: 'oval', skin: '#e2b08c', hair: 'curly', hc: '#d0cac4', glasses: 'cat', glassc: '#2a2a2a', coat: '#d8874a', collar: 'white', lip: '#c4504a', age: 2, earring: '#4a9a8a' } },
    dennis: { name: 'Dennis Ostrander', short: 'Dennis', role: 'Nephew, from Omaha', look: { shape: 'oval', skin: '#ecc8aa', hair: 'pomp', hc: '#6a4a2a', coat: '#3a4a5a', collar: 'tie', tie: '#9a8a3a', glasses: 'square' } },
    ruth: { name: 'Ruth Pruitt Meyer', short: 'Ruth', role: 'The Pruitts’ daughter', look: { shape: 'oval', skin: '#ecc8aa', hair: 'bob', hc: '#7a5a40', coat: '#7a8a9a', collar: 'white', age: 1 } },
    kevin: { name: 'Kevin Vance', short: 'Kevin', role: 'The Vances’ grandson', look: { shape: 'square', skin: '#e8b898', hair: 'short', hc: '#c9a060', hat: 'cap', hatc: '#3a6a9a', coat: '#7a4a3a', collar: 'overalls' } },
    pfaff: { name: 'Mr. Pfaff', short: 'Mr. Pfaff', role: 'Attorney for the Hume estate', look: { shape: 'long', skin: '#ecd0b8', hair: 'bald', hc: '#9a9088', glasses: 'round', coat: '#2c2c34', collar: 'tie', tie: '#2c2c34', age: 2 } },
    bev: { name: 'Bev Kruse', short: 'Bev', role: 'Editor, the Hatch Bend Herald', look: { shape: 'oval', skin: '#e6c0a0', hair: 'short', hc: '#4a4a4a', glasses: 'square', coat: '#6a5a4a', collar: 'white', age: 1 } },
    dot: { name: 'Dorothy Vance', short: 'Dorothy', role: 'Ninety, at Sunset Manor', look: { shape: 'round', skin: '#f0d6c2', hair: 'curly', hc: '#f1ebe0', glasses: 'round', coat: '#9ab0c8', collar: 'white', age: 3 } },
    you: { name: 'You', short: 'You', role: 'Dolan’s Used & Found' }
  };
  const BIDDERS = ['tamblyn', 'gosk', 'merle', 'earl', 'toby', 'agnes', 'ines', 'clyde', 'penny', 'brisbois', 'gus', 'wanda', 'bud', 'lorraine', 'kenji', 'arvid'];

  // ---- a sale: S(id, room, set piece, rivals, formats, kinds, your collection, story thing, goal, lots, before, found, missed)
  const S = (id, room, set, rivals, formats, kinds, you, item, goal, lots, pre, got, miss, more) => Object.assign({ id, room, set, rivals, formats, kinds, you, item, goal, lots, pre, got, miss }, more || {});

  const HOUSES = [
    { n: 1, name: 'The Ostrander House', owner: 'Hollis Ostrander', life: 'Druggist, 1893–1981', where: '412 Cherry Street', when: 'April 1981',
      intro: [
        ['', 'Hatch Bend, Iowa. Population 3,140, says the sign, which hasn’t been right since the button factory closed.'],
        ['', 'You run Dolan’s Used & Found on Main Street. Aunt Fran ran it for forty years and then went to Tucson, where she says the air is free.'],
        ['fran', 'The shop is yours, kid. Buy low. Never buy Hummels. And go to the Ostrander sale on Saturday.'],
        ['', 'Over Main Street, the courthouse clock says ten past four. It has said ten past four since 1952.'],
        ['duane', 'Duane Pickett, auctioneer. You’re Fran’s niece. Paddle number seven. Here’s how it works in Hatch Bend.'],
        ['duane', 'Every dollar the winner pays gets split among everybody who didn’t win. So push a fella up and you get paid for it. Push too far and you own a lamp.'],
        ['duane', 'Everybody’s collecting something. Nobody says what. You’ll figure out what they want by what they bid on. They’ll figure out you.'],
        ['dennis', 'Dennis Ostrander. The nephew. From Omaha. Could we move this along? I have a four o’clock.'],
        ['duane', 'Everybody in this town has a four o’clock, son.']
      ],
      outro: [
        ['', 'The Ostrander house is empty by six. Dennis drives back to Omaha with a check and a barometer he forgot he’d sold.'],
        ['arvid', 'He didn’t take it. The money. Everybody in this town thinks he did, for twenty-nine years. He let them.'],
        ['you', 'You knew him?'],
        ['arvid', 'Checkers. Thursdays. Until March 1952. Then he stopped coming.'],
        ['', 'Arvid Lindqvist puts on his cap and walks home, past the courthouse, without looking up at the clock.']
      ],
      sales: [
        S('1-1', 'The Front Porch', 'Doors open at nine. Coffee is a quarter.', ['gosk', 'toby'], ['open'], ['single'], 'soft', 's1f', { own: 1 }, 6,
          [['duane', 'First sale for paddle seven! Folks, be gentle. Mrs. Gosk, I’m looking at you.'], ['gosk', 'I am always gentle, Duane. Ask Harold. Oh, you can’t.'], ['you', 'Your notebook says paper and cloth. Somewhere on this porch is Hollis Ostrander’s good coat.']],
          { title: 'In the lining of the coat', text: 'Folded small, in a careful druggist’s hand: “Thurs.: A.L., checkers, 7 p.m. Ask L.P. about the parts. Do NOT tell C.H. Burn this.” He didn’t.', who: 'doc' },
          [['', 'Mrs. Gosk carries the coat to her Buick and drapes it over the seat like a guest.']]),
        S('1-2', 'The Parlor', 'A man from Cedar Rapids has parked his station wagon on the lawn.', ['gosk', 'toby', 'tamblyn'], ['open'], ['single'], 'words', 's1d', { own: 1 }, 7,
          [['tamblyn', 'Tamblyn. Antiques. You must be the girl from the junk shop.'], ['you', 'Used and Found.'], ['tamblyn', 'Mm.'], ['you', 'Watch where he doesn’t look. Your collection: things with words on them. There’s a checkerboard with writing on the back.']],
          { title: 'The checkerboard', text: 'Hundreds of games, H.O. against A.L., in tally marks down the side. The last row: March 13, 1952. On the back, in pencil: “A.L. — you were right. I can’t say why. Don’t ask me Thursday. —H.”', who: 'doc' },
          [['', 'The checkerboard goes home under somebody else’s arm. The tally marks go with it.']]),
        S('1-3', 'The Back Room', 'Hollis kept the drugstore’s fittings back here when he closed it in 1953.', ['tamblyn', 'agnes', 'toby'], ['open', 'sealed'], ['single'], 'wood', 's1e', { own: 1 }, 7,
          [['duane', 'Something new for paddle seven. A few of these lots go by sealed bid. Write your number, fold it, hand it in. Highest pays what he wrote.'], ['agnes', 'Sealed bids. Like confession, with prices.'], ['you', 'Your collection is wood. The prescription file is oak, with a drawer for every letter.']],
          { title: 'Under K', text: 'Every prescription Hollis filled, alphabetical, forty years. Under K: “B. Kowalczyk. Sleeping powder. Refill as needed.” Paper-clipped to it, in his hand: “Since L. Poor woman. No charge.”', who: 'doc' },
          [['', 'Sister Agnes has the file cabinet carried to the station wagon of the parish. The letters go to the rummage sale, A to Z.']]),
        S('1-4', 'The Kitchen', 'A mystery box: Duane won’t say what’s in it, only one thing about it.', ['gosk', 'agnes', 'tamblyn'], ['open'], ['single', 'mystery'], 'handle', 's1c', { own: 1 }, 7,
          [['duane', 'Mystery box, folks! I’ll tell you one thing about what’s inside and not a word more.'], ['gosk', 'Duane, you old flirt.'], ['you', 'Handles, this time. The druggist’s cash box has a handle. The town says it’s where the Clock Fund was kept.']],
          { title: 'The cash box', text: 'Empty, they said. It rattles. Inside: one brass button, and a raffle ticket, No. 1, “CLOCK FUND QUILT RAFFLE, 1951.” On the stub, in round young letters: “Sold by F. Dolan.”', who: 'doc', after: [['you', 'Fran. Aunt Fran was selling tickets for the clock.']] },
          [['', 'The cash box goes to somebody who likes boxes. It rattles all the way down the porch steps.']]),
        S('1-5', 'The Study', 'Some lots have a reserve now: a secret lowest price. Bid under it and nothing is sold.', ['tamblyn', 'gosk', 'toby'], ['open', 'sealed'], ['single', 'reserve'], 'pocket', 's1b', { own: 1 }, 8,
          [['dennis', 'I put reserves on the good ones. Uncle Hollis had taste. Some.'], ['duane', 'If the bidding doesn’t make the reserve, the lot goes back in the house. Nobody pays, nobody gets paid.'], ['you', 'Your notebook: things that fit in a pocket. Forty years of receipts, rubber-banded.']],
          { title: 'A receipt among receipts', text: 'Gas bills, a hearing aid, a subscription to Popular Mechanics. And one on committee paper: “Received from H. Ostrander, treasurer, the sum of $3,140.00, the whole of the Clock Fund, for the purchase of parts. —L. Pruitt, Apr. 1, 1952.”', who: 'doc', after: [['you', 'He didn’t steal it. He gave it to Lyle Pruitt. The clock man.']] },
          [['', 'The receipts go to somebody who wanted the rubber bands.']]),
        S('1-6', 'The Attic', 'The last sale at Cherry Street. Everything left. Everybody’s here.', ['tamblyn', 'gosk', 'agnes', 'toby'], ['open', 'sealed'], ['single', 'mystery', 'reserve'], 'green', 's1a', { own: 1, set: 3 }, 9,
          [['dennis', 'Last day. Sell all of it. Sell the dust.'], ['tamblyn', 'The ledger is mine. I collect account books.'], ['you', 'Win the green ledger, and three of your green-and-yellow things besides. Tamblyn says he wants the ledger. He was looking at it when he said it.']],
          { title: 'The druggist’s ledger', text: 'Account book, 1950 to 1953. Four pages cut out with a razor, close to the spine. On the stubs, fragments: “…ffmeyer…”, “…Phila…”, “…$3,1…”. And on the last page, alone: “Let them think it. Better me. —H.O., Aug. 1952.”', who: 'doc' },
          [['', 'The ledger leaves in a station wagon for Cedar Rapids, wrapped in a newspaper from 1981, which is already old.']])
      ] },
    { n: 2, name: 'The Kowalczyk House', owner: 'Bernadette “Bunny” Kowalczyk', life: 'Piano teacher, 1910–1980', where: '7 Lilac Lane', when: 'June 1981',
      intro: [
        ['fran', 'Postcard. A cactus wearing a sombrero. “Bunny Kowalczyk taught half this town to play ‘To a Wild Rose’ badly. Go to her sale. Buy the lilacs. —F.”'],
        ['', 'Lilac Lane is three houses long. Bunny’s has a piano in the window that Lorraine Fisk has priced as “negotiable.”'],
        ['lorraine', 'Lorraine Fisk, Fisk Sells Fast. No family, so the estate’s mine to sell. She left everything to the library and the library wants the money.'],
        ['wanda', '(quietly) The library would very much like the money.'],
        ['duane', 'New wrinkle today, paddle seven. The Dutch clock. Price starts high and falls. First one to holler stop buys it. Holler too soon, you overpay. Too late, you watch.'],
        ['you', 'Over the street the courthouse clock says ten past four, as if it were waiting for someone who said they would come.']
      ],
      outro: [
        ['', 'At dusk Lilac Lane smells of lilacs, though it’s June and they’re long gone. It must be the house.'],
        ['wanda', '(quietly) She played the organ at St. Wenceslaus. Every Thursday afternoon she practiced. She stopped in 1952.'],
        ['wanda', '(quietly) People said it was her nerves.'],
        ['', 'In the window, the piano, sold, waits to be carried out. Somebody has left the lid open at a waltz in F.']
      ],
      sales: [
        S('2-1', 'The Music Room', 'The Dutch clock comes out. Its hand falls a dollar at a time.', ['wanda', 'gosk', 'toby'], ['open', 'dutch'], ['single'], 'blue', 's2d', { own: 1 }, 7,
          [['gosk', 'I took lessons from her in 1938. She said I had the hands of a bricklayer. I adored her.'], ['you', 'Your collection: anything blue. A blue recital program from 1952, with a name crossed out.']],
          { title: 'Recital program, June 1952', text: 'Twenty-two students, in order of height. At the end, a duet: “Mrs. B. Kowalczyk, piano, and Mr. L. Pruitt, cornet: ‘Ten Past Four,’ a waltz (first performance).” The duet is crossed out in ink, so hard the pen went through.', who: 'doc' },
          [['', 'The program goes to a frame on somebody’s wall, crossed-out name and all.']]),
        S('2-2', 'The Garden Porch', 'Bunny’s porch, half lilac, half dead geraniums.', ['wanda', 'ines', 'gosk'], ['open', 'dutch'], ['single', 'mystery'], 'green', 's2e', { own: 1 }, 7,
          [['ines', 'Ines Albacete. I collect faces. She had a face like a clock. Kind, and always slightly late.'], ['you', 'Green and yellow this time. A book of pressed flowers.']],
          { title: 'Pressed lilacs', text: 'One sprig a year, 1951 to 1980, each pressed flat with a date. Every date is a Thursday. Under 1952 she wrote nothing. Under 1953: “Still.” Under 1980, the last: “Still.”', who: 'doc' },
          [['', 'The pressed lilacs go to a stranger who will never know what “Still” means.']]),
        S('2-3', 'The Bedroom', 'Lots you can’t touch: a look into a rival’s notebook goes up for sale.', ['ines', 'lorraine', 'wanda'], ['open', 'sealed'], ['single', 'notebook'], 'pocket', 's2f', { own: 1 }, 7,
          [['duane', 'Special lot! The winner gets to look in one rival’s notebook. Just one. Choose well.'], ['lorraine', 'I know what’s in every drawer in this room. That’s not a boast. It’s a job.'], ['you', 'Your notebook: things for a pocket. A man’s handkerchief, ironed, in the top drawer.']],
          { title: 'A man’s handkerchief', text: 'White linen, monogram L.P. Ironed and folded into a square, the way you fold something you mean to give back. Pinned to it: “I can’t. You know I can’t. Not while she —” The rest is cut off by the pin.', who: 'doc' },
          [['', 'Lorraine tucks the handkerchief into her purse. “Staging,” she says, to nobody.']]),
        S('2-4', 'The Front Parlor', 'The piano is too heavy to auction. Everything on top of it is not.', ['kenji', 'wanda', 'gosk', 'toby'], ['open', 'dutch'], ['single'], 'music', 's2c', { own: 1 }, 8,
          [['kenji', 'Kenji Oda. I tuned this piano for twenty years. She always had me come on a Thursday, and always asked what time it was.'], ['you', 'Music in it somewhere: your collection. A song in pencil, “Ten Past Four.”']],
          { title: '“Ten Past Four,” a waltz in F', text: '“When the clock in the square says ten past four / I’ll come down the stairs, and I won’t come back anymore. / We’ll catch the five-oh-two, love, and never turn around — / when the clock in the square makes a sound.”', who: 'doc', after: [['you', 'The clock was broken when she wrote this. She was waiting for it to be fixed.']] },
          [['', 'Somebody buys the song for the paper. On the way out they hum it, wrong.']]),
        S('2-5', 'The Sewing Room', 'Lorraine has put reserves on everything “of quality.”', ['lorraine', 'ines', 'wanda'], ['open', 'sealed'], ['single', 'reserve', 'notebook'], 'red', 's2b', { own: 1 }, 8,
          [['lorraine', 'Reserves on the good pieces. The library thanks you for your patience.'], ['you', 'Red, your notebook says. The minutes of the Clock Committee are bound in red.']],
          { title: 'Minutes of the Clock Committee', text: '“April 3, 1952. Present: all six. Mr. Pruitt reports the parts are ordered and paid. Mrs. Hume moves that the matter of the funds be kept within the committee. Mr. Ostrander says nothing. Adjourned 4:10.” The next page: “No further meetings.”', who: 'doc' },
          [['', 'The red book goes into a box of cookbooks and is gone.']]),
        S('2-6', 'The Front Hall', 'The last of Lilac Lane. The photograph is on the wall where it hung for twenty-nine years.', ['gosk', 'tamblyn', 'wanda', 'kenji'], ['open', 'dutch', 'sealed'], ['single', 'notebook'], 'face', 's2a', { own: 1, set: 3 }, 9,
          [['tamblyn', 'Photographs are worthless. Unless someone wants one.'], ['you', 'Faces this time: get the photograph, and three faces besides. Tamblyn wants the photograph. You can tell. He hasn’t looked at it once.']],
          { title: 'Photograph of six, 1951', text: 'Six people in front of the courthouse. On the back: “The Clock Committee. Hollis, me, Lyle, Ray, Cordelia, Arvid. Taken by little Fran Dolan, who bossed us. The clock already said 4:10. We were going to fix it by the Fourth.”', who: 'doc', after: [['you', 'In the picture, Lyle Pruitt is laughing and looking at Bunny, not the camera. Everybody else is looking at the camera.']] },
          [['', 'The photograph comes off the wall. On the wallpaper, a lighter square where it was.']])
      ] },
    { n: 3, name: 'The Pruitt House', owner: 'Lyle and Opal Pruitt', life: 'Clocks and curtains, 1905–1974 and 1907–1981', where: '19 Water Street', when: 'September 1981',
      intro: [
        ['fran', 'Postcard. The Grand Canyon, a little smaller than advertised. “Lyle Pruitt could fix anything with a spring in it. Opal could hem anything that moved. Be kind at their sale. —F.”'],
        ['ruth', 'Ruth Pruitt Meyer. Their daughter. Mom passed in July. Dad in ’74. I live in Minneapolis now and I can’t look at the clocks.'],
        ['ruth', 'Every clock in this house is stopped. He used to keep them all running. After the summer of ’52, he let them all run down, one at a time.'],
        ['duane', 'More new business, paddle seven. Once around: everybody gets one chance to bid, in turn, no take-backs. And lots of three, with one under a cloth.'],
        ['clyde', 'CLYDE’S HERE. Is there a cellar? Clocks are heavy. I love a cellar.']
      ],
      outro: [
        ['', 'Water Street floods every spring. This fall it’s dry, and the Pruitt house stands with its windows open, every clock gone.'],
        ['ruth', 'Dad sat in the cellar on Sundays with a wooden crate. Oiled what was in it. Never ran it.'],
        ['ruth', 'Mom knew why. She never said. She’d just go upstairs and sew. You could hear the treadle all over the house.'],
        ['you', 'He had the parts. All along. The money bought them, and they were right here.'],
        ['ruth', 'If you find out why he didn’t fix it, don’t tell me. I mean it. Or do. Not yet.']
      ],
      sales: [
        S('3-1', 'The Workshop', 'Once around: one bid each, in turn, and then the hammer.', ['kenji', 'clyde', 'tamblyn'], ['open', 'once'], ['single'], 'words', 's3d', { own: 1 }, 7,
          [['kenji', 'I learned on his bench. He let me take apart a cuckoo when I was nineteen. I am still sorry about the cuckoo.'], ['you', 'Your collection: words. The repair tags on a nail by the bench.']],
          { title: 'Repair tags on a nail', text: 'A tag for every clock he fixed, thirty years of them. One tag, older, never torn off: “COURTHOUSE. Tower movement. New escapement rec’d June ’52. ON HOLD. —L.P.” Under it, in different pencil: “Hold. Hold. Hold.”', who: 'doc' },
          [['', 'Clyde takes the nail, the tags, and part of the wall.']]),
        S('3-2', 'The Cellar', 'Lots of three: two you can see, one under a cloth.', ['clyde', 'kenji', 'lorraine'], ['open', 'once'], ['single', 'three'], 'pocket', 's3a', { own: 1 }, 7,
          [['lorraine', 'I staged a cellar. Do you know how hard it is to stage a cellar?'], ['you', 'Pocket things. The shipping label off a crate is small enough. Somebody kept it.']],
          { title: 'Shipping crate label', text: '“HOFFMEYER & SONS, PHILADELPHIA. Tower Clockworks. One escapement, complete. Fragile. Keep dry. To: L. Pruitt, 19 Water St., Hatch Bend, Iowa.” Stamped “RECEIVED JUN 30 1952.” The money bought the parts. The parts came.', who: 'doc' },
          [['', 'The label goes with a crate of mason jars, stuck to the wrong side.']]),
        S('3-3', 'Opal’s Sewing Room', 'A storm takes the power out. Duane lights a candle: bidding ends when it gutters.', ['agnes', 'gosk', 'ines'], ['open', 'candle'], ['single'], 'blue', 's3c', { own: 1 }, 7,
          [['duane', 'Power’s out, folks. Candle auction, like my granddad did. Bid all you like. When the flame goes out, the last bid stands.'], ['gosk', 'How romantic. I’ll bid in the dark.'], ['you', 'Blue things. Opal’s five-year diary has a blue cover.']],
          { title: 'Opal’s diary', text: '“May 9, 1952. L. home late. He says the tower. I know who is in the tower on Thursdays.” “June 30. The crate came. He took it to the cellar and sat with it.” “July 3. He didn’t go. He’s here. I said nothing. I hemmed the Hasko curtains.”', who: 'doc' },
          [['', 'The diary goes to a reader who skips to the weather.']]),
        S('3-4', 'The Back Bedroom', 'Penny Strand from across the street has come to spoil your day.', ['kenji', 'lorraine', 'tamblyn', 'penny'], ['open', 'sealed', 'once'], ['single', 'three'], 'soft', 's3e', { own: 1 }, 8,
          [['penny', 'Penny Strand. Strand’s Relics. Across the street from you, hi. Your window’s cute.'], ['you', 'Paper and cloth: the drawings of the tower clock, rolled in a tube under the bed.']],
          { title: 'Tower clock drawings', text: 'The courthouse movement, drawn by Lyle in 1951 with every tooth. Notes in the margin, 1952: “New escapement fits.” “Bob → A.L., to keep.” “Key → R.V. Don’t give it back to me. Not even if I ask.”', who: 'doc', after: [['you', 'Arvid has the pendulum bob. Ray Vance had the key. Lyle gave the clock away in pieces so he couldn’t finish it.']] },
          [['', 'Penny takes the drawings for her window. They’ll look wonderful there, which is the worst part.']]),
        S('3-5', 'The Hall Closet', 'The power is out again. Candles, and mystery boxes.', ['penny', 'toby', 'clyde'], ['open', 'candle'], ['single', 'mystery'], 'handle', 's3f', { own: 1 }, 7,
          [['toby', 'I got a raise on the paper route. I have forty-two dollars.'], ['you', 'Handles. A cornet case at the back of the closet, heavy for an empty one.']],
          { title: 'A cornet case, no cornet', text: 'Packed with a man’s shirts, folded the way a wife folds them, and one tie. Tucked in the lid: a Rock Island timetable. “Cedar Rapids to Chicago, departs 5:02 p.m.” The date circled is July 3, 1952.', who: 'doc', after: [['you', 'The five-oh-two. The song. He packed. He didn’t go.']] },
          [['', 'The cornet case goes to a boy who wants to learn the cornet. The shirts go to the rummage sale.']]),
        S('3-6', 'The Clock Room', 'The last sale on Water Street. Every format. The escapement is here, in its oilcloth.', ['tamblyn', 'kenji', 'penny', 'clyde'], ['open', 'once', 'candle', 'sealed'], ['single', 'three'], 'brass', 's3b', { own: 1, place: 1 }, 9,
          [['tamblyn', 'Hoffmeyer brass. There are museums that would want that.'], ['kenji', 'There is a clock that would want it more.'], ['you', 'Brass and gold. Win the escapement, and win the sale. Tamblyn has his eye on it. No, he doesn’t. That’s the trouble.']],
          { title: 'The new escapement', text: 'Bright brass, never run, wrapped in oilcloth for twenty-nine years and oiled every Sunday. The heart of a tower clock. Ruth watches you lift it. “Take it,” she says. “Dad would have liked a Dolan to have it. Fran sold the tickets.”', who: 'doc' },
          [['', 'The escapement goes out the door in someone else’s arms. Kenji Oda watches it go and winds his watch, slowly, all the way.']])
      ] },
    { n: 4, name: 'The Vance Farm', owner: 'Ray and Dorothy Vance', life: 'Corn, hogs, eggs, 1902–1979 and 1891–', where: 'County Road B, three miles out', when: 'November 1981',
      intro: [
        ['fran', 'Postcard. A jackrabbit with antlers. “Ray Vance hauled half this town out of the ’65 flood in his truck. Dorothy kept the books and the eggs. She’s at Sunset Manor now. Visit her. —F.”'],
        ['kevin', 'Kevin Vance. Grandson. Grandpa passed two years back. Grandma can’t live out here alone. Nobody can. It’s a farm.'],
        ['', 'A farm auction is outdoors and fast. Hay wagons of lots, men in feed caps, the wind going right through your coat.'],
        ['earl', 'Earl Hasko. The good-looking one.'],
        ['merle', 'Merle Hasko. Don’t sit me near Earl.'],
        ['duane', 'Twins, folks! If one bids, the other bids. Use it.']
      ],
      outro: [
        ['', 'Sunset Manor smells of floor wax and creamed corn. Dorothy Vance is ninety and sits by the window in a cardigan buttoned wrong.'],
        ['dot', 'You’re the Dolan girl. No. You’re the next one.'],
        ['dot', 'Ray kept that key twenty-seven years. In a coffee can. Then in the quilt. Then in his pocket. He said, if Lyle asks, I won’t. Lyle never asked.'],
        ['dot', 'My sister knew. Cora. She married the mayor and called herself Cordelia. She knew everything. She never came to see me.'],
        ['you', 'Cordelia Hume was your sister?'],
        ['dot', 'Was. Is. She’s dead now too, I hear. They tell me things late, here.']
      ],
      sales: [
        S('4-1', 'The Farmyard', 'A hay wagon of lots of three. The wind takes the chant away.', ['clyde', 'merle', 'earl'], ['open', 'once'], ['single', 'three'], 'green', 's4d', { own: 1 }, 7,
          [['clyde', 'A FARM SALE. I love a farm sale. Everything’s heavy.'], ['you', 'Green and yellow: Dorothy’s egg money book has a yellow cover.']],
          { title: 'Dorothy’s egg money book', text: 'Every egg sold since 1931, to the penny. Once a year: “$20 to C., her birthday. Not returned.” And one line, August 1952, in a hand pressed hard: “Ray says L. gave him the key. Lord help us all.”', who: 'doc' },
          [['', 'The egg book goes in a box marked MISC. Most of life does.']]),
        S('4-2', 'The Machine Shed', 'The Major has come. He does not retreat.', ['clyde', 'merle', 'earl', 'bud'], ['open', 'once'], ['single', 'three'], 'red', 's4a', { own: 1 }, 8,
          [['bud', 'Major Hartsell. Retired. Ish. At ease, everybody.'], ['you', 'Red: a Folgers can on the workbench, full of nails and something heavier.']],
          { title: 'A coffee can of nails', text: 'Nails, screws, a tobacco tin. In the tin, a note in Ray’s square capitals: “IF ANYBODY FINDS THIS — THE KEY IS NOT IN HERE. I MOVED IT. DOT KNOWS. LYLE DON’T.”', who: 'doc' },
          [['', 'Clyde carries the coffee can away, rattling it like a maraca.']]),
        S('4-3', 'The Farm Kitchen', 'Sealed bids at the kitchen table, then the clock.', ['agnes', 'brisbois', 'gus'], ['open', 'sealed', 'dutch'], ['single'], 'words', 's4c', { own: 1 }, 8,
          [['gus', 'Gus Pappas, Olympia Diner! Ray ate breakfast at my counter every Tuesday for thirty years. Two eggs, dry toast, no talking.'], ['brisbois', 'M: We’re just looking. H: She’s not just looking.'], ['you', 'Things with words on them: a stack of letters on lined tablet paper, in the bread box.']],
          { title: 'Ray’s letters to Lyle', text: '“Lyle. It’s been five years. I still got it. Say the word.” “Lyle. Ten years. Bunny looks fine. You look terrible. Say the word.” And the last, 1974: “Lyle. They buried you today. I still got it. I don’t know who to give it to now.”', who: 'doc' },
          [['', 'The letters go to the bottom of somebody’s box, under the pie tins.']]),
        S('4-4', 'The Front Room', 'Candlelight again: the wind took the power line down.', ['brisbois', 'gus', 'lorraine', 'penny'], ['open', 'candle'], ['single', 'notebook'], 'face', 's4e', { own: 1 }, 8,
          [['penny', 'A farm. You came all the way out to a farm. Me too. Isn’t that funny.'], ['you', 'Faces: a photograph of two girls on a fence.']],
          { title: 'Two sisters, a photograph', text: 'Two girls on a rail fence, 1928, squinting. On the back: “Dot and Cora Ploog, Bremer County.” The younger one has her chin up exactly the way Cordelia Hume did in the Committee photograph.', who: 'doc', after: [['you', 'Cordelia Hume, the mayor’s wife, the Boston lady. Born on a farm. Dorothy Vance’s sister.']] },
          [['', 'The photograph goes in Lorraine’s folder of “period pieces.”']]),
        S('4-5', 'Upstairs', 'Reserves and mystery boxes in the bedrooms.', ['agnes', 'gosk', 'brisbois'], ['open', 'sealed'], ['single', 'mystery', 'reserve'], 'blue', 's4f', { own: 1 }, 8,
          [['agnes', 'Dorothy taught Sunday school for forty years. She taught me. I was a terror.'], ['you', 'Blue: a quilt top, never finished, folded on the bed.']],
          { title: 'Quilt top, unfinished', text: 'A clock face pieced in blue and white, every stitch tiny. The hands were never sewn on. Pinned to the middle: “For when the clock runs. —D.” Under the pin, sewn into a pocket of the batting: a shape, long and iron, that isn’t there anymore.', who: 'doc' },
          [['', 'The quilt top goes to someone who will finish it, with the hands at noon.']]),
        S('4-6', 'The Barn', 'The last sale at the Vance farm. Every format, in the cold.', ['tamblyn', 'bud', 'merle', 'earl'], ['open', 'dutch', 'once', 'candle'], ['single', 'three'], 'time', 's4b', { own: 1, guess: 2 }, 9,
          [['kevin', 'Found this hanging behind the DeKalb sign in the hayloft. Grandpa must have put it there. Don’t know what it opens.'], ['tamblyn', 'A tower clock crank. Eighteen-nineties. I know exactly what it opens.'], ['you', 'Things that keep time. Win the key, and guess two rivals’ collections right.']],
          { title: 'The winding key', text: 'As long as your forearm, iron, a wooden handle worn smooth by a janitor’s hands and then a farmer’s. A crank for something very large. Kevin shrugs. “Grandpa said once, the clock man would come for it. Nobody ever came.”', who: 'doc' },
          [['', 'The key goes in Tamblyn’s station wagon, under a blanket, like something he’s ashamed of.']])
      ] },
    { n: 5, name: 'The Hume House', owner: 'Cordelia Hume', life: 'The mayor’s wife, 1904–1981', where: '1 Courthouse Square', when: 'February 1982',
      intro: [
        ['fran', 'Postcard. A saguaro in a Christmas hat. “Cordelia Hume could walk into a room and make the furniture feel cheap. Watch out for her silver. Half of it isn’t. —F.”'],
        ['pfaff', 'Pfaff. Attorney for the estate. Mrs. Hume left instructions that her house be sold “entire, quickly, and without remark.” I intend to honor the first two.'],
        ['', 'The Hume house faces the courthouse across the square. From the front steps you can read the clock: ten past four.'],
        ['tamblyn', 'Careful in here. Half of these things are lying about their age.'],
        ['you', 'So was she.']
      ],
      outro: [
        ['', 'The Hume house echoes when it’s empty. Pfaff locks the door and gives the key to Lorraine, who gives it a little kiss for luck.'],
        ['pfaff', 'She wrote to the paper once, you know. Six pages. Her husband found it on the hall table and put it in his desk.'],
        ['pfaff', 'I was his lawyer then. He asked me if a wife could be made to keep quiet. I said, only by herself.'],
        ['pfaff', 'She kept quiet for twenty-nine years. I suppose that answered him.']
      ],
      sales: [
        S('5-1', 'The Dining Room', 'Crystal, silver, and reserves on all of it.', ['tamblyn', 'ines', 'lorraine'], ['open', 'sealed'], ['single', 'reserve'], 'words', 's5f', { own: 1 }, 8,
          [['ines', 'Her portraits have the wrong teeth. Nobody in 1840 had teeth like that.'], ['you', 'Words: an old Herald, folded in the sideboard drawer.']],
          { title: 'The Herald, August 21, 1952', text: '“CLOCK FUND MISSING; DRUGGIST QUESTIONED. The $3,140 raised for the courthouse clock cannot be accounted for, said Councilman Harold Hume. Mr. Ostrander, committee treasurer, declined to comment. Mr. Hume is a candidate for mayor.”', who: 'doc' },
          [['', 'The newspaper lines a box of crystal. It will line it forever.']]),
        S('5-2', 'The Library', 'Wanda has come for the books. Penny has come for everything.', ['wanda', 'penny', 'tamblyn'], ['open', 'dutch'], ['single', 'notebook'], 'red', 's5d', { own: 1 }, 8,
          [['wanda', '(quietly) Mrs. Hume never once returned a library book on time. Not once. Forty years.'], ['you', 'Red things: a bundle of red raffle stubs, in a book about Boston.']],
          { title: 'Raffle-ticket stubs', text: 'CLOCK FUND QUILT RAFFLE, hundreds of stubs. “Sold by F. Dolan,” on every one, in round young letters. Fran sold four hundred tickets the summer she was nineteen. Inside the bundle, a note: “Give these back to the girl someday. She earned the clock. —C.”', who: 'doc' },
          [['', 'The stubs fall out of the book onto the floor, and someone sweeps them up.']]),
        S('5-3', 'The Silver Closet', 'Tamblyn has brought a jeweler’s loupe. Things that lie about their age are everywhere.', ['bud', 'tamblyn', 'gosk'], ['open', 'sealed'], ['single', 'reserve', 'mystery'], 'silver', 's5e', { own: 1 }, 8,
          [['bud', 'Silver. Brass. Anything that shines. I respect a shine.'], ['you', 'Silvery things. An engraved tray, too big for the shelf.']],
          { title: 'An engraved silver tray', text: '“TO HAROLD J. HUME, FOR HIS SERVICE TO HATCH BEND. Elected Mayor, November 1952.” Silver plate, worn through to copper at the handles where it was carried. He won the election in November. Hollis Ostrander lost it.', who: 'doc', after: [['you', 'Hollis ran for mayor. And lost, to the man who said he stole the money.']] },
          [['', 'The tray goes to the Major. He will polish the copper and call it a medal.']]),
        S('5-4', 'Cordelia’s Bedroom', 'Once around, and candles, in the cold front bedroom.', ['lorraine', 'ines', 'penny', 'gosk'], ['open', 'once', 'candle'], ['single'], 'green', 's5b', { own: 1 }, 8,
          [['gosk', 'She told everyone she was a Lowell from Boston. I’m from Boston. She was not a Lowell.'], ['you', 'Yellow things. A yellowed certificate, in a hatbox, under the hat.']],
          { title: 'A birth certificate', text: '“Cora Elisabeth Ploog. Born March 2, 1904, Bremer County, Iowa. Father, farmer. Mother, farmer’s wife.” Folded inside it, a lock of hair and a card in a child’s hand: “For Cora from Dot. Don’t forget us.”', who: 'doc' },
          [['', 'The hatbox goes to someone who wanted a hatbox. The past goes with it, unnoticed.']]),
        S('5-5', 'The Mayor’s Study', 'The mayor’s desk set, and the drawer he kept locked.', ['bud', 'tamblyn', 'penny'], ['open', 'sealed', 'dutch'], ['single', 'notebook'], 'brass', 's5c', { own: 1 }, 8,
          [['pfaff', 'The desk set is brass. The drawer has not been opened since 1971. I would not open it in company.'], ['you', 'Brass and gold, this time. The desk set.']],
          { title: 'The mayor’s desk set', text: 'Pen, blotter, a drawer. In the drawer, one note, his hand: “Cordelia — you will not send it. Think what they’d say. About Ostrander, about the Ploogs, about you. Let the druggist carry it. He’s used to carrying things. —H.”', who: 'doc' },
          [['', 'The desk set goes to the Major, who uses the drawer for rubber bands.']]),
        S('5-6', 'The Ballroom', 'The last sale at Courthouse Square. Every format. Guess right about your rivals.', ['tamblyn', 'penny', 'lorraine', 'gosk'], ['open', 'sealed', 'dutch', 'once', 'candle'], ['single', 'notebook', 'reserve'], 'white', 's5a', { own: 1, set: 3 }, 9,
          [['pfaff', 'Among the last lots: a sealed envelope, addressed to the Herald, stamped, never mailed. Mrs. Hume’s instructions say it is to be sold, unopened.'], ['you', 'White things. Win the letter, and three more white things besides.']],
          { title: 'A letter to the editor, never sent', text: '“Sir — The Clock Fund was not stolen. Mr. Ostrander gave it to Mr. Pruitt, who bought the parts, which are in his cellar. Why the clock is not mended is a private sorrow and no crime. Mr. Ostrander has protected two people at the cost of his name. I know this because I was there. I am ashamed it took me a year to write it. —Cordelia Hume, née Ploog.”', who: 'doc' },
          [['', 'The envelope goes out the door unopened, in a stranger’s coat. Maybe they’ll mail it. Probably not.']])
      ] },
    { n: 6, name: 'The Lindqvist House', owner: 'Arvid Lindqvist', life: 'Janitor of the courthouse, 1898–', where: '3 Mill Street', when: 'April 1982',
      intro: [
        ['fran', 'Postcard. Just a sunset, no joke this time. “Arvid’s selling up and moving to his daughter in Duluth. He’s alive, kid. Go anyway. Especially. —F.”'],
        ['arvid', 'A living estate sale. They told me I was not allowed. I asked who said. Nobody said. So.'],
        ['arvid', 'I have kept things for people for a long time. Some of them I will sell. Some I will give, if the right person wins them.'],
        ['duane', 'Last house of the season, folks. Be decent. The man’s standing right there.'],
        ['arvid', 'Don’t be decent. Bid. It’s more fun to watch.']
      ],
      outro: [],
      sales: [
        S('6-1', 'The Front Room', 'Arvid sits in his own chair, watching his own things sell.', ['kenji', 'wanda', 'toby'], ['open', 'once'], ['single'], 'words', 's6b', { own: 1 }, 7,
          [['arvid', 'That is my log of the tower. One line a day, forty-one years. Mostly it says the same thing.'], ['you', 'Words, your collection. The tower log.']],
          { title: 'The clock tower log', text: '“Mar. 13, 1952. Thursday. H. didn’t come for checkers.” “July 2. L. took the bob down himself. Gave it me. Said keep it till I ask.” “July 3. 5:02 train went by. Clock stopped. 4:10.” Then, every day for thirty years: “Clock stopped. 4:10.”', who: 'doc' },
          [['', 'The log goes to the library. Wanda holds it with both hands, like hymnals.']]),
        S('6-2', 'The Kitchen', 'Coffee you could stand a spoon in, and a candle on the table.', ['gus', 'agnes', 'brisbois'], ['open', 'sealed', 'candle'], ['single'], 'silver', 's6c', { own: 1 }, 7,
          [['gus', 'Arvid, I’ll miss you at the counter. You never ordered anything but you always came.'], ['you', 'Silvery things: his pocket watch, on the windowsill, stopped.']],
          { title: 'Arvid’s pocket watch', text: 'Silver, engraved: “A.L., from the Clock Committee, 1951. For keeping time.” Set to the courthouse: 4:10. Arvid, watching you hold it: “I stopped it myself, to match. Seemed rude, to keep going.”', who: 'doc' },
          [['', 'The watch goes to a stranger. They’ll wind it, and it will run. Arvid looks away.']]),
        S('6-3', 'The Basement', 'The twins, the truck, and three-lot boxes of Arvid’s tools.', ['clyde', 'merle', 'earl'], ['open', 'dutch'], ['single', 'three'], 'soft', 's6f', { own: 1 }, 8,
          [['clyde', 'Tools! Arvid, you got tools! I love you, Arvid.'], ['you', 'Paper and cloth: a coil of rope, forty feet, cut clean.']],
          { title: 'The courthouse bell rope', text: 'Cut with one stroke of a good knife. A tag: “Cut Nov. 5, 1952, by A.L., so nobody could ring it for Harold Hume.” Arvid: “They rang the fire bell instead. It sounded terrible. I was very pleased.”', who: 'doc' },
          [['', 'The rope goes in the truck, under the tools. Clyde will tow a car with it someday.']]),
        S('6-4', 'The Back Porch', 'Mystery boxes and reserves, in April sun.', ['bud', 'gosk', 'penny', 'toby'], ['open', 'once'], ['single', 'mystery', 'reserve'], 'wood', 's6e', { own: 1 }, 8,
          [['toby', 'My grandma says thank you for the music box. I mean the other one. I mean, she says thank you to everybody now.'], ['you', 'Wood this time: a whole door, leaning on the porch rail.']],
          { title: 'The clock-room door', text: 'From the courthouse tower, replaced in 1971, carried home by its janitor. Carved in the wood at eye height: “H.O. B.K. L.P. R.V. C.H. A.L.” And low, at a nineteen-year-old’s height: “F.D. 1951.”', who: 'doc' },
          [['', 'The door goes to Penny for her shop. She’ll hang it on the wall, a door to nowhere, priced to move.']]),
        S('6-5', 'The Bedroom', 'An envelope in a shaky hand, on the dresser.', ['lorraine', 'ines', 'wanda', 'kenji'], ['open', 'sealed', 'candle'], ['single', 'notebook'], 'white', 's6d', { own: 1 }, 8,
          [['arvid', 'That envelope is for a Dolan. Your aunt, or you. I wrote it in 1979 when she left. I didn’t have a stamp to Tucson.'], ['you', 'White things. The envelope.']],
          { title: '“For the Dolan girl”', text: '“Fran — you took our picture. You sold the tickets. You saw them on Thursdays and never told. I have the bob. Ray had the key. Lyle had the rest. If you ever get the pieces back together, come up the tower with me. —Arvid.” Inside, a small iron key: the clock room.', who: 'doc' },
          [['', 'The envelope goes to Lorraine, unopened. She’ll mail it to Tucson. Fran will get it after it can do any good.']]),
        S('6-6', 'The Tower Things', 'The last sale. The pendulum bob, wrapped in a flannel shirt.', ['tamblyn', 'penny', 'kenji', 'gosk'], ['open', 'sealed', 'dutch', 'once', 'candle'], ['single', 'three', 'notebook', 'reserve'], 'round', 's6a', { own: 1, place: 1 }, 10,
          [['arvid', 'The bob. Lyle gave it to me thirty years ago. I don’t know anymore who it belongs to.'], ['tamblyn', 'The last piece. A museum in Chicago has the rest of that movement’s brothers. I’d see it went somewhere it would be admired.'], ['you', 'Round things. Win the bob, and win the sale.']],
          { title: 'The pendulum bob', text: 'A brass disk the size of a dinner plate, heavy as a promise. Arvid takes your hand and closes it on the rod. “Now, then,” he says. “Now, then.”', who: 'doc' },
          [['arvid', 'Ja, well. It goes where it goes.']])
      ] }
  ];

  // ---- the shop between houses: somebody comes in. choice: [label, flag]
  const VISITS = [
    { after: 1, title: 'A customer', lines: [['', 'Saturday. The bell over the shop door. Toby Wendt, with a coffee can of coins.'], ['toby', 'I have forty-one dollars and sixty cents. I want to buy something for my grandma. Something old. She lost all her old things in the flood.'], ['toby', 'What do you have that’s forty-one dollars and sixty cents?']],
      choices: [['Sell him something nice for forty-one sixty', 'toby_paid'], ['Give him something nice and keep the coffee can', 'toby_gift']],
      reply: { toby_paid: [['toby', 'Deal! Grandma’s gonna flip.'], ['', 'He counts it out in nickels. It takes eleven minutes.']], toby_gift: [['toby', 'Really? Really really?'], ['', 'He leaves the coffee can on the counter anyway. There’s sixty cents in it, and a baseball card.']] } },
    { after: 2, title: 'Across the street', lines: [['penny', 'I’ll be quick. I’ll buy every Kowalczyk thing you’ve got. Three hundred dollars. It’s a good offer and you know it.'], ['penny', 'My window needs a piano teacher. Yours needs three hundred dollars.']],
      choices: [['Keep Bunny’s things', 'penny_no'], ['Take the three hundred', 'penny_yes']],
      reply: { penny_no: [['penny', 'Suit yourself. Sentimental. That’s cute, too.']], penny_yes: [['penny', 'Pleasure doing business, neighbor.'], ['', 'For a month Strand’s Relics has the most beautiful window on Main Street. You walk the long way round.']] } },
    { after: 3, title: 'The piano tuner', lines: [['kenji', 'Forgive me for coming in. I was tuning the Methodist piano, two doors down. It is flat in a way that hurts.'], ['kenji', 'If you ever find the pieces of the tower movement, I would help. I have always wanted to hear that clock strike. I was born in 1940. It stopped when I was twelve.']],
      choices: [['Say yes, and shake on it', 'kenji_yes'], ['Say you’ll think about it', 'kenji_maybe']],
      reply: { kenji_yes: [['kenji', 'Thank you. I will bring my good screwdrivers.']], kenji_maybe: [['kenji', 'Of course. Clocks are patient. I am, too.']] } },
    { after: 4, title: 'Two customers, one lamp', lines: [['', 'The Hasko twins come in together, by accident, one through each door.'], ['merle', 'That hurricane lamp. Ma had one exactly like it.'], ['earl', 'Ma had that exact one. I want it.'], ['merle', 'You got the sideboard.'], ['earl', 'You’ll pick, then. She’ll pick.']],
      choices: [['Sell it to Merle', 'twins_merle'], ['Sell it to Earl', 'twins_earl'], ['Sell it to both, for half each', 'twins_both']],
      reply: { twins_merle: [['merle', 'Ha.'], ['earl', 'Fine. Fine!']], twins_earl: [['earl', 'Ha.'], ['merle', 'Rigged.']], twins_both: [['merle', '…Half?'], ['earl', 'Half. Ma would like that.'], ['', 'They leave together, one holding the base, one the chimney, not speaking. It’s a start.']] } },
    { after: 5, title: 'An offer', lines: [['tamblyn', 'I’ll be brief. I know what you have been collecting, and why. The escapement and the crank, if you have them.'], ['tamblyn', 'Two thousand dollars. A museum in Chicago will put them under glass with a nice card. Nobody will ever wind them. They will be safe.'], ['tamblyn', 'Or you can carry them up a tower with an old man. Your choice. Two thousand dollars is a great deal of Hummels.']],
      choices: [['Say no', 'tamblyn_no'], ['Take the two thousand', 'tamblyn_yes']],
      reply: { tamblyn_no: [['tamblyn', 'Mm. I thought you might. Fran said the same thing to me in 1979 about something else.']], tamblyn_yes: [['tamblyn', 'Sensible.'], ['', 'He wraps them in a blanket in the back of the station wagon and drives to Chicago. The shop gets a new roof.']] } }
  ];

  // ---- Fran, between sales now and then
  const POSTCARDS = {
    '1-3': 'Postcard, a roadrunner. “Hollis Ostrander gave me a lollipop every time I came in for Mother’s pills. Even in 1952. Especially in 1952. —F.”',
    '1-5': 'Postcard, a cowboy boot. “Don’t let Verna Gosk get to you. She pushes everyone. It’s how she says she likes you. —F.”',
    '2-3': 'Postcard, a cactus in a pot. “Bunny taught me scales on Thursdays at three. At four she sent me home early. Every Thursday. I always knew why. —F.”',
    '2-5': 'Postcard, Tombstone, Arizona. “The Committee met in the courthouse because Arvid had the key. I brought the coffee and took the minutes when Bunny cried. —F.”',
    '3-2': 'Postcard, a mule. “Opal Pruitt made my prom dress. She hemmed it at 4:10 on a Thursday and I didn’t understand why she was crying. I do now. —F.”',
    '3-5': 'Postcard, a lizard. “Kenji Oda once tuned Bunny’s piano and said it was the saddest piano in Iowa. He was a teenager. He was right. —F.”',
    '4-2': 'Postcard, a hay bale. “Ray Vance could keep a secret like a stone keeps cold. Dorothy was the one you had to watch. She wrote everything down. —F.”',
    '4-5': 'Postcard, a covered wagon. “Visit Dorothy. Take her the good coffee. Tell her Cora’s silver was Sears, she’ll laugh till she coughs. —F.”',
    '5-2': 'Postcard, a desert at night. “Yes. I sold the tickets. Four hundred and twelve of them. I was going to be at the top of the tower when it struck. —F.”',
    '5-4': 'Postcard, a cactus with a heart on it. “Cordelia sent me twenty dollars every Christmas for thirty years, no note. Now I know why. —F.”',
    '6-2': 'Postcard, the Saguaro National Monument. “Arvid taught me to play checkers when Hollis stopped coming. He let me win until I didn’t need him to. —F.”',
    '6-4': 'Postcard, no picture, just the words. “Whatever you do with the pieces, kid, do it on a Thursday. —F.”'
  };

  // ---- the endings. Pieces: the parts make it possible to mend the clock; the truth makes it possible to tell.
  const PARTS = ['s3b', 's4b', 's6a'], TRUTH = ['s1a', 's1b', 's3a', 's5a'];
  const ENDINGS = {
    both: { title: 'Half Past Four', lines: [
      ['', 'A Thursday in May. Arvid Lindqvist climbs the courthouse tower, slowly, with a cane, a key, and you.'],
      ['kenji', 'Escapement. Pendulum. Key. It was all here. It was always all here, in three houses.'],
      ['', 'Kenji sets the escapement. You hang the bob. Arvid winds, forty turns, with the crank Ray Vance kept for twenty-seven years.'],
      ['arvid', 'Now, then. Let it go.'],
      ['', 'The pendulum swings. Something enormous ticks, once, the way a heart does after a long time. The hands move off ten past four.'],
      ['bev', 'Bev Kruse, the Herald. Arvid called me. I’ve got the ledger stubs, the receipt, Cordelia’s letter. That’s a front page.'],
      ['', 'The Herald runs it Friday: CLOCK FUND FOUND — IN THE CLOCK. DRUGGIST NEVER TOOK A DIME. The whole town reads it at the Olympia over pie.'],
      ['', 'At four-thirty the clock strikes, for the first time since 1952. The bell rope is new. Toby Wendt is allowed to pull it.'],
      ['fran', 'Postcard, no picture. “I heard it on the phone. Arvid held the receiver out the window. I’m booking a ticket. Thursday. —F.”'],
      ['', 'In your shop window, under a hand-lettered card, the druggist’s ledger, open to the last page. LET THEM THINK IT. They don’t, anymore.']
    ] },
    fix: { title: 'The Clock Strikes', lines: [
      ['', 'A Thursday in May. Arvid climbs the tower with a cane, a key, and you.'],
      ['', 'The escapement fits. The bob hangs true. Arvid winds, forty turns.'],
      ['arvid', 'Now, then.'],
      ['', 'At four-thirty the courthouse clock strikes, for the first time since 1952. On Main Street people come out of the shops and look up, and nobody knows why it took so long.'],
      ['arvid', 'They don’t need to know. Lyle and Bunny are both gone. Hollis too. Let them keep it. We know.'],
      ['', 'The town still says Hollis Ostrander took the money. They say it more fondly now, as if it had been a good joke.'],
      ['fran', 'Postcard. “Arvid says it strikes. Arvid says you kept it quiet. Good kid. Some things are only for the people who were there. —F.”']
    ] },
    tell: { title: 'The Plaque', lines: [
      ['bev', 'Bev Kruse, the Herald. Arvid sent me to you. He says you have papers.'],
      ['', 'You lay them on her desk: the ledger stubs, the receipt, the crate label, Cordelia’s letter.'],
      ['bev', 'Twenty-nine years. The whole town. And he let them.'],
      ['', 'The Herald runs it on Friday. By Sunday there is a petition, and by June a bronze plaque under the clock: HOLLIS OSTRANDER, DRUGGIST. HE KEPT TIME FOR HIS FRIENDS.'],
      ['', 'The clock above it still says ten past four. Some of the pieces are gone where you couldn’t follow. People leave lilacs under the plaque on Thursdays.'],
      ['fran', 'Postcard. “A plaque. He’d have hated it. He’d have kept a copy in his wallet. —F.”']
    ] },
    keep: { title: 'Dolan’s Used & Found', lines: [
      ['', 'You put the pieces you have in the back room of the shop, on the good shelf, where Fran kept the things she would never sell.'],
      ['arvid', 'You know, then. All of it. And you won’t say.'],
      ['you', 'They didn’t.'],
      ['arvid', 'No. They didn’t. Ja. Good.'],
      ['', 'Arvid moves to Duluth in June. He sends a postcard of a lighthouse: “Lake Superior. Very big. Nobody here knows what time it is in Hatch Bend.”'],
      ['', 'The courthouse clock still says ten past four. Some days, when the light is right, it looks less like a broken clock and more like a promise somebody is still keeping.'],
      ['fran', 'Postcard. “The good shelf. I knew you’d find it. —F.”']
    ] },
    lost: { title: 'Tamblyn’s', lines: [
      ['', 'In June the county replaces the courthouse movement with an electric one, from a catalog. It keeps perfect time. It hums.'],
      ['tamblyn', 'The old movement went to a museum in Chicago. Behind glass, with a card. Hoffmeyer brass. Quite a story attached, apparently. Nobody knows it.'],
      ['', 'Pieces of the Clock Committee are scattered across three counties, in windows and attics and Clyde Fuhrman’s truck.'],
      ['', 'Dolan’s Used & Found does well that summer. Very well. You sell a great many lamps.'],
      ['fran', 'Postcard. “Some stories you only get to buy once. There’ll be other houses. There are always other houses. —F.”']
    ] }
  };
  // Which ending: the pieces, the choices at the tower and at the paper, and how much was found
  function ending(found, choice) {
    const has = list => list.every(id => found[id]);
    const n = Object.keys(found).length;
    const parts = has(PARTS) && !choice.tamblyn, truth = has(TRUTH);
    const fix = parts && choice.wind === 'yes', tell = truth && choice.paper === 'tell';
    if (fix && tell) return 'both';
    if (fix) return 'fix';
    if (tell) return 'tell';
    if (n < 12) return 'lost';
    return 'keep';
  }

  // ---- the auctioneer's words
  const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const say = n => (n < 20 ? NUM[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + NUM[n % 10] : '') : String(n));
  const CHANT = {
    open: n => ['Who’ll start me at ' + say(n) + '?', 'Somebody give me ' + say(n) + ', ' + say(n) + ', ' + say(n) + '…', 'Opening at ' + say(n) + ' dollars, folks.'],
    have: (n, m) => ['I’ve got ' + say(n) + ', now ' + say(m) + ', ' + say(m) + ', who’ll give ' + say(m) + '?', say(n) + '-dollar bid, now ' + say(m) + ', ' + say(m) + '…', 'Hey, ' + say(n) + ' bid, ' + say(m) + ' anywhere?'],
    once: ['Going once…', 'Last call at that…', 'Fair warning…'], twice: ['Going twice…', 'Gonna sell it…', 'All done? All through?'],
    sold: ['SOLD!', 'Sold!', 'Sold, and thank you!'], none: ['No sale. Back in the house it goes.', 'Pass. Moving on.'],
    sealed: ['Sealed bids, folks. Write it, fold it, hand it in.'], dutch: ['The clock is running. Holler when it’s right.'], once1: ['Once around, folks. One bid each, no take-backs.'], candle: ['Candle’s lit. Bid till it gutters.']
  };

  const STORY = { PEOPLE, BIDDERS, HOUSES, VISITS, POSTCARDS, ENDINGS, PARTS, TRUTH, ending, CHANT, say };
  (typeof module === 'object' && module.exports ? module.exports = STORY : window.__estatesaleStory = STORY);
})();
