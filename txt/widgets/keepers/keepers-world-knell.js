/* The world of "Ring for No One Living" (keepers-story-knell.js): what is in its rooms, and who its people are.
 * Three places on one New Year's Eve, in three different years: Hask (1893), Fennick Rock (1936) and
 * Skarth (1974). A thing here belongs to one place only, and each place has something to write with. */
(function (root) {
  'use strict';
  var W = {
    implicit: false,

    // ================================================================ WEATHER
    // One chapter, three skies. Hask: hard frost and a moon. Fennick: rain and a southwest wind until
    // the squall goes through at 23:07 (chapter 3), then clear. Skarth: frost, stars, and no wind at all.
    weather: [
      // ---------------------------------------------------------- the morning after (chapter 5)
      { is: 'frost', if: 'isA ch>=5', label: 'White frost', temp: 'freezing',
        sky: 'New Year’s morning, 1894: a white frost over the whole of the fen, the reeds furred an inch deep, and a small red sun getting up out of the edge of it as if it had been sat on.',
        night: 'The last of the dark, white with frost.', inside: 'The window is feathered over with frost, and the sun comes through it pink.',
        note: 'The mere has come back in the night and lies flat under new ice. You would never know.' },
      { is: 'clear', if: 'isB ch>=5', label: 'Clear and cold', temp: 'cold',
        sky: 'New Year’s Day, 1937: a washed, enormous sky, and the sea under it gone from black to slate. Saltby is a line of white houses along its harbor wall, six miles off, as plain as print.',
        night: 'The last of the dark, clear and cold.', inside: 'Sun on the wet glass, and the sea beyond it all over small white horses.',
        note: 'The swell is still running, but the wind has gone round to the north and lost interest.' },
      { is: 'frost', if: 'isC ch>=5', label: 'Frost, and no wind', temp: 'freezing',
        sky: 'The second of January, 1975: a short pale day, all frost and no wind, the sea lying round Skarth like a sheet of tin. The supply boat is a smudge on the south horizon, and has been for an hour.',
        night: 'The dark, frozen still.', inside: 'Frost ferns on the inside of the glass, and a thin sun behind them.' },
      // ---------------------------------------------------------- Fennick: rain, then the squall goes through
      { is: 'rain', if: 'isB ch<3', label: 'Rain, and a southwest wind', temp: 'cold',
        sky: 'Rain, coming sideways off the sea on a southwest wind.',
        night: 'Rain out of the southwest, in ropes, and the light going round above it lighting up nothing but rain.',
        inside: 'Rain runs up the glass as much as down it. The wind leans on the window and tries the frame.' },
      { is: 'clear', if: 'isB', label: 'Cleared', temp: 'cold',
        sky: 'A clear cold sky with the last of the cloud going off to the northeast.',
        night: 'The squall has gone through and taken the rain with it. Stars, suddenly, all the way down to the sea; and the light going round under them, making its long white sweep.',
        inside: 'The glass still runs with wet, but behind it there are stars.',
        note: 'It cleared at seven minutes past eleven, all at once, like a curtain pulled back.' },
      // ---------------------------------------------------------- Skarth: frost, stars, no wind
      { is: 'frost', if: 'isC', label: 'Hard frost, no wind', temp: 'freezing',
        sky: 'A hard sky, pale at the edges, with no wind in it at all.',
        night: 'Hard frost, and more stars than there is room for, and not a breath of wind: the smoke from the chimneys goes straight up and stands there.',
        inside: 'Frost has drawn ferns on the glass. Behind them the stars, very close.' },
      // ---------------------------------------------------------- Hask: frost and the moon (and the default)
      { is: 'frost', label: 'Hard frost, and a moon', temp: 'freezing',
        sky: 'A hard white sky over a white fen.',
        night: 'Hard frost, and half a moon as bright as a new shilling, and the fen lying flat and silver under it all the way to the edge.',
        inside: 'Frost on the glass, and the moon behind the frost.' }
    ],

    // ================================================================ ROOMS
    rooms: {
      // ================================================================ HASK, 1893
      // ------------------------------------------------------------ the room over the bar
      a_room: {
        terrain: { like: 'attic', walls: 'plaster', over: 'plaster', windows: true },
        owner: 'dorcas',
        listen: 'the fire ticking in the bar below, through the boards, and very far off across the fen the chapel finding its note',
        smell: 'tallow, cold plaster, lavender from somewhere, and peat smoke coming up through the floor',
        things: {
          candle: { name: 'tallow candle', also: 'candle, candlestick, tallow, flame', cls: 'Light', of: 'wax', size: [8, 8, 20], kg: 0.3, lit: true,
            desc: 'One tallow candle in a tin stick on the washstand, doing its best for the whole room and leaning a little toward the window, as if it wanted to see out.',
            smell: 'mutton fat, burning', feel: 'warm tin, and a drip of tallow gone hard on the handle' },
          washstand: { name: 'washstand', also: 'wash stand, stand, green washstand', cls: 'Furniture', of: 'pine', size: [70, 40, 80], kg: 14,
            desc: 'A pine washstand painted green, the green of a cabbage that has been kept too long. On it a basin, a jug with a crack through it, and the candle.' },
          jug: { name: 'cracked jug', also: 'jug, ewer, water jug, crack', cls: 'Container', of: 'ceramic', size: [16, 16, 26], kg: 1.4, holds: 2, fill: 'two inches of water, frozen over',
            desc: 'A white ironstone jug with a hair crack from lip to foot. It was cracked a week ago, when you were last here, and it has not got any worse, which is more than you can say for most things.',
            verbs: { drink: 'You break the ice with a knuckle and drink. It tastes of the jug, and of cold, and of nothing else, which in Hask is a kindness.' } },
          basin: { name: 'basin', also: 'washbasin, wash basin, bowl', is: 'bowl', of: 'ceramic', size: [36, 36, 12], kg: 1.2, holds: 4,
            desc: 'A white basin to match the jug, with a chip out of the rim the shape of a bitten biscuit and a skin of ice in the bottom the thickness of a fingernail.' },
          looking_glass: { name: 'looking-glass', also: 'looking glass, mirror, glass, shaving glass', cls: 'Mirror', of: 'glass', size: [25, 2, 35], kg: 1,
            desc: 'A small looking-glass on a nail over the washstand, foxed brown at the corners, so that whoever looks into it seems to be standing in a fog. You look into it. You look like a clerk who has heard a bell.' },
          bed: { name: 'bed', also: 'bedstead, pillow, bolster, mattress', is: 'bed', of: 'iron', size: [90, 190, 60], kg: 35,
            desc: [{ if: 'ch>=4', say: 'The bed, pulled all anyhow, with a dent in the middle too small for you and two stone bottles gone cold in the foot of it.' },
              { if: 'ch>=2', say: 'The bed, with everything Dorcas owns heaped on it, and in the middle of the heap, a girl.' },
              'A narrow iron bed pushed in under the slope, so that you have to sit up carefully or hit your head, which you did twice last week and will do again. The bolster is stuffed with something that rustles.'],
            under: { text: 'You crouch and look under the bed. Dust, a chamber pot with a blue band, and lying in the fluff against the wall, a bone collar stud.', reveals: 'collar_stud', again: 'Dust, and the chamber pot, minding its own business.' } },
          collar_stud: { name: 'collar stud', also: 'stud, bone stud, collar button', cls: 'Prop', of: 'bone', size: [1.5, 1.5, 1], kg: 0.002, hidden: true, tags: 'keepsake',
            desc: 'A bone collar stud, yellow with age. Some lodger in this room got up one morning, reached for it, heard it go, and went down to breakfast with his collar flapping and a face like a wet Friday. You know exactly how he felt.' },
          blanket: { name: 'plaid blanket', also: 'blanket, plaid, rug, coverlet', cls: 'Wearable', of: 'wool', size: [150, 200, 1], kg: 1.8,
            desc: [{ if: 'ch>=2', say: 'The plaid blanket, and three more on top of it, and Dorcas’s own quilt on top of them, all tucked down hard at the edges by somebody who meant it.' },
              'A plaid blanket in red and green, worn thin at the fold, with a darn in one corner done in the wrong green by somebody who was in a hurry.'],
            smell: 'wool, camphor and peat smoke' },
          painted_chest: { name: 'painted chest', also: 'chest, blanket chest, pine chest', cls: 'Container', of: 'pine', size: [80, 45, 50], kg: 18, lid: true, take: false,
            fixedText: 'It weighs as much as you do, and most of that is paint.',
            desc: 'A pine chest at the foot of the bed, painted brown and grained to look like oak with a comb, by somebody who had never seen oak. It fools nobody, and has stopped trying.' },
          rush_chair: { name: 'rush chair', also: 'chair, rush-seated chair', is: 'chair', of: 'wood', size: [42, 40, 85], kg: 4,
            desc: [{ if: 'ch>=3', say: 'The rush chair, with her things on the back of it, steaming gently. Somebody has turned them twice.' },
              { if: 'ch>=2', say: 'The rush chair, with a man’s jacket hung over it, dripping on the boards in no hurry at all.' },
              'A rush-seated chair with one short leg. It was put there for your coat, and it knows it.'] },
          stair_rail: { name: 'stair rail', also: 'rail, banister, handrail, stair head', cls: 'Fixture', of: 'oak', size: [150, 5, 90], kg: 10,
            desc: 'The rail at the stair head, worn black and smooth by two hundred years of people going down to the bar faster than they came up.' },
          sampler: { name: 'sampler', also: 'needlework, framed sampler, thou god seest me', cls: 'Picture', of: 'linen', size: [30, 2, 40], kg: 0.7,
            desc: 'Dorcas’s sampler in its black frame, where it was last week: the alphabet in red, a house, a tree, and THOU GOD SEEST ME in green. You find, tonight, that you would rather He didn’t just now.',
            text: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ. THOU GOD SEEST ME. Dorcas her work, 1853, aged 10.' },
          pencil: { is: 'pencil', name: 'pencil', also: 'stub of pencil, lead pencil, your pencil', of: 'wood', size: [9, 1, 1], kg: 0.004,
            desc: 'Your pencil, cut to a point with a penknife and worn down to the length of your finger by a week of writing down what Hask said after it had said it.' },
        }
      },

      // ------------------------------------------------------------ the Bittern
      a_inn: {
        terrain: { like: 'bar', walls: 'plaster', over: 'oak' },
        owner: 'dorcas',
        listen: [{ if: 'told_parish', say: 'the fire, and nothing else: no singing from over the way, and the cold walking about the room' },
          'the peat fire ticking, the long clock, and from over the way the whole of Hask singing in the new chapel, a little flat'],
        smell: 'peat smoke, beer, wet wool, and the salt in the crocks, clean and sharp',
        things: {
          peat_fire: { name: 'peat fire', also: 'fire, hearth, peats, turves, firelight, embers', cls: 'Fire', of: 'peat', size: [100, 60, 90], kg: 300, lit: true,
            desc: [{ if: 'ch>=4', say: 'The fire, banked down with wet turves to keep till morning. Dorcas has never let it out, and she isn’t going to start tonight because she has somewhere to be.' },
              { if: 'ch>=2', say: 'The fire, built up till it roars, with six bricks on the hearth stones getting hot for somebody’s feet.' },
              'A peat fire on a wide stone hearth, red all through and hardly any flame, the kind that has not been let out since the flood and does not intend to be. It paints the whole room the color of the inside of a hand held up to a lamp.'],
            feel: 'heat, coming off it in a slab', smell: 'peat: sweet and old, like a church that has been burning since the Conquest' },
          black_kettle: { name: 'black kettle', also: 'kettle, crane, pot hook', is: 'kettle', of: 'iron', size: [25, 25, 25], kg: 3, take: false,
            fixedText: 'It hangs from the crane over the fire, and its handle would take the skin off your palm.',
            desc: 'A black iron kettle swung out on its crane at the side of the hearth, never quite boiling and never quite not. It has been making tea for the Bittern since before tea was respectable.',
            sound: 'It sings, very quietly, on one note, like somebody who knows the tune but not the words.',
            verbs: { wear: [{ if: 'here:dorcas', say: 'Dorcas says to leave it. It knows her.' }, 'It sings on its one note. It doesn’t need any help.'], use: [{ if: 'here:dorcas', say: 'Dorcas says to leave it. It knows her.' }, 'It sings on its one note. It doesn’t need any help.'] } },
          settles: { name: 'settles', also: 'settle, high-backed settle, benches, cushion', is: 'bench', of: 'oak', size: [180, 50, 120], kg: 30, many: true, take: false,
            fixedText: 'They are built into the wall. They have been there since before the wall, very likely.',
            desc: 'Two high-backed oak settles either side of the fire, black with age. The nearer one has had a child asleep on it since Christmas, and there is a folded sack at one end for a pillow, and a dent.',
            under: { text: 'You stoop and look under the nearer settle. Dust, a lost cork, and tucked right back against the wall where a cat couldn’t get it: a goose’s wishbone, dried white, put by.', reveals: 'wishbone', again: 'Dust, and the lost cork, and the place where the wishbone was.' } },
          wishbone: { name: 'wishbone', also: 'merrythought, goose bone, bone', cls: 'Prop', of: 'bone', size: [8, 6, 0.5], kg: 0.005, hidden: true, tags: 'keepsake',
            desc: 'The wishbone out of the Christmas goose, dried white on the hob and put by under the settle, the way you’d put one by if you hadn’t anybody yet to pull it with.',
            fine: 'a little scrap of goose still on the knuckle, and the two ends quite unbroken' },
          scrubbed_table: { name: 'scrubbed table', also: 'table, long table, deal table', is: 'table', of: 'pine', size: [240, 80, 75], kg: 45,
            desc: 'A long deal table scrubbed so often with sand that the grain stands up in ridges. Somebody carved a ship in one corner; somebody else tried to scrub it out. The ship is winning.',
            feel: 'ridged grain, damp from the last scrubbing' },
          casks: { name: 'casks', also: 'cask, barrels, barrel, stillage, spigot, beer, ale, mild, pint', is: 'barrel', of: 'oak', size: [50, 50, 70], kg: 60, many: true, lid: false, take: false, fill: 'beer',
            fixedText: 'A full cask weighs more than you do, and Dorcas would have something to say.',
            desc: 'Three casks on a stillage behind the counter, chalked BEST, MILD, and a word that has been rubbed out by a thumb. The middle one has a drip. It has had a drip since you were last here.',
            smell: 'malt and wet oak', sound: 'Something inside settles, with a small wooden knock.',
            verbs: { drink: [{ if: 'saved_a', say: 'You have one, at last, and it’s gone before you’ve tasted it.' }, { if: 'here:dorcas', say: 'When you’ve found her, Dorcas says, you can have one hot, with a poker in it. She’ll have one herself. Not before.' }, 'You’ll have one afterward.'], knock: 'You knock on the casks in turn. Full, full, and very nearly empty: the rubbed-out one. Hask has had a good Christmas.', open: 'You leave the spigots to Dorcas. Behind her own counter she has eyes in the back of her head.' } },
          jezebel: { name: 'gray tabby', also: 'cat, tabby, tabby cat, puss, jezebel', is: 'cat', owner: 'dorcas', of: 'fur', size: [25, 50, 30], kg: 4,
            desc: 'Jezebel, Dorcas’s tabby, asleep on the warm stones at the end of the hearth with her paws folded under. She opens one eye at you, and shuts it. She has seen the Court before.',
            pet: 'Jezebel allows it. She does not purr. A cat in Hask keeps its own counsel.',
            sound: 'She breathes slowly, with a small whistle in it, like a kettle three rooms away.' },
          almanac: { name: 'almanac', also: 'old moores, penny almanac, almanack, predictions, 1894', cls: 'Readable', of: 'paper', size: [12, 1, 18], kg: 0.1, owner: 'dorcas',
            desc: 'A penny almanac for 1894, new from Wendmouth, on the shelf behind the counter between the pickled eggs and the tea caddy. Dorcas buys one every year to find out what she already knows.',
            text: 'JANUARY. Hard frosts. A Personage of High Station will be much talked of. Beware of Water toward the middle of the Month. Lucky Days: 2nd, 13th. And in the margin, in pencil, in a square careful hand that isn’t Dorcas’s: 2nd — TOBIT PAYS.' },
          tally_slate: { name: 'tally slate', also: 'slate, chalk, tally, debts', cls: 'Readable', of: 'slate', size: [30, 1, 22], kg: 0.6, owner: 'dorcas', take: false,
            fixedText: 'Dorcas would sooner you took the teeth out of her head.',
            desc: 'A school slate hung on a nail behind the counter, covered in Dorcas’s signs: not names, because half her debtors can’t read them, but pictures. A fish. A hat. A pair of scissors.',
            text: 'A fish with nine strokes. A hat with four. The scissors with eleven and a cross. And new this week, a steelyard, very well drawn, with nothing against it at all, and under it a word: CASH.' },
          garrows_hat: { name: 'round hat', also: 'hat, billycock, bowler, garrows hat', cls: 'Wearable', of: 'wool', size: [30, 25, 14], kg: 0.3, owner: 'garrow', take: false, if: '!garrow_shut',
            fixedText: 'It is Mr. Garrow’s. Everything in this room that is Mr. Garrow’s has a price on it, and you suspect the hat’s is higher than the hat.',
            desc: 'Mr. Garrow’s round hard hat, on the second chair where his feet aren’t. It has been brushed the way a cat is brushed: against the nap first, to be thorough.' },
          stair: { name: 'stair', also: 'stairs, staircase, steps', is: 'stairs', of: 'oak',
            desc: 'The steep back stair in the corner past the long clock, more ladder than staircase, going up to the rooms under the eaves. A line of salt across the foot of it, as there is across every sill in the house. It’s only habit, Dorcas says.' }
        }
      },

      // ------------------------------------------------------------ the causeway
      a_causeway: {
        terrain: { like: 'road', ground: 'soil' },
        listen: [{ if: 'ch>=1 !kit_told', say: 'the horse shifting its feet, the harness creaking, and somebody close by, breathing through his teeth' },
          'the ruts cracking as the frost gets into them, and far behind you the chapel, singing'],
        smell: 'frost, horse, and the black water in the dyke',
        things: {
          ruts: { name: 'frozen ruts', also: 'ruts, rut, wheel ruts, puddles, frozen puddles', cls: 'Substance', of: 'ice', size: [20, 1000, 10], kg: 500, many: true,
            desc: 'Two ruts, frozen as hard as iron, going off together toward Wendmouth the way ruts do, as if they had somewhere to be. There is white ice in the puddles, and it cracks under your boot like a biscuit.',
            found: { text: 'You go along the ruts with your eyes down, kicking at the frozen mud. Something pale is trodden into the verge: a square of card. It is the return half of a railway ticket, Wendmouth to London, third class.', reveals: 'ticket', again: 'Ruts, and frost in them, and nothing else trodden in.' } },
          ticket: { name: 'railway ticket', also: 'ticket, return half, card, railway card', cls: 'Readable', of: 'card', size: [6, 3, 0.1], kg: 0.001, hidden: true, tags: 'paper keepsake',
            desc: 'The return half of a third-class ticket, Wendmouth to London, printed green. It has never been punched. Somebody went a long way to come back, and then didn’t go again.',
            text: 'WENDMOUTH to LONDON. THIRD CLASS. RETURN HALF. Available for the day of issue and the two following days. The date has been rained off it.' },
          posts: { name: 'tarred posts', also: 'posts, post, marker posts, way posts', cls: 'Fixture', of: 'tar', size: [15, 15, 150], kg: 30, many: true,
            desc: 'Black tarred posts, one every twenty paces, going off along the edge of the causeway into the dark. When the water is over the road you go by the posts; and if you can’t see the posts, you don’t go. Tonight every one of them has a cap of frost.',
            verbs: { count: 'You count the posts you can see. Seven, and then the dark has the rest.' } },
          far_light: { name: 'far light', also: 'farm window, far window, pinprick', cls: 'View', of: 'fire', size: [50, 50, 50], kg: 100,
            desc: 'At the very end of the ruts, where the causeway meets the sky, one light: a farm window on the drained land, most likely, or the lamp on the Wendmouth road. It doesn’t move. It has the patience of a thing that is eleven miles away.',
            far: 'one small yellow point, and the whole dark fen between you and it' },
          dyke: { name: 'dyke', also: 'ditch, drain, dyke water, black water', cls: 'View', near: true, of: 'water', size: [300, 5000, 150], kg: 1000000,
            desc: 'The dyke along the foot of the causeway, black water under a lid of new ice. There is a hole in the lid, near the milestone, the size of a boy.',
            verbs: { drink: 'Not that. Not tonight.', swim: 'You look at the hole in the ice. Somebody has already been in tonight, and didn’t care for it.' } },
          reeds: { name: 'reeds', also: 'reed, rushes, verge', cls: 'Plant', of: 'straw', size: [300, 100, 220], kg: 40, many: true,
            desc: 'Dead reeds along both sides of the causeway, gray and taller than you, each one furred with frost. When the wind comes they all whisper the same thing at once; tonight there’s no wind, and they stand and listen.',
            fixedText: 'You snap off one reed. It is hollow, and weighs nothing, and you put it down as if it did.' },
          bittern_window: { name: 'inn window', also: 'bittern window, window of the inn, red window', cls: 'View', near: true, of: 'glass', size: [100, 10, 100], kg: 30,
            desc: 'Behind you, east, the Bittern’s one window, red with the fire, and the line of salt along the sill showing black against the light. From out here the house looks smaller than it is, and warmer.' },
          chapel_lights: { name: 'chapel windows', also: 'new chapel, chapel lights, singing', cls: 'View', of: 'glass', size: [800, 100, 400], kg: 50000,
            desc: [{ if: 'told_parish', say: 'Over the roof of the Bittern, the new chapel, every window lit and nobody singing. You can see lanterns coming out of the door and going off in every direction at once, the way a parish looks for something.' },
              'Over the roof of the Bittern, the long windows of the new chapel, yellow with lanterns. The whole of Hask is in there, seeing the old year out, and you can hear them, thin and far, getting to the end of a verse about the sea.'],
            far: 'yellow windows, and the sound of a great many people singing slightly flat' },
          frost: { name: 'hoar frost', also: 'hoarfrost, rime, white frost', cls: 'Substance', of: 'ice', size: [1000, 1000, 1], kg: 5,
            desc: 'Frost on everything: on the posts, on the reeds, on the top of the milestone, furred white, a quarter of an inch deep, as if the whole fen had grown a beard overnight.',
            feel: 'cold enough to burn, and then not there at all' }
        }
      },

      // ------------------------------------------------------------ the eel-weir
      a_weir: {
        terrain: { like: 'riverbank', ground: 'wood' },
        listen: [{ if: 'solved:weir', say: 'the weir roaring with four gates open, and under it the ice on the mere groaning as the water goes out from beneath' },
          'the water going over the weir in one long roll, and the planks ticking with frost'],
        smell: 'river, tar, cold mud, and eels, which smell like nothing else on earth',
        things: {
          plank_walk: { name: 'plank walk', also: 'walkway, planks, plank, catwalk', cls: 'Fixture', of: 'oak', size: [100, 1500, 10], kg: 800,
            desc: 'A walk of planks along the top of the paddle-gates, just wide enough for one boot in front of the other. The planks are black with wet and white with frost, in stripes, and the black stripes are the ones you fall in from.' },
          rail: { name: 'icy rail', also: 'rail, handrail, railing', cls: 'Fixture', of: 'wood', size: [1500, 5, 90], kg: 100,
            desc: 'A rail along the upstream side of the walk, mostly ice, with a handrail’s worth of wood in the middle of it somewhere. It has been polished smooth by Tobit’s palm for twenty years, and now by frost.',
            feel: 'glass, and under the glass, wood' },
          river: { name: 'weir pool', also: 'pool, race, roll, tail water, current', cls: 'Substance', of: 'water', size: [800, 800, 300], kg: 1000000,
            desc: 'Below the gates the water comes over in one smooth black roll, as if something were turning over in its sleep, and goes white, and goes on. The pool under it never freezes. Tobit says it’s too busy.',
            verbs: { drink: 'It goes over the gates at a speed that would have your hat off, and then you.', swim: 'Tobit went in after a knife once, nine winters back. He says he nearly didn’t come out. Tobit doesn’t say nearly about things.' } },
          eel_hives: { name: 'eel hives', also: 'hives, eel traps, traps, grig, grigs, wicker traps', cls: 'Container', of: 'wicker', size: [40, 40, 90], kg: 2, many: true, holds: 10,
            desc: 'Long wicker eel hives stacked against the shed wall like a row of bottles, each with a funnel in the mouth that lets an eel in and never out. One has a fresh willow withy woven into it, still green at the ends. Tobit has been mending.',
            found: { text: 'You peer into the hives one after another. In the last, right down in the wet at the narrow end, something moves: an eel, a foot long, gray and gold, that got in and has not yet understood the situation.', reveals: 'eel', again: 'Wet wicker, and the smell of eels, and no eel.' } },
          eel: { name: 'eel', also: 'yellow eel, live eel', cls: 'Creature', of: 'fish', size: [4, 30, 4], kg: 0.2, hidden: true,
            desc: 'A yellow eel a foot long, gold on the belly and gray on the back, lying very still in your palm and thinking very hard. It has a face like a disappointed magistrate.',
            pet: 'It is cold, and it is slippery, and then it is mostly not in your hand.', fixedText: 'You get it about halfway out of the hive, and then it gets itself the rest of the way back in. That’s an eel.' },
          glaive: { name: 'eel glaive', also: 'glaive, eel spear, spear, gleave', cls: 'Tool', of: 'iron', size: [20, 5, 300], kg: 3, take: false,
            fixedText: 'It hangs on two nails over the shed door, where Tobit can reach it in the dark, and he would know in the dark that it had gone.',
            desc: 'An eel glaive on two nails over the shed door: a long ash pole with a flat iron head of five blades, like a comb for a giant, for stabbing down into the mud where the eels lie up in winter.' },
          doorpost: { name: 'doorpost', also: 'door post, marks, heights, annis, pencil marks', cls: 'Readable', of: 'wood', size: [15, 15, 200], kg: 30, take: false,
            fixedText: 'It holds the shed up. And other things.',
            desc: 'The post of the shed door, tarred up to the height of a man and bare above that. On the bare wood, going up in pencil a hand’s width at a time, somebody has been measured.',
            text: 'ANNIS 1862. ANNIS 1863. 1864. 1865. 1866. 1867, with a star by it. Then nothing for a long way; then, higher, and in a different pencil: T., Wednesday.' },
          weir_pencil: { name: 'weir pencil', also: 'pencil, pencil on a string, string, stub', is: 'pencil', of: 'wood', size: [7, 1, 1], kg: 0.004,
            desc: 'A stub of pencil on a length of string, tied to a nail in the doorpost so that whoever keeps the weir book can’t lose it in the river. You untie the string. Whoever keeps the weir book will forgive you, probably, if you bring it back.' },
          tea_bottle: { name: 'stone bottle', also: 'bottle, cold tea, tea bottle, stone jar', cls: 'Container', of: 'clay', size: [10, 10, 25], kg: 1.5, owner: 'tobit', fill: 'cold tea, with ice in it',
            desc: 'Tobit’s stone bottle, corked with a twist of rag, left on the shed step. It holds cold tea: the only drink for a weir, Tobit says, being it won’t make you fall in.',
            verbs: { drink: 'You take a mouthful. Cold tea, stewed black, with ice in it. You feel at once more sober than you have ever been.' } },
          mere_ice: { name: 'mere', also: 'ice upstream, frozen mere, upstream', cls: 'View', of: 'ice', size: [5000, 5000, 100], kg: 1000000000,
            desc: [{ if: 'solved:weir', say: 'Upstream the ice is sagging in the middle like an old mattress, and cracking across with a noise like pistol shots, a long way apart. The water is going out from under it.' },
              'Upstream, the mere: flat ice from bank to bank under the moon, with the tower standing up out of the middle of it a mile off, black, with its feet in the ice.'],
            far: 'gray ice, the tower, and the moon on both' }
        }
      },

      // ------------------------------------------------------------ the reed beds
      a_reeds: {
        terrain: { like: 'marsh', ground: 'mud' },
        listen: 'reeds creaking with frost, and out on the mere a long way off, the ice talking to itself',
        smell: 'frozen mud, dead reed, and something sweet and rotten under the ice',
        things: {
          reed_beds: { name: 'tall reeds', also: 'reed stems, stems, thatching reed, stubble', cls: 'Plant', of: 'straw', size: [3000, 3000, 250], kg: 1000000, many: true,
            desc: 'Reeds higher than your head on both sides of the gap, gray in your light and going off into the dark as far as the dark goes. They were cut for thatch in the autumn along the edge of the bank, and the stubble stands up sharp as pens.',
            found: { text: 'You push into the reeds with both arms, and something catches on your sleeve. Woven into three stems at the height of your chest: a little round nest, the size of a fist, empty.', reveals: 'nest', again: 'Reed stems, and frost down your collar.' },
            fixedText: 'You break one off. It is hollow all the way up, and has nothing to say for itself.' },
          nest: { name: 'reed warbler’s nest', also: 'nest, bird nest, birds nest, little nest', cls: 'Prop', of: 'straw', size: [8, 8, 9], kg: 0.01, hidden: true, tags: 'keepsake',
            desc: 'A reed warbler’s nest, woven round three reed stems like a basket round its handles: grass, reed-down, a horsehair, and a cuckoo’s worth of patience. It was empty by August. It will be empty till May.',
            fine: 'one long gray horsehair, woven round and round the rim, off the carrier’s horse very likely' },
          mooring_post: { name: 'mooring post', also: 'post, punt post, stake', cls: 'Fixture', of: 'oak', size: [20, 20, 120], kg: 40,
            desc: 'A black oak post driven into the bank for tying up at, rubbed pale in a ring by forty years of painters. There is a knot round it now with a great many turns on it, done by somebody in a hurry who didn’t trust it.' },
          tower_far: { name: 'tower far off', also: 'tower, church tower, black tower, belfry', cls: 'View', of: 'stone', size: [600, 600, 2000], kg: 1000000,
            desc: [{ if: 'solved:weir', say: 'Out over the mud, the tower of St. Hask’s, quite near now that there is nothing between you and it but the old parish: black, square, with its feet dry for the first time in twenty-five years.' },
              'Far out over the ice, the tower of the drowned church: a black thing standing up out of the gray, with the moon on one side of it.'],
            far: 'a square black tower, and the belfry louvers, and nothing showing in them' },
          mud_slope: { name: 'slope of mud', also: 'mud slope, black mud, mud bank, dinner service, plates of ice', cls: 'Substance', of: 'mud', size: [500, 1000, 100], kg: 100000, if: 'solved:weir',
            desc: 'Where the channel was: a slope of black mud going down, with broken plates of ice laid all down it like a dropped dinner service, and the smell coming up off it of twenty-five years.',
            feel: 'cold, soft, and very pleased to have your hand' },
          bird_tracks: { name: 'bird tracks', also: 'tracks, prints, footprints, moorhen, moorhen tracks', cls: 'Substance', of: 'ice', size: [100, 300, 1], kg: 0, many: true,
            desc: 'A line of bird tracks along the frost at the edge, long-toed and careful, going out onto the ice and coming back at once. A moorhen, who has more sense than you.' },
          bank_path: { name: 'bank path', also: 'path, towpath, bank top', cls: 'Fixture', of: 'soil', size: [100, 2000, 100], kg: 50000,
            desc: 'The path along the top of the river bank, west to the weir, frozen into ridges where people have walked in the mud and the frost has kept their boot prints for them, like a clerk.' },
          withy: { name: 'withy', also: 'withies, willow wand, wand, marker', cls: 'Plant', of: 'wood', size: [2, 2, 200], kg: 0.2,
            desc: 'A willow withy stuck upright in the mud at the edge of the channel, with a rag tied to the top: Tobit’s mark for where the channel runs deep. The rag was red, once.',
            fixedText: 'It marks the channel, and somebody may need it tonight more than you do.' },
          bittern: { name: 'bittern', also: 'bird, heron, boom', cls: 'Creature', of: 'feather', size: [30, 30, 70], kg: 1.2,
            desc: 'You don’t see it. You see a reed that is a little thicker than the others, and browner, and that has an eye in it. Then it is a reed again.',
            sound: 'In winter a bittern says nothing at all. This one is saying it very well.', fixedText: 'There is nothing there but reeds. You are nearly sure.' }
        }
      },

      // ------------------------------------------------------------ the drowned road
      a_mere: {
        terrain: { like: 'marsh', ground: 'mud' },
        listen: [{ if: 'ch>=4', say: 'water coming back over the mud in a long whisper, and the punt pole going in and coming out' },
          'mud ticking as it freezes, ice settling somewhere with a sound like a door, and nothing else in the whole parish'],
        smell: 'silt, cold stone, and the inside of a well',
        things: {
          tower_door: { name: 'tower door', also: 'door, west door, doorway, arch, tower', cls: 'View', near: true, of: 'stone', size: [120, 60, 300], kg: 100000,
            desc: 'North, the tower of St. Hask’s, with its door at the foot of it standing open on the dark: a black arch, full of mud to the knee. The moon is on the stone above it. Birds have been writing on it for twenty-five years.',
            far: 'the black arch of the door, and the tower going up over it' },
          roof_ridge: { name: 'ridge tiles', also: 'ridge, roof ridge, tiles, cottage', cls: 'Fixture', of: 'clay', size: [800, 30, 30], kg: 2000,
            desc: 'The ridge of a cottage roof, standing out of the mud like the spine of something asleep: a row of red ridge tiles furred with weed, and a gap where the chimney pot was.',
            sound: 'You tap a tile. It rings, just, like a flowerpot.' },
          chimney: { name: 'brick chimney', also: 'chimney, chimney stack, stack, bricks', cls: 'Fixture', of: 'brick', size: [60, 60, 120], kg: 1500,
            desc: 'A short brick chimney standing up by itself out of the mud, with no house left to go with it. A heron has been using the top of it, and has left its opinion.' },
          gate_piers: { name: 'gate piers', also: 'piers, gateposts, garden gate, gate, garden wall', cls: 'Fixture', of: 'stone', size: [300, 40, 150], kg: 3000, many: true,
            desc: 'Two stone gate piers with a ball on top of each, and between them an iron gate rusted shut in its wall, as if somebody had shut it carefully behind them, and meant to be back.',
            verbs: { open: 'It has been shut for twenty-five years, and it is not going to open for you. You feel it would be rude to climb it.' } },
          gravestones: { name: 'gravestones', also: 'graves, headstones, tombstones, cherub', cls: 'Fixture', of: 'stone', size: [60, 15, 90], kg: 200, many: true,
            desc: 'Old gravestones standing up to their knees in silt, leaning every way, like men who have been drinking and are trying not to show it. The nearest has a cherub on it with its face worn off, and a skull underneath to be going on with.',
            text: 'HERE LYETH … WHO DEPARTED THIS LIFE … 17-something. The rest is silt.' },
          willow_shard: { name: 'willow-pattern shard', also: 'shard, china, broken china, blue china, willow pattern', cls: 'Prop', of: 'porcelain', size: [5, 4, 0.5], kg: 0.01, hidden: true, tags: 'keepsake',
            desc: 'A piece of a willow-pattern plate, blue and white, the size of a crown: half a bridge, one little man, and the tail of a bird. Somebody’s Sunday plate. The other little men are somewhere in the mud.' },
          silt_hollow: { name: 'hollow by the chimney', also: 'hollow, hearth, drowned hearth, hearthstone', cls: 'Fixture', of: 'stone', size: [100, 60, 10], kg: 500,
            desc: 'A hollow in the mud at the foot of the chimney where the water has scoured it out: the hearthstone of a kitchen, flat and black, with the iron bar still across it where the kettle hung.',
            found: { text: 'You crouch by the old hearth and feel about in the silt with your fingers, which you will regret. Something sharp and smooth: a piece of china, blue and white.', reveals: 'willow_shard', again: 'Only silt, very cold, and your fingers regretting it.' } },
          tobits_punt: { name: 'Tobit’s punt', also: 'punt, boat, pole, punt pole', cls: 'Fixture', of: 'wood', size: [110, 500, 40], kg: 150, if: 'ch>=4', owner: 'tobit',
            desc: 'Tobit’s punt, with lead nailed over the hole in her bow like a patch on a knee, lying in a foot of water that wasn’t there an hour ago. Tobit stands at the back of her and leans on the pole.' },
          moonlit_mud: { name: 'mud flats', also: 'flats, drowned parish, parish, old hask', cls: 'View', of: 'mud', size: [3000, 3000, 100], kg: 100000000,
            desc: 'All round you the old parish, lying out in the moonlight in its bones: lanes that are only a little darker than the mud, the stumps of fences, a roof, a wall, a stone, all the one color. Here and there a plate of ice rocks, very slowly, on something you can’t see.',
            far: 'mud, and moonlight, and the shapes of things that used to be a village' }
        }
      },

      // ------------------------------------------------------------ the drowned nave
      a_nave: {
        terrain: { like: 'church', floor: 'stone', over: 'slate' },
        listen: [{ if: 'ch>=4', say: 'water coming in at the door a little at a time, and four people breathing, and the bell saying nothing' },
          'water dripping from everywhere, in no rhythm at all, and the moon not making a sound'],
        smell: 'silt and wet oak, old candle grease, and water that has not seen the sky for twenty-five years',
        things: {
          candle_stand: { name: 'candle stand', also: 'candle-stand, candlestand, pricket, stand, candles', cls: 'Fixture', of: 'iron', size: [40, 40, 150], kg: 25,
            desc: 'A tall iron candle stand, bent double by the weight of the water and left kneeling in the silt, with the stubs of four candles still on its spikes. They were lit for evensong on a Sunday in 1868. Nobody has been back to put them out.',
            verbs: { light: 'You hold your light to one of the stubs. The wick is full of water, and hisses at you, and stays as it is.' } },
          fallen_slates: { name: 'fallen slates', also: 'slates, slate, roof slates', cls: 'Prop', of: 'slate', size: [35, 25, 1], kg: 1.2, many: true,
            desc: 'Slates come down through the roof, standing up out of the silt at angles, like the gravestones of something small. Through the holes they left, the moon.' },
          nave_window: { name: 'tall window', also: 'window, east window, tracery, glass', cls: 'Window', of: 'stone', size: [150, 30, 500], kg: 2000,
            desc: 'The tall window over the chancel, its glass gone and its stone tracery full of moon, so that it lies on the silt in pale pointed shapes like a window laid down on the floor to dry.',
            view: 'Through the empty tracery: the moon, and the ice on the mere beyond the walls, white as a tablecloth.' },
          pillars: { name: 'pillars', also: 'pillar, column, columns, arcade', cls: 'Fixture', of: 'stone', size: [60, 60, 500], kg: 5000, many: true,
            desc: 'Round stone pillars, green to the height of a man where the water stood, and clean above, with a sharp line between like a high-water mark in a bath. You can see, all the way down the nave, exactly how deep the flood was.' },
          black_water: { name: 'standing water', also: 'water, puddles, pools, flood water', cls: 'Substance', of: 'water', size: [1200, 600, 20], kg: 10000,
            desc: 'Black water standing between the heaps, an inch or two deep, with the moon in it in pieces. It doesn’t reflect your light so much as keep it.',
            verbs: { drink: 'Not in here. Not for anything.' } },
          ledger_stones: { name: 'ledger stones', also: 'floor slabs, slabs, brasses, memorials', cls: 'Readable', of: 'stone', size: [100, 200, 10], kg: 800, many: true,
            desc: 'Big flat gravestones let into the floor of the aisle, where the old families of Hask went under the church instead of beside it. The silt has filled in the letters, so that they stand out pale, like writing in flour.',
            text: 'Here lieth the body of a Churchwarden of this Parish, who left forty shillings a year for bread, to be given at the church door on New Year’s Day for ever. The rest of the letters have silt in them, and are keeping it.' },
          prayer_books: { name: 'prayer books', also: 'hymnals, hymn books, drift of books', cls: 'Readable', of: 'paper', size: [12, 3, 17], kg: 0.4, many: true,
            desc: 'A drift of prayer books and hymn books washed up against the pew heap, swollen to twice their size, the pages gone into solid blocks like bread. One is open. It has been open at the same place for twenty-five years.',
            text: 'Eternal Father, strong to save, whose arm hath bound the restless wave. The rest of the page is mud.' },
          gallery_rail: { name: 'singers’ gallery', also: 'gallery, west gallery, gallery front, choir gallery', cls: 'Fixture', of: 'oak', size: [600, 100, 50], kg: 800,
            desc: 'Over the west end, the front of the old singers’ gallery, where the band played for the hymns before anybody in Hask had heard of an organ. Its painted front still says in gold letters, O SING UNTO THE LORD, and it still has a fiddle bow wedged behind the rail, out of reach.' },
          chancel_steps: { name: 'chancel steps', also: 'steps, chancel, altar steps, rail', cls: 'Fixture', of: 'stone', size: [400, 100, 40], kg: 4000,
            desc: 'Three steps going up to the chancel, with the silt lying on them in tidy ledges like snow on a stair. A brass rail along the top has gone as green as a pea.' }
        }
      },

      // ------------------------------------------------------------ the belfry
      a_tower: {
        terrain: { like: 'tower', floor: 'wood' },
        listen: 'the wind, what there is of it, sawing at the louvers on one low note; jackdaws shifting overhead; and the two bells up there, not ringing, in a way you can hear',
        smell: 'feathers, old rope, bird lime and cold stone',
        things: {
          louvers: { name: 'louvers', also: 'louvres, slats, belfry window, openings', cls: 'Window', of: 'wood', size: [90, 20, 160], kg: 80, many: true,
            desc: 'The belfry windows, filled with wooden slats set slantwise to let the sound out and keep the rain from coming in. They are better at one than the other. Moonlight comes through them in stripes and lies across the floor like a ladder that has been knocked over.',
            view: 'Between the slats, in stripes: the whole white fen, the Bittern’s one red window a mile off, and the lanterns of the new chapel.' },
          bell_frame: { name: 'bell frame', also: 'frame, bell cage, cage, headstocks, tenor, great bell, wheels', cls: 'Fixture', of: 'oak', size: [300, 300, 250], kg: 2000,
            desc: 'Up in the dark over your head, the bell frame: black oak beams pinned with oak pegs, holding up the two bells that the flood left. The great one hangs mouth down in the shadows, the size of a copper. You don’t touch its rope. It is not a night for that.',
            verbs: { climb: 'You put a foot on the lowest beam, and think about the floor, which is soft with wet, and about the great bell, which weighs more than a horse. You get down.' } },
          jackdaws: { name: 'jackdaws', also: 'jackdaw, daws, birds', cls: 'Creature', of: 'feather', size: [20, 20, 35], kg: 0.25, many: true,
            desc: 'Jackdaws up in the bell frame, a dozen at least, sitting in a row along a beam with their shoulders up. Their eyes are pale gray, and every one of them has seen you, and is telling the others.',
            sound: 'Tchak. Tchak. A committee, deciding against you.' },
          feathers: { name: 'feathers', also: 'feather, down, litter, droppings, bird lime', cls: 'Substance', of: 'feather', size: [300, 300, 2], kg: 0.3, many: true,
            desc: 'Feathers everywhere on the soft boards, gray and black, and white streaks of bird lime down every beam, years deep. A belfry is a jackdaw’s idea of a well-run house.',
            smell: 'ammonia, sharp enough to water your eyes' },
          ledge: { name: 'window ledge', also: 'sill, stone ledge, jackdaws cache, cache, hoard', cls: 'Fixture', of: 'stone', size: [90, 30, 10], kg: 300,
            desc: 'A deep stone ledge under the louvers, where somebody once set a jug for the ringers’ beer and where the jackdaws have been setting things ever since.',
            found: { text: 'You run your fingers along the back of the ledge, into the jackdaws’ corner. Moss, a snail shell, a button, a twist of blue ribbon; and a brass thimble, bright as a new penny, that some bird went a long way to steal.', reveals: 'thimble', again: 'Moss, and a snail shell, and the rest of what the jackdaws thought was treasure. It isn’t.' } },
          thimble: { name: 'brass thimble', also: 'thimble', cls: 'Prop', of: 'brass', size: [1.5, 1.5, 2], kg: 0.005, hidden: true, tags: 'keepsake',
            desc: 'A brass thimble, pitted all over the crown and polished bright by a beak. Somebody in Hask looked for this for a week, once, and accused her sister.',
            fine: 'a little dent in the side, the shape of a jackdaw’s opinion' },
          stair_candle: { name: 'candle stub', also: 'stub, niche, candle end, tallow stub', cls: 'Light', of: 'wax', size: [4, 4, 6], kg: 0.05, lit: true, take: false,
            fixedText: 'It is stuck fast in its niche with its own grease, and it is the only thing up here that is trying.',
            desc: 'A stub of candle in a niche in the stair wall, burned down to a thumb, with a long tail of tallow hanging from the niche like an icicle. It lights four stairs and a patch of wall, and that is all it has ever promised.' },
          newel_stair: { name: 'spiral stair', also: 'stair, stairs, steps, newel, stone stair', cls: 'Fixture', of: 'stone', size: [150, 150, 1000], kg: 50000,
            desc: 'The stone stair winding down into the dark of the tower, every step worn into a dish in the middle, and wet, and slick with weed the last twelve steps down, where the water stood until tonight.' },
          floorboards: { name: 'floorboards', also: 'planks, trapdoor, soft planks', cls: 'Fixture', of: 'wood', size: [400, 400, 5], kg: 500,
            desc: 'The ringing floor: oak boards gone soft with wet, that give a little under your weight and think about it. In the middle is a trapdoor with an iron ring, bolted, for getting bells up and down. Nobody has opened it since the water came.' }
        }
      },

      // ================================================================ FENNICK ROCK, 1936
      // ------------------------------------------------------------ the kitchen
      b_kitchen: {
        terrain: { like: 'kitchen', floor: 'stone', walls: 'plaster', over: 'wood' },
        listen: [{ if: 'ch>=3', say: 'the range ticking, the kettle thinking about it, and outside, for the first time tonight, no rain' },
          'rain thrown at the window in handfuls, the range ticking, and far overhead the clockwork letting its weight down an inch at a time'],
        smell: 'wet oilskin, coal, cocoa, and the kerosene that gets into everything on a light',
        things: {
          black_range: { name: 'black range', also: 'stove, oven, hob, firebox, fender', cls: 'Fixture', of: 'iron', size: [120, 60, 90], kg: 400,
            desc: 'The black range, blacked every Saturday and not out since 1911, when a principal keeper let it out and was moved to a light with no range at all. Its brass rail is hung with a tea towel and a sock.',
            feel: 'heat, coming off the oven door in a slab', smell: 'hot iron and black lead' },
          kettle: { name: 'kettle', also: 'big kettle, tin kettle', is: 'kettle', of: 'tin', size: [25, 25, 25], kg: 2, fill: 'water, not quite boiling',
            desc: 'A big tin kettle at the back of the hob, where it lives. On a light the kettle is never empty and never quite boils; it’s a sort of second lamp.',
            sound: 'It mutters to itself about the weather.',
            verbs: { wear: 'It takes its time. You look out of the window until it’s finished thinking, and then there are two cups. Mr. Tregar’s goes on the stairs.', use: 'It takes its time. You look out of the window until it’s finished thinking, and then there are two cups. Mr. Tregar’s goes on the stairs.', light: 'It takes its time. You look out of the window until it’s finished thinking, and then there are two cups. Mr. Tregar’s goes on the stairs.' } },
          airer: { name: 'clothes airer', also: 'airer, drying rack, pulley, wet things', cls: 'Fixture', of: 'wood', size: [150, 40, 10], kg: 6,
            desc: 'A wooden airer on a pulley over the range, hung with oilskins, two pairs of socks and a flannel shirt, all of them steaming gently and dripping on the hob, which hisses back.',
            smell: 'wet wool and hot oilskin: a smell like a dog that has been to sea' },
          windsor_chair: { name: 'Windsor chair', also: 'chair, windsor, armchair, cushion', is: 'armchair', of: 'wood', size: [55, 50, 100], kg: 7, proper: false,
            desc: 'The Windsor chair by the range, with a cushion worn to the shape of Mr. Tregar. Nobody else sits in it. Nobody has said so.',
            verbs: { sit: 'You sit in it. It is surprisingly uncomfortable, in the exact shape of somebody else.' } },
          dresser: { name: 'dresser', also: 'kitchen dresser, shelves, plate rack', cls: 'Furniture', of: 'pine', size: [150, 45, 190], kg: 70,
            desc: 'A pine dresser with the Board’s crockery on it in rows, as neat as a tide table, and a china dog at the end looking as if it had been let down by somebody.' },
          board_cups: { name: 'white cups', also: 'cups, cup, mugs, crockery, blue line', is: 'cup', of: 'ceramic', size: [9, 9, 8], kg: 0.25, many: true,
            desc: 'White cups with the Board’s blue line round them, a dozen hanging from their hooks. There is one with a pink rose on it, right at the back, that came from somebody’s mother. That’s the good one.',
            fine: 'the Board’s mark on the bottom of each: a little lighthouse, and B.L.' },
          china_dog: { name: 'china dog', also: 'dog, staffordshire dog, spaniel, ornament', cls: 'Prop', of: 'porcelain', size: [12, 8, 22], kg: 0.6,
            desc: 'A china spaniel on the end of the dresser, white, with a gold chain and a look of great disappointment. The gold has been rubbed off its head by generations of keepers, for luck, or for something to do.',
            behind: { text: 'You look behind the china dog. Wedged against the wall, where a principal keeper would never look: a twist of black tobacco in a screw of the Saltby Gazette.', reveals: 'tobacco', again: 'Only the wall, and the dog’s opinion of you.' } },
          tobacco: { name: 'twist of tobacco', also: 'tobacco, baccy, twist, shag, screw of paper', cls: 'Prop', of: 'tobacco', size: [6, 2, 2], kg: 0.02, hidden: true, tags: 'tobacco', owner: 'amos',
            desc: 'A twist of black shag, hidden behind the dog for Mr. Tregar’s own good by somebody who had his interests at heart. He has been looking for it since Tuesday. He has been looking everywhere but here.',
            smell: 'tar and treacle' },
          oil_lamp: { name: 'oil lamp', also: 'oil lamp, brass lamp, duplex', cls: 'Light', of: 'brass', size: [20, 20, 45], kg: 2, lit: true, take: false,
            fixedText: 'It is the kitchen’s one lamp, and on a light you don’t walk off with a lamp without saying so, in writing.',
            desc: 'A brass oil lamp on the dresser with a white glass shade, trimmed so well it doesn’t smoke at all. You trimmed it. Somebody will check.' },
          slate: { name: 'kitchen slate', also: 'slate, watch slate, chalk, watches', cls: 'Readable', of: 'slate', size: [30, 1, 22], kg: 0.6, take: false,
            fixedText: 'It is screwed to the wall by the yard door, so that nobody can say they didn’t see it.',
            desc: 'A slate screwed to the wall by the yard door, for the watches and whatever else wants saying. Mr. Tregar writes on it in capitals, as if he were carving.',
            text: 'WATCHES 31st. TREGAR 8–1. KEEPER 1–5. TREGAR 5–8. And under that: COCOA, ask. And under that, in another chalk: LOCK SHED — TENDER CREW. And right at the bottom, very small: SOOT HAS HAD HIS.' },
          slate_pencil: { name: 'pencil on a string', also: 'pencil, stub, carpenters pencil', is: 'pencil', of: 'wood', size: [12, 1, 1], kg: 0.006,
            desc: 'A flat carpenter’s pencil on a string by the slate, for when chalk won’t do. The string has been tied and retied so often it’s mostly knot. You slip it off the nail.' },
          soot: { name: 'Soot', also: 'cat, black cat, station cat, puss', is: 'cat', of: 'fur', size: [25, 50, 30], kg: 4.5, proper: true,
            desc: 'Soot, the station cat, asleep on the fender in a shape like a loaf, with one eye open for the cocoa. He came out eleven years ago in a herring box and has run the station since.',
            pet: 'Soot allows it, and stretches one paw toward the range, as if to say that is where he would like you to stand.',
            sound: 'He purrs like the clockwork upstairs, a little faster.' },
          sink_window: { name: 'sink window', also: 'window, sink, pump, kitchen window', cls: 'Window', of: 'glass', size: [80, 10, 80], kg: 20,
            desc: 'A stone sink with a hand pump, and over it the kitchen window, small and deep in the granite, with the rain going at it in handfuls.',
            view: [{ if: 'ch>=3', say: 'Stars, and the wet yard shining under them, and the light going round. The rain has gone through.' }, 'Rain, and then the light coming round and showing you the rain, and then the dark again.'] },
        }
      },

      // ------------------------------------------------------------ the engine room
      b_engine: {
        terrain: { like: 'workshop', floor: 'stone', walls: 'stone', over: 'wood' },
        listen: [{ if: 'ch>=2', say: 'the engines ticking as they cool, Mr. Strake humming under his breath, and the rain on the roof' },
          'rain on the roof, the engines ticking, and Mr. Strake whispering figures to himself'],
        smell: 'hot oil, kerosene, warm iron and black cobbler’s wax',
        things: {
          fog_engines: { name: 'two green engines', also: 'oil engines, motors, flywheel, flywheels, green engines', cls: 'Machine', of: 'iron', size: [200, 100, 150], kg: 2000, many: true,
            desc: 'Two oil engines painted Board green, shoulder to shoulder, with brass oilers and flywheels as high as your chest. They drive the compressors for the fog signal, and they have had nothing to do since October but be polished.',
            feel: 'warm iron, and under your palm the last of a tick', sound: 'Tick. Tick. Tick. Cooling, like a horse after a race.' },
          receivers: { name: 'air tanks', also: 'receivers, air receivers, cylinders, tanks', cls: 'Fixture', of: 'steel', size: [80, 80, 250], kg: 800, many: true,
            desc: 'Two air receivers up against the wall, round-topped, as high as the roof, with a pressure gauge on each like a face. Both faces say nothing in particular.' },
          workbench: { name: 'bench', also: 'workbench, work bench, bench top', is: 'workbench', of: 'oak', size: [200, 70, 90], kg: 60,
            desc: 'A long oak bench under the window, scarred by forty years of keepers doing things to metal. Mr. Strake has covered it with his rubbings and is sitting at the end of it like a man at a banquet.' },
          vise: { name: 'vise', also: 'vice, bench vise, jaws', cls: 'Tool', of: 'iron', size: [20, 15, 20], kg: 12, take: false,
            fixedText: 'It is bolted through the bench, and the bench is bolted to Fennick.',
            desc: 'A heavy iron vise on the end of the bench. In its jaws, forgotten, a wooden clothes peg.' },
          spares_chest: { name: 'spares chest', also: 'chest, spares, tool chest', cls: 'Container', of: 'pine', size: [90, 50, 50], kg: 30, lid: true, take: false,
            fixedText: 'It is full of iron, and so heavy that the last man who tried to shift it is at the North Stack now, and walks with a lean.',
            desc: 'A pine chest by the door, stenciled SPARES — FOG, with the lid propped on a wrench. Inside: washers, gaskets, a spare flywheel key, cotton waste, and the particular mess of a box that every keeper has meant to sort.',
            found: { text: 'You go down through the spares, past the washers and the gaskets, to the bottom. Stuck in the grease in a corner is a cigarette card, face down.', reveals: 'card', again: 'Washers, and grease, and a wrench nobody has missed.' } },
          card: { name: 'cigarette card', also: 'card, picture card, number thirty-seven', cls: 'Readable', of: 'card', size: [7, 4, 0.05], kg: 0.001, hidden: true, tags: 'paper keepsake',
            desc: 'A cigarette card, a little greasy: No. 37 of a set of fifty, LIGHTHOUSES OF OUR COASTS. On the front, a very handsome Fennick Rock in a very blue sea, with the sun out, which you have not yet seen.',
            text: 'No. 37. FENNICK ROCK. A granite tower of 1852, six miles from the mainland, showing a white flash every fifteen seconds. The keepers are said to be a cheerful race, much given to fancy-work in the long evenings.' },
          cotton_waste: { name: 'cotton waste', also: 'waste, rags, cotton, wiping rags', cls: 'Substance', of: 'cotton', size: [30, 30, 20], kg: 0.3,
            desc: 'A heap of cotton waste on the bench, gone black at one end with oil and at the other with Mr. Strake’s wax, which is a different black and worse.' },
          magnifying_glass: { name: 'magnifying glass', also: 'glass, lens, magnifier, strakes glass', is: 'magnifying glass', owner: 'strake', take: false,
            fixedText: 'Mr. Strake puts a waxy hand over it without looking up. Sh.',
            desc: 'Mr. Strake’s magnifying glass, in a horn handle, with a thumbprint of black wax on the lens that he looks through quite happily.' },
          engine_window: { name: 'window', also: 'engine room window, window glass', cls: 'Window', of: 'glass', size: [80, 10, 80], kg: 20,
            desc: 'A small deep window over the bench, black, with rain running down it in ropes.',
            view: [{ if: 'ch>=3', say: 'Stars. After all that.' }, 'Rain, lit white every fifteen seconds, and then black again.'] },
          thermos: { name: 'thermos flask', also: 'thermos, flask, vacuum flask', is: 'bottle', of: 'tin', size: [8, 8, 30], kg: 0.8, owner: 'strake', fill: 'beef tea, lukewarm',
            desc: 'Mr. Strake’s thermos flask, tartan, with the cup for a lid. He brought it from Saltby full of beef tea and has been making it last like a miser.',
            verbs: { drink: 'You pour an inch into the cup. Beef tea, lukewarm, with a taste of tartan.' } }
        }
      },

      // ------------------------------------------------------------ the yard
      b_yard: {
        terrain: { like: 'yard', ground: 'stone' },
        listen: [{ if: 'ch>=3', say: 'water running off everything, the sea going down a note, and the clockwork faint at the top of the tower' },
          'rain on the flags and the wind in the tank’s rain pipe, and the sea on all sides, meaning it'],
        smell: 'rain, coal, salt and wet granite',
        things: {
          flagstones: { name: 'flagstones', also: 'flags, paving, flag, yard stones', cls: 'Fixture', of: 'granite', size: [1000, 1000, 10], kg: 50000, many: true,
            desc: 'Granite flags, worn hollow down the middle where the path goes from the kitchen to the tower door, and shining wet, so that each flash of the light goes across the whole yard like a wave.' },
          white_tower: { name: 'white tower', also: 'lighthouse, tower wall, granite tower, lantern', cls: 'View', near: true, of: 'granite', size: [600, 600, 3000], kg: 5000000,
            desc: 'The tower, going straight up out of the yard into the dark: white granite, a hundred feet of it, with the lantern at the top turning its one long arm. From the foot of it you have to lean back to see, and the rain comes straight into your eyes.',
            far: 'white stone, and the lantern, and the long beam going round' },
          beam: { name: 'sweep of the light', also: 'sweep, flash, arm, the flash, lighthouse beam', cls: 'View', of: 'light', size: [100, 10000, 100], kg: 0,
            desc: [{ if: 'ch>=3', say: 'The beam going round, a long white arm with nothing in its way now, touching the sea six miles off, and the mainland, and the low cloud over Saltby, and coming back.' },
              'Every fifteen seconds the beam comes round over your head, a long arm full of rain, and for half a breath you can see the whole yard, and the sea behind the wall standing up white.'],
            verbs: { count: 'You count. Fifteen, and it comes round. Fifteen. It has been coming round since 1852 and hasn’t lost count once.' } },
          tank: { name: 'rain tank', also: 'tank, water tank, cistern, rain pipe', cls: 'Container', of: 'iron', size: [200, 150, 180], kg: 800, take: false, lid: true,
            fixedText: 'It holds a winter’s rain, and it is bolted down against the one winter that tried to take it.',
            desc: 'An iron tank on stone feet, where the roofs drain, holding the station’s drinking water and most of tonight’s sky. It’s brimming. It booms when you knock it, and so it should.',
            sound: 'A deep, full boom, like a drum that’s had dinner.' },
          coal_house: { name: 'coal house', also: 'coal shed, coal store, bunker, coal', cls: 'Fixture', of: 'granite', size: [300, 250, 220], kg: 20000,
            desc: 'A low granite coal house against the yard wall with a door of tarred boards. Inside, coal for the winter in a black hill, and a shovel, and the things nobody wanted in the kitchen.',
            found: { text: 'You duck into the coal house and feel along the shelf over the door, where the things nobody wanted in the kitchen are. Behind a tin of putty, furred with coal dust: a bottle with a ship in it. Half a ship.', reveals: 'ship_bottle', again: 'Putty, a broken lamp glass, and coal dust, in all of which nobody has any interest.' } },
          ship_bottle: { name: 'ship in a bottle', also: 'bottle, ship, model ship, half a ship', cls: 'Prop', of: 'glass', size: [8, 25, 8], kg: 0.4, hidden: true, tags: 'keepsake',
            desc: 'A ship in a bottle, not finished: the hull glued down on a sea of blue putty, and the masts lying flat on deck with their threads coming out of the neck, waiting for somebody to pull them up. Somebody never did. It has a pencil date on the cork: 1913.',
            fine: 'the rigging done thread by thread, and the name on the stern in letters the size of fleas: PATIENCE' },
          fog_horn: { name: 'fog trumpets', also: 'trumpets, horns, fog horn, foghorn, fog signal, siren', cls: 'Fixture', of: 'iron', size: [60, 150, 60], kg: 300, many: true,
            desc: 'Two great iron trumpets on the seaward wall, pointing out into the dark with their mouths open, like a pair of lions with nothing to say. On a foggy night they bellow every half minute and the cups walk along the dresser.' },
          yard_wall: { name: 'yard wall', also: 'parapet, sea wall, coping', cls: 'Fixture', of: 'granite', size: [2000, 100, 150], kg: 100000,
            desc: 'The wall round the yard, chest high and as thick as a bed, with the sea going off white on the other side of it every few seconds and a taste of salt coming over the top.',
            verbs: { climb: 'You look over it instead. That is what it is for.' } },
          washing_line: { name: 'washing line', also: 'line, clothesline, clothes line, shirt, pegs', cls: 'Fixture', of: 'rope', size: [800, 1, 1], kg: 0.5,
            desc: 'A washing line from the coal house to the tower door, with one shirt still on it, forgotten this morning. It has been rained on since noon and blown straight out like a flag, and it will be the cleanest shirt on the rock.' },
          drain: { name: 'drain', also: 'grating, gully grate, gutter, runnel', cls: 'Fixture', of: 'iron', size: [30, 30, 5], kg: 15,
            desc: 'An iron grating in the low corner of the yard, gulping. Everything on Fennick that falls ends up here, and most of it goes straight back to the sea, which is where it came from.',
            sound: 'A long, satisfied gulp, over and over.' }
        }
      },

      // ------------------------------------------------------------ the stair foot
      b_stair: {
        terrain: { like: 'tower', floor: 'stone', walls: 'granite' },
        listen: 'the clockwork working overhead, tick and drag, and the rain outside the door, and the tanks giving a small hollow knock now and then as the kerosene settles',
        smell: 'kerosene, strong enough to see, and wet granite, and oilskin',
        things: {
          oil_tanks: { name: 'kerosene tanks', also: 'tanks, oil tanks, tank, kerosene', cls: 'Container', of: 'iron', size: [80, 80, 150], kg: 600, many: true, take: false, lid: true,
            fixedText: 'They hold the winter’s oil, and they are chained to the wall, for the one night when the sea came in at the tower door.',
            desc: 'Two iron tanks of kerosene on a wooden stage, painted red with the Board’s numbers on them, holding the winter’s oil for the light.',
            smell: 'kerosene: a smell you stop noticing after a week and dream of after a month' },
          brass_taps: { name: 'brass taps', also: 'taps, tap, spigots, cocks', cls: 'Fixture', of: 'brass', size: [5, 10, 10], kg: 0.5, many: true,
            desc: 'A brass tap on each tank, polished till it looks like gold and dripping very slowly into a drip tray, one drop in a minute. Over a year that is a great deal of kerosene, and the Board has opinions.',
            verbs: { open: 'You turn a tap a quarter, and kerosene comes out in a thin gold string. You turn it back before anybody has to write that down.' } },
          drip_tray: { name: 'drip tray', also: 'tray, tin tray, drips', cls: 'Container', of: 'tin', size: [40, 30, 3], kg: 0.5, fill: 'a skin of kerosene',
            desc: 'A tin tray under the taps with a skin of kerosene in it, a dead moth, and a washer that everybody has taken for a sixpence at least once.' },
          sand_bucket: { name: 'sand bucket', also: 'bucket, fire bucket, red bucket, sand', is: 'bucket', of: 'tin', size: [30, 30, 35], kg: 8,
            desc: 'A red fire bucket of dry sand by the tanks, with FIRE on it in white in case anybody mistook it for something else in an emergency. There’s a cigarette end in the sand, standing up like a flag.',
            feel: 'sand, dry and cold, and heavier than you thought' },
          iron_stair: { name: 'iron stair', also: 'spiral stair, spiral, treads, newel, handrail', cls: 'Fixture', of: 'iron', size: [200, 200, 3000], kg: 5000,
            desc: 'The iron stair going up and round the inside of the tower, a hundred and twelve steps, every one with a pattern of little diamonds cast into it so that your boot doesn’t slip, and every one counted by somebody at some time in the night.',
            verbs: { count: 'A hundred and twelve, to the watch room. Everybody on a light knows the number of the stair, and nobody ever says it.' } },
          weight_tube: { name: 'weight tube', also: 'tube, weight pipe, pipe, casing', cls: 'Fixture', of: 'iron', size: [30, 30, 3000], kg: 800,
            desc: 'An iron tube going straight up the middle of the stair well, the way the clockwork’s weight comes down. If you put your ear to it you can hear the weight coming, a long way up, slow as a thought.',
            sound: 'A slow iron whisper, somewhere high up, coming down.' },
          sea_boots: { name: 'sea boots', also: 'boots, wellingtons, gum boots, sea boot', is: 'boots', of: 'rubber', size: [30, 15, 45], kg: 2.5, many: true,
            desc: 'A row of sea boots under the hooks, in pairs, upside down on pegs so the wet runs out. One pair is a good deal bigger than the rest and has been patched with a bicycle repair kit.',
            found: { text: 'You put your hand down each boot in turn, which you would not do at home. In the toe of the big pair: a folded square of paper.', reveals: 'boot_note', again: 'Rubber, damp, and the smell of feet that have been at sea.' } },
          boot_note: { name: 'folded square', also: 'square of paper, boot message, folded paper', cls: 'Readable', of: 'paper', size: [8, 8, 0.1], kg: 0.001, hidden: true, tags: 'paper',
            desc: 'A square of paper folded in four, a little damp, written in pencil in capitals you know from the slate.',
            text: 'THESE BOOTS ARE NOT YOURS. A. T.' },
          doormat: { name: 'doormat', also: 'mat, coconut mat, door mat', is: 'rug', of: 'straw', size: [80, 50, 2], kg: 2,
            desc: 'A coconut mat inside the tower door, soaked, and worn through in the middle to the exact size of a keeper’s boot.' },
          oil_can: { name: 'measure can', also: 'measure, gallon can, filler, can of kerosene', cls: 'Container', of: 'tin', size: [20, 15, 30], kg: 1.5, fill: 'a cup of kerosene',
            desc: 'A tin gallon measure with a long spout, for carrying kerosene up to the lantern. It has a dent for every keeper who ever dropped it on the stair, and it’s been dropped on the stair a good deal.' }
        }
      },

      // ------------------------------------------------------------ the watch room
      b_watch: {
        terrain: { like: 'tower', floor: 'wood', walls: 'granite', over: 'iron', windows: true },
        listen: 'the clockwork, tick and drag, tick and drag; the rain going round the windows; and Mr. Tregar breathing through his nose, which is how he listens',
        smell: 'kerosene, brass polish, pipe smoke, and the warm iron smell of the clockwork',
        things: {
          green_lamp: { name: 'green-shaded lamp', also: 'green shade, reading lamp, desk light', cls: 'Light', of: 'brass', size: [20, 20, 40], kg: 2, lit: true, take: false,
            fixedText: 'It lights the log, and the log is the Board’s, and so, in a sense, is the lamp. Mr. Tregar watches your hand.',
            desc: 'A brass lamp with a green glass shade over the log, making a green pool on the page and leaving the rest of the room to the light upstairs, which is busy.' },
          barometer: { name: 'barometer', also: 'glass, aneroid, needle', is: 'barometer', take: false,
            fixedText: 'It’s screwed to the wall, and Mr. Tregar taps it at four, and at eight, and at midnight, and would know.',
            desc: [{ if: 'ch>=3', say: 'A brass aneroid barometer on the wall. The needle has jumped up past CHANGE toward FAIR, so fast that the little brass pointer Mr. Tregar set at eight is left behind, looking foolish.' },
              'A brass aneroid barometer on the wall, its needle down in RAIN and trembling there, with the setting pointer Mr. Tregar moved at eight standing beside it like a witness.'] },
          folding_cot: { name: 'folding cot', also: 'cot, camp bed, bunk, blanket', is: 'bed', of: 'canvas', size: [70, 190, 40], kg: 9,
            desc: 'A canvas cot folded down by the wall, with an army blanket squared off on it, for the keeper of the watch to not lie down on. Nobody has ever been caught lying on it, and the canvas has a dent the shape of a principal keeper.',
            under: { text: 'You look under the cot. A pair of slippers, gone hard, and lying open on its face, a sixpenny Western with a lurid cover, the last page torn out for a spill.', reveals: 'western', again: 'The slippers, and the dust, and the shape where the book was.' } },
          western: { name: 'sixpenny Western', also: 'western, paperback, book, novel, cowboy book', cls: 'Readable', of: 'paper', size: [11, 2, 17], kg: 0.15, hidden: true, tags: 'book',
            desc: 'A paperback Western with a cowboy on the cover holding a smoking gun and a lady at the same time: GUNS OF THE LONELY MESA. The last page has been torn out to light a pipe with.',
            text: '“Reckon that’s the end of it, Slim,” said the stranger, and he turned his horse toward the — and there the page is torn away. Mr. Tregar will never know either.' },
          storm_windows: { name: 'storm windows', also: 'windows, panes, storm panes, glazing', cls: 'Window', of: 'glass', size: [100, 10, 100], kg: 40, many: true,
            desc: 'Windows all the way round, in heavy brass frames, with the rain running up them as much as down. Every fifteen seconds the beam goes past outside and lights the water on the glass like a thousand small lamps.',
            view: [{ if: 'ch>=3', say: 'The whole sea, under stars, black and silver, going out to Saltby; and the gully, a black cut in the rock below, with two small lamps at the head of it.' }, 'Rain, and dark, and the beam going through the rain like a hand through a curtain.'] },
          stool: { name: 'stool', also: 'watch stool, high stool, tall stool', is: 'stool', of: 'oak', size: [35, 35, 75], kg: 4, owner: 'amos', take: false,
            fixedText: 'Mr. Tregar is on it.',
            desc: 'A tall oak stool by the desk, for keeping a watch on. It is high enough that you can’t go to sleep on it without falling off, which is the whole of its design.' },
          walking_stick: { name: 'walking stick', also: 'stick, cane, ash stick', cls: 'Tool', of: 'wood', size: [3, 3, 90], kg: 0.5, owner: 'amos', take: false,
            fixedText: 'Mr. Tregar puts a hand on it without looking, the way a man puts his hand on a dog.',
            desc: 'An ash stick hooked over the desk, with a rubber ferrule and a brass band. Mr. Tregar has used it since October, and hasn’t got used to it, and won’t.' },
          station_pen: { name: 'station pen', also: 'pen, dip pen, steel nib, nib', is: 'pen', of: 'wood', size: [18, 1, 1], kg: 0.01,
            desc: 'A wooden dip pen with a steel nib, lying in the groove of the inkstand. It writes the fair log in the Board’s ink, and has never written anything it would be ashamed of.' },
          telescope: { name: 'brass telescope', also: 'telescope, spyglass, glass on brackets', is: 'telescope', of: 'brass', size: [8, 80, 8], kg: 2, take: false,
            fixedText: 'It sits on its brackets, and has done since before the war, and gets taken down only by the principal keeper, for ships.',
            desc: 'A long brass telescope on two brackets over the seaward window, with a leather cap on the big end against the salt.',
            verbs: { use: 'You take the cap off and look through it. Rain, very close and very large. You put the cap back.' } },
          list_of_lights: { name: 'List of Lights', also: 'list, admiralty list, book of lights, blue book', cls: 'Readable', of: 'paper', size: [15, 3, 24], kg: 0.6, proper: true,
            desc: 'The Board’s List of Lights for the district, in a blue cloth cover: every light on this coast and the next, with its character and its height. Mr. Tregar has drawn a small star by Fennick, as though somebody might forget.',
            text: 'FENNICK ROCK. Fl. W. 15 sec. 102 ft. Vis. 19 miles. Fog signal: Diaphone, 2 blasts every 60 sec. And over the page, further north, in the Board’s small print: SKARTH. Fl. (2) W. 20 sec. Fog bell: none.' },
        }
      },

      // ------------------------------------------------------------ the landing
      b_landing: {
        terrain: { like: 'jetty', ground: 'stone' },
        listen: [{ if: 'ch>=3', say: 'the swell lifting and dropping against the steps, slower now, and the tender’s lines creaking, and a gull complaining' },
          'the sea coming up the steps and going down them again, and rain, and the tender’s lines creaking as she rides'],
        smell: 'weed, spray, tar and wet rope',
        things: {
          hand_crane: { name: 'hand crane', also: 'crane, derrick, davit, jib', cls: 'Machine', of: 'iron', size: [100, 100, 400], kg: 1200,
            desc: 'A cast-iron hand crane on the landing shelf, with a jib as long as a cart and a handle on each side, for swinging stores up from the boat. It has the Board’s name cast on its side and the year, 1853, as if it were proud of having come.',
            verbs: { use: 'You take a turn on the handle. The jib swings an inch toward the sea and thinks better of it.' } },
          green_steps: { name: 'green steps', also: 'landing steps, flight, stairs down', cls: 'Fixture', of: 'granite', size: [150, 600, 300], kg: 50000,
            desc: 'A flight of granite steps going down into white water, green with weed from the fourth step down, and the sea coming up over them and going back, every time as if it had forgotten something.',
            verbs: { climb: 'You go down two steps and the sea comes up three. You come back.' } },
          lifebuoy: { name: 'lifebuoy', also: 'life buoy, life ring, ring, buoy', cls: 'Prop', of: 'cork', size: [75, 75, 12], kg: 6, take: false,
            fixedText: 'It hangs on its bracket for somebody who will need it more than you, and on a night like this that is not a figure of speech.',
            desc: 'A cork lifebuoy in red and white canvas on its bracket by the crane, with FENNICK ROCK L.H. painted round it and a line coiled on a hook below.',
            behind: { text: 'You lift the lifebuoy on its bracket and look behind it. In a crack of the granite, pushed well in, somebody has left a penny: old, worn smooth, and put there on purpose.', reveals: 'penny', again: 'The crack in the granite, and the place where the penny was.' } },
          penny: { name: 'worn penny', also: 'penny, coin, old penny, copper', is: 'coin', of: 'copper', size: [3, 3, 0.2], kg: 0.01, hidden: true, tags: 'coin keepsake',
            desc: 'A penny so worn that the old Queen on it is only a lump under a veil. Keepers put a coin behind the buoy for the sea, the way other people throw one in a well. It doesn’t seem to have done any harm.' },
          mooring_rings: { name: 'mooring rings', also: 'iron rings, ring bolts, bollards', cls: 'Fixture', of: 'iron', size: [20, 20, 20], kg: 30, many: true,
            desc: 'Iron rings leaded into the rock along the edge of the shelf, rusted to the color of a fox, with the tender’s lines made fast to two of them.' },
          tender_lines: { name: 'tender’s lines', also: 'lines, warps, mooring lines, hawsers', cls: 'Fixture', of: 'rope', size: [3, 3, 3000], kg: 40, many: true,
            desc: 'Two heavy lines going out from the rings to the tender, lifting out of the sea dripping as she rides back, and dropping into it again as she comes. Somebody has made them fast with knots that would hold a church.' },
          white_water: { name: 'white water', also: 'sea, surf, swell, breakers, spray', cls: 'Substance', of: 'seawater', size: [5000, 5000, 300], kg: 1000000000,
            desc: [{ if: 'ch>=3', say: 'The sea, black and silver, still big but getting over it, coming up the steps in long slow breaths.' },
              'The sea, black and white, coming up the steps and going off in a smother of spray, every wave a little different and every one exactly the same.'],
            verbs: { drink: 'You get a mouthful of spray without asking. That is enough.', swim: 'Six miles to Saltby, in December, in this. You would get as far as the fourth step.' } },
          boathouse_doors: { name: 'red doors', also: 'boathouse doors, red boathouse, boathouse', cls: 'View', near: true, of: 'wood', size: [400, 20, 350], kg: 800, many: true,
            desc: 'West, the boathouse, with its two red doors shut on the slip and rain streaming down them. They breathe in and out on their bolts with the swell, like something asleep inside.' },
          weed: { name: 'weed', also: 'seaweed, wrack, kelp, bladder wrack', cls: 'Plant', of: 'leaf', size: [100, 100, 10], kg: 2, many: true,
            desc: 'Bladder wrack on the lower steps, brown and slick and popping underfoot, and long ribbons of kelp wrapped round the crane’s foot where the last big sea left them.',
            smell: 'the inside of a shell, and iodine' }
        }
      },

      // ------------------------------------------------------------ the boathouse
      b_boathouse: {
        terrain: { like: 'barn', floor: 'stone', walls: 'granite', over: 'wood' },
        listen: 'the big doors breathing in and out on their bolts, the sea under the slip, and rain on the roof like gravel',
        smell: 'tar, net, new rope, grease and the sea',
        things: {
          slip_winch: { name: 'hand winch', also: 'drum, winch handle, capstan', cls: 'Machine', of: 'iron', size: [100, 80, 110], kg: 400,
            desc: 'A hand winch at the head of the slip, with a drum as big as a barrel and a wire going down the slip to the boat, and two handles that take two men, or one keeper and an argument.',
            verbs: { use: 'You take a turn on the handle. The drum creaks, and the wire tightens, and the boat thinks about it. You let it be.' } },
          coble: { name: 'station boat', also: 'coble, boat, rowing boat, station coble', cls: 'Fixture', of: 'wood', size: [170, 600, 90], kg: 500,
            desc: 'The station’s own boat, a clinker-built coble painted blue inside and white out, sitting on the slip in her cradle with her oars shipped, as if she were waiting to be asked.' },
          net_heap: { name: 'heap of net', also: 'net, nets, netting, fishing net', is: 'net', of: 'rope', size: [200, 200, 100], kg: 30,
            desc: 'A mountain of old herring net in the corner, tarred brown, that every keeper means to do something with. It is mostly holes now, held together by habit.',
            found: { text: 'You dig down into the net with both arms. Right at the bottom, cold and heavy in a nest of knots: a glass float, green, as round as a cannon ball.', reveals: 'glass_float', again: 'Net, and knots, and tar on your sleeves to the elbow.' } },
          glass_float: { name: 'glass float', also: 'float, glass ball, green float', cls: 'Prop', of: 'glass', size: [20, 20, 20], kg: 1.2, hidden: true, tags: 'glass keepsake',
            desc: 'A fisherman’s float of green glass, as big as a head, with a bubble caught in the glass on one side like a fish’s breath. It has come from a long way north, by the look of it, and got tangled in the wrong net.',
            fine: 'a maker’s mark pressed into the seal, and a crust of salt round it like sugar' },
          oars: { name: 'oars', also: 'oar, sweeps, spare oars', cls: 'Tool', of: 'wood', size: [10, 10, 350], kg: 5, many: true, take: false,
            fixedText: 'They are up on the beams, out of the way, and getting them down is a two-man job with a lot of language in it.',
            desc: 'Four long oars laid across the beams overhead, with leather at the looms and the blades painted white, and the names of the keepers who mended them penciled on the shafts.' },
          gaff: { name: 'gaff', also: 'long gaff, pike, boat pole', cls: 'Tool', of: 'wood', size: [5, 5, 350], kg: 3, take: false,
            fixedText: 'It is up on the beams with the oars, and the beams are high.',
            desc: 'A long ash pole with an iron hook and spike on the end, up with the oars, for fending off, and catching things, and reaching into places where a keeper’s arm would not be wise.' },
          floats: { name: 'cork floats', also: 'corks, string of corks', cls: 'Prop', of: 'cork', size: [8, 8, 8], kg: 0.05, many: true,
            desc: 'A string of cork floats hung on a nail, gray and soft and nibbled at the edges by something that should have known better.' },
          big_doors: { name: 'big doors', also: 'doors, bolts, slip doors, door bolts', cls: 'Door', of: 'wood', size: [400, 20, 350], kg: 800, many: true,
            desc: 'The big doors at the foot of the slip, barred with an oak beam and breathing on their bolts as the sea pushes at them and lets go. A line of daylight would show at the bottom, if there were any daylight. There is a line of foam.',
            sound: 'A long creak in, and a long creak out.' },
          new_rope: { name: 'coil of rope', also: 'coil, new rope, manila, rope', cls: 'Prop', of: 'rope', size: [50, 50, 30], kg: 12,
            desc: 'A coil of new manila, the tender’s, stiff and golden and smelling of a ship chandler’s. It has the ends whipped with twine, very neatly, with one turn more than they need.' },
          tar_bucket: { name: 'tar bucket', also: 'tar, tar pot, bucket, brush', is: 'bucket', of: 'tin', size: [25, 25, 25], kg: 4,
            desc: 'A bucket of Stockholm tar with the brush set in it like a spoon in porridge, gone stiff with cold.',
            smell: 'Stockholm tar: pine woods, burned' },
          whetstone: { name: 'whetstone', also: 'stone, oilstone, hone, grinding stone', cls: 'Tool', of: 'stone', size: [20, 5, 3], kg: 0.5,
            desc: 'A gray whetstone on the window ledge, worn into a shallow saddle in the middle, with a smear of oil. Mr. Tregar doesn’t hold with things that aren’t sharp.' }
        }
      },

      // ------------------------------------------------------------ the gully head
      b_gully: {
        terrain: { like: 'cliff', ground: 'stone' },
        listen: [{ if: 'ch>=3', say: 'the surf in the gully, long and slow now, and the bell turning a very little on its hook, not ringing' },
          'the surf booming up the gully and falling back, the tarpaulin snapping, and the rain, and the wind on the rock'],
        smell: 'spray, weed, wet iron and rope',
        things: {
          surf: { name: 'surf', also: 'gully water, breakers, white water, sea', cls: 'View', near: true, of: 'seawater', size: [500, 2000, 1000], kg: 1000000000,
            desc: [{ if: 'ch>=3', say: 'Thirty feet down, the sea in the bottom of the gully, black and silver in the starlight, coming up slow and going back, quieter than it has been all night.' },
              'Thirty feet of black air, and then the sea at the bottom of the gully, coming up it white and roaring and going back sucking, as if it had lost something down there and is still looking.'],
            far: 'white water, thirty feet down' },
          air_main: { name: 'red air main', also: 'air main, main, red pipe, air pipe, pipe', cls: 'Fixture', of: 'iron', size: [10, 3000, 10], kg: 600,
            desc: 'An iron pipe painted red, clamped along the rock from the engine room to the old air winch at the gully head: the fog signal’s air, once upon a time, and the winch’s. Half the clamps have rusted through, and it rings when you kick it.' },
          edge: { name: 'edge', also: 'lip, gully edge, brink, rock edge', cls: 'Fixture', of: 'granite', size: [500, 100, 100], kg: 100000,
            desc: [{ if: 'chg_lamp', say: 'The edge of the gully, lit. It’s wonderful how much further away it is, with a lamp on it.' },
              'The edge of the gully, which you can only see every fifteen seconds. Between times it is wherever you think it is, and you think about that.'],
            verbs: { jump: 'No.', climb: 'There’s nothing to climb but down, and down is thirty feet of air.' } },
          sea_pinks: { name: 'sea pinks', also: 'thrift, pinks, cushions, dead flowers', cls: 'Plant', of: 'grass', size: [20, 20, 10], kg: 0.2, many: true,
            desc: 'Cushions of thrift in the cracks of the rock, brown and dead-looking now, with last summer’s flower heads gone to paper. In May this whole ledge is pink, and you can’t walk to the gully without treading on something lovely.',
            fixedText: 'It’s rooted in the rock, and it has held on through worse than you.' },
          limpets: { name: 'limpets', also: 'limpet, shells, barnacles', cls: 'Creature', of: 'shell', size: [4, 4, 2], kg: 0.02, many: true,
            desc: 'Limpets on the wet rock by the edge, clamped down against the weather, with barnacles on their backs like the backs of old men in a rainstorm.',
            fixedText: 'You try. A limpet that has decided to stay is the most decided thing on Fennick.' },
          path_back: { name: 'path', also: 'gully path, track, way back', cls: 'Fixture', of: 'granite', size: [100, 3000, 10], kg: 10000,
            desc: 'The path back to the yard, a line of granite sets laid into the rock a hundred years ago, worn into a gutter down the middle and running with rain.',
            found: { text: 'You go along the sets with your eyes down, in the flashes. Caught in a crack between two of them, green with verdigris: a brass button.', reveals: 'button', again: 'Granite, and rain between the sets, and no button.' } },
          button: { name: 'brass button', also: 'button, uniform button, board button', cls: 'Prop', of: 'brass', size: [2, 2, 0.5], kg: 0.005, hidden: true, tags: 'keepsake',
            desc: 'A keeper’s brass button off a Board tunic, with a lighthouse on it throwing out little brass rays. Somebody’s Sunday best came back from the gully one button short, some year, and somebody’s wife had words to say.' },
          spray: { name: 'spray', also: 'spindrift, foam, spume', cls: 'Substance', of: 'seawater', size: [500, 500, 300], kg: 1,
            desc: [{ if: 'ch>=3', say: 'Now and then a breath of spray comes up out of the gully and hangs in the starlight, and falls back, like the sea clearing its throat.' },
              'Spray coming up out of the gully in sheets and going over you, salt, warmer than the rain, and then the rain again.'],
            fixedText: 'It goes through your fingers and into your collar.' },
          stores_ledge: { name: 'old stores landing', also: 'old landing, stores landing, far side', cls: 'View', of: 'granite', size: [400, 200, 100], kg: 100000,
            desc: 'Down on the far side of the gully, a flat ledge just over the sea, with the stumps of an old iron stair going down to it: where the stores boat came in, in the old days, before the landing was cut, and where nothing has come in since.',
            far: 'a flat black ledge, and the stumps of a stair, and the sea going over both' }
        }
      },

      // ================================================================ SKARTH, 1974
      // ------------------------------------------------------------ the cottage
      c_cottage: {
        terrain: { like: 'cottage', floor: 'wood', walls: 'stone', over: 'wood', windows: true },
        listen: 'the stove ticking, the clock, a faint hiss in the headphones on the desk, and outside nothing whatever: no wind, no sea to speak of, the whole island holding its breath',
        smell: 'peat smoke, warm valves, wet wool drying, and cold coming in under the door like a cat',
        things: {
          bunk: { name: 'bunk', also: 'bed, berth, pillow, sleeping bag', is: 'bunk', of: 'pine', size: [80, 190, 90], kg: 40,
            desc: 'A pine bunk against the inside wall, the warm one, with a sleeping bag on it, two blankets on that, and your coat on those, because Skarth in December doesn’t believe in just the one of anything.',
            under: { text: 'You kneel and look under the bunk. Fluff, a sock that has been missing since you came, and a slip of paper no bigger than a stamp, printed in red.', reveals: 'motto', again: 'Fluff. The sock you have already forgiven.' } },
          motto: { name: 'cracker motto', also: 'motto, slip, joke, cracker joke, christmas cracker', cls: 'Readable', of: 'paper', size: [6, 3, 0.01], kg: 0.001, hidden: true, tags: 'paper keepsake',
            desc: 'The motto out of a Christmas cracker, a tiny slip of paper printed in red, that the supply boat brought in a box of six and that the village pulled at Dagny’s on Christmas Day. Father Eskil read them all out. This one must have got away.',
            text: 'Q: What do you call a fish with no eyes? A: A fsh.\nUnderneath, in pencil, in a child’s capitals: I KNEW.' },
          iron_stove: { name: 'iron stove', also: 'stove, woodstove, fire, peat stove', cls: 'Fire', of: 'iron', size: [50, 50, 80], kg: 90, lit: true, take: false,
            desc: 'A squat iron stove on four feet, burning peat with a low red grumble, its pipe going up through the roof with a collar of tin round it that ticks as it warms. It eats a creel of turf a day and asks for more.',
            feel: 'heat, in a wall; you step back from it' },
          radio_set: { name: 'radio set', also: 'radio, set, receiver, transmitter, wireless, dials', cls: 'Machine', of: 'steel', size: [60, 40, 35], kg: 25, take: false,
            fixedText: 'It weighs as much as a sack of coal, and it belongs to the station, and it is the reason you are here.',
            desc: 'The set on the desk, gray steel, with its dials lit a soft orange and its needle resting in the hiss between two stations. At the set hours you give the mainland the weather and take down what it sends back: the price of fish, a birthday, the supply boat’s day. Tonight there is nothing on it but the whole sky.',
            sound: 'A long, soft hiss, like a shell held up to the ear, and somewhere inside it, very far off, somebody’s dance band.' },
          enamel_pot: { name: 'enamel pot', also: 'pot, coffee pot, kettle, coffee', is: 'teapot', of: 'steel', size: [15, 15, 22], kg: 1, fill: 'coffee',
            desc: 'A blue enamel pot at the back of the stove, with a chip out of the lid. It came with the cottage, and so did some of what’s in it.',
            smell: 'Coffee, from about Sunday.', verbs: { wear: 'You move it over the hot part, and it begins to argue. You have a cup of it. It adds one more ring to the desk.', use: 'You move it over the hot part, and it begins to argue. You have a cup of it. It adds one more ring to the desk.', drink: 'You move it over the hot part, and it begins to argue. You have a cup of it. It adds one more ring to the desk.' } },
          headphones: { name: 'headphones', also: 'headset, cans, earphones, phones', is: 'headphones', of: 'bakelite', size: [20, 10, 20], kg: 0.4,
            desc: 'A heavy pair of headphones with black bakelite cups and a cord the length of the room, so that you can keep them on and still reach the kettle. The pads have gone hard and left a permanent ache in the same place on each side of your head.',
            sound: 'You hold one cup to your ear. Hiss; and under the hiss, something that might be music at the other end of the world.' },
          desk: { name: 'desk', also: 'writing desk, work desk, desk top', is: 'desk', of: 'pine', size: [120, 60, 75], kg: 30,
            desc: 'A pine desk under the window, with the set at one end, the chessboard at the other, and in between a ring from every mug of coffee ever drunk at it, overlapping, like a map of a great many small islands.' },
          pencils: { name: 'pencils', also: 'pencil, pencil jar, jar of pencils', is: 'pencil', of: 'wood', size: [18, 1, 1], kg: 0.02, many: true,
            desc: 'Three pencils in a jam jar on the desk, sharpened at both ends, because when something comes on the set at four in the morning there is no time to find out which end is blunt.' },
          wall_clock: { name: 'wall clock', also: 'clock, station clock, pendulum', is: 'clock', of: 'wood', size: [30, 10, 40], kg: 3, take: false,
            fixedText: 'It’s screwed to the wall and set by the time signal, and it’s right. That’s all it’s for.',
            desc: 'A plain station clock on the wall over the desk, with a second hand that goes round in little jerks, as if it were thinking about every second separately. It is always right. That is the other thing you are paid for.',
            sound: 'Tick. Tick. Tick. Every one the same, and every one gone.' },
          christmas_card: { name: 'Christmas card', also: 'card, greetings card, robin', cls: 'Readable', of: 'card', size: [12, 0.2, 16], kg: 0.02, proper: false,
            desc: 'A Christmas card propped on the shelf above the stove, a robin on a spade in a country with trees in it, which came out on the supply boat two weeks late and is glad to be here.',
            text: 'Happy Christmas, and do wear the vest. Write when the boat goes. Everybody asks after you and nobody can say where you are on the map.' },
          window: { name: 'window', also: 'cottage window, pane, frost ferns', is: 'window', of: 'glass', size: [70, 10, 70], kg: 15,
            desc: 'A small deep window over the desk, with frost growing across it from the corners in ferns, and the stars behind the ferns.',
            view: 'Frost ferns; and through them, down the slope, the village with its three lit windows, and the smoke from the chimneys going straight up into the stars as if it were being pulled.' },
        }
      },

      // ------------------------------------------------------------ the village
      c_village: {
        terrain: { like: 'street', ground: 'gravel' },
        listen: 'nothing: not a dog, not a gull, not a breath of wind; the sea going out a long way off; and Tova, counting under her breath',
        smell: 'peat smoke going straight up, frost, and the sea lying low',
        things: {
          turf_roofs: { name: 'turf roofs', also: 'turf, sod, grass roofs', cls: 'Fixture', of: 'grass', size: [1000, 800, 50], kg: 10000, many: true,
            desc: 'Every house wears its roof of turf like a cap pulled down to the eyebrows, and tonight every cap is white with frost. On one of them a little birch has got started, and somebody has let it.' },
          empty_cottages: { name: 'empty cottages', also: 'dark cottages, dark windows, the empty ones', cls: 'View', near: true, of: 'stone', size: [2000, 500, 400], kg: 1000000, many: true,
            desc: 'Seven stone houses, and three of them lived in: Halvard’s, Dagny’s up at the light, and your own. The rest stand with their windows dark, one with a door that has been painted blue since nobody lived in it, in case.' },
          ruts: { name: 'frozen ruts', also: 'ruts, rut, tracks, cart tracks', cls: 'Substance', of: 'ice', size: [20, 1000, 10], kg: 500, many: true,
            desc: 'Two ruts down the middle of the lane, frozen hard, from the one cart on Skarth, which Halvard pulls himself. There is ice in the bottom of them like glass in a window.' },
          halvards_step: { name: 'Halvard’s step', also: 'front step, doorstep of halvards, step, blanket', cls: 'Fixture', of: 'stone', size: [100, 40, 20], kg: 500, proper: false,
            desc: [{ if: 'ch>=5', say: 'Halvard’s front step, swept, with the frost on it and nobody sitting there.' },
              'Halvard’s front step, worn into a dip in the middle by a hundred years of boots, with a folded sack on it for a cushion. It is the best place on Skarth for counting lights, and it has been taken.'] },
          peat_stack: { name: 'peat stack', also: 'stack, peats, turf stack, peat', cls: 'Fixture', of: 'peat', size: [300, 150, 200], kg: 3000,
            desc: 'A peat stack built against the gable of Halvard’s house like a second wall, every turf laid herringbone so that the rain runs off. It is the winter, standing up.',
            found: { text: 'You feel along the foot of the stack, where the turves don’t quite meet the ground. In a hollow in the dry peat, warm as a pocket: a brown hen’s egg.', reveals: 'egg', again: 'Peat, and frost, and no more eggs. One is a good deal for December.' } },
          egg: { name: 'hen’s egg', also: 'egg, brown egg, hens egg', cls: 'Food', of: 'fruit', size: [4, 4, 6], kg: 0.06, hidden: true, tags: 'food',
            desc: 'A brown hen’s egg, laid in the peat stack by some hen of Halvard’s who has opinions about the henhouse. In December, on Skarth, that is a small miracle, and the hen knows it.',
            eat: 'Not raw. Not on New Year’s Eve. Give it to somebody with a pan.' },
          herring_barrel: { name: 'herring barrel', also: 'barrel, cask, water butt', is: 'barrel', of: 'oak', size: [50, 50, 70], kg: 40, take: false,
            fixedText: 'It is frozen to the ground, and has a lid of ice on it two inches thick.',
            desc: 'An old herring barrel by Halvard’s door, used for rainwater since the herring stopped coming. It has a lid of ice on it so clear you can see a drowned leaf in it, turning very slowly, like a thought.' },
          chimney_smoke: { name: 'chimney smoke', also: 'smoke, smoke columns, chimneys', cls: 'View', of: 'smoke', size: [50, 50, 1000], kg: 0,
            desc: 'Three chimneys smoking, and every column of smoke going straight up, gray, into the stars, without a bend in it. There is no wind at all. Halvard says he has seen it like this twice in his life, and didn’t like either time.' },
          lighthouse_view: { name: 'lighthouse', also: 'skarth light, white tower, the light to the southwest', cls: 'View', of: 'stone', size: [500, 500, 2000], kg: 1000000,
            desc: 'Down the slope to the southwest, the light: a short white tower on its own bluff, with its lantern going round and round and Dagny’s kitchen window yellow at the foot of it. Two flashes, and a long dark. Two flashes.',
            far: 'a white tower, two flashes and a long dark' },
          window_candles: { name: 'candles in the windows', also: 'window candles, candles in windows, little lights', cls: 'View', near: true, of: 'wax', size: [1000, 100, 100], kg: 1, if: 'ch>=4', many: true,
            desc: 'A candle in every window on Skarth, even the dark houses, even the ones with nobody in them at all: each in a jar, each standing quite still. Tova says it was always so. It wasn’t. It is now.' }
        }
      },

      // ------------------------------------------------------------ Halvard's house
      c_halvard: {
        terrain: { like: 'kitchen', floor: 'wood', walls: 'stone', over: 'wood' },
        owner: 'halvard',
        listen: 'the stove, the clock, and Halvard breathing like a man mending a net, which he is not, tonight, and keeps forgetting',
        smell: 'coffee, raisins, tar, peat smoke and wax crayon',
        things: {
          peat_stove: { name: 'peat stove', also: 'stove, black stove, firebox, hob', cls: 'Fire', of: 'iron', size: [80, 50, 80], kg: 150, lit: true, take: false,
            desc: 'A black stove with a rail round it hung with socks, all of them Tova’s, all of them different colors, as though she had been issued one from each of several countries.',
            feel: 'heat, and a smell of warm wool' },
          scrubbed_board: { name: 'scrubbed table top', also: 'kitchen table, deal top, tabletop', cls: 'Furniture', of: 'pine', size: [150, 80, 75], kg: 40,
            desc: 'Halvard’s kitchen table, scrubbed white with sand, with a cloth laid for New Year on one end of it and a newspaper weighted with a flat iron on the other, because a fisherman’s table is for more than one thing.',
            under: { text: 'You look under the table. Crumbs, a crayon with no paper on it, and a twist of newspaper with something small and hard inside. You unwrap it a little: a child’s tooth.', reveals: 'tooth', again: 'Crumbs, and the crayon, which Tova will find in the spring.' } },
          tooth: { name: 'milk tooth', also: 'tooth, twist of newspaper, baby tooth', cls: 'Prop', of: 'bone', size: [0.8, 0.6, 1], kg: 0.001, hidden: true, tags: 'keepsake',
            desc: 'A milk tooth in a twist of newspaper, put under the table for whatever it is Skarth has instead of a fairy. Whatever it is hasn’t come. It is a long way out, for a fairy.' },
          raisin_cake: { name: 'raisin cake', also: 'cake, plate, slice, raisins, plate of cake', cls: 'Food', of: 'cake', size: [25, 25, 8], kg: 1, portions: 3, tags: 'food', owner: 'halvard',
            desc: 'A plate of raisin cake under a cloth, cut in thick slices, dense enough to stop a door. Tova made it. There are more raisins in it than is strictly structural.',
            eat: 'You take a slice. It is very good, and very heavy, and there is a raisin in it that has been waiting for a tooth.' },
          coffee_pot: { name: 'coffee pot', also: 'pot, coffee, enamel pot', is: 'teapot', of: 'steel', size: [15, 15, 25], kg: 1.2, fill: 'coffee, boiled', owner: 'halvard',
            desc: 'A white enamel coffee pot at the back of the stove, where it has been since about the war. On Skarth the coffee is boiled, and then boiled again for luck.',
            verbs: { drink: 'You pour half a cup. It is boiled coffee, black and gritty, and strong enough to have its own opinions.' } },
          crayon_tin: { name: 'tin of crayons', also: 'crayons, crayon, tin, wax crayons', cls: 'Container', of: 'tin', size: [15, 8, 3], kg: 0.2, owner: 'tova',
            desc: 'A flat tin of wax crayons, with the lid rubbed bare by Tova’s thumb, and the crayons in it worn down to the colors Tova uses most. The black is a stub. The yellow is nearly gone. The pink has not been touched.' },
          souwester: { name: 'sou’wester', also: 'souwester, hat, oilskin hat, oilskins', cls: 'Wearable', of: 'oilskin', size: [35, 30, 15], kg: 0.3, owner: 'halvard', take: false,
            fixedText: 'It is Halvard’s, and it is on its peg, and Halvard will want to know where it went in the morning.',
            desc: 'A yellow sou’wester on the peg by the door, gone the color of old butter, with a rip in the brim stitched in red wool by somebody who has only just learned.' },
          sea_boots: { name: 'sea boots', also: 'boots, wellingtons, thigh boots', is: 'boots', of: 'rubber', size: [30, 15, 70], kg: 3, many: true, owner: 'halvard',
            desc: [{ if: 'ch>=4', say: 'Halvard’s sea boots are gone from the wall. He has them on, and a rope over his shoulder.' },
              'Halvard’s sea boots hanging upside down on two nails behind the door, the thigh-length ones, for going into the water after things.'] },
          sea_chest: { name: 'sea chest', also: 'chest, box, wooden chest', cls: 'Container', of: 'pine', size: [90, 45, 45], kg: 25, lid: true, take: false,
            fixedText: 'It holds everything Halvard owns that isn’t a net, and it weighs it.',
            desc: 'A painted sea chest under the window with rope handles and HALVARD RASK on the lid in white, and underneath in smaller letters, older and half painted out, another man’s name and a port on the mainland.' },
          kitchen_window: { name: 'window', also: 'kitchen window, glass', is: 'window', of: 'glass', size: [70, 10, 70], kg: 15,
            desc: 'A small window full of steam, with a child’s finger-writing in it going down at the edges: TOVA, and then a ship, and then a very large fish eating the ship.',
            view: 'Through the steam: the lane, the frost, and Tova’s back on the step, in her yellow sweater, counting.' },
          clean_shirt_box: { name: 'shirt box', also: 'cardboard box, box lid, tissue, tissue paper', cls: 'Container', of: 'card', size: [40, 30, 6], kg: 0.2,
            desc: 'A flat cardboard box on the bench with tissue paper in it, from the shop at Ostra: where the clean shirt came from. It came for Christmas. He is wearing it for New Year, and hasn’t quite forgiven it.' }
        }
      },

      // ------------------------------------------------------------ the lighthouse kitchen
      c_light: {
        terrain: { like: 'kitchen', floor: 'stone', walls: 'stone', over: 'wood' },
        owner: 'dagny',
        listen: 'cards being laid down, the rocking chair going on its own a little, the range, and far above, the lantern’s clockwork, steady as a pulse',
        smell: 'stewed tea, kerosene, the range, aquavit, and Father Eskil’s pipe, which he isn’t smoking, and which smells anyway',
        things: {
          range: { name: 'range', also: 'cooker, cooking range, oven, stove', cls: 'Fire', of: 'iron', size: [120, 60, 90], kg: 400, lit: true, take: false,
            desc: 'A black range with a brass rail, kept blacked by Dagny as if the Board were still coming to inspect it, with the teapot at the back of the hob where it has been since six.',
            feel: 'heat, and a brass rail worn smooth' },
          rocking_chair: { name: 'rocking chair', also: 'rocker, chair, cushion', is: 'armchair', of: 'wood', size: [60, 80, 100], kg: 9, owner: 'dagny',
            desc: 'Dagny’s rocking chair by the range, with a cushion stuffed thin and a knitted blanket over the back. It rocks a little by itself when the stair door opens, as if somebody had just got up.',
            found: { text: 'You run a hand down the side of the cushion, into the crack of the chair. Something round, and a shower of crumbs: a ginger biscuit, whole, wrapped in a paper napkin, put there for later by somebody who is not Dagny.', reveals: 'biscuit', again: 'Crumbs, and a hairpin, and no more biscuits.' } },
          biscuit: { name: 'ginger biscuit', also: 'biscuit, ginger nut, gingernut, napkin', is: 'biscuit', of: 'cake', size: [6, 6, 1], kg: 0.02, hidden: true, tags: 'food', owner: 'eskil',
            desc: 'A ginger biscuit in a paper napkin, whole, hidden down the side of Dagny’s chair by a priest who has been told he’s had enough, and knows better.',
            eat: 'You eat it. It is hard as slate, and hot as a coal, and Father Eskil watches every bite.' },
          gramophone: { name: 'gramophone', also: 'horn, record player, phonograph', is: 'gramophone', owner: 'dagny',
            desc: 'A wind-up gramophone in a walnut case, with a brass horn like a great flower. The lid is down. It is not a night for it, Dagny says, and then says nothing about what night it would be.',
            verbs: { play: 'You lift the lid, and Dagny looks at you over her cards, and you put the lid down again.', wind: 'You give the handle a turn, and think better of the rest.' } },
          photographs: { name: 'wedding portraits', also: 'portraits, frames, leif, snapshots, the big man', cls: 'Picture', of: 'glass', size: [15, 2, 20], kg: 0.3, many: true, owner: 'dagny',
            desc: 'Photographs along the dresser in frames: a big man laughing on the gallery of the light in a jersey; the same man, younger, in a suit, looking as if the suit had been his idea of a joke; a wedding party on the rocks in a wind; the light itself, new-painted, with two small figures at the foot of it waving at whoever took it.' },
          barometer: { name: 'barometer', also: 'glass, needle, banjo barometer', is: 'barometer', owner: 'dagny', take: false,
            fixedText: 'It is screwed to the wall, and it was a wedding present, and it has been tapped every morning for twenty-six years.',
            desc: 'A banjo barometer in a mahogany case, its glass gone cloudy from tapping. Dagny says it only ever says CHANGE. Tonight it says CHANGE with great confidence, and the pressure is so high and so still that you could stand a spoon in it.' },
          weather_house: { name: 'weather house', also: 'little house, wooden house, weatherhouse, man and woman', cls: 'Instrument', of: 'wood', size: [15, 8, 20], kg: 0.3,
            desc: 'A little wooden weather house on the windowsill with two doors, a man with an umbrella in one and a woman with a basket in the other, on a twist of gut that turns them in and out with the damp. Tonight neither of them can make up their mind, and they both stand half in the door, like people at a party who can’t decide whether to go home.' },
          spiral_stair: { name: 'spiral stair', also: 'stair, stairs, stair door, tower stair', cls: 'Fixture', of: 'iron', size: [150, 150, 1500], kg: 3000,
            desc: 'An iron spiral stair going up through a hatch in the ceiling to the lantern, with a door at the bottom that doesn’t quite shut. Every forty minutes Dagny goes up it to wind, at sixty-eight, faster than you.' },
          leifs_pipe: { name: 'pipe in a saucer', also: 'pipe, saucer, briar, old pipe', is: 'pipe', of: 'wood', size: [14, 4, 5], kg: 0.05, owner: 'dagny', take: false,
            fixedText: 'It is in its saucer, where it has been for eighteen years. It stays.',
            desc: 'A briar pipe on a saucer on the mantel, the bowl black, the stem bitten flat, with a pinch of tobacco in a twist beside it, as if somebody might want it. Nobody has smoked it since 1956.' },
          window_book: { name: 'window book', also: 'book of windows, dagnys book, exercise book, lit windows', cls: 'Readable', of: 'paper', size: [15, 1, 21], kg: 0.1, owner: 'dagny', take: false,
            fixedText: 'Dagny puts a card on it, without looking, and goes on playing.',
            desc: 'A school exercise book by Dagny’s elbow, ruled in columns, in which she writes down every lit window on Skarth, every night, at every winding. She says it’s for the light. It is not for the light.',
            text: 'Columns of times and houses, in pencil, in a hand that doesn’t waste anything. The last line: 31 Dec. Halvard, kitchen. Cottage, reading. Light. Chapel. Fourth house. And in the margin, very small: Tova still up.' },
          dagnys_pencil: { name: 'stub of pencil', also: 'pencil, pencil stub, dagnys pencil', is: 'pencil', of: 'wood', size: [7, 1, 1], kg: 0.004, owner: 'dagny',
            desc: 'A pencil stub by the window book, sharpened with a kitchen knife, the end chewed by somebody who thinks before she writes a window down.' },
        }
      },

      // ------------------------------------------------------------ the chapel ruin
      c_chapel: {
        terrain: { like: 'courtyard', ground: 'stone' },
        listen: 'nothing: the candle not making a sound, the stars not making one either, and very faint from the harbor below, the sea going out',
        smell: 'frost, wet stone, lichen, and candle wax, very small and warm in all that cold',
        things: {
          kitchen_chair: { name: 'kitchen chair', also: 'chair, wooden chair, old chair', is: 'chair', of: 'wood', size: [42, 40, 85], kg: 4, take: false,
            fixedText: 'It’s Kristoffer’s. He carries it up here, and down again, and it knows the way.',
            desc: 'A plain kitchen chair set square in front of the altar slab, carried up from the village. It has been carried up and down that path a good many times, by the look of the legs.' },
          arched_window: { name: 'arched window', also: 'window, arch, empty window, tracery', cls: 'Fixture', of: 'stone', size: [100, 60, 250], kg: 3000,
            desc: 'A tall arched window in the east wall with no glass in it and never much stone, full to the top with stars. Somebody has set a shell on the sill, and the frost has furred it.',
            view: 'Stars, and under them the sea, flat and dark all the way to the north, with nothing on it at all.' },
          chapel_walls: { name: 'four walls', also: 'chapel walls, stonework, gable, gables', cls: 'Fixture', of: 'stone', size: [1200, 60, 400], kg: 100000, many: true,
            desc: 'Four walls of dry stone, as thick as a man is long, still standing after the roof went in a gale the winter before the village drowned. They are furred with frost on the inside, as if the chapel had grown a coat.' },
          bellcote: { name: 'bell-cote', also: 'bellcote, bell cote, empty arch, gable arch', cls: 'View', near: true, of: 'stone', size: [60, 40, 100], kg: 800,
            desc: 'On top of the west gable, a little stone arch made for a bell to hang in, with the iron pin still through it, and no bell. There has never been one. Father Eskil says Skarth asked the Board for a bell in 1881 and is still waiting for an answer, and the arch is a kind of letter.',
            far: 'an empty stone arch against the stars, with an iron pin across it' },
          aisle_grass: { name: 'grass', also: 'grass in the aisle, frozen grass, turf floor, nave grass', cls: 'Plant', of: 'grass', size: [800, 300, 5], kg: 100,
            desc: 'Grass down the middle where the floor was, frozen stiff, so that it crunches like sugar under your boot. Sheep have kept it short, and left their opinion of the church in small round heaps.',
            found: { text: 'You go down the aisle slowly with your eyes on the frozen grass. By the font something small and black shines: a button, cloth-covered, of the kind that goes down the front of a cassock in a row of about forty.', reveals: 'cassock_button', again: 'Grass, and frost, and sheep.' } },
          cassock_button: { name: 'cassock button', also: 'button, black button, cloth button', cls: 'Prop', of: 'cloth', size: [1.5, 1.5, 0.5], kg: 0.001, hidden: true, tags: 'keepsake', owner: 'eskil',
            desc: 'A small black cloth-covered button, the kind that goes down the front of a priest’s cassock in a long row. Father Eskil’s cassock has thirty-nine now, and he hasn’t noticed, and won’t, and nobody on Skarth will tell him.' },
          lichen: { name: 'lichen', also: 'moss, yellow lichen, crust', cls: 'Plant', of: 'moss', size: [100, 100, 1], kg: 0.1,
            desc: 'Yellow and gray lichen on the stones in coins and maps, some of them older than the chapel, which is saying something. It grows a finger’s width in a lifetime and doesn’t see what the hurry is.',
            fixedText: 'It holds on to the stone the way everything holds on to Skarth.' },
          doorway: { name: 'doorway', also: 'door, west door, threshold', cls: 'Fixture', of: 'stone', size: [100, 60, 200], kg: 2000,
            desc: 'The doorway in the west wall, with no door and a threshold worn into a dip by the feet of a parish that drowned. There are two holes in the stone where the hinges were. Somebody has put a stone in one, the way you’d put a cork in a bottle.' },
          gravestones: { name: 'gravestones', also: 'graves, headstones, churchyard', cls: 'Fixture', of: 'stone', size: [60, 15, 90], kg: 200, many: true,
            desc: 'A few old gravestones outside the walls, leaning toward the sea as if they were listening to it. The names have gone. Some of them have a little carved boat, where the name was.' }
        }
      },

      // ------------------------------------------------------------ the Drowned Harbor
      c_harbor: {
        terrain: { like: 'harbor', ground: 'stone' },
        listen: [{ if: 'ch>=3', say: 'water draining out of the weed with a thousand small clicks, and far out past the bar, the sea, quietly, being somewhere else' },
          'the sea going out, and going on going out, and the weed drying with a crackle, and nothing else on the whole island'],
        smell: 'weed, salt, cold stone and the low-tide smell, like the inside of a shell',
        things: {
          harbor_hut: { name: 'roofless hut', also: 'hut, harbor masters hut, harbormasters hut, stone hut', cls: 'Fixture', of: 'stone', size: [300, 250, 200], kg: 20000,
            desc: 'A little stone hut by the water with no roof and one window, that was the harbor master’s, when there was a harbor and a master. There is a fireplace inside it the size of a cupboard, with a crab shell in the grate.' },
          harbor_wall: { name: 'broken wall', also: 'harbor wall, pier, breakwater, quay', cls: 'Fixture', of: 'stone', size: [300, 3000, 300], kg: 500000,
            desc: [{ if: 'ch>=3', say: 'The old harbor wall, going out and down into the dark, and tonight, for the first time in anybody’s life, not stopping: you can see where it goes on under where the water was, stone by stone, with weed hanging off it like washing.' },
              'The old harbor wall going out into the water and down into it, broken off in the middle like a sentence nobody finished.'] },
          black_water: { name: 'black water', also: 'water, sea, tide, low water', cls: 'Substance', of: 'seawater', size: [5000, 5000, 500], kg: 1000000000,
            desc: [{ if: 'ch>=3', say: 'The water has gone out past the bar, further than Halvard has ever seen it. Where it was there is a slope of stone and weed going down under the stars, and a smell like a cellar opened.' },
              'Black water in the horseshoe of the bay, very still, going down and down, further every time you look, as if somebody had pulled a plug out of the bottom of the sea.'],
            verbs: { drink: 'You wet your lips with it. Salt, and cold enough to ache.', swim: 'In December the sea off Skarth gives you about as long as a hymn.' } },
          weed: { name: 'weed', also: 'seaweed, wrack, kelp, tangle', cls: 'Plant', of: 'leaf', size: [500, 500, 20], kg: 50, many: true,
            desc: 'Weed all over the stones, brown and olive, lying down flat now the water has let go of it, with its bladders popping in the frost one at a time like somebody thinking.',
            smell: 'iodine, and the bottom of a bucket' },
          cushion: { name: 'cushion', also: 'red cushion, velvet cushion', cls: 'Prop', of: 'velvet', size: [40, 40, 10], kg: 0.5, owner: 'tova',
            desc: 'A red velvet cushion with a fringe, frozen stiff, sitting in the bottom of the old boat among the grass as if the boat had been got ready for a visitor. Tova’s doing. She says the boat deserved it.' },
          mooring_ring: { name: 'iron ring', also: 'ring, mooring ring, ringbolt', cls: 'Fixture', of: 'iron', size: [20, 20, 20], kg: 20,
            desc: 'An iron ring leaded into the top of the wall, rusted as thin as a wedding ring, with the groove worn in it by ropes that tied up boats that tied up here before 1881.' },
          bar: { name: 'sand bar', also: 'bar, sandbar, the bar, line of surf', cls: 'View', of: 'sand', size: [2000, 100, 50], kg: 10000000,
            desc: [{ if: 'ch>=3', say: 'Out at the mouth of the bay, the bar, dry: a long pale back of sand in the starlight, like something asleep, with the sea lying down beyond it. Halvard’s father saw it dry once.' },
              'At the mouth of the bay, the bar, a line of pale water where the sea goes shallow over the sand. The tide is going out over it in a long whisper.'],
            far: 'a pale line of sand, and the sea beyond it' },
          pebbles: { name: 'pebbles', also: 'beach stones, pebble, cobbles', cls: 'Substance', of: 'stone', size: [300, 300, 20], kg: 500, many: true,
            desc: 'Gray round pebbles at the top of the beach, frosted on the top and wet underneath, that clack together when you walk like somebody’s teeth.',
            found: { text: 'You crouch and turn the pebbles over, one handful at a time. Among them, a thin gray stick of stone, too straight to be a pebble: a slate pencil, worn down to the length of your thumb.', reveals: 'slate_pencil', again: 'Pebbles, and pebbles, and the cold getting into your knees.' } },
          slate_pencil: { name: 'slate pencil', also: 'stick of slate, gray stick', cls: 'Prop', of: 'slate', size: [5, 0.5, 0.5], kg: 0.003, hidden: true, tags: 'keepsake',
            desc: 'A slate pencil, the gray stick of soft stone that children wrote their letters with on slates, before anybody on Skarth alive now was born. It’s worn at the point, and at the other end there are the marks of small teeth.' },
          gulls: { name: 'gulls', also: 'gull, seagulls, birds', cls: 'Creature', of: 'feather', size: [50, 50, 30], kg: 1, many: true,
            desc: 'A raft of gulls asleep on the water far out, white in the starlight, heads under their wings, rising and falling together as if they were all breathing the one breath.',
            fixedText: 'They are a long way out, and asleep, and you would have to be a fish.' }
        }
      },

      // ------------------------------------------------------------ the Drowned Street
      c_street: {
        terrain: { like: 'beach', ground: 'sand' },
        listen: [{ if: 'ch>=4', say: 'nothing at all: the tide stopped, the water standing still at the end of the street, and somewhere a single drop falling into a pool' },
          'water running out of everything, small and busy, and the sand ticking as it drains, and the crabs'],
        smell: 'wet sand, weed, cold stone, and old soot from the hearths, still',
        things: {
          well: { name: 'well', also: 'wellhead, well head, well mouth', cls: 'Fixture', of: 'stone', size: [120, 120, 80], kg: 5000,
            desc: 'A round stone well head in the middle of the street, full to the brim with sea, as if the sea had come to draw water and stayed. An iron bar goes across the top of it where the bucket hung.',
            verbs: { drink: 'It is full of the sea. The village drank it, in the end.' } },
          cart: { name: 'cart', also: 'cart without wheels, old cart, cart bed, shafts', cls: 'Fixture', of: 'wood', size: [150, 300, 80], kg: 200,
            desc: 'A cart with no wheels, lying on its belly in the sand with its shafts up, black and soft and furred with weed, as if it had knelt down to let somebody climb in and was still waiting.',
            found: { text: 'You feel along the bed of the cart, in the wet sand that has filled it. Something round and hard, and too regular to be a stone: a marble of baked clay, brown, with a blue ring painted round it.', reveals: 'clay_marble', again: 'Wet sand, and the grain of the old boards under it.' } },
          clay_marble: { name: 'clay marble', also: 'marble, taw, clay ball', cls: 'Prop', of: 'clay', size: [1.5, 1.5, 1.5], kg: 0.005, hidden: true, tags: 'toy keepsake',
            desc: 'A child’s marble of baked clay, brown, with a blue ring painted round the middle that the sea has nearly taken off. Somebody was very good at marbles in old Skarth, or very bad, and lost this one in a cart.' },
          sand: { name: 'sand', also: 'wet sand, ripples, ripple marks', cls: 'Substance', of: 'sand', size: [2000, 2000, 50], kg: 1000000,
            desc: 'Wet sand ribbed in long ripples, the street’s only paving now, firm as a floor where it has drained and soft as porridge where it hasn’t. Your footprints fill with water behind you as you go.',
            fixedText: 'You take up a handful. It runs away through your fingers, the way everything down here does.' },
          crabs: { name: 'crabs', also: 'crab, shore crabs, green crab', cls: 'Creature', of: 'shell', size: [8, 6, 3], kg: 0.05, many: true,
            desc: 'Shore crabs in the hearths, green and small, backing into the corners where the fires were and holding up their claws at you like people arguing about a bill.',
            fixedText: 'The crab declines. It has a great many legs to decline with.' },
          tide_edge: { name: 'edge of the tide', also: 'tide, standing water, waters edge, the sea', cls: 'View', near: true, of: 'seawater', size: [2000, 100, 100], kg: 1000000,
            desc: [{ if: 'ch>=4', say: 'At the end of the street, beyond the last doorstep, the sea: standing quite still, with its back to you, the stars in it, not coming in and not going out. Waiting for something, or somebody.' },
              'At the bottom of the street the sea is still going out, in a long pale edge that slides back a foot at a time and leaves the sand shining.'],
            far: 'a flat edge of water with stars in it' },
          starfish: { name: 'starfish', also: 'star fish, sea star', cls: 'Creature', of: 'flesh', size: [12, 12, 2], kg: 0.05,
            desc: 'A starfish lying across a doorstep, orange even in the starlight, one arm a little lifted, like somebody about to knock.',
            fixedText: 'It holds on to the step with a thousand little feet and a great deal of determination. You leave it to its knocking.' },
          kettle: { name: 'rusted kettle', also: 'kettle, iron kettle, pot', is: 'kettle', of: 'iron', size: [25, 25, 25], kg: 2, take: false,
            fixedText: 'It comes up an inch out of the sand and then decides that it is part of the hearth now, and has been for a very long time, and you let it.',
            desc: 'An iron kettle in one of the hearths, rusted to lace, with its lid still on and a limpet on the lid, right where somebody hung it to boil on the last night.' },
          rock_pools: { name: 'pools', also: 'rock pools, pool, puddles', cls: 'Substance', of: 'seawater', size: [100, 100, 20], kg: 100, many: true,
            desc: 'Pools left standing in the floors of the houses, one to a room, each with a square of starlight in it like a rug. In one of them something small and quick goes under a stone.' },
          gatepost: { name: 'gatepost', also: 'post, stone post, hinge pin', cls: 'Fixture', of: 'stone', size: [30, 30, 100], kg: 300,
            desc: 'A stone gatepost at the top of the street with an iron hinge pin still leaded into it, and no gate, and no wall, as if the gate had been the only thing there was worth keeping out.' }
        }
      },

      // ------------------------------------------------------------ the Fourth House
      c_house: {
        terrain: { like: 'cottage', floor: 'wood', walls: 'stone', over: 'wood', windows: true },
        owner: 'oldtansy',
        listen: [{ if: 'old_gone', say: 'the stove going down, and no clock, and nothing else' },
          'the stove roaring, the clock a little fast, and somebody breathing slowly and evenly, the way people breathe who are listening'],
        smell: 'hot iron, ink, old paper, and wool drying, and somewhere under it, thyme',
        things: {
          low_bed: { name: 'low bed', also: 'bed, quilt, pillows, bedclothes', is: 'bed', of: 'wood', size: [90, 190, 45], kg: 30, take: false,
            desc: [{ if: 'old_gone', say: 'The low bed by the stove, with the quilt turned down smooth, and her hands folded on it. She looks exactly like herself.' },
              'A low bed pulled right up to the stove, with a patchwork quilt of every color that was ever going and a pile of pillows, and the oldest woman you have ever seen sitting up in them as if she were a clerk at a desk.'] },
          iron_stove: { name: 'iron stove', also: 'stove, fire, firebox, hob', cls: 'Fire', of: 'iron', size: [60, 50, 80], kg: 100, lit: true, take: false,
            desc: [{ if: 'old_gone', say: 'The stove, let go down to a red eye. Somebody will come in the morning. Not yet.' },
              'A small iron stove roaring away with its door open, as hot as a baker’s, with a kettle on it and a rail round it where a pair of woolen stockings hang like two flags.'],
            feel: 'heat, enough for two people who have been cold a long time' },
          lamp: { name: 'oil lamp', also: 'lamp, oil lamp, glass chimney', cls: 'Light', of: 'brass', size: [20, 20, 45], kg: 2, lit: true, take: false,
            fixedText: 'It lights the ledgers, and she will want to see them.',
            desc: 'A brass oil lamp on the table with its wick turned up high, the way somebody turns a lamp up who has got tired of saving oil and means to see.' },
          clock: { name: 'clock', also: 'mantel clock, little clock, face', is: 'clock', of: 'wood', size: [20, 10, 25], kg: 1.5, take: false,
            fixedText: [{ if: 'old_gone', say: 'It stays as it is, with its face to the wall. That’s how it’s done here.' }, 'She would want it where she can see it. She would want to see it more than anything in the room, tonight.'],
            desc: [{ if: 'old_gone', say: 'The clock on the shelf has been turned to face the wall. You can hear it still, a little muffled, going on.' },
              'A little clock on the shelf over the stove, facing the bed, ticking fast, as clocks do near a stove. She looks at it now and then, the way you look at somebody across a room to see if it is time to go.'],
            sound: 'Tick, a little fast.' },
          kettle: { name: 'kettle', also: 'copper kettle, tea kettle', is: 'kettle', of: 'copper', size: [22, 22, 22], kg: 1.5, fill: 'water, just off the boil',
            desc: 'A copper kettle on the stove, polished till it shows the room back to you: the stove, the ledgers, the bed, the chair, all of them bent, all of them warm.' },
          table: { name: 'little table', also: 'table, side table, tabletop', is: 'table', of: 'pine', size: [60, 50, 70], kg: 8,
            desc: 'A little pine table at the foot of the bed, with the lamp on it, a cup, a pen in a jar, and the ring of a great many other cups.' },
          cup: { name: 'cup', also: 'teacup, cup of tea, mug', is: 'cup', of: 'ceramic', size: [9, 9, 8], kg: 0.25,
            desc: 'A white cup with a blue line round it, a little chipped, half full of tea gone cold. It is the kind of cup that gets to an island by being kept a very long time.' },
          pen_jar: { name: 'pen in a jar', also: 'pen, jar, fountain pen, nib', is: 'pen', of: 'wood', size: [14, 1, 1], kg: 0.02,
            desc: 'A black fountain pen standing in a jam jar on the table, capped, with ink on the clip from a finger that never learned not to. It has written a great deal. It is ready to write more.' },
          rag_rug: { name: 'rag rug', also: 'rug, hearthrug, mat', is: 'rug', of: 'wool', size: [90, 60, 1], kg: 1.5,
            desc: 'A rag rug by the bed, hooked out of strips of old coats and petticoats: blue, black, a great deal of gray, and one red that must have been somebody’s best.',
            under: { text: 'You turn back a corner of the rug. On the boards underneath, where it has been swept round and never under: a wooden clothes peg with a face drawn on it in crayon, and a crayon skirt.', reveals: 'peg_doll', again: 'Only the paler boards, and the dust that was swept round.' } },
          peg_doll: { name: 'peg doll', also: 'clothes peg, peg, doll, peg with a face', cls: 'Prop', of: 'wood', size: [2, 1, 10], kg: 0.01, hidden: true, tags: 'toy keepsake',
            desc: 'A wooden clothes peg with a face drawn on it in black crayon and a yellow crayon skirt, and a great deal of hair. Under the skirt, very small, in capitals: THIS IS YOU. Tova’s work, and unmistakable.' },
        }
      },
    },

    // ================================================================ PEOPLE
    traits: {
      dorcas: { hobbies: 'keeping the fire in; knowing to the pint what everybody owes', vices: 'salt on the sills, which she says she doesn’t believe in', favorites: 'keepsake tea', notice: 0.9, generous: 0 },
      garrow: { hobbies: 'weighing things; a good fire and somebody else’s chair', vices: 'rum and hot water, and the price of everything', favorites: 'coin brass', notice: 0.85, theft: 'fierce', generous: -2 },
      kit: { hobbies: 'the carrier’s horse; knots', vices: 'running, when he should stand', favorites: 'food coin', notice: 0.5, theft: 'minds' },
      tansy: { hobbies: 'sums; keeping the weir book; Dorcas’s cat', vices: 'correcting people’s arithmetic to their faces', favorites: 'keepsake toy', notice: 0.95, theft: 'laughs', generous: 1 },
      tobit: { hobbies: 'eels; the weir; mending hives in the dark', vices: 'cold tea, and never saying a word more than he must', favorites: 'fish tobacco', notice: 0.7, theft: 'laughs' },
      amos: { hobbies: 'the light; the log; a pipe on the gallery', vices: 'tobacco, and too much duty', favorites: 'tobacco keepsake', notice: 0.8, generous: 1 },
      hale: { hobbies: 'rigging; splicing; being somewhere else', vices: 'not looking at people', favorites: 'rope tobacco', notice: 0.6 },
      strake: { hobbies: 'bells, their inscriptions, their founders, their feelings', vices: 'beef tea, and footnotes', favorites: 'paper book', notice: 0.4, theft: 'laughs', generous: 1 },
      loam: { hobbies: 'accounts that come out; a column ruled off', vices: 'none she would put in a column', favorites: 'paper tea', notice: 0.95, theft: 'minds' },
      tova: { hobbies: 'counting; drawing with her crayons; cake', vices: 'staying up past her bedtime', favorites: 'toy shell', kin: { halvard: 'her father' }, calls: { halvard: 'Papa' }, notice: 0.95, generous: 1 },
      halvard: { hobbies: 'mending nets; reading the sky before anyone else can', vices: 'black pipe tobacco', favorites: 'rope fish', kin: { tova: 'his daughter' }, notice: 0.7 },
      dagny: { hobbies: 'winding the light; writing down windows; tea', vices: 'tea stewed black', favorites: 'tea keepsake', notice: 0.9, generous: 1 },
      eskil: { hobbies: 'chess; cards; lighting the way for other people', vices: 'ginger biscuits, more than is decent', favorites: 'book cake', notice: 0.6, theft: 'laughs', generous: 2 },
      krist: { hobbies: 'mending nets; one candle a year', vices: 'one turn too many on everything', favorites: 'rope keepsake', notice: 0.5 },
      oldtansy: { hobbies: 'keeping books; keeping count', vices: 'being right', favorites: 'keepsake paper', notice: 1, theft: 'laughs', generous: 1 }
    },
    people: {
      // ------------------------------------------------------------ Hask, 1893
      dorcas: {
        role: 'the landlady of the Bittern',
        attitude: 1,
        likes: 'tea keepsake cheese bread',
        dislikes: 'tobacco spirits coin',
        smell: 'peat smoke, yeast and salt',
        height: 'about your own height, and a good deal broader',
        self: '@dorcas: Born under that beam. I’ll die under it, if it’s all the same to the Court. There’s nothing else to know about Dorcas Hobb, and you’ve had a week to find that out.',
        weather: '@dorcas: Hard frost. The sort that gets into the dykes and lifts them. You don’t go out on ice in Hask, not on my account.\nShe says it to the fire.',
        knows: {
          garrow: '@dorcas: Mr. Garrow’s weighed my scales, my settle and my cat, and offered for all three. He’s a very pleasant man. I count the spoons after him.',
          kit: '@dorcas: The carrier’s boy. Comes in with the cart, stands at the door, won’t sit down. I give him bread and dripping on the step, and he says ta, and that’s a conversation.',
          tansy: '@dorcas: She’s slept on my settle since Christmas. Doesn’t take up more room than a cat, and she’s put my slate right twice. I’ve said nothing. She knows.',
          tobit: '@dorcas: Tobit Loam’s had his pint by that fire every Saturday night for forty years, and said maybe a hundred words in all of them. He’s said eleven this week. Something’s up with Tobit.'
        },
        gift: {
          w_a_inn_wishbone: { say: 'Dorcas looks at the wishbone a long while.\n@dorcas: That’s off the Christmas goose. She had it off the plate before I’d carved, and wouldn’t pull it with anybody.\nShe puts it up on the shelf behind the counter, by the caddy, where a child could reach it.', att: 12 },
          w_a_tower_thimble: { say: 'Dorcas turns the thimble over.\n@dorcas: That’s Hannah Purkiss’s. She had the whole parish turned out for it in seventy-one, and blamed her sister. I’ll take it round. I’ll enjoy that.', att: 10 },
          w_a_room_collar_stud: { say: 'Dorcas looks at the collar stud.\n@dorcas: There was a commercial gentleman in that room in eighty-six who went down to Wendmouth with his collar flying like a flag. I said he’d find it. I’ll keep it for him. He won’t be back.', att: 4 },
          tobacco: { say: '@dorcas: Not in my house. My father smoked a clay till his chest went, and I had the nursing of him.\nShe gives it back.', att: -3, keep: false },
          '*': { say: 'Dorcas takes it, looks at it, and puts it on the shelf behind the counter between the pickled eggs and the almanac, where it will stay till Doomsday.', att: 2 }
        },
        react: {
          thank: '@dorcas: It’s nothing.\nShe means it, and goes on wiping the counter.',
          compliment: 'Dorcas looks at you over the counter as if you had tried to pass a bad shilling.',
          insult: 'Dorcas puts both hands flat on the counter and looks at you until you wish you hadn’t.',
          hug: 'Dorcas stands it. Then she pats you twice on the back, hard, as if you had swallowed something.'
        },
        topics: {
          jezebel: { label: 'Her cat', nouns: 'jezebel, cat, tabby, puss, mouser', say: '@dorcas: Jezebel. On account of her morals. Best mouser on the fen, and she’s never once let me pick her up. We understand one another.' },
          fire: { label: 'The fire', nouns: 'fire, peat fire, hearth, peats, turves, never out', say: '@dorcas: My grandmother lit that fire, and I’ve not let it out. Not for a wedding, not for a funeral, not for the water. Somebody in Hask has to be warm.' },
          almanac: { label: 'The almanac', nouns: 'almanac, predictions, old moore, 1894, new year, lucky days', say: '@dorcas: Every year I buy it, and every year it says hard frosts in January and a personage of high station much talked of. It’s never wrong. It’s never any use either. That’s an almanac.' }
        }
      },

      garrow: {
        role: 'the dealer in old metals',
        attitude: 0,
        likes: 'coin brass copper iron spirits',
        dislikes: 'book flower',
        smell: 'rum, warm wool, and brass polish',
        height: 'a little shorter than you, and about twice as round',
        self: '@garrow: Garrow, old metals, fair prices, Wendmouth. I’ve a yard behind the cattle market with more iron in it than the cathedral, and the cathedral has a good deal. I buy what’s broken and sell it whole, or near enough. Everybody comes to me in the end. Lead off roofs. Rings off fingers.\nHe laughs, kindly.',
        weather: '@garrow: Frost shrinks brass, you know. Every ounce of it in the parish is lighter tonight. Not so as you’d notice. I notice.',
        knows: {
          dorcas: '@garrow: A fine woman. A fine, heavy woman, and I mean it as a compliment. She won’t sell me her scales. I respect that. I’ll have them off her executors.',
          kit: '@garrow: The carrier’s boy? A useful lad, strong in the arm. Doesn’t say much. I like a boy who doesn’t say much.',
          tansy: '@garrow: The little book-keeper? Sharp as a tack. Sharper. I asked her what I weighed, to pass the time, and she told me, to the pound, and then she told me what I owed Mrs. Hobb.',
          tobit: '@garrow: The eel man. I offered him ten shillings for the weir wheels, as scrap, and he looked at me as if I’d offered for his mother.'
        },
        gift: {
          w_a_tower_thimble: { say: 'Mr. Garrow weighs the thimble on his fingertip.\n@garrow: Brass. A quarter of an ounce. Three farthings, to a friend.\nHe gives it back, which is the only kind thing he does all evening.', att: 3, keep: false },
          coin: { say: 'Mr. Garrow takes the money, looks at both sides, and puts it away somewhere inside his waistcoat where it will never be seen again.\n@garrow: Very civil. Very civil indeed.', att: 8 },
          '*': { say: 'Mr. Garrow hefts it, and tells you what it weighs, and what it would fetch, and gives it back.\n@garrow: Keep it. It’s worth more to you than to me. Most things are.', att: 1, keep: false }
        },
        react: {
          thank: '@garrow: Not at all, not at all.\nHe smiles at you as if you had just gone up in value.',
          compliment: 'Mr. Garrow takes the compliment, weighs it, and puts it in his pocket.',
          insult: '@garrow: Dear me. I’ve been called worse by better. Not often.'
        },
        topics: {
          rings: { label: 'His rings', nouns: 'rings, ring, his rings, fingers, gold', say: 'He holds up his hand and turns it to the fire.\n@garrow: Gold, gold, and a garnet that’s glass. One was a widow’s in Wendmouth, one was a sea captain’s, and I’ll not say whose the glass one was. Everything comes to me in the end.' },
          yard: { label: 'His yard', nouns: 'yard, wendmouth yard, scrap yard, shop, business, old metals', say: '@garrow: Behind the cattle market. Bells, grates, bedsteads, a church weathercock, four hundred flat irons and a cannon nobody will admit to. Come and see it. Come and sell me something.' },
          steelyard: { label: 'The steelyard', nouns: 'steelyard, brass steelyard, weighing, weights, scale', say: 'He unfolds the little brass steelyard from his waistcoat and lets it swing.\n@garrow: My father’s. Weighs anything from an ounce to a hundredweight, and never told a lie in its life. It’s the only thing I own that hasn’t.' }
        }
      },

      kit: {
        role: 'the carrier’s boy',
        attitude: -1,
        likes: 'food bread coin',
        dislikes: 'book paper',
        smell: 'wet wool, horse, and the dyke',
        height: 'your height nearly, all of it arms',
        self: '@kit: Kit. Kit Marrow. I mind the horse for my father. I’m fourteen.\nHe looks back down the road, at the knot.',
        weather: '@kit: It’s cold.\nHis teeth are going.\n@kit: It’s all right. I’m all right.',
        knows: {
          dorcas: '@kit: Mrs. Hobb gives me bread and dripping on the step. She don’t ask me in. I wouldn’t go.',
          garrow: 'He looks down the road toward the cart.\n@kit: He’s all right. He pays. He says he’s all right.',
          tansy: '@kit: She does the weir book. She’s sharp. She’ll tell you.',
          tobit: '@kit: Mr. Loam’s all right. He don’t say anything. I like people that don’t.'
        },
        gift: {
          bread: { say: 'Kit takes the bread and eats it in three bites without looking at it, the way a dog does, and then looks ashamed of it.', att: 10 },
          food: { say: 'Kit takes it and eats it, fast, with his shoulders up.\n@kit: Ta.', att: 8 },
          coin: { say: 'Kit looks at the money in your hand as if it might go off.\n@kit: No. No. I’ve had money.\nHe puts his hands under his arms.', att: -4, keep: false },
          '*': { say: 'Kit looks at it, and at you, and doesn’t take it.\n@kit: I don’t want anything.', att: 0, keep: false }
        },
        react: {
          thank: 'Kit looks at you as if you’d hit him.',
          compliment: 'Kit doesn’t hear it, or won’t.',
          insult: 'Kit takes it without a word, as if it were his due.',
          hug: 'Kit goes as stiff as a post. Then, for a second, he doesn’t.'
        },
        topics: {
          father: { label: 'His father', nouns: 'father, dad, his father, carrier, mother, family', say: '@kit: My dad’s the carrier. I mind the horse. She’s old. She knows the road better than me.\nHe nearly smiles.' },
          christmas: { label: 'Christmas', nouns: 'christmas, christmas day, presents, goose', say: '@kit: We had a rabbit. It was all right.\nHe thinks about it.\n@kit: It was a good rabbit.' }
        }
      },

      tansy: {
        role: 'who keeps the weir book',
        attitude: 0,
        likes: 'keepsake toy food cheese tea',
        dislikes: 'coin tobacco spirits',
        smell: 'wet wool, river and cold',
        height: 'up to your shoulder, and holding herself taller',
        self: '@tansy: I’m twelve, or near enough. I keep the book at the weir for Tobit, and I do it right. Before me it was all crossings-out. Now it adds up.',
        weather: '@tansy: It’s fourteen degrees of frost. Tobit’s got a glass on the shed. I read it at four.',
        knows: {
          dorcas: '@tansy: Dorcas lets me sleep on the settle. She says it’s till I’m suited. I don’t know what suited is. It sounds like a coat.',
          garrow: 'Her mouth goes thin.\n@tansy: He weighs people. With his eyes. I don’t like being weighed.',
          kit: '@tansy: Kit can’t add. I showed him. He still can’t.',
          tobit: '@tansy: Tobit says forty when it’s forty-one. Every time. He does it to see if I’m listening. I am.'
        },
        gift: {
          w_a_inn_wishbone: { say: 'Tansy looks at the wishbone, and at you.\n@tansy: That’s mine. I was keeping it.\nShe holds out one end of it to you. You take the other. It breaks, and she looks at her half, and it’s the big one, and she doesn’t say what she wished.', att: 20 },
          w_a_tower_thimble: { say: 'Tansy puts the thimble on her thumb and looks at it.\n@tansy: That’s Hannah Purkiss’s. The jackdaws had it. Everybody said it was her sister.\nShe grins, for the first time.', att: 12 },
          toy: { say: 'Tansy turns it over, suspicious, and then less so, and then it’s gone somewhere about her and she is pretending it never happened.', att: 12 },
          coin: { say: 'Tansy looks at the money, and her face goes hard.\n@tansy: I’m not taking money for nothing. I keep a book. It’d have to go in.', att: -4, keep: false },
          '*': { say: 'Tansy takes it, looks at it properly, and puts it away.\n@tansy: I’ll write it down. So it’s fair.', att: 3 }
        },
        react: {
          thank: 'Tansy shrugs.\n@tansy: Wasn’t anything.\nShe looks pleased in spite of herself.',
          compliment: 'Tansy narrows her eyes at you, looking for the trick in it.',
          insult: 'Tansy says a word that is certainly not in the weir book.',
          smile: 'Tansy doesn’t smile back. But she looks at you a moment longer.'
        },
        topics: {
          sums: { label: 'Sums', nouns: 'sums, arithmetic, adding, add up, columns, accounts, numbers in the book', say: '@tansy: Sums are the only thing that don’t lie. People lie. Tobit says forty. But forty-one eels is forty-one eels, whatever anybody says, and it goes in the book, and it stays there.' },
          jezebel: { label: 'Dorcas’s cat', nouns: 'jezebel, cat, tabby, puss', say: '@tansy: Jezebel sleeps on my feet. Dorcas says she’s never slept on anybody’s feet in her life. I said, well, she does now. Dorcas didn’t say anything for a bit.' },
          settle: { label: 'The settle', nouns: 'settle, sleep, sleeping, bed, where do you sleep', say: '@tansy: The settle nearest the fire. It’s got a dip in it just my size. There’s a draft from the door, but you put your back to it. Dorcas says it’s not forever. I said I know.' }
        }
      },

      tobit: {
        role: 'the eel-man at the weir',
        attitude: 0,
        likes: 'tobacco tea fish rope tool',
        dislikes: 'book paper flower',
        smell: 'eels, tar and wet wool',
        height: 'a head shorter than you and as broad as a door',
        self: '@tobit: Twenty years at that weir, and eels before it, further down. That’s a life. There’s no more to say about it than there is to say about the river.',
        weather: '@tobit: Frost. It’ll hold two weeks, then it’ll go all at once, and the water up over the causeway by February. Same as always.',
        knows: {
          dorcas: '@tobit: Dorcas Hobb draws a fair pint and keeps her mouth shut. There’s not many you can say both of.',
          garrow: 'He looks at the ground where Mr. Garrow would be.\n@tobit: Offered me ten shillings for my wheels. I said they wasn’t mine to sell. He said everything was somebody’s to sell.',
          kit: '@tobit: Marrow’s boy. Minds a horse better than his father minds anything. That’s not saying much, but it’s saying it.',
          tansy: 'Tobit is quiet a long moment.\n@tobit: She keeps the book. It adds up. Nobody ever made it add up before.\nHe doesn’t say anything else, and it’s a great deal.'
        },
        gift: {
          w_a_weir_eel: { say: 'Tobit takes the eel out of your hand without looking, and it goes quiet in his, as if it knew him.\n@tobit: You got that out of my hive.\nHe puts it back in the hive.\n@tobit: Forty-one.', att: 10 },
          w_a_reeds_nest: { say: 'Tobit turns the little nest over.\n@tobit: Reed warbler. Comes back to the same three stems every May, or its children do.\nHe sets it in the reeds again, carefully, exactly where it was.', att: 8 },
          tobacco: { say: 'Tobit takes it with a grunt that you have learned to understand as gratitude.', att: 12 },
          book: { say: 'Tobit holds the book at arm’s length, upside down, and gives it back.\n@tobit: Never had the reading. She reads for me.', att: -1, keep: false },
          '*': { say: 'Tobit looks at it, and at you, and puts it on the shed roof with the other things people give him.', att: 2 }
        },
        react: {
          thank: 'Tobit grunts. From Tobit, that is a speech.',
          compliment: 'Tobit looks at you as if you might be simple, and then, grudgingly, nods.',
          insult: 'Tobit says nothing at all, and you understand that you have stopped existing.',
          hug: 'Tobit stands it like a post stands rain.'
        },
        topics: {
          eels: { label: 'Eels', nouns: 'eels, eel, catching eels, hives, glaive, yellow eels, silver eels', say: '@tobit: Silver eels go down to the sea in the dark of the moon in autumn, and nobody knows where, nor why. Yellow eels lie up in the mud all winter, thinking. An eel’s a mystery. And I’ve ate one every day of my life.' },
          tea: { label: 'His cold tea', nouns: 'tea, cold tea, stone bottle, bottle, drink', say: '@tobit: Cold tea’s the only drink for a weir, being it won’t make you fall in. I’ll not drink beer on the boards. I’ll drink it by the fire. Four pints, Saturdays. Dorcas measures.' }
        }
      },

      // ------------------------------------------------------------ Fennick Rock, 1936
      amos: {
        role: 'the principal keeper',
        attitude: 1,
        likes: 'tobacco drink food keepsake',
        dislikes: 'cigar',
        smell: 'kerosene, brass polish and very old pipe smoke',
        height: 'a head shorter than you, and square as a bollard',
        self: '@amos: Kept Fennick twenty-five years. The North Stack ten before that. Never once let the light go out on my watch. It’s in the log, and the log doesn’t exaggerate.',
        weather: '@amos: It’ll clear before midnight. Wind’ll go round northwest and take the rain with it.\nHe hasn’t been near the barometer since eight. He doesn’t need to.',
        knows: {
          hale: '@amos: The tender’s boatswain. Knows his work. Doesn’t look at you. I’ve known good men that didn’t look at you, and bad ones that did.',
          strake: '@amos: Mr. Strake has been in my engine room since tea, whispering to a box. The Board sent him. I’ve written that in the log, so it’s the Board’s fault and not mine.',
          loam: '@amos: Our Inspector. She’s counted the kerosene twice, the stores once, and me three times, and we’ve all come out right. I’ve never been so frightened of a woman in my life, and I married one.'
        },
        gift: {
          w_b_kitchen_tobacco: { say: 'Mr. Tregar looks at the twist of tobacco in your hand for a long moment.\n@amos: Behind the dog.\nHe takes it, and smells it, and puts it in his waistcoat.\n@amos: I’ll not ask who. I’ll write it down as found.', att: 20 },
          w_b_stair_boot_note: { say: 'Mr. Tregar reads his own note, and his beard moves.\n@amos: Those were my boots, in 1929. They’re still my boots. Put it back where you found it.', att: 6, keep: false },
          tobacco: { say: 'Mr. Tregar takes it in both hands and holds it under his nose and shuts his eyes.\n@amos: That’s kind. That’s very kind.', att: 15 },
          '*': { say: '@amos: You’re very kind. Keep it. I’ve all I need.', att: 1, keep: false }
        },
        react: {
          thank: '@amos: You’re thanking the wrong man.\nHe nods at the clockwork, as if it had done it.',
          compliment: 'Mr. Tregar grunts, and his beard moves.',
          insult: 'Mr. Tregar looks at you for a long time, and then writes something in the log.',
          hug: 'Mr. Tregar bears it, just.'
        },
        topics: {
          dilys: { label: 'His wife', nouns: 'dilys, wife, mrs tregar, home, chapel row, onions', say: '@amos: Dilys is at the end cottage on Chapel Row, in Saltby, with the onions hung up in the kitchen and the wireless on. She’ll have heard the weather at six and put a candle in the window for me. She’s done that every bad night for thirty years. I can’t see it from here. I know where it is.' },
          soot: { label: 'The cat', nouns: 'soot, cat, station cat, puss', say: '@amos: Soot came out in a herring box eleven years ago and has been superintendent of this station ever since. He keeps a better log than some I could mention, and he doesn’t write any of it down.' },
          baccy: { label: 'Tobacco', nouns: 'tobacco, baccy, smoke, smoking, shag, pipe', say: '@amos: Somebody on this rock hides my tobacco, for my own good. I find it, for my own good. It’s been going on four years, and neither of us has ever said a word about it.' }
        }
      },

      hale: {
        role: 'the boatswain of the Board’s tender',
        attitude: 0,
        likes: 'tobacco rope tea drink',
        dislikes: 'book paper',
        smell: 'tar, wet wool and coal smoke',
        height: 'a little taller than you, and all of it arms',
        self: '@hale: Boatswain of the tender. A good many years with the Board. I do the ropes. That’s all there is.\nHe looks past you while he says it.',
        weather: '@hale: It’ll moderate. It’ll do what it likes, and then it’ll moderate. That’s all weather ever does.',
        knows: {
          amos: '@hale: Mr. Tregar keeps a good light. Keeps a good log. He doesn’t ask what’s not his business. I like that in a man.',
          strake: '@hale: The bell gentleman. Talks to it. I’ve heard him. Nothing wrong in that, I daresay.',
          loam: 'He looks at the kitchen door and away.\n@hale: The Inspector. I keep out of her way. It’s what a man does, with an Inspector.'
        },
        gift: {
          tobacco: { say: 'Mr. Hale takes it, and nods, and puts it away without looking at it.\n@hale: Obliged.', att: 10 },
          w_b_landing_penny: { say: 'Mr. Hale looks at the penny for a moment and then gives it back, quickly.\n@hale: That’s the sea’s. Put it back. You don’t take that off the sea.', att: 2, keep: false },
          '*': { say: 'Mr. Hale looks at it, and shakes his head.\n@hale: I’ve all I want. Thanks all the same.', att: 0, keep: false }
        },
        react: {
          thank: '@hale: It’s nothing. It’s only rope.',
          compliment: 'Mr. Hale looks out at the weather, which is on the other side of him.',
          insult: 'Mr. Hale takes it. He looks as though he’s taken worse, and didn’t argue then either.'
        },
        topics: {
          tender: { label: 'The tender', nouns: 'tender, the tender, ship, steamer, boat, crew, captain', say: '@hale: She’s an old girl. Coal-fired, rolls on wet grass. She does every light from here to the north end, stores and oil and men, and she’s never lost a man while I’ve been boatswain. I see to that.' },
          tea: { label: 'Tea', nouns: 'tea, cup, cup of tea, brew, cocoa', say: '@hale: Strong. Three sugars. Don’t stir it. I like to come on the sugar at the end, like finding money.' }
        }
      },

      strake: {
        role: 'the antiquary of bells',
        attitude: 1,
        likes: 'book paper tea keepsake',
        dislikes: 'tobacco',
        smell: 'cobbler’s wax, wet cardigan and beef tea',
        height: 'a little shorter than you, stooped to the height of a bell',
        self: '@strake: Lionel Strake. I write about bells. The Bells of the Fen Country, volume two, in preparation. Volume one sold forty copies. I know every one of the readers by name, and three of them are dead.',
        weather: '@strake: Is it raining? I hadn’t noticed. I never notice in the presence of a good inscription.',
        knows: {
          amos: '@strake: Mr. Tregar is a splendid man. He looks at me as if I were a species of weather. He has let me have his engine room, and I’ve promised not to touch anything, and I’ve touched everything.',
          hale: '@strake: The boatswain? He hung my bell, quite beautifully, and wouldn’t let me thank him. He wouldn’t let me stand near it, either. Very protective. One sees that in sailors.',
          loam: '@strake: Miss Loam? She asked me what a rubbing was for, and I told her, and she asked me what it cost, and I told her, and she wrote both down. I have never felt so accounted for.'
        },
        gift: {
          w_b_engine_card: { say: 'Mr. Strake holds the cigarette card up to his glass.\n@strake: Fennick! In color! A cheerful race, much given to fancy-work. I shall quote it in a footnote. I shall quote it in *several* footnotes.', att: 15 },
          book: { say: 'Mr. Strake takes the book in both waxy hands and looks at it as if you had given him a kitten.', att: 12 },
          tobacco: { say: 'Mr. Strake holds it at arm’s length.\n@strake: It gets into the rubbings. I’m so sorry.', att: -1, keep: false },
          '*': { say: '@strake: For me? Oh, how very kind.\nHe puts it down among the rubbings, and immediately forgets where.', att: 3 }
        },
        react: {
          thank: '@strake: Not at *all*.\nHe whispers it, with great feeling.',
          compliment: 'Mr. Strake goes pink to the tops of his ears and pushes his glasses up with a waxy finger.',
          insult: 'Mr. Strake looks wounded, and then interested, as if you were an inscription with a mistake in it.'
        },
        topics: {
          whisper: { label: 'Why he whispers', nouns: 'whisper, whispering, voice, why whisper, quiet', say: '@strake: I began in a cathedral, at nineteen, with the verger watching. After a while one forgets to stop. My sister says I once proposed to a lady in a whisper and she thought I was asking the time.' },
          volume: { label: 'His book', nouns: 'book, volume, volume two, bells of the fen country, monograph, writing', say: '@strake: Volume two will have a chapter on the lost churches of the fen, the ones under the water. It’s a very short chapter. Nobody has ever managed to take a rubbing of a bell under twelve feet of water. I have thought about it.' },
          cardigans: { label: 'His cardigans', nouns: 'cardigan, cardigans, cold, warm, knitting', say: '@strake: Two. One of them is my sister’s. She doesn’t know. I find that a bell tower is colder than any other building, except a lighthouse, which I have now added.' }
        }
      },

      loam: {
        role: 'the Inspector of Accounts to the Board of Lights',
        attitude: 0,
        likes: 'paper tea keepsake',
        dislikes: 'spirits tobacco',
        smell: 'clean linen, ink and a very little lavender',
        height: 'a head shorter than you, and standing as if she were taller',
        self: '@loam: I inspect the accounts of the Board’s lights. Forty-one stations, twice a year, in all weathers. I’ve never found a light that was a penny out that didn’t have a good reason. I’ve never yet accepted the reason.',
        weather: '@loam: It’s raining on the oil store. I’ve made a note.\nShe has.',
        knows: {
          amos: '@loam: Mr. Tregar’s books are the best on the coast, and the worst written. Every figure is right and every seven looks like a one. I’ve told him so since 1921. He writes sevens like ones to annoy me.',
          hale: '@loam: The tender’s boatswain. I’ve seen his name on the sheets. I haven’t troubled him.',
          strake: '@loam: Mr. Strake is costing the Board eleven shillings a day and a thermos. I haven’t the heart.'
        },
        gift: {
          w_b_stair_boot_note: { say: 'Miss Loam reads the note, folds it along its own creases, and gives it back.\n@loam: That’s an entry. Put it back where it belongs.', att: 4, keep: false },
          tea: { say: 'Miss Loam takes the cup in both hands.\n@loam: Thank you. That is exactly what I needed, which is rarer than you would think.', att: 10 },
          coin: { say: 'Miss Loam looks at the money and then at you over it.\n@loam: I shall have to put that down. Do you want it put down?\nYou take it back.', att: -2, keep: false },
          '*': { say: 'Miss Loam takes it, considers it, and enters it on a slip of paper in a very small hand before she puts it in her case.', att: 3 }
        },
        react: {
          thank: '@loam: Not at all.\nShe means it, exactly.',
          compliment: 'Miss Loam accepts it, examines it, and seems to find it in order.',
          insult: 'Miss Loam writes something down. You would very much like to know what.',
          hug: 'Miss Loam goes very still, and then, surprisingly, doesn’t mind.'
        },
        topics: {
          accounts: { label: 'Accounts', nouns: 'accounts, audit, inspection, books, figures, columns, inspector', say: '@loam: A column of figures is a story with the adjectives taken out. Most lights tell me the truth. Some tell me a very good story. I prefer the truth; it is usually shorter.' },
          tea: { label: 'Tea', nouns: 'tea, cup, cup of tea, good cup', say: '@loam: Weak, no sugar, in a proper cup. I have drunk it out of every kind of thing on this coast, and the good cup is always at the back of the dresser. One learns to ask.' }
        }
      },

      // ------------------------------------------------------------ Skarth, 1974
      tova: {
        role: 'Halvard’s daughter',
        attitude: 1,
        likes: 'toy keepsake shell glass cake food',
        dislikes: 'fish',
        smell: 'wax crayons, wool and peat smoke',
        height: 'eight years old, and up to your chest',
        self: 'Tova considers the question.\n@tova: I’m eight. I count things. Somebody has to, or nobody would know how many there are.',
        weather: 'Tova licks a finger and holds it up, the way her father does.\n@tova: There isn’t any. I’ve counted.',
        knows: {
          halvard: '@tova: Papa’s the strongest man on Skarth. And the worst at drawing. He drew me a horse and it was a dog.',
          dagny: '@tova: Mrs. Holm writes down windows. I count them. We do it different, and we always get the same.',
          eskil: '@tova: Father Eskil lets me move his chessmen when he isn’t looking. He is never looking. I think he knows.',
          krist: '@tova: Old Kristoffer sits in the chapel every New Year. He doesn’t talk. I don’t mind. I sit on the step and count with him.',
          oldtansy: '@tova: She lets me sit on the end of the bed. She has ink on her finger. I asked if it comes off and she said not so far.'
        },
        gift: {
          w_c_village_egg: { say: 'Tova takes the egg in both hands.\n@tova: That’s the brown hen. She lays in the peat. She thinks nobody knows.\nShe holds it against her cheek to see if it’s warm.', att: 12 },
          w_c_harbor_slate_pencil: { say: 'Tova looks at the slate pencil very seriously.\n@tova: That’s from the school. The old one, under the water. I’m going to keep it in my tin, with the crayons, in case.', att: 15 },
          w_c_street_clay_marble: { say: 'Tova holds the clay marble up to one eye and looks at you through it, which does not work, and is very satisfactory anyway.\n@tova: It’s got a ring. One.', att: 15 },
          fish: { say: 'Tova looks at it with the deep weariness of a fisherman’s daughter, and gives it back.', att: -1, keep: false },
          '*': { say: 'Tova takes it, turns it over, counts whatever can be counted on it, and puts it in her pocket.', att: 4 }
        },
        react: {
          thank: 'Tova nods, as if thanks were a kind of payment and she has counted it.',
          wave: 'Tova waves back, once, with her whole arm.',
          smile: 'Tova smiles, and then counts your teeth, under her breath.'
        },
        topics: {
          crayons: { label: 'Her crayons', nouns: 'crayons, crayon, drawing, draw, colors, tin', say: '@tova: I’ve got eleven. The black is nearly gone because of the sea at night. Papa says I should use blue. It isn’t blue. I’ve looked.' },
          cake: { label: 'The raisin cake', nouns: 'cake, raisin cake, raisins, baking', say: '@tova: I put in a hundred and twelve raisins. Papa said that was too many. I said it was the right number. He ate three slices, so.' },
          sula: { label: 'Papa’s boat', nouns: 'sula, boat, papas boat, fishing', say: '@tova: The Sula. I painted the name on her. Papa says the S is backward. It isn’t backward, it’s looking the other way.' }
        }
      },

      halvard: {
        role: 'the fisherman',
        attitude: 0,
        likes: 'tobacco rope fish bread tool',
        dislikes: 'book flower',
        smell: 'tar, diesel, wet wool and fish, and tonight, a clean shirt',
        height: 'a head taller than you, and half as wide again',
        self: '@halvard: Born on Skarth. Mean to die on it. In between, I fish. That’s the whole of Halvard, if you wanted it.',
        weather: 'Halvard looks out at the stars the way other men read a newspaper.\n@halvard: No wind. None. I don’t like it when the sea holds its breath. It always lets it out.',
        knows: {
          tova: 'His whole face changes.\n@halvard: Tova’s my girl. Eight in October. Cleverer than me by a long way, which isn’t hard.',
          dagny: '@halvard: Dagny Holm pulled me out of the harbor by my collar when I was six. She’s never once let me forget it.',
          eskil: '@halvard: The priest’s a good man who sits in the cold. I’ve stopped asking why.',
          krist: '@halvard: Kristoffer mends my nets better than I do. He won’t be paid. I leave fish on his step and he leaves them on mine.',
          oldtansy: '@halvard: The fourth house. She keeps to it. Tova goes in. Tova goes in everywhere.'
        },
        gift: {
          tobacco: { say: 'Halvard turns it over, smells it, and puts it inside his shirt without a word. It is the most pleased you have seen him.', att: 12 },
          w_c_halvard_tooth: { say: 'Halvard looks at the tooth in the twist of paper, and laughs, once, like a wave hitting a wall.\n@halvard: She’s put it under the table again. I forgot. I’ll find a coin.', att: 10 },
          bread: { say: 'Halvard takes it, and nods, and says nothing, which from Halvard is thanks.', att: 6 },
          book: { say: 'Halvard holds the book at arm’s length, like a fish he means to throw back.', att: -2, keep: false }
        },
        react: {
          thank: 'Halvard grunts. From Halvard, that is a speech.',
          compliment: 'Halvard looks at the horizon until the compliment has gone past.'
        },
        topics: {
          shirt: { label: 'His clean shirt', nouns: 'shirt, clean shirt, collar, new year, clothes', say: 'Halvard pulls at his collar.\n@halvard: Tova picked it, at Ostra, off a picture. She said, you have to be clean for the new year or it doesn’t take. I don’t know where she gets these things.' },
          fishing: { label: 'Fishing', nouns: 'fishing, fish, herring, cod, nets, catch, sea', say: '@halvard: Cod, mostly, now. The herring went. My father said they’d be back. They’ll be back when they’re ready, and not before, and not for me.' }
        }
      },

      dagny: {
        role: 'the keeper of the light',
        attitude: 1,
        likes: 'tea keepsake book cake',
        dislikes: 'spirits',
        smell: 'kerosene, wool and strong tea',
        height: 'a little taller than you, and straight as a post',
        self: '@dagny: I came out to Skarth in forty-eight to marry a lighthouse keeper, which surprised everybody, me most. When the sea took him I kept his light, which surprised nobody. The rest is in the log.',
        weather: '@dagny: The glass hasn’t been this high since the winter of fifty-one. I don’t trust a fine night. I’ve put it in the book.',
        knows: {
          tova: '@dagny: Tova counts. She counts better than the Directorate. I’ve told her she can have my job when I’m done with it, and she’s started practicing.',
          halvard: '@dagny: Halvard pulled up his father’s nets at twelve, and his father’s boat at twenty. He’s never in his life said a word more than the weather needed.',
          eskil: '@dagny: Father Eskil cheats at cards, and he’s a very bad cheat, and I let him, because a man has to win at something on a night like this.',
          krist: '@dagny: Kristoffer has his candle up at the chapel tonight. I write it down with the rest. A light’s a light.',
          oldtansy: '@dagny: Tansy in the fourth house checked my accounts for me once, and found four pounds the Directorate owed me. I’ve never been so frightened of anybody who was being kind.'
        },
        gift: {
          w_c_light_biscuit: { say: 'Dagny looks at the biscuit, and then across the table, for a long time.\n@dagny: Father.\nFather Eskil studies his cards very closely.', att: 10 },
          w_c_chapel_cassock_button: { say: 'Dagny takes the button and puts it in the pocket of her cardigan.\n@dagny: I’ll sew it on when he’s asleep. He won’t know. He never knows.', att: 8 },
          tea: { say: 'Dagny takes it and drinks it at once, in three swallows, the way you drink tea on a light.\n@dagny: That’s better. That’s a great deal better.', att: 10 },
          '*': { say: 'Dagny takes it, and writes something in the book by her elbow, and puts it with the photographs.', att: 3 }
        },
        react: {
          thank: '@dagny: Don’t thank me. Sit down.',
          compliment: 'Dagny looks at you over the top of her cards until you feel about six.',
          hug: 'Dagny allows it, and pats your back twice, briskly, like somebody closing a book.'
        },
        topics: {
          winding: { label: 'Winding the light', nouns: 'winding, wind, clockwork, lantern, the light, forty minutes', say: '@dagny: Every forty minutes, up the stair, sixty turns, down the stair. Leif did it for twenty years and I’ve done it for eighteen, and the light has never stopped on a Holm. It’s not a boast. It’s an entry.' },
          leif: { label: 'Her husband', nouns: 'leif, husband, leif holm, the old keeper, pipe', say: '@dagny: Leif went out after a lost boat in fifty-six, and the sea kept him, and gave back the boat. I kept the pipe. It’s on the mantel. I don’t dust it. He never did.' },
          weatherhouse: { label: 'The weather house', nouns: 'weather house, weatherhouse, little man, little woman, umbrella', say: '@dagny: The man comes out for rain and the woman for fine. They haven’t been out at the same time since Leif put it up. Tonight they’re both stuck in the door. I don’t like it, and I don’t know why.' }
        }
      },

      eskil: {
        role: 'the priest without a parish',
        attitude: 1,
        likes: 'book cake biscuit tea keepsake',
        dislikes: 'fish',
        smell: 'old wool, candle smoke and ginger',
        height: 'about your height, and slightly stooped, as though from listening',
        self: '@eskil: I’m a priest who stopped believing and kept on turning up. Somebody has to open the door. The island puts up with me the way it puts up with the chapel: because nobody can think what else to do with either.',
        weather: '@eskil: A clear night with no wind. The old people here called it a listening night. I never asked what was listening.',
        knows: {
          tova: '@eskil: Tova moves my pieces when she thinks I’m not looking. I never look. She has improved my position twice.',
          halvard: '@eskil: Halvard comes to church once a year, to the chapel wall, and stands outside it. I count that as attendance.',
          dagny: '@eskil: Dagny Holm says I cheat at cards. I do. She lets me win, which is worse, and we both know it, and it is a great comfort to both of us.',
          krist: '@eskil: Kristoffer sits in my chapel one night a year and lights one candle, and I’ve never once asked him who for. It’s the only truly religious thing that happens on Skarth.',
          oldtansy: '@eskil: She asked me once what I thought happened after. I told her I had no idea. She said, good, then we can find out together.'
        },
        gift: {
          w_c_light_biscuit: { say: 'Father Eskil looks at the biscuit, and at Dagny, and at you.\n@eskil: I don’t know how that got there.\nHe eats it, very quickly.', att: 15 },
          w_c_chapel_cassock_button: { say: 'Father Eskil looks at the button, and down the front of his cassock, and counts.\n@eskil: Thirty-nine. Good heavens. I’ve been walking about incomplete.', att: 10 },
          biscuit: { say: 'Father Eskil takes it with the air of a man receiving a sacrament.', att: 12 },
          '*': { say: '@eskil: For me? Thank you. I’ll put it with the things I mean to deserve.', att: 3 }
        },
        react: {
          thank: '@eskil: Don’t thank me. I haven’t done anything. I very rarely do.',
          compliment: 'Father Eskil pushes his glasses up, embarrassed and pleased.',
          insult: '@eskil: Very probably. I’ll think about it.'
        },
        topics: {
          chess: { label: 'The game of chess', nouns: 'chess, chessboard, game, move, knight, my move, his move', say: '@eskil: It’s my move. It has been my move since Sunday. I could finish it. But then it would be finished, and there would be nothing to walk up the hill for.' },
          biscuits: { label: 'Ginger biscuits', nouns: 'biscuits, ginger biscuits, ginger, biscuit, tin', say: '@eskil: Dagny says I’ve had enough. Dagny has said I’ve had enough since 1962. I’ve had a great many since then, so she must be mistaken about something.' },
          cards: { label: 'The cards', nouns: 'cards, card game, rules, cheating, aquavit', say: '@eskil: It started as whist, in nineteen sixty-four. Then there were two of us, so it became something else. Neither of us knows the rules now. We are very strict about them.' }
        }
      },

      krist: {
        role: 'the old man who mends nets',
        attitude: 0,
        likes: 'rope keepsake tea',
        dislikes: 'spirits',
        smell: 'frost, tar and old wool',
        height: 'long in the arms, and folded up small',
        self: '@krist: I mend nets. I’ve been here a long time. That’s all there is, and it’s plenty.',
        weather: '@krist: No wind.\nHe looks at the candle flame, which is standing perfectly straight.\n@krist: Good for a candle.',
        knows: {
          tova: '@krist: The little one counts. She comes and sits on the step. I don’t talk, and she doesn’t mind.',
          halvard: '@krist: Halvard’s a good fisherman. Bad with a net. I mend them.',
          dagny: '@krist: Mrs. Holm writes down my candle. I know she does. I don’t mind. Somebody ought to.',
          eskil: '@krist: The Father opens the door. There isn’t a door. He opens it anyway.',
          oldtansy: 'He looks at the candle.\n@krist: I couldn’t say.'
        },
        gift: {
          '*': { say: 'Kristoffer looks at it, and at you, and gives it back.\n@krist: I don’t need anything. Keep it. You’ll want it.', att: 1, keep: false }
        },
        react: {
          thank: 'Kristoffer nods, as if you had told him the time.',
          compliment: 'Kristoffer doesn’t seem to hear it, and then, a little later, smiles.'
        },
        topics: {
          chair: { label: 'His chair', nouns: 'chair, kitchen chair, carrying, carry', say: '@krist: It’s my kitchen chair. I carry it up. It knows the way by now. One of these years it’ll have to carry me.' },
          cap: { label: 'His cap', nouns: 'cap, hat, his cap, knee', say: 'He turns the cap over on his knee.\n@krist: You take your cap off in a church. Even one with no roof. Even if you’re only an old fool sitting in the frost.' }
        }
      },

      oldtansy: {
        role: 'the old woman in the fourth house',
        attitude: 1,
        likes: 'keepsake paper toy tea',
        dislikes: 'coin',
        smell: 'ink, wool and the stove',
        height: 'small, sitting up very straight against the pillows',
        self: '@oldtansy: You know who I am. The fourth house. Sit down, you’re letting the heat out.',
        weather: '@oldtansy: A still night. Don’t fuss, it’s only weather.',
        knows: {
          tova: '@oldtansy: Tova comes in the afternoons and reads me the ledgers. She reads the figures out loud and gets them right. That’s all anybody can ask.',
          halvard: '@oldtansy: Halvard brings me fish and says it’s left over. It’s never left over.',
          dagny: '@oldtansy: Dagny Holm writes down windows. Somebody has to.',
          eskil: '@oldtansy: Father Eskil. He doesn’t believe, and he comes anyway. I’ve always thought that was the more useful way round.',
          krist: 'She doesn’t answer that. She doesn’t look at the chair, either.'
        },
        gift: {
          w_c_house_peg_doll: { say: 'She holds the peg doll up to the lamp and laughs, properly.\n@oldtansy: That’s Tova’s. Put it on the sill, where I can see it.', att: 15 },
          coin: { say: '@oldtansy: Put that away. I know to the farthing what I’ve got.', att: -1, keep: false },
          '*': { say: 'She takes it, turns it to the lamp, and sets it on the quilt beside her.', att: 4 }
        },
        react: {
          thank: '@oldtansy: You’re welcome. Sit down.',
          compliment: 'She looks at you over her ledger, and puts a tick.',
          hug: 'She lets you, and holds on a moment longer than you expected.'
        },
        topics: {
          stove: { label: 'The stove', nouns: 'stove, fire, warm, heat, hot', say: '@oldtansy: I keep it too hot. Everybody says so. I’ve decided I’ve earned it.' },
          quilt: { label: 'The quilt', nouns: 'quilt, patchwork, bed, pillows', say: '@oldtansy: Every bit of it was something once. A shirt, a skirt, a curtain off the supply boat. Nothing here gets thrown away. It gets sewn.' }
        }
      },

      // ------------------------------------------------------------ not people you meet: names in the last question
      r_thirteen: { role: 'a name in the last question', attitude: 0, knows: { dorcas: 'Nobody to ask.', tobit: 'Nobody to ask.' } },
      r_kit: { role: 'a name in the last question', attitude: 0, knows: { dorcas: 'Nobody to ask.', tansy: 'Nobody to ask.' } },
      r_her: { role: 'a name in the last question', attitude: 0, knows: { tansy: 'Nobody to ask.', oldtansy: 'Nobody to ask.' } },
      r_bell: { role: 'a name in the last question', attitude: 0, knows: { dorcas: 'Nobody to ask.', amos: 'Nobody to ask.' } },
      r_us: { role: 'a name in the last question', attitude: 0, knows: { dorcas: 'Nobody to ask.', dagny: 'Nobody to ask.' } }
    },

    // ================================================================ LORE
    lore: {
      purkiss: { nouns: 'hannah purkiss, hannah, purkiss, mrs purkiss, thimble', say: '@{who}: Hannah Purkiss lost a thimble, and the parish heard about it for a year. Her sister’s never been back.',
        by: { dorcas: '@dorcas: Third cottage on the causeway. A good needlewoman, and a bad loser.', tansy: '@tansy: She does buttonholes. She said she’d teach me, if I was anybody’s.' } },
      sewers: { nouns: 'court of sewers, sewers, commissioners, the court, drainage', say: '@{who}: The Court of Sewers. They own the water in Hask, and the banks, and by their way of it the weather.',
        by: { tobit: '@tobit: The Court sits in Wendmouth and says where the water goes. The water listens when it likes.' } },
      wendmouth: { nouns: 'wendmouth, the town, market, cattle market', say: '@{who}: Wendmouth is eleven miles off by the causeway, and further when it’s up.',
        by: { garrow: '@garrow: A fine town. A cathedral, a cattle market, and me between them.' } },
      mere: { nouns: 'mere, the mere, the water, drowned church, drowned parish, old hask', say: '@{who}: The old parish is under the mere. The tower still stands up out of it, and you don’t go out there for nothing.',
        by: { tobit: '@tobit: Twelve foot of water on the nave, winter. Less, in a dry year. I know the depth of it at every pew.' } },
      bittern: { nouns: 'bittern, the bittern, the inn, pub, public house', say: '@{who}: The Bittern. One room, one fire, one landlady, and all three of them older than the Court.' },
      saltby: { nouns: 'saltby, the mainland, chapel row, the town', say: '@{who}: Saltby is six miles off, over the water. On a clear night you can see its lamps. On most nights you can’t.',
        by: { amos: '@amos: Saltby’s where the wives are, and the wireless, and the coal. It’s very nearly the whole world.' } },
      board: { nouns: 'board of lights, the board, board, the commissioners of lights', say: '@{who}: The Board keeps every light on this coast, and counts every spoon in them, twice a year.',
        by: { loam: '@loam: The Board of Lights has forty-one stations and one Inspector of Accounts. I find the arithmetic satisfactory.' } },
      tender: { nouns: 'tender, the tender, relief, relief boat, stores', say: '@{who}: The tender comes with oil and stores and men, when the sea says so and not before.',
        by: { hale: '@hale: She comes when she can. She always comes.' } },
      north_stack: { nouns: 'north stack, the stack, other lights, rock lights', say: '@{who}: The North Stack is further out, and worse, and every keeper on the coast has done a spell on it or dreads one.',
        by: { amos: '@amos: Ten years on the Stack. You could hear the rock move, in a big sea. After that Fennick’s a parlor.' } },
      skarth: { nouns: 'skarth, the island, this island', say: '@{who}: Skarth. Seven houses, one light, one chapel with no roof, and the sea all round.' },
      ostra: { nouns: 'ostra, the mainland, town, the shop', say: '@{who}: Ostra is the mainland town, a long way off over the water, where the shop is and the doctor and the post.',
        by: { halvard: '@halvard: Ostra. Four hours in my boat, with a fair wind. I go in spring and autumn, and in between if somebody’s dying.' } },
      supply_boat: { nouns: 'supply boat, the boat, the mail boat, post, the mail', say: '@{who}: The supply boat comes on the second of January, weather or no, with the post and the kerosene.',
        by: { dagny: '@dagny: The second of January. It’s never missed in eighteen years, and I write it down every time as if it might.' } },
      drowned_village: { nouns: 'drowned village, old village, the surge, drowned street, the flood', say: '@{who}: The old village is down under the harbor, the street of it, and the hearths. The sea took it, one winter, all at once.',
        by: { eskil: '@eskil: The sea took the village and left the chapel. I have spent a long time trying to decide whether that was a kindness.' } },
      directorate: { nouns: 'directorate, the directorate, the station, weather station, the set hours', say: '@{who}: The Directorate sends an operator out to sit by the set, and gets the weather back four times a day.',
        by: { dagny: '@dagny: The Directorate sends a new one every year or two. They all think they’re lonely. Then they go back and find they were happy.' } },
      new_year: { nouns: 'new year, new year’s eve, year’s eve, new years eve, hogmanay, twelfth night, candlemas', say: '@{who}: The old year out and the new one in. You sit up for it, if you’re the sort. Most are, once.' },
      fennick: { nouns: 'fennick, fennick rock, the rock, the lighthouse', say: '@{who}: Fennick Rock. A granite tower six miles out, one white flash every fifteen seconds, and three keepers when the Board can spare them.' },
      gray_light: { nouns: 'gray light, the gray light, dawn, first light', say: '@{who}: The gray light comes late in the dead of the year, and goes early, and you are glad of every minute of it.' }
    },

    // ================================================================ EGGS
    eggs: [
      { say: ['happy new year', 'a happy new year', 'happy new year everyone', 'a good new year'], text: [{ if: 'isA', say: 'You say it to the fire. In Hask the New Year is a thing you get through, like a flood. The fire takes it kindly.' }, { if: 'isB', say: 'You say it to the rain. Somewhere below, in the wireless room, Saltby said it first, at six, between the shipping and the hymn.' }, 'You say it to the frost, and the frost holds it a long while, the way everything on Skarth holds on.'] },
      { say: ['sing auld lang syne', 'auld lang syne', 'should auld acquaintance be forgot', 'for auld lang syne'], text: 'You get as far as the cup of kindness and find that nobody ever knows the second verse, anywhere, in any year. It doesn’t seem to matter.' },
      { say: ['ring out wild bells', 'ring out the old', 'ring in the new'], text: 'Ring out the old, ring in the new. The poem was new once too, in a book from Wendmouth. You keep the rest of it to yourself.' },
      { say: ['first foot', 'be the first foot', 'first footing', 'go first footing'], text: 'The first foot over the step after midnight should be a tall dark stranger with coal, salt and bread. You look down at yourself, and at your hands, and decide it will have to be somebody else.' },
      { say: ['make a resolution', 'new year resolution', 'new years resolution', 'resolve'], text: 'You resolve to keep a better book in the new year. Everybody does. Hardly anybody does.' },
      { say: ['what year is it', 'what is the year', 'which year', 'what year'], text: [{ if: 'isA ch>=5', say: '1894. Since midnight.' }, { if: 'isB ch>=5', say: '1937. Since midnight.' }, { if: 'isC ch>=5', say: '1975. Since midnight.' }, { if: 'isA', say: '1893, for a little while longer.' }, { if: 'isB', say: '1936, for a little while longer.' }, '1974, for a little while longer.'] },
      { say: ['turn back the clock', 'turn the clock back', 'stop the clock', 'stop time'], text: 'You look at the nearest clock. It goes on anyway. They always have; that’s what makes them worth the keeping.' },
      { say: ['make tea', 'make the tea', 'make some tea', 'make a cup of tea', 'make a pot of tea', 'brew tea', 'brew up', 'brew some tea', 'put the kettle on', 'put kettle on', 'boil the kettle', 'boil kettle', 'boil water', 'make coffee', 'make some coffee', 'make a cup of coffee', 'brew coffee'], text: [
        { if: 'in:a_inn here:dorcas', say: 'Dorcas does it before you’ve finished the sentence, in a cup that doesn’t match its saucer. You drink it standing up, and you both look at the stool.' },
        { if: 'isA', say: 'There’s tea at the Bittern. There’s always tea at the Bittern.' },
        { if: 'in:b_kitchen ch>=3', say: 'You make it for three. Miss Loam takes hers without a word, drinks it hot, and hangs the cup up afterward on the wrong hook. She does it on purpose. You’ll be looking at that cup for years.' },
        { if: 'in:b_kitchen', say: 'You make it the way that Mr. Tregar likes it, which is so that the spoon has to be asked twice. You pour two, and take his up as far as the door. Then you drink yours standing, with the clapper under your other arm.' },
        { if: 'isB', say: 'The kettle’s in the kitchen, at the back of the hob. It lives there.' },
        { if: 'in:c_cottage', say: 'You make it the way that Skarth does: too much coffee in the pot, and leave it on the stove until it stops arguing. It adds one more ring to the desk.' },
        { if: 'in:c_halvard here:halvard', say: 'Halvard’s only saying, he says, but there’s some on the stove, and it’s been there since four. It’s as black as the harbor. It’s the best cup that you’ve had all year.' },
        'The pot’s at the cottage. You left it on, probably. You always do.'] },
      { say: ['swear', 'curse', 'swear out loud', 'swear loudly'], text: [{ if: 'isA', say: 'You say something under your breath that you’d have to write down, if it were anybody else’s.' }, { if: 'isB', say: 'You say something that Mr. Tregar would put in the log. He puts everything in the log.' }, 'You say it in three languages. In two of them it’s the only thing you ever learned.'] },
      { say: ['make a wish', 'wish', 'i wish'], text: 'You make one. You don’t say it. It’s the one rule everybody keeps, in every year.' },
      { say: ['drink a toast', 'raise a glass', 'toast the new year', 'cheers', 'skål', 'skal'], text: [{ if: 'isC', say: 'Skål, you say, and somewhere down the slope Father Eskil, who hasn’t heard you, raises his glass at exactly the same moment.' }, 'You raise an empty hand to the year. It’s the thought.'] }
    ]
  };
  root.__KeepersWorlds = root.__KeepersWorlds || {};
  root.__KeepersWorlds.knell = W;
  if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
